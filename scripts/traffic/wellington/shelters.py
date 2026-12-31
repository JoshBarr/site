"""Fit WCC bus shelter footprints to the baked streets, in local east/north metres."""

import json
import re
import subprocess
from collections import Counter

import frontage
import numpy as np
import shapely as g
from model import CACHE, ORIGIN, OUT, SCALE, Ground, unit


# The register puts some shelters metres from where they stand. These have no
# model of their own in the council's 3D city, so their roofs were read off
# LINZ's 2025 aerial photos: local east, north, length and depth.
PHOTOGRAPHED = {
    106: (-825.3, -3270.5, 2.9, 1.5),
    140: (-3540.9, -56.3, 5.0, 1.3),
    177: (-394.2, -3884.7, 4.3, 1.7),
    237: (-340.6, -990.2, 3.1, 1.0),
    256: (-1001.7, 1817.9, 2.9, 1.4),
    275: (-891.7, -5522.6, 2.4, 1.5),
    285: (3988.3, -5665.0, 2.4, 1.6),
    310: (3902.8, 8278.9, 2.9, 1.6),
    320: (1562.6, 3769.3, 2.5, 1.2),
    326: (5098.3, 11915.9, 2.9, 1.4),
    348: (2307.5, -3526.2, 9.6, 2.2),
    # 1.4 m north of its roof, clear of the drawn kerb behind it.
    352: (-207.7, -2126.2, 5.4, 2.2),
    405: (-1816.6, -866.5, 4.3, 1.2),
    409: (2733.1, -2131.2, 4.1, 1.2),
    421: (-560.2, 2004.2, 2.2, 1.0),
    427: (2047.9, -2565.6, 4.1, 1.2),
    446: (2298.3, -3186.6, 4.2, 1.8),
    477: (1239.1, 1080.9, 6.0, 1.5),
    490: (2297.7, -3193.1, 4.2, 1.8),
    502: (145.0, -1887.6, 3.6, 1.8),
    571: (3885.6, 5959.7, 4.4, 1.9),
    591: (736.9, -851.6, 4.5, 1.7),
    2283: (3790.0, 9059.0, 4.1, 1.6),
    2296: (-1473.2, -75.5, 2.6, 1.2),
    2305: (1010.7, -5782.2, 2.6, 1.6),
    9820: (-250.7, -3340.0, 4.5, 1.8),
    9828: (-83.0, 2044.9, 4.6, 1.4),
    10623: (3841.3, -3812.3, 3.0, 1.5),
    10635: (-873.4, -5312.8, 4.1, 1.35),
    10642: (2339.0, 6451.1, 4.0, 1.3),
    13418: (5590.2, 7857.6, 4.4, 1.2),
    # These two off the council's models, which are in JOINED.
    263: (3291.3, 6880.7, 4.1, 1.5),
    13419: (3287.9, 6883.4, 4.6, 1.5),
    # Where the register has them, and the size of the two beside them.
    90: (1259.4, -896.1, 4.1, 2.3),
    92: (1253.8, -894.2, 4.1, 2.3),
}
# Which way some of those face, in degrees from north, where the nearest kerb
# is a side road's or runs at an angle.
FACING = {256: 120, 348: 219, 352: 2, 421: 195}
# A pavilion the council's model draws better, then three the photos show
# aren't there: on a cycle lane, on the motorway and on a car park's roof.
LEFT_OUT = {241, 437, 540, 10626}
# Where the council's model touches the shelter next to it, so isn't a piece of
# its own: the middle of the part to hide, local east and north, and how far
# from there its corners are, m. Not where it touches a building (237, 455,
# 468, 524 and 561): they share walls, and hiding it leaves a hole. Those keep
# the council's block.
JOINED = {
    263: (3291.3, 6880.74, 2.18),
    13419: (3287.9, 6883.4, 2.37),
}
# Garden sheds and shade that pass for a shelter's model.
UNLIKE = {9021}
# Joined to the shops behind in the council's model. What's drawn there of 24
# to 26 Courtenay Place leaves that part out (civic/courtenay24.ts).
CLEARED = {90, 92}
# For people waiting to cross, but the same as a bus stop's: by the kiosk on
# Courtenay Place.
CROSSING = {2260}
# The register hasn't this one at all. It's in the council's 3D city, and in
# street photos of April 2025: the corner of Riddiford and Rintoul Streets.
# Local east and north, the way it runs, its length, depth and finish.
UNLISTED = [(20001, (921.5, -2895.4), (-0.45, -0.89), 3.6, 1.6, "poster")]


def sites():
    for a, polygon in frontage.polygons("shelters"):
        if a["OBJECTID"] not in CROSSING and (
            a["Bus_Stop"] != "true"
            or a["Shelter_Type"] != "Bus Shelter"
            or a["Asset_Operating_Status"] not in ("In Use", "As-Built")
        ):
            continue
        note = a["Comments"] or ""
        if note.lower() in ("train shelter", "pedestrian shelter"):
            continue
        rect = polygon.minimum_rotated_rectangle
        sides = np.diff(g.get_coordinates(rect), axis=0)[:2]
        lengths = np.linalg.norm(sides, axis=1)
        width, depth = max(lengths), min(lengths)
        # The station's connected interchange canopies need their own model.
        if width > 13 or depth > 5:
            continue
        # Some polygons include the entire concrete pad. Prefer the recorded
        # shelter dimensions where the installation notes give both.
        size = re.search(r"(\d+\.\d+)m x (\d+\.\d+)m", note)
        if size:
            width, depth = map(float, size.groups())
        style = {"Wood": "timber", "Brick": "brick", "Concrete": "concrete"}.get(
            a["Material"], "poster" if a["Owner"] == "oOh!media" else "glass"
        )
        yield (
            a["OBJECTID"],
            np.array(rect.centroid.coords[0]),
            unit(sides[lengths.argmax()]),
            width,
            min(depth, 3),
            style,
        )
    for oid, centre, axis, width, depth, style in UNLISTED:
        yield oid, np.array(centre), unit(np.array(axis)), width, depth, style


def structures(rows):
    """
    The council's own 3D models near these [x, z], by the level they draw at,
    and the parts of others in JOINED, by shelter.
    """
    result = subprocess.check_output(
        ["node", "scripts/traffic/wellington/shelter_models.mjs"],
        input=json.dumps(
            {
                "sites": rows,
                "joined": [[oid, x, -y, reach] for oid, (x, y, reach) in JOINED.items()],
            }
        ).encode(),
    )
    levels, joined = {}, {}
    for piece in json.loads(result):
        plan = np.array(piece["plan"]) * [1, -1]
        rect = g.MultiPoint(plan).minimum_rotated_rectangle
        if rect.geom_type != "Polygon":
            continue
        sides = np.diff(g.get_coordinates(rect), axis=0)[:2]
        lengths = np.linalg.norm(sides, axis=1)
        piece["centre"] = np.array(rect.centroid.coords[0])
        piece["axis"] = unit(sides[lengths.argmax()])
        piece["size"] = max(lengths), min(lengths)
        piece["box"] = plan.min(axis=0), plan.max(axis=0)
        if piece.get("joined"):
            joined.setdefault(piece["joined"], []).append(piece)
        else:
            levels.setdefault(piece["key"].split("/")[0], []).append(piece)
    return levels, joined


def modelled(piece, centre, axes, height):
    """How far off the register has this shelter, if the piece is one like it."""
    length, width = piece["size"]
    if not (length <= 6.8 and 1 <= width <= 2.8):
        return None
    if not 1.8 <= piece["top"] - height <= 3.8 or piece["bottom"] > height + 0.6:
        return None
    turn = [abs(piece["axis"] @ axis) for axis in axes]
    if max(turn) < np.cos(np.radians(25)):
        return None
    axis = axes[int(np.argmax(turn))]
    off = piece["centre"] - centre
    if abs(off @ axis) > 9 or abs(off @ (axis[::-1] * [1, -1])) > 4:
        return None
    return np.linalg.norm(off)


def matches(found, fitted):
    """The models that are these shelters, nearest first, each used once."""
    pairs = []
    for i, (oid, centre, axes, height, _) in enumerate(fitted):
        if oid in PHOTOGRAPHED or oid in UNLIKE:
            continue
        near = [
            (distance, k)
            for k, piece in enumerate(found)
            if (distance := modelled(piece, centre, axes, height)) is not None
        ]
        pairs += [(distance, i, k) for distance, k in near]
    chosen, used = {}, set()
    for _, i, k in sorted(pairs):
        if i not in chosen and k not in used:
            chosen[i] = [found[k]]
            used.add(k)
    # The register can record two shelters end to end as one long one.
    for _, i, k in sorted(pairs):
        _, centre, (axis, _), _, width = fitted[i]
        if i not in chosen or k in used or len(chosen[i]) > 1:
            continue
        first, other = chosen[i][0], found[k]
        sides = (first["centre"] - centre) @ axis, (other["centre"] - centre) @ axis
        if width > 1.4 * first["size"][0] and sides[0] * sides[1] < 0:
            chosen[i].append(other)
            used.add(k)
    return chosen


def covering(found, centre, axis, width, height):
    """A rough block the council's model has over a shelter in the photos."""
    ends = [centre + t * width * axis for t in (-0.3, 0, 0.3)]
    for piece in found:
        area = g.MultiPoint(np.array(piece["plan"]) * [1, -1]).minimum_rotated_rectangle
        if (
            max(piece["size"]) < 5.5
            and 1 < piece["top"] - height < 3.4
            and all(area.buffer(0.5).contains(g.Point(p)) for p in ends)
        ):
            yield piece


def placements():
    """Shelters to draw, and the council's models of them to hide by shelter."""
    mesh = np.load(CACHE / "surface.npz")
    xyz = mesh["xyz"]
    lines = np.stack([xyz[mesh["a"]], xyz[mesh["b"]]], axis=1)
    index = g.STRtree(g.linestrings(lines[:, :, :2]))
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    ground = Ground(ORIGIN)
    lamps = np.fromfile(OUT / "lamps.bin", dtype="i4,i4,i2,u1,u1")
    poles = g.STRtree(g.points(np.c_[lamps["f0"], lamps["f1"]] * [0.1, -0.1]))
    register = [s for s in sites() if s[0] not in LEFT_OUT]
    levels, joined = structures([[s[1][0], -s[1][1]] for s in register])

    def kerbside(centre):
        a, b = lines[index.nearest(g.Point(centre))]
        span = b[:2] - a[:2]
        t = np.clip((centre - a[:2]) @ span / (span @ span), 0, 1)
        kerb = a + t * (b - a)
        return kerb, unit(span), np.linalg.norm(centre - kerb[:2])

    def turned(centre, axis):
        # Near a kerb, use its tangent if a skewed or square footprint would
        # face along it.
        _, along, distance = kerbside(centre)
        return along if distance < 5 and abs(axis @ along) < 0.93 else axis

    fitted = [
        (oid, centre, (axis, turned(centre, axis)), ground(centre[None])[0], width)
        for oid, centre, axis, width, _, _ in register
    ]
    models = matches(levels["7"], fitted)
    stands, hide = [], {}
    for i, (oid, centre, axis, width, depth, style) in enumerate(register):
        if i in models:
            for k, piece in enumerate(models[i]):
                name = -oid if k else oid
                hide[name] = [piece]
                length, across = piece["size"]
                stands.append((name, piece["centre"], piece["axis"], length, across, style))
            continue
        if oid in PHOTOGRAPHED:
            east, north, width, depth = PHOTOGRAPHED[oid]
            centre = np.array([east, north])
        axis = turned(centre, axis)
        if oid in PHOTOGRAPHED:
            blocks = covering(levels["7"], centre, axis, width, ground(centre[None])[0])
            hide[oid] = joined.get(oid) or list(blocks)
        stands.append((oid, centre, axis, width, depth, style))
    # Coarser levels draw some of the same models.
    coarser = [p for level, found in levels.items() if level != "7" for p in found]
    for pieces in hide.values():
        pieces += [
            other
            for other in coarser
            if any(np.linalg.norm(other["centre"] - p["centre"]) < 0.5 for p in pieces)
        ]

    rows = []
    for oid, centre, axis, width, depth, style in stands:
        kerb, along, distance = kerbside(centre)
        # The seal is on the left of each directed edge.
        if oid in FACING:
            bearing = np.radians(FACING[oid])
            axis = np.array([-np.cos(bearing), np.sin(bearing)])
        front = axis[::-1] * [1, -1]
        toward = along[::-1] * [-1, 1] if distance < 5 else kerb[:2] - centre
        if front @ toward < 0 and oid not in FACING:
            axis, front = -axis, -front
        corners = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) @ np.array(
            [axis * width / 2, front * depth / 2]
        )
        # Survey vintages differ. Allow a small setback, never move a
        # shelter across a road or put a post on the carriageway.
        for shift in np.arange(0, 2.51, 0.1):
            pos = centre - shift * front
            footprint = g.Polygon(pos + corners).buffer(0.025)
            if g.intersects(seal, footprint):
                continue
            if not len(poles.query(footprint, predicate="dwithin", distance=0.12)):
                break
        else:
            print("Skipping road conflict", oid)
            continue
        # Fit a level seat and pad. Run the plinth below its downhill
        # corner, but leave steep banks and retaining walls for a site fit.
        samples = ground(np.vstack([pos, pos + corners]))
        # The back wall can meet a bank above floor level. Set clearance
        # under the bench itself rather than raising the whole entrance.
        seat = pos - front * (depth / 2 - 0.42)
        seat_ends = seat + np.array([-0.35, 0.35])[:, None] * width * axis
        height = max(np.median(samples), ground(seat_ends).max() - 0.34)
        if distance < 3.4:
            height = max(height, kerb[2] * SCALE + 0.16)
        footing = height - samples.min() + 0.12
        if footing > 1.65 or np.ptp(samples) > 1.93:
            print("Skipping steep bank", oid)
            continue
        yaw = np.arctan2(axis[1], axis[0])
        rows.append(
            [
                oid,
                round(pos[0], 2),
                round(height, 2),
                round(-pos[1], 2),
                round(yaw, 4),
                round(width, 2),
                round(depth, 2),
                style,
                round(footing, 2),
            ]
        )
    return rows, hide


def bake(city):
    pages = {(x, z) for x, z, _, _ in city["edges"]}
    candidates, models = placements()
    blocked, conflicts = frontage.obstacles(candidates)
    # Where the council's model stood on its own, so can the shelter. Hide just
    # that piece, as its number may be shared with a building.
    conflicts -= {oid for oid, pieces in models.items() if pieces} | CLEARED
    drawn = {row[0] for row in candidates} - conflicts
    for oid, pieces in models.items():
        for piece in pieces if oid in drawn else ():
            low, high = piece["box"]
            x, y = (low + high) / 2
            reach = max(high - low) / 2 + 0.1
            row = [piece["seed"], round(x, 2), round(-y, 2), round(reach, 2)]
            blocked.setdefault(piece["key"], []).append(row)
    print("Skipping building conflicts", sorted(conflicts))
    records = [row for row in candidates if row[0] not in conflicts]
    if not records:
        raise ValueError("No usable WCC bus shelters")
    for oid, x, _, z, *_ in records:
        if (x // 256, z // 256) not in pages:
            raise ValueError(("Missing shelter edge page", oid))
    city["shelters"] = records
    print(len(records), "bus shelters", Counter(r[7] for r in records))

    (OUT / "obstacles.json").write_text(json.dumps(blocked, separators=(",", ":")))


if __name__ == "__main__":
    # Refresh just the street furniture against an existing Wellington bake.
    path = OUT / "manifest.json"
    manifest = json.loads(path.read_bytes())
    bake(manifest["survey"])
    path.write_text(json.dumps(manifest, separators=(",", ":"), allow_nan=False))

"""Fit WCC bus shelter footprints to the baked streets, in local east/north metres."""

import json
import re
from collections import Counter

import frontage
import numpy as np
import shapely as g
from model import CACHE, ORIGIN, OUT, PUBLIC, SCALE, Ground, unit


def sites():
    for a, polygon in frontage.polygons("shelters"):
        if (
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


def placements():
    mesh = np.load(CACHE / "surface.npz")
    xyz = mesh["xyz"]
    lines = np.stack([xyz[mesh["a"]], xyz[mesh["b"]]], axis=1)
    index = g.STRtree(g.linestrings(lines[:, :, :2]))
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    ground = Ground(ORIGIN, overlay=PUBLIC / "terrain-baked/wellington")
    lamps = np.fromfile(OUT / "lamps.bin", dtype="i4,i4,i2,u1,u1")
    poles = g.STRtree(g.points(np.c_[lamps["f0"], lamps["f1"]] * [0.1, -0.1]))
    for oid, centre, axis, width, depth, style in sites():
        a, b = lines[index.nearest(g.Point(centre))]
        span = b[:2] - a[:2]
        t = np.clip((centre - a[:2]) @ span / (span @ span), 0, 1)
        kerb = a + t * (b - a)
        distance = np.linalg.norm(centre - kerb[:2])
        # The seal is on the left of each directed edge. Near a kerb, use
        # that tangent if a skewed or square footprint would face along it.
        along = unit(span)
        if distance < 5 and abs(axis @ along) < 0.93:
            axis = along
        front = axis[::-1] * [1, -1]
        toward = along[::-1] * [-1, 1] if distance < 5 else kerb[:2] - centre
        if front @ toward < 0:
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
        yield [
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


def bake(city):
    pages = {(x, z) for x, z, _, _ in city["edges"]}
    candidates = list(placements())
    blocked, conflicts = frontage.obstacles(candidates)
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
    bake(manifest["wellington"])
    path.write_text(json.dumps(manifest, separators=(",", ":"), allow_nan=False))

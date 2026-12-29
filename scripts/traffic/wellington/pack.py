"""Pack per-km replacement streets. Never duplicate the old asphalt beneath the new."""

import gzip
import json
import struct

import kelburn
import landings
import numpy as np
import overbridges
import shapely as g
import shelters
from lanes import LEVEL
from model import (
    BASE,
    CACHE,
    ORIGIN,
    OUT,
    SCALE,
    SITES,
    STREETS,
    Ground,
    Mesh,
    fit_bridge,
    islands,
    mesh_files,
    read,
    street_slice,
)
from scipy.spatial import cKDTree


def caps_for_tiles(areas, vertices, index):
    caps = {}
    for polygon in areas:
        if polygon.area < 0.08:
            continue
        xy = g.get_coordinates(polygon.segmentize(4).exterior)[:-1]
        ids = index.query(xy)[1]
        points = vertices[ids]
        shape = g.Polygon(points[:, :2])
        if not shape.is_valid:
            continue
        x, y = shape.centroid.coords[0]
        mesh = caps.setdefault(f"{int(x // 1024)}_{int(-y // 1024)}", Mesh(np.zeros(2)))
        tris = g.get_coordinates(g.constrained_delaunay_triangles(shape)).reshape(
            -1, 4, 2
        )
        top = {}
        for coord, h in zip(points[:, :2], points[:, 2] * SCALE):
            top[tuple(coord)] = mesh.point(coord, h + 0.145, 0.167)
        indices = []
        for tri in tris:
            indices.extend(top[tuple(p)] for p in tri[:3])
        for i, (u, v, h) in enumerate(points):
            x, y, z = points[i - 1]
            a = mesh.point([u, v], h * SCALE + 0.145, 0.12)
            b = mesh.point([x, y], z * SCALE + 0.145, 0.12)
            c = mesh.point([u, v], h * SCALE - 0.15, 0.054)
            d = mesh.point([x, y], z * SCALE - 0.15, 0.054)
            indices.extend([a, b, c, c, b, d])
        mesh.far.extend(indices)
        # A continuous pale kerb around the near island. Scale only shapes
        # whose inset remains inside the cap. Keep the original side walls.
        inset = min(0.28, 0.075 * shape.length / shape.area)
        centre = np.array(shape.centroid.coords[0])
        inner = (points[:, :2] - centre) * (1 - inset) + centre
        if shape.area < 1.4 or not shape.contains(g.Polygon(inner)):
            mesh.near.extend(indices)
            continue
        interior = {}
        for k, (u, v, h) in enumerate(points):
            interior[u, v] = mesh.point(inner[k], h * SCALE + 0.145, 0.152)
        for tri in tris:
            mesh.near.extend(interior[tuple(p)] for p in tri[:3])
        mesh.near.extend(indices[len(tris) * 3 :])
        ring = [
            (
                mesh.point(p[:2], p[2] * SCALE + 0.145, 0.286),
                mesh.point(q, p[2] * SCALE + 0.145, 0.238),
            )
            for p, q in zip(points, inner)
        ]
        for k, (a, b) in enumerate(ring):
            c, d = ring[k - 1]
            mesh.near.extend([a, b, c, c, b, d])
    return caps


def align_controls(data, seal, vertices, index):
    # Signs are drawn to the driver's left. Find the first kerb on that
    # side, including splitter islands, and keep the line in the same lane.
    moved = np.zeros(3, int)
    for control in data["controls"]:
        x, z, y, angle, width, kind, _ = control
        point = np.array([x, -z]) / 10
        if not g.contains_xy(seal, *point):
            continue
        axis = np.array([np.cos(angle / 1e4), np.sin(angle / 1e4)])
        if kind != 2:
            # Preserve an existing good fit. Otherwise correct a give-way
            # line crossing a splitter or a post standing in a live lane.
            line = (
                point
                + np.linspace(0.10 - width / 2, width / 2 - 0.10, 9)[:, None] * axis
            )
            if g.contains_xy(seal, *line.T).all() and not g.contains_xy(
                seal, *(point + axis * (width / 2 + 0.46))
            ):
                continue
        along = np.arange(-6, 10.1, 0.1)
        best = 1e4
        for back in range(8):
            centre = point + axis[::-1] * [-1, 1] * back
            xy = centre + along[:, None] * axis
            inside = g.contains_xy(seal, *xy.T)
            if not inside[60]:
                continue
            hits = along[~inside]
            if not len(hits) or hits[-1] < 0.35:
                continue
            edge = hits[hits > 0][0] - 0.05
            other = hits[hits < 0][-1] + 0.05 if hits[0] < 0 else -6
            span = min(width, edge - other)
            if span < 2.4 or abs(edge - span / 2) > 4:
                continue
            stop = centre + axis * (edge - span / 2)
            # Reject a kerb that belongs to a different level or an island
            # narrower than the sign's setback.
            h = vertices[index.query(stop)[1], 2]
            if abs(h - y / 100) > 1.5 or g.contains_xy(
                seal, *(centre + axis * (edge + 0.46))
            ):
                continue
            score = back * 0.55 + abs(edge - span / 2)
            if score < best:
                best = score
                control[:3] = [
                    round(stop[0] * 10),
                    round(-stop[1] * 10),
                    round((h - 0.19 / SCALE) * 100),
                ]
                control[4] = round(float(span), 2)
        moved[kind] += best < 1e4
    return moved


def trim(data, seal, vertices, index, mouths, surface):
    def covered(points):
        _, ids = index.query(points[:, :2])
        inside = g.contains_xy(seal, *points[:, :2].T)
        return inside & (abs(vertices[ids, 2] - points[:, 2]) < 3.5)

    roads = []
    for r in data["roads"]:
        if r.get("deck") and r.get("bridge") and r["id"] in overbridges.SURVEYED:
            rows = np.array(r["rows"]).reshape(-1, 9)
            survey = overbridges.surveyed_segments(rows, seal)
            cuts = np.r_[0, np.flatnonzero(np.diff(survey)) + 1, len(survey)]
            for start, end in zip(cuts, cuts[1:]):
                part = street_slice(r, start, end + 1)
                if "piers" in r and len(cuts) > 2:
                    # Each pier is indexed by row. Assign shared stations
                    # to the following slice so the pier appears once.
                    piers = np.array(r["piers"]).reshape(-1, 2)
                    stop = end + int(end == len(survey))
                    own = (piers[:, 0] >= start) & (piers[:, 0] < stop)
                    part["piers"] = (piers[own] - [start, 0]).ravel().tolist()
                if survey[start]:
                    part["surveyDeck"] = True
                roads.append(part)
            continue
        if r.get("deck") and r["id"] in overbridges.CROSSING_WAYS:
            overbridges.fit_crossing(r, vertices, index, SCALE)
        rows = np.array(r["rows"]).reshape(-1, 9)
        if r.get("deck"):
            fitted = r["id"] in overbridges.CROSSING_WAYS or r.get("pilotWalks")
            keep = np.ones(len(rows) - 1, bool)
            if not fitted:
                keep = ~overbridges.landed(rows, seal, vertices, index, SCALE, 0.35)
        else:
            p = rows[:, [0, 1, 5]] * [0.1, -0.1, 0.01]
            keep = ~covered((p[1:] + p[:-1]) / 2)
        if not r.get("deck"):
            roads.extend(landings.meet(r, keep, surface))
        else:
            for first, end in overbridges.stretches(keep):
                part = street_slice(r, first, end + 1)
                roads.append(part if fitted else landings.land(part, surface))
    data["roads"] = roads
    if data["corners"]:
        pt = np.array([r[:3] for r in data["corners"]]) * [0.1, -0.1, 0.01]
        data["corners"] = [
            r for r, skip in zip(data["corners"], covered(pt)) if not skip
        ]
    # Centre each limit line in its approach lane. A generous spatial
    # query alone could move a post onto the opposite side of a junction.
    for control in data["controls"]:
        x, z, y, angle, width, kind, _ = control
        point = np.array([x, z]) * [0.1, -0.1]
        axis = np.array([np.cos(angle / 1e4), np.sin(angle / 1e4)])
        if kind == 2 or not covered(np.array([[*point, y / 100]]))[0]:
            continue
        at_mouth = mouths.query(point)[0] < 12
        # The private street beside the viaduct narrows to two 2.4 m
        # lanes. Measure beyond the parapet and its flared corner.
        narrow = np.linalg.norm(point - kelburn.EAST) < 7
        minimum, maximum = (4.4, 5.1) if narrow else (5.2, 12)
        for back in np.arange(0, 13, 1):
            c = point + axis[::-1] * [-1, 1] * back
            along = np.arange(-8, 10.1, 0.2)
            xy = c + axis * along[:, None]
            inside = g.contains_xy(seal, *xy.T)
            if not inside[40]:
                break
            hits = np.flatnonzero(~inside)
            if not len(hits) or hits.min() > 40 or hits.max() < 40:
                continue
            left, right = (
                along[hits[hits < 40][-1]] + 0.1,
                along[hits[hits > 40][0]] - 0.1,
            )
            # On a reconstructed side street we know the original lane
            # width. Back up beyond the flare so the give-way triangle
            # behind the line doesn't land on the returning footpath.
            if at_mouth and right - left > 2 * width + 0.5:
                continue
            if minimum < right - left < maximum:
                w = (right - left) / 2
                stop = c + axis * (right - w / 2)
                h = vertices[index.query(stop)[1], 2]
                control[:3] = [
                    round(stop[0] * 10),
                    round(-stop[1] * 10),
                    round((h - 0.19 / SCALE) * 100),
                ]
                control[4] = round(float(w), 2)
                break


def lay(block, xyz):
    """
    Each vertex's place across its road in lanes and along it in m, the lanes
    there are, 0 for none, and which of the lines at their sides are painted.
    """
    lane = block["lane"].copy()
    owner = block["owner"]
    for road in np.unique(owner[owner >= 0]):
        own = owner == road
        # It runs over or under the seal here.
        if np.median(abs(xyz[own, 2] - block["level"][own])) > LEVEL:
            lane[own] = 0
    return lane


def run():
    manifest = read("roads/streets/manifest.json")
    tiles = {(x, z): [low, high] for x, z, low, high in manifest["tiles"]}
    folder = OUT / "streets"
    folder.mkdir(exist_ok=True, parents=True)
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    mesh = np.load(CACHE / "surface.npz")
    vertices, indexes = mesh["xyz"], mesh["ids"]
    elevated = mesh["deck"] < overbridges.DECK_REACH
    index = cKDTree(vertices[:, :2])
    mouths = cKDTree(np.load(CACHE / "mouths.npy"))
    surveyed = seal
    areas = list(islands(seal))
    caps = caps_for_tiles(areas, vertices, index)
    # Retire OSM ribbons that run down the middle of a divided road too.
    seal = g.MultiPolygon(
        [
            g.Polygon(p.exterior, [r for r in p.interiors if g.Polygon(r).area >= 400])
            for p in seal.geoms
        ]
    )
    g.prepare(seal)
    surface = landings.Seal(vertices, mesh["faces"], seal)
    offset = 0
    changed = []
    before = after = signals = 0
    for file in mesh_files():
        x, z = map(int, file.stem.split("_"))
        block = np.load(file)
        n = len(block["xyz"])
        xyz = vertices[indexes[offset : offset + n]]
        offset += n
        assert len(xyz) < 65536
        native = STREETS / (file.stem + ".json")
        data = (
            json.loads(native.read_bytes())
            if native.exists()
            else {"roads": [], "corners": [], "controls": [], "tracks": []}
        )
        before += sum(len(r["rows"]) // 9 - 1 for r in data["roads"])
        if file.stem == kelburn.TILE:
            kelburn.fit(data, SCALE, caps.setdefault(file.stem, Mesh(np.zeros(2))))
        if file.stem == "0_-1":
            bridge = caps.setdefault(file.stem, Mesh(np.zeros(2)))
            bridge.offset = SITES["easdale"] - ORIGIN
            fit_bridge(
                "easdale", "Bolton St", data, bridge, SCALE, Ground(SITES["easdale"], BASE)
            )
        raised = elevated[indexes[offset - n : offset]]
        if raised.any():
            bridge = caps.setdefault(file.stem, Mesh(np.zeros(2)))
            bridge.offset = np.zeros(2)
            overbridges.underside(bridge, xyz, block["faces"], raised, SCALE)
        if file.stem in caps:
            data["pilot"] = caps[file.stem].export()
        trim(data, seal, vertices, index, mouths, surface)
        signals += align_controls(data, surveyed, vertices, index)
        after += sum(len(r["rows"]) // 9 - 1 for r in data["roads"])
        side, wear = block["wear"].T
        across, along, lanes, lines = lay(block, xyz).T
        xz = (xyz[:, :2] * [1, -1] - np.array([x, z]) * 1024) * 50
        assert xz.min() >= -0.01 and xz.max() <= 51200.01
        packed = (
            np.rint(
                np.c_[
                    xz,
                    (xyz[:, 2] + 10) * 100,
                    side.clip(-30, 30) * 100,
                    wear * 1000,
                    across.clip(-30, 30) * 1000,
                    along * 100,
                    lines * 8000 + lanes * 1000,
                ]
            )
            .astype("<i4")
            .astype("<u2")
        )
        # Order vertices by first use, then encode each channel as unsigned
        # 16-bit differences. This is lossless, including over wrap-around.
        indices = block["faces"].astype("<u2").ravel()
        first = np.unique(indices, return_index=True)[1]
        order = indices[np.sort(first)]
        reverse = np.zeros(n, "<u2")
        reverse[order] = np.arange(len(order))
        indices = np.diff(reverse[indices], prepend=np.uint16(0))
        packed = np.diff(packed[order], axis=0, prepend=np.zeros((1, 8), "<u2")).T
        meta = json.dumps(data, separators=(",", ":"), allow_nan=False).encode()
        packet = struct.pack("<4sIII", b"WCC3", len(order), indices.size, len(meta))
        packet += packed.tobytes() + indices.tobytes() + meta
        (folder / (file.stem + ".bin")).write_bytes(gzip.compress(packet, 6, mtime=0))
        low, high = tiles.get((x, z), [1e4, -1e4])
        tiles[x, z] = [
            min(low, int(xyz[:, 2].min()) - 1),
            max(high, int(xyz[:, 2].max()) + 1),
        ]
        changed.append(file.stem)
    print(signals, "give way, stop and signal approaches aligned")
    assert offset == len(indexes)
    manifest["tiles"] = [[*key, *values] for key, values in tiles.items()]
    manifest["survey"] = {"streets": changed}
    (OUT / "landings.json").write_text(json.dumps(surface.moved, separators=(",", ":")))
    (CACHE / "packed.json").write_text(json.dumps(manifest, separators=(",", ":")))
    print(
        len(changed), "WCC packets", before, "native segments before", after, "retained"
    )


def index():
    """List the packed streets, once their edges and shelters are baked too."""
    manifest = json.loads((CACHE / "packed.json").read_bytes())
    manifest["survey"]["edges"] = json.loads((CACHE / "pages.json").read_bytes())
    shelters.bake(manifest["survey"])
    manifest["attribution"] = (
        "Adapted from Wellington City Council CC BY 4.0 and © OpenStreetMap contributors ODbL"
    )
    (OUT / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")))
    cuts = (CACHE / "cuts.txt").read_text().splitlines()
    (OUT / "cuts.json").write_text(json.dumps(cuts, separators=(",", ":")))


if __name__ == "__main__":
    run()

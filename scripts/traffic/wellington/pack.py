"""Pack per-km replacement streets. Never duplicate the old asphalt beneath the new."""

import gzip
import json
import struct

import bridges
import highways
import kelburn
import landings
import numpy as np
import overbridges
import parade
import posts
import shapely as g
import shelters
import tracks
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
from squares import paved_over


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


def trim(data, seal, vertices, index, surface):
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
            overbridges.shoulders(r)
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
    parade.lanes(lane, owner, xyz[:, :2])
    return lane


def run():
    manifest = read("roads/streets/manifest.json")
    tiles = {(x, z): [low, high] for x, z, low, high in manifest["tiles"]}
    folder = OUT / "streets"
    folder.mkdir(exist_ok=True, parents=True)
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    mesh = dict(np.load(CACHE / "surface.npz"))
    vertices, indexes = mesh["xyz"], mesh["ids"]
    elevated = bridges.elevated(mesh, Ground(ORIGIN))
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
    # Nor does one run on over a highway.
    paved = highways.paved(seal)
    # Nor where there's a square now.
    covered = paved | paved_over()
    g.prepare(covered)
    offset = 0
    changed = []
    squares, paths = {}, {}
    before = after = 0
    for file in mesh_files():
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
        paths |= bridges.widen(data)
        raised = elevated[indexes[offset - n : offset]]
        if raised.any():
            bridge = caps.setdefault(file.stem, Mesh(np.zeros(2)))
            bridge.offset = np.zeros(2)
            overbridges.underside(bridge, xyz, block["faces"], raised, SCALE)
        trim(data, covered, vertices, index, surface)
        after += sum(len(r["rows"]) // 9 - 1 for r in data["roads"])
        for road in data["roads"]:
            if road["id"] in paths and road.get("deck"):
                bridge = caps.setdefault(file.stem, Mesh(np.zeros(2)))
                bridge.offset = np.zeros(2)
                bridges.footpaths(road, paths[road["id"]], bridge)
        squares[file.stem] = data
    assert offset == len(indexes)

    def height(p):
        return vertices[index.query(p, workers=-1)[1], 2]

    roads = posts.Roads(surveyed, vertices)
    posts.place(squares, surveyed, mouths, height, roads)
    tracks.settle(squares, highways.paved(surveyed), height)
    for cap in caps.values():
        cap.offset = np.zeros(2)
    bridges.hold_up(
        squares, paths, mesh, elevated, areas, caps, lambda: Mesh(np.zeros(2))
    )
    offset = 0
    for file in mesh_files():
        x, z = map(int, file.stem.split("_"))
        block = np.load(file)
        n = len(block["xyz"])
        xyz = vertices[indexes[offset : offset + n]]
        offset += n
        data = squares[file.stem]
        low, high = tiles.get((x, z), [1e4, -1e4])
        if file.stem in caps:
            data["pilot"] = caps[file.stem].export()
            # A bridge's columns stand below its square's own streets.
            low = min(low, int(min(data["pilot"]["vertices"][1::6]) / 1000 / SCALE) - 1)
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
        tiles[x, z] = [
            min(low, int(xyz[:, 2].min()) - 1),
            max(high, int(xyz[:, 2].max()) + 1),
        ]
        changed.append(file.stem)
    assert offset == len(indexes)
    manifest["tiles"] = [[*key, *values] for key, values in tiles.items()]
    manifest["survey"] = {"streets": changed}
    (OUT / "landings.json").write_text(json.dumps(surface.moved, separators=(",", ":")))
    (CACHE / "packed.json").write_text(json.dumps(manifest, separators=(",", ":")))
    region = json.dumps(posts.regions(manifest, roads), separators=(",", ":"))
    (OUT / "controls.json").write_text(region)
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

"""Station data and a continuous height model in east, north and unscaled metres.

The source does not specify the vertical datum. Use the existing traffic
grade to identify the road level and bound corrections to the terrain.
"""

import json
import sys
from collections import Counter
from pathlib import Path

import approaches
import kelburn
import numpy as np
import overbridges
import shapely as g
from fetch import CACHE, features
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pilot"))
import bake
from bake import (
    ORIGIN,
    PUBLIC,
    SCALE,
    Ground,
    drives,
    unit,
)
from network import smooth

# Reuse the same local frame, clipping and deck solver in every build stage.
BASE = CACHE / "base"
read = bake.read
Mesh = bake.Mesh
SITES = bake.SITES
street_slice = bake.street_slice
fit_bridge = bake.fit_bridge

OUT = Path("public/roads/wellington")
STREETS = PUBLIC / "roads/streets"
SKIP = {
    "State Highway",
    "Carpark",
    "Walkway",
    "Pedestrian Mall",
    "Public Path/private Driveway",
}


def lines(layer):
    for f in features(layer):
        a = f["attributes"]
        if layer == "path" and (a["grade_seperated"] or "").lower().startswith("y"):
            continue
        for path in f["geometry"]["paths"]:
            p = np.asarray(path, float)
            p[:, :2] -= ORIGIN
            if len(p) > 1:
                yield a, p


def resample(p, step):
    length = np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1)
    count = np.ceil(length / step).astype(int).clip(1)
    t = np.arange(sum(count)) - np.repeat(count.cumsum() - count, count)
    pts = np.repeat(p[:-1], count, axis=0)
    pts += np.repeat(np.diff(p, axis=0) / count[:, None], count, axis=0) * t[:, None]
    return np.vstack([pts, p[-1]])


def source():
    axes = {a["carr_way_no"]: (a, p) for a, p in lines("axis") if a["carr_way_no"]}
    polygons, waypoints, ends = [], [], []
    lower = {}
    reject = Counter()
    km = 0
    records = []
    for f in features("seal"):
        a = f["attributes"]
        kind = a["cway_hierarchy"]
        name = a["road_name"] or ""
        if kind in SKIP or name.lower().endswith("tunnel"):
            reject[kind] += 1
            continue
        if all(
            "overbridge" in (a[k] or "").lower() for k in ("start_name", "end_name")
        ):
            reject["deck"] += 1
            continue
        key = a["carr_way_no"]
        suburb = None
        if key in axes:
            meta, axis = axes[key]
            assert meta["ramm_road_id"] == a["road_id"]
            suburb = meta["suburb"]
            if key == kelburn.SECTION:
                # The bridge supplies its own paint. Do not project its
                # lane coordinates onto Glenmore Street underneath.
                axis = np.vstack([kelburn.WEST, axis[-2:]])
            p = g.get_coordinates(g.LineString(axis).segmentize(1.5))
            tangent = unit(np.gradient(p, axis=0))
            paint = kind in {
                "Principal",
                "Collector",
                "Sub-Collector",
                "Arterial",
                "Rural 1",
            }
            s = np.r_[0, np.linalg.norm(np.diff(p, axis=0), axis=1).cumsum()]
            waypoints.append(np.c_[p, tangent, s, np.full(len(p), int(paint))])
            ends.extend(axis[[0, -1]])
        rings = [np.array(r) - ORIGIN for r in f["geometry"]["rings"]]
        polygon = g.Polygon(rings[0], rings[1:]).buffer(0)
        if key in overbridges.CROSSINGS:
            lower[key] = polygon
        if polygon.is_empty:
            reject["empty"] += 1
            continue
        polygons.append(polygon)
        km += (a["length_m"] or 0) / 1000
        records.append((key, name, suburb, a["length_m"], a["end_name"]))
    print("planar", len(polygons), round(km, 2), "km", reject, flush=True)
    (CACHE / "sections.json").write_text(json.dumps(records))
    # Seal tiny cracks between adjacent survey polygons before simplifying.
    # Perform the expensive topology work once, before cutting display tiles.
    parts = g.simplify(np.array(polygons), 0.035)
    network = g.union_all(parts, grid_size=0.02)
    print("merged", g.get_num_coordinates(network), flush=True)
    network = network.buffer(0.09, quad_segs=1).buffer(-0.09, quad_segs=1)
    network = g.orient_polygons(g.simplify(network, 0.14))
    ground = Ground(ORIGIN, BASE)
    network, mouths, links = approaches.extend(
        network, STREETS, lambda xy: ground(xy) / SCALE
    )
    network = overbridges.separate(network, lower)
    np.save(CACHE / "mouths.npy", np.asarray(mouths).reshape(-1, 2))
    np.save(CACHE / "links.npy", np.asarray(links).reshape(-1, 5))
    print("simplified", g.get_num_coordinates(network), network.area, flush=True)
    (CACHE / "seal.wkb").write_bytes(g.to_wkb(network))
    np.save(CACHE / "axis.npy", np.vstack(waypoints))
    np.save(CACHE / "ends.npy", ends)


def mesh_files():
    for name in (CACHE / "tiles.txt").read_text().splitlines():
        yield CACHE / "mesh" / name


def islands(seal):
    # Include roundabout centres and narrow splitter islands. The much
    # larger interior rings are blocks of land with their own terrain.
    for polygon in seal.geoms:
        for ring in polygon.interiors:
            area = g.Polygon(ring)
            if area.area < 400:
                yield area


def samples():
    kerbs = []
    for a, p in lines("kerb"):
        v = resample(p, 1.7)
        kerbs.append(np.c_[v, np.full(len(v), a["feat_code"] != "eos")])
    np.save(CACHE / "kerb.npy", np.vstack(kerbs))
    paths = [
        g.get_coordinates(g.LineString(p).segmentize(0.7)) for _, p in lines("path")
    ]
    np.save(CACHE / "path.npy", np.vstack(paths))
    access = [g.get_coordinates(d.segmentize(1)) - ORIGIN for d in drives()]
    np.save(CACHE / "drives.npy", np.vstack(access))
    roads = []
    for file in sorted(STREETS.glob("*_*.json")):
        for road in json.loads(file.read_bytes())["roads"]:
            if road.get("deck"):
                continue
            rows = np.array(road["rows"]).reshape(-1, 9)
            roads.append(
                np.c_[rows[:, :2] * [0.1, -0.1], rows[:, 5] / 100 + 0.19 / SCALE]
            )
    np.save(CACHE / "traffic.npy", np.vstack(roads))


class Heights:
    def __init__(self):
        self.ground = Ground(ORIGIN, BASE)
        self.traffic = np.load(CACHE / "traffic.npy")
        self.routes = cKDTree(self.traffic[:, :2])
        pts = np.load(CACHE / "kerb.npy")
        # Limit the weight of densely digitised arcs. Preserve distinct levels.
        cells = np.floor(pts[:, :3] * [1, 1, 0.5]).astype(np.int64)
        key = (cells[:, 0] * 65536 + cells[:, 1]) * 2048 + cells[:, 2]
        self.pts = pts[np.unique(key, return_index=True)[1]]
        self.kerbs = cKDTree(self.pts[:, :2])
        self.axes = np.load(CACHE / "axis.npy")
        self.index = cKDTree(self.axes[:, :2])
        ends = np.load(CACHE / "ends.npy")
        ids = cKDTree(ends).query_ball_point(ends, 0.75)
        centres = np.unique([ends[v].mean(axis=0) for v in ids if len(v) >= 3], axis=0)
        centres = np.vstack([centres, np.load(CACHE / "mouths.npy")])
        self.junctions = cKDTree(centres)
        self.coeff = self.fit(centres, 64, 8)[0]

    def fit(self, xy, count, radius):
        terrain = self.ground(xy) / SCALE + 0.15
        d, i = self.routes.query(xy, 4)
        w = 1 / (1 + d**2)
        prior = (self.traffic[i, 2] * w).sum(axis=1) / w.sum(axis=1)
        prior += (terrain - prior) * smooth((d[:, 0] - 4) / 6)
        dist, idx = self.kerbs.query(xy, count)
        delta = self.pts[idx, :2] - xy[:, None]
        z = self.pts[idx, 2] - prior[:, None]
        # Heights on separate levels must never be averaged, even for
        # kerbs that coincide exactly where the motorway passes below.
        weight = np.exp(-0.5 * (dist / radius) ** 2) * (abs(z) < 1.75 + dist * 0.21)
        design = np.empty((*z.shape, 3))
        design[:, :, :2] = delta
        design[:, :, 2] = 1
        w = weight
        for _ in range(2):
            a = design.transpose(0, 2, 1) * w[:, None]
            lhs = a @ design + np.diag([1.2, 1.2, 0.18])
            coef = np.linalg.solve(lhs, a @ z[:, :, None])[:, :, 0]
            error = (design @ coef[:, :, None])[:, :, 0] - z
            w = weight / (1 + (error / 0.28) ** 2)
        coef[:, 2] = prior + np.clip(coef[:, 2], -1.35, 1.35)
        return coef, prior

    def __call__(self, p):
        coeff, _ = self.fit(p, 24, 4.8)
        d, i = self.junctions.query(p)
        local = self.coeff[i]
        plane = local[:, 2] + (local[:, :2] * (p - self.junctions.data[i])).sum(axis=1)
        grade = coeff[:, 2]
        return grade + np.clip(plane - grade, -1, 1) * smooth((14 - d) / 8)

    def wear(self, p):
        """How far each point is from its street's middle, and how sure that
        traffic keeps to its wheel tracks there."""
        dist, index = self.index.query(p)
        rows = self.axes[index]
        side = ((p - rows[:, :2]) * rows[:, [3, 2]] * [1, -1]).sum(axis=1)
        weight = smooth((self.junctions.query(p)[0] - 6) / 9) * smooth((10 - dist) / 5)
        return np.c_[side, weight]


def tiles(network):
    x, y, u, v = network.bounds
    for i in range(int(x // 1024), int(u // 1024) + 1):
        for j in range(int(-v // 1024), int(-y // 1024) + 1):
            west, south = i * 1024, -(j + 1) * 1024
            part = g.clip_by_rect(network, west, south, west + 1024, south + 1024)
            if not part.is_empty:
                yield i, j, part


def triangulate(cells, owner):
    """
    The seal's triangles, and the road each vertex belongs to: one between two
    roads is in both. `lanes.pieces` has cut the seal so that neighbours share
    their corners, so no triangle needs any but its own piece's.
    """
    parts, cell = g.get_parts(g.constrained_delaunay_triangles(cells), return_index=True)
    faces = g.get_coordinates(parts).reshape(-1, 4, 2)[:, :3]
    a, b, c = faces.transpose(1, 0, 2)
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (
        b[:, 1] - a[:, 1]
    )
    assert abs(abs(area).sum() / 2 - g.area(cells).sum()) < 0.1
    # Quantise in global coordinates before deduplication so neighbours
    # publish exactly the same positions on their common edge.
    mm = np.rint(faces * 50).astype(np.int32)
    road = np.repeat(owner[cell], 3)
    points, index = np.unique(
        np.c_[mm.reshape(-1, 2), road], axis=0, return_inverse=True
    )
    ids = index.reshape(-1, 3)
    a, b, c = mm.transpose(1, 0, 2)
    cross = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (
        b[:, 1] - a[:, 1]
    )
    ids[cross < 0] = ids[cross < 0, ::-1]
    return points[:, :2] / 50, ids[cross != 0], points[:, 2]

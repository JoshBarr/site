"""Fit WCC parcel frontages and house access to the same graded kerb as the footpaths."""

import json
from pathlib import Path

import numpy as np
import shapely as g
from fetch import features
from model import CACHE, ORIGIN, PUBLIC, SCALE, Ground, drives, unit
from rasterio.warp import transform
from scipy.spatial import cKDTree


def polygons(layer):
    for f in features(layer):
        rings = f["geometry"].get("rings", [])
        if not rings:
            continue
        # Only simple exterior outlines define an unambiguous street frontage.
        if len(rings) != 1:
            continue
        p = g.Polygon(np.array(rings[0]) - ORIGIN)
        if p.is_valid:
            yield f["attributes"], p


def barriers():
    data = json.loads(Path(".cache/details/osm_barriers.json").read_bytes())
    pts = [p for w in data["elements"] for p in w["geometry"]]
    xy = (
        np.array(
            transform(
                "EPSG:4326",
                "EPSG:2193",
                [p["lon"] for p in pts],
                [p["lat"] for p in pts],
            )
        ).T
        - ORIGIN
    )
    return g.linestrings(
        xy,
        indices=np.repeat(
            np.arange(len(data["elements"])),
            [len(w["geometry"]) for w in data["elements"]],
        ),
    )


def nearest(index, points, radius):
    return index.query(points, distance_upper_bound=radius)[0] < radius


class Kerb:
    def __init__(self, mesh):
        self.p = mesh["xyz"][mesh["a"], :2]
        self.span = mesh["xyz"][mesh["b"], :2] - self.p
        self.index = cKDTree(self.p + self.span / 2)

    def project(self, xy):
        # Test the actual closest points on the candidate segments.
        _, ids = self.index.query(xy, 8)
        v = self.span[ids]
        along = ((xy[:, None] - self.p[ids]) * v).sum(axis=2) / (v * v).sum(axis=2)
        q = self.p[ids] + along.clip(0, 1)[:, :, None] * v
        d = np.linalg.norm(xy[:, None] - q, axis=2)
        key = np.arange(len(xy)), d.argmin(axis=1)
        return q[key], ids[key], along[key].clip(0, 1)


def candidates(kerb, seal):
    lots = np.array([p for _, p in polygons("lots") if 80 < p.area < 3500])
    footprints = json.loads(Path(".cache/buildings/footprints.json").read_bytes())[
        "buildings"
    ]
    buildings = np.array(
        [g.Polygon(np.reshape(r, (-1, 2)) - ORIGIN) for _, _, r in footprints]
    )
    height = np.array([h for _, h, _ in footprints])
    fixed = g.STRtree(buildings)
    area = g.area(buildings)
    garages = (area >= 15) & (area < 50) & (height < 4.8)
    houses = (area >= 50) & (area <= 320) & (height < 11)
    centres = g.centroid(buildings)
    # Require a single cadastral lot at the building centre.
    b, k = g.STRtree(lots).query(centres, predicate="within")
    sel = (np.bincount(b)[b] == 1) & (houses[b] | garages[b])
    b, k = b[sel], k[sel]
    c = g.get_coordinates(centres[b])
    q, ids, _ = kerb.project(c)
    distance = np.linalg.norm(c - q, axis=1)
    forward = unit(c - q)
    normal = unit(kerb.span[ids])[:, ::-1] * [1, -1]
    use = (distance < 27) & (distance > 4) & ((forward * normal).sum(axis=1) > 0.92)
    # Stop the access at the first wall, never at the building centroid.
    b, k, q, c = b[use], k[use], q[use], c[use]
    ray = g.linestrings(np.stack([q, c], axis=1))
    wall = g.intersection(ray, g.boundary(buildings[b]))
    stop = g.get_coordinates(g.get_point(g.shortest_line(g.points(q), wall), 1))
    if len(stop) != len(q):
        valid = ~g.is_empty(wall)
        q, c, b, k = q[valid], c[valid], b[valid], k[valid]
    v = unit(c - q)
    access = g.linestrings(np.stack([q + 0.4 * v, stop], axis=1))
    width = np.where(garages[b], 1.30, 0.56)
    usable = np.linalg.norm(stop - q, axis=1) > 2.6
    # Exclude other buildings, existing fences and shortcuts through a neighbour.
    for tree, gap in [(fixed, 0.08), (g.STRtree(barriers()), 0.1)]:
        i, j = tree.query(access, predicate="dwithin", distance=width + gap)
        usable[i[j != b[i]] if tree is fixed else i] = False
    i, j = g.STRtree(lots).query(access, predicate="crosses")
    usable[i[j != k[i]]] = False
    usable &= ~g.intersects(seal, access)
    homes = np.unique(k[houses[b]])
    fronts = lots[homes]
    ring = g.get_exterior_ring(g.orient_polygons(fronts))
    xy, owner = g.get_coordinates(ring, return_index=True)
    ends = np.flatnonzero(owner[1:] == owner[:-1])
    left, right = xy[ends], xy[ends + 1]
    mid = (left + right) / 2
    span = right - left
    length = np.linalg.norm(span, axis=1)
    q2, _, _ = kerb.project(mid)
    delta = mid - q2
    d = np.linalg.norm(delta, axis=1)
    inward = unit(span)[:, ::-1] * [-1, 1]
    face = (length > 2) & (length < 40) & (d < 8) & (d > 2.0)
    face &= (inward * unit(delta)).sum(axis=1) > 0.93
    face &= ~g.contains_xy(seal, *mid.T)
    fences = g.linestrings(np.stack([left[face], right[face]], axis=1))
    return buildings, fences, q[usable], stop[usable], width[usable]


def samples(lines, step):
    # One list of endpoints per polyline with connected segment indices.
    coords, owner = g.get_coordinates(g.segmentize(lines, step), return_index=True)
    i = np.flatnonzero(owner[1:] == owner[:-1])
    return coords, i, owner


def run():
    mesh = np.load(CACHE / "surface.npz")
    kerb = Kerb(mesh)
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    buildings, fronts, q, stop, widths = candidates(kerb, seal)
    print(len(fronts), "candidate frontages", len(q), "entrances", flush=True)
    ground = Ground(ORIGIN, overlay=PUBLIC / "terrain-baked/wellington")
    access = np.array([g.LineString(g.get_coordinates(d) - ORIGIN) for d in drives()])
    # Keep connected WCC driveways, regardless of digitising direction.
    start = g.get_coordinates(g.get_point(access, 0))
    end = g.get_coordinates(g.get_point(access, -1))
    near = nearest(kerb.index, start, 10) | nearest(kerb.index, end, 10)
    mapped = access[near & (g.length(access) > 3)]
    # A parking record provides a stronger clue for a driveway than a random
    # gap between houses. Require a perpendicular pose that faces the street.
    cars = np.fromfile(PUBLIC / "roads/parking.bin", dtype="i4,i4,u2,u1,i1,i1")
    car = np.c_[cars["f0"], -cars["f1"]] / 10
    p, _, _ = kerb.project(car)
    direction = cars["f3"] * (np.pi / 128)
    v = np.c_[np.sin(direction), -np.cos(direction)]
    length = np.linalg.norm(car - p, axis=1)
    mask = (
        (length > 4.8) & (length < 13) & (abs((v * unit(car - p)).sum(axis=1)) > 0.95)
    )
    lines = g.linestrings(
        np.stack([p[mask], (car + unit(car - p) * 2.5)[mask]], axis=1)
    )
    fixed = g.STRtree(buildings)
    valid = np.ones(len(lines), bool)
    for tree, gap in [
        (fixed, 1.15),
        (g.STRtree(barriers()), 1.25),
        (g.STRtree(mapped), 2.2),
    ]:
        valid[tree.query(lines, predicate="dwithin", distance=gap)[0]] = False
    vehicle = np.r_[mapped, lines[valid]]
    # Carry paths slightly under the façade to absorb survey differences.
    links = g.linestrings(np.stack([q, stop + 0.65 * unit(stop - q)], axis=1))
    keep = np.ones(len(links), bool)
    keep[g.STRtree(vehicle).query(links, predicate="dwithin", distance=1.75)[0]] = False
    # Prefer a garage where an inferred path would overlap its drive.
    i, j = g.STRtree(links).query(links, predicate="dwithin", distance=1.6)
    keep[i[(widths[i] < widths[j]) | ((widths[i] == widths[j]) & (i > j))]] = False
    lines = np.r_[vehicle, links[keep]]
    half = np.r_[np.full(len(vehicle), 1.32), widths[keep]]
    xy, i, owner = samples(lines, 2.25)
    d = np.linalg.norm(xy - kerb.project(xy)[0], axis=1)
    # Restrict long rural ways to the surveyed frontage.
    near = (d < 32) & ~g.contains_xy(seal, *xy.T)
    centre = (xy[i] + xy[i + 1]) / 2
    use = near[i] | near[i + 1]
    use &= ~g.contains_xy(seal, *centre.T)
    hits = fixed.query(g.points(centre), predicate="within")[0]
    use[hits[owner[i[hits]] < len(vehicle)]] = False
    i = i[use]
    # Drop steep inferred approaches before opening a gap in the wall.
    ids = np.unique(np.r_[i, i + 1])
    y = np.zeros(len(xy))
    y[ids] = ground(xy[ids])
    grade = abs(y[i + 1] - y[i]) / np.linalg.norm(xy[i + 1] - xy[i], axis=1).clip(0.01)
    bad = np.zeros(len(lines), bool)
    bad[owner[i[grade > 0.32]]] = True
    i = i[~bad[owner[i]]]
    valid = np.unique(owner[i])
    drives_used = lines[valid[half[valid] > 1]]
    print(len(valid), "accesses", len(drives_used), "vehicle", flush=True)
    # Keep gaps at all entrances, including ones where no new surface fits.
    blocked = np.r_[
        g.buffer(barriers(), 0.85, quad_segs=1),
        g.buffer(lines, half + 0.23, quad_segs=2),
        g.buffer(g.points(car), 2.75, quad_segs=2),
    ]
    tree = g.STRtree(blocked)
    u, v = tree.query(fronts, predicate="intersects")
    for group in np.split(np.arange(len(u)), np.flatnonzero(np.diff(u)) + 1):
        if len(group):
            row = u[group[0]]
            fronts[row] = fronts[row].difference(g.union_all(blocked[v[group]]))
    parts = g.get_parts(fronts)
    parts = parts[(g.length(parts) > 1.1) & (g.get_type_id(parts) == 1)]
    pts, j, parcel = samples(parts, 4.5)
    mids = (pts[j] + pts[j + 1]) / 2
    free = ~g.contains_xy(seal, *mids.T)
    free[
        fixed.query(
            g.linestrings(np.stack([pts[j], pts[j + 1]], axis=1)),
            predicate="dwithin",
            distance=0.28,
        )[0]
    ] = False
    # No boundary along the walking surface itself.
    j = j[free]
    np.savez(
        CACHE / "access.npz",
        xy=xy,
        i=i,
        width=half[owner],
        pts=pts,
        j=j,
        parcel=parcel,
        vehicle=g.get_coordinates(g.segmentize(drives_used, 0.65)),
    )
    print(len(j), "boundary segments", flush=True)


def surfaces(mesh, sections, ground):
    """Meet the actual back of the path at its interpolated height."""
    kerb = Kerb(mesh)
    left, right = mesh["a"], mesh["b"]
    data = np.load(CACHE / "access.npz")
    xy, i, width = data["xy"], data["i"], data["width"]
    pts, j = data["pts"], data["j"]
    direction = np.zeros_like(xy)
    tangent = unit(xy[i + 1] - xy[i])
    direction[i] += tangent
    direction[i + 1] += tangent
    radius = unit(direction)[:, ::-1] * [-1, 1] * width[:, None]
    edges = np.stack([xy - radius, xy + radius], axis=1)
    q = np.vstack([edges.reshape(-1, 2), pts])
    p, ids, t = kerb.project(q)
    a, b = left[ids], right[ids]
    delta = q - p
    s = sections[a] * (1 - t[:, None]) + sections[b] * t[:, None]
    outward = unit(s[:, :2])
    d = (delta * outward).sum(axis=1)
    depth = d - s[:, 4] / 100
    inside = depth < 0
    q[inside] -= (depth[inside] + 0.035)[:, None] * outward[inside]
    heights = ground(q)
    foot = (mesh["xyz"][a, 2] * (1 - t) + mesh["xyz"][b, 2] * t) * SCALE + s[:, 7] / 100
    blend = (1 - depth / 0.9).clip(0, 1)
    heights = np.maximum(heights, heights * (1 - blend) + foot * blend)
    h = np.c_[q, heights]
    edge = h[: 2 * len(xy)].reshape(-1, 2, 3)
    ds = depth[: 2 * len(xy)].reshape(-1, 2)
    pad = np.stack([edge[i, 0], edge[i, 1], edge[i + 1, 0], edge[i + 1, 1]], axis=1)
    pad[:, :, 2] += 0.038
    usable = (ds[i].max(axis=1) > 0.06) | (ds[i + 1].max(axis=1) > 0.06)
    side = np.linalg.norm(pad[:, 1, :2] - pad[:, 0, :2], axis=1)
    usable &= (side < 3.6) & (side > 0.3)
    usable &= np.ptp(pad[:, :, 2], axis=1) < 1.1
    usable &= np.linalg.norm(pad[:, 0, :2] - pad[:, 2, :2], axis=1) < 4
    # The terrain can crest between the four corners. Sample both triangles
    # and their edges, sharing corrections between adjoining panels.
    pad, starts = pad[usable], i[usable]
    midpoints = (pad[:, [0, 0, 1, 1, 2]] + pad[:, [1, 2, 2, 3, 3]]) / 2
    probes = np.concatenate(
        [
            midpoints,
            pad[:, [0, 1, 2]].mean(axis=1, keepdims=True),
            pad[:, [2, 1, 3]].mean(axis=1, keepdims=True),
        ],
        axis=1,
    )
    gap = probes[:, :, 2] - ground(probes[:, :, :2].reshape(-1, 2)).reshape(
        len(pad), -1
    )
    lift = np.zeros(len(xy))
    correction = (0.027 - gap.min(axis=1)).clip(0, 0.095)
    for end in [starts, starts + 1]:
        np.maximum.at(lift, end, correction)
    pad[:, :2, 2] += lift[starts, None]
    pad[:, 2:, 2] += lift[starts + 1, None]
    print("Access panels with a ground crest", (correction > 0).sum())
    yield pad, np.where(width[starts] > 1, 142, 181), False
    # Low boundary wall and coping. Skip lots with no setback or an existing fence.
    base = h[-len(pts) :]
    front = np.stack([base[j], base[j + 1]], axis=1)
    good = (depth[-len(pts) :][j] > 0.18) & (depth[-len(pts) :][j + 1] > 0.18)
    good &= np.abs(front[:, 0, 2] - front[:, 1, 2]) < 0.92
    front = front[good]
    width = unit(front[:, 1, :2] - front[:, 0, :2])[:, ::-1] * [-0.145, 0.145]
    # Use a consistent profile over a whole run. The parcel boundary
    # tells us alignment, not the material or height of a particular wall.
    ids = data["parcel"][j[good]]
    style = (ids * 37) % 5
    top = front.copy()
    top[:, :, 2] += np.choose(style, [0.46, 0.55, 0.63, 0.53, 0.72])[:, None]
    front[:, :, 2] -= 0.26
    back = top.copy()
    back[:, :, :2] += width[:, None]
    tone = np.choose(style, [118, 147, 126, 168, 92])
    yield np.concatenate([front, top], axis=1), tone, False
    yield np.concatenate([top, back], axis=1), tone + 55, False
    print(len(front), "frontage wall sections", usable.sum(), "access quads")


def obstacles(shelters):
    """Identify standalone building blocks overlapping streets and bus shelters."""
    import subprocess

    result = subprocess.check_output(
        ["node", "scripts/traffic/wellington/obstacles.mjs", "--shelters"],
        input=json.dumps(shelters, allow_nan=False).encode(),
    )
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    mesh = np.load(CACHE / "surface.npz")["xyz"]
    tree = cKDTree(mesh[:, :2])
    exclude = {}
    for key, seed, x, z, u, v, bottom, top in json.loads(
        (CACHE / "small-buildings.json").read_bytes()
    ):
        centre = [(x + u) / 2, -(z + v) / 2]
        if not g.contains_xy(seal, *centre):
            continue
        height = mesh[tree.query(centre)[1], 2] * SCALE
        if bottom > height + 0.45 or top - height < 0.55 or top - height > 4.5:
            continue
        box = g.box(x, -v, u, -z)
        if g.intersection(box, seal).area > 0.70 * box.area:
            exclude.setdefault(key, []).append(
                [seed, round(centre[0]), round(-centre[1])]
            )
    print(sum(map(len, exclude.values())), "small road obstructions")
    survey = json.loads(result)
    conflicts = set(survey["conflicts"])
    for oid, key, seed, x, z in survey["replacements"]:
        if oid not in conflicts and [seed, x, z] not in exclude.setdefault(key, []):
            exclude[key].append([seed, x, z])
    return exclude, conflicts


if __name__ == "__main__":
    run()

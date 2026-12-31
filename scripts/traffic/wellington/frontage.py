"""Fit parcel frontages and house access to the graded kerbs, in Wellington to
the same ones as the footpaths. The drives, paths and fences are read off aerial
photos by scripts/gardens."""

import json
import sys
from pathlib import Path

import numpy as np
import regional
import shapely as g
from fetch import features
from model import CACHE, ORIGIN, PUBLIC, SCALE, Ground, drives, unit
from rasterio.warp import transform
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from shapely.ops import substring

# scripts/gardens reads the photos, and the parcels past Wellington.
sys.path.append(str(Path(__file__).resolve().parents[2] / "gardens"))
import detect
import lots as parcels
from drives import OUT as PHOTOGRAPHED
from fences import OUT as FENCES
from paths import OUT as PATHS
from yards import OUT as PAVED

# Beyond the council's streets, as rows of access.npz are to theirs.
REGIONAL = CACHE / "access-regional.npz"
# STREET_TOP in traffic/pavement.ts, m: the regional asphalt over its grade.
STREET_TOP = 0.19
# How the ways in are drawn where no photo says: asphalt, and a paved path.
DRIVE, PATH = 0.142, 0.181
# A front boundary as tall as this, m, is a fence. Lower's a wall.
TALL = 1.35
# Models that draw their own terrace and steps, which a wall would cut across:
# easting, northing and how far round it there's none, m.
OWN_FRONTS = [
    (1748624, 5426880.4, 11),  # Havana Bar, Wigan Street
    (1748584.4, 5428855, 6),  # 40 and 44 Bowen Street
    (1747952.6, 5426941.2, 3),  # Aro Fish and Chips, Aro Street
    (1748708.5, 5428592.3, 3),  # Manchester Unity Building, Lambton Quay
    (1749027, 5424590.4, 3),  # The seven shops, Riddiford Street
    (1748529.7, 5426849.4, 1),  # The dry cleaners, Cuba Street
    (1748548.2, 5426851, 2),  # 251 Cuba Street
    (1748488.8, 5426752.2, 1),  # 270 Cuba Street
    (1749355.5, 5427190.7, 1),  # Blair Street at Wakefield Street
]
# Every other fence, for scripts/details/build_fences.mjs: both ends and how
# tall, m east and north of ORIGIN, float32.
YARDS = parcels.photos.CACHE / "yards.bin"
# A mapped barrier this close to a photographed one is the same one, m.
SAME = 0.9
# Fences that stop this close together meet, m.
JOIN = 0.6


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


def garages(kerb, seal, lots):
    """A straight way in to each small garage near the street and facing it."""
    footprints = json.loads(Path(".cache/buildings/footprints.json").read_bytes())[
        "buildings"
    ]
    buildings = np.array(
        [g.Polygon(np.reshape(r, (-1, 2)) - ORIGIN) for _, _, r in footprints]
    )
    height = np.array([h for _, h, _ in footprints])
    fixed = g.STRtree(buildings)
    area = g.area(buildings)
    small = (area >= 15) & (area < 50) & (height < 4.8)
    centres = g.centroid(buildings)
    # Require a single cadastral lot at the building centre.
    b, k = g.STRtree(lots).query(centres, predicate="within")
    sel = (np.bincount(b)[b] == 1) & small[b]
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
    usable = np.linalg.norm(stop - q, axis=1) > 2.6
    # Exclude other buildings, existing fences and shortcuts through a neighbour.
    for tree, gap in [(fixed, 0.08), (g.STRtree(barriers()), 0.1)]:
        i, j = tree.query(access, predicate="dwithin", distance=1.3 + gap)
        usable[i[j != b[i]] if tree is fixed else i] = False
    i, j = g.STRtree(lots).query(access, predicate="crosses")
    usable[i[j != k[i]]] = False
    usable &= ~g.intersects(seal, access)
    links = np.stack([q, stop + 0.65 * unit(stop - q)], axis=1)[usable]
    return buildings, g.linestrings(links)


def fronts(kerb, others):
    """Front boundaries the photos show something standing along, off these
    kerbs and not the others, and how tall."""
    data = np.load(FENCES)
    ends, tall = data["ends"][data["front"]] - ORIGIN, data["tall"][data["front"]]
    middle = ends.mean(axis=1)
    d = np.linalg.norm(middle - kerb.project(middle)[0], axis=1)
    near = d < np.linalg.norm(middle - others.project(middle)[0], axis=1)
    near &= (d > 2) & (d < 9)
    return g.linestrings(ends[near]), tall[near]


def lawn(lines):
    """How much of each line crosses what the photos show as open grass."""
    t = np.linspace(0.1, 0.9, 9)[:, None]
    ends = np.stack([g.get_coordinates(g.get_point(lines, k)) for k in (0, -1)])
    plant, hard = detect.at(ends[0] + (ends[1] - ends[0]) * t[..., None] + ORIGIN)
    return (1 - plant - hard).mean(axis=0)


def samples(lines, step):
    # One list of endpoints per polyline with connected segment indices.
    coords, owner = g.get_coordinates(g.segmentize(lines, step), return_index=True)
    i = np.flatnonzero(owner[1:] == owner[:-1])
    return coords, i, owner


def photographed(kerb):
    """Drives seen in the photos off these kerbs, their half widths and tones."""
    data = np.load(PHOTOGRAPHED)
    lines = data["lines"]
    near = nearest(kerb.index, lines[:, 0], 3)
    return g.linestrings(lines[near]), data["half"][near], data["tone"][near]


def traced(kerb, others):
    """Paths to front doors off these kerbs and not the others, and their half
    widths."""
    data = np.load(PATHS)
    lines = g.linestrings(data["xy"], indices=data["owner"])
    start = g.get_coordinates(g.get_point(lines, 0))
    d = np.linalg.norm(start - kerb.project(start)[0], axis=1)
    near = d < np.linalg.norm(start - others.project(start)[0], axis=1)
    return lines[near], data["half"][near]


def layout(kerb, others, seal, lots, out):
    """Work out every way in and front boundary along some kerbs. Gives back the
    boundaries that are fences, and how tall, for yards()."""
    g.prepare(seal)
    buildings, links = garages(kerb, seal, lots)
    boundaries, tall = fronts(kerb, others)
    print(len(boundaries), "front boundaries", len(links), "garages", flush=True)
    ground = Ground(ORIGIN)
    access = np.array([g.LineString(g.get_coordinates(d) - ORIGIN) for d in drives()])
    # Keep connected driveways, regardless of digitising direction.
    start = g.get_coordinates(g.get_point(access, 0))
    end = g.get_coordinates(g.get_point(access, -1))
    near = nearest(kerb.index, start, 10) | nearest(kerb.index, end, 10)
    mapped = access[near & (g.length(access) > 3)]
    seen, seen_half, seen_tone = photographed(kerb)
    fresh = np.ones(len(seen), bool)
    fresh[g.STRtree(mapped).query(seen, predicate="dwithin", distance=1.5)[0]] = False
    # Neighbours can share one.
    i, j = g.STRtree(seen).query(seen, predicate="dwithin", distance=0.8)
    shorter = g.length(seen[i]) < g.length(seen[j])
    fresh[i[(i != j) & (shorter | ((g.length(seen[i]) == g.length(seen[j])) & (i > j)))]] = False
    print(len(mapped), "drives mapped and", fresh.sum(), "photographed", flush=True)
    known = np.r_[mapped, seen[fresh]]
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
        (g.STRtree(known), 2.2),
    ]:
        valid[tree.query(lines, predicate="dwithin", distance=gap)[0]] = False
    keep = np.ones(len(links), bool)
    keep[g.STRtree(np.r_[known, lines[valid]]).query(links, predicate="dwithin", distance=1.75)[0]] = False
    i, j = g.STRtree(links).query(links, predicate="dwithin", distance=1.6)
    keep[i[i > j]] = False
    # None across a lawn that can be seen: it'd show.
    guessed = np.r_[lines[valid], links[keep]]
    guessed = guessed[lawn(guessed) < 0.35]
    vehicle = np.r_[known, guessed]
    paths, path_half = traced(kerb, others)
    print(len(guessed), "drives guessed,", len(paths), "paths", flush=True)
    lines = np.r_[vehicle, paths]
    half = np.r_[np.full(len(mapped), 1.32), seen_half[fresh], np.full(len(guessed), 1.32), path_half]
    tone = np.where(half > 1, DRIVE, PATH)
    photo = np.zeros(len(lines), bool)
    photo[len(mapped) : len(known)] = True
    tone[photo] = seen_tone[fresh]
    xy, i, owner = samples(lines, 2.25)
    d = np.linalg.norm(xy - kerb.project(xy)[0], axis=1)
    # Restrict long rural ways to the surveyed frontage.
    near = (d < 36) & ~g.contains_xy(seal, *xy.T)
    centre = (xy[i] + xy[i + 1]) / 2
    covered = ground.covers(xy)
    use = (near[i] | near[i + 1]) & covered[i] & covered[i + 1]
    use &= ~g.contains_xy(seal, *centre.T)
    hits = fixed.query(g.points(centre), predicate="within")[0]
    use[hits[owner[i[hits]] < len(vehicle)]] = False
    i = i[use]
    # Drop steep inferred approaches before opening a gap in the wall. One
    # that's been seen is only cut short, and a path can have steps.
    ids = np.unique(np.r_[i, i + 1])
    y = np.zeros(len(xy))
    y[ids] = ground(xy[ids])
    grade = abs(y[i + 1] - y[i]) / np.linalg.norm(xy[i + 1] - xy[i], axis=1).clip(0.01)
    limit = np.where(photo, 0.45, 0.32)
    limit[len(vehicle) :] = 0.75
    steep = grade > limit[owner[i]]
    first = np.full(len(lines), len(xy))
    np.minimum.at(first, owner[i[steep]], i[steep])
    bad = (first < len(xy)) & ~photo
    left = np.bincount(owner[i[i < first[owner[i]]]], minlength=len(lines))
    bad |= photo & (left < 2)
    i = i[~bad[owner[i]] & (i < first[owner[i]])]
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
    u, v = tree.query(boundaries, predicate="intersects")
    for group in np.split(np.arange(len(u)), np.flatnonzero(np.diff(u)) + 1):
        if len(group):
            row = u[group[0]]
            boundaries[row] = boundaries[row].difference(g.union_all(blocked[v[group]]))
    parts, row = g.get_parts(boundaries, return_index=True)
    kept = (g.length(parts) > 1.1) & (g.get_type_id(parts) == 1)
    parts, tall = parts[kept], tall[row[kept]]
    fenced = tall >= TALL
    fences = parts[fenced], tall[fenced]
    pts, j, parcel = samples(parts[~fenced], 4.5)
    mids = (pts[j] + pts[j + 1]) / 2
    free = ~g.contains_xy(seal, *mids.T)
    free[
        fixed.query(
            g.linestrings(np.stack([pts[j], pts[j + 1]], axis=1)),
            predicate="dwithin",
            distance=0.28,
        )[0]
    ] = False
    covered = ground.covers(pts)
    free &= covered[j] & covered[j + 1]
    # No boundary along the walking surface itself.
    j = j[free]
    np.savez(
        out,
        xy=xy,
        i=i,
        width=half[owner],
        tone=tone[owner],
        pts=pts,
        j=j,
        parcel=parcel,
        vehicle=g.get_coordinates(g.segmentize(drives_used, 0.65)),
    )
    print(len(j), "boundary segments and", len(fences[0]), "front fences", flush=True)
    return fences


def city(survey, beyond, seal):
    lots = np.array([p for _, p in polygons("lots") if 80 < p.area < 3500])
    return layout(survey, beyond, seal, lots, CACHE / "access.npz")


def region(survey, beyond, asphalt):
    lots = g.transform(parcels.lots(), lambda xy: xy - ORIGIN)
    lots = lots[g.area(lots) < 3500]
    # The council's streets have had theirs.
    centre = g.get_coordinates(g.centroid(lots))
    away = np.linalg.norm(centre - survey.project(centre)[0], axis=1)
    away = away > np.linalg.norm(centre - beyond.project(centre)[0], axis=1)
    return layout(beyond, survey, asphalt, lots[away], REGIONAL)


def mouths():
    """The first stretch into each road tunnel, where the hillside's cut away."""
    for tunnel in json.loads((PUBLIC / "tunnels/tunnels.json").read_bytes())["tunnels"]:
        line = np.array(tunnel["points"]).reshape(-1, 3)[:, :2] - ORIGIN
        for way in (line, line[::-1]):
            into = substring(g.LineString(way), 0, 22)
            yield into.buffer(tunnel["width"] / 2 + 0.5, cap_style="flat")


def pieces(shape):
    """A big shape cut in half until every piece is simple. Asking one city's
    worth of asphalt about each of half a million fences takes an hour."""
    if g.get_num_coordinates(shape) < 400:
        return [shape]
    w, s, e, n = shape.bounds
    halves = (
        [(w, s, (w + e) / 2, n), ((w + e) / 2, s, e, n)]
        if e - w > n - s
        else [(w, s, e, (s + n) / 2), (w, (s + n) / 2, e, n)]
    )
    cut = [g.clip_by_rect(shape, *half) for half in halves]
    return [piece for part in cut if not part.is_empty for piece in pieces(part)]


def yards(front, roads):
    """The fences between sections and the tall ones along the street, with a
    gap where a way in or a tunnel goes through, meeting at the corners."""
    data = np.load(FENCES)
    behind = ~data["front"]
    lines = np.r_[g.linestrings(data["ends"][behind] - ORIGIN), front[0]]
    tall = np.r_[data["tall"][behind], front[1]]
    cuts = [g.buffer(barriers(), SAME, quad_segs=1), *(pieces(road) for road in roads), list(mouths())]
    for path in (CACHE / "access.npz", REGIONAL):
        ways = np.load(path)
        xy, i = ways["xy"], ways["i"]
        links = g.linestrings(np.stack([xy[i], xy[i + 1]], axis=1))
        cuts.append(g.buffer(links, ways["width"][i] + 0.15, quad_segs=1))
    cuts = np.concatenate(cuts)
    u, v = g.STRtree(cuts).query(lines, predicate="intersects")
    order = np.argsort(u, kind="stable")
    u, v = u[order], v[order]
    for group in np.split(np.arange(len(u)), np.flatnonzero(np.diff(u)) + 1):
        if len(group):
            row = u[group[0]]
            lines[row] = lines[row].difference(g.union_all(cuts[v[group]]))
    parts, row = g.get_parts(lines, return_index=True)
    kept = (g.length(parts) > 1.1) & (g.get_type_id(parts) == 1)
    parts, tall = parts[kept], tall[row[kept]]
    ends = np.stack([g.get_coordinates(g.get_point(parts, k)) for k in (0, -1)], axis=1)
    xy = ends.reshape(-1, 2)
    pairs = cKDTree(xy).query_pairs(JOIN, output_type="ndarray")
    count, corner = connected_components(
        coo_matrix((np.ones(len(pairs)), pairs.T), (len(xy), len(xy))), directed=False
    )
    size = np.bincount(corner)
    middle = np.stack([np.bincount(corner, xy[:, k]) / size for k in (0, 1)], axis=1)
    ends = middle[corner].reshape(-1, 2, 2)
    length = np.linalg.norm(ends[:, 1] - ends[:, 0], axis=1)
    good = length > 0.8
    np.c_[ends.reshape(-1, 4), tall][good].astype("<f4").tofile(YARDS)
    print(good.sum(), "fences,", round(length[good].sum() / 1000), "km,", count, "ends")


def run():
    mesh, asphalt = regional.streets()
    survey, beyond = Kerb(np.load(CACHE / "surface.npz")), Kerb(mesh)
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    parts = city(survey, beyond, seal), region(survey, beyond, asphalt)
    front = tuple(np.concatenate(part) for part in zip(*parts))
    yards(front, (seal, asphalt))


def surfaces(mesh, sections, ground, source=CACHE / "access.npz"):
    """Meet the actual back of the path at its interpolated height."""
    kerb = Kerb(mesh)
    left, right = mesh["a"], mesh["b"]
    data = np.load(source)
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
    # Square out from the kerb. A section can lean, round a corner.
    outward = unit(kerb.span[ids])[:, ::-1] * [1, -1]
    d = (delta * outward).sum(axis=1)
    d = np.where(d > 0, np.linalg.norm(delta, axis=1), d)
    depth = d - s[:, 4] / 100 * (unit(s[:, :2]) * outward).sum(axis=1).clip(0.2)
    inside = depth < 0
    q[inside] -= (depth[inside] + 0.035)[:, None] * outward[inside]
    # Some sections run past the terrain, or out over the water. No height
    # drops their panels.
    heights = np.full(len(q), np.nan)
    known = ground.covers(q)
    heights[known] = ground(q[known])
    heights[heights < 0.3] = np.nan
    foot = (mesh["xyz"][a, 2] * (1 - t) + mesh["xyz"][b, 2] * t) * SCALE + s[:, 7] / 100
    blend = (1 - depth / 0.9).clip(0, 1)
    heights = np.maximum(heights, heights * (1 - blend) + foot * blend)
    h = np.c_[q, heights]
    edge = h[: 2 * len(xy)].reshape(-1, 2, 3)
    ds = depth[: 2 * len(xy)].reshape(-1, 2)
    pad = np.stack([edge[i, 0], edge[i, 1], edge[i + 1, 0], edge[i + 1, 1]], axis=1)
    # A path lies a little over the drive it comes off.
    pad[:, :, 2] += np.where(width[i] < 1, 0.046, 0.038)[:, None]
    usable = (ds[i].max(axis=1) > 0.06) | (ds[i + 1].max(axis=1) > 0.06)
    side = np.linalg.norm(pad[:, 1, :2] - pad[:, 0, :2], axis=1)
    usable &= (side < 5.2) & (side > 0.3)
    usable &= np.ptp(pad[:, :, 2], axis=1) < 1.1
    usable &= np.linalg.norm(pad[:, 0, :2] - pad[:, 2, :2], axis=1) < 4
    # The terrain can crest between the four corners. Sample both triangles
    # and their edges, sharing corrections between adjoining panels.
    pad, starts = pad[usable], i[usable]
    lift = np.zeros(len(xy))
    correction = crest(pad, ground, 0.027)
    for end in [starts, starts + 1]:
        np.maximum.at(lift, end, correction)
    pad[:, :2, 2] += lift[starts, None]
    pad[:, 2:, 2] += lift[starts + 1, None]
    print("Access panels with a ground crest", (correction > 0).sum())
    # Bare yards show from as far as the streets do. The walls are thin.
    yield pad, np.rint(data["tone"][starts] * 1000), True
    # Low boundary wall and coping. Skip lots with no setback or an existing fence.
    base = h[-len(pts) :]
    front = np.stack([base[j], base[j + 1]], axis=1)
    good = (depth[-len(pts) :][j] > 0.18) & (depth[-len(pts) :][j + 1] > 0.18)
    good &= np.abs(front[:, 0, 2] - front[:, 1, 2]) < 0.92
    middle = front[:, :, :2].mean(axis=1) + ORIGIN
    for east, north, reach in OWN_FRONTS:
        good &= np.hypot(*(middle - [east, north]).T) > reach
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


def patios(ground):
    """The paving round the houses, just under the drives and paths that meet
    it."""
    x, y, width, depth, turn, tone = np.load(PAVED)["patios"].T
    u = np.stack([np.cos(turn), np.sin(turn)], axis=1) * width[:, None] / 2
    v = np.stack([-np.sin(turn), np.cos(turn)], axis=1) * depth[:, None] / 2
    middle = np.stack([x, y], axis=1)
    corners = np.stack([middle - u - v, middle - u + v, middle + u - v, middle + u + v], axis=1)
    good = ground.covers(corners.reshape(-1, 2)).reshape(-1, 4).all(axis=1)
    corners, tone = corners[good], tone[good]
    pad = np.dstack([corners, ground(corners.reshape(-1, 2)).reshape(-1, 4) + 0.03])
    # Not down a bank, or over the water.
    good = (np.ptp(pad[:, :, 2], axis=1) < 1.3) & (pad[:, :, 2].min(axis=1) > 0.3)
    pad, tone = pad[good], tone[good]
    # Over any crest between the corners.
    lift = crest(pad, ground, 0.02)
    pad[:, :, 2] += lift[:, None]
    print(len(pad), "pieces of patio,", (lift > 0).sum(), "over a crest")
    return pad, np.rint(tone * 1000), True


def crest(pad, ground, clear):
    """How far to lift each quad for both its triangles to clear the ground."""
    midpoints = (pad[:, [0, 0, 1, 1, 2]] + pad[:, [1, 2, 2, 3, 3]]) / 2
    probes = np.concatenate(
        [
            midpoints,
            pad[:, [0, 1, 2]].mean(axis=1, keepdims=True),
            pad[:, [2, 1, 3]].mean(axis=1, keepdims=True),
        ],
        axis=1,
    )
    gap = probes[:, :, 2] - ground(probes[:, :, :2].reshape(-1, 2)).reshape(len(pad), -1)
    return (clear - gap.min(axis=1)).clip(0, 0.095)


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

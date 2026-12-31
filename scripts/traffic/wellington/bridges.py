"""What holds the city's bridges up, and how wide they are.

The building bake leaves out the council's models of bridges, as the roads here
are drawn over them (../../placement/structures.ts). Each still has the bridge's
real outline (spans.mjs). A mapped bridge is brought out to it, with footpaths,
and the seal inside it that's clear of the ground is a deck, however far the
mapped road is. Under a deck there's a beam along the middle on round columns,
as on the motorway's own viaducts. The outlines say where a deck ends. The
beams, the columns and how far apart they are are a guess, but for Hawkestone
Street's, which the council's survey has in the median.
"""

import json
import subprocess
from functools import cache
from pathlib import Path

import numpy as np
import overbridges
import shapely as g
from model import CACHE, ORIGIN, SCALE, Ground, unit
from overbridges import DEPTH
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

# STREET_TOP in traffic/pavement.ts, m: the regional asphalt over its grade.
STREET_TOP = 0.19
# Seal this far over the ground, m, and this near an outline is on the bridge.
CLEAR = 2
NEAR = 1.2
# Seal this far over a highway or a track crosses it, m.
OVER = 3.5
# And the kerb beside that seal, this far along it, m.
NEXT = 8
# A junction on a bridge flares no further than this from the mapped deck, m.
FLARE = 16
# Seal can be this far past an outline, m, and a stray piece is this big, m2.
LEDGE = 0.4
STRAY = 80
# A footpath's width, m, the parapet's outside it, and the least worth adding.
FOOTPATH = 1.65
WALL = 0.17
LEAST = 1
# A mapped carriageway is widened by no more than this a side, m.
WIDEN = 2.2
# Decks this near in height, m, are one.
SAME = 1.5
STEP = 2
ISLAND = 4
# The beam: its share of the deck's width, how wide and how deep, m.
SHARE = 0.42
WIDTH = (1.6, 6.5)
BEAM = 0.95
SHALLOWEST = 0.3
# How far past the mapped bridge's end a beam's carried on, m.
ONWARD = 14
# The longest span, m, how far a column's moved to clear a road, and its size.
SPAN = 34
SHIFT = 11
COLUMN = 0.75
SLIM = 0.55
SLIMMEST = 0.4
SIDES = 12
SUNK = 1.5
# Left between a column and a lane or a track, or in a tight median, and over
# a truck, m.
BESIDE = 0.4
TIGHT = 0.1
SPARE = 0.25
TRUCK = 4.5
ABUTMENT = 0.8
CONCRETE = 0.115
SOFFIT = 0.085
# The struts over the bypass: their radius, m, and their paint. How far the
# walls stand over them and the bank behind goes back, m.
STRUTS = Path(__file__).with_name("struts.json")
STRUT = 0.26
STEEL = 0.3
COPING = 0.16
UPSTAND = 0.7
BANK = 4.2
# The trench is dug this far under its road, and out past its walls, m.
DUG = 0.25
BEHIND = 1.2
# This bridge has the trench's own walls to stand on, and no beam.
TRENCH = 17265523


@cache
def surveyed():
    """Each bridge's outline, all that runs under them, and the bridges' tops."""
    raw = subprocess.check_output(["node", "scripts/traffic/wellington/spans.mjs"])
    data = json.loads(raw)
    outlines = []
    for top in data["tops"]:
        tris = g.polygons(np.array(top)[:, [0, 1, 2, 0], :2])
        # The model's triangles can miss each other by a hair.
        outlines.append(g.union_all(g.buffer(tris, 0.05)).buffer(-0.05))
    routes = np.array(sorted(tuple(e) for e in data["routes"]))
    tops = np.concatenate([np.array(top).reshape(-1, 3) for top in data["tops"]])
    return outlines, routes, tops


def place(rows):
    return rows[:, :2] * [0.1, -0.1], rows[:, 2:4] * [0.1, -0.1]


def level(rows, k=1):
    """A mapped deck's height at its left kerb, its middle or its right, world m."""
    return rows[:, 4 + k] * (SCALE / 100) + STREET_TOP


def across(outline, centre, half):
    """How far the outline reaches either side of a road, m, or None."""
    u = half / np.linalg.norm(half)
    line = g.LineString([centre - 30 * u, centre + 30 * u])
    for part in g.get_parts(outline & line):
        if part.length and part.distance(g.Point(centre)) < 0.01:
            along = (g.get_coordinates(part) - centre) @ u
            return along.min(), along.max()
    return None


def widths(road):
    """
    A mapped street bridge's place in its outline: how far over its middle is,
    half its carriageway and its footpaths' width, m. None if it fits already.
    """
    if (
        not road.get("bridge")
        or road.get("ramp")
        or road.get("open")
        or road.get("lanes") == 1
        or road["id"] in overbridges.SURVEYED | overbridges.CROSSING_WAYS
    ):
        return None
    rows = np.array(road["rows"], float).reshape(-1, 9)
    xy, half = place(rows)
    line = g.LineString(xy)
    found = []
    for outline in surveyed()[0]:
        if outline.intersects(line):
            found += [s for s in map(across, [outline] * len(xy), xy, half) if s]
    if len(found) < 2:
        return None
    left, right = np.median(found, axis=0)
    own = np.linalg.norm(half, axis=1).mean()
    # Room for a road beside it, not only for a footpath: another bridge's too.
    if right - left > 2 * (own + WIDEN + 3):
        return None
    room = (right - left) / 2 - WALL
    if room - own < LEAST:
        return None
    walk = min(room - own, FOOTPATH)
    wide = min(room - walk, own + WIDEN)
    return (left + right) / 2, wide, min(room - wide, 2.6)


def widen(data):
    """Bring the mapped bridges out to their outlines. Returns their footpaths."""
    paths = {}
    for road in data["roads"]:
        if road.get("pilotWalks") or not (fit := widths(road)):
            continue
        shift, wide, walk = fit
        rows = np.array(road["rows"], float).reshape(-1, 9)
        _, half = place(rows)
        u = unit(half)
        rows[:, :2] += u * shift * [10, -10]
        rows[:, 2:4] = u * wide * [10, -10]
        road["rows"] = np.rint(rows).astype(int).ravel().tolist()
        paths[road["id"]] = walk
    return paths


def footpaths(road, walk, mesh):
    """The kerbs, footpaths and parapets of one that's been widened."""
    from bridge import walks

    rows = np.array(road["rows"], float).reshape(-1, 9)
    xy, half = place(rows)
    height = np.stack([level(rows, k) for k in (0, 1, 2)], axis=1)
    first = len(mesh.far)
    walks(mesh, xy, half, height, walk, depth=DEPTH)
    mesh.cast.extend(mesh.far[first:])
    road["pilotWalks"] = True


def over(xyz, beside=0, above=OVER):
    """Which places have a highway or a track well below, or this near, m."""
    routes = surveyed()[1]
    lines = g.linestrings(routes[:, [0, 1, 3, 4]].reshape(-1, 2, 2))
    ways = g.STRtree(g.buffer(lines, routes[:, 6] + beside, cap_style="flat"))
    i, k = ways.query(g.points(xyz[:, :2]), predicate="intersects")
    t = g.line_locate_point(lines[k], g.points(xyz[i, :2]), normalized=True)
    level = routes[k, 2] + t * (routes[k, 5] - routes[k, 2])
    found = np.zeros(len(xyz), bool)
    found[i[xyz[i, 2] * SCALE - level > above]] = True
    return found


def clear_lanes(xyz, normal, start, end, reach, deck):
    """
    Draw in the footpath of a street beside a highway below it, where the wall
    at its back would stand in the lanes.
    """
    before = reach.copy()
    for _ in range(20):
        wall = np.c_[xyz[:, :2] + normal * reach[:, None], xyz[:, 2]]
        # A highway's half width has a metre of shoulder in it.
        tight = ~deck & (reach > 0.3) & over(wall, -0.6, 1.5)
        if not tight.any():
            break
        reach[tight] = (reach[tight] - 0.25).clip(0.3)
    drawn = reach < before
    end[drawn] = np.minimum(end, reach * 0.86)[drawn]
    start[drawn] = np.minimum(start, end * 0.8)[drawn]
    print(drawn.sum(), "kerbs drawn in beside a highway")


def elevated(mesh, ground):
    """
    Which of the seal's corners are on a bridge: near a mapped one, over a
    highway or a track, or in the outline of a bridge and clear of the ground.
    A junction on a bridge flares past any distance from the road's middle.
    """
    xyz = mesh["xyz"]
    # A wall down from a kerb over a highway would stand across its lanes. So
    # would one from the next kerb along, as it's a footpath further out.
    on = over(xyz)
    near = np.flatnonzero(over(xyz, FOOTPATH + 1.5))
    on[near[cKDTree(xyz[on, :2]).query(xyz[near, :2])[0] < NEXT]] = True
    on |= mesh["deck"] < overbridges.DECK_REACH
    area = g.union_all(surveyed()[0]).buffer(NEAR)
    g.prepare(area)
    ids = np.flatnonzero(g.contains_xy(area, *xyz[:, :2].T))
    high = np.zeros(len(xyz), bool)
    high[ids] = xyz[ids, 2] * SCALE - ground(xyz[ids, :2]) > CLEAR
    # Not every outline's a bridge. A wall beside the road below has one too, so
    # it's only what carries on from the mapped deck, clear of the ground.
    high[high] = cKDTree(xyz[on & high, :2]).query(xyz[high, :2])[0] < FLARE
    a, b = mesh["faces"].ravel(), np.roll(mesh["faces"], -1, axis=1).ravel()
    use = high[a] & high[b]
    links = coo_matrix((np.ones(use.sum()), (a[use], b[use])), shape=(len(xyz),) * 2)
    part = connected_components(links, directed=False)[1]
    return on | high & np.isin(part, part[on & high])


def cut_back(network, ground):
    """
    Take off the seal past a bridge's corners. Where a ramp runs under one, the
    survey joins the end of the ramp's seal to the bridge's, so a corner of it
    was drawn up at the deck, sticking out over the road below.
    """
    outlines, _, tops = surveyed()
    area = g.union_all(outlines)
    lookup = cKDTree(tops[:, :2])
    strays = []
    for part in g.get_parts((network & area.buffer(FLARE)) - area.buffer(LEDGE)):
        xy = g.get_coordinates(part)
        out = g.distance(g.points(xy), area)
        # Not a road that carries on, nor one below that only comes near.
        if part.area > STRAY or not LEDGE + 0.5 < out.max() < FLARE - 0.1:
            continue
        if out.min() > LEDGE + 0.01:
            continue
        inside = np.array([part.representative_point().coords[0], part.centroid.coords[0]])
        level = tops[lookup.query(inside)[1], 2]
        if (level - ground(inside)).min() > 2 * CLEAR:
            strays.append(part.buffer(0.02))
            print("seal past a bridge", inside[0].round(1), round(part.area, 1), "m2")
    return g.multipolygons([q for p in g.get_parts(network) for q in trimmed(p, strays)])


def trimmed(part, strays, more=()):
    """
    A piece of seal with `more` added and the strays taken off, its holes in the
    order they were. Usually one piece, unless a cut goes right through.
    """
    strays, more = ([s for s in shapes if s.intersects(part)] for shapes in (strays, more))
    if not strays and not more:
        return [part]
    place = {p: i for i, ring in enumerate(part.interiors) for p in ring.coords}
    left = g.orient_polygons(g.union_all([part, *more]) - g.union_all(strays))
    return [ordered(p, part, place) for p in g.get_parts(left) if p.area > 1]


def ordered(left, part, place):
    holes = sorted(
        ((min(place.get(p, len(place)) for p in r.coords), r) for r in left.interiors),
        key=lambda hole: hole[0],
    )
    # One that's as it was starts at the same corner too.
    old = {i: part.interiors[i] for i, _ in holes if i < len(part.interiors)}
    same = [set(r.coords) == set(old[i].coords) if i in old else False for i, r in holes]
    return g.Polygon(left.exterior, [old[i] if s else r for s, (i, r) in zip(same, holes)])


class Concrete:
    """Flat faces in the squares' own meshes, that also cast a shadow."""

    def __init__(self, meshes, make):
        self.meshes = meshes
        self.make = make
        self.faces = 0

    def mesh(self, xy):
        key = f"{int(xy[0] // 1024)}_{int(-xy[1] // 1024)}"
        if key not in self.meshes:
            self.meshes[key] = self.make()
        return self.meshes[key]

    def face(self, corners, outward, tone=CONCRETE, mesh=None):
        """One of three or four corners (east, north, height), facing `outward`."""
        p = np.array(corners, float)
        normal = np.cross(p[1] - p[0], p[2] - p[0])
        if np.linalg.norm(normal) < 1e-6:
            return
        if normal @ outward < 0:
            p = p[::-1]
        mesh = mesh or self.mesh(p[:, :2].mean(axis=0))
        self.faces += 1
        # Its own corners, so that edges stay sharp.
        ids = [mesh.point(q[:2], q[2], tone, self.faces % 60000 / 100) for q in p]
        for k in range(1, len(ids) - 1):
            tri = [ids[0], ids[k], ids[k + 1]]
            mesh.near.extend(tri)
            mesh.far.extend(tri)
            mesh.cast.extend(tri)


def close(mesh, on, ground, concrete):
    """Wall in the ground under the edges of the seal's decks, at their ends."""
    xyz, faces = mesh["xyz"], mesh["faces"]
    deck = faces[on[faces].any(axis=1)]
    a, b = deck.ravel(), np.roll(deck, -1, axis=1).ravel()
    inside = np.roll(deck, -2, axis=1).ravel()
    n = len(xyz)
    key = np.minimum(a, b) * n + np.maximum(a, b)
    _, first, count = np.unique(key, return_index=True, return_counts=True)
    first = first[count == 1]
    kerb = np.minimum(mesh["a"], mesh["b"]) * n + np.maximum(mesh["a"], mesh["b"])
    first = first[~np.isin(key[first], kerb)]
    walls = 0
    for i, j, k in zip(a[first], b[first], inside[first]):
        p, q = xyz[[i, j]]
        top = np.array([p[2], q[2]]) * SCALE - DEPTH
        foot = ground(np.array([p[:2], q[:2]])) - 0.4
        if (top <= foot + 0.05).all():
            continue
        foot = np.minimum(foot, top)
        concrete.face(
            [[*p[:2], top[0]], [*q[:2], top[1]], [*q[:2], foot[1]], [*p[:2], foot[0]]],
            np.r_[xyz[k, :2] - p[:2], 0],
            SOFFIT,
        )
        walls += 1
    return walls


class Decks:
    """Every deck's surface in pieces, for how wide one is at a place."""

    def __init__(self, roads, paths, mesh, on):
        shapes, heights = [], []
        for road in roads:
            rows = np.array(road["rows"], float).reshape(-1, 9)
            if len(rows) < 2 or road.get("surveyDeck"):
                continue
            xy, half = place(rows)
            half = half + unit(half) * (paths[road["id"]] + WALL if road["id"] in paths else 0)
            h = level(rows)
            for i in range(len(rows) - 1):
                quad = [xy[i] - half[i], xy[i] + half[i], xy[i + 1] + half[i + 1], xy[i + 1] - half[i + 1]]
                shapes.append(g.Polygon(quad).convex_hull)
                heights.append((h[i] + h[i + 1]) / 2)
        faces = mesh["faces"][on[mesh["faces"]].any(axis=1)]
        corners = mesh["xyz"][faces]
        shapes += list(g.polygons(corners[:, [0, 1, 2, 0], :2]))
        heights += list(corners[:, :, 2].mean(axis=1) * SCALE)
        self.heights = np.array(heights)
        self.tree = g.STRtree(shapes)
        self.outline = g.union_all(surveyed()[0])
        g.prepare(self.outline)

    def across(self, p, u, y):
        """The deck's edges either side of a point on it, m along `u`."""
        line = g.LineString([p - 25 * u, p + 25 * u])
        ids = self.tree.query(line, predicate="intersects")
        ids = ids[abs(self.heights[ids] - y) < SAME]
        cuts = g.intersection(self.tree.geometries[ids], line)
        cuts = cuts[g.length(cuts) > 0]
        if not len(cuts):
            return None
        spans = sorted(
            (t.min(), t.max()) for t in ((g.get_coordinates(c) - p) @ u for c in cuts)
        )
        left = right = None
        for a, b in spans:
            # A traffic island is a gap in the seal, and the deck's under it.
            island = right is not None and a < right + ISLAND and self.outline.contains(
                g.Point(p + (a + right) / 2 * u)
            )
            if right is None or a > right + 0.6 and not island:
                if right is not None and right >= -0.3 and left <= 0.3:
                    break
                left, right = a, b
            else:
                right = max(right, b)
        return (left, right) if left <= 0.3 and right >= -0.3 else None

    def at(self, p, y):
        ids = self.tree.query(g.Point(p).buffer(0.2), predicate="intersects")
        return (abs(self.heights[ids] - y) < SAME).any()


class Under:
    """The roads and tracks below, for what a column would stand in."""

    def __init__(self, streets, seal, on, mesh):
        routes = surveyed()[1]
        self.routes = routes
        self.lines = g.linestrings(routes[:, [0, 1, 3, 4]].reshape(-1, 2, 2))
        self.tree = g.STRtree(self.lines)
        shapes, heights = [], []
        for road in streets:
            rows = np.array(road["rows"], float).reshape(-1, 9)
            xy, half = place(rows)
            h = level(rows)
            for i in range(len(rows) - 1):
                quad = [xy[i] - half[i], xy[i] + half[i], xy[i + 1] + half[i + 1], xy[i + 1] - half[i + 1]]
                shapes.append(g.Polygon(quad).convex_hull)
                heights.append((h[i] + h[i + 1]) / 2)
        low = mesh["faces"][~on[mesh["faces"]].any(axis=1)]
        corners = mesh["xyz"][low]
        shapes += list(g.polygons(corners[:, [0, 1, 2, 0], :2]))
        heights += list(corners[:, :, 2].mean(axis=1) * SCALE)
        self.streets = g.STRtree(shapes)
        self.heights = np.array(heights)

    def room(self, area, y):
        """The height left for a beam over what runs under `area`, m."""
        room = np.inf
        for i in self.tree.query(area, predicate="intersects"):
            x, n, a, X, N, b, _, clearance, _ = self.routes[i]
            t = g.line_locate_point(self.lines[i], area.centroid, normalized=True)
            road = a + (b - a) * t
            if road < y - 3:
                room = min(room, y - road - clearance - SPARE)
        ids = self.streets.query(area, predicate="intersects")
        roads = self.heights[ids]
        roads = roads[roads < y - 3]
        return min(room, y - roads.max() - TRUCK - SPARE) if len(roads) else room

    def blocks(self, p, radius, y, beside):
        spot = g.Point(p)
        for i in self.tree.query(spot.buffer(16), predicate="intersects"):
            route = self.routes[i]
            # A highway's half width has a metre of shoulder in it.
            half = route[6] - (0 if route[8] else 1)
            if min(route[2], route[5]) < y - 3 and self.lines[i].distance(spot) < half + radius + beside:
                return True
        ids = self.streets.query(spot.buffer(radius + beside), predicate="intersects")
        return bool((self.heights[ids] < y - 3).any())


def chains(roads):
    """Bridges' rows end to end, across the squares' borders and the ways'."""
    parts = []
    for road in roads:
        rows = np.array(road["rows"], float).reshape(-1, 9)
        if len(rows) > 1:
            xy, half = place(rows)
            parts.append(np.c_[xy, unit(half), level(rows)])
    joined = True
    while joined:
        joined = False
        for i, a in enumerate(parts):
            for j, b in enumerate(parts):
                if i == j:
                    continue
                for c in (b, b[::-1] * [1, 1, -1, -1, 1]):
                    turn = a[-1, 2:4] @ c[0, 2:4]
                    if np.linalg.norm(a[-1, :2] - c[0, :2]) < 0.3 and abs(a[-1, 4] - c[0, 4]) < 0.5 and turn > 0.8:
                        parts[i] = np.r_[a, c[1:]]
                        del parts[j]
                        joined = True
                        break
                if joined:
                    break
            if joined:
                break
    return sorted(parts, key=lambda p: -np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1).sum())


def runs(on):
    """The first and past the last of each run that's `on`."""
    return np.flatnonzero(np.diff(np.r_[False, on, False])).reshape(-1, 2)


def beam(path, u, wide, top, depth, concrete):
    side = u * (wide / 2)[:, None]
    ring = [
        np.c_[path - side, top],
        np.c_[path - side, top - depth],
        np.c_[path + side, top - depth],
        np.c_[path + side, top],
    ]
    for i in range(len(path) - 1):
        out = np.r_[u[i], 0]
        for (a, b), facing in zip(((0, 1), (1, 2), (2, 3)), (-out, np.array([0, 0, -1]), out)):
            concrete.face([ring[a][i], ring[a][i + 1], ring[b][i + 1], ring[b][i]], facing)
    for i, j in ((0, 1), (-1, -2)):
        concrete.face([r[i] for r in ring], np.r_[path[i] - path[j], 0])


def column(p, radius, foot, top, concrete):
    mesh = concrete.mesh(p)
    turn = np.arange(SIDES) * 2 * np.pi / SIDES
    ring = p + radius * np.c_[np.cos(turn), np.sin(turn)]
    # Shared corners shade it round.
    low, high = ([mesh.point(q, h, CONCRETE, 1) for q in ring] for h in (foot, top))
    for i in range(SIDES):
        j = (i + 1) % SIDES
        tri = [low[i], low[j], high[j], low[i], high[j], high[i]]
        mesh.near.extend(tri)
        mesh.far.extend(tri)
        mesh.cast.extend(tri)


def carried(chain, decks, ground):
    """
    A line of road and on past its ends, while the deck does, into the bank: a
    mapped bridge often stops short, and its beam did in mid-air.
    """
    for _ in range(2):
        chain = chain[::-1]
        last, step = chain[-1], (chain[-1] - chain[-2]) * [1, 1, 0, 0, 1]
        step *= STEP / np.linalg.norm(step[:2])
        for k in range(1, ONWARD // STEP + 1):
            p = last + k * step
            if ground(chain[-1:, :2])[0] > chain[-1, 4] - DEPTH - BEAM:
                break
            if not decks.across(p[:2], unit(p[2:4]), p[4]):
                break
            chain = np.r_[chain, [p]]
    return chain


def support(chain, decks, under, ground, taken, concrete):
    """A beam and columns under one line of road, unless another's are there."""
    s = np.r_[0, np.linalg.norm(np.diff(chain[:, :2], axis=0), axis=1).cumsum()]
    at = np.linspace(0, s[-1], max(int(s[-1] / STEP), 2) + 1)
    p = np.stack([np.interp(at, s, v) for v in chain.T], axis=1)
    u, y = unit(p[:, 2:4]), p[:, 4]
    edges = [decks.across(q, v, h) for q, v, h in zip(p[:, :2], u, y)]
    held = np.array([e is not None for e in edges])
    edges = np.array([e or (0, 0) for e in edges])
    # A line of the road's own bends, not every notch in the deck's edges.
    middle, width = edges.mean(axis=1), np.diff(edges, axis=1)[:, 0]
    if held.sum() < 3:
        return 0
    for v in (middle, width):
        v[:] = np.interp(at, at[held], v[held])
        pad = np.pad(v, 4, mode="edge")
        v[:] = np.median(np.lib.stride_tricks.sliding_window_view(pad, 9), axis=1)
    centre = p[:, :2] + u * middle[:, None]
    soffit = y - DEPTH
    for other in taken:
        d = np.linalg.norm(centre[:, None] - other[None, :, :2], axis=2)
        i = d.argmin(axis=1)
        k = np.arange(len(i))
        held &= (d[k, i] > np.maximum(2.5, width * 0.3)) | (abs(other[i, 2] - y) > SAME)
    if not held.any():
        return 0
    taken.append(np.c_[centre[held], y[held]])
    gap = soffit - ground(centre)
    wide = (width * SHARE).clip(*WIDTH)
    columns = 0
    for a, b in runs(held & (gap > 0.2)):
        if b - a < 3:
            continue
        area = g.LineString(centre[a:b])
        room = min(
            under.room(g.LineString(centre[i : i + 2]).buffer(wide[i] / 2), soffit[i : i + 2].min())
            for i in range(a, b - 1)
        )
        depth = min(BEAM, room)
        if depth < SHALLOWEST:
            depth = 0
        else:
            beam(centre[a:b], u[a:b], wide[a:b], soffit[a:b] + 0.05, depth + 0.05, concrete)
        high = runs(gap[a:b] > CLEAR)
        for c, d in high + a:
            length = at[d - 1] - at[c]
            spans = int(np.ceil(length / SPAN))
            stood = []
            fine = np.arange(at[c], at[d - 1], 0.25)
            spot = np.stack([np.interp(fine, at, v) for v in centre.T], axis=1)
            tops = np.interp(fine, at, soffit) - depth
            feet = ground(spot)
            usual = COLUMN if np.median(width[c:d]) > 8 else SLIM
            for n in range(1, spans):
                away = abs(fine - at[c] - length * n / spans)
                room = (away < SHIFT) & (tops - feet > CLEAR)
                for t in stood:
                    room &= abs(fine - t) > SPAN / 3
                order = [i for i in np.argsort(away, kind="stable") if room[i]]
                for radius, beside in ((usual, BESIDE), (SLIM, TIGHT), (SLIMMEST, 0)):
                    clear = (
                        i for i in order
                        if not under.blocks(spot[i], radius, tops[i] + depth + DEPTH, beside)
                    )
                    if (i := next(clear, None)) is not None:
                        column(spot[i], radius, feet[i] - SUNK, tops[i] + 0.05, concrete)
                        stood.append(fine[i])
                        break
            columns += len(stood)
    return columns


def abutments(roads, paths, decks, ground, concrete):
    """A wall across under each end of a mapped bridge that isn't another's."""
    count = 0
    for road in roads:
        rows = np.array(road["rows"], float).reshape(-1, 9)
        if len(rows) < 2 or road.get("surveyDeck"):
            continue
        xy, half = place(rows)
        half = half + unit(half) * (paths[road["id"]] + WALL if road["id"] in paths else 0)
        y = level(rows)
        for i, j in ((0, 1), (-1, -2)):
            out = unit(xy[i] - xy[j])
            if decks.at(xy[i] + out, y[i]):
                continue
            face = np.array([xy[i] - half[i], xy[i] + half[i]]) - out * ABUTMENT
            foot = min(ground(face)) - 0.4
            top = y[i] - DEPTH
            if top - foot < 0.6:
                continue
            back = face + out * ABUTMENT
            corners = [face[0], face[1], back[1], back[0]]
            for k in (3, 0, 1):
                p, q = corners[k], corners[(k + 1) % 4]
                side = -out if k == 0 else unit(half[i]) * (1 if k == 1 else -1)
                concrete.face([[*p, foot], [*q, foot], [*q, top], [*p, top]], np.r_[side, 0])
            count += 1
    return count


def under_islands(areas, mesh, on, concrete):
    """The deck under the traffic islands, which are holes in the seal."""
    lookup = cKDTree(mesh["xyz"][:, :2])
    for area in areas:
        if area.area < 0.08:
            continue
        ring = lookup.query(g.get_coordinates(area.exterior)[:-1])[1]
        if not on[ring].any():
            continue
        shape = g.Polygon(mesh["xyz"][ring, :2])
        if not shape.is_valid:
            continue
        height = {tuple(p[:2]): p[2] * SCALE - DEPTH for p in mesh["xyz"][ring]}
        tris = g.get_coordinates(g.constrained_delaunay_triangles(shape))
        for tri in tris.reshape(-1, 4, 2)[:, :3]:
            corners = [[*p, height[tuple(p)]] for p in tri]
            concrete.face(corners, np.array([0, 0, -1]), SOFFIT)


def dig(level, start):
    """
    Take the ground between the bypass's walls down to its road, on
    grade.terrain's lattice: the lidar's bank there came in through them.
    """
    rows = np.array(json.loads(STRUTS.read_text()))
    walls = g.Polygon(np.r_[rows[:, :2], rows[::-1, 2:4]])
    # In behind the walls too, for the ground to drop out of sight there.
    area = walls.buffer(BEHIND, join_style="mitre")
    e0, n0, e1, n1 = area.bounds
    lo = np.floor((np.array([e0, -n1]) + 32768 - start) / 2).astype(int)
    hi = np.ceil((np.array([e1, -n0]) + 32768 - start) / 2).astype(int) + 1
    i, j = np.meshgrid(*(np.arange(a, b) for a, b in zip(lo, hi)), indexing="ij")
    xy = np.c_[2 * i.ravel() + start[0] - 32768, 32768 - start[1] - 2 * j.ravel()]
    within = g.contains_xy(area, *xy.T)
    routes = surveyed()[1]
    lines = g.linestrings(routes[:, [0, 1, 3, 4]].reshape(-1, 2, 2))
    below = g.intersects(walls, lines) & (routes[:, 2] < rows[:, 4].max() * SCALE - 3)
    lines, routes = lines[below], routes[below]
    points = g.points(xy[within])
    k = g.STRtree(lines).nearest(points)
    t = g.line_locate_point(lines[k], points, normalized=True)
    road = routes[k, 2] + t * (routes[k, 5] - routes[k, 2])
    at = i.ravel()[within], j.ravel()[within]
    level[at] = np.minimum(level[at], np.floor((road / SCALE - DUG) * 32))


def trench(mesh, ground, concrete):
    """
    The bypass runs under Vivian Street between upright walls with a round
    steel strut across every 5 m, off the council's textured survey. Each row
    of struts.json is a strut's two ends, local east and north, and the height
    of its middle, m. The walls run from end to end of them. The lidar has a
    bank there, so a cap goes back from the top of each wall to the street.
    """
    rows = np.array(json.loads(STRUTS.read_text()))
    turn = (np.arange(SIDES) + 0.5) * 2 * np.pi / SIDES
    for a, b, z in zip(rows[:, :2], rows[:, 2:4], rows[:, 4] * SCALE):
        side = np.array([a[1] - b[1], b[0] - a[0]]) / np.linalg.norm(b - a)
        ring = STRUT * np.c_[np.cos(turn), np.sin(turn)]
        for (c, s), (d, t) in zip(ring, np.roll(ring, -1, axis=0)):
            corners = [[*(p + side * w), z + h] for p, w, h in ((a, c, s), (b, c, s), (b, d, t), (a, d, t))]
            concrete.face(corners, np.r_[side * (c + d), s + t], STEEL)
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    lookup = cKDTree(mesh["xyz"][:, :2])
    count = max(int(np.linalg.norm(np.diff(rows[:, :2], axis=0), axis=1).sum() / 2), 2)
    at = np.r_[0, np.linalg.norm(np.diff(rows[:, :2], axis=0), axis=1).cumsum()]
    along = np.linspace(0, at[-1], count)
    line = np.stack([np.interp(along, at, v) for v in rows.T], axis=1)
    for own, other in ((line[:, :2], line[:, 2:4]), (line[:, 2:4], line[:, :2])):
        out = unit(own - other)
        back = own + BANK * out
        # In under the bridge, up to its deck.
        near = mesh["xyz"][lookup.query(own)[1], 2] * SCALE
        deck = g.dwithin(seal, g.points(own), FOOTPATH + WALL)
        street = ground(back)
        top = np.where(deck, near - DEPTH, np.maximum(street, line[:, 4] * SCALE + UPSTAND))
        foot = ground(own) - SUNK
        foot = np.minimum(foot, ground(own - out) - 0.4)
        for i in range(count - 1):
            j = i + 1
            concrete.face(
                [[*own[i], foot[i]], [*own[j], foot[j]], [*own[j], top[j]], [*own[i], top[i]]],
                np.r_[-out[i], 0],
            )
            if not deck[i] and not deck[j]:
                concrete.face(
                    [[*own[i], top[i]], [*own[j], top[j]], [*back[j], street[j]], [*back[i], street[i]]],
                    np.array([0, 0, 1]),
                    COPING,
                )
        # The bank behind, closed at each end.
        for i, ahead in ((0, own[0] - own[1]), (-1, own[-1] - own[-2])):
            low = min(foot[i], ground(back[i : i + 1] if i == 0 else back[-1:])[0] - SUNK)
            concrete.face(
                [[*own[i], low], [*back[i], low], [*back[i], street[i]], [*own[i], top[i]]],
                np.r_[ahead, 0],
            )
    return len(rows)


def hold_up(squares, paths, mesh, on, areas, meshes, make):
    """Beams, columns and abutments under every bridge the council's model of
    is left out, from the streets as packed."""
    outlines = surveyed()[0]
    ground = Ground(ORIGIN)
    decks, streets, bridges = [], [], []
    piers = {r["id"] for data in squares.values() for r in data["roads"] if r.get("piers")}
    # Bolton Street's come from the pilot.
    for data in squares.values():
        for road in data["roads"]:
            if road.get("pilotWalks"):
                paths.setdefault(road["id"], FOOTPATH)
    area = g.union_all(outlines)
    g.prepare(area)
    for data in squares.values():
        for road in data["roads"]:
            if not road.get("deck"):
                streets.append(road)
                continue
            decks.append(road)
            xy = np.array(road["rows"], float).reshape(-1, 9)[:, :2] * [0.1, -0.1]
            if (
                road.get("bridge")
                and road["id"] > 0
                and road["id"] not in piers | {TRENCH}
                and g.contains_xy(area, *xy.T).any()
            ):
                bridges.append(road)
    concrete = Concrete(meshes, make)
    whole = Decks(decks, paths, mesh, on)
    under = Under(streets, None, on, mesh)
    walls = close(mesh, on, ground, concrete)
    under_islands(areas, mesh, on, concrete)
    ends = abutments(bridges, paths, whole, ground, concrete)
    taken = []
    lines = [carried(c, whole, ground) for c in chains(bridges)]
    columns = sum(support(c, whole, under, ground, taken, concrete) for c in lines)
    print(trench(mesh, ground, concrete), "struts over the bypass")
    print(len(paths), "bridges with footpaths,", columns, "columns,", ends + walls, "abutment faces")

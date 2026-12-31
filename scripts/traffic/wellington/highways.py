"""The highways are drawn from the map, in lanes (geometry.ts), and the survey
has their real outline. Between the two there's seal, and all round it kerbs."""

import json
import re
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
import shapely as g
from fetch import features
from model import CACHE, ORIGIN, SCALE, STREETS
from scipy.spatial import cKDTree

OUTLINE = CACHE / "highway.wkb"

# What the highways' mesh has beside it, by its lengths: read by highways.ts.
SIDES = Path("scripts/traffic/wellington/highways.json")

# A city street, km/h, with kerbs all along it. By a faster one the seal's only
# filled in this near a side street, m.
CITY = 50
NEAR = 12

# The surveyed outline's no further than this from the highway drawn, m, and
# the seal goes this far in under it, this far below it.
BESIDE = 20
UNDER = 1
SUNK = 0.05

# A carriageway the streets don't join, in a trench or past the last side
# street, keeps this much beside it, m, clear of their seal: the other
# carriageway may be one they do.
SHOULDER = 4

# Another road this much higher or lower, m, within so many metres, isn't one
# that meets it.
APART = 2.5
AROUND = 20

# Seal on its own beside a highway is its shoulder, but not one this small, m2.
# It's a tip left at a bridge's end, where nothing gives it the right height.
TIP = 5

# Seal this deep beside the highway, m, is a side street's mouth, and this far
# from the edge there's some at all.
MOUTH = 3.6
TOUCH = 0.3

# The streets come up to the highway over this far, m, but not by more than so
# much, as drawn.
RISE = 14
MOST = 1.6


@lru_cache(1)
def drawn():
    """Its lengths: four corners each, east, north and up as drawn, and which."""
    raw = subprocess.check_output(["node", "scripts/traffic/wellington/highways.mjs"])
    data = json.loads(raw)
    rows = np.array(data["lengths"])
    return data["names"], rows[:, :12].reshape(-1, 4, 3), rows[:, 12:].astype(int)


def quads(corners, out=0):
    """Each length in plan, this much wider on both sides, m."""
    left, right = corners[:, [0, 2], :2], corners[:, [1, 3], :2]
    side = (right - left) / np.linalg.norm(right - left, axis=2)[:, :, None]
    left, right = left - side * out, right + side * out
    ring = np.stack([left[:, 0], left[:, 1], right[:, 1], right[:, 0]], axis=1)
    return g.make_valid(g.polygons(ring))


@lru_cache(1)
def level():
    """The lengths on the ground, with no other road over or under them."""
    _, corners, about = drawn()
    points = [
        np.array(road["rows"], float).reshape(-1, 9)[:, [0, 1, 5]]
        for file in sorted(STREETS.glob("*_*.json"))
        for road in json.loads(file.read_bytes())["roads"]
    ]
    points = np.concatenate(points) * [0.1, -0.1, 0.01 * SCALE]
    middle = corners.mean(axis=1)

    def near(places):
        """How much higher the places round each length are than it is, m."""
        found = cKDTree(places[:, :2]).query_ball_point(middle[:, :2], AROUND)
        return [places[ids, 2] - y for ids, y in zip(found, middle[:, 2])]

    clear = [np.all(abs(up) < APART) for up in near(points)]
    # In a trench, with the other carriageway along the top of it.
    clear &= np.array([np.all(up < APART) for up in near(middle)])
    return clear & (about[:, 3] == 0)


def join(network):
    """The streets' seal out to the highways', and on round their own outline."""
    survey = g.union_all(
        [
            g.Polygon(r[0], r[1:]).buffer(0)
            for f in features("seal")
            if f["attributes"]["cway_hierarchy"] == "State Highway"
            for r in [[np.array(ring) - ORIGIN for ring in f["geometry"]["rings"]]]
        ],
        grid_size=0.02,
    )
    _, corners, about = drawn()
    ok = level()
    lanes = g.union_all(quads(corners[about[:, 3] == 0]), grid_size=0.02)
    rest = corners[(about[:, 3] == 0) & ~ok]
    corners = corners[ok]
    index = g.STRtree(quads(corners))
    # The council's own streets, and not the other cities'.
    city = np.zeros(len(corners), bool)
    city[index.query(survey, predicate="intersects")] = True
    city &= about[ok, 2] <= CITY
    use = city.copy()
    use[index.query(network, predicate="dwithin", distance=NEAR)] = True
    rest = np.concatenate([rest, corners[~use]])
    corners, city = corners[use], city[use]
    seen = g.union_all(quads(corners), grid_size=0.02)
    beside = g.union_all(quads(corners, BESIDE), grid_size=0.02)
    around = network & seen.buffer(60, quad_segs=2)
    outline = (survey & beside) | seen | around
    # Where one runs along just inside the other there's no step between them.
    outline = outline.buffer(0.4, quad_segs=2).buffer(-0.4, quad_segs=2)
    streets = g.union_all(quads(corners[city], BESIDE)) | around.buffer(NEAR)
    rest = g.union_all(quads(rest, SHOULDER), grid_size=0.02)
    added = (outline & streets) - lanes.buffer(-UNDER) - rest
    joined = network | g.simplify(added, 0.06)
    parts = [p for p in g.get_parts(joined) if p.geom_type == "Polygon"]
    g.prepare(network)
    parts = [p for p in parts if p.area > (1 if network.intersects(p) else TIP)]
    # A short length of the highway in a ring of seal would pass for an island.
    inner = seen.buffer(-UNDER)
    g.prepare(inner)
    parts = [
        g.Polygon(p.exterior, [r for r in p.interiors if not under(r, inner)])
        for p in parts
    ]
    joined = g.orient_polygons(g.multipolygons(parts))
    OUTLINE.write_bytes(g.to_wkb(outline))
    print("highways", len(corners), "lengths joined,", round(joined.area - network.area), "m2")
    return joined


def under(ring, inner):
    hole = g.Polygon(ring)
    return hole.area < 400 and inner.contains(hole.representative_point())


def inside(xy):
    """What's within the seal, streets' and highways' together: no kerb there."""
    outline = g.from_wkb(OUTLINE.read_bytes()).buffer(-0.12)
    g.prepare(outline)
    return g.contains_xy(outline, *xy.T)


def paved(network):
    """The streets' seal and the highways' on its level as one."""
    _, corners, _ = drawn()
    shapes = quads(corners[level()])
    near = g.STRtree(shapes).query(network, predicate="dwithin", distance=1)
    return network | g.union_all(shapes[near], grid_size=0.02).buffer(0.05, quad_segs=1)


def meet(xyz):
    """Bring the seal up or down to the highways', and just under where it's under."""
    _, corners, about = drawn()
    corners = corners[level()]
    shapes = quads(corners)
    points = g.points(xyz[:, :2])
    ids, k = g.STRtree(shapes).query_nearest(points, max_distance=RISE, all_matches=False)
    start, end = corners[k, :2].mean(axis=1), corners[k, 2:].mean(axis=1)
    along = end[:, :2] - start[:, :2]
    t = ((xyz[ids, :2] - start[:, :2]) * along).sum(axis=1) / (along**2).sum(axis=1)
    height = start[:, 2] + t.clip(0, 1) * (end[:, 2] - start[:, 2])
    distance = g.distance(shapes[k], points[ids])
    step = (height - SUNK) / SCALE - xyz[ids, 2]
    t = 1 - distance / RISE
    xyz[ids, 2] += np.where(abs(step) * SCALE < MOST, step, 0) * t * t * (3 - 2 * t)


def record(network):
    """
    Note where the highways' edges have seal beside them, for their mesh. By
    the left side of each and then the right: which length, from and to as
    shares of it, and 1 for a shoulder or 2 for a street's mouth.
    """
    names, corners, about = drawn()
    ok = level()
    corners, about = corners[ok], about[ok]
    g.prepare(network)
    middle = corners[:, :, :2].mean(axis=1)
    deep = np.array([TOUCH, 1.2, 2.4, MOUTH])
    found = {}
    for side in (0, 1):
        p, q = corners[:, side, :2], corners[:, side + 2, :2]
        along = q - p
        out = np.c_[along[:, 1], -along[:, 0]] / np.linalg.norm(along, axis=1)[:, None]
        out *= np.sign((((p + q) / 2 - middle) * out).sum(axis=1))[:, None]
        for (road, i), start, step, away in zip(about[:, :2], p, along, out):
            n = max(int(np.ceil(np.hypot(*step) / 0.5)), 1)
            t = (np.arange(n) + 0.5) / n
            at = start + t[:, None] * step
            seal = g.contains_xy(network, *(at[:, None] + deep[:, None] * away).T)
            kind = seal[0].astype(int) + seal.all(axis=0)
            cuts = np.r_[0, np.flatnonzero(np.diff(kind)) + 1, n]
            for a, b in zip(cuts, cuts[1:]):
                if kind[a]:
                    row = [int(i), round(a / n, 3), round(b / n, 3), int(kind[a])]
                    found.setdefault(names[road], [[], []])[side].append(row)
    # A row a line, as oxfmt has it.
    text = json.dumps(found, indent=2)
    text = re.sub(r"\[\s+(\d[^]]*?)\s+\]", lambda m: f"[{' '.join(m[1].split())}]", text)
    SIDES.write_text(text + "\n")

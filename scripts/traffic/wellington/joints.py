"""Where a mapped deck runs onto the council's seal: one edge, at one height.

The seal is a survey and the deck a map, so the seal's cut edge crosses the end
of a deck at a slant, a metre or two short of it on one side and under it on the
other. Drawn like that there's a gap over the road below and a step beside it.
The seal is brought to the deck's end line in plan (`join`, before it's meshed),
then to its height there (`pin`, once the grades are solved).
"""

import json
from copy import deepcopy
from functools import cache

import bridges
import kelburn
import numpy as np
import overbridges
import shapely as g
from model import BASE, ORIGIN, SCALE, SITES, STREETS, Ground, Mesh, fit_bridge, smooth, unit
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

# Only a deck that ends within this of the seal meets it, m.
REACH = 3
# How far out from a deck's end the seal's made up, m, and how much less wide
# than the deck it gets there, a metre along.
AHEAD = 3
FURTHEST = 9
TAPER = 0.35
# How far in under a deck the seal can run on, m, and how far out beside it.
UNDER = 14
BESIDE = 6
# A deck with the seal over this share of it is one the survey has already.
SURVEYED = 0.3
# So is one's end, if this much of the seal there is out past the deck's sides.
WIDER = 0.4
# A change in height is spread over this far at least, m, and at this grade.
EASE = 10
GRADE = 0.08
# On the line, m, and on the same road, m.
ON = 0.035
SAME = 3


@cache
def bolton():
    """Bolton Street's square, with its bridge where pack.py is to put it."""
    data = json.loads((STREETS / "0_-1.json").read_bytes())
    fit_bridge(
        "easdale",
        "Bolton St",
        data,
        Mesh(SITES["easdale"] - ORIGIN),
        SCALE,
        Ground(SITES["easdale"], BASE),
    )
    return data


def decks(seal):
    """The mapped decks that the survey hasn't got, as they're drawn."""
    g.prepare(seal)
    for file in sorted(STREETS.glob("*_*.json")):
        if file.stem == kelburn.TILE:
            continue
        data = deepcopy(bolton()) if file.stem == "0_-1" else json.loads(file.read_bytes())
        bridges.widen(data)
        for road in data["roads"]:
            if not road.get("bridge") or road.get("ramp") or road["id"] in overbridges.SURVEYED:
                continue
            crossing = road["id"] in overbridges.CROSSING_WAYS
            if crossing:
                overbridges.shoulders(road)
            rows = np.array(road["rows"], float).reshape(-1, 9)
            if len(rows) < 2:
                continue
            xy, half = bridges.place(rows)
            shape = strip(xy, half)
            if crossing or g.area(seal & shape) < SURVEYED * shape.area:
                yield road["id"], xy, half, rows[:, 4:7] / 100 + bridges.STREET_TOP / SCALE


def strip(xy, half):
    quads = zip(xy, half, xy[1:], half[1:])
    return g.union_all([g.Polygon([p - h, p + h, q + k, q - k]).convex_hull for p, h, q, k in quads])


def ends(seal):
    """Each end of theirs that's at the seal: its middle, the way to its right
    kerb and the way out, and the heights of its left kerb, middle and right."""
    for road, xy, half, height in decks(seal):
        for i, j in ((0, 1), (-1, -2)):
            line = g.LineString([xy[i] - half[i], xy[i] + half[i]])
            if seal.distance(line) > REACH:
                continue
            out = unit(xy[i] - xy[j])
            spare = g.union_all(list(under(seal, xy[i], half[i], out)))
            if g.area(spare - strip(xy, half)) > max(WIDER * spare.area, 2):
                continue
            yield road, xy[i], half[i], out, height[i]


def ahead(seal, centre, half, out):
    """What's to be seal beyond the end of a deck, narrowing to the street."""
    wide = np.linalg.norm(half)
    side = half / wide
    for far in range(AHEAD, FURTHEST + 1):
        middle = centre + out * far
        across = seal & g.LineString([middle - 2 * half, middle + 2 * half])
        found = [
            (g.get_coordinates(part) - middle) @ side
            for part in g.get_parts(across)
            if part.length and part.distance(g.Point(middle)) < wide / 2
        ]
        if not found:
            continue
        left = max(min(v.min() for v in found) + 0.1, -wide)
        right = min(max(v.max() for v in found) - 0.1, wide)
        if max(wide + left, wide - right) > TAPER * far + 0.1 and far < FURTHEST:
            continue
        near = [centre - half, centre + half]
        shape = g.Polygon([*near, middle + side * right, middle + side * left])
        # A traffic island isn't a gap.
        gaps = g.get_parts(shape - seal)
        return shape - g.union_all([p for p in gaps if p.distance(g.LineString(near)) > 0.3])
    return None


def under(seal, centre, half, out):
    """The seal that carries on beneath a deck from its end."""
    side = unit(half) * (np.linalg.norm(half) + BESIDE)
    back = centre - out * UNDER
    area = g.Polygon([centre - side, centre + side, back + side, back - side])
    edge = g.LineString([centre - half, centre + half])
    rim = g.LineString([centre + side, back + side, back - side, centre - side])
    for part in g.get_parts(seal & area):
        # What reaches the rim is another road, below or beside this one.
        if part.area and part.distance(edge) < 0.05 and part.distance(rim) > 0.05:
            yield part.buffer(0.03, cap_style="flat", join_style="mitre") & area


def join(seal):
    """The seal with its edge along the end of every deck that meets it."""
    more, less = [], []
    for road, centre, half, out, _ in ends(seal):
        gap = ahead(seal, centre, half, out)
        if gap is None:
            print("no seal ahead of", road, centre.round(1))
            continue
        spare = list(under(seal, centre, half, out))
        more.append(gap)
        less += spare
        filled, taken = g.area(gap - seal), sum(p.area for p in spare)
        print("seal brought to", road, centre.round(1), "filled", round(filled, 1), "cut", round(taken, 1), "m2")
    parts = [q for p in g.get_parts(seal) for q in bridges.trimmed(p, less, more)]
    return g.orient_polygons(g.multipolygons(parts))


def pin(xyz, graph, joints):
    """Bring the solved seal to each deck's own height along its end."""
    lookup = cKDTree(xyz[:, :2])
    change = np.zeros(len(xyz))
    held = np.zeros(len(xyz), bool)
    for _, centre, half, _, height in joints:
        wide = np.linalg.norm(half)
        ids = np.array(lookup.query_ball_point(centre, wide + 0.1), int)
        away = xyz[ids, :2] - centre
        across = away @ half / wide**2
        off = abs(away @ (half[::-1] * [-1, 1])) / wide
        step = np.interp(across, [-1, 0, 1], height) - xyz[ids, 2]
        use = (off < ON) & (abs(across) < 1 + 0.05 / wide) & (abs(step) < SAME)
        change[ids[use]] = step[use]
        held[ids[use]] = True
    start = np.flatnonzero(held)
    if not len(start):
        return
    most = abs(change).max()
    print(len(start), "corners held to a deck's end, moved up to", most.round(2), "m")
    far, _, nearest = dijkstra(
        graph,
        indices=start,
        directed=False,
        limit=max(EASE, most / GRADE),
        min_only=True,
        return_predecessors=True,
    )
    ids = np.flatnonzero(np.isfinite(far))
    step = change[nearest[ids]]
    xyz[ids, 2] += step * smooth(1 - far[ids] / np.maximum(EASE, abs(step) / GRADE))

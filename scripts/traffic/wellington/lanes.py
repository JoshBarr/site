"""Lay the mapped lanes on the council's seal, so its paint follows them.

The survey has the seal's outline and one centreline a road. Paint measured
from the nearest centreline jumps from one to the next on a divided road, at a
slip lane and in a junction, and draws a line where it does. Here every piece
of the seal belongs to one mapped road or to none: the mesh is cut along the
roads' sides, and each triangle counts its lanes from its own road.

A mapped road is fitted between the kerbs first. Only its lanes come from the
map; how wide the seal is comes from the survey.
"""

import json
from collections import defaultdict
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np
import overbridges
import shapely as g
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

SOURCE = Path(".cache/terrain/osm_roads.json")

# The roads with lines on them, busiest first. Any other's painted if the
# council's survey has it as a road of that kind.
RANK = ["motorway", "trunk", "primary", "secondary", "tertiary"]

ONE_WAY = ("yes", "1", "-1")

# A strip's this much wider than its lanes, in lanes: pavement.ts's margin twice.
MARGIN = 0.18
LANE = 3.6  # no lane's drawn wider, m: the rest is parking or a shoulder
LEAST = 2.5  # or narrower
KERB = 0.2  # the outside line's this far in from a kerb, m
NEAR = 0.8  # with no more seal than this past the lanes, m, they reach the kerb
LINE = 0.15  # what a strip has outside its last line, m
REACH = 16  # as far as the kerbs are looked for, m
STEP = 0.25
AXIS = 3  # a two-way road's centred on a council centreline this near, m
LEVEL = 1.5  # a road this far over or under the seal, m, isn't on it
LONGEST = 400  # a run's no longer, m, so its stations stay small
DASH = 12  # as markings.ts has the dashes, m
CELL = 16  # no triangle's longer than this, m

# Lines stop this short of a crossing's, m, and at a limit line.
SHORT = 0.6
# Two roads that meet at more than this, as a sine, cross: neither has lines
# where they do, or only the busier one, by so many ranks, where it's no more
# than partly over it.
CROSSES = 0.2
BUSIER = 2
PARTLY = 0.5
# Lines for less than this, m, from one junction to the next are only scraps.
SCRAP = 12
JOINED = 0.8


@dataclass
class Run:
    """A length of one road, with the same lines all along it."""

    order: tuple
    xy: np.ndarray  # its middle
    normal: np.ndarray  # to its last lane's side
    along: np.ndarray
    level: np.ndarray
    offset: np.ndarray  # its lanes' middle from its own
    lane: np.ndarray  # how wide each is
    lanes: np.ndarray
    sides: np.ndarray  # its first and last edges, from its middle
    lines: int  # 1 there's a line along its first edge, 2 its last, 4 a solid middle

    def without(self, gaps):
        """What's left of it, end to end, past these lengths of it, m along."""
        first, last = self.along[[0, -1]]
        start, kept = first, []
        for low, high in sorted(gaps):
            if low > start:
                kept.append((start, min(low, last)))
            start = max(start, high)
        if start < last:
            kept.append((start, last))
        for low, high in kept:
            if high - low < 1:
                continue
            inner = self.along[(self.along > low + 0.1) & (self.along < high - 0.1)]
            at = np.r_[low, inner, high]

            def cut(v):
                columns = v.reshape(len(v), -1).T
                return np.stack([np.interp(at, self.along, c) for c in columns], 1).reshape(
                    len(at), *v.shape[1:]
                )

            rows = ("xy", "normal", "level", "offset", "lane", "lanes", "sides")
            yield replace(self, along=at, **{k: cut(getattr(self, k)) for k in rows})

    def __post_init__(self):
        a = self.xy + self.normal * self.sides[:, :1]
        b = self.xy + self.normal * self.sides[:, 1:]
        quads = np.stack([a[:-1], a[1:], b[1:], b[:-1], a[:-1]], axis=1)
        self.shape = g.union_all(g.make_valid(g.polygons(quads)), grid_size=0.02)

    def aside(self, p):
        """Which way's to its last lane's side by each point, and which way's on."""
        near = np.linalg.norm(self.xy - p[:, None], axis=2).argmin(axis=1)
        out = self.normal[near] / np.linalg.norm(self.normal[near], axis=1)[:, None]
        return out, out @ np.array([[0, 1], [-1, 0]])

    def at(self, p):
        """Where each point is: across in lanes, along in m, lanes, and level."""
        a, d = self.xy[:-1], np.diff(self.xy, axis=0)
        t = ((p[:, None] - a) * d).sum(axis=2) / (d**2).sum(axis=1)
        t = t.clip(0, 1)
        i = np.linalg.norm(a + d * t[:, :, None] - p[:, None], axis=2).argmin(axis=1)
        t = t[np.arange(len(p)), i]

        def mix(v):
            return v[i] + (v[i + 1] - v[i]) * (t if v.ndim == 1 else t[:, None])

        side = ((p - mix(self.xy)) * mix(self.normal)).sum(axis=1)
        lanes = mix(self.lanes)
        across = (side - mix(self.offset)) / mix(self.lane) + lanes / 2
        return np.c_[across, mix(self.along), lanes], mix(self.level)


def chains(pieces):
    """Each road's rows end to end, out of the display tiles it's cut into."""
    starts = {tuple(p["rows"][i] for i in (0, 1, 7)): p for p in pieces}
    ends = {tuple(p["rows"][i - 9] for i in (0, 1, 7)) for p in pieces}
    firsts = [p for key, p in starts.items() if key not in ends] or pieces[:1]
    for piece in firsts:
        rows, counts, used = [], [], set()
        while piece and id(piece) not in used:
            used.add(id(piece))
            part = np.array(piece["rows"], float).reshape(-1, 9)
            count = piece.get("counts") or [piece["lanes"]] * len(part)
            skip = int(bool(rows))
            rows.append(part[skip:])
            counts.extend(count[skip:])
            piece = starts.get(tuple(piece["rows"][i - 9] for i in (0, 1, 7)))
        yield np.vstack(rows), np.array(counts, float)


def single(tags):
    """Whether it's one lane of a busy road: a slip, or a side of a median."""
    return (
        tags["highway"].removesuffix("_link") in RANK
        and tags.get("oneway") in ONE_WAY
        and tags.get("lanes", "1") == "1"
        and tags.get("lane_markings") != "no"
        and tags.get("junction") != "roundabout"
    )


def roads(streets):
    """The mapped roads with lanes to paint: rows, lanes, tags and rank."""
    tags = {w["id"]: w["tags"] for w in json.loads(SOURCE.read_bytes())["elements"]}
    pieces = defaultdict(list)
    for file in sorted(streets.glob("*_*.json")):
        for road in json.loads(file.read_bytes())["roads"]:
            own = not road.get("deck") or road["id"] in overbridges.SURVEYED
            if not own or road["id"] not in tags:
                continue
            if road["lanes"]:
                pieces[road["id"]].append(road)
            elif single(tags[road["id"]]):
                pieces[road["id"]].append({**road, "lanes": 1})
    for key, parts in sorted(pieces.items()):
        kind = tags[key]["highway"]
        one = tags[key].get("oneway") in ONE_WAY
        base = kind.removesuffix("_link")
        rank = RANK.index(base) if base in RANK else len(RANK)
        for rows, counts in chains(parts):
            if len(rows) > 1:
                yield key, rows, counts, one, rank + 0.5 * (base != kind)


def between(seal, xy, normal):
    """The seal's edges either side of each point, or NaN off it."""
    at = np.arange(-REACH, REACH + STEP / 2, STEP)
    p = xy[:, None] + normal[:, None] * at[:, None]
    inside = g.contains_xy(seal, *p.reshape(-1, 2).T).reshape(len(xy), -1)
    # From the middle, or the nearest seal to it: some are mapped off the edge.
    order = np.argsort(abs(at), kind="stable")[: 2 * int(AXIS / STEP) + 1]
    start = order[inside[:, order].argmax(axis=1)]
    found = inside[np.arange(len(xy)), start]
    out = np.full((len(xy), 2), np.nan)
    for i in np.flatnonzero(found):
        row = inside[i]
        off = np.flatnonzero(~row)
        k = np.searchsorted(off, start[i])
        low = at[off[k - 1]] + STEP / 2 if k else at[0]
        high = at[off[k]] - STEP / 2 if k < len(off) else at[-1]
        out[i] = low, high
    return out


def smoothed(values, along, reach=12):
    """A running mean over `reach` m each way."""
    near = (1 - abs(along[:, None] - along) / reach).clip(0)
    return near @ values / near.sum(axis=1).reshape(-1, *[1] * (values.ndim - 1))


def fit(road, seal, whole, axes, index):
    """
    A road's runs, its lanes fitted between the kerbs: the outside ones for a
    two-way road, as an island in its middle has its lanes either side.
    """
    key, rows, counts, one, rank = road
    xy = rows[:, :2] * [0.1, -0.1]
    half = rows[:, 2:4] * [0.1, -0.1]
    width = 2 * np.linalg.norm(half, axis=1)
    normal = half / (width / 2)[:, None]
    along = rows[:, 7] / 10
    distance, near = index.query(xy)
    painted = axes[near]
    tangent = np.c_[-normal[:, 1], normal[:, 0]]
    parallel = abs((painted[:, 2:4] * tangent).sum(axis=1)) > 0.9

    # A slip lane or the other side of a median has no centreline by it.
    close = distance < AXIS + 2
    if rank >= len(RANK) and not (close.any() and painted[close, 5].mean() >= 0.5):
        return

    kerbs = between(seal if one else whole, xy, normal)
    lane = np.minimum(width / (counts + MARGIN), LANE)
    offset = np.zeros(len(xy))

    if not one:
        # The council measured the middle of a two-way road.
        side = ((painted[:, :2] - xy) * normal).sum(axis=1)
        use = close & parallel & (abs(side) < AXIS)
        if use.any():
            offset = np.interp(along, along[use], side[use])

    offset = smoothed(offset, along)
    low, high = kerbs[:, 0] + KERB, kerbs[:, 1] - KERB
    room = high - low
    lane = np.minimum(lane, np.where(room > 0, room, 0) / counts)
    offset = np.clip(offset, low + counts * lane / 2, high - counts * lane / 2)
    use = np.isfinite(offset) & (lane >= LEAST) & (rows[:, 8] == 1)
    if use.sum() < 2:
        return

    # A driveway or a side road's mouth makes the odd row wider or narrower.
    ok = np.isfinite(offset)
    offset = smoothed(np.interp(along, along[ok], offset[ok]), along, 8)
    lane = smoothed(np.interp(along, along[ok], lane[ok]), along, 8)
    sides = np.c_[offset - counts * lane / 2, offset + counts * lane / 2]
    past = np.nan_to_num(np.c_[sides[:, 0] - kerbs[:, 0], kerbs[:, 1] - sides[:, 1]])
    kerbed = past < NEAR
    lines = one | (rank <= 1.5)
    clear = smoothed((~kerbed).astype(float), along) > 0.5
    # On to the kerb and past it, so no sliver's left along it.
    reach = np.where(kerbed, past + 0.6, LINE)
    sides += reach * [-1, 1]
    code = (clear * [1, 2]).sum(axis=1) * lines
    if not one and rank < len(RANK):
        code = code + 4 * (counts >= 4)

    start = 0
    for i in range(1, len(rows) + 1):
        ends = i == len(rows) or not use[i]
        if not use[start]:
            start = i
            continue
        if not ends and code[i] == code[start] and along[i] - along[start] < LONGEST:
            continue
        # The next run carries on from this one's last row.
        stop = i if ends else i + 1
        if stop - start > 1:
            s = slice(start, stop)
            yield Run(
                # Where a road crosses over a surveyed deck's, the seal's the deck's.
                order=(key not in overbridges.SURVEYED, rank, -counts.max(), key),
                xy=xy[s],
                normal=normal[s],
                along=along[s] - along[start] // DASH * DASH,
                level=rows[s, 5] / 100,
                offset=offset[s],
                lane=lane[s],
                lanes=counts[s],
                sides=sides[s],
                lines=int(code[start]),
            )
        start = i


def runs(streets, seal, cache):
    """Every road's runs, those that keep their paint where two overlap first."""
    axes = np.load(cache / "axis.npy")
    index = cKDTree(axes[:, :2])
    whole = g.multipolygons(
        [
            g.Polygon(p.exterior, [r for r in p.interiors if g.Polygon(r).area >= 400])
            for p in g.get_parts(seal)
        ]
    )
    g.prepare(seal)
    g.prepare(whole)
    out = [run for road in roads(streets) for run in fit(road, seal, whole, axes, index)]
    out = stopped(sorted(out, key=lambda run: run.order), streets, seal)
    return sorted(lasting(out), key=lambda run: run.order)


def crossed(runs):
    """Where each road's lines give out as another crosses it, m along."""
    gaps = defaultdict(list)
    shapes = np.array([run.shape for run in runs])
    first, second = g.STRtree(shapes).query(shapes, predicate="intersects")
    for i, j in zip(first, second):
        a, b = runs[i], runs[j]
        # Each pair once, the one that keeps its paint first.
        if i >= j or a.order[-1] == b.order[-1]:
            continue
        both = shapes[i] & shapes[j]
        if both.area < 1.5 or abs(np.median(a.level) - np.median(b.level)) > 2 * LEVEL:
            continue
        corners = g.get_coordinates(both)
        middle = g.get_coordinates(both.centroid)
        if abs((a.aside(middle)[1] * b.aside(middle)[0]).sum()) < CROSSES:
            continue
        for k, run, other in ((i, a, b), (j, b, a)):
            (across, along, lanes), _ = (v.T for v in run.at(corners))
            share = np.ptp(across.clip(0, lanes)) / lanes.max()
            wins = k == i and (
                share < PARTLY or other.order[1] - run.order[1] >= BUSIER
            )
            if not wins and share > 0.15:
                gaps[k].append((along.min(), along.max()))
    return gaps


def stopped(runs, streets, seal):
    """The runs as far as the limit lines and crossings, and between junctions."""
    import markings
    import posts

    gaps = crossed(runs)
    tree = g.STRtree([run.shape for run in runs])
    marks = [(p, way, half + SHORT) for p, way, half in markings.spans(seal)]
    marks += [(p, way, 0.5) for p, way in posts.limits(streets, seal)]
    for p, way, half in marks:
        for k in tree.query(g.Point(p), predicate="dwithin", distance=1):
            if abs(runs[k].aside(p[None])[1] @ way) > 0.7:
                along = runs[k].at(p[None])[0][0, 1]
                gaps[k].append((along - half, along + half))
    return [
        part
        for k, run in enumerate(runs)
        for part in (run.without(gaps[k]) if gaps[k] else [run])
    ]


def lasting(runs):
    """Not those that, with all they carry on to, are only a scrap."""
    ends = np.array([run.xy[[0, -1]] for run in runs]).reshape(-1, 2)
    ways = np.array([run.aside(run.xy[[0, -1]])[1] for run in runs]).reshape(-1, 2)
    i, j = cKDTree(ends).query_pairs(JOINED, output_type="ndarray").T
    on = abs((ways[i] * ways[j]).sum(axis=1)) > 0.85
    links = np.ones(on.sum()), (i[on] // 2, j[on] // 2)
    _, group = connected_components(coo_matrix(links, shape=(len(runs), len(runs))))
    length = np.bincount(group, [np.ptp(run.along) for run in runs])
    return [run for run, k in zip(runs, group) if length[k] >= SCRAP]


def pieces(part, tree, runs):
    """
    A tile's seal cut along the roads' sides and a grid, as polygons and the run
    each belongs to, or -1. All cut at once, so that neighbours share every
    corner: the kerbs are found from the edges only one triangle has.
    """
    found = np.sort(tree.query(part, predicate="intersects"))
    shapes = []
    taken = []
    for k in found:
        shape = runs[k].shape
        over = [s for s in taken if s.intersects(shape)]
        if over:
            shape = shape.difference(g.union_all(over), grid_size=0.02)
        shapes.append(shape)
        taken.append(runs[k].shape)
    a, b, c, d = part.bounds
    xs = np.arange(a // CELL * CELL, c + CELL, CELL)
    ys = np.arange(b // CELL * CELL, d + CELL, CELL)
    grid = [g.LineString([(x, ys[0]), (x, ys[-1])]) for x in xs]
    grid += [g.LineString([(xs[0], y), (xs[-1], y)]) for y in ys]
    cuts = g.intersection(np.array([g.boundary(s) for s in shapes] + grid), part)
    lines = g.union_all([g.boundary(part), *cuts], grid_size=0.02)
    cells = g.get_parts(g.polygonize(g.get_parts(g.line_merge(lines))))
    inner = g.point_on_surface(cells)
    keep = g.contains(part, inner)
    cells, inner = cells[keep], inner[keep]
    owner = np.full(len(cells), -1)
    if shapes:
        cell, shape = g.STRtree(shapes).query(inner, predicate="within")
        owner[cell] = found[shape]
    return cells, owner


def mark(points, owner, runs):
    """Each vertex's place in its road, its road's lines, and the road's level."""
    place = np.zeros((len(points), 4))
    level = np.full(len(points), np.nan)
    for k in np.unique(owner[owner >= 0]):
        own = owner == k
        place[own, :3], level[own] = runs[k].at(points[own])
        place[own, 3] = runs[k].lines
    return place, level

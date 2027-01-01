"""Keep the cars off the kerbs.

A car's track is worked out along the mapped road, so many metres from its
middle. The council's kerbs step in and out and islands stand in the way, and
the mapped middle can be a metre or two out. Here a track moves over by as much
as the kerbs need, over a length a driver would take. A car coming the other way
moves over too, where there's room, so the two still pass.

Its times don't change, so a car still meets its lights as it did.
"""

from collections import defaultdict

import numpy as np
import parade
import shapely as g
from scipy.ndimage import convolve1d, maximum_filter1d
from scipy.spatial import cKDTree

STEP = 2.0  # m between the places a track's looked at
HALF = 0.9  # from a car's middle to the outside of its tyres, m
PASS = 1.95  # m between the middles of two cars that meet
CLEAR = 0.3  # what it leaves to a kerb if it can, m, and to a car it meets
ASIDE = np.arange(-14, 15) * 0.25  # how far to the left it might be moved, m
OVER = 7  # places either way that it takes to move over
LEVEL = 1.3  # m over the seal or under it, and it's on another road
ROUNDS = 5
CELL = 128.0

# What a metre over costs, squared: a kerb, a car that's coming, what's left clear
# of either, and the mapped lane. And a metre sideways in 2 m.
KERB, MEET, SPARE, LANE, TURN = 60.0, 60.0, 4.0, 0.15, 30.0
# And a lane that's known, on Oriental Parade.
KNOWN = 6.0


def journeys(squares):
    """Each track's pieces in the order they're driven, end to end."""
    found = defaultdict(list)
    for data in squares.values():
        for track in data["tracks"]:
            found[track["phase"], track["period"]].append(track)
    for pieces in found.values():
        pieces.sort(key=lambda t: t["points"][3])
        whole = [pieces[0]]
        for a, b in zip(pieces, pieces[1:]):
            if a["points"][-5:-1] != b["points"][:4]:
                yield whole
                whole = []
            whole.append(b)
        yield whole


class Track:
    """One journey, and the places along it that are looked at."""

    def __init__(self, pieces):
        self.pieces = pieces
        rows = [np.array(t["points"], float).reshape(-1, 5) for t in pieces]
        self.rows = np.vstack([rows[0], *(r[1:] for r in rows[1:])])
        xy = self.rows[:, :2] * [0.1, -0.1]
        self.along = np.r_[0, np.linalg.norm(np.diff(xy, axis=0), axis=1).cumsum()]
        self.xy = xy
        self.at = np.r_[np.arange(0, self.along[-1], STEP), self.along[-1]]
        self.places = self.where(self.at)
        self.left = self.aside(self.at)
        self.level = np.interp(self.at, self.along, self.rows[:, 2] / 100)
        # It has to meet the rest of itself in a square that isn't the survey's.
        first, last = pieces[0], pieces[-1]
        self.free = np.ones(len(self.at))
        if first["points"][3] > first.get("begin", 0):
            self.free = np.minimum(self.free, self.at / (OVER * STEP))
        if last["points"][-2] < last.get("finish", last["period"]):
            self.free = np.minimum(self.free, (self.at[-1] - self.at) / (OVER * STEP))

    def where(self, at):
        return np.c_[[np.interp(at, self.along, v) for v in self.xy.T]].T

    def aside(self, at):
        """Which way its left is, evened out round a corner's few points."""
        d = self.where(at + 1.5) - self.where(at - 1.5)
        return np.c_[-d[:, 1], d[:, 0]] / np.linalg.norm(d, axis=1).clip(1e-6)[:, None]

    def move(self, over):
        """Move it `over` m to the left of each place, and write its pieces."""
        moves = np.interp(self.along, self.at, over)
        extra = self.at[maximum_filter1d(abs(over), 3) > 0.03]
        # No nearer to a point that's there than makes a kink.
        after = np.searchsorted(self.along, extra).clip(1, len(self.along) - 1)
        near = np.minimum(abs(extra - self.along[after - 1]), abs(self.along[after] - extra))
        extra = extra[near > 0.7]
        n = len(self.rows)
        order = np.argsort(np.r_[self.along, extra], kind="stable")
        after = np.searchsorted(self.along, extra)
        rows = np.empty((n + len(extra), 5))
        rows[:n] = self.rows
        a, b = self.rows[after - 1], self.rows[after]
        t = (extra - self.along[after - 1]) / (self.along[after] - self.along[after - 1])
        rows[n:] = a + (b - a) * t[:, None]
        rows[n:, 4] = b[:, 4]
        at = np.r_[self.along, extra]
        shift = np.r_[moves, np.interp(extra, self.at, over)]
        rows[:, :2] += self.aside(at) * shift[:, None] * [10, -10]
        rows = np.rint(rows[order]).astype(int)
        ends = np.flatnonzero(order < n)
        start = 0
        for piece in self.pieces:
            count = len(piece["points"]) // 5
            stop = start + count - 1
            part = rows[ends[start] : ends[stop] + 1]
            piece["points"] = thinned(part).ravel().tolist()
            start = stop


def thinned(rows):
    """What a straight, steady stretch can do without, as street_routes.mjs has it."""
    kept, start = [0], 0
    for i in range(2, len(rows)):
        a, b = rows[start], rows[i]
        m = rows[start + 1 : i]
        split = np.hypot(*(b[:2] - a[:2])) > 1200 or (m[:, 4] != b[4]).any()
        if not split:
            t = (m[:, 3] - a[3]) / max(b[3] - a[3], 1)
            off = abs(m[:, :3] - a[:3] - (b[:3] - a[:3]) * t[:, None])
            split = (off > [1, 1, 6]).any()
        if split:
            start = i - 1
            kept.append(start)
    return rows[[*kept, len(rows) - 1]]


def drivable(squares, paved):
    """The seal, and the mapped streets that are still drawn where it has none."""
    ribbons = []
    for data in squares.values():
        for road in data["roads"]:
            if road.get("surveyDeck"):
                continue
            rows = np.array(road["rows"], float).reshape(-1, 9)
            middle, half = rows[:, :2] * [0.1, -0.1], rows[:, 2:4] * [0.1, -0.1]
            a, b = middle - half, middle + half
            ribbons.append(np.stack([a[:-1], a[1:], b[1:], b[:-1]], axis=1))
    ribbons = g.make_valid(g.polygons(np.concatenate(ribbons)))
    # The two meet at an edge, or a few centimetres short of it.
    ribbons = g.union_all(g.buffer(ribbons, 0.1, quad_segs=1), grid_size=0.02)
    whole = g.get_parts(g.union(paved, ribbons, grid_size=0.02))
    # What they only touch along comes back as a line, and has no kerb.
    return g.multipolygons(whole[g.get_dimensions(whole) == 2])


def rooms(paved):
    """The seal in squares, each quick to look a point up in."""
    x0, y0, x1, y1 = np.floor(np.array(paved.bounds) / CELL).astype(int)
    x, y = np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)
    # A strip at a time: the whole city's outline is slow to cut.
    strips = g.intersection(
        paved, g.box(x * CELL, paved.bounds[1], (x + 1) * CELL, paved.bounds[3])
    )
    cells = {}
    for i, strip in zip(x, strips):
        cut = g.intersection(strip, g.box(i * CELL, y * CELL, (i + 1) * CELL, (y + 1) * CELL))
        cells |= {(i, j): c for j, c in zip(y, cut) if not c.is_empty}
    return cells


def inside(cells, xy):
    """Which places are on the seal."""
    out = np.zeros(len(xy), bool)
    key = np.floor(xy / CELL).astype(int)
    order = np.lexsort(key.T)
    cuts = np.flatnonzero(np.diff(key[order], axis=0).any(axis=1)) + 1
    for group in np.split(order, cuts):
        shape = cells.get(tuple(key[group[0]])) if len(group) else None
        if shape is not None:
            g.prepare(shape)
            out[group] = g.intersects_xy(shape, *xy[group].T)
    return out


def path(cost):
    """The cheapest way along past each place's costs, a step or two over at once."""
    n, wide = cost.shape
    reach = range(-2, 3)
    best = cost[0].copy()
    came = np.empty((n, wide), np.int8)
    for i in range(1, n):
        options = np.full((5, wide), np.inf)
        for k, j in enumerate(reach):
            to = slice(max(j, 0), wide + min(j, 0))
            of = slice(max(-j, 0), wide + min(-j, 0))
            options[k, to] = best[of] + TURN * (j * 0.25) ** 2
        pick = options.argmin(axis=0)
        came[i] = pick - 2
        best = options[pick, np.arange(wide)] + cost[i]
    at = np.empty(n, int)
    at[-1] = best.argmin()
    for i in range(n - 1, 0, -1):
        at[i - 1] = at[i] - came[i, at[i]]
    return at


def settle(squares, paved, height):
    """
    Move the tracks in these squares clear of the edges of what's `paved`.
    `height`, places to unscaled metres, tells a road over it or under it.
    """
    paved = drivable(squares, paved)
    tracks = [Track(pieces) for pieces in journeys(squares)]
    sizes = [len(t.at) for t in tracks]
    starts = np.r_[0, np.cumsum(sizes)]
    xy = np.vstack([t.places for t in tracks])
    left = np.vstack([t.left for t in tracks])
    ends = np.zeros(len(xy), bool)
    ends[starts[:-1]] = ends[starts[1:] - 1] = True

    cells = rooms(paved)
    lines = g.get_parts(g.boundary(paved))
    edge = cKDTree(g.get_coordinates(g.segmentize(lines, 0.25)))

    def clear(p):
        """How far inside the seal each place is, m, or out of it below 0."""
        distance = edge.query(p, workers=-1)[0]
        return np.where(inside(cells, p), distance, -distance)

    def short(space, size, weight):
        """What it costs to have only so much `space` for a car, or for two."""
        out = SPARE * (size + CLEAR - space).clip(0) ** 2
        return out + weight * (size - space).clip(0) ** 2

    def spread(mask):
        """Those places and as many either side as it takes to move over."""
        out = np.zeros(len(mask), bool)
        for a, b in zip(starts, starts[1:]):
            if mask[a:b].any():
                out[a:b] = maximum_filter1d(mask[a:b].astype(np.uint8), 2 * OVER + 1) > 0
        return out

    own = clear(xy)
    level = np.concatenate([t.level for t in tracks])
    here = (own > -4) & (abs(height(xy) - level) < LEVEL)
    tight = here & (own < HALF + CLEAR)
    print(round(STEP * tight.sum() / 1000), "km of car tracks too near a kerb")
    if not tight.any():
        return
    # Along Oriental Parade the lanes themselves are known.
    wish, known = parade.sides(xy, left)
    known &= here
    use = spread(tight | known)
    # And whoever comes the other way along the same road.
    tree = cKDTree(xy)
    other = facing(tree, xy, left, np.flatnonzero(use))[1]
    use[other[here[other]]] = True
    use = spread(use)
    places = np.flatnonzero(use)
    options = xy[places, None] + left[places, None] * ASIDE[:, None]
    room = clear(options.reshape(-1, 2)).reshape(len(places), -1)
    wish, known = np.where(known, wish, 0)[places, None], known[places, None]
    kerbs = np.where(known, KNOWN, LANE) * (ASIDE - wish) ** 2
    kerbs += short(room, HALF, KERB) * here[places, None]
    meet, other = facing(tree, xy, left, places)
    # Its middle from this one's, across, and what way it moves.
    gap = ((xy[other] - xy[places[meet]]) * -left[places[meet]]).sum(axis=1)
    breaks = np.flatnonzero((np.diff(places) > 1) | ends[places[1:]] & ends[places[:-1]]) + 1
    groups = np.split(np.arange(len(places)), breaks)
    over = np.zeros(len(xy))
    # Each settles in turn with where the others were, and half way to it.
    for turn in range(ROUNDS):
        cost = kerbs.copy()
        apart = gap[:, None] + ASIDE + over[other, None]
        cost[meet] += short(apart, PASS, MEET)
        to = np.zeros(len(xy))
        for group in groups:
            if len(group):
                to[places[group]] = ASIDE[path(cost[group])]
        over = to if turn == 0 else (over + to) / 2

    ease = np.hanning(2 * 4 + 3)[1:-1]
    for track, a, b in zip(tracks, starts, starts[1:]):
        if over[a:b].any():
            track.move(convolve1d(over[a:b], ease / ease.sum(), mode="nearest") * track.free)


def facing(tree, xy, left, places):
    """Of these places, those with a track coming the other way beside them, and where."""
    distance, near = tree.query(xy[places], k=12, distance_upper_bound=4.5)
    found = np.isfinite(distance)
    near = np.where(found, near, 0)
    ahead = np.c_[left[:, 1], -left[:, 0]]
    along = abs(((xy[near] - xy[places, None]) * ahead[places, None]).sum(axis=2))
    right = ((xy[near] - xy[places, None]) * -left[places, None]).sum(axis=2)
    against = (left[near] * left[places, None]).sum(axis=2) < -0.9
    ok = found & against & (along < 1.5) & (right > 0.3)
    score = np.where(ok, right, np.inf)
    best = score.argmin(axis=1)
    have = np.flatnonzero(ok.any(axis=1))
    return have, near[have, best[have]]

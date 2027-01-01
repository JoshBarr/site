"""Oriental Parade as it was marked out in 2025: its lanes and flush median, the
angled bays, and the promenade out to the sea wall, with a cycle path of its own
past the bay.

The council's survey has the seal alone, from before the cycle path took some of
it. The rest is off LINZ's aerial photo of 2025, along the parade and across it:
`parade.json` has a line down its middle, and places as how far along that and
how far to its left, m, which is towards the sea. Levels are its lidar's. The
sea wall itself is a model (monuments/orientalWall.ts).
"""

import json
from functools import cache

import numpy as np
import shapely as g
from model import ORIGIN, SCALE
from scipy.spatial import cKDTree

PLAN = json.loads(open("scripts/cities/wellington/waterfront/parade.json").read())
# What's on the map in it is from here, in NZTM, as the port's plan is.
WATERFRONT = np.array([1749000, 5428000])

WHITE, YELLOW = 620, 457
ASPHALT, CYCLEWAY, CONCRETE = 88, 72, 160
KERB, FACE = 236, 156
LINE, STOP = 0.12, 0.3
# No quad's longer than this, m, to follow the seal.
STEP = 2.5

# The promenade starts past Herd Street, m along. From LEAVES the survey's kerb
# is the old one, in the middle of the cycle path, and the new one takes over.
START, LEAVES, PARTED = 118, 1408, 1416
# The footpath's concrete here, and then it drops below the cycle path.
SLABS, DROPS = (1443, 1657), 1657
# The new kerb, over the seal and across, m, and the one the footpath's behind.
RISE, WIDE = 0.145, 0.55
LIP, NARROW = 0.07, 0.35
# Round Point Jerningham it ends at a wall (monuments/pointJerningham.ts).
WALLED = 1757, 1878.5


class Line:
    """The parade's middle, to go from places along it to the map and back."""

    def __init__(self, points):
        far = np.r_[0, np.linalg.norm(np.diff(points, axis=0), axis=1).cumsum()]
        self.s = np.arange(0, far[-1], 0.5)
        self.p = np.c_[[np.interp(self.s, far, c) for c in points.T]].T
        way = np.gradient(self.p, axis=0)
        ease = np.ones(9) / 9
        way = np.c_[[np.convolve(np.pad(c, 4, "edge"), ease, "valid") for c in way.T]].T
        self.way = way / np.linalg.norm(way, axis=1)[:, None]
        self.tree = cKDTree(self.p)

    def at(self, s, v):
        """The place `s` along and `v` to the left, m."""
        s, v = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float))
        mix = lambda rows: np.stack([np.interp(s, self.s, c) for c in rows.T], axis=-1)
        way = mix(self.way)
        return mix(self.p) + v[..., None] * np.stack([-way[..., 1], way[..., 0]], axis=-1)

    def of(self, xy):
        """How far along places are and how far to the left, and how near, m."""
        far, i = self.tree.query(xy)
        off, way = xy - self.p[i], self.way[i]
        along = (off * way).sum(axis=1)
        left = off[:, 1] * way[:, 0] - off[:, 0] * way[:, 1]
        return self.s[i] + along, left, np.where(abs(along) < 1, far, np.inf)


@cache
def line():
    return Line(np.array(PLAN["line"]) + WATERFRONT - ORIGIN)


def table(name, s):
    return np.interp(s, *np.array(PLAN[name]).T)


def on(xy, low=-14, high=16):
    """Which places are on the parade, or beside it."""
    s, v, near = line().of(xy)
    end = PLAN["levels"][-1][0]
    return (near < 40) & (s > 2) & (s < end) & (v > low) & (v < high)


def lanes(lane, owner, xy):
    """Take the mapped lanes off the seal along it, in place: these are ours."""
    here = on(xy)
    for road in np.unique(owner[here & (owner >= 0)]):
        own = owner == road
        if here[own].mean() > 0.6:
            lane[own] = 0


def sides(xy, left):
    """
    Where a car should keep along it, as how far to its left that is, m, and
    whether it's on the parade at all.
    """
    s, v, _ = line().of(xy)
    way = line().way[line().tree.query(xy)[1]]
    # To the sea is to the left of one going on along it.
    same = (left * np.c_[-way[:, 1], way[:, 0]]).sum(axis=1)
    lane = lambda name: np.interp(s, *np.array(PLAN["lanes"][name]).T)
    to = np.where(same > 0, lane("sea") - v, v - lane("land"))
    return to, on(xy, -6, 9) & (abs(same) > 0.9) & (abs(to) < 3.5)


def retired(xy):
    """Which kerbs the cycle path has taken the place of."""
    s, v, near = line().of(xy)
    end = PLAN["levels"][-1][0]
    return (near < 16) & (s > LEAVES) & (s < end) & (v > 3)


def bare(xy):
    """Which kerbs have the promenade straight behind them, and no footpath."""
    s, v, near = line().of(xy)
    return (near < 20) & (s > START) & (s < LEAVES + 2) & (v > 4)


# The paint


def pieces(points, step=STEP):
    """A line's places, none further apart than a step, m."""
    points = np.array(points, float)
    out = [points[:1]]
    for a, b in zip(points, points[1:]):
        count = max(1, int(np.ceil(np.hypot(*(b - a)) / step)))
        out.append(a + (b - a) * (np.arange(1, count + 1) / count)[:, None])
    return np.concatenate(out)


def stroke(points, wide, step=STEP):
    """A line of paint through places on the map, as quads."""
    p = pieces(points, step)
    way = np.diff(p, axis=0)
    way /= np.linalg.norm(way, axis=1)[:, None]
    # Mitred, but for a corner.
    turn = np.r_[way[:1], way[:-1] + way[1:], way[-1:]]
    size = np.linalg.norm(turn, axis=1)[:, None]
    sharp = np.r_[False, size[1:-1, 0] < 1.8, False]
    side = turn / size.clip(1e-6)
    side = np.c_[-side[:, 1], side[:, 0]] * wide / 2
    own = np.c_[-way[:, 1], way[:, 0]] * wide / 2
    first = np.where(sharp[:-1, None], own, side[:-1])
    last = np.where(sharp[1:, None], own, side[1:])
    a, b = p[:-1], p[1:]
    return np.stack([a - first, a + first, b - last, b + last], axis=1)


def along(points, wide):
    """The same through places along the parade."""
    return stroke(line().at(*pieces(points).T), wide)


def dashes(points, wide, long, gap):
    points = np.array(points, float)
    starts = np.arange(points[0, 0], points[-1, 0], long + gap)
    ends = np.minimum(starts + long, points[-1, 0])
    for a, b in zip(starts, ends):
        if b - a > long / 2:
            yield along(np.c_[[a, b], np.interp([a, b], *points.T)], wide)


def ring(middle, long, wide, thick, count=20):
    turn = np.linspace(0, 2 * np.pi, count + 1)
    out = lambda k: line().at(
        middle[0] + np.cos(turn) * (long / 2 - k), middle[1] + np.sin(turn) * (wide / 2 - k)
    )
    a, b = out(0), out(thick)
    return np.stack([a[:-1], b[:-1], a[1:], b[1:]], axis=1)


def glyph(middle, shapes, ahead, size, wide):
    """
    Lines drawn on the road for someone going `ahead`, 1 on along the parade or
    -1 back: `size` is how far they reach across and along, m.
    """
    for points in shapes:
        x, y = np.array(points, float).T
        place = line().at(middle[0] + ahead * y * size[1], middle[1] - ahead * x * size[0])
        yield stroke(place, wide, 9)


FORTY = [
    # A 4, then a 0, each from its own middle, the way they're read.
    [(-0.12, -0.5), (-0.12, 0.5), (-0.5, -0.2), (0.0, -0.2)],
    [(0.12, -0.5), (0.12, 0.5), (0.5, 0.5), (0.5, -0.5), (0.12, -0.5)],
]
TURN = 2 * np.pi * np.arange(9) / 8
WHEEL = np.c_[np.cos(TURN), np.sin(TURN)]
BICYCLE = [
    WHEEL * 0.2 + [-0.3, -0.2],
    WHEEL * 0.2 + [0.3, -0.2],
    [(-0.3, -0.2), (-0.12, 0.12), (0.2, 0.12), (0.0, -0.2), (-0.3, -0.2)],
    [(0.3, -0.2), (0.16, 0.24), (0.28, 0.26)],
    [(0.0, -0.2), (-0.16, 0.22)],
]
WALKER = [
    WHEEL * 0.09 + [0, 0.42],
    [(0, 0.3), (0, -0.05), (-0.16, -0.5)],
    [(0, -0.05), (0.18, -0.5)],
    [(-0.2, 0.02), (0, 0.27), (0.22, 0.06)],
]


def symbols():
    """What's written on the lanes, and on the path."""
    for s, v, ahead in PLAN["roundels"]:
        yield ring((s, v), 4.6, 2.0, 0.22)
        yield from glyph((s, v), FORTY, ahead, (1.25, 2.3), 0.17)
    for s, v in PLAN["diamonds"]:
        yield along([(s - 1.8, v), (s, v + 0.55), (s + 1.8, v), (s, v - 0.55), (s - 1.8, v)], LINE)
    for s, v, ahead, right in PLAN["arrows"]:
        if right:
            shape = [[(-0.3, -1.6), (-0.3, 0.3), (0.35, 0.9)], [(0.05, 1.05), (0.65, 1.15), (0.45, 0.4)]]
        else:
            shape = [[(0, -1.8), (0, 1.2)], [(-0.35, 0.7), (0, 1.7), (0.35, 0.7)]]
        yield from glyph((s, v), shape, ahead, (1, 1), 0.2)


def tops():
    """The lines at the seaward side of its lane, one for each length of it."""
    for points in PLAN["edge"]:
        yield np.array(points)


def bays():
    """The angled bays, each line leaning on towards the wall."""
    for first, last, pitch, lean, off, deep in PLAN["bays"]:
        for s in np.arange(first, last + 0.1, pitch):
            at = [np.interp(s, *e.T) for e in tops() if e[0, 0] <= s <= e[-1, 0]]
            if at:
                yield s, at[0] + off, lean, deep


def bars():
    """The bars across the flush median, leaning to the right of whoever's on it."""
    median = PLAN["median"]
    side = lambda name, s: next(
        (np.interp(s, *np.array(e).T) for e in median[name] if e[0][0] <= s <= e[-1][0]), None
    )
    for first, last, pitch in median["bars"]:
        for s in np.arange(first, last + 0.1, pitch):
            low = side("lower", s)
            lean = 0
            # It ends where the other side is by then.
            for _ in range(4):
                high = side("upper", s + lean)
                if low is None or high is None:
                    break
                lean = (high - low) * 1.75
            if low is None or high is None or high - low < 0.5:
                continue
            corners = [(s, low), (s + 1.4, low), (s + lean, high), (s + lean + 1.4, high)]
            yield line().at(*np.array(corners).T)


def still(seal):
    """No stopping, beside the kerb: the survey's own, off the seal's edge."""
    for first, last in PLAN["still"]:
        s = np.arange(first, last + 0.1, 2.0)
        off = np.arange(-3, -13, -0.05)
        inside = g.contains_xy(seal, *np.moveaxis(line().at(s[:, None], off), -1, 0))
        edge = off[(~inside).argmax(axis=1)]
        # Not into a side street's mouth.
        ok = (~inside).any(axis=1) & (abs(edge - np.median(edge)) < 1.6)
        if ok.sum() > 1:
            yield from dashes(np.c_[s[ok], edge[ok] + 0.3], 0.1, 1, 1.4)


def paint(road, seal):
    """All of it, as details for the edge pages."""
    white = [along(points, LINE) for points in PLAN["solid"]]
    white += [along(points, STOP) for points in PLAN["stop"]]
    white += [q for row in PLAN["dashes"] for q in dashes(row["at"], LINE, row["long"], row["gap"])]
    white += [np.array(list(bars()))]
    white += [along([(s, v), (s + lean, v + deep)], 0.1) for s, v, lean, deep in bays()]
    white += symbols()
    yellow = [
        along(np.array(points) + [0, off], 0.1) for points in PLAN["twin"] for off in (-0.12, 0.12)
    ]
    yellow += dashes(PLAN["kerbside"], 0.1, 1, 1.4)
    yellow += still(seal)
    print(sum(map(len, white)) + sum(map(len, yellow)), "quads of Oriental Parade's paint")
    yield road.lines(np.concatenate(white), WHITE)
    yield road.lines(np.concatenate(yellow), YELLOW)


# The promenade


def stations():
    """Where along it the promenade's looked at, and every place it changes."""
    end = PLAN["levels"][-1][0]
    changes = [START, LEAVES, PARTED, *SLABS, DROPS, *WALLED, end]
    changes += [s for s, _ in PLAN["outer"] if START < s < end]
    rows = np.unique(np.r_[np.arange(START, end, 3.0), changes])
    # Both sides of a step in its edge.
    return rows[np.r_[True, np.diff(rows) > 0.05]]


def section(s, road, seal, low):
    """
    Across the promenade at each place along it, from the road to the sea, as how
    far to the left and how high, m: the road at its kerb, the kerb's top and
    back, where the cycle path ends, a lip, and the footpath to its edge.
    `low`, places to 0 or more, is how far down its kerb is dropped.
    """
    off = np.arange(4, 17, 0.05)
    # The survey's kerb, past its islands and planted ones.
    inside = g.contains_xy(seal, *np.moveaxis(line().at(s[:, None], off), -1, 0))
    survey = off[len(off) - 1 - inside[:, ::-1].argmax(axis=1)] + 0.25
    ours = table("kerbside", s) + 0.35
    t = ((s - LEAVES) / (PARTED - LEAVES)).clip(0, 1)
    kerb = survey * (1 - t) + ours * t
    back = kerb + np.where(s < LEAVES, 0, WIDE)
    outer = table("outer", s)
    walk = np.where(s < SLABS[0], (back + outer) / 2, table("walk", s)).clip(back, outer - 0.6)
    seat = line().at(s, kerb - np.where(s < LEAVES, 0.35, 0))
    base = road.height(seat) / SCALE
    known = np.isfinite(base)
    base = np.interp(s, s[known], base[known])
    top = base + (RISE - np.where(s < LEAVES, 0.012 + low(seat), 0)) / SCALE
    edge = table("levels", s)
    # The cycle path keeps the road's height where the footpath's below it.
    share = (walk - back) / (outer - back)
    level = top + (edge - top) * share
    level = np.where(s >= DROPS, np.maximum(top - 0.03, edge + 0.05), level)
    kerbed = (s >= PLAN["walk"][1][0]) & (s < PLAN["levels"][-1][0] - 20)
    lip = np.where(kerbed & ((s < WALLED[0]) | (s > WALLED[1])), LIP, 0)
    beside = np.where(s >= DROPS, edge + 0.04, level)
    wide = np.where(lip > 0, NARROW, 0)
    v = [kerb, kerb + 0.02, back, walk, walk, walk + wide, walk + wide, outer]
    h = [base, top, top, level, level + lip, level + lip, beside, edge]
    return np.stack(v, axis=1), np.stack(h, axis=1)


def surface(mesh, seal, low=lambda xy: 0):
    """The promenade's quads, their unscaled heights and tones."""
    from markings import Surface

    s = stations()
    v, h = section(s, Surface(mesh), seal, low)
    points = np.dstack([line().at(s[:, None], v), h])
    a, b = points[:-1], points[1:]
    quads = np.stack([a[:, :-1], a[:, 1:], b[:, :-1], b[:, 1:]], axis=2)
    middle = (s[:-1] + s[1:]) / 2
    footpath = np.where((middle > SLABS[0]) & (middle < SLABS[1]), CONCRETE, ASPHALT)
    asphalt = np.where(middle > PARTED, CYCLEWAY, ASPHALT)
    solid = lambda tone: np.full(len(middle), tone)
    tones = np.stack(
        [solid(FACE), solid(KERB), asphalt, solid(FACE), solid(KERB), solid(FACE), footpath], axis=1
    )
    # Along the survey's kerb there's one already, and beside a lip that's gone
    # there's nothing.
    use = np.ones(tones.shape, bool)
    use[middle < LEAVES, :2] = False
    span = np.linalg.norm(quads[:, :, 0] - quads[:, :, 1], axis=2)
    span = np.maximum(span, np.linalg.norm(quads[:, :, 2] - quads[:, :, 3], axis=2))
    use &= span > 0.03
    return quads[use], tones[use]


def cut(mesh, seal):
    """The same as corners and triangles, for the ground to be cut to."""
    quads, _ = surface(mesh, seal)
    flat = np.ptp(quads[:, :, 2], axis=1) < 1
    points = quads[flat].reshape(-1, 3)
    first = np.arange(0, len(points), 4)[:, None]
    return points, np.r_[first + [0, 1, 2], first + [2, 1, 3]]


def outline():
    """All the ground it covers, from beside the lanes to the wall."""
    return g.Polygon(np.array(PLAN["ring"]) + WATERFRONT - ORIGIN)


def planted(xy):
    """Where nothing can grow now: on the cycle path and the footpath by it."""
    return g.contains_xy(outline(), *xy.T) & (line().of(xy)[0] > LEAVES)


def eased(quads, level, lift):
    """
    What each corner's lifted, m, as much as the highest `level` quad there is:
    the same for all that meet at it, or there'd be a step from one to the next.
    """
    _, corner = np.unique(quads.reshape(-1, 3).round(3), axis=0, return_inverse=True)
    corner = corner.reshape(-1, 4)
    most = np.zeros(corner.max() + 1)
    np.maximum.at(most, corner[level], lift[:, None])
    return most[corner]


def details(mesh, seal, ground, low):
    """The promenade for the edge pages, and what's painted on it."""
    from frontage import crest

    quads, tones = surface(mesh, seal, low)
    pads = quads * [1, 1, SCALE]
    level = np.ptp(pads[:, :, 2], axis=1) < 1
    lift = crest(pads[level], ground, 0.02)
    pads[:, :, 2] += eased(quads, level, lift)
    print(len(pads), "pieces of promenade,", (lift > 0.09).sum(), "under a crest")
    yield pads, tones, True
    top = g.STRtree(g.polygons(pads[:, [0, 1, 3, 2], :2]))
    marks = [ring(p, 2.0, 1.7, 0.14, 14) for p in PLAN["shared"]]
    marks += [q for p in PLAN["shared"] for q in glyph((p[0] - 0.4, p[1]), BICYCLE, 1, (0.95, 0.7), 0.07)]
    marks += [q for p in PLAN["shared"] for q in glyph((p[0] + 0.45, p[1]), WALKER, 1, (0.7, 0.7), 0.07)]
    for s, v in PLAN["cycles"]:
        for side, ahead in ((0.75, 1), (-0.75, -1)):
            marks += glyph((s, v + side), BICYCLE, ahead, (1.1, 1.1), 0.08)
    marks = np.concatenate(marks)
    i, j = top.query(g.points(marks.reshape(-1, 2)), predicate="intersects")
    # On whichever panel each corner's over.
    heights = np.full(len(marks) * 4, np.nan)
    a, b, c = pads[j, 0], pads[j, 1], pads[j, 2]
    n = np.cross(b - a, c - a)
    p = marks.reshape(-1, 2)[i]
    found = a[:, 2] - ((p - a[:, :2]) * n[:, :2]).sum(axis=1) / np.where(n[:, 2], n[:, 2], np.nan)
    np.fmax.at(heights, i, found)
    heights = heights.reshape(-1, 4)
    good = np.isfinite(heights).all(axis=1) & (np.ptp(heights, axis=1) < 0.4)
    yield np.dstack([marks[good], heights[good] + 0.024]), np.full(good.sum(), WHITE), True


# What stands on it


def lamps(rows):
    """Past the bay the lamps are at the footpath's side, and not the hill's."""
    xy = np.c_[rows["f0"], rows["f1"]] * [0.1, -0.1]
    s, _, _ = line().of(xy)
    rows = rows[~(on(xy) & (s > LEAVES))]
    place = np.array(PLAN["lamps"])
    at = line().at(*place.T)
    away = line().at(place[:, 0], place[:, 1] + 1) - at
    new = np.zeros(len(place), rows.dtype)
    new["f0"], new["f1"] = np.rint(at.T * [[10], [-10]])
    new["f2"] = np.rint((table("levels", place[:, 0]) + 0.02) * 10)
    new["f3"] = np.rint(np.arctan2(away[:, 1], -away[:, 0]) * 128 / np.pi).astype(int) % 256
    new["f4"] = np.bincount(rows["f4"]).argmax()
    return np.concatenate([rows, new])


def parked(rng):
    """Cars nosed in to some of the angled bays, as places and ways."""
    rows = list(bays())
    for (s, v, lean, deep), (after, *_) in zip(rows, rows[1:]):
        if after - s > 4 or rng.random() > 0.55:
            continue
        a, b, c = line().at([s, s + lean, after], [v, v + deep, v])
        way = (b - a) / np.hypot(*(b - a))
        yield [*((b + c) / 2 + way * 0.3), *way]

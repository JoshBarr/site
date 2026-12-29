"""Bring the regional streets to the council's seal: where, and how high."""

import numpy as np
import shapely as g
from model import SCALE, smooth, street_slice, unit
from overbridges import stretches

# STREET_TOP in traffic/pavement.ts, m: the regional asphalt over its grade.
STREET_TOP = 0.19
# A bigger step than this, m, is a road at another level. A bridge or a ramp can
# end lower over one, and the seal has already been brought up to most of them.
STEP = 3
DECK_STEP = 1.2
# It's taken up over this far at least, m, and at this grade if there's room.
SHORTEST = 10
GRADE = 0.05
# Past where the two meet, m, so that no gap shows between them.
LAP = 0.15
# How far out to a kerb the seal is looked up: it can stop right at it.
INSIDE = 0.9
# A street whose side is this near the seal's, m, or over it is the same road,
# mapped a little off it.
BESIDE = 0.5
# What street_slice keeps for a row, by its number, that's of the junction
# there. A row that's moved to the seal's edge isn't at it.
AT_ROW = ("joins", "forks", "open")


class Seal:
    """The council's seal as triangles, for its height at a place."""

    def __init__(self, xyz, faces, area):
        self.corners = xyz[faces]
        ring = self.corners[:, [0, 1, 2, 0], :2]
        self.tree = g.STRtree(g.polygons(ring))
        self.area = area
        # The streets moved to meet it, for the ground to be cut under them.
        self.moved = []

    def on(self, xy):
        return g.contains_xy(self.area, *np.atleast_2d(xy).T)

    def height(self, xy, near):
        """At one place, on the surface closest to `near`, or nan."""
        ids = self.tree.query(g.Point(xy), predicate="intersects")
        if not len(ids):
            return np.nan
        a, b, c = self.corners[ids].transpose(1, 0, 2)
        u, v, w = b - a, c - a, np.asarray(xy) - a[:, :2]
        area = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
        area = np.where(abs(area) < 1e-9, np.nan, area)
        s = (w[:, 0] * v[:, 1] - w[:, 1] * v[:, 0]) / area
        t = (u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]) / area
        h = a[:, 2] + s * u[:, 2] + t * v[:, 2]
        if np.isnan(h).all():
            return np.nan
        return h[np.nanargmin(abs(h - near))]


def place(rows):
    return rows[..., :2] * [0.1, -0.1]


def entry(rows, at, step, seal):
    """
    The row where a street cut near row `at` runs onto the seal, and which row
    it takes the place of. `step` is the way to the seal, 1 or -1.
    """
    pieces = [(at - step, at, 0.5, 1), (at, at + step, 0, 0.5)]
    for a, b, low, high in pieces:
        p, q = place(rows[[a, b]])
        length = np.linalg.norm(q - p)
        t = np.linspace(low, high, max(int(length * (high - low) / 0.1), 1) + 1)
        on = np.flatnonzero(seal.on(p + (q - p) * t[:, None]))
        if not len(on):
            continue
        s = min(t[on[0]] + LAP / max(length, LAP), 1)
        row = np.rint(rows[a] + (rows[b] - rows[a]) * s).astype(int)
        # Whether it's a street's own length goes by the length, not the row.
        row[8] = rows[min(a, b), 8]
        return b, row
    return at, rows[at]


def cut(road, first, last, seal):
    """The part of a street from row `first` to `last`, up to the seal's edge."""
    rows = np.array(road["rows"]).reshape(-1, 9)
    moved = []
    ends = [first, last]
    for k, step in enumerate((-1, 1)):
        if ends[k] in (0, len(rows) - 1):
            continue
        ends[k], row = entry(rows, ends[k], step, seal)
        if (row[:2] != rows[ends[k], :2]).any():
            moved.append((ends[k], row))
    part = street_slice(road, ends[0], ends[1] + 1)
    for at, row in moved:
        k = at - ends[0]
        part["rows"][9 * k : 9 * k + 9] = row.tolist()
        for key in AT_ROW:
            if key in part:
                records = np.array(part[key]).reshape(-1, 2)
                part[key] = records[records[:, 0] != k].ravel().tolist()
    return part


def step_at(rows, at, inner, seal, most):
    """How much the seal's higher at the end of a street, by kerb, cm, if on it."""
    end, back = place(rows[[at, inner]])
    if (end == back).all():
        return None
    out = unit(end - back)
    if not seal.on([end, end + out * 0.5]).any():
        return None
    half = rows[at, 2:4] * [0.1, -0.1]
    level = rows[at, 4:7] / 100
    found = np.full(3, np.nan)
    # The first kerb is back along the half width, the last out along it.
    for k, side in enumerate((-INSIDE, 0, INSIDE)):
        for along in (0, 0.5):
            now = level[1] + (level[k] - level[1]) * INSIDE + STREET_TOP / SCALE
            h = seal.height(end + half * side + out * along, now)
            if abs(h - now) < most:
                found[k] = h - now
                break
    if np.isnan(found[1]):
        return None
    # The kerbs are a little further out than where they were looked up.
    rest = np.where(np.isnan(found), 0, found - found[1]) / INSIDE
    return (found[1] + rest) * 100


def land(road, seal):
    """Ease both ends of a street to the seal they run onto."""
    rows = np.array(road["rows"]).reshape(-1, 9)
    n = len(rows)
    if n < 2:
        return road
    s = np.r_[0, np.linalg.norm(np.diff(place(rows), axis=0), axis=1).cumsum()]
    # Other streets join there, at the height it has now.
    held = {int(k) for k in road.get("joins", [])[::2]}
    most = DECK_STEP if road.get("deck") else STEP
    change = np.zeros((n, 3))
    for at, inner in ((0, 1), (n - 1, n - 2)):
        step = step_at(rows, at, inner, seal, most)
        if step is None:
            continue
        far = abs(s - s[at])
        room = min(far[k] for k in held | {0, n - 1} if k != at)
        reach = min(max(SHORTEST, abs(step).max() / 100 / GRADE), room)
        if reach > 0:
            change += smooth(1 - far / reach)[:, None] * step
    if not change.any():
        return road
    rows[:, 4:7] = np.rint(rows[:, 4:7] + change)
    if not road.get("deck"):
        near = np.flatnonzero(change.any(axis=1))
        part = rows[max(near[0] - 1, 0) : near[-1] + 2]
        seal.moved.append({"id": road["id"], "rows": part.ravel().tolist()})
    return dict(road, rows=rows.ravel().tolist())


def beside(rows, seal):
    """Which lengths of a street run along the seal, touching it."""
    p = place(rows)
    middle = g.points((p[1:] + p[:-1]) / 2)
    ends = g.get_coordinates(g.shortest_line(middle, seal.area)).reshape(-1, 2, 2)
    away = ends[:, 1] - ends[:, 0]
    off = np.linalg.norm(away, axis=1)
    half = np.linalg.norm(rows[1:, 2:4], axis=1) / 10
    # Not where it's ahead or behind: that's a gap in the seal, or its end.
    along = abs((away * unit(np.diff(p, axis=0))).sum(axis=1))
    return (off < half + BESIDE) & (along <= 0.5 * off)


def meet(road, keep, seal):
    """What's drawn of a street with only its `keep` lengths off the seal."""
    if keep.all():
        return [land(road, seal)]
    rows = np.array(road["rows"]).reshape(-1, 9)
    same = beside(rows, seal)
    return [
        land(cut(road, first, last, seal), seal)
        for first, last in stretches(keep)
        if not same[first:last].all()
    ]

"""What's painted on courts and playing fields: each kind's lines, in metres
from its middle, `x` along it and `y` across. Their sizes are the sports' own.

courts.ts puts up what stands on them, off the same list."""

import numpy as np
import shapely as g
from shapely.affinity import affine_transform

# How long and wide the lines go, m, and the ground round them if it isn't said.
LINES = {
    "tennis": (23.77, 10.97), "netball": (30.5, 15.25), "basketball": (28, 15),
    "halfcourt": (14, 15), "futsal": (38, 18), "volleyball": (18, 9),
    "foursquare": (4.9, 4.9), "hockey": (91.4, 55), "football": (100, 64),
    "rugby": (120, 68), "league": (116, 68), "cricket": (20.12, 3.05),
    "bowls": (36, 36), "croquet": (32, 25.6), "nets": (20, 3.6),
}
GROUND = {
    "tennis": (34, 17), "netball": (35, 18), "basketball": (31, 18), "halfcourt": (16, 16),
    "futsal": (40, 20), "volleyball": (22, 13), "foursquare": (6, 6), "hockey": (100, 62),
}
# These are on grass, which is the terrain's own.
FIELDS = {"football", "rugby", "league", "cricket", "croquet"}
# How wide the paint is, m. Grass is marked with a wheel, not a brush.
BRUSH, WHEEL = 0.07, 0.14


def arc(x, y, r, start, end):
    turn = np.radians(np.linspace(start, end, max(4, round(abs(end - start) / 12))))
    return np.c_[x + np.cos(turn) * r, y + np.sin(turn) * r]


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]


def both(lines):
    """The same at the other end."""
    return [side for line in lines for side in (np.array(line, float), np.array(line, float) * [-1, 1])]


def markings(kind):
    long, wide = LINES[kind]
    x, y = long / 2, wide / 2
    edge = [rect(-x, -y, x, y)]
    across = lambda at: [(at, -y), (at, y)]
    if kind == "tennis":
        single = 8.23 / 2
        return edge + [[(-x, s * single), (x, s * single)] for s in (-1, 1)] + [[(-6.4, 0), (6.4, 0)]] + both(
            [[(6.4, -single), (6.4, single)]]
        )
    if kind == "netball":
        return edge + [arc(0, 0, 0.45, 0, 360)] + both([across(5.08), arc(-x, 0, 4.9, -90, 90)])
    if kind == "basketball":
        return edge + [across(0), arc(0, 0, 1.8, 0, 360)] + both(
            [rect(x - 5.8, -2.45, x, 2.45), arc(x - 1.575, 0, 6.75, 102, 258), arc(x - 5.8, 0, 1.8, 90, 270)]
        )
    if kind == "halfcourt":
        return edge + [rect(x - 5.8, -2.45, x, 2.45), arc(x - 1.575, 0, 6.75, 102, 258), arc(x - 5.8, 0, 1.8, 90, 270)]
    if kind == "futsal":
        return edge + [across(0), arc(0, 0, 3, 0, 360)] + both([arc(x, 0, 6, 90, 270)])
    if kind == "volleyball":
        return edge + [across(0)] + both([across(3)])
    if kind == "foursquare":
        return edge + [[(-x, 0), (x, 0)], [(0, -y), (0, y)]]
    if kind == "hockey":
        return edge + [across(0)] + both([across(x - 22.9), arc(x, 0, 14.63, 90, 270)])
    if kind == "football":
        return edge + [across(0), arc(0, 0, 9.15, 0, 360)] + both(
            [rect(x - 16.5, -20.15, x, 20.15), rect(x - 5.5, -9.16, x, 9.16), arc(x - 11, 0, 9.15, 127, 233)]
        )
    if kind == "rugby":
        return edge + [across(0)] + both([across(x - 10), across(x - 32)])
    if kind == "league":
        return edge + [across(0)] + both([across(x - 8 - 10 * i) for i in range(5)])
    return []


def frame(court):
    """Where a court's `x` and `y` are on the ground."""
    turn = np.radians(court.get("turn", 0))
    cos, sin = np.cos(turn), np.sin(turn)
    return [cos, -sin, sin, cos, *court["at"]]


def size(court):
    return court.get("size") or GROUND.get(court["kind"]) or LINES[court["kind"]]


def surface(court):
    """The ground it's laid on, or none where that's grass."""
    if court["kind"] in FIELDS or court.get("grass"):
        return None
    long, wide = size(court)
    return affine_transform(g.box(-long / 2, -wide / 2, long / 2, wide / 2), frame(court))


def paint(court):
    """Its lines, as the ground they cover, brought in to fit what it's on."""
    lines = [] if court.get("plain") else markings(court["kind"])
    if not lines:
        return None
    (long, wide), (x, y) = size(court), LINES[court["kind"]]
    fit = min(1, (long - 0.5) / x), min(1, (wide - 0.5) / y)
    brush = WHEEL if court["kind"] in FIELDS or court.get("grass") else BRUSH
    drawn = [g.LineString(np.array(line, float) * fit).buffer(brush / 2, cap_style="square", join_style="mitre") for line in lines]
    return affine_transform(g.union_all(drawn), frame(court))

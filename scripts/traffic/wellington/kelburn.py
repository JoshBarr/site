"""Keep the two levels at Kelburn Viaduct separate throughout the bake."""

import numpy as np
import shapely as g
from fetch import CACHE

# WCC carriageway 174 includes the west approach and splitter island.
# Bridge kerb cross-sections in local east/north metres, west to east.
SECTION = 174
GLENMORE = 163
TILE = "-1_0"
WAY = 176335987
WEST = np.array([-809.0, -123.1])
EAST = np.array([-739.12, -103.93])
ALONG = (EAST - WEST) / np.linalg.norm(EAST - WEST)
ACROSS = ALONG[::-1] * [-1, 1]


def side_corner(xy):
    # The south-east footpath turns immediately down the side street.
    # Its first segment falls inside the usual six-metre bridge opening.
    return np.linalg.norm(xy - (EAST - 3.5 * ACROSS), axis=1) < 1.2


def fit(data, scale, mesh=None):
    from bridge import walks
    from network import planes

    (road,) = [r for r in data["roads"] if r["id"] == WAY and r.get("deck")]
    rows = np.array(road["rows"]).reshape(-1, 9)
    ends = rows[[0, -1], :2] * [0.1, -0.1]
    assert np.linalg.norm(ends - [WEST, EAST], axis=1).max() < 2
    # Extend just into the two landings to cover decimetre rounding.
    t = rows[:, 7:8] / rows[-1, 7]
    xy = WEST + t * (EAST - WEST) + (t - 0.5) * 0.5 * ALONG
    rows[:, :2] = np.rint(xy * [10, -10])
    rows[:, 2:4] = np.rint(ACROSS * [35, -35])
    xy = rows[:, :2] * [0.1, -0.1]
    half = rows[:, 2:4] * [0.1, -0.1]

    # Both sets of kerbs cross here. Only the upper set, at about
    # 126 m, belongs to the deck.
    samples = np.load(CACHE / "kerb.npy")[:, :3]
    delta = samples[:, :2] - WEST
    along = delta @ ALONG
    use = (along > -5) & (along < np.linalg.norm(EAST - WEST) + 5)
    use &= (abs(delta @ ACROSS) < 6) & (abs(samples[:, 2] - 126) < 1)
    coeff = planes(samples[use], xy, 10)
    corners = xy[:, None] + half[:, None] * np.arange(-1, 2)[:, None]
    h = (corners * coeff[:, None, :2]).sum(axis=2) + coeff[:, 2:]
    rows[:, 4:7] = np.rint((h - 0.19 / scale) * 100)
    road["rows"] = rows.ravel().tolist()
    height = rows[:, 4:7] * (scale / 100) + 0.19
    if mesh is not None:
        paths = np.load(CACHE / "path.npy")
        paths = paths[np.linalg.norm(paths - (WEST + EAST) / 2, axis=1) < 50]
        # The council structure tops out at 123.75 m. Close the space
        # between it and the surveyed pavement along both fascias.
        walks(mesh, xy, half, height, g.MultiPoint(paths), soffit=123.6 * scale)
        road["pilotWalks"] = True
    return xy, half, height

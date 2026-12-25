"""Kerbs of the streets the council survey leaves out, from the regional
network: the rest of Wellington's, and all of the other cities'."""

from functools import lru_cache

import numpy as np
import shapely as g
import shrubs
from scipy.spatial import cKDTree


def ribbons():
    """Each street quad's corners in order: east, north and unscaled height, m.
    Decks aren't on the ground."""
    for data in shrubs.streets():
        for road in data["roads"]:
            if road.get("deck") or road.get("bridge"):
                continue
            rows = np.array(road["rows"], float).reshape(-1, 9)
            left = np.c_[(rows[:, :2] - rows[:, 2:4]) / 10, rows[:, 4] / 100]
            right = np.c_[(rows[:, :2] + rows[:, 2:4]) / 10, rows[:, 6] / 100]
            both = np.stack([left, right], axis=1) * [1, -1, 1]
            yield np.stack([both[:-1, 0], both[:-1, 1], both[1:, 1], both[1:, 0]], axis=1)


def corners():
    """The rounded insides of junctions, a fan from each one's middle."""
    fans = [corner for data in shrubs.streets() for corner in data["corners"]]
    return np.array(fans, float).reshape(-1, 6, 3) / [10, -10, 100]


@lru_cache(1)
def streets():
    """The streets' outline as a mesh of edges, like the survey's, and the
    asphalt inside it."""
    quads, round_ = np.concatenate(list(ribbons())), corners()
    pieces = np.r_[g.polygons(quads[:, :, :2]), g.polygons(round_[:, :, :2])]
    asphalt = g.union_all(g.make_valid(pieces), grid_size=0.02)
    # Close the cracks between one stretch and the next.
    closed = asphalt.buffer(0.15, quad_segs=1).buffer(-0.15, quad_segs=1)
    parts = g.get_parts(closed.simplify(0.04))
    parts = g.orient_polygons(parts[(g.get_type_id(parts) == 3) & (g.area(parts) > 20)])
    lines = g.segmentize(g.get_parts(g.boundary(parts)), 4)
    xy, owner = g.get_coordinates(lines, return_index=True)
    a = np.flatnonzero(owner[1:] == owner[:-1])
    known = np.concatenate([quads.reshape(-1, 3), round_.reshape(-1, 3)])
    distance, near = cKDTree(known[:, :2]).query(xy, 3)
    share = 1 / (distance + 0.05)
    height = (known[near, 2] * share).sum(axis=1) / share.sum(axis=1)
    return {"xyz": np.c_[xy, height], "a": a, "b": a + 1}, g.multipolygons(parts)

"""Where the city's squares know better than the council's survey of the streets.

squares/streets.json has the seal that's paving now (`paved`), the edges of it
with no kerb across them (`flush`), and the kerbs with grass behind them in
place of a footpath (`verge`, and the whole of each of the `medians`), by plan
or in metres east and north of the waterfront's origin.
"""

import json
from pathlib import Path

import numpy as np
import shapely as g
from model import ORIGIN

FOLDER = Path("scripts/cities/wellington/squares")
PLACES = json.loads((FOLDER / "streets.json").read_text())
# The plans' origin in the streets' own metres.
WATERFRONT = np.array([1749000, 5428000]) - ORIGIN
# A kerb this near a flush edge is along it, m.
NEAR = 0.3


def polygon(ring):
    return g.Polygon(np.array(ring) + WATERFRONT).buffer(0)


def outline(name):
    return polygon(json.loads((FOLDER / f"plans/{name}.json").read_text())["outline"])


def outlines():
    """All the ground the squares have painted."""
    return g.union_all([outline(f.stem) for f in sorted((FOLDER / "plans").glob("*.json"))])


def paved_over():
    """Where there's no seal any more."""
    return g.union_all([polygon(ring) for ring in PLACES["paved"].values()])


def paved(network):
    """The seal without what's been paved over."""
    left = network.difference(paved_over())
    # A sliver along an edge would have a kerb all round it.
    return g.MultiPolygon([p for p in g.get_parts(left) if p.area > 1])


def flush(xy):
    """Which kerbs run across an edge that hasn't one."""
    edges = g.MultiLineString([np.array(e) + WATERFRONT for e in PLACES["flush"].values()])
    return g.distance(edges, g.points(xy)) < NEAR


def verge(xy):
    """Which kerbs have grass behind them, and no footpath."""
    rings = [polygon(ring) for ring in PLACES["verge"].values()]
    rings += [outline(name).buffer(0.6) for name in PLACES["medians"]]
    return g.contains_xy(g.union_all(rings), *xy.T)


def unpainted(start, shape):
    """
    Which of grade.terrain's lattice is in a square: the maps have lanes and
    car parks there that its own paving's drawn in place of.
    """
    ground = outlines()
    west, south, east, north = ground.bounds
    found = np.zeros(shape, bool)
    lo = np.floor((np.array([west, -north]) + 32768 - start) / 2).astype(int).clip(0)
    hi = np.ceil((np.array([east, -south]) + 32768 - start) / 2).astype(int) + 1
    i, j = np.meshgrid(*(np.arange(a, b) for a, b in zip(lo, hi)), indexing="ij")
    x, z = (k * 2 + first - 32768 for k, first in zip((i, j), start))
    found[lo[0] : hi[0], lo[1] : hi[1]] = g.contains_xy(ground, x, -z)
    return found

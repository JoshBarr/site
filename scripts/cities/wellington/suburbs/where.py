"""Which suburb somewhere's in, as where.ts has it: NZTM in, and the suburbs'
ids out, or None past the city and in the centre, which ../squares has."""

import json
from pathlib import Path

import numpy as np

LIST = json.loads(Path(__file__).with_name("suburbs.json").read_text())
SEEDS = [(own, *at) for own, suburb in LIST["suburbs"].items() for at in suburb["seeds"]]
SEEDS += [(None, *at) for at in LIST["outside"]]
WEST, SOUTH, EAST, NORTH = LIST["done"]


def suburbs_at(places):
    """`places` is rows of east and north."""
    places = np.asarray(places, float).reshape(-1, 2)
    seeds = np.array([own[1:] for own in SEEDS], float)
    names = np.array([own[0] for own in SEEDS], object)
    found = names[((places[:, None] - seeds) ** 2).sum(axis=2).argmin(axis=1)]
    x, y = places.T
    found[(x > WEST) & (x < EAST) & (y > SOUTH) & (y < NORTH)] = None
    return found

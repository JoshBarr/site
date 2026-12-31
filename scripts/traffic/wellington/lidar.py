"""What's on top at a place: the 2 m lidar surface the tree build keeps."""

import json
from functools import cache
from pathlib import Path

import numpy as np

SURFACE = Path(".cache/trees/dsm_7.npy")


@cache
def raster():
    terrain = json.loads(Path("public/terrain/manifest.json").read_bytes())
    level = terrain["levels"][7]
    first = np.array([level["range"][0], level["range"][2]]) * terrain["tileCells"] - terrain["apron"]
    if not SURFACE.exists():
        print("No", SURFACE, "so seal beside a bridge keeps the ground's height there.")
    cells = np.load(SURFACE, mmap_mode="r") if SURFACE.exists() else np.zeros((0, 0))
    return cells, first, terrain["rootSize"] / 2, level["resolution"]


def surface(xy):
    """Its height, unscaled m, nan where there's none."""
    cells, first, middle, size = raster()
    col, row = (np.rint((xy * [1, -1] + middle) / size).astype(int) - first).T
    inside = (col >= 0) & (row >= 0) & (row < cells.shape[0]) & (col < cells.shape[1])
    found = np.full(len(xy), np.nan)
    found[inside] = cells[row[inside], col[inside]]
    found[found < -100] = np.nan
    return found

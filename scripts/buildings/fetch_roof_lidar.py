"""
The 1m lidar over every footprint build_footprints.py found, for
fit_roofs.mjs to read each roof's shape from: the surface model (LINZ's 1m
DSM) less the bare earth (its 1m DEM), per terrain level 6 tile (1024m), in
centimetres as u16 (0 where there's no land or no data).

The trees build's canopy heights are on a 2m grid, a few samples across a
house; at 1m a roof's planes and ridge show.

Output: .cache/buildings/chm1m/{tx}_{ty}.npy, 1024 x 1024, row 0 at the
tile's north edge, column 0 at its west, each sample a metre square.

Usage:
  .venv-terrain/bin/python -I scripts/buildings/fetch_roof_lidar.py
"""

import importlib.util
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.merge import merge

ROOT_DIR = Path(__file__).resolve().parents[2]
FOOTPRINTS = ROOT_DIR / ".cache" / "buildings" / "footprints.json"
OUT_DIR = ROOT_DIR / ".cache" / "buildings" / "chm1m"

_spec = importlib.util.spec_from_file_location(
    "trees", ROOT_DIR / "scripts" / "trees" / "build_trees.py"
)
trees = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(trees)
terrain = trees.terrain

RES = 1.0
WORKERS = 6

_sources = {}


def tile_path(tx, ty):
    return OUT_DIR / f"{tx}_{ty}.npy"


def fetch(tile):
    """Worker: one tile's DEM and DSM at 1m, cached as their difference."""
    tx, ty = tile
    west, north, size = trees.tile_bounds(tx, ty)
    bounds = (west, north - size, west + size, north)
    layers = []
    with rasterio.Env(**terrain.GDAL_ENV):
        for source in (terrain.SOURCE, trees.DSM_SOURCE):
            datasets = []
            for name in terrain.sheets_for(bounds):
                key = (source, name)
                if key not in _sources:
                    try:
                        _sources[key] = rasterio.open(f"{source}/{name}.tiff")
                    except rasterio.errors.RasterioIOError:
                        _sources[key] = None
                if _sources[key] is not None:
                    datasets.append(_sources[key])
            if not datasets:
                return tile, False
            data, _ = merge(
                datasets, bounds=bounds, res=RES, nodata=terrain.NODATA, resampling=Resampling.nearest
            )
            layers.append(data[0].astype(np.float32))
    chm = trees.canopy_height(*layers)
    np.save(tile_path(tx, ty), np.round(chm * 100).astype(np.uint16))
    return tile, True


def main():
    rw, _, _, rn = terrain.root_bounds()
    size = terrain.tile_size(trees.TILE_LEVEL)
    wanted = set()
    for _, _, flat in json.load(open(FOOTPRINTS))["buildings"]:
        e, n = np.array(flat[0::2]), np.array(flat[1::2])
        # Every tile the footprint touches, so the fit needn't stop at an edge.
        for x in (e.min(), e.max()):
            for y in (n.min(), n.max()):
                wanted.add((int((x - rw) // size), int((rn - y) // size)))
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    missing = sorted(t for t in wanted if not tile_path(*t).exists())
    print(f"  {len(wanted)} tiles with footprints, fetching {len(missing)}")
    with ProcessPoolExecutor(WORKERS) as pool:
        for done, (_, ok) in enumerate(pool.map(fetch, missing), 1):
            if done % 20 == 0 or done == len(missing):
                print(f"  {done}/{len(missing)}")


if __name__ == "__main__":
    main()

"""Low plants on the tree bake's NZTM grid. Run after trees and species-fetch."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
from shapely import box

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_trees as trees

# Growth forms, not botanical identifications. Keep in sync with shrubs.ts.
BROAD, FINE, FAN, URBAN = 0, 1, 2, 3
FORMS = {
    "Built-up Area (settlement)": URBAN,
    "Transport Infrastructure": URBAN,
    "Urban Parkland/Open Space": URBAN,
    "Manuka and/or Kanuka": FINE,
    "Gorse and/or Broom": FINE,
    "Matagouri or Grey Scrub": FINE,
    "Flaxland": FAN,
    "Herbaceous Freshwater Vegetation": FAN,
    "Herbaceous Saline Vegetation": FAN,
    "Tall Tussock Grassland": FAN,
}


def observations(height, allowed, cover, green):
    # Retain only returns in the low canopy band. Require photographic
    # support in town, where cars and fences are just as tall as shrubs.
    low = allowed & (height >= trees.SCRUB_MIN) & (height < trees.MIN_HEIGHT)
    supported = ndimage.uniform_filter(low.astype(np.float32), 3) >= 0.22
    town = cover == URBAN
    valid = low & np.where(town, green, supported | green)
    score = np.where(valid, height + green * 2, 0)
    # Keep the best 2 m sample per 4 m cell. Two bits for its position,
    # two for form and four for height in 15 cm steps above 0.85 m.
    cells = score.reshape(256, 2, 256, 2).transpose(0, 2, 1, 3).reshape(256, 256, 4)
    offset = cells.argmax(axis=2)
    y, x = np.indices(offset.shape) * 2
    at = (y + offset // 2, x + offset % 2)
    form = np.where(town[at], BROAD, cover[at])
    h = np.rint((height[at] - 0.85) / 0.15).clip(1, 15).astype(np.uint8)
    return np.where(valid[at], (offset << 6) | (form << 4) | h, 0).astype(np.uint8)


def main():
    grid, shape, _ = trees.tree_grid()
    assert grid.a == 2
    built = trees.footprints(grid, shape)
    for exclude in (trees.port_yards, trees.substations, trees.highway_lanes, trees.rail_bridges):
        built |= exclude(grid, shape)
    towers, corridors = trees.power_grid()
    sites = trees.landmark_sites() + towers
    photos = trees.gardens.Gardens(trees.terrain.road_lines(), trees.RAIL_JSON)
    features = json.loads((trees.CACHE_DIR / "species/lcdb.json").read_text())
    shapes = [
        ({"type": "Polygon", "coordinates": f["geometry"]["rings"]}, FORMS[name])
        for f in features if (name := f["attributes"]["Name_2008"]) in FORMS
    ]
    dest = trees.OUT_DIR / "shrubs"
    dest.mkdir(exist_ok=True)
    pages = {}
    for tx, ty in sorted(trees.tiles(), key=lambda t: (t[1], t[0])):
        west, north, size = trees.tile_bounds(tx, ty)
        assert size == 1024
        chm, window = trees.chm_tile(tx, ty)
        trees.clear_landmarks(chm, window, grid, sites)
        trees.clear_wires(chm, window, grid, corridors)
        row = int((grid.f - north) / 2)
        col = int((west - grid.c) / 2)
        r, c = row - window[0].start, col - window[1].start
        height = chm[r:r+512, c:c+512]
        allowed = built[row:row+512, col:col+512] == 0
        cover = rasterize(shapes, out_shape=height.shape, transform=from_origin(west, north, 2, 2), dtype=np.uint8)
        green = np.zeros_like(allowed)
        if np.any(cover == URBAN):
            bounds = box(west, north-size, west+size, north)
            mask = photos.greenery(bounds, west, north, int(size))
            # The lidar sample lies at the NW corner of the 2 m cell.
            green = ndimage.uniform_filter(mask.astype(np.float32), 4)[::2, ::2] >= 0.38
        plants = observations(height, allowed, cover, green)
        key = (tx // 4, ty // 4)
        if key not in pages:
            pages[key] = np.zeros((1024, 1024), dtype=np.uint8)
        a, b = ty % 4 * 256, tx % 4 * 256
        pages[key][a:a+256, b:b+256] = plants
        if tx == 32:
            print("row", ty, flush=True)
    for (x, y), page in pages.items():
        Image.fromarray(page).save(dest / f"{x}_{y}.png")
    (dest / "index.json").write_text(json.dumps(sorted(f"{x}_{y}" for x, y in pages)))
    print(len(pages), "pages,", sum(np.count_nonzero(p) for p in pages.values()), "plants")


if __name__ == "__main__":
    main()

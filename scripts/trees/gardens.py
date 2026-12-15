"""Small garden crowns from the roof fitter's 1m heights and LINZ orthophotos."""

import importlib.util
import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
from shapely import LineString, Polygon, STRtree, box, points

_spec = importlib.util.spec_from_file_location(
    "tones", Path(__file__).resolve().parents[1] / "buildings" / "build_roof_tones.py"
)
tones = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tones)


def green_pixels(rgb):
    """Excess green, supported by neighbouring pixels. Ignore deep shadows."""
    red, green, blue = rgb.astype(np.int16)
    leaf = (
        (green > 24) & (green > red) & (green > blue)
        & (2 * green - red - blue > 0.06 * (red + green + blue))
    )
    return leaf & (ndimage.uniform_filter(leaf.astype(np.float32), 3) >= 0.45)


def garden_peaks(height, green, allowed):
    """One crown per local high point in raised, green patches on the 1m grid."""
    valid = allowed & green & (height >= 1.5) & (height <= 16)
    # Reject single returns (posts, wires) and avoid borrowing any height
    # from roofs. Keep the measured peak height even for narrow hedges.
    support = ndimage.uniform_filter(valid.astype(np.float32), 3)
    score = np.where(valid & (support > 0.3), height * (0.65 + 0.35 * support), 0)
    peaks = (score > 0) & (score == ndimage.maximum_filter(score, 5))
    labels, _ = ndimage.label(peaks, structure=np.ones((3, 3)))
    y, x = np.nonzero(peaks)
    _, first = np.unique(labels[y, x], return_index=True)
    y, x = y[first], x[first]
    h = height[y, x]
    radius = np.clip(0.72 + h * 0.35, 1, 3.8) * (0.75 + 0.25 * support[y, x])
    return y, x, h, radius


class Gardens:
    def __init__(self, roads, rail_path):
        # House-sized footprints are a proxy for gardens. Use all roofs,
        # including sheds, and the terrain's street widths as exclusions.
        homes, centres, obstacles = [], [], []
        for _, height, flat in json.loads((tones.CACHE / "footprints.json").read_text())["buildings"]:
            xy = np.asarray(flat).reshape(-1, 2)
            roof = Polygon(xy)
            obstacles.append(roof)
            if 40 <= roof.area <= 500 and height <= 14:
                homes.append(roof)
                centres.append(xy.mean(axis=0))
        self.homes = STRtree(homes)
        obstacles.extend(LineString(line).buffer(half, quad_segs=2) for line, half in roads)
        if rail_path.exists():
            rail = json.loads(rail_path.read_text())
            nodes = np.asarray(rail["nodes"]).reshape(-1, 3)[:, :2]
            for flags, *indices in rail["ways"]:
                if not flags & rail["flags"]["tunnel"] and len(indices) > 1:
                    obstacles.append(LineString(nodes[indices]).buffer(2, quad_segs=2))
        self.obstacles = STRtree(obstacles)

        # Only request photos over homes, in the same survey order as the
        # roofs. STAC bounds can overlap, so sample with the TIFF transforms.
        self.photos = []
        bounds = []
        sites = STRtree(points(np.asarray(centres).reshape(-1, 2)))
        assigned = np.zeros(len(centres), dtype=bool)
        for name, level in tones.SURVEYS:
            for item in tones.survey_items(name)["items"]:
                extent = box(*item["bounds"])
                ids = sites.query(extent)
                if np.any(~assigned[ids]):
                    assigned[ids] = True
                    self.photos.append((name, item, level))
                    bounds.append(extent)
        self.bounds = STRtree(bounds)
        print(f"  {len(homes)} house-sized roofs, {len(bounds)} aerial sheets")

    @lru_cache(maxsize=24)
    def photo(self, i):
        rgb, transform = tones.sheet(*self.photos[i])
        return green_pixels(rgb), transform

    def greenery(self, tile, west, north, size):
        green = np.zeros((size, size), dtype=bool)
        mid = np.arange(size) + 0.5
        for i in sorted(self.bounds.query(tile), reverse=True):
            mask, (x0, y0, dx, dy) = self.photo(i)
            col = np.floor((west + mid - x0) / dx).astype(int)
            row = np.floor((north - mid - y0) / dy).astype(int)
            x = np.flatnonzero((col >= 0) & (col < mask.shape[1]))
            y = np.flatnonzero((row >= 0) & (row < mask.shape[0]))
            green[np.ix_(y, x)] = mask[np.ix_(row[y], col[x])]
        return green

    def samples(self, tx, ty, west, north, size):
        path = tones.CACHE / "chm1m" / f"{tx}_{ty}.npy"
        if not path.exists():
            return None
        tile = box(west, north - size, west + size, north)
        # Pad the footprint mask so houses across a seam still count.
        pad = 14
        bounds = tile.buffer(pad)
        homes = self.homes.query(bounds)
        if not len(homes):
            return None

        def paint(index, ids):
            return rasterize(
                index.geometries[ids], out_shape=(size + 2 * pad,) * 2,
                transform=from_origin(west - pad, north + pad, 1, 1), dtype=np.uint8,
            )

        near = ndimage.maximum_filter(paint(self.homes, homes), 2 * pad + 1)
        blocked = ndimage.maximum_filter(paint(self.obstacles, self.obstacles.query(bounds)), 3)
        allowed = (near > blocked)[pad:-pad, pad:-pad]
        return np.load(path).astype(np.float32) / 100, self.greenery(tile, west, north, size), allowed

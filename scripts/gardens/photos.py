"""LINZ's 2025 urban aerial photos at 0.3 m, with the 1 m lidar's heights on
the same pixels. Whole sheets are cached as JPEG in .cache/gardens/photos
(about 2 GB for the region). Fences and paths are read at 0.15 m, from
.cache/gardens/photos-fine (about 4 GB); the originals are 7.5 cm."""

import importlib.util
import json
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from scipy import ndimage

_spec = importlib.util.spec_from_file_location(
    "tones", Path(__file__).resolve().parents[1] / "buildings" / "build_roof_tones.py"
)
tones = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tones)

ROOT_DIR = tones.ROOT_DIR
CACHE = ROOT_DIR / ".cache" / "gardens"
HEIGHTS = tones.CACHE / "chm1m"

PIXEL = 0.3
FINE = 0.15
# Where each size is kept, the photo's overview it is, and the JPEG's quality.
LEVELS = {PIXEL: ("photos", 1, 92), FINE: ("photos-fine", 0, 88)}
# The rural survey is too coarse to tell a bed from a lawn.
SURVEYS = [name for name, _ in tones.SURVEYS if name.endswith("0.075m")]
# Darker than this share of the ground within so many metres is in shade.
DARK, AROUND = 0.7, 60
# Lidar tiles are the terrain's level 6, 1024 m a side.
TILE = 1024


@lru_cache(1)
def sheets():
    """Each sheet: survey, file and bounds in NZTM. First surveys win."""
    return [
        (name, item["tiff"], item["bounds"])
        for name in SURVEYS
        for item in tones.survey_items(name)["items"]
    ]


def cached(name, tiff, pixel=PIXEL):
    return CACHE / LEVELS[pixel][0] / name / f"{Path(tiff).stem}.jpg"


def sheet(name, tiff, pixel=PIXEL):
    """A sheet's colours, bands first, and its west and north edges."""
    cache = cached(name, tiff, pixel)
    if not cache.with_suffix(".txt").exists():
        _, level, quality = LEVELS[pixel]
        with rasterio.Env(**tones.ENV):
            with rasterio.open("/vsicurl/" + tiff, overview_level=level) as src:
                rgb = src.read(indexes=[1, 2, 3])
                west, north = src.transform.c, src.transform.f
                assert abs(src.transform.a - pixel) < 1e-6, tiff
        cache.parent.mkdir(parents=True, exist_ok=True)
        part = cache.with_suffix(f".{os.getpid()}")
        Image.fromarray(rgb.transpose(1, 2, 0)).save(
            part, format="JPEG", quality=quality, subsampling=0
        )
        part.rename(cache)
        cache.with_suffix(".txt").write_text(f"{west} {north}")
    return np.asarray(Image.open(cache)).transpose(2, 0, 1), *corner(name, tiff, pixel)


def corner(name, tiff, pixel=PIXEL):
    """West and north edges of a sheet that's been fetched."""
    path = cached(name, tiff, pixel).with_suffix(".txt")
    west, north = map(float, path.read_text().split())
    return west, north


def lidar(west, north, rows, columns, pixel=PIXEL):
    """Heights over the ground, m, at a block of pixels; 0 where there's none."""
    left, _, _, top = world()
    x = west + (np.arange(columns) + 0.5) * pixel - left
    y = top - north + (np.arange(rows) + 0.5) * pixel
    out = np.zeros((rows, columns), np.float32)
    for tx in range(int(x[0] // TILE), int(x[-1] // TILE) + 1):
        for ty in range(int(y[0] // TILE), int(y[-1] // TILE) + 1):
            path = HEIGHTS / f"{tx}_{ty}.npy"
            if not path.exists():
                continue
            i = np.flatnonzero(x // TILE == tx)
            j = np.flatnonzero(y // TILE == ty)
            at = np.meshgrid(y[j] - ty * TILE - 0.5, x[i] - tx * TILE - 0.5, indexing="ij")
            out[np.ix_(j, i)] = ndimage.map_coordinates(
                np.load(path).astype(np.float32) / 100, at, order=1, mode="nearest"
            )
    return out


@lru_cache(1)
def world():
    """The terrain root's bounds in NZTM."""
    data = json.loads((ROOT_DIR / "src/city/wellington/world.json").read_text())
    (east, north), half = data["origin"], data["rootSize"] / 2
    return east - half, north - half, east + half, north + half


def square(east, north, size, fetch=True, pixel=PIXEL):
    """Colours and heights over a square about a point, black off the photos.
    Without `fetch`, off the ones that have been fetched."""
    side = round(size / pixel)
    west, top = east - size / 2, north + size / 2
    return colours(west, top, side, pixel, fetch), lidar(west, top, side, side, pixel)


def shade(rgb, pixel):
    """Which pixels are in shade, next to how light it is around there: a hazy
    photo's shade is as light as a clear one's asphalt. The classifier can't
    tell what's under it."""
    light = np.tensordot(np.float32([0.3, 0.59, 0.11]), rgb, 1)
    around = ndimage.uniform_filter(light, round(AROUND / pixel), mode="nearest")
    return ndimage.uniform_filter(light, 3, mode="nearest") < DARK * around


def colours(west, top, side, pixel=PIXEL, fetch=True):
    """Colours over a square of pixels from its north west corner."""
    size = side * pixel
    out = np.zeros((3, side, side), np.uint8)
    for name, tiff, (w, s, e, n) in reversed(sheets()):
        if w >= west + size or e <= west or s >= top or n <= top - size:
            continue
        if not fetch and not cached(name, tiff, pixel).with_suffix(".txt").exists():
            continue
        rgb, x0, y0 = sheet(name, tiff, pixel)
        column, row = round((west - x0) / pixel), round((y0 - top) / pixel)
        rows = slice(max(row, 0), min(row + side, rgb.shape[1]))
        columns = slice(max(column, 0), min(column + side, rgb.shape[2]))
        if rows.stop <= rows.start or columns.stop <= columns.start:
            continue
        part = rgb[:, rows, columns]
        to = out[
            :, rows.start - row : rows.stop - row, columns.start - column : columns.stop - column
        ]
        np.copyto(to, part, where=part.any(axis=0))
    return out

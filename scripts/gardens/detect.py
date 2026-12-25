"""
Reads what's planted and what's paved round every building and in every public garden off
LINZ's 2025 aerial photos, for build_gardens.py and drives.py.

One PNG a photo sheet goes to .cache/gardens/ground, 0.3 m a pixel: how likely
it's planting in the high four bits and hard ground in the low four, 0 to 15.
Sheets already read are skipped, so it can be stopped and started. About half
an hour for the region the first time, most of it fetching photos.

With --fine, 0.15 m a pixel to .cache/gardens/ground-fine, for what's narrower
than a bed: paths, kerbsides and the edges of drives.

  .venv-terrain/bin/python scripts/gardens/detect.py [--fine] [--near E,N,METRES]
"""

import argparse
import csv
import json
import os
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed
from functools import lru_cache
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
sys.path.insert(0, str(Path(__file__).resolve().parent))

import numpy as np
import photos
import shapely as g
from classify import HARD, PLANT, features, fit, lessons
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin

OUT = {photos.PIXEL: photos.CACHE / "ground", photos.FINE: photos.CACHE / "ground-fine"}
# The New Zealand extract the street crossings come from.
OSM = photos.ROOT_DIR / ".cache" / "traffic" / "new-zealand.osm.pbf"
REGION = 174.6, -41.45, 175.35, -40.95
# As far as a section reaches from its house, near enough, m.
YARD = 32
# Sheds and sleepouts don't make a section, m².
HOME = 45
# Bigger parks are bush or farmland, m².
PARK = 300_000
# And a bigger garden has lawns and bush of its own, m².
GARDEN = 20_000
# At a time, for reading points back, m.
SQUARE = 600
WORKERS = 4
# Rows of a photo worked on at a time, and the most the features need round them.
STRIP, REACH = 400, 24


@lru_cache
def buildings(least=HOME):
    data = json.loads((photos.tones.CACHE / "footprints.json").read_bytes())["buildings"]
    shapes = np.array([g.Polygon(np.reshape(ring, (-1, 2))) for _, _, ring in data])
    return shapes[g.area(shapes) > least]


def mapped(name, tags):
    """Shapes with these tags in OpenStreetMap."""
    path = photos.CACHE / f"{name}.csv"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        west, south, east, north = REGION
        subprocess.run(
            ["ogr2ogr", "-f", "CSV", "-lco", "GEOMETRY=AS_WKT", "-t_srs", "EPSG:2193", "-spat"]
            + [str(v) for v in (west, south, east, north)]
            + ["-where", tags, str(path), str(OSM), "multipolygons"],
            check=True,
        )
    csv.field_size_limit(10**9)
    with path.open() as rows:
        return np.array([g.make_valid(g.from_wkt(row["WKT"])) for row in csv.DictReader(rows)])


@lru_cache(1)
def public():
    """Parks, gardens, flowerbeds and allotments."""
    shapes = mapped(
        "public",
        "leisure IN ('garden','park') OR landuse IN ('allotments','plant_nursery') "
        "OR other_tags LIKE '%\"flowerbed\"%'",
    )
    return shapes[g.area(shapes) < PARK]


def gardens():
    """Gardens and flowerbeds alone, but for the ones as big as a park."""
    shapes = mapped("beds", "leisure = 'garden' OR other_tags LIKE '%\"flowerbed\"%'")
    return shapes[g.area(shapes) < GARDEN]


def play():
    """Playgrounds, courts, pitches and pools, whose gear can pass for planting."""
    return mapped("play", "leisure IN ('playground','pitch','track','swimming_pool')")


@lru_cache(1)
def places():
    shapes = np.concatenate([g.buffer(buildings(), YARD, quad_segs=2), g.buffer(public(), 2)])
    return shapes, g.STRtree(shapes)


def window(west, north, side, pixel=photos.PIXEL):
    """What's been read of a square of ground, a pixel at a time: how likely
    planting and how likely hard, 0 to 1."""
    out = np.zeros((side, side), np.uint8)
    reach = side * pixel
    for name, tiff, (w, s, e, n) in photos.sheets():
        if w >= west + reach or e <= west or s >= north or n <= north - reach:
            continue
        path = OUT[pixel] / name / f"{Path(tiff).stem}.png"
        if not path.exists():
            continue
        x0, y0 = photos.corner(name, tiff, pixel)
        column, row = round((west - x0) / pixel), round((y0 - north) / pixel)
        ground = np.asarray(Image.open(path))
        rows = slice(max(row, 0), min(row + side, ground.shape[0]))
        columns = slice(max(column, 0), min(column + side, ground.shape[1]))
        if rows.stop <= rows.start or columns.stop <= columns.start:
            continue
        to = out[rows.start - row : rows.stop - row, columns.start - column : columns.stop - column]
        np.copyto(to, ground[rows, columns], where=to == 0)
    return (out >> 4) / np.float32(15), (out & 15) / np.float32(15)


def at(points):
    """How likely planting and how likely hard ground is at points in NZTM."""
    flat = points.reshape(-1, 2)
    out = np.zeros((2, len(flat)), np.float32)
    cells = np.floor(flat / SQUARE).astype(int)
    order = np.lexsort(cells.T)
    breaks = np.flatnonzero(np.diff(cells[order], axis=0).any(axis=1)) + 1
    for ids in np.split(order, breaks):
        west, south = cells[ids[0]] * SQUARE
        read = window(west, south + SQUARE, round(SQUARE / photos.PIXEL))
        column, row = ((flat[ids] - [west, south + SQUARE]) * [1, -1] / photos.PIXEL).astype(int).T
        out[:, ids] = [part[row, column] for part in read]
    return out.reshape(2, *points.shape[:-1])


def read(name, tiff, near, pixel, model):
    """Reads the ground within some shapes on one sheet."""
    out = OUT[pixel] / name / f"{Path(tiff).stem}.png"
    if out.exists():
        return
    rgb, west, north = photos.sheet(name, tiff, pixel)
    _, rows, columns = rgb.shape
    at = rasterize(
        near, (rows, columns), transform=from_origin(west, north, pixel, pixel)
    ).astype(bool)
    at &= rgb.any(axis=0)
    ground = np.zeros((rows, columns), np.uint8)
    # A strip at a time, or it's a gigabyte a sheet. The features look this far
    # past the pixel they're for.
    for top in range(0, rows, STRIP):
        here = slice(top, min(top + STRIP, rows))
        first, last = max(top - REACH, 0), min(top + STRIP + REACH, rows)
        inside = np.zeros((last - first, columns), bool)
        inside[here.start - first : here.stop - first] = at[here]
        if not inside.any():
            continue
        height = photos.lidar(west, north - first * pixel, last - first, columns, pixel)
        p = model(features(rgb[:, first:last], height, inside))
        levels = np.rint(p * 15).astype(np.uint8)
        ground[here][at[here]] = levels[:, PLANT] << 4 | levels[:, HARD]
    out.parent.mkdir(parents=True, exist_ok=True)
    part = out.with_suffix(".part")
    Image.fromarray(ground).save(part, format="PNG")
    part.rename(out)


_model = None


def start(model):
    global _model
    _model = model


def work(job):
    return read(*job, _model)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--near", help="east,north,metres: only sheets within this of a point")
    parser.add_argument("--fine", action="store_true", help="0.15 m a pixel, not 0.3")
    options = parser.parse_args()
    pixel = photos.FINE if options.fine else photos.PIXEL
    shapes, tree = places()
    jobs = [(name, tiff, box) for name, tiff, box in photos.sheets() if len(tree.query(g.box(*box)))]
    if options.near:
        east, north, reach = map(float, options.near.split(","))
        jobs = [j for j in jobs if g.box(*j[2]).distance(g.Point(east, north)) < reach]
    jobs = [
        (name, tiff, shapes[tree.query(g.box(*box))], pixel)
        for name, tiff, box in jobs
        if not (OUT[pixel] / name / f"{Path(tiff).stem}.png").exists()
    ]
    print(len(jobs), "sheets to read", flush=True)
    if not jobs:
        return
    known = lessons(pixel)
    model = fit(known.values())
    failed = 0
    with ProcessPoolExecutor(WORKERS, initializer=start, initargs=(model,)) as pool:
        waiting = {pool.submit(work, job): job for job in jobs}
        for done, future in enumerate(as_completed(waiting), 1):
            try:
                future.result()
            except Exception as error:
                failed += 1
                print("couldn't read", *waiting[future][:2], error, flush=True)
            if done % 50 == 0:
                print(done, "of", len(jobs), flush=True)
    if failed:
        sys.exit(f"{failed} sheets unread: run it again")


if __name__ == "__main__":
    main()

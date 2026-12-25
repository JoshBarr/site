"""
Finds each section's driveway in the aerial photos: the strip of paving that
runs in from the street, straight or at a slant, to the garage or up the side
of the house. detect.py says what's paved.

Writes .cache/gardens/drives.npz for the street bakes: a line a drive, from
the drawn kerb inwards, m east and north of the scene's origin, half its width
and how light it is. A drive under trees or in deep shade isn't seen.

  .venv-terrain/bin/python scripts/gardens/drives.py [--near E,N,METRES]
"""

import argparse
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "traffic" / "wellington")]

import lots
import numpy as np
import photos
import regional
import shapely as g
from detect import buildings, window
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
from model import CACHE as SURVEY
from scipy.spatial import cKDTree

OUT = photos.CACHE / "drives.npz"
ORIGIN = np.array([1748000, 5428000])
WORKERS = 4
PIXEL = photos.FINE
TILE = 512
MARGIN = 45
# The verge and footpath between a kerb and the sections, at most, m.
VERGE = 9
# Along the street and into the section between samples, m.
STEP = 0.6
# How far in to look, m.
DEPTH = 33.6
# To either side of straight in.
SLANTS = np.radians([-24, -12, 0, 12, 24])
# A wheel track either side of the middle, m: what must be paved.
TRACK = 2.1
PAVED = 0.55
# This much of a drive's in the open, and seen to be.
SEEN = 0.5
# Shorter isn't a car's length, m.
SHORTEST = 5
NARROWEST, WIDEST = 1.25, 2.4
GARAGE = 14, 60
# How light old asphalt and clean concrete are in the photos, and as drawn.
PHOTO = 0.13, 0.5
DRAWN = 0.1, 0.205


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True).clip(1e-9)


def kerbside():
    """Points a metre or less apart along every drawn kerb, in NZTM."""
    lines = []
    for mesh in (np.load(SURVEY / "surface.npz"), regional.streets()[0]):
        ends = mesh["xyz"][mesh["a"], :2], mesh["xyz"][mesh["b"], :2]
        lines.append(g.segmentize(g.linestrings(np.stack(ends, axis=1)), 1))
    return g.get_coordinates(np.concatenate(lines)) + ORIGIN


def fronts(shapes, kerb, points):
    """Points along each section's street edge, the kerb across from each, and
    which section it is."""
    xy, owner = g.get_coordinates(
        g.segmentize(g.get_exterior_ring(shapes), STEP), return_index=True
    )
    distance, near = kerb.query(xy, distance_upper_bound=VERGE)
    at = np.isfinite(distance)
    return xy[at], points[near[at]], owner[at]


def look(job):
    west, south, shapes, houses, points = job
    side = round((TILE + 2 * MARGIN) / PIXEL)
    left, top = west - MARGIN, south + TILE + MARGIN
    hard = window(left, top, side, PIXEL)[1]
    if not hard.any():
        return np.zeros((0, 8))
    size = round(TRACK / PIXEL)
    paved = ndimage.uniform_filter(hard, size)
    rgb = photos.colours(left, top, side, PIXEL, fetch=False)
    # Shade and dark cars: it could be paved, but that's not been seen.
    dark = ndimage.uniform_filter(photos.shade(rgb, PIXEL).astype(np.float32), size)
    transform = from_origin(left, top, PIXEL, PIXEL)

    def drawn(items, first=1):
        marks = ((s, i) for i, s in enumerate(items, first))
        return rasterize(marks, (side, side), transform=transform, dtype="int32") if len(items) else 0

    section = drawn(shapes)
    built = drawn(houses) * np.ones((side, side), np.int32)
    area = np.r_[0, g.area(houses)]
    garage = (area > GARAGE[0]) & (area < GARAGE[1])

    def pixel(xy):
        column = ((xy[..., 0] - left) / PIXEL).astype(int).clip(0, side - 1)
        row = ((top - xy[..., 1]) / PIXEL).astype(int).clip(0, side - 1)
        return row, column

    kerb = cKDTree(points)
    p, q, owner = fronts(shapes, kerb, points)
    if not len(p):
        return np.zeros((0, 8))
    # Straight in is away from the kerb. On the kerb itself it's towards the
    # middle of the section.
    gap = np.linalg.norm(p - q, axis=1)
    middle = g.get_coordinates(g.centroid(shapes))[owner]
    inward = np.where((gap > 0.5)[:, None], unit(p - q), unit(middle - p))
    across = np.linspace(0.15, 1, 6)[:, None, None]
    crossing = paved[pixel(q + (p - q) * across)].mean(axis=0)
    keep = (crossing > PAVED) | (gap < 1)
    p, q, owner, inward = p[keep], q[keep], owner[keep], inward[keep]
    if not len(p):
        return np.zeros((0, 8))
    reach = np.arange(STEP, DEPTH, STEP)[:, None, None]
    best = {}
    for slant in SLANTS:
        turn = np.array([[np.cos(slant), np.sin(slant)], [-np.sin(slant), np.cos(slant)]])
        v = inward @ turn
        at = pixel(p + v * reach)
        solid = paved[at] > PAVED
        sure = solid & (dark[at] < 0.5)
        solid |= dark[at] > 0.8
        hit = built[at]
        # Stop at a wall, at the boundary, or where the paving gives out for
        # more than a manhole or a shadow's width.
        thin = ~solid
        gone = thin[:-2] & thin[1:-1] & thin[2:]
        stop = np.concatenate([gone, np.ones((2, *gone.shape[1:]), bool)])
        stop |= (hit > 0) | (section[at] != owner + 1)
        run = stop.argmax(axis=0)
        ends = np.take_along_axis(hit, run[None], axis=0)[0]
        length = run * STEP
        walk = np.arange(len(reach))[:, None] < run
        share = (solid & walk).sum(axis=0) / np.maximum(run, 1)
        seen = (sure & walk).sum(axis=0) / np.maximum(run, 1)
        # Grass or planting beside it marks a drive out from a paved yard.
        beside = np.zeros(len(p), np.float32)
        for lane in (-3.2, 3.2):
            lie = paved[pixel(p + v[:, ::-1] * [lane, -lane] + v * reach)]
            beside = np.maximum(beside, ((1 - lie) * walk).sum(axis=0) / np.maximum(run, 1))
        score = (
            np.minimum(length, 20) + 6 * garage[ends] + 2 * (ends > 0) + 6 * beside
            - 4 * abs(slant) + 8 * (share - 0.8) + 8 * (seen - 0.8)
        )
        score[(length < SHORTEST) | (share < 0.8) | (seen < SEEN)] = -1
        order = np.lexsort((-score, owner))
        for i in order[np.r_[True, owner[order][1:] != owner[order][:-1]]]:
            if score[i] > best.get(owner[i], (0,))[0]:
                best[owner[i]] = score[i], p[i], q[i], v[i], length[i], garage[ends[i]], owner[i]
    light = np.tensordot(np.float32([0.3, 0.59, 0.11]), (rgb / np.float32(255)) ** 2.2, 1)
    rows = []
    for score, p, q, v, length, housed, k in best.values():
        # How far it's paved to either side, averaged along it.
        along = np.arange(1, length, 0.3)[:, None, None]
        lanes = np.arange(-3, 3.01, PIXEL)
        side_on = np.array([v[1], -v[0]])
        at = pixel(p + v * along + side_on * lanes[None, :, None])
        # A neighbour's, alongside, is theirs.
        own = (section[at] == k + 1) | (section[at] == 0)
        profile = (hard[at] * own).mean(axis=0)
        middle = len(lanes) // 2
        soft = np.flatnonzero(profile < PAVED)
        low = max(soft[soft < middle], default=-1) + 1
        high = min(soft[soft > middle], default=len(lanes)) - 1
        half = np.clip((lanes[high] - lanes[low]) / 2 + 0.15, NARROWEST, WIDEST)
        shift = side_on * np.clip((lanes[high] + lanes[low]) / 2, -0.9, 0.9)
        end = p + v * (length + (0.4 if housed else 0))
        # Look past the shade on it and the cars.
        tone = np.interp(np.percentile(light[at][:, low : high + 1], 65), PHOTO, DRAWN)
        rows.append([*(q + shift), *(p + shift), *(end + shift), half, tone])
    return np.array(rows).reshape(-1, 8)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--near", help="east,north,metres: only sections near a point, not saved")
    options = parser.parse_args()
    shapes, houses = lots.lots(), buildings(0)
    # Sections with a home on them, and strips that only carry a shared drive.
    lived = lots.lived(shapes, houses)
    strip = ~lived & (g.area(shapes) / g.length(shapes) < 2.6)
    shapes = shapes[lived | strip]
    centre = g.get_coordinates(g.centroid(shapes))
    if options.near:
        east, north, metres = map(float, options.near.split(","))
        near = np.linalg.norm(centre - [east, north], axis=1) < metres
        shapes, centre = shapes[near], centre[near]
    points = kerbside()
    tree, built = cKDTree(points), g.STRtree(houses)
    cells = np.floor(centre / TILE).astype(int)
    jobs = []
    for x, y in np.unique(cells, axis=0):
        box = g.box(x * TILE, y * TILE, (x + 1) * TILE, (y + 1) * TILE).buffer(MARGIN + 20)
        close = tree.query_ball_point([(x + 0.5) * TILE, (y + 0.5) * TILE], TILE)
        if not close:
            continue
        mine = shapes[(cells == [x, y]).all(axis=1)]
        jobs.append((x * TILE, y * TILE, mine, houses[built.query(box)], points[close]))
    print(len(shapes), "sections in", len(jobs), "tiles", flush=True)
    with ProcessPoolExecutor(WORKERS) as pool:
        found = np.concatenate(list(pool.map(look, jobs)))
    lines = found[:, :6].reshape(-1, 3, 2) - ORIGIN
    print(len(found), "drives, half widths", np.percentile(found[:, 6], [10, 50, 90]))
    where = OUT.with_name("drives-near.npz") if options.near else OUT
    np.savez(where, lines=lines, half=found[:, 6], tone=found[:, 7])


if __name__ == "__main__":
    main()

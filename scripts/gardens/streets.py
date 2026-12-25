"""
Measures the streets the council's survey leaves out, in the aerial photos: how
wide each is, kerb to kerb, and where the footpath runs on both sides.

A street's cut into lengths, and each is averaged along itself, so cars,
drives and paint drop out and what runs all the way along is left: asphalt, the
pale line of a kerb, a verge, a footpath.

Writes scripts/traffic/street-widths.json, metres by OpenStreetMap way, for
build_streets.mjs, and .cache/gardens/kerbside.npz for the Wellington street
bake: for each length and side, its middle, m east and north of the scene's
origin, which way is out from the street, and how far out the kerb and the
footpath's two edges are (nan for none).

  .venv-terrain/bin/python scripts/gardens/streets.py [--near E,N,METRES]
"""

import argparse
import json
import os
import sys
import warnings
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "traffic" / "wellington")]

import numpy as np
import photos
import shapely as g
import shrubs
from detect import window
from drives import ORIGIN, unit
from model import CACHE as SURVEY
from scipy import ndimage

OUT = photos.CACHE / "kerbside.npz"
WIDTHS = photos.ROOT_DIR / "scripts" / "traffic" / "street-widths.json"
WORKERS = 4
PIXEL = photos.FINE
TILE = 512
MARGIN = 64
# A length of street, and how far out from its middle to look, m.
LENGTH, REACH = 36, 17
# A street's half width is over this, m, and under this.
NARROWEST, WIDEST = 2.2, 9
# Softer than this isn't paved. For this far, m, it's a verge.
HARD, VERGE = 0.5, 0.4
# A kerb's this much lighter than asphalt, and so's a concrete path past it.
PALE = 1.05
# Footpaths, m, and as far as one is from the kerb.
PATH, SET_BACK = (0.8, 3.2), 5.5
# Lidar over this, m, is a tree over the street, a car or a house.
OVER = 1.2


def lengths():
    """Each stretch of street about LENGTH long, off the council's survey:
    points a metre apart along it, which way is out to its left, its drawn
    half width and its way."""
    seal = g.from_wkb((SURVEY / "seal.wkb").read_bytes())
    g.prepare(seal)
    for data in shrubs.streets():
        for road in data["roads"]:
            if road.get("deck") or road.get("bridge") or road.get("ramp"):
                continue
            rows = np.array(road["rows"], float).reshape(-1, 9) / 10
            middle, across = rows[:, :2] * [1, -1], rows[:, 2:4] * [1, -1]
            along = np.r_[0, np.linalg.norm(np.diff(middle, axis=0), axis=1).cumsum()]
            if along[-1] < 12:
                continue
            t = np.arange(0.5, along[-1])
            xy = np.stack([np.interp(t, along, middle[:, k]) for k in (0, 1)], axis=1)
            out = np.stack([np.interp(t, along, across[:, k]) for k in (0, 1)], axis=1)
            if g.contains_xy(seal, *xy.T).mean() > 0.5:
                continue
            for part in np.array_split(np.arange(len(t)), max(1, round(len(t) / LENGTH))):
                half = np.median(np.linalg.norm(out[part], axis=1))
                yield xy[part] + ORIGIN, unit(out[part]), half, road["id"]


def side(hard, light, middle):
    """Where the kerb and footpath are, from the middle of the street out."""
    soft = hard < HARD
    run = round(VERGE / PIXEL)
    first = round(NARROWEST / PIXEL)
    # Where it's soft for the width of a verge.
    lasting = ndimage.minimum_filter1d(soft.astype(int), run, origin=-(run // 2)) > 0
    lasting[:first] = False
    ends = lasting.argmax() if lasting.any() else len(soft)
    # Or the pale line of a kerb, with something other than asphalt past it.
    step = lambda m: round(m / PIXEL)
    kerb = ends
    for i in range(first, min(ends, len(soft) - step(1.3))):
        peak = light[i] >= light[max(i - 2, 0) : i + 3].max() and light[i] > PALE * middle
        past = light[i + step(0.3) : i + step(1.3)].mean()
        if peak and (past > PALE * middle or lasting[i : i + step(0.75)].any()):
            kerb = i
            break
    if kerb * PIXEL > WIDEST:
        return np.nan, np.nan, np.nan
    out = np.nan, np.nan
    i = kerb + step(0.3)
    if ends - kerb <= step(0.75):
        # Past the verge.
        i = ends
        while i < len(soft) and soft[i]:
            i += 1
        if (i - kerb) * PIXEL > SET_BACK:
            i = len(soft)
    j = i
    while j < len(soft) and not soft[j]:
        j += 1
    wide = (j - i) * PIXEL
    if i < len(soft) and wide > PATH[0]:
        # Paved right on into the sections: the first of it's the footpath.
        out = i * PIXEL, min(j * PIXEL, i * PIXEL + (1.5 if wide > PATH[1] else PATH[1]))
    return kerb * PIXEL, *out


def look(job):
    west, south, stretches = job
    left, top = west - MARGIN, south + TILE + MARGIN
    size = round((TILE + 2 * MARGIN) / PIXEL)
    hard = window(left, top, size, PIXEL)[1]
    if not hard.any():
        return []
    rgb = photos.colours(left, top, size, PIXEL, fetch=False)
    light = np.tensordot(np.float32([0.3, 0.59, 0.11]), rgb, 1)
    hidden = photos.shade(rgb, PIXEL) | ~rgb.any(axis=0)
    hidden |= photos.lidar(left, top, size, size, PIXEL) > OVER
    hard, light = np.where(hidden, np.nan, hard), np.where(hidden, np.nan, light)
    offsets = np.arange(-REACH, REACH + 0.01, PIXEL)
    zero = len(offsets) // 2
    found = []
    for xy, out, half, way in stretches:
        at = xy[:, None] + out[:, None] * offsets[None, :, None]
        row = ((top - at[..., 1]) / PIXEL).astype(int).clip(0, size - 1)
        column = ((at[..., 0] - left) / PIXEL).astype(int).clip(0, size - 1)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            paved = np.nanmedian(hard[row, column], axis=0)
            pale = np.nanmedian(light[row, column], axis=0)
        # Seen too little of: say nothing's there, not that it's soft.
        seen = np.isfinite(hard[row, column]).mean(axis=0) > 0.2
        if seen[abs(offsets) < 6].mean() < 0.8:
            continue
        paved, pale = (np.interp(offsets, offsets[seen], a[seen]) for a in (paved, pale))
        middle = np.median(pale[abs(offsets) < 2])
        if paved[abs(offsets) < 2].mean() < 0.7:
            continue
        sides = side(paved[: zero + 1][::-1], pale[: zero + 1][::-1], middle), side(
            paved[zero:], pale[zero:], middle
        )
        centre = len(xy) // 2
        found.append((*(xy[centre] - ORIGIN), *out[centre], half, way, *sides[0], *sides[1], len(xy)))
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--near", help="east,north,metres: only streets near a point, not saved")
    options = parser.parse_args()
    jobs = defaultdict(list)
    for stretch in lengths():
        x, y = np.floor(stretch[0].mean(axis=0) / TILE).astype(int)
        jobs[x, y].append(stretch)
    jobs = [(x * TILE, y * TILE, part) for (x, y), part in sorted(jobs.items())]
    if options.near:
        east, north, metres = map(float, options.near.split(","))
        jobs = [
            j for j in jobs
            if max(abs(j[0] + TILE / 2 - east), abs(j[1] + TILE / 2 - north)) < metres + TILE / 2
        ]
    print(sum(len(j[2]) for j in jobs), "lengths of street in", len(jobs), "tiles", flush=True)
    with ProcessPoolExecutor(min(WORKERS, len(jobs))) as pool:
        found = np.array([row for part in pool.map(look, jobs) for row in part])
    xy, out, half, way = found[:, :2], found[:, 2:4], found[:, 4], found[:, 5]
    left, right, long = found[:, 6:9], found[:, 9:12], found[:, 12]
    widths = {}
    for k in np.unique(way):
        mine = way == k
        # Both kerbs of a length, or one either side of the middle.
        across = left[mine, 0] + right[mine, 0]
        across = np.where(np.isnan(across), 2 * np.fmin(left[mine, 0], right[mine, 0]), across)
        known = np.isfinite(across)
        if long[mine][known].sum() >= 30:
            order = np.argsort(across[known])
            weight = long[mine][known][order].cumsum()
            middle = across[known][order][np.searchsorted(weight, weight[-1] / 2)]
            widths[int(k)] = round(float(middle), 1)
    drawn = {int(k): 2 * float(np.median(half[way == k])) for k in np.unique(way)}
    change = np.array([widths[k] - drawn[k] for k in widths])
    paths = np.isfinite(np.r_[left[:, 1], right[:, 1]])
    print(
        len(widths), "of", len(drawn), "streets measured; wider than drawn by",
        np.percentile(change, [10, 25, 50, 75, 90]).round(1), "m;",
        f"{paths.mean():.0%} of sides have a footpath",
    )
    if options.near:
        for k in widths:
            print(k, "drawn", round(drawn[k], 1), "measured", widths[k])
    else:
        WIDTHS.write_text(json.dumps(widths, indent=2) + "\n")
    where = OUT.with_name("kerbside-near.npz") if options.near else OUT
    np.savez(
        where,
        xy=np.r_[xy, xy],
        out=np.r_[-out, out],
        way=np.r_[way, way].astype(np.int64),
        half=np.r_[half, half],
        edges=np.r_[left, right],
    )


if __name__ == "__main__":
    main()

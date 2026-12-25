"""
Finds the fences between sections in the aerial photos. A fence is a thin
straight edge along a boundary, often with its shadow beside it, and the
lidar catches the taller ones here and there along the top.

Each boundary is straightened out, 0.15 m a pixel across it, and the line
that best follows one edge from end to end is taken for the fence, so it
stands where the photo has it rather than where the survey draws the boundary.
Under trees and in shade there's nothing to see: there it carries on from what
can be seen, and a home's side and back are taken as fenced.

Writes .cache/gardens/fences.npz: `ends` n x 2 x 2, m east and north, how
`tall`, m, and `front`, for those along a street, which are only ever ones
that were seen.

  .venv-terrain/bin/python scripts/gardens/fences.py [--near E,N,METRES]
"""

import argparse
import os
import sys
import time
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
from detect import buildings
from model import CACHE as SURVEY
from scipy import ndimage
from scipy.spatial import cKDTree

OUT = photos.CACHE / "fences.npz"
ORIGIN = np.array([1748000, 5428000])
WORKERS = 4
TILE = 512
MARGIN = 60
PIXEL = photos.FINE
# Between samples along a boundary, and how far to either side to look, m.
STEP, WIDE = 0.3, 1.65
# The fence may be this far off the boundary at each end, m.
OFF = np.arange(-1.05, 1.06, 0.3)
# An edge is judged over this much of the boundary, m.
ALONG = 3
# How much lighter one side of an edge is than the other, as a ratio's log,
# weighed by how steadily it runs: this and up is an edge.
EDGE = 0.042
# Along a street a lawn meets a footpath, an edge too. There it must be a thin
# line, lighter or darker than 0.45 m to both sides, by this much.
LINE = 0.05
# The lidar's a fence between these heights, m, standing this much clear of
# the ground a stride to both sides.
LOW, TALL, CLEAR = 0.5, 2.4, 0.35
# Boundaries shorter than this are survey pegs, longer ones farms', m.
SHORTEST, LONGEST = 3, 120
# A town section, m²: its side and back are fenced unless they're seen not to be.
TOWN = 1500
# As far as a front boundary is from the kerb, m.
STREET = 12
# Gaps shorter than this are a tree's shadow or a post, and a shorter fence
# than this is something else, m.
GAP, RUN = 3.3, 2.7
# Heights when the lidar has nothing to say, m, and the ones it's believed for.
SIDE, FRONT = 1.8, 1.1
HEIGHTS = 0.8, 2.0


def straight(shapes):
    """The sections' boundaries, each once, corner to corner."""
    lines = g.union_all(g.set_precision(g.get_exterior_ring(shapes), 0.05))
    parts = g.simplify(g.get_parts(g.line_merge(lines)), 0.25)
    xy, owner = g.get_coordinates(parts, return_index=True)
    i = np.flatnonzero(owner[1:] == owner[:-1])
    return np.stack([xy[i], xy[i + 1]], axis=1)


def smooth(a, size):
    return ndimage.uniform_filter1d(a, size, axis=0, mode="nearest")


def follow(light, height, front):
    """The offsets at both ends of the edge that runs best along a strip, and
    how sure it is there at each step. Rows run along, columns across."""
    across = np.arange(light.shape[1]) * PIXEL - WIDE
    # Lighter to one side than the other, over three pixels.
    slope = np.zeros_like(light)
    if front:
        slope[:, 3:-3] = light[:, 3:-3] - (light[:, 6:] + light[:, :-6]) / 2
        # Lighter or darker than both, not halfway up a step between them.
        step = np.abs(light[:, 6:] - light[:, :-6]) / 2
        slope[:, 3:-3] = np.sign(slope[:, 3:-3]) * np.maximum(np.abs(slope[:, 3:-3]) - step, 0)
    else:
        slope[:, 1:-1] = light[:, 2:] - light[:, :-2]
    size = round(ALONG / STEP)
    level = smooth(slope, size)
    noise = np.sqrt(smooth(slope**2, size)) + 1e-3
    edge = np.abs(level) * np.minimum(np.abs(level) / noise * 1.6, 1)
    stride = round(1.2 / PIXEL)
    low = np.full_like(height, np.inf)
    low[:, stride:-stride] = np.maximum(height[:, : -2 * stride], height[:, 2 * stride :])
    post = (height > LOW) & (height < TALL) & (height - low > CLEAR)
    beads = smooth(post.astype(np.float32), size)
    sure = edge / (LINE if front else EDGE) + 1.2 * beads
    t = np.linspace(0, 1, len(light))[:, None]
    rows = np.arange(len(light))[:, None]
    starts, ends = (a.ravel() for a in np.meshgrid(OFF, OFF, indexing="ij"))
    # A boundary's surveyed: the fence can lean across it, but not by much.
    near = abs(starts - ends) <= 0.65
    starts, ends = starts[near], ends[near]
    at = starts + (ends - starts) * t
    column = np.rint((at - across[0]) / PIXEL).astype(int)
    held = np.minimum(sure[rows, column], 2)
    score = held.mean(axis=0) - 0.1 * (abs(starts) + abs(ends)) / 2
    best = score.argmax()
    return starts[best], ends[best], sure[rows[:, 0], column[:, best]], column[:, best]


def stretches(on):
    """Start and end of each run of trues."""
    change = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0]))
    return change.reshape(-1, 2)


def look(job):
    west, south, shapes, homes, houses, street = job
    left, top = west - MARGIN, south + TILE + MARGIN
    side = round((TILE + 2 * MARGIN) / PIXEL)
    none = np.zeros((0, 6))
    if not len(shapes):
        return none
    lines = straight(shapes)
    middle = lines.mean(axis=1)
    length = np.linalg.norm(lines[:, 1] - lines[:, 0], axis=1)
    mine = ((middle >= [west, south]) & (middle < [west + TILE, south + TILE])).all(axis=1)
    lines = lines[mine & (length > SHORTEST) & (length < LONGEST)]
    if not len(lines):
        return none
    rgb = photos.colours(left, top, side, PIXEL, fetch=False).astype(np.float32)
    if not rgb.any():
        return none
    light = np.log(0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2] + 12)
    blank = ~rgb.any(axis=0)
    half = round(side / 2)
    height = photos.lidar(left, top, half, half)
    length = np.linalg.norm(lines[:, 1] - lines[:, 0], axis=1)
    along = (lines[:, 1] - lines[:, 0]) / length[:, None]
    out = np.c_[-along[:, 1], along[:, 0]]
    # Which sections are to either side: a street has none.
    tree = g.STRtree(shapes)
    beside = np.full((2, len(lines)), -1)
    middle = lines.mean(axis=1)
    for k, way in enumerate((1.2, -1.2)):
        i, j = tree.query(g.points(middle + out * way), predicate="intersects")
        beside[k, i] = j
    lived = np.r_[homes, False][beside]
    town = (lived & (np.r_[g.area(shapes), np.inf][beside] < TOWN)).any(axis=0)
    front = (beside < 0).any(axis=0) & (street.query(middle)[0] < STREET)
    walls = g.STRtree(houses)
    across = np.arange(-WIDE, WIDE + 0.01, PIXEL)
    found = []
    for k in np.flatnonzero(lived.any(axis=0)):
        t = np.arange(STEP / 2, length[k], STEP)
        place = lines[k, 0] + along[k] * t[:, None, None] + out[k] * across[None, :, None]
        column = ((place[..., 0] - left) / PIXEL).astype(int).clip(0, side - 1)
        row = ((top - place[..., 1]) / PIXEL).astype(int).clip(0, side - 1)
        if blank[row, column].mean() > 0.2:
            continue
        tops = height[(row // 2).clip(0, half - 1), (column // 2).clip(0, half - 1)]
        start, end, sure, at = follow(light[row, column], tops, front[k])
        rows = np.arange(len(t))
        # Crowns and dense shade over the line hide whatever's there.
        over = ndimage.uniform_filter1d(tops, 5, axis=1)[rows, at]
        shade = ndimage.uniform_filter1d(light[row, column], 7, axis=1)[rows, at]
        hidden = (over > TALL) | (shade < 3.75)
        seen = (sure > 1) & ~(over > TALL + 1)
        clear = ~hidden
        share = seen[clear].mean() if clear.sum() * STEP > 2 else np.nan
        fenced = seen.copy()
        if town[k] and not front[k]:
            if np.isnan(share) or share > 0.35:
                fenced |= hidden
            # Where it's faint, but there for most of the way.
            if share > 0.6:
                fenced |= sure > 0.6
        elif share > 0.5:
            fenced |= hidden
        for a, b in stretches(~fenced):
            if (b - a) * STEP < GAP and (a > 0 or b < len(t)):
                fenced[a:b] = True
        p = lines[k, 0] + out[k] * start
        q = lines[k, 1] + out[k] * end
        for a, b in stretches(fenced):
            if (b - a) * STEP < min(RUN, 0.8 * length[k]):
                continue
            # How tall: what the lidar caught standing along it.
            near = tops[a:b, max(at[a] - 3, 0) : at[a] + 4].max(axis=1)
            near = near[(near > 0.6) & (near < 2.3)]
            usual = FRONT if front[k] else SIDE
            tall = np.percentile(near, 85) + 0.15 if len(near) * STEP > 2.5 else usual
            tall = np.clip(0.5 * (tall + usual), *HEIGHTS)
            u, v = a / len(t), b / len(t)
            found.append([*(p + (q - p) * u), *(p + (q - p) * v), tall, front[k]])
    if not found:
        return none
    found = np.array(found)
    # Not through a house, nor along its wall.
    ends = found[:, :4].reshape(-1, 2, 2)
    kept = g.linestrings(ends)
    i, j = walls.query(kept, predicate="dwithin", distance=0.25)
    for n in np.unique(i):
        kept[n] = g.difference(kept[n], g.union_all(g.buffer(houses[j[i == n]], 0.25, quad_segs=1)))
    parts, owner = g.get_parts(kept, return_index=True)
    long = g.length(parts) > 1.2
    xy = g.get_coordinates(parts[long]).reshape(-1, 4)
    return np.c_[xy, found[owner[long], 4:]]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--near", help="east,north,metres: only sections near a point, not saved")
    options = parser.parse_args()
    began = time.time()
    shapes = lots.lots()
    houses = buildings(0)
    size = g.area(houses)
    lived = np.zeros(len(shapes), bool)
    lived[g.STRtree(houses[(size > 45) & (size < 700)]).query(shapes, predicate="intersects")[0]] = True
    points = [np.load(SURVEY / "surface.npz")["xyz"][:, :2], regional.streets()[0]["xyz"][:, :2]]
    kerbs = np.concatenate(points) + ORIGIN
    kerb = cKDTree(kerbs)
    centre = g.get_coordinates(g.centroid(shapes))
    tree, built = g.STRtree(shapes), g.STRtree(houses)
    cells = np.floor(centre[lived] / TILE).astype(int)
    if options.near:
        east, north, metres = map(float, options.near.split(","))
        cells = cells[(abs((cells + 0.5) * TILE - [east, north]) < metres + TILE / 2).all(axis=1)]
    jobs = []
    for x, y in np.unique(cells, axis=0) * TILE:
        box = g.box(x - 2, y - 2, x + TILE + 2, y + TILE + 2)
        ids = tree.query(box, predicate="intersects")
        close = kerb.query_ball_point([x + TILE / 2, y + TILE / 2], TILE)
        street = cKDTree(kerbs[close] if close else [[0, 0]])
        jobs.append((x, y, shapes[ids], lived[ids], houses[built.query(box)], street))
    print(lived.sum(), "homes in", len(jobs), "tiles", round(time.time() - began), "s", flush=True)
    with ProcessPoolExecutor(min(WORKERS, len(jobs))) as pool:
        found = np.concatenate(list(pool.map(look, jobs, chunksize=2)))
    ends, tall, front = found[:, :4].reshape(-1, 2, 2), found[:, 4], found[:, 5] > 0
    length = np.linalg.norm(ends[:, 1] - ends[:, 0], axis=1)
    print(
        f"{len(found)} fences, {length.sum() / 1000:.0f} km, {length[front].sum() / 1000:.0f} "
        f"of it along streets; {np.percentile(tall, [10, 50, 90]).round(2)} m tall; "
        f"{time.time() - began:.0f} s"
    )
    where = OUT.with_name("fences-near.npz") if options.near else OUT
    np.savez(where, ends=ends, tall=tall, front=front)


if __name__ == "__main__":
    main()

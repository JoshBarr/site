"""
Finds the path to each house in the aerial photos: the way in from the street,
or off the drive, that keeps to paving for as much of it as it can. detect.py
--fine says what's paved.

It's only a path if there's grass or planting beside it, and if nearly all of
it is seen to be paved. Under trees and in deep shade there's no telling: there
a straight one's drawn from the street to the nearest wall, as `guessed`.

Writes .cache/gardens/paths.npz for the street bakes: `xy`, m east and north of
the scene's origin, with the `owner` line of each point; and for each line half
its width, and whether it's `guessed`.

  .venv-terrain/bin/python scripts/gardens/paths.py [--near E,N,METRES]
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

import drives
import lots
import numpy as np
import photos
import shapely as g
from detect import buildings, window
from drives import ORIGIN, unit
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

OUT = photos.CACHE / "paths.npz"
WORKERS = 4
TILE = 512
MARGIN = 45
# The walk's grid is every other pixel.
PIXEL = photos.FINE
STEP = 2 * PIXEL
# How far in from the kerb to look, m.
DEPTH = 34
# A path's about this wide, m: the paving's averaged over it.
WIDTH = 0.75
# Walking off the paving costs this many times as much.
ROUGH, MURKY = 14, 5
# This much of a path could be paved, this much is seen to be, and this
# much of one side of it isn't.
PAVED, SEEN, BESIDE = 0.85, 0.6, 0.5
# Shorter's a step at the door, m, and a longer way round isn't the way in.
SHORTEST, DETOUR = 2.2, 2.2
NARROWEST, WIDEST = 0.45, 0.85
# Lidar over this, m, is a crown over whatever's on the ground.
CROWN = 2.4
NEXT = ((0, 1), (1, 0), (1, 1), (1, -1))


def walk(cost, room, starts):
    """The cheapest way to everywhere from any of the starts, without leaving
    a room: distances, and the step before each."""
    rows, columns = room.shape
    ids = np.full(room.shape, -1)
    inside = room > 0
    ids[inside] = np.arange(inside.sum())
    parts = []
    for down, right in NEXT:
        a = (slice(0, rows - down), slice(max(-right, 0), columns - max(right, 0)))
        b = (slice(down, rows), slice(max(right, 0), columns - max(-right, 0)))
        together = inside[a] & (room[a] == room[b])
        weight = (cost[a] + cost[b])[together] / 2 * np.hypot(down, right) * STEP
        parts.append((ids[a][together], ids[b][together], weight))
    u, v, weight = (np.concatenate(p) for p in zip(*parts))
    count = inside.sum()
    graph = coo_matrix((weight, (u, v)), (count, count)).tocsr()
    first = ids[starts & inside]
    if not len(first):
        return None
    far, before, _ = dijkstra(
        graph, directed=False, indices=first, min_only=True, return_predecessors=True
    )
    return far, before, ids


def look(job):
    west, south, shapes, houses, points, ways, half = job
    side = round((TILE + 2 * MARGIN) / STEP)
    left, top = west - MARGIN, south + TILE + MARGIN
    hard = window(left, top, side * 2, PIXEL)[1]
    if not hard.any():
        return []
    paved = ndimage.uniform_filter(hard, round(WIDTH / PIXEL))[1::2, 1::2]
    transform = from_origin(left, top, STEP, STEP)

    def drawn(items, touched=False):
        if not len(items):
            return np.zeros((side, side), np.int32)
        marks = ((s, i) for i, s in enumerate(items, 1))
        return rasterize(
            marks, (side, side), transform=transform, dtype="int32", all_touched=touched
        )

    def pixel(xy, size=STEP, most=side):
        column = ((xy[..., 0] - left) / size).astype(int).clip(0, most - 1)
        row = ((top - xy[..., 1]) / size).astype(int).clip(0, most - 1)
        return row, column

    section, built = drawn(shapes), drawn(houses)
    area = np.r_[0, g.area(houses)]
    home = ((area > 45) & (area < 700))[built]
    kerb = cKDTree(points)
    p, q, owner = drives.fronts(shapes, kerb, points)
    if not len(p):
        return []
    # Only sections on this tile, and only as far in as a front garden goes.
    grid = np.argwhere(section > 0)
    centre = np.c_[left + (grid[:, 1] + 0.5) * STEP, top - (grid[:, 0] + 0.5) * STEP]
    room = section.copy()
    room[tuple(grid[~np.isfinite(kerb.query(centre, distance_upper_bound=DEPTH)[0])].T)] = 0
    room[built > 0] = 0
    drive = drawn(g.buffer(ways, half + 0.15)) > 0 if len(ways) else np.zeros_like(home)
    rgb = photos.colours(left, top, side * 2, PIXEL, fetch=False)
    dark = photos.shade(rgb, PIXEL)[1::2, 1::2]
    cost = 1 + np.where(dark, MURKY, ROUGH * ((0.9 - paved) / 0.6).clip(0, 1))
    street = np.zeros_like(home)
    street[pixel(p)] = True
    street = ndimage.binary_dilation(street, iterations=2) & (room > 0)
    # Beside a home's own wall.
    wall = ndimage.binary_dilation(home, np.ones((3, 3), bool)) & (room > 0)
    hidden = dark | (photos.lidar(left, top, side, side) > CROWN)
    found, done = [], np.zeros(len(shapes) + 1, bool)
    fronts = cKDTree(p)
    for off_drive in (False, True):
        starts = drive & (room > 0) if off_drive else street & ~drive
        free = np.where(drive & ~starts, 0, room)
        walked = walk(cost, free, starts)
        if walked is None:
            continue
        far, before, ids = walked
        goals = wall & (free > 0) & (ids >= 0)
        if off_drive:
            goals &= ~ndimage.binary_dilation(drive, iterations=round(1.2 / STEP))
        place = np.argwhere(free > 0)
        at = np.flatnonzero(goals[free > 0] & np.isfinite(far))
        rooms = free[free > 0][at]
        order = np.lexsort((far[at], rooms))
        first = order[np.r_[True, np.diff(rooms[order]) > 0]] if len(order) else order
        for goal, k in zip(at[first], rooms[first]):
            if done[k]:
                continue
            steps = [goal]
            while before[steps[-1]] >= 0:
                steps.append(before[steps[-1]])
            row, column = place[steps[::-1]].T
            xy = np.c_[left + (column + 0.5) * STEP, top - (row + 0.5) * STEP]
            length = np.linalg.norm(np.diff(xy, axis=0), axis=1).sum()
            if length < SHORTEST or length > DETOUR * np.linalg.norm(xy[-1] - xy[0]) + 4:
                continue
            solid, murky = paved[row, column] > 0.55, dark[row, column]
            if (solid | murky).mean() < PAVED or (solid & ~murky).mean() < SEEN:
                continue
            smooth = ndimage.uniform_filter1d(xy, 5, axis=0, mode="nearest")
            smooth[[0, -1]] = xy[[0, -1]]
            line = g.get_coordinates(g.simplify(g.linestrings(smooth), 0.15))
            across = unit(np.gradient(smooth, axis=0))[:, ::-1] * [1, -1]
            lanes = np.arange(-1.8, 1.81, PIXEL)
            lies = hard[pixel(smooth[:, None] + across[:, None] * lanes[None, :, None], PIXEL, side * 2)]
            profile = lies.mean(axis=0)
            if min(profile[:4].mean(), profile[-4:].mean()) > 1 - BESIDE:
                continue
            middle = len(lanes) // 2
            soft = np.flatnonzero(profile < 0.55)
            low = max(soft[soft < middle], default=-1) + 1
            high = min(soft[soft > middle], default=len(lanes)) - 1
            wide = np.clip((lanes[high] - lanes[low] + PIXEL) / 2, NARROWEST, WIDEST)
            if not off_drive:
                # Out over the verge to the kerb.
                line = np.vstack([q[fronts.query(line[0])[1]], line])
            # And in under the wall.
            line = np.vstack([line, line[-1] + unit(line[-1] - line[-2]) * 0.5])
            found.append((line, wide, False))
            done[k] = True
    # Nothing seen, nor a drive to walk up. If that's for the trees, there's a
    # path all the same.
    done[np.unique(section[drive])] = True
    homes = houses[(area[1:] > 45) & (area[1:] < 700)]
    near = g.STRtree(homes)
    for k in np.unique(owner):
        if done[k + 1]:
            continue
        mine = owner == k
        inside = near.query(shapes[k], predicate="intersects")
        if not len(inside):
            continue
        ends = g.get_coordinates(g.shortest_line(g.multipoints(p[mine]), homes[inside])).reshape(-1, 2, 2)
        best = np.linalg.norm(ends[:, 1] - ends[:, 0], axis=1).argmin()
        a, b = ends[best]
        length = np.linalg.norm(b - a)
        if not SHORTEST < length < 20:
            continue
        t = np.arange(0.3, length, STEP)[:, None] / length
        at = pixel(a + (b - a) * t)
        if drive[at].any() or hidden[at].mean() < 0.6:
            continue
        line = np.vstack([q[mine][np.linalg.norm(p[mine] - a, axis=1).argmin()], a, b])
        found.append((np.vstack([line, b + unit(b - a) * 0.5]), 0.5, True))
    return found


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--near", help="east,north,metres: only sections near a point, not saved")
    options = parser.parse_args()
    began = time.time()
    shapes, houses = lots.lots(), buildings(0)
    shapes = shapes[lots.lived(shapes, houses)]
    centre = g.get_coordinates(g.centroid(shapes))
    if options.near:
        east, north, metres = map(float, options.near.split(","))
        near = np.linalg.norm(centre - [east, north], axis=1) < metres
        shapes, centre = shapes[near], centre[near]
    points = drives.kerbside()
    seen = np.load(drives.OUT)
    ways, half = g.linestrings(seen["lines"] + ORIGIN), seen["half"]
    tree, built, access = cKDTree(points), g.STRtree(houses), g.STRtree(ways)
    cells = np.floor(centre / TILE).astype(int)
    jobs = []
    for x, y in np.unique(cells, axis=0):
        box = g.box(x * TILE, y * TILE, (x + 1) * TILE, (y + 1) * TILE).buffer(MARGIN)
        close = tree.query_ball_point([(x + 0.5) * TILE, (y + 0.5) * TILE], TILE)
        if not close:
            continue
        ids = access.query(box)
        mine = shapes[(cells == [x, y]).all(axis=1)]
        jobs.append(
            (x * TILE, y * TILE, mine, houses[built.query(box)], points[close], ways[ids], half[ids])
        )
    print(len(shapes), "homes in", len(jobs), "tiles", round(time.time() - began), "s", flush=True)
    with ProcessPoolExecutor(min(WORKERS, len(jobs))) as pool:
        found = [line for part in pool.map(look, jobs) for line in part]
    lines, half, guessed = zip(*found)
    print(
        len(found), "paths,", sum(guessed), "of them guessed; half widths",
        np.percentile(half, [10, 50, 90]).round(2), round(time.time() - began), "s",
    )
    where = OUT.with_name("paths-near.npz") if options.near else OUT
    np.savez(
        where,
        xy=np.concatenate(lines) - ORIGIN,
        owner=np.repeat(np.arange(len(lines)), [len(line) for line in lines]),
        half=np.array(half),
        guessed=np.array(guessed),
    )


if __name__ == "__main__":
    main()

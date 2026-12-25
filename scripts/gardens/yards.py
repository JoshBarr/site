"""
Finds what's in back yards in the aerial photos: pools, trampolines, and the
decks and patios by the house. detect.py --fine says what's paved.

A pool's a bright cyan patch, round or square cornered. A trampoline's a sharp
dark disc on something lighter. A deck or patio is paving against a house that
isn't a drive or a path: a deck if it's the colour of timber.

Writes .cache/gardens/yards.npz for the street bake and the garden beds, in m
east and north of the scene's origin: `pools`, `trampolines`, `decks` and
`patios`, a row each of x, y, width, depth and turn in radians (no depth if
it's round). Decks and patios are made up of squares: a deck's have the number
of the deck they're in after that, a patio's how light it is.

And yards-built.bin for scripts/details/build_fences.mjs: all of those but the
patios, each as its kind there, x, y, width, depth, turn, height and which deck,
float32.

  .venv-terrain/bin/python scripts/gardens/yards.py [--near E,N,METRES]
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
import shapely as g
from detect import buildings, mapped, window
from drives import DRAWN, ORIGIN, PHOTO
from paths import OUT as PATHS
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
from scipy.signal import fftconvolve

OUT = photos.CACHE / "yards.npz"
BUILT = photos.CACHE / "yards-built.bin"
WORKERS = 4
PIXEL = photos.FINE
TILE = 512
MARGIN = 12
# Pools, m².
POOL = 4.5, 110
# A trampoline's half width, m, and how much of its edge has to show. Shadows
# and bins make smaller discs than MAT.
DISCS, MAT = np.arange(1.2, 2.5, 0.15), 1.42
EDGE = 0.78
# How light its mat is, 0 to 255, and how much bluer than it's red. Shadows are
# darker or bluer, and bushes and earth aren't blue.
LIGHT, BLUE = (78, 112), (1.0, 1.32)
# A car's this long for its width, and no bigger than this, m².
CAR = 1.7, 13
# Decks and patios are at least this wide, m, and this big, m². They're squared
# up to the house in cells this size, m, and cut up: a patio to follow the
# ground, a deck to fit the fences' tiles.
FLOOR_WIDTH, FLOOR = 1.7, (6, 160)
CELL, PATIO, DECK = 0.5, 5, 10
# As near to a wall as one starts, m.
TOUCHING = 1.3
# Timber's this much redder than it's green, and than it's blue. Dry lawn gets
# to 1.12 of its green. A red car's redder still.
REDDER, REDDEST = (1.135, 1.22), 1.6
# As scripts/details/build_fences.mjs numbers them.
KINDS = {"deck": 9, "pool": 10, "tub": 11, "trampoline": 12}
# The pad round a trampoline's mat, m.
RIM = 0.25
# How tall each is, m, all guesses: a deck above its highest ground, a pool
# that's sunk, a paddling pool or a spa, a big one that stands on the lawn, and
# a trampoline. Smaller than BIG, m or m², isn't sunk or isn't big.
STEP_UP, COPING, LOW, HIGH, MATTED = 0.3, 0.1, 0.5, 1.1, 0.85
BIG = 3.2, 12


def water(rgb, dark, height):
    """Which pixels are the colour of a pool, and stand no higher than one."""
    red, green, blue = (ndimage.uniform_filter(band, 3) for band in rgb.astype(np.float32))
    most = np.maximum(green, blue)
    cyan = (most > 100) & (red < 0.8 * most) & (green > 0.8 * blue) & (blue > 0.86 * green)
    return cyan & ~dark & (height < 1.8)


def shaped(mask, least, most):
    """Each patch of a mask that's near enough round or square cornered, as
    column, row, width, depth and turn, in pixels."""
    marks, _ = ndimage.label(ndimage.binary_opening(mask, np.ones((3, 3))))
    size = np.bincount(marks.ravel()) * PIXEL**2
    for i, where in enumerate(ndimage.find_objects(marks), 1):
        if not least < size[i] < most:
            continue
        patch = ndimage.binary_fill_holes(marks[where] == i)
        area = patch.sum()
        # A ring's the pad round a trampoline.
        if area * PIXEL**2 > 1.3 * size[i]:
            continue
        row, column = np.nonzero(patch)
        across = 2 * np.sqrt(area / np.pi)
        middle = column.mean(), row.mean()
        spread = np.hypot(column - middle[0], row - middle[1]).max() * 2 + 1
        x, y = middle[0] + where[1].start + 0.5, middle[1] + where[0].start + 0.5
        if (across / spread) ** 2 > 0.8:
            yield x, y, across, 0, 0
            continue
        box = g.minimum_rotated_rectangle(g.convex_hull(g.multipoints(np.c_[column, row]))).buffer(
            0.5, join_style="mitre"
        )
        corners = g.get_coordinates(box)
        sides = np.linalg.norm(np.diff(corners[:3], axis=0), axis=1)
        if box.is_empty or area / box.area < 0.72 or sides.max() > 4 * sides.min():
            continue
        if sides.max() > CAR[0] * sides.min() and size[i] < CAR[1]:
            continue
        along = corners[1] - corners[0]
        c = g.get_coordinates(box.centroid)[0]
        yield c[0] + where[1].start + 0.5, c[1] + where[0].start + 0.5, *sides, np.arctan2(*along[::-1])


def discs(light, leafy, open_):
    """Sharp dark discs with their middles somewhere open: column, row and half
    width, in pixels."""
    # Looked for at half the size, then judged at full.
    small = light[: len(light) // 2 * 2, : light.shape[1] // 2 * 2]
    small = small.reshape(len(small) // 2, 2, -1, 2).mean(axis=(1, 3))
    best = np.zeros_like(small)
    for half in DISCS:
        r = half / PIXEL / 2
        reach = int(r + 4)
        y, x = np.mgrid[-reach : reach + 1, -reach : reach + 1]
        d = np.hypot(x, y)
        inside, ring = d < r - 0.5, (d > r + 0.5) & (d < r + 2.5)
        kernel = ring / ring.sum() - inside / inside.sum()
        best = np.maximum(best, fftconvolve(small, kernel, mode="same"))
    peak = (best == ndimage.maximum_filter(best, 9)) & (best > 0.22)
    peak &= open_[1::2, 1::2][: len(best), : best.shape[1]]
    turns = np.linspace(0, 2 * np.pi, 40, endpoint=False)
    wave = np.stack([np.cos(turns), np.sin(turns)])
    rays = np.arange(0.2, 3.2, PIXEL) / PIXEL

    def at(field, x, y):
        return ndimage.map_coordinates(field, [y - 0.5, x - 0.5], order=1, mode="nearest")

    nudge = np.stack(np.mgrid[-2:3, -2:3]).reshape(2, -1)
    across, down = (part[:, None] * rays for part in wave)
    for row, column in np.argwhere(peak):
        xs, ys = 2 * column + 1 + nudge[1], 2 * row + 1 + nudge[0]
        lines = at(light, xs[:, None, None] + across, ys[:, None, None] + down)
        # Where each ray leaves the dark: they should all agree.
        step = lines[..., 7:] - lines[..., 4:-3]
        out = step.argmax(axis=2) + 5.5
        middle = np.median(out, axis=1)
        sharp = (abs(out - middle[:, None]) <= 1.6) & (step.max(axis=2) > 0.2)
        best = sharp.mean(axis=1).argmax()
        share, x, y = sharp[best].mean(), xs[best], ys[best]
        r, inside = rays[0] + middle[best], lines[best, :, : int(middle[best]) - 1]
        half = r * PIXEL
        if share < EDGE or not MAT < half < DISCS[-1]:
            continue
        # A mat's flat and black. A bush is rough and green.
        if inside.std() > 0.2 or at(leafy, np.array([x]), np.array([y]))[0] > 0.03:
            continue
        yield x, y, r


def mat(rgb, x, y, r):
    """Whether a disc's the colour of a trampoline's mat."""
    reach = int(r * 0.6)
    x, y = int(x), int(y)
    red, green, blue = rgb[:, y - reach : y + reach, x - reach : x + reach].astype(np.float32)
    light = 0.3 * red + 0.59 * green + 0.11 * blue
    return LIGHT[0] < light.mean() < LIGHT[1] and BLUE[0] < (blue / (red + 1)).mean() < BLUE[1]


def squares(cells):
    """The biggest rectangles in a mask, until what's left is slivers: row,
    column, rows and columns of each."""
    left = cells.astype(int)
    least = round(FLOOR_WIDTH / CELL) - 1
    while True:
        # Rows upwards from each cell, then the widest run at each height.
        up = np.zeros(left.shape[1], int)
        best = 0, None
        for row, line in enumerate(left):
            up = (up + 1) * line
            for column in np.flatnonzero(up):
                tall = up[column]
                for end in range(column, len(up)):
                    tall = min(tall, up[end])
                    if tall < least:
                        break
                    wide = end - column + 1
                    if wide >= least and tall * wide > best[0]:
                        best = tall * wide, (row - tall + 1, column, tall, wide)
        if best[1] is None:
            return
        row, column, tall, wide = best[1]
        left[row : row + tall, column : column + wide] = 0
        yield best[1]


def cut(length, longest):
    """A side in pieces no longer than that: the middle of each from the
    side's own, and how long they are."""
    count = int(np.ceil(length / longest))
    return (np.arange(count) - (count - 1) / 2) * length / count, length / count


def floors(paved, light, houses, left, top, longest):
    """Decks or patios: paving against a house, squared up to it."""
    wide = round(FLOOR_WIDTH / PIXEL)
    marks, _ = ndimage.label(ndimage.grey_opening(paved.astype(np.uint8), (wide, wide)))
    size = np.bincount(marks.ravel()) * PIXEL**2
    tree = g.STRtree(houses)
    for i, where in enumerate(ndimage.find_objects(marks), 1):
        if not FLOOR[0] < size[i] < FLOOR[1]:
            continue
        patch = marks[where] == i
        row, column = np.nonzero(patch)
        x = left + (column + where[1].start + 0.5) * PIXEL
        y = top - (row + where[0].start + 0.5) * PIXEL
        outline = g.multipoints(np.c_[x, y][:: max(1, len(x) // 400)])
        beside = tree.query_nearest(outline, max_distance=TOUCHING, all_matches=False)
        if not len(beside):
            continue
        box = g.get_coordinates(g.minimum_rotated_rectangle(houses[beside[0]]))
        along = box[1] - box[0]
        turn = np.arctan2(along[1], along[0]) % (np.pi / 2)
        u = np.array([np.cos(turn), np.sin(turn)])
        v = np.array([-u[1], u[0]])
        points = np.c_[x, y]
        a, b = points @ u, points @ v
        first = a.min() - CELL / 2, b.min() - CELL / 2
        grid = np.zeros((int((b.max() - first[1]) / CELL) + 2, int((a.max() - first[0]) / CELL) + 2))
        np.add.at(grid, (((b - first[1]) / CELL).astype(int), ((a - first[0]) / CELL).astype(int)), 1)
        cells = np.pad(grid * PIXEL**2 / CELL**2 > 0.5, 2)
        cells = ndimage.binary_opening(ndimage.binary_closing(cells, np.ones((3, 3))), np.ones((3, 3)))
        shade = np.median(light[where][patch])
        for r, c, tall, wide in squares(cells):
            middle = u * (first[0] + (c - 2 + wide / 2) * CELL) + v * (first[1] + (r - 2 + tall / 2) * CELL)
            (across, width), (over, depth) = (cut(n * CELL, longest) for n in (wide, tall))
            for du in across:
                for dv in over:
                    yield *(middle + u * du + v * dv), width, depth, turn, shade, i


def look(job):
    west, south, shapes, houses, ways, courts = job
    left, top = west - MARGIN, south + TILE + MARGIN
    side = round((TILE + 2 * MARGIN) / PIXEL)
    rgb = photos.colours(left, top, side, PIXEL, fetch=False)
    if not rgb.any():
        return [], [], [], []
    transform = from_origin(left, top, PIXEL, PIXEL)

    def drawn(items):
        if not len(items):
            return np.zeros((side, side), bool)
        return rasterize(items, (side, side), transform=transform, dtype="uint8").astype(bool)

    height = photos.lidar(left, top, side, side, PIXEL)
    yard = drawn(shapes) & ~drawn(houses)
    clear = yard & ~drawn(ways)
    # A blue tennis court's no pool.
    wet = clear & ~drawn(courts)

    def placed(x, y, width, depth, turn):
        e, n = left + x * PIXEL, top - y * PIXEL
        if not (west <= e < west + TILE and south <= n < south + TILE):
            return None
        return e - ORIGIN[0], n - ORIGIN[1], width * PIXEL, depth * PIXEL, -turn

    dark = photos.shade(rgb, PIXEL)
    pools = [
        placed(*pool)
        for pool in shaped(water(rgb, dark, height) & wet, *POOL)
    ]
    band = rgb.astype(np.float32)
    light = np.log(0.3 * band[0] + 0.59 * band[1] + 0.11 * band[2] + 8)
    leafy = ndimage.uniform_filter((2 * band[1] - band[0] - band[2]) / (band.sum(axis=0) + 1), 7)
    # A shadow's against the wall that throws it.
    away = ndimage.distance_transform_edt(~drawn(houses))
    round_ = [
        placed(x, y, 2 * r, 0, 0)
        for x, y, r in discs(light, leafy, clear & (height < 3) & (away > MAT / PIXEL))
        if away[int(y), int(x)] > r + 4 and mat(rgb, x, y, r)
    ]
    # Off the eaves, and off a pool or a trampoline.
    taken = np.array([p[:2] for p in (*pools, *round_) if p]).reshape(-1, 2) + ORIGIN
    ground = clear & ~dark & (height < 1.2) & ~drawn(g.buffer(houses, 0.3))
    ground &= ~drawn(g.buffer(g.points(taken), 2.5))
    paved = ground & (window(left, top, side, PIXEL)[1] > 0.5)
    red, green, blue = (ndimage.uniform_filter(part, 5) for part in band)
    timber = (red > REDDER[0] * green) & (red > REDDER[1] * blue) & (red < REDDEST * green)
    timber = ndimage.binary_closing(timber & ground, np.ones((3, 3)))
    # Straight to what it's drawn as.
    tone = np.interp(((np.exp(light) - 8) / 255).clip(0) ** 2.2, PHOTO, DRAWN)
    decks, patios = (
        [
            (x - ORIGIN[0], y - ORIGIN[1], *rest)
            for x, y, *rest in floors(mask, tone, houses, left, top, longest)
            if west <= x < west + TILE and south <= y < south + TILE
        ]
        for mask, longest in ((timber, DECK), (paved & ~timber, PATIO))
    )
    # Numbered across every tile.
    decks = [(*row[:5], (west * 1000 + south) * 1000 + row[6]) for row in decks]
    return [p for p in pools if p], [p for p in round_ if p], decks, [row[:6] for row in patios]


def things(pools, trampolines, decks):
    """Rows for the fences' build."""
    area = pools[:, 2] * pools[:, 3]
    sunk = area > BIG[1]
    tall = np.where(sunk, COPING, np.where(np.maximum(area, pools[:, 2] ** 2) > BIG[0] ** 2, HIGH, LOW))
    tall[~sunk & (pools[:, 3] > 0)] = LOW
    around = pools[:, 3] == 0
    kind = np.where(around, KINDS["tub"], KINDS["pool"])
    size = np.where(around, pools[:, 2], pools[:, 3])
    none = np.zeros
    across = trampolines[:, 2] + 2 * RIM
    rows = [
        np.c_[kind, pools[:, :3], size, pools[:, 4], tall, none(len(pools))],
        np.c_[
            np.full(len(across), KINDS["trampoline"]), trampolines[:, :2], across, across,
            none(len(across)), np.full(len(across), MATTED), none(len(across)),
        ],
        np.c_[
            np.full(len(decks), KINDS["deck"]), decks[:, :5], np.full(len(decks), STEP_UP),
            np.unique(decks[:, 5], return_inverse=True)[1],
        ],
    ]
    return np.concatenate(rows).astype("<f4")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--near", help="east,north,metres: only tiles near a point, not saved")
    options = parser.parse_args()
    began = time.time()
    shapes, houses = lots.lots(), buildings(0)
    shapes = shapes[lots.lived(shapes, houses)]
    seen = np.load(photos.CACHE / "drives.npz")
    walks = np.load(PATHS)
    ways = np.r_[
        g.buffer(g.linestrings(seen["lines"] + ORIGIN), seen["half"], cap_style="flat"),
        g.buffer(g.linestrings(walks["xy"] + ORIGIN, indices=walks["owner"]), walks["half"], cap_style="flat"),
    ]
    courts = mapped("courts", "leisure IN ('pitch','track')")
    layers = [(items, g.STRtree(items)) for items in (shapes, houses, ways, courts)]
    cells = np.floor(g.get_coordinates(g.centroid(shapes)) / TILE).astype(int)
    if options.near:
        east, north, metres = map(float, options.near.split(","))
        cells = cells[(abs((cells + 0.5) * TILE - [east, north]) < metres + TILE / 2).all(axis=1)]
    jobs = []
    for x, y in np.unique(cells, axis=0) * TILE:
        box = g.box(x - MARGIN, y - MARGIN, x + TILE + MARGIN, y + TILE + MARGIN)
        jobs.append((x, y, *(items[tree.query(box)] for items, tree in layers)))
    print(len(shapes), "homes in", len(jobs), "tiles", round(time.time() - began), "s", flush=True)
    with ProcessPoolExecutor(min(WORKERS, len(jobs))) as pool:
        parts = list(pool.map(look, jobs))
    pools, trampolines, decks, patios = (
        np.array([row for part in kind for row in part]).reshape(-1, width)
        for kind, width in zip(zip(*parts), (5, 5, 6, 6))
    )
    print(
        len(pools), "pools,", len(trampolines), "trampolines,", len(np.unique(decks[:, 5])),
        "decks and", len(patios), "pieces of patio", round(time.time() - began), "s",
    )
    where = OUT.with_name("yards-near.npz") if options.near else OUT
    np.savez(where, pools=pools, trampolines=trampolines, decks=decks, patios=patios)
    if not options.near:
        things(pools, trampolines, decks).tofile(BUILT)


if __name__ == "__main__":
    main()

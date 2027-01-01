"""How wide each of the city's trees is, and where its middle is, off the 1 m
lidar: for the ones that stand in the open, from Tawa to the south coast.

  npx jiti scripts/trees/found.ts seeds         the trees as they were surveyed
  P=.venv-terrain/bin/python
  $P -I scripts/trees/measure.py look           an hour: stopped, it goes on
  $P -I scripts/trees/measure.py write          a minute
  npx jiti scripts/trees/fit.ts                 finds them room, as they are now
  npx jiti scripts/trees/found.ts again         and the photos' ones
  npx jiti scripts/trees/pack.ts

The survey (build_trees.py) finds the trees in a 2 m canopy, smoothed, and takes
a crown to be what's over 3 m of it. So it draws a small tree, or one with a flat
edge, a third too narrow. What's within a sample of a roof isn't looked at, which
halves a crown by a wall. A crown with two tops is two small trees. And that
canopy lies a metre west of where the lidar has it: the mosaic's grid is on odd
metres, and the 1 m tiles it's averaged from were lined up to even ones.

Here the trees share out the 1 m canopy that's round them, green in LINZ's photos
of 2025. Each goes to the middle of its own share, and is as wide as that, over
and over until they're settled. A round crown with one top is one tree. Canopy
that's left is one the survey hasn't got. What's flat and isn't green was a lorry,
or a roof, and a stand that's brown from edge to edge has been felled. In the
bush, where the crowns are drawn to close up, they're left as they are.

Writes measured.json.gz beside this, for measured.ts, and for found.ts the trees
that aren't the survey's: .cache/trees/found/again.json.
"""

import gzip
import hashlib
import importlib.util
import json
import sys
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as nd
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "scripts/gardens"), str(ROOT / "scripts/trees")]
import build_trees  # noqa: E402
import photos  # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "where", ROOT / "scripts/cities/wellington/suburbs/where.py"
)
where = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(where)

CACHE = ROOT / ".cache/trees/found"
OUT = Path(__file__).with_name("measured.json.gz")

# The columns of seeds.f64, and what a tree is: the survey's, one the photos
# showed (find_missing.py), or one placed by hand, which is never touched.
EAST, NORTH, GROUND, HEIGHT, RADIUS, KIND, WHAT, TILE_X, TILE_Y, PLACE = range(10)
SURVEYED, FOUND, PLACED = range(3)

# Squares are the survey's tiles, and read this far past their edges, m.
SIDE, MARGIN = 1024, 24
# Each has the photos and heights of a square open, which is over a gigabyte.
WORKERS = 1
# What's been found is kept each time so many squares are done, to go on from.
EACH = 25
# Lower than this is a shrub or a car, m.
LOW = 1.5
# A cell's in a tree's crown from this share of its height up.
SKIRT = 0.35
# The crown's share of the canopy over 15 m, past which it's the bush's.
CLOSED, AROUND = 0.75, 15
# Leaf is greener than this in the photos, next to how light it is, and a tree
# that's grown has to be surely leaf.
GREEN, SURE = 0.03, 0.045
# Roofs are smooth, and leaves aren't: the change in slope, m, at a cell.
SMOOTH, RIM = 0.5, 1.1
# Crowns are no wider than this for their height, m, nor at all.
SPREAD, WIDEST = 0.8, 12
# A stand that's been felled: so much of what's round it, so far each way, was
# canopy, this much of that is green now at the most, and it isn't itself.
STAND, WITHIN, LEFT, BARE = 0.3, 21, 0.25, 0.021
# A tree that wasn't there is only put in this near a building: further out it's
# bush or farm, as in find_missing.py, m.
NEAR_HOMES = 90
# Two trees are one if one's middle is in this much of the other's crown.
INSIDE = 0.8
# A tree that's left out: a part of another's crown, or a roof, a lorry or a stump.
NONE = 0
# How far off the ground a tree is before that's the ground's doing, m. The
# survey's steps are a quarter of one.
OFF_GROUND = 0.5
# How many of the 2 m surface's samples from its middle a tree's top can be, and
# the least of one there.
BESIDE, LEAST_TALL = 1, 2.0
# No wire's lower than this over the land, m.
WIRES_FROM = 6.0
# Canopy that's this many times as tall as it's wide, and nobody's, is a mast, or
# the edge of a tree that's there already.
MAST = 4

MAHOE, PINE, POHUTUKAWA, POPLAR = 0, 1, 2, 9
KINDS = {0: "māhoe", 2: "pōhutukawa", 3: "kānuka", 4: "tree fern"}


@lru_cache(1)
def footprints():
    rows = json.loads((ROOT / ".cache/buildings/footprints.json").read_bytes())["buildings"]
    rings = [np.reshape(ring, (-1, 2)) for _, _, ring in rows]
    return rings, np.array([[*ring.min(axis=0), *ring.max(axis=0)] for ring in rings])


def roofs(west, north, side):
    rings, boxes = footprints()
    near = (boxes[:, 0] < west + side) & (boxes[:, 2] > west)
    near &= (boxes[:, 1] < north) & (boxes[:, 3] > north - side)
    shapes = [
        {"type": "Polygon", "coordinates": [np.vstack([rings[i], rings[i][:1]]).tolist()]}
        for i in np.flatnonzero(near)
    ]
    if not shapes:
        return np.zeros((side, side), bool)
    return rasterize(
        shapes, out_shape=(side, side), transform=from_origin(west, north, 1, 1),
        dtype=np.uint8, all_touched=True,
    ).astype(bool)


def smooth(heights):
    """What's as even as a roof, which may be newer than its footprint."""
    bend = np.float32([[0, 1, 0], [1, -4, 1], [0, 1, 0]])
    uneven = nd.uniform_filter(np.abs(nd.convolve(heights, bend)), 3)
    even = nd.binary_opening((uneven < SMOOTH) & (heights > LOW), np.ones((3, 3)))
    return nd.binary_dilation(even, iterations=3, mask=(uneven < RIM) & (heights > LOW)) | nd.binary_dilation(even)


def greens(west, north, side):
    """How green it is at each metre, or a metre either way, as a tree leans
    from under the camera; where there's a photo; and where leaves aren't green."""
    fine = round(side / photos.PIXEL)
    rgb = photos.colours(west, north, fine, photos.PIXEL, False).astype(np.float32)
    seen = rgb.any(axis=0)
    total = rgb.sum(axis=0) + 3
    leaf = nd.uniform_filter((2 * rgb[1] - rgb[0] - rgb[2]) / total, 5)
    at = ((np.arange(side) + 0.5) / photos.PIXEL).astype(int).clip(0, fine - 1)
    # A copper beech's leaves are red and blue, and dark.
    red, green, blue = (nd.uniform_filter(band, 5) for band in rgb)
    copper = (red - green > 0.02 * total) & (blue - green > -0.005 * total) & (red < 130)
    return (each[np.ix_(at, at)] for each in (nd.maximum_filter(leaf, 7), leaf, seen, copper))


class Canopy:
    """The canopy over a square, and the trees that share it."""

    def __init__(self, tx, ty):
        world = photos.world()
        self.west = round(world[0]) + tx * SIDE - MARGIN
        self.north = round(world[3]) - ty * SIDE + MARGIN
        self.side = side = SIDE + 2 * MARGIN
        heights = photos.lidar(self.west, self.north, side, side, 1.0)
        # Over a wire or a pole there's only ever one cell.
        self.heights = nd.median_filter(heights, 3)
        near, self.leaf, self.seen, copper = greens(self.west, self.north, side)
        self.even = smooth(heights)
        built = nd.binary_dilation(roofs(self.west, self.north, side))
        self.roof = built | self.even
        self.stand = (heights >= 3) & ~built & self.seen
        self.copper = nd.uniform_filter(copper.astype(np.float32), 5)
        self.mask = (self.heights >= LOW) & ~self.roof & (near >= GREEN) & self.seen
        self.shut = nd.uniform_filter(self.mask.astype(np.float32), AROUND)
        self.pieces, _ = nd.label(self.mask)
        j, i = np.nonzero(self.mask)
        self.cells = j, i
        self.spots = np.c_[self.west + i + 0.5, self.north - j - 0.5]

    def cell(self, at):
        """The rows and columns of places."""
        last = self.side - 1
        return (
            (self.north - at[:, 1]).astype(int).clip(0, last),
            (at[:, 0] - self.west).astype(int).clip(0, last),
        )

    def share(self, trees, rounds):
        """Each cell to the tree whose crown it's most in, and each tree to the
        middle of its cells. Nearest the crown, not the trunk: a big tree has
        more than half of what's between it and a small one."""
        at, high = trees[:, :2].copy(), trees[:, HEIGHT]
        wide = np.maximum(trees[:, RADIUS], 1.0)
        fixed = trees[:, WHAT] == PLACED
        piece = self.pieces[self.cells]
        top = self.heights[self.cells]
        far, nearest = cKDTree(self.spots).query(at, distance_upper_bound=3)
        own = np.where(np.isfinite(far), piece[nearest.clip(0, len(piece) - 1)], -1)
        row = np.arange(len(piece))
        for _ in range(rounds):
            far, which = cKDTree(at).query(
                self.spots, k=min(8, len(at)), distance_upper_bound=AROUND
            )
            far, which = far.reshape(len(piece), -1), which.reshape(len(piece), -1)
            some = np.isfinite(far)
            which = np.where(some, which, 0)
            r = wide[which]
            some &= (own[which] == piece[:, None]) & (top[:, None] >= SKIRT * high[which])
            some &= far <= np.maximum(1.4 * r, r + 2.5)
            into = np.where(some, far**2 - r**2, np.inf)
            best = into.argmin(axis=1)
            whose = np.where(np.isfinite(into[row, best]), which[row, best], -1)
            held = whose >= 0
            area = np.bincount(whose[held], minlength=len(at)).astype(float)
            moves = (area > 0) & ~fixed
            for axis in (0, 1):
                middle = np.bincount(whose[held], self.spots[held, axis], len(at))
                at[moves, axis] = middle[moves] / area[moves]
            wide[moves] = self.width(area[moves], high[moves])
        tops = np.zeros(len(at))
        np.maximum.at(tops, whose[held], top[held])
        # A crown against a wall goes on past it, or did before it was cut.
        behind = np.zeros(len(at))
        for turn in np.arange(16) * np.pi / 8:
            edge = at + np.c_[np.cos(turn), np.sin(turn)] * (wide[:, None] + 1)
            behind += self.roof[self.cell(edge)] / 16
        wide[moves] = self.width(area[moves] / (1 - behind[moves].clip(0, 0.4)), high[moves])
        return at, wide, area, tops

    @staticmethod
    def width(area, high):
        return np.sqrt(area / np.pi).clip(0.8, np.minimum(SPREAD * high + 1, WIDEST))

    def lone(self, trees, at):
        """The round crowns with one top: the trees in each, but the first, which
        is the biggest, are parts of it."""
        rows, columns = self.cell(at)
        piece = self.pieces[rows, columns]
        boxes = nd.find_objects(self.pieces)
        parts = []
        for n in np.unique(piece[piece > 0]):
            inside = np.flatnonzero(piece == n)
            if len(inside) < 2 or (trees[inside, WHAT] == PLACED).any():
                continue
            box = boxes[n - 1]
            own = self.pieces[box] == n
            area, (tall, wide) = own.sum(), own.shape
            if area > 260 or max(tall, wide) > 1.35 * min(tall, wide) or area < 0.66 * tall * wide:
                continue
            radius = np.sqrt(area / np.pi)
            hump = nd.gaussian_filter(np.pad(np.where(own, self.heights[box], 0), 3), max(1, 0.28 * radius))
            tops = (hump == nd.maximum_filter(hump, 5)) & (hump > 0.6 * hump.max())
            if radius > 0.85 * self.heights[box][own].max() + 1 or nd.label(tops, np.ones((3, 3)))[1] > 1:
                continue
            parts.extend(inside[np.argsort(-trees[inside, RADIUS], kind="stable")][1:])
        return np.array(parts, int)

    def missing(self, at, wide):
        """What's canopy, and in nobody's crown: east, north, height, radius."""
        cover = np.zeros(self.mask.shape, bool)
        for (e, n), r in zip(at, wide * 1.12 + 0.3):
            j, i = int(self.north - n), int(e - self.west)
            k = int(r) + 1
            rows = slice(max(j - k, 0), max(j + k + 1, 0))
            columns = slice(max(i - k, 0), max(i + k + 1, 0))
            y, x = np.ogrid[rows, columns]
            part = cover[rows, columns]
            part |= ((x + 0.5 + self.west - e) ** 2 + (self.north - y - 0.5 - n) ** 2 <= r * r)[
                : part.shape[0], : part.shape[1]
            ]
        bare = self.mask & ~cover & (self.heights >= 2.6)
        found = []
        depth = nd.distance_transform_edt(np.pad(bare, 1))[1:-1, 1:-1]
        ranked = nd.gaussian_filter(depth, 0.7)
        peaks = (ranked == nd.maximum_filter(ranked, 5)) & (depth >= 1.9) & (self.shut < CLOSED)
        for j, i in sorted(zip(*np.nonzero(peaks)), key=lambda p: -depth[p]):
            radius = float(depth[j, i])
            if any(np.hypot(i - x, j - y) < 0.9 * (radius + r) for x, y, r in found):
                continue
            k = int(radius)
            inside = slice(max(j - k, 0), j + k + 1), slice(max(i - k, 0), i + k + 1)
            if np.median(self.leaf[inside]) < SURE:
                continue
            found.append((i, j, radius))
        return np.array(
            [
                (self.west + x + 0.5, self.north - y - 0.5, self.heights[y, x], r)
                for x, y, r in found
            ]
        ).reshape(-1, 4)

    def felled(self, trees):
        """The ones in a stand that's brown now from edge to edge."""
        near = self.cell(trees)
        was, green = (
            nd.uniform_filter(part.astype(np.float32), WITHIN)[near]
            for part in (self.stand, self.stand & (self.leaf >= BARE))
        )
        gone = (was >= STAND) & (green < LEFT * was) & (self.copper[near] < 0.3)
        gone = np.flatnonzero(gone & (trees[:, WHAT] == SURVEYED))
        own = self.greenness(trees[gone, :2], trees[gone, RADIUS], trees[gone, HEIGHT])
        return gone[own < BARE]

    def greenness(self, at, wide, high):
        """A crown's leaf, as the middle pixel of it has it: the most of it there
        is within as far as a tree so tall can lean."""
        out = np.full(len(at), -1.0)
        for n, ((e, no), r, h) in enumerate(zip(at, wide, high)):
            lean, k = 1.2 + 0.12 * h, max(1, int(r * 0.7))
            for dx in (-lean, 0, lean):
                for dy in (-lean, 0, lean):
                    j, i = int(self.north - no + dy), int(e - self.west + dx)
                    part = self.leaf[max(j - k, 0) : j + k + 1, max(i - k, 0) : i + k + 1]
                    if part.size:
                        out[n] = max(out[n], np.median(part))
        return out


def square(key):
    """A square's trees as they're now measured: their rows in the list, with
    where each is, its height and radius; and the ones that weren't there."""
    tx, ty = key
    canopy = Canopy(tx, ty)
    seeds = SEEDS
    west, north, side = canopy.west, canopy.north, canopy.side
    here = (seeds[:, EAST] > west) & (seeds[:, EAST] < west + side)
    here &= (seeds[:, NORTH] < north) & (seeds[:, NORTH] > north - side)
    here = np.flatnonzero(here)
    trees = seeds[here]
    if len(trees) < 2 or not canopy.mask.any():
        return np.zeros((0, 5)), np.zeros((0, 4))

    at, wide, *_ = canopy.share(trees, 5)
    parts = canopy.lone(trees, at)
    whole = np.ones(len(trees), bool)
    whole[parts] = False
    new = canopy.missing(at[whole], wide[whole])
    extra = np.zeros((len(new), trees.shape[1]))
    extra[:, [EAST, NORTH, HEIGHT, RADIUS]], extra[:, WHAT] = new, FOUND
    now = np.r_[trees[whole], extra]
    at, wide, area, tops = canopy.share(now, 6)

    own = now[:, WHAT] != PLACED
    rows, columns = canopy.cell(at)
    open_ = own & (area >= 3) & (canopy.shut[rows, columns] < CLOSED)
    # One that's gone further than its own crown has somebody else's.
    gone = np.hypot(*(at - now[:, :2]).T)
    open_ &= gone <= wide + 1.5
    grown = open_ & (wide > 1.15 * now[:, RADIUS])
    unsure = np.flatnonzero(grown)
    unsure = unsure[canopy.greenness(at[unsure], wide[unsure], now[unsure, HEIGHT]) < SURE]
    wide[unsure] = now[unsure, RADIUS]
    # A spire's top is lost in a smoothed canopy, and a wall's is no tree's.
    high = np.clip(tops, 0.75 * now[:, HEIGHT], 1.5 * now[:, HEIGHT] + 0.5)

    number = np.r_[here[whole], np.full(len(new), -1)]
    told = np.c_[number, at, high, wide][open_]

    # Flat and not green: a lorry, a roof that's new, a bridge's edge.
    alone = np.flatnonzero((trees[:, WHAT] == SURVEYED) & whole)
    rows, columns = canopy.cell(trees[alone, :2] + [1, 0])
    grey = canopy.even & canopy.seen & (canopy.copper < 0.3)
    alone = alone[grey[rows, columns] & (trees[alone, RADIUS] >= 1)]
    flat = alone[canopy.greenness(trees[alone, :2], trees[alone, RADIUS], trees[alone, HEIGHT]) < GREEN * 0.7]
    felled = canopy.felled(trees)
    dropped = here[np.unique(np.r_[parts, flat, felled]).astype(int)]
    told = told[~np.isin(told[:, 0], dropped)]
    told = np.r_[told, np.c_[dropped, seeds[dropped, :2], np.zeros((len(dropped), 2))]]

    # Each tree's its own square's.
    def mine(places):
        e, n = places.T
        inside = (e >= west + MARGIN) & (e < west + side - MARGIN)
        return inside & (n <= north - MARGIN) & (n > north - side + MARGIN)

    new = told[told[:, 0] < 0, 1:]
    old = told[told[:, 0] >= 0]
    print(tx, ty, len(old), "measured,", len(parts), "parts,", len(flat), "flat,",
          len(felled), "felled,", len(new), "new", flush=True)
    return old[mine(seeds[old[:, 0].astype(int), :2])], new[mine(new[:, :2])]


def kind_of(kind, high, wide):
    """A tree that was told by its shape (build_species.py), by its new one."""
    slim = high / np.maximum(2 * wide, 0.5)
    kind = np.where(np.isin(kind, (PINE, POPLAR)) & (slim < 1.5) & (high < 18), MAHOE, kind)
    kind = np.where((kind == MAHOE) & (slim < 0.8), POHUTUKAWA, kind)
    return np.where((kind == POHUTUKAWA) & (slim > 1.15), MAHOE, kind)


def start(seeds):
    global SEEDS
    SEEDS = seeds


def look(seeds):
    west, _, _, north = photos.world()
    keys = np.unique(
        np.c_[(seeds[:, EAST] - west) // SIDE, (north - seeds[:, NORTH]) // SIDE].astype(int), axis=0
    )
    keys = [tuple(map(int, key)) for key in keys if (photos.HEIGHTS / f"{key[0]}_{key[1]}.npy").exists()]
    keys = keys[: int(sys.argv[2])] if len(sys.argv) > 2 else keys
    # Only the same trees, looked at in the same way, can be gone on with.
    same = hashlib.sha256(seeds.tobytes() + Path(__file__).read_bytes()).hexdigest()
    part = CACHE / "measured.part.npz"
    told, new, done = [np.zeros((0, 5))], [np.zeros((0, 4))], 0
    if part.exists():
        with np.load(part) as read:
            if str(read["same"]) == same:
                told, new, done = [read["told"]], [read["new"]], int(read["done"])
    print(done, "of", len(keys), "squares done before", flush=True)

    def save(to, **more):
        whole = to.with_suffix(".new.npz")
        np.savez(whole, told=np.concatenate(told), new=np.concatenate(new), **more)
        whole.replace(to)

    with Pool(WORKERS, start, (seeds,)) as pool:
        for own, extra in pool.imap(square, keys[done:]):
            told.append(own)
            new.append(extra)
            done += 1
            if done % EACH == 0:
                save(part, done=done, same=same)
    save(CACHE / "measured.npz")
    part.unlink(missing_ok=True)


def settle(seeds, told, new):
    """Canopy that's nobody's can be the better part of a tree that couldn't be
    measured. The bigger of the two is the tree."""
    left = np.setdiff1d(np.arange(len(seeds)), told[:, 0].astype(int))
    near = cKDTree(seeds[left, :2]).query_ball_point(new[:, :2], WIDEST)
    taken, more = set(), []
    alone = np.ones(len(new), bool)
    for n, own in enumerate(near):
        own = left[np.array(own, int)]
        far = np.hypot(*(seeds[own, :2] - new[n, :2]).T)
        if (far < INSIDE * seeds[own, RADIUS]).any():
            alone[n] = False
            continue
        inside = own[(far < INSIDE * new[n, 3]) & (seeds[own, WHAT] != PLACED)]
        inside = [int(i) for i in inside if i not in taken]
        if inside:
            alone[n] = False
            taken.update(inside)
            first, *others = sorted(inside, key=lambda i: -seeds[i, RADIUS])
            more.append([first, *new[n]])
            more.extend([i, *seeds[i, :2], 0, NONE] for i in others)
    return np.r_[told, np.reshape(more, (-1, 5))], new[alone]


def of_the_grid(new):
    """What's Transpower's: a pylon, or a wire, which looks like a row of thin
    trees. The survey has them left out of its own canopy the same way."""
    sites, spans = build_trees.power_grid()
    place = new[:, :2]
    # The lines that aren't in its list are as thin.
    out = new[:, 2] > MAST * 2 * new[:, 3]
    thin = (new[:, 2] > WIRES_FROM) & (new[:, 3] < build_trees.SPAN_OPENING)
    for e, n, reach, _ in sites:
        near = np.hypot(*(place - (e, n)).T) < reach
        # A switchyard has trees round it.
        out |= near & thin if reach == build_trees.GANTRY_CLEAR else near
    for (a, b, c, d), _ in spans:
        start, end = np.add(a, d) / 2, np.add(b, c) / 2
        length = np.hypot(*(end - start))
        along, across = (end - start) / length, np.subtract(a, d) / 2
        far = (place - start) @ along
        aside = np.abs((place - start) @ (-along[1], along[0]))
        out |= thin & (far > 0) & (far < length) & (aside < np.hypot(*across))
    return out


def tops(east, north):
    """How high the lidar's surface gets by each place, above the sea."""
    surface = build_trees.read_dsm()
    grid, _ = build_trees.terrain.level_grid(build_trees.LEVEL)
    rows = ((grid.f - north) / grid.a).astype(int)
    columns = ((east - grid.c) / grid.a).astype(int)
    steps = range(-BESIDE, BESIDE + 1)
    return np.max([surface[rows + i, columns + j] for i in steps for j in steps], axis=0)


def risen(seeds, told):
    """Where the survey had a clump of trees for the ground, and that's been put
    right since (false_hills.json), they're up in the air, and only as tall as
    they were over the hill. Their tops are where the lidar saw them."""
    ground = build_trees.terrain_ground
    over = seeds[:, GROUND] - ground(seeds[:, EAST], seeds[:, NORTH])
    off = (seeds[:, WHAT] == SURVEYED) & (np.abs(np.nan_to_num(over)) > OFF_GROUND)
    left = np.setdiff1d(np.flatnonzero(off), told[:, 0].astype(int))
    told = np.r_[told, np.c_[left, seeds[left][:, [EAST, NORTH, HEIGHT, RADIUS]]]]
    mine = off[told[:, 0].astype(int)] & (told[:, 4] != NONE)
    place = told[mine, 1:3].T
    told[mine, 3] = np.maximum(tops(*place) - ground(*place), LEAST_TALL)
    return told


def write(seeds):
    with np.load(CACHE / "measured.npz") as read:
        told, new = settle(seeds, read["told"], read["new"][~of_the_grid(read["new"])])
    told = risen(seeds, told)
    # Canopy that low and wide is a thicket, or a bank's.
    told[:, 4] = np.minimum(told[:, 4], told[:, 3])
    new[:, 3] = np.minimum(new[:, 3], new[:, 2])
    number = told[:, 0].astype(int)
    old = seeds[number]
    gone = told[:, 4] == NONE
    kind = np.where(gone, old[:, KIND], kind_of(old[:, KIND], told[:, 3], told[:, 4])).astype(int)

    # The survey's, by their places in its own tiles, and no further.
    survey = old[:, WHAT] == SURVEYED
    size = build_trees.terrain.tile_size(build_trees.TILE_LEVEL)
    west, _, _, north = photos.world()
    for axis, edge in ((1, west + old[:, TILE_X] * size), (2, north - (old[:, TILE_Y] + 1) * size)):
        kept = np.clip(told[:, axis], edge, edge + size)
        told[:, axis] = np.where(survey, kept, told[:, axis])
    ground = build_trees.terrain_ground
    up = np.nan_to_num(ground(told[:, 1], told[:, 2]) - old[:, GROUND])
    manifest = json.loads((ROOT / "public/roads/wellington/trees.json").read_text())
    encoding = manifest["encoding"]
    columns = np.c_[
        old[:, PLACE],
        np.round((told[:, 1] - old[:, EAST]) * 10),
        np.round((old[:, NORTH] - told[:, 2]) * 10),
        np.round(told[:, 4] / encoding["radiusStep"]),
        np.round(told[:, 3] / encoding["heightStep"]),
        np.round(up * encoding["ground"]["scale"]),
        kind,
    ].astype(int)
    tiles = {}
    for x, y in np.unique(old[survey][:, [TILE_X, TILE_Y]].astype(int), axis=0):
        own = columns[survey & (old[:, TILE_X] == x) & (old[:, TILE_Y] == y)]
        own = own[own[:, 0].argsort()]
        own[:, 0] = np.diff(own[:, 0], prepend=0)
        tiles[f"{x}/{y}"] = own.T.tolist()
    text = json.dumps({"version": manifest["version"], "tiles": tiles}, separators=(",", ":"))
    OUT.write_bytes(gzip.compress(text.encode(), 9, mtime=0))

    # And the others, measured or not.
    names = json.loads((CACHE / "kinds.json").read_text())
    found = np.flatnonzero(seeds[:, WHAT] == FOUND)
    now = {n: row for n, row in zip(number, np.c_[told[:, 1:], kind])}
    again = []
    for n in found:
        e, north_, high, wide, own = now.get(n, seeds[n, [EAST, NORTH, HEIGHT, RADIUS, KIND]])
        if wide != NONE:
            again.append([float(e), float(north_), float(high), float(wide), names[int(own)]])
    wires = of_the_grid(np.array([row[:4] for row in again]))
    again = [row for row, wire in zip(again, wires) if not wire]
    new = new[where.suburbs_at(new[:, :2]) != None]  # noqa: E711
    _, boxes = footprints()
    homes = (boxes[:, :2] + boxes[:, 2:]) / 2
    far, _ = cKDTree(homes).query(new[:, :2], distance_upper_bound=NEAR_HOMES)
    new = new[np.isfinite(far)]
    # As the survey has the trees round each, as find_missing.py does.
    known = seeds[(seeds[:, WHAT] == SURVEYED) & np.isin(seeds[:, KIND], list(KINDS))]
    _, near = cKDTree(known[:, :2]).query(new[:, :2])
    own = kind_of(known[near, KIND], new[:, 2], new[:, 3])
    again += [[*map(float, row), names[int(k)]] for row, k in zip(new, own)]
    (CACHE / "again.json").write_text(json.dumps(again, ensure_ascii=False))
    print(
        survey.sum(), "of the survey's measured,", (gone & survey).sum(), "of them left out,",
        len(found), "found before,", wires.sum(), "of them wires,", len(new), "more now,", OUT.stat().st_size, "bytes",
    )


if __name__ == "__main__":
    trees = np.fromfile(CACHE / "seeds.f64").reshape(-1, 10)
    {"look": look, "write": write}[sys.argv[1]](trees)

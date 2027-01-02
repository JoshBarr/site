"""
Plants the garden beds: hedges, borders and beds round homes, in parks and
along the streets, where LINZ's 2025 aerial photos show low planting.

detect.py says what's planted. This takes off whatever's taller than a shrub
(the trees layer has it), what the bush's understorey covers, and everything
the scene draws on the ground: roofs, streets, footpaths, driveways, walls,
parked cars, rails and water. What's left gets a plant a square metre, of a
kind to suit its height, slope, colour and bed.

Writes public/trees/gardens/<x>_<z>.bin, 512 m a tile from the scene's origin:
gzipped, 512 rows of 512 cells of 16 bits, 0 for none:

  bits 0-2   kind, from 1: see KINDS
  bits 3-5   height, HEIGHTS steps
  bits 6-7   how dark it is, 3 for darkest
  bits 8-11  where in its cell, east then south: 0 to one side, 1 in the
             middle or all over it, 2 to the other

The photos don't say what anything is: kinds are picked to look right. But a
square's own plan can list its beds (../cities/wellington/squares/plans), and
those are planted in rows.

Run after detect.py and the Wellington street bake:

  .venv-terrain/bin/python scripts/gardens/build_gardens.py [--near E,N,METRES]…
"""

import argparse
import gzip
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from itertools import batched, chain
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
HERE = Path(__file__).resolve().parent
sys.path[:0] = [
    str(HERE), str(HERE.parent / "traffic" / "wellington"), str(HERE.parent / "trees"),
    str(HERE.parent / "cities" / "wellington" / "suburbs"),
]

import build_trees as trees
import build_understorey as understorey
import courts
import detect
import frontage
import numpy as np
import photos
import shapely as g
import shrubs
from laid import laid
from model import CACHE as SURVEY
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
from yards import OUT as YARD

OUT = photos.ROOT_DIR / "public" / "trees" / "gardens"
CITY = photos.ROOT_DIR / "scripts" / "cities" / "wellington"
# What the squares' plans and the stairs are measured from: wharfPlan.ts's.
WATERFRONT = np.array([1749000, 5428000])
ORIGIN = frontage.ORIGIN
WORKERS = 4
# Built a lidar tile at a time, four of the published ones, m.
BLOCK = 1024
TILE = 512
MARGIN = 9
SIDE = round((BLOCK + 2 * MARGIN) / photos.PIXEL)

MOUND, SHRUB, PERENNIAL, HYDRANGEA, AGAPANTHUS, TUSSOCK = KINDS = range(1, 7)
# Low, m, and each step up to a hedge over your head.
LOWEST, HEIGHTS = 0.3, 0.32
# Anything taller is a tree, or the hedge build_trees.py found, m.
TREE = 2.6
# A bed runs this far from a building, m. Past it a bank's weeds are its own.
NEAR = 24
# And this far where it's steep.
TENDED = 10
# Lidar's metre cells smear a tree's or a roof's height this far round it, m.
SMEAR = 1.2
# Kept off what's drawn, on top of its size, m: about how far leaves reach.
WALL, ROAD, WALK, FENCE = 0.5, 0.6, 0.3, 0.3
# Open beds of roses and mulch read fainter than bushes do. In a garden on the
# map, half as likely again as the 6 m round it is enough, from this likely up.
FAINT, STANDS_OUT, ROUND = 0.24, 1.5, 21
# Smaller isn't a bed, m².
BED = 1.6
# What a plan calls them, and how far apart they're planted in its beds, m.
LISTED, ROWS = {"rose": HYDRANGEA, "perennial": PERENNIAL}, 1.02
# Steeper than a bank anyone plants, and steep enough to plant like one, rise
# over run.
CLIFF, BANK = 0.95, 0.42


def local(shapes):
    """Local east and south to NZTM."""
    return g.transform(shapes, lambda p: p * [1, -1] + ORIGIN)


def ways():
    """Drawn drives, paths and boundary walls, with room beside them."""
    for path in (SURVEY / "access.npz", frontage.REGIONAL):
        data = np.load(path)
        xy, i, j = data["xy"], data["i"], data["j"]
        lines = g.linestrings(np.stack([xy[i], xy[i + 1]], axis=1))
        yield g.buffer(lines, data["width"][i] + WALK, quad_segs=1)
        walls = g.linestrings(np.stack([data["pts"][j], data["pts"][j + 1]], axis=1))
        yield g.buffer(walls, FENCE, quad_segs=1)


def walks():
    """The streets' footpaths: a strip out from each length of kerb."""
    data = np.load(SURVEY / "walks.npz")
    a, b = data["a"], data["b"]
    kerb, back = data["xy"], data["xy"] + data["normal"] * (data["end"] + WALK)[:, None]
    yield g.convex_hull(g.multipoints(np.stack([kerb[a], kerb[b], back[b], back[a]], axis=1)))


def built():
    """The fences between sections, and what's in the yards."""
    fences = np.fromfile(frontage.YARDS, "<f4").reshape(-1, 5)
    yield g.buffer(g.linestrings(fences[:, :4].reshape(-1, 2, 2)), FENCE, quad_segs=1)
    yard = np.load(YARD)
    for name in ("pools", "trampolines", "decks", "patios"):
        x, y, width, depth, turn = yard[name][:, :5].T
        round_ = depth == 0
        yield g.buffer(g.points(x[round_], y[round_]), width[round_] / 2 + WALK, quad_segs=2)
        x, y, width, depth, turn = yard[name][~round_, :5].T
        u, v = np.array([np.cos(turn), np.sin(turn)]) / 2, np.array([-np.sin(turn), np.cos(turn)]) / 2
        across, along = (u * width)[None], (v * depth)[None]
        corners = np.concatenate([-across - along, across - along, across + along, along - across])
        corners = corners.transpose(2, 0, 1) + np.stack([x, y], axis=1)[:, None]
        yield g.buffer(g.polygons(corners), WALK / 2, quad_segs=1)


def cars():
    records = np.concatenate([
        np.fromfile(photos.ROOT_DIR / "public" / path, "i4,i4,u2,u1,i1,i1")
        for path in ("roads/parking.bin", "roads/wellington/parking.bin")
    ])
    middle = np.c_[records["f0"], -records["f1"]] / 10
    yaw = records["f3"] * (np.pi / 128)
    along = np.c_[np.sin(yaw), -np.cos(yaw)] * 2.1
    yield g.buffer(g.linestrings(np.stack([middle - along, middle + along], axis=1)), 1.2, quad_segs=1)


def flights(path):
    """Where a settled file's stairs are."""
    return np.array([
        g.MultiPoint(np.array([step[:2] for step in own["steps"]]) + WATERFRONT).buffer(own["wide"] / 2 + WALK, quad_segs=1)
        for own in json.loads(path.read_text())["flights"]
    ], object)


def squares():
    """The city's squares, whose own models have their planting, and its stairs."""
    plans = [json.loads(path.read_text()) for path in sorted((CITY / "squares/plans").glob("*.json"))]
    yield np.array([g.Polygon(np.array(plan["outline"]) + WATERFRONT).buffer(0) for plan in plans])
    yield flights(CITY / "street/settled.json")


def nets():
    """The suburbs' cricket nets, which mostly stand on grass."""
    sheets = [json.loads(path.read_text()) for path in sorted((CITY / "suburbs").glob("*/plans/*.json"))]
    sheets += [{"courts": json.loads(path.read_text())} for path in sorted((CITY / "suburbs").glob("*/courts.json"))]
    for plan in sheets:
        found = [own for own in plan.get("courts", []) if own["kind"] == "nets"]
        for kind, e, n, facing, *long in plan.get("things", []):
            if kind == "cage":
                found.append({"kind": "nets", "at": [e, n], "turn": 90 - facing, "size": [*(long or [20]), 3.66]})
        for own in found:
            x, y = np.array(courts.size(own)) / 2 + WALK
            yield g.affinity.affine_transform(g.box(-x, -y, x, y), courts.frame({**own, "at": WATERFRONT + own["at"]}))


def suburbs():
    """What's laid in the suburbs' parks, their cricket nets and their stairs."""
    yield g.buffer(laid(), 0.15, quad_segs=1)
    yield np.array(list(nets()))
    for path in sorted((CITY / "suburbs").glob("*/settled.json")):
        yield flights(path)


def drawn():
    """Everything on the ground a plant can't stand on, in NZTM."""
    yield from squares()
    yield from suburbs()
    yield g.buffer(detect.buildings(0), WALL, quad_segs=1)
    yield g.buffer(local(shrubs.roads()), ROAD, quad_segs=1)
    yield detect.play()
    for part in (*ways(), *walks(), *built(), *cars(), g.buffer(frontage.barriers(), FENCE, quad_segs=1)):
        yield g.transform(part, lambda p: p + ORIGIN)
    lines = [
        g.LineString(points).buffer(half + ROAD, quad_segs=1)
        for points, half in trees.terrain.road_lines()
    ]
    yield np.array([*lines, *understorey.rails(), *understorey.water()])
    # Shelters and the scene's own playgrounds and fountains.
    survey = json.loads((photos.ROOT_DIR / "public/roads/wellington/manifest.json").read_text())
    details = json.loads((photos.ROOT_DIR / "public/scenery/details/manifest.json").read_text())
    round_ = [(x, z, np.hypot(w, d) / 2) for _, x, _, z, _, w, d, *_ in survey["survey"]["shelters"]]
    x, z, reach = np.array([*round_, *details["clearings"]]).T
    yield g.buffer(g.points(np.c_[x, -z] + ORIGIN), reach + 0.4)


def jobs(blocks):
    """Each block with what's drawn on it, the gardens it has and its yards."""
    shapes = np.concatenate([part[~g.is_empty(part)] for part in drawn()])
    tree = g.STRtree(shapes)
    near, tended = (
        np.concatenate([g.buffer(detect.buildings(), reach, quad_segs=2), detect.public()])
        for reach in (NEAR, TENDED)
    )
    homes = g.STRtree(near)
    gardens = detect.gardens()
    grid, shape, _ = trees.tree_grid()
    yards = np.zeros(shape, np.uint8)
    for exclude in (trees.port_yards, trees.substations, trees.highway_lanes, trees.rail_bridges):
        yards |= exclude(grid, shape)
    # The middle of each square metre, over the whole region.
    metres = np.arange(BLOCK) + 0.5
    for at in blocks:
        west, top, _ = trees.tile_bounds(*at)
        box = g.box(west - MARGIN, top - BLOCK - MARGIN, west + BLOCK + MARGIN, top + MARGIN)
        ids = homes.query(box)
        if not len(ids):
            continue
        rows = ((grid.f - top + metres) / grid.a).astype(int).clip(0, shape[0] - 1)
        columns = ((west + metres - grid.c) / grid.a).astype(int).clip(0, shape[1] - 1)
        beds = gardens[g.intersects(gardens, box)]
        shut = yards[np.ix_(rows, columns)] > 0
        yield at, shapes[tree.query(box)], near[ids], tended[ids], beds, shut


def drift(rows, columns, size, salt):
    """Smooth noise over the city, 0 to 1 evenly: whole drifts of one plant."""
    def corner(r, c):
        # The same lattice whichever block asks.
        h = (r * 73856093 ^ c * 19349663 ^ salt * 83492791) & 0x7FFFFFFF
        h = (h ^ h >> 13) * 1274126177 & 0x7FFFFFFF
        return ((h ^ h >> 16) & 0xFFFF) / 65535

    r, c = rows / size, columns / size
    r0, c0 = np.floor(r).astype(np.int64), np.floor(c).astype(np.int64)
    u, v = r - r0, c - c0
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    return (
        (corner(r0, c0) * (1 - v) + corner(r0, c0 + 1) * v) * (1 - u)
        + (corner(r0 + 1, c0) * (1 - v) + corner(r0 + 1, c0 + 1) * v) * u
    )


def bush(tx, ty):
    """Where the understorey is, over a block's 4 m cells."""
    path = photos.ROOT_DIR / f"public/trees/understorey/{tx // 4}_{ty // 4}.png"
    if not path.exists():
        return np.zeros((256, 256), bool)
    r, c = ty % 4 * 256, tx % 4 * 256
    return np.asarray(Image.open(path))[r : r + 256, c : c + 256] > 0


def block(job):
    at, shapes, near, tended, beds, yards = job
    tx, ty = at
    west, top, _ = trees.tile_bounds(tx, ty)
    left, north = west - MARGIN, top + MARGIN
    plant, hard = detect.window(left, north, SIDE)
    empty = at, None
    if not plant.any():
        return empty
    transform = from_origin(left, north, photos.PIXEL, photos.PIXEL)

    def paint(items):
        if not len(items):
            return np.zeros((SIDE, SIDE), bool)
        return rasterize(items, (SIDE, SIDE), transform=transform, dtype="uint8").astype(bool)

    height = photos.lidar(left, north, SIDE, SIDE)
    likely = ndimage.uniform_filter(plant, 3)
    planted = likely >= 0.5
    if len(beds):
        faint = (likely >= FAINT) & (likely > STANDS_OUT * ndimage.uniform_filter(plant, ROUND))
        planted |= faint & (hard < 0.5) & paint(beds)
    planted &= height < TREE
    planted &= paint(near) & ~paint(shapes)
    if not planted.any():
        return empty
    pieces, count = ndimage.label(planted, np.ones((3, 3)))
    size = np.bincount(pieces.ravel()) * photos.PIXEL**2
    size[0] = 0
    planted = size[pieces] >= BED
    # Half the width of the bed round each pixel, m.
    depth = ndimage.distance_transform_edt(planted) * photos.PIXEL
    width = ndimage.maximum_filter(depth, 9)

    reach = SIDE * photos.PIXEL
    rgb = photos.square(left + reach / 2, north - reach / 2, reach, fetch=False)[0]
    red, green, blue = rgb = rgb.astype(np.float32) + 1
    total = red + green + blue
    light = 0.3 * red + 0.59 * green + 0.11 * blue
    leafy = (2 * green - red - blue) / total
    vivid = (rgb.max(axis=0) - rgb.min(axis=0)) / rgb.max(axis=0)
    # Petals: bright, and not the green or olive of leaves.
    bloom = (light > 95) & (leafy < 0.03) & ((vivid > 0.28) | (light > 175))

    r, c = np.nonzero(planted)
    south = (r + 0.5) * photos.PIXEL - MARGIN
    east = (c + 0.5) * photos.PIXEL - MARGIN
    inside = (south >= 0) & (south < BLOCK) & (east >= 0) & (east < BLOCK)
    r, c, south, east = r[inside], c[inside], south[inside], east[inside]
    cell = south.astype(int) * BLOCK + east.astype(int)
    n = np.bincount(cell, minlength=BLOCK * BLOCK)

    def mean(values):
        return (np.bincount(cell, values, BLOCK * BLOCK) / np.maximum(n, 1))[keep]

    keep = np.flatnonzero(n * photos.PIXEL**2 >= 0.42)
    y, x = keep // BLOCK, keep % BLOCK
    clear = ~bush(tx, ty)[y // 4, x // 4]
    clear &= ~yards[y, x]
    e, s = west + x + 0.5, top - y - 0.5
    ground = trees.terrain_ground(e, s)
    slope = np.hypot(
        trees.terrain_ground(e + 1.5, s) - trees.terrain_ground(e - 1.5, s),
        trees.terrain_ground(e, s + 1.5) - trees.terrain_ground(e, s - 1.5),
    ) / 3
    clear &= (slope < CLIFF) & (ground > 0.5)
    clear &= (slope < BANK) | (mean(paint(tended)[r, c]) > 0.5)

    # A plant's own height, or the least there is beside something tall.
    fringe = ndimage.distance_transform_edt(height < TREE) * photos.PIXEL < SMEAR
    tops = np.where(fringe, ndimage.minimum_filter(height, 5), ndimage.maximum_filter(height, 3))
    tall = mean(tops[r, c])
    flowers = mean(ndimage.uniform_filter(bloom.astype(np.float32), 9)[r, c])
    dark = mean(light[r, c])
    wide = mean(width[r, c])
    du, dv = mean(east % 1), mean(south % 1)

    # Rows and columns over the whole region, for drifts that cross blocks.
    gy, gx = y + ty * BLOCK, x + tx * BLOCK
    pick, other = drift(gy, gx, 5, 1), drift(gy, gx, 3, 2)
    kind = np.select(
        [
            slope > BANK,
            # A strip that's grown to a height is a hedge, a clump a shrub.
            (tall > 0.95) | ((tall > 0.7) & (wide < 1.1)),
            flowers > 0.3,
            pick < 0.36,
            pick < 0.52,
            pick < 0.66,
        ],
        [
            np.where(pick < 0.4, AGAPANTHUS, np.where(pick < 0.62, TUSSOCK, MOUND)),
            np.where((flowers > 0.25) & (tall < 1.5), HYDRANGEA, SHRUB),
            np.where((tall > 0.5) | (other > 0.6), HYDRANGEA, PERENNIAL),
            MOUND,
            AGAPANTHUS,
            TUSSOCK,
        ],
        np.where(other < 0.75, PERENNIAL, HYDRANGEA),
    )
    # Lidar misses soft low planting: vary what it calls flat.
    low = np.select(
        [kind == HYDRANGEA, kind == AGAPANTHUS, kind == TUSSOCK], [0.8, 0.7, 0.65], 0.4
    ) + 0.3 * other
    tall = np.where(kind == SHRUB, tall, np.maximum(low, np.minimum(tall, 1.1)))
    step = np.rint((tall - LOWEST) / HEIGHTS).clip(0, 7).astype(int)
    # Big shrubs fill two cells, so leave out every other one.
    clear &= (kind != SHRUB) | (step < 3) | ((gx + gy) % 2 == 0)
    shade = np.digitize(dark, [62, 88, 118])
    value = kind | step << 3 | (3 - shade) << 6
    value |= np.digitize(du, [0.25, 0.75]) << 8 | np.digitize(dv, [0.25, 0.75]) << 10
    out = np.zeros(BLOCK * BLOCK, "<u2")
    out[keep[clear]] = value[clear]
    return at, out.reshape(BLOCK, BLOCK) if clear.any() else None


def listed():
    """Every plant in the beds that the squares' plans have: NZTM, and its cell's value."""
    random = np.random.default_rng(53)
    for path in sorted((CITY / "squares/plans").glob("*.json")):
        for bed in json.loads(path.read_text()).get("beds", []):
            ring = g.Polygon(np.array(bed["ring"]) + WATERFRONT)
            # Rows along its longest side, set in from it by half the gap.
            corners = g.get_coordinates(ring)
            sides = np.diff(corners, axis=0)
            way = sides[np.hypot(*sides.T).argmax()]
            way = way / np.hypot(*way)
            turn = np.array([way, [-way[1], way[0]]])
            low, high = (corners @ turn.T).min(axis=0), (corners @ turn.T).max(axis=0)
            count = np.maximum(1, np.rint((high - low) / ROWS)).astype(int)
            u, v = np.meshgrid(*((np.arange(n) + 0.5) / n for n in count))
            spots = (low + np.c_[u.ravel(), v.ravel()] * (high - low)) @ turn
            spots = spots[g.contains_xy(ring, *spots.T)]
            tall = bed["tall"] + random.uniform(-0.18, 0.18, len(spots))
            step = np.rint((tall - LOWEST) / HEIGHTS).clip(0, 7).astype(int)
            # A bed's all the one rose, and so the one grey.
            shade = int(random.integers(0, 4))
            yield spots, LISTED[bed["kind"]] | step << 3 | shade << 6


def by_hand(tx, ty, cells, plants):
    """A block's cells with the listed plants that are in it."""
    west, top, _ = trees.tile_bounds(tx, ty)
    for spots, value in plants:
        east, south = spots[:, 0] - west, top - spots[:, 1]
        inside = (east >= 0) & (east < BLOCK) & (south >= 0) & (south < BLOCK)
        if not inside.any():
            continue
        cells = np.zeros((BLOCK, BLOCK), "<u2") if cells is None else cells
        east, south = east[inside], south[inside]
        where = np.digitize(east % 1, [1 / 3, 2 / 3]) << 8 | np.digitize(south % 1, [1 / 3, 2 / 3]) << 10
        cells[south.astype(int), east.astype(int)] = value[inside] | where
    return cells


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--near", action="append", help="east,north,metres: only blocks within this of a point, or of any given"
    )
    options = parser.parse_args()
    here = photos.world()
    blocks = set()
    for name, tiff, (w, s, e, n) in photos.sheets():
        if (detect.OUT[photos.PIXEL] / name / f"{Path(tiff).stem}.png").exists():
            for x in range(int((w - here[0]) // BLOCK), int((e - here[0]) // BLOCK) + 1):
                for y in range(int((here[3] - n) // BLOCK), int((here[3] - s) // BLOCK) + 1):
                    blocks.add((x, y))
    if options.near:
        near = np.array([own.split(",") for own in options.near], float)
        x, y, reach = near[:, 0] - here[0], here[3] - near[:, 1], near[:, 2]
        blocks = {
            (tx, ty) for tx, ty in blocks
            if (np.maximum(abs((tx + 0.5) * BLOCK - x), abs((ty + 0.5) * BLOCK - y)) < reach + BLOCK / 2).any()
        }
    bake(blocks, not options.near)


def bake(blocks, everything):
    here = photos.world()
    print(len(blocks), "blocks", flush=True)
    OUT.mkdir(exist_ok=True)
    found, tally, written = set(), np.zeros(8, int), 0
    plants = list(listed())
    with ProcessPoolExecutor(min(WORKERS, len(blocks))) as pool:
        # A batch at a time: every block's shapes at once are gigabytes.
        batches = (pool.map(block, batch) for batch in batched(jobs(sorted(blocks)), 4 * WORKERS))
        for (tx, ty), cells in chain.from_iterable(batches):
            cells = by_hand(tx, ty, cells, plants)
            for i in range(4):
                row, column = i // 2 * TILE, i % 2 * TILE
                x = tx * 2 + i % 2 - round(-(here[0] - ORIGIN[0]) / TILE)
                z = ty * 2 + i // 2 - round((here[3] - ORIGIN[1]) / TILE)
                path = OUT / f"{x}_{z}.bin"
                part = None if cells is None else cells[row : row + TILE, column : column + TILE]
                if part is None or not part.any():
                    path.unlink(missing_ok=True)
                    continue
                data = gzip.compress(part.tobytes(), 9, mtime=0)
                path.write_bytes(data)
                found.add(path.stem)
                written += len(data)
                tally += np.bincount(part[part > 0] & 7, minlength=8)
    if everything:
        for path in OUT.glob("*.bin"):
            if path.stem not in found:
                path.unlink()
    tiles = sorted(path.stem for path in OUT.glob("*.bin"))
    (OUT / "index.json").write_text(json.dumps({"tiles": tiles}, separators=(",", ":")))
    print(f"{len(found)} tiles, {written / 1e6:.1f} MB, {tally.sum()} plants, by kind {tally[1:7]}")


if __name__ == "__main__":
    main()

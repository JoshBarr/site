"""The trees LINZ's aerial photos of 2025 show and the scene doesn't draw, from
Tawa to the south coast, and the ones it draws that have gone since the lidar.

  npx jiti scripts/trees/found.ts list          what's drawn now
  P=.venv-terrain/bin/python
  $P scripts/trees/find_missing.py learn        a minute
  $P scripts/trees/find_missing.py look 0/3     and 1/3, 2/3: ten minutes each
  $P scripts/trees/find_missing.py choose       two minutes
  npx jiti scripts/trees/found.ts               stands them on what's drawn

The survey (build_trees.py) reads trees off lidar that's some years older, and
loses the ones that hang over a road or a roof. Here a pixel is told for a tree's
by its colour and texture alone, and then a whole crown by its shape, its light
and the shade it casts. Both are taught by the lidar: what's tall and isn't a
building is a tree, where nothing has changed. So what's taught has some wrong
answers in it, and those are what's being looked for.

OpenStreetMap's trees are the street and car park ones, for the most part. One
goes in if there's something green and darker than the ground there now.

By eye, 104 of 112 of what came out of this were trees, and where they are.

Needs the photos scripts/gardens/detect.py has fetched, the heights in
.cache/buildings/chm1m and OpenStreetMap's trees in .cache/parks/osm/things.json.
"""

import importlib.util
import json
import pickle
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import transform
from scipy import ndimage as nd
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/gardens"))
import classify  # noqa: E402
import photos  # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "where", ROOT / "scripts/cities/wellington/suburbs/where.py"
)
where = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(where)

CACHE = ROOT / ".cache/trees/found"
PIXEL = photos.PIXEL
# The city, NZTM, and the side of the squares it's read in, m.
WEST, SOUTH, EAST, NORTH = 1741000, 5420000, 1757600, 5444000
SIDE = 512
# Read past a square's edge for the crowns that cross it, m.
MARGIN = 14
# Only within this far of a building: further out it's bush or farm, m.
NEAR_HOMES = 90

TREE, LOW, BUILDING = range(3)
# Taller than this in the lidar is a tree, and lower than that isn't, m.
TALL, SHORT = 2.5, 1.0


def drawn():
    """What the scene has now: east, north, ground, height, radius, kind and
    whether it's the survey's own."""
    return np.fromfile(CACHE / "drawn.f64").reshape(-1, 7)


def footprints():
    rows = json.loads((ROOT / ".cache/buildings/footprints.json").read_bytes())["buildings"]
    rings = [np.reshape(ring, (-1, 2)) for _, _, ring in rows]
    boxes = np.array([[*ring.min(axis=0), *ring.max(axis=0)] for ring in rings])
    return rings, boxes


def roofs(buildings, west, north, side):
    rings, boxes = buildings
    far = side * PIXEL
    near = (boxes[:, 0] < west + far) & (boxes[:, 2] > west)
    near &= (boxes[:, 1] < north) & (boxes[:, 3] > north - far)
    shapes = [
        {"type": "Polygon", "coordinates": [np.vstack([rings[i], rings[i][:1]]).tolist()]}
        for i in np.flatnonzero(near)
    ]
    if not shapes:
        return np.zeros((side, side), bool)
    return rasterize(
        shapes, out_shape=(side, side), transform=from_origin(west, north, PIXEL, PIXEL), dtype=np.uint8
    ).astype(bool)


def mean(a, size):
    return nd.uniform_filter(a, size, mode="nearest")


def planes(rgb):
    """What a pixel's told by. Nothing here is the lidar's."""
    band = rgb.astype(np.float32) + 1
    red, green, blue = band
    total = band.sum(axis=0)
    light = 0.3 * red + 0.59 * green + 0.11 * blue
    square = light * light
    leaf = (2 * green - red - blue) / total
    warm = (red - blue) / total
    l3, l5, l9, l31, l61 = (mean(light, size) for size in (3, 5, 9, 31, 61))

    def rough(size, middle):
        return np.sqrt(np.maximum(mean(square, size) - middle**2, 0)) / (middle + 8)

    r3, r5, r9, r31 = rough(3, l3), rough(5, l5), rough(9, l9), rough(31, l31)
    leaf9 = mean(leaf, 9)
    return [
        leaf, mean(leaf, 5), leaf9, warm, mean(warm, 9),
        np.log(l3), np.log(l9), np.log(l3 / l31), np.log(l9 / l61),
        r3, r5, r9, r31, np.log(r5 + 0.01), np.log(r9 + 0.01),
        np.sqrt(np.maximum(mean((leaf - leaf9) ** 2, 9), 0)),
        (band.max(axis=0) - band.min(axis=0)) / band.max(axis=0),
    ]


def light_of(rgb):
    return np.tensordot(np.float32([0.3, 0.59, 0.11]), rgb, 1)


def window(buildings, west, north, size):
    side = round(size / PIXEL)
    return (
        photos.colours(west, north, side, PIXEL, False),
        photos.lidar(west, north, side, side, PIXEL),
        roofs(buildings, west, north, side),
    )


def disc(radius):
    k = int(radius / PIXEL) + 1
    y, x = np.mgrid[-k : k + 1, -k : k + 1] * PIXEL
    return k, x, y, np.hypot(x, y)


def covered(trees, west, north, side):
    """The ground under the crowns that are drawn."""
    out = np.zeros((side, side), bool)
    for east_, north_, radius in trees:
        x, y, r = (east_ - west) / PIXEL, (north - north_) / PIXEL, (radius + 0.3) / PIXEL
        rows = slice(max(0, int(y - r)), min(side, int(y + r) + 2))
        columns = slice(max(0, int(x - r)), min(side, int(x + r) + 2))
        if rows.start >= rows.stop or columns.start >= columns.stop:
            continue
        j, i = np.ogrid[rows, columns]
        out[rows, columns] |= (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 <= r * r
    return out


def leafy(pixels, rgb, own, look):
    """How likely each pixel's a tree's, smoothed over a bough's width."""
    likely = np.zeros(look.shape, np.float32)
    at = np.flatnonzero(look)
    if len(at):
        likely.ravel()[at] = pixels(np.stack([plane.ravel()[at] for plane in own], axis=-1))[:, TREE]
    return likely, nd.gaussian_filter(likely, 2.5)


# A find: east, north, radius, the lidar's middle and highest over it, how far its
# middle is from the nearest drawn crown's edge, how much is drawn round about,
# how much of it is a footprint, and how much of what's just outside is drawn.
ROW = 9


def crowns(likely, smooth, own, rgb, height, roof, cover, trees, west, north):
    side = height.shape[0]
    free = nd.binary_opening(smooth > 0.55, iterations=3)
    depth = nd.distance_transform_edt(np.pad(free, 1))[1:-1, 1:-1] * PIXEL
    even = nd.gaussian_filter(depth, 2)
    tops = (even == nd.maximum_filter(even, 11)) & (depth > 1.0)
    light = light_of(rgb)
    pale = nd.uniform_filter(light, 3) / (nd.uniform_filter(light, 201) + 1)
    about = nd.uniform_filter(cover.astype(np.float32), round(24 / PIXEL))
    leaf, warm = own[0], own[3]
    rows, seen = [], []
    for j, i in sorted(zip(*np.nonzero(tops)), key=lambda at: -depth[at]):
        radius = depth[j, i] * 1.12 + 0.25
        east, up = west + (i + 0.5) * PIXEL, north - (j + 0.5) * PIXEL
        if any(np.hypot(east - r[0], up - r[1]) < 0.8 * max(radius, r[2]) for r in rows):
            continue
        k, x, y, off = disc(radius + 3.2)
        if j < k or i < k or j + k >= side or i + k >= side:
            continue
        a = slice(j - k, j + k + 1), slice(i - k, i + k + 1)
        inside, outside = off <= radius, (off > radius + 0.5) & (off <= radius + 3)
        turn = ((np.arctan2(y, x) + 2 * np.pi) * 4 / np.pi + 0.5).astype(int) % 8
        tone = pale[a]
        within = tone[inside]
        # Its shade's on one side of it, and it's lighter on the other.
        rim = [float(tone[outside & (turn == g)].mean()) for g in range(8)]
        quarters = [float(tone[inside & (turn == g)].mean()) for g in (0, 2, 4, 6)]
        seen.append([
            np.log(radius), likely[a][inside].mean(), likely[a][inside].std(),
            within.mean(), within.std(), *np.percentile(within, (10, 90)),
            leaf[a][inside].mean(), leaf[a][inside].std(), warm[a][inside].mean(),
            *(own[n][a][inside].mean() for n in (9, 10, 11)),
            (smooth[a][outside] > 0.5).mean(), leaf[a][outside].mean(), leaf[a][outside].std(),
            min(rim), max(rim), *rim, *quarters,
        ])
        gap = np.hypot(trees[:, 0] - east, trees[:, 1] - up) - trees[:, 2] if len(trees) else [99]
        rows.append((
            east, up, radius, np.median(height[a][inside]), np.percentile(height[a][inside], 90),
            np.min(gap), about[j, i], roof[a][inside].mean(), cover[a][outside].mean(),
        ))
    return np.array(rows, float).reshape(-1, ROW), np.array(seen, np.float32).reshape(-1, 30)


def homes(boxes):
    middle = (boxes[:, :2] + boxes[:, 2:]) / 2
    inside = (middle > [WEST, SOUTH]).all(axis=1) & (middle < [EAST, NORTH]).all(axis=1)
    return middle[inside]


def near(trees, west, north, size):
    at = trees[:, [0, 1, 4]]
    keep = (at[:, 0] > west - 14) & (at[:, 0] < west + size + 14)
    keep &= (at[:, 1] < north + 14) & (at[:, 1] > north - size - 14)
    return at[keep]


def learn():
    buildings = footprints()
    trees = drawn()
    places = homes(buildings[1])
    rng = np.random.default_rng(3)
    rows, kinds = [], []
    for east, north in places[rng.choice(len(places), 110, replace=False)]:
        rgb, height, roof = window(buildings, east - 75, north + 75, 150)
        own = planes(rgb)
        seen = rgb.any(axis=0)
        light = light_of(rgb)
        # Grass in a tree's shade is the one that looks most like a tree.
        shade = nd.uniform_filter(light, 5) < 0.62 * nd.uniform_filter(light, 121)
        clear = ~nd.binary_dilation(roof, iterations=5) & seen
        least, most = nd.minimum_filter(height, 5), nd.maximum_filter(height, 5)
        for kind, at in (
            (TREE, (least > 3) & clear),
            (LOW, (most < 0.6) & clear),
            (LOW, (most < 0.5) & shade & seen),
            (BUILDING, nd.binary_erosion(roof, iterations=3) & (height > 1.5) & seen),
        ):
            at = np.flatnonzero(at)
            if len(at) < 300:
                continue
            at = rng.choice(at, 300, replace=False)
            rows.append(np.stack([plane.ravel()[at] for plane in own], axis=-1))
            kinds.append(np.full(300, kind))
    pixels = classify.Model(np.concatenate(rows), np.concatenate(kinds))

    rng = np.random.default_rng(11)
    rows, seen, of = [], [], []
    for n, (east, north) in enumerate(places[rng.choice(len(places), 260, replace=False)]):
        rgb, height, roof = window(buildings, east - 80, north + 80, 160)
        if not rgb.any():
            continue
        own = planes(rgb)
        look = rgb.any(axis=0) & ~nd.binary_erosion(roof, iterations=3) & (own[1] > -0.02)
        likely, smooth = leafy(pixels, rgb, own, look)
        about = near(trees, east - 80, north + 80, 160)
        cover = covered(about, east - 80, north + 80, len(roof))
        found, told = crowns(likely, smooth, own, rgb, height, roof, cover, about, east - 80, north + 80)
        rows.append(found)
        seen.append(told)
        of.append(np.full(len(found), n))
    rows, seen, of = map(np.concatenate, (rows, seen, of))
    known = (rows[:, 7] < 0.1) & ((rows[:, 3] > TALL) | (rows[:, 4] < SHORT))
    low = (rows[:, 3] <= TALL).astype(int)
    held = known & (of % 4 == 0)
    taught = known & (of % 4 > 0)
    score = classify.Model(seen[taught], low[taught])(seen[held])[:, TREE]
    for least in (0.5, 0.8, 0.9, 0.95):
        tall, short = (float((score[low[held] == kind] > least).mean()) for kind in (0, 1))
        print(f"over {least}: {tall:.0%} of the tall, {short:.1%} of the low")
    whole = classify.Model(seen[known], low[known])
    (CACHE / "model.pkl").write_bytes(pickle.dumps((pixels, whole)))


def squares():
    """The squares with homes in or near them, in a fixed order."""
    middle = homes(footprints()[1])
    keys = set()
    for dx in (-NEAR_HOMES, NEAR_HOMES):
        for dy in (-NEAR_HOMES, NEAR_HOMES):
            keys.update(map(tuple, ((middle + [dx, dy] - [WEST, SOUTH]) // SIDE).astype(int)))
    wide, high = (EAST - WEST) // SIDE, (NORTH - SOUTH) // SIDE
    return sorted((i, j) for i, j in keys if 0 <= i <= wide and 0 <= j <= high)


def look(part):
    mine, of = map(int, part.split("/"))
    pixels, whole = pickle.loads((CACHE / "model.pkl").read_bytes())
    buildings = footprints()
    trees = drawn()
    out = CACHE / "squares"
    out.mkdir(exist_ok=True)
    for i, j in squares()[mine::of]:
        path = out / f"{i}_{j}.npz"
        if path.exists():
            continue
        west, north = WEST + i * SIDE - MARGIN, SOUTH + (j + 1) * SIDE + MARGIN
        size = SIDE + 2 * MARGIN
        rgb, height, roof = window(buildings, west, north, size)
        seen = rgb.any(axis=0)
        if seen.mean() < 0.02:
            np.savez(path, rows=np.zeros((0, ROW + 1)), old=np.zeros((0, 4)))
            continue
        own = planes(rgb)
        here = (trees[:, 0] > west - 14) & (trees[:, 0] < west + size + 14)
        here &= (trees[:, 1] < north + 14) & (trees[:, 1] > north - size - 14)
        here = np.flatnonzero(here)
        about = trees[here][:, [0, 1, 4]]
        cover = covered(about, west, north, len(roof))
        likely, smooth = leafy(
            pixels, rgb, own, seen & ~nd.binary_erosion(roof, iterations=3) & (own[1] > -0.02)
        )
        bare = np.where(cover, 0, likely)
        rows, told = crowns(
            bare, nd.gaussian_filter(bare, 2.5), own, rgb, height, roof, cover, about, west, north
        )
        score = whole(told)[:, TREE] if len(told) else np.zeros(0)
        np.savez(path, rows=np.column_stack([rows, score]), old=still(trees, here, smooth, seen, roof, west, north))
        print(i, j, len(rows), flush=True)


def still(trees, here, smooth, seen, roof, west, north):
    """How leafy the photo is where each of the survey's trees is, at most,
    as a tall one leans away from under the camera: its number in the list,
    that, how leafy it is right there, and how much of it's a roof."""
    side = len(roof)
    rows = []
    for n in here:
        east, up, _, height, radius, _, survey = trees[n]
        i, j = int((east - west) / PIXEL), int((north - up) / PIXEL)
        lean = 1.5 + 0.15 * height
        k = int((lean + radius) / PIXEL) + 1
        if not survey or j < k or i < k or j + k >= side or i + k >= side:
            continue
        a = slice(j - k, j + k + 1), slice(i - k, i + k + 1)
        if not seen[a].all():
            continue
        wide = max(3, 2 * int(radius * 0.7 / PIXEL) + 1)
        about = nd.uniform_filter(smooth[a], wide)
        reach = int(lean / PIXEL)
        rows.append((
            n, about[k - reach : k + reach + 1, k - reach : k + reach + 1].max(), about[k, k],
            roof[a][k - wide // 2 : k + wide // 2 + 1, k - wide // 2 : k + wide // 2 + 1].mean(),
        ))
    return np.array(rows, float).reshape(-1, 4)


def clipped(key, rows):
    """A square's own rows, without the ones read past its edge."""
    west, north = WEST + key[0] * SIDE, SOUTH + (key[1] + 1) * SIDE
    return rows[
        (rows[:, 0] >= west) & (rows[:, 0] < west + SIDE) & (rows[:, 1] <= north) & (rows[:, 1] > north - SIDE)
    ]


def told(rows):
    """Which finds may be trees, in the open and then in the bush. By eye, a wide
    crown that's low is scrub, and what's left of a crown past the edge of one
    that's drawn is no tree of its own. The lidar has to have something there too:
    of what only the photo had, one in seven was a shrub or a lawn, whatever
    else was asked of it."""
    _, _, radius, middle, high, gap, about, roof, _, score = rows.T
    size = (radius >= 1.8) & (radius <= 8) & (radius <= np.maximum(3, 1.1 * high))
    tall = (middle >= 2.2) & (high >= 2.6) & (high < 25) & size & (roof < 0.15) & (score > 0.6)
    clear = about < 0.5
    return (
        tall & clear & (gap > 0.5 * radius),
        tall & ~clear & (gap > 0.8 * radius) & (radius >= 3),
    )


def lit(key, rows):
    """Which of a square's finds are in the light and green. Deep shade, the sea
    and a wet road are the photo's other dark and even things."""
    size = SIDE + 2 * 32
    west, north = WEST + key[0] * SIDE - 32, SOUTH + (key[1] + 1) * SIDE + 32
    rgb = photos.colours(west, north, round(size / PIXEL), PIXEL, False)
    band = rgb.astype(np.float32) + 1
    light = light_of(band)
    smooth, usual = nd.uniform_filter(light, 3), nd.uniform_filter(light, 201)
    edges = np.abs(nd.laplace(smooth))
    leaf = (2 * band[1] - band[0] - band[2]) / band.sum(axis=0)
    keep = []
    for east, up, radius in rows[:, :3]:
        k, _, _, off = disc(radius + 3)
        j, i = int((north - up) / PIXEL), int((east - west) / PIXEL)
        a = slice(j - k, j + k + 1), slice(i - k, i + k + 1)
        inside, core = off <= radius, off <= radius * 0.6
        outside = (off > radius + 0.5) & (off <= radius + 3)
        tone, mean_, own = smooth[a], usual[j, i], leaf[a][inside].mean()
        bright, lawn = tone[inside].mean() / mean_, leaf[a][outside].mean()
        keep.append(
            rgb[:, *a].any(axis=0).all()
            and bright > 0.68
            and tone[core].mean() > 0.66 * mean_
            and own > 0.055
            and (band[1] - band[2])[a][inside].mean() > 0.08 * tone[inside].mean()
            and edges[a][inside].mean() > 0.045 * tone[inside].mean()
            # A tree's shade on a lawn is as green as the lawn.
            and not (lawn > 0.095 and own < lawn + 0.01 and bright < 0.85)
        )
    return np.array(keep, bool)


def finds(key):
    path = CACHE / "squares" / f"{key[0]}_{key[1]}.npz"
    rows = clipped(key, np.load(path)["rows"])
    sorts = told(rows)
    sort = np.select(sorts, (0, 1), -1)
    rows, sort = rows[sort >= 0], sort[sort >= 0]
    if not len(rows):
        return np.zeros((0, ROW + 2))
    keep = lit(key, rows)
    return np.column_stack([rows, sort])[keep]


# Crowns on a mapped row are about this far apart, m, and this far from where
# OpenStreetMap has one is still the same tree.
SPACING, OFF = 6, 2.2
# One that's been planted since the lidar, as street/trees.ts has them, m.
YOUNG = 3.6


def mapped():
    """OpenStreetMap's trees, NZTM, and whether they've needles. The ones LINZ
    gave it are its topographic map's, 20 m out."""
    spots, needles = [], []
    for thing in json.loads((ROOT / ".cache/parks/osm/things.json").read_bytes())["elements"]:
        tags = thing.get("tags", {})
        if "attribution" in tags or "LINZ:dataset" in tags:
            continue
        if tags.get("natural") == "tree" and "lon" in thing:
            at = [(thing["lon"], thing["lat"])]
        elif tags.get("natural") == "tree_row" and "geometry" in thing:
            at = [(p["lon"], p["lat"]) for p in thing["geometry"]]
        else:
            continue
        line = np.column_stack(transform("EPSG:4326", "EPSG:2193", *zip(*at)))
        if len(line) > 1:
            along = np.r_[0, np.hypot(*np.diff(line, axis=0).T).cumsum()]
            stops = np.linspace(0, along[-1], max(2, round(along[-1] / SPACING) + 1))
            line = np.column_stack([np.interp(stops, along, side) for side in line.T])
        spots.extend(line)
        kind = " ".join(tags.get(k, "") for k in ("species", "genus")).lower()
        kind = (
            "pōhutukawa" if "metrosideros" in kind or "excelsa" in kind
            else "Norfolk Island pine" if "araucaria" in kind
            else "rimu" if "podocarpus" in kind or tags.get("leaf_type") == "needleleaved"
            else ""
        )
        needles.extend([kind] * len(line))
    return np.array(spots), np.array(needles, object)


def crown_at(likely, off, blur, least):
    """The widest crown within reach of the middle: its radius, and where."""
    depth = nd.distance_transform_edt(nd.gaussian_filter(likely, blur) > least) * PIXEL
    worth = np.where(off <= OFF, depth * (1 - off / 6), 0)
    j, i = np.unravel_index(worth.argmax(), worth.shape)
    return (depth[j, i] * 1.12 + 0.25 if depth[j, i] >= 0.45 else 0), j, i


def confirmed(pixels, buildings, spots):
    """The crown there is at each mapped tree: where its middle is, its radius and
    its height, or None where there's nothing to see now."""
    out = []
    for east, north in spots:
        out.append(None)
        rgb, height, roof = window(buildings, east - 24, north + 24, 48)
        if not rgb.any(axis=0).all():
            continue
        own = planes(rgb)
        clear = ~nd.binary_erosion(roof, iterations=2)
        likely, smooth = leafy(pixels, rgb, own, clear)
        side = len(roof)
        y, x = (np.mgrid[:side, :side] + 0.5 - side / 2) * PIXEL
        off = np.hypot(x, y)
        at = (off <= 1.5) & clear
        if not at.any():
            continue
        high, green = np.percentile(height[at], 90), smooth[off <= 1.5].max()
        wide, j, i = crown_at(likely, off, 2.5, 0.45)
        sure, _, _ = crown_at(likely, off, 1.5, 0.75)
        if 2.6 <= high < 25:
            # It was there for the lidar. Where there's a house now, or the bank's
            # been dug away, it isn't green at all.
            if green < 0.25 or (not wide and high > 12):
                continue
            radius = min(wide, max(0.6 * high, sure)) or 0.42 * min(high, 6)
            tall = max(high, min(2.3 * sure, 6))
        else:
            # A young one. Green for metres round with nothing there for the lidar
            # is a lawn.
            wide, j, i = crown_at(likely, off, 1.5, 0.6)
            if not 0 < wide <= 2:
                continue
            radius, tall = min(wide, 1.6), YOUNG
        dx, dy = (x[j, i], y[j, i]) if wide else (0, 0)
        # And a tree's darker than the ground it's on, and not as even.
        away = np.hypot(x - dx, y - dy)
        inside, outside = away <= max(radius, 1), (away > radius + 1) & (away < radius + 5) & clear
        light = light_of(rgb.astype(np.float32))
        against = light[inside].mean() / np.median(light[outside]) if outside.any() else 1
        if radius < 2 and against > 0.965 or against > 1.1 or radius < 1.15 and high >= 2.6:
            continue
        if high < 2.6 and (against > 0.92 or own[10][inside].mean() < 1.2 * own[10][outside].mean()):
            continue
        out[-1] = east + dx, north - dy, min(radius, 7), tall
    return out


# The survey's kinds that a tree with no name might be, by their numbers in
# species.ts. Its pines and poplars it has by their own shapes.
KINDS = {0: "māhoe", 2: "pōhutukawa", 3: "kānuka", 4: "tree fern"}


def kinds_of(found, trees):
    """What each is: as the survey has the nearest of its own that are much the
    same shape, so a find's what's round it. It's only a guess, as theirs is."""
    known = trees[(trees[:, 6] == 1) & np.isin(trees[:, 5], list(KINDS))]
    shape = known[:, 4] / known[:, 3]
    _, near_ = cKDTree(known[:, :2]).query(found[:, :2], k=12)
    unlike = np.abs(np.log(shape[near_] / (found[:, 3] / found[:, 2])[:, None]))
    # The nearest that's within a sixth of it, or else whichever's closest.
    pick = np.where((unlike < 0.16).any(axis=1), (unlike < 0.16).argmax(axis=1), unlike.argmin(axis=1))
    return [KINDS[int(known[row[at], 5])] for row, at in zip(near_, pick)]


def gone():
    """The survey's trees that the photo has nothing green near. A small one's
    left alone, as a shrub between two houses is hard to see, and so is anything
    that may only be bare: plane trees and elms were, when this was flown."""
    trees = drawn()
    seen = {}
    for key in squares():
        for row in np.load(CACHE / "squares" / f"{key[0]}_{key[1]}.npz")["old"]:
            seen[int(row[0])] = row
    seen = np.array(list(seen.values()))
    own = trees[seen[:, 0].astype(int)]
    felled = (seen[:, 1] < 0.12) | ((seen[:, 1] < 0.25) & (own[:, 3] > 15))
    return own[felled & (seen[:, 3] < 0.05) & (own[:, 4] >= 2)]


def _confirm(spots):
    pixels, _ = pickle.loads((CACHE / "model.pkl").read_bytes())
    return confirmed(pixels, footprints(), spots)


def choose():
    here = [key for key in squares() if (CACHE / "squares" / f"{key[0]}_{key[1]}.npz").exists()]
    trees = drawn()
    spots, kinds = mapped()
    mine = where.suburbs_at(spots) != None  # noqa: E711
    mine &= (spots > [WEST, SOUTH]).all(axis=1) & (spots < [EAST, NORTH]).all(axis=1)
    far, which = cKDTree(trees[:, :2]).query(spots, k=6)
    mine &= ((far - trees[which, 4]).min(axis=1) > 0.3) & (far[:, 0] > 1.8)
    spots, kinds = spots[mine], kinds[mine]
    with Pool(3) as pool:
        rows = np.concatenate(pool.map(finds, here, chunksize=8))
        parts = np.array_split(np.arange(len(spots)), 24)
        known = sum(pool.map(_confirm, [spots[part] for part in parts], chunksize=1), [])
    rows = rows[where.suburbs_at(rows[:, :2]) != None]  # noqa: E711
    # The surest first, as the first to a place has it.
    rows = rows[np.lexsort((-rows[:, 9], rows[:, 10]))]
    out = []
    for spot, kind in zip(known, kinds):
        if spot:
            east, north, radius, height = spot
            radius = float(np.clip(radius, 0.9, max(1.2, 0.8 * height)))
            out.append((east, north, height, radius, kind, "map"))
    for east, north, radius, _, height, *_, sort in rows:
        radius = min(radius, 0.8 * height)
        out.append((
            east, north, height, radius, "", ("open", "bush")[int(sort)],
        ))
    kinds = kinds_of(np.array([tree[:4] for tree in out], float), trees)
    felled = gone()
    felled = felled[where.suburbs_at(felled[:, :2]) != None]  # noqa: E711
    (CACHE / "chosen.json").write_text(json.dumps({
        "trees": [[*map(float, tree[:4]), tree[4] or kind] for tree, kind in zip(out, kinds)],
        "from": [tree[5] for tree in out],
        "gone": [[float(t[0]), float(t[1]), 0.6] for t in felled],
    }, ensure_ascii=False))
    print(len(spots), "mapped and not drawn,", sum(spot is not None for spot in known), "of them to be seen")
    print({sort: sum(tree[5] == sort for tree in out) for sort in ("map", "open", "bush")})
    print(len(felled), "gone")


if __name__ == "__main__":
    {"learn": learn, "look": look, "choose": choose}[sys.argv[1]](*sys.argv[2:])

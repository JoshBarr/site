"""
Levels the ground under the courts and bowling greens, and evens it under the
flights of steps.

A court's cut into a hillside, with a wall up to the next yard on one side and
down to the street on another. The terrain's samples are 2 m apart and a curve's
drawn through them, which rounds those walls off into the court: one that's flat
to 3 cm in the survey was drawn rising a metre or two along its edges, and what's
laid on it rose too. So the samples round each are moved until the ground that's
drawn through them is the court's own plane, and the survey's outside it.

Steps go up the bank beside them as it's drawn, which is steeper in places than
any steps are, where they aren't quite where they're mapped or there's a wall
along them. A third of the city's were under the grass there. So the ground under
one goes up no faster than it can.

Output, scripts/terrain/level.json: by level, rows of samples that move. Each is
[column, row, steps...]: the first's place from the north west corner of the
root, then how far each from there east goes up, in the heights' own steps.
../cities/wellington/levelGround.ts puts them in as the terrain's baked.

It starts from the terrain as it was last baked, with the streets cut into it. So
bake it, run this, and bake it again:
  node scripts/traffic/bake_terrain.mjs --if-needed
  .venv-terrain/bin/python -I scripts/terrain/level_ground.py
  node scripts/traffic/bake_terrain.mjs --if-needed
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import rasterio
import shapely
from affine import Affine
from PIL import Image
from rasterio.windows import from_bounds
from scipy import ndimage
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from shapely.strtree import STRtree

CITY = Path(__file__).resolve().parents[1] / "cities/wellington"
SUBURBS = CITY / "suburbs"
sys.path[:0] = [str(Path(__file__).parent), str(SUBURBS)]

import courts  # noqa: E402
from build_tiles import (  # noqa: E402
    APRON,
    CACHE_DIR,
    GDAL_ENV,
    HILLS_ORIGIN,
    MAX_LEVEL,
    NODATA,
    OFFSET,
    OUT_DIR,
    REGIONS,
    ROAD_UNIT,
    ROAD_ZERO,
    SCALE,
    TILE_CELLS,
    TILE_SAMPLES,
    open_sources,
    resolution,
    root_bounds,
)

OUT = Path(__file__).with_name("level.json")
# The terrain as it was last baked, streets cut into it and all. Under `uneven`
# are the tiles this changes, from before it did.
BAKED = CACHE_DIR / "surface/terrain-baked"
CACHE = CACHE_DIR / "level"

# The survey's within this of a plane where a court is, m.
FLAT = 0.12
# A court's left alone if less of it than this is flat, or if it's drawn within
# this of its plane already, m.
SHARE = 0.6
TRUE = 0.1

# Where it's this far under the survey, m, a street's cut into it, and lower than
# this it's the sea's.
CUT = 0.1
ASHORE = 0.3

# How steep steps are: a riser of 16 cm and a tread of 28, and the steepest.
STEPS = 0.57
STEEPEST = 0.85
# How often a flight's measured, and how far to each side of it, as a share of
# how wide it is. And what's evened past its edge, m.
PACE = 0.5
BESIDE = 0.5
EDGE = 0.4
WIDE = 2
# The ground's left where it's this near to what it'd be, m, unless it's within
# so far of where it isn't.
NEAR = 0.05
ALONG = 2

# The survey's followed this far out from a court, m, which has its walls in.
ROUND = 6
# How much that counts for beside the court, and each sample's staying put.
OUTSIDE = 0.1
STAY = 0.01
# Away from the courts there's no wall to stand up straight, and they stay put more.
SETTLED = 0.08
# How far past what's round it a sample may go, of how far apart those are.
OVER = 0.3
# In the samples next to a court, where the wall is, it counts for little: a
# square that's half on the court is flat, and it's the court's.
WALL = 0.003


def every_court():
    """(where it is, its outline) of each, in metres from the city's middle."""
    for path in sorted(SUBURBS.glob("*/courts.json")):
        yield from ((path.parent.name, court) for court in json.loads(path.read_text()))
    for path in sorted(SUBURBS.glob("*/plans/*.json")):
        for court in json.loads(path.read_text()).get("courts", []):
            yield f"{path.parents[1].name}/{path.stem}", court


def every_flight():
    """(where it is, its line, how wide it is) of each flight that's drawn."""
    for own in [CITY / "street", *sorted(SUBURBS.iterdir())]:
        mapped, settled = own / "mapped.json", own / "settled.json"
        if mapped.exists() and settled.exists():
            ids = {flight["id"] for flight in json.loads(settled.read_text())["flights"]}
            for flight in json.loads(mapped.read_text())["flights"]:
                if flight["id"] in ids:
                    yield own.name, flight["path"], flight["wide"] or WIDE
        for path in sorted(own.glob("plans/*.json")):
            for flight in json.loads(path.read_text()).get("steps", []):
                yield f"{own.name}/{path.stem}", flight["path"], flight.get("wide") or WIDE


def evened(line, wide, ground):
    """
    How high the ground is under a flight so that it's no steeper than steps are:
    places along its line, a height for each, and whether any's far from it.
    """
    along = np.arange(0, line.length, PACE)
    at = shapely.get_coordinates(shapely.line_interpolate_point(line, along))
    ahead = np.gradient(at, axis=0)
    ahead /= np.maximum(np.hypot(*ahead.T), 1e-6)[:, None]
    left = np.c_[-ahead[:, 1], ahead[:, 0]]
    heights = np.max([ground(*(at + left * side * wide).T) for side in (-BESIDE, 0, BESIDE)], axis=0)
    if heights[0] > heights[-1]:
        along, at, heights = along[-1] - along[::-1], at[::-1], heights[::-1]
    # It never goes down again.
    heights = np.maximum.accumulate(heights)
    steep = max(STEPS, 1.05 * (heights[-1] - heights[0]) / max(along[-1], PACE))
    if steep > STEEPEST:
        return None
    climb = heights - steep * along
    # As high as it can have got to from the foot, and as low as it can be there
    # and still get to the top. It goes from the one to the other.
    most = np.minimum.accumulate(climb) + steep * along
    least = np.maximum.accumulate(climb[::-1])[::-1] + steep * along
    to = along / along[-1]
    own = most + (least - most) * to
    off = np.abs(own - heights) > NEAR
    reach = ndimage.binary_dilation(off, iterations=round(ALONG / PACE))
    return at[reach], own[reach]


def survey(sources, bounds):
    """The survey's own heights at 1 m, the north west first, and where."""
    w, s, e, n = bounds
    cache = CACHE / f"{w}_{s}_{e}_{n}.npy"
    if not cache.exists():
        out = np.full((n - s, e - w), NODATA, np.float32)
        for source in sources:
            window = from_bounds(w, s, e, n, source.transform)
            part = source.read(1, window=window, boundless=True, fill_value=NODATA)
            out = np.where(out == NODATA, part, out)
        CACHE.mkdir(parents=True, exist_ok=True)
        np.save(cache, out)
    return np.load(cache), *np.meshgrid(np.arange(w, e) + 0.5, np.arange(n, s, -1) - 0.5)


def plane_of(e, n, heights):
    """The plane most of some heights are on, as what a place is times."""
    places = np.c_[e, n, np.ones(len(e))]
    near = np.full(len(e), True)
    for _ in range(4):
        plane = np.linalg.lstsq(places[near], heights[near], rcond=None)[0]
        off = np.abs(heights - places @ plane)
        near = off < max(FLAT / 2, 2.5 * np.median(off[near]))
    return places @ plane


def drawn(e, n, grid, shape):
    """
    What each sample's height counts for at some places, as the ground's drawn:
    a curve through the samples, read at each of them, and flat between those
    (src/components/scene/terrain/patchMesh.ts). A row a place.
    """
    x, y = (e - grid.c) / grid.a, (n - grid.f) / grid.e
    col, row = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - col, y - row
    first = u + v < 1
    corners = [
        (0, 0, np.where(first, 1 - u - v, 0)),
        (0, 1, np.where(first, u, 1 - v)),
        (1, 0, np.where(first, v, 1 - u)),
        (1, 1, np.where(first, 0, u + v - 1)),
    ]
    places, samples, weights = [], [], []
    for down, right, share in corners:
        for j, across in enumerate((1 / 6, 4 / 6, 1 / 6), -1):
            for i, along in enumerate((1 / 6, 4 / 6, 1 / 6), -1):
                places.append(np.arange(len(e)))
                samples.append((row + down + j) * shape[1] + col + right + i)
                weights.append(share * across * along)
    return coo_matrix(
        (np.concatenate(weights), (np.concatenate(places), np.concatenate(samples))),
        shape=(len(e), shape[0] * shape[1]),
    ).tocsr()


def groups(outlines):
    """Places that are near enough to share what's between them."""
    tree = STRtree(outlines)
    left = set(range(len(outlines)))
    while left:
        group, edge = set(), [left.pop()]
        while edge:
            own = edge.pop()
            group.add(own)
            reach = outlines[own].buffer(2 * ROUND)
            for other in tree.query(reach, predicate="intersects"):
                if other in left:
                    left.remove(other)
                    edge.append(other)
        yield sorted(group)


def finest(bounds):
    """The levels that have a place at their finest and one coarser."""
    w, s, e, n = bounds
    for level, (rw, rs, re, rn) in sorted(REGIONS, reverse=True):
        if rw < w and rs < s and e < re and n < rn:
            return [level, level - 1] if level == MAX_LEVEL else [level]
    return []


class Level:
    """A level's samples, as they're baked before this moves any."""

    def __init__(self, level):
        self.level = level
        self.res = resolution(level)
        # A whole number's a sample, from the root's north west corner.
        west, _, _, north = root_bounds()
        self.grid = Affine(self.res, 0, west, 0, -self.res, north)
        self.tiles = {}
        self.rows = {}

    def tile(self, x, y):
        """A tile's heights, and where a street's cut into it and a building's on it."""
        if (x, y) not in self.tiles:
            name = f"{self.level}/{x}/{y}.webp"
            if not (BAKED / name).exists():
                self.tiles[x, y] = None
                return None
            before = BAKED / "uneven" / name
            baked = np.array(Image.open(before if before.exists() else BAKED / name).convert("RGB")).astype(int)
            land = np.array(Image.open(OUT_DIR / name).convert("RGB")).astype(int)
            inner = np.s_[APRON : APRON + TILE_CELLS, APRON : APRON + TILE_CELLS]
            heights, surveyed = ((own[..., 0] * 256 + own[..., 1])[inner] for own in (baked, land))
            # How far each is from a street's kerb, m.
            kerb = (land[TILE_SAMPLES:, :, 0][inner] - ROAD_ZERO) / ROAD_UNIT
            street = (heights < surveyed - CUT * SCALE) | (kerb < 0)
            built = (land[:TILE_SAMPLES, :, 2][inner] & 1) == 1
            self.tiles[x, y] = heights / SCALE - OFFSET, street, built
        return self.tiles[x, y]

    def window(self, bounds):
        """Where some land is in it, its samples there, and a street's and a building's."""
        w, s, e, n = bounds
        west, north = self.grid.c, self.grid.f
        col, row = int((w - west) / self.res), int((north - n) / self.res)
        shape = int((north - s) / self.res) + 1 - row, int((e - west) / self.res) + 1 - col
        out, street, built = np.zeros(shape), np.zeros(shape, bool), np.zeros(shape, bool)
        for y in range(row // TILE_CELLS, (row + shape[0] - 1) // TILE_CELLS + 1):
            for x in range(col // TILE_CELLS, (col + shape[1] - 1) // TILE_CELLS + 1):
                own = self.tile(x, y)
                if own is None:
                    continue
                r, c = y * TILE_CELLS - row, x * TILE_CELLS - col
                to = np.s_[max(r, 0) : r + TILE_CELLS, max(c, 0) : c + TILE_CELLS]
                size = out[to].shape
                of = np.s_[max(-r, 0) : max(-r, 0) + size[0], max(-c, 0) : max(-c, 0) + size[1]]
                out[to] = own[0][of]
                street[to], built[to] = own[1][of], own[2][of]
        return self.grid * Affine.translation(col, row), out, street, built

    def ground(self, es, ns):
        """How high the ground's drawn at some places that are near together."""
        edge = 4 * self.res
        grid, was, *_ = self.window((es.min() - edge, ns.min() - edge, es.max() + edge, ns.max() + edge))
        return drawn(es, ns, grid, was.shape) @ was.ravel()

    def move(self, grid, steps):
        west, north = self.grid.c, self.grid.f
        col, row = round((grid.c - west) / self.res), round((north - grid.f) / self.res)
        for r, c in zip(*np.nonzero(steps)):
            own = self.rows.setdefault(row + int(r), {})
            own[col + int(c)] = own.get(col + int(c), 0) + int(steps[r, c])


def main():
    east, north = HILLS_ORIGIN
    levels = {level: Level(level) for level in [level for level, _ in REGIONS]}
    left, levelled = [], 0

    # Where each is, its outline, and for a flight the heights along it.
    found = [
        (where, shapely.transform(outline, lambda at: at + [east, north]), None)
        for where, court in every_court()
        if (outline := courts.surface({**court, "grass": False})) is not None
    ]
    for where, path, wide in every_flight():
        line = shapely.LineString(np.array(path) + [east, north])
        # Any coarser, and a flight's narrower than what'd have to move.
        if line.length < 2 or finest(line.buffer(5 * ROUND).bounds)[:1] != [MAX_LEVEL]:
            continue
        own = evened(line, wide, levels[MAX_LEVEL].ground)
        if own is None:
            x, y = line.centroid.coords[0]
            left.append((f"steeper than steps: {where}", round(x - east), round(y - north)))
        elif len(own[0]):
            found.append((where, shapely.MultiPoint(own[0]).buffer(wide / 2 + EDGE), own))

    sources = open_sources(REGIONS[0][1])

    for group in groups([outline for _, outline, _ in found]):
        hull = shapely.union_all([found[k][1] for k in group])
        bounds = w, s, e, n = tuple(int(v) for v in np.round(hull.buffer(5 * ROUND).bounds))
        at = finest(bounds)
        if not at:
            continue
        land, es, ns = survey(sources, bounds)
        target, flat = np.zeros(land.shape), np.zeros(land.shape, bool)
        # The courts last: a flight up to one stops at it.
        for k in sorted(group, reverse=True):
            where, outline, flight = found[k]
            inside = shapely.contains_xy(outline, es, ns) & (land != NODATA)
            if flight:
                places, heights = flight
                _, nearest = cKDTree(places).query(np.c_[es[inside], ns[inside]])
                target[inside] = heights[nearest]
                flat |= inside
                continue
            if inside.sum() < 9:
                continue
            plane = np.zeros(land.shape)
            plane[inside] = plane_of(es[inside], ns[inside], land[inside].astype(float))
            own = inside & (np.abs(land - plane) < FLAT)
            if own.sum() < SHARE * inside.sum():
                x, y = outline.centroid.coords[0]
                left.append((f"not flat in the survey: {where}", round(x - east), round(y - north)))
                continue
            target[own] = plane[own]
            flat |= own

        if not flat.any():
            continue
        played = [found[k][1] for k in group if not found[k][2]]
        courted = shapely.union_all(played).buffer(ROUND)
        follow = shapely.contains_xy(courted, es, ns) & (land != NODATA) & ~flat
        # How far each is from what's evened, m.
        clear = ndimage.distance_transform_edt(~flat)

        for level in at:
            own = levels[level]
            res = own.res
            grid, was, street, built = own.window(bounds)
            # The window's last samples have none past them to draw a curve by.
            edge = 2.5 * res
            within = (es > w + edge) & (es < e - edge) & (ns > s + edge) & (ns < n - edge)
            weights = drawn(es[within], ns[within], grid, was.shape)
            before = weights @ was.ravel()
            even = flat[within]
            out = np.abs(before - target[within])[even]
            if not out.size or out.max() < TRUE:
                continue
            want = np.where(even, target[within], np.where(follow[within], land[within], before))
            beside = np.where(clear[within] < 1.5 * res, WALL, OUTSIDE)
            # The ground's as it was where there's a building on it.
            col = np.round((es[within] - grid.c) / res).astype(int)
            row = np.round((grid.f - ns[within]) / res).astype(int)
            under = built[row, col] & ~even
            want = np.where(under, before, want)
            count = diags(np.where(even | under, 1, beside))
            # None far from it moves, nor any of the streets' or the sea's, nor
            # what a building stands on.
            x, y = np.meshgrid(
                grid.c + np.arange(was.shape[1]) * res, grid.f - np.arange(was.shape[0]) * res
            )
            fixed = street | built | (was < ASHORE) | ~shapely.contains_xy(hull.buffer(max(ROUND, 2 * res)), x, y)
            loose = shapely.contains_xy(courted, x, y)
            stay = diags(np.where(fixed, 1e6, np.where(loose, STAY, SETTLED)).ravel())
            lifted = spsolve(
                (weights.T @ count @ weights + stay).tocsc(),
                weights.T @ count @ (want - before),
            )
            # No sample ends up far out of what's round it, which it'd take to
            # stand a wall up straighter than they're near enough together for.
            high, low = (own(was, size=3) for own in (ndimage.maximum_filter, ndimage.minimum_filter))
            over = OVER * (high - low) + TRUE
            moved = np.clip(was + lifted.reshape(was.shape), low - over, high + over) - was
            steps = np.round(moved * SCALE).astype(int)
            # Nor does any beside a street go up: it'd come through it.
            beside = ndimage.binary_dilation(street, np.ones((3, 3)))
            steps[beside] = np.minimum(steps[beside], 0)
            own.move(grid, steps)
            if level == at[0]:
                levelled += 1
                x, y = hull.centroid.coords[0]
                after = np.abs(weights @ (was + steps / SCALE).ravel() - target[within])[even]
                print(
                    f"  {found[group[0]][0]:32s} {x - east:6.0f} {y - north:6.0f}"
                    f"  out by {out.max():.2f} m, now {after.max():.2f} {np.percentile(after, 95):.2f}"
                )

    moves = {level: own.rows for level, own in levels.items() if own.rows}
    out = {}
    for level, rows in sorted(moves.items()):
        runs = out[level] = []
        for row, moved in sorted(rows.items()):
            for col in sorted(moved):
                # A gap's shorter to fill than to start again after.
                if runs and runs[-1][1] == row and 0 <= (gap := col - runs[-1][0] - len(runs[-1]) + 2) < 4:
                    runs[-1] += [0] * gap + [moved[col]]
                else:
                    runs.append([col, row, moved[col]])
    OUT.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    root = Path(__file__).resolve().parents[2]
    subprocess.run([root / "node_modules/.bin/oxfmt", OUT], check=True)
    print(f"{levelled} places levelled, {OUT.stat().st_size / 1e3:.0f}kB")
    for where, x, y in left:
        print(f"  {where} {x} {y}")


if __name__ == "__main__":
    with rasterio.Env(**GDAL_ENV):
        main()

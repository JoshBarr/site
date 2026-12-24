"""
What grows between and under the trees in the bush.

The lidar sees the canopy's top. build_trees.py draws a crown at each high
point of it, which leaves bare ground between crowns where the survey has 3 m
of leaf, and under them, where it can't see. In Wellington's bush both are
full of ferns, coprosma, kawakawa and young māhoe.

For each 4 m cell of build_shrubs.py's grid this stores how open the canopy is
over it and the kind of bush it's in. The plants themselves are made up in the
preparation step (scripts/trees/plant.ts), so a page is a few kinds of patch and packs small.
They stand in for any surveyed shrub in the cell, which would be too small to
close the gap.

Only stands of trees get an understorey: a tree on a lawn or a berm has none,
and nor does open scrub, where the survey has every bush. A cell also has to be
clear of roofs, streets, rails and water.

Run after build_trees.py, build_species.py and the Wellington street bake:

  .venv-terrain/bin/python scripts/trees/build_understorey.py

--same-ground reuses the last run's map of what's drawn on the ground.
"""

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage
from shapely import LineString, Polygon, polygons, transform

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_trees as trees

# Input to scripts/cities/wellington/understorey.ts: bush << 2 | level.
NATIVE, SCRUB, PINE, MIXED = 0, 1, 2, 3
SHADED, LOW, TALL = 1, 2, 3

BUSH = {
    "Indigenous Forest": NATIVE,
    "Broadleaved Indigenous Hardwoods": NATIVE,
    "Manuka and/or Kanuka": SCRUB,
    "Gorse and/or Broom": SCRUB,
    "Matagouri or Grey Scrub": SCRUB,
    "Mixed Exotic Shrubland": SCRUB,
    "Exotic Forest": PINE,
    "Forest - Harvested": PINE,
}
SETTLED = 4
TOWN = ("Built-up Area (settlement)", "Transport Infrastructure")

# Share of the 18 m around a cell that has to be under trees. Woods can be
# broken. Elsewhere it takes a proper stand, and in town a gully full of them,
# not a garden.
STAND = 9
WOODED = np.array([0.4, 0.45, 0.4, 0.7, 0.85])
# Where this much of it has leaf at any height, the odd bare sample is a dip in
# the bush, not a clearing. A track or a slip is wider.
CLOSED = 0.7
# Metres kept from a roof in town, where the lidar's leaf can be a car.
TOWN_CLEAR = 5
# A crown's shade, as a share of its radius. Its edge is thin enough to
# see through, so the ground there counts as open.
SHADE = 0.75
# Open canopy above this gets the taller plants, m.
TALL_FROM = 4.5

# A clump's leaves reach this far from its stem, m (undergrowth.ts), so its cell
# keeps that clear of anything it would lie across.
SPREAD = 4.0
RAIL_CLEAR = 2.0
CLEAR = trees.CACHE_DIR / "understorey_clear.npy"


def water():
    """Lakes and river ribbons as drawn, in NZTM."""
    public = trees.ROOT_DIR / "public"
    lakes = json.loads((public / "lakes/lakes.json").read_text())
    for lake in lakes["lakes"]:
        outer, *islands = [np.reshape(r, (-1, 2)) for r in lake["rings"]]
        yield Polygon(outer + lakes["origin"], [r + lakes["origin"] for r in islands])
    rivers = json.loads((public / "rivers/rivers.json").read_text())
    for river in rivers["rivers"]:
        # Bank to bank, two points a row.
        banks = np.reshape(river["points"], (-1, 2, 3))[:, :, :2] + rivers["origin"]
        yield from polygons(
            np.stack([banks[:-1, 0], banks[:-1, 1], banks[1:, 1], banks[1:, 0]], axis=1)
        )


def rails():
    for name in ("network", "cablecar"):
        rail = json.loads((trees.RAIL_JSON.parent / f"{name}.json").read_text())
        nodes = np.reshape(rail["nodes"], (-1, 3))[:, :2] + rail.get("origin", [0, 0])
        tunnel = rail["flags"]["tunnel"]
        for flags, *way in rail["ways"]:
            if not flags & tunnel and len(way) > 1:
                yield LineString(nodes[way]).buffer(RAIL_CLEAR, quad_segs=2)


def keep_clear(grid, shape):
    """1 where a grid sample is under or beside something drawn on the ground."""
    sys.path.insert(0, str(trees.ROOT_DIR / "scripts/traffic/wellington"))
    import shrubs

    streets = transform(shrubs.roads(), lambda p: p * [1, -1] + trees.terrain.ORIGIN)
    lines = [
        LineString(points).buffer(half, quad_segs=2)
        for points, half in trees.terrain.road_lines()
    ]
    shapes = [*streets, *lines, *rails(), *water()]
    taken = rasterize(
        ((s, 1) for s in shapes if s.area),
        out_shape=shape, transform=grid, all_touched=True, dtype=np.uint8,
    )
    for exclude in (trees.port_yards, trees.substations, trees.highway_lanes, trees.rail_bridges):
        taken |= exclude(grid, shape)
    taken |= trees.footprints(grid, shape)
    return ndimage.maximum_filter(taken, 1 + 2 * int(SPREAD / grid.a))


def crowns(tx, ty, size, margin):
    """Rows, columns and radii of the trees over a tile, in 2 m samples."""
    found = []
    for x in (tx - 1, tx, tx + 1):
        for y in (ty - 1, ty, ty + 1):
            for band in range(len(trees.BANDS)):
                path = trees.OUT_DIR / str(band) / str(x) / f"{y}.bin"
                if path.exists():
                    tree = np.fromfile(path, "<u2").reshape(-1, 4)
                    col = tree[:, 0] / 65535 * size + (x - tx) * size - 0.5
                    row = tree[:, 1] / 65535 * size + (y - ty) * size - 0.5
                    found.append(np.c_[row, col, (tree[:, 3] & 255) * trees.RADIUS_STEP / 2])
    row, col, radius = np.concatenate(found or [np.empty((0, 3))]).T
    near = (row > -margin) & (row < size + margin) & (col > -margin) & (col < size + margin)
    return row[near], col[near], radius[near]


_shared = None


def shared():
    global _shared
    if _shared is None:
        grid, shape, _ = trees.tree_grid()
        towers, corridors = trees.power_grid()
        features = json.loads((trees.CACHE_DIR / "species/lcdb.json").read_text())
        cover = [
            ({"type": "Polygon", "coordinates": f["geometry"]["rings"]},
             SETTLED if name in TOWN else BUSH.get(name, MIXED))
            for f in features for name in [f["attributes"]["Name_2008"]]
        ]
        _shared = (
            grid, trees.landmark_sites() + towers, corridors, cover,
            np.load(CLEAR, mmap_mode="r"),
        )
    return _shared


def cells(a):
    """A tile's 2 m samples as 4 m cells of four."""
    return a.reshape(256, 2, 256, 2).transpose(0, 2, 1, 3).reshape(256, 256, 4)


def tile(at):
    tx, ty = at
    grid, sites, corridors, cover, clear = shared()
    west, north, size = trees.tile_bounds(tx, ty)
    assert (grid.a, size) == (2, 1024)
    chm, window = trees.chm_tile(tx, ty)
    trees.clear_landmarks(chm, window, grid, sites)
    trees.clear_wires(chm, window, grid, corridors)
    row, col = int((grid.f - north) / 2), int((west - grid.c) / 2)
    inside = tuple(slice(o - w.start, o - w.start + 512) for o, w in zip((row, col), window))

    taken = np.asarray(clear[window])
    canopy = (chm >= trees.MIN_HEIGHT) & (taken == 0)
    if not canopy[inside].any():
        return at, None
    land = rasterize(
        cover, out_shape=(512, 512), transform=from_origin(west, north, 2, 2),
        fill=MIXED, dtype=np.uint8,
    )

    def share(mask):
        return ndimage.uniform_filter(mask.astype(np.float32), STAND)[inside]

    leaf = (chm >= trees.SCRUB_MIN) & (taken == 0)
    roofs = ndimage.maximum_filter(taken, TOWN_CLEAR)[inside]
    bush = (
        (share(canopy) >= WOODED[land])
        & (leaf[inside] | (share(leaf) >= CLOSED))
        & ((land != SETTLED) | (roofs == 0))
    )

    y, x, radius = crowns(tx, ty, 512, 16)
    shade = trees.crown_cover((512, 512), y, x, radius * SHADE)
    height = cells(chm[inside]).mean(axis=2)
    shaded = cells(shade).mean(axis=2) > 0.5
    level = np.where(shaded, SHADED, np.where(height >= TALL_FROM, TALL, LOW))
    # A plant can stand anywhere in its cell, so all of it has to be clear.
    level[~(cells(bush).mean(axis=2) >= 0.5) | cells(taken[inside]).any(axis=2)] = 0
    kind = cells(np.minimum(land, MIXED))[:, :, 0]
    return at, np.where(level, kind << 2 | level, 0).astype(np.uint8)


def main():
    # Slow, and only changes with the streets, rails, water and roofs.
    if not (CLEAR.exists() and "--same-ground" in sys.argv):
        np.save(CLEAR, keep_clear(*trees.tree_grid()[:2]))
    dest = trees.OUT_DIR / "understorey"
    dest.mkdir(exist_ok=True)
    pages = {}
    with ProcessPoolExecutor(trees.WORKERS) as pool:
        for (tx, ty), found in pool.map(tile, trees.tiles(), chunksize=16):
            if found is None or not found.any():
                continue
            page = pages.setdefault((tx // 4, ty // 4), np.zeros((1024, 1024), np.uint8))
            a, b = ty % 4 * 256, tx % 4 * 256
            page[a:a + 256, b:b + 256] = found
    for old in dest.glob("*.png"):
        old.unlink()
    for (x, y), page in pages.items():
        Image.fromarray(page).save(dest / f"{x}_{y}.png", optimize=True)
    (dest / "index.json").write_text(json.dumps(sorted(f"{x}_{y}" for x, y in pages)))
    size = sum(p.stat().st_size for p in dest.glob("*.png"))
    every = np.concatenate([p[p > 0] for p in pages.values()])
    print(len(pages), "pages,", f"{size / 1e6:.1f} MB,", len(every), "cells of bush")
    for level, name in ((SHADED, "shaded"), (LOW, "low gap"), (TALL, "tall gap")):
        by_kind = [int(((every & 3) == level)[every >> 2 == k].sum()) for k in range(4)]
        print(f"  {name:9}", dict(zip(("native", "scrub", "pine", "mixed"), by_kind)))


if __name__ == "__main__":
    main()

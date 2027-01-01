"""
Find the trees over the terrain's level 5 region (Porirua, the Hutt, the
city, Wainuiomata, the Mākara coast), for instancing in the scene.

Source: LINZ national 1m DSM (the surface, canopy and roofs included), less
the national 1m DEM: a canopy height model at 2m. Over the terrain's
high-detail core that's its level 7 mosaic and a cached DSM on the same grid;
elsewhere both are fetched a tile at a time, in parallel, and their
difference cached. Building footprints from OpenStreetMap and LINZ are cut
out, and the scene's own towers, turbines, lighthouses and Queens Wharf's
cranes, with the blades the lidar caught
mid-turn, and Transpower's pylons, substations and the conductors between
them, and the highways' lanes, where the lidar finds only gantries and
bridges, and wider over their decks (public/roads/roads.json, if the
traffic build's written it), and the railway's bridges
(public/rail/network.json, the same).
Then each crown is a local maximum of the smoothed canopy, its radius from
the watershed around it. Patchy stands get additional crowns where the
surface remains high between peaks. Near homes, use 1m returns corroborated
by green patches in the aerial photography to recover smaller trees and hedges.

Each tree's ground is the published terrain's under it, from the finest
level there, so trunks stand on the 8m terrain as well as the 2m.

Output (public/trees/):
  manifest.json        world frame, encoding, per-tile counts
  {band}/{x}/{y}.bin   one tile band of trees, in random order, so a
                       prefix is an even thinning of the whole tile
  scrub.png            share of each land cover texel under scrub (1 to
                       3m), from the scrub step, for the grazing mask

Also caches the canopy's cover on the terrain's land cover grid, which the
terrain's landcover step folds into its forest channel: far off, where the
trees thin out, the ground beneath reads as wooded.

Run the terrain build first (its mosaics and OSM caches are reused), then
its landcover step again after this.

Usage:
  .venv-terrain/bin/python -I scripts/buildings/fetch_outlines.py
  .venv-terrain/bin/python -I scripts/trees/build_trees.py fetch
  .venv-terrain/bin/python -I scripts/buildings/build_footprints.py
  .venv-terrain/bin/python -I scripts/buildings/fetch_roof_lidar.py
  .venv-terrain/bin/python -I scripts/trees/build_trees.py
  .venv-terrain/bin/python -I scripts/terrain/build_tiles.py landcover
  .venv-terrain/bin/python -I scripts/trees/build_trees.py scrub
  .venv-terrain/bin/python -I scripts/trees/build_species.py fetch
  .venv-terrain/bin/python -I scripts/trees/build_species.py
  node scripts/traffic/clearance.mjs --write
  .venv-terrain/bin/python -I scripts/trees/build_understorey.py

The tiles this writes carry no kinds (the scene then guesses each tree's
from its proportions); build_species.py decides them and stores them in
each tree's ground word.
"""

import importlib.util
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from affine import Affine
from rasterio.enums import MergeAlg, Resampling
from rasterio.features import rasterize
from rasterio.merge import merge
from rasterio.transform import from_origin
from rasterio.warp import reproject
from rasterio.windows import from_bounds as window_from_bounds
from scipy import ndimage

ROOT_DIR = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT_DIR / "public" / "trees"
CACHE_DIR = ROOT_DIR / ".cache" / "trees"
CHM_DIR = CACHE_DIR / "chm"
SITES_TS = ROOT_DIR / "scripts" / "cities" / "wellington" / "sites.ts"
GRID_TS = ROOT_DIR / "scripts" / "cities" / "wellington" / "grid.ts"
ROADS_JSON = ROOT_DIR / "public" / "roads" / "roads.json"
RAIL_JSON = ROOT_DIR / "public" / "rail" / "network.json"

_spec = importlib.util.spec_from_file_location(
    "terrain", ROOT_DIR / "scripts" / "terrain" / "build_tiles.py"
)
terrain = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(terrain)

_spec = importlib.util.spec_from_file_location("gardens", Path(__file__).with_name("gardens.py"))
gardens = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gardens)

CRS_NZTM = rasterio.crs.CRS.from_epsg(2193)
DSM_SOURCE = "https://nz-elevation.s3.ap-southeast-2.amazonaws.com/new-zealand/new-zealand/dsm_1m/2193"
# The terrain's finest level: 2m samples over the core.
LEVEL = terrain.MAX_LEVEL
# Trees cover this level's region, on LEVEL's sample grid.
REGION_LEVEL = 5
# Parallel tile fetches outside the core.
WORKERS = 6


def tree_grid():
    """
    Transform and shape of the 2m grid over REGION_LEVEL's region, sample for
    sample in line with the level 7 mosaic, and the mosaic's (row, col) in it.
    """
    x0, x1, y0, y1 = terrain.level_tile_range(REGION_LEVEL)
    shift = LEVEL - REGION_LEVEL
    res = terrain.resolution(LEVEL)
    size = terrain.tile_size(LEVEL)
    rw, _, _, rn = terrain.root_bounds()
    west = rw + (x0 << shift) * size - terrain.APRON * res - res / 2
    north = rn - (y0 << shift) * size + terrain.APRON * res + res / 2
    shape = (
        ((y1 - y0) << shift) * terrain.TILE_CELLS + 1 + 2 * terrain.APRON,
        ((x1 - x0) << shift) * terrain.TILE_CELLS + 1 + 2 * terrain.APRON,
    )
    cx0, _, cy0, _ = terrain.level_tile_range(LEVEL)
    core = (
        (cy0 - (y0 << shift)) * terrain.TILE_CELLS,
        (cx0 - (x0 << shift)) * terrain.TILE_CELLS,
    )
    return from_origin(west, north, res, res), shape, core


def open_sources(source, bounds):
    sources = []
    for name in terrain.sheets_for(bounds):
        try:
            sources.append(rasterio.open(f"{source}/{name}.tiff"))
            print(f"  source {name}")
        except rasterio.errors.RasterioIOError:
            pass
    return sources


def read_dsm():
    """The DSM on the level 7 mosaic's grid (NODATA where there's none).

    The mosaic's samples are at odd metres and the DSM's 2 m averages line up to
    even ones, so what's on it lies a metre west of where it is. The mosaic's the
    same. measure.py puts the city's open trees right."""
    cache = CACHE_DIR / f"dsm_{LEVEL}.npy"
    if cache.exists():
        return np.load(cache, mmap_mode="r")
    grid, (rows, cols) = terrain.level_grid(LEVEL)
    res = grid.a
    west, north = grid.c, grid.f
    bounds = (west, north - rows * res, west + cols * res, north)
    with rasterio.Env(**terrain.GDAL_ENV):
        sources = open_sources(DSM_SOURCE, bounds)
        print(f"  reading DSM {cols}x{rows} @ {res:g}m")
        data, _ = merge(
            sources,
            bounds=bounds,
            res=res,
            nodata=terrain.NODATA,
            resampling=Resampling.average,
        )
    dsm = data[0].astype(np.float32)
    assert dsm.shape == (rows, cols), dsm.shape
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    np.save(cache, dsm)
    return dsm


# Trees are cut into tiles of this terrain level (1024m).
TILE_LEVEL = 6
# Crowns are found over each tile plus this margin, in samples, so the
# watershed doesn't stop at the tile's edge.
MARGIN = 16

# Canopy lower than this is shrubs, hedges, cars and fences, metres. The
# terrain's surface shades scrub.
MIN_HEIGHT = 3.0
# Taller is a crane, mast or glitch.
MAX_HEIGHT = 60.0
# Cached canopy heights are in these steps, metres, as u16.
CHM_STEP = 0.01
# Footprints are grown by this many samples, so eaves and walls go too.
BUILDING_DILATE = 1
# Smallest crown kept, in samples (4m² each).
MIN_CROWN = 2
# Canopy is rough; roofs, bridges, decks and stacked containers are smooth.
# Mean absolute Laplacian over a crown's upper half (its edge is a drop
# whatever it is), metres per sample².
MIN_ROUGHNESS = 0.6
# A crown's peak must top everything within this many samples, by height:
# (up to height m, radius). Bigger trees stand further apart.
PEAK_RADII = [(8.0, 1), (20.0, 2), (MAX_HEIGHT, 3)]
# Crowns spread no wider than this for their height (radius, m).
MAX_SPREAD = 0.6
MAX_RADIUS = 15.0

# The scene draws these landmarks itself (src/components/scene/landmarks/),
# by their export in sites.ts: (footprint, rotor) radii in m. Everything is
# cleared over the footprint (with the turbines' towers and nacelles, the
# lidar caught the blades: tall "trees" in a ring out to the rotor's tips),
# and canopy taller than BLADE_CLEAR over the rotor's sweep.
LANDMARKS = {
    "WEST_WIND": (8.0, 41.2 + 6),
    "MILL_CREEK": (8.0, 41.2 + 6),
    "BROOKLYN": (8.0, 22.0 + 6),
    "KAUKAU": (12.0, 0),
    "MT_VICTORIA": (6.0, 0),
    "PENCARROW": (6.0, 0),
    "PENCARROW_LOWER": (6.0, 0),
    "BARING_HEAD": (6.0, 0),
    "POINT_HALSWELL": (6.0, 0),
    # Queens Wharf's heritage cranes: their machinery houses and jibs.
    "LUFFING_CRANE": (10.0, 0),
    "TRIPOD_CRANE": (12.0, 0),
}
# Blades are smoothed into the canopy much lower than they stand (their tips
# pass 27 m up at the lowest), metres.
BLADE_CLEAR = 12.0
# A blade is a line a sample or two wide, its edges lower: they're cleared
# this many samples out from it.
BLADE_GROW = 2

# The scene draws Transpower's towers and lines itself too
# (src/components/scene/power/, from grid.ts), and the lidar caught those as
# well: the steelwork, and the conductors as ridges a sample or two wide
# from tower to tower, tall enough to pass for rows of trees. How far each
# of grid.ts's structure types reaches from its axis, m: (lines of 220 kV
# and up, the rest).
POWER_REACH = {
    "D": (8.5, 4.5),
    "T": (8.5, 4.5),
    "S": (8.0, 3.5),
    "DP": (2.5, 2.5),
    "SP": (2.5, 2.5),
    "PI": (4.5, 4.5),
}
POWER_HIGH_KV = 220
# A termination ("X") is a gantry in a switchyard, among busbars and
# breakers as tall as it: everything's cleared this far around it, m.
# (OpenStreetMap's substations are cleared whole, but don't take in all of
# Haywards.)
GANTRY_CLEAR = 22.0
# Everything's cleared this far past a tower's reach, and the canopy under
# a span is opened (below) this far past its conductors, m.
TOWER_MARGIN = 3.0
SPAN_MARGIN = 2.5
# Under a span only canopy at least this many samples across is kept: a
# conductor's ridge isn't, and the bush it crosses is.
SPAN_OPENING = 3
# Substations smaller than this are kiosks, not switchyards, m².
MIN_SUBSTATION = 400.0

# Fractions of each tile's trees, cumulative, stored as separate files: a
# distant tile only fetches the first.
BANDS = [1 / 64, 1 / 16, 1 / 4, 1]

# Height and radius steps for the packed u8s, metres.
HEIGHT_STEP = 0.25
RADIUS_STEP = 0.1


def canopy_height(dem, dsm):
    """Surface above ground, metres; 0 over sea, gaps and anything too tall."""
    land = (dem > 0.3) & (dsm != terrain.NODATA) & (dem != terrain.NODATA)
    chm = np.where(land, dsm - dem, 0).astype(np.float32)
    chm[(chm > MAX_HEIGHT) | (chm < 0)] = 0
    return chm


def landmark_sites():
    """(easting, northing, footprint, rotor) for each landmark in LANDMARKS."""
    sites = []
    for name, body in re.findall(r"export const (\w+)[^=]*= (\[.*?\]);", SITES_TS.read_text(), re.S):
        if name not in LANDMARKS:
            continue
        for e, n in re.findall(r"\[\s*([\d.]+),\s*([\d.]+),\s*-?[\d.]+\s*\]", body):
            sites.append((float(e), float(n), *LANDMARKS[name]))
    missing = set(LANDMARKS) - set(re.findall(r"export const (\w+)", SITES_TS.read_text()))
    if missing:
        raise SystemExit(f"no sites for {sorted(missing)} in {SITES_TS}")
    return sites


def clear_landmarks(chm, window, grid, sites):
    """Zero the canopy at the landmarks in a window of the tree grid, in place."""
    res = grid.a
    for east, north, footprint, rotor in sites:
        reach = max(footprint, rotor)
        # Sample (r, c) is centred at west + (c + 0.5) * res.
        c = (east - grid.c) / res - 0.5 - window[1].start
        r = (grid.f - north) / res - 0.5 - window[0].start
        r0, r1 = max(int(r - reach / res), 0), min(int(r + reach / res) + 2, chm.shape[0])
        c0, c1 = max(int(c - reach / res), 0), min(int(c + reach / res) + 2, chm.shape[1])
        if r1 <= r0 or c1 <= c0:
            continue
        rr, cc = np.ogrid[r0:r1, c0:c1]
        distance = np.hypot(rr - r, cc - c) * res
        patch = chm[r0:r1, c0:c1]
        blade = (distance <= rotor) & (patch > BLADE_CLEAR)
        if blade.any():
            blade = ndimage.binary_dilation(blade, iterations=BLADE_GROW) & (distance <= rotor)
        patch[(distance <= footprint) | blade] = 0


def power_grid():
    """
    Transpower's structures as landmark sites (easting, northing, footprint,
    no rotor), and the ground under each span: (corner points, bounds).
    """
    text = GRID_TS.read_text()
    # (easting, northing, reach), a gantry's reach None.
    structures = [
        (
            float(e),
            float(n),
            POWER_REACH[kind][0 if float(kv) >= POWER_HIGH_KV else 1] if kind != "X" else None,
        )
        for e, n, kind, kv in re.findall(
            r'^  \[([\d.]+), ([\d.]+), -?[\d.]+, [\d.]+, "(\w+)", ([\d.]+)\],$', text, re.M
        )
    ]
    spans = [
        (int(a), int(b))
        for a, b in re.findall(r"^  \[(\d+), (\d+), [\d.]+, -?[\d.]+\],$", text, re.M)
    ]
    if not structures or not spans:
        raise SystemExit(f"no structures or spans in {GRID_TS}")
    sites = [
        (e, n, GANTRY_CLEAR if reach is None else reach + TOWER_MARGIN, 0) for e, n, reach in structures
    ]
    corridors = []
    for a, b in spans:
        (ea, na, ra), (eb, nb, rb) = structures[a], structures[b]
        length = np.hypot(eb - ea, nb - na)
        # To a gantry, the conductors are as far apart as they left the tower.
        half = max(ra or 0, rb or 0) + SPAN_MARGIN
        # Across the span, to its left.
        ox, oy = -(nb - na) / length * half, (eb - ea) / length * half
        corners = [(ea + ox, na + oy), (eb + ox, nb + oy), (eb - ox, nb - oy), (ea - ox, na - oy)]
        xs, ys = zip(*corners)
        corridors.append((corners, (min(xs), min(ys), max(xs), max(ys))))
    return sites, corridors


def clear_wires(chm, window, grid, corridors):
    """
    Opens the canopy under the spans crossing a window of the tree grid, in
    place: what's narrower than SPAN_OPENING samples goes, down to whatever
    it stands on.
    """
    res = grid.a
    west = grid.c + window[1].start * res
    north = grid.f - window[0].start * res
    south = north - chm.shape[0] * res
    east = west + chm.shape[1] * res
    crossing = [
        ({"type": "Polygon", "coordinates": [corners + corners[:1]]}, 1)
        for corners, (w, s, e, n) in corridors
        if w < east and e > west and s < north and n > south
    ]
    if not crossing:
        return
    under = rasterize(
        crossing,
        out_shape=chm.shape,
        transform=grid * Affine.translation(window[1].start, window[0].start),
        dtype=np.uint8,
        all_touched=True,
    ).astype(bool)
    opened = ndimage.grey_opening(chm, size=(SPAN_OPENING, SPAN_OPENING))
    chm[under] = opened[under]


def tiles():
    """TILE_LEVEL tiles over the region with any land, from the level 5 mosaic."""
    x0, x1, y0, y1 = terrain.level_tile_range(REGION_LEVEL)
    coarse = np.load(terrain.CACHE_DIR / f"mosaic_{REGION_LEVEL}.npy", mmap_mode="r")
    shift = TILE_LEVEL - REGION_LEVEL
    cells = terrain.TILE_CELLS >> shift
    found = []
    for ty in range(y0 << shift, y1 << shift):
        for tx in range(x0 << shift, x1 << shift):
            r = (ty - (y0 << shift)) * cells + terrain.APRON
            c = (tx - (x0 << shift)) * cells + terrain.APRON
            if (coarse[r : r + cells + 1, c : c + cells + 1] > 0.3).any():
                found.append((tx, ty))
    return found


def tile_window(tx, ty):
    """A tile and its margin on the tree grid, clipped, as (rows, cols) slices."""
    grid, (rows, cols), _ = tree_grid()
    west, north, size = tile_bounds(tx, ty)
    res = grid.a
    c0 = int(round((west - grid.c) / res)) - MARGIN
    r0 = int(round((grid.f - north) / res)) - MARGIN
    n = int(round(size / res)) + 2 * MARGIN
    return (
        slice(max(r0, 0), min(r0 + n, rows)),
        slice(max(c0, 0), min(c0 + n, cols)),
    )


def in_core(window):
    _, _, (cr, cc) = tree_grid()
    rows, cols = np.load(terrain.CACHE_DIR / f"mosaic_{LEVEL}.npy", mmap_mode="r").shape
    return (
        window[0].start >= cr and window[0].stop <= cr + rows
        and window[1].start >= cc and window[1].stop <= cc + cols
    )


def chm_path(tx, ty):
    return CHM_DIR / f"{tx}_{ty}.npy"


_core = None


def chm_tile(tx, ty):
    """Canopy heights over a tile and its margin, and the window they cover."""
    global _core
    window = tile_window(tx, ty)
    if in_core(window):
        if _core is None:
            _core = (
                np.load(terrain.CACHE_DIR / f"mosaic_{LEVEL}.npy", mmap_mode="r"),
                read_dsm(),
            )
        _, _, (cr, cc) = tree_grid()
        local = (
            slice(window[0].start - cr, window[0].stop - cr),
            slice(window[1].start - cc, window[1].stop - cc),
        )
        dem, dsm = _core
        return canopy_height(np.array(dem[local]), np.array(dsm[local])), window
    return np.load(chm_path(tx, ty)).astype(np.float32) * CHM_STEP, window


_sources = {}


def _fetch_tile(tile):
    """Worker: fetch one tile's DEM and DSM and cache their difference."""
    tx, ty = tile
    grid, _, _ = tree_grid()
    window = tile_window(tx, ty)
    res = grid.a
    west = grid.c + window[1].start * res
    north = grid.f - window[0].start * res
    rows = window[0].stop - window[0].start
    cols = window[1].stop - window[1].start
    bounds = (west, north - rows * res, west + cols * res, north)
    layers = []
    with rasterio.Env(**terrain.GDAL_ENV):
        for source in (terrain.SOURCE, DSM_SOURCE):
            datasets = []
            for name in terrain.sheets_for(bounds):
                key = (source, name)
                if key not in _sources:
                    try:
                        _sources[key] = rasterio.open(f"{source}/{name}.tiff")
                    except rasterio.errors.RasterioIOError:
                        _sources[key] = None
                if _sources[key] is not None:
                    datasets.append(_sources[key])
            if not datasets:
                return tile
            data, _ = merge(
                datasets, bounds=bounds, res=res, nodata=terrain.NODATA, resampling=Resampling.average
            )
            layers.append(data[0].astype(np.float32))
    assert layers[0].shape == (rows, cols), layers[0].shape
    chm = canopy_height(*layers)
    np.save(chm_path(tx, ty), np.round(chm / CHM_STEP).astype(np.uint16))
    return tile


def fetch():
    """Caches the core's DSM, then every other tile's canopy heights."""
    read_dsm()
    CHM_DIR.mkdir(parents=True, exist_ok=True)
    missing = [
        (tx, ty) for tx, ty in tiles()
        if not in_core(tile_window(tx, ty)) and not chm_path(tx, ty).exists()
    ]
    print(f"  fetching {len(missing)} tiles")
    with ProcessPoolExecutor(WORKERS) as pool:
        for done, _ in enumerate(pool.map(_fetch_tile, missing), 1):
            if done % 20 == 0 or done == len(missing):
                print(f"  {done}/{len(missing)}")


def peaks(smooth, vegetation):
    """Local maxima of the smoothed canopy, the search radius by height."""
    found = np.zeros(smooth.shape, dtype=bool)
    lower = 0.0
    for upper, radius in PEAK_RADII:
        y, x = np.ogrid[-radius : radius + 1, -radius : radius + 1]
        footprint = x * x + y * y <= radius * radius + 0.5
        top = ndimage.maximum_filter(smooth, footprint=footprint, mode="nearest")
        band = (smooth >= lower) & (smooth < upper)
        found |= band & (smooth >= top) & vegetation
        lower = upper
    # Plateaus give several equal maxima: one peak per connected group.
    return ndimage.label(found, structure=np.ones((3, 3)))


def forest_window(forest, grid, window):
    """Sample the terrain's mapped forest polygons at canopy sample centres.
    Keep the finer classification so tracks and holes survive averaging.
    """
    w, _, _, n = terrain.LANDCOVER_BOUNDS
    step = terrain.LANDCOVER_RES / terrain.LANDCOVER_SUPERSAMPLE
    rows, cols = window
    u = grid.c + (np.arange(cols.start, cols.stop) + 0.5) * grid.a
    v = grid.f + (np.arange(rows.start, rows.stop) + 0.5) * grid.e
    x = np.floor((u - w) / step).astype(int)
    y = np.floor((n - v) / step).astype(int)
    h, width = forest.shape
    valid = ((y >= 0) & (y < h))[:, None] & ((x >= 0) & (x < width))
    return valid & forest[np.ix_(y.clip(0, h - 1), x.clip(0, width - 1))]


def crown_cover(shape, row, col, radii):
    """Union of crown discs at sample centres. Radii use grid units."""
    # Mark the two ends of each horizontal chord, then sweep each row.
    rows, cols = shape
    edges = np.zeros((rows, cols + 1), dtype=np.int32)
    centre = np.rint(row).astype(int)
    limit = int(np.ceil(radii.max(initial=0)))
    for j in range(-limit, limit + 1):
        y = centre + j
        remaining = radii ** 2 - (y - row) ** 2
        inside = (y >= 0) & (y < rows) & (remaining >= 0)
        reach = np.sqrt(remaining[inside])
        left = np.ceil(col[inside] - reach).astype(int).clip(0, cols)
        right = (np.floor(col[inside] + reach).astype(int) + 1).clip(0, cols)
        np.add.at(edges, (y[inside], left), 1)
        np.add.at(edges, (y[inside], right), -1)
    return np.cumsum(edges[:, :cols], axis=1, dtype=np.int32) > 0


def crowns(chm, buildings, forest=None):
    """
    Trees in a window: (row, col, height, radius) arrays, rows and cols as
    fractional samples (crown centroids).
    """
    smooth = ndimage.gaussian_filter(chm, 0.7)
    grown = ndimage.binary_dilation(buildings > 0, iterations=BUILDING_DILATE)
    vegetation = (chm > 0) & ~grown & (smooth >= MIN_HEIGHT)

    if forest is None:
        forest = np.zeros_like(vegetation)
    markers, count = peaks(smooth, vegetation)
    if not count:
        return None

    # Grow each peak down over the canopy it tops. (A background marker
    # would flood in over the canopy's edges, which are just as deep.)
    depth = np.clip((MAX_HEIGHT - smooth) * 100, 0, 65535).astype(np.uint16)
    basins = ndimage.watershed_ift(depth, markers.astype(np.int32))
    basins[~vegetation] = 0

    index = np.arange(1, count + 1)
    area = ndimage.sum_labels(np.ones_like(chm), basins, index)
    height = ndimage.maximum(smooth, basins, index)
    upper = smooth >= np.concatenate([[np.inf], height])[basins] * 0.5
    rough = ndimage.mean(np.abs(ndimage.laplace(chm)), np.where(upper, basins, 0), index)
    centre = np.array(ndimage.center_of_mass(np.ones_like(chm), basins, index)).reshape(-1, 2)

    keep = (area >= MIN_CROWN) & (rough >= MIN_ROUGHNESS)
    radius = np.sqrt(area * 4 / np.pi)
    radius = np.minimum(radius, np.minimum(height * MAX_SPREAD + 1, MAX_RADIUS))
    row, col = centre[keep].T
    height, radius = height[keep], radius[keep]

    # A watershed can contain a whole stand of scrub with only one local
    # maximum. Measure closure around its crowns, then sample the remaining
    # holes directly from the canopy. Leave isolated garden trees alone.
    closure = ndimage.uniform_filter(vegetation.astype(np.float32), size=7)
    r, c = np.rint(row).astype(int), np.rint(col).astype(int)
    # A basin can wrap around a roof or cross a clearing. If its centroid
    # lands there, put the trunk back at the basin's own canopy peak.
    outside = ~vegetation[r, c]
    if outside.any():
        y, x = np.nonzero(markers)
        peaks_at = np.empty((count + 1, 2), dtype=int)
        peaks_at[markers[y, x]] = np.column_stack([y, x])
        r[outside], c[outside] = peaks_at[index[keep][outside]].T
        row[outside], col[outside] = r[outside], c[outside]
    dense = np.clip((closure[r, c] - 0.4) / 0.5, 0, 1)
    radius = np.minimum(radius * (1 + 0.46 * dense), MAX_RADIUS)

    # Use the actual crown outlines to find uncovered LiDAR samples.
    # Mapped woodland also qualifies at a broken margin, but even there a
    # candidate needs a high, textured return clear of buildings.
    cover = crown_cover(chm.shape, row, col, radius / 2)
    gap = ndimage.distance_transform_edt(~cover) * 2 if cover.any() else np.full(chm.shape, 8.0)
    texture = ndimage.uniform_filter(np.abs(ndimage.laplace(chm)), size=5)
    stand = (closure >= 0.6) | (forest & (closure >= 0.32))
    possible = (
        vegetation & stand & (chm >= MIN_HEIGHT)
        & (texture >= MIN_ROUGHNESS) & (gap >= 2.8)
    )
    score = np.where(possible, np.minimum(gap, 8) + np.minimum(smooth, 22) * 0.28, 0)
    # Low bush has smaller crowns, so it needs closer peaks to join up.
    neighbourhood = np.where(smooth < 9, ndimage.maximum_filter(score, size=3),
                             ndimage.maximum_filter(score, size=5))
    high = possible & (score == neighbourhood)
    extra, count = ndimage.label(high)
    if count:
        # Pick one peak per plateau without sorting every pixel in the tile.
        y, x = np.nonzero(high)
        _, first = np.unique(extra[y, x], return_index=True)
        y, x = y[first], x[first]
        h = smooth[y, x]
        reach = np.minimum(np.clip(gap[y, x] + 2, 4, 7), h * 0.75 + 1.5)
        # Keep crowns inside the stand at the edges of clearings.
        reach *= np.clip(closure[y, x] + 0.3, 0.65, 1)
        row, col = np.r_[row, y], np.r_[col, x]
        height, radius = np.r_[height, h], np.r_[radius, reach]
    return (row, col, height, radius) if len(row) else None


# The terrain build only fetched building ways; multipolygon buildings (the
# stadium's ring of stands, big sheds) are relations.
OSM_BUILDING_RELATIONS_QUERY = """
[out:json][timeout:300][bbox:{s},{w},{n},{e}];
relation["building"];
out geom qt;
"""


def building_relations():
    """Rings in NZTM for each multipolygon building."""
    shapes = []
    for element in terrain.osm_elements("osm_building_relations", OSM_BUILDING_RELATIONS_QUERY):
        ways = [
            [(p["lon"], p["lat"]) for p in member["geometry"]]
            for member in element.get("members", [])
            if member["type"] == "way" and member.get("geometry")
        ]
        rings = [terrain.to_nztm(r) for r in terrain.stitch(ways) if len(r) >= 4]
        if rings:
            shapes.append((terrain.BUILDING, rings))
    return shapes


def footprints(grid, shape):
    """
    1 where an OSM or LINZ building covers a grid sample. Multipolygon
    rings combine even-odd: they come in no particular order, so the first
    isn't necessarily the outer one (the terrain's mask fills a stadium's
    pitch and leaves its stands).
    """
    mask = np.zeros(shape, dtype=np.uint8)
    simple = [
        ({"type": "Polygon", "coordinates": rings}, 1)
        for cls, rings in terrain.land_shapes()
        if cls == terrain.BUILDING and len(rings) == 1
    ]
    rasterize(simple, out=mask, transform=grid)
    for cls, rings in terrain.osm_shapes() + building_relations():
        if cls != terrain.BUILDING or len(rings) == 1:
            continue
        w, s, e, n = (
            min(x for ring in rings for x, _ in ring),
            min(y for ring in rings for _, y in ring),
            max(x for ring in rings for x, _ in ring),
            max(y for ring in rings for _, y in ring),
        )
        window = window_from_bounds(w, s, e, n, grid).round_offsets().round_lengths()
        r0, c0 = max(window.row_off - 1, 0), max(window.col_off - 1, 0)
        r1 = min(window.row_off + window.height + 1, shape[0])
        c1 = min(window.col_off + window.width + 1, shape[1])
        if r1 <= r0 or c1 <= c0:
            continue
        count = rasterize(
            [({"type": "Polygon", "coordinates": [ring]}, 1) for ring in rings],
            out_shape=(r1 - r0, c1 - c0),
            transform=grid * Affine.translation(c0, r0),
            dtype=np.uint8,
            merge_alg=MergeAlg.add,
        )
        mask[r0:r1, c0:c1] |= (count % 2).astype(np.uint8)
    return mask


def port_yards(grid, shape):
    """
    1 over port yards: stacked containers and log piles stand as tall as
    trees, and the scene has its own containers there.
    """
    mask = np.zeros(shape, dtype=np.uint8)
    yards = []
    for element in terrain.osm_elements("osm", terrain.OSM_QUERY):
        if element["type"] != "way" or element.get("tags", {}).get("industrial") != "port":
            continue
        points = [(p["lon"], p["lat"]) for p in element.get("geometry", [])]
        if len(points) >= 4 and points[0] == points[-1]:
            yards.append(({"type": "Polygon", "coordinates": [terrain.to_nztm(points)]}, 1))
    if yards:
        rasterize(yards, out=mask, transform=grid)
    return mask


# Highway lanes, m, as build_roads.mjs has them, and how far past the
# outer lanes a deck is cleared: its shoulder and parapet, and a sample.
# Elsewhere the lanes are cleared, and a little past them.
HIGHWAY_LANE = 3.5
HIGHWAY_TOWN_LANE = 3.2
DECK_MARGIN = 4.0
LANE_MARGIN = 1.0


def highway_lanes(grid, shape):
    """
    1 over the highways' lanes out of their tunnels. Nothing grows there:
    what the lidar finds over them is a sign gantry or a bridge, and the
    scene draws both. Wider over the highways' bridges and the approaches
    lifted with them: a deck's edge is a drop of its whole height, as rough
    as any crown.
    """
    mask = np.zeros(shape, dtype=np.uint8)
    if not ROADS_JSON.exists():
        print(f"  no {ROADS_JSON.name}: the highways' lanes aren't cleared")
        return mask
    roads = json.loads(ROADS_JSON.read_text())
    bridge = roads["flags"]["bridge"]
    tunnel = roads["flags"]["tunnel"]
    strips = []
    for carriageway in roads["carriageways"].values():
        points = np.array(carriageway["points"]).reshape(-1, 3)[:, :2]
        lifted = np.zeros(len(points), dtype=bool)
        for first, *under in carriageway.get("ground", []):
            lifted[first : first + len(under)] = True
        spans = carriageway["spans"]
        for k, (start, _, lanes, flags, limit) in enumerate(spans):
            end = spans[k + 1][0] if k + 1 < len(spans) else len(points)
            if flags & tunnel:
                continue
            lane_half = lanes * (HIGHWAY_LANE if limit > 50 else HIGHWAY_TOWN_LANE) / 2
            for i in range(start, min(end, len(points) - 1)):
                deck = flags & bridge or (lifted[i] and lifted[i + 1])
                half = lane_half + (DECK_MARGIN if deck else LANE_MARGIN)
                (ea, na), (eb, nb) = points[i], points[i + 1]
                length = np.hypot(eb - ea, nb - na)
                if length < 1e-6:
                    continue
                # Along a little past each end, so bends leave no gaps.
                ax, ay = (eb - ea) / length * 2, (nb - na) / length * 2
                ox, oy = -(nb - na) / length * half, (eb - ea) / length * half
                corners = [
                    (ea - ax + ox, na - ay + oy),
                    (eb + ax + ox, nb + ay + oy),
                    (eb + ax - ox, nb + ay - oy),
                    (ea - ax - ox, na - ay - oy),
                ]
                strips.append(({"type": "Polygon", "coordinates": [corners + corners[:1]]}, 1))
    if strips:
        rasterize(strips, out=mask, transform=grid, all_touched=True)
    return mask


# How far from a railway bridge's centreline its deck is cleared, m: a
# double track, its parapets and beams, and a sample. A guess.
RAIL_BRIDGE_HALF = 7.0


def rail_bridges(grid, shape):
    """
    1 over the railway's bridges, abutment to abutment: their beams and
    parapets are a drop as rough as any crown, and the council's models
    of them are drawn as decks.
    """
    mask = np.zeros(shape, dtype=np.uint8)
    if not RAIL_JSON.exists():
        print(f"  no {RAIL_JSON.name}: the railway's bridges aren't cleared")
        return mask
    rail = json.loads(RAIL_JSON.read_text())
    nodes = np.array(rail["nodes"]).reshape(-1, 3)[:, :2]
    bridge = rail["flags"]["bridge"]
    strips = []
    for flags, *points in rail["ways"]:
        if not flags & bridge:
            continue
        for (ea, na), (eb, nb) in zip(nodes[points[:-1]], nodes[points[1:]]):
            length = np.hypot(eb - ea, nb - na)
            if length < 1e-6:
                continue
            # Along a little past each end, so bends leave no gaps.
            ax, ay = (eb - ea) / length * 2, (nb - na) / length * 2
            ox = -(nb - na) / length * RAIL_BRIDGE_HALF
            oy = (eb - ea) / length * RAIL_BRIDGE_HALF
            corners = [
                (ea - ax + ox, na - ay + oy),
                (eb + ax + ox, nb + ay + oy),
                (eb + ax - ox, nb + ay - oy),
                (ea - ax - ox, na - ay - oy),
            ]
            strips.append(({"type": "Polygon", "coordinates": [corners + corners[:1]]}, 1))
    if strips:
        rasterize(strips, out=mask, transform=grid, all_touched=True)
    return mask


OSM_SUBSTATIONS_QUERY = """
[out:json][timeout:300][bbox:{s},{w},{n},{e}];
way["power"="substation"];
out geom qt;
"""


def substations(grid, shape):
    """
    1 over substations' switchyards: busbars, gantries and transformers
    stand as tall as trees, and as rough.
    """
    mask = np.zeros(shape, dtype=np.uint8)
    yards = []
    for element in terrain.osm_elements("osm_substations", OSM_SUBSTATIONS_QUERY):
        points = terrain.to_nztm([(p["lon"], p["lat"]) for p in element.get("geometry", [])])
        if len(points) < 4 or points[0] != points[-1]:
            continue
        xs, ys = np.array(points).T
        area = abs(np.dot(xs[:-1], ys[1:]) - np.dot(xs[1:], ys[:-1])) / 2
        if area >= MIN_SUBSTATION:
            yards.append(({"type": "Polygon", "coordinates": [points]}, 1))
    if yards:
        rasterize(yards, out=mask, transform=grid)
    return mask


def tile_bounds(tx, ty):
    """NZTM west and north edges, and size, of a TILE_LEVEL tile."""
    rw, _, _, rn = terrain.root_bounds()
    size = terrain.tile_size(TILE_LEVEL)
    return rw + tx * size, rn - ty * size, size


def terrain_ground(east, north):
    """
    The published terrain's height at each point: bilinear in the finest
    level's mosaic covering it, as the terrain's drawn. Sea samples count as
    0, as trees on the shore stand on land.
    """
    ground = np.full(len(east), np.nan, dtype=np.float32)
    for level in sorted({l for l, _ in terrain.REGIONS}, reverse=True):
        todo = np.isnan(ground)
        if not todo.any():
            break
        heights = np.load(terrain.CACHE_DIR / f"mosaic_{level}.npy", mmap_mode="r")
        grid, (rows, cols) = terrain.level_grid(level)
        # Sample centres: column c is at west + (c + 0.5) * res.
        u = (east[todo] - grid.c) / grid.a - 0.5
        v = (grid.f - north[todo]) / grid.a - 0.5
        inside = (u >= 0) & (u < cols - 1) & (v >= 0) & (v < rows - 1)
        i = np.floor(u[inside]).astype(int)
        j = np.floor(v[inside]).astype(int)
        fu = (u[inside] - i).astype(np.float32)
        fv = (v[inside] - j).astype(np.float32)

        def at(dj, di):
            return np.maximum(np.asarray(heights[j + dj, i + di], dtype=np.float32), 0)

        top = at(0, 0) * (1 - fu) + at(0, 1) * fu
        bottom = at(1, 0) * (1 - fu) + at(1, 1) * fu
        found = np.flatnonzero(todo)[inside]
        ground[found] = top * (1 - fv) + bottom * fv
    return ground


def add_gardens(found, samples, chm, built, r0, c0, res):
    """Map the 1m garden pixels onto the coarser, padded canopy window."""
    if samples is None:
        return found
    heights, green, allowed = samples
    offset = (np.arange(len(heights)) + 0.5) / res
    at = np.ix_(np.rint(r0 + offset).astype(int), np.rint(c0 + offset).astype(int))
    # Preserve infrastructure, landmark and wire clearances from the main pass.
    available = allowed & (built[at] == 0) & (chm[at] > 0)
    if found is not None:
        row, col, _, radius = found
        available &= ~crown_cover(
            heights.shape, (row - r0) * res - 0.5, (col - c0) * res - 0.5, radius
        )
    y, x, h, r = gardens.garden_peaks(heights, green, available)
    if not len(y):
        return found
    extra = (r0 + offset[y], c0 + offset[x], h, r)
    return extra if found is None else tuple(np.r_[a, b] for a, b in zip(found, extra))


# Small trees missing from the canopy survey along Waitangi Stream and
# the edge of the field. Metres east and south of NZTM (1749000, 5428000)
# as in waitangi/plan.ts, followed by estimated height and crown radius.
WAITANGI = np.array([
    (390, 560, 3, 1.5), (394, 562, 3, 1.4), (397, 558, 3.75, 1.9),
    (403, 556, 3, 1.6), (408, 555, 3.75, 1.9), (413, 555, 4.25, 2.1),
    (417, 554, 4.25, 2.1), (410, 560, 3.75, 1.9), (406, 562, 4, 2),
    (391, 566, 2.75, 1.4), (392, 570, 3.75, 1.9), (393, 576, 4.5, 2.3),
    (395, 580, 3.25, 1.6), (397, 583, 3.25, 1.6), (401, 573, 3.5, 1.7),
    (408, 608, 3.75, 1.9), (403, 613, 3, 1.5), (404, 621, 4.25, 2.1),
    (399, 627, 3.5, 1.8), (400, 647, 4, 2),
    (340, 538, 3.5, 1.8), (342, 566, 4.5, 2.3), (344, 588, 3.75, 1.8),
    (336, 519, 3, 1.5), (337, 510, 3.75, 1.8),
])


def add_waitangi(west, north, size, east, south, height, radius):
    """Include the park planting before sampling ground and ordering the bands."""
    x, z, h, r = WAITANGI.T
    e, n = 1749000 + x, 5428000 - z
    inside = (e >= west) & (e < west + size) & (n <= north) & (n > north - size)
    if not inside.any():
        return east, south, height, radius

    # Defer to surveyed crowns if a newer scan picks up these trees.
    keep = []
    for i in np.flatnonzero(inside):
        distance = np.hypot(east - e[i], south - n[i])
        if not np.any(distance <= np.maximum(radius, r[i])):
            keep.append(i)
    return np.r_[east, e[keep]], np.r_[south, n[keep]], np.r_[height, h[keep]], np.r_[radius, r[keep]]


def build():
    fetch()
    grid, (rows, cols), _ = tree_grid()
    print(f"  footprints over {cols}x{rows}")
    built = footprints(grid, (rows, cols))
    built |= port_yards(grid, (rows, cols))
    built |= substations(grid, (rows, cols))
    built |= highway_lanes(grid, (rows, cols))
    built |= rail_bridges(grid, (rows, cols))
    towers, corridors = power_grid()
    sites = landmark_sites() + towers
    print(f"  clearing {len(sites)} landmarks and towers, and under {len(corridors)} spans")
    yards = gardens.Gardens(terrain.road_lines(), RAIL_JSON)
    forest = terrain.landcover_classes() == terrain.FOREST
    canopy = np.zeros((rows, cols), dtype=np.uint8)
    res = grid.a
    # Sample centres: column c is at west + (c + 0.5) * res.
    west0, north0 = grid.c, grid.f

    found_tiles = []
    total_trees = 0
    total_bytes = 0
    row = None
    for tx, ty in sorted(tiles(), key=lambda t: (t[1], t[0])):
        if row is not None and ty != row:
            print(f"  row {row}: {total_trees} trees, {total_bytes / 1e6:.1f}MB")
        row = ty
        chm, window = chm_tile(tx, ty)
        clear_landmarks(chm, window, grid, sites)
        clear_wires(chm, window, grid, corridors)
        tile_built = built[window]
        west, north, size = tile_bounds(tx, ty)

        # Cover over the tile itself, for the land cover map: its samples
        # from the one on its north-west corner.
        n = int(size / res)
        r = int((north0 - north) / res)
        c = int((west - west0) / res)
        rs = slice(max(r, 0), min(r + n, rows))
        cs = slice(max(c, 0), min(c + n, cols))
        local = (
            slice(rs.start - window[0].start, rs.stop - window[0].start),
            slice(cs.start - window[1].start, cs.stop - window[1].start),
        )
        canopy[rs, cs] = (chm[local] >= MIN_HEIGHT) & (tile_built[local] == 0)

        found = crowns(chm, tile_built, forest_window(forest, grid, window))
        samples = yards.samples(tx, ty, west, north, int(size))
        found = add_gardens(found, samples, chm, tile_built, r - window[0].start, c - window[1].start, res)
        if found is None:
            continue
        rws, col, height, radius = found
        east = west0 + (col + window[1].start + 0.5) * res
        south = north0 - (rws + window[0].start + 0.5) * res
        inside = (east >= west) & (east < west + size) & (south <= north) & (south > north - size)
        if not inside.any():
            continue
        east, south, height, radius = east[inside], south[inside], height[inside], radius[inside]
        east, south, height, radius = add_waitangi(west, north, size, east, south, height, radius)
        ground = terrain_ground(east, south)

        # Weighted random order (Efraimidis-Spirakis), by crown area: any
        # prefix is an even thinning that favours the big trees.
        rng = np.random.default_rng(tx * 7919 + ty)
        key = rng.random(len(east)) ** (1 / np.maximum(radius * radius, 0.1))
        order = np.argsort(-key)
        east, south, height, radius, ground = (
            a[order] for a in (east, south, height, radius, ground)
        )

        packed = np.empty((len(east), 4), dtype=np.uint16)
        packed[:, 0] = np.round((east - west) / size * 65535)
        packed[:, 1] = np.round((north - south) / size * 65535)
        packed[:, 2] = np.clip(np.round((ground + terrain.OFFSET) * terrain.SCALE), 0, 65535)
        h = np.clip(np.round(height / HEIGHT_STEP), 0, 255).astype(np.uint16)
        r = np.clip(np.round(radius / RADIUS_STEP), 0, 255).astype(np.uint16)
        packed[:, 3] = (h << 8) | r

        count = len(packed)
        start = 0
        for band, fraction in enumerate(BANDS):
            end = band_end(count, fraction)
            if end > start:
                path = OUT_DIR / str(band) / str(tx) / f"{ty}.bin"
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(packed[start:end].tobytes())
                total_bytes += (end - start) * 8
            start = end
        found_tiles.append([
            tx, ty, count,
            round(float(ground.min()), 1), round(float(ground.max()), 1),
            round(float(height.max()), 1),
        ])
        total_trees += count
    print(f"  row {row}: {total_trees} trees, {total_bytes / 1e6:.1f}MB")

    manifest = {
        "attribution": "LINZ LiDAR 1m DSM and DEM and 2025 aerial photography (CC BY 4.0), OpenStreetMap (ODbL)",
        "origin": list(terrain.ORIGIN),
        "rootSize": terrain.ROOT_SIZE,
        "level": TILE_LEVEL,
        "bands": BANDS,
        "encoding": {
            "ground": {"offset": terrain.OFFSET, "scale": terrain.SCALE},
            "heightStep": HEIGHT_STEP,
            "radiusStep": RADIUS_STEP,
        },
        # [x, y, count, minGround, maxGround, maxHeight]
        "tiles": found_tiles,
    }
    with open(OUT_DIR / "manifest.json", "w") as f:
        json.dump(manifest, f, separators=(",", ":"))
    print(f"total {total_trees} trees, {len(found_tiles)} tiles, {total_bytes / 1e6:.1f}MB")
    del built
    canopy_cover(canopy, grid)


# Canopy is averaged to this many samples per side before resampling to the
# land cover grid, to keep the temporaries small.
COVER_BLOCK = 4


def cover_map(canopy, grid):
    """Share of each land cover texel where `canopy` (on the tree grid) is set."""
    k = COVER_BLOCK
    rows, cols = (canopy.shape[0] // k) * k, (canopy.shape[1] // k) * k
    blocks = np.zeros((rows // k, cols // k), dtype=np.float32)
    # In strips: the whole region at once is a few GB of temporaries.
    for r0 in range(0, rows, 1024):
        strip = canopy[r0 : min(r0 + 1024, rows), :cols].astype(np.float32)
        blocks[r0 // k : (r0 + strip.shape[0]) // k] = strip.reshape(-1, k, cols // k, k).mean(axis=(1, 3))

    w, s, e, n = terrain.LANDCOVER_BOUNDS
    res = terrain.LANDCOVER_RES
    out = np.zeros((round((n - s) / res), round((e - w) / res)), dtype=np.float32)
    reproject(
        source=blocks,
        destination=out,
        src_transform=grid * Affine.scale(k),
        src_crs=CRS_NZTM,
        dst_transform=from_origin(w, n, res, res),
        dst_crs=CRS_NZTM,
        resampling=Resampling.average,
        src_nodata=None,
        dst_nodata=0,
    )
    return out


def canopy_cover(canopy, grid):
    """Share of each land cover texel under canopy, cached for the terrain's landcover step."""
    out = cover_map(canopy, grid)
    np.save(CACHE_DIR / "canopy.npy", out)
    print(f"  canopy cover {out.shape[1]}x{out.shape[0]}, {out.mean():.1%} of the land cover map")


# Scrub: canopy from this high up to MIN_HEIGHT, the gorse, flax, mānuka
# and hedges under the trees' threshold. Lower is long pasture, kerbs and
# noise.
SCRUB_MIN = 1.0
# Scrub shares are stored in this many steps: the shrubs scattered from them
# don't need finer, and the PNG is a third smaller.
SCRUB_LEVELS = 16


def build_scrub():
    """
    Share of each land cover texel under scrub (public/trees/scrub.png, on
    the terrain's land cover grid), retained for the grazing mask. For the
    observed plants drawn in the scene see build_shrubs.py.
    """
    grid, (rows, cols), _ = tree_grid()
    built = footprints(grid, (rows, cols))
    built |= port_yards(grid, (rows, cols))
    built |= substations(grid, (rows, cols))
    built |= highway_lanes(grid, (rows, cols))
    built |= rail_bridges(grid, (rows, cols))
    towers, corridors = power_grid()
    sites = landmark_sites() + towers
    scrub = np.zeros((rows, cols), dtype=np.uint8)
    res = grid.a
    west0, north0 = grid.c, grid.f
    for tx, ty in sorted(tiles(), key=lambda t: (t[1], t[0])):
        chm, window = chm_tile(tx, ty)
        clear_landmarks(chm, window, grid, sites)
        clear_wires(chm, window, grid, corridors)
        west, north, size = tile_bounds(tx, ty)
        n = int(size / res)
        r = int((north0 - north) / res)
        c = int((west - west0) / res)
        rs = slice(max(r, 0), min(r + n, rows))
        cs = slice(max(c, 0), min(c + n, cols))
        local = (
            slice(rs.start - window[0].start, rs.stop - window[0].start),
            slice(cs.start - window[1].start, cs.stop - window[1].start),
        )
        low = chm[local]
        scrub[rs, cs] = (low >= SCRUB_MIN) & (low < MIN_HEIGHT) & (built[rs, cs] == 0)
    del built
    out = cover_map(scrub, grid)
    step = 255 / (SCRUB_LEVELS - 1)
    image = np.round(np.round(np.clip(out, 0, 1) * (SCRUB_LEVELS - 1)) * step).astype(np.uint8)
    Image.fromarray(image, "L").save(OUT_DIR / "scrub.png", optimize=True)
    size = (OUT_DIR / "scrub.png").stat().st_size
    print(f"  scrub {out.shape[1]}x{out.shape[0]}, {out.mean():.1%} of the land cover map, {size / 1e6:.1f}MB")


def band_end(count, fraction):
    """Index after a band's last tree. Must match the client."""
    return min(count, int(np.ceil(count * fraction)))


def main():
    if sys.argv[1:] == ["fetch"]:
        fetch()
        return
    if sys.argv[1:] == ["scrub"]:
        build_scrub()
        return
    build()


if __name__ == "__main__":
    main()

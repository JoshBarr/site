"""What the ground is off the streets in the central city: paving, asphalt,
lawns and beds, to half a metre, for the terrain to be toned by. The rest of the
city's is build_suburb_yards.py's, by the same rules (ground_tones.py).

Run with .venv-terrain/bin/python -I scripts/terrain/build_yards.py, then
npx jiti scripts/terrain/packYards.ts to compress the two.

The land cover map has all of it as one thing, town, at 23 m. Here OpenStreetMap
has where the paths, squares, car parks, lawns and beds are; LINZ's aerial photo
of 2025 how pale the paving is, and where there's grass nobody mapped; and its
lidar what's a tree, which hides what's under it. The traced squares
(scripts/cities/wellington/squares/plans) go over all that.

Writes .cache/yards/yards.npy: tone, lawn and cover, from the north west.
"""

import json
import os
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
import shapely as g
from rasterio.windows import from_bounds

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ground_tones import ORIGIN, Found, Patch, read, traced  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache/yards"
PLANS = ROOT / "scripts/cities/wellington/squares/plans"
PAVING = ROOT / "scripts/cities/wellington/waterfront/paving.json"
STREETS = ROOT / ".cache/traffic/wellington"

# Metres east and north of the waterfront's origin. Kelburn Park and
# Tinakori Road to the foot of Mount Victoria, and Vivian Street to Thorndon.
WEST, SOUTH, EAST, NORTH = -956, -1152, 868, 1216
CELL = 0.5
SHAPE = round((NORTH - SOUTH) / CELL), round((EAST - WEST) / CELL)
# What a tone of 255 is, as an albedo.
PALEST = 0.3

AERIAL = (
    "/vsicurl/https://nz-imagery.s3.ap-southeast-2.amazonaws.com/"
    "wellington/wellington_2025_0.075m/rgb/2193/BQ31_1000_{:02}{:02}.tiff"
)
LIDAR = (
    "/vsicurl/https://nz-elevation.s3.ap-southeast-2.amazonaws.com/"
    "new-zealand/new-zealand/{}_1m/2193/BQ31.tiff"
)
QUERY = """
[out:json][timeout:90][bbox:-41.3010,174.7660,-41.2735,174.7905];
(
  nwr["amenity"="parking"];
  way["highway"~"^(service|footway|path|pedestrian|steps|cycleway|living_street)$"];
  relation["highway"="pedestrian"];
  nwr["area:highway"];
  nwr["landuse"~"^(grass|flowerbed|village_green|recreation_ground)$"];
  nwr["leisure"~"^(garden|park|pitch|playground)$"];
  nwr["natural"~"^(scrub|wood|shrubbery|grassland)$"];
);
out tags geom;
"""
os.environ.update(
    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
    CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tiff",
    GDAL_HTTP_TIMEOUT="40",
)


def cached(name, make):
    path = CACHE / (name + ".npy")
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        np.save(path, make())
    return np.load(path)


def aerial():
    """The photo, half a metre a pixel. Its sheets are 480 m by 720 m."""
    out = np.zeros((*SHAPE, 3), np.uint8)
    w, e = ORIGIN[0] + WEST, ORIGIN[0] + EAST
    s, n = ORIGIN[1] + SOUTH, ORIGIN[1] + NORTH

    def load(place):
        row, col = place
        left, top = 1748800 + (col - 36) * 480, 5427600 - (row - 21) * 720
        a, b = max(w, left), min(e, left + 480)
        d, t = max(s, top - 720), min(n, top)
        if a >= b or d >= t:
            return
        size = round((t - d) / CELL), round((b - a) / CELL)
        with rasterio.open(AERIAL.format(row, col)) as f:
            part = f.read(
                (1, 2, 3), window=from_bounds(a, d, b, t, f.transform),
                out_shape=(3, *size), resampling=rasterio.enums.Resampling.average,
            ).transpose(1, 2, 0)
        y, x = round((n - t) / CELL), round((a - w) / CELL)
        out[y : y + size[0], x : x + size[1]] = part

    rows = range(21 + int((5427600 - n) // 720), 22 + int((5427600 - s) // 720))
    cols = range(36 + int((w - 1748800) // 480), 37 + int((e - 1748800) // 480))
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(load, [(r, c) for r in rows for c in cols]))
    return out


def canopy():
    """How far what's there stands over the ground, m, off the 1 m lidar."""
    box = (*(ORIGIN + [WEST, SOUTH]), *(ORIGIN + [EAST, NORTH]))

    def read(kind):
        with rasterio.open(LIDAR.format(kind)) as f:
            return f.read(1, window=from_bounds(*box, f.transform), out_shape=SHAPE)

    with ThreadPoolExecutor(2) as pool:
        top, ground = pool.map(read, ("dsm", "dem"))
    return (top - ground).astype(np.float32).clip(0, 90)


def mapped():
    path = CACHE / "osm.json"
    if not path.exists():
        request = urllib.request.Request(
            "https://overpass-api.de/api/interpreter",
            data=urllib.parse.urlencode({"data": QUERY}).encode(),
            headers={"User-Agent": "city-model-script/1.0"},
        )
        with urllib.request.urlopen(request, timeout=100) as response:
            path.write_bytes(response.read())
    return json.loads(path.read_text())["elements"]


def streets():
    """The council's seal, and its footpaths back to what's behind them."""
    sys.path.insert(0, str(ROOT / "scripts/traffic/wellington"))
    from model import ORIGIN as CITY

    move = lambda xy: xy + CITY - ORIGIN
    seal = g.transform(g.from_wkb((STREETS / "seal.wkb").read_bytes()), move)
    walks = np.load(STREETS / "walks.npz")
    xy, out, a, b = move(walks["xy"]), walks["normal"] * walks["end"][:, None], walks["a"], walks["b"]
    near = (xy[a] > [WEST, SOUTH]).all(axis=1) & (xy[a] < [EAST, NORTH]).all(axis=1)
    a, b = a[near], b[near]
    strips = g.polygons(np.stack([xy[a], xy[b], xy[b] + out[b], xy[a] + out[a]], axis=1))
    return seal, strips


def sheets():
    """What's in the traced quays' and squares' plans, in order."""
    plans = [json.loads(path.read_text())["areas"] for path in sorted(PLANS.glob("*.json"))]
    quays = json.loads(PAVING.read_text())
    return [own for sheet in (quays["north"], quays["south"], quays["freyberg"], *plans) for own in sheet]


def main():
    photo = cached("aerial", aerial).astype(np.float32) / 255
    tall = cached("canopy", canopy)
    patch = Patch(WEST, NORTH, SHAPE, CELL)
    seal, strips = streets()
    tone, lawn, cover = read(patch, photo, tall, Found(mapped()), [seal], strips)
    traced(patch, sheets(), tone, lawn, cover)
    rough = lambda own: np.rint(np.clip(own, 0, 1) * 255).astype(np.uint8)
    out = np.stack([rough(tone / PALEST), rough(lawn), rough(cover)], axis=-1)
    np.save(CACHE / "yards.npy", out)
    (CACHE / "yards.json").write_text(json.dumps({
        "west": int(ORIGIN[0] + WEST), "north": int(ORIGIN[1] + NORTH), "cell": CELL,
        "width": SHAPE[1], "height": SHAPE[0], "palest": PALEST,
    }))
    print(f"{lawn.mean():.1%} lawn, {cover.mean():.1%} covered")


if __name__ == "__main__":
    main()

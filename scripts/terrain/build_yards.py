"""What the ground is off the streets in the central city: paving, asphalt,
lawns and beds, to half a metre, for the terrain to be toned by.

Run with .venv-terrain/bin/python -I scripts/terrain/build_yards.py, then
npx jiti scripts/terrain/packYards.ts to compress it.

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
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import transform
from rasterio.windows import from_bounds
from scipy import ndimage as nd
from shapely.ops import polygonize, unary_union

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache/yards"
PLANS = ROOT / "scripts/cities/wellington/squares/plans"
PAVING = ROOT / "scripts/cities/wellington/waterfront/paving.json"
STREETS = ROOT / ".cache/traffic/wellington"

# Metres east and north of the waterfront's origin, in NZTM. Kelburn Park and
# Tinakori Road to the foot of Mount Victoria, and Vivian Street to Thorndon.
ORIGIN = np.array([1749000, 5428000])
WEST, SOUTH, EAST, NORTH = -956, -1152, 868, 1216
CELL = 0.5
SHAPE = round((NORTH - SOUTH) / CELL), round((EAST - WEST) / CELL)
# What a tone of 255 is, as an albedo.
PALEST = 0.3

# Albedos. The streets' seal is 0.088 and their footpaths 0.12 to 0.17, so these
# are of a piece with them.
ASPHALT, CONCRETE, PAVERS, SOIL, GRAVEL, TIMBER = 0.085, 0.15, 0.14, 0.045, 0.13, 0.11
FOOTPATH = 0.15
DARKEST, LIGHTEST = 0.06, 0.2
SURFACES = {
    "asphalt": ASPHALT, "concrete": CONCRETE, "concrete:plates": CONCRETE,
    "paving_stones": PAVERS, "sett": PAVERS, "bricks": 0.11, "brick": 0.11,
    "gravel": GRAVEL, "fine_gravel": GRAVEL, "compacted": GRAVEL, "wood": TIMBER,
    "dirt": 0.09, "ground": 0.09, "unpaved": 0.11, "tartan": 0.08, "woodchips": 0.07,
}
# How wide a way is that doesn't say, m.
WIDTHS = {"footway": 2, "path": 1.5, "steps": 2.2, "pedestrian": 4, "service": 4, "cycleway": 2.5, "living_street": 5}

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


def local(points):
    lon, lat = [p["lon"] for p in points], [p["lat"] for p in points]
    return np.column_stack(transform("EPSG:4326", "EPSG:2193", lon, lat)) - ORIGIN


def area(item):
    """The ground a mapped thing covers, or none if it's a line."""
    if item["type"] == "way":
        points = item.get("geometry", [])
        if len(points) > 3 and points[0] == points[-1]:
            return g.Polygon(local(points)).buffer(0)
        return None
    roles = {"outer": [], "inner": []}
    for member in item.get("members", []):
        if member["type"] == "way" and len(member.get("geometry", [])) > 1:
            roles.setdefault(member["role"], []).append(g.LineString(local(member["geometry"])))
    rings = [unary_union(list(polygonize(unary_union(roles[k])))) if roles[k] else g.Polygon() for k in ("outer", "inner")]
    return rings[0].difference(rings[1])


def number(text, otherwise):
    try:
        return float(text)
    except (TypeError, ValueError):
        return otherwise


def paint(shapes, kind=np.uint8):
    shapes = [(s, v) for s, v in shapes if s is not None and not s.is_empty]
    if not shapes:
        return np.zeros(SHAPE, kind)
    return rasterize(shapes, out_shape=SHAPE, transform=from_origin(WEST, NORTH, CELL, CELL), dtype=kind)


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


def box(size):
    return np.ones((round(size / CELL),) * 2, bool)


def main():
    photo = cached("aerial", aerial).astype(np.float32) / 255
    tall = cached("canopy", canopy)
    red, green, blue = np.moveaxis(photo, -1, 0)
    light = photo @ np.float32([0.2126, 0.7152, 0.0722])
    # Linear, and then between what'd make the photo's streets as dark as the
    # scene's (0.4) and its concrete as pale (0.6).
    albedo = np.where(light > 0.04045, ((light + 0.055) / 1.055) ** 2.4, light / 12.92) * 0.48
    shade = (light < 0.27) | ((blue > red * 1.1) & (light < 0.38))
    lush = (2 * green - red - blue > 0.075) & (green > red * 1.03) & (light > 0.17)
    dry = (2 * green - red - blue > 0.045) & (green > blue * 1.18) & (light > 0.3)

    items = [(item["tags"], area(item), item) for item in mapped()]
    has = lambda tags, key, *values: tags.get(key) in values
    lawns, beds, woods, pitches, hard, parks = [], [], [], [], [], []
    for tags, shape, item in items:
        surface = SURFACES.get(tags.get("surface"))
        way = tags.get("highway")
        if tags.get("tunnel") == "yes" or number(tags.get("layer"), 0) < 0 or tags.get("indoor") == "yes":
            continue
        if shape is None:
            if way in WIDTHS and item["type"] == "way" and tags.get("bridge") != "yes":
                wide = number(tags.get("width"), WIDTHS[way])
                line = g.LineString(local(item["geometry"])).buffer(wide / 2, cap_style="square")
                hard.append((line, surface or (ASPHALT if way in ("service", "living_street") else 0)))
        elif has(tags, "amenity", "parking"):
            if tags.get("parking", "surface") == "surface":
                hard.append((shape, surface or ASPHALT))
        elif way == "pedestrian" or "area:highway" in tags:
            hard.append((shape, surface or 0))
        elif has(tags, "natural", "wood", "scrub", "shrubbery"):
            woods.append(shape)
        elif has(tags, "leisure", "garden") or has(tags, "landuse", "flowerbed"):
            beds.append(shape)
        elif has(tags, "leisure", "pitch", "playground"):
            if tags.get("surface") == "grass":
                lawns.append(shape)
            else:
                pitches.append((shape, surface or ASPHALT))
        elif has(tags, "leisure", "park"):
            parks.append(shape)
        else:
            lawns.append(shape)
    inside = lambda shapes: paint([(s, 1) for s in shapes]).astype(bool)
    mapped_lawn, park, bed, wood = map(inside, (lawns, parks, beds, woods))

    seal, strips = streets()
    road = inside([seal])
    street = road | inside(strips)
    tree = tall > 1.4
    # What's seen of the ground: not a roof, a tree, a car or in the shade.
    seen = ~tree & ~shade & (tall < 0.5)

    # Grass: where it's green and low, and no smaller than a mat.
    grass = (lush | dry) & (tall < 0.7)
    grass = nd.binary_opening(nd.binary_closing(grass, box(1.5)), box(2))
    label, count = nd.label(grass)
    grass = np.r_[False, nd.sum_labels(grass, label, np.arange(1, count + 1)) > 15 / CELL**2][label]
    green_land = park | mapped_lawn | wood | bed
    # Under a tree it's as the map says, or as the nearest ground that's seen is.
    near = nd.distance_transform_edt(~(seen | grass), return_distances=False, return_indices=True)
    # A mapped lawn has bare ground in it where that's pale: a wicket's as dark
    # as the grass round it.
    bare = seen & ~dry & ~lush & (light > 0.48) & nd.binary_opening(~grass, box(4))
    lawn = np.where(
        tree | shade,
        mapped_lawn | (grass[tuple(near)] & (green_land | (tall > 1.4))),
        grass | (mapped_lawn & ~bare),
    )

    # Planting nobody mapped: green, and too tall for a lawn or under trees.
    leafy = (green > red * 1.01) & (green > blue * 1.05)
    leafy = nd.uniform_filter(leafy.astype(np.float32), 9) > 0.4
    low = nd.binary_opening((tall > 0.35) & (tall <= 1.4) & leafy, box(1.5))
    canopy_ = nd.binary_opening((tall > 1.4) & leafy, box(3))

    # Paving, as pale as the photo has it about there, without what's on it.
    own = paint([(shape, i + 1) for i, (shape, _) in enumerate(hard)], np.int32)
    use = (seen & ~lush & ~street & ~lawn).astype(np.float32)
    albedo = albedo.clip(DARKEST, LIGHTEST)
    worth = albedo * use
    blur = lambda own, size: nd.gaussian_filter(own, size / CELL)
    wide = blur(use, 8)
    about = blur(worth, 8) / np.maximum(wide, 1e-4)
    # Not the white lines, nor cars' roofs and the shade by them.
    use = use * (np.abs(albedo - about) < about * 0.3)
    tone = (blur(albedo * use, 1.5) + about * 0.3) / (blur(use, 1.5) + 0.3)
    # And behind a building or under it, as the nearest yard is.
    hidden = wide < 0.02
    tone = tone[tuple(nd.distance_transform_edt(hidden, return_distances=False, return_indices=True))]
    tone = np.where(hidden, blur(tone, 5), tone)
    said = np.r_[0, [t for _, t in hard]].astype(np.float32)[own]
    tone = np.where(said > 0, said * 0.75 + tone * 0.25, tone).astype(np.float32)
    tone = np.where(street, FOOTPATH, tone)

    court = paint([(s, max(1, round(t * 1000))) for s, t in pitches], np.int16)
    tone = np.where(court > 1, court / 1000, tone)
    lawn &= ~((own > 0) & ~grass) & ~(court > 1)
    bed = (bed | low | (canopy_ & ~mapped_lawn)) & ~(own > 0) & ~lawn & ~street & ~(court > 0)
    tone = np.where(bed, SOIL, tone)
    # The bush is the terrain's own.
    bush = nd.gaussian_filter(canopy_.astype(np.float32), 8 / CELL) > 0.6
    cover = (~((wood | bush) & ~lawn) | (own > 0)) & ~road

    squares(tone, lawn, cover)
    rough = lambda own: np.rint(np.clip(own, 0, 1) * 255).astype(np.uint8)
    out = np.stack([rough(tone / PALEST), rough(lawn), rough(cover)], axis=-1)
    np.save(CACHE / "yards.npy", out)
    (CACHE / "yards.json").write_text(json.dumps({
        "west": int(ORIGIN[0] + WEST), "north": int(ORIGIN[1] + NORTH), "cell": CELL,
        "width": SHAPE[1], "height": SHAPE[0], "palest": PALEST,
    }))
    print(f"{lawn[~street].mean():.1%} lawn, {bed.mean():.1%} beds, {cover.mean():.1%} covered")


def squares(tone, lawn, cover):
    """The traced squares and quays, over everything, in place."""
    sheets = [json.loads(path.read_text())["areas"] for path in sorted(PLANS.glob("*.json"))]
    quays = json.loads(PAVING.read_text())
    sheets = [quays["north"], quays["south"], quays["freyberg"], *sheets]
    areas = [own for sheet in sheets for own in sheet]
    if not areas:
        return
    which = paint([(g.Polygon(own["ring"]).buffer(0), i + 1) for i, own in enumerate(areas)], np.int32)
    grey = np.array([int(own["tone"][1:3], 16) for own in areas]) / 255
    linear = np.where(grey > 0.04045, ((grey + 0.055) / 1.055) ** 2.4, grey / 12.92)
    on = which > 0
    grown = np.array([bool(own.get("lawn")) for own in areas])[which[on] - 1]
    tone[on] = linear[which[on] - 1]
    lawn[on] = grown
    cover[on] = True


if __name__ == "__main__":
    main()

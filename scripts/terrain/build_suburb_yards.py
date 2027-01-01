"""What the ground is off the streets in the rest of the city, from Tawa to the
south coast: what build_yards.py reads for the centre, to 5 m.

Run with .venv-terrain/bin/python -I scripts/terrain/build_suburb_yards.py,
then npx jiti scripts/terrain/packYards.ts to put it in the one texture with the
centre's. About three minutes. With --part 1/3 it does a third of the squares
that aren't done; --fresh does them all again, and --traced only those with a
plan of theirs (scripts/cities/wellington/suburbs/*/plans), for when it's those
that have changed. It wants what's laid there first (ground.py, by them).

It's read at 1 m, by the same rules (ground_tones.py), off LINZ's aerial photos
of 2025, its lidar and OpenStreetMap. The suburbs' photos were taken on
different days: each is made as light as its own streets' asphalt says. Only
what's in town counts, round its buildings, schools, parks and car parks: the
bush, farmland, beaches and sea are left to the terrain.

Writes .cache/yards/suburbs.npy: tone, lawn, cover and how green the grass is,
from the north west.
"""

import json
import multiprocessing
import pickle
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import shapely as g
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
PARKS = "scripts/cities/wellington/suburbs"
sys.path[:0] = [str(ROOT / part) for part in ("scripts/terrain", "scripts/gardens", "scripts/traffic/wellington", PARKS)]
import build_tiles as terrain  # noqa: E402
import laid  # noqa: E402
import photos  # noqa: E402
from ground_tones import ASPHALT, LIGHTEST, ORIGIN, SOIL, Found, Patch, area, local, read, traced  # noqa: E402
from model import ORIGIN as CITY  # noqa: E402

CACHE = ROOT / ".cache/yards"
PARTS = CACHE / "suburbs"
OSM = ROOT / ".cache/parks/osm"
STREETS = ROOT / ".cache/traffic/wellington"
PLANS = ROOT / PARKS

# Metres east and north of the waterfront's origin: Karori to Seatoun and
# Horokiwi, and the south coast to Linden.
WEST, SOUTH, EAST, NORTH = -6440, -7600, 8280, 15440
CELL, FINE = 5, 1
SHAPE = (NORTH - SOUTH) // CELL, (EAST - WEST) // CELL
# It's done a square at a time, m, each with what's round it.
SQUARE, MARGIN = 640, 60

# The light of the centre's asphalt in its photo, and what makes an albedo of it
# and of what's paler: its streets as the scene has them, its concrete as well.
STREET_LIGHT, SCALE = 0.24, 0.42
# How near a building or a yard is in town, and where that's run out, m.
IN_TOWN, OUT_OF_TOWN = 28, 48
# The same for how green the open ground is, mapped or not: the banks and
# reserves by the suburbs, and not the farmland past them.
WATERED, DRY = 120, 250
# The albedos of open country's grass and of a watered lawn, in the scene:
# GRASS in terrain/surface.ts, and that by WATERED in terrain/yards.ts.
LONG_GRASS, CUT_GRASS = 0.15, 0.0615
# What a square says of each cell, added up: its tone where it's hard, how much
# of it's hard, lawn and counted, how much is green and could be seen to be, and
# how much is a building or a yard.
SUMS = 7
# A park bigger than this is a hill with a name, m².
HILL = 250_000
# How much of a cell's say a street's pixel has: it's drawn over all this.
PASSING = 0.35
# What's laid on the ground (ground.py there) is drawn to its own edge, and the
# map's cells aren't: past that they'd be a pale glow on the grass. So this near
# grass the map has the grass, m, and a path through it isn't in it at all.
RIM = 6
# The sea and its shore are below this, m, and where there's no height it's this.
ASHORE, NOWHERE = 1.5, -9999

BOX = "-41.365,174.60,-41.135,174.90"
QUERIES = {
    "parks": 'nwr["leisure"];nwr["landuse"~"^(recreation_ground|cemetery|village_green|flowerbed|allotments)$"];',
    "grounds": 'nwr["amenity"~"^(school|college|university|kindergarten|parking|community_centre)$"];'
    'nwr["landuse"="grass"];nwr["highway"="pedestrian"];nwr["natural"~"^(beach|sand)$"];',
    "ways": 'way["highway"~"^(service|footway|path|pedestrian|steps|cycleway|living_street|track)$"];',
}
GROUNDS = {
    "leisure": {"garden", "park", "golf_course", "dog_park", "pitch", "playground"},
    "landuse": {"grass", "flowerbed", "village_green", "recreation_ground", "cemetery"},
    "amenity": {"parking"},
    "natural": {"wood", "scrub", "shrubbery"},
    "highway": {"service", "footway", "path", "pedestrian", "steps", "cycleway", "living_street"},
}
SCHOOLS = {"school", "college", "university", "kindergarten"}
SHORE = {"beach", "sand", "shingle", "bare_rock", "scree"}
MOTORWAYS = {"motorway", "trunk", "motorway_link", "trunk_link"}


def mapped(name):
    path = OSM / (name + ".json")
    if not path.exists():
        query = f"[out:json][timeout:90][bbox:{BOX}];({QUERIES[name]});out tags geom;"
        request = urllib.request.Request(
            "https://overpass-api.de/api/interpreter",
            data=urllib.parse.urlencode({"data": query}).encode(),
            headers={"User-Agent": "city-model-script/1.0"},
        )
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(request, timeout=100) as response:
            path.write_bytes(response.read())
    return json.loads(path.read_text())["elements"]


def shapes():
    """Everything mapped that says what the ground is: what, its shape and its
    albedo. Kept, as it takes a while to read."""
    path = PARTS / "shapes.pickle"
    if path.exists():
        return pickle.loads(path.read_bytes())
    found, schools, shore = Found(), [], []
    natural = [e for e in terrain.osm_elements("osm", terrain.OSM_QUERY) if "natural" in e.get("tags", {})]
    seen = set()
    for item in [e for name in QUERIES for e in mapped(name)] + natural:
        tags = item.get("tags", {})
        name = item["type"], item["id"]
        if item["type"] == "node" or name in seen:
            continue
        seen.add(name)
        if tags.get("amenity") in SCHOOLS:
            schools.append(area(item))
        elif tags.get("natural") in SHORE:
            shore.append(area(item))
        elif any(tags.get(key) in kinds for key, kinds in GROUNDS.items()):
            found.add(tags, area(item), item)
    roads = []
    for item in terrain.osm_elements("osm_roads", terrain.OSM_ROADS_QUERY):
        tags = item["tags"]
        if tags["highway"] in MOTORWAYS and tags.get("tunnel", "no") == "no":
            roads.append(g.LineString(local(item["geometry"])).buffer(terrain.road_width(tags) / 2, cap_style="flat"))
    # The hills have their own ground.
    parks = [own for own in found.parks if own is not None and own.area < HILL]
    out = [(kind, shape, 1) for kind, own in (
        ("lawns", found.lawns), ("beds", found.beds), ("woods", found.woods), ("parks", parks),
        ("schools", schools), ("shore", shore), ("roads", roads),
    ) for shape in own]
    out += [("hard", *own) for own in found.hard] + [("pitches", *own) for own in found.pitches]
    out = [own for own in out if own[1] is not None and not own[1].is_empty]
    path.write_bytes(pickle.dumps(out))
    return out


def asphalt():
    """How light the photos have the streets, every 240 m: east, north, light."""
    path = PARTS / "asphalt.npy"
    if not path.exists():
        box = (*(ORIGIN + [WEST, SOUTH]), *(ORIGIN + [EAST, NORTH]))
        todo = [
            own for own in photos.sheets()
            if own[2][0] < box[2] and own[2][2] > box[0] and own[2][1] < box[3] and own[2][3] > box[1]
            and photos.cached(*own[:2]).with_suffix(".txt").exists()
        ]
        with multiprocessing.get_context("fork").Pool(3) as pool:
            np.save(path, [row for rows in pool.imap(street_light, todo, 4) for row in rows])
    return np.load(path)


def linear(photo):
    return np.where(photo > 0.04045, ((photo + 0.055) / 1.055) ** 2.4, photo / 12.92)


def street_light(sheet):
    name, tiff, bounds = sheet
    west, south, east, north = bounds - np.tile(ORIGIN, 2)
    own = g.clip_by_rect(KNOWN["seal"], west, south, east, north).buffer(-1.2)
    if own.is_empty:
        return []
    rgb, x0, y0 = photos.sheet(name, tiff)
    rgb = rgb[:, ::2, ::2].astype(np.float32) / 255
    size, block = photos.PIXEL * 2, 400
    at = rasterize([own], rgb.shape[1:], transform=from_origin(x0 - ORIGIN[0], y0 - ORIGIN[1], size, size))
    light = np.tensordot(np.float32([0.2126, 0.7152, 0.0722]), linear(rgb), 1)
    # Not grass, nor a painted car.
    at = (at > 0) & (np.ptp(rgb, axis=0) < 0.25 * rgb.max(axis=0)) & rgb.any(axis=0)
    rows = []
    for j in range(0, at.shape[0], block):
        for i in range(0, at.shape[1], block):
            cut = slice(j, j + block), slice(i, i + block)
            own = light[cut][at[cut]]
            if len(own) < 400:
                continue
            # Out of the shade.
            own = own[own > np.percentile(own, 75) * 0.6]
            rows.append([x0 - ORIGIN[0] + (i + block / 2) * size, y0 - ORIGIN[1] - (j + block / 2) * size, np.median(own)])
    return rows


def gain(x, y):
    """What the photo's light is multiplied by, for its streets to be as light
    as the centre's: smooth, as the photos are blended into each other."""
    e, n, light = KNOWN["asphalt"].T
    near = np.exp(-((x[..., None] - e) ** 2 + (y[..., None] - n) ** 2) / (2 * 450**2)) + 1e-9
    middle = np.median(np.log(light))
    log = ((near * np.log(light)).sum(-1) + 0.3 * middle) / (near.sum(-1) + 0.3)
    return np.clip(STREET_LIGHT / np.exp(log), 0.55, 1.6)


def heights(x, y):
    """The ground's height: the finest there is stops short of Tawa."""
    out = np.full(x.shape, NOWHERE)
    for level, grid in KNOWN["heights"]:
        c, r = ~grid * (x, y)
        rows, cols = (slice(max(int(v.min()) - 1, 0), max(int(v.max()) + 3, 0)) for v in (r, c))
        part = np.asarray(level[rows, cols], np.float32)
        if not part.size:
            continue
        # Not between a height and none.
        own = nd.map_coordinates(part, (r - rows.start, c - cols.start), order=0, cval=NOWHERE)
        out = np.where(out > NOWHERE, out, own)
    return out


def footprints():
    data = json.loads((ROOT / ".cache/buildings/footprints.json").read_bytes())
    box = g.box(WEST, SOUTH, EAST, NORTH)
    rings = (np.reshape(ring, (-1, 2)) - ORIGIN for _, _, ring in data["buildings"])
    return [own for own in map(g.Polygon, rings) if own.intersects(box)]


def plans():
    """What's been traced: each plan's areas, and where they are."""
    found = []
    for path in sorted(PLANS.glob("*/plans/*.json")):
        areas = json.loads(path.read_text())["areas"]
        if areas:
            found.append((areas, g.MultiPoint([p for own in areas for p in own["ring"]]).envelope))
    return found


# What every square reads, made once before they're shared out.
KNOWN = {}


def learn():
    KNOWN["seal"] = g.transform(g.from_wkb((STREETS / "seal.wkb").read_bytes()), lambda xy: xy + CITY - ORIGIN)
    KNOWN["asphalt"] = asphalt()
    KNOWN["shapes"] = shapes()
    KNOWN["tree"] = g.STRtree([own[1] for own in KNOWN["shapes"]])
    KNOWN["footprints"] = footprints()
    KNOWN["houses"] = g.STRtree(KNOWN["footprints"])
    walks = np.load(STREETS / "walks.npz")
    move = CITY - ORIGIN
    KNOWN["walks"] = {
        "xy": walks["xy"] + move, "out": walks["normal"] * walks["end"][:, None], "a": walks["a"], "b": walks["b"],
    }
    KNOWN["plans"] = plans()
    KNOWN["laid"] = g.transform(laid.laid(), lambda xy: xy - ORIGIN)
    KNOWN["on"] = g.STRtree(KNOWN["laid"])
    KNOWN["heights"] = [
        (np.load(terrain.CACHE_DIR / f"mosaic_{level}.npy", mmap_mode="r"), terrain.level_grid(level)[0])
        for level in (6, 5)
    ]


def photo(patch):
    """The ground from above, its light put right, and where there's a photo."""
    size = patch.shape[0] * patch.cell
    west, north = ORIGIN + [patch.west, patch.north]
    rgb = photos.colours(west, north, round(size / photos.PIXEL), fetch=False)
    small = Image.fromarray(rgb.transpose(1, 2, 0)).resize(patch.shape[::-1], Image.BOX)
    out = np.asarray(small, np.float32) / 255
    step = np.linspace(0, size, 5)
    gains = gain(*np.meshgrid(patch.west + step, patch.north - step))
    gains = nd.zoom(gains.astype(np.float32), patch.shape[0] / 5, order=1, grid_mode=True, mode="nearest")
    light = linear(out) * gains[..., None]
    back = np.where(light > 0.0031308, 1.055 * light.clip(1e-6) ** (1 / 2.4) - 0.055, light * 12.92)
    return back.astype(np.float32).clip(0, 1), out.any(axis=-1)


def square(place):
    """Writes a square of the map, its sums a cell (SUMS)."""
    row, col = place
    west, north = WEST + col * SQUARE - MARGIN, NORTH - row * SQUARE + MARGIN
    side = SQUARE + 2 * MARGIN
    patch = Patch(west, north, (side // FINE,) * 2, FINE)
    box = g.box(west, north - side, west + side, north)
    path = PARTS / f"{row}_{col}.npy"
    empty = np.zeros((SQUARE // CELL, SQUARE // CELL, SUMS), np.float32)
    own = [KNOWN["shapes"][i] for i in KNOWN["tree"].query(box)]
    houses = [KNOWN["footprints"][i] for i in KNOWN["houses"].query(box)]
    of = lambda *kinds: [shape for kind, shape, _ in own if kind in kinds]
    if not houses and not of("hard", "pitches", "lawns", "parks"):
        np.save(path, empty)
        return
    found = Found()
    found.lawns, found.beds, found.woods, found.parks = of("lawns"), of("beds"), of("woods"), of("parks")
    found.hard = [(shape, tone) for kind, shape, tone in own if kind == "hard"]
    found.pitches = [(shape, tone) for kind, shape, tone in own if kind == "pitches"]

    picture, pictured = photo(patch)
    tall = photos.lidar(*(ORIGIN + [west, north]), *patch.shape, FINE)
    building = patch.inside(houses)
    tall = np.where(building, np.maximum(tall, 3), tall)
    walks = KNOWN["walks"]
    xy, out, a, b = walks["xy"], walks["out"], walks["a"], walks["b"]
    near = (np.abs(xy[a] - [west + side / 2, north - side / 2]) < side / 2 + 20).all(axis=1)
    a, b = a[near], b[near]
    strips = g.polygons(np.stack([xy[a], xy[b], xy[b] + out[b], xy[a] + out[a]], axis=1))
    seal = [g.clip_by_rect(KNOWN["seal"], *box.bounds), *of("roads")]
    tone, lawn, cover = read(patch, picture, tall, found, seal, strips, SCALE)

    # Bush that a track goes through is still bush.
    crowns = patch.blur(((tall > 1.4) & ~building).astype(np.float32), 8) > 0.6
    cover &= ~(crowns & (tall > 1.4))
    # In town, or somewhere that's kept.
    kept = patch.inside(of("lawns", "parks") + [shape for shape, _ in found.pitches])
    yards = building | patch.inside(of("schools", "pitches") + [s for s, t in found.hard if s.area > 400])
    off = nd.distance_transform_edt(~yards) * FINE if yards.any() else np.full(patch.shape, 1e3)
    town = np.clip((OUT_OF_TOWN - off) / (OUT_OF_TOWN - IN_TOWN), 0, 1).astype(np.float32)
    paths = patch.inside([s for s, _ in found.hard])
    high = heights(*np.meshgrid(ORIGIN[0] + west + np.arange(side) + 0.5, ORIGIN[1] + north - np.arange(side) - 0.5))
    dry_land = (high > ASHORE) & ~patch.inside(of("shore")) & pictured
    share = np.maximum(town, (kept | paths).astype(np.float32)) * dry_land
    road = patch.inside(seal)
    cover = np.where(road, town, cover * share)
    tone, lawn = np.where(road, ASPHALT, tone), lawn & ~road
    # Gardens are mostly neither lawn nor bed here, only green, and darker than
    # the paving by them.
    light = linear(picture @ np.float32([0.2126, 0.7152, 0.0722]))
    worth = light * 0.088 / STREET_LIGHT
    red, leaf, blue = np.moveaxis(picture, -1, 0)
    seen = (tall < 0.7) & ~road & (light > 0.025)
    planted = seen & (2 * leaf - red - blue > 0.045) & ~lawn & ~patch.inside([s for s, _ in found.pitches])
    tone = np.where(planted, worth.clip(SOIL, LIGHTEST), tone)
    for areas, where in KNOWN["plans"]:
        if where.intersects(box):
            traced(patch, areas, tone, lawn, cover)

    drawn = patch.inside(KNOWN["laid"][KNOWN["on"].query(box)]) & ~road
    soft = (lawn | (cover < 0.5)) & ~drawn & ~road & ~building
    if drawn.any() and soft.any():
        off, near = nd.distance_transform_edt(~soft, return_indices=True)
        rim = drawn & (off * FINE < RIM)
        tone, lawn, cover = (np.where(rim, own[tuple(near)], own) for own in (tone, lawn, cover))

    say = np.where(road, PASSING, 1).astype(np.float32)
    hard = say * cover * ~lawn
    # How green what grows there is, where it can be seen: as dark as it is beside
    # the streets, which is kinder to a worn field than its colour.
    low = seen & dry_land & ~(hard > 0.5) & ~drawn
    green = (LONG_GRASS - worth) / (LONG_GRASS - CUT_GRASS)
    sums = np.stack(
        [tone * hard, hard, say * cover * lawn, say, low * green.clip(0, 1), low, yards], axis=-1
    ).astype(np.float32)
    cut = MARGIN // FINE
    sums = sums[cut:-cut, cut:-cut]
    step = CELL // FINE
    np.save(path, sums.reshape(SQUARE // CELL, step, SQUARE // CELL, step, SUMS).sum(axis=(1, 3)).astype(np.float32))


def assemble(places):
    """All of the squares, and what's between them, as one picture."""
    rows, cols = -(-(NORTH - SOUTH) // SQUARE), -(-(EAST - WEST) // SQUARE)
    own = SQUARE // CELL
    sums = np.zeros((rows * own, cols * own, SUMS), np.float32)
    for row, col in places:
        sums[row * own : (row + 1) * own, col * own : (col + 1) * own] = np.load(PARTS / f"{row}_{col}.npy")
    sums = sums[: SHAPE[0], : SHAPE[1]]
    toned, hard, lawn, say, green, low, yards = np.moveaxis(sums, -1, 0)
    say = np.maximum(say, 1e-6)
    cover = (hard + lawn) / say

    def spread(worth, weight, otherwise):
        """A share of something, and past where there's any what's nearest."""
        out, known = worth, weight
        for size in (1, 3, 9):
            out = out + nd.gaussian_filter(worth, size) * 0.02
            known = known + nd.gaussian_filter(weight, size) * 0.02
        return np.where(known > 1e-5, out / np.maximum(known, 1e-9), otherwise)

    tone = spread(toned, hard, 0.12)
    grown = spread(lawn, lawn + hard, 0)
    # Out where no square was read, as green as the nearest that was, so that only
    # how far off the houses are ends it: not a square's edge.
    wet = spread(green, low, 0)
    unread = nd.uniform_filter(low, 5) <= 1e-3
    near = nd.distance_transform_edt(unread, return_distances=False, return_indices=True)
    off = nd.distance_transform_edt((yards == 0) | nd.binary_erosion(unread, iterations=12)) * CELL
    wet = nd.gaussian_filter(wet[tuple(near)], 1) * np.clip((DRY - off) / (DRY - WATERED), 0, 1)
    from build_yards import PALEST

    rough = lambda v: np.rint(np.clip(v, 0, 1) * 255).astype(np.uint8)
    np.save(CACHE / "suburbs.npy", np.stack([rough(tone / PALEST), rough(grown), rough(cover), rough(wet)], axis=-1))
    (CACHE / "suburbs.json").write_text(json.dumps({
        "west": int(ORIGIN[0] + WEST), "north": int(ORIGIN[1] + NORTH), "cell": CELL,
        "width": SHAPE[1], "height": SHAPE[0],
    }))
    print(f"{cover.mean():.1%} covered, {(grown * cover).sum() / cover.sum():.1%} of it lawn")


def main():
    started = time.time()
    PARTS.mkdir(parents=True, exist_ok=True)
    said = sys.argv[1:]
    rows, cols = -(-(NORTH - SOUTH) // SQUARE), -(-(EAST - WEST) // SQUARE)
    places = [(row, col) for row in range(rows) for col in range(cols)]
    learn()
    todo = places
    if "--traced" in said:
        boxes = [where.buffer(MARGIN) for _, where in KNOWN["plans"]]
        over = lambda row, col: g.box(
            WEST + col * SQUARE, NORTH - (row + 1) * SQUARE, WEST + (col + 1) * SQUARE, NORTH - row * SQUARE
        )
        todo = [own for own in places if any(over(*own).intersects(box) for box in boxes)]
    elif "--fresh" not in said:
        todo = [own for own in places if not (PARTS / "{}_{}.npy".format(*own)).exists()]
    if "--part" in said:
        part, parts = map(int, said[said.index("--part") + 1].split("/"))
        todo = todo[part - 1 :: parts]
    print(f"{len(todo)} squares, ready in {time.time() - started:.0f} s", flush=True)
    # Says so if one's killed, where a Pool would wait for it for ever. What's
    # done is kept, so it can be run again for the rest.
    with ProcessPoolExecutor(3, mp_context=multiprocessing.get_context("fork")) as pool:
        for _ in pool.map(square, todo, chunksize=2):
            pass
    if all((PARTS / "{}_{}.npy".format(*own)).exists() for own in places):
        assemble(places)
    print(f"{time.time() - started:.0f} s")


if __name__ == "__main__":
    main()

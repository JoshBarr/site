"""
Which kind of tree each of the scene's trees is, decided here, ahead, and
stored in its tile (public/trees) beside where it stands.

The lidar finds where trees are and how big, not what they are. Before
this, the scene guessed a kind from each tree's proportions as it drew it:
tall and narrow a pine, wider than tall a pōhutukawa, the rest māhoe. That
guess is still the fallback, worked out here exactly as the scene did (its
hash and all), so a tree nothing else speaks for is the kind it was. Over it:

  - Land cover (LCDB v3, 2008 classes, from Greater Wellington's map
    server): planted pine forest is pines; native forest has no pines
    (its tall, narrow trees are emergent natives, drawn as rimu), and
    tree ferns among its small trees; mānuka/kānuka and scrub land, its
    small trees kānuka. Narrow deciduous hardwoods use the poplar model.
  - OpenStreetMap woods tagged needle-leaved are pines, broad-leaved have
    none.
  - OpenStreetMap's single trees with a species (pōhutukawa, Norfolk Island
    pines, ...) name the lidar tree nearest them, within MATCH metres.

Councils' street and notable tree lists would name many more, but none of
the ones found states a licence that allows this (see COUNCIL_SOURCES): they
are only used with --council, for a look, and not published.

Each tree's record (x, z, ground, height << 8 | radius; four u16s) keeps x
and z, so its random numbers are the same, and stores its kind in the top
KIND_BITS of the ground word, the ground below it at GROUND_SCALE steps a
metre from -GROUND_OFFSET.

Run after build_trees.py, which writes the tiles without kinds (it's safe
to run again: tiles are read with the manifest's own encoding):

  .venv-terrain/bin/python -I scripts/trees/build_species.py fetch
  .venv-terrain/bin/python -I scripts/trees/build_species.py
"""

import hashlib
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.spatial import cKDTree

ROOT_DIR = Path(__file__).resolve().parents[2]
TREES_DIR = ROOT_DIR / "public" / "trees"
CACHE_DIR = ROOT_DIR / ".cache" / "trees" / "species"
SPECIES_TS = ROOT_DIR / "src" / "components" / "scene" / "trees" / "species.ts"

# Kinds, as species.ts numbers them. The palms after these aren't told here:
# they're all placed by hand.
MAHOE, PINE, POHUTUKAWA, KANUKA, FERN, NORFOLK, RADIATA, MACROCARPA, RIMU, POPLAR = range(10)
KIND_NAMES = ["māhoe", "pine", "pōhutukawa", "kānuka", "tree fern", "Norfolk Island pine", "mature radiata", "macrocarpa", "rimu", "poplar"]

# The ground word: the kind in its top bits, the ground in the rest.
KIND_BITS = 4
GROUND_BITS = 16 - KIND_BITS
GROUND_OFFSET = 8.0
GROUND_SCALE = 4.0

# The fallback, as the scene had it (species.ts PINE_FROM, BROAD_UNDER).
PINE_FROM = 1.95
BROAD_UNDER = 0.9

# Land cover, its 2008 classes, rasterised at this many metres.
COVER_RES = 4.0
LCDB_URL = "https://mapping.gw.govt.nz/arcgis/rest/services/GW/The_Region_P/MapServer/43"
COVER_CLASSES = {
    "Deciduous Hardwoods": 5,
    "Exotic Forest": 1,
    "Forest - Harvested": 1,
    "Indigenous Forest": 2,
    "Broadleaved Indigenous Hardwoods": 2,
    "Manuka and/or Kanuka": 3,
    "Gorse and/or Broom": 4,
    "Matagouri or Grey Scrub": 4,
    "Mixed Exotic Shrubland": 4,
}
PLANTED, NATIVE, KANUKA_LAND, SCRUB_LAND, DECIDUOUS = 1, 2, 3, 4, 5
# OSM woods: their own codes, over the land cover's.
NEEDLES, BROADLEAF = 6, 7

# A tree's proportions: height over crown width.
# In planted forest, any tree this slim or more is a pine: radiata grown
# close keeps a narrow crown, but the lidar finds clumps of them as one.
PLANTED_PINE_FROM = 1.3
# In native forest, small trees with a crown this wide for their height
# might be tree ferns (ponga, mamaku): this share of them is. A guess: the
# understorey of regenerating Wellington bush is thick with them, but the
# lidar mostly sees the canopy over them.
FERN_HEIGHT = (3.0, 9.0)
FERN_RADIUS = (1.2, 3.2)
FERN_SHARE = 0.3
# Kānuka land's trees up to this tall are kānuka; scrub land's too (kānuka
# is what comes up through gorse), up to its own height.
KANUKA_HEIGHT = 14.0
SCRUB_KANUKA_HEIGHT = 10.0
SCRUB_KANUKA_SHARE = 0.7

# A tagged tree names the lidar tree nearest it, this close, m.
MATCH = 4.0

# Tags naming a kind: botanical names by genus, and common names.
GENERA = {
    "metrosideros": POHUTUKAWA,
    "araucaria": NORFOLK,
    "pinus": PINE,
    "cupressus": MACROCARPA,
    "dacrydium": RIMU,
    "populus": POPLAR,
    "hesperocyparis": MACROCARPA,
    "kunzea": KANUKA,
    "leptospermum": KANUKA,
    "cyathea": FERN,
    "dicksonia": FERN,
    "melicytus": MAHOE,
}
COMMON = {
    "pohutukawa": POHUTUKAWA,
    "pōhutukawa": POHUTUKAWA,
    "norfolk": NORFOLK,
    "pine": PINE,
    "macrocarpa": MACROCARPA,
    "rimu": RIMU,
    "poplar": POPLAR,
    "kanuka": KANUKA,
    "kānuka": KANUKA,
    "manuka": KANUKA,
    "mānuka": KANUKA,
    "ponga": FERN,
    "punga": FERN,
    "tree fern": FERN,
    "mamaku": FERN,
    "mahoe": MAHOE,
    "māhoe": MAHOE,
}

OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]

# Council lists of trees with species, found 2026-12-01. None states a
# licence for reuse: Hutt City's is a staff member's layer with no licence
# text, Porirua's is the District Plan's, Wellington's notable trees are
# "for the decisions version of the Proposed District Plan" and its
# commemorative trees "may only be used as permitted under the Copyright
# Act". So they're read only with --council, to see what they'd add.
COUNCIL_SOURCES = {
    "hutt-street": (
        "https://services1.arcgis.com/DlsnLEhGfXazS5Er/arcgis/rest/services/Street_Trees/FeatureServer/0",
        "Genera,Botanical_,Common_N_1",
    ),
    "porirua-notable": (
        "https://services1.arcgis.com/kIwRm3UCyRHYbM8a/arcgis/rest/services/Notable_Tree_PDP2025/FeatureServer/0",
        "*",
    ),
    "wellington-notable": (
        "https://services1.arcgis.com/CPYspmTk3abe6d7i/ArcGIS/rest/services/Notable_Trees/FeatureServer/0",
        "BotanicalName",
    ),
}


def get_json(url, data=None, tries=6):
    wait = 5
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, data=data, headers={"User-Agent": "scene-trees-build"})
            with urllib.request.urlopen(request, timeout=300) as response:
                return json.loads(response.read())
        except Exception as error:  # noqa: BLE001 - retried, then raised
            if attempt == tries - 1:
                raise
            print(f"  retry in {wait}s: {error}")
            time.sleep(wait)
            wait *= 2


def region_bounds():
    """The trees' tiles' extent in NZTM: (west, south, east, north)."""
    manifest = json.loads((TREES_DIR / "manifest.json").read_text())
    size = manifest["rootSize"] / 2 ** manifest["level"]
    half = manifest["rootSize"] / 2
    ox, oy = manifest["origin"]
    xs = [t[0] for t in manifest["tiles"]]
    ys = [t[1] for t in manifest["tiles"]]
    # World z runs south, as the terrain's tiles do: tile y counts down from north.
    west = ox + min(xs) * size - half
    east = ox + (max(xs) + 1) * size - half
    north = oy - (min(ys) * size - half)
    south = oy - ((max(ys) + 1) * size - half)
    return west, south, east, north


def fetch_arcgis(url, out_fields, bounds, path, where="1=1", offset=None):
    if path.exists():
        return json.loads(path.read_text())
    w, s, e, n = bounds
    common = {
        "where": where,
        "geometry": f"{w},{s},{e},{n}",
        "geometryType": "esriGeometryEnvelope",
        "inSR": "2193",
        "outSR": "2193",
        "spatialRel": "esriSpatialRelIntersects",
        "f": "json",
    }
    ids = get_json(f"{url}/query?" + urllib.parse.urlencode({**common, "returnIdsOnly": "true"}))["objectIds"] or []
    features = []
    for i in range(0, len(ids), 200):
        batch = ids[i : i + 200]
        params = {
            "objectIds": ",".join(map(str, batch)),
            "outFields": out_fields,
            "outSR": "2193",
            "returnGeometry": "true",
            "f": "json",
        }
        if offset:
            params["maxAllowableOffset"] = str(offset)
        page = get_json(f"{url}/query", urllib.parse.urlencode(params).encode())
        features.extend(page["features"])
        print(f"  {path.name}: {len(features)} of {len(ids)}")
    path.write_text(json.dumps(features))
    return features


def fetch_osm(bounds):
    path = CACHE_DIR / "osm.json"
    if path.exists():
        return json.loads(path.read_text())
    from rasterio.warp import transform

    w, s, e, n = bounds
    lons, lats = transform("EPSG:2193", "EPSG:4326", [w, e], [s, n])
    box = f"{lats[0]},{lons[0]},{lats[1]},{lons[1]}"
    query = f"""[out:json][timeout:300];
(
  node["natural"="tree"]["species"]({box});
  node["natural"="tree"]["genus"]({box});
  node["natural"="tree"]["taxon"]({box});
  node["natural"="tree"]["species:en"]({box});
  node["natural"="tree"]["name"]({box});
  way["natural"="wood"]["leaf_type"]({box});
  relation["natural"="wood"]["leaf_type"]({box});
  way["landuse"="forest"]["leaf_type"]({box});
  relation["landuse"="forest"]["leaf_type"]({box});
);
out geom;"""
    data = urllib.parse.urlencode({"data": query}).encode()
    last = None
    for url in OVERPASS * 3:
        try:
            result = get_json(url, data, tries=2)
            path.write_text(json.dumps(result["elements"]))
            return result["elements"]
        except Exception as error:  # noqa: BLE001 - next mirror
            last = error
            print(f"  overpass {url}: {error}")
    raise RuntimeError(f"overpass: {last}")


def fetch(council=False):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    bounds = region_bounds()
    print("land cover")
    fetch_arcgis(LCDB_URL, "Name_2008", bounds, CACHE_DIR / "lcdb.json", offset=1)
    print("openstreetmap")
    fetch_osm(bounds)
    if council:
        for name, (url, field) in COUNCIL_SOURCES.items():
            print(name)
            fetch_arcgis(url, field, bounds, CACHE_DIR / f"council-{name}.json")


# --- The fallback, as the scene worked it out -------------------------------


def shader_hash(seed):
    """TSL's hash (shaderHash.ts): PCG of the seed cut to a whole number, as f32 / 2^32."""
    state = (np.floor(seed).astype(np.uint64) * np.uint64(747_796_405) + np.uint64(2_891_336_453)) & np.uint64(
        0xFFFFFFFF
    )
    shift = (state >> np.uint64(28)) + np.uint64(4)
    word = (((state >> shift) ^ state) * np.uint64(277_803_737)) & np.uint64(0xFFFFFFFF)
    out = ((word >> np.uint64(22)) ^ word).astype(np.float32).astype(np.float64)
    return out * 2.0**-32


def f32(x):
    return np.asarray(x, dtype=np.float64).astype(np.float32).astype(np.float64)


def tree_random(xq, zq):
    """Each tree's random numbers, by index, as speciesOf.ts: random(n)."""
    seed = shader_hash(f32(xq.astype(np.float64) + f32(shader_hash(zq.astype(np.float64)) * 1e6)))

    def random(n):
        return shader_hash(f32(f32(seed * 1e6) + n))

    return random


def proportions(xq, zq, height, radius):
    """Height over crown width, with each tree's own leeway (speciesOf.ts)."""
    random = tree_random(xq, zq)
    return height / np.maximum(radius * 2, 0.5) * (0.8 + (1.25 - 0.8) * random(1)), random


def fallback(slim):
    return np.where(slim > PINE_FROM, PINE, np.where(slim < BROAD_UNDER, POHUTUKAWA, MAHOE))


# --- Deciding ---------------------------------------------------------------


def cover_grid(bounds):
    """Land cover codes (COVER_CLASSES, then OSM woods over them) on a COVER_RES grid."""
    w, s, e, n = bounds
    shape = (int(np.ceil((n - s) / COVER_RES)), int(np.ceil((e - w) / COVER_RES)))
    transform = from_origin(w, n, COVER_RES, COVER_RES)
    shapes = []
    for feature in json.loads((CACHE_DIR / "lcdb.json").read_text()):
        code = COVER_CLASSES.get(feature["attributes"].get("Name_2008"))
        rings = feature.get("geometry", {}).get("rings")
        if code and rings:
            shapes.append(({"type": "Polygon", "coordinates": rings}, code))
    grid = rasterize(shapes, out_shape=shape, transform=transform, fill=0, dtype=np.uint8)
    woods = osm_woods()
    if woods:
        over = rasterize(woods, out_shape=shape, transform=transform, fill=0, dtype=np.uint8)
        grid = np.where(over > 0, over, grid)
    return grid, transform


def to_nztm(lons, lats):
    from rasterio.warp import transform

    return transform("EPSG:4326", "EPSG:2193", lons, lats)


def osm_woods():
    shapes = []
    for element in json.loads((CACHE_DIR / "osm.json").read_text()):
        tags = element.get("tags", {})
        leaf = tags.get("leaf_type")
        code = {"needleleaved": NEEDLES, "broadleaved": BROADLEAF}.get(leaf)
        if not code or element["type"] == "node":
            continue
        rings = []
        if element["type"] == "way" and element.get("geometry"):
            rings.append(element["geometry"])
        for member in element.get("members", []):
            if member.get("role") == "outer" and member.get("geometry"):
                rings.append(member["geometry"])
        for ring in rings:
            if len(ring) < 4:
                continue
            e, n = to_nztm([p["lon"] for p in ring], [p["lat"] for p in ring])
            shapes.append(({"type": "Polygon", "coordinates": [list(zip(e, n))]}, code))
    return shapes


def kind_of_name(name):
    if not name:
        return None
    lower = name.lower()
    genus = lower.split()[0] if lower.split() else ""
    if genus in GENERA:
        return GENERA[genus]
    for word, kind in COMMON.items():
        if word in lower:
            return kind
    return None


def named_trees(council=False):
    """[(east, north, kind)] of trees whose kind a source names."""
    named = []
    for element in json.loads((CACHE_DIR / "osm.json").read_text()):
        if element["type"] != "node":
            continue
        tags = element.get("tags", {})
        kind = None
        for key in ("species", "genus", "taxon", "species:en", "name"):
            kind = kind_of_name(tags.get(key))
            if kind is not None:
                break
        if kind is not None:
            named.append((element["lon"], element["lat"], kind))
    points = []
    if named:
        e, n = to_nztm([p[0] for p in named], [p[1] for p in named])
        points = [(x, y, k) for x, y, (_, _, k) in zip(e, n, named)]
    print(f"  openstreetmap names {len(points)} trees")
    if council:
        for name, (_, field) in COUNCIL_SOURCES.items():
            path = CACHE_DIR / f"council-{name}.json"
            if not path.exists():
                continue
            found = 0
            for feature in json.loads(path.read_text()):
                attributes = feature["attributes"]
                values = list(attributes.values()) if field == "*" else [attributes.get(f) for f in field.split(",")]
                kind = next((k for v in values if isinstance(v, str) and (k := kind_of_name(v)) is not None), None)
                geometry = feature.get("geometry") or {}
                if kind is not None and "x" in geometry:
                    points.append((geometry["x"], geometry["y"], kind))
                    found += 1
            print(f"  {name} names {found} trees")
    return points


def decide(east, north, height, radius, xq, zq, cover, cover_transform):
    """Each tree's kind."""
    slim, random = proportions(xq, zq, height, radius)
    kind = fallback(slim)
    col, row = ~cover_transform * (east, north)
    row = np.clip(row.astype(int), 0, cover.shape[0] - 1)
    col = np.clip(col.astype(int), 0, cover.shape[1] - 1)
    land = cover[row, col]
    # A tree's own random numbers for the choices here: ones the scene's
    # shaders don't use for anything else.
    chance = random(21)

    planted = (land == PLANTED) | (land == NEEDLES)
    kind = np.where(planted & (slim > PLANTED_PINE_FROM), PINE, kind)

    native = (land == NATIVE) | (land == BROADLEAF)
    kind = np.where(native & (kind == PINE), MAHOE, kind)
    fernlike = (
        native
        & (height >= FERN_HEIGHT[0])
        & (height <= FERN_HEIGHT[1])
        & (radius >= FERN_RADIUS[0])
        & (radius <= FERN_RADIUS[1])
        & (chance < FERN_SHARE)
    )
    kind = np.where(fernlike, FERN, kind)

    kanuka = (land == KANUKA_LAND) & (height <= KANUKA_HEIGHT)
    kanuka |= (land == SCRUB_LAND) & (height <= SCRUB_KANUKA_HEIGHT) & (chance < SCRUB_KANUKA_SHARE)
    kind = np.where(kanuka, KANUKA, kind)
    # LiDAR measures form, not taxonomy. Keep broad old conifers distinct
    # from narrow planted pines. Matching named trees overrides these guesses.
    mature = (height >= 18) & ~native & (land != DECIDUOUS)
    kind = np.where(mature & (slim >= 1.25) & (chance < 0.72), RADIATA, kind)
    kind = np.where(mature & (slim < 1.25), MACROCARPA, kind)
    kind = np.where(native & (height >= 16), RIMU, kind)
    column = ((land == DECIDUOUS) & (slim > 1.25)) | ((land == 0) & (slim > 2.6) & (chance > 0.8))
    kind = np.where(column & (height >= 10), POPLAR, kind)
    return kind.astype(np.uint16), land


def read_tiles(manifest):
    """
    Each tile's records, every band in order: the bands the scene would
    fetch, as an older build's files for a band now empty can linger.
    """
    for x, y, count, *_ in manifest["tiles"]:
        parts = []
        start = 0
        for band, fraction in enumerate(manifest["bands"]):
            end = band_end(count, fraction)
            path = TREES_DIR / str(band) / str(x) / f"{y}.bin"
            if end > start:
                parts.append(np.frombuffer(path.read_bytes(), dtype=np.uint16).reshape(-1, 4))
            start = end
        records = np.concatenate(parts) if parts else np.zeros((0, 4), np.uint16)
        assert len(records) == count, (x, y, len(records), count)
        yield x, y, records


def band_end(count, fraction):
    """Index after a band's last tree, as build_trees.py and the scene count it."""
    return min(count, int(np.ceil(count * fraction)))


def ground_of(records, encoding):
    bits = encoding.get("kindBits", 0)
    q = records[:, 2].astype(np.int64) & ((1 << (16 - bits)) - 1)
    return q / encoding["ground"]["scale"] - encoding["ground"]["offset"]


def build(council=False, dry=False):
    manifest = json.loads((TREES_DIR / "manifest.json").read_text())
    encoding = manifest["encoding"]
    size = manifest["rootSize"] / 2 ** manifest["level"]
    half = manifest["rootSize"] / 2
    ox, oy = manifest["origin"]
    cover, cover_transform = cover_grid(region_bounds())
    named = named_trees(council)

    tiles = list(read_tiles(manifest))
    # Every tree's place, for matching the named ones.
    places = []
    for t, (x, y, records) in enumerate(tiles):
        east = ox + x * size - half + records[:, 0] / 65535 * size
        north = oy - (y * size - half + records[:, 1] / 65535 * size)
        places.append((east, north))
    starts = np.cumsum([0] + [len(r) for _, _, r in tiles])
    every = np.column_stack([np.concatenate([p[0] for p in places]), np.concatenate([p[1] for p in places])])
    kinds = []
    lands = []
    for (x, y, records), (east, north) in zip(tiles, places):
        height = (records[:, 3] >> 8) * encoding["heightStep"]
        radius = (records[:, 3] & 255) * encoding["radiusStep"]
        kind, land = decide(
            east, north, height, radius, records[:, 0], records[:, 1], cover, cover_transform
        )
        kinds.append(kind)
        lands.append(land)
    kind_all = np.concatenate(kinds)
    if named:
        tree = cKDTree(every)
        points = np.array([(e, n) for e, n, _ in named])
        distance, nearest = tree.query(points, distance_upper_bound=MATCH)
        matched = 0
        for (_, _, k), d, i in zip(named, distance, nearest):
            if np.isfinite(d):
                kind_all[i] = k
                matched += 1
        print(f"  {matched} of {len(named)} named trees matched a lidar tree within {MATCH} m")

    total = np.bincount(kind_all, minlength=len(KIND_NAMES))
    for name, n in zip(KIND_NAMES, total):
        print(f"  {name}: {n} ({n / len(kind_all):.1%})")

    land_all = np.concatenate(lands)
    for code, name in [(PLANTED, "planted"), (NATIVE, "native"), (KANUKA_LAND, "kānuka land"), (SCRUB_LAND, "scrub"), (DECIDUOUS, "deciduous"), (NEEDLES, "osm needles"), (BROADLEAF, "osm broadleaf"), (0, "other")]:
        print(f"  on {name}: {(land_all == code).sum()} trees")
    if dry:
        return

    groundq_max = (1 << GROUND_BITS) - 1
    digest = hashlib.sha256()
    written = 0
    for t, (x, y, records) in enumerate(tiles):
        kind = kind_all[starts[t] : starts[t + 1]]
        ground = ground_of(records, encoding)
        q = np.round((ground + GROUND_OFFSET) * GROUND_SCALE)
        assert q.min(initial=0) >= 0 and q.max(initial=0) <= groundq_max, (x, y, ground.min(), ground.max())
        out = records.copy()
        out[:, 2] = (kind << GROUND_BITS) | q.astype(np.uint16)
        start = 0
        count = len(out)
        for band, fraction in enumerate(manifest["bands"]):
            end = band_end(count, fraction)
            path = TREES_DIR / str(band) / str(x) / f"{y}.bin"
            if end > start:
                body = out[start:end].tobytes()
                path.write_bytes(body)
                digest.update(body)
                written += len(body)
            elif path.exists():
                path.unlink()
            start = end

    manifest["attribution"] = (
        "LINZ LiDAR 1m DSM and DEM and 2025 aerial photography (CC BY 4.0); kinds from the Land Cover Database (LCDB v3), "
        "Manaaki Whenua and the Ministry for the Environment, via Greater Wellington (CC BY), "
        "and OpenStreetMap (ODbL)"
    )
    manifest["encoding"] = {
        **encoding,
        "ground": {"offset": GROUND_OFFSET, "scale": GROUND_SCALE},
        "kindBits": KIND_BITS,
    }
    manifest["kinds"] = KIND_NAMES
    manifest["version"] = digest.hexdigest()[:10]
    (TREES_DIR / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":"), ensure_ascii=False))
    print(f"  {len(kind_all)} trees, {written / 1e6:.1f}MB, version {manifest['version']}")


def main():
    args = sys.argv[1:]
    council = "--council" in args
    if council:
        print("--council: council lists without a licence to reuse; don't publish what this writes")
    if "fetch" in args:
        fetch(council)
        return
    build(council, dry="--dry" in args)


if __name__ == "__main__":
    main()

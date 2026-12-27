"""
Each building's roof grey, from LINZ's aerial photos, for build_tiles.mjs to
put in its seed (see seedOf there) in place of a hashed one. The scene is
greyscale, so only how light the roof is matters: dark iron, grey tile, pale
membrane.

The photos are read from LINZ's open imagery bucket (nz-imagery on AWS, CC BY
4.0, no key), the 2025 urban surveys first (Wellington City, Porirua, Hutt
City, Upper Hutt, 7.5 cm) and the 2025-26 rural one where they don't reach,
each at an overview of about 0.6 m (0.8 m rural): plenty for a roof, and a
second or so a sheet. Sheets are cached in .cache/buildings/ortho/.

For each roof (the triangles build_tiles.mjs dumps with ROOF_DUMP=…):
  - its plan is drawn into the photo's pixels and eaten into by EDGE, so
    gutters, eaves' shadows and the ground beside it don't count;
  - pixels that are plants (more green than red and blue: trees over the
    roof) are left out;
  - each face's (triangles sharing a slope and aspect) median linear
    luminance is taken, so shadow over part of a face doesn't move it;
  - the faces' medians are put on one footing for the sun: the photos
    have the sun's light baked in, a roof face toward it brighter than one
    away. The sun's direction and the sky's share of the light are fitted
    per survey, as what makes the faces of each building most alike, and
    each face is divided by how lit that model says it was, relative to a
    flat roof;
  - the roof's value is the faces' median, weighted by their pixels.
Roofs with too few clean pixels, or under too much canopy, or taller than
TALL (the photos aren't true orthos: a tower's roof leans off its
footprint), go by the photo on the council's own model if there is one
(sample_faces.py, 2022), put on the aerial ones' footing a suburb at a time.
Any still without get one drawn from everyone else's spread.

Each is kept as its share of its survey's middle roof, which takes out how
differently they were exposed, and that's spread over 1..LEVELS the way wall.ts
reads it back. So the scene has as many pale roofs, and as pale, as there are.

The council's ids repeat from ward to ward, so roofs go by where they are too.

Output: .cache/buildings/roof_tones.json
  {"levels": 31, "surveys": {...}, "spread": [levels, evenly by how common],
   "tones": {"<f|w><id>@<e>,<n>": 1..31, ...}}

Usage:
  ROOF_DUMP=.cache/buildings/roofs_dump.bin node scripts/buildings/build_tiles.mjs
  .cache/facades/venv/bin/python scripts/buildings/sample_faces.py
  .venv-terrain/bin/python -I scripts/buildings/build_roof_tones.py
  node scripts/buildings/build_tiles.mjs
"""

import json
import math
import os
import struct
import sys
import time
import urllib.request
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform_bounds
from scipy import ndimage
from scipy.spatial import cKDTree

ROOT_DIR = Path(__file__).resolve().parents[2]
CACHE = ROOT_DIR / ".cache" / "buildings"
DUMP = CACHE / "roofs_dump.bin"
ORTHO = CACHE / "ortho"
OUT = CACHE / "roof_tones.json"
FACES = CACHE / "faces"

BUCKET = "https://nz-imagery.s3.ap-southeast-2.amazonaws.com/wellington"

# Surveys, most wanted first: (collection, overview level to read). The
# urban ones' overviews go 2, 4, 8, 16, 32 times coarser; level 2 is 8×.
SURVEYS = [
    ("wellington_2025_0.075m", 2),
    ("porirua_2025_0.075m", 2),
    ("hutt-city_2025_0.075m", 2),
    ("upper-hutt_2025_0.075m", 2),
    ("wellington_2025_0.2m", 1),
]

LEVELS = 31
# A roof's grey over ROOF in src/components/scene/buildings/wall.ts, darkest and
# palest, as its ROOF_SPREAD; and the middle roof's, which keeps the city as
# light all told as an even spread of 0.35 to 1.9 had it.
SPREAD = (0.12, 3.2)
MIDDLE = 0.93
# Metres eaten off the roof's plan: gutters, eaves, the ground beside it.
EDGE = 0.9
# Less for small roofs, whose middle would be gone.
EDGE_SMALL = 0.45
SMALL_AREA = 60
# At least this many clean pixels, and this share of the eaten plan.
MIN_PIXELS = 6
MIN_CLEAN = 0.35
# Taller than this, m, the photo's roof isn't over the footprint.
TALL = 25
# A pixel is plant when (2g - r - b) / (r + g + b) is over this.
GREEN = 0.06
# Faces: triangles whose normals are within this (cosine) are one face.
SAME_FACE = 0.985
# A face this near flat (normal z) is lit as a flat roof.
FLAT = 0.995
# On the council's models (sample_faces.py): which side is the roof, how many
# points on it are enough, how much of it leaves can have, and how near their
# plans are to the scene's, m.
TOP, POINTS, LEAVES, MATCH = 16, 30, 0.5, 0.3

ENV = dict(
    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
    GDAL_HTTP_MULTIRANGE="YES",
    GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES",
    GDAL_HTTP_MAX_RETRY="4",
    GDAL_HTTP_RETRY_DELAY="2",
)


def read_dump(path):
    """The buildings build_tiles.mjs wrote: key, first corner, height, triangles."""
    data = path.read_bytes()
    (count,) = struct.unpack_from("<I", data, 0)
    o = 4
    out = []
    for _ in range(count):
        source, ident, e0, n0, height, tris = struct.unpack_from("<Bdddfi", data, o)
        o += struct.calcsize("<Bdddfi")
        corners = np.frombuffer(data, dtype="<f4", count=tris * 9, offset=o).reshape(tris, 3, 3)
        o += tris * 36
        key = f"{'f' if source else 'w'}{int(ident)}"
        out.append((key, e0, n0, height, corners.astype(np.float64)))
    return out


def key_of(building):
    """As build_tiles.mjs has it: ids alone repeat between wards."""
    ident, e0, n0, *_ = building
    return f"{ident}@{math.floor(e0)},{math.floor(n0)}"


def fetch_json(url, tries=6):
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except OSError:
            if attempt == tries - 1:
                raise
            time.sleep(2**attempt)


def survey_items(name):
    """Each sheet of a survey: its file and its bounds in NZTM (from STAC)."""
    cache = ORTHO / name / "items.json"
    if cache.exists():
        return json.loads(cache.read_text())
    base = f"{BUCKET}/{name}/rgb/2193"
    collection = fetch_json(f"{base}/collection.json")
    hrefs = [l["href"] for l in collection["links"] if l["rel"] == "item"]

    def item(href):
        d = fetch_json(f"{base}/{href.lstrip('./')}")
        w, s, e, n = transform_bounds("EPSG:4326", "EPSG:2193", *d["bbox"])
        tiff = d["assets"]["visual"]["href"].lstrip("./")
        return {"tiff": f"{base}/{tiff}", "bounds": [w, s, e, n]}

    with ThreadPoolExecutor(8) as pool:
        items = list(pool.map(item, hrefs))
    meta = {
        "title": collection.get("title"),
        "license": collection.get("license"),
        "interval": collection["extent"]["temporal"]["interval"][0],
        "items": items,
    }
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(meta))
    return meta


def sheet(name, item, level):
    """The sheet at the overview, cached: RGB uint8 and its transform."""
    stem = Path(item["tiff"]).stem
    cache = ORTHO / name / f"{stem}.npz"
    if cache.exists():
        z = np.load(cache)
        return z["rgb"], tuple(z["transform"])
    with rasterio.Env(**ENV):
        with rasterio.open("/vsicurl/" + item["tiff"], overview_level=level) as src:
            rgb = src.read(indexes=[1, 2, 3])
            t = src.transform
    transform = (t.c, t.f, t.a, t.e)
    # Whole or not at all: another worker may be after it too.
    part = cache.with_suffix(f".{os.getpid()}.npz")
    np.savez_compressed(part, rgb=rgb, transform=np.array(transform))
    part.replace(cache)
    return rgb, transform


def linear():
    c = np.arange(256) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


LINEAR = linear()


@lru_cache(12)
def held(name, index):
    level = dict(SURVEYS)[name]
    return sheet(name, survey(name)["items"][index], level)


@lru_cache(None)
def survey(name):
    return survey_items(name)


@lru_cache(None)
def bounds_of(name):
    return np.array([item["bounds"] for item in survey(name)["items"]])


def pixels(name, index, rows, columns):
    """A block of a sheet's pixels, with its neighbours' where it runs off."""
    rgb, (x0, y0, rx, ry) = held(name, index)
    (r0, r1), (c0, c1) = rows, columns
    if r0 >= 0 and c0 >= 0 and r1 <= rgb.shape[1] and c1 <= rgb.shape[2]:
        return rgb[:, r0:r1, c0:c1]
    out = np.zeros((3, r1 - r0, c1 - c0), np.uint8)
    w, s, e, n = bounds_of(name).T
    near = np.flatnonzero((w < x0 + c1 * rx) & (e > x0 + c0 * rx)
                          & (s < y0 + r0 * ry) & (n > y0 + r1 * ry))
    for k in near:
        other, (x, y, _, _) = held(name, int(k))
        # How far this one's corner is from the first's, in pixels.
        dc, dr = round((x - x0) / rx), round((y - y0) / ry)
        top, bottom = max(r0, dr), min(r1, dr + other.shape[1])
        left, right = max(c0, dc), min(c1, dc + other.shape[2])
        if top < bottom and left < right:
            out[:, top - r0:bottom - r0, left - c0:right - c0] = (
                other[:, top - dr:bottom - dr, left - dc:right - dc])
    return out


def faces_of(corners):
    """Triangles grouped into faces by normal; each face's unit normal."""
    a, b, c = corners[:, 0], corners[:, 1], corners[:, 2]
    n = np.cross(b - a, c - a)
    length = np.linalg.norm(n, axis=1)
    ok = length > 1e-9
    n[ok] /= length[ok, None]
    n[n[:, 2] < 0] *= -1
    face = np.full(len(n), -1)
    normals = []
    for i in np.argsort(-length):
        if not ok[i]:
            continue
        for f, m in enumerate(normals):
            if n[i] @ m > SAME_FACE:
                face[i] = f
                break
        else:
            face[i] = len(normals)
            normals.append(n[i])
    return face, np.array(normals)


def roof_pixels(corners, face, e0, n0, transform):
    """Pixels inside the eaten plan, each with its face."""
    x0, y0, rx, ry = transform
    e = corners[:, :, 0] + e0
    n = corners[:, :, 1] + n0
    cols = (e - x0) / rx
    rows = (n - y0) / ry
    c0, c1 = int(np.floor(cols.min())) - 1, int(np.ceil(cols.max())) + 1
    r0, r1 = int(np.floor(rows.min())) - 1, int(np.ceil(rows.max())) + 1
    cc, rr = np.meshgrid(np.arange(c0, c1) + 0.5, np.arange(r0, r1) + 0.5)
    label = np.full(cc.shape, -1)
    for t in range(len(corners)):
        if face[t] < 0:
            continue
        (ax, bx, cx), (ay, by, cy) = cols[t], rows[t]
        det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(det) < 1e-12:
            continue
        w0 = ((by - cy) * (cc - cx) + (cx - bx) * (rr - cy)) / det
        w1 = ((cy - ay) * (cc - cx) + (ax - cx) * (rr - cy)) / det
        inside = (w0 >= 0) & (w1 >= 0) & (w0 + w1 <= 1)
        label[inside] = face[t]
    plan = label >= 0
    area = plan.sum() * abs(rx * ry)
    edge = EDGE if area >= SMALL_AREA else EDGE_SMALL
    steps = max(1, int(round(edge / abs(rx))))
    eaten = ndimage.binary_erosion(plan, iterations=steps)
    return (r0, c0), label, eaten


def read_roofs(job):
    """Each roof on one sheet: its faces' normals, values and weights, or why not."""
    (name, index), roofs = job
    _, transform = held(name, index)
    out = []
    for i, (_, e0, n0, height, corners) in roofs:
        if height > TALL:
            out.append((i, "tall"))
            continue
        face, normals = faces_of(corners)
        if not len(normals):
            out.append((i, "no roof"))
            continue
        (r0, c0), label, eaten = roof_pixels(corners, face, e0, n0, transform)
        h, w = label.shape
        rgb = pixels(name, index, (r0, r0 + h), (c0, c0 + w))
        lum = np.tensordot([0.2126, 0.7152, 0.0722], LINEAR[rgb], 1)
        whole = rgb.astype(np.float32)
        green = (2 * whole[1] - whole[0] - whole[2]) / (whole.sum(axis=0) + 1) > GREEN
        clean = eaten & ~green & (rgb.sum(axis=0) > 0)
        values, weights, ns = [], [], []
        if clean.sum() >= MIN_PIXELS and clean.sum() >= MIN_CLEAN * eaten.sum():
            for f in range(len(normals)):
                px = lum[clean & (label == f)]
                if len(px) >= 3:
                    values.append(np.median(px))
                    weights.append(len(px))
                    ns.append(normals[f])
        if not values or min(values) <= 0:
            out.append((i, "too few clean pixels"))
        else:
            out.append((i, (name, np.array(ns), np.array(values), np.array(weights, float))))
    return out


def council_roofs(buildings):
    """How light each council roof is on its own model, and its suburb."""
    own = [i for i, b in enumerate(buildings) if b[0][0] == "w"]
    plans = np.array([
        [e + c[:, :, 0].min(), n + c[:, :, 1].min(), e + c[:, :, 0].max(), n + c[:, :, 1].max()]
        for _, e, n, _, c in (buildings[i] for i in own)])
    tree, out = cKDTree(plans), {}
    for file in sorted(FACES.glob("*.npz")):
        if file.name.endswith(".partial.npz"):
            continue
        z = np.load(file)
        side = dict(zip(json.loads(str(z["fields"])), z["rows"].T))
        ok = ((side["side"] == TOP) & (side["kept"] >= POINTS)
              & (side["leaves"] < LEAVES * side["seen"]))
        gap, at = tree.query(z["rows"][ok][:, :4], distance_upper_bound=MATCH)
        for g, k, light in zip(gap, at, side["p50"][ok]):
            if np.isfinite(g) and light > 0:
                out[own[k]] = (file.stem, math.log(light))
    return out


def on_footing(value, council):
    """What the council's photos say of the roofs `value` is missing."""
    out, suburbs = {}, defaultdict(list)
    for i, (suburb, light) in council.items():
        suburbs[suburb].append((i, light))
    for roofs in suburbs.values():
        both = np.array([(light, value[i]) for i, light in roofs if i in value])
        if len(both) < 30:
            continue
        a, b = np.median(both, axis=0)
        spread = np.median(abs(both - (a, b)), axis=0)
        slope = np.clip(spread[1] / max(spread[0], 1e-6), 0.5, 1.5)
        out.update((i, b + slope * (light - a)) for i, light in roofs if i not in value)
    return out


def level_of(share):
    """A roof's level by its share of the middle one's light: evenly in the
    square root, so the dark ones aren't all one."""
    low, high = np.sqrt(SPREAD)
    at = (np.sqrt(np.clip(share * MIDDLE, *SPREAD)) - low) / (high - low)
    return 1 + np.minimum(at * LEVELS, LEVELS - 1e-9).astype(int)


def sun_light(normals, sun, sky):
    """How lit each face was, relative to a flat roof."""
    direct = np.clip(normals @ sun, 0, None)
    return (sky + direct) / (sky + sun[2])


def fit_sun(samples):
    """
    The sun's direction and the sky's share that make each building's faces'
    values most alike: least summed variance of log(value / light) within
    buildings with two or more sloping faces.
    """
    normals = np.concatenate([ns for ns, _, _ in samples])
    logs = np.log(np.concatenate([v for _, v, _ in samples]))
    weights = np.concatenate([w for _, _, w in samples])
    owner = np.concatenate([np.full(len(v), j) for j, (_, v, _) in enumerate(samples)])
    totals = np.bincount(owner, weights)
    best = None
    for elevation in range(25, 80, 5):
        for azimuth in range(0, 360, 10):
            el, az = np.radians(elevation), np.radians(azimuth)
            # Azimuth clockwise from north: east is +x, north +y.
            sun = np.array([np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)])
            direct = np.clip(normals @ sun, 0, None)
            for sky in (0.15, 0.3, 0.5, 0.8, 1.2):
                x = logs - np.log((sky + direct) / (sky + sun[2]))
                mean = np.bincount(owner, weights * x) / totals
                spread = np.sum(weights * (x - mean[owner]) ** 2 / totals[owner])
                if best is None or spread < best[0]:
                    best = (spread, elevation, azimuth, sky, sun)
    _, elevation, azimuth, sky, sun = best
    return {"elevation": elevation, "azimuth": azimuth, "sky": sky}, sun


def main():
    buildings = read_dump(DUMP)
    print(f"{len(buildings)} roofs")

    centres = np.array([
        (e0 + c[:, :, 0].mean(), n0 + c[:, :, 1].mean()) for _, e0, n0, _, c in buildings
    ])

    # Which survey's sheet each building is on: the first survey that has one.
    owner = [None] * len(buildings)
    surveys = {}
    for name, _ in SURVEYS:
        surveys[name] = {k: survey(name)[k] for k in ("title", "license", "interval")}
        w, s, e, n = bounds_of(name).T
        left = np.array([i for i, o in enumerate(owner) if o is None], int)
        # A sheet at a time, by its own few roofs.
        for k in range(len(w)):
            x, y = centres[left].T
            on = (w[k] <= x) & (x < e[k]) & (s[k] <= y) & (y < n[k])
            for i in left[on]:
                owner[i] = (name, k)
            left = left[~on]
        print(f"  {name}: {sum(1 for o in owner if o and o[0] == name)} roofs")

    by_sheet = defaultdict(list)
    for i, o in enumerate(owner):
        if o is not None:
            by_sheet[o].append((i, buildings[i]))
    print(f"{len(by_sheet)} sheets to read; {owner.count(None)} roofs on none", flush=True)

    # Faces' values per building: (survey, normals, values, weights).
    measured = {}
    reasons = defaultdict(int)
    with ThreadPoolExecutor(8) as pool:  # Any not cached yet.
        list(pool.map(
            lambda o: (ORTHO / o[0] / f"{Path(survey(o[0])['items'][o[1]]['tiff']).stem}.npz")
            .exists() or held(*o), by_sheet))
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 4) - 2)) as pool:
        # Neighbours together, so their sheets are still to hand.
        for out in pool.map(read_roofs, sorted(by_sheet.items()), chunksize=8):
            for i, found in out:
                if isinstance(found, str):
                    reasons[found] += 1
                else:
                    measured[i] = found

        # The sun, per survey, from buildings with two or more sloping faces.
        rng, picked = np.random.default_rng(1), {}
        for name, _ in SURVEYS:
            samples = [
                (ns, v, w) for (s, ns, v, w) in measured.values()
                if s == name and len(v) >= 2 and (ns[:, 2] < FLAT).sum() >= 2
            ]
            if len(samples) >= 50:
                pick = rng.choice(len(samples), size=min(3000, len(samples)), replace=False)
                picked[name] = [samples[j] for j in pick]
        suns = {}
        for name, (fitted, sun) in zip(picked, pool.map(fit_sun, picked.values())):
            suns[name] = sun
            surveys[name]["sun"] = fitted
            print(f"  {name}: sun {fitted}")

    # Each roof's log light over its survey's middle one's.
    value = {}
    for i, (s, ns, v, w) in measured.items():
        if s in suns:
            v = v / sun_light(ns, suns[s], surveys[s]["sun"]["sky"])
        order = np.argsort(v)
        cumulative = np.cumsum(w[order]) / w.sum()
        value[i] = math.log(v[order][np.searchsorted(cumulative, 0.5)])
    for name, _ in SURVEYS:
        ids = [i for i in value if measured[i][0] == name]
        if not ids:
            continue
        middle = np.median([value[i] for i in ids])
        surveys[name]["roofs"] = len(ids)
        surveys[name]["luminance p10/50/90"] = [
            round(float(x), 4) for x in np.exp(np.percentile([value[i] for i in ids], [10, 50, 90]))]
        for i in ids:
            value[i] -= middle

    council = council_roofs(buildings)
    both = np.array([(light, value[i]) for i, (_, light) in council.items() if i in value])
    if len(both):
        print(f"the council's photos agree with the aerial ones: r {np.corrcoef(both.T)[0, 1]:.2f}")
    more = on_footing(value, council)
    value.update(more)

    ids = list(value)
    level = level_of(np.exp([value[i] for i in ids]))
    grey = np.square(np.interp((level - 0.5) / LEVELS, [0, 1], np.sqrt(SPREAD)))
    print(f"{len(ids)} of {len(buildings)} roofs toned, {len(more)} by the council's photos;"
          f" not by the aerial ones: {dict(reasons)}")
    print(f"mean grey {grey.mean():.3f} of ROOF, p5/25/50/75/95",
          np.percentile(grey, [5, 25, 50, 75, 95]).round(2))
    OUT.write_text(json.dumps({
        "levels": LEVELS,
        "surveys": surveys,
        "fallbacks": dict(reasons),
        "spread": np.quantile(level, (np.arange(256) + 0.5) / 256, method="nearest").tolist(),
        "tones": {key_of(buildings[i]): int(v) for i, v in zip(ids, level)},
    }))
    print(f"written {OUT}")


if __name__ == "__main__":
    sys.exit(main())

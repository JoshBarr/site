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
footprint), get none, and the scene hashes one as before.

The values are ranked within each survey and spread evenly over 1..LEVELS:
the scene's roofs keep the range and the spread of greys they had (an even
spread through material.ts ROOF_SPREAD), only now each is where its photo
puts it among them. Ranking within a survey also takes out how differently
each was exposed.

Output: .cache/buildings/roof_tones.json
  {"levels": 31, "surveys": {...}, "tones": {"<f|w><id>": 1..31, ...}}

Usage:
  ROOF_DUMP=.cache/buildings/roofs_dump.bin node scripts/buildings/build_tiles.mjs
  .venv-terrain/bin/python -I scripts/buildings/build_roof_tones.py
  node scripts/buildings/build_tiles.mjs
"""

import json
import struct
import sys
import time
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform_bounds
from scipy import ndimage

ROOT_DIR = Path(__file__).resolve().parents[2]
CACHE = ROOT_DIR / ".cache" / "buildings"
DUMP = CACHE / "roofs_dump.bin"
ORTHO = CACHE / "ortho"
OUT = CACHE / "roof_tones.json"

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
    np.savez_compressed(cache, rgb=rgb, transform=np.array(transform))
    return rgb, transform


def linear(srgb):
    c = srgb / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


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


def roof_pixels(corners, face, e0, n0, transform, shape):
    """Pixels inside the eaten plan, each with its face (or None if off sheet)."""
    x0, y0, rx, ry = transform
    e = corners[:, :, 0] + e0
    n = corners[:, :, 1] + n0
    cols = (e - x0) / rx
    rows = (n - y0) / ry
    c0, c1 = int(np.floor(cols.min())) - 1, int(np.ceil(cols.max())) + 1
    r0, r1 = int(np.floor(rows.min())) - 1, int(np.ceil(rows.max())) + 1
    if c0 < 0 or r0 < 0 or c1 >= shape[1] or r1 >= shape[0]:
        return None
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
    return (r0, c0), label, eaten, area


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
    for name, level in SURVEYS:
        meta = survey_items(name)
        surveys[name] = {k: meta[k] for k in ("title", "license", "interval")}
        bounds = np.array([it["bounds"] for it in meta["items"]])
        for i, (x, y) in enumerate(centres):
            if owner[i] is not None:
                continue
            inside = np.nonzero(
                (bounds[:, 0] <= x) & (x < bounds[:, 2]) & (bounds[:, 1] <= y) & (y < bounds[:, 3])
            )[0]
            if len(inside):
                owner[i] = (name, level, int(inside[0]))
        print(f"  {name}: {sum(1 for o in owner if o and o[0] == name)} roofs")

    by_sheet = defaultdict(list)
    for i, o in enumerate(owner):
        if o is not None:
            by_sheet[o].append(i)
    print(f"{len(by_sheet)} sheets to read; {owner.count(None)} roofs on none")

    items = {name: survey_items(name)["items"] for name, _ in SURVEYS}

    def load(key):
        name, level, index = key
        return key, sheet(name, items[name][index], level)

    # Faces' values per building: [(normals, values, weights)], by survey.
    measured = {}
    reasons = defaultdict(int)
    done = 0
    with ThreadPoolExecutor(8) as pool:
        for key, (rgb, transform) in pool.map(load, list(by_sheet)):
            lum = None
            for i in by_sheet[key]:
                k, e0, n0, height, corners = buildings[i]
                if height > TALL:
                    reasons["tall"] += 1
                    continue
                face, normals = faces_of(corners)
                if not len(normals):
                    reasons["no roof"] += 1
                    continue
                got = roof_pixels(corners, face, e0, n0, transform, rgb.shape[1:])
                if got is None:
                    reasons["off the sheet"] += 1
                    continue
                if lum is None:
                    lin = linear(rgb.astype(np.float32))
                    lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
                    s = rgb.astype(np.float32).sum(axis=0) + 1
                    green = (2 * rgb[1].astype(np.float32) - rgb[0] - rgb[2]) / s > GREEN
                    blank = rgb.sum(axis=0) == 0
                (r0, c0), label, eaten, area = got
                h, w = label.shape
                window = (slice(r0, r0 + h), slice(c0, c0 + w))
                clean = eaten & ~green[window] & ~blank[window]
                total = eaten.sum()
                if clean.sum() < MIN_PIXELS or total == 0 or clean.sum() < MIN_CLEAN * total:
                    reasons["too few clean pixels"] += 1
                    continue
                values, weights, ns = [], [], []
                for f in range(len(normals)):
                    px = lum[window][clean & (label == f)]
                    if len(px) < 3:
                        continue
                    values.append(np.median(px))
                    weights.append(len(px))
                    ns.append(normals[f])
                if not values or min(values) <= 0:
                    reasons["too few clean pixels"] += 1
                    continue
                measured[i] = (key[0], np.array(ns), np.array(values), np.array(weights, float))
            done += 1
            if done % 200 == 0:
                print(f"  {done}/{len(by_sheet)} sheets, {len(measured)} roofs")

    # The sun, per survey, from buildings with two or more sloping faces.
    suns = {}
    for name, _ in SURVEYS:
        samples = [
            (ns, v, w) for (s, ns, v, w) in measured.values()
            if s == name and len(v) >= 2 and (ns[:, 2] < FLAT).sum() >= 2
        ]
        if len(samples) < 50:
            suns[name] = None
            continue
        rng = np.random.default_rng(1)
        pick = rng.choice(len(samples), size=min(3000, len(samples)), replace=False)
        fitted, sun = fit_sun([samples[j] for j in pick])
        suns[name] = sun
        surveys[name]["sun"] = fitted
        print(f"  {name}: sun {fitted} from {len(samples)} roofs")

    # Each roof's value, then ranked within its survey into 1..LEVELS.
    value = {}
    for i, (s, ns, v, w) in measured.items():
        sun = suns.get(s)
        if sun is not None:
            v = v / sun_light(ns, sun, surveys[s]["sun"]["sky"])
        order = np.argsort(v)
        cumulative = np.cumsum(w[order]) / w.sum()
        value[i] = (s, v[order][np.searchsorted(cumulative, 0.5)])

    tones = {}
    for name, _ in SURVEYS:
        ids = [i for i, (s, _) in value.items() if s == name]
        if not ids:
            continue
        vals = np.array([value[i][1] for i in ids])
        ranks = np.argsort(np.argsort(vals))
        levels = 1 + np.minimum((ranks + 0.5) / len(ids) * LEVELS, LEVELS - 1e-9).astype(int)
        for i, level in zip(ids, levels):
            tones[buildings[i][0]] = int(level)
        surveys[name]["roofs"] = len(ids)
        q = np.percentile(vals, [10, 50, 90])
        surveys[name]["luminance p10/50/90"] = [round(float(x), 4) for x in q]

    reasons["on no survey"] = owner.count(None)
    print(f"{len(tones)} of {len(buildings)} roofs toned; none for: {dict(reasons)}")
    OUT.write_text(json.dumps({
        "levels": LEVELS,
        "surveys": surveys,
        "fallbacks": dict(reasons),
        "tones": tones,
    }))
    print(f"written {OUT}")


if __name__ == "__main__":
    sys.exit(main())

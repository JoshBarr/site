"""Photograph a block's walls square on, from the council's textured models.

  node scripts/buildings/fronts/walls.mjs newtown
  .cache/facades/venv/bin/python scripts/buildings/fronts/photos.py newtown

The models are WCC and AAM's of 2022 (CC BY 4.0), downloaded as needed.
Writes .cache/fronts/<block>/shots.pkl, for the finder. Nothing here ships.
"""
import io
import json
import math
import pickle
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from functools import partial
from pathlib import Path

import numpy as np
from PIL import Image
from rasterio.warp import transform
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from facade_sheets import meshes, paint  # noqa: E402
from facade_sources import CACHE, ROOT, assets, leaves  # noqa: E402

SERVICE = "Newtown_3D_Buildings"  # Unless the block names another.
WORK = ROOT / ".cache" / "fronts"
PPM = 12  # The photos' own resolution is about 13 texels a metre.
FINE = 2  # Sampled this many times finer each way, then averaged.
DATUM = -0.11  # Model roofs against the scene's, median of 421 houses.
BEHIND, FRONT = 0.4, 0.95  # Eaves inset our walls half a metre.
COVERED = 0.55  # Walls with less of a photo than this aren't read.
LEAFY = 0.35  # Nor those with more hedge than this in front of them.
WIDEST = 4096
CELL = 300  # A bigger block is done a square of this at a time, m.
ROADS = {"residential", "tertiary", "secondary", "primary", "unclassified",
         "living_street"}


def near(nodes, centre, reach):
    e, n = transform("EPSG:3857", "EPSG:2193",
                     *zip(*(node["obb"]["center"][:2] for node in nodes)))
    return [node for node, x, y in zip(nodes, e, n)
            if math.hypot(x - centre[0], y - centre[1])
            < reach + max(node["obb"]["halfSize"])]


def load(service, node):
    """A leaf's wall triangles, with its photo: red, green, blue, luminance,
    whether a camera saw it and whether it's leaves."""
    mesh = node["mesh"]
    root = CACHE / service
    draco = (root / f'{mesh["geometry"]["resource"]}.drc').read_bytes()
    photo = (root / f'{mesh["material"]["resource"]}.jpg').read_bytes()
    rgb = np.asarray(Image.open(io.BytesIO(photo)).convert("RGB")).astype(int)
    # What no camera saw is filled with speckle, exactly neutral, as no
    # photo is.
    neutral = (np.ptp(rgb, axis=2) <= 1).astype("f4")
    seen = ndimage.uniform_filter(neutral, 9) < 0.97
    seen = ~ndimage.binary_dilation(~seen, iterations=4)
    red, green, blue = np.moveaxis(rgb, 2, 0)
    leafy = (green - red > 6) & (green - blue > 6)
    rgb = rgb / 255
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    grey = linear @ [0.2126, 0.7152, 0.0722]
    layers = np.dstack([linear, grey, seen, leafy]).astype("f4")
    out = []
    for _, xyz, uv in meshes(node, draco):
        normal = np.cross(xyz[:, 1] - xyz[:, 0], xyz[:, 2] - xyz[:, 0])
        area = np.linalg.norm(normal, axis=1)
        keep = (area > 1e-3) & (abs(normal[:, 2]) < 0.5 * area)
        if keep.any():
            out.append((xyz[keep], uv[keep], normal[keep] / area[keep, None]))
    return out, layers


def photograph(job):
    wall, sources = job
    t = np.array(wall["triangles"], dtype=float)
    normal = np.array(wall["normal"])  # Scene x and z.
    right = np.array([normal[1], -normal[0]])
    above = np.array(wall["above"]) / 65535 * 800 - 160
    u, y = t[:, :, [0, 2]] @ right, t[:, :, 1]
    # Nothing under the ground shows. Its photos are of nothing, too.
    foot = (y - above).min() - 0.3
    lo = np.array([u.min(), max(y.min(), foot)])
    hi = np.array([u.max(), y.max()])
    size = np.ceil((hi - lo) * PPM).astype(int)
    if size.min() < 5 or size[0] > WIDEST:
        return None
    w, h = size * FINE
    scale = PPM * FINE
    at = t[0, 0, [0, 2]] @ normal
    shape = np.zeros((h, w, 2), dtype="f4")
    flat = np.stack([(u - lo[0]) * scale, (hi[1] - y) * scale, np.zeros_like(u)], 2)
    ones = np.ones((1, 1, 2), dtype="f4")
    for tri in flat:
        paint(shape, np.full((h, w), -np.inf), tri, np.zeros((3, 2)), ones)
    inside = shape[:, :, 1] > 0

    canvas, depth = np.zeros((h, w, 6), dtype="f4"), np.full((h, w), -np.inf)
    origin = wall["origin"]
    for xyz, uv, n, layers in sources:
        x, z = xyz[:, :, 0] - origin[0], origin[1] - xyz[:, :, 1]
        d = x * normal[0] + z * normal[1] - at
        s = x * right[0] + z * right[1]
        v = xyz[:, :, 2] + wall["lift"] - DATUM
        facing = n[:, 0] * normal[0] - n[:, 1] * normal[1] > 0.7
        hit = (facing & (d.min(1) > -BEHIND) & (d.max(1) < FRONT)
               & (s.max(1) > lo[0]) & (s.min(1) < hi[0])
               & (v.max(1) > lo[1]) & (v.min(1) < hi[1]))
        for i in np.flatnonzero(hit):
            tri = np.stack([(s[i] - lo[0]) * scale, (hi[1] - v[i]) * scale, d[i]], 1)
            paint(canvas, depth, tri, uv[i], layers)

    seen = canvas[:, :, 4] > 0
    share = (seen & inside).sum() / max(inside.sum(), 1)
    planted = canvas[:, :, 5][seen & inside].mean() if share else 0
    if share < COVERED or planted > LEAFY:
        return None
    middle = float(np.median(canvas[:, :, 3][seen & inside]))
    # Carry the edges a little way into the gaps, then settle on the wall's
    # own tone, so there are no long smears.
    gap, (iy, ix) = ndimage.distance_transform_edt(~seen, return_indices=True)
    far = np.clip(gap / (0.5 * scale), 0, 1)[:, :, None]
    tone = np.median(canvas[:, :, :3][seen & inside], axis=0)
    rgb = canvas[:, :, :3][iy, ix] * (1 - far) + tone * far

    def shrink(a):
        return a.reshape(size[1], FINE, size[0], FINE, -1).mean((1, 3)).squeeze()

    # Every wall at the same exposure, as sRGB.
    c = np.clip(shrink(rgb) / max(middle, 2e-3) * 0.32, 0, 1)
    srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    return dict(
        rgb=(srgb * 255 + 0.5).astype("u1"),
        known=shrink(seen & inside).astype("f2"),
        leaves=shrink((canvas[:, :, 5] > 0) | ~seen).astype("f2"),
        left=float(lo[0]), foot=float(lo[1]), top=float(hi[1]))


def rays(walls, segments, own=None):
    """How far in front of the middle of each wall the first segment is, m.
    `own` is the walls' own places among the segments."""
    d = segments[:, 2:] - segments[:, :2]
    out = []
    for i, wall in enumerate(walls):
        a, _, b = np.array(wall["triangles"][0])[:, [0, 2]]
        n = np.array(wall["normal"])
        s = segments[:, :2] - ((a + b) / 2 + n * 0.3)
        det = n[0] * d[:, 1] - n[1] * d[:, 0]
        det = np.where(abs(det) < 1e-6, 1e9, det)
        ray = (s[:, 0] * d[:, 1] - s[:, 1] * d[:, 0]) / det
        along = (s[:, 0] * n[1] - s[:, 1] * n[0]) / det
        ok = (ray > 0) & (along >= -0.1) & (along <= 1.1)
        if own is not None:
            ok[own[i]] = False
        out.append(float(ray[ok].min()) if ok.any() else 99.0)
    return out


def streets(origin, centre, reach):
    data = json.loads((ROOT / ".cache/terrain/osm_roads.json").read_text())
    data = data.get("elements", data)
    ways = [way["geometry"] for way in data if len(way.get("geometry") or []) > 1
            and way.get("tags", {}).get("highway") in ROADS]
    e, n = np.array(transform("EPSG:4326", "EPSG:2193",
                              [p["lon"] for way in ways for p in way],
                              [p["lat"] for way in ways for p in way]))
    out, start = [], 0
    for way in ways:
        own = slice(start, start := start + len(way))
        if np.hypot(e[own] - centre[0], n[own] - centre[1]).min() > reach + 400:
            continue
        x, z = e[own] - origin[0], origin[1] - n[own]
        out += zip(x[:-1], z[:-1], x[1:], z[1:])
    return np.array(out)


def cells(walls, origin):
    """The numbers of the walls to photograph, by the square they stand in."""
    out = {}
    for i, wall in enumerate(walls):
        if not wall["elsewhere"] and not wall["hidden"]:
            x, z = np.array(wall["triangles"])[:, :, [0, 2]].mean((0, 1))
            square = int((x + origin[0]) // CELL), int((origin[1] - z) // CELL)
            out.setdefault(square, []).append(i)
    return out


def main():
    block = sys.argv[1]
    blocks = json.loads((Path(__file__).parent / "blocks.json").read_text())
    service = blocks[block].get("service", SERVICE)
    data = json.loads((WORK / block / "walls.json").read_text())
    origin, walls = data["origin"], data["walls"]
    shots = {}
    with ThreadPoolExecutor(6) as pool, ProcessPoolExecutor(6) as painters:
        nodes = leaves(service, pool)
        for (i, j), numbers in cells(walls, origin).items():
            middle = (i + 0.5) * CELL, (j + 0.5) * CELL
            own = near(nodes, middle, CELL * 0.75)
            list(pool.map(lambda node: assets(service, node), own))
            sources = [(*mesh, layers) for models, layers in pool.map(partial(load, service), own)
                       for mesh in models]
            if not sources:
                continue
            boxes = np.array([[*s[0][:, :, :2].min((0, 1)), *s[0][:, :, :2].max((0, 1))]
                              for s in sources])
            jobs, asked = [], []
            for k in numbers:
                t = np.array(walls[k]["triangles"])
                e, n = t[:, :, 0] + origin[0], origin[1] - t[:, :, 2]
                hit = ((boxes[:, 0] < e.max() + 1) & (boxes[:, 2] > e.min() - 1)
                       & (boxes[:, 1] < n.max() + 1) & (boxes[:, 3] > n.min() - 1))
                if hit.any():
                    asked.append(k)
                    jobs.append((dict(walls[k], origin=origin),
                                 [sources[m] for m in np.flatnonzero(hit)]))
            shots.update((k, shot) for k, shot in zip(
                asked, painters.map(photograph, jobs, chunksize=16)) if shot)
            print(f"{len(own)} models, {len(shots)} photos", flush=True)
            del sources, jobs  # Before the next square's are loaded.
    order = sorted(shots)
    taken = [walls[k] for k in order]
    ends = np.array([[*w["triangles"][0][0][::2], *w["triangles"][0][2][::2]] for w in walls])
    clear = rays(taken, ends, order)
    middle = ends.reshape(-1, 2).mean(0)
    reach = np.hypot(*(ends.reshape(-1, 2) - middle).T).max()
    street = rays(taken, streets(
        origin, (middle[0] + origin[0], origin[1] - middle[1]), reach))
    out = [dict(shots[k], clear=c, street=s, **{key: wall[key] for key in (
                "tile", "corners", "building", "normal", "boxes")},
                low=wall["triangles"][0][1][1])
           for k, wall, c, s in zip(order, taken, clear, street)]
    (WORK / block / "shots.pkl").write_bytes(pickle.dumps(out))
    print(len(out), "of", sum(not w["elsewhere"] for w in walls), "walls photographed")


if __name__ == "__main__":
    main()

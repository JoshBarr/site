"""How light each side of each council model is in its own photos.

  .cache/facades/venv/bin/python scripts/buildings/sample_faces.py [service …]

The council's textured models (WCC and AAM, 2022, CC BY 4.0) have a photo on
every wall and roof. This reads points spread evenly over each building's
faces, and writes what was seen a side at a time, for build_tones.py:
.cache/buildings/faces/<service>.npz. Every suburb takes a few minutes, and
those done already are skipped.
"""
import io
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
from facade_sheets import meshes  # noqa: E402
from facade_sources import CACHE, ROOT, assets, leaves  # noqa: E402

OUT = ROOT / ".cache" / "buildings" / "faces"
DENSITY = 9  # Points a square metre.
MOST = 6000  # And on a building's one side at most.
SIDES = 16  # Ways a wall can face. Roofs are the one after.
FOOT, HEAD = 0.5, 0.35  # Hedges and splashes, and the eaves' shade, m.
SHARES = [10, 25, 40, 50, 60, 75, 90]
# Shade is lit by the sky alone, which is bluer, so how light each point is
# goes with how blue it is: steps of log luminance, and of log blue over red.
LIGHTS = np.linspace(np.log(0.005), 0, 25)
BLUES = np.linspace(-0.55, 0.55, 12)


def texels(photo):
    """The photo, linear, with what no camera saw and what's leaves."""
    rgb = np.asarray(Image.open(io.BytesIO(photo)).convert("RGB"))
    whole = rgb.astype("i2")
    # What no camera saw is filled with speckle, exactly neutral, as no
    # photo is.
    neutral = (np.ptp(whole, axis=2) <= 1).astype("f4")
    blank = ndimage.uniform_filter(neutral, 9) >= 0.97
    blank = ndimage.binary_dilation(blank, iterations=4)
    red, green, blue = np.moveaxis(whole, 2, 0)
    leafy = (green - red > 6) & (green - blue > 6)
    c = np.arange(256) / 255
    linear = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return linear.astype("f4")[rgb], blank, leafy


def read(job):
    service, node = job
    mesh = node["mesh"]
    root = CACHE / service
    draco = (root / f'{mesh["geometry"]["resource"]}.drc').read_bytes()
    photo = (root / f'{mesh["material"]["resource"]}.jpg').read_bytes()
    linear, blank, leafy = texels(photo)
    size = np.array(blank.shape[::-1])
    chance = np.random.default_rng(node["index"])
    out = []

    for _, xyz, uv in meshes(node, draco):
        normal = np.cross(xyz[:, 1] - xyz[:, 0], xyz[:, 2] - xyz[:, 0])
        area = np.linalg.norm(normal, axis=1)
        ok = area > 1e-3
        if not ok.any():
            continue
        xyz, uv, area = xyz[ok], uv[ok], area[ok]
        normal = normal[ok] / area[:, None]
        up = normal[:, 2]
        way = np.round(np.arctan2(normal[:, 0], normal[:, 1]) / (2 * np.pi) * SIDES)
        side = np.where(up > 0.5, SIDES, way.astype(int) % SIDES)
        side[(up < -0.3) | ((up > 0.3) & (up <= 0.5))] = -1
        low, high = xyz[:, :, 2].min(), xyz[:, :, 2].max()
        lo, hi = xyz[:, :, :2].min((0, 1)), xyz[:, :, :2].max((0, 1))

        for s in np.unique(side[side >= 0]):
            own = np.flatnonzero(side == s)
            half = area[own] / 2
            count = int(min(half.sum() * DENSITY, MOST))
            if count < 8:
                continue
            t = chance.choice(own, count, p=half / half.sum())
            a, b = chance.random((2, count))
            over = a + b > 1
            a[over], b[over] = 1 - a[over], 1 - b[over]
            w = np.stack([1 - a - b, a, b], 1)[:, :, None]
            z = (xyz[t] * w).sum(1)[:, 2]
            x, y = np.clip((uv[t] * w).sum(1) * size, 0, size - 1).astype(int).T
            keep = ~blank[y, x]
            if s < SIDES:
                # Each wall's own top: a lean-to's is under the roof's.
                keep &= (z > low + FOOT) & (z < xyz[t, :, 2].max(1) - HEAD)
            seen = int(keep.sum())
            leaves_on = int((leafy[y, x] & keep).sum())
            keep &= ~leafy[y, x]
            if keep.sum() < 8:
                continue
            rgb = linear[y[keep], x[keep]]
            grey = rgb @ np.array([0.2126, 0.7152, 0.0722], "f4")
            near = grey >= np.percentile(grey, 50)
            blue = np.log(np.maximum(rgb[:, 2], 2e-3) / np.maximum(rgb[:, 0], 2e-3))
            points, *_ = np.histogram2d(
                np.log(np.maximum(grey, 0.005)).clip(LIGHTS[0], LIGHTS[-1] - 1e-6),
                blue.clip(BLUES[0], BLUES[-1] - 1e-6), (LIGHTS, BLUES))
            out.append(([*lo, *hi, low, high, s, half.sum(), up[own] @ half / half.sum(),
                         count, seen, leaves_on, keep.sum(),
                         *np.percentile(grey, SHARES), *np.median(rgb[near], axis=0)],
                        points.astype("u2")))
    return out


FIELDS = ["w", "s", "e", "n", "low", "high", "side", "area", "up", "count", "seen",
          "leaves", "kept", *(f"p{p}" for p in SHARES), "red", "green", "blue"]


def main():
    wanted = sys.argv[1:] or [
        d.name for d in sorted(CACHE.iterdir()) if (d / "layer.json").exists()]
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(6) as pool, ProcessPoolExecutor(
            max(1, (os.cpu_count() or 4) - 2)) as readers:
        for service in wanted:
            file = OUT / f"{service}.npz"
            if file.exists():
                continue
            nodes = leaves(service, pool)
            list(pool.map(lambda node: assets(service, node), nodes))
            rows = [r for out in readers.map(read, [(service, n) for n in nodes], chunksize=8)
                    for r in out]
            tmp = file.with_suffix(".partial.npz")
            np.savez_compressed(tmp, rows=np.array([r for r, _ in rows], "f8"),
                                points=np.array([p for _, p in rows]),
                                fields=json.dumps(FIELDS))
            tmp.replace(file)
            print(service, len(nodes), "models,", len(rows), "sides", flush=True)


if __name__ == "__main__":
    main()

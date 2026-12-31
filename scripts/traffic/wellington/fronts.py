"""
Keep the ground level from a street to the fronts of its buildings.

Bare-earth lidar takes a verandah for the ground, or a car park's deck, and the
terrain's samples spread the bank a building's dug into out through its front.
Either way the ground heaps up over the footpath. A building that stands on the
street has its ground at the street's level, so that's as high as it's let be,
from the back of the footpath to a little way in under the roof as drawn.
"""

import gzip
import json
import subprocess
from functools import lru_cache

import numpy as np
import paving
from model import BASE, CACHE, ORIGIN, SCALE, Ground
from scipy.ndimage import (
    binary_propagation,
    distance_transform_edt,
    gaussian_filter,
    minimum_filter,
)

SQUARE = 1024
# Past a square's edge, to see the streets and roofs across it, m.
MARGIN = 48
# How far from a footpath the ground's looked at, and how far in under a roof
# it's held level, m. From there it climbs to the survey's again, unseen.
REACH = 14
IN = 8
# A roof's over the ground from this far above the street, m.
HEAD = 1.5
# Open ground carries on level while it's within this of the street, m, and
# this much more for every metre out.
LEVEL, SLOPE = 0.25, 0.06
# The terrain's samples spread a step this far, m. That near a roof, open
# ground's height is part what's under it.
SPREAD = 2.5
# A front further back than this, m, isn't on the street: it can be up a bank.
SET_BACK = 3
# So can one whose walls, or its neighbour's this near, m, stop this far over
# the street, m.
BESIDE = 3
STANDS = 0.8
# The ground lies this far under the seal, and over it behind a footpath, m.
UNDER, OVER = 4 / 32, 0.08
# Tall buildings: how high a roof is on average over this far around, m, from
# where they start to hide the lie of the land to where nothing's seen of it.
AROUND = 16
TALL = (2.5, 5)
# The terrain's relief on level ground.
FLAT = 64


def survey_roofs(xyz):
    """The roofs as drawn, by square kilometre (roofs.ts)."""
    squares = np.unique(np.floor(xyz[:, :2] * [1, -1] / SQUARE).astype(int), axis=0)
    (CACHE / "squares.json").write_text(json.dumps({"squares": squares.tolist()}))
    subprocess.run(
        ["node_modules/.bin/jiti", "scripts/traffic/wellington/roofs.ts"], check=True
    )
    return squares


@lru_cache(12)
def roofs(x, z):
    """The top of what's over each square metre, and its foot: nan if nothing."""
    file = CACHE / f"roofs/{x}_{z}.bin"
    if not file.exists():
        return np.full((2, SQUARE, SQUARE), np.nan, np.float32)
    raw = np.frombuffer(gzip.decompress(file.read_bytes()), "<i2").reshape(2, SQUARE, SQUARE)
    return np.where(raw[0] > -32768, raw / 100 / SCALE, np.nan).astype(np.float32)


def roofs_around(x, z):
    """A square's, with its margin, at each whole metre east and south."""
    pad = MARGIN + 1
    parts = [[roofs(x + i, z + j) for i in (-1, 0, 1)] for j in (-1, 0, 1)]
    box = slice(SQUARE - pad, 2 * SQUARE + pad)
    whole = np.block(parts)[:, box, box]
    # A point's under a roof if any of the four square metres it's a corner of is.
    near = [whole[:, a, b] for a in (slice(-1), slice(1, None)) for b in (slice(-1), slice(1, None))]
    return np.fmax.reduce([n[0] for n in near]), np.fmin.reduce([n[1] for n in near])


def scatter(grid, corners, step=0.7):
    """Lays triangles, in cells and heights, on a grid, the lowest on top."""
    length = np.linalg.norm(corners[:, :, :2] - np.roll(corners[:, :, :2], 1, axis=1), axis=2)
    parts = np.ceil(length.max(axis=1) / step).astype(int).clip(1)
    for n in np.unique(parts):
        sel = corners[parts == n]
        u, v = np.tril_indices(n + 1)
        weights = np.c_[n - u, u - v, v] / n
        for i in range(0, len(sel), 20000):
            p = (weights @ sel[i : i + 20000]).reshape(-1, 3)
            at = np.rint(p[:, :2]).astype(int)
            ok = ((at >= 0) & (at < grid.shape[0])).all(axis=1)
            np.minimum.at(grid, (at[ok, 1], at[ok, 0]), p[ok, 2])


def held(street, paved, roof, foot, ground):
    """The highest the ground's let be over a square, and inf elsewhere."""
    known = np.isfinite(street)
    far, (j, i) = distance_transform_edt(~known, return_indices=True)
    level = street[j, i]
    under = roof > level + HEAD
    # Not a house up a bank, over its retaining wall.
    foot = minimum_filter(np.where(under, foot, np.inf), size=2 * BESIDE + 1)
    under &= foot < level + STANDS
    near = distance_transform_edt(~under)
    climb = ground - level
    flat = climb < LEVEL + SLOPE * far
    flat |= (near < SPREAD) & (near + far < SET_BACK)
    open_ground = ~under & flat
    reached = binary_propagation(known, mask=(under | open_ground | known) & (far < REACH))
    # Leave what's under a back wall, or the yard behind would fall in.
    yard = ~under & ~reached & (climb > LEVEL)
    reached &= known | (distance_transform_edt(~yard) > SPREAD)
    cap = level + OVER + SLOPE * 0.5 * far + (far - IN).clip(0)
    cap = np.where(reached & ~known, cap, np.inf)
    # The seal's own cut comes after, with its apron.
    return np.where(known & paved, street - UNDER, cap)


def tall(roof, ground):
    """How far tall buildings hide the lie of the land, 0 to 1."""
    high = np.where(np.isnan(roof), 0, roof - ground).clip(0, 20)
    around = gaussian_filter(high[::2, ::2], AROUND / 2, mode="nearest")
    t = ((around - TALL[0]) / (TALL[1] - TALL[0])).clip(0, 1)
    return t * t * (3 - 2 * t)


def level(xyz, faces, start, shape):
    """
    Over grade.terrain's lattice, the highest the ground's let be, in its
    units, and the least its relief is.
    """
    cap = np.full(shape, 32767, np.int16)
    relief = np.zeros(shape, np.uint8)
    strips, sides = paving.strips()
    ground = Ground(ORIGIN, BASE)
    xz = lambda p: np.c_[p[:, 0], -p[:, 1], p[:, 2]]
    seal, path = xz(xyz)[faces], xz(strips)[sides]
    boxes = [(t[:, :, :2].min(axis=1), t[:, :, :2].max(axis=1)) for t in (seal, path)]
    side = SQUARE + 2 * MARGIN + 1
    counts = np.zeros(3, int)
    for x, z in survey_roofs(xyz):
        corner = np.array([x, z]) * SQUARE - MARGIN
        layers = []
        for corners, (lo, hi) in zip((seal, path), boxes):
            grid = np.full((side, side), np.inf)
            use = (hi >= corner).all(axis=1) & (lo <= corner + side).all(axis=1)
            scatter(grid, corners[use] - [*corner, 0])
            layers.append(grid)
        road, paved = layers
        street = np.minimum(road, paved)
        if not np.isfinite(street).any():
            continue
        i, j = np.meshgrid(corner[0] + np.arange(side), corner[1] + np.arange(side))
        height = (ground(np.c_[i.ravel(), -j.ravel()]) / SCALE).reshape(side, side)
        roof, foot = roofs_around(x, z)
        street = np.where(np.isfinite(street), street, np.nan)
        limit = held(street, np.isinf(road), roof, foot, height)
        hide = tall(roof, height)
        # Its own square kilometre, where the lattice has it.
        at = (corner + MARGIN + 32768 - start) // 2
        lo, hi = np.maximum(at, 0), np.minimum(at + SQUARE // 2, shape)
        box = tuple(slice(a, b) for a, b in zip(lo, hi))
        own = tuple(slice(a, b) for a, b in zip(lo - at + MARGIN // 2, hi - at + MARGIN // 2))
        part = limit[::2, ::2].T[own]
        cap[box] = np.where(np.isfinite(part), np.rint(part * 32), 32767)
        relief[box] = np.rint(hide.T[own] * FLAT)
        lower = np.isfinite(limit) & (limit < height - 0.1)
        counts += [lower.sum(), (lower & np.isnan(roof)).sum(), (hide > 0.5).sum()]
    print("ground held level: %d m2, %d of it in the open; among tall buildings %d" % (*counts[:2], 4 * counts[2]))
    return cap, relief

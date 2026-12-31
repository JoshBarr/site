"""Kerbs, verges and footpaths along the streets the council's survey leaves
out, where the aerial photos show them (scripts/gardens/streets.py)."""

import json
from pathlib import Path

import numpy as np
import paving
import regional
import shapely as g
import shrubs
from frontage import REGIONAL, STREET_TOP
from model import CACHE, ORIGIN, SCALE, unit
from scipy.spatial import cKDTree
from sections import columns, draw_in, levels, outward

SEEN = Path(".cache/gardens/kerbside.npz")
# A kerb takes its footpath from the lengths of street measured this near, m.
NEAR = 45
# Its footpath bends no quicker than this many points' average.
EASE = 6
# Kerbs stop this far from where the asphalt runs on into something else, m.
OPEN = 1.0


def openings(seal):
    """Asphalt the regional outline runs on into: the council's streets, bridges
    and the highways."""
    yield from g.get_parts(seal)
    for data in shrubs.streets():
        for road in data["roads"]:
            if road.get("deck") or road.get("bridge"):
                rows = np.array(road["rows"], float).reshape(-1, 9) / 10
                middle, half = rows[:, :2] * [1, -1], np.linalg.norm(rows[:, 2:4], axis=1).max()
                yield g.LineString(middle).buffer(half, cap_style="flat")
    lanes = json.loads(Path("public/roads/roads.json").read_text())["carriageways"]
    for way in lanes.values():
        points = np.array(way["points"]).reshape(-1, 3)[:, :2] - ORIGIN
        yield g.LineString(points).buffer(5, cap_style="flat")


def footpaths(xy, normal):
    """How far out from each kerb point its footpath starts and ends, m, nan
    where there's none, and whether there's a kerb at all."""
    seen = np.load(SEEN)
    # As far out as the kerb's drawn, not as it was when it was measured.
    at, out, edges = seen["xy"], seen["out"], seen["edges"]
    along = np.stack([-out[:, 1], out[:, 0]], axis=1)
    d, ids = cKDTree(at).query(xy, 12, distance_upper_bound=NEAR + 12)
    real = np.isfinite(d)
    ids = np.where(real, ids, 0)
    delta = xy[:, None] - at[ids]
    away, by = (delta * out[ids]).sum(axis=2), abs((delta * along[ids]).sum(axis=2))
    facing = (unit(normal)[:, None] * out[ids]).sum(axis=2)
    mine = real & (facing > 0.7) & (away > 1) & (away < 12) & (by < NEAR)
    weight = np.where(mine, 1 / (by + 6) ** 2, 0)
    path = np.isfinite(edges[ids, 1])
    total = weight.sum(axis=1)
    share = (weight * path).sum(axis=1) / np.maximum(total, 1e-9)
    weight = weight * path
    near = np.maximum(weight.sum(axis=1), 1e-9)
    start, end = (
        (weight * np.nan_to_num(edges[ids, k] - away)).sum(axis=1) / near for k in (1, 2)
    )
    has = (share > 0.4) & (end > 0.7)
    return np.where(has, start, np.nan), np.where(has, end, np.nan), total > 0


def kerbs(ground):
    """The streets' outline as a mesh, at the height it's drawn; its sections;
    and which edges get a kerb."""
    mesh, asphalt = regional.streets()
    g.prepare(asphalt)
    xyz, a, b = mesh["xyz"].copy(), mesh["a"], mesh["b"]
    xyz[:, 2] += STREET_TOP / SCALE
    xy = xyz[:, :2]
    # An outline's last point is its first again.
    same = cKDTree(xy).query_pairs(0.005, output_type="ndarray")
    first = np.arange(len(xy))
    first[same[:, 1]] = same[:, 0]
    a, b = first[a], first[b]
    a, b = a[a != b], b[a != b]
    normal, incoming, outgoing = outward(xy, a, b)
    start, end, known = footpaths(xy, normal)
    path = np.isfinite(start)
    # Round a corner between two streets, the footpath carries on.
    for _ in range(EASE):
        for step in (incoming, outgoing):
            gap = ~path & path[step] & known
            start[gap], end[gap] = start[step][gap], end[step][gap]
            path = np.isfinite(start)
    # Ease it from one length of street to the next.
    for _ in range(EASE):
        for edge in (start, end):
            around = np.stack([edge, edge[incoming], edge[outgoing]])
            count = np.isfinite(around).sum(axis=0)
            edge[path] = (np.nansum(around, axis=0) / np.maximum(count, 1))[path]
    start = np.where(path, start.clip(0.24, 5), 0.24)
    end = np.where(path, np.maximum(end, start + 0.9), 0.71)
    drives = cKDTree(np.load(REGIONAL)["vehicle"]).query(xy)[0]
    drop = ((drives - 1.05) / 1.3).clip(0, 1)
    rise = np.where(known, 0.145, 0.055) * (0.13 + 0.87 * drop)
    y = xyz[:, 2] * SCALE
    out = unit(normal)
    covered = ground.covers(xy) & ground.covers(xy + out * (end + paving.BERM)[:, None])
    # Not across the mouth of another street.
    middle = (xy[a] + xy[b]) / 2
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    others = np.array(list(openings(seal)))
    keep = known[a] & known[b] & covered[a] & covered[b] & (np.linalg.norm(xy[a] - xy[b], axis=1) > 0.04)
    far = middle + unit(normal[a] + normal[b]) * OPEN / 2
    # The city's asphalt is one huge shape: ask it for the points, not each
    # point for it.
    g.prepare(others)
    keep[g.STRtree(g.points(far)).query(others, predicate="dwithin", distance=OPEN)[1]] = False
    # Nor in the sea, or up a bank too steep to be a berm.
    ids = np.unique(np.r_[a[keep], b[keep]])
    steep = np.zeros(len(xy), bool)
    for edge in (start, end):
        steep[ids] |= abs(ground(xy[ids] + out[ids] * edge[ids, None]) - y[ids]) > 2.5
    keep &= (y[a] > 0.3) & (y[b] > 0.3) & ~steep[a] & ~steep[b]
    a, b = a[keep], b[keep]
    # A kerb's last point goes square out from it.
    normal = outward(xy, a, b)[0]
    way, start, end, reach, kept, met = paving.lay(
        xy, a, b, normal, start, end, lambda p: g.contains_xy(asphalt, *p.T)
    )
    covered &= ground.covers(xy + way * reach[:, None])
    kept &= covered[a] & covered[b]
    a, b = a[kept], b[kept]
    draw_in(xy, a, b, y + rise, way, start, end, reach, ground, np.zeros(len(xy), bool))
    paving.flatten(xy, a, b, way, start, end, reach)
    paving.close(xy, a, b, way, end, reach, met, np.zeros(len(xy), bool))
    heights = np.zeros((4, len(xy)))
    ids = np.unique(np.r_[a, b])
    heights[:, ids] = np.stack(
        levels(
            xy[ids], (y + rise)[ids], way[ids], start[ids], end[ids], reach[ids], ground, met[ids]
        )
    ) - y[ids]
    sections = columns(
        way, rise, start, end, reach, heights, path.astype(int) + 2 * (drop < 0.7)
    )
    print(f"{len(a)} kerbs beyond the survey, {path[a].sum()} of them with a footpath")
    return {"xyz": xyz, "a": a, "b": b}, sections, end

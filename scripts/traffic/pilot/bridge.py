"""Re-section a mapped road bridge while preserving the native deck and tracks."""

import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.optimize import minimize, LinearConstraint
import shapely as g

from network import observations, planes, sections, smooth
from survey import SITES, download


def clear_structure(data, road, rows, offset, ground, scale):
    # The modelled bridge extends beyond the traffic deck. Continue onto
    # the downhill approach, stopping before its next junction.
    downhill = rows[0, 5] > rows[-1, 5]
    deck = rows if downhill else rows[::-1]
    node = road["joins"][-1 if downhill else 1]
    (approach,) = [
        r for r in data["roads"] if r is not road and node in r.get("joins", [])[1::2]
    ]
    link = np.array(approach["rows"]).reshape(-1, 9)
    joins = dict(np.array(approach["joins"]).reshape(-1, 2))
    forward = joins.get(0) == node
    next_node = min((i if forward else len(link) - 1 - i) for i in joins if joins[i] != node)
    tail = (link if forward else link[::-1])[: min(11, next_node)]
    assert np.array_equal(deck[-1, :7], tail[0, :7])
    strip = np.vstack([deck, tail[1:]])
    n = len(strip)
    # Probe every metre along the seal and across both lanes. Fit a
    # nonnegative lift per row with a penalty on changes in longitudinal slope.
    t = np.arange(0, n - 1 + 0.1, 0.2)
    i = np.minimum(t.astype(int), n - 2)
    interp = np.zeros((len(t), n))
    interp[np.arange(len(t)), i] = 1 - (t - i)
    interp[np.arange(len(t)), i + 1] = t - i
    sample = interp @ strip
    across = np.linspace(-1, 1, 11)
    xz = (sample[:, None, :2] + sample[:, None, 2:4] * across[:, None]) * 0.1
    y = sample[:, 5:6] + abs(across) * (
        np.where(across < 0, sample[:, 4:5], sample[:, 6:7]) - sample[:, 5:6]
    )
    xz = xz.reshape(-1, 2)
    probes = np.c_[xz, ground(xz * [1, -1] - offset) / scale]
    raw = subprocess.check_output(
        ["node", Path(__file__).with_name("deck_floor.mjs")],
        input=json.dumps(probes.tolist()).encode(),
    )
    floor = np.array(json.loads(raw), float).reshape(y.shape)
    # A crossing below us or an unrelated building cannot lift the road.
    delta = floor - (y / 100 + 0.19 / scale)
    required = np.where(abs(delta) < 1.5, delta + 0.075, 0).max(axis=1)
    active = required > 0
    assert active.any(), "Expected the council structure at this bridge"
    penalty = np.diff(np.eye(n), n=2, axis=0)
    cost = np.eye(n) + 24 * penalty.T @ penalty
    result = minimize(
        lambda u: u @ cost @ u,
        np.zeros(n),
        jac=lambda u: 2 * cost @ u,
        bounds=[(0, 0)] + [(0, 1.5)] * (n - 2) + [(0, 0)],
        constraints=LinearConstraint(interp[active], required[active], np.inf),
        method="SLSQP",
    )
    assert result.success, result.message
    lift = np.rint(result.x * 100).astype(int)
    assert (interp @ lift / 100 >= required - 0.006).all()
    print("structure clearance probes", len(probes), "lift cm", lift)
    deck[:, 4:7] += lift[: len(deck), None]
    tail[:, 4:7] += lift[len(deck) - 1 :, None]
    assert np.array_equal(deck[-1, :7], tail[0, :7])
    approach["rows"] = link.ravel().tolist()


def walks(mesh, xy, half, height, paths, *, soffit=None, depth=0.38):
    # Extend the native fascias out to the WCC walkways. Both LODs keep
    # the outer parapet. Only the near view needs the kerb lip and joints.
    station = np.r_[0, np.linalg.norm(np.diff(xy, axis=0), axis=1).cumsum()]
    for sign in (-1, 1):
        edge = xy + sign * half
        normal = sign * half / np.linalg.norm(half, axis=1)[:, None]
        # Their width, or the middle of the surveyed ones to measure it from.
        width = np.full(len(xy), paths) if np.isscalar(paths) else (
            2 * g.distance(g.points(edge), paths)
        ).clip(1.45, 2.25)
        level = height[:, 1 + sign]

        def band(dest, inner, outer, tone, joint=0):
            rows = []
            for d, dy in (inner, outer):
                p = edge + normal * np.broadcast_to(d, level.shape)[:, None]
                rows.append([mesh.point(q, h, tone, s, joint)
                             for q, h, s in zip(p, level + dy, station)])
            left, right = rows[::sign]
            for a, b, c, d in zip(left, right, left[1:], right[1:]):
                dest.extend([a, c, b, b, c, d])

        band(mesh.near, (0, -0.02), (0, 0.14), 0.093)
        band(mesh.near, (0, 0.14), (0.2, 0.14), 0.218, 1)
        band(mesh.near, (0.2, 0.14), (width, 0.16), 0.171, 2)
        band(mesh.far, (0, 0), (width, 0.16), 0.151)
        for dest in (mesh.near, mesh.far):
            band(dest, (width, 0.16), (width, 1.08), 0.142)
            band(dest, (width, 1.08), (width + 0.17, 1.08), 0.22)
            bottom = -depth if soffit is None else soffit - level
            band(dest, (width + 0.17, 1.08), (width + 0.17, bottom), 0.115)
            if soffit is not None or depth > 0.38:
                # The deck's own underside carries on from the kerb.
                centre = 0 if soffit is None else -np.linalg.norm(half, axis=1)
                band(dest, (width + 0.17, bottom), (centre, bottom), 0.084)


def fit_bridge(site, name, data, mesh, scale, ground):
    (section,) = [a for a in sections(site, [name]) if a.bridge]
    matches = []
    for road in data["roads"]:
        if not road.get("bridge") or not road.get("deck"):
            continue
        rows = np.array(road["rows"]).reshape(-1, 9)
        xy = rows[:, :2] * [0.1, -0.1] - mesh.offset
        if section.axis.hausdorff_distance(g.LineString(xy)) < 12:
            matches.append((road, rows, xy))
    ((road, rows, xy),) = matches
    axis = g.LineString(xy)
    stations = g.line_locate_point(axis, g.points(xy))
    original = rows.copy()
    top = 0.19 / scale

    def prior(p):
        s = g.line_locate_point(axis, g.points(p))
        return np.interp(s, stations, original[:, 5] / 100 + top)

    xyz = observations(site, section.seal, prior)
    # Retain both approach rows exactly, including their crossfall. WCC
    # abutments and the traffic deck end at slightly different stations.
    mix = smooth(np.minimum(stations, axis.length - stations) / 16)
    for i in range(1, len(rows) - 1):
        w = rows[i, 2:4] * [0.1, -0.1]
        span = section.seal.intersection(g.LineString([xy[i] - 2 * w, xy[i] + 2 * w]))
        assert span.geom_type == "LineString" and 6 < span.length < 13
        a, b = np.array(span.coords)[[0, -1]]
        if (b - a) @ w < 0:
            a, b = b, a
        centre = xy[i] + mix[i] * ((a + b) / 2 - xy[i])
        half = w + mix[i] * ((b - a) / 2 - w)
        rows[i, :2] = np.rint((centre + mesh.offset) * [10, -10])
        rows[i, 2:4] = np.rint(half * [10, -10])

    xy = rows[:, :2] * [0.1, -0.1] - mesh.offset
    half = rows[:, 2:4] * [0.1, -0.1]
    corners = xy[:, None] + half[:, None] * np.arange(-1, 2)[:, None]
    coeff = planes(xyz, xy, 10)
    fitted = (corners * coeff[:, None, :2]).sum(axis=2) + coeff[:, 2:]
    old = rows[:, 4:7] / 100 + top
    rows[:, 4:7] = np.rint((old + mix[:, None] * (fitted - old) - top) * 100)
    assert np.array_equal(original[[0, -1]], rows[[0, -1]])
    clear_structure(data, road, rows, mesh.offset, ground, scale)
    height = rows[:, 4:7] / 100 + top
    assert np.all(np.diff(height[:, 1]) < 0) or np.all(np.diff(height[:, 1]) > 0)
    paths = g.union_all([
        g.LineString(np.array(p)[:, :2] - SITES[site])
        for f in download(site, "path")
        if f["attributes"]["site_name"] == name and f["attributes"]["grade_seperated"] != "y"
        for p in f["geometry"]["paths"]
    ])
    assert paths.distance(axis.interpolate(0.5, normalized=True)) < 9
    walks(mesh, xy, half, height * scale, paths, depth=0.85)
    road["rows"] = rows.ravel().tolist()
    road["pilotWalks"] = True
    middle = mix == 1
    gap = height[middle, 1] - ground(xy[middle]) / scale
    assert gap.min() > 5
    print(name, section.number, "deck change m", np.round((height - old)[:, 1], 2),
          "minimum interior height above terrain m", round(gap.min(), 2))

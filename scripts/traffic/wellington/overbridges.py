"""Match regional decks to the council pavement that actually runs over them."""

import kelburn
import numpy as np
import shapely as g

# Include the surveyed shoulders out to the parapet in both the edge
# and underside bakes. Further out the normal retaining walls resume.
DECK_REACH = 7
DEPTH = 0.85  # DECK_DEPTH in traffic/pavement.ts

# Reviewed OSM ways where the council seal is the upper road. Several
# bridges have separate ways for opposing lanes, slip lanes and tile splits.
# Never infer this from proximity alone: the seal can be the street below.
SURVEYED = {
    5184405, 889068708, 889068709,  # Clifton Terrace
    48951537, 39809971, 580596807, 580596808, 580596820, 580596821,  # Hawkestone
    106878219, 352817965, 580600834, 1340404746, 1340404760, 1525010603,  # Molesworth/Murphy
    17265620,  # Ghuznee
    365273762, 1497610178,  # Box Hill
    380698406,  # Rangoon
    239677434, 827518698,  # Westchester
    30063384, 968096060,  # Broderick
    839782672, 839782674, 839782677, 839782679,  # Helston
    19713617,  # Takapu
    19493048,  # McLellan
}

# Regional ways that need to meet the cut at both landings. Kelburn
# uses its separate kerb fit and walking surfaces.
CROSSING_WAYS = {1160162791, 1160162792, 367069985}

# Where both levels are surveyed, cut the upper strip at its abutments
# and retain the regional deck. Each pair of inside corners follows the
# edge of the lower road through the overlap, in local east/north metres.
# The dimensions include the shoulders of the divided Terrace bridge.
CROSSINGS = {
    kelburn.GLENMORE: (kelburn.WEST, kelburn.EAST, 4, 0.75),
    # The Terrace over Boulcott Street
    707: ((506.35, -22.2), (512.3, -7.0), 7.6, 1.5),
    # Everton Terrace over Kumutoto Lane
    3152: ((491.7, 42.4), (442.7, 69.7), 6.6, 1.5),
}


def separate(network, lower):
    for key, (start, end, half, tolerance) in CROSSINGS.items():
        axis = np.subtract(end, start)
        side = axis[::-1] * [-1, 1] * half / np.linalg.norm(axis)
        span = g.Polygon([start + side, end + side, end - side, start - side])
        # Match the simplified seal vertices at the four corners. A
        # second independent rounding leaves slivers at the lower kerb.
        crossing = span & lower[key]
        assert not crossing.is_empty, key
        corners = g.get_coordinates(network)
        corners = corners[np.linalg.norm(corners - crossing.centroid.coords[0], axis=1) < 10]
        gap = g.snap(span - lower[key].simplify(0.14), g.MultiPoint(corners), tolerance)
        parts = []
        for polygon in network.geoms:
            if polygon.intersects(gap):
                parts.extend(g.get_parts(polygon - gap))
            else:
                parts.append(polygon)
        network = g.orient_polygons(g.MultiPolygon(parts))
    return network


def surveyed_segments(rows, seal):
    # Leave the regional surface in place where a motorway ramp extends
    # beyond the survey. Allow for minor offsets at narrow kerbs.
    xy = rows[:, :2] * [0.1, -0.1]
    inside = g.dwithin(seal, g.points(xy), 0.5)
    return inside[1:] & inside[:-1]


def landed(rows, seal, vertices, index, scale, reach):
    """
    Which lengths of a mapped deck lie on the survey, across their whole width
    and within `reach` m of its level: a ramp starts out along the road it
    leaves, and that's one surface.
    """
    xy = rows[:, :2] * [0.1, -0.1]
    half = rows[:, 2:4] * [0.08, -0.08]
    on = np.ones(len(rows), bool)
    for p in (xy - half, xy, xy + half):
        on &= g.contains_xy(seal, *p.T)
    level = vertices[index.query(xy)[1], 2] - 0.19 / scale
    on &= abs(level - rows[:, 5] / 100) < reach
    return on[1:] & on[:-1]


def stretches(on):
    """The first and last of each run of lengths that are `on`."""
    return np.flatnonzero(np.diff(np.r_[False, on, False])).reshape(-1, 2)


def ramp_openings(roads, seal, mid, lookup):
    """Omit kerbs and parapets across unsurveyed motorway slip lanes."""
    for road in roads:
        if not road.get("deck") or road["id"] not in SURVEYED:
            continue
        rows = np.array(road["rows"]).reshape(-1, 9)
        for i in np.flatnonzero(~surveyed_segments(rows, seal)):
            p, q = rows[i:i + 2, :2] * [0.1, -0.1]
            width = np.linalg.norm(rows[i, 2:4]) / 10
            ids = np.asarray(lookup.query_ball_point((p + q) / 2, width + np.linalg.norm(q - p) / 2 + 1), int)
            yield ids[g.dwithin(g.LineString([p, q]), g.points(mid[ids]), width + 0.3)]


def fit_crossing(road, vertices, index, scale):
    """Overlap the cut by half a metre and blend into the surveyed landings."""
    rows = np.array(road["rows"]).reshape(-1, 9)
    if road["id"] == 1160162791:
        # The single-lane side of The Terrace includes the shoulder up
        # to the median, 6.6 m between centrelines less the other 3.6 m.
        edge = rows[:, 2:4]
        edge[:] = np.rint(edge * (30 / np.linalg.norm(edge, axis=1))[:, None])
    for end in (rows, rows[::-1]):
        step = end[0, :2] - end[1, :2]
        end[0, :2] += np.rint(step * 5 / np.linalg.norm(step)).astype(int)
        distance, i = index.query(end[0, :2] * [0.1, -0.1])
        offset = (vertices[i, 2] - 0.19 / scale) * 100 - end[0, 5]
        if distance < 3 and abs(offset) < 100:
            blend = (1 - abs(end[:, 7] - end[0, 7]) / 80).clip(0, 1)
            end[:, 4:7] += np.rint(blend[:, None] * offset).astype(int)
    road["rows"] = rows.ravel().tolist()


def lift(xyz, lookup, decks, scale):
    """Use the nearest deck section for the grade, including curved spans.

    The regional deck is already fitted to the bridge structure. Extend its
    grade across the survey kerbs, blending into the connected approaches.
    The usual slope solver still reconciles the resulting junctions.
    """
    distance = np.full(len(xyz), np.inf)
    height = np.zeros(len(xyz))
    weight = np.zeros(len(xyz))
    for rows in decks:
        xy = rows[:, :2] * [0.1, -0.1]
        level = rows[:, 5] / 100 + 0.19 / scale
        width = np.linalg.norm(rows[:, 2:4], axis=1) / 10
        for i, step in enumerate(np.diff(xy, axis=0)):
            length = np.linalg.norm(step)
            if length < 0.01:
                continue
            centre = xy[i] + step / 2
            ids = np.array(lookup.query_ball_point(centre, length / 2 + width[i] + 17), int)
            t = ((xyz[ids, :2] - xy[i]) @ step / length**2).clip(0, 1)
            d = np.linalg.norm(xyz[ids, :2] - xy[i] - t[:, None] * step, axis=1)
            use = d < distance[ids]
            k = ids[use]
            distance[k] = d[use]
            height[k] = level[i] + t[use] * (level[i + 1] - level[i])
            weight[k] = ((width[i] + 16 - d[use]) / 12).clip(0, 1)
    xyz[:, 2] += weight * (height - xyz[:, 2])
    return distance


def underside(mesh, xyz, faces, elevated, scale):
    # Close the surveyed deck itself. Native lanes can be narrower,
    # disconnected or even on opposite sides of a small median.
    for tri in faces[elevated[faces].any(axis=1)]:
        ids = [mesh.point(xyz[i, :2], xyz[i, 2] * scale - DEPTH, 0.085)
               for i in tri[::-1]]
        mesh.near.extend(ids)
        mesh.far.extend(ids)


def parapets(xy, y, normal, end, reach, foot, toe, wall, elevated, a, b):
    # A retaining wall down to bare earth would close the road below.
    # Tie the outer wall back to the deck underside and cap the parapet.
    reach[elevated] = end[elevated] + 0.15
    toe[elevated] = foot[elevated]
    wall[elevated] = y[elevated] - DEPTH
    use = elevated[a] & elevated[b]
    i, j = a[use], b[use]
    ids = np.stack([i, j], axis=1)
    outer = xy[ids] + normal[ids] * reach[ids, None]
    inner = xy[ids] + normal[ids] * end[ids, None]
    top = y[ids] + 1.05

    def strip(p, h):
        return np.dstack((p, h))

    def quad(left, right, tone):
        # The renderer triangulates ABC and CBD. Pair inner/outer at
        # each station so BC is the diagonal shared by both triangles.
        return np.stack((left, right), axis=2).reshape(-1, 4, 3), tone, True

    return [
        quad(strip(inner, foot[ids]), strip(inner, top), 142),
        quad(strip(inner, top), strip(outer, top), 220),
        quad(strip(outer, top), strip(outer, toe[ids]), 115),
        quad(strip(outer, wall[ids]), strip(xy[ids], wall[ids]), 85),
    ]


def place_lamps(lamps, mapped, xy, half, height, scale, *, walk):
    """Fit mapped parapet poles along a straight or curved deck."""
    line = g.LineString(xy)
    stations = np.r_[0, np.linalg.norm(np.diff(xy, axis=0), axis=1).cumsum()]
    ids = np.flatnonzero(((lamps["f4"] & 128) == 0) &
                         (np.linalg.norm(mapped - xy[0], axis=1) < line.length + 8))
    points = g.points(mapped[ids])
    along = g.line_locate_point(line, points)
    # Mapped poles follow the outer parapets. Ignore the landings and
    # points on other streets that happen to fall under the centreline.
    width = np.interp(along, stations, np.linalg.norm(half, axis=1))
    keep = (along > 2) & (along < line.length - 2)
    keep &= abs(g.distance(line, points) - width - 1.65) < 0.5
    for idx, at in zip(ids[keep], along[keep]):
        i = np.searchsorted(stations, at) - 1
        t = (at - stations[i]) / (stations[i + 1] - stations[i])
        centre = xy[i] + t * (xy[i + 1] - xy[i])
        edge = half[i] + t * (half[i + 1] - half[i])
        sign = 1 if (mapped[idx] - centre) @ edge > 0 else -1
        outward = sign * edge / np.linalg.norm(edge)
        # Kelburn has raised footpaths. On Kenepuru the pole mounts
        # directly on the concrete barrier, clear of the live lane.
        foot = centre + sign * edge + (1.1 if walk else 0) * outward
        level = (1 - t) * height[i, 1 + sign] + t * height[i + 1, 1 + sign]
        yaw = np.arctan2(outward[1], -outward[0])
        lamps["f0"][idx], lamps["f1"][idx] = np.rint(foot * [10, -10])
        lamps["f2"][idx] = round((level + (0.16 if walk else 0.8)) * 10 / scale)
        lamps["f3"][idx] = round(yaw * 128 / np.pi) % 256

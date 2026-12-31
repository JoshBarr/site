"""Nothing with a post stands on a road as it's drawn: a street lamp, a signal or
a sign goes to the nearest kerb or island, or is left out."""

import json
from functools import cached_property

import highways
import kelburn
import numpy as np
import regional
import shapely as g
from model import CACHE, SCALE, STREETS, unit
from scipy.spatial import cKDTree

# STREET_TOP in traffic/pavement.ts, m: the regional asphalt over its grade.
STREET_TOP = 0.19

# Another road this much higher or lower, m, isn't one it could stand on.
APART = 2.5

# A post stands this far behind the kerb's face, m, or in the middle of an island
# too narrow for that.
BEHIND = 0.47

# How far one's moved, m, and a lamp no nearer than this to another.
REACH = 6
SPACE = 12

AROUND = 14

# The kinds of control, in the order they're worth keeping where the lines of two
# are nearer than this, m, or cross.
GIVE_WAY, STOP, SIGNAL = range(3)
CROWDED = 1.2

# How far to the left of its lane a control's post can be, m, past parked cars or
# a cycle lane, and to the right of it, on a median.
LEFT, RIGHT = 9, 2.5


class Roads:
    """All the seal that's drawn, each piece at its own level."""

    def __init__(self, seal=None, xyz=None):
        if seal is None:
            seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
        if xyz is None:
            xyz = np.load(CACHE / "surface.npz")["xyz"]
        mesh, streets = regional.streets()
        street = mesh["xyz"] + [0, 0, STREET_TOP / SCALE]
        corners = highways.drawn()[1]
        shapes = highways.quads(corners)
        self.layers = [
            (g.get_parts(seal), xyz),
            (g.get_parts(streets), street),
            (shapes, corners.reshape(-1, 3) / [1, 1, SCALE]),
        ]

    @cached_property
    def found(self):
        return [
            (parts, g.STRtree(parts), cKDTree(points[:, :2]), points[:, 2])
            for parts, points in self.layers
        ]

    def under(self, xy, level):
        """Which places are on a road of about their own height."""
        on = np.zeros(len(xy), bool)
        for _, tree, near, heights in self.found:
            i = np.unique(tree.query(g.points(xy), predicate="intersects")[0])
            i = i[abs(heights[near.query(xy[i])[1]] - level[i]) * SCALE < APART]
            on[i] = True
        return on

    def around(self, x, y, level, reach=AROUND):
        """The seal round a place, and its height at any point."""
        box = g.box(x - reach, y - reach, x + reach, y + reach)
        shapes, trees = [], []
        for parts, tree, near, heights in self.found:
            for k in tree.query(box, predicate="intersects"):
                piece = parts[k] & box
                at = g.get_coordinates(piece.representative_point())
                if abs(heights[near.query(at)[1][0]] - level) * SCALE < APART:
                    shapes.append(piece)
                    trees.append((near, heights))
        seal = g.union_all(shapes, grid_size=0.02).buffer(0.1).buffer(-0.1)

        def height(p):
            found = [(*near.query(p), heights) for near, heights in trees]
            _, i, heights = min(found, key=lambda f: f[0])
            return heights[i]

        return seal, height


def beside(seal, x, y, reach=REACH):
    """The nearest standing room to a place on the seal, and which way it's off it."""
    here = g.Point(x, y)
    rings = [r for p in g.get_parts(seal) for r in g.get_rings(p)]
    options = sorted(rings, key=here.distance)
    for ring in options:
        distance = here.distance(ring)
        if distance > reach:
            break
        # The clipped edge of what was looked at isn't a kerb.
        kerb = np.array(ring.interpolate(ring.project(here)).coords[0])
        if max(abs(kerb - [x, y])) > AROUND - 0.5:
            continue
        away = unit(kerb - [x, y])
        spot = kerb + away * BEHIND
        if not seal.dwithin(g.Point(spot), BEHIND * 0.8):
            return spot, away, kerb
        hole = g.Polygon(ring)
        if hole.area < 60 and hole.disjoint(here):
            line = hole.buffer(-0.12)
            if not line.is_empty:
                middle = g.get_coordinates(line.centroid)[0]
                if not seal.contains(g.Point(middle)):
                    return middle, unit(middle - [x, y]), kerb
        if not seal.contains(g.Point(spot)):
            return spot, away, kerb
    return None


def lamps(rows, roads):
    """Move the lamps that stand on a road, or leave them out where there's no
    kerb near, or another lamp there."""
    xy = np.c_[rows["f0"], rows["f1"]] * [0.1, -0.1]
    level = rows["f2"] * 0.1
    keep = np.ones(len(rows), bool)
    on = np.flatnonzero(roads.under(xy, level))
    standing = cKDTree(np.delete(xy, on, axis=0))
    placed = []
    for i in on:
        seal, height = roads.around(*xy[i], level[i])
        found = beside(seal, *xy[i])
        near = found and standing.query(found[0])[0] < SPACE
        if not found or near or any(np.hypot(*(found[0] - p)) < SPACE for p in placed):
            keep[i] = False
            continue
        (x, y), away, kerb = found
        placed.append((x, y))
        rows["f0"][i], rows["f1"][i] = round(x * 10), round(-y * 10)
        rows["f2"][i] = round((height(kerb) + 0.13) * 10)
        rows["f3"][i] = round(np.arctan2(away[1], -away[0]) * 128 / np.pi) % 256
    print(len(on), "lamps on a road,", len(placed), "moved to its kerb")
    return rows[keep]


def centred(control, seal, mouths):
    """Centre a limit line in its approach lane, from the seal's width there."""
    # A generous spatial query alone could move a post onto the opposite side
    # of a junction.
    x, z, y, angle, width, kind, *_ = control
    point = np.array([x, z]) * [0.1, -0.1]
    axis = np.array([np.cos(angle / 1e4), np.sin(angle / 1e4)])
    if kind == SIGNAL or not g.contains_xy(seal, *point):
        return
    at_mouth = mouths.query(point)[0] < 12
    # The private street beside the viaduct narrows to two 2.4 m
    # lanes. Measure beyond the parapet and its flared corner.
    narrow = np.linalg.norm(point - kelburn.EAST) < 7
    minimum, maximum = (4.4, 5.1) if narrow else (5.2, 12)
    for back in np.arange(0, 13, 1):
        c = point + axis[::-1] * [-1, 1] * back
        along = np.arange(-8, 10.1, 0.2)
        inside = g.contains_xy(seal, *(c + axis * along[:, None]).T)
        if not inside[40]:
            break
        hits = np.flatnonzero(~inside)
        if not len(hits) or hits.min() > 40 or hits.max() < 40:
            continue
        left, right = (
            along[hits[hits < 40][-1]] + 0.1,
            along[hits[hits > 40][0]] - 0.1,
        )
        # On a reconstructed side street we know the original lane
        # width. Back up beyond the flare so the give-way triangle
        # behind the line doesn't land on the returning footpath.
        if at_mouth and right - left > 2 * width + 0.5:
            continue
        if minimum < right - left < maximum:
            # The whole of a one-way street, or of one side of an island, is
            # already its lanes'.
            if not narrow and width > 0.7 * (right - left):
                break
            w = (right - left) / 2
            stop = c + axis * (right - w / 2)
            control[:2] = [round(stop[0] * 10), round(-stop[1] * 10)]
            control[4] = round(float(w), 2)
            break


def aligned(control, seal, height):
    """
    Signs are drawn to the driver's left. Find the first kerb on that side,
    including splitter islands, and keep the line in the same lane.
    """
    x, z, y, angle, width, kind, *_ = control
    point = np.array([x, -z]) / 10
    if not g.contains_xy(seal, *point):
        return
    axis = np.array([np.cos(angle / 1e4), np.sin(angle / 1e4)])
    if kind != SIGNAL:
        # Preserve an existing good fit. Otherwise correct a give-way
        # line crossing a splitter or a post standing in a live lane.
        line = point + np.linspace(0.10 - width / 2, width / 2 - 0.10, 9)[:, None] * axis
        if g.contains_xy(seal, *line.T).all() and not g.contains_xy(
            seal, *(point + axis * (width / 2 + BEHIND))
        ):
            return
    along = np.arange(-6, 10.1, 0.1)
    best = 1e4
    for back in range(8):
        centre = point + axis[::-1] * [-1, 1] * back
        inside = g.contains_xy(seal, *(centre + along[:, None] * axis).T)
        if not inside[60]:
            continue
        hits = along[~inside]
        if not len(hits) or hits[-1] < 0.35:
            continue
        edge = hits[hits > 0][0] - 0.05
        other = hits[hits < 0][-1] + 0.05 if hits[0] < 0 else -6
        span = min(width, edge - other)
        if span < 2.4 or abs(edge - span / 2) > 4:
            continue
        stop = centre + axis * (edge - span / 2)
        # Reject a kerb that belongs to a different level or an island
        # narrower than the sign's setback.
        if height and abs(height(stop) - y / 100) > 1.5:
            continue
        if g.contains_xy(seal, *(centre + axis * (edge + BEHIND))):
            continue
        score = back * 0.55 + abs(edge - span / 2)
        if score < best:
            best = score
            control[:2] = [round(stop[0] * 10), round(-stop[1] * 10)]
            control[4] = round(float(span), 2)


def line(control):
    """A control's limit line, right to left, and which way traffic comes to it."""
    x, z, _, angle, width = control[:5]
    axis = np.array([np.cos(angle / 1e4), np.sin(angle / 1e4)])
    point = np.array([x, -z]) / 10
    ends = point + axis * (np.array([[-1], [1]]) * width / 2)
    return point, axis, ends, axis[::-1] * [1, -1]


def crowded(controls):
    """The lines too near another's, each junction keeping its main ones."""
    lines = g.linestrings([line(c)[2] for c in controls])
    levels = np.array([c[2] / 100 for c in controls])
    worth = [(c[5], c[4]) for c in controls]
    drop = set()
    pairs = g.STRtree(lines).query(lines, predicate="dwithin", distance=CROWDED)
    for i, j in pairs.T:
        # Opposite ways of one road can stop at a line each, end to end.
        facing = line(controls[i])[3] @ line(controls[j])[3]
        if i >= j or abs(levels[i] - levels[j]) > APART or facing < -0.7:
            continue
        if not drop & {i, j}:
            drop.add(j if worth[i] >= worth[j] else i)
    return drop


def stand(control, seal):
    """
    Where a control's post goes: past its line's left end by default, else from
    the middle of the line, m to the right and m on, and 0 for no post at all.
    """
    point, axis, (_, left), ahead = line(control)
    usual = left + axis * 0.46
    if not seal.dwithin(g.Point(usual), 0.05):
        return
    steps = np.arange(0, 20, 0.1)
    for way, reach in ((axis, LEFT), (-axis, control[4] + RIGHT)):
        options = []
        for back in range(5):
            at = left - ahead * back + way * steps[:, None]
            off = ~g.contains_xy(seal, *at.T)
            first = off.argmax()
            on = ~off[first:]
            room = on.argmax() * 0.1 if on.any() else 1
            if off.any() and steps[first] <= reach and room >= 0.3:
                post = at[first] + way * min(BEHIND, room / 2)
                options.append((steps[first] + back, tuple(post - point)))
        if options:
            offset = np.array(min(options)[1])
            control[7:] = [round(-(offset @ axis), 2) or 0.01, round(offset @ ahead, 2)]
            return
    found = beside(seal, *left, reach=4)
    offset = found[0] - point if found else np.zeros(2)
    across = round(-(offset @ axis), 2)
    control[7:] = [across or (0.01 if found else 0), round(offset @ ahead, 2)]


def onto(control, seal):
    """Bring a line whose middle is just off the seal, with its post on it, back
    to the edge."""
    point, axis, (_, left), _ = line(control)
    if not g.contains_xy(seal, *(left + axis * 0.46)):
        return
    edge = np.array(g.shortest_line(g.Point(point), seal).coords[1])
    if np.hypot(*(edge - point)) < 3:
        point = edge + unit(edge - point)
        control[:2] = [round(point[0] * 10), round(-point[1] * 10)]


def place(squares, seal, mouths, height=None, roads=None):
    """
    Settle every limit line and its post on the seal: in their own lane, clear of
    one another, and nothing standing on it. `height`, east and north to the
    seal's unscaled metres, is there once it's known, and so are the other
    `roads` that a post could stand on.
    """
    paved = highways.paved(seal)
    g.prepare(paved)
    # An island in the way isn't the other side of the street.
    whole = g.multipolygons(
        [
            g.Polygon(p.exterior, [r for r in p.interiors if g.Polygon(r).area >= 400])
            for p in g.get_parts(paved)
        ]
    )
    g.prepare(whole)
    owners, controls, others = [], [], []
    for data in squares.values():
        for control in data["controls"]:
            if not g.contains_xy(paved, *line(control)[0]):
                onto(control, paved)
            point = line(control)[0]
            if g.contains_xy(paved, *point) and (
                not height or abs(height(point) - control[2] / 100) < 3.5
            ):
                centred(control, whole, mouths)
                aligned(control, paved, height)
                if height:
                    h = height(line(control)[0]) - STREET_TOP / SCALE
                    control[2] = round(float(h) * 100)
                owners.append(data)
                controls.append(control)
            else:
                others.append(control)
    lost = crowded(controls)
    moved = 0
    for i, (data, control) in enumerate(zip(owners, controls)):
        if i in lost:
            data["controls"] = [c for c in data["controls"] if c is not control]
        else:
            stand(control, paved)
            moved += len(control) > 7
    if roads:
        clear(others, roads)
    print(len(controls), "limit lines,", len(lost), "too near another,", moved, "posts moved")
    return [c for i, c in enumerate(controls) if i not in lost]


def clear(controls, roads):
    """Move the posts of these that stand on any road."""
    if not controls:
        return
    spots = np.array([line(c)[2][1] + line(c)[1] * 0.46 for c in controls])
    level = np.array([c[2] / 100 for c in controls]) + STREET_TOP / SCALE
    for i in np.flatnonzero(roads.under(spots, level)):
        seal, _ = roads.around(*spots[i], level[i])
        g.prepare(seal)
        stand(controls[i], seal)


def limits(streets, seal):
    """The limit lines before the seal has its heights: where, and which way."""
    squares = {
        file.stem: json.loads(file.read_bytes()) for file in sorted(streets.glob("*_*.json"))
    }
    mouths = cKDTree(np.load(CACHE / "mouths.npy"))
    for control in place(squares, seal, mouths):
        point, *_, ahead = line(control)
        yield point, ahead


def regions(manifest, roads):
    """The same for the squares outside the survey, whose roads are the map's."""
    done = {}
    for file in sorted(STREETS.glob("*_*.json")):
        if file.stem in manifest["survey"]["streets"]:
            continue
        controls = json.loads(file.read_bytes())["controls"]
        if not controls:
            continue
        clear(controls, roads)
        lost = crowded(controls)
        controls = [c for i, c in enumerate(controls) if i not in lost]
        if lost or any(len(c) > 7 for c in controls):
            done[file.stem] = controls
    count = sum(len(c) > 7 for v in done.values() for c in v)
    print(count, "posts moved off the regional streets")
    return done

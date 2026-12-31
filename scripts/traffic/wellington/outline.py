"""Tidy the seal's outline before there are kerbs along it."""

import highways
import numpy as np
import shapely as g

# No kerb's laid to a point sharper than this, degrees. In the survey it's
# where two sections' outlines cross, or one ends in a flare.
SHARP = 60

# A step between two sections, no wider than this, m, is taken straight across.
STEP = 4

# Any other's rounded to this, m, and to less where that would take more than so
# much off a long taper, m. A traffic island smaller than so many m2 keeps more of
# its shape.
NOSES = [(1.6, 5), (1, 6), (0.6, 7), (0.3, 8), (0.15, 9)]
SMALL, SMALLER = 150, [(0.6, 1.5), (0.3, 2.5), (0.15, 5)]

# A square corner of the footpath's rounded to this, m, where that takes off
# between so many m2: less is hardly a corner, and more a strip between two roads.
RETURN, CORNER = 1.2, (0.2, 1.2)


def points(shape):
    """
    The sharp corners of an outline: where, whether it's the land's, the triangle
    from the corners before and after, and whether that's of a small island.
    """
    found = []
    for ring in g.get_rings(g.get_parts(shape)):
        small = not ring.is_ccw and g.Polygon(ring).area < SMALL
        xy = g.get_coordinates(ring)[:-1]
        if len(xy) < 4:
            continue
        before, after = xy - np.roll(xy, 1, axis=0), np.roll(xy, -1, axis=0) - xy
        turn = before[:, 0] * after[:, 1] - before[:, 1] * after[:, 0]
        angle = 180 - np.degrees(np.arctan2(abs(turn), (before * after).sum(axis=1)))
        # The seal's on the left all round, outside and in.
        for i in np.flatnonzero(angle < SHARP):
            near = xy[[i - 1, i, (i + 1) % len(xy)]]
            found.append((*xy[i], turn[i] < 0, near, small))
    return found


def blunt(network):
    """Round off the sharp ends of the land and of the seal."""
    fill, cut = [], []
    for x, y, land, corner, small in points(network):
        a, here, b = g.points(corner)
        step = a.distance(b) < STEP and here.distance(g.LineString([a, b])) < STEP
        if step and not small:
            (fill if land else cut).append(g.Polygon(corner).buffer(0.02, quad_segs=1))
            continue
        near = g.clip_by_rect(network, x - 9, y - 9, x + 9, y + 9)
        side = g.box(x - 9, y - 9, x + 9, y + 9) - near if land else near
        for radius, most in SMALLER if small else NOSES:
            rounded = side.buffer(-radius).buffer(radius, quad_segs=4)
            nose = [p for p in g.get_parts(side - rounded) if p.dwithin(here, 0.02)]
            if not nose:
                break
            length = here.hausdorff_distance(nose[0])
            if length < most:
                (fill if land else cut).append(nose[0].buffer(0.02, quad_segs=1))
                break
    print("outline", len(fill), "points of land and", len(cut), "of seal rounded")
    done = ((network | g.union_all(fill)) - g.union_all(cut)).simplify(0.05)
    return g.orient_polygons(g.multipolygons(polygons(done)))


def corners(network):
    """Round the footpath's square corners as a kerb is laid, but not an island's."""
    land = network.buffer(RETURN, quad_segs=3).buffer(-RETURN, quad_segs=3) - network
    bits = np.array(g.get_parts(land))
    size = g.area(bits)
    bits = bits[(size > CORNER[0]) & (size < CORNER[1])]
    rings = g.polygons(g.get_rings(g.get_parts(network)))
    islands = g.STRtree(rings[g.area(rings) < SMALL])
    bits = bits[~np.isin(np.arange(len(bits)), islands.query(bits, "intersects")[0])]
    fill = []
    for bit in bits:
        x0, y0, x1, y1 = bit.bounds
        near = g.clip_by_rect(network, x0 - 1, y0 - 1, x1 + 1, y1 + 1)
        # With seal on two sides it isn't a corner: it's all there is between them.
        edge = g.line_merge(g.multilinestrings(lines(bit.boundary & near.buffer(0.01))))
        if edge.geom_type == "LineString":
            fill.append(bit.buffer(0.02, quad_segs=1))
    print("outline", len(fill), "corners of footpath rounded")
    return g.orient_polygons(g.multipolygons(polygons(network | g.union_all(fill))))


def lines(shape):
    return [p for p in g.get_parts(shape) if p.geom_type == "LineString"]


def polygons(shape):
    return [p for p in g.get_parts(shape) if p.geom_type == "Polygon" and p.area > 1]


def finish(network):
    network = corners(blunt(highways.join(g.orient_polygons(network))))
    highways.record(network)
    return network

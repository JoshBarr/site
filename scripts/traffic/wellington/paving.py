"""Lay a verge, a footpath and a berm out from the kerbs, without folds.

Each kerb point has one section, a straight line out from the kerb, and the
strips run from one section to the next. Straight out from a tight corner the
sections cross, and the paving folds over itself. So each section ends on the
line that's really that far from every kerb: round a corner they fan out from
one point, and between two kerbs they stop half way.
"""

import highways
import kelburn
import numpy as np
import overbridges
import parade
import quays
import shapely as g
import squares
from model import BASE, CACHE, ORIGIN, Ground, islands, read, unit
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from sections import outward

# What a berm takes up behind a footpath, m.
BERM = 0.95
# A section leans along its kerb while it gains this share of what it adds to
# its length. Less, as down a long thin tip, and it stops where it is.
WORTH = 0.3
# A strip may run back on itself by this much, m. It doesn't show.
SLACK = 0.01
# Neighbours whose sections cross within this, m, meet at one point.
MEET = 1.2
# The end of a lane is no wider than this, m, and stops this near the kerb of
# the street it comes out on: one footpath runs across it.
LANE = 9
ACROSS = 4.5
# A footpath leaves its kerb, or comes back to it, by no more than this each m, m.
DRIFT = 0.2
# Two pavings with a slit narrower than this between their backs, m, are brought
# together over it, and a little past.
SLIT = 1.2
LAP = 0.04


def cross(u, v):
    return u[..., 0] * v[..., 1] - u[..., 1] * v[..., 0]


class Kerbs:
    """Lengths of kerb from a to b, the street on their left."""

    def __init__(self, xy, a, b):
        self.p, self.d = xy[a], xy[b] - xy[a]
        self.tree = g.STRtree(g.linestrings(np.stack([xy[a], xy[b]], axis=1)))

    def nearest(self, x):
        i = self.tree.query_nearest(g.points(x), all_matches=False)[1]
        t = ((x - self.p[i]) * self.d[i]).sum(axis=1) / (self.d[i] ** 2).sum(axis=1)
        return self.p[i] + self.d[i] * t.clip(0, 1)[:, None]

    def crossed(self, start, way, far):
        """Pairs of a line `far` out from a start and a length of kerb it
        crosses, and how far out that is."""
        # Clear of the kerb it starts on.
        lines = g.linestrings(np.stack([start + way * 0.03, start + way * far[:, None]], axis=1))
        i, j = self.tree.query(lines, predicate="intersects")
        turn = cross(way[i], self.d[j])
        ok = abs(turn) > 1e-9
        i, j = i[ok], j[ok]
        out = cross(self.p[j] - start[i], self.d[j]) / turn[ok]
        ok = out > 0.03
        return i[ok], j[ok], out[ok]


def tips(xy, a, b, normal, reach, ids, inside):
    """Where the sections at `ids` end, out from the kerbs a to b, and how far
    that really is from any kerb."""
    kerbs = Kerbs(xy, a, b)
    length = np.linalg.norm(normal, axis=1)
    way = normal / np.maximum(length, 1e-9)[:, None]
    far = reach * length
    # No further than half way to a kerb opposite.
    i, _, out = kerbs.crossed(xy[ids], way[ids], far[ids].clip(0.04))
    np.minimum.at(far, ids[i], out / 2)
    start = xy + way * far[:, None]
    tip, best = start.copy(), start.copy()
    depth = np.full(len(xy), -np.inf)
    score = depth.copy()
    active = ids
    for step in range(24):
        x = tip[active]
        near = kerbs.nearest(x)
        away = x - near
        clear = np.linalg.norm(away, axis=1) * np.where(inside(x), -1, 1)
        worth = clear - WORTH * np.linalg.norm(x - xy[active], axis=1)
        better = worth > score[active] + 1e-3
        up = active[better]
        best[up], depth[up], score[up] = x[better], clear[better], worth[better]
        go = clear < reach[active] - 0.03
        # Between two kerbs it goes to and fro. A few turns settle it.
        if step > 6:
            go &= better | (step % 2 == 1)
        active, clear = active[go], clear[go]
        if not len(active):
            break
        # Off the asphalt first, then away from whichever kerb's nearest.
        stride = np.where(
            clear < 0,
            0.2 - clear,
            np.minimum((reach[active] - clear) * 0.8, np.maximum(0.6 * clear, 0.15)),
        )
        tip[active] += unit(away[go]) * np.where(clear < 0, -stride, stride)[:, None]
        # Not so far that the paving runs off down an acute tip.
        out = tip[active] - xy[active]
        limit = reach[active] * 2.6 / np.maximum(np.linalg.norm(out, axis=1), 1e-9)
        tip[active] = xy[active] + out * np.minimum(1, limit)[:, None]
    # One that ended up past another kerb goes straight out instead.
    out = best[ids] - xy[ids]
    far = np.linalg.norm(out, axis=1)
    past = ids[np.unique(kerbs.crossed(xy[ids], unit(out), far.clip(0.04))[0])]
    best[past] = start[past]
    depth[past] = np.linalg.norm(best[past] - kerbs.nearest(best[past]), axis=1)
    return best, np.minimum(depth, reach)


def turned(xy, a, b, tip):
    """Which strips' backs run the other way from their kerb."""
    p, q, s, t = xy[a], xy[b], tip[a], tip[b]
    along = np.linalg.norm(q - p, axis=1).clip(1e-6)
    back = np.linalg.norm(t - q, axis=1).clip(1e-6)
    return (cross(q - p, s - p) / along > SLACK) | (cross(t - q, s - q) / back > SLACK)


def settle(xy, a, b, normal, tip, room):
    """Bring what still crosses together, or in to the kerb."""
    n = len(xy)
    tries = np.zeros(n, int)
    for _ in range(80):
        bad = turned(xy, a, b, tip)
        if not bad.any():
            break
        i, j = a[bad], b[bad]
        count, run = connected_components(
            coo_matrix((np.ones(len(i)), (i, j)), shape=(n, n)), directed=False
        )
        ids = np.unique(np.r_[i, j])
        run = run[ids]
        size = np.bincount(run, minlength=count).clip(1)
        middle = np.stack([np.bincount(run, tip[ids, k], count) for k in (0, 1)], axis=1)
        middle /= size[:, None]
        spread = np.zeros(count)
        apart = np.linalg.norm(tip[ids] - middle[run], axis=1)
        np.maximum.at(spread, run, np.where(tries[ids] < 4, apart, np.inf))
        least = np.full(count, np.inf)
        np.minimum.at(least, run, room[ids])
        tries[ids] += 1
        meet = spread[run] < MEET
        tip[ids[meet]], room[ids[meet]] = middle[run[meet]], least[run[meet]]
        rest = ids[~meet]
        out = tip[rest] - xy[rest]
        far = np.linalg.norm(out, axis=1)[:, None]
        tip[rest] = xy[rest] + (out + unit(normal[rest]) * far) * 0.45
        room[rest] *= 0.8
    return tip, room


def lane_ends(xy, a, b):
    """
    The kerbs across the end of a lane that stops short of a street's kerb, and
    the street's that face them. The survey has the lane and the street as two
    pieces with the footpath between them.
    """
    n = len(a)
    along = np.linalg.norm(xy[b] - xy[a], axis=1)
    way = unit(xy[b] - xy[a])
    after, before = np.full(len(xy), -1), np.full(len(xy), -1)
    after[a], before[b] = np.arange(n), np.arange(n)

    def follow(table, end, side):
        """How far a kerb runs straight on, and whether it turns back then."""
        now, far = np.arange(n), np.zeros(n)
        turns, live = np.zeros(n, bool), np.ones(n, bool)
        for _ in range(24):
            to = table[end[now]]
            live &= to >= 0
            to = np.where(live, to, now)
            bends = live & ((way[to] * way).sum(axis=1) < 0.35)
            turns |= bends & (side * cross(way, way[to]) > 0)
            live &= ~bends
            far[live] += along[to[live]]
            live &= far < LANE
            now = np.where(live, to, now)
            if not live.any():
                break
        return far, turns

    (on, left), (back, right) = follow(after, b, 1), follow(before, a, -1)
    straight = on + back + along
    end = left & right & (straight < LANE)
    out = way[:, ::-1] * [1, -1]
    middle = (xy[a] + xy[b]) / 2
    ids = np.flatnonzero(end)
    i, j, _ = Kerbs(xy, a, b).crossed(middle[ids], out[ids], np.full(len(ids), ACROSS))
    i = ids[i]
    ok = ((out[i] * out[j]).sum(axis=1) < -0.8) & ~end[j] & (straight[j] > LANE - 1)
    return np.unique(i[ok]), np.unique(j[ok])


def lay(xy, a, b, normal, start, end, inside):
    """
    The sections along the kerbs a to b, for a footpath from `start` to `end`:
    which way each goes, where along it the footpath starts and ends and the
    berm does, which kerbs are kept, as another street's footpath runs across
    some, and which sections stop short, at another's.
    """
    kept = np.ones(len(a), bool)
    lanes, street = lane_ends(xy, a, b)
    kept[lanes] = False
    facing = np.unique(np.r_[a[street], b[street]])
    if len(street):
        # The lane's own kerbs stop at the back of the street's footpath.
        near = Kerbs(xy, a[street], b[street])
        middle = (xy[a] + xy[b]) / 2
        beside = np.linalg.norm(middle - near.nearest(middle), axis=1) < 0.24 + 1.54
        beside[np.isin(a, facing) | np.isin(b, facing)] = False
        kept &= ~beside
    a, b = a[kept], b[kept]
    reach = end + BERM
    used = np.unique(np.r_[a, b])
    tip, room = tips(xy, a, b, normal, reach, np.setdiff1d(used, facing), inside)
    tip[facing] = xy[facing] + normal[facing] * reach[facing, None]
    room[facing] = reach[facing]
    tip, room = settle(xy, a, b, normal, tip, room)
    met = room < 0.95 * reach
    # Shares of the way out, which is further than it's deep in a corner.
    room = room.clip(0.05)
    last = np.minimum(end, room * 0.86) / room
    first = np.minimum(start / room, last * 0.8)
    out = tip - xy
    far = np.linalg.norm(out, axis=1)
    way = np.where((far > 1e-6)[:, None], out / far.clip(1e-6)[:, None], unit(normal))
    far = far.clip(0.05)
    return way, first * far, last * far, far, kept, met


def over(a, b, inner, outer):
    """Which strips between two lines along the paving turn over."""
    u, v = outer[a] - inner[a], inner[b] - inner[a]
    s, t = outer[b] - outer[a], outer[b] - inner[b]
    size = np.linalg.norm([v, s], axis=2).max(axis=0).clip(0.01)
    return (cross(v, u) / size > SLACK) | (cross(t, outer[a] - inner[b]) / size > SLACK)


def flatten(xy, a, b, way, *edges):
    """Draw in any strip that still turns over between two lines along the
    paving, each so far out from the kerb, in place."""
    for _ in range(30):
        inner, bad = xy, np.zeros(len(a), bool)
        for edge in edges:
            outer = xy + way * edge[:, None]
            bad |= over(a, b, inner, outer)
            inner = outer
        ids = np.unique(np.r_[a[bad], b[bad]])
        if not len(ids):
            break
        for edge in edges:
            edge[ids] *= 0.85


def close(xy, a, b, way, end, reach, met, raised):
    """
    Bring two pavings together over a slit between their backs, in place, and
    mark them as `met`. The ground in it's cut down under the seal, so it shows
    as a ditch.
    """
    ids = np.unique(np.r_[a, b])
    ids = ids[~raised[ids]]
    back = xy + way * reach[:, None]
    i, j, out = Kerbs(back, a, b).crossed(back[ids], way[ids], np.full(len(ids), SLIT))
    i = ids[i]
    # Another street's, not its own round a bend.
    facing = ((way[i] * way[a[j]]).sum(axis=1) < -0.3) & ~raised[a[j]]
    more = np.full(len(xy), np.inf)
    np.minimum.at(more, i[facing], out[facing] / 2 + LAP)
    more[np.isinf(more)] = 0
    # But for any that would turn over.
    for _ in range(30):
        bad = over(a, b, xy + way * end[:, None], back + way * more[:, None])
        bad &= more[a] + more[b] > 0
        if not bad.any():
            break
        more[a[bad]] = more[b[bad]] = 0
    reach += more
    met |= more > 0
    print((more > 0).sum(), "kerb points with a slit behind them closed")


def openings(xyz, a, b, elevated, seal):
    """Which kerbs stand: not across an approach, a bridge's end or a slip lane,
    nor where a highway carries on from the seal, nor round an island, which has
    a cap of its own."""
    xy = xyz[:, :2]
    tangent = unit(xy[b] - xy[a])
    mid = (xy[a] + xy[b]) / 2
    kerbs = cKDTree(np.load(CACHE / "kerb.npy")[:, :2])
    traffic = np.load(CACHE / "traffic.npy")
    # Only a road at the kerb's own height: a ramp can run under a bridge's.
    level = (xyz[a, 2] + xyz[b, 2]) / 2
    beside = cKDTree(traffic[:, :2]).query_ball_point(mid, 1.8)
    meets = [np.any(abs(traffic[ids, 2] - h) < 3) for ids, h in zip(beside, level)]
    keep = ~np.array(meets) | (kerbs.query(mid)[0] < 1.2)
    lookup = cKDTree(mid)
    for x, y, u, v, half, h in np.load(CACHE / "openings.npy"):
        ids = np.asarray(lookup.query_ball_point([x, y], half + 8), int)
        delta = mid[ids] - [x, y]
        crossing = (abs(delta @ [u, v]) < 6) & (abs(delta @ [v, -u]) < half + 1.2)
        crossing &= (abs(tangent[ids] @ [u, v]) < 0.8) & (abs(xyz[a[ids], 2] - h) < 3)
        keep[ids[crossing]] = False
    cells = np.floor(xy[elevated] * [1, -1] / 1024).astype(int)
    for x, z in np.unique(cells, axis=0):
        roads = read(f"roads/streets/{x}_{z}.json")["roads"]
        for ids in overbridges.ramp_openings(roads, seal, mid, lookup):
            keep[ids] = False
    turn = kelburn.side_corner(mid)
    keep[turn] = np.linalg.norm(xy[a[turn]] - xy[b[turn]], axis=1) > 0.5
    keep &= np.linalg.norm(xy[a] - xy[b], axis=1) > 0.04
    keep &= ~highways.inside(mid)
    # A wharf has a coping and a face of its own.
    keep &= ~quays.beside(mid)
    keep &= ~parade.retired(mid)
    keep &= ~squares.flush(mid)
    # Narrow islands cannot accommodate opposing six-band strips.
    # Their caps and vertical sides are part of the parent street tile.
    caps = g.union_all([p.buffer(0.04) for p in islands(seal)])
    g.prepare(caps)
    return keep & ~g.contains_xy(caps, *mid.T)


def survey(mesh, seal, elevated):
    """The council streets' kerbs and the paving out from them, in plan."""
    xyz, a, b = mesh["xyz"], mesh["a"], mesh["b"]
    xy = xyz[:, :2]
    # Cutting the seal at the triangulation grid can split a rounded
    # corner a few centimetres from a tangent. Span those tiny segments
    # with one kerb, otherwise the offset paths pinch shut or leave a gap.
    mouths = cKDTree(np.load(CACHE / "mouths.npy"))
    corner = mouths.query(xy, distance_upper_bound=12)[0] < 12
    for _ in range(3):
        short = corner[a] & (np.linalg.norm(xy[b] - xy[a], axis=1) < 0.25)
        if not short.any():
            break
        remap = np.arange(len(xy))
        remap[a[short]] = b[short]
        a, b = remap[a], remap[b]
        keep = a != b
        a, b = a[keep], b[keep]
    _, incoming, outgoing = outward(xy, a, b)
    path_d = cKDTree(np.load(CACHE / "path.npy")).query(xy)[0]
    path = path_d < 3.25
    # Short gaps in survey lines around corner returns.
    ends = []
    for step in (incoming, outgoing):
        distance = np.where(path, 0.0, np.inf)
        length = np.linalg.norm(xy - xy[step], axis=1)
        for _ in range(18):
            distance = np.minimum(distance, length + distance[step])
        ends.append(distance)
    path |= ends[0] + ends[1] < 32
    path &= ~squares.verge(xy)
    start = np.where(path, (path_d - 0.77).clip(0.24, 1.85), 0.24)
    # The mapped path often continues straight through a missing side
    # street. Follow its new kerb instead of widening the verge mid-turn.
    start[corner] = 0.24
    before, after = (np.linalg.norm(xy - xy[step], axis=1) * DRIFT for step in (incoming, outgoing))
    for _ in range(24):
        start = np.minimum(start, np.minimum(start[incoming] + before, start[outgoing] + after))
    end = start + np.where(path, 1.54, 0.47)
    keep = openings(xyz, a, b, elevated, seal)
    a, b = a[keep], b[keep]
    # The last point of a kerb goes square out from it, and not at the angle
    # it made with the edge that's left open.
    normal = outward(xy, a, b)[0]
    # Turn the pavement around the parapet instead of projecting the
    # short return at the east landing back into the bridge lane.
    normal[kelburn.side_corner(xy)] = -unit(kelburn.ALONG + kelburn.ACROSS)
    way, start, end, reach, kept, met = lay(
        xy, a, b, normal, start, end, lambda p: g.contains_xy(seal, *p.T)
    )
    alone = parade.bare(xy)
    start[alone] = np.minimum(start[alone], 0.24)
    end[alone] = np.minimum(end[alone], start[alone] + 0.06)
    reach[alone] = end[alone] + 0.05
    return {
        "a": a[kept],
        "b": b[kept],
        "normal": normal,
        "way": way,
        "start": start,
        "end": end,
        "reach": reach,
        "path": path,
        "met": met,
    }


def strips():
    """
    From the kerbs to the backs of the footpaths, but for bridges, as corners
    (east, north and unscaled height) and triangles: the ground's cut to it.
    """
    import bridges

    mesh = dict(np.load(CACHE / "surface.npz"))
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    elevated = bridges.elevated(mesh, Ground(ORIGIN, BASE))
    laid = survey(mesh, seal, elevated)
    a, b, xyz = laid["a"], laid["b"], mesh["xyz"]
    down = ~elevated[a] & ~elevated[b]
    a, b = a[down], b[down]
    back = xyz.copy()
    back[:, :2] += laid["way"] * laid["end"][:, None]
    n = len(xyz)
    faces = np.r_[np.c_[a, b, a + n], np.c_[b, b + n, a + n]]
    promenade, panels = parade.cut(mesh, seal)
    return np.r_[xyz, back, promenade], np.r_[faces, panels + 2 * n]

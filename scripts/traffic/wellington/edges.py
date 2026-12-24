"""Bake cross-sections anchored to the final seal's exterior and island edges."""

import gzip
import json

import frontage
import kelburn
import markings
import numpy as np
import overbridges
import shapely as g
from model import CACHE, ORIGIN, OUT, PUBLIC, SCALE, Ground, islands, read, unit
from scipy.spatial import cKDTree


def group(keys):
    order = np.argsort(keys, kind="stable")
    for ids in np.split(order, np.flatnonzero(np.diff(keys[order])) + 1):
        yield int(keys[ids[0]]), ids


def pack(xyz, a, b, sections, details):
    # Independent quarter-kilometre pages. Each end is quantised once per
    # page. Indices preserve edge direction, including at traffic islands.
    path = OUT / "edges"
    path.mkdir(exist_ok=True)
    mid = (xyz[a, :2] + xyz[b, :2]) * [0.5, -0.5]
    cells = np.floor(mid / 256).astype(int)
    keys = cells[:, 0] * 1024 + cells[:, 1]
    # One fetch and draw per page. Shared paint precedes close-up street furniture.
    quads = np.concatenate([q for q, _, _ in details])
    material = np.concatenate([np.broadcast_to(t, len(q)) for q, t, _ in details])
    shared = sum(len(q) for q, _, both in details if both)
    quads = quads * [1, -1, 1]
    tile = np.floor(quads[:, :, :2].mean(axis=1) / 256).astype(int)
    quads[:, :, :2] -= tile[:, None] * 256
    encoded = np.rint(np.c_[quads.reshape(-1, 12) * 100, material]).astype(int)
    assert (
        np.isfinite(quads).all() and encoded.min() >= -32768 and encoded.max() < 65536
    )
    extra = dict(group(tile[:, 0] * 1024 + tile[:, 1]))
    pages = []
    # A lot can lie across a tile boundary from its kerb. Give those
    # fragments their own page too, even when the page has no road edge.
    groups = dict(group(keys))
    for key in sorted(groups.keys() | extra.keys()):
        ids = groups.get(key, np.empty(0, int))
        x = round(key / 1024)
        z = key - x * 1024
        index, pairs = np.unique(np.c_[a[ids], b[ids]], return_inverse=True)
        assert len(index) < 65536
        pts = xyz[index]
        xz = (pts[:, :2] * [1, -1] - [x * 256, z * 256]) * 100
        rows = np.rint(np.c_[xz, pts[:, 2] * SCALE * 100, sections[index]])
        assert (
            rows.min(initial=0) >= -32768
            and rows.max(initial=0) < 65536
            and rows.shape[1] == 14
        )
        items = extra.pop(key, np.empty(0, int))
        raw = np.array(
            [len(index), len(ids), (items < shared).sum(), len(items)], "<u4"
        ).tobytes()
        raw += (
            rows.astype("<i4").astype("<u2").tobytes() + pairs.astype("<u2").tobytes()
        )
        raw += encoded[items].astype("<u2").tobytes()
        (path / f"{x}_{z}.bin").write_bytes(gzip.compress(raw, 6, mtime=0))
        heights = np.r_[rows[:, 2], encoded[items, 2:12:3].ravel()]
        assert heights.min() >= 0
        pages.append([x, z, int(heights.min() // 100), int(heights.max() // 100 + 1)])
    print(
        len(encoded),
        "detail quads",
        sum(map(len, extra.values())),
        "outside edge pages",
    )
    (CACHE / "pages.json").write_text(json.dumps(pages))
    print(len(pages), "edge pages", len(a), "segments")


def furniture(xyz, a, b, normal, rise, seal, mouths):
    # Project onto the closest actual segment, not a sparsely sampled vertex.
    delta = xyz[b, :2] - xyz[a, :2]
    mid = (xyz[a, :2] + xyz[b, :2]) / 2
    tree = cKDTree(mid)
    lamps = np.fromfile(PUBLIC / "roads/lamps.bin", dtype="i4,i4,i2,u1,u1")
    xy = np.c_[lamps["f0"], lamps["f1"]] * [0.1, -0.1]
    _, ids = tree.query(xy, 8)
    w = delta[ids]
    t = (((xy[:, None] - xyz[a[ids], :2]) * w).sum(axis=2) / (w * w).sum(axis=2)).clip(
        0, 1
    )
    dist = np.linalg.norm(xyz[a[ids], :2] + w * t[:, :, None] - xy[:, None], axis=2)
    key = np.arange(len(xy)), dist.argmin(axis=1)
    col, frac = ids[key], t[key]
    left, right = a[col], b[col]
    near = xyz[left] + (xyz[right] - xyz[left]) * frac[:, None]
    outward = unit(normal[left] * (1 - frac[:, None]) + normal[right] * frac[:, None])
    new = near[:, :2] + outward * 0.47
    h = near[:, 2] + (rise[left] * (1 - frac) + rise[right] * frac) / SCALE
    # An old lamp on the through kerb may now be in the middle of the
    # side street. Allow it to reach the nearest corner on the same level.
    in_mouth = (mouths.query(xy)[0] < 12) & g.contains_xy(seal, *xy.T)
    use = (dist[key] < np.where(in_mouth, 6, 2.4)) & (abs(lamps["f2"] * 0.1 - h) < 2)
    use &= ~g.contains_xy(seal, *new.T)
    lamps["f0"][use], lamps["f1"][use] = np.rint(new[use].T * np.array([[10], [-10]]))
    lamps["f2"][use] = np.rint(h[use] * 10)
    lamps["f3"][use] = (
        np.rint(np.arctan2(outward[use, 1], -outward[use, 0]) * 128 / np.pi) % 256
    )
    viaduct = kelburn.fit(read(f"roads/streets/{kelburn.TILE}.json"), SCALE)
    overbridges.place_lamps(lamps, xy, *viaduct, SCALE, walk=True)
    for road in read("roads/streets/6_-15.json")["roads"]:
        if road["id"] == 887387300 and road.get("deck"):
            rows = np.array(road["rows"]).reshape(-1, 9)
            overbridges.place_lamps(
                lamps, xy, rows[:, :2] * [0.1, -0.1], rows[:, 2:4] * [0.1, -0.1],
                rows[:, 4:7] * (SCALE / 100) + 0.19, SCALE, walk=False,
            )
    lamps.tofile(OUT / "lamps.bin")
    cars = np.fromfile(PUBLIC / "roads/parking.bin", dtype="i4,i4,u2,u1,i1,i1")
    parking = np.c_[cars["f0"], cars["f1"]] * [0.1, -0.1]
    close = tree.query(parking)[0] < 4.7
    blocked = g.contains_xy(seal, *parking.T) | close
    cars[~blocked].tofile(OUT / "parking.bin")
    print(use.sum(), "lamps aligned", blocked.sum(), "parking exclusions")
    manifest = read("trees/manifest.json")
    size = manifest["rootSize"] / 2 ** manifest["level"]
    count = 0
    for x, z, *_ in manifest["tiles"]:
        origin = np.array([x, z]) * size - manifest["rootSize"] / 2
        if tree.query((origin + size / 2) * [1, -1])[0] > size * 0.72 + 10:
            continue
        paths = [
            PUBLIC / f"trees/{i}/{x}/{z}.bin" for i in range(len(manifest["bands"]))
        ]
        data = np.concatenate(
            [np.fromfile(p, "<u2").reshape(-1, 4) for p in paths if p.exists()]
        )
        xy = (origin + data[:, :2] * (size / 65535)) * [1, -1]
        close = tree.query(xy, distance_upper_bound=1.35)[0] < 1.35
        idx = np.flatnonzero(close | g.contains_xy(seal, *xy.T))
        if len(idx):
            key = f"{x}/{z}"
            old = manifest["roadExclusions"].get(key, [])
            new = sorted(set(old).union(idx.tolist()))
            count += len(new) - len(old)
            manifest["roadExclusions"][key] = new
    print(count, "extra tree exclusions")
    (OUT / "trees.json").write_text(json.dumps(manifest, separators=(",", ":")))


def run():
    mesh = np.load(CACHE / "surface.npz")
    xyz, a, b = mesh["xyz"], mesh["a"], mesh["b"]
    xy = xyz[:, :2]
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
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
    incoming = np.arange(len(xy))
    outgoing = np.arange(len(xy))
    incoming[b] = a
    outgoing[a] = b
    prev = unit(xy - xy[incoming])
    nxt = unit(xy[outgoing] - xy)
    normal = unit(prev + nxt)[:, ::-1] * [1, -1]
    normal /= (normal * (nxt[:, ::-1] * [1, -1])).sum(axis=1)[:, None].clip(0.78)
    # Turn the pavement around the parapet instead of projecting the
    # short return at the east landing back into the bridge lane.
    normal[kelburn.side_corner(xy)] = -unit(kelburn.ALONG + kelburn.ACROSS)
    kerbs = np.load(CACHE / "kerb.npy")
    kd = cKDTree(kerbs[:, :2])
    distance, idx = kd.query(xy)
    kerb = (distance < 1.4) & (kerbs[idx, 3] > 0)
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
    crossing_paint, posts, ramps = markings.crossings(seal)
    drive = np.load(CACHE / "access.npz")["vehicle"]
    drives = cKDTree(np.vstack([drive, ramps])).query(xy)[0]
    drop = ((drives - 1.05) / 1.3).clip(0, 1)
    rise = np.where(kerb, 0.145, 0.055) * (0.13 + 0.87 * drop)
    start = np.where(path, (path_d - 0.77).clip(0.24, 1.85), 0.24)
    # The mapped path often continues straight through a missing side
    # street. Follow its new kerb instead of widening the verge mid-turn.
    start[corner] = 0.24
    end = start + np.where(path, 1.54, 0.47)
    reach = end + 0.95
    # Do not cross opposite kerbs at tight corners and island tips.
    tangent = unit(xy[b] - xy[a])
    active = np.arange(len(a))
    for _ in range(17):
        u, v = a[active], b[active]
        span = xy[v] - xy[u] + normal[v] * reach[v, None] - normal[u] * reach[u, None]
        active = active[(span * tangent[active]).sum(axis=1) < 0.035]
        if not len(active):
            break
        reach[a[active]] *= 0.83
        reach[b[active]] *= 0.83
    reach = reach.clip(0.25)
    end = np.minimum(end, reach * 0.86)
    start = np.minimum(start, end * 0.8)
    ground = Ground(ORIGIN)
    y = xyz[:, 2] * SCALE
    outside = ground(xy + normal * reach[:, None])
    top = y + rise
    foot = np.maximum(
        top + (outside - top).clip(-0.04, 0.065),
        ground(xy + normal * end[:, None]) + 0.04,
    )
    inner = np.maximum(top, ground(xy + normal * start[:, None]) + 0.04)
    toe = np.maximum(foot - 0.8, np.minimum(outside - 0.065, foot + 0.18))
    wall = np.minimum(toe, outside) - 0.45
    # Leave openings where the boundary runs across an existing approach.
    mid = (xy[a] + xy[b]) / 2
    traffic = np.load(CACHE / "traffic.npy")
    distance = cKDTree(traffic[:, :2]).query(mid)[0]
    keep = (distance > 1.8) | (kd.query(mid)[0] < 1.2)
    lookup = cKDTree(mid)
    for x, y0, u, v, half, h in np.load(CACHE / "openings.npy"):
        ids = np.asarray(lookup.query_ball_point([x, y0], half + 8), int)
        delta = mid[ids] - [x, y0]
        crossing = (abs(delta @ [u, v]) < 6) & (abs(delta @ [v, -u]) < half + 1.2)
        crossing &= (abs(tangent[ids] @ [u, v]) < 0.8) & (abs(xyz[a[ids], 2] - h) < 3)
        keep[ids[crossing]] = False
    elevated = mesh["deck"] < overbridges.DECK_REACH
    cells = np.floor(xy[elevated] * [1, -1] / 1024).astype(int)
    for x, z in np.unique(cells, axis=0):
        roads = read(f"roads/streets/{x}_{z}.json")["roads"]
        for ids in overbridges.ramp_openings(roads, seal, mid, lookup):
            keep[ids] = False
    turn = kelburn.side_corner(mid)
    keep[turn] = np.linalg.norm(xy[a[turn]] - xy[b[turn]], axis=1) > 0.5
    keep &= np.linalg.norm(xy[a] - xy[b], axis=1) > 0.04
    # Narrow islands cannot accommodate opposing six-band strips.
    # Their caps and vertical sides are part of the parent street tile.
    caps = g.union_all([p.buffer(0.04) for p in islands(seal)])
    g.prepare(caps)
    keep &= ~g.contains_xy(caps, *mid.T)
    rails = overbridges.parapets(
        xy, y, normal, end, reach, foot, toe, wall, elevated, a[keep], b[keep]
    )
    sections = np.c_[
        normal * 10000,
        rise * 1000,
        start * 100,
        end * 100,
        reach * 100,
        (inner - y) * 100,
        (foot - y) * 100,
        (toe - y) * 100,
        (wall - y) * 100,
        path.astype(int) + 2 * (drop < 0.7),
    ]
    furniture(xyz, a[keep], b[keep], normal, rise, seal, mouths)
    road = markings.Surface(mesh)
    lines, poses = markings.bays(seal)
    markings.parked(poses, road, ramps, drive)
    details = [
        road.lines(crossing_paint, 620),
        road.lines(lines, 457),
        *rails,
        markings.poles(posts, ground),
        *frontage.surfaces({"xyz": xyz, "a": a, "b": b}, sections, ground),
    ]
    pack(xyz, a[keep], b[keep], sections, details)


if __name__ == "__main__":
    run()

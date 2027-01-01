"""Reconcile shared vertex heights, then carve the fine terrain under the seal."""
import gzip
import json

import bridges
import fronts
import highways
import joints
import kelburn
import numpy as np
import overbridges
import shapely as g
import squares
from model import (
    CACHE,
    ORIGIN,
    OUT,
    BASE,
    SCALE,
    SITES,
    STREETS,
    Ground,
    Mesh,
    fit_bridge,
    mesh_files,
    smooth,
    unit,
)
from PIL import Image
from scipy.ndimage import minimum_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree


def abutments(xyz):
    """Match native bridge ends and mark the openings for the edge bake."""
    lookup = cKDTree(xyz[:, :2])
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    g.prepare(seal)
    openings = []
    decks = []
    # Ramps that leave the survey at its own level. It comes up to meet them.
    ramps = []
    for file in sorted(STREETS.glob("*_*.json")):
        data = json.loads(file.read_bytes())
        if file.stem == kelburn.TILE:
            kelburn.fit(data, SCALE)
        if file.stem == "0_-1":
            fit_bridge("easdale", "Bolton St", data, Mesh(SITES["easdale"] - ORIGIN),
                       SCALE, Ground(SITES["easdale"], BASE))
        bridges.widen(data)
        for r in data["roads"]:
            if not r.get("deck") or r.get("open") and r["id"] < 0:
                continue
            rows = np.array(r["rows"]).reshape(-1, 9)
            if r["id"] in overbridges.SURVEYED:
                if r.get("bridge"):
                    decks.append(rows)
                continue
            if r["id"] not in overbridges.CROSSING_WAYS and not r.get("pilotWalks"):
                on = overbridges.landed(rows, seal, xyz, lookup, SCALE, 0.8)
                for a, b in overbridges.stretches(on):
                    ramps.append(rows[a : b + 1])
            if not r.get("bridge"):
                continue
            for road in (rows, rows[::-1]):
                centre = road[0, :2] * [0.1, -0.1]
                axis = unit((road[0, :2] - road[1, :2]) * [1, -1])
                half = np.linalg.norm(road[0, 2:4])/10
                start = road[0, 5]/100 + 0.19/SCALE
                ids = lookup.query_ball_point(centre, 32)
                if not ids:
                    continue
                openings.append([*centre, *axis, half, start])
                d = xyz[ids, :2] - centre
                along = d @ axis
                across = abs(d @ (axis[::-1] * [-1, 1]))
                slope = (road[0, 5] - road[1, 5]) / (10 * np.linalg.norm(road[0, :2]-road[1, :2]))
                target = start + slope * along
                reach = 14
                # The downhill Bolton approach was lifted over the visible
                # structure by the pilot's constrained clearance solver.
                if r.get("pilotWalks") and road[0,5] < road[-1,5]:
                    link, = [v for v in data["roads"] if not v.get("deck") and v["rows"][:2] == road[0,:2].tolist()]
                    tail = np.array(link["rows"]).reshape(-1,9)[:10]
                    dist = (tail[:, :2] * [0.1, -0.1] - centre) @ axis
                    target = np.interp(along, dist, tail[:,5]/100 + 0.19/SCALE)
                    reach = 32
                delta = target - xyz[ids,2]
                weight = smooth((reach - abs(along)) / (reach * .5))
                weight *= smooth((half + 3 - across) / 2)
                xyz[ids,2] += np.where(abs(delta) < 2.5, delta * weight, 0)
    # No kerb across where a mapped road carries on from the survey.
    for end in np.load(CACHE / "links.npy"):
        openings.append([*end, xyz[lookup.query(end[:2])[1], 2]])
    np.save(CACHE / "openings.npy", openings)
    overbridges.lift(xyz, lookup, ramps, SCALE)
    return overbridges.lift(xyz, lookup, decks, SCALE)


def connect():
    batches, parts, count = [], [], 0
    for path in mesh_files():
        data = np.load(path)
        xyz = data["xyz"]
        batches.append(xyz)
        parts.append(data["faces"] + count)
        count += len(xyz)
    points = np.vstack(batches)
    _, first, ids = np.unique(points[:, :2], axis=0, return_index=True, return_inverse=True)
    xyz = points[first]
    deck = abutments(xyz)
    highways.meet(xyz)
    faces = ids[np.vstack(parts)]
    a, b = faces.ravel(), np.roll(faces, -1, axis=1).ravel()
    d = np.linalg.norm(xyz[a, :2] - xyz[b, :2], axis=1)
    # Average the upper and lower Lipschitz envelopes. Dijkstra propagates
    # only along road edges. A hillside across a retaining wall has no vote.
    matrix = coo_matrix((0.30 * d, (a, b)), shape=(len(xyz), len(xyz))).tocsr()
    h = xyz[:, 2].copy()

    def envelope(z):
        from scipy.sparse import csr_matrix, hstack, vstack
        floor = z.min() - 1
        graph = vstack([matrix, csr_matrix(z - floor)])
        graph = hstack([graph, csr_matrix((len(z) + 1, 1))]).tocsr()
        return dijkstra(graph, indices=len(z), directed=False)[:-1] + floor

    z = (envelope(h) - envelope(-h)) / 2
    print("vertices", len(z), "triangles", len(faces), "corrections >10cm", sum(abs(z-h) > .1))
    assert np.isfinite(z).all() and (abs(z[a]-z[b]) <= 0.301*d).all()
    xyz[:, 2] = z
    lengths = coo_matrix((d, (a, b)), shape=matrix.shape).tocsr()
    joints.pin(xyz, lengths, joints.ends(g.from_wkb((CACHE / "seal.wkb").read_bytes())))
    xyz[:, 2] = xyz[:, 2].round(2)
    # A single incident face identifies the real seal boundary. Remove
    # internal edges even across the street tile boundaries.
    key = np.minimum(a, b) * len(z) + np.maximum(a, b)
    _, ix, counts = np.unique(key, return_index=True, return_counts=True)
    ix = ix[counts == 1]
    # Two tiles can cut their shared border at different corners. No kerb there.
    seal = g.from_wkb((CACHE / "seal.wkb").read_bytes())
    rings = g.STRtree(g.get_parts(g.boundary(seal)))
    middle = g.points((xyz[a[ix], :2] + xyz[b[ix], :2]) / 2)
    ix = ix[np.unique(rings.query(middle, predicate="dwithin", distance=0.1)[0])]
    print("outside edges", len(ix), "non-manifold", sum(counts > 2))
    np.savez(CACHE / "surface.npz", xyz=xyz, faces=faces, ids=ids, a=a[ix], b=b[ix], deck=deck)
    return xyz, faces


def terrain(xyz, faces):
    # Use one lattice across the city, including the apron shared by
    # adjacent tiles. Scatter samples from the actual rendered triangles.
    xz = xyz[:, :2] * [1, -1] + 32768
    start = np.floor((xz.min(axis=0)-64)/8).astype(int) * 8
    end = np.ceil((xz.max(axis=0)+64)/8).astype(int) * 8
    grid = np.full(tuple((end-start)//2), 32767, np.int16)
    pos = np.c_[(xz-start) / 2, xyz[:, 2] * 32]
    for i in range(0, len(faces), 15000):
        t = pos[faces[i:i+15000]]
        length = np.linalg.norm(t[:, :, :2] - np.roll(t[:, :, :2], 1, axis=1), axis=2)
        # Longest edge / 1.6 m rounded up, evaluated in small batches.
        for n in range(1, int(np.ceil(length.max()/0.8))+1):
            sel = t[np.ceil(length.max(axis=1)/0.8) == n]
            if not len(sel):
                continue
            u, v = np.tril_indices(n+1)
            weights = np.c_[n-u, u-v, v] / n
            p = np.rint(weights @ sel).astype(np.int32).reshape(-1, 3)
            np.minimum.at(grid, tuple(p[:, :2].T), p[:, 2])
    level, relief = fronts.level(xyz, faces, start, grid.shape)
    bridges.dig(level, start)
    unpainted = squares.unpainted(start, grid.shape)
    output = OUT / "cuts"
    output.mkdir(parents=True, exist_ok=True)
    files = []
    for info in json.loads((BASE / "terrain-baked/manifest.json").read_bytes())["levels"][5:]:
        zoom = info["level"]
        scale = 2**(7-zoom)
        for x, y, *_ in info["tiles"]:
            origin = np.array([x, y]) * (256*scale) - start//2
            pad = 6*scale
            lo = origin - pad
            hi = origin + 256*scale + pad
            if (hi <= 0).any() or (lo >= grid.shape).any():
                continue
            if zoom == 5 and y >= 10:
                continue
            around = tuple(slice(max(0,a), b) for a,b in zip(lo, hi))
            window = grid[around]
            if window.min() == 32767:
                continue
            # A fixed pad and capped distances make the two tile aprons
            # identical. Keep the coarse overview's original shading.
            begin = np.maximum(-lo, 0)
            part = tuple(slice(a, a+b) for a,b in zip(begin, window.shape))
            sample, held = np.full((2, *(hi-lo)), 32767, np.int16)
            sample[part] = window
            # A sample of a coarser tile would bring the bank down with it.
            if scale <= 2:
                held[part] = level[around]
            lie = np.zeros(tuple(hi-lo), np.uint8)
            lie[part] = relief[around]
            bare = np.zeros(tuple(hi-lo), bool)
            bare[part] = unpainted[around]
            coords = (np.arange(259) - 1) * scale + pad
            sel = np.ix_(coords, coords)
            radius = 1 if scale == 1 else scale
            low = minimum_filter(sample, size=2*radius+1)[sel].T
            road = sample[sel].T
            src = BASE / f"terrain-baked/{zoom}/{x}/{y}.webp"
            rgb = np.asarray(Image.open(src))
            h = rgb[:259, :, 0].astype(int)*256 + rgb[:259, :, 1] - 32000
            # A downhill sample bounds the filtered terrain under the
            # uphill kerb. Keep nearby drives and properties at grade.
            cap = np.where(road < 32767, np.minimum(road.astype(int)-4, low.astype(int)+1),
                           low.astype(int)+1)
            cap = np.where(low < 32767, cap, 32767)
            cap = np.minimum(cap, held[sel].T)
            change = cap < h
            mask = (minimum_filter(sample, size=5)[sel].T < 32767) | bare[sel].T
            lie = lie[sel].T
            # Half of the tile's third byte is the relief.
            lie[lie <= rgb[:259, :, 2] >> 1] = 0
            use = mask | change | (lie > 0)
            if not use.any():
                continue
            index = np.flatnonzero(use)
            height = (np.where(change, cap, h)[use] + 32000) | lie[use].astype(int) << 16
            records = np.c_[index | (mask[use].astype(int) << 17), height].astype("<u4")
            file = f"{zoom}_{x}_{y}"
            (output / (file+".bin")).write_bytes(gzip.compress(records.tobytes(), 4, mtime=0))
            files.append(file)
        print("level", zoom, "cumulative terrain patches", len(files))
    (CACHE / "cuts.txt").write_text("\n".join(files))
    (OUT / "cuts.json").write_text(json.dumps(files, separators=(",", ":")))


if __name__ == "__main__":
    terrain(*connect())

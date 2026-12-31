"""Probe vertices, triangle centres and edge midpoints on the filtered ground."""

import gzip
import json
import struct

import numpy as np
import overbridges
from markings import Surface
from model import CACHE, ORIGIN, OUT, SCALE, STREETS, Ground


def bridges(mesh, roads):
    """Report possible duplicate decks and verify the reviewed survey spans."""
    surface = Surface(mesh)
    ground = Ground(ORIGIN)
    reviewed = set()
    crossings = set()
    candidates = []
    for key, road in roads:
        rows = np.array(road["rows"]).reshape(-1, 9)
        xy = rows[:, :2] * [0.1, -0.1]
        station = np.r_[0, np.linalg.norm(np.diff(xy, axis=0), axis=1).cumsum()]
        if station[-1] < 12 and not road.get("surveyDeck"):
            continue
        # Stay clear of normal overlaps at the landings. Sample along
        # the curve so bends and short split carriageways are covered.
        inset = min(4, station[-1] / 4)
        at = np.linspace(inset, station[-1] - inset, 31)
        points = np.stack([np.interp(at, station, p) for p in xy.T], axis=1)
        seal = surface.height(points) / SCALE
        deck = np.interp(at, station, rows[:, 5]) / 100 + 0.19 / SCALE
        covered = np.isfinite(seal)
        error = abs(seal[covered] - deck[covered]).max(initial=0)
        if road.get("surveyDeck"):
            reviewed.add(road["id"])
            assert covered.mean() > 0.65 and error < 0.5, (key, road["id"], error)
        elif road["id"] in overbridges.CROSSING_WAYS:
            # The survey should still cross below the deck and have
            # clear space beyond the kerbs of the lower street.
            crossings.add(road["id"])
            assert covered.any() and not covered.all(), (key, road["id"])
            assert (deck[covered] - seal[covered]).min() > 2, (key, road["id"])
        elif covered.mean() > 0.65 and error > 1:
            # A genuine lower road can also overlap the deck in plan.
            candidates.append((key, road["id"], round(float(error), 2)))
        elif road.get("bridge") and road["id"] > 0 and covered.mean() > 0.9:
            # Drawn twice at one height, and the seal's kerbs with walls down
            # to whatever's below. It belongs in SURVEYED if it's a bridge.
            clear = deck * SCALE - ground(points)
            assert clear.max() < 5, (key, road["id"], round(float(clear.max()), 1))
    assert reviewed == overbridges.SURVEYED, reviewed ^ overbridges.SURVEYED
    assert crossings == overbridges.CROSSING_WAYS, crossings ^ overbridges.CROSSING_WAYS
    print(len(reviewed), "surveyed ways and", len(crossings), "crossing ways verified")
    if candidates:
        print("Possible duplicate decks (tile, way, m):", candidates)


def timed(tracks):
    """What stays the same of the cars' tracks when they're moved over: all but
    where they run."""
    return [{**t, "points": (t["points"][3], t["points"][-2])} for t in tracks]


def packets():
    """Check the compressed release against the exact triangles used for clearance."""
    index = json.loads((OUT / "manifest.json").read_bytes())["survey"]
    mesh = np.load(CACHE / "surface.npz")
    xyz, faces = mesh["xyz"], mesh["faces"]
    expected = np.rint(xyz * [50, -50, 100]).astype(np.int32)
    decks = []
    offset = 0
    for key in index["streets"]:
        raw = gzip.decompress((OUT / "streets" / (key + ".bin")).read_bytes())
        magic, n, count, size = struct.unpack_from("<4sIII", raw)
        assert magic == b"WCC3" and len(raw) == 16 + n * 16 + count * 2 + size, key
        x, z = map(int, key.split("_"))
        channels = np.frombuffer(raw, "<u2", n * 8, 16).reshape(8, n)
        pos = channels[:3].cumsum(axis=1, dtype=np.uint16).T.astype(np.int32)
        pos += [x * 51200, z * 51200, -1000]
        ids = np.frombuffer(raw, "<u2", count, 16 + n * 16).cumsum(dtype=np.uint16)
        stop = offset + count // 3
        assert np.array_equal(pos[ids.reshape(-1, 3)], expected[faces[offset:stop]]), (
            key
        )
        offset = stop
        data = json.loads(raw[-size:])
        decks.extend((key, r) for r in data["roads"] if r.get("deck") and r.get("bridge"))
        native = STREETS / (key + ".json")
        drawn = json.loads(native.read_bytes())["tracks"] if native.exists() else []
        assert timed(data["tracks"]) == timed(drawn), key
        if "pilot" in data:
            cap = data["pilot"]
            length = len(cap["vertices"])
            assert length % 6 == 0
            for name in ("near", "far", "asphalt", "cast"):
                indices = cap.get(name, [])
                assert len(indices) % 3 == 0 and all(
                    0 <= i < length // 6 for i in indices
                ), key
    assert offset == len(faces)
    bridges(mesh, decks)
    for x, z, low, high in index["edges"]:
        raw = gzip.decompress((OUT / "edges" / f"{x}_{z}.bin").read_bytes())
        n, count, shared, total = struct.unpack_from("<IIII", raw)
        detail_offset = 16 + 28 * n + 4 * count
        assert shared <= total and len(raw) == detail_offset + total * 26
        heights = np.frombuffer(raw, "<u2", n * 14, 16).reshape(n, 14)[:, 2]
        if n:
            assert low * 100 <= heights.min() <= heights.max() <= high * 100
            assert np.frombuffer(raw, "<u2", count * 2, 16 + n * 28).max() < n
        extra = np.frombuffer(raw, "<i2", offset=detail_offset).reshape(-1, 13)
        xyz = extra[:, :12].reshape(-1, 3)
        assert (abs(xyz[:, :2] - 12800) <= 14400).all(), (x, z)
        # Hawkins Hill's road is the highest, 565 m as drawn. Below 0 wraps to
        # more than 600.
        assert (xyz[:, 2].view("<u2") < 60000).all(), (x, z)
        assert (extra[:, 12] > 0).all()
    print(
        offset,
        "packed triangles and tracks verified across",
        len(index["streets"]),
        "tiles and",
        len(index["edges"]),
        "edge pages",
    )


def run():
    probe = Ground(ORIGIN)
    mesh = np.load(CACHE / "surface.npz")
    xyz, faces = mesh["xyz"], mesh["faces"]
    tri = xyz[faces]
    water = []
    for p in [
        xyz,
        tri.mean(axis=1),
        *((tri + np.roll(tri, 1, axis=1)) / 2).transpose(1, 0, 2),
    ]:
        gap = p[:, 2] - probe(p[:, :2]) / SCALE
        print(
            "samples",
            len(gap),
            "buried",
            (gap <= 0).sum(),
            "clearance",
            np.round(np.percentile(gap, [0, 0.1, 1, 50, 99, 100]), 3),
        )
        water.append(p[gap < 0.025])
    np.save(CACHE / "buried.npy", np.vstack(water))


def repair():
    """Lower only the spline support of failing probes. Include both tile aprons."""
    points = np.load(CACHE / "buried.npy")
    if not len(points):
        return
    probe = Ground(ORIGIN)
    correction = np.ceil(
        (probe(points[:, :2]) / SCALE - points[:, 2] + 0.055) * 32
    ).astype(int)
    for key in (CACHE / "cuts.txt").read_text().splitlines():
        level, x, y = map(int, key.split("_"))
        uv = (
            (points[:, :2] * [1, -1] + 32768) / (256 >> level)
            - np.array([x, y]) * 256
            + 1
        )
        near = (uv > -2).all(axis=1) & (uv < 261).all(axis=1)
        if not near.any():
            continue
        file = OUT / "cuts" / (key + ".bin")
        items = (
            np.frombuffer(gzip.decompress(file.read_bytes()), "<u4")
            .reshape(-1, 2)
            .copy()
        )
        idx = items[:, 0] & 131071
        delta = np.zeros((259, 259), int)
        for (i, j), d in zip(np.floor(uv[near]).astype(int), correction[near]):
            patch = delta[max(0, j - 1) : max(0, j + 3), max(0, i - 1) : max(0, i + 3)]
            np.maximum(patch, d, out=patch)
        items[:, 1] -= delta.ravel()[idx].astype("<u4")
        file.write_bytes(gzip.compress(items.tobytes(), 4, mtime=0))


if __name__ == "__main__":
    run()
    if len(np.load(CACHE / "buried.npy")):
        raise ValueError("Unresolved Wellington terrain probes")
    packets()

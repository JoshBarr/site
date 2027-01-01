"""What ground.py laid, as shapes, for what mustn't grow up through it: the grass
(scripts/terrain/build_turf.py) and the gardens (scripts/gardens/build_gardens.py)."""

import gzip
import struct
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import shapely as g

HERE = Path(__file__).resolve().parent
# As in ground.py.
CITY = np.array([1748000, 5428000])
TILE, CELL = 512, 2
# What's side by side is joined over a gap this wide, m.
GAP = 0.03


def gathered(data, size):
    """Numbers of `size` bytes, from all of their first bytes, then their second."""
    return np.frombuffer(data, np.uint8).reshape(size, -1).T.copy().view(f"<u{size}").ravel()


def corners(data):
    """The squares and triangles in a suburb's file, a tile at a time, in NZTM."""
    at = 0
    while at < len(data):
        tx, ty, count = struct.unpack_from("<hhI", data, at)
        at += 8
        whole, cut = [], []
        for _ in range(count):
            line, _, _, squares, places, index = struct.unpack_from("<BBHIII", data, at)
            at += 16
            ends = np.cumsum([at, squares * 2, places * 4, index * 4])
            parts = [data[a:b] for a, b in zip(ends, ends[1:])]
            at = int(ends[-1])
            if line:
                continue
            whole.append(np.frombuffer(parts[0], np.uint8).reshape(-1, 2) * float(CELL))
            # Each is from the one before, and they wrap.
            spots = np.cumsum(gathered(parts[1], 2).reshape(-1, 2), axis=0, dtype=np.uint16) / 100
            back = gathered(parts[2], 4).astype(np.int64)
            # It's only a new one that moves the next on, and that's what 0 is.
            new = np.r_[0, np.cumsum(back == 0)[:-1]]
            cut.append(spots[new - back].reshape(-1, 3, 2))
        if whole:
            corner = CITY + np.array([tx, ty]) * TILE
            yield np.concatenate(whole) + corner, np.concatenate(cut) + corner


def joined(path):
    found = []
    for squares, triangles in corners(gzip.decompress(path.read_bytes())):
        x, y = squares.T
        parts = np.concatenate([g.box(x, y, x + CELL, y + CELL), g.polygons(triangles)])
        whole = g.union_all(parts) if len(parts) else g.Polygon()
        found.append(g.get_parts(whole.buffer(GAP, join_style="mitre").buffer(-GAP, join_style="mitre")))
    return np.concatenate(found) if found else np.array([], object)


def laid():
    """All of it, in NZTM."""
    with ThreadPoolExecutor(4) as pool:
        return np.concatenate(list(pool.map(joined, sorted(HERE.glob("*/ground.bin")))))


if __name__ == "__main__":
    shapes = laid()
    print(len(shapes), "shapes,", round(float(g.area(shapes).sum())), "m2")

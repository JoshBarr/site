"""List the surveyed shrubs whose stems stand on the drawn asphalt.

The terrain cut clears the painted road mask under the new seal, and that mask
is what keeps shrubs off a road at runtime. Measure against the drawn geometry
instead. Kerbs, berms and footpaths keep their shrubs.
"""

import gzip
import json
import struct

import numpy as np
import parade
import shapely as g
from model import CACHE, OUT, PUBLIC, STREETS
from PIL import Image

# Keep in sync with Shrubs.tsx.
PAGE = 1024
SPACING = 4
HALF = 32768
# Streets are packed to 2 or 10 cm, m.
ROUNDING = 0.05


def plants():
    """Page and cell packed in one number, local east and south."""
    for path in sorted((PUBLIC / "trees/shrubs").glob("*_*.png")):
        px, pz = map(int, path.stem.split("_"))
        page = np.asarray(Image.open(path))
        assert page.shape == (PAGE, PAGE) and max(px, pz) < 16, path
        z, x = np.nonzero(page)
        sample = page[z, x].astype(int)
        key = (px * 16 + pz) << 20 | z * PAGE + x
        east = (px * PAGE + x) * SPACING - HALF + (sample >> 6 & 1) * 2
        south = (pz * PAGE + z) * SPACING - HALF + (sample >> 7) * 2
        yield key, np.c_[east, south]


def streets():
    """The city's leftover regional streets, then every tile outside the survey."""
    city = sorted((OUT / "streets").glob("*.bin"))
    for path in city:
        raw = gzip.decompress(path.read_bytes())
        yield json.loads(raw[-struct.unpack_from("<4sIII", raw)[3] :])
    surveyed = {path.stem for path in city}
    for path in sorted(STREETS.glob("*_*.json")):
        if path.stem not in surveyed:
            yield json.loads(path.read_bytes())


def ribbons():
    """
    Regional streets as drawn. The mask is cleared beside the survey. Further
    out it can sit off the kerb on coarse terrain, or predate the street.
    """
    for data in streets():
        for road in data["roads"]:
            if road.get("deck") or road.get("bridge"):
                continue
            rows = np.array(road["rows"]).reshape(-1, 9) / 10
            left, right = rows[:, :2] - rows[:, 2:4], rows[:, :2] + rows[:, 2:4]
            yield np.stack([left[:-1], right[:-1], right[1:], left[1:]], axis=1)


def roads():
    """Every piece of drawn street asphalt, in local east and south."""
    mesh = np.load(CACHE / "surface.npz")
    seal = mesh["xyz"][:, :2][mesh["faces"]] * [1, -1]
    pieces = g.polygons(seal), g.polygons(np.concatenate(list(ribbons())))
    pieces += ([g.transform(parade.outline(), lambda p: p * [1, -1])],)
    return np.concatenate(pieces)


def bake():
    asphalt = roads()
    # Discard open country before measuring: 32 m squares touched by asphalt.
    cells = np.floor((g.bounds(asphalt) + [-1, -1, 1, 1] + HALF) / 32).astype(int)
    paved = np.zeros((2048, 2048), bool)
    for x in range((cells[:, 2] - cells[:, 0]).max() + 1):
        for z in range((cells[:, 3] - cells[:, 1]).max() + 1):
            paved[
                np.minimum(cells[:, 0] + x, cells[:, 2]),
                np.minimum(cells[:, 1] + z, cells[:, 3]),
            ] = True
    keys, points = [], []
    for key, xz in plants():
        near = paved[tuple(np.floor((xz + HALF) / 32).astype(int).T)]
        keys.append(key[near])
        points.append(xz[near])
    keys, points = np.concatenate(keys), g.points(np.concatenate(points))
    hits = g.STRtree(asphalt).query(points, predicate="dwithin", distance=ROUNDING)
    cleared = np.sort(keys[np.unique(hits[0])])
    raw = np.diff(cleared, prepend=0).astype("<u4").tobytes()
    (OUT / "shrubs.bin").write_bytes(gzip.compress(raw, 9, mtime=0))
    print(len(cleared), "shrub exclusions from", len(keys), "near asphalt")


if __name__ == "__main__":
    bake()

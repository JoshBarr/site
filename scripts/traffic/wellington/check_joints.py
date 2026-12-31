"""How well each deck meets the road it runs on to, off the packed streets.

    check_joints.py [out.json]

Every end of a deck is looked at in nine places across it. `step` is how far the
next surface is above or below the deck there, as drawn, m, `gap` is how far on
it starts, and `open` is how many of the nine have nothing beyond them.
"""

import gzip
import json
import struct
import sys

import numpy as np
import shapely as g
from bridges import STREET_TOP
from model import ORIGIN, OUT, SCALE
from scipy.spatial import cKDTree

# Seal this near an end can be what it meets, m, and a surface this far up or
# down from it.
NEAR = 40
SAME = 4
# How far out from the end to look, m: the first is on the seam.
OUTWARD = (0.03, 0.1, 0.25, 0.5, 1, 1.5, 2, 3, 4, 6)
LIMITS = (0.05, 0.15, 0.3, 0.6)


def packets():
    """The packed streets: each square's seal, as triangles, and its roads."""
    for file in sorted((OUT / "streets").glob("*.bin")):
        raw = gzip.decompress(file.read_bytes())
        _, n, count, size = struct.unpack_from("<4sIII", raw)
        x, z = map(int, file.stem.split("_"))
        channels = np.frombuffer(raw, "<u2", n * 8, 16).reshape(8, n)
        pos = channels[:3].cumsum(axis=1, dtype=np.uint16).T.astype(float)
        xyz = np.c_[
            x * 1024 + pos[:, 0] / 50,
            -(z * 1024 + pos[:, 1] / 50),
            (pos[:, 2] / 100 - 10) * SCALE,
        ]
        ids = np.frombuffer(raw, "<u2", count, 16 + n * 16).cumsum(dtype=np.uint16)
        yield file.stem, xyz[ids.reshape(-1, 3)], json.loads(raw[-size:])["roads"]


def across(road):
    """Its left edge, middle and right edge at every row."""
    rows = np.array(road["rows"], float).reshape(-1, 9)
    xy, half = rows[:, :2] * [0.1, -0.1], rows[:, 2:4] * [0.1, -0.1]
    height = rows[:, 4:7] * SCALE / 100 + STREET_TOP
    sides = zip((xy - half, xy, xy + half), height.T)
    return np.stack([np.c_[p, h] for p, h in sides], 1)


def strip(line):
    a, b, c, d = line[:-1, :-1], line[:-1, 1:], line[1:, 1:], line[1:, :-1]
    return np.concatenate([np.stack([a, b, c], 2), np.stack([a, c, d], 2)]).reshape(-1, 3, 3)


class Surfaces:
    def __init__(self, triangles, owner):
        normal = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
        up = abs(normal[:, 2]) > 1e-6
        self.corners, self.normal, self.owner = triangles[up], normal[up], owner[up]
        self.tree = g.STRtree(g.polygons(self.corners[:, :, :2]))

    def step(self, xy, height, own):
        """To the nearest surface in height here that isn't the deck's own."""
        ids = self.tree.query(g.Point(xy), predicate="intersects")
        ids = ids[self.owner[ids] != own]
        a, normal = self.corners[ids, 0], self.normal[ids]
        there = a[:, 2] - ((xy - a[:, :2]) * normal[:, :2]).sum(axis=1) / normal[:, 2]
        steps = there - height
        steps = steps[abs(steps) < SAME]
        return steps[abs(steps).argmin()] if len(steps) else None


def measure():
    seal, strips, decks = [], [], []
    for square, triangles, roads in packets():
        seal.append(triangles)
        for road in roads:
            if road.get("surveyDeck") or len(road["rows"]) < 18:
                continue
            line = across(road)
            # The slivers between two ramps' decks are open at both ends.
            if road.get("deck") and not (road.get("open") and road["id"] < 0):
                decks.append((len(strips), square, road["id"], line))
            strips.append(strip(line))
    ends = np.array([line[i, 1, :2] for *_, line in decks for i in (0, -1)])
    seal = np.concatenate(seal)
    seal = seal[cKDTree(ends).query(seal.mean(axis=1)[:, :2])[0] < NEAR]
    owner = np.repeat(np.arange(len(strips) + 1), [*map(len, strips), len(seal)])
    surfaces = Surfaces(np.concatenate([*strips, seal]), owner)

    for own, square, road, line in decks:
        for i, j in ((0, 1), (-1, -2)):
            run = line[i, 1] - line[j, 1]
            length = np.linalg.norm(run[:2])
            out, grade = run[:2] / length, run[2] / length
            # A deck's own slope isn't a step, unless it's a stub's.
            grade *= abs(grade) < 0.2
            found = []
            for s in np.linspace(-0.88, 0.88, 9):
                p = line[i, 1] + abs(s) * (line[i, 2 if s > 0 else 0] - line[i, 1])
                for d in OUTWARD:
                    step = surfaces.step(p[:2] + out * d, p[2], own)
                    if step is not None:
                        found.append((abs(step - grade * d), d if d > 0.1 else 0))
                        break
            if found:
                step, gap = np.max(found, axis=0)
                place = (line[i, 1, :2] + ORIGIN).round(1).tolist()
                yield dict(id=road, square=square, at=place, step=round(step, 2), gap=gap, open=9 - len(found))


if __name__ == "__main__":
    ends = sorted(measure(), key=lambda e: -max(e["step"], e["gap"] / 3, e["open"] / 9))
    steps = np.array([e["step"] for e in ends])
    print(len(ends), "deck ends meet a road, the worst with a step of", steps.max(), "m")
    print(*(f"{(steps > limit).sum()} over {limit} m" for limit in LIMITS), sep=", ")
    print(sum(e["gap"] > 0.3 or e["open"] > 0 for e in ends), "with a gap or an open side")
    for end in ends[:30]:
        print(*end.values())
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w") as file:
            json.dump(ends, file, indent=0)

"""Mapped NZ crossing treatments and parallel bays on the final asphalt triangles."""

import json
import subprocess
from functools import cached_property

import numpy as np
import parade
import shapely as g
from frontage import polygons
from model import CACHE, ORIGIN, OUT, SCALE, STREETS, unit
from scipy.spatial import cKDTree


class Surface:
    def __init__(self, mesh):
        self.tri = mesh["xyz"][mesh["faces"]]

    @cached_property
    def index(self):
        return g.STRtree(g.polygons(self.tri[:, :, :2]))

    def height(self, xy):
        p = xy.reshape(-1, 2)
        i, j = self.index.query(g.points(p), predicate="intersects")
        a, b, c = self.tri[j].transpose(1, 0, 2)
        n = np.cross(b - a, c - a)
        y = np.full(len(p), np.nan)
        y[i] = a[:, 2] - ((p[i] - a[:, :2]) * n[:, :2]).sum(axis=1) / n[:, 2]
        return y.reshape(xy.shape[:-1]) * SCALE

    def lines(self, corners, tone):
        heights = self.height(corners)
        valid = np.isfinite(heights).all(axis=1) & (np.ptp(heights, axis=1) < 1)
        return np.dstack([corners[valid], heights[valid] + 0.024]), tone, True


def extract():
    path = CACHE / "crossings.geojson"
    if not path.exists():
        subprocess.run(
            [
                "ogr2ogr",
                "-f",
                "GeoJSON",
                str(path),
                ".cache/traffic/new-zealand.osm.pbf",
                "points",
                "-spat",
                "174.6",
                "-41.4",
                "174.88",
                "-41.12",
                "-where",
                "highway='crossing'",
                "-select",
                "highway,other_tags",
                "-t_srs",
                "EPSG:2193",
            ],
            check=True,
        )
    return json.loads(path.read_bytes())["features"]


def quad(c, u, v):
    return np.array([c - u - v, c + u - v, c - u + v, c + u + v])


def mapped(seal):
    """Each crossing that fits its road: where, which way traffic goes and which
    way walkers do, from and to on either side of that and at its middle, m, and
    whether it's a zebra."""
    axis = np.load(CACHE / "axis.npy")
    tree = cKDTree(axis[:, :2])
    offsets = np.arange(-16, 16.05, 0.1)
    for f in extract():
        tags = f["properties"].get("other_tags", "")
        zebra = '=>"zebra' in tags
        if not zebra and '"crossing:markings"=>"lines"' not in tags:
            continue
        if '"crossing:markings"=>"no"' in tags:
            continue
        p = np.array(f["geometry"]["coordinates"]) - ORIGIN
        distance, i = tree.query(p)
        if distance > 6 or not g.contains_xy(seal, *p):
            continue
        forward = axis[i, 2:4]
        across = forward[::-1] * [-1, 1]
        # Use the connected width at both ends of the paint. Do not bridge
        # a refuge or extend a zebra through the mouth of a junction.
        widths = []
        for offset in [-1.45, 0, 1.45]:
            xy = p + offset * forward + offsets[:, None] * across
            hit = np.flatnonzero(~g.contains_xy(seal, *xy.T))
            if not len(hit) or hit[0] >= 160 or hit[-1] <= 160:
                break
            widths.append(
                [offsets[hit[hit < 160][-1]] + 0.12, offsets[hit[hit > 160][0]] - 0.12]
            )
        if len(widths) != 3:
            continue
        lo, hi = np.max(widths, axis=0)[0], np.min(widths, axis=0)[1]
        if hi - lo < 3 or np.ptp(widths, axis=0).max() > 2.6:
            continue
        yield p, forward, across, (lo, hi), widths[1], zebra


def spans(seal):
    """The road each crossing takes up: its middle, which way and how far, m."""
    for p, forward, across, ends, _, zebra in mapped(seal):
        yield p + across * np.mean(ends), forward, 1.5 if zebra else 1.46


def crossings(seal):
    paint, posts, ramps = [], [], []
    zebra_count = signal_count = 0
    for p, forward, across, (lo, hi), middle, zebra in mapped(seal):
        if zebra:
            zebra_count += 1
            count = max(3, int((hi - lo) / 0.95))
            for x in np.linspace(lo + 0.44, hi - 0.44, count):
                for y in [-0.75, 0.75]:
                    paint.append(
                        quad(
                            p + across * x + forward * y, across * 0.23, forward * 0.75
                        )
                    )
        else:
            signal_count += 1
            for x in np.arange(lo, hi, 1.5):
                w = min(hi - x, 1.5) / 2
                for y in [-1.4, 1.4]:
                    paint.append(
                        quad(
                            p + across * (x + w) + forward * y,
                            across * w,
                            forward * 0.055,
                        )
                    )
        for side, x in zip((-1, 1), middle):
            q = p + across * x
            ramps.append(q)
            if zebra:
                pole = q + side * (across * 0.62 - forward * 1.72)
                if not g.contains_xy(seal, *pole):
                    posts.append((pole, forward, across))
    print(
        zebra_count,
        "zebras",
        signal_count,
        "paired crossing lines",
        len(posts),
        "posts",
    )
    return np.array(paint), posts, np.array(ramps)


def poles(posts, ground):
    # Banded posts, two crossed faces and an octagonal beacon disc.
    shapes, tones = [], []
    for (p, forward, across), h in zip(posts, ground(np.array([v[0] for v in posts]))):
        v = np.array([0, 0, 1])
        base = np.r_[p, h + 0.10]
        for step in range(-1, 8):
            for u in [forward, across]:
                shapes.append(
                    quad(base + v * (step + 0.5) * 0.3, np.r_[u * 0.052, 0], v * 0.15)
                )
                tones.append(24 if step % 2 else 680)
        centre = base + v * 2.54
        for a, b in [(-0.18, -0.085), (-0.085, 0.085), (0.085, 0.18)]:
            low = np.r_[across * (0.18 if abs(a) < 0.1 else 0.085), 0]
            top = np.r_[across * (0.18 if abs(b) < 0.1 else 0.085), 0]
            shapes.append(
                [
                    centre + v * a - low,
                    centre + v * a + low,
                    centre + v * b - top,
                    centre + v * b + top,
                ]
            )
            tones.append(435)
    return np.array(shapes), np.array(tones), False


def bays(seal):
    lines, candidates = [], []
    allowed = {
        "Metered Parking",
        "Residents",
        "Regular",
        "Time Restricted",
        "Coupon Parking",
    }
    rng = np.random.default_rng(941)
    for meta, area in polygons("bays"):
        if (
            meta["orientation"] != "Parallel"
            or meta["class_1"] not in allowed
            or "Unavailable" in (meta["parking_status"] or "")
        ):
            continue
        n = meta["number_of_cars"]
        if not n or n < 1:
            continue
        box = g.get_coordinates(area.minimum_rotated_rectangle)
        edges = np.diff(box, axis=0)
        length = np.linalg.norm(edges, axis=1)
        spacing = length.max() / n
        width = length.min()
        if not (
            4.6 < spacing < 8.8
            and 1.65 < width < 2.9
            and area.area > length.max() * width * 0.81
        ):
            continue
        along = unit(edges[length.argmax()])
        out = along[::-1] * [-1, 1]
        start = box[:4].mean(axis=0) - along * length.max() / 2
        for j in range(n + 1):
            pt = start + along * (j * spacing)
            # Short T marks between bays, full end caps at the two ends.
            if j == 0 or j == n:
                lines.append(quad(pt, along * 0.045, out * (width * 0.5 - 0.09)))
            for sign in [-1, 1]:
                c = pt + out * sign * (width * 0.5 - 0.10)
                if 0 < j < n:
                    lines.append(quad(c - out * sign * 0.20, out * 0.23, along * 0.045))
                shift = 0.24 if j == 0 else -0.24 if j == n else 0
                lines.append(
                    quad(
                        c + along * shift,
                        along * (0.24 if shift else 0.41),
                        out * 0.045,
                    )
                )
            if j < n and spacing >= 5.7 and width >= 1.93 and rng.random() < 0.46:
                c = pt + along * spacing * 0.5
                # New Zealand drives on the left. Point the passenger side
                # towards the kerb, using the actual road polygon as the test.
                side = g.contains_xy(seal, *(c + out * 2.3))
                candidates.append([*c, *(-along if side else along)])
    # The angled ones on the parade are closer together.
    angled = list(parade.parked(rng))
    apart = np.r_[np.full(len(candidates), 5.5), np.full(len(angled), 2.4)]
    return np.array(lines), np.c_[np.array(candidates + angled), apart]


def parked(poses, road, ramps, drive):
    path = OUT / "parking.bin"
    cars = np.fromfile(path, dtype="i4,i4,u2,u1,i1,i1")
    xy = poses[:, :2].round(1)
    yaw = np.rint(np.arctan2(poses[:, 2], -poses[:, 3]) * 128 / np.pi).astype(int) % 256
    v = np.c_[np.sin(yaw * np.pi / 128), -np.cos(yaw * np.pi / 128)]
    side = v[:, ::-1] * [-1, 1]
    corners = np.array([quad(p, a * 2.56, b * 0.90) for p, a, b in zip(xy, v, side)])
    y = road.height(corners) / SCALE
    avg = y.mean(axis=1)
    slope = (y[:, 1::2] - y[:, ::2]).mean(axis=1) / 5.12
    bank = (y[:, 2:] - y[:, :2]).mean(axis=1) / 1.8
    keep = (
        (avg > 0.5)
        & (abs(slope) < 0.16)
        & (abs(bank) < 0.11)
        & (abs(y[:, 1] - y[:, 0] - y[:, 3] + y[:, 2]) < 0.14)
    )
    samples = xy[:, None] + np.linspace(-2.45, 2.45, 6)[None, :, None] * v[:, None]
    # Reject overlaps with simulated lanes, mapped entrances, crossings and existing parking.
    tracks = []
    for file in sorted(STREETS.glob("*_*.json")):
        for track in json.loads(file.read_bytes())["tracks"]:
            pts = np.array(track["points"]).reshape(-1, 5)[:, :2] * [0.1, -0.1]
            if len(pts) > 1:
                tracks.append(g.LineString(pts))
    keep[
        g.STRtree(tracks).query(
            g.linestrings(samples[:, [0, -1]]), predicate="dwithin", distance=2.1
        )[0]
    ] = False
    for points, r in [
        (ramps, 3.8),
        (drive, 2.1),
        (np.c_[cars["f0"], -cars["f1"]] / 10, 3.5),
    ]:
        keep &= cKDTree(points).query(samples)[0].min(axis=1) > r
    i, j = cKDTree(xy).query_pairs(5.5, output_type="ndarray").T
    close = np.linalg.norm(xy[i] - xy[j], axis=1) < np.minimum(poses[i, 4], poses[j, 4])
    i, j = i[close], j[close]
    keep[j[keep[i]]] = False
    new = np.empty(keep.sum(), dtype=cars.dtype)
    for k, data in enumerate(
        [xy[:, 0] * 10, -xy[:, 1] * 10, avg * 64, yaw, slope * 512, bank * 512]
    ):
        new[f"f{k}"] = np.rint(data[keep])
    all_cars = np.r_[cars, new]
    order = np.lexsort((all_cars["f1"] // 1280, all_cars["f0"] // 1280))
    all_cars[order].tofile(path)
    print(len(new), "cars in parallel bays")

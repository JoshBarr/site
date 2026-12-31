"""Shared survey geometry and terrain sampling for the Wellington street bake.

Inputs © WCC (CC BY 4.0), © OpenStreetMap contributors (ODbL), LINZ DEM.
All geometry work is in site-local east/north, heights in drawn world metres.
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image
import shapely as g
from scipy.ndimage import map_coordinates, gaussian_filter1d
from rasterio.warp import transform

from survey import SITES, download
from network import JunctionGrade, approaches, junction, observations
from bridge import fit_bridge

PUBLIC = Path("public")
ORIGIN = np.array([1748000, 5428000])
SCALE = 1.15
TILES = {"easdale": "0_-1", "cabot": "-1_3", "owen": "1_2", "ludlam": "5_4"}
JUNCTIONS = {"owen": ("Owen St", "Somerset Ave"), "ludlam": ("Ludlam St", "Inglis St")}


def read(path):
    return json.loads((PUBLIC / path).read_bytes())


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True).clip(1e-9)


def survey(site, layer):
    for f in download(site, layer):
        attr = f["attributes"]
        name = attr.get("road_name") or attr.get("site_name") or ""
        if layer == "kerb":
            if attr["feat_code"] != "kerb":
                continue
        elif site in JUNCTIONS:
            if name not in JUNCTIONS[site] or attr.get("grade_seperated") == "y":
                continue
        elif site not in name.lower():
            continue
        geo = f["geometry"]
        for coords in geo.get("paths", geo.get("rings")):
            xy = np.array(coords)[:, :2].astype(float) - SITES[site]
            yield g.Polygon(xy) if layer == "seal" else g.LineString(xy)


def drives():
    ways = [
        w["geometry"]
        for w in json.loads(Path(".cache/terrain/osm_roads.json").read_bytes())["elements"]
        if w["tags"].get("service") == "driveway"
    ]
    points = [p for line in ways for p in line]
    xy = np.array(
        transform("EPSG:4326", "EPSG:2193", [p["lon"] for p in points], [p["lat"] for p in points])
    ).T
    start = 0
    for line in ways:
        yield g.LineString(xy[start : start + len(line)])
        start += len(line)


def tile_path(level, x, z):
    return f"terrain-baked/{level}/{x}/{z}.webp"


class Ground:
    def __init__(self, origin, root=Path(".cache/terrain/surface")):
        self.root = root
        self.offset = (origin - ORIGIN) * [1, -1] + 32768
        self.tiles = {}

    def covers(self, xy):
        """Which points the terrain reaches."""
        cells, at = np.unique(
            np.floor((xy * [1, -1] + self.offset) / 2048).astype(int), axis=0, return_inverse=True
        )
        known = np.array([(self.root / tile_path(5, *cell)).exists() for cell in cells], bool)
        return known[at.ravel()]

    def __call__(self, xy):
        xz = xy * [1, -1] + self.offset
        cells = np.floor(xz / 512).astype(int)
        heights = np.zeros(len(xz))
        keys = cells[:, 0] * 128 + cells[:, 1]
        order = np.argsort(keys)
        for ids in np.split(order, np.flatnonzero(np.diff(keys[order])) + 1):
            if not len(ids):
                continue
            cell = cells[ids[0]]
            level = next(
                i for i in (7, 6, 5) if (self.root / tile_path(i, *(cell // 2 ** (7 - i)))).exists()
            )
            div = 2 ** (7 - level)
            key = (level, *(cell // div))
            if key not in self.tiles:
                path = tile_path(*key)
                file = self.root / path
                raw = np.array(Image.open(file))[:259].astype(float)
                self.tiles[key] = ((raw[:, :, 0] * 256 + raw[:, :, 1]) / 32 - 1000) * SCALE
            uv = (xz[ids] / (2 * div) - (cell // div) * 256 + 1).T[::-1]
            heights[ids] = map_coordinates(
                self.tiles[key], uv, order=3, prefilter=False, mode="nearest"
            )
        return heights


def street_slice(road, a, b):
    out = dict(road, rows=road["rows"][9 * a : 9 * b])
    for key in ["counts"]:
        if key in out:
            out[key] = out[key][a:b]
    for key in ("fill", "joins", "forks", "open", "piers"):
        if key in out:
            records = np.array(out[key]).reshape(-1, 2)
            records = records[(records[:, 0] >= a) & (records[:, 0] < b)]
            out[key] = (records - [a, 0]).ravel().tolist()
    return out


def fit_portal(poly, centre, half, inward):
    # Continue to the two existing OSM kerbs with a short taper. No footpath
    # or vertical face may cross this edge into the adjoining carriageway.
    normal = unit(half)
    forward = np.array([-normal[1], normal[0]])
    if forward @ inward < 0:
        forward *= -1
    a, b = centre - half, centre + half
    q = centre + forward * 3.5
    edge = g.LineString([q - normal * 14, q + normal * 14])
    line = poly.intersection(edge)
    if line.geom_type != "LineString" or line.is_empty:
        raise ValueError((centre, line))
    clip = g.Polygon(
        [
            q - normal * 300,
            q + normal * 300,
            q + normal * 300 + forward * 500,
            q - normal * 300 + forward * 500,
        ]
    )
    poly = poly.intersection(clip)
    # Stitch at the intersection vertices themselves to avoid slivers.
    ring = np.array(poly.exterior.coords[:-1])
    ids = np.where(abs((ring - q) @ forward) < 0.001)[0]
    assert len(ids) == 2
    ring = np.roll(ring, -ids[0], axis=0)
    if abs((ring[1] - q) @ forward) < 0.001:
        ring = np.roll(ring, -1, axis=0)
    if (ring[0] - q) @ normal > 0:
        a, b = b, a
    # Keep the centre vertex because the two halves can have different falls.
    return g.Polygon([a, *ring, b, centre]), g.LineString([a, b])


def footprint(site, data, offset, ground):
    cuts = []
    centre = None
    if site in JUNCTIONS:
        arms, centre, seal = junction(site, JUNCTIONS[site])
        cuts = approaches(data, offset, centre, arms)
    else:
        seal = g.union_all(list(survey(site, "seal"))).buffer(0.04).buffer(-0.04)
        if seal.geom_type != "Polygon":
            seal = max(seal.geoms, key=lambda p: p.area)
        if site == "easdale":
            (road,) = [r for r in data["roads"] if r["id"] == 18757613]
            cuts.append((road, 5, None))
    seal = g.Polygon(seal.exterior).simplify(0.09)
    portals, routes, seams = [], [], []
    for r, first, last in cuts:
        data["roads"].remove(r)
        rows = np.array(r["rows"]).reshape(-1, 9)
        if first:
            data["roads"].append(street_slice(r, 0, first + 1))
        if last is not None:
            data["roads"].append(street_slice(r, last, len(rows)))
        rows = rows[first : None if last is None else last + 1]
        xy = rows[:, :2] * [0.1, -0.1] - offset
        half = rows[:, 2:4] * [0.1, -0.1]
        routes.append((xy, half, rows[:, 4:7] * 0.01 * SCALE + 0.19))
        for i, j in ([(0, 1)] if first else []) + ([(-1, -2)] if last is not None else []):
            seal, portal = fit_portal(seal, xy[i], half[i], xy[j] - xy[i])
            portals.append(portal)
            seams.append((portal, xy[i], half[i], routes[-1][2][i]))
    if site in JUNCTIONS:
        data["corners"] = [
            f
            for f in data["corners"]
            if not seal.contains(g.Point(np.array(f[:2]) * [0.1, -0.1] - offset))
        ]
    if site == "cabot":
        # Join Quebec Street at its west kerb. Cabot has no simulated traffic.
        (main,) = [r for r in data["roads"] if r["id"] == 610106720]
        rows = np.array(main["rows"]).reshape(-1, 9)
        pts = rows[:, :2] * [0.1, -0.1] - offset
        axis = g.LineString([(30, 29), (1, 29), (-6, 27), (-12, 22), (-15, 16), (-15.5, -16)])
        xy = np.array(axis.segmentize(2).coords)
        h = gaussian_filter1d(ground(xy), 1.4) + 0.11
        h[0] = np.interp(29, pts[:, 1], rows[:, 5] * 0.01 * SCALE + 0.19)
        section = np.stack([h - 0.04, h, h - 0.04], axis=1)
        # Match Quebec Street's longitudinal grade across the entire mouth.
        for i in range(3):
            along = np.array([31.4, 29, 26.6])
            join = np.interp(along, pts[:, 1], rows[:, 4] * 0.01 * SCALE + 0.19)
            section[i] += (join - section[i]) * (1 - i / 3)
        routes.append((xy, unit(np.gradient(xy, axis=0)[:, ::-1] * [-1, 1]) * 2.4, section))
        seal, portal = fit_portal(seal, np.array([30.0, 29.0]), np.array([0.0, 2.2]), [-1, 0])
        portals.append(portal)
    assert seal.is_valid and seal.area > 250, (site, seal.area)
    portals = g.union_all(portals)

    def prior(xy):
        return grade(routes, xy) / SCALE

    if centre is not None:
        fitted = JunctionGrade(observations(site, seal, prior), centre, portals, prior)
        fitted.report()
    else:
        fitted = prior

    def height(xy):
        y = fitted(xy) * SCALE
        # At the cut even a small longitudinal projection error on a
        # sloping road opens a crack. Use that exact cross-section.
        for portal, origin, half, levels in seams:
            on = g.distance(g.points(xy), portal) < 1e-6
            lateral = (xy[on] - origin) @ half / (half @ half)
            y[on] = np.interp(lateral, [-1, 0, 1], levels)
        return y

    return g.orient_polygons(seal), portals, routes, height, centre


def grade(routes, xy):
    # Interpolate the existing solved grade, including crossfall on hills.
    samples, weights = [], []
    for pts, widths, levels in routes:
        line = g.LineString(pts)
        station = np.r_[0, np.linalg.norm(np.diff(pts, axis=0), axis=1).cumsum()]
        s = g.line_locate_point(line, g.points(xy))

        def at(v):
            return np.stack([np.interp(s, station, c) for c in v.T], axis=1)

        delta = xy - at(pts)
        w = at(widths)
        side = ((delta * w).sum(axis=1) / (w * w).sum(axis=1)).clip(-1, 1)
        l, c, r = at(levels).T
        samples.append(c + (np.where(side < 0, l, r) - c) * abs(side))
        weights.append((0.1 + (delta * delta).sum(axis=1)) ** -2)
    return np.average(samples, axis=0, weights=weights)


class Mesh:
    """Separate pavement indices for wheel contact, plus close and flat edges."""

    def __init__(self, offset):
        self.offset = offset
        self.vertices = []
        self.asphalt = []
        self.near = []
        self.far = []
        # What throws a shadow on the road below.
        self.cast = []
        self.index = {}

    def point(self, xy, h, tone, s=0, joint=0):
        x, n = self.offset + xy
        key = (
            round(x * 1000),
            round(h * 1000),
            -round(n * 1000),
            round(tone * 1000),
            round(s * 100),
            joint,
        )
        if key not in self.index:
            self.index[key] = len(self.index)
            self.vertices.extend(key)
        return self.index[key]

    def export(self):
        cast = dict(cast=self.cast) if self.cast else {}
        return dict(vertices=self.vertices, asphalt=self.asphalt, near=self.near, far=self.far, **cast)

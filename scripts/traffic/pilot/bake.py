"""Offline street pilot. Run from repo root with the terrain Python environment.

Inputs © WCC (CC BY 4.0), © OpenStreetMap contributors (ODbL), LINZ DEM.
All geometry work is in site-local east/north, heights in drawn world metres.
"""

import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image
import shapely as g
from scipy.ndimage import map_coordinates, gaussian_filter1d
from scipy.spatial import Delaunay
from rasterio.warp import transform

from survey import SITES, download
from network import JunctionGrade, approaches, junction, observations
from bridge import fit_bridge

PUBLIC = Path("public")
OUT = PUBLIC / "street-pilot"
ORIGIN = np.array([1748000, 5428000])
SCALE = 1.15
TILES = {"easdale": "0_-1", "cabot": "-1_3", "owen": "1_2", "ludlam": "5_4"}
JUNCTIONS = {"owen": ("Owen St", "Somerset Ave"), "ludlam": ("Ludlam St", "Inglis St")}
PATH_HALF = 0.77


def read(path):
    return json.loads((PUBLIC / path).read_bytes())


def write(path, obj):
    file = OUT / path
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(obj, separators=(",", ":"), allow_nan=False))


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
    def __init__(self, origin, root=PUBLIC, overlay=None):
        self.root = root
        self.overlay = overlay
        self.offset = (origin - ORIGIN) * [1, -1] + 32768
        self.tiles = {}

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
                i for i in (7, 6, 5) if (PUBLIC / tile_path(i, *(cell // 2 ** (7 - i)))).exists()
            )
            div = 2 ** (7 - level)
            key = (level, *(cell // div))
            if key not in self.tiles:
                path = tile_path(*key)
                file = self.root / path
                if self.overlay:
                    file = self.overlay / Path(path).relative_to("terrain-baked")
                raw = np.array(Image.open(file if file.exists() else PUBLIC / path))[:259].astype(float)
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
    for key in ("fill", "joins"):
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


def triangulate(seal):
    boundary = np.array(seal.segmentize(1.45).exterior.coords[:-1])
    x, y, u, v = seal.bounds
    grid = np.mgrid[x:u:2.4, y:v:2.4].reshape(2, -1).T
    inside = grid[g.contains_xy(seal.buffer(-0.82), *grid.T)]
    p = np.vstack([boundary, inside])
    faces = Delaunay(p).simplices
    faces = faces[g.contains_xy(seal, *p[faces].mean(axis=1).T)]
    # Floating-point orientation can admit a zero-area triangle along
    # collinear boundary samples. Remove it before quantising to millimetres.
    a, b, c = p[faces].transpose(1, 0, 2)
    faces = faces[((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]) > 1e-6]
    assert abs(g.area(g.polygons(p[faces])).sum() - seal.area) < 0.001
    # Short edge constraints on these four sites are naturally Delaunay.
    # Reject a missing boundary instead of accepting even a small gap.
    edges = set(zip(faces.ravel(), np.roll(faces, -1, axis=1).ravel()))
    assert all((i, (i + 1) % len(boundary)) in edges for i in range(len(boundary)))
    return p, faces, len(boundary)


class Mesh:
    """Separate pavement indices for wheel contact, plus close and flat edges."""

    def __init__(self, offset):
        self.offset = offset
        self.vertices = []
        self.asphalt = []
        self.near = []
        self.far = []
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
        return dict(vertices=self.vertices, asphalt=self.asphalt, near=self.near, far=self.far)


def edges(site, mesh, xy, levels, seal, portals, ground, driveways, parked):
    p = g.points(xy)
    distance = g.distance(p, portals)
    length = np.linalg.norm(np.roll(xy, -1, axis=0) - xy, axis=1)
    s = np.r_[0, length.cumsum()]
    tangent = unit(np.roll(xy, -1, axis=0) - xy)
    normals = tangent[:, ::-1] * [1, -1]
    outward = unit(normals + np.roll(normals, 1, axis=0))
    outward /= (normals * outward).sum(axis=1)[:, None].clip(0.78)
    # Match the direction of the adjoining strip right up to each seam.
    mouth = g.distance(g.points((xy + np.roll(xy, -1, axis=0)) / 2), portals) < 0.01
    outward[mouth] = np.roll(normals, 1, axis=0)[mouth]
    outward[np.roll(mouth, 1)] = normals[np.roll(mouth, 1)]
    paths = g.union_all(list(survey(site, "path")))
    kerbs = g.union_all(list(survey(site, "kerb")))
    path_d = g.distance(p, paths)
    has_path = path_d < 3.05
    if site in JUNCTIONS:
        # Footpath surveys cut across the inside of wide corner returns.
        # Continue the strip where paths exist on both flanking streets.
        for a, b in zip(np.flatnonzero(has_path), np.flatnonzero(has_path)[1:]):
            if b > a + 1 and s[b] - s[a] < 28 and not mouth[a:b].any():
                has_path[a:b] = True
                path_d[a:b] = np.linspace(path_d[a], path_d[b], b - a, endpoint=False)
    is_kerb = g.distance(p, kerbs) < 1.3
    # Where OSM has no driveway line, a parked car beside the road
    # gives a useful crossing location. Limit the inference to nearby cars.
    crossings = [p for p in g.get_parts(seal.boundary.intersection(driveways)) if not p.is_empty]
    for car in parked:
        q = seal.boundary.interpolate(seal.boundary.project(car))
        if 2.7 < car.distance(q) < 8 and q.distance(portals) > 5:
            crossings.append(q)
    drop = np.ones(len(xy))
    if crossings:
        drop = ((g.distance(p, g.union_all(crossings)) - 1.05) / 1.25).clip(0, 1)
    rise = np.where(is_kerb, 0.145, 0.065) * (0.12 + 0.88 * drop) * np.minimum(distance / 2, 1)
    start = np.where(has_path, (path_d - PATH_HALF).clip(0.23, 1.95), 0.24)
    end = start + np.where(has_path, 2 * PATH_HALF, 0.43)
    # The outer verge ends below the filtered terrain. Narrow the offset
    # around concave corners before it can fold back across the footpath.
    reach = end + 0.95
    for _ in range(18):
        edge = xy + outward * reach[:, None]
        span = np.roll(edge, -1, axis=0) - edge
        a = span[:, 1] * outward[:, 0] - span[:, 0] * outward[:, 1]
        b = (
            span[:, 1] * np.roll(outward, -1, axis=0)[:, 0]
            - span[:, 0] * np.roll(outward, -1, axis=0)[:, 1]
        )
        short = (np.minimum(a, b) < 0.04) & ~mouth
        if not short.any():
            break
        tight = short | np.roll(short, 1)
        reach[tight] *= 0.92
        end = np.minimum(end, reach - 0.12)
        start = np.minimum(start, end - 0.12)
    boundary = xy + outward * reach[:, None]
    outside = ground(boundary)
    # Slight crossfall. Blend the outside edge down to the actual survey,
    # leaving a retaining face when a hillside falls away.
    top = levels + rise
    foot = top + (outside - top).clip(-0.04, 0.065)
    # Ramp the outside of the path up at steep retaining cuts. Match the
    # edited terrain rather than the original survey under the pavement.
    inner = np.maximum(top, ground(xy + outward * start[:, None]) + 0.035)
    foot = np.maximum(foot, ground(xy + outward * end[:, None]) + 0.035)
    toe = np.maximum(foot - 0.8, np.minimum(outside - 0.065, foot + 0.18))
    runs = []
    for i in range(len(xy)):
        j = (i + 1) % len(xy)
        if mouth[i]:
            continue
        pair = [i, j]
        path = has_path[i] or has_path[j]
        apron = min(drop[pair]) < 0.7

        def band(indices, d0, h0, c0, d1, h1, c1, joint=0):
            a, b = [], []
            for k, t in zip(pair, s[i : i + 2]):
                for dest, d, h, c in [(a, d0, h0, c0), (b, d1, h1, c1)]:
                    w = d[k] if isinstance(d, np.ndarray) else d
                    dest.append(mesh.point(xy[k] + outward[k] * w, h[k], c, t, joint))
            # Boundary runs CCW, so a->b points out of the road.
            indices.extend([a[0], b[0], a[1], a[1], b[0], b[1]])

        # The drain lies inside the kerb. Lower edge tones bake contact.
        band(mesh.near, -0.29, levels + 0.009, 0.088, 0, levels + 0.009, 0.033)
        band(mesh.near, 0, levels - 0.012, 0.062, 0.018, top, 0.156)
        band(mesh.near, 0.018, top, 0.236, 0.20, top, 0.183, 1)
        grass = 0.111 if not apron else 0.147
        band(mesh.near, 0.20, top, grass, start, inner, grass)
        paving = 0.172 if path or apron else 0.117
        band(mesh.near, start, inner, paving, end, foot, paving, 2 if path else 0)
        outer = 0.145 if apron else 0.108
        band(mesh.near, end, foot, outer, reach, toe, outer)
        band(mesh.far, 0, levels, 0.148, end, foot, 0.149 if path else 0.113)
        band(mesh.far, end, foot, 0.107, reach, toe, 0.101)
        for indices in (mesh.near, mesh.far):
            band(indices, reach, toe, 0.095, reach, np.minimum(toe, outside) - 0.45, 0.058)
        runs.append(g.LineString([xy[i], xy[j]]))
    return g.union_all(runs), len(crossings)


def terrain(site, ground, seal, portals, height):
    modified = []
    # In the pilot area these fine tiles only serve cameras well inside the
    # 2 km street range. Leave the coarse, terrain-only representation intact.
    for level in (6, 7):
        step = 256 // 2**level
        size = step * 256
        x, z = ground.offset
        for a in range((x - 160) // size, (x + 160) // size + 1):
            for b in range((z - 160) // size, (z + 160) // size + 1):
                east = (np.arange(259) - 1) * step + a * size - x
                north = z - ((np.arange(259) - 1) * step + b * size)
                ix, iy = np.meshgrid(np.where(abs(east) < 160)[0], np.where(abs(north) < 160)[0])
                xy = np.c_[east[ix.ravel()], north[iy.ravel()]]
                p = g.points(xy)
                d = g.distance(p, seal)
                fade = g.distance(p, portals)
                keep = (d < 4.4) & (fade > 1.0)
                if not keep.any():
                    continue
                path = tile_path(level, a, b)
                rgb = np.array(Image.open(PUBLIC / path))
                i, j = ix.ravel()[keep], iy.ravel()[keep]
                h = ((rgb[j, i, 0].astype(float) * 256 + rgb[j, i, 1]) / 32 - 1000) * SCALE
                f = np.minimum((fade[keep] - 1) / 3, 1)
                # Keep adjoining streets' painting past the end of the cut.
                v = rgb[j + 259, i, 0].astype(float)
                rgb[j + 259, i] = np.round(v + f * (255 - v)).astype(np.uint8)[:, None]
                cap = height(xy[keep]) - 0.16
                # Allow a shallow fill along the berm. Never lift the
                # downhill properties on steep streets to the deck.
                outside = (d[keep] / 2.8).clip(0, 1)
                target = cap + 0.25 * outside
                if site == "easdale":
                    # The uphill cut is steep enough that the cubic terrain
                    # filter reaches over the footpath from beyond the berm.
                    target -= 0.68 * outside * ((h - cap) / 1.1).clip(0, 1)
                delta = np.clip(target - h, None, 0.55 * outside)
                new = h + delta * f * ((4.2 - d[keep]) / 1.55).clip(0, 1)
                q = np.round((new / SCALE + 1000) * 32).astype(int)
                rgb[j, i, 0] = q // 256
                rgb[j, i, 1] = q % 256
                (OUT / path).parent.mkdir(parents=True, exist_ok=True)
                Image.fromarray(rgb).save(OUT / path, lossless=True)
                modified.append(path)
    return modified


def clear_trees(manifest, offset, mask):
    count = 0
    size = manifest["rootSize"] / 2 ** manifest["level"]
    for x, z, _, *rest in manifest["tiles"]:
        corner = np.array([x, z]) * size - manifest["rootSize"] / 2
        if np.max(abs(corner + size / 2 - offset * [1, -1])) > size / 2 + 165:
            continue
        bands = [PUBLIC / f"trees/{i}/{x}/{z}.bin" for i in range(len(manifest["bands"]))]
        data = np.concatenate([np.fromfile(p, "<u2").reshape(-1, 4) for p in bands if p.exists()])
        xy = (corner + data[:, :2] * (size / 65535)) * [1, -1] - offset
        idx = np.flatnonzero(g.contains_xy(mask, *xy.T))
        if idx.size:
            key = f"{x}/{z}"
            old = manifest["roadExclusions"].get(key, [])
            new = sorted(set(old).union(idx.tolist()))
            count += len(new) - len(old)
            manifest["roadExclusions"][key] = new
    return count


def relocate(lamps, offset, edges, seal, height):
    moved = 0
    for i in range(0, len(lamps), 12):
        x, z = struct.unpack_from("<ii", lamps, i)
        pos = np.array([x, -z]) * 0.1 - offset
        if np.max(abs(pos)) > 155:
            continue
        p = g.Point(pos)
        if edges.distance(p) > 1.8:
            continue
        edge = min(edges.geoms, key=lambda edge: edge.distance(p))
        vec = unit(np.diff(np.array(edge.coords), axis=0)[0])[::-1] * [1, -1]
        near = np.array(edge.interpolate(edge.project(p)).coords[0])
        new = near + vec * 0.42
        if seal.contains(g.Point(new)):
            continue
        h = height(near[None, :])[0] + 0.13
        yaw = round(np.arctan2(vec[1], -vec[0]) * 128 / np.pi) % 256
        u, v = np.round((new + offset) * [10, -10]).astype(int)
        struct.pack_into("<iihB", lamps, i, u, v, round(h * 10 / SCALE), yaw)
        moved += 1
    return moved


def align_signs(data, offset, seal, height):
    # Only relocate a sign if the new surface actually covers its post.
    for control in data["controls"]:
        x, z, _, angle, width, *_ = control
        pos = np.array([x, z]) * [0.1, -0.1] - offset
        axis = np.array([np.cos(angle / 1e4), np.sin(angle / 1e4)])
        if not seal.contains(g.Point(pos + axis * (width / 2 + 0.46))):
            continue
        # Back out of the curved returns until the line spans just this arm.
        for back in np.arange(1.6, 16, 0.5):
            centre = pos + axis[::-1] * [-1, 1] * back
            span = g.LineString([centre - axis * 14, centre + axis * 14]).intersection(seal)
            if span.geom_type == "LineString" and 6 < span.length < 12:
                break
        else:
            raise ValueError(("No control cross-section", control))
        w = span.length / 2
        stop = np.array(span.coords[-1]) - axis * w / 2
        e, n = np.round((stop + offset) * [10, -10]).astype(int)
        control[:3] = [int(e), int(n), round((height(stop[None, :])[0] - 0.19) * 100 / SCALE)]
        control[4] = round(w, 2)


def main():
    changes = []
    trees = read("trees/manifest.json")
    lamps = bytearray((PUBLIC / "roads/lamps.bin").read_bytes())
    cars = np.fromfile(PUBLIC / "roads/parking.bin", dtype="V13")
    positions = cars.view(np.dtype([("x", "<i4"), ("z", "<i4"), ("tail", "V5")]))
    parking = np.c_[positions["x"], positions["z"]] * [0.1, -0.1]
    keep = np.ones(len(cars), dtype=bool)
    drive_index = g.STRtree(list(drives()))
    for site, tile in TILES.items():
        path = f"roads/streets/{tile}.json"
        data = read(path)
        offset = SITES[site] - ORIGIN
        ground = Ground(SITES[site])
        seal, portals, routes, height, junction_xy = footprint(site, data, offset, ground)
        xy, faces, n = triangulate(seal)
        levels = height(xy)
        mesh = Mesh(offset)
        align_signs(data, offset, seal, height)
        changes.extend(terrain(site, ground, seal, portals, height))
        ground = Ground(SITES[site], OUT)
        # Distance to the route gives subtle wheel tracks in the material.
        pts = routes[0][0]
        line = g.LineString(pts)
        station = g.line_locate_point(line, g.points(xy))
        centre = g.get_coordinates(g.line_interpolate_point(line, station))
        tangent = unit(
            g.get_coordinates(g.line_interpolate_point(line, np.minimum(line.length, station + 0.3)))
            - g.get_coordinates(g.line_interpolate_point(line, np.maximum(0, station - 0.3)))
        )
        side = ((xy - centre) * tangent[:, ::-1] * [1, -1]).sum(axis=1)
        wear = np.minimum(1, (line.length - station) / 12)
        if junction_xy is not None:
            wear *= ((np.linalg.norm(xy - junction_xy, axis=1) - 8) / 9).clip(0, 1)
        if site == "cabot":
            wear *= 0.35
        for pt, h, r, w in zip(xy, levels, side, wear):
            mesh.point(pt, h, 0.062, r, -round(float(w), 2))
        mesh.asphalt = faces.ravel().tolist()
        drive_ids = drive_index.query(g.Point(SITES[site]).buffer(170))
        lines = g.transform(g.union_all(drive_index.geometries[drive_ids]), lambda a: a - SITES[site])
        local = parking - offset
        parked = g.points(local[(abs(local) < 155).all(axis=1)])
        edges_2d, crossings = edges(
            site, mesh, xy[:n], levels[:n], seal, portals, ground, lines, parked
        )
        tree_count = clear_trees(trees, offset, seal.buffer(1.1))
        moved = relocate(lamps, offset, edges_2d, seal, height)
        blocked = g.contains_xy(seal.buffer(4.65), *local.T)
        keep &= ~blocked
        if site == "easdale":
            fit_bridge(site, "Bolton St", data, mesh, SCALE, ground)
        data["pilot"] = mesh.export()
        vertices = np.array(mesh.vertices).reshape(-1, 6)
        for indices in (mesh.asphalt, mesh.near, mesh.far):
            tris = vertices[np.array(indices).reshape(-1, 3), :3]
            normal = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
            assert (normal[:, 1] >= 0).all() and (normal != 0).any(axis=1).all(), (
                site,
                normal[:, 1].min(),
            )
        # Probe at vertices, edge midpoints and face centres after the
        # millimetre quantisation and terrain WebP round trip.
        detail = vertices[np.array(mesh.near).reshape(-1, 3)]
        paths = detail[(detail[:, :, 5] == 2).all(axis=1)]
        asphalt = vertices[np.array(mesh.asphalt).reshape(-1, 3)]
        tris = np.concatenate([asphalt, paths])[:, :, :3] / 1000
        mid = (tris + np.roll(tris, 1, axis=1)) / 2
        samples = np.concatenate([tris.reshape(-1, 3), mid.reshape(-1, 3), tris.mean(axis=1)])
        terrain_y = ground(samples[:, [0, 2]] * [1, -1] - offset)
        clearance = samples[:, 1] - terrain_y
        assert clearance.min() > 0, (site, clearance.min())
        print(len(clearance), "ground probes, minimum clearance", round(clearance.min(), 3))
        write(path, data)
        changes.append(path)
        print(
            site,
            "seal m²",
            round(seal.area),
            "triangles (surface, detail, flat)",
            len(faces),
            len(mesh.near) // 3,
            len(mesh.far) // 3,
            "trees",
            tree_count,
            "lamps",
            moved,
            "parking exclusions",
            blocked.sum(),
            "crossings",
            crossings,
        )
    write("trees/manifest.json", trees)
    (OUT / "roads/lamps.bin").write_bytes(lamps)
    cars[keep].tofile(OUT / "roads/parking.bin")
    changes.extend(["trees/manifest.json", "roads/lamps.bin", "roads/parking.bin"])
    write("files.json", sorted(set(changes)))


if __name__ == "__main__":
    main()

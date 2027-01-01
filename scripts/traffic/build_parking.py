"""Plausible off-street parking from OpenStreetMap (ODbL) and LINZ (CC BY 4.0).

Bake positions and ground slopes once. The fleet picks the passenger model
and colour from the position, so even a full car park costs 13 bytes per car.
"""
import importlib.util
import json
import math
import random
import struct
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely as geom
from PIL import Image
from rasterio.warp import transform
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache"
PUBLIC = ROOT / "public"
spec = importlib.util.spec_from_file_location("terrain", ROOT / "scripts/terrain/build_tiles.py")
terrain = importlib.util.module_from_spec(spec)
spec.loader.exec_module(terrain)
E, N = terrain.ORIGIN


def ways(path):
    elements = json.loads((CACHE / path).read_bytes())["elements"]
    points = [p for way in elements for p in way["geometry"]]
    e, n = transform("EPSG:4326", "EPSG:2193", [p["lon"] for p in points], [p["lat"] for p in points])
    world = np.column_stack((np.array(e) - E, N - np.array(n)))
    i = 0
    for way in elements:
        end = i + len(way["geometry"])
        if end > i + 1:
            yield way, geom.LineString(world[i:end])
        i = end


def car_parks():
    path = CACHE / "traffic/parking_areas.json"
    if not path.exists():
        path.write_bytes(subprocess.check_output([
            "ogr2ogr", "-f", "GeoJSON", "/vsistdout/", str(CACHE / "traffic/new-zealand.osm.pbf"),
            "multipolygons", "-spat", "174.5", "-41.6", "175.45", "-40.85",
            "-where", "amenity='parking'", "-select", "osm_id,amenity,other_tags", "-t_srs", "EPSG:2193",
        ]))
    areas = []
    for feature in json.loads(path.read_bytes())["features"]:
        tags = feature["properties"].get("other_tags") or ""
        if '"parking"=>' in tags and '"parking"=>"surface"' not in tags:
            continue
        area = geom.from_geojson(json.dumps(feature["geometry"]))
        areas.append(geom.transform(area, lambda xy: (xy - [E, N]) * [1, -1]))
    return geom.STRtree(areas)


def posts_and_trunks():
    lamps = np.fromfile(PUBLIC / "roads/lamps.bin", dtype="<i4").reshape(-1, 3)
    points = [lamps[:, :2] / 10]
    root = PUBLIC / "trees"
    manifest = json.loads((root / "manifest.json").read_bytes())
    size = manifest["rootSize"] / 2 ** manifest["level"]
    for tx, tz, count, *_ in manifest["tiles"]:
        origin = np.array([tx, tz]) * size - manifest["rootSize"] / 2
        start = 0
        for i, fraction in enumerate(manifest["bands"]):
            end = math.ceil(count * fraction)
            if end > start:
                data = np.fromfile(root / f"{i}/{tx}/{tz}.bin", dtype="<u2").reshape(-1, 4)
                points.append(origin + data[:, :2] * (size / 65535))
            start = end
    return cKDTree(np.concatenate(points))


def street_widths():
    root = PUBLIC / "roads/streets"
    widths = defaultdict(float)
    for tx, tz, *_ in json.loads((root / "manifest.json").read_bytes())["tiles"]:
        for road in json.loads((root / f"{tx}_{tz}.json").read_bytes())["roads"]:
            rows = np.array(road["rows"]).reshape(-1, 9)
            widths[road["id"]] = max(widths[road["id"]], np.hypot(rows[:, 2], rows[:, 3]).max() / 10)
    return widths


def candidates(obstacles):
    widths = street_widths()
    drives, aisles, streets = [], [], []
    for way, line in ways("terrain/osm_roads.json"):
        tags = way["tags"]
        if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes":
            continue
        service = tags.get("service")
        if service == "driveway":
            drives.append(line)
            continue
        if service == "parking_aisle":
            aisles.append(line)
            half = 2.5
        else:
            half = max(terrain.road_width(tags) / 2, widths[way["id"]])
            if tags["highway"] in ("residential", "living_street") and not tags.get("bridge"):
                streets.append((line, max(3.5, half)))
        obstacles.append(line.buffer(half + 0.2, quad_segs=3))

    rng = random.Random(7823)
    roads = geom.STRtree([line for line, _ in streets])
    for line in drives:
        # Leave both the street end and any garage clear.
        if line.length >= 10 and rng.random() < 0.68:
            d = min(line.length - 3, rng.uniform(9, 14))
            # OSM ways can start at either end of a driveway.
            if roads.query(line.interpolate(line.length), predicate="dwithin", distance=4).size:
                d = line.length - d
            yield "driveway", line, d, 0

    for line in aisles:
        # Fill both sides, only inside a mapped surface car park.
        occupancy = rng.uniform(0.32, 0.79)
        for d in np.arange(4, line.length - 4, 2.75):
            for side in (-1, 1):
                if rng.random() < occupancy:
                    yield "aisle", line, d, side * 5.65

    # Where driveways aren't mapped, try gaps along residential streets.
    # A house must stand directly behind the proposed space.
    mapped = geom.STRtree(drives)
    for line, half in streets:
        for d in np.arange(rng.uniform(4, 10), line.length - 4, 10):
            if mapped.query(line.interpolate(d), predicate="dwithin", distance=5).size:
                continue
            for side in (-1, 1):
                if rng.random() < 0.78:
                    yield "frontage", line, d, side * (half + rng.uniform(4.3, 5.6))


def boats():
    """The ones kept ashore in car parks: m east and south, as far as their trailers go."""
    yards = json.loads((ROOT / "scripts/cities/wellington/hardstand.json").read_bytes())
    for yard in yards:
        for _, e0, n0, e1, n1, _ in yard["boats"]:
            yield geom.LineString([(e0 + 1000, -n0), (e1 + 1000, -n1)]).buffer(1.3)


def place():
    obstacles = [line for _, line in ways("details/osm_barriers.json")]
    # The painted Te Papa bays have their own layout in waitangi/parking.ts.
    obstacles.append(geom.box(1200, 430, 1600, 720))
    # As have Freyberg Beach's, in cities/wellington/waterfront/freyberg.ts.
    obstacles.append(geom.box(1800, 508, 1908, 608))
    obstacles += boats()
    homes = []
    for _, height, ring in json.loads((CACHE / "buildings/footprints.json").read_bytes())["buildings"]:
        building = geom.Polygon((np.reshape(ring, (-1, 2)) - [E, N]) * [1, -1])
        obstacles.append(building)
        if height <= 11 and 50 <= building.area <= 310:
            homes.append(building.centroid)
    houses = geom.STRtree(homes)
    parks = car_parks()
    posts = posts_and_trunks()
    sites = list(candidates(obstacles))
    fixed = geom.STRtree(obstacles)
    occupied = defaultdict(list)
    rng = random.Random(2819)
    for kind, line, d, offset in sites:
        p = line.interpolate(d)
        a, b = line.interpolate(d - 2.5), line.interpolate(d + 2.5)
        if a.distance(b) < 4.95:
            continue
        yaw = math.atan2(b.x - a.x, b.y - a.y)
        x = round(10 * (p.x + offset * math.cos(yaw)))
        z = round(10 * (p.y - offset * math.sin(yaw)))
        if kind == "frontage":
            direction = math.copysign(1, offset)
            behind = geom.Point(x / 10 + direction * 9 * math.cos(yaw),
                                z / 10 - direction * 9 * math.sin(yaw))
            if not houses.query(behind, predicate="dwithin", distance=7).size:
                continue
        if offset:
            yaw += math.pi / 2
        heading = (round(yaw * 256 / math.tau) + rng.randrange(2) * 128) % 256
        angle = heading * math.tau / 256
        centre = np.array([x, z]) / 10
        forward = np.array([math.sin(angle), math.cos(angle)])
        # Test the quantised pose with room for the longest passenger van.
        ends = centre + np.array([[-2.8], [2.8]]) * forward
        bay = geom.LineString(ends).buffer(1.2, cap_style="flat")
        if kind == "aisle" and not parks.query(bay, predicate="within").size:
            continue
        if fixed.query(bay, predicate="intersects").size:
            continue
        if kind == "frontage":
            # The path from the kerb to the space must be clear as well.
            access = geom.LineString([p, centre]).buffer(1.15, cap_style="flat")
            if fixed.query(access, predicate="intersects").size > 1:  # own road
                continue
        samples = centre + np.array([[-2], [0], [2]]) * forward
        if posts.query(samples, distance_upper_bound=1.65)[0].min() < 1.65:
            continue
        i, j = x // 70, z // 70
        if any(bay.intersects(other) for other in occupied[i, j]):
            continue
        for u in range(i - 1, i + 2):
            for v in range(j - 1, j + 2):
                occupied[u, v].append(bay)
        yield kind, x, z, heading


def ground(x, z):
    """The same cubic B-spline as terrain/sampleHeight.ts, in survey metres."""
    root = ROOT / ".cache/traffic/wellington/base/terrain-baked"
    manifest = json.loads((root / "manifest.json").read_bytes())
    enc = manifest["encoding"]
    heights = np.full(x.shape, np.nan)
    for level in reversed(manifest["levels"]):
        size = manifest["tileCells"] * level["resolution"]
        tx, tz = [(coord + manifest["rootSize"] / 2) / size for coord in (x, z)]
        cells = defaultdict(list)
        for i in np.flatnonzero(np.isnan(heights)):
            cells[math.floor(tx[i]), math.floor(tz[i])].append(i)
        for (a, b), ids in cells.items():
            path = root / f"{level['level']}/{a}/{b}.webp"
            if not path.exists():
                continue
            tile = np.asarray(Image.open(path))
            rgb = tile[:tile.shape[1]]
            dem = (rgb[:, :, 0].astype(float) * 256 + rgb[:, :, 1]) / enc["scale"] - enc["offset"]
            uv = np.array([tz[ids] - b, tx[ids] - a]) * manifest["tileCells"] + manifest["apron"]
            heights[ids] = map_coordinates(dem, uv, order=3, prefilter=False, mode="nearest")
        if not cells:
            break
    return heights


def main():
    sites = sorted(place(), key=lambda r: (r[1] // 1280, r[2] // 1280))
    x, z, heading = np.array([row[1:] for row in sites]).T
    angle = heading * (math.tau / 256)
    # Fit a plane to the four tyres. Skip twisted ground, steep slopes and water.
    f = np.array([1.4, 1.4, -1.4, -1.4, 0])[:, None]
    r = np.array([0.8, -0.8, 0.8, -0.8, 0])[:, None]
    east = x / 10 + f * np.sin(angle) + r * np.cos(angle)
    south = z / 10 + f * np.cos(angle) - r * np.sin(angle)
    h = ground(east.ravel(), south.ravel()).reshape(east.shape)
    y = h[:4].mean(axis=0)
    grade = (h * f).sum(axis=0) / (4 * 1.4 ** 2)
    bank = (h * r).sum(axis=0) / (4 * 0.8 ** 2)
    error = np.abs(h - y - f * grade - r * bank).max(axis=0)
    keep = (y > 0.45) & (np.abs(grade) < 0.16) & (np.abs(bank) < 0.11) & (error < 0.045)
    counts = Counter()
    output = bytearray()
    for i in np.flatnonzero(keep):
        kind, u, v, yaw = sites[i]
        counts[kind] += 1
        # Decimetres east/south, ground in 1/64 m, turns/256 and slopes/512.
        output.extend(struct.pack("<iiHBbb", u, v, round(y[i] * 64), yaw,
                                  round(grade[i] * 512), round(bank[i] * 512)))
    if not all(counts[k] for k in ("driveway", "aisle", "frontage")):
        raise RuntimeError(f"Missing parking data: {counts}")
    (PUBLIC / "roads/parking.bin").write_bytes(output)
    print(f"{sum(counts.values())} cars ({dict(counts)}), {len(output)} bytes")


if __name__ == "__main__":
    main()

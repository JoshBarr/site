"""Street lamps throughout the scene, from OSM points and baked road edges.

Use the Geofabrik New Zealand extract used by controls.mjs, with ogr2ogr.
Once cached, regenerating the lamp positions only needs the street tiles,
building footprints, terrain mosaics and the terrain build's road tags.
"""
import importlib.util
import json
import math
import re
import struct
import subprocess
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache"
STREETS = ROOT / "public/roads/streets"
spec = importlib.util.spec_from_file_location("trees", ROOT / "scripts/trees/build_trees.py")
trees = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trees)
E, N = trees.terrain.ORIGIN
# Inferred lamps sit just beyond the kerb at roughly 38 m intervals.
SPACING_DM = 380
SETBACK = 0.85
# The lit columns either side of the Petone Settlers Museum are part of its model.
MODELLED = {str(8614539001 + i) for i in range(6)}
STREET_TYPES = {"residential", "living_street", "primary", "secondary", "tertiary", "unclassified"}


def mapped():
    path = CACHE / "traffic/street_lamps.json"
    if not path.exists():
        data = subprocess.check_output([
            "ogr2ogr", "-f", "GeoJSON", "/vsistdout/", str(CACHE / "traffic/new-zealand.osm.pbf"),
            "points", "-spat", "174.4", "-41.7", "175.5", "-40.8", "-where", "highway='street_lamp'",
            "-select", "osm_id,highway,other_tags", "-t_srs", "EPSG:2193",
        ])
        path.write_bytes(data)
    for feature in json.loads(path.read_bytes())["features"]:
        e, n = feature["geometry"]["coordinates"]
        if feature["properties"]["osm_id"] in MODELLED:
            continue
        if max(abs(e - E), abs(n - N)) < trees.terrain.ROOT_SIZE / 2:
            tags = dict(re.findall(r'"([^"]+)"=>"([^"]+)"', feature["properties"].get("other_tags") or ""))
            yield e - E, N - n, tags


def streets():
    tags = {f["id"]: f["tags"] for f in json.loads((CACHE / "terrain/osm_roads.json").read_bytes())["elements"]}
    for tx, ty, *_ in json.loads((STREETS / "manifest.json").read_bytes())["tiles"]:
        for road in json.loads((STREETS / f"{tx}_{ty}.json").read_bytes())["roads"]:
            rows = np.array(road["rows"]).reshape(-1, 9)
            yield rows, road, tags.get(road.get("id"), {})


def main():
    lamps = []
    occupied = defaultdict(list)

    def add(x, z, direction, height, straight, estimate):
        i, j = math.floor(x / 22), math.floor(z / 22)
        for a in range(i - 1, i + 2):
            for b in range(j - 1, j + 2):
                for u, v, inferred in occupied.get((a, b), ()):
                    spacing = (21 if inferred else 22) if estimate else 0.5
                    if math.hypot(x - u, z - v) < spacing:
                        return
        occupied[i, j].append((x, z, estimate))
        lamps.append((x, z, direction, height, straight, estimate))

    pieces = list(streets())
    rows = np.concatenate([r for r, _, _ in pieces])
    centres = rows[:, :2] / 10
    widths = np.hypot(rows[:, 2], rows[:, 3]) / 10
    roads = cKDTree(centres)
    for x, z, tags in mapped():
        dist, i = roads.query([x, z])
        dx, dz = centres[i] - [x, z]
        mount = tags.get("lamp_mount")
        straight = mount == "straight_mast" or (not mount and dist > 12)
        facing = math.atan2(dz, dx)
        if tags.get("direction", "").isdigit():
            facing = math.radians(int(tags["direction"]) - 90)
        add(x, z, facing, 5 if straight else 10 if widths[i] > 5 else 8, straight, False)
    if not lamps:
        raise RuntimeError("No OSM street lamps in scene")
    points = cKDTree([row[:2] for row in lamps])

    # Infer only in gaps on built-up streets. Keep the same verge along
    # a way, even at tile boundaries. No lights on unlit roads or ramps.
    footprints = json.loads((CACHE / "buildings/footprints.json").read_bytes())["buildings"]
    buildings = shapely.STRtree([shapely.Polygon(np.array(r).reshape(-1, 2)) for _, _, r in footprints])
    for section, road, tags in pieces:
        if tags.get("highway") not in STREET_TYPES:
            continue
        if tags.get("lit") == "no" or tags.get("tunnel") or road.get("deck") or road.get("bridge") or road.get("ramp"):
            continue
        for a, b in zip(section, section[1:]):
            # Spacing in decimetres along the original way.
            if not a[8] or not b[8] or b[7] <= a[7]:
                continue
            first = a[7] + (SPACING_DM // 2 - a[7]) % SPACING_DM
            for at in range(first, b[7], SPACING_DM):
                t = (at - a[7]) / (b[7] - a[7])
                row = (a + (b - a) * t) / 10
                x, z, dx, dz = row[:4]
                half = math.hypot(dx, dz)
                if half < 2 or points.query([x, z])[0] < 34:
                    continue
                for side in (1, -1):
                    offset = side * (1 + SETBACK / half)
                    u, v = x + dx * offset, z + dz * offset
                    point = shapely.Point(E + u, N - v)
                    if not buildings.query(point, predicate="dwithin", distance=38).size:
                        continue
                    if buildings.query(point, predicate="dwithin", distance=1.2).size:
                        continue
                    distance, nearby = roads.query([u, v], k=8)
                    if np.any(distance < widths[nearby] + 0.25):
                        continue
                    add(u, v, math.atan2(z - v, x - u), 10 if half > 5 else 8, False, True)
                    break

    x, z = np.array([row[:2] for row in lamps]).T
    levels = trees.terrain_ground(E + x, N - z)
    output = bytearray()
    counts = [0, 0]
    for (x, z, angle, height, straight, inferred), h in zip(lamps, levels):
        if not np.isfinite(h) or h < 0.3:
            continue
        # World x, z and unscaled ground in decimetres, yaw in turns/256,
        # height in metres, straight post in bit 6 and inferred in bit 7.
        yaw = round(angle / math.tau * 256) % 256
        flags = height | (straight << 6) | (inferred << 7)
        output.extend(struct.pack("<iihBB", round(x * 10), round(z * 10), round(h * 10), yaw, flags))
        counts[inferred] += 1
    if not counts[0]:
        raise RuntimeError("No OSM street lamps")
    (ROOT / "public/roads/lamps.bin").write_bytes(output)
    print(f"{counts[0]} mapped and {counts[1]} inferred lamps")


if __name__ == "__main__":
    main()

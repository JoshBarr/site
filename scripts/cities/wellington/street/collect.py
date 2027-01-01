"""The central city's stairs, street furniture and car park bays, off
OpenStreetMap (ODbL).

Run with .venv-terrain/bin/python -I scripts/cities/wellington/street/collect.py,
then npx jiti scripts/cities/wellington/street/settle.ts to stand them on what's
drawn. Writes mapped.json, in metres east and north of the waterfront's origin.
"""

import json
import math
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import shapely as g
from rasterio.warp import transform
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
CACHE = ROOT / ".cache/street"
ORIGIN = np.array([1749000, 5428000])
# The same land as scripts/terrain/build_yards.py.
WEST, SOUTH, EAST, NORTH = -956, -1152, 868, 1216
BOX = "-41.3010,174.7660,-41.2735,174.7905"

THINGS = {
    ("amenity", "bench"): "bench",
    ("amenity", "waste_basket"): "bin",
    ("amenity", "bicycle_parking"): "racks",
    ("amenity", "post_box"): "post",
    ("amenity", "telephone"): "phone",
    ("amenity", "drinking_water"): "fountain",
    ("leisure", "picnic_table"): "table",
    ("man_made", "flagpole"): "flagpole",
    ("man_made", "street_cabinet"): "cabinet",
    ("advertising", "column"): "column",
    ("barrier", "bollard"): "bollard",
}
# The bays' own grid, as scripts/traffic/build_parking.py parks cars in it, m.
PITCH, FROM, OUT, LONG, CLEAR = 2.75, 4, 5.65, 4.9, 1.2


def fetch(name, body):
    path = CACHE / (name + ".json")
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        query = f"[out:json][timeout:80][bbox:{BOX}];({body});out tags geom;"
        request = urllib.request.Request(
            "https://overpass-api.de/api/interpreter",
            data=urllib.parse.urlencode({"data": query}).encode(),
            headers={"User-Agent": "city-model-script/1.0"},
        )
        with urllib.request.urlopen(request, timeout=90) as response:
            path.write_bytes(response.read())
    return json.loads(path.read_text())["elements"]


def local(points):
    lon, lat = [p["lon"] for p in points], [p["lat"] for p in points]
    return np.column_stack(transform("EPSG:4326", "EPSG:2193", lon, lat)) - ORIGIN


def number(text, otherwise):
    found = re.match(r"\s*(\d+(\.\d+)?)", text or "")
    return float(found[1]) if found else otherwise


def outdoors(tags):
    return (
        tags.get("indoor") != "yes"
        and tags.get("location") not in ("indoor", "underground")
        and tags.get("tunnel") not in ("yes", "building_passage")
        and not (tags.get("level") or "0").startswith("-")
    )


def things():
    found = fetch("things", "".join(f'nwr["{k}"="{v}"];' for k, v in THINGS))
    nodes = [e for e in found if outdoors(e["tags"])]
    where = local([e if "lat" in e else e["bounds"] and {
        "lat": (e["bounds"]["minlat"] + e["bounds"]["maxlat"]) / 2,
        "lon": (e["bounds"]["minlon"] + e["bounds"]["maxlon"]) / 2,
    } for e in nodes])
    for item, (x, y) in zip(nodes, where):
        tags = item["tags"]
        kind = next(own for (k, v), own in THINGS.items() if tags.get(k) == v)
        facing = tags.get("direction", "")
        own = {"kind": kind, "at": [round(x, 2), round(y, 2)]}
        if re.fullmatch(r"\d+(\.\d+)?", facing):
            own["facing"] = round(float(facing))
        if kind == "racks":
            own["size"] = max(1, min(8, math.ceil(number(tags.get("capacity"), 4) / 2)))
        if kind == "flagpole":
            own["size"] = number(tags.get("height"), 8)
        if kind == "bench" and tags.get("backrest") == "no":
            own["plain"] = True
        yield own


def flights():
    """Outdoor stairs: their line, going up if it's known."""
    found = fetch("steps", 'way["highway"="steps"];')
    for item in found:
        tags = item["tags"]
        if not outdoors(tags) or tags.get("conveying") or tags.get("bridge") == "yes":
            continue
        if tags.get("covered") == "yes" or number(tags.get("layer"), 0) != 0:
            continue
        line = local(item["geometry"])
        rails = {tags.get(k) for k in ("handrail", "handrail:left", "handrail:right", "handrail:both")}
        yield {
            "id": item["id"],
            "path": line.round(2).tolist(),
            "wide": number(tags.get("width"), 0),
            "steps": int(number(tags.get("step_count"), 0)),
            "rails": "yes" in rails or None,
        }


def bays():
    """The lines between the bays either side of each aisle."""
    parks = [
        g.Polygon(local(e["geometry"])).buffer(0)
        for e in fetch("parking", 'way["amenity"="parking"];')
        if e["tags"].get("parking", "surface") == "surface" and len(e["geometry"]) > 3
    ]
    parks = g.STRtree(parks)
    footprints = json.loads((ROOT / ".cache/buildings/footprints.json").read_bytes())
    rings = [np.reshape(ring, (-1, 2)) - ORIGIN for _, _, ring in footprints["buildings"]]
    box = g.box(WEST, SOUTH, EAST, NORTH)
    buildings = g.STRtree([p for p in map(g.Polygon, rings) if p.intersects(box)])
    lanes = [g.LineString(local(e["geometry"])) for e in fetch("aisles", 'way["service"="parking_aisle"];')]
    lanes = [line for line in lanes if line.length > 2 * FROM]
    drives = g.STRtree([line.buffer(2.3, cap_style="flat") for line in lanes])
    cars = cKDTree(np.concatenate([parked(path) for path in ("", "wellington/")]))
    found = []
    for lane, line in enumerate(lanes):
        # build_parking.py measures along each from the same end.
        for side in (-1, 1):
            for i, d in enumerate(np.arange(FROM, line.length - FROM, PITCH)):
                a, b = (np.array(line.interpolate(d + s).coords[0]) for s in (-2.5, 2.5))
                long = np.hypot(*(b - a))
                if long < 4.95:
                    continue
                ahead = (b - a) / long
                out = np.array([-ahead[1], ahead[0]]) * side
                middle = (a + b) / 2 + out * OUT
                bay = g.LineString([middle - out * 2.6, middle + out * 2.6]).buffer(CLEAR, cap_style="flat")
                if not parks.query(bay, predicate="within").size:
                    continue
                if buildings.query(bay, predicate="intersects").size:
                    continue
                if drives.query(bay, predicate="intersects").size:
                    continue
                found.append((cars.query(middle)[0] > 0.6, lane, side, i, middle, ahead, out, bay))

    # Two aisles can claim the same ground. Where the scene has a car parked
    # its bay's the one that's kept, and then whichever aisle was first.
    found.sort(key=lambda own: own[:4])
    shapes = g.STRtree([own[-1] for own in found])
    kept, edges = set(), {}
    for k, (_, lane, side, i, middle, ahead, out, bay) in enumerate(found):
        rivals = shapes.query(bay.buffer(-0.15), predicate="intersects")
        if kept.intersection(rivals.tolist()):
            continue
        kept.add(k)
        for edge, step in ((i, -1), (i + 1, 1)):
            foot = middle + ahead * step * PITCH / 2
            edges[lane, side, edge] = [*(foot - out * LONG / 2), *(foot + out * LONG / 2)]
    return [np.round(own, 2).tolist() for own in edges.values()]


def trees():
    """Trees by their trunks, as tall and wide as the lidar has them."""
    sys.path.insert(0, str(ROOT / "scripts/terrain"))
    from build_yards import CELL, canopy, cached

    tall = cached("canopy", canopy)
    y, x = np.mgrid[-10:11, -10:11] * CELL
    off = np.hypot(x, y)
    found = fetch("trees", 'node["natural"="tree"];')
    for item, (e, n) in zip(found, local(found)):
        row, col = int((NORTH - n) / CELL), int((e - WEST) / CELL)
        if not (10 <= row < tall.shape[0] - 10 and 10 <= col < tall.shape[1] - 10):
            continue
        around = tall[row - 10 : row + 11, col - 10 : col + 11]
        high = float(around[off < 1.3].max())
        wide = 0
        for r in np.arange(0.75, 5.1, 0.25):
            ring = (off <= r) & (off > r - 0.75)
            if (around[ring] > max(1.5, high * 0.3)).mean() < 0.55:
                break
            wide = float(r)
        needles = item["tags"].get("leaf_type") == "needleleaved"
        yield [round(e, 2), round(n, 2), round(high, 1), round(wide, 2), int(needles)]


def parked(folder):
    """Where the scene's cars are parked."""
    file = ROOT / "public/roads" / folder / "parking.bin"
    records = np.fromfile(file, "i4,i4,u2,u1,i1,i1")
    return np.c_[records["f0"] / 10 - 1000, -records["f1"] / 10]


def main():
    inside = lambda p: WEST < p[0] < EAST and SOUTH < p[1] < NORTH
    out = {
        "things": [own for own in things() if inside(own["at"])],
        "flights": [own for own in flights() if inside(own["path"][0])],
        "bays": [own for own in bays() if inside(own)],
        "trees": [own for own in trees() if inside(own)],
    }
    output = HERE / "mapped.json"
    output.write_text(json.dumps(out))
    subprocess.run([ROOT / "node_modules/.bin/oxfmt", output], check=True)
    print({key: len(value) for key, value in out.items()})


if __name__ == "__main__":
    main()

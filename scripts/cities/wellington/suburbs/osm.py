"""The city off OpenStreetMap (ODbL), fetched once to .cache/suburbs/osm: its
parks, courts, paths and car parks, and what stands in the streets."""

import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import shapely as g
from rasterio.warp import transform
from shapely.ops import polygonize

ROOT = Path(__file__).resolve().parents[4]
CACHE = ROOT / ".cache/suburbs/osm"
# The waterfront's origin, in NZTM: everything here is metres east and north of it.
ORIGIN = np.array([1749000, 5428000])
# Wellington City, from Tawa to the south coast.
BOX = "-41.365,174.60,-41.135,174.90"
QUERIES = {
    "parks": 'nwr["leisure"];nwr["landuse"~"^(recreation_ground|cemetery|village_green|flowerbed|allotments)$"];'
    'nwr["amenity"~"^(grave_yard|shelter|bbq|toilets|fountain)$"];',
    "grounds": 'nwr["amenity"~"^(school|college|university|kindergarten|parking|community_centre)$"];'
    'nwr["landuse"="grass"];nwr["highway"="pedestrian"];nwr["natural"~"^(beach|sand)$"];',
    "things": 'nwr["amenity"~"^(bench|waste_basket|bicycle_parking|drinking_water|post_box|telephone|clock)$"];'
    'nwr["playground"];nwr["tourism"~"^(viewpoint|artwork|information|picnic_site|zoo|attraction)$"];nwr["historic"];'
    'nwr["man_made"];nwr["advertising"="column"];'
    'nwr["barrier"~"^(bollard|gate|stile|cattle_grid|lift_gate|entrance|swing_gate|cycle_barrier)$"];'
    'nwr["highway"="steps"];nwr["golf"];nwr["natural"~"^(tree|tree_row)$"];',
    "ways": 'way["highway"~"^(service|footway|path|pedestrian|steps|cycleway|living_street|track)$"];',
}


def elements(name):
    path = CACHE / (name + ".json")
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        query = f"[out:json][timeout:90][bbox:{BOX}];({QUERIES[name]});out tags geom;"
        request = urllib.request.Request(
            "https://overpass-api.de/api/interpreter",
            data=urllib.parse.urlencode({"data": query}).encode(),
            headers={"User-Agent": "city-model-script/1.0"},
        )
        with urllib.request.urlopen(request, timeout=100) as response:
            path.write_bytes(response.read())
        time.sleep(2)
    return json.loads(path.read_text())["elements"]


def local(points):
    lon, lat = [p["lon"] for p in points], [p["lat"] for p in points]
    return np.column_stack(transform("EPSG:4326", "EPSG:2193", lon, lat)) - ORIGIN


def shape(item):
    """A mapped thing's ground if it has any, or its line or its place."""
    if item["type"] == "node":
        return g.Point(local([item])[0])
    if item["type"] == "way":
        line = local(item["geometry"])
        closed = len(line) > 3 and (line[0] == line[-1]).all()
        return g.Polygon(line).buffer(0) if closed else g.LineString(line)
    rings = {"outer": [], "inner": []}
    for member in item.get("members", []):
        if member["type"] == "way" and len(member.get("geometry", [])) > 1:
            role = "inner" if member.get("role") == "inner" else "outer"
            rings[role].append(g.LineString(local(member["geometry"])))
    outer, inner = (
        g.union_all(list(polygonize(g.union_all(own)))) if own else g.Polygon() for own in rings.values()
    )
    return outer.difference(inner)


def paths():
    """Each way that's mapped: its name, its tags, its line, and if that's been
    put there by hand. Where the photo has one somewhere else, or nothing there,
    ways.json says so: a `line` is all of it, `wide` how wide it is, m, and it's
    not there from the one place to the other of `without`."""
    put = json.loads((Path(__file__).with_name("ways.json")).read_text())
    for item in elements("ways"):
        own = put.get(str(item["id"]), {})
        line = g.LineString(own.get("line") or local(item["geometry"]))
        tags = {**item["tags"], "width": str(own["wide"])} if "wide" in own else item["tags"]
        if "without" not in own:
            yield item["id"], tags, line, "line" in own
            continue
        a, b = sorted(line.project(g.Point(place)) for place in own["without"])
        for name, start, end in ((item["id"], 0, a), (f"{item['id']}b", b, line.length)):
            if end - start > 1:
                yield name, tags, g.ops.substring(line, start, end), "line" in own


def outdoors(tags):
    return (
        tags.get("indoor") != "yes"
        and tags.get("location") not in ("indoor", "underground")
        and tags.get("tunnel") in (None, "no")
        and tags.get("covered") != "yes"
        and not (tags.get("level") or "0").startswith("-")
        and not (tags.get("layer") or "0").startswith("-")
    )


if __name__ == "__main__":
    for name in sys.argv[1:] or QUERIES:
        print(name, len(elements(name)))

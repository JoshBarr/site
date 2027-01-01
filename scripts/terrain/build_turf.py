"""Mown parks and playing fields, and paved squares, for the grass renderer.

Run with .venv-terrain/bin/python -I scripts/terrain/build_turf.py.
Uses the same OpenStreetMap extract, bounds and origin as the terrain bake.
"""

import gzip
import json
import struct
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from shapely import LineString, Polygon
from shapely.ops import substring

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_tiles import (  # noqa: E402
    LANDCOVER_BOUNDS, ORIGIN, OSM_QUERY, ROOT_DIR, osm_elements, stitch, to_nztm,
)

CELL = 2
PAVING = ROOT_DIR / "scripts/cities/wellington/waterfront/paving.json"
SQUARES = PAVING.parents[1] / "squares/plans"
# Oriental Parade's promenade, which scripts/traffic/wellington/parade.py lays.
PARADE = PAVING.with_name("parade.json")
# How far its lanes come from the line down its middle, m.
LANES = 7
# Where the bay ends, along that line, and how far out from it the rocks are, m.
BAY, ROCKS = 1408, 32
LAWN, HARD = 1, -1
FIELD_SPORTS = {
    "american_football", "baseball", "bowls", "cricket", "croquet",
    "multi", "rugby", "rugby_league", "rugby_union", "soccer", "softball",
}

PAVING_QUERY = """
[out:json][timeout:120][bbox:{s},{w},{n},{e}];
(
  way["highway"~"^(pedestrian|footway)$"]["area"="yes"];
  relation["highway"~"^(pedestrian|footway)$"]["type"="multipolygon"];
  nwr["area:highway"~"^(pedestrian|footway)$"];
);
out geom qt;
"""

# A square or a wide path of these is still green.
SOFT = {
    "grass", "ground", "dirt", "earth", "gravel", "fine_gravel", "sand",
    "woodchips", "unpaved", "mud",
}


def surface(tags):
    leisure = tags.get("leisure")
    if leisure == "pitch":
        finish = tags.get("surface")
        if finish == "grass":
            return LAWN
        if finish and finish != "artificial_turf":
            return HARD
        # A single pitch can host several sports, e.g. rugby;soccer at
        # Boyd-Wilson. Keep dedicated courts and cricket nets clear.
        sports = {s.strip() for s in tags.get("sport", "").split(";") if s.strip()}
        if not sports or sports & FIELD_SPORTS:
            return LAWN
        if finish == "artificial_turf" and "field_hockey" in sports:
            return LAWN
        return HARD
    if leisure in ("park", "golf_course") or tags.get("landuse") in ("recreation_ground", "grass"):
        return LAWN
    return 0


def paved(tags):
    if tags.get("surface") in SOFT or tags.get("leisure") == "park":
        return 0
    return HARD


def polygons(element):
    def points(way):
        return [(p["lon"], p["lat"]) for p in way.get("geometry", [])]

    if element["type"] == "way":
        ring = points(element)
        if len(ring) >= 4 and ring[0] == ring[-1]:
            return Polygon(to_nztm(ring)).buffer(0)
    elif element.get("tags", {}).get("type") == "multipolygon":
        rings = stitch([points(m) for m in element["members"] if m["type"] == "way"])
        # Even-odd fill, including holes and disconnected parts.
        shape = Polygon()
        for ring in rings:
            if len(ring) >= 4:
                shape = shape.symmetric_difference(Polygon(to_nztm(ring)).buffer(0))
        return shape


def waterfront():
    """
    What's bare along the waterfront, in NZTM: the painted paving, Oriental
    Parade, and the sand and the rocks below it. The ground's own road mask is
    cleared under the council's streets, so tufts would come up through the
    parade's lanes.
    """
    sheets = json.loads(PAVING.read_text())
    parade = json.loads(PARADE.read_text())
    place = lambda points: [(1749000 + e, 5428000 + n) for e, n in points]
    rings = [area["ring"] for sheet in sheets.values() for area in sheet]
    promenade = Polygon(place(parade["ring"])).buffer(0)
    lanes = LineString(place(parade["line"]))
    # Past the bay there's only rock between it and the sea, on its left.
    rocks = substring(lanes, BAY, lanes.length).buffer(ROCKS, single_sided=True)
    sand = [
        polygons(item)
        for item in osm_elements("osm", OSM_QUERY)
        if item.get("tags", {}).get("natural") == "beach"
    ]
    return [
        *(Polygon(place(ring)).buffer(0) for ring in rings),
        promenade,
        lanes.buffer(LANES),
        rocks.buffer(0),
        *(beach for beach in sand if beach is not None and beach.distance(promenade) < 5),
    ]


def squares():
    """The central city's squares, in NZTM: their paving, and the lawns in it."""
    for path in sorted(SQUARES.glob("*.json")):
        for area in json.loads(path.read_text())["areas"]:
            ring = Polygon([(1749000 + e, 5428000 + n) for e, n in area["ring"]])
            yield ring.buffer(0), LAWN if area.get("lawn") else HARD


def build():
    # Rasterize a tile at a time. Most of the region has no sports grounds.
    w, s, e, n = LANDCOVER_BOUNDS
    side = 512
    tiles = defaultdict(list)
    found = [
        (item, kind(item.get("tags", {})))
        for name, query, kind in (
            ("osm", OSM_QUERY, surface),
            ("osm_paving", PAVING_QUERY, paved),
        )
        for item in osm_elements(name, query)
    ]
    shapes = [(polygons(item), kind, False) for item, kind in found if kind]
    shapes += [(shape, HARD, False) for shape in waterfront()]
    shapes += [(shape, kind, True) for shape, kind in squares()]
    for shape, kind, traced in shapes:
        if shape is None or shape.is_empty:
            continue
        x0, y0, x1, y1 = shape.bounds
        for row in range(int((n - min(n, y1)) // side), int((n - max(s, y0)) // side) + 1):
            for col in range(int((max(w, x0) - w) // side), int((min(e, x1) - w) // side) + 1):
                tiles[row, col].append((shape, kind, traced))

    # Only store occupied 64 m squares. Each has its signed grid coordinates
    # then two 32 x 32 bit masks, west to east from the north-west corner.
    data = bytearray()
    for (row, col), shapes in sorted(tiles.items()):
        west, north = int(w + col * side), int(n - row * side)
        # Paint what's hard last, over the parks it's in, and then the traced
        # squares, which are in order already.
        order = sorted(shapes, key=lambda own: (own[2], 0 if own[2] else -own[1]))
        grid = rasterize(
            [(shape, kind) for shape, kind, _ in order],
            out_shape=(side // CELL, side // CELL),
            transform=from_origin(west, north, CELL, CELL),
            dtype=np.int16,
        )
        for j in range(0, len(grid), 32):
            for i in range(0, len(grid), 32):
                square = grid[j:j + 32, i:i + 32]
                if not square.any():
                    continue
                x = (west - ORIGIN[0] + i * CELL) // 64
                z = (ORIGIN[1] - north + j * CELL) // 64
                data.extend(struct.pack("<hh", x, z))
                for value in (LAWN, HARD):
                    data.extend(np.packbits(square == value, bitorder="little").tobytes())

    out = ROOT_DIR / "public/details/turf.bin"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(gzip.compress(data, mtime=0))
    print(f"{len(data)//260} turf squares, {out.stat().st_size} bytes")


if __name__ == "__main__":
    build()

"""LINZ's primary parcels (CC BY 4.0) round the region's homes, cached a page
at a time in .cache/gardens/lots. Shapes only: no titles, owners or addresses."""

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode

import numpy as np
import photos
import shapely as g

URL = (
    "https://services.arcgis.com/xdsHIIxuCWByZiCB/arcgis/rest/services/"
    "LINZ_NZ_Primary_Parcels/FeatureServer/0/query?"
)
CACHE = photos.CACHE / "lots"
# NZTM squares, m, small enough that few hold more than a page.
SQUARE = 2000
PAGE = 2000
# From a shared drive's strip to a block of flats, m².
SECTION = 80, 8000


def ask(box, start):
    path = CACHE / f"{box[0]}_{box[1]}_{start}.json"
    if not path.exists():
        query = urlencode(
            {
                "where": f"calc_area > {SECTION[0]} AND calc_area < {SECTION[1]}"
                " AND parcel_intent <> 'Road'",
                "geometry": ",".join(map(str, box)),
                "geometryType": "esriGeometryEnvelope",
                "inSR": 2193,
                "outSR": 2193,
                "outFields": "OBJECTID",
                "orderByFields": "OBJECTID",
                "resultOffset": start,
                "resultRecordCount": PAGE,
                "geometryPrecision": 2,
                "f": "json",
            }
        )
        raw = subprocess.check_output(
            ["curl", "-fsS", "--compressed", "--retry", "3", "--max-time", "90", URL + query]
        )
        if "features" not in json.loads(raw):
            raise ValueError((box, start, raw[:300]))
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)
    return json.loads(path.read_bytes())


def square(box):
    found, start = {}, 0
    while True:
        page = ask(box, start)
        for f in page["features"]:
            rings = f["geometry"].get("rings", [])
            # A section with a hole in it has no one front.
            if len(rings) == 1:
                found[f["attributes"]["OBJECTID"]] = rings[0]
        if not page.get("exceededTransferLimit"):
            return found
        start += PAGE


def lots():
    """Every section as a polygon in NZTM."""
    corners = {
        (int(w // SQUARE), int(s // SQUARE)) for _, _, (w, s, _, _) in photos.sheets()
    }
    boxes = [
        (x * SQUARE, y * SQUARE, (x + 1) * SQUARE, (y + 1) * SQUARE) for x, y in sorted(corners)
    ]
    found = {}
    with ThreadPoolExecutor(4) as pool:
        for part in pool.map(square, boxes):
            found.update(part)
    shapes = np.array([g.Polygon(ring) for ring in found.values()])
    return shapes[g.is_valid(shapes)]


def lived(shapes, houses):
    """Which sections have a home on them, by its size."""
    size = g.area(houses)
    homes = houses[(size > 45) & (size < 700)]
    out = np.zeros(len(shapes), bool)
    out[g.STRtree(homes).query(shapes, predicate="intersects")[0]] = True
    return out


if __name__ == "__main__":
    print(len(lots()), "sections")

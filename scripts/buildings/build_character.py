"""Match WCC/Boffa Miskell's Pre-1930s Character Contribution survey to WCC roofs.

Run npm run build:assets -- character buildings. Only the survey is used for
style. The inferred finishes live separately in the tile decoder.
"""
import json
import math
import sys
import urllib.parse
from collections import defaultdict
from pathlib import Path

import shapely as geom

# The asset runner uses isolated Python. Reuse the aerial step's roof reader.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_roof_tones import CACHE, DUMP, fetch_json, read_dump

SERVICE = ("https://services1.arcgis.com/CPYspmTk3abe6d7i/arcgis/rest/services/"
           "Pre1930s_Character_Contribution/FeatureServer/0/query")
SURVEY = CACHE / "character_survey.json"
OUT = CACHE / "character.json"


def survey():
    if SURVEY.exists():
        return json.loads(SURVEY.read_text())

    features = []
    while True:
        query = urllib.parse.urlencode(dict(
            f="json", where="1=1", returnGeometry="true", outSR=2193,
            outFields="OBJECTID,Character_Area,Arch_style,Derived_Age,Storeys,Building_type",
            orderByFields="OBJECTID", geometryPrecision=2, resultRecordCount=2000,
            resultOffset=len(features),
        ))
        page = fetch_json(f"{SERVICE}?{query}")
        if "error" in page:
            raise ValueError(page["error"])
        features.extend(page["features"])
        if not page.get("exceededTransferLimit"):
            break
        if not page["features"]:
            raise ValueError("Incomplete WCC survey page")

    if not features or len({f["attributes"]["OBJECTID"] for f in features}) != len(features):
        raise ValueError("Empty or overlapping WCC survey pages")
    SURVEY.write_text(json.dumps(features))
    return features


def match(features, roofs):
    lots = []
    records = []
    for feature in features:
        record = feature["attributes"]
        if not record["Arch_style"]:
            continue
        # ArcGIS rings may include separate parts and holes.
        rings = feature["geometry"]["rings"]
        lots.append(geom.build_area(geom.MultiLineString(rings)))
        records.append(record)

    tree = geom.STRtree(lots)
    hits = defaultdict(list)
    for key, e, n, _, triangles in roofs:
        if not key.startswith("w"):
            continue
        xy = triangles[:, :, :2] + [e, n]
        bounds = geom.box(*xy.min(axis=(0, 1)), *xy.max(axis=(0, 1)))
        candidates = tree.query(bounds)
        if not len(candidates) or bounds.area < 50:
            continue
        # Project and union the actual roof triangles, including the eaves.
        roof = geom.union_all(geom.set_precision(geom.polygons(xy), 0.01))
        if roof.area < 50:
            continue
        matches = [i for i in candidates if roof.intersection(lots[i]).area >= 0.9 * roof.area]
        if len(matches) == 1:
            # IDs repeat across wards. Include the first roof vertex's metre cell.
            hits[matches[0]].append(f"{key}@{math.floor(e)},{math.floor(n)}")

    # Don't guess which of two houses on one lot was surveyed.
    return {keys[0]: records[i] for i, keys in hits.items() if len(keys) == 1}


if __name__ == "__main__":
    matched = match(survey(), read_dump(DUMP))
    OUT.write_text(json.dumps(matched, sort_keys=True))
    print(f"{len(matched)} roofs matched to a surveyed style")

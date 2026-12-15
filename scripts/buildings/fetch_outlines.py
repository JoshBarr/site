"""Cache LINZ NZ Building Outlines (layer 101290, CC BY 4.0) in NZTM.

Use the ArcGIS mirror of the national layer. Page in OBJECTID order so a
partial download can be resumed without changing the order of the bake.
"""
import importlib.util
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import shapely

URL = ("https://services.arcgis.com/xdsHIIxuCWByZiCB/arcgis/rest/services/"
       "LINZ_NZ_Building_Outlines/FeatureServer/0/query")
CACHE = Path(__file__).resolve().parents[2] / ".cache/buildings/linz"
BOUNDS = "1724000,5410000,1772000,5452000"


def page(after):
    path = CACHE / f"after-{after}.json"
    if path.exists():
        return json.loads(path.read_bytes())
    query = urllib.parse.urlencode(dict(
        f="json", where=f"OBJECTID>{after}", geometryType="esriGeometryEnvelope",
        geometry=BOUNDS, inSR=2193, outSR=2193, spatialRel="esriSpatialRelIntersects",
        orderByFields="OBJECTID", outFields="OBJECTID,building_id", geometryPrecision=2,
        resultRecordCount=2000, returnGeometry="true",
    ))
    for attempt in range(6):
        try:
            with urllib.request.urlopen(f"{URL}?{query}", timeout=90) as response:
                data = response.read()
            result = json.loads(data)
            if "features" not in result:
                raise ValueError(str(result)[:300])
            path.write_bytes(data)
            return result
        except (OSError, ValueError):
            if attempt == 5:
                raise
            time.sleep(2**attempt)


def outlines():
    CACHE.mkdir(parents=True, exist_ok=True)
    last = 0
    while True:
        result = page(last)
        for f in result["features"]:
            attrs = f["attributes"]
            assert attrs["OBJECTID"] > last
            last = attrs["OBJECTID"]
            yield attrs["building_id"], f["geometry"]["rings"]
        if not result.get("exceededTransferLimit"):
            break
        if not result["features"]:
            raise ValueError("Empty page with more outlines pending")


def merge(osm, linz):
    """Keep OSM levels, local edits and split houses. Only add roofs clear
    of them, testing both areas so a small annex can't duplicate a block.
    Record close matches for buildings newer than the height survey.
    """
    ids, polygons = zip(*osm)
    index = shapely.STRtree(polygons)
    extra = []
    confirmed = set()
    for ident, rings in linz:
        # As in build_footprints, represent a single outer ring. Leave
        # courtyards to OSM instead of filling them with a new solid.
        if len(rings) != 1:
            continue
        shape = shapely.Polygon(rings[0])
        if not shape.is_valid or shape.area < 8:
            continue
        occupied = False
        parts = []
        for i in index.query(shape, predicate="intersects"):
            other = polygons[i]
            area = shape.intersection(other).area
            if area >= 0.65 * max(shape.area, other.area):
                confirmed.add(ids[i])
            elif area >= 0.9 * other.area:
                parts.append(i)
            if area > 0.05 * min(shape.area, other.area):
                occupied = True
        # LINZ may outline a terrace as one roof. Confirm its individual
        # OSM homes only if together they account for the roof.
        if len(parts) > 1:
            covered = shapely.union_all([polygons[i] for i in parts])
            if covered.intersection(shape).area >= 0.9 * shape.area:
                confirmed.update(ids[i] for i in parts)
        if not occupied:
            # Negative keys keep the two ID spaces apart through roof fitting.
            extra.append([-ident, rings[0][:-1]])
    return {"extra": extra, "confirmed": sorted(confirmed)}


def main():
    spec = importlib.util.spec_from_file_location("footprints", Path(__file__).with_name("build_footprints.py"))
    buildings = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(buildings)
    data = buildings.footprints()
    coords = np.array([point for _, ring, _ in data for point in ring])
    projected = np.array(buildings.transform(4326, 2193, coords[:, 0], coords[:, 1])).T
    start = 0
    osm = []
    for ident, ring, _ in data:
        end = start + len(ring)
        polygon = shapely.Polygon(projected[start:end])
        start = end
        if not polygon.is_valid:
            polygon = polygon.buffer(0)
        if not polygon.is_empty:
            osm.append((ident, polygon))
    result = merge(osm, outlines())
    print(f"{len(result['extra'])} extra LINZ roofs, {len(result['confirmed'])} close OSM matches")
    (CACHE.parent / "outline_matches.json").write_text(json.dumps(result, separators=(",", ":")))


if __name__ == "__main__":
    main()

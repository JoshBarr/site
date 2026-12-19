"""Cache the Wellington City Council transport survey (CC BY 4.0) by layer."""

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode

CACHE = Path(".cache/traffic/wellington")
LAYERS = {
    "seal": "ForwardWorksViewer/MapServer/7",
    "axis": "Roads/MapServer/4",
    "kerb": "Roads/MapServer/1",
    "path": "Roads/MapServer/2",
    "bays": "Parking_Spaces/MapServer/0",
    "lots": "Parcels/MapServer/1",
    "shelters": "Assets/MapServer/3",
}
FIELDS = {
    "lots": "OBJECTID",
    "shelters": "OBJECTID,Bus_Stop,Shelter_Type,Asset_Operating_Status,Material,Owner,Comments",
    "bays": "OBJECTID,orientation,number_of_cars,parking_status,class_1",
}


def page(layer, start):
    path = CACHE / (layer + "-oid" if layer == "kerb" else layer) / f"{start}.json"
    if path.exists():
        return json.loads(path.read_bytes())
    params = urlencode(
        {
            "where": "1=1",
            "orderByFields": "OBJECTID_1" if layer == "kerb" else "OBJECTID",
            "resultOffset": start,
            "resultRecordCount": 2000 if layer in FIELDS else 1000,
            "outFields": FIELDS.get(layer, "*"),
            "outSR": 2193,
            "returnZ": "true" if layer == "kerb" else "false",
            "returnM": "false",
            "f": "json",
        }
    )
    service = {"lots": "PropertyAndBoundaries", "shelters": "Asset"}.get(
        layer, "Transportation"
    )
    url = f"https://gis.wcc.govt.nz/arcgis/rest/services/{service}/{LAYERS[layer]}/query?{params}"
    raw = subprocess.check_output(
        ["curl", "-fsS", "--compressed", "--retry", "3", "--max-time", "90", url]
    )
    result = json.loads(raw)
    if "error" in result or result["spatialReference"]["wkid"] != 2193:
        raise ValueError((layer, start, result.get("error")))
    if layer == "kerb" and not result.get("hasZ"):
        raise ValueError("Missing kerb Z")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(raw)
    return result


def features(layer):
    ids = set()
    while True:
        data = page(layer, len(ids))
        for f in data["features"]:
            key = f["attributes"]["OBJECTID_1" if layer == "kerb" else "OBJECTID"]
            if key in ids:
                raise ValueError(("Duplicate row in council extract", layer, key))
            ids.add(key)
            yield f
        if not data.get("exceededTransferLimit"):
            break
        if not data["features"]:
            raise ValueError(("Empty page", layer))
    print(layer, len(ids), flush=True)


if __name__ == "__main__":
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda layer: sum(1 for _ in features(layer)), LAYERS))

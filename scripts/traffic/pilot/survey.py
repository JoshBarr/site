"""Small NZTM extracts © Wellington City Council, CC BY 4.0.
https://data-wcc.opendata.arcgis.com/ — cache the original features unchanged.
"""

import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode

CACHE = Path(".cache/traffic/street-pilot")
SITES = {
    "easdale": (1748456, 5428642),
    "cabot": (1747525, 5423960),
    "owen": (1749330, 5425110),
    "ludlam": (1753350, 5423650),
}
LAYERS = {
    "seal": "ForwardWorksViewer/MapServer/7",
    "kerb": "Roads/MapServer/1",
    "path": "Roads/MapServer/2",
    "axis": "Roads/MapServer/4",
}


def download(name, layer):
    output = CACHE / f"{name}-{layer}.json"
    if layer in ("kerb", "axis"):
        # Keep the original XY-only cache separate.
        output = CACHE / "grade-study" / f"{name}-{LAYERS[layer].split('/')[-1]}.json"
    if output.exists():
        data = json.loads(output.read_bytes())
        if layer == "kerb" and not data.get("hasZ"):
            raise ValueError(f"Missing WCC heights in {output}")
        return data["features"]
    e, n = SITES[name]
    params = urlencode(
        dict(
            where="1=1",
            geometry=f"{e-165},{n-165},{e+165},{n+165}",
            geometryType="esriGeometryEnvelope",
            inSR=2193,
            spatialRel="esriSpatialRelIntersects",
            outFields="*",
            returnZ="true",
            returnM="false",
            outSR=2193,
            f="json",
        )
    )
    url = f"https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/{LAYERS[layer]}/query?{params}"
    raw = subprocess.check_output(["curl", "-fsS", "--retry", "2", "--max-time", "45", url])
    data = json.loads(raw)
    if "error" in data or data.get("exceededTransferLimit") or data["spatialReference"]["wkid"] != 2193:
        raise ValueError((name, layer, data.get("error")))
    if layer == "kerb" and not data.get("hasZ"):
        raise ValueError("Expected 3D kerbs")
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_bytes(raw)
    return data["features"]


if __name__ == "__main__":
    for name in SITES:
        for layer in LAYERS:
            features = download(name, layer)
            print(
                name,
                layer,
                len(features),
                features[0]["attributes"] if features and name == "easdale" else "",
                flush=True,
            )

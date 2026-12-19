"""Offline texture preparation for the WCC 2022 building classifier."""
import gzip
import hashlib
import json
from pathlib import Path
from urllib.parse import urlencode

import certifi
import urllib3
from urllib3.util import Retry

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache" / "facades"
PILOT = ["Newtown", "Berhampore", "Mount Victoria", "Mount Cook", "Aro Valley", "Thorndon", "Karori"]
ORG = "CPYspmTk3abe6d7i"
BASE = f"https://tiles.arcgis.com/tiles/{ORG}/arcgis/rest/services/"
HTTP = urllib3.PoolManager(
    ca_certs=certifi.where(), timeout=urllib3.Timeout(connect=8, read=30),
    retries=Retry(3, backoff_factor=1, status_forcelist=[429, 500, 502, 503, 504]),
    maxsize=6, block=True,
)


def fetch(url, file, prefix):
    if file.exists():
        cached = file.read_bytes()
        if cached.startswith(prefix):
            return cached
    response = HTTP.request("GET", url)
    data = response.data
    if data.startswith(b"\x1f\x8b"):
        data = gzip.decompress(data)
    if response.status != 200 or not data.startswith(prefix):
        raise ValueError(f"{url}: {response.status}, {data[:100]!r}")
    file.parent.mkdir(parents=True, exist_ok=True)
    tmp = file.with_suffix(".partial" + file.suffix)
    tmp.write_bytes(data)
    tmp.replace(file)
    return data


def catalogue():
    query = urlencode({"q": f'orgid:{ORG} AND title:"3D Buildings"', "num": 100, "f": "json"})
    result = json.loads(fetch("https://www.arcgis.com/sharing/rest/search?" + query,
                              CACHE / "catalogue.json", b"{"))
    if result.get("nextStart", -1) > 0:
        raise ValueError("Incomplete WCC catalogue")
    return {item["title"].removesuffix(" 3D Buildings"): item["url"].split("/")[-2]
            for item in result["results"] if item["type"] == "Scene Service"
            and (item.get("url") or "").startswith(BASE) and item["title"].endswith(" 3D Buildings")}


def resource(service, path, file, prefix):
    url = f"{BASE}{service}/SceneServer/layers/0/{path}"
    return fetch(url, CACHE / service / file, prefix)


def leaves(service, pool):
    def page(i):
        data = resource(service, f"nodepages/{i}", f"page-{i}.json", b"{")
        return json.loads(data)["nodes"]

    meta = json.loads(resource(service, "?f=json", "layer.json", b"{"))
    size = meta["nodePages"]["nodesPerPage"]
    pending, seen, nodes = {0}, set(), []
    while pending:
        seen.update(pending)
        batch = [node for group in pool.map(page, sorted(pending)) for node in group]
        nodes.extend(batch)
        pending = {child // size for node in batch for child in node.get("children", [])} - seen
    return [n for n in nodes if not n.get("children") and n.get("mesh")]


def assets(service, node):
    geometry = node["mesh"]["geometry"]["resource"]
    material = node["mesh"]["material"]["resource"]
    draco = resource(service, f"nodes/{geometry}/geometries/1", f"{geometry}.drc", b"DRACO")
    texture = resource(service, f"nodes/{material}/textures/0", f"{material}.jpg", b"\xff\xd8")
    return draco, texture


def sample(service, nodes, limit):
    # A reproducible sample of whole texture pages, including multi-house atlases.
    def rank(node):
        name = f"{service}/{node['index']}"
        return hashlib.sha256(name.encode()).digest()
    return sorted(nodes, key=rank)[:limit or None]

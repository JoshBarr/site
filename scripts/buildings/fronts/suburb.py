"""Add a suburb to blocks.json: the council's textured model of it, and the box
that takes that in.

  .cache/facades/venv/bin/python scripts/buildings/fronts/suburb.py "Island Bay"
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from rasterio.warp import transform

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from facade_sources import catalogue, leaves  # noqa: E402

BLOCKS = Path(__file__).parent / "blocks.json"


def main():
    services = catalogue()
    blocks = json.loads(BLOCKS.read_text())
    for name in sys.argv[1:]:
        with ThreadPoolExecutor(6) as pool:
            nodes = leaves(services[name], pool)
        e, n = transform("EPSG:3857", "EPSG:2193",
                         *zip(*(node["obb"]["center"][:2] for node in nodes)))
        reach = [min(max(node["obb"]["halfSize"]), 60) for node in nodes]
        box = [min(v - r for v, r in zip(e, reach)), min(v - r for v, r in zip(n, reach)),
               max(v + r for v, r in zip(e, reach)), max(v + r for v, r in zip(n, reach))]
        blocks[name.lower().replace(" ", "-")] = dict(
            service=services[name], box=[round(v) for v in box])
        print(name, services[name], len(nodes), "models", blocks[name.lower().replace(" ", "-")]["box"])
    BLOCKS.write_text(json.dumps(blocks, indent=2) + "\n")


if __name__ == "__main__":
    main()

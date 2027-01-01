"""The suburbs' stairs, street furniture and car park bays, off OpenStreetMap
(ODbL), as ../street/collect.py has the centre's.

  .venv-terrain/bin/python -I scripts/cities/wellington/suburbs/collect.py

Writes <suburb>/mapped.json, in metres east and north of the waterfront's
origin, for ./settle.ts to stand on what's drawn, and every bay's lines to
.cache/suburbs/bays.json for ground.py to paint."""

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import osm  # noqa: E402
from where import LIST, suburbs_at  # noqa: E402

spec = importlib.util.spec_from_file_location("street", HERE.parent / "street/collect.py")
street = importlib.util.module_from_spec(spec)
spec.loader.exec_module(street)
# All of the city that LIST has, where the centre's own is a small part of it.
street.WEST, street.SOUTH, street.EAST, street.NORTH = -7600, -7600, 8600, 15300

GATES = {
    ("barrier", "gate"): "gate", ("barrier", "swing_gate"): "gate",
    ("amenity", "bbq"): "bbq", ("leisure", "fitness_station"): "bars",
    ("tourism", "information"): "board",
}
# What's off the streets is a park's, and what it is there.
PLAY = {
    "swing": "swings", "swings": "swings", "slide": "slide", "structure": "tower",
    "climbingframe": "climber", "seesaw": "seesaw", "roundabout": "spinner", "basketswing": "nest",
    "springy": "rocker", "zipwire": "zipline", "monkey_bars": "monkeyBars",
}


def fetched(name, _):
    """What street/collect.py asks for, out of what's been fetched for osm.py."""
    wanted = {
        "things": lambda t: any(t.get(k) == v for k, v in street.THINGS),
        "steps": lambda t: t.get("highway") == "steps",
        "parking": lambda t: t.get("amenity") == "parking",
        "aisles": lambda t: t.get("service") == "parking_aisle",
    }[name]
    files = {"things": ("things", "parks"), "steps": ("things",), "parking": ("grounds",), "aisles": ("ways",)}[name]
    found = [item for file in files for item in osm.elements(file) if wanted(item["tags"])]
    if name != "things":
        return [item for item in found if item["type"] == "way"]
    # Overpass gives a way's own bounds with its corners: a node has its place.
    return [item for item in found if item["type"] == "node" or "bounds" in item]


def main():
    street.THINGS = {**street.THINGS, **GATES}
    street.fetch = fetched
    out = {suburb: {"things": [], "flights": [], "bays": []} for suburb in LIST["suburbs"]}

    def share(kind, items, place):
        homes = suburbs_at(np.array([place(own) for own in items]) + osm.ORIGIN)
        for own, suburb in zip(items, homes):
            if suburb:
                out[suburb][kind].append(own)

    things = list(street.things())
    for item in osm.elements("things"):
        play = PLAY.get(item["tags"].get("playground"))
        if play and osm.outdoors(item["tags"]):
            middle = osm.shape(item).centroid
            things.append({"kind": play, "at": [round(middle.x, 2), round(middle.y, 2)]})
    share("things", things, lambda own: own["at"])
    share("flights", list(street.flights()), lambda own: own["path"][0])
    bays = street.bays()
    (osm.ROOT / ".cache/suburbs/bays.json").write_text(json.dumps(bays))
    files = []
    for suburb, own in out.items():
        # The bays' lines are painted with the ground they're on.
        del own["bays"]
        files.append(HERE / suburb / "mapped.json")
        files[-1].parent.mkdir(exist_ok=True)
        files[-1].write_text(json.dumps(own))
    subprocess.run([osm.ROOT / "node_modules/.bin/oxfmt", *files], check=True)
    print({k: sum(len(own[k]) for own in out.values()) for k in ("things", "flights")}, len(bays), "bay lines")


if __name__ == "__main__":
    main()

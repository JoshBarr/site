"""The footbridges on the suburbs' tracks, off OpenStreetMap. ground.py leaves
a gap in the path at each one, and ./footbridges.ts puts a deck across it. Most
are under trees, so what they look like is guessed at.

  .venv-terrain/bin/python -I scripts/cities/wellington/suburbs/footbridges.py

Writes footbridges.json: for each suburb, how wide each is, m, whether it's a
boardwalk, and its line from one bank to the other."""

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import numpy as np  # noqa: E402
import osm  # noqa: E402
import shapely as g  # noqa: E402
from ground import over, streets, width  # noqa: E402
from where import suburbs_at  # noqa: E402

# How wide one is that doesn't say, m, by what goes over it and what it's of.
WIDE = {"track": 2.6, "path": 1.1, "cycleway": 1.1, "footway": 1.3}
PAVED = 2
# The longest there's a deck for, m, and the longest if it isn't said to be
# timber: past that it's a station's, and the council's model has those.
LONGEST, PLAIN = 75, 26
# Ones with a model of their own, in the suburbs' models.ts or ../civic.
MODELLED = {
    38095022, 92403520, 130818725, 132703657, 543870594, 653269246, 653269247, 653269250, 653312475, 653312477,
    671147868, 671147870, 785455816, 934552828, 943711360, 975692211, 975692213,
}
# The ramp of Tawa's platform is mapped as one, and isn't.
RAMPS = {200360608, 977414371, 977414372}


def bridges():
    for way, tags, line, _ in osm.paths():
        kind = tags["highway"]
        if tags.get("bridge") in (None, "no") or kind not in WIDE or way in MODELLED | RAMPS:
            continue
        if tags.get("access") in ("private", "no") and tags.get("foot") != "yes" or not osm.outdoors(tags):
            continue
        # The ferries' and the airport's.
        if "Gangway" in tags.get("name", "") or tags.get("indoor"):
            continue
        timber = tags.get("surface") == "wood" or tags["bridge"] == "boardwalk"
        if not 1.5 < line.length < (LONGEST if timber else PLAIN):
            continue
        suburb = suburbs_at(np.array(line.centroid.coords) + osm.ORIGIN)[0]
        # One over a street, or along the edge of one, is the streets' own.
        if not suburb or over(streets(), g.box(*line.buffer(1).bounds)).intersection(line).length > 1:
            continue
        usual = PAVED if tags.get("surface") in ("asphalt", "paved", "concrete", "metal") else WIDE[kind]
        yield suburb, [width(tags, usual), tags["bridge"] == "boardwalk", np.round(line.coords, 1).tolist()]


def main():
    found = {}
    for suburb, own in bridges():
        found.setdefault(suburb, []).append(own)
    path = HERE / "footbridges.json"
    path.write_text(json.dumps({suburb: sorted(own, key=lambda a: a[2]) for suburb, own in sorted(found.items())}))
    subprocess.run([osm.ROOT / "node_modules/.bin/oxfmt", path], check=True)
    print(sum(map(len, found.values())), "footbridges")


if __name__ == "__main__":
    main()

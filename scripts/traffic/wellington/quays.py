"""The edges of the wharves (wharfPlan.ts), where a road can run along one.

The wharf has its own edge, face and piles there, so the seal gets no kerb, or a
wall down to the water in front of them.
"""

import json
import subprocess
from functools import cache

import numpy as np
import shapely as g
from model import ORIGIN

PLAN = "./src/components/scene/port/wharfPlan.ts"
# The survey's kerb is this near the edge of the wharf it's on, m.
NEAR = 2.5


@cache
def edges():
    """Their lines, but not a bank's: the ground's real beyond one of those."""
    code = (
        f'import {{ QUAYS, WATERFRONT_ORIGIN }} from "{PLAN}";'
        "const quays = Object.values(QUAYS).flat().filter(({ bank }) => !bank);"
        "console.log(JSON.stringify([WATERFRONT_ORIGIN, quays.map(({ path }) => path)]));"
    )
    run = subprocess.run(
        ["node", "--input-type=module", "-e", code], check=True, capture_output=True
    )
    origin, paths = json.loads(run.stdout)
    lines = [g.LineString(np.add(path, origin) - ORIGIN) for path in paths]
    whole = g.union_all(lines)
    g.prepare(whole)
    return whole


def beside(points):
    return g.dwithin(edges(), g.points(points), NEAR)

"""Rebuild local council assets after the base Wellington road and terrain bake.

    build.py [--reuse-surface] [--reuse-photos]

The photos of every section take an hour or two to go over. --reuse-photos keeps
what was found last time, for when few kerbs with homes on them have moved.
"""

import subprocess
import sys

import check
import edges
import frontage
import grade
import model
import numpy as np
import pack
import shrubs
import surface
from fetch import CACHE


def build():
    subprocess.run(["node", "scripts/traffic/bake_terrain.mjs", "--regional", "--if-needed"], check=True)
    if "--reuse-surface" not in sys.argv:
        model.source()
        model.samples()
        surface.run()
    grade.terrain(*grade.connect())
    for attempt in range(3):
        subprocess.run(["node", "scripts/traffic/bake_terrain.mjs"], check=True)
        check.run()
        failures = np.load(CACHE / "buried.npy")
        if not len(failures):
            break
        if attempt == 2:
            raise ValueError(("Unresolved terrain probes", len(failures)))
        check.repair()
    # The kerbs beyond the survey are the packed streets' own edges.
    pack.run()
    # What the photos show of every section, off the kerbs as they now stand.
    if "--reuse-photos" not in sys.argv:
        for step in ("drives", "paths", "fences", "yards"):
            subprocess.run([sys.executable, f"scripts/gardens/{step}.py"], check=True)
    frontage.run()
    edges.run()
    pack.index()
    check.packets()
    shrubs.bake()


if __name__ == "__main__":
    build()

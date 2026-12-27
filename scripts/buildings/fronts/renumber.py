"""Put renumber.mjs's new corners through the readings, once.

  .cache/facades/venv/bin/python scripts/buildings/fronts/renumber.py

Takes the walls that are gone out of them. The files as they were go to
.cache/fronts/before-<time>/. Photos (shots.pkl) and walls.json are done too,
where they've been kept.
"""
import json
import pickle
import shutil
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK = HERE.parents[2] / ".cache" / "fronts"
MAP = WORK / "renumbered.json"


def named(data):
    """The names of a file's walls, in order."""
    walls = data.get("walls", data) if isinstance(data, dict) else data
    return [w if isinstance(w, tuple) else (w["tile"], *w["corners"]) for w in walls]


def main():
    moved = {
        tile: {tuple(map(int, old.split(","))): new and tuple(new) for old, new in walls.items()}
        for tile, walls in json.loads(MAP.read_text()).items()}
    kept = WORK / time.strftime("before-%Y%m%d-%H%M%S")
    done = {"moved": 0, "gone": 0}

    def now(tile, corners):
        """A wall's corners now, or None. As they were in a tile that's the same."""
        if tile not in moved:
            return tuple(corners)
        new = moved[tile].get(tuple(corners))
        done["moved" if new else "gone"] += 1
        return new

    def renamed(data):
        if isinstance(data, dict):  # found.pkl, by (tile, *corners).
            pairs = ((now(name[0], name[1:]), name[0], v) for name, v in data.items())
            return {(tile, *new): v for new, tile, v in pairs if new}
        out = []
        for wall in data:
            new = now(wall["tile"], wall["corners"])
            if new:
                out.append(dict(wall, corners=list(new)))
        return out

    files = [*HERE.glob("labels*.json"), *HERE.glob("readings-*.json")]
    for name in ("openings.json", "walls.json", "found.pkl", "shots.pkl"):
        files += WORK.glob(f"*/{name}")
    files = [f for f in files if not f.parent.name.startswith("before")]
    for file in files:
        pickled = file.suffix == ".pkl"
        data = pickle.loads(file.read_bytes()) if pickled else json.loads(file.read_text())
        # walls.json has the block's origin beside its walls.
        new = dict(data, walls=renamed(data["walls"])) if file.name == "walls.json" else renamed(data)
        if named(new) == named(data):
            continue
        spare = kept / file.parent.name / file.name
        spare.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(file, spare)
        file.write_bytes(pickle.dumps(new)) if pickled else file.write_text(json.dumps(new))
    kept.mkdir(exist_ok=True)
    MAP.rename(kept / MAP.name)  # Twice would scramble them.
    print(len(files), "files,", done, "were in", kept)


if __name__ == "__main__":
    sys.exit(main())

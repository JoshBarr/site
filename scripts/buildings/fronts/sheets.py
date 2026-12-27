"""Lay a block's street fronts out in sheets for a vision model to read, then
take in what it read, for find.py.

  P="env PYTHONPATH=.cache/facades/seg-packages .cache/facades/venv/bin/python"
  $P scripts/buildings/fronts/sheets.py newtown-south
  $P scripts/buildings/fronts/sheets.py newtown-south reading.txt verandahs.txt

The first writes .cache/fronts/<block>/sheet-N.png. The model writes a line an
opening, `id kind left,top,right,bottom`, in metres from the photo's top left:
the prompts are in facades.md. Asked for windows too it misses most verandahs,
so those come from a reading of only verandahs and front doors. The second writes readings-<block>.json.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from find import towers
from finder import HERE, KINDS, PPM, WORK, name_of, shots_of, street_facing

SIDE = 1560  # No bigger, or the model is shown it shrunk.
ZOOM = 4
GAP = 18
AHEAD = 40


def fronts(block):
    """The street fronts to read, by number: not what's hidden or on towers."""
    walls = json.loads((WORK / block / "walls.json").read_text())["walls"]
    tall = towers(walls)
    left_out = {name_of(w) for w in walls if w["hidden"] or w["building"] in tall}
    return {i: s for i, s in enumerate(shots_of(block))
            if street_facing(s) and name_of(s) not in left_out}


def lay_out(block):
    rows = sorted(fronts(block).items(), key=lambda r: -r[1]["rgb"].shape[0])
    many = len(rows)

    def drawn(shot):
        h, w = shot["rgb"].shape[:2]
        zoom = min(ZOOM, (SIDE - 20) / w, (SIDE - 30) / h)
        return int(w * zoom), int(h * zoom), zoom

    sheets, held, x, y, deep = [], [], SIDE, SIDE, 0
    while rows:
        # The next that fits the rest of the row, of about the same height.
        fits = (k for k, r in enumerate(rows[:AHEAD]) if x + drawn(r[1])[0] + 14 <= SIDE)
        i, shot = rows.pop(next(fits, 0))
        h, w = shot["rgb"].shape[:2]
        *size, zoom = drawn(shot)
        if x + size[0] + 14 > SIDE:
            x, y, deep = 0, y + deep + GAP, 0
        if y + size[1] + 14 > SIDE:
            sheets.append(Image.new("RGB", (SIDE, SIDE), "#223"))
            held.append([])
            x = y = deep = 0
        held[-1].append(i)
        draw = ImageDraw.Draw(sheets[-1])
        sheets[-1].paste(Image.fromarray(shot["rgb"]).resize(size, 3), (x + 12, y + 13))
        draw.text((x + 12, y), f"#{i}", fill="yellow", font_size=12)
        for m in range(w // PPM + 1):
            at = x + 12 + m * PPM * zoom
            draw.line((at, y + 13, at, y + 21), fill="#f00")
            if m and m % 2 == 0:
                draw.text((at - 3, y + 1), str(m), fill="#f88", font_size=10)
        for m in range(h // PPM + 1):
            at = y + 13 + m * PPM * zoom
            draw.line((x + 12, at, x + 18, at), fill="#f00")
            draw.text((x + 1, at - 6), str(m), fill="#f88", font_size=10)
        x, deep = x + size[0] + GAP, max(deep, size[1])
    for old in (WORK / block).glob("sheet-*.png"):
        old.unlink()
    for n, sheet in enumerate(sheets):
        sheet.save(WORK / block / f"sheet-{n}.png")
    (WORK / block / "sheets.json").write_text(json.dumps(held))
    print(many, "walls on", len(sheets), "sheets in", WORK / block)


def take_in(block, files):
    shots = fronts(block)
    walls = {i: [] for i in shots}
    read = [[line for line in Path(f).read_text().splitlines() if line.strip()]
            for f in files]
    # Asked for windows as well, it misses most verandahs: where there's a
    # reading without, only that one's count.
    whole = [any(line.split()[1:2] == ["w"] for line in lines) for lines in read]
    if not all(whole):
        read = [[q for q in lines if q.split()[1:2] != ["v"]] if all_kinds else lines
                for lines, all_kinds in zip(read, whole)]
    for line in sum(read, []):
        try:
            i, kind, box = line.split(maxsplit=2)
            l, t, r, b = (float(v) for v in box.split(","))
            shot = shots[int(i.strip("#"))]
        except (ValueError, KeyError):
            print("skipped:", line)
            continue
        h, w = shot["rgb"].shape[:2]
        l, r, t, b = max(l, 0), min(r, w / PPM), max(t, 0), min(b, h / PPM)
        if kind not in KINDS or min(r - l, b - t) < 0.29:
            print("skipped:", line)
            continue
        walls[int(i.strip("#"))].append(dict(
            kind=kind, left=round(l, 2), right=round(r, 2),
            sill=round(shot["top"] - b, 2), head=round(shot["top"] - t, 2)))
    rows = [json.dumps(dict(tile=shots[i]["tile"], corners=shots[i]["corners"], items=items))
            for i, items in walls.items()]
    (HERE / f"readings-{block}.json").write_text("[\n" + ",\n".join(rows) + "\n]\n")
    print(sum(map(len, walls.values())), "openings on", len(walls), "walls")


if __name__ == "__main__":
    if len(sys.argv) > 2:
        take_in(sys.argv[1], sys.argv[2:])
    else:
        lay_out(sys.argv[1])

"""Read a block's openings off its photos with the trained finder.

  PYTHONPATH=.cache/facades/seg-packages .cache/facades/venv/bin/python \
      scripts/buildings/fronts/find.py newtown-south

Writes .cache/fronts/<block>/openings.json for place.mjs: metres along each
wall from its left, and scene heights. Walls in labels.json keep the hand
reading. What the networks saw is kept in found.pkl next to it, so a new
reading doesn't need them run again: `find.py <block> look` does only that.
Where a vision model has read the street fronts as well (sheets.py), its
verandahs and the two readings of everything else are put together.
`score` instead of a block marks the finder on labels-south.json, a hand
reading of 60 houses it never learnt from, made before it had seen them.
"""
import json
import pickle
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import torch
from scipy import ndimage
from scipy.spatial import ConvexHull

from finder import (HERE, JOINED, KINDS, PPM, SCORES, WEIGHTS, WORK, Finder, batches, boxes_in, device,
                    grade, join, labelled, look, name_of, overlap, shots_of, street_facing, table)

LINED_UP = 0.25  # Heads, sills and widths this alike were meant to match, m.
HIDDEN = 0.4  # More leaves than this over a window and there's no telling.
STEP = 1.6  # A door's sill is no higher off the ground than this, m.
UP = 4.5  # Nor a verandah's floor than this, over a basement or a bank.
TALL = 12  # Flats and offices over this are left with their estimates, m.
BROAD = 400  # Shops, offices and warehouses mostly, over this on the ground, m2.
LONG = 10  # A wall of theirs over this can keep its estimates, m.
LOFTY = 3.5  # And a porch of theirs taller than this is a glazed front, m.
ONE = 0.25  # Windows sharing more than this of the narrower are one long one.
MULLION = 0.12  # Between two that only touch, m: draw.mjs drops what overlaps.
DOUBT = 0.4  # Of the cut: with even that much of a hint, a wall isn't blank.


def networks():
    nets = []
    for state in torch.load(WEIGHTS, map_location="cpu", weights_only=True):
        net = Finder()
        net.load_state_dict(state)
        nets.append(net.to(device()).eval())
    return nets


def line_up(items):
    """The photo's to the nearest 8 cm, but a row of windows is level."""
    for kind in "wd":
        own = [i for i in items if i["kind"] == kind]
        for side in ("head", "sill"):
            left = sorted(own, key=lambda i: i[side])
            while left:
                row = [i for i in left if i[side] - left[0][side] < LINED_UP]
                level = round(float(np.mean([i[side] for i in row])), 3)
                left = left[len(row):]
                for i in row:
                    i[side] = level
        left = sorted(own, key=lambda i: i["right"] - i["left"])
        while left:
            least = left[0]["right"] - left[0]["left"]
            alike = [i for i in left if i["right"] - i["left"] - least < LINED_UP]
            width = float(np.mean([i["right"] - i["left"] for i in alike]))
            left = left[len(alike):]
            for i in alike:
                middle = (i["left"] + i["right"]) / 2
                i["left"], i["right"] = round(middle - width / 2, 3), round(middle + width / 2, 3)
    return items


def side_by_side(items):
    """Windows and garages seen a little too wide run into the next one along."""
    out = []
    for item in sorted(items, key=lambda i: i["left"]):
        last = next((o for o in reversed(out) if o["kind"] == item["kind"] and item["kind"] in "wg"
                     and min(o["head"], item["head"]) - max(o["sill"], item["sill"])
                     > 0.5 * min(o["head"] - o["sill"], item["head"] - item["sill"])
                     and o["right"] + MULLION > item["left"]), None)
        if last is None:
            out.append(item)
            continue
        shared = min(last["right"], item["right"]) - item["left"]
        least = min(o["right"] - o["left"] for o in (last, item))
        if shared > ONE * least:
            last["right"] = max(last["right"], item["right"])
            continue
        middle = (last["right"] + item["left"]) / 2
        last["right"] = round(middle - MULLION / 2, 3)
        out.append({**item, "left": round(middle + MULLION / 2, 3)})
    return out


def posts(width):
    """Between the end ones, as the hand reading has them."""
    return 0 if width < 3.7 else max(1, round(width / 2.7) - 1)


def to_item(kind, l, t, r, b, top):
    item = dict(kind=kind, left=round(l / PPM, 3), right=round(r / PPM, 3),
                sill=round(top - b / PPM, 3), head=round(top - t / PPM, 3))
    if kind == "v":
        item["posts"] = posts((r - l) / PPM)
    return item


def estimates(shot):
    """The openings the scene had already guessed, as pixels."""
    w = shot["rgb"].shape[1]
    for l, r, sill, head in shot["boxes"]:
        y = [(shot["top"] - shot["low"] - (v & 8191) / 100) * PPM for v in (head, sill)]
        yield "w" if sill >> 13 else "d", l / 65535 * w, y[0], r / 65535 * w, y[1]


def beside(found, box, gap=0.35 * PPM):
    """Whether there's room for an estimate among what was read."""
    _, l, t, r, b = box
    return not any(l < R + gap and r > L - gap
                   and (k in "gv" or (t < B + gap and b > T - gap))
                   for k, L, T, R, B in found)


def backed(walls):
    """Walls with another of the same house's 0.5 to 3.5 m behind and higher:
    the front of the house itself, where this one is a lean-to's."""
    houses, out = {}, set()
    for wall in walls:
        houses.setdefault(wall["building"], []).append(wall)
    for own in houses.values():
        for wall in own:
            a, _, b = np.array(wall["triangles"][0])
            n = np.array(wall["normal"])
            along = (b - a)[[0, 2]]
            width = np.hypot(*along)
            for other in own:
                if other is wall or n @ other["normal"] < 0.97:
                    continue
                q = np.array(other["triangles"][0])[[0, 2]]
                off = q[:, [0, 2]] - a[[0, 2]]
                back, u = -(off @ n).mean(), off @ along / width
                shared = min(u.max(), width) - max(u.min(), 0)
                if (0.5 < back < 3.5 and shared > 0.4 * width
                        and q[:, 1].mean() - max(a[1], b[1]) > 0.2):
                    out.add(name_of(wall))
    return out


def height(wall):
    """From the lowest ground at a wall's foot to its top, m."""
    y = np.array(wall["triangles"])[:, :, 1]
    above = np.array(wall["above"]) / 65535 * 800 - 160
    return y[0, [0, 2]].mean() - (y - above).min()


def towers(walls):
    """Buildings of four storeys or more. Miss a few windows on a house and
    nobody can tell, but on a grid of them every gap shows."""
    return {w["building"] for w in walls if not w["hidden"]
            and np.hypot(*np.subtract(w["triangles"][0][2], w["triangles"][0][0])[[0, 2]]) > 2
            and height(w) > TALL}


def broad(walls):
    """Buildings with more ground inside their outline than a house has."""
    houses = {}
    for wall in walls:
        houses.setdefault(wall["building"], []).extend(wall["triangles"][0][::2])
    ends = {k: np.unique(np.array(v)[:, [0, 2]], axis=0) for k, v in houses.items()}
    return {k for k, v in ends.items() if len(v) > 2
            and np.ptp(v, axis=0).min() > 1 and ConvexHull(v).volume > BROAD}


def spared(out, walls):
    """The openings, less what's wrong on broad buildings. The networks learnt
    from houses and miss shopfronts and long strips of glass, so a long wall
    where they see under half the glass there was keeps its estimates. So does
    a glazed front taken for a verandah."""
    large, kept = broad(walls.values()), []
    for own in out:
        wall = walls[name_of(own)]
        if wall["building"] in large:
            a, _, b = np.array(wall["triangles"][0])
            width = np.hypot(*(b - a)[[0, 2]])
            guessed = sum((r - l) / 65535 * width * ((head & 8191) - (sill & 8191)) / 100
                          for l, r, sill, head in wall["boxes"])
            glass = sum((i["right"] - i["left"]) * (i["head"] - i["sill"]) for i in own["items"])
            if width > LONG and glass < guessed / 2 or any(
                    i["kind"] == "v" and i["head"] - i["sill"] > LOFTY for i in own["items"]):
                continue
        kept.append(own)
    return kept


def planted(shot):
    """Leaves, dull ones too: photos.py only counts the bright green."""
    r, g, b = np.moveaxis(ndimage.uniform_filter(
        shot["rgb"].astype("f4"), (7, 7, 0)), 2, 0)
    dull = (g - r > 4) & (g - b > 2)
    return np.maximum(shot["leaves"].astype("f4"), dull)


def grounded(found, shot, wall, up=STEP):
    """Nobody steps out of a door a storey up: that's a tall window. Garages
    up there are none. Nor are verandahs over `up`."""
    foot = np.array(wall["triangles"][1])[:, 1][[1, 2]]
    above = np.array(wall["above"][1])[[1, 2]] / 65535 * 800 - 160
    land = foot - above
    w = shot["rgb"].shape[1]
    out = []
    for score, kind, l, t, r, b in found:
        ground = np.interp((l + r) / 2 / w, [0, 1], land)
        if kind != "w" and shot["top"] - b / PPM - ground > (up if kind == "v" else STEP):
            if kind != "d":
                continue
            kind = "w"
        out.append((score, kind, l, t, r, b))
    return out


def believe(found, cuts, backing):
    """What's sure enough to draw. Half the verandahs it sees are only shade:
    one needs a wall behind it, or a door in it, too."""
    sure = [o for o in found if o[0] >= cuts[o[1]]]
    doors = [o for o in sure if o[1] == "d"]
    return [o for o in sure if o[1] != "v" or backing or any(
        o[2] < (d[2] + d[4]) / 2 < o[4] for d in doors)]


def together(reading, found):
    """A vision model's reading and the finder's. The model is the better judge
    of what's there, the finder of where: so its edges, where they agree, then
    what only one of them saw. Verandahs are the model's alone."""
    out, mine = [], [o[1:] for o in found if o[1] != "v"]
    for kind, *box in reading:
        like = "wd" if kind in "wd" else kind
        same = [o for o in mine if o[0] in like and overlap(box, o[1:]) > 0.25]
        if same:
            box = max(same, key=lambda o: overlap(box, o[1:]))[1:]
        if (kind, *box) not in out:
            out.append((kind, *box))
    for o in mine:
        if not any(covered(o[1:], [q[1:]]) > 0.4 or covered(q[1:], [o[1:]]) > 0.4
                   for q in out if q[0] != "v"):
            out.append(o)
    return out


def read(shot, found, cuts, by_hand=False, backing=False):
    """Every opening of one wall, or None to leave it be."""
    if by_hand:
        sure = found
    else:
        front = street_facing(shot)
        # Sheds and side paths look like porches: only believe those in front.
        sure = [tuple(o[1:]) for o in believe(found, cuts, backing)
                if front or o[1] in "wd"]
        hints = any(o[0] >= DOUBT * cuts[o[1]] for o in found)
        if not sure and hints:
            return None
    keep, hidden = [], planted(shot)
    for box in estimates(shot):
        _, l, t, r, b = box
        spot = np.s_[max(int(t), 0):max(int(b), 0), int(l):int(r) + 1]
        leaves, known = hidden[spot], shot["known"][spot]
        if (leaves.size and (leaves.mean() > HIDDEN or known.mean() < 1 - HIDDEN)
                and beside(sure, box)):
            keep.append(box)
    if not by_hand and not sure and not shot["boxes"]:
        return None
    return (side_by_side(line_up([to_item(*o, shot["top"]) for o in sure]))
            + [to_item(*o, shot["top"]) for o in keep])


def settle(core, reach):
    return join([o for o in boxes_in(core, reach) if o[1] != "v" or o[0] > JOINED])


def finds(nets, shot):
    return settle(*look(nets, shot)[0])


def looked(block):
    """What the networks see on every wall of a block, by name. Not on towers,
    which are left as they are."""
    kept, photos = WORK / block / "found.pkl", WORK / block / "shots.pkl"
    newest = max(photos.stat().st_mtime, WEIGHTS.stat().st_mtime)
    if kept.exists() and kept.stat().st_mtime > newest:
        return pickle.loads(kept.read_bytes())
    tall = towers(json.loads((WORK / block / "walls.json").read_text())["walls"])
    shots = [s for s in shots_of(block) if s["building"] not in tall]
    nets, out = networks(), {}
    with ProcessPoolExecutor(3) as pool:
        waiting = []
        for some in batches(shots):
            seen = look(nets, *(shots[i] for i in some))
            waiting.append((some, pool.map(settle, *zip(*seen), chunksize=8)))
            if len(waiting) > 20:
                own, done = waiting.pop(0)
                out.update(zip((name_of(shots[i]) for i in own), done))
        for own, done in waiting:
            out.update(zip((name_of(shots[i]) for i in own), done))
    kept.write_bytes(pickle.dumps(out))
    return out


def cuts_now():
    return {k: v["cut"] for k, v in json.loads(SCORES.read_text()).items()}


def covered(box, others):
    l, t, r, b = box
    y, x = np.mgrid[t:b:12j, l:r:12j]
    under = np.zeros(x.shape, bool)
    for L, T, R, B in others:
        under |= (x > L) & (x < R) & (y > T) & (y < B)
    return under.mean()


def score():
    nets, cuts = networks(), cuts_now()
    truths = dict.fromkeys(KINDS, 0)
    marks = {0.5: [], 0.3: []}
    lee = backed(json.loads((WORK / "newtown-south" / "walls.json").read_text())["walls"])
    seen = readings("newtown-south")
    glass = dict(there=0, seen=0, found=0, real=0)
    for shot, boxes in labelled("labels-south.json", "newtown-south"):
        found, name = finds(nets, shot), name_of(shot)
        sure = believe(found, cuts, name in lee)
        if seen.get(name):
            sure = [(1.0, *o) for o in together(
                seen[name], [o for o in found if o[0] >= cuts[o[1]]])]
        # However the sashes are shared out, is the glass where it should be?
        theirs, ours = [[b[-4:] for b in q if ("w" in b[:2] or "d" in b[:2])]
                        for q in (boxes, sure)]
        glass["there"] += len(theirs)
        glass["found"] += len(ours)
        glass["seen"] += sum(covered(b, ours) > 0.5 for b in theirs)
        glass["real"] += sum(max((covered(t, [o]) for t in theirs), default=0) > 0.5
                             for o in ours)
        for least, into in marks.items():
            into += grade(sure, boxes, least)[0]
        for b in boxes:
            truths[b[0]] += 1
    for least, own in marks.items():
        print("overlapping by", least)
        for kind, row in table(own, truths, cuts).items():
            print(" ", kind, row)
    print("windows and doors, however divided:", glass)


def readings(block):
    """What a vision model saw on the block's street fronts, if asked."""
    file = f"readings-{block}.json"
    if not (HERE / file).exists():
        return {}
    return {name_of(s): b for s, b in labelled(file, block)}


def main():
    if sys.argv[1] == "score":
        return score()
    block = sys.argv[1]
    if sys.argv[2:] == ["look"]:
        return print(len(looked(block)), "walls looked at")
    saw, cuts = looked(block), cuts_now()
    walls = {name_of(w): w for w in json.loads(
        (WORK / block / "walls.json").read_text())["walls"]}
    lee, seen = backed(walls.values()), readings(block)
    tall = towers(walls.values())
    hand = {}
    if block == "newtown":
        hand = {name_of(s): b for s, b in labelled()}
        posted = {(name_of(w), i["left"]): i["posts"] for w in json.loads(
            (HERE / "labels.json").read_text()) for i in w["items"] if "posts" in i}
    out, own = [], []
    for shot in shots_of(block):
        name = name_of(shot)
        if name in hand:
            if not hand[name]:
                continue
            items = read(shot, hand[name], cuts, by_hand=True)
            for i in items:
                if i["kind"] == "v":
                    i["posts"] = posted.get((name, round(i["left"], 2)), i["posts"])
        elif walls[name]["hidden"] or shot["building"] in tall:
            continue
        else:
            found = grounded(saw[name], shot, walls[name])
            both = seen.get(name) and together(
                [o[1:] for o in grounded([(1.0, *b) for b in seen[name]], shot, walls[name], UP)],
                [o for o in found if o[0] >= cuts[o[1]]])
            if both:
                items = read(shot, both, cuts, by_hand=True)
            else:
                items = read(shot, found, cuts, backing=name in lee)
        if items is None:
            continue
        (own if name in hand else out).append(
            dict(tile=shot["tile"], corners=shot["corners"], items=items))
    out = own + spared(out, walls)
    tally = {k: sum(i["kind"] == k for w in out for i in w["items"]) for k in KINDS}
    (WORK / block / "openings.json").write_text(json.dumps(out))
    print(len(out), "walls,", len(hand), "read by hand;", tally)


if __name__ == "__main__":
    main()

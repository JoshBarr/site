"""Measure repeated bays and storeys on WCC's textured central-city walls."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from rasterio.warp import transform
from scipy import ndimage
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from build_roof_tones import DUMP, read_dump
from facade_sources import CACHE, assets, catalogue, leaves
from facade_sheets import meshes
from find_openings import walls

PPM = 6
AREAS = ["Wellington Central", "Pipitea", "Te Aro", "Thorndon"]
# Low landmarks outside the height cut. Only accept measured repetition.
WATERFRONT = [(1749220, 5427480, 90), (1748836, 5429016, 120),
              (1748890, 5428100, 90), (1748880, 5427570, 60)]


def central_roofs():
    for key, e, n, height, t in read_dump(DUMP):
        if not key.startswith("w") or not (1747300 < e < 1749800 and 5426650 < n < 5429850):
            continue
        if height < 35 and not any(math.hypot(e-x, n-y) < d for x, y, d in WATERFRONT):
            continue
        xy = t[:, :, :2].reshape(-1, 2) + [e, n]
        yield f"{key}@{math.floor(e)},{math.floor(n)}", height, [*xy.min(0), *xy.max(0)]


def candidates(nodes, centres):
    coords = np.array(transform("EPSG:3857", "EPSG:2193",
                                *np.array([n["obb"]["center"][:2] for n in nodes]).T)).T
    for node, (e, n) in zip(nodes, coords):
        obb = node["obb"]
        vertical = Rotation.from_quat(obb["quaternion"]).as_matrix()[2]
        height = 2 * (abs(vertical) @ obb["halfSize"])
        if ((height > 34 and centres.query([e, n])[0] < 55)
                or any(math.hypot(e-x, n-y) < d for x, y, d in WATERFRONT)):
            yield node


def rhythm(pixels, valid, low, high):
    """Fit a sinusoid across the wall. The dark half-cycle centres on glass."""
    # Locally normalise reflected sky and the shadow cast by the next tower.
    filled = np.where(valid, pixels, 0.)
    support = ndimage.gaussian_filter1d(valid.astype(float), 6, axis=1)
    local = ndimage.gaussian_filter1d(filled, 6, axis=1) / np.maximum(.01, support)
    valid = valid & (support > .68)
    contrast = np.where(valid, np.clip(local - pixels, -42, 42), 0.)
    profile = contrast.sum(0) / np.maximum(1, valid.sum(0))
    profile *= np.minimum(1, valid.sum(0) / max(1, valid.sum(0).max() * .45))
    if np.std(profile) < 1.1:
        return None
    # Zero pad for sub-pixel period accuracy even over dozens of storeys.
    size = 8 * len(profile)
    spectrum = np.fft.rfft(profile, size)
    freqs = np.fft.rfftfreq(size)
    candidates = np.where((freqs >= max(3.4/len(profile), 1/(PPM*high))) &
                          (freqs <= 1/(PPM*low)))[0]
    if not len(candidates):
        return None
    k = candidates[np.abs(spectrum[candidates]).argmax()]
    strength = 2*abs(spectrum[k]) / (np.linalg.norm(profile)*np.sqrt(len(profile)))
    if strength < .46:
        return None
    phase = (.5 + np.angle(spectrum[k])/(2*np.pi) - .5*freqs[k]) % 1
    return [round(1/(PPM*freqs[k]), 4), round(phase, 4), round(float(strength), 3)]


def measure(wall):
    pixels, origin, right, top = wall
    grey = pixels[:, :, :3].mean(2)
    valid = pixels[:, :, 3] > 0
    if valid.sum() < PPM**2 * 100:
        return None
    across = rhythm(grey, valid, 1.05, 4.25)
    down = rhythm(grey.T, valid.T, 2.68, 4.65)
    if not across and not down:
        return None
    # A strong signal in only one direction generally means ribbon glazing
    # or continuous vertical fins. Fill the missing dimension for occupancy.
    ratio = (across[2] if across else 0) / max(.01, down[2] if down else 0)
    kind = 1 if ratio < .58 else 2 if ratio > 1.75 else 0
    if kind == 0 and np.percentile(grey[valid], 85) < 82:
        kind = 3
    return dict(origin=origin.round(3).tolist(), right=right.round(6).tolist(),
                top=round(top, 3), width=round(grey.shape[1]/PPM, 3),
                height=round(grey.shape[0]/PPM, 3), across=across, down=down, kind=kind)


def plain(key, wall):
    """A wall with nothing to measure, if it's known to have no windows."""
    pixels, origin, right, top = wall
    if own_face(key, origin, top) is None:
        return dict(origin=origin.round(3).tolist(), right=right.round(6).tolist(),
                    top=round(top, 3), width=round(pixels.shape[1]/PPM, 3),
                    height=round(pixels.shape[0]/PPM, 3), across=None, down=None, kind=None)


# Grouped windows and reflected sky can produce a stronger harmonic than
# the floor line. Art direction from the WCC elevation contact sheet for
# distinctive upper storeys. Keep a measured phase on each individual face.
CROWNS = {
    "w17694742": (0, 2.54, 3.70),
    "w17760269": (0, 2.98, 3.61),
    "w17760276": (3, 3.66, 3.67),
    "w10354689": (0, 2.80, 3.80),
    "w11796495": (1, 2.45, 3.73),
    "w11796481": (3, 1.39, 3.71),
    "w12976132": (1, 3.21, 3.52),
    "w10354694": (3, 2.08, 3.38),
    "w10485770": (0, 1.22, 3.50),
    "w10289157": (1, 3.06, 3.25),
    "w9502736": (2, 1.73, 3.65),
    "w10420226": (3, 1.20, 3.67),
    "w10354692": (1, 3.44, 3.36),
}


# The council's block can be several buildings joined, or one whose sides are
# nothing alike. These walls of one, by the left end of their top, have a kind
# and bay of their own, or None if they're plain.
FACES = {
    # The T&G Building, and two more:
    "w10354689": {
        # HSBC Tower's glass, its concrete side over the T&G, and the wing that
        # stands in the T&G's courtyard, whose glass is modelled (hsbcTower.ts).
        (1748758.6, 5428180.4, 88.9): (3, 2.04),
        (1748720.2, 5428170.8, 88.9): (3, 2.04),
        (1748690.8, 5428211.3, 88.9): (3, 2.04),
        (1748687.7, 5428185.6, 88.9): (0, 6.00),
        (1748706.6, 5428189.9, 95.7): None,
        (1748695.5, 5428165.0, 95.7): None,
        (1748705.6, 5428160.4, 95.7): None,
        # The offices next door on Grey Street, with concrete piers.
        (1748732.9, 5428182.7, 47.9): (2, 2.98),
        (1748737.2, 5428141.6, 47.9): (2, 2.98),
        (1748718.1, 5428150.3, 47.9): (2, 3.00),
        (1748752.0, 5428174.0, 47.9): (2, 3.00),
    },
}


def own_face(key, origin, top):
    """What FACES has for a wall: () if nothing."""
    for corner, face in FACES.get(key.split("@")[0], {}).items():
        if math.dist(corner, [*origin, top]) < .15:
            return face
    return ()


def bays(width, bay):
    count = max(1, round(width/bay))
    return [round(width/count, 4), 0, 0]


def align(key, patterns):
    override = CROWNS.get(key.split("@")[0])
    # Transfer the height of a visible window centre to adjacent returns.
    upper = [p for p in patterns if p["height"] >= 18]
    rows = [p for p in upper if p["down"]]
    if override:
        rows = [p for p in rows if abs(p["down"][0]-override[2]) < .2]
    best = max(rows, key=lambda p: p["height"]*p["down"][2], default=None)
    if not best and not override:
        return
    if best:
        step, phase, _ = best["down"]
        centre = best["top"] + step*(phase-.5)
    else:
        step, centre = override[2], max(p["top"] for p in patterns) - override[2]*.5
    for p in upper:
        if not p["down"] or abs(p["down"][0]-step) > .29:
            p["down"] = [step, round((.5 + (centre-p["top"])/step) % 1, 4), 0]
        if override:
            face = own_face(key, p["origin"], p["top"])
            if face is None:
                p.update(kind=None, across=None, down=None)
                continue
            p["kind"], bay = face or override[:2]
            if not p["across"] or abs(p["across"][0]-bay) > .4:
                p["across"] = bays(p["width"], bay)


def save_patterns(found, file):
    # Store only what the mesh builder needs. One line per building for
    # reviewable diffs when new imagery or a cap adjustment changes a wall.
    rows = []
    for key, patterns in sorted(found.items()):
        planes = [dict(p, across=p["across"] and p["across"][:2],
                       down=p["down"] and p["down"][:2]) for p in patterns]
        rows.append(f'  "{key}": ' + json.dumps(planes, separators=(",", ":")))
    file.write_text("{\n" + ",\n".join(rows) + "\n}\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true", help="Fetch uncached CBD models")
    parser.add_argument("--write", action="store_true", help="Update the checked-in wall measurements")
    args = parser.parse_args()
    if args.write and not args.fetch:
        parser.error("--write requires --fetch so a partial cache cannot drop buildings")
    keys, heights, boxes = zip(*central_roofs())
    index = cKDTree(boxes)
    centres = cKDTree(np.array(boxes).reshape(-1, 2, 2).mean(1))
    services = catalogue()
    found, examples = {}, []
    with ThreadPoolExecutor(4) as pool:
        for area in AREAS:
            service = services[area]
            root = CACHE / service
            if args.fetch:
                nodes = list(candidates(leaves(service, pool), centres))
                for start in range(0, len(nodes), 12):
                    list(pool.map(lambda n: assets(service, n), nodes[start:start+12]))
            for page in sorted(root.glob("page-*.json")):
                for node in json.loads(page.read_text())["nodes"]:
                    if node.get("children") or "mesh" not in node:
                        continue
                    draco = root / f'{node["mesh"]["geometry"]["resource"]}.drc'
                    photo = root / f'{node["mesh"]["material"]["resource"]}.jpg'
                    if not (draco.exists() and photo.exists()):
                        continue
                    for _, xyz, uv in meshes(node, draco.read_bytes()):
                        xy = xyz[:, :, :2].reshape(-1, 2)
                        matches = index.query_ball_point([*xy.min(0), *xy.max(0)], .15, p=np.inf)
                        if len(matches) != 1:
                            continue
                        i = matches[0]
                        if keys[i] in found:
                            continue
                        texture = np.array(Image.open(photo).convert("RGBA"))
                        patterns = []
                        best = 0
                        for wall in walls(xyz, uv, texture, PPM, (1200, 900), 100):
                            record = measure(wall) or plain(keys[i], wall)
                            if record:
                                patterns.append(record)
                                size = np.count_nonzero(wall[0][:, :, 3])
                                if size > best:
                                    best, sample = size, (wall[0], record)
                        if patterns:
                            align(keys[i], patterns)
                            found[keys[i]] = patterns
                            examples.append((heights[i], keys[i], *sample))
    if not found:
        raise ValueError("No matching textured towers. Run with --fetch.")
    print(len(found), "buildings", sum(map(len, found.values())), "measured planes")
    (CACHE / "towers.json").write_text(json.dumps(found, sort_keys=True))
    if args.write:
        save_patterns(found, Path(__file__).with_suffix(".json"))
    review(examples)


def review(examples):
    sheet = Image.new("RGB", (5*300, 380*math.ceil(len(examples)/5)), "#333333")
    draw = ImageDraw.Draw(sheet)
    for i, (height, key, pixels, r) in enumerate(sorted(examples, reverse=True)):
        x, y = i%5*300, i//5*380
        h, w = pixels.shape[:2]
        scale = min(145/w, 344/h)
        size = (round(scale*w), round(scale*h))
        photo = Image.fromarray(pixels).resize(size)
        sheet.paste(photo, (x, y+25), photo)
        draw.text((x, y), f"{key.split('@')[0]}   {height:.0f}m    {r['kind']}")
        dy, dx = np.indices((h,w))
        a, b = r["across"] or [2.4,0], r["down"] or [3.6,0]
        u, v = (dx/PPM/a[0]+a[1])%1, (dy/PPM/b[0]+b[1])%1
        pane = (abs(u-.5)<[.3,.48,.32,.45][r["kind"]]) & (abs(v-.5)<[.31,.31,.47,.45][r["kind"]])
        img = Image.fromarray(np.where(pane,40,174).astype("uint8")).resize(size)
        sheet.paste(img, (x+150,y+25), photo)
    sheet.save(CACHE/"towers.png")


if __name__ == "__main__":
    main()

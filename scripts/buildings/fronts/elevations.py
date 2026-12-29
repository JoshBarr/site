"""Read whole sides of public buildings: libraries, pools, halls and clubs.

  node scripts/buildings/fronts/walls.mjs public
  PY=.cache/facades/venv/bin/python
  $PY scripts/buildings/fronts/elevations.py
  $PY scripts/buildings/fronts/elevations.py take
  node scripts/buildings/fronts/place.mjs public

The first draws every side of each site in public.json square on, from the
council's textured models (WCC and AAM, 2022, CC BY 4.0), with rulers, into
.cache/fronts/public/sides. What's dimmed there is no wall of the scene's.
public-readings.txt has what was seen, a line an opening:

  <site>/<side> <kind> left,top,right,bottom [across [down]]

in metres from the side's top left. Kinds are those of sheets.py, and `c`, a
wall of glass, whose panes are about `across` wide and `down` tall. Its top can
slope: `left,top/top at its right,right,bottom`. A side with only
`<site>/<side> blank` was looked at, and has no windows. `take` shares the
openings out among the walls each side is made of, and `check` draws them on
the photos, for .cache/fronts/public/checks. `odd` draws the sides again that
have walls with a step or a slope in them, or a corner cut out (bays.mjs), as
<site>/odd1 and on. Numbers after any of these, or alone, are the only sites
to do.
"""
import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from photos import DATUM, SERVICE, WORK, load, near, paint
from facade_sources import assets, leaves  # noqa: E402  photos.py finds it.

HERE = Path(__file__).parent
SIDES = WORK / "public" / "sides"
READINGS = HERE / "public-readings.txt"
PPM = 12
FINE = 2
TURN = math.cos(math.radians(24))  # Walls this near one direction are a side.
LEAST = 2.5  # Narrower sides than this aren't drawn, m,
SEEN = 6  # nor those showing less wall than this, m2.
AROUND = 3  # Models this far outside a site's walls are its neighbours', m.
COARSE = 4  # Which wall is where is kept at this many to a metre.
WIDEST = 1500  # A picture's, pixels.
LARGEST = 4  # Times the photo's own size.

MULLION = 0.12  # Between panes, m: draw.mjs drops what's any closer.
PANE = (2.7, 2.4)  # Of a glass wall that's too blurred to count, m.
SLIVER = 0.45  # Less of an opening than this on a wall isn't drawn, m.
SHOWN = 0.35  # Of an opening's place on a wall, as much as this must show.


def directions(walls):
    """The ways a site's walls face, longest first, and the walls of each."""
    left, out = list(range(len(walls))), []
    normals = np.array([w["normal"] for w in walls])
    widths = np.array([max(np.hypot(a[0] - b[0], a[2] - b[2])
                           for t in w["triangles"] for a, b in zip(t, t[1:] + t[:1]))
                       for w in walls])
    while left:
        own = np.array(left)
        near_by = normals[own] @ normals[own].T > TURN
        best = near_by[(near_by * widths[own]).sum(1).argmax()]
        way = (normals[own][best] * widths[own][best, None]).sum(0)
        out.append((way / np.linalg.norm(way), own[best]))
        left = own[~best].tolist()
    return out


def side(walls, members, normal, sources, origin):
    """One side: its photo, and which wall is where in it."""
    right = np.array([normal[1], -normal[0]])
    at = np.array([w["triangles"] for w in walls], dtype=float)
    above = np.array([w["above"] for w in walls]) / 65535 * 800 - 160
    lift = np.array([w["lift"] for w in walls])
    u, y = at[..., [0, 2]] @ right, at[..., 1]
    own = [m for m in members if not walls[m]["hidden"]]
    if not own:
        return None
    # A measured building's corners have a pattern's place instead (large.mjs).
    foot = np.where(above < -100, -np.inf if (above[own] < -100).all() else np.inf,
                    y - above)[own].min() - 0.3
    lo = np.array([u[own].min(), max(y[own].min(), foot)])
    hi = np.array([u[own].max(), y[own].max()])
    if hi[0] - lo[0] < LEAST or hi[1] - lo[1] < 1.8:
        return None

    size = np.ceil((hi - lo) * COARSE).astype(int)
    which = np.zeros((size[1], size[0], 1), dtype="i4")
    depth = np.full(which.shape[:2], -np.inf)
    d = at[..., [0, 2]] @ normal
    for i, wall in enumerate(walls):
        if wall["hidden"] or np.dot(wall["normal"], normal) < 0.1:
            continue
        label = np.full((1, 1, 1), i + 1 if i in own else -1, dtype="i4")
        for k in range(2):
            tri = np.stack([(u[i, k] - lo[0]) * COARSE,
                            (hi[1] - y[i, k]) * COARSE, d[i, k]], 1)
            paint(which, depth, tri, np.zeros((3, 2)), label)
    which = which[:, :, 0]
    if (which > 0).sum() < SEEN * COARSE**2:
        return None

    scale = PPM * FINE
    w, h = np.ceil((hi - lo) * scale).astype(int)
    canvas, deep = np.zeros((h, w, 6), dtype="f4"), np.full((h, w), -np.inf)
    raised = float(np.median(lift[own]))
    all_e, all_n = at[..., 0] + origin[0], origin[1] - at[..., 2]
    west, east = all_e.min() - AROUND, all_e.max() + AROUND
    south, north = all_n.min() - AROUND, all_n.max() + AROUND
    for xyz, uv, n, layers in sources:
        middle = xyz.mean(1)
        x, z = xyz[:, :, 0] - origin[0], origin[1] - xyz[:, :, 1]
        s = x * right[0] + z * right[1]
        out = x * normal[0] + z * normal[1]
        v = xyz[:, :, 2] + raised - DATUM
        hit = ((n[:, 0] * normal[0] - n[:, 1] * normal[1] > 0.15)
               & (middle[:, 0] > west) & (middle[:, 0] < east)
               & (middle[:, 1] > south) & (middle[:, 1] < north)
               & (s.max(1) > lo[0]) & (s.min(1) < hi[0])
               & (v.max(1) > lo[1]) & (v.min(1) < hi[1]))
        for i in np.flatnonzero(hit):
            paint(canvas, deep, np.stack(
                [(s[i] - lo[0]) * scale, (hi[1] - v[i]) * scale, out[i]], 1), uv[i], layers)

    h, w = h // FINE, w // FINE
    small = canvas[:h * FINE, :w * FINE].reshape(h, FINE, w, FINE, 6).mean((1, 3))
    seen = small[:, :, 4] > 0.5
    if seen.mean() < 0.12:
        return None
    middle = np.percentile(small[:, :, 3][seen], 60)
    c = np.clip(small[:, :, :3] / max(middle, 2e-3) * 0.32, 0, 1)
    rgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    wall = np.array(Image.fromarray((which > 0).astype("u1") * 255).resize((w, h), 0)) > 0
    rgb = np.where(wall[:, :, None], rgb, rgb * 0.3 + [0.05, 0.05, 0.16])
    return dict(
        picture=Image.fromarray((rgb * 255).clip(0, 255).astype("u1")),
        which=which, members=own, left=float(lo[0]), top=float(hi[1]),
        right=right.tolist(), raised=raised, seen=float(seen[wall].mean()) if wall.any() else 0)


def ruled(picture, title):
    """A side with metres along the top and down both edges."""
    w, h = picture.size
    zoom = min(LARGEST, (WIDEST - 50) / w)
    size = int(w * zoom), int(h * zoom)
    sheet = Image.new("RGB", (max(size[0] + 50, 260), size[1] + 44), "#14141c")
    sheet.paste(picture.resize(size, 3), (25, 40))
    draw = ImageDraw.Draw(sheet)
    draw.text((4, 2), title, fill="yellow", font_size=15)
    step = 1 if PPM * zoom > 22 else 2 if PPM * zoom > 11 else 5
    for m in range(0, w // PPM + 1, step):
        x = 25 + m * PPM * zoom
        draw.line((x, 32, x, 40), fill="#f55")
        draw.text((x - 5, 19), str(m), fill="#f99", font_size=11)
    for m in range(0, h // PPM + 1, 1 if PPM * zoom > 12 else 5):
        y = 40 + m * PPM * zoom
        for x in (19, 25 + size[0]):
            draw.line((x, y, x + 6, y), fill="#f55")
        draw.text((3, y - 6), str(m), fill="#f99", font_size=11)
        draw.text((33 + size[0], y - 6), str(m), fill="#f99", font_size=11)
    return sheet


def compass(normal):
    turn = math.degrees(math.atan2(normal[0], -normal[1])) % 360
    return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][round(turn / 45) % 8]


def halved(walls):
    """Walls that aren't four-cornered, two of their triangles at a time."""
    out = []
    for wall in walls:
        if "odd" not in wall:
            out.append(wall)
            continue
        for k in range(0, len(wall["triangles"]), 2):
            pair = [[*wall[key][k:k + 2], wall[key][k]][:2] for key in ("triangles", "above")]
            out.append(dict(wall, triangles=pair[0], above=pair[1]))
    return out


def draw(job):
    number, name, walls, nodes, origin, odd = job
    if not odd:
        walls = [w for w in walls if "odd" not in w]
    walls = halved(walls)
    sources = [(*mesh, layers) for service, node in nodes
               for meshes, layers in [load(service, node)] for mesh in meshes]
    if not sources:
        return []
    out = []
    ours = [i for i, w in enumerate(walls) if ("odd" in w) == odd]
    for normal, members in directions([walls[i] for i in ours]) if ours else []:
        found = side(walls, {ours[m] for m in members.tolist()}, normal, sources, origin)
        if not found:
            continue
        letter = chr(97 + len(out)) if len(out) < 26 else f"z{len(out)}"
        if odd:
            letter = f"odd{len(out) + 1}"
        key = f"{number}/{letter}"
        facing = compass(normal)
        ruled(found.pop("picture"), f"{key} {name}, facing {facing}").save(
            SIDES / f"{number:03}-{letter}.png")
        np.savez_compressed(SIDES / f"{number:03}-{letter}.npz", which=found.pop("which"))
        out.append(dict(found, key=key, name=name, facing=facing,
                        members=sorted({walls[m]["at"] for m in found["members"]}),
                        order=[w["at"] for w in walls]))
    return out


def lay_out(only, odd=False):
    data = json.loads((WORK / "public" / "walls.json").read_text())
    sites = json.loads((HERE / "public.json").read_text())
    blocks = json.loads((HERE / "blocks.json").read_text())
    own = [[] for _ in sites]
    for i, wall in enumerate(data["walls"]):
        own[wall["site"]].append(dict(wall, at=i))
    SIDES.mkdir(parents=True, exist_ok=True)

    def services(e, n):
        found = set()
        for block in blocks.values():
            if "box" in block:
                west, south, east, north = block["box"]
                if west - 60 < e < east + 60 and south - 60 < n < north + 60:
                    found.add(block.get("service", SERVICE))
        return sorted(found)

    jobs = []
    with ThreadPoolExecutor(6) as pool:
        wanted = {i: services(*np.mean(site["ring"], 0)) for i, site in enumerate(sites)
                  if own[i] and (not only or i in only)}
        listed = {s: leaves(s, pool) for s in sorted(set(sum(wanted.values(), [])))}
        for i, names in wanted.items():
            ring = np.array(sites[i]["ring"])
            centre = ring.mean(0)
            reach = np.hypot(*(ring - centre).T).max() + 5
            nodes = [(s, node) for s in names for node in near(listed[s], centre, reach)]
            list(pool.map(lambda q: assets(*q), nodes))
            jobs.append((i, sites[i]["name"], own[i], nodes, data["origin"], odd))
    jobs.sort(key=lambda job: -len(job[2]))
    with ProcessPoolExecutor(5) as pool:
        out = [s for sides in pool.map(draw, jobs) for s in sides]
    file = WORK / "public" / "sides.json"
    if file.exists():
        out += [s for s in json.loads(file.read_text())
                if ("/odd" in s["key"]) != odd
                or only and int(s["key"].split("/")[0]) not in only]
    out.sort(key=lambda s: (int(s["key"].split("/")[0]), s["key"]))
    file.write_text(json.dumps(out))
    print(len(out), "sides of", len({s["name"] for s in out}), "buildings")


def panes(kind, l, r, sill, heads, across=None, down=None):
    """An opening as draw.mjs has them: a glass wall is a grid of windows, and
    those along a sloping top are each as tall as they can be."""
    if kind != "c":
        return [(kind, l, r, sill, min(heads))]
    cols = max(1, round((r - l) / (across or PANE[0])))
    rows = max(1, round((max(heads) - sill) / (down or PANE[1])))
    wide, tall = (r - l + MULLION) / cols, (max(heads) - sill + MULLION) / rows
    out = []
    for i in range(cols):
        left, right = l + i * wide, l + (i + 1) * wide - MULLION
        top = min(np.interp([left, right], [l, r], heads))
        for k in range(rows):
            low, high = sill + k * tall, sill + (k + 1) * tall - MULLION
            # What's left under the slope goes to the pane below.
            if k + 1 == rows or top - (high + MULLION) < 0.5:
                high = top if high > top or k + 1 < rows else high
            if high - low > 0.35:
                out.append(("p", left, right, low, high))
            if high >= top - 0.01:
                break
    return out


def readings(file=READINGS):
    """Each side that was looked at, and what was seen on it."""
    out = {}
    for number, line in enumerate(file.read_text().splitlines(), 1):
        line = line.split("#")[0].strip()
        if not line:
            continue
        key, kind, *rest = line.split()
        seen = out.setdefault(key, [])
        if kind == "blank":
            continue
        try:
            l, tops, r, b = rest[0].split(",")
            l, r, b = float(l), float(r), float(b)
            tops = [float(v) for v in tops.split("/")]
            tops = tops * 2 if len(tops) == 1 else tops
            size = [float(v) for v in rest[1:]]
            if (kind not in ("w", "d", "g", "v", "c") or r <= l
                    or len(tops) != 2 or b <= max(tops)):
                raise ValueError
        except (ValueError, IndexError):
            sys.exit(f"{file.name}:{number}: {line}")
        seen.append((kind, l, tops, r, b, *size))
    return out


def take_in():
    walls = json.loads((WORK / "public" / "walls.json").read_text())["walls"]
    sides = {s["key"]: s for s in json.loads((WORK / "public" / "sides.json").read_text())}
    items, lost = {}, 0
    for key, seen in readings().items():
        side = sides[key]
        number, letter = key.split("/")
        which = np.load(SIDES / f"{int(number):03}-{letter}.npz")["which"]
        spans, marks, order = {}, {}, np.array(side["order"])
        for m in side["members"]:
            t = np.array(walls[m]["triangles"])
            u = t[:, :, [0, 2]] @ side["right"] - side["left"]
            spans[m] = u.min(), u.max()
            marks[m] = np.isin(which, np.flatnonzero(order == m) + 1)
            # One that's behind others wasn't looked at.
            flat = np.stack([u, t[:, :, 1]], -1)
            (ax, ay), (bx, by) = np.moveaxis(flat[:, 1:] - flat[:, :1], 0, -1)
            area = np.abs(ax * by - ay * bx).sum() / 2
            if marks[m].sum() > SHOWN * area * COARSE ** 2:
                items.setdefault(m, [])
        for kind, l, t, r, b, *size in seen:
            hung = False
            for m in side["members"]:
                u0, u1 = spans[m]
                if u1 - u0 < 0.3:
                    continue
                low, high = max(l, u0), min(r, u1)
                heads = np.interp([low, high], [l, r], t)
                part = marks[m][int(max(t) * COARSE):max(int(b * COARSE), int(max(t) * COARSE) + 1),
                                int(low * COARSE):max(int(high * COARSE), int(low * COARSE) + 1)]
                if high - low < min(SLIVER, 0.6 * (r - l)) or not part.size:
                    continue
                if part.mean() < SHOWN:
                    continue
                # The wall can stand at an angle to the side.
                stretch = 1 / np.dot(walls[m]["normal"], [-side["right"][1], side["right"][0]])
                top = side["top"] + walls[m]["lift"] - side["raised"]
                for k, left, right, sill, head in panes(
                        kind, (low - u0) * stretch, (high - u0) * stretch, top - b, top - heads, *size):
                    item = dict(kind=k, left=round(left, 3), right=round(right, 3),
                                sill=round(sill, 3), head=round(head, 3))
                    if k == "v":
                        item["posts"] = 0 if right - left < 3.7 else max(1, round((right - left) / 2.7) - 1)
                    items.setdefault(m, []).append(item)
                hung = True
            lost += not hung
    out = [dict(tile=walls[m]["tile"], corners=walls[m]["corners"], items=own)
           for m, own in items.items()]
    (WORK / "public" / "openings.json").write_text(json.dumps(out))
    print(sum(len(w["items"]) for w in out), "openings on", len(out), "walls,",
          lost, "on none")


COLOURS = dict(w="#3f3", c="#0ff", d="#fa0", g="#f0f", v="#ff0")


def check(only, file=READINGS):
    """What was read, over what it was read from, a few sites to a sheet."""
    checks = WORK / "public" / "checks"
    checks.mkdir(exist_ok=True)
    held, x, y, deep, count = Image.new("RGB", (1560, 1560)), 0, 0, 0, 0

    def save():
        path = checks / f"{Path(file).stem}-{count}.png"
        held.crop(held.getbbox()).save(path)
        print(path)

    for key, seen in readings(file).items():
        number, letter = key.split("/")
        if only and int(number) not in only:
            continue
        picture = Image.open(SIDES / f"{int(number):03}-{letter}.png").convert("RGB")
        w = np.load(SIDES / f"{int(number):03}-{letter}.npz")["which"].shape[1] / COARSE
        zoom = min(LARGEST * PPM, (WIDEST - 50) / w)
        draw = ImageDraw.Draw(picture)
        for kind, l, tops, r, b, *size in seen:
            for _, L, R, low, high in panes(kind, l, r, -b, [-t for t in tops], *size):
                draw.rectangle((25 + L * zoom, 40 - high * zoom, 25 + R * zoom, 40 - low * zoom),
                               outline=COLOURS[kind], width=2)
        picture.thumbnail((770, 1000))
        if x + picture.width > 1560:
            x, y, deep = 0, y + deep + 6, 0
        if y + picture.height > 1560:
            save()
            held, x, y, deep, count = Image.new("RGB", (1560, 1560)), 0, 0, 0, count + 1
        held.paste(picture, (x, y))
        x, deep = x + picture.width + 10, max(deep, picture.height)
    save()


if __name__ == "__main__":
    asked = sys.argv[1:]
    sites = {int(v) for v in asked if v.isdigit()}
    files = [Path(v) for v in asked if v.endswith(".txt")]
    if asked[:1] == ["take"]:
        take_in()
    elif asked[:1] == ["check"]:
        check(sites, *files)
    else:
        lay_out(sites, odd="odd" in asked)

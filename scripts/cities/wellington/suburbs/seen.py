"""Where the suburbs' paths and drives really run, and how wide and how pale
they are, off LINZ's aerial photo of 2025. OpenStreetMap has them (osm.py), but
by hand and off older photos, so many are a few metres out. It seldom says how
wide one is, and the terrain has the drives as a soft dark line, 4 m wide.

Each is cut into lengths, and each length is averaged along itself, as
scripts/gardens/streets.py does the streets: cars, shrubs and paint drop out, and
what runs all the way along is left. Where that's a strip of paving or bare
ground near the line, it's what was mapped. One that can't be seen for trees is
moved as far as it is on either side of them. What's grass all along isn't laid.

  .venv-terrain/bin/python -I scripts/cities/wellington/suburbs/seen.py [--near E,N,METRES]

Run after collect.py. Writes .cache/suburbs/seen.json for ground.py: each way's
line down the middle of what's there, half its width at every corner, m, its
albedo if it's a drive, and how far along it there's nothing. --near is metres
east and north of the waterfront's origin, for a look at a few: it goes in
seen-near.json. The lot takes the best part of an hour. If it's stopped, it
starts again from where it was, and if nothing's changed since the last time it
leaves it at that."""

import hashlib
import json
import os
import pickle
import sys
import warnings
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from itertools import chain
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[2] / "gardens")]

import ground  # noqa: E402
import numpy as np  # noqa: E402
import osm  # noqa: E402
import photos  # noqa: E402
import shapely as g  # noqa: E402
from detect import window  # noqa: E402
from rasterio.features import rasterize  # noqa: E402
from rasterio.transform import from_origin  # noqa: E402
from scipy import ndimage  # noqa: E402
from where import suburbs_at  # noqa: E402

OUT = osm.ROOT / ".cache/suburbs/seen.json"
# A worker takes over 1 GB, so there's one. What it's seen is kept every so many squares.
WORKERS, EVERY = 1, 25
# A square of photo that's read at once and what's round it, m.
TILE, MARGIN = 512, 24
PIXEL = photos.FINE
# A length that's averaged, how far to the next, how far its middle can be off
# the line, and how narrow and wide it is, m.
SORTS = {"drive": (14, 6, 2.5, 2.4, 9), "path": (10, 4, 3.2, 0.6, 3.6)}
REACH = 8
# A track's verges are often as bare as it is: how wide it can be with them, m.
WORN = 4.6
# What's likelier than this to be paved is, and for this far out it isn't, m.
HARD, VERGE = 0.5, 0.45
# Lidar over this is a tree or a roof over it, m.
OVER = 1.5
# How wide each sort of drive is when none of it can be seen, m.
USUAL = {"parking_aisle": 5.5, "alley": 3, "driveway": 3, "drive-through": 3.2}
# The albedos of a drive: fresh seal, and clean concrete.
DARKEST, PALEST = 0.065, 0.21
# How near a way's other lengths have to be to what one of them says, m.
AGREED = 0.7
# This many lengths of grass in a row, and there's no path there.
GRASS = 3
# Soil's red to its green, and how light it is at the least.
BROWN, DIM = 0.985, 0.2
# How far past what was seen it's still as far off, and where it isn't at all, m.
SURE, UNSURE = 20, 60
# What's moved at a junction is moved less and less for this far from it, m.
EASED = 6


def grounds():
    """Where a drive is a public place's, and not a house's."""
    wanted = {
        "amenity": {"school", "college", "university", "kindergarten", "grave_yard", "community_centre"},
        "leisure": {"park", "sports_centre", "golf_course", "nature_reserve", "stadium", "pitch", "track"},
        "landuse": {"cemetery", "recreation_ground", "village_green"},
    }
    found = [
        osm.shape(item) for name in ("parks", "grounds") for item in osm.elements(name)
        if item["type"] != "node" and any(item["tags"].get(key) in kinds for key, kinds in wanted.items())
    ]
    return [own for own in found if not own.is_empty and own.area]


def ways():
    """Each way that's laid: its sort, its tags and its line. A house's own drive
    is the frontage pass's (scripts/traffic/wellington/frontage.py)."""
    public = g.STRtree(grounds())
    for way, tags, line, still in osm.paths():
        if still:
            continue
        if tags["highway"] == "service":
            if not osm.outdoors(tags) or tags.get("bridge") not in (None, "no") or tags.get("area") == "yes":
                continue
            if tags.get("surface") in ("grass", "metal"):
                continue
            sort = "drive"
        elif ground.walked(tags, line):
            sort = "path"
        else:
            continue
        middle = line.interpolate(0.5, normalized=True)
        if tags.get("service") == "driveway" and not len(public.query(middle, predicate="within")):
            continue
        # One that leaves the centre, or the city, is laid for as far as it's in a suburb.
        places = np.array([line.coords[0], middle.coords[0], line.coords[-1]])
        if line.length > 3 and any(suburbs_at(places + osm.ORIGIN)):
            yield way, sort, tags, line


def fixed():
    """Where the stairs and the bridges end, and what's been put where it is by
    hand: nothing that meets one moves."""
    for _, tags, line, still in osm.paths():
        if still or tags["highway"] == "steps" or tags.get("bridge") not in (None, "no"):
            yield from np.array(line.coords)[[0, -1]]


def along(line):
    """Places a metre apart down a line, and which way is left of it."""
    at = np.arange(0.5, line.length)
    xy = g.get_coordinates(g.line_interpolate_point(line, at))
    ahead = g.get_coordinates(g.line_interpolate_point(line, np.minimum(at + 2, line.length)))
    ahead -= g.get_coordinates(g.line_interpolate_point(line, np.maximum(at - 2, 0)))
    ahead /= np.linalg.norm(ahead, axis=1, keepdims=True).clip(1e-6)
    return xy, ahead[:, ::-1] * [-1, 1]


def runs(solid, known, offsets):
    """Each strip that's paved across a length, from its right to its left: none
    for an edge that can't be seen. A crack or a tuft isn't an edge."""
    gap = round(VERGE / PIXEL)
    filled = ndimage.binary_closing(np.pad(solid, gap), np.ones(gap, bool))[gap:-gap]
    marks, count = ndimage.label(filled)
    for k in range(1, count + 1):
        at = np.flatnonzero(marks == k)
        a, b = at[0], at[-1]
        yield (
            offsets[a] - PIXEL / 2 if a and known[a - 1] else np.nan,
            offsets[b] + PIXEL / 2 if b < len(offsets) - 1 and known[b + 1] else np.nan,
            offsets[a], offsets[b],
        )


def nearest(sort, soil, middle, seen, offsets):
    """The strip that's most likely what was mapped: right and left edges."""
    _, _, astray, narrowest, widest = SORTS[sort]
    best = None
    for right, left, a, b in runs(np.nan_to_num(middle) > HARD, seen, offsets):
        off = max(a, -b, 0)
        if off > astray:
            continue
        if sort == "path":
            # It has to be a path: a yard's or a bank's edge isn't one.
            wide = left - right
            if not narrowest <= wide <= (WORN if soil else widest) or abs(left + right) / 2 > astray:
                continue
        elif b - a < 1.5:
            continue
        if best is None or off < best[0]:
            best = off, right, left
    return best and best[1:]


def look(job):
    """What the photo has of some ways' lengths: the way, how far along it, its
    edges, how pale it is, how much was seen, and if that was all grass."""
    west, south, items = job
    left, top = west - MARGIN, south + TILE + MARGIN
    size = round((TILE + 2 * MARGIN) / PIXEL)
    rgb = photos.colours(left, top, size, PIXEL).astype(np.float32)
    if not rgb.any():
        return []
    hard = window(left, top, size, PIXEL)[1]
    red, green, blue = rgb / 255
    grassy = (2 * green - red - blue > 0.06) & (green > red * 1.02)
    light = 0.2126 * red + 0.7152 * green + 0.0722 * blue
    albedo = np.where(light > 0.04045, ((light + 0.055) / 1.055) ** 2.4, light / 12.92)
    # Every sheet's its own exposure: its streets are as the scene has them.
    shade = photos.shade(rgb, PIXEL)
    corner = np.array([left, top - size * PIXEL]) - osm.ORIGIN
    street = ground.over(ground.streets(), g.box(*corner, *(corner + size * PIXEL))).buffer(-1)
    scale = 0.48
    if not street.is_empty:
        place = from_origin(corner[0], corner[1] + size * PIXEL, PIXEL, PIXEL)
        on = rasterize([(street, 1)], albedo.shape, transform=place, dtype=np.uint8) > 0
        own = albedo[on & ~shade & rgb.any(axis=0)]
        if len(own) > 8000:
            scale = 0.088 / np.median(own)
    hidden = ~rgb.any(axis=0) | (photos.lidar(left, top, size, size, PIXEL) > OVER)
    # Nobody's read the ground far from any building: what isn't green there is
    # bare. Nor is a worn track always as hard as paving.
    coarse = ndimage.uniform_filter((hard[::8, ::8] > 0).astype(np.float32), 21) > 0.01
    read = np.kron(coarse, np.ones((8, 8), bool))[:size, :size]
    paved = np.where(read & grassy, np.minimum(hard, 0.4), np.where(read, hard, np.where(grassy, 0, 0.8)))
    # Scrub's seldom green enough to be grass, but it's never as brown as soil.
    worn = np.where(grassy | (red < green * BROWN) | (light < DIM), 0, 1)
    dark = shade & (paved < HARD)
    offsets = np.arange(-REACH, REACH + 0.01, PIXEL)
    found = []
    for way, sort, soil, t, xy, out in items:
        at = xy[:, None] + out[:, None] * offsets[None, :, None]
        row = ((top - at[..., 1]) / PIXEL).astype(int).clip(0, size - 1)
        column = ((at[..., 0] - left) / PIXEL).astype(int).clip(0, size - 1)
        own = np.where((hidden | dark)[row, column], np.nan, (worn if soil else paved)[row, column])
        seen = np.isfinite(own).mean(axis=0) > 0.3
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            middle = np.where(seen, np.nanmean(own, axis=0), np.nan)
        sides = nearest(sort, soil, middle, seen, offsets)
        pale = np.nan
        if sides and sort == "drive":
            # Well inside its edges, and out of the shade.
            a, b = (np.nan_to_num(v, nan=w) for v, w in zip(sides, (-1.5, 1.5)))
            inside = (offsets > a + 0.3) & (offsets < b - 0.3)
            tones = albedo[row, column][:, inside][~(hidden | shade)[row, column][:, inside]]
            if len(tones) > 60:
                pale = np.median(tones) * scale
        core = abs(offsets) < SORTS[sort][2]
        known = seen[core].mean()
        grass = known > 0.9 and np.nanmax(middle[core]) < 0.3
        found.append((way, t, *(sides or (np.nan, np.nan)), pale, known, grass))
    return found


def smoothed(t, v, otherwise, fades=False):
    """A number that's known in places, all the way along: one that fades is
    less and less so the further it is from where it's known."""
    known = np.isfinite(v)
    if not known.any():
        return np.full(len(t), float(otherwise))
    if fades:
        far = abs(t[:, None] - t[known]).min(axis=1)
        v = np.where(far > UNSURE, 0, v)
        known |= far > UNSURE
    own = ndimage.median_filter(np.interp(t, t[known], v[known]), 5, mode="nearest")
    return ndimage.gaussian_filter1d(own, 1, mode="nearest")


def agreed(v):
    """What's like what's known on either side of it, or none."""
    own = np.full(len(v), np.nan)
    for i in np.flatnonzero(np.isfinite(v)):
        near = v[max(0, i - 2) : i + 3]
        near = near[np.isfinite(near)]
        if len(near) >= min(3, len(v)) and (abs(near - v[i]) < AGREED).mean() > 0.6:
            own[i] = v[i]
    return own


def measured(sort, tags, rows):
    """How far left of its line a way is and half its width, each length, its
    albedo, and how far along it it's grass: or none if there isn't one."""
    t, right, left, pale, known, grass = np.array(rows, float).T
    _, _, astray, narrowest, widest = SORTS[sort]
    across, middle = left - right, (left + right) / 2
    if sort == "path":
        middle = agreed(middle)
        across = np.where(np.isfinite(middle), across, np.nan)
        enough = np.isfinite(across).sum() >= 2
        wide = float(np.nanmedian(across)) if enough else None
        half = np.full(len(t), wide / 2 if wide else np.nan)
        # Turf that's laid is green as well, and there's often a path round it.
        paved = ground.SURFACES.get(tags.get("surface"), ground.SOIL) is not ground.SOIL
        return t, smoothed(t, middle, 0, True), half, None, [] if paved else gaps(t, grass > 0)
    seen = known > 0.5
    usual = USUAL.get(tags.get("service"), 4)
    try:
        usual = float(tags.get("width", "").replace("m", "").strip())
    except ValueError:
        if np.isfinite(across).sum() >= max(2, len(t) * 0.15):
            usual = float(np.nanmedian(across))
    usual = float(np.clip(usual, narrowest, widest))
    fits = abs(across - usual) < max(0.3 * usual, 1)
    half = smoothed(t, np.where(fits, across / 2, np.nan), usual / 2)
    # One edge says where its middle is too.
    middle = np.where(fits, middle, np.nan)
    middle = np.where(np.isnan(across) & np.isfinite(left), left - usual / 2, middle)
    middle = np.where(np.isnan(across) & np.isfinite(right), right + usual / 2, middle)
    middle = smoothed(t, np.where(abs(middle) < astray, middle, np.nan), 0, True)
    light = float(np.nanmedian(pale)) if np.isfinite(pale).any() else None
    light = light and round(float(np.clip(light, DARKEST, PALEST)), 4)
    return t, middle, half, light, gaps(t, (grass > 0) & seen)


def gaps(t, grass):
    """From where to where there's nothing: three lengths of it or more."""
    marks, count = ndimage.label(grass)
    out = []
    for k in range(1, count + 1):
        at = np.flatnonzero(marks == k)
        if len(at) >= GRASS or len(at) == len(t):
            a = 0 if at[0] == 0 else (t[at[0]] + t[at[0] - 1]) / 2
            b = 1e5 if at[-1] == len(t) - 1 else (t[at[-1]] + t[at[-1] + 1]) / 2
            out.append([round(float(a), 1), round(float(b), 1)])
    return out


def joined(known, moved):
    """Each way where it was seen to be, and still meeting the ones it met."""
    key = lambda p: tuple(np.round(p, 2))
    still = {key(p) for p in fixed()}
    met = defaultdict(list)
    lines = {}
    for way, (sort, _, line) in known.items():
        if way not in moved:
            t, middle = np.array([0.5]), np.zeros(1)
        else:
            t, middle = moved[way][:2]
        xy, out = along(line)
        at = np.arange(0.5, line.length)
        corners = np.array(line.coords)
        own = np.array([0, *(line.project(g.Point(p)) for p in corners[1:-1]), line.length])
        side = lambda s: np.stack([np.interp(s, at, out[:, k]) for k in (0, 1)], axis=-1)
        shift = lambda s, side=side, t=t, middle=middle: side(s) * np.interp(s, t, middle)[..., None]
        lines[way] = own, corners, shift
        for i, p in enumerate(corners):
            # One that goes through says more than one that ends there.
            met[key(p)].append((1 if i in (0, len(corners) - 1) else 9, shift(own[i])))
    for way, (own, corners, shift) in lines.items():
        sort, tags, line = known[way]
        t = moved[way][0] if way in moved else own
        stops = np.unique(np.r_[own, t].round(1).clip(0, line.length))
        xy = g.get_coordinates(g.line_interpolate_point(line, stops))
        by = shift(stops)
        for end, p in ((0, corners[0]), (line.length, corners[-1])):
            share, to = zip(*met[key(p)])
            to = np.zeros(2) if key(p) in still else np.average(to, axis=0, weights=share)
            ease = (1 - abs(stops - end) / min(EASED, line.length / 2)).clip(0)
            by = by + (to - shift(end)) * ease[:, None]
        half, pale, bare = moved[way][2:] if way in moved else (np.full(len(t), np.nan), None, [])
        half = np.interp(stops, t, half)
        path = g.LineString(xy + by)
        yield {
            "id": way, "sort": sort, "path": (xy + by).round(2).tolist(),
            "half": None if np.isnan(half).any() else half.round(2).tolist(),
            "pale": pale, "gone": bare, "at": stops.tolist(),
        } if path.length > 1 else None


def main():
    ground.others()
    near = list(map(float, sys.argv[2].split(","))) if "--near" in sys.argv else None
    known = {
        way: (sort, tags, line) for way, sort, tags, line in ways()
        if not near or line.distance(g.Point(near[:2])) < near[2]
    }
    jobs = defaultdict(list)
    for way, (sort, tags, line) in known.items():
        long, step = SORTS[sort][:2]
        made = ground.SURFACES.get(tags.get("surface"), ground.WAYS.get(tags["highway"], (0, 0))[1])
        soil = sort == "path" and made in (ground.SOIL, ground.GRAVEL)
        xy, out = along(line)
        for t in np.unique(np.minimum(np.arange(step / 2, line.length + step / 2, step), line.length - 0.5)):
            part = slice(max(0, int(t - long / 2)), int(t + long / 2) + 1)
            if len(xy[part]):
                place = xy[part] + osm.ORIGIN
                i, j = np.floor(place.mean(axis=0) / TILE).astype(int)
                jobs[i, j].append((way, sort, soil, t, place, out[part]))
    jobs = [(i * TILE, j * TILE, items) for (i, j), items in sorted(jobs.items())]
    print(len(known), "ways in", len(jobs), "squares", flush=True)
    # It takes the best part of an hour, so what's been seen is kept as it goes, and picked up again if
    # the run is stopped. Only if the same squares are asked of the same code, though.
    part = OUT.with_name("seen-near.part" if near else "seen.part")
    asked = hashlib.sha256(Path(__file__).read_bytes() + pickle.dumps(jobs)).hexdigest()
    last = OUT.with_name("seen.asked")
    if not near and OUT.exists() and last.exists() and last.read_text() == asked:
        return print("as it was")
    done = []
    if part.exists():
        was, done = pickle.loads(part.read_bytes())
        done = done if was == asked else []
        print("starting from square", len(done), flush=True)
    with ProcessPoolExecutor(WORKERS) as pool:
        for found in pool.map(look, jobs[len(done):]):
            done.append(found)
            if len(done) % EVERY == 0:
                new = part.with_suffix(".new")
                new.write_bytes(pickle.dumps((asked, done)))
                new.replace(part)
                print(len(done), flush=True)
    rows = defaultdict(list)
    for way, *row in chain.from_iterable(done):
        rows[way].append(row)
    moved = {way: measured(*known[way][:2], sorted(own)) for way, own in rows.items()}
    found = [own for own in joined(known, moved) if own]
    (OUT.with_name("seen-near.json") if near else OUT).write_text(json.dumps(found))
    part.unlink(missing_ok=True)
    if not near:
        last.write_text(asked)
    for sort in SORTS:
        own = [moved[way] for way, (s, _, _) in known.items() if s == sort and way in moved]
        if own:
            off = np.concatenate([abs(a[1]) for a in own])
            wide = [2 * np.median(a[2]) for a in own if np.isfinite(a[2]).all()]
            print(
                len(own), sort + "s: off by", np.percentile(off, [50, 75, 90, 98]).round(1), "m; as wide as",
                np.percentile(wide, [10, 50, 90]).round(1) if wide else None, "m;", sum(bool(a[4]) for a in own), "part grass",
            )


if __name__ == "__main__":
    main()

"""What's laid on the ground in the suburbs: car parks, paths, courts, their
lines, and what's in the parks' own plans, cut up to lie on the terrain.

  .venv-terrain/bin/python -I scripts/cities/wellington/suburbs/ground.py [suburb…]

OpenStreetMap has where they are (osm.py), and LINZ's aerial photo of 2025 how
pale. A plan (<suburb>/plans/*.json, as plans.ts has them) goes over that, or
takes its place. The streets' seal and footpaths are left out: they're
drawn already. The drives of schools, parks and yards aren't, and those are laid
as wide as the photo has them, and the paths where it has them (seen.py).

Writes <suburb>/ground.bin for ./ground.ts to stand on what's drawn: for each tile
its column and row and how many greys there are, and for each of those whether
it's a line, the grey, the squares it fills, and the corners of the triangles
that fill the rest, in centimetres from the one before. A corner of a triangle is
how far back it is from the next new one. Then the courts that are mapped to
<suburb>/courts.json for what's on them (./courts.ts).
"""

import gzip
import json
import math
import struct
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
import shapely as g
from scipy import ndimage

HERE = Path(__file__).resolve().parent
for folder in (HERE, HERE.parents[2] / "gardens"):
    sys.path.insert(0, str(folder))
# Last, as what's here goes by the same names.
sys.path.append(str(HERE.parents[2] / "traffic/wellington"))

import courts  # noqa: E402
import osm  # noqa: E402
import photos  # noqa: E402
from where import LIST, suburbs_at  # noqa: E402

STREETS = osm.ROOT / ".cache/traffic/wellington"
CITY = np.array([1748000, 5428000])
# Where the paths and drives are, as seen.py has them.
SEEN = osm.ROOT / ".cache/suburbs/seen.json"
# What's drawn of the streets past the council's survey, kept for the workers.
OTHERS = osm.ROOT / ".cache/suburbs/streets.wkb"
# A detail tile's side, and the terrain's finest squares, m. Both are counted
# from the middle of the city.
TILE, CELL = 512, 2
GROUND, LINE = 0, 1

# Albedos, as the streets' seal is 0.088: the least, the usual and the most.
ASPHALT, CONCRETE, GRAVEL, SOIL, TIMBER, RUBBER = (
    (0.065, 0.085, 0.115), (0.11, 0.15, 0.21), (0.1, 0.13, 0.18), (0.09, 0.125, 0.19),
    (0.08, 0.11, 0.14), (0.05, 0.085, 0.16),
)
SURFACES = {
    "asphalt": ASPHALT, "chipseal": ASPHALT, "concrete": CONCRETE, "concrete:plates": CONCRETE,
    "paving_stones": CONCRETE, "sett": CONCRETE, "bricks": CONCRETE, "cobblestone": CONCRETE,
    "gravel": GRAVEL, "fine_gravel": GRAVEL, "compacted": GRAVEL, "pebblestone": GRAVEL,
    "dirt": SOIL, "ground": SOIL, "earth": SOIL, "unpaved": SOIL, "sand": GRAVEL, "dirt/sand": SOIL,
    "wood": TIMBER, "rubber": RUBBER, "woodchips": RUBBER, "tartan": RUBBER, "artificial_turf": RUBBER,
    "paved": ASPHALT, "acrylic": RUBBER,
}
# How wide a way is that doesn't say, m, and what it's likely to be made of.
WAYS = {
    "footway": (1.8, ASPHALT), "path": (1.2, SOIL), "cycleway": (2.6, ASPHALT),
    "track": (2.6, SOIL), "pedestrian": (3.5, ASPHALT),
}
# A path that's only been worn is no wider than this, if it doesn't say, m.
TRODDEN = 1
# The streets step draws these, and the photos' survey the drives.
DRAWN = {"sidewalk", "crossing", "traffic_island", "access_aisle"}
WHITE = 0.42
# A bay's line, and how long a stretch of path goes to one suburb, m, and of a
# drive.
BAY, STRETCH, DRIVE = 0.1, 40, 20
# A plan with this much of a stretch of drive has the drive in it.
TRACED = 0.5
# Mapped ground with less than this of a court's own size isn't that court. A
# school's netball ones are often smaller than the game's.
SMALL = {"netball": 0.6, "bowls": 0, "nets": 0}
# The least there is past a court's lines, at both ends and both sides of it, m.
RUN = 6, 3.6


def sports(tags):
    """Which court a pitch is, as courts.py has them."""
    names = {
        "tennis": "tennis", "netball": "netball", "basketball": "basketball", "futsal": "futsal",
        "volleyball": "volleyball", "beachvolleyball": "volleyball", "four_square": "foursquare",
        "field_hockey": "hockey", "soccer": "football", "football": "football", "rugby": "rugby",
        "rugby_union": "rugby", "rugby_league": "league", "cricket": "cricket", "bowls": "bowls",
        "croquet": "croquet", "cricket_nets": "nets",
    }
    return next((names[own] for own in tags.get("sport", "").split(";") if own in names), None)


def turned(ring):
    """A rectangle's middle, its sides, the long one first, and its turn."""
    a, b, c = np.array(ring.exterior.coords)[:3]
    one, two = b - a, c - b
    if np.hypot(*one) < np.hypot(*two):
        one, two = two, one
    turn = math.degrees(math.atan2(one[1], one[0])) % 180
    middle = np.array(ring.centroid.coords[0])
    return middle, (np.hypot(*one), np.hypot(*two)), turn


def mapped_courts():
    for item in osm.elements("parks"):
        tags = item["tags"]
        if tags.get("leisure") != "pitch" or not osm.outdoors(tags):
            continue
        ground = osm.shape(item)
        kind = sports(tags)
        if kind is None or ground.area < 12:
            continue
        middle, (long, wide), turn = turned(ground.minimum_rotated_rectangle)
        # A lot of them are of all there is to play on, and not the one court.
        if ground.area < long * wide * 0.8 and kind not in ("bowls", "cricket"):
            continue
        grass = tags.get("surface") == "grass"
        if kind == "cricket" and wide > 6:
            long, wide = courts.LINES["cricket"]
            turn = 90
            if ground.area > 2000:
                continue
        x, y = courts.LINES[kind]
        if kind in ("football", "rugby", "league", "hockey") and long < 30:
            continue
        # Several side by side mapped as one, or one with its run-offs.
        rows = max(1, round(wide / (y * 1.55))) if kind in ("tennis", "netball", "basketball") else 1
        ends = 1
        if rows == 1 and long > 2.1 * y and wide > 0.85 * x:
            # They lie across it.
            ends = max(1, round(long / (y * 1.55)))
            turn, long, wide = (turn + 90) % 180, wide, long
            rows, ends = ends, 1
        along = np.array([-math.sin(math.radians(turn)), math.cos(math.radians(turn))])
        for i in range(rows):
            at = middle + along * wide * ((i + 0.5) / rows - 0.5)
            own = {"kind": kind, "at": at.round(2).tolist(), "turn": round(turn, 1)}
            if kind not in courts.FIELDS:
                sides = long, wide / rows
                fit = min(sides[0] / x, sides[1] / y)
                if fit < SMALL.get(kind, 0.8):
                    # Too small to be one: a hoop in a yard, or the kind's wrong.
                    if kind == "basketball":
                        own["kind"] = "halfcourt"
                    else:
                        own["plain"] = own["empty"] = True
                elif sides[0] < x + 2 and sides[1] < y + 2 and kind in courts.GROUND:
                    # It's drawn round its lines, and there's ground outside them.
                    sides = x + RUN[0], y + RUN[1]
                own["size"] = [round(float(v), 2) for v in sides]
            elif kind in ("football", "rugby", "league"):
                own["size"] = [round(float(min(long, x)), 1), round(float(min(wide, y)), 1)]
            if grass and kind not in courts.FIELDS:
                own["grass"] = True
            # Most are only marked in winter: a plan says where the photo has lines.
            if kind in courts.FIELDS:
                own["plain"] = True
            yield own


def stretches(line, longest=STRETCH):
    """A line in lengths short enough to be in one suburb."""
    count = max(1, math.ceil(line.length / longest))
    ends = np.linspace(0, line.length, count + 1)
    return [g.ops.substring(line, a, b) for a, b in zip(ends, ends[1:])] if count > 1 else [line]


def width(tags, usual):
    try:
        own = float(tags.get("width", "").replace("m", "").strip())
        return own if 0.5 <= own <= 12 else usual
    except ValueError:
        return usual


def walked(tags, line):
    """Whether a way's one of the paths that are laid."""
    way = tags["highway"]
    if way not in WAYS or not osm.outdoors(tags) or tags.get("bridge") not in (None, "no"):
        return False
    if tags.get("footway") in DRAWN or tags.get("cycleway") in DRAWN or tags.get("surface") == "grass":
        return False
    # A jetty's over the water. What's laid is the ground, and that's the bottom.
    if tags.get("man_made") == "pier":
        return False
    return tags.get("area") != "yes" and not (way == "pedestrian" and line.is_ring)


@lru_cache(1)
def measured():
    """Where the photo has the paths and drives, off seen.py."""
    return json.loads(SEEN.read_text()) if SEEN.exists() else []


def kept(own, length):
    """From where to where a way's laid: not where the photo has grass."""
    at = 0
    for a, b in own["gone"] if own else []:
        # It's that far along the line as it was mapped.
        a, b = (np.interp(v, own["at"], np.linspace(0, length, len(own["at"]))) for v in (a, b))
        if a - at > 1:
            yield at, a
        at = b
    if length - at > 1:
        yield at, length


def mapped():
    """Every car park, path, court and playground: how it's stacked, what it's
    made of, the ground it's on, and if it goes on a line."""
    for item in osm.elements("grounds"):
        tags = item["tags"]
        if tags.get("amenity") == "parking" and osm.outdoors(tags):
            if tags.get("parking", "surface") in ("surface", "carports"):
                ground = osm.shape(item)
                if ground.area > 30:
                    yield 0, SURFACES.get(tags.get("surface"), ASPHALT), ground
        elif tags.get("highway") == "pedestrian" and osm.outdoors(tags):
            ground = osm.shape(item)
            if ground.area > 10 and tags.get("surface") != "grass":
                yield 1, SURFACES.get(tags.get("surface"), CONCRETE), ground
    seen = {own["id"]: own for own in measured() if own["sort"] == "path"}
    for way, tags, line, _ in osm.paths():
        if not walked(tags, line):
            continue
        usual, made = WAYS[tags["highway"]]
        made = SURFACES.get(tags.get("surface"), made)
        # One that's only been worn is as wide as who goes along it.
        usual = min(usual, TRODDEN) if made is SOIL and tags["highway"] != "track" else usual
        own = seen.get(way)
        if own:
            line = g.LineString(own["path"])
            usual = 2 * own["half"][0] if own["half"] else usual
        for a, b in kept(own, line.length):
            for part in stretches(g.ops.substring(line, a, b)):
                yield 1, made, part.buffer(width(tags, usual) / 2, quad_segs=3, cap_style="round")
    for item in osm.elements("parks"):
        tags = item["tags"]
        if tags.get("leisure") == "playground" and osm.outdoors(tags) and item["type"] != "node":
            yield 2, None, osm.shape(item)


def drives():
    """What each stretch of the service roads is made of, and its ground. Where
    there's a car park that's over them."""
    lots = [shape for order, _, shape in mapped() if order == 0]
    parks = g.STRtree(lots)
    for own in measured():
        # The ones past the photo's edge are farms' and the wind farm's, and stay as the terrain has them.
        if own["sort"] != "drive" or not own["half"]:
            continue
        line, half = g.LineString(own["path"]), np.array(own["half"])
        at = g.line_locate_point(line, g.points(own["path"]))
        made = (own["pale"],) * 3 if own["pale"] else ASPHALT
        for a, b in kept(own, line.length):
            stops = np.linspace(a, b, max(1, math.ceil((b - a) / DRIVE)) + 1)
            for start, end in zip(stops, stops[1:]):
                along = np.r_[start, at[(at > start + 0.05) & (at < end - 0.05)], end]
                # Each narrows or widens to the next, and they're round at a bend.
                discs = g.buffer(g.line_interpolate_point(line, along), np.interp(along, at, half), quad_segs=3)
                shape = g.union_all(g.convex_hull(g.union(discs[:-1], discs[1:])))
                near = parks.query(shape, predicate="intersects")
                if len(near):
                    shape = shape.difference(g.union_all([lots[i] for i in near]))
                if shape.area > 1:
                    yield made, shape.simplify(0.05)


def plans(suburb):
    return [json.loads(path.read_text()) for path in sorted((HERE / suburb / "plans").glob("*.json"))]


ring = lambda points: g.Polygon(points).buffer(0)
grey = lambda tone: int(tone[1:3], 16)


def shade(albedo):
    """An albedo as the grey that's painted, from 0 to 255."""
    return round(255 * (1.055 * albedo ** (1 / 2.4) - 0.055))


def others():
    """The streets the council's survey hasn't got, and the highways."""
    import regional

    shapes = [regional.streets()[1], g.from_wkb((STREETS / "highway.wkb").read_bytes())]
    OTHERS.write_bytes(g.to_wkb(g.multipolygons([part for own in shapes for part in g.get_parts(own)])))


@lru_cache(1)
def streets():
    """All of the streets' asphalt, and their footpaths back to what's behind
    them."""
    move = CITY - osm.ORIGIN
    seal = np.concatenate([
        g.get_parts(g.transform(g.from_wkb(path.read_bytes()), lambda xy: xy + move))
        for path in (STREETS / "seal.wkb", OTHERS) if path.exists()
    ])
    walks = np.load(STREETS / "walks.npz")
    xy, out, a, b = walks["xy"] + move, walks["normal"] * walks["end"][:, None], walks["a"], walks["b"]
    strips = g.polygons(np.stack([xy[a], xy[b], xy[b] + out[b], xy[a] + out[a]], axis=1))
    parts = np.concatenate([seal, strips])
    return parts, g.STRtree(parts)


def over(shapes, box):
    """What of a tree of shapes is in a box, as one."""
    parts, tree = shapes
    found = parts[tree.query(box, predicate="intersects")]
    return g.union_all(g.make_valid(g.clip_by_rect(found, *box.bounds))) if len(found) else g.Polygon()


class Photo:
    """How pale the ground is in the aerial photo, over one tile."""

    def __init__(self, box, seal):
        west, south, east, north = box.bounds
        self.west, self.north = west, north
        side = round((east - west) / photos.PIXEL)
        rgb = photos.colours(west + osm.ORIGIN[0], north + osm.ORIGIN[1], side, fetch=False)
        red, green, blue = rgb.astype(np.float32) / 255
        light = 0.2126 * red + 0.7152 * green + 0.0722 * blue
        self.albedo = np.where(light > 0.04045, ((light + 0.055) / 1.055) ** 2.4, light / 12.92)
        self.grass = (2 * green - red - blue > 0.06) & (green > red * 1.02)
        self.seen = rgb.any(axis=0) & ~photos.shade(rgb.astype(np.float32), photos.PIXEL)
        # As the streets are drawn: every sheet's its own exposure.
        street = self.albedo[self.within(seal.buffer(-1)) & self.seen]
        self.scale = 0.088 / np.median(street) if len(street) > 2000 else 0.48

    def within(self, shape):
        from rasterio.features import rasterize
        from rasterio.transform import from_origin

        if shape.is_empty:
            return np.zeros(self.albedo.shape, bool)
        return rasterize(
            [(shape, 1)], out_shape=self.albedo.shape, dtype=np.uint8,
            transform=from_origin(self.west, self.north, photos.PIXEL, photos.PIXEL),
        ).astype(bool)

    def look(self, shape):
        """How pale somewhere is, if it's seen, and how much of it's grass."""
        west, south, east, north = shape.bounds
        rows = slice(max(0, int((self.north - north) / photos.PIXEL)), int((self.north - south) / photos.PIXEL) + 1)
        columns = slice(max(0, int((west - self.west) / photos.PIXEL)), int((east - self.west) / photos.PIXEL) + 1)
        seen, grass, albedo = (own[rows, columns] for own in (self.seen, self.grass, self.albedo))
        if not seen.size:
            return None, 0
        height, across = seen.shape
        x = west + (np.arange(across) + 0.5) * photos.PIXEL
        y = north - (np.arange(height) + 0.5) * photos.PIXEL
        inside = g.contains_xy(shape, *np.meshgrid(x, y)) & seen
        if inside.sum() < 30:
            return None, 0
        bare = inside & ~grass
        return float(np.median(albedo[bare]) * self.scale) if bare.sum() > 20 else None, 1 - bare.sum() / inside.sum()


def toned(made, seen):
    low, usual, high = made
    own = usual if seen is None else float(np.clip(seen, low, high)) * 0.7 + usual * 0.3
    # In steps, so what's side by side can be joined.
    return round(shade(own) / 3) * 3


def cut(shape):
    """A shape cut along the terrain's own squares and their diagonals: the
    corners of the squares that are all in it, and the rest as triangles."""
    if shape.is_empty:
        return np.zeros((0, 2)), np.zeros((0, 3, 2))
    west, south, east, north = shape.bounds
    x = np.arange(math.floor(west / CELL), math.ceil(east / CELL)) * CELL
    y = np.arange(math.floor(south / CELL), math.ceil(north / CELL)) * CELL
    x, y = (own.ravel() for own in np.meshgrid(x, y))
    squares = g.box(x, y, x + CELL, y + CELL)
    g.prepare(shape)
    near = g.intersects(shape, squares)
    x, y, squares = x[near], y[near], squares[near]
    whole = g.contains_properly(shape, squares)
    corners = lambda *places: np.stack([np.c_[x + a * CELL, y + b * CELL] for a, b in places], axis=1)
    # From its south west corner to its north east one, as ../drape.ts.
    halves = corners((0, 1), (0, 0), (1, 1)), corners((1, 0), (1, 1), (0, 0))
    found = [np.zeros((0, 3, 2))]
    for half in halves:
        parts = g.get_parts(g.intersection(g.polygons(half[~whole]), shape))
        parts = parts[(g.get_type_id(parts) == 3) & (g.area(parts) > 1e-4)]
        if len(parts):
            pieces = g.get_parts(g.constrained_delaunay_triangles(parts))
            found.append(g.get_coordinates(pieces).reshape(-1, 4, 2)[:, :3])
    return np.c_[x, y][whole], np.concatenate(found)


def stack(layers, clear):
    """Each layer with what's over it, and what's clear of it, cut out."""
    found = []
    taken = clear
    for tone, shape in reversed(layers):
        own = shape.difference(taken) if not taken.is_empty else shape
        if own.area < 0.2:
            continue
        found.append((tone, own))
        taken = taken.union(own)
    return found


def by_tone(layers):
    tones = {}
    for tone, shape in layers:
        tones.setdefault(tone, []).append(shape)
    return sorted((tone, g.union_all(shapes)) for tone, shapes in tones.items())


def planes(numbers):
    """Each byte of them all in turn, which packs smaller."""
    return numbers.tobytes() if numbers.dtype == np.uint8 else numbers.reshape(-1, 1).view(np.uint8).T.tobytes()


def tile(job):
    """One tile's ground and its lines: bytes, or none if there aren't any."""
    suburb, tx, ty, generic, playing, sheets, bays = job
    offset = CITY - osm.ORIGIN
    west, south = tx * TILE + offset[0], ty * TILE + offset[1]
    box = g.box(west, south, west + TILE, south + TILE)
    street = over(streets(), box)
    photo = Photo(box, street)
    # All of a plan that's whole, and where the others have something.
    planned = g.union_all([
        g.intersection(shape, box)
        for own in sheets
        for shape in ([own["outline"]] if own["whole"] else [area for _, area in own["areas"]])
    ])
    layers, marks = [], []
    for made, shape in generic:
        own = shape.intersection(box)
        if own.is_empty:
            continue
        seen, grass = photo.look(own)
        if made is None:
            # A playground's mapped round its grass as often as not.
            if grass > 0.35 or shape.area > 1200 or seen is None:
                continue
            made = RUBBER
        layers.append((toned(made, seen), own))
    for court in playing:
        under, lines = courts.surface(court), courts.paint(court)
        if under is not None:
            own = under.intersection(box)
            if not own.is_empty:
                seen, _ = photo.look(own)
                layers.append((toned(RUBBER if court["kind"] in ("bowls", "hockey") else ASPHALT, seen), own))
        elif court["kind"] == "cricket":
            strip = g.affinity.affine_transform(g.box(-10.06, -1.5, 10.06, 1.5), courts.frame(court))
            layers.append((shade(0.17), strip.intersection(box)))
        if lines is not None:
            marks.append((shade(WHITE), lines.intersection(box)))
    if bays:
        lines = g.union_all([g.LineString([own[:2], own[2:]]).buffer(BAY / 2, cap_style="flat") for own in bays])
        marks.append((shade(WHITE * 0.85), lines.intersection(box)))
    # A plan's own goes down in its order, with its lawns cut out of it.
    ground = stack(layers, g.union_all([street.buffer(0.02), planned]))
    marks = [(tone, shape.difference(g.union_all([street, planned]))) for tone, shape in marks]
    for sheet in sheets:
        own = []
        for tone, shape in sheet["areas"]:
            shape = shape.intersection(box)
            if not shape.is_empty:
                own.append((tone, shape))
        laid, taken = [], street if not sheet["over"] else g.Polygon()
        for tone, shape in reversed(own):
            part = shape.difference(taken)
            taken = taken.union(shape)
            if tone is not None and part.area > 0.05:
                laid.append((tone, part))
        ground += laid
        marks += [(tone, shape.intersection(box)) for tone, shape in sheet["lines"]]
    groups = [(GROUND, *own) for own in by_tone(ground)] + [(LINE, *own) for own in by_tone(marks)]
    body = b""
    count = 0
    for kind, tone, shape in groups:
        squares, corners = cut(shape)
        cm = np.rint((corners - [west, south]) * 100).clip(0, TILE * 100).astype(np.int64)
        # Slivers too thin to have an area once they're rounded.
        a, b, c = cm[:, 0], cm[:, 1], cm[:, 2]
        u, v = b - a, c - a
        cm = cm[np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) > 20]
        if not len(cm) and not len(squares):
            continue
        places, first, index = np.unique(cm.reshape(-1, 2), axis=0, return_index=True, return_inverse=True)
        # In the order they're come to, so what's next is mostly the next one.
        order = np.argsort(first)
        rank = np.empty(len(order), np.int64)
        rank[order] = np.arange(len(order))
        places, index = places[order], rank[index.reshape(-1)]
        seen = np.maximum.accumulate(np.r_[-1, index])[:-1] + 1
        squares = np.rint((squares - [west, south]) / CELL).astype(np.uint8)
        body += struct.pack("<BBHIII", kind, tone, 0, len(squares), len(places), len(index))
        steps = np.diff(places, axis=0, prepend=[[0, 0]])
        body += planes(squares) + planes(steps.astype("<i2")) + planes((seen - index).astype("<u4"))
        count += 1
    return struct.pack("<hhI", tx, ty, count) + body if count else b""


def sheet_of(plan):
    """A plan's areas and lines as shapes, its courts' with them."""
    areas = [(None if own.get("lawn") else grey(own["tone"]), ring(own["ring"])) for own in plan["areas"]]
    lines = [
        (grey(own["tone"]), g.LineString([*own["path"], *(own["path"][:1] if own.get("closed") else [])]).buffer(
            own["wide"] / 2, cap_style="flat", join_style="mitre"))
        for own in plan.get("lines", [])
    ]
    for court in plan.get("courts", []):
        under, paint = courts.surface(court), courts.paint(court)
        tone = grey(court["tone"]) if "tone" in court else None
        if under is not None and not court.get("bare"):
            areas.append((tone or shade(0.08), under))
        elif court["kind"] == "cricket":
            strip = g.affinity.affine_transform(g.box(-10.06, -1.5, 10.06, 1.5), courts.frame(court))
            areas.append((tone or shade(0.17), strip))
        if paint is not None:
            lines.append((shade(WHITE), paint))
    for flight in plan.get("steps", []):
        # Nothing's laid where its stairs are.
        areas.append((None, g.LineString(flight["path"]).buffer(flight.get("wide", 1.6) / 2, cap_style="flat")))
    return {"outline": ring(plan["outline"]), "areas": areas, "lines": lines, "over": plan.get("over", False), "whole": plan.get("whole", False)}


def untraced(laid, sheets):
    """The stretches of drive that no plan has in it: not the edges that would be
    left down the sides of one that's been traced."""
    traced = g.union_all([
        shape for own in sheets for shape in ([own["outline"]] if own["whole"] else [area for _, area in own["areas"]])
    ])
    return [(made, shape) for made, shape in laid if shape.intersection(traced).area < TRACED * shape.area]


def build(wanted):
    others()
    known = list(mapped())
    roads = list(drives())
    driven = suburbs_at(g.get_coordinates(g.centroid([own[1] for own in roads])) + osm.ORIGIN) if roads else []
    middles = g.get_coordinates(g.centroid([own[2] for own in known])) + osm.ORIGIN
    homes = suburbs_at(middles)
    played = list(mapped_courts())
    grounds = suburbs_at(np.array([own["at"] for own in played]) + osm.ORIGIN)
    bays = json.loads((STREETS.parents[1] / "suburbs/bays.json").read_text()) if (STREETS.parents[1] / "suburbs/bays.json").exists() else []
    lots = suburbs_at(np.array([own[:2] for own in bays]) + osm.ORIGIN) if bays else []
    offset = CITY - osm.ORIGIN
    jobs = []
    for suburb in wanted:
        (HERE / suburb).mkdir(exist_ok=True)
        drafts = plans(suburb)
        sheets = [sheet_of(plan) for plan in drafts]
        gone = g.union_all([
            *(own["outline"] for own in sheets if own["whole"]),
            *(g.Point(e, n).buffer(r) for plan in drafts for e, n, r in plan.get("drop", [])),
        ])
        own = [known[i] for i in np.flatnonzero(homes == suburb)]
        own = [(made, shape) for _, made, shape in sorted(own, key=lambda a: a[0])]
        own += untraced([roads[i] for i in np.flatnonzero(driven == suburb)] if roads else [], sheets)
        mine = [played[i] for i in np.flatnonzero(grounds == suburb)]
        mine = [court for court in mine if not gone.contains(g.Point(court["at"]))]
        (HERE / suburb / "courts.json").write_text(json.dumps(mine))
        marks = [bays[i] for i in np.flatnonzero(lots == suburb)] if len(bays) else []
        shapes = [shape for _, shape in own] + [courts.surface(c) or courts.paint(c) or g.Point(c["at"]) for c in mine] + [s["outline"] for s in sheets]
        if not shapes:
            continue
        bounds = g.bounds(shapes) - np.tile(offset, 2)
        cells = set()
        for x0, y0, x1, y1 in bounds:
            cells |= {(i, j) for i in range(int(x0 // TILE), int(x1 // TILE) + 1) for j in range(int(y0 // TILE), int(y1 // TILE) + 1)}
        for tx, ty in sorted(cells):
            box = g.box(tx * TILE + offset[0], ty * TILE + offset[1], (tx + 1) * TILE + offset[0], (ty + 1) * TILE + offset[1])
            near = lambda shape: shape is not None and shape.intersects(box)
            jobs.append((
                suburb, tx, ty, [(made, shape) for made, shape in own if near(shape)],
                [c for c in mine if near(courts.surface(c)) or near(courts.paint(c)) or near(g.Point(c["at"]).buffer(11))],
                [s for s in sheets if near(s["outline"])],
                [b for b in marks if box.contains(g.Point(b[:2]))],
            ))
    found = {suburb: [] for suburb in wanted}
    # A worker takes over 1 GB, so there's one.
    with ProcessPoolExecutor(1) as pool:
        for job, data in zip(jobs, pool.map(tile, jobs, chunksize=2)):
            found[job[0]].append(data)
    for suburb, parts in found.items():
        data = b"".join(parts)
        path = HERE / suburb / "ground.bin"
        path.write_bytes(gzip.compress(data, mtime=0))
        print(suburb, sum(1 for part in parts if part), "tiles,", path.stat().st_size, "bytes")
    files = [HERE / suburb / "courts.json" for suburb in wanted]
    subprocess.run([osm.ROOT / "node_modules/.bin/oxfmt", *files], check=True)


if __name__ == "__main__":
    build(sys.argv[1:] or list(LIST["suburbs"]))

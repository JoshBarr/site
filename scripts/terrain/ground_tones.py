"""How the ground off the streets is told apart, for build_yards.py and
build_suburb_yards.py: paving and how pale it is, lawns, beds and bush, from the
aerial photo, the lidar's heights and OpenStreetMap."""

import numpy as np
import shapely as g
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import transform
from scipy import ndimage as nd
from shapely.ops import polygonize, unary_union

# Metres east and north are of the waterfront's origin, here in NZTM.
ORIGIN = np.array([1749000, 5428000])

# Albedos. The streets' seal is 0.088 and their footpaths 0.12 to 0.17, so these
# are of a piece with them.
ASPHALT, CONCRETE, PAVERS, SOIL, GRAVEL, TIMBER = 0.085, 0.15, 0.14, 0.045, 0.13, 0.11
FOOTPATH = 0.15
# Artificial turf: as dark as grass, and nothing grows on it.
PITCH = 0.065
DARKEST, LIGHTEST = 0.06, 0.2
SURFACES = {
    "asphalt": ASPHALT, "concrete": CONCRETE, "concrete:plates": CONCRETE,
    "paving_stones": PAVERS, "sett": PAVERS, "bricks": 0.11, "brick": 0.11,
    "gravel": GRAVEL, "fine_gravel": GRAVEL, "compacted": GRAVEL, "wood": TIMBER,
    "dirt": 0.09, "ground": 0.09, "unpaved": 0.11, "tartan": 0.08, "woodchips": 0.07,
    "artificial_turf": PITCH,
}
# How wide a way is that doesn't say, m.
WIDTHS = {"footway": 2, "path": 1.5, "steps": 2.2, "pedestrian": 4, "service": 4, "cycleway": 2.5, "living_street": 5}
# A pitch for one of these is grass if it doesn't say, and for any other a court.
FIELDS = {
    "american_football", "athletics", "baseball", "bowls", "cricket", "croquet", "multi",
    "rugby", "rugby_league", "rugby_union", "soccer", "softball",
}
# One that doesn't say what it's for is a field if it's bigger than this, m², and
# otherwise a court or a green, as the photo has it. So is a riding school.
FIELD = 1200


def local(points):
    lon, lat = [p["lon"] for p in points], [p["lat"] for p in points]
    return np.column_stack(transform("EPSG:4326", "EPSG:2193", lon, lat)) - ORIGIN


def area(item):
    """The ground a mapped thing covers, or none if it's a line."""
    if item["type"] == "way":
        points = item.get("geometry", [])
        if len(points) > 3 and points[0] == points[-1]:
            return g.Polygon(local(points)).buffer(0)
        return None
    roles = {"outer": [], "inner": []}
    for member in item.get("members", []):
        if member["type"] == "way" and len(member.get("geometry", [])) > 1:
            roles.setdefault(member["role"], []).append(g.LineString(local(member["geometry"])))
    rings = [unary_union(list(polygonize(unary_union(roles[k])))) if roles[k] else g.Polygon() for k in ("outer", "inner")]
    return rings[0].difference(rings[1])


def number(text, otherwise):
    try:
        return float(text)
    except (TypeError, ValueError):
        return otherwise


class Found:
    """What's mapped, by what it says of the ground. `hard` and `pitches` have
    an albedo each, 0 where only the photo says."""

    def __init__(self, items=()):
        self.lawns, self.beds, self.woods, self.parks = [], [], [], []
        self.hard, self.pitches = [], []
        for item in items:
            self.add(item["tags"], area(item), item)

    def add(self, tags, shape, item):
        has = lambda key, *values: tags.get(key) in values
        surface = SURFACES.get(tags.get("surface"))
        way = tags.get("highway")
        if tags.get("tunnel") == "yes" or number(tags.get("layer"), 0) < 0 or tags.get("indoor") == "yes":
            return
        if shape is None:
            if way in WIDTHS and item["type"] == "way" and tags.get("bridge") != "yes":
                wide = number(tags.get("width"), WIDTHS[way])
                line = g.LineString(local(item["geometry"])).buffer(wide / 2, cap_style="square")
                self.hard.append((line, surface or (ASPHALT if way in ("service", "living_street") else 0)))
        elif has("amenity", "parking"):
            if tags.get("parking", "surface") == "surface":
                self.hard.append((shape, surface or ASPHALT))
        elif way == "pedestrian" or "area:highway" in tags:
            self.hard.append((shape, surface or 0))
        elif has("natural", "wood", "scrub", "shrubbery"):
            self.woods.append(shape)
        elif has("leisure", "garden") or has("landuse", "flowerbed"):
            self.beds.append(shape)
        elif has("leisure", "pitch", "playground"):
            sports = set(filter(None, tags.get("sport", "").split(";")))
            unsaid = "surface" not in tags and has("leisure", "pitch") and sports <= {"equestrian"}
            if tags.get("surface") == "grass" or (not surface and sports & FIELDS) or (unsaid and shape.area > FIELD):
                self.lawns.append(shape)
            elif unsaid:
                self.hard.append((shape, 0))
            else:
                self.pitches.append((shape, surface or ASPHALT))
        elif has("leisure", "park", "golf_course", "dog_park") or has("landuse", "cemetery"):
            self.parks.append(shape)
        else:
            self.lawns.append(shape)


class Patch:
    """A piece of the ground: metres east and north of its north west corner,
    its rows and columns, and the metres to each."""

    def __init__(self, west, north, shape, cell):
        self.west, self.north, self.shape, self.cell = west, north, shape, cell

    def paint(self, shapes, kind=np.uint8):
        shapes = [(s, v) for s, v in shapes if s is not None and not s.is_empty]
        if not shapes:
            return np.zeros(self.shape, kind)
        return rasterize(shapes, out_shape=self.shape, transform=from_origin(self.west, self.north, self.cell, self.cell), dtype=kind)

    def inside(self, shapes):
        return self.paint([(s, 1) for s in shapes]).astype(bool)

    def box(self, size):
        return np.ones((round(size / self.cell),) * 2, bool)

    def blur(self, own, size):
        return nd.gaussian_filter(own, size / self.cell)


def greens(photo):
    """What's as green as a watered lawn in a photo, and as a dry one."""
    red, green, blue = np.moveaxis(photo, -1, 0)
    light = photo @ np.float32([0.2126, 0.7152, 0.0722])
    lush = (2 * green - red - blue > 0.075) & (green > red * 1.03) & (light > 0.17)
    dry = (2 * green - red - blue > 0.045) & (green > blue * 1.18) & (light > 0.3)
    return lush, dry


def read(patch, photo, tall, found, seal, strips, scale=0.48):
    """
    Each cell's albedo if it's hard, whether it's lawn and whether any of that
    says more than the terrain does. `photo` is 0 to 1, `tall` how far what's
    there stands over the ground, m, `strips` the streets' footpaths and `scale`
    what the photo's light is multiplied by for an albedo.
    """
    paint, inside, box, blur, cell = patch.paint, patch.inside, patch.box, patch.blur, patch.cell
    red, green, blue = np.moveaxis(photo, -1, 0)
    light = photo @ np.float32([0.2126, 0.7152, 0.0722])
    albedo = np.where(light > 0.04045, ((light + 0.055) / 1.055) ** 2.4, light / 12.92) * scale
    shade = (light < 0.27) | ((blue > red * 1.1) & (light < 0.38))
    lush, dry = greens(photo)
    mapped_lawn, park, bed, wood = map(inside, (found.lawns, found.parks, found.beds, found.woods))

    road = inside(seal)
    street = road | inside(strips)
    tree = tall > 1.4
    # What's seen of the ground: not a roof, a tree, a car or in the shade.
    seen = ~tree & ~shade & (tall < 0.5)

    # Grass: where it's green and low, and no smaller than a mat.
    grass = (lush | dry) & (tall < 0.7)
    grass = nd.binary_opening(nd.binary_closing(grass, box(1.5)), box(2))
    label, count = nd.label(grass)
    grass = np.r_[False, nd.sum_labels(grass, label, np.arange(1, count + 1)) > 15 / cell**2][label]
    green_land = park | mapped_lawn | wood | bed
    # Under a tree it's as the map says, or as the nearest ground that's seen is.
    near = nd.distance_transform_edt(~(seen | grass), return_distances=False, return_indices=True)
    # A mapped lawn has bare ground in it where that's pale: a wicket's as dark
    # as the grass round it.
    bare = seen & ~dry & ~lush & (light > 0.48) & nd.binary_opening(~grass, box(4))
    lawn = np.where(
        tree | shade,
        mapped_lawn | (grass[tuple(near)] & (green_land | (tall > 1.4))),
        grass | (mapped_lawn & ~bare),
    )

    # Planting nobody mapped: green, and too tall for a lawn or under trees.
    leafy = (green > red * 1.01) & (green > blue * 1.05)
    leafy = nd.uniform_filter(leafy.astype(np.float32), round(4.5 / cell)) > 0.4
    low = nd.binary_opening((tall > 0.35) & (tall <= 1.4) & leafy, box(1.5))
    canopy = nd.binary_opening((tall > 1.4) & leafy, box(3))

    # Paving, as pale as the photo has it about there, without what's on it.
    own = paint([(shape, i + 1) for i, (shape, _) in enumerate(found.hard)], np.int32)
    use = (seen & ~lush & ~street & ~lawn).astype(np.float32)
    albedo = albedo.clip(DARKEST, LIGHTEST)
    worth = albedo * use
    wide = blur(use, 8)
    about = blur(worth, 8) / np.maximum(wide, 1e-4)
    # Not the white lines, nor cars' roofs and the shade by them.
    use = use * (np.abs(albedo - about) < about * 0.3)
    tone = (blur(albedo * use, 1.5) + about * 0.3) / (blur(use, 1.5) + 0.3)
    # And behind a building or under it, as the nearest yard is.
    hidden = wide < 0.02
    if not hidden.all():
        tone = tone[tuple(nd.distance_transform_edt(hidden, return_distances=False, return_indices=True))]
    tone = np.where(hidden, blur(tone, 5), tone)
    said = np.r_[0, [t for _, t in found.hard]].astype(np.float32)[own]
    tone = np.where(said > 0, said * 0.75 + tone * 0.25, tone).astype(np.float32)
    tone = np.where(street, FOOTPATH, tone)

    court = paint([(s, max(1, round(t * 1000))) for s, t in found.pitches], np.int16)
    tone = np.where(court > 1, court / 1000, tone)
    lawn &= ~((own > 0) & ~grass) & ~(court > 1)
    bed = (bed | low | (canopy & ~mapped_lawn)) & ~(own > 0) & ~lawn & ~street & ~(court > 0)
    tone = np.where(bed, SOIL, tone)
    # The bush is the terrain's own.
    bush = blur(canopy.astype(np.float32), 8) > 0.6
    cover = (~((wood | bush) & ~lawn) | (own > 0)) & ~road
    return tone, lawn, cover


def traced(patch, areas, tone, lawn, cover):
    """Areas traced by hand, in their order, over everything, in place."""
    if not areas:
        return
    which = patch.paint([(g.Polygon(own["ring"]).buffer(0), i + 1) for i, own in enumerate(areas)], np.int32)
    grey = np.array([int(own["tone"][1:3], 16) for own in areas]) / 255
    linear = np.where(grey > 0.04045, ((grey + 0.055) / 1.055) ** 2.4, grey / 12.92)
    on = which > 0
    grown = np.array([bool(own.get("lawn")) for own in areas])[which[on] - 1]
    tone[on] = linear[which[on] - 1]
    lawn[on] = grown
    cover[on] = True

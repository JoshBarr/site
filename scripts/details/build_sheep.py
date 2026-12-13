"""Run with .venv-terrain/bin/python scripts/details/build_sheep.py after
terrain, trees, landcover and fences. Select open patches within approximate
grazing areas, not cadastral boundaries. LINZ DEM and canopy, OpenStreetMap
contributors (ODbL) for roads, barriers and land cover.
"""
import json
from pathlib import Path
import random
import subprocess
import sys

import numpy as np
from PIL import Image
from rasterio.features import rasterize
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/terrain"))
import build_tiles as terrain

# NZTM ridge corridors around the scene's West Wind and Mill Creek turbines.
# Terawhiti's 2024 count includes about 1,800 Wiltshires:
# https://nzfetrust.org.nz/stories/michael-grace-and-guy-carolyn-parkinson-of-terawhiti-station/
# Elsewhere model a few mobs only. Evidence for grazing, not headcounts:
# https://www.doc.govt.nz/parks-and-recreation/places-to-go/wellington-kapiti/places/makara-beach-area/things-to-do/makara-walkway/
# https://swtc.org.nz/wp-content/uploads/2014/06/newsletter-2015.03.pdf
FARMS = [
    ("Terawhiti", 1800, [(1738700, 5423400), (1738700, 5425500),
                         (1739600, 5427800), (1738900, 5430450)], 1150),
    ("Mākara", 320, [(1740900, 5432100), (1741850, 5433450)], 680),
    ("Mill Creek", 420, [(1746150, 5437100), (1746600, 5438200),
                         (1747100, 5439400)], 750),
    # Light grazing south of the bush reserve, near Southernthread Road.
    # https://www.wnht.org.nz/site/assets/files/1/lgbr_management_plan_2023.pdf (p. 9)
    ("Long Gully", 24, [(1744830, 5424900), (1744120, 5424130)], 620),
]

grid, _ = terrain.level_grid(5)
dem = np.load(ROOT / ".cache/terrain/mosaic_5.npy", mmap_mode="r")
# Crop to the western hills.
rows, cols = slice(1400, 3850), slice(1550, 3200)
grid = grid * grid.translation(cols.start, rows.start)
h = dem[rows, cols]
east, north = grid * (np.arange(h.shape[1]) + .5, np.arange(h.shape[0])[:, None] + .5)
w, _, _, n = terrain.LANDCOVER_BOUNDS
cover = np.array(Image.open(ROOT / "public/terrain/landcover.png")).max(axis=2)
scrub = np.array(Image.open(ROOT / "public/trees/scrub.png"))
open_land = (cover < 30) & (scrub < 30)
clear = open_land[((n - north) / terrain.LANDCOVER_RES).astype(int),
                  ((east - w) / terrain.LANDCOVER_RES).astype(int)]
clear &= (h > 55) & (np.hypot(*np.gradient(h, 8)) < .58)
lines = []
for file in ("terrain/osm_roads", "details/osm_barriers"):
    for way in json.loads((ROOT / f".cache/{file}.json").read_text())["elements"]:
        points = [(p["lon"], p["lat"]) for p in way.get("geometry", [])]
        if len(points) >= 2 and min(p[0] for p in points) < 174.77:
            lines.append({"type": "LineString", "coordinates": terrain.to_nztm(points)})
clear &= ~rasterize(lines, out_shape=h.shape, transform=grid, all_touched=True).astype(bool)
# Allow a 24 m grazing radius and a buffer for roads and coarse cover cells.
distance = ndimage.distance_transform_edt(clear) * 8
rng = random.Random(3425)
result = {}
for name, count, ridge, width in FARMS:
    line = rasterize([{"type": "LineString", "coordinates": ridge}], out_shape=h.shape, transform=grid)
    safe = distance >= (24 if name == "Long Gully" else 40)
    candidates = np.argwhere(safe & (ndimage.distance_transform_edt(line == 0) * 8 < width))
    groups = []
    for i in rng.sample(range(len(candidates)), len(candidates)):
        row, col = candidates[i]
        x, y = int(east[0, col]), int(north[row, 0])
        if any((x-a)**2 + (y-b)**2 < 80**2 for a, b, _ in groups):
            continue
        size = min(count, rng.randint(15, 34))
        if count - size < 12:
            size = count
        groups.append([x, y, size])
        count -= size
        if not count:
            break
    if count:
        raise ValueError(f"{name}: insufficient grazing space for {count} more sheep")
    print(f"{name}: {len(groups)} mobs")
    result[name] = groups
output = ROOT / "src/components/scene/sheep/pastures.json"
output.write_text(json.dumps(result, ensure_ascii=False))
subprocess.run([ROOT / "node_modules/.bin/oxfmt", output], check=True)

# Wellington façade classification trial

The building tile build reads the checked-in tower measurements and two optional files from `.cache/facades`. Survey records always take precedence over `roof_styles.json`. Only the finest tiles use `openings.json`. With neither optional file present the asset build still uses the survey, residential roof rules and tower patterns. No imagery or detector weights are shipped to the scene.

## Shop verandas and street walls

The [building bake](build_tiles.mjs) checks the welded WCC meshes in all five wards for [projecting slabs](awnings.mjs). It casts upwards from nearly horizontal undersides and looks for a top surface 4 cm to 1.2 m higher. A street canopy needs at least 3 m² of qualifying projected area with 1.6–6.5 m clearance above the local DEM. A qualifying triangle also brings in neighbouring underside triangles that share an edge and differ by less than 15 cm in mean elevation. This avoids partial walls when one triangle sits over a noisy ground sample. The OSM street index allows 6 m beyond the estimated carriageway on residential streets and 14 m elsewhere. Without a street cache the geometry and height tests run alone. Low balconies can qualify. A single surface without a matching underside can escape detection.

The bake removes the slab from the roof before generating the walls. It pins roof corners above the attachment and clips wall runs to the underside where they cross the footpath. Downward walls along the underside boundary supply the recessed shopfront and posts. A short return needs evidence of a continuing wall below. The slab, narrow supports and shallow parapets use blank faces. All parts share the building’s terrain offset, tile and material.

For buildings with a street canopy, levels 6 and 7 use the same simplified roof outline and street slab. Level 7 adds inset eaves on pitched roofs, upper balcony slabs and narrow supports. Level 6 omits those details and bypasses the suburban box and area filters for these buildings. Level 5 keeps the ordinary roof bake. Deck cuts, manually edited models and regional footprint extrusions use the existing generator. The original wall estimate still determines distant lighting.

After rebuilding buildings, refresh `npm run build:assets -- shelters` against the matching Wellington street cache. Run `npm test -- test/scene/buildingVerandas.test.ts` to check the decoded medium and near tiles at Cuba Street, Riddiford Street and Upland Road. The tests check shopfront position, canopy depth and thickness, blank fascia, and the Upland Road parapet, roof and pitched eave.

## Roof estimates and Newtown openings

Create a virtual environment with the dependencies below. The opening detector also needs PyTorch. Start with the WCC roof dump and survey from `npm run build:assets -- character`. The roof estimator alone needs the first two Python scripts and no image download.

```sh
python3 -m venv .cache/facades/venv
PY=.cache/facades/venv/bin/python
"$PY" -m pip install -r scripts/buildings/facade-requirements.txt
"$PY" scripts/buildings/facade_roofs.py
"$PY" scripts/buildings/classify_facades.py --roofs-only
"$PY" -m pip install 'torch>=2.6,<3'
"$PY" scripts/buildings/facade_sheets.py --areas Newtown --limit 128 --newtown-examples
"$PY" scripts/buildings/opening_model.py
"$PY" scripts/buildings/find_openings.py
npm run build:assets -- buildings
```

- Roof scores of at least 0.80 qualify for style assignment. The later class falls through to the roof rules. The estimator supplies no storey count.
- The local model trains on synthetic frames, shadows and occlusions. It runs on Apple MPS, CUDA or CPU. The detector reads all cached leaf resources for the specified service directories (default `Newtown_3D_Buildings`). It rectifies individual planes at 12 pixels per metre, filters components by size and local contrast and emits NZTM origins, unit right vectors and boxes in metres with absolute elevations. Doors require evidence near the bottom of the wall.
- Inspect `openings.png` for a sample of green window and orange door candidates. A positive `--limit` on `find_openings.py` writes only `preview.png` and `preview.json`. A full run replaces the candidate set for all areas, so include every desired service in a single run.
- The tile builder projects boxes onto parallel walls under the eaves. Accepted rectangles become flush faces in the existing mesh. Only the surrounding wall loses its grid. Missed openings on a partially detected wall can leave blank patches. Shadows, trees and low resolution affect detections. The placement is an estimate. Check `openings-newtown` and `openings-newtown-night` in the screenshot suite.
- Run `"$PY" scripts/buildings/test_facades.py` and `npm test -- test/scene/building*.test.ts` to exercise projection, detection filters, geometry and decoding.

## Residential rules and central-city measurements

The normal `buildings` step infers house types before simplifying any roof. The [house rules](../../src/components/scene/buildings/character.ts) use area, approximate width, height, pitch, roof depth and triangle count. A building seed breaks ties deterministically. The seven families are villa, bay villa, bungalow, state house, broad 1970s–80s glazing, plaster-era house and contemporary terrace. These describe the artwork. They do not establish actual age, condition or residential use.

[The tower measurements](tower_patterns.json) are derived from the 2022 WCC and AAM textured models (CC BY 4.0). Rebuild the roof dump with `npm run build:assets -- character` first. With the Python environment above, run the following to refresh the measurements and tiles. This uses no PyTorch or paid API.

```sh
.cache/facades/venv/bin/python scripts/buildings/tower_patterns.py --fetch --write
npm run build:assets -- buildings
```

Inspect `.cache/facades/towers.png` for the largest measured face on each building. Omit `--write` for a preview and omit `--fetch` to use only the local cache. The script selects central roofs at least 35 m tall and a handful of lower landmark precincts. It estimates bay pitch, storey height and offsets by looking for repeating changes in brightness on each rectified wall. The strongest floor spacing can extend onto adjacent returns. The tallest façades have hand-tuned overrides based on the photographs.

Each measured elevation takes priority on its own wall. Other sides of that building reuse the window type, bay spacing and absolute floor heights from a large measured face near the same roof height. With a single elevation, that pattern wraps the entire building. These returns are artistic estimates. Their horizontal offsets are anchored to the source corner so splitting a wall into segments does not restart the repeat.

Each matched wall stores two repeat coordinates per corner, in 1/32 units. The shader draws punched windows, ribbon glazing, vertical fins or a curtain wall using the same coordinates for daylight and occupancy. No per-window geometry or aerial photos are needed for these walls. Compare the `architecture-` views in the screenshot suite.

## Optional image comparison

Use a Mac with the Swift compiler and Vision feature print revision 2. The pilot was tested with Python 3.13. It reads the WCC roof dump produced by `npm run build:assets -- character`. If missing, it regenerates the dump from the normal building build inputs. Refresh it after changing WCC models.

```sh
python3 -m venv .cache/facades/venv
.cache/facades/venv/bin/python -m pip install -r scripts/buildings/facade-requirements.txt
FACADE_PYTHON=.cache/facades/venv/bin/python bash scripts/buildings/facades.sh
```

Open `.cache/facades/review.html` directly. Choose a model and filter to mistakes. Each strip links to a full sheet. The default sample takes 128 deterministic leaf nodes per suburb across seven suburbs. A leaf can contain several houses. Downloads and image features are cached. Keep multiple survey areas in any custom sample so every training fold contains all four classes.

`--areas all --limit 0` requests all available suburb layers. This can require many thousands of requests and gigabytes of disk. Run the pilot first to assess whether wall evidence is useful. To refit on the existing sheets, run `.cache/facades/venv/bin/python scripts/buildings/classify_facades.py`.

## Reading the results

- The [Wellington City Council and AAM 2022 textured models](https://www.arcgis.com/home/item.html?id=87b901fd13d3411b83ccd6ed9eb33d0e) are reprojected into wall elevations under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). All four plan bounds must match a single WCC roof within 10 cm. The code selects 50–450 m² of projected roof triangles and heights of 3.2–13 m. This size filter can include non-residential buildings and miss houses.
- Labels come from the [WCC and Boffa Miskell survey](https://www.arcgis.com/home/item.html?id=4b283432016649bba328210a87e19a58). The groups are villa or cottage, bay villa, bungalow or Arts and Crafts, and unstyled properties explicitly dated post-1930. Rare ungrouped styles are excluded. These labels cannot establish cladding, glazing, or the location of openings.
- The classifier holds out an entire survey area at a time, grouping Holloway Road with Aro Valley. Survey areas overrepresent older housing. Performance elsewhere is unknown. The displayed scores are uncalibrated model estimates.
- `metrics.json` includes accuracy, macro F1 and confusion matrices in class order, with true labels on rows. Compare `roof_paired`, `vision` and `combined` for the same training examples. The review page uses `roof_full` and `combined_full`, which also use survey roofs without photos in the training areas. The combined model averages roof and wall scores. `strong` counts top scores of at least 0.8.
- `candidates.npz` stores WCC keys and roof scores. `image_indices` maps the smaller image score array back to those keys. Labelled rows have held-out predictions. All others have estimates from models fitted on all available labels. Only the roof estimates feed the asset build. Photo and combined scores are for evaluation.

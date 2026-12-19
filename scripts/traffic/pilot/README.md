# Wellington street pilot

Open the development scene with `?streetpilot` on a fresh page load. Use `?oldstreets` for the original tiles. Removing both flags restores the [citywide Wellington bake](../wellington/README.md). The study uses local assets and retains existing traffic routes.

## Reproduce

Run from the repository root with Node, the terrain Python environment and Shapely 2.1 or later. Build the ordinary road, lamp, parking, tree, building and baked terrain assets first. Keep the cached OSM ways.

```sh
.venv-terrain/bin/python scripts/traffic/pilot/survey.py
.venv-terrain/bin/python scripts/traffic/pilot/bake.py
.venv-terrain/bin/python scripts/traffic/pilot/test_network.py
```

The survey caches four WCC extracts per study area in `.cache/traffic/street-pilot`. The separate `grade-study` cache avoids reusing XY-only kerbs. The bake reuses those files offline and writes only to the ignored `public/street-pilot` directory.

To compare the automatic grading with the ordinary scene, start the development server on port 3000 and run these commands.

```sh
node scripts/shots/shoot.mjs wcc-original --base http://localhost:3000 --street-views --only inglis,bolton,owen --params oldstreets
node scripts/shots/shoot.mjs wcc-graded --base http://localhost:3000 --street-views --only inglis,bolton,owen --params streetpilot
node scripts/traffic/pilot/review.mjs wcc-original wcc-graded --grading
```

Open `.cache/shots/street-grading.html`. The nine pairs are embedded and the live links require the development server. For the original ten-camera set use run names `street-before` and `street-final`, omit `--only` and run `node scripts/traffic/pilot/review.mjs` to generate `.cache/shots/street-pilot.html`.

## What to inspect

- **Owen Street at Somerset Avenue** has three coincident WCC centreline endpoints. The bake stops the approach strips before the islands on Owen Street. Check the give-way line and the distant mesh.
- **Ludlam Street at Inglis Street** has four approaches with a 30 cm offset between the two pairs of endpoints. Inspect the broad corner returns and the paths between them.
- **Bolton Street** spans the motorway. Its WCC abutment section defines which deck to fit. The traffic profile rejects kerbs on the lower roads, including samples with identical plan coordinates. The bake checks the decoded council structure and lifts the deck and downhill approach together where necessary. The native deck retains wheel contact, markings, underside and shadow casting. Two additional footpaths and parapets share the Easdale pilot mesh.
- The original **Cabot Place** hammerhead and **Easdale Street** hillside remain separate examples with hand-selected connections. Cabot uses a guide line and has no new traffic route.

## Grading method

For the two junctions, select street names and a tile. Match the WCC centrelines and seal by `carr_way_no`, checking road IDs and reciprocal endpoint names. Require endpoints within 75 cm, connected asphalt and a shared OSM traffic node. Match each incident branch to a distinct WCC axis. The cuts are chosen along the traffic rows, leaving room before the next intersection, island or section end.

Resample 3D kerbs about every 1.5 m. Accept points within 80 cm of the outline and 2 m of the traffic height. Fit a robust plane over the junction, blend to moving local planes along the arms, and taper back to the exact existing cross-sections at the cuts. The solver works in real metres before the scene's 1.15 vertical scale. A single height function drives pavement, signs, lamps and the terrain cut. The bridge uses the same plane estimator, followed by a constrained clearance fit against the building mesh.

The regression check withholds one 10 m square of resampled kerbs at a time with a 2 m buffer. This measures consistency within the WCC data. Observations may share source line segments. The vertical datum, survey accuracy and whether Z represents gutter or kerb top are unconfirmed. Treat kerb Z as a proxy for the asphalt edge. The visible kerb rise, footpath width, parapet profile and driveway drops are inferred.

## Limits

This is a local study. Each selected junction must be unique within its extract and already have a matching OSM node. The bake assumes one test area per street tile and a simple connected surface between the cuts. It stops on ambiguous matches. It does not add missing routes or infer new intersections from XY crossings. The bridge fit assumes one downhill link and a continuous monotonic grade. Its walks end at the traffic deck limits.

Detailed and simplified strips ship together, using one additional mesh per test area. The seal stays identical for wheel contact. The cut is 0.12 metres per CSS pixel with a 120 m cap measured to the section bounds. The bake excludes nearby parking and trees and suppresses the old road shading at terrain levels 6 and 7. Coarser levels retain their original painting. There is no readiness mask during loading.

Checks cover winding and coverage, level 7 B-spline terrain probes, junction seam heights, and selected bridge structure samples. They do not cover every pixel, temporary LODs, or all building collisions.

## Data

Carriageway polygons from [WCC Forward Works layer 7](https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/ForwardWorksViewer/MapServer/7), 3D kerbs, footpaths and centrelines from [WCC Roads layers 1, 2 and 4](https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/Roads/MapServer). Adapted from © Wellington City Council under [CC BY 4.0](https://data-wcc.opendata.arcgis.com/). Existing project inputs include LINZ terrain and vegetation data, and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL.

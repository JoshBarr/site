# Wellington street survey tools

The [citywide bake](../wellington/README.md) uses these routines to fit junction grades and bridge clearances. The original four locations remain useful as regression fixtures. Run the checks from the repository root after preparing terrain and the survey extracts.

```sh
.venv-terrain/bin/python scripts/traffic/pilot/survey.py
.venv-terrain/bin/python scripts/traffic/pilot/test_network.py
```

Use `scripts/shots/shoot.mjs --street-views` to capture matching camera views before and after changing the bake. `review.mjs` compares saved runs and links to the current scene.

## Grading method

For the two junctions, select street names and a tile. Match the WCC centrelines and seal by `carr_way_no`, checking road IDs and reciprocal endpoint names. Require endpoints within 75 cm, connected asphalt and a shared OSM traffic node. Match each incident branch to a distinct WCC axis. The cuts are chosen along the traffic rows, leaving room before the next intersection, island or section end.

Resample 3D kerbs about every 1.5 m. Accept points within 80 cm of the outline and 2 m of the traffic height. Fit a robust plane over the junction, blend to moving local planes along the arms, and taper back to the exact existing cross-sections at the cuts. The solver works in real metres before the scene's 1.15 vertical scale. A single height function drives pavement, signs, lamps and the terrain cut. The bridge uses the same plane estimator, followed by a constrained clearance fit against the building mesh.

The regression check withholds one 10 m square of resampled kerbs at a time with a 2 m buffer. This measures consistency within the WCC data. Observations may share source line segments. The vertical datum, survey accuracy and whether Z represents gutter or kerb top are unconfirmed. Treat kerb Z as a proxy for the asphalt edge. The visible kerb rise, footpath width, parapet profile and driveway drops are inferred.

## Data

Carriageway polygons from [WCC Forward Works layer 7](https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/ForwardWorksViewer/MapServer/7), 3D kerbs, footpaths and centrelines from [WCC Roads layers 1, 2 and 4](https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/Roads/MapServer). Adapted from © Wellington City Council under [CC BY 4.0](https://data-wcc.opendata.arcgis.com/). Existing project inputs include LINZ terrain and vegetation data, and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL.

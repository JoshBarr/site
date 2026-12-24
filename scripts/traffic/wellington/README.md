# Wellington City streets

The scene combines Wellington council streets with the regional network outside survey coverage. The same prepared files work locally and on external hosts.

## Rebuild

Start with the regional terrain, buildings, traffic, street, lamp, parking and tree builds, including `.cache/terrain/osm_roads.json`. The frontage pass uses the footprint and barrier caches from the building and fence builds. It reads `.cache/buildings/footprints.json` and `.cache/details/osm_barriers.json`. To extract crossings, install GDAL and put the [Geofabrik New Zealand PBF](https://download.geofabrik.de/australia-oceania/new-zealand.html) at `.cache/traffic/new-zealand.osm.pbf`. Use the terrain Python environment with Shapely 2.1 or newer. From the repository root run

```sh
npm run build:assets -- wellington
npm run check:roads
```

The first command caches the council extracts in `.cache/traffic/wellington` and reuses the pilot's bridge survey in `.cache/traffic/street-pilot`. To refresh the survey, move both caches aside before running it again. Rebuild after changes to the regional inputs, including the tree order, shrub pages or height exaggeration. If only the shrub pages changed, run `.venv-terrain/bin/python scripts/traffic/wellington/shrubs.py`. The bush floor keeps 4 m clear of these streets, so run `.venv-terrain/bin/python -I scripts/trees/build_understorey.py` after any rebuild that moves one.

The builder grades the survey against the regional surface in `.cache/traffic/wellington/base`. Each clearance pass applies the corrections to fresh inputs and checks the final surface in `.cache/terrain/surface`. The browser gets the packed result in `public/terrain-baked`. Keep the tracked survey files for future builds. Run `npm run assets:scene` to measure the runtime data.

## Bus shelters

The Wellington build fetches [WCC Shelters, Asset layer 3](https://gis.wcc.govt.nz/arcgis/rest/services/Asset/Assets/MapServer/3) and fits the bus shelter polygons to the final road edges, lamp positions and graded terrain. To update only shelters against the existing street bake, run `npm run build:assets -- shelters`. Move `.cache/traffic/wellington/shelters` aside first to fetch fresh data. Publish `manifest.json` and `obstacles.json` together with the matching street and building assets.

Use the bus flag, shelter type and operating status. Exclude conflicting train and pedestrian notes and large interchange canopies. Prefer dimensions in the installation notes when a polygon includes the foundation. Fit the open side to the kerb and allow up to 2.5 m of setback to clear asphalt and lamp posts. Leave out sites that need a foundation deeper than 1.65 m. Probe the building mesh for walls and roofs, replacing only small standalone blocks. Sites joined to larger structures keep the original building geometry.

The manifest stores the council object ID, local east, drawn height, local south, yaw in radians, roof width and depth, finish and footing depth. Dimensions are in metres. Materials and advertising ownership guide the choice of model. Roof heights, seats, posters and timetables are illustrative. Check three camera views with `node scripts/shots/shoot.mjs shelters --base http://localhost:3000 --street-views --only shelter-`.

## How the surfaces meet

- Merge the council seal polygons before clipping them into 1,024 m tiles. Constrained triangulation preserves junction outlines, turning heads and holes for islands. Quantise positions on one city grid and reconcile shared vertices before grading.
- Where the survey omits a side street, `approaches.py` follows the regional street graph from a shared junction. It rebuilds the sides from the original cross-sections across tile boundaries, rounds the corners and merges the approach into the seal before grading. Both footpath detail levels then follow the same outline. This pass covers residential, living and unclassified streets. It leaves decks, ramps, routes below sea level, branches already mostly surveyed and groups longer than 512 m with the existing bake.
- Fit local planes to kerb heights close to the expected road level. Blend into a common plane near coincident centreline ends. Bound slopes along connected triangles, match bridge approaches and preserve separate highway, deck, ramp and tunnel geometry. Bolton Street reuses the pilot's bridge clearance fit.
- Review the bridge candidates printed by `check.py`. It samples 31 points along each regional bridge at least 12 m long and reports cases where the council surface covers more than 65% of them and differs by over 1 m at any one point. Check the council carriageway sections and both landings before classifying a new span in `overbridges.py`. A lower street can pass the same test.
- When the survey covers the upper road alone, add its regional ways to `SURVEYED`. The survey follows the deck grade and supplies the asphalt, footpaths, parapets and underside. Keep the regional piers, shadows and unsurveyed ramp ends. Where both roads share a survey polygon, `CROSSINGS` cuts out the span while preserving the lower street. `CROSSING_WAYS` identifies the regional decks to blend into the landings.
- At Kelburn Viaduct, council section 174 covers both the bridge and the approach to the roundabout. After separating the span from Glenmore Street, `kelburn.py` fits the regional deck to the upper kerbs and keeps the side street on the eastern landing. The four mapped lamps along the parapets use the bridge footpath heights because the regional lamp bake samples the valley floor. The same placement code follows the curved barrier on Kenepuru Link Road. Only move mapped lamps after checking which road they serve.
- Cut the fine terrain and clear its painted road mask by the new pavement. Check the filtered result at vertices, edge midpoints and triangle centres. The bake repairs low clearances and stops on unresolved probes.
- Fit kerbs, verges, footpaths and driveways to the same edges. Realign lamps and exclude conflicting trees, shrubs and parked cars. The cut terrain has no painted road mask under the seal, so shrubs rely on `shrubs.bin` here. It lists only those with stems on the asphalt. Kerbs, berms and footpaths keep theirs. The list also covers the regional streets, where the mask can miss the drawn kerb or a newer street. Each 256 m edge page supplies one set of profiles for both detail levels. Near pages show raised kerbs within 120 m when screen detail allows. Simpler strips extend to 450 m. Distances are measured to page bounds.
- Keep the regional traffic tracks. Sample the visible asphalt for wheel heights. An extra mapped road can appear without simulated traffic. Streets outside the WCC survey still use the regional meshes.

Widths, kerb drops, markings, paving and island treatments are estimates. The survey does not establish a vertical datum for the kerb samples. Inspect steep retaining edges, older building footprints, traffic through islands and transitions to regional roads visually.

## Property frontages and road markings

The parcel query requests geometry and object IDs only. At a residential lot, take the boundary facing the nearby kerb and cut gaps around accesses, existing barriers and parking. Mapped driveways take priority. A clear approach to a small garage or a perpendicular off-street car can supply an inferred driveway. A shorter, narrower path connects a house to its footpath. The bake checks intervening buildings, neighbouring lots and slope. Wall finishes, path destinations and widths are estimates. The model does not know the exact position of each front door.

The obstruction check reads the building meshes across LODs. The building bake removes a low structure when its centre and over 70% of its bounding rectangle are on asphalt. It checks the tile, seed and position before removing the geometry. Run `npm run bake:buildings` after editing `obstacles.json`. The survey source stays intact.

OSM marking tags select zebras or paired lines. Sample across the seal in three places to avoid painting through a refuge or a wide junction mouth. Drop the kerb at each end. The banded poles and discs follow the [NZTA crossing treatment](https://www.nzta.govt.nz/assets/resources/traffic-control-devices-manual/docs/part-5-traffic-control-devices-for-use-between-intersections.pdf#page=179). The bay generator uses ordinary parallel parking polygons with plausible dimensions. Vehicle placement is illustrative and screened against the traffic tracks, driveway entrances, crossings and other parking. The original traffic simulation still determines priority and light timing.

Each edge page begins with four unsigned 32-bit counts for vertices, segments, shared quads and total quads. Fourteen 16-bit values per kerb vertex and two indices per segment precede the quads. A quad holds four triples of local east, local south and absolute drawn height in centimetres, followed by a tone in thousandths. Paint comes first and survives the switch to flat paths. Frontage and crossing furniture only appear at close range.

Publish `public/roads/wellington/prepared/edges`, `public/roads/streets/prepared` and `public/roads/wellington/prepared/shelters` together with `Content-Encoding: br`. The vertex shader expands each segment using a shared cross section. Pages with bus stops also load one shelter file containing both detail levels. Switching detail changes the draw ranges in place. The renderer allows three edge downloads in flight and releases pages beyond 640 m. After changing shrub exclusions or shelter footprints, run `npm run bake:plants` against the matching prepared terrain.

## Review

For a wider check of the overbridges, compare the motorway crossings, ramps, rail bridges and Kenepuru lamps in `.cache/shots/street-bridges.html`.

```sh
node scripts/shots/shoot.mjs spans-before --base http://localhost:3000 --street-views --only bridge-
# Rebuild and reload the scene.
node scripts/shots/shoot.mjs spans-after --base http://localhost:3000 --street-views --only bridge-
node scripts/traffic/pilot/review.mjs spans-before spans-after --bridges
```

For Kelburn Viaduct, capture the bridge, both landings and Glenmore Street before and after rebuilding. Open `.cache/shots/street-upland.html` to compare them.

```sh
node scripts/shots/shoot.mjs upland-before --base http://localhost:3000 --street-views --only upland-
# Rebuild the Wellington assets and reload the scene.
node scripts/shots/shoot.mjs upland-final --base http://localhost:3000 --street-views --only upland-
node scripts/traffic/pilot/review.mjs upland-before upland-final --upland
```

To check a change at the Northland junctions and three other side streets, capture the same cameras before and after rebuilding. Open `.cache/shots/street-junctions.html` to compare them.

```sh
node scripts/shots/shoot.mjs junctions-before --base http://localhost:3000 --street-views --only join-
# Rebuild the Wellington assets and reload the scene.
node scripts/shots/shoot.mjs junctions-after --base http://localhost:3000 --street-views --only join-
node scripts/traffic/pilot/review.mjs junctions-before junctions-after --junctions
```

The bake checks every packed triangle against the surface used for clearance and compares traffic tracks with the originals. To repeat those checks with the bake cache present, run `.venv-terrain/bin/python scripts/traffic/wellington/check.py`. The regional audit in `npm run check:roads` checks the original network separately.

With the development server on port 3000, capture the seven matched cameras and open `.cache/shots/street-city.html`.

```sh
node scripts/shots/shoot.mjs wcc-baseline --base http://localhost:3000 --street-views --only city-
# Rebuild after changing the survey.
node scripts/shots/shoot.mjs wcc-rollout --base http://localhost:3000 --street-views --only city-
node scripts/traffic/pilot/review.mjs wcc-baseline wcc-rollout --city
```

For a moving comparison run `PORT=3000 ROUTE=owen node scripts/perf/travel.mjs` with the GPU otherwise idle. The 750 m path uses 1,350 frames followed by a stationary hold. The peak byte count covers expanded roadside vertex and index buffers. It excludes the compact source, the asphalt and other scene geometry.

For wide orbits across street pages, use the homepage so the benchmark includes compositing the header over the moving canvas. The rows cover the CBD, Miramar and Kilbirnie in that order. The `late-%` column counts intervals longer than 21 ms. Compare at the same scene scale.

```sh
DISTRICTS=1 MOVE=1 SWING=35 MS=8000 TIME=2026-11-10T00:00:00Z CLOUD=0 OUT=.cache/perf/districts-day node scripts/perf/city.mjs 3000
DISTRICTS=1 MOVE=1 SWING=35 MS=8000 TIME=2026-12-17T11:40:00Z CLOUD=40 OUT=.cache/perf/districts-night node scripts/perf/city.mjs 3000
```

Capture the six frontage cameras before and after a change. Open `.cache/shots/street-frontages.html` to compare the embedded frames.

```sh
node scripts/shots/shoot.mjs detail-before --base http://localhost:3000 --street-views --only detail-
# Rebuild the Wellington assets and reload the scene.
node scripts/shots/shoot.mjs detail-final --base http://localhost:3000 --street-views --only detail-
node scripts/traffic/pilot/review.mjs detail-before detail-final --detail
```

## Sources

Adapted from © Wellington City Council [Forward Works layer 7](https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/ForwardWorksViewer/MapServer/7) and [Roads layers 1, 2 and 4](https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/Roads/MapServer) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Parking polygons from [WCC On-Street Parking](https://gis.wcc.govt.nz/arcgis/rest/services/Transportation/Parking_Spaces/MapServer/0). Property edges adapted from [LINZ cadastral parcels via WCC](https://gis.wcc.govt.nz/arcgis/rest/services/PropertyAndBoundaries/Parcels/MapServer/1). The regional inputs include LINZ terrain and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL.

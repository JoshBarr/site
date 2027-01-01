# Wellington City streets

The scene combines Wellington council streets with the regional network outside survey coverage, which gets its widths, kerbs and footpaths from aerial photos. The same prepared files work locally and on external hosts.

## Rebuild

Start with the regional terrain, buildings, traffic, street, lamp, parking and tree builds, including `.cache/terrain/osm_roads.json`. The frontage pass uses the footprint and barrier caches from the building and fence builds. It reads `.cache/buildings/footprints.json` and `.cache/details/osm_barriers.json`. To extract crossings, install GDAL and put the [Geofabrik New Zealand PBF](https://download.geofabrik.de/australia-oceania/new-zealand.html) at `.cache/traffic/new-zealand.osm.pbf`. Use the terrain Python environment with Shapely 2.1 or newer. From the repository root run

```sh
npm run build:assets -- wellington
npm run check:roads
```

The first command caches the council extracts in `.cache/traffic/wellington` and reuses the pilot's bridge survey in `.cache/traffic/street-pilot`. To refresh the survey, move both caches aside before running it again. Reading the photos takes an hour or two. When only the seal, its grades or its lines have changed, `.venv-terrain/bin/python scripts/traffic/wellington/build.py --reuse-photos` keeps the last driveways, paths, fences and patios. Do a full build once kerbs have moved. Rebuild after changes to the regional inputs, including the tree order, shrub pages or height exaggeration. If only the shrub pages changed, run `.venv-terrain/bin/python scripts/traffic/wellington/shrubs.py`. The bush floor keeps 4 m clear of these streets, so run `.venv-terrain/bin/python -I scripts/trees/build_understorey.py` after any rebuild that moves one.

The builder grades the survey against the regional surface in `.cache/traffic/wellington/base`. Each clearance pass applies the corrections to fresh inputs and checks the final surface in `.cache/terrain/surface`. The browser gets the packed result in `public/terrain-baked`. Keep the tracked survey files for future builds. Run `npm run assets:scene` to measure the runtime data.

## Bus shelters

The Wellington build fetches [WCC Shelters, Asset layer 3](https://gis.wcc.govt.nz/arcgis/rest/services/Asset/Assets/MapServer/3) and fits the bus shelter polygons to the final road edges, lamp positions and graded terrain. To update only shelters against the existing street bake, run `npm run build:assets -- shelters`. Move `.cache/traffic/wellington/shelters` aside first to fetch fresh data. Publish `manifest.json` and `obstacles.json` together with the matching street and building assets.

Use the bus flag, shelter type and operating status. Exclude conflicting train and pedestrian notes and large interchange canopies. Prefer dimensions in the installation notes when a polygon includes the foundation. Fit the open side to the kerb and allow up to 2.5 m of setback to clear asphalt and lamp posts. Leave out sites that need a foundation deeper than 1.65 m. Probe the building mesh for walls and roofs, replacing only small standalone blocks. Sites joined to larger structures keep the original building geometry.

The register is often metres out, so its polygon is only a starting point. The council's 3D city models many shelters as small buildings of their own, and those stand where the aerial photos show a shelter. [shelter_models.mjs](shelter_models.mjs) lists the small standing pieces near each site. `shelters.py` takes the nearest that is a shelter's size, height and direction, puts ours there at its size and hides it, so that one shelter isn't drawn twice. A long record with a model at each end becomes two shelters, the second under the negated ID. Where there's no model, `PHOTOGRAPHED` has positions read off LINZ's 2025 photos and `FACING` the way they look if the nearest kerb misleads. `LEFT_OUT` lists sites where the photos show no shelter. Check any new record against a photo, since a garden shed can pass (`UNLIKE`). Two models that touch each other aren't pieces of their own, so `JOINED` says which part to hide. Five more share walls with a building. Hiding those leaves a hole in it, so the council's block stays and there's no shelter.

A row in `obstacles.json` is a tile's building number and a place. A fourth value is how far from it a triangle's corners can be, for a model that shares its number with a house. Hiding a model gives the walls in that tile new numbers, so carry the [front readings](../../buildings/fronts/) over with `renumber.mjs`. Garden beds and trees keep clear of shelters, so run `scripts/gardens/build_gardens.py` and `npm run bake:plants` after moving one.

The manifest stores the council object ID, local east, drawn height, local south, yaw in radians, roof width and depth, finish and footing depth. Dimensions are in metres. Materials and advertising ownership guide the choice of model. Roof heights, seats, posters and timetables are illustrative. Check three camera views with `node scripts/shots/shoot.mjs shelters --base http://localhost:3000 --street-views --only shelter-`.

## How the surfaces meet

- Merge the council seal polygons before clipping them into 1,024 m tiles. Constrained triangulation preserves junction outlines, turning heads and holes for islands. Quantise positions on one city grid and reconcile shared vertices before grading.
- Where the survey omits a side street, `approaches.py` follows the regional street graph from a shared junction. It rebuilds the sides from the original cross-sections across tile boundaries, rounds the corners and merges the approach into the seal before grading. Both footpath detail levels then follow the same outline. This pass covers residential, living and unclassified streets. It leaves decks, ramps, routes below sea level, branches already mostly surveyed and groups longer than 512 m with the existing bake.
- Fit local planes to kerb heights close to the expected road level. Blend into a common plane near coincident centreline ends. Bound slopes along connected triangles, match bridge approaches and preserve separate highway, deck, ramp and tunnel geometry. Bolton Street reuses the pilot's bridge clearance fit.
- Review the bridge candidates printed by `check.py`. It samples 31 points along each regional bridge at least 12 m long and reports cases where the council surface covers more than 65% of them and differs by over 1 m at any one point. Check the council carriageway sections and both landings before classifying a new span in `overbridges.py`. A lower street can pass the same test.
- When the survey covers the upper road alone, add its regional ways to `SURVEYED`. The survey follows the deck grade and supplies the asphalt, footpaths, parapets and underside. Keep the regional piers, shadows and unsurveyed ramp ends. Where both roads share a survey polygon, `CROSSINGS` cuts out the span while preserving the lower street. `CROSSING_WAYS` identifies the regional decks to blend into the landings.
- [bridges.py](bridges.py) gives the bridges a structure. The building bake leaves out the council's own models of them, so nothing else in the scene has an underside or a column. [spans.mjs](spans.mjs) reads each model's outline and lists the roads and tracks that pass below. A mapped street bridge is widened to its outline, with footpaths and parapets. Seal inside an outline and 2 m clear of the ground is deck, however far it flares from the mapped line, so a junction on a bridge gets a parapet and an underside and not a retaining wall down to the motorway. Walls close the ground at both ends. Where a ramp runs under a corner, the survey joins the end of the ramp's seal to the bridge's, which was drawn at the deck's height as a wedge over the road below. `cut_back` takes it off at the outline before the mesh is built. A kerb is left open for an approach only where the approach is within 3 m of its height, so a ramp below doesn't break the parapet.
- Under each deck a beam runs along the middle on round columns, as on the motorway's viaducts. A column stands as near as it can to where even spans of up to 34 m would have it, clear of lanes, tracks and streets, and a beam is shallower where a truck needs the room. The sizes and places are a guess. The survey shows one real column, in the median under Hawkestone Street, and the rule puts it 2 m from there. Ramps and one-way pairs keep their mapped widths.
- Seal more than 3.5 m over a highway or a track is deck too, mapped as a bridge or not, as a kerb's retaining wall would stand across the lanes there. Vivian Street's did. `check.py` stops at a mapped bridge the survey covers at the same height, 5 m or more over the ground, that isn't in `SURVEYED`: it would be drawn twice. Beside a highway below, `clear_lanes` draws a footpath in until the wall at its back is out of the lanes.
- [struts.json](struts.json) has the steel struts across the bypass under Vivian Street, off the council's textured survey: both ends, local east and north, and the height of the middle, m. `trench` draws them, the upright walls they brace and a cap over the bank the lidar has behind. `clearance.mjs` keeps trees out of it. How high the walls stand over the struts is a guess.
- The seal is a survey and most decks are a map, so the seal's cut edge crosses the end of a deck at a slant, short of it on one side and under it on the other. [joints.py](joints.py) brings the seal to the deck's end line before the mesh is built, and to the deck's own height there once the grades are solved. That eases off over 10 m or more. [check_joints.py](check_joints.py) measures the step and the gap where each deck meets its road, in the packed streets. Run it before and after a change to either.
- Bare-earth lidar isn't always the road's ground beside a bridge. It has cut away the abutment on one side and left some of the deck over the street below on the other. `Heights` in [model.py](model.py) keeps to the mapped road there: where the surface lidar ([lidar.py](lidar.py), off the tree build's raster) agrees with the road and the bare earth doesn't, and under a mapped deck. A lane that goes under a bridge has the deck's height over it too, so the seal round it, where nothing's above, has to be at the road's level as well. `profileDecks` in [street_decks.mjs](../street_decks.mjs) treats a street below a bridge as an underpass for the same reason.
- [fronts.py](fronts.py) keeps the ground level from a street to the fronts of its buildings. The lidar took the verandahs along Lambton Quay for the ground, and the terrain's 2 m samples bring the bank a building is dug into out through its front. The ground is held at the street's level under the footpath and 8 m in under any roof, as drawn ([roofs.ts](roofs.ts)), whose walls come down to the street. A house up a bank keeps its bank. Among tall buildings it also gives the terrain level ground's relief, which its shading reads: the banks they hide made the lanes between them nearly black. Both go in the terrain's cuts, for the two finest levels only.
- [quays.py](quays.py) has the edges of the wharves off the port's own plan. A road that runs along one gets no kerb, berm or wall there, as they hid the wharf's face and piles.
- `dig` in bridges.py takes the ground between the bypass trench's walls down to its road, where the lidar's bank came in through them.
- At Kelburn Viaduct, council section 174 covers both the bridge and the approach to the roundabout. After separating the span from Glenmore Street, `kelburn.py` fits the regional deck to the upper kerbs and keeps the side street on the eastern landing. The four mapped lamps along the parapets use the bridge footpath heights because the regional lamp bake samples the valley floor. The same placement code follows the curved barrier on Kenepuru Link Road. Only move mapped lamps after checking which road they serve.
- The council's survey leaves State Highways to the highway mesh, so its seal stopped short of them and a kerb ran across every side street. [highways.py](highways.py) carries the seal out to the highway's edge along the council's own outline of it, wherever the two are at one level. `meet` brings the seal to the highway's height over the last 14 m. [highways.json](highways.json) lists where a side street or a shoulder carries on from which side of each length, and the highway mesh leaves out its edge line and its concrete shoulder there. `npm run bake:models` reads that file, so commit it with the survey.
- [outline.py](outline.py) rounds the corners of the outline that are too sharp for a kerb, mostly where two of the survey's sections cross. Long tapers keep theirs. A footpath's square corner gets a radius of 1.2 m, as a kerb is laid; a small island keeps its shape.
- Cut the fine terrain and clear its painted road mask by the new pavement. Check the filtered result at vertices, edge midpoints and triangle centres. The bake repairs low clearances and stops on unresolved probes.
- Fit kerbs, verges, footpaths and driveways to the same edges. Realign lamps and exclude conflicting trees, shrubs and parked cars. The cut terrain has no painted road mask under the seal, so shrubs rely on `shrubs.bin` here. It lists only those with stems on the asphalt. Kerbs, berms and footpaths keep theirs. The list also covers the regional streets, where the mask can miss the drawn kerb or a newer street. Each 256 m edge page supplies one set of profiles for both detail levels. Near pages show raised kerbs within 120 m when screen detail allows. Simpler strips extend to 450 m. Distances are measured to page bounds.
- One surface draws each piece of road. [owned.mjs](../owned.mjs) gives a mapped stretch to the highways or to the streets, and the other stops at the join instead of running on under it. Inside the survey, the council's seal takes the place of the streets. An overbridge in `SURVEYED` belongs to the survey, both ways of it, and the street below keeps its own surface under the deck.
- [lanes.py](lanes.py) works out the lines on the seal. The seal is one polygon however many roads meet on it, so each vertex carries its road's lanes: how far across, how far along, how many and which lines are solid. Where roads overlap, surveyed decks come first, then the busier road. A one-way main road or slip with no lane count is one lane. Lines stop at limit lines, at crossings and where two roads cross, and a length under 12 m between two junctions has none. The mesh is `WCC3`, eight 16-bit channels a vertex, read by [surveyGeometry.ts](../surveyGeometry.ts). [bakeRoads.ts](../bakeRoads.ts) adds the traffic islands and the undersides of decks to it with `withCaps`.
- The two maps disagree about where a road runs by a few metres, and how high it is by up to a couple. [landings.py](landings.py) stops a regional street where it enters the seal, then gives it the seal's height and crossfall there. That fades out over 10 m or more, or by the next junction if it's nearer. A strip that only runs along the seal's edge is a second copy of the same road, so it's left out.
- [paving.py](paving.py) lays the verges, footpaths and berms out from the kerbs. Each kerb point has one section, and the paving runs from one to the next. Round a tight corner straight sections would cross and fold the paving over itself, so each ends where it's really that far from every kerb: at a corner they fan out from a point, and between two kerbs they stop half way. Where a bank rises at the back, the footpath narrows along it instead of climbing it. The ground's cut down under the seal and a little past it, so a slit between two pavings shows as a ditch: `close` brings them together over one narrower than 1.2 m, and their backs stay level there.
- [posts.py](posts.py) keeps street lamps, signals and signs off every road that's drawn, the regional streets and the highways included. A post on the seal goes to the nearest kerb or island up to 9 m to its left. One with no kerb near is left out. A control's row gets two more numbers if its post has moved, how far right of the line's middle and how far on, m, and 0 right means no post. Its line stays put, and so does its timing, which is in the traffic tracks. `controls.json` has the regional squares' controls. Of two limit lines that cross or are nearer than 1.2 m, the busier road's stays.
- [parade.py](parade.py) marks out Oriental Parade, which the council surveyed before its cycle path took some of the seal: the lanes, flush median and angled bays, the promenade to the sea wall, and past the bay the new kerb and the cycle path. [parade.json](../../cities/wellington/waterfront/parade.json) has a line down the middle of the road, and everything else as how far along that and how far to its left, m, traced off LINZ's 2025 photo. Its levels are the lidar's. The kerbs it replaces are left out of `paving.py`, the lanes it repaints out of `lanes.py`, and `tracks.py` moves the cars to the lanes as painted. Buses keep to their own route lines. The same file has the sea wall, its benches and its steps, which are models ([orientalWall.ts](../../cities/wellington/monuments/orientalWall.ts)), so run `npm run bake:models` as well after changing it.
- [squares.py](squares.py) keeps the streets off the city's squares, whose own paving is in [squares/](../../cities/wellington/squares/). [streets.json](../../cities/wellington/squares/streets.json) has what the survey has wrong there, in metres east and north of the waterfront's origin: seal that has been paved over (`paved`), the edges left by that with no kerb across them (`flush`), and kerbs with grass behind them and no footpath (`verge`, and the squares in `medians`). The terrain's painted roads are cleared inside every square's outline. After changing a ring, take the ground's heights again for any model standing on it.
- [tracks.py](tracks.py) moves the regional traffic tracks clear of the council's kerbs and islands, over about 14 m each way, and moves cars coming the other way to make room. Some streets are too narrow for two cars between the kerbs, and there both give a little. Times along a track don't change, so cars still meet their lights. Sample the visible asphalt for wheel heights. An extra mapped road can appear without simulated traffic. Streets outside the WCC survey still use the regional meshes, with kerbs added along them.

Widths, kerb drops, markings, paving and island treatments are estimates. The survey does not establish a vertical datum for the kerb samples. Inspect steep retaining edges, older building footprints, traffic through islands and transitions to regional roads visually.

## What stands beside the road

The surveys disagree with each other by a metre or more, so whatever's placed from one is checked against what the scene draws, a square kilometre at a time ([drawn.ts](../../placement/drawn.ts)).

- [structures.ts](../../placement/structures.ts) finds the council's models of bridges, ramps and embankments: slabs at a road's or a railway's level, or low ones that cover it. The building bake leaves them out by place and size ([road_structures.json](../../buildings/road_structures.json)), with their lamps.
- [fit.ts](../../trees/fit.ts) moves a tree the lidar saw in a building or on a road to the nearest place there's room for it and trims its crown to fit. One with no room is left out, and so is a tall one beside a building as high as it, which is the building's own side. A raised road or rail bridge counts as a roof to the trees below it, and a crown's edge can hang over a low one.
- [kerbside.ts](../../details/kerbside.ts) moves a fence that runs just inside a road's edge out to it, and cuts one that crosses. Guard rails and walls can stand on a shoulder or a median.
- [alignment.ts](../../../src/components/scene/traffic/alignment.ts) lays out the highways for the mesh and the traffic alike. It eases the corners of the mapped line by up to 0.75 m, parts the two ways gradually where a road divides, and opens lanes over a distance. Ramps join the result, so after changing it run `node scripts/traffic/build_merges.mjs`, then bake the terrain, models and survey.

Run the first three again after the streets, traffic, trains or buildings steps. `build_assets.sh` does, in that order.

## Streets outside the survey

The council survey stops at Wellington's edge. Past it, [streets.py](../../gardens/streets.py) measures the streets in LINZ's 0.15 m photos. It cuts each street into lengths and averages each one along itself, so cars and drives drop out and the asphalt, the pale line of a kerb, the verge and the footpath remain.

- Widths go to [street-widths.json](../street-widths.json), in metres by OpenStreetMap way. [build_streets.mjs](../build_streets.mjs) draws a street that wide unless OpenStreetMap has a width for it, or it's a bridge, a ramp or a roundabout. Priority, simulated speed and lane markings still go by the class of road. A change to this file needs the `streets` step, then `wellington` again.
- [kerbside.py](kerbside.py) follows the regional streets' outline from [regional.py](regional.py) with the same kerb, verge and footpath sections as the survey's. A footpath appears only on the side and stretch where the photos show one. Kerbs stop where the asphalt runs on into a council street, a bridge or a highway, and on banks too steep for a berm. A street with measured kerbs has no painted edge line.

Where neither side of a street could be measured there's no kerb. The painted roads in the coarser terrain tiles keep OpenStreetMap's typical widths, so a street narrows slightly at a distance.

## Property frontages and road markings

This pass covers the whole region. [drives.py](../../gardens/drives.py) looks from every kerb into each section for a strip that the 2025 aerial photos show as paved, and records its line, width and tone. [frontage.py](frontage.py) uses a mapped driveway first, then a photographed one, then an inferred one. Lower Hutt, Upper Hutt, Porirua and Wellington's streets outside the council survey get theirs along the regional streets' outline ([regional.py](regional.py)), with parcels from LINZ. Drives hidden by trees or deep shade are missed. Drives, paths and patios draw as far as the streets' paint, walls only close up.

Shade and paving look alike in the photos, so the finders treat shade as unknown and look for evidence either side of it. An inferred drive is dropped where the photos show open grass across it.

- [paths.py](../../gardens/paths.py) walks from the street or the drive to the house wall, keeping to paving where it can, and keeps the walk only if nearly all of it is paved with grass or planting beside it. Where trees or shade hide the whole front of a house with no drive, it draws a straight path as a guess.
- [fences.py](../../gardens/fences.py) follows the thin straight edge a fence makes along a section's boundary, so it stands where the photo has it. The lidar tells tall ones from low walls. Under trees and in shade it carries on from what can be seen, and takes a home's sides and back as fenced. Along the street only a fence that's seen counts. Low ones along the street become the walls here. The rest go to the [fence layer](../../details/build_fences.mjs), with gaps where a drive or path goes through.
- [yards.py](../../gardens/yards.py) finds patios, which are laid here a little below the drives and paths, and decks, pools and trampolines, which go to the fence layer.

The parcel query requests geometry and object IDs only. Cut gaps in the front walls around accesses, existing barriers and parking. Mapped driveways take priority. A clear approach to a small garage or a perpendicular off-street car can supply an inferred driveway. The bake checks intervening buildings, neighbouring lots and slope. Wall finishes and path widths are estimates. The model does not know the exact position of each front door.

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

The bake checks every packed triangle against the surface used for clearance and compares the times of the traffic tracks with the originals. To repeat those checks with the bake cache present, run `.venv-terrain/bin/python scripts/traffic/wellington/check.py`. The regional audit in `npm run check:roads` checks the original network separately. The rules for kerbs, paving, posts and tracks have checks of their own: `.venv-terrain/bin/python -I test/scene/test_street_edges.py`.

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

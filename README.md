# Joshbarr.com

> Website

## Rendering the Wellington scene

The [renderer design and migration notes](docs/renderer-v2/README.md) describe how to declare mesh and impostor levels, where frame passes run, how daylight is calibrated, and how to check changes against fixed views.

The scene and model browser use directional skylight by default. Use `/scene?off=directionalsky` to compare the old hemisphere at the same time and weather.

Open `/models` in development to compare adjacent levels of detail at the same size and light. Run `npm run evaluate:lod` for an [offline comparison](docs/renderer-v2/assets.md#automatic-lod-evaluation) across sizes, angles and lighting. Use `npm run bake:impostors -- --list` to see the supported plant sheets and ship designs. Run `npm run bake:impostors -- --check wetland kaitaki` to reproduce both atlas formats and compare them with the published files. See [asset authoring](docs/renderer-v2/assets.md) for the full workflow.

For a [draft comparison](docs/renderer-v2/assets.md#trying-a-draft), run `npm run author:lod -- wetland --frame 64` and open the printed review. Use `npm run author:watch -- wetland --frame 64 --sizes 60` to rerun a single size on save. Both commands leave the published files alone.

## Rebuilding the scene's assets

Run `npm run predev` to prepare local data from the tracked surveys, then `npm run assets:scene` to measure the browser assets. Use `npm run assets:scene -- --max-mb 250 --out .cache/scene-release` with a new destination to stage those files for hosting. The command checks the 250,000,000 byte budget before copying. Keep their relative paths. Publish the manifests with their matching files.

The bake precompresses scene packs with Brotli. Next.js sets `Content-Encoding: br` and `Content-Type: application/octet-stream` for the paths matched by [`brotliPath`](next.config.ts). Set the same headers on an external host, matching the entire path relative to the staged root. Upload the files unchanged. Leave other files alone, including ship byte ranges, terrain caster pages, cloud noise and shrub atlases. Purge old cached tiles when switching encodings.

`npm run build:assets` rebuilds everything the Wellington scene is generated from (terrain tiles, trees, land cover, buildings, airport, bus routes, landmarks, port, roads, rail), in dependency order. Pass step names to rebuild only those, e.g. `npm run build:assets -- buses trains`; [scripts/build_assets.sh](scripts/build_assets.sh) lists them. The Python steps set up `.venv-terrain` on first run, and downloads are cached in `.cache/`.

The [city configuration and tile preparation guide](docs/renderer-v2/world.md#city-configuration-and-tile-preparation) explains where to change weather and transit providers, terrain corrections, distant ranges, scenery and landmark lighting.

Development startup and production builds prepare the scene locally. For a manual rebuild, run `npm run bake:models` first to prepare terrain, scenery, landmarks, airport markings, water meshes, highways, railway and tunnels. Then run `npm run bake:survey` for roads and bus shelters and `npm run bake:plants` for vegetation placement and clearance. These steps cache generated output. See the [publishing and verification notes](docs/renderer-v2/world.md#city-configuration-and-tile-preparation) before updating an external asset host.

Development startup and production builds prepare the tracked building surveys for rendering. Run `npm run bake:buildings` to refresh them during development. If you use `NEXT_PUBLIC_BUILDINGS_URL`, publish the BLD4 manifest together with its matching detail tiles and `skyline/` pages from `public/buildings-baked`. Serve both skyline shells and light files with `Content-Encoding: br`, just like the detail tiles. Refresh `public/terrain-baked` on any external terrain host at the same time so the waterfront corrections are present.

## Trees and gardens

Run `npm run build:assets -- trees landcover wellington` after building the terrain. The tree build prepares building footprints and 1 m heights and reuses the LINZ aerial photos cached for roof tones. The Wellington step refreshes road exclusions against the new tree order before packing the pages.

The tree build, `npm run dev` and `npm run build` clear road conflicts, group the first two bands in 4 × 4 neighbourhoods and the third band in 2 × 2 neighbourhoods. The final band loads per tile. Publish `public/trees/pages`, including the manifest and versioned refinement bands, along with the plant atlases and placed vegetation. Birds read the same tree pages as the renderer.

Across the region the builder measures gaps between crowns against the 2 m LiDAR canopy. Mapped woodland admits patchier stands along its edges. Near house-sized buildings, 1 m heights and green pixels in the aerial photos pick up smaller trees and hedges. These are estimates. Shadows, changes between surveys and gaps in the imagery can hide planting. The photos are only used offline.

## Local streets

The [street bake](scripts/traffic/wellington/README.md) uses WCC road surfaces, kerbs, footpaths and shelters within council coverage. The Hutt Valley and Porirua retain the regional streets described below.

The scene streams detailed street surfaces and simulated cars for nearby suburbs. Beyond about 2 km the terrain supplies the streets. Use `/scene?off=streets` to compare with the baked streets alone. Highway traffic is independent.

Run `npm run build:assets -- streets` after building terrain, highways, rail, trees and buildings. The street bake reads `.cache/terrain/osm_roads.json` and writes `public/roads/streets`. It also records underpass and tunnel approach corrections in the terrain manifest and tree exclusions in the tree manifest. Deploy those manifests together with the street tiles. A fresh terrain build needs a new street bake.

OSM supplies way IDs, bridge spans, links, lane counts and direction. Shared vertices supply junction corners and gaps in lane markings. The builder samples the terrain along both kerbs and the centreline. For bridges it measures the council deck mesh and interpolates across missing spans. Elevated ramps also use the LINZ surface mosaic cached by the tree build in `.cache/trees/dsm_7.npy`. Outside that mosaic, ramps over rail or highway crossings use the 1 m LINZ heights in `.cache/buildings/chm1m` from the roofs step. Where the survey is missing, the builder estimates elevations from the approaches and the routes underneath. Pier locations on water spans are inferred. Service roads and tunnel interiors are outside the street bake. The highway renderer provides the tunnel approaches and the tunnels layer provides the lined bores.

The builder sorts ways by OSM ID and fits one elevation profile across the network before splitting it into tiles. This extract supplies coordinates, so shared vertices use identical unrounded positions. Crossing segments without a common vertex keep separate elevations. Surveyed decks set minimum heights. Two-arm joins share both kerbs and a crossfall, and the builder fits a plane to the incoming grades at larger junctions. Vehicles and controls sample their own strip. The terrain bake cuts the ground below the pavement once. Street meshes can load and unload without changing terrain heights.

`npm run build` generates `public/terrain-baked` from the tracked survey tiles in `public/terrain` and the street tiles. It checks road clearance against the encoded output before publishing the manifest. On the 8 m and 16 m grids, it preserves the original hillsides where finer tiles cover the roads. `npm run dev` refreshes stale output on startup. Run `npm run bake:terrain` to refresh it while developing. If using `NEXT_PUBLIC_TERRAIN_URL`, serve the contents of `public/terrain-baked` there.

The builder combines OSM lane tags with road widths. Mapped stop, give-way and signal nodes come from `scripts/traffic/controls.json` (© OpenStreetMap contributors, ODbL). To refresh the extract, download the [Geofabrik New Zealand PBF](https://download.geofabrik.de/australia-oceania/new-zealand.html) and run `node scripts/traffic/controls.mjs path/to/new-zealand.osm.pbf` with GDAL installed. Rebuild the street tiles afterwards. At unmapped junctions the builder infers give-way approaches from road width, T junctions and roundabouts.

Local cars follow timed journeys across connected streets. They slow at give-way lines and stop at stop signs and red lights. Signal timing is illustrative, with a shared 30-second cycle. Local cars queue behind buses and recheck signals if delayed. Highway buses and cars can hold one another up. The local network does not model every turn restriction or resolve all conflicts between crossing vehicles. Where a local ramp and the highway share pavement, local traffic fades at the merge. The simulations do not transfer individual vehicles across that boundary.

The traffic layer shares 13 vehicle designs across three instanced mesh detail levels. The six light vehicles are the RAV4, Prius, Hilux, Hiace, Model 3 and Swift. Freight includes a rigid box truck and Scania and Mack tractors with tankers, paired 20-foot containers or logs. Close meshes rotate their wheel faces using distance travelled. In development, open `/models`, filter by `vehicles` and select **Spin wheels** on the Close view. The Far view uses simplified silhouettes with the same paint and lighting as Medium. All three levels are generated at runtime.

### Road validation

Every street bake and `npm run check` run `npm run audit:roads`. Run it independently with the published street, highway, rail and terrain files. It reconstructs each way across tiles and checks its ID and total length against a digest of the selected source ways. It rejects broken seams, lane discontinuities between marked continuations, invalid spacing, folded pavement triangles, mismatched junction heights and excessive slopes. The scene uses limits of 5.5% crossfall, 18% grade on links and 30% on other streets, allowing for centimetre height and decimetre position rounding. These are rendering choices.

The manifest lists the selected OSM bridge IDs so losing a deck or bridge flag fails the audit. For street bridges over rail and ramp bridges over surface highways, it checks the centreline and both deck edges. At crossings under a railway, highway or street bridge it checks the height of the lower road and its kerbs at the centreline intersection. Generated piers must clear street, rail and highway corridors. The scene allows 5 metres for trains and 4.5 for trucks. Level crossings must meet the visible railway within 12 cm and shared highway vertices within 10 cm.

The bake uses the upper and lower routes to set minimum deck heights and maximum underpass heights before smoothing the approaches. It ignores motorway surface returns on ramps underneath, keeps survey heights as bounds and spans the gaps between supports on unsurveyed street bridges. The audit rejects pitch changes over ten percentage points within a way, at continuations and through nearly straight pairs of arms at junctions.

The audit decodes the finest available terrain, applies the same cuts as the bake and the same cubic filter as the scene and checks the centre and halfway to each kerb at every cross-section, plus the centre between sections. Any covered sample fails the audit. Open `.cache/traffic/audit.html` to review failures, the lowest clearances and the deepest dips on bridges, with OSM and camera links. The dip ranking includes surveyed curves and is advisory. Use `.cache/traffic/audit.json` for coordinates and measurements. This tests the selected local streets and links. It cannot detect features absent from the source, resolve every shallow merge or crossing between two bridges, guarantee clearance between probes or validate every temporary terrain detail level during streaming.

Run `npm run check:roads` for the audit and regression tests. This checks the SH1 exits to The Terrace, Tinakori Road and Murphy Street, the three-lane Terrace Tunnel, deck and traffic heights at eleven crossings including The Ramp in Porirua, lane transitions, underpasses and tree clearance. The fixtures in `test/scene/roadCorridor.test.ts` use the source way IDs stored on the street strips. If OSM splits a way, follow the new IDs and check the full chain before updating the fixture.

With the dev server running on port 3000, run `node scripts/shots/shoot.mjs road-review --base http://localhost:3000 --only road-`. Inspect the ten images in `.cache/shots/road-review`. Check both tunnel entrances for terrain and retaining walls, then check that markings and vehicles stay on the upper and lower roads. The numeric checks cannot see every object drawn over a road.

## Live harbour ships

The Wellington scene shows ships in the harbour at their live AIS positions, with trails behind those under way.

- **Source:** [Open Waters AIS](https://openwaters.io/ais/), an open network of shore receivers (with [AISHub](https://www.aishub.net)'s), free for personal use. It keeps every ship's last known state and the positions heard from it, so there's nothing to listen to: one request gives the harbour, and one per ship under way gives its track.
- **`/api/vessels`:** answers from a snapshot in Upstash Redis ([src/lib/vesselStore.ts](src/lib/vesselStore.ts)). When it's 20 seconds old, the first request to take a lock (`SET NX`) fetches a new one, so Open Waters is asked at most three times a minute (plus tracks) however many people are watching. Tracks are fetched from where each ship's trail ends, so each is only the last few positions.
- **Last known good:** the snapshot never expires. If Open Waters is down, the scene keeps showing it: moored ships for up to 12 hours, ships under way until they're 10 minutes out of date.
- **Credits:** Open Waters and AISHub ask to be credited wherever the data is shown; both are listed on the [Credits page](src/pages/credits.tsx), linked from the main navigation.

## Live buses

The scene also runs Metlink's buses along their routes, with green trails.

- **Source:** Metlink's [open data API](https://opendata.metlink.org.nz) GTFS Realtime vehicle positions, the same feed as the trains (`METLINK_API_KEY`). `/api/buses` keeps trails in Upstash Redis like the trains do ([src/lib/busStore.ts](src/lib/busStore.ts)).
- **Routes:** buses run along the roads their route's trips drive, from the GTFS timetable's shapes, so there's no road network. `node scripts/buses/build_routes.mjs` builds `public/buses/routes.json` (run it after the terrain tiles, which give the heights). Rebuild when Metlink publishes a timetable that changes routes. Until then, a bus that's off every way its route goes runs straight between its fixes.

### Environment

Set these in `.env.local` for development and in the Vercel project for production:

| Variable                                             | From                                                                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash console → Redis. Without them each request fetches from Open Waters itself.                                                    |
| `OPENWATERS_TOKEN` (optional)                        | [openwaters.io/ais/token](https://openwaters.io/ais/token/). Reads work without one, but then share a rate limit with the server's IP. |

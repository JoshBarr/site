# Geometry, residency and secondary views

[Design index](README.md) · [Assets](assets.md) · [Frame](frame.md)

## Start with a common address

Wellington's survey data already has a useful index. The terrain and tree manifests share a 65,536 m square centred on NZTM (1,748,000 E, 5,428,000 N). Scene X increases east and Z increases south. Keep subtraction of the large origin on the CPU before narrowing coordinates. Write local geometry relative to a nearby cell or site. Store survey elevation in real metres and apply the [height exaggeration](../../src/components/scene/terrain/scale.ts) once where the corresponding scene height is computed. Keep sea level and object dimensions explicit.

A **cell** answers where something is and bounds its possible contribution to a view. A **page** is a unit of transfer. A **batch** groups compatible draws. The three sizes need to vary independently. A road or wire can cross several cells, a tree page covers several tiles and a single material can draw instances from many pages.

## City configuration and tile preparation

This build selects Wellington in [src/city](../../src/city). The scene imports the [city settings](../../src/city/wellington/scene.ts), [traffic rules](../../src/city/wellington/traffic.ts) and [street settings](../../src/city/wellington/streets.ts) through separate entry points. The [poller](../../infra/poller/feeds.ts) selects [providers](../../src/city/wellington/providers.ts) separately so the scene can use the same settings without importing server fetchers. A replacement provider needs to return the same observation or vehicle records.

Live feeds use `city.projection` to convert between latitude/longitude and projected east/north in metres. The scene subtracts the tile origin and points positive Z south. Wellington's survey importers and measured layouts still use NZTM. A new city needs matching survey preparation, projection and [layer selection](../../src/city/wellington/layers.tsx). That selection controls which local models and live systems mount.

The [world definition](../../src/city/wellington/world.json) shares the origin and root size with the terrain and backdrop builders. Each distant mesh has its own URL and coverage. With `BATHYMETRY` pointing at NIWA's `nzbathy_2016.tif`, run `npm run build:assets -- farland` to regenerate the South Island, Tararua Range and shared coast mask. Check the `ranges-winter` and `ranges-tararua` views in the screenshot suite.

The local bakes work from the checked-in survey files without downloading source GIS data.

- `npm run bake:terrain` applies [Wellington's ground corrections](../../scripts/cities/wellington/terrain.ts) across terrain levels, including the wharves beside Te Papa and the western edge where the distant mesh takes over. It applies street corrections before the final pack. The private surface in `.cache/terrain/surface` feeds the survey and plant tools. Each published WebP stores a coarse grid and two refinements as height differences. The bake rounds down to preserve road clearance. The maximum drop is 3/32 m within two metres of a mapped kerb or on the road, 7/32 m elsewhere at the finest level, and 31/32 m at the coarsest levels. The worker interpolates decorative relief from a coarser grid. The bake checks every height against its bound, preserves building masks and kerb distances exactly, then probes the decoded road network. The export groups the level used for hill shadows into versioned `caster-*.bin` pages. The worker reads one page at a time and slices out the original WebPs. Camera refinement depends on projected sample size, with a minimum reach around roads and coastlines.
- `npm run bake:buildings` converts the BLD3 files in `public/buildings` to BLD4 in `public/buildings-baked`. The [façade rules](../../scripts/cities/wellington/facade.ts) resolve survey labels and geometry into material and opening attributes. The worker expands the resulting runs onto vertices. After clearing streets, the bake rounds horizontal coordinates to 14 bits per tile and vertical coordinates to 4 cm steps. Where rounding would merge distinct corners, the tile carries corrections for the full column of vertices. The WIN2 layouts retain the vertex order, pane styles and vertical dimensions. Horizontal endpoints round to 1/255 of the wall width. Each layout gets the new shell hash. The bake removes obstructions and Brotli-compresses Meshopt shells and window layouts. The coarsest tiles without window layouts share files in 4 × 4 blocks. Each file holds at most 64 KiB before Brotli compression unless one tile alone exceeds that size. The bake writes separate skyline geometry and point light pages with byte ranges for each tile. The browser handles HTTP decompression. See the [hosting instructions](../../README.md#rebuilding-the-scenes-assets) for the full list of paths. Pooled WebGPU draws reconstruct positions from four normalized 16-bit words and a per-tile frame. WebGL keeps world-space floats. Camera, mirror and sun passes can independently refine the same building group.
- `npm run bake:models` writes the prepared geometry, instance transforms, painted surfaces and viewing distances to `public/scenery`. It also writes `public/airport/designators.png` and the `surfaces.bin` files in `public/lakes` and `public/rivers`. The [water bake](../../scripts/cities/wellington/water.ts) selects pond materials and computes river flow from the survey. Use `npx jiti scripts/models/bake.ts --check` after terrain preparation to check for stale output.
- Publish `roads/streets/highways/` and `roads/streets/highways.bin` together from `npm run bake:models`. The small initial pack contains the ramp surface, tyre contact index and page bounds. The renderer streams 1.5 km pages for visible carriageways and shadow casters within 9 km. It also preloads the nearest 2 km for camera turns and evicts pages beyond 18 km.
- The same model bake writes `tunnels/road.bin`, `rail/railway.bin`, `rail/overhead.bin` and `rail/track` under `public`. The [rail bake](../../scripts/cities/wellington/rail.ts) stores routing adjacency and spatial cells, station and crossing positions, lamps, barriers, tunnel interiors and portals. Local track meshes stream within 6 km. The short cable line travels with its cars, terminal, paths and stops.
- `npm run bake:survey` writes a single network to `roads/streets/prepared`. Publish it alongside `roads/wellington/prepared/edges` and the shelter pages. The GPU expands the profiles into kerbs and paths at either detail level. Only pages with bus shelters have an extra mesh in `roads/wellington/prepared/shelters`. The [road bake](../../scripts/traffic/bakeRoads.ts) resolves ramp joins and builds the tyre contact index before fitting road paint and signals.
- The [road encoder](../../scripts/traffic/roadPack.ts) preserves triangle order for the draw ranges and wheel queries. Positions use integer coordinates wherever they round-trip exactly. Normals use 12 bits per component. The street and highway bakes share the same contact index format, so rebuild both after changing it and deploy them with the matching renderer.
- `npm run bake:plants` needs prepared terrain and detail manifests. It samples the finest available terrain, selects plants and clears buildings, kerbs, rail, bus shelters and scenery. Publish `trees/understorey/placed`, including its index. A 1,024 m tile holds two byte grids for surveyed shrubs and understorey. Decoding a visible chunk uses the same cell seeds as the bake and fits plants to the current terrain height and slope. Habitat takes precedence over surveyed shrubs, so the bake can omit hidden shrubs entirely.

The sea simulation derives shelter from the existing depth map as conditions change. The prepared street and plant directories are generated locally and ignored by Git. For a read-only rebuild comparison after preparing the inputs, run the following commands.

```sh
npx jiti scripts/models/bake.ts --check
npx jiti scripts/traffic/bakeRoads.ts --check
npx jiti scripts/traffic/bakeSurvey.ts --check
npm run bake:plants -- --check
```

Use `npm run assets:scene` for a size breakdown or add `-- --out <new-directory>` to stage only runtime assets. Serve the prepared directories and their manifests together. For an external host, upload tiles before switching the manifest. BLD3 remains an input for survey tools and cannot be served to the BLD4 reader.

[Transit](../../src/city/wellington/transit.ts) defines routes, vehicle counts, peak periods and sign abbreviations. [Station settings](../../src/city/wellington/stations.ts) select weather, tide, maritime and bird observations. [Event settings](../../src/city/wellington/events.ts) map venues and teams to external IDs. Provider selection is server-only. The [airfield definition](../../src/city/config.ts) currently supports one optional runway with two ends. Its axis and threshold distances feed the runway markings, flight paths and follow camera. The Wellington survey builder supplies the corresponding lamp locations and texture bounds.

### Power tiles

Run `npm run bake:models` to rebuild `public/scenery/power` from the checked-in survey. Use `npm run build:assets -- power` to refresh the Transpower and cable source data first. The survey in [grid.ts](../../scripts/cities/wellington/grid.ts) is also used to clear buildings and vegetation around the lines.

The [bake](../../scripts/cities/wellington/power.ts) lays out the whole network before partitioning it. It resolves tower heights and rotations, conductor attachments, sag and cable depths. Each span belongs to one tile by midpoint. Its bounds include both ends and its sag. The shared `index.bin` contains the model templates, tile bounds and revisions, the substation weights and the starting point for `?grid=lit`. Publish the numbered tiles before replacing this index.

The [load estimate](../../scripts/cities/wellington/feeding.ts) weights substations by distance along connected AC lines. It is a visual approximation. Each wire stores the IDs of both endpoints so that it can light correctly with neither tower tile resident. The [city adapter](../../src/city/wellington/power.ts) converts live readings into relative loads and link direction. The renderer applies those levels to the prepared weights and animates the pulses.

Wellington uses level 3 tiles (8,192 m) with 2,000 m visibility cells inside each. On WebGPU the renderer issues indirect draws for visible cells. WebGL packs the same visible instances together. Run `PORT=3000 node scripts/shots/power.mjs` with the development server running to check the cut from Haywards to Cook Strait. Repeat with `--webgl` for the fallback.

### Scenery and landmark models

- Keep buildings in building tiles. To light a venue, supply its footprint and lighting in the [city landmark list](../../scripts/cities/wellington/landmarks.ts) and rerun the building bake. The [builder](../../scripts/buildings/landmarks.ts) stores sparse lighting runs at each level. A building crossing a tile edge shares one mask.
- Put ordinary scenery in [detail tiles](../../scripts/cities/wellington/details.ts). Wharves, cranes, container stacks, the playground and Waitangi Park fixtures use this path. The [tile builder](../../scripts/models/tiles.ts) assigns each feature once by centre on the 512 m grid and records its full bounds for loading across tile edges. Wharves keep smaller 64 m visibility sections. The renderer handles materials, tides, lights and visibility. The [park bake](../../scripts/cities/wellington/park.ts) fits paving, planting and parked cars to both terrain variants. The `survey.json` detail manifest reuses every unchanged page. Publish it with the survey parking file and the street manifest, whose optional `survey` entry lists road, edge and shelter packets.
- For an animated or interactive feature, pair the mesh in [models.ts](../../scripts/cities/wellington/models.ts) with its [site data](../../scripts/cities/wellington/landmarkData.ts). Select the packs in the city's [layers](../../src/city/wellington/layers.tsx). The [landmark controllers](../../src/components/scene/landmarks/Landmarks.tsx) read positions, focus profiles, beacon phases, turbine exposure and grid subscriptions, fountain hours and wind sensor settings from those packs. They respond to live conditions and camera distance. A lighthouse beam can remain visible after the tower drops out.

Detail cuts use metres per CSS pixel at the nearest point of the feature bounds. Smaller values show more detail. The base tile can carry a small silhouette for `farFrom` and beyond. A separate `.fine.bin` loads on approach and replaces the base below `fineBelow` once ready. At `limit` the draw disappears. Use a single mesh and a limit for inexpensive features. Count instances when evaluating the cost of a draw.

Use `?off=details`, `?off=landmarks` or `?off=cablecar` to isolate layers. With the dev server running, `PORT=3000 node scripts/shots/details.mjs` holds back a close tile and checks fallback, refinement, distant views, eviction and return. Repeat with `--webgl`. The [prepared model tests](../../test/scene/preparedModels.test.ts) check the baked budgets, tile boundaries and shader attributes.

## Build pipeline to aim for

Keep the [existing asset build](../../scripts/build_assets.sh) as the source of truth. Add metadata alongside its current products one dependency at a time.

1. Normalise survey heights and footprints. Establish a shared revision for terrain, roads and corrections. Apply road cuts, approaches and planting exclusions consistently. A finer terrain tile must not move the road deck or restore a tree to a carriageway.
2. Resolve features crossing cells before subdivision. Preserve stable feature and span IDs, shared endpoints, height constraints, materials and simplification error. Retain authoritative data for anchors, contact, following and picking even if the far geometry has fewer vertices.
3. Emit conservative world bounds, child coverage, geometric error, population counts and byte ranges. Include displacement for wind, billboards, tide and distant enlargement. Keep compact numeric arrays accessible without constructing scene objects for each feature.
4. Publish content revisions and dependencies in the manifest. Validate heights and joins against the decoded tiles a browser will use. Keep previous readers during a version change. Release dependent manifests together only after their pages exist.

The first implementation does not rewrite survey data. A useful next addition is a manifest verifier that joins a sample of building feet, road contacts, planted roots and wire spans to their terrain tile and reports disagreement in metres.

## A shared view query

The [frame schedule](frame.md#per-frame-visibility) resolves the eye, projection, horizon and secondary views before selection. Express each query with a projection, viewport, frustum, pass type and error allowance. Start with the family's current frustum checks. For terrain, bound projected error conservatively by `geometricError × focalPixels / nearestPositiveDepth`. Refine cells touching the eye instead of dividing by zero. For orthographic views use projected scale directly. Apply the same horizon convention to geometry and its bounds.

| View                | What earns work                                                                          | What must survive                                                 |
| ------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Main camera         | Visible projected detail, followed subject, imminent move                                | Coarse coverage until child pages and materials are ready         |
| Shadow              | Potential overlap with lit receivers along the active light, light-space texel footprint | Casters outside the main view, wind envelope, nearby movers       |
| Sea reflection      | Intersection with the reflected frustum and useful detail at mirror resolution           | Existing cheap stand-ins, clipping and overscan                   |
| Map and interaction | Map scale or an explicit query                                                           | Stable identity, ground contacts, retained metadata for selection |

The main camera shares a [terrain horizon](../../src/components/scene/terrain/horizon.ts) across trees, buildings and traffic. It caches heights along 256 bearings on seven rings. Each distant bounds check samples the centre bearing on the rings in front of it. Only a ridge high enough to block the centre needs a check across the whole padded width. Missing or too coarse a tile leaves that bearing open. A cutaway disables the test.

The samples follow the camera in six-metre steps. Every half-second a stationary camera checks for tile arrivals, then revisits only previously queried samples if the terrain changed. A change to a sampled height invalidates the saved draw lists. This keeps the cost of flying proportional to the bearings actually tested and lets a stationary view reuse its decisions.

Request the union of needed pages. Produce **separate draw sets** for each view. Keep a small bounded queue for decode and upload. Order work by missing coverage, followed subject, expected visible error reduction and predicted cost. Cancel requests no longer useful when cheap. Check the revision on completion, so a late arrival can warm a cache without resurrecting a superseded draw. During a hard cut, show complete coarse coverage first.

Avoid a global per-instance traversal. Candidate cells can hand spans to the existing typed loops. Track changed spans and reuse unchanged results. The child coverage mask and parent retirement must be updated together. A child that has decoded but whose shader is still queued cannot replace its parent.

## Shared residency budget

The [camera's budget](../../src/components/scene/world/budget.ts) is on by default. It uses **256 MiB on desktop** and **112 MiB on mobile**, picked to leave roughly 8–11% headroom over the [two-lap measurements](#memory-measurements-on-18-december-2026). These are provisional soft limits on CPU tile buffers. The browser, driver and other scene assets need additional memory. The mobile setting follows the scene's quality profile.

1. After the first view, [frame pacing](../../src/components/scene/pacing.ts) checks the three stores' running byte totals plus buffers still awaiting upload after the drain. A normal frame reads counters in constant time. The full [cache inspection](#tile-memory-accounting) runs only on request.
2. At the limit, pause distant building preloads and speculative tree preparation. Resume below 98% to avoid toggling on every arrival. Camera requests, shadow and mirror selection, and already admitted work continue. A brief decode backlog alone cannot evict a tile.
3. After selection and read dispatch, if retained storage itself exceeds the limit, ask owners in rotating order to release cold data. Each pass removes at most four entries across all owners. Wait four frames between successful passes and thirty frames after a pass finds nothing. Count bytes from the actual drop in backing storage.

| Owner     | What can be released                                                                           | What stays protected                                                                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Terrain   | Normal tile replacement reuses slots in place.                                                 | Fixed array textures, pinned ancestors and reusable worker buffers.                                                                                                |
| Buildings | Idle standalone geometry and lights, oldest first.                                             | Preloaded levels, active views, held parents, requested siblings and shared chunks.                                                                                |
| Trees     | Validated packed pages in order of last copy, then idle standalone tiles in order of last use. | Camera and shadow selections, reads in progress, shared instance buffers and any pack with a protected neighbour. Keep packs while the camera has queued requests. |

Each family still applies its own triangle, instance or slot limit. Evicting a pooled tile makes a range reusable without reducing allocated capacity. When the active or fixed footprint is too large the report keeps showing the excess. The budget never lowers resolution, shortens view distances or changes fallback rules.

Use `?off=budget` for the previous local limits, or `?residencymb=170` to exercise pressure. With `?cost&memory`, `window.__cost.memory.snapshot().budget` gives the limit, retained bytes, excess including the decoded queue, preload pause state, and cumulative pressure frames and released bytes. Releases describe turnover over time. A page can be loaded and released again. The [memory report](../../scripts/perf/memory.mjs) checks the running totals against an independent inspection at each sample.

```sh
EXTRA='memory&residencymb=170&readtrace' DELAY=80 OUT=.cache/perf/budget-tight node scripts/perf/cameraPaths.mjs --stream
EXTRA='memory&residencymb=170&readtrace' DELAY=80 OUT=.cache/perf/budget-tight-gl node scripts/perf/cameraPaths.mjs --stream --webgl
EXTRA='memory&residencymb=170&readtrace' DELAY=80 OUT=.cache/perf/budget-ahead node scripts/perf/cameraPaths.mjs --ahead
node scripts/perf/memory.mjs .cache/perf/budget-tight .cache/perf/budget-tight-gl .cache/perf/budget-ahead
npx jiti scripts/perf/liveStream.ts .cache/perf/budget-tight .cache/perf/budget-ahead
```

The tree recorder starts with the packed pages actually retained, then records pressure pauses and releases. The offline replay holds those decisions fixed alongside the other families' recorded work. Use live runs to compare different byte limits.

### Residency checks on 18 December 2026

Chrome WebGPU on M1, with `EXTRA=memory` on the [standard flyover](migration.md#wellington-flyover). The independent cache inspection matched the running budget at every leg boundary. No default run paused preloads or triggered a budget eviction. Frame scale and AO both stayed at 1.

| Quality profile                            | Frames | FPS | Over 20 ms | Final retained |   Limit |
| ------------------------------------------ | -----: | --: | ---------: | -------------: | ------: |
| Desktop, two laps                          |  7,200 |  60 |          0 |     236.74 MiB | 256 MiB |
| Mobile settings in desktop Chrome, one lap |  3,600 |  60 |          0 |     100.51 MiB | 112 MiB |

For a coverage check use `node scripts/shots/buildings.mjs --pressure`. Repeat with `--webgl`. These tests force a 1 MiB limit, below the terrain allocation alone. On both backends the lower detail remained drawable while the response was held, the finer data appeared after release and the camera cut rebuilt the view lists. The WebGPU mirror also refined before its scheduled expiry.

With the 170 MiB override and an 80 ms delay per tree file, the five-move WebGL run ended at **169.66 MiB**. It released 31.36 MiB of standalone building buffers and 1.61 MiB of tree data cumulatively. WebGPU ended at **212.44 MiB**, still 42.44 MiB over the test limit. It released 1.54 MiB of packed tree pages. Its shared allocations remained in place. The stress test shows why a hard cap would require a separate decision about pool sizes or geometry quality.

Across these two captures the offline camera-only replay reproduced the observed tree record shortfall on all 3,217 frames. In the additional WebGPU run with prediction enabled, 54 forecast reads started while there was room. None started during the 1,428 recorded frames under pressure.

## Tile memory accounting

Open the scene with `?cost&memory` and call `window.__cost.memory.snapshot()` for byte counts. Each cache reports the arrays it owns, even for tiles outside the current view. Inspecting a cache leaves its selection, eviction order and upload priorities alone. The [camera's recorder](../../src/components/scene/world/memory.ts) walks the caches only on request. The tool measures the three streaming caches. Other scene assets, render targets, object overhead and browser or driver internals are outside its scope.

| Field                       | Interpretation                                                                                                                                                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `capacity`                  | Bytes allocated for shared tile data. A terrain layer or building range remains allocated after eviction.                                                                                                                                  |
| `reserved` and `payload`    | Bytes occupied inside that capacity and the data stored in those ranges. Tree tiles reserve whole 256-record slots. Their difference is padding. Free ranges can be scattered across chunks.                                               |
| `retained`                  | CPU backing buffers for pools, standalone data, indirect draw lists and the tree slot table, packed tree pages and reusable terrain buffers. Each backing store counts once, including subarrays and shared shadow and mirror data.        |
| `gpu`                       | Logical size of the corresponding textures, attributes and command buffers if uploaded. GPU allocations can be lazy, padded or shared. Keep this figure separate from CPU storage.                                                         |
| `decoded` and `peakDecoded` | Actual decoded buffers awaiting installation now and the highest simultaneous total since the last reset. This includes window lights and just the newly arrived tree records. The upload budget can reserve a full prefix for relocation. |
| `largestScratch`            | Largest temporary input and working arrays for one successful decode. Terrain counts the file and RGBA readback. Buildings count the file and raw vertex and light arrays. This excludes native image, canvas and codec storage.           |

Reusable terrain buffers stay in `spare` during transfer to the worker. When the result arrives its single backing buffer moves to `decoded`, then back to `spare` after installation. A packed tree file enters `pages` only after validation. Individual slices enter the queue independently. On WebGL, standalone arrays can retain more CPU bytes than their visible views upload. Tiny shared primitive shapes, near-tree models and the experimental virtual shadow caches are excluded.

Call `window.__cost.memory.resetPeaks()` to start another interval. Buffers already waiting stay counted. The capture scripts do this after the opening sample, then at each leg or gesture. Each `memory.json` contains byte counts. The report prints MiB. The largest sampled retained size can miss growth between inspections. The queue peak includes arrivals between inspections.

```sh
EXTRA=memory OUT=.cache/perf/memory-flyover node scripts/perf/flyover.mjs
PHONE=1 EXTRA=memory OUT=.cache/perf/memory-phone node scripts/perf/flyover.mjs
DELAY=80 EXTRA=memory OUT=.cache/perf/memory-webgpu node scripts/perf/cameraPaths.mjs --stream
DELAY=80 EXTRA=memory OUT=.cache/perf/memory-webgl node scripts/perf/cameraPaths.mjs --stream --webgl
node scripts/perf/memory.mjs .cache/perf/memory-{flyover,phone,webgpu,webgl}
```

### Memory measurements on 18 December 2026

Two continuous WebGPU laps in Chrome on M1. Desktop used 1,440 × 704 at 2× DPR. The mobile profile used a 390 × 844 touch viewport at 3× DPR on the same computer. Both recorded 7,200 frames at 60 FPS, with no frames over 20 ms and scale and AO at 1. The mobile run tests the scene's quality settings. Device memory pressure and phone frame rates require a real handset.

| Tile storage in MiB                                  | Desktop | Mobile profile |
| ---------------------------------------------------- | ------: | -------------: |
| CPU retained at the runway before movement           |  147.99 |          63.09 |
| CPU retained after lap one                           |  229.34 |         100.51 |
| CPU retained after lap two                           |  236.74 |         100.51 |
| Terrain at finish, including reusable buffers        |   83.81 |          32.63 |
| Buildings at finish, including lights and commands   |  127.04 |          54.59 |
| Trees at finish, including packed pages and commands |   25.89 |          13.29 |
| Logical GPU size at finish                           |  233.10 |          97.56 |
| Peak decoded queue across all three families         |    4.20 |           2.94 |
| Largest scratch measurement for a single job         |    0.83 |           0.83 |

**Buildings account for the extra allocation on lap two.** A new geometry chunk first appeared in the Karori sample, adding 7 MiB plus draw lists. Across leg boundaries the highest building payload was 96.98 MiB on lap one and 97.03 MiB on lap two. At the finish, 96.54 MiB occupied 125.25 MiB of capacity. Of the 28.71 MiB free, 18.56 was in vertex ranges, 8.29 in index ranges and 1.86 in light ranges. A new tile needs compatible contiguous vertex and index ranges in the same chunk. Inspect the available runs at allocation time before treating that free space as recoverable.

The terrain pool stayed fixed at 81.89 MiB for 256 slots and 30.71 MiB for 96 mobile slots. Six reusable buffers added up to 1.92 MiB. On desktop one of them was awaiting installation at the first lap boundary. The desktop tree pool held 11.52 MiB of records in 12.55 MiB of slots out of 23.84 MiB at the finish. Mobile used 9.03 MiB of 11.92 MiB. Neither run grew the tree pool.

The separate free flight, orbit, harbour flight, walk and cut, and map captures used 1,024 × 640 with 80 ms extra delay on tree files. The final building payload was 97.02 MiB on both backends. WebGPU retained 104.46 MiB for those buildings with pools and commands. WebGL kept 97.02 MiB of standalone arrays. In all ten movement samples, the tree record bytes matched eight times the independent stream recorder's final record count.

## Read and decode admission

The main camera owns [read admission](../../src/components/scene/world/admission.ts). Each selector reports its outstanding tiles and offers only work eligible under its own capacity and fallback rules. At frame priority 0.9, after the mirror and building selections, the camera starts the most urgent reads. A declined foreground request stays in the family's queued count. The next selection considers it again only if still needed. A declined distant city preload returns to its queue. An unused forecast releases its reservation.

After first paint, the existing six terrain slots, four building slots and six tree slots give a combined limit of 16 outstanding tiles. An admitted tile holds its slot until installation or failure. Recounting each frame includes decoded pages still waiting to upload and drops disposed caches. Each terrain or building worker fetches and decodes in one operation. The scheduler preserves those worker pools, the building fallback on the main thread, and the existing first-view concurrency. A standalone preview starts work immediately.

1. Admit ordinary camera work, missing coverage first. Keep a slot for each idle family so a cut can introduce a new request.
2. Lend spare slots to first tree bands whose packed page is already in memory. A copy from that page can go ahead even when the six regular slots are busy. An unresolved or failed page still needs a regular slot for its network request.
3. Admit secondary views, then background preparation. Loans and background work leave a camera slot in each partly occupied family. The local shadow and speculative limits still apply.

Use `?off=admission` for independent starts with the same upload scheduler. The [recorder](../../scripts/perf/streamCapture.mjs) enables [stage timing](../../src/components/scene/world/readTrace.ts) with `?cost&readtrace` during each movement. To reproduce the comparison, run each capture in a fresh browser.

```sh
PORT=3000 DELAY=80 EXTRA='readtrace&off=admission' OUT=.cache/perf/reads-local node scripts/perf/cameraPaths.mjs --stream
PORT=3000 DELAY=80 EXTRA=readtrace OUT=.cache/perf/reads-coordinated node scripts/perf/cameraPaths.mjs --stream
node scripts/perf/reads.mjs .cache/perf/reads-local .cache/perf/reads-coordinated
```

**Wait** measures consecutive frames requesting the tile at its current urgency before it gets a slot. **Transfer** includes fetching and reading the response. **Decode** starts with the available file and includes bitmap conversion for terrain. **Service** runs from dispatch until the result reaches the main thread, including any worker messages. Tree service covers the page reader, including shared fetches and in-memory slices. **Installation** measures the wait for the upload queue plus the work to place the tile. Total time uses each completed request's own intervals before computing percentiles. The report lists unfinished reads separately.

### Admission measurements on 18 December 2026

Two pairs of Chrome WebGPU captures on M1 at 1,024 × 640, reversing the run order for the second pair. Each follows free flight, orbit, the harbour flight, a walk and cut, and map movement. The test adds 80 ms per tree file after startup. Gestures and page availability can vary. The table shows p95 milliseconds, with the two runs separated by a slash.

| Measurement                                          | Independent starts | Shared admission |
| ---------------------------------------------------- | -----------------: | ---------------: |
| Harbour flight, missing coverage to installation     |          816 / 801 |        564 / 631 |
| Free flight, missing coverage to installation        |          100 / 100 |          98 / 97 |
| Walk and cut, missing coverage to installation       |            16 / 16 |          15 / 16 |
| Tree coverage waiting for a slot, all routes         |          701 / 650 |        423 / 517 |
| Terrain detail to installation, all routes           |          445 / 447 |        460 / 448 |
| Building detail to installation, all routes          |          205 / 164 |        164 / 163 |
| Secondary building views to installation, all routes |          199 / 281 |        214 / 428 |

During the harbour flights 81 and 91 cached prefixes used spare slots. Terrain and building coverage had zero frames of admission wait in both pairs. Secondary building requests could wait longer, especially during the second shared run. The terrain and building p95 decode costs for detail stayed below 6 ms and 2 ms respectively. Keep fetch and decode together while the waits before dispatch dominate.

The [Wellington flyover](migration.md#wellington-flyover) at 1,440 × 704 and 2× DPR kept render scale and AO at 1 throughout. The first pair of laps ran at 53.08 and 51.89 FPS. A control lap with `off=admission` ran at 53.20 FPS. A second pair with shared admission ran at 53.31 and 58.49 FPS. After system load dropped, the same build ran at 59.95 and 60.00 FPS with three frames over 20 ms out of 7,200 (0.04%). All three were in Miramar on lap one. The earlier slowdown remains [open](side-quests.md#open). The repeatable gain here is quicker camera coverage when tree transfers are delayed.

## Shared upload priorities

The [arrival queue](../../src/components/scene/arrivals.ts) compares the current [reason for a request](../../src/components/scene/world/residency.ts) across all three tile families. Each selector keeps its own distance and LOD rules.

| Order                   | Terrain                              | Buildings                                     | Trees                                                  |
| ----------------------- | ------------------------------------ | --------------------------------------------- | ------------------------------------------------------ |
| Missing camera coverage | A patch has no usable height source  | No drawable parent covers the requested group | The camera needs a tile with no usable records         |
| Visible detail          | A patch borrows an ancestor          | A parent covers the group while siblings load | The camera needs more records than the resident prefix |
| Other views             | Regional shadow map                  | Near shadow, sea reflection, mid shadow       | Camera tiles within the near shadow map                |
| Preload                 | A previous request has lost its view | Distant city preload or a withdrawn request   | Forecast or a band no longer needed                    |

Among equally urgent pages the ground goes first, then buildings, then trees. Only pages in the same family and class compare local priorities. A tile keeps its claim through decoding. Repeated selection can promote or demote it right up to installation. For instance, a shadow read that comes into the camera can fill a gap before a terrain refinement. A held building parent still waits for the full set of visible children. The terrain mirror borrows resident data without issuing reads.

[Frame pacing](../../src/components/scene/pacing.ts) drains the queue before building any draw lists. Normal motion uses the latest completed selections. On a marked camera cut, one selection runs before the next budgeted drain so the new views can reclaim pending work. Late pages can warm the caches. Each view still decides what to draw.

The first view drains everything. Each subsequent upload budget allows 2 ms and 1 MiB, halved on frames with a scheduled refresh. The first tile can exceed either limit. Consecutive cuts can defer at most one drain in a row. If a refinement exceeds the remaining bytes, try the first refinement of each other family. This preserves sibling order and never bypasses missing coverage. Pending uploads keep their existing read slots, which bounds the decoded backlog. Distant city preloads and speculative tree reads pause while any uploads remain queued. Worker counts, resident memory limits and eviction policies stay local to each family.

### Check the order in motion

Use `?off=residency` for the layer-first upload order without cut deferral or preload throttling. Both runs use the current selectors. `?off=arrivals` bypasses the queue entirely.

```sh
PORT=3000 DELAY=80 EXTRA=off=residency OUT=.cache/perf/residency-layer node scripts/perf/cameraPaths.mjs --stream
PORT=3000 DELAY=80 OUT=.cache/perf/residency-demand node scripts/perf/cameraPaths.mjs --stream
npx jiti scripts/perf/liveStream.ts --residency .cache/perf/residency-layer .cache/perf/residency-demand
```

An **inversion** is a frame that installed a less urgent page while a more urgent page was still waiting at the end of the drain. **Waits** sum the extra frames between the first possible installation and the actual installation across pages with camera demand at installation. A tile arriving between frames and going in on the next frame adds zero. The foreground p95 and unmet demand columns describe trees only. The gestures run independently and can produce different paths and request counts.

### Movement results on 18 December 2026

Chrome WebGPU on M1, 1,024 × 640, two runs per order with 80 ms extra delay per tree file after startup. Each run covers free flight, orbit, the harbour flight, a walk and cut, and map movement. Across 3,210 frames per order, both had two intervals over 20 ms.

| Across both runs                                      |   Layer first |  Demand first |
| ----------------------------------------------------- | ------------: | ------------: |
| Frames with an inversion                              |           266 |             0 |
| Camera uploads                                        |         2,152 |         2,248 |
| Extra frames waiting for uncovered pages              |           322 |            10 |
| Extra frames waiting for terrain, all camera demand   |           544 |           575 |
| Extra frames waiting for buildings, all camera demand |           301 |           218 |
| Extra frames waiting for trees, all camera demand     |           731 |            48 |
| Free flight tree read to installation, p95            |  249 / 300 ms |  101 / 102 ms |
| Harbour flight unmet tree demand                      | 7.12% / 6.94% | 4.80% / 4.44% |

The tradeoff was a small increase in terrain waits. The sums count queued pages, so several pages can accrue a wait on the same frame. A camera request can also be hidden by hills. These measurements describe availability before final culling.

At the Mt Victoria cut, terrain refinements of about 328 KiB each left space in a 512 KiB frame. With strict ordering within the detail class, tree tiles `34/32` and `34/33` waited 23–24 frames after decoding. Letting the next equally urgent family use the space reduced this to five frames in the run that needed both bands. The repeat already held them after the harbour flight. The [mixed queue tests](../../test/scene/arrivals.test.ts) cover this case independently of route timing.

The final [Wellington flyover](migration.md#wellington-flyover) matched all 7,200 archived camera positions at full scene scale and AO. Both laps ran at 60 FPS with zero intervals over 20 ms. Main-thread p95 through submission was 7.1 and 7.2 ms. An [earlier run](side-quests.md#open) had a burst of stalls on the opening legs which did not recur on the repeat or the final run.

## Camera prediction

The [camera observer](../../src/components/scene/world/PredictionRecorder.tsx) mounts with `?predict`. It samples the root camera at priority 0.85, after current tile selection at 0.8 and before dispatch at 0.9. It uses elapsed frame time, so a frozen scene can still have a moving camera. Only `?predict` saves the trace in memory and exposes the recording controls. Recording by itself makes no requests for scene data.

The [predictor](../../src/components/scene/world/prediction.ts) produces eye position, orientation and vertical field of view 250, 750 and 1,500 ms ahead. The horizons are experimental. Confidence is a relative weight based on recent consistency and forecast duration. Forecasts are available for offline analysis.

- **Free motion and following.** Estimate translation and angular velocity from consecutive poses. Walk and the controls already ease movement. Smoothing speed again lagged behind turns and stops in the first replay. Reduce the forecast distance on inconsistent movement, bound turns and drop momentum immediately on a reversal.
- **Orbit and zoom.** When rotation around a fixed target explains the observed eye movement, continue the arc around that target. The controls also know the requested distance during a dolly. Limit radial motion to that endpoint while allowing the target to pan.
- **Set views.** Sample the same [flight curve](../../src/components/scene/frame/flight.ts) used to move the camera, including pivot turns and the cloud ceiling. Sample only the active flight at observation time. The destination holds after its planned arrival. Interruption, future ground clearance, a moving vehicle and the next user input are not known in advance.
- **Discontinuities.** Cuts, clock seeks, gaps over 250 ms, aspect changes and large lens jumps reset the estimate. The replay counts forecasts across a break separately and never interpolates across it. An ordinary stop, turn or cancelled glide still counts towards prediction error.

### Record and replay

Open [the scene with recording enabled](http://localhost:3000/scene?predict). The last 5,400 frames stay in memory. In the browser console use `window.__prediction.reset()` before a manoeuvre, `window.__prediction.latest` to inspect current estimates and `window.__prediction.save()` to download the trace locally. Replay any saved recordings with `npx jiti scripts/perf/predict.ts path/to/wellington-camera.json`.

For the repeatable routes, use a running development server and the recorded API inputs from the shot harness.

```sh
PORT=3000 node scripts/perf/cameraPaths.mjs
npx jiti scripts/perf/predict.ts
PORT=3000 node scripts/perf/cameraPaths.mjs --webgl
OUT=.cache/perf/camera-review-webgl npx jiti scripts/perf/predict.ts .cache/perf/camera-webgl/*.json
```

Open `.cache/perf/camera-review/review.html` to scrub the results. The [replay](../../scripts/perf/cameraReplay.ts) interpolates ground truth by time. Compare holding the current pose, continuing the last velocity and rotation, the motion estimate with orbit and zoom support, and the same estimate with a known flight. A flight can only contribute after the operator selects a destination.

The replay runs the desktop tree camera selector against the local manifest, including road exclusions, the packed first bands and individual finer bands. For each forecast, subtract the current view's requirements from both the predicted and actual future sets. **Precision** is the fraction of proposed bytes actually needed. **Recall** is the fraction of newly needed bytes anticipated. Sum over forecast origins, counting each packed file once per comparison. The same bytes may appear at many origins. This ignores prior residency, eviction, transfers, shadow work and latency.

One Chrome WebGPU run on 17 December 2026 at 1,024 × 640 gave these results at 750 ms with flight hints enabled.

| Route                                      | Median eye error | 90th percentile | Precision | Recall |
| ------------------------------------------ | ---------------: | --------------: | --------: | -----: |
| Free flight with strafe, turn and reversal |          189.6 m |         774.9 m |     86.7% |  79.8% |
| Orbit followed by a stop                   |            4.0 m |         371.1 m |     87.1% |  94.4% |
| Fly to Up the harbour                      |          <0.01 m |          0.03 m |      100% |  96.5% |
| Map pan, abrupt zoom and reversal          |           46.0 m |       7,039.5 m |     33.2% |  38.6% |

In that free-flight trace the 250 ms forecast reached 94% precision and 87.1% recall. Straight extrapolation was competitive in free flight, while the orbit model reduced the median error from 167.5 m to 4.0 m. A separate cut recording excluded 45 comparisons at 750 ms. The large map errors include the time before the wheel gesture was observable. Start any scheduling experiment with short free-flight forecasts and evaluate known flights separately. Do not reserve resources for long map predictions on this evidence.

## Tree streaming replay

[Capture](../../scripts/perf/streamCapture.mjs) the existing camera-only tree loader on a settled `?cost&predict` page. [Replay](../../scripts/perf/treeStream.ts) the same requests offline under different scheduling policies. No speculative reads run in the browser. To repeat against the local scene server, run these commands from the project root.

```sh
PORT=3000 node scripts/perf/cameraPaths.mjs --stream
PORT=3000 DELAY=80 OUT=.cache/perf/streams-80 node scripts/perf/cameraPaths.mjs --stream
PORT=3000 DELAY=80 CAP=500000 OUT=.cache/perf/streams-tight node scripts/perf/cameraPaths.mjs --stream
PORT=3000 DELAY=80 OUT=.cache/perf/streams-webgl-80 node scripts/perf/cameraPaths.mjs --stream --webgl
npx jiti scripts/perf/streamReplay.ts .cache/perf/streams .cache/perf/streams-80 .cache/perf/streams-tight .cache/perf/streams-webgl-80
```

Open `.cache/perf/stream-review/review.html` and choose a capture, route and policy. The [report generator](../../scripts/perf/streamReplay.ts) also writes `results.json`. Each capture runs the five routes in sequence. Every comparison starts from the actual warm state at the start of that route. Speculative state never carries between routes. The delay adds 80 ms to each tree file request after warm-up. It does not impose a bandwidth limit.

- **Recorded** reconstructs the shortfall from actual read starts and installation frames. **Current** reschedules from the same starting cache and camera demand. Check their agreement before interpreting any deltas. The selector records demand at its own frame phase. Predictions use only the camera and any known flight path at the end of that frame.
- Each replay accounts for retained packed pages, shared downloads, road exclusions, cumulative band sizes, six regular slots held through installation and whole-tile eviction by last use. The simulation reuses a recorded spare slot only for the same tile with its packed page already available. The recorder logs when each terrain and building page became ready, its byte and time costs, and its claim on each drain. The simulation supplies these to the same queue alongside simulated tree reads. If a simulated upload moves later, its last recorded claim still applies. The simulation keeps non-tree read timing fixed. Use the [live comparison](#check-the-order-in-motion) to test changes that affect those reads.
- Earlier layer-first captures use their original per-frame totals. A verification run on 18 December matched the browser's tree record shortfall on all 1,583 frames with the shared priorities and all 1,609 frames in the earlier capture.
- **Adaptive** looks ahead 250 ms in exploration and 750 ms during a known flight. It skips forecasts below 0.15 confidence. After serving current demand it can start one background read at a time, leaving one more slot free. A current request can promote that read. Early installs must fit the tree target at admission, counting pending work. The reserve variant leaves a further 20% free. The fixed horizons apply the same rule to every move.
- **Fetch only** waits for current demand to install, retaining packed pages and up to 1 MiB of staged fine files. **Cached pages** only brings forward installation from packed pages already in memory. Both use adaptive timing.
- **Unmet demand** is the sum of missing tree records multiplied by frame duration, divided by the equivalent total requested. Each tile's demand is capped at its usable records after road clearing. The selector requests trees even behind hills. The metric measures availability before occlusion. A worse frame has more missing records than the simulated current policy.

### Results from 17 December 2026

At 1024 × 640 in Chrome, the simulation of current behaviour matched the reconstructed shortfall on all 6,382 frames across 20 captures. Each comparison below shows the relative reduction in unmet demand against the simulation for that same route. The normal desktop target was 2.5 million trees.

| Capture                    | Policy                | Free flight | Orbit | Harbour flight |
| -------------------------- | --------------------- | ----------: | ----: | -------------: |
| WebGPU local               | Adaptive              |       77.5% | 79.7% |          21.6% |
| WebGPU +80 ms              | Fetch only            |       14.2% |  4.0% |           9.6% |
| WebGPU +80 ms              | Cached pages          |       24.5% | 13.9% |          10.7% |
| WebGPU +80 ms              | Adaptive              |       46.5% | 30.2% |          21.1% |
| WebGL +80 ms               | Adaptive              |       38.6% | 35.2% |          27.2% |
| WebGPU +80 ms, 500k target | Adaptive              |       49.3% | 34.3% |           9.1% |
| WebGPU +80 ms, 500k target | Adaptive with reserve |       49.3% |  9.1% |           0.0% |

The absolute effect was largest on the harbour flight. With +80 ms on WebGPU, adaptive installation brought unmet demand from 7.540% to 5.945% there, 1.221% to 0.853% in orbit and 0.111% to 0.060% in free flight. The flight added one file (13.3 KiB) and 37 KiB of upload reservations. Free flight and orbit read the same total bytes. Cuts and map motion saw negligible benefit. Always looking 750 ms ahead improved the delayed orbit result to 34.4% but read an extra 23 KiB.

With the smaller cache, the harbour flight evicted eight more tiles and made 21 frames worse. Leaving 20% free avoided those regressions by giving up all early work on that flight. The subsequent cut needed 81 band reads at the smaller target and 10 at the normal target, even without speculation.

These are single recordings per condition. The model holds the camera, frame intervals and other layers fixed. It uses measured read times per file and installation costs per band, falling back to the route median read time and mean installation cost for unseen work. File bytes are raw payloads and upload bytes are reservations. This led to testing one spare slot and a cache reserve in the live scene, skipping map motion and discontinuities.

## Building selection and residency

[Buildings](../../src/components/scene/buildings/Buildings.tsx) use the [shared coverage walk](../../src/components/scene/world/coverage.ts) across the city's existing quadtree. The camera, near shadow, sea reflection and mid shadow each get a separate set of tile identities. The four sets can choose different detail at the same spot. The [planner](../../src/components/scene/buildings/views.ts) combines their page requests and the [cache](../../src/components/scene/buildings/tiles.ts) owns the resulting buffers. The decoder routes all slices of one skyline page to the same worker. It retains the page until the cache is disposed, up to 2.85 MB across Wellington. Daylight views skip the skyline point lights. As dusk approaches the cache can add them to a resident tile while its geometry stays visible.

- After the main camera moves, the ocean publishes a reflected camera with the actual tide, oblique clipping and overscan. It clears the view when skipped or unmounted. Mobile quality omits building reflections. Night still allows window sprites in the mirror when the building shells are disabled.
- At priority 0.8 the planner tests each active frustum against conservative bounds for the tile and its descendants. The current distance thresholds are relative to the main eye in all views. Only the camera applies terrain horizon rejection, and only when the sampled horizon is still close enough to the eye. For mid shadows, the planner projects the tile bounds away from the sun using the cached shadow camera. It skips casters whose shadows cannot reach either the main view or the reflection, allowing five metres for filtering.
- Each view retains a ready parent until all its required siblings can take over. A failed download cannot evict that fallback. With no drawable parent a cold view keeps any children it has and reports the gap. Coarse levels can omit small houses by design. The terrain keeps their painted footprints according to the main view alone.
- Within a pass, coarse pages precede finer ones, then distance breaks ties. Camera demands take precedence over near shadows, the reflection, mid shadows and finally preloading. A page shared by several passes is requested once. The four in-flight slots include decoded tiles waiting for upload. Background work leaves a slot for a new camera request and does not hold up the reveal. A cut reprioritises pending uploads. Late completions can warm the cache without changing a draw list directly.
- The triangle budget reserves preloaded levels and the main camera's detail first. The preload limit is level 4, so level 5 skyline tiles stream on demand. Extra views refine a sibling group only when its additional triangles fit. Shared pages count once. As before, active camera coverage can exceed the target and idle detail is evicted first. Desktop has a 4.5 million triangle target and mobile 1.8 million. The shared [arrival queue](../../src/components/scene/arrivals.ts) retains the frame's time and upload limits, including the one-tile minimum.
- The WebGPU pool writes per-pass commands and the standalone path sets mesh and sprite layers. A change in caster identities requests a refresh from the existing shadow scheduler. Rendering a cached map and deciding which pages to keep available for its next refresh are separate operations.

The planner reuses its selections when the camera position, all four frusta, light demand and cache version match. Page installation, failure and eviction invalidate the result. Even on a hit, renew demand each frame to keep parents resident, retry queued pages and promote loads into the main view.

### Inspect and reproduce

With `?worldQuery`, `window.__worldQuery().buildings` exposes the latest whole-city plan. `camera`, `near`, `mirror` and `mid` are selections before final draw filtering, and `wanted` is the union of page keys passed to the cache. `triangles` is the reservation estimate. `limited`, `fallback` and `missing` count budget stops, held parents and uncovered leaves across the views. The separate waterfront report below records actual layer and batch membership when each pass runs.

The [browser test](../../scripts/shots/buildings.mjs) delays a fine tile outside the camera at Waitangi Park. It checks both the chosen pages and real submissions, releases the tile, checks the refined shadow and then cuts to the harbour.

For a visible example use `park-sunset`. Looking east across the waterfront, the low sun comes from behind the camera. Compare the shadow on the foreground façade and the trees below it. The `park-morning` view looks back in the other direction. The wider caster coverage can increase transfers and shadow work, particularly at a low sun angle.

```sh
npm test -- test/scene/buildingViews.test.ts test/scene/buildingCache.test.ts test/scene/buildingPool.test.ts test/scene/worldQuery.test.ts
PORT=3000 node scripts/shots/buildings.mjs
PORT=3000 node scripts/shots/buildings.mjs --webgl
views=park-sunset,park-morning,wetland-close,waterfront-night-clear,overview-evening-fine
node scripts/shots/shoot.mjs camera-only --base http://localhost:3000 --only "$views" --params off=buildingviews
node scripts/shots/shoot.mjs per-view --base http://localhost:3000 --only "$views"
node scripts/shots/compare.mjs camera-only per-view
```

## Preserve the tree stream

The [tree records](../../src/components/scene/trees/manifest.ts) are eight bytes each. Current 1,024 m tiles expose progressively denser prefixes. [Tree pages](../../src/components/scene/trees/pages.ts) group the first two bands in 4 × 4 neighbourhoods, the third in 2 × 2 neighbourhoods and the densest band by individual tile. The layout contributes to the version in the page URL.

The desktop policy draws full density to 2,500 m, admits distant trees to 20 km and allows near models to 200 m. Mobile limits reach to 12 km and near geometry to 100 m. Density thinning, card size compensation, close model transitions and residency are separate controls. Changing one can otherwise appear to save work by silently erasing the forest.

A future aggregate canopy experiment should start deep inside a mapped contiguous stand. Precompute a conservative top envelope, coverage and reflectance. Keep independent trees at ridgelines, gardens, clearings, roads and stand edges. Compare moving parallax, low sun, shadow density and grazing silhouettes against current cards. An earlier relief march was expensive and lost the case against cards. Stop the experiment if visible boundary handling or duplicate coverage consumes the saving.

## Tree selection and residency

[Tree views](../../src/components/scene/trees/views.ts) plans the camera and the near shadow map over the same survey. Buildings replace sibling groups in a quadtree. A tree tile instead stores a progressively longer prefix of records. Both views can use the same resident prefix and draw different counts. The selector reuses its per-tile scratch space on each walk.

- **Default** keeps camera-driven residency and the current thinning, horizon, shader transitions and draw ordering. The camera still requests a tile before any horizon rejection. The near map can draw a shorter prefix on WebGPU. The standalone mesh path shares its instance count when both views use a tile.
- **Observe** with `?worldQuery`. The planner tests offscreen tiles in the fitted near shadow frustum. It sweeps each padded box away from the light down to sea level and discards it if the swept box still misses the eye. This is a conservative test for above-water receivers. It cannot tell how many crowns cast onto visible surfaces. Inspection alone does not request or pin those records.
  The renderer and bird simulation share the survey and cached pages for the lifetime of the terrain index. The packer removes road conflicts and stores the adjusted counts at each band boundary. Tree placement and bird perches use the same records. Run `npm test -- test/scene/treeViews.test.ts test/scene/treePages.test.ts` to check demand and caching.

## Cache ownership

Keep [cached cascades](../../src/components/scene/landmarks/nearShadow.ts), moving casters and the regional terrain map on their current paths. A camera cut can demand fresh near coverage while the far map stays useful. Quantise light-space movement against each map's texels. Track geometry revisions spatially so a newly arrived stand invalidates the intersecting region. Prioritise the subject during a tracking shot. Leave virtual building shadows experimental until they beat the cached path on ordinary views and teleports.

The [ocean](../../src/components/scene/ocean/Ocean.tsx) owns the reflected view and its cache. It checks the producer projection, overscan, plane, light and age. When a newly installed page contributes geometry or lit windows to the reflected draw list, buildings flag the kept picture for a [scheduled refresh](frame.md#scheduling-shadows-and-reflections). Existing pages crossing the edge during camera motion leave the overscan test in control. The main frame borrows the result. For refraction or depth queries, state exactly which view and which frame produced the depth. A retained texture can survive a resize while its old projection has already become invalid.

## First cross-family trial

Open `/scene?worldQuery&cam=1749410,5427590,80,1749370,5427400,4&t=2026-11-10T00:00:00Z&cloud=0&rain=0&freeze` and read `window.__worldQuery()` after loading. For a close look at the planted beds use `cam=1749397,5427344,9,1749370,5427400,4`. The [capture script](../../scripts/shots/diagnostics.mjs) saves both views as PNG and JSON under `.cache/shots/diagnostics-webgpu` or `.cache/shots/diagnostics-webgl`.

```sh
PORT=3100 node scripts/shots/diagnostics.mjs --world
PORT=3100 node scripts/shots/diagnostics.mjs --world --webgl
npm test -- test/scene/worldQuery.test.ts test/scene/buildingCache.test.ts test/scene/buildingPool.test.ts
```

The [observer](../../src/components/scene/world/waterfront.ts) loads only with `worldQuery`. It borrows CPU selections for the scene's main camera, the near sun shadow map and the sea's reflected geometry pass, including the widened kept picture. Each view is `null` until observed. The frame number and viewport belong to the last render of that view. A cached picture can be older than the eye. Sky-only reprojection and shader warmup do not replace these samples.

The trial covers a 512 m square at scene X 1280–1792 and Z 256–768, from Te Papa's eastern edge across Waitangi Park. The [candidate](../../src/components/scene/world/query.ts) intersects each contribution's bounds with the cell and tests them against each final projection. It preserves the family's distance thresholds and tests the wind-expanded sphere for each grass patch. It never requests, pins, evicts or submits anything.

| Report field             | What to check                                                                                                                                                                                                                                                                                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `existing`, `candidate`  | Compare tile keys and the number of contributions per batch. Several building pages can feed one indirect draw list. Many grass patches share one atlas and two detail batches.                                                                                                                                                                    |
| `differences`, `boxOnly` | Look for a tile or patch present on one side or at a different detail. `boxOnly` records patches whose box would pass but whose sphere is outside the frustum.                                                                                                                                                                                     |
| `fallback`, `uncovered`  | A resident parent covers the visible siblings until every required child is ready. Without a parent, the candidate keeps the available children and records gaps.                                                                                                                                                                                  |
| `pages`                  | `requested` accumulates keys observed in flight and the park's atlas request. `pending` includes decoding and atlas loading. `resident` is the current CPU cache. `needed` unions the most recent candidate requirements across views. `missing` and `spare` compare this union with residency. An older view may still name a page since evicted. |
| `unavailable`, `cars`    | Unavailable families may still be loading or switched off. `cars` counts local and parked vehicle centres in the cell after traffic placement, before model selection. The street page supplies the comparison for local traffic. Moving vehicles have a separate live shadow pass.                                                                |

At 1024 × 640, the daylight waterfront capture matched in all three views on both backends. Three fine building pages can share a WebGPU batch. Their coarser parents stayed cached and the grass atlas had loaded before the beds reached drawing range.

In the closer wetland capture, both backends selected 98 card patches and six mesh patches. Using boxes alone admitted three extra patches (37, 70 and 93). Keeping the tighter sphere removed all three. With the previous selector the near shadow frustum also intersected `building/7/67/65`, a page the camera-driven reader left unloaded. The new selector requests it. Holding the response kept `building/6/33/32` in the near shadow while the camera drew `building/7/66/64` and `building/7/66/65`. Releasing the response replaced the parent with all three fine casters together on both backends.

These observations stop at the family lists, mesh visibility and enabled layers. Three can still cull geometry or skip a pending pipeline. The sea comparison uses the global ocean mesh and a level surface over the cell, without shoreline clipping or wave displacement. The candidate omits terrain horizon rejection and light-only building sprites. Street deck casters are identifiable only once their page arrives. Requests that finish before the observer starts can be absent from its history. The waterfront observer itself changes no requests or submissions. The other families still select their own tiles.

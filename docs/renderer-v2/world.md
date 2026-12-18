# Geometry, residency and secondary views

[Design index](README.md) · [Assets](assets.md) · [Frame](frame.md)

## Start with a common address

Wellington's survey data already has a useful index. The terrain and tree manifests share a 65,536 m square centred on NZTM (1,748,000 E, 5,428,000 N). Scene X increases east and Z increases south. Keep subtraction of the large origin on the CPU before narrowing coordinates. Write local geometry relative to a nearby cell or site. Store survey elevation in real metres and apply the [height exaggeration](../../src/components/scene/terrain/scale.ts) once where the corresponding scene height is computed. Keep sea level and object dimensions explicit.

A **cell** answers where something is and bounds its possible contribution to a view. A **page** is a unit of transfer. A **batch** groups compatible draws. The three sizes need to vary independently. A road or wire can cross several cells, a tree page covers several tiles and a single material can draw instances from many pages.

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

For a coverage check use `node scripts/shots/buildings.mjs --pressure` and `node scripts/shots/treeViews.mjs --pressure`. Repeat both with `--webgl`. These tests force a 1 MiB limit, below the terrain allocation alone. On both backends the lower detail remained drawable while the response was held, the finer data appeared after release and the camera cut rebuilt the view lists. The WebGPU mirror also refined before its scheduled expiry.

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
2. Lend spare slots to first tree bands whose packed page is already in memory. A copy from that page can go ahead even when the six regular slots are busy. An unresolved or failed page still needs a regular slot because it may fetch a fallback file.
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
| Other views             | Regional shadow map                  | Near shadow, sea reflection, mid shadow       | Admitted offscreen casters in the `?treeviews` trial   |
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

An **inversion** is a frame that installed a less urgent page while a more urgent page was still waiting at the end of the drain. **Waits** sum the extra frames between the first possible installation and the actual installation across pages with camera demand at installation. A tile arriving between frames and going in on the next frame adds zero. The foreground p95 and [unmet demand](#live-tree-preparation) columns describe trees only. The gestures run independently and can produce different paths and request counts.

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

The [camera observer](../../src/components/scene/world/PredictionRecorder.tsx) mounts with `?predict` or `?treeahead`. It samples the root camera at priority 0.85, after current tile selection at 0.8 and before dispatch at 0.9. It uses elapsed frame time, so a frozen scene can still have a moving camera. Only `?predict` saves the trace in memory and exposes the recording controls. Recording by itself makes no requests for scene data.

The [predictor](../../src/components/scene/world/prediction.ts) produces eye position, orientation and vertical field of view 250, 750 and 1,500 ms ahead. The horizons are experimental. Confidence is a relative weight based on recent consistency and forecast duration. Only the [live trial](#live-tree-preparation) uses this weight to start work.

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

## Live tree preparation

Use `?treeahead` on the scene. Once the first view has loaded, the [camera observer](../../src/components/scene/world/PredictionRecorder.tsx) sends each interested layer in this scene one forecast alongside the final pose. It selects 250 ms of lead in exploration or 750 ms along a known flight. Map motion, cuts, seeks, unreliable movement and breaks in the trace withdraw the hint. A forecast has no authority over the current draw lists.

The [tree planner](../../src/components/scene/trees/ahead.ts) uses a separate frustum and selection buffer for the forecast. The ordinary camera and any offscreen casters go first. With no backlog, it can start one extra band, leaving one of six slots immediately available. Count the raw incoming records of all pending bands, including packed prefixes, and reserve the last fifth of the cache. Check again before installation through the usual arrival queue. A cut or withdrawn hint can discard a speculative result. If the current view actually needs that density, it takes over the existing read and its queue priority. A failed speculative request leaves the regular loader free to retry.

To compare actual reads, replay the same control gestures in two fresh browsers. Use `--webgl` on both commands for the fallback path, `CAP=500000` to exercise a tight cache, or omit `DELAY` for local file timing.

```sh
PORT=3000 DELAY=80 OUT=.cache/perf/live-current node scripts/perf/cameraPaths.mjs --stream
PORT=3000 DELAY=80 OUT=.cache/perf/live-ahead node scripts/perf/cameraPaths.mjs --ahead
npx jiti scripts/perf/liveStream.ts .cache/perf/live-current .cache/perf/live-ahead
```

The [live comparison](../../scripts/perf/liveStream.ts) reconstructs the installations recorded in each browser, checks the final resident count and reports each route separately. **Unmet demand** integrates missing tree records over time and divides by requested records integrated over the same interval. **Gap time** counts time with any requested tile completely absent. **Late records** counts new records that the camera requested on both sides of an installation. These quantities describe how much detail arrives late. Occlusion, thinning inside the shader and distance from the camera affect how much of it a viewer can see.

The foreground 95th percentile measures elapsed time from a regular request to its installation. Prepared bands can remove work from this population, so compare this with unmet demand. Planning time measures just the additional selection and admission check. Both runs record the camera. File sizes are raw payloads and uploads are reservations.

### Live comparison on 18 December 2026

Chrome WebGPU on M1, 1,024 × 640, an extra 80 ms per tree file after startup and the desktop target of 2.5 million trees. Each pair shows the regular loader followed by the live trial. These runs issue the same gestures independently, so paths, durations and cache contents vary.

| Motion         |    Unmet demand | Gap time (ms) |    Late records | Foreground p95 (ms) | Extra selection (µs/frame) |
| -------------- | --------------: | ------------: | --------------: | ------------------: | -------------------------: |
| Free flight    | 0.105% → 0.062% |   2,461 → 678 |  10,069 → 4,766 |           235 → 265 |                         22 |
| Orbit          | 1.173% → 0.765% |   2,286 → 739 | 62,188 → 41,773 |           115 → 117 |                         15 |
| Up the harbour | 6.826% → 5.933% | 2,229 → 1,667 | 52,720 → 34,927 |           167 → 167 |                         13 |
| Walk then cut  | 2.368% → 2.059% |        68 → 0 | 12,159 → 10,215 |           517 → 583 |                         21 |
| Map            | 0.077% → 0.073% |         0 → 0 |           0 → 0 |           283 → 250 |                          1 |

The free flight read the same 1,103 KiB in both runs. Orbit read 12 KiB more and the harbour flight read 21 KiB more. Both harbour flights had one interval over 20 ms. The other routes had none. No speculative requests started on the map.

At a 500,000-tree target the reserve stopped all early reads during the harbour flight and the subsequent cut. Unmet demand on that flight was 8.08% and 8.11%, and on the cut it rose from 7.44% to 8.15%. Earlier motion can still change what is available later. Keep the trial opt-in pending repeated comparisons of foreground delays and visually checking the late arrivals on a phone.

The first WebGL baseline had long stalls. A repeat with the trial first gave similar route durations. With the desktop target and 80 ms delay, unmet demand fell from 0.082% to 0.051% during free flight, 1.173% to 0.732% in orbit and 6.506% to 4.790% on the harbour flight. Both loaders recorded two late intervals during the flight and three on the cut.

The [airport loop](migration.md#wellington-flyover) with `EXTRA=treeahead` used local files at the original viewport and quality. With and without the trial the same 7,200 camera samples yielded 60.00 FPS, zero intervals above 20 ms and 7.1 ms p95 CPU time through submission.

## Building selection and residency

[Buildings](../../src/components/scene/buildings/Buildings.tsx) use the [shared coverage walk](../../src/components/scene/world/coverage.ts) across the city's existing quadtree. The camera, near shadow, sea reflection and mid shadow each get a separate set of tile identities. The four sets can choose different detail at the same spot. The [planner](../../src/components/scene/buildings/views.ts) combines their page requests and the [cache](../../src/components/scene/buildings/tiles.ts) owns the resulting buffers. Use `?off=buildingviews` to compare the previous camera-driven selection. The experimental virtual shadow renderer retains its own path.

- After the main camera moves, the ocean publishes a reflected camera with the actual tide, oblique clipping and overscan. It clears the view when skipped or unmounted. Mobile quality omits building reflections. Night still allows window sprites in the mirror when the building shells are disabled.
- At priority 0.8 the planner tests each active frustum against conservative bounds for the tile and its descendants. The current distance thresholds are relative to the main eye in all views. Only the camera applies terrain horizon rejection, and only when the sampled horizon is still close enough to the eye.
- Each view retains a ready parent until all its required siblings can take over. A failed download cannot evict that fallback. With no drawable parent a cold view keeps any children it has and reports the gap. Coarse levels can omit small houses by design. The terrain keeps their painted footprints according to the main view alone.
- Within a pass, coarse pages precede finer ones, then distance breaks ties. Camera demands take precedence over near shadows, the reflection, mid shadows and finally preloading. A page shared by several passes is requested once. The four in-flight slots include decoded tiles waiting for upload. Background work leaves a slot for a new camera request and does not hold up the reveal. A cut reprioritises pending uploads. Late completions can warm the cache without changing a draw list directly.
- The triangle budget reserves the coarse city through level 5 and the main camera's detail first. Extra views refine a sibling group only when its additional triangles fit. Shared pages count once. As before, active camera coverage can exceed the target and idle detail is evicted first. Desktop has a 4.5 million triangle target and mobile 1.8 million. The shared [arrival queue](../../src/components/scene/arrivals.ts) retains the frame's time and upload limits, including the one-tile minimum.
- The WebGPU pool writes per-pass commands and the standalone path sets mesh and sprite layers. A change in caster identities requests a refresh from the existing shadow scheduler. Rendering a cached map and deciding which pages to keep available for its next refresh are separate operations.

The planner reuses its selections when the camera position, all four frusta, light demand and cache version match. Page installation, failure and eviction invalidate the result. Even on a hit, renew demand each frame to keep parents resident, retry queued pages and promote loads into the main view.

### Inspect and reproduce

With `?worldQuery`, `window.__worldQuery().buildings` exposes the latest whole-city plan. `camera`, `near`, `mirror` and `mid` are selections before final draw filtering, and `wanted` is the union of page keys passed to the cache. `triangles` is the reservation estimate. `limited`, `fallback` and `missing` count budget stops, held parents and uncovered leaves across the views. A plan is null on the comparison path. The separate waterfront report below records actual layer and batch membership when each pass runs.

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

The [tree records](../../src/components/scene/trees/manifest.ts) are eight bytes each. Current 1,024 m tiles expose progressively denser prefixes. [Tree pages](../../src/components/scene/trees/pages.ts) coalesce the first two bands of a 4 × 4 neighbourhood. Keep the individual-band fallback. These pages are a proven optimisation in the shipped baseline. A common manifest must preserve that access pattern.

The desktop policy draws full density to 2,500 m, admits distant trees to 20 km and allows near models to 200 m. Mobile limits reach to 12 km and near geometry to 100 m. Density thinning, card size compensation, close model transitions and residency are separate controls. Changing one can otherwise appear to save work by silently erasing the forest.

A future aggregate canopy experiment should start deep inside a mapped contiguous stand. Precompute a conservative top envelope, coverage and reflectance. Keep independent trees at ridgelines, gardens, clearings, roads and stand edges. Compare moving parallax, low sun, shadow density and grazing silhouettes against current cards. An earlier relief march was expensive and lost the case against cards. Stop the experiment if visible boundary handling or duplicate coverage consumes the saving.

## Tree selection and residency

[Tree views](../../src/components/scene/trees/views.ts) plans the camera and the near shadow map over the same survey. Buildings replace sibling groups in a quadtree. A tree tile instead stores a progressively longer prefix of records. Both views can use the same resident prefix and draw different counts. The selector reuses its per-tile scratch space on each walk.

- **Default** keeps camera-driven residency and the current thinning, horizon, shader transitions and draw ordering. The camera still requests a tile before any horizon rejection. The near map can draw a shorter prefix on WebGPU. The standalone mesh path shares its instance count when both views use a tile.
- **Observe** with `?worldQuery`. The planner tests offscreen tiles in the fitted near shadow frustum. It sweeps each padded box away from the light down to sea level and discards it if the swept box still misses the eye. This is a conservative test for above-water receivers. It cannot tell how many crowns cast onto visible surfaces. Inspection alone does not request or pin those records.
- **Try** with `?treeviews`. Once the first view has settled, shadow-only tiles can spend spare capacity, nearest first. The camera reserves its whole bands first, including a larger prefix already held. The packed first pair counts together. A tile can keep casting from a partial prefix during a delayed or failed refinement. The original camera demand may exceed the target. Shadow-only work leaves one streaming slot for the eye and stays out of the loading indicator. A turn can promote an in-flight tile to camera demand.
- **Refresh** through the [existing scheduler](frame.md#scheduling-shadows-and-reflections). A change to the set of drawable caster tiles or their installed bands invalidates the near map unless it is already rendering. Ordinary thinning during movement stays on the motion timer. The experiment leaves mobile without tree shadows, and leaves virtual shadow modes on their existing paths.

Use [the park at sunset](http://localhost:3000/scene?worldQuery&treeviews&cam=1749080,5427450,85,1749320,5427510,4&t=2026-11-10T06:20:00Z&cloud=0&rain=0&vis=30000&wind=0,340&freeze). Inspect `window.__worldQuery().trees` for the current camera and near card lists, individual offscreen tiles, loaded and target bands, pending keys, failures and capacity stops. The lists come from the indirect draw arguments or the standalone mesh layers. `shadow.treeCasters` in the same report records the counts at the last observed near map render. It can lag the current lists.

`cameraRecords` and `reserved` estimate installed records after road exclusions. `extraBytes` prices the additional planned bands from cold, counting a packed page once and excluding pages already needed by the camera. It assumes the packed files are served successfully. Browser caching, HTTP overhead and individual-band retries can change actual transfers.

At 1024 × 640, the WebGPU sunset trial kept 62,144 camera cards and admitted eight offscreen tiles. The 402,512 extra bytes predicted by the planner matched the sum of the additional files requested on both backends. Near shadow cards went from 8,691 to 45,147. The noon overview admitted two tiles and rejected 59 others in the light frustum, adding 297 cards. These are submissions, before shader rejection and depth testing. In a separate 1280 × 800 pair of sunset captures, only 0.07% of pixels differed by more than eight channel levels. Moving objects and water also affect that comparison. Keep the trial opt-in while checking which offscreen crowns actually affect the picture.

```sh
npm test -- test/scene/treeViews.test.ts test/scene/treePages.test.ts test/scene/multiDraw.test.ts
PORT=3000 node scripts/shots/treeViews.mjs
PORT=3000 node scripts/shots/treeViews.mjs --webgl
```

[The browser check](../../scripts/shots/treeViews.mjs) compares tree requests with and without observation, delays a shadow-only band, checks the previous prefix in the shadow pass, releases the response and cuts to the harbour. In both backends, tile `33/33` contributed 913 cards during the hold and 3,649 after release. Camera membership stayed unchanged until the cut.

## Spatial tree patches

The [patch trial](../../src/components/scene/trees/patches.ts) separates the unit of drawing from the unit of streaming. Use `?treepatches` for four 512 m cells or `?treepatches=256` for sixteen 256 m cells. Both work with camera-only residency or with `&treeviews`. The unflagged renderer retains its single range per 1,024 m tile. Virtual shadows and the multi-copy stress test keep their original paths.

1. Request, clear roads, admit, pin and evict the same bands and pages as before. Subdivide once the last band arrives and at least 1,024 trees remain. Sparse and incomplete tiles keep one range. Subdividing partial tiles in the first trial took the Belmont camera list from 74 commands to 659.
2. Stably group the packed records by the high bits of local X and Z. Retain the original post-exclusion ordinal for the shader. A binary search within each cell finds the exact prefix for each view, including cuts between band boundaries. This preserves the thinning order when the camera turns or pulls away. Near models continue gathering from the full resident records.
3. Bound each cell using its surveyed elevations, crown size, wind margin and card displacement. Test the camera against the cell and the terrain horizon. Test the light separately, including offscreen patches whose shadows might reach the eye. Changes in the set of casting patches enter the existing near map refresh schedule.
4. WebGPU combines adjacent ranges with matching geometry and sort distance. WebGL uses standalone meshes with the original shared instance count when both views need a patch. The inspector reads `cameraDraws` and `shadowDraws` alongside card counts in `window.__worldQuery().trees`. These are CPU submissions before GPU clipping and shader rejection.

Each record is still eight bytes on disk. The trial adds a four-byte ordinal attribute per card, including unsplit tiles that share the shader. The initial pooled instance buffer allocation keeps the same byte budget by fitting fewer records before growth. A long tour can trigger a larger allocation sooner. There is also extra indirect command capacity and per-cell CPU metadata. Check both memory and frame times before changing the default.

### Fixed view comparison

WebGPU at 1,024 × 640 with independent tree residency enabled throughout. Each cell gives **camera cards / camera commands**. The three variants requested the same tree files and ended with the same resident counts in each view.

| View                 |    Whole tile |         512 m |         256 m |
| -------------------- | ------------: | ------------: | ------------: |
| Belmont kānuka       |  104,267 / 74 |  85,780 / 119 |  79,307 / 283 |
| Karori tree ferns    |   47,207 / 36 |   31,400 / 49 |   20,818 / 93 |
| Ōrongorongo          | 152,512 / 157 | 135,061 / 202 | 126,798 / 368 |
| Waitangi Park sunset |  62,144 / 237 |  52,640 / 245 |  50,144 / 269 |
| Noon overview        |  99,553 / 166 |  88,736 / 213 |  84,400 / 392 |

At sunset the near shadow list fell from 45,147 cards to 36,419 at 512 m and 23,554 at 256 m. The 512 m setting also preserved request and residency parity on WebGL. The [capture check](../../scripts/shots/treePatches.mjs) saves PNGs and JSON reports in `.cache/shots/tree-patches-<backend>-<size>`. The delayed-band check exercises the change from one prefix to several patches, then makes a camera cut.

```sh
npm test -- test/scene/treePatches.test.ts test/scene/multiDraw.test.ts
PORT=3000 node scripts/shots/treePatches.mjs
PORT=3000 node scripts/shots/treePatches.mjs --fine
PORT=3000 node scripts/shots/treePatches.mjs --webgl
PORT=3000 node scripts/shots/treeViews.mjs --patches
```

### Patch timing and coverage

[Profile the same five views](../../scripts/perf/treePatches.mjs) with a local development server and the recorded shot inputs. Chrome needs WebGPU timestamp queries. Each view rotates through the three sizes in a different order on each round. Raw frames go to `.cache/perf/tree-patches/`. Pass one or more shot names to narrow the run.

```sh
PORT=3000 node scripts/perf/treePatches.mjs
node scripts/perf/treePatches.mjs --report
```

The 17 December 2026 comparison used an Apple M1, Chrome WebGPU at 1,024 × 640 and `?treeviews` throughout. Each of 45 page loads contributed 120 stationary frames and 120 frames of a ±7.5° sweep after a warm-up sweep. For each metric take the middle of three runs per view, then average the five views equally. GPU times cover the entire render pass containing the camera cards. CPU time runs from frame pacing through the last queue submission. Both use frame medians and can overlap. Near shadow time averages all moving frames, counting zero when the map rests.

Two rounds also alternated the camera cards on and off in a separate stationary sequence. The timing difference includes changes in depth rejection. A [single-sample replay](../../scripts/perf/treeFragments.mjs) of the camera cards counts overlapping fragments rejected by the atlas alpha cut, keeping the LOD mask separate. It disables depth testing, so this measures potential coverage before occlusion. Cards clipped offscreen can still cost vertex work.

| Spacing    | Stationary camera commands | Potential alpha discards | Stationary GPU (ms) | Moving GPU (ms) | Moving CPU (ms) | Near GPU / frame (ms) |
| ---------- | -------------------------: | -----------------------: | ------------------: | --------------: | --------------: | --------------------: |
| Whole tile |                        134 |                1,065,624 |               5.226 |           5.101 |            3.52 |                 0.246 |
| 512 m      |                        166 |                1,062,500 |               5.179 |           5.038 |            3.60 |                 0.235 |
| 256 m      |                        281 |                1,057,815 |               5.153 |           4.990 |            3.66 |                 0.224 |

The whole tile to 512 m step removed 15.5% of submitted camera cards and only 0.3% of potential alpha discards. Belmont and Ōrongorongo kept almost identical coverage. In Karori the 256 m patches cut discards by 9% and the stationary card estimate fell from 0.60 to 0.34 ms.

A separate Retina check at 2,130 × 1,032 used one run per size in Belmont and Karori. Moving camera GPU times averaged 5.00, 4.91 and 4.89 ms respectively. Belmont still had 4.60 million potential alpha discards at every size. Reproduce with `PORT=3000 RETINA=1 ROUNDS=1 node scripts/perf/treePatches.mjs trees-kanuka-belmont-noon-fine trees-fern-karori-noon-fine`.

**Keep whole tiles as the default.** For further WebGPU trials, 512 m is the best compromise here. The 256 m step added 115 commands on average. Most of its moving GPU gain over 512 m came from Waitangi Park, where the near shadow pass also benefited. The other four views together averaged just 0.005 ms less camera time for that step. The small gains, extra CPU work and 50% larger instance records leave little reason to enable either split everywhere. These runs do not measure WebGL, cold installation, long tours or an FPS increase.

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

| Report field             | What to check                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `existing`, `candidate`  | Compare tile keys and the number of contributions per batch. Several building pages can feed one indirect draw list. Many grass patches share one atlas and two detail batches.                                                                                                                                                                       |
| `differences`, `boxOnly` | Look for a tile or patch present on one side or at a different detail. `boxOnly` records patches whose box would pass but whose sphere is outside the frustum.                                                                                                                                                                                        |
| `fallback`, `uncovered`  | A resident parent covers the visible siblings until every required child is ready. Without a parent, the candidate keeps the available children and records gaps.                                                                                                                                                                                     |
| `pages`                  | `requested` accumulates keys observed in flight and the park's atlas request. `pending` includes decoding and park preparation. `resident` is the current CPU cache. `needed` unions the most recent candidate requirements across views. `missing` and `spare` compare this union with residency. An older view may still name a page since evicted. |
| `unavailable`, `cars`    | Unavailable families may still be loading or switched off. `cars` counts local and parked vehicle centres in the cell after traffic placement, before model selection. The street page supplies the comparison for local traffic. Moving vehicles have a separate live shadow pass.                                                                   |

At 1024 × 640, the daylight waterfront capture matched in all three views on both backends. Three fine building pages can share a WebGPU batch. Their coarser parents stayed cached and the grass atlas had loaded before the beds reached drawing range.

In the closer wetland capture, both backends selected 98 card patches and six mesh patches. Using boxes alone admitted three extra patches (37, 70 and 93). Keeping the tighter sphere removed all three. With the previous selector the near shadow frustum also intersected `building/7/67/65`, a page the camera-driven reader left unloaded. The new selector requests it. Holding the response kept `building/6/33/32` in the near shadow while the camera drew `building/7/66/64` and `building/7/66/65`. Releasing the response replaced the parent with all three fine casters together on both backends.

These observations stop at the family lists, mesh visibility and enabled layers. Three can still cull geometry or skip a pending pipeline. The sea comparison uses the global ocean mesh and a level surface over the cell, without shoreline clipping or wave displacement. The candidate omits terrain horizon rejection and light-only building sprites. Street deck casters are identifiable only once their page arrives. Requests that finish before the observer starts can be absent from its history. The waterfront observer itself changes no requests or submissions. The other families still select their own tiles.

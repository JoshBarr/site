# Migration and verification

[Design index](README.md)

## What is running

The starting point is the shipped optimisation pass at `f4c61d12`. The public asset formats, render targets and resolution settings are unchanged. Wetland grass has a new mesh and matching atlas. Directional skylight is the default. Use `?off=directionalsky` for a comparison with the original hemisphere. No frame-rate change is assumed.

| Work                          | Running now                                                                                                                                                                                                          | Still to prove                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Assets](assets.md)           | Compiled LODs for plants, aircraft, ships, vehicles and infrastructure. Tree transitions share ranges with the GPU masks. [Drafts](assets.md#trying-a-draft) compare bakes, mesh tiers and saved captures.           | Check tolerances in motion and compare candidate cards with cheap meshes. |
| [Frame](frame.md)             | The [final camera](frame.md#per-frame-visibility) drives visibility, shadow fits and reflections. Each renderer owns its depth history, shadows, cloud fields and lens.                                              | Multiple independent main cameras on one renderer.                        |
| [Lighting](lighting.md)       | Each renderer publishes calibrated daylight and meters its own sky. Meshes, cards and the distant ranges share a directional probe.                                                                                  | —                                                                         |
| [Composition](composition.md) | Weather accounts for haze at each contributing sample. WebGPU shares the volume with the forward image. The signed lens resolves foreground edges. Compare with `?off=airtransport` and `?off=signeddof` separately. | A new air and geometry boundary.                                          |
| [World](world.md)             | Terrain, buildings and trees share [read admission](world.md#read-and-decode-admission), [upload priorities](world.md#shared-upload-priorities) and a [residency budget](world.md#shared-residency-budget).          | Validate the soft limit on a physical phone.                              |

Use `?predict` to [record movement](world.md#camera-prediction) without changing residency. The [offline replay](world.md#tree-streaming-replay) led to an [opt-in live trial](world.md#live-tree-preparation) with `?treeahead`. Check the impact on current requests, cache pressure and motion before enabling it by default.

## Before changing production behaviour

- Keep the current forest distances until a moving camera and grazing shadows support a different cut. Check the mobile handover separately.
- Keep the relative haze correction until a known surface agrees through cloud, water and reflection paths. The current card checks forward fog and synthetic sheets.
- Review missing pages, coarser fallbacks and offscreen casters before moving another family to shared selection. Check camera cuts and delayed loads as well as a settled view.

## How to review the foundation

Run `npm run check` at the repository root. It includes lint, formatting, type checking, unused code checks, Vitest and the road audit. For faster iteration, run the relevant subset.

```sh
npm test -- test/scene/lod.test.ts test/scene/atlasRecipes.test.ts test/scene/modelPreview.test.tsx test/scene/vegetation.test.ts test/scene/vegetationStreaming.test.ts test/scene/impostorBake.test.ts test/scene/ships.test.ts test/scene/aircraft.test.ts
npm test -- test/scene/treePatches.test.ts test/scene/treeViews.test.ts test/scene/treePages.test.ts test/scene/multiDraw.test.ts
npm test -- test/scene/localTraffic.test.ts test/scene/powerCells.test.ts test/scene/fences.test.ts
npm test -- test/scene/rendererResources.test.tsx test/scene/viewHistory.test.ts test/scene/clock.test.ts test/scene/frame.test.tsx test/scene/cloudWeather.test.ts test/scene/scene.test.tsx
npm test -- test/scene/stagger.test.ts test/scene/stillView.test.ts test/scene/keptMirror.test.ts test/scene/cascades.test.ts test/scene/clearSky.test.ts
npm test -- test/scene/lighting.test.ts test/scene/diffuse.test.tsx test/scene/farland.test.ts
npm test -- test/scene/lens.test.ts test/scene/controls.test.tsx
npm test -- test/scene/treeTransitions.test.ts test/scene/treePreview.test.tsx test/scene/nearSpecies.test.ts test/scene/air.test.ts test/scene/worldQuery.test.ts
npm run bake:impostors -- --check --report .cache/atlas-report.json
```

The browser checks drive Chrome on macOS against a local development server. The [model script](../../scripts/shots/models.mjs) checks the [cutoffs](assets.md#inspecting-a-cut), compares grass brightness at 57 CSS pixels under low sun, exercises desktop and mobile tree transitions, counts ship requests across a side swap and simulates truncated assets. It saves lighting comparisons under `.cache/shots/models-webgpu` and `.cache/shots/models-webgl` for visual review.

The [diagnostic script](../../scripts/shots/diagnostics.mjs) measures both forward and two-layer errors against the independent depth mask. It saves the five air views and two waterfront reports under `.cache/shots/diagnostics-webgpu` or `.cache/shots/diagnostics-webgl`. Use `--air` or `--world` to run one part. The [building check](../../scripts/shots/buildings.mjs) holds a shadow-only request open, verifies independent fallback and refinement, then cuts to the harbour. On WebGPU it also holds a reflected page and checks that releasing the page replaces the parent in the actual mirror draw before the extended expiry.

The [renderer probe](../../scripts/shots/renderers.mjs) builds a small fixture in memory and runs two renderers in one page. It draws the **same material** with low sun and overcast lighting. The four channels encode direct intensity, exposure, retained depth and zenith radiance. The first reading must survive drawing the second canvas. The second must survive disposing the first. A second material compares vertex skylight on four slopes with Three’s CPU evaluation, including a change from overcast to low sun on the surviving canvas. The [mounted canvas test](../../test/scene/rendererResources.test.tsx) also checks independent cloud cover, live casters, the depth query and overlay bindings, graph replacement and teardown.

The [lens probe](../../scripts/shots/lens.mjs) renders a synthetic depth and colour profile with the production lens. It checks the circular aperture reference, a focused post, a defocused wire, a far lamp and constant colour across depths. It changes aperture and drawing buffer size on the same graph. It also exercises the previous lens, the full tap count and the bypass.

The [history script](../../scripts/shots/history.mjs) freezes a cloudy overview, moves the camera, cuts to another place, resizes, returns to live time and rests then reactivates the cloud pass. It also checks near and cloud shadow refreshes and the WebGPU mirror across cuts and seeks. It replays available responses from `.cache/shots/api` and rejects uncached API requests locally.

```sh
node scripts/shots/renderers.mjs
node scripts/shots/renderers.mjs --webgl
node scripts/shots/glow.mjs
node scripts/shots/glow.mjs --webgl
node scripts/shots/lens.mjs
node scripts/shots/lens.mjs --webgl
PORT=3000 node scripts/shots/models.mjs
PORT=3000 node scripts/shots/models.mjs --webgl
PORT=3000 node scripts/shots/diagnostics.mjs
PORT=3000 node scripts/shots/diagnostics.mjs --webgl
PORT=3000 node scripts/shots/history.mjs
PORT=3000 node scripts/shots/history.mjs --webgl
PORT=3000 node scripts/shots/buildings.mjs
PORT=3000 node scripts/shots/buildings.mjs --webgl
```

Use the same checkout of [the capture scripts](../../scripts/shots/shoot.mjs) against each revision's local server so both runs include the new grass and scrub cameras. Keep the viewport, device scale and cached API replies fixed. The capture script records missing replies from the live site. Use separate output names and preserve both sets.

```sh
views=overview-noon-half,mt-victoria-noon-overcast,mt-victoria-evening-fine,overview-twilight-fine,harbour-noon-rain,waterfront-noon-clear,waterfront-night-clear,airport-dusk-overcast,moon-night-half,trees-kanuka,wetland-close,scrub-close,scrub-hill
node scripts/shots/shoot.mjs before --base http://localhost:3100 --only "$views"
node scripts/shots/shoot.mjs after --base http://localhost:3000 --only "$views"
node scripts/shots/compare.mjs before after
node scripts/shots/shoot.mjs fallback --base http://localhost:3000 --only overview-noon-half,wetland-close --params webgl
node scripts/shots/shoot.mjs ranges --base http://localhost:3000 --only ranges-
```

Open the generated comparison under `.cache/shots/`. Check the number of matched names, camera framing and completion of the opening reveal first. The comparison highlights pixels differing by more than eight channel levels. Waves, cloud jitter, moving vehicles and foliage can differ on repeated captures. Compare an outlier to a second capture of the same revision and inspect the location and structure of differences. A whole missing ship is important even if it accounts for very few pixels.

| Exercise                           | Look for                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Morning to twilight to night       | The sun, the moon and the twilight sky agree. No jump in water brightness, reflected sky, streetlights or window glow.                           |
| Clear, rain, map, return, dry lens | A resting sky resumes cleanly. Lens water dries after rain. No stale precipitation or repeated graph allocation while the rain rate changes.     |
| Close plants and moving zoom       | Roots and bearings stay fixed. Mesh and card cross at the same scale. No extra visible shrubs past chunk rejection.                              |
| Loading and repeated graph changes | Verify the cloud preview, the opening reveal and the no-noise path. No use of disposed textures, growth in live targets or loss of the governor. |
| Secondary views and follow         | Check coastlines, low sun, a moving subject, offscreen casters, dropping an atlas request and a cold camera cut.                                 |

For later performance decisions compare the same quality, coverage, viewport, DPR, scale and moving path on the target machine. Record frame-time tails, resource residency, bytes transferred, first usable frame and shader compilation separately. CPU submission and GPU execution can overlap. Preserve the shipped tree paging, traffic and ocean reductions as the baseline. A mostly 60 FPS display can hide both lost headroom and small improvements.

## City at night, 18 December 2026

[The city benchmark](../../scripts/perf/city.mjs) opens the homepage with Scene info visible, a running clock starting at 00:40 NZDT, clear skies and recorded API responses. It waits for the scene to settle, allows three seconds to warm up, then records animation frame intervals, scene scale and a screenshot. A frozen scene alone hid the slowdown.

For local servers on ports 3162 (shipped `9d43959d`) and 3000 (candidate), run the following separately on a quiet machine.

```sh
OUT=.cache/perf/city-final ROUNDS=2 MS=6000 node scripts/perf/city.mjs 3162 3000
OUT=.cache/perf/city-moving MOVE=1 MS=6500 node scripts/perf/city.mjs 3162 3000
OUT=.cache/perf/city-phone PHONE=1 MS=5000 node scripts/perf/city.mjs 3162 3000
OUT=.cache/perf/city-screen CAM=1750551.89,5425167.96,783.63,1749524.53,5427381.43,150 ROUNDS=2 MS=6000 node scripts/perf/city.mjs 3162 3000:stillao 3000
OUT=.cache/perf/city-adaptive GOVERNOR=1 MS=8500 node scripts/perf/city.mjs 3000
```

Chrome WebGPU on Apple M1, local development servers, 1407 × 706 CSS pixels at DPR 2. The scene canvas was 2110 × 1059 with scene scale 1 throughout. The app disables adaptive quality under WebDriver for a fixed comparison. Set `GOVERNOR=1` to exercise the live policy. Still results average two runs with reversed order. Each orbit swept ±7.5° in one run. Late frames are intervals above 21 ms.

| View    | Shipped FPS | Optimised FPS | Shipped late | Optimised late |
| ------- | ----------: | ------------: | -----------: | -------------: |
| 1 still |        57.3 |          59.8 |         4.7% |           0.4% |
| 2 still |        57.8 |          59.3 |         3.9% |           1.1% |
| 1 orbit |        56.2 |          57.9 |         6.8% |           3.7% |
| 2 orbit |        53.4 |          55.4 |        12.4% |           8.3% |

In an earlier single run, view 2 fell from 60.0 FPS on `f4c61d12` to 54.6 on `9d43959d`. The comparison lens (`3162:signeddof`) recovered 58.0 FPS. Use paired runs for comparisons because the absolute rates vary. The Mac device utilisation estimate includes other GPU clients.

The third camera from the screenshot averaged 57.4 FPS shipped and 59.8 optimised. Refreshing stationary AO every fourth frame saved about 0.13 ms of estimated device work per frame at this position. A separate pass inspection showed 18 AO updates in 72 still frames and 72 in 72 moving frames.

With adaptive quality explicitly enabled, both linked views held 60 FPS on the candidate. Scene scale and AO strength stayed at 1 for all 511 sampled intervals per view.

Both touch views held 60 FPS on this Mac at a 585 × 1266 canvas. A physical phone still needs testing. In separate frozen captures, over 99.3% of pixels in each night view and 99.2% in the cloudy noon overview were within one 8-bit code value in every RGB channel. Two captures of the shipped first view agreed to that tolerance on 99.4% of pixels.

### Continuous camera motion

Aim for 60 scene frames per second and fewer than 1% of browser frame intervals above 21 ms during movement. Check the blank-page clock first. Chrome energy saver capped even an empty page at 30 Hz in one session. `BENCH_60HZ=1` disables that option in a temporary profile for a controlled run. The display still sets the refresh ceiling.

These runs use the same night, weather, viewport and Scene info panel as above. Move the orbit through ±7.5° three times over 9.9 seconds. With the new [bloom](composition.md#night-bloom), the actual scene counter advanced once per browser animation frame. Scale and AO strength stayed at 1. A second run used one 6.5-second sweep and the live governor.

| Camera | Furthest from start | Three sweeps |     p95 | Live governor | Intervals over 21 ms across both runs |
| ------ | ------------------: | -----------: | ------: | ------------: | ------------------------------------: |
| 1      |               318 m |    60.01 FPS | 18.2 ms |     60.01 FPS |                               0 / 986 |
| 2      |               652 m |    59.99 FPS | 18.1 ms |     60.00 FPS |                               0 / 984 |

The earlier local build with the first optimisation pass also sustained 60 FPS in the paired three-sweep run. At 1512 × 828 CSS pixels, two sweeps over 6.7 seconds at camera 2 went from 57.2 FPS with 19 late frames in 384 to 58.1 FPS with 13 in 390. That larger view remains above budget. The counter and animation clock measure the scene loop and browser callbacks. Neither verifies physical presentation at the panel.

```sh
BENCH_60HZ=1 MOVE=1 SWEEPS=3 MS=9900 OUT=.cache/perf/motion-triple node scripts/perf/city.mjs 3000:glowpyramid 3000
BENCH_60HZ=1 GOVERNOR=1 MOVE=1 MS=6500 OUT=.cache/perf/motion-adaptive node scripts/perf/city.mjs 3000
BENCH_60HZ=1 MOVE=1 CAM=1750420.75,5422605.67,1048.71,1750152.74,5427582.92,150 WIDTH=1512 HEIGHT=828 SWEEPS=2 MS=6700 OUT=.cache/perf/motion-larger node scripts/perf/city.mjs 3000:glowpyramid 3000
```

## Per-frame visibility

The [camera path check](../../scripts/perf/cameraPaths.mjs) observes each tile family when it reports its occupied read slots, including on a settled frame. It compares the inverse world and projection matrices with the main scene pass, and checks that each family ran once before dispatch. The routes exercise free flight, orbit, a scripted flight, a cut and the map. The extra checks run only with `--visibility`. Use the ordinary flyover for timings.

```sh
PORT=3000 DELAY=80 OUT=.cache/perf/visibility-final node scripts/perf/cameraPaths.mjs --visibility --stream
PORT=3000 DELAY=80 OUT=.cache/perf/visibility-final-gl node scripts/perf/cameraPaths.mjs --visibility --stream --webgl
PORT=3000 EXTRA='off=ocean,landmarks,buildingviews' OUT=.cache/perf/visibility-no-sea node scripts/perf/cameraPaths.mjs --visibility
```

On 18 December 2026 the selectors agreed with the main pass on all 1,813 WebGPU draws and 1,841 WebGL draws with an 80 ms delay on tree requests. Another 1,729 WebGPU draws agreed with the ocean, landmarks and independent building views disabled. This checks the camera inputs even when no secondary pass updates the camera. The [follow test](../../test/scene/scene.test.tsx) checks the tree and building uniforms, pixel scale and near shadow refresh on the first draw of a cut to an aircraft.

The final WebGPU flyovers used `EXTRA=memory`, with `PHONE=1` for the mobile profile. Both ran the same 7,200 positions as the desktop residency baseline. Render scale and AO stayed at 1. Neither profile triggered the residency budget. The independent memory checks matched the running totals at all 49 samples per run.

| M1 Chrome, two laps | FPS | Over 20 ms | Longest interval | CPU p95 | Peak sampled retained tile data |
| ------------------- | --: | ---------: | ---------------: | ------: | ------------------------------: |
| Desktop             |  60 |          0 |          18.7 ms |  7.0 ms |                      236.74 MiB |
| Mobile profile      |  60 |          0 |          18.8 ms |  5.1 ms |                      100.51 MiB |

An earlier desktop run had two late frames near Johnsonville on lap two (59.98 FPS overall). These runs check pacing at the existing quality settings. A physical phone still needs a long-flight check.

### Wellington flyover

Run `PORT=3000 node scripts/perf/flyover.mjs` against a local server. The flight leaves the runway, crosses the CBD, follows the harbour to the Hutt, heads north through Porirua, then returns via Johnsonville, Karori and Lyall Bay. It starts once from a settled view and keeps the same scene across both laps. Each of 24 legs takes 150 submitted frames, with no pauses between them. A missed frame slows the flight so comparisons cover the same camera samples.

The daytime test uses Chrome WebGPU, 1440 × 704 CSS pixels at DPR 2, 50% cloud, dry weather, Scene info open and fixed quality. Its historical cutoff is **over 20 ms** between animation timestamps. Aim for 60 FPS with fewer than 1% late on **each** lap. CPU time runs from the scene's frame marker through the last WebGPU submission. It excludes GPU execution after submission.

The runner writes `frames.json` and `summary.json` in `.cache/perf/flyover`. Give each comparison a separate `OUT` directory. For diagnosis, `LEGS=17,18,19,20 LAPS=1` flies from Khandallah through Karori and Zealandia. Use continuous laps for the performance check since the approach affects which tiles are resident.

On the M1 the [shared terrain horizon](world.md#a-shared-view-query) went from sampling all 1,792 points on each move of six metres to sampling bearings as needed. All 7,200 camera positions matched the archived flight. Scene scale and AO strength stayed at 1 on the new run.

| Horizon      | Lap |   FPS | Over 20 ms | Longest interval | CPU median | CPU p95 |
| ------------ | --: | ----: | ---------: | ---------------: | ---------: | ------: |
| All bearings |   1 | 59.88 |          7 |          33.4 ms |     6.0 ms |  8.0 ms |
| All bearings |   2 | 59.71 |         15 |          66.3 ms |     6.0 ms |  8.7 ms |
| On demand    |   1 | 60.00 |          0 |          18.7 ms |     5.4 ms |  7.1 ms |
| On demand    |   2 | 60.00 |          0 |          18.7 ms |     5.4 ms |  7.0 ms |

Occasional stalls vary between runs. Both separate CPU profiling laps had zero late frames. The repeatable gain was time on the main thread. In those profiles the estimated cost of the horizon update and visibility checks together fell from 0.56 to 0.16 ms per frame. Median CPU time through submission fell from 6.1 to 5.5 ms.

## Rainy night overview, 20 December 2026

[The wet-night-overview view](../../scripts/shots/views.mjs) looks north from 402 m with heavy traffic, 80% cloud, 3 mm/h rain and 3.5 km visibility. The local light grid is empty. At rest the volume fills every fourth frame. The original orbit filled it every frame.

On the M1 in Chrome WebGPU at 1728 × 982 CSS pixels and DPR 2 (2592 × 1473 canvas), the original adaptive run averaged 58.18 FPS over 670 intervals, with 21 above 21 ms. Two stationary runs after the change held 60 FPS over 511 intervals each with full scene scale and building AO. Neither recorded an interval over 21 ms. Device utilisation still approached 100%. A separate 8.5 second orbit averaged 58 FPS as the governor reduced the scene scale to 93%. Moving with a running clock and wet lens was heavier still. These numbers apply to this view and GPU load.

In a separate stationary run, Chrome's compositor presented 361 frames and dropped none. The [pacing script](../../scripts/perf/pacing.mjs) captures these events and a blank control. Run it separately from other GPU work.

```sh
WIDTH=1728 HEIGHT=982 DPR=2 GOVERNOR=1 PORT=3000 node scripts/perf/pacing.mjs wet-night-overview
```

### Moving the rainy overview

`MOVE=1` sweeps the camera through ±7.5° over 8.5 seconds. The first command keeps the linked shot's frozen clock. The second advances the clock and lets rain accumulate on the lens. WebDriver leaves the governor off for both. Check the reported scene size and MSAA alongside the frame intervals.

```sh
WIDTH=1728 HEIGHT=982 DPR=2 MOVE=1 PORT=3000 node scripts/perf/pacing.mjs wet-night-overview
WIDTH=1728 HEIGHT=982 DPR=2 MOVE=1 LIVE=1 PORT=3000 node scripts/perf/pacing.mjs wet-night-overview
```

In a paired live orbit on the M1 with the same public assets, `f4c61d12` reached 46.38 FPS and the working tree before these optimisations reached 46.04 FPS. That comparison did not isolate a regression in the refactor. The historical 60 FPS city run above used a smaller canvas and different cameras. Other GPU activity on this machine varied substantially between runs.

At the overview, culling whole lamp neighbourhoods outside the view or glow range reduced submitted street light sprites from 35,285 to 2,561. At full night, omitting building tiles whose maximum haze transmission was below 1/2048 reduced submitted window sprites from 101,066 to 44,628. These counts come from a separate draw inspection. The city glow map remains independent of tile culling.

With the clock frozen, the optimised scene still averaged 58.60 and 58.70 FPS when filling the full volume every moving frame. Bounded reuse of the smooth glow brought the same orbit to 60.00 FPS. Chrome reported 512 presented animation frames, zero drops and no display gap above 25 ms. The median CPU time through submission was 5.8 ms. The scene and canvas both stayed at 2592 × 1473 with 4× geometry MSAA. The froxel grid stayed at 192 × 120 × 64.

The live clock remains over budget. At fixed resolution two traces measured 56.13 and 53.18 FPS with 33 and 58 dropped animation frames. The separate live governor run measured 58.47 FPS with 13 drops and stepped through 100%, 93% and 85% scene scale. Treat these results as whole-frame timings. These traces included both weather drift and water on the lens. The GPU was shared with other work.

### What the clock adds in rain

Run `PORT=3000 WARM=28000 ROUNDS=2 node scripts/perf/clock.mjs` on the same M1 view. The [clock comparison](../../scripts/perf/clock.mjs) alternates five modes across ten orbits of one loaded scene. Each mode visits every part of the camera path. It discards the first 140 ms after each switch. It keeps the canvas and scene at 2592 × 1473 with 4× geometry MSAA. Traffic and rain streaks keep running throughout. Holding scene time stops cloud drift and freezes water already on the lens. Starting with `?freeze` leaves that lens empty.

| Mode   | Scene clock | Water on the lens                                 |   FPS | Mean frame interval | Median CPU to last submit |
| ------ | ----------- | ------------------------------------------------- | ----: | ------------------: | ------------------------: |
| frozen | Held        | None                                              | 58.40 |            17.12 ms |                    6.1 ms |
| dry    | Running     | None                                              | 58.17 |            17.19 ms |                    6.1 ms |
| field  | Held        | Draw stationary drops and trails into the texture | 54.73 |            18.27 ms |                    6.7 ms |
| held   | Held        | Also refract the scene through that texture       | 52.65 |            18.99 ms |                    6.7 ms |
| live   | Running     | Simulate, draw and refract                        | 52.97 |            18.88 ms |                    7.5 ms |

The wet lens accounts for most of the change. Drawing the field added about 1.15 ms to the mean frame interval and refraction another 0.72 ms in the held comparison. These are differences between browser frame intervals on a shared GPU. The live simulation averaged 0.98 ms of CPU work per frame with 1,367 drops and 2,572 trail segments. CPU work overlaps GPU execution. A separate Chrome CPU profile of 1,750 water steps with the last wind and rain sample attributed 73% of samples to `merge` in [lensWater.ts](../../src/components/scene/clouds/lensWater.ts).

### Wet lens optimisation

The water simulation now sorts drops into buckets by left edge, finishes the ordering within each bucket and stops the collision search once the remaining drops are out of reach. A drop that absorbed another can grow across that boundary, so the search includes any such drop still ahead. A seeded replay matched the old simulation across 6,750 frames. The 1,400-drop and 3,000-segment limits are unchanged.

The field draw lets the renderer clear its target once. On the M1 the seeded field matched byte for byte with 1,400 drops and 602 trail segments. The composite skips refraction wherever edge coverage is zero. The four refracted taps now reuse Lens bokeh, including haze and city glow, with close rain streaks still composited over it. With depth of field disabled they use the original scene and cloud taps.

Repeating the ten-orbit comparison above on the M1 at the same resolution and MSAA gave the following results. A late interval exceeds 25 ms.

| Mode   |   FPS | Mean frame interval | Late intervals | Median CPU to last submit |
| ------ | ----: | ------------------: | -------------: | ------------------------: |
| frozen | 57.03 |            17.53 ms |       38 / 734 |                    6.1 ms |
| dry    | 57.67 |            17.34 ms |       29 / 741 |                    6.0 ms |
| field  | 57.11 |            17.51 ms |       37 / 734 |                    6.1 ms |
| held   | 57.24 |            17.47 ms |       35 / 735 |                    6.1 ms |
| live   | 57.14 |            17.50 ms |       36 / 731 |                    6.6 ms |

Live simulation averaged 0.39 ms with 1,365 drops and 2,558 trail segments, down from 0.98 ms. The gap in mean frame interval between live and dry was 0.16 ms in this run, previously 1.69 ms. The dry controls varied and the held and field measurements were within 0.04 ms of one another. Treat the small differences as noise on a shared GPU.

For a continuous live orbit, allow the lens to fill before tracing.

```sh
WIDTH=1728 HEIGHT=982 DPR=2 MOVE=1 LIVE=1 WARM=48000 PORT=3000 node scripts/perf/pacing.mjs wet-night-overview
```

With 1,353 drops at the start, the continuous orbit reached 56.83 FPS. Chrome reported 485 presented and 27 dropped animation frames. Median CPU time to submission was 6.9 ms. The scene stayed at 2592 × 1473 with 4× MSAA throughout.

### Sharing depth across the night frame

With WebGPU MSAA, the main scene produces four depth samples per pixel. The lens and weather read sample zero, the same one retained for the next frame. The [frame graph](../../src/components/scene/frame/graph.ts) now resolves it immediately after the scene pass and shares the existing R32F target with those readers. The ocean finishes reading the previous view before the resolve. `?off=shareddepth` restores the later copy. A GPU comparison found zero mismatches against sample zero over five moving frames each at 2592 × 1473 and 1828 × 1171 after resizing.

The lens foreground search reads neighbouring texels directly at its own resolution. The WebGPU and WebGL lens probes both passed the edge, post and wire checks. The sky and surface fog skip the daylight lookup when both directional and ambient daylight have faded completely. `?off=nightlookup` restores the unconditional lookup. Moonlight and the volume's city glow still contribute.

In a comparison over 144 moving frames per setting, mean intervals between GPU pass completions fell from 0.65 to 0.40 ms for Lens input and from 2.31 to 2.05 ms for the final composite with shared depth. The resolve moved earlier in the frame. These individual differences cannot be added to estimate the whole-frame speedup.

The continuous 8.5-second orbit above reached 60.00 FPS with 1,377 drops at the start, 513 presented animation frames and zero drops. Median CPU time to submission was 6.2 ms. The scene held 2592 × 1473 with 4× geometry MSAA and the 192 × 120 × 64 volume. Both this trace and the earlier 56.83 FPS trace used the same M1. GPU load varied across runs, and short orbits sometimes reached the display cap even before this change.

For a longer trace with fully live rain and three consecutive orbits, run the following command.

```sh
WIDTH=1728 HEIGHT=982 DPR=2 MOVE=1 LIVE=1 WARM=48000 LAPS=3 PORT=3000 node scripts/perf/pacing.mjs wet-night-overview
```

That 25.5-second run started with 1,372 drops on the glass and held 60.00 FPS. Chrome recorded 1,533 presented animation frames, zero drops and no display interval over 25 ms. CPU time through submission was 6.2 ms at the median and 6.7 ms at p95. All 1,532 scene samples stayed at full size and 4× MSAA.

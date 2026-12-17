# Migration and verification

[Design index](README.md)

## What is running

The starting point is the shipped optimisation pass at `f4c61d12`. The public asset formats, render targets and resolution settings are unchanged. Wetland grass has a new mesh and matching atlas. Directional skylight is the default. Use `?off=directionalsky` for a comparison with the original hemisphere. No frame-rate change is assumed.

| Work                          | Running now                                                                                                                                                                                                          | Still to prove                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Assets](assets.md)           | Compiled LODs for plants, aircraft, ships, vehicles and infrastructure. Tree transitions share ranges with the GPU masks. The model browser compares adjacent levels, including kānuka and road vehicles.            | Automatic screen-error measurement and comparison of cards with cheap meshes. |
| [Frame](frame.md)             | The main camera schedules cached shadows and reflections. Each renderer owns its depth history, shadows, cloud fields and lens. Sweeps only pause feedback on their own renderer.                                    | Multiple independent main cameras on one renderer.                            |
| [Lighting](lighting.md)       | Each renderer publishes calibrated daylight and meters its own sky. Meshes, cards and the distant ranges share a directional probe.                                                                                  | —                                                                             |
| [Composition](composition.md) | Weather accounts for haze at each contributing sample. WebGPU shares the volume with the forward image. The signed lens resolves foreground edges. Compare with `?off=airtransport` and `?off=signeddof` separately. | A new air and geometry boundary.                                              |
| [World](world.md)             | Buildings select independently for camera, near and mid shadows and mirror. Trees can request offscreen casters with `?treeviews` and cull smaller draw ranges with `?treepatches`.                                  | Verify cross-cell metadata and measure live costs of early installation.      |

The [camera prediction trial](world.md#camera-prediction) is observational. Use `?predict` to record movement. The [offline streaming replay](world.md#tree-streaming-replay) found that installing ahead helped more than fetching alone, with some regressions under cache pressure. Keep live streaming unchanged until an opt-in trial measures foreground delays, frame cost and visible pop-in.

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

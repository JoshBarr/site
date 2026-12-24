# Measuring terrain, buildings and tree cards

Keep full resolution, the same camera, four coverage samples, individual trees and the same materials for comparisons. A large drop in submitted primitives can coexist with a slower frame. Measure the complete frame before changing the default.

## Reproduce the measurements

With the development server on port 3000, run one command at a time on a quiet machine with Chrome and WebGPU. The first two use frozen Te Aro, harbour and Ōrongorongo views. Pass quoted scene queries as arguments to replace those views. Set `OUT` to keep each JSON capture.

```sh
PORT=3000 node scripts/perf/overdraw.mjs
PORT=3000 HIZ=1 OUT=.cache/perf/visibility.json node scripts/perf/overdraw.mjs
PORT=3000 SPOTS=tearo,johnsonville,brooklyn VARIANTS=scripts/perf/meter-raster.mjs node scripts/perf/meter.mjs day
PORT=3000 SPOTS=tearo,johnsonville TWINS=scripts/perf/twins-raster.mjs node scripts/perf/meter.mjs day
PORT=3000,3000:flatcanvas node scripts/perf/meter.mjs day night
PORT=3000 WIDTH=1440 HEIGHT=704 DPR=2 MOVE=1 node scripts/perf/pacing.mjs overview-noon-half
```

The [raster probe](../../scripts/perf/raster.mjs) records a settled frame with `?cost`, then holds animation. It records the main camera's opaque depth writers and replays them with their original buffers, bindings and draw order. The diagnostic shaders and readbacks run only in that browser page. Check the capture against Three's WebGPU backend when upgrading Three.

- `attempts` counts potential coverage with depth comparison set to always. One fully covered pixel contributes one, including at 4× MSAA. `cuts` counts shader discards and `covered` counts what survives.
- `atDepth` counts surviving coverage matching the completed opaque depth. Coplanar ties can count several times. Transparent overlays are excluded. Neither count tells us how many invocations hardware ran after early depth rejection.
- `possibleReads` and `readsAtDepth` count executed WGSL texture expressions weighted by sample coverage, including work leading up to a discard. A gather counts once. Half-float additive counters give estimates, especially under heavy overlap. Hardware filtering, helper lanes, compression and caches affect real traffic.
- `tiles` and `tilesAtDepth` count 16 × 16 screen regions with any surviving coverage. In Te Aro the ground touches 15,731 regions and matches depth in 8,252. Over the harbour the counts are 8,026 and 8,015. An extra classification pass has little room to help there.
- `passes` records render attachments, including load, store and resolve operations. Byte counts are nominal format sizes. The depth24plus estimate assumes four bytes per sample. Compute, texture reads and platform compression are outside this accounting.

## What earlier tests established

The December terrain work in the local `plans/shader-performance.md` timed 119 harbour patches against empty depth. Removing ground shading reduced 2.406 ms to 1.531 ms. Drawing the AO and airfield batches first reduced 2.300 ms to 2.092 ms in a separate test. The conditions matter. Near-first tree cards reduced 3.83 ms to 2.35 ms in isolation, but only 5.912 ms to 5.728 ms with terrain present. An extra alpha depth pass took 4.00 ms in isolation.

The December 22 `plans/vertex-work.md` experiment kept roughly half of building triangles. Miramar night saved 0.15 ms while Johnsonville day took 0.15 ms longer, before paying to select those triangles. The [card fitting test](../../scripts/perf/parts-fits.mjs) also found no consistent whole-frame benefit from changing the quad silhouette.

## Measurements on December 23

Chrome WebGPU, 2880 × 1408. Potential and depth-matching coverage are in millions of pixel equivalents.

| View        | Ground potential / match | Buildings potential / match | Cards potential / cut / match |
| ----------- | -----------------------: | --------------------------: | ----------------------------: |
| Te Aro      |              6.92 / 1.06 |                11.87 / 1.97 |            6.26 / 4.15 / 0.50 |
| Harbour     |              3.37 / 1.70 |                 0.39 / 0.08 |            1.62 / 1.09 / 0.19 |
| Ōrongorongo |              6.47 / 0.64 |                   <0.01 / 0 |          25.38 / 19.21 / 1.60 |

In a moving daytime comparison, putting ground after tree cards cost 0.19 ms in Te Aro, 1.00 ms in Johnsonville and 0.88 ms in Brooklyn. Putting it ahead of buildings saved 0.05, 0.20 and 0.10 ms respectively. The unchanged control read +0.09, +0.02 and −0.04 ms. Keep the existing order.

### Shader experiments

The [shader variants](../../scripts/perf/twins-raster.mjs) use the meter to swap compiled pipelines in a single page. The variants labelled `ceiling` deliberately change the picture for timing. Check the matched pipeline counts when updating Three. A pattern that no longer matches says nothing about performance.

| Work removed or changed                                         | Te Aro saving, ms | Johnsonville saving, ms |
| --------------------------------------------------------------- | ----------------: | ----------------------: |
| Unchanged control                                               |             +0.13 |                   +0.11 |
| One terrain height read and no slope filter                     |             +0.04 |                   −0.22 |
| Stop after one tree sample when the remaining alpha cannot pass |             +0.01 |                   −0.12 |
| Same test after two samples                                     |             +0.03 |                   −0.06 |
| Use the first tree sample alone                                 |             −0.40 |                   −0.39 |
| Skip lens highlight spread                                      |             +0.01 |                   −0.01 |

These moving daytime tests give little support for another terrain texture holding prefiltered slopes or an extra pass to classify highlights. Keep the existing filters. The first tree sample alone also changed the silhouette.

### GPU visibility experiment

[Visibility replay](../../scripts/perf/visibility.mjs) uses the completed depth from this same view for free. [Compute shaders](../../scripts/perf/visibility.wgsl) reduce all depth samples to the farthest in each 8 × 8 and 32 × 32 block, test bounds for blocks of up to 64 building triangles and individual tree cards, then compact in draw order and issue indirect draws. Each card retains its original instance identity. This is an optimistic experiment. Live use would have to obtain safe depth, handle disocclusions and keep source data current.

Median milliseconds for the opaque replay over six rotating rounds, five passes per queue completion. Packing source data on the CPU, uploads, readbacks and the remaining frame passes are excluded.

| View        | Original | Lists prepared in advance | Including GPU list generation |
| ----------- | -------: | ------------------------: | ----------------------------: |
| Te Aro      |     8.38 |                      7.27 |                         11.50 |
| Harbour     |     3.74 |                      3.60 |                          6.02 |
| Ōrongorongo |     4.64 |                      4.00 |                          6.39 |

In Te Aro, 3,389,631 building indices fell to 2,326,038 and 137,942 tree cards fell to 73,501. All three views retained every depth sample. Te Aro still had 16,083 resolved HDR channels differing by more than 0.001 versus 102 on an unchanged replay. The cause remains open. Keep this path confined to the profiler. Revisit only if the full cost beats the original and colour, depth, moving silhouettes and camera cuts all pass comparison.

### Drawing trees by ID

Run the two card replays separately. Each leaves buildings alone and includes its own unmodified draw as a control. The records version copies eight bytes of packed attributes plus the four-byte original rank. The ID version writes just that rank during the scan and reads the attributes from storage in the vertex shader. Both preserve draw order.

```sh
PORT=3000 CARDS=records OUT=.cache/perf/records.json node scripts/perf/overdraw.mjs
PORT=3000 CARDS=ids OUT=.cache/perf/ids.json node scripts/perf/overdraw.mjs
```

Median opaque replay in milliseconds over six rounds. The prepared column excludes list generation. The last two columns include generation.

| View        | Output | Original | Prepared | Frustum only | Frustum and depth |
| ----------- | ------ | -------: | -------: | -----------: | ----------------: |
| Ōrongorongo | Record |     4.84 |     4.24 |         5.13 |              6.43 |
| Ōrongorongo | ID     |     4.86 |     4.26 |         4.99 |              6.49 |
| Te Aro      | Record |     8.35 |     8.05 |         8.49 |             10.65 |
| Te Aro      | ID     |     8.25 |     7.91 |         8.33 |             10.28 |

Even with free depth, generating either list cost more than the draw saved. In Ōrongorongo the ID replay with depth culling preserved all depth samples but changed 48 HDR channels by more than 0.001 against zero for the control. Keep the existing pooled camera draw.

Dithering between the second and third atlas views to save one fetch gave no consistent gain on moving Brooklyn and Johnsonville cameras. Softening the alpha cut with multisample coverage also increased mean 95th-percentile edge error at 63.4 px for kānuka, pine and pōhutukawa. Keep the three-view blend and current cut.

### Changes in the scene

The presenter covers the canvas with one triangle. Removing the canvas depth attachment saves one full-size depth allocation and store, nominally 15.47 MiB at this resolution. The scene keeps its own multisampled depth. Three reads the renderer's depth flag while listing materials for precompilation, so the list uses the scene target's setting until that call returns. Use `?off=flatcanvas` for the original canvas.

Terrain now uploads only the span of changed records in each of its two instance attributes. Reusing a slot with the same UV transform leaves the transform buffer untouched. A shorter draw can reuse the existing prefix. These changes preserve the terrain grid, textures and sampling.

Counting WebGPU queue writes for camera terrain over two 16-frame daytime laps gave the following results. The original byte totals are reconstructed from the draw count and the previous rule of sending both live prefixes on any change. This saved bytes at the same number of writes.

| View         | Previous rule | Bytes written | Reduction |
| ------------ | ------------: | ------------: | --------: |
| Te Aro       |       172,672 |        79,872 |     53.7% |
| Johnsonville |       148,288 |       110,496 |     25.5% |

Nearby trees keep the packed records already in each draw slot across gathers and shorter draws. Only the span between the first and last changed records is uploaded. The [100-frame walk](../../scripts/perf/treeUploads.mjs) counts WebGPU queue writes directly. The previous version wrote 297,160 bytes in 1,176 writes. Two runs of the new version wrote 150,000 and 150,240 bytes in 1,053 writes each. The hashes of all three visible instance attributes matched the baseline on every frame, covering 17,843 instances per run. This measures upload traffic only.

Tree cards now use a fixed horizontal axis when viewed straight down. Previously the cross product collapsed and the probe found no silhouette. Add `--overhead` to test 89.999° and 90° alongside the standard views. Both WebGPU and WebGL produced silhouettes at 32 and 63.4 px. The existing kānuka mesh-to-card transition still exceeds the edge and coverage budgets.

```sh
PORT=3000 node scripts/perf/treeUploads.mjs
npm run evaluate:lod -- kanuka --pair Low-Far --sizes 32,63.4 --overhead
npm run evaluate:lod -- kanuka --pair Low-Far --sizes 32,63.4 --overhead --webgl
```

### Verification

Three moving rounds of Te Aro and Johnsonville by day and night averaged 15.90 ms with canvas depth removed and 15.86 ms with it enabled. Both used the new terrain uploads. This difference is smaller than page-to-page variation. The pass capture confirms the final canvas has just its colour attachment.

In fixed WebGPU captures of the noon overview, nighttime CBD and Belmont trees, 0.040–0.061% of pixels differed by more than eight levels in any 8-bit colour channel across reloads. The WebGL overview measured 0.123%. These checks cover those views only. Inspect moving silhouettes and lighting across camera cuts whenever changing visibility.

A moving overview at 2880 × 1408 and four samples presented 512 frames at 60 Hz with zero reported drops. CPU time through the last submit was 4.4 ms median and 5.1 ms at the 95th percentile. The blank tab ran at the same refresh rate. This measures pacing at 60 Hz only.

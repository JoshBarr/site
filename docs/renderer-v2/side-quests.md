# Renderer side quests

[Architecture plan](README.md#runtime-foundation) · [How to run a trial](assets.md#trying-a-draft)

Keep small tuning ideas here. Add the observation, the smallest useful check and the date. Move an item to **Decisions** when the evidence is enough to adopt or park it.

## Open

### 18 December 2026

The asset measurements below use WebGPU at 2× DPR and an 800 CSS pixel reference height. Errors are the worst across sampled views at the indicated size. The [review limits](assets.md#automatic-lod-evaluation) are provisional.

- [ ] ★ **Shrub brightness.** At 59.2 px, broadleaf colour error barely changed with resolution, from 25.2% to 25.0%. Compare mesh and card shading under low sun with the same pose and tint. Check the difference between lit leaf faces and the upward normals in the bake before adjusting card tone. Use `scrub-close` for broadleaf.
- [ ] **A320 cabin lights.** The Low → Far daylight comparison passed through 48 px. At the current 32 px cut, two views exceeded the emission limit despite less than 0.13 equivalent white CSS pixels of error in any view. Inspect the windows in motion at night before changing the cut or scoring rule.
- [ ] **Kānuka fade.** Forced Low and Card draws differed by 48.9% in coverage at the 63.4 px edge of the desktop fade. Compare the actual blended transition on approach and retreat before using isolated foliage scores to set distances.

- [ ] **Pylons and wires in the LOD evaluator.** The [landmark preview](../../src/components/scene/landmarks/LandmarksPreview.tsx) already draws them and the [runtime selector](../../src/components/scene/power/lod.ts) handles tower height, wire thickness and lights separately. Revisit when comparing a cheaper pylon or a second asset needs the same independent visibility checks.
- [ ] **Opening flyover stalls.** The first [residency run](world.md#check-the-order-in-motion) had 126 late frames from the runway through Mt Victoria. Of those, 42 had no tile installations. The slowest installation across the three legs took 0.8 ms on the main thread. A fresh two-lap repeat had zero late frames. If it recurs, compare Chrome and GPU traces of the opening legs with both upload orders before changing the budget.
- [ ] **Sustained flyover slowdown.** The [admission trial](world.md#admission-measurements-on-18-december-2026) saw roughly 53 FPS with either read order, then 59.98 FPS on a quieter repeat. If this recurs, capture system load and GPU timing alongside frame times with the same camera path and quality.
- [ ] **Secondary building views.** In the [read comparison](world.md#admission-measurements-on-18-december-2026), p95 time to install building tiles for shadows and reflections rose from 281 to 428 ms in the second pair. Check whether a parent stays visible through a refresh and for how long before changing the reservation for cached tree copies.
- [ ] **Building pool fragmentation.** On the [second desktop lap](world.md#memory-measurements-on-18-december-2026), geometry grew by 7 MiB near Karori while the building payload stayed near 97 MiB. Record the requested size, index width and largest compatible free vertex and index runs in each chunk at growth. Check allocation order and draw costs before considering compaction.
- [ ] **Initial tree pool size.** The [two-lap memory report](world.md#memory-measurements-on-18-december-2026) showed 12.55 MiB of slots used in a 23.84 MiB desktop pool. Mobile used 9.03 of 11.92 MiB. Check a longer low flight through dense hills before reducing headroom. A resize copies all the records and uploads the larger buffer.

## Decisions

- **18 December 2026 · Match flax lighting across the cut.** Keep the 32-texel atlas and the existing distances. [Blade lighting and coverage](#blade-lighting-and-coverage) improved on WebGPU and WebGL. Keep the existing grass settings.
- **18 December 2026 · Keep the 256-texel ferry tier.** The [four-ferry turn](#four-ferry-turn) showed lower memory use at 128 and smoother changes in total window light. Three designs had larger lighting errors at low elevation. Revisit after improving the baked window light or when a measured memory limit warrants the trade.
- **18 December 2026 · Keep the RAV4 Low mesh.** Skipping it at 22 px saved 12 triangles per car but raised coverage error from 12.5% to 25.1%. Revisit if a different shared silhouette becomes available.
- **18 December 2026 · Keep whole tree tiles.** The patch trial found little reduction in alpha discards for the extra draws. Revisit if batching or the instance format changes.

### Blade lighting and coverage

At 59.2 CSS px on WebGPU, doubling flax frames to 64 texels reduced coverage error from 30.5% to 25.9% for four times the texture memory. Using the grass coverage settings at 32 texels brought it to 29.4%, but left colour error at 25.9%. The close mesh reversed its normals on back faces and 207 of 1,911 vertex normals pointed down. The bake always stores the upward side. Sharing that orientation and the grass lighting model reduced the colour change without altering the atlas bytes. The table compares the 32-texel results against `f4a11f6a`.

| Flax at the cut | Colour error  | Coverage error | 95th percentile edge distance |
| --------------- | ------------- | -------------- | ----------------------------- |
| WebGPU 2×       | 25.2% → 10.2% | 30.5% → 29.4%  | 6.40 → 4.92 CSS px            |
| WebGPU 1×       | 25.6% → 10.2% | 30.4% → 27.5%  | 4.47 → 4.24 CSS px            |
| WebGL 2×        | 25.1% → 10.3% | 30.3% → 29.5%  | 6.08 → 4.61 CSS px            |

The cut still exceeds the provisional review limits. The moving `scrub-close` view submitted zero flax. The new [`flax-close` view](../../scripts/shots/views.mjs) at 1280 × 800, moving 9 m either way along the view, submitted 29–44 mesh plants and 201–257 cards. Both versions exercised both representations. With the change, the standard two-lap desktop flyover held 60.00 FPS with full resolution and AO. None of 7,200 frames exceeded 20 ms.

For grass at 67.4 CSS px, 64 texels reduced coverage error from 30.9% to 27.1%. Narrowing the 32-texel coverage ramp from 0.15–0.75 to 0.25–0.65 at the finest level reduced it to 29.4%, but worsened the 95th percentile edge distance from 7.83 to 11.41 CSS px. Keep the wider ramp in `wetland-close` to preserve long tips.

On 25 December both sheets moved to 128 texels with one view leading. Averaged over the evaluator's sizes, views and skies at 2×, the grass went from 6.54 to 2.42 CSS px at the 95th percentile edge distance and from 29.0% to 26.2% in coverage error, and the flax from 4.43 to 1.78 CSS px.

### Four-ferry turn

The 24 December regional budget pass capped the seven named ferries at 128 texels, saving 12.7 MB. The probe now compares the two published frame sizes of 64 and 128 texels. The earlier measurements below document the trade-off at 256 texels.

At the 50 CSS px mesh cut, Kaitaki's daylight coverage error rose from 13.8% to 14.8% when reducing each view from 256 to 128 texels. Its full pack shrank from 2.14 MB to 0.54 MB. Only part of a pack is normally requested.

[The probe](../../scripts/perf/ferries.mjs) turns Kaitaki, Kaiārahi, Connemara and Livia together in 2° steps at 2× DPR. Each elevation starts cold. Chrome requests byte ranges through the real loader. Local packs answer with HTTP 206 as on the production host. Both WebGPU and WebGL used one draw and eight triangles.

| Elevation | Texels per view | Requests | Response bodies | Bound atlas |
| --------- | --------------- | -------- | --------------- | ----------- |
| 5°        | 256             | 68       | 1,984,959 B     | 8 MiB       |
| 5°        | 128             | 52       | 694,749 B       | 2 MiB       |
| 19°       | 256             | 64       | 2,498,991 B     | 8 MiB       |
| 19°       | 128             | 52       | 855,629 B       | 2 MiB       |

After each heading loaded, we compared cabin emission against the Low mesh with no sky, navigation lights or bloom. At 5° on WebGPU, mean absolute error in equivalent white CSS pixels fell from 3.66 to 3.50 for Kaitaki. It rose from 2.37 to 2.81 for Kaiārahi, 1.76 to 2.14 for Connemara and 1.80 to 2.18 for Livia. WebGL agreed on the direction. At 19° the largest step in total light across any ferry fell from 1.45 to 0.33 white pixels. This measures settled views and logical texture bytes. It excludes network timing and driver overhead.

## Reproduce the asset comparisons

```sh
npm run author:lod -- kaitaki --frame 128 --out .cache/lod/author/ferry
node scripts/perf/ferries.mjs
node scripts/perf/ferries.mjs --webgl
npm run author:lod -- wetland broadleaf-shrub fine-scrub flax --frame 64 --out .cache/lod/author/plants
npm run evaluate:lod -- flax wetland --out .cache/lod/flax-webgpu
npm run evaluate:lod -- flax --webgl --out .cache/lod/flax-webgl
npm run evaluate:lod -- flax --dpr 1 --out .cache/lod/flax-1x
npm run author:lod -- rav4 --pair Medium-Low --candidate Far --out .cache/lod/author/car
npm run evaluate:lod -- a320 kanuka --pair Low-Far --out .cache/lod/side-quests
```

Before adopting a performance change, verify it on the [Wellington flyover](migration.md#wellington-flyover) at matching quality. Aim for 60 FPS in motion and under 1% late frames.

# Renderer side quests

[Architecture plan](README.md#next-architecture-step) · [How to run a trial](assets.md#trying-a-draft)

Keep small tuning ideas here while the architecture work continues. Add the observation, the smallest useful check and the date. Move an item to **Decisions** when the evidence is enough to adopt or park it.

## Open

### 18 December 2026

The asset measurements below use WebGPU at 2× DPR and an 800 CSS pixel reference height. Errors are the worst across sampled views at the indicated size. The [review limits](assets.md#automatic-lod-evaluation) are provisional.

- [ ] **Kaitaki atlas resolution.** At 50 CSS px, moving from 256 to 128 texels per view cut the full pack from 2.14 MB to 0.54 MB. Coverage error rose from 13.8% to 14.8%. Check window glow and heading changes at night, then measure actual range requests and resident texture memory with several ferries visible.
- [ ] **Grass and flax tips.** Doubling frames from 32 to 64 texels quadrupled texture memory. Coverage error fell from 30.9% to 27.1% for wetland grass at 67.4 px and from 30.5% to 25.9% for flax at 59.2 px. Try preserving thin tips at 32 texels first. Check moving views in `wetland-close` and `scrub-close`.
- [ ] **Shrub brightness.** At 59.2 px, broadleaf colour error barely changed with resolution, from 25.2% to 25.0%. Compare mesh and card shading under low sun with the same pose and tint. Test card tone independently of atlas size.
- [ ] **A320 cabin lights.** The Low → Far daylight comparison passed through 48 px. At the current 32 px cut, two views exceeded the emission limit despite less than 0.13 equivalent white CSS pixels of error in any view. Inspect the windows in motion at night before changing the cut or scoring rule.
- [ ] **Kānuka fade.** Forced Low and Card draws differed by 48.9% in coverage at the 63.4 px edge of the desktop fade. Compare the actual blended transition on approach and retreat before using isolated foliage scores to set distances.
- [ ] **Tree preparation under cache pressure.** The [live trial](world.md#live-tree-preparation) improved some flights but regressed the cut after the harbour flight at a 500,000-tree target. Keep it opt-in. Repeat with free flight, a sudden reversal and a cut on a phone, checking delayed foreground trees.
- [ ] **Pylons and wires in the LOD evaluator.** The [landmark preview](../../src/components/scene/landmarks/LandmarksPreview.tsx) already draws them and the [runtime selector](../../src/components/scene/power/lod.ts) handles tower height, wire thickness and lights separately. Revisit when comparing a cheaper pylon or a second asset needs the same independent visibility checks.
- [ ] **Opening flyover stalls.** The first [residency run](world.md#check-the-order-in-motion) had 126 late frames from the runway through Mt Victoria. Of those, 42 had no tile installations. The slowest installation across the three legs took 0.8 ms on the main thread. A fresh two-lap repeat had zero late frames. If it recurs, compare Chrome and GPU traces of the opening legs with both upload orders before changing the budget.
- [ ] **Sustained flyover slowdown.** The [admission trial](world.md#admission-measurements-on-18-december-2026) saw roughly 53 FPS with either read order, then 59.98 FPS on a quieter repeat. If this recurs, capture system load and GPU timing alongside frame times with the same camera path and quality.
- [ ] **Secondary building views.** In the [read comparison](world.md#admission-measurements-on-18-december-2026), p95 time to install building tiles for shadows and reflections rose from 281 to 428 ms in the second pair. Check whether a parent stays visible through a refresh and for how long before changing the reservation for cached tree copies.
- [ ] **Building pool fragmentation.** On the [second desktop lap](world.md#memory-measurements-on-18-december-2026), geometry grew by 7 MiB near Karori while the building payload stayed near 97 MiB. Record the requested size, index width and largest compatible free vertex and index runs in each chunk at growth. Check allocation order and draw costs before considering compaction.
- [ ] **Initial tree pool size.** The [two-lap memory report](world.md#memory-measurements-on-18-december-2026) showed 12.55 MiB of slots used in a 23.84 MiB desktop pool. Mobile used 9.03 of 11.92 MiB. Check a longer low flight through dense hills before reducing headroom. A resize copies all the records and uploads the larger buffer.

## Decisions

- **18 December 2026 · Keep the RAV4 Low mesh.** Skipping it at 22 px saved 12 triangles per car but raised coverage error from 12.5% to 25.1%. Revisit if a different shared silhouette becomes available.
- **18 December 2026 · Keep whole tree tiles.** The [patch trial](world.md#spatial-tree-patches) found little reduction in alpha discards for the extra draws. Revisit if batching or the instance format changes.

## Reproduce the asset comparisons

```sh
npm run author:lod -- kaitaki --frame 128 --out .cache/lod/author/ferry
npm run author:lod -- wetland broadleaf-shrub fine-scrub flax --frame 64 --out .cache/lod/author/plants
npm run author:lod -- rav4 --pair Medium-Low --candidate Far --out .cache/lod/author/car
npm run evaluate:lod -- a320 kanuka --pair Low-Far --out .cache/lod/side-quests
```

Before adopting a performance change, verify it on the [Wellington flyover](migration.md#wellington-flyover) at matching quality. Aim for 60 FPS in motion and under 1% late frames.

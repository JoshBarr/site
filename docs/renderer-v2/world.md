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

Select after the view is final. Express each query with a projection, viewport, frustum, pass type and error allowance. Start with the family's current frustum checks. For terrain, bound projected error conservatively by `geometricError × focalPixels / nearestPositiveDepth`. Refine cells touching the eye instead of dividing by zero. For orthographic views use projected scale directly. Apply the same horizon convention to geometry and its bounds.

| View                | What earns work                                                                          | What must survive                                                 |
| ------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Main camera         | Visible projected detail, followed subject, imminent move                                | Coarse coverage until child pages and materials are ready         |
| Shadow              | Potential overlap with lit receivers along the active light, light-space texel footprint | Casters outside the main view, wind envelope, nearby movers       |
| Sea reflection      | Intersection with the reflected frustum and useful detail at mirror resolution           | Existing cheap stand-ins, clipping and overscan                   |
| Map and interaction | Map scale or an explicit query                                                           | Stable identity, ground contacts, retained metadata for selection |

Request the union of needed pages. Produce **separate draw sets** for each view. Keep a small bounded queue for decode and upload. Order work by missing coverage, followed subject, expected visible error reduction and predicted cost. Cancel requests no longer useful when cheap. Check the revision on completion, so a late arrival can warm a cache without resurrecting a superseded draw. During a hard cut, show complete coarse coverage first.

Avoid a global per-instance traversal. Candidate cells can hand spans to the existing typed loops. Track changed spans and reuse unchanged results. The child coverage mask and parent retirement must be updated together. A child that has decoded but whose shader is still queued cannot replace its parent.

## Building selection and residency

[Buildings](../../src/components/scene/buildings/Buildings.tsx) use the [shared coverage walk](../../src/components/scene/world/coverage.ts) across the city's existing quadtree. The camera, near shadow, sea reflection and mid shadow each get a separate set of tile identities. The four sets can choose different detail at the same spot. The [planner](../../src/components/scene/buildings/views.ts) combines their page requests and the [cache](../../src/components/scene/buildings/tiles.ts) owns the resulting buffers. Use `?off=buildingviews` to compare the previous camera-driven selection. The experimental virtual shadow renderer retains its own path.

- After the main camera moves, the ocean publishes a reflected camera with the actual tide, oblique clipping and overscan. It clears the view when skipped or unmounted. Mobile quality omits building reflections. Night still allows window sprites in the mirror when the building shells are disabled.
- At priority 0.8 the planner tests each active frustum against conservative bounds for the tile and its descendants. The current distance thresholds are relative to the main eye in all views. Only the camera applies terrain horizon rejection, and only when the sampled horizon is still close enough to the eye.
- Each view retains a ready parent until all its required siblings can take over. A failed download cannot evict that fallback. With no drawable parent a cold view keeps any children it has and reports the gap. Coarse levels can omit small houses by design. The terrain keeps their painted footprints according to the main view alone.
- Within a pass, coarse pages precede finer ones, then distance breaks ties. Camera demands take precedence over near shadows, the reflection, mid shadows and finally preloading. A page shared by several passes is requested once. The four in-flight slots include decoded tiles waiting for upload. Background work leaves a slot for a new camera request and does not hold up the reveal. A cut reprioritises pending uploads. Late completions can warm the cache without changing a draw list directly.
- The triangle budget reserves the coarse city through level 5 and the main camera's detail first. Extra views refine a sibling group only when its additional triangles fit. Shared pages count once. As before, active camera coverage can exceed the target and idle detail is evicted first. Desktop has a 4.5 million triangle target and mobile 1.8 million. The shared [arrival queue](../../src/components/scene/arrivals.ts) retains the frame's time and upload limits, including the one-tile minimum.
- The WebGPU pool writes per-pass commands and the standalone path sets mesh and sprite layers. A change in caster identities requests a refresh from the existing shadow scheduler. Rendering a cached map and deciding which pages to keep available for its next refresh are separate operations.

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

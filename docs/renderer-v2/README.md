# Wellington renderer, second generation

Design baseline `f4c61d12`, 17 December 2026. The goal is to let a new asset or effect reuse the work already invested in Wellington while keeping the moving image and the current WebGPU and WebGL paths intact.

## Decisions

1. The world owns identity, placement and simulation. An asset describes the ways to draw that identity. Each view selects an available representation. A camera cut must never reseed a forest, move a wheel contact or retire a ferry's trail.
2. The frame has one owner. React mounts the world. A small explicit schedule drives existing Three passes. Keep the forward render and let TSL fuse expressions within a pass. An edge in the design diagram does not imply an extra texture or a new GPU submission.
3. Lighting describes the world at one time and weather sample. The camera owns view-dependent exposure, focus and display. Preserve the calibrated daylight scale until every consumer can change units together.
4. Share decisions and data formats where they agree. Preserve the specialised loops that exploit the shape of each population. No JavaScript object per surveyed tree, universal material, unconditional depth prepass or new full-size buffer.
5. Keep a working vertical slice at each step. Move code and verify parity before changing the image. If an experiment fails, keep the useful interface and remove its unhelpful implementation.

```text
survey + generated models ──► asset definitions + data pages
                                       │
clock + observations ──► lighting      │       simulation + controls
                            │          │               │
                            │      instances ◄─────────┘
                            │          │
                            │      view selection ──► camera / shadow / mirror lists
                            ▼                          │
                       forward shading ◄───────────────┘
                            │
                  surface + air + transparency
                            │
                     optics → display
```

## Reading order

- [Asset representations](assets.md) covers authoring, LOD selection, baking, instancing, the model browser and [automatic LOD evaluation](assets.md#automatic-lod-evaluation).
- [Frame graph](frame.md) defines ordering, resource ownership, invalidation and the boundary with Three.
- [Lighting](lighting.md) describes scene units, the sky, cloud transfer and directionality.
- [Atmosphere and camera](composition.md) traces the image from forward haze through weather, optics and output.
- [World data](world.md) covers compilation, visibility, shadows and reflections.
- [Migration and verification](migration.md) records which pieces are implemented, how to review them, and which changes remain experimental.
- [Side quests](side-quests.md) tracks smaller tuning opportunities, the evidence behind them and when to revisit earlier experiments.

## Runtime foundation

The [frame schedule](frame.md#per-frame-visibility) now resolves the camera after subject movement and before visibility. Terrain, buildings and trees use the same eye and lens for the current draw. Secondary views retain their own projections and refresh schedules. The [verification guide](migration.md#per-frame-visibility) covers free flight, scripted moves, map movement and the first frame after a cut.

[World residency](world.md#read-and-decode-admission) coordinates which tiles to read, decode and [install](world.md#shared-upload-priorities). The [memory report](world.md#tile-memory-accounting) shows what the caches retain and how much of each pool holds useful data.

The [residency budget](world.md#shared-residency-budget) sets a soft limit on retained CPU tile buffers and decoded arrivals. The next check is whether the mobile target leaves enough headroom on a physical device during long flights. Building fragmentation and initial tree pool sizing are separate [side quests](side-quests.md#open).

## First implementation agreement

Start with independent changes against the same scene. Keep the capture set, shaders, generated survey data and default picture stable.

| Area     | First working slice                                                                                                                                                       | Must remain invariant                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Assets   | Compile one typed sequence of representations per family. Use it in grass, shrubs, ships and aircraft. Share the pose convention between plant meshes and cards.          | Equality at cutoffs, bed culling, shrub height scaling and no individual shrub hide cutoff. Preserve shadow prefixes, unchanged uploads, baked bytes and resident hull fallback. |
| Frame    | Extract scene construction and frame execution from the cloud component. Make render, depth retention and AO a single ordered operation.                                  | Same R3F priority, precompile behaviour, preview canvas, map, rain, clear sky, night, reveal and fallback branches.                                                              |
| Lighting | Compute the physical daylight inputs, calibrated daylight response and selected scene light in testable functions. Publish one coherent result to the existing consumers. | Same twilight thresholds, solar and lunar directions, hemisphere intensity, under-cloud values, reflected sky and final stop-down.                                               |

The scene and cloud preview both mount [SceneFrame](../../src/components/scene/frame/FrameRenderer.tsx). Pass-specific LOD decisions stay out of the global lighting calculation.

## Second implementation

- [Asset authoring](assets.md#authoring-and-baking) now connects two offline bakers to the runtime declarations. The development model browser shows the requested and drawn representations side by side with their neighbours.
- [View history](frame.md#temporal-correctness) follows the camera and clock. A discontinuity now reaches the cloud resolve, depth readers, haze and the mirror. The canvas can keep a compatible history through normal motion.
- [Directional diffuse light](lighting.md#directional-diffuse-light) is now the default in Wellington and the model browser. The wetland mesh and its rebaked card share a lighting normal on both sides of each blade.

## Third implementation

- [Overlapping tree levels](assets.md#overlapping-tree-levels) now supply both the CPU draw ranges and shader coverage rules. Inspect kānuka in `/models` with desktop or mobile distances. Projected-size selectors also support opt-in hysteresis for persistent subjects.
- [Reference rays](composition.md#reference-rays) model the light added and transmitted through overlapping media. The `?air=` views check the forward fog and two overlapping layers on a known surface.
- [World visibility](world.md) compares selections for a cell at Waitangi Park. With `?worldQuery`, inspect `window.__worldQuery()` after the scene has settled. The candidate only records what it would request and draw.

## Atmospheric composition

[Weather over a fogged image](composition.md#weather-over-a-fogged-image) is now the default. Cloud, cirrus and rain samples each account for the air in front of them. WebGPU shares the existing haze volume between weather and the scene. Use `?off=airtransport` to compare the previous march.

## Building visibility

[Building selection and residency](world.md#building-selection-and-residency) now uses independent draw sets for the main camera, sea reflection and two shadow views. One cache services their combined demand. Use `?off=buildingviews` to compare with the original camera-driven selection.

## Vehicles and infrastructure

[Vehicle and infrastructure selection](assets.md#vehicles-and-infrastructure) now covers road traffic, street lamps, towers, power and railway wires, and fences. Use **Auto** and **Compare** on a vehicle in `/models` to inspect the same cutoffs as the scene.

## Shadow and reflection scheduling

The main camera now owns the [refresh schedule](frame.md#scheduling-shadows-and-reflections) across graph changes. It coordinates the three cached sun maps, cloud shadow and kept reflection. A late building page can refresh the reflected city before the picture expires.

## Renderer ownership

Each canvas keeps [its own depth, shadow maps, weather and post-processing state](frame.md#ownership-and-lifetime). Shared materials resolve their [lighting inputs](lighting.md#where-to-change-things) from the renderer building the shader. The [two-renderer probe](../../scripts/shots/renderers.mjs) checks GPU values before and after releasing one canvas.

## Distant terrain

The [South Island ranges](lighting.md#distant-terrain) use the same directional skylight as Wellington. The distant mesh samples it at each vertex, before the horizon curves away. Use the four `ranges-` views in [the capture set](../../scripts/shots/views.mjs) to inspect the slopes through the haze.

## Depth of field

The [signed lens](composition.md#signed-depth-of-field) keeps foreground and background blur separate. A defocused foreground can spread over the subject while the subject keeps its own sharp outline against distant highlights. Use `?off=signeddof` for the original lens or `?off=dof` to bypass it.

## Tree residency trial

[Tree selection and residency](world.md#tree-selection-and-residency) now compares the default camera demand against potential offscreen casters. Use `?worldQuery` to inspect the difference or `?treeviews&worldQuery` to try the independent near shadow selection. Low sun can add substantial shadow work, so the trial is opt-in.

[Spatial tree patches](world.md#spatial-tree-patches) split the draw ranges of fully loaded dense tiles. Compare `?treepatches` (512 m) with `?treepatches=256` and the usual 1,024 m tiles. Add `&treeviews` to include offscreen shadow demand independently.

## Camera prediction trial

[Record and replay camera movement](world.md#camera-prediction) with `?predict`. The recorder observes the final camera pose and any known set-view flight. The offline review compares forecasts with the subsequent view and estimates how many newly needed tree bytes each forecast would have anticipated. The [tree streaming replay](world.md#tree-streaming-replay) adds measured cache state, read times and frame budgets. It compares fetching early with installing early. Use [live tree preparation](world.md#live-tree-preparation) with `?treeahead` to try the same forecasts in the scene. Both features are off by default.

## What would justify more machinery?

A second use must demonstrate an actual common decision before extending a shared interface. A new temporal cache must name the artifact it prevents, its invalidation rule, its fallback and its memory owner. A new image pass must state what information cannot be obtained from the existing passes. Every replacement should be removable independently until its visual and runtime cost is understood.

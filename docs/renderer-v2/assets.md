# One asset, several ways to draw it

[Design index](README.md) · [World data](world.md) · [Verification](migration.md)

## The boundary

An instance has one identity, pose, physical extent, surface properties and simulation state. A representation is a way to draw it in a particular view. Replacing the drawing cannot change the instance. A ferry keeps updating its wake while offscreen. A shrub's yaw, buried root, wind and tint agree when its card gives way to geometry. An aircraft's projected length comes from its real dimensions even when the distant silhouette has a minimum visible size.

Split the decision into three questions.

1. **What detail would the view resolve?** Evaluate a compiled table of cuts for a family using one measurement. Return a typed ID. This part is shared.
2. **What can we draw now?** Resolve the ID against available data, bounded build work and batch capacity. A pending atlas must have a cheap resident substitute. This part depends on the family.
3. **Where should it go?** Append to the relevant mesh, instance buffer, shadow prefix or card batch. Consolidate changed ranges and update draw counts once. This part depends on the data layout.

Selections are allocation-free. Compile a declaration at module or asset creation time. Do not allocate an object, closure, state machine or Three LOD node per plant.

## Working API

[compileLOD](../../src/components/scene/assets/lod.ts) accepts meshes from finest to coarsest, optionally followed by an impostor and optionally a cull. The last level is unconditional. Equality chooses the coarser level by default. A projected cut with `includeMin: true` keeps the finer level at equality. The compiler rejects ambiguous units, invalid limits, repeated IDs and reversed ranges. IDs are local to a consumer. The kind validates the ordering. It does not generate geometry or bake a texture.

For a new model whose final draw uses an atlas, the decision can be as small as this. The values are the current ship policy.

```ts
const hull = compileLOD([
  { id: "Close", kind: "mesh", minPixels: 260 },
  { id: "Medium", kind: "mesh", minPixels: 100 },
  { id: "Low", kind: "mesh", minPixels: 50 },
  { id: "Far", kind: "impostor" },
]);

const desired = hull.selectPixels(length / (distance * pixelAngle.value));
```

[modelLOD](../../src/components/scene/assets/modelLOD.ts) packages that pattern and exposes the same cutoffs to the model browser. Airframes use `modelLOD({ close: 240, medium: 90, low: 32, far: "mesh" })`. The ship renderer uses the result once for admission, card selection, build budget and the mesh draw range. At 50 CSS pixels it can draw a card. A spare build may prepare the largest approaching ship's low mesh without changing what is shown. At 50.01 it requests the low mesh. A temporarily missing card can use an existing hull or a simple shape without spending a build.

[Wetland grass](../../src/components/scene/vegetation/wetlandGrass.ts) declares its own error and range limits.

```ts
const grass = compileLOD([
  { id: "mesh", kind: "mesh", maxMetresPerPixel: 0.03, maxDistance: 32 },
  { id: "card", kind: "impostor", maxMetresPerPixel: 0.24 },
  { id: "hidden", kind: "cull" },
]);
```

Use `grass.select(distance, pixelAngle)` at each bed cell's centre. The bed's nearest bound is safe for early rejection. In [surveyed scrub](../../src/components/scene/trees/shrubBatch.ts) many plants share buffers. Use `selectSquared(distanceSquared, pixelAngle, heightScale)`. A plant gets geometry inside both 45 m and the distance where the pixel footprint reaches 0.045 m times height scale. The hard cap stays in world metres. For chunks beyond the largest finite `meshReach`, emit cards directly. The chunk owns the final cull. A card-only chunk may still be a shadow caster. Keep casters first in the shared attributes so the shadow draw reads a prefix. A chunk packs each kind's poses into arrays laid out like the attributes, sorted by how far off each plant is still drawn. Drawing a chunk is then one search and one copy a kind, with no object for each plant.

The [bush floor](../../src/components/scene/trees/understorey.ts) shares those buffers. `build_understorey.py` marks each 4 m cell of closed bush as shaded, a low gap or a tall gap, and the scene makes up a [clump](../../src/components/scene/vegetation/undergrowth.ts) for it. The cost goes with the number of clumps far more than their size, so one clump fills a cell. They thin out past `bushDistance`, and those left spread to 1.4 times their width to keep the floor closed.

A clump is 6 m or more across, a few plants grown together over a low skirt of fern: thicket, regrowth, tree ferns, ground ferns, or astelia and flax. It stands upright on any slope, like the trees. An earlier version sheared the mesh and card to lie along the ground, and on a steep bank that smeared the picture into the hill. A clump grows taller with the slope instead, since its cell is a step up the bank there.

There are three levels: the whole mesh within 32 m, a mesh of about 300 to 370 triangles within 70 m, and a card beyond. A card has about a texel to a pixel there on a desktop screen, and running the plainer mesh out to 110 m cost 0.9 ms of GPU time on an M1. `cardTone` and `THINNED` hold all three to the same average tone. The card is an upright quad, pulled towards the eye by the clump's radius so that neighbours and the hill cross it where they'd cross the plant. The baker samples whole sprays at the mesh cutoff and keeps one leaf's grey and normal per texel, with all four samples contributing to coverage. The vertex shader ranks the three nearest views. The fragment shader reads the strongest and blends in a neighbour only when its weight exceeds 80% of the strongest, so most pixels need one colour sample. Compare the mesh and card in the Bush floor preview at `/models?slope=35`.

What shows between clumps is the ground. The land cover map's forest is painted as a sunlit canopy, which is right from afar and too pale among the plants. Within `bushDistance` the [terrain](../../src/components/scene/terrain/surface.ts) paints dark leaf litter there instead, and eases back to the canopy by `maxDistance` as the clumps thin out ([floor.ts](../../src/components/scene/trees/floor.ts)). Its two lookups run only on those pixels. `?off=bushfloor` leaves the canopy everywhere.

## Garden beds

[Garden beds](../../src/components/scene/gardens/Gardens.tsx) are planted where LINZ's 2025 aerial photos show them. [detect.py](../../scripts/gardens/detect.py) sorts each 0.3 m of ground round a building or in a public garden into planting, lawn or hard, from colour and texture taught by the hand-labelled photos in [samples.py](../../scripts/gardens/samples.py). Rose beds and open mulch read fainter, so inside a mapped garden a spot counts if it stands out from the 6 m round it. [build_gardens.py](../../scripts/gardens/build_gardens.py) then takes off what the scene draws already: trees by their lidar height, the bush floor, roofs, streets, footpaths, drives, patios, walls, fences, decks, pools, trampolines, parked cars and playgrounds. Steep ground counts within 10 m of a house, and flat ground within 24 m. Each square metre left gets one plant, in a 512 m tile of 16 bits a cell.

The photos show where planting is, how dark it is and, with the lidar, how tall. They don't show what it is. Six [kinds](../../src/components/scene/vegetation/gardenPlants.ts) are picked to look right: hedges and shrubs where it's tall, agapanthus and tussock on banks, flowers where there are pale or bright petals, and drifts of one kind elsewhere.

The layer shares its streaming and buffers with the shrubs, through [PlantField](../../src/components/scene/vegetation/PlantField.tsx). A plant is a whole mesh within 11 m, a plainer mesh within 28 m and a card beyond. Every plant is drawn within 95 m. Further out they thin, tallest last, and those left spread to 1.7 times their width. `?off=gardens` leaves them out, and `?gardenmesh` and `?gardenmid` move the cuts. Compare the mesh and card at `/models`.

## Grass

The [terrain shader](../../src/components/scene/terrain/surface.ts) paints grass out to 900 m. [The detail worker](../../src/components/scene/terrain/grassDetail.ts) draws a repeating 6 m patch of blades with their tone, slope and exposure to the sky. On mown fields, the shader blends in a coarser view of the same texture as individual blades shrink below a pixel.

On desktop WebGPU, [tufts](../../src/components/scene/grass/tufts.ts) have 13 blades each. They thin out from 9 m to 48 m. Two-triangle [grass cards](../../src/components/scene/grass/clump.ts) overlap the blades and fade out by 152 m. Each layer plants at most four chunks per frame. The ground samples keep the grass clear of roads, buildings and water.

The [turf map](../../scripts/terrain/build_turf.py) distinguishes mown parks and playing fields from hard courts and paved squares at 2 m intervals. It includes synthetic turf and shared pitches. Both layers and the terrain use those boundaries, even where the coarser land cover map shows town. Rebuild `public/details/turf.bin` with `.venv-terrain/bin/python -I scripts/terrain/build_turf.py` or as part of the `landcover` asset build.

Use `?off=tufts` to hide both layers, `?off=grass` to disable the painted detail or `?off=dof` to inspect the grass without lens blur.

## Vehicles and infrastructure

[Road vehicles](../../src/components/scene/traffic/vehicleDetail.ts) use `selectExtent(length, metresPerPixel)` in the scene. This compares the real length against the pixel cut multiplied by the footprint. Dividing first can round an exact boundary onto the wrong side. The browser uses `selectPixels` and displays the same table's `thresholds` in ascending order.

| Vehicle           | Close        | Medium       | Low              | Far         |
| ----------------- | ------------ | ------------ | ---------------- | ----------- |
| Passenger profile | Above 96 px  | 22 to 96 px  | 9 to below 22 px | Below 9 px  |
| Parked car        | Above 96 px  | 44 to 96 px  | 9 to below 44 px | Below 9 px  |
| Box truck         | Above 96 px  | 22 to 96 px  | —                | Below 22 px |
| Articulated truck | Above 148 px | 28 to 148 px | —                | Below 28 px |

For cars, Low draws the individual body and Far draws one of two shared 14-triangle silhouettes, scaled by width, height and length. Trucks keep their own distant body. The [batcher](../../src/components/scene/traffic/vehicleLod.ts) submits live shadows before rejecting offscreen bodies. A full batch falls through to the next cheaper draw. Only a terminal batch can grow.

For thin features the inverse question is useful. Given a focal length in pixels, how far away could the last mesh be visible? `meshDistance(extent, focalPixels)` uses the last mesh cut, even when a card has a later cutoff. An unconditional final mesh has infinite reach. [featureLOD](../../src/components/scene/assets/featureLOD.ts) pairs this with an optional hard cap for a mesh that goes directly to hidden. Compare the nearest bound against this distance, using the largest feature in the cell.

- [Street lamps](../../src/components/scene/traffic/StreetLights.tsx) use shaft diameter at half a device pixel, capped at 1,200 m. The light sprite has its own fade.
- [Power lines](../../src/components/scene/power/lod.ts) use tower height and conductor thickness separately. A glowing tower bypasses the size cut. Wire cells use the same coverage values as the ribbon shader, with a margin for lens changes. Railway wires retain their 2,200 m cap.
- [Fences](../../src/components/scene/fences/geometry.ts) use fixed distances scaled by quality. Each kind sinks over its final quarter in the shader. The longest range in a mixed chunk governs the CPU draw, build and release distances. The near shadow range can shorten that draw separately. Fences between homes, and the decks, pools and trampolines in their yards, stop at 420 m. There are far more of them, so each 256 m chunk keeps them apart from the rest, in a pool whose material can't discard pixels. Chain-link, trampoline nets and tunnel mouths need the other one, which stops the GPU skipping what a fence hides. Moving the yards out of it took them from 0.42 to 0.12 ms over Petone.

## Buildings modelled by hand

Each building, monument and umbrella in [Wellington's list](../../scripts/buildings/facades.md#buildings-modelled-by-hand) belongs to the city tile it stands in. The [models bake](../../scripts/cities/wellington/buildings.ts) writes a file for each tile beside the city's own, at the same three levels, in `public/scenery/buildings`. The [building index](../../src/components/scene/buildings/manifest.ts) joins the two, and a tile isn't ready until it has both. A model and the block it replaces therefore always change over together.

[Model tiles](../../src/components/scene/buildings/modelTiles.ts) draws them. All resident tiles share one set of [indexed buffers](../../src/components/scene/indexedPool.ts) for what's solid and one for the glass, with one object per buffer chunk in each pass. The bake records where each building is in its tile's meshes (`shell` and `panes`), and no two share a corner. Every building can then be culled from each view by itself. Neighbours go as one draw. WebGL has a mesh per tile and pass instead.

| Mesh                                | Drawn                    | Leaves out faces under |
| ----------------------------------- | ------------------------ | ---------------------- |
| Whole, from the tile's `.close.bin` | Below 0.45 m a CSS pixel |                        |
| Level 7                             | From there               | 0.1 m                  |
| Level 6                             | From 1.2 m a pixel       | 0.3 m                  |
| Level 5                             | From 2 m a pixel         | 0.5 m                  |

A level has one mesh of each building. The far side of a tile can be twice as far off as the near one, so past those distances a building is drawn from the tile above, where `above` in its record says which it is. The [tile walk](../../src/components/scene/buildings/views.ts) keeps those tiles loaded. If one isn't in, the building's own tile draws it. An earlier version had two meshes a level, and held most buildings three times over: 98 MB more of GPU buffers over Te Aro.

What's left never moves, and takes the grey and glow of what went. Umbrellas stop at 1 m a pixel. Until a close file arrives the tile's own mesh stands in.

### Rooms and glass

Rooms are only drawn from close to. The bake [finds them](../../scripts/models/rooms.ts) by treating the glass as solid and looking for faces that nothing outside can see. A porch or an open doorway stays with the shell.

Past a building's `open` distance its panes are opaque. Each carries the average grey and glow of the room behind it. The bake [cuts a sheet of glass](../../scripts/models/panes.ts) where one room gives way to the next, so lit windows keep their edges. It also cuts out the outline of anything flat within 0.6 m of the glass, such as a brace or the edge of a floor. Pieces in line that look the same are then [made one](../../scripts/models/inLine.ts), and the glass of levels 6 and 5 is cut and joined more coarsely. Nearer than that the rooms are drawn and the panes fade from opaque to clear, over the second half of the distance. `open` is where a room is ten CSS pixels high, 120 to 300 m off in a window 700 px tall. If the rooms are late the panes stay opaque. The mirror and the mid shadow map always have opaque panes.

The [pane shader](../../src/components/scene/buildings/modelMaterials.ts) is the same for both. `ROOM` there is how bright a white room looks by day through opaque glass. Check it against the clear glass after changing how rooms are lit. Compare with `?off=detaillod`, which draws every model whole, with its rooms, at any distance.

## Bus shelters

The [Wellington street packer](../../scripts/traffic/wellington/README.md#bus-shelters) includes surveyed shelters in the street manifest. The [shelter models](../../src/components/scene/traffic/busShelters.ts) share the footpath page’s detail cut and lifetime. Each occupied page batches the frames into one mesh and any glass into a second mesh. Both distances use the vehicle sky cube for reflections. The close model adds seating, timetable and panel details.

In `/models`, filter by `bus shelter`. The preview measures to a shelter at the nearest page boundary. Run `npm run evaluate:lod -- bus-shelter-glass bus-shelter-poster bus-shelter-timber bus-shelter-concrete bus-shelter-brick` to review all five transitions.

## Parked cars and street views

The [parking build](../../scripts/traffic/build_parking.py) places cars on mapped driveways, beside aisles in surface car parks and in gaps outside homes on residential streets. It checks for obstructions and fits each car to the ground at the wheels. Run `npm run build:assets -- parking` after changing the roads, buildings, trees, fences, lamps or terrain. Te Papa's painted bays keep their own layout.

The [parking index](../../src/components/scene/traffic/parking.ts) groups 13-byte records into 128 m cells. A nominal 1.8 m body must cover 2.5 device pixels, with a 550 m cap and a fade over the last quarter. Parked cars share the four body batches with moving cars. Below 44 px long, they cast shadows with the 26-triangle profile. Compare the `parking-petone` and `parking-airport` views with `off=parking`.

The [building shader](../../src/components/scene/buildings/material.ts) uses the same window bays by day and night. Frames and blinds appear within 240 m. At night the frames block the glow and a drawn blind transmits 12% of it. Compare the `street-petone` and `street-petone-night` views.

For a closer look, compare `facades-petone` and `facades-petone-night`. Wall ends fall on whole bays. Daylight reflections sample the renderer's [vehicle sky](../../src/components/scene/traffic/vehicleSky.ts). The [tile decoder](../../src/components/scene/buildings/decode.ts) reads the original roof height from the drawn light records before filtering dark houses. This keeps the upper storey cutoff independent of roof simplification.

Run `npm run build:assets -- character buildings` to [match the survey](../../scripts/buildings/build_character.py) and rebuild the tiles. The character step shares the roof dump with the aerial tone step. It caches the [WCC and Boffa Miskell survey](https://www.arcgis.com/home/item.html?id=4b283432016649bba328210a87e19a58) in `.cache/buildings/character_survey.json`. A lot must have one qualifying WCC model with at least 50 m² of projected roof and at least 90% of it inside the lot. The building ID and first corner distinguish models across wards. A buildings-only rebuild reuses `.cache/buildings/character.json` if present.

The drawn light record carries the surveyed style family and storey count at every modelled level. Compare `facades-newtown` and `facades-newtown-night` for single and paired sashes and bungalow windows. Storeys cap the rows that fit under the roof. On tall single-storey houses, the worker allows for a raised floor. The positions and dimensions of the openings are procedural.

For other house-sized models the [residential rules and CBD pattern build](../../scripts/buildings/facades.md) infer an architectural family from the roof. The checked-in tower measurements capture repeating window patterns from WCC textured elevations. They follow the rebuilt walls at all three levels of detail. Compare the `architecture-cbd` and `architecture-cbd-night` views.

The survey does not report materials. The [worker](../../src/components/scene/buildings/seed.ts) estimates weatherboard and corrugated iron for villas. Generic buildings under 11 m have an 80% chance of weatherboard, with brick or plaster on the rest. Taller buildings use brick, plaster or precast panels. Blank sheds keep their panels. The [wall and roof finishes](../../src/components/scene/buildings/finishes.ts) affect the lighting normals. They fade between 60 and 95 m, and sooner if individual courses or ribs become too small to resolve. Compare with `off=finishes` to remove cladding and corrugation, or `off=windows` to remove daytime glass and frame detail while retaining night occupancy.

Compare `facades-petone` with `facades-petone-evening` to see the light change across the weatherboard lips, mortar and panel joints. The profiles tilt the lighting normal while preserving each building's base grey. The full window opening masks the cladding, keeping reflections flat across each pane. On sheet roofs the broad laps and fine corrugations have separate pixel limits, measured across the ribs.

Nearby houses also pick up uneven fading, rain streaks, splash marks above the local ground and small differences between iron sheets. The [building material](../../src/components/scene/buildings/material.ts) uses the same home estimate as the room interiors and masks out the whole opening. Two reads of the [road noise tile](../../src/components/scene/traffic/sealNoise.ts) supply the broad patches and narrow streaks. They fade with the profiles from 60 to 95 m. Compare `facades-newtown` and `architecture-state` with `off=weathering` to keep the profiles and remove just the wear.

## Units and stability

The current [projection helpers](../../src/components/scene/landmarks/common.ts) answer different questions. Preserve that difference when moving a family.

| Quantity                                                 | Decision                                                                                                         |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Distance × centre CSS pixel angle                        | Current apparent metres per CSS pixel. Use the existing radial distance for these assets.                        |
| Object length / metres per CSS pixel                     | Apparent CSS length. Keep the same mesh choice across display densities and changes in the dynamic render scale. |
| CSS length × viewport DPR                                | Current requested ship atlas resolution. A sharper texture need not request a different mesh.                    |
| Focal length in device pixels from the projection matrix | Thin features and zoom-aware tests. A telescope or orthographic view needs its own projection contract.          |
| Texel footprint in a light-space map                     | Future shadow representation selection. A camera-frustum test alone drops offscreen casters.                     |

For future assets, fit each cut to the maximum tolerable screen error. A silhouette displacement of `e` metres projects to approximately `e / metresPerPixel` pixels. Also check coverage, shading and emission at equal size. A narrow lattice tower can have a small contour error and still lose all its wires. Hold a recently selected tier through a narrow hysteresis band only for populations that already have persistent state and visible churn. For dense trees use their existing complementary dither bands and stable seeds. Avoid storing an extra tier for millions of records.

For a persistent subject, compile `const choose = hull.withHysteresis(2)` once. Call `choose(pixels, previousRequest)` with the last requested ID for that subject in this view. A 50 px cut now enters the finer level above 52 px and returns to the cheaper level at 48 px. The margin must be smaller than the smallest cut. A new view or a camera cut can omit the previous ID to get the ordinary hard selection. An atlas still loading can change the drawing, so store the requested ID separately from the fallback. The shipped aircraft and ship policies still use `selectPixels`.

## Authoring and baking

Tree, understorey, shrub, wetland and garden atlases use KTX2 with Basis Universal's UASTC. The trees' were ETC1S, which gives each 4 × 4 block one hue: with a normal in two of the channels a block has one normal, and up close that's a mosaic. UASTC keeps the channels apart at three times the bytes. Each of the 64 directions per model is sampled on a 256 × 256 grid and filtered to a 128 × 128 frame. All are `crisp`: a texel keeps one leaf's light and the strongest view leads. The woody shrubs' mesh turns its normals to the eye, so theirs are baked `bothSides`, each leaf lit on the side that's seen. Forced upward instead, as the flax and clumps are in both mesh and card, the cards were over twice as bright as the mesh against the light and a third as bright with a low sun behind the camera. Phones load the trees' atlas without its finest level, `impostors-small.ktx2`, with 64 × 64 frames: 2.8 MB in place of 9.0. Searching harder for repeats or packing the file at a higher level saved under 1%. The mip chain ends at 4 × 4 per view. Nearby meshes retain their own leaf textures. Ship packs keep individual viewing angles independently compressed for range requests. All designs use 64 or 128 pixels per frame and switch to meshes above 50 CSS pixels.

The [build catalogue](../../scripts/assets/catalogue.ts) groups work by the smallest file set we publish together. The [offline baker](../../scripts/assets/impostors.ts) takes each recipe's original mesh and reads the immutable levels that the runtime selector compiled. Paths and frame sizes come from the readers. The browser never imports the file writer, rasterisers or compression tools.

1. For a plant, provide the mesh builder, root, height, radius, card tone, coverage cutoffs and LOD declaration on its `Species`. Include it in a sheet. The current shrub sheet follows the order of `shrubs`, so keep the reader and the surveyed species indices in sync. The wetland sheet contains one clump. A sheet has 128 texels a view unless it sets its own `frame`. It's published as KTX2, which needs `basisu`. The record of what it was baked from, `compressed`, sits beside the species and is what the tests compare. Set `lightest` just over the plant's palest grey: its few steps of grey turn into 4 × 4 blocks otherwise.
2. For a ship, add its model to the ship designs. Each entry gets a ring bake using the ship LOD, its local axes, navigation lights and current ferry paint. The CLI emits both resolutions. Regenerate changed livery inputs with `npm run build:assets -- ships`.
3. For another family, reuse a recipe if the mesh and material channels, projection and decoder match. Otherwise pair a new recipe with a reader and a cheap fallback. A mesh-only last level needs no bake. Coarse geometry and cutoffs are still authored.
4. Check the output in a temporary directory before publication. The CLI checks ID and filename collisions, the presence of an impostor level, unindexed triangles, finite vertex attributes, plant bounds, ship metadata size and nonzero coverage. A report records bounds, triangle counts, cuts, coverage, frame and view sizes, byte counts and SHA-256 per file. Coverage is the average over the atlas, so inspect silhouettes and emissive details separately.

```sh
npm run bake:impostors -- --list
npm run bake:impostors -- --out .cache/atlas --report .cache/atlas/report.json wetland kaitaki
npm run bake:impostors -- --check --out .cache/atlas wetland kaitaki
npm run bake:impostors -- --check
```

With no IDs the CLI selects the full catalogue. `plants` and `ships` select groups. With no `--out` the directory is `public`. The `--check` option compares regenerated bytes with that directory and leaves the atlases there untouched. To publish a change locally, omit `--check`, for example `npm run bake:impostors -- wetland`. The existing `build:assets` steps call the same jobs. Fitted silhouettes and the full-size tree atlas remain separate jobs, the latter through the same [encoder](../../scripts/assets/ktx2.ts).

## Trying a draft

Run the local Chrome evaluator directly on an edit. Each run uses the current mesh and material code. The [draft builder](../../scripts/assets/drafts.ts) bakes just the required atlas resolutions, reuses a shared sheet across its layers, records the file paths, hashes and sizes in `report.json` and serves those exact bytes to the reader. Missing draft requests fail the run. The normal `evaluate:lod` command still reads published assets from `public`.

```sh
npm run author:lod -- --list
npm run author:lod -- wetland broadleaf-shrub fine-scrub flax --frame 64 --out .cache/lod/author/plants
npm run author:lod -- kaitaki --frame 128 --out .cache/lod/author/ferry
npm run author:lod -- rav4 --pair Medium-Low --candidate Far --out .cache/lod/author/car
```

Open the printed `review.html`. Switch **Reference** and **Draft** to hold the selected size, camera and light fixed. Both columns measure the difference from the finer representation. The cost table shows the two alternative draws beside the fine draw. Inspect multiple angles at actual size before judging a change. Keep a separate `--out` for trials you want to retain. Without options, the command rebuilds and reviews wetland grass in `.cache/lod/author/webgpu-2x/wetland`.

- **Change atlas resolution.** `--frame` compares the existing resolution policy with a fixed frame size. Both sides use fresh bakes. Plants support 16, 32, 64 and 128 texels per view. Ship packs support 64 and 128. Larger ship sizes also change the number of directions. The geometry cut and the projected size stay fixed.
- **Skip a tier.** `--pair Medium-Low --candidate Far` tests Medium against Low and Medium against Far at the original Medium → Low cut. The candidate must be a later visible representation declared by the model. This works for mesh-only assets too.
- **Compare a source edit.** Capture one transition before editing, then use its folder as `--against`. The second run reuses the original sizes even if the cut moved. Each capture uses its own fine representation. Backend, DPR, lens height, angles and skies must match. The new review includes a copy of the reference images.

```sh
npm run author:lod -- wetland --sizes 40,60,80 --out .cache/lod/before
npm run author:watch -- wetland --against .cache/lod/before --out .cache/lod/after
```

The watcher reruns on saves under `src/components/scene`, `scripts/assets` and `scripts/vessels`. Refresh the local review once the command prints the path. Stop it with Ctrl+C. Add `--webgl --dpr 1` to both commands for a lower-density comparison. The standalone page uses local Chrome on macOS and needs no Next.js server.

To register a new plant, add the species to a [sheet](../../src/components/scene/vegetation/plantSheets.ts). The baker, model browser and evaluator use the same layer order. Preserve the order of surveyed scrub. A ship preview takes its recipe ID from `designForCard`, including for names with spaces. For another family, supply the recipe ID, valid frames and matching preview reader through `PreviewModel.atlas`. The independent tree KTX2 baker stays separate. Use `evaluate:lod` for its existing card or `author:lod -- kanuka --pair Medium-Low` for a mesh edit.

The trial files are for review only. Applying a new frame size to production requires matching changes to the declaration, baker and reader. Recheck transitions in motion and in batches before publishing.

## Inspecting a cut

Run `npm run dev` and open `/models` or `/models?webgl`. Select an aircraft, Kaitaki, Wetland grass or Kānuka. **Auto** turns on **Actual size**. Move the slider across the cuts in both directions. Pixel length is the reference extent at the centre of the camera, so the model still foreshortens as it rotates. The fixed side and top views reuse the same virtual perspective lens for the distance test.

- At 16 CSS pixels Kaitaki requests Far. Switch the pixel ratio from 1 to 2. The requested frame changes from 64 to 128 px. At 51 CSS pixels it requests Low. The aircraft cut is 32 to 33 px.
- Read **Requested** and **Drawn** separately. A pending or missing grass atlas keeps the mesh visible. The ship preview keeps a drawable card if possible, otherwise it draws a low hull. Missing paint leaves vertex colours. The scene has its own population and budget rules.
- Select a level to force it. **Compare** shows the adjacent level on the right using the same lens, eye, pose, size and lights. Turn **Actual size** off to enlarge a level for inspection. Use **Façade** with the plant to compare [sky lighting](lighting.md#directional-diffuse-light) against a matte surface.
- Select RAV4, enable **Auto** and **Compare**, then move between 8 and 9 CSS pixels. **Far** shows the shared silhouette at 8 px and **Low** shows the individual profile at 9 px. The box truck and articulated trucks skip **Low**.
- Check wetland grass at 57 and 56 CSS pixels under low sun from several directions, then inspect the dense beds in the `wetland-close` view.

Each wetland clump has 12 blades and 36 triangles. Both sides of a blade use the same outward and upward lighting normals through the bend. The atlas stores those same normals. Multisampled targets use alpha-to-coverage for thin edges. Single-sample targets use the coverage cutoff. When changing the mesh, publish the rebaked `shrubs/wetland.ktx2` with the code, including on any separate tree asset host.

## Automatic LOD evaluation

Use the [offline evaluator](../../scripts/assets/evaluate.mjs) to compare the visible neighbours of a declaration. It runs the model browser's builders and materials in local Chrome on macOS. It reads the checkout's `public` assets directly and needs no development server. The default sweep covers wetland grass, the RAV4, Kaitaki, kānuka and the A320.

```sh
npm run evaluate:lod
npm run evaluate:lod -- --list
npm run evaluate:lod -- --webgl --dpr 1
npm run evaluate:lod -- --out .cache/lod/ferry --pair Low-Far --sizes 24,32,40,48,50,56 kaitaki
```

Open `.cache/lod/webgpu-2x/review.html` or the path printed by the command. Keep the adjacent `images` directory with it. Select a transition, size and view. Check **Actual CSS size** first, then enlarge the difference map. Orange marks missing coverage, blue added coverage, grey changes to shared surface colour and pink changed emission. For ships and aircraft the noon cells include a separate **Emission only** view with scene lights off. The JSON report includes per-case measurements and relative image paths. Use a separate `--out` directory for each run you want to keep.

The sweep takes the cut from the model browser at `--height 800` CSS pixels and a 35° vertical field of view. It tests half, three quarters, one, one and a quarter and one and a half times that size. For an overlap it includes both endpoints and the midpoint, forcing each representation to full coverage. The tree uses the desktop distance policy. Intentional culls are excluded. `--dpr 1` and `--dpr 2` change sampling density and atlas requests. `--sizes` replaces the grid in CSS pixels. `--list` prints model IDs and the internal names for `--pair`.

Each pair shares a fixed pose, camera, frozen shader time and directional lighting. There are four angles under noon, low and overcast skies. Aircraft use the first registration and retracted gear. The vehicle reflection texture retains the model browser's studio sky. The evaluator waits for requested paint and atlas frames, checks that daylight is repeatable and rejects missing, unstable or clipped captures. It recovers fractional coverage from the change between black and white backgrounds in a linear RGBA8 target with four MSAA samples.

| Measure      | Default review limit | Interpretation                                                                                                                                                                    |
| ------------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outline p95  | `--edge 0.75`        | Larger of the two directional 95th percentiles of nearest boundary distance in CSS pixels. Includes internal gaps.                                                                |
| Peak outline | `--peak 2`           | Worst distance in either direction, to catch a lost tip or isolated detail.                                                                                                       |
| Coverage     | `--coverage 0.15`    | One minus intersection over union, weighted by fractional coverage.                                                                                                               |
| Colour       | `--colour 0.08`      | Mean absolute sRGB channel difference on the shared area after removing the background.                                                                                           |
| Emission     | `--emission 0.30`    | Absolute linear light difference divided by the summed per-channel maximum. The report also gives the error in equivalent white CSS pixels. No signal on either side is unscored. |

These are provisional review limits. **Adjust review limits** recomputes the results for all assets from the captured measurements. The controls use percentages for coverage, colour and emission. The equivalent CLI flags use fractions. The JSON keeps the original run. A size passes when every measured angle and sky is within all limits. The recommendation stops at the first failure, even if a larger sample passes. “No passing range” means the smallest sample already needs inspection. The daylight result excludes emission. Flags leave the command successful and never rewrite a declaration. A failed capture stops the run.

Geometry counts bound vertex and index buffers. Texture estimates include shared maps, with compressed maps counted from the transcoded mip data. Warm CPU submission and GPU pass times are medians of five batches of twelve draws at the noon quarter view. GPU time requires timestamp support. Timings include the target clear and exclude readback. Use these measurements to compare the same size and device. Validate actual savings in a populated scene, and judge blended foliage, thin features, glow and motion on the flyover and phone before changing production cuts.

## Choosing a representation

| Baking family    | Data and execution                                                                                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plants           | Upper-hemisphere octahedral views, coverage-weighted albedo and normal data, coverage-aware mip cutoffs. Blend three adjacent views. Shade with current light. Choose a light-facing silhouette for shadows. Keep the 8 × 8 tree layout with 128 px frames and the smaller planting layout. |
| Ships            | Bracket heading and elevation and blend four views. Preserve depth for the waterline, normals, paint and emission. Choose 64 or 128 px frames independently of the geometry cut.                                                                                                            |
| Vehicles         | Keep wheel spin, paint, lights and tunnel state on the instance. Preserve current inequalities and capacity fallbacks, including the tiny shared car geometry. Compare a card against that inexpensive draw before baking one.                                                              |
| Poles and pylons | Keep span endpoints, thin members and obstruction lights as independent features. Test a simplified lattice or widened lines before committing to a card. Preserve power-grid and shadow exceptions.                                                                                        |

A new family should share a recipe only if its data can be decoded and lit with the same semantics. A rigid ship seen from above and a moving crown cast different silhouettes. A single texture layout for both would make the cheaper case carry the more expensive one's data.

## Overlapping tree levels

[compileTransitions](../../src/components/scene/assets/transitions.ts) describes a family of meshes sharing one material and a separately batched card. Each coarser mesh declares where it fades in, in metres. The card starts at a fraction of the runtime mesh limit. The [tree declaration](../../src/components/scene/trees/lod.ts) with the default first cutoff is equivalent to this.

```ts
const tree = compileTransitions(
  [
    { id: "close" },
    { id: "mid", fadeIn: [48, 60] },
    { id: "far", fadeIn: [108, 120] },
  ],
  { id: "card", startFraction: 0.84 }
);
```

[NearSpecies](../../src/components/scene/trees/nearSpecies.ts) uses the compiled ranges for gathering and rechecks squared distance before uploading each visible bucket. The one-metre guard at the mesh limit keeps geometry available through the end of the shader fade. [The materials](../../src/components/scene/trees/octMaterial.ts) sum smooth mesh ramps into a continuous detail value. Mesh `i` admits noise samples in `[detail - i, detail - i + 1)` above the card's share. The card takes every sample below that share. This also covers a card fade cutting across a mesh transition. The camera and moving near shadows share these masks. Cached world shadows retain one full silhouette.

All species use the same batches and bands. Packed records, prefix streaming, thinning, wind, quad cards and the KTX2 bake are unchanged. The [model browser](../../src/components/scene/trees/TreePreview.tsx) uses one 10 m kānuka with a 6.4 m crown, the same packed pose and mesh builders, and the live atlas reader. Its light and virtual camera are local to the preview. It keeps the mesh visible until the atlas is ready, including on failure. The scene retains its existing streaming policy.

- In `/models`, choose **Kānuka** and **Auto**. Sweep through 54, 114 and 184 m in both directions. The readout should show **Close + Medium**, **Medium + Low** and **Low + Card** respectively. The desktop card fade spans 168–200 m. A fully resident card uses 64 baked views with 128 px frames.
- Force individual levels with **Close**, **Medium**, **Low** and **Card**. Use **Compare** to keep an adjacent level beside the selection. Check that the trunk, crown, bearing and tint agree under rotation and low sun. Disable **Actual size** to inspect a forced level enlarged.
- Use `/models?treenear=100` for the mobile 84–100 m card fade, which skips Low. Try `?treenear=125` for a card fade crossing the second mesh blend. Both views honour `?treeclose=` in metres and cap `treenear` at `treefull`. The scene chooses desktop or mobile quality at runtime. The browser defaults to desktop distances.
- In the main scene inspect `trees-kanuka` at grazing sun, then approach and retreat through the stand while tiles stream in. Check coverage, silhouette and shadow stability independently of the model browser, which has no local shadow map.

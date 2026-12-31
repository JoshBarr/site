# Atmosphere, optics and output

[Design index](README.md) · [Frame graph](frame.md) · [Lighting](lighting.md)

## Read the current image from back to front

[graph.ts](../../src/components/scene/frame/graph.ts) assembles the following dependencies. The arrows describe data flow. Many expressions execute together in one shader.

| Stage                       | Reads and writes                                                                                                                                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Forward scene               | Linear HDR colour and depth. Opaque surfaces already receive analytic haze via the scene fog node. The sky supplies the background. Shadows and mirrors are inputs to materials.                                                         |
| Source light and distortion | Optional bloom extracts from scene colour. A heat displacement field and quake warp address the scene. Heat also shifts the cloud lookup.                                                                                                |
| Illuminated air             | Apply bank opacity, correct the combined air for shadows and add local and regional glow. Use the existing screen march on fallback.                                                                                                     |
| Clouds                      | Integrate towards the depth limit. Store scattered radiance and **transmission** together, with cloud distance and room in a second attachment. Resolve temporal history, then soften only the displayed result.                         |
| Cloud composition           | For behind colour `C`, cloud radiance `L` and transmission `T`, the result is `C × T + L`. A resting sky bypasses stale textures. A map can hide cloud shapes while retaining the weather's influence on ground light.                   |
| Focus                       | The lens reads the composed picture and opaque depth. It keeps the signed blur radius through the spiral blur and resolves foreground coverage before the final blend.                                                                   |
| Overlays                    | Depth-tested effects such as spray are composited after focus. Rain streaks use their own pass and sample scene depth. Both use premultiplied colour and **opacity**.                                                                    |
| Lens and output             | Wet glass can remain after rain stops. Drops sample Lens bokeh with streaks when present. With focus off they sample the scene and clouds directly. Apply TV effects, camera stop-down, the output transform and triangular dither once. |

The no-noise path is real. It draws the forward image, distortion, optional glow, focus, overlays and display while the weather loads. The ready path may still be clear, dry or both. Keep the fallback useful even when a fetch or worker fails.

## Light along a ray

For one interval of the viewing ray, store the light the interval adds towards the observer and the fraction of the background that makes it through. With optical depth `τ`, transmission is `exp(−τ)`. For a near interval A and a farther interval B use the following composition.

```text
through(A, behind) = A.L + A.T × behind
join(A, B)         = (A.L + A.T × B.L, A.T × B.T)
empty              = (0, 1)
opaque(surface)    = (surface, 0)
overlay(rgb, a)    = (premultipliedRGB, 1 − a)
```

The operation is associative in linear light. It is order dependent. A light that adds emission without absorbing has transmission 1. A clear cloud texel also has transmission 1. Treating the cloud texture as an ordinary alpha layer would erase the sky. Depth is an interval boundary and a reprojection aid. A single opacity-weighted average depth cannot place a second translucent surface correctly.

**Migration hazard.** The current surface colour already contains air from the eye to the surface. Applying a new eye-to-surface transport again would wash out the hills. Keep the existing relative correction until there is an explicit source of unattenuated radiance. Avoid dividing an almost opaque pixel by its tiny transmission to recover a surface.

## Weather over a fogged image

The [cloud march](../../src/components/scene/clouds/cloudNode.ts) used to fog all its light at the first hit. Even a faint wisp could move a bright deck kilometres towards the eye. A ray through cirrus alone missed that haze entirely. The default now accounts for the air up to **each contributing sample**. Use `?off=airtransport` to compare with the previous approximation.

Let `F` be the forward pixel as seen at the eye, including haze, shadow correction and city glow. At distance `s`, let `A(s)` be the light scattered by the air between the eye and the sample, `T(s)` its transmission and `S` the sample's own light. The weather alone transmits `W` up to this point. A step of opacity `a` covers `w = W × a` of the pixel.

```text
weather light += w × (A(s) + T(s) × S)
W             *= 1 − a
result         = weather light + W × F
```

The covered part replaces the fogged background with a fogged sample. The rest keeps its original air. This is exact for ordered thin sheets. A finite step represents its interval at the march's sample position. For a constant haze colour `H`, the [shader](../../src/components/scene/air/composition.ts) sums `w × (1 − T(s))` and multiplies by `H` once. Cloud ambient and direct sunlight both use `w × T(s)`. Reprojection still uses geometric coverage `w`. The distant horizon fade remains on the cloud bodies. Cirrus uses its own sheet distance and angular fade.

On WebGPU the [haze volume](../../src/components/scene/hazeVolume.ts) already stores cumulative shadow, sunlight and city light. The march reads it at the same subpixel and distance as each weather contribution. Those values already include extinction, so their weight is just `w`. The volume ends at 20 km and analytic haze continues beyond it. This adds a filtered volume lookup at a contributing sample. It reuses the existing passes, targets, history and resolution. No surface material needs another sampler.

WebGL and `?off=froxels` use the same analytic transmission. They retain the screen march for shadows on the forward image. The air restored in front of weather has the average under-cloud lighting. At night a single city-light estimate per interval ends at the mean sample distance weighted by the amount of haze restored. The mirror retains its low-deck proxy and the ocean retains its surface fog.

Rain shafts have their own transmission, determined by rainfall. Haze attenuates the light of each sample. From below the base the rain interval comes first, and from above the deck comes first. Close streaks retain premultiplied opacity. The wet lens and main image both observe clear-sky rest and the telescope's cloud fade.

Compare the same deck from within and above it, then check the sun through haze, rain over water and a clear control.

```sh
views=air-inside,air-above,sun-morning-hazy,harbour-noon-rain,moon-night-half,waterfront-noon-clear
node scripts/shots/shoot.mjs first-hit --base http://localhost:3000 --only "$views" --params off=airtransport
node scripts/shots/shoot.mjs layered --base http://localhost:3000 --only "$views"
node scripts/shots/compare.mjs first-hit layered
```

## Reference rays

The [CPU reference](../../src/components/scene/air/transport.ts) splits the ray at every entry and exit between the eye and the first opaque hit. Inside each interval it sums the extinction coefficients `k` and the RGB source rates `j` per metre of all participating media. For length `d`, transmission is `exp(−k × d)` and added light is `j × (1 − T) / k`. At zero extinction the light is `j × d`. This lets cloud attenuate light from air inside the deck and vice versa.

An entry behind the eye can put the camera inside a deck. The far boundary can be a surface or the near edge of the distant atmosphere, with the sky beyond it already integrated. A forward pixel marked `fogged` goes straight through unchanged. [Tests](../../test/scene/air.test.ts) cover these cases, split invariance, a point emitter, a cloud cut off by a ridge and mixed air and cloud between two stretches of air.

## Inspect the forward fog and weather

Open the following Wellington view, wait for the opening reveal and change `air` on reload. Append `&webgl` for the fallback. Reduce `vis` to 9000 for thicker haze.

```text
/scene?shot=overview&t=2026-11-10T00:00:00Z&freeze&cloud=0&rain=0&vis=15000&wind=0,340&air=depth
```

The [diagnostic](../../src/components/scene/air/diagnostic.ts) places an opaque grey card at a view depth of 4 km, covering the middle half of each screen axis. Each linear RGB channel starts at 0.18. The card receives the actual scene fog, casts no shadow and stays out of the mirror. The graph reuses forward colour and depth and omits the subsequent shadow correction, cloud composition, optics and display transform. A channel value of 1 maps to 255. Higher values clip.

| Query              | Reading                                                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `air=depth`        | Green marks samples within 12 m of the card depth, allowing for precision at small near planes. Red shows rejected samples, typically nearer terrain or water.                          |
| `air=transmission` | Grey gives the fraction of surface light reaching the eye. Clearer or shorter paths are brighter. Sky is masked black.                                                                  |
| `air=light`        | RGB gives the light added by the haze along the same ray. Sky is masked black.                                                                                                          |
| `air=error`        | On accepted card pixels, absolute linear RGB difference between the forward image and `0.18 × T + L`, multiplied by 32. The remaining image is shown at quarter brightness for context. |
| `air=overlap`      | Daylight error at the same scale. Two synthetic sheets sit at 20% and 80% of the distance to the card. The near opacity increases across the image.                                     |

The comparison integrates the exponential density at 32 midpoints independently of the material's closed form. It uses the same directional sky and night sources, sampled per pixel. The CPU tests check the same sampling rule against the analytic profile. Inspect the interior of the green area. At silhouettes, MSAA can combine foreground and card colour while depth selects a single surface. Objects within the depth tolerance and transparent layers can also show up in the error view. Avoid the map edge and the clearing around a followed vehicle, where the scene deliberately changes the fog.

For `overlap`, one side runs the production weather weights over the actual fogged card. The other starts at bare grey and integrates three separate stretches of air with the sheets between them, working back towards the eye. Use the daylight view above. This isolates how light and transmission combine. It excludes stochastic cloud density, the shadow volume, night glow variation and temporal filtering.

```sh
npm test -- test/scene/air.test.ts test/scene/frame.test.tsx
PORT=3000 node scripts/shots/diagnostics.mjs --air
PORT=3000 node scripts/shots/diagnostics.mjs --air --webgl
```

Removing `air` restores the usual scene. Before replacing the forward fog boundary, check the horizon and views above and inside decks, clipping, reflected views, water and transparency on both backends. A previous attempt to sample the haze volume in every material consumed three texture slots and failed to justify the cost.

A world-space plume crossing cloud needs a depth interval. A near sprinkle may use the existing depth-tested overlay. Water attached to the lens belongs at the lens. Add a new image attachment only for a demonstrated visibility error.

## Fog banks and nearby lights

[The WebGPU volume](../../src/components/scene/hazeVolume.ts) stores cumulative shadowed and sunlit scattering in R and G, city and local scattering together in B, and **additional bank opacity** in A. The forward image already includes exponential haze. Blend it towards the base air colour by A, then apply the lighting correction once. Cloud and rain samples multiply their analytic transmission by 1 − A at their own depth. This keeps the volume out of the forward materials and their reflections.

[The banks](../../src/components/scene/air/fogBanks.ts) are an artistic estimate. Humidity over 90% and visibility below 9 km allow them in light wind without significant rain. The harbour and Hutt masks are fixed in world space. A low core carries most of the density. Wind stretches gaps and filaments along its direction and carries the upper filaments faster. Shorter wavelengths fade as the integration step grows. Each interval samples two subintervals and averages coverage across the layer boundaries. The averaging width grows with the height of the froxel to keep a distant shallow bank from stepping between rows. Opaque depth cuts the layer at a hillside. Force a view with `?fog=sea`, `?fog=valley`, `?fog=both` or `?fog=off`. The WebGL fallback retains the analytic atmosphere and surface spill.

[Nearby lights](../../src/components/scene/air/localLights.ts) use one renderer-owned 352 KiB texture (96 KiB for lights and 256 KiB for occlusion). Each 5 m cell keeps four source indices ranked by power and distance. Each source occupies two texels. The surface shader evaluates each light at the receiver's world position with its normal and albedo. Wet roads also reflect along the view direction. A crowded cell can drop a dim lamp.

[Occlusion](../../src/components/scene/air/lightOcclusion.ts) stores 128 horizontal distances per light. Nearby building walls and open road tunnel linings come from cached upright triangles. Moving and parked vehicle boxes also block headlight beams and rear lights. The CPU tests the height range of each wall, accounting for road grade. Stationary lights reuse their rows until the source or set of tiles changes. Each float packs three overlapping eight-bit distances, so one extra texel load supplies two neighbouring comparisons in both forward and volume shading. This approximation can miss narrow objects or block too much light over a low wall. It omits terrain, trees, roofs and unloaded tiles.

Moving traffic contributes paired beams and rear light scaled by braking. Streetlamps use their model positions. [Window centres](../../src/components/scene/buildings/windowSpill.ts) come from the nearby tile triangles and the façade shader's bay and occupancy rules. The approximation omits special landmark and event occupancy overrides. Windows fade out by 68 m, poles and traffic by 130 m. The sprites continue into the distance. Local scatter uses the existing city tint, while surface lighting keeps the individual colours.

Desktop uses 192 × 120 × 64 cells (11.25 MiB). Mobile and `?off=fineair` use 160 × 90 × 64 (7.03 MiB). With nearby sources, cubic depth spacing puts twelve complete intervals inside 150 m. Elsewhere the original quadratic spacing retains distant detail. Moving lights request a fill every frame and one more when they leave. The still-view scheduler can reuse static lighting.

Desktop [volume history](../../src/components/scene/air/volumeHistory.ts) alternates between two volumes (22.5 MiB total). Reproject each interval endpoint into the previous fill, reducing the history weight on translation and rejecting changes in glow separately from fog and shadow. This smooths motion but can soften fine edges. A new graph, cut, seek, grid change, large displacement or change of depth spacing starts fresh. Mobile uses a single volume. Use `?off=airhistory,fogdetail,lightshadows` to compare with the first implementation or disable each independently.

Compare `?off=locallights` with individual switches `spill`, `localscatter`, `beams`, `pools`, `windowspill`, `nearair` and `fogbanks`. Use the same camera, time, wind and weather. Traffic keeps moving with the scene clock frozen.

```sh
views=hutt-fog,harbour-fog,traffic-lights-night,traffic-mist-night,traffic-wet-night,street-petone-night
node scripts/shots/shoot.mjs air-control --only "$views" --params 'off=lightshadows,fogdetail,airhistory'
node scripts/shots/shoot.mjs air-local --only "$views"
node scripts/shots/compare.mjs air-control air-local
```

### Timing the volume

The Petone street view at 23:30 local time with forced valley fog had 105 nearby sources, including traffic. Before adding occlusion, fog detail and history, Chrome WebGPU estimated **0.374 ± 0.025 ms** per fill at 192 × 120 × 64 and **0.163 ± 0.013 ms** at 160 × 90 × 64. The slowest spells held 60.0 and 59.9 FPS respectively. Both estimates fall below the 1 ms target for the volume. A physical phone still needs a separate measurement.

On 20 December 2026 the same view with the updated desktop volume measured **0.919 ± 0.040 ms per fill** across four cycles at 60 FPS. The control with all three features disabled measured 0.327 ± 0.010 ms. Separately, timing shadow calculation and packing over 180 frames gave means of about 0.03 ms on the CPU in Petone and 0.13 ms at the tunnel with traffic. This excludes collecting vehicles and building wall indices on tile arrival.

A frozen harbour pan shifted the projection by one eighth of a grid row per fill. At slice 45, matching the same rays through partially opaque fog, the RMS change in opacity between frames fell from 0.0136 with history invalidated to 0.0110 with history enabled. The mean absolute departure from the first frame increased from 0.015 to 0.023. This measures the smoothing tradeoff on one path.

The [pass script](../../scripts/perf/pass.mjs) forces a fresh fill each frame, verifies readiness and lists the grid and sources. It alternates one and six fills in the same frame graph. The cost comes from macOS device utilisation divided across the extra fills. It excludes the CPU grid build, forward material shading and final composition. The reported uncertainty reflects variation within a run. The device shares work with other apps and independent runs can vary more.

```sh
PORT=3000 PART=volume CYCLES=4 PHASE=2200 TIMES=5 \
VIEW='cam=1758063.97,5434352.42,9,1758137.67,5434321.31,2&t=2026-11-10T10:30:00Z&cloud=0&rain=0&vis=30000&wind=8,340&freeze&fog=valley' \
node scripts/perf/pass.mjs 'full=' 'control=off=lightshadows,fogdetail,airhistory'
```

## Night bloom

Bloom is off by default. Use `?bloom` to restore it at night. [City glow](../../src/components/scene/glow.ts) keeps the original half-size extraction from the linear HDR scene. Only the energy above unit luminance contributes. Combining each Gaussian filter with a 2:1 reduction makes the three bands at quarter, eighth and sixteenth resolution. Each pass pairs adjacent texels in both axes using bilinear sampling. Combine the bands at quarter resolution for a single lookup by both the lens and the final shader.

This takes five passes instead of eight. At 2110 × 1059, the active RGBA16F bloom targets total 6.71 MiB, down from 15.43 MiB, before allocation padding. The control is Three's separable filter with the original three bands (`?bloom&off=glowpyramid`). Use `?bloom&off=bloomlevels` for the full five-band version or `?off=bloom` for no glow.

The coarser filters approximate the original halo. Compare an isolated lamp on and between grid positions, including peak brightness, total light and spread. [The GPU check](../../scripts/shots/glow.mjs) also checks uniform light, the threshold and zero strength on the same graph.

## Signed depth of field

[Autofocus and aperture](../../src/components/scene/lens.ts) keep the miniature look. For focus distance `s` and view depth `d`, the circle of confusion scales with `1 − s/d`. Negative values are in front of focus. The sign survives clamping and smoothing. The maximum radius is 0.8% of the drawing buffer height. At half the maximum radius the sharp picture has faded out completely.

The [lens passes](../../src/components/scene/lensPasses.ts) use three half-size RGBA16F targets with one colour attachment each. Both weather paths share this sequence.

1. **Lens input** stores composed colour and the signed radius of the closest of four depth samples. Taking the closest keeps fine foreground features when a texel covers two depths.
2. **Lens blur** samples a spiral of 5 to 64 taps. A tap loses weight as its radius differs from the centre's signed radius. Normalise by accepted weight and keep the centre radius. Both signed textures use nearest filtering so that a positive and a negative radius cannot cancel between texels.
3. **Lens bokeh** applies the same depth rule to highlights. An in-focus destination can still be covered by a nearby object. Search along four axes up to the maximum radius, capped at eight steps per axis. Where the foreground radius changes appreciably, a second adaptive spiral estimates coverage. A foreground sample contributes only if its own disc reaches the destination. Visible neighbours supply an estimate of the background revealed at the edge. Alpha now holds the minimum blend needed for that edge.

When the entire local disc fits inside the centre texel, nearest filtering would return the same sample for every blur and highlight tap. Reuse the centre for both. The foreground search still runs because a neighbouring disc may reach across this pixel.

The existing output shader reads local focus at full resolution, so a focused mast keeps its outline against the far sky. The added depth reads, neighbourhood search and occasional second spiral cost shader work. There is no new texture or pass. Opaque depth and a single composed image cannot recover fully hidden detail. A subpixel object can already share its input colour with the background, and the bounded search can miss isolated or diagonal features.

Use `?off=signeddof` for the previous lens, `?off=doftaps` for the full spiral or `?off=dof` for a sharp reference. Compare the waterfront at night, the Porirua railway wires and the wetland beds at f/4 and f/1. The [lens probe](../../scripts/shots/lens.mjs) compares edge profiles in linear colour with the area of a circular aperture. At 1,000 pixels high and f/1 the worst absolute errors in this synthetic row were as follows.

| Feature                                            | Previous lens (levels out of 255) | Signed lens |
| -------------------------------------------------- | --------------------------------: | ----------: |
| Near edge over a focused surface                   |                               214 |           5 |
| Focused two-pixel post against a bright background |                               214 |           0 |
| Defocused two-pixel wire                           |                                40 |           4 |
| Constant colour across a depth change              |                                 0 |           0 |

## Camera motion blur

During a fast pan or orbit, [camera motion blur](../../src/components/scene/frame/motionBlur.ts) projects each visible surface into the previous camera view using the depth already read for focus. The orbit pivot stays sharp while nearer and farther surfaces can streak in opposite directions. The blur fades in between 0.16 and 0.48 frame heights per second. Its exposure is 1/32 s, capped at 33 drawing-buffer pixels.

A pass at the lens's own size gathers up to eight samples on either side from its bokeh texture. The final shader reads the result once and mixes it with the sharp centre by each pixel's own depth and speed. The samples stay about two pixels apart, with fewer of them for a short streak, which keeps small lights from breaking into dots. The pass is skipped at rest, after a first draw that builds its pipeline. At 2880 × 1408 on an M1 the blur costs 0.3 to 0.5 ms of a turning view, against 1.3 to 1.4 ms when the final shader gathered the samples itself. There is no colour history. A fast edge can pick up colour from a different depth. Vehicles have no independent motion vectors.

This runs on WebGPU with the lens enabled. Cuts, seeks, resizes, long pauses, the map, reduced motion and the governor dropping extras all skip the filter. Use `?off=motionblur` for comparison. To measure the filter during an orbit, run `PORT=3000 ORBIT=60 SWING=30 PHASE=2000 ONLY='motion blur|nothing' node scripts/perf/cost.mjs` with the dev server running.

## Camera and history rules

The cloud march can update one position of a 2 × 2 pattern per frame. Reproject with cloud distance, reject incompatible history, and keep the feedback texture free of display blur, changing exposure, grain and TV effects. On a camera cut or seek the first visible frame needs valid coverage everywhere. A fresh low-resolution frame is a reasonable fallback. A wet lens keeps physical water state through ordinary camera movement. Reset it for the map as today.

Keep forward MSAA and the current resolution governor as the control. A previous temporal upscaling trial softened small windows without a clear overall win. Revisit it only if a new source of reliable motion and disocclusion information changes the comparison. Never count a change in sharpness or reduced cover as a free optimisation.

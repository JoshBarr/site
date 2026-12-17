# Atmosphere, optics and output

[Design index](README.md) · [Frame graph](frame.md) · [Lighting](lighting.md)

## Read the current image from back to front

[graph.ts](../../src/components/scene/frame/graph.ts) assembles the following dependencies. The arrows describe data flow. Many expressions execute together in one shader.

| Stage                       | Reads and writes                                                                                                                                                                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Forward scene               | Linear HDR colour and depth. Opaque surfaces already receive analytic haze via the scene fog node. The sky supplies the background. Shadows and mirrors are inputs to materials.                                        |
| Source light and distortion | Night glow extracts from scene colour. A heat displacement field and quake warp address the scene. Heat also shifts the cloud lookup.                                                                                   |
| Illuminated air             | Correct the haze that is already in the colour for the light lost in shadow. Add the volume's city glow when available. Use the existing screen march on fallback.                                                      |
| Clouds                      | Integrate towards the depth limit. Store scattered radiance and **transmission** together, with cloud distance and room in a second attachment. Resolve temporal history, then soften only the displayed result.        |
| Cloud composition           | For behind colour `C`, cloud radiance `L` and transmission `T`, the result is `C × T + L`. A resting sky bypasses stale textures. A map can hide cloud shapes while retaining the weather's influence on ground light.  |
| Focus                       | The lens reads the composed picture and opaque depth. It keeps the signed blur radius through the spiral blur and resolves foreground coverage before the final blend.                                                  |
| Overlays                    | Depth-tested effects such as spray are composited after focus. Rain streaks use their own pass and sample scene depth. Both use premultiplied colour and **opacity**.                                                   |
| Lens and output             | Wet glass can remain after rain stops. Refracted taps deliberately use a cheaper scene-plus-cloud image with streaks when present. Apply TV effects, camera stop-down, the output transform and triangular dither once. |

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

## Night bloom

[City glow](../../src/components/scene/glow.ts) keeps the original half-size extraction from the linear HDR scene. Only the energy above unit luminance contributes. Combining each Gaussian filter with a 2:1 reduction makes the three bands at quarter, eighth and sixteenth resolution. Each pass pairs adjacent texels in both axes using bilinear sampling. Combine the bands at quarter resolution for a single lookup by both the lens and the final shader.

This takes five passes instead of eight. At 2110 × 1059, the active RGBA16F bloom targets total 6.71 MiB, down from 15.43 MiB, before allocation padding. The control is Three's separable filter with the original three bands (`?off=glowpyramid`). Use `?off=bloomlevels` for the full five-band version or `?off=bloom` for no glow.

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

## Camera and history rules

The cloud march can update one position of a 2 × 2 pattern per frame. Reproject with cloud distance, reject incompatible history, and keep the feedback texture free of display blur, changing exposure, grain and TV effects. On a camera cut or seek the first visible frame needs valid coverage everywhere. A fresh low-resolution frame is a reasonable fallback. A wet lens keeps physical water state through ordinary camera movement. Reset it for the map as today.

Keep forward MSAA and the current resolution governor as the control. A previous temporal upscaling trial softened small windows without a clear overall win. Revisit it only if a new source of reliable motion and disocclusion information changes the comparison. Never count a change in sharpness or reduced cover as a free optimisation.

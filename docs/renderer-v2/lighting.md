# Light at one moment in Wellington

[Design index](README.md) · [Atmosphere and camera](composition.md)

## Three quantities to keep separate

1. The [atmosphere](../../src/components/scene/sky/atmosphere.ts) gives a directional sky and a direct beam in shares of sunlight above the atmosphere. It has no knowledge of the viewer.
2. [Calibrated daylight](../../src/components/scene/lighting/daylight.ts) preserves the scale on which the city, materials, water, clouds and night lights were authored. This includes a common response to diminishing light. Every view sees that same scale.
3. The camera adapts to the brightness ahead. [meterSky](../../src/components/scene/sky/skyModel.ts) updates a separate multiplier for presentation. A camera turning into glare cannot change an object's lighting, a reflection texture, or the contents of a cloud history.

The first implementation separates these calculations while preserving the picture. The working units are relative. A physical description in lux would also require recalibration of every emitter, reflection, bloom threshold and output curve.

## Where to change things

| Work                                                                      | Owner                                                                                    | Frequency                                                  |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Solar and lunar positions, air, deck transfer, twilight and active source | [lightingAt](../../src/components/scene/lighting/snapshot.ts)                            | On clock, seek or conditions change in the scene           |
| Current Three lights and TSL inputs, half-float sky table and vehicle sky | [applyLighting](../../src/components/scene/lighting/apply.ts)                            | When a new snapshot commits                                |
| Aim, bounds and invalidation of the directional shadows                   | [Sun](../../src/components/scene/WellingtonScene.tsx) and the shadow caches              | On light and caster changes, refreshed by their schedulers |
| Local beam visibility                                                     | [environment](../../src/components/scene/environment.ts), cloud and geometry shadow maps | Spatial lookup in the material                             |
| View metering and display                                                 | [frame runner](../../src/components/scene/frame/runFrame.ts) and the final shader        | Per view, per frame                                        |

The snapshot is a value. Evaluating it leaves the live light, reflected sky and camera adaptation alone. A layout effect calls `applyLighting(renderer, snapshot)`. The [mutable inputs](../../src/components/scene/lighting/bindings.ts), Three lights, directional shadows, reflected vehicle sky, scattering table and meter belong to that renderer. The cloud preview publishes its own solar direction and calls `skyForRenderer(renderer).showSky(...)`.

The main camera meters once per frame. Nested reflections see the same illumination without advancing the meter. [Shared shader expressions](frame.md#ownership-and-lifetime) select the renderer’s inputs at build time. A second canvas can adapt to a different sky without overwriting the first canvas’s table or exposure.

## Accounting for daylight

Use the sun's altitude in degrees at the API boundary. For altitude `a` converted to radians, let `S` be clear direct irradiance perpendicular to the ray and `D` the clear diffuse irradiance on level ground. The direct contribution to level ground is `B = S × max(sin(a), 0)`. Begin with open fraction `g = 1`. Visit cloud decks highest first. For cover `c` and diffuse transmission `p` use the previous value of `g` in both equations.

```text
D' = (1 − c) × D + c × p × (D + g × B)
g' = (1 − c) × g
E  = g_final × B + D_final
```

This is the mean illumination used for calibration. Under a particular gap a surface can still see the full direct beam. Multiplying the directional light by the mean gap fraction and then looking up the local shadow would count cloud cover twice.

The reference sky uses 60° sun, haze density `3.912 / 30000` and 900 m haze height. Keep this historical calibration distinct from the runtime visibility conversion `log(20) / max(visibility, 200)`. With reference direct strength `S₀` and level illumination `E₀`, use

```text
gain  = min((E₀ / max(E, 1e−9))^0.8, 400)
scale = (3 / S₀) × gain
```

The reference sky's direct light is 3 and its level direct contribution is approximately 2.598. The legacy field `Sky.beam` is a **fraction**. `Sky.level` is scaled direct light on level ground **before** local shadows. `Sky.under` is scaled **diffuse** light below the decks. Preserve these distinctions in call sites. The shader's normalized `sunIntensity` is directional intensity divided by 3.

The active source switches to the moon below 0°. The scattering table stays oriented to the sun. The city lights transition smoothly from +4° to −6°, with preloading one degree before the start. Artificial light and lunar light have their own calibrated night response. Preserve the hemisphere's 0.35 ground bounce.

## Material agreement

The sea, lakes and pool now use one `levelLambert` expression for a level, white, diffuse surface. In the same scene units it evaluates

```text
(directionalIntensity × max(towardsLight.y, 0) × sunlit + skylight) / π
```

`sunlit` already includes local cloud and geometric visibility. Reflection, specular, foam, absorption and depth still belong to the individual water surfaces. Keep visibility for the reflected sky separate from visibility of the direct highlight. Albedo, normals and coverage stored in an impostor should be lit with the same incident illumination as its corresponding geometry.

## Road surfaces

[Highways](../../src/components/scene/traffic/markings.ts) and [streets](../../src/components/scene/traffic/pilotMesh.ts) share one seal, [`wornSeal`](../../src/components/scene/traffic/seal.ts). It darkens the wheel tracks and the edges near the kerb, varies the tone in patches and wears the paint. `?off=worn` restores the flat grey.

The chips stand up from the seal and catch the light, drawn some seven times their real size to be visible from the camera. They show most in low sun close to the road and hardly at midday. Lamps are cut off by the road's plain normal, since head lamps skim it and the lean of a chip would switch them on and off. `?off=bumps` lies the chips flat and `?bumps=2` doubles them.

All of the seal's noise comes from [one small repeating tile](../../src/components/scene/traffic/sealNoise.ts), read at a different scale for each use. The tones, patches and speckle take one read each. The bumps take two, one for the chips and one, turned and larger, for a swell under them. The tile's mips fade each out with distance. With the road filling half the screen, the same noise worked out at each pixel cost 0.6–1.1 ms for the bumps and 0.6 ms for the wear. The five reads together cost at most about 0.15 ms.

Work out a road's finish outside any branch. A node first used inside `select()` or `If` is built again for each use outside it, which had the wear computed three times a pixel. Check with `scripts/perf/shaders.mjs`.

Roads get wet from [`rainRate`](../../src/components/scene/clouds/rainField.ts), the measured rain at that spot, so a shower wets only the suburbs below it. A wet road is darker and smoother, and its normal is pulled level by the film of water. Roads dry as soon as the rain stops. `?off=wetroads` keeps them dry.

- **Sky.** A material reflects the sky probe only if its `contextNode` sets `mirrorsSky`. The probe holds nine coefficients, so buildings and trees do not appear in the reflection.
- **Lamps.** Street lamps and windows add a glint through `spill(albedo, wet)`. Head and tail lamps are drawn as [streaks](../../src/components/scene/traffic/streaks.ts), additive quads laid on the road towards the eye. They are hidden in dry weather and for vehicles in tunnels. `?off=streaks` removes them.

When screen-space ambient occlusion is off, the [terrain](../../src/components/scene/terrain/Terrain.tsx) darkens the ground at the foot of each wall instead (`?off=contact`). The two fade against each other.

## Directional diffuse light

Wellington and [the model browser](../../src/components/scene/lighting/PreviewLights.tsx) default to a Three `LightProbe`. The scene updates its nine coefficients when the lighting snapshot commits. They already include the calibrated intensity. The probe stays mounted through clock changes and is shared with the water and pool reflection layers. The sun or moon still supplies a separate direct beam. In the scene the cloud shadow map occludes it locally. The preview blocks it under a closed deck.

Meshes and relightable cards evaluate the probe at their respective world normals. Buildings keep their existing ambient occlusion. The flat water calculation uses the matching upward value. For comparison, reload the same scene with `?off=directionalsky` or select **Hemisphere** in `/models`. The browser also retains **Studio**.

[The reference integral](../../src/components/scene/lighting/diffuse.ts) mirrors the scattering table about the solar bearing, counting the two shared edge columns once. It integrates in bearing and sine of elevation, using the table's nonuniform elevations. The direct disk stays out. The clear fraction is normalised to the existing level diffuse scale. Cloud and night fill are uniform. Ground bounce stays at 0.35 of the upward value.

Project the radiance in world space and apply Three's clamped-cosine factors once. The linear vertical term pins the roof-to-underside difference. A vertical second-order correction fixes the common pole error while retaining the spherical mean. The first-order comparison limits horizontal contrast to keep its darkest direction nonnegative.

The scene's [SkyProbe](../../src/components/scene/lighting/skyProbe.ts) packs the three identical colour channels into a scalar polynomial when the sky changes. Without a directional dome, as at night or under complete cloud, the shader needs only the constant and vertical terms. The preview uses Three's standard RGB probe. Compare both against the same nine coefficients when changing the fit.

[The reference tests](../../test/scene/diffuse.test.tsx) sample 1,024 normals over the entire sphere. RMS error is relative to upward diffuse irradiance. The comparison measures the angular fit to this sky model and excludes the direct beam, albedo and display transform.

| Preview preset    | Hemisphere | First order | Nine coefficients |
| ----------------- | ---------: | ----------: | ----------------: |
| Noon              |     10.13% |       5.47% |             0.97% |
| Low sun, about 8° |     51.43% |      37.32% |             3.31% |
| Overcast          |         0% |          0% |                0% |

To review, choose **Wetland grass**, **Mesh**, **Compare** and **Façade** in `/models`. Select **Low sun**, rotate the sun to 120° and switch between **Hemisphere** and **Directional**. Observe the perpendicular walls and roof on both sides. Repeat with **Overcast**. For the plant check **Actual size** near the mesh threshold as well. The test of a single tilted baked normal isolates the probe from the separate effects of filtering, coverage and two-sided blade shading.

Keep the existing sky texture for the background, reflections and the bright forward lobe in haze. A low-order fit describes diffuse incidence only. A previous terrain-only visibility bake cost substantial data for little visible benefit. Test directionality on representative buildings and crowns before adding any new world textures.

## Distant terrain

[The South Island ranges](../../src/components/scene/farland/FarLand.tsx) shade their own vertices so they can fade into the sky beyond the tiled terrain. [`skylightAt(normal)`](../../src/components/scene/environment.ts) evaluates the same packed probe as nearby meshes. A level patch still receives `skylight`. The comparison switch `?off=directionalsky` restores the old flat fill here and the hemisphere on nearby meshes.

Both direct and diffuse light use the surveyed slope in world axes. Height exaggeration and the camera-dependent curvature of the horizon leave that normal unchanged. The distant ranges lie beyond the local shadow maps, so the direct term uses mean cloud transmission. Only the diffuse term receives the existing night attenuation. Each mesh keeps its own seasonal snowline.

The [slope test](../../test/scene/farland.test.ts) compares both calculations with the same reference integral as above. Each of the 5,386 above-sea vertices counts once. RMS error is relative to level diffuse irradiance, before direct light, snow reflectance, haze and display.

| Preview preset | Flat fill | Directional |
| -------------- | --------: | ----------: |
| Noon           |     3.05% |       0.33% |
| Low sun        |    11.36% |       2.43% |
| Overcast       |     0.62% |          0% |

The visible effect is small through the air over Cook Strait. Across the four magnified WebGPU reference views the largest change was two channel levels out of 255. The mesh, haze model and number of passes are unchanged.

# The frame graph

[Design index](README.md) · [Light](lighting.md) · [Composition](composition.md)

## Decision

Use a small, static outer schedule around the existing Three node graph. The order of side effects must be explicit. Within an image expression let Three choose the shader boundaries already expressed by `pass`, `rtt`, history nodes and compute. A second general-purpose GPU graph compiler would duplicate those decisions and obscure nested work such as the sea mirror.

React owns the lifetime of one renderer component per canvas. The cloud feature owns atmospheric **inputs** such as observations, noise readiness, deck shapes and drift. Rendering continues when the map hides the clouds, when noise hasn't loaded and when cloud drawing is disabled. The cloud preview uses the same owner as Wellington.

[SceneFrame](../../src/components/scene/frame/FrameRenderer.tsx) connects [useCloudWeather](../../src/components/scene/clouds/useCloudWeather.ts) to the renderer. Texture updates and radar timer replacement happen after React commits. [createFrameGraph](../../src/components/scene/frame/graph.ts) owns structural choices and targets. [createFrameRunner](../../src/components/scene/frame/runFrame.ts) closes over one graph and its temporal bookkeeping. The governor survives graph replacement.

## Order to preserve

| When                   | Work                                                                                                           | Output and dependencies                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before simulation      | Pulse `stagger`, install arrivals, run controls and movement                                                   | One admitted occasional refresh, bounded uploads, stable object poses                                                                                      |
| After movement         | Resolve follow, camera, selection and telescope                                                                | Final eye and projection for this render. Keep the existing R3F callbacks during extraction.                                                               |
| At 0.75 and 0.8        | The ocean publishes its reflected view and buildings select tiles for each pass                                | Distinct camera, shadow and mirror draws share one building cache. The virtual shadow experiment keeps its earlier selection.                              |
| At priority 1, prepare | Advance weather unless frozen, update lens water, cloud shadow and sunlight caches, TV state and view metering | Weather and camera uniforms. Update clear-sky history state even when the march rests.                                                                     |
| At priority 1, size    | Ask the governor once, set scene resolution, update camera matrices and the view-dependent haze volume         | The volume uses the previous depth as an approximate ground limit. Its lookup uses current depth later.                                                    |
| At priority 1, render  | Restore the canvas target when compilation left the renderer elsewhere. Submit one Three pipeline.             | Forward scene including shadows, reflections, sea and depth. Three evaluates the selected composition. Time just this submission for the existing toolbar. |
| At priority 1, retain  | Retain depth with the camera that produced it, then update AO if applicable                                    | Resources for subsequent frames. A precompile must never replace real depth with empty contents.                                                           |
| At priority 2          | Draw the opening reveal when present                                                                           | Reads current scene depth and temporarily takes the visible output.                                                                                        |

These are logical phases. The main pass owns the current depth attachment while it draws. In particular, trying to read that attachment for the sea mid-pass introduced a costly split on the target hardware. The WebGL fallback can still use its existing copy.

## Ownership and lifetime

| Resource                                     | Writer                   | Readers                                                     | Validity and release                                                                                                                                                        |
| -------------------------------------------- | ------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Weather maps and noise                       | Atmosphere inputs        | Cloud march, shadow, rain and reflection materials          | Shared, survive a change of rain or night mode. Stop observation timers on unmount.                                                                                         |
| Scene colour and depth                       | Main scene pass          | Composition, transparency, reveal, queries, depth retention | Owned by the graph instance. Publish the depth binding used to construct overlays before they are needed. Publish interactive depth only while mounted.                     |
| Last depth                                   | Depth retention          | Water, AO, optional virtual shadows                         | Keep producer matrix, clip planes and dimensions with the texture. Borrowers express demand. Skip updates without a real render.                                            |
| Atmosphere history                           | Cloud resolve            | Following resolve, blur, wet lens                           | Separate previous and current images. Reset across resize and leaving rest. Do not blur the feedback image.                                                                 |
| Sun-depth and haze volumes                   | Compute on WebGPU        | Cloud march, haze correction and air glow                   | Bind the actual backend's capabilities. Use the existing march on fallback. Invalidate stale fills and dispose together with their owner.                                   |
| Shadow maps and mirror                       | Shadow and ocean systems | Forward materials                                           | Persistent across frames. The frame schedules refreshes and borrows results. It must never dispose shared scene materials.                                                  |
| Lens, bloom, rain, overlays and presentation | Graph instance           | Final output                                                | Each owned target has exactly one disposal path, including branches where noise is pending or rain is absent. Dispose auxiliary geometry, material and history objects too. |

The resource model needs just three lifetimes initially. **Borrowed** resources belong to the scene. **Graph resources** live until a structural choice changes. **History** is valid over a sequence of related views, even when its allocation survives a reset. Never infer ownership from reachability in a node graph.

## Rebuild or update?

Bind a new graph for a different camera, renderer, scene, structural quality setting, noise readiness, night bloom enabled, overlay configuration or rain pass presence. A change in cloud drift, rain rate within a shower, night strength within twilight, wind or eye pose is a uniform or simulation update. A clear sky may rest the existing graph. A dry frame may still show drops on the glass. Retain the governor across changes in topology.

When the graph changes, retire its targets once and leave the next graph's bindings intact. Verify repeated setup and cleanup, including the development lifecycle, with the actual Three version. Avoid GPU work or asynchronous requests from an abandoned React render. Future passes should receive a stable owner and register disposal at creation. Only pool transient resources once their last use and attachment compatibility are known.

## Temporal correctness

Treat every cached output as a value paired with its producer. The minimum metadata for a view-dependent history is the producer's transform, projection, dimensions and whether a complete draw happened. Add a weather, light or geometry revision only where a change makes the result invalid.

[View history](../../src/components/scene/frame/viewHistory.ts) records the accepted cut revision for one camera, the current clock setting, projection, backing dimensions and scene scale. Call `markCameraCut(camera)` when a discontinuous move actually lands. A follow target may arrive several frames after selection. Continuous orbit, flights and regular clock ticks need no signal. A new clock setting counts as a seek even when the timestamp repeats.

The main frame and the mirror each observe the same events and acknowledge their own draws. A skipped consumer still sees the event later. A precompile can suppress a draw, so the main frame keeps the last accepted producer and the cloud resolve skips its feedback swap. Cloud targets belong to the graph. The view record can survive rain and twilight graph changes. Retained depth is still a single shared allocation with a camera and renderer identity check. Multiple independently retained canvases would require separate allocations.

| Change                                                                                             | What happens                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orbit, smooth zoom or automatic near-plane change                                                  | Reproject clouds using the previous camera. A changed projection also disables the haze ground shortcut until the next matching depth.                                                                           |
| Cut or seek                                                                                        | Start cloud sampling at the first subpixel before marching. Reject old depth and refill haze. Refresh cloud shadows and request the mirror immediately when drawn. A seek also invalidates the sun-depth volume. |
| Backing resize, shifted or reshaped frustum, or a perspective zoom jump of 2× or more in one frame | Invalidate both cloud and depth history. A changed non-perspective projection also resets.                                                                                                                       |
| Dynamic scene scale alone                                                                          | Reject old depth and its dependants. Keep the canvas-relative cloud grid and CSS-pixel geometry choices.                                                                                                         |
| Clear deck                                                                                         | After settling, rest the march and resolve, invalidate sun depth and bypass cloud reads. Wake with a fresh resolve.                                                                                              |

[The frame runner](../../src/components/scene/frame/runFrame.ts) tests validity before the new frame reads old depth. While invalid the sea bypasses thickness reconstruction, buildings bypass AO, virtual shadows skip depth-based requests and haze fills without the old ground limit. A complete depth copy makes the next sample eligible again. The retained texture can stay allocated through this interval.

Use `?cost` to inspect `__cost.history.lastReset`, `resetCount` and `resting` on a cloudy view. The counter measures completed fresh resolves. [The browser check](../../scripts/shots/history.mjs) verifies this on the same graph through orbit, cut, resize, seek and rest. Standalone tile arrival and shadow caster prioritisation remain the world caches' responsibility.

## Integration test for the abstraction

Add one effect that reads current colour, depth and time. It should declare where in [the optical sequence](composition.md) it belongs, select a neutral result when absent and own its targets. It should require no new frame priority, no ownership of the final canvas and no edits to any weather observer. If achieving this requires overriding a renderer method, isolate and test the Three-specific adapter.

# The frame graph

[Design index](README.md) · [Light](lighting.md) · [Composition](composition.md)

## Decision

Use a small, static outer schedule around the existing Three node graph. The order of side effects must be explicit. Within an image expression let Three choose the shader boundaries already expressed by `pass`, `rtt`, history nodes and compute. A second general-purpose GPU graph compiler would duplicate those decisions and obscure nested work such as the sea mirror.

React owns the lifetime of one renderer component per canvas. The cloud feature owns atmospheric **inputs** such as observations, noise readiness, deck shapes and drift. Rendering continues when the map hides the clouds, when noise hasn't loaded and when cloud drawing is disabled. The cloud preview uses the same owner as Wellington.

[SceneFrame](../../src/components/scene/frame/FrameRenderer.tsx) connects [useCloudWeather](../../src/components/scene/clouds/useCloudWeather.ts) to the renderer. Texture updates and radar timer replacement happen after React commits. [createFrameGraph](../../src/components/scene/frame/graph.ts) owns structural choices and targets. [createFrameRunner](../../src/components/scene/frame/runFrame.ts) closes over one graph and its temporal bookkeeping. The governor survives graph replacement.

## Order to preserve

| When                   | Work                                                                                                           | Output and dependencies                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Through 0              | Reserve refreshes, install arrivals, run controls and publish followed subjects                                | Height queries see the installed terrain. The rig can follow this frame’s vehicle or bird.                                                                 |
| 0.5 to 0.6             | Resolve the camera, ground clearance, lens, quake offset and tunnel cutaway                                    | [Publish the camera](../../src/components/scene/frame/camera.ts) once, including both world matrices and pixel angles.                                     |
| 0.75                   | Fit shadow views, publish the reflected view, select tunnel portals and update the terrain horizon             | Each view keeps its own projection. A cutaway opens the horizon before any consumer can reject a tile.                                                     |
| 0.8                    | Choose visibility, representations and casters, then offer required pages                                      | Terrain, trees and buildings use the same main eye and lens. Shadow and mirror lists can include objects outside that view.                                |
| 0.85                   | Observe motion for recording or optional tree preparation                                                      | Foreground requests and promotions are known before speculation.                                                                                           |
| At 0.9                 | [Admit reads and decodes](world.md#read-and-decode-admission) after all selectors have run                     | The main camera coordinates spare slots, then the [residency budget](world.md#shared-residency-budget) can release cold storage.                           |
| At priority 1, prepare | Advance weather unless frozen, update lens water, cloud shadow and sunlight caches, TV state and view metering | Weather and camera uniforms. Update clear-sky history state even when the march rests.                                                                     |
| At priority 1, size    | Ask the governor once, set scene resolution, update camera matrices and the view-dependent haze volume         | The volume uses the previous depth as an approximate ground limit. Its lookup uses current depth later.                                                    |
| At priority 1, render  | Restore the canvas target when compilation left the renderer elsewhere. Submit one Three pipeline.             | Forward scene including shadows, reflections, sea and depth. Three evaluates the selected composition. Time just this submission for the existing toolbar. |
| At priority 1, retain  | Retain depth with the camera that produced it, then update AO if applicable                                    | Resources for subsequent frames. A precompile must never replace real depth with empty contents.                                                           |
| At priority 2          | Draw the opening reveal when present                                                                           | Reads current scene depth and temporarily takes the visible output.                                                                                        |

These are logical phases. The main pass owns the current depth attachment while it draws. In particular, trying to read that attachment for the sea mid-pass introduced a costly split on the target hardware. The WebGL fallback can still use its existing copy.

## Per-frame visibility

The [R3F priorities](../../src/components/scene/frameOrder.ts) order dependencies even when a layer mounts late. A layer that supplies a follow target advances it before the rig runs. It keeps the pose or route position and chooses the mesh, card and shadow membership after the rig runs. A distant aircraft’s minimum display size cannot move the point the camera follows. The followed flock spends its share of the bird simulation budget first. Other flocks use the remainder once the view is known.

The camera publishes its matrices independently of the ocean and near shadows. The [landmarks preview](../../src/components/scene/landmarks/LandmarksPreview.tsx) uses the same publication and an explicit draw because positive R3F priorities take over rendering. The [cut test](../../test/scene/scene.test.tsx) checks the first frame following an aircraft. The [moving camera check](migration.md#per-frame-visibility) compares tile selection with the main pass on each frame.

## Scheduling shadows and reflections

The [refresh schedule](../../src/components/scene/stagger.ts) belongs to the main camera. The [pacing hook](../../src/components/scene/pacing.ts) advances it once at priority −100. A graph replacement keeps that camera's waiting requests and the phase of its still-view updates. A standalone preview has an independent schedule and can render immediately without a pacing hook. Releasing the last driver clears the queue. Each schedule requests work from its renderer's lights and maps.

1. A producer calls `invalidate` when the content of a cached view changes. This leaves a dirty flag even if a cooldown or a hidden view prevents a request. Multiple arrivals can share one refresh.
2. An eligible reader calls `ask` with its current reason on every frame that needs work. At the next frame boundary the oldest request reserves one slot. Ties go to near shadows, the kept reflection, mid shadows, regional shadows and cloud shadows, in that order. The upload budget sees the reservation before draining arrivals.
3. The reader checks its inputs again before using that slot. Admission clears its dirty flag. A request that stops asking loses its place. Its unused slot stays reserved through the current frame. First images, camera cuts and time changes for the near, mirror and cloud views, and an incompatible mirror size or lens can bypass the queue. These exceptions can coincide with an ordinary refresh.

| View            | What triggers work                                                                                                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Near shadow     | A changed light-space fit or sun, live-mode change, caster revision or the existing adaptive motion timer. A cut or seek forces a fit after the camera moves and before moving objects pack their instances, including on the first frame of a follow cut.                       |
| Mid shadow      | A change of fit or sun, or a new caster set after the half-second minimum interval.                                                                                                                                                                                              |
| Regional shadow | A change to the sun direction or the set of terrain stand-ins. Camera movement alone leaves this map intact.                                                                                                                                                                     |
| Kept reflection | A new reflected building page, camera motion, loss of overscan, tide, sun, lens, target size or expiry. Movement and building arrivals respect the short frame cooldown. The sky and reprojection retain their existing still-view cadence. WebGL draws its reflection directly. |
| Cloud shadow    | First light through a newly active deck, a discontinuity or the drift interval. A clear sky clears the target once.                                                                                                                                                              |

Live shadows continue to follow moving casters directly. Each cache owns its fit, timer, draw and GPU resources. The mirror ignores suppressed precompile draws and records the picture's pose only after rendering it. A failed nested draw restores the enclosing target and camera and leaves the picture due immediately.

Use `?cost` and call `window.__cost.refresh()` for a snapshot of the current reservation and each job's dirty flag, pending reason and admissions by cause. These are CPU scheduling decisions. `window.__mirrorKept.why` counts completed WebGPU picture renders. `?off=stagger` keeps the same validity tests and allows all due jobs through.

## Ownership and lifetime

The [renderer resource helpers](../../src/components/scene/rendererResources.ts) key each allocation by the actual Three renderer. The shared scene and cloud preview use `FrameRenderer` to retain their resources. The model and landmark previews mount `PreviewResources` because they use Three's default render loop. Each canvas has one renderer. The main camera and all its nested draws use the same bindings.

- Use `perRenderer(create, dispose)` for mutable state that lives through graph replacements. Resolve it from the renderer on the CPU. A factory can construct nodes and targets on first use. Start timers and GPU work only after the component commits.
- Use `rendererNode(renderer => ...)` where a shared material needs one of those inputs. Three resolves the expression during shader construction. A nested reflection, a shader sweep and an unrelated canvas can all use that material without switching a global binding.
- Keep pass-specific allocations in the graph. A replacement publishes its own overlay depth. Retiring a graph releases only its own targets and cannot clear a newer binding. The renderer keeps its compatible retained depth, lighting, lens and weather.
- When the last owner leaves, release the renderer's resources in reverse construction order. Cleanup waits one microtask so React's development effect replay can reattach to the original bindings. Shader sweeps are counted separately for each renderer.

This boundary covers the rendering resources below. Simulation inputs such as the scene clock, navigation, tide, world data and the developer controls still have page-wide owners. Alternating independent main cameras **on one renderer** invalidates its one retained history. Concurrent histories use separate renderers.

| Resource                                     | Writer                   | Readers                                                     | Validity and release                                                                                                                                                        |
| -------------------------------------------- | ------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Weather maps and noise                       | Atmosphere inputs        | Cloud march, shadow, rain and reflection materials          | Layer shapes, drift, satellite and rain fields belong to the renderer. Baked noise is shared. Stop observation timers on unmount.                                           |
| Scene colour and depth                       | Main scene pass          | Composition, transparency, reveal, queries, depth retention | Owned by the graph instance. Publish the depth binding used to construct overlays before they are needed. Publish interactive depth only while mounted.                     |
| Last depth                                   | Depth retention          | Water, AO, optional virtual shadows                         | Each renderer owns its texture, copy pass, producer matrix, clip planes and dimensions. Demand and AO targets are local too. Skip updates without a real render.            |
| Atmosphere history                           | Cloud resolve            | Following resolve, blur, wet lens                           | Separate previous and current images. Reset across resize and leaving rest. Do not blur the feedback image.                                                                 |
| Sun-depth and haze volumes                   | Compute on WebGPU        | Cloud march, haze correction and air glow                   | Bind the actual backend's capabilities. Use the existing march on fallback. Invalidate stale fills and dispose together with their owner.                                   |
| Shadow maps and mirror                       | Shadow and ocean systems | Forward materials                                           | Persistent across frames. The frame schedules refreshes and borrows results. It must never dispose shared scene materials.                                                  |
| Lens, bloom, rain, overlays and presentation | Graph instance           | Final output                                                | Each owned target has exactly one disposal path, including branches where noise is pending or rain is absent. Dispose auxiliary geometry, material and history objects too. |

A graph borrows durable resources from the renderer. **Graph resources** live until a structural choice changes. **History** is valid over a sequence of related views, even when its allocation survives a reset. Never infer ownership from reachability in a node graph.

## Rebuild or update?

Bind a new graph for a different camera, renderer, scene, structural quality setting, noise readiness, night bloom enabled, overlay configuration or rain pass presence. A change in cloud drift, rain rate within a shower, night strength within twilight, wind or eye pose is a uniform or simulation update. A clear sky may rest the existing graph. A dry frame may still show drops on the glass. Retain the governor across changes in topology.

When the graph changes, retire its targets once and leave the next graph's bindings intact. Verify repeated setup and cleanup, including the development lifecycle, with the actual Three version. Avoid GPU work or asynchronous requests from an abandoned React render. Future passes should receive a stable owner and register disposal at creation. Only pool transient resources once their last use and attachment compatibility are known.

## Temporal correctness

Treat every cached output as a value paired with its producer. The minimum metadata for a view-dependent history is the producer's transform, projection, dimensions and whether a complete draw happened. Add a weather, light or geometry revision only where a change makes the result invalid.

[View history](../../src/components/scene/frame/viewHistory.ts) records the accepted cut revision for one camera, the current clock setting, projection, backing dimensions and scene scale. Call `markCameraCut(camera)` when a discontinuous move actually lands. A follow target may arrive several frames after selection. Continuous orbit, flights and regular clock ticks need no signal. A new clock setting counts as a seek even when the timestamp repeats.

The main frame and the mirror each observe the same events and acknowledge their own draws. A skipped consumer still sees the event later. A precompile can suppress a draw, so the main frame keeps the last accepted producer and the cloud resolve skips its feedback swap. Cloud targets belong to the graph. The view record can survive rain and twilight graph changes. Each renderer retains depth independently. A demand release, camera change or resize on one canvas leaves the other canvas’s depth valid. An asynchronous depth query returns no result if the pass that supplied it has retired.

| Change                                                                                             | What happens                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orbit, smooth zoom or automatic near-plane change                                                  | Reproject clouds using the previous camera. A changed projection also disables the haze ground shortcut until the next matching depth.                                                                           |
| Cut or seek                                                                                        | Start cloud sampling at the first subpixel before marching. Reject old depth and refill haze. Refresh cloud shadows and request the mirror immediately when drawn. A seek also invalidates the sun-depth volume. |
| Backing resize, shifted or reshaped frustum, or a perspective zoom jump of 2× or more in one frame | Invalidate both cloud and depth history. A changed non-perspective projection also resets.                                                                                                                       |
| Dynamic scene scale alone                                                                          | Reject old depth and its dependants. Keep the canvas-relative cloud grid and CSS-pixel geometry choices.                                                                                                         |
| Clear deck                                                                                         | After settling, rest the march and resolve, invalidate sun depth and bypass cloud reads. Wake with a fresh resolve.                                                                                              |

[The frame runner](../../src/components/scene/frame/runFrame.ts) tests validity before the new frame reads old depth. While invalid the sea bypasses thickness reconstruction, buildings bypass AO, virtual shadows skip depth-based requests and haze fills without the old ground limit. A complete depth copy makes the next sample eligible again. The retained texture can stay allocated through this interval.

With valid depth, a still camera and building AO fully faded in, refresh both AO passes every fourth frame. A moving occluder can take three additional frames to affect the buildings. The first frame of motion, a changed projection or render size, a cut or a seek refreshes immediately. Depth retention continues each frame. Use `?off=stillao` for the every-frame reference.

Use `?cost` to inspect `__cost.history.lastReset`, `resetCount` and `resting` on a cloudy view. The counter measures completed fresh resolves. [The browser check](../../scripts/shots/history.mjs) verifies this on the same graph through orbit, cut, resize, seek and rest. Standalone tile arrival and shadow caster prioritisation remain the world caches' responsibility.

## Integration test for the abstraction

Add one effect that reads current colour, depth and time. It should declare where in [the optical sequence](composition.md) it belongs, select a neutral result when absent and own its targets. It should require no new frame priority, no ownership of the final canvas and no edits to any weather observer. If achieving this requires overriding a renderer method, isolate and test the Three-specific adapter.

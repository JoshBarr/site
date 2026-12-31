import { PerspectiveCamera, Vector2, Vector3 } from "three/webgpu";
import { bindingsFor } from "../lighting/bindings";
import { lightsFor } from "../environment";
import { switchedOff } from "../stats";
import { sampleFrame } from "../sceneInfo";
import { isFrozen } from "../clock";
import { layersFor, cloudNoise } from "../clouds/density";
import { DROP_REACH } from "../clouds/drops";
import { rainFieldFor } from "../clouds/rainField";
import { rainfallAt } from "../clouds/rain";
import { createSkyRest, skyEmpty, skyMarchedFor } from "../clouds/clearSky";
import { lensRain } from "../clouds/lensWater";
import { dryLens, updateWetLens } from "../clouds/wetLens";
import type { createGovernor } from "../governor";
import { glowInAirFor } from "../skyglow";
import { skyForRenderer } from "../sky/skyModel";
import { hasFirstViewLoaded } from "../loading";
import { precompiling } from "../pipelines";
import { sceneShown } from "../visibility";
import { createStillView } from "../stillView";
import { scheduleFor } from "../stagger";
import { keepLastDepth, lastDepthFor } from "../lastDepth";
import { AO, aoFor, updateAO } from "../ao";
import { sendCompute } from "./compute";
import type { FrameGraph } from "./graph";
import { createViewHistory } from "./viewHistory";

/**
 * With the camera still the haze's volume is filled this often, in frames:
 * it's a grid over the view, and what changes in a still one is the clouds'
 * shadow, which drifts slowly and is soft. Filling it is a quarter to half
 * a millisecond of a frame on an M1. ?off=stillhaze fills it every frame.
 */
const HAZE_HELD = switchedOff("stillhaze") ? 1 : 4;

/** Which of those frames is its turn (see ../stillView.ts). */
const HAZE_TURN = 1;

/**
 * With the camera moving, every other frame, so long as it goes no further
 * between than this, m, and turns no more than this, degrees: it's read as it
 * lay from where it was filled (../hazeVolume.ts), and what it holds stands
 * still in the world but for where a ridge hides new air. The frames between
 * are the buildings' occlusion's, and a far sea's waves' (../ocean/Ocean.tsx).
 * ?off=hazeturns fills it on each.
 */
const HAZE_STEP = switchedOff("hazeturns") ? 0 : 40;
const HAZE_DEGREES = 1.5;

// AO shades buildings only. With an unchanged view, allow at most three
// intervening frames of moving occluders. Leave the sea's depth current.
const AO_HELD = switchedOff("stillao") ? 1 : 4;
const REPROJECT_AO = !switchedOff("orbitao");

// While the camera moves it's worked out every other frame, and found by where
// a wall is in the world, so all that's wrong between is what the step has
// brought out from behind something. It's always a frame behind that way.
// Bound the second frame's by how far the closest visible building shifts:
// a step that size is a fast flight, with a new view each frame anyway.
const PARALLAX = Math.sin((15 * Math.PI) / 180);
const AO_DEGREES = 3;

function occlusionStep(nearest: number, busy: boolean) {
  if (!REPROJECT_AO) return 0;

  return Math.max(busy ? 5 : 0, Math.min(40, nearest * PARALLAX));
}

export interface FrameWeather {
  hidden: boolean;
  precipitation: number;
  drift(delta: number): void;
}

/** A fresh graph starts with active cloud passes and an empty haze volume. */
export function createFrameRunner(
  graph: FrameGraph,
  view = createViewHistory(graph.camera)
) {
  const {
    renderer,
    camera,
    scenePass,
    pipeline,
    tv,
    history,
    drops,
    volume,
    sunMap,
    rain,
    inAir,
  } = graph;

  const glowInAir = glowInAirFor(renderer);
  const layers = layersFor(renderer);
  const skyMarched = skyMarchedFor(renderer);
  const { cloudShadowMap } = lightsFor(renderer);
  const { overcast, windowLights } = bindingsFor(renderer);
  const reuseWeather = !switchedOff("stillweather");
  const { meterSky } = skyForRenderer(renderer);
  const { rainAt } = rainFieldFor(renderer);
  const facing = new Vector3();
  const schedule = scheduleFor(camera);
  const resting = createSkyRest();
  const backing = new Vector2();

  const occlusion = AO
    ? createStillView(camera, AO_HELD, 3, {
        movingTurn: HAZE_TURN + 1,
        degrees: AO_DEGREES,
      })
    : null;

  const haze = {
    view: createStillView(camera, HAZE_HELD, HAZE_TURN, {
      degrees: HAZE_DEGREES,
    }),
    filled: false,
    hasDepth: false,
  };

  return function runFrame(
    weather: FrameWeather,
    governor: ReturnType<typeof createGovernor>,
    delta: number,
    flatOut: boolean
  ) {
    const held = isFrozen();

    if (!held) weather.drift(delta);

    // Far enough above the cloud base there are no drops to see.
    if (drops) {
      drops.visible = camera.position.y - DROP_REACH < layers.low.shape.value.x;
    }

    // How hard it's raining on the lens. With the clouds hidden (the map)
    // there's no lens to wet.
    if (weather.hidden) {
      dryLens(renderer);
    } else {
      const onCamera = drops
        ? rainfallAt(
            cloudNoise.weather,
            layers.low,
            rain,
            camera.position,
            overcast.value,
            rainAt
          ) * lensRain(weather.precipitation)
        : 0;

      updateWetLens(renderer, camera, onCamera, rain, delta, held);
    }

    const jump = view.jump();
    cloudShadowMap.update(
      renderer,
      camera.position.x,
      camera.position.z,
      delta,
      jump,
      schedule
    );

    // With nothing in the sky for the march to draw, it and what follows it
    // rest (../clouds/clearSky.ts), and the sun's map with them.
    const clear = resting(skyEmpty(layers, rain));

    skyMarched.value = clear ? 0 : 1;

    if (history) history.resting = clear;

    if (clear || jump === "seek") sunMap?.invalidate();

    tv.update(delta);
    meterSky(camera.getWorldDirection(facing), delta);

    // The scene's own pass, smaller when frames run late (see governor).
    // The clouds, the lens and the dither keep the canvas's size: they read
    // it by where on screen, not by pixel.
    const scale = governor.frame(
      delta,
      flatOut && sceneShown() && hasFirstViewLoaded()
    );

    if (scale !== scenePass.getResolutionScale()) {
      scenePass.setResolutionScale(scale);
    }

    // Three resizes the scene pass inside render. Check the incoming
    // backing size now, before the march selects this frame's subpixel.
    renderer.getDrawingBufferSize(backing);
    const change = jump ?? view.gridChange(backing.x, backing.y, scale);
    lastDepthFor(renderer).prepare(camera, change !== null);

    if (change && change !== "scale") history?.invalidate(change);

    // Three normally updates this matrix when drawing the scene, after
    // both the weather decision and the volume dispatch.
    if (volume) camera.updateMatrixWorld();

    // On a settled night view let the distant weather stand for one frame
    // during the scheduled haze and AO turns. The rain streaks, lens,
    // traffic and water still render every frame. Never hold on a moving
    // camera or while nearby vehicles are lighting the rain.
    if (history) {
      history.held = !!(
        reuseWeather &&
        volume &&
        !clear &&
        !change &&
        windowLights.value > 0 &&
        !volume.dynamic &&
        schedule.turn(2, 1) &&
        history.canHold()
      );
    }

    if (!clear && !history?.held)
      sunMap?.update(renderer, camera.position.x, camera.position.z);

    if (volume) {
      if (change) volume.invalidate();

      const { width, height } = scenePass.renderTarget;
      const useDepth = haze.hasDepth && !change && view.sameProjection();

      // Keep static views between turns. Nearby traffic moves even
      // when the camera stands still.
      if (
        !useDepth ||
        !haze.filled ||
        volume.dynamic ||
        !haze.view.stands(width, height, HAZE_STEP)
      ) {
        haze.filled = volume.update(
          renderer,
          scenePass.getTexture("depth"),
          useDepth ? width : 0,
          useDepth ? height : 0
        );

        // Refresh again once the new view has supplied its ground limit.
        if (haze.filled)
          haze.view.made(useDepth ? width : 0, useDepth ? height : 0);
      }

      volume.follow();

      glowInAir.value = haze.filled && inAir ? 1 : 0;
    } else {
      glowInAir.value = 0;
    }

    sendCompute(renderer);

    // A precompile leaves the scene pass bound and can suppress the draw.
    // Keep the previous real depth and its producer on every backend.
    const compiling = precompiling(renderer);
    const extras = governor.extras();
    graph.motion?.update(
      delta,
      extras && !change && !compiling && !weather.hidden
    );

    if (compiling) renderer.setRenderTarget(null);

    // CPU time submitting the draw. No GPU queries or readbacks.
    const start = sampleFrame ? performance.now() : 0;
    pipeline.render();
    sampleFrame?.(delta, performance.now() - start);

    if (compiling) return;
    haze.hasDepth = true;
    view.accept(backing.x, backing.y, scale);

    // For what reads the frame's depth in the next one (the sea).
    if (!graph.sharedDepth)
      keepLastDepth(renderer, scenePass.renderTarget, camera);

    // And what the buildings' sky is shut off by, from it, while the frames
    // have time for it.
    if (camera instanceof PerspectiveCamera) {
      const { width, height } = scenePass.renderTarget;
      const ao = occlusion && aoFor(renderer);

      // Keep fading every frame. A seek, a new graph or a different
      // projection needs fresh occlusion even at the same camera position.
      if (
        occlusion &&
        !change &&
        extras &&
        ao?.on &&
        ao.shown === 1 &&
        lastDepthFor(renderer).valid.value &&
        occlusion.stands(
          width,
          height,
          occlusionStep(ao.nearest, schedule.busy)
        )
      )
        return;

      updateAO(renderer, camera, delta, extras);
      occlusion?.made(width, height);
    }
  };
}

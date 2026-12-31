import {
  type Camera,
  HalfFloatType,
  PerspectiveCamera,
  RGFormat,
  Scene,
  Vector2,
  type WebGPURenderer,
} from "three/webgpu";
import {
  Fn,
  If,
  screenUV,
  screenSize,
  mix,
  pass,
  passTexture,
  rtt,
  select,
  texture,
  uniform,
  vec4,
} from "three/tsl";
import { gaussianBlur } from "three/addons/tsl/display/GaussianBlurNode.js";
import { throughWeather } from "../air/composition";
import { airDiagnostic } from "../air/diagnostic";
import { nightGlow } from "../glow";
import { depthOfField, readForLens } from "../lens";
import { createPresenter } from "./present";
import { createMotionBlur } from "./motionBlur";
import { runAhead } from "./ahead";
import { dithered } from "../dither";

import { quakeWarp, waves } from "../quakes/glow";
import { tvScreen } from "../time/tv";
import { switchedOff } from "../stats";
import { type CloudQuality, createCloudNode } from "../clouds/cloudNode";
import { createSunDepth, SUN_MAP } from "../clouds/sunDepth";
import { bindingsFor } from "../lighting/bindings";
import { layersFor, cloudNoise } from "../clouds/density";
import { createDrops } from "../clouds/drops";
import type { RainUniforms } from "../clouds/rain";
import { cloudHistory } from "../clouds/temporal";
import { skyMarchedFor, skyRest } from "../clouds/clearSky";
import { lensWet, wetLens } from "../clouds/wetLens";
import { isWebGPU } from "../renderer";
import {
  anyShown,
  overCloudsPass,
  overlayPass,
  overlaysFor,
} from "../overClouds";
import { hazeColor } from "../haze";
import { shadedHaze, walkedHaze } from "../hazeShadow";
import { airGlow } from "../skyglow";
import { hasHazeVolume, shareHazeVolume } from "../hazeVolume";
import { stopDown } from "../sky/skyModel";
import { LAST_DEPTH, LAST_DEPTH_DRAWN, lastDepthFor } from "../lastDepth";
import { exposeForCost } from "../cost";
import { ownedTargets } from "../owned";
import { disposeSwept } from "../pipelines";

/**
 * The finished frame as the canvas shows it: stopped down where the sky
 * model's glow ahead is bright, then tone mapped and dithered.
 */
const shown = (frame) => dithered(vec4(frame.rgb.mul(stopDown), frame.a));

/** Only structural changes need a new graph. The rain uniforms are borrowed. */
interface FrameOptions {
  renderer: WebGPURenderer;
  scene: Scene;
  camera: Camera;
  quality: CloudQuality;
  rain: RainUniforms;
  noiseReady: boolean;
  dark: boolean;
  raining: boolean;
  overlaid: boolean;
}

export type FrameGraph = ReturnType<typeof createFrameGraph>;

/** Build the Three passes for one committed view. Release them together. */
export function createFrameGraph({
  renderer,
  scene,
  camera,
  quality,
  rain,
  noiseReady,
  dark,
  raining,
  overlaid,
}: FrameOptions) {
  const layers = layersFor(renderer);
  const { cloudsSeen } = bindingsFor(renderer);
  const skyMarched = skyMarchedFor(renderer);
  const { keep, dispose } = ownedTargets();
  const pipeline = keep(createPresenter(renderer));
  const inAir = !switchedOff("airglow");

  const webgpu = isWebGPU(renderer);

  // Keep four samples at geometry edges, including depth for the lens.
  // Match Three's single-sample fallback on WebGPU compatibility devices.
  const samples =
    switchedOff("msaa") ||
    (webgpu &&
      (!renderer.hasInitialized() ||
        !renderer.hasFeature("core-features-and-limits")))
      ? 0
      : 4;

  const scenePass = pass(scene, camera, { samples });
  keep({ dispose: () => disposeSwept(scenePass) });

  const drawScene = scenePass.updateBefore.bind(scenePass);
  scenePass.updateBefore = (frame) => {
    runAhead(renderer, scene, camera);
    drawScene(frame);
  };

  // The pass's four samples of colour aren't kept once they're resolved
  // to the one the rest of the frame reads: three then asks for a
  // texture that needn't outlast the pass (80 MB of them at 2130x1230),
  // which a tiled GPU needn't back with memory at all. Only where the
  // pass is drawn in one go: the sea reading the frame's own depth
  // (?off=lastdepth, and the WebGL fallback's flat sea) stops it for the
  // copy and takes it up again, with nothing kept to take up.
  // ?off=msaadiscard keeps them.
  if (webgpu && LAST_DEPTH && !switchedOff("msaadiscard")) {
    scenePass.renderTarget.storeMultisampledColorBuffer = false;
  }

  // The ocean needs sample zero of the previous view during the main
  // pass. Once it finishes, reuse that storage for the new view and read
  // one float per pixel throughout the weather and lens passes.
  const shared =
    webgpu && samples > 0 && LAST_DEPTH_DRAWN && !switchedOff("shareddepth")
      ? lastDepthFor(renderer)
      : null;

  const depth = shared
    ? passTexture(scenePass, shared.map)
    : scenePass.getTextureNode("depth");

  if (shared) {
    keep({ dispose: shared.want() });
    const draw = scenePass.updateBefore.bind(scenePass);
    scenePass.updateBefore = (frame) => {
      draw(frame);
      shared.keep(scenePass.renderTarget, camera);
    };
  }

  const output = scenePass.getTextureNode("output");

  const overlayDepth = scenePass.getTexture("depth");
  const { sceneDepthNode, empty, exhaust, overClouds } = overlaysFor(renderer);
  sceneDepthNode.value = overlayDepth;
  keep({
    dispose() {
      if (sceneDepthNode.value === overlayDepth) sceneDepthNode.value = empty;
    },
  });

  const baseFrame = {
    renderer,
    camera,
    scenePass,
    sharedDepth: !!shared,
    pipeline,
    inAir,
    rain,
    dispose,
  };

  // Inspect the forward pass directly. Only the scene's materials apply fog.
  const diagnostic = airDiagnostic(scene, camera, depth, output, keep);

  if (diagnostic) {
    pipeline.show(diagnostic);

    return {
      ...baseFrame,
      motion: null,
      tv: { update() {}, dispose() {} },
      history: null,
      drops: null,
      volume: null,
      sunMap: null,
    };
  }

  const motion =
    webgpu &&
    camera instanceof PerspectiveCamera &&
    !switchedOff("motionblur") &&
    !switchedOff("dof")
      ? createMotionBlur(camera)
      : null;

  const glow = nightGlow(renderer, output, dark, keep);

  // What's drawn over the clouds (../overClouds.ts), last: in front of
  // them, but with no depth of its own for them to stop at.
  let lay = (under) => under;

  if (overlaid) {
    const above = overCloudsPass(renderer, camera, keep);

    lay = (under) => vec4(under.rgb.mul(above.a.oneMinus()).add(above.rgb), 1);
  }

  // Bent where a quake's wave is passing.
  const displacement = overlayPass(exhaust, camera, keep, 0.5)();
  const heat = displacement.xy.sub(displacement.z).mul(3.2).div(screenSize);
  const at = quakeWarp(depth, camera).add(heat);
  const lights = (seen) => (glow ? seen.add(glow) : seen);
  const color = lights(output.sample(at));
  const steady = lights(output.sample(screenUV));
  const coarse = lights(readForLens(renderer, output, at));

  /** `whole` has what's now and then in the picture, `plain` none of it. */
  const present = (whole, plain) => {
    const tv = keep(tvScreen(whole));

    pipeline.show(shown(tv.node), {
      plain: shown(plain),
      shows: () =>
        tv.on ||
        waves.value > 0 ||
        lensWet(renderer) ||
        anyShown(exhaust) ||
        anyShown(overClouds),
    });

    return tv;
  };

  if (!noiseReady || switchedOff("clouds")) {
    const { through } = depthOfField(renderer, coarse, depth, keep, motion);

    return {
      ...baseFrame,
      motion,
      tv: present(lay(through(color)), through(steady)),
      history: null,
      drops: null,
      volume: null,
      sunMap: null,
    };
  }

  const offset = uniform(0);
  const accumulated = !switchedOff("cloudhistory");

  // A quarter of the march's pixels a frame, the rest kept from the
  // history: which of each four, set by the history as it goes.
  const sub =
    accumulated && !switchedOff("cloudquarter") ? uniform(new Vector2()) : null;

  // The cloud toward the sun, worked out ahead where there's compute to
  // (?off=sunmap marches it, as the WebGL fallback does).
  const sunMap =
    webgpu && SUN_MAP
      ? keep(
          createSunDepth(
            quality.lightSteps,
            renderer.hasFeature("float32-filterable"),
            layers
          )
        )
      : null;

  const eye = {
    cameraPosition: uniform(camera.position),
    cameraWorld: uniform(camera.matrixWorld),
    projectionInverse: uniform(camera.projectionMatrixInverse),
  };

  // Both the weather and the opaque frame can read the accumulated light
  // in front of their own hits. The fallback walks to opaque depth only.
  const volume = hasHazeVolume(renderer)
    ? keep(
        shareHazeVolume(
          renderer,
          camera,
          quality.resolutionScale >= 0.5 && !switchedOff("fineair")
        )
      ).volume
    : null;

  const cloudNode = createCloudNode({
    depth,
    ...eye,
    volume,
    weather: cloudNoise.weather,
    ...layers,
    rain,
    quality,
    offset,
    sub,
    sunMap,
  });

  // Relative to CSS pixels: on a 2x display the march would otherwise do
  // four times the work for detail the softness of clouds doesn't need.
  // A second texture for how far off the cloud is.
  const clouds = keep(
    rtt(cloudNode, null, null, {
      type: HalfFloatType,
      depthBuffer: false,
      resolutionScale:
        (quality.resolutionScale / renderer.getPixelRatio()) * (sub ? 0.5 : 1),
      count: 2,
    })
  );

  // The second attachment only stores cloud distance and room.
  const distance = clouds.renderTarget!.textures[1];
  distance.format = RGFormat;

  const history = accumulated
    ? keep(cloudHistory(clouds, texture(distance), camera, offset, sub))
    : null;

  const air = volume?.sample(depth);

  const rays = switchedOff("hazeshadow")
    ? null
    : air && volume
      ? { ...air, rays: volume.rays }
      : walkedHaze({
          depth,
          ...eye,
          layers,
          resolutionScale: quality.resolutionScale / renderer.getPixelRatio(),
          keep,
        });

  const lit = (color) => {
    if (!rays) return color.rgb;

    // The forward image already has analytic haze. The extra opacity
    // takes it to the combined transmission with the same base air colour.
    // Apply the integrated lighting correction once, after this blend.
    const fogged = air
      ? Fn(() => {
          const result = color.rgb.toVar();
          If(air.fog.greaterThan(0), () => {
            result.assign(mix(result, hazeColor(air.direction), air.fog));
          });

          return result;
        })()
      : color.rgb;

    const shaded = shadedHaze(fogged, rays, depth);

    // And lit by the city at night, where the volume sums that up too.
    return air && inAir ? shaded.add(airGlow(air.glow)) : shaded;
  };

  // Just enough blur to dissolve the march's jitter grain.
  const settled = history?.getTextureNode() ?? clouds;
  const soft = keep(gaussianBlur(settled, 1, 0.4));

  // Under an empty sky neither the march nor the blur is drawn, nor
  // what they last drew read (../clouds/clearSky.ts); the history's told in
  // the frame.
  for (const drawn of [clouds, soft]) {
    const draw = drawn.updateBefore.bind(drawn);

    drawn.updateBefore = (frame) => {
      if (skyMarched.value > 0 && !history?.held) draw(frame);
    };
  }

  exposeForCost({
    renderer,
    scene,
    camera,
    scenePass,
    pipeline,
    motion,
    clouds,
    history,
    soft,
    volume,
    sunMap,
    glow,
    skyRest,
    layers,
  });

  // The lens uses a cheaper tap but sees the same weather and telescope fade.
  const visible = cloudsSeen.mul(skyMarched).greaterThan(0);

  const withWeather = (base, layer) =>
    select(visible, mix(base, throughWeather(base, layer), cloudsSeen), base);

  // Keep the scene and haze outside the branch so both the lens and
  // the final shader emit them once.
  const picture = (color, at = screenUV.add(heat)) =>
    Fn(() => {
      const base = lit(color).toVar();
      const sky = soft.getTextureNode().sample(at);

      return vec4(withWeather(base, sky), 1);
    })();

  const { through, bokeh } = depthOfField(
    renderer,
    picture(coarse),
    depth,
    keep,
    motion
  );

  const composite = through(picture(color));
  const plain = through(picture(steady, screenUV));

  // Drops refract a soft image. Reuse the filtered scene, including haze
  // and glow, instead of compositing the weather again at every tap.
  const over = (under, layer) => under.mul(layer.a.oneMinus()).add(layer.rgb);

  const behind = bokeh
    ? (uv) => bokeh.sample(uv).rgb
    : (uv) => withWeather(output.sample(uv).rgb, settled.sample(uv));

  const frame = { ...baseFrame, motion, history, volume, sunMap };

  if (!raining) {
    return {
      ...frame,
      drops: null,
      tv: present(wetLens(renderer, lay(composite), behind), plain),
    };
  }

  // Drops go over the clouds: from under them, they're in front.
  const drops = createDrops({
    weather: cloudNoise.weather,
    low: layers.low,
    rain,
    sceneDepth: depth,
    count: quality.drops,
  });

  keep(drops.geometry);
  keep(drops.material);
  const rainScene = new Scene();
  rainScene.add(drops);

  // Drops test the scene depth themselves. Above the cloud base
  // skip both the streak pass and its reads through the wet lens.
  const streaks = overlayPass(rainScene, camera, keep);

  const rained = (under) => vec4(over(under.rgb, streaks()), 1);

  const tv = present(
    wetLens(renderer, rained(lay(composite)), (uv) =>
      over(behind(uv), streaks(uv))
    ),
    rained(plain)
  );

  return { ...frame, drops, tv };
}

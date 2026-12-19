import {
  type Camera,
  HalfFloatType,
  RenderPipeline,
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
import { depthOfField } from "../lens";
import { dithered } from "../dither";

import { quakeWarp } from "../quakes/glow";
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
import { wetLens } from "../clouds/wetLens";
import { isWebGPU } from "../renderer";
import { overCloudsPass, overlayPass, overlaysFor } from "../overClouds";
import { hazeColor } from "../haze";
import { hazeShadow, shadedHaze } from "../hazeShadow";
import { airGlow } from "../skyglow";
import { lightsFor } from "../environment";
import { createHazeVolume } from "../hazeVolume";
import { stopDown } from "../sky/skyModel";
import { LAST_DEPTH, LAST_DEPTH_DRAWN, lastDepthFor } from "../lastDepth";
import { exposeForCost } from "../cost";
import { ownedTargets } from "../owned";

/**
 * The finished frame as the canvas shows it: stopped down where the sky
 * model's glow ahead is bright, then tone mapped and dithered.
 */
const shown = (frame) => dithered(vec4(frame.rgb.mul(stopDown), frame.a));

/** The haze's shares in shadow and in the sun, by the march (hazeShadow). */
function walkedHaze(view: Parameters<typeof hazeShadow>[0]) {
  const walked = hazeShadow(view);

  return { lost: walked.r, lit: walked.g };
}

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
  const pipeline = keep(new RenderPipeline(renderer));
  // Tone mapped and dithered by hand, as its last node (see dithered).
  pipeline.outputColorTransform = false;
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

  const scenePass = keep(pass(scene, camera, { samples }));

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
  const { sceneDepthNode, empty, exhaust } = overlaysFor(renderer);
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
    pipeline.outputNode = diagnostic;

    return {
      ...baseFrame,
      tv: { update() {}, dispose() {} },
      history: null,
      drops: null,
      volume: null,
      sunMap: null,
    };
  }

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
  const seen = output.sample(quakeWarp(depth, camera).add(heat));
  const color = glow ? seen.add(glow) : seen;

  const present = (picture) => {
    const tv = keep(tvScreen(picture));
    pipeline.outputNode = shown(tv.node);

    return tv;
  };

  if (!noiseReady || switchedOff("clouds")) {
    return {
      ...baseFrame,
      tv: present(lay(depthOfField(renderer, color, depth, keep).image)),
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
  const volume =
    webgpu && !switchedOff("hazeshadow") && !switchedOff("froxels")
      ? keep(
          createHazeVolume(
            renderer,
            eye,
            camera,
            quality.resolutionScale >= 0.5 && !switchedOff("fineair"),
            lightsFor(renderer)
          )
        )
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

  const shaded: typeof color.rgb = switchedOff("hazeshadow")
    ? color.rgb
    : shadedHaze(
        fogged,
        air && volume
          ? { ...air, rays: volume.rays }
          : walkedHaze({
              depth,
              ...eye,
              layers,
              resolutionScale:
                quality.resolutionScale / renderer.getPixelRatio(),
              keep,
            }),
        { depth, ...eye }
      );

  // And lit by the city at night, where the volume sums that up too.
  const lit: typeof color.rgb =
    air && inAir ? shaded.add(airGlow(air.glow)) : shaded;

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
  const picture = Fn(() => {
    const base = lit.toVar();
    const sky = soft.getTextureNode().sample(screenUV.add(heat));

    return vec4(withWeather(base, sky), 1);
  })();

  const { image: composite, bokeh } = depthOfField(
    renderer,
    picture,
    depth,
    keep
  );

  // Drops refract a soft image. Reuse the filtered scene, including haze
  // and glow, instead of compositing the weather again at every tap.
  const over = (under, layer) => under.mul(layer.a.oneMinus()).add(layer.rgb);

  const behind = bokeh
    ? (uv) => bokeh.sample(uv).rgb
    : (uv) => withWeather(output.sample(uv).rgb, settled.sample(uv));

  const frame = { ...baseFrame, history, volume, sunMap };

  if (!raining) {
    return {
      ...frame,
      drops: null,
      tv: present(wetLens(renderer, lay(composite), behind)),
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

  const tv = present(
    wetLens(renderer, vec4(over(lay(composite).rgb, streaks()), 1), (uv) =>
      over(behind(uv), streaks(uv))
    )
  );

  return { ...frame, drops, tv };
}

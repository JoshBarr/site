import { useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  HalfFloatType,
  PerspectiveCamera,
  RenderPipeline,
  RGFormat,
  Scene,
  Vector2,
  Vector3,
} from "three/webgpu";
import {
  Fn,
  screenUV,
  screenSize,
  mix,
  pass,
  rtt,
  select,
  texture,
  uniform,
  vec4,
} from "three/tsl";
import { gaussianBlur } from "three/addons/tsl/display/GaussianBlurNode.js";
import { cloudShadowMap, overcast } from "../environment";
import { nightGlow, setNightGlow } from "../glow";
import { depthOfField } from "../lens";
import { dithered } from "../dither";
import { exhaustScene } from "../flights/exhaust";
import { quakeWarp } from "../quakes/glow";
import { tvScreen } from "../time/tv";
import { switchedOff } from "../stats";
import { sampleFrame } from "../sceneInfo";
import { Conditions, windVector } from "../weather";
import { isFrozen, sceneNow } from "../clock";
import {
  cloudField,
  pullFor,
  type SeenClouds,
  setCloudField,
} from "./cloudField";
import { CloudQuality, createCloudNode } from "./cloudNode";
import { createSunDepth, SUN_MAP } from "./sunDepth";
import {
  CloudLayerUniforms,
  cloudLayers as layers,
  deckLid,
  cloudNoise,
  cloudsSeen,
  NOISE_SIZE,
  WEATHER_SIZE,
} from "./density";
import { shapesFor } from "./layers";
import { createDrops, DROP_REACH } from "./drops";
import {
  applyRain,
  createRainUniforms,
  dropFraction,
  rainfallAt,
} from "./rain";
import {
  PlacedGauge,
  type RadarRates,
  rainField,
  setRainField,
  stepRainField,
} from "./rainField";
import { cloudHistory } from "./temporal";
import { createSkyRest, skyEmpty, skyMarched, skyRest } from "./clearSky";
import { lensRain } from "./lensWater";
import { dryLens, updateWetLens, wetLens } from "./wetLens";
import { isWebGPU, useRenderer } from "../renderer";
import { setSceneDepth } from "../sceneDepth";
import {
  overCloudsPass,
  overlayPass,
  setOverCloudsDepth,
  useOverClouds,
} from "../overClouds";
import { createGovernor } from "../governor";
import { hazeShadow, shadedHaze } from "../hazeShadow";
import { airGlow, glowInAir } from "../skyglow";
import { createHazeVolume } from "../hazeVolume";
import { meterSky, stopDown } from "../sky/skyModel";
import { hasFirstViewLoaded } from "../loading";
import { precompiling, usePrecompile } from "../pipelines";
import { sceneShown } from "../visibility";
import { createStillView } from "../stillView";
import { keepLastDepth, LAST_DEPTH, wantLastDepth } from "../lastDepth";
import { AO, updateAO } from "../ao";
import { exposeForCost } from "../cost";
import { ownedTargets } from "../owned";
import { type CloudNoiseBytes, unpackCloudNoise } from "./noiseGen";
import noiseBake from "./noiseBake.json";

/**
 * Clouds drift at the real wind speed times this. Real time reads as
 * almost still from a distance.
 */
const DRIFT_SPEED = 2;

/** Wind picks up and veers with height. */
const MID_SPEED = 1.6;
const CIRRUS_SPEED = 3;
const CIRRUS_VEER = 25;

/**
 * With the camera still the haze's volume is filled this often, in frames:
 * it's a grid over the view, and what changes in a still one is the clouds'
 * shadow, which drifts slowly and is soft. Filling it is a quarter to half
 * a millisecond of a frame on an M1. ?off=stillhaze fills it every frame.
 */
const HAZE_HELD = switchedOff("stillhaze") ? 1 : 4;

/** Which of those frames is its turn (see ../stillView.ts). */
const HAZE_TURN = 1;

/** How often the radar's showers are carried on downwind, ms. */
const RAIN_STEP = 1000;

/**
 * The finished frame as the canvas shows it: stopped down where the sky
 * model's glow ahead is bright, then tone mapped and dithered.
 */
const shown = (frame) => dithered(vec4(frame.rgb.mul(stopDown), frame.a));

/** The baked noise (scripts/clouds/bake_noise.ts), in public/. */
const CLOUD_NOISE_URL = "/clouds/noise.bin";

/**
 * Fills the shared noise textures: from the baked copy
 * (scripts/clouds/bake_noise.ts), or where that can't be had, or with
 * ?off=noisebake, worked out in a worker as before. True once they hold
 * the noise.
 */
function useCloudNoise() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let worker: Worker | null = null;
    let cancelled = false;

    const filled = ({ shape, weather }: CloudNoiseBytes) => {
      cloudNoise.filled(shape, weather);
      setReady(true);
    };

    const work = () => {
      if (cancelled) return;
      worker = new Worker(new URL("./noiseWorker.ts", import.meta.url));
      worker.onmessage = ({ data }: MessageEvent<CloudNoiseBytes>) => {
        filled(data);
        worker?.terminate();
      };

      worker.postMessage({ size: NOISE_SIZE, weatherSize: WEATHER_SIZE });
    };

    if (switchedOff("noisebake")) work();
    else {
      fetch(`${CLOUD_NOISE_URL}?v=${noiseBake.file.slice(0, 12)}`)
        .then((response) => {
          if (!response.ok) throw new Error(`${response.status}`);

          return response.arrayBuffer();
        })
        .then((buffer) => {
          if (cancelled) return;

          const noise = unpackCloudNoise(
            new Uint8Array(buffer),
            NOISE_SIZE,
            WEATHER_SIZE
          );

          if (!noise) {
            throw new Error("the baked noise isn't the size it was baked at");
          }

          filled(noise);
        })
        .catch((error) => {
          console.warn("clouds: baked noise not loaded, working it out", error);
          work();
        });
    }

    return () => {
      cancelled = true;
      worker?.terminate();
    };
  }, []);

  return ready;
}

/** Which way the camera faces, each frame. */
const facing = new Vector3();

/** The haze's shares in shadow and in the sun, by the march (hazeShadow). */
function walkedHaze(view: Parameters<typeof hazeShadow>[0]) {
  const walked = hazeShadow(view);

  return { lost: walked.r, lit: walked.g };
}

/**
 * Sets the layers to the weather's (./layers.ts). Not `shown`, the sky's no
 * less overcast, but there's no cloud to see.
 */
function applyConditions(
  conditions: Conditions,
  shown: boolean,
  low: CloudLayerUniforms,
  mid: CloudLayerUniforms,
  cirrus: CloudLayerUniforms
) {
  const shapes = shapesFor(conditions, shown);

  overcast.value = shapes.overcast;
  deckLid.value = shown ? shapes.lid : 0;
  low.shape.value.set(...shapes.low);
  mid.shape.value.set(...shapes.mid);
  cirrus.shape.value.set(...shapes.cirrus);
}

/**
 * Renders the scene, then volumetric clouds and their rain over it at reduced
 * resolution, and composites them, then the raindrops near the camera over
 * that. Takes over the frame from react-three-fiber. `night` (0..1) makes
 * lights glow, under the clouds. `hidden` leaves the cloud and rain out, the
 * light still as dull as the cover makes it, for looking down through them.
 * With `gauges` or the `radar`'s scans, the rain's where and as hard as
 * they measure it (./rainField.ts), whatever the forecast says; without,
 * it's the forecast's.
 * With what the satellite `seen`, the cloud's where it saw it
 * (./cloudField.ts).
 */
export function Clouds({
  conditions: forecast,
  gauges = null,
  radar = null,
  seen = null,
  quality,
  night = 0,
  hidden = false,
}: {
  conditions: Conditions;
  gauges?: PlacedGauge[] | null;
  radar?: RadarRates[] | null;
  seen?: SeenClouds | null;
  quality: CloudQuality;
  night?: number;
  hidden?: boolean;
}) {
  const renderer = useRenderer();
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  // Drawing every frame it can, not ticking over while it's hidden.
  const flatOut = useThree((state) => state.frameloop === "always");
  const noiseReady = useCloudNoise();
  const governor = useMemo(createGovernor, []);

  const rain = useMemo(createRainUniforms, []);

  // A shared texture too; its pull fades as the scan ages.
  useEffect(() => {
    if (!seen) {
      setCloudField(null);

      return;
    }

    setCloudField(seen, sceneNow() - seen.time);

    const timer = setInterval(() => {
      cloudField.pull.value = pullFor(sceneNow() - seen.time);
    }, 60_000);

    return () => clearInterval(timer);
  }, [seen]);

  // The field's a shared texture, filled as the gauges and the radar's
  // scans change. Showers with no scans to follow drift on the wind aloft.
  const { speed: aloft, direction: aloftFrom } = forecast.windAloft;

  const filled = useMemo(() => {
    const [x, z] = windVector(aloft, aloftFrom);

    return {
      hardest: setRainField(
        gauges,
        radar && { scans: radar, now: sceneNow(), drift: [x, z] }
      ),
    };
  }, [gauges, radar, aloft, aloftFrom]);

  // Between scans the radar's showers drift on, a little at a time: the
  // hardest rate changes as they cross the map's edge.
  const [drifted, setDrifted] = useState<{
    of: typeof filled;
    hardest: number | null;
  } | null>(null);

  useEffect(() => {
    if (!radar) return;

    const timer = setInterval(() => {
      const hardest = stepRainField(sceneNow());

      setDrifted((last) =>
        last?.of === filled && last.hardest === hardest
          ? last
          : { of: filled, hardest }
      );
    }, RAIN_STEP);

    return () => clearInterval(timer);
  }, [filled, radar]);

  const measured = drifted?.of === filled ? drifted.hardest : filled.hardest;

  const conditions = useMemo(
    () =>
      measured === null ? forecast : { ...forecast, precipitation: measured },
    [forecast, measured]
  );

  useEffect(() => {
    applyConditions(conditions, !hidden, layers.low, layers.mid, layers.cirrus);
    applyRain(hidden ? { ...conditions, precipitation: 0 } : conditions, rain);
    rainField.deck.value = !hidden && measured ? 1 : 0;
  }, [conditions, rain, hidden, measured]);

  const raining = !hidden && conditions.precipitation > 0;
  const overlaid = useOverClouds();

  // Through dusk only the strength moves; the passes change at its ends.
  const dark = night > 0;
  useEffect(() => {
    setNightGlow(night);
  }, [night]);

  // The city's glow in the haze, from the haze's volume (see skyglow).
  const inAir = useMemo(() => !switchedOff("airglow"), []);

  const { scenePass, pipeline, glow, history, drops, tv, volume, sunMap } =
    useMemo(() => {
      const pipeline = new RenderPipeline(renderer);
      // Tone mapped and dithered by hand, as its last node (see dithered).
      pipeline.outputColorTransform = false;

      // The render targets its nodes draw into, freed with it (../owned.ts).
      const owned = ownedTargets();
      const { keep } = owned;
      const dispose = pipeline.dispose.bind(pipeline);

      pipeline.dispose = () => {
        dispose();
        owned.dispose();
      };

      const scenePass = keep(pass(scene, camera));

      const webgpu = isWebGPU(renderer);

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

      const depth = scenePass.getTextureNode("depth");
      const output = scenePass.getTextureNode("output");
      const glow = nightGlow(output, dark);

      // What's drawn over the clouds (../overClouds.ts), last: in front of
      // them, but with no depth of its own for them to stop at.
      let lay = (under) => under;

      setOverCloudsDepth(scenePass.getTexture("depth"));

      if (overlaid) {
        const above = overCloudsPass(camera, keep);

        lay = (under) =>
          vec4(under.rgb.mul(above.a.oneMinus()).add(above.rgb), 1);
      }

      // Bent where a quake's wave is passing.
      const displacement = overlayPass(exhaustScene, camera, keep, 0.5)();
      const heat = displacement.xy.sub(displacement.z).mul(3.2).div(screenSize);
      const seen = output.sample(quakeWarp(depth, camera).add(heat));
      const color = glow ? seen.add(glow) : seen;

      if (!noiseReady || switchedOff("clouds")) {
        const tv = tvScreen(lay(depthOfField(color, depth, keep)));
        pipeline.outputNode = shown(tv.node);

        return {
          scenePass,
          pipeline,
          glow,
          history: null,
          drops: null,
          tv,
          volume: null,
          sunMap: null,
        };
      }

      const offset = uniform(0);
      const accumulated = !switchedOff("cloudhistory");

      // A quarter of the march's pixels a frame, the rest kept from the
      // history: which of each four, set by the history as it goes.
      const sub =
        accumulated && !switchedOff("cloudquarter")
          ? uniform(new Vector2())
          : null;

      // The cloud toward the sun, worked out ahead where there's compute to
      // (?off=sunmap marches it, as the WebGL fallback does).
      const sunMap =
        webgpu && SUN_MAP
          ? createSunDepth(
              quality.lightSteps,
              renderer.hasFeature("float32-filterable")
            )
          : null;

      const cloudNode = createCloudNode({
        depth: scenePass.getTextureNode("depth"),
        cameraPosition: uniform(camera.position),
        cameraWorld: uniform(camera.matrixWorld),
        projectionInverse: uniform(camera.projectionMatrixInverse),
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
            (quality.resolutionScale / renderer.getPixelRatio()) *
            (sub ? 0.5 : 1),
          count: 2,
        })
      );

      // The second attachment only stores cloud distance and room.
      const distance = clouds.renderTarget!.textures[1];
      distance.format = RGFormat;

      const history = accumulated
        ? cloudHistory(clouds, texture(distance), camera, offset, sub)
        : null;

      // The haze in the clouds' shadows goes dark, before they're laid over.
      const eye = {
        cameraPosition: uniform(camera.position),
        cameraWorld: uniform(camera.matrixWorld),
        projectionInverse: uniform(camera.projectionMatrixInverse),
      };

      // From a volume over the view where there's compute to fill it
      // (?off=froxels for the march it replaced, as the WebGL fallback has).
      const volume =
        webgpu && !switchedOff("hazeshadow") && !switchedOff("froxels")
          ? createHazeVolume(eye)
          : null;

      const air = volume?.sample(depth);

      const shaded: typeof color.rgb = switchedOff("hazeshadow")
        ? color.rgb
        : shadedHaze(
            color.rgb,
            air && volume
              ? { ...air, rays: volume.rays }
              : walkedHaze({
                  depth,
                  ...eye,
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
      // what they last drew read (./clearSky.ts); the history's told in
      // the frame.
      for (const drawn of [clouds, soft]) {
        const draw = drawn.updateBefore.bind(drawn);

        drawn.updateBefore = (frame) => {
          if (skyMarched.value > 0) draw(frame);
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

      // Keep the scene and haze outside the branch so both the lens and
      // the final shader emit them once. Only read the cloud layer when drawn.
      const picture = Fn(() => {
        const base = lit.toVar();
        const sky = soft.getTextureNode().sample(screenUV.add(heat));
        const cloudy = base.mul(sky.a).add(sky.rgb);
        const visible = cloudsSeen.mul(skyMarched).greaterThan(0);

        return vec4(select(visible, mix(base, cloudy, cloudsSeen), base), 1);
      })();

      const composite: any = depthOfField(picture, depth, keep);

      // Water on the lens over everything (?off=wetlens for none). What it
      // bends into view is blurred anyway, so that goes without the depth of
      // field (and glow). It dries off after the rain's stopped.
      const over = (under, layer) =>
        under.mul(layer.a.oneMinus()).add(layer.rgb);

      const behind = (uv) => {
        const sky = select(
          skyMarched.greaterThan(0),
          settled.sample(uv),
          vec4(0, 0, 0, 1)
        );

        return output.sample(uv).rgb.mul(sky.a).add(sky.rgb);
      };

      if (!raining) {
        const tv = tvScreen(wetLens(lay(composite), behind));
        pipeline.outputNode = shown(tv.node);

        return {
          scenePass,
          pipeline,
          glow,
          history,
          drops: null,
          tv,
          volume,
          sunMap,
        };
      }

      // Drops go over the clouds: from under them, they're in front.
      const drops = createDrops({
        weather: cloudNoise.weather,
        low: layers.low,
        rain,
        sceneDepth: scenePass.getTextureNode("depth"),
        count: quality.drops,
      });

      const rainScene = new Scene();
      rainScene.add(drops);

      // Drops test the scene depth themselves. Above the cloud base
      // skip both the streak pass and its reads through the wet lens.
      const streaks = overlayPass(rainScene, camera, keep);

      const tv = tvScreen(
        wetLens(vec4(over(lay(composite).rgb, streaks()), 1), (uv) =>
          over(behind(uv), streaks(uv))
        )
      );

      pipeline.outputNode = shown(tv.node);

      return {
        scenePass,
        pipeline,
        glow,
        history,
        drops,
        tv,
        volume,
        sunMap,
      };
    }, [
      renderer,
      scene,
      camera,
      noiseReady,
      rain,
      quality,
      dark,
      raining,
      inAir,
      overlaid,
    ]);

  // For reading back what's in front of what.
  useEffect(() => {
    setSceneDepth(scenePass.getTexture("depth"));

    return () => setSceneDepth(null);
  }, [scenePass]);

  useEffect(
    () => () => {
      glowInAir.value = 0;
      pipeline.dispose();
      tv.dispose();
      glow?.dispose();
      history?.dispose();
      volume?.dispose();
      sunMap?.dispose();
      drops?.geometry.dispose();
      drops?.material.dispose();
    },
    [pipeline, tv, glow, history, drops, volume, sunMap]
  );

  useEffect(() => {
    if (!drops) return;
    drops.geometry.instanceCount = Math.round(
      quality.drops * dropFraction(conditions.precipitation)
    );
  }, [drops, quality, conditions.precipitation]);

  usePrecompile(scenePass);

  // The buildings' ambient occlusion reads the last frame's depth.
  useEffect(() => (AO ? wantLastDepth() : undefined), []);

  // Whether the clouds' passes rest, under an empty sky: a new pipeline's
  // are drawn to begin with.
  const resting = useMemo(createSkyRest, [pipeline]);

  // Whether the haze's volume is filled, and for which view: a new volume
  // starts empty.
  const haze = useMemo(
    () => ({
      view: createStillView(camera, HAZE_HELD, HAZE_TURN),
      filled: false,
    }),
    [camera, volume]
  );

  useFrame((_, delta) => {
    const { speed, direction } = conditions.windAloft;

    // Held still (?freeze), so shots of the same view can be compared.
    const held = isFrozen();

    const drift = (layer: CloudLayerUniforms, factor: number, veer = 0) => {
      if (held) return;
      const [vx, vz] = windVector(speed * factor, direction + veer);
      // Sampling at p + offset moves the pattern along -offset.
      layer.offset.value.x -= vx * delta * DRIFT_SPEED;
      layer.offset.value.y -= vz * delta * DRIFT_SPEED;
    };

    drift(layers.low, 1);
    drift(layers.mid, MID_SPEED);
    drift(layers.cirrus, CIRRUS_SPEED, CIRRUS_VEER);

    // Far enough above the cloud base there are no drops to see.
    if (drops) {
      drops.visible = camera.position.y - DROP_REACH < layers.low.shape.value.x;
    }

    // How hard it's raining on the lens. With the clouds hidden (the map)
    // there's no lens to wet.
    if (hidden) {
      dryLens();
    } else {
      const onCamera = drops
        ? rainfallAt(cloudNoise.weather, layers.low, rain, camera.position) *
          lensRain(conditions.precipitation)
        : 0;

      updateWetLens(renderer, camera, onCamera, rain, delta, held);
    }

    cloudShadowMap.update(
      renderer,
      camera.position.x,
      camera.position.z,
      delta
    );

    // With nothing in the sky for the march to draw, it and what follows it
    // rest (./clearSky.ts), and the sun's map with them.
    const clear = resting(skyEmpty(layers, rain));

    skyMarched.value = clear ? 0 : 1;

    if (history) history.resting = clear;

    if (clear) sunMap?.invalidate();
    else sunMap?.update(renderer, camera.position.x, camera.position.z);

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

    // The haze's volume, for the camera as this frame draws it: three
    // doesn't work its matrix out until the scene's drawn.
    if (volume) {
      camera.updateMatrixWorld();

      const { width, height } = scenePass.renderTarget;

      // Kept while the camera's still: it's the view's, and all that moves
      // in it is the clouds' shadow.
      if (!haze.view.stands(width, height)) {
        haze.filled = volume.update(
          renderer,
          scenePass.getTexture("depth"),
          width,
          height
        );

        if (haze.filled) haze.view.made(width, height);
      }

      glowInAir.value = haze.filled && inAir ? 1 : 0;
    } else {
      glowInAir.value = 0;
    }

    // Back to the canvas, where a precompile's left the renderer on the
    // scene's pass.
    if (precompiling()) renderer.setRenderTarget(null);

    // CPU time submitting the draw. No GPU queries or readbacks.
    const start = sampleFrame ? performance.now() : 0;
    pipeline.render();
    sampleFrame?.(delta, performance.now() - start);

    // For what reads the frame's depth in the next one (the sea).
    keepLastDepth(renderer, scenePass.renderTarget, camera);

    // And what the buildings' sky is shut off by, from it, while the frames
    // have time for it.
    if (camera instanceof PerspectiveCamera) {
      updateAO(renderer, camera, delta, governor.extras());
    }
  }, 1);

  return null;
}

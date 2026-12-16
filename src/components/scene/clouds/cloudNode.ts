import { DataTexture, type Node } from "three/webgpu";
import {
  Break,
  Fn,
  If,
  Loop,
  dot,
  exp,
  float,
  fract,
  getViewPosition,
  int,
  max,
  min,
  mix,
  normalize,
  outputStruct,
  pow,
  property,
  screenCoordinate,
  screenSize,
  screenUV,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { cloudShadowMap, sunDirection, sunIntensity } from "../environment";
import { type AirVolume, weatherAir } from "../air/composition";
import { skyOnCloud, sunThroughDeck } from "../sky/skyModel";
import { hazeColor, hazeTransmittance, phase } from "../haze";
import { cloudGlowAtNight, hazeGlowAtNight } from "../skyglow";
import {
  CloudLayerUniforms,
  COLUMN_THRESHOLD,
  columnDensity,
  deckLid,
  EXTINCTION,
  LayerColumn,
  layerColumn,
  LayerStyle,
  LOW_STYLE,
  MID_BODY_TOP,
  MID_STYLE,
  remap,
  saturate,
  skyThrough,
} from "./density";
import { rainfall, RainUniforms } from "./rain";
import { rainDeck, measuredDeck } from "./rainField";
import { switchedOff } from "../stats";
import { createSunward, SunDepth, sunSteps } from "./sunDepth";

export interface CloudQuality {
  /** Steps along the view ray. */
  steps: number;
  /** Most samples of the cloud bodies to a step, where there's cloud. */
  substeps: number;
  /** Steps toward the sun at each sample, for self-shadowing. */
  lightSteps: number;
  /** Render size relative to the canvas. */
  resolutionScale: number;
  /** Steps through the rain under the clouds. */
  rainSteps: number;
  /** Most raindrops drawn near the camera, in a downpour. */
  drops: number;
}

export const CLOUDS_DESKTOP: CloudQuality = {
  steps: 112,
  substeps: 3,
  lightSteps: 4,
  resolutionScale: 0.5,
  rainSteps: 24,
  drops: 24000,
};

export const CLOUDS_MOBILE: CloudQuality = {
  steps: 64,
  substeps: 2,
  lightSteps: 3,
  resolutionScale: 0.35,
  rainSteps: 12,
  drops: 9000,
};

const MAX_DISTANCE = 60000;
const MIN_STEP = 40;

/** Cloud fades out within this many metres of the camera. */
const NEAR_FADE = 600;

/** Step length as a fraction of distance from the camera. */
const STEP_GROWTH = 0.035;

/** The most a ray's steps grow by, stretched to reach the slab's far side. */
const MAX_GROWTH = 0.15;

/**
 * A step's samples of the cloud bodies are taken where its column's at
 * least this cloudy: under it there's next to none to find.
 */
const WORTH_SAMPLING = 0.1;

/** Rain is marched this far; haze hides it beyond. */
const RAIN_DISTANCE = 25000;

/**
 * Rain shafts are lit by what gets under the cloud: a little darker than the
 * haze around them, so they read against a bright sky and lighter than hills.
 */
const RAIN_SHADE = 0.75;

// Even above the boundary layer, distant cloud melts into the horizon.
const horizon = (at) => float(1).sub(smoothstep(15000, 85000, at).mul(0.8));

/**
 * Light scattered more than once, as octaves (Wrenninge 2013; Hillaire,
 * Frostbite 2016): each sees the sun through DEPTH^i of the optical depth,
 * gives LIGHT^i of its light, and scatters with ECCENTRICITY^i of the phase's
 * lobes. It's what keeps thick cloud bright through its body, where light
 * scattered once is spent in the first few tens of metres. Tried against the
 * sheets (scripts/shots): four octaves at 0.5 and 0.5 lit the bases from
 * below until the half-cover skies went flat; these keep their shading.
 */
const OCTAVES = 3;
const DEPTH = 0.7;
const LIGHT = 0.4;
const ECCENTRICITY = 0.5;

/**
 * The sun's radiance in the march. Phase functions integrate to 1 over the
 * sphere (isotropic ≈ 0.08), so it's big for sunlit cloud to read as white.
 */
const SUN_RADIANCE = 28;

/**
 * Of the "powder" darkening on the sunny side of dense cloud. With the
 * octaves it still earns its place: without it thin cloud came out twice as
 * bright and melted into the sky.
 */
const POWDER = 0.5;

/**
 * Droplets throw much of what they scatter almost straight on, far tighter
 * than the broad lobe has it: a lobe this narrow (its g), with this share
 * of the light, is the glow in thin cloud round the sun or the moon and the
 * bright rim on a thick one's edge (the "silver lining" lobe of Schneider's
 * Nubis). Without it cloud within 15° of the moon was no brighter than
 * cloud 30° off.
 */
const PEAK = 0.9;
const PEAK_SHARE = 0.1;

/**
 * Raymarches the cloud layers for each screen pixel, stopping at the scene
 * depth. Writes two outputs: (scattered light, transmittance), to composite
 * with scene * a + rgb; and in r, how far off what it shows is, m, in g, 1
 * where the ray's in the layers at all before it meets the scene (see
 * temporal), for a render target with two textures.
 */
export function createCloudNode({
  depth,
  cameraPosition,
  cameraWorld,
  projectionInverse,
  weather,
  low,
  mid,
  cirrus,
  rain,
  quality,
  offset = float(0),
  sub = null,
  sunMap = null,
  volume,
}: {
  depth: any;
  cameraPosition: Node<"vec3">;
  cameraWorld: Node<"mat4">;
  projectionInverse: Node<"mat4">;
  weather: DataTexture;
  low: CloudLayerUniforms;
  mid: CloudLayerUniforms;
  /** (altitude, coverage, -, -) and drift for the high sheet. */
  cirrus: CloudLayerUniforms;
  /** Falls from the low layer. */
  rain: RainUniforms;
  quality: CloudQuality;
  /**
   * Added to the start's jitter, 0..1 of a step. Changed each frame, the
   * frames average out (see temporal).
   */
  offset?: any;
  /**
   * Marching a quarter of the pixels a frame (see temporal): the target's
   * half the size each way, each of its pixels a 2×2 block of the full one's,
   * and this (a vec2 uniform of 0s and 1s) is which of the block's pixels the
   * ray goes through this frame. Null marches every pixel.
   */
  sub?: Node<"vec2"> | null;
  /**
   * The cloud toward the sun worked out ahead (./sunDepth.ts), for all but
   * the first of the march's steps toward it. Null marches them all.
   */
  sunMap?: SunDepth | null;
  volume: AirVolume | null;
}) {
  // Whether there's any cloud in each layer at all. Uniforms, so under a
  // clear sky the march, which otherwise steps through both reading the
  // maps for cloud that isn't there, is skipped outright.
  const lowCloud = low.shape.z
    .greaterThan(0)
    .or(deckLid.greaterThan(0))
    .or(measuredDeck.greaterThan(0));

  const midCloud = mid.shape.z.greaterThan(0);

  // An overcast deck closes where the satellite saw cloud.
  const lid = (xz) => (share) => max(deckLid.mul(min(share, 1)), rainDeck(xz));

  // The sky's light dimming down through a layer (skyThrough), and the mid
  // layer's shadow on the low: each off for the look before it.
  const skyShaded = !switchedOff("cloudshade");
  const midShadows = !switchedOff("cloudmidshade");
  const transport = !switchedOff("airtransport");

  /**
   * Both layers' density at p, toward the sun from a sample of a march whose
   * samples are `step` apart, m. From under the mid layer (`underMid`), the
   * low's alone: the mid's shadow comes from the shadow map, which sees all
   * of it, where a few steps toward the sun mostly stop short.
   */
  const sunwardDensity = createSunward(low, mid, midShadows);

  // A step is hundreds of metres long far off, and cloud that thick is
  // opaque: one sample to a step finds a small cloud, or a big one's edge,
  // some frames and not others, and it flickers however the frames are
  // averaged. So the step's stretch of ray gets several samples. Only of
  // the 3D noise, though: the 2D maps are read at a mip as coarse as the
  // step, so once a step (the layer's column) does for all of them.
  const substeps = switchedOff("cloudsteps") ? 1 : quality.substeps;

  const layers: [CloudLayerUniforms, LayerStyle, any, boolean][] = [
    [low, LOW_STYLE, lowCloud, true],
    [mid, MID_STYLE, midCloud, false],
  ];

  /**
   * Each layer's column at p, the middle of a stretch of ray `step` long
   * along `direction`: read if any of the stretch is within the layer.
   */
  const columnsAt = (p, direction, step): LayerColumn[] =>
    layers.map(([layer, style, when, lidded]) => {
      const column = {
        cloudiness: float(0).toVar(),
        closing: float(0).toVar(),
        warp: vec2(0).toVar(),
      };

      const climb = direction.y.mul(step).mul(0.5).abs();

      // Keep the full slab for ray spacing and test the entire step.
      const top = lidded
        ? layer.shape.y
        : mix(layer.shape.x, layer.shape.y, MID_BODY_TOP);

      const reaches = p.y
        .add(climb)
        .greaterThan(layer.shape.x)
        .and(p.y.sub(climb).lessThan(top));

      If(when.and(reaches), () => {
        const read = layerColumn(p.xz, layer, style, {
          lid: lidded ? lid(p.xz) : null,
          step,
        });

        column.cloudiness.assign(read.cloudiness);
        column.closing.assign(read.closing);
        column.warp.assign(read.warp);
      });

      return column;
    });

  /** Both layers' density at p, of their columns. */
  const densityOf = (p, columns: LayerColumn[]) =>
    layers
      .map<Node<"float">>(([layer, style, , lidded], i) =>
        columnDensity(p, layer, style, columns[i], lidded)
      )
      .reduce((sum, each) => sum.add(each));

  /** How far up a layer p is: 0 at its base, 1 at its top. */
  const heightIn = ({ shape }: CloudLayerUniforms, p) =>
    p.y.sub(shape.x).div(shape.y.sub(shape.x));

  // Set by the march, written to the second output: how far off what it
  // shows is, and whether there's any room for cloud before the scene.
  const distance = property("float", "cloudDistance");
  const room = property("float", "cloudRoom");

  const march = Fn(() => {
    // Where on screen the ray goes: through this pixel, or through this
    // frame's pixel of the block of the full target it stands for.
    const at = sub
      ? screenCoordinate.xy
          .floor()
          .mul(2)
          .add(sub)
          .add(0.5)
          .div(screenSize.mul(2))
      : screenUV;

    // Ray from the camera through this pixel, as far as the scene goes.
    const sceneDepth = depth.sample(at).r;
    const view = getViewPosition(at, sceneDepth, projectionInverse);
    const world = cameraWorld.mul(vec4(view, 1)).xyz;
    const toScene = world.sub(cameraPosition);
    const direction = normalize(toScene);
    const sky = sceneDepth.greaterThanEqual(0.99999);
    const sceneDistance = sky.select(float(MAX_DISTANCE), toScene.length());

    // Clip the ray to the slab holding the volumetric layers.
    const bottom = min(low.shape.x, mid.shape.x);
    const top = max(low.shape.y, mid.shape.y);

    const safeY = direction.y
      .abs()
      .lessThan(1e-4)
      .select(float(1e-4), direction.y);

    const tBottom = bottom.sub(cameraPosition.y).div(safeY);
    const tTop = top.sub(cameraPosition.y).div(safeY);
    const tNear = max(min(tBottom, tTop), 0);
    const tFar = min(max(tBottom, tTop), min(sceneDistance, MAX_DISTANCE));

    const scattered = vec3(0).toVar();
    const transmittance = float(1).toVar();
    const air = transport && weatherAir(cameraPosition, direction, at, volume);
    const firstHit = !transport && float(-1).toVar();
    // Distance into the cloud, weighted by how much each step shows.
    const depthSum = float(0).toVar();

    // Interleaved gradient noise jitters the start to trade banding for grain.
    // By the target's own pixels, a quarter march's too: the noise is even
    // over neighbours a pixel apart, not two.
    const jitter = fract(
      dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))
        .mul(52.9829189)
        .add(offset)
    );

    const cosine = dot(direction, sunDirection);

    // Broad forward lobe, gentle back lobe, and the narrow peak for the
    // glow round the light and silver linings.
    const peaked = !switchedOff("cloudpeak");

    const lobes = (scale: number) => {
      const broad = mix(
        phase(cosine, 0.6 * scale),
        phase(cosine, -0.25 * scale),
        0.35
      );

      return peaked
        ? mix(broad, phase(cosine, PEAK * scale), PEAK_SHARE)
        : broad;
    };

    const cloudPhase = lobes(1);
    const scattering = !switchedOff("cloudoctaves");
    // The sun march's samples as they were: at stride·(i + ½), out past the
    // stretches they stood for (to 1120 m for 600 m of depth).
    const steps = sunSteps(quality.lightSteps, switchedOff("cloudsunmarch"));

    // Each octave's phase, by its share of the light: the same for the whole
    // ray, so worked out once. Their sum is scaled to the light scattered
    // once, so thin cloud, which every octave sees straight through, is as
    // bright as it was from every angle; only thick cloud gains.
    const shares = Array.from({ length: OCTAVES }, (_, i) =>
      lobes(ECCENTRICITY ** i).mul(LIGHT ** i)
    );

    const total = shares.reduce((sum: any, share) => sum.add(share), float(0));

    const octaves = scattering
      ? shares.map((share) => share.mul(cloudPhase).div(total).toVar())
      : [];

    const sunLight = sunIntensity.mul(SUN_RADIANCE);

    If(tFar.greaterThan(tNear).and(lowCloud.or(midCloud)), () => {
      // Steps grow with distance: fine near the camera, coarse far away
      // where haze hides the difference.
      // With the camera inside the layers a ray starts at 0, and the steps
      // run out short of the far cloud: a third of them go at MIN_STEP to
      // the first kilometre, and mobile's 64 got ~4 km. Where they'd fall
      // short the ray's steps grow faster, as much as reaches tFar: past
      // `flat` (where MIN_STEP stops binding) each multiplies t by
      // 1 + growth. Worked out at STEP_GROWTH's `flat`, it errs long.
      const flat = MIN_STEP / STEP_GROWTH;
      const from = max(tNear, flat);
      const flatSteps = max(float(flat).sub(tNear), 0).div(MIN_STEP);
      const left = max(float(quality.steps - 1).sub(flatSteps), 1);

      const growth = switchedOff("cloudreach")
        ? float(STEP_GROWTH)
        : pow(tFar.div(from), float(1).div(left))
            .sub(1)
            .clamp(STEP_GROWTH, MAX_GROWTH)
            .toVar();

      const stepFor = (distance) => max(distance.mul(growth), MIN_STEP);
      const t = tNear.toVar();
      const dt = stepFor(tNear).toVar();
      t.addAssign(dt.mul(jitter));

      // Optical depth toward the sun, sampled at the middle of each
      // stretch along the light ray.
      const directAt = (p) => {
        const toSun = float(0).toVar();
        const throughMid = float(1).toVar();
        const underMid = p.y.lessThan(mid.shape.x);

        const toward = ({ along, stride }) =>
          toSun.addAssign(
            sunwardDensity(p.add(sunDirection.mul(along)), dt, underMid).mul(
              stride
            )
          );

        if (sunMap && steps.length > 1) {
          // The first here, the rest from the map where there's map.
          toward(steps[0]);
          const { inside, depth } = sunMap.read(p);

          If(inside, () => {
            toSun.addAssign(depth);
          }).Else(() => {
            for (const each of steps.slice(1)) toward(each);
          });
        } else {
          for (const each of steps) toward(each);
        }

        // As on the ground: all of its shadow (../cloudLight.ts).
        if (midShadows) {
          If(midCloud.and(underMid), () => {
            throughMid.assign(cloudShadowMap.sampleMid(p));
          });
        }

        // The sun through the cloud, scattered once or in octaves.
        const sunward = scattering
          ? octaves.reduce(
              (sum: any, octave, i) =>
                sum.add(octave.mul(exp(toSun.mul(-EXTINCTION * DEPTH ** i)))),
              float(0)
            )
          : exp(toSun.mul(-EXTINCTION)).mul(cloudPhase);

        // Dark edges on the sunny side of dense cloud ("powder").
        const powder = float(1).sub(exp(toSun.mul(-EXTINCTION * 2)));

        return sunward
          .mul(mix(1, powder, POWDER))
          .mul(sunLight)
          .mul(throughMid);
      };

      // All subsamples of a step share the sunlight at its first hit.
      const first = float(-1).toVar();
      const weight = float(0).toVar();

      /** A sample at `at` along the ray, standing for `length` of it. */
      const sample = (
        at: Node<"float">,
        length: Node<"float">,
        columns: LayerColumn[]
      ) => {
        const p = cameraPosition.add(direction.mul(at));

        // Thin out right around the camera so it never sits in a white wall,
        // and toward the end of the march so the layer has no hard horizon.
        const d = densityOf(p, columns)
          .mul(smoothstep(NEAR_FADE * 0.25, NEAR_FADE, at))
          .mul(smoothstep(MAX_DISTANCE, MAX_DISTANCE * 0.6, at));

        // Not past the scene: a step's samples lie either side of it.
        If(d.greaterThan(0.001).and(at.lessThanEqual(tFar)), () => {
          If(first.lessThan(0), () => {
            first.assign(at);
          });

          // The open sky's light, brighter toward the tops: it's spent on
          // its way down through a layer, and what's under the mid layer has
          // been through that first. Under a deck, the sun scattered many
          // times through it lights the whole layer evenly, where the march
          // above sees it spent at the top: that's the deck's underside as
          // the ground under it is lit, so it isn't dimmed again (it went
          // darker than the land).
          const height = saturate(p.y.sub(bottom).div(top.sub(bottom)));

          const down = p.y
            .lessThan(low.shape.y)
            .select(
              skyThrough(low, heightIn(low, p)).mul(skyThrough(mid, 0)),
              skyThrough(mid, heightIn(mid, p))
            );

          const shade = skyShaded ? down : float(1);

          // And the sun's own light gets down through a deck the same way
          // the sky's does (sunThroughDeck).
          const ambient = skyOnCloud(height, 1.4, shade).add(
            sunThroughDeck(down)
          );

          // At night the city lights the base; it's spent a little way in.
          const below = float(1).sub(height);

          const luminance = ambient.add(
            cloudGlowAtNight(p).mul(below.mul(below))
          );

          const sigma = d.mul(EXTINCTION);
          const step = exp(sigma.mul(length).negate());
          // Energy-conserving: light scattered over the step, attenuated.
          const shown = float(1).sub(step).mul(transmittance).toVar();

          const visible = air ? air.contribute(at, shown, horizon(at)) : shown;

          // Haze dims the shared sunlight and the ambient equally. Keep
          // the geometric coverage for reprojection and the next sample.
          weight.addAssign(visible);
          scattered.addAssign(luminance.mul(visible));
          depthSum.addAssign(at.mul(shown));
          transmittance.mulAssign(step);
        });
      };

      Loop(quality.steps, () => {
        If(t.greaterThan(tFar).or(transmittance.lessThan(0.01)), () => {
          Break();
        });

        first.assign(-1);
        weight.assign(0);

        const columns = columnsAt(
          cameraPosition.add(direction.mul(t)),
          direction,
          dt
        );

        if (substeps === 1) {
          sample(t, dt, columns);
        } else {
          // Height only reduces cloudiness in fill(). Only the low layer
          // can close into a deck. When neither can contribute, advance
          // exactly as usual without entering the subsample loop.
          const cover = max(columns[0].cloudiness, columns[1].cloudiness);

          If(
            max(cover, columns[0].closing).greaterThan(COLUMN_THRESHOLD),
            () => {
              const cloudy = cover.greaterThan(WORTH_SAMPLING);

              const count = int(
                cloudy.select(dt.div(MIN_STEP).floor().clamp(1, substeps), 1)
              ).toVar();

              const part = dt.div(float(count)).toVar();
              const start = t.sub(dt.mul(0.5)).toVar();

              // Spread evenly over the step's stretch, the column in its middle.
              // SAFETY: a loop within a loop needs its own variable's name,
              // which LoopNode takes and its types leave out.
              const each: any = {
                start: int(0),
                end: count,
                type: "int",
                condition: "<",
                name: "s",
              };

              Loop(each, ({ s }: any) => {
                sample(start.add(part.mul(float(s).add(0.5))), part, columns);
              });
            }
          );
        }

        if (firstHit) {
          If(firstHit.lessThan(0), () => {
            firstHit.assign(first);
          });
        }

        // Neighbouring rays hit cloud on different subsamples. Do the
        // sun march together after the loop, weighted by the sum of
        // this step's contributions to the visible cloud.
        If(first.greaterThanEqual(0).and(sunIntensity.greaterThan(0)), () => {
          const p = cameraPosition.add(direction.mul(first));
          scattered.addAssign(vec3(directAt(p).mul(weight)));
        });

        t.addAssign(dt);
        dt.assign(stepFor(t));
      });
    });

    const cloudOpacity = float(1).sub(transmittance).toVar();
    // Where there's no cloud to speak of: the scene, or the cirrus.
    const behind = sceneDistance.toVar();

    // Cirrus: a thin textured sheet high above, behind everything else.
    const cirrusHeight = cirrus.shape.x;
    If(
      sky
        .and(direction.y.greaterThan(0.01))
        .and(cirrusHeight.greaterThan(cameraPosition.y))
        .and(cirrus.shape.y.greaterThan(0)),
      () => {
        const tc = cirrusHeight.sub(cameraPosition.y).div(direction.y);
        const pc = cameraPosition.add(direction.mul(tc));
        behind.assign(min(tc, MAX_DISTANCE));
        // Stretched along the wind for streaks.
        const uv = pc.xz.add(cirrus.offset).div(vec2(70000, 22000));
        const streaks = texture(weather, uv).g;
        const wisps = texture(weather, uv.mul(5.3)).r;

        const amount = saturate(
          remap(
            streaks.mul(0.7).add(wisps.mul(0.3)),
            float(1).sub(cirrus.shape.y),
            float(1),
            float(0),
            float(1)
          )
        ).mul(0.55);

        // Thin, so scattered once: the octaves' light isn't in it.
        const forward = peaked
          ? mix(phase(cosine, 0.5), phase(cosine, PEAK), PEAK_SHARE)
          : phase(cosine, 0.5);

        const lum = vec3(
          forward.mul(sunIntensity.mul(SUN_RADIANCE)).mul(0.5)
        ).add(skyOnCloud(0, 1.6));

        // Fade toward the horizon, where the sheet is very far away.
        const fadeOut = smoothstep(0.01, 0.15, direction.y);
        const alpha = amount.mul(fadeOut);
        const shown = alpha.mul(transmittance);

        const visible = air ? air.contribute(tc, shown) : shown;

        scattered.addAssign(lum.mul(visible));
        transmittance.mulAssign(float(1).sub(alpha));
      }
    );

    if (air) {
      scattered.addAssign(air.light());
    } else if (firstHit) {
      // ?off=airtransport compares against the old single cloud distance.
      If(firstHit.greaterThan(0), () => {
        const hit = cameraPosition.add(direction.mul(firstHit));

        const clear = hazeTransmittance(cameraPosition, hit).mul(
          horizon(firstHit)
        );

        const haze = hazeColor(direction).add(
          hazeGlowAtNight(cameraPosition, hit)
        );

        scattered.assign(
          scattered
            .mul(clear)
            .add(haze.mul(clear.oneMinus()).mul(transmittance.oneMinus()))
        );
      });
    }

    // Rain shafts, from the low cloud's base down to the sea or the ground.
    // Samples bunch toward the camera, where the shafts are big on screen.
    If(rain.extinction.greaterThan(0), () => {
      const tBase = low.shape.x.sub(cameraPosition.y).div(safeY);
      const tSea = cameraPosition.y.negate().div(safeY);
      const r0 = max(min(tBase, tSea), 0);
      const r1 = min(max(tBase, tSea), min(sceneDistance, RAIN_DISTANCE));

      If(r1.greaterThan(r0), () => {
        const span = r1.sub(r0);

        const shaftAir =
          transport && weatherAir(cameraPosition, direction, at, volume);

        const rainThrough = float(1).toVar();
        const rainLight = float(0).toVar();
        const depth = !transport && float(0).toVar();

        Loop(quality.rainSteps, ({ i }) => {
          // t = r0 + span·u², so dt = 2·span·u·du.
          const u = float(i).add(jitter).div(quality.rainSteps);
          const t = r0.add(span.mul(u.mul(u)));
          const p = cameraPosition.add(direction.mul(t));
          const dt = span.mul(u).mul(2 / quality.rainSteps);
          const amount = rainfall(weather, low, rain, p, dt).mul(dt);

          if (shaftAir) {
            // Extinction belongs to the rain. Air changes how much light
            // reaches us from each drop, independently of that extinction.
            If(amount.greaterThan(0), () => {
              const step = exp(amount.mul(rain.extinction).negate());
              const shown = step.oneMinus().mul(rainThrough);
              rainLight.addAssign(shaftAir.contribute(t, shown));
              rainThrough.mulAssign(step);
            });
          } else if (depth) {
            depth.addAssign(amount.mul(hazeTransmittance(cameraPosition, p)));
          }
        });

        if (depth) {
          rainThrough.assign(exp(depth.mul(rain.extinction).negate()));
          rainLight.assign(rainThrough.oneMinus());
        }

        const light = hazeColor(direction).add(
          hazeGlowAtNight(cameraPosition, cameraPosition.add(direction.mul(r1)))
        );

        const body = light.mul(RAIN_SHADE).mul(rainLight);
        const shaft = shaftAir ? body.add(shaftAir.light()) : body;

        // From under the cloud the rain is in front of it; from above,
        // behind.
        const under = cameraPosition.y.lessThan(low.shape.x);
        scattered.assign(
          under.select(
            shaft.add(scattered.mul(rainThrough)),
            scattered.add(shaft.mul(transmittance))
          )
        );
        transmittance.mulAssign(rainThrough);
      });
    });

    distance.assign(
      cloudOpacity.greaterThan(0.02).select(depthSum.div(cloudOpacity), behind)
    );

    room.assign(tFar.greaterThan(tNear).select(1, 0));

    return vec4(scattered, transmittance);
  })();

  return outputStruct(march, vec4(distance, room, 0, 1));
}

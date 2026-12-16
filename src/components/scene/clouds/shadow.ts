import {
  Color,
  HalfFloatType,
  MathUtils,
  NodeMaterial,
  QuadMesh,
  RenderTarget,
  RGFormat,
  Vector2,
  WebGPURenderer,
} from "three/webgpu";
import {
  Fn,
  If,
  Loop,
  abs,
  exp,
  float,
  max,
  min,
  mix,
  normalize,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  BASE_RISE,
  CloudLayerUniforms,
  type CloudLayers,
  COLUMN_THRESHOLD,
  DECK_FLOOR,
  EXTINCTION,
  layerDensity,
  LayerStyle,
  LOW_STYLE,
  MID_BODY_TOP,
  MID_STYLE,
} from "./density";
import { cloudPull } from "./cloudField";
import { sunUnderCloud } from "../cloudLight";
import { skyMarched } from "./clearSky";
import type { RefreshSchedule } from "../stagger";
import { rainDeck } from "./rainField";

// The clouds' shadows, worked out periodically into a small map over the
// country around the camera, rather than for every pixel lit. Each texel holds
// the sun let through along its ray; a surface finds its ray by following it
// up to the map's plane.

const MAP_SIZE = 256;

/** Width of ground the map covers, m. Beyond it, haze hides the shadows. */
const EXTENT = 40000;
const TEXEL = EXTENT / MAP_SIZE;

/**
 * Seconds between redraws. Drawing the map is a pass of its own, which
 * costs more than its few texels; the clouds drift a few metres between
 * redraws, under shadows blurred over hundreds.
 */
const REFRESH = 0.2;

/**
 * Rays toward the sun, spread around each texel. Averaging their depth
 * through the cloud blurs it, so the shadow keeps a dark core and fades out
 * past the cloud's edge.
 */
const TAPS = 4;

/** How far the taps spread, as a fraction of a layer's cloud size. */
const SPREAD = 0.06;

/**
 * Samples along each tap's ray through a layer, staggered between taps so
 * together they cover the depth of the layer.
 */
const LOW_SAMPLES = 4;
const MID_SAMPLES = 3;

// The staggered rays together sample the centres of evenly spaced
// intervals. Average the minimum density of a full deck at those heights.
const count = TAPS * LOW_SAMPLES;

const deckMean =
  Array.from({ length: count }, (_, i) => {
    const h = (i + 0.5) / count;
    const base = MathUtils.smoothstep(h, 0, BASE_RISE);
    const top = MathUtils.smoothstep(1 - h, 0, 1 - LOW_STYLE.flatTop);

    return DECK_FLOOR * base * top;
  }).reduce((sum, each) => sum + each, 0) / count;

/**
 * Less than the clouds' own erosion (0.5 on average), so a shadow spreads a
 * little wider than its cloud.
 */
const EROSION = 0.3;

/**
 * A map of the sun let through the clouds (1 clear, 0 shadowed), toward
 * `toSun`. `sample` reads it at a world position; `update` redraws it around
 * a point every so often, which Clouds calls each frame as they drift.
 * With the light under cloud worked out (../cloudLight.ts) an overcast
 * deck's in it, closed as the march closes it; before that it was left out
 * (see cloudShadow in environment).
 */
export function createCloudShadowMap(toSun, cloudLayers: CloudLayers) {
  const target = new RenderTarget(MAP_SIZE, MAP_SIZE, {
    type: HalfFloatType,
    format: RGFormat,
    depthBuffer: false,
  });

  const centre = uniform(new Vector2());
  // Keeps the slant through a layer finite as the sun sets; by then its
  // light has faded out anyway.
  const ray = normalize(vec3(toSun.x, max(toSun.y, 0.05), toSun.z));
  // The map lies halfway up the low layer.
  const { low, mid, deckLid, measuredDeck } = cloudLayers;
  const plane = low.shape.x.add(low.shape.y).mul(0.5);
  // Across the ground per metre climbed along the ray.
  const slope = ray.xz.div(ray.y);

  const lid = (xz) => (share) => max(deckLid.mul(min(share, 1)), rainDeck(xz));

  // Past the map's edge the sun's taken as it is over the whole sky.
  const beyond = sunUnderCloud;

  /** Depth through a layer along the ray crossing the plane at c. */
  const transmittance = (
    c,
    layer: CloudLayerUniforms,
    style: LayerStyle,
    samples: number
  ) => {
    const base = layer.shape.x;
    const dy = layer.shape.y.sub(base).div(samples);
    const spread = style.scale * SPREAD;
    const depth = float(0).toVar();

    for (let tap = 0; tap < TAPS; tap++) {
      const angle = ((tap + 0.5) / TAPS) * Math.PI * 2;
      const stagger = (tap + 0.5) / TAPS;

      const origin = c.add(
        vec2(Math.cos(angle) * spread, Math.sin(angle) * spread)
      );

      // At height (i + stagger) / samples. Omit empty samples at the
      // top while preserving each ray's original spacing and weight.
      const count =
        layer === mid ? Math.ceil(MID_BODY_TOP * samples - stagger) : samples;

      Loop(count, ({ i }) => {
        const y = base.add(dy.mul(float(i).add(stagger)));
        const xz = origin.add(slope.mul(y.sub(plane)));
        const q = vec3(xz.x, y, xz.y);
        depth.addAssign(
          layerDensity(q, layer, style, {
            cheap: true,
            erosion: EROSION,
            // The deck over measured rain shades what's under it, and
            // an overcast's where the satellite saw cloud.
            lid: layer === low ? lid(xz) : null,
          })
        );
      });
    }

    // Each sample stands for dy of height, dy / ray.y of ray.
    return exp(depth.mul(dy.div(ray.y)).div(TAPS).mul(-EXTINCTION));
  };

  const through = (
    c,
    layer: CloudLayerUniforms,
    style: LayerStyle,
    samples: number
  ) => {
    const light = float(1).toVar();
    const covered = layer.shape.z.greaterThan(0);

    const present =
      layer === low
        ? covered.or(deckLid.greaterThan(0)).or(measuredDeck.greaterThan(0))
        : covered;

    If(present, () => {
      const trace = () => {
        light.assign(transmittance(c, layer, style, samples));
      };

      if (layer === mid) {
        trace();

        return;
      }

      // Even a clear satellite cell retains 1 - pull of the deck.
      // Rain can only thicken it. Beyond optical depth 17.5 the light
      // rounds to zero in RG16F (exp(-17.5) < 2^-25).
      const closure = deckLid.mul(cloudPull.oneMinus());

      const depth = layer.shape.y
        .sub(layer.shape.x)
        .mul(layer.shape.w)
        .mul(closure)
        .mul(deckMean * EXTINCTION);

      const opaque = closure
        .greaterThan(COLUMN_THRESHOLD)
        .and(depth.greaterThan(ray.y.mul(17.5)));

      If(opaque, () => {
        light.assign(0);
      }).Else(trace);
    });

    return light;
  };

  // Low and mid layers apart, so ground up in the low cloud can be spared
  // its shadow.
  const material = new NodeMaterial();
  material.fragmentNode = Fn(() => {
    const c = centre.add(uv().sub(0.5).mul(EXTENT));

    return vec4(
      through(c, low, LOW_STYLE, LOW_SAMPLES),
      through(c, mid, MID_STYLE, MID_SAMPLES),
      0,
      1
    );
  })();
  const quad = new QuadMesh(material);
  let sinceDrawn = Infinity;
  const clearColor = new Color();
  let cleared = false;

  /**
   * The map where p's ray to the sun crosses its plane, and how far past
   * its edge that is (0 within, 1 beyond). This map has one level. Name
   * it explicitly since a cloud march or a wall facing away from the
   * light can skip the read on neighbouring pixels.
   */
  const read = (p) => {
    const crossing = p.xz.add(slope.mul(plane.sub(p.y)));
    const at = crossing.sub(centre).div(EXTENT).add(0.5);
    const edge = max(abs(at.x.sub(0.5)), abs(at.y.sub(0.5)));
    const map = texture(target.texture, at).level(float(0));

    return {
      map,
      past: smoothstep(0.4, 0.5, edge),
    };
  };

  return {
    dispose() {
      material.dispose();
      target.dispose();
    },
    sample(p) {
      const { map, past } = read(p);
      // Ground above the low cloud's base is partly or wholly over it.
      const under = mix(1, map.r, smoothstep(low.shape.y, low.shape.x, p.y));

      // When the march rests the map is white. Only skip the lookup if
      // the light beyond its edge is also full strength.
      return skyMarched
        .equal(0)
        .and(beyond.equal(1))
        .select(1, mix(under.mul(map.g), beyond, past));
    },

    /**
     * The sun let through the mid layer alone, at a point under it: for the
     * low cloud, whose own march toward the sun stops short of it.
     */
    sampleMid(p) {
      const { map, past } = read(p);

      return mix(map.g, 1, past);
    },

    update(
      renderer: WebGPURenderer,
      x: number,
      z: number,
      delta: number,
      jump: "cut" | "seek" | null,
      schedule: RefreshSchedule
    ) {
      const clear =
        low.shape.value.z <= 0 &&
        mid.shape.value.z <= 0 &&
        deckLid.value <= 0 &&
        measuredDeck.value <= 0;

      if (clear) {
        // Keep the outside-map blend centred as the camera moves.
        centre.value.set(
          Math.round(x / TEXEL) * TEXEL,
          Math.round(z / TEXEL) * TEXEL
        );

        if (cleared) return;

        // A first quad draw can be skipped during pipeline compilation.
        // Clear the target explicitly so it cannot stay black all day.
        const previous = renderer.getRenderTarget();
        const alpha = renderer.getClearAlpha();
        renderer.getClearColor(clearColor);
        renderer.setRenderTarget(target);

        try {
          renderer.setClearColor(0xffffff, 1);
          renderer.clearColor();
          cleared = true;
        } finally {
          renderer.setClearColor(clearColor, alpha);
          renderer.setRenderTarget(previous);
        }

        sinceDrawn = Infinity;

        return;
      }

      cleared = false;
      // The distant fallback or another moment's light can otherwise
      // linger across a cut while the map waits its turn.
      sinceDrawn = jump ? Infinity : sinceDrawn + delta;

      // It takes its turn among the frame's occasional work (../stagger.ts),
      // which is a frame coming at least, so it's asked for a frame ahead.
      const ahead = schedule.waits ? delta : 0;

      if (sinceDrawn + ahead < REFRESH) return;

      const reason = jump ?? (sinceDrawn === Infinity ? "first" : "drift");

      if (!schedule.ask("cloudShadow", reason)) return;
      // On whole texels, so the shadows don't crawl as the camera moves.
      centre.value.set(
        Math.round(x / TEXEL) * TEXEL,
        Math.round(z / TEXEL) * TEXEL
      );
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);

      try {
        quad.render(renderer);
        sinceDrawn = 0;
      } finally {
        renderer.setRenderTarget(previous);
      }
    },
  };
}

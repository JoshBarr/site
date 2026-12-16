import { perRenderer, rendererNode } from "../rendererResources";
import { rainFieldFor } from "./rainField";
import {
  Data3DTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  Vector2,
  Vector4,
} from "three/webgpu";
import {
  If,
  clamp,
  float,
  max,
  min,
  mix,
  smoothstep,
  texture3D,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { switchedOff } from "../stats";
import { cloudShare } from "./cloudField";
import { coverageMap, LOW_ANGLE, MID_ANGLE, turned } from "./coverage";

// What the cloud layers are made of, shared by the cloud march and the
// shadows the clouds cast on the scene.

/**
 * A cloud layer: shape is (base, top, coverage, density) in metres and 0..1;
 * offset is a drift in metres that the wind advances each frame. For cirrus,
 * shape is (altitude, coverage, -, -).
 */
function createLayerUniforms() {
  return {
    shape: uniform(new Vector4(1000, 1600, 0, 1)),
    offset: uniform(new Vector2()),
  };
}

export type CloudLayerUniforms = ReturnType<typeof createLayerUniforms>;

/** The sky's layers. Clouds keeps them current with the weather and wind. */
export const layersFor = perRenderer((renderer) => ({
  measuredDeck: rainFieldFor(renderer).deck,
  deckLid: uniform(0),
  low: createLayerUniforms(),
  mid: createLayerUniforms(),
  cirrus: createLayerUniforms(),
}));

export type CloudLayers = ReturnType<typeof layersFor>;

/**
 * 0..1, how far an overcast sky closes the low layer into an unbroken deck:
 * the sky's overcast, unless the clouds are hidden while the light isn't.
 */
export const deckLid = rendererNode((renderer) => layersFor(renderer).deckLid);

export const NOISE_SIZE = 64;
export const WEATHER_SIZE = 256;

/**
 * The bodies' noise and the detail that erodes them are each read from a
 * texture of their own, a byte a texel, not from the four-channel one they
 * come in (?off=noisesplit reads that). The march reads the bodies' at
 * points far apart, so each read is new to the GPU's texture cache, and a
 * quarter of the bytes is a quarter of what it has to fetch. Texture reads
 * were over half the march's cost: with none at all (a made-up density) it
 * fell from 0.9 to 0.37 ms. On an M1, the city view under two broken
 * layers (scripts/perf/pass.mjs, three loads each in turn, 2026-12-02):
 * 0.91 ms a march from the four-channel texture, 0.76 from these, the
 * lower in every pair. The pictures match to what two runs of the same
 * code differ by.
 */
const SPLIT = typeof location === "undefined" || !switchedOff("noisesplit");

/** The detail's three octaves (shape.g/b/a), as they're summed. */
const DETAIL_WEIGHTS = [0.625, 0.25, 0.125];

/** The detail, of a read of the four-channel noise. */
const summed = (shape) =>
  shape.g
    .mul(DETAIL_WEIGHTS[0])
    .add(shape.b.mul(DETAIL_WEIGHTS[1]))
    .add(shape.a.mul(DETAIL_WEIGHTS[2]));

function createVolume(
  data: Uint8Array,
  format: typeof RGBAFormat | typeof RedFormat
) {
  const volume = new Data3DTexture(data, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE);

  volume.format = format;
  volume.wrapS = volume.wrapT = volume.wrapR = RepeatWrapping;
  volume.minFilter = volume.magFilter = LinearFilter;
  volume.needsUpdate = true;

  return volume;
}

function createNoise() {
  const count = NOISE_SIZE ** 3;
  const bodyData = new Uint8Array(count * (SPLIT ? 1 : 4));
  const detailData = SPLIT ? new Uint8Array(count) : bodyData;
  const body = createVolume(bodyData, SPLIT ? RedFormat : RGBAFormat);
  const detail = SPLIT ? createVolume(detailData, RedFormat) : body;
  const weatherData = new Uint8Array(WEATHER_SIZE ** 2 * 2);

  const weather = new DataTexture(
    weatherData,
    WEATHER_SIZE,
    WEATHER_SIZE,
    RGFormat
  );

  weather.wrapS = weather.wrapT = RepeatWrapping;
  weather.magFilter = LinearFilter;
  weather.minFilter = LinearMipmapLinearFilter;
  weather.generateMipmaps = true;
  weather.needsUpdate = true;

  return {
    body,
    detail,
    weather,
    filled(shape: Uint8Array, map: Uint8Array) {
      weatherData.set(map);

      // Split straight from the bake or worker. Only ?off=noisesplit
      // needs the original four-channel volume after the upload.
      if (SPLIT) {
        const [g, b, a] = DETAIL_WEIGHTS;

        for (let i = 0; i < count; i++) {
          const j = i * 4;
          bodyData[i] = shape[j];
          detailData[i] = Math.round(
            shape[j + 1] * g + shape[j + 2] * b + shape[j + 3] * a
          );
        }

        detail.needsUpdate = true;
      } else {
        bodyData.set(shape);
      }

      body.needsUpdate = true;
      weather.needsUpdate = true;
    },
  };
}

/** Keep the textures' identity so materials built before loading see them fill. */
export const cloudNoise = createNoise();

/** Extinction per metre at full density. */
export const EXTINCTION = 0.035;

/**
 * Density inside a cloud, on average, of the layer's full density: what the
 * sky's light meets on its way down through one (see skyThrough).
 */
const MEAN_DENSITY = 0.5;

/** How far forward cloud droplets scatter (the phase function's g). */
const ASYMMETRY = 0.85;

/**
 * Of the sky's light on a layer's top, what's left `h` of the way up it
 * (0 its base, 1 its top). Light scattered over and over on its way down
 * falls off evenly with depth, and what comes out the bottom of a layer of
 * optical depth τ is 1 / (1 + ¾·τ·(1 − g)): a third through a thick deck,
 * most of it through a shallow or broken one, where the gaps let it by (so
 * the depth's the cover's share of a solid layer's).
 */
export function skyThrough({ shape }: CloudLayerUniforms, h) {
  const depth = shape.y
    .sub(shape.x)
    .mul(shape.w)
    .mul(min(shape.z, 1))
    .mul(EXTINCTION * MEAN_DENSITY);

  const floor = float(1).div(depth.mul(0.75 * (1 - ASYMMETRY)).add(1));

  return mix(floor, 1, clamp(h, 0, 1));
}

/**
 * The same, on the CPU, for the cloud itself and not the layer it's part
 * of: what comes out under `thickness` m of cloud at `density` of the
 * layer's full density, of the light on its top.
 */
export function throughCloud(thickness: number, density: number) {
  const depth = Math.max(thickness, 0) * density * EXTINCTION * MEAN_DENSITY;

  return 1 / (1 + 0.75 * (1 - ASYMMETRY) * depth);
}

/** Cloud body noise repeats every this many metres. */
const SHAPE_SCALE = 3200;
const DETAIL_SCALE = 520;

export const remap = (v, a, b, c, d) =>
  c.add(v.sub(a).div(b.sub(a)).mul(d.sub(c)));

export const saturate = (v) => clamp(v, 0, 1);

export interface LayerStyle {
  /** Where the top starts to taper, as a fraction of the layer's depth. */
  flatTop: number;
  /** Turn of the coverage map, radians. */
  angle: number;
  /** Size of the cloud bodies, m. */
  scale: number;
}

/** Low cloud is flatter (stratocumulus). */
export const LOW_STYLE: LayerStyle = {
  flatTop: 0.75,
  angle: LOW_ANGLE,
  scale: SHAPE_SCALE,
};

export const MID_STYLE: LayerStyle = {
  flatTop: 0.5,
  angle: MID_ANGLE,
  scale: SHAPE_SCALE * 1.37,
};

/**
 * From 79% height the mid layer's taper is at most 0.382 and its
 * cloudiness at most 0.9 × (1 - 0.45 × 0.79) < 0.581. Both decrease
 * from there, so even full body noise fails fill()'s profile test.
 * Only the low layer can close into a deck independently of that test.
 */
export const MID_BODY_TOP = 0.79;

/** Where the base is fully rounded, and the density floor of a closed deck. */
export const BASE_RISE = 0.12;
export const DECK_FLOOR = 0.5;

/**
 * What a layer holds over a point on the ground, whatever the height: the
 * part of its density that comes from the 2D maps. See layerColumn.
 */
export interface LayerColumn {
  /** 0..1, how cloudy, before it thins with height. */
  cloudiness: any;
  /** 0..1, how far the layer's closed into an unbroken deck. */
  closing: any;
  /** How far the cloud bodies are pushed about, m. */
  warp: any;
}

/**
 * A layer's column over xz. `lid` and `step` as layerDensity's. A march
 * reads it once a step and the 3D noise several times along the step
 * (columnDensity): the maps are read at a mip as coarse as the step, so they
 * hardly change along it, where the bodies do.
 */
export function layerColumn(
  xz,
  layer: CloudLayerUniforms,
  { angle, scale }: LayerStyle,
  {
    lid = null,
    step = null,
  }: { lid?: ((share: any) => any) | null; step?: any } = {}
): LayerColumn {
  const { shape, offset } = layer;

  const { broad, fine, map } = coverageMap(
    cloudNoise.weather,
    xz,
    offset,
    angle,
    step
  );

  // Coverage picks the regions that hold cloud, then fills them: low
  // cover is a few large clouds, not a scatter of small ones. The soft
  // edge would still let the map's peaks through at no cover, so the last
  // few percent fade out to clear sky. Shared out to where the satellite
  // saw cloud.
  const share = cloudShare(xz);
  const coverage = min(shape.z.mul(share), 1);

  const region = smoothstep(
    float(1).sub(coverage).sub(0.12),
    float(1).sub(coverage).add(0.12),
    map
  ).mul(saturate(coverage.mul(20)));

  return {
    cloudiness: region.mul(mix(0.55, 0.9, coverage)),
    closing: lid ? lid(share) : float(0),
    // The bodies are warped by the coverage map too, breaking up the cells.
    warp: vec2(broad.g, fine.g)
      .sub(0.5)
      .mul(scale * 0.6),
  };
}

/** A column must exceed this in cloudiness or deck closure to contribute. */
export const COLUMN_THRESHOLD = 0.01;

/**
 * Sets `density` to the layer's at p, `h` (0..1) of the way up it, given
 * its column there.
 */
function fill(
  density,
  p,
  h,
  { shape, offset }: CloudLayerUniforms,
  { flatTop, angle, scale }: LayerStyle,
  { cloudiness: whole, closing, warp }: LayerColumn,
  cheap: boolean,
  erosion: number,
  lidded: boolean
) {
  const { body: bodyNoise, detail: detailNoise } = cloudNoise;

  // Rounded bases, tapering tops.
  const profile = smoothstep(0, BASE_RISE, h).mul(smoothstep(1, flatTop, h));

  // Regions narrow with height for rounded tops rather than columns.
  const cloudiness = whole.mul(float(1).sub(h.mul(0.45)));

  const present = cloudiness
    .greaterThan(COLUMN_THRESHOLD)
    .or(closing.greaterThan(COLUMN_THRESHOLD));

  If(present, () => {
    const drifted = turned(p.xz, offset, angle).add(warp);
    const base = float(0).toVar();

    // The 3D noise is only read where it can make cloud: the body where
    // even its densest would pass, the detail where there's body to erode.
    // Most of a cloudy column is the clear air round its clouds.
    If(profile.greaterThan(float(1).sub(cloudiness)), () => {
      const body = texture3D(
        bodyNoise,
        vec3(drifted.x, p.y, drifted.y).div(scale)
      ).r;

      base.assign(
        saturate(
          remap(
            body.mul(profile),
            float(1).sub(cloudiness),
            float(1),
            float(0),
            float(1)
          )
        )
      );
    });

    const value = base.toVar();

    If(base.greaterThan(0), () => {
      // Erode more at the bottom of the cloud for wispy bases.
      const erode = (amount) =>
        saturate(
          remap(
            base,
            amount.mul(mix(0.6, 0.35, saturate(h))),
            float(1),
            float(0),
            float(1)
          )
        );

      if (!cheap) {
        const at = vec3(drifted.x, p.y, drifted.y).div(DETAIL_SCALE);

        // The three octaves summed already, or summed here.
        const detail = SPLIT
          ? texture3D(detailNoise, at).r
          : summed(texture3D(detailNoise, at));

        value.assign(erode(detail));
      } else if (erosion > 0) {
        value.assign(erode(float(erosion)));
      }
    });

    // Overcast closes the low layer into an unbroken stratus deck.
    if (lidded) {
      value.assign(
        max(value, closing.mul(profile).mul(mix(DECK_FLOOR, 0.8, base)))
      );
    }

    density.assign(value.mul(shape.w));
  });
}

/**
 * Density of one layer at p. Checks the cheap 2D coverage first and only
 * reads the 3D noise where there can be cloud. `cheap` skips the detail
 * erosion, for samples toward the sun; `erosion` then takes off that much
 * evenly instead (the detail averages 0.5), for the cloud's outline from
 * afar. `lid` (0..1) closes the layer into an unbroken deck, given the
 * share of the cover where the satellite saw cloud (./cloudField.ts). In a
 * march, `step` is how far apart its samples are, m (see coverageMap), and
 * `when` false leaves the layer out unread: a uniform, for a layer with no
 * cloud in it anywhere.
 */
export function layerDensity(
  p,
  layer: CloudLayerUniforms,
  style: LayerStyle,
  {
    lid = null,
    cheap = false,
    erosion = 0,
    step = null,
    when = null,
  }: {
    lid?: ((share: any) => any) | null;
    cheap?: boolean;
    erosion?: number;
    step?: any;
    when?: any;
  } = {}
) {
  const { shape } = layer;
  const density = float(0).toVar();
  const h = p.y.sub(shape.x).div(shape.y.sub(shape.x));
  const within = h.greaterThan(0).and(h.lessThan(1));

  If(when ? when.and(within) : within, () => {
    const column = layerColumn(p.xz, layer, style, { lid, step });

    fill(density, p, h, layer, style, column, cheap, erosion, lid !== null);
  });

  return density;
}

/**
 * layerDensity at p, of a `column` read already (layerColumn) somewhere
 * near p. `lidded` if it was read with a lid.
 */
export function columnDensity(
  p,
  layer: CloudLayerUniforms,
  style: LayerStyle,
  column: LayerColumn,
  lidded = false
) {
  const { shape } = layer;
  const density = float(0).toVar();
  const h = p.y.sub(shape.x).div(shape.y.sub(shape.x));

  If(h.greaterThan(0).and(h.lessThan(1)), () => {
    fill(density, p, h, layer, style, column, false, 0, lidded);
  });

  return density;
}

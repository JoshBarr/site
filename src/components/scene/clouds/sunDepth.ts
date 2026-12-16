import {
  ComputeNode,
  FloatType,
  HalfFloatType,
  LinearFilter,
  RedFormat,
  Storage3DTexture,
  Vector2,
  WebGPURenderer,
} from "three/webgpu";
import {
  Fn,
  abs,
  float,
  instanceIndex,
  int,
  ivec3,
  max,
  min,
  storageTexture3D,
  texture3D,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  CloudLayerUniforms,
  type CloudLayers,
  deckLid,
  layerDensity,
  LOW_STYLE,
  MID_STYLE,
} from "./density";
import { rainDeck, measuredDeck } from "./rainField";
import { bindingsFor } from "../lighting/bindings";
import { sunDirection } from "../environment";
import { track } from "../loading";
import { switchedOff } from "../stats";

// The cloud between a point in the layers and the sun, worked out ahead into
// a map rather than marched toward the sun from every sample of every ray.
// The march's sun samples double their stride each time (40, 80, 160, 320
// m): the first, a few metres off, is what lights a cloud's edge, and stays
// in the march; the rest, the cloud further on toward the sun, read the
// same at points a texel apart, and come from here. Over the country around
// the camera, in slices up through the layers; a slice a frame is made new,
// so the clouds' drift and the sun's turning are taken up a few times a
// second.

/** Texels across and along, and slices up through the layers. */
const SIZE = 256;
const SLICES = 16;

/**
 * Width of country the map covers, m: past it, the march goes on as it was.
 * 40 km (texels 156 m) gave back 0.52 ms of the city view's frame under two
 * broken layers on an M1, 20 km 0.39, with no difference to be seen at a
 * low sun (?sunmapsize= tries others).
 */
const EXTENT = (() => {
  const asked =
    typeof location === "undefined"
      ? NaN
      : Number(new URLSearchParams(location.search).get("sunmapsize"));

  return asked > 0 ? asked : 40000;
})();

const TEXEL = EXTENT / SIZE;

/**
 * The map's re-centred on the camera once it's gone this far from its
 * centre, m: drawn whole again that frame.
 */
const RECENTRE = EXTENT / 8;

/** On unless ?off=sunmap. */
export const SUN_MAP =
  typeof location !== "undefined" && !switchedOff("sunmap");

/**
 * The march's steps toward the sun: where each lies along the way, m, and
 * the stretch it stands for. `old` for their places before the sun march's
 * fix (?off=cloudsunmarch): at stride·(i + ½).
 */
export function sunSteps(count: number, old: boolean) {
  const steps: { along: number; stride: number }[] = [];
  let stride = 40;
  let reached = 0;

  for (let i = 0; i < count; i++) {
    steps.push({
      along: old ? stride * (i + 0.5) : reached + stride / 2,
      stride,
    });
    reached += stride;
    stride *= 2;
  }

  return steps;
}

/**
 * Whether there's cloud in each layer at all (uniforms), and how an
 * overcast deck closes the low one where the satellite saw cloud.
 */
function cloudIn(low: CloudLayerUniforms, mid: CloudLayerUniforms) {
  return {
    lowCloud: low.shape.z
      .greaterThan(0)
      .or(deckLid.greaterThan(0))
      .or(measuredDeck.greaterThan(0)),
    midCloud: mid.shape.z.greaterThan(0),
    lid: (xz) => (share) => max(deckLid.mul(min(share, 1)), rainDeck(xz)),
  };
}

/**
 * Both layers' density at p for the march toward the sun, its 2D maps read
 * at `step`'s mip. From under the mid layer (`underMid`) the low's alone,
 * with `midShadows`: the mid's shadow comes from the shadow map.
 */
export function createSunward(
  low: CloudLayerUniforms,
  mid: CloudLayerUniforms,
  midShadows: boolean
) {
  const { lowCloud, midCloud, lid } = cloudIn(low, mid);

  return (p, step, underMid) =>
    layerDensity(p, low, LOW_STYLE, {
      lid: lid(p.xz),
      cheap: true,
      step,
      when: lowCloud,
    }).add(
      layerDensity(p, mid, MID_STYLE, {
        cheap: true,
        step,
        when: midShadows ? midCloud.and(underMid.not()) : midCloud,
      })
    );
}

/**
 * The map, for a march that takes `lightSteps` steps toward the sun: `read`
 * has the cloud toward the sun past the first of them (optical depth, in
 * density × m) at p, and whether p's in the map at all; `update` keeps it.
 */
export function createSunDepth(
  lightSteps: number,
  filterable32: boolean,
  cloudLayers: CloudLayers
) {
  const { low, mid } = cloudLayers;
  const volume = new Storage3DTexture(SIZE, SIZE, SLICES);

  // One channel's read. A single float where 32-bit floats can be filtered
  // (half the bytes of four halves); without, r16float can't be written
  // from compute in core WebGPU, so it stays four halves.
  if (filterable32) {
    volume.format = RedFormat;
    volume.type = FloatType;
  } else {
    volume.type = HalfFloatType;
  }

  volume.magFilter = volume.minFilter = LinearFilter;
  volume.generateMipmaps = false;

  const centre = uniform(new Vector2());
  const from = uniform(0, "uint");
  const ready = uniform(0);

  // From the low layer's base to the top of whichever's higher.
  const bottom = low.shape.x;
  const top = max(low.shape.y, mid.shape.y);
  const height = max(top.sub(bottom), 1);

  const midShadows = !switchedOff("cloudmidshade");
  const sunward = createSunward(low, mid, midShadows);
  const further = sunSteps(lightSteps, switchedOff("cloudsunmarch")).slice(1);

  const build = (count: number) =>
    Fn(() => {
      const i = instanceIndex.toVar();
      const x = i.mod(SIZE).toVar();
      const z = i.div(SIZE).mod(SIZE).toVar();

      const slice = i
        .div(SIZE * SIZE)
        .add(from)
        .toVar();

      const xz = centre.add(vec2(x, z).add(0.5).div(SIZE).sub(0.5).mul(EXTENT));
      const y = bottom.add(height.mul(float(slice).add(0.5).div(SLICES)));
      const p = vec3(xz.x, y, xz.y).toVar();
      const underMid = y.lessThan(mid.shape.x);
      const depth = float(0).toVar();

      for (const { along, stride } of further) {
        const q = p.add(sunDirection.mul(along));
        depth.addAssign(sunward(q, float(TEXEL), underMid).mul(stride));
      }

      // SAFETY: a storage texture's written by cell (ivec3); the types
      // only know of reading one by where (vec3).
      storageTexture3D(
        volume,
        ivec3(int(x), int(z), int(slice)) as any,
        vec4(depth, 0, 0, 1)
      ).toStack();
    })().compute(count);

  let slice: ComputeNode | null = null;
  let whole: ComputeNode | null = null;
  let compiled: Promise<void> | null = null;
  let compiledOk = false;
  let next = 0;
  let filled = false;

  return {
    /** 1 once the map's filled: 0 has the march go on without it. */
    ready,

    /** The cloud toward the sun past the march's first step, at p. */
    read(p) {
      const at = p.xz.sub(centre).div(EXTENT).add(0.5);
      const w = p.y.sub(bottom).div(height);
      const edge = max(abs(at.x.sub(0.5)), abs(at.y.sub(0.5)));
      // Read in a march's loop: its mip can't be left to the neighbours.
      const depth = texture3D(volume, vec3(at, w)).level(float(0)).r;

      return {
        inside: ready.greaterThan(0).and(edge.lessThan(0.5 - 1 / SIZE)),
        depth,
      };
    },

    invalidate() {
      ready.value = 0;
      filled = false;
      next = 0;
    },

    update(renderer: WebGPURenderer, x: number, z: number) {
      if (bindingsFor(renderer).sunIntensity.value <= 0) {
        this.invalidate();

        return;
      }

      slice ??= build(SIZE * SIZE);
      whole ??= build(SIZE * SIZE * SLICES);

      // Compiled in the background: three dispatches a compute pass
      // whether its pipeline's ready or not (see pipelines.ts).
      if (!compiledOk) {
        compiled ??= Promise.all([
          track(renderer.compileComputeAsync(slice)),
          track(renderer.compileComputeAsync(whole)),
        ]).then(() => {
          compiledOk = true;
        });

        return;
      }

      const { value } = centre;

      if (
        !filled ||
        Math.abs(x - value.x) > RECENTRE ||
        Math.abs(z - value.y) > RECENTRE
      ) {
        value.set(Math.round(x / TEXEL) * TEXEL, Math.round(z / TEXEL) * TEXEL);
        from.value = 0;
        renderer.compute(whole);
        filled = true;
        ready.value = 1;

        return;
      }

      from.value = next;
      renderer.compute(slice);
      next = (next + 1) % SLICES;
    },

    dispose() {
      slice?.dispose();
      whole?.dispose();
      volume.dispose();
    },
  };
}

export type SunDepth = ReturnType<typeof createSunDepth>;

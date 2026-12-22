import {
  ComputeNode,
  FloatType,
  HalfFloatType,
  LinearFilter,
  Node,
  RedFormat,
  RepeatWrapping,
  Storage3DTexture,
  Vector2,
  Vector3,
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
import { computeWithFrame } from "../frame/compute";
import { track } from "../loading";
import { switchedOff } from "../stats";

// The cloud between a point in the layers and the sun, worked out ahead into
// a map rather than marched toward the sun from every sample of every ray.
// The march's sun samples double their stride each time (40, 80, 160, 320
// m): the first, a few metres off, is what lights a cloud's edge, and stays
// in the march; the rest, the cloud further on toward the sun, read the
// same at points a texel apart, and come from here. Over the country around
// the camera, in slices up through the layers; a part of a slice is made new
// each frame, so the clouds' drift and the sun's turning are taken up about
// once a second.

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
 * Frames to a slice. A whole one each frame renewed the map four times a
 * second; in that time the clouds drift a few metres, and in the second it
 * takes now a tenth of a texel or so. It saves up to 0.1 ms of a frame at
 * 2880x1408 on an M1 (2026-12-22).
 */
const PARTS = 4;

/**
 * How far the sun can turn during a pass over the map before it's taken up
 * faster, a whole slice a frame, rad: a tenth of a degree. It's a second's
 * worth when time's run at some thirty times its pace.
 */
const SUN_STILL = 0.002;

/**
 * The camera's this far from the middle of the map, m, only when it has
 * jumped: it's all drawn again that frame.
 */
const JUMP = EXTENT / 8;

/** A window of the country, by the cell at its corner. */
interface Corner {
  x: number;
  y: number;
}

/**
 * Which country the map holds while it follows the camera. Its texels stay
 * where they are on the ground, and wrap round: as the window moves on, the
 * cells it leaves behind are written over by the ones it comes to. A pass
 * over the map writes the window as it was when the pass began, so until
 * it's done, what holds good is what's in both that window and the last.
 *
 * Redrawn whole every 5 km instead, a flight had a frame 7 ms long each time.
 */
export class MapWindow {
  /** The window this pass writes, and the last one that was all written. */
  readonly corner: Corner = { x: 0, y: 0 };
  private readonly written: Corner = { x: 0, y: 0 };

  private at(x: number, z: number) {
    this.corner.x = Math.round(x / TEXEL) - SIZE / 2;
    this.corner.y = Math.round(z / TEXEL) - SIZE / 2;
  }

  /** Starts again around (x, z), m, all of it about to be written. */
  reset(x: number, z: number) {
    this.at(x, z);
    Object.assign(this.written, this.corner);
  }

  /** Starts the next pass around (x, z), the last one done. */
  advance(x: number, z: number) {
    Object.assign(this.written, this.corner);
    this.at(x, z);
  }

  /** Whether (x, z)'s too far from the window for it to catch up. */
  lost(x: number, z: number) {
    return (
      Math.abs(x - (this.corner.x + SIZE / 2) * TEXEL) > JUMP ||
      Math.abs(z - (this.corner.y + SIZE / 2) * TEXEL) > JUMP
    );
  }

  /** The middle of what holds good and half its size, m. */
  held(centre: Vector2, half: Vector2) {
    const { corner, written } = this;

    for (const axis of ["x", "y"] as const) {
      const low = Math.max(corner[axis], written[axis]);
      const high = Math.min(corner[axis], written[axis]) + SIZE;

      centre[axis] = ((low + high) / 2) * TEXEL;
      // A texel in, as the filter reads its neighbour.
      half[axis] = Math.max((high - low) / 2 - 1, 0) * TEXEL;
    }
  }
}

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
  volume.wrapS = volume.wrapT = RepeatWrapping;
  volume.generateMipmaps = false;

  const window = new MapWindow();
  const corner = uniform(new Vector2(), "ivec2");
  const centre = uniform(new Vector2());
  const half = uniform(new Vector2());
  /** The first cell to write, along, across and up. */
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
      const i = instanceIndex.add(from).toVar();
      const x = i.mod(SIZE).toVar();
      const z = i.div(SIZE).mod(SIZE).toVar();
      const slice = i.div(SIZE * SIZE).toVar();

      // The cell of the window that wraps round to this texel.
      const cellAt = (texel: Node<"uint">, corner: Node<"int">) =>
        corner.add(
          int(texel)
            .sub(corner)
            .bitAnd(SIZE - 1)
        );

      const cell = vec2(cellAt(x, corner.x), cellAt(z, corner.y));
      const xz = cell.add(0.5).mul(TEXEL);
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

  const cells = SIZE * SIZE * SLICES;

  let part: ComputeNode | null = null;
  let slice: ComputeNode | null = null;
  let whole: ComputeNode | null = null;
  let compiled: Promise<void> | null = null;
  let compiledOk = false;
  let next = 0;
  let filled = false;

  /** Where the sun was when this pass began. */
  const sun = new Vector3();

  /** Has the shader write, and the march read, where the window is now. */
  const follow = () => {
    corner.value.set(window.corner.x, window.corner.y);
    window.held(centre.value, half.value);
  };

  return {
    /** 1 once the map's filled: 0 has the march go on without it. */
    ready,

    /** The cloud toward the sun past the march's first step, at p. */
    read(p) {
      const w = p.y.sub(bottom).div(height);
      const past = abs(p.xz.sub(centre)).sub(half).toVar();

      // Read in a march's loop: its mip can't be left to the neighbours.
      const depth = texture3D(volume, vec3(p.xz.div(EXTENT), w)).level(
        float(0)
      ).r;

      return {
        inside: ready.greaterThan(0).and(max(past.x, past.y).lessThan(0)),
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

      part ??= build((SIZE * SIZE) / PARTS);
      slice ??= build(SIZE * SIZE);
      whole ??= build(cells);

      // Compiled in the background: three dispatches a compute pass
      // whether its pipeline's ready or not (see pipelines.ts).
      if (!compiledOk) {
        compiled ??= Promise.all(
          [part, slice, whole].map((pass) =>
            track(renderer.compileComputeAsync(pass))
          )
        ).then(() => {
          compiledOk = true;
        });

        return;
      }

      const light = bindingsFor(renderer).sunDirection.value;

      if (!filled || window.lost(x, z)) {
        window.reset(x, z);
        follow();
        sun.copy(light);
        from.value = 0;
        computeWithFrame(renderer, whole);
        next = cells;
        filled = true;
        ready.value = 1;

        return;
      }

      const turning = sun.distanceTo(light) > SUN_STILL;

      if (next >= cells) {
        next = 0;
        window.advance(x, z);
        follow();
        sun.copy(light);
      }

      // A slice from partway through one ends partway through another, and
      // past the last there's nothing for it to write.
      from.value = next;
      computeWithFrame(renderer, turning ? slice : part);
      next += turning ? SIZE * SIZE : (SIZE * SIZE) / PARTS;
    },

    dispose() {
      part?.dispose();
      slice?.dispose();
      whole?.dispose();
      volume.dispose();
    },
  };
}

export type SunDepth = ReturnType<typeof createSunDepth>;

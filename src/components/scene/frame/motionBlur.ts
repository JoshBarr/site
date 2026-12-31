import {
  HalfFloatType,
  Matrix4,
  type Node,
  type PerspectiveCamera,
  type RTTNode,
  type TextureNode,
} from "three/webgpu";
import {
  ceil,
  clamp,
  float,
  Fn,
  If,
  int,
  length,
  Loop,
  max,
  min,
  mix,
  rtt,
  screenSize,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

// Speed in frame heights per second. A fixed shutter time keeps the same
// sweep looking alike at 30, 60 and 120 Hz.
const START = 0.16;
const FULL = 0.48;
const SHUTTER = 1 / 32;

// Keep the samples about two pixels apart at any stretch so lights make a
// continuous streak in the smaller lens image, and a short one doesn't read
// the same texels over and over.
const APART = 2;
const PAIRS = 8;
const MAX_PIXELS = 33;

/** WebGPU clip space, with depth in [0, 1]. Only the camera has history. */
export function createMotionBlur(camera: PerspectiveCamera) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const previous = new Matrix4();
  const reproject = uniform(new Matrix4());
  const rate = uniform(0);
  let ready = false;
  let streaks: RTTNode | null = null;

  function update(delta: number, enabled: boolean) {
    rate.value = 0;

    if (ready && enabled && !reduced.matches && delta > 0 && delta < 0.1) {
      // Compose in double precision before sending to the GPU. Use today's
      // projection on both ends so lens changes alone don't cause blur.
      const transform = reproject.value.multiplyMatrices(
        previous,
        camera.matrixWorld
      );

      const m = transform.elements;

      // Skip the whole filter at rest or dollying straight toward the target.
      if (
        Math.abs(m[8]) + Math.abs(m[9]) + Math.abs(m[12]) + Math.abs(m[13]) >
        1e-7
      ) {
        transform
          .premultiply(camera.projectionMatrix)
          .multiply(camera.projectionMatrixInverse);
        rate.value = 1 / delta;
      }
    }

    previous.copy(camera.matrixWorldInverse);
    ready = true;

    // Nothing reads them at rest.
    if (streaks) streaks.autoUpdate = rate.value > 0;
  }

  /**
   * Draws the streaks only for a frame that has them, and for the first one:
   * its pipeline would otherwise be built in the middle of a fast pan.
   */
  function draws(pass: RTTNode) {
    streaks = pass;
    pass.autoUpdate = false;
  }

  return { update, draws, rate, reproject };
}

export type MotionBlur = ReturnType<typeof createMotionBlur>;

/**
 * How a surface moved since the frame before, in a picture of `size` pixels:
 * its velocity, how far apart its samples are, and how much of them shows.
 * Uses today's depth, so the orbit pivot stays sharp even when the foreground
 * and sky move in opposite directions.
 */
function travel(
  { rate, reproject }: MotionBlur,
  depth: Node<"float">,
  size: Node<"vec2">
) {
  const ndc = uv().mul(vec2(2, -2)).add(vec2(-1, 1));
  const before = reproject.mul(vec4(ndc, depth, 1)).toVar();

  const velocity = before.xy
    .div(max(before.w, 0.001))
    .sub(ndc)
    .mul(vec2(0.5, -0.5))
    .mul(rate)
    .toVar();

  const pixels = length(velocity.mul(size)).toVar();
  const speed = pixels.div(size.y);
  const shutter = min(float(SHUTTER), float(MAX_PIXELS).div(pixels));
  const reach = pixels.mul(shutter).div(2 * APART);
  const pairs = clamp(ceil(reach.sub(0.5)), 1, PAIRS).toVar();
  const samples = pairs.mul(2).add(1);

  return {
    moves: speed.greaterThan(START).and(before.w.greaterThan(0)),
    pairs,
    step: velocity.mul(shutter).div(samples),
    // The centre sample is the sharp picture's own.
    shows: smoothstep(START, FULL, speed).mul(samples.reciprocal().oneMinus()),
  };
}

/**
 * The streaks alone, less their centre sample, at the lens's own size: all
 * the samples are of its picture, so at full size four or more pixels would
 * each gather much the same ones (1.3 ms of a turning view against 0.3-0.5
 * at 2880x1408 on an M1). `scale` is that size, of the canvas's each way.
 */
export function motionStreaks(
  motion: MotionBlur,
  depth: Node<"float">,
  image: TextureNode,
  scale: number
) {
  const streaks = Fn(() => {
    const result = image.sample(uv()).level(float(0)).rgb.toVar();
    const { moves, pairs, step } = travel(motion, depth, screenSize.div(scale));

    If(moves, () => {
      const by = step.toVar();
      const sum = vec3(0).toVar();
      const tap = (at: Node<"vec2">) => image.sample(at).level(float(0)).rgb;

      Loop(
        { start: int(1), end: int(pairs), type: "int", condition: "<=" },
        ({ i }) => {
          const off = by.mul(float(i)).toVar();
          sum.addAssign(tap(uv().sub(off)).add(tap(uv().add(off))));
        }
      );

      result.assign(sum.div(pairs.mul(2)));
    });

    return vec4(result, 1);
  });

  const pass = rtt(streaks(), null, null, {
    type: HalfFloatType,
    resolutionScale: scale,
    depthBuffer: false,
  });

  pass.name = "Motion streaks";
  motion.draws(pass);

  return pass;
}

/** Lays the streaks over the sharp picture, by each pixel's own depth. */
export function blurMotion(
  motion: MotionBlur,
  color: Node<"vec4">,
  depth: Node<"float">,
  streaks: TextureNode
) {
  return Fn(() => {
    const result = color.toVar();

    If(motion.rate.greaterThan(0), () => {
      const { moves, shows } = travel(motion, depth, screenSize);

      If(moves, () => {
        const streak = streaks.sample(uv()).level(float(0)).rgb;
        result.rgb.assign(mix(result.rgb, streak, shows));
      });
    });

    return result;
  })();
}

import {
  Matrix4,
  type Node,
  type PerspectiveCamera,
  type TextureNode,
} from "three/webgpu";
import {
  float,
  Fn,
  If,
  length,
  max,
  min,
  mix,
  screenSize,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec4,
} from "three/tsl";

// Speed in frame heights per second. A fixed shutter time keeps the same
// sweep looking alike at 30, 60 and 120 Hz.
const START = 0.16;
const FULL = 0.48;
const SHUTTER = 1 / 32;

// Keep the samples about two pixels apart at full stretch so lights make a
// continuous streak in the half-size lens image. Reuse the centre sample.
const PAIRS = 8;
const SAMPLES = 2 * PAIRS + 1;
const MAX_PIXELS = 33;

/** WebGPU clip space, with depth in [0, 1]. Only the camera has history. */
export function createMotionBlur(camera: PerspectiveCamera) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const previous = new Matrix4();
  const reproject = uniform(new Matrix4());
  const rate = uniform(0);
  let ready = false;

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
  }

  return { update, rate, reproject };
}

export type MotionBlur = ReturnType<typeof createMotionBlur>;

/** Reuse the lens's colour and the final draw's existing depth lookup. */
export function blurMotion(
  { rate, reproject }: MotionBlur,
  color: Node<"vec4">,
  depth: Node<"float">,
  image: TextureNode
) {
  return Fn(() => {
    const result = color.toVar();

    If(rate.greaterThan(0), () => {
      // Find this surface in the previous view. The orbit pivot stays
      // sharp even when the foreground and sky move in opposite directions.
      const ndc = uv().mul(vec2(2, -2)).add(vec2(-1, 1));
      const before = reproject.mul(vec4(ndc, depth, 1));

      const velocity = before.xy
        .div(max(before.w, 0.001))
        .sub(ndc)
        .mul(vec2(0.5, -0.5))
        .mul(rate);

      const pixels = length(velocity.mul(screenSize));
      const speed = pixels.div(screenSize.y);

      If(speed.greaterThan(START).and(before.w.greaterThan(0)), () => {
        const shutter = min(float(SHUTTER), float(MAX_PIXELS).div(pixels));
        const step = velocity.mul(shutter).div(SAMPLES);

        const tap = (i: number) =>
          image.sample(uv().add(step.mul(i))).level(float(0)).rgb;

        let sum = result.rgb;

        for (let i = 1; i <= PAIRS; i++) sum = sum.add(tap(-i).add(tap(i)));

        result.rgb.assign(
          mix(result.rgb, sum.div(SAMPLES), smoothstep(START, FULL, speed))
        );
      });
    });

    return result;
  })();
}

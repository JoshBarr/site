import { HalfFloatType } from "three/webgpu";
import {
  abs,
  dot,
  float,
  floor,
  Fn,
  hash,
  If,
  mix,
  mx_noise_float,
  rtt,
  screenCoordinate,
  sin,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { switchedOff } from "../stats";
import { isTravelling } from "./jump";

// While the scene's travelling to another time (./jump.ts), the frame goes
// low-fi, like an old television: the picture wobbles side to side in
// bands with a jitter on every line, the colours pull apart and wash out,
// and snow and scanlines come up over it. Nothing rolls or scrolls
// vertically. Off, the frame goes straight through, and the copy of
// it the effect reads isn't drawn.

/** 0 for a clean picture, 1 for the worst of it. */
const strength = uniform(0);

/** Seconds, wrapped, for the wobble to move by. */
const time = uniform(0);

/** A new frame of snow 60 times a second, wrapped. */
const frame = uniform(0);

/** Seconds to come up and to clear. */
const RISE = 0.15;
const FALL = 0.4;

/** Smooth noise along `x`, about -1..1; `seed` picks a different line of it. */
const noise = (x, seed: number) => mx_noise_float(vec2(x, seed));

/** The frame `screen` (an rtt of it), made low-fi by `strength`. */
function distort(screen) {
  const s = strength;
  const at = uv();

  const y = at.y;

  // Wide, slow bands of sideways wobble, and a jitter on every line.
  const line = floor(y.mul(240)).add(frame.mul(1031));
  const fuzz = hash(line).sub(0.5).mul(0.004);
  const wobble = noise(y.mul(4).add(time.mul(0.9)), 3).mul(0.012);
  const x = at.x.add(wobble.add(fuzz).mul(s));

  // Red and blue pulled either way, more where it wobbles.
  const split = s.mul(0.003).add(abs(wobble).mul(0.4).mul(s));
  const red = screen.sample(vec2(x.add(split), y)).r;
  const green = screen.sample(vec2(x, y)).g;
  const blue = screen.sample(vec2(x.sub(split), y)).b;
  const picture = vec3(red, green, blue).toVar();

  // Washed out a little, as off air.
  const grey = dot(picture, vec3(0.2126, 0.7152, 0.0722));
  picture.assign(mix(picture, vec3(grey), s.mul(0.35)));

  // Snow, on the picture and over it.
  const pixel = floor(screenCoordinate.xy);

  const snow = hash(
    pixel.x.add(pixel.y.mul(4096)).add(frame.mul(7919)).mod(16_777_216)
  );

  picture.assign(
    picture.mul(snow.sub(0.5).mul(s.mul(0.6)).add(1)).add(snow.mul(s.mul(0.03)))
  );

  // Scanlines, fixed to the screen.
  const scan = sin(screenCoordinate.y.mul(Math.PI * (2 / 3)))
    .mul(0.5)
    .add(0.5);

  const shade = float(1).sub(scan.mul(0.3).mul(s));

  return vec4(picture.mul(shade), 1);
}

/**
 * The frame's last pass: `output` straight through, or while travelling,
 * a low-fi copy of it, snowy and scanlined. `update` each frame before
 * rendering; `dispose` with the pipeline.
 */
export function tvScreen(output) {
  if (switchedOff("tv")) {
    return { node: output, on: false, update() {}, dispose() {} };
  }

  const screen = rtt(output, null, null, {
    type: HalfFloatType,
    depthBuffer: false,
  });

  // A real branch on a uniform: off, the copy's never read.
  const node = Fn(() => {
    const color = vec4(0).toVar();

    If(strength.greaterThan(0), () => {
      color.assign(distort(screen));
    }).Else(() => {
      color.assign(output);
    });

    return color;
  })();

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  return {
    node,
    /** Whether any of it shows. */
    get on() {
      return strength.value > 0;
    },
    update(delta: number) {
      const on = isTravelling() && !reduced.matches;
      const target = on ? 1 : 0;
      const ease = 1 - Math.exp(-delta / (on ? RISE : FALL));

      strength.value += (target - strength.value) * ease;

      if (!on && strength.value < 0.002) strength.value = 0;

      time.value = (time.value + delta) % 1000;
      frame.value = Math.floor(performance.now() / (1000 / 60)) % 1000;
      // The copy's only drawn while it's shown.
      screen.autoUpdate = strength.value > 0;
    },
    dispose() {
      screen.dispose();
    },
  };
}

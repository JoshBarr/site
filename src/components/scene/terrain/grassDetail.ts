// Long grass from straight above, tiling: tufts of blades that rise, arch
// over and lie across each other, drawn one at a time with the highest kept.
//
// r    how light it is: dark down among the feet, light along the tips
// g/b  slope of what's on top along x and z, as 0.5 + slope / GRASS_SLOPE
// a    how much of the sky it sees, from its height

import { clamp01 } from "../noise";
import { random } from "../random";

/** Metres a side the picture covers. */
export const GRASS_PERIOD = 6;

/** The slope that's stored as a whole one. */
export const GRASS_SLOPE = 4;

/** The picture's mean tone and sky, which the shader takes as none. */
export const GRASS_TONE = 0.52;
export const GRASS_SKY = 0.69;

/** Tufts along each side, and blades in one, fewest and most. */
const TUFTS = 16;
const BLADES = [22, 90] as const;

/** Short blades between them, a square metre. */
const SWARD = 420;

/** Metres: a blade's width at its foot. */
const WIDTH = 0.021;

export function grassDetail(size: number) {
  const data = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const perMetre = size / GRASS_PERIOD;
  let seed = 0;
  const next = () => random(seed++);

  // Bare feet and dead leaf between the tufts.
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = (0.16 + 0.12 * next()) * 255;
    data[i * 4 + 1] = data[i * 4 + 2] = 128;
    data[i * 4 + 3] = 40;
  }

  const wrap = (v: number) => ((Math.floor(v) % size) + size) % size;

  function blade(
    x: number,
    z: number,
    turn: number,
    length: number,
    tone: number
  ) {
    const reach = length * (0.45 + 0.5 * next());
    const rise = length * (0.55 + 0.35 * next());
    const curl = (next() - 0.5) * 1.6;
    // Which way its face is rolled, so neighbours catch the sun differently.
    const roll = (next() - 0.5) * 1.5;
    const steps = Math.ceil(reach * perMetre * 1.4) + 2;
    let [px, pz] = [x, z];

    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const way = turn + curl * s * s;
      const [c, d] = [Math.cos(way), Math.sin(way)];
      px += (c * reach) / steps;
      pz += (d * reach) / steps;
      // Up, over, and a little down again by the tip.
      const up = rise * (1 - (1 - 1.25 * s) ** 2);
      const pitch = (rise * 2.5 * (1 - 1.25 * s)) / reach;
      const half = (WIDTH / 2) * (1 - s ** 3) * perMetre;
      const across = Math.max(Math.ceil(half), 1);

      for (let j = -across; j <= across; j++) {
        if (Math.abs(j) > half + 0.5) continue;

        const at =
          wrap(pz * perMetre + c * j) * size + wrap(px * perMetre - d * j);

        if (up <= height[at]) continue;
        height[at] = up;
        const to = at * 4;
        const lit = tone * (0.22 + 0.78 * s ** 0.8);
        // Only the tilt that shows: a blade's thin, and lit through as well.
        const along = Math.max(Math.min(pitch, 1.2), -1.2) * 0.45;
        data[to] = clamp01(lit) * 255;
        data[to + 1] =
          clamp01(0.5 + (c * along - d * roll * 0.6) / GRASS_SLOPE) * 255;
        data[to + 2] =
          clamp01(0.5 + (d * along + c * roll * 0.6) / GRASS_SLOPE) * 255;
        data[to + 3] = clamp01(0.2 + up * 2.2) * 255;
      }
    }
  }

  for (let i = 0; i < SWARD * GRASS_PERIOD ** 2; i++)
    blade(
      next() * GRASS_PERIOD,
      next() * GRASS_PERIOD,
      next() * 2 * Math.PI,
      0.05 + 0.1 * next(),
      0.42 + 0.4 * next()
    );

  const cell = GRASS_PERIOD / TUFTS;

  for (let i = 0; i < TUFTS * TUFTS; i++) {
    const x = ((i % TUFTS) + next()) * cell;
    const z = (Math.floor(i / TUFTS) + next()) * cell;
    // A few big old tufts, many small.
    const age = next() ** 2;
    const blades = BLADES[0] + (BLADES[1] - BLADES[0]) * age;
    const shade = 0.6 + 0.35 * next();
    // Pushed over a way of its own, by stock or by the wind.
    const over = next() * 2 * Math.PI;
    const lean = 0.55 + 0.75 * next();

    for (let k = 0; k < blades; k++) {
      const turn = next() * 2 * Math.PI;
      const from = Math.sqrt(next()) * 0.16 * (0.6 + age);
      blade(
        x + Math.cos(turn) * from,
        z + Math.sin(turn) * from,
        turn + (next() - 0.5) * 1.5 - lean * Math.sin(turn - over),
        (0.16 + 0.3 * next()) * (0.75 + 0.75 * age),
        // The odd one's dead, and pale.
        next() < 0.08 ? 1 : shade * (0.8 + 0.4 * next())
      );
    }
  }

  return data;
}

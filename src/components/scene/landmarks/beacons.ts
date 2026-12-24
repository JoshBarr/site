export interface ObstructionLight {
  position: [number, number, number];
  /** Medium-intensity lights on turbines flash, each on its own clock. */
  flashing?: boolean;
  /** Low-intensity, like the cranes': drawn smaller than towers' lights. */
  low?: boolean;
}

/** Each light runs this much fast or slow, so they drift in and out of step. */
const RATE_SPREAD = 0.08;

/** Deterministic 0..1 noise from an integer, so lights keep their timing. */
function hash(i: number, salt: number) {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;

  return s - Math.floor(s);
}

/** Low-intensity lights' size against the rest. */
const LOW_SCALE = 0.4;

export interface PreparedLights {
  data: number[];
  timing: number[];
  scales: number[];
}

export function prepareLights(lights: ObstructionLight[]): PreparedLights {
  const data: number[] = [],
    timing: number[] = [],
    scales: number[] = [];

  for (const [i, { position, flashing, low }] of lights.entries()) {
    data.push(...position, flashing ? 1 : 0);
    // Phase, rate and photocell threshold for this light.
    timing.push(hash(i, 1), 1 + (hash(i, 2) * 2 - 1) * RATE_SPREAD, hash(i, 3));
    scales.push(low ? LOW_SCALE : 1);
  }

  return { data, timing, scales };
}

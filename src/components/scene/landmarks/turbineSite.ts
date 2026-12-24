import { random } from "../random";

/** Stable variation across each farm. Shared by the bake and model preview. */
export function turbineSite(i: number) {
  return {
    exposure: 0.9 + 0.25 * random(i * 3 + 1),
    yawOffset: ((random(i * 3 + 2) - 0.5) * 8 * Math.PI) / 180,
    phase: random(i * 3 + 3) * 2 * Math.PI,
    misalignment: random(i * 7) - 0.5,
    angle: random(i * 5) * 2 * Math.PI,
  };
}

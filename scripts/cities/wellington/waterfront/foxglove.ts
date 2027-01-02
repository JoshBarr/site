import type { Plan } from "../../../../src/components/scene/port/wharfPlan";

// Foxglove's own axes, for the building (../civic/foxglove.ts) and the boards
// between it and the water (../monuments/foxgloveWalk.ts). In metres east and
// north of the waterfront's origin.

const START: Plan = [-43.5, 225.2];
const BEARING = (24.7 * Math.PI) / 180;
const [COS, SIN] = [Math.cos(BEARING), Math.sin(BEARING)];

/** `u` m towards the harbour and `v` m along the sheds, to the north. */
export const byFoxglove = (u: number, v: number): Plan => [
  START[0] + u * COS + v * SIN,
  START[1] - u * SIN + v * COS,
];

/** How far towards the harbour a place is, and how far along to the north. */
export function fromFoxglove([e, n]: Plan): [u: number, v: number] {
  const [x, y] = [e - START[0], n - START[1]];

  return [x * COS - y * SIN, x * SIN + y * COS];
}

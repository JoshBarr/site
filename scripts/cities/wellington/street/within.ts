import type { Spot } from "./types";

/** Whether a place is inside an outline, by how often it's crossed. */
export function within([e, n]: Spot, ring: readonly Spot[]) {
  let inside = false;

  for (const [i, [a, b]] of ring.entries()) {
    const [c, d] = ring[(i + 1) % ring.length];

    if (b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a)
      inside = !inside;
  }

  return inside;
}

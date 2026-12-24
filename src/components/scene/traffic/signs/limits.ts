import type { TrafficSpeeds } from "../../../../lib/traffic";
import type { Carriageway } from "../roads";

export { estimateLimit } from "../../../../city/traffic";

/** Speeds this near a sign either way are its, m: a link or two. */
const NEAR = 250;

/**
 * How fast traffic's going at `s` along `road`, km/h: NZTA's links within
 * NEAR m, averaged, else its leg there. Null if NZTA has no reading.
 */
export function speedAt(
  road: Pick<Carriageway, "links" | "legs">,
  s: number,
  speeds: TrafficSpeeds | null
): number | null {
  if (!speeds) return null;
  let sum = 0;
  let n = 0;

  for (const [a, z, key] of road.links) {
    if (z >= s - NEAR && a <= s + NEAR && speeds.links[key] !== undefined) {
      sum += speeds.links[key];
      n++;
    }
  }

  if (n) return sum / n;

  for (const [a, z, key] of road.legs) {
    if (s >= a && s < z && speeds.legs[key] !== undefined) {
      return speeds.legs[key];
    }
  }

  return null;
}

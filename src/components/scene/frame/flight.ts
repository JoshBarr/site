import type { Vector3 } from "three/webgpu";
import { pivotAt } from "../pivot";
import { arcUnder } from "../underDeck";

/** Camera and target, from where they were to a set view, and how far in. */
export interface ViewFlight {
  from: [Vector3, Vector3];
  to: [Vector3, Vector3];
  /** Seconds. */
  time: number;
  duration: number;
  /** Height of the arc flown, m. */
  arc: number;
  /**
   * Once it's there, or stopped on the way: putting the orbit's bounds and
   * limits back, say, flying in from outside them.
   */
  arrive?: () => void;
  /** Turning onto a point to orbit, steadily (see pivotAt), not over the top. */
  pivot?: boolean;
}

export const smootherstep = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

/** Sample a set view without advancing the flight or firing its arrival. */
export function flightAt(
  flight: ViewFlight,
  seconds: number,
  ceiling: number,
  out: [Vector3, Vector3]
) {
  const u = Math.min(seconds / flight.duration, 1);
  const s = smootherstep(u);
  const { from, to } = flight;

  if (flight.pivot) return pivotAt(from, to, s, out);

  // Over the top, turning to the view in the first half of the way.
  const [p, t] = out;
  p.lerpVectors(from[0], to[0], s);
  p.y = arcUnder(p.y, flight.arc * Math.sin(Math.PI * s), ceiling);
  t.lerpVectors(from[1], to[1], smootherstep(Math.min(u * 2, 1)));

  return out;
}

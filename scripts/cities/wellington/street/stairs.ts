import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { SettledFlight } from "./types";

// A flight of concrete stairs between two low walls, and its rails.

const TREAD = 0x8c8c8c;
const NOSING = 0xa4a4a4;
const RISER = 0x6a6a6a;
const WALL = 0x848484;
const STEEL = 0x404040;

/** The walls' thickness, how far over the steps they stand, and under, m. */
const THICK = 0.18;
const OVER = 0.12;
const UNDER = 0.5;
const RAIL = 0.92;

/** Between a rail's posts, m. */
const POSTS = 1.9;

export function stairs(
  b: ModelBuilder,
  { wide, rails, foot, riser, steps, end, sides }: SettledFlight
) {
  const half = wide / 2;

  /** A place `left` of a step's middle, `y` up. */
  const at = (k: number, left: number, y: number): Vec => {
    const [e, n, [x, z]] = steps[Math.min(k, steps.length - 1)];
    const [mid, up] = k < steps.length ? [e, n] : end;

    return [mid - z * left, y, -(up + x * left)];
  };

  const inside = ([x, , z]: Vec): Vec => [x, foot - 9, z];

  for (let k = 0; k < steps.length; k++) {
    const [low, high] = [foot + k * riser, foot + (k + 1) * riser];
    const [a, c] = [at(k, half, high), at(k, -half, high)];
    const [d, e] = [at(k + 1, -half, high), at(k + 1, half, high)];

    // The nosing: a hand's width of each tread, paler.
    const lip = (from: Vec, to: Vec): Vec => {
      const t = Math.min(
        0.3,
        0.06 / Math.max(Math.hypot(to[0] - from[0], to[2] - from[2]), 0.01)
      );

      return [
        from[0] + (to[0] - from[0]) * t,
        high,
        from[2] + (to[2] - from[2]) * t,
      ];
    };

    const [p, q] = [lip(a, e), lip(c, d)];
    b.use(NOSING).quad(inside(a), a, c, q, p);
    b.use(TREAD).quad(inside(p), p, q, d, e);
    const behind = at(k + 1, 0, low);

    const [f, g] = [
      at(k, half, low - (k ? 0 : UNDER)),
      at(k, -half, low - (k ? 0 : UNDER)),
    ];

    b.use(RISER).quad(behind, f, g, c, a);
  }

  for (const [i, side] of [1, -1].entries()) {
    const section = (k: number) => {
      const step = foot + Math.min(k + 1, steps.length) * riser;
      const top = Math.max(step + OVER, sides[k][i] + 0.06);
      const base = Math.min(foot + k * riser, sides[k][i]) - UNDER;
      const [near, far] = [side * half, side * (half + THICK)];

      return [
        at(k, near, base),
        at(k, far, base),
        at(k, far, top),
        at(k, near, top),
      ];
    };

    // A wall's a straight slope between landings: a length for a few steps.
    const marks = steps.map((_, k) => k).filter((k) => k % 3 === 0);
    b.use(WALL).loft([...marks, steps.length].map(section));

    if (!rails) continue;
    b.use(STEEL);
    b.sides = 4;
    let last: Vec | undefined;
    let since = Infinity;

    for (let k = 0; k <= steps.length; k++) {
      const floor = foot + Math.min(k + 1, steps.length) * riser;
      const stand = at(k, side * (half + THICK / 2), floor);

      if (last) since = Math.hypot(stand[0] - last[0], stand[2] - last[2]);

      if (k < steps.length && since < POSTS) continue;
      const head: Vec = [stand[0], floor + RAIL, stand[2]];
      b.cylinder(stand, head, 0.02);

      if (last) b.cylinder([last[0], last[1] + RAIL, last[2]], head, 0.024);
      last = stand;
    }
  }
}

import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { flight, groundOf, rod } from "./lambtonParts";

// Farmers Lane's upper end: brick steps down from The Terrace in the slot
// between two office buildings, with a pair of steel rails down the middle.
//
// The slot is off the council's survey of the buildings either side, the steps
// off OpenStreetMap and photos on wellingtonsteps.com, and the levels off the
// lidar. Guessed: where the landing is. The rest of the way down is inside, under
// the ramp to a car park, and isn't built.

const ground = groundOf("woodwardStreet");
const MIDDLE: Plan = [-330, 471];
const HALF = 1.2;

/** Across the lane at each place along it: left and right, going up. */
const across = (e: number): [Plan, Plan] => {
  const n = 468.35 + (-315.55 - e) * 0.181;

  return [
    [e - 0.178 * HALF, n - 0.984 * HALF],
    [e + 0.178 * HALF, n + 0.984 * HALF],
  ];
};

/** How far up it is, and then how many steps there are to there. */
const WAY: [e: number, h: number, steps: number][] = [
  [-320.7, 5.95, 0],
  [-326.2, 10.05, 24],
  [-328.8, 10.15, 0],
  [-334.7, 13.25, 18],
  [-339.9, 13.36, 0],
];

const lane: Monument = {
  id: "farmersLane",
  name: "Farmers Lane's steps",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (let i = 1; i < WAY.length; i++) {
      const [[from, low], [to, high, steps]] = [WAY[i - 1], WAY[i]];
      const [a, b] = [across(from), across(to)];

      const way = ([e]: Plan) =>
        low + ((high - low) * (e - from)) / (to - from);

      // What it all stands on: the ground's as much as 4 m down.
      s.deck(
        [...a, b[1], b[0]],
        way,
        { foot: (p) => ground(p) - 0.4, side: 0x5e5e5e, up: -0.22 },
        0x5e5e5e
      );

      if (steps) flight(s, a, b, [low, high], steps, [0x686868, 0x626262]);
      else s.deck([...a, b[1], b[0]], way, { foot: low - 0.8 }, 0x626262);

      // The two rails, a hand apart, and what they stand on.
      const [p, q] = [between(...a, 0.5), between(...b, 0.5)];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const last = i === WAY.length - 1;
      const end = last ? 0.25 : 1;
      const posts = Math.max(1, Math.round((long * end) / 1.3));
      s.use(0xa4a4a4);

      for (const k of [0.42, 0.58]) {
        const [c, d] = [between(...a, k), between(...b, k)];

        const at = (t: number) =>
          s.at(between(c, d, t), low + (high - low) * t, 0.95);

        rod(s, [at(0), at(end / 2), at(end)], 0.025, 6);
      }

      for (let k = 0; k <= posts; k++) {
        const t = (k / posts) * end * 0.96 + 0.02;
        const own = between(p, q, t);
        const h = low + (high - low) * t;
        rod(
          s,
          [s.at(own, h, -0.1), s.at(own, h, 0.5), s.at(own, h, 0.9)],
          0.028,
          6
        );
        s.beam(
          s.at(between(between(...a, 0.42), between(...b, 0.42), t), h, 0.92),
          s.at(between(between(...a, 0.58), between(...b, 0.58), t), h, 0.92),
          0.03
        );
      }
    }

    return s.build();
  },
};

export const farmersLane: Monument[] = [lane];

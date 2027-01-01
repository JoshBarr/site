import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { ground, plans, tuft, unit } from "./parliamentParts";

// The white roof like a petal on the traffic island by the Cenotaph, for people
// waiting to cross to Bowen Street. The ones on Mulgrave Street's corners are
// lambtonInterchange.ts's.
//
// Its outline is from the council's aerial photo of 2025, and how high it is
// (2.9 m, with its south side lower) from its lidar. The ribs, the pair of steel
// posts, the struts, the glass screens and the sedge at both ends of the island
// are from a street photo of April 2025 on Panoramax.
//
// Guessed: which way the screens and struts are turned.

const SITE: Plan = [-173.7, 707.5];

const EDGE = plans(
  [-176.8, 708.8],
  [-176.5, 709.8],
  [-175.8, 710.2],
  [-174.6, 710.1],
  [-172.9, 709.4],
  [-171.3, 708.4],
  [-170.2, 707.6],
  [-170.1, 706.9],
  [-171.1, 706],
  [-172.7, 705],
  [-174.1, 704.7],
  [-175.3, 705],
  [-176.1, 706],
  [-176.6, 707.3]
);

/** How high its middle is, and how much lower its edge, m. */
const TOP = 2.95;
const droop = ([, n]: Plan) => 0.22 + Math.max(0, 706.6 - n) * 0.22;

/** Which way it's long: its ribs go across. */
const LONG: Plan = [0.94, -0.34];

const SCREENS: [Plan, Plan][] = [
  [
    [-175.4, 707.2],
    [-174.3, 706.5],
  ],
  [
    [-172.8, 707.4],
    [-171.7, 706.9],
  ],
];

const SEDGE = plans(
  [-178, 712.4],
  [-177.3, 712.8],
  [-177.5, 711.8],
  [-176.6, 712.3],
  [-169.4, 708.9],
  [-168.8, 708.2],
  [-168.4, 709],
  [-167.8, 708.4],
  [-167.4, 709]
);

const WHITE = 0xc4c4c4;

const roof: Monument = {
  id: "cenotaphCrossingRoof",
  name: "The white roof by the crossing at the Cenotaph",
  site: Shore.site(SITE),
  gone: [
    {
      outline: EDGE.map(([e, n]): Plan => [
        (e - SITE[0]) * 1.35,
        (SITE[1] - n) * 1.35,
      ]),
      high: 5,
    },
  ],
  create() {
    const s = new Shore(SITE);
    const { b } = s;
    const h = ground(SITE);

    /** On its top, `out` of the way to its edge, `up` from there. */
    const at = (p: Plan, out: number, up = 0) =>
      s.at(between(SITE, p, out), h, TOP - droop(p) * out ** 2 + up);

    const middle = (up = 0) => s.at(SITE, h, TOP + up);
    const [below, over] = [middle(-1), middle(2)];

    for (const [i, p] of EDGE.entries()) {
      const q = EDGE[(i + 1) % EDGE.length];
      s.use(WHITE);
      b.triangle(below, middle(), at(p, 0.55), at(q, 0.55));
      b.quad(below, at(p, 0.55), at(p, 1), at(q, 1), at(q, 0.55));
      b.quad(
        middle(-0.1),
        at(p, 1),
        at(q, 1),
        at(q, 0.98, -0.12),
        at(p, 0.98, -0.12)
      );
      s.use(WHITE - 0x141414);
      b.quad(
        over,
        at(p, 0.98, -0.12),
        at(q, 0.98, -0.12),
        at(q, 0.5, -0.22),
        at(p, 0.5, -0.22)
      );
      b.triangle(over, middle(-0.24), at(p, 0.5, -0.22), at(q, 0.5, -0.22));
    }

    const [x, y] = unit([0, 0], LONG);

    for (let d = -2.8; d <= 2.8; d += 0.7) {
      const ends: Vec[] = [];

      for (const [i, p] of EDGE.entries()) {
        const q = EDGE[(i + 1) % EDGE.length];
        const along = ([e, n]: Plan) => (e - SITE[0]) * x + (n - SITE[1]) * y;
        const [u, v] = [along(p) - d, along(q) - d];

        if (u > 0 !== v > 0)
          ends.push(at(between(p, q, u / (u - v)), 0.97, 0.02));
      }

      // Up over the middle of it, which isn't flat.
      const crown = s.at(
        [SITE[0] + x * d, SITE[1] + y * d],
        h,
        TOP + 0.02 - 0.22 * Math.min(1, Math.abs(d) / 3.4) ** 2
      );

      s.use(WHITE + 0x101010);

      for (const end of ends) s.beam(end, crown, 0.07, 0.06);
    }

    for (const side of [-0.2, 0.2]) {
      const foot: Plan = [SITE[0] + x * side, SITE[1] + y * side];
      s.use(0x5a5a5a);
      s.beam(s.at(foot, h, -0.2), s.at(foot, h, TOP - 0.5), 0.34, 0.24);
    }

    s.use(0x3c3c3c);

    for (const i of [1, 6, 10])
      s.beam(middle(-0.75), at(EDGE[i], 0.62, -0.18), 0.08);

    for (const [p, q] of SCREENS) {
      s.use(0x9a9a9a);

      for (const up of [0.25, 2.1])
        s.beam(s.at(p, h, up), s.at(q, h, up), 0.05);

      for (const t of [0, 0.5, 1]) {
        const m = between(p, q, t);
        s.beam(s.at(m, h, -0.1), s.at(m, h, 2.12), 0.05);
      }
    }

    const any = chance(707);

    for (const p of SEDGE) tuft(s, p, 1 + any() * 0.35, any, 0x626262);

    return s.build();
  },
};

export const crossingShelters: Monument[] = [roof];

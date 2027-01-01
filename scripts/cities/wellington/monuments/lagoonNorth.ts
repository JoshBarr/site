import type { Vec } from "../../../../src/components/scene/models/builder";
import {
  NORTH_STEPS,
  PLATFORM,
  type Plan,
} from "../../../../src/components/scene/port/wharfPlan";
import { Spot } from "./forms";
import { between, DARK, PALE, Shore, TIMBER, UNDER, WALL } from "./shore";
import type { Monument } from "./types";

// The north side of Whairepo Lagoon: steps down into the water, the round
// platform with Tanya Ashken's Albatross on it, and the ramp that boats go down.
//
// The plan's from the council's aerial photo of 2025, and the levels from its
// lidar. The Albatross is a fountain of three white shapes in a planted bowl,
// abstract ones, which are only roughly as they are in life.

const MIDDLE: Plan = [-38, -254];

/** Where the ramp meets the ground, and where it goes under, west to east. */
const RAMP: [top: [Plan, Plan], foot: [Plan, Plan]] = [
  [
    [-66.8, -257.8],
    [-49.4, -255.9],
  ],
  [
    [-66.8, -265.4],
    [-48.4, -264.6],
  ],
];

/** Between the slipways, painted on it: how far along from its west side. */
const STRIPES = [0.07, 0.255, 0.42, 0.6, 0.785, 0.93];

/** The bowl the Albatross is in. */
const BOWL = 4.35;

const round = (r: number, from: number, to: number, count: number): Plan[] =>
  Array.from({ length: count + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / count) * Math.PI) / 180;
    const [e, n] = PLATFORM.at;

    return [e + Math.cos(angle) * r, n + Math.sin(angle) * r];
  });

/** The platform climbs a little, from the ramp's side to the steps'. */
const floor = ([e]: Plan) =>
  1.38 + 0.4 * Math.min(Math.max((e + 49) / 9, 0), 1);

export const lagoonNorth: Monument = {
  id: "lagoonNorth",
  name: "Whairepo Lagoon's north steps",
  site: Shore.site(MIDDLE),
  // The survey's bowl, and the wall round the platform.
  gone: [
    {
      outline: [
        [-13, -8],
        [11, -8],
        [11, 12],
        [-13, 12],
      ],
      high: 12,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);
    const { b } = s;

    // Seven steps, and the paving behind them.
    const [[a, c], [f, g]] = NORTH_STEPS;
    s.steps([f, g], [a, c], [0.32, 2.24], 7, { foot: UNDER }, 0x8c8c8c);
    const back = (p: Plan): Plan => [p[0] - 0.35, p[1] + 2.6];
    s.deck([a, c, back(c), back(a)], 2.3, { foot: 1.6 }, 0x868686);
    s.use(DARK);

    const nose = (t: number, h: number) => {
      const [p, q] = [between(f, a, t), between(g, c, t)];
      s.beam(s.at(p, h, -0.05), s.at(q, h, -0.05), 0.04, 0.05);
    };

    for (let i = 0; i < 7; i++) nose(i / 7, 0.32 + (1.92 * (i + 1)) / 7);

    // The timber seats along the top.
    for (const [from, to] of [
      [0.04, 0.24],
      [0.68, 0.98],
    ]) {
      const [p, q] = [between(a, c, from), between(a, c, to)];
      s.use(TIMBER).beam(
        s.at([p[0], p[1] + 0.6], 2.3, 0.36),
        s.at([q[0], q[1] + 0.6], 2.3, 0.36),
        0.5,
        0.2
      );
    }

    // The platform round the bowl, its wall, and the wide step below that.
    const inside = round(BOWL - 0.1, 176, 372, 22);
    const edge = round(PLATFORM.inner, 176, 372, 22);
    const rim = round(PLATFORM.inner + 0.42, 178, 370, 22);
    const step = round(PLATFORM.step, 182, 366, 22);

    for (let i = 0; i < 22; i++) {
      s.deck(
        [inside[i], inside[i + 1], edge[i + 1], edge[i]],
        floor,
        { up: 0.09 },
        i % 2 ? 0x7e7e7e : 0x828282
      );
      s.deck(
        [rim[i], rim[i + 1], step[i + 1], step[i]],
        1.08,
        {},
        i % 2 ? 0x8a8a8a : 0x8e8e8e
      );
    }

    const wall = edge.toReversed();
    s.use(WALL).bar(wall, [-0.42, 0], [0.9, (i) => floor(wall[i])], [0, 0.62]);
    s.use(0x7a7a7a).bar(step.toReversed(), [-0.02, 0.3], [UNDER, 1.09]);

    // The bowl.
    const whole = round(BOWL, 0, 360, 28);
    s.use(PALE).bar(whole, [-0.05, 0.42], [1.2, 2.5], [0, 0]);
    s.deck(round(BOWL - 0.3, 0, 345, 23), 2.2, {}, 0x565656);
    const any = [0.3, 1.2, 2.2, 3, 4.1, 5.2, 5.8];

    for (const [i, angle] of any.entries()) {
      const r = 2.6 + (i % 3) * 0.45;
      const [e, n] = PLATFORM.at;
      const p: Plan = [e + Math.cos(angle) * r, n + Math.sin(angle) * r];
      const spot = new Spot(b, { at: s.at(p, 2.2) });
      spot.use(0x4b4b4b).ball([0, 0.1, 0], [0.7, 0.45, 0.6], 6, 3);
    }

    // The Albatross.
    const bird = new Spot(b, { at: s.at(PLATFORM.at, 2.3), facing: 180 });
    bird.use(0xd6d6d6);
    bird.limb(
      [
        [-0.2, -0.2, -1.4, 0.75, 0.6],
        [-0.7, 0.9, -1.35, 0.7, 0.45],
        [-1.25, 1.9, -1.2, 0.55, 0.36],
        [-1.5, 2.7, -0.7, 0.34, 0.25],
        [-1.1, 3.2, 0, 0.16, 0.12],
      ],
      { sides: 8 }
    );
    bird.limb(
      [
        [-1.9, -0.2, -1.1, 0.42, 0.5],
        [-1.75, 0.8, -1.5, 0.36, 0.42],
        [-1.1, 1.5, -1.9, 0.26, 0.32],
        [-0.3, 1.7, -2, 0.14, 0.2],
      ],
      { sides: 8 }
    );
    bird.limb(
      [
        [1.2, -0.2, -0.4, 0.5, 0.75],
        [1.7, 0.7, -0.6, 0.42, 0.65],
        [2.4, 1.3, -0.5, 0.36, 0.42],
        [3, 1.55, 0, 0.2, 0.24],
      ],
      { sides: 8 }
    );

    for (const [x, z, u, w] of [
      [-1.4, 1.7, 1.4, 2.6],
      [-1.5, 2.9, 1.5, 1.9],
    ])
      bird.limb(
        [
          [x, 0, z, 0.22, 0.26],
          [(x + u) / 2, 0.75, (z + w) / 2, 0.3, 0.3],
          [u, 0.1, w, 0.2, 0.26],
        ],
        { sides: 8 }
      );

    // The steps from the promenade down to the forecourt behind the ramp.
    s.steps(
      [
        [-43.4, -250],
        [-43.4, -238.5],
      ],
      [
        [-39.5, -250],
        [-39.5, -238.5],
      ],
      [1.4, 2.36],
      6,
      { foot: 1, nose: PALE },
      0x7e7e7e
    );

    // The ramp.
    const [top, foot] = RAMP;
    const slope: [number, number] = [1.38, -0.95];

    const on = (across: number, down: number): Plan =>
      between(
        between(top[0], top[1], across),
        between(foot[0], foot[1], across),
        down
      );

    const deep = (p: Plan) => {
      const t = (-256.9 - p[1]) / 8.1;

      return slope[0] + (slope[1] - slope[0]) * Math.min(Math.max(t, 0), 1);
    };

    s.deck([top[0], top[1], foot[1], foot[0]], deep, { foot: UNDER }, 0x747474);
    s.deck(
      [top[0], top[1], [-48.6, -253.4], [-66.8, -255]],
      1.4,
      { foot: 1 },
      0x7c7c7c
    );

    for (const across of STRIPES) {
      s.deck(
        [
          on(across - 0.03, 0.02),
          on(across + 0.03, 0.02),
          on(across + 0.03, 0.85),
          on(across - 0.03, 0.85),
        ],
        deep,
        { up: 0.02 },
        0xa2a2a2
      );

      // The rail boats slide along.
      const rail = (t: number): Vec =>
        s.at(on(across + 0.085, t), deep(on(across + 0.085, t)), 0.06);

      s.use(0x9a9a9a).beam(rail(0.05), rail(0.95), 0.08, 0.1);
    }

    return s.build();
  },
};

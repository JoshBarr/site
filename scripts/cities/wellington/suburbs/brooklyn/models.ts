import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// Brooklyn's war memorial on top of its hill, and two climbing frames in
// Brooklyn School that the council's survey has as solid blocks.
//
// Where they are and how big across is off the council's aerial photo of 2025,
// and how high they stand is the survey's. The memorial's shape is from a photo
// on Wikimedia Commons: an eight-sided column on a plinth, under a broad cap.
// There's a figure on top in life, which is left out, as is its writing. What
// the frames are like between their posts is read from their shadows, and a
// guess where those don't say.

/** A ring of `sides` round a place, its first corner turned this far. */
const ringOf =
  (s: Shore, [e, n]: Plan, h: number, sides: number, from = 0) =>
  (radius: number, up: number): Vec[] =>
    Array.from({ length: sides }, (_, i) => {
      const turn = from - (i / sides) * Math.PI * 2;

      return s.at(
        [e + Math.cos(turn) * radius, n + Math.sin(turn) * radius],
        h,
        up
      );
    });

const HILLTOP: Plan = [-1593.75, -2157.5];

/** The paved terrace's eight corners. */
const TERRACE: Plan[] = [
  [-1595.7, -2151],
  [-1590.4, -2151.5],
  [-1587.5, -2155.1],
  [-1587.5, -2161],
  [-1591.3, -2164.2],
  [-1597.3, -2163.6],
  [-1600.3, -2160.1],
  [-1599.7, -2154.1],
];

/** Each step's size beside the terrace's, and its height over the sea, m. */
const TIERS: [across: number, h: number][] = [
  [0.75, 191.98],
  [0.67, 192.13],
  [0.585, 192.28],
  [0.5, 192.43],
  [0.42, 192.6],
];

/** The column's outline: how far out its corners are, and how high, m. */
const COLUMN: [radius: number, up: number][] = [
  [1.75, 0],
  [1.75, 0.3],
  [1.6, 0.35],
  [1.5, 0.45],
  [1.48, 2.2],
  [1.55, 2.3],
  [1.76, 2.38],
  [1.76, 2.55],
  [1.5, 2.62],
  [1.5, 2.8],
  [1.3, 2.95],
  [1.16, 3.2],
  [1, 3.45],
  [0.96, 3.5],
  [0.88, 5.35],
  [0.94, 5.4],
  [0.94, 5.5],
  [0.9, 5.55],
  [0.92, 5.8],
  [1, 5.85],
  [1.05, 5.95],
  [1.4, 6],
  [1.48, 6.1],
  [1.48, 6.2],
  [1.55, 6.3],
  [0.4, 6.36],
];

const memorial: Monument = {
  id: "brooklynWarMemorial",
  name: "Brooklyn's war memorial",
  site: Shore.site(HILLTOP),
  gone: [
    {
      outline: [
        [-2.2, -2.5],
        [2.2, -2.5],
        [2.2, 2.5],
        [-2.2, 2.5],
      ],
      high: 229.5,
    },
  ],
  create() {
    const s = new Shore(HILLTOP);

    for (const [across, h] of TIERS)
      s.deck(
        TERRACE.map((p) => between(HILLTOP, p, across)),
        h,
        { foot: 191, side: 0x626262 },
        0x727272
      );

    const h = TIERS.at(-1)![1];
    // Its sides are square to the terrace's, or nearly.
    const from = Math.PI / 8 - 0.08;
    const ring = ringOf(s, HILLTOP, h, 8, from);
    s.use(0x8e8e8e).b.loft(COLUMN.map(([radius, up]) => ring(radius, up)));

    // The names' panels, with nothing on them.
    for (let i = 0; i < 4; i++) {
      const turn = from - Math.PI / 8 + (i * Math.PI) / 2;
      const [x, y] = [Math.cos(turn), Math.sin(turn)];

      const place = (out: number, side: number): Plan => [
        HILLTOP[0] + x * out - y * side,
        HILLTOP[1] + y * out + x * side,
      ];

      s.use(0xa2a2a2).beam(
        s.at(place(1.37, 0), h, 0.7),
        s.at(place(1.37, 0), h, 2.05),
        0.08,
        0.8
      );
    }

    // The scrolls at the column's four corners.
    for (let i = 0; i < 4; i++) {
      const turn = from + Math.PI / 8 + (i * Math.PI) / 2;
      const [x, y] = [Math.cos(turn), Math.sin(turn)];

      const roll = (out: number, up: number, radius: number) =>
        s.b.cylinder(
          s.at(
            [HILLTOP[0] + x * out - y * 0.3, HILLTOP[1] + y * out + x * 0.3],
            h,
            up
          ),
          s.at(
            [HILLTOP[0] + x * out + y * 0.3, HILLTOP[1] + y * out - x * 0.3],
            h,
            up
          ),
          radius
        );

      s.use(0x868686);
      roll(1.22, 2.88, 0.24);
      roll(0.98, 3.35, 0.16);
    }

    return s.build();
  },
};

const SCHOOL: Plan = [-1205, -2190];

/** The four posts the climbing frame hangs between, from its north-west. */
const CORNERS: Plan[] = [
  [-1207.7, -2182.1],
  [-1201.3, -2182.7],
  [-1201.8, -2189],
  [-1208, -2188.6],
];

const FORT: Plan[] = [
  [-1207.7, -2195.4],
  [-1203.3, -2195.5],
  [-1203.5, -2198.4],
  [-1207.7, -2198.2],
];

const SCHOOL_GROUND = 138.65;

const climbingFrame: Monument = {
  id: "brooklynSchoolFrame",
  name: "the climbing frame at Brooklyn School",
  site: Shore.site(SCHOOL),
  gone: [
    {
      outline: [
        [-4.3, -9.3],
        [4.8, -9.3],
        [4.8, 0.3],
        [-4.3, 0.3],
      ],
      high: 163.6,
    },
    {
      outline: [
        [-3.8, 4.3],
        [1.8, 4.3],
        [1.8, 9.3],
        [-3.8, 9.3],
      ],
      high: 165,
    },
  ],
  create() {
    const s = new Shore(SCHOOL);
    const at = (p: Plan, up: number) => s.at(p, SCHOOL_GROUND, up);
    const [nw, ne, se, sw] = CORNERS;

    // Each corner's four posts, tied at the top and with a deck to stand on.
    for (const [e, n] of CORNERS) {
      const own: Plan[] = [
        [e - 0.45, n - 0.45],
        [e + 0.45, n - 0.45],
        [e + 0.45, n + 0.45],
        [e - 0.45, n + 0.45],
      ];

      s.use(0x6c6c6c);

      own.forEach((p, i) => {
        s.post(p, SCHOOL_GROUND - 0.1, 2.9, 0.13);
        s.beam(at(p, 2.7), at(own[(i + 1) % 4], 2.7), 0.08, 0.14);
      });

      s.b.loft(
        [0.95, 1.03].map((up) => own.toReversed().map((p) => at(p, up)))
      );
    }

    // Two bars down the west side.
    s.use(0x4a4a4a);

    for (const side of [-0.35, 0.35])
      s.beam(
        at([nw[0] + side, nw[1]], 1.5),
        at([sw[0] + side, sw[1]], 1.5),
        0.06
      );

    // Rings across the north.
    s.beam(at(nw, 2.55), at(ne, 2.55), 0.09);

    for (let i = 1; i < 6; i++) {
      const p = between(nw, ne, i / 6);
      s.beam(at(p, 1.95), at(p, 2.55), 0.02);
      s.beam(at(p, 1.72), at(p, 1.95), 0.03, 0.2);
    }

    // Tyres in two rows down the east.
    for (const side of [-0.38, 0.38]) {
      const [a, b]: Plan[] = [
        [ne[0] + side, ne[1]],
        [se[0] + side, se[1]],
      ];

      s.use(0x4a4a4a).beam(at(a, 2.5), at(b, 2.5), 0.07);

      for (let i = 1; i < 6; i++) {
        const p = between(a, b, (i + (side > 0 ? 0.25 : -0.25)) / 6);
        s.use(0x4a4a4a).beam(at(p, 0.95), at(p, 2.5), 0.02);
        s.use(0x383838).beam(at(p, 0.4), at(p, 0.95), 0.14, 0.5);
      }
    }

    // And a rope bridge along the south.
    s.use(0x565656);

    for (const side of [-0.35, 0.35])
      for (const up of [1, 1.9])
        s.beam(
          at([sw[0], sw[1] + side], up),
          at([se[0], se[1] + side], up),
          0.04
        );

    for (let i = 1; i < 14; i++) {
      const [e, n] = between(sw, se, i / 14);
      s.beam(at([e, n - 0.35], 1), at([e, n + 0.35], 1), 0.05);

      for (const side of [-0.35, 0.35])
        s.beam(at([e, n + side], 1), at([e, n + side], 1.9), 0.02);
    }

    // The fort: a deck of boards on posts with a rail round it, and two ropes
    // to it from the frame.
    s.use(0x6c6c6c);

    for (const [i, p] of FORT.entries()) {
      const q = FORT[(i + 1) % 4];
      s.post(p, SCHOOL_GROUND - 0.1, 3.5, 0.15);

      for (const up of [2.6, 3.05, 3.45]) s.beam(at(p, up), at(q, up), 0.06);
    }

    for (let i = 0; i < 16; i++) {
      const [a, b] = [i / 16, (i + 0.86) / 16];

      const board = [
        between(FORT[0], FORT[1], a),
        between(FORT[3], FORT[2], a),
        between(FORT[3], FORT[2], b),
        between(FORT[0], FORT[1], b),
      ];

      s.b.loft([2.02, 2.1].map((up) => board.map((p) => at(p, up))));
    }

    for (let i = 1; i < 9; i++) {
      const [a, b] = [FORT[3], FORT[2]];
      const own = between(a, between(a, b, 0.25), i % 2 ? 0 : 1);
      const up = 0.24 * i;
      s.beam(at(own, up), at(between(a, b, i % 2 ? 0.25 : 0), up), 0.05);
    }

    s.use(0x4a4a4a);
    s.beam(at(sw, 2.7), at(FORT[0], 3.4), 0.04);
    s.beam(at(se, 2.7), at(FORT[1], 3.4), 0.04);

    return s.build();
  },
};

const NET: Plan = [-1161.5, -2263];
const NET_GROUND = 150.2;

const net: Monument = {
  id: "brooklynSchoolNet",
  name: "the climbing net at Brooklyn School",
  site: Shore.site(NET),
  gone: [
    {
      outline: [
        [-3.2, -3.2],
        [3.2, -3.2],
        [3.2, 3.2],
        [-3.2, 3.2],
      ],
      high: 176,
    },
  ],
  create() {
    const s = new Shore(NET);
    const ring = ringOf(s, NET, NET_GROUND, 8, Math.PI / 8);
    const mast: Vec = s.at(NET, NET_GROUND, 2);
    const [low, mid, top] = [ring(2.35, -0.3), ring(2.3, 1), ring(1.6, 1.9)];

    low.forEach((foot, i) => {
      const j = (i + 1) % low.length;
      s.use(0x5c5c5c);
      s.beam(foot, mid[i], 0.07);
      s.beam(mid[i], top[i], 0.07);
      s.beam(mid[i], mid[j], 0.06);
      s.beam(top[i], top[j], 0.06);
      s.use(0x424242);
      s.beam(top[i], mast, 0.035);
      s.beam(mid[i], top[j], 0.035);
      s.beam(foot, mid[j], 0.035);
    });

    return s.build();
  },
};

export const brooklynModels: Monument[] = [memorial, climbingFrame, net];

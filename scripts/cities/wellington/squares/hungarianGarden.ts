import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bins,
  flagpole,
  ground,
  hedge,
  plans,
  scattered,
  shrub,
} from "./parliamentParts";

// The Hungarian Garden, or Magyar Millennium Park, on the corner of Molesworth
// and Hawkestone Streets: a circle of red brick with a carved post in it, a
// carved gate with a shingled roof on the way in from the corner, and a roofed
// walk along the building behind.
//
// Where it all is comes from the council's aerial photo of 2025 and from
// OpenStreetMap, which has the paths, seats and bins. The gate, the post on its
// granite block, the flagpole, the painted box with a tiled roof and the walk's
// posts are off the park's own photos (magyarmillenniumpark.nz). The walk's
// 2.9 m is the lidar's, and so are the sizes of the three trees by the street.
//
// The carving on the gate is left off, with its words, and so is the painting
// on the box. Guessed: how tall the gate is (3.9 m, from the post seen through
// it) and the flagpole, and which shrubs are where.

const GATE: Plan = [-113.9, 1181.3];

/** From the gate's end by Hawkestone Street to the other. */
const ALONG: Plan = [0.54, -0.84];

const OAK = 0x4e4e4e;

const gate: Monument = {
  id: "hungarianGate",
  name: "The Hungarian gate on Molesworth Street",
  site: Shore.site(GATE),
  clear: 1.4,
  create() {
    const s = new Shore(GATE);
    const h = ground(GATE);
    const [x, y] = ALONG;

    /** `along` the gate, `out` toward the corner, `up` from the ground. */
    const at = (along: number, out: number, up: number) =>
      s.at(
        [GATE[0] + x * along - y * out, GATE[1] + y * along + x * out],
        h,
        up
      );

    const block = (
      [a, b]: [number, number],
      half: number,
      [low, high]: [number, number],
      tone: number
    ) => {
      s.use(tone);
      s.b.loft(
        [low, high].map((up) => [
          at(a, -half, up),
          at(b, -half, up),
          at(b, half, up),
          at(a, half, up),
        ])
      );
    };

    for (const d of [-1.95, 0.75, 1.95]) {
      block([d - 0.19, d + 0.19], 0.19, [-0.2, 0.8], OAK - 0x060606);
      block([d - 0.21, d + 0.21], 0.21, [0.8, 0.86], OAK);
      block([d - 0.14, d + 0.14], 0.14, [0.86, 2.84], OAK);
    }

    // What's between the posts over the two arches, seen from both sides.
    for (const [a, b, spring, crown] of [
      [-1.81, 0.61, 1.75, 2.8],
      [0.89, 1.81, 1.9, 2.34],
    ]) {
      const [mid, half] = [(a + b) / 2, (b - a) / 2];

      const curve = Array.from({ length: 11 }, (_, i): [number, number] => {
        const angle = Math.PI * (1 - i / 10);

        return [
          mid + Math.cos(angle) * half,
          spring + Math.sin(angle) * (crown - spring),
        ];
      });

      for (let i = 1; i < curve.length; i++) {
        const [[l, low], [r, top]] = [curve[i - 1], curve[i]];
        s.use(OAK + 0x060606);

        for (const out of [-0.07, 0.07])
          s.b.quad(
            at((l + r) / 2, 0, 2.7),
            at(l, out, low),
            at(r, out, top),
            at(r, out, 2.84),
            at(l, out, 2.84)
          );
        s.use(OAK + 0x181818);
        s.b.quad(
          at(mid, 0, 9),
          at(l, -0.07, low),
          at(r, -0.07, top),
          at(r, 0.07, top),
          at(l, 0.07, low)
        );
      }
    }

    // The beam, and the board over it with round holes for doves.
    block([-2.2, 2.2], 0.2, [2.84, 3.06], OAK);
    block([-2.34, 2.34], 0.34, [3.06, 3.3], OAK + 0x080808);
    s.use(0x1c1c1c);

    for (let i = 0; i < 9; i++) {
      const d = -2.04 + i * 0.51;

      for (const side of [-1, 1])
        s.b.polygon(
          at(d, 0, 3.18),
          Array.from({ length: 6 }, (_, k) => {
            const angle = (k / 6) * Math.PI * 2;

            return at(
              d + Math.cos(angle) * 0.07,
              side * 0.345,
              3.18 + Math.sin(angle) * 0.07
            );
          })
        );
    }

    // Two courses of shingles a side.
    for (const [low, high, wide, top, long] of [
      [3.27, 3.58, 0.66, 0.34, 2.56],
      [3.55, 3.92, 0.42, 0.03, 2.5],
    ]) {
      s.use(0x444444);
      s.b.loft([
        [
          at(-long, -wide, low - 0.05),
          at(long, -wide, low - 0.05),
          at(long, wide, low - 0.05),
          at(-long, wide, low - 0.05),
        ],
        [
          at(-long, -wide, low),
          at(long, -wide, low),
          at(long, wide, low),
          at(-long, wide, low),
        ],
        [
          at(-long, -top, high),
          at(long, -top, high),
          at(long, top, high),
          at(-long, top, high),
        ],
      ]);
    }

    s.use(OAK);

    for (const d of [-2.45, 2.45])
      s.b.loft([
        [
          at(d, 0.07, 3.85),
          at(d + 0.07, -0.05, 3.85),
          at(d - 0.07, -0.05, 3.85),
        ],
        [at(d, 0.03, 4.2), at(d + 0.03, -0.02, 4.2), at(d - 0.03, -0.02, 4.2)],
      ]);

    return s.build();
  },
};

/** The roofed walk's two edges, from Hawkestone Street to Molesworth Street. */
const BACK = plans(
  [-152.2, 1181.9],
  [-146.8, 1180.5],
  [-140.3, 1177.8],
  [-134.9, 1174.9],
  [-131.1, 1172.4],
  [-127.2, 1169.5],
  [-122.2, 1165.3],
  [-118.8, 1162]
);

const FRONT = plans(
  [-151.7, 1184.1],
  [-145.9, 1182.6],
  [-139.2, 1179.9],
  [-133.5, 1177],
  [-129.5, 1174.5],
  [-125.4, 1171.3],
  [-120.3, 1167.1],
  [-114.5, 1162]
);

const MIDDLE: Plan = [-133, 1174];

const walk: Monument = {
  id: "hungarianGardenWalk",
  name: "The roofed walk by the Hungarian Garden",
  site: Shore.site(MIDDLE),
  // The council's is a wall of a thing, solid down to the ground.
  gone: [
    {
      outline: [...FRONT, ...BACK.toReversed()].map(([e, n]): Plan => [
        e - MIDDLE[0],
        MIDDLE[1] - n,
      ]),
      high: 4,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);
    // 2.9 m over the ground, and only that is exaggerated.
    const top = 18.75 + 2.9 / 1.15;

    for (let i = 1; i < FRONT.length; i++) {
      const [a, b, c, d] = [BACK[i - 1], BACK[i], FRONT[i], FRONT[i - 1]];
      const ring = [d, c, b, a];
      s.deck(ring, top, { foot: top - 0.16, side: 0x565656 }, 0x8a8a8a);
      s.use(0x3a3a3a).soffit(ring, top, 0.18);

      // Ribs across it, and a post at either end of every other one.
      const long = Math.hypot(c[0] - d[0], c[1] - d[1]);
      const bays = Math.round(long / 1.25);

      for (let k = 0; k < bays; k++) {
        const t = (k + 0.5) / bays;
        const [p, q] = [between(a, b, t), between(d, c, t)];
        s.use(0x767676).beam(s.at(p, top, 0.03), s.at(q, top, 0.03), 0.1, 0.06);

        if (k % 2) continue;

        for (const u of [0.1, 0.9]) {
          const foot = between(p, q, u);
          const low = ground(foot);
          s.use(0x565656).beam(
            s.at(foot, low, -0.2),
            s.at(foot, top, -0.16),
            0.1
          );
        }
      }
    }

    return s.build();
  },
};

const ROUND: Plan = [-120.5, 1175.3];

/** Which way the post's block is turned: square to the gate. */
const WAY: Plan = [0.84, 0.54];

/** How far up the carved post, and half how wide it is there, m. */
const CARVED: [up: number, half: number][] = [
  [0, 0.11],
  [0.62, 0.11],
  [0.66, 0.15],
  [0.72, 0.09],
  [0.8, 0.15],
  [0.87, 0.09],
  [0.94, 0.15],
  [1, 0.1],
  [1.03, 0.14],
  [1.22, 0.14],
  [1.25, 0.09],
  [1.32, 0.14],
  [1.39, 0.08],
  [1.47, 0.14],
  [1.5, 0.1],
  [1.64, 0.13],
  [1.82, 0.07],
  [1.9, 0.14],
  [2, 0.03],
];

/** Beds with shrubs in them. */
const BEDS: Plan[][] = [
  plans(
    [-129.6, 1176.3],
    [-127.6, 1175],
    [-125.2, 1173.4],
    [-124.9, 1176.6],
    [-126.4, 1178.4]
  ),
  plans(
    [-124.3, 1179.3],
    [-121.9, 1180.7],
    [-116.6, 1183.1],
    [-116, 1182.8],
    [-118.2, 1180.6],
    [-121, 1179.8]
  ),
  plans(
    [-112.6, 1178.9],
    [-110.4, 1179.6],
    [-108.5, 1180.6],
    [-108.5, 1169],
    [-114.3, 1168.8],
    [-114.6, 1170.5],
    [-115.9, 1173],
    [-115.6, 1176.3]
  ),
];

const garden: Monument = {
  id: "hungarianGarden",
  name: "The Hungarian Garden",
  site: Shore.site(ROUND),
  create() {
    const s = new Shore(ROUND);
    const any = chance(1956);
    const h = ground(ROUND);

    s.use(0x363636).post(ROUND, h - 0.2, 1.1, 0.66, WAY);
    s.use(0x4a4a4a);

    const [x, y] = WAY;

    const ring = ([up, half]: [number, number]): Vec[] =>
      [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ].map(([i, j]) =>
        s.at(
          [
            ROUND[0] + (x * i - y * j) * half,
            ROUND[1] + (y * i + x * j) * half,
          ],
          h,
          0.87 + up * 0.92
        )
      );

    s.b.loft(CARVED.map(ring));

    for (const p of plans(
      [-124.9, 1174.3],
      [-119.7, 1170.9],
      [-121.3, 1179.7],
      [-115.9, 1175.6]
    ))
      bench(s, p, [ROUND[0] - p[0], ROUND[1] - p[1]]);
    bench(s, [-139.3, 1183], [0.3, 1]);

    bins(s, [-126.9, 1177.4], [0.6, 0.8], 1);
    bins(s, [-116.9, 1167.6], [0.9, 0.3], 1);
    flagpole(s, [-128.9, 1180.9], 7);

    // The power company's box, done up with a tiled roof.
    const box: Plan = [-132, 1183.6];
    const low = ground(box);

    const corner = (e: number, n: number, up: number) =>
      s.at([box[0] + e + n * 0.07, box[1] + n - e * 0.07], low, up);

    const square = (e: number, n: number, up: number) => [
      corner(-e, -n, up),
      corner(e, -n, up),
      corner(e, n, up),
      corner(-e, n, up),
    ];

    s.use(0x4e4e4e).b.loft([square(1.62, 0.82, -0.2), square(1.62, 0.82, 1.5)]);
    s.use(0x6e6e6e);
    s.b.loft([
      square(1.72, 0.92, 1.5),
      square(1.78, 0.98, 1.56),
      square(1.5, 0.08, 1.86),
    ]);

    // Hedges between the circle and the walk.
    hedge(s, plans([-130.1, 1175.7], [-125.3, 1172.1]), 1, 1.05, 3, 0x404040);
    hedge(s, plans([-124.5, 1171.5], [-118, 1165.9]), 1, 1.05, 4, 0x404040);

    for (const bed of BEDS)
      for (const p of scattered(bed, 1.15, any))
        shrub(s, p, 0.9 + any() * 0.5, any, 0x484848);

    return s.build();
  },
};

export const hungarianGarden: Monument[] = [gate, walk, garden];

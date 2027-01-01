import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, DARK, level, PALE, Shore, TIMBER } from "./shore";
import type { Monument } from "./types";

// Odlins Plaza, between Te Raukura and the Odlins Building: the field of old
// wharf timbers stood on end, the long seats, and the two waka outside the
// wharewaka. The paving they stand on is painted (../waterfront/paving.ts).
//
// Where they all are is off the council's aerial photo of 2025, and the posts'
// 6 m is from the length of their shadows in it. The user's photo shows them:
// split hardwood, each a little out of plumb and cut off where it liked.

const MIDDLE: Plan = [40, -425];

/** The ground, by how far east: the plaza falls towards the wharewaka. */
const ground = ([e]: Plan) =>
  level(
    [
      [10, 2.12],
      [23, 2.25],
      [30, 2.31],
      [38, 2.41],
      [45, 2.48],
      [50, 2.53],
      [57, 2.74],
      [60, 2.86],
    ],
    e
  );

const POSTS: Plan[] = [
  [35.6, -417.8],
  [30.2, -419.9],
  [43, -421.1],
  [37.7, -423.2],
  [50.4, -424.5],
  [23.3, -425.5],
  [36.1, -426.7],
  [44.7, -426.5],
  [30.8, -428.7],
  [48.8, -427.8],
  [43.3, -430],
  [38.1, -432],
  [45.7, -435.2],
];

/** The way the plaza's set out: along the Odlins Building's front. */
const ALONG: Plan = [0.916, -0.401];

const SEATS: [from: Plan, to: Plan, wide: number][] = [
  [[17.7, -440.9], [19.4, -442.4], 0.5],
  [[20.9, -443.3], [22.5, -444.8], 0.5],
  [[57.9, -406.2], [58.3, -411.2], 0.6],
  [[58.4, -412.4], [58.8, -417.2], 0.6],
  [[60.5, -429.3], [61.1, -435.9], 0.45],
  [[61.2, -436.5], [61.9, -443], 0.45],
];

const WAKA: [stern: Plan, bow: Plan][] = [
  [
    [21.2, -411.1],
    [31.9, -418.9],
  ],
  [
    [24.6, -409.4],
    [35.9, -415.9],
  ],
];

export const odlinsPlaza: Monument = {
  id: "odlinsPlaza",
  name: "Odlins Plaza",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const { b } = s;
    const any = chance(5);

    for (const p of POSTS) {
      const h = ground(p);
      const tall = 5.5 + 0.9 * any();
      const [x, y] = [(any() - 0.5) * 0.22, (any() - 0.5) * 0.22];
      const turn = Math.atan2(ALONG[1], ALONG[0]) + (any() - 0.5) * 0.3;
      const tone = 0x68 + Math.floor(any() * 0x22);

      /** Its corners at a height: hewn, so none are quite square. */
      const ring = (up: number, wide: number, slope = 0): Vec[] =>
        Array.from({ length: 4 }, (_, i) => {
          const angle = turn + Math.PI / 4 + (i * Math.PI) / 2;
          const r = (wide / 2) * Math.SQRT2 * (0.94 + 0.12 * any());

          return s.at(
            [
              p[0] + x * (up / tall) + Math.cos(angle) * r,
              p[1] + y * (up / tall) + Math.sin(angle) * r,
            ],
            h,
            up + slope * (i < 2 ? 1 : -1)
          );
        });

      // A dark steel foot, then the timber.
      s.use(0x2e2e2e).post(p, h, 0.34, 0.3, ALONG);
      const cut = 0.03 + 0.08 * any();

      const rings = [
        ring(0.3, 0.44),
        ring(tall * 0.45, 0.43),
        ring(tall, 0.4, cut),
      ];

      s.use(tone * 0x10101);
      b.loft(rings);
      // The split down one side of it.
      s.use(0x3a3a3a).beam(
        s.at(
          [p[0] + Math.cos(turn) * 0.215, p[1] + Math.sin(turn) * 0.215],
          h,
          0.6
        ),
        s.at(
          [
            p[0] + x * 0.9 + Math.cos(turn) * 0.2,
            p[1] + y * 0.9 + Math.sin(turn) * 0.2,
          ],
          h,
          tall * (0.6 + 0.3 * any())
        ),
        0.05,
        0.05
      );
    }

    // Timber seats on concrete feet.
    for (const [from, to, wide] of SEATS) {
      const h = Math.max(ground(from), ground(to));
      s.use(TIMBER).beam(s.at(from, h, 0.4), s.at(to, h, 0.4), wide, 0.13);
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const feet = Math.max(2, Math.round(long / 1.7));
      s.use(DARK);

      for (let i = 0; i < feet; i++)
        s.post(
          between(from, to, (i + 0.5) / feet),
          h - 0.05,
          0.39,
          wide * 0.7,
          [to[0] - from[0], to[1] - from[1]]
        );
    }

    // The angle of wall by the lamp, a seat along its inside.
    const angle: Plan[] = [
      [60, -420.4],
      [56.8, -427.3],
      [61.1, -428.6],
    ];

    const low = (i: number) => ground(angle[i]) - 0.1;
    s.use(PALE).bar(angle, [-0.18, 0.18], [low, low], [0, 0.5]);
    s.use(0x6a6a6a).bar(angle, [-0.75, -0.18], [low, low], [0.3, 0.44]);

    // The low walls behind the two seats beside the trees.
    const kerb: Plan[] = [
      [58.4, -405.6],
      [59.7, -419.6],
    ];

    s.use(PALE).bar(kerb, [-0.12, 0.12], [2.7, 2.86], [0, 0.32]);

    // The waka, on trestles: a hull that's a V, up at both ends, and thwarts.
    for (const [stern, bow] of WAKA) {
      const h = ground(between(stern, bow, 0.5));
      const long = Math.hypot(bow[0] - stern[0], bow[1] - stern[1]);

      const way: Plan = [
        (bow[0] - stern[0]) / long,
        (bow[1] - stern[1]) / long,
      ];

      const at = (d: number, across: number, up: number) =>
        s.at(
          [
            stern[0] + way[0] * d + way[1] * across,
            stern[1] + way[1] * d - way[0] * across,
          ],
          h,
          up
        );

      const stations = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((t) => {
        const wide = 0.62 * Math.sqrt(Math.max(1 - (2 * t - 1) ** 2, 0)) + 0.06;
        const lift = 0.42 * Math.abs(2 * t - 1) ** 3;

        return { d: t * long, wide, keel: 0.42 + lift * 0.6, rim: 1.02 + lift };
      });

      for (const side of [-1, 1])
        for (let i = 1; i < stations.length; i++) {
          const [p, q] = [stations[i - 1], stations[i]];
          const [m, n] = [p, q].map((k) => (k.keel + k.rim) / 2 - 0.08);
          const middle = at((p.d + q.d) / 2, 0, 0.95);
          s.use(0x7e7e7e);
          b.quad(
            middle,
            at(p.d, 0, p.keel),
            at(q.d, 0, q.keel),
            at(q.d, side * q.wide * 0.85, n),
            at(p.d, side * p.wide * 0.85, m)
          );
          b.quad(
            middle,
            at(p.d, side * p.wide * 0.85, m),
            at(q.d, side * q.wide * 0.85, n),
            at(q.d, side * q.wide, q.rim),
            at(p.d, side * p.wide, p.rim)
          );
          s.use(0xc6c6c6);
          s.beam(
            at(p.d, side * p.wide, p.rim),
            at(q.d, side * q.wide, q.rim),
            0.08,
            0.1
          );
        }

      // What's seen down inside, and the thwarts over it.
      s.use(0xb8b8b8);
      b.polygon(at(long / 2, 0, -2), [
        ...stations.map((k) => at(k.d, -k.wide * 0.8, 0.8)),
        ...stations.toReversed().map((k) => at(k.d, k.wide * 0.8, 0.8)),
      ]);
      s.use(0x6c6c6c);

      for (let k = 1; k < 10; k++) {
        const t = k / 10;
        const wide = 0.62 * Math.sqrt(1 - (2 * t - 1) ** 2);
        s.beam(at(t * long, -wide, 0.96), at(t * long, wide, 0.96), 0.16, 0.05);
      }

      for (const t of [0.25, 0.75]) {
        s.use(0x4c4c4c).beam(
          at(t * long, -0.6, 0.45),
          at(t * long, 0.6, 0.45),
          0.1
        );

        for (const side of [-0.5, 0.5])
          s.beam(at(t * long, side, -0.05), at(t * long, side, 0.45), 0.08);
      }
    }

    s.twinLamp([62.4, -412.8], 2.84, [0.9, -0.4]);
    s.twinLamp([64, -442], 2.84, [0.9, -0.4]);

    return s.build();
  },
};

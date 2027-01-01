import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bikeStands,
  boomLamp,
  groundOf,
  planting,
  treeGuard,
} from "./courtenayParts";

// Courtenay Place Park, the wedge of brick between Taranaki Street and the St
// James: eight light boxes along the kerb, seventeen seats that lean out over
// the paving, and the young ginkgos' guards between them.
//
// Where everything is, and the paving (plans/courtenayPlace.json), is off the
// council's aerial photo of 2025, with the council's plan of 2008 to say what
// it all was. The seats' shape is from photos of when they opened, the light
// boxes' 3 m is the council's own figure and bears out their shadows, and the
// clock's 4 m is as well. Guessed: the clock's head, since no photo of it was
// to hand, how high the beds round the old toilets are, and the marble's
// carving, which is only its lumps. The light boxes' pictures change, so
// they're blank.

const MIDDLE: Plan = [-15, -792];
const ground = groundOf("courtenayPlace");

/** The way the building line runs, and the kerb. */
const ALONG: Plan = [0.916, -0.401];
const KERB: Plan = [0.79, -0.61];

/** Each one's middle, and whether its faces are to the north and south. */
const LIGHT_BOXES: [at: Plan, across: boolean][] = [
  [[-21, -784.05], true],
  [[-18.35, -786.4], false],
  [[-10.2, -792.55], true],
  [[-7.95, -794.6], false],
  [[0.5, -800.85], true],
  [[2.6, -802.7], false],
  [[10.3, -808.65], true],
  [[13.3, -811.1], false],
];

/** The timber top's middle, and that of the plate in the paving it's off. */
const SEATS: [top: Plan, plate: Plan][] = [
  [
    [-40.9, -787.95],
    [-39.35, -788.45],
  ],
  [
    [-41.9, -790.05],
    [-40.4, -790.65],
  ],
  [
    [-34.4, -790.65],
    [-35.95, -789.95],
  ],
  [
    [-35.5, -792.75],
    [-37.05, -792.15],
  ],
  [
    [-28.9, -793.1],
    [-27.35, -793.65],
  ],
  [
    [-29.9, -795.4],
    [-28.35, -796],
  ],
  [
    [-24.3, -795.1],
    [-25.8, -794.4],
  ],
  [
    [-25.4, -797.4],
    [-26.9, -796.75],
  ],
  [
    [-23.1, -785.5],
    [-21.75, -786.5],
  ],
  [
    [-24.6, -787.3],
    [-23.3, -788.3],
  ],
  [
    [-20.4, -790.7],
    [-21.6, -789.65],
  ],
  [
    [-18.9, -788.85],
    [-20.1, -787.8],
  ],
  [
    [-12.75, -793.9],
    [-11.4, -794.9],
  ],
  [
    [-14.15, -795.6],
    [-12.85, -796.7],
  ],
  [
    [-8.5, -797.1],
    [-9.7, -796],
  ],
  [
    [-10, -799.2],
    [-11.2, -798.1],
  ],
  [
    [-2.1, -802.1],
    [-0.75, -803.2],
  ],
];

/** The grates, as the aerial has them. */
const GRATES: Plan[] = [
  [-44.6, -788.5],
  [-43.5, -786.5],
  [-38.1, -789.1],
  [-38.9, -791.7],
  [-29.8, -790.5],
  [-32, -791.5],
  [-31.5, -795],
  [-33, -794],
  [-22, -796.2],
  [-23.4, -798.3],
  [-26.4, -783.3],
  [-24, -782],
  [-15.5, -788.5],
  [-16.4, -790.7],
  [-18.5, -792.3],
  [-14.5, -792.3],
  [-16.5, -794.5],
  [-11.4, -790.8],
  [-19, -797.9],
  [-21, -800.3],
  [-6, -798.8],
  [-7.7, -800.4],
  [-5.5, -802.3],
  [-8.5, -803.9],
  [-7, -805.5],
  [-2.3, -800.3],
  [5.1, -804.7],
];

const LAMPS: [post: Plan, lamp: Plan][] = [
  [
    [-18.3, -784.3],
    [-20.3, -786.5],
  ],
  [
    [-7.7, -792.5],
    [-9.7, -794.7],
  ],
  [
    [2.7, -800.9],
    [0.8, -803.3],
  ],
  [
    [12.9, -808.9],
    [11.2, -811.2],
  ],
];

/** A box 3 m high, on a dark foot, lit from inside. */
function lightBox(s: Shore, p: Plan, across: boolean) {
  const h = ground(p);
  const [long, deep] = [0.62, 0.19];

  const at = (a: number, b: number, up: number) =>
    s.at([p[0] + (across ? a : b), p[1] + (across ? b : a)], h, up);

  const block = (a: number, b: number, low: number, high: number) =>
    s.b.loft(
      [low, high].map((up) => [
        at(-a, -b, up),
        at(a, -b, up),
        at(a, b, up),
        at(-a, b, up),
      ])
    );

  s.use(0x2e2e2e);
  block(long - 0.04, deep + 0.03, -0.15, 0.28);
  s.use(0x6a6a6a);
  block(long, deep, 0.28, 3);

  for (const side of [-1, 1]) {
    const b = side * (deep + 0.012);
    s.use(0x9a9a9a, 0x6e6e6e);
    s.b.quad(
      at(0, 0, 1.6),
      at(-long + 0.07, b, 0.42),
      at(long - 0.07, b, 0.42),
      at(long - 0.07, b, 2.9),
      at(-long + 0.07, b, 2.9)
    );
  }
}

/** A plate let into the bricks that folds up, back, and out under slats. */
function seat(s: Shore, top: Plan, plate: Plan) {
  const long = Math.hypot(top[0] - plate[0], top[1] - plate[1]);
  const [x, y] = [(top[0] - plate[0]) / long, (top[1] - plate[1]) / long];
  const bend = ground([plate[0] + x * 0.6, plate[1] + y * 0.6]);

  /** `d` is from the plate's middle towards the top's. The plate's flat to
   * the ground, and the rest of it's level. */
  const at = (d: number, across: number, up: number) => {
    const p: Plan = [
      plate[0] + x * d + y * across,
      plate[1] + y * d - x * across,
    ];

    return s.at(p, d < 0.65 ? ground(p) : bend, up);
  };

  const wide = 0.48;

  const fold: [d: number, up: number][] = [
    [-0.62, 0.07],
    [0.56, 0.07],
    [0.95, 0.38],
    [2.2, 0.4],
    [2.2, 0.34],
    [1.02, 0.28],
    [0.64, -0.04],
    [-0.62, -0.1],
  ];

  s.use(0x4c4c4c).b.loft(
    [-wide, wide].map((across) => fold.map(([d, up]) => at(d, across, up))),
    { caps: false }
  );

  for (const side of [-1, 1]) {
    const across = side * wide;
    const inside = at(0.8, 0, 0.2);

    for (const [i, j] of [
      [0, 1],
      [1, 2],
      [2, 3],
    ])
      s.b.quad(
        inside,
        at(fold[i][0], across, fold[i][1]),
        at(fold[j][0], across, fold[j][1]),
        at(fold[7 - j][0], across, fold[7 - j][1]),
        at(fold[7 - i][0], across, fold[7 - i][1])
      );
  }

  for (let i = 0; i < 7; i++) {
    const across = (i - 3) * 0.147;
    s.use(i % 3 ? 0x969696 : 0x8a8a8a);
    s.beam(at(0.92, across, 0.45), at(2.28, across, 0.45), 0.125, 0.06);
  }
}

const park: Monument = {
  id: "courtenayPlacePark",
  name: "Courtenay Place Park",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const [p, across] of LIGHT_BOXES) lightBox(s, p, across);

    for (const [top, plate] of SEATS) seat(s, top, plate);

    for (const [i, p] of GRATES.entries())
      treeGuard(s, p, ground, i < 10 ? ALONG : KERB);

    for (const [post, lamp] of LAMPS) boomLamp(s, post, lamp, ground);

    bikeStands(s, [-18.2, -800.6], [-14, -802.4], 3, ground);
    bench(s, [22.6, -817.7], [21, -816.4], ground);

    return s.build();
  },
};

/** The stone's outline, from the drum up: how wide, and how far off middle. */
const MARBLE: [up: number, wide: number, deep: number, e: number][] = [
  [0.55, 0.38, 0.32, 0],
  [0.8, 0.36, 0.3, 0.03],
  [1.05, 0.24, 0.22, 0.02],
  [1.25, 0.26, 0.24, -0.04],
  [1.5, 0.36, 0.28, -0.05],
  [1.75, 0.34, 0.26, -0.02],
  [1.95, 0.2, 0.17, 0.03],
];

const corner: Monument = {
  id: "courtenayPlaceCorner",
  name: "the Taranaki Street end of Courtenay Place Park",
  site: Shore.site([-40, -775]),
  create() {
    const s = new Shore([-40, -775]);
    const { b } = s;
    const any = chance(21);

    // The marble, on its drum.
    const stone: Plan = [-33.2, -781.6];
    const h = ground(stone);
    b.sides = 8;
    s.use(0x3a3a3a);
    b.cylinder(s.at(stone, h, -0.1), s.at(stone, h, 0.55), 0.5);
    s.use(0xc4c4c4);
    b.loft(
      MARBLE.map(([up, wide, deep, e]) =>
        Array.from({ length: 7 }, (_, i): Vec => {
          const angle = (i / 7) * Math.PI * 2 + up * 0.5;
          const k = 0.86 + 0.28 * any();

          return s.at(
            [
              stone[0] + e + Math.cos(angle) * wide * k,
              stone[1] + Math.sin(angle) * deep * k,
            ],
            h,
            up + (up > 0.6 ? 0.08 * (any() - 0.5) : 0)
          );
        })
      )
    );

    // The clock: an iron column, and a face on each side.
    const clock: Plan = [-29.3, -777.7];
    const foot = ground(clock);
    s.use(0x3c3c3c);
    s.post(clock, foot - 0.05, 0.5, 0.42, KERB);
    b.cylinder(s.at(clock, foot, 0.4), s.at(clock, foot, 3.2), 0.11);
    s.post(clock, foot, 0.9, 0.3, KERB);
    b.loft(
      [
        [3.15, 0.14],
        [3.3, 0.36],
        [3.95, 0.36],
        [4.12, 0.1],
      ].map(([up, r]) =>
        [0, 1, 2, 3].map((i): Vec => {
          const angle =
            Math.atan2(KERB[1], KERB[0]) + ((i + 0.5) * Math.PI) / 2;

          return s.at(
            [
              clock[0] + Math.cos(angle) * r * Math.SQRT2 * 0.8,
              clock[1] + Math.sin(angle) * r * Math.SQRT2 * 0.8,
            ],
            foot,
            up
          );
        })
      )
    );
    s.use(0xa0a0a0, 0x8c8c8c);

    for (let i = 0; i < 4; i++) {
      const angle = Math.atan2(KERB[1], KERB[0]) + (i * Math.PI) / 2;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];

      const face = Array.from({ length: 10 }, (_, k): Vec => {
        const turn = (k / 10) * Math.PI * 2;
        const a = Math.cos(turn) * 0.24;

        return s.at(
          [clock[0] + x * 0.3 - y * a, clock[1] + y * 0.3 + x * a],
          foot,
          3.63 + Math.sin(turn) * 0.24
        );
      });

      b.polygon(s.at(clock, foot, 3.63), face);
    }

    // The beds along the old toilets' north side and round its east end.
    planting(
      s,
      [
        [-47.4, -766],
        [-45.4, -766.4],
        [-42.5, -767.9],
        [-39.6, -768.5],
        [-38, -770.5],
        [-38.6, -772.6],
        [-39.8, -772.2],
        [-39.9, -770.3],
        [-47, -767],
      ],
      ground,
      { gap: 0.9, tall: 1.3, leaves: 11, seed: 31 }
    );
    bikeStands(s, [-48.8, -788], [-47.6, -788.5], 2, ground);

    return s.build();
  },
};

export const courtenayPlace: Monument[] = [park, corner];

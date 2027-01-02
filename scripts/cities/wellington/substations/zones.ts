import { GRAVEL, type Spot, type Yard } from "./kit";
import { across, closed, pit, poles } from "./parts";
import type { Platform } from "./types";

// The streets' own substations that have their plant outdoors: a transformer or
// two in a pen behind a house-sized switch room. Positions and heights are off
// the 1 m lidar and the aerial photo of 2025; what each thing looks like is
// generic (./kit.ts). Most of the others are only buildings, which are the
// city's own. Trentham's is past where the scene goes.

const BARE = 0x9a9a9a;
const WHITE = 0xd4d4d4;

const PEN: Spot[] = [
  [-13.8, 12.7],
  [13.4, 12.7],
  [13.4, -13.4],
  [-13.8, -13.4],
];

export const wainuiomata: Platform[] = [
  {
    id: "yard",
    at: [13618, 2596],
    turn: -26,
    level: 90.9,
    fall: -0.014,
    build(y) {
      y.ground(PEN, GRAVEL, 1);
      y.fence(closed(PEN), 2.2);
      pit(y, [-9.6, -3.2], [5.4, 12], 0.5);
      across(y, [-6.4, 8.8], [6, 4.8], 4.4, { tall: 1.4 });
      pit(y, [-12, 13], [-8.8, -3.2], 0.6);
      y.transformer([-5.6, -6], [5.4, 3.8], 3.9, { tall: 1.2 });
      y.transformer([4.6, -6], [4.6, 3.6], 3.9, { tall: 1.2 });
      y.box([9.6, -6], [3, 2.8], [0, 4.6], WHITE);
      y.box([12.2, -6.4], [1.2, 2], [0, 1.6], BARE);
      y.wall(
        [
          [0, -3],
          [0, -8.6],
        ],
        6,
        { thick: 0.5, tone: 0xaaaaaa }
      );

      // Where the lines from the poles over the fence come down.
      poles(
        y,
        [
          [-12.4, 1.6],
          [-12.4, -3],
          [-3.6, 4],
          [-3.6, -2.8],
        ],
        7.4
      );
      y.bar([-12.4, 1.6], 7, [-12.4, -3], 7, 0.18);
      y.bar([-3.6, 4], 7, [-3.6, -2.8], 7, 0.18);

      for (const v of [0.8, -0.7, -2.2]) {
        y.isolator([-8, v], 4.4, 2, "u");

        if (!y.lod) y.bar([-12.4, v], 6.9, [-9, v], 4.5, 0.05);
      }

      y.gantry(
        [
          [1, -2.6],
          [5.6, -2.2],
        ],
        5.4,
        { beam: 0.4, foot: 0.5, wide: 0.4 }
      );

      for (const u of [2.4, 7.2])
        for (const v of [1.8, 6.2]) y.bar([u, v], 0, [u, v], 4.4, 0.18);

      for (const v of [1.8, 6.2]) y.bar([2.4, v], 4.3, [7.2, v], 4.3, 0.16);

      for (const u of [2.4, 7.2]) y.bar([u, 1.8], 4.3, [u, 6.2], 4.3, 0.16);

      for (const v of [2.8, 4, 5.2]) y.isolator([2.4, v], 5.2, 1.2, "u");
    },
  },
];

export const porirua: Platform[] = [
  {
    id: "yard",
    at: [5978, 16330],
    turn: 8,
    level: 9.3,
    fall: 0.04,
    build(y) {
      y.ground(
        [
          [0.2, -1.4],
          [9.8, -1.4],
          [9.8, 10.6],
          [0.2, 10.6],
        ],
        GRAVEL,
        0.8
      );

      for (const v of [7.4, -0.6]) {
        pit(y, [-7.2, 0], [v - 3, v + 2.9], 0.8);
        y.turned([-3.6, v], 180, () =>
          y.transformer([0, 0], [6.8, 4.6], 4.9, { tall: 1.4 })
        );
      }

      y.box([3.8, -5], [2.6, 2.4], [0, 2], BARE);
      y.fence(
        closed([
          [2.2, -3.6],
          [5.4, -3.6],
          [5.4, -6.5],
          [2.2, -6.5],
        ]),
        2
      );

      for (const p of [
        [1.4, 9.6],
        [2.6, -1.3],
        [1.6, -5.4],
      ] satisfies Spot[])
        y.round(p, 0.5, [0, 1.1], BARE);

      // Under the trees: the lidar has them, not its roof.
      y.shed([-17.5, -5.2], [14, 5], 2.8, {
        ridge: 0.9,
        tone: BARE,
        roof: 0x5c5c5c,
        turn: 44,
      });
    },
  },
];

/** Two transformers in one pen, switches down one side and fins the other. */
function pair(y: Yard) {
  const pen: Spot[] = [
    [-1.4, 15.6],
    [6.6, 15.4],
    [5.8, -3.5],
    [-1.8, -3.2],
  ];

  y.ground(pen, 0x5e5e5e, 1);
  y.wall(closed(pen), 0.9, { thick: 0.3 });

  for (const v of [10.2, 0.4]) {
    y.transformer([3, v], [5.4, 4.8], 3.7, { tall: 1.2 });

    for (const i of [-1.4, 0, 1.4]) {
      y.post([0, v + i], 3, { stack: 0.9, leg: 0.14 });

      if (!y.lod) y.bar([0, v + i], 3.1, [2, v + i * 0.6], 3.4, 0.05);
    }

    y.bar([0, v - 2], 2, [0, v + 2], 2, 0.12);
  }
}

export const tawa: Platform[] = [
  {
    id: "yard",
    at: [4186, 12177],
    turn: -3,
    level: 30.35,
    build(y) {
      pair(y);
      y.box([5.4, 17], [1.4, 1.8], [0, 1.6], BARE);
      y.fence(
        closed([
          [4.2, 18.2],
          [6.5, 18.2],
          [6.5, 15.9],
          [4.2, 15.9],
        ]),
        1.8
      );
      y.round([3.1, -9.6], 0.45, [0, 1.2], BARE);
      y.round([4, -9.6], 0.45, [0, 1.2], BARE);
    },
  },
];

export const petone: Platform[] = [
  {
    id: "yard",
    at: [8933, 7018],
    turn: -26,
    level: 2.1,
    build(y) {
      pit(y, [-5, 0.4], [0.6, 7.8], 0.5);
      y.fence(
        [
          [-6, 0],
          [-6, 8.3],
          [13, 8.3],
        ],
        1.8
      );
      across(y, [-2.5, 4], [6, 4.4], 3.9, { tall: 1.3 });

      // The rest of it's a store: drums of cable, and ducts in bundles.
      for (const v of [2, 4.4, 6.8])
        y.drum([5.2, v - 0.6], [5.2, v + 0.6], 1.1, 1.1, 0x5a5a5a);

      for (const v of [3, 5.6])
        y.drum([11.2, v - 0.6], [11.2, v + 0.6], 1.1, 1.1, 0x484848);

      for (const u of [-3, 3.7, 10.4])
        for (const v of [9.4, 11.6])
          y.box([u, v], [6.2, 1.7], [0.1, 1.7], 0xb0b0b0);
    },
  },
];

export const korokoro: Platform[] = [
  {
    id: "yard",
    at: [7803, 6918],
    turn: 5,
    level: 3.9,
    build(y) {
      // Transformers for the streets, in a row along the switch room.
      if (y.lod === 2) y.box([-0.7, -1.2], [3.2, 9.2], [0, 1.4], WHITE);
      else
        for (const v of [2.6, 0.6, -1.3, -3.2, -5]) {
          y.box([-0.7, v], [3.1, 1.5], [0, 1.3], BARE);
          y.box([-0.7, v], [3.3, 1.7], [1.3, 1.42], WHITE);

          // Their doors, and the fins behind.
          if (!y.lod)
            for (const u of [-1.5, -0.7, 0.1])
              y.box([u, v], [0.7, 1.62], [0.12, 1.2], 0x8c8c8c);
        }

      y.box([-1.2, 5.9], [2.6, 1.6], [0, 1.9], 0x828282);
      y.fence([
        [-7.2, 7],
        [1.2, 7],
        [1.2, -5.6],
        [-7.2, -6.8],
      ]);
    },
  },
];

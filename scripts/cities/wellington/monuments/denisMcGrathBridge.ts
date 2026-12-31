import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Monument } from "./types";

// The Denis McGrath Bridge, the concrete footbridge over the motorway between
// Bolton Street's old cemetery and its lower half. The council's survey has it
// as a bare beam in one block with the wooded bank at its west end, and a fan
// of triangles for the knoll the other end winds down.
//
// The line, the fall, the depth and the three piers are from the council's
// textured survey of 2022, and the winding end from its aerial photo of 2025.
// Guessed: how high the parapets stand over the deck, the beam under it, and
// what holds up the winding end, which trees hide in every photo.
//
// The site is the middle of the bridge. x is east and z is south.

const PARAPET = 0x9a9a9a;
const DECK = 0x868686;
const CONCRETE = 0x8c8c8c;

/** The middle pier's place, and a height for y to start from. */
const [EAST, NORTH, BASE] = [1748517.5, 5428774.7, 30];

/** Heights along it are the survey's, drawn as the terrain exaggerates them. */
const STEEP = 1.15;

/** Down the middle of the deck, from the west: NZTM, and m above the sea. */
const LINE = [
  [1748476.2, 5428772.2, 39.6],
  [1748491, 5428773.1, 38],
  [1748510, 5428774.25, 35.9],
  [1748530, 5428775.45, 33.7],
  [1748547, 5428776.5, 31.85],
  [1748552, 5428777, 31.3],
  [1748555, 5428778.1, 30.9],
  [1748558, 5428780.6, 30.45],
  [1748560.2, 5428783.7, 29.9],
  [1748561.6, 5428787, 29.45],
  [1748561.85, 5428790, 29],
  [1748561.6, 5428793, 28.5],
  [1748559.9, 5428797.1, 27.8],
  [1748557.7, 5428799.7, 27.2],
  [1748554.15, 5428802.2, 26.75],
  [1748552.2, 5428803.5, 26.65],
].map(([e, n, h]): Vec => [e - EAST, (h - BASE) * STEEP, NORTH - n]);

/** Half the bridge's width, how thick its parapets are and how high, m. */
const HALF = 1.7;
const THICK = 0.18;
const HIGH = 1.1;

/** Its deck's depth, and the beam's under it, m. */
const SLAB = 0.35;
const BEAM = 0.75;

/** The last of the line the beam runs under; it winds down after that. */
const STRAIGHT = 5;

/** From here on it's on a wall, not columns. */
const WALLED = 11;

/** How far along the line's x each pier is, and the drawn ground there. */
const PIERS = [
  [-18.2, 32.6],
  [0, 31.5],
  [18.2, 30.2],
] as const;

/** And the columns under the end that winds down, by their place in the line. */
const COLUMNS = [7, 10];

const last = LINE.length - 1;

/** The way from each place in the line to the next. */
const WAYS = LINE.slice(1).map((q, i): readonly [number, number] => {
  const [x, z] = [q[0] - LINE[i][0], q[2] - LINE[i][2]];
  const long = Math.hypot(x, z);

  return [x / long, z / long];
});

/** The way across it at each, longer at a corner so that it stays as wide. */
const RIGHT = LINE.map((_, i): readonly [number, number] => {
  const [ax, az] = WAYS[Math.max(i - 1, 0)];
  const [bx, bz] = WAYS[Math.min(i, last - 1)];
  const [x, z] = [-(az + bz), ax + bx];
  const k = 2 / (x * x + z * z);

  return [x * k, z * k];
});

const at = (i: number, across: number, up: number): Vec => [
  LINE[i][0] + RIGHT[i][0] * across,
  LINE[i][1] + up,
  LINE[i][2] + RIGHT[i][1] * across,
];

/** A bar along the line, from one place in it to another. */
function along(
  b: ModelBuilder,
  [from, to]: readonly [number, number],
  [left, right]: readonly [number, number],
  low: (i: number) => number,
  high: number
) {
  for (let i = from; i < to; i++)
    b.loft(
      [i, i + 1].map((k) => [
        at(k, left, low(k)),
        at(k, right, low(k)),
        at(k, right, high),
        at(k, left, high),
      ]),
      { caps: false }
    );

  for (const [k, next] of [
    [from, from + 1],
    [to, to - 1],
  ])
    b.quad(
      at(next, (left + right) / 2, high),
      at(k, left, low(k)),
      at(k, right, low(k)),
      at(k, right, high),
      at(k, left, high)
    );
}

/** The deck's height at a place on the straight. */
const levelAt = (x: number) => {
  const i = LINE.findIndex(([e]) => e >= x);
  const [p, q] = [LINE[i - 1], LINE[i]];
  const t = (x - p[0]) / (q[0] - p[0]);

  return { y: p[1] + (q[1] - p[1]) * t, z: p[2] + (q[2] - p[2]) * t };
};

export const denisMcGrathBridge: Monument = {
  id: "denisMcGrathBridge",
  name: "Denis McGrath Bridge",
  site: [EAST, NORTH, BASE],
  gone: [
    {
      outline: [
        [-29.3, -2.1],
        [-39.9, -14.7],
        [-42.4, -11.3],
        [-41.8, 3.8],
        [-38.5, 10],
        [-27.8, 19.9],
        [-27.8, 4.3],
        [31.6, 0.3],
        [31.3, -3.2],
        [-28.1, 0.6],
      ],
      high: 13,
      dark: true,
    },
    {
      outline: [
        [40.7, -25.9],
        [36.6, -25.9],
        [32.5, -22.7],
        [30.4, -15],
        [31.4, -11.3],
        [35.9, -5.1],
        [31.3, -3.2],
        [31.6, 0.3],
        [38.2, -2.1],
        [47.8, -0.5],
        [53, -2.1],
        [53.9, -6.9],
        [53.7, -12],
        [50.4, -18],
        [45.6, -22.9],
        [43.1, -23.8],
      ],
      high: 3,
      dark: true,
    },
  ],
  create() {
    const b = new ModelBuilder();
    const whole = [0, last] as const;
    b.use(DECK);
    along(b, whole, [THICK - HALF, HALF - THICK], () => -SLAB, 0);
    b.use(PARAPET);
    along(b, whole, [-HALF, THICK - HALF], () => -SLAB, HIGH);
    along(b, whole, [HALF - THICK, HALF], () => -SLAB, HIGH);
    b.use(CONCRETE);
    along(b, [0, STRAIGHT], [-0.8, 0.8], () => -SLAB - BEAM, -SLAB);
    // The wall under its foot goes down to the ground and a bit.
    along(
      b,
      [WALLED, last],
      [-HALF + 0.1, HALF - 0.1],
      (k) => Math.min(29 - BASE * STEEP - LINE[k][1] - 1, -SLAB - 0.4),
      -SLAB
    );

    for (const [x, ground] of PIERS) {
      const { y, z } = levelAt(x);
      const foot = ground - BASE * STEEP - 1;
      b.box(
        [x - 0.5, foot, z - 0.4],
        [x + 0.5, y - SLAB - BEAM + 0.1, z + 0.4]
      );
    }

    for (const i of COLUMNS) {
      const [x, y, z] = LINE[i];
      b.cylinder([x, 29 - BASE * STEEP - 1, z], [x, y - SLAB + 0.05, z], 0.35);
    }

    return { solid: b.build() };
  },
};

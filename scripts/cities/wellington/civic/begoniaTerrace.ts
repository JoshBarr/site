import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { umbrella } from "../umbrellas/shape";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The café terrace at the south-east end of Begonia House: umbrellas, and the
// tables and chairs under them.
//
// The council's 2022 survey took each umbrella for a little building, with
// walls to the ground. Where they stand, how big and tall they are and how
// dark is off that and the photos on it. The white caps, the white chairs and
// the wooden tables are off its 2025 aerial photo, by when the square ones had
// moved. There's no photo from the ground, so how their cloth hangs, and which
// way the tables are turned, is a guess.

const CHARCOAL = 0x3a3a3a;
const BLACK = 0x2e2e2e;
const WHITE = 0xc8c8c8;

/** One was blue. */
const FADED = 0x6c6c6c;

const TIMBER = 0x626262;
const CHAIR = 0xc4c4c4;

/** Where each round one is, how high it goes, and its cloth. */
const ROUND: [x: number, z: number, top: number, cloth?: number][] = [
  [24.48, 8.77, 3.02, WHITE],
  [25.62, 10.35, 3.02, WHITE],
  [27.42, 10.67, 2.98],
  [28.21, 8.26, 3.02],
  [29.61, 9.45, 3.02],
  [29.99, 6.7, 3.02],
  [32.84, 5.52, 3.02],
  [33.13, 10.44, 3.06],
  [33.88, 7.69, 2.99],
  [35.18, 4.64, 3.06],
  [35.21, 12.04, 3.04],
  [35.49, 6.61, 2.98],
  [36.21, 9.06, 3.01],
  [36.28, 13.66, 3.04, FADED],
  [37.02, 3.25, 3.05],
  [37.58, 6.93, 3.06],
  [37.94, -1.24, 2.98],
  [39.1, 9.37, 3.04],
  [39.14, 4.71, 2.95],
  [39.84, -0.05, 2.98],
  [40.51, 6.95, 3.01],
  [41.08, 5.34, 2.93],
  [42, 1.91, 2.98],
  [42.4, -0.51, 2.98],
];

/** The square ones, in a row along the glasshouse. */
const SQUARE: [x: number, z: number, top: number][] = [
  [17.05, 0.18, 3.35],
  [19.43, 2.1, 3.42],
  [21.65, 3.83, 3.38],
  [23.86, 5.55, 3.33],
  [26.15, 7.1, 3],
];

/** Which way that row runs, and half of what each one covers, m. */
const ROW = Math.atan2(0.6024, 0.7982);
const HALF = 1.38;

const RADIUS = 1.2;
const RIBS = 8;

/** What's paved slopes a little, in the model's own metres. */
const ground = (x: number, z: number) => 0.01 + 0.0065 * x - 0.003 * z;

/** A table round the pole, and a chair at each of its sides. */
function table(b: ModelBuilder, [x, z]: Place, turn: number) {
  const foot = ground(x, z);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];

  const put = (u: number, y: number, v: number): Vec => [
    x + u * cos - v * sin,
    foot + y,
    z + u * sin + v * cos,
  ];

  const flat = (half: number, y: number): Vec[] => [
    put(-half, y, -half),
    put(half, y, -half),
    put(half, y, half),
    put(-half, y, half),
  ];

  b.use(TIMBER);
  b.loft([flat(0.42, 0.7), flat(0.42, 0.75)]);

  b.use(CHAIR);

  for (const [du, dv] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    /** On a chair: across it, up, and back from the table. */
    const on = (across: number, y: number, back: number) =>
      put(du * back - dv * across, y, dv * back + du * across);

    const [l, r, near, far] = [-0.21, 0.21, 0.46, 0.88];
    const under = on(0, 0.2, 0.67);

    // Thin enough to be one sheet each: seat, back and legs.
    b.quad(
      under,
      on(l, 0.44, near),
      on(r, 0.44, near),
      on(r, 0.44, far),
      on(l, 0.44, far)
    );
    b.quad(
      under,
      on(l, 0.44, far),
      on(r, 0.44, far),
      on(r, 0.84, far + 0.06),
      on(l, 0.84, far + 0.06)
    );

    for (const side of [l, r])
      for (const back of [near + 0.02, far - 0.05])
        b.quad(
          under,
          on(side, 0, back),
          on(side, 0, back + 0.035),
          on(side, 0.42, back + 0.035),
          on(side, 0.42, back)
        );
  }
}

export function terrace(b: ModelBuilder) {
  for (const [i, [x, z, top, cloth = CHARCOAL]] of ROUND.entries()) {
    umbrella(b, {
      at: [x, z],
      foot: ground(x, z),
      top,
      cloth,
      radius: RADIUS,
      sides: RIBS,
      turn: i * 0.61,
      fall: 0.4,
      fringe: 0,
    });
    table(b, [x, z], i * 0.61);
  }

  for (const [x, z, top] of SQUARE) {
    umbrella(b, {
      at: [x, z],
      foot: ground(x, z),
      top,
      cloth: BLACK,
      radius: HALF * Math.SQRT2,
      sides: 4,
      turn: ROW + Math.PI / 4,
      fall: 0.55,
      fringe: 0.12,
    });
    table(b, [x, z], ROW);
  }
}

/** The survey's umbrellas, for the city's tiles to leave out. */
export const surveyed: NonNullable<Civic["gone"]> = [
  // The row, and those round its end, up to the glass.
  {
    outline: [
      [16.8, -2.4],
      [20, -1.3],
      [27, 4.2],
      [30.6, 5.1],
      [31.6, 6.4],
      [31.4, 9.9],
      [27.9, 12.1],
      [25.9, 11.9],
      [24.7, 11.75],
      [23.2, 9.95],
      [22.2, 8.1],
      [14.4, 1],
    ],
    high: 4,
    dark: true,
  },
  // The rest, across the path.
  {
    outline: [
      [31.3, 4],
      [36, -2.9],
      [44.2, -2.9],
      [44.2, 8.2],
      [40.6, 11],
      [38, 15.3],
      [35.7, 15.1],
      [33.4, 11.9],
      [31.6, 11.2],
    ],
    high: 4,
    dark: true,
  },
];

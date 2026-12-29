import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { FlatLetters, finished, Spot } from "./forms";
import type { Monument } from "./types";

// The Australian Memorial at Pukeahu, by Tonkin Zulaikha Greer, of 2015:
// fifteen columns of rough red sandstone on the slope across from the
// Carillon, with bands of the same stone running out between them.
//
// Where the columns, the low blocks and the bands are is from the council's
// aerial photo of 2025, checked against one from the front on Wikimedia
// Commons (2015). Two of the columns are under trees there, so theirs is from
// that photo. The courses, the black granite let into some of them and the low
// blocks are from it and the architects' own photos, and so is the floodlight.
// The columns' 6 m is Veterans' Affairs Australia's.
//
// How rough each stone is, and its grey, are made up. The granite's names and
// badges are left out, but for ANZAC on the middle one.
//
// x is to the right from the front, and z comes toward the Carillon.

type Granite = "strip" | "side" | "panel";

/** Where each column stands, and the granite on it. */
const COLUMNS: readonly (readonly [x: number, z: number, black?: Granite])[] = [
  [-10.3, 3.17],
  [-8.57, -2.53],
  [-7.15, 3.6],
  [-5.38, 2.18],
  [-2.74, 5.65, "strip"],
  [-0.65, 2.59, "side"],
  [0.6, -0.38, "panel"],
  [1.87, 5.2, "strip"],
  [2.08, -1.47],
  [3.22, 3.16],
  [5.2, -0.13],
  [6.97, -1.8],
  [7.04, 2.78, "panel"],
  [9.58, 1.97],
  [11.3, 4.04],
];

/** The low blocks, each with a black end to the right. */
const BLOCKS = [
  [-5.4, 5],
  [0.95, 8.1],
  [7, 5.2],
] as const;

/** Bands in the paving: where across, and how far out they come. */
const BANDS = [
  [-10.4, 7.1],
  [-8.6, 6.4],
  [-6.75, 7.7],
  [-4.9, 10.6],
  [-2.35, 12.4],
  [0.63, 14.6],
  [3.2, 13.3],
  [5.4, 12],
  [7.4, 11.2],
  [9.6, 10.3],
  [11.6, 9.1],
] as const;

const COURSES = 10;
const COURSE = 0.62;
const HALF = 0.62;

const STONE = [0x747474, 0x6c6c6c, 0x7c7c7c, 0x707070, 0x787878];
const BAND = 0x808080;
const BLACK = 0x3a3a3a;
const CUT = 0x9a9a9a;

/** How far stone n is out of true, from -1 to 1. */
const rough = (n: number) => {
  const wave = Math.sin(n * 127.1 + 11.7) * 43758.5453;

  return (wave - Math.floor(wave)) * 2 - 1;
};

/** One stone: its top and bottom sawn, its sides broken, so it swells. */
function stone(s: Spot, [x, y, z]: Vec, [w, h, d]: Vec, seed: number) {
  const ring = (at: number, out: number, k: number): Vec[] =>
    [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ].map(([i, j], corner) => [
      x + i * (w + out + rough(seed + k + corner) * 0.022),
      y + at,
      z + j * (d + out + rough(seed + k + corner + 9) * 0.022),
    ]);

  s.use(STONE[Math.floor((rough(seed) + 1) * 2.5) % STONE.length], 0x141414);
  s.loft([
    ring(0.012, -0.014, 0),
    ring(h * (0.42 + rough(seed + 5) * 0.2), 0.012, 20),
    ring(h - 0.012, -0.014, 40),
  ]);
}

export const australianMemorial: Monument = {
  id: "australianMemorial",
  name: "Australian Memorial",
  site: [1748826, 5426619, 20.34],
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b, { facing: 204 });
    s.use(BAND);

    for (const [x, out] of BANDS)
      s.block([x - 0.62, -0.3, -1.6], [x + 0.62, 0.05, out]);

    COLUMNS.forEach(([x, z, black], i) => {
      // The ones at the back stand down the slope.
      const under = z < -1 ? 2 : 0;

      for (let k = -under; k < COURSES; k++)
        stone(
          s,
          [x, k * COURSE, z],
          [HALF, COURSE, HALF - 0.05],
          i * 100 + k * 7 + 50
        );

      const face = z + HALF + 0.04;
      s.use(BLACK);

      if (black === "strip")
        s.block(
          [x - 0.15, 0, face - 0.3],
          [x + 0.15, COURSES * COURSE - 0.02, face]
        );

      if (black === "side")
        s.block(
          [x + 0.4, 0, z - 0.15],
          [x + HALF + 0.07, COURSES * COURSE - 0.02, z + 0.15]
        );

      if (black === "panel")
        s.block([x - 0.42, 0, face - 0.3], [x + 0.42, 2.75, face]);
    });

    const middle = new Spot(new FlatLetters(b), { facing: 204 });
    b.use(CUT);

    [..."ANZAC"].forEach((letter, i) =>
      middle.letters(
        letter,
        [1.87 - 0.07, 2.9 - i * 0.27, 5.2 + HALF + 0.045],
        { size: 0.17, weight: 0.16, depth: 0.01 }
      )
    );

    BLOCKS.forEach(([x, z], i) => {
      stone(s, [x, 0, z], [0.55, 0.88, 0.5], 3000 + i * 60);
      s.use(BLACK).block(
        [x + 0.35, 0.02, z - 0.44],
        [x + 0.62, 0.86, z + 0.55]
      );
    });

    return finished(b, undefined, 12);
  },
};

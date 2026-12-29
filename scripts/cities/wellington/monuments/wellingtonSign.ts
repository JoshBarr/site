import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { curve, finished, Spot } from "./forms";
import type { Monument } from "./types";

// The WELLINGTON sign on the Miramar cutting, of 2012, whose last letters the
// wind is carrying off.
//
// The letters and the wind are traced from a photo from the road below
// (Wikimedia Commons, 2017), set square to the slope and scaled to the 3.5 m
// the letters are said to stand (The Spinoff). Where it is, how long it is and
// which way it faces are from the council's aerial photo of 2025. It was
// painted white again in 2023.
//
// How the frame behind is braced is only roughly as in the photo, and its legs
// and stays are guessed, longer than in life in the middle where the scene's
// ground dips. Nothing says it's lit, so it isn't.
//
// x runs along the sign as it's read, and z comes out from the hill.

/** How high the sign's bottom left corner is over the site. */
const LIFT = 4.3;

const WHITE = 0xd0d0d0;
const STEEL = 0x3e3e3e;
const CONCRETE = 0x8a8a8a;

type Point = readonly [x: number, y: number];

/** Each letter's strokes, as they lie on the board, x from its middle. */
const LETTERS: readonly (readonly Point[])[] = [
  // W
  [
    [-14, 3.85],
    [-13.29, 3.86],
    [-13.18, 0.05],
    [-13.96, 0.03],
  ],
  [
    [-13.55, 0.06],
    [-13.18, 0.05],
    [-12.34, 3.5],
    [-12.79, 3.38],
  ],
  [
    [-12.79, 3.38],
    [-12.34, 3.5],
    [-12.25, 0.04],
    [-12.88, 0.06],
  ],
  [
    [-12.79, 0.05],
    [-12.1, 0.07],
    [-11.14, 3.97],
    [-11.98, 3.95],
  ],
  // E
  [
    [-10.95, 4.12],
    [-10.29, 4.18],
    [-10.61, 0.3],
    [-11.43, 0.26],
  ],
  [
    [-10.95, 4.12],
    [-9.41, 4.23],
    [-9.46, 3.32],
    [-11, 3.2],
  ],
  [
    [-10.47, 2.61],
    [-9.59, 2.67],
    [-9.66, 1.85],
    [-10.61, 1.83],
  ],
  [
    [-11.32, 1.02],
    [-9.8, 1.14],
    [-9.87, 0.34],
    [-11.43, 0.26],
  ],
  // L
  [
    [-9.23, 4.43],
    [-8.5, 4.48],
    [-8.88, 0.59],
    [-9.66, 0.56],
  ],
  [
    [-9.59, 1.35],
    [-8, 1.47],
    [-8.05, 0.69],
    [-9.66, 0.56],
  ],
  // L
  [
    [-7.41, 4.64],
    [-6.68, 4.68],
    [-7.06, 0.9],
    [-7.77, 0.86],
  ],
  [
    [-7.7, 1.65],
    [-6.08, 1.82],
    [-6.15, 0.99],
    [-7.77, 0.86],
  ],
  // I
  [
    [-5.43, 4.81],
    [-4.7, 4.85],
    [-5.09, 0.99],
    [-5.83, 0.93],
  ],
  // N
  [
    [-4.3, 4.77],
    [-3.61, 4.8],
    [-4, 0.82],
    [-4.69, 0.77],
  ],
  [
    [-4.08, 4.78],
    [-3.41, 4.78],
    [-2.71, 0.86],
    [-3.54, 0.82],
  ],
  [
    [-3.12, 4.77],
    [-2.46, 4.82],
    [-2.77, 0.89],
    [-3.46, 0.84],
  ],
  // G
  [
    [-1.58, 5.19],
    [-0.51, 5.24],
    [-0.23, 4.74],
    [-0.28, 4.3],
    [-1.99, 4.16],
    [-2.12, 4.58],
  ],
  [
    [-2.12, 4.58],
    [-1.36, 4.51],
    [-1.63, 1.89],
    [-2.39, 1.78],
  ],
  [
    [-2.39, 1.78],
    [-0.39, 1.89],
    [-0.95, 1.32],
    [-2.07, 1.29],
  ],
  [
    [-1.08, 3.67],
    [-0.33, 3.77],
    [-0.46, 1.78],
    [-1.21, 1.73],
  ],
  [
    [-1.49, 3.67],
    [-0.33, 3.77],
    [-0.39, 2.99],
    [-1.49, 2.96],
  ],
  // T
  [
    [0.51, 5.6],
    [2.73, 5.86],
    [2.68, 5.07],
    [0.52, 4.84],
  ],
  [
    [1.3, 5.1],
    [2.01, 5.15],
    [1.8, 1.92],
    [1.07, 1.83],
  ],
  // O
  [
    [4.16, 6.04],
    [4.87, 6.12],
    [5.03, 3.25],
    [4.32, 3.13],
  ],
  [
    [5.37, 6.21],
    [6.15, 6.34],
    [6.36, 3.5],
    [5.58, 3.38],
  ],
  [
    [4.16, 6.04],
    [4.68, 6.58],
    [5.58, 6.71],
    [6.15, 6.34],
    [6.15, 5.69],
    [4.19, 5.51],
  ],
  [
    [4.32, 4.08],
    [6.33, 4.28],
    [6.36, 3.5],
    [5.81, 2.9],
    [4.87, 2.68],
    [4.32, 3.13],
  ],
  // N, tumbling
  [
    [7.33, 7.47],
    [8.01, 7.85],
    [9.35, 5.43],
    [8.79, 5],
  ],
  [
    [7.59, 7.64],
    [8.32, 7.86],
    [10.11, 6.08],
    [9.51, 5.84],
  ],
  [
    [8.44, 8.23],
    [9.13, 8.38],
    [10.37, 6.25],
    [9.73, 5.79],
  ],
];

/** The wind, as white bands across the letters. */
const WIND: readonly (readonly Point[])[] = [
  [
    [-3.44, 0.19],
    [-2.07, 0.68],
    [-0.59, 1.66],
    [1.04, 2.85],
    [2.81, 3.54],
    [4.24, 3.85],
    [5.58, 3.93],
  ],
  [
    [6.36, 4],
    [7.67, 4.01],
    [8.9, 3.85],
    [10.56, 3.35],
    [12.24, 2.42],
  ],
  [
    [0.18, 2.55],
    [1.93, 3.84],
    [2.81, 4.42],
    [4.16, 4.8],
    [5.5, 4.98],
    [6.43, 5.44],
    [7.67, 6.44],
    [8.59, 7.84],
    [9.2, 9.32],
    [9.48, 11.15],
  ],
  [
    [7.56, 5.94],
    [7.98, 6.16],
    [8.74, 6.68],
    [9.61, 7.5],
    [10.41, 8.55],
    [11.28, 9.72],
  ],
  [
    [9.35, 4.86],
    [10.26, 4.49],
    [11.46, 4.37],
    [12.65, 4.79],
    [13.47, 5.5],
    [13.54, 6.16],
    [12.95, 6.55],
    [12.36, 6.38],
    [12.06, 5.99],
    [12.12, 5.55],
  ],
];

/** A band of the wind, thinning to a point at each end. */
function gust(s: Spot, points: readonly Point[]) {
  const line = curve(
    points.map(([x, y]): Vec => [x, y + LIFT, 0.42]),
    points.length * 2
  );

  const last = line.length - 1;

  s.loft(
    line.map(([x, y, z], i) => {
      const [before, after] = [
        line[Math.max(i - 1, 0)],
        line[Math.min(i + 1, last)],
      ];

      const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
      const half = 0.15 * Math.min(1, 0.45 + Math.min(i, last - i) * 0.2);
      const k = half / Math.hypot(dx, dy);
      const [u, v] = [-dy * k, dx * k];

      return [
        [x + u, y + v, z],
        [x + u, y + v, z - 0.14],
        [x - u, y - v, z - 0.14],
        [x - u, y - v, z],
      ];
    })
  );
}

/** The frame's bottom and top rails, which climb with the hill. */
const low = (x: number) => LIFT + 0.13 + (x + 13.6) * 0.112;

const high = (x: number) => low(x) + (x < 3 ? 3.3 : 2.55);

/** The scene's ground along the sign, over the site, m. */
const GROUND = [3, 2.4, 1.8, 1.1, 0.4, 0, 0.57, 1.47, 2.6, 3.5, 3.4];

const groundAt = (x: number) => {
  const at = Math.min(Math.max((x + 15) / 3, 0), GROUND.length - 1.001);
  const i = Math.floor(at);

  return GROUND[i] + (GROUND[i + 1] - GROUND[i]) * (at - i);
};

function frame(s: Spot) {
  const [front, back] = [-0.05, -0.95];
  const posts = Array.from({ length: 13 }, (_, i) => -13.5 + i * 2.25);
  s.use(STEEL);

  for (const z of [front, back])
    for (const rail of [low, high])
      s.bar([-13.6, rail(-13.6), z], [13.6, rail(13.6), z], 0.09, 4);

  posts.forEach((x, i) => {
    s.bar([x, low(x), front], [x, high(x), front], 0.07, 4);
    s.bar([x, low(x), front], [x, high(x), back], 0.05, 4);
    s.bar([x, high(x), front], [x, high(x), back], 0.05, 4);

    if (i < posts.length - 1) {
      const next = posts[i + 1];
      const up = i % 2 === 0;

      s.bar(
        [x, up ? low(x) : high(x), front],
        [next, up ? high(next) : low(next), front],
        0.055,
        4
      );
    }
  });

  // Legs down to the ground, and stays back up the hill, every other post.
  for (let i = 0; i < posts.length; i += 2) {
    const x = posts[i];
    const foot = groundAt(x);
    s.use(STEEL).bar([x, low(x), front], [x, foot - 1.4, front], 0.1, 4);
    s.bar([x, high(x), back], [x, foot + 3.6, -4.4], 0.07, 4);
    s.bar([x, low(x), back], [x, foot + 1.6, -2.4], 0.07, 4);
    s.use(CONCRETE).block(
      [x - 0.3, foot - 1.6, -0.4],
      [x + 0.3, foot + 0.12, 0.3]
    );
  }

  // Behind the letter that's blown away, and the end of the longest gust.
  s.use(STEEL);
  s.bar([9.55, high(9.55), front], [9.55, LIFT + 11, 0.2], 0.1, 4);
  s.bar([8, high(8), front], [8.3, LIFT + 7.4, 0], 0.09, 4);
  s.bar([9.8, LIFT + 7.4, 0.1], [11.2, LIFT + 9.5, 0.2], 0.08, 4);
  s.bar([13.55, high(13.5), front], [13.55, LIFT + 6.2, 0.2], 0.08, 4);
}

export const wellingtonSign: Monument = {
  id: "wellingtonSign",
  name: "WELLINGTON sign",
  site: [1751605.5, 5424681.3, 22.41],
  clear: 9,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b, { facing: 308 });
    s.use(WHITE);

    for (const stroke of LETTERS)
      s.slab(
        stroke.map(([x, y]): Vec => [x, y + LIFT, 0.24]),
        [0, 0, -0.2]
      );

    for (const gusting of WIND) gust(s, gusting);
    frame(s);

    return finished(b);
  },
};

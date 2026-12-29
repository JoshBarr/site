import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import {
  buttress,
  coat,
  edging,
  headAt,
  leaded,
  type Leading,
  type Painted,
  wallAt,
} from "./stMarysKarori";
import type { Civic } from "./types";

// St John's in Johnsonville: a white church on the hill over the motorway,
// with a square tower and buttressed aisles.
//
// Where everything is, is off the council's aerial photos of 2022. The
// battlements, the hoods over the belfry's louvres and the pointed lights are
// from the picture of the church on its own screens in a photo of a service on
// the Anglican Movement's site, which shows its great window from inside too.
// The battlements stand on the block's walls, so they're 0.3 m higher than in
// life. The cross on the lawn is in the council's blocks already.

const WHITE = 0xc8c8c8;
const PLINTH = 0x8e8e8e;
const LOUVRE = 0xaeaeae;

type Up = (down: number) => number;

const up: Up = (down) => 11.72 - down;

const LIGHT: Leading = { wide: 0.05, proud: 0.04, across: 1, rise: 0.45 };

/** A narrow pointed light about `u`, from `foot` to `top` down the picture. */
const light = (u: number, wide: number, [top, foot]: Span): Opening => ({
  u: [u - wide / 2, u + wide / 2],
  y: [up(foot), up(top)],
  rise: wide * 0.8,
  pointed: true,
});

const CORNERS: readonly Place[] = [
  [-1.77, 7.93],
  [0.47, 10.54],
  [3.14, 8.24],
  [0.89, 5.63],
];

function tower(b: ModelBuilder) {
  CORNERS.forEach((corner, i) => {
    const side = new Elevation(b, corner, CORNERS[(i + 1) % 4]);
    const { length } = side;
    const middle = length / 2;
    b.use(WHITE);

    // Battlements at the corners and in the middle, over a moulding.
    for (const [l, r] of [
      [-0.04, 0.62],
      [middle - 0.75, middle + 0.75],
      [length - 0.62, length + 0.04],
    ])
      side.block([l, r], [up(0) - 0.05, up(0) + 0.27], 0.04, -0.3);

    side.moulding(
      [-0.12, length + 0.12],
      [
        [0, up(0.74)],
        [0.12, up(0.66)],
        [0.12, up(0.52)],
        [0, up(0.42)],
      ]
    );

    side.moulding(
      [-0.09, length + 0.09],
      [
        [0, up(4.52)],
        [0.09, up(4.46)],
        [0.09, up(4.26)],
        [0, up(4.14)],
      ]
    );

    // The belfry's louvres, in two halves under a square hood.
    const [l, r] = [middle - 0.5, middle + 0.5];
    b.use(LOUVRE);
    side.block([l, r], [up(3.1), up(1.62)], 0.03);
    b.use(0x7c7c7c);

    for (let y = 1.72; y < 3.05; y += 0.15)
      side.block([l + 0.06, r - 0.06], [up(y + 0.04), up(y)], 0.045, 0.03);

    b.use(WHITE);
    side.block([middle - 0.05, middle + 0.05], [up(3.1), up(1.62)], 0.08);
    side.block([l - 0.08, l], [up(3.1), up(1.55)], 0.1);
    side.block([r, r + 0.08], [up(3.1), up(1.55)], 0.1);
    side.block([l - 0.12, r + 0.12], [up(3.2), up(3.1)], 0.12);
    side.block([l - 0.22, r + 0.22], [up(1.55), up(1.37)], 0.17);
    side.block([l - 0.22, l - 0.08], [up(1.82), up(1.55)], 0.14);
    side.block([r + 0.08, r + 0.22], [up(1.82), up(1.55)], 0.14);
  });

  // The slits below, from left to right along each side's picture.
  const west = wallAt(b, CORNERS[0], CORNERS[1], 14.96);

  for (const u of [15.9, 16.65, 17.4])
    leaded(west, light(u, 0.24, [5.75, 6.85]), LIGHT);

  for (const [u, top] of [
    [16.2, 8.6],
    [16.65, 8.4],
    [17.1, 8.6],
  ])
    leaded(west, light(u, 0.24, [top, 9.7]), LIGHT);

  const south = wallAt(b, CORNERS[1], CORNERS[2], 1.63);
  leaded(south, light(3.42, 0.26, [5.9, 7.05]), LIGHT);
  leaded(south, light(3.26, 0.24, [8.5, 9.9]), LIGHT);
  leaded(south, light(3.62, 0.24, [8.5, 9.9]), LIGHT);
}

/** An aisle's threes of pointed lights, with a buttress between each. */
function aisle(
  side: Elevation,
  lights: readonly number[],
  buttresses: readonly number[],
  [top, foot]: Span
) {
  for (const u of lights)
    for (const [d, wide, drop] of [
      [-0.72, 0.36, 0.1],
      [0, 0.44, 0],
      [0.72, 0.36, 0.1],
    ])
      leaded(side, light(u + d, wide, [top + drop, foot]), LIGHT);

  for (const u of buttresses) {
    side.b.use(WHITE);
    buttress(side, u, 0.42, [up(10.75), up(9.35)], 0.5, { slope: 0.45 });
    side.b.use(PLINTH);
    side.block([u - 0.25, u + 0.25], [-2.5, up(10.75)], 0.56);
  }
}

function plinth(side: Elevation, [l, r]: Span, top: number) {
  side.b.use(PLINTH);
  side.block([l, r], [-2.8, up(top)], 0.05);
}

/** Three broad lights, with smaller ones in the head of the arch. */
function greatWindow(side: Elevation) {
  const { b } = side;

  const window: Opening = {
    u: [6.38, 8.88],
    y: [up(8.42), up(6)],
    rise: 1.05,
    pointed: true,
  };

  leaded(side, window, {
    day: 0x5a5a5a,
    night: 0xa0a0a0,
    across: 12,
    rise: 0.24,
    thick: 0.02,
    bar: 0x484848,
    wide: 0.14,
    proud: 0.08,
  });

  b.use(WHITE);

  for (const u of [7.2, 8.06])
    side.block(
      [u - 0.05, u + 0.05],
      [up(8.42), headAt(window, u) - 0.02],
      0.12
    );

  side.block([6.4, 8.86], [up(7.02), up(6.92)], 0.1);

  for (const u of [6.8, 7.63, 8.46])
    side.block([u - 0.03, u + 0.03], [up(6.95), headAt(window, u) - 0.02], 0.1);

  // The cross in the middle light.
  b.use(0x4a4a4a, 0x484848);
  side.block([7.57, 7.69], [up(8.05), up(7.12)], 0.065, 0.05);
  side.block([7.38, 7.88], [up(7.46), up(7.35)], 0.065, 0.05);

  // A vent over it, and a small board under it.
  b.use(0x606060);
  side.block([7.7, 7.95], [up(5.45), up(5.18)], 0.05);
  b.use(0x9a9a9a);
  side.block([7.25, 8.35], [up(9.02), up(8.78)], 0.05);
}

/** White boards along the gables, from the left as seen from outside. */
const EDGES: [Vec, Vec][] = [
  [
    [5.81, 3.54, 11.97],
    [8.1, 7.15, 9.97],
  ],
  [
    [8.1, 7.15, 9.97],
    [10.64, 3.55, 7.76],
  ],
  [
    [-8.12, 7.87, -8.45],
    [-11.41, 2.8, -5.53],
  ],
  [
    [-4.73, 2.8, -11.47],
    [-8.12, 7.87, -8.45],
  ],
  [
    [-11.71, 2.78, -0.02],
    [-2.97, 2.77, 9.79],
  ],
  [
    [9.23, 3.1, -1.08],
    [0.49, 3.1, -10.89],
  ],
  [
    [13.21, 2.91, 5.3],
    [8.32, 2.92, -0.26],
  ],
  [
    [2.46, 3.01, 8.83],
    [5.48, 3.01, 12.26],
  ],
];

/** The block's walls: it has them darker than they are. */
const WALLS: readonly Painted[] = [
  { start: [-1.77, 7.93], end: [0.47, 10.54], from: 14.96, y: [-2.5, 11.7] },
  { start: [0.47, 10.54], end: [3.14, 8.24], from: 1.63, y: [-2.5, 11.7] },
  { start: [3.14, 8.24], end: [0.89, 5.63], from: 4.03, y: [5.2, 11.7] },
  { start: [0.89, 5.63], end: [-1.77, 7.93], from: 9.28, y: [3, 11.7] },
  {
    start: [5.52, 11.63],
    end: [10.33, 7.41],
    from: 4.69,
    y: [-2.5, 3.45],
    over: [[7.73, 6.96]],
    holes: [{ u: [10.85, 11.05], y: [up(11.2), up(10.3)] }],
  },
  {
    start: [-4.43, -11.14],
    end: [-11.1, -5.19],
    from: 2.14,
    y: [-2.5, 2.83],
    over: [[6.71, 7.83]],
    holes: [
      { u: [4.9, 5.3], y: [up(10.3), up(8.6)] },
      { u: [8.8, 9.2], y: [up(10.3), up(8.6)] },
    ],
  },
  { start: [8.9, -0.77], end: [0.46, -10.25], from: 6.97, y: [-2.5, 3.07] },
  { start: [-11.37, -0.32], end: [-2.64, 9.49], from: 2.42, y: [-2.5, 2.91] },
  {
    start: [12.57, 5.26],
    end: [7.98, 0.03],
    from: 0.02,
    y: [-2.5, 3.44],
    holes: [
      { u: [5.5, 5.72], y: [up(9.9), up(8.65)] },
      { u: [5.9, 6.15], y: [up(9.9), up(8.65)] },
    ],
  },
  {
    start: [2.8, 8.54],
    end: [5.81, 11.96],
    from: 18.44,
    y: [-2.5, 3.52],
    holes: [{ u: [20.25, 20.5], y: [up(9.5), up(8.3)] }],
  },
  { start: [10.27, 7.35], end: [12.6, 5.3], from: 11.1, y: [-2.5, 3.44] },
  {
    start: [-0.22, -9.65],
    end: [-3.16, -12.94],
    from: 19.66,
    y: [-2.5, 2.48],
    holes: [{ u: [20.9, 21.8], y: [up(10.4), up(9.4)] }],
  },
  { start: [-12.67, -2.4], end: [-10.77, -0.25], from: 0, y: [-2.5, 2.79] },
  { start: [-2.82, -13.24], end: [-5.0, -11.29], from: -0.45, y: [-2.5, 2.8] },
  { start: [-10.08, -4.71], end: [-12.67, -2.4], from: 10.64, y: [-2.5, 2.8] },
  { start: [7.98, 0.03], end: [9.23, -1.07], from: 14.2, y: [-2.5, 3.44] },
];

function church(b: ModelBuilder) {
  coat(b, WHITE, WALLS);
  tower(b);

  const north = wallAt(b, [8.9, -0.77], [0.46, -10.25], 6.97);
  aisle(
    north,
    [8.73, 11.7, 14.68, 17.65],
    [7.2, 10.2, 13.2, 16.2],
    [8.72, 9.75]
  );
  plinth(north, [6.98, 19.65], 10.65);

  const south = wallAt(b, [-11.37, -0.32], [-2.64, 9.49], 2.42);
  aisle(south, [4.5, 7.65, 10.62, 13.6], [6.1, 9.1, 12.1, 15.1], [8.88, 9.85]);
  plinth(south, [2.45, 15.5], 10.85);

  const gable = wallAt(b, [5.52, 11.63], [10.33, 7.41], 4.69);
  greatWindow(gable);
  plinth(gable, [4.72, 11.08], 11.35);
  const vestry = wallAt(b, [10.27, 7.35], [12.6, 5.3], 11.1);
  plinth(vestry, [11.12, 14.2], 11.05);

  b.use(WHITE);

  for (const [p, q] of EDGES) edging(b, p, q, 0.22);
}

export const stJohnsJohnsonville: Civic = {
  id: "stJohnsJohnsonville",
  name: "St John's Anglican Church, Johnsonville",
  osm: 396637352,
  site: [1751521.3, 5435280.2, 154.7],
  create: () => {
    const b = new ModelBuilder();
    church(b);

    return { solid: b.build() };
  },
};

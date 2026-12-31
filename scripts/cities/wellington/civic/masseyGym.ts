import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { ribbon } from "./masseyParts";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Massey University's gym, on the corner of Wallace Street: two navy sheds
// side by side, with GYM across the long wall and the end over the street in
// white letters. The council's block has the shape of it. The letters, the
// windows and the strip of clear sheeting under the eaves are off the council's
// aerial photos of 2022 and 2025, and Alixun's from the street on
// Panoramax (April 2025).
//
// Left out: the smaller signs, the ring round the letters, and the murals on
// the side towards the corner, whose wall is plain here. Guessed: which
// windows are lit.

const WHITE = 0xc4c4c4;
const LETTERS = 0xd4d4d4;
const CONCRETE = 0x7c7c7c;
const SHEETING = 0x6c6c6c;
const DARK = 0x424242;
const NAVY = 0x484848;

/** White letters on a slant, each a little higher than the last. */
function gym(wall: Elevation, u: number, y: number, size: number) {
  wall.b.use(LETTERS);

  ["G", "Y", "M"].forEach((letter, i) =>
    wall.letters(
      letter,
      [u + (i - 1) * size * 0.84, y + (i - 1) * size * 0.07, 0.07],
      size,
      { weight: 0.24, depth: 0.05 }
    )
  );
}

/** A window in a white frame, with a bar across it. */
function windows(wall: Elevation, span: Span, y: Span, panes: number) {
  const { b } = wall;
  const [l, r] = span;
  b.use(WHITE);
  wall.block([l - 0.12, r + 0.12], [y[0] - 0.24, y[0]], 0.14);
  wall.block([l - 0.12, r + 0.12], [y[1], y[1] + 0.1], 0.08);
  wall.block([l - 0.12, l], y, 0.08, 0, "upright");
  wall.block([r, r + 0.12], y, 0.08, 0, "upright");
  ribbon(wall, span, y, {
    rooms: 1,
    panes,
    frame: WHITE,
    wide: 0.12,
    bars: [y[0] + (y[1] - y[0]) * 0.55],
  });
}

function hall(b: ModelBuilder) {
  const west = new Elevation(b, [-16.32, 1.36], [-9.22, 20.43]);
  const long = west.length;
  b.use(NAVY);
  patch(west, [0, long], [-2, 3.5], 0.03);
  b.use(SHEETING, 0x1c1c1c);
  patch(west, [0.15, long - 0.15], [3.45, 4.55], 0.03);
  b.use(0x5a5a5a);
  west.row([0.2, long - 0.2], [3.45, 4.55], 0.045, 0.42, 0.16);
  b.use(WHITE);
  bar(west, [0, long], [4.62, 4.78], 0.1);
  gym(west, 7.75, 1.55, 1.4);
  b.use(DARK);
  west.block([9.35, 9.47], [-0.8, 4.6], 0.12);

  const south = new Elevation(b, [-9.22, 20.43], [2.33, 16.13]);
  b.use(NAVY);
  patch(south, [0, south.length], [-1, 4.55], 0.03);
  gym(south, 9.2, 2.45, 1.5);
  b.use(WHITE);

  // The end wall goes up to the ridge.
  for (const [p, q] of [
    [
      [-0.05, 4.62],
      [6.15, 5.44],
    ],
    [
      [6.15, 5.44],
      [12.35, 4.62],
    ],
  ] satisfies [Span, Span][])
    south.band([p, q], 0.16, 0.12);

  south.block([11.9, 12.32], [-0.4, 4.6], 0.1, 0, "upright");

  const north = new Elevation(b, [-7, -2.1], [-16.33, 1.36]);
  b.use(NAVY);
  patch(north, [0, north.length], [-3, 4.6], 0.03);
  windows(north, [3.6, 6.5], [3.75, 4.45], 3);

  // Clear panels in the roof, in pairs either side of the vent on its ridge.
  const roof = new Elevation(b, [-11.66, -0.33], [-3.45, 18.27]);

  for (const u of [2.7, 7.7, 12.7, 17.7])
    for (const side of [-1, 1]) {
      b.use(0x9e9e9e, 0x161616);

      const at = (along: number, out: number): Vec =>
        roof.at([along, 5.54 - out * 0.155, side * out]);

      const panel = [
        at(u - 0.6, 1.3),
        at(u + 0.6, 1.3),
        at(u + 0.6, 4.5),
        at(u - 0.6, 4.5),
      ];

      b.polygon(roof.at([u, -20, side * 3]), panel);
    }
}

function shed(b: ModelBuilder) {
  const front = new Elevation(b, [4.91, 13.12], [7.4, 7.69]);
  windows(front, [2.1, 3.3], [2, 3.4], 2);

  const middle = new Elevation(b, [6.98, 7.54], [10.31, -0.09]);

  for (const u of [0.6, 3.1, 5.75])
    windows(middle, [u, u + 2.15], [2.65, 3.5], 2);

  b.use(WHITE);
  bar(middle, [0, middle.length], [5.35, 5.52], 0.12);
  middle.block([5.85, 7.9], [-0.1, 2.4], 0.06);
  ribbon(middle, [6, 7.75], [0.1, 2.3], {
    v: 0.08,
    rooms: 1,
    panes: 2,
    lit: 1,
    frame: WHITE,
    wide: 0.14,
  });

  const north = new Elevation(b, [13.2, -6.02], [-3.86, -13.66]);
  const long = north.length;

  for (const [l, r, panes] of [
    [0.1, 1.15, 1],
    [2.3, 7.1, 5],
    [9.7, 10.8, 1],
    [12.1, 16.9, 4],
    [18, 18.5, 1],
  ])
    windows(north, [l, r], [2.15, 3.4], panes);

  b.use(WHITE);
  bar(north, [0, long], [3.62, 3.84], 0.14);
  bar(north, [0, long], [0.72, 0.84], 0.08);
  // It stands on a concrete base where the lawn drops away.
  b.use(CONCRETE);
  patch(north, [0, long], [-5, 0.72], 0.04);
  ribbon(north, [15.8, 18.2], [-1.9, -0.4], { rooms: 1, panes: 3, lit: 0 });

  // Blind walls towards the corner.
  b.use(NAVY);

  for (const [from, to] of [
    [
      [-3.87, -13.66],
      [-6.49, -7.76],
    ],
    [
      [-7, -8.02],
      [-8.24, -5.26],
    ],
    [
      [-8.24, -5.24],
      [-7.05, -2.06],
    ],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, from, to);
    patch(wall, [0, wall.length], [-5, 3.7], 0.03);
  }

  const east = new Elevation(b, [10.52, 0.03], [13.22, -6.05]);
  b.use(WHITE);
  bar(east, [0, east.length], [3.55, 3.75], 0.12);
  bar(east, [0, east.length], [0.3, 0.42], 0.06);
}

export const masseyGym: Civic = {
  id: "massey-gym",
  name: "Massey University Gym",
  osm: 25374055,
  site: [1748554, 5426220.3, 37.7],
  create: () => {
    const b = new ModelBuilder();
    hall(b);
    shed(b);

    return { solid: b.build() };
  },
};

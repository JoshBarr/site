import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { box, rail, seams, sides } from "./kelburnQuad";
import { CAMPUS, panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Maclaurin lecture theatres on Kelburn Parade, of 1967: two great halls of
// red brick with their corners cut off, a deep white band along the top and a
// pale metal roof that slopes up from it, with a long flat-roofed foyer between
// them and the Hub.
//
// The shapes, the bands, the way the roofs are laid and the vents on them were
// measured off the council's textured model (2022), and checked with its aerial
// photo of 2025. The little brick building at the south end, and the glass
// shaft behind it, go with it.
//
// Guessed: the glass at the foyer's far end, which is always in shade in the
// photos from the air, and the windows behind the tree on Kelburn Parade are
// left out.

const BRICK = 0x646464;
const WHITE = 0xc4c4c4;
const BAND = 0x9a9a9a;
const CONCRETE = 0x8c8c8c;
const METAL = 0xb0b0b0;
const SLOPE = 0xa6a6a6;
const DARK = 0x3e3e3e;
const FLAT = 0x4e4e4e;

const { at, block, deck, side } = CAMPUS;

const FACE = 0.06;

/** The deep white band round the head of a wall, with a line sunk along it. */
function band(wall: Elevation, [low, high]: Span) {
  const { b, length } = wall;
  const whole: Span = [-0.08, length + 0.08];
  const third = (high - low) / 3;

  b.use(WHITE);
  bar(wall, whole, [low, low + third], 0.16, 0);
  bar(wall, whole, [high - third * 1.3, high], 0.2, 0);
  b.use(BAND);
  patch(wall, whole, [low + third, high - third * 1.3], 0.1);
}

/** Brick over a concrete foot, under the band. */
function brick(
  wall: Elevation,
  [foot, course, top]: readonly [foot: number, course: number, top: number]
) {
  const { b, length } = wall;
  const whole: Span = [-0.03, length + 0.03];

  b.use(BRICK);
  patch(wall, whole, [course, top], FACE);
  b.use(CONCRETE);
  patch(wall, whole, [foot, course], FACE);
  bar(wall, whole, [course - 0.14, course + 0.12], 0.16, FACE);
}

/** A hall's roof: a pale top, and a slope down to the walls all round it. */
function hallRoof(
  b: ModelBuilder,
  eaves: readonly Place[],
  top: readonly Place[],
  [low, high]: Span
) {
  b.use(METAL);

  sheet(
    b,
    top.map((p) => at(...p, high))
  );

  b.use(SLOPE);

  eaves.forEach((p, i) => {
    const j = (i + 1) % eaves.length;

    sheet(b, [
      at(...p, low),
      at(...eaves[j], low),
      at(...top[j], high),
      at(...top[i], high),
    ]);
  });

  // The long joints between its sheets.
  b.use(0xa2a2a2);
  const us = top.map(([u]) => u);
  const vs = top.map(([, v]) => v);
  const [south, north] = [Math.min(...us) + 0.4, Math.max(...us) - 0.4];
  const [west, east] = [Math.min(...vs) + 3.2, Math.max(...vs) - 3.2];

  for (let v = west; v < east; v += 2.4)
    deck(b, [south, north], [v, v + 0.07], high + 0.015);
}

/** A dark louvred vent with a pitched top, on a pale kerb. */
function vent(b: ModelBuilder, [u, v]: Place, foot: number) {
  const [long, wide] = [around(u, 1.22), around(v, 1.12)];
  const eave = 11.75;
  b.use(METAL);
  block(b, around(u, 1.45), around(v, 1.35), [foot, foot + 0.24]);
  b.use(DARK);

  for (const wall of Object.values(sides(b, long, wide))) {
    b.use(DARK);
    patch(wall, [0, wall.length], [foot, eave], 0);
    b.use(0x4c4c4c);

    for (let y = foot + 0.45; y < eave - 0.1; y += 0.4)
      patch(wall, [0.08, wall.length - 0.08], [y, y + 0.12], 0.03);
  }

  b.use(0x565656);

  for (const edge of wide)
    sheet(b, [
      at(long[0] - 0.1, edge, eave),
      at(long[1] + 0.1, edge, eave),
      at(long[1] + 0.1, v, 12.2),
      at(long[0] - 0.1, v, 12.2),
    ]);

  for (const end of long)
    b.polygon(at(u, v, eave), [
      at(end, wide[0], eave),
      at(end, wide[1], eave),
      at(end, v, 12.2),
    ]);
}

const WEST: readonly Place[] = [
  [17.66, -3.07],
  [17.88, -22.82],
  [14.5, -26.42],
  [-2, -26.57],
  [-5.42, -23.09],
  [-5.46, -2.6],
];

const EAST: readonly Place[] = [
  [7.6, -2.2],
  [-15.3, -2.2],
  [-15.41, 23.63],
  [4, 23.79],
  [7.6, 20.3],
];

function halls(b: ModelBuilder) {
  const [crown, corner, first, second, last, back] = WEST;
  const north = side(b, crown, corner);
  const chamfer = side(b, corner, first);
  const parade = side(b, first, second);
  const turn = side(b, second, last);
  const south = side(b, last, back);
  const walls = [north, chamfer, parade, turn, south];

  for (const wall of walls) {
    brick(wall, [wall === north ? 3.9 : -5.6, 1.2, 7.2]);
    band(wall, [7.2, 8.58]);
  }

  hallRoof(
    b,
    [
      [17.75, -2.65],
      [17.75, -22.75],
      [14.45, -26.36],
      [-1.95, -26.36],
      [-5.36, -23.02],
      [-5.36, -2.65],
    ],
    [
      [16.2, -4.1],
      [16.2, -22],
      [13.9, -25],
      [-1.3, -25],
      [-4.1, -22.4],
      [-4.1, -4.1],
    ],
    [8.58, 9.97]
  );

  vent(b, [6.05, -9.9], 9.9);

  // The drain, the window and the planted panel on the north corner.
  b.use(WHITE);
  chamfer.block([1.05, 1.17], [-3, 7.2], 0.2, FACE);
  chamfer.block([0.85, 1.4], [6.8, 7.25], 0.32, FACE);
  chamfer.block([2.15, 3.3], [1.42, 3.1], 0.16, FACE);
  panes(chamfer, { u: [2.32, 3.13], y: [1.6, 2.93] }, 0.18, {
    frames: 0,
    rails: [2.4],
    frame: 0x606060,
    seed: 4,
  });

  b.use(0x5c5c5c);

  for (const [l, r] of [
    [0.1, 0.95],
    [1.3, 3.1],
    [3.2, 4.9],
  ])
    chamfer.block([l, r], [-1.6, 0.95], 0.2, FACE);

  // Along the road: a group of windows in the concrete, and a pale plinth.
  b.use(0xa2a2a2);
  parade.block([-0.1, 13], [-5.6, -2.35], 0.7, FACE);

  b.use(0x7c7c7c);

  for (let u = 1.2; u < 14; u += 3.05)
    patch(parade, [u, u + 0.06], [-2.35, 1.05], FACE + 0.02);

  for (const u of [1.75, 7.85]) {
    b.use(0x707070);
    parade.block([u - 0.1, u + 3.05], [-1.72, 0.48], 0.14, FACE);
    panes(parade, { u: [u, u + 2.95], y: [-1.6, 0.36] }, 0.16, {
      rooms: 3,
      frames: 2,
      frame: 0x9a9a9a,
      wide: 0.14,
      lit: 0.5,
      seed: 20 + u,
    });
  }

  b.use(WHITE);
  chamfer.disc(1.6, 4.4, 0.09, 0.2);
  turn.block([2.25, 2.36], [-1.6, 7.2], 0.18, FACE);

  // The hall behind it.
  const [, southWest, southEast, eastEnd, cut] = EAST;
  const long = side(b, southEast, eastEnd);
  const short = side(b, eastEnd, cut);
  const far = side(b, southWest, southEast);

  for (const wall of [long, short, far]) {
    brick(wall, [wall === short ? 7 : -1.6, 0.9, 6.8]);
    band(wall, [6.8, 8.25]);
  }

  hallRoof(
    b,
    EAST,
    [
      [6.3, -1.2],
      [-14.4, -1.2],
      [-14.4, 21.9],
      [3.3, 21.9],
      [6.3, 19.3],
    ],
    [8.27, 9.6]
  );

  vent(b, [-3.5, 7.45], 9.55);
  vent(b, [-3.8, 17.3], 9.55);
  b.use(0x969696);
  deck(b, [-15, -5.5], [-6.2, -2.2], 7.33);
}

function foyer(b: ModelBuilder) {
  const [south, north] = [3.15, 17.45];
  const [west, east] = [-3.2, 38.65];
  b.use(FLAT);
  deck(b, [7.55, north], [west + 0.5, east], 7.36);
  deck(b, [south, 7.55], [23.8, east], 7.36);
  sheet(b, [
    at(7.55, 20.2, 7.355),
    at(7.55, 23.8, 7.355),
    at(3.9, 23.8, 7.355),
  ]);

  // Its laps of felt, some of them newer than others.
  for (let v = west + 1; v < east - 2; v += 3.4) {
    b.use(v % 2 > 1 ? 0x4a4a4a : 0x525252);
    deck(b, [v > 21 ? 3.4 : 7.8, north - 0.2], [v, v + 1.7], 7.375);
  }

  box(b, around(8.6, 0.35), around(25.6, 0.35), [7.36, 7.9], 0xa8a8a8, WHITE);

  // The end wall, with its corners cut off and the band again.
  const line: readonly Place[] = [
    [south, 27],
    [south, 37.3],
    [4.24, east],
    [16.4, east],
    [17.6, 37.4],
    [17.6, 34],
  ];

  for (let i = 1; i < line.length; i++) {
    const wall = side(b, line[i - 1], line[i]);
    const whole: Span = [-0.03, wall.length + 0.03];
    b.use(BRICK);
    patch(wall, whole, [-4, 7.45], FACE);
    band(wall, [7.45, 8.52]);
    b.use(0x8a8a8a);
    patch(side(b, line[i], line[i - 1]), whole, [7.3, 8.52], 0.28);
    b.use(WHITE);

    const [p, q, s, t] = [
      wall.at([0, 8.52, 0.2]),
      wall.at([wall.length, 8.52, 0.2]),
      wall.at([wall.length, 8.52, -0.28]),
      wall.at([0, 8.52, -0.28]),
    ];

    sheet(b, [p, q, s, t]);
  }

  const end = side(b, line[2], line[3]);

  panes(end, { u: [0.15, 7.4], y: [3.2, 7.35] }, 0.1, {
    rooms: 3,
    frames: 6,
    rails: [5.9],
    frame: 0x2e2e2e,
    lit: 0.7,
    glow: 0x74,
    seed: 61,
  });

  // The raised end by Easterfield.
  const step = side(b, [17.87, 0.9], [17.87, -2.7]);
  band(step, [7.3, 8.52]);
  b.use(SLOPE);
  block(b, [17.55, 17.85], [-2.7, 0.9], [7.3, 8.5]);

  // White battens over the path at its far end.
  b.use(WHITE);

  for (let u = -0.6; u <= 11.6; u += 0.55)
    block(b, [u, u + 0.12], [38.5, 41.9], [3, 3.18]);

  for (const v of [38.7, 41.5]) {
    block(b, [-0.8, 11.9], [v, v + 0.14], [2.76, 3]);

    for (const u of [-0.6, 3.5, 7.6, 11.6])
      rod(b, at(u, v + 0.07, -4.4), at(u, v + 0.07, 2.8), 0.07);
  }
}

/** The small one at the south end, with a dark roof. */
function annexe(b: ModelBuilder) {
  const u: Span = [-13.7, -7.6];
  const v: Span = [-25.1, -12.3];
  const { west, north } = sides(b, u, v);
  b.use(0x484848);
  deck(b, [u[0], u[1] + 0.1], v, 5.36);
  box(b, [-11.2, -9.7], [-19.5, -18], [5.36, 6.1], 0x9c9c9c, 0xb4b4b4);

  for (const wall of [west, north]) {
    const whole: Span = [-0.05, wall.length + 0.05];
    b.use(0xa8a8a8);
    patch(wall, whole, [-3, 3.3], FACE);
    b.use(0x4c4c4c);
    bar(wall, whole, [3.3, 5.4], 0.35, 0);
    b.use(0x5c5c5c);
    seams(wall, whole, [3.35, 5.35], 0.37, 1.1, 0.05);
  }

  b.use(BRICK);
  west.block([1, 5.1], [1.3, 3.3], 0.14, FACE);

  // The glazed way in, back between it and the hall.
  const gap = side(b, [-5.5, -21.6], [-7.65, -21.6]);

  panes(gap, { u: [0, gap.length], y: [-1.6, 5.3] }, 0.1, {
    frames: 1,
    rails: [1.2, 3.4],
    frame: 0x2e2e2e,
    lit: 1,
    glow: 0x50,
    seed: 9,
  });

  // The yard's bare sides, which the city would light at random. Nothing shows
  // what they are, so they're plain brick.
  b.use(BRICK);

  for (const [p, q, top] of [
    [[-5.4, -6.29], [-8.46, -6.36], 7.75],
    [[-11.13, -6.47], [-15.04, -6.5], 7.75],
    [[-15.04, -6.5], [-15.27, 2.43], 7.75],
    [[-8.75, -6.42], [-8.7, -10.73], 5.75],
    [[-8.7, -10.73], [-11.07, -10.78], 8.75],
    [[-11.07, -10.78], [-11.13, -6.47], 8.75],
  ] satisfies [Place, Place, number][]) {
    const wall = side(b, p, q);
    patch(wall, [-0.05, wall.length + 0.05], [-4, top], FACE);
  }

  // The glass shaft in the yard behind.
  const shaft = { u: [-11.6, -8.7], v: [-11.4, -6.9] } satisfies Record<
    string,
    Span
  >;

  b.use(0x5e5e5e, 0x202020);
  deck(b, shaft.u, shaft.v, 8.82);
  b.use(WHITE);

  for (let k = 0; k <= 4; k++) {
    const across = shaft.v[0] + ((shaft.v[1] - shaft.v[0]) * k) / 4;
    rod(b, at(shaft.u[0], across, 8.86), at(shaft.u[1], across, 8.86), 0.05);
  }

  for (let k = 0; k <= 2; k++) {
    const along = shaft.u[0] + ((shaft.u[1] - shaft.u[0]) * k) / 2;
    rod(b, at(along, shaft.v[0], 8.86), at(along, shaft.v[1], 8.86), 0.05);
  }
}

function build() {
  const b = new ModelBuilder();
  halls(b);
  foyer(b);
  annexe(b);

  // A rail at the head of the steps beside the road.
  b.use(0x5a5a5a);
  const steps: Vec[] = [at(-7.2, -26.2, -1.4), at(-13.4, -26.2, -0.9)];
  rail(b, steps, { every: 1.6 });

  return { solid: b.build() };
}

export const maclaurin: Civic = {
  id: "maclaurin",
  name: "Maclaurin Building",
  osm: 116699937,
  site: [1748036.7, 5427587.1, 105.1],
  gone: [
    {
      outline: CAMPUS.outline([
        [-2.2, 38.75],
        [12.6, 38.75],
        [12.6, 42.6],
        [-2.2, 42.6],
      ]),
      high: 3.4,
    },
  ],
  create: build,
};

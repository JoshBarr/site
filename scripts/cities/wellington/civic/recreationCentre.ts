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
import { Panes } from "./quayParts";
import type { Look } from "./shapes";
import type { Civic } from "./types";

// Victoria University's Recreation Centre on Salamanca Road: a big gabled hall
// in pale ribbed metal, a long low spine beside it with a white box at the end
// for a way in, a studio under a zinc pyramid with its top cut off, and an
// older gym with a glazed side that stands on concrete columns over the bush.
//
// The way in, with its deep porch and glass corner, is off the architects' own
// photo (Herriot Melhuish, about 2007). All the rest was measured off the
// council's textured model (2022), which has what's on the roofs too.
//
// Guessed: the foot of the hall behind the trees, and what's under the gym.
// The banner on the hall is a blank panel, as its picture isn't the building's.

const RIBBED = 0xa2a2a2;
const RIB = 0x929292;
const WHITE = 0xc4c4c4;
const DARK = 0x3c3c3c;
const FOOT = 0x5e5e5e;
const ZINC = 0x7e7e7e;
const SEAM = 0x8e8e8e;
const CONCRETE = 0x6e6e6e;
const PLANT = 0xb0b0b0;

const CLEAR: Look = { tone: 0.03, day: 0.38, night: 0.06, mesh: 0 };

const { at, block, deck, side } = CAMPUS;

const FACE = 0.05;

/** The hall: its ends and sides, its eaves and its ridge. */
const HALL = {
  u: [-17.35, 13.46],
  v: [-27.5, -5.3],
  eaves: 10.5,
  ridge: 12.95,
  middle: -16.35,
} satisfies {
  u: Span;
  v: Span;
  eaves: number;
  ridge: number;
  middle: number;
};

/** An end of the hall in ribbed metal, on a dark foot, up to its gable. */
function gable(b: ModelBuilder, wall: Elevation, middle: number, foot: number) {
  const { length } = wall;
  const { eaves, ridge } = HALL;
  const base = 4.7;

  b.use(RIBBED);

  wall.face(
    [
      [0, base, FACE],
      [length, base, FACE],
      [length, eaves - 0.25, FACE],
      [middle, ridge - 0.25, FACE],
      [0, eaves - 0.25, FACE],
    ],
    [0, 0, 1]
  );

  b.use(RIB);

  for (let u = 0.6; u < length; u += 1.05) {
    const run = u < middle ? u / middle : (length - u) / (length - middle);
    patch(
      wall,
      [u, u + 0.09],
      [base, eaves - 0.3 + (ridge - eaves) * run],
      FACE + 0.02
    );
  }

  b.use(FOOT);
  patch(wall, [0, length], [foot, base - 0.45], FACE);
  b.use(0x8a8a8a);
  bar(wall, [0, length], [base - 0.45, base], 0.12, FACE);
}

function hall(b: ModelBuilder) {
  const { u, v, middle } = HALL;
  const { north, east, south, west } = sides(b, u, v);
  gable(b, north, v[1] - middle, 1.4);
  gable(b, south, middle - v[0], -1);

  // Blank panels where the banners are, and a vent by one of them.
  for (const [wall, l] of [
    [north, 17.6],
    [south, 1.1],
  ] as const) {
    b.use(0x868686);
    wall.block([l, l + 4.4], [6.2, 9.1], 0.14, FACE);
  }

  b.use(0x4a4a4a);
  north.block([20.6, 21.6], [5.4, 5.9], 0.16, FACE);

  // The west side has a row of small windows high up, and a recess.
  b.use(RIBBED);
  patch(west, [0, 12.95], [4.1, HALL.eaves], FACE);
  patch(west, [16.4, west.length], [4.1, HALL.eaves], FACE);
  b.use(FOOT);
  patch(west, [0, west.length], [0, 4.1], FACE);
  b.use(DARK);
  patch(west, [12.95, 16.4], [2, HALL.eaves], FACE - 0.01);
  b.use(RIB);
  seams(west, [0.5, 12.5], [4.1, 8.6], FACE + 0.03, 1.05, 0.09);
  seams(west, [16.8, west.length - 0.4], [4.1, 8.6], FACE + 0.03, 1.05, 0.09);

  for (const [from, count] of [
    [4.9, 9],
    [16.8, 12],
  ])
    for (let i = 0; i < count; i++) {
      b.use(0x363636, i % 5 === 2 ? 0x808080 : 0x0a0a0a);
      const l = from + i * 0.94;
      patch(west, [l, l + 0.62], [8.72, 9.25], FACE + 0.03);
    }

  // A long window over the spine's roof, under the eaves.
  panes(east, { u: [0.4, east.length - 0.4], y: [8.7, 10.05] }, FACE, {
    rooms: 9,
    frames: 17,
    frame: 0x8a8a8a,
    lit: 0.8,
    glow: 0x8c,
    seed: 15,
  });

  // Gutters, the ends' bargeboards and the ridge.
  b.use(WHITE);
  const [lift, over] = [0.04, 0.45];

  for (const [edge, out] of [
    [v[0], -1],
    [v[1], 1],
  ])
    block(
      b,
      [u[0] - over, u[1] + over],
      [Math.min(edge, edge + out * 0.55), Math.max(edge, edge + out * 0.55)],
      [HALL.eaves - 0.28, HALL.eaves + 0.02]
    );

  b.use(0x9a9a9a);

  for (const end of [u[0] - over, u[1] + over])
    for (const edge of [v[0] - 0.5, v[1] + 0.5])
      rod(
        b,
        at(end, edge, HALL.eaves - 0.1),
        at(end, middle, HALL.ridge + lift),
        0.12
      );

  b.use(0x5c5c5c);
  rod(
    b,
    at(u[0] - over, middle, HALL.ridge + lift),
    at(u[1] + over, middle, HALL.ridge + lift),
    0.1
  );

  // Two square roof lights, with paler sheets below them.
  for (const [along, across, way] of [
    [5.6, -19.4, -1],
    [-6.5, -13.7, 1],
  ]) {
    box(
      b,
      around(along, 0.55),
      around(across, 0.55),
      [11.4, 12.62],
      PLANT,
      0xc8c8c8
    );
    const slope = (HALL.ridge - HALL.eaves) / 11.1;

    const height = (p: number) =>
      HALL.ridge - Math.abs(p - middle) * slope + 0.09;

    const run = [across, way < 0 ? v[0] : middle];
    b.use(0x6c6c6c);
    sheet(b, [
      at(along - 0.8, run[0], height(run[0])),
      at(along + 0.8, run[0], height(run[0])),
      at(along + 0.8, run[1], height(run[1])),
      at(along - 0.8, run[1], height(run[1])),
    ]);
  }
}

/** The long low roofs beside the hall, white-edged, and the white south ends. */
function spine(b: ModelBuilder) {
  const step = side(b, [-17.98, -1.65], [11.95, -1.65]);

  panes(step, { u: [0.6, step.length - 0.8], y: [7.1, 8.02] }, FACE, {
    rooms: 8,
    frames: 15,
    frame: 0x8a8a8a,
    lit: 0.7,
    glow: 0x8c,
    seed: 29,
  });

  b.use(WHITE);
  bar(step, [-2, 20.1], [8.08, 8.44], 0.14, -0.2);
  const south = side(b, [-19.99, -7.32], [-19.99, -1.64]);
  patch(south, [-0.04, south.length + 0.04], [-3, 8.4], FACE);
  bar(south, [-0.1, south.length + 0.1], [8.1, 8.44], 0.14, -0.2);
  const east = side(b, [-19.99, -1.64], [-18.28, -1.64]);
  patch(east, [0, east.length], [-4, 8.1], FACE);

  // The lower one's end, with two long slots of glass.
  const end = side(b, [-18.29, -1.64], [-18.29, 4.05]);
  b.use(WHITE);

  end.skin(
    [0, end.length + 0.04],
    [-8, 7],
    0.12,
    [
      { u: [0.65, 5], y: [4.5, 5.4] },
      { u: [0.65, 5], y: [1.7, 2.5] },
    ],
    0.02
  );

  for (const [low, high] of [
    [4.5, 5.4],
    [1.7, 2.5],
  ])
    panes(end, { u: [0.65, 5], y: [low, high] }, FACE, {
      rooms: 2,
      frames: 5,
      lit: 0.6,
      seed: 33 + low,
    });

  bar(end, [-0.05, end.length + 0.1], [6.72, 7.06], 0.18, -0.2);
  const edge = side(b, [-18.29, 4.05], [1.6, 4.05]);
  bar(edge, [0, edge.length], [6.6, 7.06], 0.16, -0.25);

  // Its north end goes round towards the road, darker, with windows.
  const [corner, turn] = [17.41, 7.28];
  const north = side(b, [corner, turn], [corner, -1.66]);
  const far = side(b, [11.85, turn], [corner, turn]);

  for (const wall of [north, far]) {
    const whole: Span = [-0.04, wall.length + 0.04];
    b.use(0x565656);
    patch(wall, whole, [4, 6.8], FACE);
    b.use(0x929292);
    patch(wall, whole, [-9, 4], FACE);
    b.use(0x747474);
    seams(wall, [0.4, wall.length - 0.4], [5.8, 6.7], FACE + 0.02, 0.55, 0.05);
    b.use(0xa8a8a8);
    bar(wall, whole, [6.75, 7.08], 0.14, -0.2);
  }

  panes(north, { u: [0.8, 3.7], y: [4.4, 5.6] }, FACE + 0.03, {
    frames: 3,
    lit: 1,
    seed: 41,
  });

  panes(north, { u: [4.6, 8.3], y: [4.4, 5.6] }, FACE + 0.03, {
    frames: 4,
    lit: 0,
    seed: 42,
  });

  panes(far, { u: [0.6, 4.6], y: [4.35, 5.65] }, FACE + 0.03, {
    rooms: 2,
    frames: 3,
    lit: 0.7,
    seed: 43,
  });

  // Fat pipes and a cowl on the flat roof by the studio.
  b.use(PLANT);
  block(b, [1.4, 10.2], [1.75, 2.5], [6.75, 7.52]);
  block(b, [9.8, 11.1], [-1, 2.5], [6.75, 8.26]);
  block(b, [1.3, 2.5], [1.75, 4.1], [6.75, 7.5]);
  b.sides = 10;
  b.cylinder(at(4.2, 3.3, 6.7), at(4.2, 3.3, 7.9), 0.4);
  b.cylinder(at(6.4, 3.4, 6.7), at(6.4, 3.4, 7.7), 0.35);

  // Round cowls along the gym's gutter.
  for (const u of [-4.3, -12]) {
    b.cylinder(at(u, 4.6, 5), at(u, 4.6, 5.55), 0.36);
    b.cylinder(at(u, 4.6, 5.55), at(u, 4.6, 5.75), 0.5);
  }

  b.sides = 8;
}

/** The way in: a white box with a deep porch cut out of its corner. */
function entrance(b: ModelBuilder, glass: Panes) {
  const [front, back] = [18.3, 13.5];
  const [west, east] = [-9.76, -1.66];
  const floor = 2.95;
  const [soffit, top] = [7.55, 8.42];
  const corner: Place = [16.6, -5.6];

  // The slab over it all.
  b.use(WHITE);
  block(b, [back, front + 0.06], [west - 0.06, east + 0.04], [soffit, top]);
  b.use(0xb0b0b0, 0x343434);
  deck(b, [back, front], [west, east], soffit - 0.01, false);
  b.use(0x8a8a8a);
  deck(b, [back, front - 0.3], [west + 0.3, east - 0.3], top + 0.02);

  // The end wall by the road, the fin that holds up the front, and the porch's.
  b.use(WHITE);
  block(b, [back, front + 0.04], [east - 0.5, east + 0.02], [-3, soffit]);
  block(b, [16.9, front + 0.04], [east - 1.5, east], [-3, soffit]);
  const wall = side(b, [back + 0.55, corner[1]], [back + 0.55, west - 0.04]);
  b.use(0xb4b4b4);
  patch(wall, [0, wall.length], [floor - 0.4, soffit], 0);
  block(b, [back, back + 0.55], [west - 0.05, west + 0.02], [1, soffit]);
  b.use(0x9c9c9c);

  for (const y of [4.1, 5.25, 6.4])
    patch(wall, [0, wall.length], [y, y + 0.03], 0.02);

  b.use(0x5a5a5a);

  for (let i = 0; i < 4; i++)
    patch(wall, [0.4, 3.3], [3.35 + i * 0.13, 3.42 + i * 0.13], 0.03);

  // The glass, round a corner, with a rail at the doors' heads.
  const line: Place[] = [[corner[0], east - 1.5], corner, [back, corner[1]]];

  for (let i = 1; i < line.length; i++) {
    const pane = side(b, line[i - 1], line[i]);
    glass.add(
      pane,
      { u: [0, pane.length], y: [floor, soffit] },
      0,
      i === 1 ? 2 : 3,
      1,
      CLEAR
    );
    b.use(0x707070);

    for (const y of [floor, 5.45, 5.75, soffit - 0.1])
      patch(pane, [0, pane.length], [y, y + 0.09], 0.05);

    seams(pane, [0, pane.length], [floor, soffit], 0.06, 1.25, 0.08);
  }

  // What's in it: a floor, a counter and lamps.
  b.use(0x747474, 0x3c3c3c);
  deck(b, [back, corner[0]], [corner[1], east - 0.5], floor + 0.02);
  b.use(0x9a9a9a, 0x707070);
  const inner = side(b, [back + 0.05, east - 0.5], [back + 0.05, corner[1]]);
  patch(inner, [0, inner.length], [floor, soffit], 0);
  b.use(0x8a8a8a, 0x404040);
  block(b, [14.2, 14.8], [-4.8, -2.7], [floor, floor + 1.05]);
  b.use(0x808080, 0xffffff);

  for (const v of [-4.8, -3.2])
    deck(b, around(15.6, 0.7), around(v, 0.09), soffit - 0.05, false);

  deck(b, around(16.2, 0.12), around(-7.6, 0.12), soffit - 0.03, false);

  // A deck in front, with steps down, and a rail.
  b.use(0x7a7a7a);
  block(b, [back, 19.6], [west - 1.2, east + 0.2], [-1, floor - 0.02]);
  b.use(0x6e6e6e);
  block(b, [19.6, 20], [-8.6, -3], [-1, floor - 0.19]);
  block(b, [20, 20.4], [-8.6, -3], [-1, floor - 0.36]);
  b.use(0x5a5a5a);
  rail(b, [at(19.5, -2.8, floor), at(19.5, -1.8, floor)], { every: 1 });
  rail(b, [at(19.5, -8.9, floor), at(19.5, -10.6, floor)], { every: 1.6 });
}

/** The studio under its zinc pyramid. */
function studio(b: ModelBuilder) {
  const crown = 10.02;

  const foot: Vec[] = [
    at(1.45, 4.1, 4.95),
    at(1.3, 15.42, 5.1),
    at(11.98, 15.5, 5.1),
    at(12, 4.6, 5.02),
  ];

  const head: Vec[] = [
    at(3.55, 5.4, crown),
    at(3.55, 12.35, crown),
    at(8.9, 12.35, crown),
    at(8.9, 5.4, crown),
  ];

  foot.forEach((p, i) => {
    const j = (i + 1) % 4;
    b.use(ZINC);
    sheet(b, [p, foot[j], head[j], head[i]]);

    // Standing seams, each square to the edge below it.
    b.use(SEAM);
    const across = Math.hypot(foot[j][0] - p[0], foot[j][2] - p[2]);
    const steps = Math.round(across / 0.95);

    for (let k = 1; k < steps; k++) {
      const share = k / steps;
      const base = [0, 1, 2].map((n) => p[n] + (foot[j][n] - p[n]) * share);
      const near = Math.min(1, share / 0.24, (1 - share) / 0.24);

      const middle = [0, 1, 2].map(
        (n) => head[i][n] + (head[j][n] - head[i][n]) * share
      );

      rod(
        b,
        [base[0], base[1] + 0.03, base[2]],
        [
          base[0] + (middle[0] - base[0]) * near,
          base[1] + (middle[1] - base[1]) * near + 0.03,
          base[2] + (middle[2] - base[2]) * near,
        ],
        0.03
      );
    }

    b.use(ZINC);
    rod(b, p, head[i], 0.09);
  });

  b.use(WHITE);
  block(b, [3.45, 9], [5.3, 12.45], [crown - 0.15, 10.2]);
  block(b, [5.9, 8.5], [7.5, 10.5], [10.2, 10.45]);

  // A window in the slope to the harbour, and a dormer to the north.
  b.use(0x747474, 0x505050);
  sheet(b, [
    at(3.7, 14.55, 6.75),
    at(5.4, 14.55, 6.75),
    at(5.4, 13, 9.25),
    at(3.7, 13, 9.25),
  ]);
  b.use(0x4a4a4a);

  for (const u of [3.7, 5.4]) rod(b, at(u, 14.55, 6.77), at(u, 13, 9.27), 0.08);

  for (const [v, y] of [
    [14.55, 6.77],
    [13, 9.27],
  ])
    rod(b, at(3.7, v, y), at(5.4, v, y), 0.08);

  b.use(0x747474);
  block(b, [8.6, 10.95], [7.4, 10.4], [5.8, 9.2]);
  b.use(ZINC);
  sheet(b, [
    at(11.1, 7.2, 8.6),
    at(11.1, 10.6, 8.6),
    at(8.3, 10.6, 9.75),
    at(8.3, 7.2, 9.75),
  ]);
  const dormer = side(b, [10.95, 10.4], [10.95, 7.4]);
  panes(dormer, { u: [0.25, 2.75], y: [6.5, 7.9] }, 0.04, {
    frames: 2,
    lit: 1,
    seed: 8,
  });

  // Its walls of concrete block below.
  const north = side(b, [11.82, 15.36], [11.82, 7.27]);
  const east = side(b, [1.87, 15.24], [11.72, 15.38]);

  for (const wall of [north, east]) {
    const whole: Span = [-0.05, wall.length + 0.05];
    b.use(CONCRETE);
    patch(wall, whole, [-9.5, 5.05], FACE);
    b.use(0x606060);

    for (let y = -1.2; y < 5; y += 1.85)
      patch(wall, whole, [y, y + 0.05], FACE + 0.01);

    b.use(ZINC);
    bar(wall, whole, [4.9, 5.12], 0.3, 0);
  }

  for (const [u, y] of [
    [
      [0.5, 3.7],
      [3.75, 4.8],
    ],
    [
      [0.4, 3.8],
      [2.15, 2.85],
    ],
    [
      [4.4, 7.8],
      [2.15, 2.85],
    ],
    [
      [4.3, 7.7],
      [-0.45, 0.15],
    ],
  ] satisfies [Span, Span][])
    panes(east, { u, y }, FACE + 0.03, {
      rooms: 2,
      frames: 3,
      lit: 0.6,
      seed: 71 + u[0] + y[0],
    });

  b.use(0x4c4c4c);

  for (const u of [5.6, 6])
    north.block([u, u + 0.12], [-3, 5.7], 0.2, FACE, "upright");

  panes(north, { u: [2.4, 4.2], y: [2.1, 2.7] }, FACE + 0.03, { seed: 12 });
}

/** The old gym: glazed bays to the harbour, on columns down the bank. */
function gym(b: ModelBuilder) {
  const wall = side(b, [-17.68, 19.49], [1.87, 19.54]);
  const { length } = wall;
  b.use(0x464646);
  patch(wall, [0, length], [-18, -3.3], FACE);
  b.use(0x606060);
  patch(wall, [0, length], [-3.3, -1.95], FACE);
  bar(wall, [0, length], [-3.55, -3.25], 0.2, FACE);

  for (const [i, u] of [
    [0.3, 3.7],
    [4.4, 7.65],
    [8.3, 11.5],
    [12.2, 15.4],
    [16.05, 19.2],
  ].entries()) {
    panes(wall, { u: [u[0], u[1]], y: [-1.8, 0.95] }, FACE, {
      frames: 3,
      rails: [-0.85],
      frame: 0x9c9c9c,
      wide: 0.07,
      lit: 0.7,
      glow: 0x8a,
      seed: 90 + i,
    });
    b.use(WHITE);
    wall.block([u[0], u[1]], [-2, -1.8], 0.22, FACE);
  }

  // The columns run on up between the windows.
  for (const u of [4.05, 7.97, 11.85, 15.72]) {
    b.use(CONCRETE);
    wall.block(around(u, 0.3), [-1.9, 1.1], 0.24, 0, "upright");
    b.use(0x7c7c7c);
    wall.block(around(u, 0.22), [-18, -1.9], 0.34, 0, "upright");
    b.use(WHITE);
    wall.block(around(u, 0.2), [-3.6, -3.2], 0.5, 0.3);
  }

  b.use(CONCRETE);
  wall.block([-0.05, 0.28], [-18, 1.1], 0.2, 0, "upright");
  wall.block([length - 0.32, length + 0.05], [-10, 1.1], 0.2, 0, "upright");
  b.use(0x8a8a8a);
  bar(wall, [-0.3, length + 0.2], [1, 1.24], 0.32, 0);

  // Its blind south end.
  const south = side(b, [-17.86, 4.05], [-17.68, 19.49]);
  b.use(0x505050);

  south.face(
    [
      [0, -1.6, FACE],
      [south.length, -1.6, FACE],
      [south.length, 1.05, FACE],
      [0, 5.2, FACE],
    ],
    [0, 0, 1]
  );

  b.use(0x5c5c5c);

  for (let u = 0.8; u < south.length; u += 1.2)
    patch(
      south,
      [u, u + 0.08],
      [-1.6, 5.15 - (4.15 * (u + 0.1)) / south.length],
      FACE + 0.02
    );

  b.use(0x464646);
  patch(south, [0, south.length], [-18, -1.6], FACE);
}

function build() {
  const b = new ModelBuilder();
  const glass = new Panes();
  hall(b);
  spine(b);
  entrance(b, glass);
  studio(b);
  gym(b);

  return { solid: b.build(), glass: glass.build() };
}

export const recreationCentre: Civic = {
  id: "recreation-centre",
  name: "Victoria University Recreation Centre",
  osm: 26127575,
  site: [1748123.1, 5427522, 99.7],
  gone: [
    {
      outline: CAMPUS.outline([
        [13.55, -9.95],
        [18.6, -9.95],
        [18.6, -1.72],
        [13.55, -1.72],
      ]),
      high: 8.6,
    },
  ],
  create: build,
};

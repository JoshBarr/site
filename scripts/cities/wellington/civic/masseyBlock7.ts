import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { ribbon } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Massey University's Block 7, on the way down to Taranaki Street: two wings
// with dark mansard roofs, joined by a low one, and a round concrete stair at
// the downhill end. White concrete bands stand out between its rows of windows
// on the side towards the road through the campus, and there's a wide window
// in the roof over each bay.
//
// The council's block has the shape of it all, the windows in the roof
// too. The bands, piers and glass are off the council's aerial photos of 2022
// and 2025, which show the north side well and the south one through trees.
//
// Guessed: the lowest floor on the south, the slots in the stair, and the low
// wing in the middle.

const WHITE = 0xb8b8b8;
const PALE = 0x9a9a9a;
const PIER = 0x7e7e7e;
const FRAME = 0x565656;
const DARK = 0x404040;
const ROOF = 0x585858;

/** A wide window in the roof: dark, in a pale edge. */
function dormer(wall: Elevation, [l, r]: Span, y: Span, v: number) {
  const { b } = wall;
  ribbon(wall, [l + 0.12, r - 0.12], [y[0] + 0.35, y[1] - 0.2], {
    v: v + 0.03,
    rooms: 1,
    panes: 5,
    frame: FRAME,
  });
  b.use(PALE);
  bar(wall, [l, r], [y[1] - 0.2, y[1] + 0.02], v + 0.12, v);
  bar(wall, [l, r], [y[0] + 0.2, y[0] + 0.35], v + 0.14, v);

  for (const u of [l + 0.06, r - 0.06])
    patch(wall, around(u, 0.06), y, v + 0.04);
}

/** The piers of the north side, along it. */
const PIERS = [0.25, 6.25, 12.4, 18.6, 24.75, 30.85, 37.05, 43.25, 49.6];

function campusSide(b: ModelBuilder) {
  const wall = new Elevation(b, [27.82, -8.25], [-21.37, -20.33]);
  const long = wall.length;

  for (let i = 0; i < 8; i++) {
    const bay: Span = [PIERS[i] + 0.35, PIERS[i + 1] - 0.35];

    // Two of the bays have their middle floor a little lower.
    const drop = i === 2 || i === 3 ? 0.75 : 0;

    if (i === 6) {
      // This one was filled in.
      b.use(PIER);
      patch(wall, bay, [5, 7.5], 0.1);
      b.use(PALE);
      patch(wall, bay, [1.6, 5], 0.12);
      b.use(DARK);
      patch(wall, bay, [-0.4, 1.5], 0.05);
      continue;
    }

    ribbon(wall, bay, [6, 7.4], { rooms: 1, panes: 6, frame: FRAME });
    ribbon(wall, bay, [3.55 - drop, 4.9 - drop], {
      rooms: 1,
      panes: 6,
      frame: FRAME,
      bars: [3.95 - drop],
    });
    ribbon(wall, bay, [0.05 - drop, 1.45 - drop], {
      rooms: 1,
      panes: 6,
      frame: FRAME,
    });
    b.use(WHITE);

    for (const [low, high] of [
      [4.9 - drop, 6],
      [1.45 - drop, 3.55 - drop],
      [-0.75 - drop, 0.05 - drop],
    ])
      wall.block(bay, [low, high], 0.42);

    if (i < 3) {
      b.use(DARK);
      patch(wall, [bay[0] + 1.2, bay[1] - 0.6], [-3.2 + i * 0.4, -1.2], 0.04);
    }
  }

  b.use(PIER);

  for (const u of PIERS) {
    wall.block(around(u - 0.13, 0.13), [-8, 7.7], 0.55, 0, "upright");
    wall.block(around(u + 0.17, 0.1), [-8, 7.7], 0.55, 0, "upright");
  }

  b.use(WHITE);
  bar(wall, [0, long], [7.4, 8.15], 0.3);

  // Set back in the slope of the roof.
  for (const x of [27.17, 15.08, 9.16, 2.94, -2.87, -15.03]) {
    const u = (27.82 - x) / 0.9713;
    dormer(wall, [u, u + 5.23], [9.05, 10.92], -0.9);
  }
}

function southOfNorthWing(b: ModelBuilder) {
  const wall = new Elevation(b, [-25.76, -2.36], [23.43, 9.73]);
  const long = wall.length;

  // Past the low wing, it's open to the garden down to the ground.
  const bays: Span[] = [
    [20.4, 25.4],
    [26.2, 31.6],
    [32.3, 37.7],
    [38.4, 43.8],
    [44.5, 50],
  ];

  for (const bay of bays) {
    ribbon(wall, bay, [6, 7.2], { rooms: 1, panes: 6, frame: FRAME });
    ribbon(wall, bay, [3.4, 4.8], { rooms: 1, panes: 6, frame: FRAME });
    ribbon(wall, bay, [-0.4, 1.3], { rooms: 1, panes: 6, frame: FRAME });
    b.use(WHITE);

    for (const y of [
      [4.8, 6],
      [1.3, 3.4],
      [-1, -0.4],
    ] satisfies Span[])
      wall.block(bay, y, 0.38);
  }

  ribbon(wall, [0.4, 7], [5.6, 7.2], { rooms: 1, panes: 7, frame: FRAME });
  ribbon(wall, [8, 19.6], [5.7, 7.2], { rooms: 3, panes: 12, frame: FRAME });
  b.use(PIER);

  for (const u of [20, 25.8, 31.95, 38.05, 44.15, long - 0.25])
    wall.block(around(u, 0.25), [-7, 7.6], 0.5, 0, "upright");

  b.use(WHITE);
  bar(wall, [0, long], [7.25, 8.15], 0.3);

  const top = new Elevation(b, [-24.14, -2.96], [23.13, 8.8]);

  for (const x of [-24.14, -11.99, -6.17, 0.04, 5.96, 11.96, 18.06]) {
    const u = (x + 24.14) / 0.9705;
    dormer(top, [u, u + 5.23], [9.15, 10.92], 0.12);
  }
}

function southWing(b: ModelBuilder) {
  const wall = new Elevation(b, [-37.5, 19.88], [5.65, 30.47]);
  const long = wall.length;

  for (let i = 0; i < 7; i++) {
    const bay: Span = [0.95 + i * 6.2, 6 + i * 6.2];
    ribbon(wall, bay, [2.9, 4.2], { rooms: 1, panes: 6, frame: FRAME });
    b.use(WHITE);
    wall.block(bay, [1.7, 2.9], 0.3);
  }

  ribbon(wall, [20, long - 1], [-1.6, 0.2], {
    rooms: 5,
    panes: 20,
    frame: FRAME,
    lit: 0.2,
  });

  b.use(PIER);

  for (let i = 0; i <= 7; i++)
    wall.block(around(0.45 + i * 6.2, 0.24), [-7.5, 4.5], 0.42, 0, "upright");

  b.use(WHITE);
  bar(wall, [0, long], [4.3, 4.85], 0.24);

  const top = new Elevation(b, [-36.07, 19.95], [5.06, 30.2]);

  for (const x of [-36.07, -30.18, -24.19, -18.17, -12.06, -6.04, -0.04]) {
    const u = (x + 36.07) / 0.9705;
    dormer(top, [u, u + 5.26], [5.1, 7.62], 0.12);
  }

  // The side over the garden.
  const garden = new Elevation(b, [8.46, 18.93], [-9.24, 14.51]);

  for (const u of [0.6, 6.7, 12.8])
    ribbon(garden, [u, u + 4.8], [2.7, 4.2], {
      rooms: 1,
      panes: 6,
      frame: FRAME,
    });

  b.use(WHITE);
  bar(garden, [0, garden.length], [4.3, 4.85], 0.24);

  const west = new Elevation(b, [-34.6, 7.9], [-37.52, 19.84]);
  b.use(DARK);
  patch(west, [4.9, 7], [0.8, 4], 0.05);
  b.use(WHITE);
  bar(west, [4.4, 7.4], [4, 4.2], 0.9);
}

/** The low wings between them and at the uphill end, and the concrete stair. */
function rest(b: ModelBuilder) {
  const entry: [Place, Place][] = [
    [
      [-28.05, -14.83],
      [-30.88, -15.53],
    ],
    [
      [-30.88, -15.5],
      [-32.01, -10.9],
    ],
  ];

  for (const [from, to] of entry) {
    const wall = new Elevation(b, from, to);
    b.use(WHITE);
    bar(wall, [0, wall.length], [3.75, 4.33], 0.2);
    ribbon(wall, [0.3, wall.length - 0.3], [1.1, 3.6], {
      rooms: 1,
      panes: 3,
      lit: 1,
      frame: PALE,
    });
  }

  for (const [from, to] of [
    [
      [-26.98, -19.17],
      [-28.05, -14.81],
    ],
    [
      [-29.19, -10.2],
      [-30.19, -6.08],
    ],
    [
      [-18.95, -0.71],
      [-19.98, 3.34],
    ],
    [
      [-20.8, 6.62],
      [-21.93, 11.06],
    ],
    [
      [-9.43, 14.57],
      [-6.34, 2.37],
    ],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, from, to);
    ribbon(wall, [0.4, wall.length - 0.4], [2.5, 4], {
      rooms: Math.max(1, Math.round(wall.length / 4)),
      frame: FRAME,
    });
  }

  // Tall slots of glass where the stair meets the end of the wing.
  const north = new Elevation(b, [31.96, 0.3], [26.9, -0.97]);
  const south = new Elevation(b, [26.41, 2.88], [31.36, 4.08]);

  for (const wall of [north, south]) {
    ribbon(wall, [3.6, 4.6], [-4.4, 8.4], {
      rooms: 1,
      panes: 1,
      lit: 1,
      v: 0.14,
      bars: [-1.5, 1.4, 4.3, 7.2],
      frame: PALE,
    });
    b.use(PIER);
    bar(wall, [0, wall.length], [8.7, 9.1], 0.1);
  }

  const end = new Elevation(b, [23.47, 9.69], [27.86, -8.21]);
  b.use(PALE);

  for (const u of [0.3, 18.1])
    end.block(around(u, 0.3), [-8, 8.1], 0.1, 0, "upright");

  bar(end, [0, 18.4], [7.6, 8.1], 0.12);
}

/**
 * The roof's ends, which are as steep as walls and dark like the rest of it:
 * a place inside each roof, and the corners of its two ends.
 */
const ENDS: [Vec, Vec[], Vec[]][] = [
  [
    [0, 9, -5],
    [
      [27.9, 8.12, -8.21],
      [23.5, 8.12, 9.69],
      [24.57, 11.45, 6.95],
      [27.56, 11.45, -5.26],
    ],
    [
      [-21.44, 8.12, -20.29],
      [-25.84, 8.12, -2.39],
      [-24.6, 11.46, -5.09],
      [-21.6, 11.46, -17.29],
    ],
  ],
  [
    [-14, 6, 19],
    [
      [8.53, 4.86, 18.97],
      [5.72, 4.86, 30.43],
      [6.21, 7.64, 28.39],
      [8.13, 7.64, 20.58],
    ],
    [
      [-34.66, 4.86, 7.94],
      [-37.58, 4.86, 19.84],
      [-36.75, 7.64, 17.89],
      [-34.83, 7.64, 10.09],
    ],
  ],
  [
    [-13.6, 12.5, -9],
    [
      [-8.94, 11.45, -14.17],
      [-11.9, 11.45, -2.07],
      [-11.12, 14.42, -3.71],
      [-9.02, 14.42, -12.24],
    ],
    [
      [-16.01, 11.45, -15.87],
      [-18.98, 11.45, -3.77],
      [-18.18, 14.42, -5.41],
      [-16.1, 14.42, -13.94],
    ],
  ],
];

function roofEnds(b: ModelBuilder) {
  b.use(ROOF);

  for (const [inside, east, west] of ENDS) {
    b.polygon(inside, east);
    b.polygon(inside, west);
  }
}

export const masseyBlock7: Civic = {
  id: "massey-block-7",
  name: "Massey University, Block 7",
  osm: 25374045,
  site: [1748705, 5426025, 36.6],
  create: () => {
    const b = new ModelBuilder();
    campusSide(b);
    southOfNorthWing(b);
    southWing(b);
    rest(b);
    roofEnds(b);

    return { solid: b.build() };
  },
};

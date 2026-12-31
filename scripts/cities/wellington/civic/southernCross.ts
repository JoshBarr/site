import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { evenly, fan, glazed } from "./finnedFronts";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Southern Cross's older hospital at 90 Hanson Street, of about 1992: white
// wards under a row of low gables, a taller gable over the way in, a kitchen
// and stores at the north end and theatres in blue-grey metal behind.
//
// The council's 2022 model has its walls, its roofs and the canopy cars stop
// under. What's on them here was measured off the council's own photos of its
// sides from the air (2022), and the photo from above (2025) has it the same.
// The walls it's laid on are the council's own, cut level.
// No photo from the ground came to light.
//
// Guessed: the glass under the canopy and between the wards, which were in
// shade; most of the wards' west side, taken to be as the east is; and what's
// behind the windows. There's no name on it that I could see.

const { side, block, place, at } = axes(104);

const WHITE = 0xb4b4b4;
const BROWN = 0x5c5c5c;
const TAUPE = 0x686868;
const METAL = 0x5e5e5e;
const RIB = 0x525252;
const PALE_METAL = 0x868686;
const BASE = 0x4c4c4c;
const CANOPY = 0x5a5a5a;
const FRAME = 0x424242;
const DARK = 0x3a3a3a;
const LAMP = 0x808080;
const LIT = 0xffffff;

/** How far what's here stands out from the council's walls. */
const OUT = 0.06;

/** The brown band round the wards, and the darker foot of the walls. */
const BAND: Span = [3.78, 4.28];
const FOOT: Span = [0.6, 1.75];

/** Windows in a dark frame, on the face of a wall. */
function panes(
  wall: Elevation,
  glass: PaneBuilder,
  { u, y }: Opening,
  across: number,
  {
    seed = u[0] * 7 + y[0] * 3,
    lit = 0.4,
    v = OUT,
    room = 2,
    blinds = 0.3,
    frame = FRAME,
  } = {}
) {
  wall.b.use(frame);
  wall.block([u[0] - 0.08, u[1] + 0.08], [y[0] - 0.08, y[1] + 0.08], v + 0.03);
  glazed(wall, glass, u, [{ y }], {
    panes: across,
    v: v + 0.14,
    seed,
    lit,
    blinds,
    room,
  });
}

/** Ribbed metal over a wall. */
function metal(
  wall: Elevation,
  y: Span,
  {
    tone = METAL,
    u: [l, r] = [0, wall.length],
  }: { tone?: number; u?: Span } = {}
) {
  wall.b.use(tone);
  patch(wall, [l, r], y, OUT);
  wall.b.use(RIB);

  for (const u of evenly([l, r], Math.round((r - l) / 1.7)))
    patch(wall, [u - 0.05, u + 0.05], y, OUT + 0.012);
}

/** Walls one after the other round a line of places, left to right. */
const along = (b: ModelBuilder, line: readonly Place[]) =>
  line.slice(1).map((to, i) => side(b, line[i], to));

/** The wards' two long sides: a brown band, and glass between the gables. */
function wards(b: ModelBuilder, glass: PaneBuilder) {
  // South to north up the street side, then north to south down the other.
  const gables: [Place, Place][] = [
    [
      [4.26, 43.66],
      [4.25, 40.49],
    ],
    [
      [3.15, 40.49],
      [3.14, 37.33],
    ],
    [
      [3.58, 35.73],
      [3.57, 30.22],
    ],
    [
      [3.2, 26.02],
      [3.2, 22.3],
    ],
    [
      [3.64, 20.62],
      [3.62, 15.1],
    ],
    [
      [3.61, 10.84],
      [3.59, 7.44],
    ],
    [
      [3.59, 5.43],
      [3.57, 0.03],
    ],
    [
      [-12.77, 0.3],
      [-12.76, 4.69],
    ],
    [
      [-12.75, 6.78],
      [-12.75, 11.18],
    ],
    [
      [-13.1, 15.5],
      [-13.09, 19.67],
    ],
    [
      [-13.08, 22.81],
      [-13.07, 26.28],
    ],
    [
      [-12.95, 30.61],
      [-12.94, 35.54],
    ],
    [
      [-12.48, 37.54],
      [-12.47, 40.56],
    ],
    [
      [-13.24, 40.57],
      [-13.22, 43.74],
    ],
  ];

  for (const [from, to] of gables) {
    const wall = side(b, from, to);

    b.use(BROWN);
    wall.block([0, wall.length], BAND, OUT);

    if (from[0] < 0) continue;

    b.use(BASE);
    patch(wall, [0, wall.length], FOOT, OUT);
  }

  for (const [from, to] of [
    [
      [4.04, 30.23],
      [4.11, 26.04],
    ],
    [
      [4.06, 15.1],
      [4.04, 10.84],
    ],
    [
      [-13.45, 11.17],
      [-13.56, 15.49],
    ],
    [
      [-13.29, 26.27],
      [-13.38, 30.6],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, from, to);

    panes(wall, glass, { u: [0.4, wall.length - 0.4], y: [1.8, 4.7] }, 4, {
      blinds: 0.1,
    });
    b.use(WHITE);
    wall.block([0.1, wall.length - 0.1], [4.86, 5.08], 0.45);
  }

  // Where two gables meet there's a cleft, with glass in the shade under a
  // brown lintel. It runs on a little way along the next wall.
  for (const [from, corner, to, on] of [
    [
      [3.14, 37.33],
      [2.36, 36.54],
      [3.58, 35.73],
      [3.58, 34.28],
    ],
    [
      [3.2, 22.3],
      [2.34, 21.33],
      [3.64, 20.62],
      [3.63, 19.17],
    ],
    [
      [3.59, 7.44],
      [2.36, 6.16],
      [3.59, 5.43],
      [3.59, 3.98],
    ],
    [
      [-12.76, 4.69],
      [-11.62, 5.66],
      [-12.75, 6.78],
      [-12.75, 8.2],
    ],
    [
      [-13.09, 19.67],
      [-11.33, 21.05],
      [-13.08, 22.81],
      [-13.08, 24.2],
    ],
    [
      [-12.94, 35.54],
      [-11.61, 36.61],
      [-12.48, 37.54],
      [-12.48, 38.9],
    ],
  ] satisfies [Place, Place, Place, Place][]) {
    const [, back, front] = along(b, [from, corner, to, on]);

    panes(back, glass, { u: [0.15, back.length - 0.1], y: [1.55, 4.7] }, 1);
    panes(front, glass, { u: [0.1, front.length], y: [1.55, 4.7] }, 2);
    b.use(BROWN);
    back.block([0, back.length], [4.85, 5.2], 0.2);
    front.block([-0.1, front.length + 0.4], [4.85, 5.2], 0.2);
  }

  for (const [from, to, holes] of [
    [
      [-13.22, 43.74],
      [-7.55, 43.71],
      [1.6, 4],
    ],
    [
      [-1.54, 43.68],
      [4.26, 43.66],
      [1.4, 3.8],
    ],
  ] satisfies [Place, Place, Span][]) {
    const wall = side(b, from, to);

    b.use(BROWN);
    wall.block([0, wall.length], BAND, OUT);
    b.use(BASE);
    patch(wall, [0, wall.length], FOOT, OUT);
    panes(wall, glass, { u: holes, y: [2.9, 4.4] }, 2, { v: OUT + 0.02 });
  }

  // The way through to the theatres.
  const passage = side(b, [-20.73, -9.46], [-12.59, -9.53]);

  panes(passage, glass, { u: [0.18, 6.4], y: [3.1, 4.9] }, 7, { lit: 0.8 });
}

/** The tall gable over the way in. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const south = side(b, [4.13, -1.99], [12.51, -1.97]);
  const front = side(b, [12.51, -1.97], [12.52, -8.07]);
  const north = side(b, [12.54, -12.44], [12.56, -18.63]);
  const high = side(b, [12.53, -5.33], [12.55, -15.34]);

  for (const [wall, from] of [
    [south, 0],
    [front, 0],
    [north, 4.3],
  ] satisfies [Elevation, number][]) {
    b.use(BROWN);
    wall.block([from, wall.length], BAND, OUT);
    b.use(BASE);
    patch(wall, [0, wall.length], FOOT, OUT);
  }

  panes(north, glass, { u: [0.2, 4.15], y: [1.95, 4.85] }, 4, { lit: 0.8 });

  for (const [u, across] of [
    [[0.8, 3.3], 4],
    [[4.4, 7], 4],
  ] satisfies [Span, number][])
    panes(south, glass, { u, y: [3, 4.6] }, across, { v: OUT + 0.02 });

  panes(front, glass, { u: [1.1, 3.7], y: [3.4, 4.85] }, 4, { v: OUT + 0.02 });

  // A louvred vent up in the gable.
  b.use(DARK);
  high.block([3.4, 5], [7.95, 9.75], OUT);
  b.use(WHITE);

  for (let y = 8.2; y < 9.6; y += 0.42)
    patch(high, [3.5, 4.9], [y, y + 0.17], OUT + 0.02);
}

/** The grey canopy cars stop under, and the glass lobby beside them. */
function canopy(b: ModelBuilder, glass: PaneBuilder) {
  // It comes down to the ground as a curved wall on the south side.
  const curve = along(b, [
    [14.75, -8.08],
    [15.44, -6.09],
    [16.56, -4.13],
    [17.98, -2.47],
    [19.28, -1.51],
    [20.68, -0.68],
    [22.25, -0.08],
    [22.35, 2.25],
    [22.6, 2.25],
  ]);

  const street = side(b, [22.6, 2.25], [22.5, -12.73]);
  const north = side(b, [22.5, -12.73], [14.68, -12.8]);

  for (const wall of curve) {
    b.use(CANOPY);
    patch(wall, [-0.02, wall.length + 0.02], [0, 6.1], OUT);
  }

  b.use(CANOPY);
  patch(street, [-0.05, 3.55], [0, 5.42], OUT);

  for (const wall of [street, north]) {
    b.use(CANOPY);
    patch(wall, [-0.05, wall.length + 0.05], [5.42, 6.1], OUT);
  }

  for (const wall of [...curve, street, north]) {
    b.use(PALE_METAL);
    patch(wall, [-0.06, wall.length + 0.06], [6, 6.18], OUT + 0.03);
  }

  // Its two legs.
  b.use(CANOPY);

  for (const [south, back] of [
    [-7.65, -8.52],
    [-12.04, -12.73],
  ]) {
    const x = south < -10 ? 21.67 : 20.79;

    for (const wall of along(b, [
      [x, south],
      [22.5, south],
      [22.5, back],
      [x, back],
      [x, south],
    ]))
      patch(wall, [-0.05, wall.length + 0.05], [0, 5.42], OUT);
  }

  // The lobby: glass from floor to ceiling, with the doors in the middle.
  const lobby = side(b, [18.55, -3.11], [18.59, -12.76]);
  const end = side(b, [18.59, -12.76], [14.68, -12.8]);
  const lights = { lit: 1, room: 3, blinds: 0 };

  panes(lobby, glass, { u: [0.3, 3.3], y: [1.75, 5.2] }, 2, lights);
  panes(lobby, glass, { u: [3.5, 6.1], y: [1.6, 4] }, 2, lights);
  panes(lobby, glass, { u: [3.5, 6.1], y: [4.2, 5.2] }, 2, lights);
  panes(lobby, glass, { u: [6.3, 9.3], y: [1.75, 5.2] }, 2, lights);
  panes(end, glass, { u: [0.3, 3.6], y: [1.75, 5.2] }, 3, lights);

  b.use(LAMP, LIT);

  for (const v of [-10.4, -5.4])
    block(b, [19.4, 21.8], [v, v + 0.12], [5.26, 5.31]);
}

/** The glazed passage from there to the north block, under a white hood. */
function passageNorth(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [4.11, -20.36], [4.07, -31.19]);

  b.use(BASE);
  patch(wall, [0, wall.length], [-1.6, 2.35], OUT);
  b.use(PALE_METAL);
  patch(wall, [0, wall.length], [2.35, 5.4], OUT);
  b.use(WHITE);
  wall.block([-0.1, wall.length], [5.05, 5.85], 0.55, -0.4);

  for (const u of [
    [0.3, 5],
    [5.5, 10.4],
  ] satisfies Span[])
    for (const y of [
      [2.95, 3.85],
      [3.98, 4.9],
    ] satisfies Span[])
      panes(wall, glass, { u, y }, 4, { lit: 0.7, room: 4 });
}

/** The north block's street end: a taupe corner either side of a white box. */
function northEnd(b: ModelBuilder, glass: PaneBuilder) {
  const curve = along(b, [
    [4.07, -31.19],
    [9.14, -31.23],
    [11.16, -31.59],
    [11.76, -31.97],
    [12.63, -32.79],
    [13.18, -33.88],
    [13.31, -38.47],
  ]);

  const corner = side(b, [13.16, -46.98], [13.3, -51.99]);
  const back = side(b, [13.3, -51.99], [9.27, -52.12]);

  b.use(TAUPE);

  for (const wall of [...curve, corner])
    patch(wall, [-0.03, wall.length + 0.03], [-2.4, 5.7], OUT);

  patch(back, [0, back.length], [2.6, 5.7], OUT);

  panes(curve[4], glass, { u: [0.15, 1.15], y: [3.3, 4.5] }, 1);
  panes(curve[5], glass, { u: [0.12, 0.9], y: [3.3, 4.5] }, 1);
  panes(corner, glass, { u: [0.2, 3.3], y: [0.2, 1.1] }, 4, { frame: WHITE });
  panes(corner, glass, { u: [0.2, 3.3], y: [-0.95, 0.05] }, 4, {
    frame: WHITE,
  });

  // A low white wall in front of it, round a terrace.
  b.use(WHITE);
  board(b, place(14.6, -33.4), place(14.6, -38.1), [-1, 1.45], 0.14);
  board(b, place(11.9, -30.9), place(14.6, -33.4), [-0.4, 1.45], 0.14);

  const box = side(b, [14.83, -38.25], [14.81, -47.55]);

  b.use(FRAME);
  box.block([3.6, 5.45], [2.98, 4.9], OUT);
  b.use(WHITE);
  box.block([3.65, 4.9], [3.03, 4.85], OUT + 0.02);
  panes(box, glass, { u: [5.02, 5.38], y: [3.08, 4.8] }, 1);
  panes(box, glass, { u: [2.5, 6.7], y: [0.22, 1.4] }, 7, { lit: 0.6 });

  // A lean-to of glass at the foot of the last bay, and the band above it.
  const lean = side(b, [12.81, -52.01], [12.42, -55.09]);
  const last = side(b, [9.27, -52.12], [9.37, -54.82]);

  panes(lean, glass, { u: [0.2, 2.9], y: [-0.9, 1.6] }, 3, { frame: WHITE });
  b.use(BROWN);
  last.block([0, last.length], BAND, OUT);
}

/** The kitchen's and stores' side, to the lane by the new centre. */
function northSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [9.37, -54.82], [-16.58, -54.76]);
  const { length } = wall;

  // One brown stripe, with slots of glass let into it.
  b.use(BROWN);
  wall.block([0, length], [3.65, 4.22], OUT);

  for (const [u, across] of [
    [[2.6, 6.4], 5],
    [[9.7, 17.4], 10],
    [[20.8, 24.3], 5],
  ] satisfies [Span, number][])
    panes(wall, glass, { u, y: [3.8, 4.08] }, across, { lit: 0.7, room: 5 });

  b.use(BASE);
  patch(wall, [0, length], [-3.4, 0.9], OUT);

  for (const y of [
    [-0.15, 0.72],
    [-1.1, -0.28],
  ] satisfies Span[])
    panes(wall, glass, { u: [1.9, 7.1], y }, 8, { frame: PALE_METAL });

  panes(wall, glass, { u: [20.8, 24.3], y: [0.05, 0.75] }, 5, {
    frame: PALE_METAL,
  });

  // Where vans unload, under an awning, then a door and a shutter.
  b.use(DARK);
  wall.block([8.4, 13.5], [-3.4, 0.85], OUT + 0.02);
  b.use(BROWN);
  wall.block([9.5, 13.6], [0.62, 0.86], 1.1);
  b.use(PALE_METAL);
  wall.block([13.9, 14.9], [-3, 0.2], OUT + 0.03);
  b.use(WHITE);
  wall.block([15.95, 18.3], [-3, 1.05], OUT + 0.03);
  panes(wall, glass, { u: [16.2, 18.1], y: [-0.75, 0.7] }, 2, {
    v: OUT + 0.05,
  });

  // Pipes at both ends, and the gutter over it.
  b.use(WHITE);

  for (const u of [0.35, length - 0.5])
    wall.block([u, u + 0.14], [-3, 5.3], 0.2, 0, "upright");

  b.use(PALE_METAL);
  wall.block([0, length], [5.35, 5.6], 0.18);

  // The store stands on legs, over a tank.
  const store = side(b, [-16.58, -54.94], [-26.57, -54.85]);

  metal(store, [1.8, 5.5], { tone: PALE_METAL, u: [0, 3.8] });
  metal(store, [1.8, 5.5], { u: [3.8, store.length] });
  panes(store, glass, { u: [6.8, 9.7], y: [3.65, 4.15] }, 4);
  b.use(DARK);
  patch(store, [0, store.length], [-3.4, 1.8], OUT);
  b.use(WHITE);
  store.block([0.6, 3.2], [-3, 1.1], 0.5);
  metal(side(b, [-26.57, -54.85], [-31.81, -55.03]), [-1, 9.8]);
}

/** The theatres' plain metal walls, above a dark base. */
function theatres(b: ModelBuilder, glass: PaneBuilder) {
  const tall = along(b, [
    [-31.81, -55.03],
    [-31.96, -46.56],
    [-40.86, -46.63],
    [-40.96, -33.76],
  ]);

  for (const wall of tall) metal(wall, [0.4, 9.7]);

  const long = side(b, [-40.86, -33.75], [-40.68, 19.43]);
  const south = side(b, [-40.68, 19.43], [-20.64, 19.36]);
  const court = side(b, [-20.64, 19.36], [-20.73, -9.46]);

  for (const wall of [long, south, court]) {
    metal(wall, [0.9, 5.2]);
    b.use(PALE_METAL);
    patch(wall, [0, wall.length], [5.2, 6.3], OUT);
  }

  b.use(BASE);
  patch(south, [0, south.length], [0.4, 1.7], OUT + 0.02);
  patch(court, [0, court.length], [0.4, 1.5], OUT + 0.02);

  for (const u of [3, 10.4])
    panes(long, glass, { u: [u, u + 1.3], y: [3.6, 4.8] }, 2);
}

/** What stands on the roofs, by the photo from above. */
function roofs(b: ModelBuilder) {
  b.use(PALE_METAL);

  for (const [u, v, half, y] of [
    [-4.3, -13.6, 0.5, 8.9],
    [-3.4, -12.4, 0.4, 8.9],
    [-1.8, 13, 0.4, 8.3],
    [-2.3, 26.6, 0.5, 8.3],
    [-6.8, -39, 0.45, 8.4],
    [2, -36, 0.55, 7.5],
    [3, -38.2, 0.4, 8.4],
    [-9.6, -52, 0.8, 7],
    [-37, -42.4, 0.6, 9.7],
    [-31.4, -42.4, 0.4, 9.7],
  ])
    block(b, [u - half, u + half], [v - half, v + half], [y - 0.6, y + 0.45]);

  b.use(WHITE);

  for (const v of [-48, -46.6, -45.2, -43.8])
    block(b, [5.7, 6.3], [v, v + 0.7], [7.6, 9.2]);

  // Cooling units in the yard behind the kitchen.
  const top = 7.1;

  b.use(0xa4a4a4);
  block(b, [-19.4, -15.6], [-43.2, -40.6], [5, top]);
  block(b, [-24, -22], [-39.4, -34.6], [5, top]);
  b.use(DARK);

  const fans: Vec[] = [
    ...[-18.8, -17.9, -17, -16.1].flatMap((u) =>
      [-42.5, -41.3].map((v) => at(u, v, top + 0.02))
    ),
    ...[-38.6, -37, -35.4].map((v) => at(-23, v, top + 0.02)),
  ];

  fans.forEach((middle, i) => fan(b, middle, i < 8 ? 0.38 : 0.6));
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  wards(b, glass);
  entrance(b, glass);
  canopy(b, glass);
  passageNorth(b, glass);
  northEnd(b, glass);
  northSide(b, glass);
  theatres(b, glass);
  roofs(b);

  return { solid: b.build(), glass: glass.build() };
}

export const southernCross: Civic = {
  id: "southern-cross",
  name: "Southern Cross Wellington Hospital",
  osm: -7917269,
  site: [1748627.8, 5425361.8, 27.8],
  create,
};

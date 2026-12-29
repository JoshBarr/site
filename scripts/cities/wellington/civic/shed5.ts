import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Shed 5, the Harbour Board's long weatherboard shed of 1886 on Queens Wharf,
// and a restaurant now: sliding doors on rails, a lantern of glass down the
// middle of its roof, and a glazed dining room on the harbour's side.
//
// The council's 2022 model has the walls, the roofs and a low lantern. The
// windows, doors and rails were measured off that model's own photos (WCC and
// AAM, 2022). The lantern's windows, its gables and how high it stands are
// from a photo on Wikimedia Commons (Queens Wharf, 2006), when the boards were
// cream; the "5", the lamps and the signs on the south end are from
// Panoramax (2025). How far things stand out is by eye, and so are the rails
// along the west side, which show from the air alone.

const WHITE = 0xc6c6c6;
const BOARDS = 0x8a8a8a;
const DOOR = 0x868686;
const IRON = 0x4a4a4a;
const ROOF = 0xa8a8a8;
const DARK = 0x3c3c3c;

const DOWN = -0.6;

const around = (u: number, half: number): Span => [u - half, u + half];

/** A white frame round a window or a door. */
function frame(wall: Elevation, u: Span, y: Span, sill = true) {
  wall.b.use(WHITE);
  wall.surround({ u, y }, 0.13, 0.08);

  if (sill) wall.block([u[0] - 0.18, u[1] + 0.18], [y[0] - 0.1, y[0]], 0.13);
}

/** A sliding door hung from a rail that's twice as wide. */
function slider(wall: Elevation, rail: Span, door: Span, y: Span) {
  const { b } = wall;

  if (door[1] > door[0]) {
    b.use(DOOR);
    wall.block(door, y, 0.11, 0, "hung");
    b.use(BOARDS);

    for (const u of [door[0], door[1] - 0.12])
      wall.block([u, u + 0.12], y, 0.14, 0.1, "upright");
  }

  b.use(IRON);
  wall.block(rail, [y[1] + 0.12, y[1] + 0.22], 0.17, 0.1);

  const hung = door[1] > door[0] ? door : rail;

  for (const u of [hung[0] + 0.45, hung[1] - 0.45]) {
    wall.block(around(u, 0.06), [y[1] - 0.45, y[1] + 0.3], 0.21, 0.12);
    wall.disc(u, y[1] + 0.3, 0.15, 0.24, { sides: 8, back: 0.12 });
  }
}

/** A lamp on a short arm, that shines down the wall. */
function lamp(wall: Elevation, u: number, y: number) {
  const { b } = wall;

  b.use(IRON);
  b.cylinder(wall.at([u, y + 0.22, 0]), wall.at([u, y + 0.3, 0.42]), 0.025);
  wall.shape(
    [
      [u - 0.17, y + 0.08],
      [u + 0.17, y + 0.08],
      [u + 0.06, y + 0.32],
      [u - 0.06, y + 0.32],
    ],
    0.6,
    0.32
  );
  b.use(0x808080, 0xffffff);
  wall.block(around(u, 0.09), [y + 0.03, y + 0.09], 0.55, 0.37);
}

/** The white disc with the shed's number. */
function number(wall: Elevation, u: number, y: number) {
  wall.b.use(WHITE);
  wall.disc(u, y, 0.36, 0.09, { sides: 16, back: 0 });
  wall.b.use(DARK);
  wall.letters("5", [u, y - 0.21, 0.1], 0.42, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });
}

/** Boards up the corners of the walls. */
function edges(wall: Elevation, top: number) {
  wall.b.use(WHITE);

  for (const u of [0, wall.length - 0.16])
    wall.block([u, u + 0.16], [DOWN, top], 0.07, 0, "upright");
}

function southEnd(b: ModelBuilder) {
  const wall = new Elevation(b, [-1.42, 36.11], [8, 35.1]);

  edges(wall, 4.78);
  slider(wall, [0.3, 6.8], [0.45, 3.65], [0, 3.72]);
  b.use(WHITE);
  wall.surround({ u: [3.76, 6.66], y: [-0.2, 3.5] }, 0.1, 0.07);
  frame(wall, [7.46, 8.96], [1.3, 2.6]);
  number(wall, 5.06, 4.28);
  lamp(wall, 2.1, 4.1);
  lamp(wall, 6.95, 4.15);

  // The restaurant's hanging board.
  b.use(DARK);
  wall.shape(
    [
      [7.75, 4.2],
      [8, 4],
      [8.75, 4],
      [9, 4.2],
      [9, 4.4],
      [8.75, 4.6],
      [8, 4.6],
      [7.75, 4.4],
    ],
    0.12
  );
}

function westSide(b: ModelBuilder) {
  const wall = new Elevation(b, [-3.95, 12.64], [-1.42, 36.11]);
  const from = 37.97;
  const u = (l: number, r: number): Span => [l - from, r - from];

  edges(wall, 4.78);
  slider(wall, u(43, 51.4), u(43, 46.9), [-0.1, 3.85]);
  slider(wall, u(46.9, 54.6), u(46.95, 51), [-0.1, 3.85]);
  frame(wall, u(55.8, 57.3), [1, 2.5]);
  b.use(WHITE);
  wall.surround({ u: u(39.1, 42.4), y: [0.8, 2.8] }, 0.12, 0.08);
  number(wall, 60.2 - from, 3.9);

  // White rails before the lower part, where boats tie up below.
  const low = new Elevation(b, [-9.44, -24.16], [-5.65, 12.79]);

  edges(low, 2.9);
  b.use(WHITE);

  for (const y of [0.9, 1.75, 2.55])
    low.block([12, low.length - 0.6], [y, y + 0.14], 0.12, 0.04);

  low.row([12, low.length - 0.6], [DOWN, 2.69], 0.1, 3.05, 0.12, 0);
  low.block([0.4, 8.6], [1.3, 1.44], 0.12, 0.04);
  low.row([0.4, 8.6], [DOWN, 1.44], 0.1, 2.05, 0.12, 0);
}

/** The harbour's side: doors, then the glazed rooms, then doors again. */
function eastSide(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, [8, 35.1], [6.42, 20.41]);

  edges(south, 4.78);

  for (const u of [
    [4.55, 6.75],
    [8.25, 10.65],
    [12.65, 14.35],
  ] satisfies Span[]) {
    b.use(WHITE);
    south.surround({ u, y: [-0.1, 2.3] }, 0.12, 0.08);
    south.row(u, [1.72, 2.3], 0.07, 0.45, 0.05);
    south.block(u, [1.66, 1.74], 0.09, 0.02);
    lamp(south, (u[0] + u[1]) / 2, 3.2);
  }

  for (const u of [
    [0.45, 1.35],
    [2.5, 3.4],
  ] satisfies Span[]) {
    const y: Span = [3.25, 4.35];

    south.glaze(glass, { u, y }, { v: 0.06, rise: 0.55, lit: 0.8 });
    frame(south, u, y);
  }

  // The room that stands out furthest, all white posts and small panes.
  const bay = new Elevation(b, [10.22, 20.05], [8.83, 7.69]);

  posts(bay, 6, [DOWN, 3.75]);
  posts(new Elevation(b, [6.42, 20.41], [10.22, 20.05]), 2, [DOWN, 3.75]);
  posts(new Elevation(b, [8.83, 7.69], [6.01, 7.95]), 1, [DOWN, 3.75]);
  posts(new Elevation(b, [8.56, 7.71], [6.51, -11.64]), 10, [DOWN, 3.2]);
  posts(new Elevation(b, [6.51, -11.64], [3, -11.26]), 2, [DOWN, 3.2]);

  const north = new Elevation(b, [3, -11.26], [1.36, -26.54]);
  const from = 46.4;
  const u = (l: number, r: number): Span => [l - from, r - from];

  edges(north, 4.74);
  slider(north, u(47.4, 54.6), [0, 0], [-0.1, 3.5]);
  frame(north, u(52, 53.6), [1, 2.5]);
  frame(north, u(59.6, 61.2), [1, 2.5]);
  frame(north, u(48.4, 50), [3.9, 4.7]);
  b.use(WHITE);
  north.block(u(48.9, 50.1), [-0.1, 2.2], 0.08);
  north.surround({ u: u(55.8, 57.8), y: [-0.1, 2.9] }, 0.14, 0.09);
  north.row(u(55.8, 57.8), [2.35, 2.9], 0.08, 0.4, 0.05);
  north.block(u(55.8, 57.8), [2.28, 2.36], 0.09, 0.02);
  lamp(north, 56.8 - from, 3.6);
}

/** White posts between the panes, on a low wall of boards. */
function posts(wall: Elevation, bays: number, [low, high]: Span) {
  const { b, length } = wall;

  b.use(BOARDS);
  wall.block([0, length], [low, 0.55], 0.05);
  b.use(WHITE);
  wall.block([0, length], [0.55, 0.65], 0.12);
  wall.block([0, length], [high - 0.22, high], 0.1);
  wall.row(
    [0, length],
    [0.6, high - 0.1],
    0.1,
    (length - 0.16) / bays,
    0.16,
    0
  );
}

function northEnd(b: ModelBuilder) {
  const wall = new Elevation(b, [1.36, -26.54], [-8.06, -25.53]);
  const from = 3.81;
  const u = (l: number, r: number): Span => [l - from, r - from];

  edges(wall, 4.74);
  b.use(WHITE);
  wall.block([0.2, 4.2], [2.72, 2.86], 0.1);
  wall.surround({ u: u(4.1, 8), y: [0, 2.72] }, 0.12, 0.08);
  number(wall, 4.75, 4.2);
  slider(wall, u(8.3, 12.8), [4.6, 8.9], [0, 3.55]);
  b.use(WHITE);
  wall.block(u(10.1, 11.7), [2.7, 2.95], 0.16, 0.1);
}

/** White boards along the edge of the eaves. */
function fascia(b: ModelBuilder) {
  b.use(WHITE);

  for (const [from, to] of [
    [
      [-1.73, 36.5],
      [8.39, 35.41],
    ],
    [
      [8.39, 35.41],
      [6.77, 20.37],
    ],
    [
      [3.37, -11.1],
      [1.67, -26.92],
    ],
    [
      [1.67, -26.92],
      [-8.44, -25.85],
    ],
    [
      [-4.24, 13.2],
      [-1.73, 36.5],
    ],
  ] satisfies [Place, Place][])
    new Elevation(b, from, to).moulding(
      [0, Math.hypot(to[0] - from[0], to[1] - from[1])],
      [
        [0, 4.72],
        [0.05, 4.72],
        [0.05, 5.04],
        [-0.04, 5.06],
      ]
    );
}

/** The lantern: a long low room of glass on the roof, gabled at both ends. */
function lantern(b: ModelBuilder, glass: PaneBuilder) {
  const [foot, eaves, ridge] = [6.2, 7.62, 8.78];

  const corners: Place[] = [
    [-4.78, -22.72],
    [1.18, 33.11],
    [4.79, 32.73],
    [-1.17, -23.1],
  ];

  corners.forEach((corner, i) => {
    const wall = new Elevation(b, corner, corners[(i + 1) % 4]);
    const { length } = wall;
    const end = length < 5;
    const panes = end ? 4 : 52;
    const y: Span = [6.98, 7.5];

    b.use(BOARDS);
    wall.block([0, length], [foot, y[0]], 0.03, 0, "upright");
    b.use(DARK, 0x303030);
    wall.face(
      [
        [0, y[0], 0.02],
        [length, y[0], 0.02],
        [length, eaves, 0.02],
        [0, eaves, 0.02],
      ],
      [0, 0, 1]
    );

    if (end)
      wall.glaze(
        glass,
        { u: [0.1, length - 0.1], y },
        { v: 0.06, across: 4, lit: 1, glow: 0x50 }
      );

    b.use(WHITE);
    wall.block([0, length], [y[0] - 0.06, y[0]], 0.1);
    wall.row([0, length], [y[0], eaves], 0.07, length / panes, 0.09);

    if (!end) return;

    // The gable over the end windows, and white boards up its edges.
    b.use(BOARDS);
    wall.face(
      [
        [0, y[1], 0.05],
        [length, y[1], 0.05],
        [length, eaves, 0.05],
        [length / 2, ridge, 0.05],
        [0, eaves, 0.05],
      ],
      [0, 0, 1]
    );
    b.use(WHITE);
    wall.band(
      [
        [-0.3, eaves - 0.24],
        [length / 2, ridge - 0.12],
        [length + 0.3, eaves - 0.24],
      ],
      0.18,
      0.32,
      0.05
    );
  });

  // Its roof laps over all four sides.
  const long = new Elevation(b, corners[0], corners[1]);
  const wide = 3.62;

  for (const side of [0, 1]) {
    const eave = side ? -wide - 0.32 : 0.32;

    b.use(ROOF);
    b.slab(
      [
        long.at([-0.3, eaves - 0.12, eave]),
        long.at([long.length + 0.3, eaves - 0.12, eave]),
        long.at([long.length + 0.3, ridge, -wide / 2]),
        long.at([-0.3, ridge, -wide / 2]),
      ],
      [0, 0.09, 0]
    );
  }

  b.use(WHITE);
  b.cylinder(
    long.at([-0.3, ridge + 0.08, -wide / 2]),
    long.at([long.length + 0.3, ridge + 0.08, -wide / 2]),
    0.09
  );
}

export const shed5: Civic = {
  id: "shed5",
  name: "Shed 5",
  osm: 38138809,
  site: [1748979.2, 5428151.1, 2.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    southEnd(b);
    westSide(b);
    eastSide(b, glass);
    northEnd(b);
    fascia(b);
    lantern(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

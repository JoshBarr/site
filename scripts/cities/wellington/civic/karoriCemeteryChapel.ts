import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import {
  buttress,
  coat,
  cross,
  edging,
  leaded,
  type Painted,
  round,
  wallAt,
} from "./stMarysKarori";
import type { Civic } from "./types";

// The main chapel at Karori Cemetery: white walls under a tiled roof, with
// tall windows that narrow to a round head, a round window over the porch and
// a cross on the blank end behind.
//
// No photo of it from the ground turned up. All of this is off the council's
// aerial photos of 2022, which show every side, and one from above of 2025.
// So the glazing bars are only where they could be made out, and how far
// things stand out is guessed.

const WHITE = 0xc8c8c8;
const SHADE = 0xb8b8b8;
const BAR = 0x868686;
const RED = 0x5c5c5c;

/** A tall window, 1.6 m wide with a narrower round head on its shoulders. */
function shouldered(side: Elevation, u: number, up: (down: number) => number) {
  const { b } = side;
  const [sill, shoulder, top] = [up(7), up(4.15), up(3.1)];
  const [broad, narrow] = [0.8, 0.54];
  const glass = { wide: 0, bar: BAR, across: 3, rise: 0.57, night: 0x8a8a8a };

  leaded(
    side,
    { u: [u - broad, u + broad], y: [sill, shoulder] },
    { ...glass, thick: 0.05 }
  );

  const arch = round(u, narrow * 2, [shoulder, top]);
  leaded(side, arch, { ...glass, thick: 0.04, rise: 0.5 });

  b.use(WHITE);
  const [near, out] = [0.09, 0.1];
  side.block(
    [u - broad - near, u - broad],
    [sill, shoulder],
    out,
    0,
    "upright"
  );
  side.block(
    [u + broad, u + broad + near],
    [sill, shoulder],
    out,
    0,
    "upright"
  );
  side.block([u - broad - near, u - narrow], [shoulder, shoulder + near], out);
  side.block([u + narrow, u + broad + near], [shoulder, shoulder + near], out);
  side.surround(arch, near, out);
  side.block([u - broad - 0.2, u + broad + 0.2], [sill - 0.16, sill], 0.17);
}

function northSide(b: ModelBuilder) {
  const up = (down: number) => 11.64 - down;
  const nave = wallAt(b, [7.44, -7.86], [-7.75, -2.25], 9.71);

  for (const u of [12.5, 16.3, 20.15, 23.95]) shouldered(nave, u, up);

  // Small lattices between the buttresses.
  for (const u of [12.45, 16.3, 20.15])
    leaded(
      nave,
      { u: [u - 0.42, u + 0.42], y: [up(9.05), up(7.4)], rise: 0.14 },
      { across: 4, rise: 0.21, bar: BAR, wide: 0.07 }
    );

  for (const u of [14.4, 18.25, 22]) {
    b.use(WHITE);
    buttress(nave, u, 0.6, [-0.5, up(7.75)], 0.55, { slope: 0.55 });
  }

  // A memorial panel, and the hood of the door out to the court.
  b.use(SHADE);
  nave.block([14.95, 17.75], [up(10.75), up(9.3)], 0.12);
  b.use(0x5a5a5a);

  for (const [l, r, y] of [
    [15.1, 15.35, 9.85],
    [15.6, 17.4, 9.85],
    [15.1, 15.35, 10.2],
    [15.6, 17.2, 10.2],
    [15.1, 17.4, 10.5],
  ])
    nave.block([l, r], [up(y + 0.06), up(y - 0.06)], 0.13, 0.12);

  const porch = wallAt(b, [-5.25, -5.51], [-8, -4.48], 22.43);
  b.use(WHITE);

  porch.shape(
    [
      [22.35, up(8.75)],
      [25.4, up(8.75)],
      [25.4, up(8.4)],
      [23.9, up(7.55)],
      [22.35, up(8.4)],
    ],
    0.12,
    -0.6
  );

  b.use(0x3c3c3c, 0x2c2c2c);
  porch.block([23, 24.6], [up(11), up(8.85)], 0.03);
  b.use(WHITE);
  porch.block([22.6, 23], [up(11), up(8.75)], 0.1);
  porch.block([24.6, 25.1], [up(11), up(8.75)], 0.1);

  const end = wallAt(b, [-7.12, -0.4], [-11.85, 1.3], 25.94);
  leaded(end, round(28.4, 0.66, [up(7), up(3)]), { bar: BAR, rise: 0.57 });
}

function southSide(b: ModelBuilder) {
  const up = (down: number) => 11.64 - down;
  const nave = wallAt(b, [-4.8, 6.39], [10.6, 0.7], 3.73);

  for (const u of [5.85, 9.65, 13.45, 17.25]) shouldered(nave, u, up);

  for (const u of [7.75, 11.55, 15.35]) {
    b.use(WHITE);
    buttress(nave, u, 0.6, [-1.5, up(7.75)], 0.55, { slope: 0.55 });
  }

  const end = wallAt(b, [-10.12, 5.93], [-5.4, 4.16], -1.1);
  leaded(end, round(1.4, 0.66, [up(6.9), up(3)]), { bar: BAR, rise: 0.57 });
}

function eastEnd(b: ModelBuilder) {
  const up = (down: number) => 11.72 - down;
  const gable = wallAt(b, [11.79, -0.61], [9.08, -8.06], 4.04);
  const [u, y, radius] = [8, up(4.1), 1.03];

  // The round window, in quarters.
  b.use(0x3c3c3c, 0x8c8c8c);
  gable.disc(u, y, radius, 0.04, { sides: 24 });
  b.use(WHITE);

  const ring = Array.from({ length: 25 }, (_, i): Span => {
    const angle = Math.PI - (i / 24) * Math.PI * 2;

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

  gable.band(ring, 0.12, 0.13);
  b.use(RED);
  gable.block([u - 0.06, u + 0.06], [y - 1.2, y + 1.12], 0.14, 0.05);
  gable.block([u - 1.18, u + 1.18], [y - 0.06, y + 0.06], 0.14, 0.05);

  // The narrow fin under the point of the gable.
  b.use(WHITE);
  gable.block([u - 0.13, u + 0.13], [up(1.95), up(0.25)], 0.3);

  // The porch's posts, and the edge of its flat roofs.
  const porch = wallAt(b, [18.99, -4.73], [17.16, -9.59], 5.43);

  for (const [l, r] of [
    [6.98, 7.32],
    [8.84, 9.14],
  ])
    porch.block([l, r], [up(11.3), up(8.7)], 0.08);
}

/** The cross on the blank west end. */
function westEnd(b: ModelBuilder) {
  const up = (down: number) => 12.68 - down;
  const [x, z] = [-11.07, 3.62];
  b.use(0x464646);

  cross(b, [x - 0.1, up(5.4), z], [0.352, 0.936], 3.2, {
    span: 1.12,
    thick: 0.15,
    arms: 0.74,
  });
}

/** The copings of the two gables and the walls' tops, seen from outside. */
const COPINGS: readonly (readonly Vec[])[] = [
  [
    [-11.85, 11.72, 1.3],
    [-11.03, 12.73, 3.62],
    [-10.12, 11.72, 5.93],
    [-5.4, 11.66, 4.16],
  ],
  [
    [-7.12, 11.66, -0.4],
    [-11.85, 11.72, 1.3],
  ],
  [
    [11.8, 10.84, -0.61],
    [10.12, 12.77, -4.3],
    [9.09, 10.83, -8.07],
  ],
  [
    [9.09, 10.83, -8.07],
    [6.96, 10.83, -7.33],
  ],
  [
    [9.7, 10.83, 0.06],
    [11.8, 10.84, -0.61],
  ],
  [
    [11.2, 4.09, 4.04],
    [16.82, 4.09, 1.84],
    [15.02, 4.09, -3.2],
    [18.99, 4.09, -4.73],
    [17.16, 4.09, -9.59],
    [13.07, 4.09, -8.23],
    [11.23, 4.09, -13.2],
    [5.6, 4.09, -11.05],
  ],
];

/** The block's walls: it has them as dark as brick, and they're white. */
const WALLS: readonly Painted[] = [
  // East: the low wings either side of the porch, and the gable over it.
  {
    start: [16.82, 1.84],
    end: [15.02, -3.2],
    from: 0.01,
    y: [-2, 4.05],
    holes: [{ u: [0.95, 4.15], y: [1.87, 2.97] }],
  },
  {
    start: [18.99, -4.73],
    end: [17.16, -9.59],
    from: 5.43,
    y: [-2, 4.05],
    holes: [{ u: [5.9, 10.1], y: [0.52, 2.97] }],
  },
  {
    start: [13.07, -8.23],
    end: [11.23, -13.2],
    from: 10.76,
    y: [-2, 4.05],
    holes: [{ u: [12, 15.2], y: [1.87, 2.87] }],
  },
  {
    start: [11.79, -0.61],
    end: [9.08, -8.06],
    from: 4.04,
    y: [3.72, 10.84],
    over: [[8, 12.72]],
  },
  // The gable's north end stands out a little from the rest.
  {
    start: [9.477, -7.07],
    end: [9.113, -8.072],
    from: 10.9,
    y: [3.72, 10.84],
    over: [[10.91, 11.33]],
  },
  // North.
  {
    start: [17.16, -9.59],
    end: [13.07, -8.23],
    from: 0,
    y: [-2, 4.05],
    holes: [{ u: [0.65, 3.65], y: [0.44, 3.04] }],
  },
  {
    start: [11.09, -13.15],
    end: [5.6, -11.05],
    from: 4.47,
    y: [-1, 4.05],
    holes: [{ u: [5.25, 9.5], y: [1.99, 3.09] }],
  },
  {
    start: [9.09, -8.07],
    end: [6.96, -7.33],
    from: 8.09,
    y: [3.72, 10.78],
  },
  { start: [7.44, -7.86], end: [-7.75, -2.25], from: 9.71, y: [-1, 9.7] },
  {
    start: [-7.12, -0.4],
    end: [-11.85, 1.3],
    from: 25.94,
    y: [-3, 11.63],
    holes: [{ u: [28.95, 30.2], y: [-0.01, 0.59] }],
  },
  // South.
  { start: [-10.12, 5.93], end: [-5.4, 4.16], from: -1.1, y: [-3, 11.63] },
  { start: [-7.71, 9.23], end: [-4.66, 8.08], from: 0, y: [-3, 3.98] },
  { start: [-4.8, 6.39], end: [10.6, 0.7], from: 3.73, y: [-3, 9.54] },
  { start: [9.7, 0.07], end: [11.8, -0.61], from: 19.52, y: [3.72, 10.78] },
  { start: [11.2, 4.04], end: [16.82, 1.84], from: 19.53, y: [-2, 4.06] },
  {
    start: [15.02, -3.2],
    end: [18.99, -4.73],
    from: 25.64,
    y: [-2, 4.05],
    holes: [{ u: [26.1, 29.35], y: [-0.06, 3.19] }],
  },
  // West.
  {
    start: [5.6, -11.05],
    end: [6.86, -7.64],
    from: 0,
    y: [-1, 4.05],
    holes: [{ u: [1.65, 3.1], y: [1.58, 3.03] }],
  },
  { start: [-7.75, -2.25], end: [-7.12, -0.4], from: 3.58, y: [-1, 9.7] },
  {
    start: [-11.85, 1.3],
    end: [-11.03, 3.62],
    from: 5.48,
    y: [-3, 11.7],
    over: [[7.93, 12.68]],
  },
  {
    start: [-11.03, 3.62],
    end: [-10.12, 5.93],
    from: 7.93,
    y: [-3, 11.7],
    over: [[7.95, 12.68]],
  },
  { start: [-5.63, 4.24], end: [-4.8, 6.39], from: 10.41, y: [-3, 9.7] },
  { start: [-9.1, 5.55], end: [-7.71, 9.23], from: 10.42, y: [-3, 3.98] },
];

function chapel(b: ModelBuilder) {
  coat(b, WHITE, WALLS);
  northSide(b);
  southSide(b);
  eastEnd(b);
  westEnd(b);

  b.use(WHITE);

  for (const line of COPINGS)
    for (let i = 1; i < line.length; i++)
      edging(b, line[i - 1], line[i], 0.2, 0.09);
}

export const karoriCemeteryChapel: Civic = {
  id: "karoriCemeteryChapel",
  name: "Karori Cemetery Main Chapel",
  osm: 971065489,
  site: [1746667.6, 5428906, 150.9],
  create: () => {
    const b = new ModelBuilder();
    chapel(b);

    return { solid: b.build() };
  },
};

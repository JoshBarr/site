import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The hotel on Cable Street that was put on rails in 1993 and pushed over the
// road out of Te Papa's way. It was the Museum Hotel until 2015 or so and is
// QT now: near black, with long balconies cut into a front that bends twice,
// a pale timber board along its top, a painted end, and a copper hippopotamus
// on the canopy.
//
// The council's 2022 model has the walls and the canopies. The balconies, the
// painting and the big round signs were measured off the council's aerial
// photos (2022). The restaurant's painted wall under the canopy, the hippo,
// the lions and the shop beside the way through are off Turnagra's photo on
// Wikimedia Commons (2023), and the hippo's side off Ballofstring's (2014).
//
// Guessed: how deep the balconies are, the painted wall's leaves, which are
// simpler than the real ones, the hippo's back, how the creeper on the end
// wall grows, and that the signs are lit after dark. The windows and the
// balconies' glass are read by the city's own bake.

const WALL = 0x464646;
const EDGE = 0x3c3c3c;
const DARK = 0x3a3a3a;
const TIMBER = 0x8e8e8e;
const FIN = 0x868686;
const RAIL = 0x606060;
const SIGN = 0xb8b8b8;
const COPPER = 0x747474;
const STONE = 0x969696;

const DOWN = -1.6;

/** How far the front stands out from the balconies' back walls. */
const OUT = 0.62;

/** The top of the wall, and of the timber board over it. */
const HEAD = 17.15;
const TOP = 17.92;

const around = (u: number, half: number): Span => [u - half, u + half];

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The floors, from the top: each opening's foot and head. */
const FIRST: Span = [15.4, HEAD];
const GLAZED: Span = [12.1, 13.75];
const THIRD: Span = [8.55, 10.25];
const FOURTH: Span = [5.3, 6.95];

/** A balcony, `fins` where a wall comes out between two rooms' halves. */
interface Balcony {
  u: Span;
  y: Span;
  fins: number[];
}

/** One face of the front, with its holes, balconies and long windows. */
function front(
  wall: Elevation,
  glass: PaneBuilder,
  {
    span,
    height,
    balconies,
    windows = [],
    holes = [],
  }: {
    span: Span;
    height: Span;
    balconies: Balcony[];
    windows?: { u: Span; y: Span; panes: number }[];
    holes?: Opening[];
  }
) {
  const { b } = wall;
  const [l, r] = span;
  const [low, high] = height;

  b.use(WALL);
  wall.skin(span, height, OUT, [...balconies, ...windows, ...holes], 0);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, low, 0],
        [u, low, OUT],
        [u, high, OUT],
        [u, high, 0],
      ],
      [side, 0, 0]
    );

  wall.face(
    [
      [l, high, -0.1],
      [r, high, -0.1],
      [r, high, OUT],
      [l, high, OUT],
    ],
    [0, 1, 0]
  );

  for (const { u, y, fins } of balconies) {
    b.use(RAIL);
    wall.block(u, [y[0], y[0] + 0.34], OUT - 0.1, OUT - 0.16);
    b.use(FIN);
    wall.block(u, [y[0] + 0.34, y[0] + 0.39], OUT - 0.08, OUT - 0.18);

    for (const at of fins)
      wall.block(around(at, 0.06), y, OUT - 0.18, 0, "upright");
  }

  for (const { u, y, panes } of windows) longWindow(wall, glass, u, y, panes);
}

/** A run of panes almost flush with the wall, lit two at a time. */
function longWindow(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  y: Span,
  panes: number
) {
  const { b } = wall;
  const wide = (r - l) / panes;
  const v = OUT - 0.14;

  for (let i = 0; i < panes; i += 2)
    wall.glaze(
      glass,
      { u: [l + wide * i, l + wide * Math.min(i + 2, panes)], y },
      { v, across: 2, lit: 0.45, glow: 0xd0 }
    );

  b.use(DARK);

  for (let i = 0; i <= panes; i++)
    wall.block(around(l + wide * i, 0.035), y, v + 0.06, v - 0.04, "upright");

  wall.block([l, r], [y[0], y[0] + 0.07], v + 0.08, v - 0.04);
}

/** The timber board along the top. */
function board(wall: Elevation, [l, r]: Span) {
  const { b } = wall;

  b.use(TIMBER);
  wall.block([l, r], [HEAD, TOP], OUT + 0.08, -0.1);
  b.use(FIN);

  for (const y of [HEAD + 0.25, HEAD + 0.5])
    patch(wall, [l, r], [y, y + 0.02], OUT + 0.085);
}

/** The hotel's sign: a ring with a tail for a Q, and a thin T beside it. */
function sign(
  wall: Elevation,
  [u, y, v]: readonly [number, number, number],
  radius: number,
  tone = SIGN
) {
  const { b } = wall;
  const thick = radius * 0.24;

  b.use(tone, 0x707070);
  wall.band(
    Array.from({ length: 21 }, (_, i): Span => {
      const angle = (i * Math.PI) / 10;

      return [
        u - Math.cos(angle) * (radius - thick),
        y + Math.sin(angle) * (radius - thick),
      ];
    }),
    thick,
    v + 0.1,
    v
  );
  wall.shape(
    [
      [u + radius * 0.02, y - radius * 0.86],
      [u + radius * 0.3, y - radius * 1.12],
      [u + radius * 0.55, y - radius * 1.12],
      [u + radius * 0.3, y - radius * 0.86],
    ],
    v + 0.1,
    v
  );
  wall.block(
    [u + radius * 0.82, u + radius * 1.48],
    [y + radius * 0.8, y + radius],
    v + 0.12,
    v
  );
  wall.block(
    around(u + radius * 1.2, radius * 0.09),
    [y - radius * 0.86, y + radius * 0.8],
    v + 0.12,
    v
  );
}

/** The painted end of the front: a woman on her back among records. */
function painting(wall: Elevation) {
  const { b } = wall;
  const v = OUT + 0.05;

  const windows: Opening[] = [
    { u: [19.67, 21.62], y: [15.77, 17.22] },
    { u: [24.72, 26.72], y: [11.92, 13.32] },
    { u: [19.67, 21.62], y: [9.9, 10.12] },
    { u: [24.72, 26.72], y: [9.9, 10.12] },
  ];

  b.use(0xa0a0a0);
  wall.skin([18.54, 28.05], [9.9, 17.85], v, windows, OUT);
  wall.block([18.54, 28.05], [17.85, 17.92], v, -0.1);

  // Each shape's as it's seen in the photo: along, and down from the roof.
  const shape = (tone: number, points: Span[], over = 0.012) => {
    b.use(tone);
    wall.face(
      points.map(([u, down]) => [u - 25.48, 20.12 - down, v + over] as const),
      [0, 0, 1]
    );
  };

  shape(0x8a8a8a, [
    [44.9, 6.4],
    [46.4, 5.35],
    [49.3, 4.5],
    [49.5, 5.0],
    [47.4, 5.8],
  ]);
  shape(0x8a8a8a, [
    [47.8, 4.4],
    [48.9, 2.7],
    [51.4, 2.4],
    [51.1, 4.3],
    [50, 4.55],
  ]);
  shape(0x6c6c6c, [
    [51.2, 2.9],
    [51.6, 3.4],
    [51.6, 4.6],
    [51.2, 4.9],
    [50.9, 4.2],
  ]);
  shape(0x747474, [
    [51.9, 5.0],
    [52.3, 4.9],
    [52.8, 5.7],
    [52, 5.6],
  ]);

  // Her legs, crossed and paler than what's behind them.
  shape(0xb4b4b4, [
    [46.8, 6.3],
    [50.1, 5.05],
    [50.3, 5.5],
    [47, 6.6],
  ]);
  shape(0xb4b4b4, [
    [47.9, 8.4],
    [48.2, 7.9],
    [50, 5.7],
    [50.15, 6.3],
    [48.6, 8.3],
  ]);

  // A crate of records, and a radio.
  shape(0x565656, [
    [44.45, 7.15],
    [47.7, 6.75],
    [47.75, 8.05],
    [44.75, 8.65],
  ]);

  for (const down of [7.2, 7.55, 7.9, 8.22])
    shape(
      0xb0b0b0,
      [
        [44.65, down + 0.08],
        [47, down - 0.18],
        [47, down - 0.02],
        [44.7, down + 0.25],
      ],
      0.02
    );

  shape(0x585858, [
    [48.4, 8.75],
    [50.05, 8.7],
    [49.95, 9.9],
    [48.35, 9.85],
  ]);
}

/** A canopy's deep edge, along the corners of its plan. */
function edge(b: ModelBuilder, corners: Place[], [low, high]: Span) {
  for (let i = 1; i < corners.length; i++) {
    const wall = new Elevation(b, corners[i - 1], corners[i]);

    wall.block([-0.05, wall.length + 0.05], [low, high], 0.05, -0.12);
  }
}

const CANOPY: Place[] = [
  [27.5, -7.2],
  [12.3, -14],
  [9.4, -7.4],
  [6.7, -8.6],
  [5.8, -6.8],
];

const PORCH: Place[] = [
  [-12.1, -9],
  [-10.9, -11.7],
  [-13.2, -12.7],
  [-15.9, -12.6],
  [-15.5, -9.4],
];

/** The restaurant under the canopy: doors between lions, and a painted wall. */
function restaurant(b: ModelBuilder, glass: PaneBuilder) {
  const street = new Elevation(b, CANOPY[0], CANOPY[1]);
  const v = -0.8;
  const corner = 15.9;
  const head = 3.6;

  const wall = new Elevation(b, street.place(0.3, v), street.place(corner, v));

  const side = new Elevation(
    b,
    street.place(corner, v),
    street.place(corner, -7)
  );

  const doors: Opening = { u: [2.5, 5.7], y: [DOWN, 2.95] };

  // Tall slots of windows, in the front and round the corner.
  const slots = [10.3, 11.85, 13.25, 14.5].map((u): Opening => ({
    u: around(u, 0.23),
    y: [0.75, 2.75],
  }));

  const round = [1.5, 3.4].map((u): Opening => ({
    u: around(u, 0.23),
    y: [0.75, 2.75],
  }));

  b.use(0x4e4e4e);
  wall.skin([0, wall.length], [DOWN, head], 0, [doors, ...slots], -0.25);
  side.skin([0, side.length], [DOWN, head], 0, round, -0.25);

  for (const [face, holes] of [
    [wall, slots],
    [side, round],
  ] as const)
    for (const hole of holes)
      face.glaze(glass, hole, { v: -0.12, across: 1, lit: 1, glow: 0xb0 });

  wall.glaze(glass, doors, { v: -0.12, across: 3, lit: 1, glow: 0x90 });
  b.use(DARK);

  for (const u of [2.5, 3.57, 4.63, 5.7])
    wall.block(around(u, 0.05), [DOWN, 2.95], -0.04, -0.2, "upright");

  wall.block([2.4, 5.8], [2.9, 3], 0.02, -0.2);
  b.use(SIGN);
  wall.disc(3.1, 3.2, 0.2, 0.05, { sides: 10, back: 0 });

  leaves(wall, [6.6, wall.length - 0.1], 19);
  leaves(side, [0.1, side.length - 0.4], 11);

  for (const u of [1.7, 6.3]) lion(wall, u);
}

/** Long leaves painted up a wall, between its windows. */
function leaves(wall: Elevation, [l, r]: Span, count: number) {
  for (let i = 0; i < count; i++) {
    const u = l + 0.3 + ((r - l - 0.8) * i) / (count - 1);
    const lean = ((i * 7) % 5) * 0.16 - 0.32;
    const tall = 1.5 + ((i * 3) % 4) * 0.42;
    const foot = 0.1 + ((i * 5) % 3) * 0.2;

    wall.b.use([0x707070, 0x626262, 0x7e7e7e][i % 3]);
    wall.face(
      [
        [u, foot, 0.012],
        [u + 0.3 + lean * 0.4, foot + tall * 0.4, 0.012],
        [u + lean, foot + tall, 0.012],
        [u - 0.22 + lean * 0.4, foot + tall * 0.6, 0.012],
      ],
      [0, 0, 1]
    );
  }
}

/** A lion sitting on a black plinth, looking at the street. */
function lion(wall: Elevation, u: number) {
  const { b } = wall;

  b.use(EDGE);
  wall.block(around(u, 0.5), [DOWN, 0.62], 1.15, 0.3);
  b.use(STONE);

  const ring = (out: number, y: number, half: number, deep: number): Vec[] =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = (i * Math.PI) / 3;

      return wall.at([
        u + Math.cos(angle) * half,
        y,
        out + Math.sin(angle) * deep,
      ]);
    });

  b.loft([
    ring(0.7, 0.62, 0.24, 0.34),
    ring(0.7, 0.85, 0.23, 0.3),
    ring(0.8, 1.12, 0.2, 0.2),
    ring(0.82, 1.26, 0.23, 0.22),
    ring(0.82, 1.42, 0.22, 0.2),
    ring(0.8, 1.54, 0.1, 0.1),
  ]);
  wall.block(around(u, 0.08), [1.2, 1.36], 1.12, 0.95);

  for (const side of [-0.13, 0.13])
    wall.block(around(u + side, 0.05), [0.62, 1.05], 1.03, 0.9);
}

/** The hippo at the canopy's corner, its mouth open to the sky. */
function hippo(b: ModelBuilder) {
  const street = new Elevation(b, CANOPY[0], CANOPY[1]);
  const u = 15.5;
  const foot = 4.1;

  /** A ring round the body: how far along it, up, and half across and deep. */
  const ring = (v: number, y: number, half: number, deep: number): Vec[] =>
    Array.from({ length: 10 }, (_, i) => {
      const angle = (i * Math.PI) / 5;

      return street.at([
        u + Math.cos(angle) * half,
        foot + y + Math.sin(angle) * deep,
        v,
      ]);
    });

  b.use(COPPER);
  b.loft([
    ring(-2.75, 1, 0.12, 0.14),
    ring(-2.62, 0.98, 0.42, 0.42),
    ring(-2.2, 0.94, 0.62, 0.56),
    ring(-1.6, 0.95, 0.66, 0.6),
    ring(-1.1, 1.08, 0.58, 0.58),
    ring(-0.8, 1.32, 0.44, 0.46),
    ring(-0.62, 1.48, 0.34, 0.32),
  ]);

  // The lower jaw goes out level, and the upper one stands straight up.
  b.loft([
    ring(-0.74, 1.3, 0.3, 0.2),
    ring(-0.45, 1.34, 0.33, 0.16),
    ring(-0.15, 1.46, 0.42, 0.17),
    ring(0.02, 1.54, 0.38, 0.14),
    ring(0.1, 1.58, 0.2, 0.06),
  ]);

  const upright = (y: number, v: number, half: number, deep: number): Vec[] =>
    Array.from({ length: 10 }, (_, i) => {
      const angle = (i * Math.PI) / 5;

      return street.at([
        u + Math.cos(angle) * half,
        foot + y,
        v + Math.sin(angle) * deep,
      ]);
    });

  b.loft([
    upright(1.42, -0.72, 0.3, 0.24),
    upright(1.8, -0.72, 0.31, 0.2),
    upright(2.12, -0.62, 0.4, 0.19),
    upright(2.32, -0.55, 0.42, 0.18),
    upright(2.44, -0.54, 0.3, 0.12),
  ]);

  // The dark of its mouth.
  b.use(EDGE);
  street.face(
    [
      [u - 0.2, foot + 1.5, -0.47],
      [u + 0.2, foot + 1.5, -0.47],
      [u + 0.24, foot + 2.1, -0.41],
      [u - 0.24, foot + 2.1, -0.41],
    ],
    [0, 0, 1]
  );
  b.use(COPPER);

  for (const side of [-1, 1]) {
    for (const v of [-0.98, -2.25])
      b.cylinder(
        street.at([u + side * 0.38, foot, v]),
        street.at([u + side * 0.36, foot + 0.85, v]),
        0.2
      );

    // An ear, and the tusks at the corners of its mouth.
    b.cylinder(
      street.at([u + side * 0.3, foot + 1.85, -0.92]),
      street.at([u + side * 0.38, foot + 2.02, -0.98]),
      0.07
    );
  }

  b.use(SIGN);

  for (const side of [-1, 1]) {
    street.block(
      around(u + side * 0.24, 0.05),
      [foot + 1.6, foot + 1.84],
      -0.05,
      -0.15
    );
    street.block(
      around(u + side * 0.25, 0.045),
      [foot + 2, foot + 2.2],
      -0.3,
      -0.42
    );
  }
}

/** A shop beside the way through, and a wall of timber battens at its side. */
function shop(b: ModelBuilder, glass: PaneBuilder) {
  const window = new Elevation(b, CANOPY[2], CANOPY[3]);
  const battens = new Elevation(b, CANOPY[3], CANOPY[4]);
  const hole: Opening = { u: [0.1, window.length - 0.1], y: [0.35, 3.45] };

  b.use(DARK);
  patch(window, [0, window.length], [DOWN, 0.35], 0);
  window.glaze(glass, hole, { v: 0, across: 2, lit: 1, glow: 0xc0 });

  for (const u of [0.05, window.length / 2, window.length - 0.05])
    window.block(around(u, 0.06), [DOWN, 3.6], 0.06, -0.06, "upright");

  b.use(RAIL);
  patch(battens, [0, battens.length], [DOWN, 3.6], -0.05);
  b.use(TIMBER);
  battens.row([0, battens.length], [DOWN, 3.6], 0.08, 0.2, 0.1, -0.05);
}

/** The same each time, and out of step for each `n`: 0 to 1. */
const stray = (n: number) => {
  const wave = Math.sin(n * 127.1) * 43758.5;

  return wave - Math.floor(wave);
};

/** Creeper over the upper half of the end wall, highest under the sign. */
function creeper(wall: Elevation) {
  const { b } = wall;
  const wide = 0.42;
  let n = 0;

  for (let i = 0; i < 25; i++) {
    const u = 0.15 + i * wide;
    const foot = 9.5 - stray(i) * 0.8;
    const top = 15.4 - u * 0.3 - stray(i + 40) * 1.1;

    b.use(0x4e4e4e);
    patch(wall, [u, u + wide], [foot, top], 0.05);

    // Leaves lie every way over it, and past its edges.
    for (let y = foot - 0.1; y < top + 0.3; y += 0.42) {
      const at = [u + stray(n + 0.3) * wide, y + stray(n + 0.6) * 0.4] as const;
      const turn = stray(n) * Math.PI * 2;
      const size = 0.16 + stray(n + 0.9) * 0.16;

      n++;
      b.use(n % 3 ? 0x545454 : 0x5a5a5a);
      wall.face(
        [0, 1.7, 3.1, 4.9].map((step) => [
          at[0] + Math.cos(turn + step) * size,
          at[1] + Math.sin(turn + step) * size,
          0.1,
        ]),
        [0, 0, 1]
      );
    }
  }
}

export const museumHotel: Civic = {
  id: "museumHotel",
  name: "Museum Hotel",
  osm: 250854853,
  site: [1749266.7, 5427317.8, 2.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // The front's three faces, from the east: it bends out, then in.
    const wing = new Elevation(b, [26.5, -4.9], [19.4, -8]);
    const middle = new Elevation(b, [19.5, -8.2], [0.9, -6.2]);
    const west = new Elevation(b, [0.9, -6.2], [-26.8, -10.5]);

    front(wing, glass, {
      span: [0, 7.9],
      height: [3.6, 15.72],
      balconies: [
        [11.75, 13.65],
        [8.4, 10.05],
        [5.2, 6.8],
      ].map(([low, high]): Balcony => ({
        u: [0.6, 7.35],
        y: [low, high],
        fins: [4.1],
      })),
    });

    front(middle, glass, {
      span: [-0.16, 18.63],
      height: [3.6, HEAD],
      balconies: [
        { u: [1.28, 9.59], y: FIRST, fins: [5.95] },
        { u: [10.57, 18.3], y: FIRST, fins: [15.6] },
        { u: [1.28, 9.59], y: THIRD, fins: [6.75] },
        { u: [10.57, 18.3], y: THIRD, fins: [11.7, 16.6] },
        { u: [1.28, 9.59], y: FOURTH, fins: [6.75] },
        { u: [10.57, 18.3], y: FOURTH, fins: [11.7, 16.6] },
      ],
      windows: [
        { u: [1.28, 9.59], y: GLAZED, panes: 8 },
        { u: [10.57, 18.3], y: GLAZED, panes: 8 },
      ],
    });

    // The pier between the shop and the way through goes to the ground.
    front(west, glass, {
      span: [0.08, 28.05],
      height: [DOWN, HEAD],
      balconies: [
        { u: [1.82, 9.62], y: FIRST, fins: [6.1] },
        { u: [1.82, 9.62], y: THIRD, fins: [6.4] },
        { u: [10.62, 18.52], y: THIRD, fins: [] },
        { u: [1.82, 9.62], y: FOURTH, fins: [6.4] },
        { u: [10.62, 18.52], y: FOURTH, fins: [] },
      ],
      windows: [
        { u: [1.82, 9.62], y: GLAZED, panes: 8 },
        { u: [10.62, 18.52], y: GLAZED, panes: 8 },
        { u: [10.62, 14.3], y: FIRST, panes: 4 },
        { u: [14.65, 18.52], y: FIRST, panes: 4 },
        { u: [10.75, 18.4], y: [0.3, 3.5], panes: 6 },
      ],
      holes: [
        { u: [1.82, 9.5], y: [1.7, 3.6] },
        { u: [19.67, 21.62], y: [15.77, HEAD] },
        { u: [24.72, 26.72], y: [11.85, 13.35] },
        { u: [19.67, 21.62], y: [8.45, 10.15] },
        { u: [24.72, 26.72], y: [8.45, 10.15] },
        { u: [19.67, 21.62], y: [5.05, 6.8] },
        { u: [24.72, 26.72], y: [5.05, 6.8] },
        { u: [19.75, 23.45], y: [2.65, 3.65] },
      ],
    });

    board(middle, [-0.2, 18.63]);
    board(west, [0.06, 18.54]);
    painting(west);

    sign(middle, [1.85, 14.4, OUT], 0.55);
    sign(middle, [16.8, 4.42, OUT], 0.4);

    const south = new Elevation(b, [14.8, 22.19], [26.75, -4.5]);
    const end = new Elevation(b, [-26.85, -10.3], [-31.98, 1.3]);

    sign(south, [22.5, 15.12, 0.05], 1.28, 0xd0d0d0);
    sign(end, [2.2, 16.05, 0.05], 1.05, 0x8c8c8c);
    creeper(end);

    // The set-back top of the east wing, under a deep roof edge.
    const attic = new Elevation(b, [26.2, -3.2], [18.8, -6.45]);

    longWindow(attic, glass, [0.3, attic.length - 0.1], [15.75, 17.15], 6);
    b.use(RAIL);
    attic.block([0, attic.length], [17.15, 17.5], 1.3, 0);

    b.use(EDGE);
    edge(b, CANOPY, [3.45, 4.32]);
    edge(b, PORCH, [3.75, 4.5]);

    for (const [x, z] of [
      [-11.5, -11.4],
      [-15.4, -12.1],
    ])
      b.box([x - 0.3, DOWN, z - 0.3], [x + 0.3, 3.8, z + 0.3]);

    // Two heat pumps on the canopy.
    b.use(STONE);

    for (const u of [1.3, 2.5])
      wing.block(around(u, 0.5), [4.12, 4.92], OUT + 0.6, OUT + 0.2);

    restaurant(b, glass);
    hippo(b);
    shop(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

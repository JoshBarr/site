import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { prop } from "./shopParts";
import { lamps, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 305 to 307 Cuba Street, on the corner of Webb Street: two floors of flats in
// upright strips of terracotta, orange, cream and brown, over shops in dark
// brick. A ribbed band of metal goes round the top, and a deep grey canopy on
// steel posts goes round the corner over the footpath.
//
// The council's block is behind it, without the wall under the canopy. The
// panels are off the council's aerial photos of two sides (2022) and a letting
// agent's photo from over the road (2022), and the shops off one from the
// window of 288 (2025).
//
// Guessed: which lengths of the shops are glass, but for the brick in the
// middle, and all of Webb Street's under the canopy.

const RUST = 0x707070;
const CREAM = 0xacacac;
const BROWN = 0x4e4e4e;
const METAL = 0x7a7a7a;
const FRAME = 0x444444;
const BRICK = 0x484848;

const CUBA: Place[] = [
  [-1.33, -9.74],
  [-7.9, 5],
];

const WEBB: Place[] = [
  [-7.9, 5],
  [4.3, 10.4],
];

const UNDER = 3.38;
const RAIL: Span = [9.42, 9.56];
const BAND = 10.72;
const UPPER: Span = [6.85, 9.3];
const LOWER: Span = [3.86, 6.25];
const CANOPY: Span = [2.92, 3.5];

/** Uprights from left to right, each from where the last ends to here. */
type Strips = readonly (readonly [to: number, tone: number])[];

interface Side {
  strips: Strips;
  /** The row of panels over the rail, which breaks in other places. */
  over: Strips;
  windows: readonly Span[];
  slots: readonly (readonly [u: number, y: Span])[];
  /** The top of the wall along it. */
  top: (u: number) => number;
}

const CUBA_SIDE: Side = {
  strips: [
    [0.35, BROWN],
    [4.05, CREAM],
    [4.42, BROWN],
    [8.05, RUST],
    [8.42, BROWN],
    [12.2, CREAM],
    [12.6, BROWN],
    [16.14, RUST],
  ],
  over: [
    [0.45, BROWN],
    [2.05, CREAM],
    [2.4, BROWN],
    [4.2, CREAM],
    [5.55, RUST],
    [5.8, BROWN],
    [7.6, RUST],
    [8.35, BROWN],
    [9.1, CREAM],
    [9.4, BROWN],
    [10.65, CREAM],
    [10.95, BROWN],
    [12.45, CREAM],
    [13.7, RUST],
    [13.95, BROWN],
    [16.14, RUST],
  ],
  windows: [
    [1.25, 2.8],
    [5.3, 6.85],
    [9.4, 10.95],
    [13.3, 14.85],
  ],
  slots: [
    [0.75, [7.2, 9.3]],
    [8.85, [7.2, 9.3]],
    [3.4, [3.9, 5.2]],
    [11.6, [3.9, 5.2]],
  ],
  top: () => 11.66,
};

const WEBB_SIDE: Side = {
  strips: [
    [2.15, RUST],
    [2.5, BROWN],
    [3.95, RUST],
    [4.3, BROWN],
    [8.85, CREAM],
    [9.2, BROWN],
    [11.4, RUST],
    [11.7, BROWN],
    [13.34, RUST],
  ],
  over: [
    [1.3, RUST],
    [1.6, BROWN],
    [3.6, RUST],
    [4.3, BROWN],
    [6.2, CREAM],
    [6.5, BROWN],
    [8.85, CREAM],
    [10.4, RUST],
    [10.7, BROWN],
    [13.34, RUST],
  ],
  windows: [
    [0.5, 2],
    [3, 3.65],
    [10.1, 10.9],
    [12.2, 13],
  ],
  slots: [
    [5, [6.9, 9.2]],
    [7.7, [7.6, 9.2]],
    [4.9, [4.1, 5.6]],
    [6.5, [4.1, 5.6]],
  ],
  top: (u) => 11.64 + (u / 13.34) * 0.9,
};

const ground = (u: number) => -0.45 + u * 0.042;

/** Strips of panels between two heights, with the joints between panels. */
function panels(
  wall: Elevation,
  strips: Strips,
  [low, high]: Span,
  rows: number
) {
  const { b } = wall;
  let from = 0;

  for (const [i, [to, tone]] of strips.entries()) {
    b.use(tone);
    patch(wall, [from, to], [low, high], 0);

    if (tone !== BROWN) {
      const n = Math.max(1, Math.round((to - from) / 0.42));
      b.use(tone - 0x141414);

      for (let k = 1; k < n; k++)
        patch(
          wall,
          around(from + ((to - from) * k) / n, 0.012),
          [low, high],
          0.008
        );

      // The level joints step up and down from one strip to the next.
      for (let k = 1; k < rows; k++)
        patch(
          wall,
          [from, to],
          around(
            low + ((high - low) * (k + (i % 3) * 0.18 - 0.18)) / rows,
            0.012
          ),
          0.008
        );
    }

    from = to;
  }
}

function flats(wall: Elevation, glass: PaneBuilder, side: Side) {
  const { b, length } = wall;
  panels(wall, side.strips, [UNDER, RAIL[0]], 4);
  panels(wall, side.over, [RAIL[1], BAND], 1);
  b.use(METAL);
  wall.block([-0.03, length + 0.03], RAIL, 0.07);

  for (const [i, u] of side.windows.entries())
    for (const [k, y] of [LOWER, UPPER].entries()) {
      wall.glaze(
        glass,
        { u, y },
        {
          v: 0.07,
          across: u[1] - u[0] > 1 ? 2 : 1,
          seed: 305 + i * 7 + k * 31 + Math.round(length),
          lit: 0.55,
          glow: 0x90,
        }
      );
      b.use(FRAME);
      wall.surround({ u, y }, 0.05, 0.13);
      wall.block([u[0] - 0.05, u[1] + 0.05], [y[0] - 0.05, y[0]], 0.13);
      patch(wall, u, around(y[0] + 0.62, 0.03), 0.09);

      if (u[1] - u[0] > 1)
        patch(wall, around((u[0] + u[1]) / 2, 0.03), y, 0.09);
    }

  b.use(BROWN);

  for (const [u, y] of side.slots) patch(wall, around(u, 0.1), y, 0.02);

  // The band of ribbed metal at the top, which stands out a little.
  const { top } = side;
  b.use(METAL);
  sheet(
    wall,
    [
      [0, BAND],
      [length, BAND],
      [length, top(length)],
      [0, top(0)],
    ],
    0.12
  );
  wall.face(
    [
      [0, BAND, 0],
      [length, BAND, 0],
      [length, BAND, 0.12],
      [0, BAND, 0.12],
    ],
    [0, -1, 0]
  );
  wall.face(
    [
      [0, top(0), 0.12],
      [length, top(length), 0.12],
      [length, top(length), -0.1],
      [0, top(0), -0.1],
    ],
    [0, 1, 0]
  );
  ends(wall, [0, length], [BAND, top(0)], 0.12, 0);
  b.use(0x606060);
  const n = Math.round(length / 0.46);

  for (let i = 1; i < n; i++) {
    const u = (length * i) / n;
    patch(wall, around(u, 0.025), [BAND, top(u) - 0.03], 0.135);
  }
}

/** The canopy's edge, from the north end and round the corner to Webb Street. */
function canopy(wall: Elevation, webb: Elevation) {
  const { b } = wall;

  const edge = [
    [-0.04, 2.45],
    [14, 2.2],
    [15.1, 1.8],
    [16.2, 1.08],
    [17.05, 0.02],
  ].map(([u, v]) => wall.place(u, v));

  const inner = [
    wall.place(-0.04, 0),
    wall.place(14, 0),
    wall.place(15.1, 0),
    wall.place(16.1, 0),
    webb.place(0.95, 0),
  ];

  const deck = (y: number, way: 1 | -1) => {
    for (let i = 1; i < edge.length; i++)
      b.polygon(
        [inner[i][0], y - way, inner[i][1]],
        [inner[i - 1], inner[i], edge[i], edge[i - 1]].map(([x, z]) => [
          x,
          y,
          z,
        ])
      );
  };

  b.use(0x6a6a6a);
  deck(CANOPY[1] - 0.06, 1);
  b.use(0x808080);
  deck(CANOPY[0] + 0.06, -1);
  const round = [inner[0], ...edge];

  for (let i = 1; i < round.length; i++) {
    const part = new Elevation(b, round[i - 1], round[i]);
    b.use(0x666666);
    patch(part, [0, part.length], CANOPY, 0);
    b.use(0x8a8a8a);
    wall.b.use(0x8a8a8a);
    part.block([0, part.length], [CANOPY[1] - 0.05, CANOPY[1]], 0.05, -0.05);
  }

  b.use(0x7e7e7e);

  for (const u of [0.4, 3.75, 7.1, 10.45, 13.8])
    prop(wall, [u, 2.02], [ground(u) - 0.35, CANOPY[0] + 0.05], 0.05);

  lamps(wall, [0.6, 15.6], CANOPY[0] + 0.05, 1, 2.6);
}

function shops(wall: Elevation, webb: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [0.35, 2.55], across: 2, show: "goods" },
      { u: [2.75, 3.75], door: true, across: 1 },
      { u: [3.95, 6.1], across: 2, show: "goods" },
      { u: [6.25, 7.55], across: 1, show: "goods" },
      { u: [10.35, 11.9], across: 1, show: "tables" },
      { u: [12.1, 13.1], door: true, across: 1 },
      { u: [13.3, 15.85], across: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 2.7,
      up: UNDER + 0.02,
      tone: BRICK,
      frame: FRAME,
      riser: 0.3,
      glow: 0xa0,
      seed: 305,
    }
  );

  // Courses in the brick between the two.
  b.use(0x5a5a5a);

  for (let i = 0; i < 9; i++)
    patch(wall, [7.75, 10.15], around(0.1 + i * 0.3, 0.008), 0.01);

  b.use(0x6e6e6e);
  wall.block([8.5, 9.4], [0.75, 2.35], 0.04);

  // Webb Street: the corner shop's window, then brick, and a door to the flats.
  b.use(BRICK);
  patch(webb, [0, webb.length], [-1.5, UNDER], 0);
  const window: Opening = { u: [0.35, 3.2], y: [0.6, 2.75] };
  webb.glaze(glass, window, { v: 0.07, across: 2, lit: 1, glow: 0xa0 });
  b.use(FRAME);
  webb.surround(window, 0.06, 0.1);
  webb.block([0.29, 3.26], [0.52, 0.6], 0.12);
  webb.block([4.6, 5.7], [-1, 2.6], 0.05);
  b.use(0x404040, 0x909090);
  patch(webb, [4.75, 5.55], [0.6, 2.4], 0.06);
  b.use(0x6a6a6a);
  webb.block([7.6, 12.6], [-1, 2.7], 0.04);
  b.use(0x565656);

  for (let i = 1; i < 10; i++)
    patch(webb, [7.6, 12.6], around(-0.2 + i * 0.3, 0.012), 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [cuba, webb] = fronts(b, [...CUBA, WEBB[1]], 0.05);

  flats(cuba, glass, CUBA_SIDE);
  flats(webb, glass, WEBB_SIDE);
  shops(cuba, webb, glass);
  canopy(cuba, webb);
  b.use(BRICK);
  ends(cuba, [0, cuba.length], [-2, UNDER], 0, -0.4);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba305: Civic = {
  id: "cuba-305",
  name: "305 to 307 Cuba Street",
  osm: 825064628,
  site: [1748481.3, 5426687.7, 20.3],
  gone: [
    {
      outline: footway([CUBA[0], [-8.28, 5.86]], 2.65),
      high: 3.2,
    },
  ],
  create,
};

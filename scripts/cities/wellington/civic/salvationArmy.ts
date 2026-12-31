import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// The Salvation Army's building at 202 Cuba Street: two floors of green glass
// in bands hung between tall round columns, under a deep curved cornice and a
// tiled roof, with a dark blue pier and a steel canopy at its north end.
//
// The council's block has its roof, its tower and its walls. The front's off
// KartaView's street photos of 2019 to 2022, and the back and sides off the
// council's of 2022, which the sizes are from. The shield on its sign is left
// out.
//
// Guessed: the recessed way in, which no street photo looks into, and what's
// behind the ground floor's glass.

const CREAM = 0x929292;
const COVE = 0x9a9a9a;
const PLINTH = 0x7c7c7c;
const NAVY = 0x3e3e3e;
const FRAME = 0x3a3a3a;
const PALE = 0x727272;
const SHADED = 0x626262;

/**
 * The front is drawn from the building's middle: `u` is metres north along
 * the street from there, and out is metres towards it.
 */
const place = (u: number, out: number): Place => [
  0.4055 * u + 0.9141 * out,
  -0.9141 * u + 0.4055 * out,
];

/** The columns, along the street and out: the way in is between the fourth pair. */
const COLUMNS: readonly Span[] = [
  [-15.7, 6.6],
  [-10.62, 6.66],
  [-5.67, 6.72],
  [-0.7, 6.8],
  [4.25, 6.8],
  [9.33, 6.88],
  [14.32, 6.74],
  [19.35, 6.86],
];

const FOOT = -1;
const RADIUS = 0.42;
const GLASS = 6.72;
const WALL = 5.72;
const LOW = 3.6;
const HEAD = 10.4;

/** Lines across the glass, and which bands between them are clear. */
const LINES = [LOW, 4.06, 4.52, 5, 6.76, 7.2, 7.64, 8.08, 8.54, HEAD];
const CLEAR = [3, 8];

/** Glass in bands, on a dark box that's hung over the footpath. */
function bay(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  v: number,
  seed: number
) {
  const { b } = wall;
  const middle = (l + r) / 2;

  for (const [i, low] of LINES.slice(0, -1).entries()) {
    const y: Span = [low, LINES[i + 1]];

    if (CLEAR.includes(i))
      for (const [k, u] of [
        [l, middle],
        [middle, r],
      ].entries())
        wall.glaze(
          glass,
          { u: [u[0], u[1]], y },
          { v, across: 1, lit: 0.45, glow: 0x88, seed: seed + i * 3 + k }
        );
    else {
      b.use(i % 2 ? PALE : SHADED, 0x0a0a0a);
      patch(wall, [l, r], y, v);
    }
  }

  b.use(FRAME);

  for (const y of LINES.slice(1, -1))
    bar(wall, [l, r], around(y, 0.035), v + 0.06, v);
  patch(wall, around(middle, 0.03), [LOW, HEAD], v + 0.02);
  bar(wall, [l, r], [LOW - 0.12, LOW + 0.03], v + 0.08, v - 0.2);
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const [i, [from]] of COLUMNS.slice(0, -1).entries()) {
    if (i === 3) continue;
    const span: Span = [from + 0.3, COLUMNS[i + 1][0] - 0.3];

    // The box, whose ends show beside the way in.
    b.use(FRAME);
    ends(
      wall,
      [from, COLUMNS[i + 1][0]],
      [LOW - 0.1, HEAD],
      GLASS - 0.02,
      WALL - 0.1
    );
    b.use(CREAM);
    wall.face(
      [
        [from, LOW - 0.1, WALL - 0.1],
        [COLUMNS[i + 1][0], LOW - 0.1, WALL - 0.1],
        [COLUMNS[i + 1][0], LOW - 0.1, GLASS],
        [from, LOW - 0.1, GLASS],
      ],
      [0, -1, 0]
    );
    bay(wall, glass, span, GLASS, i * 17 + 3);
    shop(
      wall,
      glass,
      [
        Math.max(from, i === 4 ? 5.1 : -99),
        i === 2 ? -2.05 : COLUMNS[i + 1][0],
      ],
      i
    );
  }

  // The narrow bay past the first column, set back.
  bay(wall, glass, [-18.3, -16.95], 4.52, 91);
  b.use(CREAM);
  patch(wall, [-19, -18.3], [FOOT, 13.3], 4.5);

  for (const [u, v] of COLUMNS) column(wall, u, v);

  cornice(wall);
}

/** The ground floor, at the back of the footpath. */
function shop(wall: Elevation, glass: PaneBuilder, [l, r]: Span, seed: number) {
  const { b } = wall;
  const across = Math.max(2, Math.round((r - l) / 1.6));
  const step = (r - l) / across;

  for (let i = 0; i < across; i++)
    wall.glaze(
      glass,
      { u: [l + i * step, l + (i + 1) * step], y: [0.75, 3.05] },
      { v: WALL + 0.06, across: 1, lit: 0.8, glow: 0x70, seed: seed * 5 + i }
    );
  b.use(CREAM);
  bar(wall, [l, r], [3.05, LOW - 0.1], WALL + 0.12, WALL - 0.2);
  b.use(PLINTH);
  bar(wall, [l, r], [FOOT, 0.75], WALL + 0.12, WALL - 0.2);
  b.use(FRAME);

  for (let i = 0; i <= across; i++)
    patch(wall, around(l + i * step, 0.035), [0.75, 3.05], WALL + 0.1);
  patch(wall, [l, r], [2.4, 2.46], WALL + 0.1);
}

/** Round most of the way up, with a square block at its head. */
function column(wall: Elevation, u: number, v: number) {
  const { b } = wall;
  const [x, z] = wall.place(u, v);
  b.use(CREAM);
  b.sides = 14;
  b.cylinder([x, 0.3, z], [x, 8.9, z], RADIUS);
  b.sides = 8;
  wall.block(around(u, 0.47), [8.85, HEAD + 0.1], v + 0.52, WALL);
  b.use(PLINTH);
  wall.block(around(u, 0.52), [FOOT, u > 5 ? 0.35 : 0.85], v + 0.52, v - 0.52);
}

/** The cornice, a deep hollow curve either side of the way in, and its roof's edge. */
function cornice(wall: Elevation) {
  const { b } = wall;

  const curve = Array.from({ length: 7 }, (_, i): Span => {
    const angle = (i / 6) * (Math.PI / 2);

    return [
      GLASS - 0.02 + (1 - Math.cos(angle)) * 0.98,
      HEAD + 0.1 + Math.sin(angle) * 0.92,
    ];
  });

  for (const span of [
    [-16.95, 0],
    [2.95, 19.95],
  ] satisfies Span[]) {
    b.use(COVE);
    wall.moulding(span, [
      [WALL - 0.1, HEAD],
      [GLASS + 0.02, HEAD],
      ...curve,
      [GLASS + 0.96, 11.56],
      [WALL - 0.1, 11.6],
    ]);
  }

  // Shade between the cornice and the roof, with stubs of the columns in it.
  b.use(0x4a4a4a);

  for (const span of [
    [-16.9, -2],
    [5, 17.9],
  ] satisfies Span[])
    patch(wall, span, [11.5, 13.35], WALL + 0.02);
  b.use(CREAM);

  for (const [u, v] of COLUMNS)
    wall.block(around(u, 0.42), [11.5, 12.9], v + 0.34, WALL, "upright");

  b.use(NAVY);
  bar(wall, [-19.3, -0.5], [13.2, 13.62], 7.28, 5.4);
  bar(wall, [3.5, 19.6], [13.2, 13.62], 7.28, 5.4);

  // The small gable in the middle of the roof's edge.
  sheet(
    wall,
    [
      [-0.5, 13.2],
      [3.5, 13.2],
      [3.5, 13.62],
      [1.5, 14.3],
      [-0.5, 13.62],
    ],
    7.1
  );
}

/** The way in: glass at the back of a bay that's open to the roof. */
function entrance(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = [-1.9, 4.95];
  const v = 2.85;

  for (let i = 0; i < 4; i++)
    for (const [k, y] of [
      [0.35, 3.1],
      [4.3, 7.4],
      [7.9, 11.2],
    ].entries())
      wall.glaze(
        glass,
        {
          u: [l + ((r - l) * i) / 4, l + ((r - l) * (i + 1)) / 4],
          y: [y[0], y[1]],
        },
        { v, across: 1, lit: k ? 0.5 : 1, glow: 0x80, seed: i * 3 + k }
      );

  b.use(CREAM);
  bar(wall, [l, r], [3.1, 4.3], v + 0.35, v - 0.1);
  bar(wall, [l, r], [7.4, 7.9], v + 0.1, v - 0.1);
  bar(wall, [l, r], [11.2, 13.4], v + 0.1, v - 0.1);
  bar(wall, [l, r], [FOOT, 0.35], v + 0.1, v - 0.1);
  b.use(FRAME);

  for (let i = 0; i <= 8; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / 8, i % 2 ? 0.02 : 0.05),
      [0.35, 11.2],
      v + 0.05
    );
  patch(wall, [l, r], [2.35, 2.42], v + 0.05);
}

/** The dark pier at the north end, and the steel canopy past it. */
function northEnd(wall: Elevation) {
  const { b } = wall;
  b.use(NAVY);
  wall.block([20.55, 22.02], [FOOT, 14.95], 6.62, 4.3);
  b.use(CREAM);
  patch(wall, [17.95, 20.55], [FOOT, 13.3], 4.86);

  // Its frame, and bars across that over the council's plain slab.
  b.use(0x464646);
  const [l, r] = [18.85, 22.7];
  const [near, far] = [4.9, 9.38];
  const y: Span = [3.74, 4.2];
  wall.block([l, r], y, far, far - 0.14);

  for (const u of [l, r]) wall.block(around(u, 0.07), y, far - 0.1, near);

  for (let i = 1; i < 7; i++)
    wall.block(
      [l, r],
      [4.08, 4.2],
      near + ((far - near) * i) / 7 + 0.05,
      near + ((far - near) * i) / 7 - 0.05
    );
  b.use(NAVY);

  for (const u of [19.35, 22.25]) {
    rod(wall, [u, 5.75, 6.6], [u, 4.15, far - 0.4], 0.04);
  }

  // The sign that hangs under the glass, by the second column from the end.
  wall.block([11.35, 13.75], [2.92, 3.42], 6.62, 6.5);
  b.use(0xa8a8a8);
  wall.letters("salvationarmy.org.nz", [12.62, 3.09, 6.62], 0.17, {
    weight: 0.18,
    depth: 0.02,
    flat: true,
  });
}

/** The back, over the car park: two long bands of windows. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-8.32, -28.36], [-25.36, 9.33]);
  const count = 24;
  const [l, r] = [0.95, 40.3];
  const step = (r - l) / count;
  b.use(CREAM);
  patch(wall, [0, wall.length], [3.95, 13.4], 0.04);

  for (const [k, [low, high]] of [
    [10, 12.35],
    [6.65, 9],
  ].entries()) {
    for (let i = 0; i < count; i += 2)
      wall.glaze(
        glass,
        { u: [l + i * step, l + (i + 2) * step], y: [low, high] },
        { v: 0.11, across: 1, lit: 0.4, seed: i * 7 + k * 3 }
      );
    b.use(0x5a5a5a);

    for (let i = 0; i <= count; i++)
      patch(wall, around(l + i * step, 0.03), [low, high], 0.13);
    patch(wall, [l, r], around(low + 1.45, 0.03), 0.13);
    b.use(CREAM);
    bar(wall, [l - 0.4, r + 0.4], [low - 0.12, low], 0.24, 0);

    for (const u of [8.2, 16.4, 24.6, 32.8])
      wall.block(around(u, 0.72), [high - 0.85, high + 0.02], 0.26, 0);
  }

  b.use(PLINTH);
  bar(wall, [0, wall.length], [5.1, 5.4], 0.2, 0);
}

/** The white walls at each side, with a few small windows. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, [-25.71, 9.14], [-2.42, 19.9]);
  const north = new Elevation(b, [15.57, -17.68], [-8.57, -28.85]);

  for (const [wall, upper, lower] of [
    [south, [7.9, 10.6, 15.9], [7.9, 10.6, 13.3]],
    [north, [9.9, 12.6, 18], [9.9, 12.6, 15.3, 18]],
  ] as const)
    for (const [list, y] of [
      [upper, [11.95, 13]],
      [lower, [8.55, 9.85]],
    ] as const)
      for (const u of list) {
        const hole = { u: around(u, 0.5), y };
        wall.glaze(glass, hole, { v: 0.1, across: 1, lit: 0.4, seed: u * 3 });
        b.use(0x5c5c5c);
        wall.surround(hole, 0.05, 0.13, 0.02);
        patch(wall, around(u, 0.02), y, 0.12);
      }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, place(0, 0), place(1, 0));
  front(wall, glass);
  entrance(wall, glass);
  northEnd(wall);
  back(b, glass);
  sides(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const salvationArmy: Civic = {
  id: "salvation-army",
  name: "The Salvation Army, Cuba Street",
  osm: 254754242,
  site: [1748568.2, 5426948.5, 14.5],
  create,
};

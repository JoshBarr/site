import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, ends, patch } from "./officeFronts";
import { flat as level, type Place } from "./plan";
import { signboard } from "./riddifordMiddle";
import { flat, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 88 Riddiford Street, on the corner of Hall Street: a white top floor of
// homes with long balconies, over a dark one with an upright timber screen, and
// shops and the bar Bebemos under those.
//
// It's in place of the council's block, whose walls these follow. The front's
// off Alixun's photos of April 2025 on Panoramax, and the sides, the back and
// the roof off the council's aerial photos (2022).
//
// Guessed: the bar's front in its corner porch, what's behind the timber screen
// and on the balconies, and the foot of the back, which other buildings hide.

const WHITE = 0xc0c0c0;
const LINING = 0xa4a4a4;
const BROWN = 0x5c5c5c;
const PLASTER = 0x6c6c6c;
const TIMBER = 0xb0b0b0;
const FRAME = 0xc8c8c8;
const DARK = 0x4a4a4a;

const SOUTHEAST: Place = [5.6, 11.1];
const NORTHEAST: Place = [1.7, -13.2];
const NORTHWEST: Place = [-12.4, -16.8];
const SOUTHWEST: Place = [-18.1, 5.3];

const TOP = 12.25;
const ROOF = 11.95;
const HEAD = 11.85;

/** The foot of the white floor, and how far what's under it is set back. */
const BAND = 7.6;
const BACK = -0.4;

/** A balcony's floor, its rail, and how deep it is. */
const DECK = 8.75;
const RAIL = 9.95;
const DEEP = -1.6;

const REACH = 2.9;

const eastward = (u: number) => -0.1 - u * 0.018;
const northward = (u: number) => -0.55 + u * 0.05;
const box = (u: Span, y: Span): Opening => ({ u, y });

/** A flat piece between two lines out from a wall, facing up or down. */
const slab = (
  wall: Elevation,
  [l, r]: Span,
  y: number,
  [back, front]: Span,
  up: 1 | -1
) =>
  wall.face(
    [
      [l, y, back],
      [r, y, back],
      [r, y, front],
      [l, y, front],
    ],
    [0, up, 0]
  );

interface Balcony {
  u: Span;
  /** Its back wall's ends, where it turns a corner. */
  inner?: Span;
  posts: readonly number[];
  windows: readonly Span[];
}

/** A long balcony let into the top floor, a ribbed white front to it. */
function balcony(
  wall: Elevation,
  glass: PaneBuilder,
  { u, inner = u, posts, windows }: Balcony
) {
  const { b } = wall;
  b.use(LINING);
  patch(wall, inner, [DECK, HEAD], DEEP);
  b.use(0x747474);
  slab(wall, u, DECK, [DEEP, 0], 1);
  b.use(0x9a9a9a);
  slab(wall, u, HEAD, [DEEP, 0], -1);

  for (const [i, span] of windows.entries())
    sashes(wall, glass, box(span, [DECK + 0.1, 11.3]), {
      v: DEEP + 0.08,
      paint: 0x808080,
      meet: 0.36,
      across: Math.round((span[1] - span[0]) / 0.8),
      lit: 0.7,
      seed: u[0] * 5 + i * 3 + 2,
    });

  b.use(WHITE);
  wall.face(
    [
      [u[0], DECK, -0.06],
      [u[1], DECK, -0.06],
      [u[1], RAIL, -0.06],
      [u[0], RAIL, -0.06],
    ],
    [0, 0, -1]
  );
  patch(wall, u, [8.9, RAIL], 0);
  b.use(shade(WHITE, 0.86));
  wall.row(u, [8.92, RAIL - 0.04], 0.012, 0.22, 0.09);
  b.use(FRAME);
  wall.block(u, [RAIL, RAIL + 0.07], 0.04, -0.1);
  wall.block(u, [8.82, 8.9], 0.04, 0);

  for (const at of posts) {
    wall.block(around(at, 0.06), [RAIL, HEAD], 0, -0.12, "upright");
    b.use(LINING);
    wall.face(
      [
        [at - 0.06, RAIL, -0.12],
        [at + 0.06, RAIL, -0.12],
        [at + 0.06, HEAD, -0.12],
        [at - 0.06, HEAD, -0.12],
      ],
      [0, 0, -1]
    );
    b.use(FRAME);
  }
}

/** The end of a balcony, facing along it. */
const lining = (wall: Elevation, u: number, side: -1 | 1) =>
  wall.face(
    [
      [u, DECK, DEEP],
      [u, DECK, 0],
      [u, HEAD, 0],
      [u, HEAD, DEEP],
    ],
    [side, 0, 0]
  );

function topFloor(east: Elevation, north: Elevation, glass: PaneBuilder) {
  const { b } = east;

  const small = [
    [12.9, 13.45],
    [14.85, 15.4],
    [16.8, 17.35],
  ].map(([l, r]) => box([l, r], [9.85, 11.6]));

  b.use(WHITE);
  patch(east, [0, east.length], [BAND, 8.9], 0);
  patch(east, [0, 0.3], [8.9, HEAD], 0);
  east.skin([12, 19.4], [8.9, HEAD], 0, small, -0.14);
  patch(north, [0, north.length], [BAND, 8.9], 0);
  patch(north, [north.length - 0.3, north.length], [8.9, HEAD], 0);

  for (const [i, hole] of small.entries())
    sashes(east, glass, hole, {
      v: -0.09,
      paint: FRAME,
      meet: 0.64,
      lit: 0.5,
      seed: 90 + i,
      frame: 0.05,
    });

  b.use(LINING);
  lining(east, 0.3, 1);
  lining(east, 12, -1);
  lining(east, 19.4, 1);
  lining(north, north.length - 0.3, -1);

  const corner = east.length + DEEP;
  balcony(east, glass, {
    u: [0.3, 12],
    posts: [4.05, 7.6],
    windows: [
      [1.4, 3.4],
      [4.7, 7.1],
      [8.6, 11.4],
    ],
  });
  balcony(east, glass, {
    u: [19.4, east.length],
    inner: [19.4, corner],
    posts: [east.length - 0.07],
    windows: [[20.2, 22.4]],
  });
  balcony(north, glass, {
    u: [0, north.length - 0.3],
    inner: [-DEEP, north.length - 0.3],
    posts: [5.7, 9.8],
    windows: [
      [2.4, 4.8],
      [6.6, 9],
      [10.6, 13.2],
    ],
  });

  // What's over the balconies.
  b.use(WHITE);

  for (const wall of [east, north])
    patch(wall, [0, wall.length], [HEAD, ROOF + 0.05], 0);
}

/** An upright timber screen over some windows, and dark wall between. */
function screen(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;
  const middle = (l + r) / 2;

  for (const u of [
    [l + 0.4, middle - 0.3],
    [middle + 0.3, r - 0.4],
  ] satisfies Span[])
    sashes(wall, glass, box(u, [5.1, 7]), {
      v: BACK + 0.08,
      paint: 0x808080,
      meet: 0,
      across: 3,
      lit: 1,
      glow: 0x5c,
      seed: u[0],
    });

  b.use(TIMBER);
  wall.row([l, r], [4.42, 7.16], 0.06, 0.34, 0.2, -0.1);
  b.use(DARK);

  for (const y of [4.8, 6.8]) wall.block([l, r], around(y, 0.04), -0.1, -0.16);
}

/** White windows of small panes, over a white panel. */
function casement(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  { v = BACK, seed }: { v?: number; seed: number }
) {
  const { b } = wall;
  const across = Math.round((u[1] - u[0]) / 0.68);
  b.use(FRAME);
  wall.block([u[0] - 0.1, u[1] + 0.1], [y[0] - 0.5, y[0]], v + 0.1, v);
  wall.block([u[0] - 0.1, u[1] + 0.1], [y[1], y[1] + 0.14], v + 0.1, v);
  b.use(shade(FRAME, 0.7));
  wall.row(
    [u[0], u[1]],
    [y[0] - 0.4, y[0] - 0.12],
    v + 0.106,
    (u[1] - u[0]) / across
  );
  sashes(wall, glass, box(u, y), {
    v: v + 0.08,
    paint: FRAME,
    meet: 0,
    grid: [across, 2],
    lit: 1,
    glow: 0x74,
    seed,
    frame: 0.08,
  });
  b.use(FRAME);

  for (let i = 1; i < across; i += 2)
    patch(
      wall,
      around(u[0] + ((u[1] - u[0]) * i) / across, 0.05),
      y,
      v + 0.115
    );
}

function firstFloor(east: Elevation, north: Elevation, glass: PaneBuilder) {
  const { b } = east;
  const [e, n] = [east.length, north.length];

  b.use(BROWN);
  patch(east, [0, e + BACK], [4, BAND], BACK);
  patch(north, [-BACK, n], [4, BAND], BACK);
  b.use(DARK);
  slab(east, [0, e], BAND, [BACK, 0], -1);
  slab(north, [0, n], BAND, [BACK, 0], -1);

  // The ends of the beams that hold the floor over it up.
  for (const [wall, at] of [
    [east, [0.4, 4.2, 7.9, 12.3, 18.8, 24]],
    [north, [0.4, 5.75, 9.9, 14.2]],
  ] satisfies [Elevation, number[]][])
    for (const u of at)
      wall.block(around(u, 0.07), [7.26, BAND + 0.12], 0.08, BACK, "all");

  screen(east, glass, [0.2, 8.2]);
  casement(east, glass, [8.45, 12.1], [5.35, 7], { seed: 3 });
  sashes(east, glass, box([12.7, 17.7], [4.85, 7.4]), {
    v: BACK + 0.08,
    paint: FRAME,
    meet: 0.3,
    across: 6,
    lit: 1,
    glow: 0x6c,
    seed: 12,
    frame: 0.1,
  });
  b.use(PLASTER);
  east.block([17.85, 19], [4, BAND], BACK + 0.12, BACK, "upright");
  casement(east, glass, [19.8, 23.8], [5.45, 7.2], { seed: 7 });

  screen(north, glass, [0.9, 5.7]);
  casement(north, glass, [6.2, 14.1], [5.45, 7.2], { seed: 17 });
}

function streetLevel(east: Elevation, north: Elevation, glass: PaneBuilder) {
  const { b } = east;
  const [e, n] = [east.length, north.length];
  const [shops, bar] = [-0.9, DEEP];

  const inner = new Elevation(b, east.place(0, shops), east.place(e, shops));

  shopRow(
    inner,
    glass,
    [
      { u: [0.6, 3.2], across: 2, show: "tables" },
      { u: [3.4, 4.5], door: true, across: 2 },
      { u: [4.7, 6], show: "tables" },
      { u: [6.8, 9.2], across: 2, show: "tables" },
      { u: [9.4, 10.5], door: true, across: 2 },
      { u: [10.7, 11.9] },
      { u: [12.7, 14.7], across: 2, show: "tables" },
      { u: [14.9, 16], door: true, across: 2 },
      { u: [16.2, 17.8], across: 1, show: "tables" },
      { u: [18.6, 21], across: 2, show: "tables" },
      { u: [21.2, 22.6], door: true, across: 2 },
    ],
    {
      foot: eastward,
      top: 2.7,
      up: 4,
      tone: shade(PLASTER, 0.9),
      frame: DARK,
      riser: 0.35,
      glow: 0x84,
      seed: 88,
      along: [0, e + bar],
    }
  );

  const porch = new Elevation(b, north.place(0, bar), north.place(n, bar));

  shopRow(
    porch,
    glass,
    [
      { u: [1.4, 3.6], across: 3, show: "tables" },
      { u: [3.9, 5.3], door: true, across: 2, over: 2 },
    ],
    {
      foot: northward,
      top: 3,
      up: 4,
      line: 2.4,
      tone: shade(PLASTER, 0.9),
      frame: DARK,
      riser: 0.6,
      glow: 0x74,
      seed: 89,
      along: [-shops, 5.75],
    }
  );

  // The bar's own wall, out in line with the floor over it.
  const front = new Elevation(b, north.place(0, BACK), north.place(n, BACK));

  shopRow(
    front,
    glass,
    [
      { u: [6.2, 7.5], door: true, across: 2, over: 2 },
      { u: [7.7, 9.2], across: 1, show: "tables" },
      { u: [10, 14.1], across: 6, over: 6, show: "tables" },
    ],
    {
      foot: northward,
      top: 3.25,
      up: 4,
      line: 2.5,
      tone: PLASTER,
      frame: 0xb0b0b0,
      riser: 1.1,
      glow: 0x78,
      seed: 90,
      along: [5.75, n],
    }
  );
  b.use(PLASTER);
  north.face(
    [
      [5.75, -0.9, bar],
      [5.75, -0.9, BACK],
      [5.75, 4, BACK],
      [5.75, 4, bar],
    ],
    [-1, 0, 0]
  );
  b.use(0x585858);
  slab(east, [0, e], 4, [shops, BACK], -1);
  slab(north, [-shops, 5.75], 4, [bar, BACK], -1);

  // Columns under the edge of the floors.
  b.use(PLASTER);

  for (const u of [0.28, 6.4, 12.3, 18.2, e - 0.7]) {
    const span = around(u, 0.27);
    east.block(span, [-1.1, 4], BACK + 0.08, shops, "upright");
  }

  north.block([0.42, 0.95], [-1.1, 4], BACK + 0.08, -1, "upright");
  north.block([5.6, 6.05], [-1.1, 4], BACK + 0.1, BACK, "upright");

  // The bar's board, a band over the windows.
  b.use(DARK);
  north.block([6.1, 14.3], [3.4, 3.92], BACK + 0.08, BACK);
}

/** The flat verandah on Riddiford Street, and the shops' boards on it. */
function verandah(wall: Elevation) {
  const { b } = wall;
  const end = wall.length - 1.2;
  flat(wall, [0, end], {
    edge: [3.14, 3.96],
    reach: REACH,
    board: 0xacacac,
    roof: 0x787878,
  });

  const v = REACH + 0.1;

  for (const [span, y, tone] of [
    [[0.03, 5.4], [3.12, 4], 0xb8b8b8],
    [[5.44, 13.2], [3.12, 4], 0xa8a8a8],
    [[13.24, end], [3.06, 4.2], 0x424242],
  ] satisfies [Span, Span, number][])
    signboard(wall, span, y, v, tone);

  // The dark board goes on round the end.
  const turn = new Elevation(b, wall.place(end, REACH), wall.place(end, 0));
  signboard(turn, [-0.06, turn.length], [3.06, 4.2], 0.03, 0x424242);
  lamps(wall, [0.4, end - 0.4], 3.24, 1.3, 2.6);

  // Its stays.
  b.use(DARK);
  b.sides = 5;

  for (const u of [0.6, 8.2, 12.4, 19.2])
    b.cylinder(wall.at([u, 6.9, 0]), wall.at([u, 3.98, REACH - 0.4]), 0.03);
  b.sides = 8;
}

/** The back, white over dark like the front, and the blank south side. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, NORTHWEST, SOUTHWEST);
  const south = new Elevation(b, SOUTHWEST, SOUTHEAST);

  for (const wall of [west, south]) {
    b.use(WHITE);
    patch(wall, [0, wall.length], [7.5, ROOF + 0.05], 0);
    b.use(BROWN);
    patch(wall, [0, wall.length], [-1, 7.5], 0);
    b.use(0x808080);
    wall.block([0, wall.length], [7.46, 7.54], 0.03);
  }

  plainWindows(
    west,
    glass,
    [
      box([1, 2.2], [9.75, 11.55]),
      box([4.3, 6.2], [9.75, 11.55]),
      box([8.2, 9.4], [9.75, 11.55]),
      box([11.7, 12.9], [9.75, 11.55]),
      box([20.2, 21.4], [9.75, 11.55]),
    ],
    { paint: 0x8a8a8a, across: 2, meet: 0, lit: 0.6 }
  );
  plainWindows(
    west,
    glass,
    [
      box([14, 15.8], [9, 11.55]),
      box([16.2, 19.4], [8.9, 11.6]),
      box([16.2, 19.4], [4.9, 7.1]),
    ],
    { paint: 0x5c5c5c, across: 3, meet: 0, lit: 0.6 }
  );
  plainWindows(
    west,
    glass,
    [2.6, 5.2, 7, 8.3, 9.2, 13.4, 20.8].map((u) =>
      box(around(u, 0.32), [5.9, 7.1])
    ),
    { paint: FRAME, meet: 0, lit: 0.4 }
  );

  // A rail to the balcony at the back.
  b.use(WHITE);
  west.block([16.1, 19.5], [8.9, 9.95], 0.2, 0.12);
  ends(west, [16.1, 19.5], [8.9, 9.95], 0.2, 0);
  b.use(0x747474);

  for (const u of [3.6, 13.1, 19.9])
    west.block(around(u, 0.05), [0.2, ROOF], 0.1, 0, "upright");
}

function roof(b: ModelBuilder, east: Elevation) {
  const corners = [SOUTHEAST, NORTHEAST, NORTHWEST, SOUTHWEST];
  b.use(0x5a5a5a);
  level(b, corners, ROOF);
  b.use(0x6e6e6e);
  course(
    b,
    [...corners, SOUTHEAST],
    [
      [0, ROOF - 0.02],
      [0.1, ROOF - 0.02],
      [0.1, TOP],
      [-0.16, TOP],
      [-0.16, ROOF],
    ],
    { caps: false }
  );

  // Seams, and what's on it: a hatch, fans and a duct.
  b.use(0x525252);

  for (let u = 2; u < 23.5; u += 2.4)
    east.face(
      [
        [u, ROOF + 0.01, -14],
        [u + 0.05, ROOF + 0.01, -14],
        [u + 0.05, ROOF + 0.01, -0.3],
        [u, ROOF + 0.01, -0.3],
      ],
      [0, 1, 0]
    );
  b.use(0x8c8c8c);
  upstand(east, [13.4, 15], [ROOF, 12.75], -10.6, -11.8);
  upstand(east, [16.2, 17.1], [ROOF, 12.9], -9.4, -10.2);
  upstand(east, [15, 16.2], [ROOF + 0.2, 12.55], -10.9, -11.3);
  b.use(0x747474);
  upstand(east, [5.2, 6.2], [ROOF, 12.4], -6, -7);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const east = new Elevation(b, SOUTHEAST, NORTHEAST);
  const north = new Elevation(b, NORTHEAST, NORTHWEST);
  topFloor(east, north, glass);
  firstFloor(east, north, glass);
  streetLevel(east, north, glass);
  verandah(east);
  behind(b, glass);
  roof(b, east);

  // The two walls' free ends, where the lower floors are set back.
  b.use(BROWN);

  for (const [wall, u, side] of [
    [east, 0, -1],
    [north, north.length, 1],
  ] satisfies [Elevation, number, number][])
    wall.face(
      [
        [u, -1, -0.95],
        [u, -1, 0],
        [u, BAND, 0],
        [u, BAND, -0.95],
      ],
      [side, 0, 0]
    );

  return { solid: b.build(), glass: glass.build() };
}

export const bebemos: Civic = {
  id: "bebemos",
  name: "88 Riddiford Street",
  osm: 1173220478,
  site: [1748905.4, 5425180.2, 19.5],
  instead: "building",
  // It's in one block with the shops to its south.
  joined: true,
  gone: [
    {
      outline: [
        [-18.5, 5.35],
        [5.6, 11.4],
        [9.2, 12.5],
        [5.2, -12.8],
        [1.9, -13.9],
        [-12.8, -17.5],
      ],
      high: 14.5,
      dark: true,
    },
  ],
  create,
};

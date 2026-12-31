import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { allGlass, pierced, steel } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import { Panes } from "./quayParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// One building with a front on each street, 48 to 52 Cuba Street and 73 to 75
// Manners Street, where the Regent cinema was: a cookery school since 2012,
// when Architecture Workshop gave both fronts green patterned glass, with
// bands of white pierced metal across them.
//
// The council's block is behind them. Sizes are off its aerial photos (2022),
// and the Cuba Street front's detail is off a letting agent's photo of about
// 2023 and two readers' photos of 2024. The foot of the Manners Street one,
// with its glass box over the footpath, is off Alixun's street photos of
// April 2025.
//
// Guessed: the pattern in the metal, only its texture here, and how the box
// meets the wall. The shops and the school are chains', so their boards are
// blank.

const GREEN = 0x6c6c6c;
const JOINT = 0x868686;
const WHITE = 0xbababa;
const PIERCED = 0x787878;
const GREY = 0x9c9c9c;
const DARK = 0x454545;

const FACE = 0.3;
const GLASS = 0.1;

interface Window extends Opening {
  /** Panes across. */
  across: number;
  tone?: number;
}

/** White metal with a scatter of holes, `v` m out. */
function metal(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  every = 0.33
) {
  const { b } = wall;
  b.use(WHITE);
  wall.block([l, r], [low, high], v, Math.min(FACE, v) - 0.08);
  b.use(PIERCED);

  const [columns, rows] = [r - l, high - low].map((size) =>
    Math.max(1, Math.round((size - 0.1) / every))
  );

  for (let i = 0; i < columns; i++)
    for (let k = 0; k < rows; k++) {
      const [p, q, s] = [1, 2, 3].map((n) =>
        roll(i * 131 + k * 17 + n * 1009 + Math.round(l * 77 + low * 311))
      );

      const u = l + 0.05 + ((r - l - 0.1) * (i + 0.3 + p * 0.4)) / columns;

      const y = low + 0.05 + ((high - low - 0.1) * (k + 0.3 + q * 0.4)) / rows;

      const half = 0.06 + 0.07 * s;
      wall.face(
        [
          [u - half, y, v + 0.01],
          [u, y - half * 0.7, v + 0.01],
          [u + half, y, v + 0.01],
          [u, y + half * 0.7, v + 0.01],
        ],
        [0, 0, 1]
      );
    }
}

/** Patterned glass in sheets, with white-framed windows in it. */
function curtain(
  wall: Elevation,
  glass: Panes,
  [l, r]: Span,
  heights: Span,
  windows: readonly Window[],
  { upright, level }: { upright: readonly number[]; level: readonly number[] }
) {
  const { b } = wall;
  b.use(GREEN);
  pierced(wall, [l, r], heights, FACE, windows, GLASS - 0.06);
  b.use(JOINT);

  for (const u of upright)
    for (const [k, low] of [heights[0], ...level].entries()) {
      const high = level[k] ?? heights[1];

      const cut = windows.some(
        (hole) =>
          hole.u[0] < u && u < hole.u[1] && hole.y[0] < high && low < hole.y[1]
      );

      if (!cut) patch(wall, around(u, 0.025), [low, high], FACE + 0.012);
    }

  for (const y of level) patch(wall, [l, r], around(y, 0.025), FACE + 0.012);

  for (const { u, y, across, tone } of windows) {
    steel(
      wall,
      glass,
      { u, y },
      {
        v: GLASS,
        grid: [across, 1],
        behind: tone ?? 0x36,
        lit: 0.4,
        glow: 0x88,
        room: 2.6,
      }
    );
    b.use(WHITE);

    for (let i = 1; i < across; i++)
      patch(
        wall,
        around(u[0] + ((u[1] - u[0]) * i) / across, 0.035),
        y,
        GLASS + 0.03
      );

    if (y[1] - y[0] > 1.2)
      patch(wall, u, around(y[1] - 0.55, 0.03), GLASS + 0.03);

    for (const side of [u[0], u[1]])
      wall.block(around(side, 0.05), y, FACE + 0.1, GLASS, "upright");

    for (const at of [y[0], y[1]])
      bar(
        wall,
        [u[0] - 0.05, u[1] + 0.05],
        around(at, 0.05),
        FACE + 0.1,
        GLASS
      );
  }
}

const CUBA_LENGTH = 18.31;
const CUBA_TOP = 22.1;

const CUBA_WINDOWS: Window[] = [
  { u: [2.15, 5.85], y: [16.9, 19.2], across: 3 },
  { u: [7.3, 12], y: [16.85, 19.35], across: 4 },
  { u: [13.35, 16.9], y: [16.9, 19.3], across: 3 },
  { u: [2.15, 5.85], y: [12.6, 14.95], across: 3 },
  { u: [7.3, 12], y: [12.6, 15.05], across: 4 },
  { u: [13.35, 16.9], y: [12.9, 15.1], across: 3 },
  { u: [2.15, 5.85], y: [8.35, 10.8], across: 3 },
  { u: [7.3, 12], y: [8.35, 10.8], across: 4 },
  { u: [13.35, 16.9], y: [7.1, 10.6], across: 3 },
  { u: [2.15, 5.85], y: [4.7, 6.8], across: 3 },
  { u: [7.3, 12], y: [4.7, 6.8], across: 4 },
  { u: [13.35, 16.9], y: [4.7, 6.4], across: 3 },
];

function cuba(b: ModelBuilder, shown: PaneBuilder, glass: Panes) {
  const wall = new Elevation(b, [22.11, 21.55], [29.61, 4.85]);
  const foot = (u: number) => -0.75 - 0.02 * u;

  curtain(wall, glass, [0.5, 17.4], [3.4, 20.7], CUBA_WINDOWS, {
    upright: [2.1, 4, 5.9, 7.25, 9.65, 12.05, 13.3, 15.1, 16.95],
    level: [7, 11.1, 15.2],
  });

  metal(wall, [0.35, 17.45], [20.65, CUBA_TOP], FACE + 0.38);
  metal(wall, [0.35, 7.2], [14.98, 17], FACE + 0.34);
  metal(wall, [11.8, 17.45], [10.95, 13], FACE + 0.34);
  metal(wall, [0.35, 13.05], [6.75, 8.35], FACE + 0.34);

  // A grey pier at one end, and the edge of the side wall at the other.
  b.use(GREY);
  wall.block([17.45, CUBA_LENGTH], [-1.6, CUBA_TOP + 0.1], FACE + 0.5, -0.15);
  wall.block([0, 0.5], [-1.4, 21.7], FACE + 0.06, -0.15);
  b.use(WHITE);
  wall.block([0, CUBA_LENGTH], [CUBA_TOP - 0.1, CUBA_TOP], FACE + 0.3, -0.3);

  shops(
    wall,
    shown,
    [
      { span: [1, 4.6], seed: 5 },
      { span: [5.3, 8.1], door: [5.9, 7.1], seed: 8 },
      { span: [8.9, 12.7], seed: 15 },
      { span: [13.2, 17.1], door: [15.7, 16.9], seed: 26 },
    ],
    { foot, top: 2.5, v: FACE, tone: 0x8e8e8e, frame: DARK, riser: 0.3 }
  );
  verandah(wall, [0.1, 17.5], {
    out: 2.75,
    edge: [2.92, 3.52],
    soffit: 2.95,
    from: FACE,
    board: WHITE,
    top: 0x9a9a9a,
    under: 0xb0b0b0,
    lamps: [2.6, 6.6, 10.6, 14.6],
  });

  // The edge leans out in three lengths, each with a fin at its end.
  b.use(WHITE);

  for (const [l, r] of [
    [0.1, 5.6],
    [5.75, 8.7],
    [8.85, 17.5],
  ] satisfies Span[])
    wall.moulding(
      [l, r],
      [
        [2.78, 2.9],
        [2.82, 2.9],
        [3.02, 3.56],
        [2.78, 3.56],
      ]
    );

  // Two blank light boxes hung over the footpath.
  for (const u of [4.8, 11.4]) {
    b.use(DARK);
    wall.block(around(u, 0.09), [2.4, 2.78], 2.1, 0.75);
    b.use(0x9a9a9a, 0x3c3c3c);

    for (const side of [-1, 1])
      wall.face(
        [
          [u + side * 0.095, 2.44, 2.05],
          [u + side * 0.095, 2.44, 0.8],
          [u + side * 0.095, 2.74, 0.8],
          [u + side * 0.095, 2.74, 2.05],
        ],
        [side, 0, 0]
      );
  }
}

const MANNERS_LENGTH = 20.01;
const MANNERS_TOP = 19;

const MANNERS_WINDOWS: Window[] = [
  { u: [1, 5.1], y: [12.95, 15.25], across: 3 },
  { u: [6.8, 12.3], y: [12.95, 15.25], across: 4 },
  { u: [14, 18.25], y: [12.95, 15.25], across: 3 },
  { u: [1, 3.6], y: [10.05, 12.8], across: 2 },
  { u: [1, 5.1], y: [8.2, 9.95], across: 3 },
  { u: [6.8, 12.3], y: [8.2, 9.95], across: 4 },
  { u: [14, 18.25], y: [8.15, 9.95], across: 3 },
  { u: [14, 18.25], y: [4.95, 7.95], across: 2, tone: 0x5c },
];

/** The box's own depth, and where it stops along the wall. */
const BOX = { out: 2.9, end: 12.1, low: 4, high: 7.8 };

function manners(b: ModelBuilder, shown: PaneBuilder, glass: Panes) {
  const wall = new Elevation(b, [-23.4, 29.1], [-9.3, 43.3]);
  const foot = (u: number) => 0.05 - 0.01 * u;

  curtain(wall, glass, [0.5, 19.1], [4.4, MANNERS_TOP], MANNERS_WINDOWS, {
    upright: [0.95, 3.1, 5.15, 6.75, 9.5, 12.35, 13.95, 16.1, 18.3],
    level: [8.05, 12.85, 15.35, 17.2],
  });
  metal(wall, [3.6, 19.1], [9.95, 12.15], FACE + 0.34);

  b.use(WHITE);

  for (const u of [
    [0, 0.5],
    [19.1, 19.55],
  ] satisfies Span[])
    wall.block(u, [4.4, MANNERS_TOP], FACE + 0.12, 0);

  wall.block([0, 19.55], [MANNERS_TOP - 0.1, 19.05], FACE + 0.16, -0.3);
  b.use(GREY);
  wall.block([19.55, MANNERS_LENGTH], [-0.6, MANNERS_TOP], FACE, 0);

  box(wall, glass);

  shops(
    wall,
    shown,
    [
      { span: [0.6, 3], seed: 7 },
      { span: [3.4, 10.4], seed: 11 },
      { span: [10.7, 13], door: [10.9, 12.8], seed: 17 },
      { span: [13.9, 18.8], door: [15.4, 16.6], seed: 29 },
    ],
    { foot, top: 2.7, v: FACE, tone: 0x868686, frame: DARK, riser: 0.45 }
  );
  b.use(GREY);
  patch(wall, [0, 19.55], [3, 4.45], FACE + 0.005);

  // The canopy under the box, whose edge leans in to its foot, in two lengths.
  b.use(0xa8a8a8);
  wall.face(
    [
      [0, 3.1, FACE],
      [BOX.end, 3.1, FACE],
      [BOX.end, 3.1, BOX.out],
      [0, 3.1, BOX.out],
    ],
    [0, -1, 0]
  );
  b.use(WHITE);

  for (const u of [
    [0, 4.7],
    [4.85, BOX.end],
  ] satisfies Span[])
    wall.moulding(u, [
      [BOX.out - 0.3, 3.05],
      [BOX.out - 0.05, 3.05],
      [BOX.out + 0.3, BOX.low],
      [BOX.out - 0.3, BOX.low],
    ]);

  // The lower one beside it, thin and grey.
  b.use(GREY);
  wall.block([13.3, 19.5], [3.62, 4.42], 1.5, FACE);
  b.use(0x808080, 0xffffff);

  for (const u of [1.8, 4.6, 7.4, 10.2])
    wall.block(around(u, 0.3), [3.05, 3.1], 1.66, 1.54);
}

/** A glass room over the footpath, with a band of the metal round its top. */
function box(wall: Elevation, glass: Panes) {
  const { b } = wall;
  const { out, end, low, high } = BOX;
  const band = 6.75;

  const sides = [
    new Elevation(b, wall.place(0, 0), wall.place(0, out)),
    new Elevation(b, wall.place(0, out), wall.place(end, out)),
    new Elevation(b, wall.place(end, out), wall.place(end, 0)),
  ];

  for (const [i, side] of sides.entries()) {
    const { length } = side;
    const across = i === 1 ? 7 : 2;
    steel(
      side,
      glass,
      { u: [0.05, length - 0.05], y: [low + 0.1, band] },
      { v: 0, grid: [across, 1], behind: 0x44, lit: 1, glow: 0x68, room: 3.5 }
    );
    b.use(WHITE);

    for (let k = 0; k <= across; k++)
      patch(
        side,
        around(0.05 + ((length - 0.1) * k) / across, 0.04),
        [low, band],
        0.02
      );

    bar(side, [0, length], [low - 0.02, low + 0.12], 0.06, -0.1);
    b.use(WHITE);
    patch(side, [0, length], [band, high], 0.05);
    bar(side, [0, length], [high - 0.05, high], 0.06, -0.3);
  }

  metal(sides[1], [0.02, end - 0.02], [band, high - 0.05], 0.09, 0.3);

  for (const [y, up] of [
    [high - 0.02, 1],
    [low, -1],
  ]) {
    b.use(up > 0 ? 0x8c8c8c : 0xa8a8a8);
    wall.face(
      [
        [0, y, 0],
        [end, y, 0],
        [end, y, out],
        [0, y, out],
      ],
      [0, up, 0]
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const shown = new PaneBuilder();
  const glass = new Panes();
  cuba(b, shown, glass);
  manners(b, shown, glass);

  return { solid: b.build(), glass: allGlass(shown, glass) };
}

export const manners75: Civic = {
  id: "manners-75",
  name: "Cookery school, 75 Manners Street and 52 Cuba Street",
  osm: 393378735,
  site: [1748772.2, 5427465.1, 4.2],
  gone: [
    // The council's canopy on Cuba Street.
    {
      outline: [
        [20.9, 21],
        [28.4, 4.3],
        [32.6, 6.2],
        [25, 23.2],
      ],
      high: 4.2,
    },
    // The box over Manners Street, and the canopies under it.
    {
      outline: [
        [-22.6, 28.3],
        [-8.4, 42.6],
        [-11.8, 46.6],
        [-26.6, 32],
      ],
      high: 8.6,
    },
  ],
  create,
};

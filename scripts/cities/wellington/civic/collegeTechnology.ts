import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  classrooms,
  DARK,
  DOWN,
  felt,
  flat,
  gableEnd,
  type Grid,
  lid,
  PANEL,
  row,
  slots,
  stand,
  vent,
  WHITE,
} from "./collegeRow";
import type { Elevation, Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The technology block at Wellington College: two long brick wings with
// workshops between them, round three sides of a small yard.
//
// The yard's glass fronts and the way in are off So technical restrictions'
// photo on Wikimedia Commons (2025). The plan, the heights of the roofs, the
// north wall's bays, the ends and the open-sided shed along the back were
// measured off the council's aerial photos and its 3D model (2022), and
// checked against its aerial photo of 2025.
//
// Guessed: what's in the dark under the shed, how far things stand out, and
// which windows are lit after dark.

const SITE = [1749107, 5425958.1, 26.2] as const;

const BOARDS = 0x5c5c5c;
const SHED = 0x949494;
const GREEN = 0x9a9a9a;
const DOORS = 0x606060;
const WOOD = 0x8a8a8a;

/** Dark frames of tall panes over pale panels, as all round the yard. */
function yardFront(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  top: number,
  seed: number
) {
  const { b } = wall;
  const parts = Math.round((r - l) / 0.62);

  b.use(DARK);
  patch(wall, [l, r], [DOWN, top + 0.2], 0);
  b.use(GREEN);

  for (let i = 0; i < parts; i++) {
    const wide = (r - l) / parts;
    patch(wall, [l + wide * i + 0.05, l + wide * (i + 1)], [0.08, 0.95], 0.03);
  }

  wall.glaze(
    glass,
    { u: [l, r], y: [1.02, top] },
    { v: 0.07, across: parts, rise: 1.15, seed, lit: 0.7 }
  );
}

/** The way in from the yard, under a roof of its own. */
function entrance(b: ModelBuilder, grid: Grid, glass: PaneBuilder) {
  const [north, south] = [-3.9, 2.9];

  lid(b, grid, flat([-22, -15.7], [north, south], 3.79, 3.5), 0.24, {
    edge: 0x505050,
  });
  lid(b, grid, flat([-22, -19.9], [-6.5, north], 3.2), 0.15);
  lid(b, grid, flat([-22, -19.9], [south, 5.4], 3.2), 0.15);

  // Its two side walls come forward, in dark boards.
  for (const [near, far] of [
    [north + 0.15, north + 1.2],
    [south - 1.2, south - 0.15],
  ] as const) {
    b.use(BOARDS);
    grid.block(b, [-22, -17.5], [near, far], [DOWN, 3.4]);
  }

  const front = grid.side(b, [-18.2, south - 1.2], [-18.2, north + 1.2]);
  const { length } = front;
  b.use(DARK);
  patch(front, [0, length], [DOWN, 3.4], 0);
  front.glaze(
    glass,
    { u: [0.05, length - 0.05], y: [0.05, 2.75] },
    { v: 0.06, across: 7, rise: 1.02, seed: 12, lit: 1, glow: 0xa0 }
  );
  b.use(GREEN);

  for (const i of [0, 1, 5, 6])
    patch(
      front,
      [0.1 + (i * length) / 7, ((i + 1) * length) / 7 - 0.05],
      [0.1, 0.9],
      0.08
    );

  for (const [from, to, seed] of [
    [north, -6.4, 14],
    [5.3, south, 16],
  ] as const)
    yardFront(
      grid.side(b, [-19.95, from], [-19.95, to]),
      glass,
      [0, Math.abs(from - to)],
      2.6,
      seed
    );
}

/** The long shed along the back, under the bank. */
function shed(b: ModelBuilder, grid: Grid) {
  const paint = { top: SHED, edge: WHITE, under: 0x6a6a6a };

  lid(b, grid, flat([-41.4, -35.4], [18.5, 22.45], 3.03), 0.12, paint);
  lid(b, grid, flat([-35.4, -9.6], [18.5, 23.15], 3.03), 0.12, paint);
  lid(b, grid, flat([-35.2, -30.8], [18.5, 20.9], 3.78), 0.75);
  b.use(WHITE);

  for (let i = 0; i < 6; i++)
    stand(b, grid, [-35.2 + i * 5.08, 23], [-0.6, 2.95], 0.06);

  // Its gate, between two braced frames.
  const gate = grid.side(b, [-9.65, 23.1], [-9.65, 18.7]);
  b.use(WOOD);

  for (const [l, r] of [
    [0.05, 1.05],
    [3.05, 4.35],
  ] as const) {
    patch(gate, [l, r], [-0.4, 2.35], 0);
    b.use(0xb8b8b8);

    for (const y of [0.05, 1.12, 2.2]) bar(gate, [l, r], [y, y + 0.1], 0.05, 0);

    for (const [from, to] of [
      [0.15, 1.12],
      [1.22, 2.2],
    ])
      gate.face(
        [
          [l, from, 0.03],
          [l + 0.12, from, 0.03],
          [r, to, 0.03],
          [r - 0.12, to, 0.03],
        ],
        [0, 0, 1]
      );
    b.use(WOOD);
  }

  b.use(DARK);
  patch(gate, [1.05, 3.05], [-0.4, 2.35], 0);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const grid = row([...SITE]);

  // The low roofs, both ways through and between the workshops.
  lid(b, grid, flat([-41.5, -20], [-9.8, -6.4], 3.1, 3.32), 0.2);
  lid(b, grid, flat([-20, -8.05], [-9.8, -6.4], 3.36), 0.25);
  lid(b, grid, flat([-41.5, -20], [5.4, 8.8], 2.92), 0.2);
  lid(
    b,
    grid,
    [
      [-20, 5.4, 2.82],
      [-8.1, 5.4, 2.82],
      [-8.1, 8.8, 3.05],
      [-20, 8.8, 3.05],
    ],
    0.22
  );
  lid(b, grid, flat([-34, -30.4], [-7, 6], 2.98), 0.1);

  for (const [near, far, y] of [
    [-9.5, -6.45, 3.36],
    [5.5, 8.55, 3],
  ] as const)
    felt(b, grid, [-22.75, -20.05], [near, far], y);

  // The higher ones.
  lid(b, grid, flat([-41.5, -9.15], [-19.8, -9.6], 4.23), 0.3);
  lid(b, grid, flat([-41.65, -33.5], [-7, 5.65], 3.88), 0.95);
  lid(b, grid, flat([-30.8, -22], [-6.65, 5.7], 4.4, 4.2), 0.26);
  lid(b, grid, flat([-41.5, -9.1], [8.6, 18.65], 3.87), 0.3);

  const over: [Span, Span, Span, Span | undefined, number][] = [
    [[-41.4, -9.65], [-9.6, -9.65], [2.9, 3.95], [3.62, 3.88], 1],
    [[-30.4, -6.6], [-30.4, 5.65], [2.9, 4.15], [3.82, 4.1], 2],
    [[-22.4, 5.65], [-22.4, -6.6], [2.8, 4], undefined, 3],
    [[-22.4, -6.55], [-30.4, -6.55], [2.8, 4.15], undefined, 4],
    [[-30.4, 5.6], [-22.4, 5.6], [2.7, 4.15], undefined, 5],
    [[-9.6, 8.7], [-41.4, 8.7], [2.7, 3.6], undefined, 6],
  ];

  for (const [from, to, tall, panes, seed] of over) {
    const wall = grid.side(b, from, to);
    b.use(WHITE);
    patch(wall, [0, wall.length], tall, 0);

    if (panes)
      slots(wall, [0.1, wall.length - 0.1], panes, 1.53, 1.15, 300 + seed * 9);
  }

  for (const u of [-29, -27.5, -26])
    lid(b, grid, flat([u, u + 0.8], [5.75, 6.3], 3.75), 0.75);

  vent(b, grid, [-40.4, 16.4], 3.87, { radius: 0.45, tall: 0.5 });

  classrooms(grid.side(b, [-9.6, -18.95], [-41.4, -18.95]), glass, {
    from: -9.6,
    bays: [
      { at: [-12.2, -15.2] },
      { at: [-26.1, -28.9] },
      { at: [-30.75, -32.8], kind: "door" },
      { at: [-33.2, -35.2] },
      { at: [-36.7, -39.5], kind: "tall" },
    ],
    benches: [
      [-12.5, -15],
      [-15.5, -19.3],
      [-21.8, -25.8],
    ],
    eaves: 3.93,
    seed: 20,
  });

  // The east ends of the two wings.
  const north = grid.side(b, [-9.6, -9.7], [-9.6, -18.95]);
  gableEnd(north, [3.95, 3.95]);
  b.use(DARK);
  patch(north, [0.1, 1.45], [0.2, 3.25], 0.02);
  b.use(WHITE);
  patch(north, [0, north.length], [3.3, 3.95], 0.03);
  bar(north, [1.6, 5.2], [0.36, 0.46], 0.42, 0);

  const south = grid.side(b, [-9.5, 18], [-9.5, 8.7]);
  gableEnd(south, [3.6, 3.6]);
  b.use(WHITE);
  patch(south, [0, south.length], [3.35, 3.6], 0.03);

  const back = grid.side(b, [-41.4, 18], [-9.5, 18]);
  gableEnd(back, [3.6, 3.6]);

  for (const u of [2.5, 9, 15.5, 22, 28])
    back.glaze(
      glass,
      { u: [u, u + 2.6], y: [1.1, 2.5] },
      { v: 0.06, across: 3, seed: 40 + u }
    );

  // Round the yard: the two ways through, and the entrance.
  const left = grid.side(b, [-8.15, 5.65], [-20, 5.65]);
  b.use(PANEL);
  patch(left, [0, left.length], [DOWN, 2.7], 0);
  b.use(WHITE);
  patch(left, [0.1, 2.65], [0.55, 2.6], 0.02);
  yardFront(left, glass, [2.7, 11.8], 2.55, 50);

  const right = grid.side(b, [-20, -6.75], [-8.1, -6.75]);
  b.use(PANEL);
  patch(right, [0, right.length], [DOWN, 3.15], 0);
  yardFront(right, glass, [0.1, 9.4], 2.75, 60);
  b.use(DARK);
  patch(right, [10.3, 11.7], [0, 2.3], 0.03);

  const end = grid.side(b, [-8.15, 8.65], [-8.15, 5.65]);
  b.use(WHITE);
  patch(end, [0, 3], [DOWN, 2.9], 0);
  b.use(DOORS);
  patch(end, [0.1, 2.85], [0.1, 2.35], 0.03);

  // The other end is dark: a door into the covered way.
  const way = grid.side(b, [-8.1, -6.75], [-8.1, -9.7]);
  b.use(PANEL);
  patch(way, [0, 2.95], [DOWN, 3.15], 0);
  way.glaze(
    glass,
    { u: [0.45, 2.45], y: [0, 2.4] },
    { v: 0.07, across: 2, seed: 70 }
  );

  entrance(b, grid, glass);
  shed(b, grid);

  return { solid: b.build(), glass: glass.build() };
}

export const collegeTechnology: Civic = {
  id: "college-technology",
  name: "Wellington College, Technology Block",
  osm: 640751211,
  site: [...SITE],
  instead: "building",
  create,
};

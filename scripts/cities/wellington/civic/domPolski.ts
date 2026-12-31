import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { flank } from "./courtenayParts";
import { moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { PROUD, shopWindow } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { PaneBuilder } from "./shapes";
import { shade } from "./upperCubaParts";
import type { Civic } from "./types";

// Dom Polski, the Polish Association's house on the corner of Rhodes Street:
// white plaster with a rounded corner, long low windows and bands of ribs.
//
// The council's block is behind the two fronts. They're off the Association's
// own photos of the building and its sign (polishcommunity.org.nz, no date), and
// the council's aerial photos (2022), which gave the sizes and the long side.
//
// Guessed: the first window round the corner on the top floor. The way in is
// less deep than it is in life, and the garage's own signs are left off.

/** Its corners: up Riddiford Street, round, and along Rhodes Street. */
const NORTH: Place = [-14.3, -4.1];
const CORNER: Place = [-11.95, 7.37];
const EAST: Place = [20.3, 0.6];

const WALL = 0xbcbcbc;
const TRIM = 0xc8c8c8;

/** The bands the windows are in, a little darker. */
const BAND = 0xaeaeae;
const DARK = 0x4c4c4c;

/** The walls stand this much out from the bands the windows are in. */
const STEP = 0.07;

const TOP = 11.78;
const LOW = 8.6;
const FOOT = -0.9;
const SOFFIT = 3.4;

/** The two bands of windows round the tall part. */
const UPPER: Span = [9.15, 10.55];
const MIDDLE: Span = [6.1, 7.2];

/** The tall part ends here along Rhodes Street. */
const TALL = 10.8;

/** Half the corner's turn, in this many flat lengths. */
const RADIUS = 0.95;
const STEPS = 6;

/** One of its windows: where its uprights are, and which lights have a rail. */
interface Window {
  u: Span;
  y: Span;
  stiles: readonly number[];
  rails?: readonly number[];
}

function casement(
  wall: Elevation,
  glass: PaneBuilder,
  { u, y, stiles, rails = [] }: Window,
  seed: number
) {
  const { b } = wall;
  const v = -0.12;
  wall.glaze(glass, { u, y }, { v, across: 1, lit: 0.45, glow: 0x80, seed });
  b.use(TRIM);
  const edges = [u[0], ...stiles, u[1]];

  edges.forEach((at, i) =>
    patch(
      wall,
      i === 0
        ? [at, at + 0.07]
        : i === edges.length - 1
          ? [at - 0.07, at]
          : around(at, 0.045),
      y,
      v + 0.03
    )
  );
  patch(wall, u, [y[0], y[0] + 0.08], v + 0.034);
  patch(wall, u, [y[1] - 0.06, y[1]], v + 0.034);

  for (const i of rails)
    patch(
      wall,
      [edges[i], edges[i + 1]],
      around((y[0] + y[1]) / 2, 0.035),
      v + 0.026
    );

  wall.block([u[0] - 0.05, u[1] + 0.05], [y[0] - 0.05, y[0]], 0.08);
}

/** Fine ribs along the top and foot of a band, between its windows. */
function ribs(wall: Elevation, spans: readonly Span[], [low, high]: Span) {
  wall.b.use(shade(WALL, 0.74));

  for (const span of spans)
    for (let i = 0; i < 5; i++)
      for (const y of [low + 0.05 + i * 0.075, high - 0.08 - i * 0.075])
        patch(wall, span, [y, y + 0.03], 0.006);
}

/** The walls over and under a band, standing out from it. */
function steps(wall: Elevation, span: Span, heights: readonly Span[]) {
  wall.b.use(WALL);

  for (const y of heights) wall.block(span, y, STEP);
}

/** Between some windows, along a wall. */
const between = ([l, r]: Span, windows: readonly Window[]): Span[] => {
  const cuts = windows.map(({ u }) => u);
  const from = [l, ...cuts.map(([, end]) => end)];
  const to = [...cuts.map(([start]) => start), r];

  return from.map((u, i): Span => [u + 0.05, to[i] - 0.05]);
};

/** The line of the two fronts and what's round the corner between them. */
function outline(): Place[] {
  const [north, corner, east] = moved([NORTH, CORNER, EAST], PROUD);

  const towards = ([x, z]: Place): Place => {
    const [dx, dz] = [x - corner[0], z - corner[1]];
    const k = RADIUS / Math.hypot(dx, dz);

    return [dx * k, dz * k];
  };

  const [p, q] = [towards(north), towards(east)];

  // The two streets meet square, near enough.
  const arc = Array.from({ length: STEPS + 1 }, (_, i): Place => {
    const turn = (i / STEPS) * (Math.PI / 2);
    const [m, n] = [1 - Math.sin(turn), 1 - Math.cos(turn)];

    return [corner[0] + p[0] * m + q[0] * n, corner[1] + p[1] * m + q[1] * n];
  });

  return [north, ...arc, east];
}

const RIDDIFORD_UPPER: readonly Window[] = [
  { u: [2.9, 5.15], y: [9.25, 10.5], stiles: [3.33, 4.65] },
  { u: [6.45, 10.45], y: [9.25, 10.5], stiles: [6.95, 7.55, 9.25, 9.85] },
];

const RIDDIFORD_MIDDLE: readonly Window[] = [
  { u: [2.9, 5.15], y: [6.15, 7.15], stiles: [3.4, 4.65], rails: [0, 1, 2] },
  {
    u: [6.45, 10.45],
    y: [6.15, 7.15],
    stiles: [6.95, 8.2, 8.7, 9.95],
    rails: [0, 1, 2, 3, 4],
  },
];

function riddiford(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  // A blind niche, the way in, and a boarded window.
  const niche: Opening = { u: [0.4, 2.1], y: [FOOT, 2.95] };
  const way: Opening = { u: [2.5, 5.45], y: [FOOT, 3.3] };
  const boarded: Opening = { u: [6.45, 10.45], y: [1.85, 3.05] };

  b.use(BAND);
  wall.skin(
    [0, length],
    [SOFFIT, TOP - 0.6],
    0,
    [...RIDDIFORD_UPPER, ...RIDDIFORD_MIDDLE].map(({ u, y }) => ({ u, y })),
    -0.24
  );
  b.use(WALL);
  wall.skin([0, length], [FOOT, SOFFIT], 0, [niche, way, boarded], -0.24);
  [...RIDDIFORD_UPPER, ...RIDDIFORD_MIDDLE].forEach((hole, i) =>
    casement(wall, glass, hole, 257 + i * 5)
  );

  b.use(shade(WALL, 0.93));
  patch(wall, niche.u, niche.y, -0.16);
  patch(wall, way.u, way.y, -0.24);
  b.use(0xa8a8a8);
  patch(wall, boarded.u, boarded.y, -0.06);
  b.use(shade(WALL, 0.85));
  patch(wall, around(8.45, 0.015), boarded.y, -0.05);

  // Dark lights over the way in, and its two doors.
  const doors: Opening = { u: [4.2, 5.4], y: [-0.02, 2.3] };
  wall.glaze(glass, { u: way.u, y: [2.42, 3.3] }, { v: -0.18, lit: 1 });
  wall.glaze(glass, doors, { v: -0.17, lit: 1, across: 2, glow: 0x90 });
  b.use(0x8c8c8c);

  for (const u of [
    [4.2, 4.3],
    [4.74, 4.86],
    [5.3, 5.4],
  ] satisfies Span[])
    patch(wall, u, doors.y, -0.14);

  for (const y of [
    [0, 0.3],
    [0.95, 1.08],
    [2.2, 2.42],
  ] satisfies Span[])
    patch(wall, doors.u, y, -0.136);
  b.use(0x808080, 0xffffff);
  wall.block(around(3.4, 0.1), [3.2, 3.3], -0.02, -0.2, "hung");

  // The plain strip at its left end, with two round vents.
  steps(wall, [0, 2.3], [[SOFFIT, TOP - 0.6]]);

  for (const y of [6.62, 9.98]) {
    b.use(0x525252);
    wall.disc(1.25, y, 0.33, STEP + 0.01, { sides: 14 });
    b.use(TRIM);

    for (const up of [-0.24, -0.12, 0, 0.12, 0.24])
      patch(
        wall,
        around(1.25, Math.sqrt(0.33 ** 2 - up ** 2) - 0.01),
        around(y + up, 0.034),
        STEP + 0.03
      );
  }

  // The walls between the bands, and two long panels that stand further out.
  const rest: Span = [2.3, length + 0.02];
  steps(wall, rest, [
    [UPPER[1], TOP - 0.6],
    [MIDDLE[1], UPPER[0]],
    [SOFFIT, MIDDLE[0]],
  ]);
  wall.block([2.3, 10.35], [7.5, UPPER[0]], 0.2, STEP);
  wall.block([2.2, 10.35], [SOFFIT, 4.8], 0.16, STEP);
  ribs(wall, between(rest, RIDDIFORD_UPPER), UPPER);
  ribs(wall, between(rest, RIDDIFORD_MIDDLE), MIDDLE);
  ribs(
    wall,
    [
      [5.6, 6.4],
      [10.5, length],
    ],
    [1.85, 3.05]
  );

  b.use(0x484848);
  wall.letters("DOM POLSKI", [6.15, 5.52, STEP + 0.03], 0.37, {
    weight: 0.15,
    depth: 0.04,
    font: "slab",
  });
  wall.letters("POLISH ASSOC.", [6, 5.1, STEP + 0.03], 0.24, {
    weight: 0.15,
    depth: 0.03,
    font: "slab",
  });
}

function corner(walls: readonly Elevation[]) {
  for (const wall of walls) {
    const { b, length } = wall;

    // A hair past each end, so the steps in it have no gaps between them.
    const span: Span = [-0.012, length + 0.012];
    b.use(WALL);
    patch(wall, [0, length], [FOOT, SOFFIT], 0);
    b.use(BAND);
    patch(wall, [0, length], UPPER, 0);
    patch(wall, [0, length], MIDDLE, 0);
    steps(wall, span, [
      [UPPER[1], TOP - 0.6],
      [MIDDLE[1], UPPER[0]],
      [SOFFIT, MIDDLE[0]],
    ]);
    ribs(wall, [[0, length]], UPPER);
    ribs(wall, [[0, length]], MIDDLE);
    ribs(wall, [[0, length]], [1.85, 3.05]);
  }
}

/** A window of three lights, the outer two in halves. */
const three = (u: number, y: Span, rails = [0, 2]): Window => ({
  u: [u, u + 2.25],
  y,
  stiles: [u + 0.52, u + 1.72],
  rails,
});

/** Along Rhodes Street, `k` m being where the drawing's own zero is. */
function rhodes(wall: Elevation, glass: PaneBuilder, k: number) {
  const { b, length } = wall;
  const tall = TALL - k;
  const at = (u: Span): Span => [u[0] - k, u[1] - k];
  const ground = (u: number) => 0.06 + 0.012 * u;

  const upper: Window[] = [
    { u: at([1.1, 2.3]), y: [9.25, 10.5], stiles: [1.7 - k] },
    { u: at([4.1, 4.75]), y: [9.35, 10.5], stiles: [] },
    { ...three(6.4 - k, [9.4, 10.5], []) },
  ];

  const middle = [three(0.75 - k, [6.15, 7.15]), three(6.4 - k, [6.15, 7.15])];

  const low = [11.15, 16.1, 20.5, 24.6, 29.1].map((u) =>
    three(u - k, [5.75, 6.75])
  );

  const shop: Opening = { u: at([0.85, 4.95]), y: [0.35, 3.5] };

  const shutters: Opening[] = [
    { u: at([5.35, 9.6]), y: [ground(7), 3.5] },
    { u: at([10.25, 14.45]), y: [ground(12), 3.15] },
    { u: at([14.95, 19.2]), y: [ground(17), 3.15] },
  ];

  const steel: Opening[] = [
    { u: at([20.2, 23.35]), y: [2.5, 3.9] },
    { u: at([24, 27.2]), y: [2.5, 3.9] },
  ];

  const door: Opening = { u: at([28.3, 29.9]), y: [ground(29) + 0.1, 3.85] };
  const windows = [...upper, ...middle, ...low];

  // The low part's wall, and the tall part's over it.
  b.use(WALL);
  wall.skin(
    [0, length],
    [FOOT, LOW - 0.1],
    0,
    [
      shop,
      ...shutters,
      ...steel,
      door,
      ...[...middle, ...low].map(({ u, y }) => ({ u, y })),
    ],
    -0.24
  );
  wall.skin(
    [0, tall],
    [LOW - 0.1, TOP - 0.6],
    0,
    upper.map(({ u, y }) => ({ u, y })),
    -0.24
  );
  flank(wall, tall, 1, [LOW - 0.1, TOP - 0.6], 0, -PROUD);
  flank(wall, length, 1, [FOOT, LOW - 0.1], 0, -PROUD);
  windows.forEach((hole, i) => casement(wall, glass, hole, 300 + i * 7));

  steps(
    wall,
    [-0.012, tall],
    [
      [UPPER[1], TOP - 0.6],
      [MIDDLE[1], UPPER[0]],
    ]
  );
  ribs(wall, between([0, tall - 0.9], upper), UPPER);
  ribs(wall, between([0, tall - 0.9], middle), MIDDLE);

  // The shop, the roller doors, and the steel windows of the workshop.
  shopWindow(wall, glass, shop, {
    v: -0.15,
    frame: 0x9c9c9c,
    across: 4,
    show: "nothing",
    seed: 24,
  });
  b.use(0x9c9c9c);

  for (const y of [1.45, 2.5]) patch(wall, shop.u, around(y, 0.035), -0.115);

  for (const shutter of shutters) {
    b.use(DARK);
    patch(wall, shutter.u, shutter.y, -0.16);
    boards(wall, shutter.y, () => shutter.u, {
      paint: 0x5e5e5e,
      every: 0.26,
      v: -0.15,
    });
  }

  for (const [i, hole] of steel.entries()) {
    wall.glaze(glass, hole, { v: -0.12, across: 1, lit: 0.5, seed: 70 + i });
    b.use(TRIM);

    for (let n = 0; n <= 5; n++)
      patch(
        wall,
        around(hole.u[0] + ((hole.u[1] - hole.u[0]) * n) / 5, 0.05),
        hole.y,
        -0.09
      );

    for (const y of [2.54, 3.5, 3.86])
      patch(wall, hole.u, around(y, 0.045), -0.086);
  }

  b.use(0x565656);
  patch(wall, door.u, [door.y[0], 3], -0.16);
  wall.glaze(glass, { u: door.u, y: [3.15, door.y[1]] }, { v: -0.14 });
  b.use(TRIM);
  patch(wall, door.u, [3, 3.15], -0.12);

  // Rainwater pipes, the tall part's from a head at its parapet.
  b.use(shade(WALL, 0.92));

  for (const [u, high] of [
    [9.75, TOP + 0.3],
    [19.7, LOW],
    [22.95, LOW + 0.5],
    [27.55, LOW],
  ])
    wall.block(around(u - k, 0.05), [u < 10 ? 7.3 : 4.2, high], 0.16, 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const line = outline();
  const walls = line.slice(1).map((end, i) => new Elevation(b, line[i], end));
  const [first, last] = [walls[0], walls[walls.length - 1]];

  // How far along Rhodes Street the round corner ends, on the drawing.
  const k = 32.6 - last.length;
  riddiford(first, glass);
  corner(walls.slice(1, -1));
  rhodes(last, glass, k);

  // Its parapet, round the corner to the end of the tall part.
  for (const wall of walls) {
    const end = wall === last ? TALL - k : wall.length;
    const lap = wall === first || wall === last ? 0 : 0.012;
    crown(
      wall,
      [
        [-lap, TOP],
        [end + lap, TOP],
      ],
      TOP - 0.62,
      [STEP, -0.5],
      { tone: WALL, cap: TRIM, lip: 0.01 }
    );
  }

  crown(
    last,
    [
      [TALL - k, LOW],
      [last.length, LOW],
    ],
    LOW - 0.12,
    [0.01, -0.45],
    { tone: WALL, cap: TRIM, lip: 0.02 }
  );
  b.use(WALL);
  flank(first, 0, -1, [FOOT, TOP - 0.6], STEP, -PROUD);

  return { solid: b.build(), glass: glass.build() };
}

export const domPolski: Civic = {
  id: "dom-polski",
  name: "Dom Polski",
  osm: 553203534,
  site: [1749066.9, 5424570.2, 29],
  create,
};

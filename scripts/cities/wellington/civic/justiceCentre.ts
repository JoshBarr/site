import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { fin, hung, lamps, lobby } from "./aitkenParts";
import { sheet } from "./bowenParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Justice Centre, wrapped round the back of the Thistle Inn: two wings of
// grey panels, one on each street, each window crossed by a pale bar and a
// post that changes sides from floor to floor. Between them, behind the inn,
// are a glass corner, a pale stair tower and a dark wall.
//
// The windows, bars, posts and the glass top floor were measured off the
// council's aerial photos of 2022. How they stand out and what the corner by
// the inn is made of are off the architects' picture of it (about 2009) and
// Canley's photo of the inn (2019). The old tower next door isn't part of it.
//
// Guessed: the glass at the street, which is under verandahs, and the side to
// the lane at the west.

const SOUTH_WEST: Place = [-32.1, 21.1];
const SOUTH_EAST: Place = [30.9, 24.4];
const EAST_LOW: Place = [54.7, 11];
const EAST_END: Place = [56.7, -27];

const PANEL = 0x6e6e6e;
const PIER = 0x8a8a8a;
const BARS = 0xc0c0c0;
const DARK = 0x464646;
const TOWER = 0xacacac;
const JOINT = 0x8e8e8e;
const EDGE = 0xa8a8a8;
const LOUVRE = 0x565656;

/** How far the panels stand out over the glass. */
const SKIN = 0.22;

const STOREY = 3.36;
const WIDE = 3.82;

/** The heads of the four floors both wings share, from the lowest. */
const HEADS = [8.75, 12.1, 15.5, 18.8];
const TALL = 2.5;

interface Window {
  u: number;
  wide: number;
  head: number;
  tall: number;
  /** Its post's place across it, and its bar's down from the head. */
  post: number;
  drop: number;
}

/** Panels with windows cut in them, each with its bar and post. */
function wing(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  height: Span,
  windows: readonly Window[],
  seed: number
) {
  const { b } = wall;

  const holes = windows.map(({ u, wide, head, tall }): Opening => ({
    u: [u, u + wide],
    y: [head - tall, head],
  }));

  b.use(PANEL);
  wall.skin(span, height, SKIN, holes, 0.02);
  ends(wall, span, height, SKIN);

  windows.forEach(({ u, wide, head, tall, post, drop }, i) => {
    hung(wall, glass, [u, u + wide], [head - tall, head], 1, {
      v: 0.1,
      panes: 3,
      lit: 0.36,
      behind: 0x38,
      seed: seed + i * 3,
    });
    b.use(BARS);
    patch(wall, [u, u + wide], [head - drop - 0.32, head - drop + 0.28], 0.15);
    fin(wall, u + wide * post, [head - drop - 0.95, head], {
      wide: 0.24,
      v: 0.34,
      back: 0.1,
    });
  });
}

/** The shared floors: the posts step from one side to the other going up. */
const grid = (starts: readonly number[], wide = WIDE): Window[] =>
  HEADS.flatMap((head, k) =>
    starts.map((u, i) => ({
      u,
      wide: i === starts.length - 1 ? wide : WIDE,
      head,
      tall: TALL,
      post: (i + k) % 2 ? 0.67 : 0.33,
      drop: 1.2,
    }))
  );

/** A glass top floor under a roof that reaches out over it. */
function topFloor(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  posts: readonly number[],
  top: number
) {
  const { b } = wall;

  hung(wall, glass, [l, r], [21.2, 23.4], 1, {
    v: 0.08,
    panes: Math.round((r - l) / 1.7),
    room: 3,
    lit: 0.4,
    seed: 61 + l,
  });
  b.use(PANEL);
  bar(wall, [l, r], [20.6, 21.2], SKIN, 0);
  b.use(EDGE);
  wall.block([l, r + 0.4], [23.4, top + 0.06], 0.9);

  for (const u of posts)
    fin(wall, u, [21, 23.5], { wide: 0.26, v: 0.62, back: 0.05 });
}

function south(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, SOUTH_WEST, SOUTH_EAST);
  const { length } = wall;
  const step = 22.25;
  const starts = Array.from({ length: 11 }, (_, i) => 1.55 + i * 5.255);

  const high: Window[] = [0, 1, 2, 3].map((i) => ({
    u: starts[i],
    wide: WIDE,
    head: 23.9,
    tall: 4.1,
    post: i % 2 ? 0.67 : 0.33,
    drop: 2.9,
  }));

  wing(wall, glass, [0, length], [5.4, 20.6], grid(starts, 5.6), 3);
  wing(wall, glass, [0, step], [20.6, 26.25], high, 7);

  // Louvres over the tall windows at the west end.
  b.use(LOUVRE);

  for (const { u } of high)
    patch(wall, [u, u + WIDE], [23.95, 25.4], SKIN + 0.02);

  b.use(EDGE);
  bar(wall, [0, step], [26.05, 26.3], SKIN + 0.08);
  topFloor(
    wall,
    glass,
    [step, length],
    [27.2, 32.4, 37.7, 43, 48.2, 53.5, 60.9],
    24.15
  );

  // Paler piers at the street, and glass between them down to a dark foot.
  b.use(PIER);
  const piers = [0, ...starts.slice(1).map((u) => u - 1.44), length - 3.4];

  piers.forEach((u, i) =>
    wall.block(
      [u, i === 0 ? 1.5 : i === piers.length - 1 ? length : u + 1.4],
      [-5, 5.4],
      SKIN
    )
  );

  piers.slice(1).forEach((r, i) => {
    const l = i ? piers[i] + 1.4 : 1.5;
    const sill = i < 3 ? 1.4 : 0;

    lobby(wall, glass, [l, r], [sill, 5.3], { pane: 2, rise: 2.6, v: 0.12 });
    b.use(0x3c3c3c, i % 3 ? 0x5a5a5a : 0x161616);
    patch(wall, [l, r], [sill, 5.4], 0.04);
    b.use(LOUVRE);
    patch(wall, [l, r], [-5, sill], 0.14);
  });

  // The verandah's edge, and its lamps.
  const edge = new Elevation(b, [-11.1, 24.6], [32.7, 26.9]);
  b.use(EDGE);
  edge.block([-0.1, edge.length], [3.08, 3.46], 0, -0.9);
  lamps(b, [-9, 23.7], [30, 25.7], 3.16, 4, 0.2);
}

function east(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, EAST_LOW, EAST_END);
  const { length } = wall;
  const from = 5.1;
  const starts = [2.3, 8.2, 14, 19.8, 25.6].map((u) => u + from);

  const windows = grid(starts, 4.4).map((window) => ({
    ...window,
    wide: 4.4,
    post: 1 - window.post,
  }));

  wing(wall, glass, [from, length], [5.4, 20.6], windows, 11);
  topFloor(
    wall,
    glass,
    [from, length],
    [0.9, 7.5, 13.3, 19.2, 25, 30.8].map((u) => u + from),
    24.3
  );

  // By the inn it's lower, with one window over the verandah.
  b.use(PIER);
  wall.skin([0, from + 6], [2.05, 5.4], 0.12, [
    { u: [0.8, 4], y: [2.6, 5] },
    { u: [6.2, 10], y: [2.4, 5] },
  ]);
  b.use(0x3a3a3a, 0x262626);
  patch(wall, [0.8, 4], [2.6, 5], 0.03);
  patch(wall, [6.2, 10], [2.4, 5], 0.03);

  // Ribs in a band along the rest.
  b.use(LOUVRE);
  patch(wall, [0, length], [1.95, 3.4], 0.03);
  patch(wall, [from + 6, length], [3.4, 5.4], 0.08);
  b.use(PIER);

  for (let u = from + 6.2; u < length; u += 0.55)
    fin(wall, u, [3.4, 5.4], { wide: 0.16, v: 0.24, back: 0.08 });

  // Shops up the hill, behind glass, under two thin roofs.
  const count = 8;

  for (let i = 0; i < count; i++) {
    const [l, r] = [(length * i) / count, (length * (i + 1)) / count];
    const foot = -4.3 + (4.5 * i) / count;

    lobby(wall, glass, [l + 0.5, r - 0.1], [foot + 0.4, 1.95], {
      pane: 1.6,
      v: 0.12,
    });
    b.use(0x3e3e3e, i % 3 === 1 ? 0x181818 : 0x5a5a5a);
    patch(wall, [l, r], [-6, 1.95], 0.04);
    b.use(PIER);
    fin(wall, l + 0.25, [-6, 1.95], { wide: 0.6, v: SKIN });
    b.use(LOUVRE);
    patch(wall, [l, r], [-6, foot + 0.4], 0.14);
  }

  b.use(EDGE);
  wall.block([0.4, length], [1.86, 2.14], 2.05, 1.85);
  wall.block([12, length], [3.22, 3.5], 2.55, 2.35);
  lamps(b, wall.place(2, 1.2), wall.place(length - 1, 1.2), 1.96, 4, 0.2);
}

/** Behind the inn: glass, a pale stair tower with slots, and a dark wall. */
function corner(b: ModelBuilder, glass: PaneBuilder) {
  const lit = new Elevation(b, SOUTH_EAST, [31.3, 16.8]);
  const stair = new Elevation(b, [31.9, 16.8], [32.3, 8.8]);
  const back = new Elevation(b, [32.3, 8.8], [49.6, 9.7]);
  const end = new Elevation(b, [49.6, 9.7], [49.8, 5.6]);

  b.use(PANEL);
  patch(lit, [0, 1.3], [-5, 24.2], 0.05);
  hung(lit, glass, [1.3, lit.length], [4.6, 24.2], 6, {
    v: 0.12,
    panes: 4,
    room: 2,
    lit: 0.5,
    wall: 0.3,
    seed: 5,
  });
  b.use(EDGE);

  for (let k = 0; k <= 6; k++) {
    const y = 4.6 + 3.27 * k;

    for (const rise of [0, 0.9])
      patch(lit, [1.3, lit.length], [y + rise, y + rise + 0.1], 0.15);
  }

  b.use(TOWER);
  patch(stair, [0, stair.length], [6.8, 24.7], 0.05);
  b.use(DARK);
  patch(stair, [0, stair.length], [-5, 6.8], 0.05);
  b.use(JOINT);

  for (let y = 8.2; y < 24.5; y += 1.12)
    patch(stair, [0, stair.length], [y - 0.015, y + 0.015], 0.06);

  b.use(0x343434, 0x4a4a4a);

  for (const y of HEADS.map((head) => head - 0.95).concat(21.1))
    patch(stair, [0.1, 2.4], [y - 0.05, y + 0.65], 0.07);

  // A pale blade leans up the seam between the tower and the dark wall.
  b.use(BARS);
  back.shape(
    [
      [0.1, 5.2],
      [0.7, 5.2],
      [1.5, 20.6],
      [0.9, 20.6],
    ],
    0.32
  );

  b.use(DARK);
  patch(back, [0, back.length], [-5, 21], 0.04);
  patch(end, [0, end.length], [5.3, 21], 0.04);

  for (const [k, head] of HEADS.entries()) {
    const [low, high] = [head - 2.4, head - 0.7];

    for (const [l, r] of [
      [2.2, 3.6],
      [6.6, 8.1],
      [8.9, 13.3],
    ]) {
      b.use(0x343434, (k + Math.round(l)) % 3 ? 0x0c0c0c : 0x5a5a5a);
      patch(back, [l, r], [low, high], 0.06);
      b.use(LOUVRE);
      patch(back, [l, r], [low - 0.06, low], 0.08);
    }

    b.use(0x343434, k === 1 ? 0x5a5a5a : 0x0c0c0c);
    patch(end, [0.5, 2.7], [low, high], 0.06);
    b.use(PIER);
    patch(back, [13.4, 14.7], [low, high], 0.07);
  }

  // Lines between its panels, and a pale coping.
  b.use(0x525252);

  for (let u = 2.9; u < back.length; u += 2.9)
    patch(back, [u - 0.02, u + 0.02], [5, 20.4], 0.05);
  b.use(EDGE);
  bar(back, [0.9, back.length + 0.12], [20.5, 21.12], 0.14, -0.3);
  bar(end, [0, end.length], [20.5, 21.12], 0.14, -0.3);

  // Over it, set well back, the glass top floor goes round.
  const top = new Elevation(b, [32.6, 4.7], [55, 5.9]);
  hung(top, glass, [0, top.length], [21, 23.8], 1, {
    v: 0.12,
    panes: 13,
    lit: 0.4,
    seed: 77,
  });
  b.use(EDGE);
  bar(top, [0, top.length + 0.8], [23.7, 24.36], 0.7);

  for (const u of [4.6, 8.7, 12.8, 17, 21.4])
    fin(top, u, [21, 23.8], { wide: 0.26, v: 0.5, back: 0.05 });
}

/** The lane at the west, and the glass over the court inside. */
function rest(b: ModelBuilder, glass: PaneBuilder) {
  const lane = new Elevation(b, [-30, -19.3], [-30.7, -6.4]);
  hung(lane, glass, [0.2, lane.length], [0.7, 24.2], 7, {
    v: 0.1,
    panes: 9,
    wall: 0.36,
    lit: 0.36,
    seed: 15,
  });
  b.use(EDGE);

  for (let k = 0; k <= 7; k++)
    patch(lane, [0.2, lane.length], [0.6 + STOREY * k, 0.8 + STOREY * k], 0.13);

  const side = new Elevation(b, [-30.7, -6.4], [-32.1, 20.5]);
  b.use(PIER);
  patch(side, [0, side.length], [-5, 26.3], 0.04);
  b.use(0x363636, 0x101010);

  for (const head of [...HEADS, 22.2])
    patch(side, [0.8, 9.6], [head - 1.6, head - 0.3], 0.06);

  const slope = (x: number, z: number) => {
    const t = Math.min(Math.max((-6.2 - z) / 8.6, 0), 1);

    return 24.16 + t * 2.1 + (x / 30) * 0.18;
  };

  const court: Place[] = [
    [-8.8, -6],
    [30.6, -4.4],
    [31, -13],
    [-8.4, -14.6],
  ];

  const at = ([x, z]: Place, up: number): [number, number, number] => [
    x,
    slope(x, z) + up,
    z,
  ];

  const [p, q, r, s] = court;
  b.use(0x4a4a4a, 0x2a2a2a);
  b.quad([10, 0, -10], at(p, 0.12), at(q, 0.12), at(r, 0.12), at(s, 0.12));
  b.use(PIER);

  const between = (from: Place, to: Place, t: number): Place => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
  ];

  for (let i = 0; i <= 14; i++) {
    const [low, high] = [between(p, q, i / 14), between(s, r, i / 14)];
    b.quad(
      [10, 0, -10],
      at([low[0] - 0.07, low[1]], 0.2),
      at([low[0] + 0.07, low[1]], 0.2),
      at([high[0] + 0.07, high[1]], 0.2),
      at([high[0] - 0.07, high[1]], 0.2)
    );
  }

  for (let i = 1; i < 5; i++) {
    const [from, to] = [between(p, s, i / 5), between(q, r, i / 5)];
    b.quad(
      [10, 0, -10],
      at([from[0], from[1] - 0.06], 0.18),
      at([to[0], to[1] - 0.06], 0.18),
      at([to[0], to[1] + 0.06], 0.18),
      at([from[0], from[1] + 0.06], 0.18)
    );
  }

  // Pale edges to the roof on the Mulgrave Street side.
  b.use(EDGE);
  sheet(
    b,
    [
      [55, 5.4],
      [56.2, 5.5],
      [58, -27],
      [56.8, -27.1],
    ],
    24.4,
    "up"
  );
}

export const justiceCentre: Civic = {
  id: "justice-centre",
  name: "Justice Centre",
  osm: 355461806,
  site: [1748999.2, 5428909.2, 10],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    south(b, glass);
    east(b, glass);
    corner(b, glass);
    rest(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

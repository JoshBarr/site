import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { CLEAR, pane, room } from "./havanaBar";
import { prop, sash } from "./shopParts";
import { PaneBuilder } from "./shapes";
import { joints, patch } from "./southParts";
import type { Civic } from "./types";

// Seven timber shops of 1903 with homes over them, on the wedge of land at the
// top of Riddiford Street: boards, white piers that curl out under each
// parapet, and one long iron verandah.
//
// The front's off Alixun's photos of April 2025 on Panoramax, and where its
// windows and piers are is off the council's aerial photos of 2022, as is all
// of the side on Adelaide Road.
//
// Guessed: the shopfronts, which are in the verandah's shade in every photo,
// what's in the shops, and the narrow end. The signs are left blank.

const PIER = 0xc2c2c2;
const COPING = 0xb8b8b8;
const CORNICE = 0x474747;
const DARK = 0x454545;
const FOOT = -1.9;
/** Where the verandah's iron meets the wall, and its outer edge. */

const [HIGH, LOW] = [4.3, 3.62];
const REACH = 3.3;
const FLOOR = -0.62;

const around = (at: number, half: number): Span => [at - half, at + half];

interface Unit {
  u: Span;
  /** Its two windows, and the top of them. */
  sashes: Span;
  head: number;
  cornice: number;
  top: number;
  boards: number;
  frame: number;
  iron: number;
  /** Where its shop's door is, and the way up to its home if it's here. */
  door: number;
  stairs?: number;
  /** Where its glass stops short, and how deep the shop is there. */
  end?: number;
  deep?: number;
  dress: number;
  glow: number;
}

const UNITS: Unit[] = [
  {
    u: [0.1, 5.2],
    sashes: [1.1, 4.3],
    head: 6.2,
    cornice: 6.75,
    top: 8.36,
    boards: 0xb0b0b0,
    frame: 0x4c4c4c,
    iron: 0x8a8a8a,
    door: 2.5,
    dress: 0x505050,
    glow: 0x48,
  },
  {
    u: [5.2, 11.35],
    sashes: [6.6, 10],
    head: 6.8,
    cornice: 7.4,
    top: 9.02,
    boards: 0xa4a4a4,
    frame: 0xa0a0a0,
    iron: 0x545454,
    door: 9.3,
    stairs: 5.95,
    dress: 0x5e5e5e,
    glow: 0x74,
  },
  {
    u: [11.35, 16.9],
    sashes: [12.5, 15.75],
    head: 6.5,
    cornice: 7.08,
    top: 8.78,
    boards: 0x9a9a9a,
    frame: 0x464646,
    iron: 0x545454,
    door: 14.1,
    dress: 0x4a4a4a,
    glow: 0x60,
  },
  {
    u: [16.9, 22.25],
    sashes: [18.1, 21.25],
    head: 6.4,
    cornice: 6.98,
    top: 8.64,
    boards: 0xa6a6a6,
    frame: 0x505050,
    iron: 0x989898,
    door: 20.4,
    stairs: 17.65,
    dress: 0x565656,
    glow: 0x30,
  },
  {
    u: [22.25, 27.5],
    sashes: [23.4, 26.5],
    head: 6.7,
    cornice: 7.36,
    top: 8.94,
    boards: 0x9c9c9c,
    frame: 0x484848,
    iron: 0x5c5c5c,
    door: 24.9,
    dress: 0x484848,
    glow: 0x7c,
  },
  {
    u: [27.5, 32.95],
    sashes: [28.75, 31.85],
    head: 6.7,
    cornice: 7.36,
    top: 8.94,
    boards: 0xa2a2a2,
    frame: 0x545454,
    iron: 0x585858,
    door: 31,
    stairs: 28.25,
    dress: 0x4c4c4c,
    glow: 0x64,
  },
  {
    u: [32.95, 41.05],
    sashes: [35.7, 38.4],
    head: 6.6,
    cornice: 7.2,
    top: 8.9,
    boards: 0xa8a8a8,
    frame: 0x4c4c4c,
    iron: 0x666666,
    door: 36.4,
    end: 38.2,
    deep: 2.4,
    dress: 0x424242,
    glow: 0x56,
  },
];

/** What stands over a shop's front: its cornice, its parapet and its cap. */
function parapet(e: Elevation, u: Span, cornice: number, top: number) {
  const { b } = e;
  b.use(CORNICE);
  e.moulding(u, [
    [0, cornice - 0.34],
    [0.07, cornice - 0.32],
    [0.1, cornice - 0.12],
    [0.27, cornice],
    [0.3, cornice + 0.07],
    [0, cornice + 0.12],
  ]);
  b.use(COPING);
  e.moulding(u, [
    [0, top - 0.11],
    [0.07, top - 0.09],
    [0.07, top],
    [-0.5, top],
    [-0.5, top - 0.6],
  ]);
}

/** A white pier, which curls out under the cornice and on up the parapet. */
function pier(e: Elevation, u: number, cornice: number, top: number, from = 0) {
  const out = 0.13;
  e.b.use(PIER);
  e.moulding(around(u, 0.15), [
    [out, from],
    [out, cornice - 0.62],
    [0.19, cornice - 0.34],
    [0.35, cornice - 0.08],
    [0.38, cornice + 0.1],
    [0.3, cornice + 0.3],
    [out + 0.02, cornice + 0.52],
    [out + 0.02, top - 0.04],
  ]);
  e.block(around(u, 0.21), [top - 0.04, top + 0.16], 0.2, -0.52);
  e.face(
    [
      [u - 0.21, top - 0.6, -0.52],
      [u + 0.21, top - 0.6, -0.52],
      [u + 0.21, top + 0.16, -0.52],
      [u - 0.21, top + 0.16, -0.52],
    ],
    [0, 0, -1]
  );
}

const shade = (tone: number, by: number) => tone - by * 0x010101;

/** A home over its shop: two tall sashes in a wall of boards. */
function home(e: Elevation, glass: PaneBuilder, unit: Unit) {
  const { b } = e;
  const { u, sashes, head, boards, frame, cornice, top } = unit;

  const holes = sashes.map((at): Opening => ({
    u: around(at, 0.45),
    y: [head - 1.78, head],
  }));

  b.use(boards);
  patch(e, u, [HIGH - 0.3, top - 0.05], 0);
  b.use(shade(boards, 0x26));
  joints(e, u, [HIGH, cornice - 0.34], 0.2, 0.006, holes, 0.026);
  joints(e, u, [cornice + 0.12, top - 0.11], 0.2, 0.006, [], 0.026);

  // Not every room is lit, and not all of them as brightly.
  holes.forEach((hole, i) =>
    sash(e, glass, hole, {
      paint: frame,
      frame: DARK,
      wide: 0.13,
      out: 0.1,
      glow: [0x5c, 0x10, 0x44, 0x6c, 0x0c][Math.round(u[0] + i * 3) % 5],
    })
  );

  parapet(e, u, cornice, top);
}

/** A shop: dark wood round big panes, its door, and what's in the window. */
function shop(e: Elevation, glass: PaneBuilder, unit: Unit, i: number) {
  const { b } = e;
  const { u, door, stairs, end, deep = 2.7, dress, glow } = unit;
  const l = stairs ? stairs + 0.62 : u[0] + 0.28;
  const r = end ?? u[1] - 0.28;
  const front: Opening = { u: [l, r], y: [-0.12, 2.75] };
  const up: Opening = { u: around(stairs ?? 0, 0.42), y: [FLOOR, 2.1] };
  b.use(dress);
  e.skin(u, [FOOT, HIGH], 0, stairs ? [front, up] : [front], -0.16);
  pane(e, glass, front, -0.12, CLEAR);

  // Bars: one along under the lights at the top, and some down.
  b.use(shade(dress, 6));
  const way = around(door, 0.5);
  patch(e, front.u, [2.16, 2.24], -0.1);
  e.block(front.u, [-0.2, -0.1], 0.05, -0.12);

  for (const [a, c] of [
    [l, way[0]],
    [way[1], r],
  ]) {
    const n = Math.max(1, Math.round((c - a) / 1.6));

    for (let k = 1; k < n; k++)
      patch(e, around(a + ((c - a) * k) / n, 0.025), front.y, -0.1);

    // Panels under the glass.
    b.use(dress + 0x0c0c0c);
    patch(e, [a + 0.1, c - 0.1], [FLOOR + 0.1, -0.28], 0.012);
    b.use(shade(dress, 6));
  }

  // The door, back a little, with a light over it.
  e.block([way[0] - 0.05, way[0] + 0.03], [FOOT, 2.75], 0.03, -0.14, "upright");
  e.block([way[1] - 0.03, way[1] + 0.05], [FOOT, 2.75], 0.03, -0.14, "upright");
  b.use(i % 2 ? 0x7a7a7a : 0x4c4c4c);
  patch(e, way, [FOOT, 0.35], 0.012);
  patch(e, [way[0], way[0] + 0.14], [0.35, 2.16], -0.1);
  patch(e, [way[1] - 0.14, way[1]], [0.35, 2.16], -0.1);

  if (stairs) {
    b.use(i % 2 ? 0x8c8c8c : 0x5e5e5e);
    patch(e, up.u, up.y, -0.1);
    b.use(0x3e3e3e);
    patch(e, around(stairs, 0.26), [1.1, 1.85], -0.095);
  }

  // Inside: a counter at the back, and what's for sale.
  const lit = (share: number) => Math.round(glow * share) * 0x010101;
  room(e, [l, r], [FLOOR, 3.1], [-deep, -0.17], { wall: 0x7c7c7c, glow });
  b.use(0x565656, lit(0.35));
  e.block([l + 0.4, (l + r) / 2], [FLOOR, 0.45], -1.5, -2.1);

  for (const y of [0.9, 1.4, 1.9])
    patch(e, [(l + r) / 2 + 0.2, r - 0.2], [y, y + 0.06], 0.02 - deep);

  for (let k = 0; k < 5; k++) {
    const at = l + 0.35 + ((r - l - 0.7) * k) / 4;

    if (Math.abs(at - door) < 0.7) continue;

    const tall = 0.25 + ((k * 7 + i * 3) % 5) * 0.09;
    b.use(0x9a9a9a - ((k * 5 + i) % 4) * 0x141414, lit(0.5));
    e.block(around(at, 0.14 + (k % 2) * 0.07), [-0.12, tall], -0.3, -0.6);
  }

  b.use(0x808080, 0xffffff);
  e.block(around((l + r) / 2, 0.5), [3, 3.05], -1.2, -1.32);
}

/** The board along the verandah's edge over each shop: blank signs. */
const SIGNS: [Span, number][] = [
  [[0.1, 2.5], 0x484848],
  [[2.5, 5.2], 0x3e3e3e],
  [[5.2, 11.35], 0x9a9a9a],
  [[11.35, 16.9], 0x4e4e4e],
  [[16.9, 22.25], 0xa8a8a8],
  [[22.25, 27.5], 0x9e9e9e],
  [[27.5, 32.95], 0xb2b2b2],
  [[32.95, 41.05], 0x5a5a5a],
];

const POSTS = [
  0.2, 2.45, 5.3, 8.25, 11.8, 14, 16.75, 19.4, 22.2, 24.85, 27.5, 30.2, 32.9,
  36.8, 40.85,
];

function verandah(e: Elevation) {
  const { b } = e;

  for (const { u, iron } of UNITS) {
    const face = ([l, r]: Span, lift: number, down = false) =>
      e.face(
        [
          [l, HIGH + lift, 0],
          [r, HIGH + lift, 0],
          [r, LOW + lift, REACH + 0.06],
          [l, LOW + lift, REACH + 0.06],
        ],
        down ? [0, -1, -0.2] : [0, 1, 0.2]
      );

    b.use(iron);
    face(u, 0);
    b.use(0x606060, 0x161616);
    face(u, -0.05, true);
    b.use(shade(iron, 0x12));
    const n = Math.round((u[1] - u[0]) / 0.38);

    for (let k = 0; k < n; k++)
      face(around(u[0] + ((k + 0.5) * (u[1] - u[0])) / n, 0.045), 0.012);
  }

  // Its gutter, over the beam the boards are on.
  const all: Span = [0, e.length];
  b.use(CORNICE);
  e.moulding(all, [
    [REACH - 0.04, LOW - 0.16],
    [REACH + 0.08, LOW - 0.14],
    [REACH + 0.14, LOW + 0.02],
    [REACH + 0.02, LOW + 0.03],
  ]);

  for (const [[l, r], tone] of SIGNS) {
    b.use(tone, tone > 0x707070 ? 0x141414 : 0);
    const span: Span = [l + 0.03, r - 0.03];
    e.block(span, [2.86, LOW - 0.12], REACH, REACH - 0.05);
    b.use(0x4c4c4c);
    e.face(
      [
        [l, 2.86, REACH - 0.06],
        [r, 2.86, REACH - 0.06],
        [r, LOW, REACH - 0.06],
        [l, LOW, REACH - 0.06],
      ],
      [0, 0, -1]
    );
  }

  POSTS.forEach((u, i) => {
    b.use(i > 0 && i < 4 ? 0xb0b0b0 : 0x545454);
    prop(e, [u, REACH - 0.12], [FOOT, LOW - 0.1], 0.055);
  });

  // The boards that close its two ends.
  for (const [u, side] of [
    [0, -1],
    [e.length, 1],
  ]) {
    b.use(0x4e4e4e);

    for (const way of [side, -side])
      e.face(
        [
          [u, 3.2, 0],
          [u, 3.2, REACH],
          [u, LOW, REACH],
          [u, HIGH, 0],
        ],
        [way, 0, 0]
      );
  }

  b.use(0x808080, 0xffffff);

  for (const u of [2.6, 8.3, 14.1, 19.6, 24.9, 30.2, 37])
    e.block(around(u, 0.3), [3.62, 3.66], 1.5, 1.42);
}

/** The side on Adelaide Road, with fewer windows, and plain below. */
function adelaide(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const boards = 0x9e9e9e;
  const [cornice, top] = [7.42, 8.94];
  const all: Span = [0, e.length];

  const sashes = [10.25, 12.75, 16].map((u): Opening => ({
    u: around(u, 0.48),
    y: [5.05, 6.95],
  }));

  const small: Opening = { u: [6.35, 6.95], y: [6, 6.85] };
  const low: Opening = { u: [13.05, 13.6], y: [3.55, 4.2] };
  const door: Opening = { u: [7.5, 8.35], y: [0.2, 3.95] };
  b.use(boards);
  patch(e, all, [FOOT, top - 0.05], 0);
  b.use(shade(boards, 0x24));
  joints(
    e,
    all,
    [1.3, cornice - 0.34],
    0.2,
    0.006,
    [...sashes, small, low, door],
    0.026
  );
  joints(e, all, [cornice + 0.12, top - 0.11], 0.2, 0.006, [], 0.026);
  b.use(0x6a6a6a);
  e.block(all, [FOOT, 1.25], 0.03);

  for (const hole of [...sashes, small, low])
    sash(e, glass, hole, {
      paint: 0x585858,
      frame: DARK,
      wide: 0.11,
      meet: hole === small || hole === low ? 0 : 0.5,
    });
  b.use(0x606060);
  e.block([door.u[0] - 0.1, door.u[1] + 0.1], [FOOT, 4.05], 0.05);
  b.use(DARK);
  patch(e, door.u, door.y, 0.056);
  parapet(e, all, cornice, top);

  for (const u of [0.16, 8.75, 14.45, e.length - 0.16])
    pier(e, u, cornice, top, FOOT);
}

export const riddifordShops: Civic = {
  id: "riddiford-shops",
  name: "Shops, 2 to 14 Riddiford Street",
  osm: 522783925,
  site: [1748828.3, 5425537.9, 17.9],
  // Its verandah, and the wall under that, where the shops' windows are.
  gone: [
    {
      outline: [
        [7.9, 12.6],
        [13.2, 11.7],
        [5, -29.8],
        [0.4, -29],
      ],
      high: 4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = new Elevation(b, [9.88, 11.9], [1.4, -28.55]);
    const side = new Elevation(b, [-0.24, -28.42], [-5.66, -7.95]);
    const end = new Elevation(b, [1.4, -28.55], [-0.24, -28.42]);

    UNITS.forEach((unit, i) => {
      home(front, glass, unit);
      shop(front, glass, unit, i);

      const before = UNITS[i - 1] ?? unit;
      const cornice = Math.max(unit.cornice, before.cornice);
      pier(front, unit.u[0] + 0.02, cornice, Math.max(unit.top, before.top));
      b.use(PIER);
      front.block(around(unit.u[0] + 0.02, 0.2), [FOOT, 3.6], 0.06, -0.1);
    });

    const last = UNITS[UNITS.length - 1];
    pier(front, front.length - 0.16, last.cornice, last.top, FOOT);

    // The narrow end, in the same boards.
    const all: Span = [0, end.length];
    b.use(last.boards);
    patch(end, all, [FOOT, last.top - 0.05], 0);
    b.use(shade(last.boards, 0x26));
    joints(end, all, [0.4, 6.9], 0.2, 0.006, [], 0.026);
    parapet(end, all, 7.3, last.top);

    // It's open to the shop, so its other side closes the room.
    verandah(front);
    adelaide(side, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

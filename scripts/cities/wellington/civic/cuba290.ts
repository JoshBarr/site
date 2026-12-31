import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boarded, laps, lean } from "./abelSmithParts";
import { sashes } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { hanging } from "./shopParts";
import { slab } from "./southCubaParts";
import { lamps, posts } from "./upperCubaParts";
import type { Civic } from "./types";
import { level, porchLamp, step, turning } from "./webbCubaParts";

// 290 Cuba Street, on the corner of Webb Street: a timber shop with rooms over
// it, from about 1900. Cream boards with dark green round everything: brackets
// all along its eaves, arched windows, and a parapet that sweeps up to a blunt
// point in the middle, part of it down to bare boards. A fat silver duct goes
// up the Webb Street side and hooks over at the top. It sells fish and chips.
//
// The council's block is behind it, without its front wall, so the door can be
// set back. The front is off Chris Horwell's photo for Heritage New Zealand
// (2018) and Leonie Maule's on Wikimedia Commons (2024), the Webb Street side
// off a letting agent's photos (2022), and the sign off one from next door's
// window (2025).
//
// Guessed: how far back the door is, and what's behind the Webb Street posters.
// The board at the verandah's north end is left plain.

const CREAM = 0x929292;
const GREEN = 0x545454;
const PALE = 0xa2a2a2;
const STEEL = 0x9a9a9a;

const LINE: Place[] = [
  [3.61, 6.16],
  [7.21, -2.14],
];

const SIDE: Place[] = [
  [-6.04, 2.01],
  [3.6, 6.16],
];

const FRIEZE: Span = [6.42, 6.92];
const PARAPET: Span = [7.24, 7.92];
const REACH = 2.42;
const GUTTER = 2.72;
const MIDDLE = 4.53;

const ground = (u: number) => -0.18 - u * 0.058;

/** Brackets in a dark band under the eaves, and the cornice over them. */
function eaves(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  b.use(0x747474);
  patch(wall, [l, r], FRIEZE, 0.015);
  b.use(GREEN);
  wall.block([l, r], [FRIEZE[0] - 0.08, FRIEZE[0] + 0.02], 0.07);
  const n = Math.round((r - l) / 0.55);

  for (let i = 0; i <= n; i++) {
    const u = l + 0.08 + ((r - l - 0.16) * i) / n;
    wall.moulding(around(u, 0.04), [
      [0, FRIEZE[0]],
      [0.09, FRIEZE[0]],
      [0.12, FRIEZE[1] - 0.16],
      [0.34, FRIEZE[1] - 0.04],
      [0.34, FRIEZE[1]],
    ]);
  }
}

/** An arched sash in a wide dark frame, on a sill with a wavy board under it. */
function arched(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  v: number,
  lit: number
) {
  const { b } = wall;
  const hole: Opening = { u: around(u, 0.48), y: [4.55, 6.1], rise: 0.16 };
  sashes(wall, glass, hole, {
    v,
    paint: PALE,
    across: 2,
    lit,
    frame: 0.06,
  });
  b.use(GREEN);
  wall.surround(hole, 0.21, Math.max(v, 0) + 0.06);
  wall.block(around(u, 0.78), [4.4, 4.55], Math.max(v, 0) + 0.13);

  for (const side of [-1, 1]) {
    // Ears where the arch starts, and a block under each end of the sill.
    wall.block(around(u + side * 0.71, 0.05), [5.86, 6.02], 0.07);
    wall.block(around(u + side * 0.66, 0.08), [4.26, 4.4], 0.1, 0, "hung");
  }

  b.use(PALE);

  for (let i = 0; i < 5; i++)
    sheet(
      wall,
      [
        [u - 0.5 + i * 0.2, 4.4],
        [u - 0.46 + i * 0.2, 4.31],
        [u - 0.34 + i * 0.2, 4.31],
        [u - 0.3 + i * 0.2, 4.4],
      ],
      0.05
    );
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];
  const windows = [2.68, 6.4];

  boarded(wall, all, [3.2, FRIEZE[0]], CREAM, {
    holes: windows.map((u) => ({
      u: around(u, 0.48),
      y: [4.55, 6.1],
      rise: 0.16,
    })),
    every: 0.21,
    back: -0.2,
  });
  b.use(CREAM);
  patch(wall, all, [FRIEZE[0], PARAPET[0]], 0);
  ends(wall, all, [-1.8, FRIEZE[1]], 0, -0.4);

  for (const u of windows) arched(wall, glass, u, -0.12, 0.7);

  b.use(GREEN);

  for (const u of [0.13, length - 0.13]) {
    wall.block(around(u, 0.13), [2.6, FRIEZE[1]], 0.05);
    wall.block(around(u, 0.16), [FRIEZE[0] - 0.12, FRIEZE[0] + 0.02], 0.1);
    // A turned boss where the verandah meets the corner.
    wall.disc(u, 3.72, 0.17, 0.2, { sides: 10, back: 0 });
  }

  eaves(wall, all);
  b.use(0x7c7c7c);
  wall.moulding(
    [-0.5, length + 0.32],
    [
      [0, FRIEZE[1]],
      [0.42, FRIEZE[1]],
      [0.44, 7.04],
      [0.54, 7.14],
      [0.54, 7.2],
      [0, 7.34],
    ]
  );
  parapet(wall);
}

/** The parapet's top: level, but for a sweep up to a blunt point. */
const sweep = (u: number) => {
  const off = Math.abs(u - MIDDLE);
  const share = Math.max(0, 1 - Math.max(0, off - 0.13) / 1.35);

  return PARAPET[1] + 0.84 * share ** 2.1;
};

function parapet(wall: Elevation) {
  const { b, length } = wall;
  const [front, back] = [0.05, -0.05];
  const [l, r]: Span = [0.28, length - 0.28];

  const line = [
    l,
    ...[-1.48, -1.1, -0.75, -0.45, -0.25, -0.13, 0.13, 0.25, 0.45, 0.75, 1.1]
      .concat(1.48)
      .map((off) => MIDDLE + off),
    r,
  ].map((u): Span => [u, sweep(u)]);

  b.use(PALE);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    for (const [v, way] of [
      [front, 1],
      [back, -1],
    ])
      wall.face(
        [
          [p[0], PARAPET[0], v],
          [q[0], PARAPET[0], v],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [0, 0, way]
      );
  }

  b.use(GREEN);
  wall.band(line, 0.045, front + 0.05, back - 0.04);

  // A round-topped post at each end.
  for (const u of [0.14, length - 0.14]) {
    const top = head({ u: around(u, 0.14), y: [0, 8.24], rise: 0.14 });
    b.use(PALE);
    slab(wall, around(u, 0.14), [PARAPET[0], 8.1], [back - 0.06, front + 0.05]);

    for (const [v, way] of [
      [front + 0.05, 1],
      [back - 0.06, -1],
    ])
      wall.face(
        top.map(([x, y]) => [x, y, v] as const),
        [0, 0, way]
      );
    b.use(GREEN);
    wall.band(top, 0.035, front + 0.07, back - 0.08);
  }

  // Where its covering has come off, down to the boards.
  b.use(0x828282);
  sheet(
    wall,
    [
      [2.55, 7.3],
      [6.45, 7.3],
      [6.45, 7.46],
      [6.1, 7.78],
      [5.3, 7.98],
      [3.9, 7.98],
      [3.1, 7.8],
      [2.55, 7.55],
    ],
    front + 0.012
  );
  laps(wall, [2.75, 6.3], [7.3, 7.9], 0x5e5e5e, { every: 0.2, v: 0.072 });
}

function verandah(wall: Elevation) {
  const { b } = wall;
  const [l, r]: Span = [-0.3, 8.05];
  lean(wall, [l, r], {
    high: 3.42,
    low: GUTTER,
    reach: REACH,
    iron: 0xa8a8a8,
    rib: 0xa0a0a0,
    board: 0x8c8c8c,
    deep: 0.26,
  });
  b.use(PALE);
  posts(wall, [-0.2, 3.85, 7.95], REACH - 0.05, ground, GUTTER, 0.07);
  lamps(wall, [0.6, 7.6], 2.6, 1, 3.4);

  // A board along the edge at one end, and one square to the street at each.
  b.use(0x5c5c5c);
  slab(wall, [5.75, 7.95], [2.78, 3.66], [REACH - 0.04, REACH + 0.04]);

  for (const u of [l + 0.02, r + 0.04]) {
    b.use(0x5c5c5c);
    const faces = hanging(wall, u, [0.45, REACH], [2.95, 3.85], 0.04);
    b.use(0xb8b8b8, 0x505050);

    if (u > l + 1)
      faces[1].letters(
        "FISH & CHIPS",
        [faces[1].length / 2, 3.28, 0.012],
        0.2,
        {
          flat: true,
          depth: 0.01,
          weight: 0.2,
        }
      );
  }
}

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const deep = -0.75;
  const up = 2.75;

  const kind = {
    foot: ground,
    top: 1.86,
    over: [1.94, 2.46],
    up,
    stall: 0.62,
    tone: PALE,
    frame: PALE,
    show: "tables",
    tiles: { paint: 0x565656, joint: 0x6e6e6e, size: [0.22, 0.09] },
  } as const;

  turning(wall, glass, [0.28, 0], [2.5, 0], kind, { seed: 290 });
  turning(wall, glass, [2.5, 0], [3.4, deep], kind, { panes: 1, seed: 292 });
  turning(
    wall,
    glass,
    [3.4, deep],
    [4.6, deep],
    { ...kind, tone: 0x5a5a5a, frame: 0x5a5a5a },
    { door: true, panes: 1, seed: 294 }
  );
  turning(wall, glass, [4.6, deep], [5.15, 0], kind, { panes: 1, seed: 296 });
  turning(wall, glass, [5.15, 0], [length - 0.28, 0], kind, {
    sheets: 2,
    panes: 4,
    seed: 298,
  });
  b.use(PALE);
  patch(wall, [0, length], [up - 0.05, 3.25], 0.01);

  for (const u of [0.14, length - 0.14])
    wall.block(around(u, 0.14), [-1.8, up], 0.04);

  b.use(0x9a9a9a);
  level(wall, [2.5, 5.15], 2.56, [deep, 0], -1);
  b.use(0x5e5e5e);
  step(wall, [2.5, 5.15], ground(3.8) + 0.06, [deep, 0.02]);
  porchLamp(wall, 4, 2.56, -0.35);
}

/** The duct from the kitchen, square up the wall and round at the top. */
function duct(wall: Elevation) {
  const { b } = wall;
  const [l, r]: Span = [2.52, 3.14];
  b.use(STEEL);
  slab(wall, [l, r], [3.05, 7.95], [0.1, 0.7]);
  wall.block([l - 0.06, r + 0.06], [2.85, 3.5], 0.76, 0.02);
  wall.band(
    head({ u: [r, r + 0.16], y: [0, 8.03], rise: 0.08 }),
    r - l,
    0.7,
    0.1
  );
  slab(wall, [r + 0.16, r + 0.16 + (r - l)], [7.6, 7.95], [0.1, 0.7]);
  b.use(0x747474);

  for (const y of [4.3, 5.6, 6.9])
    wall.block([l - 0.03, r + 0.03], [y, y + 0.07], 0.73, 0.08);
}

function webbStreet(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  b.use(GREEN);

  for (const u of [0.12, length - 0.13])
    wall.block(around(u, 0.13), [-1, FRIEZE[1]], 0.05);

  // Boards over all of it, as the city's own windows are in other places.
  b.use(CREAM);
  patch(wall, [0, length], [-1, FRIEZE[0]], 0);
  laps(wall, [0.25, length - 0.26], [-0.2, FRIEZE[0]], 0x767676, {
    every: 0.21,
  });
  eaves(wall, [0, length]);

  for (const u of [1.6, 4.75, 7.8]) arched(wall, glass, u, 0.08, 0.5);

  duct(wall);

  // A pipe across it, over a door that's boarded up.
  b.use(0x9c9c9c);
  wall.block([0.25, 5.2], [3.66, 3.76], 0.12);
  wall.block([5.2, 5.3], [3.66, 6.4], 0.12);
  b.use(GREEN);
  wall.surround({ u: [1.25, 2.25], y: [0.6, 3] }, 0.12, 0.07);
  b.use(0x8a8a8a);
  patch(wall, [1.25, 2.25], [0.6, 3], 0.03);

  // Two rows of poster frames by the corner, with nothing in them.
  b.use(0x484848);
  wall.block([4.95, length - 0.32], [0.05, 3.5], 0.07);

  for (let i = 0; i < 5; i++)
    for (const [row, y] of [
      [0, [0.12, 1.72]],
      [1, [1.82, 3.42]],
    ] satisfies [number, Span][]) {
      const wide = (length - 0.32 - 4.95) / 5;
      const from = 4.95 + wide * i;
      b.use((i + row) % 2 ? 0x707070 : 0x7e7e7e);
      patch(wall, [from + 0.06, from + wide - 0.06], y, 0.085);
    }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, 0.05);
  const [side] = fronts(b, SIDE, 0.05);

  front(wall, glass);
  verandah(wall);
  shop(wall, glass);
  webbStreet(side, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba290: Civic = {
  id: "cuba-290",
  name: "290 Cuba Street",
  osm: 251564121,
  site: [1748456, 5426694.6, 20.9],
  gone: [{ outline: footway(LINE, 2.6), high: 6.7 }],
  create,
};

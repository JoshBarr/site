import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  blankRound,
  doors,
  DOWN,
  footpath,
  panelled,
  street,
  up,
} from "./blairParts";
import type { Elevation, Opening, Span } from "./elevation";
import { shopWindow } from "./ghuzneeParts";
import { sashed } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import type { Civic } from "./types";
import { joints, leads } from "./wakefieldParts";
import { awning, ledge } from "./warehouseParts";

// Turnbull and Jones's old warehouse, 21 to 23 Blair Street: cream, six
// windows wide between flat strips of wall, each window deep in it under a
// moulding that turns down at its ends, with a dentilled cornice, a parapet
// with four blocks on it, and an iron fire escape.
//
// The council's block has the walls and roof. The front was measured off the
// council's photos from the air (2022), and its left end and street floor off
// an agent's photos (listed in November 2025 and January 2026).
//
// Guessed: how far things stand out, the lower half of the street floor's
// right side, which a car hides, and what's behind the glass. The signs over
// the footpath are left blank.

const CREAM = 0xb0b0b0;
const PALE = 0xb8b8b8;
const DIM = 0xa2a2a2;
const BROWN = 0x565656;
const IRON = 0x565656;
const DARK = 0x464646;
const RED = 0x686868;
const RED_EDGE = 0x747474;
const BRICK = 0x626262;
const JOINT = 0x727272;
const TIMBER = 0x545454;

const GLASS = 0.36;
const FACE = 0.6;
const STRIP = 0.72;

const WHOLE: Span = [35.3, 52.18];

const CENTRES = [36.65, 39.3, 42.25, 44.85, 47.75, 50.3];
const HALF = 0.68;
const FIRST: Span = [5.22, 7.45];
const TOP: Span = [8.95, 10.85];

const STRIPS: readonly (readonly [u: number, half: number])[] = [
  [37.98, 0.34],
  [40.95, 0.46],
  [43.55, 0.34],
  [46.4, 0.46],
  [49.02, 0.34],
];

export const turnbullJones: Civic = {
  id: "turnbull-jones",
  name: "Turnbull and Jones Warehouse",
  osm: 919975836,
  site: [1749321.1, 5427133.9, 2.7],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = street(b, [8.3, -43.4]);

    const holes = CENTRES.flatMap((u): Opening[] => [
      { u: around(u, HALF), y: FIRST },
      { u: around(u, HALF), y: TOP },
    ]);

    b.use(CREAM);
    wall.skin(WHOLE, [4.1, 12.3], FACE, holes, 0.3);
    ends(wall, WHOLE, [DOWN, 13.4], FACE, 0);

    for (const hole of holes) window(wall, glass, hole);

    b.use(CREAM);

    for (const [u, half] of STRIPS)
      wall.block(around(u, half), [4.1, 11.32], STRIP, FACE, "upright");

    for (const span of [
      [35.3, 35.78],
      [51.46, 52.18],
    ] satisfies Span[])
      wall.block(span, [4.1, 11.32], STRIP, FACE, "upright");

    // Its entablature, right across.
    b.use(PALE);
    ledge(wall, WHOLE, [11.28, 11.44], 0.78, 0.5);
    b.use(CREAM);
    bar(wall, WHOLE, [11.4, 12.24], STRIP, 0.5);
    b.use(DIM);
    wall.row([35.36, 52.12], [12.06, 12.2], 0.8, 0.2, 0.11, 0.6);
    b.use(PALE);
    ledge(wall, WHOLE, [12.18, 12.9], 1.24, 0.3);
    b.use(CREAM);
    bar(wall, WHOLE, [12.84, 13.36], 0.5, -0.1);
    b.use(PALE);
    bar(wall, WHOLE, [13.3, 13.44], 0.58, -0.16);

    for (const u of [35.72, 41.2, 46.75, 51.76]) {
      b.use(CREAM);
      wall.block(around(u, 0.4), [12.84, 13.5], 0.64, -0.2, "upright");
      b.use(PALE);
      wall.block(around(u, 0.48), [13.48, 13.66], 0.72, -0.28);
    }

    fireEscape(wall);
    streetFloor(wall, glass);

    // The pipe between it and the building on its left, and its own.
    b.use(DIM);
    wall.block(around(35.42, 0.055), [4.7, 11.6], 0.86, 0.6, "upright");
    wall.block(around(35.42, 0.16), [11.55, 11.9], 0.94, 0.5);
    wall.block(around(46.36, 0.05), [4.1, 11.3], 0.78, 0.6, "upright");

    return { solid: b.build(), glass: glass.build() };
  },
};

/** One deep window, with its sill and the moulding over it. */
function window(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;

  sashed(wall, glass, hole, {
    v: GLASS,
    paint: BROWN,
    meet: 0,
    frame: 0.075,
    lit: 0.3,
  });
  leads(wall, hole, {
    v: GLASS + 0.034,
    up: [0.5],
    across: [[high - 0.62]],
    wide: 0.08,
  });

  b.use(PALE);
  wall.block([l - 0.14, r + 0.14], [low - 0.16, low], FACE + 0.12, FACE);

  const [p, q] = [l - 0.19, r + 0.19];
  ledge(wall, [p, q], [high + 0.12, high + 0.34], FACE + 0.15, FACE);

  for (const u of [
    [p, p + 0.12],
    [q - 0.12, q],
  ] satisfies Span[])
    wall.block(u, [high - 0.42, high + 0.14], FACE + 0.09, FACE);
}

/** Two iron landings outside the fourth window, a ladder down past them. */
function fireEscape(wall: Elevation) {
  const { b } = wall;
  const [near, far] = [FACE + 0.05, FACE + 0.95];

  for (const [y, over] of [
    [9.02, 1.1],
    [5.28, 1.1],
  ]) {
    const span: Span = [44.1, 46.05];
    b.use(IRON);
    wall.block(span, [y - 0.07, y], far, near);

    for (const share of [0.5, 1]) {
      const at = y + over * share;
      wall.block(span, [at - 0.022, at + 0.022], far, far - 0.044);

      for (const u of span)
        wall.block(around(u, 0.02), [at - 0.02, at + 0.02], far, FACE);
    }

    for (const u of [44.12, 44.76, 45.4, 46.03])
      wall.block(around(u, 0.022), [y, y + over], far, far - 0.044, "upright");

    for (const u of [44.2, 45.95])
      rod(wall, [u, y - 0.05, far - 0.1], [u, y - 0.85, FACE], 0.03, 3);
  }

  for (const u of [45.5, 45.92])
    wall.block(around(u, 0.022), [3.9, 10.4], far + 0.09, far + 0.04);

  for (let y = 4.1; y < 10.3; y += 0.34)
    patch(wall, [45.5, 45.92], [y, y + 0.035], far + 0.07);
}

/** The street floor: a dark front with red doors, and a bar under awnings. */
function streetFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const window1: Opening = { u: [36.1, 37.35], y: [up(37, 1.35), up(37, 2.9)] };
  const red: Opening = { u: [38.1, 40.02], y: [up(39, 0.2), up(39, 2.95)] };

  const bays = (
    [
      [42.0, 43.4],
      [44.3, 45.7],
      [47.3, 48.9],
      [49.7, 51.2],
    ] satisfies Span[]
  ).map((u): Opening => ({ u, y: [up(u[0], 0.1), up(u[0], 3.05)] }));

  b.use(DARK);
  wall.skin([35.7, 40.5], [DOWN, 4.12], FACE + 0.02, [window1, red], 0.3);
  b.use(CREAM);
  patch(wall, [35.3, 35.7], [DOWN, 4.12], FACE);
  wall.skin([40.5, 52.18], [DOWN, 4.12], FACE, bays, 0.3);

  shopWindow(wall, glass, window1, {
    v: GLASS,
    frame: DARK,
    across: 2,
    show: "nothing",
    glow: 0x50,
    seed: 101,
  });

  // The red doors, of four panels each.
  b.use(RED);
  patch(wall, red.u, red.y, GLASS);
  const tall = red.y[1] - red.y[0];
  panelled(
    wall,
    red.u,
    [0.05, 0.29, 0.53, 0.77].map((share): Span => [
      red.y[0] + tall * share,
      red.y[0] + tall * (share + 0.18),
    ]),
    GLASS + 0.005,
    [RED, RED_EDGE],
    4
  );
  b.use(0x3e3e3e);
  patch(wall, around(39.06, 0.012), red.y, GLASS + 0.012);

  // The pier between, and the bar's: grey brick to head height.
  for (const [l, r] of [
    [40.52, 41.66],
    [43.4, 44.3],
    [45.7, 46.95],
    [48.9, 49.7],
    [51.2, 52.1],
  ] satisfies Span[]) {
    const top = up(l, 2.5);
    b.use(CREAM);
    wall.block([l, r], [top, 4.1], STRIP, FACE - 0.05, "upright");
    b.use(BRICK);
    wall.block([l, r], [DOWN, top], STRIP + 0.03, FACE - 0.05);
    b.use(JOINT);
    joints(
      wall,
      [l, r],
      Array.from({ length: 9 }, (_, i) => footpath(l) + 0.25 + i * 0.3),
      { v: STRIP + 0.035, tone: JOINT, thick: 0.018 }
    );
  }

  for (const [i, hole] of bays.entries()) {
    doors(wall, glass, hole, {
      v: GLASS,
      paint: DARK,
      leaves: 2,
      over: 0.55,
      kick: i % 2 ? 0.35 : 0.2,
      show: "tables",
      seed: 111 + i * 3,
    });

    if (i % 2) continue;

    // Timber rails across the ones that are windows.
    const [low, high] = [hole.y[0] + 0.1, hole.y[0] + 1.05];
    b.use(TIMBER);
    wall.block(hole.u, [high - 0.07, high], FACE, FACE - 0.08);
    wall.row(hole.u, [low, high], FACE - 0.04, 0.16, 0.05);
  }

  for (const span of [
    [41.7, 46.12],
    [46.95, 51.45],
  ] satisfies Span[]) {
    const [high, low] = [up(46, 3.95), up(46, 3.2)];
    awning(wall, span, {
      from: FACE,
      high,
      out: 2.1,
      low,
      fringe: 0.3,
      tone: 0x8a8a8a,
      under: 0x4a4a4a,
    });
    // Its stripes, and the darker edge that hangs off it.
    b.use(0x787878);
    const wide = (span[1] - span[0]) / 9;

    for (let i = 1; i < 9; i += 2)
      wall.face(
        [
          [span[0] + wide * i, high + 0.006, FACE + 0.004],
          [span[0] + wide * (i + 1), high + 0.006, FACE + 0.004],
          [span[0] + wide * (i + 1), low + 0.006, 2.104],
          [span[0] + wide * i, low + 0.006, 2.104],
        ],
        [0, 1.5, high - low]
      );
    b.use(0x5c5c5c);
    patch(wall, span, [low - 0.3, low], 2.106);
  }

  blankRound(wall, [41.0, 4.72], 0.74, 0.42, 0xa8a8a8, 0x4a4a4a);
}

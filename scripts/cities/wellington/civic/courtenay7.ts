import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { ribbed } from "./courtenayEast";
import { clearOf, flank, SUNK } from "./courtenayParts";
import { shops } from "./cubaParts";
import type { Elevation, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 7 Courtenay Place, a long low row: a cream parapet, one band of windows the
// whole way along, and a brown ribbed verandah that curves down over the shops.
// Sweet Mother's Kitchen is at its left end.
//
// The parapet and the windows are off Alixun's street photos (Panoramax, 2025)
// and an agent's of next door (2025). Heights, and the verandah's curve, are
// off the council's block, which is all still behind it.
//
// Guessed: where one shop stops and the next starts, and which lights in the
// band of windows open.

const CREAM = 0xb6b6b6;
const FRAME = 0x505050;
const IRON = 0x505050;
const DARK = 0x464646;

const START: Place = [16.4, -12.4];
const END: Place = [-9.2, -23.8];

const FOOT = -2.4;
const HEAD = 7.03;
const BAND: Span = [3.95, 5.42];
const PANES = 27;

/** The verandah's curve over the council's, out from the new wall. */
const CURVE: readonly Span[] = [
  [0, 3.92],
  [1.8, 3.69],
  [2.95, 3.3],
  [3.74, 2.72],
];

/** Each shop's board, under the verandah's edge: along it, and its grey. */
const BOARDS: readonly (readonly [span: Span, tone: number])[] = [
  [[0.7, 9.1], 0xa4a4a4],
  [[9.3, 12.9], 0x565656],
  [[13, 16.6], 0x7c7c7c],
  [[16.8, 20.5], 0x9a9a9a],
  [[20.7, 24.2], 0x5e5e5e],
  [[24.4, 27.8], 0x707070],
];

function upper(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  b.use(CREAM);
  front.skin(
    [0, length],
    [1.7, HEAD - 0.1],
    0,
    [{ u: [0.25, length - 0.25], y: BAND }],
    SUNK - 0.06
  );

  const [l, r]: Span = [0.25, length - 0.25];
  const wide = (r - l) / PANES;

  for (let i = 0; i < PANES; i++) {
    const u: Span = [l + i * wide, l + (i + 1) * wide];
    const opens = i % 4 === 2;

    front.glaze(
      glass,
      { u, y: BAND },
      { v: SUNK, across: 1, lit: 0.5, glow: 0x78, seed: 7 + Math.floor(i / 3) }
    );

    // Curtains and blinds behind most of them, as they are in every photo.
    if (i % 5 !== 1) {
      b.use(i % 3 ? 0x8a8a8a : 0x767676, 0x1a1a1a);
      patch(
        front,
        [u[0] + (i % 2) * wide * 0.3, u[1]],
        [BAND[0], BAND[1] - (i % 4) * 0.12],
        SUNK - 0.03
      );
    }

    b.use(FRAME);
    front.block(
      around(u[0], i % 4 === 0 ? 0.055 : 0.035),
      BAND,
      SUNK + 0.07,
      SUNK,
      "upright"
    );

    if (opens) {
      bar(front, u, around(4.62, 0.04), SUNK + 0.06, SUNK);
      patch(front, u, [BAND[0], BAND[0] + 0.07], SUNK + 0.04);
    }
  }

  front.block(around(r, 0.05), BAND, SUNK + 0.07, SUNK, "upright");
  bar(front, [l, r], [BAND[0], BAND[0] + 0.06], SUNK + 0.05, SUNK);
  bar(front, [l, r], [BAND[1] - 0.06, BAND[1]], SUNK + 0.05, SUNK);

  // A flat ledge over them, and the parapet's joints and cap.
  b.use(0x9c9c9c);
  front.block([0, length], [5.44, 5.62], 0.32);
  b.use(0x9e9e9e);

  for (let i = 1; i < 12; i++)
    patch(front, around((length * i) / 12, 0.012), [5.62, 6.9], 0.006);
  b.use(0x8c8c8c);
  front.block([-0.02, length + 0.02], [6.92, HEAD], 0.07, -0.5);
  front.face(
    [
      [0, 6.6, -0.5],
      [length, 6.6, -0.5],
      [length, HEAD, -0.5],
      [0, HEAD, -0.5],
    ],
    [0, 0, -1]
  );
}

function verandah(front: Elevation) {
  const { b, length } = front;
  ribbed(front, [0.1, length], CURVE, {
    tone: IRON,
    rib: 0x424242,
    every: 0.42,
    foot: 2.4,
    wide: 0.07,
  });

  // Battens along it, where its iron bends.
  b.use(0x5e5e5e);

  for (const [v, y] of CURVE.slice(1, 3))
    front.block([0.1, length], [y - 0.02, y + 0.05], v + 0.06, v - 0.06);
  b.use(0x4a4a4a);
  front.block([0.05, length + 0.05], [2.46, 2.76], 3.82, 3.68);

  for (const [span, tone] of BOARDS) {
    b.use(tone);
    front.block(span, [1.84, 2.44], 3.5, 3.2);
  }

  b.use(0x808080, 0xffffff);

  for (const u of [2, 5, 8, 11, 14.8, 18.6, 22.4, 26.2])
    front.block(around(u, 0.45), [1.79, 1.84], 1.66, 1.54);
}

/** Two tables under the verandah, and four chairs at each. */
function tables(front: Elevation) {
  const { b } = front;

  for (const u of [2, 7]) {
    b.use(0x5c5c5c);
    front.block(around(u, 0.4), [-0.42, -0.36], 1.7, 0.95);
    b.use(DARK);
    front.block(around(u, 0.04), [-1.35, -0.42], 1.36, 1.28);

    for (const side of [-1, 1])
      for (const v of [1.05, 1.42]) {
        b.use(0x545454);
        const at = u + side * 0.72;
        front.block(around(at, 0.17), [-0.84, -0.78], v + 0.17, v - 0.12);
        front.block(
          around(at + side * 0.17, 0.02),
          [-0.8, -0.3],
          v + 0.15,
          v - 0.1
        );
        front.block(around(at, 0.13), [-1.35, -0.84], v + 0.1, v - 0.06);
      }
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  shops(
    front,
    glass,
    [
      { span: [0.5, 3.7], over: 4, seed: 51 },
      { span: [4, 8.8], door: [4.1, 5.3], over: 5, seed: 52 },
      { span: [9.4, 12.7], door: [11.5, 12.6], over: 3, seed: 71 },
      { span: [13.2, 16.4], door: [13.3, 14.3], over: 3, seed: 72 },
      { span: [17, 20.3], door: [19.1, 20.2], over: 3, seed: 73 },
      { span: [20.9, 24], door: [21, 22], over: 3, seed: 74 },
      { span: [24.6, 27.6], door: [26.4, 27.5], over: 3, seed: 75 },
    ],
    {
      foot: (u) => -1.2 - u * 0.0145,
      top: 1.5,
      tone: DARK,
      frame: 0x5e5e5e,
      transom: 0.5,
      back: -0.18,
    }
  );

  // Each shop has its own strip of wall between it and the next.
  const { b } = front;

  for (const [u, tone] of [
    [9.1, 0x6e6e6e],
    [12.95, 0x8a8a8a],
    [16.7, 0x565656],
    [20.6, 0x7c7c7c],
    [24.3, 0x626262],
  ]) {
    b.use(tone);
    front.block(around(u, 0.17), [FOOT, 1.84], 0.05, 0, "upright");
  }
}

export const courtenay7: Civic = {
  id: "courtenay-7",
  name: "7 Courtenay Place",
  osm: 919975137,
  site: [1749294.4, 5427031.7, 5.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, START, END);

    upper(front, glass);
    verandah(front);
    tables(front);
    street(front, glass);
    b.use(CREAM);
    flank(front, 0, -1, [FOOT, HEAD], 0);
    flank(front, front.length, 1, [FOOT, HEAD], 0);

    return { solid: b.build(), glass: glass.build() };
  },
};

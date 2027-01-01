import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { KIOSK, YARD } from "../waterfront/freyberg";
import { PALE, Shore, STEEL } from "./shore";
import type { Monument } from "./types";

// The kiosk by Freyberg Beach's walkway, and the toilets behind it: two low
// concrete blocks under one flat timber roof, with a way through to the car park between them. Its outline is off
// LINZ's aerial photo of 2025 and its height off its lidar. The battens, the
// rafters and the yard's tables are off the user's photos, and what's on the
// car park's side is by eye.

/** The middle of its roof. */
const MIDDLE = KIOSK(11.6, -3.6);

// Heights over the yard, in metres that aren't exaggerated.
const HEAD = 2.32;
const ROOF = HEAD + 0.42;

const TIMBERS = 0xa0a0a0;
const DARK_TIMBER = 0x707070;
const BLOCK = 0xb0b0b0;
const SHUT = 0x2b2b2b;

type Span = readonly [number, number];

class Kiosk extends Shore {
  constructor() {
    super(MIDDLE);
  }

  /** A box in the kiosk's own metres: along it, across it and up. */
  block([u0, u1]: Span, [v0, v1]: Span, [y0, y1]: Span) {
    const own = [KIOSK(u0, v0), KIOSK(u1, v0), KIOSK(u1, v1), KIOSK(u0, v1)];

    this.b.loft([y0, y1].map((y) => own.map((p) => this.at(p, YARD, y))));

    return this;
  }
}

const CHAIR = 0x5e5e5e;

/** A chair on the `side` of a table that it's drawn up to. */
function chair(s: Kiosk, [u, v]: Span, side: number, tone = CHAIR) {
  s.use(tone).block([u - 0.2, u + 0.2], [v - 0.2, v + 0.2], [0.42, 0.46]);
  const back = v + side * 0.19;
  s.block([u - 0.2, u + 0.2], [back - 0.02, back + 0.02], [0.46, 0.86]);

  for (const k of [-0.17, 0.17])
    s.block([u + k - 0.02, u + k + 0.02], [v - 0.17, v + 0.17], [0, 0.42]);
}

/** A long table with chairs down both sides. */
function table(s: Kiosk, [u, v]: Span, long: number, wide = 0.8) {
  const [a, b] = [u - long / 2, u + long / 2];
  s.use(0x8e8e8e).block([a, b], [v - wide / 2, v + wide / 2], [0.7, 0.76]);

  for (const at of [a + 0.08, b - 0.08])
    for (const side of [-1, 1]) {
      const w = v + side * (wide / 2 - 0.08);
      s.use(0x9c9c9c).block(
        [at - 0.05, at + 0.05],
        [w - 0.05, w + 0.05],
        [0, 0.7]
      );
    }

  for (const at of [-0.8, 0, 0.8])
    for (const side of [-1, 1])
      chair(s, [u + at, v + side * (wide / 2 + 0.12)], side);
}

/** A small square one, and two chairs. */
function cafe(s: Kiosk, [u, v]: Span) {
  s.use(0xa8a8a8).block(
    [u - 0.33, u + 0.33],
    [v - 0.33, v + 0.33],
    [0.7, 0.74]
  );
  s.use(STEEL).block([u - 0.04, u + 0.04], [v - 0.04, v + 0.04], [0, 0.7]);

  for (const side of [-1, 1]) chair(s, [u, v + side * 0.62], side, 0xb4b4b4);
}

export const freybergKiosk: Monument = {
  id: "freybergKiosk",
  name: "Freyberg Beach's kiosk",
  site: Shore.site(MIDDLE),
  clear: 14,
  gone: [
    {
      // The council's one block for all of it.
      outline: [
        KIOSK(-1.6, 0.7),
        KIOSK(25, 0.7),
        KIOSK(25, -8.9),
        KIOSK(-1.6, -8.9),
      ].map(([e, n]): Plan => [e - MIDDLE[0], MIDDLE[1] - n]),
      high: 7,
    },
  ],
  create() {
    const s = new Kiosk();
    // The slab under it, and the blocks with a way through between.
    s.use(PALE).block([-0.4, 24.4], [-7.1, -0.1], [-0.5, 0.03]);

    for (const [from, to] of [
      [1.2, 11.3],
      [17, 23],
    ])
      s.use(BLOCK).block([from, to], [-6.6, -2.6], [0, HEAD]);

    // The kiosk opens on the yard, its barn doors back against the wall, with
    // a cabinet across it.
    s.use(SHUT).block([1.14, 1.3], [-6.1, -4], [0.05, 2.12]);
    s.use(0xb8b8b8).block([1, 1.3], [-5.6, -4.1], [0.05, 0.98]);

    for (const [from, to] of [
      [-4, -2.75],
      [-7.35, -6.1],
    ]) {
      s.use(0x868686).block([1.08, 1.16], [from, to], [0.08, 2.1]);

      for (const y of [0.35, 1.75])
        s.use(DARK_TIMBER).block([1.04, 1.1], [from, to], [y, y + 0.14]);
    }

    // And doors down both sides.
    for (const [from, to] of [
      [2.2, 4.2],
      [5.4, 6.4],
      [8.6, 9.6],
      [17.7, 18.6],
      [19.4, 20.3],
      [21.2, 22.1],
    ]) {
      s.use(SHUT).block([from, to], [-2.68, -2.56], [0.05, 2.1]);
      s.block([from, to], [-6.66, -6.56], [0.05, 2.1]);
      s.use(0x6c6c6c).block(
        [from + 0.06, to - 0.06],
        [-2.6, -2.53],
        [0.05, 2.04]
      );
      s.block([from + 0.06, to - 0.06], [-6.69, -6.6], [0.05, 2.04]);
    }

    // Close battens stood up along the walkway's side, as high as the roof,
    // with a gap to go in by.
    for (const [from, to] of [
      [-0.55, 11.6],
      [14, 23.95],
    ]) {
      s.use(SHUT).block([from, to], [-0.4, -0.36], [0.06, HEAD]);

      for (let u = from; u < to; u += 0.2)
        s.use(TIMBERS + ((u * 35) & 7) * 0x10101).block(
          [u, u + 0.165],
          [-0.36, -0.29],
          [0, HEAD + 0.1]
        );
    }

    for (const u of [5.3, 11.6, 17, 23.7])
      s.use(DARK_TIMBER).block([u - 0.07, u + 0.07], [-6.82, -6.68], [0, HEAD]);

    // Beams along it, the roof, and boards on edge across the top of that. At
    // the yard's end there's no roof between them.
    for (const v of [-0.55, -2.5, -5.1, -6.75])
      s.use(DARK_TIMBER).block(
        [-0.6, 23.9],
        [v - 0.05, v + 0.05],
        [HEAD, HEAD + 0.18]
      );

    s.use(0x5a5a5a).block(
      [1.3, 23.8],
      [-6.9, -0.3],
      [HEAD + 0.18, HEAD + 0.24]
    );

    for (let u = -0.45; u < 23.8; u += 0.5) {
      // Longer over the way in from the car park.
      const out = u > 12 && u < 15.4 ? -8.1 : -6.95;
      s.use(0x929292).block(
        [u - 0.025, u + 0.025],
        [out, -0.25],
        [HEAD + 0.18, ROOF - 0.03]
      );
    }

    // The fascia round them.
    for (const [us, vs] of [
      [
        [-0.7, 24],
        [-0.3, -0.2],
      ],
      [
        [-0.7, 24],
        [-7.05, -6.95],
      ],
      [
        [-0.7, -0.6],
        [-7.05, -0.2],
      ],
      [
        [23.9, 24],
        [-7.05, -0.2],
      ],
    ] satisfies [Span, Span][])
      s.use(TIMBERS).block(us, vs, [HEAD + 0.1, ROOF]);

    // Behind the toilets, something in a white box.
    s.use(PALE).block([24.4, 26.8], [-7.1, -5.3], [-0.5, 0.05]);
    s.use(0xc8c8c8).block([25, 26], [-6.7, -5.8], [0.05, 1.15]);

    // The yard before it: tables, and a low wall to the car park.
    table(s, [-2.6, -2.2], 2.6);
    table(s, [-2.6, -4.9], 2.6);

    for (const at of [
      [-5.6, -1.3],
      [-5.8, -3.4],
      [-5.6, -5.6],
      [0.3, -1.4],
    ] as const)
      cafe(s, at);
    s.use(BLOCK).block([-7.2, 0.9], [-7.05, -6.75], [-0.4, 0.72]);
    s.use(0xb0b0b0).block([-7.25, 0.95], [-7.1, -6.7], [0.72, 0.77]);

    return s.build();
  },
};

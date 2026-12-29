import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign, widthOf } from "../civic/letters";
import { finished, FlatLetters } from "./forms";
import type { Monument } from "./types";

// The WELL_NGTON sign on the wharf by Te Papa, whose visitors stand in for the
// I. It's been there since 2019, and still was in December 2025 (The Spinoff).
//
// The curve it's on and the platform behind it are from the council's aerial
// photo of 2025, and the letters' shapes and widths from photos on Wikimedia
// Commons (2025). It's 8.9 m along and just over 2.2 m high, as the council
// said when it went in.
//
// Its film changes colour as you pass, so the faces' dark grey and the sides'
// paler one are only how it looks from the front.
//
// It's read from the west: x is east and z is south, along the letters.

/** The middle of the curve the letters are on, and its radius. */
const MIDDLE = [-5.63, 2.3] as const;
const RADIUS = 6.2;

const HEIGHT = 2.2;
const DEPTH = 0.42;
const GAP = 0.185;

const FACE = 0x5a5a5a;
const SIDE = 0x8a8a8a;
const STEEL = 0x9a9a9a;
const DECKING = 0x6e6e6e;

/** Each letter and how wide it is, m. The second L's foot is for standing on. */
const LETTERS: readonly (readonly [letter: string, wide: number])[] = [
  ["W", 1.25],
  ["E", 0.62],
  ["L", 0.6],
  ["L", 0.62],
  ["_", 0.35],
  ["N", 0.78],
  ["G", 0.68],
  ["T", 0.72],
  ["O", 0.72],
  ["N", 0.9],
];

/** On the curve, `along` it from its middle going south and `out` from it. */
const on = (along: number, out: number, y: number): Vec => {
  const angle = along / RADIUS;

  return [
    MIDDLE[0] + Math.cos(angle) * (RADIUS + out),
    y,
    MIDDLE[1] + Math.sin(angle) * (RADIUS + out),
  ];
};

function letter(b: ModelBuilder, c: string, along: number, wide: number) {
  const angle = (along + wide / 2) / RADIUS;
  // From left to right as you read it, stretched to its width.
  const k = wide / (widthOf(c) * HEIGHT);
  const run = [-Math.sin(angle) * k, Math.cos(angle) * k] as const;
  const middle = on(along + wide / 2, 0, 0.06);

  const start = (out: number): Vec => [
    middle[0] - Math.sin(angle) * (-wide / 2) + Math.cos(angle) * out,
    middle[1],
    middle[2] - (Math.cos(angle) * wide) / 2 + Math.sin(angle) * out,
  ];

  b.use(SIDE);
  sign(b, c, start(DEPTH), run, {
    size: HEIGHT,
    weight: 0.2,
    depth: DEPTH / k,
  });
  b.use(FACE);
  sign(new FlatLetters(b), c, start(0), run, {
    size: HEIGHT,
    weight: 0.2,
    depth: 0.012 / k,
  });
}

export const wellNgtonSign: Monument = {
  id: "wellNgtonSign",
  name: "WELL_NGTON sign",
  site: [1749307, 5427582, 2.86],
  create() {
    const b = new ModelBuilder();
    let along = -4.45;

    for (const [c, wide] of LETTERS) {
      if (c === "_") {
        // On from the L's foot, at the same height.
        const [from, to] = [along - GAP - 0.03, along + wide];
        const top = HEIGHT * 0.2 + 0.06;

        const ends = [from, to].map((v): Vec[] => [
          on(v, 0, 0.06),
          on(v, 0, top),
          on(v, DEPTH, top),
          on(v, DEPTH, 0.06),
        ]);

        b.use(SIDE).loft(ends);
        b.use(FACE).quad(
          on((from + to) / 2, 1, 0.2),
          on(from, -0.012, 0.06),
          on(to, -0.012, 0.06),
          on(to, -0.012, top),
          on(from, -0.012, top)
        );
      } else letter(b, c, along, wide);
      along += wide + GAP;
    }

    // The low platform behind, for climbing up to the I, and its kerb.
    const steps = 12;

    const arc = (r0: number, r1: number, y0: number, y1: number) =>
      b.loft(
        Array.from({ length: steps + 1 }, (_, i) => {
          const v = -4.7 + (9.4 * i) / steps;

          return [on(v, r0, y0), on(v, r0, y1), on(v, r1, y1), on(v, r1, y0)];
        })
      );

    b.use(STEEL);
    arc(-0.05, DEPTH + 0.08, -0.4, 0.07);
    b.use(DECKING);
    arc(DEPTH + 0.08, 1.5, -2.2, 0.16);
    b.use(STEEL);
    arc(1.5, 1.58, -2.2, 0.2);

    return finished(b, undefined, 30);
  },
};

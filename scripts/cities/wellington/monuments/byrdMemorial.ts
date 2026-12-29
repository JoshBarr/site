import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { finished, Spot } from "./forms";
import type { Monument } from "./types";

// The Byrd Memorial on the summit of Mount Victoria, of 1962: a tiled tent
// that points to the South Pole, with Admiral Byrd's bust in its open end.
//
// Its plan is from the council's aerial photo of 2025, its height from the
// shadow there beside a photo of 2023 on Wikimedia Commons, which everything
// in its open end is from too. The pattern in the tiles is left at a few
// greys, and the stones behind the bust are set by eye.
//
// x is east and z is south.

const NAVY = 0x4c4c4c;
const PALE = 0x7c7c7c;
const JOINT = 0x5a5a5a;
const STONE = 0x848484;
const BRONZE = 0x424242;
const STEEL = 0xb0b0b0;
const PAVING = 0x8a8a8a;

/** The tent's four corners: its toe to the north, and its peak overhead. */
const TOE: Vec = [0.62, 0, -5.1];
const WEST: Vec = [-1.05, 0, 1.35];
const EAST: Vec = [2.3, 0, 1.35];
const PEAK: Vec = [0.52, 3.6, 3.1];

const between = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const down = (p: Vec, by: number): Vec => [p[0], p[1] - by, p[2]];

function side(b: ModelBuilder, base: Vec, sign: number) {
  /** On the outside, `u` along from the toe and `v` up from the ground. */
  const at = (u: number, v: number, out = 0): Vec => {
    const p = between(between(TOE, base, u), between(TOE, PEAK, u), v);

    return [p[0] + sign * out, p[1] + out * 0.4, p[2]];
  };

  /** Inside, where the two sides must meet under the spine and not cross. */
  const inner = (u: number, v: number): Vec => {
    const p = at(u, v);

    return [p[0] - sign * 0.16 * (1 - v), p[1] - 0.05 - 0.3 * v, p[2]];
  };

  const inside: Vec = [0.55, 0.4, 0];

  // The outside, with its pale middle in a dark border.
  const rows = 6;
  const steps = 14;

  for (let i = 0; i < steps; i++)
    for (let j = 0; j < rows; j++) {
      const [u, next] = [i / steps, (i + 1) / steps];
      const [v, over] = [j / rows, (j + 1) / rows];
      const edge = i === steps - 1 || j === 0 || i < 2;
      const cloud = (i * 5 + j * 3 + ((i * j) % 4) * 2) % 7;
      b.use(edge ? NAVY : PALE + (cloud - 3) * 0x050505);

      if (i) b.quad(inside, at(u, v), at(next, v), at(next, over), at(u, over));
      else b.triangle(inside, at(0, 0), at(next, v), at(next, over));
    }

  // The lines of its tiles.
  b.use(JOINT);
  const line = new Spot(b);

  for (let j = 1; j < 6; j++)
    line.wire([at(0.3, j / 6, 0.002), at(0.93, j / 6, 0.002)], 0.008, 3);

  // The inside, and the edge round its open end.
  const outer: Vec = [sign * 9, 2, 0];
  b.use(NAVY).triangle(outer, inner(0.02, 0), inner(1, 0), inner(1, 1));
  b.quad([0.5, 1.5, -3], at(1, 0), at(1, 1), inner(1, 1), inner(1, 0));
}

function shrine(b: ModelBuilder) {
  // A stone wall across it, with the bust on a shelf in a niche.
  const s = new Spot(b, { at: [0.6, 0, 0.92] });
  s.use(STONE).slab(
    [
      [-1.46, 0, 0],
      [1.46, 0, 0],
      [0, 2.56, 0],
    ],
    [0, 0, -0.1]
  );

  for (let j = 0; j < 9; j++) {
    const y = 0.72 + j * 0.19;
    const half = 1.4 * (1 - y / 2.5);

    for (let i = 0; i < 9; i++) {
      const x = -half + ((i + (j % 2) * 0.5) * half * 2) / 9;

      if (x + 0.13 > half) continue;

      // Not over the niche, nor over the plate under it.
      if (y > 1.2 && y < 2.1 && Math.abs(x) < 0.5 - (y - 1.2) * 0.4) continue;

      if (y < 1.2 && y > 0.85 && Math.abs(x + 0.05) < 0.36) continue;
      const tone = 0x74 + ((i * 7 + j * 11) % 6) * 9;
      s.use(tone * 0x010101).block(
        [x, y, -0.01],
        [x + 0.1 + ((i + j) % 3) * 0.02, y + 0.14, 0.03]
      );
    }
  }

  s.use(0x5c5c5c).slab(
    [
      [-0.42, 1.3, 0.012],
      [0.42, 1.3, 0.012],
      [0, 2.16, 0.012],
    ],
    [0, 0, -0.05]
  );
  s.use(0x848484).block([-0.5, 1.22, 0], [0.5, 1.31, 0.24]);
  s.use(BRONZE).block([-0.3, 0.88, 0], [0.3, 1.14, 0.05]);
  s.limb(
    [
      [0, 1.32, 0.12, 0.2, 0.1],
      [0, 1.46, 0.12, 0.18, 0.1],
      [0, 1.55, 0.12, 0.08, 0.08],
      [0, 1.62, 0.12, 0.075, 0.08],
    ],
    { sides: 9, side: [1, 0, 0], round: false }
  );
  s.ball([0, 1.74, 0.13], [0.105, 0.15, 0.125], 10, 6);

  // The low plinth in front comes to a point, with a plate on each side.
  const [left, right]: Vec[] = [
    [-0.98, 0, 1.36],
    [2.2, 0, 1.36],
  ];

  const nose: Vec = [0.6, 0, 2.2];

  const level = (y: number, back: number, inset: number): Vec[] => [
    [left[0] + inset, y, left[2] - back],
    [nose[0], y, nose[2] - back * 1.5],
    [right[0] - inset, y, right[2] - back],
    [right[0] - 0.14 - inset, y, 0.86],
    [left[0] + 0.14 + inset, y, 0.86],
  ];

  const plain = new Spot(b);
  plain.use(NAVY).loft([level(-0.2, 0, 0), level(0.6, 0.12, 0.36)]);

  for (const end of [left, right]) {
    const on = (t: number, y: number, out: number): Vec => {
      const p = between(end, nose, t);
      const back = 0.12 + 0.06 * t;

      return [
        p[0] + ((nose[0] - end[0]) / 1.6) * 0.36 * (1 - t) * (y / 0.6),
        y,
        p[2] - (back * y) / 0.6 + out,
      ];
    };

    b.use(0x5e5e5e);
    plain.loft([
      [
        on(0.2, 0.08, 0),
        on(0.92, 0.08, 0),
        on(0.92, 0.54, 0),
        on(0.2, 0.54, 0),
      ],
      [
        on(0.2, 0.08, 0.03),
        on(0.92, 0.08, 0.03),
        on(0.92, 0.54, 0.03),
        on(0.2, 0.54, 0.03),
      ],
    ]);
  }
}

function surround(s: Spot) {
  // Pale paving round it, and a handrail down each side.
  for (const [base, sign] of [
    [WEST, -1],
    [EAST, 1],
  ] as const) {
    const out = (p: Vec, by: number, y: number): Vec => [
      p[0] + sign * by,
      y,
      p[2] + 0.12,
    ];

    s.use(PAVING).loft([
      [
        out(TOE, 0, 0.02),
        out(TOE, 0.42, 0.02),
        out(base, 0.5, 0.02),
        out(base, 0, 0.02),
      ],
      [
        out(TOE, 0, -0.2),
        out(TOE, 0.42, -0.2),
        out(base, 0.5, -0.2),
        out(base, 0, -0.2),
      ],
    ]);

    const rail = (t: number, y: number) => out(between(TOE, base, t), 0.42, y);
    s.use(STEEL).bar(rail(0, 0.96), rail(1.03, 0.96), 0.026, 5);

    for (const t of [0, 0.16, 0.32, 0.48, 0.64, 0.8, 0.94, 1.03])
      s.bar(rail(t, -0.05), rail(t, 0.96), 0.024, 5);
  }
}

export const byrdMemorial: Monument = {
  id: "byrdMemorial",
  name: "Byrd Memorial",
  site: [1750173, 5426719, 179.6],
  create() {
    const b = new ModelBuilder();
    side(b, WEST, -1);
    side(b, EAST, 1);
    // Its spine, where the two sides meet.
    const s = new Spot(b);
    s.use(NAVY).wire([down(TOE, -0.01), down(PEAK, 0)], 0.035, 5);
    shrine(b);
    surround(s);

    return finished(b, undefined, 25);
  },
};

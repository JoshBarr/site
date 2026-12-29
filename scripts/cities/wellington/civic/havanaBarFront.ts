import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { pick } from "./weathered";

// What's between Havana Bar and the footpath: the west cottage's paved terrace
// with its bench and street lamp, the steps up from the alley, and the east
// one's deck. Both have rails of welded rod with a small frame in each bay.
//
// Along, up and out from the bar's middle, as in havanaBar.ts.

const BLUE = 0xa0a0a0;
const PALE = 0xb0b0b0;
const RUST = 0x565656;
const GREEN = 0x868686;
const DARK = 0x444444;
const PAVED = 0x545454;
const BOARD = 0x707070;

/** The deck, and the rail round it. */
const DECK = 1.58;
const EDGE = 8.36;
const RAIL = 2.5;

/** A thin round rod. */
function rod(e: Elevation, p: Vec, q: Vec, radius = 0.011) {
  const { b } = e;
  b.sides = 4;
  b.cylinder(e.at(p), e.at(q), radius);
  b.sides = 8;
}

/** A square post or beam, between two corners in the wall's own metres. */
const beam = (e: Elevation, u: Span, y: Span, [back, v]: Span) =>
  e.block(u, y, v, back);

/** One bay of rail: rods corner to corner, and a frame where they cross. */
function bay(
  e: Elevation,
  /** A place in the bay: 0 to 1 along it, and up it. */
  at: (t: number, up: number) => Vec,
  wide: number
) {
  rod(e, at(0, 0), at(1, 1));
  rod(e, at(0, 1), at(1, 0));
  rod(e, at(0.5, 0), at(0.5, 1));
  rod(e, at(0, 0), at(0, 1));

  const [l, r] = [0.5 - wide / 2, 0.5 + wide / 2];
  const [low, high] = [0.36, 0.67];

  for (const [p, q] of [
    [at(l, low), at(r, low)],
    [at(l, high), at(r, high)],
    [at(l, low), at(l, high)],
    [at(r, low), at(r, high)],
  ])
    rod(e, p, q, 0.022);
}

/** A panelled post with a cap and a ball on it. */
function newel(
  e: Elevation,
  [u, v]: Span,
  half: number,
  [foot, cap, ball]: readonly [number, number, number],
  [paint, panel]: Span
) {
  const { b } = e;

  const ring = (k: number, y: number) =>
    [
      [-k, -k],
      [k, -k],
      [k, k],
      [-k, k],
    ].map(([a, c]) => e.at([u + a, y, v + c]));

  b.use(paint);
  b.loft([ring(half, foot), ring(half, cap - 0.07)], { caps: false });
  b.loft([ring(half * 1.1, foot), ring(half * 1.1, foot + 0.1)]);
  b.loft([
    ring(half * 1.14, cap - 0.07),
    ring(half * 1.22, cap - 0.03),
    ring(half * 1.22, cap),
  ]);
  b.loft([ring(half, cap), ring(half * 0.4, cap + 0.09)]);

  // A sunk panel on each side of it.
  const [low, high] = [foot + 0.17, cap - 0.15];
  const wide = half * 0.62;

  for (const [m, n] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ])
    for (const [size, grey, off] of [
      [1, panel, 0.004],
      [0.72, paint, 0.008],
    ]) {
      const more = (1 - size) * wide * 0.7;

      const at = (t: number, y: number): Vec => [
        u + m * (half + off) - n * t * wide * size,
        y,
        v + n * (half + off) + m * t * wide * size,
      ];

      b.use(grey);
      e.face(
        [
          at(-1, low + more),
          at(1, low + more),
          at(1, high - more),
          at(-1, high - more),
        ],
        [m, 0, n]
      );
    }

  if (!ball) return;

  b.use(paint);
  b.loft(
    [
      [0.35, -1],
      [0.8, -0.62],
      [1, 0],
      [0.8, 0.62],
      [0.3, 0.95],
    ].map(([k, y]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = ((i + 0.5) / 8) * Math.PI * 2;

        return e.at([
          u + Math.cos(angle) * ball * k,
          cap + 0.08 + ball * (1 + y),
          v + Math.sin(angle) * ball * k,
        ]);
      })
    )
  );
}

/** A folding table, on crossed legs. */
function table(e: Elevation, [u, y, v]: Vec, wide = 0.33) {
  const { b } = e;
  b.use(0x6c6c6c);
  e.block([u - wide, u + wide], [y + 0.7, y + 0.73], v + 0.3, v - 0.3);
  b.use(DARK);

  for (const w of [v - 0.22, v + 0.22]) {
    rod(e, [u - wide * 0.8, y, w], [u + wide * 0.6, y + 0.7, w], 0.014);
    rod(e, [u + wide * 0.8, y, w], [u - wide * 0.6, y + 0.7, w], 0.014);
  }
}

/** A round stool on splayed legs. */
function stool(e: Elevation, [u, y, v]: Vec, seat: number) {
  const { b } = e;
  b.use(seat);
  b.sides = 9;
  b.cylinder(e.at([u, y + 0.48, v]), e.at([u, y + 0.53, v]), 0.16);
  b.sides = 8;
  b.use(DARK);

  for (const [m, n] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    rod(
      e,
      [u + m * 0.17, y, v + n * 0.17],
      [u + m * 0.05, y + 0.48, v + n * 0.05],
      0.011
    );
}

/** The old street lamp on the corner of the terrace. */
function lamp(e: Elevation, u: number, v: number) {
  const { b } = e;

  const turned = (rings: readonly Span[]) =>
    b.loft(
      rings.map(([y, radius]) =>
        Array.from({ length: 14 }, (_, i) => {
          const angle = ((i + 0.5) / 14) * Math.PI * 2;

          return e.at([
            u + Math.cos(angle) * radius,
            y,
            v + Math.sin(angle) * radius,
          ]);
        })
      )
    );

  newel(e, [u, v], 0.26, [0.9, 1.88, 0], [BLUE, 0x828282]);
  b.use(BLUE);
  turned([
    [1.88, 0.24],
    [1.98, 0.2],
    [2.06, 0.13],
    [2.36, 0.1],
    [2.42, 0.115],
    [2.47, 0.06],
    [2.9, 0.052],
    [3.62, 0.042],
  ]);
  turned([
    [3.62, 0.06],
    [3.7, 0.075],
    [3.74, 0.095],
    [3.78, 0.095],
  ]);
  b.use(0x808080, 0xffffff);
  turned([
    [3.78, 0.09],
    [3.86, 0.145],
    [3.98, 0.17],
    [4.06, 0.165],
    [4.11, 0.12],
  ]);
  b.use(0xb8b8b8, 0x909090);
  turned([
    [4.11, 0.125],
    [4.15, 0.11],
    [4.2, 0.05],
    [4.27, 0.045],
    [4.31, 0.01],
  ]);
}

/** The terrace's paving, which slopes up to the wall. */
const paving = (v: number) => 0.98 + ((8.3 - v) / 2.5) * 0.3;

export function terrace(e: Elevation) {
  const { b } = e;
  const [l, r] = [-6.05, -0.72];
  const [back, front] = [5.7, 8.44];

  b.use(PAVED);
  e.face(
    [
      [l, paving(back), back],
      [r - 0.15, paving(back) - 0.02, back],
      [r, 0.94, front],
      [l, 0.98, front],
    ],
    [0, 1, 0]
  );
  b.use(0x484848);
  e.face(
    [
      [l, -0.5, front],
      [r, -0.5, front],
      [r, 0.94, front],
      [l, 0.98, front],
    ],
    [0, 0, 1]
  );
  e.face(
    [
      [r, -0.5, front],
      [r - 0.15, -0.5, back],
      [r - 0.15, paving(back) - 0.02, back],
      [r, 0.94, front],
    ],
    [1, 0, 0]
  );

  // The way up into the alley, beside it.
  b.use(PAVED);

  for (const [[v, y], [w, z]] of [
    [
      [8.5, 0.72],
      [5.7, 1.24],
    ],
    [
      [5.7, 1.24],
      [-5.6, 2.04],
    ],
  ])
    e.face(
      [
        [-0.95, y, v],
        [0.14, y, v],
        [0.14, z, w],
        [-0.95, z, w],
      ],
      [0, 1, 0]
    );

  // The bench, of boards painted any old way, round two sides.
  const stripes = [0x8c8c8c, 0x6a6a6a, 0xb0b0b0, 0x787878];

  for (let i = 0; i < 4; i++) {
    const foot = 0.94 + i * 0.12;
    b.use(stripes[i]);
    e.block([-4.3, -1.36], [foot, foot + 0.115], 6.24, 5.78, "upright");
    b.use(stripes[(i + 2) % 4]);
    e.block([-4.3, -3.88], [foot, foot + 0.115], 7.86, 6.24, "upright");
  }

  for (let i = 0; i < 3; i++) {
    b.use(stripes[(i + 1) % 4]);
    e.block([-4.34, -1.32], [1.42, 1.455], 5.93 + i * 0.16, 5.78 + i * 0.16);
    e.block(
      [-4.34 + i * 0.16, -4.19 + i * 0.16],
      [1.42, 1.455],
      7.9,
      5.8 + 0.3
    );
  }

  b.use(PALE);
  e.block([-1.42, -1.32], [0.94, 1.44], 6.3, 5.78);

  // Steps up to the west cottage's door, and their handrails.
  b.use(0x5c5c5c);

  for (const [y, v] of [
    [1.7, 6.6],
    [1.5, 6.95],
    [1.3, 7.3],
    [1.12, 7.65],
  ])
    e.block([-5.92, -4.46], [0.5, y], v, 5.7);

  b.use(DARK);

  for (const u of [-5.9, -4.5]) {
    rod(e, [u, 1.7, 6.5], [u, 2.6, 6.5], 0.02);
    rod(e, [u, 1.7, 5.8], [u, 2.6, 5.8], 0.02);
    rod(e, [u, 1.1, 7.6], [u, 2.0, 7.6], 0.02);
    rod(e, [u, 2.6, 5.8], [u, 2.6, 6.5], 0.024);
    rod(e, [u, 2.6, 6.5], [u, 2.0, 7.6], 0.024);
    bay(e, (t, up) => [u, 1.75 + up * 0.8, 5.8 + t * 0.7], 0.45);
    bay(e, (t, up) => [u, 1.75 - t * 0.6 + up * 0.8, 6.5 + t * 1.1], 0.45);
  }

  // The rail along the footpath, from a post with a ball to the lamp.
  newel(e, [-4.04, 8.3], 0.18, [0.9, 1.92, 0.085], [BLUE, 0x828282]);
  b.use(PALE);
  beam(e, [-3.86, -1.27], [1.74, 1.79], [8.25, 8.35]);
  b.use(RUST);
  beam(e, [-3.86, -1.27], [1.05, 1.075], [8.29, 8.31]);

  for (let i = 0; i < 3; i++)
    bay(e, (t, up) => [-3.86 + (i + t) * 0.863, 1.07 + up * 0.67, 8.3], 0.56);

  // And on past the steps, to the edge of the section.
  b.use(PALE);
  beam(e, [-6.02, -4.22], [1.74, 1.79], [8.25, 8.35]);
  b.use(RUST);
  bay(e, (t, up) => [-6 + t * 0.9, 1.07 + up * 0.67, 8.3], 0.5);
  bay(e, (t, up) => [-5.1 + t * 0.88, 1.07 + up * 0.67, 8.3], 0.5);

  lamp(e, -1.06, 8.2);

  for (const [u, v] of [
    [-3.1, 7.1],
    [-1.95, 7.0],
  ])
    table(e, [u, paving(v), v]);

  stool(e, [-2.55, paving(7.5), 7.5], 0x707070);
  stool(e, [-3.6, paving(7.6), 7.6], 0x5c5c5c);
}

/** The steps up to the deck from the footpath, and their two handrails. */
function steps(e: Elevation) {
  const { b } = e;

  for (let i = 0; i < 5; i++) {
    const top = DECK - 0.145 * i;
    const v = 6.72 + i * 0.355;
    b.use(0x606060);
    e.block([0.1, 1.24], [0.4, top - 0.03], v - 0.02, v - 0.5);
    b.use(BOARD);
    e.block([0.08, 1.24], [top - 0.03, top], v + 0.02, v - 0.4);
    b.use(0x565656);
    e.face(
      [
        [0.08, top + 0.002, v - 0.17],
        [1.24, top + 0.002, v - 0.17],
        [1.24, top + 0.002, v - 0.155],
        [0.08, top + 0.002, v - 0.155],
      ],
      [0, 1, 0]
    );
  }

  /** Down the flight: how high the treads' noses are at `v`. */
  const nose = (v: number) => DECK - ((v - 6.72) * 0.145) / 0.355;

  b.use(RUST);

  for (const v of [5.84, 6.6])
    rod(e, [0.1, DECK, v], [0.1, DECK + 0.94, v], 0.02);

  rod(e, [0.1, DECK + 0.94, 5.84], [0.1, DECK + 0.94, 6.6], 0.026);
  bay(e, (t, up) => [0.1, DECK + 0.06 + up * 0.88, 5.84 + t * 0.76], 0.5);
  rod(e, [0.1, DECK + 0.94, 6.6], [0.1, nose(8.25) + 0.92, 8.25], 0.026);
  rod(e, [0.1, DECK + 0.08, 6.6], [0.1, nose(8.25) + 0.1, 8.25], 0.016);
  rod(e, [0.1, 0.7, 8.25], [0.1, nose(8.25) + 0.92, 8.25], 0.022);

  for (const i of [0, 1])
    bay(
      e,
      (t, up) => {
        const v = 6.6 + (i + t) * 0.825;

        return [0.1, nose(v) + 0.1 + up * 0.82, v];
      },
      0.46
    );

  // The other's only a bar, off the deck's post and round at its end.
  rod(e, [1.3, DECK + 0.78, 6.75], [1.18, nose(8.45) + 0.72, 8.45], 0.026);
  rod(
    e,
    [1.18, nose(8.45) + 0.72, 8.45],
    [1.18, nose(8.45) + 0.66, 8.52],
    0.026
  );
  rod(e, [1.28, DECK, 6.75], [1.28, DECK + 0.78, 6.75], 0.02);
}

export function deck(e: Elevation) {
  const { b } = e;
  const [l, r] = [1.22, 4.84];

  // Its base is a wall, with cracks down it.
  b.use(0x7e7e7e);
  e.block([l + 0.03, r], [-0.8, DECK - 0.2], EDGE - 0.06, 5.7);
  b.use(0x5c5c5c);

  for (const [u, foot, top] of [
    [3.35, 0.4, 1.37],
    [4.42, 0.4, 0.86],
  ])
    e.face(
      [
        [u, foot, EDGE - 0.057],
        [u + 0.02, foot, EDGE - 0.057],
        [u + 0.012, top, EDGE - 0.057],
        [u - 0.004, top, EDGE - 0.057],
      ],
      [0, 0, 1]
    );

  b.use(0x9c9c9c);
  e.face(
    [
      [2.9, 0.62, EDGE - 0.057],
      [3.3, 0.58, EDGE - 0.057],
      [3.32, 0.74, EDGE - 0.057],
      [3.05, 0.7, EDGE - 0.057],
    ],
    [0, 0, 1]
  );
  b.use(0xb0b0b0);
  b.sides = 7;
  b.cylinder(e.at([3.98, 0.3, EDGE]), e.at([3.98, 1.0, EDGE]), 0.035);
  b.sides = 8;

  // Two boards along its edge, and the boards across it.
  b.use(0x5a5a5a);
  e.block([l, r], [DECK - 0.11, DECK - 0.02], EDGE, 5.7);
  b.use(0x525252);
  e.block([l, r], [DECK - 0.21, DECK - 0.115], EDGE - 0.015, 5.7);

  const rows = 18;

  for (let i = 0; i < rows; i++) {
    const v = 5.7 + ((EDGE + 0.02 - 5.7) * i) / rows;
    const next = 5.7 + ((EDGE + 0.02 - 5.7) * (i + 1)) / rows;
    const from = next < 6.72 ? 0.08 : l;

    b.use(
      pick(
        [0x76, 0x7e, 0x82, 0x7a].map((k) => k * 0x010101),
        ((i * 7) % 11) / 11
      )
    );
    e.face(
      [
        [from, DECK, v],
        [r, DECK, v],
        [r, DECK, next - 0.012],
        [from, DECK, next - 0.012],
      ],
      [0, 1, 0]
    );
    b.use(0x4c4c4c);
    e.face(
      [
        [from, DECK - 0.004, next - 0.02],
        [r, DECK - 0.004, next - 0.02],
        [r, DECK - 0.004, next],
        [from, DECK - 0.004, next],
      ],
      [0, 1, 0]
    );
  }

  for (const u of [1.385, 4.675])
    newel(e, [u, EDGE - 0.16], 0.155, [DECK, 2.56, 0.068], [GREEN, 0x6a6a6a]);

  // Along the front, and back to the wall at its far end.
  b.use(PALE);
  beam(e, [1.55, 4.51], [RAIL - 0.03, RAIL + 0.01], [EDGE - 0.21, EDGE - 0.11]);
  beam(e, [4.62, 4.72], [RAIL - 0.03, RAIL + 0.01], [5.8, EDGE - 0.32]);
  b.use(RUST);
  beam(e, [1.55, 4.51], [DECK + 0.01, DECK + 0.03], [EDGE - 0.17, EDGE - 0.15]);

  const up = (share: number) => DECK + 0.02 + share * (RAIL - DECK - 0.05);

  for (let i = 0; i < 3; i++)
    bay(e, (t, k) => [1.55 + (i + t) * 0.987, up(k), EDGE - 0.16], 0.46);

  for (let i = 0; i < 2; i++)
    bay(e, (t, k) => [4.67, up(k), 5.86 + (i + t) * 1.08], 0.44);

  steps(e);

  table(e, [2.35, DECK, 7.25], 0.4);
  table(e, [3.95, DECK, 7.25], 0.4);
  stool(e, [2.95, DECK, 7.45], 0x5c5c5c);
  stool(e, [3.35, DECK, 7.4], 0x8c8c8c);
  stool(e, [1.78, DECK, 7.0], 0x5c5c5c);

  // The blackboard on the footpath.
  const [u, v] = [1.0, 9.05];
  b.use(0x3a3a3a);
  e.block([u - 0.36, u + 0.36], [0.55, 0.78], v + 0.16, v - 0.16);
  e.block([u - 0.27, u + 0.27], [0.8, 1.76], v + 0.03, v - 0.03);
  b.use(0xa8a8a8);
  e.letters("HAVANA", [u, 1.58, v + 0.034], 0.09, { depth: 0, flat: true });
  e.letters("FIDEL'S CAFE", [u, 1.42, v + 0.034], 0.06, {
    depth: 0,
    flat: true,
  });
  e.letters("OPEN NOW", [u, 1.31, v + 0.034], 0.05, { depth: 0, flat: true });

  for (const [y, wide] of [
    [1.2, 0.3],
    [1.13, 0.2],
    [1.06, 0.26],
    [0.99, 0.18],
  ])
    e.block([u - wide / 2, u + wide / 2], [y, y + 0.02], v + 0.034, v + 0.03);
}

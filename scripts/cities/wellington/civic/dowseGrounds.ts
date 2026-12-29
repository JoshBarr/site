import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { block, DARK, DECK, facing, stand } from "./dowsePlan";
import type { Span } from "./elevation";

// In front of the Dowse (dowse.ts): the timber deck and its steps, the black
// plinths between them, the café's tables, the concrete block wall at the
// south end and the steel bollards along the path. The deck, the steps and the
// wall are off the architects' plan, and the tables stand roughly where they
// do in the aerial photo of 2025.

const EDGE = -5.53;
const TREAD = 0.34;
const STEPS = 5;
const DOWN = -0.4;

const BOARDS = 0x7e7e7e;
const GAPS = 0x5c5c5c;
const RAIL = 0xa8a8a8;
const BLOCKS = 0x969696;
const WOOD = 0x5a5a5a;

/** Steps up to the deck, with a rail at each of `rails`. */
function steps(b: ModelBuilder, u: Span, rails: number[]) {
  for (let i = 0; i < STEPS - 1; i++) {
    b.use(i % 2 ? 0x828282 : 0x888888);
    block(
      b,
      u,
      [DOWN, (DECK * (i + 1)) / STEPS],
      [EDGE + TREAD * i, EDGE + TREAD * (i + 1)]
    );
  }

  b.use(RAIL);

  for (const at of rails) {
    const [foot, top] = [EDGE + 0.1, EDGE + TREAD * STEPS + 0.2];

    b.cylinder(stand(at, 0, foot), stand(at, 1.05, foot), 0.03);
    b.cylinder(stand(at, DECK, top), stand(at, DECK + 0.95, top), 0.03);
    b.cylinder(stand(at, 1.05, foot), stand(at, DECK + 0.95, top), 0.03);
    b.cylinder(
      stand(at, DECK + 0.95, top),
      stand(at, DECK + 0.95, top + 0.35),
      0.03
    );
  }
}

/** Boards run along the deck, with upright ones down its front. */
function deck(b: ModelBuilder) {
  const landing = EDGE + TREAD * (STEPS - 1);

  const parts: [Span, Span][] = [
    [
      [29.3, 36.9],
      [landing, 1],
    ],
    [
      [42.2, 49.6],
      [landing, 0.9],
    ],
    [
      [49.6, 69.8],
      [EDGE, -0.3],
    ],
    [
      [69.8, 74.2],
      [landing, -0.3],
    ],
    [
      [71.2, 74.2],
      [-0.3, 5.5],
    ],
  ];

  for (const [u, d] of parts) {
    b.use(BOARDS);
    block(b, u, [DOWN, DECK], d);
    b.use(GAPS);

    for (let at = d[0] + 0.29; at < d[1] - 0.1; at += 0.29)
      b.quad(
        stand(u[0], 0, at),
        stand(u[0], DECK + 0.006, at),
        stand(u[1], DECK + 0.006, at),
        stand(u[1], DECK + 0.006, at + 0.022),
        stand(u[0], DECK + 0.006, at + 0.022)
      );
  }

  const front = facing(b, "west", [49.6, 69.8], EDGE);
  front.row([0.1, front.length], [0, DECK - 0.06], 0.006, 0.3, 0.025);

  // Black boxes with pale tops, either side of the way in.
  for (const u of [
    [20.6, 29.3],
    [36.9, 42.2],
  ] satisfies Span[]) {
    const back = u[0] < 30 ? 0.2 : -2.5;

    b.use(DARK);
    block(b, u, [DOWN, DECK - 0.04], [EDGE, back]);
    b.use(0xa2a2a2);
    block(
      b,
      [u[0] + 0.05, u[1] - 0.05],
      [DECK - 0.05, DECK],
      [EDGE + 0.05, back]
    );
  }

  steps(b, [29.3, 36.9], [31.9, 34.4]);
  steps(b, [42.2, 49.6], [45]);
  steps(b, [69.8, 74.2], [71.3]);

  // Rails along the ramp.
  b.use(RAIL);

  for (const d of [-0.5, -2.6]) {
    b.cylinder(stand(20.8, DECK + 0.95, d), stand(28.6, DECK + 0.95, d), 0.03);

    for (let u = 20.8; u < 29; u += 1.95)
      b.cylinder(stand(u, DECK - 0.1, d), stand(u, DECK + 0.95, d), 0.025);
  }
}

/** The wall at the south end, laid in courses. */
function screenWall(b: ModelBuilder) {
  const [u, d]: [Span, Span] = [
    [74.2, 74.4],
    [-4.5, 5.6],
  ];

  b.use(BLOCKS);
  block(b, u, [DOWN, 2.78], d);
  b.use(0x7c7c7c);

  for (const wall of [facing(b, "south", d, u[1]), facing(b, "north", d, u[0])])
    for (let i = 0; i < 14; i++) {
      const y = 0.18 + i * 0.2;

      if (y > 2.7) break;
      wall.face(
        [
          [0, y, 0.004],
          [wall.length, y, 0.004],
          [wall.length, y + 0.015, 0.004],
          [0, y + 0.015, 0.004],
        ],
        [0, 0, 1]
      );

      for (let s = i % 2 ? 0.2 : 0.4; s < wall.length; s += 0.8)
        wall.face(
          [
            [s, y - 0.18, 0.004],
            [s + 0.015, y - 0.18, 0.004],
            [s + 0.015, y, 0.004],
            [s, y, 0.004],
          ],
          [0, 0, 1]
        );
    }
}

/** A slatted chair, with its back `way` from its seat. */
function chair(b: ModelBuilder, u: number, d: number, way: Span) {
  const seat = DECK + 0.45;

  const span = (at: number, k: number, half: number): Span =>
    k ? [at + k * half - 0.03, at + k * half + 0.03] : [at - half, at + half];

  block(b, [u - 0.22, u + 0.22], [seat - 0.04, seat], [d - 0.22, d + 0.22]);
  block(b, span(u, way[0], 0.22), [seat, seat + 0.45], span(d, way[1], 0.22));

  for (const s of [-1, 1])
    block(
      b,
      [u + s * 0.19 - 0.02, u + s * 0.19 + 0.02],
      [DECK, seat],
      [d - 0.18, d + 0.18]
    );
}

function tables(b: ModelBuilder) {
  for (const [u, d] of [
    [50.9, -2.3],
    [53.6, -2.9],
    [56, -2.2],
    [60.4, -2.6],
    [65.2, -2.7],
    [70.2, -2.1],
    [72.7, 0.6],
    [72.7, 3.4],
  ]) {
    b.use(WOOD);
    block(
      b,
      [u - 0.38, u + 0.38],
      [DECK + 0.7, DECK + 0.74],
      [d - 0.38, d + 0.38]
    );
    block(b, [u - 0.03, u + 0.03], [DECK, DECK + 0.7], [d - 0.3, d + 0.3]);
    chair(b, u - 0.72, d, [-1, 0]);
    chair(b, u + 0.72, d + 0.05, [1, 0]);
  }
}

export function grounds(b: ModelBuilder) {
  deck(b);
  screenWall(b);
  tables(b);

  b.use(0x969696);

  for (const u of [24.5, 30, 47, 52.4, 57.8, 63.2, 68.6, 74])
    b.cylinder(stand(u, DOWN, -8.7), stand(u, 0.98, -8.7), 0.1);
}

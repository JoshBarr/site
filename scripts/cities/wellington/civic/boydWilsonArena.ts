import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Civic } from "./types";

// The Boyd-Wilson Arena, the old rugby club gymnasium at the corner of
// Boyd-Wilson Field that has artificial turf inside now: a long white-roofed
// hall with roof lights along its ridge, a lean-to with the way in at the
// road's end, the club's grey weatherboard rooms down the bank beside it, and a
// dark braced tower at the field's end.
//
// No photo of its outside came up, so it's all off the council's textured model
// (2022) and its aerial (2025).
//
// Guessed: the hall's west side and most of its south end, which are behind
// trees, and what the tower is for.

const WHITE = 0xb8b8b8;
const SHEET = 0x7a7a7a;
const RIB = 0x6c6c6c;
const BLOCKWORK = 0x646464;
const BOARDS = 0x868686;
const LAP = 0x787878;
const DARK = 0x464646;
const TRIM = 0xb8b8b8;

const { at, block, deck, side } = axes(48.5);

const FOOT = -7;

const HALL = {
  u: [-14.75, 17.9],
  v: [-15.05, 4.1],
  eaves: 4.3,
  ridge: 6.95,
  middle: -5.45,
} satisfies {
  u: Span;
  v: Span;
  eaves: number;
  ridge: number;
  middle: number;
};

/** Lines along a boarded wall, or up a ribbed one. */
function laps(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  wall.b.use(LAP);

  for (let y = low + 0.3; y < high - 0.05; y += 0.3)
    patch(wall, [l, r], [y, y + 0.05], 0.012);
}

function ribs(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  wall.b.use(RIB);

  for (let u = l + 0.4; u < r - 0.1; u += 0.8)
    patch(wall, [u, u + 0.09], [low, high], 0.012);
}

/** A white-framed window. */
function window(
  wall: Elevation,
  { u, y }: Opening,
  seed: number,
  { frames = 1, lit = 0.4 } = {}
) {
  wall.b.use(TRIM);
  patch(wall, [u[0] - 0.11, u[1] + 0.11], [y[0] - 0.11, y[1] + 0.11], 0.03);
  panes(wall, { u, y }, 0.05, {
    frames,
    frame: TRIM,
    wide: 0.09,
    lit,
    glow: 0x90,
    seed,
  });
}

function hall(b: ModelBuilder) {
  const { u, v, eaves, ridge, middle } = HALL;
  const north = side(b, [u[1], v[1]], [u[1], v[0]]);
  const south = side(b, [u[0], v[0]], [u[0], v[1]]);
  const west = side(b, [u[1], v[0]], [u[0], v[0]]);
  const east = side(b, [u[0], v[1]], [u[1], v[1]]);

  for (const wall of [west, east]) {
    const whole: Span = [0, wall.length];
    b.use(SHEET);
    patch(wall, whole, [FOOT, eaves], 0);
    ribs(wall, whole, [0.9, eaves]);
    b.use(BLOCKWORK);
    bar(wall, whole, [FOOT, 0.9], 0.08, 0);
  }

  for (const [wall, top] of [
    [north, v[1] - middle],
    [south, middle - v[0]],
  ] as const) {
    const { length } = wall;
    b.use(SHEET);
    patch(wall, [0, length], [FOOT, eaves], 0);

    wall.face(
      [
        [0, eaves, 0],
        [length, eaves, 0],
        [top, ridge, 0],
      ],
      [0, 0, 1]
    );
    b.use(RIB);

    for (let k = 0.4; k < length; k += 0.8) {
      const run = k < top ? k / top : (length - k) / (length - top);
      patch(
        wall,
        [k, k + 0.09],
        [0.3, eaves - 0.12 + (ridge - eaves) * run],
        0.012
      );
    }
  }

  // The yard side has a roller door and a white one by it.
  b.use(0xa4a4a4);
  patch(east, [24, 26.5], [0.3, 3.45], 0.05);
  b.use(0x929292);

  for (let y = 0.7; y < 3.4; y += 0.4)
    patch(east, [24, 26.5], [y, y + 0.05], 0.06);

  b.use(TRIM);
  patch(east, [26.75, 27.6], [0.3, 2.5], 0.05);
  b.use(0x808080, 0xffffff);
  east.block([27, 27.3], [2.8, 2.95], 0.2);
  window(north, { u: [0.95, 1.65], y: [1.9, 2.5] }, 3, { frames: 0 });

  // One big sheet each way, and dimmer strips that let the light in.
  const over = 0.3;

  const slopes = [
    [v[0] - over, eaves - 0.02],
    [v[1] + over, eaves - 0.02],
  ];

  for (const [edge, low] of slopes) {
    b.use(WHITE);
    b.loft(
      [u[0] - over, u[1] + over].map((k) => [
        at(k, middle, ridge + 0.12),
        at(k, edge, low + 0.12),
        at(k, edge, low - 0.05),
        at(k, middle, ridge - 0.05),
      ])
    );

    const height = (p: number) =>
      ridge + 0.15 + ((low - ridge) * (p - middle)) / (edge - middle);

    const near = middle + Math.sign(edge - middle) * 0.2;
    const far = middle + Math.sign(edge - middle) * 2.55;
    b.use(0x868686, 0x2c2c2c);

    for (const k of [15.15, 10.75, 6.35, 1.55, -2.85, -7.65, -12.05])
      sheet(b, [
        at(k - 0.2, near, height(near)),
        at(k + 0.2, near, height(near)),
        at(k + 0.2, far, height(far)),
        at(k - 0.2, far, height(far)),
      ]);

    // Where one sheet laps the next.
    b.use(0xb0b0b0);

    for (let k = u[0] + 1.6; k < u[1]; k += 3.2)
      sheet(b, [
        at(k, middle, height(middle)),
        at(k + 0.07, middle, height(middle)),
        at(k + 0.07, edge, height(edge)),
        at(k, edge, height(edge)),
      ]);
  }

  b.use(TRIM);
  rod(
    b,
    at(u[0] - over, middle, ridge + 0.14),
    at(u[1] + over, middle, ridge + 0.14),
    0.09
  );
}

/** The road's end: a low blockwork lean-to, and a flat-topped store by it. */
function leanTo(b: ModelBuilder) {
  const [near, far] = [HALL.u[1], 22.2];
  const v: Span = [-15.05, 0.6];
  const front = side(b, [far, v[1]], [far, v[0]]);

  const returns = [
    side(b, [near, v[1]], [far, v[1]]),
    side(b, [far, v[0]], [near, v[0]]),
  ];

  for (const wall of [front, ...returns]) {
    b.use(BLOCKWORK);
    patch(wall, [0, wall.length], [FOOT, 3.6], 0);
    b.use(0x585858);

    for (let y = 0.6; y < 3.4; y += 0.6)
      patch(wall, [0, wall.length], [y, y + 0.04], 0.012);
  }

  b.use(TRIM);
  patch(front, [5.1, 7.05], [0.35, 3], 0.05);
  b.use(0x9a9a9a);
  patch(front, around(6.08, 0.03), [0.35, 3], 0.06);
  window(front, { u: [8.1, 9.95], y: [1.85, 2.9] }, 11, { frames: 2, lit: 1 });

  // Floodlights over the parking.
  for (const u of [0.9, 2.1, 12.5, 14.9]) {
    b.use(0x808080, 0xffffff);
    front.block([u, u + 0.3], [3, 3.2], 0.25);
  }

  b.use(WHITE);
  b.loft(
    [v[0] - 0.2, v[1] + 0.2].map((k) => [
      at(near, k, 4.05),
      at(far + 0.3, k, 3.72),
      at(far + 0.3, k, 3.52),
      at(near, k, 3.8),
    ])
  );
  b.use(TRIM);
  bar(front, [-0.2, front.length + 0.2], [3.45, 3.72], 0.36, 0.2);

  b.use(0x9a9a9a);
  block(b, [15.65, 22.1], [-18.6, v[0]], [FOOT, 4.4]);
  b.use(0x7e7e7e);
  deck(b, [15.95, 21.8], [-18.3, v[0] - 0.3], 4.42);
}

/** The braced tower at the field's end, open at the top. */
function tower(b: ModelBuilder) {
  const [south, north] = [-17.4, HALL.u[0]];
  const [west, east] = [-10.1, -5.15];
  const top = 8.05;
  b.use(DARK);
  block(b, [south, north + 0.6], [west, east], [FOOT, 7.3]);
  b.use(0x5a5a5a);

  // A rim round its open top.
  for (const [u, v] of [
    [
      [south, south + 0.2],
      [west, east],
    ],
    [
      [north + 0.1, north + 0.3],
      [west, east],
    ],
    [
      [south, north + 0.3],
      [west, west + 0.2],
    ],
    [
      [south, north + 0.3],
      [east - 0.2, east],
    ],
  ] satisfies [Span, Span][])
    block(b, u, v, [7.2, top]);

  // A pale panel in the shape of a V, with its frame.
  const face = side(b, [south, west], [south, east]);
  const middle = face.length / 2;
  b.use(0x9c9c9c);

  face.face(
    [
      [0.45, 6.95, 0.05],
      [middle, 4.35, 0.05],
      [face.length - 0.45, 6.95, 0.05],
    ],
    [0, 0, 1]
  );
  b.use(DARK);
  patch(face, around(middle, 0.08), [4.3, 7], 0.07);
  b.use(0x5a5a5a);

  for (const u of [0.1, face.length - 0.1])
    face.block(around(u, 0.1), [FOOT, 7.2], 0.08, 0, "upright");

  bar(face, [0, face.length], [4.05, 4.25], 0.08, 0);
}

/** The club's rooms, a storey higher over the field than over the path. */
function rooms(b: ModelBuilder) {
  const u: Span = [-16.65, -6.9];
  const v: Span = [3.5, 16.4];
  const middle = -11.75;
  const [eaves, ridge] = [3.05, 4.25];
  const south = side(b, [u[0], v[0]], [u[0], v[1]]);
  const east = side(b, [u[0], v[1]], [u[1], v[1]]);
  const north = side(b, [u[1], v[1]], [u[1], 13.3]);
  const west = side(b, [HALL.u[0], v[0]], [u[0], v[0]]);

  for (const wall of [south, east, north, west]) {
    const whole: Span = [0, wall.length];
    b.use(BOARDS);
    patch(wall, whole, [FOOT, eaves], 0);
    laps(wall, whole, [-1.8, eaves]);
    b.use(0x707070);
    bar(wall, whole, [FOOT, -1.8], 0.06, 0);
  }

  b.use(BOARDS);

  east.face(
    [
      [0, eaves, 0],
      [east.length, eaves, 0],
      [middle - u[0], ridge, 0],
    ],
    [0, 0, 1]
  );

  for (const [i, l] of [5.45, 7.95, 10.3].entries()) {
    window(south, { u: [l, l + 1.15], y: [1.85, 2.55] }, 20 + i);
    window(south, { u: [l, l + 1.15], y: [-0.3, 0.35] }, 24 + i);
  }

  window(east, { u: [6.45, 7.8], y: [1.95, 2.75] }, 30);
  window(east, { u: [3.55, 5.05], y: [-0.55, 0.25] }, 31);
  window(east, { u: [6.7, 7.55], y: [-0.5, 0.2] }, 32, { frames: 0 });
  window(east, { u: [8.15, 9], y: [-0.5, 0.2] }, 33, { frames: 0 });

  for (const l of [2.5, 5.55]) {
    b.use(DARK);
    patch(east, [l, l + 0.9], [FOOT, 0.25], 0.04);
  }

  b.use(0x808080, 0xffffff);
  east.block([0.75, 1], [2.2, 2.45], 0.25);
  east.block([2.2, 2.45], [2.25, 2.5], 0.25);

  // Its roof, patched and weathered.
  for (const [edge, low] of [
    [u[0] - 0.35, eaves - 0.08],
    [u[1] + 0.35, eaves - 0.08],
  ]) {
    b.use(0x8c8c8c);
    b.loft(
      [v[0] - 0.2, v[1] + 0.3].map((k) => [
        at(middle, k, ridge + 0.1),
        at(edge, k, low + 0.1),
        at(edge, k, low - 0.08),
        at(middle, k, ridge - 0.08),
      ])
    );
    b.use(0xa8a8a8);

    for (const k of edge < middle ? [5.2, 8.4] : [6.4]) {
      const [p, q] = [ridge + 0.12, low + 0.12];

      sheet(b, [
        at(middle, k, p),
        at(middle, k + 0.7, p),
        at(edge, k + 0.7, q),
        at(edge, k, q),
      ]);
    }
  }

  b.use(TRIM);

  for (const edge of [u[0] - 0.4, u[1] + 0.4])
    rod(b, at(edge, v[0], eaves), at(edge, v[1] + 0.3, eaves), 0.07);
}

/** The lower rooms between them and the yard, cut off at an angle. */
function wing(b: ModelBuilder) {
  const corners: Span[] = [
    [-6.9, 13.3],
    [-2.6, 13.3],
    [4.4, 8.5],
    [4.4, 4.1],
  ];

  const height = (u: number) => 4.02 - ((u + 11.6) * 0.8) / 16;

  corners.slice(1).forEach((to, i) => {
    const from = corners[i];
    const wall = side(b, from, to);
    const { length } = wall;
    b.use(BOARDS);

    wall.face(
      [
        [0, FOOT, 0],
        [length, FOOT, 0],
        [length, height(to[0]), 0],
        [0, height(from[0]), 0],
      ],
      [0, 0, 1]
    );
    laps(wall, [0, length], [-0.2, height(to[0]) - 0.1]);
    b.use(0x6a6a6a);
    bar(wall, [0, length], [FOOT, -0.2], 0.05, 0);

    if (i === 0) window(wall, { u: [0.8, 2.1], y: [1.4, 2.6] }, 40);

    if (i !== 1) return;

    window(wall, { u: [1.2, 3.5], y: [1.5, 2.55] }, 41, { frames: 2 });
    window(wall, { u: [5.75, 7.1], y: [1.6, 2.5] }, 42);
    b.use(0x747474);
    wall.block(around(4.6, 0.07), [-0.2, 3.2], 0.1, 0, "upright");
  });

  const outline: Span[] = [
    [-11.6, 4.1],
    [-11.6, 13.4],
    [-2.5, 13.6],
    [4.65, 8.7],
    [4.65, 4.1],
  ];

  b.use(0xa6a6a6);
  sheet(
    b,
    outline.map(([u, v]) => at(u, v, height(u) + 0.12))
  );
  b.use(TRIM);

  for (let i = 2; i < outline.length; i++) {
    const [p, q] = [outline[i - 1], outline[i]];
    rod(b, at(...p, height(p[0]) + 0.02), at(...q, height(q[0]) + 0.02), 0.1);
  }

  b.use(0x969696);

  for (let v = 4.9; v < 13; v += 0.9) {
    const end = v < 8.7 ? 4.65 : 4.65 - ((v - 8.7) * 7.15) / 4.9;

    sheet(b, [
      at(-11.6, v, height(-11.6) + 0.14),
      at(-11.6, v + 0.09, height(-11.6) + 0.14),
      at(end, v + 0.09, height(end) + 0.14),
      at(end, v, height(end) + 0.14),
    ]);
  }

  // A store in braced timber, in the corner by the yard.
  const [near, far, out] = [4.4, 8.5, 5.7];
  b.use(DARK);
  block(b, [near, far - 0.1], [4.1, out - 0.1], [FOOT, 2.6]);
  b.use(0x8c8c8c);
  b.loft(
    [4.1, out + 0.15].map((v) => [
      at(near, v, 3.05),
      at(far + 0.15, v, 2.72),
      at(far + 0.15, v, 2.6),
      at(near, v, 2.92),
    ])
  );
  b.use(0xa4a4a4);

  for (const u of [near + 0.1, (near + far) / 2, far])
    rod(b, at(u, out, FOOT), at(u, out, 2.7), 0.07);

  for (const [p, q] of [
    [near + 0.1, (near + far) / 2],
    [(near + far) / 2, far],
  ]) {
    rod(b, at(p, out, 0.1), at(q, out, 2.6), 0.05);
    rod(b, at(p, out, 2.6), at(q, out, 0.1), 0.05);
  }
}

function build() {
  const b = new ModelBuilder();
  hall(b);
  leanTo(b);
  tower(b);
  rooms(b);
  wing(b);

  return { solid: b.build() };
}

export const boydWilsonArena: Civic = {
  id: "boyd-wilson-arena",
  name: "Boyd-Wilson Arena",
  osm: 179080381,
  site: [1748116.1, 5427350.1, 72.2],
  instead: "building",
  create: build,
};

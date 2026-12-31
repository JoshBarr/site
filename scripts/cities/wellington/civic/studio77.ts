import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Studio 77, the university's theatre at 77 Fairlie Terrace: a big shed in
// charcoal corrugated iron, its top floor out over the ones below, with a
// raised light along the ridge, a stair tower down its south side, and a red
// box on two raking legs that hangs over the end of the lane behind it. The way
// in, off the yard, is under a red canopy.
//
// The red box, the south side and the yard are off three photos by L Maule on
// Wikimedia Commons (July and September 2022): the camera for the first was
// worked out, to put the legs and windows where they stand. Everything else was
// measured off the council's textured model (2022) and its aerial (2025).
//
// Guessed: most of the north side, which is behind trees, and the wall under
// the red box.

const IRON = 0x4c4c4c;
const RIB = 0x414141;
const TRIM = 0x565656;
const RED = 0x5c5c5c;
const RED_RIB = 0x515151;
const CONCRETE = 0x868686;
const ROOF = 0x565656;
const WHITE = 0xb4b4b4;

const { at, block, deck, side } = axes(14);

/** The top floor, its floor's height, and the eaves and ridge. */
const SOUTH = -10.45;
const NORTH = 8.85;
const WEST = -15.35;
const EAST = 9.65;
const SPLIT = 7.15;
const EAVES = 11.5;
const RIDGE = { u: -0.7, y: 13.4 };

/** How far the floors below are set in, and where the ground is. */
const IN = 0.5;
const BASE = 3.15;
const FOOT = -5;

/** Lines along a corrugated wall, or up it. */
function lap(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  wall.b.use(RIB);

  for (let y = low + 0.16; y < high - 0.05; y += 0.3)
    patch(wall, [l, r], [y, y + 0.13], 0.012);
}

/** A white window in the iron, of narrow panes side by side. */
function window(
  wall: Elevation,
  { u, y }: Opening,
  seed: number,
  frames = Math.max(1, Math.round((u[1] - u[0]) / 0.75) - 1)
) {
  wall.b.use(WHITE);
  patch(wall, [u[0] - 0.07, u[1] + 0.07], [y[0] - 0.09, y[1] + 0.07], 0.03);
  panes(wall, { u, y }, 0.05, {
    rooms: Math.max(1, Math.round((u[1] - u[0]) / 3)),
    frames,
    frame: WHITE,
    wide: 0.07,
    lit: 0.45,
    glow: 0x90,
    seed,
  });
}

/** The shed: a top floor that oversails, the floors under it, and its base. */
function shed(b: ModelBuilder) {
  const upper: Place[] = [
    [SOUTH, WEST],
    [SOUTH, EAST],
    [NORTH, EAST],
    [NORTH, WEST],
  ];

  const lower: Place[] = [
    [SOUTH + IN, WEST + IN],
    [SOUTH + IN, EAST - IN],
    [NORTH - 0.1, EAST - IN],
    [NORTH - 0.1, WEST + IN],
  ];

  const [south, east, north, west] = upper.map((p, i) => {
    const wall = side(b, p, upper[(i + 1) % 4]);
    const whole: Span = [0, wall.length];
    b.use(IRON);
    patch(wall, whole, [SPLIT, EAVES], 0);
    lap(wall, whole, [SPLIT, EAVES]);

    // The two ends go up to the ridge.
    if (i % 2) {
      const middle = i === 1 ? RIDGE.u - SOUTH : NORTH - RIDGE.u;
      b.use(IRON);

      wall.face(
        [
          [0, EAVES, 0],
          [wall.length, EAVES, 0],
          [middle, RIDGE.y, 0],
        ],
        [0, 0, 1]
      );
      b.use(RIB);

      for (let y = EAVES + 0.16; y < RIDGE.y - 0.3; y += 0.3) {
        const run = (y + 0.13 - EAVES) / (RIDGE.y - EAVES);

        patch(
          wall,
          [middle * run, wall.length - (wall.length - middle) * run],
          [y, y + 0.13],
          0.012
        );
      }
    }

    b.use(TRIM);
    bar(wall, [-0.04, wall.length + 0.04], [SPLIT - 0.1, SPLIT + 0.06], 0.05);

    return wall;
  });

  b.use(0x424242);
  deck(b, [SOUTH, NORTH], [WEST, EAST], SPLIT - 0.1, false);

  const [below, yard, back, lane] = lower.map((p, i) => {
    const wall = side(b, p, lower[(i + 1) % 4]);
    const whole: Span = [0, wall.length];
    b.use(IRON);
    patch(wall, whole, [BASE, SPLIT - 0.1], 0);
    lap(wall, whole, [BASE, SPLIT - 0.1]);
    b.use(i === 1 ? 0x6a6a6a : CONCRETE);
    patch(wall, whole, [FOOT, BASE], 0.04);

    return wall;
  });

  // Along each wall from the hill's own metres.
  const s = ([p, q]: Span): Span => [p - WEST, q - WEST];
  const e = ([p, q]: Span): Span => [p - SOUTH, q - SOUTH];
  const n = ([p, q]: Span): Span => [EAST - q, EAST - p];
  const w = ([p, q]: Span): Span => [NORTH - q, NORTH - p];
  const inset = (span: Span): Span => [span[0] - IN, span[1] - IN];
  const low = ([p, q]: Span): Span => [NORTH - 0.1 - q, NORTH - 0.1 - p];

  // Three rows of windows to the south, either side of the stairs.
  for (const [i, v] of [
    [-14, -8.6],
    [-2.7, 0.3],
    [2.8, 8.6],
  ].entries())
    window(south, { u: s([v[0], v[1]]), y: [9.95, 11.1] }, 10 + i);

  for (const [i, v] of [
    [-13.9, -9.3],
    [-1.4, 0.7],
    [1.8, 8.2],
  ].entries())
    window(below, { u: inset(s([v[0], v[1]])), y: [6.1, 7] }, 20 + i);

  for (const [i, v] of [
    [-1.4, 0.7],
    [1.8, 8.2],
  ].entries())
    window(below, { u: inset(s([v[0], v[1]])), y: [3.3, 4.25] }, 30 + i);

  for (const [i, v] of [
    [-2.2, -1.4],
    [0, 0.75],
  ].entries()) {
    b.use(0x3c3c3c, i ? 0x0a0a0a : 0x707070);
    patch(below, inset(s([v[0], v[1]])), [1.35, 2.05], 0.06);
  }

  // The yard's end, the lane's, and what shows of the north side.
  for (const [i, [u, y]] of (
    [
      [
        [-2.2, -1.3],
        [8.95, 10.2],
      ],
      [
        [1, 2.5],
        [8.95, 10.2],
      ],
      [
        [3.1, 4],
        [8.95, 10.2],
      ],
      [
        [5.6, 7.2],
        [8.95, 10.2],
      ],
    ] satisfies [Span, Span][]
  ).entries())
    window(east, { u: e(u), y }, 40 + i, i % 2);

  window(yard, { u: inset(e([2.7, 4.4])), y: [5.95, 6.7] }, 50, 1);

  for (const [i, u] of [
    [6.5, 7.4],
    [0.9, 2.3],
    [-2.5, -1.5],
  ].entries())
    window(west, { u: w([u[0], u[1]]), y: [9.95, 11.1] }, 60 + i, 1);

  for (const [i, u] of [
    [3.25, 4.2],
    [0.4, 1.5],
    [-8.4, -6.3],
  ].entries())
    window(lane, { u: low([u[0], u[1]]), y: [6.2, 6.9] }, 70 + i, 1);

  for (const [i, u] of [
    [5.3, 6.2],
    [2.9, 4.2],
  ].entries())
    window(lane, { u: low([u[0], u[1]]), y: [3.5, 4.5] }, 80 + i, 1);

  for (const [i, v] of [
    [6.8, 8.5],
    [4.4, 6.1],
    [1.3, 3.75],
    [-5.2, -1.8],
  ].entries())
    window(north, { u: n([v[0], v[1]]), y: [9.95, 11.1] }, 90 + i);

  b.use(TRIM);

  for (const [wall, u] of [
    [east, e([2.6, 2.6])[0]],
    [east, e([-3.7, -3.7])[0]],
    [west, w([0.1, 0.1])[0]],
    [south, s([9.1, 9.1])[0]],
    [south, s([-14.9, -14.9])[0]],
  ] as const)
    wall.block(around(u, 0.07), [SPLIT, EAVES], 0.12, 0, "upright");

  // White patches where vents come out.
  b.use(WHITE);
  patch(west, w([3.2, 4]), [11.6, 12.2], 0.05);
  patch(east, e([3.4, 4.1]), [10.85, 11.45], 0.05);
  patch(back, [2, 2.8], [5.4, 6], 0.05);

  garage(b, yard, (span) => inset(e(span)));
}

/** The garage door in the yard, under a hood. */
function garage(b: ModelBuilder, yard: Elevation, e: (span: Span) => Span) {
  const hood = e([-5.8, -0.1]);
  b.use(0x8e8e8e);
  bar(yard, hood, [6.15, 6.45], 1.7, 0);

  for (const u of hood) {
    b.use(0x707070);
    yard.block(around(u, 0.06), [4.95, 6.4], 1.7, 0);
  }

  const door = e([-5.6, -1.15]);
  b.use(0x404040);
  patch(yard, [hood[0], hood[1]], [1, 6.2], 0.06);
  b.use(0x5a5a5a);
  patch(yard, door, [1, 5], 0.09);
  b.use(0x484848);

  for (let y = 1.6; y < 5; y += 0.55) patch(yard, door, [y, y + 0.05], 0.1);

  b.use(0x7e7e7e);
  patch(yard, e([-0.95, -0.2]), [1, 3.4], 0.09);
  b.use(0x808080, 0xffffff);
  yard.block(e([-0.65, -0.45]), [3.9, 4.05], 0.25, 0.06);
}

function roof(b: ModelBuilder) {
  const over = 0.25;
  const [west, east] = [WEST - over, EAST + over];
  const slope = (RIDGE.y - EAVES) / (NORTH - RIDGE.u);
  const lift = 0.12;

  const height = (u: number) =>
    u > RIDGE.u
      ? RIDGE.y - (u - RIDGE.u) * slope + lift
      : RIDGE.y -
        ((RIDGE.u - u) * (RIDGE.y - EAVES)) / (RIDGE.u - SOUTH) +
        lift;

  b.use(ROOF);

  for (const [u0, u1] of [
    [RIDGE.u, NORTH + over],
    [SOUTH - over, RIDGE.u],
  ])
    b.loft(
      [west, east].map((v) => [
        at(u0, v, height(u0)),
        at(u1, v, height(u1)),
        at(u1, v, height(u1) - 0.22),
        at(u0, v, height(u0) - 0.22),
      ])
    );

  b.use(0x4c4c4c);

  for (let v = west + 0.8; v < east; v += 1.25)
    for (const [u0, u1] of [
      [RIDGE.u, NORTH + over],
      [SOUTH - over, RIDGE.u],
    ])
      sheet(b, [
        at(u0, v, height(u0) + 0.012),
        at(u1, v, height(u1) + 0.012),
        at(u1, v + 0.1, height(u1) + 0.012),
        at(u0, v + 0.1, height(u0) + 0.012),
      ]);

  // The north slope carries on up over the ridge, to a dark glazed face.
  const [from, to] = [-7.15, 1.95];
  const face = -4.15;
  const top = height(RIDGE.u) + (RIDGE.u - face) * 0.33;
  b.use(ROOF);
  b.loft(
    [from, to].map((v) => [
      at(RIDGE.u + 0.1, v, height(RIDGE.u) + 0.03),
      at(face - 0.25, v, top + 0.1),
      at(face - 0.25, v, top - 0.12),
      at(face, v, height(face) - 0.1),
      at(RIDGE.u, v, height(RIDGE.u) - 0.1),
    ])
  );
  const light = side(b, [face, from], [face, to]);

  panes(
    light,
    { u: [0.25, light.length - 0.25], y: [height(face) + 0.35, top - 0.2] },
    0.03,
    { rooms: 3, frames: 8, frame: 0x565656, lit: 0.6, glow: 0x60, seed: 5 }
  );

  // Skylights and vents, as they are in the aerial.
  for (const [v, u, half] of [
    [-9.35, 1.15, 0.6],
    [-7.5, 1.15, 0.6],
    [3.25, 1.2, 0.6],
    [-4.5, 2.65, 0.45],
    [-2.75, 6.25, 0.32],
    [-7.05, 3.7, 0.2],
    [-13.5, 6.7, 0.14],
    [7.4, 6.75, 0.14],
  ]) {
    b.use(0xc0c0c0, half > 0.3 ? 0x1c1c1c : 0);
    sheet(
      b,
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([p, q]) =>
        at(u + p * half, v + q * half, height(u + p * half) + 0.06)
      )
    );
  }

  b.use(0xb0b0b0);
  block(b, [2.2, 3.7], [-0.3, 0.75], [height(3.7) - 0.2, height(2.2) + 0.45]);
  block(b, [2.3, 3.8], [0.95, 2], [height(3.8) - 0.2, height(2.3) + 0.35]);
  b.sides = 8;
  b.use(0x8e8e8e);

  for (const v of [-13.9, -13.2])
    b.cylinder(at(-1.6, v, 12.6), at(-1.6, v, 15.1), 0.13);
}

/** The stair tower on the south, in upright ribs, with a slot at each landing. */
function tower(b: ModelBuilder) {
  const [out, back] = [-12.05, SOUTH + IN];
  const v: Span = [-8.2, -2.95];

  const walls = [
    side(b, [back, v[0]], [out, v[0]]),
    side(b, [out, v[0]], [out, v[1]]),
    side(b, [out, v[1]], [back, v[1]]),
  ];

  for (const wall of walls) {
    b.use(IRON);
    patch(wall, [0, wall.length], [FOOT, 11], 0);
    b.use(RIB);

    for (let u = 0.12; u < wall.length - 0.1; u += 0.3)
      patch(wall, [u, u + 0.13], [FOOT, 10.9], 0.012);
  }

  b.use(ROOF);
  b.loft(
    [v[0] - 0.12, v[1] + 0.12].map((k) => [
      at(out - 0.15, k, 10.85),
      at(SOUTH + 0.1, k, 11.15),
      at(SOUTH + 0.1, k, 11.3),
      at(out - 0.15, k, 11.02),
    ])
  );

  const [lane, front, stairs] = walls;

  for (const [i, y] of [6.5, 3.75, 1].entries())
    window(lane, { u: [0.35, 1.95], y: [y, y + 0.62] }, 100 + i, 1);

  for (const [i, y] of [5.3, 2.3].entries())
    window(stairs, { u: [0.12, 1.98], y: [y, y + 0.72] }, 110 + i, 1);

  b.use(0x3e3e3e);
  patch(stairs, [0.75, 1.65], [FOOT, 1.6], 0.03);
  patch(front, [1.4, 1.75], [9.2, 9.75], 0.04);
  b.use(0x808080, 0xffffff);
  stairs.block([0.95, 1.35], [1.75, 1.95], 0.16);

  // The low block beside it, in white concrete, with a terrace on top.
  const low = side(b, [-11.9, -13.4], [-11.9, v[0]]);
  b.use(CONCRETE);
  patch(low, [0, low.length], [FOOT, 5], 0);
  deck(b, [-11.9, back], [-13.4, v[0]], 5);
  patch(side(b, [back, -13.4], [-11.9, -13.4]), [0, 1.95], [FOOT, 5], 0);
  b.use(WHITE);
  bar(low, [-0.05, low.length], [4.9, 5.15], 0.08, -0.25);

  for (const [i, u] of [0.3, 1.55, 3.45].entries()) {
    b.use(0x3a3a3a, i === 1 ? 0x7c7c7c : 0x0a0a0a);
    patch(low, [u, u + 0.85], [2.95, 3.85], 0.03);
    b.use(WHITE);
    patch(low, [u - 0.05, u + 0.9], [2.85, 2.95], 0.04);
  }
}

/** The red box, out over the end of the lane. */
function redBox(b: ModelBuilder) {
  const [low, high] = [1.2, 5.2];

  const corners: Place[] = [
    [-1.8, -14.8],
    [-1.8, -19.4],
    [-12.2, -23.5],
    [-11.9, -12.7],
  ];

  b.use(0x4e4e4e);
  sheet(
    b,
    corners.map(([u, v]) => at(u, v, low)),
    false
  );
  b.use(0x747474);
  sheet(
    b,
    corners.map(([u, v]) => at(u, v, high + 0.06))
  );

  corners.slice(1).forEach((to, i) => {
    const wall = side(b, corners[i], to);
    b.use(RED);
    patch(wall, [0, wall.length], [low, high], 0);
    b.use(RED_RIB);

    for (let u = 0.1; u < wall.length - 0.08; u += 0.27)
      patch(wall, [u, u + 0.12], [low, high], 0.012);

    b.use(0x6c6c6c);
    bar(
      wall,
      [-0.05, wall.length + 0.05],
      [high - 0.1, high + 0.1],
      0.07,
      -0.1
    );

    if (!i) return;

    // One long slot in each of the two sides seen from the lane.
    const [p, q] = i === 1 ? [0.64, 0.845] : [0.125, 0.355];
    b.use(0x868686);
    patch(
      wall,
      [wall.length * p - 0.08, wall.length * q + 0.08],
      [2.42, 3.33],
      0.03
    );
    panes(
      wall,
      { u: [wall.length * p, wall.length * q], y: [2.5, 3.25] },
      0.05,
      { frames: 0, lit: 1, glow: 0x70, seed: 120 + i }
    );
  });

  // Two legs on concrete blocks, tied to each other by crossed rods.
  const legs: Place[] = [
    [-6.6, -20.2],
    [-10.9, -20.2],
  ];

  b.sides = 10;

  for (const [u, v] of legs) {
    b.use(RED);
    b.cylinder(at(u, v, -3.75), at(u, v, low), 0.16);
    b.use(CONCRETE);
    b.cylinder(at(u, v, -9), at(u, v, -3.7), 0.4);
  }

  b.use(RED);
  const [p, q] = legs;
  rod(b, at(...p, low), at(...q, -3.4), 0.035);
  rod(b, at(...q, low), at(...p, -3.4), 0.035);
}

/** The way in: a red canopy round the north-east corner, and a glass porch. */
function porch(b: ModelBuilder) {
  const [ground, head] = [1.05, 5];
  const end = 11.45;
  b.use(RED);
  block(b, [6.4, end + 0.05], [EAST - IN, 12.25], [head, head + 0.42]);
  block(b, [NORTH - 0.1, end + 0.05], [1.1, EAST - IN], [head, head + 0.42]);
  block(b, [end - 0.12, end], [1.1, 12.2], [FOOT, head]);
  b.use(0x747474);
  deck(b, [6.4, end + 0.05], [EAST, 12.25], head + 0.44);
  deck(b, [NORTH, end + 0.05], [1.1, EAST], head + 0.44);

  // Two sides of glass, with a rail at the doors' heads.
  const line: Place[] = [
    [6.7, EAST - IN],
    [6.7, 11.2],
    [end - 0.12, 11.2],
  ];

  for (const [i, to] of line.slice(1).entries()) {
    const wall = side(b, line[i], to);
    panes(wall, { u: [0, wall.length], y: [ground, head] }, 0, {
      rooms: 1,
      frames: i ? 3 : 1,
      rails: [ground + 0.1, 3.35, head - 0.1],
      frame: 0x9a9a9a,
      lit: 1,
      glow: 0x9c,
      tones: [0x4a],
      seed: 130 + i,
    });
  }

  b.use(0x808080, 0xffffff);
  deck(b, [8.6, 9.1], [11.55, 11.75], head - 0.01, false);
}

function build() {
  const b = new ModelBuilder();
  shed(b);
  roof(b);
  tower(b);
  redBox(b);
  porch(b);

  return { solid: b.build() };
}

export const studio77: Civic = {
  id: "studio-77",
  name: "Studio 77",
  osm: 252032268,
  site: [1747841.7, 5427279.4, 90.1],
  instead: "building",
  create: build,
};

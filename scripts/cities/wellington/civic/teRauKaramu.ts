import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { around, bar, ends, lights, patch } from "./officeFronts";
import type { Civic } from "./types";

// Te Rau Karamū, Massey University's marae at Pukeahu, which opened in 2021.
// The real house is covered in artists' work, inside and out, and none of it
// is here: what's carved is a plain board, and what's patterned a plain floor
// or wall. The front, the gateway and the court are from the pictures in the
// Institute of Architects' awards and Massey's own (2021 to 2023) and Tom
// Ackroyd's two photos (November 2026), the plan and the roof from the
// council's aerial (2025) and its photos from the air (2022). Guessed: how
// deep the porch is, the narrow windows on the side over the bank, which only
// show from inside, and the foot of that side.

const { at, block, side } = axes(24);

const BOARD = 0x7a7a7a;
const TIMBER = 0xa2a2a2;
const METAL = 0x464646;
const STONE = 0x9a9a9a;

/** The front is this far south of the middle, and the house runs back to here. */
const FRONT = -8.44;
const BACK = 8.2;
const PORCH = -6.65;

/** The roof's top, over a place across the house. */
const roofAt = (v: number) => 5.9 - Math.abs(v) * 0.485;

function roof(b: ModelBuilder) {
  for (const way of [-1, 1]) {
    const slope = (from: Span, to: Span, lift: number): Vec[] => [
      at(from[0], way * from[1], roofAt(from[1]) + lift),
      at(to[0], way * from[1], roofAt(from[1]) + lift),
      at(to[0], way * to[1], roofAt(to[1]) + lift),
      at(from[0], way * to[1], roofAt(to[1]) + lift),
    ];

    b.use(METAL);
    sheet(b, slope([FRONT, 0], [BACK + 0.12, 5.44], 0));

    // Its underside's timber, over the porch.
    b.use(TIMBER);
    sheet(b, slope([FRONT, 0], [PORCH, 5.3], -0.2), false);

    // The edge, with its gutter, and the back's.
    b.use(0x3e3e3e);
    block(b, [FRONT, BACK + 0.12], way < 0 ? [-5.56, -5.4] : [5.4, 5.56], [
      roofAt(5.44) - 0.2,
      roofAt(5.44) + 0.02,
    ]);

    // Its raised seams.
    b.use(0x5a5a5a);

    for (let u = FRONT + 0.6; u < BACK; u += 0.62) {
      const [l, r] = [u - 0.035, u + 0.035];

      for (const edge of [l, r])
        b.quad(
          at(edge === l ? r + 1 : l - 1, way * 2.7, roofAt(2.7) - 1),
          at(edge, 0, roofAt(0) + 0.005),
          at(u, 0, roofAt(0) + 0.06),
          at(u, way * 5.44, roofAt(5.44) + 0.06),
          at(edge, way * 5.44, roofAt(5.44) + 0.005)
        );
    }

    // A skylight each side of the ridge.
    b.use(0x7a7a7a);
    sheet(b, slope([1.65, 0.28], [3.05, 2.32], 0.09));
    b.use(0x3c3c3c, 0x404040);
    sheet(b, slope([1.77, 0.38], [2.93, 2.22], 0.12));
  }

  b.use(0x525252);
  b.loft(
    [FRONT, BACK + 0.12].map((u) => [
      at(u, -0.16, roofAt(0.16) + 0.02),
      at(u, 0, roofAt(0) + 0.1),
      at(u, 0.16, roofAt(0.16) + 0.02),
    ])
  );
}

/** A house's end or a cross wall, from `foot` up to the slopes of the roof. */
function gable(wall: Elevation, foot: number, half: number, under: number) {
  const middle = wall.length / 2;

  wall.face(
    [
      [middle - half, foot, 0],
      [middle + half, foot, 0],
      [middle + half, roofAt(half) - under, 0],
      [middle, roofAt(0) - under, 0],
      [middle - half, roofAt(half) - under, 0],
    ],
    [0, 0, 1]
  );
}

function porch(b: ModelBuilder) {
  // Metres across are from its left end, 15 m west of the middle.
  const wall = side(b, [PORCH, -15], [PORCH, 15]);
  const across = (v: number) => v + 15;
  b.use(TIMBER, 0x343434);
  gable(wall, -0.3, 5.2, 0.2);

  b.use(0x7a7a7a, 0x242424);

  for (let v = -5; v <= 5; v += 0.4)
    patch(wall, around(across(v), 0.02), [0.05, roofAt(v) - 0.25], 0.02);

  // A pair of doors, and a long window over a deep sill, both of plain board.
  const [door, window]: [Span, Span] = [
    [across(-3.52), across(-1.19)],
    [across(1.22), across(3.37)],
  ];

  b.use(0x8c8c8c, 0x2a2a2a);
  wall.surround({ u: door, y: [0.05, 2.54] }, 0.12, 0.09);
  wall.surround({ u: window, y: [1.19, 2.52] }, 0.12, 0.09);
  wall.block([window[0] - 0.2, window[1] + 0.2], [1.05, 1.19], 0.24);
  b.use(0xb0b0b0, 0x3a3a3a);
  patch(wall, door, [0.05, 2.54], 0.05);
  patch(wall, window, [1.19, 2.52], 0.05);
  b.use(0x4c4c4c);
  patch(wall, around((door[0] + door[1]) / 2, 0.02), [0.05, 2.54], 0.07);
  patch(wall, around((window[0] + window[1]) / 2, 0.015), [1.19, 2.52], 0.07);

  // At night the porch is lit from along the top of the wall.
  b.use(0x808080, 0xb0b0b0);

  for (const way of [-1, 1])
    wall.face(
      [
        [across(way * 0.9), roofAt(0.9) - 0.32, 0.05],
        [across(way * 4.2), roofAt(4.2) - 0.32, 0.05],
        [across(way * 4.2), roofAt(4.2) - 0.24, 0.05],
        [across(way * 0.9), roofAt(0.9) - 0.24, 0.05],
      ],
      [0, 0, 1]
    );

  // Its floor, and the inside of each end.
  b.use(0x8e8e8e);
  block(b, [FRONT - 0.5, PORCH], [-5.42, 5.42], [-1.6, 0.05]);
  b.use(TIMBER);

  for (const way of [-1, 1])
    b.quad(
      at(-7.5, way * 9, 1.5),
      at(FRONT, way * 5.1, 0.05),
      at(PORCH, way * 5.1, 0.05),
      at(PORCH, way * 5.1, roofAt(5.1) - 0.2),
      at(FRONT, way * 5.1, roofAt(5.1) - 0.2)
    );
}

/** The front's two long boards, the posts under them and what they run down to. */
function front(b: ModelBuilder) {
  const top = (v: number) => 6.05 - v * 0.472;

  // How far across, and how deep the board is there: it's cut up to a point
  // under the ridge, and its foot's rounded off.
  const cuts: [across: number, top: number, foot: number][] = [
    [0, top(0), top(0) - 0.5],
    [0.25, top(0.25), top(0.25) - 0.78],
    [0.7, top(0.7), top(0.7) - 1.08],
    [1.5, top(1.5), top(1.5) - 1.27],
    [8.55, top(8.55), top(8.55) - 1.32],
    [8.95, top(8.95) - 0.28, top(8.95) - 1.34],
    [9.15, top(9.15) - 0.85, top(9.15) - 1.33],
  ];

  for (const way of [-1, 1]) {
    b.use(BOARD, 0x1c1c1c);
    b.loft(
      cuts.map(([v, high, low]) => [
        at(FRONT - 0.3, way * v, high),
        at(FRONT - 0.02, way * v, high),
        at(FRONT - 0.02, way * v, low),
        at(FRONT - 0.3, way * v, low),
      ])
    );

    // A thin edge along the top of it.
    b.use(0x909090);
    b.loft(
      [0, 8.55].map((v) => [
        at(FRONT - 0.36, way * v, top(v) + 0.01),
        at(FRONT + 0.05, way * v, top(v) + 0.01),
        at(FRONT + 0.05, way * v, top(v) + 0.07),
        at(FRONT - 0.36, way * v, top(v) + 0.07),
      ])
    );

    b.use(0x868686, 0x2c2c2c);
    const post: Span = way < 0 ? [-5.42, -4.19] : [4.19, 5.42];
    block(b, [FRONT - 0.24, FRONT + 0.06], post, [-0.4, top(4.8) - 1.2]);

    // Raked concrete at its end, longer on the side over the bank.
    b.use(STONE);
    const end = way < 0 ? 10.7 : 12.8;
    b.loft(
      [FRONT - 0.32, FRONT + 0.02].map((u) => [
        at(u, way * 8.6, -1.6),
        at(u, way * 8.6, 0.85),
        at(u, way * 9.2, 1.02),
        at(u, way * end, 0.12),
        at(u, way * end, -1.6),
      ])
    );

    // Lamps in the ground light the posts from below.
    b.use(0x808080, 0xffffff);
    sheet(b, [
      at(FRONT - 0.62, way * 4.7, 0.09),
      at(FRONT - 0.62, way * 4.95, 0.09),
      at(FRONT - 0.45, way * 4.95, 0.09),
      at(FRONT - 0.45, way * 4.7, 0.09),
    ]);
  }
}

/** The side to the court, which opens nearly from end to end. */
function courtSide(b: ModelBuilder) {
  // Metres along are from the back.
  const wall = side(b, [BACK, -5.2], [FRONT, -5.2]);
  const along = (u: number) => BACK - u;
  const eave = roofAt(5.2) - 0.1;
  b.use(METAL);
  patch(wall, [0, wall.length], [-1, eave], 0);

  b.use(0x585858);

  for (const u of [0.6, 1.2, 4.15, 13.2, 13.8, 14.4, 15, 15.6, 16.2])
    patch(wall, around(u, 0.02), [0, eave], 0.02);

  const glazed: Span = [along(3.65), along(-4.55)];
  b.use(0x565656);
  wall.block([glazed[0] - 0.1, glazed[1] + 0.1], [2.75, 2.87], 0.07);
  wall.block([glazed[0] - 0.1, glazed[1] + 0.1], [-0.4, 0.06], 0.07);

  // Six wide lights with narrow ones between, lit from inside at night.
  const bay = (glazed[1] - glazed[0]) / 6;

  for (let i = 0; i < 6; i++) {
    const l = glazed[0] + i * bay;
    b.use(0x3a3a3a, 0x545454);
    patch(wall, [l, l + bay * 0.74], [0.06, 2.75], 0.03);
    b.use(0x343434, 0x2c2c2c);
    patch(wall, [l + bay * 0.8, l + bay * 0.96], [0.06, 2.75], 0.03);
    b.use(0x4e4e4e);

    for (const u of [l, l + bay * 0.77, l + bay * 0.98])
      wall.block(around(u, 0.045), [0.06, 2.75], 0.09, 0, "upright");
  }

  const door: Span = [along(6.36), along(4.35)];
  b.use(0x6a6a6a);
  patch(wall, [door[0] - 0.08, door[1] + 0.08], [0, 2.5], 0.02);
  b.use(0x383838, 0x3c3c3c);

  for (const leaf of lights(door, 2, 0.08))
    patch(wall, leaf, [0.08, 2.42], 0.05);

  // The canopy over the way in, dark above and timber below, on two posts.
  const span: Span = [along(8.6), along(1.4)];
  b.use(0x4a4a4a);
  bar(wall, span, [3.08, 3.3], 2.5);
  ends(wall, span, [3.08, 3.3], 2.5);
  b.use(TIMBER);
  wall.face(
    [
      [span[0], 3.05, 0.02],
      [span[1], 3.05, 0.02],
      [span[1], 3.05, 2.42],
      [span[0], 3.05, 2.42],
    ],
    [0, -1, 0]
  );
  b.use(0x505050);

  for (const u of [3.78, 6.83])
    b.cylinder(at(u, -7.45, -0.3), at(u, -7.45, 3.08), 0.09);

  b.use(0x808080, 0xffffff);

  for (const u of [2.4, 5.3, 7.7])
    sheet(
      b,
      [
        at(u - 0.09, -6.7, 3.03),
        at(u + 0.09, -6.7, 3.03),
        at(u + 0.09, -6.5, 3.03),
        at(u - 0.09, -6.5, 3.03),
      ],
      false
    );
}

/** The back, and the side over the bank, down to the ground. */
function back(b: ModelBuilder) {
  const bank = side(b, [FRONT, 5.2], [BACK, 5.2]);
  const end = side(b, [BACK, 5.2], [BACK, -5.2]);
  const eave = roofAt(5.2) - 0.1;
  b.use(METAL);
  patch(bank, [0, bank.length], [-0.1, eave], 0);
  gable(end, -0.1, 5.2, 0.05);

  b.use(0x585858);

  for (let u = 0.6; u < bank.length; u += 0.9)
    patch(bank, around(u, 0.02), [-0.1, eave], 0.02);

  for (let u = 0.6; u < 10.3; u += 0.9)
    patch(end, around(u, 0.02), [-0.1, roofAt(u - 5.2) - 0.1], 0.02);

  for (let i = 0; i < 6; i++) {
    const u = 4 + i * 1.5;
    b.use(0x606060);
    patch(bank, [u - 0.06, u + 0.41], [0.24, 2.76], 0.03);
    b.use(0x363636, i % 3 ? 0x606060 : 0x181818);
    patch(bank, [u, u + 0.35], [0.3, 2.7], 0.055);
  }

  // It stands on a concrete wall where the bank falls away.
  b.use(0x808080);
  patch(bank, [-0.4, bank.length], [-7.2, -0.1], 0.03);
  patch(end, [-0.03, 10.4], [-7.2, -0.1], 0.03);
  const under = side(b, [FRONT - 0.5, -5.4], [FRONT - 0.5, 5.42]);
  patch(under, [0, under.length], [-2.4, 0.04], 0);
}

/** A low kerb or wall along a line of [u, v]. */
function kerb(
  b: ModelBuilder,
  line: readonly Span[],
  high: number,
  half: number
) {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const [du, dv] = [q[0] - p[0], q[1] - p[1]];
    const length = Math.hypot(du, dv);
    const [x, y] = [(-dv / length) * half, (du / length) * half];

    b.loft(
      [p, q].map(([u, v]) => [
        at(u - x, v - y, -0.9),
        at(u + x, v + y, -0.9),
        at(u + x, v + y, high),
        at(u - x, v - y, high),
      ])
    );
  }
}

/** The courts' edges: kerbs, planting beds, and the walls people sit on. */
function courts(b: ModelBuilder) {
  b.use(0x8c8c8c);

  // Either side of the way up to the house, and the beds along it.
  kerb(
    b,
    [
      [-33.4, -5.5],
      [-11.4, -5.5],
    ],
    -0.08,
    0.18
  );

  kerb(
    b,
    [
      [-33.4, 5.45],
      [-9.2, 5.45],
    ],
    -0.08,
    0.18
  );

  b.use(STONE);

  kerb(
    b,
    [
      [-29.2, -5.7],
      [-29, -7.9],
      [-22.2, -13.9],
      [-12, -13.9],
      [-11.5, -5.7],
    ],
    0.16,
    0.11
  );

  kerb(
    b,
    [
      [-29.3, 5.65],
      [-29.6, 15],
    ],
    0.1,
    0.12
  );

  kerb(
    b,
    [
      [-16.7, 5.65],
      [-14.2, 12.1],
    ],
    0.1,
    0.12
  );

  // The bed between the court and the front, with a low wall each side.
  kerb(
    b,
    [
      [-6, -7.4],
      [-6, -12.1],
      [-8.5, -13.6],
    ],
    0.42,
    0.14
  );

  kerb(
    b,
    [
      [-8.4, -8.7],
      [-8.4, -13.4],
    ],
    0.36,
    0.14
  );

  for (const [from, to, v] of [
    [-3.9, -0.5, -15.7],
    [-1, 1.6, -14.8],
    [1.2, 4.2, -14],
    [4, 7.2, -13.2],
  ])
    block(b, [from, to], [v - 0.2, v + 0.2], [-0.4, 0.55]);

  // Steps up to the terrace at the back of the court, and their rail.
  b.use(0x929292);

  for (let i = 0; i < 5; i++)
    block(b, [6.7 + i * 0.32, 8.9], [-12.2, -7.9], [-0.4, 0.32 + i * 0.17]);

  b.use(0x5a5a5a);

  for (const v of [-12.1, -8]) {
    b.cylinder(at(6.6, v, 1.05), at(8.4, v, 1.95), 0.025);
    b.cylinder(at(6.6, v, 0), at(6.6, v, 1.05), 0.025);
    b.cylinder(at(8.4, v, 0.9), at(8.4, v, 1.95), 0.025);
  }
}

/** The gateway across the way up to the house: two posts and two beams. */
function gateway(b: ModelBuilder) {
  const [near, far] = [-34.25, -33.99];

  for (const way of [-1, 1]) {
    b.use(0x808080, 0x141414);

    // Up the post and along the beam, outside and inside.
    b.loft(
      (
        [
          [
            [2.82, 0.3],
            [2.19, 0.3],
          ],
          [
            [2.82, 2.68],
            [2.19, 2.22],
          ],
          [
            [0, 3.94],
            [0, 3.18],
          ],
        ] as const
      ).map(([[outer, high], [inner, low]]) => [
        at(near, way * outer, high),
        at(far, way * outer, high),
        at(far, way * inner, low),
        at(near, way * inner, low),
      ])
    );

    b.use(0x3e3e3e);
    block(
      b,
      [near - 0.03, far + 0.03],
      way < 0 ? [-2.85, -2.16] : [2.16, 2.85],
      [-0.6, 0.32]
    );

    b.use(0x808080, 0xffffff);
    sheet(b, [
      at(near - 0.5, way * 2.4, 0.06),
      at(near - 0.5, way * 2.6, 0.06),
      at(near - 0.3, way * 2.6, 0.06),
      at(near - 0.3, way * 2.4, 0.06),
    ]);
  }
}

function build() {
  const b = new ModelBuilder();
  roof(b);
  porch(b);
  front(b);
  courtSide(b);
  back(b);
  courts(b);
  gateway(b);

  return { solid: b.build() };
}

export const teRauKaramu: Civic = {
  id: "te-rau-karamu",
  name: "Te Rau Karamū Marae",
  osm: 839522158,
  site: [1748686.1, 5426172.8, 30.5],
  instead: "building",
  create: build,
};

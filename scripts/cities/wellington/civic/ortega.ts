import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import { CLEAR, pane, pendant, room } from "./havanaBar";
import { PaneBuilder } from "./shapes";
import {
  cheek,
  hanging,
  hipped,
  iron,
  painted,
  rod,
  sash,
  setting,
  shopWalls,
} from "./shopParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Ortega Fish Shack, at 16 Majoribanks Street: a timber shop behind a square
// front, over a black verandah and a black shopfront with lace across the foot
// of its windows. The front's one big mural in life, which is left off.
//
// The front's off a square-on photo in Broadsheet (2020s), measured against
// the council's survey, which gave the roofs too.
//
// Guessed: the room behind the windows, and the sides and the back.

const BLACK = 0x3e3e3e;
const FRAME = 0x464646;
const WHITE = 0xd4d4d4;
const PIPE = 0x9a9a9a;
const BOARD = 0x868686;

/** The front wall, out from the site's middle. */
const FRONT = 10.6;
const [LEFT, RIGHT] = [-1.2, 4.12];
const TOP = 9.35;
const BACK = -14.5;

const CURVE: Span[] = [
  [0, 4.46],
  [1.1, 4.43],
  [1.75, 4.28],
  [2.2, 4.02],
  [2.48, 3.7],
  [2.56, 3.42],
];

const ROOF = { paint: 0x8e8e8e, line: 0x7e7e7e, edge: 0xb0b0b0 };

const { outline } = axes(294);

function front(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(FRAME);
  e.block([LEFT, RIGHT], [4.3, TOP], 0.02, -0.35);
  b.use(BOARD);
  strip(e, [LEFT + 0.14, RIGHT - 0.14], [4.3, TOP - 0.15], 0.03);
  b.use(BLACK);
  e.block([LEFT, LEFT + 0.14], [4.3, TOP], 0.09, 0.02);
  e.block([RIGHT - 0.14, RIGHT], [4.3, TOP], 0.09, 0.02);
  e.block([LEFT, RIGHT], [TOP - 0.15, TOP], 0.09, 0.02);
  e.block([LEFT - 0.03, RIGHT + 0.03], [TOP, TOP + 0.05], 0.12, -0.38);

  // The window, three sashes wide, stands out over it.
  strip(e, [0.3, 2.65], [5.24, 7.5], 0.078);

  for (const [u, across] of [
    [[0.46, 0.79], 1],
    [[1.02, 1.94], 2],
    [[2.15, 2.47], 1],
  ] as const) {
    const hole: Opening = { u, y: [5.44, 7.32] };
    b.use(0x343434, 0x6a6a6a);
    strip(e, hole.u, hole.y, 0.082);
    b.use(0x8a8a8a, 0x7c7c7c);

    // Curtains, tied back at the sides.
    if (across === 1) strip(e, [u[0] + 0.05, u[1] - 0.05], [6.4, 7.3], 0.086);

    pane(e, glass, hole, 0.11, CLEAR);
    b.use(BLACK);
    e.surround(hole, 0.06, 0.15, 0.07);
    strip(e, u, [6.34, 6.4], 0.125);

    for (let i = 1; i < across; i++) {
      const at = u[0] + ((u[1] - u[0]) * i) / across;
      strip(e, [at - 0.014, at + 0.014], hole.y, 0.122);
    }
  }

  e.block([0.27, 2.68], [5.22, 5.33], 0.24, 0.07);
  e.block([0.3, 2.65], [7.4, 7.51], 0.17, 0.07);
}

function verandah(e: Elevation) {
  const { b } = e;
  const span: Span = [LEFT - 0.05, RIGHT + 0.18];
  iron(e, span, CURVE, {
    paint: 0x404040,
    rib: 0x646464,
    share: 0.22,
    under: 0x484848,
    every: 0.13,
  });
  b.use(0x404040);

  // Smooth bands over its ends, and what closes them.
  for (const [u, side] of [
    [span[0], -1],
    [span[1], 1],
  ] as const) {
    cheek(e, u, CURVE, 3.42, side);

    for (let i = 1; i < CURVE.length; i++) {
      const [[v, y], [w, z]] = [CURVE[i - 1], CURVE[i]];
      const to = u - side * 0.14;
      e.face(
        [
          [u, y + 0.02, v + 0.01],
          [to, y + 0.02, v + 0.01],
          [to, z + 0.02, w + 0.01],
          [u, z + 0.02, w + 0.01],
        ],
        [0, w - v, y - z]
      );
    }
  }

  b.use(WHITE);
  e.block([span[0], span[1]], [3.31, 3.44], 2.66, 2.5);
  b.use(PIPE);

  for (const u of [-0.95, 1.65, 4.14])
    rod(e, [u, -0.4, 2.45], [u, 3.36, 2.45], 0.045, 7);

  // Its sign's a lit box, square to the wall.
  b.use(BLACK);
  e.block([1.46, 1.5], [3.05, 3.5], 2.28, 2.24);
  b.use(0x808080, 0xe0e0e0);

  for (const face of hanging(e, 1.48, [1.72, 2.36], [2.58, 3.06], 0.075)) {
    b.use(0x404040, 0x101010);
    face.letters("ORTEGA", [0.32, 2.66, 0.004], 0.11, { depth: 0, flat: true });

    // A fish.
    face.shape(
      [
        [0.14, 2.9],
        [0.24, 2.97],
        [0.38, 2.96],
        [0.46, 2.9],
        [0.38, 2.85],
        [0.24, 2.84],
      ],
      0.005
    );
    face.shape(
      [
        [0.45, 2.9],
        [0.53, 2.97],
        [0.53, 2.84],
      ],
      0.005
    );
    b.use(0x808080, 0xe0e0e0);
  }
}

/** Lace across the foot of a window. */
function lace(e: Elevation, [l, r]: Span, [low, high]: Span, seed: number) {
  const n = Math.round((r - l) / 0.055);

  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / n);
    const tone = Math.round(0x7a + 0x44 * roll(seed + i * 13)) * 0x010101;
    e.b.use(tone, 0x4c4c4c);
    e.face(
      [
        [p, low, -0.1 - (i % 2) * 0.025],
        [q, low, -0.1 - ((i + 1) % 2) * 0.025],
        [q, high, -0.1 - ((i + 1) % 2) * 0.025],
        [p, high, -0.1 - (i % 2) * 0.025],
      ],
      [0, 0, 1]
    );
  }
}

function shopfront(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const floor = 0.62;
  room(e, [LEFT + 0.1, RIGHT - 0.1], [floor, 3.4], [-7, -0.12], {
    wall: 0x686868,
    glow: 0x60,
  });

  const [left, right]: Opening[] = [
    { u: [-0.51, 0.39], y: [0.9, 2.72] },
    { u: [1.91, 3.64], y: [0.9, 2.72] },
  ];

  const door: Opening = { u: [0.64, 1.5], y: [0.66, 2.72] };
  b.use(BLACK);
  e.skin([LEFT, RIGHT], [-0.4, 4.4], 0.02, [left, right, door], -0.1);

  for (const [i, hole] of [left, right].entries()) {
    pane(e, glass, hole, -0.04, CLEAR);
    lace(e, hole.u, [hole.y[0], 1.68], 7 + i * 60);
    b.use(FRAME);
    e.surround(hole, 0.07, 0.05, 0.02);
    e.block([hole.u[0] - 0.09, hole.u[1] + 0.09], [0.8, 0.9], 0.09, 0.02);
  }

  // The door: glass, with a brass plate under it.
  const light: Opening = { u: [0.74, 1.4], y: [1.08, 2.62] };
  b.use(FRAME);
  e.skin(door.u, door.y, -0.05, [light], -0.09);
  pane(e, glass, light, -0.07, CLEAR);
  b.use(0xb4b4b4);
  strip(e, [0.93, 1.2], [0.84, 0.92], -0.045);
  b.use(0x5c5c5c);
  e.block([0.5, 1.64], [-0.3, 0.64], 0.3, 0.02);
  b.use(0x505050);
  e.block([LEFT, RIGHT], [-0.4, 0.62], 0.06, 0.02);
  b.use(0xa4a4a4);
  strip(e, [0.03, 0.34], [0.44, 0.58], 0.064);
  strip(e, [2.05, 2.36], [0.44, 0.58], 0.064);

  // The name in the window, a fish beside it, and the menus.
  b.use(0xb0b0b0, 0x8a8a8a);
  strip(e, [2.33, 2.99], [2.12, 2.35], -0.08);
  strip(e, [3.01, 3.21], [2.06, 2.37], -0.08);
  strip(e, [3.36, 3.6], [1.8, 2.17], -0.08);
  strip(e, [2.82, 3.12], [1.38, 1.6], -0.08);
  strip(e, [3.24, 3.54], [1.36, 1.58], -0.08);
  strip(e, [0.1, 0.38], [0.92, 1.12], -0.08);
  b.use(0x3c3c3c, 0x141414);
  e.letters("ORTEGA", [2.66, 2.21, -0.076], 0.11, {
    depth: 0,
    flat: true,
    weight: 0.2,
  });
  e.letters("FISH SHACK", [2.66, 2.145, -0.076], 0.04, {
    depth: 0,
    flat: true,
  });
  e.shape(
    [
      [3.04, 2.34],
      [3.1, 2.32],
      [3.18, 2.12],
      [3.16, 2.08],
      [3.08, 2.18],
    ],
    -0.074,
    -0.078
  );

  for (const [u, y, v] of [
    [-0.35, 2.36, -0.7],
    [2.1, 2.52, -0.5],
    [3.1, 2.38, -1.6],
    [3.45, 2.42, -1],
    [0.6, 2.4, -2.6],
    [2.2, 2.4, -3.4],
  ] satisfies Vec[])
    pendant(e, [u, y, v], 3.4);

  for (const [u, v] of [
    [-0.1, -0.9],
    [2.6, -0.9],
    [3.1, -2.8],
    [0, -3],
  ] satisfies Span[])
    setting(e, [u, v], floor, { top: 0xb8 });

  // The bar along the back, with bottles behind it.
  b.use(0x4c4c4c, 0x242424);
  e.block([0.4, 3.9], [floor, 1.7], -5.6, -6.1);

  for (let i = 0; i < 16; i++) {
    const u = 0.6 + i * 0.2;
    const tone = Math.round(0x58 + 0x60 * roll(400 + i)) * 0x010101;
    b.use(tone, tone);
    e.block([u, u + 0.08], [2.1, 2.36 + 0.1 * roll(90 + i)], -6.86, -6.94);
  }
}

function sides(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const walls = shopWalls(b, 294, {
    left: LEFT,
    right: RIGHT,
    front: FRONT,
    back: BACK,
  });

  painted(walls.left, [-0.4, 7.72], [BACK, -0.3], 0x5c, {
    seed: 5,
    every: 0.24,
  });
  painted(walls.right, [-0.4, 7.72], [0.3, -BACK], 0x74, {
    seed: 9,
    every: 0.24,
  });

  for (const from of [3.6, 8, 11.4])
    sash(
      walls.left,
      glass,
      { u: [-from - 0.8, -from], y: [5.4, 6.8] },
      { paint: 0x8a8a8a }
    );

  painted(walls.back, [0.4, 7.7], [-RIGHT, -LEFT], 0x86, {
    seed: 15,
    every: 0.24,
  });
  b.use(BLACK);
  walls.left.block([-0.38, 0], [-0.4, TOP], 0.02, -0.02);
  walls.right.block([0, 0.38], [-0.4, TOP], 0.02, -0.02);

  hipped(
    e,
    { middle: 1.52, top: 9.4, pitch: 0.585, reach: 3 },
    [-11.5, -0.36],
    [BACK - 0.4, -0.36],
    ROOF
  );

  // The wing behind, and the lean-to beside it.
  const end = -18.2;

  const wing = shopWalls(b, 294, {
    left: 0.85,
    right: 4.42,
    front: FRONT,
    back: end,
  });

  painted(wing.left, [0.4, 7.4], [end, BACK], 0x86, { seed: 21, every: 0.24 });
  painted(wing.right, [0.4, 7.4], [-BACK, -end], 0x86, {
    seed: 25,
    every: 0.24,
  });
  painted(wing.back, [0.4, 7.4], [-4.42, -0.85], 0x86, {
    seed: 29,
    every: 0.24,
  });
  sash(wing.back, glass, { u: [-3.2, -2.2], y: [5.2, 6.4] }, { paint: WHITE });
  hipped(
    e,
    { middle: 2.64, top: 8.7, pitch: 0.555, reach: 2.18 },
    [-16.3, -12.6],
    [end - 0.35, -12.6],
    ROOF
  );
  b.use(0x7c7c7c);
  e.block([LEFT, 0.85], [0.4, 6.6], BACK, -17.7);
  b.use(ROOF.paint);
  e.face(
    [
      [LEFT - 0.2, 7.12, BACK],
      [0.9, 7.12, BACK],
      [0.9, 6.64, -17.95],
      [LEFT - 0.2, 6.64, -17.95],
    ],
    [0, 1, 0]
  );

  // The side of Kanti's Dairy next door, which the tiles lose with this.
  b.use(0x9a9a9a);
  strip(
    shopWalls(b, 294, { left: 4.55, right: 5, front: 10.05, back: -11.3 }).left,
    [-11.25, 0],
    [-1, 7.38],
    0
  );
}

export const ortega: Civic = {
  id: "ortega",
  name: "Ortega Fish Shack",
  osm: 885295435,
  site: [1749439.6, 5427019.3, 4.6],
  instead: "building",
  // The council has the whole row as one block.
  joined: true,
  gone: [
    {
      outline: outline([
        [-1.55, -7.8],
        [4.65, -7.8],
        [4.65, 10],
        [4, 10.4],
        [4, 12.98],
        [-1.55, 12.98],
      ]),
      high: 9.3,
      dark: true,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const { front: e } = shopWalls(b, 294, {
      left: LEFT,
      right: RIGHT,
      front: FRONT,
      back: BACK,
    });

    front(e, glass);
    verandah(e);
    shopfront(e, glass);
    sides(b, e, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

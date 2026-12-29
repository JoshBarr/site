import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import { CLEAR, pane, pendant, room } from "./havanaBar";
import { PaneBuilder } from "./shapes";
import {
  hanging,
  hipped,
  painted,
  prop,
  rod,
  sash,
  shopWalls,
  square,
} from "./shopParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Arobake, the bakery at 83 Aro Street: a red boarded house with its shop built
// out to the footpath, a deck on the shop's roof, and a red awning.
//
// The shape, the upstairs windows, the deck and the awning are off the
// council's survey. The sign at the corner is off a photo of the fish shop next
// door (flickr, Shanetp21, 2018), and the awning's name and the tables off a
// sketch of 2016 on flickr.
//
// Guessed: the shop's window and door, which no photo found shows square on,
// the room behind them, and the back.

const BOARDS = 0x6a;
const WHITE = 0xd2d2d2;
const RED = 0x5a5a5a;
const DARK = 0x3c3c3c;

const YAW = 276;
const FRONT = 14.7;

/** The shop's walls, and the house's behind it. */
const [LEFT, RIGHT] = [-6, 0.7];
const HOUSE: Span = [-5.95, 1.2];
const [NEAR, FAR] = [-4, -12.9];

const DECK = 3.7;
const { outline } = axes(YAW);

const ROOF = { paint: 0xb4b4b4, line: 0xa2a2a2, edge: 0xcccccc };

const AWNING: Span[] = [
  [0, 3.5],
  [0.62, 3.42],
  [1.08, 3.2],
  [1.36, 2.88],
  [1.46, 2.5],
];

function awning(e: Elevation) {
  const { b } = e;
  const [l, r] = [LEFT + 0.35, RIGHT - 0.05];

  for (let i = 1; i < AWNING.length; i++) {
    const [[v, y], [w, z]] = [AWNING[i - 1], AWNING[i]];
    b.use(RED);
    e.face(
      [
        [l, y, v],
        [r, y, v],
        [r, z, w],
        [l, z, w],
      ],
      [0, w - v, y - z]
    );
    b.use(0x424242);
    e.face(
      [
        [l, y - 0.03, v],
        [r, y - 0.03, v],
        [r, z, w - 0.03],
        [l, z, w - 0.03],
      ],
      [0, v - w, z - y]
    );

    // Its seams.
    b.use(0x505050);

    for (let k = 1; k < 5; k++) {
      const u = l + ((r - l) * k) / 5;
      e.face(
        [
          [u - 0.012, y + 0.006, v + 0.004],
          [u + 0.012, y + 0.006, v + 0.004],
          [u + 0.012, z + 0.006, w + 0.004],
          [u - 0.012, z + 0.006, w + 0.004],
        ],
        [0, w - v, y - z]
      );
    }
  }

  b.use(0x545454);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    e.face(
      [[0, 2.5] as const, ...AWNING].map(([v, y]) => [u, y, v] as const),
      [side, 0, 0]
    );

  // The name, painted on the last fold but one.
  b.use(0xdcdcdc);
  const [[v, y], [w, z]] = [AWNING[3], AWNING[4]];

  // It leans, so its letters are set out on a wall that's only as deep.
  e.letters(
    "Arobake",
    [(l + r) / 2 + 0.6, z + 0.07, (v + w) / 2 + 0.055],
    0.27,
    {
      depth: 0.012,
      weight: 0.16,
    }
  );
  b.use(0x4a4a4a);
  e.block([l, r], [z - 0.02, z + 0.02], w + 0.015, w - 0.03);

  return y;
}

/** What's outside: tables with white chairs, and the sign on its post. */
function footpath(e: Elevation) {
  const { b } = e;
  const foot = -0.46;

  for (const [u, v] of [
    [-5, 0.85],
    [-1.1, 0.9],
    [0.15, 0.95],
  ]) {
    b.use(0x8c8c8c);
    b.sides = 10;
    b.cylinder(e.at([u, foot + 0.7, v]), e.at([u, foot + 0.73, v]), 0.31);
    b.sides = 8;
    b.use(0x5a5a5a);
    prop(e, [u, v], [foot, foot + 0.7], 0.03);
    b.use(0xd4d4d4);

    for (const side of [-1, 1]) {
      const at = u + side * 0.5;
      e.block(
        [at - 0.18, at + 0.18],
        [foot + 0.42, foot + 0.45],
        v + 0.2,
        v - 0.2
      );
      const back = at + side * 0.18;
      e.block(
        [back - 0.015, back + 0.015],
        [foot + 0.45, foot + 0.84],
        v + 0.18,
        v - 0.18
      );

      for (const [m, n] of [
        [-0.16, -0.17],
        [0.16, -0.17],
        [0.16, 0.17],
        [-0.16, 0.17],
      ])
        rod(e, [at + m, foot, v + n], [at + m, foot + 0.42, v + n], 0.012, 3);
    }
  }

  b.use(0x3e3e3e);
  rod(e, [RIGHT + 0.32, foot - 0.2, 1.62], [RIGHT + 0.32, 3.1, 1.62], 0.04, 7);
  b.use(0x4c4c4c);

  for (const face of hanging(
    e,
    RIGHT + 0.32,
    [0.62, 1.58],
    [2.36, 3.06],
    0.025
  )) {
    b.use(0xcacaca);
    face.letters("Arobake", [0.48, 2.68, 0.005], 0.18, {
      depth: 0,
      flat: true,
    });
    face.letters("BAKERS & PATISSIERS", [0.48, 2.56, 0.005], 0.05, {
      depth: 0,
      flat: true,
    });
    face.letters("EST 1989", [0.48, 2.92, 0.005], 0.04, {
      depth: 0,
      flat: true,
    });
    b.use(0x4c4c4c);
  }

  b.use(0xbcbcbc);

  for (const face of hanging(
    e,
    RIGHT + 0.32,
    [0.62, 1.58],
    [1.72, 2.36],
    0.025
  )) {
    b.use(0x5a5a5a);
    face.letters("HOURS", [0.48, 2.18, 0.005], 0.07, { depth: 0, flat: true });

    for (const y of [2.08, 1.98])
      strip(face, [0.14, 0.82], [y - 0.014, y + 0.014], 0.005);

    b.use(0xbcbcbc);
  }
}

function shop(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const floor = -0.3;

  const windows: Opening[] = [
    { u: [-5.6, -4.62], y: [0.35, 2.36] },
    { u: [-4.55, -3.58], y: [0.35, 2.36] },
    { u: [-1.95, -0.85], y: [0.35, 2.36] },
  ];

  const door: Opening = { u: [-3.36, -2.14], y: [floor, 2.36] };

  room(e, [LEFT + 0.1, -0.5], [floor, 2.8], [-6.2, -0.1], {
    wall: 0xa0a0a0,
    glow: 0x90,
  });

  const front: Opening = { u: [-5.72, -0.73], y: [-1, 2.5] };
  painted(e, [-1, DECK - 0.1], [LEFT, RIGHT], BOARDS, {
    holes: [front],
    seed: 3,
  });
  b.use(DARK);
  e.skin(
    front.u,
    [0.2, 2.5],
    0.02,
    [...windows, { ...door, y: [0.2, 2.36] }],
    -0.08
  );
  b.use(0xb4b4b4);
  e.skin(front.u, [-1, 0.2], 0.03, [{ u: door.u, y: [floor, 0.2] }], -0.08);
  b.use(WHITE);
  e.block([-5.86, -5.72], [-1, 2.6], 0.06);
  e.block([-0.73, -0.59], [-1, 2.6], 0.06);
  e.block([-5.86, -0.59], [2.5, 2.64], 0.07);

  for (const hole of windows) pane(e, glass, hole, -0.03, CLEAR);

  // A pair of glass doors, one of them open into the shop.
  for (const [l, r] of [
    [-3.36, -2.76],
    [-2.74, -2.14],
  ]) {
    const light: Opening = { u: [l + 0.09, r - 0.09], y: [0.1, 2.24] };
    b.use(0x484848);
    e.skin([l, r], [floor, 2.36], -0.05, [light], -0.09);
    pane(e, glass, light, -0.07, CLEAR);
    strip(e, [l + 0.09, r - 0.09], [0.76, 0.86], -0.045);
  }

  // The cabinet, and the bread on the shelves behind it.
  b.use(0xb0b0b0, 0x707070);
  e.block([-5.4, -1.2], [floor, 0.62], -2.9, -3.5);
  b.use(0x808080, 0xb0b0b0);
  e.block([-5.4, -1.2], [0.62, 0.98], -2.95, -3.45);
  b.use(0x6c6c6c, 0x484848);
  e.block([-5.4, -1.2], [0.98, 1.04], -2.86, -3.5);

  for (const y of [1, 1.45, 1.9]) {
    b.use(0x747474, 0x505050);
    e.block([-5.5, -1.1], [y - 0.04, y], -5.7, -6.15);

    for (let i = 0; i < 14; i++) {
      const u = -5.35 + i * 0.3 + 0.05 * roll(i + y * 100);
      const tone = Math.round(0x74 + 0x3c * roll(i * 3 + y * 70)) * 0x010101;
      b.use(tone, 0x5a5a5a);
      e.block([u, u + 0.22], [y, y + 0.12 + 0.05 * roll(i * 7 + y)], -5.75, -6);
    }
  }

  // The board over them that says what there is.
  b.use(0x3c3c3c, 0x101010);
  e.block([-4.9, -1.7], [2.16, 2.66], -6.1, -6.18);
  b.use(0xb0b0b0, 0x808080);

  for (let i = 0; i < 4; i++)
    for (const y of [2.26, 2.36, 2.46, 2.56])
      strip(
        e,
        [-4.8 + i * 0.8, -4.3 + i * 0.8 + 0.14 * roll(i + y * 40)],
        [y, y + 0.025],
        -6.09
      );

  for (const u of [-4.8, -3.3, -1.8]) pendant(e, [u, 2.1, -2.6], 2.8);

  b.use(0x808080, 0xffffff);
  e.block([-3.1, -2.4], [2.76, 2.8], -1.2, -1.4);
}

/** The deck on the shop's roof, its rail, and what's on it. */
function deck(e: Elevation) {
  const { b } = e;
  b.use(WHITE);
  e.block([LEFT - 0.08, RIGHT + 0.08], [DECK - 0.14, DECK + 0.02], 0.12, -0.2);
  b.use(0x4c4c4c);
  e.face(
    [
      [LEFT, DECK, 0],
      [RIGHT, DECK, 0],
      [RIGHT, DECK, NEAR],
      [LEFT, DECK, NEAR],
    ],
    [0, 1, 0]
  );

  const top = DECK + 1.12;

  /** One side of the rail, from place to place: posts, bars, and a panel. */
  const run = (p: Span, q: Span, bays: number) => {
    const at = (t: number): Span => [
      p[0] + (q[0] - p[0]) * t,
      p[1] + (q[1] - p[1]) * t,
    ];

    b.use(0x484848);

    for (let i = 0; i <= bays; i++) prop(e, at(i / bays), [DECK, top], 0.045);

    for (const y of [DECK + 0.12, top])
      rod(e, [p[0], y, p[1]], [q[0], y, q[1]], 0.03);

    // Mesh between them, as slats.
    b.use(0x545454);

    for (let i = 1; i < 7; i++) {
      const y = DECK + 0.12 + (i * (top - DECK - 0.12)) / 7;
      rod(e, [p[0], y, p[1]], [q[0], y, q[1]], 0.016, 3);
    }
  };

  run([LEFT + 0.05, -0.06], [RIGHT - 0.05, -0.06], 4);
  run([LEFT + 0.05, NEAR + 0.1], [LEFT + 0.05, -0.06], 2);
  run([RIGHT - 0.05, -0.06], [RIGHT - 0.05, NEAR + 0.1], 2);

  // A table under an umbrella.
  const [u, v] = [-1.5, -1.9];
  b.use(0x6c6c6c);
  e.block([u - 0.55, u + 0.55], [DECK + 0.7, DECK + 0.74], v + 0.4, v - 0.4);

  for (const m of [-0.45, 0.45])
    e.block([u + m - 0.03, u + m + 0.03], [DECK, DECK + 0.7], v + 0.3, v - 0.3);

  b.use(0x606060);

  for (const w of [v - 0.75, v + 0.75])
    e.block([u - 0.5, u + 0.5], [DECK + 0.4, DECK + 0.45], w + 0.14, w - 0.14);

  b.use(0x9a9a9a);
  rod(e, [u, DECK, v], [u, DECK + 2.3, v], 0.025);
  b.use(0xc8c8c8);
  b.loft([
    square(e, [u, v], 1.15, DECK + 1.95),
    square(e, [u, v], 1.15, DECK + 2.02),
    square(e, [u, v], 0.03, DECK + 2.42),
  ]);
}

function house(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const [l, r] = HOUSE;
  const eaves = 6.95;

  const walls = shopWalls(b, YAW, {
    left: l,
    right: r,
    front: FRONT,
    back: FAR,
  });

  // Upstairs at the front: doors out to the deck, and a window.
  const upper = shopWalls(b, YAW, {
    left: l,
    right: r,
    front: FRONT + NEAR,
    back: FAR,
  }).front;

  painted(upper, [DECK - 0.1, eaves], HOUSE, BOARDS, { seed: 13 });
  painted(upper, [-0.8, DECK - 0.1], [RIGHT, r], BOARDS, { seed: 15 });

  for (const u of [
    [-4.54, -3.78],
    [-3.72, -2.96],
  ] as const) {
    sash(
      upper,
      glass,
      { u, y: [DECK + 0.12, 6.24] },
      { paint: WHITE, wide: 0.06, meet: 0, across: 2, sill: 0.04 }
    );

    for (const y of [4.4, 5, 5.6])
      strip(upper, u, [y - 0.014, y + 0.014], 0.083);
  }

  sash(
    upper,
    glass,
    { u: [-1.86, -0.14], y: [4.8, 6.24] },
    { paint: WHITE, across: 2, wide: 0.1 }
  );
  b.use(WHITE);

  for (const [from, to] of [
    [l - 0.04, l + 0.14],
    [r - 0.14, r + 0.04],
  ])
    upper.block([from, to], [DECK, eaves], 0.05);

  b.use(0xc0c0c0);
  upper.block([-2.5, -2.42], [DECK, eaves], 0.1, 0.03);

  painted(walls.left, [-0.9, eaves], [FAR, NEAR], BOARDS, {
    seed: 17,
    every: 0.24,
  });
  painted(walls.right, [-0.9, eaves], [-NEAR, -FAR], BOARDS, {
    seed: 19,
    every: 0.24,
  });
  painted(walls.back, [0, eaves], [-r, -l], BOARDS, { seed: 29, every: 0.24 });

  for (const from of [5.2, 8.2, 10.8]) {
    const y: Span = [4.6, 6];
    sash(walls.right, glass, { u: [from, from + 0.8], y }, { paint: WHITE });
    sash(walls.left, glass, { u: [-from - 0.8, -from], y }, { paint: WHITE });
  }

  sash(walls.right, glass, { u: [6.4, 7.4], y: [1, 2.5] }, { paint: WHITE });

  // The shop's own sides.
  const low = shopWalls(b, YAW, {
    left: LEFT,
    right: RIGHT,
    front: FRONT,
    back: NEAR,
  });

  painted(low.left, [-1, DECK - 0.1], [NEAR, 0], BOARDS, { seed: 33 });
  painted(low.right, [-1, DECK - 0.1], [0, -NEAR], BOARDS, { seed: 37 });
  b.use(WHITE);

  for (const [wall, at] of [
    [low.left, 0],
    [low.right, 0],
  ] as const)
    wall.block([at - 0.09, at + 0.09], [-1, DECK - 0.1], 0.05);

  hipped(
    e,
    { middle: -2.37, top: 8.95, pitch: 0.51, reach: 3.92 },
    [-9.6, -7.3],
    [-13.35, -3.55],
    ROOF
  );
}

/** What's been added behind, off the aerial. */
function behind(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  for (const [l, r, from, to, foot, high, near] of [
    [-5.8, 1.2, -16.7, FAR, -0.8, 6.45, 6.62],
    [-5.6, -0.75, -22.4, -16.7, -0.4, 4.6, 4.62],
    [-6.05, -2.85, -21, -16.5, 0.6, 5.98, 6.08],
  ]) {
    const walls = shopWalls(b, YAW, {
      left: l,
      right: r,
      front: FRONT,
      back: from,
    });

    painted(walls.left, [foot, high], [from, to], BOARDS, {
      seed: 41 - from,
      every: 0.27,
    });
    painted(walls.right, [foot, high], [-to, -from], BOARDS, {
      seed: 47 - from,
    });
    painted(walls.back, [foot, high], [-r, -l], BOARDS, {
      seed: 53 - from,
      every: 0.27,
    });
    sash(
      walls.back,
      glass,
      {
        u: [-(l + r) / 2 - 0.5, -(l + r) / 2 + 0.5],
        y: [high - 1.7, high - 0.5],
      },
      { paint: WHITE }
    );
    b.use(ROOF.paint);
    e.face(
      [
        [l - 0.15, high, from - 0.2],
        [r + 0.15, high, from - 0.2],
        [r + 0.15, near, to],
        [l - 0.15, near, to],
      ],
      [0, 1, 0]
    );
    b.use(ROOF.edge);
    walls.back.block([-r - 0.15, -l + 0.15], [high - 0.13, high + 0.02], 0.24);
    walls.left.block([from - 0.2, to], [high - 0.1, high + 0.02], 0.15);
    walls.right.block([-to, -from + 0.2], [high - 0.1, high + 0.02], 0.15);
  }
}

export const arobake: Civic = {
  id: "arobake",
  name: "Arobake",
  osm: 645740604,
  site: [1747955.7, 5426924.8, 31.6],
  instead: "building",
  // On OpenStreetMap it's one with the house behind, which stays.
  joined: true,
  gone: [
    {
      outline: outline([
        [-6.2, -7.75],
        [1.5, -7.75],
        [1.5, 16.3],
        [-6.2, 16.3],
      ]),
      high: 9,
      dark: true,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const { front } = shopWalls(b, YAW, {
      left: LEFT,
      right: RIGHT,
      front: FRONT,
      back: FAR,
    });

    shop(front, glass);
    awning(front);
    footpath(front);
    deck(front);
    house(b, front, glass);
    behind(b, front, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

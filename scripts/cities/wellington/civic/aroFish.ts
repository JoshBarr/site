import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  bar,
  type Gable,
  pitched,
  slopeAt,
  strip,
} from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import { CLEAR, finial, pane, pendant, room } from "./havanaBar";
import { PaneBuilder } from "./shapes";
import {
  cheek,
  hanging,
  iron,
  painted,
  papers,
  prop,
  rod,
  sash,
  shopWalls,
  square,
  tiled,
  underGable,
} from "./shopParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Te Aro Fish Supplies, the fish and chip shop at 85 Aro Street: a white
// boarded gable over a verandah on posts, with its name across the window.
//
// The front's off photos on flickr: all of it at night (2006), and the shop by
// day (Shanetp21, 2018). The shape and the roofs are off the council's survey.
//
// Guessed: the kitchen behind the window, the stair at the side, how far the
// pickets go, and the back.

const BOARDS = 0xc6;
const WHITE = 0xdadada;
const DARK = 0x3c3c3c;
const TRIM = 0x545454;
const FRAME = 0x707070;
const RED = 0x5c5c5c;

const YAW = 276.2;
const FRONT = 7.6;
const [LEFT, RIGHT] = [-4.2, 1.1];
const BACK = -10.5;
const FOOT = -0.16;

const GABLE: Gable = {
  middle: -1.55,
  top: 8.2,
  pitch: 0.86,
  reach: 3.1,
  out: 0.5,
};

const IRON: Span[] = [
  [0, 3.86],
  [2.96, 3.4],
];

function upstairs(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  painted(
    e,
    [3.3, GABLE.top - 0.06],
    underGable(GABLE, [LEFT, RIGHT]),
    BOARDS,
    {
      seed: 7,
    }
  );

  // One fixed light, and one that opens over a fixed one.
  sash(
    e,
    glass,
    { u: [-2.42, -1.56], y: [4.98, 6.14] },
    { paint: FRAME, wide: 0.07, meet: 0.36, sill: 0.07 }
  );
  sash(
    e,
    glass,
    { u: [-1.5, -0.62], y: [4.98, 6.14] },
    { paint: FRAME, wide: 0.07, meet: 0, sill: 0.07 }
  );

  b.use(0xb4b4b4);
  e.block([LEFT - 0.03, LEFT + 0.12], [3.3, slopeAt(GABLE, LEFT) - 0.16], 0.05);
  e.block(
    [RIGHT - 0.12, RIGHT + 0.03],
    [3.3, slopeAt(GABLE, RIGHT) - 0.16],
    0.05
  );
  barges(e, GABLE, { wide: 0.2, paint: TRIM, edge: 0x8a8a8a });

  // Turned drops in pairs under them.
  b.use(TRIM);

  for (const u of [
    -2.62, -2.34, -1.76, -1.34, -0.76, -0.48, -3.85, -3.6, 0.5, 0.75,
  ]) {
    const top = slopeAt(GABLE, u) - 0.2;
    e.block([u - 0.035, u + 0.035], [top - 0.32, top], 0.5, 0.43);
    e.block([u - 0.05, u + 0.05], [top - 0.26, top - 0.2], 0.515, 0.415);
  }

  finial(e, GABLE.middle, GABLE.out - 0.02, [8, 8.44, 9.05], 0.04);
}

function verandah(e: Elevation) {
  const { b } = e;
  const span: Span = [LEFT, RIGHT + 0.1];
  iron(e, span, IRON, { paint: 0xbababa, rib: 0xa6a6a6, under: 0x9a9a9a });

  // Its ends are boarded, and its beam's deep and white.
  b.use(0x7c7c7c);
  cheek(e, span[0], IRON, 3.08, -1);
  cheek(e, span[1], IRON, 3.08, 1);
  b.use(0x646464);

  for (const [u, side] of [
    [span[0], -1],
    [span[1], 1],
  ])
    for (const y of [3.22, 3.36, 3.5, 3.64])
      e.face(
        [
          [u + side * 0.006, y, 0],
          [u + side * 0.006, y, (3.86 - y) * 6.4],
          [u + side * 0.006, y + 0.02, (3.84 - y) * 6.4],
          [u + side * 0.006, y + 0.02, 0],
        ],
        [side, 0, 0]
      );

  b.use(WHITE);
  e.block([span[0] - 0.03, span[1] + 0.03], [3.06, 3.36], 2.98, 2.88);
  b.use(0xc8c8c8);
  e.block([span[0] - 0.06, span[1] + 0.06], [3.33, 3.43], 3.08, 2.96);

  for (const [u, v] of [
    [LEFT + 0.95, 2.86],
    [RIGHT - 0.1, 2.86],
  ]) {
    b.use(WHITE);
    prop(e, [u, v], [FOOT - 0.5, 3.1], 0.065);

    // Brackets curve out from it, both ways and back.
    for (const [m, n] of [
      [-1, 0],
      [1, 0],
      [0, -1],
    ]) {
      const at = (t: number, y: number): Vec => e.at([u + m * t, y, v + n * t]);
      const way = e.place(u + n, v + m);
      const from = e.place(u, v);

      const across: [number, number] = [way[0] - from[0], way[1] - from[1]];
      bar(b, at(0.06, 2.5), at(0.16, 2.78), 0.03, across);
      bar(b, at(0.16, 2.76), at(0.44, 3.07), 0.03, across);
    }

    // A coach lantern.
    b.use(0x606060);
    e.block([u - 0.015, u + 0.015], [2.66, 2.7], v + 0.2, v + 0.05);
    b.loft([
      square(e, [u, v + 0.17], 0.075, 2.6),
      square(e, [u, v + 0.17], 0.02, 2.7),
    ]);
    b.use(0x808080, 0xffffff);
    b.loft([
      square(e, [u, v + 0.17], 0.045, 2.38),
      square(e, [u, v + 0.17], 0.068, 2.6),
    ]);
  }

  b.use(WHITE);
  e.block([LEFT, LEFT + 0.2], [FOOT - 0.5, 3.4], 0.14);
  b.use(0xa8a8a8);
  rod(e, [LEFT + 0.95, 3.3, 2.99], [LEFT + 1.06, 2.5, 2.9], 0.035, 6);
  rod(e, [LEFT + 1.06, 2.5, 2.9], [LEFT + 1.06, FOOT, 2.9], 0.035, 6);

  // The lit box at the corner, and the long board at the other end.
  b.use(0x9a9a9a);
  e.block([LEFT + 0.62, LEFT + 0.68], [3.3, 3.8], 3.02, 2.96);
  b.use(0x808080, 0xf0f0f0);

  for (const face of hanging(
    e,
    LEFT + 0.65,
    [3.14, 4.54],
    [3.06, 3.62],
    0.09
  )) {
    b.use(RED, 0x202020);

    for (const [text, y] of [
      ["FISH & CHIPS", 3.38],
      ["BURGERS", 3.14],
    ] as const)
      face.letters(text, [0.7, y, 0.004], 0.155, {
        depth: 0,
        flat: true,
        weight: 0.2,
      });

    b.use(0x808080, 0xf0f0f0);
  }

  b.use(0xbababa);

  for (const face of hanging(
    e,
    RIGHT + 0.02,
    [0.35, 2.7],
    [2.58, 2.96],
    0.03
  )) {
    b.use(RED);
    face.letters("FISH & CHIPS", [0.8, 2.7, 0.004], 0.15, {
      depth: 0,
      flat: true,
      weight: 0.2,
    });
    b.use(DARK);
    face.letters("GRILLS", [1.92, 2.7, 0.004], 0.15, {
      depth: 0,
      flat: true,
      weight: 0.2,
    });
    b.use(0xbababa);
  }
}

function shopfront(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const floor = -0.02;
  const [l, m, r] = [-3.16, -1.14, 0.96];

  const [low, high]: Span[] = [
    [0.68, 2.12],
    [2.2, 2.94],
  ];

  room(e, [LEFT + 0.1, RIGHT - 0.08], [floor, 3.1], [-5.5, -0.1], {
    wall: 0x565656,
    glow: 0x90,
  });

  const panes: Opening[] = [low, high].flatMap((y) => [
    { u: [l, m - 0.04], y },
    { u: [m + 0.04, r], y },
  ]);

  const door: Opening = { u: [LEFT + 0.24, l - 0.12], y: [floor, 2.94] };

  b.use(DARK);
  e.skin(
    [LEFT, RIGHT],
    [0.6, 3.3],
    0.02,
    [...panes, { ...door, y: [0.6, 2.94] }],
    -0.08
  );

  for (const hole of panes) pane(e, glass, hole, -0.03, CLEAR);

  // Tiles under the window, and along the step.
  b.use(DARK);
  e.skin(
    [LEFT, l - 0.08],
    [-0.6, 0.6],
    0.02,
    [{ u: door.u, y: [floor, 0.6] }],
    -0.08
  );
  tiled(e, [l - 0.08, RIGHT], [0.1, 0.6], 0.02, {
    paint: 0x585858,
    joint: 0x868686,
    size: [0.15, 0.1],
  });
  b.use(0x505050);
  e.block([LEFT + 0.2, RIGHT], [-0.7, 0.1], 0.08, 0);

  // The door stands open, folded back into the shop.
  b.use(0x5a5a5a);
  e.block([door.u[0], door.u[0] + 0.05], [floor, 2.1], -0.1, -0.86);
  b.use(DARK);
  e.block([door.u[0], door.u[1]], [2.12, 2.2], 0.02, -0.08);

  // Names across the glass.
  b.use(0xd0d0d0, 0x6c6c6c);

  for (const [text, u, y, size] of [
    ["TE ARO FISH", -2.18, 2.62, 0.24],
    ["SUPPLIES LTD.", -2.18, 2.29, 0.24],
    ["FISH", 0, 2.4, 0.34],
  ] as const)
    e.letters(text, [u, y, -0.02], size, { depth: 0, flat: true, weight: 0.2 });

  b.use(0xa8a8a8, 0x5a5a5a);
  e.letters("FISH & CHIPS", [-2.2, 1.86, -0.02], 0.18, {
    depth: 0,
    flat: true,
  });
  e.letters("BURGERS", [0.02, 1.86, -0.02], 0.18, { depth: 0, flat: true });
  b.use(0x3c3c3c);
  strip(e, [-0.98, -0.42], [1.42, 1.74], -0.06);
  b.use(0x808080, 0xe0e0e0);
  e.letters("OPEN", [-0.7, 1.6, -0.055], 0.09, { depth: 0, flat: true });
  e.letters("7 DAYS", [-0.7, 1.47, -0.055], 0.075, { depth: 0, flat: true });
  papers(e, [-3.12, -2.8], [0.96, 1.66], -0.05, 1, 5);
  papers(e, [-2.1, -1.2], [1.4, 1.66], -0.05, 2, 9);

  // The counter, the menu over it, the fridge, and the range at the back.
  b.use(0x8c8c8c, 0x5a5a5a);
  e.block([-3.1, 0], [floor, 1.05], -2.3, -2.9);
  b.use(0xc0c0c0, 0x9a9a9a);
  e.block([-3.1, 0], [1.05, 1.1], -2.24, -2.94);
  b.use(0x484848, 0x606060);
  e.block([-4, -2.9], [2, 2.72], -3, -3.06);
  b.use(0x808080, 0xc0c0c0);

  for (let i = 0; i < 2; i++)
    for (let k = 0; k < 5; k++)
      strip(
        e,
        [-3.92 + i * 0.52, -3.62 + i * 0.52 + 0.12 * roll(i * 7 + k)],
        [2.1 + k * 0.12, 2.135 + k * 0.12],
        -2.99
      );

  b.use(0x808080, 0xd8d8d8);
  e.block([0.24, 0.96], [floor, 2], -1.5, -2.2);

  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 6; i++) {
      const tone = Math.round(0x48 + 0x70 * roll(i * 5 + k * 31)) * 0x010101;
      b.use(tone, tone);
      const u = 0.29 + i * 0.105;
      strip(e, [u, u + 0.08], [0.3 + k * 0.4, 0.56 + k * 0.4], -1.495);
    }

  b.use(0xa8a8a8, 0x6c6c6c);
  e.block([-2.8, 0.2], [floor, 1.2], -4.8, -5.45);
  e.block([-2.6, 0], [2.1, 2.7], -4.7, -5.45);

  for (const u of [-2.7, -1.6, -0.5]) pendant(e, [u, 2.3, -1.4], 3.1);
}

/** A low clipped hedge along the footpath, with a bush grown up out of it. */
function hedge(e: Elevation) {
  const { b } = e;
  const steps = 18;

  /** Round it at a place along: from its foot in front over to its foot behind. */
  const ring = (i: number) => {
    const t = i / steps;
    const end = Math.min(t, 1 - t) < 0.02 ? 0.55 : 1;

    return Array.from({ length: 7 }, (_, k): Vec => {
      const angle = (k / 6) * Math.PI;
      const lump = (0.86 + 0.28 * roll(i * 31 + k * 7)) * end;

      return [
        -1.95 + t * 3.7,
        FOOT - 0.16 + Math.sin(angle) ** 0.6 * 0.52 * lump,
        3.42 + Math.cos(angle) * 0.4 * lump,
      ];
    });
  };

  for (let i = 0; i < steps; i++) {
    const [near, far] = [ring(i), ring(i + 1)];

    for (let k = 0; k < 6; k++) {
      b.use((0x4c + Math.round(0x18 * roll(i * 17 + k * 5))) * 0x010101);
      const out = Math.cos(((k + 0.5) / 6) * Math.PI);
      const up = Math.sin(((k + 0.5) / 6) * Math.PI);
      e.face([near[k], far[k], far[k + 1]], [0, up, out]);
      e.face([near[k], far[k + 1], near[k + 1]], [0, up, out]);
    }
  }

  // The bush: leaves about its middle, each its own way up.
  for (let i = 0; i < 130; i++) {
    const turn = roll(i * 7) * Math.PI * 2;
    const up = roll(i * 13);

    const out =
      (0.2 + 0.32 * Math.sin(up * Math.PI)) * (0.6 + 0.4 * roll(i * 3));

    const [u, y, v] = [
      -0.5 + Math.cos(turn) * out * 1.3,
      FOOT + 0.3 + up * 0.8,
      3.3 + Math.sin(turn) * out,
    ];

    const lean = roll(i * 23) * Math.PI;
    const [du, dv] = [Math.cos(lean) * 0.09, Math.sin(lean) * 0.09];
    const rise = 0.05 + 0.08 * roll(i * 29);
    b.use((0x50 + Math.round(0x24 * roll(i * 19))) * 0x010101);

    const leaf: Vec[] = [
      [u - du, y, v - dv],
      [u, y - rise, v],
      [u + du, y + rise * 0.4, v + dv],
      [u, y + rise, v],
    ];

    e.face(leaf, [-dv, 0.02, du]);
    e.face(leaf, [dv, -0.02, -du]);
  }
}

/** Boxes, the table under the verandah, and the hedge along the footpath. */
function footpath(e: Elevation) {
  const { b } = e;
  const [u, v] = [-1.6, 1.75];
  b.use(RED);

  // Boards along the table and its two seats, on crossed legs.
  for (let i = 0; i < 4; i++) {
    const at = v - 0.36 + i * 0.185;
    e.block([u - 0.92, u + 0.92], [FOOT + 0.7, FOOT + 0.74], at + 0.165, at);
  }

  for (const w of [v - 0.78, v + 0.56])
    e.block([u - 0.92, u + 0.92], [FOOT + 0.42, FOOT + 0.46], w + 0.24, w);

  for (const m of [u - 0.68, u + 0.68]) {
    e.block(
      [m - 0.02, m + 0.02],
      [FOOT + 0.34, FOOT + 0.42],
      v + 0.78,
      v - 0.76
    );

    for (const side of [-1, 1])
      bar(
        b,
        e.at([m + 0.05, FOOT, v + side * 0.6]),
        e.at([m + 0.05, FOOT + 0.7, v + side * 0.2]),
        0.035,
        [1, 0]
      );
  }

  hedge(e);

  // White pickets shut off the way down the side.
  b.use(0xd0d0d0);

  for (const [p, q] of [
    [
      [RIGHT + 0.04, -0.15],
      [2.86, -0.15],
    ],
    [
      [2.86, -0.15],
      [2.86, 3.3],
    ],
  ] satisfies [Span, Span][]) {
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.round(long / 0.135);
    const along = q[0] > p[0];

    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const u = p[0] + (q[0] - p[0]) * t;
      const v = p[1] + (q[1] - p[1]) * t;
      const top = FOOT + 1.12;

      const corners = (half: number, y: number): Vec =>
        along ? [u + half, y, v] : [u, y, v + half];

      for (const side of [-1, 1])
        e.face(
          [
            corners(-0.052, FOOT - 0.3),
            corners(0.052, FOOT - 0.3),
            corners(0.052, top),
            corners(-0.052, top),
          ],
          along ? [0, 0, side] : [side, 0, 0]
        );
    }

    for (const y of [FOOT + 0.3, FOOT + 0.85])
      bar(
        b,
        e.at([p[0], y, p[1] - 0.03]),
        e.at([q[0], y, q[1] - 0.03]),
        0.025,
        [1, 0]
      );
  }

  // A bin on two legs.
  b.use(0x464646);
  e.block([0.98, 1.42], [FOOT + 0.38, FOOT + 1.12], 3.5, 3.2);
  prop(e, [1.05, 3.34], [FOOT - 0.3, FOOT + 0.4], 0.025);
  prop(e, [1.35, 3.34], [FOOT - 0.3, FOOT + 0.4], 0.025);
}

function rest(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const eaves = slopeAt(GABLE, RIGHT) - 0.04;

  const walls = shopWalls(b, YAW, {
    left: LEFT,
    right: RIGHT,
    front: FRONT,
    back: BACK,
  });

  painted(walls.left, [-0.6, eaves], [BACK, 0], BOARDS, {
    seed: 61,
    every: 0.22,
  });
  painted(walls.right, [-0.7, eaves], [0, -BACK], BOARDS, {
    seed: 67,
    every: 0.22,
  });

  const turned = { ...GABLE, middle: -GABLE.middle };
  painted(
    walls.back,
    [-0.2, GABLE.top - 0.06],
    underGable(turned, [-RIGHT, -LEFT]),
    BOARDS,
    { seed: 71, every: 0.22 }
  );
  sash(walls.back, glass, { u: [1, 2.1], y: [4.7, 6] }, { paint: WHITE });

  for (const from of [2.6, 7.4]) {
    const y: Span = [4.1, 5.2];
    sash(walls.left, glass, { u: [-from - 0.8, -from], y }, { paint: WHITE });
  }

  sash(walls.right, glass, { u: [2.4, 3.2], y: [4.1, 5.2] }, { paint: WHITE });

  pitched(e, GABLE, BACK - 0.5, {
    paint: 0xb8b8b8,
    line: 0xa6a6a6,
    under: 0x6a6a6a,
    ribs: 0.3,
  });

  // The kitchen behind, under a lower roof.
  const kitchen = shopWalls(b, YAW, {
    left: -4.05,
    right: 0.95,
    front: FRONT,
    back: -14,
  });

  painted(kitchen.left, [-0.4, 2.75], [-14, BACK], BOARDS, { seed: 73 });
  painted(kitchen.right, [-0.4, 2.75], [-BACK, 14], BOARDS, { seed: 79 });
  painted(kitchen.back, [-0.2, 2.75], [-0.95, 4.05], BOARDS, { seed: 83 });
  sash(kitchen.back, glass, { u: [0.4, 1.5], y: [1.3, 2.3] }, { paint: WHITE });

  const lean: Span[] = [
    [BACK, 3.5],
    [-14.25, 2.8],
  ];

  b.use(0x6a6a6a);
  e.face(
    [
      [-4.2, lean[0][1], lean[0][0]],
      [1.1, lean[0][1], lean[0][0]],
      [1.1, lean[1][1], lean[1][0]],
      [-4.2, lean[1][1], lean[1][0]],
    ],
    [0, 1, 0]
  );
  b.use(0x5e5e5e);

  for (let i = 1; i < 17; i++) {
    const u = -4.2 + i * 0.312;
    e.face(
      [
        [u, 3.514, BACK],
        [u + 0.07, 3.514, BACK],
        [u + 0.07, 2.814, -14.25],
        [u, 2.814, -14.25],
      ],
      [0, 1, 0]
    );
  }

  b.use(0xb0b0b0);

  for (const [wall, from, to] of [
    [kitchen.left, -14.2, BACK],
    [kitchen.right, -BACK, 14.2],
  ] as const)
    wall.face(
      [
        [from, 2.6, 0.03],
        [to, 2.6, 0.03],
        [to, wall === kitchen.left ? 3.48 : 2.8, 0.03],
        [from, wall === kitchen.left ? 2.8 : 3.48, 0.03],
      ],
      [0, 0, 1]
    );

  porch(e);
}

/** The door upstairs, in a porch of its own at the top of an outside stair. */
function porch(e: Elevation) {
  const { b } = e;
  const [l, r] = [RIGHT, 2.25];
  const [back, front] = [-7.6, -5.1];
  const floor = 3.1;
  b.use(0xb6b6b6);
  e.block([l, r], [floor - 0.2, 5.5], front, back);
  e.face(
    [
      [l, floor - 0.2, back],
      [r, floor - 0.2, back],
      [r, 5.5, back],
      [l, 5.5, back],
    ],
    [0, 0, -1]
  );
  b.use(0xa8a8a8);
  e.block([l, r + 0.12], [5.5, 5.62], front + 0.12, back - 0.12);
  b.use(0x5a5a5a, 0x141414);
  strip(e, [l + 0.18, r - 0.18], [floor, 5.1], front + 0.02);
  b.use(0x9a9a9a);

  for (const [u, v] of [
    [r - 0.06, back + 0.06],
    [r - 0.06, front - 0.06],
  ])
    prop(e, [u, v], [-0.6, floor - 0.2], 0.05);

  // Down it goes towards the street.
  const steps = 15;
  const landing = front + 0.9;
  e.block([l, r - 0.1], [floor - 0.08, floor], landing, front);

  for (let i = 0; i < steps; i++) {
    const y = floor - ((i + 1) * (floor - FOOT)) / (steps + 1);
    const v = landing + i * 0.235;
    b.use(0x8e8e8e);
    e.block([l + 0.02, r - 0.12], [y - 0.04, y], v + 0.26, v);
  }

  const end = landing + steps * 0.235;
  b.use(0xa8a8a8);

  for (const u of [l + 0.02, r - 0.12]) {
    bar(
      b,
      e.at([u, floor - 0.1, landing]),
      e.at([u, FOOT - 0.05, end]),
      0.05,
      [1, 0]
    );
  }

  rod(
    e,
    [r - 0.12, floor + 0.95, front],
    [r - 0.12, floor + 0.95, landing],
    0.03
  );
  rod(e, [r - 0.12, floor + 0.95, landing], [r - 0.12, FOOT + 0.95, end], 0.03);

  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const y = floor + (FOOT - floor) * t;
    const v = landing + (end - landing) * t;
    rod(e, [r - 0.12, y - 0.1, v], [r - 0.12, y + 0.95, v], 0.022);
  }
}

export const aroFish: Civic = {
  id: "aro-fish",
  name: "Te Aro Fish Supplies",
  osm: 645740614,
  site: [1747948.1, 5426928.9, 31.8],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const { front } = shopWalls(b, YAW, {
      left: LEFT,
      right: RIGHT,
      front: FRONT,
      back: BACK,
    });

    upstairs(front, glass);
    verandah(front);
    shopfront(front, glass);
    footpath(front);
    rest(b, front, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

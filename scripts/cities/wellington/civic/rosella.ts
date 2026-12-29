import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { barges, type Gable, slopeAt, strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import { CLEAR, finial, pane, pendant, room } from "./havanaBar";
import { PaneBuilder } from "./shapes";
import {
  cheek,
  hanging,
  hipped,
  iron,
  painted,
  prop,
  sash,
  setting,
  shopWalls,
  tiled,
  underGable,
} from "./shopParts";
import type { Civic } from "./types";

// Rosella, at 18 Majoribanks Street: a timber shop of 1886 with its date in
// the pediment over the upstairs window, and a verandah of curved iron.
//
// The front's off a square-on photo in Broadsheet (2020s), measured against
// the council's survey, which gave the roofs too.
//
// Guessed: the door, which the photo cuts off, the room behind the window, the
// hanging sign's place, and the sides' and the back's windows.

const BOARDS = 0xbe;
const SIDE = 0x56;
const WHITE = 0xd8d8d8;
const RED = 0x545454;
const DARK = 0x3c3c3c;

const [LEFT, RIGHT] = [-2, 3.4];
const BACK = -13.6;

const GABLE: Gable = {
  middle: 0.7,
  top: 8.4,
  pitch: 0.587,
  reach: 3.08,
  out: 0.42,
};

const ROOF = { paint: 0xa6a6a6, line: 0x949494, edge: 0xc4c4c4 };

/** The verandah's iron, out and up from the wall. */
const CURVE: Span[] = [
  [0, 3.4],
  [0.95, 3.36],
  [1.7, 3.22],
  [2.3, 2.98],
  [2.7, 2.68],
  [2.9, 2.32],
];

function upstairs(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  painted(
    e,
    [2.4, GABLE.top - 0.06],
    underGable(GABLE, [LEFT, RIGHT]),
    BOARDS,
    {
      seed: 11,
    }
  );

  // Three sashes in one frame, the middle one wide.
  b.use(WHITE);
  strip(e, [-0.5, 1.94], [4.4, 6.72], 0.05);

  for (const [u, across] of [
    [[-0.28, 0.08], 1],
    [[0.26, 1.18], 2],
    [[1.36, 1.72], 1],
  ] as const)
    sash(
      e,
      glass,
      { u, y: [4.52, 6.4] },
      { paint: WHITE, wide: 0.08, out: 0.1, across, sill: 0.03 }
    );

  b.use(WHITE);
  e.block([-0.56, 2], [4.26, 4.42], 0.17);
  e.block([-0.5, 1.94], [6.66, 6.78], 0.15);
  e.shape(
    [
      [-0.5, 6.78],
      [1.94, 6.78],
      [0.72, 7.5],
    ],
    0.08
  );
  e.band(
    [
      [-0.56, 6.78],
      [0.72, 7.5],
      [2, 6.78],
    ],
    0.09,
    0.16
  );
  b.use(0x5e5e5e);
  e.letters("1886", [0.72, 6.86, 0.085], 0.27, {
    depth: 0.004,
    weight: 0.2,
    flat: true,
  });

  b.use(WHITE);

  for (const [l, r] of [
    [LEFT - 0.04, LEFT + 0.2],
    [RIGHT - 0.2, RIGHT + 0.04],
  ])
    e.block([l, r], [3.3, slopeAt(GABLE, l < 0 ? l : r) - 0.12], 0.05);

  barges(e, GABLE, { wide: 0.2, paint: WHITE, edge: 0xc4c4c4, back: 0.02 });
  finial(e, GABLE.middle, GABLE.out - 0.02, [8.2, 8.62, 9.15], 0.045);
}

function verandah(e: Elevation) {
  const { b } = e;
  const span: Span = [LEFT - 0.02, RIGHT + 0.02];
  iron(e, span, CURVE, { paint: RED, rib: 0x626262, under: 0x8a8a8a });
  b.use(0x4c4c4c);
  cheek(e, span[0], CURVE, 2.32, -1);
  cheek(e, span[1], CURVE, 2.32, 1);
  b.use(RED);
  e.block([span[0], span[1]], [2.16, 2.36], 2.95, 2.86);
  b.use(WHITE);
  e.block([0.1, 1.32], [2.14, 2.32], 2.98, 2.95);

  for (const u of [LEFT + 0.18, RIGHT - 0.2]) {
    b.use(WHITE);
    prop(e, [u, 2.76], [-0.56, 2.2], 0.09);
    e.block([u - 0.12, u + 0.12], [-0.56, -0.44], 2.88, 2.64);
    b.use(0x7a7a7a);
    prop(e, [u, 2.76], [-1.1, -0.56], 0.09);
  }

  // The lamp under it, and the sign.
  b.use(0x808080, 0xffffff);
  e.block([0.9, 1.1], [2.06, 2.12], 1.5, 1.3);
  b.use(DARK);
  e.block([-0.72, -0.68], [2.2, 3], 1.42, 1.38);
  b.use(0x808080, 0xe8e8e8);

  for (const face of hanging(e, -0.7, [1.05, 1.75], [1.62, 2.22], 0.07)) {
    b.use(DARK, 0x101010);
    face.letters("Rosella", [0.35, 1.7, 0.004], 0.13, {
      depth: 0,
      flat: true,
      weight: 0.16,
    });

    // The parrot, in a few strokes.
    for (const line of [
      [
        [0.27, 1.92],
        [0.31, 2.06],
        [0.4, 2.13],
        [0.46, 2.06],
      ],
      [
        [0.46, 2.06],
        [0.42, 1.96],
        [0.3, 1.88],
        [0.2, 1.87],
      ],
    ])
      face.band(
        line.map(([u, y]): Span => [u, y]),
        0.018,
        0.006
      );

    b.use(0x808080, 0xe8e8e8);
  }
}

function shopfront(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [floor, head] = [-0.1, 2.1];

  room(e, [-0.5, 3.3], [floor, 2.5], [-5, -0.08], {
    wall: 0x8c8c8c,
    glow: 0x74,
  });

  const holes: Opening[] = [
    { u: [-0.07, 0.86], y: [0.68, 2.04] },
    { u: [0.94, 1.85], y: [0.68, 2.04] },
    { u: [1.94, 2.86], y: [0.68, 2.04] },
  ];

  const door: Opening = { u: [LEFT + 0.2, -0.72], y: [-0.2, head + 0.1] };

  b.use(WHITE);
  e.skin([LEFT, RIGHT], [-1.3, 2.4], 0.02, [...holes, door], -0.06);

  for (const [i, hole] of holes.entries()) {
    pane(e, glass, hole, -0.02, CLEAR);
    b.use(i === 1 ? 0xa8a8a8 : DARK);
    e.surround({ u: hole.u, y: hole.y }, 0.03, 0.03, 0.02);
  }

  // Dark tiles laid as bricks, between white boards.
  tiled(e, [-0.44, 3.18], [-0.02, 0.56], 0.03, {
    paint: 0x404040,
    joint: 0x585858,
    size: [0.24, 0.072],
  });
  b.use(WHITE);
  e.block([-0.6, RIGHT], [0.56, 0.66], 0.08, 0.02);
  e.block([-0.6, -0.44], [-1.2, 0.56], 0.05, 0.02);
  e.block([3.18, RIGHT], [-1.2, 2.3], 0.05, 0.02);
  e.block([-0.6, RIGHT], [-0.1, -0.02], 0.05, 0.02);
  b.use(0x6a6a6a);
  strip(e, [0.32, 0.54], [-0.3, -0.18], 0.028);
  strip(e, [2.1, 2.32], [-0.3, -0.18], 0.028);

  // The door's in a porch, up two steps.
  const [l, r] = door.u;
  const deep = -1.05;
  b.use(0x5a5a5a);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, -0.2, deep],
        [u, -0.2, 0],
        [u, head + 0.1, 0],
        [u, head + 0.1, deep],
      ],
      [side, 0, 0]
    );

  b.use(0x484848);
  e.block([l, r], [-1.1, -0.2], 0.02, deep);
  e.block([l, r], [-1.1, -0.38], 0.34, 0.02);
  b.use(DARK, 0x1c1c1c);
  strip(e, [l, r], [-0.2, head + 0.1], deep + 0.01);

  const light: Opening = { u: [l + 0.22, r - 0.18], y: [0.6, 1.8] };
  b.use(0x606060, 0x8c8c8c);
  strip(e, light.u, light.y, deep + 0.02);
  pane(e, glass, light, deep + 0.05, CLEAR);

  // Tables along the window, a bench at the back, and lamps.
  for (const u of [0.4, 1.7, 2.75]) setting(e, [u, -0.75], floor);

  setting(e, [1.1, -2.6], floor);
  setting(e, [2.5, -2.6], floor);
  b.use(0x4a4a4a, 0x181818);
  e.block([-0.4, 3.2], [floor, 0.85], -4.4, -4.9);
  b.use(0xa0a0a0, 0x707070);
  e.block([0.4, 1.3], [1.2, 1.9], -4.94, -5);
  e.block([1.7, 2.3], [1.25, 1.85], -4.94, -5);
  pendant(e, [2.35, 1.78, -0.9], 2.5);
  pendant(e, [2.8, 1.8, -2.4], 2.5);
  pendant(e, [0.6, 1.8, -2.4], 2.5);
}

function sides(
  walls: ReturnType<typeof shopWalls>,
  b: ModelBuilder,
  glass: PaneBuilder
) {
  const { left, right, back } = walls;
  const eaves = slopeAt(GABLE, RIGHT) - 0.06;

  // Along the lane to Ortega's, and by the house at number 20.
  painted(right, [-1.4, eaves], [0, -BACK], SIDE, { seed: 23, every: 0.24 });
  painted(left, [-1.2, eaves], [BACK, 0], 0xa2, { seed: 31, every: 0.24 });

  for (const from of [3.4, 7.2, 10.6]) {
    sash(
      right,
      glass,
      { u: [from, from + 0.85], y: [4.5, 6] },
      { paint: 0x8a8a8a }
    );
    sash(
      left,
      glass,
      { u: [-from - 0.85, -from], y: [4.5, 6] },
      { paint: WHITE, glow: 0x50 }
    );
  }

  // The meters, and a downpipe.
  b.use(0xa8a8a8);
  right.block([0.16, 0.42], [1.7, 2.35], 0.16);
  b.use(0x5a5a5a);
  strip(right, [0.22, 0.34], [1.84, 1.98], 0.163);
  b.use(0xc4c4c4);
  right.block([0.04, 0.12], [-1.2, eaves], 0.1);

  // The back, and the narrower part behind it.
  painted(back, [-0.6, 6.4], [-RIGHT, -LEFT], 0xa2, { seed: 43, every: 0.24 });
}

/** The lower wing at the back, under its own hipped roof. */
function wing(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const [l, r] = [-1.9, 1.65];
  const end = -17.2;

  const walls = shopWalls(b, 294, {
    left: l,
    right: r,
    front: 11.5,
    back: end,
  });

  painted(walls.left, [-0.6, 6.45], [end, BACK], 0xa2, {
    seed: 47,
    every: 0.24,
  });
  painted(walls.right, [-0.6, 6.45], [-BACK, -end], 0xa2, {
    seed: 53,
    every: 0.24,
  });
  painted(walls.back, [-0.6, 6.45], [-r, -l], 0xa2, { seed: 59, every: 0.24 });
  sash(walls.back, glass, { u: [-0.6, 0.4], y: [4.4, 5.7] }, { paint: WHITE });
  sash(walls.back, glass, { u: [0.7, 1.4], y: [1.6, 2.7] }, { paint: WHITE });
  hipped(
    e,
    { middle: -0.12, top: 7.6, pitch: 0.48, reach: 2.2 },
    [-16, -12.4],
    [end - 0.4, -12.4],
    ROOF
  );
}

export const rosella: Civic = {
  id: "rosella",
  name: "Rosella",
  osm: 885295433,
  site: [1749444, 5427015.8, 5.7],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const walls = shopWalls(b, 294, {
      left: LEFT,
      right: RIGHT,
      front: 11.5,
      back: BACK,
    });

    const { front } = walls;

    upstairs(front, glass);
    verandah(front);
    shopfront(front, glass);
    sides(walls, b, glass);
    hipped(front, GABLE, [-11.3, GABLE.out], [BACK - 0.4, GABLE.out], ROOF);
    wing(b, front, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

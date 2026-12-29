import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import type { Elevation, Span } from "./elevation";
import { chimney, panelled } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import {
  bracketed,
  casement,
  dormer,
  downpipe,
  gableEnd,
  gutter,
  lines,
  sheer,
} from "./suburbParts";
import type { Civic } from "./types";

// Crofton, at 21 Kenya Street, built in 1857 for William Fox: a big cream
// house of steep gables and little dormers under grey iron, with a tall brick
// chimney, a verandah along its front and a gabled gate at the end of its path.
//
// All of it is modelled. Its plan, its roofs and the windows of every side but
// the front are off the council's survey of 2022. The front, its square bay,
// its verandah and the gate are off Vivienne Morrell's photo on Heritage New
// Zealand's list (2012), and the chimney's off Arnhemcr's on Wikimedia Commons
// (2025).
//
// Guessed: just where the doors are along the verandah, and the walls deep
// under the one at the back.

const CREAM = 0xb6b6b6;
const JOINT = 0x8c8c8c;
const WHITE = 0xcccccc;
const IRON = 0x848484;
const RIB = 0x747474;
const PALE = { paint: 0x9c9c9c, line: 0x8c8c8c };
const BRICK = 0x646464;
const FLOOR = 0x787878;
const INNER = 0x8c8c8c;

const BOARDS = { wall: CREAM, joint: JOINT, trim: WHITE, every: 0.2 };

const SHEET = {
  paint: IRON,
  line: RIB,
  ribs: 0.3,
  under: 0xb0b0b0,
  thick: 0.08,
};

const FRAME = { paint: WHITE, wide: 0.1 };
const PAIR = { ...FRAME, lights: 2, bars: [0.5] };

const LOW = -1.4;

type Lines = ReturnType<typeof lines>;

/** The range with the tall gable to the garden, and the one across behind it. */
function ranges(house: Lines, b: ModelBuilder, glass: PaneBuilder) {
  const { roof, wall, on } = house;
  const top = 8.68;

  for (const edge of [-8.24, -2.08])
    roof(
      [
        [-5.16, -8.62, top],
        [edge, -8.62, 4.5],
        [edge, 1.9, 4.5],
        [-5.16, 1.9, top],
      ],
      SHEET
    );

  for (const [edge, y] of [
    [-5.42, 4.52],
    [0.5, 4.6],
  ])
    roof(
      [
        [-5, -2.35, 8.4],
        [-2.15, edge, y],
        [6.95, edge, y],
        [6.95, -2.35, 8.4],
      ],
      SHEET
    );

  const front = wall([-2.3, -8.42], [-8, -8.42]);

  const tall = {
    foot: LOW,
    eave: 4.5,
    top,
    reach: 3.08,
    edge: RIB,
    barge: 0.24,
  };

  gableEnd(front, [2.3, 8], { ...tall, middle: 5.16 }, BOARDS);
  casement(front, glass, { u: [4.5, 5.82], y: [5.15, 6.7] }, PAIR);
  bay(house, glass);

  const back = wall([-8, 1.74], [-2.3, 1.74]);
  gableEnd(back, [-8, -2.3], { ...tall, middle: -5.16 }, BOARDS);
  casement(back, glass, { u: [-5.78, -4.54], y: [5.35, 6.75] }, PAIR);

  const east = wall([6.76, 0.3], [6.76, -5.2]);
  gableEnd(
    east,
    [-0.3, 5.2],
    { foot: LOW, eave: 4.55, top: 8.4, middle: 2.35, reach: 3, edge: RIB },
    BOARDS
  );
  casement(east, glass, { u: [1.7, 3], y: [5.05, 6.5] }, PAIR);

  const west = wall([-8, -8.42], [-8, 1.74]);
  sheer(west, [-8.42, 1.74], [LOW, 4.6], BOARDS);
  gutter(west, [-8.62, 1.9], 4.5, 0.32);
  downpipe(west, -8.2, [-0.6, 4.4]);
  sheer(wall([-2.3, -5.1], [-2.3, -8.42]), [5.1, 8.42], [LOW, 4.6], BOARDS);
  sheer(wall([-2.3, 0.34], [6.76, 0.34]), [-2.3, 6.76], [2.4, 4.7], BOARDS);
  sheer(wall([-2.3, 1.74], [-2.3, 0.3]), [-1.74, -0.3], [2.4, 4.6], BOARDS);

  // The chimney stands clear of the wall, on a wide foot.
  b.use(BRICK);
  west.block([-6.05, -4.45], [LOW, 2.3], 0.7);
  west.moulding(
    [-6.05, -4.45],
    [
      [0, 2.3],
      [0.7, 2.3],
      [0.5, 2.62],
      [0, 2.62],
    ]
  );
  chimney(b, (m, n) => on(-8.17 + m * 0.36, -5.12 + n * 0.42), [2.4, 7.15], {
    brick: BRICK,
    pot: 0x4c4c4c,
  });

  tents(house, glass);
}

/** The square bay in the front, with its own flat roof. */
function bay({ roof, wall }: Lines, glass: PaneBuilder) {
  roof(
    [
      [-3.42, -9.3, 3.72],
      [-6.88, -9.3, 3.72],
      [-6.88, -8.42, 3.9],
      [-3.42, -8.42, 3.9],
    ],
    { ...SHEET, ...PALE, thick: 0.14, under: WHITE }
  );

  const e = wall([-3.6, -9.12], [-6.7, -9.12]);
  sheer(e, [3.6, 6.7], [LOW, 3.66], BOARDS);
  e.b.use(WHITE);
  strip(e, [3.86, 6.44], [0.86, 3.32], 0.03);

  for (const [u, split] of [
    [[4, 4.52], 1],
    [[4.7, 5.6], 2],
    [[5.78, 6.3], 1],
  ] as const)
    casement(
      e,
      glass,
      { u, y: [1, 3.12] },
      {
        ...FRAME,
        wide: 0.09,
        lights: 1,
        split,
        bars: [0.25, 0.5, 0.75],
        glow: 0x84,
      }
    );

  e.b.use(WHITE);
  e.block([3.8, 6.5], [0.78, 0.9], 0.18);

  for (const [side, u] of [
    [wall([-6.7, -9.12], [-6.7, -8.42]), [-9.12, -8.42]],
    [wall([-3.6, -8.42], [-3.6, -9.12]), [8.42, 9.12]],
  ] satisfies [Elevation, Span][])
    sheer(side, u, [LOW, 3.7], { ...BOARDS, corner: 0 });
}

/** The dormers: three little gables, and a flat one. */
function tents({ roof, wall }: Lines, glass: PaneBuilder) {
  const front = wall([5, -4.72], [2, -4.72]);
  dormer(
    front,
    { middle: -3.62, half: 1.3, foot: 5.5, top: 7.6, back: 1.9 },
    BOARDS,
    SHEET
  );
  casement(
    front,
    glass,
    { u: [-4.02, -3.22], y: [5.62, 6.55] },
    {
      ...FRAME,
      lights: 2,
    }
  );

  const west = wall([-7.62, -3], [-7.62, 0]);
  dormer(
    west,
    { middle: -1.45, half: 1.34, foot: 5.62, top: 7.72, back: 1.8 },
    BOARDS,
    SHEET
  );
  casement(
    west,
    glass,
    { u: [-1.86, -1.04], y: [5.78, 6.66] },
    {
      ...FRAME,
      lights: 2,
      bars: [0.5],
    }
  );

  const south = wall([-2.7, 0.24], [0.8, 0.24]);
  dormer(
    south,
    { middle: -1, half: 1.76, foot: 5, top: 7.56, back: 2 },
    BOARDS,
    SHEET
  );
  casement(
    south,
    glass,
    { u: [-1.3, -0.7], y: [5.7, 6.9] },
    {
      ...FRAME,
      lights: 1,
      split: 2,
      bars: [0.33, 0.66],
    }
  );

  // The flat one, beside the kitchen's roof.
  roof(
    [
      [4.3, 0.34, 6.62],
      [6.24, 0.34, 6.62],
      [6.24, -1.35, 6.94],
      [4.3, -1.35, 6.94],
    ],
    SHEET
  );

  const flat = wall([4.45, 0.2], [6.1, 0.2]);
  sheer(flat, [4.45, 6.1], [4.7, 6.6], { ...BOARDS, every: 0 });
  casement(
    flat,
    glass,
    { u: [4.68, 5.88], y: [5.42, 6.4] },
    {
      ...FRAME,
      lights: 2,
    }
  );
  flat.b.use(CREAM);

  for (const [u, side] of [
    [4.45, -1],
    [6.1, 1],
  ])
    flat.face(
      [
        [u, 4.8, 0],
        [u, 6.6, 0],
        [u, 6.88, -1.5],
      ],
      [side, 0, 0]
    );
}

/** The verandah along the front and down the side. */
function verandah(house: Lines, b: ModelBuilder, glass: PaneBuilder) {
  const { roof, wall } = house;
  const look = { ...SHEET, ...PALE, under: 0xc0c0c0 };
  const [edge, high] = [2.86, 4.02];
  roof(
    [
      [-2.3, -6.72, edge],
      [8.36, -6.72, edge],
      [6.76, -5.1, high],
      [-2.3, -5.1, high],
    ],
    look
  );
  roof(
    [
      [8.36, -6.72, edge],
      [8.36, 2.36, edge],
      [6.76, 2.36, high],
      [6.76, -5.1, high],
    ],
    look
  );

  // Its boarded floor, on brick.
  const front = wall([8.2, -6.56], [-2.3, -6.56]);
  const side = wall([8.2, 2.3], [8.2, -6.56]);

  for (const [e, u] of [
    [front, [-8.2, 2.3]],
    [side, [-2.3, 6.56]],
  ] satisfies [Elevation, Span][]) {
    b.use(FLOOR);
    e.block(u, [0.42, 0.55], 0.06, -1.6);
    b.use(BRICK);
    strip(e, u, [LOW, 0.42], 0);
    b.use(WHITE);
    e.block([u[0] - 0.1, u[1] + 0.1], [edge - 0.2, edge - 0.02], 0.14, 0.02);
  }

  b.use(WHITE);

  for (const [u, ways] of [
    [-8.1, [1]],
    [-7.68, [-1, 1]],
    [-3.86, [-1]],
    [-3.38, [1]],
    [-1.3, [-1]],
    [-0.84, [1]],
    [1.72, [-1]],
    [2.2, []],
  ] satisfies [number, (-1 | 1)[]][])
    bracketed(front, [u, -0.08], [0.5, edge - 0.18], ways);

  for (const u of [-2.2, -1.75, 1.2, 1.65, 4.4, 4.85])
    bracketed(side, [u, -0.08], [0.5, edge - 0.18], [u % 1 > 0.5 ? 1 : -1]);

  // What's behind it.
  const inner = wall([6.76, -5.1], [-2.3, -5.1]);
  sheer(inner, [-6.76, 2.3], [LOW, 4.6], BOARDS);
  gutter(inner, [-6.95, 2.14], 4.52, 0.36);

  for (const u of [-5.7, -3.05])
    casement(
      inner,
      glass,
      { u: [u, u + 1.1], y: [0.56, 2.62] },
      {
        ...FRAME,
        lights: 2,
        bars: [0.3, 0.55, 0.78],
        sill: 0,
        glow: 0x84,
      }
    );

  casement(inner, glass, { u: [-0.35, 0.45], y: [1.1, 2.6] }, PAIR);
  panelled(inner, [1.05, 1.95], [0.56, 2.6], {
    door: 0x585858,
    panel: 0x686868,
    trim: WHITE,
  });

  const east = wall([6.76, 0.3], [6.76, -5.2]);

  for (const u of [0.6, 3.1])
    casement(east, glass, { u: [u, u + 1], y: [1.05, 2.6] }, PAIR);

  // The little back entry where it ends.
  sheer(wall([6.77, 2.26], [6.77, 0.3]), [-2.26, -0.3], [LOW, 3.98], BOARDS);
  roof(
    [
      [5.9, 0.4, 3.62],
      [5.9, 2.36, 3.62],
      [6.78, 2.36, 4.02],
      [6.78, 0.4, 4.02],
    ],
    look
  );

  const end = wall([6, 2.26], [8.2, 2.26]);
  sheer(end, [6, 6.78], [LOW, 3.6], BOARDS);
  end.face(
    [
      [6.78, LOW, -0.1],
      [8.2, LOW, -0.1],
      [8.2, 2.9, -0.1],
      [6.78, 3.94, -0.1],
    ],
    [0, 0, -1]
  );
  casement(end, glass, { u: [7, 8.05], y: [1, 2.5] }, { ...PAIR, lights: 3 });
  b.use(CREAM);
  strip(end, [6.78, 8.2], [LOW, 0.95], 0);
  strip(end, [6.78, 8.2], [2.56, 2.86], 0);
  end.face(
    [
      [6.78, 2.86, 0],
      [8.3, 2.86, 0],
      [6.78, 3.98, 0],
    ],
    [0, 0, 1]
  );
}

/** The kitchen's wing, and the glazed room at the end of it. */
function kitchen(house: Lines, b: ModelBuilder, glass: PaneBuilder) {
  const { roof, wall, at } = house;

  for (const edge of [0.62, 6.18])
    roof(
      [
        [3.4, -1.1, 6.18],
        [edge, 0.5, 3.7],
        [edge, 8.62, 3.7],
        [3.4, 8.62, 6.18],
      ],
      SHEET
    );

  roof(
    [
      [6.14, 3.7, 5.3],
      [6.14, 6, 5.3],
      [3.5, 6, 5.92],
      [3.5, 3.7, 5.92],
    ],
    SHEET
  );

  const east = wall([6, 8.44], [6, 0.34]);
  sheer(east, [-8.44, -0.34], [LOW, 3.8], BOARDS);
  gutter(east, [-8.6, -2.3], 3.72, 0.28);
  casement(
    east,
    glass,
    { u: [-6.95, -6.35], y: [1.4, 2.35] },
    {
      ...FRAME,
      lights: 1,
    }
  );
  casement(
    east,
    glass,
    { u: [-4.6, -3.1], y: [1.35, 2.7] },
    {
      ...PAIR,
      lights: 3,
    }
  );
  sheer(east, [-5.88, -3.82], [3.7, 5.28], { ...BOARDS, every: 0 });
  b.use(CREAM);

  for (const [e, way] of [
    [wall([3.4, 5.88], [6, 5.88]), 1],
    [wall([6, 3.82], [3.4, 3.82]), -1],
  ] satisfies [Elevation, number][])
    e.face(
      [
        [way * 6, 3.8, 0],
        [way * 6, 5.32, 0],
        [way * 3.74, 5.86, 0],
      ],
      [0, 0, 1]
    );

  casement(
    east,
    glass,
    { u: [-5.6, -4.1], y: [4.3, 5.1] },
    {
      ...FRAME,
      lights: 2,
    }
  );

  const west = wall([0.82, 0.34], [0.82, 8.44]);
  sheer(west, [0.34, 8.44], [LOW, 3.8], BOARDS);
  gutter(west, [1.8, 8.6], 3.72, 0.28);
  casement(west, glass, { u: [4.4, 5.9], y: [1.35, 2.7] }, PAIR);

  const south = wall([0.82, 8.44], [6, 8.44]);
  gableEnd(
    south,
    [0.82, 6],
    { foot: LOW, eave: 3.7, top: 6.18, middle: 3.4, reach: 2.78, edge: RIB },
    BOARDS
  );
  casement(
    south,
    glass,
    { u: [2.84, 3.96], y: [4.68, 5.44] },
    {
      ...FRAME,
      lights: 2,
      split: 2,
    }
  );

  // The glazed room, with white rafters over its glass.
  const [l, r, far] = [1.2, 5.84, 11.3];
  b.use(0x606060, 0x484848);
  b.polygon(at(3.4, 9.8, 0), [
    at(l, 8.44, 3.26),
    at(r, 8.44, 3.26),
    at(r, far + 0.1, 2.8),
    at(l, far + 0.1, 2.8),
  ]);
  b.use(WHITE);

  for (let i = 0; i <= 7; i++) {
    const east2 = l + 0.04 + ((r - l - 0.08) * i) / 7;
    b.loft(
      [
        [8.44, 3.26],
        [far + 0.12, 2.8],
      ].map(([south2, y]) => [
        at(east2 - 0.045, south2, y),
        at(east2 + 0.045, south2, y),
        at(east2 + 0.045, south2, y + 0.1),
        at(east2 - 0.045, south2, y + 0.1),
      ])
    );
  }

  for (const [e, u, lights] of [
    [wall([l, far], [r, far]), [l, r], 6],
    [wall([r, far], [r, 8.44]), [-far, -8.44], 4],
    [wall([l, 8.44], [l, far]), [8.44, far], 4],
  ] satisfies [Elevation, Span, number][]) {
    sheer(e, u, [LOW, 0.75], BOARDS);
    casement(
      e,
      glass,
      { u: [u[0] + 0.12, u[1] - 0.12], y: [0.82, 2.72] },
      {
        ...FRAME,
        wide: 0.12,
        lights,
        bars: [0.7],
        glow: 0x8c,
      }
    );
    b.use(WHITE);
    e.block(u, [2.7, 2.9], 0.06);

    if (u[0] < 0 || u[0] > 2)
      e.face(
        u[0] < 0
          ? [
              [u[0], 2.8, 0],
              [u[1], 2.8, 0],
              [u[1], 3.3, 0],
            ]
          : [
              [u[0], 2.8, 0],
              [u[1], 2.8, 0],
              [u[0], 3.3, 0],
            ],
        [0, 0, 1]
      );
  }
}

/** The low wing at the back, its roof out over a verandah round two sides. */
function wing(house: Lines, b: ModelBuilder, glass: PaneBuilder) {
  const { roof, wall } = house;
  const [w, e, s, y] = [-9.24, 0.5, 9.86, 2.28];

  const peaks = [
    [-4.05, 4.65, 4.84],
    [-3.2, 4.65, 4.84],
  ] satisfies [number, number, number][];

  roof([[w, s, y], [e, s, y], peaks[1], peaks[0]], SHEET);
  roof([[e, s, y], [e, 1.6, y], [-0.2, 1.6, 2.72], peaks[1]], SHEET);
  roof(
    [[w, s, y], peaks[0], [-7.98, 0.7, 2.9], [-7.98, -2.5, 2.9], [w, -2.5, y]],
    SHEET
  );
  roof([peaks[0], peaks[1], [-0.2, 1.6, 2.72], [-7.2, 1.6, 2.72]], SHEET);

  // Over the rooms along the west it's steeper, and paler.
  const steep = { ...SHEET, ...PALE };
  roof(
    [
      [w, -2.5, y + 0.03],
      [w, 1.5, y + 0.03],
      [-7.98, 1.5, 3.4],
      [-7.98, -1.3, 3.4],
    ],
    steep
  );
  roof(
    [
      [w, -2.5, y + 0.03],
      [-7.98, -1.3, 3.4],
      [-7.98, -2.5, y + 0.03],
    ],
    steep
  );

  // Two skylights.
  for (const [x, z, tone] of [
    [-5.1, 7.3, 0x404040],
    [-1.55, 3.6, 0x484848],
  ]) {
    const height = (over: number, along: number) =>
      z > 5
        ? 4.84 - ((z + along - 4.65) * 2.56) / 5.21
        : 4.84 - ((x + over + 3.2) * 2.56) / 3.7;

    for (const [half, up, paint] of [
      [0.52, 0.07, 0xb0b0b0],
      [0.42, 0.09, tone],
    ]) {
      b.use(paint, half > 0.5 ? 0 : 0x505050);
      b.polygon(
        house.at(x, z, 0),
        [
          [-half, -half],
          [half, -half],
          [half, half],
          [-half, half],
        ].map(([m, n]) => house.at(x + m, z + n, height(m, n) + up))
      );
    }
  }

  // The rooms along the west, then the verandah's floor and its posts.
  const rooms = wall([-9.06, -2.36], [-9.06, 1.7]);
  sheer(rooms, [-2.36, 1.7], [LOW, 2.3], BOARDS);

  for (const u of [-1.35, -0.3, 0.75])
    casement(
      rooms,
      glass,
      { u: [u, u + 0.62], y: [1.3, 2.02] },
      {
        ...FRAME,
        lights: 1,
        split: 2,
      }
    );

  sheer(wall([-8, -2.36], [-9.06, -2.36]), [8, 9.06], [LOW, 2.5], BOARDS);
  sheer(wall([-9.06, 1.7], [-7.1, 1.7]), [-9.06, -7.1], [LOW, 2.4], BOARDS);

  const west = wall([-9.06, 1.7], [-9.06, 9.66]);
  const south = wall([-9.06, 9.66], [-1.7, 9.66]);

  for (const [side, u] of [
    [west, [1.7, 9.66]],
    [south, [-9.06, -1.7]],
  ] satisfies [Elevation, Span][]) {
    b.use(FLOOR);
    side.block(u, [0.16, 0.3], 0.04, -2);
    b.use(0x707070);
    strip(side, u, [LOW, 0.16], 0);
    b.use(WHITE);
    side.block(u, [2.1, 2.24], 0.04, -0.06);
  }

  for (const [side, places] of [
    [west, [4.05, 6.5, 9.56]],
    [south, [-6.6, -4.2, -1.76]],
  ] satisfies [Elevation, number[]][]) {
    b.use(WHITE);

    for (const u of places)
      bracketed(side, [u, -0.06], [0.2, 2.14], [-1, 1], 0.055);
  }

  const shade = { ...BOARDS, wall: INNER, joint: 0x747474 };
  const inWest = wall([-7.1, 1.7], [-7.1, 7.7]);
  const inSouth = wall([-7.1, 7.7], [-1.7, 7.7]);
  sheer(inWest, [1.7, 7.7], [LOW, 2.7], shade);
  sheer(inSouth, [-7.1, -1.7], [LOW, 2.7], shade);

  for (const [side, u] of [
    [inWest, 3.6],
    [inWest, 5.6],
    [inSouth, -5.9],
    [inSouth, -3.6],
  ] satisfies [Elevation, number][])
    casement(
      side,
      glass,
      { u: [u, u + 1.3], y: [0.34, 2.1] },
      {
        ...FRAME,
        lights: 2,
        bars: [0.33, 0.66],
        sill: 0,
        glow: 0x80,
      }
    );

  // Its closed end, by the kitchen.
  const room = wall([-1.7, 9.66], [0.3, 9.66]);
  sheer(room, [-1.7, 0.3], [LOW, 2.3], BOARDS);
  casement(room, glass, { u: [-1.35, -0.05], y: [1.05, 2] }, PAIR);
  sheer(wall([0.3, 9.66], [0.3, 1.7]), [-9.66, -1.7], [LOW, 2.3], BOARDS);
  sheer(wall([-1.7, 7.7], [-1.7, 9.66]), [7.7, 9.66], [LOW, 2.3], shade);
  sheer(wall([0.3, 1.7], [-2.3, 1.7]), [-0.3, 2.3], [LOW, 2.7], BOARDS);
  gutter(south, [w, e], y, 0.22);
  gutter(west, [-2.5, s], y, 0.2);

  // The low roof over what joins the ranges.
  roof(
    [
      [-2.2, 0.36, 4.5],
      [0.8, 0.36, 4.5],
      [0.8, 2.05, 3.6],
      [-2.75, 2.05, 3.6],
    ],
    SHEET
  );
  sheer(wall([-2.75, 1.95], [0.8, 1.95]), [-2.75, 0.8], [2.3, 3.6], BOARDS);
}

/** The gate at the end of the path, and the lamp on the lawn. */
function garden(house: Lines, b: ModelBuilder) {
  const { wall, roof, at } = house;
  const [w, e, near, far] = [-1.35, 1.35, -15, -16.8];
  const foot = -1;

  for (const edge of [w - 0.12, e + 0.12])
    roof(
      [
        [edge, near + 0.2, 1.5],
        [0, near + 0.2, 2.95],
        [0, far - 0.2, 2.95],
        [edge, far - 0.2, 1.5],
      ],
      { ...SHEET, paint: 0xb4b4b4, line: 0xa4a4a4 }
    );

  for (const [side, u] of [
    [wall([w, near], [e, near]), [w, e]],
    [wall([e, far], [w, far]), [-e, -w]],
  ] satisfies [Elevation, Span][]) {
    b.use(WHITE);

    for (const p of [u[0] + 0.06, u[1] - 0.06])
      bracketed(side, [p, -0.06], [foot, 1.62], [p < 0 ? 1 : -1], 0.06);

    side.block(u, [1.56, 1.68], 0, -0.12);
    side.band(
      [
        [u[0] - 0.1, 1.44],
        [0, 2.76],
        [u[1] + 0.1, 1.44],
      ],
      0.16,
      0.22,
      0.14
    );
    b.use(CREAM);
    side.face(
      [
        [u[0] + 0.1, 1.66, -0.05],
        [u[1] - 0.1, 1.66, -0.05],
        [0, 2.86, -0.05],
      ],
      [0, 0, 1]
    );
    b.use(0x4c4c4c);
    strip(side, [-0.26, 0.26], [1.74, 2.1], -0.04);
  }

  const [x, , z] = at(-10.8, -9.4, 0);
  b.use(WHITE);
  b.box([x - 0.06, -1.3, z - 0.06], [x + 0.06, 1.5, z + 0.06]);
  b.use(0x606060);
  b.box([x - 0.11, 1.5, z - 0.11], [x + 0.11, 1.56, z + 0.11]);
  b.use(0x808080, 0xffffff);
  b.box([x - 0.1, 1.56, z - 0.1], [x + 0.1, 1.82, z + 0.1]);
  b.use(0x505050);
  b.sides = 4;
  b.cylinder([x, 1.82, z], [x, 1.9, z], 0.2);
  b.cylinder([x, 1.9, z], [x, 2, z], 0.09);
  b.sides = 8;
}

export const crofton: Civic = {
  id: "crofton",
  name: "Crofton",
  osm: 943397696,
  site: [1748532.4, 5431617.8, 94.8],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const house = lines(b, 2.8);
    ranges(house, b, glass);
    verandah(house, b, glass);
    kitchen(house, b, glass);
    wing(house, b, glass);
    garden(house, b);

    return { solid: b.build(), glass: glass.build() };
  },
};

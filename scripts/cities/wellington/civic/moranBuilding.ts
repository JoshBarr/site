import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { laces, round } from "./abelSmithParts";
import { pediment, sashes, scroll } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, ends, patch, post, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { slab } from "./southCubaParts";
import { bullnose, lamps, plainWindows } from "./upperCubaParts";
import type { Civic } from "./types";
import {
  flank,
  level,
  porchLamp,
  quoins,
  step,
  turning,
} from "./webbCubaParts";

// The Moran Building, 276 to 278 Cuba Street: two shops and rooms over them
// from 1906, by Johnson and Nicholson, on the corner the bypass made. Dark red
// brick, with everything else in stone that nobody has painted: seven windows
// between flat columns, a round one in the middle, two gables on brackets, and
// a palm leaf over each. A green bullnose verandah goes along the front.
//
// The council's block is behind it, without its front wall, so the doors can
// be set back. The front is off a photo by Quilt Phase on Wikimedia Commons and
// Chris Horwell's for Heritage New Zealand (2018), and the side by Karo Drive
// and the back off the council's aerial photos (2022).
//
// Guessed: which way the left shop's window turns in, and the back's windows,
// which are in the shade.

const BRICK = 0x5e5e5e;
const STONE = 0x828282;
const STAIN = 0x6a6a6a;
const JOINT = 0x5c5c5c;
const WOOD = 0x424242;
const IRON = 0x727272;

const LINE: Place[] = [
  [10.55, 10.23],
  [15.46, -1.33],
];

const FRONT = 0.05;
const REACH = 2.2;
const GUTTER = 2.6;
const VERANDAH = 3.35;

/** The first floor's line, which the sills are on. */
const FLOOR = 3.65;
const FRIEZE = FLOOR + 2.65;
const CORNICE = FLOOR + 3.6;
const TOP = FLOOR + 4.4;

const MIDDLE = 6.28;

const both = (off: number) => [MIDDLE - off, MIDDLE + off];

const ground = (u: number) => -0.95 - u * 0.044;

/** Three windows each side, the middle one wide. */
const HOLES = [
  [4.57, 0.3],
  [3.34, 0.47],
  [2.12, 0.3],
].flatMap(([off, half]) =>
  both(off).map((u): Opening => ({
    u: around(u, half),
    y: [FLOOR + 0.2, FLOOR + 2.2],
  }))
);

const ROUND: Opening = {
  u: around(MIDDLE, 0.5),
  y: [FLOOR + 0.24, FLOOR + 2.12],
  rise: 0.5,
};

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  b.use(BRICK);
  wall.skin([0, length], [VERANDAH - 0.2, FRIEZE], 0, [...HOLES, ROUND], -0.26);

  for (const hole of HOLES)
    sashes(wall, glass, hole, { v: -0.2, paint: WOOD, lit: 0.4, frame: 0.06 });

  sashes(wall, glass, ROUND, { v: -0.2, paint: WOOD, lit: 1, frame: 0.06 });

  // A flat column between each window and the next, wider at its head.
  for (const off of [5.1, 4.03, 2.65, 1.6])
    for (const u of both(off)) {
      b.use(STONE);
      wall.block(
        around(u, 0.17),
        [FLOOR + 0.22, FRIEZE - 0.28],
        0.13,
        0,
        "upright"
      );
      wall.block(around(u, 0.21), [FLOOR, FLOOR + 0.22], 0.17);
      wall.moulding(around(u, 0.23), [
        [0, FRIEZE - 0.3],
        [0.15, FRIEZE - 0.28],
        [0.15, FRIEZE - 0.2],
        [0.22, FRIEZE - 0.08],
        [0.22, FRIEZE],
        [0, FRIEZE],
      ]);
    }

  for (const u of [...both(MIDDLE - 0.33), ...both(0.99)])
    quoins(
      wall,
      around(u, u > 2 && u < length - 2 ? 0.22 : 0.33),
      [FLOOR - 0.05, FRIEZE + 0.02],
      0.17,
      7,
      [STONE, JOINT]
    );

  // The round window's arch, on two blocks, with a keystone.
  b.use(STONE);
  wall.band(
    head({ u: around(MIDDLE, 0.55), y: [0, FLOOR + 2.17], rise: 0.55 }),
    0.2,
    0.12
  );

  for (const u of both(0.66))
    wall.block(around(u, 0.12), [FLOOR + 1.52, FLOOR + 1.64], 0.16);

  wall.block(around(MIDDLE, 0.08), [FLOOR + 2.1, FRIEZE], 0.19);

  // The sills are one long shelf, and there's another over the shops.
  wall.block([0, length], [FLOOR - 0.06, FLOOR + 0.03], 0.24);
  b.use(STAIN);
  patch(wall, [0, length], [FLOOR - 0.24, FLOOR - 0.06], 0.06);
  b.use(STONE);
  wall.moulding(
    [0, length],
    [
      [0, FLOOR - 0.42],
      [0.2, FLOOR - 0.34],
      [0.3, FLOOR - 0.26],
      [0.3, FLOOR - 0.2],
      [0, FLOOR - 0.16],
    ]
  );
}

function crown(wall: Elevation) {
  const { b, length } = wall;
  const all: Span = [0, length];
  b.use(STAIN);
  patch(wall, all, [FRIEZE, CORNICE], 0.05);
  b.use(STONE);
  wall.moulding(all, [
    [0.05, FRIEZE],
    [0.12, FRIEZE + 0.04],
    [0.12, FRIEZE + 0.12],
    [0.05, FRIEZE + 0.16],
  ]);
  b.use(0x4a4a4a);
  patch(wall, all, [FRIEZE + 0.5, FRIEZE + 0.66], 0.1);
  b.use(STONE);
  wall.row([0.66, length - 0.66], [FRIEZE + 0.5, FRIEZE + 0.64], 0.13, 0.17);
  wall.moulding(all, [
    [0.05, FRIEZE + 0.64],
    [0.24, FRIEZE + 0.66],
    [0.28, FRIEZE + 0.74],
    [0.46, FRIEZE + 0.8],
    [0.5, CORNICE - 0.04],
    [0.5, CORNICE],
    [0, CORNICE + 0.05],
  ]);

  // A big bracket at each end, up to the cornice.
  for (const u of both(MIDDLE - 0.33)) {
    b.use(STONE);
    scroll(wall, u, [FRIEZE, CORNICE + 0.06], 0.33, 0.62);
    b.use(STAIN);

    for (const off of [-0.18, 0, 0.18])
      wall.block(
        around(u + off, 0.03),
        [FRIEZE + 0.5, CORNICE - 0.1],
        0.64,
        0.4
      );
  }

  // Two gables, each on a pair of brackets.
  for (const u of both(3.34)) {
    pediment(wall, around(u, 1.08), [CORNICE + 0.02, CORNICE + 0.72], {
      v: 0.3,
      back: 0,
      out: 0.28,
      thick: 0.24,
      tone: STONE,
      field: 0x4c4c4c,
    });
    b.use(STONE);

    for (const off of [-0.69, 0.69])
      scroll(wall, u + off, [FRIEZE - 0.05, CORNICE - 0.16], 0.12, 0.4);
  }
}

/** A palm leaf between two scrolls, cut out of stone. */
function leaf(wall: Elevation, u: number, foot: number) {
  const { b } = wall;
  const [back, front] = [-0.24, -0.1];
  b.use(STONE);
  slab(wall, around(u, 0.86), [foot, foot + 0.1], [back, front]);

  // A fan of stone, with the leaves cut in its face.
  b.use(JOINT);

  const fan = [-1.35, -0.8, -0.3, 0.3, 0.8, 1.35].map((turn): Span => [
    u + Math.sin(turn) * 0.5,
    foot + 0.06 + Math.cos(turn) * 0.56,
  ]);

  wall.shape(fan, front - 0.03, back + 0.03);

  for (const [turn, tall, half] of [
    [0, 0.74, 0.15],
    [-0.48, 0.66, 0.14],
    [0.48, 0.66, 0.14],
    [-0.98, 0.56, 0.13],
    [0.98, 0.56, 0.13],
  ]) {
    const [s, c] = [Math.sin(turn), Math.cos(turn)];

    const points = [
      [-0.03, 0.05],
      [0.03, 0.05],
      [half, tall * 0.66],
      [half * 0.6, tall * 0.92],
      [0, tall],
      [-half * 0.6, tall * 0.92],
      [-half, tall * 0.66],
    ].map(([x, y]): Span => [u + x * c + y * s, foot + 0.06 + y * c - x * s]);

    b.use(STONE);
    wall.shape(points, front + (turn ? 0 : 0.03), back);
    wall.face(
      points.map(([x, y]) => [x, y, back] as const),
      [0, 0, -1]
    );
  }

  b.use(STONE);

  for (const [off, radius] of [
    [0.52, 0.17],
    [0.76, 0.11],
  ])
    for (const side of [-1, 1])
      wall.disc(u + side * off, foot + 0.1 + radius * 0.8, radius, front, {
        sides: 8,
        back,
      });
}

/** Brick between stone posts: some have a ball on them, and two are wide. */
function parapet(wall: Elevation) {
  const { b, length } = wall;
  const all: Span = [0, length];
  const back = -0.34;
  b.use(BRICK);
  slab(wall, all, [CORNICE - 0.2, TOP - 0.1], [back, 0]);
  b.use(STONE);
  slab(wall, all, [TOP - 0.16, TOP], [back - 0.04, 0.1]);
  slab(wall, all, [CORNICE, CORNICE + 0.12], [back - 0.02, 0.05]);

  for (const [off, half, high] of [
    [MIDDLE - 0.3, 0.32, TOP + 0.05],
    [5.02, 0.18, TOP + 0.1],
    [1.62, 0.15, TOP + 0.05],
    [0.98, 0.22, TOP + 0.03],
    [3.34, 0.86, TOP + 0.14],
  ])
    for (const u of both(off)) {
      b.use(STONE);
      slab(wall, around(u, half), [CORNICE, high], [back - 0.05, 0.13]);
      slab(
        wall,
        around(u, half + 0.05),
        [high - 0.12, high],
        [back - 0.08, 0.18]
      );
    }

  for (const u of both(5.02))
    round(
      wall,
      [u, -0.1],
      [
        [TOP + 0.1, 0.09],
        [TOP + 0.18, 0.06],
        [TOP + 0.24, 0.13],
        [TOP + 0.36, 0.16],
        [TOP + 0.48, 0.12],
        [TOP + 0.54, 0.02],
      ],
      8
    );

  for (const u of both(1.62))
    round(
      wall,
      [u, -0.1],
      [
        [TOP + 0.05, 0.07],
        [TOP + 0.12, 0.04],
        [TOP + 0.17, 0.08],
        [TOP + 0.24, 0.01],
      ],
      6
    );

  for (const u of both(3.34)) leaf(wall, u, TOP + 0.14);
}

function verandah(wall: Elevation) {
  const { b, length } = wall;
  const [l, r]: Span = [-0.05, length + 0.1];
  bullnose(wall, [l, r], {
    high: VERANDAH,
    low: GUTTER,
    reach: REACH,
    paint: IRON,
    rib: 0x7e7e7e,
    gutter: WOOD,
  });
  b.use(0x4e4e4e);
  wall.block([l, r], [GUTTER - 0.36, GUTTER - 0.1], REACH - 0.02, REACH - 0.08);
  b.use(WOOD);

  for (const u of [l + 0.04, r - 0.04])
    wall.block(around(u, 0.04), [GUTTER - 0.36, GUTTER], REACH - 0.05, 0);

  const line = [0.02, 3.13, 6.24, 9.35, length - 0.05];
  const out = REACH - 0.06;
  const neck = GUTTER - 0.36;

  for (const u of line) {
    const foot = ground(u) - 0.35;
    round(
      wall,
      [u, out],
      [
        [foot, 0.06],
        [foot + 1.1, 0.06],
        [foot + 1.16, 0.045],
        [neck - 0.34, 0.045],
        [neck - 0.3, 0.075],
        [neck - 0.2, 0.05],
        [neck, 0.1],
      ],
      6
    );
  }

  laces(wall, line, out, neck);
  lamps(wall, [0.6, length - 0.6], 2.98, 0.9, 3);
}

function shopfronts(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const deep = -0.95;
  const up = VERANDAH - 0.1;

  const shop = {
    foot: ground,
    top: 1.78,
    over: [1.88, 2.35],
    up,
    stall: 0.82,
    tone: WOOD,
    frame: WOOD,
  } as const;

  const left = {
    ...shop,
    show: "tables",
    tiles: { paint: 0x8a8a8a, joint: 0x505050, size: [0.2, 0.2] },
  } as const;

  const right = {
    ...shop,
    tiles: { paint: 0x6e6e6e, joint: 0x5a5a5a, size: [0.16, 0.16] },
  } as const;

  turning(wall, glass, [0.5, 0], [3.7, 0], left, {
    sheets: 2,
    panes: 4,
    seed: 603,
  });
  turning(wall, glass, [3.7, 0], [4.2, deep], left, { seed: 605 });
  turning(wall, glass, [4.2, deep], [5.25, deep], left, {
    door: true,
    seed: 607,
  });
  turning(wall, glass, [5.85, 0], [8.1, 0], right, {
    sheets: 2,
    panes: 4,
    seed: 609,
  });
  turning(wall, glass, [8.1, 0], [8.75, deep], right, { seed: 611 });
  turning(wall, glass, [8.75, deep], [9.85, deep], right, {
    door: true,
    seed: 613,
  });
  turning(wall, glass, [9.85, deep], [10.15, 0], right, { seed: 615 });
  turning(wall, glass, [10.15, 0], [12.05, 0], right, {
    sheets: 2,
    panes: 4,
    seed: 617,
  });

  b.use(WOOD);

  for (const span of [
    [0, 0.5],
    [5.25, 5.85],
    [12.05, length],
  ] satisfies Span[]) {
    patch(wall, span, [-2, up], 0);
    wall.block(around((span[0] + span[1]) / 2, 0.2), [-2, 2.5], 0.09);
  }

  flank(wall, 5.25, [-2, up], [deep, 0], -1);

  for (const [l, r] of [
    [3.7, 5.25],
    [8.1, 10.15],
  ]) {
    const middle = (l + r) / 2;
    b.use(0x7c7c7c);
    level(wall, [l, r], 2.42, [deep, 0], -1);
    b.use(0x5c5c5c);
    step(wall, [l, r], ground(middle) + 0.06, [deep, 0]);
    porchLamp(wall, middle, 2.42, deep / 2);
    b.use(WOOD);
    patch(wall, [l, r], [2.42, up], 0);
  }
}

/** Bare brick, with the doors to the rooms upstairs and to the yard. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const [side, rear] = fronts(
    b,
    [
      [15.47, -1.33],
      [-1.38, -8.4],
      [-3.75, -3.1],
    ],
    0.05
  );

  b.use(BRICK);
  patch(side, [0, side.length], [-2, TOP], 0);
  patch(rear, [0, rear.length], [-2, TOP], 0);
  plainWindows(
    side,
    glass,
    [6.75, 9.25, 13.2, 16.5].map((u) => ({
      u: around(u, 0.42),
      y: [4.45, 6.25],
    })),
    { paint: 0x9c9c9c, sill: 0xa8a8a8 }
  );
  plainWindows(
    side,
    glass,
    [14.4, 16.7].map((u) => ({ u: around(u, 0.4), y: [0.55, 2.3] })),
    { paint: 0x9c9c9c, sill: 0xa8a8a8 }
  );

  for (const [u, half] of [
    [6.75, 0.62],
    [9.35, 0.48],
  ]) {
    b.use(WOOD);
    side.block(around(u, half), [-1.6, 2.45], 0.05);
    b.use(0x3c3c3c, 0x404040);
    patch(side, around(u, half - 0.12), [1.75, 2.3], 0.06);
    b.use(0x565656);

    for (const off of [-0.5, 0.5])
      patch(side, around(u + off * half, half * 0.3), [-0.6, 1.4], 0.06);

    b.use(0x808080, 0xffffff);
    side.block(around(u, 0.1), [2.62, 2.74], 0.18);
  }

  // Where the parapet comes round the corner from the front.
  b.use(STONE);
  patch(side, [0, 0.5], [CORNICE, TOP], 0.03);
  b.use(0x747474);
  sheet(
    side,
    [
      [0.4, TOP - 0.14],
      [side.length, TOP - 0.14],
      [side.length, TOP],
      [0.4, TOP],
    ],
    0.03
  );
  b.use(WOOD);
  post(side, [side.length - 0.25, 0.04], [-1.5, 7.6], 0.055, [-1, 0, 1]);
  plainWindows(
    rear,
    glass,
    [
      { u: [3.2, 3.9], y: [4.6, 6.2] },
      { u: [3.2, 3.9], y: [0.6, 2.2] },
    ],
    { paint: 0x9c9c9c, sill: 0xa8a8a8 }
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, FRONT);

  upstairs(wall, glass);
  crown(wall);
  parapet(wall);
  verandah(wall);
  shopfronts(wall, glass);
  b.use(BRICK);
  ends(wall, [0, wall.length], [-2.2, TOP - 0.1], 0, -0.6);
  sides(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const moranBuilding: Civic = {
  id: "moran-building",
  name: "Moran Building",
  osm: 252076945,
  site: [1748465, 5426735.2, 19.7],
  gone: [{ outline: footway(LINE, 2.7), high: 7.9 }],
  create,
};

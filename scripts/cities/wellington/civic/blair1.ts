import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { sashed } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { capital, DOWN, leads } from "./wakefieldParts";
import { awning, hangingSign, ledge } from "./warehouseParts";

// Tadix House, on the corner of Blair and Wakefield Streets, by the architect
// Alfred Atkins, 1907: roughcast walls between cream pilasters with leafy
// heads, a deep cornice, an acorn on the parapet over each pilaster, and the
// corner cut off for the door. A Thai restaurant has the street floor, under
// red awnings, and an iron fire escape climbs the Blair Street side.
//
// The council's block has the walls, the roof and what's on it. The fronts
// were measured off its aerial photos (2022) and the agent's photo of the
// corner from its sale (Bayleys, 2023), which shows all three.
//
// The flat verandah by number 3 is the block's own.
//
// Guessed: how far things stand out, what's behind the glass, and the Blair
// Street shops past the roller door, which a tree hides. The restaurant is one
// of several of its name, so its awnings and signs are left blank.

const ROUGH = 0x9a9a9a;
const CREAM = 0xb2b2b2;
const SHADE = 0x8a8a8a;
const SILL = 0x4c4c4c;
const PAINT = 0xc4c4c4;
const RED = 0x5c5c5c;
const AWNING = 0x6c6c6c;
const WHITE = 0xbcbcbc;
const IRON = 0x5e5e5e;

const GLASS = 0.08;
const FACE = 0.3;
const PIER = 0.48;

/** What each wall runs on by at the corners, for each metre it's out. */
const TURN = 0.47;

const LINE: Place[] = [
  [12.19, -4.4],
  [-0.12, -12.92],
  [-3.89, -11.83],
  [-13.49, 9.77],
];

const TOP: Span = [9.35, 11.62];
const FIRST: Span = [5.5, 7.8];
const HEAD: Span = [11.35, 11.98];

interface Front {
  span: Span;
  /** Which ends turn a corner. */
  turns: readonly [boolean, boolean];
  /** Its pilasters, and whether each goes on down to the ground. */
  piers: readonly (readonly [span: Span, whole: boolean])[];
  windows: readonly Span[];
  shops: readonly Opening[];
}

const WAKEFIELD: Front = {
  span: [0, 14.97],
  turns: [false, true],
  piers: [
    [[0, 0.8], true],
    [[2.95, 3.55], true],
    [[5.65, 6.25], false],
    [[8.25, 8.85], false],
    [[10.8, 11.4], true],
    [[14.35, 14.97], true],
  ],
  windows: [
    [1.45, 2.8],
    [4.05, 5.4],
    [6.65, 7.95],
    [9.2, 10.5],
    [11.75, 14.2],
  ],
  shops: [
    { u: [1.15, 2.75], y: [DOWN, 2.62] },
    { u: [4.3, 10.65], y: [0.66, 2.66] },
    { u: [12.1, 14.15], y: [1.35, 2.66] },
  ],
};

const DOOR: Front = {
  span: [0, 3.92],
  turns: [true, true],
  piers: [
    [[0, 0.85], true],
    [[3.05, 3.92], true],
  ],
  windows: [[1.2, 2.7]],
  shops: [{ u: [1.0, 2.95], y: [DOWN, 2.7] }],
};

const BLAIR: Front = {
  span: [0, 23.6],
  turns: [true, false],
  piers: [
    [[0, 0.9], true],
    [[2.5, 3.1], true],
    [[5.9, 6.5], true],
    [[10.25, 10.85], true],
    [[14.5, 15.1], true],
    [[18.8, 19.4], true],
    [[22.85, 23.45], true],
  ],
  windows: [
    [1.1, 2.35],
    [3.4, 5.7],
    [6.9, 9.85],
    [11.25, 14.1],
    [15.5, 18.45],
    [19.8, 22.5],
  ],
  shops: [
    { u: [1.15, 2.3], y: [1.35, 2.66] },
    { u: [3.4, 5.65], y: [1.35, 2.66] },
    { u: [6.8, 9.95], y: [0.66, 2.66] },
    { u: [11.2, 12.9], y: [DOWN, 2.4] },
    { u: [13.2, 14.2], y: [DOWN, 2.4] },
    { u: [15.4, 18.5], y: [0.66, 2.66] },
    { u: [19.7, 22.55], y: [0.66, 2.66] },
  ],
};

/** A span of a front, run on round its corners if it reaches them. */
const run = ([l, r]: Span, { span, turns }: Front, v: number): Span => [
  turns[0] && l <= span[0] ? l - v * TURN : l,
  turns[1] && r >= span[1] ? r + v * TURN : r,
];

/** A pilaster's foot, wider than it is but for where it turns a corner. */
const footOf = ([l, r]: Span, front: Front, v: number): Span => {
  const [from, to] = run([l, r], front, v);

  return [from < l ? from : l - 0.1, to > r ? to : r + 0.1];
};

function floors(wall: Elevation, glass: PaneBuilder, front: Front) {
  const { b } = wall;
  const { span, piers } = front;
  const tops = front.windows.map((u): Opening => ({ u, y: TOP }));

  const firsts = front.windows.map(([l, r]): Opening => ({
    u: [l + 0.1, r - 0.1],
    y: FIRST,
  }));

  b.use(ROUGH);
  wall.skin(
    run(span, front, FACE),
    [DOWN, 12.4],
    FACE,
    [...tops, ...firsts, ...front.shops],
    0.02
  );

  for (const hole of [...tops, ...firsts]) {
    const wide = hole.u[1] - hole.u[0];

    sashed(wall, glass, hole, {
      v: GLASS,
      paint: PAINT,
      meet: 0,
      frame: 0.09,
      lit: 0.45,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: wide > 2 ? [0.335, 0.665] : [0.5],
      across: [[hole.y[0] + (hole.y[1] - hole.y[0]) * 0.67]],
      wide: 0.09,
    });
  }

  // Dark blue sills, from pilaster to pilaster at the top.
  b.use(SILL);

  for (const [i, [from]] of piers.slice(1).entries())
    ledge(wall, [piers[i][0][1], from[0]], [9.08, 9.33], FACE + 0.14, 0.1);

  for (const { u } of firsts)
    ledge(wall, [u[0] - 0.12, u[1] + 0.12], [5.28, 5.5], FACE + 0.14, 0.1);

  for (const [pier, whole] of piers) {
    const [l, r] = run(pier, front, PIER);
    b.use(CREAM);
    wall.block([l, r], [4.8, 12.35], PIER, FACE, "upright");
    wall.block(run(pier, front, PIER + 0.07), [4.85, 5.12], PIER + 0.07, FACE);
    capital(wall, [l, r], HEAD, {
      v: PIER,
      back: FACE,
      tone: CREAM,
      dark: SHADE,
    });

    if (!whole) continue;

    b.use(CREAM);
    wall.block([l, r], [DOWN, 4.5], PIER, FACE, "upright");
    wall.moulding(footOf(pier, front, PIER + 0.06), [
      [PIER + 0.12, DOWN],
      [PIER + 0.1, -0.1],
      [PIER, 0.38],
    ]);
  }

  // A thin moulding over the top windows.
  b.use(CREAM);

  for (const [i, [from]] of piers.slice(1).entries())
    bar(
      wall,
      [piers[i][0][1] + 0.1, from[0] - 0.1],
      [11.74, 11.86],
      FACE + 0.06,
      FACE
    );
}

/** What runs round all three walls: the string course, cornice and parapet. */
function courses(b: ModelBuilder) {
  b.use(CREAM);
  course(b, LINE, [
    [FACE, 4.36],
    [PIER + 0.04, 4.4],
    [PIER + 0.06, 4.55],
    [PIER + 0.22, 4.64],
    [PIER + 0.22, 4.78],
    [FACE, 4.9],
  ]);
  course(b, LINE, [
    [FACE, 12.0],
    [PIER, 12.02],
    [PIER, 12.2],
    [PIER + 0.07, 12.24],
    [PIER + 0.07, 12.4],
    [PIER + 0.2, 12.5],
    [PIER + 0.26, 12.64],
    [PIER + 0.66, 12.72],
    [PIER + 0.68, 12.9],
    [PIER + 0.76, 13.02],
    [PIER - 0.05, 13.12],
  ]);
  b.use(SHADE);
  course(
    b,
    LINE,
    [
      [PIER - 0.12, 13.05],
      [PIER - 0.12, 13.42],
    ],
    { caps: false }
  );
  b.use(CREAM);
  course(b, LINE, [
    [PIER - 0.12, 13.4],
    [PIER - 0.04, 13.43],
    [PIER - 0.04, 13.5],
    [-0.05, 13.52],
  ]);
}

/** An acorn in its cup, on a pedestal on the parapet. */
function acorn(b: ModelBuilder, [x, z]: Place) {
  b.use(CREAM);
  const [low, high] = [13.05, 13.68];
  b.box([x - 0.2, low, z - 0.2], [x + 0.2, high, z + 0.2]);

  const ring = ([y, radius]: Span): Vec[] =>
    Array.from({ length: 7 }, (_, i): Vec => {
      const angle = (i / 7) * Math.PI * 2;

      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    });

  b.use(0xaaaaaa);
  b.loft(
    (
      [
        [13.66, 0.17],
        [13.76, 0.29],
        [13.97, 0.28],
        [14.02, 0.21],
        [14.14, 0.24],
        [14.32, 0.17],
        [14.42, 0.04],
      ] satisfies Span[]
    ).map(ring)
  );
}

/** A shop window with posts in it, a red ledge and white panels under it. */
function shop(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  parts: number,
  [l, r]: Span
) {
  const { b } = wall;
  sashed(wall, glass, hole, {
    v: GLASS,
    paint: PAINT,
    meet: 0,
    frame: 0.12,
    lit: 1,
    glow: 0x80,
  });
  leads(wall, hole, {
    v: GLASS + 0.035,
    up: Array.from({ length: parts - 1 }, (_, i) => (i + 1) / parts),
    wide: 0.12,
  });

  // Net curtain along the foot of the glass.
  b.use(0x8c8c8c, 0x3a3a3a);
  patch(wall, hole.u, [hole.y[0], hole.y[0] + 0.32], GLASS + 0.02);

  if (hole.y[0] > 1) {
    b.use(RED);
    ledge(wall, [l, r], [1.1, 1.3], FACE + 0.16, 0.1);
  }

  b.use(RED);
  ledge(wall, [l, r], [0.18, 0.44], FACE + 0.2, 0.1);
  bar(wall, [l, r], [DOWN, -0.68], FACE + 0.1, FACE);
  b.use(WHITE);
  patch(wall, [l, r], [-0.68, 0.18], FACE + 0.015);
  b.use(ROUGH);
  const stubs = Math.round((r - l) / 2.1);

  for (let i = 1; i < stubs; i++)
    wall.block(
      around(l + ((r - l) * i) / stubs, 0.3),
      [DOWN, 0.2],
      FACE + 0.14,
      FACE,
      "upright"
    );
}

/** Iron bars across an opening: a gate, or the rail of the steps. */
function bars(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = wall;
  b.use(0x484848);
  const count = Math.round((r - l) / 0.13);

  for (let i = 0; i <= count; i++)
    patch(wall, around(l + ((r - l) * i) / count, 0.013), [low, high], v);

  for (const y of [low + 0.12, high - 0.12])
    patch(wall, [l, r], around(y, 0.02), v + 0.005);
}

function entrance(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = [1.0, 2.95];

  wall.glaze(
    glass,
    { u: [l, r], y: [0.4, 2.7] },
    { v: GLASS, across: 1, lit: 1, glow: 0x70 }
  );
  b.use(0x626262);

  for (const u of [l + 0.09, (l + r) / 2 - 0.42, (l + r) / 2 + 0.42, r - 0.09])
    patch(wall, around(u, 0.09), [0.35, 2.7], GLASS + 0.03);
  patch(wall, [l, r], [0.35, 1.0], GLASS + 0.028);
  patch(wall, [l, r], [2.55, 2.7], GLASS + 0.028);

  // Steps up to it, the lowest wider than the door.
  for (let i = 0; i < 5; i++) {
    b.use(i % 2 ? 0x8e8e8e : 0x9e9e9e);
    wall.block(
      i < 2 ? [l - 0.25, r + 0.25] : [l, r],
      [DOWN, -0.62 + i * 0.25],
      PIER + 0.62 - i * 0.21,
      0.02
    );
  }

  bars(wall, [l, r], [-0.35, 0.72], PIER + 0.05);
}

/** The corner's two pilasters, painted red as high as the awnings. */
function redCorners(walls: readonly (readonly [Elevation, Front, Span])[]) {
  for (const [wall, front, [l, r]] of walls) {
    const out = PIER + 0.013;
    wall.b.use(RED);
    patch(wall, run([l, r], front, out), [0.36, 2.55], out);
    wall.moulding(footOf([l, r], front, PIER + 0.07), [
      [PIER + 0.135, DOWN],
      [PIER + 0.115, -0.1],
      [out, 0.39],
    ]);
  }
}

/** The fire escape: a balcony on brackets, and a stair up to the top floor. */
function escape(wall: Elevation) {
  const { b } = wall;
  const near = PIER + 0.02;
  const far = PIER + 1.05;

  const deck = ([l, r]: Span, y: number, posts: number) => {
    b.use(IRON);
    wall.block([l, r], [y - 0.09, y], far, near);

    for (const at of [y + 0.55, y + 1.1])
      wall.block([l, r], around(at, 0.018), far, far - 0.035);

    for (let i = 0; i <= posts; i++)
      wall.block(
        around(l + 0.02 + ((r - l - 0.04) * i) / posts, 0.018),
        [y, y + 1.1],
        far,
        far - 0.035,
        "upright"
      );

    for (const u of [l, r])
      for (const at of [y + 0.55, y + 1.1])
        wall.block(around(u, 0.018), around(at, 0.018), far, near);
  };

  deck([4.9, 14.3], 5.62, 8);
  deck([15.9, 17.6], 9.25, 2);

  // The brackets lean back to the wall.
  const strut = (u: number, y: number) => {
    wall.face(
      [
        [u, y - 0.1, far],
        [u, y - 0.2, far - 0.1],
        [u, y - 1.15, FACE],
        [u, y - 1.0, FACE],
      ],
      [-1, 0, 0]
    );
    wall.face(
      [
        [u + 0.02, y - 0.1, far],
        [u + 0.02, y - 0.2, far - 0.1],
        [u + 0.02, y - 1.15, FACE],
        [u + 0.02, y - 1.0, FACE],
      ],
      [1, 0, 0]
    );
    wall.face(
      [
        [u - 0.03, y - 0.2, far - 0.1],
        [u + 0.05, y - 0.2, far - 0.1],
        [u + 0.05, y - 1.15, FACE],
        [u - 0.03, y - 1.15, FACE],
      ],
      [0, -1, 1]
    );
  };

  for (const u of [5.1, 7.4, 9.7, 12, 14.1]) strut(u, 5.62);

  for (const u of [16.0, 17.5]) strut(u, 9.25);

  const [l, r] = [11.6, 15.9];
  const [low, high] = [5.62, 9.25];
  const climb = (u: number) => low + ((u - l) / (r - l)) * (high - low);

  for (const [v, side] of [
    [near + 0.1, 1],
    [far - 0.05, 1],
    [near + 0.08, -1],
    [far - 0.07, -1],
  ]) {
    // A string for the treads and a handrail over it, from both sides.
    for (const [up, tall] of [
      [0, 0.2],
      [0.95, 0.05],
    ])
      wall.face(
        [
          [l, low + up, v],
          [r, high + up, v],
          [r, high + up + tall, v],
          [l, low + up + tall, v],
        ],
        [0, 0, side]
      );
  }

  for (let i = 1; i < 15; i++) {
    const u = l + ((r - l) * i) / 15;
    wall.block(
      around(u, 0.13),
      [climb(u) + 0.02, climb(u) + 0.06],
      far - 0.06,
      near + 0.1,
      "hung"
    );
    wall.face(
      [
        [u - 0.13, climb(u) + 0.065, near + 0.1],
        [u + 0.13, climb(u) + 0.065, near + 0.1],
        [u + 0.13, climb(u) + 0.065, far - 0.06],
        [u - 0.13, climb(u) + 0.065, far - 0.06],
      ],
      [0, 1, 0]
    );

    if (i % 4 === 2)
      patch(wall, around(u, 0.018), [climb(u), climb(u) + 0.96], far - 0.05);
  }
}

function streetFloor(
  wakefield: Elevation,
  door: Elevation,
  blair: Elevation,
  glass: PaneBuilder
) {
  const { b } = wakefield;
  const [way, wide, narrow] = WAKEFIELD.shops;
  const [first, second, third, roller, number, fourth, fifth] = BLAIR.shops;

  shop(wakefield, glass, wide, 4, [3.65, 10.7]);
  shop(wakefield, glass, narrow, 2, [11.5, 14.25]);
  shop(blair, glass, first, 1, [1.0, 2.4]);
  shop(blair, glass, second, 2, [3.2, 5.8]);
  shop(blair, glass, third, 3, [6.6, 10.15]);
  shop(blair, glass, fourth, 3, [15.2, 18.7]);
  shop(blair, glass, fifth, 3, [19.5, 22.75]);

  // The way up to the offices, behind a gate.
  b.use(0x5a5a5a, 0x181818);
  patch(wakefield, way.u, [DOWN, 2.62], 0.05);
  b.use(SHADE);
  wakefield.block(way.u, [DOWN, -0.42], FACE - 0.02, 0.02);
  b.use(0x8a8a8a, 0x222222);
  patch(wakefield, [1.95, 2.6], [-0.4, 2.0], 0.06);
  bars(wakefield, way.u, [-0.4, 1.5], FACE - 0.04);

  // A roller door, and a plain one with the number 3.
  b.use(0x7c7c7c);
  patch(blair, roller.u, [DOWN, 2.4], 0.08);
  b.use(0x646464);

  for (let y = -0.8; y < 2.35; y += 0.16)
    patch(blair, roller.u, [y, y + 0.035], 0.09);
  b.use(0x747474);
  patch(blair, number.u, [DOWN, 2.4], 0.08);
  b.use(0x5c5c5c);
  patch(blair, [13.35, 14.05], [0.1, 2.15], 0.09);
  b.use(0x4a4a4a);
  blair.letters("3", [14.8, 1.35, PIER], 0.24, { flat: true });

  entrance(door, glass);
  redCorners([
    [door, DOOR, [0, 0.85]],
    [door, DOOR, [3.05, 3.92]],
    [wakefield, WAKEFIELD, [14.35, 14.97]],
    [blair, BLAIR, [0, 0.9]],
  ]);

  for (const [wall, span] of [
    [wakefield, [0.75, 2.98]],
    [wakefield, [3.52, 10.84]],
    [wakefield, [11.36, 14.4]],
    [door, [0.88, 3.02]],
    [blair, [0.86, 2.52]],
    [blair, [3.08, 5.92]],
    [blair, [6.48, 10.28]],
  ] satisfies [Elevation, Span][])
    awning(wall, span, {
      from: FACE,
      high: 3.88,
      out: PIER + 0.72,
      low: 2.92,
      fringe: 0.3,
      tone: AWNING,
    });

  for (const [wall, u] of [
    [wakefield, 3.25],
    [blair, 2.8],
  ] satisfies [Elevation, number][])
    hangingSign(wall, [u, 3.35], {
      from: PIER + 0.12,
      wide: 1.75,
      tall: 1.65,
      board: RED,
    });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wakefield = new Elevation(b, LINE[0], LINE[1]);
  const door = new Elevation(b, LINE[1], LINE[2]);
  const blair = new Elevation(b, LINE[2], LINE[3]);

  for (const [wall, front] of [
    [wakefield, WAKEFIELD],
    [door, DOOR],
    [blair, BLAIR],
  ] as const)
    floors(wall, glass, front);

  courses(b);

  for (const [wall, places] of [
    [wakefield, [0.5, 3.25, 5.95, 8.55, 11.1]],
    [door, [0.1, 3.82]],
    [blair, [2.8, 6.2, 10.55, 14.8, 19.1, 23.1]],
  ] satisfies [Elevation, number[]][])
    for (const u of places) acorn(b, wall.place(u, 0.24));

  streetFloor(wakefield, door, blair, glass);
  escape(blair);

  return { solid: b.build(), glass: glass.build() };
}

export const blair1: Civic = {
  id: "blair-1",
  name: "Tadix House, 1 Blair Street",
  osm: 919975832,
  site: [1749342, 5427187.2, 2.4],
  create,
};

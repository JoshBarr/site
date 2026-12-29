import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { bar } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { cafe, figure, painted, rooms, star } from "./havanaCoffeeParts";
import { lettering } from "./havanaCoffeeSign";
import type { Place } from "./plan";
import { RoundedWall } from "./roundedWall";
import { roof } from "./sextonsCottage";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Havana Coffee Works at 163 Tory Street: a streamlined warehouse of three
// storeys in green plaster, that sweeps round the corner of Francis Place to a
// tower on Tory Street. Two steel flues from the roasters go up its front.
//
// Its two street fronts and its roof are off three photos the site's owner gave
// (two of 2026 from above, and an older one from the corner), with the cameras
// worked out from them. The plan and the far sides are off the council's survey
// of 2022, and the heights off its lidar.
//
// Guessed: the rooms behind the windows, and what the small signs say, which
// can't be read. The figure painted by the Tory Street door isn't here, nor are
// the pallets, tables and planters out in front, which come and go.

/** Francis Place's front, and the corner: heights here are the scene's. */
const START: Place = [20.1, 4.3];
const WAY: Place = [-0.9146, -0.4044];
const STRAIGHT = 22.14;
const RADIUS = 5.19;
const END = 30.29;

/** Round the rest of it from the corner: the tower, and the back. */
const TOWER: Place = [-7, -2];
const SOUTH_WEST: Place = [-9.3, 3.1];
const WELL: Place = [-4.1, 5.3];
const WELL_END: Place = [-2.42, 6.04];
const SOUTH_EAST: Place = [15.8, 14.1];

const FOOT = -3;
const PARAPET = 7.95;
const TOP = 8.7;

/** The gutter behind the parapet, and the roof's ridge. */
const GUTTER = 7.42;
const EAVES = 7.55;
const RIDGE = 9.18;

const PALE = 0xb0b0b0;
const WALL = 0x9e9e9e;
const LEDGE = 0xb8b8b8;
const FRAME = 0xbebebe;
const BACK = 0x787878;
const IRON = 0xacacac;
const STEEL = 0x9a9a9a;
const DARK = 0x404040;
const TIMBER = 0x5a5a5a;
const LIGHT = 0xffffff;

const CLEAR: Look = { tone: 0.04, day: 0.5, night: 0.1, mesh: 0 };

const grey = (k: number) => Math.round(k) * 0x010101;

/** Its windows, from left to right: each one's ends and where its posts are. */
const BAYS: readonly { u: Span; posts: readonly number[] }[] = [
  { u: [0.8, 4.3], posts: [1.7, 2.55, 3.42] },
  { u: [5.05, 8.65], posts: [5.95, 6.85, 7.75] },
  { u: [9.42, 12.95], posts: [10.3, 11.2, 12.08] },
  { u: [13.8, 17.32], posts: [14.68, 15.56, 16.44] },
  { u: [18.08, 21.72], posts: [19, 19.9, 20.82] },
  { u: [22.35, 25.97], posts: [23.2, 24.2, 25.1] },
  { u: [26.46, 29.97], posts: [27.28, 28.22, 29.08] },
];

const UPPER: Span = [5.43, 6.6];
const MIDDLE: Span = [2.22, 3.39];
const SHOP: Span = [-0.7, 1.07];

/** The two tall windows at the far end, and what's under the others. */
const STAIR: Opening = { u: [0.4, 4.12], y: [0.55, 3.35] };
const ENTRY: Opening = { u: [4.8, 8.55], y: [-0.45, 3.35] };
const DOORS: Opening = { u: [5.68, 7.42], y: [-1.5, 1.45] };
const ROLLER: Opening = { u: [9.12, 12.88], y: [-1.9, 1.5] };
const DOCK: Opening = { u: [13.5, 17.28], y: [-1.9, 1.55] };
const CAFE_DOOR: Opening = { u: [17.9, 19.66], y: [-1.5, 1.05] };

const SHOPS: readonly Opening[] = [
  { u: [19.76, 21.7], y: SHOP },
  { u: [22.35, 25.95], y: SHOP },
  { u: [26.48, 30.02], y: SHOP },
];

function front(b: ModelBuilder, w: RoundedWall, glass: PaneBuilder) {
  const upper = BAYS.map(({ u }): Opening => ({ u, y: UPPER }));
  const middle = BAYS.slice(2).map(({ u }): Opening => ({ u, y: MIDDLE }));

  const lower: Opening[] = [
    ...middle,
    STAIR,
    // The doors take the middle of this one down to the ground.
    { u: [ENTRY.u[0], DOORS.u[0]], y: ENTRY.y },
    { u: DOORS.u, y: [DOORS.y[0], ENTRY.y[1]] },
    { u: [DOORS.u[1], ENTRY.u[1]], y: ENTRY.y },
    ROLLER,
    DOCK,
    CAFE_DOOR,
    ...SHOPS,
  ];

  b.use(PALE);
  w.skin([0, END], [5.1, PARAPET], upper);
  b.use(WALL);
  w.skin([0, END], [FOOT, 5.1], lower);

  // The two ledges that sweep along it, and the coping.
  b.use(LEDGE);
  w.moulding(
    [0, END - 0.02],
    [
      [0, 6.62],
      [0.26, 6.68],
      [0.3, 6.72],
      [0.3, 6.82],
      [0, 6.9],
    ]
  );
  w.moulding(
    [1.1, END - 0.02],
    [
      [0, 5.08],
      [0.24, 5.12],
      [0.28, 5.16],
      [0.28, 5.28],
      [0, 5.36],
    ]
  );
  w.block([0.94, 1.1], [4.05, 5.36], 0.28);
  w.block([0, 1.1], [3.98, 4.16], 0.28);
  w.block([0, END], [PARAPET - 0.12, PARAPET], 0.07, -0.3);
  w.block([0.1, 9.5], [7.1, 7.18], 0.09);

  // The parapet's back.
  b.use(PALE);
  w.strip(
    [0, END],
    [
      [-0.28, GUTTER],
      [-0.28, PARAPET - 0.1],
    ],
    [-1, 0]
  );

  // Windows, with their sills.
  for (const [i, { u, posts }] of BAYS.entries()) {
    w.window(
      glass,
      { u, y: UPPER },
      { posts, rails: [6.02], paint: FRAME, look: CLEAR }
    );

    if (i > 1) {
      // Only every other one opens, by the corner.
      const all = i < 4;

      w.window(
        glass,
        { u, y: MIDDLE },
        { posts, rails: all ? [2.82] : [], paint: FRAME, look: CLEAR }
      );
      b.use(FRAME);

      if (!all)
        for (const [l, r] of [
          [u[0], posts[0]],
          [posts[1], posts[2]],
        ])
          w.block([l, r], [2.79, 2.85], -0.06, -0.1);

      w.block([u[0] - 0.05, u[1] + 0.05], [2.13, 2.22], 0.07);
    }
  }

  w.window(glass, STAIR, {
    posts: [1.32, 2.25, 3.18],
    rails: [1.9, 1.2, 2.6],
    paint: FRAME,
    look: CLEAR,
  });
  w.window(
    glass,
    { u: ENTRY.u, y: [DOORS.y[1], ENTRY.y[1]] },
    {
      posts: [5.68, 6.55, 7.42],
      rails: [1.9],
      paint: FRAME,
      look: CLEAR,
    }
  );

  for (const u of [
    [ENTRY.u[0], DOORS.u[0]],
    [DOORS.u[1], ENTRY.u[1]],
  ] as const)
    w.window(
      glass,
      { u, y: [ENTRY.y[0], DOORS.y[1]] },
      { posts: [], rails: [0.5], paint: FRAME, look: CLEAR }
    );

  b.use(FRAME);
  w.block([0.34, 4.18], [0.46, 0.55], 0.07);

  // Two dark doors with glass down them, up a step.
  w.window(glass, DOORS, {
    posts: [6.55],
    rails: [-0.9],
    paint: DARK,
    look: CLEAR,
    half: 0.07,
  });
  b.use(BACK);
  w.block([3.4, 5.6], [FOOT, -0.95], 0.3);

  // The shopfronts round the corner.
  const [shelf, ...round] = SHOPS;

  w.window(glass, shelf, { posts: [], paint: FRAME, look: CLEAR });

  for (const [i, shop] of round.entries())
    w.window(glass, shop, {
      posts: [
        [23.55, 24.75],
        [27.66, 28.84],
      ][i],
      paint: FRAME,
      look: CLEAR,
      half: 0.028,
    });

  b.use(LEDGE);

  for (const { u } of SHOPS)
    w.block([u[0] - 0.04, u[1] + 0.04], [-0.8, -0.7], 0.06);

  // The café's way in, under a half-round hood.
  w.window(glass, CAFE_DOOR, {
    posts: [18.75],
    rails: [-0.5],
    paint: DARK,
    look: CLEAR,
    half: 0.05,
    v: -0.14,
  });

  const hood = w.board(18.78);
  b.use(LEDGE);

  const rim = Array.from({ length: 11 }, (_, i): Span => {
    const angle = (Math.PI * i) / 10;

    return [-Math.cos(angle) * 1, Math.sin(angle) * 0.72];
  });

  for (const [y, facing] of [
    [1.22, 1],
    [1.08, -1],
  ])
    hood.face(
      rim.map(([u, v]): Vec => [u, y, v]),
      [0, facing, 0]
    );

  rim.slice(1).forEach(([u, v], i) => {
    const [p, q] = rim[i];

    hood.face(
      [
        [p, 1.08, q],
        [u, 1.08, v],
        [u, 1.22, v],
        [p, 1.22, q],
      ],
      [(p + u) / 2, 0, (q + v) / 2]
    );
  });

  garage(b, w);
}

/** The two ways in for vans: a painted roller door, and the roastery's. */
function garage(b: ModelBuilder, w: RoundedWall) {
  // Each is set back, so there's a floor, a ceiling and two sides.
  for (const [{ u, y }, deep] of [
    [ROLLER, -0.7],
    [DOCK, -0.9],
  ] as const) {
    b.use(0x7e7e7e);

    for (const [s, side] of [
      [u[0], 1],
      [u[1], -1],
    ])
      b.quad(
        w.at([s - side, 0, deep / 2]),
        w.at([s, y[0], deep]),
        w.at([s, y[0], 0]),
        w.at([s, y[1], 0]),
        w.at([s, y[1], deep])
      );

    w.strip(
      u,
      [
        [deep, y[1]],
        [0, y[1]],
      ],
      [0, -1]
    );
    b.use(0x5c5c5c);
    w.strip(
      u,
      [
        [deep, -1.42],
        [0.02, -1.42],
      ],
      [0, 1]
    );
  }

  // The roller door, and what's painted on it.
  const [l, r] = ROLLER.u;
  b.use(0x6e6e6e);
  w.face([l, r], [ROLLER.y[0], ROLLER.y[1]], -0.7);
  b.use(0x5a5a5a);

  for (let y = -1.35; y < 1.45; y += 0.14)
    w.face([l, r], [y, y + 0.025], -0.695);

  const mural = w.board((l + r) / 2);

  for (const [u, y, size, tone] of [
    [0.7, 0.3, 0.62, 0x9a],
    [0.7, 0.3, 0.48, 0x5c],
    [0.7, 0.3, 0.3, 0xb0],
    [-0.35, 0.4, 0.4, 0x8a],
    [-0.35, 0.4, 0.26, 0x50],
    [-1.05, -0.35, 0.34, 0x84],
  ]) {
    b.use(grey(tone));
    mural.disc(u, y, size, -0.685 - size * 0.01, { sides: 14 });
  }

  for (let i = 0; i < 7; i++) {
    b.use(i % 2 ? 0x8c8c8c : 0x4e4e4e);
    mural.face(
      [
        [-1.75 + i * 0.5, -1.3, -0.68],
        [-1.6 + i * 0.5, -1.3, -0.68],
        [-1.35 + i * 0.5, -0.55 - (i % 3) * 0.12, -0.68],
        [-1.5 + i * 0.5, -0.5 - (i % 3) * 0.12, -0.68],
      ],
      [0, 0, 1]
    );
  }

  // The lintel over it, where there was a name once.
  b.use(LEDGE);
  w.block([l - 0.1, r + 0.1], [1.52, 2.1], 0.04);

  // The roastery's timber doors, with an oval of glass in each.
  const dock = w.board((DOCK.u[0] + DOCK.u[1]) / 2);
  b.use(0x8a8a8a, 0x3c3c3c);
  w.face(DOCK.u, DOCK.y, -0.9);
  b.use(0x8a8a8a, 0x505050);
  w.face([DOCK.u[0], 14.35], [-1.42, 1.5], -0.88);

  for (const u of [-0.95, -0.1]) {
    b.use(TIMBER, 0x1c1c1c);
    dock.block([u - 0.4, u + 0.4], [-1.42, 1], -0.82, -0.9);

    const oval = (k: number, v: number) =>
      dock.face(
        Array.from({ length: 12 }, (_, i): Vec => {
          const angle = (i / 12) * Math.PI * 2;

          return [
            u + Math.cos(angle) * 0.19 * k,
            0.12 + Math.sin(angle) * 0.6 * k,
            v,
          ];
        }),
        [0, 0, 1]
      );

    b.use(0x747474, 0x242424);
    oval(1.18, -0.817);
    b.use(0x3a3a3a, 0x585858);
    oval(1, -0.814);
  }

  b.use(0x4c4c4c, 0x181818);
  dock.block([0.5, 1.6], [-1.42, -0.5], -0.6, -0.9);
  b.use(0xa0a0a0, 0x707070);
  dock.block([0.7, 1.5], [-0.5, 0.1], -0.65, -0.9);

  // A lamp on the wall between them and the café, and the rainwater pipe.
  const lamp = w.board(17.5);
  b.use(0x5c5c5c);
  lamp.block([-0.02, 0.02], [1.66, 1.7], 0.26);
  lamp.block([-0.1, 0.1], [1.58, 1.66], 0.32, 0.12);
  b.use(0x808080, LIGHT);
  lamp.block([-0.075, 0.075], [1.34, 1.58], 0.295, 0.145);
  b.use(0x8a8a8a);
  b.sides = 6;
  b.cylinder(w.at([13.1, -1.6, 0.07]), w.at([13.1, 2.05, 0.07]), 0.05);
  b.sides = 8;
}

/** The roasters' flues, which come out of the wall and go up past the roof. */
function flues(b: ModelBuilder, w: RoundedWall) {
  const run = (points: readonly Vec[], radius: number) => {
    b.sides = 10;

    for (let i = 1; i < points.length; i++)
      b.cylinder(w.at(points[i - 1]), w.at(points[i]), radius);

    b.sides = 8;
  };

  b.use(0x747474);
  run(
    [
      [15.1, 2.72, -0.1],
      [14.75, 2.7, 0.42],
      [13.75, 3.25, 0.52],
      [13.42, 3.62, 0.52],
      [13.42, 9.05, 0.52],
    ],
    0.19
  );
  b.use(0x5a5a5a);
  run(
    [
      [13.42, 8.3, 0.52],
      [13.42, 9.25, 0.52],
    ],
    0.2
  );
  b.loft(
    [
      [0.2, 9.25],
      [0.12, 9.42],
      [0.1, 9.5],
    ].map(([radius, y]) =>
      Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2;

        return w.at([
          13.42 + Math.cos(angle) * radius,
          y,
          0.52 + Math.sin(angle) * radius,
        ]);
      })
    )
  );
  b.use(STEEL);
  run(
    [
      [16.55, 2.72, -0.1],
      [16.7, 2.72, 0.44],
      [17.35, 3.15, 0.52],
      [17.66, 3.55, 0.52],
      [17.66, 9.4, 0.52],
    ],
    0.2
  );
  run(
    [
      [17.66, 9.4, 0.52],
      [17.66, 9.62, 0.52],
    ],
    0.225
  );

  // A short one that only blows out over the dock.
  b.use(0x808080);
  run(
    [
      [15.75, 2.78, -0.1],
      [15.75, 2.74, 0.5],
    ],
    0.2
  );
  b.use(0x3a3a3a);
  run(
    [
      [15.75, 2.74, 0.5],
      [15.75, 2.74, 0.505],
    ],
    0.16
  );

  // Joints in the steel, and what holds it to the wall.
  for (const [s, joints] of [
    [13.42, [4.5, 5.75, 7.3, 8.3]],
    [17.66, [4.6, 5.9, 7.4, 8.6]],
  ] as const)
    for (const y of joints) {
      b.use(0x8c8c8c);
      run(
        [
          [s, y, 0.52],
          [s, y + 0.05, 0.52],
        ],
        0.215
      );

      if (y > PARAPET) continue;
      b.use(0x6c6c6c);
      w.block([s - 0.18, s + 0.18], [y + 0.01, y + 0.04], 0.36);
    }
}

/** Streaks down it under the ledges, where the green has washed out. */
function streaks(b: ModelBuilder, w: RoundedWall) {
  for (let i = 0; i < 90; i++) {
    const chance = (k: number) => roll(i * 53 + k * 7919 + 17);
    const s = 0.3 + (END - 0.6) * chance(1);
    const high = [7.75, 5.05, 5.05, 2.05][i % 4];
    const long = [0.7, 1.3, 1, 0.9][i % 4] * (0.4 + 0.6 * chance(2));
    const wide = 0.025 + 0.08 * chance(3) ** 2;

    const over = [
      ...BAYS.map(({ u }) => ({ u, y: MIDDLE })),
      { u: [4.8, 21.8], y: [-2, 2.3] },
      STAIR,
      ENTRY,
      ...SHOPS,
    ].some(
      ({ u, y }) =>
        s + wide > u[0] - 0.1 &&
        s - wide < u[1] + 0.1 &&
        high - long < y[1] + 0.05 &&
        high > y[0]
    );

    const [low, foot] = [high - long, over ? high - 0.45 : high - long];
    const base = i % 4 ? 0x9e : 0xb0;

    if (over && high < 3) continue;
    b.use(
      grey(base + (chance(4) > 0.45 ? 8 + 8 * chance(5) : -8 - 8 * chance(5)))
    );

    const at = (t: number, y: number) => w.at([s + t * wide, y, 0.006]);
    const end = Math.max(low, foot);

    b.polygon(w.at([s, (high + end) / 2, -3]), [
      at(-1, high),
      at(1, high),
      at(0.7, end + (high - end) * 0.3),
      at(0.1, end),
      at(-0.6, end + (high - end) * 0.45),
    ]);
  }
}

/** The signs that hang out over the street, square to the walls. */
function signs(b: ModelBuilder, w: RoundedWall, tory: Elevation) {
  // An oval one by the main door.
  const board = w.board(8.7);

  for (const way of [1, -1]) {
    const face = new Elevation(
      b,
      board.place(0, way > 0 ? 0 : 1),
      board.place(0, way > 0 ? 1 : 0)
    );

    const at = (v: number) => (way > 0 ? v : 1 - v);

    const oval = (k: number, v: number) =>
      face.face(
        Array.from({ length: 18 }, (_, i): Vec => {
          const angle = (i / 18) * Math.PI * 2;

          return [
            at(0.82 + Math.cos(angle) * 0.68 * k),
            2.88 + Math.sin(angle) * 0.24 * k,
            v,
          ];
        }),
        [0, 0, 1]
      );

    b.use(0x4a4a4a);
    oval(1, 0.04);
    b.use(0xa8a8a8);
    oval(0.86, 0.044);
    b.use(0x4a4a4a);

    // What it says is too small to read, so these are only its strokes.
    for (let i = 0; i < 6; i++)
      face.face(
        [
          [at(0.36 + i * 0.16), 2.8, 0.048],
          [at(0.44 + i * 0.16), 2.8, 0.048],
          [at(0.46 + i * 0.16), 2.97, 0.048],
          [at(0.4 + i * 0.16), 2.97, 0.048],
        ],
        [0, 0, 1]
      );
  }

  b.use(0x4a4a4a);
  bar(b, board.at([0, 3.2, 0]), board.at([0, 3.2, 1.4]), 0.018, [1, 0]);

  for (const v of [0.4, 1.2])
    bar(b, board.at([0, 3.2, v]), board.at([0, 3.05, v]), 0.012, [1, 0]);

  // Two round ones on Tory Street: a star, and a cup of coffee's.
  for (const way of [1, -1]) {
    const face = new Elevation(
      b,
      tory.place(0.5, way > 0 ? 0 : 1),
      tory.place(0.5, way > 0 ? 1 : 0)
    );

    const at = (v: number) => (way > 0 ? v : 1 - v);

    star(face, [at(0.68), 4.42], 0.56, 0.05);
    b.use(0xb0b0b0);
    face.disc(at(0.56), 3.0, 0.45, 0.06, { sides: 20, back: 0 });
    b.use(0x6a6a6a);
    face.disc(at(0.56), 3.0, 0.39, 0.063, { sides: 20 });
    b.use(0xb8b8b8);
    face.letters("HAVANA", [at(0.56), 2.94, 0.066], 0.13, {
      weight: 0.2,
      depth: 0,
      flat: true,
    });
  }

  b.use(0x4a4a4a);

  for (const [y, out] of [
    [5.02, 0.75],
    [3.86, 0.75],
    [3.5, 0.6],
    [2.52, 0.6],
  ])
    bar(b, tory.at([0.5, y, 0]), tory.at([0.5, y, out]), 0.02, [1, 0]);

  // Two floodlights on arms, over the café's door.
  for (const s of [19.5, 19.75]) {
    b.use(0xa0a0a0);
    bar(b, w.at([s, 3.6, 0]), w.at([s - 0.1, 3.35, 1.15]), 0.02, [1, 0]);
    b.use(0x6a6a6a);
    bar(
      b,
      w.at([s - 0.22, 3.3, 1.2]),
      w.at([s + 0.02, 3.3, 1.2]),
      0.07,
      [1, 0]
    );
  }
}

/** The tower's front on Tory Street. */
function tower(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const long = e.length;
  const [l, r] = [2.7, 4.68];

  const left: Opening[] = [
    { u: [0.5, 2.3], y: [5.4, 6.55] },
    { u: [0.5, 2.3], y: [2.3, 3.36] },
  ];

  const [low, high] = [-1.3, 8.35];
  const [upper, lower] = left;

  for (const [paint, hole, foot, top] of [
    [PALE, upper, 5.1, TOP],
    [WALL, lower, FOOT, 5.1],
  ] as const) {
    b.use(paint);
    e.skin([0, l], [foot, top], 0, [hole], -0.2);
    e.skin([r, long], [foot, top], 0, []);
  }

  b.use(WALL);
  e.skin([l, r], [FOOT, low], 0, []);
  b.use(PALE);
  e.skin([l, r], [high, TOP], 0, []);

  // The sides of a strip up it that's set back, and its head.
  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, low, -0.18],
        [u, low, 0],
        [u, high, 0],
        [u, high, -0.18],
      ],
      [side, 0, 0]
    );

  e.face(
    [
      [l, high, -0.18],
      [r, high, -0.18],
      [r, high, 0],
      [l, high, 0],
    ],
    [0, -1, 0]
  );

  // What's set back in it: three small windows over a door.
  const small: Opening[] = [
    { u: [2.82, 4.48], y: [6.02, 6.92] },
    { u: [2.82, 4.48], y: [4.45, 5.32] },
    { u: [2.82, 4.48], y: [2.78, 3.66] },
  ];

  const door: Opening = { u: [3.08, 4.5], y: [-1.1, 0.95] };
  b.use(PALE);
  e.skin([l, r], [-1.3, 8.35], -0.18, [...small, door], -0.3);

  for (const hole of [...left, ...small]) {
    const wide = hole.u[1] - hole.u[0];
    const back = hole.u[0] < 2 ? 0 : -0.18;
    const n = hole.u[0] < 2 ? 2 : 3;
    e.glaze(glass, hole, { v: back - 0.08, across: n, lit: 0.8, glow: 0x90 });
    b.use(FRAME);

    for (let i = 0; i <= n; i++) {
      const u = hole.u[0] + (wide * i) / n;
      const half = i % n ? 0.035 : 0.05;
      e.block([u - half, u + half], [...hole.y], back - 0.03, back - 0.08);
    }

    if (n === 2) {
      const middle = (hole.y[0] + hole.y[1]) / 2;
      e.block(
        [...hole.u],
        [middle - 0.03, middle + 0.03],
        back - 0.03,
        back - 0.08
      );
    }

    b.use(LEDGE);
    e.block(
      [hole.u[0] - 0.05, hole.u[1] + 0.05],
      [hole.y[0] - 0.09, hole.y[0]],
      back + 0.07,
      back
    );
  }

  e.glaze(glass, door, { v: -0.26, across: 2, lit: 1, glow: 0xa0 });
  b.use(FRAME);

  for (const u of [3.12, 3.62, 4.46])
    e.block([u - 0.04, u + 0.04], [...door.y], -0.2, -0.26);

  e.block([...door.u], [0.86, 0.95], -0.2, -0.26);
  b.use(0x8c8c8c, 0x404040);
  e.block([3.66, 4.42], [-0.45, -0.3], -0.215, -0.25);
  b.use(LEDGE);
  e.block([l, r], [1.2, 1.32], -0.06, -0.18);
  e.block([l, r], [-1.4, -1.1], 0.04, -0.3);

  // A palm painted over the door: its trunk, and its leaves bent over.
  const [u, y] = [4.05, 2.35];
  b.use(0x646464);
  e.face(
    [
      [u - 0.06, y - 0.62, -0.176],
      [u, y - 0.62, -0.176],
      [u + 0.025, y, -0.176],
      [u - 0.02, y, -0.176],
    ],
    [0, 0, 1]
  );

  for (const turn of [-0.35, 0.15, 0.75, 1.4, 2.1, 2.75, 3.3]) {
    const [m, n] = [Math.cos(turn) * 0.34, Math.sin(turn) * 0.26];

    e.face(
      [
        [u, y, -0.176],
        [u + m * 0.55, y + n * 0.8 + 0.015, -0.176],
        [u + m, y + n - 0.08, -0.176],
        [u + m * 0.5, y + n * 0.8 + 0.06, -0.176],
      ],
      [0, 0, 1]
    );
  }
}

/** Round the back: the wall over the car park's ramp, and the one next door. */
function backs(b: ModelBuilder, glass: PaneBuilder) {
  const side = new Elevation(b, SOUTH_WEST, WELL);
  const well = new Elevation(b, WELL, WELL_END);
  const south = new Elevation(b, WELL_END, SOUTH_EAST);
  const east = new Elevation(b, SOUTH_EAST, START);

  b.use(0x747474);
  side.skin([0, side.length], [FOOT, TOP], 0, []);

  // A light well between the tower and the rest.
  const deep = 1.7;
  b.use(0x5c5c5c);
  well.skin([0, well.length], [FOOT, 8.12], -deep, []);
  b.use(LEDGE);
  well.block([0, well.length], [8, 8.14], -deep + 0.05, -deep - 0.2);
  b.use(0x5c5c5c);

  for (const [u, facing] of [
    [0, 1],
    [well.length, -1],
  ])
    well.face(
      [
        [u, FOOT, -deep],
        [u, FOOT, 0],
        [u, 7.9, 0],
        [u, 7.9, -deep],
      ],
      [facing, 0, 0]
    );

  b.use(BACK);
  south.skin([0, south.length], [FOOT, 7.9], 0, []);

  const high: Opening[] = [
    { u: [1.2, 3.3], y: [5.65, 6.45] },
    { u: [3.85, 5.6], y: [5.65, 6.45] },
    { u: [6.1, 7.8], y: [5.65, 6.45] },
    { u: [8, 9.9], y: [5.65, 6.45] },
  ];

  east.skin([0, east.length], [FOOT, 7.9], 0, high, -0.15);

  for (const hole of high) {
    east.glaze(glass, hole, { v: -0.06, across: 3, glow: 0x80 });
    b.use(FRAME);

    for (let i = 0; i <= 3; i++) {
      const u = hole.u[0] + ((hole.u[1] - hole.u[0]) * i) / 3;
      east.block([u - 0.035, u + 0.035], [...hole.y], -0.02, -0.06);
    }
  }

  // Copings, and the backs of the parapets.
  for (const [e, top] of [
    [side, TOP],
    [south, 7.9],
    [east, 7.9],
  ] as const) {
    b.use(PALE);
    e.face(
      [
        [0, GUTTER, -0.26],
        [e.length, GUTTER, -0.26],
        [e.length, top - 0.06, -0.26],
        [0, top - 0.06, -0.26],
      ],
      [0, 0, -1]
    );
    b.use(LEDGE);
    e.block([-0.04, e.length + 0.04], [top - 0.1, top], 0.05, -0.3);
  }

  // What's painted on the tower's side.
  painted(side);

  // A pipe and a few vents on the long wall.
  b.use(0x8a8a8a);
  b.sides = 6;
  b.cylinder(south.at([12.6, 0.5, 0.07]), south.at([12.6, 7.6, 0.07]), 0.055);
  b.sides = 8;
  b.use(0x505050);

  for (const [u, y] of [
    [10.6, 3.2],
    [11.2, 2.9],
    [4.4, 4.2],
  ])
    south.block([u, u + 0.4], [y, y + 0.4], 0.06);
}

/** The iron roof behind the parapet, hipped at both ends. */
function top(b: ModelBuilder, w: RoundedWall) {
  const lift = (at: Place, y: number): Vec => [at[0], y, at[1]];

  // The gutter and what's flat, right across.
  const edge = w
    .cuts([0.2, END])
    .map((s) => lift(w.station(s).at, GUTTER))
    .concat([
      lift(SOUTH_WEST, GUTTER),
      lift(WELL, GUTTER),
      lift(SOUTH_EAST, GUTTER),
    ]);

  b.use(0x505050);
  b.polygon([4, GUTTER - 9, 4], [[4, GUTTER, 4], ...edge, edge[0]]);

  const inner = (s: number): Vec => {
    const [x, , z] = w.at([s, 0, -0.5]);

    return [x, EAVES, z];
  };

  const [far, near]: [Vec, Vec] = [
    [13.8, RIDGE, 7.6],
    [-2.2, RIDGE, 0.5],
  ];

  const north = inner(0.75);
  const turn = inner(22);
  const nose = inner(25.9);
  const join = inner(29.7);
  const corner: Vec = [-8.65, EAVES, 2.95];

  // It steps in round the light well.
  const [wellLeft, wellRight]: [Vec, Vec] = [
    [-3.41, 7.976, 3.745],
    [-1.73, 7.976, 4.485],
  ];

  const south: Vec = [-2.25, EAVES, 5.6];
  const back: Vec = [15.4, EAVES, 13.4];

  const sheet = {
    paint: IRON,
    line: 0x9c9c9c,
    under: 0x505050,
    ribs: 0.38,
    thick: 0.05,
  };

  roof(b, [north, turn, near, far], sheet);
  roof(b, [back, north, far], sheet);
  roof(b, [back, far, near, wellRight], sheet);
  roof(b, [south, back, wellRight], sheet);
  roof(b, [turn, nose, near], sheet);
  roof(b, [nose, join, near], sheet);
  roof(b, [join, corner, near], sheet);
  roof(b, [corner, wellLeft, near], sheet);
  roof(b, [wellLeft, wellRight, near], sheet);

  // White flashings on the ridge and down the hips.
  b.use(0xc4c4c4);

  for (const [p, q] of [
    [far, near],
    [north, far],
    [back, far],
    [turn, near],
    [nose, near],
    [corner, near],
  ]) {
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
    const k = 0.16 / Math.hypot(dx, dz);

    b.quad(
      [(p[0] + q[0]) / 2, -9, (p[2] + q[2]) / 2],
      [p[0] - dz * k, p[1] + 0.045, p[2] + dx * k],
      [p[0] + dz * k, p[1] + 0.045, p[2] - dx * k],
      [q[0] + dz * k, q[1] + 0.045, q[2] - dx * k],
      [q[0] - dz * k, q[1] + 0.045, q[2] + dx * k]
    );
  }

  // Three roof lights on the side to Francis Place.
  const slope = (s: number, out: number): Vec => {
    const [x, , z] = w.at([s, 0, out]);

    return [x, EAVES + ((-0.5 - out) * (RIDGE - EAVES)) / 4.62, z];
  };

  for (const [l, r, low, high] of [
    [5.95, 7.2, -4.2, -5.0],
    [9.85, 11.1, -1.7, -2.9],
    [14.6, 15.55, -3.95, -4.95],
  ])
    for (const [grow, up, paint] of [
      [0.12, 0.12, 0xb8b8b8],
      [0, 0.13, 0x484848],
    ]) {
      const ring = (rise: number): Vec[] =>
        (
          [
            [l - grow, low + grow],
            [r + grow, low + grow],
            [r + grow, high - grow],
            [l - grow, high - grow],
          ] as const
        ).map(([s, out]) => {
          const [x, y, z] = slope(s, out);

          return [x, y + rise, z];
        });

      b.use(paint);
      b.loft([ring(-0.1), ring(up)]);
    }

  // An air conditioner by the back parapet, and a few pipes.
  b.use(0xb0b0b0);
  b.loft(
    [7.6, 8.45].map((y) =>
      (
        [
          [6.6, 9.1],
          [7.5, 9.5],
          [7.35, 9.85],
          [6.45, 9.45],
        ] as const
      ).map((at) => lift(at, y))
    )
  );
  b.use(0x484848);
  b.sides = 6;

  for (const [x, z, y] of [
    [1.6, 5.9, 8.6],
    [1.9, 6.05, 8.7],
    [-6.6, 2.4, 8.7],
    [11.2, 10.9, 8.4],
  ])
    b.cylinder([x, 7.5, z], [x, y, z], 0.045);

  b.sides = 8;
}

/** The raised parapet round the tower. */
function crown(b: ModelBuilder, e: Elevation) {
  const back = new Elevation(b, TOWER, [-5.68, -1.42]);
  const long = back.length;

  // Its short return over the curve: both sides, its end and its coping.
  b.use(PALE);
  back.block([0, long], [PARAPET - 0.3, TOP - 0.05], 0.27);
  back.face(
    [
      [0, PARAPET - 0.3, 0],
      [long, PARAPET - 0.3, 0],
      [long, TOP - 0.05, 0],
      [0, TOP - 0.05, 0],
    ],
    [0, 0, -1]
  );
  e.face(
    [
      [0.2, GUTTER, -0.27],
      [e.length, GUTTER, -0.27],
      [e.length, TOP - 0.05, -0.27],
      [0.2, TOP - 0.05, -0.27],
    ],
    [0, 0, -1]
  );
  b.use(0xb8b8b8);
  back.block([-0.06, long + 0.06], [TOP - 0.1, TOP + 0.01], 0.33, -0.06);
  e.block([-0.06, e.length + 0.06], [TOP - 0.1, TOP + 0.01], 0.07, -0.33);
}

export const havanaCoffeeWorks: Civic = {
  id: "havana-coffee-works",
  name: "Havana Coffee Works",
  osm: 253003973,
  site: [1748943.5, 5426671.8, 16],
  instead: "building",
  // The council has it in one with the house next door on Francis Place.
  joined: true,
  gone: [
    {
      outline: [
        [20.4, 4.5],
        [0.6, -4.3],
        [-1.2, -5],
        [-3, -5.2],
        [-5, -4.7],
        [-6.7, -3.4],
        [-7.6, -2],
        [-9.8, 3.4],
        [15.8, 14.9],
      ],
      high: 10.3,
      dark: true,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const w = new RoundedWall(b, START, WAY, STRAIGHT, RADIUS);
    const tory = new Elevation(b, TOWER, SOUTH_WEST);

    front(b, w, glass);
    rooms(b, w, END);
    cafe(b, w);
    figure(w.board(25.52), -0.085);
    streaks(b, w);
    flues(b, w);
    lettering(b, w);
    signs(b, w, tory);
    tower(b, tory, glass);
    backs(b, glass);
    top(b, w);
    crown(b, tory);

    return { solid: b.build(), glass: glass.build() };
  },
};

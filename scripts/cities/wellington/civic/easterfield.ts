import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { box, chiller, rail, rim, seams, sides } from "./kelburnQuad";
import { CAMPUS, panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { Panes } from "./quayParts";
import type { Look } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Easterfield, Victoria University's chemistry building of the 1950s on
// Kelburn Parade: six storeys of red brick with long rows of steel windows
// between white piers, on a cream foot.
//
// The rows on all four sides, the round windows on the side to the Hub, the
// balcony and the rooms on the roof were measured off the council's textured
// model (2022). The corner by the courtyard, with the sashes' bars, the way in
// under its canopy and the glass porch, is off Paul McCredie's photos of the
// Hub (2013). The council's block has the shelter at the bus stop and the glass
// link to Maclaurin as solid lumps with nothing on them: theirs are here too.
//
// Guessed: the wall under the walkway's canopy on Kelburn Parade, which no
// photo from the air sees, and what's behind any of the glass. The shops'
// boards are left blank.

const BRICK = 0x626262;
const CREAM = 0xa6a6a6;
const WHITE = 0xc0c0c0;
const SILL = 0xb2b2b2;
const SASH = 0x5a5a5a;
const DARK = 0x3a3a3a;
const ROOF = 0x4e4e4e;
const PALE = 0xb0b0b0;

const { at, deck, side } = CAMPUS;

/** Its walls stand very slightly askew to the rest of the hill. */
const CORNERS = {
  northWest: [25.62, -7.46],
  southWest: [-30.38, -7.87],
  southEast: [-30.46, 12.32],
  northEast: [25.58, 12.7],
} satisfies Record<string, Place>;

/** How far out the glass and the wall are from the council's. */
const GLASS = 0.05;
const FACE = 0.2;

/** The foot and head of each storey's windows. */
const STOREYS: readonly Span[] = [
  [4.95, 7.1],
  [9.23, 11.43],
  [13.55, 15.7],
  [17.84, 19.96],
  [22.04, 24.2],
  [26.28, 28.24],
];

/** Where the brick stops and the cream foot begins. */
const COURSE = 8.95;

const CLEAR: Look = { tone: 0.04, day: 0.55, night: 0.12, mesh: 0 };

/** Windows side by side in one long frame, each from its left to its right. */
function windows(
  wall: Elevation,
  row: readonly Span[],
  y: Span,
  { seed, hood = true }: { seed: number; hood?: boolean }
) {
  const { b } = wall;
  const [low, high] = y;
  const whole: Span = [row[0][0] - 0.16, row[row.length - 1][1] + 0.16];

  row.forEach((u, i) => {
    panes(wall, { u, y }, GLASS, {
      frames: 2,
      rails: [low + (high - low) * 0.62],
      frame: SASH,
      wide: 0.07,
      lit: 0.34,
      glow: 0x9c,
      seed: seed + i,
    });

    // The bar half way down the middle sash.
    if (i % 2 === 0) {
      const third = (u[1] - u[0]) / 3;
      patch(
        wall,
        [u[0] + third, u[1] - third],
        around(low + (high - low) * 0.3, 0.03),
        GLASS + 0.05
      );
    }
  });

  b.use(WHITE);

  const gaps: Span[] = [
    [whole[0], row[0][0]],
    ...row.slice(1).map((u, i): Span => [row[i][1], u[0]]),
    [row[row.length - 1][1], whole[1]],
  ];

  for (const gap of gaps) wall.block(gap, y, FACE + 0.02, GLASS, "upright");

  b.use(SILL);
  wall.block(
    [whole[0] - 0.05, whole[1] + 0.05],
    [low - 0.34, low],
    0.34,
    GLASS
  );

  if (!hood) return;

  b.use(WHITE);
  wall.block(
    [whole[0] - 0.25, whole[1] + 0.25],
    [high, high + 0.24],
    0.55,
    GLASS
  );
}

/** A wall of brick and cream, with what's in each storey left open. */
function brickwork(
  wall: Elevation,
  rows: readonly { u: Span; storeys: readonly Span[] }[],
  foot: number
) {
  const { b, length } = wall;

  const holes = rows.flatMap(({ u, storeys }) =>
    storeys.map((y) => ({ u, y }))
  );

  const inside = (low: number, high: number) =>
    holes.filter(({ y }) => y[0] >= low && y[1] <= high);

  const ends: Span = [-0.18, length + 0.18];
  b.use(BRICK);
  wall.skin(ends, [COURSE, 30], FACE, inside(COURSE, 31), GLASS);
  b.use(CREAM);
  wall.skin(ends, [foot, COURSE], FACE, inside(foot, COURSE), GLASS);
  b.use(WHITE);
  bar(wall, [-0.3, length + 0.3], [COURSE - 0.08, COURSE + 0.24], 0.32, FACE);
}

/** The windows' lefts and rights along Kelburn Parade, from its north end. */
const PARADE = Array.from({ length: 17 }, (_, i): Span => {
  const middle = 1.4 + 1.62 + (i * (53.3 - 3.24)) / 16;
  const near = i === 0 ? 0.75 : 1.15;
  const far = i === 16 ? 0.75 : 1.15;

  return [middle - near, middle + far];
});

/** The same on the side to the Hub, from its south end, in three lots. */
const HUB: readonly (readonly Span[])[] = [
  [
    [1.45, 3.45],
    [4.15, 6.5],
    [7.2, 9.55],
    [10.25, 12.6],
    [13.3, 15.1],
  ],
  [
    [19.2, 21.65],
    [22.35, 24.65],
    [25.35, 27.7],
    [28.4, 30.9],
  ],
  [
    [34.45, 36.95],
    [37.7, 40.55],
    [41.25, 43.05],
    [43.8, 46.1],
    [46.8, 49.1],
    [49.8, 52.2],
    [52.9, 54.7],
  ],
];

const ENDS: readonly Span[] = [
  [4.35, 6.55],
  [7.45, 9.65],
  [10.5, 12.7],
  [13.6, 15.75],
];

const strip = (row: readonly Span[]): Span => [
  row[0][0] - 0.16,
  row[row.length - 1][1] + 0.16,
];

function parade(b: ModelBuilder, wall: Elevation) {
  brickwork(wall, [{ u: strip(PARADE), storeys: STOREYS }], -0.3);
  STOREYS.forEach((y, k) => windows(wall, PARADE, y, { seed: 40 * k + 3 }));

  // Four small windows by the terrace.
  for (const [l, r] of [
    [2, 3],
    [4.45, 5.95],
    [7.5, 9.05],
    [10.5, 12.2],
  ]) {
    b.use(WHITE);
    wall.block([l - 0.2, r + 0.2], [1.2, 3], FACE + 0.08, FACE, "all");
    panes(wall, { u: [l, r], y: [1.42, 2.8] }, FACE + 0.1, {
      frames: 1,
      rails: [2.3],
      frame: SASH,
      seed: 500 + l,
    });
  }

  // The shops under the walkway's canopy: all dark glass, with cream piers.
  const walk: Span = [20.4, wall.length];

  panes(wall, { u: walk, y: [0.35, 2.6] }, FACE + 0.02, {
    rooms: 6,
    frames: 23,
    rails: [2.1],
    frame: 0x2e2e2e,
    lit: 0.7,
    glow: 0x8a,
    seed: 900,
  });

  b.use(CREAM);

  for (let u = 20.4; u < walk[1]; u += 6.1)
    wall.block(around(u + 0.3, 0.3), [-0.3, 2.7], FACE + 0.14, FACE, "upright");

  // Its slab, with a rail along the top and thin posts.
  b.use(0x8c8c8c);
  wall.block([20.2, wall.length + 1.9], [2.7, 2.98], 2.5, FACE);
  b.use(0x5a5a5a);
  bar(wall, [20.3, wall.length + 1.8], [2.98, 3.06], 2.3, FACE);
  b.use(WHITE);
  rail(
    b,
    [wall.at([20.3, 2.98, 2.35]), wall.at([wall.length + 1.7, 2.98, 2.35])],
    { tall: 0.85, every: 3.05, lines: 1 }
  );
  b.use(0x4c4c4c);

  for (let u = 23.4; u < wall.length + 1; u += 6.1)
    rod(b, wall.at([u, -0.4, 2.15]), wall.at([u, 2.7, 2.15]), 0.06);

  // Boards over it with nothing on them.
  b.use(0x868686);
  wall.block([22.8, 26.4], [3.5, 4.3], FACE + 0.1, FACE);
  wall.block([44.4, 48], [3.5, 4.3], FACE + 0.1, FACE);
  b.use(DARK);

  for (const u of [10.9, 54.9])
    wall.block([u, u + 0.9], [3.8, 4.45], FACE + 0.05, FACE);
}

function hubSide(b: ModelBuilder, wall: Elevation) {
  // The Hub is up against its lower half, but for the end by the courtyard.
  const upper = STOREYS.slice(2);

  brickwork(
    wall,
    [
      { u: strip(HUB[0]), storeys: upper },
      { u: strip(HUB[1]), storeys: upper },
      { u: strip(HUB[2]), storeys: STOREYS },
      { u: [43.2, 52.6], storeys: [[-0.6, 3.05]] },
    ],
    -0.6
  );

  HUB.forEach((row, lot) =>
    (lot === 2 ? STOREYS : upper).forEach((y, k) =>
      windows(wall, row, y, { seed: 1000 + lot * 200 + k * 20, hood: lot > 1 })
    )
  );

  for (const y of [14.4, 18.6, 22.9, 27]) {
    b.use(WHITE);
    wall.disc(16.35, y, 0.62, FACE + 0.05, { sides: 12, back: FACE });
    b.use(0x343434, y > 20 ? 0x505050 : 0x090909);
    wall.disc(16.35, y, 0.44, FACE + 0.07, { sides: 12 });
  }

  // The way in from the courtyard, its corners cut off, under a steel canopy.
  b.use(CREAM);

  for (const [corner, way] of [
    [43.2, 1],
    [52.6, -1],
  ])
    wall.face(
      [
        [corner, 3.05, FACE],
        [corner + way * 1.5, 3.05, FACE],
        [corner, 1.5, FACE],
      ],
      [0, 0, 1]
    );

  panes(wall, { u: [43.2, 52.6], y: [-0.6, 3.05] }, GLASS, {
    rooms: 3,
    frames: 7,
    rails: [2.2],
    frame: 0x2e2e2e,
    lit: 1,
    glow: 0x80,
    seed: 77,
  });

  b.use(0x9c9c9c);

  wall.moulding(
    [42.4, 53.9],
    [
      [FACE, 3.3],
      [2.6, 3.6],
      [2.6, 3.85],
      [FACE, 3.55],
    ]
  );

  b.use(0x6e6e6e);
  seams(wall, [42.4, 53.9], [3.6, 3.85], 2.64, 1.4, 0.08);

  // Its name is on a dark plate by the corner.
  b.use(0x3e3e3e);
  wall.block([54.55, 55.85], [4.35, 5.05], FACE + 0.06, FACE);
  b.use(WHITE);
  wall.letters("Easterfield", [55.2, 4.74, FACE + 0.07], 0.17, {
    flat: true,
    depth: 0.01,
  });
  wall.letters("Building", [55.05, 4.48, FACE + 0.07], 0.17, {
    flat: true,
    depth: 0.01,
  });
}

function ends(b: ModelBuilder, north: Elevation, south: Elevation) {
  const [, , , , fifth, sixth] = STOREYS;
  const tall: Span = [25.5, sixth[1]];
  const upper = [...STOREYS.slice(0, 5), tall];
  brickwork(north, [{ u: strip(ENDS), storeys: upper }], -1);
  upper.forEach((y, k) => windows(north, ENDS, y, { seed: 2000 + k * 9 }));

  // The balcony that runs across under the top row.
  const [l, r] = strip(ENDS);
  b.use(WHITE);
  north.block([l - 0.3, r + 0.3], [fifth[1] + 0.3, 24.85], 1.15, FACE);
  rail(
    b,
    [
      north.at([l - 0.25, 24.85, FACE]),
      north.at([l - 0.25, 24.85, 1.1]),
      north.at([r + 0.25, 24.85, 1.1]),
      north.at([r + 0.25, 24.85, FACE]),
    ],
    { tall: 0.95, every: 1.5 }
  );
  north.row([l, r], [24.85, 25.75], 1.1, 0.3, 0.035);

  for (const [from, to] of [
    [2.4, 3.9],
    [14.6, 16.4],
    [18.2, 19.3],
  ]) {
    b.use(WHITE);
    north.block([from - 0.15, to + 0.15], [1.55, 3.05], FACE + 0.08, FACE);
    panes(north, { u: [from, to], y: [1.7, 2.9] }, FACE + 0.1, {
      frames: 2,
      rails: [2.4],
      frame: SASH,
      seed: 610 + from,
    });
  }

  const storeys = STOREYS.slice(1);
  brickwork(south, [{ u: strip(ENDS), storeys }], 8);
  storeys.forEach((y, k) =>
    windows(south, ENDS, y, { seed: 2100 + k * 9, hood: false })
  );
}

/** The rooms on the roof, and what's on theirs. */
function roof(b: ModelBuilder) {
  b.use(ROOF);
  deck(b, [-30.4, 25.6], [-7.6, 12.4], 28.97);
  b.use(WHITE);

  // The coping round the edge.
  const round = [
    CORNERS.northWest,
    CORNERS.southWest,
    CORNERS.southEast,
    CORNERS.northEast,
  ];

  round.forEach((from, i) => {
    const wall = side(b, from, round[(i + 1) % 4]);

    wall.moulding(
      [-0.24, wall.length + 0.24],
      [
        [0.24, 29.86],
        [0.24, 30.06],
        [-0.24, 30.06],
        [-0.24, 28.95],
      ],
      false
    );
  });

  // The long pale one, with a round end to the north.
  const CURVE = 1.3;
  const [near, far] = [19.75, -5.95];

  const line = [
    [far, -4.05],
    [near - CURVE, -4.05],
    [near - CURVE * 0.3, -4.05 + CURVE * 0.3],
    [near, -4.05 + CURVE],
    [near, 9.05 - CURVE],
    [near - CURVE * 0.3, 9.05 - CURVE * 0.3],
    [near - CURVE, 9.05],
    [14, 9.05],
  ] as const;

  b.use(0x868686);

  for (let i = 1; i < line.length; i++) {
    const wall = side(b, line[i], line[i - 1]);
    patch(wall, [0, wall.length], [28.9, 32.15], 0.04);
  }

  const louvres = side(b, [13.6, -4.05], [1, -4.05]);
  b.use(WHITE);
  bar(louvres, [0, louvres.length], [31.02, 31.16], 0.5, 0.04);
  panes(louvres, { u: [0, louvres.length], y: [30.05, 31] }, 0.08, {
    rooms: 5,
    frames: 9,
    frame: PALE,
    wide: 0.12,
    lit: 0.4,
    seed: 71,
  });

  b.use(PALE);
  deck(b, [14, near - 0.3], [-3.75, 8.75], 32.12);
  b.use(0xa8a8a8);
  deck(b, [far, 14], [-4.05, 2], 32.55);
  b.use(0x9a9a9a);
  deck(b, [far, 0.45], [2, 12.4], 32.4);
  deck(b, [-11.2, far], [7.2, 12.4], 32.4);

  const low = side(b, [-11.2, 12.42], [0.45, 12.42]);
  b.use(0xa4a4a4);
  patch(low, [0, low.length], [30, 32.38], 0.08);

  for (const u of [0.9, 3.5, 7.5, 10.4]) {
    b.use(0x383838, 0x0c0c0c);
    patch(low, [u, u + 1.3], [30.35, 31.2], 0.12);
  }

  // The brick one beside it.
  const brick: { u: Span; v: Span }[] = [
    { u: [0.45, 7.2], v: [2.3, 12.42] },
    { u: [7.2, 13.2], v: [2.3, 9.1] },
  ];

  for (const { u, v } of brick) {
    b.use(0x464646);
    deck(b, u, v, 32.86);
  }

  b.use(PALE);

  const room = [
    [0.45, 2.3],
    [0.45, 12.45],
    [7.2, 12.45],
    [7.2, 9.1],
    [13.2, 9.1],
    [13.2, 2.3],
  ] as const;

  room.forEach((from, i) => {
    const wall = side(b, from, room[(i + 1) % room.length]);
    b.use(PALE);
    wall.block([-0.12, wall.length + 0.12], [33.3, 33.48], 0.1, -0.35);
    b.use(BRICK);
    patch(wall, [-0.05, wall.length + 0.05], [30, 33.3], 0.05);
    patch(wall, [0, wall.length], [32.8, 33.3], -0.3);
  });

  const face = side(b, room[1], room[2]);
  b.use(WHITE);
  patch(face, [3.4, 5.1], [30.5, 32.5], 0.12);
  b.use(DARK);
  patch(face, [3.75, 4.75], [30.85, 32.15], 0.15);

  for (let i = 0; i < 7; i++) {
    const [u, v] = [8 + roll(i * 3) * 4.4, 3.2 + roll(i * 5 + 1) * 5];
    box(b, around(u, 0.3), around(v, 0.3), [32.86, 33.5], 0x787878, 0x8c8c8c);
  }

  // The lift's room, the tanks' and the coolers.
  const lift: { u: Span; v: Span; top: number; lid: number }[] = [
    { u: [-18.6, -11.3], v: [-4.4, 1.2], top: 33.35, lid: PALE },
    { u: [-18.6, -13], v: [2.3, 7], top: 33.2, lid: 0x505050 },
    { u: [-18, -14.7], v: [7, 12.42], top: 33.2, lid: 0x5a5a5a },
  ];

  for (const { u, v, top, lid } of lift) {
    b.use(lid);
    deck(b, u, v, top - 0.62);

    for (const wall of Object.values(sides(b, u, v))) {
      b.use(BRICK);
      patch(wall, [-0.05, wall.length + 0.05], [28.9, top], 0.05);
    }

    b.use(PALE);
    rim(b, [u[0] - 0.06, u[1] + 0.06], [v[0] - 0.06, v[1] + 0.06], {
      top: top + 0.03,
      floor: top - 0.62,
    });
  }

  const door = side(b, [-11.3, -4.4], [-18.6, -4.4]);
  b.use(WHITE);
  patch(door, [2.75, 4.75], [28.95, 31.9], 0.08);
  b.use(0x565656);
  patch(door, [3.05, 4.45], [28.95, 31.7], 0.11);
  chiller(b, [-17.6, -15.1], [7.5, 12], [32.4, 33.1], [1, 2]);
  chiller(b, [-10, -7.5], [3.5, 6], [28.95, 31.1], [3, 3]);

  // Flues, and the ladder's cage at the edge.
  b.use(0x9a9a9a);

  for (let i = 0; i < 6; i++) {
    const [u, v] = [-17.8 + (i % 3) * 1.6, 3.4 + Math.floor(i / 3) * 1.9];
    b.sides = 6;
    b.cylinder(at(u, v, 32.5), at(u, v, 33.5), 0.2);
  }

  b.use(WHITE);

  for (const v of [9.5, 10.2])
    rod(b, at(10.6, v, 28.9), at(10.6, v, 32.4), 0.035);

  for (let y = 29.6; y < 32.4; y += 0.7)
    rod(b, at(10.6, 9.5, y), at(10.6, 10.2, y), 0.03);
}

/** The shelter over the steps down to the bus stops on Kelburn Parade. */
function shelter(b: ModelBuilder, glass: Panes) {
  const u: Span = [2.3, 11.8];
  const v: Span = [-17.9, -9.3];
  const { north, east, south, west } = sides(b, u, v);
  b.use(0x929292);

  const top = [
    at(u[0], v[0], 7.95),
    at(u[1], v[0], 7.95),
    at(u[1], v[1], 8.6),
    at(u[0], v[1], 8.6),
  ];

  b.polygon(at(7, -13.6, 0), top);
  b.use(0x7c7c7c);
  b.polygon(
    at(7, -13.6, 30),
    top.map(([x, y, z]) => [x, y - 0.3, z] as const)
  );

  for (let k = 0; k <= 12; k++) {
    const along = u[0] + ((u[1] - u[0]) * k) / 12;
    b.use(k % 12 ? 0xa8a8a8 : 0x6a6a6a);
    rod(b, at(along, v[0], 7.95), at(along, v[1], 8.62), 0.07);
  }

  b.use(0x8a8a8a);
  rod(b, at(u[0], v[0], 7.85), at(u[1], v[0], 7.85), 0.16);
  rod(b, at(u[0], v[1], 8.5), at(u[1], v[1], 8.5), 0.16);

  // Concrete below, and glass on the side to the road and the north.
  b.use(0x848484);
  patch(west, [0, west.length], [-5.2, 1], 0);
  bar(west, [0, west.length], [0.8, 1.05], 0.12);
  patch(north, [0, north.length], [-5.2, 0.9], 0);
  patch(south, [0, south.length], [-3, 1], 0);
  b.use(0x4a4a4a);
  patch(south, [0, south.length], [1, 7.9], 0);
  deck(b, u, v, 0.95);
  b.use(0x4a4a4a, 0x303030);
  patch(east, [0, east.length], [0.9, 8.3], -0.1);

  // Its north end runs on to the building behind.
  const [near, far] = [7.4, 12.05];
  const wall = -7.5;
  b.use(0x929292);
  deck(b, [near, far], [v[1], wall], 8.58);
  b.use(0x5a5a5a);
  patch(side(b, [far, wall], [far, v[1] - 0.05]), [0, 1.85], [-2, 8.58], 0);
  patch(side(b, [near, v[1]], [near, wall]), [0, 1.8], [-2, 8.58], 0);

  glass.add(west, { u: [0, west.length], y: [1.05, 7.7] }, 0, 6, 3, CLEAR);
  glass.add(north, { u: [0, north.length], y: [3.4, 7.8] }, 0, 5, 2, CLEAR);
  b.use(DARK);
  seams(west, [0, west.length], [1, 7.8], 0.03, 1.6, 0.1);
  b.use(0x808080, 0x9c9c9c);
  deck(b, [4, 10], [-13.7, -13.5], 7.6, false);

  // The terrace beside it, with steps down to the road at its far end. Its walls
  // are the city's, faced in concrete so no windows light up in them.
  b.use(0x868686);

  for (const [p, q] of [
    [
      [29.7, 4],
      [29.3, -13.47],
    ],
    [
      [29.3, -13.47],
      [25.66, -13.4],
    ],
    [
      [25.66, -13.4],
      [16.8, -13.18],
    ],
  ] satisfies [Place, Place][]) {
    const face = side(b, p, q);
    patch(face, [-0.05, face.length + 0.05], [-8.2, 1.58], FACE);
  }

  const end = side(b, [25.66, -13.4], [25.56, -16.94]);
  patch(end, [0, end.length + 0.05], [-8.2, -3.82], FACE);

  // Down by the steps, each stretch with the height of its top at both ends.
  for (const [p, q, left, right] of [
    [[25.56, -16.94], [23.1, -16.85], -3.14, -1.64],
    [[23.1, -16.85], [20.26, -16.77], -1.64, -1.04],
    [[20.26, -16.77], [12, -16.63], -1.04, 1.56],
  ] satisfies [Place, Place, number, number][]) {
    const face = side(b, p, q);

    face.face(
      [
        [0, -8.2, FACE],
        [face.length, -8.2, FACE],
        [face.length, right, FACE],
        [0, left, FACE],
      ],
      [0, 0, 1]
    );
  }

  b.use(WHITE);
  rail(b, [at(12.2, -17.6, 0.95), at(24.8, -17.6, 0.95), at(24.8, -9, 0.95)], {
    every: 2.6,
  });
}

/** The dark glass front between Easterfield and Maclaurin. */
function link(b: ModelBuilder) {
  const wall = side(b, [-30.4, -7.07], [-37.2, -7.07]);
  b.use(0x5a5a5a);
  deck(b, [-37.2, -30.4], [-6.9, 8.9], 8.32);
  panes(wall, { u: [0, wall.length], y: [0, 7.9] }, 0.08, {
    rooms: 3,
    frames: 4,
    rails: [2.5, 5.2],
    frame: 0x2c2c2c,
    wide: 0.1,
    tones: [0x34, 0x38],
    lit: 1,
    glow: 0x54,
    seed: 31,
  });
  b.use(WHITE);
  wall.block([-0.1, wall.length], [7.9, 8.5], 0.16);
  b.use(0x5c5c5c);
  wall.block([wall.length - 0.55, wall.length + 0.1], [-0.4, 8.45], 0.14);
}

/** The little glass porch at the corner by the courtyard. */
function porch(b: ModelBuilder) {
  const walls = sides(b, [25.6, 29.8], [1, 8]);

  for (const [way, wall] of Object.entries(walls)) {
    if (way === "south") continue;

    b.use(0x7c7c7c);
    patch(wall, [0, wall.length], [-4.5, 0.1], 0.06);

    panes(wall, { u: [0, wall.length], y: [0.1, 3.05] }, 0.05, {
      frames: Math.round(wall.length / 1.4),
      rails: [2.2],
      frame: 0x303030,
      wide: 0.12,
      lit: 1,
      glow: 0x64,
      seed: 88,
    });

    b.use(DARK);
    wall.block([-0.4, wall.length + 0.4], [3.05, 3.5], 0.4);
  }

  b.use(0x747474);
  deck(b, [25.7, 30], [0.8, 8.2], 3.53);
}

function build() {
  const b = new ModelBuilder();
  const glass = new Panes();
  parade(b, side(b, CORNERS.northWest, CORNERS.southWest));
  hubSide(b, side(b, CORNERS.southEast, CORNERS.northEast));

  ends(
    b,
    side(b, CORNERS.northEast, CORNERS.northWest),
    side(b, CORNERS.southWest, CORNERS.southEast)
  );

  roof(b);
  shelter(b, glass);
  link(b);
  porch(b);

  return { solid: b.build(), glass: glass.build() };
}

export const easterfield: Civic = {
  id: "easterfield",
  name: "Easterfield Building",
  osm: 38139366,
  site: [1748048.8, 5427642.1, 100.9],
  gone: [
    {
      outline: CAMPUS.outline([
        [2.1, -18.1],
        [12.1, -18.1],
        [12.1, -7.4],
        [2.1, -7.4],
      ]),
      high: 8.8,
    },
    {
      outline: CAMPUS.outline([
        [14.4, 12.5],
        [25.8, 12.5],
        [25.8, 16.3],
        [14.4, 16.3],
      ]),
      high: 4.2,
    },
  ],
  create: build,
};

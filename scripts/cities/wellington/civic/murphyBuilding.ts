import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { Elevation, type Opening, type Span } from "./elevation";
import { kelburn, plantRoom, tower } from "./kelburnTowers";
import { rod } from "./majesticCentre";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { around } from "./reserveBank";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Murphy Building, Victoria University: a pale concrete tower of nine
// storeys on a brick podium with a terrace, an eight-sided lecture theatre at
// its street corner, and at its south end the long low block that the
// overbridge comes into.
//
// The tower's storeys, bays and plant room, and the outlines and heights of
// everything else, were measured off the council's aerial photos (2022 and
// 2025). The theatre's brick piers, its open corner with white rails and its
// ledge, and the building's name, are from a photo of April 2026 up the
// Parade; the brick and pale concrete under the terrace, the south block's
// windows, and its bands of glass and ribbed metal under a wide dark roof,
// from others of February to June 2026, all Panamitsu's on Wikimedia Commons.
//
// Guessed: how the podium's wall goes on where trees hide it, the lobbies on
// the terrace, the south block's back, and all that's behind the glass.

const WALL = 0x929292;
const SILL = 0xa4a4a4;
const BLACK = 0x3a3a3a;
const BRICK = 0x686868;
const PAVING = 0x626262;
const PALE = 0x9c9c9c;
const CONCRETE = 0x828282;
const SLATE = 0x505050;
const RAIL = 0xb4b4b4;
const TIN = 0x5c5c5c;
const ALLOY = 0x8c8c8c;
const GLASS = 0x343434;

const { at, block, deck, outline, place, side } = kelburn;

/** The tower's walls. */
const [SOUTH, NORTH] = [-12.65, 8.95];
const [WEST, EAST] = [-20.15, 1.46];

const TERRACE = 8.45;

/** The street's side of the podium, from the bridge to the theatre. */
const EDGE = 8.35;
const PODIUM: Span = [-20.6, 4.65];

function theTower(b: ModelBuilder) {
  tower(b, {
    south: SOUTH,
    north: NORTH,
    west: WEST,
    east: EAST,
    foot: 7,
    head: 34.85,
    crown: 36.1,
    storeys: 9,
    seed: 3,
    tones: { wall: WALL, sill: SILL, frame: BLACK, spandrel: 0x4a4a4a },
  });

  plantRoom(b, [-7, 3.1], [-14.4, -4.2], [35.8, 35.8, 40.3, 42], 0x8c8c8c);

  // On its roof: a hatch and the fans, and a vent out of its east side.
  for (const [u, v, half] of [
    [0.6, -11.4, 0.75],
    [-2.6, -12.2, 0.5],
    [-3.4, -9.2, 0.6],
  ]) {
    b.use(0x868686);
    block(b, [u - half, u + half], [v - half, v + half], [41.95, 42.35]);
  }

  b.use(0x7a7a7a);
  block(b, [-4.6, -3.3], [-4.25, -4], [37.9, 38.8]);
}

/** Eight-sided, its sides in the order they're seen in from outside. */
const THEATRE: Place[] = (
  [
    [16.7, -2.6],
    [7.9, -2.6],
    [4.65, 0.4],
    [4.65, 9.45],
    [7.85, 12.77],
    [16.8, 12.77],
    [20.05, 9.72],
    [20.05, 0.45],
  ] satisfies Span[]
).map(([u, v]) => place(u, v));

/** The side that has the building's name, at the corner of the street. */
const NAMED = 5;

/** White pipes across an opening, four high. */
function rails(b: ModelBuilder, wall: Elevation, [l, r]: Span, v: number) {
  b.use(RAIL);

  for (const y of [0.3, 0.55, 0.8, 1.08])
    rod(
      b,
      wall.at([l, 4.95 + y, v]),
      wall.at([r, 4.95 + y, v]),
      y > 1 ? 0.035 : 0.02
    );

  for (const u of [l + 0.05, (l + r) / 2, r - 0.05])
    rod(b, wall.at([u, 4.95, v]), wall.at([u, 6.03, v]), 0.025);
}

function theatre(b: ModelBuilder) {
  b.use(BRICK);

  around(b, THEATRE, [
    [-1.1, -3],
    [-1.1, 3.55],
  ]);

  b.use(0x707070);

  around(b, THEATRE, [
    [-1.06, 3.5],
    [-1.06, 4.45],
    [0.05, 4.55],
  ]);

  b.use(PALE);

  around(b, THEATRE, [
    [0.05, 4.55],
    [0.12, 4.6],
    [0.12, 4.95],
    [-1.7, 4.95],
  ]);

  b.use(0x424242, 0x0a0a0a);

  around(b, THEATRE, [
    [-0.8, 4.95],
    [-0.8, 7.4],
  ]);

  THEATRE.forEach((p, i) => {
    const wall = new Elevation(b, p, THEATRE[(i + 1) % THEATRE.length]);
    const long = wall.length;

    // Long sides have six piers with slits between, and the corners two.
    const piers: Span[] =
      i % 2 && long < 6
        ? [
            [0.9, 1.9],
            [long - 1.6, long - 0.6],
          ]
        : Array.from({ length: 6 }, (_, k): Span => {
            const every = (long - 1.24) / 5;

            return [k * every, k * every + 1.24];
          });

    b.use(BRICK);

    for (const span of piers) wall.block(span, [4.95, 7.4], 0, -0.8, "upright");

    if (i === NAMED) {
      for (const span of [
        [0.1, 0.9],
        [1.9, long - 1.6],
        [long - 0.6, long - 0.1],
      ] satisfies Span[])
        rails(b, wall, span, -0.12);

      const sign: Span = [long / 2 - 0.9, long / 2 + 0.9];
      b.use(0x4c4c4c);
      wall.block(sign, [1.75, 2.75], -1.02, -1.1);
      b.use(RAIL);

      for (const [text, y] of [
        ["MURPHY", 2.32],
        ["BUILDING", 1.95],
      ] as const)
        wall.letters(text, [long / 2, y, -1.015], 0.24, {
          flat: true,
          depth: 0.01,
        });
    }
  });

  // A dark gutter, and a roof of eight sides over it.
  b.use(0x484848);

  around(b, THEATRE, [
    [-0.8, 7.38],
    [0.2, 7.38],
    [0.2, 7.78],
    [-0.75, 7.78],
    [-0.75, 8.5],
  ]);

  const [x, y, z] = at(11.4, 4.8, 9.9);

  const eaves = THEATRE.map(([p, q]): Vec => {
    const long = Math.hypot(p - x, q - z);
    const k = (long - 0.8) / long;

    return [x + (p - x) * k, 8.52, z + (q - z) * k];
  });

  eaves.forEach((p, i) => {
    b.use(0x545454);
    b.triangle([x, 0, z], p, eaves[(i + 1) % eaves.length], [x, y, z]);
    b.use(0x606060);
    rod(b, p, [x, y, z], 0.05);
  });

  // The planter wraps round the corner, with a white rail on it.
  const line: Span[] = [
    [20.6, 4],
    [20.6, 9.9],
    [17, 13.35],
    [12.4, 13.35],
  ];

  for (let i = 1; i < line.length; i++) {
    const wall = side(b, line[i], line[i - 1]);
    b.use(0x565656);
    wall.block([0, wall.length], [-2, 1.05], 0, -0.3);
    b.use(RAIL);
    rod(b, wall.at([0, 1.4, -0.15]), wall.at([wall.length, 1.4, -0.15]), 0.03);

    for (let u = 0.3; u < wall.length; u += 1.3)
      rod(b, wall.at([u, 1.05, -0.15]), wall.at([u, 1.4, -0.15]), 0.02);
  }
}

/** A lobby on the terrace, in the tower's lee: glass under a concrete roof. */
const LOBBY: Place[] = (
  [
    [SOUTH + 1, EAST],
    [SOUTH, -2.5],
    [-13.7, -2.5],
    [-13.65, 4],
    [-5.8, 5.6],
    [-0.8, 5.6],
    [3.4, 4],
    [3.4, EAST],
  ] satisfies Span[]
).map(([u, v]) => place(u, v));

function terrace(b: ModelBuilder) {
  b.use(PAVING);
  deck(b, [PODIUM[0], PODIUM[1] + 0.3], [EAST - 0.3, EDGE], TERRACE);
  deck(b, [PODIUM[0], SOUTH + 0.3], [-9, EAST], TERRACE);

  // Its lobby is only seen by its outer walls.
  LOBBY.forEach((p, i) => {
    if (i < 2 || i === 7) return;

    const wall = new Elevation(b, p, LOBBY[(i + 1) % LOBBY.length]);
    const chance = roll(50 + i);

    b.use(GLASS, chance < 0.6 ? 0x505050 : 0x101010);
    patch(wall, [0, wall.length], [TERRACE, 11.5], -0.3);
    b.use(BLACK);

    const bars = Math.max(1, Math.round(wall.length / 1.3));

    for (let k = 0; k <= bars; k++) {
      const u = (wall.length * k) / bars;
      patch(wall, [u - 0.04, u + 0.04], [TERRACE, 11.5], -0.27);
    }

    b.use(CONCRETE);
    wall.block([0, wall.length], [TERRACE, 8.95], -0.2, -0.4);
    wall.block([-0.05, wall.length + 0.05], [11.45, 12.35], 0, -0.4);
  });

  b.use(0x787878);

  // Convex by halves, as a flat shape has to be.
  sheet(
    b,
    [0, 1, 6, 7].map((i): Vec => [LOBBY[i][0], 12.35, LOBBY[i][1]])
  );

  sheet(
    b,
    [1, 2, 3, 4, 5, 6].map((i): Vec => [LOBBY[i][0], 12.35, LOBBY[i][1]])
  );

  // The street's side: a deep pale edge over a wall that's set back.
  const wall = side(b, [PODIUM[0], EDGE], [PODIUM[1], EDGE]);
  const long = wall.length;

  // Brick with tall slits in pairs, and two steps of pale concrete over it.
  const slits = Array.from({ length: 6 }, (_, i) => 2.3 + i * 4.1).flatMap(
    (u): Opening[] => [
      { u: [u, u + 0.6], y: [4.3, 7] },
      { u: [u + 1.15, u + 1.75], y: [4.3, 7] },
    ]
  );

  b.use(BRICK);
  wall.skin([0, long], [-1.5, 7], -0.15, slits, -0.45);

  slits.forEach(({ u, y }, i) => {
    b.use(GLASS, roll(80 + Math.floor(i / 2)) < 0.4 ? 0x5a5a5a : 0x0c0c0c);
    patch(wall, u, y, -0.42);
  });

  b.use(PALE);
  wall.block([0, long], [7, 7.65], 0.05, -0.2);
  wall.block([0, long], [7.65, 8.75], -0.12, -0.5);

  const south = side(b, [PODIUM[0], 5], [PODIUM[0], EDGE]);
  b.use(CONCRETE);
  patch(south, [0, south.length], [-1, 8.7], 0);

  // Its rail, and by the bridge a planter that the stair comes down behind.
  b.use(RAIL);

  for (const [y, half] of [
    [9.72, 0.05],
    [9.4, 0.02],
    [9.12, 0.02],
  ])
    rod(b, wall.at([7.5, y, -0.25]), wall.at([long, y, -0.25]), half);

  for (let u = 7.5; u <= long; u += 1.95)
    rod(b, wall.at([u, 8.7, -0.25]), wall.at([u, 9.7, -0.25]), 0.03);

  b.use(PALE);
  block(b, [-15.6, -13.2], [EDGE - 2.6, EDGE - 0.4], [TERRACE, 9.25]);

  // By the footpath the bridge's columns stand in a low wall with plants.
  b.use(0x6a6a6a);
  block(b, [-25, -15.9], [12.95, 13.2], [-2, 1.45]);
  block(b, [-15.9, -15.6], [9.6, 13.2], [-2, 1.45]);
}

type Sides = { u: Span; v: Span };

/** The south block's walls, set in under its roof, and the roof's edge. */
const BLOCK = { u: [-37.9, -19.6], v: [-13.4, 5.05] } satisfies Sides;
const EAVES = { u: [-39.3, -17.7], v: [-14.7, 6.3] } satisfies Sides;

const square = ([s, n]: Span, [w, e]: Span): Place[] => [
  place(n, w),
  place(s, w),
  place(s, e),
  place(n, e),
];

function southBlock(b: ModelBuilder) {
  const corners = square(BLOCK.u, BLOCK.v);

  const walls = corners.map(
    (p, i) => new Elevation(b, p, corners[(i + 1) % 4])
  );

  b.use(SLATE);

  around(b, corners, [
    [0, -1],
    [0, 14.3],
  ]);

  // Two storeys of glass with ribbed metal under each.
  for (const [low, sill, top] of [
    [14.3, 15.72, 17.27],
    [17.27, 18.6, 21.5],
  ]) {
    b.use(TIN);

    around(b, corners, [
      [0, low],
      [0.06, low],
      [0.06, sill],
      [0, sill],
    ]);

    b.use(0x444444);

    for (let y = low + 0.26; y < sill - 0.1; y += 0.27)
      around(b, corners, [
        [0.07, y],
        [0.07, y + 0.07],
      ]);

    walls.forEach((wall, i) => {
      const rooms = 4;

      for (let k = 0; k < rooms; k++) {
        const chance = roll(300 + i * 41 + k * 7 + low * 10);
        const [l, r] = [k, k + 1].map((n) => (wall.length * n) / rooms);

        b.use(0x4a4a4a, chance < 0.4 ? 0x747474 : 0x0c0c0c);
        patch(wall, [l, r], [sill, top], 0.015);
      }

      b.use(ALLOY);
      const bars = Math.round(wall.length / 1.16);

      for (let k = 1; k < bars; k++) {
        const u = (wall.length * k) / bars;
        patch(wall, [u - 0.03, u + 0.03], [sill, top], 0.03);
      }

      patch(wall, [0, wall.length], [top - 1.05, top - 0.99], 0.03);
    });
  }

  // The storeys below have wide windows in black frames, on the sides seen.
  for (const [wall, wide] of [
    [
      walls[1],
      [
        [0.9, 4.6],
        [5.6, 9.3],
        [10.3, 13.6],
        [14.6, 18.2],
      ],
    ],
    [
      walls[2],
      [
        [1.2, 5.3],
        [6.1, 9.3],
        [10.1, 13.1],
        [14, 17.4],
      ],
    ],
  ] satisfies [Elevation, Span[]][])
    for (const [low, high] of [
      [11.6, 13.65],
      [8.2, 10.3],
      [4.8, 6.95],
    ])
      for (const [l, r] of wide) {
        // The way in is there, in brick, beside the podium.
        if (wall === walls[2] && l > 13.5 && low !== 8.2) continue;

        const lit = roll(low * 40 + l * 9) < 0.4;
        const panes = Math.round((r - l) / 1.1);

        b.use(GLASS, lit ? 0x747474 : 0x0c0c0c);
        patch(wall, [l, r], [low, high], 0.02);
        b.use(0x3a3a3a);

        for (let k = 0; k <= panes; k++) {
          const u = l + ((r - l) * k) / panes;
          patch(wall, [u - 0.05, u + 0.05], [low, high], 0.035);
        }

        patch(wall, [l, r], [high - 0.6, high - 0.52], 0.035);
      }

  b.use(BRICK);
  patch(walls[2], [14, 18.3], [0, 7.4], 0.02);
  b.use(0x5a5a5a, 0x9a9a9a);
  patch(walls[2], [15.2, 17.4], [3, 6.4], 0.035);
  b.use(0x6e6e6e);

  for (const u of [15.2, 16.3, 17.4])
    patch(walls[2], [u - 0.06, u + 0.06], [3, 6.4], 0.05);

  // A downpipe by the bridge, on the street's side.
  b.use(0x5a5a5a);
  walls[2].block([13.5, 13.62], [0, 21.5], 0.16);

  roof(b);
}

/** Folded sheets of metal: a high part to the north, and a low one round it. */
function roof(b: ModelBuilder) {
  const [s, n] = EAVES.u;
  const [w, e] = EAVES.v;
  const eaves = square(EAVES.u, EAVES.v);

  b.use(0x484848);

  sheet(
    b,
    eaves.map(([x, z]) => [x, 21.5, z]),
    false
  );

  b.use(0x747474);

  around(b, eaves, [
    [0, 21.5],
    [0.04, 21.5],
    [0.04, 21.85],
    [-0.3, 21.85],
  ]);

  const ridge = at(-26.6, -4.8, 23);
  const valley = at(-31, -6.6, 22.6);
  const under = (points: Vec[]) => sheet(b, points);

  b.use(0x8e8e8e);
  under([at(n, e, 21.85), at(n, 1.8, 22.1), ridge]);
  under([at(n, e, 21.85), at(s, e, 21.85), ridge]);
  b.use(0xa8a8a8);
  under([at(s, e, 21.85), ridge, valley]);
  under([at(s, e, 21.85), at(s, w, 21.85), valley]);
  under([at(s, w, 21.85), at(-31, w, 21.9), valley]);

  // The high part, with a dark wall under its edge.
  const high: Vec[] = [
    at(n - 0.05, w, 24.2),
    at(n - 0.05, 1.8, 23),
    at(-27.7, -6.5, 23.6),
    at(-31.2, -6.5, 23.65),
    at(-31.2, w, 24.2),
  ];

  const inside = at(-24, -9, 22);

  high.forEach((p, i) => {
    const q = high[(i + 1) % high.length];
    b.use(0x4e4e4e);
    b.quad(inside, [p[0], 21.6, p[2]], [q[0], 21.6, q[2]], q, p);
    b.use(0xb8b8b8);
    rod(b, p, q, 0.16);
  });

  const bend = at(-27.7, w, 24.2);
  b.use(0xa0a0a0);
  under([high[0], high[1], high[2], bend]);
  under([bend, high[2], high[3], high[4]]);

  for (const [u, v] of [
    [-22, -9],
    [-27, -11.5],
  ]) {
    b.use(0x8a8a8a);
    block(b, [u - 0.6, u + 0.6], [v - 0.9, v + 0.9], [23.4, 24.7]);
  }

  // The way across from the tower to it.
  b.use(SLATE);
  block(b, [BLOCK.u[1], SOUTH], [-7.5, -3.4], [0, 20.2]);

  for (const wall of [
    side(b, [BLOCK.u[1], -3.4], [SOUTH, -3.4]),
    side(b, [SOUTH, -7.5], [BLOCK.u[1], -7.5]),
  ])
    for (const y of [9.6, 13.2, 16.8]) {
      b.use(GLASS, y > 12 && y < 15 ? 0x6c6c6c : 0x0c0c0c);
      patch(wall, [0.6, wall.length - 0.6], [y, y + 2], 0.02);
      b.use(ALLOY);

      for (let k = 0; k < 4; k++) {
        const u = 0.6 + ((wall.length - 1.2) * k) / 3;
        patch(wall, [u - 0.035, u + 0.035], [y, y + 2], 0.035);
      }
    }
}

/** What's between the tower and the Hugh Mackenzie Building, to the court. */
function courtyard(b: ModelBuilder) {
  for (const [from, to] of [
    [
      [0.9, -9.3],
      [2, -12],
    ],
    [
      [2, -12],
      [-3.7, -14.2],
    ],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, from, to);
    const long = wall.length;

    b.use(BRICK);
    patch(wall, [0, long], [0, 10], 0.03);
    b.use(PALE);
    wall.block([-0.05, long + 0.05], [9.2, 10.05], 0.12, 0);
    wall.block([-0.05, long + 0.05], [5.9, 6.3], 0.1, 0);

    for (const [low, high] of [
      [6.9, 9.2],
      [2.7, 5.4],
    ]) {
      b.use(GLASS, low > 5 ? 0x6c6c6c : 0x141414);
      patch(wall, [0.35, long - 0.35], [low, high], 0.045);
      b.use(BLACK);

      const bars = Math.round(long);

      for (let k = 0; k <= bars; k++) {
        const u = 0.39 + ((long - 0.78) * k) / bars;
        patch(wall, [u - 0.04, u + 0.04], [low, high], 0.06);
      }
    }
  }
}

function build() {
  const b = new ModelBuilder();

  theTower(b);
  courtyard(b);
  theatre(b);
  terrace(b);
  southBlock(b);

  return { solid: b.build() };
}

export const murphyBuilding: Civic = {
  id: "murphy-building",
  name: "Murphy Building",
  osm: 179080386,
  site: [1748035.7, 5427737.3, 89.6],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [NORTH + 0.3, WEST - 0.3],
        [NORTH + 0.3, -2.9],
        [17, -2.9],
        [20.4, 0.2],
        [20.4, 10],
        [17, 13.2],
        [7.6, 13.2],
        [4.5, 10.2],
        [4.5, 9],
        [-26, 9],
        // Scaffolding stood by the bridge in the survey, and is long gone.
        [-26, 9.6],
        [-39.8, 9.6],
        [-39.8, -15.2],
        [-17.3, -15.2],
        [-17.3, -7.8],
        [SOUTH - 0.3, -7.8],
        [SOUTH - 0.3, WEST - 0.3],
      ]),
      high: 45,
    },
  ],
  create: build,
};

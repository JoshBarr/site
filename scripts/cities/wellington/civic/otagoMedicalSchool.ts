import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  bands,
  CONCRETE,
  courses,
  EDGE,
  feet,
  gallery,
  glazed,
  joints,
  LIP,
  mansard,
  mass,
  PANEL,
  pipe,
  plane,
  RAIL,
  round,
  STOREY,
  WEATHERED,
} from "./hospitalTowers";
import { bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The University of Otago's medical school in Newtown: a square tower of raw
// concrete with white galleries on all four sides and a dark ribbed top, a wing
// behind it with angled windows, the lecture theatres' wedge of a roof in front,
// and low roofs with white pipes between it and the hospital.
//
// The plan, the roofs and the heights are the council's 2022 blocks. The tower,
// its signs, the glass stairs and the lecture theatres' corner are off a photo
// on Wikimedia Commons (September 2022); the other sides are measured off the
// council's own aerial photos (2022), and the pipes off the one of 2025. It was
// shut for strengthening then, and it's drawn without the hoardings round it.
//
// Guessed: the foot of each side behind the trees, the wing's side to the
// hospital, the laboratory under its panels and the lecture theatres' north.

/** `u` is along Riddiford Street towards the north, `v` across it to the east. */
const ax = axes(-12);

const RAW = 0x727272;
const RIBBED = 0x464646;
const RIB = 0x585858;
const WHITE = 0xc0c0c0;
const DARK = 0x3e3e3e;
const LETTER = 0x4a4a4a;
const FOOT = -5;

/** The feet of the white edges, from the one that's round the roof down. */
const FLOORS = feet(27, 7);

/** The tower's own walls, and where its top starts. */
const TOWER = {
  along: [-14, 10.9],
  across: [-12.5, 12.8],
  deck: 27.9,
  eave: 31.9,
} as const;

/** One side's galleries, which stand out from the tower with open ends. */
function tier(
  b: ModelBuilder,
  glass: PaneBuilder,
  from: Place,
  to: Place,
  columns: readonly number[],
  reach = 3.5
) {
  const wall = ax.side(b, from, to);
  const along: Span = [0, wall.length];
  const deep = 1.7;

  gallery(wall, glass, {
    along,
    levels: FLOORS.slice(1),
    deep,
    columns,
    wide: 1.7,
    column: 0x7c7c7c,
    posts: 2.4,
    sill: 1,
    under: PANEL,
    head: FLOORS[0],
  });

  // The highest edge is the roof's, with nothing over it.
  b.use(EDGE);
  bar(wall, along, [FLOORS[0], TOWER.deck], 0, -deep);

  for (const foot of FLOORS) {
    b.use(EDGE);
    ends(wall, along, [foot, foot + LIP], 0, -reach);
  }

  b.use(RAW);
  ends(wall, along, [FOOT, FLOORS[0]], -deep, -reach);
  patch(wall, along, [FOOT, FLOORS[6]], -deep);

  // Its roof is a terrace, with a kerb.
  b.use(0x9a9a9a);
  wall.face(
    [
      [0, TOWER.deck, 0],
      [wall.length, TOWER.deck, 0],
      [wall.length, TOWER.deck, -reach],
      [0, TOWER.deck, -reach],
    ],
    [0, 1, 0]
  );
}

/** A white sign on a frame, with lamps on arms over it. */
function board(b: ModelBuilder, wall: Elevation, foot: number) {
  const { length } = wall;
  const top = foot + 1.1;

  b.use(0xc8c8c8);
  wall.block([0, length], [foot, top], 0, -0.12);
  b.use(DARK);

  for (let i = 0; i <= 5; i++) {
    const u = 0.4 + ((length - 0.8) * i) / 5;
    wall.block(
      [u - 0.05, u + 0.05],
      [TOWER.deck, top],
      -0.14,
      -0.24,
      "upright"
    );
  }

  b.use(LETTER);
  wall.letters("UNIVERSITY OF OTAGO", [length * 0.36, foot + 0.3, 0.02], 0.55, {
    depth: 0.02,
    flat: true,
  });
  patch(
    wall,
    [length * 0.72, length * 0.72 + 0.05],
    [foot + 0.22, foot + 0.9],
    0.02
  );
  wall.letters("Wellington", [length * 0.85, foot + 0.32, 0.02], 0.48, {
    depth: 0.02,
    flat: true,
  });

  for (let i = 0; i < 4; i++) {
    const u = length * (0.12 + i * 0.25);
    b.use(DARK);
    wall.face(
      [
        [u - 0.03, top, 0],
        [u + 0.03, top, 0],
        [u + 0.03, top + 0.5, 1.1],
        [u - 0.03, top + 0.5, 1.1],
      ],
      [0, 1, 0]
    );
    wall.block([u - 0.12, u + 0.12], [top + 0.44, top + 0.52], 1.3, 1.05);
  }
}

/** The university's board on the corner pier: its name and a plain shield. */
function badge(b: ModelBuilder, wall: Elevation, u: number) {
  const { deck } = TOWER;

  b.use(0xc8c8c8);
  wall.block([u - 1.2, u + 1.2], [deck - 1.2, deck + 3], 0.1, 0);
  b.use(LETTER);
  wall.letters("UNIVERSITY", [u, deck + 2.3, 0.12], 0.24, {
    depth: 0.02,
    flat: true,
  });
  wall.letters("OTAGO", [u, deck + 1.72, 0.12], 0.42, {
    depth: 0.02,
    flat: true,
  });
  b.use(0x5a5a5a);
  wall.face(
    [
      [u - 0.45, deck + 1.35, 0.12],
      [u - 0.45, deck + 0.7, 0.12],
      [u, deck + 0.15, 0.12],
      [u + 0.45, deck + 0.7, 0.12],
      [u + 0.45, deck + 1.35, 0.12],
    ],
    [0, 0, 1]
  );
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const { along, across, deck, eave } = TOWER;
  const [south, north] = along;
  const [west, east] = across;

  tier(b, glass, [4, -16], [-10.2, -16], [5.3, 11.4]);
  tier(b, glass, [-17.4, -8.8], [-17.4, 9], [2.9, 8.9, 15.2], 3.4);
  tier(b, glass, [-6.8, 15.9], [7.4, 15.9], [5.4, 11.6], 3.1);
  tier(b, glass, [14.5, 8.2], [14.5, -8], [7.6, 13.5], 3.6);

  // Blank concrete at the corners, and the ribbed top over it.
  const walls = [
    ax.side(b, [north, west], [south, west]),
    ax.side(b, [south, west], [south, east]),
    ax.side(b, [south, east], [north, east]),
    ax.side(b, [north, east], [north, west]),
  ];

  for (const wall of walls) {
    b.use(RAW);
    patch(wall, [0, wall.length], [FOOT, deck], 0);
    b.use(RIBBED);
    patch(wall, [0, wall.length], [deck, eave], 0);
    b.use(RIB);

    for (let i = 1; i < 25; i++) {
      const u = (wall.length * i) / 25;
      patch(wall, [u - 0.12, u + 0.12], [deck, eave - 0.1], 0.04);
    }
  }

  mansard(b, ax, along, across, [eave, 34.7], 3, 0x505050, {
    floor: 34.2,
    roof: 0x8a8a8a,
  });

  // The pier beside the west galleries, and those at the other corners.
  mass(b, ax, [4, 5.7], [-16, west], [FOOT, deck + 0.15], RAW, {
    sides: "nws",
    roof: RAW,
  });
  mass(b, ax, [-14.2, -9.6], [9, 12.95], [FOOT, eave], RAW, {
    sides: "swe",
    roof: RAW,
  });
  mass(b, ax, [-8.1, -6.8], [east, 15.9], [FOOT, deck + 0.1], RAW, {
    sides: "nes",
    roof: RAW,
  });
  mass(b, ax, [7.4, 13.8], [8.2, 13], [FOOT, 30.9], CONCRETE, { roof: RAW });
  mass(b, ax, [north, 14.4], [-12.2, -8], [FOOT, deck + 0.1], RAW, {
    sides: "new",
    roof: RAW,
  });

  // The tall one at the corner everybody sees, with a board on each face.
  const pier = { u: [-14.3, -10.2], v: [-12.8, -8.8] } as const;
  mass(b, ax, pier.u, pier.v, [FOOT, 32.6], RAW, { roof: WEATHERED });

  const faces = [
    ax.side(b, [pier.u[1], pier.v[0]], [pier.u[0], pier.v[0]]),
    ax.side(b, [pier.u[0], pier.v[0]], [pier.u[0], pier.v[1]]),
  ];

  for (const face of faces) {
    courses(face, [0, face.length], [23.2, 15.5, 7.8], 0x5a5a5a);
    badge(b, face, face.length / 2);
  }

  mass(b, ax, [-15.7, -10.2], [-13.9, -8.8], [FOOT, 13], CONCRETE, {
    roof: RAW,
  });

  board(b, ax.side(b, [3.4, -14.2], [-8.3, -14.2]), 30.2);
  board(b, ax.side(b, [-16.4, -7], [-16.4, 5.7]), 30.2);

  // A fat duct over the edge, and two steel flues behind the pier.
  b.use(DARK);
  pipe(b, ax, [-9.2, -13.2, 28], [-9.2, -13.2, 30.8], 0.32, 8);
  pipe(b, ax, [-9.2, -13.2, 30.8], [-9.6, -10.6, 34], 0.32, 8);
  b.use(0x6c6c6c);
  pipe(b, ax, [-8.6, -10.2, 33], [-8.6, -10.2, 36.4], 0.2, 6);
  pipe(b, ax, [-8, -10.2, 33], [-8, -10.2, 36.4], 0.2, 6);

  // The plant's own ribbed house, and the flues beside it.
  const plant: [Span, Span] = [
    [4, 11.2],
    [-12.6, -6],
  ];

  mass(b, ax, ...plant, [deck, 36.2], RIBBED);
  mansard(b, ax, ...plant, [36.2, 37.3], 1.4, 0x8a8a8a, { roof: 0x949494 });

  for (const wall of [
    ax.side(b, [plant[0][1], plant[1][0]], [plant[0][0], plant[1][0]]),
    ax.side(b, [plant[0][1], plant[1][1]], [plant[0][1], plant[1][0]]),
    ax.side(b, [plant[0][0], plant[1][0]], [plant[0][0], plant[1][1]]),
  ]) {
    b.use(RIB);

    for (let u = 0.45; u < wall.length; u += 0.9)
      patch(wall, [u - 0.12, u + 0.12], [deck + 0.2, 36.1], 0.04);
  }

  mass(b, ax, [11.2, 13], [-8.2, -6], [deck, 34], RAIL, { roof: RIBBED });
}

/** A stair in a tall glass case, whose roof slopes up to the tower. */
function glassStair(
  b: ModelBuilder,
  glass: PaneBuilder,
  corners: readonly (readonly [u: number, v: number, top: number])[],
  foot: number
) {
  const low = Math.min(...corners.map(([, , top]) => top));

  for (let i = 1; i < corners.length; i++) {
    const [p, q] = [corners[i - 1], corners[i]];
    const wall = ax.side(b, [p[0], p[1]], [q[0], q[1]]);
    const { length } = wall;

    b.use(0x565656);
    wall.face(
      [
        [0, foot, 0],
        [length, foot, 0],
        [length, q[2], 0],
        [0, p[2], 0],
      ],
      [0, 0, 1]
    );

    const across = Math.max(2, Math.round(length / 0.95));

    for (let y = foot + 1; y < low - 2; y += STOREY)
      glazed(
        wall,
        glass,
        { u: [0.08, length - 0.08], y: [y, Math.min(y + STOREY, low - 0.2)] },
        0.06,
        across
      );

    // White frames, two to a floor.
    b.use(WHITE);

    for (let y = foot + 1; y < low; y += STOREY / 2)
      patch(wall, [0, length], [y - 0.05, y + 0.05], 0.12);

    for (let k = 0; k <= across; k++) {
      const u = Math.min(Math.max((length * k) / across, 0.05), length - 0.05);
      patch(wall, [u - 0.045, u + 0.045], [foot, low - 0.1], 0.13);
    }
  }

  b.use(0x545454);
  plane(b, ax, corners);
}

/** The wing: angled windows on one side, and galleries on the other. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const [south, west, east] = [15, 7, 18.7];
  const top = 32.5;

  // Its far end runs into the ward block, which stands at an angle to it.
  const back = { west: 46.5, east: 41 };

  b.use(RAW);
  const end = ax.side(b, [south, west], [south, east]);
  patch(end, [0, end.length], [FOOT, 25.5], 0);
  joints(end, [0, end.length], [FOOT, 25.5], 1.9);
  bands(end, [0, end.length], FLOORS.slice(1), 0.05, 0x8a8a8a);
  b.use(RIBBED);
  patch(end, [0, end.length], [25.5, top], 0);

  const sides = [
    ax.side(b, [back.west, west], [south, west]),
    ax.side(b, [south, east], [back.east, east]),
  ];

  for (const wall of sides) {
    const { length } = wall;

    b.use(RAW);
    patch(wall, [0, length], [FOOT, 25.6], 0);
    b.use(RIBBED);
    patch(wall, [0, length], [25.6, 31.6], 0);
    glazed(wall, glass, { u: [0.4, length - 0.4], y: [26.9, 28.6] }, 0.06, 14);

    // Pale fins from top to bottom of the ribbed part.
    b.use(0x929292);
    const n = Math.round(length / 1.55);

    for (let i = 0; i <= n; i++) {
      const u = 0.1 + ((length - 0.2) * i) / n;
      wall.face(
        [
          [u, 25.7, 0.5],
          [u, 30.6, 0.35],
          [u, 30.6, 0],
          [u, 25.7, 0],
        ],
        [1, 0, 0]
      );
      wall.face(
        [
          [u - 0.08, 25.7, 0.5],
          [u, 25.7, 0.5],
          [u, 30.6, 0.35],
          [u - 0.08, 30.6, 0.35],
        ],
        [0, 0, 1]
      );
      wall.face(
        [
          [u - 0.08, 25.7, 0.5],
          [u - 0.08, 30.6, 0.35],
          [u - 0.08, 30.6, 0],
          [u - 0.08, 25.7, 0],
        ],
        [-1, 0, 0]
      );
    }

    b.use(EDGE);
    bar(wall, [0, length], [31.3, 31.65], 0.12);
  }

  b.use(0x565656);
  plane(b, ax, [
    [south, west, 31.6],
    [back.west, west, 31.6],
    [back.west, west + 1.4, 32.9],
    [south, west + 1.4, 32.9],
  ]);
  plane(b, ax, [
    [south, west + 1.4, 32.9],
    [back.west, west + 1.4, 32.9],
    [back.east + 1, east - 1.6, 32.9],
    [south, east - 1.6, 32.9],
  ]);
  plane(b, ax, [
    [south, east - 1.6, 32.9],
    [back.east + 1, east - 1.6, 32.9],
    [back.east, east, 31.6],
    [south, east, 31.6],
  ]);

  // The galleries face the hospital, over the low roofs.
  const strip = ax.side(b, [48, 3.3], [south, 3.3]);
  gallery(strip, glass, {
    along: [0, strip.length],
    levels: FLOORS.slice(1, 5),
    deep: 1.6,
    columns: [3, 9, 15, 21, 27],
    wide: 0.9,
    posts: 3,
    head: 25.1,
  });
  b.use(EDGE);
  bar(strip, [0, strip.length], [25.1, 25.6], 0.05, -1.6);
  b.use(0x8e8e8e);
  ax.deck(b, [south, 47.5], [3.3, west], 25.5);
  b.use(RAW);
  patch(strip, [0, strip.length], [6, FLOORS[4]], -0.8);
  mass(b, ax, [south - 0.05, south + 0.4], [3.3, west], [FOOT, 25.5], RAW, {
    sides: "nsw",
    roof: RAW,
  });

  teeth(b, glass);
}

/** The wing's street side: pairs of tall concrete teeth with deep windows. */
function teeth(b: ModelBuilder, glass: PaneBuilder) {
  const foot = 0.3;
  const top = 25.8;
  const [inner, near, far] = [18.7, 20.3, 21.2];

  for (let pair = 0; pair < 4; pair++)
    for (const from of [16 + pair * 5.25, 18.3 + pair * 5.25]) {
      const to = from + 2.1;

      // Each face turns a little to the south, so it's further out at one end.
      const wall = ax.side(b, [from, near], [to, far]);
      const { length } = wall;

      const holes = Array.from({ length: 7 }, (_, k) => {
        const head = 25.2 - k * STOREY;

        return {
          u: [0.35, length - 0.25] as const,
          y: [head - 1.75, head] as const,
        };
      });

      b.use(CONCRETE);
      wall.skin([0, length], [foot, top], 0, holes, -0.9);

      for (const hole of holes) glazed(wall, glass, hole, -0.85, 1);

      b.use(0x767676);
      const side = ax.side(b, [to, far], [to, inner]);
      patch(side, [0, side.length], [foot, top], 0);
      const other = ax.side(b, [from, inner], [from, near]);
      patch(other, [0, other.length], [foot, top], 0);
      b.use(CONCRETE);
      plane(b, ax, [
        [from, inner, top],
        [from, near, top],
        [to, far, top],
        [to, inner, top],
      ]);
    }

  // The floor they stand on runs out over the ground.
  b.use(0x5c5c5c);
  ax.deck(b, [15, 39], [18.7, 24.3], foot);
  const lip = ax.side(b, [15, 24.3], [39, 24.3]);
  b.use(EDGE);
  bar(lip, [0, lip.length], [foot - 0.4, foot + 0.02], 0, -0.3);
  b.use(DARK);
  patch(lip, [0, lip.length], [FOOT, foot - 0.4], -0.5);
  mass(b, ax, [15, 39], [18.7, 24], [FOOT, foot], DARK, { sides: "ns" });
}

/** The low roofs between the wing and the hospital, with white pipes on them. */
function lowRoofs(b: ModelBuilder, glass: PaneBuilder) {
  const roof = 0x4a4a4a;

  for (const [u, v, top] of [
    [[14, 24.2], [-17.5, 3.3], 8.7],
    [[24.2, 29.6], [-16.2, 3.3], 7.7],
    [[29.6, 50], [-12.6, 3.3], 8.8],
  ] as const) {
    mass(b, ax, u, v, [FOOT - 0.5, top], WEATHERED, { roof });
    const wall = ax.side(b, [u[1], v[0]], [u[0], v[0]]);
    const { length } = wall;

    b.use(EDGE);
    bar(wall, [0, length], [top - 0.45, top + 0.12], 0.12, -0.15);
    glazed(
      wall,
      glass,
      { u: [0.8, length - 0.8], y: [top - 3, top - 1] },
      0.07
    );
    glazed(
      wall,
      glass,
      { u: [0.8, length - 0.8], y: [top - 6.8, top - 4.9] },
      0.07
    );
    bar(wall, [0, length], [top - 4.3, top - 3.9], 0.1);
  }

  const line = (from: Place, to: Place, y: number) => {
    const at = (t: number) =>
      [
        from[0] + (to[0] - from[0]) * t,
        from[1] + (to[1] - from[1]) * t,
      ] as const;

    b.use(0xb8b8b8);
    pipe(b, ax, [...from, y + 0.9], [...to, y + 0.9], 0.2, 6);

    for (const t of [0.02, 0.5, 0.98])
      pipe(b, ax, [...at(t), y - 0.05], [...at(t), y + 0.8], 0.09, 3);

    // A wide cap at each end.
    for (const t of [0.01, 0.99]) {
      b.use(0xa2a2a2);
      pipe(b, ax, [...at(t), y + 0.55], [...at(t), y + 1.35], 0.42, 6);
    }
  };

  for (const u of [34, 37.2, 40.4, 43.4, 46.5]) line([u, -12], [u, 2.9], 8.8);

  for (const v of [-14, -11.5, -9, -6.3]) line([14.6, v], [23, v], 8.7);
}

/** The lecture theatres: a wedge on plan, under a wide dark-edged roof. */
function lectures(b: ModelBuilder, glass: PaneBuilder) {
  const roof = [
    [-13.6, -36.9],
    [1, -22.1],
    [1.5, -16],
    [-15.5, -13.6],
    [-15.6, -6.8],
    [-22.2, -6.7],
    [-22.1, -10.7],
    [-24.2, -10.6],
    [-25.4, -36.9],
  ] as const;

  const [low, high] = [9.35, 9.9];

  // Its roof, in three convex parts, seen from above and below.
  for (const up of [true, false]) {
    b.use(up ? 0x565656 : 0xa8a8a8);

    for (const part of [
      [8, 0, 1, 2, 3],
      [8, 3, 7],
      [7, 3, 4, 5, 6],
    ])
      plane(
        b,
        ax,
        part.map((i) => [...roof[i], up ? high : low] as const),
        up
      );
  }

  // Ribs on it, one for each beam.
  b.use(0x626262);

  for (let i = 0; i < 11; i++) {
    const v = -34 + i * 2;
    const reach = Math.min(0, -13.6 + ((v + 36.9) * 14.6) / 14.8);
    ax.deck(b, [-24.8, reach - 0.3], [v, v + 0.12], high + 0.03);
  }

  b.use(DARK);
  round(b, ax, [roof[8], roof[0], roof[1], roof[2]], [low, high]);
  round(b, ax, [roof[4], roof[5], roof[6], roof[7], roof[8]], [low, high]);

  // The south side is well under the roof: concrete, and then tall windows.
  const south = ax.side(b, [-23.2, -36.1], [-22, -10.9]);
  const { length } = south;
  b.use(0x9e9e9e);
  patch(south, [0, length], [FOOT, low], 0);
  joints(south, [0, 5.8], [FOOT, low], 2.9, 0x868686);
  b.use(0x6a6a6a);
  patch(south, [5.9, length - 0.4], [7.9, 9.1], 0.05);

  for (let i = 0; i < 6; i++) {
    const u: Span = [6 + i * 3.15, 9 + i * 3.15];

    for (const [foot, top] of [
      [1.6, 3.6],
      [3.7, 5.7],
      [5.8, 7.8],
    ])
      glazed(south, glass, { u, y: [foot, top] }, 0.08, 2);

    b.use(WHITE);
    patch(south, [u[1], u[1] + 0.15], [1.4, 9.1], 0.12);
  }

  b.use(0x4c4c4c);

  for (let y = 8.05; y < 9.1; y += 0.24)
    patch(south, [5.95, length - 0.45], [y, y + 0.1], 0.08);

  // The rest of that side steps back in to the tower.
  round(
    b,
    ax,
    [
      [-22, -10.9],
      [-20.6, -10.9],
      [-20.6, -7.2],
      [-15.7, -7.2],
    ],
    [FOOT, low]
  );

  // A tall fin at the corner, and the glass wall to the street beyond it.
  b.use(CONCRETE);
  ax.block(b, [-24.9, -22.4], [-36.75, -36.2], [FOOT, low]);

  for (const [from, to, n] of [
    [[-13.9, -35.9], [-22.4, -35.9], 3],
    [[0.2, -21.6], [-13.9, -35.9], 6],
  ] as const) {
    const wall = ax.side(b, from, to);
    b.use(PANEL);
    patch(wall, [0, wall.length], [FOOT, low], 0);
    const every = wall.length / n;

    for (let i = 0; i < n; i++) {
      const u: Span = [i * every + 0.45, (i + 1) * every - 0.1];

      for (const [foot, top] of [
        [1.3, 3.8],
        [3.95, 6.5],
        [6.65, 9.1],
      ]) {
        glazed(wall, glass, { u, y: [foot, top] }, 0.08, 3);
        b.use(WHITE);
        patch(wall, u, [foot - 0.12, foot], 0.12);
        const middle = (foot + top) / 2;
        patch(wall, u, [middle - 0.05, middle + 0.05], 0.14);
      }

      // Concrete fins between the windows.
      b.use(CONCRETE);
      wall.block([u[0] - 0.4, u[0]], [FOOT, low], 0.75, 0, "upright");
    }
  }

  mass(b, ax, [-14, 1.2], [-21.8, -16], [FOOT, low], PANEL, { sides: "n" });
}

/** The low laboratory on the east side, and the tube that goes over it. */
function laboratory(b: ModelBuilder, glass: PaneBuilder) {
  const [along, across]: [Span, Span] = [
    [-9, 8],
    [15.9, 27.8],
  ];

  const top = 8.4;

  mass(b, ax, along, across, [FOOT, top], WEATHERED, {
    sides: "ne",
    roof: 0x9a9a9a,
  });
  mass(b, ax, [-8.5, along[1]], across, [FOOT, top], WEATHERED, {
    sides: "s",
  });

  for (const wall of [
    ax.side(b, [along[0], across[1]], [along[1], across[1]]),
    ax.side(b, [along[1], across[1]], [along[1], across[0]]),
    ax.side(b, [along[0], across[0]], [along[0], across[1]]),
  ]) {
    b.use(EDGE);
    bar(wall, [0, wall.length], [top - 0.35, top + 0.2], 0.1, -0.2);
  }

  const front = ax.side(b, [along[0], across[1]], [along[1], across[1]]);
  b.use(DARK);
  patch(front, [0, 8], [2.4, top - 0.35], 0.05);
  glazed(front, glass, { u: [0.6, 7.6], y: [3, 5.6] }, 0.09, 5);
  b.use(EDGE);
  bar(front, [0, 8], [6.4, 7.1], 0.6, 0);
  bar(front, [0, front.length], [2, 2.5], 0.12);

  // Pale panels in twos, and openings below them.
  for (let i = 0; i < 4; i++) {
    const u: Span = [8.2 + i * 2.1, 10.2 + i * 2.1];
    b.use(0xa8a8a8);
    patch(front, u, [6.1, 7.7], 0.08);
    b.use(0x8e8e8e);
    patch(front, u, [2.8, 6], 0.08);
  }

  glazed(front, glass, { u: [8.4, 16], y: [-1.8, 1.4] }, 0.06, 5);
  b.use(DARK);
  patch(front, [1, 7.6], [FOOT, 1.4], 0.06);

  // The tube, from the glass stair to the house beyond the drive.
  const left = [
    [-17.4, 33.4],
    [-8.9, 16.8],
  ] as const;

  const right = [
    [-11.1, 15.7],
    [-19.5, 32.3],
  ] as const;

  const [low, high] = [14.4, 16.9];

  for (const [p, q] of [left, right]) {
    const wall = ax.side(b, p, q);
    const { length } = wall;
    b.use(0xa6a6a6);
    patch(wall, [0, length], [low, high], 0);
    b.use(0x7e7e7e);

    for (let i = 1; i < 9; i++) {
      const u = (length * i) / 9;
      patch(wall, [u - 0.04, u + 0.04], [low, high], 0.03);
    }
  }

  const corners = [...left, ...right];
  b.use(0xb0b0b0);
  plane(
    b,
    ax,
    corners.map((p) => [...p, high] as const)
  );
  b.use(RIBBED);
  plane(
    b,
    ax,
    corners.map((p) => [...p, low] as const),
    false
  );
  b.use(RAIL);

  for (const [u, v] of [
    [-13.3, 24.6],
    [-15.1, 23.7],
  ])
    pipe(b, ax, [u, v, -5.2], [u, v, low], 0.16, 8);
}

export const otagoMedicalSchool: Civic = {
  id: "otago-medical-school",
  name: "University of Otago, Wellington",
  osm: 956058547,
  site: [1749089.1, 5425313.4, 22.6],
  instead: "building",
  gone: [
    // The council's blocks for the wing, the lecture theatres, the laboratory
    // and the low roofs, which are all in this model.
    {
      outline: ax.outline([
        [13.2, 2.6],
        [13.2, 24.9],
        [42, 24.9],
        [46, 20],
        [53, 8],
        [53, 2.6],
      ]),
      high: 34,
    },
    {
      outline: ax.outline([
        [-13.4, -37.6],
        [2, -22.5],
        [2, -13],
        [-15, -12.4],
        [-15, -6],
        [-22.8, -6],
        [-22.8, -10.1],
        [-24.8, -10.1],
        [-26.1, -37.6],
      ]),
      high: 10.6,
    },
    {
      outline: ax.outline([
        [-10, 15.2],
        [-10, 28.5],
        [8.8, 28.5],
        [8.8, 15.2],
      ]),
      high: 9.2,
    },
    {
      outline: ax.outline([
        [12, -18.8],
        [12, 4],
        [52, 4],
        [52, -13.4],
        [32, -13.4],
        [32, -18.8],
      ]),
      high: 10.4,
    },
    // The tower's north galleries, which are in the wing's block, and the tube.
    {
      outline: ax.outline([
        [7, -14],
        [15.2, -14],
        [15.2, 14],
        [7, 14],
      ]),
      high: 38,
    },
    {
      outline: ax.outline([
        [-7.6, 14.6],
        [-7.6, 17.6],
        [-17.2, 34.2],
        [-20.6, 32.6],
        [-12.6, 14.6],
      ]),
      high: 17.4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    tower(b, glass);
    glassStair(
      b,
      glass,
      [
        [11.9, -12.9, 31.5],
        [11.9, -16.4, 30.2],
        [6.8, -19, 29.4],
        [4.95, -15.1, 30.6],
        [4.95, -12.9, 31.5],
      ],
      -1
    );
    glassStair(
      b,
      glass,
      [
        [-15, 13.4, 31.3],
        [-13.8, 17.3, 29.8],
        [-10, 19.2, 29.2],
        [-8.8, 16.7, 30.2],
        [-7.1, 13.4, 31.3],
      ],
      -5
    );
    wing(b, glass);
    lowRoofs(b, glass);
    lectures(b, glass);
    laboratory(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

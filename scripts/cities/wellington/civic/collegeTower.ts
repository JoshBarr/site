import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import {
  BRICK,
  CONCRETE,
  dark,
  laps,
  lid,
  METAL,
  paned,
  ribbed,
  walls,
  WHITE,
} from "./collegeParts";
import type { Elevation, Span } from "./elevation";
import { spar } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Wellington College's Tower Block of the 1960s: six storeys over the ground
// on concrete columns, with a ledge on brackets at each floor, and its stairs
// and lifts in dark ribbed metal. With it are the brick rooms at its foot, the
// Student Services Centre behind, and the covered way to a round lobby.
//
// Its north corner, the brick rooms and the centre's entrance are from So
// technical restrictions' photos of September 2025 on Wikimedia Commons, one
// of the architects' for the hall next to it (New Zealand Institute of
// Architects' awards, 2019), and the city's aerials of 2025. The rest is off
// the council's textured model of 2022, from before the metal went on. The
// metal on the sides no photo shows, the lobby and what's under the covered
// way are guesses. The crest and the houses' points are left as plain boards.

const { at, place, side } = axes(155.94, [21.832, 10.952]);

type B = ModelBuilder;

const corners = ([u0, u1]: Span, [v0, v1]: Span): Place[] => [
  place(u0, v0),
  place(u0, v1),
  place(u1, v1),
  place(u1, v0),
];

const FOOT = -1.2;
const FLOORS = [5.25, 9.05, 12.85, 16.65, 20.45];
const EAVES = 23.62;
const LONG = 41.25;

/** Its columns, m from the north-west end, and how many bays they make. */
const COLUMNS = Array.from({ length: 12 }, (_, k) => 0.55 + 3.65 * k);

const LEDGE = 0x8c8c8c;
const SPANDREL = 0x6e6e6e;

/** The bracket under a ledge, its tip cut back at a slant. */
function bracket(wall: Elevation, s: number, top: number, reach = 1.42) {
  wall.moulding(
    around(s, 0.17),
    [
      [0, top - 0.74],
      [reach - 0.5, top - 0.62],
      [reach, top - 0.14],
    ],
    false
  );

  for (const end of [-1, 1])
    wall.face(
      [
        [s + end * 0.17, top - 0.74, 0],
        [s + end * 0.17, top - 0.62, reach - 0.5],
        [s + end * 0.17, top - 0.14, reach],
        [s + end * 0.17, top - 0.14, 0],
      ],
      [end, 0, 0]
    );
}

/** A long side: `s` is where a column is along it, and `clear` what's hidden. */
function face(
  wall: Elevation,
  s: (u: number) => number,
  {
    across,
    clear,
  }: { across: number; clear: (u: number, floor: number) => boolean }
) {
  const { b, length } = wall;

  // The wall behind, the columns, and a ledge at each floor.
  b.use(SPANDREL);
  patch(wall, [0, length], [FOOT, EAVES], -0.3);
  b.use(CONCRETE);

  for (const u of COLUMNS) {
    wall.block(around(s(u), 0.23), [FOOT, EAVES], 0, -0.3, "upright");

    if (clear(u, 1)) for (const y of FLOORS) bracket(wall, s(u), y);

    if (clear(u, 1)) bracket(wall, s(u), EAVES + 0.14, 1.5);
  }

  for (const y of FLOORS) {
    b.use(LEDGE);
    bar(wall, [0.05, length - 0.05], [y - 0.24, y], 1.35, -0.3);
    b.use(CONCRETE);
    bar(wall, [0, length], [y - 0.8, y - 0.24], -0.2, -0.3);
  }

  bar(wall, [0, length], [EAVES - 0.55, EAVES], -0.2, -0.3);

  COLUMNS.slice(1).forEach((u, k) => {
    const [p, q] = [s(COLUMNS[k]), s(u)].toSorted((x, y) => x - y);

    FLOORS.forEach((y, floor) => {
      if (!clear(u - 1.8, floor)) return;

      paned(wall, [p + 0.4, q - 0.4], [y + 0.95, y + 3.0], {
        v: -0.24,
        across: across === 2 ? 2 : [0.14, 0.3, 0.44, 0.58, 0.72, 0.86],
        bars: [across === 2 ? 0.62 : 0.72],
        seed: k * 31 + floor * 7 + across,
        lit: 0.22,
      });
    });
  });
}

/** A tower of ribbed metal, flashed at each floor, its top on a slope. */
function metal(
  b: B,
  [u0, u1]: Span,
  [v0, v1]: Span,
  [low, atV0, atV1]: readonly [low: number, atV0: number, atV1: number],
  joints: readonly number[]
) {
  const top = (v: number) => atV0 + ((atV1 - atV0) * (v - v0)) / (v1 - v0);

  const round: Place[] = [
    [u0, v0],
    [u0, v1],
    [u1, v1],
    [u1, v0],
  ];

  round.forEach((from, i) => {
    const to = round[(i + 1) % 4];
    const wall = side(b, from, to);
    const heads = [top(from[1]), top(to[1])];

    const head = (s: number) =>
      heads[0] + ((heads[1] - heads[0]) * s) / wall.length;

    b.use(METAL);
    wall.face(
      [
        [0, low, 0],
        [wall.length, low, 0],
        [wall.length, heads[1], 0],
        [0, heads[0], 0],
      ],
      [0, 0, 1]
    );

    const n = Math.round(wall.length / 0.42);

    for (let k = 0; k < n; k++) {
      const s = ((k + 0.5) * wall.length) / n;
      b.use(0x545454);
      wall.face(
        [
          [s - 0.06, low, 0.025],
          [s + 0.06, low, 0.025],
          [s + 0.06, head(s), 0.025],
          [s - 0.06, head(s), 0.025],
        ],
        [0, 0, 1]
      );
    }

    b.use(0x3a3a3a);

    for (const y of joints)
      if (y < Math.min(...heads) - 0.5 && y > low)
        bar(wall, [-0.05, wall.length + 0.05], around(y, 0.08), 0.06, 0);

    // Its cap.
    wall.face(
      [
        [-0.08, heads[0] - 0.22, 0.08],
        [wall.length + 0.08, heads[1] - 0.22, 0.08],
        [wall.length + 0.08, heads[1] + 0.04, 0.08],
        [-0.08, heads[0] + 0.04, 0.08],
      ],
      [0, 0, 1]
    );
  });

  b.use(0x5c5c5c);
  sheet(
    b,
    round.map(([u, v]) => at(u, v, top(v) + 0.03))
  );
}

const JOINTS = [4.7, 8.5, 12.3, 16.1, 19.9, 23.7, 27.5];

/** The glazed gallery along the first floor, on the ledge. */
function gallery(b: B) {
  const out = side(b, [40.6, 0.42], [0.5, 0.42]);
  const [low, high]: Span = [5.25, 7.72];
  const n = 44;

  b.use(WHITE);
  patch(out, [0, out.length], [low, high], 0);
  b.use(0xa2a2a2);
  patch(out, [0.05, out.length - 0.05], [low + 0.1, low + 0.98], 0.015);

  for (let k = 0; k < n; k++) {
    const [p, q] = [k, k + 1].map((i) => (i * out.length) / n);
    dark(b, Math.floor(k / 4) * 13 + 5, 0.3);
    patch(out, [p + 0.05, q - 0.05], [low + 1.12, high - 0.16], 0.03);
    b.use(WHITE);
    patch(out, around(p + 0.03, 0.035), [low, high], 0.05);
  }

  for (const [from, to] of [
    [
      [0.5, 0.42],
      [0.5, 2.1],
    ],
    [
      [40.6, 2.1],
      [40.6, 0.42],
    ],
  ] as const) {
    const end = side(b, from, to);
    paned(end, [0, end.length], [low + 0.98, high], { v: 0, lit: 0 });
    b.use(0xa2a2a2);
    patch(end, [0, end.length], [low, low + 0.98], 0);
  }

  // Its roof leans on the columns, dark at the edge.
  b.use(0x8a8a8a);
  const inside = at(20, 1, 0);
  b.quad(
    inside,
    at(0.35, 0.22, high),
    at(40.75, 0.22, high),
    at(40.75, 2.1, high + 0.75),
    at(0.35, 2.1, high + 0.75)
  );
  b.use(METAL);
  bar(out, [-0.15, out.length + 0.15], [high - 0.04, high + 0.14], 0.2, 0);

  for (const u of [0.35, 40.75])
    b.triangle(
      inside,
      at(u, 0.22, high),
      at(u, 2.1, high),
      at(u, 2.1, high + 0.75)
    );
}

/** The ground floor on the front: brick between the columns, and a porch. */
function ground(b: B) {
  const wall = side(b, [41, 2.05], [0.2, 2.05]);
  const s = (u: number) => 41 - u;

  COLUMNS.slice(1).forEach((u, k) => {
    const span: Span = [s(u) + 0.3, s(COLUMNS[k]) - 0.3];
    const windowed = k > 6 && k < 11;
    b.use(windowed ? 0x9a9a9a : BRICK);
    patch(wall, span, [FOOT, 4.3], 0);
    b.use(0x4a4a4a);
    patch(wall, span, [4.3, 4.6], 0.005);

    if (windowed)
      paned(wall, [span[0] + 0.3, span[1] - 0.3], [0.9, 3.7], {
        across: 3,
        bars: [0.68],
        seed: k * 5 + 900,
      });
    else if (k === 5)
      paned(wall, [span[0] + 0.5, span[1] - 0.5], [1.6, 3.7], {
        across: 2,
        seed: 41,
      });
    else
      laps(wall, span, [0.3, 4.3], 0.3, {
        v: 0.01,
        tone: 0x6a6a6a,
        wide: 0.022,
      });
  });

  // Glass on three sides, with doors in front, and a flat white top.
  const box = corners([23.5, 26.6], [-0.35, 2.1]);
  const [north, , south, front] = walls(b, box);

  for (const end of [north, south])
    paned(end, [0, end.length], [0, 3.1], { across: 2, bars: [0.7], v: 0 });

  paned(front, [0, front.length], [0, 3.1], {
    across: [0.24, 0.5, 0.76],
    bars: [0.7],
    v: 0,
    lit: 1,
  });
  lid(b, corners([23.2, 26.9], [-0.7, 2.1]), [3.1, 3.38], {
    top: 0xb2b2b2,
    edge: WHITE,
    soffit: 0x9c9c9c,
  });
}

/** Both long sides, the ends and the roof. */
function slab(b: B) {
  const front = side(b, [LONG, 1.8], [0, 1.8]);
  const back = side(b, [0, 12.5], [LONG, 12.5]);

  face(front, (u) => LONG - u, {
    across: 2,
    clear: (_, floor) => floor > 0,
  });
  face(back, (u) => u, {
    across: 7,
    clear: (u, floor) =>
      (u > 1.4 && u < 15) || (u > 30.4 && u < 40.2 && floor > 0),
  });

  // By the plant's tower, a bay is part hidden and has only a small window.
  b.use(CONCRETE);
  patch(back, [20.8, 23.1], [FOOT, EAVES], -0.05);

  for (const y of FLOORS)
    paned(back, [21.3, 22.4], [y + 1.1, y + 2.7], { seed: y * 9 });

  for (const k of [0, 1, 2])
    paned(back, [2 + k * 3.65, 3.9 + k * 3.65], [1.1, 2.9], {
      v: -0.24,
      across: 3,
      seed: k + 60,
    });

  // Metal between the ledges at the ends, and the corner columns.
  for (const [from, to, near] of [
    [[0.35, 1.8], [0.35, 12.5], true],
    [[LONG - 0.35, 12.5], [LONG - 0.35, 1.8], false],
  ] as const) {
    const end = side(b, from, to);
    const { length } = end;
    const span: Span = near ? [0.7, 5] : [length - 5, length - 0.7];
    ribbed(end, span, [3.3, EAVES], { every: 0.42 });
    ribbed(end, near ? [11, length] : [0, 1.6], [FOOT, EAVES], { every: 0.42 });
    b.use(BRICK);
    patch(end, span, [FOOT, 3.3], 0);
    b.use(CONCRETE);

    for (const at of [near ? 0.35 : length - 0.35, near ? length - 0.2 : 0.2])
      end.block(around(at, 0.35), [FOOT, EAVES], 0.35, 0, "upright");

    for (const y of [...FLOORS, EAVES + 0.1]) {
      b.use(LEDGE);
      end.block([-1.25, length + 1.25], [y - 0.24, y], 0.3, -0.3);

      // The beam along the columns runs on past the corner.
      b.use(CONCRETE);
      end.block(
        around(near ? 0.25 : length - 0.25, 0.25),
        [y - 0.76, y + 0.05],
        0.75,
        0
      );
    }
  }

  lid(b, corners([-0.2, 41.65], [0, 14.3]), [EAVES + 0.02, 23.92], {
    top: 0xb0b0b0,
    edge: METAL,
    soffit: 0xa2a2a2,
  });
}

/** What stands on the roof, and the stairs that go up past it. */
function towers(b: B) {
  metal(b, [-2.7, 1.4], [6.47, 12.9], [FOOT, 27.3, 27.3], JOINTS);
  metal(b, [15.1, 20.85], [12.1, 17.3], [FOOT, 30.1, 28.6], JOINTS);
  metal(b, [23, 30.4], [8.5, 17.3], [FOOT, 29.5, 32.6], [...JOINTS, 30.6]);
  metal(b, [22.4, 30.45], [6.4, 9], [23.9, 26.3, 26.3], []);
  metal(b, [40, 44.43], [6.47, 12.83], [FOOT, 25, 25], JOINTS);

  // The rooms on the roof, in pale panels.
  const [north, west, , east] = walls(b, corners([5.1, 19.1], [6, 12.9]));

  for (const wall of [north, west, east]) {
    b.use(0x9c9c9c);
    patch(wall, [0, wall.length], [23.9, 26.2], 0);
    b.use(0x868686);
    wall.row([0.8, wall.length - 0.8], [23.9, 26.2], 0.015, 1.75, 0.05);
  }

  [1.6, 5.4, 9.8].forEach((s, i) =>
    paned(east, [s + 1, s + 2.1], [24.5, 25.8], { across: 2, seed: i + 300 })
  );
  paned(west, [2.4, 4], [24.5, 25.8], { across: 2, seed: 310 });
  paned(west, [5.6, 7.2], [24.5, 25.8], { across: 2, seed: 311 });
  lid(b, corners([4.9, 19.3], [5.8, 13.1]), [26.2, 26.4], {
    top: 0xb0b0b0,
    edge: 0x7a7a7a,
  });

  // Slots of windows up the stairs, one to a floor.
  const stair = side(b, [-2.7, 6.47], [-2.7, 12.9]);
  const back = side(b, [44.43, 12.83], [44.43, 6.47]);

  for (let y = 21.4, k = 0; y > 6; y -= 3.8, k++) {
    paned(stair, [5.2, 5.72], [y, y + 1.15], { seed: k + 71, wide: 0.06 });

    if (y > 9)
      paned(back, [0.9, 1.4], [y - 0.3, y + 0.9], { seed: k + 81, wide: 0.06 });
  }

  // Where a crest is, a plain disc; and the houses' board, with no scores.
  b.use(0x3a3a3a);
  stair.block([2.6, 4.1], [24.5, 26.5], 0.07, 0);
  stair.block([0.35, 5.85], [4.15, 5.65], 0.14, 0);
  b.use(0x9a9a9a);
  stair.disc(3.35, 25.5, 0.55, 0.09, { sides: 14 });
  b.use(0x6e6e6e);

  for (let k = 0; k < 5; k++) stair.disc(0.95 + k * 1.07, 5.12, 0.3, 0.16);

  // The doors to the plant at the foot of the middle one.
  const doors = side(b, [15.1, 17.3], [20.85, 17.3]);

  for (const s of [3.4, 4.6]) {
    b.use(0x3a3a3a);
    patch(doors, [s, s + 0.95], [0.15, 2.9], 0.05);
    laps(doors, [s + 0.08, s + 0.87], [0.25, 2.8], 0.22, {
      v: 0.06,
      tone: 0x565656,
      wide: 0.07,
    });
  }
}

/** The brick rooms at the north corner, under a pale fascia. */
function annexe(b: B) {
  const [, , , east] = walls(b, corners([-2.85, 4.7], [-3.2, 6.5]));
  const near = side(b, [-2.85, -3.2], [-2.85, 0.5]);
  const far = side(b, [-2.35, 0.5], [-2.35, 6.5]);
  const step = side(b, [-2.85, 0.5], [-2.35, 0.5]);
  const south = side(b, [4.7, 2], [4.7, -3.2]);

  for (const wall of [east, near, far, step, south]) {
    b.use(BRICK);
    patch(wall, [0, wall.length], [0.35, 2.8], 0);
    laps(wall, [0, wall.length], [0.35, 2.8], 0.3, {
      v: 0.01,
      tone: 0x707070,
      wide: 0.03,
    });
    b.use(CONCRETE);
    bar(wall, [0, wall.length], [FOOT, 0.35], 0.03, 0);
  }

  const tall = (wall: Elevation, s: number, sill: number, seed: number) =>
    paned(wall, [s, s + 0.95], [sill, 2.72], {
      bars: [0.52],
      wide: 0.08,
      seed,
    });

  tall(near, 1.7, 0.35, 501);
  tall(far, 0.75, 1.15, 502);
  tall(far, 3.4, 0.6, 503);
  tall(east, 5.2, 0.35, 504);
  tall(east, 1.7, 0.35, 505);

  lid(b, corners([-3.2, 5], [-3.55, 6.45]), [2.72, 3.32], {
    top: 0x4e4e4e,
    edge: 0x929292,
    soffit: 0x8a8a8a,
  });

  const edge = walls(b, corners([-3.2, 5], [-3.55, 6.45]));
  b.use(0x7c7c7c);

  for (const wall of [edge[0], edge[3]])
    for (const y of [2.93, 3.12])
      patch(wall, [0, wall.length], around(y, 0.02), 0.01);

  b.use(0x6a6a6a);
  bar(edge[0], [0, edge[0].length], [3.3, 3.38], 0.04, -0.1);
  bar(edge[3], [0, edge[3].length], [3.3, 3.38], 0.04, -0.1);

  // The shelter on the far side.
  lid(b, corners([0.6, 5.4], [13.6, 17.5]), [3.55, 3.8], {
    top: 0x5a5a5a,
    edge: 0x505050,
    soffit: 0x5a5a5a,
  });
  b.use(0x6e6e6e);

  for (const u of [0.8, 3, 5.2])
    spar(b, at(u, 17.3, FOOT), at(u, 17.3, 3.6), 0.07, 4);
}

/** The Student Services Centre: boards over a dark base, by the back. */
function services(b: B) {
  const board = 0x9a9a9a;

  const wall = (
    from: Place,
    to: Place,
    { base = 2.9, top = 6.75 }: { base?: number; top?: number } = {}
  ) => {
    const face = side(b, from, to);
    b.use(board);
    patch(face, [0, face.length], [base, top], 0);
    b.use(0x5a5a5a);
    patch(face, [0, face.length], [FOOT, base], 0);
    laps(face, [0, face.length], [base, top], 0.6, { tone: 0x848484, v: 0.01 });

    return face;
  };

  const six = (face: Elevation, s: number, [low, high]: Span, seed: number) =>
    paned(face, [s, s + 1.35], [low, high], {
      across: 2,
      bars: [0.34, 0.67],
      seed,
    });

  // South-west: two parts, the nearer one standing out.
  const west = wall([30.1, 30.75], [41.1, 30.75]);
  const bay = wall([25.2, 30.2], [30.1, 30.2], { base: 0.6 });
  six(bay, 1.2, [3.5, 5.7], 601);
  six(west, 0.6, [4.1, 6], 602);
  paned(west, [3.1, 4.5], [4.9, 6], { across: 2, bars: [0.5], seed: 603 });
  paned(west, [7.6, 9], [4.9, 6], { across: 2, bars: [0.5], seed: 604 });

  const south = wall([41.1, 30.75], [41.1, 17.3]);

  for (const s of [4.1, 7.8])
    paned(south, [s, s + 1.3], [4.25, 5.6], {
      across: 2,
      bars: [0.5],
      seed: s * 80,
    });

  paned(south, [5.2, 8.2], [1.5, 2.3], { across: 5, seed: 610 });

  wall([41.9, 17.3], [41.9, 14.3]);

  // North-west, as it's been since the metal went on.
  const upper = wall([23.1, 17.3], [23.1, 26.4], { base: 0 });
  wall([23.1, 26.4], [25.2, 26.4], { base: 0 });
  const louvred = wall([25.2, 26.4], [25.2, 30.2], { base: 0 });
  paned(upper, [2, 7.4], [4.55, 5.55], {
    across: 3,
    frame: 0x3a3a3a,
    seed: 620,
    lit: 0.6,
  });
  paned(louvred, [1.4, 2.8], [1.9, 5.5], {
    frame: 0x3a3a3a,
    bars: [0.3, 0.44, 0.58, 0.72, 0.86],
    seed: 621,
  });

  // The glass front, dark all over, and the white roof that slopes over it.
  const glass = side(b, [21.3, 17.35], [21.3, 25.7]);
  const cheek = side(b, [21.3, 25.7], [23.1, 25.7]);
  paned(glass, [0, glass.length], [0.05, 3.55], {
    v: 0,
    across: [0.16, 0.33, 0.45, 0.57, 0.78],
    bars: [0.27, 0.72, 0.86],
    frame: 0x3a3a3a,
    seed: 630,
    lit: 1,
  });
  paned(cheek, [0, cheek.length], [0.05, 3.4], {
    v: 0,
    bars: [0.27, 0.72],
    frame: 0x3a3a3a,
    seed: 631,
    lit: 1,
  });

  const slope = (
    [u0, u1]: Span,
    [v0, v1]: Span,
    [near, far]: Span,
    deep: number,
    top: number
  ) => {
    const line = (y: number): Vec[] => [
      at(u0, v0, near + y),
      at(u0, v1, far + y),
      at(u1, v1, far + y),
      at(u1, v0, near + y),
    ];

    b.use(top);
    sheet(b, line(0));
    b.use(WHITE);
    b.loft([line(-deep), line(0)], { caps: false });
    b.use(0xa8a8a8);
    sheet(b, line(-deep), false);
  };

  slope([20.6, 23.1], [17.32, 27.2], [4.05, 3.6], 0.24, 0xb0b0b0);
  slope([22.3, 25.3], [17.3, 27], [7.25, 6.85], 0.24, 0x6a6a6a);

  // The main roof, and what's of it between the centre and the tower.
  const roof = { top: 0x666666, edge: 0x8a8a8a, soffit: 0x8a8a8a };
  lid(b, corners([30.1, 41.35], [17.3, 31]), [6.72, 6.95], roof);
  lid(b, corners([25.1, 30.1], [17.3, 30.45]), [6.72, 6.95], roof);
  lid(b, corners([30.4, 42], [12.6, 17.3]), [6.6, 6.88], roof);
  b.use(0x585858);
  const ribs = 26;

  for (let k = 1; k < ribs; k++) {
    const u = 25.1 + (k * 16.2) / ribs;
    const far = u > 30.1 ? 31 : 30.45;
    sheet(b, [
      at(u - 0.03, 17.3, 6.97),
      at(u + 0.03, 17.3, 6.97),
      at(u + 0.03, far, 6.97),
      at(u - 0.03, far, 6.97),
    ]);
  }

  b.use(0x8a8a8a);

  for (const [u, v] of [
    [33, 24],
    [38, 21.5],
  ])
    b.cylinder(at(u, v, 6.9), at(u, v, 7.35), 0.22);
}

/** The covered way, up on posts, and the lobby with many sides at its end. */
function link(b: B) {
  for (const [from, to] of [
    [
      [41.4, 17.6],
      [52, 17.6],
    ],
    [
      [52, 13.9],
      [44.4, 13.9],
    ],
  ] as const) {
    const wall = side(b, from, to);
    const { length } = wall;
    b.use(0xb0b0b0);
    patch(wall, [0, length], [4.95, 6.8], 0);
    b.use(0x969696);
    bar(wall, [0, length], [4.95, 5.35], 0.08, 0);
    paned(wall, [0.7, length - 1], [5.75, 6.7], {
      across: Math.round(length / 1.05),
      wide: 0.1,
      v: 0.02,
      seed: length * 11,
      lit: 0.5,
    });
  }

  b.use(0x7a7a7a);
  sheet(
    b,
    [
      [41.4, 13.9],
      [41.4, 17.6],
      [52, 17.6],
      [52, 13.9],
    ].map(([u, v]) => at(u, v, 4.95)),
    false
  );
  lid(b, corners([41.4, 52.2], [13.6, 17.9]), [6.8, 7.02], {
    top: 0xa6a6a6,
    edge: 0xa2a2a2,
    soffit: 0x8a8a8a,
  });
  b.use(0x969696);

  for (const u of [46.6, 50.2])
    for (const v of [14.1, 17.4])
      b.loft(
        [FOOT, 4.95].map((y) => [
          at(u - 0.16, v - 0.16, y),
          at(u - 0.16, v + 0.16, y),
          at(u + 0.16, v + 0.16, y),
          at(u + 0.16, v - 0.16, y),
        ]),
        { caps: false }
      );

  const middle: Place = [9.4, 33.1];
  const sides = 13;

  const round = (radius: number) =>
    Array.from({ length: sides }, (_, i): Place => {
      const angle = (-2 * Math.PI * i) / sides;

      return [
        middle[0] + Math.cos(angle) * radius,
        middle[1] + Math.sin(angle) * radius,
      ];
    });

  walls(b, round(4.6)).forEach((wall, i) => {
    const { length } = wall;
    b.use(0xa2a2a2);
    patch(wall, [0, length], [FOOT, 5.35], 0);
    b.use(0x707070);
    patch(wall, [0, length], [FOOT, 0.4], 0.02);
    b.use(WHITE);
    bar(wall, [-0.03, length + 0.03], [4.95, 5.8], 0.08, 0);
    paned(wall, [0, length], [5.8, 7.6], {
      v: 0,
      across: 2,
      bars: [0.72],
      wide: 0.13,
      seed: i + 700,
      lit: 0.4,
    });

    if (i % 2)
      paned(wall, [0.5, length - 0.5], [1.9, 3.5], {
        across: 2,
        bars: [0.6],
        seed: i + 720,
      });
  });

  const rim = round(5);
  const tip: Vec = [middle[0], 8.65, middle[1]];
  const under: Vec = [middle[0], 2, middle[1]];

  rim.forEach(([x, z], i) => {
    const [p, q] = rim[(i + 1) % sides];
    const half: Vec = [(x + p) / 2, 7.9, (z + q) / 2];
    b.use(0x767676);
    b.triangle(under, [x, 7.9, z], half, tip);
    b.use(0x868686);
    b.triangle(under, half, [p, 7.9, q], tip);
    b.use(0x7c7c7c);
    b.quad(under, [x, 7.55, z], [p, 7.55, q], [p, 7.9, q], [x, 7.9, z]);
    b.triangle(
      [middle[0], 20, middle[1]],
      [x, 7.55, z],
      [p, 7.55, q],
      [middle[0], 7.55, middle[1]]
    );
  });
}

/** Clutter that a flat white roof like this one has. */
function vents(b: B) {
  b.use(0x8c8c8c);

  for (let k = 0; k < 7; k++) {
    const [u, v] = [6 + k * 5.1 + roll(k + 3) * 2, 2.6 + roll(k + 9) * 2];
    b.cylinder(at(u, v, 23.9), at(u, v, 24.4), 0.16);
  }
}

export const collegeTower: Civic = {
  id: "college-tower",
  name: "Wellington College, Tower Block and Student Services Centre",
  osm: 640756261,
  site: [1749145.2, 5426017.4, 22.2],
  instead: "building",
  gone: [
    {
      outline: [
        [-3.5, -4],
        [-3.5, 18],
        [20, 18],
        [20, 31.5],
        [41.8, 31.5],
        [41.8, 20.8],
        [60.9, 20.8],
        [60.9, 11],
        [45, 11],
        [45, -1],
        [30, -1],
        [30, -4],
      ].map(([u, v]) => place(u, v)),
      high: 40,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    slab(b);
    gallery(b);
    ground(b);
    towers(b);
    annexe(b);
    services(b);
    link(b);
    vents(b);

    return { solid: b.build() };
  },
};

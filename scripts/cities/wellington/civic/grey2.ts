import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course, moved } from "./cubaParts";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// 2 Grey Street, the hotel and office tower of the 1980s in bronze mirror
// glass, on a foot of pinkish granite: granite ribs in slots up the lower
// floors, cut corners, skirts of ribbed metal over the pavement, and a long
// glazed porch over the way in.
//
// The council's 2022 model has the tower, the hotel's block and the foot. The
// panes, the ribs and how high they go were measured off the council's aerial
// photos (2022). The foot, the skirts and the porch are from Wikimedia photos
// by Panamitsu, Andykatib (both 2026) and AxonsArachnida, and the
// helicopter pad is from the aerial photo of 2025. The names on the tower and
// the foot are left off. How far things stand out is by eye, the sides of the
// foot to the north-east and south-east can hardly be seen past trees, and
// which windows are lit is made up.

const GRANITE = 0x6c6c6c;
const JOINT = 0x5a5a5a;
const RIB = 0x868686;
const COPING = 0x9a9a9a;
const SKIRT = 0x5a5a5a;
const SEAM = 0x4a4a4a;
const BRICK = 0x404040;
const FRAME = 0x929292;
const SLOT = 0x3a3a3a;

const MIRROR: Look = { tone: 0.21, day: 0.8, night: 0.16, mesh: 0 };
const SHOP: Look = { tone: 0.05, day: 0.45, night: 0.08, mesh: 0 };

/** How far the mirror glass stands out from the block, and how wide a pane is. */
const PROUD = 0.45;
const PANE = 1.16;

/** The deck on top of the foot, and its ground. */
const DECK = 9.95;
const GROUND = -2.7;

/** How far the granite is out from the block's own walls. */
const CLAD = 0.08;

/** Each front's slots, by the pane they take the place of. */
interface Front {
  slots: number[];
  /** Where the slots end, if not at its top. */
  over?: number;
  y: Span;
  /** From one line across the glass to the next: two to a floor. */
  rise: number;
  lit: number;
  seed: number;
}

/** A wall of mirror glass, with a granite rib at the back of every slot. */
function curtain(
  wall: Elevation,
  glass: PaneBuilder,
  { slots, y: [foot, top], over = top, rise, lit, seed }: Front
) {
  const { b, length } = wall;
  const count = Math.max(1, Math.round(length / PANE));
  const wide = length / count;

  const pane = (i: number, [low, high]: Span) => {
    const [from, to] = straight(
      wall.place(i * wide, 0),
      wall.place((i + 1) * wide, 0),
      1
    );

    glass.bay(from, to, {
      bay: i,
      off: 0,
      foot: [low, low],
      head: [high, high],
      sill: foot,
      rise,
      lookAt: MIRROR,
    });
  };

  // One dark sheet behind the panes between two slots, and one over them all.
  const edges = [-1, ...slots, count];
  b.use(SLOT);

  for (let i = 1; i < edges.length; i++)
    if (edges[i] - edges[i - 1] > 1)
      patch(
        wall,
        [(edges[i - 1] + 1) * wide, edges[i] * wide],
        [foot, over],
        -0.07
      );

  if (over < top) patch(wall, [0, length], [over, top], -0.07);

  for (let i = 0; i < count; i++) {
    const slot = slots.includes(i);

    if (!slot) pane(i, [foot, top]);
    else if (over < top) pane(i, [over, top]);
  }

  for (const i of slots) {
    const [l, r] = [i * wide, (i + 1) * wide];
    const middle = (l + r) / 2;

    b.use(SLOT);
    patch(wall, [l, r], [foot, over], 0.05 - PROUD);
    wall.face(
      [
        [l, foot, 0],
        [l, over, 0],
        [l, over, 0.05 - PROUD],
        [l, foot, 0.05 - PROUD],
      ],
      [1, 0, 0.2]
    );
    wall.face(
      [
        [r, foot, 0],
        [r, over, 0],
        [r, over, 0.05 - PROUD],
        [r, foot, 0.05 - PROUD],
      ],
      [-1, 0, 0.2]
    );
    b.use(RIB);
    wall.block(around(middle, 0.37), [foot, over], -0.18, -0.4, "upright");
    wall.block(around(middle, 0.56), [foot, foot + 1.2], -0.12, -0.4);
  }

  // Rooms with a light on, one or two panes wide.
  const floor = rise * 2;

  for (let k = 0; foot + floor * (k + 1) <= top + 0.2; k++)
    for (let i = 0; i < count; i++) {
      const low = foot + floor * k;

      if (roll(seed + k * 131 + i * 17) > lit) continue;

      if (slots.includes(i) && low < over) continue;

      const next = roll(seed + k * 57 + i * 7) > 0.5 ? 2 : 1;
      const last = Math.min(i + next, count);
      const end = slots.includes(last - 1) && low < over ? last - 1 : last;
      const bright = 0x70 + Math.round(roll(seed + k + i * 29) * 0x34);

      b.use(SLOT, bright * 0x010101);
      patch(
        wall,
        [i * wide + 0.05, end * wide - 0.05],
        [low + 0.5, low + floor - 0.35],
        -0.05
      );
      i += next - 1;
    }
}

/** The tower's eight corners, starting from the west and on past the south. */
const TOWER: Place[] = [
  [-26.35, 0.75],
  [-22.1, 12.85],
  [-10.35, 18.1],
  [1.5, 13.65],
  [9.65, -4.7],
  [5.4, -16.7],
  [-6.2, -21.7],
  [-17.9, -17.2],
];

/** A ring of walls moved out, all of its corners mitred. */
const ringed = (ring: readonly Place[], out: number) =>
  moved([ring[ring.length - 1], ...ring, ring[0], ring[1]], out).slice(
    1,
    ring.length + 2
  );

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const ring = ringed(TOWER, PROUD);
  const [foot, top] = [DECK, 78.2];

  // The hotel's block hides one side up to its own roof.
  const hidden = 3;

  for (let i = 1; i < ring.length; i++) {
    const wall = new Elevation(b, ring[i - 1], ring[i]);
    const wide = wall.length > 16;

    curtain(wall, glass, {
      slots: i - 1 === hidden ? [] : wide ? [2, 5, 8, 11, 14] : [2, 5, 8],
      over: 31.4,
      y: [i - 1 === hidden ? 40.5 : foot, top],
      rise: 1.733,
      lit: 0.13,
      seed: i * 1009,
    });
  }

  b.use(COPING);
  course(
    b,
    ring,
    [
      [0, 77.95],
      [0.08, 77.95],
      [0.08, 78.35],
      [-0.7, 78.35],
      [-0.7, 78.1],
    ],
    { caps: false }
  );
  pad(b);
}

/** The helicopter pad's ring and its letter, painted on the roof. */
function pad(b: ModelBuilder) {
  const [x, z] = [-8.3, -1.9];
  const y = 79.27;

  const at = (u: number, v: number): Vec => {
    const turn = -0.42;

    return [
      x + u * Math.cos(turn) - v * Math.sin(turn),
      y,
      z + u * Math.sin(turn) + v * Math.cos(turn),
    ];
  };

  const under: Vec = [x, y - 1, z];

  b.use(0xb0b0b0);

  for (let i = 0; i < 20; i++) {
    const [p, q] = [i, i + 1].map((n) => (n / 20) * Math.PI * 2);

    const ring = (turn: number, radius: number) =>
      at(Math.cos(turn) * radius, Math.sin(turn) * radius);

    b.quad(under, ring(p, 3.2), ring(q, 3.2), ring(q, 3.6), ring(p, 3.6));
  }

  for (const [l, r, low, high] of [
    [-1, -0.6, -1.4, 1.4],
    [0.6, 1, -1.4, 1.4],
    [-0.6, 0.6, -0.2, 0.2],
  ])
    b.quad(under, at(l, low), at(r, low), at(r, high), at(l, high));
}

/** The lower blocks round the tower: the hotel's, and a wing at two corners. */
function wings(b: ModelBuilder, glass: PaneBuilder) {
  const clad = (from: Place, to: Place, y: Span) => {
    const wall = new Elevation(b, ...pair(from, to, 0.08));

    b.use(RIB);
    patch(wall, [0, wall.length], y, 0);
    b.use(0x6e6e6e);

    for (let up = y[0] + 1.5; up < y[1]; up += 1.5)
      patch(wall, [0, wall.length], [up, up + 0.03], 0.012);
  };

  const glazed = (
    from: Place,
    to: Place,
    top: number,
    slots: number[],
    seed: number
  ) => {
    const wall = new Elevation(b, ...pair(from, to, PROUD));

    curtain(wall, glass, {
      slots,
      y: [DECK, top - 0.45],
      rise: 1.5,
      lit: 0.2,
      seed,
    });

    // Its head and sides, back to the block.
    b.use(RIB);
    wall.block([0, wall.length], [top - 0.45, top + 0.05], 0.03, -PROUD);
    b.use(SLOT);
    ends(wall, [0, wall.length], [DECK, top - 0.45], 0, -PROUD);
  };

  glazed([1.6, 13.4], [11.4, 17.75], 40.2, [3, 6], 71);
  clad([11.05, 18.7], [11.5, 19.74], [DECK, 32.8]);
  clad([11.49, 19.74], [16.92, 22.23], [DECK, 32.8]);
  clad([16.96, 21.91], [19.43, 23.03], [DECK, 32.8]);
  glazed([19.4, 23], [21.1, 22.45], 32.9, [], 93);
  glazed([21.1, 22.5], [29.5, 4.4], 32.9, [2, 5, 11, 14], 117);
  glazed([29.5, 4.4], [28.9, 2.7], 32.9, [], 139);
  glazed([19.4, -0.1], [9.9, -4], 40.2, [2, 5], 171);

  // The wing by Featherston Street, and the one round to the north.
  glazed([-24.9, -2.8], [-29.4, 7], 34.6, [2, 5], 203);
  glazed([-29.4, 7], [-28.4, 9.7], 34.6, [], 229);
  clad([-28.4, 9.7], [-26.5, 11.1], [DECK, 34.6]);
  clad([-26.5, 11.1], [-22.9, 10.7], [DECK, 34.6]);
  glazed([-7.4, -22.3], [-12.8, -24.8], 34.6, [2], 251);
  clad([-12.8, -24.8], [-15.1, -24], [DECK, 34.6]);
  clad([-15.1, -24], [-18, -17.4], [DECK, 34.6]);
}

/** Two ends of a wall, both moved out from it. */
function pair(from: Place, to: Place, out: number): [Place, Place] {
  const [p, q] = moved([from, to], out);

  return [p, q];
}

/** Round the west corner, from the glass bays to the porch. */
const WEST: Place[] = [
  [-32.6, -0.3],
  [-36.5, 8.3],
  [-35.1, 11.8],
  [-16.4, 20.9],
];

/** Into the forecourt under the porch, and out again. */
const COURT: Place[] = [
  [-16.4, 20.9],
  [-1.3, 16.3],
  [7.7, 20.1],
  [11.6, 30.7],
];

/** The turret at the porch's end, and on round to Featherston Street. */
const EAST: Place[] = [
  [11.6, 30.7],
  [13.2, 34.6],
  [17.4, 33.05],
  [19.3, 29.2],
  [35.1, -5.2],
  [36.85, -8.8],
  [35.3, -12.95],
  [-13.6, -34.75],
  [-17.42, -33.4],
  [-24.55, -17.9],
];

/** The way in on the street's side, behind the glass bays. */
const LINK: Place[] = [
  [-24.55, -17.9],
  [-23.5, -15.7],
  [-19.6, -13.9],
  [-25, -2.5],
  [-28.8, -4.2],
  [-31.2, -3.3],
  [-32.6, -0.3],
];

/** Granite in big sheets, from `low` up to the deck. */
function granite(b: ModelBuilder, line: readonly Place[], [low, high]: Span) {
  const walls = moved(line, CLAD);

  for (let i = 1; i < walls.length; i++) {
    const wall = new Elevation(b, walls[i - 1], walls[i]);
    const { length } = wall;

    b.use(GRANITE);
    patch(wall, [0, length], [low, high], 0);
    b.use(JOINT);

    const across = Math.round(length / 1.9);
    const rows = Math.round((high - low) / 1.45);

    for (let k = 1; k < across; k++)
      patch(wall, around((length * k) / across, 0.014), [low, high], 0.012);

    for (let k = 1; k < rows; k++)
      patch(
        wall,
        [0, length],
        around(low + ((high - low) * k) / rows, 0.014),
        0.012
      );
  }
}

/** Dark shops between brick piers, along one wall. */
function shops(wall: Elevation, glass: PaneBuilder, seed: number) {
  const { b, length } = wall;
  const count = Math.max(1, Math.round(length / 4.6));
  const wide = length / count;

  b.use(BRICK);
  patch(wall, [0, length], [GROUND, 3.8], 0.02);

  for (let i = 0; i < count; i++) {
    const u: Span = [i * wide + 0.35, (i + 1) * wide - 0.35];

    wall.glaze(
      glass,
      { u, y: [0.15, 2.75] },
      {
        v: 0.12,
        across: 3,
        seed: seed + i,
        lit: 0.85,
        glow: 0x78,
        behind: 0x3a,
        look: SHOP,
      }
    );
    b.use(BRICK);
    wall.block(around(i * wide, 0.3), [GROUND, 3.6], 0.2, 0, "upright");
    b.use(0x4c4c4c);
    wall.block(u, [2.75, 3.2], 0.2);
  }
}

/** A skirt of ribbed metal over the pavement, coming to a hip at corners. */
function skirt(b: ModelBuilder, line: readonly Place[]) {
  const [low, high, out] = [3.75, 5.75, 2.9];
  const walls = moved(line, CLAD);

  b.use(SKIRT);
  course(b, walls, [
    [0, low - 0.22],
    [out - 0.12, low - 0.22],
    [out, low - 0.1],
    [out, low],
    [0, high],
  ]);
  b.use(0x868686);
  course(
    b,
    walls,
    [
      [out - 0.02, low - 0.14],
      [out + 0.1, low - 0.12],
      [out + 0.1, low + 0.02],
      [out - 0.02, low + 0.04],
    ],
    { back: out - 0.02 }
  );

  // Seams, square to each wall and shorter where they meet a hip.
  const far = moved(line, CLAD + out);

  for (let i = 1; i < walls.length; i++) {
    const wall = new Elevation(b, walls[i - 1], walls[i]);
    const { length } = wall;

    const along = ([x, z]: Place) =>
      ((x - walls[i - 1][0]) * (walls[i][0] - walls[i - 1][0]) +
        (z - walls[i - 1][1]) * (walls[i][1] - walls[i - 1][1])) /
      length;

    const [from, to] = [along(far[i - 1]), along(far[i])];
    const count = Math.round((to - from) / 1.3);
    b.use(SEAM);

    for (let k = 1; k < count; k++) {
      const u = from + ((to - from) * k) / count;

      const near =
        u < 0
          ? (u / from) * out
          : u > length
            ? ((u - length) / (to - length)) * out
            : 0;

      const up = (v: number) => high + ((low - high) * v) / out + 0.02;

      wall.face(
        [
          [u - 0.03, up(near), near],
          [u + 0.03, up(near), near],
          [u + 0.03, up(out), out],
          [u - 0.03, up(out), out],
        ],
        [0, 1, 0.6]
      );
    }
  }
}

/** The low turrets at three of its corners, with their tops cut back. */
const TURRETS: { ring: Place[]; y: Span }[] = [
  {
    ring: [
      [11.1, 32.2],
      [11.6, 33.5],
      [13.3, 34.5],
      [17.3, 33],
      [18.1, 31.5],
      [17.5, 29.7],
      [15.9, 29],
      [11.65, 30.5],
    ],
    y: [10.6, 11.2],
  },
  {
    ring: [
      [31.3, -11],
      [33, -7],
      [34.4, -6.5],
      [36, -7.2],
      [36.8, -8.8],
      [35.3, -12.95],
      [33.4, -13.65],
      [32, -13],
    ],
    y: [10.9, 11.45],
  },
  {
    ring: [
      [-17.95, -31.2],
      [-17, -30],
      [-12, -31.6],
      [-12, -32.6],
      [-13.3, -34.3],
      [-17.4, -33.1],
    ],
    y: [10.7, 11.2],
  },
];

function turrets(b: ModelBuilder) {
  b.use(GRANITE);

  for (const {
    ring,
    y: [eave, top],
  } of TURRETS)
    course(
      b,
      ringed(ring, 0.1),
      [
        [0, DECK - 0.2],
        [0, eave],
        [-0.78, top],
        [-1, top],
        [-1, top - 0.2],
      ],
      { caps: false }
    );
}

/** The foot: granite over shops or down to the ground, its coping and skirts. */
function foot(b: ModelBuilder, glass: PaneBuilder) {
  granite(b, WEST, [3.7, DECK]);
  granite(b, COURT, [3.4, DECK - 1]);
  granite(b, EAST, [GROUND, DECK]);

  for (const [i, line] of [WEST, LINK].entries()) {
    const walls = moved(line, CLAD);

    for (let k = 1; k < walls.length; k++)
      shops(new Elevation(b, walls[k - 1], walls[k]), glass, i * 40 + k * 9);
  }

  // The lobby, all glass, and the balcony of windows over it.
  const court = moved(COURT, CLAD);

  for (let k = 1; k < court.length; k++) {
    const wall = new Elevation(b, court[k - 1], court[k]);

    b.use(BRICK);
    patch(wall, [0, wall.length], [GROUND, 3.45], 0);
    wall.glaze(
      glass,
      { u: [0.4, wall.length - 0.4], y: [-0.35, 3.15] },
      {
        v: 0.1,
        across: Math.round(wall.length / 1.3),
        lit: 1,
        glow: 0x8c,
        seed: k,
        look: SHOP,
      }
    );
  }

  b.use(COPING);

  for (const line of [WEST, EAST])
    course(b, moved(line, CLAD), [
      [0, DECK - 0.1],
      [0.09, DECK - 0.06],
      [0.09, DECK + 0.08],
      [-0.75, DECK + 0.2],
      [-0.75, DECK - 0.3],
    ]);

  // A handrail round the deck.
  b.use(0x7a7a7a);

  for (const line of [WEST, EAST])
    course(b, moved(line, -0.28), [
      [0, DECK + 0.72],
      [0.05, DECK + 0.72],
      [0.05, DECK + 0.77],
      [0, DECK + 0.77],
    ]);

  skirt(b, WEST);
  skirt(b, EAST);
}

/** Bays of bronze glass over the way in from Featherston Street. */
function bays(b: ModelBuilder, glass: PaneBuilder) {
  for (const [from, to, seed] of [
    [[-19.9, -13.3], [-28.1, -17], 311],
    [[-28.1, -17], [-32.8, -7.1], 331],
    [[-32.8, -7.1], [-24.5, -3.4], 351],
  ] satisfies [Place, Place, number][]) {
    const wall = new Elevation(b, ...pair(from, to, 0.16));

    curtain(wall, glass, {
      slots: [],
      y: [5, 9.4],
      rise: 1.45,
      lit: 0.4,
      seed,
    });
    b.use(0x4a4a4a);
    wall.block([-0.1, wall.length + 0.1], [9.4, 9.98], 0.1, -0.3);
    wall.block([-0.1, wall.length + 0.1], [4.72, 5], 0.1, -0.3);
  }
}

/** The porch: a row of glass pyramids on a glazed front, and a grid behind. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, ...pair([-21.2, 21.2], [12.3, 36.5], 0.08));
  const { length } = wall;
  const count = 15;
  const wide = length / count;
  const [low, eave, ridge] = [5, 7.5, 8.95];
  const back = -1.3;

  for (let i = 0; i < count; i++) {
    const [l, r] = [i * wide, (i + 1) * wide];
    const middle = (l + r) / 2;

    wall.glaze(
      glass,
      { u: [l, r], y: [low + 0.25, eave] },
      {
        v: 0.03,
        across: 1,
        lit: 1,
        glow: 0x44,
        behind: 0x50,
        seed: i,
        look: MIRROR,
      }
    );

    // Each pyramid's four sides catch the light their own way.
    const base = [
      [l, eave, 0],
      [r, eave, 0],
      [r, ridge, back],
      [l, ridge, back],
    ] as const;

    const tip = [middle, (eave + ridge) / 2 + 0.45, back / 2 + 0.5] as const;

    base.forEach((corner, k) => {
      const next = base[(k + 1) % 4];

      b.use([0x5a5a5a, 0x4e4e4e, 0x6a6a6a, 0x545454][k], 0x101010);
      wall.face(
        [corner, next, tip],
        [k === 1 ? 1 : k === 3 ? -1 : 0, k === 2 ? 1 : 0.4, k === 0 ? 1 : 0.4]
      );

      // Its edge, as a thin tube.
      b.use(FRAME);
      wall.face(
        [
          [corner[0] - 0.04, corner[1] + 0.03, corner[2] + 0.03],
          [corner[0] + 0.04, corner[1] + 0.03, corner[2] + 0.03],
          [tip[0], tip[1] + 0.03, tip[2] + 0.03],
        ],
        [0, 0.6, 1]
      );
    });
  }

  b.use(FRAME);

  for (let i = 0; i <= count; i++) {
    const u = Math.min(Math.max(i * wide, 0.05), length - 0.05);

    wall.block(around(u, 0.05), [low, eave], 0.12, 0, "upright");
    wall.face(
      [
        [u - 0.05, eave, 0.08],
        [u + 0.05, eave, 0.08],
        [u + 0.05, ridge + 0.04, back],
        [u - 0.05, ridge + 0.04, back],
      ],
      [0, 1, 1]
    );

    // Slanting tubes on the front, one way and then the other.
    if (i < count) {
      const flip = i % 2;

      sheet(
        wall,
        [
          [u + (flip ? wide : 0) - 0.03, low + 0.2],
          [u + (flip ? wide : 0) + 0.03, low + 0.2],
          [u + (flip ? 0 : wide) + 0.03, eave],
          [u + (flip ? 0 : wide) - 0.03, eave],
        ],
        0.075
      );
    }
  }

  wall.block([0, length], [low - 0.05, low + 0.22], 0.14);
  bar(wall, [0, length], [eave - 0.07, eave + 0.07], 0.14, 0);

  // Its ends are cut to the same shape.
  for (const [u, side] of [
    [0, -1],
    [length, 1],
  ]) {
    b.use(0x565656, 0x101010);
    wall.face(
      [
        [u + side * 0.06, low, 0.05],
        [u + side * 0.06, eave, 0.05],
        [u + side * 0.06, ridge, back],
        [u + side * 0.06, ridge, -4],
        [u + side * 0.06, low, -4],
      ],
      [side, 0, 0]
    );
    b.use(FRAME);
    wall.face(
      [
        [u + side * 0.08, low, -1.9],
        [u + side * 0.08, low, -1.78],
        [u + side * 0.08, ridge, back + 0.1],
        [u + side * 0.08, ridge, back],
      ],
      [side, 0, 0]
    );
  }

  roof(wall, ridge + 0.02, back);
}

/** The porch's flat roof: dark glass under a grid of bars, up to the tower. */
function roof(wall: Elevation, y: number, front: number) {
  const { b, length } = wall;
  const deep = 7;

  /** Where the foot's own roof ends and this one starts, so far back. */
  const start = (v: number) => 4.6 + Math.max(0, -v - 2.6) / 0.87;
  const end = (v: number) => (v < -4.6 ? 33 : length);

  b.use(0x424242);
  wall.face(
    [
      [start(front), y, front],
      [length, y, front],
      [length, y, -4.6],
      [33, y, -4.6],
      [33, y, -deep],
      [start(-deep), y, -deep],
    ],
    [0, 1, 0]
  );
  b.use(FRAME);

  for (let v = front; v >= -deep; v -= (deep + front) / 4)
    wall.face(
      [
        [start(v), y + 0.03, v - 0.05],
        [end(v), y + 0.03, v - 0.05],
        [end(v), y + 0.03, v + 0.05],
        [start(v), y + 0.03, v + 0.05],
      ],
      [0, 1, 0]
    );

  for (let u = 5.4; u < length; u += 1.23) {
    const far = u > 33 ? -4.6 : Math.max(-deep, -2.6 - (u - 4.6) * 0.87);

    wall.face(
      [
        [u - 0.03, y + 0.025, far],
        [u + 0.03, y + 0.025, far],
        [u + 0.03, y + 0.025, front],
        [u - 0.03, y + 0.025, front],
      ],
      [0, 1, 0]
    );
  }
}

/** Flagpoles on the turret at the porch's end. */
function flags(b: ModelBuilder) {
  for (const [x, z] of [
    [13.6, 32.6],
    [15.4, 31.9],
    [17, 31.2],
  ]) {
    b.use(0xc0c0c0);
    b.box([x - 0.05, 10.6, z - 0.05], [x + 0.05, 19, z + 0.05]);
    b.use(0x8a8a8a);

    for (const side of [-1, 1])
      b.polygon(
        [x + 0.6, 18, z - side],
        [
          [x + 0.06, 17.2, z],
          [x + 0.7, 17.05, z + 0.25],
          [x + 1.5, 17.15, z + 0.1],
          [x + 1.5, 18.35, z + 0.1],
          [x + 0.7, 18.3, z + 0.25],
          [x + 0.06, 18.5, z],
        ]
      );
  }
}

export const grey2: Civic = {
  id: "grey-2",
  name: "InterContinental Hotel",
  osm: 296368678,
  site: [1748791.7, 5428135.8, 1.9],
  // The slab the council drew for the skirts, and the walls below it, which
  // are all put back.
  gone: [
    {
      outline: [
        [-39.7, 13.3],
        [-33.9, -6.1],
        [-28.4, -18.1],
        [-16, -39.4],
        [39.7, -14],
        [40.6, -10.6],
        [18.8, 37.2],
        [15.1, 38.5],
      ],
      high: 3.9,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    tower(b, glass);
    wings(b, glass);
    foot(b, glass);
    turrets(b);
    bays(b, glass);
    porch(b, glass);
    flags(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

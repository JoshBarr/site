import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  type Front,
  type Hole,
  painted,
  paintedUp,
  type Spot,
  wallFront,
} from "./joinery";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Shed 6 on Queens Wharf: a white iron wharf shed on a concrete base, with a
// tall pointed window at the end by the harbour and its name beside that.
//
// The block has the walls and roof. The south end is off a photo by Panamitsu
// on Wikimedia Commons (2026), read against the block's height and width, and
// the west side off the venue's own photos on nzvenues.co.nz. The harbour side
// is off street photos on Panoramax (February 2025) and the council's photo of
// it (2022), which has where its doors, windows and louvres are. The north end
// is all off the council's photo of that (2022): the bay round its doors is
// half hidden there, so how it's glazed is a guess, and so are the gable over
// the gutter, which is painted as the south one is, and what's on the posters.

const IRON = 0xcecece;
const RIB = 0xb2b2b2;
const BASE = 0xbebebe;
const POST = 0xd0d0d0;
const FRAME = 0x5e5e5e;
const DOOR = 0x707070;
const PALE_DOOR = 0x7a7a7a;
const GRILLE = 0x686868;
const PLASTER = 0xc6c6c6;
const JOINT = 0x565656;
const DARK = 0x3a3a3a;
const LOUVRE = 0x4c4c4c;
const BOARD = 0xe2e2e2;
const INK = 0x3a3a3a;
const LAMP_OFF = 0x808080;
const LAMP = 0xffffff;

const GLASS: Look = { tone: 0.05, day: 0.68, night: 0.25, mesh: 0 };

/** The foot of the iron, the eaves, and the roof's peak. */
const IRON_FOOT = 2.12;
const EAVES = 9.25;
const PEAK = 12.35;

/** Its name on a white board, the word up the side of the number. */
function board(b: ModelBuilder, front: Front, l: number, low: number, k = 1) {
  front.box(BOARD, [l, l + 3.5 * k], [low, low + 3.7 * k], [0, 0.12], 0x303030);
  b.use(INK);
  paintedUp(b, "shed", front, [l + 1.22 * k, low + 0.6 * k], 0.12, {
    size: 0.98 * k,
    weight: 0.24,
  });

  // Its big six, rounder than the letters come.
  const spot = (u: number, y: number): Spot => [l + u * k, low + y * k];

  const bowl = Array.from({ length: 17 }, (_, i): Spot => {
    const turn = (i / 16) * Math.PI * 2;

    return spot(2.25 + 0.6 * Math.cos(turn), 1.35 + 0.66 * Math.sin(turn));
  });

  const back = Array.from({ length: 9 }, (_, i): Spot => {
    const turn = Math.PI * (1.12 - (i / 8) * 0.86);

    return spot(2.35 + 0.72 * Math.cos(turn), 1.95 + 1.08 * Math.sin(turn));
  });

  front.line(INK, bowl, 0.4 * k, 0.13);
  front.line(INK, back, 0.42 * k, 0.135);
}

function southEnd(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [1.8, 71.2], [20.13, 69.27], 0.05);
  const end = front.length;
  const middle = 9.15;

  const roof = (u: number) =>
    PEAK - (Math.abs(u - end / 2) * (PEAK - EAVES)) / (end / 2);

  front.shape(
    IRON,
    [
      [0, IRON_FOOT],
      [end, IRON_FOOT],
      [end, EAVES],
      [end / 2, PEAK],
      [0, EAVES],
    ],
    0
  );

  for (let u = 0.45; u < end; u += 0.75)
    if (u < 5.9 || u > 12.4)
      front.panel(RIB, [u, u + 0.07], [IRON_FOOT, roof(u) - 0.15], 0.012);

  // White boards up the roof's edges.
  for (const u of [0, end])
    front.stick(POST, [u, EAVES], [end / 2, PEAK], 0.3, {
      off: 0.02,
      deep: 0.1,
    });

  // The base in panels between posts, open at the corner on the wharf.
  front.panel(BASE, [0, end], [-0.4, IRON_FOOT], 0);
  front.panel(DARK, [15.35, 17.55], [-0.35, IRON_FOOT - 0.02], 0.02);

  for (const [l, r] of [
    [0, 0.6],
    [3.1, 3.5],
    [14.95, 15.35],
    [17.55, end],
  ])
    front.box(POST, [l, r], [-0.4, IRON_FOOT], [0, 0.12]);

  // The tall window: a deep frame that comes to a point.
  const [l, r] = [6.42, 11.88];
  const [sill, side, point] = [4.92, 10.3, 11.3];

  const head = (u: number) =>
    side + (point - side) * (1 - Math.abs(u - middle) / (middle - l));

  front.shape(
    0x303030,
    [
      [l, sill],
      [r, sill],
      [r, side],
      [middle, point],
      [l, side],
    ],
    0.03,
    0x7c7c7c
  );

  for (let i = 0; i < 8; i++) {
    const [u, v] = [i, i + 1].map((k) => l + ((r - l) * k) / 8);
    glass.bay(front.station(u), front.station(v), {
      bay: i,
      off: 0.09,
      foot: [sill, sill],
      head: [head(u), head(v)],
      sill,
      rise: 1.28,
      lookAt: GLASS,
    });
  }

  front.box(FRAME, [l - 0.45, l], [-0.3, side + 0.2], [0, 0.4]);
  front.box(FRAME, [r, r + 0.45], [-0.3, side + 0.2], [0, 0.4]);
  const top: Spot = [middle, point + 0.22];

  for (const u of [l - 0.45, r + 0.45])
    front.stick(FRAME, [u, side + 0.12], top, 0.44, { off: 0, deep: 0.4 });

  front.box(FRAME, [l, r], [4.5, sill], [0, 0.32]);

  // Panels over the doors, and four leaves with a board by each pair.
  front.panel(DOOR, [l, r], [-0.3, 4.5], 0.04);

  for (let i = 1; i < 7; i++) {
    const u = l + ((r - l) * i) / 7;
    front.panel(JOINT, [u - 0.015, u + 0.015], [2.15, 4.5], 0.05);
  }

  for (const u of [7.2, 8.1, 9, 9.9, 10.8])
    front.panel(JOINT, [u - 0.02, u + 0.02], [-0.3, 2.1], 0.05);

  front.panel(JOINT, [l, r], [2.1, 2.15], 0.05);

  for (const u of [6.5, 8.85, 11.25]) {
    front.panel(INK, [u, u + 0.55], [1.72, 2.05], 0.07);
    front.panel(0xc8c8c8, [u, u + 0.55], [0.75, 1.72], 0.07);
  }

  board(b, front, 1.52, 2.3);

  // Its number again, small and round.
  const disc = (half: number) =>
    Array.from({ length: 10 }, (_, i): Spot => {
      const turn = (i / 10) * Math.PI * 2;

      return [15.5 + half * Math.cos(turn), 6 + half * Math.sin(turn)];
    });

  front.shape(INK, disc(0.36), 0.03);
  front.shape(BOARD, disc(0.31), 0.04);
  b.use(INK);
  painted(
    b,
    "6",
    front.at(15.5 - (widthOf("6") * 0.4) / 2, 5.8, 0.05),
    front.way,
    { size: 0.4, weight: 0.22 }
  );

  // Floodlights.
  for (const [u, y] of [
    [3.4, 6.5],
    [15.5, 6.65],
  ])
    front.box(
      0x808080,
      [u - 0.2, u + 0.2],
      [y, y + 0.18],
      [0.3, 0.65],
      0xc0c0c0
    );
}

/** The side on the wharf: four tall doorways, and pictures along its foot. */
function wharfSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [20.13, 69.25], [9.26, -30.91], 0.05);
  const end = front.length;

  const bays: [number, number][] = [
    [6.5, 12.5],
    [30.85, 36.8],
    [55.1, 61.1],
    [79.6, 85.4],
  ];

  const foyer = 94.4;
  const windows = { trim: POST, wide: 0.1, across: 4, up: 1, off: 0 };

  const holes: Hole[] = bays.map(([l, r]) => [l, r, -1, 8.35]);
  front.clad(
    IRON,
    [0, end],
    [IRON_FOOT, EAVES - 0.1],
    [...holes, [foyer, end, 0, 4.2]],
    { off: 0 }
  );
  front.clad(BASE, [0, foyer], [-0.5, IRON_FOOT], holes, { off: 0 });

  const inBay = (u: number, room = 0.6) =>
    bays.some(([l, r]) => u > l - room && u < r + room);

  for (let u = 0.5; u < end; u += 1.45)
    if (!inBay(u)) {
      const low = u > foyer - 0.2 ? 4.3 : IRON_FOOT;
      front.panel(RIB, [u, u + 0.09], [low, EAVES - 0.1], 0.012);
    }

  front.box(POST, [-0.1, end + 0.1], [EAVES - 0.12, EAVES + 0.14], [0, 0.34]);

  for (const [l, r] of bays) {
    for (const [p, q] of [
      [l - 0.4, l],
      [r, r + 0.4],
    ])
      front.box(FRAME, [p, q], [-0.4, 8.35], [-0.02, 0.16]);

    front.box(FRAME, [l - 0.4, r + 0.4], [8.35, 8.72], [-0.02, 0.18]);
    front.box(PALE_DOOR, [l, r], [4.62, 4.98], [-0.02, 0.2]);
    front.panel(PALE_DOOR, [l, r], [-0.4, 4.62], 0);

    // The small door in the big one.
    for (const u of [l + 1.4, l + 2.5])
      front.panel(JOINT, [u - 0.02, u + 0.02], [-0.4, 1.8], 0.012);
    front.panel(JOINT, [l + 1.4, l + 2.5], [1.78, 1.82], 0.012);

    // Over them, ribbed iron in three panels, painted the same.
    front.panel(GRILLE, [l, r], [4.98, 8.35], 0);

    for (let u = l + 0.14; u < r; u += 0.28)
      front.panel(JOINT, [u, u + 0.08], [4.98, 8.35], 0.012);

    for (const k of [1 / 3, 2 / 3]) {
      const u = l + (r - l) * k;
      front.box(PALE_DOOR, [u - 0.11, u + 0.11], [4.98, 8.35], [-0.02, 0.1]);
    }
  }

  // The first's louvred at the top, and the last has windows let into it.
  for (const [l, r] of [
    [6.65, 8.35],
    [10.7, 12.35],
  ])
    front.panel(LOUVRE, [l, r], [7.35, 8.3], 0.02);

  for (const [l, r] of [
    [81.9, 83],
    [83.9, 85],
  ])
    front.window([l, r], [7, 8.2], { ...windows, across: 2, lit: 0x6c6c6c });

  // It stands open to the climbing wall inside.
  front.panel(0x4a4a4a, [79.65, 82.6], [-0.4, 4.62], 0.02, 0x6a6a6a);
  front.panel(0xa4a4a4, [80.4, 81.7], [0.3, 4], 0.03, 0x9a9a9a);

  for (const [u, y] of [
    [80.6, 3.5],
    [81.2, 2.9],
    [80.8, 2.2],
    [81.45, 1.9],
    [81, 1.3],
    [81.5, 3.6],
    [80.65, 0.8],
  ])
    front.panel(INK, [u, u + 0.13], [y, y + 0.12], 0.04, 0x202020);
  front.box(PALE_DOOR, [82.6, 82.72], [-0.4, 4.62], [0, 0.1]);

  // Dark openings under the eaves.
  for (const [l, r] of [
    [15.85, 17.85],
    [19.55, 20.85],
    [25.4, 26.6],
    [43.6, 45.6],
    [49.5, 51.5],
  ])
    front.panel(LOUVRE, [l, r], [6.95, 8.1], 0.02);

  // The offices at the far end: a box that stands out, and two rows of windows.
  front.box(POST, [85.95, 88.4], [5.85, 6.15], [0, 0.8]);
  front.box(POST, [85.95, 88.4], [8.2, 8.5], [0, 0.8]);
  front.box(0x3e3e3e, [86.02, 88.33], [6.15, 8.2], [0, 0.74], 0x484848);

  for (const [l, r, low] of [
    [88.95, 90.95, 7.1],
    [92.15, 94.45, 7.1],
    [95.2, 97.5, 7.1],
    [98.25, 100.35, 7.1],
    [92.15, 94.45, 4.25],
    [95.2, 97.5, 4.25],
    [98.25, 100.35, 4.25],
  ])
    front.window([l, r], [low, low + 1.2], {
      ...windows,
      lit: Math.round(l) % 3 ? 0x6c6c6c : 0x242424,
    });

  // Lamps on brackets, either side of the doors.
  for (const [l, r] of bays)
    for (const u of [l - 1.5, r + 1.6]) {
      if (u > 86) continue;
      front.box(FRAME, [u - 0.03, u + 0.03], [6.06, 6.12], [0, 0.5]);
      front.box(LAMP_OFF, [u - 0.13, u + 0.13], [5.98, 6.06], [0.3, 0.6], LAMP);
    }

  // The kayak hire's oval sign.
  const [at, up] = [77.95, 1.45];

  const oval = (k: number) =>
    Array.from({ length: 18 }, (_, i): Spot => {
      const turn = (i / 18) * Math.PI * 2;

      return [at + 0.8 * k * Math.cos(turn), up + 0.55 * k * Math.sin(turn)];
    });

  for (const [k, tone, off] of [
    [1, 0x8a8a8a, 0.05],
    [0.92, 0x6e6e6e, 0.06],
    [0.84, 0x9a9a9a, 0.07],
  ])
    front.shape(tone, oval(k), off);
  b.use(BOARD);
  const size = 1 / widthOf("FERGS");
  painted(b, "FERGS", front.at(at - 0.5, up - size * 0.35, 0.08), front.way, {
    size,
    weight: 0.24,
  });

  // Open at the corner, then posts with a picture or two between them.
  front.panel(DARK, [0.6, 4.3], [-0.45, IRON_FOOT - 0.02], 0.02);
  front.box(POST, [0, 0.6], [-0.5, IRON_FOOT], [0, 0.12]);

  for (let i = 0; i < 31; i++) {
    const u = 4.3 + i * 3.02;

    if (inBay(u, 0.5) || u > foyer) continue;
    front.box(POST, [u - 0.14, u + 0.14], [-0.5, IRON_FOOT], [0, 0.1]);

    // They're on the first half of it only.
    if (inBay(u + 1.5, 1.4) || u > 54) continue;

    for (const [k, tone] of [
      [0.35, 0xd8d8d8],
      [1.65, i % 3 ? 0xd8d8d8 : 0x7a7a7a],
    ]) {
      front.panel(tone, [u + k, u + k + 1.05], [0.1, 1.95], 0.02);
      front.panel(
        i % 2 ? 0x5c5c5c : 0x8c8c8c,
        [u + k + 0.1, u + k + 0.95],
        [i % 3 ? 1 : 0.4, 1.8],
        0.03
      );
    }
  }
}

/** The end to the wharf's steps: white, with two rows of windows. */
function northEnd(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [9.3, -30.95], [-9.1, -29.05], 0.05);
  const end = front.length;
  const upper: Spot = [6.98, 8.22];
  const lower: Spot = [4.15, 5.32];

  // Where the bake has glass.
  const groups: Spot[] = [
    [1.45, 5.75],
    [7.15, 11.45],
    [12.75, 17.05],
  ];

  const holes = groups.flatMap(([l, r]): Hole[] => [
    [l, r, ...upper],
    [l, r, ...lower],
  ]);

  front.clad(
    PLASTER,
    [0, end],
    [-0.4, EAVES - 0.1],
    [...holes, [0.1, 1.4, 0.2, 3.65]],
    { off: 0 }
  );
  front.shape(
    IRON,
    [
      [0, EAVES],
      [end, EAVES],
      [end / 2, PEAK - 0.15],
    ],
    0
  );

  for (const u of [0, end])
    front.stick(POST, [u, EAVES], [end / 2, PEAK - 0.1], 0.3, {
      off: 0.02,
      deep: 0.1,
    });

  // The gutter, in the shade under its edge, and a line at each floor.
  front.box(POST, [-0.1, end + 0.1], [EAVES - 0.1, EAVES + 0.16], [0, 0.3]);
  front.box(LOUVRE, [0, end], [8.88, EAVES - 0.1], [0, 0.12]);

  for (const y of [5.72, IRON_FOOT])
    front.panel(0xacacac, [0, end], [y, y + 0.05], 0.012);

  // Every other pane in a row opens, in a thicker frame.
  for (const [l, r] of groups)
    for (const [low, high] of [upper, lower]) {
      front.box(POST, [l - 0.2, r + 0.2], [low - 0.7, low - 0.6], [0, 0.1]);

      for (const y of [low - 0.03, high + 0.03])
        front.box(POST, [l, r], [y - 0.05, y + 0.05], [0, 0.08]);

      for (let i = 0; i <= 6; i++) {
        const u = l + ((r - l) * i) / 6;
        front.box(POST, [u - 0.07, u + 0.07], [low, high], [0, 0.08]);

        if (i === 6) continue;
        const bar = i % 2 ? low + 0.24 : high - 0.26;
        front.box(
          POST,
          [u + 0.07, u + (r - l) / 6 - 0.07],
          [bar - 0.03, bar + 0.03],
          [0, 0.06]
        );
      }
    }

  // The bay round the doors, on the block's six sides.
  const bay: Place[] = [
    [2.95, -30.2],
    [2.74, -31.5],
    [1.32, -32.08],
    [-0.62, -32.02],
    [-2.18, -31.2],
    [-2.26, -29.7],
  ];

  for (let i = 1; i < bay.length; i++) {
    const side = wallFront(b, glass, bay[i - 1], bay[i], 0.04);
    const wide = side.length;
    const parts = Math.max(2, Math.round(wide / 0.75));
    side.panel(PLASTER, [0, wide], [-0.4, 0.4], 0);

    for (const [low, high] of [
      [0.4, 2.1],
      [2.5, 4.15],
    ]) {
      side.panel(DARK, [0, wide], [low, high], 0, 0x747474);

      for (let k = 0; k < parts; k++)
        glass.bay(
          side.station((wide * k) / parts),
          side.station((wide * (k + 1)) / parts),
          {
            bay: i * 3 + k,
            off: 0.05,
            foot: [low, low],
            head: [high, high],
            sill: low,
            rise: high - low,
            lookAt: GLASS,
          }
        );
    }

    side.box(POST, [-0.03, wide + 0.03], [2.1, 2.5], [0, 0.12]);
    side.box(POST, [-0.03, wide + 0.03], [4.12, 4.5], [0, 0.14]);

    for (let k = 0; k <= parts; k++) {
      const u = (wide * k) / parts;
      side.box(POST, [u - 0.05, u + 0.05], [0.4, 4.15], [0, 0.1]);
    }
  }

  // An oval plaque, a notice, and small lights along the floor's line.
  const oval = (k: number) =>
    Array.from({ length: 16 }, (_, i): Spot => {
      const turn = (i / 16) * Math.PI * 2;

      return [
        3.65 + 0.72 * k * Math.cos(turn),
        1.5 + 0.46 * k * Math.sin(turn),
      ];
    });

  front.shape(0x707070, oval(1), 0.04);
  front.shape(0x929292, oval(0.88), 0.05);
  front.box(0xa0a0a0, [14.55, 15.15], [1.15, 1.75], [0, 0.08]);
  front.panel(0x6a6a6a, [14.62, 15.08], [1.22, 1.68], 0.085);

  for (const u of [2.05, 5.2, 13.3])
    front.box(LAMP_OFF, [u - 0.15, u + 0.15], [1.6, 1.8], [0, 0.12], 0x909090);
}

/** The side by the arena, but for where the glass hall joins them. */
function arenaSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [-9.1, -28.92], [1.76, 71.23], 0.05);
  const end = front.length;

  // The bake's window there.
  const holes: Hole[] = [[15.15, 21, 5.6, 8.95]];

  for (const [l, r] of [
    [9.7, 32.6],
    [89.2, end],
  ]) {
    front.clad(IRON, [l, r], [3.05, EAVES - 0.1], holes, { off: 0 });
    front.panel(BASE, [l, r], [-0.5, 3.05], 0);

    for (let u = l + 0.5; u < r; u += 0.9)
      if (u < 15 || u > 21.1)
        front.panel(RIB, [u, u + 0.08], [3.05, EAVES - 0.1], 0.012);

    for (let u = l + 0.3; u < r; u += 3.02) {
      front.box(POST, [u - 0.16, u + 0.16], [-0.5, 3.05], [0, 0.12]);

      if (u + 2.8 < r)
        front.panel(LOUVRE, [u + 0.35, u + 2.65], [-0.4, 2.75], 0.02);
    }

    front.box(POST, [l, r], [EAVES - 0.12, EAVES + 0.14], [0, 0.34]);
  }

  board(b, front, 27.4, 4.6, 0.95);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  southEnd(b, glass);
  wharfSide(b, glass);
  northEnd(b, glass);
  arenaSide(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const shed6: Civic = {
  id: "shed-6",
  name: "Shed 6",
  osm: 38138812,
  site: [1748988.7, 5428050.9, 2.1],
  create,
};

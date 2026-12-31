import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { bar } from "./chapelParts";
import { pediment, sashes, scroll } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { strut } from "./ghuzneeParts";
import { around, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { flat } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Hendra's Buildings, 6 to 10 Constable Street: three shops under one long
// cream front. Each has a window under a flared hood and a pointed pediment,
// with a word of the name over it, and there's a short cornice between each.
//
// All of the main block is here, as the council's front is askew and slopes
// at the top; its lean-tos behind stay. The front's off Alixun's photos of
// April 2025 on Panoramax, which show it from the east, and its sizes, roofs
// and back windows off the council's aerial photos (2022).
//
// The year over the middle window is too worn to read, so it's left out, and
// so are the shops' signs. Guessed: how two of the shopfronts are split up.

const CREAM = 0x919191;
const EDGE = 0xa2a2a2;
const GROOVE = 0x6a6a6a;
const DARK = 0x484848;
const WHITE = 0xc4c4c4;
const TILES = 0x6a6a6a;

const EAST: Place = [6.15, -12.88];
const WEST: Place = [-10.87, -11.17];
const BACK_EAST: Place = [8.2, -2.4];
const BACK_WEST: Place = [-8.3, 0.1];

const LENGTH = 17.1;

/** The three bays with windows, which stand a little out from the rest. */
const BAYS: Span[] = [
  [1.22, 4.22],
  [6.9, 9.9],
  [12.65, 15.65],
];

const FORWARD = 0.13;

const PLAIN: Span[] = [
  [0, 1.22],
  [4.22, 6.9],
  [9.9, 12.65],
  [15.65, LENGTH],
];

const BASE = 3.65;
const WINDOW: Span = [4.95, 6.68];
const STRING: Span = [7.02, 7.3];
const DRIP = 8.93;
const COPING = 9.88;
const RAISED = 10.42;

/** Its roofs, behind the parapet and at the back. */
const ROOF: Span = [9.05, 7.72];

const foot = (u: number) => -0.5 - u * 0.012;

/** A string course that stands out more where it's a pediment's foot. */
const string = (wall: Elevation, along: Span, v: number, back: number) =>
  wall.moulding(along, [
    [back, STRING[0]],
    [v * 0.35 + back, STRING[0] + 0.04],
    [v * 0.45 + back, STRING[0] + 0.14],
    [v + back, STRING[0] + 0.2],
    [v + back, STRING[1]],
    [back, STRING[1] + 0.04],
  ]);

function bay(wall: Elevation, glass: PaneBuilder, [l, r]: Span, word: string) {
  const { b } = wall;
  const at = (l + r) / 2;
  const hole: Opening = { u: around(at, 1.12), y: WINDOW };

  b.use(CREAM);
  wall.skin([l, r], [BASE, COPING], FORWARD, [hole], -0.1);
  ends(wall, [l, r], [BASE, COPING], FORWARD);

  sashes(wall, glass, hole, {
    v: 0.02,
    paint: WHITE,
    meet: 0.68,
    across: 3,
    frame: 0.08,
    lit: 0.5,
    seed: 566 + l,
  });

  // The box under the sill.
  b.use(DARK);
  wall.block(around(at, 1.25), [4.52, 4.93], FORWARD + 0.2);

  b.use(EDGE);

  for (const u of [l + 0.24, r - 0.24]) {
    string(wall, around(u, 0.3), 0.34, FORWARD);
    scroll(wall, u, [6.42, STRING[0]], 0.11, 0.2, FORWARD);
  }

  // The hood, which curves out over the window to a point in its middle.
  b.use(CREAM);
  wall.moulding(around(at, 1.2), [
    [FORWARD, 6.7],
    [FORWARD + 0.32, 6.72],
    [FORWARD + 0.29, 6.78],
    [FORWARD + 0.15, 6.9],
    [FORWARD + 0.06, 7.1],
    [FORWARD, 7.36],
  ]);

  const [foot, top]: Span = [STRING[1] + 0.02, 8.55];
  pediment(wall, [l + 0.02, r - 0.02], [foot, top], {
    v: FORWARD + 0.005,
    back: FORWARD,
    out: 0.26,
    thick: 0.34,
    tone: EDGE,
    field: CREAM,
  });

  // Two grooves under the slopes.
  const peak = top - 0.34;
  b.use(GROOVE);

  for (const drop of [0.2, 0.42]) {
    const half = 1.45 * (1 - drop / (peak - foot));

    for (const side of [-1, 1])
      wall.band(
        side < 0
          ? [
              [at - half, foot],
              [at, peak - drop],
            ]
          : [
              [at, peak - drop],
              [at + half, foot],
            ],
        0.06,
        FORWARD + 0.03,
        FORWARD
      );
  }

  b.use(EDGE);
  wall.block([l, r], [DRIP, DRIP + 0.07], FORWARD + 0.05, FORWARD);
  crown(
    wall,
    [
      [l, COPING],
      [r, COPING],
    ],
    COPING - 0.3,
    [FORWARD, -0.22],
    { tone: CREAM, cap: EDGE, lip: 0.07 }
  );

  if (!word) return;

  b.use(0xb0b0b0);
  wall.letters(word, [at, DRIP + 0.27, FORWARD], 0.42, {
    weight: 0.15,
    depth: 0.045,
  });
}

function plain(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [first, last] = [l === 0, r === LENGTH];

  b.use(CREAM);
  wall.skin([l, r], [BASE, RAISED - 0.35], 0, []);
  b.use(EDGE);
  string(wall, [l, r], 0.22, 0);
  wall.block([l, r], [DRIP, DRIP + 0.07], 0.05);

  // The cornice, which stops short of the bays' own parapets.
  crown(
    wall,
    [
      [l, RAISED],
      [r, RAISED],
    ],
    COPING - 0.4,
    [0, -0.3],
    { tone: CREAM, cap: EDGE, lip: 0 }
  );
  wall.moulding(
    [l - (first ? 0 : 0.1), r + (last ? 0 : 0.1)],
    [
      [0, RAISED - 0.36],
      [0.12, RAISED - 0.32],
      [0.16, RAISED - 0.2],
      [0.42, RAISED - 0.08],
      [0.46, RAISED + 0.04],
      [0, RAISED + 0.07],
    ]
  );

  // Little round-topped grooves under it.
  b.use(GROOVE);

  const many = r - l > 2 ? 5 : 2;

  for (let i = 0; i < many; i++) {
    const u = l + ((r - l) * (i + 0.7)) / (many + 0.4);
    wall.row([u, u + 0.045], [DRIP + 0.42, RAISED - 0.52], 0.007, 1, 0.045);
    wall.row(
      [u + 0.045, u + 0.15],
      [RAISED - 0.56, RAISED - 0.52],
      0.007,
      1,
      0.105
    );
  }
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [0.35, 1.25], door: true, across: 1 },
      { u: [1.55, 3.2], across: 1 },
      { u: [3.4, 4.3], door: true, across: 1 },
      { u: [4.5, 5.6], across: 1 },
      { u: [6.25, 8.1], across: 1, show: "nothing" },
      { u: [8.3, 9.1], dark: true },
      { u: [9.35, 10.55], across: 1, show: "nothing" },
      { u: [10.95, 11.8], door: true, across: 1 },
      { u: [12.2, 13.7], across: 1 },
      { u: [13.9, 14.9], dark: true },
      { u: [15.1, 16.4], across: 1 },
    ],
    {
      foot,
      top: 2.05,
      up: BASE,
      tone: TILES,
      frame: 0x8c8c8c,
      riser: 0.55,
      glow: 0x70,
      seed: 566,
    }
  );

  // The pale door to upstairs.
  b.use(0x9c9c9c);
  patch(wall, [11, 11.75], [-0.58, 1.98], -0.12);

  // Mouldings along the foot of the front, just over the verandah.
  b.use(EDGE);
  wall.moulding(
    [0, LENGTH],
    [
      [0, 3.86],
      [0.1, 3.9],
      [0.1, 4.02],
      [0.18, 4.08],
      [0.18, 4.16],
      [0, 4.2],
    ]
  );

  // The verandah goes on past the end, over No. 12's own shop.
  const reach = 2.75;
  const run: Span = [-8, LENGTH + 0.1];
  flat(wall, run, {
    edge: [3.24, 3.62],
    reach,
    board: 0x565656,
    roof: 0x505050,
  });
  b.use(WHITE);

  for (const along of [
    [8.4, 11.6],
    [13.1, 16.2],
  ] satisfies Span[])
    wall.block(along, [3.18, 3.72], reach + 0.12, reach + 0.05);
  lamps(wall, [0.4, LENGTH - 0.4], 3.34, 1.4, 2.8);
  b.use(0x9c9c9c);

  for (let i = 0; i < 9; i++) {
    const u = -7.7 + i * 2.88;
    const under = BAYS.some(([l, r]) => u > l && u < r);
    strut(
      wall,
      [u, under ? 4.4 : 5.2, under ? FORWARD : 0],
      [u, 3.62, reach - 0.15],
      0.025
    );
  }
}

/** Between the four corners: `s` from west to east, `t` from the front back. */
const over = (s: number, t: number, lift = 0): Vec => {
  const [front, back] = [
    [WEST, EAST],
    [BACK_WEST, BACK_EAST],
  ].map(([w, e]): Place => [
    w[0] + (e[0] - w[0]) * s,
    w[1] + (e[1] - w[1]) * s,
  ]);

  return [
    front[0] + (back[0] - front[0]) * t,
    ROOF[0] + (ROOF[1] - ROOF[0]) * t + lift,
    front[1] + (back[1] - front[1]) * t,
  ];
};

function roofs(b: ModelBuilder) {
  const from = 0.02;

  const strip = ([s, w]: Span, [t, d]: Span, lift: number) =>
    sheet(b, [
      over(s, t, lift),
      over(w, t, lift),
      over(w, d, lift),
      over(s, d, lift),
    ]);

  for (const [i, tone] of [0x9e9e9e, 0x747474, 0xacacac].entries()) {
    const s = i / 3;
    b.use(tone);
    strip([s, s + 1 / 3], [from, 1], 0);
    b.use(shade(tone, 0.86));

    for (let k = 1; k < 9; k++) {
      const at = s + k / 27;
      strip([at, at + 0.0035], [from, 1], 0.02);
    }

    // A skylight in each.
    b.use(0x3e3e3e);
    strip([s + 0.17, s + 0.22], [0.34, 0.42], 0.05);
  }

  // The walls between them come up through the roof.
  b.use(shade(CREAM, 0.9));

  for (const s of [0.008, 1 / 3, 2 / 3, 0.992])
    bar(b, over(s, from, 0.06), over(s, 1, 0.06), 0.13, [1, 0]);
}

function backs(b: ModelBuilder, glass: PaneBuilder) {
  const tone = shade(CREAM, 0.92);
  const east = new Elevation(b, BACK_EAST, EAST);
  const west = new Elevation(b, WEST, BACK_WEST);
  const rear = new Elevation(b, BACK_WEST, BACK_EAST);
  b.use(tone);

  for (const [side, near, far] of [
    [east, ROOF[1], ROOF[0]],
    [west, ROOF[0], ROOF[1]],
  ] as const)
    side.face(
      [
        [0, -1.6, 0],
        [side.length, -1.6, 0],
        [side.length, far, 0],
        [0, near, 0],
      ],
      [0, 0, 1]
    );

  // The parapet's own ends, higher than the roof behind.
  for (const [side, along] of [
    [east, [east.length - 0.32, east.length]],
    [west, [0, 0.32]],
  ] as const)
    side.face(
      [
        [along[0], 8.8, 0.01],
        [along[1], 8.8, 0.01],
        [along[1], RAISED, 0.01],
        [along[0], RAISED, 0.01],
      ],
      [0, 0, 1]
    );

  rear.skin([0, rear.length], [-1.6, ROOF[1] + 0.02], 0, []);
  plainWindows(
    rear,
    glass,
    [
      { u: [6.5, 7.35], y: [4.75, 6.4] },
      { u: [9.1, 9.9], y: [5.3, 6.5] },
      { u: [10.3, 11], y: [5.1, 6.6] },
      { u: [11.6, 12.3], y: [5.2, 6.5] },
      { u: [12.75, 13.35], y: [5.7, 6.6] },
    ],
    { paint: 0xb0b0b0, sill: tone }
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, EAST, WEST);

  for (const [i, along] of BAYS.entries())
    bay(wall, glass, along, ["HENDRA'S", "", "BUILDINGS"][i]);

  for (const along of PLAIN) plain(wall, along);
  street(wall, glass);
  roofs(b);
  backs(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const constable8: Civic = {
  id: "constable-8",
  name: "Hendra’s Buildings, 6 to 10 Constable Street",
  osm: 553203514,
  site: [1749029.4, 5424873.3, 24],
  joined: true,
  // The council's main block and its verandah, but not the lean-tos behind.
  gone: [
    {
      outline: [
        [-11.4, -14.2],
        [14.4, -17],
        [14.4, -15.7],
        [6.4, -13.4],
        [8.8, -1.9],
        [-8.7, 0.7],
        [-11.4, -11.8],
      ],
      high: 12,
    },
  ],
  create,
};

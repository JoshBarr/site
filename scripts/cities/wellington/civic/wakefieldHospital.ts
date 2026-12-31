import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import {
  evenly,
  fan,
  fins,
  glazed,
  oddOnes,
  rail,
  windows,
} from "./finnedFronts";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Wakefield Hospital on Rintoul Street, built a half at a time in front of the
// old one: the south half with the entrance opened in 2021, and the wards and
// theatres to its north in early 2025. The council's 2022 model has the first
// and a building site, so all of it's made here, with what's left of the old
// hospital: the white block behind. The rest was coming down in the aerial
// photo of 2025, for a car park.
//
// The plan is off that photo. The south half's heights are the council's, and
// the north half's were worked out from them and two photos, by HSPC, its
// architects, and in Vital Healthcare's brochure (2025), which agree to within
// half a metre. The fronts are off HSPC's photos, Hawkins's, who built it, and
// Alixun's from the street (2025, Panoramax). The back is off the drawing of
// the finished hospital in the brochure and a builder's photo of 2021, and the
// old block is off that drawing and another of 2019, at the council's heights.
//
// Guessed: the windows of the north side and the back, but for how many rows
// they're in; the plant in the roof's two wells; and what's behind the glass.
// The hospital's ring over the entrance is left out, as is its street sign.

const { side, block, deck, place, at, outline } = axes(93);

const WHITE = 0xbcbcbc;
const SEAM = 0x9a9a9a;
const BROWN = 0x525252;
const RIB = 0x484848;
const FIN = 0x3c3c3c;
const DARK = 0x444444;
const SLATE = 0x565656;
const RENDER = 0x787878;
const ROOF = 0xb0b0b0;
const METAL = 0x949494;
const TIMBER = 0x767676;
const STONE = 0x6e6e6e;
const STONES = [0x525252, 0x5c5c5c, 0x626262, 0x7c7c7c, 0x868686];
const LAMP = 0x808080;
const LIT = 0xffffff;

/** Where the walls are: how far east, and how far south. */
const NORTH = -50;
const WARDS: Span = [-22.5, 3.5];
const WEST = -35;
const LOWER = -33;
const EAST = 20.5;
const SOUTH: Span = [23.5, 45.75];
const FRONT = -32.7;
const BACK = 17.5;

/** The wards' two floors, in their frame, and the top of everything else. */
const SILL = 12.46;
const EAVES = 21;
const THEATRES = 15.6;
const LINK = 12.3;
const FOYER = 13.2;
const PORTAL = 16.75;

const FOOT = -2.4;

/** White panels, with their level seams. */
function white(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  { v = 0, every = 1.05 } = {}
) {
  wall.b.use(WHITE);
  patch(wall, [l, r], [low, high], v);
  wall.b.use(SEAM);

  for (let y = high - every; y > low + 0.3; y -= every)
    patch(wall, [l, r], [y - 0.02, y + 0.02], v + 0.012);
}

/** Dark metal with ribs up it, each a different way from the last. */
function ribbed(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  { seed = 1, every = 0.75, tone = BROWN, line = RIB } = {}
) {
  wall.b.use(tone);
  patch(wall, [l, r], [low, high], 0);
  wall.b.use(line);

  for (let u = l + 0.3, i = 0; u < r - 0.1; i++) {
    // Far from the street they're only lines.
    if (every > 1) patch(wall, [u, u + 0.08], [low, high], 0.02);
    else fins(wall, [u], [low, high], { wide: 0.07, out: 0.07 });

    u += every * (0.55 + 0.9 * roll(seed * 313 + i * 7));
  }
}

/** A band of windows, with a dark panel here and there. */
function band(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  {
    seed,
    pane = 1.35,
    lit = 0.4,
  }: { seed: number; pane?: number; lit?: number }
) {
  const panes = Math.max(1, Math.round((u[1] - u[0]) / pane));

  wall.b.use(FIN);
  wall.block([u[0] - 0.06, u[1] + 0.06], [y[1], y[1] + 0.06], 0.08);
  wall.block([u[0] - 0.06, u[1] + 0.06], [y[0] - 0.06, y[0]], 0.08);
  glazed(wall, glass, u, [{ y }], { panes, v: 0.1, seed, lit, blinds: 0.25 });
}

/** The wards' street front: two rows of fins in a thick white frame. */
function wardFront(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [WEST, WARDS[0]], [WEST, WARDS[1]]);
  const across: Span = [0.65, 25.3];

  const rows: Span[] = [
    [13.03, 16.36],
    [16.95, 20.45],
  ];

  b.use(0xc4c4c4);
  wall.skin(
    [0, wall.length],
    [SILL, EAVES],
    0,
    rows.map((y): Opening => ({ u: across, y })),
    -0.75
  );

  const bays = 20;
  const wide = (across[1] - across[0]) / bays;

  rows.forEach((y, floor) => {
    b.use(BROWN);
    patch(wall, across, y, -0.74);

    // Two windows and a panel, again and again.
    windows(
      wall,
      glass,
      Array.from({ length: bays }, (_, i) => i)
        .filter((i) => i % 3 < 2)
        .map((i): Opening => ({
          u: [across[0] + i * wide + 0.2, across[0] + (i + 1) * wide - 0.16],
          y: [y[0] + 1.18, y[1] - 0.46],
        })),
      { v: -0.66, seed: 20 + floor }
    );
    b.use(FIN);
    fins(wall, evenly(across, bays - 1), [y[0], y[1] - 0.04], {
      out: -0.14,
      back: -0.74,
      wide: 0.09,
    });
  });

  // What it overhangs: stone, a long low window and a strip of brown metal.
  const under = side(b, [LOWER, WARDS[0]], [LOWER, WARDS[1]]);
  const stone: Span = [7.2, 10.55];

  b.use(STONE);
  patch(under, [0, under.length], stone, 0.04);
  oddOnes(under, [0, under.length], [7.8, stone[1]], {
    v: 0.05,
    tones: STONES,
    seed: 31,
    course: 0.16,
    long: 0.5,
    each: 3.4,
  });
  b.use(BROWN);
  patch(under, [0, under.length], [stone[1], SILL], 0);
  b.use(FIN);
  patch(under, [0, under.length], [10.55, 11.55], 0.02);
  glazed(under, glass, [0.2, under.length - 0.2], [{ y: [10.65, 11.45] }], {
    panes: 20,
    v: 0.12,
    seed: 33,
    lit: 0.6,
    blinds: 0.3,
    room: 4,
  });

  b.use(0x9c9c9c);
  deck(b, [WEST, LOWER], WARDS, SILL, false);
  b.use(LAMP, LIT);

  for (const v of [-19, -13.5, -8, -2.5])
    deck(b, [-34.3, -34.15], [v, v + 1.5], SILL - 0.02, false);
}

/** The other three sides of the wards. */
function wardSides(b: ModelBuilder, glass: PaneBuilder) {
  const north = side(b, [EAST, WARDS[0]], [WEST, WARDS[0]]);
  const south = side(b, [WEST, WARDS[1]], [8.5, WARDS[1]]);
  const east = side(b, [EAST, 7], [EAST, WARDS[0]]);

  white(north, [0, north.length], [SILL, EAVES]);
  white(south, [0, south.length], [SILL, EAVES]);
  white(east, [0, east.length], [SILL, EAVES]);

  windows(
    north,
    glass,
    [-26.6, -21.4, -19.9, -14.4, -12.9, -7.4, -5.9, -0.4, 1.1, 6.6, 8.1].map(
      (u): Opening => ({
        u: [EAST - u - 1.05, EAST - u],
        y: [18.15, 20.05],
      })
    ),
    { v: 0.06, seed: 40 }
  );

  // Tall strips of two storeys, half window and half panel.
  for (const [from, to] of [
    [-22.7, -20.7],
    [-18.2, -16.4],
    [-16.2, -14.4],
    [-10, -7.8],
    [-7.6, -5.6],
    [-1.5, 0.6],
    [0.8, 2.9],
    [6.2, 8.3],
  ]) {
    const [l, r] = [from - WEST, to - WEST];

    b.use(FIN);
    south.block([l, r], [13.2, 20.6], 0.05);
    windows(
      south,
      glass,
      [
        { u: [l + 0.08, r - 0.08], y: [13.75, 16.1] },
        { u: [l + 0.08, r - 0.08], y: [17.9, 20.2] },
      ],
      { v: 0.12, across: 2, seed: 50 + from }
    );
  }

  const columns = [1.6, 3.5, 8.5, 10.4, 15.4, 17.3, 22.3, 24.2, 27.2];

  windows(
    east,
    glass,
    [
      [13.8, 15.7],
      [18.1, 20],
    ].flatMap(([low, high]) =>
      columns.map((u): Opening => ({ u: [u, u + 1.15], y: [low, high] }))
    ),
    { v: 0.06, seed: 60 }
  );

  // The floors under them are dark, and go down the hill.
  ribbed(east, [0, east.length], [FOOT, SILL], {
    tone: SLATE,
    line: 0x4c4c4c,
    every: 1.6,
    seed: 6,
  });

  for (const [y, spans] of [
    [
      [9.9, 11.2],
      [
        [1.2, 5.4],
        [8, 12.2],
        [15, 19.2],
        [22, 27.6],
      ],
    ],
    [
      [5.7, 7],
      [
        [1.2, 5.4],
        [8, 12.2],
        [15, 17.4],
        [22, 27.6],
      ],
    ],
    [
      [1.2, 2.6],
      [
        [15, 19.2],
        [22, 27.6],
      ],
    ],
  ] satisfies [Span, Span[]][])
    spans.forEach((u, i) =>
      band(east, glass, u, y, { seed: 70 + i + y[0] * 3 })
    );
}

/** A thin edge round a roof. */
function eaves(
  b: ModelBuilder,
  corners: readonly Place[],
  [low, high]: Span,
  tone = SEAM
) {
  b.use(tone);

  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length];

    board(b, place(...from), place(...to), [low, high], 0.2);
  });
}

/** A roof that slopes up a little from all its edges to a flat middle. */
function hipped(
  b: ModelBuilder,
  [west, east]: Span,
  [north, south]: Span,
  [u0, u1]: Span,
  [v0, v1]: Span,
  [low, high]: Span
) {
  const outer: Place[] = [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ];

  const inner: Place[] = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ];

  b.use(ROOF);

  outer.forEach((p, i) => {
    const j = (i + 1) % 4;

    sheet(b, [
      at(...p, low),
      at(...outer[j], low),
      at(...inner[j], high),
      at(...inner[i], high),
    ]);
  });

  sheet(
    b,
    inner.map((p): Vec => at(...p, high))
  );
}

/** The wards' roof, and the well in it behind a screen of dark blades. */
function wardRoof(b: ModelBuilder) {
  const [west, east] = [-20.5, 4.6];
  const [north, south] = [-17, -1.5];
  const [low, top] = [21.7, 24.6];

  hipped(b, [WEST, EAST], WARDS, [west, east], [north, south], [EAVES, 21.8]);
  b.use(ROOF);
  deck(b, [8.5, EAST], [WARDS[1], 7], EAVES + 0.02);
  eaves(
    b,
    [
      [WEST, WARDS[0]],
      [EAST, WARDS[0]],
      [EAST, 7],
      [8.5, 7],
      [8.5, WARDS[1]],
      [WEST, WARDS[1]],
    ],
    [EAVES - 0.1, EAVES + 0.1]
  );

  b.use(DARK);
  deck(b, [west, east], [north, south], low + 0.12);

  const corners: Place[] = [
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];

  corners.forEach((from, i) => {
    const wall = side(b, from, corners[(i + 1) % 4]);

    b.use(DARK);
    wall.block([0, wall.length], [low, top], 0, -0.12);
    b.use(FIN);
    fins(
      wall,
      evenly([0, wall.length], Math.round(wall.length / 1.3)),
      [low, top + 0.25],
      { out: 0.14, wide: 0.12 }
    );
  });

  // Ducts either side of a tall white one, as they show from the air.
  b.use(METAL);
  block(b, [-9, -4], [-16, -5.6], [low, 24.3]);

  for (const v of [-14.6, -12, -9.4, -6.8]) {
    block(b, [-17.5, -10], [v, v + 1.4], [low, 23.1]);
    block(b, [-2.2, 1.6], [v, v + 1.4], [low, 23.1]);
  }

  block(b, [2.2, 3.4], [-15.6, -2.4], [low, 23.5]);
  block(b, [-19.6, -18.2], [-15.6, -2.4], [low, 23.5]);
}

/** The theatres: one floor of brown ribbed metal to the street, three behind. */
function theatres(b: ModelBuilder, glass: PaneBuilder) {
  const east = 19.5;
  const front = side(b, [LOWER, NORTH], [LOWER, WARDS[0]]);
  const north = side(b, [east, NORTH], [LOWER, NORTH]);
  const back = side(b, [east, WARDS[0]], [east, NORTH]);
  const slot: Span = [5.6, 22];

  ribbed(front, [0, front.length], [6, 10.35], { seed: 2 });
  ribbed(front, [0, front.length], [11.4, THEATRES], { seed: 2 });
  ribbed(front, [0, slot[0]], [10.35, 11.4], { seed: 2 });
  ribbed(front, [slot[1], front.length], [10.35, 11.4], { seed: 8 });
  b.use(BROWN);
  patch(front, slot, [10.35, 11.4], -0.05);
  b.use(FIN);
  front.block([0, front.length], [11.4, 11.48], 0.1);
  front.block([slot[0], slot[1]], [10.27, 10.35], 0.16);

  for (const [i, u] of [
    [5.8, 10],
    [12, 16],
    [18, 21.9],
  ].entries())
    glazed(front, glass, [u[0], u[1]], [{ y: [10.4, 11.36] }], {
      panes: 2,
      v: 0.02,
      seed: 80 + i,
      lit: 0.3,
      blinds: 0,
    });

  ribbed(north, [0, north.length], [FOOT, THEATRES], { every: 1.25, seed: 3 });

  // Windows high up in fours, and the doors where goods come in.
  for (const [i, l] of [2.4, 10.6, 18.8, 27, 35.2, 43.4].entries())
    band(north, glass, [l, l + 5], [13.1, 14.1], { seed: 90 + i });

  for (const [i, l] of [4, 9.6, 15.2].entries()) {
    b.use(0x5e5e5e, i === 1 ? 0x303030 : 0);
    north.block([l, l + 3.8], [FOOT, 2.6], 0.09);
    b.use(FIN);
    north.block([l - 0.15, l + 3.95], [2.6, 2.85], 0.5);
  }

  for (const [i, l] of [21, 26.5].entries())
    band(north, glass, [l, l + 3.4], [4.6, 5.9], { seed: 97 + i });

  ribbed(back, [0, back.length], [FOOT, THEATRES], { every: 1.25, seed: 4 });

  for (const [y, u] of [
    [
      [9.9, 11.2],
      [1.4, 6.4],
    ],
    [
      [5.7, 7],
      [1.4, 6.4],
    ],
    [
      [9.9, 11.2],
      [9, 16],
    ],
  ] satisfies [Span, Span][])
    band(back, glass, u, y, { seed: 100 + y[0] + u[0] });

  b.use(ROOF);
  deck(b, [LOWER, east], [NORTH, WARDS[0]], THEATRES - 0.08);
  eaves(
    b,
    [
      [LOWER, NORTH],
      [east, NORTH],
      [east, WARDS[0]],
      [LOWER, WARDS[0]],
    ],
    [THEATRES - 0.16, THEATRES + 0.06],
    FIN
  );
  b.use(0x7c7c7c);
  deck(b, [-32, 18], [-36.3, -35.7], THEATRES - 0.05);
  b.use(METAL);
  rail(b, [place(-31, -36.8), place(18, -36.8)], THEATRES - 0.08, {
    every: 4,
    tall: 0.9,
  });

  // The stair at the back corner, and a white room on the roof by the wards.
  const stair = side(b, [22.5, -40], [22.5, -47]);

  b.use(SLATE);
  block(b, [east, 22.5], [-47, -40], [FOOT, THEATRES + 0.5]);
  b.use(ROOF);
  deck(b, [east, 22.4], [-46.9, -40.1], THEATRES + 0.52);
  windows(
    stair,
    glass,
    [1.6, 6, 10.4].map((y): Opening => ({ u: [2.8, 4], y: [y, y + 2.2] })),
    { v: 0.06, seed: 105 }
  );

  const [box, top]: [Span, number] = [[9, EAST], 17.6];
  const face = side(b, [EAST, WARDS[0]], [EAST, -34]);

  white(
    side(b, [box[1], -34], [box[0], -34]),
    [0, 11.5],
    [THEATRES - 0.1, top]
  );
  white(side(b, [9, -34], [9, WARDS[0]]), [0, 11.5], [THEATRES - 0.1, top]);
  white(face, [0, 11.5], [SILL, top]);
  windows(
    face,
    glass,
    [1.6, 5, 8.4].map((u): Opening => ({ u: [u, u + 1.15], y: [13.8, 15.7] })),
    { v: 0.06, seed: 107 }
  );
  b.use(SLATE);
  patch(face, [0, 11.5], [FOOT, SILL], 0);
  b.use(ROOF);
  deck(b, box, [-34, WARDS[0]], top);
  b.use(0x9c9c9c);
  deck(b, [east, EAST], [-34, WARDS[0]], SILL, false);
}

/** The way in: a dark frame round tall glass, wood inside it and overhead. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const [west, deep] = [-34.1, -30.4];
  const [north, south] = [17, 23.35];
  const soffit = 15.92;

  // Its roof and the wall that comes down on the south, round the corner.
  b.use(SLATE);
  block(b, [west, deep], [north, 27.4], [soffit, PORTAL]);
  block(b, [west, FRONT], [south + 0.12, 27.4], [6.8, soffit]);
  b.use(FIN);

  const edge = side(b, [west, north], [west, 27.4]);

  patch(edge, [0, edge.length], [PORTAL - 0.5, PORTAL - 0.45], 0.02);
  b.use(TIMBER);

  const inner = side(b, [deep, south], [west, south]);

  patch(inner, [0, inner.length - 0.25], [6.8, soffit], 0.11);
  b.use(0x686868);

  for (const u of evenly([0, inner.length - 0.25], 14))
    patch(inner, [u - 0.02, u + 0.02], [6.8, soffit], 0.12);

  b.use(TIMBER, 0x141414);
  deck(b, [west + 0.25, deep], [north + 0.2, south], soffit - 0.02, false);

  const front = side(b, [deep, north], [deep, south]);
  const [l, r] = [0, front.length];

  glazed(front, glass, [l, r], [{ y: [7.6, 10.6] }], {
    panes: 6,
    seed: 120,
    lit: 1,
    blinds: 0,
    room: 6,
  });
  glazed(front, glass, [l, r], [{ y: [11.2, 12.4] }, { y: [12.4, soffit] }], {
    panes: 8,
    seed: 121,
    lit: 1,
    blinds: 0,
    room: 8,
  });
  b.use(FIN);
  patch(front, [l, r], [10.6, 11.2], 0.05);
  patch(front, [l, r], [12.36, 12.44], 0.04);
  fins(front, evenly([l, r], 7), [11.2, soffit], { out: 0.1, wide: 0.08 });
  fins(front, evenly([l, r], 5), [7.6, 10.6], { out: 0.06, wide: 0.1 });

  b.use(0xb8b8b8, 0x606060);
  front.letters("Main Entry", [2, 10.78, 0.07], 0.24, { flat: true });

  // Blades of glass over the doors, and lamps along them.
  for (const u of evenly([l + 0.2, r - 0.4], 6)) {
    b.use(0x5c5c5c);
    b.slab(
      [
        front.at([u, 11.15, 0.05]),
        front.at([u + 0.85, 11.35, 0.05]),
        front.at([u + 0.85, 11.35, 2]),
        front.at([u, 11.15, 2]),
      ],
      [0, 0.05, 0]
    );
    b.use(LAMP, LIT);
    front.block([u - 0.03, u + 0.03], [11.06, 11.12], 1.9, 0.2);
  }
}

/** Low roofs between the two halves, and the front under them. */
function foyer(b: ModelBuilder, glass: PaneBuilder) {
  const west = -31;
  const front = side(b, [west, WARDS[1]], [west, 17]);
  const clerestory = side(b, [8, 17], [-30.4, 17]);

  glazed(front, glass, [0.2, front.length - 0.1], [{ y: [7.6, 11.9] }], {
    panes: 9,
    seed: 130,
    lit: 0.65,
    blinds: 0,
    room: 3,
  });
  b.use(FIN);
  patch(front, [0, front.length], [11.9, FOYER], 0.04);
  fins(front, evenly([0.2, front.length - 0.1], 8), [7.6, 11.9], {
    out: 0.08,
    wide: 0.08,
  });

  b.use(ROOF);
  deck(b, [west, 8.5], [WARDS[1], 12.6], FOYER - 0.1);
  deck(b, [west, -1.5], [12.6, 17], FOYER + 0.35);
  b.use(DARK);
  patch(
    side(b, [-1.5, 12.6], [west, 12.6]),
    [0, 29.5],
    [FOYER - 0.1, FOYER + 0.37],
    0
  );
  patch(
    side(b, [west, 12.6], [west, 17]),
    [0, 4.4],
    [FOYER - 0.1, FOYER + 0.37],
    0.04
  );

  // A small yard, open to the sky.
  const floor = 8.6;

  deck(b, [-1.5, 8.5], [12.6, 17], floor);
  b.use(SLATE);
  patch(side(b, [-1.5, 17], [-1.5, 12.6]), [0, 4.4], [floor, FOYER + 0.37], 0);
  patch(side(b, [-1.5, 12.6], [8.5, 12.6]), [0, 10], [floor, FOYER - 0.1], 0);

  // The south half's lower part, its windows looking over all that.
  b.use(SLATE);
  patch(clerestory, [0, clerestory.length], [floor, 15.9], 0);
  band(clerestory, glass, [1, 8.8], [9.4, 12], { seed: 134, lit: 0.7 });

  for (const [i, l] of [1, 8.6, 16.2, 23.8, 31.4].entries())
    band(clerestory, glass, [l, l + 6.4], [14.2, 15.5], { seed: 136 + i });

  b.use(ROOF);
  deck(b, [-30.4, 8.5], [17, SOUTH[0]], 15.95);
  b.use(FIN);
  clerestory.block([0, clerestory.length], [15.75, 16], 0.12);
}

/** The roof cars stop under, on two pairs of splayed legs. */
function porteCochere(b: ModelBuilder) {
  const [west, fold, east] = [-39.7, -38, -36];
  const [north, south] = [4.5, 18];
  const [low, high] = [11.9, 12.5];

  // It's folded along its length, up to the street.
  b.use(DARK);
  b.loft(
    [north, south].map((v): Vec[] => [
      at(west, v, low + 0.2),
      at(fold, v, low),
      at(east, v, low),
      at(east, v, high),
      at(fold, v, high),
      at(west, v, high + 0.25),
    ])
  );
  b.use(METAL);
  sheet(b, [
    at(fold, north + 0.2, high + 0.02),
    at(east - 0.1, north + 0.2, high + 0.02),
    at(east - 0.1, south - 0.2, high + 0.02),
    at(fold, south - 0.2, high + 0.02),
  ]);

  b.use(DARK);

  for (const v of [north + 0.1, 7.2, 9.9, 12.6, 15.3, south - 1.1])
    board(b, place(east, v), place(-31, v), [low + 0.15, high], 0.14);

  board(
    b,
    place(-33.4, north),
    place(-33.4, south - 1),
    [low + 0.2, high],
    0.1
  );
  b.use(LAMP, LIT);
  sheet(
    b,
    [
      at(-38.6, 5, low + 0.04),
      at(-38.45, 5, low + 0.02),
      at(-38.45, 17.5, low + 0.02),
      at(-38.6, 17.5, low + 0.04),
    ],
    false
  );

  for (const v of [7.6, 14.8]) {
    b.use(0x9c9c9c);
    block(b, [-38.5, -37.4], [v - 1.1, v + 1.1], [7, 8.35]);

    for (const lean of [-1, 1]) {
      b.use(SLATE);
      b.loft([
        [
          at(-38.15, v + lean * 0.3 - 0.13, 8.3),
          at(-37.75, v + lean * 0.3 - 0.13, 8.3),
          at(-37.75, v + lean * 0.3 + 0.13, 8.3),
          at(-38.15, v + lean * 0.3 + 0.13, 8.3),
        ],
        [
          at(-38.2, v + lean * 1.7 - 0.17, low + 0.05),
          at(-37.7, v + lean * 1.7 - 0.17, low + 0.05),
          at(-37.7, v + lean * 1.7 + 0.17, low + 0.05),
          at(-38.2, v + lean * 1.7 + 0.17, low + 0.05),
        ],
      ]);
    }
  }
}

/** The south half's street front: brown panels, windows and tall fins. */
function southFront(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [FRONT, SOUTH[0]], [FRONT, SOUTH[1]]);
  const across: Span = [0.75, wall.length - 1.1];
  const [foot, top] = [11.15, 20.25];

  b.use(0xc4c4c4);
  wall.skin(
    [0, wall.length],
    [foot, EAVES],
    0,
    [{ u: across, y: [foot, top] }],
    -0.6
  );
  b.use(BROWN);
  patch(wall, across, [foot, top], -0.59);

  // Narrow bays in pairs with a wide one after, and more narrow at each end.
  const bays = [1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1];
  const unit = (across[1] - across[0]) / bays.reduce((sum, k) => sum + k, 0);

  const holes: Opening[] = [];
  const edges: number[] = [];
  let u = across[0];

  bays.forEach((k) => {
    const next = u + k * unit;

    for (const y of [
      [13.05, 15.2],
      [17.4, 19.55],
    ] satisfies Span[])
      holes.push({ u: [u + 0.09, next - 0.09], y });

    if (k === 1) {
      b.use(RIB);

      for (const line of evenly([u, next], 4))
        for (const y of [
          [foot, 13],
          [15.25, 17.35],
          [19.6, top],
        ] satisfies Span[])
          patch(wall, [line - 0.03, line + 0.03], y, -0.575);
    }

    u = next;
    edges.push(u);
  });

  const narrow = (hole: Opening) => hole.u[1] - hole.u[0] < 1.5 * unit;

  windows(wall, glass, holes.filter(narrow), { v: -0.5, seed: 150 });
  windows(
    wall,
    glass,
    holes.filter((hole) => !narrow(hole)),
    { v: -0.5, seed: 160, across: 2 }
  );
  b.use(FIN);
  fins(wall, edges.slice(0, -1), [foot, top - 0.03], {
    out: -0.06,
    back: -0.58,
    wide: 0.12,
  });

  // The base under it is set back, with one long slot in it.
  const base = side(
    b,
    [FRONT + 0.35, SOUTH[0]],
    [FRONT + 0.35, SOUTH[1] - 0.4]
  );

  b.use(RENDER);
  patch(base, [0, base.length], [7.2, foot], 0);
  band(base, glass, [9.6, 17.6], [9.95, 10.6], { seed: 170, pane: 2.6 });
  b.use(DARK);
  base.block([20.7, 21.6], [7.6, 9.9], 0.05);
  b.use(0x9c9c9c);
  deck(b, [FRONT - 0.02, FRONT + 0.4], SOUTH, foot + 0.01, false);
}

/** Its other sides: white, with long bands of windows. */
function southSides(b: ModelBuilder, glass: PaneBuilder) {
  const [north, south] = SOUTH;
  const wall = side(b, [FRONT, south], [BACK, south]);
  const foot = 11.15;

  const [lower, upper]: Span[] = [
    [13.2, 15.25],
    [17.4, 19.5],
  ];

  white(wall, [0, wall.length], [foot, EAVES], { every: 0.9 });

  for (const [i, y] of [lower, upper].entries()) {
    band(wall, glass, [2.1, 8.2], y, { seed: 180 + i, pane: 1.5 });
    band(wall, glass, [18.4, 31.6], y, { seed: 183 + i });
    band(wall, glass, [32, 46.6], y, { seed: 186 + i });
  }

  const base = side(b, [FRONT + 0.35, south - 0.4], [BACK, south - 0.4]);

  b.use(RENDER);
  patch(base, [0, base.length], [8, foot], 0);
  band(base, glass, [1.2, 5.2], [9.95, 10.65], { seed: 190 });
  b.use(0x9c9c9c);
  deck(b, [FRONT, BACK], [south - 0.45, south], foot + 0.01, false);

  // Rainwater pipes, a lamp each, and the gutter they come from.
  b.use(METAL);

  for (const u of [0.9, 16.4, 31.8, 47.6]) {
    wall.block([u, u + 0.14], [foot, EAVES - 0.1], 0.16, 0, "upright");
    wall.block([u + 1.4, u + 1.46], [15.9, 15.96], 1.1, 0);
  }

  const back = side(b, [BACK, south], [BACK, 29.5]);

  white(back, [0, back.length], [LINK, EAVES], { every: 0.9 });
  band(back, glass, [0.9, 11.6], lower, { seed: 195 });
  band(back, glass, [0.9, 11.6], upper, { seed: 196 });
  b.use(METAL);
  back.block([11.9, 12.04], [LINK, EAVES], 0.16, 0, "upright");

  const face = side(b, [10, north], [FRONT, north]);

  white(face, [0, face.length], [15.8, EAVES], { every: 0.9 });
  band(face, glass, [3, 20.4], upper, { seed: 198 });
  band(face, glass, [22, 36.4], upper, { seed: 199 });
}

/** Its roof, with the long plant room and the open well at its back end. */
function southRoof(b: ModelBuilder) {
  const [west, east] = [-24, 14];
  const [north, south] = [28.5, 41.5];
  const top = 24.7;

  hipped(b, [FRONT, BACK], SOUTH, [west, east], [north, south], [20.95, 21.3]);
  eaves(
    b,
    [
      [FRONT, SOUTH[0]],
      [BACK, SOUTH[0]],
      [BACK, SOUTH[1]],
      [FRONT, SOUTH[1]],
    ],
    [EAVES - 0.15, EAVES + 0.05]
  );

  const corners: Place[] = [
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];

  const walls = corners.map((from, i) => side(b, from, corners[(i + 1) % 4]));

  for (const wall of walls) {
    b.use(METAL);
    wall.block([0, wall.length], [21.2, top], 0, -0.1);
    b.use(0x848484);

    for (let y = 21.7; y < top; y += 0.5)
      patch(wall, [0, wall.length], [y, y + 0.04], 0.012);
  }

  // Louvres, which are all its openings.
  for (const [wall, spans] of [
    [
      walls[3],
      [
        [0.7, 3.6],
        [9.7, 12.7],
        [19, 21.3],
        [25.6, 27.4],
        [28.6, 37.4],
      ],
    ],
    [walls[0], [[0.6, 7.6]]],
    [
      walls[1],
      [
        [1, 9],
        [20, 30],
      ],
    ],
  ] satisfies [Elevation, Span[]][])
    for (const u of spans) {
      b.use(DARK);
      patch(wall, u, [22.3, 24], 0.03);
      b.use(0x707070);

      for (let y = 22.45; y < 24; y += 0.3) patch(wall, u, [y, y + 0.1], 0.05);
    }

  b.use(ROOF);
  deck(b, [west, 4], [north, south], top);
  deck(b, [4, east], [north, 33.5], top);
  b.use(DARK);
  deck(b, [4, east], [33.5, south], 21.9);
  b.use(METAL);
  patch(side(b, [4, south], [4, 33.5]), [0, 8], [21.9, top], 0);
  block(b, [5, 10], [36, 40.5], [21.9, 23.8]);
  b.use(FIN);

  for (const u of [6.3, 8.7]) fan(b, at(u, 38.2, 23.82), 0.95);

  // Pipes and cowls.
  b.use(METAL);

  for (const [u, v] of [
    [-12.2, 35],
    [-12.2, 37.4],
    [-3.5, 41],
  ])
    b.cylinder(at(u, v, top - 0.2), at(u, v, top + 1.1), 0.12);
}

/** What joins the two halves at the back, and the low strip behind it. */
function spine(b: ModelBuilder, glass: PaneBuilder) {
  const [west, top] = [8.5, 21.2];
  const front = side(b, [west, WARDS[1]], [west, SOUTH[0]]);
  const back = side(b, [BACK, 29.5], [BACK, 7]);

  b.use(BROWN);
  patch(front, [0, front.length], [8.6, top + 0.1], 0);

  for (const [i, y] of [
    [13.7, 15.7],
    [17.9, 19.9],
  ].entries())
    band(front, glass, [0.8, front.length - 0.8], [y[0], y[1]], {
      seed: 210 + i,
      lit: 0.6,
    });

  b.use(ROOF);
  deck(b, [west, BACK], [WARDS[1], SOUTH[0] + 0.1], top);
  ribbed(back, [0, back.length], [LINK, top + 0.2], {
    tone: 0x6c6c6c,
    line: 0x5e5e5e,
    every: 1.4,
    seed: 11,
  });

  for (const [u, v, high] of [
    [[12.5, BACK + 0.05], [7.6, 20.6], 23.9],
    [[10, BACK + 0.05], [21, 29.5], 24.8],
  ] satisfies [Span, Span, number][]) {
    b.use(0x747474);
    block(b, u, v, [top - 0.3, high]);
    b.use(ROOF);
    deck(b, [u[0] - 0.1, u[1] + 0.1], [v[0] - 0.1, v[1] + 0.1], high + 0.03);
  }

  b.use(METAL);
  rail(b, [place(11.9, 8), place(11.9, 20.6)], top, { every: 3.2, tall: 0.9 });

  // One floor and what's under it, down to the old hospital's yard.
  const strip = side(b, [21.5, 45], [21.5, 7]);

  ribbed(strip, [0, strip.length], [FOOT, LINK], {
    tone: SLATE,
    line: 0x4c4c4c,
    every: 1.8,
    seed: 12,
  });
  b.use(SLATE);
  patch(side(b, [BACK, 45], [21.5, 45]), [0, 4], [6, LINK], 0);
  patch(side(b, [21.5, 7], [BACK, 7]), [0, 4], [FOOT, LINK], 0);
  b.use(ROOF);
  deck(b, [BACK, 21.5], [7, 45], LINK - 0.05);
  eaves(
    b,
    [
      [BACK, 7],
      [21.5, 7],
      [21.5, 45],
      [BACK, 45],
    ],
    [LINK - 0.2, LINK + 0.05],
    FIN
  );

  for (const [i, u] of [
    [1.5, 8.5],
    [10, 18],
    [24, 34],
  ].entries())
    band(strip, glass, [u[0], u[1]], [9.6, 11.2], { seed: 220 + i, lit: 0.5 });

  band(strip, glass, [24, 34], [5.6, 7], { seed: 226 });

  // Two bridges over to the building that's left of the old hospital.
  for (const v of [
    [6, 9],
    [21.6, 25],
  ] satisfies Span[]) {
    b.use(0xa8a8a8);
    block(b, [21.4, 25.8], v, [8.6, 11.8]);
    b.use(FIN);

    const wall = side(b, [21.5, v[1]], [25.7, v[1]]);
    const other = side(b, [25.7, v[0]], [21.5, v[0]]);

    for (const face of [wall, other])
      band(face, glass, [0.5, 3.7], [9.7, 11], { seed: 230 + v[0], lit: 0.8 });
  }
}

/**
 * What's left of the old hospital: a white block with long windows, a floor
 * tall at the south end and three at the north.
 */
function oldBlock(b: ModelBuilder, glass: PaneBuilder) {
  const [west, middle, east] = [25.6, 50.5, 58.9];
  const [north, south, end] = [0.5, 29.4, 19.8];
  const [low, tall, lowest] = [11.5, 12.4, 11.2];

  const upper: Span = [7.5, 9.3];
  const lower: Span = [3.7, 5.4];

  const faces = [
    { wall: side(b, [west, north], [west, south]), foot: 1.4, top: low },
    { wall: side(b, [west, south], [48.5, south]), foot: 6, top: low },
    { wall: side(b, [48.5, south], [48.5, end]), foot: 4, top: low },
    { wall: side(b, [48.5, end], [east, end]), foot: 3, top: lowest },
    { wall: side(b, [east, end], [east, north]), foot: FOOT, top: lowest },
    { wall: side(b, [east, north], [middle, north]), foot: 2.6, top: lowest },
    { wall: side(b, [middle, north], [west, north]), foot: 2.6, top: low },
  ];

  for (const { wall, foot, top } of faces)
    white(wall, [0, wall.length], [foot, top], { every: 1.9 });

  for (const [i, u, y] of [
    [0, [9.4, 20.8], upper],
    [0, [9.4, 18], lower],
    [1, [2, 21], [8.6, 10.2]],
    [4, [1.5, 18], upper],
    [4, [6, 18], lower],
    [5, [0.6, 7.8], upper],
    [5, [0.6, 7.8], lower],
    [6, [1.5, 23.4], upper],
    [6, [1.5, 23.4], lower],
  ] satisfies [number, Span, Span][])
    band(faces[i].wall, glass, u, y, { seed: 250 + i + y[0], pane: 1.7 });

  // On the north it stands over its lowest floor, which is dark.
  const under = side(b, [east, north + 0.9], [west, north + 0.9]);

  b.use(SLATE);
  patch(under, [0, under.length], [FOOT, 2.6], 0);
  band(under, glass, [2, 31], [0.2, 2.1], { seed: 262, pane: 2.4 });
  b.use(0xa8a8a8);
  deck(b, [west, east], [north, north + 0.9], 2.6, false);

  for (const u of [0.2, 5.4, 10.6, 15.8, 21, 26.2, 32.7])
    under.block([u, u + 0.35], [FOOT, 2.6], 0.8, 0.45, "upright");

  // Its roofs: a taller one in the middle, with vents.
  b.use(ROOF);
  deck(b, [west, middle], [north, south], low);
  deck(b, [middle, east], [north, end], lowest);
  b.use(WHITE);
  block(b, [34, middle], [north, 21.4], [low - 0.2, tall]);
  b.use(ROOF);
  deck(b, [34.3, middle - 0.3], [north + 0.3, 21.1], tall + 0.02);
  b.use(METAL);

  for (const [u, v, y] of [
    [29.9, 11.4, low],
    [29.4, 16, low],
    [28.4, 23, low],
    [35, 25.4, low],
    [45.2, 23, low],
    [36, 16.6, tall],
    [42.6, 11.4, tall],
    [43.4, 16.4, tall],
    [39.6, 4.4, tall],
    [46, 4.4, tall],
    [52.6, 13, lowest],
  ])
    block(b, [u - 0.35, u + 0.35], [v - 0.35, v + 0.35], [y - 0.1, y + 0.7]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  wardFront(b, glass);
  wardSides(b, glass);
  wardRoof(b);
  theatres(b, glass);
  entrance(b, glass);
  foyer(b, glass);
  porteCochere(b);
  southFront(b, glass);
  southSides(b, glass);
  southRoof(b);
  spine(b, glass);
  oldBlock(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

/** The old hospital, which is gone but for the block that's made above. */
const OLD: readonly Place[] = [
  [-45, -52],
  [104, -52],
  [104, 4.5],
  [60, 4.5],
  [60, 20.8],
  [51.5, 20.8],
  [51.5, 30.5],
  [25, 30.5],
  [25, 47],
  [-45, 47],
];

export const wakefieldHospital: Civic = {
  id: "wakefield-hospital",
  name: "Wakefield Hospital",
  osm: 1469341982,
  site: [1748874.5, 5424508.7, 39.1],
  instead: "building",
  gone: [{ outline: outline(OLD), high: 40 }],
  create,
};

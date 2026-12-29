import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  type Front,
  type Hole,
  painted,
  type Spot,
  wallFront,
} from "./joinery";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The TSB Arena on Queens Wharf: three big white iron gables side by side,
// with a glass front and a wheel of steel over the doors to the square, and a
// dark box with its name on it to the harbour.
//
// The block has the walls, the roofs, the terrace and its stairs. What's added
// is off two of the venue's own photos on nzvenues.co.nz: the front on the
// square at dusk (2018, by its posters) and a later one from over the water,
// both read against the block's corners. The front's sign, doors and wheel are
// also in Gruyere's photo on Wikimedia Commons (2011), the sign box in
// Panamitsu's (2026), and the pillars down the harbour side in K Hanger's
// (2007). The end of the glass hall by Shed 6 is from Shed 6's page on
// nzvenues.co.nz. The long side to the road is off the council's own photo of
// it (2022). The south side's checked against the architects Herriot Melhuish
// O'Neill's photos of their new terrace (about 2018).
//
// The front now says TSB Arena, as the south side does: that it's laid out as
// the old name was is a guess. So are the pillars' spacing past the first few,
// what's behind the shop fronts, and the doors under the signs to the road,
// which are too dark to make out.

const IRON = 0xd6d6d6;
const RIB = 0xbcbcbc;
const WALL = 0xd2d2d2;
const JOINT = 0xa4a4a4;
const PILLAR = 0x7e7e7e;
const GUTTER = 0x686868;
const BOX = 0x3e3e3e;
const SEAM = 0x4c4c4c;
const VOID = 0x3a3a3a;
const STEEL = 0x545454;
const TRUSS = 0x868686;
const RAIL = 0xe0e0e0;
const TIMBER = 0x848484;
const BOARD = 0x6a6a6a;
const LETTER = 0xe8e8e8;
const GOLD = 0xb4b4b4;

const GLASS: Look = { tone: 0.05, day: 0.66, night: 0.22, mesh: 0 };

/** The square's ground, and the decks over it. */
const SQUARE = 1.36;
const DECK = 5.35;

type Along = readonly [l: number, r: number];

/** Panes in front of a wall, and what's to be seen through them. */
function panes(
  front: Front,
  glass: PaneBuilder,
  [l, r]: Along,
  [low, high]: Along,
  {
    across,
    rise,
    lit = 0x6a6a6a,
    off = 0.04,
  }: { across: number; rise: number; lit?: number; off?: number }
) {
  front.panel(0x343434, [l, r], [low, high], off, lit);

  for (let i = 0; i < across; i++) {
    const [u, v] = [i, i + 1].map((k) => l + ((r - l) * k) / across);
    glass.bay(front.station(u), front.station(v), {
      bay: i,
      off: off + 0.05,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise,
      lookAt: GLASS,
    });
  }
}

/** A railing of thin upright bars, `off` out from the wall. */
function rail(front: Front, [l, r]: Along, foot: number, off: number) {
  for (let u = l; u < r; u += 0.3)
    front.panel(RAIL, [u, u + 0.05], [foot, foot + 1], off);

  front.box(RAIL, [l, r], [foot + 1, foot + 1.07], [off - 0.03, off + 0.04]);
}

/** Steelwork across a gable: a level chord with a zigzag up to its rafters. */
function truss(
  front: Front,
  [l, r]: Along,
  chord: number,
  roof: (u: number) => number,
  bays: number,
  off: number
) {
  const style = { off, deep: 0.08 };
  front.stick(TRUSS, [l, chord], [r, chord], 0.13, style);
  front.stick(TRUSS, [l, chord + 0.42], [r, chord + 0.42], 0.09, style);

  for (let i = 0; i < bays; i++) {
    const [u, v] = [i, i + 1].map((k) => l + ((r - l) * k) / bays);
    const [p, q] = [roof(u) - 0.3, roof(v) - 0.3];

    if (i && p > chord + 0.5)
      front.stick(TRUSS, [u, chord], [u, p], 0.08, style);

    if (Math.max(p, q) > chord + 0.6)
      front.stick(
        TRUSS,
        p < q ? [u, chord + 0.42] : [u, p],
        p < q ? [v, q] : [v, chord + 0.42],
        0.08,
        style
      );
  }
}

/** "Arena" as a brush writes it, by metres along and up from the name's foot. */
const SCRIPT: [number, number][][] = [
  // A: up, down its right side, and the bar that starts well before it.
  [
    [7.15, -0.55],
    [7.9, 0.75],
    [8.5, 1.75],
    [8.55, 0.2],
  ],
  [
    [7.05, 0.3],
    [8, 0.52],
    [8.95, 0.6],
  ],
  // r
  [
    [9.15, 0.8],
    [9.12, 0.1],
  ],
  [
    [9.14, 0.45],
    [9.4, 0.78],
    [9.7, 0.8],
  ],
  // e
  [
    [9.75, 0.45],
    [10.25, 0.6],
    [10.2, 0.85],
    [9.95, 0.85],
    [9.75, 0.5],
    [9.85, 0.18],
    [10.35, 0.22],
  ],
  // n
  [
    [10.6, 0.82],
    [10.55, 0.2],
  ],
  [
    [10.58, 0.5],
    [10.9, 0.85],
    [11.08, 0.7],
    [11.05, 0.22],
  ],
  // a
  [
    [11.95, 0.85],
    [11.5, 0.8],
    [11.35, 0.45],
    [11.5, 0.22],
    [11.8, 0.4],
    [11.95, 0.85],
    [11.95, 0.3],
    [12.2, 0.25],
  ],
  // The line under it.
  [
    [7.5, -0.2],
    [9, 0],
    [10.8, 0.02],
    [12.5, -0.22],
  ],
];

function script(
  front: Front,
  spot: (u: number, y: number) => Spot,
  wide: number,
  tone: number,
  glow = 0
) {
  for (const stroke of SCRIPT)
    front.line(
      tone,
      stroke.map(([u, y]) => spot(u - 0.2, y)),
      wide,
      0.05,
      glow
    );
}

/** The name as it's written: a star, TSB, and Arena in a brush's hand. */
function name(b: ModelBuilder, front: Front, l: number, foot: number, k = 1) {
  const spot = (u: number, y: number): Spot => [l + u * k, foot + y * k];

  // The upper half of the star is lit more than the lower.
  const [w, e] = [spot(0, 0.66), spot(2.7, 0.66)];
  const [pw, pe] = [spot(1, 0.86), spot(1.7, 0.86)];
  const [qw, qe] = [spot(1, 0.44), spot(1.7, 0.44)];
  const top = spot(1.35, 1.6);
  const foot0 = spot(1.35, -0.3);
  const middle = spot(1.35, 0.66);

  for (const [tone, spots] of [
    [0xa8a8a8, [w, middle, pw]],
    [0xa8a8a8, [pw, middle, top]],
    [0xc2c2c2, [middle, pe, top]],
    [0xc2c2c2, [middle, e, pe]],
    [0x8a8a8a, [w, qw, middle]],
    [0x8a8a8a, [qw, foot0, middle]],
    [0x9c9c9c, [middle, foot0, qe]],
    [0x9c9c9c, [middle, qe, e]],
  ] satisfies [number, Spot[]][])
    front.shape(tone, spots, 0.05, 0x4c4c4c);

  b.use(LETTER, 0x8c8c8c);
  painted(b, "TSB", front.at(...spot(3, 0), 0.05), front.way, {
    size: 1.3 * k,
    weight: 0.24,
  });

  script(front, spot, 0.17 * k, GOLD, 0x5c5c5c);
}

/** The middle gable on the square: the glass, its wheel, and the doors. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [5.38, -77], [-12.19, -74.92], 0.05);
  const end = front.length;
  const middle = 9.1;
  const [l, r] = [5.95, 14.1];

  const roof = (u: number) => 16.4 - (Math.abs(u - end / 2) * 3.3) / (end / 2);

  // Under the roof's edge it's all shade and steel.
  front.shape(
    VOID,
    [
      [0, SQUARE],
      [end, SQUARE],
      [end, roof(end) - 0.05],
      [end / 2, roof(end / 2) - 0.05],
      [0, roof(0) - 0.05],
    ],
    0
  );

  for (const [p, q] of [
    [0, end / 2],
    [end / 2, end],
  ])
    front.stick(WALL, [p, roof(p) - 0.1], [q, roof(q) - 0.1], 0.36, {
      off: 0,
      deep: 0.16,
    });

  // White walls either side, in panels.
  for (const [p, q, back] of [
    [2.3, l, 4],
    [r, 16.6, 14.6],
  ]) {
    front.panel(WALL, [p, q], [SQUARE, 9.4], 0.02);
    front.panel(WALL, p < middle ? [back, q] : [p, back], [9.4, 12.1], 0.02);

    for (const y of [7.5, 8.45, 9.4, 10.3, 11.2])
      front.panel(
        JOINT,
        y > 9 ? (p < middle ? [back, q] : [p, back]) : [p, q],
        [y, y + 0.03],
        0.03
      );
  }

  panes(front, glass, [l, r], [5.6, 12.4], {
    across: 7,
    rise: 0.97,
    lit: 0x7c7c7c,
  });

  // The wheel.
  const hub: Spot = [10.02, 8.3];

  const ring = (radius: number) =>
    Array.from({ length: 29 }, (_, i): Spot => {
      const turn = (i / 28) * Math.PI * 2;

      return [
        hub[0] + radius * Math.cos(turn),
        hub[1] + radius * Math.sin(turn),
      ];
    });

  front.line(TRUSS, ring(2.68), 0.16, 0.14);
  front.line(TRUSS, ring(0.92), 0.1, 0.14);

  for (let i = 0; i < 8; i++) {
    const [du, dy] = [Math.cos, Math.sin].map((f) => 2.68 * f((i * 5) / 6.366));
    front.line(TRUSS, [hub, [hub[0] + du, hub[1] + dy]], 0.08, 0.145);
  }

  truss(front, [0.4, end - 0.4], 12.4, roof, 10, 0.12);

  // Its name on a dark board, and the flat edge over the doors.
  front.box(BOX, [l - 0.15, r + 0.05], [4.25, 5.6], [0, 0.2]);
  front.box(LETTER, [l - 0.15, r + 0.05], [5.56, 5.63], [0, 0.23]);
  name(
    b,
    wallFront(b, glass, [5.35, -77.18], [-12.21, -75.1], 0.05),
    6.6,
    4.62,
    0.56
  );
  front.box(WALL, [3.1, 16], [3.88, 4.08], [0, 0.5]);
  front.box(STEEL, [4.1, 15.2], [3.66, 3.88], [0, 0.34]);
  panes(front, glass, [4.2, 15.1], [SQUARE, 3.66], {
    across: 9,
    rise: 2.3,
    lit: 0xb0b0b0,
  });

  for (const u of [4.15, 8.05, 8.95, 15.15])
    front.box(STEEL, [u - 0.05, u + 0.05], [SQUARE, 3.7], [0, 0.32]);

  // The machine by the doors.
  front.box(0x5c5c5c, [13.7, 14.8], [SQUARE, 3.55], [0.06, 0.16]);
  front.panel(0xb4b4b4, [13.95, 14.4], [2.15, 2.6], 0.17, 0x808080);

  // Decks on both sides, and the doors under them.
  for (const [p, q] of [
    [0, l - 0.3],
    [r + 0.3, end],
  ]) {
    front.box(STEEL, [p, q], [DECK - 0.38, DECK], [0, 0.34]);
    rail(front, [p, q], DECK, 0.3);
    const [s, t] = p ? [end - 3, end - 2.1] : [2.5, 3.4];
    panes(front, glass, [s, t], [DECK, 7.5], { across: 1, rise: 2.2 });
    front.panel(BOARD, p ? [15.5, 16.4] : [2.6, 3.7], [SQUARE, 3.6], 0.04);
  }

  // Square pillars with a lattice up them, and a post on each to the roof.
  for (const u of [1.3, 16.15]) {
    const [p, q] = [u - 0.55, u + 0.55];
    front.box(0x5c5c5c, [p, q], [SQUARE - 0.3, 9.3], [0, 0.62]);
    front.panel(0x787878, [p + 0.2, q - 0.2], [5.4, 9], 0.63);

    for (let i = 0; i < 6; i++) {
      const y = 5.4 + i * 0.6;
      front.line(
        0x4c4c4c,
        [
          [p + 0.2, y],
          [q - 0.2, y + 0.3],
          [p + 0.2, y + 0.6],
        ],
        0.06,
        0.64
      );
    }

    front.bar(STEEL, [u, 9.3, 0.3], [u, roof(u) - 0.3, 0.3], 0.13);
    const inward = u < middle ? 1 : -1;
    front.bar(
      STEEL,
      [u, 9.7, 0.3],
      [u + 3.2 * inward, roof(u + 3.2 * inward) - 0.4, 0.2],
      0.09
    );
  }
}

/** A gable to either side of it: a glazed floor over the shops. */
function wing(
  front: Front,
  glass: PaneBuilder,
  {
    span: [l, r],
    top: [apex, peak],
    eaves,
    upper,
    deck,
  }: { span: Along; top: Spot; eaves: Along; upper: Along; deck: Along }
) {
  const roof = (u: number) =>
    u < apex
      ? peak - ((apex - u) * (peak - eaves[0])) / (apex - l)
      : peak - ((u - apex) * (peak - eaves[1])) / (r - apex);

  front.shape(
    VOID,
    [
      [l, SQUARE],
      [r, SQUARE],
      [r, roof(r) - 0.06],
      [apex, peak - 0.06],
      [l, roof(l) - 0.06],
    ],
    0
  );

  for (const [p, q] of [
    [l, apex],
    [apex, r],
  ])
    front.stick(WALL, [p, roof(p) - 0.1], [q, roof(q) - 0.1], 0.3, {
      off: 0,
      deep: 0.14,
    });

  panes(front, glass, upper, [DECK, 9], {
    across: Math.round((upper[1] - upper[0]) / 1.5),
    rise: 1.2,
  });
  truss(front, [l + 0.2, r - 0.2], 8.95, roof, 10, 0.12);
  front.panel(WALL, [l, r], [SQUARE, DECK - 0.4], 0.02);
  front.box(STEEL, deck, [DECK - 0.38, DECK], [0, 0.34]);
  rail(front, deck, DECK, 0.3);
}

function squareSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [23.31, -74.98], [-28.76, -69.08], 0.05);

  wing(front, glass, {
    span: [0, 17.95],
    top: [11.6, 13.35],
    eaves: [9.1, 11.2],
    upper: [5.5, 17.9],
    deck: [0, 17.95],
  });
  front.panel(WALL, [4.5, 5.5], [DECK, 9], 0.03);

  wing(front, glass, {
    span: [35.75, 52.35],
    top: [41.9, 13.15],
    eaves: [10.9, 8.85],
    upper: [35.8, 52.3],
    deck: [35.75, 43.2],
  });

  // Bars with folding doors, and planters out in front of them.
  for (const [l, r, across] of [
    [0.6, 4.2, 4],
    [5.6, 7.9, 3],
    [8.7, 10.3, 2],
    [11.2, 15.9, 6],
  ])
    panes(front, glass, [l, r], [SQUARE, 4.1], {
      across,
      rise: 2.75,
      lit: 0xa0a0a0,
    });

  front.box(0xb8b8b8, [6.6, 8.9], [4.25, 4.95], [0.05, 0.3], 0x9a9a9a);
  front.box(0x6e6e6e, [12.6, 15.8], [4.35, 4.85], [0.05, 0.2]);

  for (let i = 0; i < 4; i++) {
    const l = 4.4 + i * 2.5;
    front.box(WALL, [l, l + 2.3], [SQUARE - 0.2, 2.05], [1.9, 2.6]);
    front.box(BOARD, [l + 0.1, l + 2.2], [2.05, 2.32], [2, 2.5]);

    for (const u of [l, l + 2.18])
      front.panel(PILLAR, [u, u + 0.12], [SQUARE, 2.05], 2.62);
  }

  // Doors, then dark glass from the ground up past the end of the deck.
  panes(front, glass, [36.2, 38.6], [SQUARE, 3.7], { across: 3, rise: 2.3 });
  panes(front, glass, [40.4, 41.6], [SQUARE, 3.7], { across: 2, rise: 2.3 });
  panes(front, glass, [43.3, 52.2], [SQUARE, 5.3], {
    across: 6,
    rise: 1.3,
    lit: 0x565656,
    off: 0.03,
  });

  for (const u of [2, 10.6, 16.4, 38.9, 43.2, 47.6])
    front.box(STEEL, [u - 0.09, u + 0.09], [SQUARE, 9], [0.12, 0.3]);
}

/** The iron gables to the harbour, and the box between them. */
function harbourSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [-21.91, 34.69], [35, 28.7], 0.05);
  const end = front.length;

  const roof = (u: number) => {
    if (u < 23.7)
      return u < 14.8
        ? 18.66 - ((14.8 - u) * 5.2) / 14.8
        : 18.66 - (u - 14.8) * 0.26;

    return u < 45.05
      ? 18.45 - (45.05 - u) * 0.2
      : 18.45 - ((u - 45.05) * 4.7) / (end - 45.05);
  };

  front.shape(
    IRON,
    [
      [0, -2],
      [23.7, -2],
      [23.7, roof(23.69) - 0.1],
      [14.8, 18.55],
      [0, roof(0) - 0.05],
    ],
    0
  );
  front.shape(
    IRON,
    [
      [37.2, 5.1],
      [end, 5.1],
      [end, roof(end) - 0.05],
      [45.05, 18.35],
      [37.2, roof(37.2) - 0.1],
    ],
    0
  );

  for (let u = 0.6; u < end - 0.3; u += 0.95)
    if (u < 23.4 || u > 37.3)
      front.panel(
        RIB,
        [u, u + 0.06],
        [u < 30 ? -2 : 5.1, roof(u) - 0.2],
        0.012
      );

  for (const [p, q] of [
    [0, 14.8],
    [45.05, end],
  ])
    front.stick(LETTER, [p, roof(p) - 0.12], [q, roof(q) - 0.12], 0.26, {
      off: 0,
      deep: 0.12,
    });

  // Louvres high up, and the doors onto the stairs.
  front.box(0xb4b4b4, [45.7, 48.1], [11.1, 12.4], [0, 0.08]);
  front.box(STEEL, [52.35, 56.65], [5.05, 7.7], [0, 0.03]);

  for (const u of [52.42, 54.52])
    front.panel(WALL, [u, u + 2.06], [5.05, 7.62], 0.04);

  for (const u of [53.6, 54.9])
    front.panel(BOARD, [u, u + 0.2], [6.35, 6.85], 0.05);

  // The box: dark battens all round, over the way in for lorries.
  const face = wallFront(b, glass, [1.6, 35.89], [15.12, 34.42], 0.06);
  const wide = face.length;
  const low = 7.6;

  const top = (u: number) => 21 - (Math.abs(u - wide / 2) * 2.6) / (wide / 2);

  face.shape(
    BOX,
    [
      [-0.05, low],
      [wide + 0.05, low],
      [wide + 0.05, top(wide)],
      [wide / 2, top(wide / 2) - 0.02],
      [-0.05, top(0)],
    ],
    0
  );

  for (let y = low + 0.3; y < 20.8; y += 0.42) {
    const cut = y > top(0) ? ((21 - y) / 2.6) * (wide / 2) : wide / 2;
    face.panel(
      SEAM,
      [wide / 2 - cut + 0.05, wide / 2 + cut - 0.05],
      [y, y + 0.05],
      0.012
    );
  }

  for (const k of [0.2, 0.4, 0.6, 0.8])
    face.panel(
      0x343434,
      [wide * k, wide * k + 0.05],
      [low, top(wide * k) - 0.1],
      0.02
    );

  name(b, face, 0.62, 14.65);
  face.box(STEEL, [-0.1, wide + 0.1], [low - 0.16, low + 0.06], [-0.05, 0.12]);

  for (const side of [
    wallFront(b, glass, [1.23, 32.4], [1.6, 35.89], 0.06),
    wallFront(b, glass, [15.12, 34.42], [14.74, 30.9], 0.06),
  ]) {
    side.panel(BOX, [-0.05, side.length + 0.06], [low, 18.35], 0);

    for (let y = low + 0.3; y < 18.2; y += 0.42)
      side.panel(SEAM, [0, side.length], [y, y + 0.05], 0.012);
  }

  // Under it, white at the sides and dark between.
  face.panel(WALL, [0, wide], [-1, low - 0.16], 0);
  face.panel(VOID, [2.15, 13.2], [-1, low - 0.16], 0.02);

  for (const u of [1.15, 1.9])
    face.panel(JOINT, [u, u + 0.07], [-1, low - 0.16], 0.02);

  // The plain block beside that.
  const shed = wallFront(b, glass, [-7.09, 43.21], [2.42, 42.2], 0.05);
  shed.panel(WALL, [0, shed.length], [-1, 7.9], 0);
  shed.panel(JOINT, [0, shed.length], [7.4, 7.44], 0.012);
  shed.box(0x5c5c5c, [7.7, 8], [6.8, 7], [0, 0.3]);
}

/** The terrace: white above, and a boarded front with a counter below. */
function terrace(b: ModelBuilder, glass: PaneBuilder) {
  const west = wallFront(b, glass, [14.74, 34.92], [16.12, 47.7], 0.05);
  const south = wallFront(b, glass, [16.12, 47.7], [20.97, 47.18], 0.05);
  const front = wallFront(b, glass, [20.97, 47.18], [31.06, 41.29], 0.05);
  const head = 3.8;

  for (const [side, holes] of [
    [west, []],
    [south, [[2.5, south.length, 0, head]]],
    [front, [[0, 10.1, 0, head]]],
  ] satisfies [Front, Hole[]][]) {
    const span: Along = [0, side.length];
    side.clad(WALL, span, [-0.4, 6.45], holes, { off: 0 });
    side.box(LETTER, span, [6.42, 6.54], [-0.12, 0.07]);
    side.panel(JOINT, span, [5.16, 5.22], 0.02);

    for (let u = 0.25; u < side.length - 0.1; u += 0.4)
      side.panel(0xc0c0c0, [u, u + 0.09], [5.3, 6.4], 0.015);
  }

  const boards = (side: Front, [l, r]: Along) => {
    side.panel(TIMBER, [l, r], [-0.3, head], 0);

    for (let u = l + 0.3; u < r - 0.1; u += 0.36)
      side.panel(BOARD, [u, u + 0.05], [-0.3, head], 0.012);
  };

  boards(south, [2.5, south.length]);
  boards(front, [0, 3.35]);
  boards(front, [6, 8.7]);
  front.panel(0x464646, [3.35, 6], [-0.3, head], 0, 0x6c6c6c);
  front.box(0xb4b4b4, [3.45, 5.9], [0.95, 1.05], [0, 0.35]);
  front.panel(0x2e2e2e, [4.7, 5.3], [2.2, 3.5], 0.012);
  front.panel(VOID, [8.7, 10.1], [-0.3, head], 0);

  // Its paving, which the block has as high as the walls round it.
  b.use(0xb0b0b0);
  b.polygon(
    [23, 0, 39],
    (
      [
        [15.05, 35.1],
        [16.35, 47.45],
        [20.9, 46.95],
        [30.8, 41.1],
        [29.5, 29.4],
      ] satisfies Place[]
    ).map(([x, z]): Vec => [x, 6.53, z])
  );
  stairs(b, glass);
}

/**
 * The stairs down from the terrace. The block has them as a box as high as
 * their middle, so they're steps down to its top and drawn on its end below
 * that, which looks right from the water.
 */
function stairs(b: ModelBuilder, glass: PaneBuilder) {
  const [top, level] = [5.05, 3.58];
  const near = 31.2;
  const steps = 7;
  const tread = 0.36;
  const [l, r] = [30.75, 35];
  const turn = near + steps * tread;

  for (let i = 0; i < steps; i++) {
    const y = top - ((top - level) * i) / steps;
    const [z0, z1] = [near + i * tread, near + (i + 1) * tread];
    const drop = y - (top - level) / steps;
    b.use(0xc4c4c4);
    b.quad([l, y - 5, z0], [l, y, z0], [r, y, z0], [r, y, z1], [l, y, z1]);
    b.use(0x8e8e8e);
    b.quad(
      [l, y, z0 - 5],
      [l, drop, z1],
      [r, drop, z1],
      [r, y, z1],
      [l, y, z1]
    );
  }

  b.use(0xc4c4c4);
  b.quad(
    [33, 0, 36],
    [l, level, turn],
    [r, level, turn],
    [r + 0.2, level, 39.2],
    [l + 0.1, level, 39.4]
  );

  const end = wallFront(b, glass, [30.86, 39.44], [35.17, 39.21], 0.05);
  const wide = end.length;
  end.panel(0xcccccc, [0, wide], [-0.4, level], 0);

  for (let y = 0.12; y < level; y += 0.21)
    end.panel(0xa0a0a0, [0.16, wide - 0.16], [y, y + 0.055], 0.012);

  // Its handrails, which come straight at you from here.
  for (const k of [1 / 3, 2 / 3])
    end.panel(LETTER, [wide * k, wide * k + 0.05], [0, level], 0.03);

  // On its side, a white wall down the slope with boards under it.
  const side = wallFront(b, glass, [35.17, 39.21], [34.73, 31.1], 0.05);
  const back = side.length;
  side.panel(0xc4c4c4, [0, back], [-0.4, level], 0);

  side.shape(
    TIMBER,
    [
      [1, -0.4],
      [back, -0.4],
      [back, 3.2],
    ],
    0.015
  );

  for (let y = 0; y < 3; y += 0.3)
    side.panel(
      BOARD,
      [1.1 + ((y + 0.4) * (back - 1)) / 3.6, back],
      [y, y + 0.05],
      0.022
    );

  side.stick(LETTER, [0.1, 0.35], [back, level + 0.1], 1.1, {
    off: 0.03,
    deep: 0.05,
  });

  const half = 0.09;

  for (const x of [l, r]) {
    b.use(IRON);
    b.loft(
      [
        [near, top],
        [turn, level],
      ].map(([z, y]) =>
        [
          [-half, -0.5],
          [half, -0.5],
          [half, 1.05],
          [-half, 1.05],
        ].map(([dx, up]): Vec => [x + dx, y + up, z])
      )
    );
  }
}

/** The long side over Shed 6: pillars, a gutter, and the deck along it. */
function wharfSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [35, 28.7], [27.23, -47.5], 0.05);
  const end = front.length;
  front.panel(IRON, [0, end], [5.4, 13.6], 0);
  front.box(GUTTER, [-0.3, end], [13.45, 13.85], [0, 0.4]);

  for (let i = 0; i < 9; i++) {
    const u = i * 8.68;
    front.box(PILLAR, [u, u + 0.85], [5.4, 13.45], [0, 0.3]);
    front.panel(JOINT, [u + 4.3, u + 4.34], [5.4, 13.4], 0.02);
  }

  for (const y of [7.4, 9.4, 11.4])
    front.panel(0xc2c2c2, [0.9, end], [y, y + 0.04], 0.015);

  // The deck: a white side to it, and the way underneath in shade.
  const south = wallFront(b, glass, [34.46, 31.13], [37.4, 30.85], 0.05);
  const edge = wallFront(b, glass, [37.4, 30.85], [35.05, 8.4], 0.05);

  for (const [side, open] of [
    [south, 0.9],
    [edge, 0],
  ] satisfies [Front, number][]) {
    const span: Along = [0, side.length];
    side.panel(WALL, span, [4.35, 5.5], 0);
    side.box(LETTER, span, [5.5, 5.62], [-0.15, 0.06]);
    side.panel(0xb2b2b2, span, [-0.4, 4.35], 0);
    side.panel(VOID, [open, side.length], [-0.4, 4.3], 0.012);
  }

  for (const [l, r, tone] of [
    [0.4, 3.6, 0xa8a8a8],
    [4.9, 8.4, 0xa8a8a8],
    [3.7, 4.8, 0x5e5e5e],
    [8.5, 9.6, 0x5e5e5e],
  ])
    edge.panel(tone, [l, r], [-0.4, 4.2], 0.03);

  // The north end of the glass hall, between here and the shed.
  const hall = wallFront(b, glass, [32.75, -47.98], [27.73, -47.13], 0.05);
  const wide = hall.length;
  hall.panel(0x5a5a5a, [0, wide], [1.2, 9.05], 0);
  panes(hall, glass, [0.95, wide - 0.1], [1.45, 4.3], {
    across: 5,
    rise: 2.2,
    lit: 0xa4a4a4,
  });
  panes(hall, glass, [0.95, wide - 0.1], [4.85, 8.95], {
    across: 3,
    rise: 1.35,
    lit: 0x8a8a8a,
  });
  hall.box(STEEL, [0.9, wide], [4.3, 4.85], [0, 0.14]);
}

/** The long side to the road: white iron between grey pillars, dark below. */
function roadSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [-30.95, -41.2], [-22.85, 35.8], 0.05);
  const end = front.length;
  const [foot, eaves] = [7.3, 13.2];
  front.panel(IRON, [0, end], [foot, eaves], 0);
  front.panel(0x464646, [0, end], [-3, foot], 0);
  front.box(LETTER, [-0.2, end], [eaves, eaves + 0.3], [0, 0.3]);

  for (let y = foot + 0.5; y < eaves; y += 0.5)
    front.panel(0xc8c8c8, [0, end], [y, y + 0.05], 0.012);

  const pillars = [1.1, 9.4, 17.6, 25.9, 34.1, 42.5, 50.7, 59.1, 67.4, 75.7];

  // Lamps in pairs, low on the iron, in all but the bays without them.
  pillars.slice(0, -1).forEach((u, i) => {
    if (i === 3 || i === 5) return;
    const middle = (u + pillars[i + 1]) / 2;

    for (const at of [middle - 1.05, middle + 1.05]) {
      front.box(STEEL, [at - 0.12, at + 0.12], [7.95, 8.25], [0, 0.3]);
      front.box(
        0x808080,
        [at - 0.09, at + 0.09],
        [7.9, 7.95],
        [0.05, 0.27],
        0xffffff
      );
    }
  });

  for (const u of pillars)
    front.box(0x8a8a8a, [u - 0.33, u + 0.33], [-3, eaves], [0, 0.35]);

  // The name on a dark band, over the last two bays.
  const [l, r] = [59.45, 75.4];
  front.box(0x5c5c5c, [l, r], [8.7, 12.2], [0, 0.12]);

  const sign = wallFront(
    b,
    glass,
    front.place(0, 0.12),
    front.place(end, 0.12),
    0
  );

  for (const [tone, spots] of [
    [
      0x9c9c9c,
      [
        [62.15, 11],
        [63.45, 10.1],
        [62.35, 10.15],
      ],
    ],
    [
      0x868686,
      [
        [62.35, 10.15],
        [63.45, 10.1],
        [62.05, 9.35],
      ],
    ],
  ] satisfies [number, Spot[]][])
    sign.shape(tone, spots, 0.02, 0x3c3c3c);

  b.use(LETTER, 0x8c8c8c);
  painted(b, "TSB", sign.at(63.75, 9.5, 0.02), sign.way, {
    size: 1.3,
    weight: 0.24,
  });
  script(
    sign,
    (u, y) => [68.1 + (u - 6.85) * 0.88, 9.65 + y * 0.88],
    0.15,
    0x808080,
    0x303030
  );

  // The ways in below: a lower ceiling, and doors under their signs.
  front.box(0x545454, [56, 75.4], [3.75, 4.85], [0, 0.1]);

  for (const [from, to] of [
    [59.45, 67.05],
    [67.75, 75.35],
  ])
    panes(front, glass, [from, to], [-1.9, 2.7], {
      across: 6,
      rise: 2.3,
      lit: 0x7c7c7c,
      off: 0.02,
    });

  panes(front, glass, [56.3, 58.6], [-1.9, 3.4], {
    across: 2,
    rise: 2.3,
    lit: 0x6c6c6c,
    off: 0.02,
  });

  for (const [from, to] of [
    [60, 62.6],
    [63.75, 66.4],
    [68.3, 70.95],
    [72.05, 74.75],
  ]) {
    front.box(LETTER, [from, to], [2.8, 3.55], [0.1, 0.2], 0x505050);
    front.panel(
      BOARD,
      from < 67 ? [to - 1.05, to - 0.06] : [to - 0.4, to - 0.06],
      [2.87, 3.48],
      0.21
    );
    front.panel(0x909090, [from + 0.4, from + 1.3], [3.08, 3.26], 0.21);
  }

  front.box(LETTER, [62.8, 63.5], [3, 3.55], [0.1, 0.18]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  entrance(b, glass);
  squareSide(b, glass);
  harbourSide(b, glass);
  terrace(b, glass);
  wharfSide(b, glass);
  roadSide(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const tsbArena: Civic = {
  id: "tsb-arena",
  name: "TSB Arena",
  osm: 38138828,
  site: [1748950.2, 5427999.1, 2.1],
  create,
};

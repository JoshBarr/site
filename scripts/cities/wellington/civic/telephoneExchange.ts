import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { bar, lights, patch } from "./officeFronts";
import { BentWall, clad, panes, rooms, spread, WINDOW } from "./officeGlass";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Central Telephone Exchange, 70 Featherston Street: a tall slab of 1972
// with ribbed slots for windows, a stair tower against it, and a lower wing of
// the early 1980s that goes round to Stout Street. The council's block has
// their shapes, so these are fronts for it.
//
// Where the windows are, which are filled in and the pipes up the wing come
// from the council's photos of 2022. The ribs and the panels are from
// Ballofstring's photo of 2017, and the stair tower's hoods and the frame for
// a hoarding from Engineering New Zealand's of 2014.
//
// The frames are empty: what's advertised changes. The glass at the street
// and what's lit are guesses, and so is the back of the slab, which the wing
// hides. Whose exchange it is isn't written on it.

const CREAM = 0x9c9c9c;
const PIER = 0xa6a6a6;
const FILLED = 0x868686;
const JOINT = 0x7c7c7c;
const WING = 0xacacac;
const BAND = 0xb6b6b6;
const DARK = 0x3e3e3e;
const STEEL = 0x5a5a5a;

const STOREY = 4.28;
const FOOT = -1.2;

/** The tops of the slab's windows, from the seventh floor's down. */
const HEADS = [0, 1, 2, 3, 4, 5, 6].map((i) => 34.1 - STOREY * i);
const TALL = 2.05;
const SLAB = 35.8;

/** The wing's floors line up with the slab's. */
const EAVES = 26.4;
const UPPER: Span = [24.05, 25.5];
const LOWER = [21.2, 16.95, 12.65, 8.35];

/** Slots between ribs, on the floors that `open` has: the rest are filled. */
function slots(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  count: number,
  open: readonly number[],
  seed: number
) {
  const { b } = wall;
  const step = (r - l) / count;

  HEADS.forEach((high, i) => {
    const low = high - TALL;

    if (open.includes(i)) {
      rooms(wall, [l, r], [low, high], { v: 0.03, seed: seed + i, wide: 9 });
      panes(wall, glass, [l, r], [low, high], { pane: 9, v: 0.07 });
    } else {
      b.use(FILLED);
      patch(wall, [l, r], [low, high], 0.03);
      b.use(DARK);
      patch(wall, [l, r], [low - 0.02, low + 0.1], 0.04);
    }

    b.use(PIER);

    // The ribs run on past the windows, over them and under.
    for (let k = 0; k <= count; k++) {
      const u = Math.min(Math.max(l + step * k, l + 0.13), r - 0.13);

      wall.block(
        [u - 0.13, u + 0.13],
        [low - 0.45, high + 0.6],
        0.3,
        0,
        "upright"
      );
    }
  });
}

/** A pair of lines round each course of the panels a wall's made of. */
function courses(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  wall.b.use(JOINT);

  for (let y = low; y < high; y += STOREY / 2)
    patch(wall, [l, r], [y, y + 0.045], v);

  for (let u = l + 2.05; u < r - 0.5; u += 2.05)
    patch(wall, [u, u + 0.035], [low, high], v);
}

/** Single windows in a panelled wall. */
function singles(
  wall: Elevation,
  glass: PaneBuilder,
  spots: readonly (readonly [u: number, high: number])[],
  [wide, tall]: Span,
  seed: number
) {
  spots.forEach(([u, high], i) =>
    wall.glaze(
      glass,
      { u: [u, u + wide], y: [high - tall, high] },
      { v: 0.1, across: 1, seed: seed + i, lit: 0.3, look: WINDOW }
    )
  );
}

/** An empty frame for a hoarding, with a plain sheet in it. */
function hoarding(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;

  b.use(0xa8a8a8);
  patch(wall, [l, r], [low, high], 0.16);
  b.use(STEEL);
  wall.block([l - 0.12, r + 0.12], [high, high + 0.2], 0.3);
  wall.block([l - 0.12, r + 0.12], [low - 0.2, low], 0.3);
  wall.block([l - 0.12, l], [low, high], 0.24, 0, "upright");
  wall.block([r, r + 0.12], [low, high], 0.24, 0, "upright");
}

/** The slab: ribs and slots to the south-west, and panels at its ends. */
function slab(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, [-36.6, 1.8], [-16.4, 31.8]);
  const { length } = front;

  b.use(CREAM);
  patch(front, [0, length], [FOOT, SLAB], 0.02);

  for (const u of [0.3, 6.15, 12.1, 17.75, 35.85]) {
    b.use(PIER);
    front.block([u - 0.3, u + 0.3], [FOOT, SLAB], 0.42, 0, "upright");
  }

  const bays: readonly Span[] = [
    [0.65, 5.7],
    [6.5, 11.7],
    [12.45, 17.4],
    [30.5, 35.5],
  ];

  const open = [
    [0, 6],
    [0, 6],
    [0, 6],
    [0, 1, 4, 6],
  ];

  bays.forEach((span, i) => slots(front, glass, span, 7, open[i], 11 + i * 9));
  rooms(front, [0.65, 2.9], [HEADS[2] - TALL, HEADS[2]], { seed: 5, v: 0.05 });
  panes(front, glass, [0.65, 2.9], [HEADS[2] - TALL, HEADS[2]], { v: 0.08 });

  // The stretch of panels stands out from the rest, and further at its foot.
  const [l, r] = [18, 30.4];

  b.use(PIER);
  front.block([l, r], [2.5, SLAB], 0.36, 0, "upright");
  front.moulding(
    [l, r],
    [
      [0.75, FOOT],
      [0.36, 2.5],
    ]
  );
  courses(front, [l, r], [2.5, SLAB - 0.4], 0.37);

  const panel = new Elevation(b, front.place(l, 0.33), front.place(r, 0.33));

  singles(
    panel,
    glass,
    [
      [1.85, 32.9],
      [3.9, 32.9],
      [7.9, 32.9],
      [9.9, 32.9],
      [3.9, 28.65],
      [7.9, 28.65],
      [9.9, 28.65],
      [1.85, 24.35],
      [4.9, 24.35],
      [6.9, 24.35],
    ],
    [0.72, 1.7],
    51
  );

  // At the street, high dark lights and one covered way in.
  for (const [from, to] of [
    [8, 11.7],
    [14.2, 17.4],
    [30.5, 34],
  ]) {
    b.use(DARK);
    patch(front, [from, to], [4, 4.6], 0.05);
  }

  b.use(DARK, 0x2c2c2c);
  patch(front, [0.7, 5.8], [FOOT, 2.8], 0.05);
  b.use(PIER);
  front.block([0.65, 5.85], [2.8, 4.2], 1.6);

  const end = new Elevation(b, [-16.35, 31.87], [-2.55, 22.57]);

  b.use(CREAM);
  patch(end, [0, end.length], [FOOT, SLAB], 0.02);
  // The council's wall is a little further out at both its corners.
  patch(end, [-0.14, 0.1], [FOOT, SLAB], 0.05);
  courses(end, [0.3, end.length - 0.4], [FOOT, SLAB - 0.4], 0.03);
  singles(
    end,
    glass,
    HEADS.slice(0, 2).flatMap((y) =>
      [0, 1, 2, 3, 4].map((k) => [4.9 + k * 1.52, y] as const)
    ),
    [0.72, TALL],
    71
  );
  hoarding(end, [4.1, 12.9], [6.4, 23]);

  const near = new Elevation(b, [-2.6, 22.5], [-6.9, 16.1]);

  b.use(CREAM);
  patch(near, [0, near.length], [FOOT, SLAB], 0.02);
  patch(near, [0.45, 0.75], [FOOT, SLAB], 0.12);
  slots(near, glass, [0.7, 5.7], 7, [0, 1, 2, 4, 5, 6], 81);
  slots(near, glass, [6.35, 7.25], 1, [0, 1, 2, 4, 5, 6], 91);
  b.use(PIER);
  near.block([-0.12, 0.5], [FOOT, SLAB], 0.42, 0, "upright");
  near.block([5.75, 6.3], [FOOT, SLAB], 0.42, 0, "upright");
  bar(near, [0, near.length], [35, SLAB], 0.42);

  const back = new Elevation(b, [-12, 8.6], [-22.8, -7.6]);

  b.use(CREAM);
  patch(back, [0, back.length], [EAVES, SLAB], 0.02);
  singles(
    back,
    glass,
    [
      [2.4, 32.9],
      [4.4, 32.9],
      [6.2, 32.9],
    ],
    [0.72, 1.7],
    101
  );
  courses(back, [0.3, back.length], [EAVES + 0.5, SLAB - 0.4], 0.03);

  const west = new Elevation(b, [-23.8, -7.4], [-36.6, 1.6]);

  b.use(CREAM);
  patch(west, [0, 12.2], [5, SLAB], 0.3);
  courses(west, [0.2, 12], [5.2, SLAB - 0.4], 0.31);

  const face = new Elevation(b, west.place(0, 0.3), west.place(12.2, 0.3));

  singles(
    face,
    glass,
    HEADS.flatMap((y) => [[4.6, y] as const, [6.15, y] as const]),
    [0.72, 1.9],
    111
  );
  hoarding(face, [8.6, 11.8], [8.4, 20.8]);
}

/** The plant and the lift's motor room on the slab's roof, all plain. */
function plant(b: ModelBuilder) {
  b.use(CREAM);

  for (const [corners, high] of [
    [
      [
        [-27, -3.1],
        [-31.2, -0.3],
        [-28.3, 3.9],
        [-24.1, 1],
        [-27, -3.1],
      ],
      38.7,
    ],
    [
      [
        [-23, 2.7],
        [-24.6, 3.9],
        [-23.5, 5.5],
        [-21.8, 4.4],
        [-23, 2.7],
      ],
      39.7,
    ],
    [
      [
        [-25.4, 4.6],
        [-27.1, 5.6],
        [-25.9, 7.3],
        [-24.3, 6.3],
        [-25.4, 4.6],
      ],
      39.2,
    ],
  ] as const)
    clad(b, corners, [34.95, high]);
}

/** The stair tower, hoods round its windows, and a dish on its roof. */
function stairs(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, [3.2, 9.6], [-1.9, 2]);

  b.use(PIER);
  patch(front, [0, front.length], [FOOT, 41.2], 0.02);

  // Its corners, where these walls and the side ones don't quite meet.
  for (const u of [0, front.length])
    front.block([u - 0.06, u + 0.06], [FOOT, 41.2], 0.05, -0.06);

  courses(front, [0.3, front.length - 0.2], [FOOT, 40.8], 0.03);

  for (let i = 0; i < 8; i++)
    for (const u of [0.75, 7.55]) {
      const [low, high] = [31.1 - STOREY * i, 33.5 - STOREY * i];

      b.use(BAND);
      front.block([u, u + 0.12], [low, high], 0.42);
      front.block([u + 0.72, u + 0.84], [low, high], 0.42);
      front.block([u + 0.12, u + 0.72], [high - 0.15, high], 0.42);
      front.block([u + 0.12, u + 0.72], [low, low + 0.15], 0.42);
      front.glaze(
        glass,
        { u: [u + 0.12, u + 0.72], y: [low + 0.15, high - 0.15] },
        { v: 0.12, across: 1, seed: i * 3 + u, lit: 0.5, look: WINDOW }
      );
    }

  hoarding(front, [2.3, 6.7], [5, 15]);

  for (const [from, to] of [
    [
      [-2.27, 13.35],
      [3.23, 9.65],
    ],
    [
      [-1.9, 2],
      [-7.3, 5.55],
    ],
  ] as const) {
    const side = new Elevation(b, from, to);

    b.use(CREAM);
    patch(side, [0, side.length], [FOOT, 41.2], 0.02);
    courses(side, [0.2, side.length - 0.2], [FOOT, 40.8], 0.03);
  }

  b.use(STEEL);
  b.cylinder([-1.4, 45, 7], [-1.4, 48.6, 7], 0.09);
  b.cylinder([-3.4, 45, 8.6], [-3.4, 47.4, 8.6], 0.06);
  b.use(0xa0a0a0);
  b.cylinder([-1.2, 46.4, 7], [-0.6, 46.55, 6.6], 1.15);

  const over = new Elevation(b, [-7.4, 5.6], [-2.4, 13]);

  b.use(CREAM);
  patch(over, [0, over.length], [SLAB - 0.7, 41.2], 0.03);
  singles(
    over,
    glass,
    [
      [1, 39.6],
      [7.2, 39.6],
    ],
    [0.7, 1.5],
    131
  );

  // Between it and the slab there's glass on Featherston Street's side.
  const gap = new Elevation(b, [-6.9, 16.1], [-2.4, 13]);

  for (let y = 8.2, i = 0; y < 35; y += STOREY, i++)
    rooms(gap, [0, gap.length], [y, Math.min(y + STOREY, 35.1)], {
      seed: 141 + i,
      v: 0.05,
      lit: 0.6,
    });

  panes(gap, glass, [0, gap.length], [8.2, 35.1], {
    pane: 1.1,
    rise: STOREY / 2,
    v: 0.1,
  });

  // It has windows on Stout Street's.
  const link = new Elevation(b, [-7.4, 5.4], [-12, 8.6]);

  b.use(WING);
  patch(link, [0, link.length], [EAVES, 35.1], 0.02);

  for (const [i, y] of [34.3, 29.9].entries()) {
    rooms(link, [0.4, 4.8], [y - 1.4, y], { seed: 121 + i, v: 0.03 });
    panes(link, glass, [0.4, 4.8], [y - 1.4, y], { pane: 1.05, v: 0.08 });
  }
}

/** A group of the wing's windows on one floor, blinds down in half of them. */
function group(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  [low, high]: Span,
  seed: number
) {
  const { b } = wall;
  const count = Math.max(1, Math.round((span[1] - span[0]) / 1.5));

  lights(span, count, 0.14).forEach((u, i) => {
    const shut = roll(seed * 13 + i * 7) < 0.45;
    const on = roll(seed * 41 + i * 3) < 0.35;

    b.use(shut ? 0x8c8c8c : 0x383838, on ? 0x888888 : 0x0c0c0c);
    patch(wall, u, [low, high], 0.05);
    panes(wall, glass, u, [low, high], { pane: 9, v: 0.08 });
  });
}

/**
 * One side of the wing: a floor of windows over a deep band, then sloping
 * bands under each floor's windows, with piers in front.
 */
function side(
  wall: Elevation,
  glass: PaneBuilder,
  upper: readonly Span[],
  lower: readonly Span[],
  piers: readonly Span[],
  seed: number
) {
  const { b, length } = wall;

  b.use(WING);
  patch(wall, [0, length], [4.9, EAVES], 0.02);

  upper.forEach((span, k) => group(wall, glass, span, UPPER, seed + k * 5 + 1));
  b.use(BAND);
  bar(wall, [-0.3, length + 0.3], [25.75, EAVES], 0.4);
  bar(wall, [-0.3, length + 0.3], [22.1, 23.8], 0.55);

  LOWER.forEach((high, i) => {
    const low = high - 1.45;

    lower.forEach((span, k) =>
      group(wall, glass, span, [low, high], seed + i * 11 + k * 5)
    );
    b.use(WING);
    wall.moulding(
      [0, length],
      [
        [0.06, low - 2.2],
        [0.34, low - 1.8],
        [0.34, low - 0.4],
        [0.06, low - 0.08],
      ],
      false
    );
  });

  b.use(BAND);

  for (const [l, r] of piers) {
    wall.block([l, r], [7.2, 22.1], 0.5, 0, "upright");
    wall.moulding(
      [l, r],
      [
        [0.95, 4.9],
        [0.5, 7.2],
      ]
    );

    // Brackets hold up the band at the piers' edges.
    for (const u of [l - 0.12, r - 0.24])
      wall.block([u, u + 0.36], [20.9, 22.1], 0.85, 0.3, "hung");
  }
}

/** The lower wing, from Featherston Street round to Stout Street. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  side(
    new Elevation(b, [-7.4, 5.4], [11, -7.8]),
    glass,
    [
      [9.4, 12.6],
      [14.7, 18.7],
      [20.9, 22.5],
    ],
    [
      [9.4, 12.6],
      [14.7, 18.5],
      [20.9, 22.5],
    ],
    [
      [12.9, 14.4],
      [18.8, 20.7],
    ],
    201
  );

  for (const [i, wall] of [
    new Elevation(b, [11, -7.8], [14.6, -15.7]),
    new Elevation(b, [14.6, -15.7], [9.3, -23.7]),
    new Elevation(b, [9.3, -23.7], [0.6, -23.35]),
  ].entries())
    side(
      wall,
      glass,
      [[0.3, wall.length - 0.3]],
      [[2.2, wall.length - 2.2]],
      [],
      221 + i * 20
    );

  const stout = new Elevation(b, [0.5, -23.3], [-16.7, -11.7]);

  side(
    stout,
    glass,
    [
      [0.1, 1.4],
      [4.3, 8.8],
      [11.6, 16],
      [18.8, 20.6],
    ],
    [
      [0.1, 1.4],
      [4.3, 8.8],
      [11.6, 16],
      [18.8, 20.6],
    ],
    [
      [1.6, 4.05],
      [9.1, 11.3],
      [16.2, 18.6],
    ],
    281
  );

  // A pair of pipes goes up from the canopy, and over the band.
  b.use(DARK);

  for (const u of [9.75, 10.65]) {
    stout.block([u, u + 0.3], [6, 21.6], 0.85, 0.5, "upright");
    stout.block([u, u + 0.3], [21.6, EAVES + 0.4], 1, 0.55);
  }

  side(
    new Elevation(b, [-16.7, -11.7], [-19.1, -5.6]),
    glass,
    [[1.6, 6.2]],
    [[1.9, 6.2]],
    [],
    321
  );
}

/** Glass under the canopies, and round the pavilion at the corner. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  for (const [i, line] of [
    new BentWall(b, [
      [15.3, -16.6],
      [17.7, -21.6],
      [17.5, -24.4],
      [14.8, -28.5],
      [12.1, -29.8],
      [9.2, -29.6],
      [7.1, -28.1],
    ]),
    new BentWall(b, [
      [1.3, -24.4],
      [-4.2, -20.7],
      [-18.4, -11.2],
      [-23.8, -7.5],
      [-33.8, -0.7],
    ]),
  ].entries()) {
    const high = i ? 3.3 : 2.7;
    const bays = Math.round(line.round / 3);
    const wide = line.round / bays;

    for (let k = 0; k < bays; k++) {
      const [l, r] = [wide * k, wide * (k + 1)];
      const on = roll(401 + i * 50 + k) < 0.6;

      b.use(0x404040, on ? 0x909090 : 0x101010);
      spread(line, [l, r], [FOOT, high], 0.05);
      panes(line, glass, [l, r], [FOOT, high], { pane: 1.5, v: 0.12 });
      b.use(STEEL);
      patch(line, [l, l + 0.16], [FOOT, high], 0.15);
    }

    b.use(BAND);

    for (let k = 0; k < bays; k++)
      spread(line, [wide * k, wide * (k + 1)], [high, high + 0.35], 0.14);
  }
}

export const telephoneExchange: Civic = {
  id: "telephone-exchange",
  name: "Central Telephone Exchange",
  osm: 133129611,
  site: [1748932.7, 5428586.7, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    slab(b, glass);
    plant(b);
    stairs(b, glass);
    wing(b, glass);
    street(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown, setBack } from "./riddifordMiddle";
import { boarded, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { hanging } from "./shopParts";
import { bullnose, lamps, posts, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 4 Rintoul Street, at the corner with Riddiford Street: a narrow timber shop,
// its parapet curving down along the side. It was the bar Monterey, and is now
// a restaurant, The India Kitchen.
//
// The council's block is behind it, less the verandah. The parapet's side and
// its paint are off Alixun's photos of April 2025 on Panoramax, and the front's
// two windows and ledges off the council's aerial photos (2022).
//
// Guessed: the shop's own front and the verandah's edge, behind trees and a
// bus shelter in every photo, and the plain shop next door, which the council's
// block has open under the verandah the two share.

const BOARDS = 0xb4b4b4;
const WHITE = 0xc6c6c6;
const DARK = 0x4a4a4a;

/** The front, clear of the edge of the council's roof. */
const START: Place = [9.355, 5.072];
const END: Place = [10.993, -0.907];

const LEDGE = 7.05;
const TOP = 8.86;
const EDGE = 2.24;

/** How far the verandah goes past the front, along next door's. */
const PAST = -5.1;

const ground = (u: number) => 0.02 + u * 0.02;

/** The parapet's side: flat by the street, then curving down to the gutter. */
const SIDE: Span[] = [
  [0, 7.5],
  [0.16, 7.52],
  [0.42, 7.66],
  [0.66, 7.94],
  [0.84, 8.28],
  [1.02, 8.56],
  [1.24, 8.74],
  [1.5, 8.82],
  [2.3, TOP],
];

function parapet(wall: Elevation) {
  const { b, length } = wall;
  crown(
    wall,
    [
      [0, TOP],
      [length, TOP],
    ],
    LEDGE,
    [0, -0.18],
    { tone: BOARDS, cap: DARK }
  );
  boards(wall, [LEDGE + 0.1, TOP - 0.1], () => [0.4, length - 0.4], {
    paint: shade(BOARDS, 0.74),
    every: 0.2,
  });

  // Its two sides, back over the roof, each seen from in and out.
  const back = -2.3;

  const north = new Elevation(
    b,
    wall.place(length, 0),
    wall.place(length, back)
  );

  const south = new Elevation(b, wall.place(0, back), wall.place(0, 0));

  const flipped = SIDE.map(([u, y]): Span => [-back - u, y]).reverse();

  for (const [side, line] of [
    [north, flipped],
    [south, SIDE],
  ] satisfies [Elevation, Span[]][]) {
    crown(side, line, 6.95, [0, -0.16], { tone: BOARDS, cap: DARK });
    boards(
      side,
      [6.95, TOP - 0.1],
      (y) => {
        const on = SIDE.find(([, up]) => up > y + 0.08)?.[0] ?? 1.5;

        return side === north ? [0.36, -back - on] : [on, -back - 0.36];
      },
      { paint: shade(BOARDS, 0.74), every: 0.2 }
    );
  }

  // The ledge across the front, with a second one down at the verandah.
  b.use(DARK);
  wall.moulding(
    [-0.04, length + 0.04],
    [
      [0, LEDGE - 0.2],
      [0.06, LEDGE - 0.18],
      [0.1, LEDGE - 0.08],
      [0.24, LEDGE - 0.02],
      [0.26, LEDGE + 0.06],
      [0, LEDGE + 0.1],
    ]
  );
  wall.block([0, length], [3.86, 3.98], 0.08);

  // Broad corner boards, on up past the parapet as small piers.
  for (const u of [0.2, length - 0.2]) {
    b.use(WHITE);
    wall.block(around(u, 0.2), [3.6, LEDGE - 0.18], 0.06, 0, "upright");
    upstand(wall, around(u, 0.2), [LEDGE + 0.08, TOP + 0.14], 0.07, -0.34);
    b.use(DARK);
    wall.block(around(u, 0.26), [TOP + 0.14, TOP + 0.23], 0.13, -0.4);
  }
}

/** Next door's shop, under the same verandah: a plain front, as a guess. */
function nextDoor(b: ModelBuilder, glass: PaneBuilder) {
  const shop = new Elevation(b, [7.06, 9.77], [8.35, 5.05]);

  shopRow(
    shop,
    glass,
    [
      { u: [0.35, 1.9], across: 1 },
      { u: [2.1, 3], door: true, across: 1, over: 1 },
      { u: [3.2, 4.6], across: 1 },
    ],
    {
      foot: ground,
      top: 2.7,
      up: 3.9,
      line: 2.25,
      tone: 0x5e5e5e,
      frame: 0x8a8a8a,
      riser: 0.6,
      glow: 0x78,
      seed: 6,
    }
  );

  // Its south side, as far back as shows from the street.
  const side = new Elevation(b, [2.24, 8.45], [7.06, 9.77]);
  b.use(0x7c7c7c);
  patch(side, [0, side.length], [-0.4, 3.9], 0);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);
  const { length } = wall;
  const back = -0.62;

  boarded(wall, glass, [0, length], [3.6, LEDGE], {
    holes: [
      { u: [1.55, 2.6], y: [4.85, 6.7] },
      { u: [3.55, 4.6], y: [4.85, 6.7] },
    ],
    paint: BOARDS,
    frame: DARK,
    trim: DARK,
    wide: 0.09,
    seed: 8,
  });
  b.use(BOARDS);

  for (const [u, side] of [
    [0, -1],
    [length, 1],
  ])
    wall.face(
      [
        [u, -0.4, back],
        [u, -0.4, 0],
        [u, LEDGE, 0],
        [u, LEDGE, back],
      ],
      [side, 0, 0]
    );
  parapet(wall);

  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 2.3], across: 2, show: "tables" },
      { u: [2.6, 3.65], door: true, across: 2, over: 2 },
      { u: [3.95, length - 0.4], across: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 2.85,
      up: 3.6,
      line: 2.3,
      tone: 0x7c7c7c,
      frame: DARK,
      riser: 0.6,
      glow: 0x74,
      seed: 4,
    }
  );

  bullnose(wall, [PAST, length], {
    high: 3.82,
    low: 3.16,
    reach: EDGE,
    paint: 0x787878,
    rib: 0x666666,
    gutter: 0xc0c0c0,
  });
  b.use(0xbcbcbc);
  posts(
    wall,
    [PAST + 0.15, -2.5, 0.05, length / 2, length - 0.15],
    EDGE - 0.1,
    ground,
    3.08
  );
  lamps(wall, [0.4, length - 0.4], 3.06, 1, 2.4);
  setBack(wall, [PAST, 0], 3.82, -0.99, 0x747474);

  nextDoor(b, glass);

  // The board under the verandah, square to the street.
  const middle = length / 2 + 0.5;
  b.use(0x5c5c5c);
  hanging(wall, middle, [0.4, 1.9], [2.5, 2.93], 0.04);

  return { solid: b.build(), glass: glass.build() };
}

export const rintoul4: Civic = {
  id: "rintoul-4",
  name: "4 Rintoul Street",
  osm: 561923519,
  site: [1748906, 5425100.9, 20.4],
  // The verandah, with next door's: the council has the two as one. Then a bus
  // shelter that it has as a solid block.
  gone: [
    {
      outline: [
        [13.3, 0.1],
        [10.1, -0.8],
        [8.9, 4],
        [6.95, 3.75],
        [6.75, 4.95],
        [8.1, 5.3],
        [6.8, 9.8],
        [10.4, 10.9],
      ],
      high: 3.9,
    },
    {
      outline: [
        [12.2, -3.1],
        [15.8, -1.2],
        [17.7, -4.8],
        [15.2, -6.1],
        [13.2, -5.2],
      ],
      high: 3.2,
    },
  ],
  create,
};

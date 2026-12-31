import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boarded, braced, framedSash, lean } from "./abelSmithParts";
import { scroll } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Superfina, 232 Cuba Street: a bar in a pair of timber shops from the turn of
// the last century, one house over the two of them, with a pair of sashes to
// each, a deep cornice on brackets and a tall plain parapet.
//
// The council's block is behind it. The front is off a letting agent's photo
// of the corner shop two doors along (2025), and its sizes off the council's
// aerial photos (2022), which have the side over the car park too.
//
// Guessed: all that's under the verandah.

const BOARDS = 0x8c8c8c;
const TRIM = 0x9c9c9c;
const SHADE = 0x747474;
const CAP = 0x4e4e4e;

const LINE: Place[] = [
  [8.5, 7.1],
  [12.05, -0.85],
];

/** The side over the car park, its wall set back past the parapet. */
const LOT: Place[] = [
  [12.05, -0.8],
  [0.6, -5.92],
];

const REACH = 2.35;
const VERANDAH = 3.75;
const CORNICE = 7.45;
const TOP = 9.24;
const MIDDLE = 4.15;

const PAIRS: Span[][] = [
  [
    [1.05, 2.02],
    [2.18, 3.15],
  ],
  [
    [5.2, 6.17],
    [6.33, 7.3],
  ],
];

const ground = () => -0.5;

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  const holes = PAIRS.flat().map((u): Opening => ({ u, y: [4.75, 6.8] }));

  boarded(wall, all, [3.2, CORNICE + 0.1], BOARDS, { holes });

  for (const hole of holes)
    framedSash(wall, glass, hole, {
      trim: TRIM,
      paint: 0x8a8a8a,
      v: -0.16,
      wide: 0.07,
      out: 0.05,
      sill: 0.02,
      lit: 0.5,
    });

  for (const [first, last] of PAIRS) {
    const span: Span = [first[0], last[1]];
    b.use(TRIM);

    for (const u of span) wall.block(around(u, 0.1), [4.6, 6.9], 0.09);
    wall.block([span[0] - 0.22, span[1] + 0.22], [6.9, 7.02], 0.16);
    wall.block([span[0] - 0.18, span[1] + 0.18], [4.55, 4.68], 0.18);
  }

  // Pilasters, up through the parapet.
  for (const u of [0.14, MIDDLE, length - 0.14]) {
    b.use(TRIM);
    wall.block(around(u, 0.14), [3.7, CORNICE], 0.07);
    wall.block(around(u, 0.13), [CORNICE + 0.45, TOP], 0.05, -0.3);
    scroll(wall, u, [CORNICE - 0.5, CORNICE + 0.12], 0.13, 0.46);
  }

  b.use(SHADE);
  wall.moulding(all, [
    [0, CORNICE - 0.12],
    [0.08, CORNICE - 0.1],
    [0.1, CORNICE + 0.1],
    [0, CORNICE + 0.12],
  ]);
  b.use(TRIM);
  wall.moulding(
    [-0.12, length + 0.2],
    [
      [0, CORNICE + 0.08],
      [0.44, CORNICE + 0.12],
      [0.56, CORNICE + 0.3],
      [0.56, CORNICE + 0.38],
      [0, CORNICE + 0.5],
    ]
  );

  boarded(wall, all, [CORNICE + 0.45, TOP - 0.06], BOARDS);
  b.use(CAP);
  wall.block([-0.06, length + 0.06], [TOP - 0.06, TOP + 0.05], 0.1, -0.6);
  returns(wall, BOARDS, [-1.2, TOP]);
}

/** The iron over the footpath, on posts at the kerb. */
function verandah(wall: Elevation) {
  const { length } = wall;
  const low = 3.2;
  lean(wall, [0.05, length], {
    high: VERANDAH,
    low,
    reach: REACH,
    iron: 0x6e6e6e,
    rib: 0x676767,
    board: 0x4e4e4e,
    deep: 0.4,
    ends: [false, true],
  });
  wall.b.use(0x5c5c5c);
  braced(wall, [0.35, 3, 5.7, length - 0.2], REACH - 0.1, ground, low - 0.1);
  lamps(wall, [0.6, length - 0.6], 2.95, 1.4, 2.6);
}

function shopfronts(wall: Elevation, glass: PaneBuilder) {
  shopRow(
    wall,
    glass,
    [
      { u: [0.45, 1.6], across: 1, over: 2, show: "tables" },
      { u: [1.75, 2.7], door: true, across: 1, over: 1 },
      { u: [2.85, 3.95], across: 1, over: 2, show: "tables" },
      { u: [4.4, 5.6], across: 1, over: 2, show: "tables" },
      { u: [5.75, 6.75], door: true, over: 1 },
      { u: [6.9, 8.25], across: 1, over: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 2.65,
      up: 3.2,
      line: 2.02,
      tone: 0x6a6a6a,
      frame: 0x565656,
      riser: 0.6,
      seed: 232,
    }
  );
}

/** The side over the car park: its boards, two windows and a painted sign. */
function side(gable: Elevation, wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = [
    [4.85, 5.5],
    [6.65, 7.15],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [5.75, 6.75] }));

  // Boards over the block's own, which has windows here that aren't there.
  boarded(gable, [0, 2.6], [3.75, 9.2], BOARDS);
  boarded(wall, [2.6, 12], [3.75, 6.9], BOARDS);

  for (const hole of holes)
    framedSash(wall, glass, hole, {
      trim: TRIM,
      paint: 0x7c7c7c,
      v: 0.08,
      wide: 0.1,
      out: 0.12,
      sill: 0.05,
      lit: 0.4,
    });

  b.use(0x929292);
  gable.block([1.15, 4.2], [4, 7.1], 0.07);
  b.use(0x7a7a7a);

  for (const y of [4, 7.04]) patch(gable, [1.15, 4.2], [y, y + 0.06], 0.082);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upstairs(wall, glass);
  verandah(wall);
  shopfronts(wall, glass);
  side(fronts(b, LOT, 0.1)[0], fronts(b, LOT, -0.06)[0], glass);

  return { solid: b.build(), glass: glass.build() };
}

export const superfina: Civic = {
  id: "superfina",
  name: "Superfina, 232 Cuba Street",
  osm: 252076933,
  site: [1748530.6, 5426872.7, 16.3],
  gone: [{ outline: footway(LINE, 3.6), high: 4.6 }],
  create,
};

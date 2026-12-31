import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boarded, braced, framedSash, laces, lean } from "./abelSmithParts";
import { scroll } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, ends } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 268 Cuba Street: a narrow old shop with a floor over it, one of those done up
// and sold after the bypass came through. Lapped boards painted maroon all
// over, two sashes, a tall parapet and a white iron verandah.
//
// The council's block is behind it, with its roof. The front and the back are
// off the council's aerial photos (2022), and the boards and their paint off a
// letting agent's photo of the pair of shops next door (2025).
//
// Guessed: the shopfront, which no photo we found has, and the brackets.

const BOARDS = 0x5a5a5a;
const TRIM = 0x626262;
const WHITE = 0xa4a4a4;

const LINE: Place[] = [
  [4.6, 6.5],
  [7.5, 0],
];

const CORNICE = 7.55;
const TOP = 9.3;
const REACH = 2.15;

const ground = (u: number) => -0.1 - u * 0.045;

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  const holes = [2.25, 4.9].map((u): Opening => ({
    u: around(u, 0.46),
    y: [4.75, 6.75],
  }));

  boarded(wall, all, [3.3, CORNICE], BOARDS, { holes });

  for (const hole of holes) {
    framedSash(wall, glass, hole, {
      trim: TRIM,
      paint: WHITE,
      v: -0.15,
      wide: 0.13,
      out: 0.07,
      sill: 0.1,
      lit: 0.6,
    });
    b.use(TRIM);
    wall.block([hole.u[0] - 0.2, hole.u[1] + 0.2], [6.88, 6.98], 0.13);
  }

  for (const u of [0.12, length - 0.12]) {
    b.use(TRIM);
    wall.block(around(u, 0.12), [3.4, TOP], 0.05, -0.3);
    scroll(wall, u, [CORNICE - 0.5, CORNICE + 0.06], 0.12, 0.36);
  }

  // The cornice, and three mouldings up the parapet.
  b.use(TRIM);
  wall.moulding(
    [-0.08, length + 0.08],
    [
      [0, CORNICE - 0.08],
      [0.12, CORNICE - 0.04],
      [0.4, CORNICE + 0.1],
      [0.46, CORNICE + 0.28],
      [0.46, CORNICE + 0.34],
      [0, CORNICE + 0.5],
    ]
  );
  boarded(wall, all, [CORNICE + 0.4, TOP], BOARDS, { every: 0.3 });
  b.use(0x6c6c6c);
  wall.moulding(all, [
    [0, 8.72],
    [0.1, 8.76],
    [0.1, 8.84],
    [0, 8.9],
  ]);
  wall.block([-0.06, length + 0.06], [TOP - 0.06, TOP + 0.05], 0.12, -0.5);

  // The council has the wall under the parapet further back.
  b.use(BOARDS);
  ends(wall, all, [-1.2, TOP], 0, -0.95);
}

function verandah(wall: Elevation) {
  const { length } = wall;
  lean(wall, [0, length], {
    high: 4.05,
    low: 3.3,
    reach: REACH,
    iron: 0xa8a8a8,
    rib: 0x9e9e9e,
    board: TRIM,
    deep: 0.24,
  });
  wall.b.use(WHITE);
  const along = [0.2, length / 2, length - 0.2];
  braced(wall, along, REACH - 0.08, ground, 3.1, { arm: 0 });
  laces(wall, along, REACH - 0.08, 3.06);
  lamps(wall, [0.8, length - 0.8], 3, 1.2, 2.8);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upstairs(wall, glass);
  verandah(wall);
  shopRow(
    wall,
    glass,
    [
      { u: [0.45, 2.75], across: 2, over: 4 },
      { u: [3.05, 4], door: true, across: 1, over: 1 },
      { u: [4.3, 6.6], across: 2, over: 4 },
    ],
    {
      foot: ground,
      top: 2.85,
      up: 3.4,
      line: 2.35,
      tone: BOARDS,
      frame: 0x4c4c4c,
      riser: 0.65,
      seed: 268,
    }
  );

  // The side over the lane, and the back, in boards over the block's own.
  const [lane] = fronts(
    b,
    [
      [-8.4, 0.2],
      [4.3, 5.8],
    ],
    0.08
  );

  const [rear] = fronts(
    b,
    [
      [-6, -5.3],
      [-8.5, 0.2],
    ],
    0.05
  );

  boarded(lane, [0, lane.length], [3.6, 7.55], BOARDS);
  boarded(rear, [0, rear.length], [0.4, 7.55], BOARDS);
  plainWindows(
    lane,
    glass,
    [
      { u: [4.15, 4.95], y: [5.35, 7] },
      { u: [8.75, 9.5], y: [5.35, 7] },
    ],
    { paint: WHITE, sill: TRIM }
  );
  plainWindows(
    rear,
    glass,
    [
      { u: [4.1, 4.95], y: [5.6, 7] },
      { u: [3.7, 4.95], y: [2.3, 3.5] },
    ],
    { paint: WHITE, sill: TRIM }
  );

  return { solid: b.build(), glass: glass.build() };
}

export const cuba268: Civic = {
  id: "cuba-268",
  name: "268 Cuba Street",
  osm: 254945215,
  site: [1748491, 5426776.4, 17.6],
  gone: [{ outline: footway(LINE, 3.4), high: 4.7 }],
  create,
};

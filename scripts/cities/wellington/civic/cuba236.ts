import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boarded, braced, lean, ribs } from "./abelSmithParts";
import { sashes, scroll } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 236 Cuba Street, next door to Superfina: two storeys of painted boards from
// about 1900, a pair of shops under four narrow sashes, each in a heavy frame
// of its own with a fan under a round hood and a sill on brackets.
//
// The council's block is behind it. The front and the bare sheets of its south
// side are off a letting agent's photo of the corner shop next door (2025):
// before that it was bright green, in one of 2017. The sizes are from the
// council's aerial photos (2022).
//
// Guessed: the shops' doors, and whose they are, so they have no names.

const BOARDS = 0x9a9a9a;
const PALE = 0xa2a2a2;
const RED = 0x525252;
const BROWN = 0x666666;
const SIDE = 0x7e7e7e;

const LINE: Place[] = [
  [3.05, 6.5],
  [7.15, -2.75],
];

const REACH = 2.3;
const VERANDAH = 3.4;
const CORNICE = 6.5;
const TOP = 8.3;

const WINDOWS = [1.65, 3.7, 6.45, 8.5];
const HALF = 0.33;

const ground = (u: number) => -0.42 - u * 0.008;

/** A narrow sash in its frame: hood, fan, jambs and a bracketed sill. */
function framed(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const hole: Opening = { u: around(u, HALF), y: [3.78, 5.55] };

  const fan: Opening = {
    u: around(u, HALF + 0.03),
    y: [5.62, 5.9],
    rise: 0.25,
  };

  sashes(wall, glass, hole, {
    v: -0.18,
    paint: 0x6e6e6e,
    lit: 0.5,
    frame: 0.05,
  });

  b.use(RED);
  wall.block([u - HALF - 0.16, u - HALF], [3.62, 5.62], 0.1);
  wall.block([u + HALF, u + HALF + 0.16], [3.62, 5.62], 0.1);
  wall.block([u - HALF - 0.2, u + HALF + 0.2], [5.55, 5.66], 0.14);

  // The fan, on a board that's darker than its leaves.
  sheet(wall, head(fan), 0.05);
  wall.band(
    head({ u: around(u, HALF + 0.09), y: [5.62, 5.95], rise: 0.3 }),
    0.11,
    0.17
  );
  b.use(PALE);

  for (const turn of [-1, -0.5, 0, 0.5, 1]) {
    const [x, y] = [Math.sin(turn), Math.cos(turn)];

    sheet(
      wall,
      [
        [u + x * 0.04, 5.68],
        [u + x * 0.27 + y * 0.025, 5.66 + y * 0.18 - x * 0.02],
        [u + x * 0.27 - y * 0.025, 5.66 + y * 0.18 + x * 0.02],
      ],
      0.062
    );
  }

  b.use(RED);
  wall.block([u - HALF - 0.24, u + HALF + 0.24], [3.6, 3.72], 0.2);

  for (const side of [-1, 1])
    scroll(wall, u + side * (HALF + 0.06), [3.3, 3.6], 0.07, 0.16);
  wall.block(around(u, HALF - 0.05), [3.46, 3.6], 0.06, 0, "hung");
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];
  const pilasters = [0.18, length / 2, length - 0.18];

  boarded(wall, all, [2.9, CORNICE], BOARDS, {
    holes: WINDOWS.map((u) => ({ u: around(u, HALF), y: [3.72, 5.6] })),
  });

  for (const u of WINDOWS) framed(wall, glass, u);

  for (const u of pilasters) {
    b.use(BROWN);
    wall.block(around(u, 0.11), [3.4, CORNICE - 0.45], 0.06);
    b.use(RED);
    scroll(wall, u, [CORNICE - 0.62, CORNICE + 0.06], 0.13, 0.36);
    wall.block(around(u, 0.15), [CORNICE - 0.74, CORNICE - 0.62], 0.1);
    wall.block(around(u, 0.09), [CORNICE + 0.38, TOP - 0.06], 0.04, -0.2);
  }

  b.use(PALE);
  wall.moulding(
    [-0.14, length + 0.02],
    [
      [0, CORNICE - 0.02],
      [0.4, CORNICE + 0.04],
      [0.5, CORNICE + 0.2],
      [0.5, CORNICE + 0.3],
      [0, CORNICE + 0.42],
    ]
  );

  // The parapet's upright sheets, and the cap that hides the roof.
  wall.b.use(BOARDS);
  patch(wall, all, [CORNICE + 0.35, TOP], 0);
  ribs(wall, all, () => [CORNICE + 0.42, TOP - 0.06], 0x868686, {
    every: 0.62,
    wide: 0.03,
  });
  b.use(PALE);
  wall.block([-0.06, length], [TOP - 0.05, TOP + 0.04], 0.09, -0.85);
  returns(wall, BOARDS, [-1.2, TOP]);

  // On to the sheets round the corner, which stand out from the block.
  patch(wall, [-0.27, 0], [2.9, TOP], -0.01);
}

function verandah(wall: Elevation) {
  const { length } = wall;
  const low = 2.75;
  lean(wall, [0.02, length - 0.02], {
    high: VERANDAH,
    low,
    reach: REACH,
    iron: 0xa0a0a0,
    rib: 0x989898,
    board: 0x949494,
    deep: 0.32,
    ends: [true, false],
  });

  // The south end is boarded over, in the corner shop's paint.
  for (const [way, u] of [
    [-1, 0.005],
    [1, 0.035],
  ]) {
    wall.b.use(SIDE);
    wall.face(
      [
        [u, VERANDAH + 0.04, 0],
        [u, low + 0.05, REACH + 0.06],
        [u, low - 0.34, REACH + 0.06],
        [u, low - 0.34, 0],
      ],
      [way, 0, 0]
    );
  }

  wall.b.use(RED);
  braced(
    wall,
    [0.12, 3.4, 6.75, length - 0.2],
    REACH - 0.08,
    ground,
    low - 0.2
  );
  lamps(wall, [0.6, length - 0.6], 2.55, 1.4, 3.2);
}

function shopfronts(wall: Elevation, glass: PaneBuilder) {
  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 1.9], across: 2 },
      { u: [2.05, 2.95], door: true, across: 1 },
      { u: [3.1, 4.75], across: 2 },
      { u: [5.35, 6.9], across: 2 },
      { u: [7.05, 7.95], door: true, across: 1 },
      { u: [8.1, 9.75], across: 2 },
    ],
    {
      foot: ground,
      top: 2.25,
      up: 2.95,
      tone: BROWN,
      frame: 0x8e8e8e,
      riser: 0.65,
      seed: 236,
    }
  );
}

/** Over the corner shop's roof: flat sheets with battens, and a sloping top. */
function south(wall: Elevation) {
  const top = (u: number) => 6.35 + ((u - 2.3) / (wall.length - 2.3)) * 1.8;
  const [l, r]: Span = [2.35, wall.length + 0.26];
  wall.b.use(SIDE);
  sheet(
    wall,
    [
      [l, 3.1],
      [r, 3.1],
      [r, top(r)],
      [l, top(l)],
    ],
    0.16
  );
  ribs(wall, [l, r], (u) => [3.1, top(u) - 0.02], 0x929292, {
    every: 0.95,
    wide: 0.05,
    v: 0.175,
  });
  wall.b.use(PALE);
  sheet(
    wall,
    [
      [l, top(l) - 0.1],
      [r, top(r) - 0.1],
      [r, top(r) + 0.03],
      [l, top(l) + 0.03],
    ],
    0.19
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upstairs(wall, glass);
  verandah(wall);
  shopfronts(wall, glass);
  south(new Elevation(b, [-8.4, 1.5], [3.05, 6.6]));
  plainWindows(
    new Elevation(b, [-1.5, -6.7], [-5.7, 2.8]),
    glass,
    [
      { u: [0.9, 1.35], y: [5.7, 6.3] },
      { u: [3.35, 3.95], y: [5.2, 6.3] },
      { u: [4.2, 5.35], y: [5.1, 6.3] },
    ],
    { paint: 0x8a8a8a, sill: PALE }
  );

  return { solid: b.build(), glass: glass.build() };
}

export const cuba236: Civic = {
  id: "cuba-236",
  name: "236 Cuba Street",
  osm: 257865053,
  site: [1748531.5, 5426863, 16.3],
  gone: [{ outline: footway(LINE, 3.6), high: 4.6 }],
  create,
};

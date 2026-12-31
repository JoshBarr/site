import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Opening, Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { awning, timber } from "./newtownFronts";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { crown, signboard } from "./riddifordMiddle";
import { lean, overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 165 to 169 Riddiford Street, two old timber shops with a lane between them,
// both with a stepped parapet over a cornice. The north one, dark red, has the
// bar Moon in it; the south one's yellow, with leaded lights over its windows.
//
// The council's block is behind them. The fronts are off the photos from when
// No. 173 was let and sold (2024 and 2025), which show both from the south,
// and their sizes off the council's aerial photos (2022).
//
// Guessed: how both shopfronts are split up behind their posts.

const RED = 0x565656;
const BROWN = 0x484848;
const TAN = 0x747474;
const PALE = 0x949494;
const WHITE = 0xbcbcbc;
const YELLOW = 0x9c9c9c;
const GREEN = 0xa2a2a2;
const FASCIA = 0xa4a4a4;
const DARK = 0x464646;

const NORTH: Place[] = [
  [-22.03, -7.6],
  [-20, 2.1],
];

const SOUTH: Place[] = [
  [-19.79, 3.46],
  [-17.91, 12.41],
];

const window = (u: Span, y: Span): Opening => ({ u, y });

/** A parapet with a step up in the middle. */
const stepped = (length: number, [l, r]: Span, [low, high]: Span): Span[] => [
  [0, low],
  [l, low],
  [l, high],
  [r, high],
  [r, low],
  [length, low],
];

function moon(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const foot = (u: number) => -1.25 + u * 0.031;
  const y: Span = [4.95, 7.05];
  const cornice = 8.02;

  timber(wall, glass, [0, length], [3.4, cornice - 0.4], {
    windows: [
      [1.36, 2.38],
      [2.52, 3.54],
      [4.36, 5.5],
      [6.32, 7.34],
      [7.48, 8.5],
    ].map(([l, r]) => ({ hole: window([l, r], y) })),
    paint: RED,
    frame: WHITE,
    trim: WHITE,
    wide: 0.07,
    seed: 165,
  });

  // Boards at the corners and under the cornice, then the cornice's brackets.
  b.use(TAN);

  for (const u of [0.13, length - 0.13])
    wall.block(around(u, 0.13), [3.4, cornice - 0.4], 0.07, 0, "upright");
  wall.block([0, length], [cornice - 0.62, cornice - 0.42], 0.06);
  b.use(BROWN);
  wall.row([0, length], [cornice - 0.42, cornice - 0.16], 0.34, 0.62, 0.12, 0);
  wall.moulding(
    [-0.12, length + 0.12],
    [
      [-0.28, cornice - 0.42],
      [0.1, cornice - 0.42],
      [0.12, cornice - 0.2],
      [0.46, cornice - 0.14],
      [0.52, cornice],
      [-0.28, cornice + 0.06],
    ]
  );
  crown(
    wall,
    stepped(length, around(length / 2, 2.3), [8.72, 9.38]),
    cornice,
    [0, -0.6],
    { tone: PALE, cap: DARK }
  );
  b.use(DARK);

  for (const u of [0.14, length - 0.14])
    wall.block(around(u, 0.14), [cornice, 8.92], 0.06, -0.4);
  returns(wall, RED, [-1.8, 8.7]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 3.3], across: 3, show: "tables" },
      { u: [3.6, 4.9], door: true, across: 2 },
      { u: [5.2, 8.1], across: 3, show: "tables" },
      { u: [8.5, 9.45], door: true, across: 1 },
    ],
    {
      foot,
      top: 1.6,
      up: 3.5,
      tone: 0x4c4c4c,
      frame: 0x424242,
      riser: 0.55,
      glow: 0x60,
      seed: 167,
    }
  );

  const reach = 3;
  lean(wall, [-0.05, length + 0.1], {
    high: 3.95,
    low: 3.3,
    reach,
    paint: 0x9a9a9a,
    gutter: 0x686868,
    beam: 0x4c4c4c,
  });
  signboard(wall, [-0.05, length + 0.1], [2.78, 3.24], reach + 0.06, 0x444444);

  // No two posts are the same paint.
  for (const [i, u] of [0.1, 2.5, 4.95, 7.4, length].entries()) {
    b.use([0x8a8a8a, 0x5c5c5c, 0x707070][i % 3]);
    posts(wall, [u], reach - 0.1, foot, 2.8, 0.055);
  }

  lamps(wall, [0.5, length - 0.5], 2.95, 1.5, 2.2);
}

function south(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const foot = (u: number) => -0.92 + u * 0.035;
  const y: Span = [4.8, 7];
  const cornice = 7.95;
  const middle = 4.75;

  timber(wall, glass, [0, length], [3.4, cornice - 0.3], {
    windows: [
      [1.7, 2.74],
      [2.86, 3.9],
      [5.6, 6.64],
      [6.76, 7.8],
    ].map(([l, r]) => ({ hole: window([l, r], y), meet: 0.72 })),
    paint: YELLOW,
    frame: GREEN,
    trim: GREEN,
    wide: 0.08,
    seed: 169,
  });

  // Small leaded lights over the sashes.
  b.use(GREEN);

  for (const l of [1.7, 2.86, 5.6, 6.76])
    for (const [from, to] of [
      [0.25, 0.28],
      [0.5, 0.53],
      [0.75, 0.78],
    ])
      wall.row([l + from * 1.04, l + to * 1.04], [6.4, 7], -0.08, 1, 0.022);

  b.use(0x8c8c8c);
  wall.moulding(
    [-0.12, length + 0.12],
    [
      [-0.28, cornice - 0.34],
      [0.06, cornice - 0.34],
      [0.1, cornice - 0.2],
      [0.34, cornice - 0.12],
      [0.4, cornice],
      [-0.28, cornice + 0.05],
    ]
  );
  crown(
    wall,
    stepped(length, around(middle, 1.52), [8.33, 9.02]),
    cornice,
    [0, -0.6],
    { tone: 0xa8a8a8, cap: 0x969696 }
  );
  returns(wall, YELLOW, [-1.6, 8.3]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 1.4], door: true, across: 1 },
      { u: [1.7, 3.6], across: 2 },
      { u: [3.9, 5.9], across: 1, show: "nothing" },
      { u: [6.15, 7.05], door: true, across: 1 },
      { u: [7.3, 8.7], across: 1, show: "nothing" },
    ],
    {
      foot,
      top: 1.75,
      up: 3.5,
      tone: 0x8a8a8a,
      frame: 0x505050,
      riser: 0.5,
      glow: 0x74,
      seed: 169,
    }
  );

  const run: Span = [-0.1, length + 0.26];
  awning(wall, run, {
    edge: [3.28, 4.1],
    reach: 3.05,
    board: FASCIA,
    beam: DARK,
    props: [0.05, 2.2, 4.5, 6.8, length - 0.05],
    prop: DARK,
    foot,
  });
  b.use(0xb4b4b4);
  wall.block(run, [3.16, 3.27], 3.19, 3.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [north] = fronts(b, NORTH);
  const [yellow] = fronts(b, SOUTH);
  moon(north, glass);
  south(yellow, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const moonNewtown: Civic = {
  id: "moon-newtown",
  name: "Moon, 165 to 169 Riddiford Street",
  osm: 553203134,
  site: [1748995.3, 5424947.8, 22.5],
  // The council's verandahs.
  gone: [{ outline: overhead([NORTH[0], SOUTH[1]]), high: 4.6, dark: true }],
  create,
};

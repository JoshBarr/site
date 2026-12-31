import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { awning } from "./newtownFronts";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { overhead, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { plainWindows, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 162 Riddiford Street, a plain three-storey block: two rows of sashes on the
// street, and flats with box balconies down its long north side.
//
// The council's block is behind the front, balconies and all. Both sides are off
// the council's aerial photos (2022), and the board on its verandah off the
// shop window across the street, which shows it in the photos from when that
// was let (2024): the Opportunity for Animals shop is still here.
//
// No photo of the front from the street turned up. Guessed: how the shopfront
// is split up, and how far the wall's mouldings stand out.

const CREAM = 0x919191;
const EDGE = 0xa2a2a2;
const FRAME = 0x5c5c5c;
const WHITE = 0xc4c4c4;

const LINE: Place[] = [
  [15.48, 0.91],
  [13.61, -8],
];

const LENGTH = 9.1;
const TOP = 9.6;
const BAND = 8.78;

const foot = (u: number) => -0.72 - u * 0.022;

const ROWS: Span[] = [
  [6.72, 8.55],
  [4, 5.82],
];

const COLUMNS: Span[] = [
  [0.95, 2],
  [2.74, 3.79],
  [5.2, 6.25],
  [7.02, 8.07],
];

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = ROWS.flatMap((y) => COLUMNS.map((u): Opening => ({ u, y })));

  b.use(CREAM);
  wall.skin([0, LENGTH], [3.3, TOP], 0, holes, -0.2);

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: -0.12,
      paint: FRAME,
      frame: 0.1,
      meet: 0.5,
      seed: 162 + i,
    });
    b.use(EDGE);
    wall.block(
      [hole.u[0] - 0.08, hole.u[1] + 0.08],
      [hole.y[0] - 0.1, hole.y[0]],
      0.09
    );
  }

  b.use(EDGE);
  wall.moulding(
    [-0.06, LENGTH + 0.06],
    [
      [0, BAND - 0.1],
      [0.1, BAND - 0.06],
      [0.2, BAND + 0.04],
      [0.2, BAND + 0.12],
      [0, BAND + 0.18],
    ]
  );
  upstand(wall, [-0.05, LENGTH + 0.05], [TOP - 0.1, TOP + 0.06], 0.07, -0.5);

  // The downpipe between the pairs.
  b.use(0x7c7c7c);
  wall.block(around(4.5, 0.055), [3.3, BAND], 0.12, 0, "upright");
}

/** The long north side: tall pairs of lights, and flats with balconies. */
function side(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [13.6, -8], [-17.2, -1.5]);
  const off = 0.39;
  const at = ([l, r]: Span): Span => [l + off, r + off];

  const wide: Span[] = [
    [0, 2.5],
    [7.3, 9.75],
    [10.8, 13.4],
    [17.8, 20.3],
    [21.3, 23.9],
    [28.4, 30.7],
  ];

  const tall: Span[] = [
    [3.9, 4.85],
    [5.1, 6],
    [14.5, 15.5],
    [15.75, 16.7],
    [25.1, 26.05],
    [26.3, 27.25],
  ];

  plainWindows(
    wall,
    glass,
    wide.flatMap((u) => [
      { u: at(u), y: [7.55, 8.55] as const },
      { u: at(u), y: [3.65, 4.8] as const },
    ]),
    { paint: WHITE, meet: 0, across: 3, lit: 0.4 }
  );
  plainWindows(
    wall,
    glass,
    tall.flatMap((u) => [
      { u: at(u), y: [6.4, 8.55] as const },
      { u: at(u), y: [3.7, 5.95] as const },
    ]),
    { paint: WHITE, meet: 0.3, lit: 0.3 }
  );
}

/** The shop's board: the one thing on the front in a photo. */
function board(wall: Elevation) {
  const { b } = wall;
  const [l, r]: Span = [2.75, 6.35];
  const middle = (l + r) / 2;
  const v = 2.62;
  b.use(WHITE);
  wall.block([l, r], [2.72, 3.36], v, v - 0.08);
  b.use(0x484848);

  const frame: [Span, Span][] = [
    [around(middle, 1.42), [2.78, 2.8]],
    [around(middle, 1.42), [3.28, 3.3]],
    [
      [middle - 1.42, middle - 1.4],
      [2.78, 3.3],
    ],
    [
      [middle + 1.4, middle + 1.42],
      [2.78, 3.3],
    ],
  ];

  for (const [u, y] of frame)
    wall.face(
      [
        [u[0], y[0], v + 0.006],
        [u[1], y[0], v + 0.006],
        [u[1], y[1], v + 0.006],
        [u[0], y[1], v + 0.006],
      ],
      [0, 0, 1]
    );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upper(wall, glass);
  returns(wall, CREAM, [-1.4, TOP]);
  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 1.3], door: true, across: 1 },
      { u: [1.65, 4], across: 2 },
      { u: [4.2, 5.2], door: true, across: 1 },
      { u: [5.4, 8.6], across: 3 },
    ],
    {
      foot,
      top: 1.95,
      up: 3.35,
      tone: 0x6c6c6c,
      frame: 0x5a5a5a,
      riser: 0.45,
      glow: 0x84,
      seed: 162,
    }
  );
  awning(wall, [-0.3, LENGTH + 0.1], {
    edge: [2.98, 3.36],
    reach: 2.5,
    board: 0x545454,
    beam: 0x545454,
    deep: 0.1,
    props: [-0.2, 3, 6.1, LENGTH],
    prop: WHITE,
    foot,
  });
  board(wall);
  side(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford162: Civic = {
  id: "riddiford-162",
  name: "162 Riddiford Street",
  osm: 553204446,
  site: [1748947, 5424907.7, 23],
  // The council's verandah.
  gone: [{ outline: overhead(LINE, 1.2), high: 4.9, dark: true }],
  create,
};

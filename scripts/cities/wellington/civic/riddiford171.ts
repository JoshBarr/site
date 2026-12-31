import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { type Elevation, head, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { awning, timber } from "./newtownFronts";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 171 Riddiford Street, a plain timber shop: pale boards, three sashes with
// little caps on brackets, and a parapet with a low arch in its middle.
//
// The council's block is behind it. The front's off the photos from when the
// shop next door was let and sold (2024 and 2025), which show it from both
// ends, and its sizes off the council's aerial photos (2022).
//
// Its verandah goes on over the lane to No. 169's, as it does there. Guessed:
// how the shopfront is split up behind the posts.

const BOARDS = 0xa0a0a0;
const TRIM = 0xb8b8b8;
const FASCIA = 0xacacac;
const DARK = 0x464646;

const LINE: Place[] = [
  [-12.44, -0.49],
  [-10.87, 7.7],
];

const LENGTH = 8.34;
const MIDDLE = 4.17;

const TOP = 8.84;
const STRING = 7.92;
const HALF = 1.55;

/** From the lane to the south end, where it turns back to the wall. */
const VERANDAH: Span = [-2.05, LENGTH + 0.1];

const foot = (u: number) => -0.7 + u * 0.036;

const windows = [-2.15, 0, 2.15].map((off) => ({
  hole: { u: around(MIDDLE + off, 0.36), y: [5.4, 7.32] } as const,
}));

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  timber(wall, glass, [0, LENGTH], [3.2, TOP - 0.05], {
    windows,
    paint: BOARDS,
    frame: TRIM,
    trim: TRIM,
    wide: 0.12,
    seed: 171,
  });

  for (const { hole } of windows) {
    const [l, r] = hole.u;
    b.use(TRIM);

    for (const u of [l - 0.07, r + 0.07])
      wall.block(around(u, 0.05), [7.36, 7.52], 0.12, 0, "hung");
    wall.moulding(
      [l - 0.28, r + 0.28],
      [
        [0, 7.5],
        [0.1, 7.52],
        [0.14, 7.6],
        [0.24, 7.64],
        [0.24, 7.7],
        [0, 7.74],
      ]
    );
  }

  // The string course, the strips up to the arch, and the corner boards.
  wall.block([0, LENGTH], [STRING, STRING + 0.09], 0.07);

  for (const side of [-1, 1])
    wall.block(
      around(MIDDLE + side * (HALF + 0.07), 0.07),
      [STRING + 0.09, TOP],
      0.05,
      0,
      "upright"
    );

  for (const u of [0.08, LENGTH - 0.08])
    wall.block(around(u, 0.08), [3.2, TOP], 0.04, 0, "upright");
}

function parapet(wall: Elevation) {
  const { b } = wall;

  const arch = head({
    u: around(MIDDLE, HALF),
    y: [TOP, TOP + 0.6],
    rise: 0.6,
  });

  crown(wall, [[0, TOP], ...arch, [LENGTH, TOP]], TOP - 0.06, [0, -0.5], {
    tone: BOARDS,
    cap: TRIM,
    lip: 0.05,
  });

  // Boards go on across the arch.
  b.use(0x747474);

  for (const [y, half] of [
    [TOP + 0.14, 1.36],
    [TOP + 0.35, 0.98],
  ])
    wall.row(around(MIDDLE, half), [y, y + 0.03], 0.008, half * 2, half * 2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upper(wall, glass);
  parapet(wall);
  returns(wall, BOARDS, [-1.4, TOP]);
  shopRow(
    wall,
    glass,
    [
      { u: [0.35, 2.6], across: 2 },
      { u: [2.8, 3.7], door: true, across: 1 },
      { u: [3.95, 5.15], across: 1, show: "nothing" },
      { u: [5.4, 7.45], across: 2, show: "nothing" },
      { u: [7.6, 8.1], dark: true },
    ],
    {
      foot,
      top: 1.95,
      up: 3.2,
      tone: 0xa4a4a4,
      frame: 0x606060,
      riser: 0.42,
      glow: 0x78,
      seed: 171,
    }
  );
  awning(wall, VERANDAH, {
    edge: [3.28, 4.15],
    reach: 3.1,
    board: FASCIA,
    beam: DARK,
    props: [-0.35, 1.7, 3.9, 6, LENGTH - 0.05],
    prop: DARK,
    foot,
  });

  // The gutter along its foot.
  b.use(0xb4b4b4);
  wall.block(VERANDAH, [3.16, 3.27], 3.24, 3.1);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford171: Civic = {
  id: "riddiford-171",
  name: "171 Riddiford Street",
  osm: 553204227,
  site: [1748990.4, 5424932.7, 22.5],
  // The council's verandah, over the lane too.
  gone: [{ outline: overhead(LINE, 2.6), high: 4.6, dark: true }],
  create,
};

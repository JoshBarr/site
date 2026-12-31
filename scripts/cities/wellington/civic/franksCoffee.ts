import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, scroll } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { boarded, footpath, lean, overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Three timber shops at the top of Riddiford Street, 1 to 5: a pair in grey
// boards under one parapet, with a round gable in the middle of it and curly
// brackets at each end, and a narrower one in dark boards beside them.
//
// The council's block is behind, with its roofs. The fronts and the verandahs
// are off Alixun's photos on Panoramax (April 2025), and their sizes are from
// those and the council's aerial photos (2022).
//
// Guessed: the shopfronts, which are in the shade of the verandah in every
// photo, and the café's board. The painter's advertisement in the round gable
// is left off.

const BOARDS = 0x7e7e7e;
const DARK = 0x444444;
const RUST = 0x565656;
const CREAM = 0xaaaaaa;
const PALE = 0xb8b8b8;
const WHITE = 0xc4c4c4;
const RED = 0x4e4e4e;

const PAIR: Place[] = [
  [-10.6, -5.7],
  [-8.1, 6],
];

/** The third shop's front, on to the pier of the building next door. */
const THIRD: Place[] = [
  [-7.9, 6],
  [-6.9, 10.95],
];

const LEDGE = 4.75;
const CORNICE = 8.12;
const PARAPET = 8.92;

/** The dark strips between the two shops and at their ends. */
const STRIPS = [0.27, 5.72, 11.7];

const SASHES = [1.62, 4.4, 7.3, 10.08].map((u): Opening => ({
  u: around(u, 0.44),
  y: [5.2, 7.02],
}));

const GABLE: Opening = { u: [3.55, 8.15], y: [PARAPET, 10.05], rise: 1.13 };

function pair(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  boarded(wall, glass, all, [4.3, CORNICE], {
    holes: SASHES,
    paint: BOARDS,
    frame: WHITE,
    trim: PALE,
    wide: 0.17,
    seed: 41,
  });

  // The ledge under the windows, over the verandah's iron.
  b.use(PALE);
  wall.moulding(all, [
    [0, LEDGE - 0.14],
    [0.12, LEDGE - 0.08],
    [0.16, LEDGE + 0.06],
    [0, LEDGE + 0.12],
  ]);
  b.use(DARK);
  patch(wall, all, [4.3, LEDGE - 0.14], 0.03);

  for (const u of STRIPS)
    wall.block(around(u, 0.24), [4.3, CORNICE], 0.09, 0, "upright");

  // The frieze and its small brackets, the big ones and the cornice.
  b.use(PALE);
  wall.block(all, [7.42, 7.5], 0.07);
  b.use(shade(BOARDS, 1.12));
  patch(wall, all, [7.5, CORNICE - 0.2], 0.03);
  b.use(DARK);

  for (const [l, r] of [
    [STRIPS[0], STRIPS[1]],
    [STRIPS[1], STRIPS[2]],
  ])
    for (const k of [1, 2, 3])
      scroll(
        wall,
        l + ((r - l) * k) / 4,
        [CORNICE - 0.42, CORNICE - 0.1],
        0.1,
        0.32,
        0.02
      );

  wall.moulding(all, [
    [0.02, CORNICE - 0.14],
    [0.34, CORNICE - 0.1],
    [0.46, CORNICE + 0.02],
    [0.48, CORNICE + 0.14],
    [0, CORNICE + 0.2],
  ]);

  for (const u of STRIPS)
    scroll(wall, u, [CORNICE - 0.75, CORNICE + 0.12], 0.17, 0.62, 0.02);

  // The parapet, boarded and dark along its top.
  const back = -0.42;

  for (const u of [
    [0, GABLE.u[0]],
    [GABLE.u[1], length],
  ] satisfies Span[]) {
    b.use(CREAM);
    wall.block(u, [CORNICE + 0.12, PARAPET], 0, back);
    b.use(shade(CREAM, 0.8));

    for (const y of [CORNICE + 0.38, CORNICE + 0.58])
      patch(wall, u, [y, y + 0.025], 0.008);
    b.use(DARK);
    wall.block(u, [PARAPET, PARAPET + 0.1], 0.08, back - 0.04);
  }

  for (const u of [0.3, length - 0.3]) {
    b.use(shade(RUST, 0.86));
    wall.block(around(u, 0.3), [CORNICE + 0.12, 9.2], 0.1, back - 0.06);
    b.use(RUST);
    wall.block(around(u, 0.38), [9.2, 9.32], 0.2, back - 0.12);
  }

  // The round gable, and the dark hood round it.
  const line = head(GABLE);
  b.use(shade(CREAM, 1.06));
  sheet(
    wall,
    [[GABLE.u[0], CORNICE + 0.12], ...line, [GABLE.u[1], CORNICE + 0.12]],
    0.02
  );
  b.use(shade(BOARDS, 0.8));
  wall.face(
    [
      [GABLE.u[0], CORNICE + 0.12, back] as const,
      ...line.map(([u, y]) => [u, y, back] as const),
      [GABLE.u[1], CORNICE + 0.12, back] as const,
    ],
    [0, 0, -1]
  );
  b.use(DARK);
  wall.band(line, 0.15, 0.22, back - 0.06);
  b.use(RUST);
  wall.block(around(5.85, 0.5), [10.14, 10.3], 0.26, back - 0.1);

  returns(wall, shade(BOARDS, 0.9), [-1, PARAPET]);
}

const WIDE: Opening = { u: [0.78, 2.98], y: [4.62, 6.4] };

function third(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  boarded(wall, glass, all, [4.3, 7.3], {
    paint: RED,
    frame: WHITE,
    trim: WHITE,
  });

  // Its window in three, the middle one the widest, proud of the boards.
  b.use(WHITE);
  wall.block(
    [WIDE.u[0] - 0.13, WIDE.u[1] + 0.13],
    [WIDE.y[0] - 0.1, WIDE.y[1] + 0.12],
    0.05
  );
  wall.block(
    [WIDE.u[0] - 0.2, WIDE.u[1] + 0.2],
    [WIDE.y[0] - 0.14, WIDE.y[0] - 0.04],
    0.16
  );
  wall.block(
    [WIDE.u[0] - 0.17, WIDE.u[1] + 0.17],
    [WIDE.y[1] + 0.1, WIDE.y[1] + 0.18],
    0.13
  );

  for (const u of [
    [0.78, 1.24],
    [1.36, 2.4],
    [2.52, 2.98],
  ] satisfies Span[]) {
    sashes(
      wall,
      glass,
      { u, y: [WIDE.y[0], WIDE.y[1] - 0.42] },
      { v: 0.11, paint: WHITE, meet: 0.42, frame: 0.05, seed: 63 }
    );
    sashes(
      wall,
      glass,
      { u, y: [WIDE.y[1] - 0.38, WIDE.y[1]] },
      { v: 0.11, paint: WHITE, meet: 0, frame: 0.05, seed: 63 }
    );
  }

  // The pipe from the roof's gutter, with its box.
  b.use(PALE);
  wall.block(around(3.62, 0.17), [6.3, 6.52], 0.24);
  wall.block(around(3.62, 0.07), [4.2, 6.3], 0.15, 0.02);

  b.use(DARK);
  wall.moulding(all, [
    [0, 6.78],
    [0.06, 6.82],
    [0.4, 7.04],
    [0.46, 7.18],
    [0, 7.24],
  ]);

  for (const u of [0.4, 1.35, 2.3, 3.25, 4.2])
    scroll(wall, u, [6.62, 7.06], 0.07, 0.3, 0.02);
  b.use(shade(PALE, 0.86));
  wall.block(all, [7.24, 7.36], 0.5);
  b.use(WHITE);
  wall.block(all, [7.36, 8.08], 0.02, -0.36);
  b.use(PALE);
  wall.block(all, [8.08, 8.16], 0.08, -0.42);
  returns(wall, shade(RED, 0.9), [-1, 7.3]);
}

/** The barber's striped pole, on the strip between the two shops. */
function pole(wall: Elevation, u: number) {
  const { b } = wall;
  b.use(WHITE);
  wall.block(around(u, 0.1), [2.42, 2.5], 0.3, 0.02);
  wall.block(around(u, 0.1), [1.44, 1.52], 0.3, 0.02);

  for (const [i, tone] of [0xc4c4c4, 0x4c4c4c, 0xc4c4c4, 0x707070].entries())
    for (const k of [0, 1]) {
      const y = 1.52 + (i + k * 4) * 0.1125;
      b.use(tone, k ? 0x181818 : 0x101010);

      // Each stripe a little higher on its right.
      wall.face(
        [
          [u - 0.075, y, 0.27],
          [u + 0.075, y, 0.27],
          [u + 0.075, y + 0.1125, 0.27],
          [u - 0.075, y + 0.1125, 0.27],
        ],
        [0, 0, 1]
      );
    }

  for (const side of [-1, 1])
    wall.face(
      [
        [u + side * 0.075, 1.52, 0.13],
        [u + side * 0.075, 1.52, 0.27],
        [u + side * 0.075, 2.42, 0.27],
        [u + side * 0.075, 2.42, 0.13],
      ],
      [side, 0, 0]
    );
}

function street(near: Elevation, last: Elevation, glass: PaneBuilder) {
  const { b } = near;

  shopRow(
    near,
    glass,
    [
      { u: [0.5, 2.05], across: 1, over: 2 },
      { u: [2.25, 3.25], door: true, across: 1, over: 1 },
      { u: [3.45, 5.3], across: 2, over: 2 },
      { u: [6.15, 8.3], across: 2, over: 2 },
      { u: [8.5, 9.5], door: true, across: 1, over: 1 },
      { u: [9.7, 11.3], across: 1, over: 2 },
    ],
    {
      foot: footpath,
      top: 2.95,
      up: 4.3,
      line: 2.4,
      tone: 0x484848,
      frame: 0x6a6a6a,
      riser: 0.55,
      seed: 211,
    }
  );
  pole(near, 5.72);
  shopRow(
    last,
    glass,
    [
      { u: [0.4, 1.35], door: true, across: 1, over: 1 },
      { u: [1.55, 4.4], across: 2, over: 3, show: "tables" },
    ],
    {
      foot: footpath,
      top: 2.65,
      up: 4.3,
      line: 2.2,
      tone: RED,
      frame: 0xa0a0a0,
      riser: 0.5,
      seed: 223,
    }
  );
  b.use(0x3e3e3e, 0x080808);
  last.block([0.35, 4.45], [2.78, 3.2], 0.06);

  lean(near, [0.02, 5.7], {
    high: 4.42,
    low: 3.42,
    reach: 2.75,
    paint: 0x585858,
    gutter: PALE,
    beam: 0x9a9a9a,
  });
  lean(near, [5.72, near.length], {
    high: 4.42,
    low: 3.3,
    reach: 2.75,
    paint: 0x8a8a8a,
    gutter: PALE,
    beam: 0x9a9a9a,
  });
  lean(last, [0, last.length - 0.1], {
    high: 4.42,
    low: 3.3,
    reach: 2.72,
    paint: 0x8a8a8a,
    gutter: PALE,
    beam: 0x9a9a9a,
  });
  b.use(0xb0b0b0);
  posts(near, [0.2, 2.9, 5.6, 8.6, 11.5], 2.66, footpath, 3.2, 0.055);
  posts(last, [2.5, 4.7], 2.63, footpath, 3.1, 0.055);
  lamps(near, [0.5, 11.5], 3.05, 1.3, 2.9);
  lamps(last, [0.4, 4.6], 3.05, 1.3, 2.2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [near] = fronts(b, PAIR);
  const [last] = fronts(b, THIRD);

  pair(near, glass);
  third(last, glass);
  street(near, last, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const franksCoffee: Civic = {
  id: "franks-coffee",
  name: "Shops, 1 to 5 Riddiford Street",
  osm: 522783927,
  site: [1748854.6, 5425596.3, 17.4],
  gone: [
    { outline: overhead(PAIR), high: 4.7 },
    { outline: overhead(THIRD), high: 4.7 },
  ],
  create,
};

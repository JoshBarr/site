import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { ledge, pipe, ribs } from "./abelSmithParts";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { bars, footway, fronts } from "./ghuzneeParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { plainWindows, returns } from "./upperCubaParts";
import type { Civic } from "./types";

// Cuban Court, 267 Cuba Street: three floors of flats in the streamlined style
// of about 1940. Pale cement with darker bands that run on into fluted
// balconies, a fluted pylon up the middle over the way in, and a parapet
// ribbed in threes.
//
// The council's block is behind it, without the balconies it has as boxes in
// the air. The front is off a letting agent's photo (2018), and the widths and
// the back off the council's aerial photos (2022).
//
// Guessed: the door, which is in the dark, and how deep the balconies are.

const CEMENT = 0x8a8a8a;
const TRIM = 0x606060;
const RIB = 0x707070;
const DARK = 0x4a4a4a;
const FRAME = 0xa6a6a6;

const LINE: Place[] = [
  [-0.1, -15.6],
  [-9.3, 5.1],
];

const TOP = 10.1;
const OUT = 0.95;

/** The foot and the top of each floor's windows. */
const FLOORS: Span[] = [
  [7.02, 8.68],
  [4.02, 5.68],
  [1.08, 2.62],
];

const ACROSS: Span[] = [
  [1.2, 3.25],
  [4.75, 6.65],
  [9.3, 11.1],
  [12.7, 14.55],
  [16.2, 18.05],
  [19.5, 21.5],
];

const GROUND: Span[] = [
  [2.1, 4.05],
  [5, 6.3],
  [9.6, 11.05],
  ...ACROSS.slice(3),
];

/** Dark bands under the two upper floors. */
const BANDS: Span[] = [
  [5.86, 6.92],
  [2.86, 3.92],
];

const BALCONIES: Span[] = [
  [5.65, 9.7],
  [13.65, 16.4],
];

const PYLON: Span = [7.2, 8.6];

const ground = (u: number) => -0.75 + u * 0.037;

/** Three lights side by side, a pair of sashes in each. */
function windows(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const holes = FLOORS.flatMap((y, floor) =>
    (floor === 2 ? GROUND : ACROSS).map((u): Opening => ({ u, y }))
  );

  b.use(CEMENT);
  wall.skin([0, length], [-1.6, 9.3], 0, holes, -0.24);

  for (const hole of holes) {
    const [l, r] = hole.u;
    const parts = r - l > 1.6 ? 3 : 2;
    sashes(wall, glass, hole, {
      v: -0.1,
      paint: FRAME,
      meet: 0.5,
      grid: [1, 4],
      lit: 0.5,
      frame: 0.07,
    });

    for (let i = 1; i < parts; i++)
      wall.block(
        around(l + ((r - l) * i) / parts, 0.06),
        hole.y,
        -0.04,
        -0.1,
        "upright"
      );
    ledge(wall, [l - 0.06, r + 0.06], hole.y[0] - 0.07, 0.08, 0.07);
  }
}

/** The bands, the ledges under them and the ribbed parapet. */
function bands(wall: Elevation) {
  const { b, length } = wall;

  for (const [low, high] of BANDS) {
    b.use(TRIM);
    wall.block([0.95, length - 0.95], [low, high], 0.12);
    wall.moulding(low < 4 ? [0, length] : [0.8, length - 0.8], [
      [0, low - 0.16],
      [0.2, low - 0.12],
      [0.24, low],
      [0.24, low + 0.05],
      [0.12, low + 0.09],
    ]);
  }

  b.use(TRIM);
  wall.block([0, length], [9.3, TOP + 0.04], 0.07, -0.55);
  ledge(wall, [0, length], 9.24, 0.07, 0.13);

  // In threes, each three with a gap after it.
  const n = Math.round(length / 0.19);

  for (let i = 1; i < n; i++) {
    if (i % 4 === 0) continue;
    b.use(RIB);
    bar(wall, around((length * i) / n, 0.045), [9.36, TOP + 0.02], 0.1, 0.07);
  }
}

/** A balcony: fluted in front, open on top, with a pale rail round it. */
function balcony(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;
  const thick = 0.1;
  b.use(TRIM);
  wall.block([l, r], [low - 0.16, high], OUT, 0.1, "upright");
  wall.face(
    [
      [l, low - 0.16, 0],
      [r, low - 0.16, 0],
      [r, low - 0.16, OUT],
      [l, low - 0.16, OUT],
    ],
    [0, -1, 0]
  );
  wall.moulding(
    [l - 0.03, r + 0.03],
    [
      [OUT, low - 0.16],
      [OUT + 0.07, low - 0.12],
      [OUT + 0.07, low],
      [OUT, low + 0.04],
    ]
  );

  // Its floor, and the inside of its walls.
  b.use(DARK);
  wall.face(
    [
      [l, low + 0.05, 0.1],
      [r, low + 0.05, 0.1],
      [r, low + 0.05, OUT],
      [l, low + 0.05, OUT],
    ],
    [0, 1, 0]
  );
  b.use(TRIM);
  wall.face(
    [
      [l, low, OUT - thick],
      [r, low, OUT - thick],
      [r, high, OUT - thick],
      [l, high, OUT - thick],
    ],
    [0, 0, -1]
  );
  wall.face(
    [
      [l, high, OUT - thick],
      [r, high, OUT - thick],
      [r, high, OUT],
      [l, high, OUT],
    ],
    [0, 1, 0]
  );

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ]) {
    const inner = u + side * thick;
    wall.face(
      [
        [inner, low, 0.1],
        [inner, low, OUT],
        [inner, high, OUT],
        [inner, high, 0.1],
      ],
      [side, 0, 0]
    );
    wall.face(
      [
        [u, high, 0.1],
        [inner, high, 0.1],
        [inner, high, OUT],
        [u, high, OUT],
      ],
      [0, 1, 0]
    );
  }

  const n = Math.round((r - l) / 0.38);
  b.use(RIB);

  for (let i = 1; i < n; i++)
    wall.block(
      around(l + ((r - l) * i) / n, 0.025),
      [low + 0.05, high],
      OUT + 0.035,
      OUT,
      "upright"
    );

  // The rail, on short legs.
  const y = high + 0.2;
  b.use(FRAME);
  wall.block([l + 0.03, r - 0.03], around(y, 0.028), OUT - 0.02, OUT - 0.08);

  for (const u of [l + 0.05, r - 0.05])
    wall.block(around(u, 0.028), around(y, 0.028), OUT - 0.05, 0);

  for (const u of [l + 0.05, (l + r) / 2, r - 0.05])
    wall.block(around(u, 0.02), [high, y], OUT - 0.03, OUT - 0.07, "upright");
}

function ladder(wall: Elevation, u: number, [low, high]: Span) {
  const v = 0.3;
  wall.b.use(TRIM);

  for (const side of [-0.17, 0.17])
    wall.block([u + side - 0.02, u + side + 0.02], [low, high], v, v - 0.03);

  for (let y = low + 0.2; y < high; y += 0.29)
    bar(wall, around(u, 0.17), around(y, 0.016), v - 0.005);
}

/** The pylon in the middle, in three steps, and the way in at its foot. */
function pylon(wall: Elevation) {
  const { b } = wall;
  const [l, r] = PYLON;
  const middle = (l + r) / 2;

  for (const [i, half] of [(r - l) / 2, 0.47, 0.22].entries()) {
    b.use(i % 2 ? RIB : TRIM);
    wall.block(
      around(middle, half),
      [2.8, TOP + 0.34 - i * 0.04],
      0.2 + i * 0.1,
      -0.3
    );
  }

  const low = ground(middle);
  const [foot, head] = [low - 0.5, 2.7];
  b.use(TRIM);

  for (const [span, inner] of [
    [[6.4, 7.42], 7.42],
    [[8.38, 9.4], 8.38],
  ] satisfies [Span, number][]) {
    wall.block(span, [foot, head], 0.14);
    ribs(
      wall,
      [inner < middle ? 6.9 : 8.4, inner < middle ? 7.4 : 8.9],
      () => [foot, 1.95],
      DARK,
      {
        every: 0.125,
        wide: 0.04,
        v: 0.152,
      }
    );
    b.use(TRIM);
  }

  // The recess, the door's glass in it, and a lamp over that.
  b.use(DARK, 0x101010);
  patch(wall, [7.42, 8.38], [foot, head], 0.02);
  b.use(0x5c5c5c, 0x484848);
  patch(wall, [7.6, 8.2], [low + 0.9, low + 2.1], 0.03);
  b.use(0x808080, 0xffffff);
  wall.block([7.82, 7.98], [2.5, 2.62], 0.12, 0.02, "hung");

  b.use(0xb0b0b0, 0x202020);

  for (const [text, u] of [
    ["CUBAN", 6.86],
    ["COURT", 8.94],
  ] as const)
    wall.letters(text, [u, 2.12, 0.142], 0.19, {
      flat: true,
      depth: 0.02,
      weight: 0.16,
    });
}

/** Iron along the footpath, with a pale rail, and a gap for the way in. */
function fence(wall: Elevation) {
  const { b, length } = wall;

  for (const [l, r] of [
    [0.05, 7.1],
    [8.65, length - 0.05],
  ] satisfies Span[]) {
    const parts = Math.round((r - l) / 3.5);

    for (let i = 0; i < parts; i++) {
      const span: Span = [
        l + ((r - l) * i) / parts,
        l + ((r - l) * (i + 1)) / parts,
      ];

      const low = Math.max(ground(span[0]), ground(span[1])) + 0.08;
      b.use(DARK);
      bars(wall, span, [low, low + 0.95], 0.85, {
        every: 0.16,
        wide: 0.022,
        rail: 0,
      });
      wall.block(around(span[0], 0.025), [low - 0.5, low + 1], 0.875, 0.825);
      b.use(FRAME);
      wall.block(span, [low + 0.93, low + 1], 0.88, 0.82);
    }

    b.use(DARK);

    // Back to the wall at each end.
    for (const u of [l, r])
      wall.block(around(u, 0.02), [ground(u) + 0.95, ground(u) + 1], 0.85, 0);
  }
}

function back(wall: Elevation, glass: PaneBuilder) {
  const small = [2.6, 4.55, 18.2];

  plainWindows(
    wall,
    glass,
    [6.95, 3.95, 1.15].flatMap((low) => [
      ...small.map((u): Opening => ({
        u: [u, u + 0.62],
        y: [low + 0.4, low + 1.35],
      })),
      ...[8.75, 13.5].map((u): Opening => ({
        u: [u, u + 1.25],
        y: [low, low + 1.35],
      })),
    ]),
    { paint: FRAME, sill: 0x808080, across: 2 }
  );

  // Up the stairs, half a floor out.
  plainWindows(
    wall,
    glass,
    [5.75, 2.75].map((low): Opening => ({
      u: [11.35, 12.05],
      y: [low, low + 1.3],
    })),
    { paint: FRAME, sill: 0x808080 }
  );
  wall.b.use(0x747474);

  for (const u of [1.3, 6.75, 7.2, 15.25, 15.8])
    pipe(wall, u, [-0.6, 9.6], 0.03);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  windows(wall, glass);
  bands(wall);
  pylon(wall);
  fence(wall);

  for (const span of BALCONIES) for (const y of BANDS) balcony(wall, span, y);

  for (const u of [6.8, 14.95]) ladder(wall, u, [3.95, 5.72]);

  returns(wall, CEMENT, [-1.6, TOP]);
  back(new Elevation(b, [0.44, 6.16], [8.25, -11.82]), glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cubanCourt: Civic = {
  id: "cuban-court",
  name: "Cuban Court",
  osm: 645069034,
  site: [1748531.9, 5426795.2, 16.8],
  gone: [{ outline: footway(LINE, 1.6), high: 7.2 }],
  create,
};

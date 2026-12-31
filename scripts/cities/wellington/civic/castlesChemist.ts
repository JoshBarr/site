import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, scroll } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { footway } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { merlons, signboard, strip } from "./riddifordMiddle";
import { boarded, lean, upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, posts, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Castle's the Chemist, 139 Riddiford Street (1898): a narrow timber shop
// with battlements along its parapet, for the family's name, and the year the
// business began on the taller block in the middle of them.
//
// The council's block is behind it, less the verandah. The front's off
// Charles Fearnley's photo of 1977 at Wellington City Libraries, and what has
// changed since is off Alixun's of April 2025 on Panoramax: its three red
// sashes, for the plain window it had then, its paint, and its signs. The
// sizes are from the council's aerial photos (2022).
//
// Guessed: the shop's own front, in the verandah's shade in every photo.

const BOARDS = 0x868686;
const TRIM = 0x505050;
const PALE = 0xa4a4a4;
const SASH = 0x5c5c5c;
const GUTTER = 0x7c7c7c;

/** The front, a little out from the council's and in line with next door. */
const [START, END]: Place[] = [
  [-12.3, -0.16],
  [-11.32, 5.18],
];

const LEDGE = 8.05;
const PARAPET = 8.86;
const BLOCK: Span = [1.72, 3.62];
const TALL = 9.72;
const EDGE = 2.3;

const ground = (u: number) => -0.12 + u * 0.02;

function top(wall: Elevation) {
  const { b, length } = wall;
  b.use(shade(BOARDS, 0.9));
  upstand(wall, [0, length], [LEDGE, PARAPET], -0.02, -0.4);
  b.use(PALE);
  upstand(wall, BLOCK, [PARAPET - 0.5, TALL], 0.04, -0.46);

  // The battlements, on a ledge with small blocks under it.
  for (const [u, y, v, count] of [
    [[0.3, BLOCK[0] - 0.04], PARAPET, 0.02, 3],
    [[BLOCK[1] + 0.04, length - 0.3], PARAPET, 0.02, 4],
    [BLOCK, TALL, 0.08, 5],
  ] satisfies [Span, number, number, number][]) {
    b.use(TRIM);
    wall.block(u, [y - 0.03, y + 0.05], v + 0.09, -0.44);
    wall.row(u, [y - 0.14, y - 0.03], v + 0.05, 0.17, 0.09, v - 0.04);
    b.use(PALE);
    merlons(wall, u, [y + 0.05, y + 0.25], [v + 0.02, -0.38], count);
  }

  b.use(0x3e3e3e);
  wall.letters("ESTD", [2.67, 9.3, 0.045], 0.15, { flat: true });
  wall.letters("1888", [2.67, 8.86, 0.045], 0.36, { flat: true });

  for (const u of [0.15, length - 0.15]) {
    b.use(TRIM);
    upstand(wall, around(u, 0.17), [LEDGE, PARAPET + 0.18], 0.1, -0.44);
    b.use(PALE);
    wall.block(around(u, 0.22), [PARAPET + 0.18, PARAPET + 0.27], 0.15, -0.48);
  }

  // The cornice, with its gutter, on brackets.
  b.use(TRIM);
  wall.moulding(
    [0, length],
    [
      [0, LEDGE - 0.4],
      [0.05, LEDGE - 0.4],
      [0.05, LEDGE - 0.24],
      [0.38, LEDGE - 0.12],
      [0.44, LEDGE],
      [0, LEDGE + 0.05],
    ]
  );
  b.use(GUTTER);
  wall.block([0, length], [LEDGE - 0.06, LEDGE + 0.05], 0.46, 0.38);
  b.use(shade(TRIM, 1.2));

  for (const u of [0.92, 1.66, 2.4, 3.14, 3.88, 4.62])
    wall.block(
      around(u, 0.05),
      [LEDGE - 0.36, LEDGE - 0.15],
      0.3,
      0.04,
      "hung"
    );

  for (const u of [0.15, length - 0.15])
    for (const side of [-0.085, 0.085])
      scroll(wall, u + side, [6.95, LEDGE - 0.12], 0.05, 0.4, 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);
  const { length } = wall;
  const back = -0.55;

  // Three sashes side by side under one ledge.
  const holes = [1.36, 2.32, 3.28].map((u): Opening => ({
    u: [u, u + 0.82],
    y: [5.75, 7.42],
  }));

  boarded(wall, glass, [0, length], [4.3, LEDGE], {
    holes: [{ u: [1.36, 4.1], y: [5.75, 7.42] }],
    paint: BOARDS,
    frame: SASH,
    trim: PALE,
    seed: 8,
    wide: 0.12,
  });
  b.use(PALE);

  for (const u of [2.25, 3.21])
    wall.block(around(u, 0.07), [5.75, 7.42], 0.02, -0.1, "upright");

  for (const [i, hole] of holes.entries())
    sashes(wall, glass, hole, {
      v: -0.09,
      paint: SASH,
      seed: 40 + i,
      lit: 0.5,
    });

  for (const u of [0.15, length - 0.15])
    strip(wall, u, 0.15, [4.7, 7], { tone: TRIM, panel: shade(TRIM, 1.35) });
  top(wall);

  // The two ends, back to the council's wall.
  b.use(BOARDS);

  for (const [u, side] of [
    [0, -1],
    [length, 1],
  ])
    wall.face(
      [
        [u, -0.6, back],
        [u, -0.6, 0],
        [u, LEDGE, 0],
        [u, LEDGE, back],
      ],
      [side, 0, 0]
    );

  shopRow(
    wall,
    glass,
    [
      { u: [0.35, 2.15], across: 2 },
      { u: [2.35, 3.25], door: true, across: 1, over: 1 },
      { u: [3.45, length - 0.35], across: 2 },
    ],
    {
      foot: ground,
      top: 2.85,
      up: 4.3,
      line: 2.3,
      tone: 0x6e6e6e,
      frame: 0x505050,
      riser: 0.6,
      glow: 0xa0,
      seed: 139,
    }
  );

  lean(wall, [0, length], {
    high: 4.72,
    low: 4.1,
    reach: EDGE - 0.1,
    paint: 0x585858,
    gutter: 0x9a9a9a,
    beam: 0x6a6a6a,
    deep: 0.1,
  });
  signboard(wall, [0.05, length - 0.05], [3.1, 4], EDGE + 0.04, 0x848484);
  b.use(0xd2d2d2, 0x141414);
  wall.letters("CASTLES", [1.02, 3.62, EDGE + 0.05], 0.2, { flat: true });
  wall.letters("ESTD 1888", [1.02, 3.32, EDGE + 0.05], 0.18, { flat: true });
  wall.letters("CHEMIST", [3.35, 3.32, EDGE + 0.05], 0.5, {
    flat: true,
    weight: 0.13,
  });
  b.use(0x747474);
  posts(wall, [0.15, 1.9, 3.7, length - 0.15], EDGE - 0.1, ground, 3.98);
  lamps(wall, [0.4, length - 0.4], 3.95, 1.1, 2.4);

  // A smaller sign under the edge, square to the street.
  b.use(0x464646);
  patch(wall, [3.5, 5.2], [2.72, 3.02], EDGE - 0.4);

  return { solid: b.build(), glass: glass.build() };
}

export const castlesChemist: Civic = {
  id: "castles-chemist",
  name: "Castle’s the Chemist",
  osm: 561923569,
  site: [1748963.4, 5425058.5, 20.3],
  // Its verandah.
  gone: [
    {
      outline: footway(
        [
          [-12, -0.5],
          [-10.7, 5.4],
        ],
        3.4
      ),
      high: 4.6,
    },
  ],
  create,
};

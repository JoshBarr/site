import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course, moved, shops } from "./cubaParts";
import { Elevation, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Oaks, on the corner of Manners Street and Cuba Mall since 1981, when it
// took the place of the Royal Oak Hotel: a low arcade of shops under a row of
// steep folded roofs, which come down to the footpath as white battens over
// black, with a silver canopy along their foot.
//
// The council's block keeps the roofs behind, and everything in front of them
// is built here, to its lines. That's off Alixun's street photos of April
// 2025, along Manners Street, and Bahnfrend's of January 2013 on Wikimedia
// Commons, which shows the corner better but in an older paint. The brick wall
// that stands up behind, which is the next building's, is off the council's
// aerial photos (2022).
//
// Guessed: the side on Cuba Mall, which no good photo shows, and how the shops
// are divided. The shops on the corner are chains', so their boards are blank,
// as are the hoardings. The wire sculpture on the corner is left out.

const BLACK = 0x3e3e3e;
const BATTEN = 0xb0b0b0;
const SILVER = 0xa8a8a8;
const SOFFIT = 0x7a7a7a;
const COLUMN = 0x8c8c8c;
const FRAME = 0x464646;
const BRICK = 0x6a6a6a;
const RENDER = 0x969696;
const GRID = 0xa8a8a8;

/** The canopy's edge: up Cuba Mall, round the corner, along Manners Street. */
const EDGE: Place[] = [
  [12.6, 16.7],
  [20, 2.3],
  [18.9, -4.5],
  [0.2, -23.2],
];

/** The shops' glass is this far in under the canopy. */
const DEEP = 2.6;

/** The slope's foot and its top, out from the canopy's edge and up. */
const FOOT: Span = [-0.95, 4.55];
const HEAD: Span = [-3.5, 7.08];

/** On the slope, `v` out. */
const slope = (v: number) =>
  FOOT[1] + ((v - FOOT[0]) / (HEAD[0] - FOOT[0])) * (HEAD[1] - FOOT[1]);

function canopy(b: ModelBuilder) {
  const across = { caps: false };
  b.use(SILVER);
  course(
    b,
    EDGE,
    [
      [-0.14, 3.02],
      [0, 3.06],
      [0.04, 3.4],
      [-0.14, 3.46],
    ],
    { back: -0.14 }
  );
  b.use(SOFFIT);
  course(
    b,
    EDGE,
    [
      [-DEEP - 0.3, 3.16],
      [-0.14, 3.08],
    ],
    across
  );
  b.use(0x606060);
  course(
    b,
    EDGE,
    [
      [-0.14, 3.44],
      [FOOT[0], 3.5],
    ],
    across
  );

  // The band the shops' names go on, and the slope over it.
  b.use(BLACK);
  course(b, EDGE, [[FOOT[0], 3.45], FOOT, HEAD, [-4.6, 7.3]], { back: -4.6 });
}

/** White battens up a side's slope, some starting higher than others. */
function battens(wall: Elevation, [from, to]: Span) {
  const { b } = wall;
  const every = 0.62;
  const n = Math.round((to - from) / every);
  b.use(BATTEN);

  for (let i = 0; i <= n; i++) {
    const u = from + ((to - from) * i) / n;
    const low = i % 8 < 4 ? FOOT[0] + 0.05 : -1.75;

    wall.moulding(around(u, 0.18), [
      [low, slope(low)],
      [low, slope(low) + 0.15],
      [HEAD[0], HEAD[1] + 0.13],
      [HEAD[0], HEAD[1]],
    ]);
  }
}

/** The corner's own roof, which is black from its ridge to the canopy. */
function corner(b: ModelBuilder) {
  const under: Vec = [8, 2, 0];
  const lift = 0.06;

  const raised = (points: Vec[]) =>
    points.map(([x, y, z]): Vec => [x + lift, y + lift, z]);

  b.use(BLACK);

  for (const face of [
    [
      [14.1, 9.5, -0.2],
      [16.9, 6.9, 1.6],
      [16.5, 6.9, -2.9],
    ],
    [
      [16.9, 6.9, 1.6],
      [16.5, 6.9, -2.9],
      [17, 6.4, -3],
      [17.4, 6.4, 1.9],
    ],
  ] satisfies Vec[][])
    b.polygon(under, raised(face));
}

function shopfronts(b: ModelBuilder, glass: PaneBuilder) {
  const [mall, splay, manners] = fronts(b, EDGE, -DEEP);

  const looks = {
    top: 2.65,
    tone: BLACK,
    frame: FRAME,
    riser: 0.25,
    back: -0.2,
  };

  shops(
    mall,
    glass,
    [
      { span: [0.9, 4.8], door: [2.2, 3.4], seed: 4 },
      { span: [5.6, 9.6], seed: 11 },
      { span: [10.4, 14.4], door: [11, 12.4], seed: 19 },
    ],
    { ...looks, foot: (u) => 0.35 - 0.03 * u }
  );
  shops(splay, glass, [{ span: [0.5, 4.8], door: [1.7, 3.4], seed: 27 }], {
    ...looks,
    foot: () => -0.2,
  });
  shops(
    manners,
    glass,
    [
      { span: [0.7, 4.7], seed: 31 },
      { span: [5.5, 9.5], door: [6.6, 8], seed: 38 },
      { span: [10.3, 14.3], seed: 46 },
      { span: [15.1, 19.1], door: [15.4, 16.4], seed: 52 },
      { span: [19.9, 24.4], seed: 60 },
    ],
    { ...looks, foot: (u) => -0.35 - 0.006 * u }
  );

  // Grey columns between the shops, and a plain board over some of them.
  for (const [wall, at] of [
    [mall, [0.45, 5.2, 10]],
    [splay, [0.05, splay.length - 0.05]],
    [manners, [5.1, 9.9, 14.7, 19.5, 24.8]],
  ] as const) {
    b.use(COLUMN);

    for (const u of at)
      wall.block(around(u, 0.26), [-0.8, 3.12], 0.2, 0, "upright");

    b.use(SOFFIT);
    bar(wall, [0, wall.length], [2.72, 3.12], 0.03, 0);
  }

  for (const [wall, u] of [
    [manners, 7.3],
    [manners, 17],
    [mall, 7.6],
  ] as const) {
    b.use(0x9c9c9c, 0x343434);
    wall.block(around(u, 1.15), [2.55, 2.95], 1.1, 1);
  }

  b.use(0x808080, 0xffffff);

  for (const [wall, at] of [
    [mall, [2.8, 7.6, 12.4]],
    [manners, [2.7, 7.5, 12.3, 17.1, 22]],
  ] as const)
    for (const u of at)
      wall.block(around(u, 0.35), [3.05, 3.12], 1.5, 1.36, "hung");
}

/** Dark slats over the corner of Manners Street, with a blank board on them. */
function screen(wall: Elevation) {
  const { b } = wall;
  b.use(FRAME);

  for (let y = 4.75; y < 6.9; y += 0.27)
    bar(wall, [1.5, 5.6], around(y, 0.05), -0.72, -0.8);

  for (const u of [1.5, 3.55, 5.6])
    wall.block(around(u, 0.05), [3.5, 6.95], -0.76, -0.9);

  b.use(0x6e6e6e);
  wall.block([2.3, 4.4], [4.85, 6.75], -0.62, -0.72);

  // A letter-box of a board set in the band, further along.
  b.use(0x9a9a9a);
  wall.block([13.4, 14.9], [3.7, 4.5], -0.7, -0.96);
}

/** The next building's side, over these roofs: brick in a pale frame. */
function behind(b: ModelBuilder) {
  const wall = new Elevation(b, [12.7, 16.7], [-7.8, 7.6]);
  const out = 0.13;
  b.use(RENDER);
  patch(wall, [0, 22.43], [6, 17.5], out);
  b.use(GRID);
  patch(wall, [6.2, 12.2], [7.4, 16.5], out + 0.012);
  b.use(BRICK);

  for (const u of [
    [6.45, 8.4],
    [8.9, 12],
  ] satisfies Span[])
    for (const y of [
      [7.6, 9.1],
      [9.4, 11.6],
      [12, 16.2],
    ] satisfies Span[])
      patch(wall, u, y, out + 0.024);

  // Two hoardings, blank.
  b.use(0xb8b8b8);
  wall.block([0.05, 6.1], [10.4, 17.4], out + 0.12, 0);
  wall.block([0.05, 4.6], [7.7, 9.8], out + 0.1, 0);
  b.use(0x5a5a5a);
  patch(wall, [0.25, 5.8], [10.7, 17.15], out + 0.13);
  b.use(0x7c7c7c);
  patch(wall, [0.2, 4.45], [7.85, 9.65], out + 0.11);
  b.use(0xb0b0b0);
  patch(wall, [17.5, 19.1], [11.7, 14.3], out + 0.02);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [mall, , manners] = fronts(b, EDGE, 0);

  canopy(b);
  battens(mall, [0.3, mall.length - 1.4]);
  battens(manners, [6.1, manners.length - 0.3]);

  // White sheets by the corner, and a tall blank board on the other side.
  manners.moulding(
    [1.3, 5.8],
    [
      [-1.75, slope(-1.75)],
      [-1.75, slope(-1.75) + 0.12],
      [HEAD[0], HEAD[1] + 0.12],
      [HEAD[0], HEAD[1]],
    ]
  );
  b.use(FRAME);
  mall.block([13.35, 15], [3.5, 7.6], -0.3, -0.42);
  b.use(0x9c9c9c);
  patch(mall, [13.43, 14.92], [3.58, 7.52], -0.29);
  corner(b);
  screen(manners);
  shopfronts(b, glass);
  behind(b);

  return { solid: b.build(), glass: glass.build() };
}

const strip = moved(EDGE, -4.3).reverse();

export const manners90: Civic = {
  id: "manners-90",
  name: "The Oaks",
  osm: 431335284,
  site: [1748754.6, 5427388.4, 4.8],
  // The council's rough idea of the slopes, the canopy and the shops.
  gone: [
    { outline: [...moved(EDGE, 0.6), ...strip], high: 7.7 },
    {
      outline: [
        [14.6, 1.2],
        [20.6, 1.2],
        [20.6, 5.4],
        [14.6, 5.4],
      ],
      high: 8.4,
    },
  ],
  create,
};

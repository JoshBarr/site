import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  beam,
  block,
  face,
  lettersOn,
  on,
  panesOn,
  share,
  type Wall,
  wallFrom,
} from "./faces";
import { bar, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Te Whaea, the National Dance and Drama Centre: old woolstores in dark
// corrugated iron, and at their corner a big tilted roof on forked posts over
// the way in, beside a long glazed foyer with posts and fins along it.
//
// The outline, the heights and the tilted roof itself are the council's 2022
// model's. What holds the roof up, the entrance, the sign and the poster column
// are off a photo of 2021 on Wikimedia Commons, with how it's lit from one there
// taken at night and the posts checked against RNZ's photos of when they were
// still white. The foyer's posts are off that and the council's photo of the
// side.
//
// The council's foyer comes a metre too far out, so the post by it stands that
// much further out than it should. How far the fins stand off the glass and how
// big the entrance's hood is are guesses.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const CENTRE = [1748553.9, 5425488.7, 41.4] as const;

/** The tilted roof's corner by the road, its two ways, and its sizes. */
const CORNER: Vec = [-32.42, 8.25, -74.98];
const IN: Vec = [0.9408, -0.0646, 0.3407];
const OVER: Vec = [-0.3392, -0.0458, 0.9405];
const LONG = 11.3;
const WIDE = 6.33;

/** A place `down` m under it, `along` it from the road and `over` its width. */
const under = (along: number, over: number, down: number): Vec => [
  CORNER[0] + IN[0] * along + OVER[0] * over,
  CORNER[1] + IN[1] * along + OVER[1] * over - down,
  CORNER[2] + IN[2] * along + OVER[2] * over,
];

/** The foyer's long side and its end, and the woolstore's wall past it. */
const FOYER = wallFrom([0.9, -64.6], [-25.05, -71.5]);
const FOYER_END = wallFrom([-25.05, -71.47], [-26.45, -67.19]);
const STORE = wallFrom([-0.9, -57.3], [-32.8, -65.8]);

// Greys.
const BLACK = 0x3e3e3e;
const RED = 0x6c6c6c;
const TIN = 0x828282;
const SILVER = 0xa6a6a6;
const SLATS = 0x969696;
const SIGN = 0x3a3a3a;
const LETTERS = 0xf0f0f0;
const PAPER = 0xb8b8b8;
const LAMP = 0x808080;

/** How far in the two lines of posts are, and how far along each post is. */
const NEAR = 1.1;
const FAR = WIDE - 0.6;
const POSTS = [1.6, 5.5, 9.4];

function canopy(b: ModelBuilder) {
  b.use(TIN);

  const corners = [
    under(0.05, 0.05, 0.03),
    under(LONG - 0.05, 0.05, 0.03),
    under(LONG - 0.05, WIDE - 0.05, 0.03),
    under(0.05, WIDE - 0.05, 0.03),
  ];

  b.polygon(under(LONG / 2, WIDE / 2, -3), corners);
  b.use(BLACK);

  for (const over of [NEAR, FAR])
    beam(b, under(0.1, over, 0.24), under(LONG - 0.1, over, 0.24), 0.2, 0.3);

  for (const along of share(0.12, LONG - 0.12, 7))
    beam(b, under(along, 0, 0.03), under(along, WIDE, 0.03), 0.1, 0.22);

  for (const over of [NEAR, FAR])
    for (const along of POSTS) {
      const [x, y, z] = under(along, over, 0.5);
      const inner = along === POSTS[2];
      // By the foyer one has to stand clear of it, and one's on its roof.
      const foot: Vec = [x, 0.4, inner && over === NEAR ? z - 0.75 : z];

      if (inner && over === FAR) foot[1] = 5.6;
      const top: Vec = [foot[0], y - 1.7, foot[2]];
      const waist: Vec = [foot[0], 3.6, foot[2]];
      const red = !inner;
      b.use(red ? RED : BLACK);

      if (foot[1] < waist[1]) b.cylinder(foot, waist, 0.16);
      b.use(BLACK);
      b.cylinder(foot[1] < waist[1] ? waist : foot, top, 0.15);

      for (const reach of [-0.75, 0.75])
        b.cylinder(
          [top[0], top[1] - 0.35, top[2]],
          under(along + reach, over, 0.45),
          0.06
        );
    }
}

/** Its black posts, the fins between them, and the slats under the glass. */
function foyer(b: ModelBuilder) {
  const { length } = FOYER;
  const [start, end] = [8.4, length - 0.35];
  const posts = share(start, end, 5);
  b.use(BLACK);

  for (const t of posts)
    block(b, FOYER, [t - 0.09, t + 0.09], [-3, 5.95], [0.62, 0.8]);
  block(b, FOYER, [start - 0.1, length + 0.1], [5.62, 5.8], [0.5, 0.62]);
  block(b, FOYER, [start - 0.1, length + 0.1], [1.02, 1.16], [0.03, 0.62]);

  for (const t of posts)
    block(b, FOYER, [t - 0.05, t + 0.05], [5.66, 5.78], [0.02, 0.62]);
  b.use(SILVER);

  for (let i = 1; i < posts.length; i++)
    for (const t of share(posts[i - 1], posts[i], 4).slice(1, 4))
      block(b, FOYER, [t - 0.03, t + 0.03], [1.16, 5.5], [0.36, 0.54]);
  // Dark behind, so that the gaps between the slats show.
  b.use(SIGN);
  face(b, FOYER, [start, length], [-3, 1.02], 0.4);
  b.use(SLATS);

  for (let i = 0; i < 12; i++)
    face(b, FOYER, [start, length], [0.76 - i * 0.3, 1 - i * 0.3], 0.46);
}

/** Upright glass with level bars, as at the entrance and the link past it. */
function screen(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Wall,
  edges: number[],
  [low, high]: readonly [number, number],
  bars: number[],
  bay: number
) {
  panesOn(b, glass, wall, edges, [low, high], { glow: 0xa0a0a0, bay });
  b.use(SILVER);

  for (const t of edges) face(b, wall, [t - 0.05, t + 0.05], [low, high], 0.1);

  for (const y of [low, ...bars, high])
    face(
      b,
      wall,
      [edges[0], edges[edges.length - 1]],
      [y - 0.04, y + 0.04],
      0.1
    );
}

function entrance(b: ModelBuilder, glass: PaneBuilder) {
  screen(b, glass, FOYER_END, [0.06, 1.2], [1.15, 5.5], [2.2, 3.9], 0);
  screen(b, glass, FOYER_END, [1.25, 2.4, 3.55], [1.1, 4.2], [3.3], 4);
  screen(b, glass, STORE, [25.95, 27.35], [1.6, 5.7], [2.4, 3.2, 4, 4.8], 9);

  // The black hood over the doors, thicker as it comes out, and its one leg.
  b.use(BLACK);
  block(b, FOYER_END, [1.2, 4.35], [4.25, 5], [0.12, 1.7]);
  block(b, FOYER_END, [3.6, 4.35], [0.6, 4.25], [0.02, 1.6]);
  b.use(LAMP, 0xffffff);
  const [p, q] = [on(FOYER_END, 1.6, 0.9), on(FOYER_END, 3.3, 0.9)];
  bar(b, p, q, 4.2, 0.12);
}

/** Both schools' names, on a black panel that lights up at night. */
function sign(b: ModelBuilder) {
  const [left, right] = [28.6, 31.7];
  b.use(SIGN);
  block(b, STORE, [left, right], [3.55, 5.75], [0.04, 0.2]);
  b.use(LETTERS, 0xd8d8d8);
  const off = 0.22;

  lettersOn(
    b,
    STORE,
    "TOI",
    { left: left + 0.72, y: 4.1, off },
    { size: 0.42, weight: 0.26, turn: 90 }
  );

  for (const [i, text] of [
    "Toi",
    "Whakaari",
    "New Zealand",
    "Drama",
    "School",
  ].entries())
    lettersOn(
      b,
      STORE,
      text,
      { left: left + 0.86, y: 4.96 - i * 0.18, off },
      { size: 0.11, weight: i < 2 ? 0.18 : 0.12 }
    );

  for (const [i, text] of ["NEW", "ZEALAND", "SCHOOL", "OF", "DANCE"].entries())
    lettersOn(
      b,
      STORE,
      text,
      { left: left + 1.88, y: 5.06 - i * 0.26, off },
      { size: 0.18, weight: 0.2 }
    );
}

/** The column for posters by the road, under two black wings. */
function posters(b: ModelBuilder) {
  const [x, z] = [-34.1, -68];
  b.use(PAPER);
  b.cylinder([x, 0.6, z], [x, 4.1, z], 0.46);
  b.use(BLACK);
  b.cylinder([x, 4.1, z], [x, 4.5, z], 0.12);

  for (const side of [-1, 1]) {
    // Each lifts away from the middle.
    const [dx, dz] = [0.6 * side, -0.8 * side];
    const tip = 1.3;

    b.loft(
      [0.05, tip].map((r): Vec[] =>
        [-0.7, 0.7].flatMap((w): Vec[] => {
          const [px, pz] = [x + dx * r + dz * w, z + dz * r - dx * w];
          const y = 4.45 + r * 0.42;

          return w < 0
            ? [
                [px, y, pz],
                [px, y + 0.06, pz],
              ]
            : [
                [px, y + 0.06, pz],
                [px, y, pz],
              ];
        })
      )
    );
  }
}

/** A square round a straight post the block holds the tilted roof up with. */
const postAt = ([x, z]: Place) => ({
  outline: [
    [x - 0.2, z - 0.2],
    [x + 0.2, z - 0.2],
    [x + 0.2, z + 0.2],
    [x - 0.2, z + 0.2],
  ] as const,
  high: 8.3,
});

/** Life has forked ones, further in. */
const STRAIGHT: Place[] = [
  [-34.25, -69.17],
  [-32.27, -74.66],
  [-24.1, -65.48],
];

export const teWhaea: Civic = {
  id: "te-whaea",
  name: "Te Whaea",
  osm: 28136253,
  site: CENTRE,
  gone: STRAIGHT.map(postAt),
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    canopy(solid);
    foyer(solid);
    entrance(solid, glass);
    sign(solid);
    posters(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};

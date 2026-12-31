import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// The Faculty of Architecture and Design Innovation at 139 Vivian Street: a
// concrete warehouse done over in red panels in the 1990s, with sunshades hung
// out over its top windows, V-shaped concrete braces along the park, a glass
// tower over the way in, and a deep canopy with grasses on it at the corner.
//
// The council's block has its walls and roofs. The rest is from photos on
// Architectus's and the university's sites, KartaView's of 2019, and the
// council's of 2022, which the sizes are from.
//
// Guessed: the ground floor on the lane and under the long canopy, most of
// which no photo shows, and the end of the name along the top.

const RED = 0x5a5a5a;
const DEEP = 0x4c4c4c;
const LIP = 0x686868;
const JOINT = 0x484848;
const FRAME = 0x3c3c3c;
const SHADE = 0x8c8c8c;
const CONCRETE = 0x868686;
const STONE = 0x666666;
const BLACK = 0x3a3a3a;
const BLUE = 0x747474;
const SOFFIT = 0x5e5e5e;
const WHITE = 0x969696;

const [C, S] = [0.9135, 0.4068];

/** The building's own plan: `u` along the park from its street corner. */
const place = (u: number, v: number): Place => [C * u - S * v, S * u + C * v];

const at = (u: number, y: number, v: number): Vec => {
  const [x, z] = place(u, v);

  return [x, y, z];
};

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  let n = Math.round(seed) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/** How high the windows, rails and beams of its two upper floors are. */
const PANEL: Span = [14.32, 17.44];
const HIGH: Span = [12.2, 14.3];
const SPANDREL: Span = [11, 12.2];
const LOW: Span = [9.1, 10.72];
const BEAM: Span = [7.7, 8.35];

const SOFFIT_UP = 7.2;
const COPING = 4.7;

interface Floors {
  span: Span;
  posts: readonly number[];
  /** How far out the red panels are, and the glass. */
  out: number;
  glazed: number;
  /** The top panels' own height, where the roof's lower. */
  top?: number;
  seed: number;
}

/** Two floors of windows between posts, under a deep panel and a sunshade. */
function floors(
  wall: Elevation,
  glass: PaneBuilder,
  { span, posts, out, glazed, top = PANEL[1], seed }: Floors
) {
  const { b } = wall;
  const [l, r] = span;

  b.use(RED);
  wall.block(span, [PANEL[0], top], out + 0.08, 0);
  b.use(JOINT);
  const joints = Math.round((r - l) / 2.72);

  for (let i = 1; i < joints; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / joints, 0.018),
      [PANEL[0], top],
      out + 0.088
    );
  patch(wall, span, around(top - 0.55, 0.014), out + 0.088);

  // The sunshade: a pale board, up a little at its outer edge, on thin rods.
  b.use(SHADE);
  wall.moulding(span, [
    [out + 0.08, 14.4],
    [out + 1.45, 14.68],
    [out + 1.45, 14.76],
    [out + 0.08, 14.5],
  ]);
  b.use(FRAME);

  for (let i = 0; i <= joints; i++)
    rod(
      wall,
      [l + 0.15 + ((r - l - 0.3) * i) / joints, 15.75, out + 0.08],
      [l + 0.15 + ((r - l - 0.3) * i) / joints, 14.74, out + 1.38],
      0.022,
      3
    );

  for (const [i, from] of posts.slice(0, -1).entries()) {
    const to = posts[i + 1];
    const bay: Span = [from + 0.18, to - 0.18];
    const wide = bay[1] - bay[0];

    if (wide < 0.8) continue;

    for (const [k, y] of [HIGH, LOW].entries()) {
      const across = Math.max(1, Math.round(wide / (k ? 1 : 2.4)));
      const step = wide / across;

      // Lit in twos and threes, as rooms are.
      for (let j = 0; j < across; j += 2) {
        const u: Span = [
          bay[0] + j * step,
          bay[0] + Math.min(j + 2, across) * step,
        ];

        wall.glaze(
          glass,
          { u, y },
          {
            v: glazed,
            across: 1,
            lit: 0.5,
            glow: 0x84,
            seed: seed + i * 13 + k * 7 + j * 3,
          }
        );
      }

      b.use(FRAME);
      const v = glazed + 0.04;
      const transom = k ? y[1] - 0.52 : y[1] - 0.66;
      patch(wall, bay, around(transom, 0.035), v);
      patch(wall, bay, [y[1] - 0.09, y[1]], v);
      patch(wall, bay, [y[0], y[0] + 0.07], v);

      for (let j = 0; j <= across; j++)
        patch(wall, around(bay[0] + j * step, 0.035), y, v);

      // Small lights over the big panes upstairs.
      if (!k)
        for (let j = 0; j < across; j++)
          patch(
            wall,
            around(bay[0] + (j + 0.5) * step, 0.025),
            [transom, y[1]],
            v
          );
    }
  }

  b.use(RED);
  wall.block(span, SPANDREL, out + 0.3, glazed - 0.1);
  wall.block(span, [LOW[1], 10.98], out + 0.12, glazed - 0.1);
  wall.block(span, [8.35, 8.98], out - 0.08, glazed - 0.1);
  wall.block(span, BEAM, out + 0.22, glazed - 0.1);
  b.use(LIP);
  wall.block(span, [10.84, 10.96], out + 0.28, out);
  wall.block(span, [8.98, 9.1], out + 0.24, glazed);
  bar(wall, span, [8.35, 8.41], out + 0.28, out);
  b.use(JOINT);

  for (let i = 1; i < joints; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / joints, 0.018),
      SPANDREL,
      out + 0.308
    );
  b.use(RED);

  for (const u of posts)
    wall.block(around(u, 0.18), [8.35, PANEL[0]], out + 0.1, glazed, "upright");
}

/** A pair of braces from two posts down to where they meet. */
function braces(
  wall: Elevation,
  tops: readonly number[],
  feet: readonly Span[]
) {
  const { b } = wall;
  b.use(CONCRETE);

  for (const [u, y] of feet)
    for (const side of [-1, 1]) {
      const top =
        side < 0 ? tops.findLast((t) => t < u) : tops.find((t) => t > u);

      if (top === undefined) continue;
      wall.shape(
        [
          [u, y],
          [u + side * 0.62, y],
          [top + side * -0.02, BEAM[0]],
          [top - side * 0.62, BEAM[0]],
        ],
        0.06,
        -0.36
      );
    }

  b.use(DEEP);

  for (const u of tops)
    wall.block(around(u, 0.42), [BEAM[0] - 0.08, 8.42], 0.42, 0);
}

/** Tall glass on the ground floor, in dark frames. */
function gallery(
  wall: Elevation,
  glass: PaneBuilder,
  [low, high]: Span,
  every: number,
  glow: number
) {
  const { b, length } = wall;
  const n = Math.round(length / every);

  for (let i = 0; i < n; i++)
    wall.glaze(
      glass,
      { u: [(i * length) / n, ((i + 1) * length) / n], y: [low, high] },
      { v: 0, across: 1, lit: 0.85, glow, seed: i * 5 + length }
    );
  b.use(FRAME);

  for (let i = 0; i <= n; i++)
    wall.block(
      around((i * length) / n, 0.04),
      [low, high],
      0.05,
      -0.02,
      "upright"
    );
  bar(wall, [0, length], [low - 0.08, low + 0.04], 0.05, -0.02);
}

/** Rough stones in a wall, of all sizes. */
function stones(
  wall: Elevation,
  span: Span,
  y: (u: number) => Span,
  v: number
) {
  const { b } = wall;
  const count = Math.round((span[1] - span[0]) * 4);

  for (let i = 0; i < count; i++) {
    const u = span[0] + 0.4 + roll(i * 3 + 1) * (span[1] - span[0] - 0.8);
    const [low, high] = y(u);
    const up = low + 0.2 + roll(i * 3 + 2) * (high - low - 0.4);
    const size = 0.1 + roll(i * 3 + 3) * 0.14;
    const tone = 0x54 + Math.round(roll(i * 7 + 5) * 0x2c);
    b.use(tone * 0x010101);
    sheet(
      wall,
      [
        [u - size, up - size * 0.4],
        [u + size * 0.5, up - size * 0.7],
        [u + size, up + size * 0.3],
        [u - size * 0.3, up + size * 0.7],
      ],
      v
    );
  }
}

/** Along the park: both ends of the building, and the glass tower between. */
function park(b: ModelBuilder, glass: PaneBuilder) {
  const east = new Elevation(b, place(41.95, -21.25), place(9.75, -21.05));
  const west = new Elevation(b, place(1.85, -21.42), place(-18.05, -21.35));
  const eastPosts = [0.2, 8, 16, 23.9, 32];
  const westPosts = [0.1, 7.9, 15.9, 19.7];

  floors(east, glass, {
    span: [0, east.length],
    posts: eastPosts,
    out: 0,
    glazed: -0.4,
    top: 17.14,
    seed: 3,
  });
  floors(west, glass, {
    span: [0, west.length],
    posts: westPosts,
    out: 0,
    glazed: -0.4,
    seed: 41,
  });

  braces(east, eastPosts, [
    [4.1, COPING],
    [12, COPING],
    [19.95, COPING],
    [27.95, COPING],
  ]);
  braces(west, westPosts.slice(0, 3), [
    [4, COPING],
    [11.9, COPING],
    [19.3, 3.1],
  ]);

  // The ceiling over the way in, and the glass at the back of it.
  for (const [u0, u1, v0, v1] of [
    [9.75, 41.9, -21.1, -19.9],
    [-22.7, 9.75, -21.3, -16.4],
  ]) {
    b.use(SOFFIT, 0x0c0c0c);
    b.polygon(at((u0 + u1) / 2, 20, (v0 + v1) / 2), [
      at(u0, SOFFIT_UP, v0),
      at(u1, SOFFIT_UP, v0),
      at(u1, SOFFIT_UP, v1),
      at(u0, SOFFIT_UP, v1),
    ]);
  }

  b.use(LIP);
  patch(east, [0, east.length], [SOFFIT_UP, BEAM[0]], -0.05);
  patch(west, [0, west.length], [SOFFIT_UP, BEAM[0]], -0.05);

  const back = new Elevation(b, place(41.85, -20), place(9.75, -20));
  gallery(back, glass, [COPING - 0.3, SOFFIT_UP], 2, 0x68);
  const inner = new Elevation(b, place(9.75, -19.2), place(-22.3, -16.9));
  gallery(inner, glass, [COPING - 0.1, SOFFIT_UP], 2, 0x98);
  b.use(BLACK);
  patch(inner, [0, inner.length], [0.4, COPING - 0.1], -0.02);

  // Lines of light in the ceiling, over the ramp.
  b.use(0x808080, 0xffffff);

  for (let i = 0; i < 7; i++) {
    const u = -21.6 + i * 2.6;
    b.polygon(at(u, 20, -19), [
      at(u, SOFFIT_UP - 0.02, -20.6),
      at(u + 0.07, SOFFIT_UP - 0.02, -20.6),
      at(u + 0.07, SOFFIT_UP - 0.02, -17.6),
      at(u, SOFFIT_UP - 0.02, -17.6),
    ]);
  }

  // The ramp up behind the wall, and its rail.
  b.use(0x626262);
  b.polygon(at(-10, -9, -19), [
    at(-22.6, 0.95, -21.2),
    at(-22.6, 0.95, -16.95),
    at(-4, COPING - 0.35, -17.8),
    at(-4, COPING - 0.35, -21.2),
  ]);
  b.polygon(at(3, -9, -19), [
    at(-4, COPING - 0.35, -21.2),
    at(-4, COPING - 0.35, -17.8),
    at(9.75, COPING - 0.35, -19.2),
    at(9.75, COPING - 0.35, -21.2),
  ]);
  b.use(FRAME);
  b.sides = 4;

  for (const up of [0.95, 0.5]) {
    b.cylinder(
      at(-21.5, 1.15 + up, -17.6),
      at(-4, COPING - 0.3 + up, -18.5),
      0.025
    );
    b.cylinder(at(-13, 2.95 + up, -21), at(9.7, COPING + up, -21), 0.025);
  }

  b.sides = 8;

  // The stone wall along the foot of it, under a concrete coping.
  const long = new Elevation(b, place(41.95, -21.4), place(-21.6, -21.4));
  const foot = -3.2;
  const slope = 52.4;
  const end = long.length;

  const line = (u: number) =>
    u < slope ? COPING : COPING - ((u - slope) / (end - slope)) * 2.5;

  for (const [l, r] of [
    [0, slope],
    [slope, end],
  ]) {
    b.use(CONCRETE);
    long.shape(
      [
        [l, line(l) - 0.6],
        [r, line(r) - 0.6],
        [r, line(r)],
        [l, line(l)],
      ],
      0.2,
      -0.35
    );
    b.use(STONE);
    sheet(
      long,
      [
        [l, foot],
        [r, foot],
        [r, line(r) - 0.6],
        [l, line(l) - 0.6],
      ],
      0.1
    );
  }

  b.use(CONCRETE);
  long.block([end, end + 0.4], [-0.5, line(end)], 0.25, -0.5);
  stones(
    long,
    [0, end],
    (u) => [Math.min(1, -2.4 + u * 0.075), line(u) - 0.65],
    0.11
  );

  signs(east, west);
}

/** What it says on its top panel, and on the board under the top windows. */
function signs(east: Elevation, west: Elevation) {
  const { b } = east;
  b.use(WHITE);
  east.letters("VICTORIA UNIVERSITY OF WELLINGTON", [9.9, 15.35, 0.09], 0.56, {
    weight: 0.15,
    depth: 0.03,
    flat: true,
  });

  b.use(0x7a7a7a);
  west.block([7.75, 17.75], [11.18, 11.78], 0.4, 0.3);
  b.use(0xa0a0a0);
  west.letters("Schools of Architecture and Design", [12.75, 11.3, 0.4], 0.44, {
    weight: 0.2,
    depth: 0.07,
  });
}

/** The glass tower over the way in: its two sides, ruled by dark bars. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  for (const [p, q, top] of [
    [place(7.25, -20.74), place(2.98, -17.3), 18.75],
    [place(9.34, -17.3), place(8.02, -20.74), 18.75],
  ] satisfies [Place, Place, number][]) {
    const wall = new Elevation(b, p, q);
    const { length } = wall;
    wall.glaze(
      glass,
      { u: [0, length], y: [8.1, top] },
      { v: 0.09, across: 3, lit: 1, glow: 0x70 }
    );
    b.use(0x565656);

    for (let y = 8.9; y < top; y += 0.96)
      bar(wall, [0, length], around(y, 0.05), 0.2, 0.09);
    b.use(FRAME);

    for (const share of [0, 0.34, 0.67, 1])
      patch(wall, around(length * share, 0.05), [8.1, top], 0.21);
  }

  const beam = new Elevation(b, place(9.75, -20.95), place(1.85, -20.95));
  b.use(RED);
  beam.block([0, beam.length], [BEAM[0], BEAM[1]], 0.1, -0.3);
}

/** The canopy at the street corner, with grasses along its edge. */
function canopy(b: ModelBuilder, glass: PaneBuilder) {
  const street = new Elevation(b, place(-22.8, -21.2), place(-22.8, 34.8));
  const side = new Elevation(b, place(-18.05, -21.25), place(-22.8, -21.25));
  const [low, high] = [6.95, 8.12];
  const corner = 12.95;
  b.use(RED);
  street.block([-0.1, corner], [low, high], 0.1, -0.5);
  side.block([0, side.length + 0.1], [low, high], 0.1, -0.5);
  b.use(BLACK);
  bar(street, [0, corner], [low - 0.25, low], -0.05, -0.4);
  bar(side, [0, side.length], [low - 0.25, low], -0.05, -0.4);

  // The gallery behind it, on a black foot.
  const shown = new Elevation(b, place(-22.35, -16.9), place(-22.35, -8.3));
  gallery(shown, glass, [3.05, low], 1.75, 0x90);
  b.use(BLACK);
  shown.block([0, shown.length], [-0.4, 3], 0.06, -0.3);

  for (let i = 0; i < 26; i++) {
    const along = i < 17 ? 0.4 + i * 0.74 : 0.5 + (i - 17) * 0.5;
    const wall = i < 17 ? street : side;
    const size = 0.35 + roll(i * 11 + 4) * 0.4;
    b.use((0x78 + Math.round(roll(i * 5) * 0x20)) * 0x010101);

    // Each a bunch of long thin leaves that lean every way.
    for (let k = 0; k < 8; k++) {
      const way = k / 3.5 - 1 + (roll(i * 17 + k) - 0.5) * 0.3;
      const root = along + way * 0.24;
      const tall = high + size * (1.1 - Math.abs(way) * 0.45);
      const out = k % 2 ? -0.62 : -0.2;

      for (const facing of [-1, 1])
        wall.face(
          [
            [root - 0.05, high, -0.35],
            [root + 0.05, high, -0.35],
            [root + way * 0.4, tall, out],
          ],
          [0, 0, facing]
        );
    }
  }

  // The long canopy beyond the stair, on concrete fins.
  const far = new Elevation(b, place(-21.88, -5.4), place(-21.88, 34.75));
  const { length } = far;
  b.use(RED);
  bar(far, [0, length], [6.85, 7.72], 0.1, 0);
  ends(far, [0, length], [6.85, 7.72], 0.1);
  b.use(0x464646);
  far.block([0, 9.05], [0, 6.85], 0.05);
  b.use(JOINT);

  for (let u = 1.8; u < 9; u += 1.8)
    patch(far, around(u, 0.02), [0, 6.85], 0.055);

  for (let u = 15.6; u < length; u += 6.5) {
    b.use(CONCRETE);
    far.shape(
      [
        [u - 0.2, 0.8],
        [u + 0.35, 0.8],
        [u + 0.75, 6.85],
        [u - 0.2, 6.85],
      ],
      0,
      -0.9
    );
  }
}

/** The long side on the street, and its blue stair. */
function streetSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, place(-18.02, -21.3), place(-18.02, 34.8));
  floors(wall, glass, {
    span: [0, 15.6],
    posts: [0.2, 7.7, 15.4],
    out: 0.25,
    glazed: 0.12,
    seed: 77,
  });
  floors(wall, glass, {
    span: [18.6, wall.length],
    posts: [18.7, 25, 34.3, 43.6, 52.8, wall.length - 0.2],
    out: 0.25,
    glazed: 0.12,
    seed: 119,
  });

  const stair = new Elevation(b, place(-19.45, -5.75), place(-19.45, -2.75));
  const flank = new Elevation(b, place(-17.9, -5.8), place(-19.45, -5.8));

  for (const face of [stair, flank]) {
    b.use(BLUE);
    patch(face, [0, face.length], [7.6, 17.5], 0.05);
    ends(face, [0, face.length], [7.6, 17.5], 0.05, -0.1);
    b.use(0x606060);

    for (let y = 9; y < 17; y += 1.4)
      patch(face, [0, face.length], around(y, 0.016), 0.056);
    patch(face, around(face.length / 2, 0.016), [7.6, 17.5], 0.056);
  }

  for (const y of [12.3, 8.5]) {
    b.use(FRAME);
    stair.surround({ u: [1.05, 1.95], y: [y, y + 0.9] }, 0.07, 0.12, 0.05);
    stair.glaze(
      glass,
      { u: [1.05, 1.95], y: [y, y + 0.9] },
      { v: 0.12, across: 1, lit: 1, glow: 0x90 }
    );
  }
}

/** The lane on the other side, whose ground floor is a storey lower. */
function lane(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, place(41.92, 22.75), place(41.92, -21.45));
  const { length } = wall;
  const posts = [0.35, 9.7, 19.1, 28.4, 37.7, length - 0.3];
  const [out, glazed] = [0.25, 0.12];
  const foot = -3;

  floors(wall, glass, {
    span: [0, length],
    posts,
    out,
    glazed,
    top: 17.14,
    seed: 201,
  });

  b.use(RED);

  for (const u of posts)
    wall.block(around(u, 0.24), [foot, BEAM[0]], out + 0.12, 0, "upright");
  bar(wall, [0, length], [2.5, 3.4], out + 0.05, 0);

  for (const [i, from] of posts.slice(0, -1).entries()) {
    const bay: Span = [from + 0.24, posts[i + 1] - 0.24];
    const wide = bay[1] - bay[0];
    const across = Math.max(2, Math.round(wide / 1.9));
    wall.glaze(
      glass,
      { u: bay, y: [3.4, BEAM[0]] },
      { v: glazed, across: Math.ceil(across / 2), lit: 0.6, seed: i * 9 + 5 }
    );
    b.use(FRAME);

    for (let k = 0; k <= across; k++)
      patch(
        wall,
        around(bay[0] + (wide * k) / across, 0.04),
        [3.4, BEAM[0]],
        glazed + 0.04
      );
    patch(wall, bay, around(6.6, 0.04), glazed + 0.04);

    // What's at street level: a door, roller doors, a red wall.
    b.use(BLACK, 0x141414);
    patch(wall, bay, [foot, 2.5], 0.05);
    b.use([0x666666, 0x4a4a4a, RED, 0x666666, CONCRETE][i]);

    const door: Span = [
      bay[0] + wide * [0.3, 0.05, 0, 0.18, 0][i],
      bay[1] - wide * [0.04, 0.42, 0, 0.12, 0][i],
    ];

    patch(wall, door, [foot, 1.9], 0.09);
    b.use(JOINT);

    if (i !== 2)
      for (let y = -2.2; y < 1.8; y += 0.5)
        patch(wall, door, around(y, 0.015), 0.096);
  }

  // The white wall that's set back past the end of it.
  const plain = new Elevation(b, place(22.82, 35.1), place(22.82, 22.85));
  b.use(WHITE);
  patch(plain, [0.05, plain.length - 0.05], [foot, 17], 0.04);
  b.use(0x5a5a5a);
  patch(plain, [3.6, 12], [2.9, 6.8], 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  park(b, glass);
  tower(b, glass);
  canopy(b, glass);
  streetSide(b, glass);
  lane(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const architectureSchool: Civic = {
  id: "architecture-school",
  name: "Faculty of Architecture and Design",
  osm: 752299350,
  site: [1748656.9, 5426919.4, 12.6],
  // The walls under its canopy and in front of its braces, which the council
  // has going up from the ground to the outer edge of the sunshade.
  gone: [
    {
      outline: [
        place(-23.1, -22.9),
        place(42.4, -22.9),
        place(42.4, -20.5),
        place(-18.3, -20.5),
        place(-18.3, -7.6),
        place(-23.1, -7.6),
      ],
      high: 14.6,
    },
  ],
  create,
};

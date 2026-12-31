import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// Century City Hotel, 70 Tory Street: a green glass front of balconies with a
// leaning glass blade between a white frame of balconies and a round tower of
// metal panels, and the long block of flats behind it.
//
// The council's block has its roofs and its walls, but for the white frame and
// the tower, which are made whole here. The front's off Tom Ackroyd's photo of
// 2020 and the council's of 2022, which the sizes and the sides are from.
//
// Guessed: the garage and shops, half hidden in both, and the lower floors of
// the sides that other buildings hide. The drinks sign in the shop is plain.

const WHITE = 0xa6a6a6;
const PANEL = 0x9c9c9c;
const JOINT = 0x747474;
const PALE = 0x8c8c8c;
const SOFFIT = 0x6c6c6c;
const RAIL = 0x7c7c7c;
const GREEN = [0x585858, 0x606060, 0x686868];
const EDGE = 0x4a4a4a;
const DARK = 0x3a3a3a;
const BLADE = 0x4c4c4c;
const STEEL = 0x707070;

const FOOT = -1.3;

/** The floors of the balconies: the canopy over the footpath's under the first. */
const FLOORS = [3.1, 5.8, 8.5, 11.2, 13.95, 16.65, 19.35, 22.1, 24.5];

/** The same each time, and different for each: 0 to 1. */
function roll(seed: number) {
  let n = Math.imul(Math.round(seed) ^ 0x5bd1e995, 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Paints dark glass with a floor's worth of light behind it, about one in
 * three, and curtains drawn behind some of the rest.
 */
function room(wall: Elevation, seed: number) {
  const tone = 0x50 + 0x10 * Math.floor(roll(seed + 7) * 4);

  wall.b.use(
    roll(seed + 3) < 0.4 ? 0x5e5e5e : DARK,
    roll(seed) < 0.33 ? tone * 0x010101 : 0x080808
  );
}

/** A floor: its top, its front edge and what's seen from below. */
function floor(
  wall: Elevation,
  [l, r]: Span,
  y: number,
  [back, v]: Span,
  thick: number
) {
  wall.moulding(
    [l, r],
    [
      [back, y - thick],
      [v, y - thick],
      [v, y],
      [back, y],
    ],
    false
  );
}

/**
 * The white frame at the left, which steps back at its last bay: posts, beams
 * and balconies two metres deep.
 */
function frame(
  wall: Elevation,
  posts: readonly number[],
  back: Span,
  seed: number
) {
  const { b, length } = wall;
  const tops = [...FLOORS.slice(0, 6), 19.25];

  const sheetBack = (from: number, to: number, y: Span) =>
    wall.face(
      [
        [from, y[0], back[0]],
        [to, y[0], back[1]],
        [to, y[1], back[1]],
        [from, y[1], back[0]],
      ],
      [0, 0, 1]
    );

  for (const [i, y] of tops.entries()) {
    b.use(WHITE);
    wall.face(
      [
        [0, y - 0.32, 0],
        [length, y - 0.32, 0],
        [length, y, 0],
        [0, y, 0],
      ],
      [0, 0, 1]
    );
    b.use(SOFFIT);

    for (const [at, side] of [
      [y - 0.32, -1],
      [y, 1],
    ])
      wall.face(
        [
          [0, at, 0],
          [length, at, 0],
          [length, at, back[1]],
          [0, at, back[0]],
        ],
        [0, side, 0]
      );

    if (i === tops.length - 1) continue;
    b.use(RAIL);
    patch(wall, [0, length], [y, y + 1.05], -0.08);
    b.use(WHITE);
    patch(wall, [0, length], [y + 1.02, y + 1.08], -0.06);
    room(wall, seed + i);
    sheetBack(0, length, [y, tops[i + 1] - 0.32]);
  }

  for (const u of posts) {
    b.use(WHITE);
    wall.block(around(u, 0.17), [FOOT, 19.2], 0.06, -0.3, "upright");
    b.use(SOFFIT);
    ends(wall, around(u, 0.08), [FOOT, 19.2], -0.3, Math.min(...back));
  }

  // The way into the garage.
  b.use(DARK, 0x202020);
  sheetBack(0, length, [FOOT, 2.8]);
}

/** The balconies between the frame and the glass front, their edge askew. */
function askew(wall: Elevation, seed: number) {
  const { b, length } = wall;

  for (const [i, y] of FLOORS.slice(1, 8).entries()) {
    b.use(WHITE);
    floor(wall, [0, length], y, [-2.4, 0], 0.26);
    b.use(RAIL);
    patch(wall, [0, length], [y, y + 1.05], -0.06);
    b.use(PALE);
    patch(wall, [0, length], [y, y + 2.4], -1.62);
    room(wall, seed + i * 3);
    patch(wall, [0.7, 3.4], [y, y + 2.15], -1.58);
  }
}

const BAYS: readonly Span[] = [
  [16.8, 20.2],
  [20.2, 23.85],
  [23.85, 27.45],
];

/** The front's middle: three bays of glass balconies up to the ninth floor. */
function green(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = [BAYS[0][0], BAYS[2][1]];

  for (const [i, y] of FLOORS.entries()) {
    const from = i ? l : 12.3;
    const top = i > 7 ? 27.9 : FLOORS[i + 1] - 0.22;

    b.use(EDGE);
    floor(wall, [from, r], y, [-2.4, 0.42], 0.22);

    // The top floor's glass goes right up, but for where the lift's box is.
    if (i > 7) {
      b.use(GREEN[0]);
      patch(wall, [23.75, r], [y - 0.2, 27.9], 0.5);
      sheet(
        wall,
        [
          [19.6, y - 0.2],
          [20.75, y - 0.2],
          [20.75, 27.9],
          [20.5, 27.9],
        ],
        0.5
      );
      b.use(EDGE);
      patch(wall, around(25.6, 0.03), [y, 27.9], 0.52);
      patch(wall, [23.75, r], around(26.2, 0.03), 0.52);
      continue;
    }

    const panes = i ? 6 : 8;
    const wide = (r - from) / panes;

    for (let k = 0; k < panes; k++) {
      b.use(GREEN[Math.floor(roll(i * 31 + k) * 3)]);
      patch(
        wall,
        [from + k * wide + 0.03, from + (k + 1) * wide - 0.03],
        [y - 0.3, y + 1.08],
        0.5
      );
    }

    b.use(PALE);
    patch(wall, [from, r], around(y + 1.08, 0.03), 0.52);

    for (const [k, bay] of (i
      ? BAYS
      : [[12.6, 16.8] as const, ...BAYS]
    ).entries()) {
      b.use(PALE);
      patch(wall, bay, [y, top], -2.1);
      wall.glaze(
        glass,
        { u: [bay[0] + 0.55, bay[1] - 0.45], y: [y + 0.02, top - 0.12] },
        { v: -2.02, across: 1, lit: 0.36, glow: 0x80, seed: i * 13 + k * 5 }
      );
    }
  }

  b.use(PALE);

  for (const u of [l, ...BAYS.map((bay) => bay[1])])
    wall.block(around(u, 0.08), [FLOORS[0], 27.8], 0.3, -2.4, "upright");
}

/** The leaning sheet of glass in front of it all. */
function blade(wall: Elevation) {
  const { b } = wall;
  const [low, high] = [3.05, 28.7];
  const left = (y: number) => 12.42 + 0.234 * y;
  const line = [low, high].map((y): Span => [left(y), y]);
  const [p, q] = line;
  const wide = 1.55;

  b.use(BLADE);
  wall.shape([p, [p[0] + wide, p[1]], [q[0] + wide, q[1]], q], 0.84, 0.76);
  b.use(STEEL);

  for (const over of [0, wide])
    rod(wall, [p[0] + over, p[1], 0.8], [q[0] + over, q[1], 0.8], 0.05);

  for (const y of FLOORS.slice(1))
    rod(
      wall,
      [left(y) + wide / 2, y - 0.1, 0.4],
      [left(y) + wide / 2, y - 0.1, 0.8],
      0.05
    );
}

/** The glass and louvred box that hangs over the front at its top. */
function box(wall: Elevation) {
  const { b } = wall;

  b.use(STEEL);
  patch(wall, [20.75, 23.75], [24.84, 27.9], 0.68);
  b.use(DARK, 0x101010);

  for (const u of [
    [21, 22.15],
    [22.35, 23.5],
  ] as const)
    patch(wall, u, [25.1, 26.9], 0.7);
  b.use(EDGE);
  wall.row([20.9, 23.6], [27.1, 27.75], 0.7, 0.16, 0.06);
  b.use(STEEL);

  for (const u of [21, 23.5]) {
    rod(wall, [u, 24.8, 0.5], [u, 22.3, -1.9], 0.06);
    rod(wall, [u, 24.8, 0.5], [22.25, 23, -1.2], 0.05);
  }
}

/** The round tower's middle, on the front's plan, and how far out it goes. */
const ROUND = { u: 31.55, v: -5.32, radius: 5.77 };

/** Between these it's wall all the way up, and dark openings between them. */
const PIERS: readonly Span[] = [
  [-0.712, -0.506],
  [-0.104, 0.087],
  [0.526, 0.7],
];

const TOP = 25.95;

/** The tower: panels in bands round it, with two dark openings a floor. */
function tower(wall: Elevation) {
  const { b } = wall;

  const spot = (angle: number, y: number, radius: number) =>
    [
      ROUND.u + Math.sin(angle) * radius,
      y,
      ROUND.v + Math.cos(angle) * radius,
    ] as const;

  const { radius } = ROUND;
  const [first, last] = [PIERS[0][0], PIERS[2][1]];

  /** A strip round it, facing out, or the way `up` says if it's level. */
  function round(
    [from, to]: Span,
    [low, high]: Span,
    [r0, r1]: Span,
    steps: number,
    up = 0
  ) {
    for (let i = 0; i < steps; i++) {
      const [p, q] = [i, i + 1].map((k) => from + ((to - from) * k) / steps);

      wall.face(
        [
          spot(p, low, r0),
          spot(q, low, r0),
          spot(q, high, r1),
          spot(p, high, r1),
        ],
        up ? [0, up, 0] : [Math.sin((p + q) / 2), 0, Math.cos((p + q) / 2)]
      );
    }
  }

  const slots = Array.from({ length: 8 }, (_, i): Span => [
    4.42 + i * 2.715,
    5.56 + i * 2.715,
  ]);

  b.use(PANEL);

  for (const [from, to] of PIERS)
    round([from, to], [2.95, TOP], [radius, radius], 3);

  for (const [i, [from, to]] of [
    [PIERS[0][1], PIERS[1][0]] as const,
    [PIERS[1][1], PIERS[2][0]] as const,
  ].entries()) {
    const inner = radius - 1.3;

    for (const [k, [sill, head]] of slots.entries()) {
      b.use(PANEL);
      round(
        [from, to],
        [k ? slots[k - 1][1] : 2.95, sill],
        [radius, radius],
        5
      );
      room(wall, 200 + k * 5 + i);
      round([from, to], [sill, head], [inner, inner], 3);
      b.use(SOFFIT);
      round([from, to], [sill, sill], [radius, inner], 4, 1);
      round([from, to], [head, head], [radius, inner], 4, -1);

      for (const [angle, side] of [
        [from, 1],
        [to, -1],
      ])
        wall.face(
          [
            spot(angle, sill, radius),
            spot(angle, sill, inner),
            spot(angle, head, inner),
            spot(angle, head, radius),
          ],
          [side, 0, 0]
        );
    }

    b.use(PANEL);
    round([from, to], [slots[7][1], TOP], [radius, radius], 5);
  }

  // Its coping, and the wall round the terrace on top of it.
  b.use(WHITE);
  round([first, last], [TOP, TOP], [radius, radius - 0.3], 10, 1);
  b.use(PALE);

  for (let i = 0; i < 8; i++) {
    const [p, q] = [i, i + 1].map((k) => first + ((last - first) * k) / 8);
    const inner = radius - 0.3;

    wall.face(
      [
        spot(p, 24.4, inner),
        spot(q, 24.4, inner),
        spot(q, TOP, inner),
        spot(p, TOP, inner),
      ],
      [-Math.sin((p + q) / 2), 0, -Math.cos((p + q) / 2)]
    );
  }

  // The joints between its panels.
  b.use(JOINT);

  for (const [k, [, head]] of [[0, 3.6], ...slots].entries())
    for (const y of k ? [head + 0.5, head + 1.05] : [])
      round(
        [first, last],
        [y - 0.02, y + 0.02],
        [radius + 0.015, radius + 0.015],
        10
      );

  for (const angle of [-0.6, -0.506, -0.104, -0.01, 0.087, 0.526, 0.61])
    round(
      [angle - 0.004, angle + 0.004],
      [2.95, TOP],
      [radius + 0.015, radius + 0.015],
      1
    );

  // Its sides back to the walls, and its underside over the footpath.
  b.use(PANEL);
  const [p, q] = [spot(first, 0, radius), spot(last, 0, radius)];
  wall.face(
    [
      [p[0], 2.95, p[2]],
      [p[0], 2.95, -2],
      [p[0], TOP, -2],
      [p[0], TOP, p[2]],
    ],
    [-1, 0, 0]
  );
  wall.face(
    [
      [q[0], 2.95, q[2]],
      [q[0], 2.95, -2],
      [q[0], TOP, -2],
      [q[0], TOP, q[2]],
    ],
    [1, 0, 0]
  );
  b.use(SOFFIT);
  wall.face(
    [
      ...Array.from({ length: 9 }, (_, i) =>
        spot(first + ((last - first) * i) / 8, 2.95, radius)
      ),
      [q[0], 2.95, -2.4],
      [p[0], 2.95, -2.4],
    ],
    [0, -1, 0]
  );
}

/** Balconies past the tower, with a white wall and a window over them. */
function right(wall: Elevation) {
  const { b } = wall;
  const span: Span = [35.3, 39.35];

  b.use(WHITE);
  patch(wall, [35.2, 39.45], [FOOT, 22.35], -1.24);

  for (const [i, y] of FLOORS.slice(0, 7).entries()) {
    room(wall, 300 + i);
    patch(wall, [35.6, 38.7], [y, y + 2.2], -1.2);
    b.use(WHITE);
    floor(wall, span, y + 0.05, [-1.24, -0.3], 0.26);
    ends(wall, span, [y - 0.21, y + 0.05], -0.3, -1.24);
    b.use(RAIL);
    patch(wall, span, [y + 0.05, y + 1.1], -0.34);
    ends(wall, around(37.32, 2), [y + 0.05, y + 1.1], -0.34, -1.24);
  }

  room(wall, 320);
  patch(wall, [36.2, 38.8], [22.6, 24.4], -2.28);
}

/** The floors at the top, behind the council's curved roof. */
function penthouses(wall: Elevation) {
  const { b } = wall;

  // Over the white frame: a terrace, and two rows of windows.
  room(wall, 401);
  patch(wall, [0.9, 3.4], [20, 21.75], -2.2);
  patch(wall, [4.4, 11.8], [19.3, 21.7], -2.1);
  b.use(RAIL);
  patch(wall, [-0.4, 11.9], [19.2, 20.2], -1.3);
  b.use(WHITE);
  bar(wall, [-0.5, 12.2], [21.9, 22.3], -1.5, -2.4);
  ends(wall, [-0.5, 12.2], [21.9, 22.3], -1.5, -2.4);

  for (const [i, [u, y, v]] of (
    [
      [[0.9, 2.1], [22.8, 24.4], -3.27],
      [[2.8, 4], [23, 24.9], -2.6],
      [[5, 6.7], [23, 24.9], -2.55],
      [[5, 7.6], [25.8, 27.4], -2.55],
      [[8.2, 17], [22.3, 24.1], -2.18],
      [[8.2, 17], [24.6, 26.7], -2.18],
      [[8.8, 15.4], [27.3, 28.7], -2.18],
    ] as const
  ).entries()) {
    room(wall, 410 + i * 3);
    patch(wall, u, y, v);
  }

  // Two long balconies like trays.
  for (const [span, y] of [
    [[7.9, 17.3], 24.5],
    [[8, 16], 27.1],
  ] as const) {
    b.use(WHITE);
    floor(wall, span, y, [-2.5, -0.95], 0.34);
    ends(wall, span, [y - 0.34, y], -0.95, -2.5);
    b.use(RAIL);
    patch(wall, span, [y, y + 1], -1);
  }

  for (const u of [10.2, 12.4, 14.6, 17])
    patch(wall, around(u, 0.12), [22.3, 26.76], -2.1);

  // Under the roof that's like a pair of wings.
  room(wall, 440);
  wall.face(
    [
      [27.9, 26, -1.6],
      [31.2, 26, -2.2],
      [31.2, 27.6, -2.2],
      [27.9, 28.6, -1.6],
    ],
    [0, 0, 1]
  );
  wall.face(
    [
      [31.6, 26, -2.15],
      [35.3, 26, -1.35],
      [35.3, 28.8, -1.35],
      [31.6, 27.6, -2.15],
    ],
    [0, 0, 1]
  );
}

/** The shops and the way in, under a glass canopy. */
function foot(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const top = 2.35;

  for (const [span, across, seed] of [
    [[14, 20], 3, 1],
    [[20.45, 23.65], 2, 2],
    [[24.1, 27.4], 2, 3],
    [[28.5, 35], 6, 4],
    [[35.6, 39.2], 3, 5],
  ] as const)
    wall.glaze(
      glass,
      { u: [span[0], span[1]], y: [-0.75, top] },
      { v: seed > 4 ? -1.14 : -1.98, across, lit: 1, glow: 0x78, seed }
    );

  b.use(PALE);
  patch(wall, [12.2, 13.9], [FOOT, top], -2);
  b.use(DARK);
  bar(wall, [12.2, 35.2], [top, 2.95], -1.85, -2.4);
  bar(wall, [12.2, 35.2], [FOOT, -0.72], -1.9, -2.4);

  for (const u of [20.22, 23.88, 27.75])
    wall.block(around(u, 0.24), [FOOT, 2.95], -1.7, -2.4, "upright");
  b.use(STEEL);

  for (let u = 28.5; u < 35.1; u += 1.08)
    patch(wall, around(u, 0.05), [-0.75, top], -1.92);

  // The shop's counter front.
  b.use(SOFFIT);
  patch(wall, [15.6, 19.95], [-0.72, 0.5], -1.9);

  // The canopy and its brackets.
  for (const span of [
    [12.3, 27.7],
    [35.4, 39.4],
  ] as const) {
    b.use(SOFFIT);
    floor(wall, span, 3.06, [0, 2.1], 0.06);
    ends(wall, span, [3, 3.06], 2.1);
    b.use(STEEL);

    for (let u = span[0] + 0.3; u < span[1]; u += 1.83)
      wall.block(around(u, 0.05), [2.84, 3], 2, -1.2, "hung");
  }
}

/** A bay of the flats behind: a white frame over balconies, above a podium. */
function flat(
  wall: Elevation,
  [l, r]: Span,
  v: number,
  top: number,
  seed: number
) {
  const { b } = wall;
  const levels = [16.5, 19.3, 22, 24.7, 27.5].filter((y) => y < top + 0.5);

  for (const [i, y] of levels.entries()) {
    b.use(WHITE);
    bar(wall, [l, r], [y - 0.16, y + 0.16], v + 0.45, v);

    if (i === levels.length - 1) continue;
    room(wall, seed * 11 + i);
    patch(wall, [l, r], [y + 0.16, levels[i + 1] - 0.16], v + 0.04);
    b.use(RAIL);
    patch(wall, [l, r], [y + 0.16, y + 1.1], v + 0.3);
  }

  // The podium's bands under it: the top one's darker.
  b.use(JOINT);
  patch(wall, [l + 0.65, r - 0.65], [13.4, 15.6], v + 0.04);
  b.use(EDGE);

  for (const y of [13.3, 10.9, 8.2])
    patch(wall, [l + 0.65, r - 0.65], [y - 0.09, y + 0.09], v + 0.06);
}

/** A run of the flats' bays, its posts shared: each bay with its own top. */
function flats(
  wall: Elevation,
  posts: readonly number[],
  tops: readonly number[],
  v: number,
  seed: number,
  above = v
) {
  for (const [i, top] of tops.entries()) {
    const bay: Span = [posts[i], posts[i + 1]];
    flat(wall, bay, v, top, seed + i);

    // The homes under the curved roof, set back over the frame.
    room(wall, seed * 3 + i);
    patch(
      wall,
      [bay[0] + 0.5, bay[1] - 0.5],
      [top + 0.4, top + 2],
      above + 0.05
    );
  }

  wall.b.use(WHITE);

  for (const [i, u] of posts.entries()) {
    const top = Math.max(...tops.slice(Math.max(i - 1, 0), i + 1));
    wall.block(around(u, 0.15), [16.3, top + 0.16], v + 0.5, v);
    wall.block(around(u, 0.62), [FOOT, 16], v + 0.12, v);
  }
}

/** Where the flats step back, plain bands of glass and rails. */
function between(
  wall: Elevation,
  span: Span,
  v: number,
  seed: number,
  floors: readonly number[] = [16.5, 19.3, 22, 24.7]
) {
  const { b } = wall;

  for (const [i, y] of floors.entries()) {
    room(wall, seed * 7 + i);
    patch(wall, span, [y + 0.16, y + 2.4], v + 0.04);
    b.use(RAIL);
    patch(wall, span, [y, y + 1.05], v + 0.3);
  }
}

/** The lines between the panels of the hotel's plain end walls. */
function panels(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  wall.b.use(PALE);

  for (let y = low; y < high; y += 2.72)
    patch(wall, [l, r], around(y, 0.03), v);

  for (let u = l + 2.7; u < r - 1; u += 2.7)
    patch(wall, around(u, 0.03), [low, high], v);
}

function sides(b: ModelBuilder) {
  const south = new Elevation(b, [-61.6, -8.9], [32.3, 33]);
  flats(south, [0.7, 5.8, 10.95], [24.7, 27.5], -0.05, 11);
  flats(south, [15.7, 20.9, 26], [24.7, 27.5], -0.06, 21);
  flats(south, [41.5, 46.6, 51.7], [27.5, 24.7], 0.1, 31);
  flats(south, [61.7, 67, 72, 77.2, 82.4], [27.5, 27.5, 24.7, 24.7], -0.02, 41);
  between(south, [12.2, 14.5], -1.45, 51);
  between(south, [27.8, 31.3], -1.15, 53);
  between(south, [31.6, 35], -2.54, 55);
  between(south, [35.4, 40.5], -1.68, 57);
  between(south, [53.1, 59.3], -1.27, 59);
  panels(south, [85.9, 99.9], [7.2, 25], 0.84);
  room(south, 61);
  patch(south, [86.6, 90], [25.4, 27.2], -2.38);

  const north = new Elevation(b, [47.8, -4.1], [-45.3, -45.4]);
  flats(north, [19.6, 24.4, 29.2], [24.7, 24.7], -0.38, 71, -1.05);
  flats(north, [29.6, 34.7, 39.8], [24.7, 24.7], -0.33, 81, -2.3);
  flats(north, [40.1, 44.9, 49.8], [27.5, 27.5], -0.2, 91, -1.02);
  flats(north, [85.7, 90.8, 95.9, 101], [27.5, 27.5, 27.5], 0, 101, -0.72);
  between(north, [51.8, 63.3], -0.18, 111);
  between(north, [73.6, 85.1], -0.05, 113);
  panels(north, [2.6, 15.6], [9.5, 25.8], -0.2);

  // The far end: a few small windows high up, over the next building.
  const west = new Elevation(b, [-45.3, -45.4], [-61.6, -7.7]);

  for (const [i, u] of [9.3, 16.2, 24.5, 31.5].entries())
    for (const y of [28.1, 30.2].slice(0, u > 20 ? 1 : 2)) {
      room(west, 121 + i * 3 + y);
      patch(west, [u - 0.85, u + 0.85], [y - 0.5, y + 0.5], u > 21 ? 0.5 : 0);
    }
}

const START: Place = [32.3, 33];
const END: Place = [47.8, -4.1];

/** On the front's plan: metres north along Tory Street, and out towards it. */
const front = new Elevation(new ModelBuilder(), START, END);

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);

  const [corner, turn, last] = [
    wall.place(-0.55, -0.1),
    wall.place(7.95, -0.1),
    wall.place(12.1, -0.85),
  ];

  frame(new Elevation(b, corner, turn), [0.2, 4.4, 8.45], [-2, -2], 501);
  frame(new Elevation(b, turn, last), [4.05], [-2, -1.24], 521);
  askew(new Elevation(b, last, wall.place(16.8, 0.2)), 541);
  green(wall, glass);
  blade(wall);
  box(wall);
  tower(wall);
  right(wall);
  penthouses(wall);
  foot(wall, glass);
  sides(b);

  return { solid: b.build(), glass: glass.build() };
}

export const centuryCity: Civic = {
  id: "century-city",
  name: "Century City Hotel",
  osm: 294277059,
  site: [1749027.7, 5427015.1, 4.6],
  // The left end's wall, and the tower's: both are made with their balconies.
  gone: [
    {
      outline: [
        front.place(-0.8, -1.98),
        front.place(9.3, -1.98),
        front.place(9.3, -1.4),
        front.place(1, 0.1),
        front.place(-0.8, 0.1),
      ],
      high: 19.2,
    },
    {
      outline: [
        front.place(27.6, -1.5),
        front.place(35.35, -1.1),
        front.place(35.35, 1),
        front.place(27.6, 1),
      ],
      high: 26,
    },
  ],
  create: build,
};

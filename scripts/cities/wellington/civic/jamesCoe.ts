import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import { Elevation, type Span } from "./elevation";
import { cooler, railing, ribbon, spar } from "./masseyParts";
import { around, bar, ends, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The James Coe Building, Massey University's Block 11: long workshops behind
// the old museum, under two roofs that slope in to one gutter, with a strip of
// windows high up along each outer side. All of it's from the council's own
// photos from the air (2022) and its aerial of 2025, as no photo from the
// ground turned up. Guessed: what's in the shade of the folded roof over the
// way in, how high the pale shelter in the south yard is and that it's open,
// and that the round thing by the way in is a tank.

const { at, block } = axes(23.8);

const WHITE = 0xbcbcbc;
const LINE = 0x9a9a9a;
const FOOT = 0x858585;
const TRIM = 0xc4c4c4;
const DARK = 0x444444;

/** The city's own walls stand a little further out than their corners say. */
const OUT = 0.05;

/** A wall whose metres along start at `ruler`, as on its photo. */
function wallAt(b: ModelBuilder, from: Place, to: Place, ruler = 0) {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const share = ruler / Math.hypot(dx, dz);

  return new Elevation(b, [from[0] - dx * share, from[1] - dz * share], to);
}

/** A pale wall, its top level or sloping, on a darker foot. */
function skin(
  wall: Elevation,
  [l, r]: Span,
  [low, left, right = left]: readonly [number, number, number?],
  foot = 0.6
) {
  const { b } = wall;
  b.use(WHITE);
  wall.face(
    [
      [l - 0.03, low, OUT],
      [r + 0.03, low, OUT],
      [r + 0.03, right, OUT],
      [l - 0.03, left, OUT],
    ],
    [0, 0, 1]
  );

  if (foot <= low) return;

  b.use(FOOT);
  patch(wall, [l - 0.03, r + 0.03], [low, foot], OUT + 0.02);
}

/** Upright joints between the boards of a wall. */
function joints(wall: Elevation, [l, r]: Span, y: Span, every: number) {
  wall.b.use(LINE);

  for (let u = l + every; u < r - 0.2; u += every)
    patch(wall, around(u, 0.02), y, OUT + 0.02);
}

/** A band of windows in a pale frame. */
function band(
  wall: Elevation,
  [l, r]: Span,
  [sill, top]: Span,
  panes: number,
  bars: number[] = []
) {
  wall.b.use(TRIM);
  patch(wall, [l - 0.08, r + 0.08], [sill - 0.12, top + 0.08], OUT + 0.02);
  bar(wall, [l - 0.12, r + 0.12], [sill - 0.16, sill - 0.06], OUT + 0.1);
  ribbon(wall, [l, r], [sill, top], {
    v: OUT + 0.045,
    panes,
    bars,
    frame: TRIM,
    rooms: Math.max(1, Math.round((r - l) / 3)),
  });
}

/** The strip of windows high up under the edge of a roof. */
function highWindows(wall: Elevation, [l, r]: Span, first: number) {
  const { b } = wall;
  skin(wall, [l, r], [5.6, 8.95], 0);
  b.use(DARK);
  patch(wall, [l, r], [8.1, 8.95], OUT + 0.02);
  ribbon(wall, [l + 0.4, r - 0.4], [6.5, 8.05], {
    v: OUT + 0.03,
    panes: Math.round((r - l) / 1.6),
    bars: [7.05],
    frame: 0x9a9a9a,
    wide: 0.05,
    rooms: Math.round((r - l) / 6.4),
    lit: 0.45,
  });

  b.use(TRIM);
  patch(wall, [l, r], [6.36, 6.52], OUT + 0.06);
  patch(wall, [l, r], [8.02, 8.16], OUT + 0.06);

  for (let u = first; u < r; u += 6.4)
    wall.block(around(u, 0.1), [6.5, 8.05], OUT + 0.12, OUT, "upright");
}

/** The long side to the south-west, with two wings and a yard of machines. */
function yardSide(b: ModelBuilder) {
  highWindows(wallAt(b, [-26.04, -8.89], [35.41, 18.32]), [0.1, 67.1], 1.2);

  const west = wallAt(b, [-28.42, -3.26], [-16.95, 1.96], 0.1);
  const middle = wallAt(b, [-9.68, 5.9], [-2.76, 9.04], 21);
  const east = wallAt(b, [10.43, 13.29], [29.68, 21.83], 42.3);
  const last = wallAt(b, [31.04, 22.42], [33.33, 23.42], 64.9);

  skin(west, [0.1, 12.7], [-1, 3.8]);
  joints(west, [0.1, 12.6], [0.6, 3.8], 1.6);
  skin(middle, [21, 28.5], [-1, 3.4]);
  skin(east, [42.3, 63.4], [-1, 3.95]);
  joints(east, [42.3, 52.4], [0.6, 3.95], 1.25);
  skin(last, [64.9, 67.4], [-1, 3.95]);
  band(east, [52.8, 60.4], [2.2, 3.4], 6);

  for (const u of [42.7, 44.2, 44.75, 47, 47.55])
    band(east, [u, u + 0.36], [3.3, 3.8], 1);

  band(middle, [22, 25], [0.9, 2.3], 3);

  // Pipes along the wall between the wings.
  b.use(0x6e6e6e);

  for (const y of [2.85, 3.15])
    bar(middle, [21.1, 28.4], [y, y + 0.14], 0.4, 0.2);

  // The wings, lower at their ends.
  for (const [from, to, top] of [
    [[-18.2, 8.49], [-12.1, 11.22], 1.88],
    [[-0.37, 16.44], [5.52, 19.1], 1.95],
  ] as const) {
    const end = wallAt(b, from, to);
    skin(end, [0, end.length], [-1, top], 0.5);
    joints(end, [0, end.length], [0.5, top], 1.6);
    b.use(TRIM);
    bar(end, [-0.1, end.length + 0.1], [top - 0.02, top + 0.12], 0.2);
  }

  for (const [from, to, left, right] of [
    [[-16.29, 4.05], [-18.2, 8.49], 3.3, 1.9],
    [[-12.1, 11.22], [-9.68, 5.9], 1.9, 3.5],
    [[2.49, 9.97], [-0.37, 16.44], 3.8, 1.95],
    [[5.52, 19.1], [7.7, 14.22], 1.95, 3.3],
  ] as const) {
    const wall = wallAt(b, from, to);
    skin(wall, [0, wall.length], [-1, left, right]);
  }

  for (const [from, to, foot] of [
    [[-23.12, 1.12], [-17.75, 3.31], 6.7],
    [[22.74, 21.57], [26.24, 23.02], 56.9],
  ] as const)
    stair(wallAt(b, from, to, foot), foot);

  // A lobby stands out at the foot of the west stairs.
  b.use(0x5a5a5a);
  west.block([2.9, 5.4], [-1, 2.5], 1);
  b.use(DARK);
  patch(west, [3.7, 4.7], [-0.4, 1.8], 1.03);

  machines(b);
}

/** An outside stair's solid side, with its rail, up to a door near the roof. */
function stair(wall: Elevation, foot: number) {
  const { b } = wall;

  const line: Span[] = [
    [foot - 0.4, 0],
    [foot + 2.4, 1.75],
    [foot + 3.3, 1.75],
    [foot + 5.8, 3.05],
  ];

  b.use(0x9e9e9e);

  for (let i = 1; i < line.length; i++) {
    const [[u, y], [v, z]] = [line[i - 1], line[i]];
    wall.face(
      [
        [u, y - 0.25, 0.1],
        [v, z - 0.25, 0.1],
        [v, z + 1, 0.1],
        [u, y + 1, 0.1],
      ],
      [0, 0, 1]
    );
  }

  b.use(TRIM);
  wall.band(
    line.map(([u, y]): Span => [u, y + 1]),
    0.07,
    0.14,
    0.04
  );
}

/** Coolers, ducts and tanks between the wings, and the shelter past them. */
function machines(b: ModelBuilder) {
  // The big cooler's sides are louvres.
  const face = wallAt(b, [-4.98, 10.49], [-2.25, 11.67]);
  const near = wallAt(b, [-2.25, 11.67], [-1.64, 10.26]);

  for (const wall of [face, near]) {
    b.use(0xa0a0a0);
    patch(wall, [0, wall.length], [-0.4, 4.6], OUT);
    b.use(0x707070);

    for (const y of lights([0.9, 4.2], 7, 0.16))
      patch(wall, [0.2, wall.length - 0.2], y, OUT + 0.02);
  }

  b.use(0xa2a2a2);
  block(b, [-9.4, -8.8], [2.2, 5.6], [3.2, 3.8]);
  block(b, [-14.4, -8.8], [5, 5.6], [2.6, 3.2]);
  block(b, [-10.4, -9.6], [0.6, 1.9], [0, 2.4]);
  b.cylinder(at(-12.6, 4.6, 0), at(-12.6, 4.6, 2.3), 0.75);
  b.cylinder(at(-13.6, 34, 0), at(-13.6, 34, 1.7), 0.8);
  cooler(b, at(-12.2, 33.4, 0), [1.6, 1.5, 1.2]);

  // The flue's bands.
  b.use(0x8a8a8a);

  for (const [from, to] of [
    [
      [15.09, 13.42],
      [15.75, 13.74],
    ],
    [
      [15.79, 11.95],
      [15.09, 13.42],
    ],
    [
      [15.75, 13.74],
      [16.45, 12.27],
    ],
  ] as const) {
    const wall = wallAt(b, from, to);
    b.use(0x929292);
    patch(wall, [0, wall.length], [5.2, 10.6], OUT);
    b.use(0x6a6a6a);

    for (const y of [6.6, 8.2, 9.8])
      bar(wall, [-0.05, wall.length + 0.05], around(y, 0.05), OUT + 0.05);
  }

  // A pale roof on posts, put up since 2022.
  b.use(0xbcbcbc);

  const [u, v]: [Span, Span] = [
    [-16.4, -8.9],
    [16.6, 26.6],
  ];

  sheet(b, [
    at(u[0], v[0], 2.75),
    at(u[0], v[1], 2.75),
    at(u[1], v[1], 3),
    at(u[1], v[0], 3),
  ]);
  b.use(0x8a8a8a);
  sheet(
    b,
    [
      at(u[0], v[0], 2.6),
      at(u[0], v[1], 2.6),
      at(u[1], v[1], 2.85),
      at(u[1], v[0], 2.85),
    ],
    false
  );
  b.use(TRIM);

  for (const [p, q] of [
    [at(u[0], v[0], 2.68), at(u[0], v[1], 2.68)],
    [at(u[0], v[1], 2.68), at(u[1], v[1], 2.93)],
    [at(u[1], v[0], 2.93), at(u[0], v[0], 2.68)],
  ])
    spar(b, p, q, 0.11, 4);

  for (const across of [v[0] + 0.1, (v[0] + v[1]) / 2, v[1] - 0.1])
    for (const along of [u[0] + 0.1, u[1] - 0.1])
      b.cylinder(at(along, across, -0.4), at(along, across, 2.7), 0.06);
}

/** The long side to the north-east, towards the back of the old museum. */
function museumSide(b: ModelBuilder) {
  highWindows(
    wallAt(b, [40.12, 6.64], [22.99, -0.94], 0.2),
    [0.25, 18.95],
    1.9
  );

  highWindows(
    wallAt(b, [5.04, -8.88], [-20.92, -20.34], 38.6),
    [38.65, 66.95],
    40.3
  );

  const east = wallAt(b, [42.7, 1.06], [22.22, -8]);
  const west = wallAt(b, [7.33, -14.61], [-18.47, -26.03], 38.7);
  skin(east, [0, 22.4], [-1, 4.15]);
  skin(west, [38.7, 66.9], [-1, 4.05]);
  joints(east, [0, 8.4], [0.6, 4], 2.1);
  joints(east, [14.3, 22.3], [0.6, 4], 2.1);

  // Both have a deep gutter, and a downpipe or two.
  b.use(TRIM);
  bar(east, [-0.2, 22.4], [3.95, 4.2], 0.22);
  bar(west, [38.7, 67.1], [3.85, 4.1], 0.22);

  for (const [wall, u] of [
    [east, 7.3],
    [east, 14.9],
    [west, 65],
  ] as const)
    wall.block(around(u, 0.06), [0.1, 3.9], OUT + 0.14, OUT, "upright");

  // A wide loading door, with glass over it, and a panel with a round vent.
  b.use(0x8e8e8e);
  patch(east, [8.55, 13], [-0.4, 3.85], OUT + 0.02);
  b.use(0xa6a6a6);

  for (const y of lights([0.05, 2.7], 8, 0.05))
    patch(east, [8.7, 12.85], y, OUT + 0.045);
  ribbon(east, [8.7, 12.85], [2.85, 3.75], { v: OUT + 0.045, panes: 4 });
  b.use(0x5a5a5a);
  east.disc(13.7, 2.4, 0.32, OUT + 0.06, { sides: 10, back: OUT });
  b.use(DARK);
  patch(east, [20.55, 21.6], [0, 3.8], OUT + 0.03);

  for (const [l, r, panes] of [
    [46.5, 52.5, 6],
    [52.95, 58.95, 6],
    [59.35, 63.3, 4],
  ])
    band(west, [l, r], [1.95, 3.6], panes, [2.55]);

  // An upright tank on brackets, and a bigger one on the ground.
  const [x, z] = west.place(44.95, 0.55);
  b.use(0x9c9c9c);
  b.cylinder([x, 0.9, z], [x, 3.2, z], 0.45);
  const [p, q] = west.place(41.6, 1.3);
  b.use(0xb8b8b8);
  b.cylinder([p, -0.5, q], [p, 1.9, q], 0.9);
}

/** The glazed hall under the folded roof, and the long ramp up to it. */
function wayIn(b: ModelBuilder) {
  const front = wallAt(b, [22.73, -12.76], [7.56, -16.24]);
  const east = wallAt(b, [22.22, -8], [22.73, -12.76]);
  const west = wallAt(b, [7.56, -16.24], [7.33, -14.61]);
  const long = front.length;

  // Pale below, and dark glass in uprights from there up into the shade.
  const roofAt = (u: number) => 5.75 + (u / long) * 1.45;
  b.use(WHITE);
  patch(front, [-0.05, long + 0.05], [-0.8, 2.3], OUT);
  b.use(0x3c3c3c, 0x5a5a5a);
  front.face(
    [
      [0, 2.3, OUT],
      [long, 2.3, OUT],
      [long, roofAt(long), OUT],
      [0, roofAt(0), OUT],
    ],
    [0, 0, 1]
  );

  b.use(0x8e8e8e);

  for (let i = 0; i <= 9; i++) {
    const u = (long * i) / 9;
    front.block(
      around(u, 0.05),
      [2.3, roofAt(u) - 0.05],
      OUT + 0.1,
      OUT,
      "upright"
    );
  }

  bar(front, [0, long], [2.24, 2.36], OUT + 0.12);
  bar(front, [0, long], [4.1, 4.18], OUT + 0.08);

  for (const wall of [east, west]) {
    const high = wall === east ? 5.9 : 7.1;
    b.use(0x3c3c3c, 0x4c4c4c);
    patch(wall, [0, wall.length], [-0.6, high], OUT);
    b.use(0xa8a8a8);

    for (const u of [0.05, wall.length / 2, wall.length - 0.05])
      wall.block(around(u, 0.05), [-0.6, high], OUT + 0.1, OUT, "upright");

    for (const y of [0.1, 2.3, 4.1])
      bar(wall, [0, wall.length], around(y, 0.05), OUT + 0.1);
  }

  // The ramp climbs along the front to a door at its east end.
  const [foot, top]: [Span, Span] = [
    [long - 0.6, 0.12],
    [2.6, 2.15],
  ];

  b.use(0x9a9a9a);

  for (const [v, side] of [
    [OUT, -1],
    [1.75, 1],
  ])
    front.face(
      [
        [0.5, -0.8, v],
        [foot[0], -0.8, v],
        [foot[0], foot[1], v],
        [top[0], top[1], v],
        [0.5, top[1], v],
      ],
      [0, 0, side]
    );

  for (const [p, q] of [
    [foot, top],
    [top, [0.5, top[1]] as const],
  ])
    front.face(
      [
        [p[0], p[1], OUT],
        [p[0], p[1], 1.75],
        [q[0], q[1], 1.75],
        [q[0], q[1], OUT],
      ],
      [0, 1, 0]
    );

  ends(front, [0.5, foot[0]], [-0.8, 0.1], 1.75, OUT);
  b.use(0xc8c8c8);

  railing(
    b,
    [foot, top, [0.5, top[1]] as const].map(([u, y]) => front.at([u, y, 1.68])),
    { under: [0.2, 0.45, 0.72], every: 2.2, radius: 0.035 }
  );

  b.use(0x5a5a5a);
  patch(front, [0.7, 2.3], [2.3, 4.05], OUT + 0.06);
  b.use(0x808080, 0xffffff);

  for (const u of [3, 7, 11])
    front.face(
      [
        [u, 4.25, 0.5],
        [u + 0.7, 4.25, 0.5],
        [u + 0.7, 4.25, 0.62],
        [u, 4.25, 0.62],
      ],
      [0, -1, 0.4]
    );

  // A white edge round the folded roof.
  b.use(TRIM);

  for (const [p, q] of [
    [
      [6.3, 7.62, -18.1],
      [23.1, 5.62, -14.2],
    ],
    [
      [23.1, 5.62, -14.2],
      [24.25, 5.72, -12.6],
    ],
    [
      [24.25, 5.72, -12.6],
      [22.95, 7.6, -1],
    ],
    [
      [5.05, 7.35, -8.9],
      [6.3, 7.62, -18.1],
    ],
  ] as const)
    spar(b, [...p], [...q], 0.14, 4);
}

/** The two ends, each a pair of slopes with a gutter's slot between them. */
function gables(b: ModelBuilder) {
  for (const [from, to, left, right, l, r, y] of [
    [[35.5, 18.11], [37.79, 13.08], 9.2, 7.75, 1.1, 5, [3.2, 4.2]],
    [[38.22, 10.87], [40.12, 6.64], 7.75, 9.05, 0.15, 3.3, [3.2, 4.2]],
    [[-20.95, -20.32], [-23.08, -15.74], 8.95, 7.6, 0.5, 4.95, [3.3, 4.6]],
    [[-23.81, -13.99], [-26.15, -8.93], 7.6, 9.05, 0.1, 4.9, [3.3, 4.6]],
  ] as const) {
    const wall = wallAt(b, from, to);
    skin(wall, [0, wall.length], [-1.2, left, right], 0.9);
    band(wall, [l, r], y, 4, [(y[0] + y[1]) / 2]);
    b.use(TRIM);
    wall.band(
      [
        [-0.05, left - 0.28],
        [wall.length + 0.05, right - 0.28],
      ],
      0.3,
      OUT + 0.08,
      0
    );
    b.use(LINE);
    bar(wall, [0, wall.length], [2.5, 2.54], OUT + 0.02);
  }

  for (const [from, to, left, right] of [
    [[33.33, 23.42], [35.5, 18.11], 3.95, 5.6],
    [[40.12, 6.64], [42.7, 1.06], 5.8, 4.1],
    [[-18.47, -26.03], [-21.03, -20.36], 4.05, 5.6],
    [[-26.04, -8.89], [-28.42, -3.26], 5.4, 3.85],
  ] as const) {
    const wall = wallAt(b, from, to);
    skin(wall, [0, wall.length], [-1.2, left, right], 0.9);
    b.use(TRIM);
    wall.band(
      [
        [-0.05, left - 0.2],
        [wall.length + 0.05, right - 0.2],
      ],
      0.22,
      OUT + 0.08,
      0
    );
  }

  const small = wallAt(b, [-26.04, -8.89], [-28.42, -3.26]);
  band(small, [1.9, 4.6], [3, 3.75], 3);
  const vents = wallAt(b, [-18.47, -26.03], [-21.03, -20.36]);
  b.use(0x5a5a5a);

  for (const u of [2, 3.6, 4])
    patch(vents, around(u, 0.14), [3.3, 3.6], OUT + 0.02);

  // The gutter's slot, with its fat downpipe.
  for (const [from, to] of [
    [
      [37.04, 12.75],
      [37.73, 11.18],
    ],
    [
      [-22.18, -15.34],
      [-22.95, -13.61],
    ],
  ] as const) {
    const wall = wallAt(b, from, to);
    b.use(0x7e7e7e);
    patch(wall, [0, wall.length], [-1.2, 7.2], OUT);
    b.use(TRIM);
    wall.block(around(wall.length / 2, 0.2), [-1, 6.7], 0.35, OUT, "upright");
    wall.block([0.2, wall.length - 0.2], [6.5, 7.15], 0.5, OUT);
  }
}

/** The plain tower, and what stands along the gutter between the roofs. */
function roofs(b: ModelBuilder) {
  const corners: Place[] = [
    [6.54, -7.93],
    [9.64, -6.59],
    [10.73, -9.1],
    [7.62, -10.45],
  ];

  corners.forEach((corner, i) => {
    const wall = wallAt(b, corner, corners[(i + 1) % 4]);
    const span: Span = [-0.05, wall.length + 0.05];
    b.use(0xbababa);
    patch(wall, span, [7.4, 14.45], OUT);
    b.use(0xa0a0a0);

    for (const u of lights([0, wall.length], 3, 0).slice(1))
      patch(wall, around(u[0], 0.015), [7.4, 14.3], OUT + 0.02);

    for (const y of [9.7, 12]) patch(wall, span, around(y, 0.015), OUT + 0.02);

    b.use(0xc6c6c6);
    bar(wall, [-0.1, wall.length + 0.1], [14.3, 14.55], OUT + 0.06, -0.15);
  });

  for (const [v, u, wide] of [
    [-24.8, 5.3, 0.9],
    [-13.3, 5.3, 1.6],
    [-1.5, 5.3, 0.9],
    [1, 5.3, 0.9],
    [13.8, 5.3, 0.9],
    [25.4, 5.3, 1.6],
    [37.4, 5.3, 0.9],
    [-13.6, 3, 0.9],
    [7.3, 3, 0.7],
  ]) {
    b.use(wide > 1 ? 0x8a8a8a : 0xb0b0b0);
    block(b, [u - 0.4, u + 0.4], [v - wide / 2, v + wide / 2], [7.4, 8.15]);
  }

  // Two round vents, high on the south slope.
  b.use(0x6e6e6e);

  for (const v of [8.5, 13.7])
    b.cylinder(at(-2.8, v, 8.9), at(-2.8, v, 9.85), 0.5);
}

function build() {
  const b = new ModelBuilder();
  yardSide(b);
  museumSide(b);
  wayIn(b);
  gables(b);
  roofs(b);

  return { solid: b.build() };
}

export const jamesCoe: Civic = {
  id: "james-coe",
  name: "James Coe Building, Massey University",
  osm: 25176898,
  site: [1748717.3, 5426385.9, 35.6],
  create: build,
};

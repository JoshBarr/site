import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { panes } from "./kelburnScience";
import { widthOf } from "./letters";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Te Kōkī, the New Zealand School of Music, by Bill Alington: four pavilions
// in cream boards and battens round a concert room and a paved court, each
// under a brown tiled roof with a small dark gable at its top. The court is on
// a concrete deck over the road.
//
// The sides to the road are off Jonathanischoice's three photos (2025). The
// roofs, and where every window is, were measured off the council's textured
// model (2022), and the court's rooflight off its aerial (2025).
//
// Guessed: the hill's side, which is behind trees, the windows under the deck,
// and the lower windows that a tree hides from the road.

const BOARDS = 0x9e;
const TRIM = 0xb8b8b8;
const FRAME = 0x404040;
const TILES = 0x5c5c5c;
const COURSE = 0x525252;
const RIDGE = 0x6c6c6c;
const GABLE = 0x424242;
const CONCRETE = 0x565656;
const FLAT = 0xbcbcbc;

/** How far the roofs stand out past the walls. */
const OVER = 0.85;
const STRING = 5.5;

const { at, block, deck, side } = axes(1.2);

interface Pavilion {
  u: Span;
  v: Span;
  eave: number;
  /** The rectangle that its gables stand on, and how high that and they are. */
  cap: { u: Span; v: Span; low: number; high: number };
  /** Which way its ridge runs. */
  ridge: "u" | "v";
}

const EAST_HOUSE: Pavilion = {
  u: [5.9, 18.2],
  v: [-4.9, 9.2],
  eave: 8,
  cap: { u: [9.1, 14.9], v: [-1.2, 6], low: 10, high: 11.7 },
  ridge: "v",
};

const SOUTH_HOUSE: Pavilion = {
  u: [-24.8, -13.1],
  v: [2.2, 13.9],
  eave: 8.05,
  cap: { u: [-21.05, -16.8], v: [6.1, 10.2], low: 10.2, high: 11.2 },
  ridge: "v",
};

const HILL_HOUSE: Pavilion = {
  u: [-27.75, -15.95],
  v: [-12.2, -0.4],
  eave: 8,
  cap: { u: [-23.95, -19.6], v: [-8.6, -4.15], low: 10.3, high: 11.5 },
  ridge: "u",
};

const NORTH_HOUSE: Pavilion = {
  u: [16.9, 24.3],
  v: [-15.5, -7.45],
  eave: 7.9,
  cap: { u: [19.1, 22.3], v: [-13.15, -9.4], low: 9.4, high: 10.25 },
  ridge: "v",
};

const HALL: Place[] = [
  [-15.7, -19.3],
  [5.6, -2.85],
];

/** A tiled slope: its eave's two ends, then its top's, with lines of tiles. */
function slope(b: ModelBuilder, corners: Vec[], courses: number) {
  b.use(TILES);
  sheet(b, corners);
  b.use(COURSE);
  const [p, q] = corners;
  const r = corners[2];
  const s = corners[3] ?? r;

  const mix = (from: Vec, to: Vec, t: number): Vec => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t + 0.02,
    from[2] + (to[2] - from[2]) * t,
  ];

  for (let i = 1; i < courses; i++) {
    const [t, w] = [i / courses, (i + 0.22) / courses];
    sheet(b, [mix(p, s, t), mix(q, r, t), mix(q, r, w), mix(p, s, w)]);
  }
}

/** The four corners of a rectangle, going round. */
const corners = ([s, n]: Span, [w, e]: Span, y: number): Vec[] => [
  at(s, w, y),
  at(s, e, y),
  at(n, e, y),
  at(n, w, y),
];

/** A hipped roof that ends in a gable at each end of a short ridge. */
function roof(b: ModelBuilder, { u, v, eave, cap, ridge }: Pavilion) {
  const low = corners(u, v, eave);
  const high = corners(cap.u, cap.v, cap.low);
  b.use(0x505050);
  sheet(b, corners(u, v, eave - 0.03), false);

  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    slope(b, [low[i], low[j], high[j], high[i]], 7);
    b.use(RIDGE);
    rod(b, low[i], high[i], 0.08);
    b.use(FRAME);
    rod(b, low[i], low[j], 0.09);
  }

  const along = ridge === "v" ? cap.v : cap.u;
  const across = ridge === "v" ? cap.u : cap.v;
  const middle = (across[0] + across[1]) / 2;

  /** `over` the ridge and `on` along it. */
  const spot = (over: number, on: number, y: number) =>
    ridge === "v" ? at(over, on, y) : at(on, over, y);

  const [from, to] = [along[0] - 0.15, along[1] + 0.15];

  for (const edge of across)
    slope(
      b,
      [
        spot(edge, from, cap.low),
        spot(edge, to, cap.low),
        spot(middle, to, cap.high),
        spot(middle, from, cap.high),
      ],
      3
    );

  b.use(RIDGE);
  rod(b, spot(middle, from, cap.high), spot(middle, to, cap.high), 0.09);

  for (const [end, way] of [
    [along[0], -1],
    [along[1], 1],
  ]) {
    b.use(GABLE);

    b.polygon(spot(middle, end - way, cap.low), [
      spot(across[0], end, cap.low),
      spot(across[1], end, cap.low),
      spot(middle, end, cap.high),
    ]);
    b.use(RIDGE);

    for (const edge of across)
      rod(
        b,
        spot(edge, end + way * 0.12, cap.low),
        spot(middle, end + way * 0.12, cap.high),
        0.06
      );

    // Its own battens.
    b.use(0x565656);
    const half = (across[1] - across[0]) / 2;

    for (let k = -3; k <= 3; k++) {
      const over = middle + (k * half) / 4;
      const top = cap.low + (cap.high - cap.low) * (1 - Math.abs(k) / 4);
      const out = end + way * 0.02;

      b.polygon(spot(over, end - way, cap.low), [
        spot(over - 0.03, out, cap.low),
        spot(over + 0.03, out, cap.low),
        spot(over + 0.03, out, top - 0.05),
        spot(over - 0.03, out, top - 0.05),
      ]);
    }
  }
}

/** Boards with a batten over each joint, and flat corners and a string. */
function boards(
  wall: Elevation,
  [low, high]: Span,
  { tone = BOARDS, string = true } = {}
) {
  const { b, length } = wall;
  b.use(tone * 0x010101);
  patch(wall, [0, length], [low, high], 0);
  b.use(Math.round(tone * 0.87) * 0x010101);
  const n = Math.round(length / 0.36);

  for (let i = 1; i < n; i++)
    patch(wall, around((length * i) / n, 0.03), [low, high], 0.02);

  b.use(TRIM);

  for (const u of [0.1, length - 0.1])
    patch(wall, around(u, 0.1), [low, high], 0.035);

  bar(wall, [0, length], [low, low + 0.16], 0.06, 0);

  if (string) bar(wall, [0, length], [STRING - 0.09, STRING + 0.09], 0.05, 0);
}

/** A hood on two struts, falling away from the wall. */
function hood(
  wall: Elevation,
  [l, r]: Span,
  y: number,
  out: number,
  tone: number
) {
  const { b } = wall;
  b.use(tone);
  const fall = out * 0.42;

  wall.moulding(
    [l, r],
    [
      [0, y - 0.07],
      [out, y - fall - 0.07],
      [out, y - fall],
      [0, y],
    ]
  );
  b.use(0x5e5e5e);

  for (const u of [l + 0.12, r - 0.12])
    rod(
      b,
      wall.at([u, y - fall - 0.45, 0.02]),
      wall.at([u, y - fall * 0.8 - 0.06, out * 0.8]),
      0.06
    );
}

/** Dark joinery in a pale surround. */
function window(
  wall: Elevation,
  { u, y }: Opening,
  seed: number,
  { frames = 1, shade = 0.75, tone = 0xa8a8a8 } = {}
) {
  const { b } = wall;
  const [l, r] = u;
  b.use(TRIM);
  patch(wall, [l - 0.16, r + 0.16], [y[0] - 0.16, y[1] + 0.1], 0.04);
  bar(wall, [l - 0.2, r + 0.2], [y[0] - 0.2, y[0] - 0.12], 0.12, 0);
  b.use(FRAME);
  patch(wall, [l - 0.06, r + 0.06], [y[0] - 0.06, y[1] + 0.06], 0.055);

  panes(wall, { u, y }, 0.07, {
    frames,
    rails: [y[1] - (y[1] - y[0]) * 0.27],
    frame: FRAME,
    wide: 0.08,
    lit: 0.45,
    glow: 0x96,
    tones: [0x3a, 0x46, 0x58],
    seed,
  });

  if (shade) hood(wall, [l - 0.3, r + 0.3], y[1] + 0.28, shade, tone);
}

/** A window in a box that stands out from the wall, with glass at its sides. */
function bay(
  wall: Elevation,
  u: Span,
  [low, high]: Span,
  out: number,
  seed: number,
  sill: number
) {
  const { b } = wall;
  b.use(0x747474);
  wall.block(u, [low, high], out);
  b.use(TRIM);
  wall.block([u[0] - 0.05, u[1] + 0.05], [sill - 0.12, sill], out + 0.07);
  b.use(FRAME);
  patch(wall, u, [sill, high], out + 0.01);

  panes(
    wall,
    { u: [u[0] + 0.1, u[1] - 0.1], y: [sill + 0.06, high - 0.08] },
    out + 0.03,
    {
      frames: 2,
      rails: [high - 0.45],
      frame: FRAME,
      wide: 0.08,
      lit: 0.6,
      glow: 0x96,
      tones: [0x46, 0x58],
      seed,
    }
  );
  b.use(0x484848);

  for (const [edge, way] of [
    [u[0], -1],
    [u[1], 1],
  ])
    wall.face(
      [
        [edge + way * 0.02, sill + 0.06, out * 0.25],
        [edge + way * 0.02, sill + 0.06, out - 0.08],
        [edge + way * 0.02, high - 0.08, out - 0.08],
        [edge + way * 0.02, high - 0.08, out * 0.25],
      ],
      [way, 0, 0]
    );
}

/** A pavilion's four walls, each with metres from its left end. */
function shell(
  b: ModelBuilder,
  { u, v, eave }: Pavilion,
  low: { n: number; e: number; s: number; w: number }
) {
  const [s, n] = [u[0] + OVER, u[1] - OVER];
  const [w, e] = [v[0] + OVER, v[1] - OVER];
  const north = side(b, [n, e], [n, w]);
  const east = side(b, [s, e], [n, e]);
  const south = side(b, [s, w], [s, e]);
  const west = side(b, [n, w], [s, w]);
  boards(north, [low.n, eave]);
  boards(east, [low.e, eave]);
  boards(south, [low.s, eave]);
  boards(west, [low.w, eave]);

  return {
    north,
    east,
    south,
    west,
    /** From the hill's metres to each wall's. */
    n: ([p, q]: Span): Span => [e - q, e - p],
    e: ([p, q]: Span): Span => [p - s, q - s],
    s: ([p, q]: Span): Span => [p - w, q - w],
    w: ([p, q]: Span): Span => [n - q, n - p],
  };
}

function eastHouse(b: ModelBuilder) {
  roof(b, EAST_HOUSE);
  const on = shell(b, EAST_HOUSE, { n: 1.4, e: -0.2, s: -0.4, w: 6 });

  window(on.east, { u: on.e([8.85, 9.95]), y: [6, 7.4] }, 1);
  window(on.east, { u: on.e([11.45, 12.55]), y: [6, 7.4] }, 2);
  bay(on.east, on.e([13.9, 16.5]), [4.75, 7.35], 0.75, 3, 5.15);
  hood(on.east, on.e([13.75, 16.65]), 7.75, 1.05, 0xa8a8a8);
  window(on.east, { u: on.e([10.4, 11.6]), y: [1.5, 3.4] }, 4, {
    shade: 0.95,
    tone: 0x7a7a7a,
  });
  window(on.east, { u: on.e([14.6, 15.9]), y: [1.5, 3.4] }, 5, {
    shade: 0.95,
    tone: 0x7a7a7a,
  });

  window(on.north, { u: on.n([6.5, 7.6]), y: [5.95, 7.4] }, 6);

  for (const [i, v] of [
    [6.5, 7.6],
    [2.5, 3.6],
    [-2.7, -1.7],
  ].entries())
    window(on.north, { u: on.n([v[0], v[1]]), y: [2.2, 3.7] }, 7 + i, {
      shade: 0.95,
      tone: 0x7a7a7a,
    });

  // The bridge's door, in a glazed porch with a glass roof.
  const porch = on.n([-0.6, 2]);
  const { north } = on;
  b.use(TRIM);
  north.block(porch, [4.4, 7.35], 0.5);
  b.use(FRAME);
  patch(north, [porch[0] + 0.15, porch[1] - 0.15], [4.6, 7.2], 0.52);
  b.use(0x484848, 0x4a4a4a);

  for (const u of [
    [porch[0] + 0.22, porch[0] + 0.72],
    [porch[1] - 0.72, porch[1] - 0.22],
  ] satisfies Span[])
    patch(north, u, [4.68, 7.1], 0.54);

  b.use(0x747474);
  patch(north, [porch[0] + 0.8, porch[1] - 0.8], [4.62, 6.6], 0.54);
  b.use(0x484848, 0x4a4a4a);
  patch(north, [porch[0] + 0.8, porch[1] - 0.8], [6.68, 7.1], 0.54);
  hood(north, [porch[0] - 0.1, porch[1] + 0.1], 7.85, 0.95, 0xb4b4b4);

  window(on.south, { u: on.s([-0.6, 1.7]), y: [5.95, 7.1] }, 11, {
    frames: 2,
    shade: 0.7,
    tone: 0x5a5a5a,
  });
  window(on.south, { u: on.s([7, 7.65]), y: [6.2, 7.5] }, 12, {
    frames: 0,
    shade: 0,
  });
  window(on.south, { u: on.s([-0.7, 1.7]), y: [0, 2.5] }, 13, { frames: 3 });
}

function southHouse(b: ModelBuilder) {
  roof(b, SOUTH_HOUSE);
  const on = shell(b, SOUTH_HOUSE, { n: -0.4, e: 1.35, s: 1.35, w: 1 });

  for (const [i, u] of [
    [-20.9, -19.7],
    [-16.6, -15.4],
  ].entries()) {
    window(on.east, { u: on.e([u[0], u[1]]), y: [6.05, 7.3] }, 20 + i);
    const box = on.e([u[0] - 2.3 + i * 1.5, u[1] - 0.9 + i * 1.5]);
    bay(on.east, box, [1.85, 4], 1.3, 23 + i, 2.55);
    hood(on.east, [box[0] - 0.12, box[1] + 0.12], 4.75, 1.75, 0x5a5a5a);
  }

  window(on.north, { u: on.n([10.4, 11.6]), y: [6.05, 7.3] }, 26);
  window(on.north, { u: on.n([3.7, 4.9]), y: [6.05, 7.3] }, 27);
  window(on.north, { u: on.n([9.9, 12.1]), y: [1.7, 3.8] }, 28, {
    frames: 2,
    shade: 1,
    tone: 0x8a8a8a,
  });
  window(on.south, { u: on.s([10.2, 11.5]), y: [6.2, 7.5] }, 29);
  window(on.south, { u: on.s([10, 12.2]), y: [2.2, 3.9] }, 30, {
    frames: 2,
    shade: 1.1,
    tone: 0x8a8a8a,
  });
  window(on.south, { u: on.s([5, 6.2]), y: [6.2, 7.5] }, 31);

  // What it stands on, a little in from the boards.
  b.use(CONCRETE);
  block(b, [-23.7, -14.2], [3.4, 12.8], [-11, 1.35]);
  b.use(0x626262);
  const base = side(b, [-23.7, 12.8], [-14.2, 12.8]);
  patch(base, [0.8, 5.6], [-3.2, 0.7], 0.03);
  b.use(FRAME);
  patch(base, [6.6, 7.6], [-1.2, -0.3], 0.04);
}

function hillHouses(b: ModelBuilder) {
  roof(b, HILL_HOUSE);
  const south = shell(b, HILL_HOUSE, { n: 4, e: -0.5, s: -0.5, w: 2 });
  window(south.south, { u: south.s([-3.6, -2.4]), y: [6.05, 7.3] }, 40);
  window(south.south, { u: south.s([-9.4, -8.2]), y: [6.05, 7.3] }, 41);
  window(south.south, { u: south.s([-3.9, -2.1]), y: [2.3, 3.9] }, 42, {
    frames: 2,
    shade: 1,
  });

  roof(b, NORTH_HOUSE);
  const north = shell(b, NORTH_HOUSE, { n: 3.5, e: 2.5, s: 3, w: 3 });
  window(north.north, { u: north.n([-12, -10.8]), y: [6.05, 7.2] }, 44);
  window(north.east, { u: north.e([19.9, 21.2]), y: [6.05, 7.2] }, 45);
}

/** The concert room: grey boards, a tiled skirt, and a flat white top. */
function hall(b: ModelBuilder) {
  const [[s, w], [n, e]] = HALL;
  const eave = 9.1;
  const low = corners([s, n], [w, e], eave);
  const high = corners([-12.6, 2.6], [-16.2, -5.75], 11.25);
  b.use(0x505050);
  sheet(b, corners([s, n], [w, e], eave - 0.03), false);

  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    slope(b, [low[i], low[j], high[j], high[i]], 8);
    b.use(RIDGE);
    rod(b, low[i], high[i], 0.08);
    rod(b, high[i], high[j], 0.1);
    b.use(FRAME);
    rod(b, low[i], low[j], 0.09);
  }

  b.use(FLAT);
  sheet(b, corners([-12.55, 2.55], [-16.15, -5.8], 11.18));
  b.use(0xaaaaaa);

  for (const [u, v] of [
    [-11.2, -11],
    [1.2, -11],
  ])
    block(b, around(u, 0.4), around(v, 0.45), [11.1, 11.65]);

  const walls = [
    side(b, [s + OVER, e - OVER], [n - OVER, e - OVER]),
    side(b, [n - OVER, e - OVER], [n - OVER, w + OVER]),
    side(b, [n - OVER, w + OVER], [s + OVER, w + OVER]),
    side(b, [s + OVER, w + OVER], [s + OVER, e - OVER]),
  ];

  for (const [i, wall] of walls.entries())
    boards(wall, [i ? 3 : -0.4, eave], { tone: 0xa8, string: false });

  const [court] = walls;
  const from = s + OVER;

  for (const [i, u] of [-7, -4.6, -2.2, 0.2].entries())
    window(court, { u: [u - from, u + 0.85 - from], y: [6.3, 7.3] }, 50 + i, {
      frames: 0,
      shade: 0.6,
      tone: 0xb8b8b8,
    });

  // The court's covered way: a pent roof on posts, open to the paving.
  const [near, out] = [e - OVER, e - OVER + 1.9];
  const [left, right] = [-14, 4.2];

  slope(
    b,
    [
      at(left, out, 3.05),
      at(right, out, 3.05),
      at(right, near, 4.25),
      at(left, near, 4.25),
    ],
    4
  );
  b.use(0x505050);
  sheet(
    b,
    [
      at(left, out, 3),
      at(right, out, 3),
      at(right, near, 4.2),
      at(left, near, 4.2),
    ],
    false
  );
  b.use(FRAME);
  rod(b, at(left, out, 3.03), at(right, out, 3.03), 0.1);

  for (let u = left + 0.2; u < right; u += 2.55)
    rod(b, at(u, out - 0.12, -0.4), at(u, out - 0.12, 3), 0.13);

  // Glazed doors behind it, one of them bright at night.
  for (const [i, u] of [-11, -5.9, -0.8, 2].entries()) {
    b.use(FRAME);
    patch(court, [u - from - 0.06, u - from + 1.66], [-0.3, 2.2], 0.03);

    panes(court, { u: [u - from, u - from + 1.6], y: [-0.25, 2.1] }, 0.05, {
      frames: 1,
      frame: FRAME,
      lit: 0.6,
      glow: 0x8c,
      seed: 60 + i,
    });
  }

  b.use(0x767676);
  patch(court, [0, court.length], [-0.4, 0.5], 0.025);
}

/** The low roofs that join them: flat and white, or a pair of tiled slopes. */
function links(b: ModelBuilder) {
  const flat: Place[] = [
    [17.7, -7.6],
    [16.9, -14.4],
    [14.7, -16.5],
    [12.5, -14.1],
    [5.2, -14.2],
    [5.2, -4.9],
    [17.7, -4.8],
  ];

  b.use(FLAT);

  // In two parts, so that each is convex.
  for (const part of [
    [0, 1, 2, 3, 6],
    [3, 4, 5, 6],
  ])
    sheet(
      b,
      part.map((k) => at(...flat[k], 7.6))
    );

  for (const [i, j] of [
    [6, 0],
    [1, 2],
    [2, 3],
    [3, 4],
  ]) {
    const wall = side(b, flat[i], flat[j]);
    boards(wall, [2.5, 7.35], { string: false });
    b.use(TRIM);
    bar(wall, [-0.05, wall.length + 0.05], [7.3, 7.64], 0.09, -0.15);

    if (wall.length < 2) continue;

    window(wall, { u: around(wall.length / 2, 0.75), y: [5.7, 6.8] }, 70 + i, {
      frames: 2,
      shade: 0,
    });
  }

  for (const v of [-9.9, -7.5, -5.2]) {
    b.use(0x8a8a8a);
    block(b, [12.7, 13.4], around(v, 0.4), [7.55, 7.78]);
    b.use(0x3e3e3e, 0x303030);
    deck(b, [12.8, 13.3], around(v, 0.3), 7.79);
  }

  slope(
    b,
    [at(11.4, -10.6, 7.65), at(11.4, -4.6, 7.65), at(6.4, -4.6, 9.2)],
    4
  );
  slope(b, [at(5, -10.6, 7.65), at(11.4, -10.6, 7.65), at(6.4, -4.6, 9.2)], 4);

  // The porch at the top of the hill's path.
  b.use(0x747474);
  block(b, [7.8, 11.3], [-18, -14.2], [2, 4.5]);
  b.use(TILES);
  block(b, [7.6, 11.5], [-18.3, -14.2], [4.5, 4.68]);

  // Between the two southern houses, and the passage from them to the court.
  const [w, e] = [-1.3, 3.1];
  b.use(BOARDS * 0x010101);
  block(b, [-27, -13], [w, e], [-1, 6.5]);
  slope(
    b,
    [
      at(-27.5, w, 6.5),
      at(-27.5, e, 6.5),
      at(-24.2, e, 7.75),
      at(-24.2, w, 7.75),
    ],
    4
  );
  slope(
    b,
    [
      at(-13, w, 6.45),
      at(-13, e, 6.45),
      at(-21.5, e, 7.75),
      at(-21.5, w, 7.75),
    ],
    8
  );
  b.use(FLAT);
  block(b, [-24.2, -21.5], [w, e], [6.5, 7.8]);
  const gap = side(b, [-27, w], [-27, e]);
  window(gap, { u: [1.4, 3], y: [3.6, 5.4] }, 78, { shade: 0 });
  const end = side(b, [-13, e], [-13, w]);
  b.use(FRAME);
  patch(end, [0.5, 3.9], [3, 5.6], 0.03);

  panes(end, { u: [0.6, 3.8], y: [3.1, 5.5] }, 0.05, {
    frames: 3,
    frame: FRAME,
    lit: 1,
    glow: 0x80,
    seed: 79,
  });
}

/** The five-sided room in the court, with glass at its roof's middle. */
function garden(b: ModelBuilder) {
  const eave: Place[] = [
    [-14.1, 0.4],
    [-9.7, 0.4],
    [-6.9, 3.3],
    [-10, 6.3],
    [-13.9, 6.3],
  ];

  const [south, north] = [at(-13.9, 3.3, 4.4), at(-9.9, 3.3, 4.4)];
  const edge = eave.map(([u, v]) => at(u, v, 2.65));

  slope(b, [edge[0], edge[1], north, south], 5);
  slope(b, [edge[1], edge[2], north], 5);
  slope(b, [edge[2], edge[3], north], 5);
  slope(b, [edge[3], edge[4], south, north], 5);
  b.use(0x505050);
  sheet(
    b,
    eave.map(([u, v]) => at(u, v, 2.62)),
    false
  );
  b.use(RIDGE);
  rod(b, south, north, 0.09);

  for (const k of [1, 2, 3]) rod(b, edge[k], north, 0.07);

  for (const [low, way] of [
    [0.75, -1],
    [5.9, 1],
  ]) {
    const y = 2.65 + 1.75 * (0.35 / 2.95);

    const pane = (u: number, t: number): Vec =>
      at(u, low + (3.3 + way * 0.12 - low) * t, y + (4.36 - y) * t + 0.06);

    b.use(0x404040, 0x3a3a3a);
    sheet(b, [pane(-12.1, 0), pane(-10.1, 0), pane(-10.1, 1), pane(-12.1, 1)]);
    b.use(0x8a8a8a);

    for (const u of [-12.1, -11.43, -10.77, -10.1])
      rod(b, pane(u, 0), pane(u, 1), 0.05);
  }

  // Brick below, a pale rail, then glass behind close dark posts.
  const inside: Place[] = [
    [-13.9, 0.85],
    [-9.9, 0.85],
    [-7.5, 3.3],
    [-10.15, 5.85],
    [-13.9, 5.85],
  ];

  for (let i = 1; i < inside.length; i++) {
    const wall = side(b, inside[i], inside[i - 1]);
    const whole: Span = [0, wall.length];
    b.use(0x7a7a7a);
    patch(wall, whole, [-0.5, 0.65], 0);
    b.use(0xb0b0b0);
    bar(wall, whole, [0.65, 1.15], 0.06, 0);

    panes(wall, { u: whole, y: [1.15, 2.62] }, 0, {
      frames: Math.round(wall.length / 0.42),
      rails: [2.2],
      frame: 0x4a4a4a,
      wide: 0.1,
      lit: 1,
      glow: 0x70,
      seed: 90 + i,
    });
  }
}

/** The covered corner by the road, its roof on close timber battens. */
function verandah(b: ModelBuilder) {
  const low = 2.7;
  const [s, n, w, e] = [3.8, 9.8, 4.7, 11.3];
  const [wallU, wallV] = [5.9 + OVER, 9.2 - OVER];
  const corner = at(wallU, wallV, 4.05);

  slope(b, [at(s, w, low), at(s, e, low), corner, at(wallU, w, 4.05)], 4);
  slope(b, [at(s, e, low), at(n, e, low), at(n - 1.9, wallV, 4.05), corner], 4);
  slope(b, [at(n, e, low), at(n, wallV, low), at(n - 1.9, wallV, 4.05)], 4);
  b.use(RIDGE);
  rod(b, at(s, e, low), corner, 0.08);
  rod(b, at(n, e, low), at(n - 1.9, wallV, 4.05), 0.08);
  b.use(0x505050);
  deck(b, [s, n], [wallV, e], low - 0.03, false);
  deck(b, [s, wallU], [w, wallV], low - 0.03, false);

  const [ps, pn, pe] = [s + 0.55, n - 0.55, e - 0.55];

  for (const wall of [
    side(b, [ps, pe], [pn, pe]),
    side(b, [ps, w + 0.3], [ps, pe]),
    side(b, [pn, pe], [pn, wallV]),
  ]) {
    b.use(0x3e3e3e);
    bar(wall, [0, wall.length], [2.45, 2.7], 0.05, -0.1);
    b.use(0x767676);
    bar(wall, [0, wall.length], [0.75, 0.9], 0.05, -0.08);
    const count = Math.round(wall.length / 0.32);

    for (let i = 0; i <= count; i++) {
      const u = 0.06 + ((wall.length - 0.12) * i) / count;
      b.use(i % 6 ? 0x4c4c4c : 0x7e7e7e);
      wall.block(
        around(u, i % 6 ? 0.03 : 0.07),
        [-0.2, 2.5],
        0.04,
        -0.04,
        "upright"
      );
    }
  }
}

/** The court's deck, and the dark concrete that holds it over the road. */
function court(b: ModelBuilder) {
  const top = 0.02;

  const line: Place[] = [
    [-13.2, 8.95],
    [-9.7, 9.1],
    [-7.9, 10.9],
    [-5, 8.8],
    [3.6, 8.9],
    [3.6, 11.4],
    [10, 11.4],
    [10, 10.3],
    [14.2, 10.3],
  ];

  b.use(0x868686);
  deck(b, [-14, 6.8], [-3.7, 8.9], top);
  deck(b, [3.6, 10], [8.3, 11.3], top);
  deck(b, [10, 14.2], [8.3, 10.2], top);
  sheet(b, [at(-9.7, 8.9, top), at(-5, 8.8, top), at(-7.9, 10.9, top)]);

  // Bricks, with a darker line of them now and then each way.
  b.use(0x808080);

  for (let u = -13; u < 6.4; u += 2.4)
    deck(b, [u, u + 0.09], [-3.7, 8.7], top + 0.012);

  for (let v = -2.6; v < 8.6; v += 2.4)
    deck(b, [-13.9, 6.7], [v, v + 0.09], top + 0.014);

  for (let i = 1; i < line.length; i++) {
    const wall = side(b, line[i - 1], line[i]);
    b.use(CONCRETE);
    bar(wall, [0, wall.length], [-1.75, 0.3], 0, -0.3);
    b.use(0x666666);
    bar(wall, [0, wall.length], [0.24, 0.32], 0.03, -0.33);
  }

  b.use(0x464646);
  deck(b, [-13.2, 14.2], [6, 8.9], -1.75, false);
  deck(b, [3.6, 10], [8.9, 11.4], -1.75, false);

  // The way in below it.
  const back = side(b, [-14.2, 7.9], [15, 7.9]);
  b.use(0x4e4e4e);
  patch(back, [0, back.length], [-10, -1.7], 0);

  for (const [i, u] of [12.4, 18.3, 23.2].entries()) {
    b.use(0x3e3e3e);
    patch(back, [u - 0.08, u + 2.08], [-4.3, -2.3], 0.03);

    panes(back, { u: [u, u + 2], y: [-4.2, -2.4] }, 0.05, {
      frames: 2,
      frame: 0x3e3e3e,
      lit: 0.7,
      glow: 0x90,
      seed: 110 + i,
    });
  }

  b.use(0x6c6c6c);
  patch(back, [21, 22], [-6, -2.4], 0.04);
  b.use(0x808080, 0xffffff);
  patch(back, [21.35, 21.65], [-2.2, -2.08], 0.05);

  // Piers: one's a broad pale one with sloping sides.
  b.use(0x828282);
  const front = side(b, [-14.2, 8.5], [15, 8.5]);
  front.shape(
    [
      [13.4, -10],
      [17.6, -10],
      [16.4, -1.75],
      [13.9, -1.75],
    ],
    0.3,
    -0.6
  );
  b.use(CONCRETE);

  for (const [u, v] of [
    [3.9, 10.9],
    [9.7, 10.9],
    [-4.9, 8.4],
  ])
    block(b, around(u, 0.25), around(v, 0.25), [-10, -1.7]);

  // Planters along the edge, and the rooflight that was added since.
  b.use(0x606060);
  block(b, [-4.8, 3.4], [7.2, 8.6], [top, 0.5]);
  b.use(0x4e4e4e);
  deck(b, [-4.7, 3.3], [7.3, 8.5], 0.51);
  b.use(0x7a7a7a);
  block(b, [-7.7, -2.9], [0.6, 3.1], [top, 0.5]);
  b.use(0x3c3c3c, 0x484848);
  deck(b, [-7.5, -3.1], [0.8, 2.9], 0.52);
  b.use(0x7a7a7a);

  for (let u = -6.62; u < -3.4; u += 0.88)
    deck(b, around(u, 0.04), [0.8, 2.9], 0.54);
}

/** The wall by the road with the school's name on it. */
function nameWall(b: ModelBuilder) {
  b.use(CONCRETE);
  block(b, [14.2, 18.3], [10.1, 10.6], [-7, 1]);
  block(b, [17.9, 18.3], [8.6, 10.1], [-7, 1]);
  b.use(0x666666);
  block(b, [14.1, 18.4], [10.02, 10.68], [1, 1.08]);
  const wall = side(b, [14.2, 10.6], [18.3, 10.6]);
  b.use(0x484848);
  wall.block([1.3, 2.9], [-1.9, 0.15], 0.06);
  b.use(0x909090);
  bar(wall, [1.3, 2.9], [0.06, 0.15], 0.08, 0.05);
  b.use(0xc4c4c4, 0x303030);

  const size = 0.15;

  for (const [i, line] of [
    "Te Kōkī",
    "New Zealand",
    "School of Music",
  ].entries())
    wall.letters(
      line,
      [1.42 + (widthOf(line) * size) / 2, -0.3 - i * 0.26, 0.075],
      size,
      { flat: true }
    );
}

/** The footbridge from the garden to the upper floor. */
function bridge(b: ModelBuilder) {
  const [from, to] = [17.8, 25.6];
  b.use(0x868686);
  block(b, [from, to], [-1, 1.1], [4.3, 4.52]);

  for (const v of [-1, 1.1]) {
    b.use(0x767676);
    block(b, [from, to], around(v, 0.05), [4.35, 5.35]);
    b.use(0x8e8e8e);
    block(b, [from, to], around(v, 0.09), [5.35, 5.43]);

    b.use(0x5e5e5e);

    for (const u of [18.4, 21.4, 24.4])
      block(b, around(u, 0.09), around(v * 0.9, 0.09), [-4, 4.4]);
  }
}

function build() {
  const b = new ModelBuilder();
  eastHouse(b);
  southHouse(b);
  hillHouses(b);
  hall(b);
  links(b);
  garden(b);
  verandah(b);
  court(b);
  nameWall(b);
  bridge(b);

  return { solid: b.build() };
}

export const schoolOfMusic: Civic = {
  id: "school-of-music",
  name: "New Zealand School of Music",
  osm: 252032262,
  site: [1747958.8, 5427397.1, 95.3],
  instead: "building",
  create: build,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { Elevation, type Span } from "./elevation";
import { panes } from "./kelburnScience";
import { rail, seams } from "./kelburnQuad";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { Panes } from "./quayParts";
import type { Look } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Te Huinga Tauira, Victoria University's Student Union, in three parts: the
// hall of 1961 with its long window over the city, the Memorial Theatre's wing
// beside it with white ledges, and what was added between them and the plaza in
// 1991, a steel and glass atrium and a great white roof like a butterfly's
// wings on raking props, that you go in under.
//
// The front on the plaza is off a photo of 2014 on Wikimedia Commons
// (Ballofstring). The roofs, the atrium's steel, the windows down the hill and
// the timber deck by the Adam Art Gallery were measured off the council's
// textured model (2022), whose block is solid under the wings, so that part of
// it is left out.
//
// Guessed: what's inside the way in, the windows behind the trees and the
// creeper, and the foot of the hall. The signs on the two dark boxes either
// side of the doors are businesses', so they're blank.

const WHITE = 0xc4c4c4;
const ROOF = 0xb4b4b4;
const PALE = 0x9e9e9e;
const SPANDREL = 0x8a8a8a;
const NAVY = 0x424242;
const STEEL = 0x6c6c6c;
const LATTICE = 0xbababa;

const CLEAR: Look = { tone: 0.04, day: 0.42, night: 0.07, mesh: 0 };

const FACE = 0.06;

/** The butterfly roof's corners: the valley, and the edge of each wing. */
const VALLEY: readonly [Vec, Vec] = [
  [-27.28, 13.98, 14.67],
  [4.4, 11.45, 2.6],
];

const NORTH_WING: readonly [Vec, Vec] = [
  [-31.25, 15.92, 9.4],
  [5.4, 12.8, -0.92],
];

const SOUTH_WING: readonly [Vec, Vec] = [
  [-26.82, 16.92, 21.45],
  [2.4, 14.65, 8.12],
];

const THICK = 0.34;

const between = (p: Vec, q: Vec, share: number): Vec => [
  p[0] + (q[0] - p[0]) * share,
  p[1] + (q[1] - p[1]) * share,
  p[2] + (q[2] - p[2]) * share,
];

const lower = ([x, y, z]: Vec, by: number): Vec => [x, y - by, z];

/** How high a flat piece of roof with three corners is over a place. */
function planeAt([p, q, r]: readonly [Vec, Vec, Vec], [x, z]: Place) {
  const [ux, uy, uz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const [vx, vy, vz] = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
  const area = ux * vz - uz * vx || 1;
  const s = ((x - p[0]) * vz - (z - p[2]) * vx) / area;
  const t = (ux * (z - p[2]) - uz * (x - p[0])) / area;

  return p[1] + s * uy + t * vy;
}

/** Which wing a place is under, by the side of the valley it's on. */
const wingOver = ([x, z]: Place) => {
  const [p, q] = VALLEY;
  const line = p[2] + ((q[2] - p[2]) * (x - p[0])) / (q[0] - p[0]);

  return z < line ? NORTH_WING : SOUTH_WING;
};

/** The underside of the butterfly roof over a place. */
const under = (place: Place) =>
  planeAt([VALLEY[0], VALLEY[1], wingOver(place)[0]], place) - THICK;

function butterfly(b: ModelBuilder) {
  const [v0, v1] = VALLEY;

  for (const [e0, e1] of [NORTH_WING, SOUTH_WING]) {
    b.use(ROOF);
    const top = [v0, v1, e1, e0].map((p) => lower(p, -0.06));
    sheet(b, [top[0], top[1], top[3]]);
    sheet(b, [top[1], top[2], top[3]]);
    b.use(0xb0b0b0, 0x2c2c2c);
    const foot = [v0, v1, e1, e0].map((p) => lower(p, THICK));
    sheet(b, [foot[0], foot[1], foot[3]], false);
    sheet(b, [foot[1], foot[2], foot[3]], false);

    // Its white edges.
    b.use(WHITE);
    const middle = between(between(v0, v1, 0.5), between(e0, e1, 0.5), 0.5);

    for (const i of [1, 2, 3]) {
      const j = (i + 1) % 4;
      b.polygon(middle, [foot[i], foot[j], top[j], top[i]]);
    }

    // Joints between the sheets, square to the valley.
    b.use(0xa6a6a6);

    for (let k = 1; k < 9; k++)
      rod(
        b,
        lower(between(v0, v1, k / 9), -0.08),
        lower(between(e0, e1, k / 9), -0.08),
        0.03
      );
  }

  b.use(0x8a8a8a);
  rod(b, lower(between(v0, v1, 0.02), -0.05), lower(v1, -0.05), 0.09);
}

/** The steel that holds up its front: two posts, each with an arm to a wing. */
function props(b: ModelBuilder) {
  for (const share of [0.045, 0.175]) {
    const head = lower(between(...VALLEY, share), THICK + 0.3);
    b.use(STEEL);

    for (const wing of [NORTH_WING, SOUTH_WING]) {
      const tip = lower(between(...wing, share + 0.01), THICK + 0.12);
      rod(b, head, between(head, tip, 0.93), 0.13);
      rod(b, lower(head, 1.5), lower(between(head, tip, 0.36), 0.05), 0.08);
    }

    rod(b, [head[0], 8.6, head[2]], head, 0.15);
    b.use(0x949494);
    b.sides = 10;
    b.cylinder([head[0], 6.9, head[2]], [head[0], 8.75, head[2]], 0.27);
    b.sides = 8;
  }
}

/** A frame of steel over glass whose head slopes: bars up it and across. */
function lattice(
  wall: Elevation,
  foot: number,
  top: (along: number) => number,
  { every = 1, wide = 0.07, v = 0.05 } = {}
) {
  const { length } = wall;
  const across = Math.max(1, Math.round(length / every));

  for (let i = 0; i <= across; i++) {
    const u = ((length - wide) * i) / across;
    const head = Math.min(top(u), top(u + wide));

    if (head > foot) patch(wall, [u, u + wide], [foot, head], v);
  }

  const peak = Math.max(top(0), top(length / 2), top(length));

  for (let y = foot; y < peak - 0.2; y += every) {
    // It stops where the slope comes down to it.
    const spots = Array.from({ length: 41 }, (_, i) => (length * i) / 40);
    const over = spots.filter((u) => top(u) > y + wide);
    const [first, last] = [over[0], over[over.length - 1]];

    if (over.length > 1) patch(wall, [first, last], [y, y + wide], v);
  }
}

/** The way in, set back under the wings between two dark boxes. */
function wayIn(b: ModelBuilder, glass: Panes) {
  const plaza = 7.72;

  const line: readonly Place[] = [
    [-25.1, 9.4],
    [-20.7, 10.6],
    [-19.95, 11.88],
    [-17.75, 15.75],
  ];

  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);
    const { length } = wall;

    const top = (u: number) => {
      const [x, z] = wall.place(u, 0);

      return under([x, z]) + 0.02;
    };

    glass.sheet(
      [
        wall.at([0, plaza, 0]),
        wall.at([length, plaza, 0]),
        wall.at([length, top(length), 0]),
        wall.at([0, top(0), 0]),
      ],
      [
        wall.at([0, 0, 1])[0] - line[i - 1][0],
        0,
        wall.at([0, 0, 1])[2] - line[i - 1][1],
      ],
      1,
      1,
      CLEAR
    );

    b.use(0x747474);
    lattice(wall, plaza, top, { every: 1.08, v: 0.05 });
  }

  // The doors, darker, with a blank board over them.
  const front = new Elevation(b, line[2], line[3]);
  b.use(0x3c3c3c);

  for (const u of [0.5, 1.6, 2.7, 3.8])
    front.block(around(u, 0.05), [plaza, 10.1], 0.12, 0, "upright");

  bar(front, [0.4, 3.9], [10, 10.2], 0.12);
  front.block([0.7, 3.1], [10.6, 11.7], 0.16);

  // The room behind: a floor, walls, lamps and a stair.
  const north: readonly [Place, Place] = [
    [-20.4, 7.95],
    [-8.5, 4.6],
  ];

  const south: readonly [Place, Place] = [
    [-8.5, 11.7],
    [-19, 16.3],
  ];

  b.use(0x6e6e6e, 0x343434);
  sheet(b, [
    [-26, plaza - 0.02, 9.4],
    [-20.4, plaza - 0.02, 7.9],
    [-8.5, plaza - 0.02, 4.6],
    [-8.5, plaza - 0.02, 11.7],
    [-19, plaza - 0.02, 16.3],
  ]);

  const walls = [
    [north[1], south[0]],
    [south[0], south[1]],
    [north[0], north[1]],
  ] as const;

  walls.forEach(([p, q], i) => {
    // These face in, so their ends go the other way round.
    const wall = i === 2 ? new Elevation(b, p, q) : new Elevation(b, q, p);
    b.use(0x9a9a9a, 0x5a5a5a);
    patch(wall, [0, wall.length], [plaza, 12.6], -0.02);
    b.use(0x5c5c5c, 0x202020);
    patch(wall, [0, wall.length], [10.4, 10.9], 0.04);
  });

  b.use(0x808080, 0xffffff);

  for (const [x, z] of [
    [-17.5, 9.2],
    [-14.5, 11.6],
    [-12, 7.6],
    [-15.8, 13.2],
  ])
    sheet(
      b,
      [
        [x - 0.5, 11.9, z - 0.1],
        [x + 0.5, 11.9, z - 0.4],
        [x + 0.5, 11.9, z - 0.2],
        [x - 0.5, 11.9, z + 0.1],
      ],
      false
    );
}

/** The two dark boxes on the plaza, left and right of the doors. */
function boxes(b: ModelBuilder) {
  const left = new Elevation(b, [-28.62, 3.8], [-25.9, 9.5]);
  const leftSide = new Elevation(b, [-25.9, 9.5], [-20.4, 7.95]);
  const right = new Elevation(b, [-21.3, 17.3], [-18.1, 21.9]);
  const rightSide = new Elevation(b, [-17.6, 15.65], [-21.3, 17.3]);
  const rightEnd = new Elevation(b, [-18.1, 21.9], [-15.6, 21]);

  for (const [wall, top] of [
    [left, 13.9],
    [leftSide, 13.25],
    [right, 14.65],
    [rightSide, 14.65],
    [rightEnd, 14.68],
  ] as const) {
    const whole: Span = [-0.05, wall.length + 0.05];
    b.use(NAVY);
    patch(wall, whole, [6.4, top], FACE);
    b.use(0x565656);
    bar(wall, whole, [top - 0.06, top + 0.1], FACE + 0.08, -0.2);
  }

  // Posts down the sharp corners, where two walls would gape.
  b.use(NAVY);

  for (const [x, z, top, thick] of [
    [-21.27, 17.3, 14.6, 0.14],
    [-25.9, 9.5, 13.2, 0.12],
    [-14.6, 23.92, 14.75, 0.1],
  ])
    rod(b, [x, 6.4, z], [x, top, z], thick);

  // The box on the right has one square window; the left a band and a shopfront.
  b.use(0x5c5c5c);
  right.block([1.75, 4.35], [9.6, 12.35], FACE + 0.1, FACE);
  panes(right, { u: [1.9, 4.2], y: [9.75, 12.2] }, FACE + 0.12, {
    frames: 1,
    rails: [10.95],
    frame: 0x9a9a9a,
    wide: 0.07,
    lit: 1,
    seed: 3,
  });

  b.use(0x5c5c5c);
  left.block([1.1, 2.7], [11.6, 12.75], FACE + 0.08, FACE);
  panes(left, { u: [1.2, 2.6], y: [11.7, 12.65] }, FACE + 0.1, {
    frames: 0,
    lit: 0,
    seed: 4,
  });
  b.use(0x808080);
  left.block([0.2, 6.2], [10.75, 11.25], FACE + 0.12, FACE);
  panes(left, { u: [0.4, 2.6], y: [7.9, 10.3] }, FACE + 0.06, {
    frames: 3,
    rails: [8.6],
    lit: 1,
    glow: 0x68,
    seed: 6,
  });
  b.use(0x5a5a5a);
  left.block([3.5, 6], [9.95, 10.12], 0.8, FACE);
  left.block([3.9, 5.5], [7.6, 9.8], FACE + 0.1, FACE);

  // Doors in the side of the right-hand one, by the way in.
  panes(rightSide, { u: [0.6, 2], y: [7.7, 10] }, FACE + 0.04, {
    frames: 1,
    lit: 1,
    glow: 0x80,
    seed: 9,
  });

  // Next to it, glass in a steel frame under a wing of its own.
  for (const [p, q] of [
    [
      [-15.6, 21],
      [-14.6, 23.9],
    ],
    [
      [-14.55, 23.95],
      [-13.9, 26.1],
    ],
    [
      [-13.9, 26.1],
      [-7.4, 23.8],
    ],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, p, q);
    const { length } = wall;
    const foot = length > 6 ? 5 : 6.4;

    panes(wall, { u: [0, length], y: [foot, 13.6] }, FACE, {
      rooms: Math.max(1, Math.round(length / 2)),
      frames: 0,
      lit: 0.6,
      glow: 0x74,
      seed: 21 + length,
    });
    b.use(0x7e7e7e);
    lattice(wall, foot, () => 13.6, { every: 1.06, v: FACE + 0.05 });
    b.use(NAVY);
    patch(wall, [0, length], [13.6, 14.8], FACE);

    if (length > 6) patch(wall, [0, length], [-1, foot], FACE);
  }

  const wing: readonly Vec[] = [
    [-10, 16.05, 25.4],
    [-11.4, 15.25, 21.5],
    [-16.4, 16.15, 22.9],
    [-15.45, 17.28, 28.55],
  ];

  b.use(ROOF);
  sheet(b, [wing[0], wing[1], wing[2]]);
  sheet(b, [wing[0], wing[2], wing[3]]);
  b.use(0xb0b0b0, 0x242424);
  const foot = wing.map((p) => lower(p, 0.36));
  sheet(b, [foot[0], foot[1], foot[2]], false);
  sheet(b, [foot[0], foot[2], foot[3]], false);
  b.use(WHITE);
  const middle: Vec = [-13.3, 16, 24.6];

  wing.forEach((p, i) => {
    const j = (i + 1) % 4;
    b.polygon(middle, [foot[i], foot[j], wing[j], p]);
  });

  b.use(STEEL);

  for (const [from, to] of [
    [
      [-14, 13.2, 26.3],
      [-14.7, 16.6, 27.6],
    ],
    [
      [-9, 13.2, 24.5],
      [-10.6, 15.7, 25],
    ],
    [
      [-15.7, 9, 21.3],
      [-15.7, 15.7, 23.2],
    ],
  ] satisfies [Vec, Vec][])
    rod(b, from, to, 0.09);
}

/** Along the wings: glass to the deck on one side, and slots on the other. */
function concourse(b: ModelBuilder) {
  for (const [p, q] of [
    [
      [-4.1, 3.4],
      [-16.4, 6.8],
    ],
    [
      [4.1, -0.4],
      [-4.1, 3.4],
    ],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, p, q);
    const top = (u: number) => under(wall.place(u, 0)) - 0.02;
    b.use(0x3a3a3a, 0x3c3c3c);

    wall.face(
      [
        [0, 6.95, FACE],
        [wall.length, 6.95, FACE],
        [wall.length, top(wall.length), FACE],
        [0, top(0), FACE],
      ],
      [0, 0, 1]
    );

    b.use(0x9a9a9a);
    lattice(wall, 6.95, top, { every: 1.75, wide: 0.09, v: FACE + 0.05 });
  }

  // Under the high edge, over the roof of the wing beside it.
  const slot = new Elevation(b, [-21, 17.12], [1.8, 6.85]);
  const run = (u: number) => 15.35 - (1.95 * u) / slot.length;
  b.use(0x3a3a3a, 0x303030);

  slot.face(
    [
      [0, 13.6, FACE],
      [slot.length - 1, 13.35, FACE],
      [slot.length - 1, run(slot.length - 1), FACE],
      [0, run(0), FACE],
    ],
    [0, 0, 1]
  );
  b.use(0x9a9a9a);
  lattice(slot, 13.5, run, { every: 1.9, v: FACE + 0.04 });

  // The timber deck between it and the gallery, with benches.
  const boards: readonly Vec[] = [
    [-9.3, 7.03, -13.3],
    [-2.1, 7.03, 1.5],
    [-15.2, 7.03, 5],
    [-21.1, 7.03, -6.6],
  ];

  b.use(0x747474);
  sheet(b, [...boards]);
  b.use(0x666666);

  for (let k = 1; k < 12; k++)
    rod(
      b,
      between(boards[0], boards[3], k / 12),
      between(boards[1], boards[2], k / 12),
      0.025
    );

  b.use(0x585858);

  for (let i = 0; i < 16; i++) {
    const [s, t] = [0.1 + roll(i * 7) * 0.8, 0.1 + roll(i * 11 + 3) * 0.8];

    const [x, , z] = between(
      between(boards[0], boards[1], s),
      between(boards[3], boards[2], s),
      t
    );

    const bench = new Elevation(
      b,
      [x, z],
      i % 2 ? [x + 1.8, z - 0.8] : [x + 0.8, z + 1.7]
    );

    bench.block([0, bench.length], [7.4, 7.5], 0.35, -0.35);
    bench.block([0.2, bench.length - 0.2], [7.03, 7.4], 0.12, -0.12, "upright");
  }

  b.use(0x9a9a9a);
  rail(
    b,
    [
      [-9.1, 7.03, -13.6],
      [-1.9, 7.03, 1.2],
    ],
    { every: 2.4 }
  );
}

/** A sheet of glass with steel over it both ways, from its four corners. */
function roofGrid(
  b: ModelBuilder,
  [p, q, r, s]: readonly [Vec, Vec, Vec, Vec],
  [across, up]: readonly [number, number],
  seed: number
) {
  const spot = (i: number, j: number) =>
    lower(
      between(between(p, q, i / across), between(s, r, i / across), j / up),
      -0.07
    );

  for (let i = 0; i < across; i += 2)
    for (let j = 0; j < up; j += 2) {
      const chance = roll(seed + i * 13 + j * 101);
      const tone = 0x40 + Math.round(chance * 0x2a);
      const lamp = 0x24 + Math.round(chance * 0x30);
      b.use(tone * 0x010101, lamp * 0x010101);
      const [n, m] = [Math.min(i + 2, across), Math.min(j + 2, up)];
      sheet(b, [spot(i, j), spot(n, j), spot(n, m)]);
      sheet(b, [spot(i, j), spot(n, m), spot(i, m)]);
    }

  b.use(LATTICE);

  const strip = (from: Vec, to: Vec, wide: number) => {
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
    const length = Math.hypot(dx, dz) || 1;
    const [x, z] = [(-dz / length) * wide, (dx / length) * wide];
    const lift = 0.05;

    sheet(b, [
      [from[0] - x, from[1] + lift, from[2] - z],
      [to[0] - x, to[1] + lift, to[2] - z],
      [to[0] + x, to[1] + lift, to[2] + z],
      [from[0] + x, from[1] + lift, from[2] + z],
    ]);
  };

  for (let i = 0; i <= across; i++)
    strip(spot(i, 0), spot(i, up), i % across ? 0.045 : 0.1);

  for (let j = 0; j <= up; j++)
    strip(spot(0, j), spot(across, j), j % up ? 0.045 : 0.1);
}

/** The atrium: two slopes of glass from a ridge that runs to the south. */
function atrium(b: ModelBuilder) {
  const low: Vec = [5.1, 12.4, -7.7];
  const high: Vec = [15.1, 14, 3.9];
  roofGrid(b, [low, high, [19.3, 11, -2.3], [8, 11.2, -10.9]], [15, 7], 5);
  roofGrid(b, [low, high, [7.45, 11.1, 6.65], [1.4, 10.9, -2.5]], [15, 7], 9);
  b.use(LATTICE);
  rod(b, lower(low, -0.12), lower(high, -0.12), 0.1);

  const gables: readonly {
    from: Place;
    to: Place;
    heads: Span;
    foot: number;
  }[] = [
    { from: [7.6, 6.9], to: [15, 3.72], heads: [11, 14], foot: 3.3 },
    { from: [15.1, 3.9], to: [19.3, -2.3], heads: [14, 11], foot: 4.85 },
    { from: [1.7, -2.1], to: [5.7, 4.3], heads: [10.9, 11], foot: 7 },
  ];

  for (const [i, { from, to, heads, foot }] of gables.entries()) {
    const wall = new Elevation(b, from, to);

    const top = (u: number) =>
      heads[0] + ((heads[1] - heads[0]) * u) / wall.length - 0.05;

    b.use(0x424242, 0x505050);

    wall.face(
      [
        [0, foot, FACE],
        [wall.length, foot, FACE],
        [wall.length, top(wall.length), FACE],
        [0, top(0), FACE],
      ],
      [0, 0, 1]
    );

    // Panes that catch the light.
    for (let k = 0; k < 14; k++) {
      const u = Math.floor(roll(i * 40 + k * 3) * 7);
      const y = foot + Math.floor(roll(i * 50 + k * 7) * 6);
      const span: Span = [u + 0.02, Math.min(u + 1, wall.length)];

      if (y + 1 > Math.min(top(u), top(u + 1))) continue;
      b.use(0x606060, 0x5a5a5a);
      patch(wall, span, [y, y + 1], FACE + 0.02);
    }

    b.use(LATTICE);
    lattice(wall, foot, top, { v: FACE + 0.06 });

    wall.b.use(LATTICE);
    rod(
      b,
      wall.at([0, top(0) + 0.05, 0.1]),
      wall.at([wall.length, top(wall.length) + 0.05, 0.1]),
      0.09
    );
  }

  // The low glass roof at its foot.
  b.use(0x5a5a5a, 0x2c2c2c);
  sheet(b, [
    [7.7, 3.3, 7.05],
    [15, 3.3, 3.9],
    [13, 1.3, 11],
  ]);
  b.use(LATTICE);

  for (const k of [0, 0.25, 0.5, 0.75, 1])
    rod(
      b,
      between([7.7, 3.35, 7.05], [15, 3.35, 3.9], k),
      [13, 1.35, 11],
      0.05
    );
}

/** The hall: a long window between white posts, out over a dark storey. */
function hall(b: ModelBuilder) {
  const front = new Elevation(b, [31.35, -15.03], [4.65, -34.45]);
  const side = new Elevation(b, [4.65, -34.6], [-1.9, -25.55]);
  const back = new Elevation(b, [20.9, -0.7], [31.25, -14.85]);
  const out = 0.55;

  const posts: readonly (readonly [Elevation, readonly number[]])[] = [
    [
      front,
      [0.16, 1.75, 5.3, 8.85, 12.4, 15.95, 19.5, 23.05, 26.6, 30.15, 32.85],
    ],
    [side, [0.16, 1.9, 5.6, 9.35, 11]],
  ];

  for (const [wall, middles] of posts) {
    const { length } = wall;
    const whole: Span = [-out, length + (wall === front ? out : 0)];

    for (let i = 1; i < middles.length; i++) {
      const bay: Span = [middles[i - 1] + 0.16, middles[i] - 0.16];
      const wide = bay[1] - bay[0];

      panes(wall, { u: bay, y: [3.9, 6.95] }, 0.12, {
        frames: wide > 2 ? 2 : 0,
        rails: [6.2],
        frame: 0x4a4a4a,
        wide: 0.07,
        lit: 0.8,
        glow: 0x90,
        seed: 100 + i + length,
      });

      b.use(0x7a7a7a);
      patch(wall, bay, [2.6, 3.65], 0.14);
      b.use(WHITE);
      bar(wall, bay, [3.65, 3.9], 0.3, 0.1);
    }

    b.use(WHITE);

    for (const u of middles)
      wall.block(around(u, 0.17), [2.5, 7], out, 0.1, "upright");

    bar(wall, whole, [2.1, 2.6], out + 0.05, 0);
    bar(wall, whole, [6.95, 8.24], out + 0.05, -0.3);
    b.use(0xb0b0b0);
    seams(wall, [0, length], [7.05, 8.1], out + 0.07, 1.2, 0.03);
    b.use(0x4c4c4c, 0x101010);
    patch(wall, [0, length], [-0.6, 2.1], FACE);
    b.use(PALE);
    patch(wall, [0, length], [-12, -0.6], FACE);
  }

  // Windows and a door in the lower storeys, where they show past the trees.
  panes(front, { u: [2, 7], y: [0, 1.5] }, FACE + 0.03, {
    rooms: 2,
    frames: 3,
    lit: 0.6,
    seed: 61,
  });
  panes(front, { u: [16, 27], y: [0, 1.5] }, FACE + 0.03, {
    rooms: 4,
    frames: 7,
    lit: 0.5,
    seed: 62,
  });
  b.use(WHITE);
  side.block([4, 8.9], [-0.95, -0.6], 0.5, FACE);
  side.block([4, 4.3], [-3.1, -0.95], 0.5, FACE, "upright");
  panes(side, { u: [5, 6], y: [-3.4, -1] }, FACE + 0.04, { seed: 63, lit: 1 });
  panes(side, { u: [6.4, 8.7], y: [-2.6, -1] }, FACE + 0.04, {
    frames: 2,
    seed: 64,
  });

  // The side over the theatre's roof.
  b.use(PALE);
  patch(back, [0, back.length], [4.8, 8.2], FACE);
  b.use(WHITE);
  bar(back, [0, back.length], [6.95, 8.24], 0.2, -0.2);

  for (let u = 0.6; u < 15; u += 4.05)
    panes(back, { u: [u, u + 3.3], y: [5.8, 6.75] }, FACE + 0.03, {
      frames: 3,
      lit: 0.6,
      seed: 70 + u,
    });

  // Its roof: what cools it, a duct bent round it, and vents.
  const along = (a: number, d: number, y: number): Vec => [
    4.65 + a * 0.809 - d * 0.588,
    y,
    -34.45 + a * 0.588 + d * 0.809,
  ];

  const lump = ([a0, a1]: Span, [d0, d1]: Span, [y0, y1]: Span) =>
    b.loft(
      [a0, a1].map((a): Vec[] => [
        along(a, d0, y0),
        along(a, d1, y0),
        along(a, d1, y1),
        along(a, d0, y1),
      ])
    );

  b.use(0xa2a2a2);
  lump([10.9, 14.9], [13, 15.3], [8, 10.36]);
  b.use(0x404040);

  for (const a of [11.9, 13.8])
    for (const d of [13.6, 14.7])
      sheet(
        b,
        Array.from({ length: 6 }, (_, k): Vec => {
          const angle = (k * Math.PI) / 3;

          return along(
            a + Math.cos(angle) * 0.42,
            d + Math.sin(angle) * 0.42,
            10.39
          );
        })
      );

  b.use(WHITE);
  lump([15, 21.7], [14.4, 15.2], [7.8, 8.95]);
  lump([20.9, 21.7], [7.8, 14.4], [7.8, 8.95]);

  for (const [a, d] of [
    [4, 9],
    [4.6, 14.7],
    [24.5, 7.5],
    [24.8, 13.4],
  ])
    lump(around(a, 0.4), around(d, 0.4), [8, 8.9]);
}

/** The Memorial Theatre's wing: white ledges on two sides, dark on the third. */
function theatre(b: ModelBuilder) {
  const east = new Elevation(b, [50.72, -2.25], [46.3, -15.95]);
  const north = new Elevation(b, [46.35, -16], [38.9, -13.6]);
  const inner = new Elevation(b, [38.9, -13.6], [32.5, -11.6]);
  const south = new Elevation(b, [18.6, 6.65], [50.7, -2]);

  const storeys: readonly Span[] = [
    [3.2, 4.55],
    [-0.5, 0.88],
    [-4.15, -2.8],
  ];

  for (const [wall, start, tops] of [
    [
      east,
      3.05,
      [
        [3.1, 5.1],
        [7, 9.1],
        [11, 13.7],
      ],
    ],
    [
      north,
      0,
      [
        [0.35, 1.85],
        [5.8, 7.5],
      ],
    ],
    [
      inner,
      0,
      [
        [0.3, 1.5],
        [4.8, 6.2],
      ],
    ],
  ] as const) {
    const { length } = wall;
    const whole: Span = [start, length + 0.04];
    b.use(SPANDREL);
    patch(wall, [-0.04, length + 0.04], [-16, 5.62], FACE);

    storeys.forEach((y, storey) => {
      const rows: readonly Span[] =
        storey === 0
          ? tops
          : storey === 1
            ? [[start + 0.1, length - 0.15]]
            : [[start + 0.1, start + (length - start) * 0.85]];

      if (storey === 0) {
        b.use(PALE);
        patch(wall, whole, y, FACE + 0.02);
      }

      for (const u of rows)
        panes(wall, { u, y }, FACE + 0.04, {
          rooms: Math.max(1, Math.round((u[1] - u[0]) / 2.6)),
          frames: Math.max(1, Math.round((u[1] - u[0]) / 0.9) - 1),
          frame: 0x808080,
          wide: 0.06,
          lit: 0.4,
          seed: 200 + storey * 31 + length * 3 + u[0],
        });

      // A ledge under each row of windows, and one over it.
      b.use(WHITE);
      wall.block(whole, [y[0] - 0.36, y[0] - 0.02], 0.5, 0);
      wall.block(whole, [y[1] + 0.06, y[1] + 0.36], 0.3, 0);
    });

    b.use(0xa8a8a8);
    patch(wall, [-0.04, length + 0.04], [4.95, 5.55], FACE + 0.03);
    b.use(WHITE);
    bar(wall, [-0.06, length + 0.06], [5.5, 5.68], 0.14, -0.25);
  }

  // A stair behind a tall slot of glass at the corner.
  b.use(0x7c7c7c);
  east.block([0.5, 0.95], [-7, 4.9], 0.24, 0);
  east.block([2.15, 3], [-7, 4.9], 0.24, 0);
  panes(east, { u: [0.95, 2.15], y: [-4.4, 4.4] }, FACE + 0.05, {
    frames: 0,
    rails: [-3, -0.9, 0.4, 2.7],
    lit: 1,
    glow: 0x90,
    seed: 77,
  });
  b.use(WHITE);

  for (const y of [-2.9, -0.7, 0.55, 2.75])
    east.block([0.95, 2.15], [y, y + 0.16], 0.16, FACE);

  // The theatre's own blind side, in dark sheets.
  const whole: Span = [-0.04, south.length + 0.04];
  b.use(0x4c4c4c);
  patch(south, whole, [-16, 5.62], FACE);
  b.use(0x5a5a5a);
  seams(south, [0.8, south.length - 0.8], [-8, 5.4], FACE + 0.02, 2.6, 0.05);
  b.use(0x3a3a3a);
  patch(south, [12.2, 16.1], [-1.5, 4.35], FACE + 0.03);
  b.use(0x747474);
  south.block([12, 16.3], [4.35, 4.5], 0.14, FACE);

  for (const [l, r] of [
    [2.3, 3.2],
    [4.1, 5],
    [5.9, 6.8],
    [7.7, 8.6],
    [19, 19.95],
    [20.15, 21.1],
  ]) {
    b.use(0x8a8a8a);
    south.block([l - 0.1, r + 0.1], [3, 4.35], FACE + 0.06, FACE);
    panes(south, { u: [l, r], y: [3.1, 4.25] }, FACE + 0.08, {
      frames: 0,
      lit: 0.5,
      seed: 80 + l,
    });
  }

  b.use(WHITE);
  bar(south, whole, [5.5, 5.68], 0.14, -0.25);
}

/** The offices on the south side: a pale wall with small square windows. */
function offices(b: ModelBuilder) {
  const wall = new Elevation(b, [-8, 21.9], [4.8, 15.5]);
  const { length } = wall;
  const whole: Span = [-0.04, length + 0.04];
  b.use(PALE);
  patch(wall, whole, [-6, 14.6], FACE);
  b.use(0x929292);

  for (const y of [3.3, 7.05, 10.75])
    patch(wall, whole, [y, y + 0.06], FACE + 0.02);

  for (const y of [12, 8.35])
    for (let i = 0; i < 6; i++) {
      const u = 1.2 + i * 1.86;
      b.use(0x8a8a8a);
      wall.block([u - 0.07, u + 1.02], [y - 0.08, y + 0.92], FACE + 0.05, FACE);
      panes(wall, { u: [u, u + 0.95], y: [y, y + 0.85] }, FACE + 0.07, {
        frames: 1,
        frame: 0x5a5a5a,
        lit: 0.4,
        seed: 300 + i + y,
      });
    }

  b.use(0x8a8a8a);
  wall.block([length - 0.35, length - 0.23], [-6, 14.4], 0.2, FACE, "upright");
  b.use(WHITE);
  bar(wall, whole, [14.5, 14.86], 0.18, -0.3);
}

function build() {
  const b = new ModelBuilder();
  const glass = new Panes();
  butterfly(b);
  props(b);
  wayIn(b, glass);
  boxes(b);
  concourse(b);
  atrium(b);
  hall(b);
  theatre(b);
  offices(b);

  return { solid: b.build(), glass: glass.build() };
}

export const studentUnion: Civic = {
  id: "student-union",
  name: "Te Huinga Tauira, Student Union Building",
  osm: 26127578,
  site: [1748162.2, 5427684, 92.5],
  gone: [
    {
      outline: [
        [-29.2, 9.9],
        [-25.9, 9.2],
        [-21, 16.9],
        [-21, 17.4],
        [-25.4, 19.6],
        [-26.2, 19.4],
        [-26.3, 14.2],
        [-29.2, 10.6],
      ],
      high: 17.5,
    },

    // What's under the small wing is glass, not wall.
    {
      outline: [
        [-15.3, 23.9],
        [-14.3, 27.1],
        [-13.9, 26.7],
        [-14.6, 23.9],
      ],
      high: 17.5,
    },
  ],
  create: build,
};

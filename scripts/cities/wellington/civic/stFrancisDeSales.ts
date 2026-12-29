import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { Bend } from "./joinery";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Francis de Sales on Humber Street, Island Bay: the Catholic church of the
// 1960s with a curved front, windows of slanting white bars, and a tall thin
// bell tower that sweeps up out of the wall behind the altar.
//
// The north front, the porch, the hall under it and their crosses are off
// photos on Wikimedia Commons of April 2024; the west side, the bells, the
// cross over them and the sign off one on architecture.org.nz of 2010. Both
// photos' cameras were worked out from the block's corners, and the tower's
// measured through both. The council's block has the tower as a plain slab,
// which this stands in for: `gone`.
//
// Guessed: which bars slant which way, how thick the tower is, and the hall's
// skewed doorway, drawn flat. The south-east side's windows are off the
// council's aerial photos, too coarse for their bars, which are the west's.

const WHITE = 0xb8b8b8;
const FRAME = 0xc0c0c0;
const PANEL = 0x7e7e7e;
const JOINT = 0x686868;
const TOWER = 0xbababa;
const RED = 0x4c4c4c;
const YELLOW = 0xb0b0b0;
const DARK = 0x3c3c3c;
const FENCE = 0x4a4a4a;
const BRONZE = 0x464646;
const FALL = 0x8a8a8a;

/** The curved north wall, east to west. */
const NORTH: Place[] = [
  [20.55, -7.26],
  [16.28, -10.91],
  [13.35, -12.76],
  [9.51, -14.73],
  [6.79, -15.63],
  [0.15, -17.23],
  [-2.5, -17.48],
  [-5.62, -17.46],
  [-9.46, -17.21],
];

/** Its windows' middles, m along each of its straight parts. */
const WINDOWS = [
  [1.75, 4],
  [0.72, 2.75],
  [1.64, 3.72],
  [1.85],
  [1.19, 3.39, 5.69],
  [1.13],
  [0.8, 2.62],
  [2.46],
];

/** Bars across a pane: how far up it, and how much its right end is higher. */
type Bars = Span[];

const PANES: Bars[] = [
  [
    [0.9, 0.12],
    [0.7, 0],
    [0.36, -0.14],
    [0.16, 0],
  ],
  [
    [0.82, -0.12],
    [0.62, 0.12],
    [0.3, 0.1],
  ],
  [
    [0.92, 0],
    [0.76, 0.14],
    [0.4, 0],
    [0.14, -0.14],
  ],
  [
    [0.84, 0],
    [0.66, -0.12],
    [0.24, 0.14],
  ],
  [
    [0.88, -0.14],
    [0.6, 0],
    [0.34, 0.12],
    [0.1, 0],
  ],
];

const STRIPS: Bars[] = [
  [
    [0.84, 0],
    [0.7, 0],
    [0.3, 0.26],
    [0.13, 0],
  ],
  [
    [0.92, 0],
    [0.46, -0.24],
    [0.22, 0],
  ],
  [
    [0.72, 0],
    [0.52, 0],
    [0.1, 0.22],
  ],
  [
    [0.86, 0],
    [0.62, 0],
    [0.38, 0.26],
    [0.12, -0.2],
  ],
  [
    [0.74, 0],
    [0.54, 0],
    [0.2, 0],
  ],
  [
    [0.93, 0],
    [0.64, 0.28],
    [0.33, 0],
  ],
];

/** A flat bar on a window from one side to the other. */
function bar(
  e: Elevation,
  [l, r]: Span,
  [from, to]: Span,
  wide: number,
  v: number
) {
  e.face(
    [
      [l, from - wide / 2, v],
      [r, to - wide / 2, v],
      [r, to + wide / 2, v],
      [l, from + wide / 2, v],
    ],
    [0, 0, 1]
  );
}

const upright = (e: Elevation, u: number, y: Span, wide: number, v: number) =>
  e.face(
    [
      [u - wide / 2, y[0], v],
      [u + wide / 2, y[0], v],
      [u + wide / 2, y[1], v],
      [u - wide / 2, y[1], v],
    ],
    [0, 0, 1]
  );

/** A piece that's seen from both sides, from one distance out to another. */
const both = (
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  [back, front]: Span
) =>
  e.b.loft(
    [back, front].map((v): Vec[] => [
      e.at([l, low, v]),
      e.at([r, low, v]),
      e.at([r, high, v]),
      e.at([l, high, v]),
    ])
  );

/** A window of strips with bars over them, straight and slanting. */
function leaded(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  strips: Bars[],
  { thin = 0.045, seed = 0 } = {}
) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const wide = (r - l) / strips.length;

  e.glaze(glass, hole, { v: 0.09, across: 1, lit: 0.8, glow: 0x7c, seed });
  e.b.use(FRAME, 0x101010);

  strips.forEach((bars, i) => {
    const u = l + i * wide;

    if (i) upright(e, u, [low, high], thin * 1.3, 0.115);

    for (const [at, slant] of bars) {
      const y = low + (high - low) * at;

      bar(e, [u, u + wide], [y - slant / 2, y + slant / 2], thin, 0.11);
    }
  });

  e.surround(hole, 0.07, 0.14);
}

/** The curved wall: tall thin windows between grey panels, under a white band. */
function northWall(b: ModelBuilder, glass: PaneBuilder) {
  const top = 6.3;

  NORTH.slice(1).forEach((p, part) => {
    const e = new Elevation(b, NORTH[part], p);
    const behindPorch = part < 5;
    const last = part === NORTH.length - 2;

    const middles = WINDOWS[part];

    const holes = middles.flatMap((u): Opening[] => {
      const across: Span = [u - 0.44, u + 0.44];

      return behindPorch
        ? [{ u: across, y: [3.6, top] }]
        : [
            { u: across, y: [3.27, top] },
            { u: across, y: [0.05, 2.98] },
          ];
    });

    const foot = behindPorch ? 3.4 : -0.9;
    const right = last ? middles[0] + 0.6 : e.length;

    b.use(PANEL);
    e.skin([0, right], [foot, top], 0.04, holes);

    holes.forEach((hole, i) => {
      const k = part * 3 + i * 2 + Math.round(hole.u[0]);
      const pick = (n: number) => PANES[(k + n) % PANES.length];

      leaded(e, glass, hole, [pick(0), pick(2)], { seed: k * 3 + 1 });
      b.use(FRAME, 0x101010);

      const middle = (hole.y[0] + hole.y[1]) / 2;

      bar(e, hole.u, [middle, middle], 0.06, 0.117);
    });

    // The joints of its panels, halfway between windows.
    b.use(JOINT);

    for (let i = 1; i < middles.length; i++) {
      const u = (middles[i - 1] + middles[i]) / 2;

      upright(e, u, [foot, top], 0.03, 0.05);
    }

    if (behindPorch) return;
    b.use(FRAME);

    for (const u of middles)
      e.block([u - 0.51, u + 0.51], [2.98, 3.27], 0.13, 0, "all");
  });

  const wall = new Bend(b, glass, NORTH);
  const all: Span = [0, wall.length];

  wall.mould(WHITE, all, [
    [0, 6.3],
    [0.52, 6.3],
    [0.52, 6.94],
    [0, 6.94],
  ]);
  wall.mould(DARK, all, [
    [0, 6.94],
    [0.56, 6.94],
    [0.56, 7.0],
    [0, 7.04],
  ]);
}

/** The two straight sides behind it, each with three wide windows. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, [-9.48, -17.21], [-6.68, 4.33]);
  const south = new Elevation(b, [4.6, 9.15], [20.56, -7.25]);

  for (const [e, y, starts] of [
    [west, [4.12, 6.45], [8.1, 11.8, 15.5]],
    [south, [4.12, 6.32], [3.9, 7.5, 11.3]],
  ] satisfies [Elevation, Span, number[]][])
    starts.forEach((u, i) => {
      const strips = STRIPS.map((_, k) => STRIPS[(k + i * 2) % STRIPS.length]);

      leaded(e, glass, { u: [u, u + 3.2], y }, strips, {
        thin: 0.055,
        seed: u * 5,
      });
    });

  // The gutter's head and its pipe, at the end by the tower.
  b.use(WHITE);
  west.block([20.2, 21.1], [6.35, 6.95], 0.35);
  b.use(FALL);
  west.block([20.55, 20.67], [3.8, 6.35], 0.18, 0.04, "upright");
}

/** The low rooms' walls, from the side door round behind the altar. */
const ROOMS: Place[] = [
  [-8.42, -9.09],
  [-12.41, -8.66],
  [-10.93, 3.57],
  [-10.28, 5.85],
  [-9.37, 8.19],
  [-7.72, 10.15],
  [-6.08, 11.71],
  [-4.39, 12.64],
  [-2.55, 13.38],
  [-0.49, 13.83],
  [1.72, 13.9],
  [3.67, 13.63],
  [6.03, 12.72],
  [7.93, 11.59],
  [10.37, 9.4],
  [18.03, 1.26],
  [14.91, -1.45],
];

/** The low rooms round the back, and their windows and side door. */
function rooms(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, [-12.41, -8.66], [-10.93, 3.57]);
  const north = new Elevation(b, [-8.42, -9.09], [-12.41, -8.66]);
  const south = new Elevation(b, [10.37, 9.4], [18.03, 1.26]);
  const small = new Elevation(b, [13.47, 7.13], [14.71, 5.92]);

  const edge = new Bend(b, glass, ROOMS);
  edge.mould(
    WHITE,
    [0, edge.length],
    [
      [0, 3.56],
      [0.18, 3.56],
      [0.18, 3.92],
      [0, 3.92],
    ]
  );

  for (const [e, u, y, first] of [
    [west, [4, 5.2], [1.1, 3.5], 0],
    [west, [7.2, 8.6], [1.1, 3.5], 2],
    [south, [2.7, 3.7], [1, 3.5], 1],
    [south, [5.9, 7.2], [1, 3.5], 3],
  ] satisfies [Elevation, Span, Span, number][])
    leaded(e, glass, { u, y }, STRIPS.slice(first, first + 3), {
      thin: 0.05,
      seed: u[0] * 9 + first,
    });

  // The side door, in a recess with glass over it.
  b.use(DARK);
  north.face(
    [
      [1.98, -0.3, 0.03],
      [3.5, -0.3, 0.03],
      [3.5, 3.55, 0.03],
      [1.98, 3.55, 0.03],
    ],
    [0, 0, 1]
  );
  const over: Opening = { u: [2.02, 3.44], y: [2.72, 3.5] };
  const door: Opening = { u: [2.2, 3], y: [0.4, 2.42] };
  const toilet: Opening = { u: [1.08, 1.72], y: [2.8, 3.5] };

  for (const [hole, across] of [
    [over, 2],
    [door, 1],
    [toilet, 1],
  ] as const) {
    north.glaze(glass, hole, { across, glow: 0x70 });
    b.use(FRAME);
    north.surround(hole, 0.08, 0.13);
  }

  b.use(FRAME);
  north.block([1.96, 3.5], [2.44, 2.66], 0.13);
  north.block([2.2, 3], [1.35, 1.5], 0.12);
  north.block([1.9, 2], [-0.4, 3.55], 0.13);
  b.use(WHITE);
  north.block([3.5, 4.01], [-0.4, 3.55], 0.2);
  jerusalem(small, small.length / 2, 2.25, 0.36);
}

/** A Jerusalem cross: a cross with a bar on each arm, and four small ones. */
function jerusalem(e: Elevation, u: number, y: number, half: number) {
  const { b } = e;
  const k = half * 0.11;
  b.use(RED);
  bar(e, [u - half, u + half], [y, y], k * 2, 0.035);
  upright(e, u, [y - half, y + half], k * 2, 0.036);

  for (const side of [-1, 1]) {
    upright(
      e,
      u + side * (half - k),
      [y - half / 2, y + half / 2],
      k * 2,
      0.036
    );
    bar(
      e,
      [u - half / 2, u + half / 2],
      [y + side * (half - k), y + side * (half - k)],
      k * 2,
      0.036
    );

    for (const up of [-1, 1]) {
      const [m, n] = [u + side * half * 0.52, y + up * half * 0.52];

      b.use(FALL);
      bar(e, [m - half * 0.17, m + half * 0.17], [n, n], k, 0.034);
      upright(e, m, [n - half * 0.17, n + half * 0.17], k, 0.034);
      b.use(RED);
    }
  }
}

/** The long porch across the front, with its wall of glass. */
function porch(b: ModelBuilder) {
  const north = new Elevation(b, [18.98, -21.27], [0.99, -27.06]);
  const west = new Elevation(b, [0.99, -26.97], [-0.15, -17.26]);
  const east = new Elevation(b, [13.6, -12.6], [18.02, -21.17]);

  for (const e of [north, west, east]) {
    b.use(WHITE);
    e.block([-0.16, e.length + 0.16], [3.1, 3.46], 0.2);
    b.use(DARK);
    e.block([-0.18, e.length + 0.18], [3.46, 3.5], 0.22);
  }

  b.use(FRAME);
  north.block([6.16, 6.4], [0.42, 3.1], 0.14);
  north.block([14.73, 14.97], [0.42, 3.1], 0.14);
  jerusalem(north, 3.79, 1.95, 0.48);
  jerusalem(north, 16.96, 1.98, 0.48);

  // Lamps at its corners.
  b.use(0x808080, 0xa0a0a0);
  north.block([0.3, 0.5], [2.85, 3.05], 0.2);
  west.block([0.12, 0.4], [2.8, 3.08], 0.22);
}

/** The hall under it, down at the playground. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [20.48, -24.78], [0.8, -31.47]);
  const foot = -2.85;

  const flat = (hex: number, [l, r]: Span, y: Span, v = 0.035) => {
    b.use(hex);
    upright(e, (l + r) / 2, y, r - l, v);
  };

  flat(RED, [0.28, 1.36], [foot, -0.68]);
  flat(RED, [2.7, 5.84], [foot, -0.72]);
  flat(YELLOW, [18.17, 19.22], [-2.5, -0.6]);
  flat(YELLOW, [19.27, 20.33], [-2.5, -0.6]);

  // The strips over them, and the windows between.
  for (const [u, y, across] of [
    [[0.28, 1.36], [-0.62, -0.15], 1],
    [[2.72, 4.7], [-0.62, -0.15], 2],
    [[4.82, 5.8], [-0.62, -0.15], 1],
    [[6.03, 9.05], [-1.45, -0.15], 4],
    [[11.94, 15.4], [-1.45, -0.15], 4],
    [[15.6, 17.08], [-1.45, -0.15], 2],
    [[18.17, 20.33], [-0.55, -0.15], 3],
  ] satisfies [Span, Span, number][]) {
    e.glaze(glass, { u, y }, { across, v: 0.08, lit: 0.35 });
    b.use(FRAME);
    e.surround({ u, y }, 0.05, 0.11);
    const wide = (u[1] - u[0]) / across;

    // The sashes that open, over a bar.
    if (y[0] < -1)
      for (let i = 1; i < across; i += 2)
        bar(
          e,
          [u[0] + i * wide, u[0] + (i + 1) * wide],
          [-0.52, -0.52],
          0.06,
          0.1
        );
  }

  for (const u of [
    [1.5, 2.6],
    [17.17, 17.95],
  ] satisfies Span[]) {
    const door: Opening = { u: [u[0] + 0.12, u[1] - 0.12], y: [-2.6, -0.62] };

    flat(FRAME, u, [foot, -0.12], 0.04);
    e.glaze(glass, door, { across: 1, v: 0.09, lit: 0.3 });
    b.use(FRAME);
    e.surround(door, 0.06, 0.12);
    bar(e, door.u, [-1.75, -1.75], 0.12, 0.11);
    bar(e, door.u, [-2.2, -2.2], 0.06, 0.11);
  }

  // The way in, set back between a door and a window that slant.
  flat(DARK, [9.24, 11.86], [foot, -0.12]);
  flat(RED, [9.98, 11.1], [-2.7, -1.75], 0.045);
  flat(YELLOW, [11.16, 11.8], [-2.75, -1.75], 0.045);
  flat(FRAME, [9.28, 9.9], [-2.75, -0.2], 0.045);

  for (const u of [
    [9.4, 9.78],
    [10.02, 11.06],
    [11.2, 11.76],
  ] satisfies Span[])
    e.glaze(
      glass,
      { u, y: [-1.68, -0.15] },
      { across: u[1] - u[0] > 1 ? 2 : 1, v: 0.1, lit: 1, glow: 0x60 }
    );

  b.use(FENCE);
  e.block([5.88, 5.98], [foot, -0.1], 0.12, 0, "upright");
  e.block([15.45, 15.55], [foot, -0.1], 0.12, 0, "upright");
  b.use(WHITE);
  e.block([-0.1, e.length + 0.1], [-0.1, 0.42], 0.2);
  b.use(0x808080, 0xe0e0e0);
  e.block([12.85, 13.1], [0, 0.26], 0.4, 0.2);

  // Low domes that light it, just over its edge.
  b.use(FALL);

  for (let i = 0; i < 5; i++) {
    const [x, z] = e.place(5.8 + i * 1.85, -1.3);

    const ring = (r: number, y: number) =>
      Array.from({ length: 8 }, (_, k): Vec => {
        const angle = ((k + 0.5) / 8) * Math.PI * 2;

        return [x + Math.cos(angle) * r, y, z + Math.sin(angle) * r];
      });

    b.loft([ring(0.6, -0.7), ring(0.55, 0.42), ring(0.3, 0.6)]);
  }
}

/** Green railings across the ends of the hall's roof, their tops in points. */
function railings(b: ModelBuilder) {
  for (const [p, q] of [
    [
      [0.7, -31.2],
      [-0.5, -27.4],
    ],
    [
      [-0.5, -27.4],
      [0.9, -27.1],
    ],
    [
      [19.05, -21.3],
      [20.35, -24.7],
    ],
  ] satisfies [Place, Place][]) {
    const e = new Elevation(b, p, q);
    const [low, high] = [0.35, 1.95];
    const n = Math.round(e.length / 0.22);
    b.use(FENCE);

    for (const y of [low + 0.18, high - 0.32])
      e.block([0, e.length], [y, y + 0.05], 0.025, -0.025);

    for (let i = 0; i <= n; i++) {
      const u = (e.length * i) / n;

      for (const side of [-1, 1])
        e.face(
          [
            [u - 0.018, low, 0],
            [u + 0.018, low, 0],
            [u, high, 0],
          ],
          [0, 0, side]
        );
    }

    for (const u of [0, e.length])
      e.block([u - 0.04, u + 0.04], [-0.6, high + 0.05], 0.04, -0.04);
  }
}

/** The tower's edges at heights, east and west of its middle. */
const EDGES: [y: number, west: number, east: number][] = [
  [3.64, -2.49, 2.71],
  [8.88, -2.49, 2.71],
  [9.9, -1.8, 2.71],
  [10.75, -1.58, 2.71],
  [11.65, -1.38, 2.3],
  [13, -1.17, 2.0],
  [14.85, -0.97, 1.76],
  [16.6, -0.82, 1.58],
  [18.3, -0.69, 1.43],
  [18.95, -0.65, 1.38],
];

/** The hole that its bells hang in. */
const SLOT: [y: number, west: number, east: number][] = [
  [14.85, -0.05, 0.72],
  [16.6, -0.21, 0.96],
  [18.3, -0.07, 0.77],
];

const BELL = [
  [0, 1],
  [0.12, 0.8],
  [0.5, 0.56],
  [0.9, 0.46],
  [1, 0.2],
];

/** The tower, thin from the side, with its bells and the cross on its top. */
function tower(b: ModelBuilder) {
  const e = new Elevation(b, [-2, 8.95], [0.66, 9.45]);
  const [front, back] = [0, -0.3];

  // It follows the wall it stands on, which bends back to the west.
  const bend = (u: number) => Math.min(u, 0) * 0.241;

  const parts: Span[][] = [];

  for (let i = 1; i < EDGES.length; i++) {
    const [low, high] = [EDGES[i - 1], EDGES[i]];
    const from = SLOT.find(([y]) => y === low[0]);
    const to = SLOT.find(([y]) => y === high[0]);

    if (from && to)
      parts.push(
        [
          [low[1], low[0]],
          [from[1], low[0]],
          [to[1], high[0]],
          [high[1], high[0]],
        ],
        [
          [from[2], low[0]],
          [low[2], low[0]],
          [high[2], high[0]],
          [to[2], high[0]],
        ]
      );
    else
      parts.push([
        [low[1], low[0]],
        [low[2], low[0]],
        [high[2], high[0]],
        ...(high[0] === 18.95 ? [[0.35, 19.45] as const] : []),
        [high[1], high[0]],
      ]);
  }

  b.use(TOWER, 0x101010);

  for (const part of parts)
    for (const [v, side] of [
      [front, 1],
      [back, -1],
    ])
      e.face(
        part.map(([u, y]) => [u, y, v + bend(u)] as const),
        [0, 0, side]
      );

  // Its edges, outside and round the hole.
  const edge = ([u, y]: Span, [w, z]: Span, side: number) =>
    e.face(
      [
        [u, y, back + bend(u)],
        [u, y, front + bend(u)],
        [w, z, front + bend(w)],
        [w, z, back + bend(w)],
      ],
      [side * Math.abs(z - y), 0.01 + Math.abs(w - u), 0]
    );

  for (const [k, side] of [
    [1, -1],
    [2, 1],
  ] as const) {
    for (let i = 1; i < EDGES.length; i++)
      edge(
        [EDGES[i - 1][k], EDGES[i - 1][0]],
        [EDGES[i][k], EDGES[i][0]],
        side
      );

    for (let i = 1; i < SLOT.length; i++)
      edge([SLOT[i - 1][k], SLOT[i - 1][0]], [SLOT[i][k], SLOT[i][0]], -side);

    edge([EDGES[9][k], 18.95], [0.35, 19.45], side * 0.2);
  }

  edge([SLOT[0][1], 14.85], [SLOT[0][2], 14.85], 0);

  // The post in its top that the cross stands on.
  b.loft(
    [
      [17.95, 0.06],
      [18.3, 0.19],
      [19.45, 0.21],
      [19.85, 0.07],
    ].map(([y, half]) =>
      [
        [-half, -0.15 - half * 1.8],
        [half, -0.15 - half * 1.8],
        [half, -0.15 + half * 1.8],
        [-half, -0.15 + half * 1.8],
      ].map(([u, v]): Vec => e.at([0.35 + u, y, v]))
    )
  );
  b.use(0xd0d0d0, 0x101010);
  both(e, [0.27, 0.43], [19.8, 24.7], [-0.23, -0.07]);
  both(e, [-0.85, 1.55], [22.71, 22.87], [-0.21, -0.09]);

  b.use(FALL);

  for (const u of [-0.64, 1.37])
    b.cylinder(e.at([u, 18.7, -0.15]), e.at([u, 20.9, -0.15]), 0.03);

  // The bells: a small one stands on the bar, and a large one hangs from it.
  b.use(FENCE);
  b.cylinder(e.at([-0.32, 16.72, -0.15]), e.at([1.05, 16.72, -0.15]), 0.06);
  b.use(BRONZE);
  b.sides = 8;

  for (const [foot, tall, wide] of [
    [15.92, 0.68, 0.36],
    [16.86, 0.36, 0.2],
  ])
    b.loft(
      BELL.map(([up, out]) =>
        Array.from({ length: 8 }, (_, i): Vec => {
          const angle = (i / 8) * Math.PI * 2;

          return e.at([
            0.37 + Math.cos(angle) * wide * out,
            foot + tall * up,
            -0.15 + Math.sin(angle) * wide * out,
          ]);
        })
      )
    );

  b.sides = 6;
}

/** The sign on the lawn, and the statue by the west end. */
function garden(b: ModelBuilder) {
  const e = new Elevation(b, [-6.11, -22.66], [-9.07, -21.59]);
  b.use(FALL);
  both(e, [0.08, e.length - 0.08], [-0.35, 0.5], [-0.04, 0.04]);
  b.use(FRAME);

  for (const u of [0, e.length - 0.1])
    both(e, [u, u + 0.1], [-1.2, 0.56], [-0.07, 0.07]);

  b.use(0xd8d8d8);
  e.letters("St Francis de Sales", [e.length / 2, 0.14, 0.04], 0.26, {
    flat: true,
    depth: 0.01,
  });
  b.use(0xc0c0c0);
  bar(e, [0.4, 2.7], [-0.02, -0.02], 0.09, 0.05);

  const [x, z] = [-7.25, -18.8];
  b.use(0xb8b8b8);
  b.sides = 6;

  const ring = (y: number, half: number, deep: number) =>
    Array.from({ length: 6 }, (_, i): Vec => {
      const angle = (i / 6) * Math.PI * 2;

      return [x + Math.cos(angle) * half, y, z + Math.sin(angle) * deep];
    });

  b.loft(
    [
      ring(-0.9, 0.24, 0.22),
      ring(0.4, 0.2, 0.17),
      ring(1.0, 0.25, 0.15),
      ring(1.16, 0.08, 0.08),
    ],
    { caps: false }
  );
  b.loft([
    ring(1.14, 0.06, 0.06),
    ring(1.26, 0.12, 0.13),
    ring(1.42, 0.08, 0.09),
  ]);
}

function create() {
  const b = new ModelBuilder();
  b.sides = 6;
  const glass = new PaneBuilder();

  northWall(b, glass);
  sides(b, glass);
  rooms(b, glass);
  porch(b);
  hall(b, glass);
  railings(b);
  tower(b);
  garden(b);

  return { solid: b.build(), glass: glass.build() };
}

export const stFrancisDeSales: Civic = {
  id: "stFrancisDeSales",
  name: "St Francis de Sales Catholic Church",
  osm: 335843009,
  site: [1748452.9, 5422186.6, 11.3],
  gone: [
    {
      outline: [
        [-4.52, 8.54],
        [0.71, 9.52],
        [0.89, 8.55],
        [-4.33, 7.56],
      ],
      high: 20,
    },
  ],
  create,
};

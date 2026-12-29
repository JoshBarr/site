import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { Front, type Spot } from "./joinery";
import { sign, widthOf } from "./letters";
import { along, type Place, unit } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Lyall Bay Surf Life Saving Club, finished in 2017: two boxes tiled in
// every blue there is, one of them on a long concrete store with a diamond
// pattern cast in it, a deep canopy over the way in between them, and a metal
// lookout box over the beach.
//
// All four sides are off André Vroon's photos of it when it was new, and two
// on Wikimedia Commons by Turnagra (July 2023). The council's 2022 block has
// the shapes, with bare walls, and the big corner windows are holes in it
// already. So this is the tiles, the concrete's pattern, the small windows,
// the slats over the changing rooms, the signs, and the lookout's sides.
//
// The tiles are a quarter bigger each way than in life, to have fewer of them,
// and which goes where is made up: paler near the top, darker near the sand,
// with the odd yellow, orange and red one, as there. The changing rooms are
// set back under the tiles in life. Here their doors are on the block's wall.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys: the tiles from white to navy, then the three bright ones.
const WHITE = 0xdedede;
const PALE = 0xb4b4b4;
const SLATE = 0x7a7a7a;
const ROYAL = 0x5a5a5a;
const NAVY = 0x404040;
const YELLOW = 0xc6c6c6;
const ORANGE = 0x929292;
const RED = 0x484848;

const CONCRETE = 0x9a9a9a;
const GROOVE = 0x5e5e5e;
const PLINTH = 0x7e7e7e;
const METAL = 0xb6b6b6;
const FRAME = 0x9c9c9c;
const STEEL = 0x8a8a8a;

const CLEAR: Look = { tone: 0.12, day: 0.2, night: 0.08, mesh: 0 };
const TINTED: Look = { tone: 0.06, day: 0.6, night: 0.14, mesh: 0 };

const TILE = { wide: 0.5, high: 0.25 } as const;

/** How far out the tiles are, and what's behind them. */
const SKIN = 0.04;
const FACE = 0.06;

/** The tiled boxes' foot and head. */
const FOOT = 0.57;
const HEAD = 7.72;

/** Somewhere on a wall with no tiles, from left to right and up. */
type Gap = readonly [across: Span, up: Span];

/** The same each time, 0 to 1. */
const roll = (n: number) => {
  let k = Math.imul(Math.round(n) ^ 0x51f3, 0x2c1b3c6d) >>> 0;
  k = Math.imul(k ^ (k >>> 12), 0x297a2d39) >>> 0;

  return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
};

/** A tile's grey, by a throw and how far up the building it is, 0 to 1. */
function tileAt(chance: number, up: number) {
  if (chance > 0.975)
    return [YELLOW, ORANGE, RED][Math.floor(chance * 4e3) % 3];
  const navy = 0.17 * (1 - up) ** 2;
  const royal = navy + 0.26 * (1 - up) + 0.05;
  const white = royal + 0.09 + 0.15 * up;
  const pale = white + 0.2 + 0.18 * up;

  if (chance < navy) return NAVY;

  if (chance < royal) return ROYAL;

  if (chance < white) return WHITE;

  return chance < pale ? PALE : SLATE;
}

const lies = (gaps: readonly Gap[], [l, r]: Spot, [low, high]: Spot) =>
  gaps.some(
    ([u, y]) =>
      l < u[1] - 0.02 &&
      r > u[0] + 0.02 &&
      low < y[1] - 0.02 &&
      high > y[0] + 0.02
  );

/**
 * A wall's line, moved out to clear the sills of the windows that are covered
 * up here, which stand 65 mm off it up close.
 */
const clear = (p: Place, q: Place): [Place, Place] => {
  const out = unit([p[1] - q[1], q[0] - p[0]]);

  return [along(p, out, 0.045), along(q, out, 0.045)];
};

/**
 * A tiled wall: slate all over, and the tiles that aren't. `holes` go right
 * through, to the block's own glass, and `gaps` are only left bare.
 */
function tiles(
  b: ModelBuilder,
  start: Place,
  end: Place,
  [low, high]: Spot,
  { holes = [], gaps = [], seed }: { holes?: Gap[]; gaps?: Gap[]; seed: number }
) {
  const wall = new Elevation(b, ...clear(start, end));
  b.use(SLATE);
  wall.skin(
    [-0.08, wall.length + 0.08],
    [low, high],
    SKIN,
    holes.map(([u, y]) => ({ u, y })),
    -0.02
  );

  const across = Math.round(wall.length / TILE.wide);
  const up = Math.round((high - low) / TILE.high);
  const [wide, tall] = [wall.length / across, (high - low) / up];
  const bare = [...holes, ...gaps];

  for (let row = 0; row < up; row++) {
    const y: Spot = [low + row * tall, low + (row + 1) * tall];
    const height = (y[0] - FOOT) / (HEAD - FOOT);

    for (let i = 0; i < across;) {
      const toneAt = (k: number) =>
        lies(bare, [k * wide, (k + 1) * wide], y)
          ? SLATE
          : tileAt(roll(seed * 7919 + row * 131 + k), height);

      const tone = toneAt(i);
      let next = i + 1;

      while (next < across && toneAt(next) === tone) next++;

      if (tone !== SLATE) {
        b.use(tone);
        wall.face(
          [
            [i * wide + 0.012, y[0] + 0.012, FACE],
            [next * wide - 0.012, y[0] + 0.012, FACE],
            [next * wide - 0.012, y[1] - 0.012, FACE],
            [i * wide + 0.012, y[1] - 0.012, FACE],
          ],
          [0, 0, 1]
        );
      }

      i = next;
    }
  }

  return wall;
}

/** The diamonds cast in the concrete: how wide they are, and how high. */
const DIAMOND = { wide: 1.5, high: 0.94 } as const;

/** A concrete wall, its grooves, and diamond windows at [along, up]s. */
function diamonds(
  b: ModelBuilder,
  glass: PaneBuilder,
  start: Place,
  end: Place,
  [from, to]: Spot,
  windows: Spot[]
) {
  const wall = new Front(b, glass, start, end);
  const [low, high] = [-2, 4.2];
  wall.panel(CONCRETE, [from, to], [low, high], SKIN);

  const slope = DIAMOND.high / DIAMOND.wide;
  const reach = (high - low) / slope;

  for (let u = from - reach; u < to; u += DIAMOND.wide)
    for (const way of [1, -1]) {
      // Up to the right from its foot, or down to the right from its head.
      const at = (k: number): Spot => [
        k,
        way > 0 ? low + (k - u) * slope : high - (k - u) * slope,
      ];

      const [l, r] = [Math.max(u, from), Math.min(u + reach, to)];

      if (r - l < 0.1) continue;
      const [p, q] = [at(l), at(r)];
      wall.shape(
        GROOVE,
        [
          [p[0], p[1] - 0.045],
          [q[0], q[1] - 0.045],
          [q[0], q[1] + 0.045],
          [p[0], p[1] + 0.045],
        ],
        SKIN + 0.012
      );
    }

  windows.forEach(([u, y], i) => {
    const round = (k: number): Spot[] => [
      [u - 0.6 * k, y],
      [u, y - 0.375 * k],
      [u + 0.6 * k, y],
      [u, y + 0.375 * k],
    ];

    wall.shape(METAL, round(1), 0.075);
    wall.shape(0x363636, round(0.78), 0.085, i % 3 ? 0x5c5c5c : 0x101010);
  });

  return wall;
}

/** Dark slats across an opening, with the odd one in the tiles' colours. */
function slats(
  wall: Front,
  [l, r]: Spot,
  [low, high]: Spot,
  seed: number,
  off = FACE
) {
  wall.panel(0x303030, [l, r], [low, high], off, 0x181818);

  for (let y = low + 0.06, i = 0; y < high - 0.06; y += 0.17, i++) {
    wall.panel(ROYAL, [l, r], [y, y + 0.075], off + 0.03);
    const chance = roll(seed * 911 + i);

    if (chance > 0.55 || r - l < 0.7) continue;
    const u = l + chance * 1.6 * (r - l - 0.6);
    wall.panel(
      chance < 0.1 ? ORANGE : PALE,
      [u, Math.min(u + 0.6, r)],
      [y, y + 0.075],
      off + 0.035
    );
  }
}

const pane = (lit: number, across = 1) => ({
  trim: FRAME,
  wide: 0.07,
  across,
  up: 1,
  lit,
  off: FACE,
  sill: false,
});

/** Letters' faces alone, as they're too flat to show their sides. */
class Faces extends ModelBuilder {
  constructor(private readonly onto: ModelBuilder) {
    super();
  }

  override slab([p, q, r, s]: Vec[], [x, y, z]: Vec) {
    const out = ([a, b, c]: Vec): Vec => [a + x, b + y, c + z];
    this.onto.quad(p, out(p), out(q), out(r), out(s));
  }
}

/** The box by the road, with the changing rooms under it. */
function changingRooms(b: ModelBuilder, glass: PaneBuilder) {
  const [start, end]: Place[] = [
    [8.59, -14.27],
    [0.97, -9.59],
  ];

  const wall = new Front(b, glass, ...clear(start, end));
  const under = 3.62;

  const names: Gap = [
    [2.95, 8.35],
    [3.75, 4.8],
  ];

  tiles(b, start, end, [under, HEAD], {
    seed: 3,
    gaps: [
      [
        [0.77, 2.34],
        [4.33, 6.55],
      ],
      [
        [3.53, 5.07],
        [5.89, 6.55],
      ],
      [
        [7.02, 7.78],
        [5.13, 5.97],
      ],
      names,
    ],
  });
  wall.window([0.82, 2.29], [4.86, 6.5], pane(0x7a7a7a));
  slats(wall, [0.77, 2.34], [4.33, 4.84], 5);
  wall.window([3.58, 4.3], [5.94, 6.5], pane(0x5a5a5a));
  slats(wall, [4.34, 5.07], [5.89, 6.55], 6);
  wall.window([7.07, 7.73], [5.18, 5.92], pane(0));

  // The name in white, and the club's badge.
  wall.panel(0x626262, [2.95, 8.35], [3.75, 4.8], FACE - 0.01);

  for (const [text, l, r, y, size] of [
    ["LYALL BAY", 3.68, 6.08, 4.34, 0.42],
    ["SURF LIFE SAVING CLUB", 3.02, 6.77, 3.86, 0.31],
  ] as const) {
    // Drawn narrow, along a line that much shorter than its letters.
    const squeeze = (r - l) / (widthOf(text) * size);
    b.use(0xf0f0f0, 0x343434);
    sign(
      new Faces(b),
      text,
      wall.at(l, y, 0.08),
      [wall.way[0] * squeeze, wall.way[1] * squeeze],
      { size, weight: 0.2, depth: 0.03 / squeeze }
    );
  }

  const [u, y, half, tall] = [7.6, 4.3, 0.66, 0.42];
  b.use(0xf0f0f0, 0x343434);

  const badge: Spot[] = [
    [u - half, y],
    [u, y - tall],
    [u + half, y],
    [u, y + tall],
  ];

  badge.forEach((p, i) => {
    const q = badge[(i + 1) % 4];
    wall.stick(0xf0f0f0, p, q, 0.055, { off: 0.08, deep: 0.03 });
  });
  wall.panel(0xf0f0f0, [u - 0.24, u + 0.24], [y - 0.12, y - 0.06], 0.1);
  wall.shape(
    0xf0f0f0,
    [
      [u - 0.12, y],
      [u + 0.12, y],
      [u + 0.09, y + 0.2],
      [u - 0.09, y + 0.2],
    ],
    0.1
  );

  // Below: steel doors between screens, in the shade.
  wall.panel(0x3a3a3a, [0, wall.length], [-0.4, under], SKIN, 0x141414);

  for (const [l, r] of [
    [1.2, 2.74],
    [6.26, 7.78],
  ]) {
    const middle = (l + r) / 2;
    wall.panel(STEEL, [l, middle - 0.03], [0.4, 3.2], FACE, 0x303030);
    wall.panel(0x949494, [middle + 0.03, r], [0.4, 2.8], FACE, 0x303030);
    wall.box(
      0x808080,
      [middle - 0.1, middle + 0.1],
      [3.5, 3.56],
      [0.1, 0.3],
      0xffffff
    );
  }

  for (const [l, r, seed] of [
    [0.02, 1.16, 11],
    [2.78, 4.46, 12],
    [4.52, 6.22, 13],
    [7.82, 8.94, 14],
  ])
    slats(wall, [l, r], [0.75, under - 0.06], seed, 0.1);
}

/** The rest of that box: the ends, and the side to the beach. */
function box(b: ModelBuilder, glass: PaneBuilder) {
  // Its end, with the corner window that's a hole in the block already.
  const [start, end]: Place[] = [
    [14.84, -4.08],
    [8.59, -14.27],
  ];

  const wall = new Front(b, glass, ...clear(start, end));
  tiles(b, start, end, [FOOT, HEAD], {
    seed: 21,
    holes: [
      [
        [0, 4.42],
        [4.1, 6.4],
      ],
    ],
    gaps: [
      [
        [6.35, 9.52],
        [5.08, 6.12],
      ],
      [
        [0.79, 2.38],
        [2.3, 3.14],
      ],
      [
        [5.55, 7.13],
        [2.3, 3.14],
      ],
      [
        [10.7, wall.length],
        [0, 3.55],
      ],
    ],
  });
  wall.window([6.4, 7.9], [5.13, 6.07], pane(0x7a7a7a, 2));
  slats(wall, [7.96, 9.52], [5.08, 6.12], 22);
  wall.window([0.84, 1.56], [2.35, 3.09], pane(0));
  slats(wall, [1.62, 2.38], [2.3, 3.14], 23);
  wall.window([5.6, 7.08], [2.35, 3.09], pane(0x5a5a5a, 2));
  slats(wall, [10.72, wall.length], [-0.4, 3.55], 24);
  wall.panel(PLINTH, [-0.09, 10.7], [-3, FOOT], SKIN + 0.01);

  b.sides = 6;

  for (const u of [3.37, 3.77, 4.17, 4.56]) {
    b.use(METAL);
    b.cylinder(wall.at(u, 3.06, 0), wall.at(u, 3, 0.32), 0.09);
  }

  b.sides = 8;

  const [left, right]: Place[] = [
    [7.29, 0.55],
    [14.84, -4.08],
  ];

  const beach = new Front(b, glass, ...clear(left, right));
  tiles(b, left, right, [FOOT, HEAD], {
    seed: 31,
    holes: [
      [
        [3.12, beach.length],
        [3.9, 6.5],
      ],
    ],
    gaps: [
      [
        [4.8, 6.4],
        [1.36, 2.22],
      ],
      [
        [1, 2.26],
        [2.62, 3.06],
      ],
    ],
  });
  slats(beach, [4.8, 5.6], [1.36, 2.22], 32);
  beach.window([5.66, 6.36], [1.41, 2.17], pane(0));
  beach.window([1.05, 2.21], [2.66, 3.02], pane(0));
  beach.panel(PLINTH, [0, beach.length + 0.09], [-3, FOOT], SKIN + 0.01);

  // The post at the corner of the glass.
  for (const [side, [low, high], u] of [
    [wall, [4.1, 6.4], 0],
    [beach, [3.9, 6.5], beach.length],
  ] as const)
    side.box(METAL, [u - 0.1, u + 0.1], [low, high], [-0.05, 0.06]);
}

/** The way in, under the canopy. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  tiles(b, [0.85, -9.53], [2.76, -6.22], [0.3, 6], { seed: 41 });

  const wall = new Front(b, glass, [1.8, -7.98], [-0.95, -6.3]);
  const [l, r] = [0.05, wall.length - 0.05];
  wall.panel(0x3a3a3a, [l, r], [0.4, 3.1], 0.08, 0x8a8a8a);
  wall.panel(0x484848, [l, r], [3.1, 6], 0.08, 0xa0a0a0);
  const edges = [l, 0.66, 1.98, r];

  for (let i = 1; i < edges.length; i++) {
    const [p, q] = [edges[i - 1], edges[i]];

    for (const [foot, head] of [
      [0.4, 2.95],
      [3.2, 6],
    ])
      glass.bay(wall.station(p), wall.station(q), {
        bay: i,
        off: 0.14,
        foot: [foot, foot],
        head: [head, head],
        lookAt: TINTED,
      });
  }

  for (const u of edges)
    wall.box(METAL, [u - 0.045, u + 0.045], [0.4, 6], [0.08, 0.19]);

  wall.box(METAL, [l, r], [2.95, 3.2], [0.08, 0.2]);
  wall.box(METAL, [1.28, 1.36], [0.4, 2.95], [0.08, 0.18]);
  wall.box(0x808080, [1, 1.9], [5.55, 5.62], [0.082, 0.1], 0xffffff);

  // The canopy's metal edge, and the lamps under it.
  for (const [p, q] of [
    [
      [0.5, -10.35],
      [-2.63, -8.42],
    ],
    [
      [-2.63, -8.42],
      [-1.05, -5.84],
    ],
    [
      [0.97, -9.59],
      [0.5, -10.35],
    ],
  ] as const) {
    const edge = new Front(b, glass, p, q);
    edge.panel(METAL, [-0.03, edge.length + 0.03], [5.98, 6.74], 0.035);
  }

  b.use(0x808080, 0xffffff);

  for (const [x, z] of [
    [-0.6, -8.7],
    [0.3, -7.3],
  ])
    b.polygon(
      [x, 20, z],
      [
        [x - 0.14, 5.97, z - 0.14],
        [x + 0.14, 5.97, z - 0.14],
        [x + 0.14, 5.97, z + 0.14],
        [x - 0.14, 5.97, z + 0.14],
      ]
    );
}

/** The long box upstairs, over the store. */
function upstairs(b: ModelBuilder, glass: PaneBuilder) {
  const [start, end]: Place[] = [
    [-1.04, -5.84],
    [-11.33, 0.49],
  ];

  const road = new Front(b, glass, ...clear(start, end));
  tiles(b, start, end, [4.15, HEAD], {
    seed: 51,
    gaps: [
      [
        [0.4, 1.6],
        [5, 5.5],
      ],
      [
        [4.44, 5.6],
        [4.57, 5.5],
      ],
      [
        [7.3, 9.6],
        [4.57, 6.37],
      ],
    ],
  });
  road.window([0.45, 1.55], [5.05, 5.45], pane(0x5a5a5a));
  road.window([4.49, 5.55], [4.62, 5.45], pane(0x7a7a7a));
  road.window([7.35, 9.55], [4.62, 6.32], pane(0x9a9a9a));

  tiles(b, [-11.33, 0.49], [-6.25, 8.76], [4.15, HEAD], {
    seed: 61,
    holes: [
      [
        [5.3, 9.6],
        [4.2, 6.4],
      ],
    ],
  });
  tiles(b, [-6.25, 8.76], [4.06, 2.43], [4.15, HEAD], {
    seed: 71,
    holes: [
      [
        [0.12, 4.72],
        [4.2, 6.5],
      ],
      [
        [6.3, 10.75],
        [4.2, 6.5],
      ],
    ],
  });
}

/** The store's concrete, the deck's glass over it, and the mast. */
function store(b: ModelBuilder, glass: PaneBuilder) {
  diamonds(
    b,
    glass,
    [1.8, -7.98],
    [-19.21, 4.85],
    [3.3, 24.6],
    [
      [4.94, 2.1],
      [7.8, 1.3],
      [10.67, 2.1],
      [13.5, 2.15],
      [17.8, 1.3],
      [18.56, 2.6],
      [22, 2.15],
    ]
  );
  diamonds(b, glass, [-19.21, 4.85], [-13.37, 14.43], [0, 11.1], []);

  const beach = diamonds(
    b,
    glass,
    [-13.37, 14.43],
    [7.82, 1.5],
    [0, 24],
    [
      [1.39, 1.05],
      [2.82, 2.63],
      [6.27, 0.63],
      [6.99, 2.63],
      [10.45, 2.2],
      [13.23, 3.02],
      [13.9, 1.03],
      [16.68, 1.81],
      [19.43, 2.6],
    ]
  );

  beach.panel(0xa4a4a4, [22.6, 23.6], [-1.4, 1.3], 0.07);
  beach.box(METAL, [0, 21.4], [4.16, 4.24], [-0.1, 0.08]);

  // The deck's glass.
  for (const [p, q, panes] of [
    [[-11.25, 12.55], [4.4, 3.45], 9],
    [[-14.3, 7.4], [-11.25, 12.55], 3],
    [[-9.4, 4.5], [-14.3, 7.4], 3],
  ] as const) {
    const run = new Front(b, glass, p, q);

    for (let i = 0; i < panes; i++)
      glass.bay(
        run.station((run.length * i) / panes),
        run.station((run.length * (i + 1)) / panes),
        { bay: i, off: 0, foot: [4.1, 4.1], head: [5.15, 5.15], lookAt: CLEAR }
      );

    run.bar(METAL, [0, 5.17, 0], [run.length, 5.17, 0], 0.025);
  }

  b.sides = 6;
  b.use(0xd0d0d0);
  b.cylinder([-9.35, 3.8, 4.7], [-9.35, 10.2, 4.7], 0.06);
  b.sides = 8;
}

/** The lookout over the beach: a metal box, glass round its middle. */
function lookout(b: ModelBuilder, glass: PaneBuilder) {
  const [low, sill, bar, head, high] = [1.88, 3, 4.5, 5.3, 6.74];

  for (const [start, end, l, panes] of [
    [[5.76, 5.18], [8.9, 3.24], 0.12, 4],
    [[4.06, 2.43], [5.76, 5.18], 1.35, 2],
    [[8.9, 3.24], [7.3, 0.53], 0.12, 2],
  ] as const) {
    const wall = new Front(b, glass, ...clear(start, end));
    const long = wall.length;
    const r = l > 1 ? long - 0.12 : panes > 2 ? long - 0.12 : 1.95;
    wall.panel(METAL, [-0.08, long + 0.08], [low, sill], 0.035);
    wall.panel(METAL, [-0.08, long + 0.08], [head, high], 0.035);
    wall.panel(METAL, [-0.08, l], [sill, head], 0.035);
    wall.panel(METAL, [r, long + 0.08], [sill, head], 0.035);

    // Where its sheets meet.
    wall.panel(0x7a7a7a, [0, long], [6, 6.02], 0.042);

    for (const [foot, top] of [
      [low, sill],
      [head, high],
    ])
      wall.panel(
        0x7a7a7a,
        [long / 2 - 0.012, long / 2 + 0.012],
        [foot, top],
        0.042
      );

    wall.panel(0x4a4a4a, [l, r], [sill, head], 0.03, 0x8c8c8c);

    for (const [foot, top, across] of [
      [sill, bar, panes],
      [bar, head, Math.ceil(panes * 0.7)],
    ])
      for (let i = 0; i < across; i++) {
        const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / across);
        glass.bay(wall.station(p), wall.station(q), {
          bay: i,
          off: 0.08,
          foot: [foot, foot],
          head: [top, top],
          lookAt: { tone: 0.12, day: 0.55, night: 0.14, mesh: 0 },
        });
        wall.stick(FRAME, [p, foot], [p, top], 0.07, { off: 0.05, deep: 0.07 });
      }

    wall.stick(FRAME, [r, sill], [r, head], 0.09, { off: 0.05, deep: 0.07 });

    for (const y of [sill, bar, head])
      wall.stick(FRAME, [l, y], [r, y], 0.08, { off: 0.05, deep: 0.07 });
  }
}

export const lyallBaySurf: Civic = {
  id: "lyall-bay-surf",
  name: "Lyall Bay Surf Life Saving Club",
  osm: 972550249,
  site: [1750183.4, 5423079.7, 2.4],
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    changingRooms(solid, glass);
    box(solid, glass);
    entrance(solid, glass);
    upstairs(solid, glass);
    store(solid, glass);
    lookout(solid, glass);

    return { solid: solid.build(), glass: glass.build() };
  },
};

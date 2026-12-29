import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { panes, patch, run, stones } from "./southParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The main building of Scots College, by William Gray Young: three storeys of
// brick over a Doric porch, a tiled roof with a white cupola on its ridge, and
// a lower wing out to each side. The council has the rest of the school in one
// block with it, which is left as it is.
//
// The front and the cupola are off Heritage New Zealand's two photos, and how
// its windows and its ivy are set out is off the council's aerial photos of
// 2022. The wings' fronts are behind trees in all of them.
//
// Guessed: the wings' windows past the first three, and their upper floors.

const BRICK = 0x5a5a5a;
const STONE = 0x868686;
const WHITE = 0xc4c4c4;
const TRIM = 0xb6b6b6;
const SHADE = 0x4a4a4a;
const FOOT = -1.2;

const around = (at: number, half: number): Span => [at - half, at + half];

/** A white sash of small panes, set in the brick, with its sill. */
function light(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  const [l, r] = hole.u;
  panes(e, glass, hole, {
    paint: WHITE,
    across: 4,
    up: [0.5, 0.25, 0.75],
    v: 0.09,
    frame: 0.11,
    thin: 0.03,
    lit: 0.4,
    seed: Math.round(l * 13 + hole.y[0] * 41),
  });
  b.use(STONE);
  e.block([l - 0.06, r + 0.06], [hole.y[0] - 0.12, hole.y[0]], 0.24, 0.1);
}

/** The white cornice under the eaves, with a block under it every so often. */
function eaves(e: Elevation, top: number, u: Span = [0, e.length]) {
  const { b } = e;
  b.use(TRIM);
  e.moulding(u, [
    [0.14, top - 0.85],
    [0.2, top - 0.82],
    [0.2, top - 0.5],
    [0.62, top - 0.36],
    [0.66, top - 0.12],
    [0.74, top + 0.04],
    [0.1, top + 0.06],
  ]);
  b.use(WHITE);
  e.row(
    [u[0] + 0.1, u[1] - 0.1],
    [top - 0.56, top - 0.38],
    0.5,
    0.82,
    0.2,
    0.2
  );
}

/** Its corners' long and short stones. */
const corners = (e: Elevation, heights: Span) => {
  e.b.use(STONE);
  stones(e, [0, 0.5], heights, { more: 0.32, side: 1, out: 0.17, tall: 0.42 });
  stones(e, [e.length - 0.5, e.length], heights, {
    more: 0.32,
    side: -1,
    out: 0.17,
    tall: 0.42,
  });
};

/** Where the middle window and the porch are along the front. */
const MIDDLE = 14.9;
const BAYS = [-11.6, -8.3, -5, 0, 5, 8.4, 11.8].map((u) => u + MIDDLE);
const EAVES = 12.5;

function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [4.6, -24.3], [-25.5, -23.62]);

  const holes = BAYS.flatMap((u, i): Opening[] => [
    ...(i === 3 ? [] : [{ u: around(u, 0.84), y: [0.95, 3.45] } as const]),
    { u: around(u, 0.84), y: [5.25, 7.7] },
    { u: around(u, 0.84), y: [9.45, 11.6] },
  ]);

  b.use(BRICK);
  e.skin([0, e.length], [FOOT, EAVES - 0.5], 0.14, holes, 0.02);

  for (const hole of holes) light(e, glass, hole);

  // The course of stone over the first floor, with a keystone at each window.
  b.use(STONE);
  e.block([0, e.length], [8.28, 8.5], 0.22, 0.1);
  e.block([0, e.length], [FOOT, 0.35], 0.22, 0.1);

  for (const u of BAYS) {
    if (u === MIDDLE) continue;

    e.shape(
      [
        [u - 0.11, 7.72],
        [u + 0.11, 7.72],
        [u + 0.17, 8.62],
        [u - 0.17, 8.62],
      ],
      0.26,
      0.14
    );
    b.use(SHADE);

    for (const y of [3.47, 11.62])
      patch(e, around(u, 1.06), [y, y + 0.3], 0.15);
    b.use(STONE);
  }

  corners(e, [0.4, EAVES - 0.9]);
  eaves(e, EAVES);

  // Two downpipes, either side of the middle.
  b.use(SHADE);

  for (const off of [-2.55, 2.5])
    e.block(around(MIDDLE + off, 0.06), [FOOT, EAVES - 0.6], 0.3, 0.14);

  aedicule(e);
  porch(b, e);
  ivy(e, holes);
}

/** The stone frame of the window over the porch, with its curved pediment. */
function aedicule(e: Elevation) {
  const { b } = e;
  const at = (u: number) => MIDDLE + u;
  b.use(WHITE);

  for (const side of [-1, 1]) {
    e.block(around(at(side * 1.12), 0.2), [5, 7.95], 0.34, 0.14, "upright");

    // The scroll that spreads out at its foot.
    const line: Span[] = [
      [at(side * 1.32), 5.1],
      [at(side * 1.95), 5.1],
      [at(side * 1.86), 5.36],
      [at(side * 1.52), 5.6],
      [at(side * 1.4), 6.15],
      [at(side * 1.32), 6.3],
    ];

    e.shape(line, 0.28, 0.14);
  }

  e.moulding(
    [at(-1.45), at(1.45)],
    [
      [0.14, 7.95],
      [0.36, 7.95],
      [0.36, 8.22],
      [0.56, 8.32],
      [0.56, 8.42],
      [0.14, 8.44],
    ]
  );

  const arch = (rise: number, half: number): Span[] =>
    Array.from({ length: 9 }, (_, i): Span => {
      const t = i / 4 - 1;

      return [at(t * half), 8.42 + rise * (1 - t * t)];
    });

  b.use(STONE);
  e.shape(arch(0.66, 1.3), 0.3, 0.14);
  b.use(WHITE);
  e.band(arch(0.66, 1.42), 0.14, 0.56, 0.2);

  // The carved shield in it.
  e.shape(
    [
      [at(-0.26), 8.86],
      [at(-0.24), 8.56],
      [at(0), 8.4],
      [at(0.24), 8.56],
      [at(0.26), 8.86],
      [at(0), 9],
    ],
    0.46,
    0.3
  );
}

const turned = ([x, z]: Place, radius: number, y: number, n: number): Vec[] =>
  Array.from({ length: n }, (_, i): Vec => {
    const angle = ((i + 0.5) / n) * Math.PI * 2;

    return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
  });

/** The Doric porch: pairs of columns, and a balustrade round its flat roof. */
function porch(b: ModelBuilder, e: Elevation) {
  const out = 2.3;
  const half = 2.35;
  const span = around(MIDDLE, half);
  const floor = 0.42;

  // Steps up to it.
  b.use(0x808080);
  e.block(around(MIDDLE, half + 0.1), [FOOT, floor], out + 0.05, 0.1);
  e.block(around(MIDDLE, 1.5), [FOOT, floor - 0.16], out + 0.4, 0.1);
  e.block(around(MIDDLE, 1.6), [FOOT, floor - 0.32], out + 0.75, 0.1);

  // The door, its fan and the lights each side of it.
  b.use(WHITE);
  e.block(around(MIDDLE, 1.25), [floor, 3.5], 0.18, 0.1);
  b.use(0x9c9c9c);
  patch(e, around(MIDDLE, 0.5), [floor, 2.5], 0.2);
  b.use(0x464646, 0x6c6c6c);
  patch(e, around(MIDDLE, 0.34), [1.55, 2.3], 0.21);
  patch(e, around(MIDDLE, 0.5), [2.66, 3.24], 0.21);
  b.use(0x464646, 0x4c4c4c);

  for (const side of [-0.95, 0.95])
    patch(e, around(MIDDLE + side, 0.17), [1, 3.2], 0.2);
  b.use(WHITE);

  for (const way of [-1, 1])
    e.band(
      [
        [MIDDLE - 0.34 * way, 1.55],
        [MIDDLE + 0.34 * way, 2.3],
      ],
      0.05,
      0.22,
      0.21
    );

  for (const u of [-2.05, -1.42, 1.42, 2.05]) {
    b.use(STONE);
    const [x, z] = e.place(MIDDLE + u, out - 0.3);
    b.loft(
      [
        [floor, 0.27],
        [floor + 0.1, 0.27],
        [floor + 0.12, 0.225],
        [1.7, 0.22],
        [3.36, 0.185],
        [3.42, 0.26],
        [3.5, 0.28],
      ].map(([y, radius]) => turned([x, z], radius, y, 9)),
      { caps: false }
    );

    // A flat one on the wall behind each pair.
    if (Math.abs(u) > 2)
      e.block(around(MIDDLE + u, 0.22), [floor, 3.5], 0.3, 0.12, "upright");
  }

  // Its beam, all round, and the lid over it.
  const round: Place[] = [
    e.place(span[0], 0.12),
    e.place(span[0], out),
    e.place(span[1], out),
    e.place(span[1], 0.12),
  ].reverse();

  // From the left as it's seen from outside.
  const line = [round[3], round[2], round[1], round[0]];
  b.use(STONE);
  run(
    b,
    line,
    [
      [-0.55, 3.5],
      [0, 3.5],
      [0, 3.98],
      [0.1, 4.02],
      [0.28, 4.14],
      [0.28, 4.26],
      [-0.4, 4.3],
    ],
    { ends: false }
  );
  b.use(0x6c6c6c, 0x2c2c2c);
  e.moulding(
    span,
    [
      [0.12, 3.62],
      [out, 3.62],
    ],
    false
  );
  b.use(0x747474);
  e.moulding(
    span,
    [
      [out, 4.28],
      [0.12, 4.28],
    ],
    false
  );

  // The balustrade: a rail on turned posts, with a block at each corner.
  b.use(STONE);
  run(
    b,
    line,
    [
      [-0.2, 5],
      [0.06, 5],
      [0.06, 5.14],
      [-0.2, 5.14],
      [-0.2, 5],
    ],
    { ends: false }
  );
  run(
    b,
    line,
    [
      [-0.2, 4.28],
      [0, 4.28],
      [0, 4.42],
      [-0.2, 4.42],
    ],
    { ends: false }
  );

  for (const u of [-half + 0.12, -0.95, 0.95, half - 0.12])
    e.block(around(MIDDLE + u, 0.17), [4.28, 5.18], out + 0.04, out - 0.26);

  const post = (p: Place) =>
    b.loft(
      [
        [4.42, 0.04],
        [4.62, 0.085],
        [4.86, 0.045],
        [5, 0.06],
      ].map(([y, radius]) => turned(p, radius, y, 5)),
      { caps: false }
    );

  for (const u of [
    -1.9, -1.62, -1.34, -0.6, -0.3, 0, 0.3, 0.6, 1.34, 1.62, 1.9,
  ])
    post(e.place(MIDDLE + u, out - 0.1));

  for (const side of [-half + 0.1, half - 0.1])
    for (const v of [0.6, 1, 1.4, 1.8]) post(e.place(MIDDLE + side, v));

  // Its lamp.
  b.use(0x808080, 0xffffff);
  e.block(around(MIDDLE, 0.12), [3.36, 3.6], 1.3, 1.06);
}

/** Where each strand of ivy is, how far out to each side it goes, and how high. */
const STRANDS = [
  [1.1, 1.15, 8.2],
  [4.95, 0.95, 7.3],
  [8.25, 0.85, 8.2],
  [11.45, 0.8, 8.2],
  [18.35, 0.8, 7],
  [21.6, 0.9, 7.6],
  [25, 0.85, 6.6],
  [28.6, 1.1, 8],
] as const;

/** The size of the ivy's clumps of leaves. */
const LEAF = 0.23;

/** Whether ivy grows at a place on the front, with its edges ragged. */
function grows(u: number, y: number, ragged: number) {
  // The porch and the window over it are clear of it.
  if (u < 0.12 || u > 29.65 || Math.abs(u - MIDDLE) < 2.62) return false;

  // Along over the ground floor's windows.
  const over = Math.abs(y - 4.4 - Math.sin(u * 1.7) * 0.14);

  if (u < 25 && over + ragged * 0.5 < 0.72) return true;

  return STRANDS.some(([at, half, high]) => {
    const up = Math.max(0, (y - high + 2) / 2);
    const lean = Math.sin(y * 1.4 + at) * 0.16;
    const wide = half * (1 - 0.6 * up * up) - ragged * 0.4;

    return y < high + ragged * 0.5 && Math.abs(u - at - lean) < wide;
  });
}

/** Ivy: a skin of small tilted faces, darker the further in they are. */
function ivy(e: Elevation, holes: readonly Opening[]) {
  const seed = (i: number, k: number) => i * 131 + k * 7919;

  const inside = (u: number, y: number, by: number) =>
    holes.find(
      ({ u: [l, r], y: [low, top] }) =>
        u > l - by && u < r + by && y > low - by && y < top + by
    );

  const leafy = (i: number, k: number) => {
    const [u, y] = [(i + 0.5) * LEAF, (k + 0.5) * LEAF];

    return !inside(u, y, 0.02) && grows(u, y, roll(seed(i, k)));
  };

  /** A corner of the skin: against the wall at its edges, out from it within. */
  const corner = (i: number, k: number): Vec => {
    const from = seed(i, k);
    const u = (i + (roll(from + 1) - 0.5) * 0.75) * LEAF;
    const y = (k + (roll(from + 2) - 0.5) * 0.75) * LEAF;

    const within = [i - 1, i].every((a) =>
      [k - 1, k].every((c) => leafy(a, c))
    );

    // Nearly flat: tilted more, the sun makes torn paper of it.
    const v = within ? 0.212 + roll(from + 3) * 0.022 : 0.2;
    const hole = inside(u, y, 0);

    if (!hole) return [u, y, v];

    // Back out of the window, by whichever side of it is nearest.
    const [[l, r], [low, top]] = [hole.u, hole.y];
    const nearest = Math.min(u - l, r - u, y - low, top - y);

    if (nearest === u - l) return [l, y, v];

    if (nearest === r - u) return [r, y, v];

    return [u, nearest === y - low ? low : top, v];
  };

  for (let i = 0; i < 30 / LEAF; i++) {
    for (let k = 0; k < 9 / LEAF; k++) {
      if (!leafy(i, k)) continue;

      const [a, c, p, q] = [
        corner(i, k),
        corner(i + 1, k),
        corner(i + 1, k + 1),
        corner(i, k + 1),
      ];

      const halves = [
        [a, c, p],
        [a, p, q],
      ];

      const others = [
        [a, c, q],
        [c, p, q],
      ];

      (roll(seed(i, k) + 4) < 0.5 ? halves : others).forEach((leaf, n) => {
        const out = leaf.reduce((sum, [, , v]) => sum + v, 0) / 3;
        const tone = 0x3c + (out - 0.2) * 500 + roll(seed(i, k) + 5 + n) * 13;

        e.b.use(Math.round(tone) * 0x010101);
        e.face(leaf, [0, 0, 1]);
      });
    }
  }
}

/** A wing's wall: two floors of sashes with a course of stone between them. */
function wing(
  b: ModelBuilder,
  glass: PaneBuilder,
  [from, to]: readonly [Place, Place],
  bays: readonly number[]
) {
  const e = new Elevation(b, from, to);
  const top = 8.55;

  const holes = bays.flatMap((u): Opening[] => [
    { u: around(u, 0.8), y: [0.95, 3.3] },
    { u: around(u, 0.8), y: [4.85, 7.05] },
  ]);

  b.use(BRICK);
  e.skin([0, e.length], [FOOT, top - 0.4], 0.14, holes, 0.02);

  for (const hole of holes) light(e, glass, hole);
  b.use(STONE);
  e.block([0, e.length], [3.42, 3.66], 0.22, 0.1);
  e.block([0, e.length], [FOOT, 0.3], 0.22, 0.1);
  corners(e, [0.3, top - 0.85]);
  eaves(e, top);
}

const CUPOLA: Place = [-10.4, -19.3];

/** The white cupola on the ridge: arches under a small lead dome. */
function cupola(b: ModelBuilder) {
  const [x, z] = CUPOLA;

  const ring = (half: number, y: number, cut = 0.3): Vec[] =>
    [
      [-1, -cut],
      [-cut, -1],
      [cut, -1],
      [1, -cut],
      [1, cut],
      [cut, 1],
      [-cut, 1],
      [-1, cut],
    ].map(([p, q]) => [x + p * half, y, z + q * half]);

  b.use(WHITE);
  b.loft([
    ring(1.32, 13.6, 0.8),
    ring(1.32, 15.75, 0.8),
    ring(1.42, 15.85, 0.8),
    ring(1.42, 15.98, 0.8),
    ring(1.12, 16.05, 0.8),
  ]);
  b.use(0x5a5a5a);
  b.loft([ring(0.62, 16, 0.7), ring(0.62, 17.8, 0.7)], { caps: false });
  b.use(WHITE);

  const half = 1.02;

  const square: Place[] = [
    [x + half, z - half],
    [x - half, z - half],
    [x - half, z + half],
    [x + half, z + half],
  ];

  square.forEach((p, i) => {
    const e = new Elevation(b, p, square[(i + 1) % 4]);

    const arch: Opening = {
      u: around(e.length / 2, 0.36),
      y: [16.2, 17.52],
      rise: 0.36,
    };

    b.use(WHITE);
    e.skin([0, e.length], [16, 17.9], 0, [arch], -0.36);
    b.use(TRIM);

    for (const u of [0.16, e.length - 0.16])
      e.block(around(u, 0.13), [16.05, 17.85], 0.07, 0, "upright");
    e.surround(arch, 0.09, 0.05);
  });

  b.use(WHITE);
  run(
    b,
    square,
    [
      [0, 17.78],
      [0.08, 17.82],
      [0.12, 17.94],
      [0.3, 18.02],
      [0.32, 18.14],
      [-0.4, 18.22],
    ],
    { closed: true }
  );
  b.loft([ring(0.82, 18.1, 0.45), ring(0.82, 18.62, 0.45)]);
  b.use(0x767676);
  b.loft(
    [
      [0.86, 18.6],
      [0.82, 18.86],
      [0.68, 19.14],
      [0.42, 19.36],
      [0.12, 19.46],
    ].map(([radius, y]) => turned(CUPOLA, radius, y, 12))
  );
  b.use(WHITE);
  b.sides = 5;
  b.cylinder([x, 19.4, z], [x, 20.6, z], 0.035);
  b.sides = 8;
}

export const scotsCollege: Civic = {
  id: "scots-college",
  name: "Scots College Main Building",
  osm: 352038157,
  site: [1752242.7, 5423216.9, 10.6],
  // The council's own porch and cupola, which are only boxes.
  gone: [
    {
      outline: [
        [-7.4, -26.9],
        [-13.6, -26.8],
        [-13.6, -23.75],
        [-7.4, -23.9],
      ],
      high: 11,
    },
    {
      outline: [
        [-12, -20.8],
        [-8.8, -20.8],
        [-8.8, -17],
        [-12, -17],
      ],
      high: 20,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    front(b, glass);
    wing(
      b,
      glass,
      [
        [-28.55, -29.1],
        [-46.2, -28.6],
      ],
      [2.65, 5.75, 8.85, 11.95, 15.05]
    );
    wing(
      b,
      glass,
      [
        [-28.4, -24],
        [-28.55, -29.1],
      ],
      [2.55]
    );
    wing(
      b,
      glass,
      [
        [28.25, -32.25],
        [8.55, -31.75],
      ],
      [2.85, 6.35, 9.85, 13.35, 16.85]
    );
    wing(
      b,
      glass,
      [
        [28.75, -18.8],
        [28.25, -32.25],
      ],
      [2.4, 6.75, 11.1]
    );
    wing(
      b,
      glass,
      [
        [8.55, -31.75],
        [8.8, -24.6],
      ],
      [3.6]
    );
    cupola(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

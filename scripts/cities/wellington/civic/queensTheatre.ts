import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import {
  bullnose,
  lamps,
  plainWindows,
  returns,
  shade,
  shopRow,
} from "./upperCubaParts";
import type { Civic } from "./types";

// The former Queen's Picture Theatre, 181 Cuba Street (1916), with the
// restaurant Loretta in it: a small red front between two pillars, its top
// drawn up in a wave with two points under a scrolled crest, white lines that
// follow it, and two wide windows under one flat arch.
//
// The council's block is behind it, with its roof. The front is off David
// Nind's photo of it from over the road (2019), and its sides and back are off
// the council's aerial photos (2022), which the sizes are from.
//
// Guessed: the restaurant's inside, only shapes against its lamps, and the
// foot of its front, which cars hide.

const RED = 0x5c5c5c;
const GREY = 0x868686;
const WHITE = 0xc4c4c4;
const FRAME = 0x565656;
const PIER = 0xa2a2a2;

const LINE: Place[] = [
  [-13.2, -11.7],
  [-17.04, -3],
];

const TOP = 9.8;
const VERANDAH = 4.52;
const SILL = 5.13;

const ground = (u: number) => -0.1 + u * 0.022;

/** The theatre's lines: how high each is, along the wall. */
type Line = readonly Span[];

const EDGE: Line = [
  [1.27, 9.5],
  [1.9, 9.68],
  [2.6, 9.8],
  [3.3, 9.88],
  [3.75, 9.96],
  [4.05, 10.08],
  [4.27, 10.26],
  [4.42, 10.1],
  [4.63, 10.04],
  [4.84, 10.1],
  [4.98, 10.26],
  [5.2, 10.08],
  [5.5, 9.96],
  [5.95, 9.88],
  [6.65, 9.8],
  [7.35, 9.68],
  [7.97, 9.5],
];

const wave = (low: number, mid: number, peak: number): Line => [
  [1.27, low],
  [2, low + (mid - low) * 0.62],
  [2.8, low + (mid - low) * 0.92],
  [3.4, mid],
  [3.85, mid + (peak - mid) * 0.18],
  [4.25, mid + (peak - mid) * 0.52],
  [4.62, peak],
  [4.99, mid + (peak - mid) * 0.52],
  [5.39, mid + (peak - mid) * 0.18],
  [5.84, mid],
  [6.44, low + (mid - low) * 0.92],
  [7.24, low + (mid - low) * 0.62],
  [7.97, low],
];

/** The heads of the two windows, and the one flat arch over both. */
const HEADS: [Line, Line] = [
  [
    [1.27, 7.02],
    [1.75, 7.16],
    [2.4, 7.26],
    [3.1, 7.29],
    [3.75, 7.2],
    [4.38, 7],
  ],
  [
    [4.86, 7],
    [5.5, 7.2],
    [6.15, 7.29],
    [6.85, 7.26],
    [7.5, 7.16],
    [7.97, 7.02],
  ],
];

const ARCH: Line = [
  [1.27, 7.08],
  [2, 7.36],
  [2.8, 7.6],
  [3.6, 7.76],
  [4.62, 7.84],
  [5.64, 7.76],
  [6.44, 7.6],
  [7.24, 7.36],
  [7.97, 7.08],
];

/** Where a line is at `u`. */
function on(line: Line, u: number) {
  const i = Math.min(
    Math.max(
      1,
      line.findIndex(([x]) => x >= u)
    ),
    line.length - 1
  );

  const [[p, y], [q, z]] = [line[i - 1], line[i]];

  return y + ((z - y) * (u - p)) / (q - p);
}

/** The sheet between two lines that share their ends, `v` out. */
function between(wall: Elevation, low: Line, high: Line, v: number) {
  const steps = [...new Set([...low, ...high].map(([u]) => u))].toSorted(
    (p, q) => p - q
  );

  for (let i = 1; i < steps.length; i++) {
    const [l, r] = [steps[i - 1], steps[i]];
    sheet(
      wall,
      [
        [l, on(low, l)],
        [r, on(low, r)],
        [r, on(high, r)],
        [l, on(high, l)],
      ],
      v
    );
  }
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const pillars: Span[] = [
    [0, 1.27],
    [7.97, length],
  ];

  const middle: Span = [1.27, 7.97];

  // The red wall over the windows, and the grey between it and them.
  b.use(RED);
  between(wall, ARCH, EDGE, 0);
  b.use(GREY);

  for (const [i, line] of HEADS.entries()) {
    const [l, r]: Span = i ? [4.62, 7.97] : [1.27, 4.62];

    const over = [
      [l, on(ARCH, l)],
      ...ARCH.filter(([u]) => u > l && u < r),
      [r, on(ARCH, r)],
    ] satisfies Span[];

    const under: Line = i ? [[l, 6.96], ...line] : [...line, [r, 6.96]];
    between(wall, under, over, 0);
  }

  for (const [i, line] of HEADS.entries()) {
    const u: Span = i ? [4.86, 7.97] : [1.27, 4.38];
    window(wall, glass, u, line);
  }

  // White lines: the ribbon's two, the arch, the windows' own and the ring.
  const [upper, lower] = [wave(8.9, 9.13, 9.78), wave(8.42, 8.68, 9.24)];
  b.use(GREY);
  between(wall, lower, upper, 0.03);
  b.use(WHITE);
  wall.band(upper, 0.09, 0.09);
  wall.band(
    lower.map(([u, y]): Span => [u, y - 0.09]),
    0.09,
    0.09
  );
  wall.band(ARCH, 0.09, 0.11);

  for (const line of HEADS) wall.band(line, 0.08, 0.09);
  wall.block([4.38, 4.86], [SILL, 6.98], 0.06, -0.2);
  wall.shape(
    [
      [4.36, 7.06],
      [4.62, 6.84],
      [4.88, 7.06],
    ],
    0.1
  );
  wall.disc(4.62, 7.42, 0.47, 0.13, { sides: 16, back: 0 });
  b.use(GREY);
  wall.disc(4.62, 7.42, 0.38, 0.14, { sides: 16 });

  // The wave's own white edge, its top, and the crest behind it.
  b.use(WHITE);
  wall.band(
    EDGE.map(([u, y]): Span => [u, y - 0.08]),
    0.08,
    0.07,
    -0.35
  );
  crest(wall);

  for (const [i, u] of pillars.entries()) {
    b.use(RED);
    wall.block(u, [VERANDAH - 0.4, TOP], 0.08, -0.5);
    b.use(GREY);
    const panel: Span = i ? [length - 0.92, length - 0.4] : [0.36, 0.88];
    patch(wall, panel, [7.98, 9.1], 0.09);
    patch(wall, panel, [SILL + 0.05, 7.6], 0.09);
    b.use(0x7c7c7c);
    wall.block([u[0], u[1]], [4.86, SILL], 0.2);
  }

  b.use(0x7c7c7c);
  wall.moulding(middle, [
    [0, 4.82],
    [0.08, 4.86],
    [0.14, 5],
    [0.14, 5.08],
    [-0.2, SILL],
  ]);
  b.use(0x969696);
  patch(wall, [0, length], [VERANDAH - 0.3, 4.86], 0.01);
}

/** One of the two wide windows: five lights, with small panes in two below. */
function window(wall: Elevation, glass: PaneBuilder, [l, r]: Span, line: Line) {
  const { b } = wall;
  const v = -0.2;
  const every = (r - l) / 5;
  const rail = 6.12;

  // The sides and the head of the opening.
  b.use(shade(WHITE, 0.8));

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    wall.face(
      [
        [u, SILL, 0],
        [u, SILL, v],
        [u, on(line, u), v],
        [u, on(line, u), 0],
      ],
      [side, 0, 0]
    );

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    wall.face(
      [
        [p[0], p[1], v],
        [q[0], q[1], v],
        [q[0], q[1], 0],
        [p[0], p[1], 0],
      ],
      [0, -1, 0]
    );
  }

  for (let i = 0; i < 5; i++) {
    const u: Span = [l + every * i, l + every * (i + 1)];
    const tall = Math.max(on(line, u[0]), on(line, u[1]));
    wall.glaze(
      glass,
      { u, y: [SILL, tall + 0.03] },
      {
        v,
        across: 1,
        lit: 1,
        glow: 0x74 + (i % 2) * 10,
        seed: l * 5 + i,
      }
    );
    b.use(FRAME);

    for (const x of i ? [u[0]] : [u[0] + 0.03])
      patch(wall, around(x, 0.035), [SILL, on(line, x)], v + 0.03);

    if (i === 1 || i === 3) continue;
    patch(wall, around((u[0] + u[1]) / 2, 0.014), [SILL, rail], v + 0.03);
    patch(wall, u, around((SILL + rail) / 2, 0.014), v + 0.03);
  }

  b.use(FRAME);
  patch(wall, around(r - 0.03, 0.035), [SILL, on(line, r)], v + 0.03);
  patch(wall, [l, r], [SILL, SILL + 0.09], v + 0.03);
  patch(wall, [l, r], around(rail, 0.035), v + 0.035);
  // Two lamps on their cords, upstairs.
  b.use(0x808080, 0xffffff);

  for (const [x, y] of [
    [l + every * 3.1, 6.55],
    [l + every * 3.5, 5.75],
  ])
    wall.disc(x, y, 0.07, v + 0.03, { sides: 6 });
}

/** The stepped and scrolled crest behind the wave. */
function crest(wall: Elevation) {
  const { b } = wall;
  const [v, back] = [-0.2, -0.62];
  b.use(RED);
  wall.block([3.26, 5.98], [9.4, 10.42], v, back);

  // Its rounded middle, from side to side.
  const half: Span[] = [
    [1.12, 10.42],
    [0.98, 10.72],
    [0.72, 10.86],
    [0.6, 11],
    [0.42, 11.1],
  ];

  wall.shape(
    [
      ...half.map(([u, y]): Span => [4.62 + u, y]),
      ...half.toReversed().map(([u, y]): Span => [4.62 - u, y]),
    ],
    v,
    back
  );

  for (const side of [-1, 1])
    wall.disc(4.62 + side * 1.24, 10.5, 0.13, v + 0.03, { sides: 7, back });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;

  front(wall, glass);
  returns(wall, RED, [-1.2, TOP]);
  bullnose(wall, [0.06, length + 0.1], {
    high: VERANDAH,
    low: 3.3,
    reach: 2.75,
    paint: 0x5e5e5e,
    rib: 0x545454,
    gutter: WHITE,
  });

  shopRow(
    wall,
    glass,
    [
      { u: [0.12, 1], dark: true },
      { u: [1.55, 4.1], across: 2, over: 4, show: "tables" },
      { u: [4.95, 7.25], across: 2, over: 4, show: "tables" },
      { u: [7.38, 8.3], door: true, across: 1, over: 1 },
    ],
    {
      foot: ground,
      top: 3.4,
      up: VERANDAH,
      line: 2.68,
      tone: 0x4a4a4a,
      frame: 0x4a4a4a,
      riser: 0.95,
      seed: 97,
    }
  );
  b.use(PIER);

  for (const u of [
    [1, 1.5],
    [4.14, 4.9],
    [8.5, length],
  ] satisfies Span[])
    wall.block(u, [-0.8, VERANDAH - 0.3], 0.06);
  lamps(wall, [0.6, length - 0.6], 3.2, 1.5, 2.8);

  // Down its side: a steel window, boards over two more, and three below.
  const side = new Elevation(b, [21.6, 4.2], [7.3, -2.2]);
  plainWindows(side, glass, [{ u: [4.4, 6.4], y: [5.5, 7.7] }], {
    paint: 0xa8a8a8,
    sill: 0x9a9a9a,
    meet: 0,
    grid: [3, 6],
  });
  b.use(0xb8b8b8);

  for (const u of [
    [7.2, 9.3],
    [10.1, 12.2],
  ] satisfies Span[])
    side.block(u, [7, 7.72], 0.06);
  plainWindows(
    side,
    glass,
    [
      [5.1, 5.8],
      [7.8, 8.65],
      [10.7, 11.5],
    ].map(([l, r]) => ({ u: [l, r], y: [2.3, 3.4] })),
    { paint: 0x8a8a8a, sill: 0xb0b0b0 }
  );

  const back = new Elevation(b, [17.2, 12.6], [21, 4]);
  plainWindows(back, glass, [{ u: [5.4, 7.6], y: [6, 7.9] }], {
    paint: 0xa0a0a0,
    sill: 0xa8a8a8,
    meet: 0,
    grid: [3, 6],
  });
  b.use(0x5a5a5a);
  back.block(around(3.65, 0.07), [0, 8.2], 0.12);

  return { solid: b.build(), glass: glass.build() };
}

export const queensTheatre: Civic = {
  id: "queens-theatre",
  name: "Queen’s Picture Theatre",
  osm: 267162743,
  site: [1748653, 5427042.8, 12.1],
  create,
};

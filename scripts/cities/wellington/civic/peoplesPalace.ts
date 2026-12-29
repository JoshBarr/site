import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pilaster, scroll, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { iron } from "./shopParts";
import { widthOf } from "./letters";
import { facing, pedestal, plainly, spot, wire } from "./teAroParts";
import type { Civic } from "./types";

// The People's Palace at 207 to 219 Cuba Street, the Salvation Army's
// temperance hotel and now Naumi's: a narrow front of 1904 with a shell on its
// gable, another floor put over that in 2003, and beside them the five wide
// floors of 1916.
//
// The council's block is behind them, with its roofs and its back, less its
// two front walls and what hung off them. The fronts are from photos on
// Wikimedia Commons by Tom Ackroyd (2023), Mike Linksvayer (2010) and Ewan
// Munro (2009), and one of Naumi's sign; how wide and how high they are, and
// the small windows of the wings behind, from the council's survey of 2022.
//
// Guessed: the shops under the verandahs, of which photos show only parts, and
// which of them are lit.

const WALL = 0xa4a4a4;
const TRIM = 0xb0b0b0;
const CREAM = 0xbcbcbc;
const PEBBLE = 0x929292;
const SHADE = 0x6c6c6c;
const FRAME = 0x545454;
const DARK = 0x444444;
const NEON = 0x585858;

/** The way Cuba Street's side faces, and the side to the north. */
const CUBA: Place = [-0.9135, -0.4067];
const NORTH: Place = [0.4067, -0.9135];
const SOUTH: Place = [-0.4067, 0.9135];
const FACE = 24.95;
const LOW = -1.4;

/** The front of 1916: its two ends, its pilasters and the bay in the middle. */
const WIDE: Span = [-19.4, 8.95];
const PIERS = [-18.85, -14.65, -10.5, 0.35, 4.3, 8.4];
const HALF = 0.35;
const CENTRE: Span = [-6.88, -3.46];
const MIDDLE = -5.17;
const OUT = 0.3;

/** Its bays, between the pilasters and that. */
const BAYS: Span[] = [
  [PIERS[0] + HALF, PIERS[1] - HALF],
  [PIERS[1] + HALF, PIERS[2] - HALF],
  [PIERS[2] + HALF, CENTRE[0]],
  [CENTRE[1], PIERS[3] - HALF],
  [PIERS[3] + HALF, PIERS[4] - HALF],
  [PIERS[4] + HALF, PIERS[5] - HALF],
];

const SIDES: Span[] = [
  [WIDE[0], CENTRE[0]],
  [CENTRE[1], WIDE[1]],
];

const COVER = 3.92;
const TOP = 18.6;

/** Floors with arches: sill, where the arch springs, its crown and the ledge. */
const ARCHES = [
  { sill: 9.6, cap: 11.3, crown: 11.92, ledge: 12.5 },
  { sill: 13.5, cap: 15.05, crown: 15.62, ledge: 16.15 },
];

const pairs = ([l, r]: Span) => [-0.78, 0.78].map((k) => (l + r) / 2 + k);

/** A ledge along the front and round its middle bay, from [out, up]s. */
function ledge(e: Elevation, outline: readonly Span[], paint = TRIM) {
  e.b.use(paint);

  for (const span of SIDES) e.moulding(span, [...outline]);
  e.moulding(
    CENTRE,
    outline.map(([v, y]) => [v + OUT, y])
  );
}

/** What's in a window: one light over two that open, in a dark red frame. */
const casement = (
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  v: number,
  band?: Parameters<typeof plainly>[3]["band"]
) => plainly(e, glass, hole, { v, paint: FRAME, meet: 0.7, across: 2, band });

function tall(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const upper = ARCHES.map(({ sill, crown }, i) =>
    BAYS.flatMap((bay) =>
      pairs(bay).map((u): Opening => ({
        u: around(u, i ? 0.47 : 0.5),
        y: [sill, crown],
        rise: 0.3,
      }))
    )
  );

  const lower = BAYS.flatMap((bay) =>
    pairs(bay).map((u): Opening => ({ u: around(u, 0.56), y: [5.7, 8.02] }))
  );

  const small = BAYS.map(([l, r]): Opening => ({
    u: [l + 0.45, r - 0.45],
    y: [4.3, 4.72],
  }));

  const middles: Opening[] = [
    { u: around(MIDDLE, 0.47), y: [5.7, 7.98], rise: 0.2 },
    { u: around(MIDDLE, 0.47), y: [9.6, 11.92], rise: 0.3 },
    { u: around(MIDDLE, 0.42), y: [13.5, 15.62], rise: 0.3 },
  ];

  b.use(WALL);

  for (const span of SIDES) {
    const mine = (hole: Opening) => hole.u[0] > span[0] && hole.u[1] < span[1];

    e.skin(span, [3.5, 8.8], 0, [...small, ...lower].filter(mine), -0.24);
    e.skin(span, [8.8, 12.6], 0, upper[0].filter(mine), -0.24);
    e.skin(span, [12.6, 17.6], 0, upper[1].filter(mine), -0.24);
  }

  b.use(TRIM);
  e.skin(CENTRE, [3.5, 17.6], OUT, middles, -0.1);

  for (const u of CENTRE)
    e.face(
      [
        [u, 3.5, 0],
        [u, 3.5, OUT],
        [u, 17.6, OUT],
        [u, 17.6, 0],
      ],
      [u - MIDDLE, 0, 0]
    );

  for (const hole of lower) casement(e, glass, hole, -0.2);

  for (const hole of small)
    plainly(e, glass, hole, {
      v: -0.12,
      paint: FRAME,
      meet: 0,
      across: 3,
      lit: 1,
    });

  middles.forEach((hole, i) => {
    casement(e, glass, hole, -0.05);
    b.use(CREAM);
    e.surround(
      { ...hole, y: [hole.y[1] - (hole.rise ?? 0) - 0.4, hole.y[1]] },
      0.13,
      OUT + 0.07,
      OUT
    );
    scroll(
      e,
      MIDDLE,
      [hole.y[1], hole.y[1] + (i ? 0.42 : 0.2)],
      0.09,
      0.16,
      OUT
    );

    // The ledge that its arch springs from.
    const y = hole.y[1] - 0.62;

    for (const [l, r] of [
      [CENTRE[0], hole.u[0]],
      [hole.u[1], CENTRE[1]],
    ] satisfies Span[])
      e.block([l - 0.05, r + 0.05], [y - 0.14, y], OUT + 0.1, 0);
  });

  ARCHES.forEach(({ cap, ledge: over }, i) => {
    for (const hole of upper[i]) {
      casement(e, glass, hole, -0.2, {
        from: cap,
        wide: 0.13,
        out: 0.05,
        tone: CREAM,
      });
      e.block(
        around((hole.u[0] + hole.u[1]) / 2, 0.08),
        [hole.y[1] - 0.02, over],
        0.12,
        0,
        "hung"
      );
    }
  });

  // Plain piers on either side of each window, their heads a small ledge.
  for (const [k, bay] of BAYS.entries())
    for (const [holes, foot, head] of [
      [lower, 5.7, 7.98],
      [upper[0], ARCHES[0].sill, ARCHES[0].cap],
      [upper[1], ARCHES[1].sill, ARCHES[1].cap],
    ] as const) {
      const [p, q] = [holes[k * 2], holes[k * 2 + 1]];
      b.use(TRIM);

      for (const [l, r] of [
        [bay[0], p.u[0]],
        [p.u[1], q.u[0]],
        [q.u[1], bay[1]],
      ] satisfies Span[])
        e.block([l - 0.05, r + 0.05], [head - 0.14, head], 0.14, 0, "hung");

      e.block([p.u[1], q.u[0]], [foot, head - 0.14], 0.07, 0, "upright");
    }

  panels(e);
  piers(e);
}

/** A panel with its corners cut off, in a plain rim. */
function panel(e: Elevation, u: number, [low, high]: Span, half: number) {
  const outline = (by: number): Span[] => {
    const cut = 0.14;
    const [l, r] = [u - half + by, u + half - by];

    return [
      [l + cut, low + by],
      [r - cut, low + by],
      [r, low + by + cut],
      [r, high - by - cut],
      [r - cut, high - by],
      [l + cut, high - by],
      [l, high - by - cut],
      [l, low + by + cut],
    ];
  };

  e.b.use(TRIM);
  sheet(e, outline(0), 0.03);
}

function panels(e: Elevation) {
  const { b } = e;

  for (const bay of BAYS)
    for (const [i, u] of pairs(bay).entries()) {
      const at = u + (i ? 0.05 : -0.05);
      panel(e, at, [8.5, 9.24], 0.72);
      panel(e, at, [12.7, 13.16], 0.6);

      for (const [low, high, half, paint] of [
        [8.56, 9.18, 0.66, PEBBLE],
        [12.75, 13.11, 0.55, WALL],
      ]) {
        b.use(paint);
        patch(e, around(at, half - 0.06), [low + 0.05, high - 0.05], 0.036);
      }
    }
}

/** Pilasters with rough panels in them, from the verandah to the cornice. */
function piers(e: Elevation) {
  const { b } = e;

  for (const u of PIERS) {
    b.use(TRIM);
    e.block(around(u, HALF), [3.5, 5.5], 0.14, 0, "upright");

    for (const [low, high] of [
      [5.7, 8.15],
      [9.6, 12.5],
      [13.5, 16.15],
      [16.75, 17.6],
    ]) {
      b.use(TRIM);
      e.block(around(u, HALF), [low, high], 0.14, 0, "upright");
      b.use(PEBBLE);
      patch(e, around(u, 0.17), [low + 0.25, high - 0.2], 0.146);
    }

    // It steps out at every floor.
    b.use(CREAM);

    for (const [low, high] of [
      [8.3, 9.4],
      [12.62, 13.3],
      [16.25, 16.75],
    ]) {
      e.block(around(u, HALF + 0.05), [low - 0.15, high + 0.2], 0.24);
      b.use(WALL);
      patch(e, around(u, 0.2), [low + 0.1, high - 0.05], 0.246);
      b.use(CREAM);
    }
  }
}

/** Its name's first word, whose apostrophe the letters don't have. */
function peoples(
  e: Elevation,
  [u, y, v]: readonly [number, number, number],
  size: number,
  options: Parameters<Elevation["letters"]>[3]
) {
  const [first, last] = ["PEOPLE", "S"].map((word) => widthOf(word) * size);
  const gap = size * 0.42;
  const left = u - (first + gap + last) / 2;
  e.letters("PEOPLE", [left + first / 2, y, v], size, options);
  e.letters("S", [left + first + gap + last / 2, y, v], size, options);
  e.block(
    around(left + first + gap / 2, size * 0.075),
    [y + size * 0.68, y + size],
    v + (options?.depth ?? 0.03),
    v
  );
}

/** The frieze, the cornice and the parapet of 1916, and its words. */
function crown(e: Elevation) {
  const { b } = e;

  const outlines: Span[][] = [
    [
      [0, 5.46],
      [0.16, 5.52],
      [0.16, 5.66],
      [-0.1, 5.7],
    ],
    [
      [0, 8.12],
      [0.1, 8.15],
      [0.16, 8.26],
      [0.16, 8.32],
      [0, 8.36],
    ],
    ...ARCHES.flatMap(({ sill, ledge: over }): Span[][] => [
      [
        [0, sill - 0.24],
        [0.14, sill - 0.16],
        [0.18, sill - 0.04],
        [-0.1, sill],
      ],
      [
        [0, over],
        [0.1, over + 0.02],
        [0.1, over + 0.11],
        [0, over + 0.13],
      ],
    ]),
  ];

  for (const outline of outlines) ledge(e, outline);

  // Little round arches with a drop between each, under the cornice.
  for (const [l, r] of BAYS) {
    b.use(CREAM);
    e.block([l, r], [17.02, 17.5], 0.1, 0);
    const n = Math.round((r - l) / 0.5);

    for (let i = 0; i < n; i++) {
      const u = l + ((r - l) * (i + 0.5)) / n;
      const wide = (r - l) / n / 2 - 0.05;
      b.use(SHADE);
      sheet(
        e,
        [
          [u - wide, 17.02],
          [u + wide, 17.02],
          [u + wide * 0.75, 17.2],
          [u, 17.28],
          [u - wide * 0.75, 17.2],
        ],
        0.106
      );

      if (!i) continue;
      b.use(CREAM);
      e.disc(l + ((r - l) * i) / n, 16.96, 0.09, 0.108, { sides: 6 });
    }
  }

  ledge(e, [
    [0, 17.52],
    [0.12, 17.58],
    [0.12, 17.74],
    [0.2, 17.78],
    [0.2, 18.02],
    [0.72, 18.06],
    [0.8, 18.2],
    [0.8, 18.32],
    [0.1, TOP],
    [-0.6, TOP],
    [-0.6, 17],
  ]);
  b.use(CREAM);

  for (const span of SIDES)
    e.row([span[0] + 0.1, span[1] - 0.1], [17.8, 18.04], 0.62, 0.7, 0.2, 0.2);
  e.row(
    [CENTRE[0] + 0.1, CENTRE[1] - 0.1],
    [17.8, 18.04],
    OUT + 0.62,
    0.7,
    0.2,
    OUT + 0.2
  );

  for (const u of PIERS)
    pedestal(e, u, HALF, [TOP - 0.02, 19.3], {
      v: 0.12,
      back: -0.55,
      tone: TRIM,
      top: "flat",
      over: 0.07,
    });

  // A round-topped piece over the middle bay.
  const half = 1.62;

  const line = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i): Span => {
    const t = i / 4 - 1;

    return [
      MIDDLE + t * half,
      19.95 - 0.88 * (1 - Math.sqrt(1 - 0.62 * t * t)),
    ];
  });

  b.use(TRIM);
  e.shape(
    [[MIDDLE - half, TOP - 0.02], ...line, [MIDDLE + half, TOP - 0.02]],
    OUT + 0.1,
    -0.5
  );
  b.use(CREAM);
  e.band(line, 0.14, OUT + 0.24, -0.55);
  e.block(around(MIDDLE, half + 0.16), [19.1, 19.28], OUT + 0.2, -0.5);

  const words = { depth: 0.05, flat: true, weight: 0.2 } as const;

  for (const [text, y, size] of [
    ["TREKKERS", 17.02, 0.4],
    ["HOTEL", 16.42, 0.4],
    ["1916", 12.98, 0.2],
    ["PEOPLE’S", 12.66, 0.24],
    ["PALACE", 8.52, 0.62],
  ] as const) {
    const at = [MIDDLE, y, OUT] as const;
    b.use(0xd8d8d8);

    if (text === "PEOPLE’S") peoples(e, at, size, words);
    else e.letters(text, at, size, words);
  }
}

/** The front of 1904, its three pilasters and the four windows on each floor. */
const OLD: Span = [-28.36, -19.55];
const POSTS = [-28.02, -23.95, -19.9];
const PAIRS = [-26.58, -25.24, -22.68, -21.34];

const FLOORS = [
  { sill: 4.85, crown: 7.02, ledge: 7.35 },
  { sill: 8.42, crown: 10.55, ledge: 10.86 },
];

function old(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const holes = FLOORS.map(({ sill, crown: top }) =>
    PAIRS.map((u): Opening => ({
      u: around(u, 0.36),
      y: [sill, top],
      rise: 0.36,
    }))
  );

  b.use(WALL);
  e.skin(OLD, [3.4, 7.8], 0, holes[0], -0.24);
  e.skin(OLD, [7.8, 11.3], 0, holes[1], -0.24);

  FLOORS.forEach(({ sill, ledge: over }, i) => {
    for (const hole of holes[i]) {
      const [l, r] = hole.u;
      const spring = hole.y[1] - 0.36;

      plainly(e, glass, hole, {
        v: -0.2,
        paint: FRAME,
        meet: 0.52,
        band: { from: spring, wide: 0.22, out: 0.06, tone: CREAM },
      });

      // The pilasters that its arch stands on, and the carved keystone.
      for (const jamb of [
        [l - 0.23, l],
        [r, r + 0.23],
      ] satisfies Span[]) {
        e.block(jamb, [sill, spring - 0.12], 0.09, 0, "upright");
        e.block(
          [jamb[0] - 0.04, jamb[1] + 0.04],
          [spring - 0.13, spring],
          0.15,
          0
        );
      }

      scroll(e, (l + r) / 2, [hole.y[1] - 0.03, over + 0.02], 0.1, 0.2);
    }

    b.use(CREAM);

    for (const [l, r] of [
      [PAIRS[0] - 0.72, PAIRS[1] + 0.72],
      [PAIRS[2] - 0.72, PAIRS[3] + 0.72],
    ] satisfies Span[]) {
      e.block([l, r], [sill - 0.16, sill], 0.2, -0.22);

      for (const t of [0.09, 0.5, 0.91])
        e.block(
          around(l + (r - l) * t, 0.11),
          [sill - 0.44, sill - 0.16],
          0.14,
          0,
          "hung"
        );
    }

    e.moulding(OLD, [
      [0, over],
      [0.07, over + 0.02],
      [0.07, over + 0.09],
      [0, over + 0.11],
    ]);

    for (const [k, u] of POSTS.entries())
      pilaster(
        e,
        u,
        k === 1 ? 0.24 : 0.3,
        [sill - (i ? 0.28 : 0.9), over + 0.04],
        0.13,
        { tone: CREAM, grooves: 4, order: "scrolls" }
      );
  });

  // The cornices over each floor, stopped by a block over the end pilasters.
  for (const [low, brackets] of [
    [7.46, 0],
    [10.98, 1],
  ]) {
    b.use(CREAM);
    e.moulding(OLD, [
      [0, low],
      [0.12, low + 0.04],
      [0.14, low + 0.22],
      [0.42, low + 0.28],
      [0.48, low + 0.42],
      [0.48, low + 0.52],
      [0, low + 0.62],
    ]);

    for (const u of [POSTS[0], POSTS[2]]) {
      e.block(around(u, 0.34), [low + 0.16, low + 0.64], 0.6);

      for (const side of [-0.14, 0.14])
        scroll(e, u + side, [low - 0.02, low + 0.18], 0.09, 0.4);
    }

    if (brackets)
      e.row([-27.2, -20.7], [low + 0.06, low + 0.27], 0.36, 0.78, 0.17, 0.1);
  }

  gable(e);

  // Its north end, up to the corner, and the ledge behind the gable.
  const end = facing(b, NORTH, -OLD[0]);
  b.use(WALL);
  patch(end, [23.3, FACE], [LOW, 12.9], 0);
  flat(
    b,
    [
      spot(CUBA, OLD[0], FACE - 0.1),
      spot(CUBA, OLD[1], FACE - 0.1),
      spot(CUBA, OLD[1], 23.1),
      spot(CUBA, OLD[0], 23.1),
    ],
    11.9
  );
}

/** The gable of 1904, with its words and the shell in the middle. */
function gable(e: Elevation) {
  const { b } = e;
  const middle = POSTS[1];
  const back = -0.34;

  // An S on each side, up to a point with a round top.
  const rise: Span[] = [
    [1.42, 13.08],
    [1.2, 13.1],
    [0.92, 13.22],
    [0.66, 13.46],
    [0.42, 13.78],
    [0.2, 13.98],
    [0, 14.05],
  ];

  const line: Span[] = [
    ...rise.map(([u, y]): Span => [middle - u, y]),
    ...rise
      .slice(0, -1)
      .toReversed()
      .map(([u, y]): Span => [middle + u, y]),
  ];

  b.use(WALL);
  e.block(OLD, [11.5, 12.78], 0, back);

  // In slices, as the whole isn't convex.
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    for (const [v, side] of [
      [0, 1],
      [back, -1],
    ])
      e.face(
        [
          [p[0], 12.7, v],
          [q[0], 12.7, v],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [0, 0, side]
      );
  }

  b.use(CREAM);
  e.band(line, 0.13, 0.14, back - 0.06);

  for (const side of [-1, 1]) {
    const [near, far] = [middle + side * 1.42, middle + side * 3.75];
    const span: Span = side < 0 ? [far, near] : [near, far];
    e.block(span, [12.78, 12.94], 0.14, back - 0.06);
    e.block(around(middle + side * 1.62, 0.24), [12.6, 13.16], 0.16, back);

    // The curl that leans on it.
    e.disc(middle + side * 2.15, 13.12, 0.17, 0.08, { sides: 9, back: -0.06 });
    e.shape(
      [
        [middle + side * 1.86, 12.94],
        [middle + side * 3, 12.94],
        [middle + side * 2.3, 13.08],
        [middle + side * 1.86, 13.36],
      ],
      0.05,
      -0.04
    );
    b.use(SHADE);
    e.disc(middle + side * 2.15, 13.12, 0.07, 0.086, { sides: 6 });
    b.use(CREAM);

    // An end pier with a round head.
    const u = middle + side * 4.06;
    pedestal(e, u, 0.32, [11.55, 13], {
      v: 0.12,
      back: back - 0.04,
      tone: CREAM,
      top: "arch",
      rise: 0.26,
      over: 0.06,
    });
  }

  const words = { depth: 0.07, weight: 0.24, flat: true } as const;
  b.use(0xd4d4d4);
  peoples(e, [middle - 2.3, 12.02, 0], 0.4, words);
  e.letters("PALACE.", [middle + 2.32, 12.02, 0], 0.4, words);

  // The year on its scroll, and the shell's ribs that fan out from that.
  e.block(around(middle, 0.86), [11.98, 12.32], 0.1);
  e.block(around(middle, 0.7), [12.32, 12.42], 0.1);
  b.use(SHADE);
  e.letters("1904", [middle, 12.06, 0.1], 0.25, {
    depth: 0.02,
    weight: 0.2,
    flat: true,
  });

  for (let i = 0; i < 11; i++) {
    const angle = Math.PI * (0.04 + 0.092 * i);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

    const at = (reach: number, side: number): Span => [
      middle + cos * reach - sin * side,
      12.42 + sin * reach + cos * side,
    ];

    b.use(i % 2 ? CREAM : 0xd0d0d0);
    e.shape(
      [at(0.12, 0), at(0.62, -0.075), at(0.76, 0), at(0.62, 0.075)],
      0.07
    );
  }
}

/** The floor that was put over it, back from the street, on the block's wall. */
function newer(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, CUBA, 23.68);
  const middle = -23.9;
  const v = 0.05;

  const holes = [-2.68, -1.45, 1.47, 2.7].map((u): Opening => ({
    u: around(middle + u, 0.38),
    y: [15.45, 17.4],
    rise: 0.38,
  }));

  b.use(WALL);
  e.skin([-28.4, -19.4], [11.8, 18.6], v + 0.06, holes, v);

  for (const hole of holes) {
    b.use(DARK);
    patch(e, hole.u, hole.y, v + 0.005);
    plainly(e, glass, hole, {
      v: v + 0.03,
      paint: FRAME,
      meet: 0.5,
      band: { from: 16.9, wide: 0.17, out: v + 0.12, tone: CREAM },
    });
    e.block(
      around((hole.u[0] + hole.u[1]) / 2, 0.08),
      [17.42, 17.76],
      v + 0.18,
      v,
      "hung"
    );
  }

  b.use(CREAM);

  for (const [l, r] of [
    [-3.35, -0.8],
    [0.82, 3.36],
  ])
    e.block([middle + l, middle + r], [15.28, 15.45], v + 0.24, v);

  e.moulding(
    [-28.4, -19.4],
    [
      [v, 17.76],
      [v + 0.12, 17.78],
      [v + 0.12, 17.86],
      [v, 17.88],
    ]
  );
  e.moulding(
    [-28.46, -19.4],
    [
      [v, 18.3],
      [v + 0.16, 18.34],
      [v + 0.7, 18.42],
      [v + 0.78, 18.56],
      [v + 0.78, 18.72],
      [v + 0.5, 18.76],
      [v + 0.5, 19.14],
      [v - 0.1, 19.16],
    ]
  );
  e.row([-28, -19.8], [18.12, 18.36], v + 0.55, 0.82, 0.18, v + 0.06);

  for (const u of [-28.02, middle, -19.8])
    pilaster(e, u, u === middle ? 0.22 : 0.3, [11.8, 18.1], v + 0.16, {
      tone: CREAM,
      back: v,
      order: "scrolls",
    });

  for (const [text, u] of [
    ["20", -0.62],
    ["03", 0.62],
  ] as const)
    e.letters(text, [middle + u, 17.32, v + 0.06], 0.28, {
      depth: 0.05,
      weight: 0.22,
      flat: true,
    });
}

/** A line of a sign writer's brush, or of the tube that's bent to it. */
const NAUMI: Span[][] = [
  [
    [0, 0.05],
    [0.1, 0.42],
    [0.2, 0.52],
    [0.22, 0.02],
    [0.34, 0.38],
    [0.47, 0.52],
    [0.57, 0.4],
    [0.55, 0.1],
    [0.64, 0.02],
    [0.78, 0.14],
  ],
  [
    [1.2, 0.46],
    [1.02, 0.54],
    [0.86, 0.3],
    [0.93, 0.04],
    [1.08, 0.1],
    [1.22, 0.5],
    [1.2, 0.12],
    [1.29, 0.02],
    [1.42, 0.16],
    [1.5, 0.52],
    [1.48, 0.14],
    [1.6, 0.02],
    [1.75, 0.14],
    [1.84, 0.52],
    [1.82, 0.12],
    [1.92, 0.03],
    [2.04, 0.14],
    [2.14, 0.52],
    [2.12, 0.02],
    [2.24, 0.4],
    [2.36, 0.52],
    [2.42, 0.36],
    [2.42, 0.02],
    [2.54, 0.4],
    [2.67, 0.52],
    [2.74, 0.36],
    [2.72, 0.1],
    [2.82, 0.02],
    [2.96, 0.14],
    [3.06, 0.52],
    [3.04, 0.12],
    [3.14, 0.02],
    [3.32, 0.18],
  ],
  [
    [3.1, 0.72],
    [3.13, 0.8],
  ],
];

/** The hotel's name in red tube, `wide` m across, from the left. */
function naumi(e: Elevation, [u, y]: Span, wide: number, v: number) {
  const size = wide / 3.32;
  e.b.use(NEON, 0x8c8c8c);

  for (const line of NAUMI)
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]].map(([along, up]) =>
        e.at([u + along * size, y + (up + along * 0.035) * size, v])
      );

      wire(e.b, p, q, 0.055 * size);
    }
}

/** How high the footpath is: it climbs to the south. */
const ground = (u: number) => -0.8 + 0.0248 * (u + 18.6);

/** The hotel's door under a black canopy, between piers of marble. */
function entrance(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const hole: Opening = { u: around(MIDDLE, 0.98), y: [LOW, 2.7], rise: 0.9 };
  b.use(0x7c7c7c);
  e.skin(CENTRE, [LOW, 3.6], 0.12, [hole], -1.2);
  b.use(0x5e5e5e);

  for (const u of [CENTRE[0] + 0.33, CENTRE[1] - 0.33])
    e.block(around(u, 0.33), [LOW, 1.8], 0.2, 0);
  b.use(0x484848, 0x1c1c1c);
  patch(e, hole.u, hole.y, -1.19);
  b.use(0x646464);
  e.block(hole.u, [LOW, ground(MIDDLE) + 0.04], 0.2, -1.2);

  for (const side of [-0.48, 0.48])
    e.glaze(
      glass,
      {
        u: around(MIDDLE + side, 0.42),
        y: [ground(MIDDLE) + 0.12, 1.75],
      },
      { v: -1.05, across: 1, lit: 1, glow: 0x90, seed: 3 + side }
    );

  const box = around(MIDDLE, 2.25);
  b.use(0x464646);
  e.block(box, [3.16, 4.3], 2.75, 0);
  b.use(0xb0b0b0, 0x484848);
  e.face(
    [
      [box[0] + 0.1, 3.15, 0.2],
      [box[1] - 0.1, 3.15, 0.2],
      [box[1] - 0.1, 3.15, 2.65],
      [box[0] + 0.1, 3.15, 2.65],
    ],
    [0, -1, 0]
  );
  b.use(0x808080, 0xffffff);

  for (const u of [-1.4, 0, 1.4])
    e.block(around(MIDDLE + u, 0.14), [3.09, 3.15], 1.7, 1.42);
  b.use(0xb8b8b8, 0x6a6a6a);
  e.letters("HOTELS", [MIDDLE, 3.62, 2.75], 0.27, {
    depth: 0.03,
    flat: true,
  });
  naumi(e, [MIDDLE - 1.95, 4.42], 3.9, 2.45);
  b.use(DARK);

  for (const u of [-1.2, 0.95])
    wire(b, e.at([MIDDLE + u, 4.3, 1.5]), e.at([MIDDLE + u, 5.62, OUT]), 0.035);
}

/** The verandahs on their posts, and the shops behind. */
function covers(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const old: Span = [-28.4, -19.65];

  // Red iron, bent down at its edge, with a black board under that.
  iron(
    e,
    old,
    [
      [2.42, 3.72],
      [2.38, 3.98],
      [2.12, 4.2],
      [1.2, 4.42],
      [0, 4.6],
    ],
    { paint: 0x5e5e5e, rib: 0x646464, under: 0x4a4a4a, every: 0.3 }
  );
  b.use(DARK);
  e.block(old, [3.08, 3.74], 2.4, 2.3);

  for (const u of old)
    e.shape(
      [
        [u - 0.03, 3.08],
        [u + 0.03, 3.08],
        [u + 0.03, 3.72],
        [u - 0.03, 3.72],
      ],
      2.38,
      0
    );

  // Flat ones along 1916, one of them with striped boards.
  for (const [l, r, striped] of [
    [-19.55, -14.5, 0],
    [-14.5, -7.42, 1],
    [-2.9, 3, 0],
    [3, 9.1, 0],
  ]) {
    b.use(0x747474);
    e.face(
      [
        [l, 3.86, 0],
        [r, 3.86, 0],
        [r, 3.8, 2.1],
        [l, 3.8, 2.1],
      ],
      [0, 1, 0]
    );
    b.use(0x8c8c8c);
    e.face(
      [
        [l, 3.36, 0],
        [r, 3.36, 0],
        [r, 3.36, 2.1],
        [l, 3.36, 2.1],
      ],
      [0, -1, 0]
    );
    b.use(striped ? 0xc2c2c2 : 0x545454);
    e.block([l, r], [3.36, COVER], 2.12, 2.04);
    b.use(0x4a4a4a);

    if (striped)
      for (let u = l + 0.7; u < r - 0.8; u += 0.4)
        patch(e, [u, u + 0.2], [3.42, COVER - 0.03], 2.126);

    // A board at each end with a red boss on it.
    for (const u of [l + 0.33, r - 0.33]) {
      b.use(0xaeaeae);
      e.block(around(u, 0.33), [3.36, COVER + 0.05], 2.18, 2.04);
      b.use(NEON);
      e.disc(u, 3.66, 0.09, 2.2, { sides: 7 });
    }
  }

  for (const u of [
    -28.2, -24.1, -19.9, -14.75, -14.2, -8.2, -7.65, -2.65, -2.1, 2.7, 3.3,
    8.85,
  ]) {
    const v = u < -19.6 ? 2.3 : 2;
    const foot = ground(u) - 0.1;
    b.use(u < -19.6 ? DARK : 0x868686);
    b.sides = 5;
    b.cylinder(e.at([u, foot, v]), e.at([u, 3.4, v]), 0.045);
    b.sides = 8;
  }

  const row = facing(b, CUBA, FACE);

  const front = new Elevation(b, row.place(OLD[0], 0), row.place(CENTRE[0], 0));

  const next = new Elevation(b, row.place(CENTRE[1], 0), row.place(WIDE[1], 0));

  for (const [wall, from, list] of [
    [
      front,
      OLD[0],
      [
        { span: [0.35, 3.6], seed: 3 },
        { span: [3.9, 8.2], door: [3.95, 5], seed: 11 },
        { span: [9.2, 14.1], door: [11, 12], seed: 23 },
        { span: [14.9, 17.4], door: [16.3, 17.2], over: 3, seed: 31 },
        { span: [17.7, 21.2], over: 4, seed: 37 },
      ],
    ],
    [
      next,
      CENTRE[1],
      [
        { span: [0.3, 3], door: [1.1, 2.3], over: 4, seed: 41 },
        { span: [3.2, 5.3], over: 2, seed: 43 },
        { span: [6, 9], door: [7, 8], seed: 47 },
        { span: [9.3, 12.1], seed: 53 },
      ],
    ],
  ] satisfies [Elevation, number, Parameters<typeof shops>[2]][])
    shops(wall, glass, list, {
      foot: (u) => ground(from + u),
      top: 2.75,
      tone: 0x767676,
      frame: 0x505050,
      riser: 0.42,
      transom: 0.55,
      back: -0.2,
    });
}

/** The walls round the ends, and what's painted or fixed on them. */
function ends(b: ModelBuilder) {
  const north = facing(b, NORTH, -WIDE[0]);
  const south = facing(b, SOUTH, WIDE[1]);
  b.use(WALL);
  patch(north, [23, FACE], [11.8, TOP], 0);
  patch(south, [-FACE, -24], [LOW, TOP], 0);

  const wall = facing(b, NORTH, 28.4);
  b.use(0xc6c6c6);

  for (const [i, letter] of [..."HOTEL"].entries())
    wall.letters(letter, [22.95, 10.35 - i * 1.16, 0.02], 0.98, {
      depth: 0.06,
      weight: 0.18,
      font: "slab",
      flat: true,
    });

  naumi(wall, [16.6, 18.05], 2.6, 0.12);
  b.use(DARK);
  wall.letters("HOTELS", [18.2, 17.62, 0.02], 0.3, {
    depth: 0.05,
    flat: true,
  });
}

/**
 * The wings behind, white walls with three rows of small windows, which show
 * over the lower roofs round them.
 */
function rear(b: ModelBuilder, glass: PaneBuilder) {
  const north = facing(b, NORTH, 17.67);
  const back: Place = [0.9135, 0.4067];

  const rows: Span[] = [
    [6.2, 8.05],
    [9.9, 11.8],
    [13.95, 15.75],
  ];

  for (const [wall, places] of [
    [north, [-9.75, -7.85, -5.55, -3.55, -1.45, 0.65, 2.65, 4.45]],
    [facing(b, back, 12.39), [-6.3, -3.5, -1.1, 11, 13.5, 15.9]],
  ] as const)
    for (const u of places)
      for (const y of rows) {
        const [low, high] = y;
        b.use(TRIM);
        patch(wall, around(u, 0.46), [low - 0.14, high + 0.08], 0.02);
        b.use(DARK);
        patch(wall, around(u, 0.36), y, 0.035);
        wall.glaze(
          glass,
          { u: around(u, 0.36), y },
          {
            v: 0.06,
            across: 1,
            lit: 0.4,
            glow: 0x70,
            seed: u * 3 + low,
            look: { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 },
          }
        );
        b.use(FRAME);
        patch(wall, around(u, 0.36), around((low + high) / 2, 0.03), 0.08);
      }

  b.use(TRIM);

  for (const y of [5.3, 8.9, 12.4])
    patch(north, [-12.2, 6], around(y, 0.09), 0.03);

  b.use(0xc6c6c6);

  for (const [i, letter] of [..."HOTEL"].entries())
    north.letters(letter, [-11.4, 14.5 - i * 2.42, 0.02], 1.2, {
      depth: 0.06,
      weight: 0.18,
      font: "slab",
      flat: true,
    });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = facing(b, CUBA, FACE);

  tall(e, glass);
  crown(e);
  old(e, glass);
  newer(b, glass);
  covers(b, e, glass);
  entrance(e, glass);
  ends(b);
  rear(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const peoplesPalace: Civic = {
  id: "peoples-palace",
  name: "People’s Palace",
  osm: 261174387,
  site: [1748614.5, 5426937.6, 14.7],
  // Its front walls, their parapets and their verandahs.
  gone: [
    {
      outline: [
        spot(CUBA, -28.7, 23.9),
        spot(CUBA, -28.7, 29.5),
        spot(CUBA, -19.5, 29.5),
        spot(CUBA, -19.5, 23.9),
      ],
      high: 14.05,
    },
    {
      outline: [
        spot(CUBA, -19.75, 24.4),
        spot(CUBA, -19.75, 29.5),
        spot(CUBA, 9.35, 29.5),
        spot(CUBA, 9.35, 24.4),
      ],
      high: 21,
    },
  ],
  create,
};

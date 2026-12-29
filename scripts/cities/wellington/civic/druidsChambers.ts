import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import { hanging } from "./shopParts";
import type { Civic } from "./types";

// Druids' Chambers, on the corner of Lambton Quay and Woodward Street, by
// Llewellyn Williams, 1923: seven tall floors with a cut corner, grooved like
// long stones up to a deep ledge, then flat piers with wide windows set back
// between them. It's a front on the council's block.
//
// The corner is off Rachel Connolly's photo on Heritage New Zealand's list
// (2009), the shop and canopy up Woodward Street off one by Nil NZ (May 2026,
// on Wikimedia Commons), and the Quay's side off street photos of 2025.
// Heights, widths and the plain part at the back are off the council's photos
// of 2022.
//
// Guessed: how far each part stands out, the verandah's exact height, and the
// shops behind it. The bank that was here in 2009 has gone, so its signs are
// left out.

const WALL = 0x909090;
const SUNK = 0x7a7a7a;
const TRIM = 0xa0a0a0;
const LINE = 0x5e5e5e;
const CUT = 0x6a6a6a;
const RED = 0x484848;
const SASH = 0xb0b0b0;
const TILE = 0x3c3c3c;
const TIMBER = 0x6a6a6a;

const PANES: Look = { tone: 0.04, day: 0.6, night: 0.14, mesh: 0 };

/** The block's walls: along the Quay, over the cut corner, up Woodward Street. */
const BLOCK: Place[] = [
  [12.62, 3.9],
  [14.92, -1.69],
  [13.86, -3.58],
  [-13.06, -8.6],
];

/** How far the new walls stand before the block's, for windows to sit in. */
const DEEP = 0.3;

const LINES = moved(BLOCK, DEEP);

/** How far the piers, and all the wall below them, stand before the bays. */
const PIER = 0.12;

/** What a pier runs past its wall's end to meet the next one's. */
const MITRE = 0.057;

const STREET = -1.6;

/** The four floors with piers, from their windows' foot to their head. */
const FLOORS: Span[] = [
  [9.2, 11],
  [12.6, 14.4],
  [15.9, 17.8],
  [19.1, 21],
];

const FIRST: Span = [5.9, 7.62];
const ATTIC: Span = [22.5, 23.95];

/** Up Woodward Street, from the corner: each bay's middle. */
const BAYS = [2.89, 7.24, 11.56, 15.87, 20.12, 24.49];

interface Lights {
  /** How many side by side under the bar, and over it. */
  low: number;
  high?: number;
}

/** A window set in its hole: a dark edge, and white sashes with a bar across. */
function sashes(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { low, high = low }: Lights
) {
  const { b } = e;
  const { u, y } = hole;
  e.glaze(glass, hole, {
    v: -0.17,
    across: 1,
    lit: 0.5,
    glow: 0x86,
    look: PANES,
  });
  b.use(RED);

  for (const at of u) patch(e, around(at, 0.045), y, -0.145);

  patch(e, u, [y[1] - 0.05, y[1]], -0.145);
  b.use(SASH);

  const rail = y[0] + (y[1] - y[0]) * 0.62;
  const inner: Span = [u[0] + 0.045, u[1] - 0.045];

  const across = (n: number, count: number) =>
    inner[0] + ((inner[1] - inner[0]) * n) / count;

  for (const [at, half] of [
    [y[0] + 0.05, 0.05],
    [rail, 0.035],
    [y[1] - 0.075, 0.025],
  ])
    patch(e, inner, around(at, half), -0.14);

  for (const [count, span] of [
    [low, [y[0], rail]],
    [high, [rail, y[1] - 0.05]],
  ] as const)
    for (let i = 0; i <= count; i++) {
      const half = i % count ? 0.035 : 0.03;

      const at = Math.min(
        Math.max(across(i, count), inner[0] + half),
        inner[1] - half
      );

      patch(e, around(at, half), span, -0.142);
    }
}

/** Grooves cut along a wall, but for its windows. */
function grooves(e: Elevation, u: Span, y: Span, holes: readonly Opening[]) {
  e.b.use(LINE);

  const n = Math.round((y[1] - y[0]) / 0.43);

  for (let i = 0; i <= n; i++) {
    const at = y[0] + ((y[1] - y[0]) * i) / n;
    let from = u[0];

    const cuts = holes
      .filter((hole) => hole.y[0] < at + 0.03 && hole.y[1] > at - 0.03)
      .toSorted((p, q) => p.u[0] - q.u[0])
      .map((hole) => hole.u);

    for (const [l, r] of [...cuts, [u[1], u[1]] as const]) {
      if (l > from + 0.01) patch(e, [from, l], around(at, 0.022), PIER + 0.006);
      from = r;
    }
  }
}

/** A flat pier up the four floors, splayed at its foot. */
function pier(
  e: Elevation,
  [l, r]: Span,
  [left, right]: readonly [boolean, boolean] = [true, true]
) {
  const { b } = e;
  b.use(WALL);
  e.block([l, r], [8.9, 21.3], PIER, 0, "upright");
  b.use(TRIM);
  e.moulding(
    [l - (left ? 0.05 : 0), r + (right ? 0.05 : 0)],
    [
      [0, 8.85],
      [PIER + 0.13, 8.85],
      [PIER + 0.12, 9.12],
      [PIER + 0.03, 9.32],
      [PIER, 9.36],
    ]
  );
}

/** Three windows in a flat pale frame, on the grooved floor. */
function threes(at: readonly number[], half: number): Opening[] {
  return at.map((u) => ({ u: around(u, half), y: FIRST }));
}

/** The frame round them. */
const frame = ([l, r]: Span): Opening => ({
  u: [l - 0.18, r + 0.18],
  y: [FIRST[0] - 0.2, FIRST[1] + 0.2],
});

function framed(e: Elevation, around: Opening, holes: readonly Opening[]) {
  const { b } = e;
  const [l, r] = around.u;
  const v = PIER + 0.03;
  b.use(TRIM);
  e.block([l, r], [holes[0].y[1], around.y[1]], v, PIER);
  e.block([l, r], [around.y[0], holes[0].y[0]], v + 0.03, PIER);

  const edges = [l, ...holes.flatMap((hole) => [...hole.u]), r];

  for (let i = 0; i < edges.length; i += 2)
    e.block([edges[i], edges[i + 1]], holes[0].y, v, PIER, "upright");
}

/** A dark square between two of the top floor's windows, sunk in a frame. */
function square(e: Elevation, u: number) {
  const { b } = e;
  b.use(RED);
  patch(e, around(u, 0.66), [22.36, 24], PIER + 0.008);
  b.use(SUNK);
  patch(e, around(u, 0.52), [22.5, 23.86], PIER + 0.014);
}

function woodward(e: Elevation, glass: PaneBuilder) {
  const { b, length } = e;
  const long: Span = [-MITRE, length];
  const wide = BAYS.map((u): Span => around(u, 1.26));
  const upper = wide.flatMap((u) => FLOORS.map((y): Opening => ({ u, y })));
  b.use(SUNK);
  e.skin([0, length], [8.7, 21.4], 0, upper, -0.24);

  for (const hole of upper) {
    sashes(e, glass, hole, { low: 4 });
    b.use(TRIM);
    bar(
      e,
      [hole.u[0] - 0.04, hole.u[1] + 0.04],
      [hole.y[0] - 0.1, hole.y[0]],
      0.09
    );
  }

  // Red shows down the sides of each bay, where the piers turn in.
  const edges = [
    -MITRE,
    ...wide.flatMap(([l, r]) => [l - 0.1, r + 0.1]),
    length,
  ];

  for (let i = 0; i < edges.length; i += 2)
    pier(e, [edges[i], edges[i + 1]], [i > 0, true]);

  // The top floor, over the two ledges.
  const top = BAYS.flatMap((u) =>
    [-0.92, 0, 0.92].map((d): Opening => ({ u: around(u + d, 0.31), y: ATTIC }))
  );

  b.use(WALL);
  e.skin(long, [21.3, 25], PIER, top, -0.24);

  for (const hole of top) {
    sashes(e, glass, hole, { low: 1 });
    b.use(TRIM);
    bar(
      e,
      [hole.u[0] - 0.05, hole.u[1] + 0.05],
      [hole.y[0] - 0.08, hole.y[0]],
      PIER + 0.06,
      PIER
    );
  }

  for (const u of [0.76, 5.06, 9.4, 13.72, 18, 22.3, 26.62]) square(e, u);

  // The grooved floors: windows in threes, over the shops'.
  const groups = BAYS.map((u) => threes([u - 0.92, u, u + 0.92], 0.3));

  const shops: Opening[] = [
    { u: [1.95, 4], y: [0.1, 3.85] },
    { u: [6.25, 8.3], y: [0.5, 3.85] },
    { u: [10.55, 12.6], y: [0.85, 3.85] },
    { u: [14.85, 16.9], y: [0.3, 3.85] },
    { u: [18.75, 22.1], y: [1.2, 3.6] },
    { u: [23, 24.05], y: [0.4, 3.6] },
    { u: [24.6, 25.7], y: [0.5, 3.6] },
  ];

  b.use(WALL);
  e.skin(long, [STREET, 8.7], PIER, [...groups.flat(), ...shops], -0.24);

  const frames = groups.map((holes) => frame([holes[0].u[0], holes[2].u[1]]));
  grooves(
    e,
    long,
    [2.35, 7.75],
    [...frames, ...shops.slice(0, 4), { u: [18, 27.4], y: [2, 5] }]
  );

  groups.forEach((holes, i) => {
    framed(e, frames[i], holes);

    for (const hole of holes) sashes(e, glass, hole, { low: 1 });
  });

  for (const hole of shops.slice(0, 4)) shopWindow(e, glass, hole);

  optician(e, glass, shops.slice(4));

  // The end wall of the new front, seen over the plain part.
  b.use(WALL);
  e.face(
    [
      [length, STREET, -DEEP],
      [length, STREET, PIER],
      [length, 25, PIER],
      [length, 25, -DEEP],
    ],
    [1, 0, 0]
  );
}

/** A tall shop window in a thin pale frame, with a bar low down. */
function shopWindow(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  const { u, y } = hole;
  e.glaze(glass, hole, {
    v: -0.16,
    across: 2,
    lit: 0.85,
    glow: 0x78,
    look: PANES,
  });
  b.use(SASH);

  for (const at of [u[0] + 0.035, u[1] - 0.035])
    patch(e, around(at, 0.035), y, -0.13);

  for (const at of [y[0] + 0.05, y[1] - 0.04])
    patch(e, u, around(at, 0.045), -0.128);

  b.use(RED);
  patch(e, u, around(2.1, 0.03), -0.127);
  b.use(TRIM);
  bar(e, [u[0] - 0.06, u[1] + 0.06], [y[0] - 0.12, y[0]], PIER + 0.05, PIER);
}

/** The optician's at the top end, tiled dark under a flat canopy. */
function optician(
  e: Elevation,
  glass: PaneBuilder,
  [shop, door, way]: readonly Opening[]
) {
  const { b } = e;
  const v = PIER + 0.02;
  b.use(TILE);

  for (const [u, y] of [
    [
      [18.1, 22.95],
      [0.2, shop.y[0]],
    ],
    [
      [22.15, 23],
      [shop.y[0], 3.6],
    ],
    [
      [24.05, 24.6],
      [0.4, 3.6],
    ],
  ] as const)
    patch(e, u, y, v);

  e.glaze(glass, shop, {
    v: -0.12,
    across: 2,
    lit: 1,
    glow: 0xa8,
    look: PANES,
    behind: 0x4a,
  });
  b.use(SASH);

  for (const at of [shop.u[0] + 0.05, 21, shop.u[1] - 0.05])
    patch(e, around(at, 0.045), shop.y, -0.09);

  for (const at of [shop.y[0] + 0.05, 2.95, shop.y[1] - 0.05])
    patch(e, shop.u, around(at, 0.04), -0.088);

  // Shelves of glasses, a counter and a lamp.
  b.use(0x747474, 0x505050);

  for (const [u, y] of [
    [
      [19.1, 20.5],
      [1.35, 1.95],
    ],
    [
      [21.2, 21.9],
      [1.4, 1.5],
    ],
    [
      [21.2, 21.9],
      [1.8, 1.9],
    ],
    [
      [21.2, 21.9],
      [2.2, 2.3],
    ],
    [
      [19.5, 19.8],
      [1.95, 2.35],
    ],
  ] as const)
    patch(e, u, y, -0.155);

  for (const [i, hole] of [door, way].entries()) {
    e.glaze(glass, hole, {
      v: -0.16,
      across: 1,
      lit: i ? 0 : 1,
      glow: 0x70,
      look: PANES,
    });
    b.use(TILE);

    for (const at of hole.u) patch(e, around(at, 0.06), hole.y, -0.13);

    patch(e, hole.u, around(2.75, 0.05), -0.129);
  }

  // The name along the wall, and on a sign that hangs over the way in.
  b.use(RED);
  e.block([18.1, 24.3], [3.6, 4.2], PIER + 0.1, PIER);
  b.use(0xc0c0c0, 0x606060);
  e.letters("Woodward Optical Ltd", [20.6, 3.78, PIER + 0.11], 0.3, {
    flat: true,
    depth: 0,
    weight: 0.13,
  });
  b.use(RED);

  for (const face of hanging(e, 24.35, [0.3, 1.5], [3.15, 3.6], 0.05)) {
    b.use(0xc0c0c0, 0x808080);
    face.letters("Woodward", [0.6, 3.41, 0.01], 0.14, {
      flat: true,
      depth: 0,
      weight: 0.14,
    });
    face.letters("Optical Ltd", [0.6, 3.22, 0.01], 0.14, {
      flat: true,
      depth: 0,
      weight: 0.14,
    });
    b.use(RED);
  }

  // The canopy's flat, with boards under it and small lamps let in.
  const u: Span = [18.1, 27.4];
  const [low, high, out] = [4.2, 4.86, 1.75];
  b.use(TRIM);
  e.block(u, [low, high], out, PIER);
  b.use(TIMBER);
  e.face(
    [
      [u[0] + 0.08, low - 0.01, PIER + 0.1],
      [u[1] - 0.08, low - 0.01, PIER + 0.1],
      [u[1] - 0.08, low - 0.01, out - 0.08],
      [u[0] + 0.08, low - 0.01, out - 0.08],
    ],
    [0, -1, 0]
  );
  b.use(0x808080, 0xffffff);

  for (const at of [19.4, 21.6, 23.8, 26])
    e.face(
      [
        [at - 0.09, low - 0.02, 0.9],
        [at + 0.09, low - 0.02, 0.9],
        [at + 0.09, low - 0.02, 1.08],
        [at - 0.09, low - 0.02, 1.08],
      ],
      [0, -1, 0]
    );
}

/** The cut corner: a slit of a window to each floor, and the name. */
function corner(e: Elevation, glass: PaneBuilder) {
  const { b, length } = e;
  const middle = length / 2;
  const span: Span = [-MITRE, length + MITRE];

  const holes = [
    [0.4, 2.15] as const,
    [2.65, 4.35] as const,
    FIRST,
    ...FLOORS,
    ATTIC,
  ].map((y): Opening => ({ u: around(middle, 0.31), y }));

  b.use(WALL);
  e.skin(span, [STREET, 25], PIER, holes, -0.24);

  for (const [i, hole] of holes.entries()) {
    const { u, y } = hole;

    if (i > 1) sashes(e, glass, hole, { low: 1 });
    else
      e.glaze(glass, hole, {
        v: -0.12,
        across: 1,
        lit: 0.9,
        glow: 0x70,
        look: PANES,
      });

    b.use(TRIM);

    // Those low down are in one tall pale frame, that goes to the ground.
    if (i < 3) {
      const foot = i ? y[0] - 0.24 : STREET;
      e.block(
        [u[0] - 0.22, u[0]],
        [foot, y[1] + 0.2],
        PIER + 0.03,
        PIER,
        "upright"
      );
      e.block(
        [u[1], u[1] + 0.22],
        [foot, y[1] + 0.2],
        PIER + 0.03,
        PIER,
        "upright"
      );
      e.block(u, [y[1], y[1] + 0.2], PIER + 0.03, PIER);
      e.block(u, [foot, y[0]], PIER + 0.03, PIER);
    } else if (i < 7) {
      // Piers either side of the slit, and a panel under it.
      b.use(SUNK);
      patch(
        e,
        [u[0] - 0.12, u[1] + 0.12],
        [y[0] - 1.5, y[0] - 0.1],
        PIER + 0.006
      );
      b.use(TRIM);
      bar(e, [u[0] - 0.1, u[1] + 0.1], [y[0] - 0.1, y[0]], PIER + 0.07, PIER);
    } else
      bar(e, [u[0] - 0.1, u[1] + 0.1], [y[0] - 0.1, y[0]], PIER + 0.07, PIER);
  }

  b.use(LINE);
  patch(e, span, around(2.35, 0.022), PIER + 0.006);
  b.use(CUT);
  e.letters("DRUIDS", [middle, 5.1, PIER + 0.006], 0.25, {
    flat: true,
    depth: 0,
    weight: 0.1,
  });
  e.letters("CHAMBERS", [middle, 4.7, PIER + 0.006], 0.27, {
    flat: true,
    depth: 0,
    weight: 0.1,
  });
}

/** The Quay's side: one bay of three windows, the middle one wide. */
function quay(e: Elevation, glass: PaneBuilder) {
  const { b, length } = e;
  const long: Span = [0, length + MITRE];

  const bay: Span[] = [
    [1.2, 2],
    [2.38, 3.56],
    [3.92, 4.72],
  ];

  const row = (y: Span) => bay.map((u): Opening => ({ u, y }));
  const upper = FLOORS.flatMap(row);
  b.use(SUNK);
  e.skin([0, length], [8.7, 21.4], 0, upper, -0.24);

  for (const hole of upper) {
    sashes(e, glass, hole, { low: 2, high: 1 });
    b.use(TRIM);
    bar(
      e,
      [hole.u[0] - 0.04, hole.u[1] + 0.04],
      [hole.y[0] - 0.1, hole.y[0]],
      0.09
    );
  }

  b.use(WALL);

  for (const u of [
    [2.04, 2.34],
    [3.6, 3.88],
  ] as const)
    e.block(u, [8.7, 21.4], 0.06, 0, "upright");

  pier(e, [0, 1.1], [false, true]);
  pier(e, [4.82, long[1]], [true, false]);

  const top = row(ATTIC);
  b.use(WALL);
  e.skin(long, [21.3, 25], PIER, top, -0.24);

  for (const [i, hole] of top.entries()) {
    sashes(e, glass, hole, { low: i === 1 ? 2 : 1 });
    b.use(TRIM);
    bar(
      e,
      [hole.u[0] - 0.05, hole.u[1] + 0.05],
      [hole.y[0] - 0.08, hole.y[0]],
      PIER + 0.06,
      PIER
    );
  }

  b.use(RED);

  for (const u of [0.55, 5.45]) {
    patch(e, around(u, 0.42), [22.36, 24], PIER + 0.008);
    b.use(SUNK);
    patch(e, around(u, 0.3), [22.5, 23.86], PIER + 0.014);
    b.use(RED);
  }

  const first = row(FIRST);
  const shop: Opening = { u: [0.5, 4.8], y: [-1.1, 2.1] };
  const over: Opening = { u: [1.2, 4.72], y: [3.2, 3.9] };
  b.use(WALL);
  e.skin(long, [STREET, 8.7], PIER, [...first, shop, over], -0.24);

  const edge = frame([1.2, 4.72]);
  framed(e, edge, first);
  grooves(e, long, [2.35, 7.75], [edge, { u: [1, 4.92], y: [2, 4.1] }]);

  for (const hole of first) sashes(e, glass, hole, { low: 2, high: 1 });

  e.glaze(glass, over, { v: -0.16, across: 1, lit: 0, look: PANES });
  e.glaze(glass, shop, {
    v: -0.16,
    across: 3,
    lit: 1,
    glow: 0xa0,
    look: PANES,
    behind: 0x4a,
  });
  b.use(TILE);

  for (const at of [0.55, 1.9, 2.9, 4.75])
    patch(e, around(at, 0.05), shop.y, -0.12);

  for (const at of [-0.95, 1.5]) patch(e, shop.u, around(at, 0.06), -0.118);

  // The verandah, flat and plain, over the footpath from here to the corner.
  const [low, high, out] = [2.15, 3.1, 3.75];
  b.use(TRIM);
  e.block([0, 6], [low, high], out, PIER);
  b.use(0x808080);
  e.face(
    [
      [0.1, low - 0.01, 0.2],
      [5.9, low - 0.01, 0.2],
      [5.9, low - 0.01, out - 0.1],
      [0.1, low - 0.01, out - 0.1],
    ],
    [0, -1, 0]
  );
  b.use(0x808080, 0xffffff);

  for (const at of [1.5, 4.5])
    e.face(
      [
        [at - 0.6, low - 0.02, 1.9],
        [at + 0.6, low - 0.02, 1.9],
        [at + 0.6, low - 0.02, 2.02],
        [at - 0.6, low - 0.02, 2.02],
      ],
      [0, -1, 0]
    );
}

/** The ledges, which go round all three sides. */
function ledges(b: ModelBuilder) {
  const back = -DEEP;
  b.use(TRIM);

  // Under the first floor's windows.
  course(
    b,
    LINES,
    [
      [PIER, 5.42],
      [PIER + 0.07, 5.46],
      [PIER + 0.1, 5.6],
      [PIER, 5.66],
    ],
    { back }
  );

  // The deep one the piers stand on.
  course(
    b,
    LINES,
    [
      [PIER, 7.92],
      [PIER + 0.07, 7.96],
      [PIER + 0.08, 8.14],
      [PIER + 0.2, 8.26],
      [PIER + 0.26, 8.42],
      [PIER + 0.52, 8.5],
      [PIER + 0.56, 8.68],
      [PIER + 0.62, 8.76],
      [0, 8.94],
    ],
    { back }
  );

  // Two under the top floor.
  for (const [y, out] of [
    [21.24, 0.12],
    [21.72, 0.2],
  ])
    course(
      b,
      LINES,
      [
        [PIER, y],
        [PIER + out * 0.6, y + 0.05],
        [PIER + out, y + 0.14],
        [PIER + out, y + 0.2],
        [PIER, y + 0.26],
      ],
      { back }
    );

  // And the one at the top, with the parapet on it.
  course(
    b,
    LINES,
    [
      [PIER, 24.12],
      [PIER + 0.08, 24.16],
      [PIER + 0.12, 24.34],
      [PIER + 0.4, 24.46],
      [PIER + 0.46, 24.68],
      [PIER + 0.1, 24.78],
      [PIER + 0.08, 25.24],
      [-DEEP - 0.2, 25.26],
    ],
    { back }
  );
}

/** A steel window on a plain wall: a pale edge, four lights and a sill. */
function plain(
  e: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  lights: number
) {
  const { b } = e;
  e.glaze(glass, { u, y }, { v: 0.1, across: 1, look: PANES });
  b.use(SASH);

  for (let i = 0; i <= lights; i++)
    patch(e, around(u[0] + ((u[1] - u[0]) * i) / lights, 0.04), y, 0.12);

  for (const at of [y[0], y[0] + (y[1] - y[0]) * 0.65, y[1]])
    patch(e, u, around(at, 0.035), 0.122);

  b.use(TRIM);
  bar(e, [u[0] - 0.08, u[1] + 0.08], [y[0] - 0.12, y[0] - 0.02], 0.16);
}

/** The plain part at the top end, lower and nearer the street at its front. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const low = new Elevation(b, [-13.06, -8.6], [-16.47, -9.35]);
  b.use(WALL);
  patch(low, [0, low.length], [0.4, 12.4], 0.03);

  for (const y of [
    [6.4, 7.9],
    [9.6, 11],
  ] as const)
    plain(low, glass, [0.9, 2.9], y, 4);

  low.glaze(
    glass,
    { u: [0.9, 2.9], y: [1.9, 3.7] },
    { v: 0.1, across: 1, lit: 1, look: PANES }
  );
  b.use(TIMBER);

  for (const u of [0.9, 1.55, 2.25, 2.9])
    patch(low, around(u, 0.05), [1.9, 3.7], 0.12);

  for (const y of [1.9, 3.7]) patch(low, [0.85, 2.95], around(y, 0.05), 0.122);

  b.use(TRIM);
  low.block([0.2, low.length], [4.25, 4.7], 1.2);

  const high = new Elevation(b, [-13.91, -4.94], [-17.39, -5.51]);
  b.use(WALL);
  patch(high, [0, high.length], [12.4, 25.1], 0.03);

  for (const y of [
    [15.5, 17],
    [19, 20.5],
    [22.4, 24],
  ] as const)
    plain(high, glass, [0.75, 2.75], y, 4);

  const west = new Elevation(b, [-17.39, -5.51], [-19.12, 1.52]);
  b.use(WALL);
  patch(west, [0, west.length], [12.6, 25.1], 0.03);

  for (const y of [
    [16, 17.4],
    [19.5, 20.9],
    [22.8, 24.2],
  ] as const)
    plain(west, glass, [3.7, 5.2], y, 3);

  b.use(TRIM);

  for (const y of [14.8, 18.2, 21.6])
    bar(west, [0, west.length], [y, y + 0.14], 0.12);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const [east, cut, north] = LINES.slice(1).map(
    (to, i) => new Elevation(b, LINES[i], to)
  );

  quay(east, glass);
  corner(cut, glass);
  woodward(north, glass);
  ledges(b);
  behind(b, glass);

  // The Quay's end, over the shop next door.
  b.use(WALL);
  east.face(
    [
      [0, STREET, -DEEP],
      [0, STREET, PIER],
      [0, 25, PIER],
      [0, 25, -DEEP],
    ],
    [-1, 0, 0]
  );

  return { solid: b.build(), glass: glass.build() };
}

export const druidsChambers: Civic = {
  id: "druids-chambers",
  name: "Druids’ Chambers",
  osm: 918576122,
  site: [1748699, 5428399.9, 2.9],
  // The block's own slab for a verandah.
  gone: [
    {
      outline: [
        [14.6, -2.3],
        [18.9, -0.6],
        [16.4, 5.8],
        [12.2, 4.4],
      ],
      high: 2.3,
    },
  ],
  create,
};

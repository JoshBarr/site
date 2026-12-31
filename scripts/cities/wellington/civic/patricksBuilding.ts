import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet as level } from "./axes";
import { course, moved, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts, shopWindow, strut } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, shade } from "./upperCubaParts";
import type { Civic } from "./types";

// The former Patrick's Building on the corner of Cuba and Vivian Streets, 191
// to 195 Cuba Street: a corner of 1930 with a stepped tower over its door,
// shells and lozenges, folded and scalloped friezes, on to an older part of
// 1904 with narrow arched windows. It's been white with green and gold since
// 2022, and the restaurant Kisa is in the corner.
//
// All of it is made here, since the council's survey caught it wrapped in
// scaffolding, a metre too big all round. It's off Tom Ackroyd's photo of the
// corner (2023) and four of the finished work by its paint's maker, Habitat by
// Resene, one at dusk. The plan is OpenStreetMap's, which the council's aerial
// photo of 2025 agrees with, as are the roofs and the deck; the back and its
// heights are off the council's of 2022.
//
// Guessed: the shops down Cuba Street, which the tree and cars hide in every
// photo, and that its narrow windows are the same on both storeys.

const WHITE = 0xc6c6c6;
const LIT = 0xcccccc;
const GREEN = 0x949494;
const GOLD = 0x6c6c6c;
const STEEL = 0x3e3e3e;
const GRANITE = 0x7c7c7c;
const LINES = 0xa8a8a8;
const BACK = 0x9c9c9c;
const ROOF = 0xbababa;

/** The street walls: down Cuba Street, round the corner, and along Vivian. */
const LINE: Place[] = [
  [-4.6, -18.2],
  [-9.5, -6.7],
  [-9.2, -1.1],
  [-7.2, 4.5],
  [-3.7, 8.2],
  [-0.4, 9.6],
  [3, 11.1],
  [6.3, 12.8],
];

const FASCIA: Span = [4.02, 4.46];
const REACH = 2.85;
const TOP = 13.5;

const FIRST: Span = [5.72, 7.97];
const SECOND: Span = [9.52, 11.42];
const FRIEZE: Span = [11.55, 12];

const GROUND = 0.9;

/** One wall and what's in it, its windows' middles as shares of its length. */
interface Bay {
  windows: readonly number[];
  half: number;
  lozenges: readonly number[];
}

const THREE: Bay = {
  windows: [0.18, 0.5, 0.82],
  half: 0.62,
  lozenges: [0.36, 0.64],
};

const TWO: Bay = { windows: [0.31, 0.69], half: 0.53, lozenges: [0.5] };

/** A lozenge that stands out to a point. */
function lozenge(
  wall: Elevation,
  u: number,
  y: number,
  [half, tall]: Span,
  v = 0
) {
  const { b } = wall;
  b.use(GREEN);
  wall.shape(
    [
      [u - half, y],
      [u, y - tall],
      [u + half, y],
      [u, y + tall],
    ],
    v + 0.04,
    v
  );

  const near = 0.82;

  for (const [x, z, tone] of [
    [1, 1, 1.08],
    [-1, 1, 1.22],
    [1, -1, 0.8],
    [-1, -1, 0.92],
  ]) {
    b.use(shade(GOLD, tone));
    wall.face(
      [
        [u + x * half * near, y, v + 0.045],
        [u, y + z * tall * near, v + 0.045],
        [u, y, v + 0.12],
      ],
      [x * 0.2, z * 0.4, 1]
    );
  }
}

/** The folded frieze over the top windows: points that hang from a line. */
function folds(wall: Elevation, [l, r]: Span, every = 0.78) {
  const { b } = wall;
  const [low, high] = FRIEZE;
  const n = Math.max(2, Math.round((r - l) / every));
  const wide = (r - l) / n;
  b.use(GREEN);
  wall.block([l, r], [high - 0.05, high], 0.06);

  for (let i = 0; i < n; i++) {
    const u = l + wide * (i + 0.5);
    const top = high - 0.05;

    for (const [p, q, tone] of [
      [-0.5, -0.2, 0.96],
      [-0.2, 0, 1.12],
      [0, 0.2, 0.8],
      [0.2, 0.5, 1],
    ]) {
      b.use(shade(GREEN, tone));
      wall.face(
        [
          [u + p * wide, top, Math.abs(p) > 0.3 ? 0.02 : 0.05],
          [u + q * wide, top, Math.abs(q) > 0.3 ? 0.02 : 0.05],
          [u, low, 0.03],
        ],
        [0, 0, 1]
      );
    }
  }
}

/** The scallops under the parapet, gold over green. */
function scallops(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [low, high]: Span = [12.86, 13.2];
  const n = Math.max(2, Math.round((r - l) / 0.34));
  const wide = (r - l) / n;
  b.use(GOLD);
  patch(wall, [l, r], [high - 0.13, high], 0.03);
  b.use(LIT);
  wall.block([l, r], [high, high + 0.05], 0.08);

  for (let i = 0; i < n; i++) {
    const u = l + wide * (i + 0.5);

    for (const [tone, half, foot, v] of [
      [GREEN, wide * 0.47, low, 0.022],
      [GOLD, wide * 0.36, low + 0.1, 0.034],
    ]) {
      b.use(tone);
      sheet(
        wall,
        [
          [u - half, high - 0.12],
          [u - half * 0.72, foot + 0.06],
          [u, foot],
          [u + half * 0.72, foot + 0.06],
          [u + half, high - 0.12],
        ],
        v
      );
    }
  }
}

/** A shell over a window, gold in green in white. */
function shell(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = wall;
  const u = (l + r) / 2;
  const reach = (r - l) / 2;
  // As tall as its panel, which is taller than half its width.
  const tall = ((high - low) / reach) * 0.96;
  b.use(shade(WHITE, 0.86));
  patch(wall, [l, r], [low, high], v);

  for (const [radius, tone, n, out] of [
    [reach * 1.02, WHITE, 11, 0.02],
    [reach * 0.8, GREEN, 9, 0.035],
    [reach * 0.52, GOLD, 7, 0.06],
  ])
    for (let i = 0; i < n; i++) {
      const [p, q] = [i, i + 1].map((k) => (Math.PI * k) / n);
      const middle = (p + q) / 2;

      const at = (angle: number, far: number): Span => [
        u - Math.cos(angle) * far,
        low + Math.sin(angle) * far * tall,
      ];

      b.use(i % 2 ? tone : shade(tone, 0.8));
      sheet(
        wall,
        [
          [u, low],
          at(p, radius * 0.92),
          at(middle, radius),
          at(q, radius * 0.92),
        ],
        v + out
      );
    }
}

/** Small drops under the lower sills. */
function drops(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  b.use(GREEN);
  wall.block([l, r], [5.5, 5.55], 0.05);
  const n = Math.max(2, Math.round((r - l) / 0.42));

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.5)) / n;
    b.use(i % 2 ? GOLD : GREEN);
    sheet(
      wall,
      [
        [u - 0.1, 5.5],
        [u, 5.36],
        [u + 0.1, 5.5],
      ],
      0.03
    );
  }
}

/** A post that stands up over the parapet, its top cut to a point. */
function post(b: ModelBuilder, [x, z]: Place, [dx, dz]: Place) {
  const length = Math.hypot(dx, dz);
  const [p, q] = [dx / length, dz / length];
  const wall = new Elevation(b, [x - p, z - q], [x + p, z + q]);
  b.use(WHITE);
  wall.block(around(1, 0.36), [FASCIA[1] - 0.3, 12.5], 0.1, -0.2, "upright");
  wall.block(around(1, 0.24), [FASCIA[1] - 0.3, 13.86], 0.17, -0.42);
  wall.block(around(1, 0.33), [12.5, 13.62], 0.13, -0.42);
  b.use(LIT);
  wall.moulding(around(1, 0.22), [
    [0.17, 13.84],
    [0.04, 13.99],
    [-0.3, 13.99],
    [-0.42, 13.84],
  ]);
  b.use(LINES);

  for (const u of [0.94, 1.06])
    patch(wall, around(u, 0.018), [11.6, 12.6], 0.174);
}

/** A bay of two or three wide windows on each storey, and all its friezes. */
function bay(
  wall: Elevation,
  glass: PaneBuilder,
  { windows, half, lozenges }: Bay,
  seed: number
) {
  const { b, length } = wall;
  const all: Span = [0, length];
  const inner: Span = [0.38, length - 0.38];

  const holes = [FIRST, SECOND].flatMap((y) =>
    windows.map((share): Opening => ({
      u: around(length * share, half),
      y,
    }))
  );

  b.use(WHITE);
  wall.skin(all, [FASCIA[1] - 0.3, TOP], 0, holes, -0.28);

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: -0.22,
      paint: STEEL,
      meet: 0.7,
      across: 3,
      lit: hole.y[0] > 9 ? 0.9 : 0.4,
      glow: 0x90,
      seed: seed + i,
    });
    b.use(LIT);
    wall.block(
      [hole.u[0] - 0.05, hole.u[1] + 0.05],
      [hole.y[0] - 0.12, hole.y[0]],
      0.06,
      -0.22
    );
  }

  b.use(LINES);

  for (const y of [8.32, 8.5, 9.06, 9.24])
    patch(wall, inner, around(y, 0.014), 0.012);

  for (const share of lozenges)
    lozenge(wall, length * share, 8.78, [0.52, 0.21]);

  folds(wall, inner);
  scallops(wall, inner);
  drops(wall, inner);
}

/** The older part: narrow arched windows, set in angled ones. */
function lancets(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const middle = length / 2;

  const at = [0, middle].flatMap((from) =>
    [0.24, 0.5, 0.76].map((k) => from + middle * k)
  );

  const outer = [FIRST, SECOND].flatMap(([low, high]) =>
    at.map((u): Opening => ({
      u: around(u, 0.6),
      y: [low - 0.02, high + 0.08],
      rise: 0.36,
      pointed: true,
    }))
  );

  b.use(WHITE);
  wall.skin([0, length], [FASCIA[1] - 0.3, TOP], 0, outer, -0.2);

  for (const [i, { u, y }] of outer.entries()) {
    const hole: Opening = {
      u: around((u[0] + u[1]) / 2, 0.38),
      y: [y[0] + 0.02, y[1] - 0.16],
      rise: 0.38,
    };

    b.use(shade(WHITE, 0.92));
    wall.skin(u, y, -0.17, [hole], -0.34);
    sashes(wall, glass, hole, {
      v: -0.3,
      paint: STEEL,
      meet: 0.7,
      lit: hole.y[0] > 9 ? 0.9 : 0.4,
      glow: 0x90,
      frame: 0.05,
      seed: 300 + i,
    });
    b.use(LIT);
    wall.block([u[0] - 0.04, u[1] + 0.04], [y[0] - 0.1, y[0]], 0.06, -0.2);
  }

  for (const from of [0, middle]) {
    const inner: Span = [from + 0.38, from + middle - 0.38];
    folds(wall, inner);
    scallops(wall, inner);
    b.use(LINES);

    for (const y of [8.4, 9.16]) patch(wall, inner, around(y, 0.014), 0.012);
    lozenge(wall, from + middle / 2, 8.78, [0.36, 0.3]);
  }
}

/** The tower over the door: windows between two fins, and shells over them. */
function tower(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const v = 0.24;
  const middle = length / 2;

  const lights = [-1.68, 0, 1.68].map((u) => around(middle + u, 0.62));

  const holes = [FIRST, SECOND].flatMap((y) =>
    lights.map((u): Opening => ({ u, y }))
  );

  b.use(WHITE);
  wall.skin([0, length], [FASCIA[1] - 0.3, 13.6], v, holes, -0.28 + v);

  for (const [u, side] of [
    [0, -1],
    [length, 1],
  ])
    wall.face(
      [
        [u, FASCIA[1] - 0.3, 0],
        [u, FASCIA[1] - 0.3, v],
        [u, 13.6, v],
        [u, 13.6, -0.1],
      ],
      [side, 0, 0]
    );

  const crest: Span[] = [
    [0, 13.6],
    [length, 13.6],
    [length, 14.16],
    [length - 0.5, 14.22],
    [length - 1.7, 14.58],
    [1.7, 14.58],
    [0.5, 14.22],
    [0, 14.16],
  ];

  wall.shape(crest, v, -0.55);
  wall.face(
    [
      [0, 12.7, -0.55],
      [length, 12.7, -0.55],
      ...crest.slice(2).map(([u, y]) => [u, y, -0.55] as const),
    ],
    [0, 0, -1]
  );

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: v - 0.22,
      paint: STEEL,
      meet: 0.7,
      across: 3,
      lit: hole.y[0] > 9 ? 1 : 0.4,
      glow: 0x90,
      seed: 500 + i,
    });
    b.use(LIT);
    wall.block(
      [hole.u[0] - 0.04, hole.u[1] + 0.04],
      [hole.y[0] - 0.14, hole.y[0]],
      v + 0.07,
      v - 0.22
    );
  }

  for (const u of lights) {
    shell(wall, u, [8.12, 9.28], v + 0.012);
    shell(wall, u, [SECOND[1] + 0.06, 12.34], v + 0.012);
  }

  for (const side of [-1, 1]) {
    const u = middle + side * 0.84;
    b.use(GREEN);
    wall.block(around(u, 0.2), [5.3, 12.5], v + 0.12, v, "upright");
    b.use(LIT);
    wall.block(around(u, 0.13), [5.5, 12.8], v + 0.26, v);
    wall.moulding(around(u, 0.09), [
      [v, 12.78],
      [v + 0.24, 12.8],
      [v + 0.1, 12.98],
      [v, 12.98],
    ]);
    // Their feet come to a point.
    wall.face(
      [
        [u - 0.13, 5.5, v + 0.26],
        [u + 0.13, 5.5, v + 0.26],
        [u, 5.12, v + 0.02],
      ],
      [0, -0.4, 1]
    );
  }

  b.use(shade(WHITE, 0.72));
  wall.letters("PATRICKS BUILDINGS", [middle, 13.42, v + 0.015], 0.36, {
    weight: 0.14,
    depth: 0.03,
    flat: true,
  });
}

/** The verandah all the way round, its board in panels, and the rods to it. */
function verandah(b: ModelBuilder, walls: readonly Elevation[]) {
  const edge = moved(LINE, REACH);
  const [low, high] = FASCIA;

  for (const [i, from] of LINE.slice(0, -1).entries())
    for (const [y, up, tone] of [
      [high - 0.06, true, 0x8c8c8c],
      [low + 0.08, false, 0xa4a4a4],
    ] as const) {
      b.use(tone);
      level(
        b,
        [from, LINE[i + 1], edge[i + 1], edge[i]].map(
          ([x, z]) => [x, y, z] as const
        ),
        up
      );
    }

  b.use(shade(WHITE, 0.94));
  course(
    b,
    [LINE[0], ...edge, LINE[LINE.length - 1]],
    [
      [-0.05, low],
      [0.02, low],
      [0.02, high - 0.07],
      [0.07, high - 0.05],
      [0.07, high],
      [-0.05, high],
    ],
    { caps: false }
  );

  for (const [i, from] of edge.slice(0, -1).entries()) {
    const board = new Elevation(b, from, edge[i + 1]);
    const n = Math.max(2, Math.round(board.length / 2.2));

    for (let k = 0; k < n; k++) {
      const u = (board.length * (k + 0.5)) / n;
      const span = around(u, board.length / n / 2 - 0.32);
      b.use(GREEN);
      patch(board, span, [low + 0.1, high - 0.13], 0.03);
      b.use(shade(WHITE, 0.94));
      patch(
        board,
        [span[0] + 0.06, span[1] - 0.06],
        [low + 0.15, high - 0.18],
        0.036
      );
      b.use(GOLD);
      patch(
        board,
        around((board.length * k) / n, 0.09),
        [low + 0.12, high - 0.15],
        0.03
      );
    }
  }

  // Rods from a gold plate at each post.
  for (const [wall, along] of [
    [walls[0], [0.5, 3.2, 6.25, 9.3, 12]],
    [walls[1], [0.4, 2.8, 5.2]],
    [walls[3], [0.4, 2.6, 4.9]],
    [walls[4], [0.2, 3.4]],
    [walls[5], [1.8, 3.6]],
    [walls[6], [1.8, 3.4]],
  ] as const)
    for (const u of along) {
      lozenge(wall, u, 5.72, [0.13, 0.22], 0.08);
      b.use(GOLD);
      strut(wall, [u, 5.7, 0.16], [u + 0.2, high, REACH - 0.25], 0.035);
    }
}

/** The gabled hood over the way in. */
function hood(wall: Elevation) {
  const { b, length } = wall;
  const middle = length / 2;
  const [out, half] = [REACH + 0.12, 3.6];
  const [foot, peak]: Span = [4.42, 5.1];
  b.use(shade(WHITE, 0.94));
  wall.shape(
    [
      [middle - half, FASCIA[0]],
      [middle + half, FASCIA[0]],
      [middle + half, foot],
      [middle, peak],
      [middle - half, foot],
    ],
    out,
    out - 0.1
  );

  for (const [thick, tone, v] of [
    [0.05, LIT, 0.06],
    [0.05, GREEN, 0.03],
  ]) {
    b.use(tone);
    const drop = tone === GREEN ? 0.13 : 0.02;
    wall.band(
      [
        [middle - half, foot - drop],
        [middle, peak - drop],
        [middle + half, foot - drop],
      ],
      thick,
      out + v,
      out
    );
  }

  b.use(0x949494);

  for (const side of [-1, 1])
    wall.face(
      [
        [middle, peak, out],
        [middle + side * half, foot, out],
        [middle + side * half * 0.86, foot, 0.2],
        [middle, peak, 0.2],
      ],
      [side * (peak - foot), half, 0]
    );
}

/** What's under the verandah: speckled granite, wide windows and the doors. */
function groundFloor(walls: readonly Elevation[], glass: PaneBuilder) {
  const top = 3.72;
  const small: Span = [4.62, 5.08];

  for (const [i, wall] of walls.entries()) {
    const { b, length } = wall;

    const shown: Span[] = [
      [
        [0.6, 2.7],
        [4.1, 6.2],
        [6.9, 9],
        [10.4, 12.1],
      ],
      [[0.5, length - 0.5]],
      [[0.45, 2.75]],
      [[0.45, length - 0.3]],
      [[0.35, length - 0.25]],
      [],
      [],
    ].map((spans) => spans.map(([l, r]): Span => [l, r]))[i];

    const doors: Span[] = [
      [
        [2.8, 4],
        [9.1, 10.3],
      ],
      [],
      [[3.15, 4.95]],
      [],
      [],
      [],
      [[length - 1.25, length - 0.25]],
    ].map((spans) => spans.map(([l, r]): Span => [l, r]))[i];

    const windows = shown.map((u): Opening => ({ u, y: [GROUND + 0.62, top] }));

    const ways = doors.map((u): Opening => ({
      u,
      y: [GROUND + 0.2, top - 0.2],
    }));

    b.use(GRANITE);
    wall.skin(
      [0, length],
      [-0.6, FASCIA[1] - 0.3],
      0,
      [...windows, ...ways],
      -0.28
    );

    // Specks and joints in it.
    b.use(shade(GRANITE, 0.86));

    if (!shown.length)
      for (let u = 0.9; u < length - 1.3; u += 0.9)
        patch(wall, around(u, 0.01), [GROUND, FASCIA[0]], 0.008);

    for (const [k, hole] of windows.entries()) {
      shopWindow(wall, glass, hole, {
        v: -0.18,
        frame: WHITE,
        thick: 0.07,
        across: Math.round((hole.u[1] - hole.u[0]) / 1.25),
        show: i ? "tables" : "goods",
        glow: 0x90,
        seed: 170 + i * 7 + k,
      });

      // The white braces that hold the corner up, behind the glass.
      if (!i || i === 2) continue;
      const [l, r] = hole.u;
      const [low, high] = hole.y;
      b.use(0xa8a8a8, 0x505050);

      for (const [from, to] of i === 4
        ? [[r - 0.3, l + 0.4]]
        : [
            [l + 0.1, (l + r) / 2 - 0.2],
            [r - 0.1, (l + r) / 2 + 0.2],
          ]) {
        const lean = from < to ? 0.12 : -0.12;
        sheet(
          wall,
          [
            [from, i === 4 ? low : high],
            [from + lean, i === 4 ? low : high],
            [to + lean, i === 4 ? high : low],
            [to, i === 4 ? high : low],
          ],
          -0.215
        );
      }
    }

    for (const [k, hole] of ways.entries()) {
      sashes(wall, glass, hole, {
        v: -0.2,
        paint: i === 2 ? 0x5e5e5e : STEEL,
        meet: 0.76,
        across: 2,
        lit: 1,
        glow: 0x80,
        frame: i === 2 ? 0.14 : 0.08,
        seed: 190 + k,
      });
    }

    // Small lights over the verandah.
    if (i === 2) continue;
    const n = Math.max(1, Math.round(length / 1.7));

    for (let k = 0; k < n; k++)
      sashes(
        wall,
        glass,
        { u: around((length * (k + 0.5)) / n, 0.55), y: small },
        {
          v: 0.08,
          paint: LIT,
          meet: 0,
          across: 2,
          lit: 0.8,
          frame: 0.05,
          seed: k + i,
        }
      );

    lamps(wall, [0.3, length - 0.3], FASCIA[0] + 0.08, 1.4, 2.6);
  }
}

/** The roofs, the storey set back on them, and the plain walls behind. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const plate = (y: number, tone: number, points: readonly Place[]) => {
    b.use(tone);
    level(
      b,
      points.map(([x, z]) => [x, y, z] as const),
      true
    );
  };

  const deck = 0x626262;
  plate(12.72, deck, [
    [-9.4, -6.7],
    [-9.1, -1.1],
    [-1.4, 1.7],
    [0.7, -2.9],
  ]);
  plate(12.72, deck, [
    [-9.1, -1.1],
    [-7.1, 4.4],
    [-3.6, 8.1],
    [-1.4, 1.7],
  ]);
  plate(12.72, deck, [
    [-3.6, 8.1],
    [6.3, 12.7],
    [9.3, 6.4],
    [-1.4, 1.7],
  ]);
  plate(13.2, ROOF, [
    [-4.6, -18.1],
    [-9.4, -6.8],
    [0.7, -2.9],
    [8, -0.8],
    [12.3, -10.4],
  ]);
  plate(16.1, ROOF, [
    [1.1, -3.8],
    [11.75, 0.85],
    [9.3, 6.4],
    [-1.4, 1.7],
  ]);
  plate(16.1, ROOF, [
    [8, -0.8],
    [12.3, -10.4],
    [16.1, -8.6],
    [11.75, 0.85],
  ]);

  const plain = (from: Place, to: Place, [low, high]: Span, tone: number) => {
    const wall = new Elevation(b, from, to);
    b.use(tone);
    wall.skin([0, wall.length], [low, high], 0, []);
    wall.block(
      [-0.03, wall.length + 0.03],
      [high - 0.02, high + 0.1],
      0.05,
      -0.2
    );

    return wall;
  };

  const south = plain([-1.4, 1.7], [9.3, 6.4], [12.7, 16.15], BACK);
  const west = plain([1.1, -3.8], [-1.4, 1.7], [12.7, 16.15], BACK);
  plain([8, -0.8], [1.1, -3.8], [13.1, 16.15], BACK);
  const inner = plain([12.3, -10.4], [8, -0.8], [13.1, 16.15], BACK);
  plain([-9.3, -6.85], [0.7, -2.9], [12.7, 13.7], WHITE);
  plain([16.1, -8.6], [12.3, -10.35], [-0.6, 16.15], BACK);
  plain([12.3, -10.35], [-4.6, -18.2], [-0.6, 13.4], BACK);
  const lower = plain([6.3, 12.8], [9.3, 6.25], [-0.6, 13.6], BACK);
  const back = plain([9.3, 6.25], [16.1, -8.6], [-0.6, 16.15], BACK);
  const paint = { paint: 0x5c5c5c };

  for (const [wall, spans, y] of [
    [
      south,
      [
        [3.2, 4.5],
        [5.3, 6.1],
        [8.3, 9.4],
      ],
      [14, 15.3],
    ],
    [
      west,
      [
        [0.8, 2],
        [2.9, 4.2],
      ],
      [14, 15.3],
    ],
    [
      inner,
      [
        [1.6, 2.7],
        [6.1, 7.3],
      ],
      [14.9, 15.4],
    ],
  ] satisfies [Elevation, Span[], Span][])
    plainWindows(
      wall,
      glass,
      spans.map((u) => ({ u, y })),
      paint
    );

  // The back's, as far along as they are from the Vivian Street end.
  const off = lower.length;
  plainWindows(
    back,
    glass,
    (
      [
        [
          [10.3, 11.5],
          [13.7, 14.9],
        ],
        [
          [12.8, 14],
          [13.7, 14.9],
        ],
        [
          [16.2, 17.3],
          [13.7, 14.9],
        ],
        [
          [20.5, 21.3],
          [13.9, 14.9],
        ],
        [
          [6.95, 8.15],
          [11, 11.65],
        ],
        [
          [12, 12.4],
          [11.1, 11.85],
        ],
        [
          [13.2, 13.6],
          [11.1, 11.85],
        ],
        [
          [14.5, 15.7],
          [11.1, 11.85],
        ],
        [
          [16.5, 17.3],
          [11.4, 11.85],
        ],
        [
          [17.9, 18.3],
          [11.1, 11.85],
        ],
        [
          [20.5, 21.3],
          [10.4, 11.7],
        ],
        [
          [15.3, 16.2],
          [8.3, 9.4],
        ],
        [
          [16.8, 18.2],
          [8.6, 9.4],
        ],
        [
          [20.5, 21.3],
          [7, 8.5],
        ],
      ] satisfies [Span, Span][]
    ).map(([[l, r], y]) => ({ u: [l - off, r - off], y })),
    { ...paint, sill: 0xa8a8a8 }
  );
  b.use(0xa6a6a6);
  back.block([0.1, 6.4], [9.4, 10.2], 0.6, 0.1);
  lower.block([0.2, lower.length], [9.4, 10.2], 0.6, 0.1);
  back.block([12.35, 12.47], [1, 16], 0.12);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE, 0);
  const [older, first, corner, second, ...rest] = walls;

  lancets(older, glass);
  bay(first, glass, THREE, 11);
  tower(corner, glass);
  bay(second, glass, THREE, 23);

  for (const [i, wall] of rest.entries()) bay(wall, glass, TWO, 37 + i * 11);

  // Posts at the ends of every bay but the tower's, square to both walls.
  for (const i of [0, 1, 4, 5, 6, 7]) {
    const [p, q] = [LINE[Math.max(i - 1, 0)], LINE[Math.min(i + 1, 7)]];
    const [x, z] = LINE[i];
    const way: Place = [q[0] - p[0], q[1] - p[1]];
    const inward = i === 0 ? 0.36 : i === 7 ? -0.36 : 0;
    const k = inward / Math.hypot(...way);
    post(b, [x + way[0] * k, z + way[1] * k], way);
  }

  post(b, older.place(older.length / 2, 0), [
    LINE[1][0] - LINE[0][0],
    LINE[1][1] - LINE[0][1],
  ]);

  // The parapet's coping, its top and its inner side.
  b.use(LIT);
  course(b, LINE, [
    [0, TOP - 0.12],
    [0.06, TOP - 0.1],
    [0.06, TOP + 0.02],
    [-0.3, TOP + 0.02],
    [-0.3, 12.7],
  ]);

  verandah(b, walls);
  hood(corner);
  groundFloor(walls, glass);
  behind(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const patricksBuilding: Civic = {
  id: "patricks-building",
  name: "Patrick’s Building",
  osm: 644824745,
  site: [1748631, 5427006.6, 12.1],
  // The council's has scaffolding round it, and is one with those next door.
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [
        ...moved(LINE, 3.4),
        [6.9, 13.1],
        [16.6, -8.3],
        [16.4, -9],
        [9.4, -12.1],
        [-4.4, -18.6],
      ],
      high: 17,
    },
  ],
  create,
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, pilaster, sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import {
  edgeOf,
  fascia,
  footway,
  fronts,
  shopWindow,
  span,
  strut,
} from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The corner building of 1907 that Scopa's pizzeria is in, across Ghuznee
// Street from the old Hallenstein's: pairs of windows between pairs of
// pilasters, crosses cut in its parapet, and an iron mansard with dormers.
//
// The council's block is behind it, with the mansard and the dormers' boxes.
// The fronts are off an agent's photos of about 2025, and their sizes are
// from those and the council's aerial photos (2022).
//
// Guessed: the two shops at the Ghuznee Street end, which the photos have
// from too far along to see into, and what's on the tables.

const PAINT = 0x7e7e7e;
const TRIM = 0x888888;
const SASH = 0xb0b0b0;
const NAVY = 0x464646;
const IRON = 0x606060;
const DARK = 0x444444;

/** The block's walls: along Ghuznee Street to the corner, then up Cuba. */
const LINE: Place[] = [
  [10.62, 0.66],
  [-8.13, -7.78],
  [-12.35, 1.68],
];

const OUT = 2.5;
const CORNER = 2;

const FOOT = 4.95;
const HEAD = 8.78;
const SHELF = 5.62;

/** Where a front's pairs of pilasters are, and its pairs of windows. */
interface Side {
  pairs: number[];
  windows: number[];
}

const SIDES: Side[] = [
  {
    pairs: [0.78, 5.35, 10.05, 14.75, 19.72],
    windows: [3.05, 7.7, 12.4, 17.2],
  },
  { pairs: [1.05, 5.5, 9.8], windows: [3.27, 7.65] },
];

function storey(wall: Elevation, glass: PaneBuilder, { pairs, windows }: Side) {
  const { b, length } = wall;

  const holes = windows.flatMap((at) =>
    [-0.67, 0.67].map((off): Opening => ({
      u: around(at + off, 0.46),
      y: [5.86, 8.32],
    }))
  );

  b.use(PAINT);
  wall.skin([0, length], [3.2, 10], 0, holes, -0.22);

  for (const hole of holes)
    sashes(wall, glass, hole, {
      v: -0.16,
      paint: SASH,
      meet: 0.48,
      small: [4, 2],
      frame: 0.06,
    });

  for (const at of pairs)
    for (const off of [-0.46, 0.46]) {
      pilaster(wall, at + off, 0.29, [FOOT, HEAD], 0.14, { tone: TRIM });
      wall.block(around(at + off, 0.34), [HEAD - 0.32, HEAD - 0.26], 0.18);
      wall.block(around(at + off, 0.36), [HEAD - 0.1, HEAD], 0.2);
    }

  b.use(TRIM);

  for (const [i, at] of windows.entries()) {
    const ledge: Span = [pairs[i] + 0.77, pairs[i + 1] - 0.77];
    wall.block(ledge, [SHELF - 0.12, SHELF], 0.14);
    wall.block([at - 0.19, at + 0.19], [SHELF, 8.45], 0.05);
    wall.block([at - 1.36, at + 1.36], [8.36, 8.5], 0.05);
  }

  // Rainwater, down between the last two.
  b.use(DARK);

  for (const at of [pairs[0], pairs[pairs.length - 1]])
    wall.block(around(at, 0.05), [3.4, HEAD], 0.12);
}

/** The cornice and the parapet, and a cross in it over each pair. */
function crown(b: ModelBuilder, walls: Elevation[]) {
  const line = moved(LINE, 0.28);

  b.use(TRIM);
  course(b, line, [
    [0, FOOT - 0.35],
    [0.2, FOOT - 0.33],
    [0.2, FOOT - 0.04],
    [0, FOOT],
  ]);
  course(b, line, [
    [0, HEAD],
    [0.18, HEAD],
    [0.18, HEAD + 0.12],
    [0.24, HEAD + 0.16],
    [0.24, HEAD + 0.22],
    [0, HEAD + 0.24],
  ]);
  course(b, line, [
    [0, 9.4],
    [0.1, 9.42],
    [0.16, 9.54],
    [0.44, 9.62],
    [0.5, 9.8],
    [0.56, 9.86],
    [0.56, 9.96],
    [0, 10.02],
  ]);
  b.use(PAINT);
  course(
    b,
    line,
    [
      [0, 10],
      [0, 10.52],
      [-0.5, 10.52],
    ],
    { back: -0.3 }
  );
  b.use(TRIM);
  course(
    b,
    line,
    [
      [0, 10.5],
      [0.05, 10.5],
      [0.05, 10.58],
      [-0.4, 10.58],
    ],
    { back: -0.3 }
  );

  for (const [i, wall] of walls.entries())
    for (const at of SIDES[i].pairs) {
      const half = 0.62;
      const [low, high]: Span = [10.02, 10.98];
      b.use(TRIM);
      wall.block(around(at, half), [low, high], 0.08, -0.42);
      b.use(DARK);
      patch(wall, around(at, half - 0.2), [low + 0.22, high - 0.18], 0.085);
      b.use(TRIM);

      for (const side of [-1, 1])
        sheet(
          wall,
          [
            [at - side * 0.42, low + 0.2],
            [at - side * 0.32, low + 0.2],
            [at + side * 0.42, high - 0.17],
            [at + side * 0.32, high - 0.17],
          ],
          0.1
        );
    }
}

/** The dormers' fronts, on the boxes the block has for them. */
function dormers(wall: Elevation, glass: PaneBuilder, v: number, at: number[]) {
  const { b } = wall;

  for (const middle of at) {
    const holes = [-0.6, 0.6].map((off): Opening => ({
      u: around(middle + off, 0.46),
      y: [10.72, 12.16],
    }));

    b.use(SASH);
    wall.skin(around(middle, 1.36), [10, 12.5], v + 0.16, holes, v);
    wall.block(
      around(middle, 1.37),
      [12.2, 12.5],
      v + 0.15,
      v - 0.4,
      "upright"
    );

    for (const hole of holes)
      sashes(wall, glass, hole, {
        v: v + 0.08,
        paint: 0xb0b0b0,
        meet: 0.46,
        small: [4, 2],
        frame: 0.05,
      });
    b.use(IRON);
    wall.moulding(around(middle, 1.5), [
      [v - 0.4, 12.42],
      [v + 0.2, 12.42],
      [v + 0.36, 12.52],
      [v + 0.36, 12.62],
      [v - 0.6, 12.68],
    ]);
  }
}

/** The ground floor: dark blue posts and glass, then the grey shops along. */
function street([ghuznee, cuba]: Elevation[], glass: PaneBuilder) {
  const { b } = ghuznee;

  const windows: [Elevation, Span, Span, "tables" | "goods"][] = [
    [ghuznee, [0.95, 3.7], [0.05, 2.95], "goods"],
    [ghuznee, [4.45, 6.95], [0, 2.95], "goods"],
    [ghuznee, [7.95, 10.4], [0, 2.95], "goods"],
    [ghuznee, [14.55, 19.95], [0.12, 3.06], "tables"],
    [cuba, [0.6, 4.75], [0.18, 3.06], "tables"],
    [cuba, [5.95, 10.05], [0.32, 3.06], "tables"],
  ];

  const doors: [Elevation, Span, number][] = [
    [ghuznee, [7.03, 7.87], -0.4],
    [ghuznee, [11.05, 12.1], -0.35],
    [cuba, [4.85, 5.85], 0.05],
  ];

  for (const [wall, tone, floor] of [
    [ghuznee, PAINT, -1],
    [cuba, NAVY, -0.8],
  ] as const) {
    b.use(tone);
    wall.skin(
      [0, wall.length],
      [floor, 3.3],
      0,
      [
        ...windows.flatMap(([on, u, y]) => (on === wall ? [{ u, y }] : [])),
        ...doors.flatMap(([on, u, low]) =>
          on === wall ? [{ u, y: [low, 2.95] satisfies Span }] : []
        ),
      ],
      -0.24
    );
  }

  for (const [i, [wall, u, y, show]] of windows.entries())
    shopWindow(wall, glass, { u, y }, { show, frame: NAVY, seed: 11 + i });

  for (const [i, [wall, u, low]] of doors.entries())
    shopWindow(
      wall,
      glass,
      { u, y: [low, 2.95] },
      {
        v: -0.18,
        across: 1,
        show: "nothing",
        frame: NAVY,
        seed: 31 + i,
        thick: 0.1,
      }
    );

  // The blue goes round the corner, as far as the posters.
  b.use(NAVY);
  patch(ghuznee, [14.1, 14.55], [-0.6, 3.3], 0.02);
  patch(ghuznee, [19.95, ghuznee.length], [-0.6, 3.3], 0.02);
  patch(ghuznee, [14.55, 19.95], [-0.6, 0.12], 0.02);
  patch(ghuznee, [14.55, 19.95], [3.06, 3.3], 0.02);

  // Posters on the plain piece beside it.
  for (const [k, tone] of [0x8c8c8c, 0x6a6a6a, 0x9a9a9a, 0x7a7a7a].entries()) {
    b.use(tone);
    patch(
      ghuznee,
      [12.6 + (k % 2) * 0.62, 13.16 + (k % 2) * 0.62],
      [0.7 + (k >> 1) * 0.9, 1.52 + (k >> 1) * 0.9],
      0.015
    );
  }
}

function verandah(b: ModelBuilder, walls: Elevation[]) {
  const line = moved(LINE, 0.2);
  const edge = edgeOf(LINE, OUT + 0.2, CORNER);
  b.use(0x6c6c6c);
  span(b, line, edge, [4.3, 4.2]);
  b.use(0x8a8a8a);
  span(b, line, edge, [3.36, 3.36], false);
  b.use(NAVY);
  fascia(b, line, edge, [3.32, 4.26]);

  // Iron struts down to its edge, and a string of bulbs under that.
  b.use(DARK);

  for (const [i, at] of [
    [0, 1.3],
    [0, 5.35],
    [0, 10.05],
    [0, 14.75],
    [0, 19.4],
    [1, 1.2],
    [1, 5.5],
    [1, 9.6],
  ])
    strut(walls[i], [at, 4.86, 0.1], [at, 4.3, OUT - 0.9], 0.05);

  for (const run of fronts(b, edge, -0.12)) {
    const many = Math.round(run.length / 1.9);
    b.use(0x909090, 0xffffff);

    for (let i = 0; i < many; i++)
      run.shape(
        [
          [(run.length * (i + 0.5)) / many - 0.05, 3.2],
          [(run.length * (i + 0.5)) / many + 0.05, 3.2],
          [(run.length * (i + 0.5)) / many, 3.32],
        ],
        0.05,
        -0.05
      );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE);

  walls.forEach((wall, i) => storey(wall, glass, SIDES[i]));
  crown(b, walls);
  dormers(walls[0], glass, -0.6, [3, 7.6, 12.3, 16.95]);
  dormers(walls[1], glass, -0.88, [3.15, 7.55]);
  street(walls, glass);
  verandah(b, walls);

  return { solid: b.build(), glass: glass.build() };
}

export const scopaCorner: Civic = {
  id: "scopa-corner",
  name: "Commercial Building of 1907, Cuba and Ghuznee Streets",
  osm: 253004002,
  site: [1748692.6, 5427148.7, 9.7],
  // The council's verandah, round the corner.
  gone: [{ outline: footway(LINE, 3), high: 4.5 }],
  create,
};

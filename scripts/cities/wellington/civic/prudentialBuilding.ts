import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Prudential Assurance Building at 332 Lambton Quay, Hennessy and
// Hennessy's of 1934: pale render over a stone base, windows in tall dark
// strips, bands of four lines round it, and dark blades that stand up over the
// parapet between them. The glass flats on its roof are of about 2010.
//
// The council's 2022 model has the walls, the flats and the lift tower as
// plain boxes. Where the windows go was measured off the council's aerial
// photos (2022). What it looks like is from photos on Wikimedia Commons: the
// whole front by Krzysztof Golik (2017) and its top by Tony Hisgett (2016).
// The carving over the windows and the arms over the door are only hinted at.
// The flats' balconies are set back in life, and flat to the wall here. The
// sides are the front's strips over again, as the aerial photos show them; the
// shops under the canopy are guessed, and the back's left to those photos.

const RENDER = 0x8c8c8c;
const PALE = 0xa0a0a0;
const LINE = 0x6c6c6c;
const PANEL = 0x4c4c4c;
const FLUTE = 0x626262;
const PLAQUE = 0x484848;
const STONE = 0x6c6c6c;
const RAISED = 0x868686;
const DARK = 0x3e3e3e;
const METAL = 0x5a5a5a;

/** The top of the base, the carved band under the top floor, and the parapet. */
const BASE = 8.96;
const CARVED: Span = [27.3, 28.2];
const TOP = 32.75;

/** Each floor's windows, in strips from the base to the carved band. */
const FLOORS = Array.from({ length: 6 }, (_, i): Span => [
  25.31 - 3.27 * i,
  26.86 - 3.27 * i,
]);

/** The top floor's, over the band. */
const CROWN: Span = [28.5, 29.96];

/** How far the piers stand out from the glass between them. */
const PIER = 0.42;

/** A strip of windows, one to a floor, with dark fluted panels between. */
function strip(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  high: number,
  flute = 0.27
) {
  const { b } = wall;

  b.use(PANEL);
  patch(wall, u, [BASE, high], 0.12);
  b.use(FLUTE);

  for (const [low, top] of FLOORS) {
    const over = Math.min(top + 1.72, high);

    if (over - top > 0.5)
      wall.row(
        [u[0] + 0.1, u[1] - 0.1],
        [top + 0.12, over - 0.14],
        0.14,
        flute,
        flute / 3
      );

    wall.glaze(glass, { u, y: [low, top] }, { v: 0.19, rise: 0.78, lit: 0.45 });
    b.use(FLUTE);
  }
}

/** Four lines, one over the other: the building's signature. */
function lines(wall: Elevation, u: Span, foot: number, v: number, step = 0.22) {
  for (let i = 0; i < 4; i++) {
    const low = foot + i * step;

    // Only seen from below, so they've no tops.
    wall.moulding(
      u,
      [
        [v, low],
        [v + 0.09, low],
        [v + 0.09, low + step * 0.45],
      ],
      false
    );
  }
}

/** The top floor of a pair of strips: windows, leaning panels and a blade. */
function crown(wall: Elevation, glass: PaneBuilder, pair: [Span, Span]) {
  const { b } = wall;
  const middle = (pair[0][1] + pair[1][0]) / 2;

  for (const u of pair) {
    const c = (u[0] + u[1]) / 2;

    wall.glaze(glass, { u, y: CROWN }, { v: 0.12, rise: 0.75, lit: 0.45 });

    // Over the window a panel of chevrons leans out to the parapet.
    b.use(PANEL);
    wall.face(
      [
        [u[0], CROWN[1], 0.14],
        [u[1], CROWN[1], 0.14],
        [u[1], TOP - 0.35, 0.34],
        [u[0], TOP - 0.35, 0.34],
      ],
      [0, 0, 1]
    );
    b.use(FLUTE);

    for (let y = CROWN[1] + 0.2; y < TOP - 1; y += 0.5)
      for (const side of [-1, 1]) {
        const out = 0.2 + ((y - CROWN[1]) / 2.4) * 0.2;

        wall.face(
          [
            [c, y, out],
            [c + side * (c - u[0]), y + 0.32, out],
            [c + side * (c - u[0]), y + 0.46, out],
            [c, y + 0.14, out],
          ],
          [0, 0, 1]
        );
      }

    b.use(PALE);
    bar(wall, u, [CROWN[0] - 0.08, CROWN[0]], 0.5, 0.1);

    // The carved plaques between the floors.
    b.use(PLAQUE);
    wall.block(
      [u[0] - 0.02, u[1] + 0.04],
      [27.4, 28.12],
      PIER + 0.05,
      PIER - 0.05
    );
    b.use(FLUTE);
    wall.disc(c, 27.76, 0.2, PIER + 0.07, { sides: 6 });
  }

  // The blade, from the band to over the parapet, deepest at its top.
  b.use(DARK);

  const blade: Span[] = [
    [PIER - 0.05, 28.15],
    [PIER + 0.12, 28.15],
    [PIER + 0.62, TOP + 0.55],
    [PIER + 0.5, TOP + 0.75],
    [PIER - 0.3, TOP + 0.75],
  ];

  wall.moulding(around(middle, 0.07), blade);
  b.use(PALE);
  lines(wall, [pair[0][1] + 0.06, pair[1][0] - 0.04], 27.42, PIER, 0.19);
}

/** A stretch of wall with its strips in pairs, from the base to the parapet. */
function wing(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  pairs: [Span, Span][],
  foot = BASE,
  flute?: number
) {
  const { b } = wall;
  const strips = pairs.flat();

  for (const u of strips) strip(wall, glass, u, FLOORS[0][1], flute);

  b.use(RENDER);
  wall.skin(
    [l, r],
    [foot, CARVED[1] + 0.1],
    PIER,
    strips.map((u): Opening => ({ u, y: [BASE, FLOORS[0][1]] })),
    0.1
  );

  // Over the band the pairs are open to the sky, with piers between them.
  let from = l;

  for (const [[left], [, right]] of [
    ...pairs,
    [
      [r, r],
      [r, r],
    ] satisfies [Span, Span],
  ]) {
    b.use(RENDER);
    wall.block([from, left], [CARVED[1], TOP], PIER, -0.3);

    if (from > l && left - from > 0.7)
      wall.block(
        [from + 0.12, left - 0.12],
        [TOP, TOP + 0.18],
        PIER - 0.04,
        -0.3
      );

    b.use(PALE);
    lines(wall, [from, left], TOP - 1.05, PIER, 0.24);
    lines(wall, [from + 0.06, left - 0.1], 27.42, PIER, 0.19);
    from = right;
  }

  for (const [[, p], [q]] of pairs) {
    b.use(RENDER);
    wall.block([p, q], [CARVED[1], TOP - 0.5], PIER - 0.06, 0, "upright");
  }

  for (const pair of pairs) crown(wall, glass, pair);
}

/** The middle of the front: taller, further out, and with the name on it. */
function middle(wall: Elevation, glass: PaneBuilder, c: number) {
  const { b } = wall;
  const span: Span = [c - 2.45, c + 2.45];
  const high = 30.06;
  const out = PIER + 0.26;

  const strips: Span[] = [
    [c - 1.25, c - 0.62],
    [c - 0.32, c + 0.32],
    [c + 0.62, c + 1.25],
  ];

  for (const u of strips) {
    strip(wall, glass, u, high);
    wall.glaze(glass, { u, y: [28.5, high] }, { v: 0.19, rise: 0.78 });
  }

  b.use(RENDER);
  wall.skin(
    span,
    [BASE, TOP + 0.75],
    out,
    strips.map((u) => ({ u, y: [BASE, high] })),
    0.1
  );
  ends(wall, span, [BASE, TOP + 0.75], out, -0.4);
  bar(wall, span, [TOP + 0.7, TOP + 0.75], out, -0.5);
  b.use(PALE);

  for (const u of [
    [span[0], c - 1.55],
    [c + 1.55, span[1]],
  ] satisfies Span[])
    lines(wall, u, TOP - 1.55, out, 0.24);

  bar(wall, around(c, 1.45), [high + 0.08, high + 0.2], out + 0.1, out);

  // The name in letters of the day, over a zigzag.
  b.use(LINE);
  patch(wall, around(c, 1.5), [30.45, 31.95], out + 0.01);
  b.use(PALE);
  wall.letters("PRUDENTIAL", [c, 31.32, out + 0.02], 0.5, {
    weight: 0.2,
    depth: 0.06,
  });

  for (let i = 0; i < 7; i++) {
    const u = c - 1.26 + i * 0.42;

    sheet(
      wall,
      i % 2
        ? [
            [u - 0.17, 30.55],
            [u + 0.17, 30.55],
            [u, 31.18],
          ]
        : [
            [u - 0.09, 30.55],
            [u + 0.09, 30.55],
            [u + 0.09, 31.18],
            [u - 0.09, 31.18],
          ],
      out + 0.06
    );
  }
}

/** The stone base: a frieze with the name, windows, a canopy and shops. */
function base(wall: Elevation, glass: PaneBuilder, c: number) {
  const { b, length } = wall;
  const out = PIER + 0.1;
  const whole: Span = [0, length];

  const windows: Opening[] = [
    [1.1, 3],
    [4.1, 5.75],
    [8.05, 10.3],
    [12.2, 13.9],
    [15.1, 16.95],
  ].map(([l, r]) => ({ u: [l, r], y: [4.96, 7.02] }));

  const shops: Opening[] = [
    [0.9, 6.3],
    [7.5, 10.7],
    [11.9, 17.3],
  ].map(([l, r]) => ({ u: [l, r], y: [0.75, 4.1] }));

  b.use(STONE);
  wall.skin(whole, [-1, BASE + 0.05], out, [...windows, ...shops], 0.05);
  ends(wall, whole, [-1, BASE], out);
  bar(wall, whole, [BASE, BASE + 0.05], out, PIER - 0.3);
  wall.block(around(c, 2.6), [7.1, BASE + 0.45], out + 0.22, PIER - 0.3);

  for (const { u, y } of windows)
    wall.glaze(glass, { u, y }, { v: 0.14, across: 2, rise: 1.36, lit: 0.6 });

  for (const { u, y } of shops)
    wall.glaze(
      glass,
      { u, y },
      {
        v: 0.14,
        across: Math.round((u[1] - u[0]) / 1.6),
        rise: 2.5,
        lit: 1,
        glow: 0xa8,
      }
    );

  b.use(RAISED);

  for (const { u } of windows) {
    bar(wall, [u[0] - 0.12, u[1] + 0.12], [4.82, 4.96], out + 0.12, out);
    wall.row([u[0], u[1]], [7.08, 7.3], out + 0.03, 0.3, 0.16);
  }

  const letters = (text: string, u: number, v = out) =>
    wall.letters(text, [u, 7.78, v], 0.5, {
      weight: 0.17,
      depth: 0.05,
      flat: true,
    });

  letters("PRUDENTIAL", 3.5);
  letters("19", c - 1.75, out + 0.22);
  letters("34", c + 1.75, out + 0.22);
  letters("ASSURANCE C", 14.35);
  wall.letters("O", [16.95, 7.98, out], 0.3, {
    weight: 0.2,
    depth: 0.05,
    flat: true,
  });

  // The company's arms: a shield, and a beast each side of it.
  b.use(0x9c9c9c);
  wall.shape(
    [
      [c - 0.34, 8.5],
      [c - 0.3, 7.95],
      [c, 7.6],
      [c + 0.3, 7.95],
      [c + 0.34, 8.5],
    ],
    out + 0.42,
    out
  );
  b.use(DARK);
  patch(wall, around(c, 0.06), [7.8, 8.45], out + 0.43);
  b.use(0x9c9c9c);

  for (const side of [-1, 1])
    wall.shape(
      [
        [c + side * 0.42, 7.75],
        [c + side * 0.8, 7.85],
        [c + side * 0.72, 8.75],
        [c + side * 0.46, 8.9],
      ],
      out + 0.36,
      out
    );

  wall.disc(c, 8.75, 0.24, out + 0.4, { sides: 7, back: out });

  // The canopy over the pavement, on stays from the wall.
  b.use(DARK);
  wall.moulding(
    [0.2, length - 0.2],
    [
      [0, 4.25],
      [2.9, 4.25],
      [2.9, 4.68],
      [0, 4.8],
    ]
  );
  b.use(0x808080, 0xc0c0c0);

  for (let u = 1.8; u < length; u += 3.6)
    wall.face(
      [
        [u, 4.23, 1.2],
        [u + 0.9, 4.23, 1.2],
        [u + 0.9, 4.23, 1.4],
        [u, 4.23, 1.4],
      ],
      [0, -1, 0]
    );
}

/** Metal walls of the flats on the roof, with their windows cut in them. */
function flats(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  windows: Opening[]
) {
  const { b } = wall;

  b.use(METAL);
  wall.skin([l, r], [low, high], v + 0.18, windows, v + 0.02);
  ends(wall, [l, r], [low, high], v + 0.18, v - 0.1);
  b.use(0x747474);
  bar(wall, [l, r], [high - 0.06, high + 0.04], v + 0.22, v - 0.2);

  for (const hole of windows)
    wall.glaze(glass, hole, {
      v: v + 0.09,
      across: Math.max(1, Math.round((hole.u[1] - hole.u[0]) / 1.5)),
      lit: 0.55,
      glow: 0xa0,
      behind: 0x5c,
    });
}

const box = (l: number, r: number, low: number, high: number): Opening => ({
  u: [l, r],
  y: [low, high],
});

/** The flats' storeys, and the balconies between their two halves. */
function roof(
  east: Elevation,
  north: Elevation,
  south: Elevation,
  west: Elevation,
  glass: PaneBuilder
) {
  const { b } = east;

  const rows: Span[] = [
    [32.9, 34.05],
    [34.65, 37.05],
    [37.65, 40.05],
  ];

  const walls: Span = [32.3, 41.25];
  const set = -1.2;

  flats(east, glass, [1.15, 17.05], walls, set, [
    ...rows.flatMap(([low, high]) => [
      box(1.6, 5.5, low, high),
      box(12.55, 16.6, low, high),
    ]),
    box(6.1, 11.9, 34.5, 37.3),
    box(6.1, 11.9, 37.6, 40.4),
  ]);
  flats(east, glass, [3.5, 14.45], [41.2, 44.35], -1.6, [
    box(3.95, 6.2, 41.5, 43.4),
    box(6.35, 11.6, 41.5, 43.4),
    box(11.75, 14.05, 41.5, 43.4),
  ]);

  // The balconies' floors, their glass rails, and the wall down the middle.
  b.use(0x808080);

  for (const y of [34.35, 37.35])
    bar(east, [6.1, 11.9], [y, y + 0.24], set + 0.62, set);

  b.use(METAL);
  ends(east, around(9, 0.08), [34.4, 40.4], set + 0.5, set);
  patch(east, around(9, 0.08), [34.4, 40.4], set + 0.5);

  for (const y of [34.59, 37.59]) {
    b.use(0x6e6e6e);
    patch(east, [6.1, 11.9], [y, y + 0.95], set + 0.56);
    b.use(0x969696);
    bar(east, [6.1, 11.9], [y + 0.95, y + 1.02], set + 0.62, set + 0.5);
  }

  flats(north, glass, [1.2, 9.75], walls, -1.25, [
    ...rows.map(([low, high]) => box(1.5, 4.7, low, high)),
    box(5.1, 5.7, 38.2, 39.85),
    box(7.25, 7.9, 38.3, 39.8),
    box(6.7, 7.9, 35.25, 36.75),
  ]);
  flats(north, glass, [15.4, 23.5], walls, -1.25, [
    box(20.3, 23.1, 34.65, 37.05),
    box(20.3, 23.1, 37.65, 40.05),
    box(17.2, 18.2, 35.25, 36.6),
    box(17.2, 17.9, 38.3, 39.7),
  ]);
  flats(south, glass, [15.35, 23.95], walls, -1.35, [
    box(20.4, 23.5, 34.65, 37),
    box(20.4, 23.5, 37.65, 39.9),
    box(17.3, 18.5, 35.15, 36.65),
    box(17.3, 17.9, 38.45, 39.55),
    box(19.4, 20, 38.65, 39.65),
  ]);
  flats(south, glass, [1.45, 9.95], walls, -1.35, [
    box(2, 4.4, 34.65, 36.85),
    box(2, 4.4, 37.85, 39.85),
    box(5.3, 6, 35.25, 36.55),
    box(6.9, 8.1, 35.25, 36.55),
    box(7.5, 8.1, 38.45, 39.55),
  ]);
  flats(west, glass, [1.2, 17], walls, -1.45, []);
}

export const prudentialBuilding: Civic = {
  id: "prudentialBuilding",
  name: "Prudential Assurance Building",
  osm: 256790290,
  site: [1748690.5, 5428003.7, 1.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Lambton Quay, the steps to the south, the bank's side, and the back.
    const east = new Elevation(b, [12.8, 4.04], [7, -13.2]);
    const south = new Elevation(b, [-11.11, 12.26], [12.85, 4.11]);
    const north = new Elevation(b, [6.95, -13.26], [-17.02, -5.14]);
    const west = new Elevation(b, [-17.06, -5.12], [-11.17, 12.24]);
    const c = 9.08;

    wing(
      east,
      glass,
      [0, c - 2.4],
      [
        [
          [1.15, 1.9],
          [2.3, 3.02],
        ],
        [
          [4.12, 4.86],
          [5.15, 5.87],
        ],
      ]
    );
    middle(east, glass, c);
    wing(
      east,
      glass,
      [c + 2.4, east.length],
      [
        [
          [12.3, 13.02],
          [13.35, 14.1],
        ],
        [
          [15.2, 15.92],
          [16.2, 16.92],
        ],
      ]
    );
    base(east, glass, c);

    wing(
      south,
      glass,
      [14.8, 25.3],
      [
        [
          [16.1, 16.72],
          [17.2, 17.85],
        ],
        [
          [19.2, 19.88],
          [20.25, 20.92],
        ],
        [
          [22.15, 22.8],
          [23.25, 23.9],
        ],
      ],
      3,
      0.4
    );
    wing(
      north,
      glass,
      [0, 10.5],
      [
        [
          [1.3, 1.95],
          [2.4, 3.05],
        ],
        [
          [4.45, 5.08],
          [5.4, 6.08],
        ],
        [
          [7.35, 7.97],
          [8.4, 9.02],
        ],
      ],
      BASE,
      0.6
    );
    roof(east, north, south, west, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";
import { mullions, OFFICE, shopRow } from "./willisParts";

// The Macarthy Building of 1913 on Willis Street, whose old front is kept
// before the offices that went up behind it in 2011: tall thin slabs side by
// side, with folded glass at their ends and metal down their long sides, right
// through to Boulcott Street.
//
// The council's 2022 model has the slabs, but with flat ends. The folds, the
// floors and the crooked lines of windows were measured off its photos of
// every side (2022), and the ends' shape is from photos and drawings by the
// architects and in two magazines (2011). The old front is from one of those
// photos, with its name on the frieze as well as it can be read.
//
// Guessed: how far each end leans, most of the Boulcott Street end's foot, and
// the old front's left bay, taken to match its right. The tenant's signs are
// left off.

const BRONZE = 0x747474;
const SHADE = 0x686868;
const CONCRETE = 0x8e8e8e;
const WHITE = 0xbcbcbc;
const DARK = 0x3a3a3a;
const SEAM = 0x5e5e5e;
const TUBE = 0xc4c4c4;
const STONE = 0xa8a8a8;
const CREAM = 0xb4b4b4;
const LEDGE = 0xbebebe;
const JOINT = 0x828282;
const IRON = 0x444444;
const STEEL = 0x5c5c5c;
const LAMP = 0x808080;

const STREET = -7.1;
const STOREY = 3.45;

/** How far out a slab's glass end is, by height, from its top down. */
type Fold = readonly (readonly [y: number, out: number])[];

const outAt = (fold: Fold, y: number) => {
  const i = Math.max(
    1,
    fold.findIndex(([foot]) => y >= foot - 1e-6)
  );

  const [[top, far], [foot, near]] = [fold[i - 1], fold[i]];

  return near + ((far - near) * (y - foot)) / (top - foot);
};

interface End {
  from: Place;
  to: Place;
  fold: Fold;
  seed: number;
}

/** The ends on Willis Street, left to right, then those on Boulcott Street. */
const ENDS: End[] = [
  {
    from: [27, 25.4],
    to: [30.2, 18.3],
    fold: [
      [34.4, 1.3],
      [20.6, 0.15],
      [8, 1.1],
    ],
    seed: 1,
  },
  {
    from: [33, 19.6],
    to: [35.8, 13.6],
    fold: [
      [41.4, 1.6],
      [24.15, 0.15],
      [-1.75, 2],
    ],
    seed: 2,
  },
  {
    from: [33.9, 12],
    to: [36.1, 7],
    fold: [
      [41.4, 0.3],
      [31.05, 1.7],
      [20.7, 0.3],
      [-1.75, 3.8],
    ],
    seed: 3,
  },
  {
    from: [36.1, 7],
    to: [38.4, 0.6],
    fold: [
      [34.6, 0.5],
      [20.8, 0.15],
      [-1.75, 3.6],
    ],
    seed: 4,
  },
  {
    from: [-46.2, -42.1],
    to: [-49.8, -34.1],
    fold: [
      [41.5, 0.2],
      [31.15, 1.6],
      [17.35, 0.3],
    ],
    seed: 5,
  },
  {
    from: [-49.4, -35],
    to: [-52.6, -27.1],
    fold: [
      [38.4, 0.2],
      [28.05, 0.9],
      [17.7, 0.2],
    ],
    seed: 6,
  },
  {
    from: [-54.4, -27.8],
    to: [-58, -19.6],
    fold: [
      [48.6, 1.2],
      [38.25, 1.4],
      [17.55, 0.2],
    ],
    seed: 7,
  },
  {
    from: [-57.4, -19],
    to: [-60.6, -11.8],
    fold: [
      [44.4, 1.6],
      [34.05, 0.2],
      [16.8, 0.5],
    ],
    seed: 8,
  },
];

/** The slabs' folded ends. Their glass is made upright here, and leant after. */
function shards(b: ModelBuilder) {
  const glass = new PaneBuilder();
  const leans: { e: Elevation; fold: Fold; panes: number }[] = [];

  for (const { from, to, fold, seed } of ENDS) {
    const e = new Elevation(b, from, to);
    const { length } = e;
    const [top] = fold[0];
    const [foot] = fold[fold.length - 1];
    const across = Math.round(length / 1.35);
    const wide = length / across;
    const out = (y: number) => outAt(fold, y);

    const lines = [
      ...new Set([
        ...fold.map(([y]) => y),
        ...Array.from(
          { length: Math.ceil((top - foot) / STOREY) },
          (_, i) => top - STOREY * i
        ),
      ]),
    ]
      .toSorted((p, q) => q - p)
      .filter((y, i, all) => i === 0 || all[i - 1] - y > 0.3);

    for (let i = 1; i < lines.length; i++) {
      const [high, low] = [lines[i - 1], lines[i]];
      const split = Math.round(across / 2);

      for (const [n, [l, r]] of [
        [0, split],
        [split, across],
      ].entries()) {
        const lit = roll(seed * 71 + i * 13 + n * 5);
        b.use(
          0x343434,
          lit < 0.36 ? (lit < 0.18 ? 0xa0a0a0 : 0x7c7c7c) : 0x0c0c0c
        );
        e.face(
          [
            [l * wide, low, out(low) - 0.05],
            [r * wide, low, out(low) - 0.05],
            [r * wide, high, out(high) - 0.05],
            [l * wide, high, out(high) - 0.05],
          ],
          [0, 0, 1]
        );
      }

      for (let k = 0; k < across; k++) {
        const [p, q] = [k * wide, (k + 1) * wide].map((u) => ({
          at: e.place(u, 0),
          out: [0, 0] satisfies Place,
        }));

        glass.bay(p, q, {
          bay: k,
          off: 0,
          foot: [low, low],
          head: [high, high],
          lookAt: OFFICE,
        });
      }

      leans.push({
        e,
        fold: [
          [high, out(high)],
          [low, out(low)],
        ],
        panes: across,
      });

      // A white edge to each floor, and the metal sides out to the glass.
      b.use(TUBE);
      e.face(
        [
          [0, low - 0.07, out(low) + 0.03],
          [length, low - 0.07, out(low) + 0.03],
          [length, low + 0.07, out(low) + 0.03],
          [0, low + 0.07, out(low) + 0.03],
        ],
        [0, 0, 1]
      );

      for (const [u, side] of [
        [0, -1],
        [length, 1],
      ]) {
        b.use(BRONZE);
        e.face(
          [
            [u, low, 0],
            [u, low, out(low) + 0.02],
            [u, high, out(high) + 0.02],
            [u, high, 0],
          ],
          [side, 0, 0]
        );
        b.use(TUBE);
        e.face(
          [
            [u - side * 0.14, low, out(low) + 0.05],
            [u + side * 0.02, low, out(low) + 0.05],
            [u + side * 0.02, high, out(high) + 0.05],
            [u - side * 0.14, high, out(high) + 0.05],
          ],
          [0, 0, 1]
        );
      }
    }

    // A lid where the head leans out, and a floor under the lowest.
    b.use(STEEL);

    for (const [y, up] of [
      [top, 1],
      [foot, -1],
    ])
      e.face(
        [
          [0, y, 0],
          [length, y, 0],
          [length, y, out(y) + 0.05],
          [0, y, out(y) + 0.05],
        ],
        [0, up, 0]
      );
  }

  return leant(glass, leans);
}

/** Moves each upright pane out to its slab's folded end, and tilts it. */
function leant(
  glass: PaneBuilder,
  leans: readonly { e: Elevation; fold: Fold; panes: number }[]
) {
  const geometry = glass.build();
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  let vertex = 0;

  for (const { e, fold, panes } of leans) {
    const [[top, far], [foot, near]] = fold;
    const [p, q] = [e.place(0, 0), e.place(0, 1)];
    const way: Place = [q[0] - p[0], q[1] - p[1]];
    const slope = (near - far) / (top - foot);
    const long = Math.hypot(1, slope);

    for (const last = vertex + panes * 6; vertex < last; vertex++) {
      const out = outAt(fold, position.getY(vertex));

      position.setXYZ(
        vertex,
        position.getX(vertex) + way[0] * out,
        position.getY(vertex),
        position.getZ(vertex) + way[1] * out
      );
      normal.setXYZ(vertex, way[0] / long, slope / long, way[1] / long);
    }
  }

  return geometry;
}

/** One crooked line of windows down a long side: its head, foot and storeys. */
function slot(
  e: Elevation,
  [head, foot]: readonly [Span, Span],
  first: number,
  seed: number
) {
  const { b } = e;
  const [[u, top], [w, low]] = [head, foot];
  const at = (y: number) => u + ((w - u) * (top - y)) / (top - low);

  const piece = (l: number, h: number, v: number) =>
    e.face(
      [
        [at(l) - 0.5, l, v],
        [at(l) + 0.5, l, v],
        [at(h) + 0.5, h, v],
        [at(h) - 0.5, h, v],
      ],
      [0, 0, 1]
    );

  for (let i = 0; i < 14; i++) {
    const y = first - STOREY * i;

    if (y > top + 0.6 || y < low + 0.4) continue;

    b.use(WHITE);
    piece(Math.max(y - 0.5, low), Math.min(y + 0.5, top), 0.07);

    if (y - 2.6 < low) continue;

    const lit = roll(seed * 37 + i * 3);
    b.use(DARK, lit < 0.34 ? 0x909090 : 0x0a0a0a);
    piece(y - 2.55, y - 0.5, 0.06);
  }
}

/** A long side: metal sheets, paler concrete, seams and lines of windows. */
function long(
  e: Elevation,
  {
    y: [low, high],
    pale = [],
    slots,
    first,
    from,
    datum,
    seed,
  }: {
    y: Span;
    pale?: readonly (readonly [Span, Span])[];
    /** Each line's top and foot, as [along, down] on the sheet it's off. */
    slots: readonly (readonly [Span, Span])[];
    first: number;
    from: number;
    datum: number;
    seed: number;
  }
) {
  const { b, length } = e;
  const placed = ([u, down]: Span): Span => [u - from, datum - down];

  b.use(BRONZE);
  patch(e, [0, length], [low, high], 0.03);
  b.use(CONCRETE);

  for (const [u, y] of pale) patch(e, u, y, 0.04);

  b.use(SEAM);

  for (let y = first - 0.9; y > low; y -= STOREY)
    patch(e, [0, length], [y, y + 0.06], 0.045);

  slots.forEach(([head, foot], i) =>
    slot(e, [placed(head), placed(foot)], first, seed + i)
  );
}

/** The dark slot between the slabs, behind a screen of long bars. */
function screen(e: Elevation, u: Span, [low, high]: Span, turn: number) {
  const { b } = e;
  b.use(DARK);
  patch(e, u, [low, high], 0.06);

  for (let y = low + 0.4; y < high; y += 0.86) {
    b.use(y > turn ? TUBE : SHADE);
    patch(e, u, [y, y + 0.34], 0.1);
  }
}

/** The old front's end bays: coursed walls, a window over a window. */
function endBay(e: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = e;
  const middle = (l + r) / 2;

  const holes: Opening[] = [
    { u: around(middle, 0.42), y: [0.5, 2.75] },
    { u: around(middle, 0.42), y: [4.2, 6.15] },
  ];

  b.use(CREAM);
  e.skin([l, r], [-1.1, 7.1], 0.24, holes, 0.04);
  ends(e, [l, r], [-1.1, 7.1], 0.24);
  holes.forEach((hole, i) =>
    e.glaze(glass, hole, {
      v: 0.1,
      across: 2,
      rise: 0.75,
      lit: 0.5,
      seed: i + l,
    })
  );

  // Its courses, as the lines between them.
  b.use(JOINT);

  for (let y = -0.6; y < 6.9; y += 0.42) {
    if (Math.abs(y - 3.55) < 0.3) continue;

    for (const u of [
      [l, middle - 0.44],
      [middle + 0.44, r],
    ] satisfies Span[])
      patch(e, u, [y, y + 0.06], 0.245);
  }

  b.use(LEDGE);
  e.block([l - 0.05, r + 0.05], [3.4, 3.72], 0.36, 0.2);
  e.block(around(middle, 0.13), [2.7, 3.35], 0.4, 0.2, "upright");

  // Over the upper window: scrolls, a broken pediment, a swag and a wreath.
  for (const u of [middle - 0.6, middle + 0.6])
    e.block(around(u, 0.1), [5.35, 6.5], 0.48, 0.24, "hung");

  e.block([l + 0.2, r - 0.2], [6.5, 6.66], 0.6, 0.2);

  for (const side of [-1, 1])
    e.shape(
      [
        [middle + side * 0.88, 6.66],
        [middle + side * 0.12, 6.96],
        [middle + side * 0.12, 7.12],
        [middle + side * 0.88, 6.82],
      ],
      0.6,
      0.2
    );

  b.use(CREAM);
  e.block([l, r], [7.1, 8.75], 0.3, -0.6);
  e.block(around(middle, 0.45), [7.5, 9.35], 0.44, -0.6);
  b.use(LEDGE);
  e.block([l - 0.06, r + 0.06], [8.75, 8.9], 0.4, -0.7);
  e.disc(middle, 8.35, 0.36, 0.56, { sides: 10, back: 0.4 });
  b.use(JOINT);
  e.disc(middle, 8.35, 0.2, 0.57, { sides: 8 });
  b.use(LEDGE);

  for (const side of [-1, 1])
    e.band(
      [
        [middle + side * 0.85, 7.75],
        [middle + side * 0.6, 7.38],
        [middle + side * 0.3, 7.36],
        [middle, 7.62],
      ],
      side * 0.14,
      0.42,
      0.3
    );
}

function oldFront(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [28.7, 32.4], [33.6, 21.5]);
  const { length } = e;
  const [l, r] = [2.15, length - 2.15];
  const middles = [-2.805, -0.935, 0.935, 2.805].map((u) => length / 2 + u);

  for (const span of [
    [0, l],
    [r, length],
  ] satisfies Span[])
    endBay(e, glass, span);

  const rows: Span[] = [
    [0.35, 2.95],
    [4.4, 6.45],
  ];

  const holes = rows.flatMap((y) =>
    middles.map((u): Opening => ({ u: around(u, 0.66), y }))
  );

  b.use(CREAM);
  e.skin([l, r], [-1.1, 7.1], 0.12, holes, 0.02);
  holes.forEach((hole, i) => {
    const [low, high] = hole.y;
    const bar = low + (high - low) * 0.6;
    e.glaze(
      glass,
      { u: hole.u, y: [low, bar] },
      { v: 0.08, across: 1, lit: 0.5, seed: i }
    );
    e.glaze(
      glass,
      { u: hole.u, y: [bar, high] },
      { v: 0.09, across: 4, rise: 0.4, from: bar, lit: 0.5, seed: i }
    );
  });

  // Pilasters with little masks between the windows, and stepped aprons.
  for (const [low, high] of rows) {
    b.use(LEDGE);
    e.block([l, r], [high, high + 0.2], 0.3, 0.1);

    for (let i = 0; i < 5; i++) {
      const u = middles[0] - 0.935 + 1.87 * i;
      b.use(LEDGE);
      e.block(around(u, 0.17), [low, high - 0.16], 0.24, 0.1, "upright");
      e.block(around(u, 0.25), [high - 0.16, high], 0.34, 0.1);
      b.use(JOINT);
      e.disc(u, high - 0.42, 0.09, 0.3, { sides: 6, back: 0.24 });
    }

    for (const u of middles) {
      b.use(LEDGE);
      e.block(around(u, 0.78), [low - 0.2, low], 0.32, 0.1);
      b.use(CREAM);
      e.block(around(u, 0.7), [low - 0.5, low - 0.2], 0.22, 0.1);

      for (const side of [-0.5, 0.5])
        e.block(
          around(u + side, 0.2),
          [low - 0.85, low - 0.5],
          0.2,
          0.1,
          "hung"
        );
    }
  }

  // The cornice, its frieze with the building's name, and a low parapet.
  b.use(LEDGE);
  e.moulding(
    [l, r],
    [
      [0.12, 7.42],
      [0.3, 7.5],
      [0.78, 7.72],
      [0.78, 7.9],
      [0.3, 8],
      [0.3, 8.4],
      [-0.3, 8.4],
    ],
    false
  );
  e.row([l, r], [7.36, 7.54], 0.36, 0.42, 0.18, 0.12);

  for (const u of middles) e.block(around(u, 0.3), [8, 8.52], 0.4, 0.2);

  b.use(CREAM);
  patch(e, [l, r], [6.65, 7.42], 0.16);
  b.use(SEAM);
  e.letters("MACARTHY BUILDINGS", [length / 2, 6.86, 0.17], 0.34, {
    flat: true,
    depth: 0.02,
  });

  // The ledge under the first floor, small lights, and the verandah on stays.
  b.use(LEDGE);
  e.moulding(
    [-0.05, length + 0.05],
    [
      [0, -1.42],
      [0.42, -1.2],
      [0.42, -1.08],
      [0.2, -0.95],
    ]
  );
  b.use(CREAM);
  patch(e, [0, length], [-3.4, -1.4], 0.06);

  for (const u of [1.1, ...middles, length - 1.1])
    e.glaze(
      glass,
      { u: around(u, 0.66), y: [-2.6, -1.65] },
      { v: 0.13, across: 2, lit: 0.6 }
    );

  shops(e, glass);
}

/** Under the old front: a dark verandah on white stays, and dark shops. */
function shops(e: Elevation, glass: PaneBuilder) {
  const { b, length } = e;
  b.use(IRON);
  e.moulding(
    [-0.1, length + 0.4],
    [
      [0, -3.55],
      [3, -3.55],
      [3.05, -3.35],
      [3.2, -3.2],
      [3.2, -2.95],
      [0, -2.8],
    ]
  );
  b.use(TUBE);
  b.sides = 4;

  for (const u of [0.6, 3.3, 6, 8.7, 11.3])
    b.cylinder(e.at([u, -1.3, 0.3]), e.at([u, -2.95, 2.9]), 0.035);

  b.sides = 8;
  b.use(IRON);
  patch(e, [0, length], [STREET - 0.8, -3.4], 0.04);
  shopRow(
    e,
    glass,
    [
      [0.5, 3.4],
      [3.9, 7],
      [9.3, 11.6],
    ],
    [STREET + 0.45, -3.85],
    { seed: 301, frame: 0x505050 }
  );
  shopRow(e, glass, [[7.4, 8.9]], [STREET, -4.4], {
    seed: 305,
    frame: 0x606060,
  });
  b.use(LAMP, 0xffffff);

  for (const u of [2, 5.5, 9])
    e.block(around(u, 0.35), [-3.6, -3.55], 1.65, 1.5);
}

/** The new slabs' foot on Willis Street: stone piers and a glass canopy. */
function foot(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [34.5, 20.4], [42.3, 2.8]);
  const { length } = e;
  const TOP = -1.75;

  b.use(STONE);
  patch(e, [0, length], [STREET - 0.8, TOP], 0);
  ends(e, [0, length], [STREET - 0.8, TOP], 0, -5);
  b.use(STEEL);
  e.face(
    [
      [0, TOP, -5],
      [length, TOP, -5],
      [length, TOP, 0],
      [0, TOP, 0],
    ],
    [0, 1, 0]
  );
  shopRow(
    e,
    glass,
    [
      [1.1, 6],
      [7.1, 11.4],
      [12.5, 18.4],
    ],
    [STREET + 0.1, -3.9],
    { seed: 311, wide: 1.6 }
  );
  shopRow(
    e,
    glass,
    [
      [1.1, 6],
      [7.1, 11.4],
      [12.5, 18.4],
    ],
    [-3.4, -2],
    { seed: 321, wide: 1.6 }
  );
  b.use(CONCRETE);

  for (const u of [0.55, 6.55, 11.95, 18.95])
    e.block(around(u, 0.45), [STREET - 0.8, TOP], 0.2, 0, "upright");

  // The canopy's glass and its bars.
  b.use(0x9c9c9c);

  for (const up of [1, -1])
    e.face(
      [
        [-0.3, -1.45, 0],
        [length, -1.45, 0],
        [length, -1.2, 3.3],
        [-0.3, -1.2, 3.3],
      ],
      [0, up, 0]
    );

  b.use(TUBE);

  for (let u = -0.2; u < length; u += 1.55)
    e.face(
      [
        [u, -1.43, 0],
        [u + 0.12, -1.43, 0],
        [u + 0.12, -1.17, 3.3],
        [u, -1.17, 3.3],
      ],
      [0, 1, 0]
    );

  bar(e, [-0.3, length], [-1.34, -1.14], 3.36, 3.2);
  b.use(LAMP, 0xffffff);

  for (const u of [3.5, 9.2, 15.4])
    e.block(around(u, 0.4), [-1.6, -1.55], 1.4, 1.25);
}

/** The foot at Boulcott Street, up the hill: glass between stone piers. */
function boulcott(b: ModelBuilder, glass: PaneBuilder) {
  for (const { from, to, fold, seed } of ENDS.slice(4)) {
    const e = new Elevation(b, from, to);
    const { length } = e;
    const [low, high] = [14.2, fold[fold.length - 1][0]];
    b.use(STONE);
    patch(e, [0, length], [low - 2, high], 0.03);
    shopRow(e, glass, [[0.6, length - 0.6]], [low, high - 0.5], {
      seed: seed * 41,
      wide: 1.8,
      v: 0.07,
    });
    b.use(STEEL);
    bar(e, [-0.2, length + 0.2], [high - 0.3, high - 0.05], 1.7, 0);
  }
}

function sides(b: ModelBuilder) {
  // South-west, over the car park: the long slab, then the one in front.
  const west = new Elevation(b, [-60.9, -11.1], [6.2, 18.9]);

  long(west, {
    y: [8, 44.9],
    pale: [
      [
        [13.6, 22.8],
        [13.5, 43.5],
      ],
      [
        [29.6, 35.2],
        [13.5, 43.5],
      ],
      [
        [63.7, 66.6],
        [8, 40.5],
      ],
    ],
    slots: [
      [
        [5.3, 9],
        [6.3, 38.8],
      ],
      [
        [10.6, 9],
        [8.2, 38.8],
      ],
      [
        [12.1, 9],
        [12.1, 22],
      ],
      [
        [15, 22.3],
        [15, 38.8],
      ],
      [
        [24.9, 9],
        [24.9, 38.8],
      ],
      [
        [29.8, 11.5],
        [30.5, 28.6],
      ],
      [
        [28.6, 28.8],
        [28.6, 38.8],
      ],
      [
        [39.3, 9],
        [39.3, 15],
      ],
      [
        [37.3, 15.2],
        [37.3, 38.8],
      ],
      [
        [44.3, 9],
        [41.8, 38.8],
      ],
      [
        [46, 9],
        [47.8, 38.8],
      ],
      [
        [63.2, 12],
        [63.2, 32],
      ],
      [
        [65, 32.2],
        [65, 45],
      ],
      [
        [70.6, 14.5],
        [68.4, 34],
      ],
    ],
    first: 41.4,
    from: 1.6,
    datum: 52.9,
    seed: 401,
  });
  screen(west, [49.6, 56.6], [6, 44.6], 33);

  const near = new Elevation(b, [1, 20.7], [24.7, 31.4]);

  long(near, {
    y: [-5, 37.8],
    pale: [
      [
        [3, 13.9],
        [-5, 37.6],
      ],
    ],
    slots: [
      [
        [87.7, 15.3],
        [87.7, 22.1],
      ],
      [
        [85.8, 22.3],
        [85.8, 42],
      ],
      [
        [91.3, 15.3],
        [93.4, 42],
      ],
    ],
    first: 37.6,
    from: 71.2,
    datum: 52.9,
    seed: 431,
  });

  // North-east: the front slab, the taller one set back over it, the far one.
  long(new Elevation(b, [38.4, 0.6], [3.4, -15.5]), {
    y: [-6, 34.7],
    pale: [
      [
        [18.8, 24.6],
        [-6, 34.5],
      ],
      [
        [34, 38.4],
        [-6, 34.5],
      ],
    ],
    slots: [
      [
        [11.3, 16],
        [12.4, 46],
      ],
      [
        [18, 16],
        [15.9, 46],
      ],
      [
        [19.7, 16],
        [20.8, 46],
      ],
      [
        [25.5, 16],
        [25.5, 33],
      ],
      [
        [23.6, 33.4],
        [23.6, 46],
      ],
      [
        [30.4, 16],
        [30.4, 26],
      ],
      [
        [32.4, 26.2],
        [32.4, 46],
      ],
      [
        [35.4, 16],
        [34.3, 46],
      ],
      [
        [40.2, 16],
        [40.2, 46],
      ],
    ],
    first: 32,
    from: 7.3,
    datum: 50.4,
    seed: 451,
  });
  long(new Elevation(b, [36.2, 6.3], [1.9, -9.1]), {
    y: [34.7, 41.4],
    slots: [13.3, 18.8, 28.3, 30.2, 37.8, 40.5].map((u) => [
      [u, 9.2],
      [u, 15.6],
    ]),
    first: 38.9,
    from: 6.9,
    datum: 50.4,
    seed: 471,
  });

  const far = new Elevation(b, [0.5, -22.2], [-45.4, -42.3]);

  long(far, {
    y: [7, 41.4],
    slots: [
      [
        [57.8, 9.5],
        [55, 37],
      ],
      [
        [59.7, 9.5],
        [59.7, 37],
      ],
      [
        [68, 9.5],
        [68, 37],
      ],
      [
        [87.8, 9.5],
        [87.8, 34],
      ],
      [
        [94, 9.5],
        [92.8, 34],
      ],
      [
        [96.2, 9.5],
        [97.9, 34],
      ],
    ],
    first: 38.9,
    from: 51.3,
    datum: 50.4,
    seed: 481,
  });

  const between = new Elevation(b, [-2.1, -16.4], [-0.1, -21]);
  b.use(DARK);
  patch(between, [0, between.length], [2.7, 41.4], 0.03);
  b.use(SHADE);

  for (let y = 3; y < 41.2; y += 0.86)
    patch(between, [0, between.length], [y, y + 0.34], 0.07);

  const back = new Elevation(b, [3.5, -14], [-2.1, -16.4]);
  screen(back, [0, back.length], [2.8, 41.4], 60);
}

/** The roofs' long dark ribs of plant, and pale edges to the slabs. */
function roofs(b: ModelBuilder) {
  b.use(CONCRETE);

  for (const [p, q, y] of [
    [[-60.9, -11.1], [6.2, 18.9], 44.9],
    [[1, 20.7], [24.7, 31.4], 37.8],
    [[38.4, 0.6], [3.4, -15.5], 34.7],
    [[0.5, -22.2], [-45.4, -42.3], 41.4],
  ] satisfies [Place, Place, number][]) {
    const e = new Elevation(b, p, q);
    bar(e, [0, e.length], [y - 0.35, y + 0.12], 0.1, -0.4);
  }

  // Louvres round the plant on the tallest slab.
  const plant = new Elevation(b, [-45, -22.3], [-12.8, -8.3]);
  b.use(SHADE);
  mullions(plant, [0, plant.length], [48.3, 50.5], 24, 0.05, 0.3);
  flat(
    b,
    [
      [6.2, 18.9],
      [6.6, 18],
      [-60.5, -12],
      [-60.9, -11.1],
    ],
    45.02
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const leaning = shards(b);
  sides(b);
  oldFront(b, glass);
  foot(b, glass);
  boulcott(b, glass);
  roofs(b);

  return {
    solid: b.build(),
    glass: mergeGeometries([glass.build(), leaning]),
  };
}

export const macarthyBuilding: Civic = {
  id: "macarthy-building",
  name: "Macarthy Building",
  osm: 256790063,
  site: [1748646.3, 5427833.5, 8.5],
  create,
};

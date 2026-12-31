import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { ahead, barred, ledge } from "./taranakiParts";
import { bayed, wire } from "./teAroParts";
import type { Civic } from "./types";

// 120 to 126 Courtenay Place: a row of shops of 1908 with one storey over them,
// all half columns and little gables, and flats of about 2000 stacked behind
// its parapet in the same dress.
//
// It's off NZFC's photo of 2016 from the tower at the end of the street, which
// has it in the greys it's in now. Where everything is along the front was read
// off the council's aerial photos of 2022. Its block has the roofs.
//
// Guessed: how deep the balconies are, the ornament on the old front, which is
// only a blur in the photos, and the shops under the verandah.

const WALL = 0x8c8c8c;
const PALE = 0xb4b4b4;
const COLUMN = 0xa0a0a0;
const TRIM = 0x545454;
const DARK = 0x3e3e3e;
const VERANDAH = 0x6e6e6e;

const LEFT: Place = [-20.83, 16.04];
const RIGHT: Place = [0.12, 31.94];

const OUT = 0.2;

/** The old front's windows, and the three that have a head over the cornice. */
const PLAIN = [2.3, 4.25, 6.2, 12, 14.1, 19.85, 21.95];

const HEADS = [
  { u: 9, round: true },
  { u: 17, round: false },
  { u: 24.95, round: true },
];

const PEDESTALS = [0.8, 7.65, 10.35, 15.65, 18.35, 23.55];

const arc = (u: number, half: number, foot: number, rise: number): Span[] =>
  Array.from({ length: 9 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 8);

    return [u + Math.cos(angle) * half, foot + Math.sin(angle) * rise];
  });

/** A slab of a building's front, its metres counted along the whole of it. */
interface Slab {
  wall: Elevation;
  from: number;
}

const on = ({ from }: Slab, [l, r]: Span): Span => [l - from, r - from];

/** A window in the flats: dark steel, with a pale sill. */
function flat(
  slab: Slab,
  glass: PaneBuilder,
  span: Span,
  y: Span,
  { v = 0.07, across = 2 }: { v?: number; across?: number } = {}
) {
  const { wall } = slab;
  const u = on(slab, span);

  wall.glaze(glass, { u, y }, { v, across, lit: 0.5, glow: 0x78 });
  wall.b.use(PALE);
  ledge(wall, u, y[0], {
    out: v + 0.08,
    back: v - 0.07,
    past: 0.07,
    tall: 0.1,
  });
}

function oldFront(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const windows = [
    ...PLAIN.map((u): Opening => ({ u: around(u, 0.3), y: [5.75, 8.05] })),
    ...HEADS.map(({ u }): Opening => ({ u: around(u, 0.36), y: [5.75, 8.2] })),
  ];

  b.use(WALL);
  wall.skin([-OUT, length], [4.4, 9.2], OUT, windows);

  for (const hole of windows) {
    barred(wall, glass, hole, {
      v: 0.08,
      paint: TRIM,
      rails: [0.62],
      frame: 0.05,
      lit: 0.5,
    });

    const middle = (hole.u[0] + hole.u[1]) / 2;
    const half = (hole.u[1] - hole.u[0]) / 2 + 0.3;
    const top = hole.y[1];

    // Two half columns, what they carry, and a small gable over it.
    for (const side of [-1, 1]) {
      const u = middle + side * half;

      b.use(COLUMN);
      post(wall, [u, OUT], [5.95, top - 0.12], 0.15);
      wall.block(around(u, 0.2), [5.7, 5.95], OUT + 0.2, OUT);
      wall.block(around(u, 0.2), [top - 0.14, top + 0.04], OUT + 0.2, OUT);
    }

    b.use(COLUMN);
    wall.block(
      around(middle, half + 0.2),
      [top + 0.04, top + 0.24],
      OUT + 0.22,
      OUT
    );
    wall.shape(
      [
        [middle - half * 0.75, top + 0.24],
        [middle, top + 0.55],
        [middle + half * 0.75, top + 0.24],
      ],
      OUT + 0.16,
      OUT
    );
  }

  // Broad piers part the bays, each over a pale pedestal.
  for (const u of PEDESTALS) {
    b.use(COLUMN);
    wall.block(around(u, 0.24), [5.75, 9], OUT + 0.14, OUT, "upright");
    b.use(PALE);
    wall.block(around(u, 0.27), [4.75, 5.62], OUT + 0.24, OUT);
    wall.block(around(u, 0.34), [5.6, 5.78], OUT + 0.32, OUT);
  }

  b.use(TRIM);
  wall.moulding(
    [-OUT, length],
    [
      [OUT, 4.4],
      [OUT + 0.06, 4.4],
      [OUT + 0.06, 5.5],
      [OUT + 0.16, 5.56],
      [OUT, 5.7],
    ]
  );
  wall.moulding(
    [-OUT, length],
    [
      [OUT, 9.02],
      [OUT + 0.2, 9.08],
      [OUT + 0.42, 9.36],
      [OUT + 0.42, 9.5],
      [0, 9.66],
      [-0.7, 10.15],
    ]
  );

  for (const { u, round } of HEADS) {
    const half = 1.2;

    const line = round
      ? arc(u, half, 9.3, 0.95)
      : ([
          [u - half, 9.35],
          [u, 10.2],
          [u + half, 9.35],
        ] satisfies Span[]);

    b.use(COLUMN);
    wall.shape(round ? line : [...line], OUT + 0.3, 0);
    b.use(TRIM);
    wall.band(line, 0.24, OUT + 0.56, 0);
    b.use(PALE);
    wall.disc(u, 9.62, 0.2, OUT + 0.36, { sides: 8, back: OUT + 0.3 });
    wall.block(around(u, half + 0.05), [9.7, 10.55], -0.15, -0.5);
    wall.block(around(u, half + 0.2), [10.5, 10.66], -0.05, -0.6);
  }

  // The corner of the lane at its end.
  b.use(PALE);
  wall.block([-OUT - 0.03, 0.3], [4.4, 9], OUT + 0.05, OUT, "upright");
}

/** A verandah that slopes down to its edge, hung from rods. */
function canopy(wall: Elevation) {
  const { b, length } = wall;
  const [l, r] = [-0.1, length];
  const [near, far] = [0.3, 3.15];

  b.use(VERANDAH);
  wall.face(
    [
      [l, 4.42, near],
      [r, 4.42, near],
      [r, 3.86, far],
      [l, 3.86, far],
    ],
    [0, 1, 0.2]
  );
  b.use(0x969696);
  wall.face(
    [
      [l, 3.5, near],
      [r, 3.5, near],
      [r, 3.5, far],
      [l, 3.5, far],
    ],
    [0, -1, 0]
  );
  b.use(0x5a5a5a);
  wall.block([l, r], [3.44, 3.92], far + 0.04, far - 0.04);

  for (const u of [l, r])
    wall.face(
      [
        [u, 3.5, near],
        [u, 4.42, near],
        [u, 3.88, far],
        [u, 3.5, far],
      ],
      [u - length / 2, 0, 0]
    );

  // Ribs in its iron, and the rods.
  b.use(0x606060);

  for (let u = l + 0.75; u < r; u += 0.75)
    wall.face(
      [
        [u, 4.43, near],
        [u + 0.05, 4.43, near],
        [u + 0.05, 3.875, far],
        [u, 3.875, far],
      ],
      [0, 1, 0.2]
    );
  b.use(0x7a7a7a);

  for (const u of [0.9, 4.25, 7.65, 10.35, 14.1, 18.35, 21.95, 25.6])
    wire(b, wall.at([u, 6.15, 0.3]), wall.at([u, 4, 2.75]), 0.03);

  b.use(0x808080, 0xffffff);

  for (const u of [3, 7.6, 12.4, 17, 21.6])
    wall.block(around(u, 0.35), [3.44, 3.5], 1.7, 1.55);
}

/** A bay with a gable, between two dark pilasters. */
function gabled(
  slab: Slab,
  glass: PaneBuilder,
  span: Span,
  [eaves, peak]: Span,
  floors: readonly Span[]
) {
  const { wall } = slab;
  const { b } = wall;
  const [l, r] = on(slab, span);
  const middle = (l + r) / 2;
  const v = 0.26;

  b.use(WALL);
  wall.block([l, r], [9.6, eaves], v, 0, "upright");
  wall.shape(
    [
      [l, eaves],
      [middle, peak - 0.2],
      [r, eaves],
    ],
    v,
    0
  );
  b.use(TRIM);

  for (const u of [l, r])
    wall.block(around(u, 0.2), [9.6, eaves], v + 0.16, 0, "upright");
  wall.band(
    [
      [l - 0.25, eaves - 0.12],
      [middle, peak - 0.3],
      [r + 0.25, eaves - 0.12],
    ],
    0.32,
    v + 0.26,
    0
  );

  for (const y of floors) {
    const middleOf = (span[0] + span[1]) / 2;

    flat(slab, glass, around(middleOf, 0.45), y, { v: v + 0.07 });
    b.use(COLUMN);
    wall.shape(
      [
        [middle - 0.5, y[1] + 0.05],
        [middle, y[1] + 0.32],
        [middle + 0.5, y[1] + 0.05],
      ],
      v + 0.1,
      v
    );
  }
}

/** Solid balcony fronts, with the dark of a balcony between each two. */
function balconies(
  slab: Slab,
  glass: PaneBuilder,
  span: Span,
  doors: readonly Span[]
) {
  const { wall } = slab;
  const { b } = wall;
  const u = on(slab, span);

  b.use(DARK, 0x0c0c0c);
  patch(wall, u, [16.55, 18.05], 0.03);

  for (const door of doors)
    wall.glaze(
      glass,
      { u: on(slab, door), y: [16.6, 17.95] },
      { v: 0.09, across: 2, lit: 0.6, glow: 0x70 }
    );

  for (const [low, high] of [
    [15.15, 16.6],
    [18, 19.35],
  ]) {
    b.use(0x9a9a9a);
    wall.block(u, [low, high], 0.52, 0);
    b.use(PALE);
    wall.block(u, [low, low + 0.14], 0.6, 0);
    wall.block(u, [high - 0.08, high + 0.04], 0.58, 0);
  }
}

/** The tower at each end: two oriel windows over two balconies. */
function tower(slab: Slab, glass: PaneBuilder, middle: number) {
  const { wall } = slab;
  const { b, length } = wall;
  const u = middle - slab.from;

  b.use(WALL);
  patch(wall, [0.3, length - 0.3], [9.7, 21.2], 0.03);
  b.use(PALE);

  for (const span of [
    [-0.05, 0.36],
    [length - 0.36, length + 0.05],
  ] satisfies Span[]) {
    wall.block(span, [9.6, 21.75], 0.14, 0);
    b.use(TRIM);
    wall.block([span[0] - 0.05, span[1] + 0.05], [21.75, 21.95], 0.2, -0.45);
    b.use(PALE);
  }

  wall.band(arc(u, length / 2 - 0.42, 20.75, 0.42), 0.2, 0.12, 0);

  for (const y of [
    [15.5, 17.25],
    [18.45, 20.2],
  ] satisfies Span[]) {
    const line: Place[] = [
      wall.place(u - 0.8, 0.02),
      wall.place(u - 0.46, 0.55),
      wall.place(u + 0.46, 0.55),
      wall.place(u + 0.8, 0.02),
    ];

    bayed(b, glass, line, y, {
      paint: TRIM,
      across: [1, 2, 1],
      half: 0.04,
      lit: 0.6,
      seed: middle + y[0],
    });
    b.use(PALE);

    for (const [near, far] of [
      [y[1], y[1] + 0.4],
      [y[0], y[0] - 0.28],
    ])
      b.loft([
        line.map(([x, z]) => [x, near, z]),
        [0.45, 0.3, -0.3, -0.45].map((at, i) => {
          const [x, z] = wall.place(u - at, i % 3 ? 0.2 : 0.02);

          return [x, far, z];
        }),
      ]);
  }

  for (const y of [
    [12.75, 14.8],
    [10.05, 11.85],
  ] satisfies Span[])
    flat(slab, glass, around(middle, 0.75), y);

  // A balcony with rails, over a solid one.
  b.use(PALE);
  wall.block([0.3, length - 0.1], [12.4, 12.62], 1.05, 0);
  wall.block([0.3, length - 0.1], [9.6, 10.5], 0.5, 0);
  b.use(TRIM);
  wall.block([0.3, length - 0.1], [13.5, 13.57], 1.02, 0.97);

  for (let i = 0; i <= 8; i++)
    wire(
      b,
      wall.at([0.34 + ((length - 0.5) * i) / 8, 12.6, 1]),
      wall.at([0.34 + ((length - 0.5) * i) / 8, 13.52, 1]),
      0.018
    );
}

/** The tall middle, with a round head and four lights to a window. */
function centre(slab: Slab, glass: PaneBuilder) {
  const { wall } = slab;
  const { b } = wall;
  const middle = 12.8;
  const u = middle - slab.from;
  const windows = around(u, 1.7);

  b.use(TRIM);

  for (const side of [-2.52, 2.52]) {
    wall.block(around(u + side, 0.24), [9.6, 22.3], 0.34, 0);
    b.use(PALE);
    wall.block(around(u + side, 0.34), [22.3, 22.5], 0.42, -0.4);
    b.use(TRIM);
  }

  for (const y of [
    [10.95, 12.4],
    [13.35, 15.3],
    [16.15, 18.1],
    [18.95, 20.65],
  ] satisfies Span[]) {
    barred(
      wall,
      glass,
      { u: windows, y },
      {
        v: 0.08,
        paint: TRIM,
        posts: [0.25, 0.5, 0.75],
        half: 0.05,
        frame: 0.07,
        lit: 0.6,
      }
    );
    b.use(PALE);
    wall.surround({ u: windows, y }, 0.12, 0.13);
    wall.block([windows[0] - 0.2, windows[1] + 0.2], [y[0] - 0.24, y[0]], 0.24);
  }

  b.use(TRIM);
  wall.block([u - 2.3, u + 2.3], [12.62, 12.86], 0.24);

  const head = arc(u, 1.85, 20.85, 0.85);
  b.use(COLUMN);
  wall.shape(head, 0.12, 0);
  b.use(TRIM);
  wall.band(head, 0.28, 0.38, 0);

  for (const side of [-1, 1])
    wall.block(around(u + side * 1.99, 0.17), [20.3, 20.9], 0.38, 0);
}

/** A side of a tower: small windows, and two pale strips with an arch. */
function flank(
  wall: Elevation,
  glass: PaneBuilder,
  [foot, v]: Span,
  strips: Span,
  windows: readonly (readonly [u: number, rows: number])[]
) {
  const { b, length } = wall;
  const rows = [19.9, 16.9, 13.8, 10.9, 7.9];

  for (const [u, count] of windows)
    for (const y of rows.slice(0, count)) {
      const hole: Opening = { u: around(u, 0.36), y: around(y, 0.52) };

      wall.glaze(glass, hole, { v: v + 0.07, across: 2, lit: 0.4 });
      b.use(PALE);
      wall.surround(hole, 0.13, v + 0.12);
      wall.block(around(u, 0.49), [y - 0.66, y - 0.52], v + 0.14);
    }

  b.use(PALE);

  for (const u of strips) wall.block(around(u, 0.22), [foot, 21.7], v + 0.1);
  const middle = (strips[0] + strips[1]) / 2;
  const half = (strips[1] - strips[0]) / 2 - 0.2;
  wall.band(arc(middle, half, 20.75, 0.45), 0.16, v + 0.09);

  b.use(TRIM);
  wall.block([0, strips[0] - 0.22], [20.75, 21.05], v + 0.12);
  wall.block([strips[1] + 0.22, length], [20.75, 21.05], v + 0.12);

  if (foot < 10) wall.block([0, length], [foot - 0.2, foot], v + 0.14);
}

/** The top floor, set back from the parapets, with a round gable of its own. */
function topFloor(b: ModelBuilder, glass: PaneBuilder) {
  const back = new Elevation(b, [-19.6, 14.8], [1.2, 29.9]);
  const top = new Elevation(b, [-12.28, 18.84], [-5.04, 23.68]);

  for (const [u, y, v] of [
    [[3.7, 6.7], [19.35, 20.75], 0.12],
    [[7.8, 9.2], [19.35, 20.6], 0.12],
    [[16.1, 17.1], [19.35, 20.5], 0.28],
    [[18.9, 19.9], [19.35, 20.6], 0.28],
    [[21.1, 22.1], [19.35, 20.5], 0.28],
  ] satisfies [Span, Span, number][])
    back.glaze(glass, { u, y }, { v, across: 2, lit: 0.5, glow: 0x70 });

  for (const u of [
    [2.35, 4.15],
    [5.75, 7.35],
  ] satisfies Span[])
    top.glaze(glass, { u, y: [21.75, 23.5] }, { v: 0.1, across: 3, lit: 0.5 });

  b.use(0x9a9a9a);
  top.shape(
    [
      [0.7, 23.6],
      [0.7, 24.5],
      [1.6, 24.5],
      ...arc(4.35, 2, 24.6, 0.85),
      [7.1, 24.5],
      [8, 24.5],
      [8, 23.6],
    ],
    0.16,
    -0.15
  );
  b.use(PALE);
  top.band(arc(4.35, 2, 24.62, 0.85), 0.14, 0.24, -0.2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, LEFT, RIGHT);

  oldFront(front, glass);
  canopy(front);
  shops(
    front,
    glass,
    [
      { span: [0.6, 4.7], door: [3.6, 4.6], over: 4, seed: 3 },
      { span: [5.2, 9.4], door: [6.8, 7.8], over: 4, seed: 8 },
      { span: [9.9, 14.6], door: [12, 13], over: 5, seed: 12 },
      { span: [15.1, 18.2], door: [15.3, 16.3], over: 3, seed: 17 },
      { span: [18.7, 22.1], door: [21, 22], over: 4, seed: 23 },
      { span: [22.6, 25.9], door: [23.6, 24.6], over: 3, seed: 29 },
    ],
    {
      foot: () => -0.45,
      top: 3.2,
      v: 0.32,
      tone: 0x7c7c7c,
      frame: 0x4a4a4a,
      transom: 0.55,
    }
  );
  b.use(WALL);
  patch(front, [-OUT, front.length], [3.5, 4.45], 0.3);

  const slab = (from: number, start: Place, end: Place): Slab => ({
    wall: new Elevation(b, start, end),
    from,
  });

  const west = slab(3.45, [-17.66, 17.4], [-12.51, 21.38]);
  const middle = slab(9.95, [-12.62, 21.52], [-8.07, 24.96]);
  const east = slab(15.65, [-8.01, 24.87], [-2.23, 29.34]);

  tower(slab(0.35, [-19.55, 14.74], [-17.06, 16.58]), glass, 1.9);
  tower(slab(23.05, [-1.29, 28.22], [1.06, 29.91]), glass, 24.5);

  balconies(
    west,
    glass,
    [3.5, 7.4],
    [
      [4, 5.4],
      [5.8, 7],
    ]
  );
  flat(west, glass, [5.35, 6.95], [13.1, 14.8], { across: 3 });
  flat(west, glass, [3.7, 4.6], [13.75, 14.85]);
  flat(west, glass, [5.55, 6.95], [11.05, 12.3], { across: 3 });
  gabled(
    west,
    glass,
    [7.55, 9.95],
    [18.1, 19.15],
    [
      [16.1, 17.75],
      [13.2, 14.9],
      [11.05, 12.3],
    ]
  );

  centre(middle, glass);

  balconies(
    east,
    glass,
    [18.75, 22.9],
    [
      [19, 20.4],
      [21, 22.6],
    ]
  );
  gabled(
    east,
    glass,
    [15.9, 18.45],
    [15.2, 16.2],
    [
      [13.2, 14.75],
      [11.05, 12.3],
    ]
  );

  for (const u of [
    [19.15, 20],
    [21.3, 22.35],
  ] satisfies Span[]) {
    flat(east, glass, u, [13.05, 14.7]);
    flat(east, glass, u, [10.95, 12.1]);
  }

  topFloor(b, glass);
  flank(
    new Elevation(b, [-11.8, 3.43], [-19.55, 14.76]),
    glass,
    [9.35, 0.02],
    [7.7, 10.5],
    [
      [2.5, 2],
      [9.1, 5],
      [12.55, 3],
    ]
  );
  flank(
    new Elevation(b, [1.2, 30], [5.9, 19.5]),
    glass,
    [12, 0.1],
    [3.6, 6.4],
    [
      [2, 3],
      [5, 3],
    ]
  );

  return { solid: b.build(), glass: glass.build() };
}

export const courtenay120: Civic = {
  id: "courtenay-120",
  name: "120 Courtenay Place",
  osm: 914034537,
  site: [1749004.5, 5427255.1, 3.8],
  gone: [{ outline: ahead(LEFT, RIGHT, [-0.3, 26.7], 4), high: 4.7 }],
  create,
};

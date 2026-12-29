import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Sacred Heart Chapel of Erskine College, on the hill over Island Bay:
// John Swan's French Gothic of 1930, mended and opened again in 2023. The
// convent that stood beside it has gone.
//
// The council's 2022 model has its walls and roofs. Here are the windows with
// their hood moulds and leads, the buttresses and the steel that now holds
// them, the corbels under the eaves, the crosses, vents and louvres on the
// roof, the north chapel's stone gable, and the porch and ramp of the mending.
// They're off two photos from the air in Archifact's own account of the work
// and the Institute of Architects' (2023 and 2024), and measured on the
// council's aerial photos of 2022.
//
// Guessed: the south side's buttresses and mouldings, which are the north
// side's again where the council's photos have the same shapes; how far the
// ramp's floor climbs; and that the windows glow faintly after dark, as I found
// no photo of it then.

const RENDER = 0x868686;
const PALE = 0x949494;
const CREAM = 0xb8b8b8;
const WORN = 0x7c7c7c;
const STAINED = 0x686868;
const STEEL = 0x444444;
const ROOF = 0x5a5a5a;
const PIPE = 0x565656;
const SHADE = 0x3c3c3c;
const TIMBER = 0x767676;
const WHITE = 0xcccccc;

/** How bright the nave's windows are at night, all alike: it's one room. */
const GLOW = 0x9c;

const NORTH: [Place, Place] = [
  [14.74, -1.95],
  [-19.28, -3.39],
];

const SOUTH: [Place, Place] = [
  [-19.73, 7.29],
  [14.15, 8.71],
];

const APSE: [Place, Place][] = [
  [
    [17.43, 1.6],
    [14.1, -1.93],
  ],
  [
    [17.28, 5.75],
    [17.43, 1.6],
  ],
  [
    [14.15, 8.67],
    [17.28, 5.75],
  ],
];

const EAVES = 15.36;
const STRING = 10.1;

/** A pointed opening about `u`. */
const lancet = (u: number, wide: number, y: Span, rise: number): Opening => ({
  u: [u - wide / 2, u + wide / 2],
  y,
  rise,
  pointed: true,
});

/** A pointed moulding over a window, with a stop at each end. */
function hood(
  e: Elevation,
  u: number,
  half: number,
  [foot, top]: Span,
  rise: number
) {
  const line = head(lancet(u, half * 2, [foot, top], rise));
  e.b.use(PALE);
  e.band([[u - half, foot], ...line, [u + half, foot]], 0.12, 0.2);

  for (const side of [-1, 1])
    e.block(
      [u + side * (half + 0.12) - 0.13, u + side * (half + 0.12) + 0.13],
      [foot - 0.12, foot + 0.02],
      0.22,
      0,
      "hung"
    );
}

/** One of the nave's tall windows: leaded, in a pale frame barred across. */
function tall(e: Elevation, glass: PaneBuilder, u: number) {
  const hole = lancet(u, 0.72, [10.65, 14.6], 0.8);

  e.glaze(glass, hole, { v: 0.09, across: 2, lit: 1, glow: GLOW, seed: 3 });
  e.b.use(RENDER);
  e.skin(hole.u, hole.y, 0.11, [hole], 0.09);
  e.b.use(CREAM);
  e.surround(hole, 0.1, 0.15);

  for (const y of [11.4, 12.15, 12.9, 13.65])
    e.moulding(
      hole.u,
      [
        [0.12, y],
        [0.12, y + 0.05],
      ],
      false
    );

  e.b.use(PALE);
  e.moulding(
    [u - 0.6, u + 0.6],
    [
      [0, 10.4],
      [0.16, 10.42],
      [0.05, 10.64],
    ]
  );
  hood(e, u, 0.62, [13.75, 14.88], 1.1);
}

/** The three smaller ones by the west end, whose hoods run together. */
function triple(e: Elevation, glass: PaneBuilder, middles: number[]) {
  for (const u of middles) {
    const hole = lancet(u, 0.5, [12.35, 14.35], 0.55);

    e.glaze(glass, hole, { v: 0.09, across: 2, rise: 0.5, lit: 0 });
    e.b.use(RENDER);
    e.skin(hole.u, hole.y, 0.11, [hole], 0.09);
    e.b.use(CREAM);
    e.surround(hole, 0.08, 0.14);
    e.block([u - 0.4, u + 0.4], [12.2, 12.34], 0.18);
    e.b.use(PALE);
    e.band(head(lancet(u, 1.05, [13.8, 14.72], 0.85)), 0.09, 0.18);
  }
}

/**
 * A buttress, faced with steel up to a sloped stone cap with a small gable to
 * it, from the ground or a roof at `foot`.
 */
function buttress(
  e: Elevation,
  u: number,
  foot: number,
  { top = 14.05, wide = 0.78, deep = 0.7, step = STRING, back = 0 } = {}
) {
  const span: Span = [u - wide / 2, u + wide / 2];
  e.b.use(STEEL);

  if (step > foot + 0.5) {
    e.block(span, [foot, step], deep + 0.12, back, "upright");
    e.moulding(span, [
      [back, step],
      [deep + 0.12, step],
      [deep, step + 0.22],
      [back, step + 0.22],
    ]);
  }

  e.block(span, [Math.max(foot, step), top], deep, back, "upright");
  e.b.use(PALE);
  e.moulding(span, [
    [back, top],
    [deep + 0.03, top],
    [deep + 0.03, top + 0.1],
    [Math.max(back, 0) + 0.02, top + 1],
  ]);
  e.shape(
    [
      [span[0] + 0.06, top + 0.1],
      [span[1] - 0.06, top + 0.1],
      [u, top + 0.62],
    ],
    deep + 0.05,
    deep - 0.3
  );
}

/** A pipe down a wall from under the eaves, on its brackets. */
function downpipe(e: Elevation, u: number, [foot, top]: Span) {
  e.b.use(PIPE);
  e.block([u - 0.055, u + 0.055], [foot, top], 0.16, 0.04, "upright");

  for (let y = foot + 1.2; y < top; y += 6)
    e.block([u - 0.12, u + 0.12], [y, y + 0.09], 0.18);
}

/** The corbels under the eaves, and the moulding they hold. */
function corbels(e: Elevation, [l, r]: Span) {
  e.b.use(SHADE);
  e.moulding(
    [l, r],
    [
      [0, 15.18],
      [0.26, 15.2],
      [0.26, EAVES],
    ],
    false
  );
  // They're told apart by the dark between them.
  e.row([l + 0.05, r - 0.05], [14.96, 15.19], 0.04, 0.62, 0.3);
}

const string = (e: Elevation, [l, r]: Span) => {
  e.b.use(PALE);
  e.moulding(
    [l, r],
    [
      [0, STRING - 0.08],
      [0.12, STRING - 0.04],
      [0.12, STRING + 0.04],
      [0, STRING + 0.14],
    ],
    false
  );
};

/** A window of two lights with a quatrefoil over them, in the apse. */
function traceried(e: Elevation, glass: PaneBuilder) {
  const u = e.length / 2;
  const whole = lancet(u, 1.7, [10.55, 15], 1.45);

  const lights = [-0.42, 0.42].map((k) =>
    lancet(u + k, 0.62, [10.63, 14.05], 0.55)
  );

  e.glaze(glass, whole, { v: 0.07, across: 4, lit: 1, glow: GLOW, seed: 3 });

  // The glass, then the stone it's set in, then the wall over its corners.
  e.b.use(CREAM);
  e.skin(whole.u, whole.y, 0.1, lights, 0.07);
  e.b.use(0x343434, 0x606060);

  for (const [du, dy] of [
    [-0.13, 0],
    [0.13, 0],
    [0, -0.13],
    [0, 0.13],
  ])
    e.disc(u + du, 14.4 + dy, 0.14, 0.115, { sides: 8 });

  e.b.use(RENDER);
  e.skin(whole.u, whole.y, 0.13, [whole], 0.1);
  e.b.use(PALE);
  e.surround(whole, 0.14, 0.2);
  e.moulding(
    [u - 1.05, u + 1.05],
    [
      [0, 10.25],
      [0.2, 10.28],
      [0.06, 10.56],
    ]
  );
  hood(e, u, 1.18, [13.7, 15.14], 1.4);
}

/** A cross on a stem, its arms along a wall. */
function cross(
  e: Elevation,
  [u, y, v]: Vec,
  tall: number,
  { arm = tall * 0.3, thick = tall * 0.055, tone = CREAM } = {}
) {
  const middle = y + tall * 0.66;
  e.b.use(tone);
  e.block([u - thick, u + thick], [y, y + tall], v + thick, v - thick);
  e.block(
    [u - arm, u + arm],
    [middle - thick, middle + thick],
    v + thick * 0.9,
    v - thick * 0.9
  );

  // Its backs, for the crosses that are seen from both sides.
  for (const [[l, r], [low, high], out] of [
    [[u - thick, u + thick], [y, y + tall], thick],
    [[u - arm, u + arm], [middle - thick, middle + thick], thick * 0.9],
  ] satisfies [Span, Span, number][])
    e.face(
      [
        [l, low, v - out],
        [r, low, v - out],
        [r, high, v - out],
        [l, high, v - out],
      ],
      [0, 0, -1]
    );
}

/** The nave's walls between the west end and the apse. */
function nave(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, ...NORTH);
  const south = new Elevation(b, ...SOUTH);

  for (const u of [10.6, 14.05, 17.4, 20.8, 24.2]) tall(north, glass, u);

  for (const u of [10.05, 13.45, 16.8, 20.15, 23.5]) tall(south, glass, u);

  triple(north, glass, [28.5, 29.98, 31.45]);
  triple(south, glass, [2.7, 4.18, 5.66]);

  // Those over the north block start from its roof.
  for (const [u, foot] of [
    [2.45, 2],
    [8.75, -1],
    [12.35, -1],
    [15.75, 8.6],
    [21.65, 9.4],
    [27.3, 9.4],
  ])
    buttress(north, u, foot);

  for (const [u, foot] of [
    [7.05, -1],
    [8.4, -1],
    [11.7, -1],
    [15, 0],
    [18.4, 1],
    [21.7, 2],
    [24.75, 3],
    [32.6, 6],
  ])
    buttress(south, u, foot, { wide: u < 9 ? 0.6 : 0.78 });

  corbels(north, [0.3, 32.4]);
  corbels(south, [1.9, 33.6]);

  for (const span of [
    [0.4, 2],
    [9.2, 11.9],
    [12.8, 15.3],
  ] satisfies Span[])
    string(north, span);

  for (const span of [
    [8.9, 11.25],
    [12.15, 14.55],
    [15.45, 17.95],
    [18.85, 21.25],
    [22.15, 24.3],
  ] satisfies Span[])
    string(south, span);

  downpipe(north, 0.75, [3, 15]);
  downpipe(north, 15.2, [8.7, 15]);
  downpipe(north, 32.3, [10.4, 15]);
  downpipe(south, 1.75, [-0.8, 14.6]);
}

function apse(b: ModelBuilder, glass: PaneBuilder) {
  for (const [from, to] of APSE) {
    const e = new Elevation(b, from, to);
    traceried(e, glass);
    corbels(e, [0.1, e.length - 0.1]);
    string(e, [0.4, e.length - 0.4]);
  }

  // One on each corner, square to neither wall.
  for (const [[x, z], [ox, oz], foot] of [
    [[14.1, -1.93], [0.42, -0.907], 3],
    [[17.43, 1.6], [0.93, -0.367], 4],
    [[17.28, 5.75], [0.9, 0.436], 5],
    [[14.15, 8.67], [0.34, 0.94], 6],
  ] satisfies [Place, Place, number][])
    buttress(
      new Elevation(b, [x - oz / 2, z + ox / 2], [x + oz / 2, z - ox / 2]),
      0.5,
      foot,
      { back: -0.3, deep: 0.62 }
    );
}

/** A stepped moulding over windows that stand apart: [from, to, up]s. */
function label(e: Elevation, steps: [number, number, number][]) {
  const line = steps.flatMap(([l, r, y]): Span[] => [
    [l, y],
    [r, y],
  ]);

  e.band(line, 0.11, 0.16);
}

/** The front of the north chapel: old stone, a niche and a cross on its gable. */
function northChapel(b: ModelBuilder) {
  const e = new Elevation(b, [12.73, -8.92], [4.71, -9.25]);
  const middle = 3.42;
  const slope = (u: number) => 15.05 - Math.abs(u - middle) * 1.36;

  // The gable's older, darker face, up to its coping.
  b.use(WORN);
  e.face(
    [
      [0.75, 8.3, 0.05],
      [6.2, 8.3, 0.05],
      [6.2, slope(6.2), 0.05],
      [middle, slope(middle), 0.05],
      [0.75, slope(0.75), 0.05],
    ],
    [0, 0, 1]
  );

  const coping = (side: number) => {
    const foot = middle + side * 3.05;

    const line: Span[] = [
      [foot, slope(foot) - 0.1],
      [middle, slope(middle) - 0.1],
    ];

    e.band(side < 0 ? line : line.toReversed(), 0.44, 0.52, -0.3);
  };

  b.use(STAINED);
  coping(-1);
  coping(1);

  // The blocks its coping stands on, with the buttresses under them.
  b.use(PALE);

  for (const u of [0.38, 6.55]) {
    e.block([u - 0.42, u + 0.42], [10.1, 10.62], 0.62, -0.4);
    e.block([u - 0.36, u + 0.36], [8.9, 10.1], 0.52, -0.4);
    buttress(e, u, 0, { top: 8.15, wide: 0.74, deep: 0.8, step: 4.6 });
  }

  // Steps down the aisle's roof on the west.
  b.use(STAINED);

  for (const [l, r, y] of [
    [6.97, 7.3, 9.55],
    [7.3, 7.65, 9.05],
    [7.65, 8.05, 8.5],
  ])
    e.block([l, r], [y - 1.1, y], 0.54, -0.3);

  // A row of blind arches in the peak, over a string course.
  b.use(PALE);
  e.block([2.05, 4.8], [11.62, 11.8], 0.16);

  for (const [u, top] of [
    [2.42, 12.45],
    [2.92, 13],
    [3.42, 13.75],
    [3.92, 13],
    [4.42, 12.45],
  ]) {
    const arch = lancet(u, 0.34, [11.8, top], 0.3);
    b.use(PALE);
    e.band(head(arch), 0.06, 0.12);
    e.block([u - 0.23, u - 0.17], [11.8, top - 0.3], 0.12, 0, "upright");
    e.block([u + 0.17, u + 0.23], [11.8, top - 0.3], 0.12, 0, "upright");
    b.use(RENDER);
    e.face(
      [
        [u - 0.17, 11.8, 0.07],
        [u + 0.17, 11.8, 0.07],
        [u + 0.17, top - 0.3, 0.07],
        [u, top, 0.07],
        [u - 0.17, top - 0.3, 0.07],
      ],
      [0, 0, 1]
    );
  }

  // The niche.
  const niche = lancet(middle, 0.86, [9.2, 11.1], 0.62);
  b.use(PALE);
  e.face(
    [
      [niche.u[0], 9.2, 0.07],
      [niche.u[1], 9.2, 0.07],
      ...head(niche)
        .toReversed()
        .map(([u, y]): Vec => [u, y, 0.07]),
    ],
    [0, 0, 1]
  );
  b.use(WORN);
  e.surround(niche, 0.09, 0.17);
  e.block([middle - 0.58, middle + 0.58], [9, 9.2], 0.26);
  hood(e, middle, 0.68, [10.35, 11.38], 0.95);

  // Labels over both rows of windows.
  b.use(PALE);
  label(e, [
    [0.7, 1.75, 8.02],
    [1.75, 2.65, 7.55],
    [2.65, 4.15, 8.02],
    [4.15, 4.85, 7.55],
    [4.85, 6.15, 8.02],
  ]);
  label(e, [
    [0.72, 1, 3.4],
    [1, 2.45, 3.85],
    [2.45, 4.25, 3.4],
    [4.25, 5.75, 3.85],
    [5.75, 6.1, 3.4],
  ]);

  // The stone stem that the cross stands on, off the top of the gable.
  b.use(STAINED);
  b.loft(
    [
      [14.4, 0.34],
      [15.5, 0.3],
      [15.55, 0.2],
      [16.6, 0.15],
    ].map(([y, half]): Vec[] => [
      e.at([middle - half, y, 0.18]),
      e.at([middle + half, y, 0.18]),
      e.at([middle + half, y, 0.18 - half * 2]),
      e.at([middle - half, y, 0.18 - half * 2]),
    ])
  );
  cross(e, [middle, 16.55, 0.02], 1.5, {
    arm: 0.5,
    thick: 0.11,
    tone: STAINED,
  });
}

/** The gable of the south transept, with a round window. */
function southTransept(b: ModelBuilder) {
  const e = new Elevation(b, [5.28, 11.62], [11.9, 11.89]);
  const u = 3.38;

  b.use(CREAM);
  e.disc(u, 11.05, 1, 0.12, { sides: 16, back: 0 });
  b.use(0x343434, 0x484848);
  e.disc(u, 11.05, 0.74, 0.14, { sides: 16 });
  b.use(CREAM);

  // Four leaves of stone.
  for (const [du, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ])
    e.block(
      [u + du * 0.55 - (dy ? 0.045 : 0.2), u + du * 0.55 + (dy ? 0.045 : 0.2)],
      [
        11.05 + dy * 0.55 - (du ? 0.045 : 0.2),
        11.05 + dy * 0.55 + (du ? 0.045 : 0.2),
      ],
      0.17,
      0.14
    );
}

/** The block along the north side: small lancets, pipes and louvred gablets. */
function northBlock(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-0.51, -11.62], [-15.74, -12.17]);

  for (const u of [12.1, 14.25]) {
    const hole = lancet(u, 0.62, [1.75, 3.85], 0.6);
    e.glaze(glass, hole, { v: 0.09, across: 1, rise: 0.7 });
    b.use(RENDER);
    e.skin(hole.u, hole.y, 0.11, [hole], 0.09);
    b.use(CREAM);
    e.surround(hole, 0.08, 0.14);
    b.use(PALE);
    e.block([u - 0.45, u + 0.45], [1.55, 1.74], 0.16);
  }

  downpipe(e, 13.2, [-0.8, 8.2]);

  const west = new Elevation(b, [-19.09, -8.4], [-19.87, 6.87]);
  downpipe(west, 5.95, [-0.8, 8.4]);
  downpipe(west, 14.4, [5.4, 12.2]);

  // Hoods and sills round the pairs of windows on the west end.
  b.use(PALE);
  west.block([10.95, 13.95], [8.3, 8.46], 0.2);
  west.block([9.35, 13.6], [9.86, 10.02], 0.2);
  west.block([11.15, 13.45], [5.75, 5.92], 0.2);

  // The louvres in the ends of its roof.
  for (const [from, to] of [
    [
      [-3.62, -5.44],
      [-3.49, -8.9],
    ],
    [
      [-12.45, -9.22],
      [-12.58, -5.76],
    ],
  ] satisfies [Place, Place][])
    louvres(new Elevation(b, from, to), [0.95, 2.51], [10.32, 10.9], 0.14);
}

/** A triangle of slats in a gable, in its frame. */
function louvres(e: Elevation, [l, r]: Span, [foot, top]: Span, every: number) {
  const middle = (l + r) / 2;
  e.b.use(SHADE);
  e.face(
    [
      [l, foot, 0.05],
      [r, foot, 0.05],
      [middle, top, 0.05],
    ],
    [0, 0, 1]
  );
  e.b.use(PALE);

  for (let y = foot + every; y < top - every; y += every) {
    const half = ((r - l) / 2) * (1 - (y - foot) / (top - foot));
    e.moulding(
      [middle - half, middle + half],
      [
        [0.13, y - every * 0.42],
        [0.06, y],
      ],
      false
    );
  }

  e.b.use(CREAM);
  e.band(
    [
      [l, foot],
      [middle, top],
      [r, foot],
    ],
    0.1,
    0.16
  );
  e.block([l - 0.05, r + 0.05], [foot - 0.08, foot + 0.03], 0.17);
}

/** What stands on the main roof. */
function roof(b: ModelBuilder) {
  louvres(
    new Elevation(b, [-17.68, 0.35], [-17.9, 4.17]),
    [0.35, 3.47],
    [14.95, 18.35],
    0.22
  );

  const stem = new Elevation(b, [-17.85, 1.76], [-17.89, 2.76]);
  cross(stem, [0.5, 18.4, -0.05], 0.9, { arm: 0.001 });

  // The vents: little gables astride the ridge, their crosses along it.
  for (const [x, z] of [
    [8.95, 3.34],
    [-6.03, 2.72],
  ])
    for (const side of [1, -1]) {
      const e = new Elevation(
        b,
        [x - side, z + side * 1.12],
        [x + side, z + side * 1.12]
      );

      b.use(SHADE);
      e.face(
        [
          [0.3, 21.75, 0.02],
          [1.7, 21.75, 0.02],
          [1, 23.1, 0.02],
        ],
        [0, 0, 1]
      );
      b.use(CREAM);
      e.band(
        [
          [0.14, 21.62],
          [1, 23.18],
          [1.86, 21.62],
        ],
        0.2,
        0.1,
        -0.1
      );
      e.block([0.55, 1.45], [22.28, 22.4], 0.08);
      cross(e, [1, 23.3, 0], 0.62, { arm: 0.2 });
    }

  // A cross at each end of the ridge.
  const ridge = new Elevation(b, [-19.8, 2.02], [15, 3.5]);

  for (const u of [7.15, 32.2]) {
    b.use(PALE);
    ridge.block([u - 0.14, u + 0.14], [23, 23.6], 0.14, -0.14);
    cross(ridge, [u, 23.5, 0], 1.35);
  }

  // The stepped stone at the south-west corner's gable.
  b.use(RENDER);
  b.box([-19.42, 15.2, 6.42], [-18.18, 15.42, 7.42]);
}

/** Two slopes of a gabled roof, its ridge from `from` to `to`. */
function gabled(
  b: ModelBuilder,
  [x0, z0]: Place,
  [x1, z1]: Place,
  half: number,
  [eaves, ridge]: Span
) {
  const length = Math.hypot(x1 - x0, z1 - z0);
  const [dx, dz] = [(x1 - x0) / length, (z1 - z0) / length];

  for (const side of [-1, 1]) {
    const [ox, oz] = [-dz * half * side, dx * half * side];

    const slope: Vec[] = [
      [x0, ridge, z0],
      [x1, ridge, z1],
      [x1 + ox, eaves, z1 + oz],
      [x0 + ox, eaves, z0 + oz],
    ];

    b.use(ROOF);
    b.slab(slope, [0, 0.12, 0]);
    b.use(TIMBER);
    b.quad([x0, ridge + 9, z0], ...lowered(slope));
  }

  // Its barge boards.
  for (const [x, z, way] of [
    [x0, z0, -1],
    [x1, z1, 1],
  ]) {
    b.use(CREAM);

    for (const side of [-1, 1]) {
      const [ox, oz] = [-dz * half * side, dx * half * side];
      const [fx, fz] = [dx * way * 0.04, dz * way * 0.04];

      b.slab(
        [
          [x, ridge + 0.02, z],
          [x + ox, eaves + 0.02, z + oz],
          [x + ox, eaves - 0.2, z + oz],
          [x, ridge - 0.2, z],
        ],
        [fx, 0, fz]
      );
    }
  }
}

const lowered = (slope: Vec[]): [Vec, Vec, Vec, Vec] => {
  const [p, q, r, s] = slope.map(([x, y, z]): Vec => [x, y - 0.02, z]);

  return [p, q, r, s];
};

/** The porch on the west end, and the ramp up to it. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const floor = 0.42;
  const [wall, out] = [-19.55, -22.45];
  const [z0, z1] = [0, 4.75];
  const middle = (wall + out) / 2;

  gabled(b, [middle, z0 - 0.25], [middle, z1 + 0.25], 1.75, [3.55, 4.75]);
  gabled(b, [out - 0.35, 2.37], [wall, 2.37], 2.6, [3.55, 4.75]);

  // Pairs of square posts at its corners.
  b.use(CREAM);

  for (const [x, z] of [
    [out + 0.1, z0 + 0.12],
    [out + 0.1, z1 - 0.12],
    [wall - 0.35, z0 + 0.12],
    [wall - 0.35, z1 - 0.12],
  ])
    for (const off of [0, 0.34]) {
      const inward = z < 2 ? off : -off;

      b.box([x - 0.1, -1, z + inward - 0.1], [x + 0.1, 3.62, z + inward + 0.1]);
    }

  // Its floor, and the wall round it.
  b.use(PALE);
  b.box([out, -1, z0], [wall + 0.1, floor, z1]);
  b.use(WHITE);
  b.box([out - 0.12, -1, z0], [out + 0.02, floor + 0.95, z1]);

  // The timber doors, under a flat arch.
  const e = new Elevation(b, [-19.52, 0.95], [-19.69, 3.95]);
  const doors: Opening = { u: [0.45, 2.55], y: [floor, 3.05], rise: 0.4 };

  e.glaze(glass, doors, { v: 0.08, across: 2, rise: 1.75, lit: 1 });
  b.use(RENDER);
  e.skin(doors.u, doors.y, 0.1, [doors], 0.08);
  b.use(TIMBER);
  e.surround(doors, 0.1, 0.13);
  e.block([1.42, 1.58], [floor, 3.05], 0.14);
  e.block([0.45, 2.55], [2.15, 2.27], 0.14);
  b.use(PALE);
  e.surround({ u: [0.35, 2.65], y: [floor, 3.17], rise: 0.44 }, 0.18, 0.09);
  b.use(0x808080, 0xc0c0c0);
  b.box([middle - 0.12, 3.42, 2.2], [middle + 0.12, 3.5, 2.5]);

  // The ramp, between solid white walls with a rail on each.
  const low = -11.4;
  const rise = (z: number) => -0.62 + ((z - low) / (z0 - low)) * (floor + 0.62);

  for (const [near, far, tone, up] of [
    [-22.3, -20.15, PALE, 0],
    [-22.55, -22.3, WHITE, 0.62],
    [-20.15, -19.98, WHITE, 0.42],
  ]) {
    b.use(tone);
    b.loft(
      [low, z0].map((z): Vec[] => [
        [near, -1.4, z],
        [far, -1.4, z],
        [far, rise(z) + up, z],
        [near, rise(z) + up, z],
      ])
    );
  }

  b.use(STEEL);

  for (const [x, up] of [
    [-22.42, 0.62],
    [-20.06, 0.42],
  ]) {
    b.cylinder([x, rise(low) + 0.98, low], [x, rise(z0) + 0.98, z0], 0.025);

    for (let i = 0; i <= 3; i++) {
      const z = low + 0.1 + ((z0 - low - 0.2) * i) / 3;
      b.box(
        [x - 0.02, rise(z) + up, z - 0.02],
        [x + 0.02, rise(z) + 0.98, z + 0.02]
      );
    }
  }
}

function create() {
  const b = new ModelBuilder();
  b.sides = 6;
  const glass = new PaneBuilder();

  nave(b, glass);
  apse(b, glass);
  northChapel(b);
  southTransept(b);
  northBlock(b, glass);
  roof(b);
  porch(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const erskineChapel: Civic = {
  id: "erskineChapel",
  name: "Erskine College Sacred Heart Chapel",
  osm: 670185293,
  site: [1748753.9, 5422685.9, 35.6],
  create,
};

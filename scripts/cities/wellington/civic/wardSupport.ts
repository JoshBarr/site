import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Span } from "./elevation";
import {
  bands,
  CONCRETE,
  courses,
  EDGE,
  feet,
  gallery,
  glazed,
  joints,
  LIP,
  mansard,
  mass,
  PANEL,
  pipe,
  plane,
  RAIL,
  round,
  STOREY,
  WEATHERED,
} from "./hospitalTowers";
import { bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Ward Support Block, between the clinical services and the medical school:
// blank panels on two sides, concrete galleries on the others, and a dark metal
// roof with the plant in the middle of it. A closed bridge on a steel truss runs
// from its east side over the gully to the bank.
//
// The plan, the roofs and the heights are the council's 2022 block. The
// galleries, the windows, the panels and their stains are measured off the
// council's own aerial photos (2022) and a photo of its north-east corner on
// Wikimedia Commons (2023), and the roofs' greys are off the aerial photo of
// 2025.
//
// Guessed: how deep the galleries are, the foot of the south side, which the
// medical school hides, the truss's exact lines.

/** `u` is along the building towards the north, `v` across it to the east. */
const ax = axes(15);

const FOOT = -2;
const CLADDING = 0x4e4e4e;
const MANSARD = 0x4a4a4a;
const CAPPING = 0x868686;
const STAINED = 0x505050;
const MEMBRANE = 0x4c4c4c;
const PALE = 0x949494;
const STEEL = 0xb4b4b4;

/** Where the cladding starts, over the panels. */
const SKIRT = 39;

/** The feet of the galleries' white edges. */
const FLOORS = feet(38.05, 9);

/** The side to the old hospital: galleries that turn round a part of it. */
function northGalleries(b: ModelBuilder, glass: PaneBuilder) {
  const head = 42.5;
  const deep = 1.5;

  for (const { out, from, to, along, columns } of [
    { out: 10.2, from: 15.6, to: 0.6, along: 0, columns: [5.8, 11.2] },
    { out: 13.4, from: 0.6, to: -6.5, along: deep, columns: [2.6] },
  ]) {
    const wall = ax.side(b, [out, from], [out, to]);
    const { length } = wall;

    gallery(wall, glass, {
      along: [along, length],
      levels: FLOORS,
      deep,
      columns,
      wide: 1.7,
      column: PANEL,
      jamb: PALE,
      infill: 0x7c7c7c,
      posts: 1.9,
      head,
    });

    // The ground floor, set back under them.
    b.use(PANEL);
    patch(wall, [along, length], [FOOT, FLOORS[8]], -deep);
    glazed(
      wall,
      glass,
      { u: [along + 0.6, length - 0.6], y: [5.4, 7.2] },
      -1.42
    );
    b.use(CONCRETE);

    for (const u of columns)
      wall.block(
        [u - 0.85, u + 0.85],
        [FOOT, FLOORS[8]],
        -0.4,
        -deep,
        "upright"
      );

    b.use(MANSARD);
    ax.deck(b, [out - deep, out + 0.1], [to, from], head, false);
  }

  // Where they turn, there are only blank panels behind them.
  const step = ax.side(b, [10.2, 0.6], [13.4, 0.6]);
  gallery(step, glass, {
    along: [0, step.length - deep],
    levels: FLOORS,
    deep,
    columns: [],
    under: 0x7a7a7a,
    blank: true,
    head,
  });
  const inner = ax.side(b, [8.7, -0.9], [11.9, -0.9]);
  b.use(0x7a7a7a);
  patch(inner, [0, inner.length], [FOOT, head], 0);

  // The square between the two runs, behind the step.
  const behind = ax.side(b, [10.2, 0.6], [10.2, 0.6 - deep]);
  patch(behind, [0, deep], [FOOT, head], -deep);

  const corner = ax.side(b, [13.4, 0.6], [13.4, 0.6 - deep]);

  for (const foot of FLOORS) {
    b.use(EDGE);
    bar(corner, [0, deep], [foot, foot + LIP], 0, -deep);
    bar(behind, [0, deep], [foot, foot + LIP], 0, -deep);
    patch(step, [step.length - deep, step.length], [foot, foot + LIP], 0);
    b.use(RAIL);
    bar(corner, [0, deep], [foot + LIP + 0.72, foot + LIP + 0.94], -0.06, -0.2);
    bar(
      step,
      [0, step.length],
      [foot + LIP + 0.72, foot + LIP + 0.94],
      -0.06,
      -0.2
    );
    b.use(0x7c7c7c);
    patch(corner, [0, deep], [foot + LIP, foot + LIP + 0.72], -0.17);
    patch(step, [0, step.length], [foot + LIP, foot + LIP + 0.72], -0.17);
  }

  // The roof slopes back from over the top gallery.
  const [low, high] = [head, 45.5];
  b.use(MANSARD);
  plane(b, ax, [
    [10.3, 0.7, low],
    [10.3, 16.8, low],
    [8.4, 16.8, high],
    [8.4, -1.2, high],
  ]);
  plane(b, ax, [
    [13.5, 0.7, low],
    [10.3, 0.7, low],
    [8.4, -1.2, high],
    [11.7, -1.2, high],
  ]);
  plane(b, ax, [
    [13.5, 0.7, low],
    [13.5, -7.5, low],
    [11.7, -7.5, high],
    [11.7, -1.2, high],
  ]);
  b.use(CAPPING);
  ax.deck(b, [8, 8.4], [-1.2, 16.8], high + 0.02);
  ax.deck(b, [8.4, 11.7], [-1.6, -1.2], high + 0.02);
  ax.deck(b, [11.3, 11.7], [-7.5, -1.2], high + 0.02);
  b.use(MANSARD);
  round(
    b,
    ax,
    [
      [11.3, -7.4],
      [11.3, -1.6],
      [8, -1.6],
      [8, 16.8],
    ],
    [44.5, high]
  );

  // Its west end: panels, with cladding over them.
  const west = ax.side(b, [12, -7.4], [3.1, -7.4]);
  b.use(CONCRETE);
  patch(west, [0, west.length], [FOOT, SKIRT], 0);
  joints(west, [0, west.length], [FOOT, SKIRT], 1.8);
  courses(west, [0, west.length], FLOORS);
  b.use(CLADDING);
  west.face(
    [
      [0, SKIRT, 0.04],
      [west.length, SKIRT, 0.04],
      [west.length, 44.6, 0.04],
      [0.3, 44.6, 0.04],
      [0, 45.5, 0.04],
    ],
    [0, 0, 1]
  );
  const lip = ax.side(b, [13.4, -6.5], [11.9, -6.5]);
  b.use(CONCRETE);
  patch(lip, [0, 1.5], [FOOT, head], 0);
  bands(lip, [0, 1.5], FLOORS, 0.03);
}

/** The rest of the north side: bands of windows under dark cladding. */
function northWindows(b: ModelBuilder, glass: PaneBuilder) {
  const wall = ax.side(b, [3.1, -7.4], [3.1, -31.9]);
  const { length } = wall;

  b.use(PALE);
  patch(wall, [0, length], [FOOT, SKIRT], 0);
  b.use(CLADDING);
  patch(wall, [0, 10.8], [SKIRT, 44.6], 0.05);
  patch(wall, [10.8, length], [SKIRT, 48.4], 0.05);
  joints(wall, [0, 10.8], [SKIRT, 44.6], 1.35, 0x444444, 0.08);
  joints(wall, [10.8, length], [SKIRT, 48.4], 1.35, 0x444444, 0.08);
  glazed(wall, glass, { u: [1.6, 8.6], y: [39.3, 40.9] }, 0.14, 7);

  for (let k = 0; k < 8; k++) {
    const top = 37.5 - k * STOREY;

    b.use(WEATHERED);
    bar(wall, [0, length], [top - 3.85, top - 1.55], 0.18);

    for (const u of [
      [1.2, 5.4],
      [6.6, 10.6],
      [12.5, 16.8],
      [18.7, 23],
    ] as const)
      glazed(wall, glass, { u, y: [top - 1.55, top] }, 0.08, 3);
  }
}

/** The two sides that are nearly all blank panels. */
function blankSides(b: ModelBuilder, glass: PaneBuilder) {
  const west = ax.side(b, [3.1, -31.9], [-21.9, -31.9]);
  b.use(CONCRETE);
  patch(west, [0, west.length], [FOOT, SKIRT], 0);
  joints(west, [0, west.length], [FOOT, SKIRT], 1.8);
  courses(west, [0, west.length], FLOORS);
  b.use(CLADDING);
  west.face(
    [
      [0, SKIRT, 0.04],
      [west.length, SKIRT, 0.04],
      [west.length, 42, 0.04],
      [22.9, 48.8, 0.04],
      [0, 48.4, 0.04],
    ],
    [0, 0, 1]
  );

  // Panels here and there have been cleaned, or have weathered less.
  for (const [i, k, hex] of [
    [2, 1, 0x929292],
    [6, 1, 0x929292],
    [1, 3, 0x7e7e7e],
    [4, 3, 0x929292],
    [9, 2, 0x7c7c7c],
    [3, 5, 0x929292],
    [7, 6, 0x7e7e7e],
    [11, 4, 0x7e7e7e],
  ]) {
    b.use(hex);
    patch(
      west,
      [i * 1.786 + 0.04, (i + 1) * 1.786 - 0.04],
      [FLOORS[k + 1] + 0.05, FLOORS[k] - 0.05],
      0.015
    );
  }

  const east = ax.side(b, [-22.2, 22.7], [3.4, 22.7]);
  const { length } = east;
  b.use(CONCRETE);
  east.face(
    [
      [0, FOOT, 0],
      [length, FOOT, 0],
      [length, 44.6, 0],
      [6.9, 44.6, 0],
      [6.9, 48.1, 0],
      [2.6, 48.1, 0],
      [0, 42.8, 0],
    ],
    [0, 0, 1]
  );
  courses(east, [0, length], FLOORS);
  joints(east, [0, length], [FOOT, 42.8], 6.4);

  // It's darker towards the foot, and lit through only three small windows.
  b.use(PANEL);
  patch(east, [0, length], [FOOT, FLOORS[5]], 0.012);

  for (const u of [
    [2.8, 3.9],
    [7.4, 8.5],
  ] as const)
    glazed(east, glass, { u, y: [16.7, 18.6] }, 0.08, 1);

  glazed(east, glass, { u: [8.4, 10], y: [20.3, 22.5] }, 0.08, 1);

  // Round the corner the panels are stained brown.
  const north = ax.side(b, [3.4, 22.7], [3.4, 16.8]);
  const face = ax.side(b, [3.4, 16.8], [9.6, 16.8]);
  b.use(STAINED);
  patch(north, [0, north.length], [FOOT, 44.7], 0);
  face.face(
    [
      [0, FOOT, 0],
      [6.2, FOOT, 0],
      [6.2, 43, 0],
      [5, 45.4, 0],
      [0, 44.7, 0],
    ],
    [0, 0, 1]
  );

  for (const wall of [north, face]) {
    joints(wall, [0, wall.length], [FOOT, 42.8], 0.42, 0x585858);
    courses(wall, [0, wall.length], FLOORS, 0x6a6a6a, 0.04);
  }

  for (const [low, high] of [
    [24.4, 26.4],
    [17.1, 18.8],
    [9.3, 11.1],
  ]) {
    b.use(PALE);
    patch(north, [1.75, 5.05], [low - 0.2, high + 0.2], 0.03);
    glazed(north, glass, { u: [1.95, 4.85], y: [low, high] }, 0.1, 2);
  }

  // The pale pier between them and the galleries.
  b.use(PALE);
  round(
    b,
    ax,
    [
      [9.6, 16.8],
      [10.2, 16.8],
      [10.2, 15.6],
    ],
    [FOOT, 42.5]
  );

  // A fat white duct, out of the wall and down to the ground.
  b.use(0xbebebe);
  pipe(b, ax, [4.4, 17.9, FOOT], [4.4, 17.9, 11.6], 0.55, 8);
  pipe(b, ax, [4.4, 17.9, 11.6], [3.3, 17.9, 12.6], 0.55, 8);
}

/** The south side: galleries again, where the medical school leaves room. */
function southSide(b: ModelBuilder, glass: PaneBuilder) {
  const [out, head] = [-23.2, 42];
  const wall = ax.side(b, [out, -22.4], [out, 6.6]);

  gallery(wall, glass, {
    along: [0, wall.length],
    levels: FLOORS,
    deep: 1.6,
    columns: [6, 14.5, 23],
    wide: 1.7,
    column: PALE,
    posts: 1.9,
    head,
  });
  b.use(PANEL);
  patch(wall, [0, wall.length], [FOOT, FLOORS[8]], -1.6);
  b.use(CONCRETE);
  patch(wall, [-0.3, 0], [FOOT, head], 0);
  round(
    b,
    ax,
    [
      [-21.6, -22.7],
      [out, -22.7],
    ],
    [FOOT, head]
  );

  // Over the medical school's wing there are only the top two.
  const over = ax.side(b, [out, 6.6], [out, 19.7]);
  gallery(over, glass, {
    along: [0, over.length],
    levels: FLOORS.slice(0, 2),
    deep: 1.6,
    columns: [0.9, 9],
    wide: 1.7,
    column: PALE,
    posts: 1.9,
    head,
  });
  b.use(PANEL);
  patch(over, [0, over.length], [FOOT, FLOORS[1]], 0);

  const west = ax.side(b, [-21.9, -31.9], [-21.9, -22.7]);
  b.use(CONCRETE);
  patch(west, [0, west.length], [FOOT, head], 0);
  joints(west, [0, west.length], [FOOT, head], 1.8);
  courses(west, [0, west.length], FLOORS);

  const pier = ax.side(b, [out, 19.7], [out, 22.7]);
  b.use(PALE);
  patch(pier, [0, pier.length], [FOOT, head + 0.8], 0);
  round(
    b,
    ax,
    [
      [out, 22.7],
      [-22.2, 22.7],
    ],
    [FOOT, head + 0.8]
  );

  // The slope over them, with a square bite out of it.
  b.use(MANSARD);
  ax.deck(b, [out - 0.1, -21.6], [-22.7, 22.7], head, false);

  for (const [from, to, low] of [
    [-31.9, -0.4, head],
    [8.2, 22.7, head],
  ])
    plane(b, ax, [
      [low === head && from < -30 ? out + 0.6 : out - 0.1, from, low],
      [out - 0.1, to, low],
      [-19.8, to, 48.8],
      [-19.8, from, 48.8],
    ]);

  const floor = 43.7;
  plane(b, ax, [
    [out - 0.1, -0.4, head],
    [out - 0.1, 8.2, head],
    [-22.2, 8.2, floor],
    [-22.2, -0.4, floor],
  ]);
  b.use(STAINED);
  ax.deck(b, [-22.2, -15.4], [-0.4, 8.2], floor);
  b.use(CLADDING);
  round(
    b,
    ax,
    [
      [-22.2, -0.4],
      [-15.4, -0.4],
    ],
    [floor, 48.8]
  );
  round(
    b,
    ax,
    [
      [-15.4, -0.4],
      [-15.4, 8.2],
      [-22.2, 8.2],
    ],
    [floor, 48.8]
  );
  b.use(CAPPING);
  ax.deck(b, [-19.8, -19.3], [-31.9, -0.4], 48.82);
  ax.deck(b, [-19.8, -19.3], [8.2, 22.7], 48.82);
  ax.deck(b, [-19.3, -15.4], [-0.9, -0.4], 48.82);
  ax.deck(b, [-19.3, -15.4], [8.2, 8.7], 48.82);
  ax.deck(b, [-15.4, -14.9], [-0.9, 8.7], 48.82);
}

/** The roofs, and what stands on them. */
function roofs(b: ModelBuilder) {
  const main = 48.2;
  b.use(MEMBRANE);
  ax.deck(b, [-19.3, 3.1], [-31.9, -17], main);
  ax.deck(b, [-19.3, -0.2], [-17, -0.4], main);
  ax.deck(b, [-15.4, -0.2], [-0.4, 8.5], main);
  ax.deck(b, [-19.3, -15.4], [8.2, 22.7], 47.95);
  mass(b, ax, [-19.3, -15.4], [8.2, 22.7], [44.5, 47.95], CLADDING, {
    sides: "n",
  });

  b.use(0x525252);
  ax.deck(b, [-0.2, 8], [-7.4, 16.8], 44.5);
  ax.deck(b, [8, 11.3], [-7.4, -1.6], 44.5);
  ax.deck(b, [-0.2, 3.1], [-17, -7.4], 44.5);
  ax.deck(b, [-15.4, 3.4], [8.5, 22.7], 44.52);

  // The step between the two, with a bay in it.
  const [low, high] = [44.5, 49.3];

  const foot = [
    [3.1, -17],
    [0.4, -17],
    [0.4, -12.8],
    [2.3, -11.8],
    [2.3, -6.6],
    [0.4, -5.6],
    [0.4, 10],
    [-2.6, 10],
  ] as const;

  const top = [
    [3.1, -18.2],
    [-0.8, -18.2],
    [-0.8, -12.1],
    [1.2, -11],
    [1.2, -7.4],
    [-0.8, -6.3],
    [-0.8, 8.6],
    [-2.6, 8.6],
  ] as const;

  for (let i = 1; i < foot.length; i++) {
    b.use(MANSARD);
    plane(b, ax, [
      [...foot[i - 1], low],
      [...foot[i], low],
      [...top[i], high],
      [...top[i - 1], high],
    ]);
    b.use(CAPPING);
    const [p, q] = [top[i - 1], top[i]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    const [du, dv] = [
      ((q[1] - p[1]) / length) * 0.45,
      ((q[0] - p[0]) / length) * 0.45,
    ];

    plane(b, ax, [
      [p[0], p[1], high],
      [q[0], q[1], high],
      [q[0] - du, q[1] + dv, high],
      [p[0] - du, p[1] + dv, high],
    ]);
    b.use(CLADDING);
    round(b, ax, [p, q], [main - 0.2, high]);
  }

  b.use(MEMBRANE);
  ax.deck(b, [-0.8, 1.2], [-11, -7.4], main);

  // Sloping screens round the plant.
  const [along, across]: [Span, Span] = [
    [-15.4, -2.6],
    [8.3, 20.2],
  ];

  mansard(b, ax, along, across, [44.5, 50.7], 1.15, MANSARD, {
    floor: 49.4,
    roof: 0x7c7c7c,
  });
  b.use(CAPPING);

  for (const [u, v] of [
    [
      [-14.25, -13.95],
      [9.45, 19.05],
    ],
    [
      [-4.05, -3.75],
      [9.45, 19.05],
    ],
    [
      [-13.95, -4.05],
      [9.45, 9.75],
    ],
    [
      [-13.95, -4.05],
      [18.75, 19.05],
    ],
  ] as const)
    ax.deck(b, u, v, 50.73);

  for (const [u, v, tall, hex] of [
    [[-12.6, -9], [11, 14.4], 1.5, 0xa2a2a2],
    [[-8, -5.2], [10.8, 13], 1.1, 0x8e8e8e],
    [[-12.4, -6], [15.4, 17.6], 1.3, 0xb0b0b0],
  ] as const)
    mass(b, ax, u, v, [49.4, 49.4 + tall], hex, { roof: hex });

  // Two flues, the vent with its sloping top, and the windsock.
  b.use(0x7c7c7c);
  pipe(b, ax, [4.6, 14.2, 44.5], [4.6, 14.2, 51.7], 0.5, 10);
  pipe(b, ax, [1.6, 14.2, 44.5], [1.6, 14.2, 51.7], 0.5, 10);
  b.use(0x3a3a3a);
  ax.deck(b, [4.25, 4.95], [13.85, 14.55], 51.73);
  ax.deck(b, [1.25, 1.95], [13.85, 14.55], 51.73);

  const vent = ax.side(b, [-11, 2.7], [-11, 6.2]);

  for (const [out, side] of [
    [0, 1],
    [-3, -1],
  ]) {
    b.use(PANEL);
    vent.face(
      [
        [0, main, out],
        [3.5, main, out],
        [3.5, 52, out],
        [0, main + 1.2, out],
      ],
      [0, 0, side]
    );
  }

  b.use(PANEL);
  mass(b, ax, [-11, -8], [2.7, 6.2], [main, 52], PANEL, { sides: "e" });
  mass(b, ax, [-11, -8], [2.7, 6.2], [main, main + 1.2], PANEL, {
    sides: "w",
  });
  b.use(0x6a6a6a);
  plane(b, ax, [
    [-11, 2.7, main + 1.2],
    [-8, 2.7, main + 1.2],
    [-8, 6.2, 52],
    [-11, 6.2, 52],
  ]);

  b.use(RAIL);
  pipe(b, ax, [-8, -12.6, main], [-8, -12.6, 53.4], 0.06, 5);

  for (let i = 0; i < 4; i++) {
    b.use(i % 2 ? 0xc4c4c4 : 0x767676);
    b.sides = 6;
    b.cylinder(
      ax.at(-8.05 - i * 0.6, -12.5 + i * 0.12, 53.2 - i * 0.1),
      ax.at(-8.65 - i * 0.6, -12.38 + i * 0.12, 53.1 - i * 0.1),
      0.36 - i * 0.05
    );
  }
}

/** The bridge to the bank: a ribbed box on a white truss, open underneath. */
function bridge(b: ModelBuilder) {
  const [along, across]: [Span, Span] = [
    [-6.4, 0.5],
    [22.7, 58.3],
  ];

  const [floor, eave, crown] = [11.9, 15.3, 15.6];
  const middle = (along[0] + along[1]) / 2;

  // The ribbed roof, a little higher along the middle.
  b.use(0x6c6c6c);

  for (const u of along)
    plane(b, ax, [
      [u, across[0], eave],
      [u, across[1], eave],
      [middle, across[1], crown],
      [middle, across[0], crown],
    ]);

  b.use(0x3e3e3e);
  ax.deck(b, along, across, floor, false);
  mass(b, ax, along, across, [floor - 0.5, eave], CLADDING);

  const ends: [Span, number][] = [
    [[across[0], across[0] + 21.5], 1],
    [[across[0] + 21.5, across[1]], 0],
  ];

  for (const north of [true, false]) {
    const u = north ? along[1] : along[0];

    for (const [[from, to], dark] of ends) {
      const wall = north
        ? ax.side(b, [u, to], [u, from])
        : ax.side(b, [u, from], [u, to]);

      const { length } = wall;

      if (dark) {
        // Pale strips between the ribbed sheets.
        b.use(PALE);
        const n = Math.round(length / 1.85);

        for (let i = 0; i < n; i++) {
          const l = 0.6 + (i * length) / n;
          patch(wall, [l, l + 0.6], [floor + 0.7, eave - 0.5], 0.04);
        }
      } else {
        b.use(0xaaaaaa);
        patch(wall, [0, length], [floor, eave - 0.2], 0.04);
      }

      b.use(EDGE);
      bar(wall, [0, length], [eave - 0.12, eave + 0.05], 0.12);
      bar(wall, [0, length], [floor - 0.5, floor], 0.06);
    }

    // The truss, in leaning pairs, as far as the bank.
    const v = (k: number) => across[0] + 0.6 + k * 2.6;
    const inner = u + (north ? -0.4 : 0.4);
    const foot = 9.7;
    b.use(STEEL);
    pipe(b, ax, [inner, v(0), foot], [inner, v(7), foot], 0.13);

    for (let k = 0; k < 7; k++) {
      const [p, q] = k % 2 ? [foot, floor - 0.4] : [floor - 0.4, foot];
      pipe(b, ax, [inner, v(k), p], [inner, v(k + 1), q], 0.1, 5);
      pipe(b, ax, [inner, v(k), foot], [inner, v(k), floor - 0.4], 0.08, 5);
    }

    pipe(b, ax, [inner, v(7), foot], [inner, v(7), floor - 0.4], 0.1, 5);

    // The steel tower that carries it, beside the building.
    for (const post of [23.3, 27.2])
      pipe(b, ax, [inner, post, -3.2], [inner, post, foot], 0.16);

    pipe(b, ax, [inner, 23.3, -1], [inner, 27.2, 4], 0.08, 4);
    pipe(b, ax, [inner, 27.2, 4], [inner, 23.3, foot], 0.08, 4);
    pipe(b, ax, [inner, 23.3, 4], [inner, 27.2, 4], 0.08, 4);

    for (const post of [36.5, 42])
      pipe(b, ax, [inner, post, 4], [inner, post, foot + 0.1], 0.14);
  }

  b.use(STEEL);

  for (let k = 0; k < 8; k += 1)
    pipe(
      b,
      ax,
      [along[0] + 0.4, across[0] + 0.6 + k * 2.6, 9.7],
      [along[1] - 0.4, across[0] + 0.6 + k * 2.6, 9.7],
      0.07,
      4
    );

  for (const y of [4, 9.4])
    pipe(b, ax, [along[0] + 0.4, 27.2, y], [along[1] - 0.4, 27.2, y], 0.08, 4);
}

export const wardSupport: Civic = {
  id: "ward-support",
  name: "Ward Support Block, Wellington Regional Hospital",
  osm: 956058589,
  site: [1749086, 5425382.7, 19.1],
  instead: "building",
  joined: true,
  gone: [
    // All of it: the council has it in one block with the medical school's wing.
    {
      outline: ax.outline([
        [3.6, -32.6],
        [3.6, -8],
        [14, -8],
        [14, 1],
        [11, 1],
        [11, 17.2],
        [3.9, 17.2],
        [3.9, 23.2],
        [-24.6, 23.2],
        [-25.8, 5.6],
        [-25.8, -27],
        [-22.6, -27],
        [-22.6, -32.6],
      ]),
      high: 54,
    },
    // The council has the bridge solid down to the gully.
    {
      outline: ax.outline([
        [2.4, 22.6],
        [2.4, 25.4],
        [1.4, 59],
        [-7, 59],
        [-7.4, 22.6],
      ]),
      high: 16.6,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    northGalleries(b, glass);
    northWindows(b, glass);
    blankSides(b, glass);
    southSide(b, glass);
    roofs(b);
    bridge(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

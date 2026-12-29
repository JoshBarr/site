import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import {
  around,
  front,
  glaze,
  grid,
  outside,
  Panes,
  sweep,
  wallsOf,
} from "./quayParts";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// The Government Life Insurance Building, on Customhouse Quay by Post Office
// Square: warm sandstone over grey stone, its windows in tall strips with
// patterned bronze between the floors, fluted piers, a front door in polished
// black granite, and at each corner a copper bay let into a notch.
//
// The council's 2022 model has the walls, the notches, the verandahs and the
// roofs. Where the windows go was measured off its aerial photos (2022). What
// they look like is from Alex Efimoff's photos on Heritage New Zealand's
// list, others on Wikimedia Commons, and street photos by elphix (Mapillary,
// March 2021). The carving's simplified: diamonds for the bronze and for the
// frieze, and a plain group for the carved arms over the door. The big name
// on the roof belonged to a tenant, so it isn't there. The south-west side is
// down a narrow street and only its photos from the air were seen.

const STONE = 0x828282;
const BASE = 0x7a7a7a;
const TRIM = 0x8c8c8c;
const FLUTE = 0x6e6e6e;
const BRONZE = 0x464646;
const RELIEF = 0x626262;
const COPPER = 0x868686;
const VERDIGRIS = 0x909090;
const GRANITE = 0x3c3c3c;
const FRAME = 0x707070;
const IRON = 0x505050;
const ATTIC = 0x9c9c9c;

const DOWN = -1.4;
const FOOT = 11.1;
const TOP = 30.9;

const FLOORS: Span[] = [
  [12.15, 14.15],
  [15.75, 17.65],
  [19.55, 21.45],
  [23.25, 25.1],
];

const LAST: Span = [26.85, 28.5];
const UPPER: Span = [8.3, 10.05];
const LOWER: Span = [4.95, 6.6];
const SHOP: Span = [0.75, 2.65];

/** The walls, round from the south-west, with a notch at each corner. */
const WALLS: Place[] = [
  [-17.4, 18.1],
  [-18.39, 20.47],
  [12.25, 34.8],
  [13.1, 32.75],
  [15.18, 33.7],
  [34.81, -9.63],
  [32.98, -10.36],
  [33.7, -12.2],
  [2.38, -26.53],
];

/** The stone base's, which goes straight across the corners. */
const FEET: Place[] = WALLS.filter((_, i) => i !== 3 && i !== 6);

/** The windows of a side: some on their own, some in tall strips. */
interface Side {
  alone: readonly Span[];
  strips: readonly (readonly Span[])[];
}

const SOUTH: Side = {
  alone: [
    [1.4, 2.7],
    [17.5, 18.9],
    [30.9, 32.2],
  ],
  strips: [
    [
      [4.4, 5.8],
      [6.6, 8],
      [8.8, 10.1],
      [10.9, 12.2],
      [13, 14.4],
    ],
    [
      [21, 22.4],
      [23.1, 24.5],
      [25.3, 26.6],
      [27.4, 28.8],
    ],
  ],
};

const NORTH: Side = {
  alone: [
    [1.9, 3.3],
    [15.5, 16.9],
    [31.2, 32.6],
  ],
  strips: [
    [
      [5.3, 6.8],
      [7.4, 8.9],
      [9.6, 11.1],
      [11.7, 13.2],
    ],
    [
      [19.6, 21.1],
      [21.7, 23.2],
      [24, 25.5],
      [26.2, 27.7],
      [28.3, 29.8],
    ],
  ],
};

const QUAY: Side = {
  alone: [],
  strips: [
    [
      [1.95, 3.35],
      [4.25, 5.65],
      [6.45, 7.85],
      [8.65, 10.05],
    ],
    [
      [13, 14.45],
      [15.2, 16.65],
      [17.4, 18.85],
    ],
    [
      [20.55, 22],
      [22.75, 24.2],
      [24.95, 26.4],
    ],
    [
      [27.7, 29.15],
      [29.95, 31.4],
      [32.15, 33.6],
    ],
    [
      [37, 38.4],
      [39.25, 40.65],
      [41.4, 42.8],
      [43.55, 44.95],
    ],
  ],
};

/** The middle of the quay's front, and the black granite round its door. */
const MIDDLE: Span = [11.6, 35.4];
const BLACK: Span = [11.95, 35.05];

// ---- The stone front

/** The outline of a diamond. */
function diamond(
  e: Elevation,
  [u, y]: Span,
  [half, tall]: Span,
  line: number,
  v: number
) {
  const ring = (k: number) =>
    [
      [u - half * k, y, v],
      [u, y - tall * k, v],
      [u + half * k, y, v],
      [u, y + tall * k, v],
    ] as const;

  const [outer, inner] = [ring(1), ring(1 - line / half)];

  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    e.face([outer[i], outer[j], inner[j], inner[i]], [0, 0, 1]);
  }
}

/** A patterned panel between two floors' windows. */
function panel(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = e;
  const [u, y] = [(l + r) / 2, (low + high) / 2];
  const [half, tall] = [(r - l) / 2, (high - low) / 2];
  b.use(BRONZE);
  strip(e, [l, r], [low, high], v);
  b.use(RELIEF);
  diamond(e, [u, y], [half * 0.92, tall * 0.92], 0.07, v + 0.015);
  diamond(e, [u, y], [half * 0.45, tall * 0.5], 0.07, v + 0.015);
}

/** A strip of windows four floors high, sunk in the stone. */
function tall(e: Elevation, panes: Panes, u: Span, seed: number) {
  glaze(
    e,
    panes,
    FLOORS.map((y) => ({ u, y })),
    { deep: 0.27, across: 2, up: 2, blinds: 0.55, lit: 0.4, glow: 0x78, seed }
  );

  for (let i = 1; i < FLOORS.length; i++)
    panel(e, u, [FLOORS[i - 1][1], FLOORS[i][0]], -0.19);

  strip(e, u, [FLOORS[0][0] - 0.3, FLOORS[0][0]], -0.19);
  strip(e, u, [FLOORS[3][1], 25.45], -0.19);
}

/** One side above its stone base. */
function side(
  e: Elevation,
  panes: Panes,
  { alone, strips }: Side,
  seed: number
) {
  const { b, length } = e;

  const groups = strips.map((group): Opening => ({
    u: [group[0][0] - 0.2, group[group.length - 1][1] + 0.2],
    y: [11.85, 25.5],
  }));

  const high: Opening = { u: [0, 0], y: LAST };
  const singles = grid(alone, [...FLOORS, LAST]);
  const top = strips.flat().map((u): Opening => ({ ...high, u }));

  b.use(STONE);
  e.skin([0, length], [FOOT, TOP], 0, [...groups, ...singles, ...top], -0.25);
  glaze(e, panes, [...singles, ...top], {
    deep: 0.23,
    across: 2,
    up: 2,
    blinds: 0.5,
    lit: 0.4,
    glow: 0x78,
    seed: seed + 50,
  });

  strips.forEach((group, i) => {
    group.forEach((u, k) => {
      tall(e, panes, u, seed + i * 10 + k);

      const next = group[k + 1];

      if (!next) return;

      // A slim pier between, with a carved cap.
      b.use(STONE);
      e.block([u[1], next[0]], [11.85, 25.5], -0.06, -0.24, "upright");
      b.use(TRIM);
      e.block(
        [u[1] - 0.02, next[0] + 0.02],
        [24.45, 25.35],
        0.03,
        -0.2,
        "hung"
      );
      b.use(FLUTE);
      diamond(e, [(u[1] + next[0]) / 2, 24.9], [0.26, 0.34], 0.1, 0.04);
    });

    b.use(STONE);

    for (const u of [
      [groups[i].u[0], group[0][0]],
      [group[group.length - 1][1], groups[i].u[1]],
    ] as const)
      strip(e, u, [11.85, 25.5], -0.1);
  });
}

/** A round boss with a wing each side, under the parapet. */
function wings(e: Elevation, u: number, y: number) {
  const { b } = e;
  b.use(FLUTE);
  e.disc(u, y, 0.3, 0.07, { sides: 8, back: 0 });

  for (const way of [-1, 1])
    e.face(
      [
        [u + way * 0.28, y - 0.16, 0.04],
        [u + way * 1.05, y + 0.02, 0.04],
        [u + way * 0.28, y + 0.16, 0.04],
      ],
      [0, 0, 1]
    );
}

/** What's only on the quay's front: fluted piers, the frieze and the arms. */
function carving(e: Elevation) {
  const { b } = e;

  for (const [l, r] of [
    [11.75, 12.75],
    [19.05, 20.35],
    [26.6, 27.5],
    [33.8, 35.1],
  ]) {
    const n = 4;
    b.use(FLUTE);
    strip(e, [l, r], [11.6, 25.5], 0.02);
    b.use(TRIM);

    for (let i = 0; i < n; i++)
      e.block(
        around(l + ((r - l) * (i + 0.5)) / n, (r - l) / n / 3.2),
        [11.6, 25.5],
        0.1,
        0.02,
        "upright"
      );
  }

  // Carved blocks between the threes, and a frieze of diamonds over them.
  for (const u of [12.2, 19.7, 27.05, 34.45]) {
    b.use(TRIM);
    e.block(around(u, 0.5), [26.5, 29], 0.1);
    b.use(FLUTE);
    diamond(e, [u, 27.2], [0.36, 0.5], 0.12, 0.11);
    diamond(e, [u, 28.3], [0.36, 0.5], 0.12, 0.11);
  }

  b.use(TRIM);
  e.block(MIDDLE, [29, 29.12], 0.09);
  e.block(MIDDLE, [29.95, 30.1], 0.12);
  b.use(FLUTE);
  const n = 34;
  const step = (MIDDLE[1] - MIDDLE[0]) / n;

  for (let i = 0; i < n; i++)
    diamond(
      e,
      [MIDDLE[0] + step * (i + 0.5), 29.53],
      [step * 0.46, 0.36],
      0.11,
      0.02
    );

  // The parapets of the two ends stand a little higher.
  b.use(STONE);

  for (const u of [
    [0, MIDDLE[0]],
    [MIDDLE[1], e.length],
  ] as const)
    e.block(u, [30.7, 31.3], 0.14, -0.35);

  // The carved group over the front door, as a heap of rounded shapes.
  b.use(TRIM);
  const u = 23.4;
  e.block(around(u, 1.1), [11.45, 11.62], 0.5);

  for (const [at, y, radius, v] of [
    [0, 12.35, 0.36, 0.42],
    [-0.42, 12, 0.34, 0.36],
    [0.42, 12, 0.34, 0.36],
    [-0.8, 11.8, 0.24, 0.3],
    [0.8, 11.8, 0.24, 0.3],
    [0, 11.85, 0.3, 0.48],
  ])
    e.disc(u + at, y, radius, v, { sides: 7, back: 0.05 });
}

// ---- The base

/** The grey stone storeys, with shop windows under the verandah. */
function feet(
  e: Elevation,
  panes: Panes,
  columns: readonly Span[],
  u: Span,
  seed: number
) {
  front(e, panes, u, [DOWN, FOOT], grid(columns, [SHOP, LOWER, UPPER]), BASE, {
    deep: 0.24,
    across: 2,
    up: 2,
    blinds: 0.4,
    lit: 0.5,
    seed,
  });
}

/** The quay's front door, in black granite. */
function door(e: Elevation, panes: Panes) {
  const { b } = e;
  const way: Span = [20.95, 25.85];
  const threes = QUAY.strips.slice(1, 4);
  const windows = [...threes[0], ...threes[2]];

  front(e, panes, BLACK, [8.2, FOOT], grid(threes.flat(), [UPPER]), BASE, {
    deep: 0.24,
    across: 2,
    up: 2,
    blinds: 0.4,
    seed: 70,
  });
  front(
    e,
    panes,
    BLACK,
    [DOWN, 8.2],
    [
      ...grid(windows, [
        [0.95, 4.45],
        [5.05, 6.6],
      ]),
    ],
    GRANITE,
    {
      v: 0.05,
      deep: 0.24,
      across: 2,
      up: 3,
      blinds: 0.3,
      lit: 0.7,
      seed: 80,
    }
  );

  // The way in: a pale frame, fluted columns, and bronze doors with a fan of
  // metalwork over them.
  b.use(FRAME);
  e.surround({ u: way, y: [DOWN, 7.2] }, 0.24, 0.22);
  b.use(BRONZE);
  strip(e, way, [DOWN, 7.2], 0.07);
  b.use(TRIM);

  for (const u of [way[0] + 0.35, way[1] - 0.35])
    for (const k of [-0.2, -0.07, 0.07, 0.2])
      e.block(around(u + k, 0.045), [0.4, 6.7], 0.2, 0.07, "upright");

  for (const u of [way[0] + 0.35, way[1] - 0.35]) {
    e.block(around(u, 0.33), [0, 0.45], 0.26);
    e.block(around(u, 0.33), [6.65, 7], 0.26);
  }

  const u = (way[0] + way[1]) / 2;
  b.use(FRAME);
  e.block(around(u, 1.7), [2.95, 3.3], 0.16);
  b.use(RELIEF);

  for (let i = 0; i < 9; i++) {
    const angle = (Math.PI * (i + 0.5)) / 9;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.min(1.65 / Math.abs(x), 3.3 / y);

    e.face(
      [
        [u + y * 0.05, 3.35 - x * 0.05, 0.085],
        [u + x * reach + y * 0.05, 3.35 + y * reach - x * 0.05, 0.085],
        [u + x * reach - y * 0.05, 3.35 + y * reach + x * 0.05, 0.085],
        [u - y * 0.05, 3.35 + x * 0.05, 0.085],
      ],
      [0, 0, 1]
    );
  }

  for (const k of [-1.2, -0.4, 0.4, 1.2]) {
    b.use(0x565656, 0x141414);
    strip(e, around(u + k, 0.34), [0.1, 2.85], 0.09);
    b.use(RELIEF);
    diamond(e, [u + k, 1.5], [0.28, 0.9], 0.06, 0.1);
  }
}

// ---- The corners

/** A copper bay in a notch, its middle face square to the corner. */
function bay(
  b: ModelBuilder,
  panes: Panes,
  [from, to]: readonly [Place, Place],
  seed: number
) {
  const chord = new Elevation(b, from, to);
  const l = chord.length;

  const plan: Place[] = [
    [0.04, -0.5],
    [0.55, 0.2],
    [l - 0.55, 0.2],
    [l - 0.04, -0.5],
  ].map(([u, v]) => chord.place(u, v));

  const faces = wallsOf(b, plan);

  faces.forEach((e, i) => {
    const u: Span = [0.06, e.length - 0.06];

    b.use(COPPER);
    e.skin(
      [0, e.length],
      [11.75, 26],
      0,
      FLOORS.map((y) => ({ u, y })),
      -0.08
    );
    glaze(
      e,
      panes,
      FLOORS.map((y) => ({ u, y })),
      {
        deep: 0.08,
        across: i === 1 ? 3 : 1,
        up: 2,
        lit: 0.5,
        blinds: 0.4,
        seed: seed + i,
      }
    );

    b.use(VERDIGRIS);

    const panels = FLOORS.slice(1).map(
      ([y], k) => [(y + FLOORS[k][1]) / 2, (y - FLOORS[k][1]) / 2] as const
    );

    for (const [y, half] of panels) {
      strip(e, u, [y - half + 0.08, y + half - 0.08], 0.03);
      b.use(FLUTE);
      diamond(e, [e.length / 2, y], [e.length * 0.34, half * 0.8], 0.07, 0.045);
      b.use(VERDIGRIS);
    }

    // Its crown's a row of points.
    const n = i === 1 ? 5 : 2;

    for (let k = 0; k < n; k++) {
      const w = (u[1] - u[0]) / n;
      const x = u[0] + w * (k + 0.5);
      e.face(
        [
          [x - w * 0.4, 25.85, 0.03],
          [x, 25.4, 0.03],
          [x + w * 0.4, 25.85, 0.03],
        ],
        [0, 0, 1]
      );
    }
  });

  b.use(COPPER);

  const eaves = [
    [-0.2, 11.5],
    [0.06, 11.65],
    [0.06, 11.8],
    [0, 11.8],
  ] as const;

  sweep(b, plan, eaves);
  sweep(b, plan, [
    [0, 25.95],
    [0.12, 26.02],
    [0.12, 26.14],
    [-0.5, 26.3],
  ]);
}

/** The base across a corner, under its bay. */
function chamfer(e: Elevation, panes: Panes, seed: number) {
  const middle = around(e.length / 2, 0.68);

  feet(e, panes, [middle], [0, e.length], seed);
}

// ---- Round the top, and over the street

/** The edges of the council's own verandahs. */
const EDGES: Place[][] = [
  [
    [-19.62, 22.98],
    [12.35, 37.52],
    [17.08, 35.9],
    [22.63, 23.97],
    [20.14, 22.78],
  ],
  [
    [29.99, 1],
    [32.71, 2.35],
    [37, -6.85],
    [37.34, -10.5],
    [36.49, -13.01],
    [33.05, -15.63],
    [2.75, -29.68],
  ],
];

function verandahs(b: ModelBuilder) {
  for (const edge of EDGES) {
    b.use(FRAME);
    sweep(b, edge, [
      [-0.1, 3.1],
      [0.06, 3.1],
      [0.06, 3.75],
      [0.14, 3.8],
      [0.14, 4.22],
      [-0.3, 4.22],
    ]);
  }

  // Each hangs from the wall on pairs of rods.
  b.use(IRON);

  for (const e of EDGES.flatMap((edge) => wallsOf(b, edge))) {
    if (e.length < 8) continue;
    const n = Math.round(e.length / 4);

    for (let i = 0; i < n; i++) {
      const u = (e.length * (i + 0.5)) / n;

      for (const side of [-0.45, 0.45])
        rod(e, [u + side, 4.2, -0.4], [u + side * 0.4, 7.35, -2.5], 0.03);
    }
  }
}

/** The pale floor set back on the roof, with its row of windows. */
function attic(b: ModelBuilder, panes: Panes) {
  const walls = wallsOf(
    b,
    outside(
      [
        [-14.37, 20.52],
        [8.67, 31.01],
        [14.3, 28.92],
        [30.43, -6.54],
        [28.59, -12.62],
        [1.54, -24.7],
      ],
      0.22
    )
  );

  walls.forEach((e, i) => {
    const n = Math.floor((e.length - 1) / 2);
    const gap = e.length / n;

    front(
      e,
      panes,
      [0, e.length],
      [30, 33.85],
      grid(
        Array.from({ length: n }, (_, k) => around(gap * (k + 0.5), 0.62)),
        [[31.45, 32.75]]
      ),
      ATTIC,
      { deep: 0.16, across: 2, up: 1, blinds: 0.4, lit: 0.3, seed: 400 + i }
    );
  });
}

export const governmentLife: Civic = {
  id: "government-life",
  name: "Government Life Insurance Building",
  osm: 256663672,
  site: [1748823.3, 5428199.8, 1.5],
  create: () => {
    const b = new ModelBuilder();
    const panes = new Panes();
    const line = outside(WALLS, 0.3);
    const [end, south, , , quay, , , north] = wallsOf(b, line);
    const notches = wallsOf(b, line).filter((_, i) => [2, 3, 5, 6].includes(i));

    side(south, panes, SOUTH, 100);
    side(quay, panes, QUAY, 200);
    side(north, panes, NORTH, 300);
    b.use(STONE);

    for (const e of notches) strip(e, [0, e.length], [FOOT, TOP], 0);

    strip(end, [0, end.length], [DOWN, TOP], 0);
    carving(quay);

    for (const [e, spots] of [
      [quay, [6, 41]],
      [south, [9.4, 24.9]],
      [north, [9.2, 24.7]],
    ] as const)
      for (const u of spots) wings(e, u, 29.75);

    bay(b, panes, [line[2], line[4]], 500);
    bay(b, panes, [line[5], line[7]], 520);

    const ground = outside(FEET, 0.38);
    const [, a, cutA, c, cutB, d] = wallsOf(b, ground);
    const columns = ({ alone, strips }: Side) => [...alone, ...strips.flat()];
    const [first, , , , fifth] = QUAY.strips;

    feet(a, panes, columns(SOUTH), [0, a.length], 600);
    feet(c, panes, first, [0, BLACK[0]], 610);
    feet(c, panes, fifth, [BLACK[1], c.length], 620);
    feet(d, panes, columns(NORTH), [0, d.length], 630);
    chamfer(cutA, panes, 640);
    chamfer(cutB, panes, 650);
    door(c, panes);

    // The base's own top, where it goes straight across the notches.
    b.use(TRIM);

    for (const [i, inner] of [
      [2, 3],
      [4, 6],
    ])
      b.polygon(
        [ground[i][0], 0, ground[i][1]],
        [ground[i], ground[i + 1], line[inner]].map(
          ([x, z]) => [x, 11.42, z] as const
        )
      );

    sweep(b, ground, [
      [0, 10.85],
      [0.12, 10.95],
      [0.12, 11.35],
      [-0.12, 11.45],
    ]);
    sweep(b, ground, [
      [0, 7.55],
      [0.06, 7.6],
      [0.06, 7.8],
      [0, 7.85],
    ]);
    b.use(STONE);
    sweep(b, line, [
      [0, 25.6],
      [0.18, 25.75],
      [0.18, 26],
      [0, 26.15],
    ]);
    b.use(TRIM);
    sweep(b, line, [
      [0, 30.55],
      [0.08, 30.6],
      [0.08, 30.98],
      [-0.5, 30.98],
    ]);

    verandahs(b);
    attic(b, panes);

    b.use(ATTIC);

    for (const u of [6, 41]) rod(quay, [u, 30.9, -1.4], [u, 38.4, -1.4], 0.06);

    return { solid: b.build(), glass: panes.build() };
  },
};

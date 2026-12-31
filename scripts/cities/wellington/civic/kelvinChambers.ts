import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { railing } from "./orientalParts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { windows } from "./terraceParts";
import type { Civic } from "./types";

// Kelvin Chambers at 16 The Terrace: rooms for doctors by Llewellyn Williams,
// 1928, now flats and called Kelvin House. Four floors of dark wall between
// pale piers stand on a black foot, under two floors of arches and two of tall
// green windows added since. They're fronts on the council's block, with
// plainer windows on the side to the north, and two balconies hung off that.
//
// Off two photos by Oculus of the building as they'd finished it (2025), one
// from each end of the street. Heights, widths and the windows of the north
// side are off the council's photos of 2022.
//
// Guessed: how far each part stands out, the shops, whose names are left off,
// and the far end of the side to the south, where a tree and a car stand.

const PALE = 0x929292;
const TRIM = 0x9c9c9c;
const DARK = 0x505050;
const PANEL = 0x585858;
const BLACK = 0x3e3e3e;
const LEDGE = 0x464646;
const GREEN = 0x464646;
const IRON = 0x3e3e3e;

const CORNERS: Place[] = [
  [-21.35, 4.62],
  [9.75, 9.78],
  [11.75, 8.32],
  [14.58, -8.08],
  [-18.28, -13.42],
];

/** The pale wall's face, out from the block's, and the dark one's. */
const [FACE, DEEP] = [0.32, 0.05];

/** The sill and the head of the windows on each dark floor. */
const FLOORS: Span[] = [
  [16.86, 18.33],
  [13.55, 15.05],
  [10.2, 11.72],
  [6.9, 8.4],
];

/** The black foot's top, the piers', and those of the arches and the attic. */
const [FOOT, SHELF, NECK, TOP] = [5.45, 18.7, 25.9, 33.4];

/** A bay between two piers, and how many windows are in it. */
interface Bay {
  u: Span;
  lights: number;
  arches?: number;
}

const SOUTH: Bay[] = [
  { u: [0.7, 2.4], lights: 1, arches: 1 },
  { u: [3.2, 8.4], lights: 4 },
  { u: [9.2, 14.4], lights: 4 },
  { u: [15.2, 20.4], lights: 4 },
  { u: [21.3, 25.3], lights: 3 },
  { u: [26.15, 30.65], lights: 3 },
];

const CUT: Bay[] = [{ u: [0.6, 1.86], lights: 1, arches: 1 }];

const EAST: Bay[] = [
  { u: [0.65, 4.98], lights: 3 },
  { u: [5.85, 8.32], lights: 2, arches: 1 },
  { u: [9.2, 13.25], lights: 3 },
  { u: [14.1, 15.45], lights: 1, arches: 1 },
];

/** A bay's windows, each between thin shafts. */
const shares = ({ u: [l, r], lights }: Bay, gap: number): Span[] => {
  const pitch = (r - l) / lights;

  return Array.from({ length: lights }, (_, i): Span => [
    l + i * pitch + (i ? gap / 2 : 0.06),
    l + (i + 1) * pitch - (i < lights - 1 ? gap / 2 : 0.06),
  ]);
};

/** The dark floors: pale piers with a foot and a cap, and shafts between. */
function piers(e: Elevation, glass: PaneBuilder, bays: Bay[]) {
  const { b } = e;
  b.use(DARK);
  patch(e, [0, e.length], [FOOT, SHELF], DEEP);

  for (const bay of bays) {
    const panes = shares(bay, 0.36);
    windows(
      e,
      glass,
      panes.flatMap((u) => FLOORS.map((y): Opening => ({ u, y }))),
      { v: 0.11, across: 2, lit: 0.55, glow: 0x88 }
    );
    b.use(LEDGE);

    for (const [sill] of FLOORS)
      patch(e, [bay.u[0], bay.u[1]], [sill - 0.12, sill], 0.12);

    b.use(PALE);

    for (const [, r] of panes.slice(0, -1)) {
      const u = r + 0.18;
      e.block(around(u, 0.09), [FOOT, 18.35], 0.22, DEEP, "upright");
      e.block(around(u, 0.16), [FOOT, FOOT + 0.55], 0.28, DEEP, "upright");
    }
  }

  const edges = [
    0,
    ...bays.flatMap(({ u: [l, r] }) => [l - 0.06, r + 0.06]),
    e.length,
  ];

  for (let i = 0; i < edges.length; i += 2) {
    const [l, r] = [edges[i], edges[i + 1]];
    b.use(PALE);
    e.block([l, r], [FOOT, SHELF], FACE, DEEP, "upright");
    b.use(TRIM);
    e.block([l - 0.08, r + 0.08], [FOOT, FOOT + 0.42], FACE + 0.14, DEEP);
    e.block([l - 0.03, r + 0.03], [FOOT + 0.42, 6.15], FACE + 0.06, DEEP);
    e.block([l - 0.05, r + 0.05], [18.2, 18.42], FACE + 0.08, DEEP);
  }
}

/** Two floors in one arch, with a panelled wall between their windows. */
function arcade(e: Elevation, glass: PaneBuilder, bays: Bay[]) {
  const { b } = e;

  const holes = bays.flatMap(({ u: [l, r], arches = 2 }): Opening[] => {
    const wide = arches > 1 ? (r - l) * 0.43 : r - l;

    const spans: Span[] =
      arches > 1
        ? [
            [l, l + wide],
            [r - wide, r],
          ]
        : [[l, r]];

    return spans.map((u) => ({
      u,
      y: [19.9, 25.05],
      rise: Math.min(wide / 2, 1.05),
    }));
  });

  b.use(PALE);
  e.skin([0, e.length], [SHELF, NECK], FACE, holes, DEEP);

  for (const { u, y } of holes) {
    windows(
      e,
      glass,
      [
        { u, y: [y[0], 21.65] },
        { u, y: [23.35, y[1]] },
      ],
      { v: 0.13, across: 3, rows: 2, lit: 0.6, glow: 0x88 }
    );
    b.use(PANEL);
    patch(e, u, [21.65, 23.35], 0.14);
    b.use(DARK);

    for (const at of [21.65, 22.48, 23.3]) patch(e, u, [at, at + 0.06], 0.15);

    for (const t of [0.33, 0.67])
      patch(e, around(u[0] + (u[1] - u[0]) * t, 0.03), [21.65, 23.35], 0.15);
  }
}

/** The attic: windows two floors tall, with green glass between the floors. */
function attic(e: Elevation, glass: PaneBuilder, bays: Bay[], face = FACE) {
  const { b } = e;
  const [low, high] = [27, 32.25];
  b.use(PALE);
  e.skin(
    [0, e.length],
    [NECK, TOP],
    face,
    bays.map(({ u }) => ({ u, y: [low, high] })),
    DEEP
  );

  for (const bay of bays) {
    const panes = shares(bay, 0.26);

    for (const u of panes) {
      windows(
        e,
        glass,
        [
          { u, y: [low, 28.8] },
          { u, y: [30.45, high] },
        ],
        { v: 0.11, across: 2, rows: 2, lit: 0.6, glow: 0x90 }
      );
      b.use(GREEN);
      patch(e, u, [28.8, 30.45], 0.1);
    }

    b.use(PALE);

    for (const [, r] of panes.slice(0, -1))
      e.block(
        [r, r + 0.26],
        [low, high],
        Math.max(face - 0.08, 0.14),
        DEEP,
        "upright"
      );
  }
}

/** The black foot, with what's cut in it, as low as the street goes. */
function foot(e: Elevation, glass: PaneBuilder, holes: Opening[], low: number) {
  const { b } = e;
  b.use(BLACK);
  e.skin([0, e.length], [low, FOOT], FACE + 0.05, holes, DEEP);
  windows(e, glass, holes, {
    v: 0.12,
    across: 3,
    rows: 2,
    lit: 0.9,
    glow: 0x90,
    behind: 0x44,
  });
}

/** The street door's canopy, hung on stays, with lamps under it. */
function canopy(e: Elevation) {
  const { b } = e;
  const [l, r, out] = [0.9, 16.2, 2.7];
  b.use(LEDGE);
  e.block([l, r], [2, 2.75], out, FACE);
  b.use(PANEL);
  bar(e, [l, r], [2.68, 2.8], out + 0.06, FACE);
  b.use(0x808080, 0xe0e0e0);

  for (const u of [3, 6.2, 9.4, 12.6])
    e.face(
      [
        [u, 1.99, 1.3],
        [u + 0.4, 1.99, 1.3],
        [u + 0.4, 1.99, 1.7],
        [u, 1.99, 1.7],
      ],
      [0, -1, 0]
    );

  b.use(IRON);

  for (const u of [1.6, 5.4, 11.6, 15.6])
    e.face(
      [
        [u - 0.025, 2.75, out - 0.2],
        [u + 0.025, 2.75, out - 0.2],
        [u + 0.025, 5, FACE],
        [u - 0.025, 5, FACE],
      ],
      [0, 1, 1]
    );
}

/** The side to the north: pale, with squarer windows and two balconies. */
function north(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(PALE);
  patch(e, [0, e.length], [-3.5, NECK], 0.05);

  const columns: Span[] = [
    [1.3, 2.3],
    [2.95, 3.9],
    [4.5, 5.45],
    [6.1, 7.05],
    [8, 8.95],
    [9.5, 10.4],
    [11, 11.9],
    [20.3, 21.15],
    [21.65, 22.5],
    [23, 23.85],
    [25, 25.85],
    [26.4, 27.25],
    [27.8, 28.65],
    [30.7, 31.5],
    [32, 32.7],
  ];

  const rows: Span[] = [[23.1, 24.6], [19.95, 21.45], ...FLOORS];

  windows(
    e,
    glass,
    columns.flatMap((u) => rows.map((y): Opening => ({ u, y }))),
    { v: 0.11, across: 1, lit: 0.45 }
  );
  windows(
    e,
    glass,
    rows.map((y): Opening => ({ u: [13.4, 17.9], y })),
    { v: 0.11, across: 5, lit: 0.45 }
  );

  attic(
    e,
    glass,
    [
      { u: [1.2, 2.3], lights: 1 },
      { u: [8, 11.9], lights: 3 },
      { u: [13.4, 17.9], lights: 3 },
      { u: [20.2, 24], lights: 3 },
      { u: [25, 28.7], lights: 3 },
      { u: [30.7, 32.7], lights: 2 },
    ],
    0.18
  );

  // Behind the balconies, doors.
  windows(
    e,
    glass,
    [
      { u: [3, 6.9], y: [27, 29] },
      { u: [3, 6.9], y: [30, 32] },
    ],
    { v: 0.24, across: 4, lit: 0.8 }
  );

  for (const y of [26.95, 29.95]) {
    b.use(TRIM);
    e.block([2.45, 7.2], [y - 0.4, y], 1.75);
    b.use(IRON);
    railing(e, [2.45, 7.2], [y, y + 1.05], 1.72, {
      every: 0.36,
      rail: 0.09,
    });

    for (const u of [2.47, 7.18]) {
      const end = new Elevation(b, e.place(u, 0.1), e.place(u, 1.72));
      railing(end, [0, end.length], [y, y + 1.05], 0, {
        every: 0.4,
        rail: 0.09,
      });
    }
  }
}

export const kelvinChambers: Civic = {
  id: "kelvin-chambers",
  name: "Kelvin Chambers",
  osm: 256795377,
  site: [1748671, 5428711.8, 12.9],
  gone: [
    // The balconies, which the council has as a box, and the canopy.
    {
      outline: [
        [7.2, -9],
        [12.4, -8.2],
        [12.5, -10],
        [7.5, -10.8],
      ],
      high: 30.5,
    },
    {
      outline: [
        [11.6, 8.6],
        [14.7, 8.7],
        [17.6, -7.2],
        [14.4, -8.2],
      ],
      high: 5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const [south, cut, east] = [0, 1, 2].map(
      (i) => new Elevation(b, CORNERS[i], CORNERS[i + 1])
    );

    for (const [e, bays] of [
      [south, SOUTH],
      [cut, CUT],
      [east, EAST],
    ] satisfies [Elevation, Bay[]][]) {
      piers(e, glass, bays);
      arcade(e, glass, bays);
      attic(e, glass, bays);
    }

    foot(
      south,
      glass,
      [
        { u: [3.4, 5.2], y: [2.9, 4.1] },
        { u: [9.6, 11.3], y: [2.3, 4.1] },
        { u: [15.4, 17.3], y: [1.3, 4.1] },
        { u: [18.2, 20.2], y: [1.1, 4.1] },
        { u: [21.5, 25.2], y: [0.9, 4.1] },
        { u: [26.3, 30.5], y: [0.7, 4.1] },
      ],
      -2.4
    );
    foot(cut, glass, [{ u: [0.55, 1.9], y: [-0.6, 4.1] }], -2.4);
    foot(
      east,
      glass,
      [
        { u: [1, 4.8], y: [3.1, 4.4] },
        { u: [9.4, 13.1], y: [3.1, 4.4] },
        { u: [6.1, 8], y: [3.1, 4.6], rise: 0.95 },
        { u: [1, 4.9], y: [-1.1, 1.95] },
        { u: [5.9, 8.3], y: [-1.3, 1.95] },
        { u: [9.3, 15.3], y: [-1.4, 1.95] },
      ],
      -3.2
    );
    canopy(east);

    const side = new Elevation(b, CORNERS[3], CORNERS[4]);
    north(side, glass);

    // The ledges that go round, a little way back along the north side.
    const line = [...CORNERS.slice(0, 4), side.place(1, 0)];
    b.use(LEDGE);
    course(b, line, [
      [FACE, FOOT - 0.22],
      [FACE + 0.2, FOOT - 0.16],
      [FACE + 0.2, FOOT],
      [DEEP, FOOT + 0.03],
    ]);
    b.use(TRIM);
    course(b, line, [
      [DEEP, SHELF - 0.05],
      [FACE + 0.1, SHELF],
      [FACE + 0.12, 19.05],
      [FACE + 0.34, 19.25],
      [FACE + 0.42, 19.5],
      [FACE + 0.42, 19.62],
      [DEEP, 19.8],
    ]);
    course(b, line, [
      [FACE, NECK - 0.05],
      [FACE + 0.1, NECK],
      [FACE + 0.12, 26.3],
      [FACE + 0.28, 26.5],
      [FACE + 0.28, 26.66],
      [FACE, 26.8],
    ]);
    course(b, line, [
      [FACE, TOP - 0.3],
      [FACE + 0.08, TOP - 0.25],
      [FACE + 0.08, TOP + 0.05],
      [-0.3, TOP + 0.08],
    ]);

    return { solid: b.build(), glass: glass.build() };
  },
};

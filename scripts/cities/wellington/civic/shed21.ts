import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Shed 21, a brick wool store of the Wellington Harbour Board's beside the
// railway station, and flats now: tall round-headed windows between piers, a
// dark cornice of stepped brick, and a parapet with a row of slots in it.
//
// The council's 2022 model has the walls, the slab of the cornice, the
// parapet and the round stair at the north end. Where the windows, piers and
// doors go, on every side, was measured off the council's aerial photos
// (2022). The brickwork, the parapet, the white bars in the windows and the
// way in on the south end are from a photo on Wikimedia Commons (panoramio,
// 2002), and the side on Waterloo Quay from Mapillary's (elphix, 2021). How
// far things stand out is by eye. A roof in front hides most of the bottom of
// the south end from the air, so that has only what the photo shows.
// The square windows, and the doors and glass at the bottom, are read off the
// aerial photos by the city's own bake.

const BRICK = 0x5c5c5c;
const PIER = 0x626262;
const ARCH = 0x707070;
const DARK = 0x424242;
const STONE = 0x7a7a7a;
const CAP = 0xa8a8a8;
const FRAME = 0xc8c8c8;

const DOWN = -2.4;

/** How far down from the top of the wall things are, as the photos have them. */
const TOP = 19.16;

const STRING: Span = [4.95, 5.4];
const FRIEZE = 15.66;
const CORNICE = 17.2;

/** How far out the piers stand. */
const OUT = 0.24;

const around = (u: number, half: number): Span => [u - half, u + half];

/** An outline of [out, up], from its foot round to its top, run right round a building. */
function sweep(b: ModelBuilder, points: Place[], outline: Span[]) {
  const n = points.length;

  const outward = Array.from({ length: n }, (_, i): Place => {
    const [p, q] = [points[i], points[(i + 1) % n]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
  });

  const corner = (i: number, v: number, y: number): Vec => {
    const before = outward[(i + n - 1) % n];
    const after = outward[i % n];
    const sum = [before[0] + after[0], before[1] + after[1]];
    const k = (2 * v) / (sum[0] ** 2 + sum[1] ** 2);
    const [x, z] = points[i % n];

    return [x + sum[0] * k, y, z + sum[1] * k];
  };

  for (let i = 0; i < n; i++)
    for (let k = 1; k < outline.length; k++) {
      const [[v, y], [w, z]] = [outline[k - 1], outline[k]];
      const [p, q] = [corner(i, v, y), corner(i + 1, v, y)];
      const [r, s] = [corner(i + 1, w, z), corner(i, w, z)];

      const [x, up, along] = [0, 1, 2].map(
        (c) => (p[c] + q[c] + r[c] + s[c]) / 4
      );

      b.quad(
        [
          x - outward[i][0] * (z - y),
          up - (v - w),
          along - outward[i][1] * (z - y),
        ],
        p,
        q,
        r,
        s
      );
    }
}

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The front of something long, and its underside. */
const bar = (wall: Elevation, span: Span, [low, high]: Span, v: number) =>
  wall.moulding(
    span,
    [
      [0, low],
      [v, low],
      [v, high],
    ],
    false
  );

type Hole = { u: Span; y: Span };

/** Brick round the openings that the bake has the glass of. */
function brick(wall: Elevation, holes: Hole[], [low, high]: Span) {
  const levels = [low, high, ...holes.flatMap((hole) => hole.y)]
    .filter((y) => y >= low && y <= high)
    .toSorted((p, q) => p - q);

  for (let i = 1; i < levels.length; i++) {
    const [foot, top] = [levels[i - 1], levels[i]];

    if (top - foot < 0.01) continue;

    let from = 0;

    const open = holes
      .filter(({ y }) => y[0] < top - 0.005 && y[1] > foot + 0.005)
      .toSorted((p, q) => p.u[0] - q.u[0]);

    for (const { u } of open) {
      patch(wall, [from, u[0]], [foot, top], 0.02);
      from = u[1];
    }

    patch(wall, [from, wall.length], [foot, top], 0.02);
  }
}

/** Half a circle, left to right, in flats. */
const arc = (u: number, y: number, radius: number, flats: number) =>
  Array.from({ length: flats + 1 }, (_, i): Span => {
    const angle = (Math.PI * i) / flats;

    return [u - Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** A round-headed window with white bars, under an arch of brighter brick. */
function arched(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [sill, top]: Span
) {
  const { b } = wall;
  const u = (l + r) / 2;
  const half = (r - l) / 2;
  const spring = top - half;
  const wide = half > 1;
  const flats = wide ? 6 : 5;
  const inner = arc(u, spring, half - 0.09, flats);
  const line = arc(u, spring, half, flats);
  const outer = arc(u, spring, half + 0.42, flats);

  const ring = (from: Span[], to: Span[], v: number) => {
    for (let i = 1; i < from.length; i++)
      wall.face(
        [from[i - 1], from[i], to[i], to[i - 1]].map(
          ([x, y]) => [x, y, v] as const
        ),
        [0, 0, 1]
      );
  };

  wall.glaze(
    glass,
    { u: [l, r], y: [sill, top] },
    { v: 0.1, across: 1, rise: 2.4, lit: 0.6, glow: 0x90 }
  );

  b.use(BRICK);

  line.slice(1).forEach((q, i) => {
    const p = line[i];

    wall.face(
      [
        [p[0] + q[0] < 2 * u + 0.01 ? l : r, top, 0.12],
        [p[0], p[1], 0.12],
        [q[0], q[1], 0.12],
      ],
      [0, 0, 1]
    );
  });

  b.use(ARCH);
  ring(line, outer, 0.16);
  b.use(FRAME);
  ring(inner, line, 0.15);
  patch(wall, [l, l + 0.1], [sill, spring], 0.15);
  patch(wall, [r - 0.1, r], [sill, spring], 0.15);
  patch(wall, [l, r], [sill, sill + 0.14], 0.155);
  patch(wall, [l, r], around(spring - 0.15, 0.07), 0.155);

  // Two posts in the wide ones and one in the others, as high as the arch lets.
  for (const off of wide ? [-half / 3, half / 3] : [0])
    patch(
      wall,
      around(u + off, 0.06),
      [sill, spring + Math.sqrt(half ** 2 - off ** 2) * 0.93],
      0.15
    );

  const rows = 4;

  for (let i = 1; i < rows; i++)
    patch(
      wall,
      [l, r],
      around(sill + ((spring - sill) * i) / rows, 0.025),
      0.145
    );

  if (wide)
    patch(
      wall,
      around(u, half * 0.8),
      around(spring + half * 0.5, 0.025),
      0.145
    );

  b.use(STONE);
  bar(wall, around(u, half + 0.15), [sill - 0.2, sill], 0.22);
}

type Side = {
  start: Place;
  end: Place;
  /** How far along the photos' ruler the wall starts. */
  from?: number;
  /** The brick between the piers, and the windows in it. */
  bays: { panel: Span; window: Span }[];
  /** Down from the top: the head and sill of the square windows, the arches. */
  square: Span;
  arch: Span;
  /** Openings at the bottom: left, head, right, foot. */
  ground: [number, number, number, number][];
  /** White plates on the ends of the ties through the building. */
  ties?: boolean;
  /** Whether its square windows are drawn here, and not by the bake. */
  own?: boolean;
};

/** A bay with its window in the middle. */
const bay = (l: number, r: number, half = 2.45) => ({
  panel: around((l + r) / 2, half),
  window: [l, r] satisfies Span,
});

/** Three slots, one beside the other, as the readings have them. */
const three = (l: number, r: number, top: number, foot: number) =>
  [0, 1, 2].map((i): [number, number, number, number] => [
    l + ((r - l) * i) / 3 + (i ? 0.04 : 0),
    top,
    l + ((r - l) * (i + 1)) / 3 - (i < 2 ? 0.04 : 0),
    foot,
  ]);

const QUAY: Span[] = [
  [5.7, 8.7],
  [12.2, 15],
  [18.3, 21.2],
  [24.4, 27.3],
  [30.5, 33.4],
  [36.5, 39.5],
  [42.6, 45.6],
  [48.7, 51.7],
  [55.1, 57.8],
  [61.2, 63.9],
  [67.3, 70],
  [73.2, 75.9],
];

const SIDES: Side[] = [
  // Waterloo Quay.
  {
    start: [2.68, -30],
    end: [-41.2, 30],
    from: 3.24,
    bays: QUAY.map(([l, r]) => bay(l, r)),
    square: [4, 6.4],
    arch: [8, 12.6],
    ground: QUAY.flatMap(([l, r], i) =>
      i % 2
        ? three(l, r, 14.9, 17.4)
        : [...three(l, r, 14.9, 16.1), [l, 16.3, r, 18.8]]
    ),
    ties: true,
  },
  // The south end.
  {
    start: [-41.2, 30],
    end: [-18.55, 46.55],
    bays: [
      { panel: [1.15, 4.4], window: [1.9, 3.5] },
      { panel: [5.6, 8.4], window: [6.1, 7.7] },
      { panel: [9.6, 13.5], window: [10.1, 13] },
      { panel: [14.7, 17.7], window: [15.4, 17] },
      { panel: [18.9, 22.9], window: [19.4, 22.3] },
      { panel: [24.05, 26.9], window: [24.6, 26.3] },
    ],
    square: [4.1, 6.4],
    arch: [8.05, 12.5],
    ground: [[24.7, 14.8, 26.2, 17.6]],
  },
  // The harbour's side.
  {
    start: [-18.55, 46.55],
    end: [17.27, -2.51],
    bays: [
      bay(2, 4.9),
      bay(7.8, 10.8),
      bay(13.9, 16.9),
      bay(20, 23),
      bay(26.1, 29.1),
      bay(32.2, 35.2),
      bay(38.3, 41.3),
      bay(44.3, 47.3),
      bay(50.4, 53.5),
      bay(56.5, 59.5, 2.2),
    ],
    square: [3.9, 6.3],
    arch: [7.8, 12.6],
    ground: [
      ...three(2, 4.9, 14.7, 17.4),
      [7.5, 15, 11, 18.4],
      [14.4, 15, 16.9, 18.4],
      [19.7, 15, 23.2, 18.4],
      ...three(26.1, 29.1, 14.7, 17.4),
      [32, 15, 35.4, 18.4],
      ...three(38.3, 41.3, 14.7, 17.4),
      [44.3, 15, 47.5, 18.4],
      [50.5, 15, 53.5, 18.4],
      [56.5, 15, 59.5, 18.4],
    ],
  },
  {
    start: [17.27, -2.51],
    end: [13.79, -21.85],
    bays: [bay(2.1, 5.1, 2.6), bay(8.5, 11.6, 2.6), bay(15, 18, 2.6)],
    square: [4.2, 6.5],
    arch: [8.1, 12.8],
    ground: [
      [1.8, 15, 2.8, 17.4],
      [3.2, 15, 4, 17.4],
      [4.4, 15, 5.3, 17.4],
      [8.3, 14.9, 9.2, 17],
      [9.6, 14.9, 10.4, 17],
      [10.8, 14.9, 11.7, 18],
      [14.4, 14.9, 15.4, 17],
      [16, 15.6, 16.8, 18.5],
      [17.4, 14.9, 18.4, 17],
    ],
  },
  // The north end, either side of the stair.
  {
    start: [13.79, -21.85],
    end: [2.68, -30],
    bays: [
      { panel: [0.6, 3.4], window: [1.2, 2.8] },
      { panel: [9.4, 12.8], window: [10.4, 12] },
    ],
    square: [4.15, 6.5],
    arch: [8.9, 12.9],
    ground: [],
    own: true,
  },
];

function side(b: ModelBuilder, glass: PaneBuilder, it: Side) {
  const wall = new Elevation(b, it.start, it.end);
  const from = it.from ?? 0;
  const along = ([l, r]: Span): Span => [l - from, r - from];
  const up = ([top, foot]: Span): Span => [TOP - foot, TOP - top];
  const { length } = wall;

  const bays = it.bays.map((one) => ({
    panel: along(one.panel),
    window: along(one.window),
  }));

  b.use(BRICK);
  brick(
    wall,
    it.ground.map(([l, top, r, foot]) => ({
      u: along([l, r]),
      y: up([top, foot]),
    })),
    [DOWN, STRING[0]]
  );
  brick(
    wall,
    bays.map(({ window }) => ({ u: window, y: up(it.square) })),
    [STRING[1], FRIEZE]
  );

  for (const { panel, window } of bays) {
    const [sill, head] = up(it.square);

    arched(wall, glass, window, up(it.arch));

    if (it.own)
      wall.glaze(
        glass,
        { u: window, y: [sill, head] },
        { v: 0.05, across: 2, rise: (head - sill) / 2 }
      );

    // A sill the width of the bay, and brick that steps out over its head.
    b.use(DARK);
    bar(wall, panel, [sill - 0.42, sill - 0.12], 0.2);
    b.use(PIER);
    bar(wall, panel, [head + 0.16, head + 0.32], 0.09);
    bar(wall, panel, [head + 0.32, FRIEZE], 0.17);
  }

  // The piers, up to the frieze and again on the parapet.
  const edges = [0, ...bays.flatMap(({ panel }) => panel), length];

  for (let i = 0; i < edges.length; i += 2) {
    const pier: Span = [edges[i], edges[i + 1]];

    // The stair stands before the middle of the north end.
    if (pier[1] - pier[0] > 4) continue;

    b.use(PIER);
    wall.block(pier, [STRING[1], FRIEZE], OUT, 0, "upright");
  }

  parapet(
    wall,
    bays.length > 2
      ? [
          0.62,
          ...bays
            .slice(1)
            .map(({ panel }, i) => (panel[0] + bays[i].panel[1]) / 2),
          length - 0.62,
        ]
      : [0.62, length / 3, (length * 2) / 3, length - 0.62],
    it.ties ?? false
  );
}

/** Piers with pale caps along the top, and slots in the brick between them. */
function parapet(wall: Elevation, piers: number[], ties: boolean) {
  const { b } = wall;

  for (const [i, u] of piers.entries()) {
    const end = i === 0 || i === piers.length - 1;
    const half = end ? 0.62 : 0.5;

    b.use(PIER);
    wall.block(around(u, half), [CORNICE, 19.2], 0.16, 0, "upright");
    b.use(CAP);
    wall.block(around(u, half - 0.06), [19.2, 19.42], 0.2, -0.9);

    if (ties && !end) {
      plate(wall, u + 0.3, 17.95, 0.18);
      plate(wall, u, 15.95, OUT + 0.02);
    }

    if (i === 0) continue;

    const [l, r] = [piers[i - 1] + 0.62, u - 0.62];
    const slots = Math.max(3, Math.round((r - l) / 0.62));

    b.use(DARK);

    for (let k = 0; k < slots; k++)
      patch(
        wall,
        around(l + ((r - l) * (k + 0.5)) / slots, 0.11),
        [18.05, 18.75],
        0.02
      );

    b.use(PIER);
    bar(wall, [l, r], [18.98, 19.2], 0.1);
  }
}

/** The round white plate on the end of a tie. */
function plate(wall: Elevation, u: number, y: number, v: number) {
  wall.b.use(FRAME);
  wall.face(
    Array.from({ length: 6 }, (_, i) => {
      const angle = (Math.PI * i) / 3;

      return [u + Math.cos(angle) * 0.14, y + Math.sin(angle) * 0.14, v];
    }),
    [0, 0, 1]
  );
}

/** Grey stone round the doors on the quay, and the wall's foot between them. */
function quayside(b: ModelBuilder) {
  const quay = SIDES[0];
  const wall = new Elevation(b, quay.start, quay.end);
  const doors = QUAY.filter((_, i) => i % 2 === 0);
  let from = 0;

  b.use(STONE);

  for (const [l, r] of doors.map(([l, r]): Span => [l - 3.24, r - 3.24])) {
    wall.block([l - 0.12, r + 0.12], [2.86, 3.06], 0.16);

    for (const at of [l - 0.16, r + 0.16])
      wall.block(around(at, 0.16), [DOWN, 2.86], 0.14, 0, "upright");

    wall.moulding(
      [from, l - 0.32],
      [
        [0.12, DOWN],
        [0.12, 1.25],
        [0.02, 1.4],
      ],
      false
    );
    from = r + 0.32;
  }

  wall.moulding(
    [from, wall.length],
    [
      [0.12, DOWN],
      [0.12, 1.25],
      [0.02, 1.4],
    ],
    false
  );
}

/** The way in on the south end: dark glass well back in the brick. */
function wayIn(b: ModelBuilder, glass: PaneBuilder) {
  const end = SIDES[1];
  const wall = new Elevation(b, end.start, end.end);

  wall.glaze(
    glass,
    { u: [1.15, 4.4], y: [DOWN, 3.95] },
    { v: 0.1, across: 2, rise: 2.1, from: 0, lit: 1, glow: 0x70, behind: 0x3a }
  );
  b.use(ARCH);
  patch(wall, [1.0, 4.55], [3.95, 4.35], 0.12);
  patch(wall, [0.95, 1.15], [DOWN, 4.35], 0.12);
  patch(wall, [4.4, 4.6], [DOWN, 4.35], 0.12);
}

/** Bands round the stair, and the slits that light it. */
function stair(b: ModelBuilder) {
  const drum: Place[] = [
    [10.81, -24.03],
    [12.78, -26.83],
    [12.45, -28.68],
    [10.72, -29.88],
    [9.06, -29.66],
    [6.93, -26.88],
  ];

  drum.slice(1).forEach((end, i) => {
    const wall = new Elevation(b, drum[i], end);

    b.use(PIER);
    patch(wall, [0, wall.length], [DOWN, 14.8], 0.02);
    b.use(DARK);
    bar(wall, [0, wall.length], STRING, 0.14);
    b.use(STONE);
    wall.block([0, wall.length], [14.35, 14.9], 0.14, -0.1);
  });

  const lit = new Elevation(b, drum[3], drum[4]);

  for (const rise of [
    [2.8, 5],
    [7.1, 9.3],
    [10.5, 13.4],
  ] satisfies Span[]) {
    b.use(0x3c3c3c, 0x3a3a3a);
    patch(lit, around(1.1, 0.24), rise, 0.05);
  }
}

export const shed21: Civic = {
  id: "shed21",
  name: "Shed 21",
  osm: 153924625,
  site: [1749111.8, 5428571.2, 1.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const corners = SIDES.map(({ start }) => start);

    for (const one of SIDES) side(b, glass, one);

    // The cornice, stepped out in dark brick, with a pale line under its
    // frieze, and the string course over the bottom floor.
    b.use(STONE);
    sweep(b, corners, [
      [OUT, FRIEZE],
      [OUT + 0.08, FRIEZE],
      [OUT + 0.08, FRIEZE + 0.12],
      [OUT, FRIEZE + 0.12],
    ]);
    b.use(PIER);
    sweep(b, corners, [
      [OUT, FRIEZE + 0.12],
      [OUT, 16.25],
    ]);
    b.use(DARK);
    sweep(b, corners, [
      [OUT, 16.25],
      [0.42, 16.25],
      [0.42, 16.55],
      [0.62, 16.55],
      [0.8, 16.85],
      [0.8, 17.14],
      [0, CORNICE],
    ]);
    b.use(STONE);
    sweep(b, corners, [
      [0, STRING[0]],
      [0.16, STRING[0] + 0.1],
      [0.32, STRING[1] - 0.12],
      [0.24, STRING[1]],
      [0, STRING[1]],
    ]);

    quayside(b);
    wayIn(b, glass);
    stair(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

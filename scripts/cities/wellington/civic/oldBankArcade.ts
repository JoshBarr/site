import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Old Bank Arcade: four buildings of 1883 to 1904, most of them the Bank
// of New Zealand's, joined up behind their fronts in the 1990s. Thomas
// Turnbull's long wedge of 1901 has a round prow between Lambton Quay and
// Customhouse Quay; the bank with round-headed windows in pairs turns the
// corner into Hunter Street; and a taller front has the way in on Lambton Quay.
//
// The council's 2022 model has the walls, the roofs and the verandahs. Where
// the windows, pilasters and bands go was measured off the council's aerial
// photos (2022). What they look like is from photos on Wikimedia Commons: the
// prow's by Tom Ackroyd (2020) and Krzysztof Golik (2017), Customhouse Quay's
// by Matt Dillon (2010) and Lambton Quay's by Tom Ackroyd (2023). How far
// things stand out is by eye, and Hunter Street's front is taken to be as
// Customhouse Quay's. The carving is only hinted at, and the banners and the
// skylight on the pavement are left off. The square windows are read off the
// aerial photos by the city's own bake.

const WALL = 0xa8a8a8;
const TRIM = 0xb8b8b8;
const JOINT = 0x808080;
const OCHRE = 0x8c8c8c;
const SHADE = 0x6e6e6e;
const POT = 0x6a6a6a;
const IRON = 0x3e3e3e;

const DOWN = -2.4;

const around = (u: number, half: number): Span => [u - half, u + half];

/** An outline of [out, up], from its foot round to its top, run round corners. */
function sweep(b: ModelBuilder, points: Place[], outline: Span[]) {
  const n = points.length;
  const last = n - 1;

  const outward = Array.from({ length: last }, (_, i): Place => {
    const [p, q] = [points[i], points[i + 1]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
  });

  const corner = (i: number, v: number, y: number): Vec => {
    const before = outward[Math.max(i - 1, 0)];
    const after = outward[Math.min(i, last - 1)];
    const sum = [before[0] + after[0], before[1] + after[1]];
    const k = (2 * v) / (sum[0] ** 2 + sum[1] ** 2);
    const [x, z] = points[i];

    return [x + sum[0] * k, y, z + sum[1] * k];
  };

  for (let i = 0; i < last; i++)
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

  for (const [i, other] of [
    [0, 1],
    [n - 1, n - 2],
  ])
    b.polygon(
      corner(other, 0, outline[0][1]),
      outline.map(([v, y]) => corner(i, v, y))
    );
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

/** A slim column, so far up that its near half is only two flats. */
function post(
  wall: Elevation,
  [u, v]: Span,
  [low, high]: Span,
  radius: number
) {
  for (const side of [-1, 1])
    wall.face(
      [
        [u + side * radius, low, v],
        [u, low, v + radius],
        [u, high, v + radius],
        [u + side * radius, high, v],
      ],
      [side, 0, 1]
    );
}

/** A row of brackets under a cornice, each two faces that meet in front. */
function brackets(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  gap: number
) {
  const n = Math.round((r - l) / gap);

  for (let i = 0; i <= n; i++) {
    const u = l + ((r - l) * i) / n;

    for (const side of [-1, 1])
      wall.face(
        [
          [u + side * 0.17, low, 0.1],
          [u, low, v],
          [u, high, v],
          [u + side * 0.17, high, 0.1],
        ],
        [side, 0, 0.4]
      );
  }
}

/** The painted wall round windows in rows, which the bake has the glass of. */
function clad(
  wall: Elevation,
  windows: Span[],
  rows: Span[],
  [low, high]: Span
) {
  let from = 0;

  wall.b.use(WALL);

  for (const [l, r] of [...windows, [wall.length, wall.length]]) {
    patch(wall, [from, l], [low, high], 0.02);
    from = r;

    if (l === r) continue;

    let foot = low;

    for (const [sill, top] of [...rows, [high, high]]) {
      patch(wall, [l, r], [foot, sill], 0.02);
      foot = top;
    }
  }
}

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

/** Half a circle, left to right, in flats. */
const arc = (u: number, y: number, radius: number, flats: number) =>
  Array.from({ length: flats + 1 }, (_, i): Span => {
    const angle = (Math.PI * i) / flats;

    return [u - Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** A round-headed window, flat on the wall in a ring of stones. */
function round(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  half: number,
  [foot, top]: Span,
  { v = 0.05, wide = 0.2, behind = WALL, lit = 0.5, flats = 5 } = {}
) {
  const { b } = wall;
  const spring = top - half;
  const line = arc(u, spring, half, flats);
  const over = arc(u, spring, half + wide, flats);

  wall.glaze(
    glass,
    { u: around(u, half), y: [foot, top] },
    { v: v + 0.06, across: 1, rise: (top - foot) / 2, lit, glow: 0x80 }
  );

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const side = p[0] + q[0] < 2 * u + 0.01 ? u - half : u + half;

    b.use(behind);
    wall.face(
      [
        [side, top, v + 0.07],
        [p[0], p[1], v + 0.07],
        [q[0], q[1], v + 0.07],
      ],
      [0, 0, 1]
    );
    b.use(TRIM);
    wall.face(
      [p, q, over[i], over[i - 1]].map(([x, y]) => [x, y, v + 0.1] as const),
      [0, 0, 1]
    );
  }
}

/** A small round-headed window high up, in a square-headed frame. */
function light(
  wall: Elevation,
  glass: PaneBuilder,
  u: number,
  half: number,
  [foot, top]: Span
) {
  const line = arc(u, top - half, half, 4);
  const out = half + 0.14;

  const frame: Span[] = [
    [u - out, top - half],
    [u - out, top + 0.16],
    [u, top + 0.16],
    [u + out, top + 0.16],
    [u + out, top - half],
  ];

  wall.glaze(
    glass,
    { u: around(u, half), y: [foot, top] },
    { v: 0.09, across: 1, rise: (top - foot) / 2, lit: 0.5, glow: 0x80 }
  );
  wall.b.use(TRIM);

  for (let i = 1; i < line.length; i++)
    wall.face(
      [line[i - 1], line[i], frame[i], frame[i - 1]].map(
        ([x, y]) => [x, y, 0.12] as const
      ),
      [0, 0, 1]
    );
}

/** A window's hood, on a pair of columns that stand clear of the wall. */
function hood(
  wall: Elevation,
  u: number,
  half: number,
  [foot, top]: Span,
  shape: "gable" | "bow",
  high = 0.75
) {
  const { b } = wall;
  const [l, r] = around(u, half + 0.42);

  b.use(TRIM);

  for (const side of [-1, 1]) {
    const at = u + side * (half + 0.2);

    post(wall, [at, 0.14], [foot + 0.1, top + 0.04], 0.13);
    patch(wall, around(at, 0.18), [foot - 0.45, foot + 0.1], 0.29);
  }

  wall.moulding(
    [l, r],
    [
      [0, top + 0.04],
      [0.42, top + 0.04],
      [0.42, top + 0.3],
    ],
    false
  );

  const crown = shape === "gable" ? [0] : [0.75, 0.4, 0, -0.4, -0.75];

  // Only its face: from the street there's no seeing over it.
  wall.face(
    [
      [l - 0.06, top + 0.3, 0.46],
      [r + 0.06, top + 0.3, 0.46],
      ...crown.map(
        (t) =>
          [
            u + t * (half + 0.48),
            top + 0.3 + high * Math.sqrt(1 - t * t),
            0.46,
          ] as const
      ),
    ],
    [0, 0, 1]
  );

  if (shape === "bow") return;

  b.use(SHADE);
  wall.face(
    [
      [l + 0.36, top + 0.4, 0.47],
      [r - 0.36, top + 0.4, 0.47],
      [u, top + 0.16 + high, 0.47],
    ],
    [0, 0, 1]
  );
}

/** A flat pilaster, with something of a capital at each of its `tops`. */
function pilaster(
  wall: Elevation,
  u: number,
  half: number,
  low: number,
  tops: number[],
  v = 0.2
) {
  wall.b.use(TRIM);
  wall.block(around(u, half), [low, Math.max(...tops)], v, 0, "upright");

  for (const top of tops)
    bar(wall, around(u, half + 0.09), [top - 0.6, top], v + 0.12);
}

/** A stretch of balustrade on the face of the council's solid parapet. */
function balusters(wall: Elevation, [l, r]: Span, [low, high]: Span, v = 0.05) {
  const { b } = wall;
  const n = Math.round((r - l) / 0.84);

  b.use(JOINT);
  patch(wall, [l, r], [low, high], v);
  b.use(TRIM);

  for (let i = 0; i < n; i++)
    patch(
      wall,
      around(l + ((r - l) * (i + 0.5)) / n, 0.13),
      [low, high],
      v + 0.04
    );
}

/** A pier on the parapet that's a chimney too: its pots stand in one row. */
function chimney(wall: Elevation, u: number, [low, high]: Span) {
  const { b } = wall;

  b.use(TRIM);
  wall.block(around(u, 0.46), [low, high], 0.3, -0.75, "upright");
  wall.block(around(u, 0.6), [high, high + 0.28], 0.44, -0.9);
  b.use(POT);

  wall.block(
    around(u, 0.3),
    [high + 0.28, high + 1.05],
    -0.12,
    -0.32,
    "upright"
  );
}

/** A gable over a pavilion, before the parapet. */
function pediment(
  wall: Elevation,
  u: number,
  half: number,
  [low, high]: Span,
  v = 0.7
) {
  const { b } = wall;

  b.use(TRIM);
  wall.shape(
    [
      [u - half, low],
      [u + half, low],
      [u, high],
    ],
    v,
    -0.4
  );
  b.use(SHADE);
  wall.face(
    [
      [u - half + 0.85, low + 0.16, v + 0.02],
      [u + half - 0.85, low + 0.16, v + 0.02],
      [u, high - 0.38, v + 0.02],
    ],
    [0, 0, 1]
  );
}

// ---- The wedge

const BASE_TOP = 9.75;
const SILLS: Span = [14.2, 14.7];
const EAVES = 19.85;
const PARAPET = 22.6;

const BASE_CORNICE: Span[] = [
  [0.16, 8.5],
  [0.16, 8.95],
  [0.62, 9.35],
  [0.68, 9.6],
  [0, BASE_TOP],
];

const SILL_BAND: Span[] = [
  [0, SILLS[0]],
  [0.2, SILLS[0] + 0.12],
  [0.24, SILLS[1] - 0.06],
  [0, SILLS[1]],
];

const ENTABLATURE: Span[] = [
  [0.2, 18.35],
  [0.2, 18.62],
  [0.08, 18.7],
  [0.08, 19.2],
  [0.8, 19.36],
  [0.92, EAVES - 0.12],
  [0, EAVES],
];

const UPPER: Span = [15.55, 18];
const FIRST: Span = [10.95, 13.55];

/** A round-headed top window between flat posts with a lintel over it. */
function attic(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;

  round(wall, glass, u, 0.56, UPPER);
  b.use(TRIM);

  for (const side of [-1, 1])
    patch(wall, around(u + side * 0.92, 0.15), [SILLS[1], 18.36], 0.17);

  patch(wall, around(u, 0.77), [SILLS[1] + 0.55, SILLS[1] + 0.75], 0.17);
}

/** The ledge on great brackets over a way in, with a balcony on it. */
function ledge(wall: Elevation, u: number, half: number, brackets: number) {
  const { b } = wall;

  b.use(TRIM);
  wall.moulding(around(u, half), [
    [0, 8.5],
    [0.7, 8.55],
    [0.7, 8.95],
    [1.25, 9.35],
    [1.3, 9.62],
    [1.3, BASE_TOP],
    [0, BASE_TOP],
  ]);

  for (const side of [-1, 1])
    wall.moulding(around(u + side * brackets, 0.24), [
      [0.08, 6.35],
      [0.3, 6.5],
      [0.45, 7.4],
      [0.95, 8],
      [0.95, 8.52],
      [0.08, 8.52],
    ]);

  wall.block(around(u, half), [BASE_TOP, 10.72], 1.16, 0.95);
  balusters(wall, around(u, half - 0.8), [BASE_TOP + 0.12, 10.5], 1.18);
}

/** The door by the prow: a tall arch with a column either side. */
function door(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;

  b.use(WALL);
  patch(wall, around(u, 2.1), [DOWN, 8.5], 0.05);
  round(wall, glass, u, 0.98, [0.4, 7.35], {
    v: 0.06,
    wide: 0.42,
    lit: 1,
    flats: 6,
  });
  b.use(TRIM);
  wall.block(around(u, 1.4), [5.2, 5.5], 0.5);

  for (const side of [-1, 1]) {
    post(wall, [u + side * 1.24, 0.3], [1.5, 5.2], 0.19);
    wall.block(around(u + side * 1.24, 0.28), [DOWN, 1.5], 0.55, 0, "hung");
  }

  // The lamps on either side of it.
  b.use(0x808080, 0xffffff);

  for (const side of [-1, 1])
    wall.block(around(u + side * 1.95, 0.09), [5.08, 5.28], 0.7, 0.52, "all");
}

/** One of the wedge's long sides. */
function flank(
  wall: Elevation,
  glass: PaneBuilder,
  {
    windows,
    low,
    ends,
    piers,
    way,
  }: {
    windows: number[];
    /** The ground floor's, which don't line up. */
    low: number[];
    /** The middles of the two pavilions, the prow's first. */
    ends: Span;
    piers: number[];
    /** Which way it is to the prow. */
    way: 1 | -1;
  }
) {
  const { b, length } = wall;

  clad(
    wall,
    windows.map((u) => around(u, 0.6)),
    [FIRST],
    [BASE_TOP, 18.4]
  );
  clad(
    wall,
    low.map((u) => around(u, 0.72)),
    [[5.05, 8.12]],
    [3.9, 8.5]
  );
  patch(wall, [0, length], [EAVES, PARAPET], 0.02);

  for (const u of windows) {
    const end = ends.some((middle) => Math.abs(middle - u) < 1);

    attic(wall, glass, u);
    hood(wall, u, 0.6, FIRST, end ? "bow" : "gable");
  }

  for (const middle of ends) {
    for (const side of [-1, 1])
      pilaster(
        wall,
        middle + side * 2.36,
        0.38,
        BASE_TOP,
        [SILLS[0], 18.4],
        0.26
      );

    pediment(wall, middle, 2.95, [EAVES, 21.75]);
    ledge(wall, middle, 2.6, 2.05);
  }

  door(wall, glass, ends[0]);

  // Cut stone below, clear of the windows.
  b.use(JOINT);

  const [near, far] = way < 0 ? ends : [ends[1], ends[0]];

  for (let y = 5.05; y < 8.4; y += 1.05) {
    let from = near + 2.2;

    for (const u of [...low.slice(1, -1), far - 1.5]) {
      patch(wall, [from, u - 0.72], [y, y + 0.07], 0.03);
      from = u + 0.72;
    }
  }

  for (const u of low.slice(1, -1))
    wall.glaze(
      glass,
      { u: around(u, 1.2), y: [0.7, 3.7] },
      { v: 0.08, across: 3, rise: 2.4, lit: 0.8, glow: 0xa8 }
    );

  // The brackets under the main cornice and the lower one.
  b.use(TRIM);
  brackets(wall, [0.5, length - 0.5], [18.72, 19.3], 0.62, 2.5);

  let from = ends[way < 0 ? 0 : 1] + 3;

  from += 0.05;

  for (const u of piers) {
    if (u - from > 1)
      balusters(wall, [from + 0.1, u - 0.5], [21.05, PARAPET - 0.2]);

    chimney(wall, u, [EAVES, PARAPET + 0.6]);
    from = u + 0.4;
  }
}

/** The prow: a round front to the ground floor, flat above, with a stone top. */
function prow(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-0.86, 26.3], [2.61, 26.18]);
  const middle = wall.length / 2;

  // The round front, its radius and how far behind the wall its middle is.
  const radius = 2.95;
  const back = -1.5;
  const reach = 1.03;
  const flats = 7;

  /** A tangent `angle` round it from the front. */
  const facet = (angle: number, off = 0) => {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const r = radius + off;

    const [p, q] = [-1, 1].map((side) =>
      wall.at([middle + sin * r + side * cos, 0, back + cos * r - side * sin])
    );

    return new Elevation(b, [p[0], p[2]], [q[0], q[2]]);
  };

  const line = (off: number) =>
    Array.from({ length: flats + 1 }, (_, i): Place => {
      const angle = ((i / flats) * 2 - 1) * reach;
      const r = radius + off;

      return wall.place(
        middle + Math.sin(angle) * r,
        back + Math.cos(angle) * r
      );
    });

  const round0 = line(0);

  b.use(OCHRE);
  sweep(b, round0, [
    [0.2, DOWN],
    [0.2, 3.2],
    [0, 3.4],
  ]);
  b.use(WALL);
  sweep(b, round0, [
    [0, 3.4],
    [0, 8.5],
  ]);
  b.use(TRIM);
  sweep(b, round0, [
    [0.1, 6.5],
    [0.1, 6.66],
    [0, 6.7],
  ]);
  sweep(b, round0, BASE_CORNICE);
  sweep(b, round0, [
    [0.46, 10.5],
    [0.46, 10.68],
    [0.2, 10.68],
  ]);
  b.use(JOINT);

  for (const y of [3.95, 5.8])
    sweep(b, round0, [
      [0.02, y],
      [0.02, y + 0.06],
    ]);

  b.polygon(
    [0, 10, 0],
    line(0.3).map(([x, z]) => [x, BASE_TOP, z])
  );

  for (let i = 0; i < 15; i++) {
    const angle = ((i + 0.5) / 15) * 2 * reach - reach;
    const at = facet(angle);

    b.use(TRIM);
    at.block([0.9, 1.1], [BASE_TOP, 10.5], 0.42, 0.26, "upright");

    if (i % 2 === 0) at.block([0.87, 1.13], [8.72, 9.36], 0.5, 0.16, "upright");
  }

  const write = (text: string, y: number, size: number, gap: number) => {
    const letters = [...text];

    letters.forEach((letter, i) => {
      if (letter === " ") return;
      facet((i - (letters.length - 1) / 2) * gap, 0.04).letters(
        letter,
        [1, y, 0],
        size,
        { flat: true, weight: 0.17, depth: 0.05 }
      );
    });
  };

  b.use(IRON);
  write("OLD BANK", 5.05, 0.72, 0.205);
  write("SHOPPING ARCADE", 4.12, 0.44, 0.112);

  // The flat front over it.
  clad(wall, [[0.65, 2.05]], [[10.85, 13.75]], [BASE_TOP, 18.4]);
  round(wall, glass, middle, 0.62, UPPER);
  hood(wall, middle, 0.72, FIRST, "bow", 0.85);
  b.use(TRIM);

  for (const side of [-1, 1]) {
    wall.block(
      around(middle + side * 1, 0.16),
      [SILLS[1], 18.36],
      0.17,
      0,
      "upright"
    );
    pilaster(wall, middle + side * 1.55, 0.2, BASE_TOP, [SILLS[0], 18.4], 0.14);
  }

  b.use(TRIM);
  brackets(wall, [0.2, wall.length - 0.2], [18.72, 19.3], 0.62, 0.75);
  wall.moulding(
    [-0.1, wall.length + 0.1],
    [
      [0, EAVES],
      [0.3, EAVES],
      [0.3, 20.5],
      [0.16, 20.6],
      [0.16, 21.9],
      [0.42, 22.1],
      [0.42, 22.35],
      [0, 22.4],
    ]
  );

  const top = [1, 0.8, 0.45, 0, -0.45, -0.8, -1].map((t): Span => [
    middle + t * 1.3,
    22.35 + 1.35 * Math.sqrt(1 - (t * 0.86) ** 2) * 1.05,
  ]);

  wall.shape(
    [[middle - 1.3, 22.35], [middle + 1.3, 22.35], ...top],
    0.32,
    -0.6
  );
  b.use(SHADE);
  wall.letters("1901", [middle, 22.72, 0.33], 0.4, {
    flat: true,
    weight: 0.16,
    depth: 0.02,
  });
  b.use(TRIM);
  wall.block(around(middle, 0.05), [23.7, 30.5], -0.55, -0.65, "upright");
}

// ---- The bank on the corner of Hunter Street

const BANK_CORNICE: Span[] = [
  [0, 16.45],
  [0.18, 16.5],
  [0.18, 16.9],
  [0.75, 17.1],
  [0.82, 17.4],
  [0, 17.5],
];

const BANK_SILLS: Span[] = [
  [0, 12.45],
  [0.2, 12.5],
  [0.42, 12.8],
  [0.42, 13],
  [0, 13.1],
];

const BANK_BASE: Span[] = [
  [0, 6],
  [0.2, 6.05],
  [0.2, 6.35],
  [0.6, 6.6],
  [0.6, 6.85],
  [0, 6.95],
];

const LIGHTS: Span = [13.95, 16.2];

/** One front of it: windows in pairs over windows, and a raised middle. */
function bank(
  wall: Elevation,
  glass: PaneBuilder,
  {
    bays,
    piers,
    middle,
    below,
    first,
    entry,
  }: {
    /** The middles of its bays, and how far apart a pair of lights is. */
    bays: number[];
    piers: number[];
    middle: number;
    /** The windows at the bottom. */
    below: number[];
    /** The shape of the first hood. */
    first: "gable" | "bow";
    entry: boolean;
  }
) {
  const { b, length } = wall;

  clad(
    wall,
    bays.map((u) => around(u, 0.6)),
    [[8.45, 11.1]],
    [6.95, 16.45]
  );
  patch(wall, [0, length], [17.5, 20.05], 0.02);

  // The painted base.
  b.use(OCHRE);
  patch(wall, [0, length], [DOWN, 6.05], 0.05);

  for (const u of below) {
    round(wall, glass, u, 0.66, [3.15, 5.7], {
      v: 0.05,
      wide: 0.3,
      behind: OCHRE,
      lit: 0.8,
      flats: 6,
    });
    b.use(IRON);
    patch(wall, around(u, 0.66), [0.6, 1.5], 0.07);
  }

  if (entry) {
    round(wall, glass, middle, 0.85, [0.4, 5.9], {
      v: 0.06,
      wide: 0.4,
      behind: OCHRE,
      lit: 1,
      flats: 6,
    });
    b.use(IRON);
    wall.block(around(middle, 0.85), [3.7, 3.95], 0.2, 0.05);
  }

  for (const u of piers) {
    b.use(OCHRE);
    wall.block(around(u, 0.36), [DOWN, 6.05], 0.24, 0, "upright");
    b.use(JOINT);

    for (let y = 1.6; y < 5.6; y += 1.2)
      patch(wall, around(u, 0.36), [y, y + 0.08], 0.25);

    pilaster(wall, u, 0.28, 6.95, [12.45, 16.45]);
  }

  bays.forEach((u, i) => {
    const odd = i % 2 === (first === "gable" ? 1 : 0);

    hood(wall, u, 0.6, [8.4, 11.05], odd ? "bow" : "gable", 0.7);
    balusters(wall, around(u, 0.62), [7.1, 7.95], 0.12);

    for (const off of [-0.68, 0.68]) light(wall, glass, u + off, 0.42, LIGHTS);
  });

  // The middle: three lights at each floor.
  b.use(WALL);
  patch(wall, around(middle, 1.85), [7, 12.45], 0.06);
  hood(wall, middle, 0.62, [8.4, 11.05], "gable", 0.95);

  for (const [off, half] of [
    [-1.3, 0.3],
    [0, 0.6],
    [1.3, 0.3],
  ])
    wall.glaze(
      glass,
      { u: around(middle + off, half), y: [8.4, 11.05] },
      { v: 0.13, across: 1, rise: 1.33 }
    );

  b.use(TRIM);
  wall.block(around(middle, 1.75), [11.08, 11.34], 0.36);

  for (const side of [-1, 1])
    post(wall, [middle + side * 1.72, 0.14], [8.4, 11.08], 0.1);

  for (const off of [-1.25, 0, 1.25])
    light(wall, glass, middle + off, 0.42, LIGHTS);

  // The parapet, and the piers and gable in the middle of it.
  let from = 0.2;

  for (const u of [...piers, length]) {
    const [l, r] = [from, u - 0.36];

    if (r - l > 1.2 && Math.abs((l + r) / 2 - middle) > 2)
      balusters(wall, [l + 0.1, r - 0.1], [18.5, 19.55]);

    from = u + 0.36;
  }

  b.use(TRIM);

  for (const u of piers)
    if (Math.abs(u - middle) > 3.6)
      wall.block(around(u, 0.36), [17.5, 20.7], 0.25, -0.5);

  for (const side of [-1, 1]) chimney(wall, middle + side * 2.35, [17.5, 21.4]);

  wall.block(around(middle, 1.9), [17.5, 20.2], 0.16, -0.4);
  pediment(wall, middle, 1.95, [20.1, 21.35], 0.4);
}

// ---- The arcade's front on Lambton Quay

/** Four storeys, the ends and middle of the top one under gables. */
function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const singles = [7.4, 10.55, 13.15, 15.7, 18.8];
  const triples = [2.85, 23.2];

  clad(
    wall,
    [
      [1.2, 1.75],
      [2.35, 3.35],
      [3.95, 4.5],
      [6.95, 7.85],
      [10.05, 11.15],
      [12.65, 13.65],
      [15.25, 16.15],
      [18.25, 19.25],
      [21.55, 22.2],
      [22.65, 23.85],
      [24.3, 24.95],
    ],
    [
      [7.93, 10.53],
      [12.83, 15.13],
    ],
    [6.9, 20.2]
  );
  patch(wall, [0, length], [21.2, 22.9], 0.02);

  for (const u of [2, 3.5, 7.3, 10.5, 13.1, 15.7, 18.9, 22.4, 24])
    round(wall, glass, u, 0.5, [17.65, 19.75]);

  b.use(TRIM);

  for (const u of [0.45, 5.3, 8.95, 17.25, 20.85, length - 0.45]) {
    pilaster(wall, u, 0.42, 7.2, [15.6], 0.24);
    b.use(TRIM);
    wall.block(around(u, 0.34), [16.7, 20.2], 0.2, 0, "upright");
  }

  for (const u of [11.8, 14.4])
    for (const off of [-0.2, 0.2])
      post(wall, [u + off, 0.12], [16.7, 20.2], 0.12);

  // The upper windows' frames, and the lower ones' columns and hoods.
  for (const u of singles) {
    b.use(TRIM);

    for (const side of [-1, 1])
      patch(wall, around(u + side * 0.68, 0.15), [12.6, 15.25], 0.14);

    wall.block(around(u, 0.86), [15.2, 15.45], 0.22);
    hood(wall, u, 0.52, [7.95, 10.5], u === 13.15 ? "bow" : "gable", 0.7);
  }

  for (const u of triples) {
    hood(wall, u, 0.5, [7.95, 10.5], "bow", 0.85);
    b.use(TRIM);
    wall.block(around(u, 2), [10.55, 10.8], 0.34);

    for (const side of [-1, 1]) {
      post(wall, [u + side * 1.84, 0.14], [8.05, 10.5], 0.11);

      for (const at of [0.78, 1.84])
        patch(wall, around(u + side * at, 0.14), [12.6, 15.25], 0.14);
    }

    wall.block(around(u, 2), [15.2, 15.45], 0.22);
    balusters(wall, around(u, 0.8), [6.9, 7.8], 0.14);
  }

  b.use(TRIM);

  const whole: Span = [-0.1, length];

  wall.moulding(whole, [
    [0, 6.4],
    [0.35, 6.6],
    [0.35, 6.85],
    [0, 6.95],
  ]);
  wall.moulding(whole, [
    [0, 12.1],
    [0.12, 12.15],
    [0.12, 12.4],
    [0, 12.45],
  ]);
  wall.moulding(whole, [
    [0, 15.55],
    [0.16, 15.6],
    [0.16, 16],
    [0.75, 16.25],
    [0.8, 16.55],
    [0, 16.7],
  ]);
  wall.moulding(whole, [
    [0, 20.15],
    [0.16, 20.2],
    [0.16, 20.55],
    [0.75, 20.8],
    [0.8, 21.1],
    [0, 21.25],
  ]);

  brackets(wall, [0.4, length - 0.4], [20.53, 20.83], 0.55, 1.9);

  pediment(wall, 2.75, 2.2, [21.2, 22.35], 0.7);
  pediment(wall, 23.2, 2.2, [21.2, 22.35], 0.7);
  pediment(wall, 13.1, 4.1, [21.2, 23], 0.7);
  b.use(TRIM);
  wall.block(around(13.1, 0.95), [22.5, 24.3], 0.3, -0.5);
  wall.block(around(13.1, 1.15), [24.3, 24.55], 0.42, -0.6, "all");
  balusters(wall, [5.1, 8.8], [21.4, 22.5]);
  balusters(wall, [17.4, 20.9], [21.4, 22.5]);

  // The way in and the shops, under the canopy.
  for (const [u, half] of [
    [2.3, 0.95],
    [4.9, 0.95],
    [7.6, 0.95],
    [18.6, 0.95],
    [21.3, 0.95],
    [24, 0.95],
  ])
    wall.glaze(
      glass,
      { u: around(u, half), y: [0.6, 3.6] },
      { v: 0.08, across: 2, rise: 2.4, lit: 0.9, glow: 0xb0 }
    );

  for (const off of [-1.75, 0, 1.75])
    round(wall, glass, 13.1 + off, 0.7, [3.9, 4.9], { v: 0.06, lit: 1 });

  wall.glaze(
    glass,
    { u: [10.4, 15.8], y: [0.35, 3.5] },
    { v: 0.08, across: 6, rise: 2.5, lit: 1, glow: 0xd0 }
  );
}

/** The narrow front beside the bank on Hunter Street. */
function narrow(wall: Elevation) {
  const { b, length } = wall;

  b.use(TRIM);

  for (const u of [1.45, 3.7, 7.3, 9.5])
    wall.block(around(u, 0.42), [DOWN, 15.6], 0.22, 0, "upright");

  for (const [y, v] of [
    [15.6, 0.6],
    [10.6, 0.35],
    [6.4, 0.45],
  ])
    wall.moulding(
      [0, length],
      [
        [0, y],
        [v * 0.5, y + 0.08],
        [v, y + 0.36],
        [v, y + 0.5],
        [0, y + 0.58],
      ]
    );
}

export const oldBankArcade: Civic = {
  id: "oldBankArcade",
  name: "Old Bank Arcade",
  osm: 1151074850,
  site: [1748739.3, 5427978.1, 1.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const wedge: Place[] = [
      [-16.68, -14.36],
      [-1.65, 25.18],
      [-0.86, 26.3],
      [2.61, 26.18],
      [3.12, 25.5],
      [19.3, -10.64],
    ];

    const corner: Place[] = [
      [19.26, -11.01],
      [29.77, -34.74],
      [12.62, -42.6],
    ];

    b.use(TRIM);
    sweep(b, wedge, ENTABLATURE);
    sweep(b, wedge, SILL_BAND);
    sweep(b, wedge, BASE_CORNICE);

    for (const outline of [BANK_CORNICE, BANK_SILLS, BANK_BASE])
      sweep(b, corner, outline);

    const lambton = new Elevation(b, wedge[0], wedge[1]);
    const customhouse = new Elevation(b, wedge[4], wedge[5]);

    flank(lambton, glass, {
      windows: [2.27, 6.62, 11.12, 15.67, 20.17, 24.67, 29.22, 33.72, 39.57],
      low: [2.5, 6.67, 11.1, 15.57, 20.52, 25.17, 29.92, 33.67, 39.57],
      ends: [39.57, 2.6],
      piers: [5.6, 9.7, 14.2, 18.7, 23.2, 27.9, 32.3, 36.4],
      way: 1,
    });

    flank(customhouse, glass, {
      windows: [2.9, 8.85, 13.4, 17.8, 22.3, 26.8, 31.3, 36.8],
      low: [2.9, 8.85, 13.4, 17.8, 22.3, 26.8, 31.3, 36.8],
      ends: [2.9, 36.7],
      piers: [6.2, 10.8, 15.2, 19.7, 24.2, 28.7, 33.5],
      way: -1,
    });

    prow(b, glass);

    bank(new Elevation(b, corner[0], corner[1]), glass, {
      bays: [1.95, 5.35, 8.75, 17.55, 20.75, 23.95],
      piers: [0.3, 3.6, 7.05, 10.4, 11.05, 15.25, 15.9, 19.2, 22.4, 25.6],
      middle: 13.15,
      below: [1.95, 5.5, 8.95, 17.65, 20.85, 23.9],
      first: "gable",
      entry: true,
    });

    bank(new Elevation(b, corner[1], corner[2]), glass, {
      bays: [2.3, 5.6, 14.3, 17.55],
      piers: [0.35, 4, 7.1, 7.75, 12.15, 12.8, 16, 18.6],
      middle: 9.95,
      below: [2.3, 5.65, 9.05, 10.85, 14.35, 17.7],
      first: "gable",
      entry: false,
    });

    front(new Elevation(b, [-25.46, -40.06], [-16.85, -15.21]), glass);
    narrow(new Elevation(b, [12.77, -43.05], [2.91, -47.52]));

    return { solid: b.build(), glass: glass.build() };
  },
};

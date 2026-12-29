import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { barges } from "./chapelParts";
import { course } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { bayed, facing } from "./teAroParts";
import type { Civic } from "./types";

// McGavin House at 200 Willis Street, the house and surgery that William
// Turnbull drew for a doctor in 1907: brick under rough white plaster, black
// timbers over that, and a turret like a pepper pot on the corner of Ghuznee
// Street.
//
// All of it is modelled, as the council's block has its gables but no turret
// to speak of. Its plan and roofs are from that block and its photos of 2022,
// the timbers and windows from photos on Heritage New Zealand's list and on
// Wikimedia Commons, and the tall chimneys and red tiles from one taken since
// they were put back in 2021. It's 0.35 m lower than the block, whose ground
// is drawn lower than it is.
//
// Guessed: the back, which is a metre from the house next door, and the yard's
// side of the low wing.

const WHITE = 0xc0c0c0;
const TIMBER = 0x444444;
const FRAME = 0x464646;
const BRICK = 0x686868;
const TILE = 0x646464;
const COURSE = 0x505050;
const RIDGE = 0x585858;
const STACK = 0xbababa;
const POT = 0x6c6c6c;
const LEAD = 0x545454;

/** Ghuznee Street and Willis Street. */
const GHUZNEE: Place = [0.408, -0.913];
const WILLIS: Place = [0.913, 0.408];

/** `s` towards Willis Street from the site's middle, and `t` towards Ghuznee. */
const on = (s: number, t: number): Place => [
  s * WILLIS[0] + t * GHUZNEE[0],
  s * WILLIS[1] + t * GHUZNEE[1],
];

const at = (s: number, t: number, y: number): Vec => {
  const [x, z] = on(s, t);

  return [x, y, z];
};

const LOW = -2.2;
const PLINTH = 0.45;
const FLOOR = 3.72;
const EAVE = 6.66;
const PEAK = 9.6;
const PITCH = 0.985;

/** The faces of the ground floor's walls, and of the timbers that overhang. */
const FRONT = 3.75;
const SIDE = 7.05;
const HANG = 0.2;

/** Its ends along Ghuznee Street, counted to the right from the street. */
const GABLES: { span: Span; middle: number }[] = [
  { span: [-4.7, 0.82], middle: -1.95 },
  { span: [3.7, 9.08], middle: 6.4 },
];

const SHEET = {
  paint: TILE,
  line: COURSE,
  courses: 0.26,
  under: 0x505050,
  thick: 0.12,
};

/** Plaster between black timbers: studs at even steps, and rails across them. */
function timbered(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    v = 0,
    every = 0.46,
    rails = [],
    holes = [],
    top,
    wide = 0.075,
  }: {
    v?: number;
    every?: number;
    rails?: readonly number[];
    holes?: readonly Opening[];
    /** How high it goes at each place, under a gable. */
    top?: (u: number) => number;
    wide?: number;
  }
) {
  const { b } = e;
  const height = top ?? (() => high);
  b.use(WHITE);

  if (top) {
    // Up to the eaves as a wall, and then a triangle.
    const middle = (l + r) / 2;
    e.face(
      [
        [l, low, v],
        [r, low, v],
        [r, height(r), v],
        [middle, height(middle), v],
        [l, height(l), v],
      ],
      [0, 0, 1]
    );
  } else patch(e, [l, r], [low, high], v);

  b.use(TIMBER);

  const n = Math.round((r - l) / every);

  for (let i = 0; i <= n; i++) {
    const u = Math.min(Math.max(l + ((r - l) * i) / n, l + wide), r - wide);

    const cuts = holes
      .filter((hole) => hole.u[0] < u + 0.05 && hole.u[1] > u - 0.05)
      .toSorted((p, q) => p.y[0] - q.y[0]);

    let from = low;

    for (const [to, next] of [
      ...cuts.map((hole) => hole.y),
      [height(u), height(u)] as const,
    ]) {
      if (to - from > 0.08)
        e.block(around(u, wide), [from, to], v + 0.045, v, "upright");

      from = Math.max(from, next);
    }
  }

  for (const y of rails) {
    // As far as the gable lets it.
    let [from, to] = [l, r];

    if (top) {
      const middle = (l + r) / 2;
      const half = Math.max((height(middle) - y) / PITCH, 0);
      from = Math.max(l, middle - half);
      to = Math.min(r, middle + half);
    }

    const cuts = holes
      .filter((hole) => hole.y[0] < y && hole.y[1] > y)
      .map((hole) => hole.u)
      .toSorted((p, q) => p[0] - q[0]);

    for (const [stop, next] of [...cuts, [to, to] as const]) {
      if (stop - from > 0.05)
        e.moulding(
          [from, stop],
          [
            [v, y - 0.08],
            [v + 0.055, y - 0.08],
            [v + 0.055, y + 0.08],
            [v, y + 0.08],
          ],
          false
        );

      from = Math.max(from, next);
    }
  }
}

/** The beam that the upper floor stands on, over the ends of its joists. */
function jetty(e: Elevation, [l, r]: Span) {
  const { b } = e;
  b.use(TIMBER);
  e.moulding(
    [l, r],
    [
      [-0.05, FLOOR - 0.02],
      [HANG + 0.05, FLOOR - 0.02],
      [HANG + 0.08, FLOOR + 0.1],
      [HANG + 0.05, FLOOR + 0.24],
      [HANG, FLOOR + 0.24],
    ]
  );
  b.use(WHITE);

  const n = Math.max(1, Math.round((r - l) / 0.86));

  for (let i = 0; i < n; i++)
    e.block(
      around(l + ((r - l) * (i + 0.5)) / n, 0.15),
      [FLOOR - 0.2, FLOOR - 0.02],
      HANG + 0.03,
      0,
      "hung"
    );
}

/** A window of small leaded panes in a black frame, on a face `v` m out. */
function leaded(
  e: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y }: Opening,
  v: number,
  {
    across,
    rails = [],
    paint = FRAME,
    seed,
  }: {
    across: number;
    rails?: readonly number[];
    paint?: number;
    seed: number;
  }
) {
  e.b.use(paint);
  e.surround({ u: [l, r], y }, 0.07, v + 0.07, v);
  e.block([l - 0.12, r + 0.12], [y[0] - 0.09, y[0]], v + 0.13, v);

  bayed(e.b, glass, [e.place(l, v + 0.06), e.place(r, v + 0.06)], y, {
    paint,
    across,
    rails,
    panes: [3, Math.round((y[1] - y[0]) / 0.3)],
    half: 0.035,
    seed,
  });
}

/** A gable over the street, with a barge board and a finial. */
function gable(
  e: Elevation,
  middle: number,
  {
    top = PEAK,
    reach = 2.98,
    out,
  }: { top?: number; reach?: number; out: number }
) {
  const { b } = e;

  barges(
    e,
    { middle, top, pitch: PITCH, reach, out },
    { wide: 0.24, paint: TIMBER, edge: RIDGE, back: out - 0.12 }
  );
  b.use(TIMBER);
  e.block(
    around(middle, 0.07),
    [top - 0.62, top + 0.34],
    out + 0.09,
    out - 0.04
  );
  e.block(around(middle, 0.1), [top + 0.14, top + 0.2], out + 0.12, out - 0.07);

  // The struts that hold the boards off the wall.
  for (const side of [-1, 1])
    for (const share of [0.38, 0.82]) {
      const u = middle + side * reach * share;
      const y = top - reach * share * PITCH - 0.3;
      e.block(around(u, 0.05), [y - 0.06, y + 0.08], out, out - 0.5);
    }
}

/** An archway with bricks round it, and the door that's back inside. */
function archway(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  foot: number,
  seed: number
) {
  const { b } = e;
  const [l, r] = hole.u;
  const [, top] = hole.y;
  const line = head(hole);
  const spring = line[0][1];
  const deep = -0.75;

  b.use(BRICK);
  e.band(line, 0.27, 0.035, 0);
  const n = Math.round((spring - foot) / 0.27);

  for (let i = 0; i < n; i++) {
    const y: Span = [
      foot + ((spring - foot) * i) / n,
      foot + ((spring - foot) * (i + 1)) / n,
    ];

    const wide = i % 2 ? 0.26 : 0.4;
    e.block([l - wide, l], y, 0.035, 0, "upright");
    e.block([r, r + wide], y, 0.035, 0, "upright");
  }

  // Its step, and the door in the dark behind it.
  b.use(0x7c7c7c);
  e.block([l, r], [LOW, foot + 0.16], 0.04, deep);
  e.block([l, r], [foot + 0.16, foot + 0.32], -0.3, deep);
  b.use(0x404040, 0x181818);
  patch(e, [l, r], [foot, top], deep + 0.01);
  b.use(0x4c4c4c);
  const middle = (l + r) / 2;
  e.block(around(middle, 0.45), [foot + 0.32, foot + 2.36], deep + 0.07, deep);

  for (const [p, q] of [
    [0.1, 0.44],
    [0.5, 0.94],
  ])
    for (const side of [-0.21, 0.21]) {
      b.use(0x5a5a5a);
      patch(
        e,
        around(middle + side, 0.15),
        [foot + 0.32 + p * 2, foot + 0.32 + q * 2],
        deep + 0.076
      );
    }

  // A lantern hung in the arch, and the light over the door.
  e.glaze(
    glass,
    { u: around(middle, 0.42), y: [foot + 2.42, Math.min(foot + 2.75, top)] },
    { v: deep + 0.1, across: 1, lit: 1, glow: 0xa0, seed }
  );
}

/** The ground floor on Ghuznee Street. */
function below(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const doors: Opening[] = [
    { u: [-1.46, 0.04], y: [-0.55, 3.3], rise: 0.62 },
    { u: [4.4, 5.48], y: [-0.2, 3.25], rise: 0.5 },
  ];

  b.use(WHITE);

  for (const [span, holes] of [
    [[-4.7, -1.9], []],
    [[-1.9, 0.5], [doors[0]]],
    [[0.5, 3.95], []],
    [[3.95, 5.95], [doors[1]]],
    [[5.95, 9.08], []],
  ] satisfies [Span, Opening[]][])
    e.skin(span, [PLINTH, FLOOR + 0.05], 0, holes, -0.75);

  // Brick below the plaster, down to the footpath.
  b.use(BRICK);

  for (const [l, r] of [
    [-4.7, -1.46],
    [0.04, 4.4],
    [5.48, 9.08],
  ] satisfies Span[])
    e.block([l, r], [LOW, PLINTH], 0.05, -0.75);
  b.use(0x545454);

  for (const y of [-0.45, -0.15, 0.15])
    for (const [l, r] of [
      [-4.7, -1.46],
      [0.04, 4.4],
      [5.48, 9.08],
    ] satisfies Span[])
      patch(e, [l, r], [y, y + 0.02], 0.056);

  archway(e, glass, doors[0], -0.42, 2);
  archway(e, glass, doors[1], -0.05, 5);

  leaded(e, glass, { u: [1.5, 2.86], y: [1.5, 3.42] }, 0, {
    across: 2,
    rails: [2.62],
    seed: 11,
  });
  leaded(e, glass, { u: [6.62, 7.98], y: [1.5, 3.42] }, 0, {
    across: 2,
    rails: [2.62],
    paint: 0xb0b0b0,
    seed: 14,
  });
}

/** The timbered floor over it: two gables, and the wall between them. */
function above(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const oriel: Opening = { u: [-1.82, 0.46], y: [5.02, 6.62] };
  const middle: Opening = { u: [1.42, 3.02], y: [5.2, 6.4] };

  const pair: Opening[] = [
    { u: [4.95, 6.02], y: [5.2, 6.32] },
    { u: [6.8, 7.87], y: [5.2, 6.32] },
  ];

  const under = (peak: number) => (u: number) =>
    PEAK - 0.12 - Math.abs(u - peak) * PITCH;

  for (const [{ span, middle: peak }, holes] of [
    [GABLES[0], [oriel]],
    [GABLES[1], pair],
  ] as const) {
    timbered(e, span, [FLOOR + 0.2, PEAK], {
      v: HANG,
      rails: [5.12, 7.22],
      holes,
      top: under(peak),
    });
    gable(e, peak, { out: 0.62 });
    jetty(e, span);
  }

  timbered(e, [0.82, 3.7], [FLOOR + 0.2, EAVE], {
    v: 0.12,
    rails: [5.12],
    holes: [middle],
  });
  jetty(e, [0.82, 3.7]);
  leaded(e, glass, middle, 0.12, { across: 3, seed: 21 });

  for (const [i, hole] of pair.entries())
    leaded(e, glass, hole, HANG, { across: 2, seed: 23 + i });

  // The bay that hangs off the first gable.
  const [l, r] = oriel.u;

  const bay = [
    [l, HANG],
    [l + 0.36, HANG + 0.42],
    [r - 0.36, HANG + 0.42],
    [r, HANG],
  ].map(([u, v]) => e.place(u, v));

  bayed(b, glass, bay, oriel.y, {
    paint: FRAME,
    across: [1, 3, 1],
    panes: [3, 5],
    half: 0.04,
    seed: 31,
  });
  b.use(TIMBER);
  course(b, bay, [
    [-0.4, 4.84],
    [0.02, 4.92],
    [0.08, 4.94],
    [0.08, 5.02],
    [0, 5.03],
  ]);
  course(b, bay, [
    [0, 6.6],
    [0.1, 6.62],
    [0.1, 6.74],
    [-0.45, 6.92],
  ]);

  // Rainwater from the valleys beside the gables.
  for (const [u, foot] of [
    [3.62, 0.2],
    [-4.8, -0.9],
  ]) {
    b.use(0x4c4c4c);
    b.sides = 5;
    b.cylinder(e.at([u, foot, 0.32]), e.at([u, 6.05, 0.32]), 0.05);
    b.sides = 8;
    e.block(around(u, 0.17), [6.02, 6.36], 0.5, 0.1);
  }
}

/** Willis Street: a gable with a bay in it, and what was once a balcony. */
function willis(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, WILLIS, SIDE);
  const span: Span = [-6.52, -1.05];
  const middle = -3.8;

  const window: Opening = { u: [-4.85, -2.75], y: [1.5, 3.4] };
  const oriel: Opening = { u: [-5.2, -2.4], y: [4.95, 6.7] };

  b.use(WHITE);
  patch(e, [-6.9, -1.05], [PLINTH, FLOOR + 0.05], 0);
  patch(e, [-6.9, span[0]], [FLOOR, EAVE], 0);
  b.use(BRICK);
  e.block([-6.9, -1.05], [LOW, PLINTH], 0.05, 0);
  leaded(e, glass, window, 0, { across: 3, rails: [2.75], seed: 41 });

  timbered(e, span, [FLOOR + 0.2, PEAK], {
    v: HANG,
    rails: [5.12, 7.22],
    holes: [oriel],
    top: (u) => PEAK - 0.12 - Math.abs(u - middle) * PITCH,
  });
  jetty(e, span);
  gable(e, middle, { out: 0.62, top: PEAK + 0.04 });

  // The bay goes down as far as the beam, with timbers on it too.
  const [l, r] = oriel.u;

  const bay = [
    [l, HANG],
    [l + 0.5, HANG + 0.4],
    [r - 0.5, HANG + 0.4],
    [r, HANG],
  ].map(([u, v]) => e.place(u, v));

  bayed(b, glass, bay, oriel.y, {
    paint: FRAME,
    across: [1, 3, 1],
    rails: [6.1],
    panes: [3, 6],
    half: 0.045,
    seed: 44,
  });

  for (let i = 1; i < bay.length; i++) {
    const face = new Elevation(b, bay[i - 1], bay[i]);
    timbered(face, [0, face.length], [3.8, 4.95], { every: 0.44 });
  }

  b.use(TIMBER);
  course(b, bay, [
    [0, 3.7],
    [0.06, 3.72],
    [0.06, 3.88],
    [0, 3.9],
  ]);
  course(b, bay, [
    [0, 4.86],
    [0.08, 4.88],
    [0.08, 4.98],
    [0, 5],
  ]);
  course(b, bay, [
    [0, 6.68],
    [0.09, 6.7],
    [0.09, 6.84],
    [-0.45, 7.1],
  ]);

  // Back beside it, the wall that filled a balcony in.
  const inner = facing(b, WILLIS, 6.76);
  const wall: Span = [-1.05, 1.5];
  b.use(WHITE);
  patch(inner, wall, [PLINTH, EAVE], 0);
  b.use(BRICK);
  inner.block(wall, [LOW, PLINTH], 0.05, 0);
  b.use(TIMBER);
  inner.block(wall, [FLOOR - 0.12, FLOOR + 0.26], 0.14, 0);
  inner.block(wall, [6.24, 6.42], 0.1, 0);
  inner.block([-1.05, -0.88], [FLOOR + 0.26, 6.24], 0.08, 0, "upright");
  b.use(0xb0b0b0);
  patch(inner, [-0.88, 1.3], [FLOOR + 0.26, 6.24], 0.02);
  leaded(inner, glass, { u: [0.22, 0.88], y: [1.42, 3.3] }, 0, {
    across: 1,
    rails: [2.6],
    seed: 47,
  });

  // The end of the gable's overhang.
  b.use(WHITE);
  b.quad(
    at(3, -3, 4),
    at(SIDE + HANG, -1.05, FLOOR),
    at(6.7, -1.05, FLOOR),
    at(6.7, -1.05, EAVE + 0.1),
    at(SIDE + HANG, -1.05, EAVE + 0.1)
  );
  b.quad(
    at(3, -3, 2),
    at(SIDE, -1.05, LOW),
    at(6.7, -1.05, LOW),
    at(6.7, -1.05, FLOOR),
    at(SIDE, -1.05, FLOOR)
  );
}

const HUB: Place = [5.52, 2.45];

/** Eight corners round the turret, `apart` from its middle to each face. */
const ring = (apart: number, from = 0, to = 7): Place[] =>
  Array.from({ length: to - from + 1 }, (_, i) => {
    // From the face to the south, round by the streets to the north.
    const angle = Math.PI * (-0.625 + (i + from) * 0.25);
    const radius = apart / Math.cos(Math.PI / 8);

    return on(
      HUB[0] + Math.cos(angle) * radius,
      HUB[1] + Math.sin(angle) * radius
    );
  });

/** What goes right round it, from [out from its middle, up]s. */
function turned(b: ModelBuilder, outline: readonly Span[]) {
  b.loft(
    outline.map(([apart, y]) => ring(apart).map(([x, z]): Vec => [x, y, z])),
    { caps: false }
  );
}

function turret(b: ModelBuilder, glass: PaneBuilder) {
  const wide = 1.3;
  /** Its faces that are clear of the house. */
  const seen = ring(wide, 1, 5);

  b.use(BRICK);
  turned(b, [
    [wide + 0.06, LOW],
    [wide + 0.06, PLINTH],
    [wide, PLINTH + 0.02],
  ]);
  b.use(WHITE);
  turned(b, [
    [wide, PLINTH],
    [wide, 1.42],
  ]);

  // Solid behind its glass, for what shows between the frames.
  b.use(0x3c3c3c);
  turned(b, [
    [wide - 0.12, 1.4],
    [wide - 0.12, 6.4],
  ]);

  for (const [y, rails, seed] of [
    [[1.48, 3.5], [2.7], 51],
    [[4.98, 6.32], [], 57],
  ] satisfies [Span, number[], number][])
    bayed(b, glass, seen, y, {
      paint: FRAME,
      across: 2,
      rails,
      panes: [2, Math.round((y[1] - y[0]) / 0.32)],
      half: 0.055,
      lit: 0.8,
      seed,
    });

  b.use(TIMBER);

  for (const outline of [
    [
      [wide, 1.36],
      [wide + 0.12, 1.38],
      [wide + 0.12, 1.46],
      [wide, 1.5],
    ],
    [
      [wide, 3.46],
      [wide + 0.08, 3.5],
      [wide + 0.08, 3.86],
      [wide + 0.16, 3.94],
      [wide + 0.16, 4.02],
      [wide, 4.06],
    ],
    [
      [wide, 4.86],
      [wide + 0.08, 4.88],
      [wide + 0.08, 4.96],
      [wide, 5],
    ],
    [
      [wide, 6.28],
      [wide + 0.06, 6.3],
      [wide + 0.3, 6.4],
      [wide + 0.34, 6.52],
      [wide + 0.2, 6.56],
    ],
  ] satisfies Span[][])
    turned(b, outline);

  // Short timbers under its upper windows.
  for (let i = 1; i < seen.length; i++) {
    const face = new Elevation(b, seen[i - 1], seen[i]);
    timbered(face, [0, face.length], [4.02, 4.9], { every: 0.36, wide: 0.06 });
  }

  // A skirt of tiles, the open stage with its curved braces, and the pot.
  b.use(TILE);
  turned(b, [
    [wide + 0.3, 6.54],
    [1.24, 6.9],
    [1.12, 7.2],
  ]);
  b.use(WHITE);
  turned(b, [
    [1.02, 7.18],
    [1.02, 8.2],
  ]);
  b.use(TIMBER);
  turned(b, [
    [1.02, 7.14],
    [1.12, 7.16],
    [1.12, 7.28],
    [1.02, 7.3],
  ]);
  turned(b, [
    [1.02, 8.02],
    [1.1, 8.04],
    [1.3, 8.14],
    [1.44, 8.2],
  ]);
  braces(b);

  const pot: Span[] = [
    [1.46, 8.18],
    [1.24, 8.42],
    [1.05, 8.74],
    [0.9, 9.14],
    [0.78, 9.6],
    [0.68, 10.12],
  ];

  b.use(TILE);
  turned(b, pot);
  b.use(COURSE);

  for (let i = 1; i < 9; i++) {
    const y = 8.18 + i * 0.215;
    const k = pot.findIndex((p) => p[1] > y);
    const [p, q] = [pot[k - 1], pot[k]];
    const wide = p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]);
    turned(b, [
      [wide + 0.012, y - 0.014],
      [wide + 0.012, y + 0.014],
    ]);
  }

  b.use(LEAD);
  turned(b, [
    [0.68, 10.06],
    [0.76, 10.08],
    [0.76, 10.18],
    [0.62, 10.24],
    [0.58, 10.42],
    [0.42, 10.6],
    [0.16, 10.7],
    [0.02, 10.72],
  ]);

  vane(b);
}

/** Four curved pieces in each of its panels, that leave a diamond of white. */
function braces(b: ModelBuilder) {
  const corners = ring(1.035);
  b.use(TIMBER);

  for (let i = 0; i < 8; i++) {
    const face = new Elevation(b, corners[i], corners[(i + 1) % 8]);
    const wide = face.length;
    const [low, high] = [7.28, 8.04];

    for (const u of [0.04, wide - 0.04])
      face.block(around(u, 0.05), [low, high], 0.04, 0, "upright");

    for (const [u, y, su, sy] of [
      [0, low, 1, 1],
      [wide, low, -1, 1],
      [wide, high, -1, -1],
      [0, high, 1, -1],
    ]) {
      // A quarter of a ring round the panel's corner.
      const half = wide * 0.5;

      const line = [0, 0.34, 0.67, 1].map((t): Span => {
        const angle = (t * Math.PI) / 2;

        return [
          u + su * Math.cos(angle) * half,
          y + sy * Math.sin(angle) * 0.38,
        ];
      });

      for (let k = 1; k < line.length; k++) {
        const [p, q] = [line[k - 1], line[k]];

        const inner = [q, p].map(([m, n]): Span => [
          u + (m - u) * 0.76,
          y + (n - y) * 0.76,
        ]);

        face.face(
          [p, q, ...inner].map(([m, n]) => [m, n, 0.03] as const),
          [0, 0, 1]
        );
      }
    }
  }
}

/** The weathervane on the turret. */
function vane(b: ModelBuilder) {
  const [x, z] = on(...HUB);
  b.use(0x484848);
  b.sides = 5;
  b.cylinder([x, 10.66, z], [x, 12.1, z], 0.03);

  for (const [dx, dz] of [
    [0.26, 0],
    [0, 0.26],
  ])
    b.cylinder([x - dx, 11.35, z - dz], [x + dx, 11.35, z + dz], 0.018);
  b.cylinder([x - 0.34, 11.75, z - 0.14], [x + 0.34, 11.75, z + 0.14], 0.018);
  b.sides = 8;
  b.slab(
    [
      [x - 0.36, 11.62, z - 0.148],
      [x - 0.08, 11.7, z - 0.033],
      [x - 0.08, 11.8, z - 0.033],
      [x - 0.36, 11.94, z - 0.148],
    ],
    [0.01, 0, -0.02]
  );
}

/** A tall plastered chimney whose head flares out, with its pots. */
function stack(
  b: ModelBuilder,
  [s, t]: Place,
  [across, deep]: Span,
  [low, high]: Span,
  pots: number
) {
  const square = (more: number, y: number): Vec[] =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([m, n]) => at(s + m * (across + more), t + n * (deep + more), y));

  b.use(STACK);
  b.loft([square(0, low), square(0, high - 0.5)], { caps: false });
  b.loft(
    [
      square(0.05, high - 0.5),
      square(0.05, high - 0.4),
      square(0.2, high - 0.12),
    ],
    { caps: false }
  );
  b.use(0xc8c8c8);
  b.loft([square(0.24, high - 0.12), square(0.24, high)]);
  b.use(POT);

  for (let i = 0; i < pots; i++) {
    const off = pots > 1 ? (i / (pots - 1) - 0.5) * across * 1.1 : 0;
    b.cylinder(at(s + off, t, high), at(s + off, t, high + 0.5), 0.13);
  }
}

/** Two long ridges side by side, and the gables that run into them. */
function roofs(b: ModelBuilder) {
  const west = -9.32;
  const street = SIDE + 0.62;
  const long = { t: -3.8, y: PEAK + 0.05 };
  const near = { t: 1.15, y: PEAK - 0.1 };
  const valley = { t: -1.15, y: 7.35 };
  const eave = FRONT + 0.42;

  const pieces: Vec[][] = [
    // The one from Willis Street right through to the back.
    [
      at(street, long.t, long.y),
      at(west, long.t, long.y),
      at(west, -7.1, 6.55),
      at(street, -7.1, 6.55),
    ],
    [
      at(SIDE - 0.3, long.t, long.y),
      at(west, long.t, long.y),
      at(west, valley.t, valley.y),
      at(SIDE - 0.3, valley.t, valley.y),
    ],
    [
      at(street, long.t, long.y),
      at(SIDE - 0.35, long.t, long.y),
      at(SIDE - 0.35, -0.82, EAVE + 0.04),
      at(street, -0.82, EAVE + 0.04),
    ],
    // The one behind the gables on Ghuznee Street.
    [
      at(1.95, near.t, near.y),
      at(west, near.t, near.y),
      at(west, eave, 6.62),
      at(1.95, eave, 6.62),
    ],
    [
      at(1.95, near.t, near.y),
      at(west, near.t, near.y),
      at(west, valley.t, valley.y),
      at(1.95, valley.t, valley.y),
    ],
    // Down from the first gable's ridge to the wall by the turret.
    [
      at(1.95, long.t + 0.4, PEAK),
      at(1.95, 1.7, PEAK),
      at(7.05, 1.7, 6.5),
      at(7.05, -1.2, 6.5),
    ],
  ];

  for (const piece of pieces) roof(b, piece, SHEET);

  for (const { middle } of GABLES) {
    const s = -middle;
    const back = middle < 0 ? long.t + 0.4 : near.t - 0.1;

    for (const way of [-1, 1])
      roof(
        b,
        [
          at(s, FRONT + 0.62, PEAK),
          at(s, back, PEAK),
          at(
            s + way * 2.98,
            middle < 0 && way > 0 ? 2.4 : back,
            PEAK - 2.98 * PITCH
          ),
          at(s + way * 2.98, FRONT + 0.62, PEAK - 2.98 * PITCH),
        ],
        SHEET
      );
  }

  // Ridge tiles.
  b.use(RIDGE);

  for (const [p, q] of [
    [at(street, long.t, long.y), at(west, long.t, long.y)],
    [at(1.95, near.t, near.y), at(west, near.t, near.y)],
    ...GABLES.map(({ middle }) => [
      at(-middle, FRONT + 0.6, PEAK),
      at(-middle, middle < 0 ? long.t : near.t, PEAK),
    ]),
  ]) {
    b.sides = 6;
    b.cylinder(p, q, 0.09);
    b.sides = 8;
  }
}

/** The walls that the streets don't see, and the low wing in the yard. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const back = facing(b, [-GHUZNEE[0], -GHUZNEE[1]], 6.9);
  b.use(WHITE);
  patch(back, [-9.08, SIDE], [LOW, 6.62], 0);
  leaded(back, glass, { u: [0.4, 1.1], y: [2.2, 3.4] }, 0, {
    across: 1,
    seed: 61,
  });

  const west = facing(b, [-WILLIS[0], -WILLIS[1]], 9.08);

  b.use(WHITE);
  patch(west, [-FRONT, 6.9], [LOW, 6.6], 0);

  for (const [middle, top, half] of [
    [-1.15, PEAK - 0.1, 3.4],
    [3.8, PEAK + 0.05, 3.3],
  ])
    west.face(
      [
        [middle - half, 6.55, 0],
        [middle + half, 6.55, 0],
        [middle, top - 0.08, 0],
      ],
      [0, 0, 1]
    );
  leaded(west, glass, { u: [-0.35, 0.35], y: [3.1, 4.55] }, 0, {
    across: 1,
    seed: 63,
  });

  // The wing: a gable's end to the west, and its windows to the yard.
  const [far, near, spine] = [-15.95, -1.85, -4.38];
  const yard = facing(b, GHUZNEE, near);
  b.use(WHITE);
  patch(yard, [9, -far], [LOW, 6.3], 0);

  for (const [i, u] of [10.65, 12.8, 14.9].entries())
    leaded(yard, glass, { u: around(u, 0.62), y: [2.05, 3.5] }, 0, {
      across: 2,
      paint: 0xa8a8a8,
      seed: 65 + i,
    });
  b.use(TIMBER);
  yard.block([9, -far], [5.98, 6.24], 0.1, 0);

  const end = facing(b, [-WILLIS[0], -WILLIS[1]], -far);
  b.use(WHITE);
  end.face(
    [
      [-near, LOW, 0],
      [6.9, LOW, 0],
      [6.9, 6.3, 0],
      [-spine, 8.1, 0],
      [-near, 6.3, 0],
    ],
    [0, 0, 1]
  );
  const rear = facing(b, [-GHUZNEE[0], -GHUZNEE[1]], 6.9);
  patch(rear, [far, -9], [LOW, 6.3], 0);

  for (const edge of [near + 0.3, -7.15])
    roof(
      b,
      [
        at(-8.9, spine, 8.2),
        at(far - 0.2, spine, 8.2),
        at(far - 0.2, edge, 6.2),
        at(-8.9, edge, 6.2),
      ],
      SHEET
    );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = facing(b, GHUZNEE, FRONT);

  below(front, glass);
  above(b, front, glass);
  willis(b, glass);
  turret(b, glass);
  roofs(b);
  behind(b, glass);

  stack(b, [2.75, 3.1], [0.62, 0.42], [7.4, 11.75], 2);
  stack(b, [-3.62, 2.75], [0.55, 0.4], [7.2, 10.75], 2);
  stack(b, [3.45, -6.55], [0.8, 0.5], [LOW, 9.85], 0);
  stack(b, [-8.3, -6.55], [0.8, 0.5], [LOW, 9.85], 0);

  // The wall between the first gable and the turret.
  b.use(WHITE);
  b.quad(
    at(3, 0, 3),
    at(4.7, FRONT + HANG, FLOOR),
    at(4.7, 1, FLOOR),
    at(4.7, 1, 7),
    at(4.7, FRONT + HANG, 7)
  );
  b.quad(
    at(3, 0, 1),
    at(4.7, FRONT, LOW),
    at(4.7, 1, LOW),
    at(4.7, 1, FLOOR),
    at(4.7, FRONT, FLOOR)
  );

  return { solid: b.build(), glass: glass.build() };
}

export const mcGavinHouse: Civic = {
  id: "mc-gavin-house",
  name: "McGavin House",
  osm: 931620020,
  site: [1748428.3, 5427268.2, 16.8],
  instead: "building",
  create,
};

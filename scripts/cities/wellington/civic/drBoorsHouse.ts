import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { boards, strip } from "./chapelParts";
import { course } from "./cubaParts";
import { Elevation, type Span } from "./elevation";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { panelled, roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { sash } from "./shopParts";
import type { Civic } from "./types";

// Dr Boor's house and surgery at 22 The Terrace, 1866: a square house of wide
// boards under a hipped iron roof, tucked beneath the overhang of an office
// tower, with a pair of bay windows over a stone wall and a picket fence.
//
// The front and the corner are off photos on Heritage New Zealand's list by
// Lance Andrewes (2011) and Michal Klajban (2015), with one by Charles Fearnley
// in the city library's collection for the roof. The roofs and the plan are off
// the council's block, and the garden's edge off its aerial photo of 2025.
//
// Guessed: the porch round the side, half hidden by a tree, and the wing's
// roof. Its south and back walls, which face the towers, are blank.

const WALL = 0x9e9e9e;
const JOINT = 0x747474;
const TRIM = 0xb6b6b6;
const SASH = 0x4a4a4a;
const IRON = { paint: 0x929292, line: 0x7e7e7e, ribs: 0.26, under: 0x7a7a7a };
const GUTTER = 0xa8a8a8;
const STONE = 0x6c6c6c;
const MORTAR = 0x505050;
const PICKET = 0x646464;
const EARTH = 0x4c4c4c;

const LONG = 11.96;
const DEEP = 7.8;
const EAVES = 6.72;
const FOOT = -1.6;
const GARDEN = 0.42;

/** `u` north along the front, and `v` out to the street. */
const on = (u: number, v: number): Place => [
  2.186 + u * 0.1694 + v * 0.9855,
  2.894 - u * 0.9855 + v * 0.1694,
];

const at = (u: number, v: number, y: number): Vec => {
  const [x, z] = on(u, v);

  return [x, y, z];
};

/** A window in a wide frame, with its sill. */
const light = (
  e: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  across = 2,
  wide = 0.14
) =>
  sash(
    e,
    glass,
    { u, y },
    { paint: TRIM, frame: SASH, wide, out: 0.09, across, sill: 0, glow: 0x70 }
  );

/** The ledge over a bay, and the flat of its top. */
const LEDGE: Span[] = [
  [0, 3.78],
  [0.07, 3.8],
  [0.09, 3.94],
  [0.2, 3.98],
  [0.24, 4.12],
  [0, 4.2],
];

/** A bay with sloping sides, `out` m deep, from `outer` in to `inner`. */
function bay(
  e: Elevation,
  glass: PaneBuilder,
  outer: Span,
  inner: Span,
  out: number
) {
  const { b } = e;

  const line = [
    e.place(outer[0], 0),
    e.place(inner[0], out),
    e.place(inner[1], out),
    e.place(outer[1], 0),
  ];

  line.slice(1).forEach((q, i) => {
    const face = new Elevation(b, line[i], q);
    const { length } = face;
    b.use(TRIM);
    strip(face, [0, length], [FOOT, 3.9], 0);

    const gap = i === 1 ? 0.21 : 0.27;
    light(
      face,
      glass,
      [gap, length - gap],
      [1.98, 3.62],
      i === 1 ? 2 : 1,
      0.05
    );

    for (const u of [
      [0, 0.12],
      [length - 0.12, length],
    ] satisfies Span[])
      face.block(u, [2, 3.8], 0.05, 0, "upright");
  });

  b.use(TRIM);
  course(b, line, LEDGE);
  b.use(SASH);
  course(b, line, [
    [0, 1.8],
    [0.09, 1.82],
    [0.09, 1.92],
    [0, 1.94],
  ]);
  b.use(IRON.paint);
  e.face(
    [
      [outer[0], 4.2, 0],
      [inner[0], 4.2, out],
      [inner[1], 4.2, out],
      [outer[1], 4.2, 0],
    ],
    [0, 1, 0]
  );
}

function walls(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, on(0, 0), on(LONG, 0));
  const north = new Elevation(b, on(LONG, 0), on(LONG, -DEEP));
  const back = new Elevation(b, on(LONG, -DEEP), on(0, -DEEP));
  const south = new Elevation(b, on(0, -DEEP), on(0, 0));

  for (const e of [front, north, back, south]) {
    const { length } = e;
    b.use(WALL);
    strip(e, [0, length], [FOOT, EAVES], 0);

    if (e !== back)
      boards(e, [0.25, 6.3], () => [0, length], {
        paint: JOINT,
        every: 0.335,
      });

    // A board under the eaves, the eaves' own, and the gutter.
    b.use(TRIM);
    e.block([0, length], [6.42, 6.62], 0.04, 0, "hung");

    for (const u of [0, length - 0.22])
      e.block([u, u + 0.22], [FOOT, 6.5], 0.05, 0, "upright");

    e.moulding(
      [-0.36, length + 0.36],
      [
        [0, 6.6],
        [0.28, 6.6],
      ],
      false
    );
    b.use(GUTTER);
    e.moulding(
      [-0.42, length + 0.42],
      [
        [0.26, 6.58],
        [0.4, 6.58],
        [0.42, 6.75],
        [0.28, 6.78],
      ]
    );
  }

  for (const u of [
    [1.95, 2.88],
    [5.45, 6.35],
    [8.99, 9.98],
  ] satisfies Span[]) {
    light(front, glass, u, [5.16, 6.4]);
    b.use(SASH);
    front.block([u[0] - 0.16, u[1] + 0.16], [5.05, 5.14], 0.14);
  }

  // Its middle, between two pilasters.
  b.use(TRIM);

  for (const u of [4.62, 6.98])
    front.block([u, u + 0.24], [FOOT, 6.5], 0.09, 0, "upright");

  front.block([4.62, 7.22], [4.06, 4.16], 0.15);
  front.block([4.86, 6.98], [3.96, 4.06], 0.1);
  light(front, glass, [5, 6.82], [2.03, 3.84], 4, 0.14);
  b.use(SASH);
  front.block([4.84, 6.98], [1.92, 2.01], 0.13);
  b.use(TRIM);
  strip(front, [4.86, 6.98], [FOOT, 1.92], 0.03);

  bay(front, glass, [1, 3.6], [1.62, 2.98], 0.8);
  bay(front, glass, [8.25, 10.85], [8.87, 10.23], 0.8);

  porch(north, glass);
}

/** The square bay on the side to Bolton Street, and the way in past it. */
function porch(north: Elevation, glass: PaneBuilder) {
  const { b } = north;
  const [l, r, out] = [0.85, 4.25, 1.12];

  const line = [
    north.place(l, 0),
    north.place(l, out),
    north.place(r, out),
    north.place(r, 0),
  ];

  const [east, front, west] = line
    .slice(1)
    .map((q, i) => new Elevation(b, line[i], q));

  b.use(TRIM);

  for (const face of [east, front, west])
    strip(face, [0, face.length], [FOOT, 4], 0);

  for (const u of [
    [0.32, 1.5],
    [1.9, 3.08],
  ] satisfies Span[])
    light(front, glass, u, [0.98, 3.62], 1, 0.06);

  for (const u of [0, 1.6, front.length - 0.2])
    front.block([u, u + 0.2], [FOOT, 3.8], 0.06, 0, "upright");

  // Its door looks out to The Terrace, under a small light.
  panelled(east, [0.2, 0.92], [0.62, 2.74], {
    door: 0x848484,
    panel: 0x747474,
    trim: TRIM,
    wide: 0.05,
  });
  light(east, glass, [0.22, 0.9], [2.86, 3.56], 1, 0.05);
  b.use(0x808080);
  east.block([0, 1.12], [-0.4, 0.6], 0.6, 0);

  b.use(TRIM);
  course(b, line, LEDGE);
  b.use(IRON.paint);
  north.face(
    [
      [l, 4.2, 0],
      [l, 4.2, out],
      [r, 4.2, out],
      [r, 4.2, 0],
    ],
    [0, 1, 0]
  );

  // The gabled hood over the other door.
  const u = 6.15;
  const half = 0.92;
  const [top, low, deep] = [3.95, 3.18, 1.15];

  for (const way of [-1, 1])
    roof(
      b,
      [
        north.at([u + way * half, low, 0]),
        north.at([u + way * half, low, deep]),
        north.at([u, top, deep]),
        north.at([u, top, 0]),
      ],
      { paint: 0x8a8a8a, line: 0x707070, courses: 0.16, thick: 0.05 }
    );

  b.use(TRIM);
  north.band(
    [
      [u - half, low - 0.12],
      [u, top - 0.12],
      [u + half, low - 0.12],
    ],
    0.12,
    deep + 0.03,
    deep - 0.05
  );

  for (const way of [-1, 1]) {
    const post = u + way * (half - 0.16);
    north.block(around(post, 0.05), [0, low], deep - 0.06, deep - 0.16);
    north.block(around(post, 0.05), [0, low], 0.06, 0, "upright");
  }

  north.block(
    [u - half, u + half],
    [low - 0.16, low - 0.06],
    deep,
    deep - 0.08
  );
  panelled(north, [u - 0.45, u + 0.45], [0.45, 2.55], {
    door: 0x5a5a5a,
    panel: 0x686868,
    trim: TRIM,
  });
  b.use(0x808080);
  north.block([u - 0.9, u + 0.9], [-0.4, 0.44], 1.2, 0);
}

/** Two ridges go back from the one along the front, with a gutter between. */
function roofs(b: ModelBuilder) {
  const y = EAVES + 0.03;
  const top = 9.2;
  const [near, far] = [-0.38, LONG + 0.38];
  const [out, rear] = [0.38, -DEEP - 0.38];
  const [south, north] = [2.42, 9.24];
  const [ridge, end] = [-2.6, -6.8];
  const gutter = 5.87;

  for (const corners of [
    [
      at(near, out, y),
      at(far, out, y),
      at(north, ridge, top),
      at(south, ridge, top),
    ],
    [
      at(near, rear, y),
      at(near, out, y),
      at(south, ridge, top),
      at(south, end, top),
    ],
    [
      at(far, out, y),
      at(far, rear, y),
      at(north, end, top),
      at(north, ridge, top),
    ],
    [at(gutter, rear, y), at(near, rear, y), at(south, end, top)],
    [at(far, rear, y), at(gutter, rear, y), at(north, end, top)],
    [at(south, ridge, top), at(north, ridge, top), at(gutter, -4.9, y)],
    [
      at(south, ridge, top),
      at(gutter, -4.9, y),
      at(gutter, rear, y),
      at(south, end, top),
    ],
    [
      at(north, ridge, top),
      at(north, end, top),
      at(gutter, rear, y),
      at(gutter, -4.9, y),
    ],
  ])
    roof(b, corners, IRON);

  // Caps along the ridges and down the hips to the street.
  b.use(0x868686);
  b.sides = 5;

  for (const [p, q] of [
    [at(south, ridge, top), at(north, ridge, top)],
    [at(south, ridge, top), at(south, end, top)],
    [at(north, ridge, top), at(north, end, top)],
    [at(south, ridge, top), at(near, out, y)],
    [at(north, ridge, top), at(far, out, y)],
  ])
    b.cylinder(p, q, 0.075);

  b.sides = 8;
}

/** The low wing to the south, set back, with a bay of its own. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const [l, v, rear] = [-3.8, -1.1, -7.6];
  const [low, high] = [4.3, 6.4];
  const front = new Elevation(b, on(l, v), on(0, v));
  const south = new Elevation(b, on(l, rear), on(l, v));
  const back = new Elevation(b, on(0, rear), on(l, rear));

  for (const e of [front, south, back]) {
    b.use(WALL);
    strip(e, [0, e.length], [FOOT, low], 0);

    if (e !== back)
      boards(e, [0.25, 4.1], () => [0, e.length], {
        paint: JOINT,
        every: 0.335,
      });

    b.use(GUTTER);
    e.moulding(
      [-0.2, e.length + (e === front ? 0 : 0.2)],
      [
        [0, low - 0.12],
        [0.2, low - 0.1],
        [0.22, low + 0.04],
        [0, low + 0.06],
      ]
    );
  }

  roof(
    b,
    [
      at(l - 0.2, rear, low),
      at(l - 0.2, v + 0.2, low),
      at(0, -3.4, high),
      at(0, rear, high),
    ],
    IRON
  );
  roof(
    b,
    [at(l - 0.2, v + 0.2, low), at(0, v + 0.2, low), at(0, -3.4, high)],
    IRON
  );

  // Its bay's ledge is as high as the front's.
  bay(front, glass, [0.45, 3.3], [1.05, 2.45], 0.75);
}

/** The edge of the garden, from the south round into Bolton Street. */
const EDGE: readonly (readonly [place: Place, top: number])[] = [
  [[4.15, 7.4], 0.5],
  [[6.62, -8.6], 0.5],
  [[6.72, -11.2], 0.42],
  [[6.35, -13.2], 0.1],
  [[5.1, -15.4], -0.75],
  [[3.2, -16.7], -0.8],
  [[-3.2, -17.3], -0.35],
];

function garden(b: ModelBuilder) {
  const place = ([x, z]: Place, y: number): Vec => [x, y, z];
  const below: Vec = [3, -20, -5];
  b.use(EARTH);
  b.polygon(below, [
    place(on(-3.8, -1.1), GARDEN),
    place(EDGE[0][0], GARDEN),
    place(EDGE[1][0], GARDEN),
    place(on(LONG, 0), GARDEN),
    place(on(0, -1), GARDEN),
  ]);

  // It drops away at the corner.
  const heart: Vec = [1.6, GARDEN, -11.2];

  const rim = [
    place(on(LONG, 0), GARDEN),
    ...EDGE.slice(1).map(([p, y]) => place(p, Math.min(y - 0.06, GARDEN))),
    place(on(LONG, -DEEP), GARDEN),
  ];

  for (let i = 1; i < rim.length; i++)
    b.triangle(below, heart, rim[i - 1], rim[i]);

  b.triangle(below, heart, rim[rim.length - 1], rim[0]);

  for (let i = 1; i < EDGE.length; i++) {
    const [[p, low], [q, high]] = [EDGE[i - 1], EDGE[i]];
    const e = new Elevation(b, p, q);
    const { length } = e;
    const top = (u: number) => low + ((high - low) * u) / length;
    b.use(STONE);

    for (const [v, way] of [
      [0, 1],
      [-0.3, -1],
    ])
      e.face(
        [
          [0, -2.2, v],
          [length, -2.2, v],
          [length, high, v],
          [0, low, v],
        ],
        [0, 0, way]
      );

    b.use(0x7e7e7e);
    e.face(
      [
        [0, low, -0.3],
        [length, high, -0.3],
        [length, high, 0],
        [0, low, 0],
      ],
      [0, 1, 0]
    );

    // Its courses, and the joints between the stones by the street.
    b.use(MORTAR);

    for (let y = 0.24, row = 0; y > -1.9; y -= 0.26, row++) {
      // As far as the wall's as high as this.
      const end =
        low <= y ? 0 : high >= y ? length : (length * (low - y)) / (low - high);

      const from =
        low >= y ? 0 : high <= y ? length : (length * (y - low)) / (high - low);

      const span: Span = low >= y ? [0, end] : [from, length];

      if (span[1] - span[0] < 0.3) continue;

      strip(e, span, [y - 0.012, y + 0.012], 0.008);

      if (i > 2) continue;

      for (let u = 0.25 + (row % 2) * 0.32; u < span[1]; u += 0.64)
        strip(e, [u - 0.01, u + 0.01], [y - 0.25, y], 0.008);
    }

    // Pickets stand on it.
    const n = Math.round(length / 0.155);
    b.use(PICKET);

    for (let k = 0; k < n; k++) {
      const u = (length * (k + 0.5)) / n;
      const foot = top(u) + 0.03;

      for (const way of [1, -1])
        e.face(
          [
            [u - 0.055, foot, -0.12 + way * 0.01],
            [u + 0.055, foot, -0.12 + way * 0.01],
            [u + 0.055, foot + 0.76, -0.12 + way * 0.01],
            [u, foot + 0.84, -0.12 + way * 0.01],
            [u - 0.055, foot + 0.76, -0.12 + way * 0.01],
          ],
          [0, 0, way]
        );
    }

    for (const up of [0.16, 0.6])
      e.face(
        [
          [0, low + up, -0.15],
          [length, high + up, -0.15],
          [length, high + up + 0.08, -0.15],
          [0, low + up + 0.08, -0.15],
        ],
        [0, 0, -1]
      );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  walls(b, glass);
  roofs(b);
  wing(b, glass);
  garden(b);

  return { solid: b.build(), glass: glass.build() };
}

export const drBoorsHouse: Civic = {
  id: "dr-boors-house",
  name: "Dr Boor’s House",
  osm: 624607126,
  site: [1748672.3, 5428671.8, 14.7],
  instead: "building",
  joined: true,
  // The house's part of a block it shares with the tower over it.
  gone: [
    {
      outline: [
        [-6.1, 5.9],
        [-3.55, -10.9],
        [0.1, -11.3],
        [4.2, -10.7],
        [5.6, -7.2],
        [5.1, -5],
        [4.3, 1.7],
        [3, 3.8],
        [1, 7],
      ],
      high: 9.7,
    },
  ],
  create,
};

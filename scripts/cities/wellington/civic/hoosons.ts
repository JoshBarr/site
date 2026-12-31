import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  awning,
  edged,
  flank,
  girdled,
  grouped,
  lidded,
  splayed,
  SUNK,
} from "./courtenayParts";
import { course, moved, sashes, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { bayed, coursed, wire } from "./teAroParts";
import type { Civic } from "./types";

// Hooson's Building on the corner of Courtenay Place and Tory Street (1922):
// two floors over shops, with splayed bay windows, wreaths and garlands under
// the top ones, and a cornice that steps out round each bay.
//
// It's off Heritage New Zealand's photo (Anika Klee, 2009), Phillip Capper's
// of 2009 and Alixun's street photos (Panoramax, 2025), with its heights off
// the council's textured survey of 2022. The council's block and its
// verandah's slab are behind it.
//
// Guessed: the shop fronts at its Tory Street end, and the garlands, which
// are only their outlines. No shop's name is on its verandah.

const WALL = 0x909090;
const WHITE = 0xaeaeae;
const SHADE = 0x7e7e7e;
const CORNICE = 0x565656;
const PARAPET = 0x9a9a9a;
const FRAME = 0x484848;
const IRON = 0xa2a2a2;
const SHOP = 0x6e6e6e;

/** The council's own corners, which the new walls go round. */
const LINE: readonly Place[] = [
  [10.77, -9.56],
  [-0.7, -14.49],
  [-10.84, 7.74],
];

const FIRST: Span = [5.75, 7.7];
const SECOND: Span = [9.25, 11];
const FOOT = 3.1;
const EAVES = 11.15;

interface Bay {
  root: Span;
  face: Span;
  out: number;
}

const COURTENAY: readonly Bay[] = [
  { root: [3.8, 6.55], face: [4.42, 5.93], out: 0.55 },
  { root: [8.8, 11.5], face: [9.42, 10.88], out: 0.55 },
];

// These start from the new corner, which is 0.25 m before the council's.
const TORY: readonly Bay[] = [
  { root: [1.42, 4.28], face: [2.05, 3.65], out: 0.55 },
  { root: [13.2, 16.1], face: [13.83, 15.47], out: 0.55 },
];

const TRIPLES: readonly Span[] = [
  [5.4, 8.25],
  [9.15, 12.05],
  [17.15, 20.05],
  [21, 23.95],
];

/** A wreath: a ring, and a knot of leaves at its foot. */
function wreath(e: Elevation, u: number, y: number, radius: number, v: number) {
  const ring = Array.from({ length: 9 }, (_, i): Span => {
    const angle = (i / 8) * Math.PI * 2;

    return [u - Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

  e.band(ring, radius * 0.42, v + 0.05, v);
}

/** A garland hung between two knots. */
function garland(e: Elevation, [l, r]: Span, y: number, v: number, dip = 0.3) {
  const line = Array.from({ length: 7 }, (_, i): Span => {
    const t = i / 6;

    return [l + (r - l) * t, y - dip * (1 - Math.abs(2 * t - 1) ** 2.4)];
  });

  e.band(line, 0.13, v + 0.05, v);

  for (const [u, up, radius] of [
    [l, y + 0.06, 0.1],
    [(l + r) / 2, y - dip * 0.8, 0.14],
    [r, y + 0.06, 0.1],
  ])
    e.disc(u, up, radius, v + 0.09, { sides: 7, back: v });
}

function bay(wall: Elevation, glass: PaneBuilder, shape: Bay, seed: number) {
  const { b } = wall;
  const line = splayed(wall, shape);
  girdled(b, line, [FOOT, FIRST[0]], WHITE);
  girdled(b, line, [FIRST[1], SECOND[0]], WHITE);
  girdled(b, line, [SECOND[1], EAVES + 0.1], WHITE);

  for (const [i, y] of [FIRST, SECOND].entries())
    bayed(b, glass, line, y, {
      paint: FRAME,
      across: 1,
      half: 0.045,
      rails: [y[0] + 1.3],
      lit: 0.4,
      seed: seed + i * 7,
    });

  for (let i = 1; i < line.length; i++) {
    const side = new Elevation(b, line[i - 1], line[i]);
    const u: Span = [0.13, side.length - 0.13];
    b.use(WHITE);

    // Pale posts at its corners.
    for (const y of [FIRST, SECOND])
      for (const post of [
        [0, u[0]],
        [u[1], side.length],
      ] satisfies Span[])
        side.block(post, y, 0.03, -0.05, "upright");

    b.use(SHADE);
    const front = i === 2;
    // Panels under the lower windows, wreaths and garlands under the upper.
    patch(side, [u[0] + 0.02, u[1] - 0.02], [4.75, 5.35], 0.008);
    b.use(WHITE);
    patch(side, [u[0] + 0.07, u[1] - 0.07], [4.8, 5.3], 0.014);
    b.use(SHADE);

    if (front) garland(side, [0.3, side.length - 0.3], 8.98, 0);
    else wreath(side, side.length / 2, 8.86, 0.17, 0);
  }

  for (const y of [FIRST[0], SECOND[0]]) {
    b.use(WHITE);
    course(b, line, [
      [0, y - 0.14],
      [0.09, y - 0.1],
      [0.09, y],
      [0, y + 0.01],
    ]);
  }

  lidded(b, line, FOOT, false);
  raised(new Elevation(b, line[1], line[2]), [
    0.05,
    shape.face[1] - shape.face[0] - 0.05,
  ]);
}

/** A raised piece of the parapet, with a garland on it. */
function raised(e: Elevation, [l, r]: Span) {
  const { b } = e;
  b.use(PARAPET);
  e.block([l, r], [12.2, 12.66], 0.04, -0.28);
  b.use(WHITE);
  e.block([l - 0.05, r + 0.05], [12.66, 12.74], 0.08, -0.32);
  garland(e, [l + 0.25, r - 0.25], 12.46, 0.04, 0.16);
}

/** Three lights side by side in the flat of the wall. */
function triples(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const holes: Opening[] = [];

  for (const [i, u] of TRIPLES.entries())
    for (const y of [FIRST, SECOND]) {
      const hole: Opening = { u, y };
      holes.push(hole);
      grouped(wall, glass, hole, {
        parts: [1, 2.2, 1],
        paint: FRAME,
        meet: 0.68,
        lit: 0.35,
        seed: i * 3 + y[0],
      });
      b.use(WHITE);

      for (const at of [0.62 + 0.09, u[1] - u[0] - 0.62 - 0.09])
        wall.block(around(u[0] + at, 0.09), y, 0.03, SUNK, "upright");

      wall.block([u[0] - 0.1, u[1] + 0.1], [y[0] - 0.12, y[0]], 0.1);
      wall.surround(hole, 0.1, 0.03);
    }

  return holes;
}

/** An iron balcony: its slab on two brackets, and its rail. */
function balcony(wall: Elevation, [l, r]: Span, out: number) {
  const { b } = wall;
  const [foot, rail] = [8.66, 9.55];
  b.use(WHITE);
  wall.moulding(
    [l, r],
    [
      [0, foot - 0.22],
      [out * 0.6, foot - 0.12],
      [out, foot - 0.1],
      [out, foot],
      [0, foot],
    ]
  );

  for (const u of [l + 0.25, r - 0.25])
    wall.moulding(around(u, 0.08), [
      [0, foot - 0.62],
      [0.12, foot - 0.55],
      [out * 0.75, foot - 0.2],
      [out * 0.75, foot - 0.1],
    ]);

  b.use(IRON);

  const [near, far] = [
    new Elevation(b, wall.place(l + 0.04, 0.02), wall.place(l + 0.04, out)),
    new Elevation(b, wall.place(r - 0.04, out), wall.place(r - 0.04, 0.02)),
  ];

  const front = new Elevation(
    b,
    wall.place(l + 0.04, out - 0.04),
    wall.place(r - 0.04, out - 0.04)
  );

  for (const side of [near, front, far]) {
    const span: Span = [0, side.length];
    side.block(span, [rail - 0.05, rail], 0.02, -0.02);
    side.block(span, [foot + 0.08, foot + 0.11], 0.012, -0.012);
    side.row([0.02, side.length - 0.02], [foot, rail - 0.04], 0, 0.125, 0.02);
  }
}

function courtenay(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  // The entrance's end, in courses of stone, with a window on each floor.
  const pavilion: Span = [0, 2.95];
  const u: Span = [0.85, 2.05];

  const holes: Opening[] = [
    { u, y: [5.85, 7.8] },
    { u, y: [8.75, 11] },
  ];

  b.use(WHITE);
  wall.skin(pavilion, [FOOT, EAVES + 0.1], 0.06, holes, -0.24);
  ends(wall, pavilion, [FOOT, EAVES + 0.1], 0.06, -0.27);

  for (const span of [
    [0, 0.72],
    [2.18, 2.95],
  ] satisfies Span[])
    coursed(wall, span, [4.7, EAVES], 0.06, {
      paint: SHADE,
      every: 0.36,
    });

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: -0.13,
      paint: FRAME,
      meet: 0.7,
      across: 2,
      lit: 0.5,
      seed: 41 + i,
    });
    b.use(WHITE);
    wall.surround(hole, 0.1, 0.1, 0.06);
  }

  wall.block([0.72, 2.18], [5.7, 5.85], 0.18, 0);
  balcony(wall, [0.35, 2.6], 0.7);
  raised(wall, [0.35, 2.6]);

  // The flat of the wall, and the longer balcony between the bays.
  b.use(WALL);

  for (const span of [
    [2.95, COURTENAY[0].root[0]],
    [COURTENAY[0].root[1], COURTENAY[1].root[0]],
    [COURTENAY[1].root[1], wall.length],
  ] satisfies Span[])
    wall.skin(span, [FOOT, EAVES + 0.1], 0, []);

  balcony(wall, [6.35, 9], 0.78);
  COURTENAY.forEach((shape, i) => bay(wall, glass, shape, 11 + i * 5));

  // The ladder down from it.
  b.use(IRON);

  for (const at of [7.42, 7.82])
    wall.block(around(at, 0.02), [3.4, 8.5], 0.18, 0.14, "upright");

  for (let y = 3.7; y < 8.4; y += 0.36)
    bar(wall, [7.42, 7.82], [y, y + 0.03], 0.17, 0.15);
}

function tory(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const holes = triples(wall, glass);
  b.use(WALL);

  const [near, far] = TORY;

  for (const span of [
    [0, near.root[0]],
    [near.root[1], far.root[0]],
    [far.root[1], wall.length],
  ] satisfies Span[])
    wall.skin(
      span,
      [FOOT, EAVES + 0.1],
      0,
      holes.filter(({ u }) => u[0] > span[0] && u[1] < span[1]),
      -0.24
    );

  TORY.forEach((shape, i) => bay(wall, glass, shape, 31 + i * 5));

  // Lights over the verandah, for the shops behind it.
  for (const [k, span] of [
    [4.75, 8.05],
    [8.85, 12.1],
    [16.75, 20.1],
  ].entries()) {
    const [l, r] = span;
    wall.glaze(
      glass,
      { u: [l, r], y: [3.35, 4.1] },
      { v: 0.05, across: 4, lit: 0.7, seed: k, glow: 0x60 }
    );
    b.use(FRAME);

    for (const y of [3.35, 4.05]) patch(wall, [l, r], [y, y + 0.06], 0.065);
  }
}

/** What runs right round both fronts and every bay on them. */
function rounded(b: ModelBuilder, contour: readonly Place[]) {
  b.use(WHITE);
  course(b, contour, [
    [0, 4.4],
    [0.08, 4.44],
    [0.14, 4.6],
    [0, 4.66],
  ]);
  course(b, contour, [
    [0, 8.18],
    [0.07, 8.22],
    [0.1, 8.36],
    [0.2, 8.42],
    [0.2, 8.52],
    [0, 8.58],
  ]);
  b.use(CORNICE);
  course(b, contour, [
    [0, EAVES],
    [0.1, 11.2],
    [0.14, 11.36],
    [0.44, 11.42],
    [0.46, 11.55],
    [0.58, 11.7],
    [0.58, 11.78],
    [-0.02, 11.86],
  ]);
  b.use(PARAPET);
  course(b, contour, [
    [0, 11.8],
    [0, 12.24],
    [0.06, 12.27],
    [0.06, 12.38],
    [-0.3, 12.38],
    [-0.3, 11.9],
  ]);
}

function street(ne: Elevation, nw: Elevation, glass: PaneBuilder) {
  const { b } = ne;
  const foot = () => -0.2;

  const options = {
    foot,
    top: 2.45,
    v: 0.36,
    tone: SHOP,
    frame: FRAME,
    riser: 0.35,
    back: -0.2,
  };

  shops(
    ne,
    glass,
    [
      { span: [0.7, 1.9], door: [0.8, 1.8], seed: 51 },
      { span: [3.2, 4.9], seed: 53 },
      { span: [5.7, 8.3], door: [6.4, 7.6], seed: 56 },
      { span: [9, 12.3], seed: 58 },
    ],
    options
  );
  shops(
    nw,
    glass,
    [
      { span: [0.7, 4.2], seed: 61 },
      { span: [4.95, 8.3], door: [6, 7.2], seed: 64 },
      { span: [9.05, 12.4], seed: 66 },
      { span: [13.15, 16.3], door: [15, 16.1], seed: 69 },
      { span: [17, 20.2], seed: 72 },
      { span: [20.9, 23.9], door: [21.1, 22.2], seed: 74 },
    ],
    options
  );
  b.use(0x5a5a5a);

  for (const [wall, places] of [
    [ne, [0.35, 2.55, 5.3, 8.65, 12.6]],
    [nw, [0.35, 4.57, 8.67, 12.77, 16.65, 20.55, 24.3]],
  ] as const)
    for (const u of places)
      wall.block(
        around(Math.min(u, wall.length - 0.3), 0.28),
        [-0.8, 2.7],
        0.42,
        0.3,
        "upright"
      );
}

export const hoosons: Civic = {
  id: "hoosons",
  name: "Hooson's Building",
  osm: 647584791,
  site: [1749138.4, 5427108.7, 2.9],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const line = moved(LINE, 0.25);
    const ne = new Elevation(b, line[0], line[1]);
    const nw = new Elevation(b, line[1], line[2]);

    const contour: Place[] = [
      line[0],
      ...COURTENAY.flatMap((shape) => splayed(ne, shape)),
      line[1],
      ...TORY.flatMap((shape) => splayed(nw, shape)),
      line[2],
    ];

    courtenay(ne, glass);
    tory(nw, glass);
    rounded(b, contour);
    street(ne, nw, glass);

    // Its ends, back to the council's block.
    b.use(WALL);
    flank(ne, 0, -1, [-0.8, 12.38], 0, -0.3);
    flank(nw, nw.length, 1, [-0.8, 12.38], 0, -0.3);

    const [p, q] = [
      new Elevation(b, LINE[0], LINE[1]),
      new Elevation(b, LINE[1], LINE[2]),
    ];

    edged(
      b,
      [
        p.place(-0.1, 3.6),
        p.place(12, 3.56),
        q.place(0.4, 3),
        q.place(24.4, 3),
      ],
      [2.6, 3.25],
      0x5c5c5c
    );

    awning(ne, [-0.1, 12.35], {
      slab: [2.72, 3.18],
      out: 3.38,
      lamps: [1.6, 4.4, 7.2, 10],
      stays: [
        [3.3, 5.4],
        [7.1, 5.4],
        [8.6, 5.4],
        [12.3, 5.4],
      ],
    });
    awning(nw, [0.3, 24.7], {
      slab: [2.72, 3.18],
      out: 2.78,
      lamps: [2.6, 6.4, 10.4, 14.5, 18.6, 22.6],
      stays: [
        [0.6, 5.4],
        [4.8, 5.4],
        [8.7, 5.4],
        [12.6, 5.4],
        [16.6, 5.4],
        [20.5, 5.4],
        [24.2, 5.4],
      ],
    });

    // A pipe down by the corner.
    b.use(WHITE);
    wire(b, nw.at([0.75, 11.1, 0.08]), nw.at([0.75, 3.2, 0.08]), 0.05);

    return { solid: b.build(), glass: glass.build() };
  },
};

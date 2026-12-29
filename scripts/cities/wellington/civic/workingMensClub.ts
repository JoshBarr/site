import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, scroll, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// The Wellington Working Men's Club on Cuba Mall (Thomas Turnbull and Son,
// 1904 and 1908), built for Robert Hannah: two long fronts in cream plaster,
// one with square windows and the other with arches in threes, and one glass
// verandah with a ridge all along them.
//
// The council's block is behind it, with a new front and verandah on it. Both
// are set out from the council's aerial photos (2022). Their detail is from
// Quilt Phase's photo on Wikimedia Commons, Andre Goble's of July 2007 and
// Mike Dickison's of September 2025.
//
// Guessed: the shops, which change hands, and what's behind the verandah's
// boards. No shop's name is on it.

const PAINT = 0x8c8c8c;
const TRIM = 0xa0a0a0;
const WORN = 0x7c7c7c;
const GREEN = 0x4a4a4a;
const TIMBER = 0x565656;
const STEEL = 0x8a8a8a;
const MOSS = 0x505050;

const FACE = 0.3;
const LENGTH = 50.6;

/** Where the older front ends and the other begins. */
const JOIN = 29.2;
const ARCH = 14.6;

/** The middle of the front with arches. */
const HEART = 39.9;

const SQUARE = [2.2, 5.3, 8.4, 11.4, 17.9, 21, 24.1, 27.2];
const PIERS = [0.62, 3.75, 6.85, 9.9, 12.92, 16.3, 19.45, 22.55, 25.65, 28.72];
const SIDES = [-1, 1];

const EAVES = 13.15;
const HIGHER = 13.55;

const VERANDAH: Span = [0.1, 24.85];
const FURTHER: Span = [29.25, LENGTH - 0.1];
const DECK: Span = [25, 29.1];
const RIDGE: Span = [1.6, 6.05];
const EDGE: Span = [2.85, 5];

const foot = (u: number) => -0.62 + (1.3 * u) / LENGTH;

const upper = (u: number): Opening => ({
  u: around(u, 0.5),
  y: [10.72, 12.72],
});

const lower = (u: number): Opening => ({ u: around(u, 0.52), y: [6.45, 8.72] });

/** A window with its moulding, and a keystone that spreads towards its head. */
function square(
  front: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  hood: boolean
) {
  const { b } = front;
  const u = (hole.u[0] + hole.u[1]) / 2;
  const [low, high] = hole.y;
  sashes(front, glass, hole, {
    v: FACE - 0.16,
    paint: GREEN,
    meet: 0.5,
    grid: [4, 6],
    frame: 0.06,
  });
  b.use(TRIM);
  front.surround(hole, 0.22, FACE + 0.08, FACE);

  for (const [half, out] of [
    [0.25, 0.12],
    [0.1, 0.18],
  ])
    front.shape(
      [
        [u - half, high + 0.02],
        [u + half, high + 0.02],
        [u + half * 1.4, high + 0.42],
        [u - half * 1.4, high + 0.42],
      ],
      FACE + out
    );

  if (!hood) {
    front.block(around(u, 0.84), [low - 0.16, low], FACE + 0.2, FACE);

    for (const side of SIDES)
      front.block(
        around(u + side * 0.55, 0.11),
        [low - 0.55, low - 0.16],
        FACE + 0.15,
        FACE
      );

    return;
  }

  front.block(around(u, 0.92), [high + 0.42, high + 0.62], FACE + 0.14, FACE);
  b.use(GREEN);
  front.moulding(around(u, 1.06), [
    [FACE, high + 0.6],
    [FACE + 0.32, high + 0.66],
    [FACE + 0.38, high + 0.8],
    [FACE, high + 0.88],
  ]);
}

/** The older front: piers with cartouches at their heads, and a long cornice. */
function older(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const holes = SQUARE.flatMap((u) => [upper(u), lower(u)]);

  const tall: Opening = { u: around(ARCH, 0.55), y: [9.75, 12.45] };
  b.use(PAINT);
  front.skin(
    [0, JOIN],
    [3.4, EAVES],
    FACE,
    [...holes, tall, lower(ARCH)],
    FACE - 0.2
  );
  holes.forEach((hole, i) => square(front, glass, hole, i % 2 === 1));

  // Joints in the plaster, from pier to pier behind the windows' mouldings.
  b.use(WORN);

  for (let i = 1; i < PIERS.length; i++) {
    const [l, r] = [PIERS[i - 1] + 0.36, PIERS[i] - 0.36];
    const middle = (l + r) / 2;

    for (const y of [6.9, 7.6, 8.3, 11, 11.7, 12.4])
      for (const span of [
        [l, middle - 0.76],
        [middle + 0.76, r],
      ] satisfies Span[])
        if (span[1] - span[0] > 0.1)
          patch(front, span, [y, y + 0.03], FACE + 0.004);
  }

  for (const u of PIERS) {
    b.use(TRIM);
    front.block(around(u, 0.34), [3.6, EAVES], FACE + 0.13, FACE, "upright");
    front.block(around(u, 0.4), [6.15, 6.5], FACE + 0.2, FACE);
    b.use(0x848484);
    front.disc(u, 12.55, 0.24, FACE + 0.26, { sides: 8, back: FACE + 0.13 });
    front.shape(
      [
        [u - 0.2, 12.45],
        [u - 0.1, 11.78],
        [u, 11.6],
        [u + 0.1, 11.78],
        [u + 0.2, 12.45],
      ],
      FACE + 0.2,
      FACE + 0.13
    );
  }

  middleOf(front, glass, tall);

  for (const [l, r] of [
    [-0.06, PIERS[4] + 0.36],
    [PIERS[5] - 0.36, JOIN],
  ]) {
    b.use(TRIM);
    front.moulding(
      [l, r],
      [
        [FACE, EAVES - 0.3],
        [FACE + 0.16, EAVES - 0.26],
        [FACE + 0.2, EAVES],
        [FACE, EAVES],
      ]
    );
    front.row(
      [l + 0.1, r - 0.1],
      [EAVES - 0.02, EAVES + 0.1],
      FACE + 0.26,
      0.42,
      0.24,
      FACE
    );
    b.use(GREEN);
    front.row(
      [l + 0.16, r - 0.16],
      [EAVES + 0.12, EAVES + 0.27],
      FACE + 0.56,
      0.52,
      0.2,
      FACE
    );
    front.moulding(
      [l, r],
      [
        [FACE, EAVES + 0.26],
        [FACE + 0.62, EAVES + 0.27],
        [FACE + 0.7, EAVES + 0.42],
        [FACE + 0.7, EAVES + 0.5],
        [FACE, EAVES + 0.56],
      ]
    );
    b.use(PAINT);
    front.block([l, r], [EAVES, 14.85], FACE, 0);
    b.use(TRIM);
    front.block([l, r], [14.85, 15.08], FACE + 0.1, -0.4);
  }

  for (const u of PIERS) {
    if (Math.abs(u - ARCH) < 2) continue;

    front.block(around(u, 0.42), [EAVES + 0.52, 15.08], FACE + 0.12, 0);
    front.block(around(u, 0.5), [15.06, 15.3], FACE + 0.2, -0.45);
  }
}

/** Its middle, an arch up through the cornice over a door and a balcony. */
function middleOf(front: Elevation, glass: PaneBuilder, tall: Opening) {
  const { b } = front;
  const span: Span = [PIERS[4] + 0.36, PIERS[5] - 0.36];
  const spring = 13;

  const arc = (radius: number) =>
    Array.from({ length: 13 }, (_, i): Span => {
      const angle = (Math.PI * i) / 12;

      return [
        ARCH - Math.cos(angle) * radius,
        spring + Math.sin(angle) * radius,
      ];
    });

  b.use(PAINT);
  front.block([span[0] - 0.7, span[1] + 0.7], [EAVES, 15.3], FACE + 0.02, 0);
  b.use(TRIM);
  front.block(
    [span[0] - 0.74, span[1] + 0.74],
    [15.2, 15.45],
    FACE + 0.14,
    -0.45
  );
  b.use(WORN);
  sheet(front, arc(0.98), FACE + 0.03);
  b.use(GREEN);
  sheet(front, arc(0.72), FACE + 0.05);
  b.use(WORN);

  for (let i = 1; i < 6; i++) {
    const angle = (Math.PI * i) / 6;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    front.face(
      [
        [ARCH + x * 0.2 - y * 0.02, spring + y * 0.2 + x * 0.02, FACE + 0.06],
        [ARCH + x * 0.2 + y * 0.02, spring + y * 0.2 - x * 0.02, FACE + 0.06],
        [ARCH + x * 0.7 + y * 0.03, spring + y * 0.7 - x * 0.03, FACE + 0.06],
        [ARCH + x * 0.7 - y * 0.03, spring + y * 0.7 + x * 0.03, FACE + 0.06],
      ],
      [0, 0, 1]
    );
  }

  b.use(TRIM);
  front.band(arc(0.98), 0.16, FACE + 0.14, FACE);
  front.band(arc(1.16), 0.2, FACE + 0.22, FACE);
  sashes(front, glass, tall, {
    v: FACE - 0.16,
    paint: GREEN,
    meet: 0.68,
    across: 2,
  });
  b.use(TRIM);
  front.surround(tall, 0.2, FACE + 0.08, FACE);
  b.use(GREEN);
  front.moulding(around(ARCH, 1.05), [
    [FACE, 12.72],
    [FACE + 0.3, 12.78],
    [FACE + 0.36, 12.94],
    [FACE, 13],
  ]);

  // The balcony, on two long scrolls.
  b.use(TRIM);

  for (const side of SIDES)
    scroll(front, ARCH + side * 0.95, [8.55, 9.5], 0.15, 0.85, FACE);
  front.moulding(around(ARCH, 1.45), [
    [FACE, 9.42],
    [FACE + 1, 9.46],
    [FACE + 1.1, 9.62],
    [FACE + 1.1, 9.74],
    [FACE, 9.76],
  ]);
  railing(front, around(ARCH, 1.36), [9.74, 10.72], [FACE, FACE + 1]);
  sashes(front, glass, lower(ARCH), {
    v: FACE - 0.16,
    paint: GREEN,
    grid: [4, 6],
    frame: 0.06,
  });
  b.use(TRIM);
  front.surround(lower(ARCH), 0.22, FACE + 0.08, FACE);
}

/** Square timber balusters round three sides, and steel posts at the corners. */
function railing(
  front: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  [from, out]: Span
) {
  const { b } = front;
  b.use(TIMBER);

  for (const y of [low + 0.1, high - 0.09]) {
    front.block([l, r], [y, y + 0.08], out, out - 0.07);

    for (const u of [l, r])
      front.block(around(u, 0.035), [y, y + 0.08], out, from);
  }

  const n = Math.round((r - l) / 0.27);

  for (let i = 1; i < n; i++)
    front.block(
      around(l + ((r - l) * i) / n, 0.022),
      [low + 0.1, high - 0.05],
      out - 0.02,
      out - 0.06,
      "upright"
    );

  for (const u of [l, r])
    for (let v = from + 0.24; v < out - 0.1; v += 0.36)
      front.block(
        around(u, 0.02),
        [low + 0.1, high - 0.05],
        v + 0.04,
        v,
        "upright"
      );

  b.sides = 4;
  b.use(STEEL);

  for (const u of [l, r]) {
    b.cylinder(
      front.at([u, low, out - 0.04]),
      front.at([u, high + 0.12, out - 0.04]),
      0.055
    );
    b.cylinder(
      front.at([u, high + 0.1, out - 0.04]),
      front.at([u, high + 0.16, out - 0.04]),
      0.1
    );
  }
}

interface Arch {
  u: number;
  half: number;
}

/** Threes, two on either side of one arch on its own in the middle. */
const THREES = [-8.08, -3.3, 3.3, 8.08];

const ARCHES: Arch[] = [
  { u: HEART, half: 0.52 },
  ...THREES.flatMap((off) => [
    { u: HEART + off, half: 0.52 },
    { u: HEART + off - 1.48, half: 0.33 },
    { u: HEART + off + 1.48, half: 0.33 },
  ]),
];

/** The later front, all arches and scrolls. */
function later(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const face = FACE + 0.05;

  const above = ARCHES.map(({ u, half }): Opening => ({
    u: around(u, half),
    y: [10.75, 12.4 + half * 0.5],
    rise: half * 0.98,
  }));

  const below = ARCHES.map(({ u, half }): Opening => ({
    u: around(u, half + 0.04),
    y: [6.2, 8.6 + half * 0.28],
    rise: half * 0.62,
  }));

  b.use(PAINT);
  front.skin(
    [JOIN, LENGTH],
    [3.4, HIGHER],
    face,
    [...above, ...below],
    face - 0.22
  );

  for (const hole of above) {
    const wide = hole.u[1] - hole.u[0] > 0.8;
    const u = (hole.u[0] + hole.u[1]) / 2;
    sashes(front, glass, hole, {
      v: face - 0.18,
      paint: GREEN,
      meet: 0.56,
      frame: 0.05,
    });
    b.use(TRIM);
    front.surround(hole, 0.17, face + 0.09, face);
    front.shape(
      [
        [u - 0.07, hole.y[1] - 0.03],
        [u + 0.07, hole.y[1] - 0.03],
        [u + 0.12, hole.y[1] + (wide ? 0.4 : 0.32)],
        [u - 0.12, hole.y[1] + (wide ? 0.4 : 0.32)],
      ],
      face + 0.19
    );
  }

  for (const hole of below) {
    const wide = hole.u[1] - hole.u[0] > 0.8;
    sashes(front, glass, hole, {
      v: face - 0.18,
      paint: GREEN,
      meet: 0.66,
      across: wide ? 2 : 1,
      frame: 0.05,
    });
    b.use(TRIM);

    if (wide) front.surround(hole, 0.15, face + 0.08, face);
  }

  // Slim piers between the three, each with a capital: under a scroll below.
  for (const off of THREES)
    for (const side of SIDES) {
      const u = HEART + off + side * 0.88;
      b.use(TRIM);
      front.block(around(u, 0.17), [5.9, 7.75], face + 0.16, face, "upright");
      front.block(around(u, 0.25), [7.75, 8.02], face + 0.27, face);
      front.block(around(u, 0.15), [10.5, 12.05], face + 0.12, face, "upright");
      front.block(around(u, 0.21), [12.05, 12.25], face + 0.2, face);
      scroll(front, u, [8, 9.3], 0.15, 0.5, face);
      b.use(WORN);
      front.disc(u, 9.02, 0.13, face + 0.52, { sides: 8 });
    }

  for (const side of SIDES) {
    const u = HEART + side * 0.86;
    b.use(TRIM);
    front.block(around(u, 0.17), [5.9, 7.75], face + 0.3, face, "upright");
    front.block(around(u, 0.25), [7.75, 8.02], face + 0.4, face);
    scroll(front, u, [8, 9.3], 0.17, 0.75, face);
    front.block(around(u, 0.17), [10.5, 13.3], face + 0.2, face, "upright");
    front.block(around(u, 0.23), [12.05, 12.25], face + 0.27, face);
  }

  // Broad piers between the bays.
  for (const u of [JOIN + 0.36, HEART - 5.7, HEART + 5.7, LENGTH - 0.42]) {
    b.use(TRIM);
    front.block(around(u, 0.34), [3.6, HIGHER], face + 0.16, face, "upright");

    for (const y of [7.7, 12.95])
      front.block(around(u, 0.43), [y, y + 0.3], face + 0.3, face);
    b.use(PAINT);
    patch(front, around(u, 0.2), [8.2, 9.1], face + 0.166);
    patch(front, around(u, 0.2), [10.95, 12.6], face + 0.166);
  }

  // The ledge between the floors steps out over the middle, and over threes.
  for (const [span, out] of [
    [[JOIN, LENGTH], 0.24],
    ...THREES.map((off) => [around(HEART + off, 1.16), 0.6] as const),
    [around(HEART, 1.2), 0.9],
  ] as const) {
    b.use(TRIM);
    front.block(span, [9.28, 9.62], face + out - 0.1, face);
    b.use(GREEN);
    front.moulding(span, [
      [face, 9.6],
      [face + out, 9.64],
      [face + out + 0.12, 9.8],
      [face + out + 0.12, 9.88],
      [face, 9.98],
    ]);
  }

  b.use(TRIM);
  front.block([JOIN, LENGTH], [10.42, 10.6], face + 0.14, face);
  top(front, face);
}

/** The later front's cornice and parapet, and the pedestals along it. */
function top(front: Elevation, face: number) {
  const { b } = front;
  const span: Span = [JOIN, LENGTH + 0.06];
  b.use(TRIM);
  front.moulding(span, [
    [face, HIGHER - 0.24],
    [face + 0.18, HIGHER - 0.2],
    [face + 0.22, HIGHER],
    [face, HIGHER],
  ]);
  front.row(
    [JOIN + 0.1, LENGTH - 0.1],
    [HIGHER - 0.02, HIGHER + 0.12],
    face + 0.3,
    0.5,
    0.28,
    face
  );
  b.use(GREEN);
  front.moulding(span, [
    [face, HIGHER + 0.12],
    [face + 0.56, HIGHER + 0.14],
    [face + 0.66, HIGHER + 0.3],
    [face + 0.66, HIGHER + 0.38],
    [face, HIGHER + 0.46],
  ]);
  b.use(TRIM);
  front.block(
    [HEART - 1.25, HEART + 1.25],
    [HIGHER - 0.24, HIGHER + 0.14],
    face + 0.5,
    face
  );
  b.use(GREEN);
  front.moulding(around(HEART, 1.35), [
    [face, HIGHER + 0.12],
    [face + 0.86, HIGHER + 0.14],
    [face + 0.96, HIGHER + 0.3],
    [face + 0.96, HIGHER + 0.38],
    [face, HIGHER + 0.46],
  ]);
  b.use(PAINT);
  front.block(span, [HIGHER, 15.6], face, 0);
  b.use(TRIM);
  front.block(span, [15.55, 15.86], face + 0.12, -0.4);

  for (const u of [JOIN + 0.36, HEART - 5.7, HEART + 5.7, LENGTH - 0.42]) {
    front.block(around(u, 0.5), [HIGHER + 0.42, 15.9], face + 0.16, 0);
    front.block(around(u, 0.6), [15.86, 16.1], face + 0.26, -0.5);
  }

  for (const side of SIDES)
    front.block(
      around(HEART + side * 1.1, 0.3),
      [HIGHER + 0.42, 15.88],
      face + 0.16,
      0
    );
}

/** The glass verandah: a ridge along it, mossy panes and timber frames. */
function verandah(front: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = front;
  const back: Span = [FACE + 0.15, 5.1];

  // Its panes from above, and a little lower from below.
  for (const [p, q] of [
    [EDGE, RIDGE],
    [RIDGE, back],
  ])
    for (const [way, tone, down] of [
      [1, MOSS, 0],
      [-1, 0x8a8a8a, 0.04],
    ]) {
      b.use(tone);
      front.face(
        [
          [l, p[1] - down, p[0]],
          [r, p[1] - down, p[0]],
          [r, q[1] - down, q[0]],
          [l, q[1] - down, q[0]],
        ],
        [0, way * (p[0] - q[0]), way * (q[1] - p[1])]
      );
    }

  // Bars down the panes, in line with the frames under them.
  b.use(0x8a8a8a);
  const n = Math.round((r - l) / 0.62);

  for (let i = 0; i <= n; i++) {
    const u = l + 0.03 + ((r - l - 0.06) * i) / n;
    front.face(
      [
        [u - 0.03, EDGE[1] + 0.02, EDGE[0]],
        [u + 0.03, EDGE[1] + 0.02, EDGE[0]],
        [u + 0.03, RIDGE[1] + 0.02, RIDGE[0]],
        [u - 0.03, RIDGE[1] + 0.02, RIDGE[0]],
      ],
      [0, EDGE[0] - RIDGE[0], RIDGE[1] - EDGE[1]]
    );
  }

  b.use(0x808080);
  front.block(
    [l, r],
    [RIDGE[1] - 0.03, RIDGE[1] + 0.05],
    RIDGE[0] + 0.1,
    RIDGE[0] - 0.1
  );
  b.use(GREEN);
  front.block(
    [l - 0.05, r + 0.05],
    [EDGE[1] - 0.12, EDGE[1] + 0.02],
    EDGE[0] + 0.13,
    EDGE[0]
  );

  // The band of glass along its edge, between two beams.
  b.use(TIMBER);
  front.block([l, r], [4.68, 4.9], EDGE[0], EDGE[0] - 0.12);
  front.block([l, r], [3.72, 3.94], EDGE[0], EDGE[0] - 0.12);
  const bays = Math.round((r - l) / 3.1);

  const at = Array.from(
    { length: bays + 1 },
    (_, i) => l + ((r - l) * i) / bays
  );

  const stations = straight(
    front.place(l, EDGE[0] - 0.05),
    front.place(r, EDGE[0] - 0.05),
    bays
  );

  for (let i = 1; i < stations.length; i++)
    glass.bay(stations[i - 1], stations[i], {
      bay: i - 1,
      off: 0,
      foot: [3.94, 3.94],
      head: [4.68, 4.68],
      sill: 3.94,
      rise: 0,
      lookAt: { tone: 0.2, day: 0.4, night: 0.1, mesh: 0 },
    });

  for (const u of [l, r]) {
    b.use(TIMBER);

    for (const y of [3.72, 4.7])
      front.block(around(u, 0.05), [y, y + 0.16], EDGE[0], FACE);

    // The end of it, a gable of glass with bars.
    for (const v of [0.8, RIDGE[0], 2.3])
      front.block(
        around(u, 0.03),
        [3.8, v > RIDGE[0] ? 5.4 : v < RIDGE[0] ? 5.55 : RIDGE[1]],
        v + 0.04,
        v - 0.04,
        "upright"
      );
  }

  for (const u of at) {
    b.use(TIMBER);
    front.block(
      around(u, 0.06),
      [3.72, 4.9],
      EDGE[0] + 0.02,
      EDGE[0] - 0.1,
      "upright"
    );
    b.sides = 5;
    b.use(STEEL);
    const near = Math.min(Math.max(u, l + 0.12), r - 0.12);
    b.cylinder(
      front.at([near, foot(near) - 0.2, EDGE[0] - 0.2]),
      front.at([near, 4.85, EDGE[0] - 0.2]),
      0.06
    );
    // The frame inside, across to the wall.
    b.use(TIMBER);
    bar(front, around(u, 0.05), [3.76, 3.9], EDGE[0] - 0.1, FACE);
  }

  b.sides = 5;
  b.use(STEEL);

  for (const u of [l + 0.9])
    b.cylinder(
      front.at([u, foot(u) - 0.2, EDGE[0] - 0.2]),
      front.at([u, 4.85, EDGE[0] - 0.2]),
      0.06
    );
}

/** The timber deck that breaks it in two, up on bundles of steel posts. */
function deck(front: Elevation) {
  const { b } = front;
  const out = 3.55;
  const [l, r] = DECK;
  b.use(TIMBER);
  front.block(DECK, [5.1, 5.75], out, FACE);
  b.use(0x6a6a6a);
  front.block([l - 0.08, r + 0.08], [5.75, 5.86], out + 0.1, FACE);
  front.block([l + 0.4, r - 0.4], [4.7, 5.1], out - 0.4, FACE + 0.2);
  railing(front, [l + 0.08, r - 0.08], [5.84, 6.86], [FACE, out]);
  b.sides = 5;
  b.use(STEEL);

  for (const u of [l + 0.1, l + 0.62, r - 0.62, r - 0.1])
    for (const v of [out - 0.08, out - 0.62])
      b.cylinder(
        front.at([u, foot(u) - 0.2, v]),
        front.at([u, 5.12, v]),
        0.055
      );

  for (const u of [l + 0.62, r - 0.62]) {
    b.cylinder(
      front.at([u, 5.8, out - 0.04]),
      front.at([u, 6.98, out - 0.04]),
      0.055
    );
    b.cylinder(
      front.at([u, 6.96, out - 0.04]),
      front.at([u, 7.02, out - 0.04]),
      0.1
    );
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const head = 2.75;

  shops(
    front,
    glass,
    [
      { span: [0.6, 6], door: [4.6, 5.6], seed: 2 },
      { span: [6.6, 12.4], door: [8.9, 10.1], seed: 5 },
      { span: [15.9, 21.6], door: [18.2, 19.2], seed: 7 },
      { span: [22.2, 28.6], door: [26.9, 28], seed: 12 },
      { span: [29.9, 35.4], door: [31, 32], seed: 15 },
      { span: [36, 41.4], door: [38.1, 39.3], seed: 19 },
      { span: [42, 45.8], door: [44.5, 45.5], seed: 23 },
      { span: [46.4, 50.1], door: [46.6, 47.6], seed: 28 },
    ],
    { foot, top: head, v: FACE, tone: WORN, riser: 0.45, frame: GREEN }
  );

  // The club's own way in, between the shops.
  const ground = foot(ARCH - 0.5);
  b.use(0x606060);
  patch(front, [13, 15.3], [ground, 2.6], FACE + 0.03);
  b.use(GREEN);

  for (const u of [13.6, 14.7])
    patch(front, around(u, 0.46), [ground + 0.12, 2.1], FACE + 0.045);
  b.use(TRIM);
  front.block([12.85, 15.45], [2.6, 2.85], FACE + 0.16, FACE);

  // Pale boards over the shops, between battens.
  b.use(0x9a9a9a);
  patch(front, [0.1, LENGTH - 0.1], [3.12, 3.7], FACE + 0.06);
  b.use(TIMBER);
  front.block([0.1, LENGTH - 0.1], [2.95, 3.14], FACE + 0.14, FACE);

  for (let u = 0.5; u < LENGTH; u += 0.95)
    patch(front, around(u, 0.03), [3.12, 3.7], FACE + 0.07);
  b.use(0x808080, 0xffffff);

  for (let u = 2; u < LENGTH; u += 4.2)
    front.block(around(u, 0.35), [3.66, 3.72], 1.3, 1.18);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [-1.3, -28.2], [-21.9, 18.1]);
  b.use(PAINT);
  ends(front, [0, LENGTH], [-1.4, 15], FACE);
  older(front, glass);
  later(front, glass);
  street(front, glass);

  for (const span of [VERANDAH, FURTHER]) verandah(front, glass, span);
  deck(front);

  return { solid: b.build(), glass: glass.build() };
}

export const workingMensClub: Civic = {
  id: "working-mens-club",
  name: "Wellington Working Men's Club",
  osm: 430288864,
  site: [1748738.3, 5427245, 7.8],
  // The bake puts panes in the parapet.
  instead: "glass",
  // The council's verandah, in pieces.
  gone: [
    {
      outline: [
        [-1.35, -28.35],
        [-22, 18.1],
        [-26, 17.4],
        [-26, 14],
        [-4.6, -30.5],
      ],
      high: 8,
    },
  ],
  create,
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  awning,
  clearOf,
  grouped,
  returned,
  SUNK,
  together,
} from "./courtenayParts";
import { sashes, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, ends, patch } from "./officeFronts";
import { Panes } from "./quayParts";
import { hanging } from "./shopParts";
import { PaneBuilder } from "./shapes";
import { plainly } from "./teAroParts";
import type { Civic } from "./types";

// The former National Bank on Courtenay Place (1927): three tall strips of
// windows between pilasters on a plain white front, over a base with a
// painted frieze and a sloping glass canopy.
//
// It's off Alixun's street photos (Panoramax, 2025), with its heights off the
// council's textured survey of 2022. The council's block and its verandah's
// slab are behind it.
//
// Guessed: the street floor, which the photos only show in shade, and what's
// under the canopy at its left end.

const WALL = 0x9c9c9c;
const RAISED = 0xa4a4a4;
const LOWER = 0x8c8c8c;
const GREEN = 0x6c6c6c;
const CORNICE = 0x545454;
const FRIEZE = 0x626262;
const FRAME = 0x424242;
const PLINTH = 0x4a4a4a;

/** Off the council's wall, which steps out this far at its west end. */
const OUT = 0.46;
const BACK = -OUT - 0.02;
const SLAB = 3.2 - OUT;

/** Along from its left, where it's the same on either side. */
const MIDDLE = 7.12;
const WIDE = 14.17;
const about = (off: number, half: number) => around(MIDDLE + off, half);

/** The strips of windows, from its middle to each one's and to its side. */
const STRIPS: readonly Span[] = [
  [-2.55, 0.45],
  [0, 0.85],
  [2.55, 0.45],
];

const STRIP: Span = [7.95, 16.5];

const FLOORS: readonly Span[] = [
  [7.95, 10],
  [11.55, 13.5],
  [14.95, 16.5],
];

const SMALL: readonly Span[] = [
  [8.55, 9.5],
  [11.4, 12.95],
  [14.85, 15.8],
];

const ATTIC: Span = [17.95, 19.2];

function shaft(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  b.use(WALL);
  front.skin(
    about(0, 3.1),
    [7.5, 16.5],
    0,
    STRIPS.map(([off, half]): Opening => ({ u: about(off, half), y: STRIP })),
    -0.24
  );

  // The plain walls to either side stand a little forward of the pilasters'.
  for (const [side, span] of [
    [-1, [0, MIDDLE - 3.1]],
    [1, [MIDDLE + 3.1, WIDE]],
  ] satisfies [number, Span][]) {
    const holes = SMALL.map((y): Opening => ({
      u: about(side * 4.88, 0.36),
      y,
    }));

    b.use(RAISED);
    front.skin(span, [7.5, 16.5], 0.12, holes, -0.24);
    ends(front, span, [7.5, 16.5], 0.12, 0);

    for (const hole of holes) {
      sashes(front, glass, hole, { v: SUNK, paint: FRAME, meet: 0.6 });
      b.use(RAISED);
      front.block(
        [hole.u[0] - 0.05, hole.u[1] + 0.05],
        [hole.y[0] - 0.09, hole.y[0]],
        0.17,
        0.1
      );
    }

    b.use(RAISED);
    front.moulding(
      span,
      [
        [0.12, 16],
        [0.2, 16.05],
        [0.24, 16.22],
        [0.12, 16.25],
      ],
      true
    );
  }

  for (const [off, half] of STRIPS) {
    const u = about(off, half);

    FLOORS.forEach((y, i) =>
      sashes(
        front,
        glass,
        { u, y },
        {
          v: SUNK,
          paint: FRAME,
          meet: 0.68,
          across: half > 0.6 ? 3 : 2,
          seed: i * 17 + off,
        }
      )
    );

    // Moulded metal between the floors, with teeth along its head.
    for (const [low, high] of [
      [10, 11.55],
      [13.5, 14.95],
    ]) {
      b.use(GREEN);
      front.block(u, [low, high], -0.08, SUNK);
      front.block(u, [high - 0.16, high], 0.0, SUNK);
      front.block(u, [low, low + 0.14], -0.03, SUNK);
      front.row(u, [high - 0.27, high - 0.16], -0.03, 0.13, 0.075, -0.08);
      b.use(0x7a7a7a);
      patch(
        front,
        [u[0] + 0.12, u[1] - 0.12],
        [low + 0.3, high - 0.42],
        -0.074
      );
      b.use(0x5c5c5c);
      patch(
        front,
        [u[0] + 0.17, u[1] - 0.17],
        [low + 0.35, high - 0.47],
        -0.07
      );
    }
  }

  // The two pilasters, with a groove down each side.
  for (const off of [-1.7, 1.7]) {
    const half = 0.36;
    b.use(RAISED);
    front.block(about(off, half), [7.95, 16.5], 0.16, 0, "upright");
    front.block(about(off, half + 0.05), [7.95, 8.2], 0.22);
    front.block(about(off, half + 0.025), [8.2, 8.3], 0.19);
    front.moulding(about(off, half + 0.05), [
      [0.16, 15.92],
      [0.2, 15.98],
      [0.26, 16.18],
      [0.26, 16.24],
      [0, 16.26],
    ]);
  }
}

/** The attic over the string course, the big cornice and the parapet. */
function crown(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const span: Span = [0, WIDE];

  const holes: Opening[] = [-4.88, -2.55, 0, 2.55, 4.88].map((off) => ({
    u: about(off, off === 0 ? 0.85 : Math.abs(off) > 3 ? 0.36 : 0.45),
    y: ATTIC,
  }));

  b.use(RAISED);
  front.block(span, [16.5, 17], 0.16, -0.24);
  front.moulding(span, [
    [0.16, 16.96],
    [0.26, 17],
    [0.34, 17.14],
    [0.48, 17.2],
    [0.48, 17.32],
    [0, 17.42],
  ]);
  b.use(WALL);
  front.skin(span, [17.35, 19.55], 0, holes, -0.24);
  returned(front, [17.35, 19.6], 0, BACK);

  holes.forEach((hole, i) => {
    plainly(front, glass, hole, {
      v: SUNK,
      paint: FRAME,
      meet: 0.65,
      across: i === 2 ? 3 : 1,
      lit: 0.35,
    });
    b.use(RAISED);
    front.block(
      [hole.u[0] - 0.05, hole.u[1] + 0.05],
      [hole.y[0] - 0.1, hole.y[0]],
      0.06
    );
  });

  // Its edge is just round the council's plain slab.
  b.use(RAISED);
  front.row([0.05, WIDE - 0.05], [19.42, 19.62], 0.17, 0.33, 0.18, 0);
  b.use(CORNICE);
  front.moulding(
    [-0.72, WIDE + 0.5],
    [
      [0, 19.6],
      [0.24, 19.64],
      [0.34, 19.76],
      [0.6, 19.78],
      [0.62, 20.02],
      [0.74, 20.2],
      [0.76, 20.36],
      [-0.3, 20.42],
    ]
  );
  b.use(WALL);
  front.block(span, [20.38, 20.94], 0.02, -0.24);
  b.use(RAISED);
  front.block([-0.03, WIDE + 0.03], [20.94, 21.08], 0.1, -0.3);
}

/** The painted cornice and frieze over the canopy. */
function base(front: Elevation) {
  const { b } = front;
  b.use(LOWER);
  front.block([0, WIDE], [6.62, 7.02], 0.1, 0);
  b.use(FRIEZE);
  patch(front, [0, WIDE], [7.02, 7.52], 0.06);
  ends(front, [0, WIDE], [7, 7.52], 0.06);
  const every = WIDE / 13;

  for (let i = 0; i <= 13; i++) {
    b.use(0x747474);

    for (const off of [-0.14, 0, 0.14]) {
      const u = Math.min(Math.max(i * every + off, 0.05), WIDE - 0.05);
      front.block(around(u, 0.045), [7.06, 7.5], 0.11, 0.06, "upright");
    }

    if (i === 13) continue;

    b.use(0x4e4e4e);
    front.disc((i + 0.5) * every, 7.27, 0.19, 0.09, { sides: 10, back: 0.06 });
  }

  b.use(CORNICE);
  front.moulding(
    [-0.02, WIDE + 0.02],
    [
      [0.06, 7.5],
      [0.2, 7.54],
      [0.26, 7.66],
      [0.42, 7.72],
      [0.48, 7.88],
      [0.48, 7.96],
      [0, 8.0],
    ]
  );
}

/** The wall and windows seen through the canopy. */
function mezzanine(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const holes: Opening[] = [
    { u: about(0, 0.95), y: [4, 6.1] },
    { u: about(-2.55, 0.62), y: [4, 6.1] },
    { u: about(2.55, 0.62), y: [4, 6.1] },
    { u: about(-4.88, 0.36), y: [5.1, 5.95] },
    { u: about(4.88, 0.68), y: [4, 6.1] },
  ];

  b.use(LOWER);
  front.skin([0, WIDE], [3.8, 6.65], 0, holes, -0.24);

  holes.forEach((hole, i) =>
    grouped(front, glass, hole, {
      parts: i === 3 ? [1] : [1, 1],
      paint: FRAME,
      meet: 0.7,
      lit: 0.8,
      seed: i,
    })
  );

  // Fluted pilasters.
  for (const off of [-6.4, -3.75, -1.55, 1.55, 3.75, 6.4]) {
    b.use(WALL);
    front.block(about(off, 0.34), [3.8, 6.4], 0.1, 0, "upright");
    front.block(about(off, 0.42), [6.36, 6.62], 0.2);
    b.use(0x7a7a7a);

    for (const u of [-0.2, 0, 0.2])
      patch(front, about(off + u, 0.035), [3.9, 6.3], 0.106);
  }
}

/** Glass from over the footpath up to the frieze, on slanting bars. */
function canopy(front: Elevation, sloping: Panes) {
  const { b } = front;

  const [foot, head]: Span[] = [
    [SLAB - 0.09, 4],
    [0.12, 6.66],
  ];

  const clear = { tone: 0.05, day: 0.22, night: 0.12, mesh: 0 };
  const [p, q] = [front.at([0, 0, 0]), front.at([0, 0, 1])];
  const out = [q[0] - p[0], q[2] - p[2]];
  const slope = Math.hypot(foot[0] - head[0], head[1] - foot[1]);
  const [over, up] = [(head[1] - foot[1]) / slope, (foot[0] - head[0]) / slope];
  sloping.sheet(
    [
      front.at([0.04, foot[1], foot[0]]),
      front.at([WIDE - 0.04, foot[1], foot[0]]),
      front.at([WIDE - 0.04, head[1], head[0]]),
      front.at([0.04, head[1], head[0]]),
    ],
    [out[0] * over, up, out[1] * over],
    12,
    2,
    clear
  );

  // Its ends are glass too, down to the slab.
  for (const u of [0.04, WIDE - 0.04]) {
    const side = u < 1 ? -1 : 1;
    const way = [-out[1] * -side, out[0] * -side];
    sloping.sheet(
      [
        front.at([u, foot[1], foot[0]]),
        front.at([u, foot[1], head[0]]),
        front.at([u, head[1], head[0]]),
        front.at([u, head[1] - 0.02, head[0] + 0.02]),
      ],
      [way[0], 0, way[1]],
      3,
      1,
      clear
    );
  }

  b.use(0xa8a8a8);

  for (let i = 0; i <= 6; i++) {
    const u = 0.04 + ((WIDE - 0.08) * i) / 6;

    // A rafter, its near face and its two sides.
    for (const [s, t, side] of [
      [u - 0.03, u - 0.03, -1],
      [u + 0.03, u + 0.03, 1],
    ])
      front.face(
        [
          [s, foot[1] - 0.12, foot[0] - 0.05],
          [t, foot[1] - 0.02, foot[0]],
          [t, head[1] - 0.02, head[0]],
          [s, head[1] - 0.14, head[0]],
        ],
        [side, 0, 0]
      );

    front.face(
      [
        [u - 0.03, foot[1] + 0.012, foot[0]],
        [u + 0.03, foot[1] + 0.012, foot[0]],
        [u + 0.03, head[1] + 0.012, head[0]],
        [u - 0.03, head[1] + 0.012, head[0]],
      ],
      [0, up, over]
    );
  }

  front.block([0, WIDE], [head[1] - 0.05, head[1] + 0.05], 0.2, 0.1);
  front.block([0, WIDE], [foot[1] - 0.08, foot[1] + 0.03], SLAB, SLAB - 0.12);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const foot = () => -0.25;
  shops(
    front,
    glass,
    [
      { span: [1, 3.5], over: 3, seed: 3 },
      { span: about(0, 1.5), door: about(0, 0.8), over: 3, seed: 5 },
      { span: [10.75, 13.1], door: [11.9, 12.95], over: 3, seed: 8 },
    ],
    {
      foot,
      top: 2.75,
      tone: LOWER,
      frame: FRAME,
      riser: 0.8,
      transom: 0.55,
      back: -0.24,
    }
  );

  for (const off of [-6.5, -3.0, -1.95, 1.95, 3.15, 6.5]) {
    b.use(WALL);
    front.block(about(off, 0.32), [0.55, 2.86], 0.09, 0, "upright");
    front.block(about(off, 0.38), [2.7, 2.86], 0.15);
    b.use(PLINTH);
    front.block(about(off, 0.37), [-0.7, 0.55], 0.14);
  }

  b.use(PLINTH);

  for (const span of [
    [0, 5.6],
    [8.65, 11.8],
    [13, WIDE],
  ] satisfies Span[])
    front.block(span, [-0.7, 0.5], 0.03);
}

export const nationalBankCourtenay: Civic = {
  id: "national-bank-courtenay",
  name: "National Bank, Courtenay Place",
  osm: 468171473,
  site: [1749150.5, 5427103.3, 2.9],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const sloping = new Panes();
    const front = clearOf(b, [11.25, -9.08], [-1.67, -14.9], OUT);
    shaft(front, glass);
    crown(front, glass);
    base(front);
    mezzanine(front, glass);
    canopy(front, sloping);
    street(front, glass);
    b.use(WALL);
    returned(front, [-0.7, 7.5], 0, BACK);
    returned(front, [7.5, 17.35], 0.12, BACK);
    awning(front, [-0.02, 13.9], {
      slab: [3.12, 3.88],
      out: SLAB,
      tone: 0xa2a2a2,
      lamps: [1.6, 4.3, 7.1, 9.9, 12.5],
    });

    // The bar's board, square to the wall under the slab.
    b.use(0x6a6a6a);
    hanging(front, 12.9, [0.55, 2.15], [2.52, 2.92], 0.05);

    // The windows over the lower roofs beside it, in the well.
    const well = clearOf(b, [-1.3, -6.9], [-5.8, 3], 0.03);

    for (const y of [
      [17.5, 19],
      [14.05, 15.5],
    ] satisfies Span[])
      for (const u of [
        [0.3, 1.35],
        [2.2, 3.7],
        [4.5, 6],
        [6.95, 8.45],
      ] satisfies Span[]) {
        well.glaze(glass, { u, y }, { v: 0.07, across: 2, lit: 0.35 });
        b.use(0x868686);
        well.block([u[0] - 0.06, u[1] + 0.06], [y[0] - 0.12, y[0]], 0.14);
        b.use(FRAME);
        patch(well, [u[0], u[1]], [y[0], y[0] + 0.07], 0.085);
        patch(well, [u[0], u[1]], [y[1] - 0.07, y[1]], 0.085);
      }

    return {
      solid: b.build(),
      glass: together(glass.build(), sloping.build()),
    };
  },
};

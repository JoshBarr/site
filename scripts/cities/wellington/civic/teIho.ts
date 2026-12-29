import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Te Iho, the tower behind the Cenotaph that was Bowen House. The council's
// block has its shape, down to the hollow in the middle of its front. Here are
// the pink lines round its white tiles, one under each floor's windows, the red
// metal up the hollows in its four sides, the red bay and the open red frame
// over it, and the fins on the canopy round its foot. The floors are measured
// off the council's pictures. The rest is off photos on Wikimedia Commons, the
// nearest of March 2026, one of 2022 from the south, and Alixun's of the street
// on Panoramax (2025).
//
// Guessed: how far the red metal stands out, the number of fins, the shopfronts'
// panes, and the frames at the top of the two narrow sides, which I've only seen
// from far below.

const PINK = 0x707070;
const RED = 0x545454;
const RAIL = 0xb0b0b0;
const FIN = 0xacacac;
const VAULT = 0x5c5c5c;
const WHITE = 0xb8b8b8;

const PITCH = 3.512;

/** The sill of the `k`th floor down's windows: the ones over them are less than nought. */
const sill = (k: number) => 61.61 - PITCH * k;

/** The top windows in the corners, which don't keep to the floors. */
const TOPS = [66.05, 69.35];

const FRONT: [Place, Place] = [
  [5.4, 17.6],
  [-13.1, -9.78],
];

const NORTH: [Place, Place] = [
  [-13.4, -9.6],
  [-30.1, 1.7],
];

const SOUTH: [Place, Place] = [
  [-11.5, 29.1],
  [5.4, 17.6],
];

const BACK: [Place, Place] = [
  [-29.85, 2.1],
  [-11.5, 29.1],
];

/** The lower front's curve, on either side of the hollow. */
const CURVES: Place[][] = [
  [
    [4.2, 15.8],
    [6.9, 16.2],
    [7.1, 14.2],
    [7.1, 11.6],
    [6.7, 9],
    [5.9, 5.5],
    [5, 3.2],
    [4.3, 1.8],
  ],
  [
    [0.5, -3.3],
    [-0.4, -4.3],
    [-2.6, -6.1],
    [-4.3, -7.3],
    [-6.1, -8.3],
    [-8.45, -9.4],
    [-11.1, -10.2],
    [-11.6, -7.4],
  ],
];

/** The hollow up the front, from the foot: it steps back as it goes. */
const HOLLOW: { floors: Span; line: Place[] }[] = [
  {
    floors: [8, 14],
    line: [
      [4, 2],
      [2.6, -0.8],
      [1.6, -2.2],
      [0.5, -3.3],
    ],
  },
  {
    floors: [6, 7],
    line: [
      [2.2, 3],
      [1.6, 1.7],
      [0.6, 0.2],
      [-0.5, -1.1],
    ],
  },
  {
    floors: [2, 5],
    line: [
      [-2.6, 6.2],
      [-3.7, 4.3],
      [-5.6, 1.9],
    ],
  },
];

/** The red bay between the two corners. */
const BAY: Place[] = [
  [-0.4, 12.3],
  [-0.7, 10.9],
  [-1.4, 8.5],
  [-2.3, 6.6],
  [-2.6, 6.2],
  [-3.7, 4.3],
  [-5.6, 1.9],
  [-7.3, -0.1],
  [-9.2, -1.7],
  [-10.3, -2.4],
];

/** The podium's walls, between the canopy's slopes. */
const PODIUM: Place[][] = [
  [
    [-12.2, 34.3],
    [-3.5, 28.5],
    [-2.9, 28.2],
  ],
  [
    [0.1, 23.5],
    [1.4, 25.3],
    [1.7, 25.1],
    [10.2, 19.2],
  ],
  [
    [12.1, 16.7],
    [14.1, 17.7],
    [15.9, 13.1],
    [16.6, 10.1],
    [16.8, 6.3],
    [16.8, 3.8],
    [16.3, 0.6],
    [15.4, -2.5],
    [14.2, -5.1],
    [12.3, -4.1],
  ],
  [
    [11.4, -9.5],
    [9.3, -11.5],
    [7, -13.3],
    [5, -14.7],
    [1.8, -16.2],
    [-1, -17.2],
    [-2, -13.6],
  ],
  [
    [-3.7, -13.7],
    [-5.3, -16.1],
    [-13.7, -10.4],
  ],
];

/** The canopy's slopes: their tops, their feet, and how many fins are on each. */
const SLOPES: { top: Vec[]; foot: Vec[]; fins: number }[] = [
  {
    top: [
      [11.3, 6.6, -5.6],
      [11.3, 5.85, -9.6],
      [10, 5.85, -10.8],
      [7.2, 6.05, -13.2],
    ],
    foot: [
      [16.7, 3.95, -6.4],
      [15.7, 4.4, -14.9],
      [15.2, 4.5, -17],
      [13.5, 4.6, -21.6],
    ],
    fins: 16,
  },
  {
    top: [
      [16.6, 3.95, 10.1],
      [16.8, 4.1, 6.3],
      [16.8, 3.95, 4],
      [16.3, 4.25, 0.6],
      [14.8, 5.15, -3.8],
      [11.4, 6.6, -5.4],
    ],
    foot: [
      [17.5, 3.05, 11.5],
      [18, 3.15, 6.7],
      [17.9, 3.25, 4.6],
      [17.5, 3.55, -0.2],
      [17.1, 3.8, -3.2],
      [16.7, 3.95, -6.2],
    ],
    fins: 18,
  },
  {
    top: [
      [-4.2, 3.85, 26.4],
      [0.1, 3.85, 23.5],
    ],
    foot: [
      [-2.4, 1.55, 30],
      [2.8, 1.55, 26.7],
    ],
    fins: 7,
  },
  {
    top: [
      [10.4, 3.65, 19.1],
      [12.1, 3.65, 16.7],
    ],
    foot: [
      [12, 2.05, 21.6],
      [14.8, 1.9, 18.4],
    ],
    fins: 6,
  },
];

/** What `draw` puts on each length of a line of places. */
function each(
  b: ModelBuilder,
  line: readonly Place[],
  draw: (e: Elevation, span: Span) => void
) {
  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    draw(e, [0, e.length]);
  }
}

/** A line on a wall: the block's own strays a few centimetres. */
const strip = (e: Elevation, [l, r]: Span, [low, high]: Span, v = 0.08) =>
  e.moulding(
    [l, r],
    [
      [v - 0.08, low],
      [v, low],
      [v, high],
      [v - 0.08, high],
    ],
    false
  );

/** The pink line under a floor's windows. */
const under = (y: number): Span => [y - 0.42, y - 0.02];

function lines(b: ModelBuilder) {
  b.use(PINK);
  const front = new Elevation(b, ...FRONT);
  const floors = Array.from({ length: 15 }, (_, k) => sill(k));

  floors.forEach((y, k) => {
    const spans: Span[] =
      k === 0
        ? [
            [0, 7.6],
            [26.4, front.length],
          ]
        : k < 7
          ? [
              [0, 13.8],
              [19.2, front.length],
            ]
          : [
              [0, 2.1],
              [30.4, front.length],
            ];

    for (const span of spans) strip(front, span, under(y));

    if (k > 5)
      for (const line of CURVES)
        each(b, line, (e, span) => strip(e, span, under(y)));
  });

  for (const y of TOPS) {
    strip(front, [0, 7.6], under(y));
    strip(front, [26.4, front.length], under(y));
  }

  for (const [side, left, right] of [
    [NORTH, 7.4, 12.4],
    [SOUTH, 7.4, 12.7],
    [BACK, 13.6, 18.6],
  ] as const) {
    const e = new Elevation(b, ...side);

    for (const y of [...TOPS, ...floors]) {
      strip(e, [0, left], under(y));
      strip(e, [right, e.length], under(y));
    }
  }

  for (const line of PODIUM)
    for (const y of [
      [9.75, 10.05],
      [8.1, 8.4],
      [6.45, 6.75],
    ] as const)
      each(b, line, (e, span) => strip(e, span, y));
}

/**
 * The rails across the corners' tall windows, which are hollows in the block,
 * and the low windows under them, which are too slight for it to have.
 */
function corners(b: ModelBuilder, glass: PaneBuilder) {
  for (const [side, spans] of [
    [
      FRONT,
      [
        [1.12, 6.32],
        [26.58, 31.73],
      ],
    ],
    [
      NORTH,
      [
        [1.3, 6.2],
        [13.8, 18.9],
      ],
    ],
    [
      SOUTH,
      [
        [1, 6.17],
        [13.77, 18.89],
      ],
    ],
    [
      BACK,
      [
        [1.4, 6.6],
        [26.17, 31.32],
      ],
    ],
  ] as const) {
    const e = new Elevation(b, ...side);

    for (const u of spans) {
      const look = { v: 0.07, across: 4, rise: 4.05, lit: 0.2 };
      e.glaze(glass, { u, y: [66.05, 67.1] }, look);

      // The block has no hollow in the one corner by the building behind.
      if (side === BACK && u[0] < 9)
        e.glaze(glass, { u, y: [69.35, 73.4] }, look);

      b.use(RAIL);

      for (const y of [70.35, 70.95]) strip(e, u, [y, y + 0.08], 0.1);
    }
  }
}

/** A red panel under a window in a hollow: it leans out to a lip at the foot. */
const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, out: number) =>
  e.moulding(
    [l, r],
    [
      [0, low],
      [out, low + 0.12],
      [out, low + 0.3],
      [out * 0.5, high],
      [0, high],
    ],
    false
  );

function hollows(b: ModelBuilder) {
  for (const { floors, line } of HOLLOW)
    for (let k = floors[0]; k <= floors[1]; k++) {
      const y = sill(k);
      b.use(RED);
      each(b, line, (e, span) => panel(e, span, [y - 1.3, y - 0.3], 0.35));
      b.use(RAIL);
      each(b, line, (e, span) => strip(e, span, [y + 0.1, y + 0.2], 0.12));
    }

  for (const [a, c, top] of [
    [[-19.5, -4.85], [-23.65, -2.15], false],
    [[-5.45, 24.6], [-1.1, 21.65], false],
    [[-21.95, 13.2], [-19.05, 17.35], true],
  ] as const) {
    const e = new Elevation(b, a, c);
    const span: Span = [0, e.length];

    for (let k = -1; k <= 14; k++) {
      const y = sill(k);
      b.use(RED);
      panel(e, span, [y - 1.3, y - 0.3], 0.45);

      if (top) continue;

      b.use(RAIL);
      strip(e, span, [y + 0.1, y + 0.2], 0.12);
    }

    b.use(RED);

    if (top) {
      // Louvres fill the back's, with a red beam across the top.
      e.block(span, [68, 69], 0.35);
      e.block(span, [74.05, 74.85], 0.35);

      continue;
    }

    for (const y of [67.4, 70.9, 73.95])
      e.block(span, [y, y + (y > 70 ? 0.4 : 0.9)], 0.3, -0.3);

    for (const u of [0, e.length / 2 - 0.18, e.length - 0.36])
      e.block([u, u + 0.36], [68.3, 74.2], 0.28, -0.1);
  }
}

/** `n` places evenly along a line, and the way out from it at each. */
function spaced(line: readonly Place[], n: number) {
  const lengths = line
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));

  const whole = lengths.reduce((sum, d) => sum + d, 0);

  return Array.from({ length: n }, (_, i) => {
    let u = (whole * i) / (n - 1);
    let k = 0;

    while (k < lengths.length - 1 && u > lengths[k]) u -= lengths[k++];

    return { k, u };
  });
}

/** The red bay's floors, and the open frame over it with the sky behind. */
function bay(b: ModelBuilder, glass: PaneBuilder) {
  b.use(RED);

  for (const y of [-2, -1, 0, 1].map(sill))
    each(b, BAY, (e, [l, r]) =>
      e.block([l - 0.04, r + 0.04], [y - 1.55, y - 0.3], 0.28)
    );

  for (const [i, u] of [
    [0, 0],
    [4, -0.25],
    [6, -0.25],
    [8, 0.9],
  ]) {
    const e = new Elevation(b, BAY[i], BAY[i + 1]);
    e.block([u, u + 0.5], [57.9, 67.2], 0.3);
  }

  // Its last windows but one, which the block's slivers of wall can't take.
  const last = new Elevation(b, BAY[6], BAY[7]);

  for (const y of [-1, 0, 1].map(sill))
    last.glaze(
      glass,
      { u: [0.45, last.length], y: [y - 0.25, y + 1.85] },
      { v: 0.07, rise: 2.1 }
    );

  b.use(RED);

  for (const [low, high] of [
    [71, 71.4],
    [73.85, 74.45],
  ])
    each(b, BAY, (e, [l, r]) =>
      e.block([l - 0.04, r + 0.04], [low, high], 0.28, -0.12)
    );

  for (const { k, u } of spaced(BAY, 9)) {
    const e = new Elevation(b, BAY[k], BAY[k + 1]);
    e.block([u - 0.17, u + 0.17], [68.3, 74], 0.26, -0.1, "upright");
    e.block([u - 0.14, u + 0.14], [73.95, 74.35], -0.12, -2.3);
  }

  b.use(RAIL);

  for (const y of [68.75, 69.35])
    each(b, BAY, (e, [l, r]) => e.block([l, r], [y, y + 0.09], -0.2, -0.26));
}

/** Part of the way along a line in the air. */
function part(line: Vec[], t: number): Vec {
  const n = line.length - 1;
  const i = Math.min(Math.floor(t * n), n - 1);
  const f = t * n - i;
  const [p, q] = [line[i], line[i + 1]];

  return [
    p[0] + (q[0] - p[0]) * f,
    p[1] + (q[1] - p[1]) * f,
    p[2] + (q[2] - p[2]) * f,
  ];
}

function canopy(b: ModelBuilder) {
  b.use(FIN);

  for (const { top, foot, fins } of SLOPES)
    for (let i = 0; i < fins; i++) {
      const t = i / (fins - 1);
      const [p, q] = [part(top, t), part(foot, t)];
      const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
      const across = 0.045 / Math.hypot(dx, dz);

      const corner = (at: Vec, side: number, up: number): Vec => [
        at[0] - dz * across * side,
        at[1] + up,
        at[2] + dx * across * side,
      ];

      b.loft(
        [p, q].map((at) => [
          corner(at, -1, -0.05),
          corner(at, 1, -0.05),
          corner(at, 1, 0.24),
          corner(at, -1, 0.24),
        ])
      );
    }

  // The street's verandah has a barrel roof over its southern end.
  const street = new Elevation(b, [-10, 37.8], [12.9, 22.3]);

  const arch = (radius: number, low: number) =>
    Array.from({ length: 9 }, (_, i): Span => {
      const angle = (i / 8) * Math.PI;

      return [
        -1.45 + Math.cos(angle) * radius,
        low + Math.sin(angle) * radius * 0.8,
      ];
    });

  b.use(VAULT);
  street.moulding([0, 8.6], arch(1.35, 1.6), false);
  b.use(WHITE);

  for (let i = 0; i < 6; i++)
    street.moulding([i * 1.7, i * 1.7 + 0.08], arch(1.4, 1.6), false);

  street.moulding([8.55, 8.85], arch(1.45, 1.6));
}

/** The shops and the way in, under the street's verandah. */
function shops(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-11, 36.3], [11.5, 21]);
  const every = e.length / 7;

  for (let i = 0; i < 7; i++) {
    const u: Span = [every * i + 0.35, every * (i + 1) - 0.35];
    e.glaze(glass, { u, y: [-2.05, 0.4] }, { across: 3, rise: 2.45, lit: 0.8 });
    b.use(PINK);
    strip(e, [u[1], u[1] + 0.7], [-1.2, -0.9]);
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  lines(b);
  corners(b, glass);
  hollows(b);
  bay(b, glass);
  canopy(b);
  shops(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const teIho: Civic = {
  id: "teIho",
  name: "Te Iho, formerly Bowen House",
  osm: 62153383,
  site: [1748790.2, 5428715.4, 3.9],
  create: build,
};

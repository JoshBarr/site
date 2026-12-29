import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Old Government Buildings: William Clayton's of 1876, all of timber made to
// look like stone. The council's block has its walls, its eaves and chimneys,
// and its plain windows are read off photos. This adds what makes it look
// built of stone: courses round every floor, corner stones, a pediment or a
// cornice over each window and an arch over the ground floor's, brackets under
// the eaves, seven porches of columns, and the clock and arms on the front.
//
// Where they are comes from the council's photos of each side, and the porches'
// depths from LINZ's lidar. Their shapes are off photos of the front on
// Wikimedia Commons, by day and lit up at night. The four porches on the other
// sides are guessed from the front's, and the arms are only a likeness.

const TRIM = 0xacacac;
const PAINT = 0x949494;
const GROOVE = 0x7e7e7e;
const GLASS = 0x3e3e3e;
const STEP = 0x848484;
const IRON = 0x3c3c3c;

// The front's floodlit, from the ground.
const LIT = 0x2c2c2c;
const PORCH = 0x3a3a3a;

/** Each floor's windows, from sill to head, with the frames they were read with. */
const FLOORS: readonly Span[] = [
  [4.26, 5.82],
  [8.02, 10.16],
  [11.72, 13.6],
  [15.02, 16.56],
];

/** Tops of the ledges round each floor, and the porches' floor. */
const LEDGES = [7.3, 11.05, 14.65];
const FLOOR = 2.95;
const GROUND = 1.55;

/** A stretch of wall `v` m out, its windows, and the triple ones among them. */
interface Stretch {
  wall: readonly [from: number, to: number, out: number];
  windows: readonly number[];
  triple?: number;

  /** A wider middle window, in five lights. */
  wide?: boolean;

  /** Which ends have corner stones, and the ledges' returns. */
  corners?: readonly number[];
}

/** A side's walls, metres along the council's photo of it and out from the middle. */
interface Side {
  right: Place;
  from: number;
  stretches: readonly Stretch[];
  porches: readonly (readonly [middle: number, wall: number, deep: number])[];
  front?: boolean;
  back?: boolean;
}

const SIDES: readonly Side[] = [
  {
    right: [-0.829404, 0.5586492],
    from: 39.804,
    front: true,
    stretches: [
      { wall: [0, 14.1, 20.28], windows: [2.9, 11.3], triple: 7.1 },
      {
        wall: [15.9, 32.3, 7.08],
        windows: [17.05, 19.75, 22.65, 25.45, 28.4, 31.2],
        corners: [],
      },
      {
        wall: [32.3, 45.9, 11.87],
        windows: [34.8, 43.8],
        triple: 39.3,
        wide: true,
      },
      {
        wall: [45.9, 62.5, 7.11],
        windows: [47.75, 50.1, 52.95, 55.8, 58.65, 61.45],
        corners: [],
      },
      { wall: [64.2, 78.3, 20.04], windows: [67.3, 75.7], triple: 71.55 },
    ],
    porches: [
      [7.1, 20.28, 2.9],
      [71.6, 20.04, 2.9],
    ],
  },
  {
    right: [-0.5597647, -0.8286516],
    from: 29.427,
    stretches: [
      {
        wall: [0, 49.7, 39.87],
        windows: [
          1.85, 5.2, 8.25, 12.75, 16.55, 19.65, 22.75, 25.8, 33.3, 36.35, 39.4,
          42.5, 46.45,
        ],
        triple: 29.55,
      },
    ],
    porches: [[29.7, 39.87, 1.9]],
  },
  {
    right: [0.561602, 0.8274075],
    from: 20.1,
    stretches: [
      {
        wall: [0, 49.4, 38.42],
        windows: [
          3.05, 7, 10, 13.1, 16.15, 23.85, 26.9, 30, 33, 36.95, 40.75, 43.85,
          46.9,
        ],
        triple: 20,
      },
    ],
    porches: [[20, 38.42, 1.9]],
  },
  {
    right: [0.8276265, -0.5612792],
    from: 38.266,
    back: true,
    stretches: [
      { wall: [0, 13.6, 29.4], windows: [2.6, 10.9], triple: 6.8 },
      {
        wall: [18.4, 59.5, 7.05],
        windows: [
          19.75, 23.8, 26.3, 29.85, 32.3, 36.4, 41.2, 45.4, 47.8, 51.3, 53.8,
          58.05,
        ],
        corners: [],
      },
      { wall: [64.5, 78.1, 29.69], windows: [67, 75.3], triple: 71.1 },
    ],
    porches: [
      [6.9, 29.4, 2.1],
      [71.3, 29.69, 2.1],
    ],
  },
];

/** Walls that go back from the fronts' corners, and windows nobody could see to read. */
const RETURNS: readonly (Side & {
  walls: readonly (readonly [
    wall: Stretch["wall"],
    windows: readonly number[],
  ])[];
})[] = [
  {
    ...SIDES[1],
    walls: [
      [
        [38.4, 49.4, -24.38],
        [40.8, 44.1, 47.4],
      ],
      [[36.5, 41.3, 7.62], [38.9]],
      [
        [0.2, 15.4, -19.9],
        [2.6, 6, 9.4, 12.8],
      ],
    ],
  },
  {
    ...SIDES[2],
    walls: [
      [
        [0, 11, -25.73],
        [2, 5.3, 8.6],
      ],
      [[8.2, 13, 6.05], [10.6]],
      [
        [34, 49.6, -21.18],
        [36.4, 39.8, 43.2, 46.6],
      ],
    ],
  },
];

function along(b: ModelBuilder, { right, from }: Side) {
  const at = (s: number): Place => [
    right[0] * (s - from),
    right[1] * (s - from),
  ];

  return new Elevation(b, at(0), at(90));
}

/** Rings of [radius, height] round an upright axis, `sides` to each. */
function turned(
  b: ModelBuilder,
  [x, z]: Place,
  rings: readonly Span[],
  sides: number
) {
  b.loft(
    rings.map(([radius, y]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;

        return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
      })
    ),
    { caps: false }
  );
}

/** A wall as the floodlights have it, round windows of a middle and a width. */
function floodlit(
  e: Elevation,
  [l, r, v]: Stretch["wall"],
  windows: readonly Span[]
) {
  e.b.use(PAINT, LIT);

  const board = ([from, to]: Span, [low, high]: Span) =>
    e.face(
      [
        [from, low, v + 0.03],
        [to, low, v + 0.03],
        [to, high, v + 0.03],
        [from, high, v + 0.03],
      ],
      [0, 0, 1]
    );

  let y = GROUND - 0.6;

  for (const [low, high] of FLOORS) {
    board([l, r], [y, low]);
    let from = l;

    for (const [middle, wide] of windows) {
      board([from, middle - wide / 2 - 0.1], [low, high]);
      from = middle + wide / 2 + 0.1;
    }

    board([from, r], [low, high]);
    y = high;
  }

  board([l, r], [y, 17.44]);
}

/** The widths of the lights in a triple window, or a wide one, and where they are. */
const lights = (u: number, wide?: boolean): Span[] =>
  wide
    ? [
        [u - 2, 0.95],
        [u - 1, 0.35],
        [u, 0.95],
        [u + 1, 0.35],
        [u + 2, 0.95],
      ]
    : [
        [u - 1.1, 0.35],
        [u, 1],
        [u + 1.1, 0.35],
      ];

/** A bracket's front, and the slope under it. */
function bracket(
  e: Elevation,
  across: Span,
  [low, high]: Span,
  v: number,
  out: number
) {
  e.moulding(
    across,
    [
      [v, low],
      [v + out, low + (high - low) * 0.6],
      [v + out, high],
    ],
    false
  );
}

/** Courses round the floors, brackets under the eaves, and corner stones. */
function courses(
  e: Elevation,
  [l, r, v]: readonly [number, number, number],
  {
    corners = [l, r],
    front = false,
    back = false,
  }: { corners?: readonly number[]; front?: boolean; back?: boolean } = {}
) {
  const { b } = e;
  const glow = front ? LIT : 0;
  b.use(TRIM, glow);

  LEDGES.forEach((y, i) => {
    const deep = i ? 0.24 : 0.5;

    e.moulding(
      [l - 0.18, r + 0.18],
      [
        [v, y - deep],
        [v + 0.2, y - 0.1],
        [v + 0.2, y],
        [v, y + 0.04],
      ],
      corners.length > 0
    );
  });

  // Each bracket's only its front and the slope under it. The back goes without.
  const n = back ? -1 : Math.round((r - l - 0.6) / (front ? 0.92 : 1.6));

  for (let i = 0; i <= n; i++) {
    const u = l + 0.15 + ((r - l - 0.6) * i) / n;
    bracket(e, [u, u + 0.3], [16.86, 17.44], v, 0.62);
  }

  if (!front) return;

  // Every other corner stone's a long one.
  b.use(TRIM, glow);

  for (const u of corners) {
    const way = u === l ? 1 : -1;

    for (let y = 7.5, k = 0; y < 16.9; y += 0.46, k++) {
      if (LEDGES.some((ledge) => y < ledge + 0.05 && y + 0.4 > ledge - 0.26))
        continue;

      const to = u + way * (k % 2 ? 0.5 : 0.85);

      e.face(
        [
          [u, y, v + 0.07],
          [to, y, v + 0.07],
          [to, y + 0.36, v + 0.07],
          [u, y + 0.36, v + 0.07],
        ],
        [0, 0, 1]
      );
    }
  }
}

/** What's over a window on each floor, `half` m either side of its middle. */
function crowned(
  e: Elevation,
  u: number,
  half: number,
  v: number,
  front: boolean,
  peak = half
) {
  const { b } = e;
  b.use(TRIM, front ? LIT : 0);

  // First floor: a pediment. Second: a cornice.
  for (const [low, high] of [
    [10.34, 10.52],
    [13.92, 14.14],
  ])
    e.moulding(
      [u - half, u + half],
      [
        [v, low],
        [v + 0.42, low],
        [v + 0.42, high],
        [v, high + 0.02],
      ],
      front
    );

  e.shape(
    [
      [u - peak, 10.5],
      [u + peak, 10.5],
      [u, 10.5 + Math.min(peak, 0.95) * 0.52],
    ],
    v + 0.42,
    v
  );

  if (!front) return;

  for (const y of [10.34, 13.92])
    for (const edge of [-1, 1]) {
      const from = u + edge * (half - 0.16);
      bracket(e, [from - 0.1, from + 0.1], [y - 0.6, y], v, 0.3);
    }
}

/** The round head of a ground floor window, whose rest was read. */
function arched(e: Elevation, u: number, v: number, front: boolean) {
  const { b } = e;
  const [spring, radius] = [5.8, 0.55];

  const parts = front ? 6 : 4;

  const curve = (by: number) =>
    Array.from({ length: parts + 1 }, (_, i): Span => {
      const angle = Math.PI - (i / parts) * Math.PI;

      return [u + Math.cos(angle) * by, spring + Math.sin(angle) * by];
    });

  b.use(GLASS);
  e.face(
    curve(radius).map(([w, y]) => [w, y, v + 0.045]),
    [0, 0, 1]
  );
  b.use(TRIM, front ? LIT : 0);

  if (front) {
    e.band(curve(radius), 0.34, v + 0.12, v, false);
    e.block([u - 0.13, u + 0.13], [6.36, 6.9], v + 0.2, v, "hung");
  } else {
    const [near, far] = [curve(radius), curve(radius + 0.34)];

    for (let i = 1; i < near.length; i++)
      e.face(
        [near[i - 1], near[i], far[i], far[i - 1]].map(([w, y]) => [
          w,
          y,
          v + 0.05,
        ]),
        [0, 0, 1]
      );
  }
}

/** Joints in the ground floor's boards, as if they were blocks. */
function jointed(
  e: Elevation,
  [l, r, v]: readonly [number, number, number],
  windows: readonly number[],
  gap?: Span
) {
  e.b.use(GROOVE);

  for (const y of [2.7, 3.2, 3.7, 4.2, 4.7, 5.2, 5.7]) {
    const holes = [
      ...(y > 4 ? windows.map((u): Span => [u - 0.7, u + 0.7]) : []),
      ...(gap ? [gap] : []),
    ].toSorted((p, q) => p[0] - q[0]);

    let from = l;

    for (const [start, end] of [...holes, [r, r] as const]) {
      if (start > from)
        e.face(
          [
            [from, y, v + 0.045],
            [start, y, v + 0.045],
            [start, y + 0.05, v + 0.045],
            [from, y + 0.05, v + 0.045],
          ],
          [0, 0, 1]
        );

      from = end;
    }
  }
}

/** A plain round column on a square foot. */
function column(e: Elevation, u: number, v: number, [foot, top]: Span) {
  const { b } = e;
  e.block(
    [u - 0.33, u + 0.33],
    [foot - 0.5, foot + 0.06],
    v + 0.33,
    v - 0.33,
    "upright"
  );
  turned(
    b,
    e.place(u, v),
    [
      [0.29, foot + 0.06],
      [0.23, top - 0.16],
    ],
    10
  );
  e.block([u - 0.35, u + 0.35], [top - 0.16, top], v + 0.35, v - 0.35, "hung");
}

/** A panelled screen with glass in it, and a door with an arched light. */
function doorway(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  v: number,
  reach: number
) {
  const { b } = e;

  const lights = [-1, 1].map((edge): Opening => {
    const [near, far] = [u + edge * 0.95, u + edge * (reach - 0.3)];

    return {
      u: [Math.min(near, far), Math.max(near, far)],
      y: [3.95, 5.75],
    };
  });

  const above: Opening = { u: [u - 0.6, u + 0.6], y: [5.4, 5.75] };

  const pane: Opening = {
    u: [u - 0.27, u + 0.27],
    y: [3.75, 4.95],
    rise: 0.27,
  };

  const holes = [...lights, above, pane];
  b.use(TRIM, PORCH);
  e.skin([u - reach, u + reach], [FLOOR, 6.6], v + 0.09, holes, v);

  for (const hole of holes)
    e.glaze(glass, hole, { v: v + 0.05, lit: 1, seed: Math.round(u) });

  b.use(GROOVE);

  for (const edge of [-0.62, 0.58])
    e.face(
      [
        [u + edge, FLOOR, v + 0.1],
        [u + edge + 0.04, FLOOR, v + 0.1],
        [u + edge + 0.04, 5.3, v + 0.1],
        [u + edge, 5.3, v + 0.1],
      ],
      [0, 0, 1]
    );
}

/** Steps down from a porch, `v` m out, to the ground. */
function steps(
  e: Elevation,
  [l, r]: Span,
  v: number,
  top: number,
  down: number
) {
  const { b } = e;
  const drop = (top - GROUND + 0.15) / down;
  b.use(STEP);

  for (let i = 0; i < down; i++)
    e.moulding(
      [l, r],
      [
        [v + 0.34 * (i + 1), top - drop * (i + 1)],
        [v + 0.34 * (i + 1), top - drop * i],
        [v + 0.34 * i, top - drop * i],
      ],
      false
    );
}

/** A lantern on an iron post. */
function lamp(e: Elevation, u: number, v: number, foot: number) {
  const { b } = e;
  const at = e.place(u, v);
  b.use(IRON);
  turned(
    b,
    at,
    [
      [0.17, foot],
      [0.1, foot + 0.9],
      [0.05, foot + 1],
      [0.05, foot + 2.75],
    ],
    6
  );
  b.use(0x808080, 0xffffff);
  turned(
    b,
    at,
    [
      [0.1, foot + 2.75],
      [0.21, foot + 3.2],
    ],
    4
  );
  b.use(IRON);
  turned(
    b,
    at,
    [
      [0.26, foot + 3.2],
      [0.04, foot + 3.5],
    ],
    4
  );
}

/** Four columns and a flat roof, with a gable over the two in the middle. */
function porch(
  e: Elevation,
  glass: PaneBuilder,
  [u, v, deep]: readonly [number, number, number],
  gable: boolean
) {
  const { b } = e;
  const out = v + deep;
  b.use(TRIM, gable ? PORCH : 0);

  for (const x of [-2.35, -1.4, 1.4, 2.35])
    column(e, u + x, out - 0.4, [FLOOR, 6.4]);

  for (const x of [-2.35, 2.35])
    e.block([u + x - 0.2, u + x + 0.2], [FLOOR, 6.4], v + 0.12, v, "upright");

  e.block([u - 2.65, u + 2.65], [6.4, 7.15], out - 0.1, v);
  e.block([u - 2.95, u + 2.95], [7.15, 7.42], out + 0.2, v);

  if (gable) {
    e.block([u - 1.75, u + 1.75], [6.4, 7.15], out + 0.12, out - 0.1);
    e.block([u - 2, u + 2], [7.15, 7.42], out + 0.42, out + 0.2);
    b.use(PAINT, PORCH);
    e.shape(
      [
        [u - 1.95, 7.42],
        [u + 1.95, 7.42],
        [u, 8.3],
      ],
      out + 0.16,
      v
    );
    b.use(TRIM, PORCH);
    e.band(
      [
        [u - 2, 7.4],
        [u, 8.28],
        [u + 2, 7.4],
      ],
      0.18,
      out + 0.42,
      out
    );
  }

  b.use(STEP);
  e.block([u - 2.65, u + 2.65], [GROUND - 0.2, FLOOR], out - 0.75, v);
  steps(e, [u - 1.1, u + 1.1], out - 0.75, FLOOR, gable ? 8 : 5);

  if (gable) {
    doorway(e, glass, u, v, 1.75);

    return;
  }

  b.use(TRIM);
  e.block([u - 1.75, u + 1.75], [FLOOR, 6.4], v + 0.09, v, "upright");
  b.use(GLASS, 0x282828);

  for (const [from, to, low] of [
    [-1.45, -0.95, 3.9],
    [-0.62, 0.62, FLOOR],
    [0.95, 1.45, 3.9],
  ])
    e.face(
      [
        [u + from, low, v + 0.11],
        [u + to, low, v + 0.11],
        [u + to, 5.75, v + 0.11],
        [u + from, 5.75, v + 0.11],
      ],
      [0, 0, 1]
    );
}

/** The wide porch in the middle of the front. */
function entrance(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [u, v, out] = [39.1, 11.87, 15.9];
  b.use(TRIM, PORCH);

  for (const x of [-2.8, -1.1, 1.1, 2.8])
    column(e, u + x, out - 0.42, [FLOOR, 6.55]);

  for (const x of [-2.8, 2.8]) {
    column(e, u + x, 13.6, [FLOOR, 6.55]);
    e.block(
      [u + x - 0.24, u + x + 0.24],
      [FLOOR, 6.55],
      v + 0.14,
      v,
      "upright"
    );
  }

  e.block([u - 3.15, u + 3.15], [6.55, 7.3], out - 0.1, v);
  e.row([u - 3.1, u + 3.1], [7.12, 7.3], out + 0.2, 0.62, 0.2, out - 0.1);
  e.block([u - 3.6, u + 3.6], [7.3, 7.62], out + 0.38, v);
  e.block([u - 3.1, u + 3.1], [7.62, 7.8], out - 0.1, v);

  b.use(STEP);
  e.block([u - 3.1, u + 3.1], [GROUND - 0.2, 2.45], out - 0.12, v);
  e.block([u - 3.1, u + 3.1], [2.45, FLOOR], out - 0.85, v);
  steps(e, [u - 2.95, u + 2.95], out - 0.12, 2.45, 6);

  // Low walls slope down either side, and end in a block under a lamp.
  for (const edge of [-1, 1]) {
    const [near, far] = [u + edge * 3, u + edge * 3.42];
    const across: Span = [Math.min(near, far), Math.max(near, far)];
    b.use(PAINT, LIT);
    b.loft(
      [
        [out - 0.2, 2.75],
        [out + 1.7, 1.95],
      ].map(([d, y]) =>
        [
          [across[0], GROUND - 0.3],
          [across[1], GROUND - 0.3],
          [across[1], y],
          [across[0], y],
        ].map(([w, h]) => e.at([w, h, d]))
      )
    );

    const middle = u + edge * 3.3;
    e.block(
      [middle - 0.38, middle + 0.38],
      [GROUND - 0.3, 2.2],
      out + 2.4,
      out + 1.65
    );
    lamp(e, middle, out + 2.02, 2.2);
  }

  doorway(e, glass, u, v, 2.4);
}

/** The gable over the middle: its cornices, its clock, and the arms on top. */
function pediment(e: Elevation) {
  const { b } = e;
  const [u, v] = [39.06, 12.66];

  const line = (edge: number, t: number): Span => [
    u + edge * 7.6 * (1 - t),
    17.72 + 2.92 * t,
  ];

  b.use(TRIM, LIT);
  e.band([line(-1, 0), line(-1, 1), line(1, 0)], 0.26, v + 0.3, v - 1);
  e.block([u - 7.7, u + 7.7], [17.44, 17.74], v + 0.3, v, "hung");

  // Brackets climb it under the edge.
  for (const edge of [-1, 1])
    for (let i = 1; i < 9; i++) {
      const [w, y] = line(edge, i / 9.4);

      e.block([w - 0.13, w + 0.13], [y - 0.24, y + 0.02], v + 0.26, v, "hung");
    }

  // Louvres fill what's either side of the clock.
  b.use(GROOVE);

  for (const edge of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const y = 17.95 + i * 0.22;
      const far = 5.4 - i * 0.62;

      e.face(
        [
          [u + edge * 1.35, y, v + 0.02],
          [u + edge * far, y, v + 0.02],
          [u + edge * (far - 0.3), y + 0.1, v + 0.02],
          [u + edge * 1.35, y + 0.1, v + 0.02],
        ],
        [0, 0, 1]
      );
    }

  const y = 18.72;
  b.use(TRIM, LIT);
  e.disc(u, y, 0.95, v + 0.16, { sides: 16, back: v });
  e.shape(
    [
      [u - 0.34, y + 0.85],
      [u + 0.34, y + 0.85],
      [u, y + 1.3],
    ],
    v + 0.22,
    v
  );
  b.use(IRON);
  e.disc(u, y, 0.74, v + 0.18, { sides: 16 });
  b.use(0xb4b4b4, 0xd8d8d8);
  e.disc(u, y, 0.64, v + 0.2, { sides: 16 });
  b.use(IRON);

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const [s, c] = [Math.sin(angle), Math.cos(angle)];

    e.face(
      [
        [u + s * 0.48 - c * 0.03, y + c * 0.48 + s * 0.03, v + 0.21],
        [u + s * 0.6 - c * 0.03, y + c * 0.6 + s * 0.03, v + 0.21],
        [u + s * 0.6 + c * 0.03, y + c * 0.6 - s * 0.03, v + 0.21],
        [u + s * 0.48 + c * 0.03, y + c * 0.48 - s * 0.03, v + 0.21],
      ],
      [0, 0, 1]
    );
  }

  // Twenty-five past ten.
  for (const [angle, long, wide] of [
    [(10.42 / 12) * Math.PI * 2, 0.32, 0.045],
    [(25 / 60) * Math.PI * 2, 0.5, 0.03],
  ]) {
    const [s, c] = [Math.sin(angle), Math.cos(angle)];

    e.face(
      [
        [u - c * wide, y + s * wide, v + 0.22],
        [u + s * long, y + c * long, v + 0.22],
        [u + c * wide, y - s * wide, v + 0.22],
      ],
      [0, 0, 1]
    );
  }

  arms(e, u, 20.75, v - 0.1);
  b.use(0xc4c4c4);
  turned(
    b,
    e.place(u, 10.7),
    [
      [0.08, 22.5],
      [0.05, 27.8],
    ],
    6
  );
}

/** A shield with a crown over it, a lion on its left and a unicorn on its right. */
function arms(e: Elevation, u: number, y: number, v: number) {
  const { b } = e;

  const thick = (points: Span[], out: number, back: number) =>
    e.shape(
      points.map(([w, h]): Span => [u + w, y + h]),
      v + out,
      v + back
    );

  b.use(0x7c7c7c, 0x181818);
  thick(
    [
      [-1.25, 0],
      [1.25, 0],
      [1, 0.28],
      [-1, 0.28],
    ],
    0.3,
    -0.3
  );
  b.use(0x9a9a9a, 0x202020);
  thick(
    [
      [0, 0.2],
      [0.42, 0.6],
      [0.42, 1.25],
      [-0.42, 1.25],
      [-0.42, 0.6],
    ],
    0.16,
    -0.1
  );
  thick(
    [
      [-0.22, 1.3],
      [0.22, 1.3],
      [0.3, 1.62],
      [0, 1.8],
      [-0.3, 1.62],
    ],
    0.16,
    -0.1
  );

  for (const [edge, tone] of [
    [-1, 0x8a8a8a],
    [1, 0xc0c0c0],
  ]) {
    b.use(tone, 0x202020);

    // Its body rears up against the shield, on its hind legs.
    for (const part of [
      [
        [0.62, 0.55],
        [1.02, 0.5],
        [0.92, 1.4],
        [0.52, 1.45],
      ],
      [
        [0.78, 0.2],
        [1.08, 0.2],
        [1.1, 0.75],
        [0.8, 0.85],
      ],
      [
        [0.4, 1.05],
        [0.62, 0.95],
        [0.62, 1.2],
        [0.4, 1.25],
      ],
      [
        [0.48, 1.36],
        [0.86, 1.4],
        [0.88, 1.75],
        [0.62, 1.86],
        [0.42, 1.62],
      ],
    ])
      thick(
        part.map(([w, h]): Span => [w * edge, h]),
        0.14,
        -0.14
      );
  }

  // The unicorn's horn.
  thick(
    [
      [0.5, 1.78],
      [0.62, 1.82],
      [0.36, 2.2],
    ],
    0.03,
    -0.03
  );
}

export const oldGovernmentBuildings: Civic = {
  id: "oldGovernmentBuildings",
  name: "Old Government Buildings",
  osm: 25636378,
  site: [1748906.1, 5428683.2, 0.5],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const side of SIDES) {
      const e = along(b, side);
      const front = side.front ?? false;

      for (const { wall, windows, triple, wide, corners } of side.stretches) {
        const all = [
          ...windows.map((u): Span => [u, 1.1]),
          ...(triple ? lights(triple, wide) : []),
        ].toSorted((p, q) => p[0] - q[0]);

        if (front) floodlit(e, wall, all);

        courses(e, wall, { corners, front, back: side.back });

        for (const u of windows) {
          crowned(e, u, 0.95, wall[2], front);
          arched(e, u, wall[2], front);
        }

        if (triple)
          crowned(e, triple, wide ? 2.95 : 1.65, wall[2], front, 0.95);

        if (front)
          jointed(
            e,
            wall,
            windows,
            triple ? [triple - 2.6, triple + 2.6] : undefined
          );
      }

      for (const place of side.porches) porch(e, glass, place, front);

      if (!front) continue;
      entrance(e, glass);
      pediment(e);
    }

    for (const { walls, ...side } of RETURNS) {
      const e = along(b, side);

      for (const [wall, windows] of walls) {
        // Those by the front are lit with it.
        if (wall[1] > 20 === side.right[0] < 0)
          floodlit(
            e,
            wall,
            windows.map((u) => [u, 1.1])
          );

        courses(e, wall, { corners: [], front: false });

        for (const u of windows)
          for (const [low, high] of FLOORS)
            e.glaze(
              glass,
              { u: [u - 0.65, u + 0.65], y: [low, high] },
              { v: wall[2] + 0.02, across: 1, rise: 0.95, seed: Math.round(u) }
            );
      }
    }

    return { solid: b.build(), glass: glass.build() };
  },
};

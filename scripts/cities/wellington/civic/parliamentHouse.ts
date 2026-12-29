import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Parliament House: John Campbell and Claude Paton's marble one of 1922, half
// of what was drawn, with the Beehive where its other wing would have been.
// The council's block has its walls, its cornice and square posts for its
// columns. This is what stands out from them: the columns in the round, the
// beam over the long row of them, pediments, brackets, banded stone, the arched
// windows in the corners, and the front steps with their lamps, in place of
// the block's ramp.
//
// Where it all is comes from the council's photos of each side. Its shapes are
// off photos on Wikimedia Commons (the front in 2023 by Jakob, and the capitals
// close up). The back of the portico over the door is part guessed, and so are
// the arched windows' panes and the cornice's profile on the sides and back.

const MARBLE = 0x828282;
const LIGHT = 0x8e8e8e;
const GROOVE = 0x626262;
const GRANITE = 0x8a8a8a;
const STEP = 0x9c9c9c;
const RISER = 0x6c6c6c;
const DARK = 0x3a3a3a;
const IRON = 0x3c3c3c;
const GLOBE = 0xb8b8b8;
const POLE = 0xc4c4c4;

/** The main floor's level, and the top of the cornice. */
const FLOOR = 4.7;
const CORNICE = 14.27;

/** The foot of the beam that the columns hold up. */
const BEAM = 12.65;

/**
 * A side, metres along it from the left end of the council's photo of it, and
 * out from the main wall: `right` is the way along, `from` where it starts.
 */
function side(b: ModelBuilder, right: Place, from: number, out: number) {
  const at = (s: number): Place => [
    right[0] * (s - from) - right[1] * out,
    right[1] * (s - from) + right[0] * out,
  ];

  return new Elevation(b, at(0), at(90));
}

/** A length of wall, and how far it stands out from the main one. */
type Stretch = readonly [from: number, to: number, out: number];

/** Thin dark joints between courses of stone. */
function banded(
  e: Elevation,
  [l, r, v]: Stretch,
  [low, high]: Span,
  holes: readonly Span[] = []
) {
  e.b.use(GROOVE);

  for (let y = low; y < high; y += 0.92) {
    let from = l;

    for (const [start, end] of [...holes, [r, r] as const]) {
      if (start > from + 0.05)
        e.face(
          [
            [from, y, v + 0.015],
            [start, y, v + 0.015],
            [start, y + 0.06, v + 0.015],
            [from, y + 0.06, v + 0.015],
          ],
          [0, 0, 1]
        );

      from = Math.max(from, end);
    }
  }
}

/** Ledges along a wall: under the cornice, over the ground floor and up top. */
function dressed(
  e: Elevation,
  [l, r, v]: Stretch,
  {
    brackets = false,
    course = FLOOR,
    top = 18.4,
  }: { brackets?: boolean; course?: number; top?: number } = {}
) {
  const ledge = ([low, high]: Span, out: number, ends = false) =>
    e.moulding(
      [l, r],
      [
        [v + 0.02, low],
        [v + out, low + out / 2],
        [v + out, high],
        [v + 0.02, high],
      ],
      ends
    );

  e.b.use(LIGHT);
  ledge([course - 0.42, course], 0.2, true);

  // The brackets are the front's alone, as are the other ledges.
  if (!brackets) return;

  ledge([13.62, CORNICE], 0.3, true);
  ledge([12.6, 12.86], 0.1);
  ledge([top - 0.5, top - 0.06], 0.2);

  const n = Math.max(1, Math.round((r - l - 0.7) / 1.25));

  for (let i = 0; i <= n; i++) {
    const u = l + 0.15 + ((r - l - 0.75) * i) / n;

    e.block([u, u + 0.45], [13.96, CORNICE], v + 1.02, v + 0.25, "hung");
  }
}

/** A flat frame round a window, its sill, and what's over it. */
function framed(
  e: Elevation,
  [u, w]: readonly [middle: number, wide: number],
  y: Span,
  v: number,
  over: "key" | "gable" | "curve" | "none" = "none"
) {
  const [l, r] = [u - w / 2, u + w / 2];
  e.b.use(LIGHT);

  for (const [from, to, low, high] of [
    [l - 0.2, l, ...y],
    [r, r + 0.2, ...y],
    [l - 0.2, r + 0.2, y[1], y[1] + 0.2],
  ])
    e.face(
      [
        [from, low, v + 0.05],
        [to, low, v + 0.05],
        [to, high, v + 0.05],
        [from, high, v + 0.05],
      ],
      [0, 0, 1]
    );

  e.block([l - 0.32, r + 0.32], [y[0] - 0.24, y[0]], v + 0.24, v);

  const [foot, reach] = [y[1] + 0.42, w / 2 + 0.55];

  if (over === "key")
    e.block([u - 0.28, u + 0.28], [y[1] - 0.1, y[1] + 0.52], v + 0.22, v);

  if (over !== "gable" && over !== "curve") return;

  e.block([u - reach, u + reach], [foot, foot + 0.18], v + 0.42, v);

  const line: Span[] =
    over === "gable"
      ? [
          [u - reach, foot + 0.18],
          [u, foot + 0.62],
          [u + reach, foot + 0.18],
        ]
      : [-1, -0.5, 0, 0.5, 1].map((k): Span => [
          u + reach * k,
          foot + 0.18 + 0.46 * (1 - k * k),
        ]);

  e.band(line, 0.15, v + 0.42, v, false);
}

/** Rings of [radius, height] round an upright axis, `sides` to each. */
function turned(
  b: ModelBuilder,
  [x, z]: Place,
  rings: readonly Span[],
  sides: number,
  caps = false
) {
  b.loft(
    rings.map(([radius, y]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;

        return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
      })
    ),
    { caps }
  );
}

/**
 * An Ionic column, whose volutes lie across its corners as these ones' do.
 * Lesser ones, in corners and up against walls, go without.
 */
function column(
  e: Elevation,
  [u, v]: Span,
  [foot, top]: Span,
  radius: number,
  main = false
) {
  const { b } = e;
  const at = e.place(u, v);
  const wide = radius * 1.32;
  const neck = top - 0.72;
  b.use(LIGHT);
  e.block([u - wide, u + wide], [top - 0.2, top], v + wide, v - wide, "hung");
  e.block(
    [u - wide, u + wide],
    [foot, foot + 0.3],
    v + wide,
    v - wide,
    "upright"
  );

  if (main)
    turned(
      b,
      at,
      [
        [radius * 0.88, neck],
        [radius * 1.18, top - 0.2],
      ],
      12
    );

  b.use(MARBLE);
  turned(
    b,
    at,
    [
      [radius * 1.04, foot + 0.3],
      [radius * 0.87, main ? neck : top - 0.2],
    ],
    main ? 12 : 8
  );

  if (!main) return;

  b.use(LIGHT);

  for (const edge of [-1, 1])
    b.loft(
      [-0.14, 0.14].map((across) =>
        Array.from({ length: 6 }, (_, i): Vec => {
          const angle = ((i + 0.5) / 6) * Math.PI * 2;
          const out = radius * 1.1 + Math.cos(angle) * 0.21;

          return e.at([
            u + edge * (out - across * 0.7),
            neck + 0.24 + Math.sin(angle) * 0.29,
            v + out + across * 0.7,
          ]);
        })
      )
    );
}

/** The dark behind a window's glass, where the block's wall would show. */
function dim(e: Elevation, hole: Opening, v: number) {
  const [l, r] = hole.u;
  const [low] = hole.y;
  e.b.use(DARK, 0x2c2c2c);
  e.face(
    [...head(hole), [r, low] as const, [l, low] as const].map(([u, y]) => [
      u,
      y,
      v + 0.02,
    ]),
    [0, 0, 1]
  );
}

/** A tall arched window in a frame of stone, with a column either side of it. */
function arched(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  v: number,
  [gap, flank]: readonly [columns: number, out: number],
  { foot = 3.75, half = 1.22 }: { foot?: number; half?: number } = {}
) {
  const { b } = e;

  const hole: Opening = {
    u: [u - half, u + half],
    y: [foot + 0.9, 11.35],
    rise: half,
  };

  dim(e, hole, v);
  b.use(LIGHT);
  e.surround(hole, 0.27, v + 0.32, v);
  e.glaze(glass, hole, { v: v + 0.05, across: 4, rise: 0.8, lit: 0.6 });

  // A transom of stone cuts the round part off from the window under it.
  b.use(LIGHT);
  e.block([u - half, u + half], [8.35, 9.05], v + 0.2, v);
  e.block(
    [u - half, u - half + 0.34],
    [foot + 0.9, 8.35],
    v + 0.18,
    v,
    "upright"
  );
  e.block(
    [u + half - 0.34, u + half],
    [foot + 0.9, 8.35],
    v + 0.18,
    v,
    "upright"
  );
  e.block(
    [u - half - 0.3, u + half + 0.3],
    [foot + 0.6, foot + 0.9],
    v + 0.45,
    v
  );
  e.shape(
    [
      [u - 0.24, 11.2],
      [u + 0.24, 11.2],
      [u + 0.36, 12.15],
      [u - 0.36, 12.15],
    ],
    v + 0.5,
    v
  );

  for (const edge of [-1, 1])
    column(e, [u + edge * gap, flank], [foot, 12.6], 0.46);
}

/** A carved shield between scrolls, on the attic. */
function cartouche(e: Elevation, u: number, y: number, v: number) {
  const { b } = e;
  b.use(LIGHT);
  e.disc(u, y, 0.78, v + 0.2, { sides: 8, back: v });
  b.use(MARBLE);
  e.disc(u, y, 0.5, v + 0.24, { sides: 8 });
  b.use(LIGHT);

  for (const edge of [-1, 1]) {
    e.disc(u + edge * 0.72, y + 0.5, 0.26, v + 0.28, { sides: 6 });
    e.disc(u + edge * 0.6, y - 0.62, 0.22, v + 0.28, { sides: 6 });
  }

  e.block([u - 0.4, u + 0.4], [y + 0.78, y + 1.3], v + 0.3, v);
}

// The front steps, down from the portico: how many, where they start, how far
// each goes down and out, and how round the lowest are at their ends.
const STEPS = 37;
const DROP = 0.155;
const TREAD = 0.345;
const LANDING = 4.74;
const START = 0.8;
const ROUND = 4.35;

/** Between the walls either side of them. */
const STAIR: Span = [16.8, 31.6];

function steps(e: Elevation) {
  const { b } = e;
  const last = START + TREAD * STEPS;

  /** A step's edge, from its left end to its right, `v` m out. */
  const edge = (v: number): Span[] => {
    const radius = ROUND - (last - v);
    const [l, r] = [STAIR[0] + 0.3, STAIR[1] - 0.3];

    if (radius < 0.12)
      return [
        [STAIR[0], v],
        [STAIR[1], v],
      ];

    const corner = Array.from({ length: 4 }, (_, i): Span => {
      const angle = (i / 3) * (Math.PI / 2);

      return [
        Math.cos(angle) * radius * 0.85,
        v - radius + Math.sin(angle) * radius,
      ];
    });

    // Each turns in to the pedestal at its end.
    corner.unshift([Math.min(1.6, radius * 0.85), v - radius]);

    return [
      ...corner.map(([out, w]): Span => [l - out, w]),
      ...corner.toReversed().map(([out, w]): Span => [r + out, w]),
    ];
  };

  b.use(STEP);
  e.face(
    [
      [STAIR[0], LANDING, -0.9],
      [STAIR[1], LANDING, -0.9],
      [STAIR[1], LANDING, START],
      [STAIR[0], LANDING, START],
    ],
    [0, 1, 0]
  );

  for (let i = 0; i < STEPS; i++) {
    const top = LANDING - DROP * i;
    const line = edge(START + TREAD * i);
    const next = edge(START + TREAD * (i + 1));

    // The last goes on down into the ground, which slopes.
    const foot = top - (i === STEPS - 1 ? 1.2 : DROP);
    // One in two is darker, so the flight still shows as steps from below.
    b.use(i % 2 ? RISER : RISER - 0x080808);

    for (let k = 1; k < line.length; k++) {
      const [p, q] = [line[k - 1], line[k]];

      if (p[0] === q[0] && p[1] === q[1]) continue;

      e.face(
        [
          [p[0], foot, p[1]],
          [q[0], foot, q[1]],
          [q[0], top, q[1]],
          [p[0], top, p[1]],
        ],
        [p[1] - q[1], 0, q[0] - p[0]]
      );
    }

    b.use(STEP);

    for (let k = 1; k < next.length; k++) {
      // The last straight one meets the first that goes round.
      const from = (n: number) =>
        line.length === next.length
          ? line[n]
          : line[n < next.length / 2 ? 0 : 1];

      const [p, q] = [from(k - 1), from(k)];

      if (next[k - 1][0] === next[k][0] && next[k - 1][1] === next[k][1])
        continue;

      e.face(
        [
          [p[0], top - DROP, p[1]],
          [q[0], top - DROP, q[1]],
          [next[k][0], top - DROP, next[k][1]],
          [next[k - 1][0], top - DROP, next[k - 1][1]],
        ],
        [0, 1, 0]
      );
    }
  }
}

/** Three globes on an iron standard. */
function lamp(e: Elevation, [u, v]: Span, foot: number) {
  const { b } = e;
  b.use(IRON);
  turned(
    b,
    e.place(u, v),
    [
      [0.42, foot],
      [0.25, foot + 0.34],
      [0.22, foot + 1.85],
      [0.05, foot + 2.05],
      [0.05, foot + 2.95],
    ],
    4
  );
  e.block(
    [u - 0.5, u + 0.5],
    [foot + 2.28, foot + 2.35],
    v + 0.04,
    v - 0.04,
    "upright"
  );
  b.use(GLOBE, 0xffffff);

  for (const [du, y] of [
    [0, foot + 3.12],
    [-0.48, foot + 2.58],
    [0.48, foot + 2.58],
  ])
    turned(
      b,
      e.place(u + du, v),
      [
        [0.1, y - 0.2],
        [0.23, y],
        [0.1, y + 0.2],
      ],
      5
    );
}

/** The walls beside the steps, and the four lamps on them. */
function parapets(e: Elevation) {
  const { b } = e;

  for (const [l, r, face] of [
    [15.8, 16.8, -1],
    [31.6, 32.6, 1],
  ]) {
    const middle = (l + r) / 2;

    // Its sides, sloping with the steps, with a coping on top.
    const slope: Span[] = [
      [0.1, 5.35],
      [1.9, 5.35],
      [7.4, 2.75],
    ];

    b.use(GRANITE);

    for (const [u, out] of [
      [l, -1],
      [r, 1],
    ])
      for (let i = 1; i < slope.length; i++) {
        const [p, q] = [slope[i - 1], slope[i]];

        e.face(
          [
            [u, -3, p[0]],
            [u, -3, q[0]],
            [u, q[1], q[0]],
            [u, p[1], p[0]],
          ],
          [out, 0, 0]
        );
      }

    b.use(LIGHT);
    b.loft(
      slope.map(([v, y]) =>
        [
          [l - 0.08, y],
          [r + 0.08, y],
          [r + 0.08, y + 0.24],
          [l - 0.08, y + 0.24],
        ].map(([u, h]) => e.at([u, h, v]))
      )
    );

    // A pier at the head of it, and a bigger one at its foot.
    for (const [v, half, low, high] of [
      [0.95, 0.62, 4.6, 5.95],
      [8.35, 0.98, -2.5, 2.9],
    ]) {
      b.use(GRANITE);
      e.block([middle - half, middle + half], [low, high], v + half, v - half);
      b.use(LIGHT);
      e.block(
        [middle - half - 0.12, middle + half + 0.12],
        [high - 0.28, high],
        v + half + 0.12,
        v - half - 0.12
      );
      e.block(
        [middle - half * 0.7, middle + half * 0.7],
        [high, high + 0.22],
        v + half * 0.7,
        v - half * 0.7
      );
      lamp(e, [middle, v], high + 0.2);
    }

    // Joints in its stone, and the way through under the north one.
    const flank = new Elevation(
      b,
      e.place(face < 0 ? l : r, face < 0 ? 0 : 7.4),
      e.place(face < 0 ? l : r, face < 0 ? 7.4 : 0)
    );

    b.use(GROOVE);

    for (let y = -0.9; y < 4.9; y += 0.62) {
      const long = y < 2.5 ? 7.3 : 1.9 + ((5.2 - y) / 2.6) * 5.5;
      const [from, to] = face < 0 ? [0.1, long] : [7.4 - long, 7.3];

      flank.face(
        [
          [from, y, 0.015],
          [to, y, 0.015],
          [to, y + 0.06, 0.015],
          [from, y + 0.06, 0.015],
        ],
        [0, 0, 1]
      );
    }

    if (face < 0) continue;

    const way: Opening = { u: [3.2, 6.6], y: [-1.6, 1.75], rise: 0.8 };
    b.use(DARK);
    flank.shape(
      [
        [3.2, -1.6],
        [6.6, -1.6],
        [6.6, 0.95],
        [6, 1.5],
        [4.9, 1.75],
        [3.8, 1.5],
        [3.2, 0.95],
      ],
      0.03,
      0
    );
    b.use(LIGHT);
    flank.surround(way, 0.5, 0.08, 0);
  }
}

/** The portico: four columns, four more behind, and what's over the door. */
function portico(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const wall = -3.2;

  for (const u of [17.4, 21.5, 26.3, 30.3]) {
    column(e, [u, -0.6], [LANDING, BEAM], 0.6, true);
    column(e, [u, -2.45], [LANDING, BEAM], 0.5);
  }

  // A course runs across over the door and its windows.
  b.use(LIGHT);
  e.moulding(
    [16.1, 30.95],
    [
      [wall + 0.02, 9.2],
      [wall + 0.16, 9.28],
      [wall + 0.16, 9.5],
      [wall + 0.02, 9.56],
    ]
  );
  e.surround({ u: [22.6, 25.1], y: [LANDING, 8.23] }, 0.34, wall + 0.2, wall);

  // The arms over the door, as a likeness, then its round-headed window.
  e.shape(
    [
      [22.75, 8.62],
      [24.95, 8.62],
      [24.6, 9.35],
      [23.85, 9.75],
      [23.1, 9.35],
    ],
    wall + 0.3,
    wall
  );
  e.disc(23.85, 9.15, 0.36, wall + 0.44, { sides: 10, back: wall });

  const light: Opening = { u: [23.05, 24.65], y: [10, 11.4], rise: 0.8 };
  dim(e, light, wall);
  b.use(LIGHT);
  e.surround(light, 0.3, wall + 0.2, wall);
  e.glaze(glass, light, { v: wall + 0.05, across: 3, rise: 0.7, lit: 1 });

  for (const u of [19.4, 28.3]) {
    b.use(LIGHT);
    e.disc(u, 10.6, 0.86, wall + 0.14, { sides: 14, back: wall });
    b.use(DARK, 0x5c5c5c);
    e.disc(u, 10.6, 0.62, wall + 0.16, { sides: 14 });
    framed(e, [u, 1.6], [5.55, 8.2], wall, "key");
  }

  // Lanterns hang between the columns.
  for (const u of [19.45, 23.9, 28.3]) {
    b.use(IRON);
    turned(
      b,
      e.place(u, -1.7),
      [
        [0.04, 11.4],
        [0.04, BEAM],
      ],
      3
    );
    b.use(GLOBE, 0xffffff);
    turned(
      b,
      e.place(u, -1.7),
      [
        [0.08, 11],
        [0.17, 11.12],
        [0.15, 11.42],
      ],
      5,
      true
    );
  }
}

/** The long row of seven columns, with a beam and a balustrade between them. */
function colonnade(e: Elevation) {
  const { b } = e;
  const [l, r, wall] = [36.78, 66.4, -3.58];
  const at = [41.3, 45.3, 49.2, 53.3, 57.2, 61.2, 65];

  for (const u of at) column(e, [u, -0.65], [FLOOR, BEAM], 0.58, true);

  b.use(MARBLE);
  e.block([l, r], [BEAM, CORNICE], -0.02, -1.35);
  b.use(LIGHT);
  e.block([l, r], [BEAM + 0.34, BEAM + 0.4], 0.02, -0.02, "hung");

  // The ceiling behind it, crossed by a beam at each column.
  b.use(0x7c7c7c);
  e.face(
    [
      [l, 13, -1.35],
      [r, 13, -1.35],
      [r, 13, wall],
      [l, 13, wall],
    ],
    [0, -1, 0]
  );
  b.use(MARBLE);

  for (const u of at)
    e.block([u - 0.4, u + 0.4], [BEAM, 13], -1.35, wall, "hung");

  // Balusters, from one column to the next.
  [l, ...at, r].forEach((u, i, all) => {
    if (!i) return;

    const [from, to] = [
      i === 1 ? l : all[i - 1] + 0.75,
      i === all.length - 1 ? r : u - 0.75,
    ];

    if (to - from < 0.6) return;
    b.use(LIGHT);
    e.moulding(
      [from, to],
      [
        [-0.18, 5.46],
        [-0.18, 5.68],
        [-0.62, 5.68],
      ],
      false
    );
    e.row([from + 0.1, to - 0.1], [FLOOR, 5.46], -0.3, 0.42, 0.19);
  });

  [39.6, 43.65, 47.65, 51.7, 55.7, 59.7, 63.75].forEach((u, i) => {
    framed(e, [u, 1.25], [5.2, 8.13], wall, i % 2 ? "gable" : "curve");
    framed(e, [u, 1.25], [9.45, 12.4], wall);

    // Under them the ground floor's have flat arches of long stones.
    b.use(LIGHT);
    e.face(
      [
        [u - 0.95, 3.55, 0.05],
        [u + 0.95, 3.55, 0.05],
        [u + 1.35, 4.25, 0.05],
        [u - 1.35, 4.25, 0.05],
      ],
      [0, 0, 1]
    );
    e.block([u - 0.26, u + 0.26], [3.45, 4.28], 0.16, 0, "hung");
  });
}

/** East, toward the forecourt. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = side(b, [0.0558956, -0.9984366], 34.085, 37.8);

  const south: Stretch[] = [
    [11.1, 12.6, 0],
    [12.6, 14.9, 0.4],
    [14.9, 16, 0],
  ];

  const north: Stretch[] = [
    [31.3, 32.6, 0.15],
    [32.6, 35, 0.4],
    [35, 36.75, 0.12],
  ];

  for (const stretch of [...south, ...north]) {
    dressed(e, stretch, { brackets: true, top: 18.95 });
    const middle = stretch[2] === 0.4;

    // Its windows break the courses.
    const u = stretch[0] < 20 ? 13.85 : 33.95;
    banded(e, stretch, [5, 12.4], middle ? [[u - 0.95, u + 0.95]] : []);
    banded(e, stretch, [-0.6, 4], middle ? [[u - 0.7, u + 0.7]] : []);

    if (!middle) continue;
    framed(e, [u, 1.35], [9.78, 11.73], stretch[2], "key");
    framed(e, [u, 1.35], [5.38, 8.23], stretch[2], "key");
    cartouche(e, u, 16.2, stretch[2]);
  }

  dressed(e, [16, 31.3, 0], { brackets: true, top: 18.4 });
  dressed(e, [36.78, 66.4, 0], { brackets: true, top: 15.15 });

  for (const u of [19.35, 23.85, 28.35])
    framed(e, [u, 1.7], [15.03, 16.33], 0, "key");

  portico(e, glass);
  steps(e);
  parapets(e);
  colonnade(e);

  // The north corner, stepped forward, round its arched window.
  const corner: Stretch[] = [
    [66.4, 68.7, -0.38],
    [68.72, 71.5, 1],
    [71.5, 73.9, 0],
    [73.9, 76.7, 1],
    [76.72, 78.75, -0.4],
  ];

  for (const [i, stretch] of corner.entries()) {
    dressed(e, stretch, { brackets: true, top: 18.95 });

    if (i === 2) continue;
    const u = i ? 77.7 : 67.95;

    const gaps: Span[] = i % 4 ? [] : [[u - 0.6, u + 0.6]];
    banded(e, stretch, [5, 12.4], gaps);
    banded(e, stretch, [-0.3, 4], gaps);
  }

  arched(e, glass, 72.7, 0, [2.35, 1.12], { foot: FLOOR, half: 0.92 });

  // Flagpoles stand on the attic.
  for (const [u, high] of [
    [15.2, 26.5],
    [23.9, 27.5],
    [32.3, 26.5],
    [69.5, 27],
  ]) {
    b.use(POLE);
    turned(
      b,
      e.place(u, -2.2),
      [
        [0.1, 18.4],
        [0.05, high],
      ],
      5
    );
  }
}

/** North, toward the library. */
function library(b: ModelBuilder, glass: PaneBuilder) {
  const e = side(b, [-0.998453, -0.055597], 52.107, 43.8);

  for (const stretch of [
    [14.8, 17.7, 0.8],
    [17.72, 19.6, 1.2],
    [19.6, 22.4, 1.6],
    [22.4, 24.1, 1.2],
    [24.12, 27.2, 0.8],
    [75.4, 78.1, 0.4],
    [78.12, 84.9, 1.2],
    [84.92, 87.4, 0.4],
  ] satisfies Stretch[])
    dressed(e, stretch, { course: 3.7 });

  arched(e, glass, 21.05, 1.6, [2.75, 1.5]);
  arched(e, glass, 81.7, 1.2, [2.75, 1.5]);
  dressed(e, [27.2, 75.4, 0], { course: 3.65 });

  // Two long rows of windows, joined under their sills by a course.
  b.use(LIGHT);
  e.moulding(
    [27.2, 75.4],
    [
      [0.02, 8.85],
      [0.12, 8.92],
      [0.12, 9.1],
      [0.02, 9.15],
    ],
    false
  );

  for (const [l, r, y] of [
    [28.7, 74.25, 9.58],
    [28.7, 36.4, 5.28],
    [43.6, 74.25, 5.28],
  ])
    e.block([l, r], [y, y + 0.26], 0.2, 0);
}

/** West, toward Museum Street. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const e = side(b, [-0.055855, 0.998439], 44.146, 34.4);

  for (const stretch of [
    [0, 2.6, 1],
    [2.62, 9.3, 1.8],
    [9.32, 11.9, 1],
    [44.7, 49.1, 0.8],
    [59.9, 64.4, 0.6],
    [64.42, 67.6, -0.4],
  ] satisfies Stretch[])
    dressed(e, stretch, { course: 3.7 });

  arched(e, glass, 5.9, 1.8, [2.75, 2.1]);

  dressed(e, [11.9, 44.7, 0], { course: 3.75 });
  dressed(e, [49.1, 59.9, 0], { course: 3.75 });

  [17.15, 20.45, 23.75, 33.1, 36.4, 39.7, 43.05].forEach((u, i) =>
    framed(
      e,
      [u, 1.3],
      [5.33, 8.2],
      0,
      i % 2 ? (i === 3 ? "curve" : "gable") : i === 4 ? "gable" : "curve"
    )
  );
  framed(e, [13.8, 1.3], [5.33, 8.2], 0);
  framed(e, [47.05, 1.2], [5.13, 7.33], 0.8, "gable");
  framed(e, [62.5, 1.2], [5.03, 7.23], 0.6, "gable");

  // The middle window, in three, under one wide pediment.
  b.use(LIGHT);
  e.block([25.8, 31], [8.45, 8.7], 0.5, 0);
  e.band(
    [
      [27.2, 8.7],
      [28.4, 9.25],
      [29.6, 8.7],
    ],
    0.17,
    0.5,
    0
  );
  e.block([26.1, 30.7], [4.65, 4.98], 0.4, 0);

  // Four half columns between three windows.
  for (const u of [50.1, 53.15, 56.25, 59.3])
    column(e, [u, 0.12], [3.85, 12.6], 0.46);

  for (const u of [51.6, 54.7, 57.85])
    framed(e, [u, 1.2], [5.03, 7.53], 0, "gable");
}

/** South, where the Beehive is. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const e = side(b, [0.998367, 0.057129], 35.475, 23.8);

  for (const stretch of [
    [2.6, 5.2, 1.6],
    [5.3, 12.4, 2.8],
    [12.42, 14.9, 1.6],
    [53.9, 57, 1.4],
    [57, 58.5, 2.6],
    [58.5, 63.6, 2.2],
    [63.6, 65.2, 2.6],
    [65.2, 67.9, 1.6],
  ] satisfies Stretch[])
    dressed(e, stretch, { course: 3.7 });

  arched(e, glass, 8.85, 2.8, [2.75, 3.1]);
  dressed(e, [14.9, 53.9, 0], { course: 2.75 });
  b.use(LIGHT);
  e.moulding(
    [14.9, 53.9],
    [
      [0.02, 7.5],
      [0.12, 7.56],
      [0.12, 7.75],
      [0.02, 7.8],
    ],
    false
  );
}

const corner = (u: number, v: number): Place => {
  const [r0, r1] = [0.0558956, -0.9984366];
  const [s, d] = [u - 34.085, v + 37.8];

  return [r0 * s - r1 * d, r1 * s + r0 * d];
};

export const parliamentHouse: Civic = {
  id: "parliamentHouse",
  name: "Parliament House",
  osm: 47111869,
  site: [1748767.2, 5428872.5, 13],
  // The front steps, which it has as a ramp.
  gone: [
    {
      outline: [
        corner(15.7, -0.45),
        corner(32.75, -0.45),
        corner(32.75, 7.2),
        corner(35.4, 7.2),
        corner(35.4, 14.5),
        corner(12.8, 14.5),
        corner(12.8, 7.2),
        corner(15.7, 7.2),
      ],
      high: 6,
    },
  ],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    front(b, glass);
    library(b, glass);
    back(b, glass);
    south(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { CLEAR, pane } from "./havanaBar";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import {
  between,
  deck,
  joints,
  outside,
  panes,
  patch,
  run,
} from "./southParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Ashleigh Court, where Riddiford and Rintoul Streets part: built as the Langham
// Private Hotel in 1907, a wedge of plastered brick with shops under homes.
//
// Riddiford Street's side and the end are off Heritage New Zealand's photos
// (James Jacobs 2017, Miranda Williamson 2021, T Jagannath 2023), and Rintoul
// Street's off photos of 2015 on Wikimedia Commons. Sizes are from the
// council's aerial photos of 2022. It was wrapped up for work in April 2025,
// and is drawn as it was before and is meant to be after.
//
// Guessed: the rooms behind the shops' glass, how far the verandah comes out,
// and the ground floor on Rintoul Street behind its trees. Of the shops' names
// only the bar's sign on the corner is on it, as it was still there in 2025.

const CREAM = 0xa2a2a2;
const LILAC = 0x6e6e6e;
const JOINT = 0x525252;
const WORN = 0x8a8a8a;
const WHITE = 0xc2c2c2;
const COPING = 0x7c7c7c;
const GREEN = 0x464646;
const SHADE = 0x3e3e3e;

/** Its corners: south-east, both of the blunt north end's, and south-west. */
const EAST: Place = [6.1, 8.18];
const TIP: Place = [-0.2, -21.3];
const NOSE: Place = [-2.2, -21.35];
const WEST: Place = [-9.2, 6.6];
const BACK: Place = [0.8, 9.2];

const FLOOR = -0.2;

/** Where the verandah's roof meets the wall. */
const LEDGE = 4.35;
const STRING = 7.85;
const SPRING = 10.65;
const CORNICE = 12.2;
const TOP = 13.3;

/** Half of what a gable covers, to the middles of its pilasters. */
const GABLE = 2.08;

type Kind = "plain" | "gable" | "centre";

interface Bay {
  at: number;
  kind: Kind;
}

const bays = (list: readonly [number, Kind][]) =>
  list.map(([at, kind]): Bay => ({ at, kind }));

const RIDDIFORD = bays([
  [2.5, "plain"],
  [7, "gable"],
  [11.35, "plain"],
  [15, "centre"],
  [18.65, "plain"],
  [23, "gable"],
  [27.5, "plain"],
]);

const RINTOUL = bays([
  [2.8, "plain"],
  [7.4, "gable"],
  [11.95, "plain"],
  [17.25, "plain"],
  [22.2, "gable"],
]);

const around = (at: number, half: number): Span => [at - half, at + half];

const arches = ({ at, kind }: Bay): Opening[] =>
  kind === "centre"
    ? [{ u: around(at, 0.78), y: [9.1, 11.15], rise: 0.5 }]
    : [-0.72, 0.72].map((off) => ({
        u: around(at + off, 0.42),
        y: [9.1, 11.07],
        rise: 0.42,
      }));

/** The first floor's doors, which on Rintoul Street are mostly windows now. */
const doorway = ({ at, kind }: Bay): Opening =>
  kind === "centre"
    ? { u: around(at, 0.8), y: [5.45, 7.3] }
    : { u: around(at, 0.62), y: [4.5, 7.3] };

/** Plaster round a round-headed window, from the line its arch springs from. */
function arched(e: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = e;
  const middle = (hole.u[0] + hole.u[1]) / 2;
  const wide = hole.u[1] - hole.u[0] > 1;
  panes(e, glass, hole, {
    paint: GREEN,
    across: wide ? 2 : 1,
    up: [wide ? 0.62 : 0.5],
    lit: 0.45,
    seed: middle * 13 + e.length,
  });

  if (wide) {
    b.use(CREAM);
    e.band(head(hole), 0.26, 0.1);
    b.use(WHITE);
    e.block([hole.u[0] - 0.1, hole.u[1] + 0.1], [8.92, 9.05], 0.12);

    return;
  }

  b.use(WHITE);
  e.band(
    Array.from({ length: 8 }, (_, i): Span => {
      const angle = Math.PI * (1 - i / 7);

      return [middle + Math.cos(angle) * 0.42, SPRING + Math.sin(angle) * 0.42];
    }),
    0.17,
    0.09,
    0,
    false
  );
  e.shape(
    [
      [middle - 0.07, 11.02],
      [middle + 0.07, 11.02],
      [middle + 0.13, 11.56],
      [middle - 0.13, 11.56],
    ],
    0.15
  );
}

/** A fluted pilaster of the top floor, its capital and its base. */
function pilaster(e: Elevation, at: number, half = 0.24) {
  const { b } = e;
  b.use(WHITE);
  e.block(around(at, half), [8.75, 11.75], 0.14, 0, "upright");
  e.block(around(at, half + 0.07), [8.5, 8.8], 0.2);
  e.shape(
    [
      [at - half, 11.5],
      [at + half, 11.5],
      [at + half + 0.11, 11.78],
      [at - half - 0.11, 11.78],
    ],
    0.24
  );
  e.block(around(at, half + 0.02), [11.78, CORNICE], 0.2);
  b.use(0x969696);

  for (let i = 0; i < 4; i++) {
    const u = at + (i - 1.5) * half * 0.42;
    patch(e, [u - 0.018, u + 0.018], [8.95, 11.3], 0.145);
  }
}

/** A door or window of the first floor, and the little gable over it. */
function doorOf(
  e: Elevation,
  glass: PaneBuilder,
  bay: Bay,
  round: boolean,
  shut: number
) {
  const { b } = e;
  const hole = doorway(bay);
  const { at } = bay;
  const [l, r] = hole.u;
  const sill = hole.y[0] + shut;

  panes(
    e,
    glass,
    { u: hole.u, y: [sill, 7.3] },
    {
      paint: GREEN,
      across: 4,
      up: [shut > 1 ? 0.6 : 0.73, 0.36],
      frame: 0.07,
      lit: 0.5,
      seed: at * 17 + e.length,
    }
  );
  b.use(GREEN);
  patch(e, around(at, 0.06), [sill, 7.3], -0.08);

  if (shut) {
    b.use(WORN);
    e.block([l, r], [hole.y[0], sill], -0.06, -0.18);
  }

  if (bay.kind === "centre") return;

  b.use(LILAC);
  e.surround(hole, 0.2, 0.1);
  e.shape(
    [
      [at - 0.09, 7.24],
      [at + 0.09, 7.24],
      [at + 0.15, 7.72],
      [at - 0.15, 7.72],
    ],
    0.2
  );

  // Its gable, on the ledge.
  const wide = 0.95;

  const line: Span[] = round
    ? Array.from({ length: 7 }, (_, i): Span => {
        const t = -1 + i / 3;

        return [at + t * wide, 8.42 + 0.42 * (1 - t * t)];
      })
    : [
        [at - wide, 8.42],
        [at, 8.88],
        [at + wide, 8.42],
      ];

  b.use(WHITE);
  e.shape(line, 0.3);
  b.use(SHADE);
  e.face(
    line.map(([u, y]): Vec => [
      at + (u - at) * 0.66,
      8.43 + (y - 8.42) * 0.6,
      0.31,
    ]),
    [0, 0, 1]
  );
  b.use(COPING);
  e.band(line, 0.09, 0.52, 0);
}

/** A little iron balcony that swells at its foot. */
function balcony(e: Elevation, at: number) {
  const { b } = e;
  const wide = around(at, 0.98);
  const out = 0.55;
  b.use(GREEN);
  e.block(wide, [4.36, 4.46], out);
  e.block(wide, [5.38, 5.43], out, out - 0.05);

  for (const u of wide)
    e.block([u - 0.025, u + 0.025], [5.38, 5.43], out, 0, "upright");

  const bow: Span[] = [
    [out, 4.46],
    [out + 0.12, 4.78],
    [out - 0.02, 5.4],
  ];

  for (let i = 1; i < bow.length; i++) {
    const [[v, y], [w, z]] = [bow[i - 1], bow[i]];

    for (let k = 0; k <= 8; k++) {
      const u = wide[0] + ((wide[1] - wide[0]) * k) / 8;

      e.face(
        [
          [u - 0.013, y, v],
          [u + 0.013, y, v],
          [u + 0.013, z, w],
          [u - 0.013, z, w],
        ],
        [0, 0, 1]
      );
    }

    for (const [u, side] of [
      [wide[0], -1],
      [wide[1], 1],
    ])
      for (const share of [0.6])
        e.face(
          [
            [u, y, v * share - 0.013],
            [u, y, v * share + 0.013],
            [u, z, w * share + 0.013],
            [u, z, w * share - 0.013],
          ],
          [side, 0, 0]
        );
  }
}

/** Brackets under a cornice, along a wall. */
const brackets = (e: Elevation, [l, r]: Span) => {
  e.b.use(WHITE);
  e.row([l, r], [CORNICE + 0.02, 12.42], 0.4, 0.78, 0.22, 0);
};

/** What crowns a gabled bay: a raking cornice, and a shield hung with swags. */
function gable(e: Elevation, at: number) {
  const { b } = e;
  const [l, r] = around(at, GABLE + 0.36);
  const peak = 14.18;
  const pitch = (peak - 12.72) / (GABLE + 0.36);

  const line: Span[] = [
    [l, 12.72],
    [at, peak],
    [r, 12.72],
  ];

  b.use(CREAM);
  e.shape(
    [[l + 0.1, CORNICE], [r - 0.1, CORNICE], ...line.toReversed()],
    0.03,
    -0.5
  );
  // Its back, over the roof.
  b.use(COPING);
  e.face(
    [[l, 12.4], [r, 12.4], ...line.toReversed()].map(([u, y]): Vec => [
      u,
      y,
      -0.5,
    ]),
    [0, 0, -1]
  );

  b.use(WHITE);
  e.band(line, 0.16, 0.5, 0);

  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const u = at + side * (0.3 + i * 0.5);
      const [p, q] = [u - 0.09, u + 0.09];
      const under = (k: number) => peak - Math.abs(k - at) * pitch;

      e.shape(
        [
          [p, under(p) - 0.24],
          [q, under(q) - 0.24],
          [q, under(q)],
          [p, under(p)],
        ],
        0.36
      );
    }

  b.use(COPING);
  e.band(
    line.map(([u, y]): Span => [u, y + 0.18]),
    0.13,
    0.6,
    -0.55
  );

  // The ends of the cornice, on the pilasters.
  for (const side of [-1, 1]) {
    const u = at + side * GABLE;
    b.use(WHITE);
    e.moulding(around(u, 0.4), [
      [0, 12.2],
      [0.24, 12.22],
      [0.3, 12.4],
      [0.52, 12.46],
      [0.52, 12.64],
      [0, 12.66],
    ]);
  }

  b.use(LILAC);

  const crest = (k: number, y: number): Span[] => [
    [at - 0.32 * k, y + 0.42 * k],
    [at - 0.42 * k, y + 0.1 * k],
    [at - 0.3 * k, y - 0.32 * k],
    [at, y - 0.52 * k],
    [at + 0.3 * k, y - 0.32 * k],
    [at + 0.42 * k, y + 0.1 * k],
    [at + 0.32 * k, y + 0.42 * k],
    [at, y + 0.56 * k],
  ];

  e.shape(crest(1, 12.66), 0.16, 0.03);

  for (const side of [-1, 1]) {
    const swag = Array.from({ length: 5 }, (_, i): Span => {
      const t = i / 4;

      return [
        at + side * (0.42 + t * 0.95),
        12.78 - 0.3 * t - 0.62 * t * (1 - t),
      ];
    });

    e.band(side > 0 ? swag : swag.toReversed(), 0.13, 0.12, 0.03, false);
    e.shape(
      [
        [at + side * 1.36 - 0.06, 12.62],
        [at + side * 1.36 - 0.1, 12.2],
        [at + side * 1.36 + 0.1, 12.2],
        [at + side * 1.36 + 0.06, 12.62],
      ],
      0.1,
      0.03
    );
  }

  b.use(WHITE);
  e.shape(crest(0.66, 12.68), 0.19, 0.16);
  b.use(GREEN);
  patch(e, around(at, 0.25), [12.62, 12.74], 0.195);
}

/** A round-topped crown: over the middle bay, and over the blunt end. */
function crown(
  e: Elevation,
  at: number,
  [half, foot, peak]: readonly [number, number, number],
  steps: number
) {
  const { b } = e;
  const rise = peak - foot;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const reach = Math.asin(Math.min(half / radius, 1));

  const arc = (size: number) =>
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const turn = -reach + (2 * reach * i) / steps;

      return [
        at + Math.sin(turn) * size,
        peak - radius + Math.cos(turn) * size,
      ];
    });

  const line = arc(radius);
  b.use(CREAM);
  e.shape(line.toReversed(), 0.05, -0.5);
  b.use(COPING);
  e.face(
    line.map(([u, y]): Vec => [u, y, -0.5]),
    [0, 0, -1]
  );
  b.use(WHITE);
  e.band(line, 0.13, 0.42, 0);

  const small = Math.round((2 * reach * radius) / 0.42);

  for (let i = 1; i < small; i++) {
    const turn = -reach + (2 * reach * i) / small;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];

    e.shape(
      [
        [-0.07, -0.2],
        [0.07, -0.2],
        [0.07, 0],
        [-0.07, 0],
      ].map(([u, y]): Span => [
        at + sin * (radius + y) + cos * u,
        peak - radius + cos * (radius + y) - sin * u,
      ]),
      0.3,
      0.05
    );
  }

  b.use(COPING);
  e.band(arc(radius + 0.13), 0.12, 0.5, -0.55);
}

/** The scrolls in the middle's crown, and the year under its window. */
function middle(e: Elevation, at: number) {
  const { b } = e;
  crown(e, at, [1.95, 13.02, 14.35], 14);
  b.use(LILAC);
  e.shape(
    [
      [at - 0.16, 13.12],
      [at + 0.16, 13.12],
      [at + 0.1, 13.62],
      [at + 0.2, 13.78],
      [at - 0.2, 13.78],
      [at - 0.1, 13.62],
    ],
    0.13,
    0.05
  );

  for (const side of [-1, 1])
    for (const [off, y, size] of [
      [0.42, 13.5, 0.2],
      [0.82, 13.36, 0.17],
      [1.15, 13.24, 0.12],
    ]) {
      const ring = Array.from({ length: 6 }, (_, i): Span => {
        const angle = side * (i / 5) * Math.PI * 1.7 + Math.PI / 2;

        return [
          at + side * off + Math.cos(angle) * size,
          y + Math.sin(angle) * size,
        ];
      });

      e.band(side > 0 ? ring.toReversed() : ring, 0.065, 0.12, 0.05, false);
    }

  // Banded piers on both floors, and a flat arch of long stones.
  b.use(LILAC);

  for (const side of [-1, 1]) {
    const u: Span = side < 0 ? [at - 1.95, at - 1.24] : [at + 1.24, at + 1.95];

    e.block(u, [8.5, 12], 0.1, 0, "upright");
    e.block(u, [LEDGE, STRING], 0.12, 0, "upright");
  }

  patch(e, around(at, 1.25), [11.62, 12], 0.09);
  b.use(LILAC);

  for (const side of [-1, 1])
    e.face(
      [
        [at + side * 1.25, 10.9, 0.09],
        [at + side * 1.25, 11.65, 0.09],
        [at + side * 0.3, 11.65, 0.09],
        [at + side * 0.88, 11.3, 0.09],
      ],
      [0, 0, 1]
    );
  b.use(JOINT);

  for (const side of [-1, 1]) {
    const u: Span = side < 0 ? [at - 1.95, at - 1.24] : [at + 1.24, at + 1.95];

    joints(e, u, [8.5, 12], 0.34, 0.105);
    joints(e, u, [LEDGE, STRING], 0.34, 0.125);
  }

  b.use(GREEN);
  e.block(around(at, 0.72), [7.82, 8.72], 0.14, 0);
  b.use(WHITE);
  e.letters("A.D.", [at, 8.34, 0.145], 0.27, { depth: 0.02, flat: true });
  e.letters("1907", [at, 7.93, 0.145], 0.31, { depth: 0.02, flat: true });
}

/** A street side over its ground floor. */
function upper(
  e: Elevation,
  glass: PaneBuilder,
  list: readonly Bay[],
  {
    foot,
    extra = [],
    shut,
    end,
  }: {
    foot: number;
    extra?: readonly Opening[];
    /** How much of a doorway's foot is filled in, by its number. */
    shut: (i: number) => number;
    /** The pilasters at its corners. */
    end: readonly number[];
  }
) {
  const { b, length } = e;
  const all: Span = [0, length];
  const high = list.flatMap(arches);
  const holes = [...high, ...list.map(doorway), ...extra];
  b.use(CREAM);
  e.skin(all, [foot, 12.7], 0, holes, -0.2);

  // The lower half of the top floor is darker, with a white line over it.
  const middles = list.filter(({ kind }) => kind === "centre");

  const clear = [
    ...high,
    ...middles.map(({ at }): Opening => ({
      u: around(at, 1.24),
      y: [8.5, 12],
    })),
    ...extra,
  ];

  b.use(LILAC);
  between(
    e,
    all,
    [8.45, 9.1],
    0.02,
    middles.map(({ at }) => ({ u: around(at, 1.2), y: [8, 9.2] }))
  );
  between(e, all, [9.1, SPRING], 0.02, clear);
  b.use(WHITE);

  let from = 0;

  const breaks: Span[] = [
    ...high.flatMap(({ u }) => (u[1] - u[0] < 1 ? [u] : [])),
    ...middles.map(({ at }) => around(at, 1.95)),
    ...extra.flatMap(({ u, y }) => (y[1] > 10 ? [u] : [])),
    [length, length],
  ];

  for (const [l, r] of breaks.toSorted((p, q) => p[0] - q[0])) {
    if (l - from > 0.05)
      e.moulding(
        [from, l],
        [
          [0, SPRING - 0.07],
          [0.09, SPRING - 0.07],
          [0.09, SPRING + 0.05],
          [0, SPRING + 0.05],
        ],
        false
      );
    from = Math.max(from, r);
  }

  b.use(CREAM);
  e.block(all, [11.66, 11.74], 0.05);

  for (const hole of high) arched(e, glass, hole);

  list.forEach((bay, i) => {
    doorOf(e, glass, bay, bay.kind === "gable", shut(i));

    if (bay.kind !== "gable") return;

    const span = around(bay.at, GABLE - 0.24);
    b.use(JOINT);
    joints(e, span, [8.6, SPRING - 0.07], 0.4, 0.026, high);
    b.use(WORN);
    joints(e, span, [foot > 4 ? foot : 4.9, 7.6], 0.46, 0.008, [
      { u: around(bay.at, 0.84), y: [4, 8] },
    ]);
    gable(e, bay.at);
  });

  for (const { at } of middles) middle(e, at);

  const gables = list.flatMap(({ at, kind }) => (kind === "gable" ? [at] : []));
  const sides = gables.flatMap((at) => [at - GABLE, at + GABLE]);

  for (const at of [...sides, ...end]) {
    pilaster(e, at);
    b.use(LILAC);
    e.block(around(at, 0.33), [foot > 4 ? foot : 3.95, STRING], 0.13);
    b.use(JOINT);
    joints(e, around(at, 0.33), [LEDGE, STRING], 0.5, 0.135);
  }

  // The cornice stops where the gables are.
  const cuts = gables.map((at) => around(at, GABLE + 0.4));

  let start = 0.1;

  for (const [l, r] of [...cuts, [length - 0.1, length] satisfies Span]) {
    if (l - start > 0.6) brackets(e, [start, l - 0.05]);
    start = r + 0.05;
  }
}

const CROWN: Span[] = [
  [0, 12.2],
  [0.1, 12.2],
  [0.1, 12.42],
  [0.48, 12.44],
  [0.48, 12.62],
  [0.58, 12.72],
];

const COPE: Span[] = [
  [0.58, 12.72],
  [0.58, 12.8],
  [0.06, 12.9],
  [0.06, 13.12],
  [0.14, 13.14],
  [0.14, TOP],
  [-0.4, TOP],
  [-0.4, 12.5],
];

const LINE: Span[] = [
  [0, STRING],
  [0.1, STRING],
  [0.1, 7.98],
  [0.2, 7.98],
  [0.2, 8.08],
  [0.42, 8.14],
  [0.5, 8.3],
];

const LID: Span[] = [
  [0.5, 8.3],
  [0.5, 8.38],
  [0, 8.5],
];

/** The mouldings that go round the corners. */
function mouldings(b: ModelBuilder, east: Elevation, west: Elevation) {
  const [e1, e2] = [7, 23].map((at) => around(at, GABLE + 0.4));
  const [w1, w2] = [7.4, 22.2].map((at) => around(at, GABLE + 0.4));

  for (const path of [
    [east.place(0, 0), east.place(e1[0], 0)],
    [east.place(e1[1], 0), east.place(e2[0], 0)],
    [east.place(e2[1], 0), TIP, NOSE, west.place(w1[0], 0)],
    [west.place(w1[1], 0), west.place(w2[0], 0)],
    [west.place(w2[1], 0), WEST],
  ]) {
    b.use(WHITE);
    run(b, path, CROWN);
    b.use(COPING);
    run(b, path, COPE);
  }

  for (const path of [
    [east.place(0, 0), east.place(13.62, 0)],
    [east.place(16.38, 0), TIP, NOSE, WEST],
  ]) {
    b.use(WORN);
    run(b, path, LINE);
    b.use(COPING);
    run(b, path, LID);
  }

  b.use(CREAM);
  run(
    b,
    [WEST, BACK, EAST],
    COPE.map(([out, y]): Span => [Math.min(out, 0.04), y])
  );

  // Small teeth under the ledge.
  b.use(WHITE);

  for (const [e, spans] of [
    [
      east,
      [
        [0.05, 13.6],
        [16.4, 30.1],
      ],
    ],
    [west, [[0.05, 28.7]]],
  ] satisfies [Elevation, Span[]][])
    for (const [l, r] of spans) e.row([l, r], [7.99, 8.09], 0.24, 0.48, 0.24);
}

/** The blunt end, with its three panels: the bar's name is on the lowest. */
function nose(b: ModelBuilder) {
  const e = new Elevation(b, TIP, NOSE);
  const { length } = e;
  const at = length / 2;
  b.use(CREAM);
  e.skin([0, length], [LEDGE - 0.5, 12.7], 0, []);
  b.use(LILAC);
  patch(e, [0, length], [LEDGE - 0.5, STRING], 0.015);
  patch(e, [0, length], [8.45, SPRING], 0.015);
  b.use(JOINT);
  joints(e, [0, length], [LEDGE, STRING], 0.36, 0.02, [
    { u: around(at, 0.75), y: [5.3, 7.4] },
  ]);
  b.use(WHITE);
  e.block([0, length], [SPRING - 0.07, SPRING + 0.05], 0.07);

  for (const u of [0.13, length - 0.13]) pilaster(e, u, 0.13);

  e.row([0.05, length - 0.05], [CORNICE + 0.02, 12.42], 0.4, 0.4, 0.17, 0);
  crown(e, at, [length / 2 + 0.28, 13.02, 13.68], 10);

  for (const [low, high, half, rim] of [
    [11, 11.62, 0.62, GREEN],
    [9.35, 10.3, 0.62, GREEN],
    [5.45, 7.25, 0.72, 0x5c5c5c],
  ]) {
    b.use(rim);
    e.block(around(at, half + 0.07), [low - 0.07, high + 0.07], 0.09);
    b.use(0xc8c8c8, 0x141414);
    patch(e, around(at, half), [low, high], 0.095);
  }

  // The bar's name, in an arch over what it is.
  b.use(SHADE);

  const name = "RUBIA EXPRESS";

  [...name].forEach((letter, i) => {
    const turn = -1.12 + (2.24 * i) / (name.length - 1);
    const [u, y] = [at + Math.sin(turn) * 0.54, 6.35 + Math.cos(turn) * 0.54];

    if (letter !== " ")
      e.letters(letter, [u, y - 0.03, 0.1], 0.1, {
        depth: 0.01,
        flat: true,
        weight: 0.2,
      });
  });

  e.letters("CAFE", [at, 6.18, 0.1], 0.27, {
    depth: 0.01,
    flat: true,
    weight: 0.24,
  });
  // The accent on its last letter.
  e.shape(
    [
      [at + 0.36, 6.47],
      [at + 0.41, 6.47],
      [at + 0.48, 6.54],
      [at + 0.42, 6.54],
    ],
    0.102,
    0.1
  );
  e.letters("& BAR", [at, 5.74, 0.1], 0.27, {
    depth: 0.01,
    flat: true,
    weight: 0.24,
  });
}

/** How far the verandah comes out, and how far along Rintoul Street it goes. */
const REACH = 2.55;
const STOP = 2.05;

function verandah(b: ModelBuilder, east: Elevation, west: Elevation) {
  // Its edge goes round the end in a curve: each point has one on the wall.
  const turn = (corner: Place, from: Place, to: Place) => {
    const [a, c] = [from, to].map(([x, z]) =>
      Math.atan2(z - corner[1], x - corner[0])
    );

    return Array.from({ length: 6 }, (_, i): [Place, Place] => {
      const angle = a + ((c - a) * i) / 5;

      return [
        [
          corner[0] + Math.cos(angle) * REACH,
          corner[1] + Math.sin(angle) * REACH,
        ],
        corner,
      ];
    });
  };

  const end = new Elevation(b, TIP, NOSE);

  const edge: [Place, Place][] = [
    [east.place(-0.1, REACH), east.place(-0.1, 0)],
    ...turn(TIP, east.place(east.length, REACH), end.place(0, REACH)),
    ...turn(NOSE, end.place(end.length, REACH), west.place(0, REACH)),
    [west.place(STOP, REACH), west.place(STOP, 0)],
  ];

  const [high, low] = [LEDGE - 0.02, 3.98];
  const at = ([x, z]: Place, y: number): Vec => [x, y, z];

  for (let i = 1; i < edge.length; i++) {
    const [[p, s], [q, t]] = [edge[i - 1], edge[i]];

    const top = [at(p, low), at(q, low), at(t, high), at(s, high)];
    const middle: Vec = [(p[0] + s[0]) / 2, 0, (p[1] + s[1]) / 2];
    b.use(0x6e6e6e);
    b.polygon([middle[0], -20, middle[2]], top);
    b.use(0x565656, 0x161616);
    b.polygon(
      [middle[0], 40, middle[2]],
      top.map(([x, y, z]): Vec => [x, y - 0.08, z])
    );
  }

  const line = edge.map(([p]) => p);
  b.use(GREEN);
  run(b, line, [
    [-0.06, 3.86],
    [0.04, 3.86],
    [0.1, 3.94],
    [0.1, 4.02],
    [-0.06, 4.03],
  ]);
  run(b, line, [
    [-0.05, 3.2],
    [0.04, 3.2],
    [0.04, 3.31],
    [-0.05, 3.31],
  ]);

  // Coloured glass between its rails, on the long side and then round the end.
  const tones = [0x70, 0x5a, 0x80, 0x5e];
  let k = 0;

  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    const n = Math.max(1, Math.round(e.length / 0.98));

    for (let j = 0; j < n; j++) {
      const [l, r] = [j, j + 1].map((m) => (e.length * m) / n);
      const tone = tones[k++ % tones.length];
      b.use(tone * 0x010101, Math.round(tone * 0.12) * 0x010101);
      patch(e, [l, r], [3.31, 3.86], 0);
      b.use((tone - 0x10) * 0x010101);
      e.face(
        [
          [l, 3.31, -0.02],
          [r, 3.31, -0.02],
          [r, 3.86, -0.02],
          [l, 3.86, -0.02],
        ],
        [0, 0, -1]
      );
      b.use(GREEN);
      patch(e, [l - 0.03, l + 0.03], [3.31, 3.86], 0.02);
    }
  }

  const posts: Place[] = [
    ...[0.15, 3.35, 6.6, 9.85, 13.05, 16.3, 19.5, 22.75, 26.1].map((u) =>
      east.place(u, REACH - 0.08)
    ),
    ...[1, 4, 7, 10].map((i): Place => {
      const [p, s] = edge[Math.min(i, edge.length - 2)];

      return [p[0] + (s[0] - p[0]) * 0.03, p[1] + (s[1] - p[1]) * 0.03];
    }),
    west.place(STOP - 0.1, REACH - 0.08),
  ];

  b.use(GREEN);

  for (const [x, z] of posts)
    b.loft(
      [
        [-1, 0.115],
        [0.4, 0.125],
        [0.85, 0.075],
        [2.88, 0.055],
        [3.2, 0.125],
      ].map(([y, radius]) =>
        Array.from({ length: 5 }, (_, i): Vec => {
          const angle = (i / 5) * Math.PI * 2;

          return [
            x + Math.cos(angle) * radius,
            y,
            z + Math.sin(angle) * radius,
          ];
        })
      ),
      { caps: false }
    );
}

/** The shops' windows, each under a flat arch, between white piers. */
function shops(b: ModelBuilder, glass: PaneBuilder, e: Elevation) {
  const holes: Opening[] = [
    { u: [0.65, 4.35], y: [0.32, 2.62], rise: 0.36 },
    { u: [5.05, 8.65], y: [0.32, 2.62], rise: 0.36 },
    { u: [9.35, 12.65], y: [0.32, 2.62], rise: 0.36 },
    { u: [17.25, 20.85], y: [0.32, 2.62], rise: 0.36 },
    { u: [21.55, 24.05], y: [0.32, 2.62], rise: 0.36 },
    { u: [24.35, 26.85], y: [0.32, 2.62], rise: 0.36 },
    { u: [27.15, 29.65], y: [0.32, 2.62], rise: 0.36 },
  ];

  const way: Opening = { u: [14.25, 15.75], y: [FLOOR, 2.3] };
  const all: Span = [0, e.length];
  b.use(0x8e8e8e);
  e.skin(all, [-1.2, LEDGE], 0, [...holes, way], -0.24);

  holes.forEach((hole, i) => {
    const [l, r] = hole.u;
    pane(e, glass, hole, -0.16, CLEAR);
    b.use(0xb8b8b8);

    // The board over it, where a shop's name goes.
    e.face(
      [
        [l + 0.1, 2.72, 0.02],
        [r - 0.1, 2.72, 0.02],
        [r - 0.1, 3.3, 0.02],
        [l + 0.1, 3.3, 0.02],
      ],
      [0, 0, 1]
    );
    b.use(GREEN);
    e.band(head(hole), 0.07, 0.04, -0.2);
    const frame = i > 3 ? 0x7c7c7c : GREEN;
    b.use(frame);
    patch(e, [l, r], [2.12, 2.19], -0.14);
    e.block([l, r], [0.28, 0.36], 0.04, -0.2);

    for (const share of i > 3 ? [0.33, 0.67] : [0.36, 0.64]) {
      const u = l + (r - l) * share;
      patch(e, [u - 0.03, u + 0.03], [0.32, 2.6], -0.14);
    }

    b.use(0xa8a8a8);

    for (const [p, q] of [
      [l + 0.1, l + (r - l) * 0.33],
      [l + (r - l) * 0.67, r - 0.1],
    ])
      patch(e, [p, q], [-0.08, 0.2], 0.012);

    if (i > 3) {
      // Cut-outs along the foot of the bar's glass.
      b.use(0xb0b0b0, 0x303030);

      for (let k = 0; k < 9; k++) {
        const u = l + 0.12 + ((r - l - 0.36) * k) / 8;
        patch(e, [u, u + 0.12], [0.42, 0.62 + (k % 3) * 0.07], -0.15);
      }

      return;
    }

    // Its door, in the middle and down to the footpath.
    const u = around((l + r) / 2, 0.46);
    b.use(frame);
    e.block([u[0] - 0.05, u[1] + 0.05], [FLOOR - 0.6, 2.14], 0.03, 0);
    b.use(0x3c3c3c, 0x242424);
    patch(e, [u[0] + 0.05, u[1] - 0.05], [0.12, 2.02], 0.035);
  });

  // The way up to the homes.
  b.use(0x3a3a3a, 0x1a1a1a);
  patch(e, way.u, way.y, -0.22);
  b.use(0x8a8a8a);
  e.block([14.5, 15.45], [FLOOR, 2.05], -0.12, -0.24);
  b.use(0x484848, 0x202020);
  patch(e, [14.72, 15.23], [0.9, 1.85], -0.115);
  b.use(SHADE);
  patch(e, [14.35, 15.65], [2.5, 3.1], 0.015);

  b.use(WHITE);

  for (const u of [0.32, 4.7, 9, 13, 16.9, 21.2, 29.9]) {
    e.block(around(u, 0.25), [-1.2, 2.6], 0.07, 0, "upright");
    e.block(around(u, 0.31), [-1.2, 0.25], 0.12);
    e.block(around(u, 0.31), [2.6, 2.74], 0.12);
  }

  // Lamps under the verandah.
  b.use(0x808080, 0xffffff);

  for (const u of [2.5, 6.9, 11, 15, 19, 22.8, 25.6, 28.4])
    e.block(around(u, 0.3), [3.9, 3.94], 1.4, 1.3);
}

/** A few rooms behind the shops' glass, no deeper than the wedge allows. */
function rooms(b: ModelBuilder, e: Elevation) {
  for (const [l, r, deep, glow] of [
    [0.4, 4.6, 6, 0x5a],
    [4.8, 8.9, 5.5, 0x70],
    [9.1, 12.9, 5, 0x8c],
    [17, 21.1, 3.4, 0x66],
  ]) {
    const [near, far] = [-0.26, -deep];
    const [floor, top] = [FLOOR + 0.02, 3.5];

    const corner = (u: number, y: number, v: number): Vec => [
      u ? r : l,
      y ? top : floor,
      v ? near : far,
    ];

    const lit = (share: number) => Math.round(glow * share) * 0x010101;
    b.use(0x4c4c4c, lit(0.35));
    e.face(
      [corner(0, 0, 0), corner(1, 0, 0), corner(1, 0, 1), corner(0, 0, 1)],
      [0, 1, 0]
    );
    b.use(0x909090, lit(0.7));
    e.face(
      [corner(0, 1, 0), corner(1, 1, 0), corner(1, 1, 1), corner(0, 1, 1)],
      [0, -1, 0]
    );
    b.use(0x787878, lit(1));
    e.face(
      [corner(0, 0, 0), corner(1, 0, 0), corner(1, 1, 0), corner(0, 1, 0)],
      [0, 0, 1]
    );
    b.use(0x6c6c6c, lit(0.8));
    e.face(
      [corner(0, 0, 0), corner(0, 0, 1), corner(0, 1, 1), corner(0, 1, 0)],
      [1, 0, 0]
    );
    e.face(
      [corner(1, 0, 0), corner(1, 0, 1), corner(1, 1, 1), corner(1, 1, 0)],
      [-1, 0, 0]
    );

    // A counter, and shelves on the back wall.
    b.use(0x5a5a5a, lit(0.3));
    e.block([l + 0.5, r - 1.3], [floor, 0.85], far + 1.7, far + 1.1);
    b.use(0x484848, lit(0.3));

    for (const y of [0.9, 1.5, 2.1])
      patch(e, [l + 0.3, r - 0.3], [y, y + 0.07], far + 0.02);
  }

  // The bar's goes right through to the other street.
  const floor = FLOOR + 0.02;
  const inner = outside([e.place(21.3, 0), TIP, NOSE], -0.26);
  const back = e.place(21.3, -2.95);
  const plan: Place[] = [inner[0], inner[1], inner[2], back];
  b.use(0x4c4c4c, 0x343434);
  deck(b, plan, floor);
  b.use(0x8c8c8c, 0x686868);
  deck(b, plan, 3.4, false);
  const wall = new Elevation(b, back, inner[0]);
  b.use(0x747474, 0x7c7c7c);
  patch(wall, [0, wall.length], [floor, 3.4], 0);
  b.use(0x4c4c4c, 0x282828);
  wall.block([0.3, wall.length - 0.6], [floor, 0.9], 0.9, 0.3);

  for (const u of [23, 25, 26.8]) {
    b.use(0x5c5c5c, 0x262626);
    e.block(around(u, 0.3), [0.5, 0.55], -0.55, -1.1);
    b.use(0x3e3e3e);
    e.block(around(u, 0.03), [floor, 0.5], -0.79, -0.85, "upright");
    b.use(0x808080, 0xffffff);
    e.block(around(u, 0.09), [2.45, 2.6], -0.75, -0.92);
  }
}

/** The trees and cabbage palms painted along Rintoul Street, as outlines. */
function mural(e: Elevation) {
  const { b } = e;
  const v = 0.012;
  const foot = 0.1;
  b.use(0x5c5c5c);

  // A crown with an uneven edge, on stems that spread from the ground.
  for (const [at, tall] of [
    [5.1, 2.9],
    [8.6, 2.7],
    [11.7, 2.6],
  ]) {
    const y = foot + tall * 0.68;

    for (const lean of [-0.42, -0.08, 0.34])
      e.face(
        [
          [at + lean * 0.2 - 0.04, foot, v],
          [at + lean * 0.2 + 0.04, foot, v],
          [at + lean + 0.03, y, v],
          [at + lean - 0.03, y, v],
        ],
        [0, 0, 1]
      );

    e.face(
      Array.from({ length: 13 }, (_, i): Vec => {
        const angle = (i / 13) * Math.PI * 2;
        const wide = 0.88 + 0.16 * roll(i * 31 + at * 10);

        return [
          at + Math.cos(angle) * wide * 1.05,
          y + Math.sin(angle) * wide * tall * 0.27,
          v + 0.004,
        ];
      }),
      [0, 0, 1]
    );
  }

  b.use(0x6c6c6c);

  // Palms: a tall one and some that are only leaves.
  for (const [at, y, size] of [
    [2.9, 1.9, 0.55],
    [2.7, 1.1, 0.4],
    [3.7, 0.5, 0.62],
    [6.7, 0.5, 0.6],
    [10.1, 0.55, 0.66],
  ]) {
    if (y > 1) patch(e, [at - 0.035, at + 0.035], [foot, y], v);

    for (let i = 0; i < 9; i++) {
      const angle = -0.25 + (i / 8) * (Math.PI + 0.5);
      const long = size * (0.75 + 0.25 * roll(i * 7 + at * 100));
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

      e.face(
        [
          [at - sin * 0.045, y + cos * 0.045, v],
          [at + sin * 0.045, y - cos * 0.045, v],
          [at + cos * long, y + sin * long, v],
        ],
        [0, 0, 1]
      );
    }
  }
}

/** Rintoul Street's ground floor, which has had no verandah since the 1950s. */
function yard(b: ModelBuilder, glass: PaneBuilder, e: Elevation) {
  const corner: Opening = { u: [0.3, 1.55], y: [0.05, 2.75] };
  const entry: Opening = { u: [15.6, 17.9], y: [0.05, 2.4] };

  const deep: Opening[] = [
    [19.45, 20.35],
    [20.95, 21.6],
    [23.2, 24.35],
    [25.95, 26.85],
    [27.35, 28.1],
  ].map((u) => ({ u: [u[0], u[1]], y: [0.05, 2.75] }));

  const window: Opening = { u: [21.95, 22.65], y: [1.3, 2.4] };

  return {
    holes: [corner, entry, ...deep, window],
    draw() {
      pane(e, glass, corner, -0.16, CLEAR);
      b.use(0x606060);
      e.surround(corner, 0.12, 0.04);
      patch(e, corner.u, [2, 2.07], -0.14);
      b.use(0xb8b8b8);
      patch(e, [0.4, 1.5], [2.72, 3.3], 0.02);

      b.use(SHADE, 0x161616);

      for (const { u, y } of [entry, ...deep])
        patch(e, u, [y[0] - 0.3, y[1]], -0.8);

      // Their sides go back a good way: the wall is thick here.
      b.use(0x767676);

      for (const {
        u: [l, r],
        y: [low, high],
      } of [entry, ...deep]) {
        for (const [u, side] of [
          [l, 1],
          [r, -1],
        ])
          e.face(
            [
              [u, low, -0.2],
              [u, low, -0.8],
              [u, high, -0.8],
              [u, high, -0.2],
            ],
            [side, 0, 0]
          );
        e.face(
          [
            [l, high, -0.2],
            [r, high, -0.2],
            [r, high, -0.8],
            [l, high, -0.8],
          ],
          [0, -1, 0]
        );
      }

      panes(e, glass, window, { paint: GREEN, across: 2, seed: 77 });

      // A slab over the way in.
      b.use(0x9a9a9a);
      e.block([15.2, 18.5], [2.5, 2.72], 1.25);
      b.use(0x808080, 0xd0d0d0);
      e.block([16.6, 16.9], [2.46, 2.5], 0.7, 0.4);

      // Round hoods over two of the doors.
      for (const [l, r] of [
        [19.45, 20.35],
        [25.95, 26.85],
      ]) {
        const hood = Array.from({ length: 5 }, (_, i): Span => {
          const angle = (i / 4) * (Math.PI / 2);

          return [Math.cos(angle) * 0.62, 2.2 + Math.sin(angle) * 0.62];
        });

        b.use(0x565656);
        e.moulding([l + 0.02, r - 0.02], [[-0.05, 2.2], ...hood]);
      }

      // Pipes.
      b.use(WORN);
      rod(e, [18.2, 3.3, 0.12], [28.2, 3.2, 0.12], 0.07, 6);
      rod(e, [15.2, 2.75, 0.1], [15.2, 7.8, 0.1], 0.055, 5);
      rod(e, [24.85, 3.2, 0.1], [24.85, 7.8, 0.1], 0.055, 5);
      mural(e);
    },
  };
}

/** The last bay on Rintoul Street has a wide arched window of its own. */
const WIDE: Opening = { u: [25.65, 28.05], y: [5.45, 7.3], rise: 0.4 };

const SMALL: Opening[] = [
  { u: [25.81, 26.65], y: [9.1, 11.07], rise: 0.42 },
  { u: [27.5, 28], y: [9.95, 10.75] },
];

function last(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  panes(e, glass, WIDE, { paint: GREEN, across: 4, up: [0.66], seed: 5 });
  b.use(LILAC);
  e.surround(WIDE, 0.2, 0.1);
  e.block([25.35, 28.35], [5.27, 5.45], 0.18);
  arched(e, glass, SMALL[0]);
  panes(e, glass, SMALL[1], { paint: GREEN, across: 1, seed: 8 });
}

function back(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, WEST, BACK);

  const holes = [
    [2.15, 2.78, 9.65, 10.7],
    [3.08, 3.66, 9.65, 10.7],
    [4.08, 4.66, 9.4, 11],
    [5.16, 5.66, 9.4, 11],
    [6.4, 7.1, 9.4, 11.3],
    [8.5, 9, 9.5, 11],
    [5.25, 5.98, 5, 6.95],
    [7.4, 8.05, 5, 6.95],
  ].map(([l, r, low, high]): Opening => ({ u: [l, r], y: [low, high] }));

  b.use(CREAM);
  e.skin([0, e.length], [-1.2, 12.7], 0, holes, -0.16);

  holes.forEach((hole, i) =>
    panes(e, glass, hole, { paint: GREEN, across: 1, up: [0.5], seed: i * 7 })
  );
  b.use(WORN);
  e.block([0, 5.8], [8, 8.08], 0.08);

  const rest = new Elevation(b, BACK, EAST);
  b.use(CREAM);
  patch(rest, [0, rest.length], [-1.2, 12.7], 0);
}

function roof(b: ModelBuilder) {
  const plan = outside([EAST, TIP, NOSE, WEST, BACK], -0.4, true);
  b.use(0x585858);
  deck(b, plan, 12.62);

  // Skylights and vents, where the photo of 2025 has them.
  b.use(0xb0b0b0);

  for (const [x, z] of [
    [-1.1, -16.8],
    [-1.1, -11.6],
    [-2.3, -7.2],
    [1.4, -5.1],
    [-1, -1.1],
    [-1.5, 1.8],
    [-6.6, 5],
    [3.5, 5.1],
  ])
    b.box([x - 0.12, 12.6, z - 0.25], [x + 0.12, 12.74, z + 0.25]);

  // What stands behind the gables on Riddiford Street.
  const east = new Elevation(b, EAST, TIP);
  b.use(COPING);

  for (const u of [7, 23])
    east.block(around(u - 0.7, 0.55), [12.6, 13.9], -0.5, -1.5);
}

export const ashleighCourt: Civic = {
  id: "ashleigh-court",
  name: "Ashleigh Court",
  osm: 1096481937,
  site: [1748927.2, 5425053.1, 20.6],
  instead: "building",
  // Its gables and verandah stand further out than its outline on the map.
  gone: [
    {
      outline: [
        [10, 7],
        [3.5, -25],
        [-1, -26.5],
        [-5.5, -24.5],
        [-12.5, 6],
        [-9.6, 7],
        [0.8, 9.6],
        [6.6, 8.6],
      ],
      high: 17,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const east = new Elevation(b, EAST, TIP);
    const west = new Elevation(b, NOSE, WEST);
    const ground = yard(b, glass, west);

    upper(east, glass, RIDDIFORD, {
      foot: LEDGE,
      shut: () => 0,
      end: [0.3, east.length - 0.28],
    });
    upper(west, glass, RINTOUL, {
      foot: -1.2,
      extra: [...ground.holes, WIDE, ...SMALL],
      shut: (i) => [0, 1.25, 1, 0.45, 0.45][i] ?? 0,
      end: [0.28, 14.6, west.length - 0.3],
    });

    shops(b, glass, east);
    rooms(b, east);
    ground.draw();
    last(west, glass);
    nose(b);

    // The blunt end's window, under its verandah.
    const end = new Elevation(b, TIP, NOSE);
    const pier: Opening = { u: [0.32, end.length - 0.32], y: [0.2, 2.55] };
    b.use(0x8e8e8e);
    end.skin([0, end.length], [-1.2, LEDGE], 0, [pier], -0.24);
    pane(end, glass, pier, -0.16, CLEAR);
    b.use(0x7c7c7c);
    patch(end, pier.u, [2, 2.07], -0.14);
    patch(end, around(end.length / 2, 0.03), pier.y, -0.14);

    mouldings(b, east, west);
    verandah(b, east, west);

    for (const { at } of RIDDIFORD.filter(({ kind }) => kind !== "centre"))
      balcony(east, at);
    balcony(west, RINTOUL[0].at);
    back(b, glass);
    roof(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

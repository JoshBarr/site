import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Span } from "./elevation";
import type { RoundedWall } from "./roundedWall";

// "Havana Coffee Works", in raised letters round the corner of the building:
// a tall curled capital to each word and the rest in small ones, measured along
// the wall off three photos.

type Glyph = readonly (readonly Span[])[];

/** Strokes in a box one wide and one high. */
const A: Glyph = [
  [
    [0.02, 0],
    [0.46, 1],
  ],
  [
    [0.54, 1],
    [0.98, 0],
  ],
  [
    [0.2, 0.3],
    [0.8, 0.3],
  ],
];

const V: Glyph = [
  [
    [0.02, 1],
    [0.48, 0],
  ],
  [
    [0.52, 0],
    [0.98, 1],
  ],
];

const N: Glyph = [
  [
    [0.1, 0],
    [0.1, 1],
  ],
  [
    [0.1, 1],
    [0.9, 0],
  ],
  [
    [0.9, 0],
    [0.9, 1],
  ],
];

const O: Glyph = [
  [
    [0.5, 1],
    [0.2, 0.88],
    [0.08, 0.5],
    [0.2, 0.12],
    [0.5, 0],
    [0.8, 0.12],
    [0.92, 0.5],
    [0.8, 0.88],
    [0.5, 1],
  ],
];

const F: Glyph = [
  [
    [0.15, 0],
    [0.15, 1],
  ],
  [
    [0.15, 0.94],
    [0.95, 0.94],
  ],
  [
    [0.15, 0.52],
    [0.75, 0.52],
  ],
];

const E: Glyph = [
  [
    [0.15, 0],
    [0.15, 1],
  ],
  [
    [0.15, 0.94],
    [0.95, 0.94],
  ],
  [
    [0.15, 0.52],
    [0.75, 0.52],
  ],
  [
    [0.15, 0.06],
    [0.95, 0.06],
  ],
];

const R: Glyph = [
  [
    [0.12, 0],
    [0.12, 1],
  ],
  [
    [0.12, 0.94],
    [0.62, 0.94],
    [0.88, 0.74],
    [0.62, 0.5],
    [0.12, 0.5],
  ],
  [
    [0.45, 0.5],
    [0.95, 0],
  ],
];

const K: Glyph = [
  [
    [0.12, 0],
    [0.12, 1],
  ],
  [
    [0.95, 1],
    [0.18, 0.45],
  ],
  [
    [0.36, 0.56],
    [0.98, 0],
  ],
];

const S: Glyph = [
  [
    [0.9, 0.8],
    [0.68, 0.96],
    [0.3, 0.94],
    [0.12, 0.74],
    [0.34, 0.55],
    [0.7, 0.44],
    [0.9, 0.24],
    [0.68, 0.05],
    [0.28, 0.05],
    [0.08, 0.22],
  ],
];

/** Each small letter's left end along the wall, and its width. */
const LETTERS: readonly (readonly [letter: Glyph, s: number, wide: number])[] =
  [
    [A, 21.7, 0.36],
    [V, 22.04, 0.34],
    [A, 22.36, 0.36],
    [N, 22.77, 0.28],
    [A, 23.1, 0.36],
    [O, 24.34, 0.34],
    [F, 24.74, 0.23],
    [F, 25.01, 0.23],
    [E, 25.29, 0.23],
    [E, 25.58, 0.24],
    [O, 27.18, 0.33],
    [R, 27.55, 0.28],
    [K, 27.86, 0.29],
    [S, 28.17, 0.25],
  ];

const LOW = 3.96;
const TALL = 0.58;

/** The three capitals: along the wall and up it, m, and each stroke's weight. */
const CAPITALS: readonly (readonly [
  weight: number,
  stroke: readonly Span[],
])[] = [
  // H, with a bar that curls back to the left of it.
  [
    0.1,
    [
      [21.2, 3.66],
      [21.2, 4.78],
    ],
  ],
  [
    0.1,
    [
      [21.52, 3.94],
      [21.52, 4.62],
      [21.46, 4.8],
    ],
  ],
  [
    0.05,
    [
      [21.52, 4.26],
      [21.05, 4.26],
      [20.9, 4.34],
      [20.86, 4.48],
      [20.95, 4.6],
      [21.06, 4.54],
      [21.04, 4.44],
      [20.97, 4.44],
    ],
  ],
  // C, with a curl at its foot.
  [
    0.09,
    [
      [24.24, 4.6],
      [24.2, 4.74],
      [24.05, 4.8],
      [23.92, 4.7],
      [23.84, 4.45],
      [23.84, 4.1],
      [23.92, 3.9],
      [24.06, 3.84],
    ],
  ],
  [
    0.05,
    [
      [24.06, 3.86],
      [24.22, 3.82],
      [24.28, 3.7],
      [24.2, 3.6],
      [24.09, 3.64],
      [24.12, 3.73],
    ],
  ],
  // W, whose last stroke goes up and over.
  [
    0.1,
    [
      [26.32, 4.76],
      [26.5, 3.96],
    ],
  ],
  [
    0.07,
    [
      [26.53, 3.96],
      [26.73, 4.66],
    ],
  ],
  [
    0.1,
    [
      [26.75, 4.66],
      [26.9, 3.96],
    ],
  ],
  [
    0.06,
    [
      [26.93, 3.96],
      [27.06, 4.6],
      [27.1, 4.86],
      [27.2, 4.94],
      [27.29, 4.87],
      [27.24, 4.78],
      [27.17, 4.82],
    ],
  ],
  [
    0.05,
    [
      [26.24, 4.75],
      [26.44, 4.75],
    ],
  ],
  [
    0.05,
    [
      [26.66, 4.68],
      [26.84, 4.68],
    ],
  ],
];

/** One stroke on the wall, `weight` m wide and standing a little out from it. */
function stroke(
  b: ModelBuilder,
  w: RoundedWall,
  line: readonly Span[],
  weight: number
) {
  const [back, v] = [0.02, 0.07];

  const sides = line.map(([s, y], i) => {
    const [a, c] = [
      line[Math.max(i - 1, 0)],
      line[Math.min(i + 1, line.length - 1)],
    ];

    const [ds, dy] = [c[0] - a[0], c[1] - a[1]];
    const k = weight / 2 / Math.hypot(ds, dy);

    return [
      [s - dy * k, y + ds * k],
      [s + dy * k, y - ds * k],
    ] as const;
  });

  for (let i = 1; i < sides.length; i++) {
    const [[p, q], [t, r]] = [sides[i - 1], sides[i]];
    const [s, y] = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2];
    const inside = w.at([s, y, -1]);
    const centre = w.at([s, y, 0.045]);

    b.quad(
      inside,
      w.at([p[0], p[1], v]),
      w.at([q[0], q[1], v]),
      w.at([r[0], r[1], v]),
      w.at([t[0], t[1], v])
    );

    for (const [a, c] of [
      [p, t],
      [q, r],
      ...(i === 1 ? [[p, q]] : []),
      ...(i === sides.length - 1 ? [[t, r]] : []),
    ])
      b.quad(
        centre,
        w.at([a[0], a[1], back]),
        w.at([c[0], c[1], back]),
        w.at([c[0], c[1], v]),
        w.at([a[0], a[1], v])
      );
  }
}

export function lettering(b: ModelBuilder, w: RoundedWall) {
  b.use(0x464646);

  for (const [letter, s, wide] of LETTERS)
    for (const line of letter)
      stroke(
        b,
        w,
        line.map(([t, y]): Span => [s + t * wide, LOW + y * TALL]),
        0.085
      );

  for (const [weight, line] of CAPITALS) stroke(b, w, line, weight);
}

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { rod } from "./majesticCentre";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { around } from "./reserveBank";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Robert Stout Building, Victoria University: Georgian, in red brick over
// a cream plastered foot, with bands of cream round it, sash windows, and
// dormers in a grey roof behind the parapet.
//
// The council's block is kept, with its parapet and roof. Every window, band
// and dormer was measured off their aerial photos (2022), and so was the tall
// bay window at the north end. The cornice, the porch with its iron balcony
// and the glass hall between this and the Hunter Building, with its folded
// metal panels, are from a photo from the courtyard of June 2026 by
// Panamitsu, on Wikimedia Commons, and the roof is also in one from the
// Murphy Building of 2013 by Harry Chapman there.
//
// Guessed: the windows on the side to the Hunter Building, past the few that
// show from the air, and the porch to the Parade, of which bushes hide
// all but the top.

const BRICK = 0x646464;
const CREAM = 0xb4b4b4;
const PAINT = 0xc0c0c0;
const PLASTER = 0xa8a8a8;
const GLASS = 0x323232;
const IRON = 0x3c3c3c;
const LEAD = 0x808080;
const ZINC = 0x7a7a7a;
const PIPE = 0x4a4a4a;

/** In the order its sides are seen in: it steps out along the Parade. */
const CORNERS: Place[] = [
  [0.1, -17.8],
  [-4, -8.68],
  [-4.47, -8.9],
  [-11.9, 7.48],
  [0.65, 13.15],
  [12.3, -12.2],
];

const [NORTH_WEST, STEP, OUT, SOUTH_WEST, SOUTH_EAST, NORTH_EAST] = CORNERS;

/** How far out the new faces are from the council's walls. */
const FACE = 0.05;

const ATTIC: Span = [9.72, 10.85];
const FIRST: Span = [5.6, 7.68];
const GROUND: Span = [1.75, 3.95];

/** Four panes high, in a painted frame that stands out from the brick. */
function sash(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  { across = 2, rows = 4, key = false, sill = true } = {}
) {
  const { b } = wall;
  const lit = roll(l * 731 + low * 97 + wall.length * 13) < 0.3;
  const [wide, tall] = [(r - l - 0.2) / across, (high - low - 0.2) / rows];

  b.use(PAINT);
  wall.block([l, r], [low, high], FACE + 0.07, FACE, "hung");
  b.use(GLASS, lit ? 0x808080 : 0x0a0a0a);

  for (let i = 0; i < across; i++)
    for (let k = 0; k < rows; k++)
      patch(
        wall,
        [l + 0.1 + i * wide + 0.025, l + 0.1 + (i + 1) * wide - 0.025],
        [
          low + 0.1 + k * tall + 0.03,
          low + 0.1 + (k + 1) * tall - (k === rows / 2 - 1 ? 0.06 : 0.03),
        ],
        FACE + 0.085
      );

  if (sill) {
    b.use(CREAM);
    wall.block([l - 0.08, r + 0.08], [low - 0.12, low], FACE + 0.14, FACE);
  }

  if (key) {
    const u = (l + r) / 2;
    b.use(CREAM);

    wall.shape(
      [
        [u - 0.12, high],
        [u + 0.12, high],
        [u + 0.2, high + 0.42],
        [u - 0.2, high + 0.42],
      ],
      FACE + 0.12,
      FACE
    );
  }
}

const pipe = (wall: Elevation, u: number, foot: number) => {
  wall.b.use(PIPE);
  wall.block([u - 0.06, u + 0.06], [foot, 10.8], FACE + 0.13, FACE, "upright");
};

function bands(b: ModelBuilder) {
  b.use(BRICK);

  around(b, CORNERS, [
    [FACE, 0.95],
    [FACE, 11.2],
  ]);

  b.use(PLASTER);

  around(b, CORNERS, [
    [FACE, -8],
    [FACE + 0.03, 0.95],
  ]);

  b.use(CREAM);

  for (const [low, high, out] of [
    [0.95, 1.15, 0.12],
    [5.18, 5.42, 0.09],
    [7.86, 8.36, 0.12],
    [9.4, 9.62, 0.09],
  ])
    around(b, CORNERS, [
      [FACE, low],
      [FACE + out, low],
      [FACE + out, high],
      [FACE, high],
    ]);

  // The cornice throws a deep shade over the top windows.
  around(b, CORNERS, [
    [FACE, 10.86],
    [0.36, 10.92],
    [0.42, 11.02],
    [0.5, 11.06],
    [0.5, 11.24],
    [-0.7, 11.3],
  ]);

  around(b, CORNERS, [
    [-0.62, 11.84],
    [-0.52, 11.84],
    [-0.52, 11.98],
    [-1.05, 11.98],
  ]);
}

/** An iron rail along the front of a balcony, and back at its ends. */
function rail(
  wall: Elevation,
  [l, r]: Span,
  foot: number,
  out: number,
  every: number
) {
  const { b } = wall;
  b.use(IRON);

  for (const y of [foot + 0.12, foot + 0.86]) {
    rod(b, wall.at([l, y, out]), wall.at([r, y, out]), 0.022);

    for (const u of [l, r])
      rod(b, wall.at([u, y, FACE]), wall.at([u, y, out]), 0.022);
  }

  const n = Math.round((r - l) / every);

  for (let i = 0; i <= n; i++) {
    const u = l + ((r - l) * i) / n;
    patch(wall, [u - 0.012, u + 0.012], [foot, foot + 0.86], out);

    // Crossed bars between each two uprights, as a lattice.
    if (i === n) continue;

    const next = u + (r - l) / n;

    for (const [p, q] of [
      [u, next],
      [next, u],
    ])
      rod(
        b,
        wall.at([p, foot + 0.14, out]),
        wall.at([q, foot + 0.84, out]),
        0.011
      );
  }
}

/** Along the Parade: a plain part at the north, and a middle one with a balcony. */
function parade(b: ModelBuilder) {
  const north = new Elevation(b, NORTH_WEST, STEP);
  const south = new Elevation(b, OUT, SOUTH_WEST);

  for (const u of [
    [2.45, 3.75],
    [5.4, 6.7],
    [8.2, 9.5],
  ] satisfies Span[]) {
    sash(north, u, FIRST);
    sash(north, u, GROUND, { key: true });
    sash(north, u, [-1.6, -0.05]);
  }

  sash(north, [2.4, 3.8], ATTIC, { rows: 2 });
  sash(north, [4.4, 7.7], ATTIC, { across: 6, rows: 2 });
  sash(north, [8.3, 9.6], ATTIC, { rows: 2 });
  pipe(north, 0.8, -5);

  // Metres here are from the step, 10 m along.
  for (const [l, r, parts] of [
    [2.7, 3.7, 1],
    [5.4, 7.55, 4],
    [8.1, 10.3, 4],
    [11.05, 13.4, 4],
    [14.8, 15.9, 1],
  ])
    sash(south, [l, r], ATTIC, { across: parts, rows: 2 });

  for (const l of [2.75, 15]) {
    sash(south, [l, l + 0.85], FIRST, { across: 1 });
    sash(south, [l, l + 0.85], GROUND, { across: 1, key: true });
  }

  // Three tall ones open onto the balcony, between flat pilasters.
  for (const [l, r] of [
    [5.55, 6.95],
    [8.6, 10.1],
    [11.95, 13.35],
  ]) {
    b.use(CREAM);

    for (const u of [l - 0.32, r + 0.02])
      south.block([u, u + 0.3], [4.35, 7.72], FACE + 0.16, FACE, "upright");

    south.block([l - 0.4, r + 0.4], [7.66, 7.88], FACE + 0.24, FACE);
    sash(south, [l, r], [4.4, 7.66], { rows: 6, sill: false });
  }

  sash(south, [5.3, 6.8], GROUND);
  sash(south, [11.9, 13.4], GROUND);

  b.use(CREAM);
  south.block([4.15, 14.1], [4.08, 4.32], 1.15, FACE);

  for (const u of [4.6, 7.55, 10.9, 13.4])
    south.block([u, u + 0.25], [3.6, 4.08], 0.8, FACE);

  rail(south, [4.2, 14.05], 4.32, 1.1, 0.95);

  sash(south, [8.55, 10.05], GROUND);

  // A small porch below, on the street's level.
  b.use(PLASTER);
  south.block([8.25, 10.35], [-4.5, 1.3], 0.95, FACE);
  south.block([8.1, 10.5], [1.3, 1.5], 1.1, FACE);
  b.use(0x505050);
  patch(south, [8.65, 9.95], [-2.9, -0.35], 0.97);
  b.use(GLASS, 0x606060);
  patch(south, [8.75, 9.85], [-0.95, -0.45], 0.985);

  for (const [l, y] of [
    [2.6, -1.4],
    [5.4, -1.2],
    [12, -0.9],
    [15, -0.8],
  ])
    sash(south, [l, l + 1.2], [y, y + 1.2], { rows: 2 });

  pipe(south, 1.95, -3);
  pipe(south, 16.1, -1.5);
}

/** To the courtyard: four windows a floor, and the porch between them. */
function court(b: ModelBuilder) {
  const wall = new Elevation(b, SOUTH_WEST, SOUTH_EAST);

  for (const [l, r, parts] of [
    [2.85, 4.2, 2],
    [5.65, 6.4, 1],
    [7.95, 8.7, 1],
    [10.05, 11.4, 2],
  ]) {
    sash(wall, [l, r], ATTIC, { across: parts, rows: 2 });
    sash(wall, [l, r], FIRST, { across: parts });

    if (parts > 1) sash(wall, [l, r], GROUND, { across: parts, key: true });
  }

  sash(wall, [2.85, 4.2], [-0.9, 0.6], { rows: 2 });

  const [l, r, out] = [5.25, 8.95, 0.95];
  b.use(BRICK);
  wall.block([l, r], [-1.6, 5.05], out, FACE);
  b.use(CREAM);
  wall.block([l - 0.05, r + 0.05], [5.02, 5.2], out + 0.08, FACE);
  rail(wall, [l + 0.05, r - 0.05], 5.2, out, 0.6);

  // The doorcase: pilasters, a fanlight, and a shelf on brackets.
  b.use(CREAM);

  for (const u of [6, 7.95])
    wall.block([u, u + 0.32], [0.2, 3.45], out + 0.14, out, "upright");

  wall.block([5.95, 8.3], [3.4, 3.8], out + 0.16, out);
  wall.block([5.8, 8.45], [3.8, 4], out + 0.42, out);
  b.use(0x525252);
  patch(wall, [6.32, 7.95], [0.2, 2.65], out + 0.02);
  b.use(0x444444);

  for (const u of [6.42, 7.2])
    for (const y of [0.45, 1.6])
      patch(wall, [u, u + 0.66], [y, y + 0.9], out + 0.03);

  b.use(GLASS, 0x8c8c8c);
  patch(wall, [6.32, 7.95], [2.65, 3.4], out + 0.02);
  b.use(PAINT);

  for (let i = 0; i <= 4; i++) {
    const u = 6.34 + i * 0.4;
    patch(wall, [u - 0.02, u + 0.02], [2.65, 3.4], out + 0.035);
  }

  // Both buildings' names, on one board by the glass hall.
  b.use(0x4c4c4c);
  wall.block([11.75, 13.1], [2.05, 3.5], FACE + 0.06, FACE);
  b.use(PAINT);

  for (const [text, y] of [
    ["ROBERT", 3.2],
    ["STOUT &", 2.94],
    ["HUNTER", 2.68],
    ["BUILDINGS", 2.42],
  ] as const)
    wall.letters(text, [12.42, y, FACE + 0.065], 0.16, {
      flat: true,
      depth: 0.01,
    });
}

/** The north end: a window each side of a tall bay, all in white timber. */
function northEnd(b: ModelBuilder) {
  const wall = new Elevation(b, NORTH_EAST, NORTH_WEST);

  for (const [l, r] of [
    [2.15, 3.55],
    [10.15, 11.6],
  ]) {
    sash(wall, [l, r], ATTIC, { rows: 2 });
    sash(wall, [l, r], FIRST);
    sash(wall, [l, r], [1.95, 4.05], { key: true });
    sash(wall, [l, r], [-1.55, 0.4]);
  }

  sash(wall, [5.05, 8.7], ATTIC, { across: 4, rows: 2 });

  const [l, r, out] = [4.95, 8.75, 0.75];
  b.use(PAINT);
  wall.block([l, r], [0.6, 7.95], out, FACE);
  wall.block([l - 0.08, r + 0.08], [7.7, 8], out + 0.12, FACE);

  const wide = (r - l - 0.4) / 4;

  [
    [7, 7.62],
    [5.78, 6.82],
    [5, 5.6],
    [2.95, 3.55],
    [1.75, 2.78],
  ].forEach(([low, high], row) => {
    for (let i = 0; i < 4; i++) {
      const u = l + 0.2 + i * wide;
      const lit = row > 2;

      b.use(GLASS, lit ? 0x747474 : 0x0a0a0a);
      patch(wall, [u + 0.05, u + wide - 0.05], [low, high], out + 0.015);
    }

    // The bay's sides are glass too.
    b.use(GLASS);

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      wall.face(
        [
          [u + side * 0.012, low, 0.2],
          [u + side * 0.012, low, out - 0.1],
          [u + side * 0.012, high, out - 0.1],
          [u + side * 0.012, high, 0.2],
        ],
        [side, 0, 0]
      );
  });

  sash(wall, [5.15, 8.6], [-2.1, 0.45], { across: 4 });
}

/** The side to the Hunter Building, that a glass hall and a yard are on. */
function yard(b: ModelBuilder) {
  const wall = new Elevation(b, SOUTH_EAST, NORTH_EAST);

  for (const [l, r] of [
    [14.2, 15.4],
    [18.8, 20],
    [21.7, 25.6],
  ])
    sash(wall, [l, r], ATTIC, { across: r - l > 2 ? 6 : 2, rows: 2 });

  for (const l of [14.2, 17.4, 20.6, 23.8]) {
    sash(wall, [l, l + 1.3], FIRST);
    sash(wall, [l, l + 1.3], GROUND, { key: true });
  }
}

/** Dormers stand on the roof's slope: metres along each side, and how wide. */
function dormers(b: ModelBuilder) {
  for (const [from, to, spans] of [
    [NORTH_WEST, STEP, [[3.8, 7.8]]],
    [
      OUT,
      SOUTH_WEST,
      [
        [4.95, 6.75],
        [8.2, 9.95],
        [11.45, 13.2],
      ],
    ],
    [
      SOUTH_WEST,
      SOUTH_EAST,
      [
        [5, 6.85],
        [7.3, 9.15],
      ],
    ],
    [
      SOUTH_EAST,
      NORTH_EAST,
      [
        [4.6, 6.3],
        [7.95, 9.7],
        [11.3, 13],
        [14.8, 16.5],
        [18.1, 19.8],
        [21.4, 23.2],
      ],
    ],
  ] satisfies [Place, Place, Span[]][]) {
    const wall = new Elevation(b, from, to);

    for (const [l, r] of spans) {
      const [out, back] = [-1.45, -3.1];
      b.use(LEAD);
      wall.block([l, r], [12, 13.82], out, back);
      wall.block([l - 0.08, r + 0.08], [13.82, 13.95], out + 0.12, back);
      b.use(PAINT);
      patch(wall, [l + 0.03, r - 0.03], [12.4, 13.78], out + 0.015);

      const parts = Math.max(2, Math.round((r - l) / 0.85));
      const wide = (r - l - 0.14) / parts;
      const lit = roll(l * 57 + wall.length * 3) < 0.35;

      b.use(GLASS, lit ? 0x808080 : 0x0a0a0a);

      for (let i = 0; i < parts; i++)
        for (const [low, high] of [
          [12.52, 13.05],
          [13.12, 13.68],
        ])
          patch(
            wall,
            [l + 0.07 + i * wide + 0.07, l + 0.07 + (i + 1) * wide - 0.07],
            [low, high],
            out + 0.03
          );
    }
  }

  // Hatches on the flat of the roof.
  for (const [x, z, half] of [
    [-1.4, 0.2, 0.55],
    [0.4, 5.3, 0.6],
    [-0.6, 7.2, 0.45],
  ]) {
    b.use(0xa8a8a8);
    b.box([x - half, 13.7, z - half], [x + half, 14.4, z + half]);
  }
}

/** The glass hall, from this corner to the Hunter Building's wall. */
function hall(b: ModelBuilder) {
  const wall = new Elevation(b, [1.35, 11.95], [11.45, 13]);
  const long = wall.length;
  const [foot, top] = [0, 10.4];
  const every = long / 8;

  // The panes' bars go up and down from bay to bay.
  for (let i = 0; i < 8; i++) {
    const [l, r] = [i * every, (i + 1) * every];
    const bars = i % 2 ? [3.35, 4.5, 7.65, 9.4] : [2.1, 3.35, 6.55, 9.55];
    const lines = [foot, ...bars, top];

    for (let k = 1; k < lines.length; k++) {
      // The sky shows through its top panes, from the glass in its roof.
      const high = lines[k] > 9.6;
      const chance = roll(700 + i * 17 + k);

      if (high) b.use(0x868686, 0x202020);
      else
        b.use(
          chance < 0.5 ? 0x545454 : 0x484848,
          chance < 0.35 ? 0x4a4a4a : 0x2c2c2c
        );

      patch(wall, [l, r], [lines[k - 1], lines[k]], 0.1);
    }

    b.use(IRON);

    for (const y of bars) patch(wall, [l, r], [y - 0.035, y + 0.035], 0.125);

    if (i) patch(wall, [l - 0.04, l + 0.04], [foot, top], 0.13);
  }

  // A white pipe holds the roof, close behind the glass.
  b.use(0xa8a8a8);
  patch(wall, [0.1, long - 0.1], [9.72, 9.9], 0.11);

  b.use(0x949494);
  wall.block([-0.05, long + 0.1], [top, top + 0.24], 0.35, -0.3);
  wall.block([0, 0.22], [foot, top], 0.28, 0.1, "upright");
  wall.block([long - 0.2, long], [foot, top], 0.28, 0.1, "upright");

  // Its roof is glass along the front, and metal behind. This building's
  // wall cuts across it on a slant.
  const skew = (out: number) => out * -0.346;
  const [front, middle, back] = [-0.3, -3.9, -7.9];

  b.use(0x5c5c5c, 0x2c2c2c);

  wall.face(
    [
      [skew(front), top + 0.2, front],
      [long, top + 0.2, front],
      [long, top - 0.1, middle],
      [skew(middle), top - 0.1, middle],
    ],
    [0, 1, 0]
  );

  b.use(0x747474);

  wall.face(
    [
      [skew(middle), top - 0.1, middle],
      [long + 0.1, top - 0.1, middle],
      [long + 0.1, top - 0.1, back],
      [skew(back), top - 0.1, back],
    ],
    [0, 1, 0]
  );

  b.use(0xa0a0a0);

  for (let i = 1; i < 10; i++) {
    const u = (long * i) / 10;
    const far = Math.max(middle, u / -0.346);

    wall.face(
      [
        [u - 0.04, top + 0.23, front],
        [u + 0.04, top + 0.23, front],
        [u + 0.04, top - 0.07 + (far - middle) * 0.083, far],
        [u - 0.04, top - 0.07 + (far - middle) * 0.083, far],
      ],
      [0, 1, 0]
    );
  }

  // Two boxes of folded metal stand out from it, over the doors.
  for (const [l, r] of [
    [2.4, 4.78],
    [5.18, 7.55],
  ]) {
    const [low, high, out] = [3.35, 8.3, 2.95];
    const seam = (i: number) => l + ((r - l) * i) / 6;
    const up = (k: number) => low + (high - low) * k;

    b.use(ZINC);
    wall.block([l, r], [low, high], out, 0.1);

    // Each is pinched into long thin folds, from its top and its foot.
    for (const [hex, points] of [
      [
        0x8c8c8c,
        [
          [seam(0), up(0.98)],
          [seam(1), up(0.62)],
          [seam(1), up(0.98)],
        ],
      ],
      [
        0x686868,
        [
          [seam(1), up(0.62)],
          [seam(2), up(0.62)],
          [seam(3), up(0.02)],
        ],
      ],
      [
        0x8c8c8c,
        [
          [seam(3), up(0.02)],
          [seam(4), up(0.45)],
          [seam(4), up(0.02)],
        ],
      ],
      [
        0x686868,
        [
          [seam(4), up(0.45)],
          [seam(5), up(0.98)],
          [seam(6), up(0.98)],
        ],
      ],
    ] satisfies [number, Span[]][]) {
      b.use(hex);

      wall.face(
        points.map(([u, y]): Vec => [u, y, out + 0.015]),
        [0, 0, 1]
      );
    }

    b.use(0x585858);

    for (let i = 1; i < 6; i++)
      patch(wall, [seam(i) - 0.015, seam(i) + 0.015], [low, high], out + 0.03);
  }

  // A strip of glass parts them.
  b.use(0x505050, 0x383838);
  wall.block([4.78, 5.18], [3.35, 8.1], 2.7, 0.1);
  b.use(IRON);

  for (const y of [4.6, 7])
    patch(wall, [4.78, 5.18], [y - 0.04, y + 0.04], 2.72);

  // The doors are in a glass box under them.
  b.use(0x5a5a5a, 0x505050);
  wall.block([2.5, 7.45], [foot, 3.3], 2.8, 0.1);
  b.use(0xa4a4a4);

  for (let i = 0; i <= 6; i++) {
    const u = 2.5 + (4.95 * i) / 6;
    patch(wall, [u - 0.03, u + 0.03], [foot, 3.3], 2.82);
  }

  for (const u of [3.1, 4.95, 6.8])
    patch(wall, [u - 0.11, u + 0.11], [foot, 3.3], 2.815);

  wall.block([2.45, 7.5], [3.3, 3.36], 2.9, 0.1);
}

function build() {
  const b = new ModelBuilder();

  bands(b);
  parade(b);
  court(b);
  northEnd(b);
  yard(b);
  dormers(b);
  hall(b);

  // The Parade's bushes stand behind a low brick wall, which goes downhill.
  b.use(BRICK);

  b.loft(
    [
      { x: -16.2, z: 7.2, top: -1.9 },
      { x: -5.4, z: -16.4, top: -4.7 },
    ].map(({ x, z, top }): Vec[] => [
      [x, top - 2.5, z],
      [x + 0.27, top - 2.5, z + 0.12],
      [x + 0.27, top, z + 0.12],
      [x, top, z],
    ])
  );

  return { solid: b.build() };
}

export const robertStout: Civic = {
  id: "robert-stout",
  name: "Robert Stout Building",
  osm: 179080390,
  site: [1748097.6, 5427768.6, 90.3],
  gone: [
    {
      // The hall's entrance, which the council has as one solid box.
      outline: [
        [3.1, 15.6],
        [8.7, 16.1],
        [9.05, 12.2],
        [3.45, 11.7],
      ],
      high: 9,
    },
  ],
  create: build,
};

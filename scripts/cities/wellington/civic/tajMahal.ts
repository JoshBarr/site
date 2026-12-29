import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { widthOf } from "./letters";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Taj Mahal, the domed public toilets of 1929 on the island between Kent and
// Cambridge Terraces, now a Welsh pub: two round ends under domes, with a long
// low hall between them. It's drawn whole, on the council's outline and heights.
// Its south end is from Heritage New Zealand's photos of 2013 and 2021 and one on
// Wikimedia Commons of 2012, its roof from an aerial photo of 2025 and one of the
// 1920s. The garden hides the north end, so that's drawn like the south one. How
// the doors and windows are spaced under the canopies is partly a guess, and so
// are the small sizes.

const WALL = 0x9c9c9c;
const JOINT = 0x8e8e8e;
const TRIM = 0x525252;
const PLINTH = 0x4e4e4e;
const CAP = 0x484848;
const DOME = 0xa0a0a0;
const SEAM = 0x989898;
const DOOR = 0x464646;
const PALE = 0xb8b8b8;
const GREEN = 0x5a5a5a;
const INK = 0x3c3c3c;
const ROOF = 0x646464;

/** The middles of its two domes. */
const NORTH: Place = [4.5, -11.15];
const SOUTH: Place = [-5.35, 10.95];

const LENGTH = Math.hypot(SOUTH[0] - NORTH[0], SOUTH[1] - NORTH[1]);

const WAY: Place = [
  (SOUTH[0] - NORTH[0]) / LENGTH,
  (SOUTH[1] - NORTH[1]) / LENGTH,
];

/** Its floor, over the lowest ground beside it. */
const LIFT = 0.18;

const FOOT = -0.9;
const DRUM = 2.9;
const BLOCK = 4.5;
const DEEP = 2.8;
const HALL = 3.3;

/** How far each door's middle is from the middle of its end. */
const DOORS = 3.72;

const TOP = 3.86;

/** Metres south from the north dome, and east of the line between them. */
const spot = (south: number, east: number): Place => [
  NORTH[0] + WAY[0] * south + WAY[1] * east,
  NORTH[1] + WAY[1] * south - WAY[0] * east,
];

/** An end's own plan: metres out from its dome, and from left to right. */
type Plan = (out: number, right: number) => Place;

const south: Plan = (out, right) => spot(LENGTH + out, right);
const north: Plan = (out, right) => spot(-out, -right);

const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** An outline of [out, up], from its foot round to its top, run along a path. */
function wrap(b: ModelBuilder, path: readonly Place[], outline: Span[]) {
  const normals = path.slice(1).map((q, i): Place => {
    const [dx, dz] = [q[0] - path[i][0], q[1] - path[i][1]];
    const length = Math.hypot(dx, dz);

    return [-dz / length, dx / length];
  });

  const at = (i: number, [v, y]: Span): Vec => {
    const m = normals[Math.max(i - 1, 0)];
    const n = normals[Math.min(i, normals.length - 1)];
    const k = v / (1 + m[0] * n[0] + m[1] * n[1]);

    return [path[i][0] + (m[0] + n[0]) * k, y, path[i][1] + (m[1] + n[1]) * k];
  };

  for (let i = 1; i < path.length; i++) {
    const [x, z] = normals[i - 1];

    for (let j = 1; j < outline.length; j++) {
      const [p, q] = [outline[j - 1], outline[j]];
      const corners = [at(i - 1, p), at(i, p), at(i, q), at(i - 1, q)];
      const [out, up] = [q[1] - p[1], p[0] - q[0]];

      const inside = [0, 1, 2].map(
        (k) =>
          corners.reduce((sum, corner) => sum + corner[k], 0) / 4 -
          [x * out, up, z * out][k]
      );

      b.quad(
        [inside[0], inside[1], inside[2]],
        corners[0],
        corners[1],
        corners[2],
        corners[3]
      );
    }
  }
}

/** Round a dome's middle, from the angle `from` to `to`: 0 is straight out. */
const arc = (
  plan: Plan,
  radius: number,
  from: number,
  to: number,
  steps: number
) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;

    return plan(Math.cos(angle) * radius, Math.sin(angle) * radius);
  });

/** What's flat on the drum's face at an angle, `wide` m of it. */
function tangent(b: ModelBuilder, plan: Plan, angle: number, wide: number) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];

  return new Elevation(
    b,
    plan(c * DRUM + (s * wide) / 2, s * DRUM - (c * wide) / 2),
    plan(c * DRUM - (s * wide) / 2, s * DRUM + (c * wide) / 2)
  );
}

/** Letters that go round the drum with it. */
function curved(
  b: ModelBuilder,
  plan: Plan,
  text: string,
  [middle, y, v]: Vec,
  size: number,
  weight: number
) {
  const wide = widthOf(text) * size;
  let u = -wide / 2;

  for (const letter of text) {
    const step = widthOf(letter) * size;

    if (letter !== " ") {
      const e = tangent(b, plan, middle + (u + step / 2) / (DRUM + v), 1);

      e.letters(letter, [0.5, y, v], size, {
        weight,
        depth: 0.006,
        flat: true,
      });
    }

    u += step;
  }
}

/** What the walls are like up to the cornice, and over it. */
const LOWER: [tone: number, outline: Span[]][] = [
  [
    PLINTH,
    [
      [0.11, FOOT],
      [0.11, 0.2],
      [0.02, 0.24],
    ],
  ],
  [
    WALL,
    [
      [0, 0.2],
      [0, 0.94],
    ],
  ],
  [
    TRIM,
    [
      [0, 0.9],
      [0.07, 0.94],
      [0.07, 1.0],
      [0, 1.07],
    ],
  ],
  [
    WALL,
    [
      [0, 1.05],
      [0, 2.68],
    ],
  ],
];

const UPPER: [tone: number, outline: Span[]][] = [
  [
    TRIM,
    [
      [0, 2.66],
      [0.05, 2.68],
      [0.05, 2.75],
      [0, 2.77],
    ],
  ],
  [
    WALL,
    [
      [0, 2.76],
      [0, 3.1],
    ],
  ],
  [
    TRIM,
    [
      [0, 3.1],
      [0.12, 3.12],
      [0.2, 3.22],
      [0.28, 3.24],
      [0.28, 3.32],
      [0.04, 3.37],
    ],
  ],
  [
    WALL,
    [
      [0.05, 3.36],
      [0.05, 3.6],
      [0, 3.63],
      [0, TOP],
      [-0.2, TOP],
      [-0.2, 3.5],
    ],
  ],
];

/** The courses its blocks are marked out in. */
const COURSES = [0.57, 1.38, 1.7, 2.02, 2.34];

/** An arched way in beside the drum, its door set back in it. */
function doorway(e: Elevation, glass: PaneBuilder, u: number) {
  const hole: Opening = {
    u: [u - 0.56, u + 0.56],
    y: [FOOT, 2.42],
    rise: 0.56,
  };

  const [l, r] = hole.u;
  const v = -0.42;

  e.b.use(WALL);
  e.skin([l, r], [FOOT, 2.68], 0, [hole], v);

  e.b.use(TRIM);
  e.shape(
    [
      [u - 0.07, 2.4],
      [u + 0.07, 2.4],
      [u + 0.12, 2.68],
      [u - 0.12, 2.68],
    ],
    0.07
  );

  e.b.use(DOOR);
  panel(e, [l, r], [FOOT, 1.32], v);

  e.glaze(
    glass,
    { u: [l, r], y: [1.32, 2.42] },
    { v: v + 0.02, across: 3, rise: 0.36, lit: 1, glow: 0x9c }
  );

  e.b.use(0x5c5c5c);
  e.row([l + 0.08, r - 0.08], [0.08, 1.22], v + 0.01, 0.24, 0.02);
}

/** The narrow arched window at the middle of the drum, with its crossbar. */
function slit(b: ModelBuilder, plan: Plan, glass: PaneBuilder) {
  const e = tangent(b, plan, 0, 2);
  const hole: Opening = { u: [0.78, 1.22], y: [0.86, 2.4], rise: 0.22 };

  e.glaze(glass, hole, { v: 0.06, across: 1, rise: 0.8, lit: 1, glow: 0x9c });

  b.use(TRIM);
  e.surround(hole, 0.19, 0.17, -0.1);
  e.block([0.54, 1.46], [0.7, 0.86], 0.22, -0.1);

  for (const u of [
    [0.14, 0.6],
    [1.4, 1.86],
  ] as const)
    e.block(u, [1.92, 2.2], 0.08, -0.15);

  // What's left of the panes' corners, over the arch.
  b.use(TRIM);

  for (const [side, next] of [
    [0.78, 0.86],
    [1.22, 1.14],
  ])
    e.face(
      [
        [side, 2.4, 0.09],
        [side, 2.18, 0.09],
        [next, 2.34, 0.09],
        [1, 2.4, 0.09],
      ],
      [0, 0, 1]
    );
}

/** A dome of sheet metal on a ring of windows that lean in. */
function dome(b: ModelBuilder, plan: Plan) {
  const sides = 36;
  const round = (radius: number) => arc(plan, radius, -Math.PI, Math.PI, sides);
  const base = round(1);

  const ring = (outline: Span[], from = 0, to = sides) =>
    wrap(
      b,
      base.slice(from, to + 1),
      outline.map(([radius, y]): Span => [radius - 1, y])
    );

  // The gutter behind the parapet, and the parapet's own back half.
  b.use(ROOF);
  ring([
    [2.75, 3.52],
    [2.64, 3.53],
  ]);

  b.use(WALL);

  for (const [from, to] of [
    [0, 9],
    [27, 36],
  ])
    ring(
      [
        [DRUM, 3.3],
        [DRUM, TOP],
        [DRUM - 0.2, TOP],
        [DRUM - 0.2, 3.5],
      ],
      from,
      to
    );

  for (let i = 0; i < sides; i += 3) {
    b.use(0x444444, 0x8a8a8a);
    ring(
      [
        [2.6, 3.68],
        [2.36, 4.3],
      ],
      i,
      i + 2
    );

    b.use(0x868686);
    ring(
      [
        [2.62, 3.5],
        [2.62, 3.68],
      ],
      i,
      i + 2
    );
    ring(
      [
        [2.67, 3.5],
        [2.4, 4.3],
      ],
      i + 2,
      i + 3
    );
  }

  const rise = 1.46;
  const wide = 2.46;
  const radius = (wide ** 2 + rise ** 2) / (2 * rise);
  const reach = Math.asin(wide / radius);

  const cap = Array.from({ length: 7 }, (_, i): Span => {
    const angle = reach * (1 - i / 6);

    return [
      Math.max(Math.sin(angle) * radius, 0.02),
      4.36 + rise - radius + Math.cos(angle) * radius,
    ];
  });

  b.use(DOME);
  ring([[2.34, 4.28], [2.49, 4.28], ...cap]);

  // The rolled seams between its sheets.
  b.use(SEAM);

  for (let i = 0; i < sides; i += 2) {
    const angle = ((i + 0.5) / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];

    for (let j = 1; j < cap.length - 1; j++) {
      const at = ([out, y]: Span, side: number, up: number): Vec => {
        const [x, z] = plan(
          c * (out + up) - s * side,
          s * (out + up) + c * side
        );

        return [x, y + up, z];
      };

      const [p, q] = [cap[j - 1], cap[j]];
      const [x, z] = plan(0, 0);

      for (const side of [-0.035, 0.035])
        b.quad(
          [x, 2, z],
          at(p, side, 0.005),
          at(p, 0, 0.03),
          at(q, 0, 0.03),
          at(q, side, 0.005)
        );
    }
  }
}

/** One end: a drum between two square blocks, each with a door beside it. */
function end(b: ModelBuilder, plan: Plan, glass: PaneBuilder) {
  const drum = arc(plan, DRUM, -Math.PI / 2, Math.PI / 2, 30);
  const gap = [DOORS - 0.56, DOORS + 0.56];

  const left = [
    plan(-DEEP, -HALL),
    plan(-DEEP, -BLOCK),
    plan(0, -BLOCK),
    plan(0, -gap[1]),
  ];

  const right = [
    plan(0, gap[1]),
    plan(0, BLOCK),
    plan(-DEEP, BLOCK),
    plan(-DEEP, HALL),
  ];

  const middle = [plan(0, -gap[0]), ...drum, plan(0, gap[0])];

  for (const [tone, outline] of LOWER) {
    b.use(tone);

    for (const path of [left, middle, right]) wrap(b, path, outline);
  }

  for (const [tone, outline] of UPPER) {
    b.use(tone);
    wrap(b, [...left.slice(0, 3), ...drum, ...right.slice(1)], outline);
  }

  b.use(JOINT);

  for (const y of COURSES)
    for (const path of [left, middle, right])
      wrap(b, path, [
        [0.012, y],
        [0.012, y + 0.02],
      ]);

  // The blocks go up a little higher, to a dark capping.
  for (const path of [
    [plan(-DEEP, -2.1), ...left.slice(0, 3), plan(0, -2.5)],
    [plan(0, 2.5), ...right.slice(1), plan(-DEEP, 2.1)],
  ]) {
    b.use(WALL);
    wrap(b, path, [
      [0.02, 3.6],
      [0.02, 3.9],
    ]);

    b.use(CAP);
    wrap(b, path, [
      [0.02, 3.88],
      [0.07, 3.9],
      [0.07, 4.14],
      [-0.22, 4.14],
      [-0.22, 3.5],
    ]);
  }

  b.use(ROOF);

  for (const side of [-1, 1])
    flat(
      b,
      [
        plan(-DEEP, side * 1.6),
        plan(-DEEP, side * BLOCK),
        plan(0, side * BLOCK),
        plan(0, side * 2.4),
      ],
      3.6
    );

  const front = new Elevation(b, plan(0, -BLOCK), plan(0, BLOCK));

  for (const side of [-1, 1]) doorway(front, glass, BLOCK + side * DOORS);

  slit(b, plan, glass);

  // Small blocks under the cornice, and round bosses under those.
  b.use(PALE);

  for (let i = 0; i < 21; i++) {
    const angle = ((i - 10) / 10) * 1.42;

    tangent(b, plan, angle, 0.2).block([0, 0.2], [3.03, 3.1], 0.11, 0, "hung");
  }

  const sides = [
    new Elevation(b, plan(-DEEP, -BLOCK), plan(0, -BLOCK)),
    new Elevation(b, plan(0, BLOCK), plan(-DEEP, BLOCK)),
  ];

  for (const e of sides)
    e.row([0.06, DEEP - 0.06], [3.03, 3.1], 0.11, 0.44, 0.2, 0);

  front.row([0.06, 1.5], [3.03, 3.1], 0.11, 0.44, 0.2, 0);
  front.row([7.5, 8.94], [3.03, 3.1], 0.11, 0.44, 0.2, 0);

  b.use(0x565656);

  for (let i = -4; i <= 4; i++)
    tangent(b, plan, i * 0.34, 1).disc(0.5, 2.9, 0.115, 0.05, { back: 0 });

  // Each block has a small leaded window on its side.
  for (const e of sides) {
    const hole: Opening = { u: [0.94, 1.86], y: [1.86, 2.44] };

    e.glaze(glass, hole, { v: 0.05, across: 2, rise: 0, lit: 1, glow: 0x74 });

    b.use(TRIM);
    e.surround(hole, 0.05, 0.08, 0);
    e.block([0.86, 1.94], [1.74, 1.86], 0.13);

    for (const u of [1.17, 1.63])
      for (const side of [-1, 1])
        e.face(
          [
            [u - 0.2 * side - 0.015, 1.88, 0.07],
            [u - 0.2 * side + 0.015, 1.88, 0.07],
            [u + 0.2 * side + 0.015, 2.42, 0.07],
            [u + 0.2 * side - 0.015, 2.42, 0.07],
          ],
          [0, 0, 1]
        );
  }

  // The stepped piece of parapet over the slit, with the council's old cipher.
  b.use(TRIM);
  wrap(b, arc(plan, DRUM, -0.36, 0.36, 6), [
    [0.05, 3.36],
    [0.15, 3.36],
    [0.15, 3.92],
    [-0.24, 3.92],
    [-0.24, 3.6],
  ]);

  b.use(WALL);
  wrap(b, arc(plan, DRUM, -0.27, 0.27, 5), [
    [0.1, 3.36],
    [0.21, 3.36],
    [0.21, 4.02],
    [-0.28, 4.02],
    [-0.28, 3.6],
  ]);

  const cipher = tangent(b, plan, 0, 1);

  b.use(INK);
  cipher.letters("W", [0.5, 3.58, 0.23], 0.34, {
    weight: 0.13,
    depth: 0.02,
    flat: true,
  });
  cipher.letters("C", [0.47, 3.48, 0.24], 0.32, {
    weight: 0.13,
    depth: 0.02,
    flat: true,
  });
  cipher.letters("C", [0.55, 3.48, 0.25], 0.32, {
    weight: 0.13,
    depth: 0.02,
    flat: true,
  });

  // Three squares of pierced work either side of it.
  b.use(TRIM);

  for (const side of [-1, 1])
    for (const i of [0, 1, 2]) {
      const e = tangent(b, plan, side * (0.53 + i * 0.115), 0.3);

      const corners: Span[] = [
        [0, 3.38],
        [0.3, 3.38],
        [0.3, 3.58],
        [0, 3.58],
      ];

      corners.forEach((p, k) => {
        const q = corners[(k + 1) % 4];

        const pull = ([u, y]: Span): Span => [
          0.15 + (u - 0.15) * 0.72,
          3.48 + (y - 3.48) * 0.72,
        ];

        const [c, d] = [pull(p), pull(q)];
        const half = [(c[0] + d[0]) / 2 - 0.15, (c[1] + d[1]) / 2 - 3.48];

        e.face(
          [
            [c[0], c[1], 0.075],
            [d[0], d[1], 0.075],
            [0.15 + half[0] * 0.25, 3.48 + half[1] * 0.25, 0.075],
          ],
          [0, 0, 1]
        );
      });
    }

  dome(b, plan);
}

/** The red dragon, in a box one high and 1.1 wide, from its tail to its claws. */
const DRAGON: Span[][] = [
  // Its body, its neck and its head.
  [
    [0.3, 0.42],
    [0.42, 0.3],
    [0.8, 0.32],
    [0.86, 0.46],
    [0.6, 0.56],
    [0.36, 0.56],
  ],
  [
    [0.3, 0.42],
    [0.4, 0.56],
    [0.3, 0.86],
    [0.18, 0.82],
  ],
  [
    [0.3, 0.86],
    [0.18, 0.96],
    [0.02, 0.84],
    [0.04, 0.78],
    [0.2, 0.76],
  ],
  // Its wing.
  [
    [0.42, 0.52],
    [0.62, 0.5],
    [0.72, 0.66],
    [0.5, 0.84],
  ],
  [
    [0.5, 0.84],
    [0.6, 0.62],
    [0.9, 0.62],
    [0.8, 1.02],
  ],
  // Its legs: one's up, and three on the ground.
  [
    [0.3, 0.44],
    [0.3, 0.54],
    [0.04, 0.6],
    [0.02, 0.5],
  ],
  [
    [0.4, 0.38],
    [0.5, 0.32],
    [0.3, 0.04],
    [0.18, 0.04],
  ],
  [
    [0.62, 0.32],
    [0.74, 0.32],
    [0.66, 0.04],
    [0.52, 0.04],
  ],
  [
    [0.74, 0.32],
    [0.86, 0.42],
    [0.98, 0.04],
    [0.84, 0.04],
  ],
  // Its tail.
  [
    [0.82, 0.36],
    [0.86, 0.46],
    [1.06, 0.6],
    [1.02, 0.46],
  ],
  [
    [1.02, 0.52],
    [1.08, 0.58],
    [1.06, 0.92],
    [0.98, 0.84],
  ],
];

/** The pub's name on a board that bends round the drum, over a dark strip. */
function board(b: ModelBuilder, plan: Plan, from: number, to: number) {
  const path = arc(plan, DRUM, from, to, 7);
  const name = from + (to - from) * 0.31;

  b.use(PALE);
  wrap(b, path, [
    [0.05, 1.74],
    [0.05, 2.56],
    [0, 2.56],
  ]);

  b.use(GREEN);
  wrap(b, path, [
    [0, 1.16],
    [0.052, 1.16],
    [0.052, 1.74],
  ]);

  b.use(INK);
  curved(b, plan, "WELSH", [name, 2.34, 0.055], 0.15, 0.2);
  curved(b, plan, "DRAGON", [name, 2.0, 0.055], 0.28, 0.21);
  curved(b, plan, "BAR", [name, 1.8, 0.055], 0.15, 0.2);

  b.use(PALE);
  curved(
    b,
    plan,
    "REGULAR LIVE ENTERTAINMENT",
    [(from + to) / 2, 1.53, 0.058],
    0.115,
    0.18
  );
  curved(
    b,
    plan,
    "Meet in the Middle of the Road",
    [(from + to) / 2, 1.27, 0.058],
    0.13,
    0.15
  );

  const e = tangent(b, plan, from + (to - from) * 0.8, 0.9);

  b.use(0x565656);

  for (const shape of DRAGON)
    e.face(
      shape.map(([u, y]) => [0.02 + u * 0.78, 1.77 + y * 0.77, 0.085] as const),
      [0, 0, 1]
    );
}

/** The shaped board over the parapet, west of the cipher. */
function fascia(b: ModelBuilder, plan: Plan) {
  const [from, to] = [-1.12, -0.4];
  const middle = (from + to) / 2;

  b.use(GREEN);
  wrap(b, arc(plan, DRUM, from, to, 6), [
    [0.08, 3.38],
    [0.13, 3.38],
    [0.13, 3.84],
    [0.06, 3.84],
  ]);
  tangent(b, plan, middle, 1.2).shape(
    [
      [0.1, 3.8],
      [1.1, 3.8],
      [0.98, 3.98],
      [0.78, 4.08],
      [0.42, 4.08],
      [0.22, 3.98],
    ],
    0.13,
    0.02
  );

  b.use(PALE);
  curved(b, plan, "WELSH", [middle - 0.28, 3.52, 0.14], 0.115, 0.18);
  curved(b, plan, "DRAGON", [middle, 3.5, 0.15], 0.21, 0.2);
  curved(b, plan, "BAR", [middle + 0.255, 3.52, 0.14], 0.115, 0.18);
}

/** An arched door or window in the hall, under the canopy. */
function arched(e: Elevation, glass: PaneBuilder, u: number) {
  const hole: Opening = { u: [u - 0.5, u + 0.5], y: [0.1, 2.5], rise: 0.5 };

  e.glaze(
    glass,
    { u: hole.u, y: [0.1, 2.4] },
    { v: 0.03, across: 3, rise: 0.4, lit: 1, glow: 0x90 }
  );

  e.b.use(WALL);

  // The wall round the arch, in front of the panes' corners.
  for (const side of [-1, 1])
    e.face(
      [
        [u + side * 0.5, 2.5, 0.04],
        [u + side * 0.5, 2.0, 0.04],
        [u + side * 0.354, 2.354, 0.04],
        [u, 2.5, 0.04],
      ],
      [0, 0, 1]
    );

  e.b.use(DOOR);
  e.surround(hole, 0.13, 0.09);
  panel(e, hole.u, [0.1, 0.95], 0.05);
}

/** The hall between the two ends, a canopy down either side of it. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const [from, to] = [DEEP, LENGTH - DEEP];

  // Seen from the west its north end is on the left, and from the east, the south.
  const west = new Elevation(b, spot(0, -HALL), spot(LENGTH, -HALL));
  const east = new Elevation(b, spot(LENGTH, HALL), spot(0, HALL));

  for (const [e, out] of [
    [west, 2.08],
    [east, 1.88],
  ] as const) {
    b.use(WALL);
    e.moulding(
      [from, to],
      [
        [0, FOOT],
        [0, 3.72],
        [-0.22, 3.72],
        [-0.22, 3.4],
      ],
      false
    );

    // The parapet over the canopy goes up and down in steps.
    for (let i = 0; i < 5; i++) {
      const u = from + 0.1 + ((to - from - 2.2) * i) / 4;

      e.block([u, u + 2], [3.7, 3.96], 0.03, -0.25);
    }

    b.use(PLINTH);
    e.moulding(
      [from, to],
      [
        [0.08, FOOT],
        [0.08, 0.2],
        [0, 0.24],
      ],
      false
    );

    b.use(TRIM);
    e.moulding(
      [from, to],
      [
        [0, 0.94],
        [0.04, 0.95],
        [0.04, 1.02],
        [0, 1.05],
      ],
      false
    );

    // The canopy: a pale ceiling, a dark edge, and felt on top.
    b.use(PALE);
    e.face(
      [
        [from, 2.98, 0],
        [to, 2.98, 0],
        [to, 2.98, out],
        [from, 2.98, out],
      ],
      [0, -1, 0]
    );

    b.use(TRIM);
    e.moulding(
      [from, to],
      [
        [out - 0.02, 2.95],
        [out, 2.95],
        [out, 3.22],
      ]
    );

    b.use(CAP);
    e.moulding(
      [from, to],
      [
        [out, 3.2],
        [out + 0.05, 3.2],
        [out + 0.05, 3.33],
        [out - 0.1, 3.33],
      ],
      false
    );

    for (const [u, side] of [
      [from, -1],
      [to, 1],
    ])
      e.face(
        [
          [u, 2.95, 1],
          [u, 2.95, out],
          [u, 3.33, out],
          [u, 3.36, 1],
        ],
        [side, 0, 0]
      );

    b.use(ROOF);
    e.moulding(
      [from, to],
      [
        [out - 0.1, 3.33],
        [0, 3.4],
      ],
      false
    );

    // Bare bulbs in a row under its edge.
    b.use(0x808080, 0xffffff);
    e.row(
      [from + 1.2, to - 1.2],
      [2.86, 2.96],
      out - 0.42,
      2.7,
      0.1,
      out - 0.52
    );
  }

  for (const u of [14.9, 12.7, 9.4, 6.6]) {
    const hole: Opening = { u: [u - 0.55, u + 0.55], y: [1.08, 2.42] };

    west.glaze(glass, hole, { v: 0.05, across: 2, lit: 1, glow: 0x80 });
    b.use(TRIM);
    west.surround(hole, 0.08, 0.09);
    west.block([u - 0.65, u + 0.65], [1.0, 1.08], 0.13);
  }

  const slim: Opening = { u: [18.6, 19.2], y: [1.08, 2.42] };

  west.glaze(glass, slim, { v: 0.05, across: 1, lit: 1, glow: 0x80 });
  b.use(TRIM);
  west.surround(slim, 0.08, 0.09);
  arched(west, glass, 17.1);

  // An oval sign by the way in, and red boxes to sit on.
  b.use(GREEN);
  west.shape(
    Array.from({ length: 12 }, (_, i): Span => {
      const angle = (i / 12) * Math.PI * 2;

      return [20.5 + Math.cos(angle) * 0.36, 1.9 + Math.sin(angle) * 0.5];
    }),
    0.05
  );
  b.use(PALE);
  west.letters("DRAGON", [20.5, 1.82, 0.055], 0.12, {
    depth: 0.005,
    flat: true,
  });

  b.use(DOOR);

  for (const u of [18.9, 15.2, 11.6])
    west.block([u, u + 0.95], [FOOT, 0.42], 0.62);

  arched(east, glass, 10.4);

  // The boards that shut the old ways in, down the east side.
  for (const [l, r] of [
    [3.4, 5.2],
    [12.2, 20.6],
  ]) {
    b.use(0x8a8a8a);
    east.block([l, r], [0.1, 2.16], 0.07);
    b.use(0x5c5c5c);
    east.row([l + 0.9, r - 0.88], [0.12, 2.14], 0.08, 0.94, 0.03);
    b.use(0x444444);
    panel(east, [l, r], [2.3, 2.62], 0.03);
  }

  b.use(PALE);
  east.block([6.2, 9.2], [1.2, 2.5], 0.05);
  b.use(GREEN);
  panel(east, [6.2, 9.2], [1.2, 1.55], 0.055);
  b.use(INK);
  east.letters("WELSH", [7.7, 2.24, 0.055], 0.18, { depth: 0.005, flat: true });
  east.letters("DRAGON", [7.7, 1.86, 0.055], 0.32, {
    weight: 0.21,
    depth: 0.005,
    flat: true,
  });
  east.letters("BAR", [7.7, 1.62, 0.055], 0.18, { depth: 0.005, flat: true });

  roof(b, from, to);
}

/** Two low roofs of ribbed sheet over the hall, with a wall across between. */
function roof(b: ModelBuilder, from: number, to: number) {
  const [eaves, ridge] = [3.62, 4.18];
  const cross = 14.7;

  const slope = (side: number, [p, q]: Span, up: number, edge = 3.1) => {
    const at = (t: number, wide: number, y: number): Vec => {
      const [x, z] = spot(t, side * wide);

      return [x, y + up, z];
    };

    const [x, z] = spot((p + q) / 2, 0);

    b.quad(
      [x, 0, z],
      at(p, edge, eaves),
      at(q, edge, eaves),
      at(q, 0.1, ridge),
      at(p, 0.1, ridge)
    );
  };

  for (const side of [-1, 1]) {
    // Felt at the north end, and sheets that let the light in over the rest.
    b.use(0x5c5c5c);
    slope(side, [from, 4.4], 0);

    b.use(0x868686);
    slope(side, [4.4, to], 0);

    b.use(0x747474);

    for (let t = 4.9; t < to - 0.2; t += 0.56)
      if (Math.abs(t - cross) > 0.3) slope(side, [t, t + 0.07], 0.02);
  }

  const bar = ([p, q]: Span, wide: number, [low, high]: Span) => {
    const e = new Elevation(b, spot(p, -wide), spot(q, -wide));

    e.block([0, e.length], [low, high], 0, -wide * 2);
    e.moulding(
      [0, e.length],
      [
        [-wide * 2, high],
        [-wide * 2, low],
      ],
      false
    );
  };

  b.use(PALE);
  bar([from, to], 0.12, [4.14, 4.24]);

  b.use(WALL);
  bar([cross - 0.14, cross + 0.14], 3.1, [3.5, 4.32]);

  // Vents on the east slope, a flue by the south dome, and the dish by it.
  b.use(DOME);

  for (const [t, wide] of [
    [11.6, 0.9],
    [12.2, 0.9],
    [12.2, 1.6],
  ]) {
    const [x, z] = spot(t, wide);

    b.cylinder([x, 3.9, z], [x, 4.5, z], 0.16);
    b.cylinder([x, 4.4, z], [x, 4.66, z], 0.24);
  }

  b.use(0x7c7c7c);

  const [x, z] = spot(to - 1.4, -2.6);

  b.cylinder([x, 3.6, z], [x, 4.9, z], 0.13);
  b.cylinder([x, 4.82, z], [x, 4.94, z], 0.22);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  end(b, south, glass);
  end(b, north, glass);
  board(b, south, -1.16, -0.33);
  board(b, south, 0.36, 1.19);
  fascia(b, south);
  hall(b, glass);

  return {
    solid: b.build().translate(0, LIFT, 0),
    glass: glass.build().translate(0, LIFT, 0),
  };
}

export const tajMahal: Civic = {
  id: "tajMahal",
  name: "Taj Mahal",
  osm: 256666613,
  site: [1749378.2, 5427106, 2.9],
  instead: "building",
  create,
};

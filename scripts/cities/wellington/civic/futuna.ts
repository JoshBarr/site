import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Futuna Chapel in Karori, John Scott's of 1961, whole. Four level ridges run
// from the middle to the middle of each side. The roof falls outwards between
// two pairs of them, north-east and south-west, as a corner of a pyramid does,
// and inwards to a valley between the others: over the open porch to the
// north-west and the sanctuary to the south-east.
//
// The ridges, slopes, eaves and corners are off the council's survey of 2022.
// The white shingles of the new roof, their saw-tooth edges, the coloured
// glass, porch, column, pool and low walls are from the photos with Heritage
// New Zealand's listing (a drone's from above, and from the north-west,
// south-west and west), with Tom Ackroyd's of 2023 for the porch, and the
// section John Scott drew. The gable with the cross is off L Maule's photo of
// 2022 from Friend Street. No photo shows the east side well: it's taken to be
// the south side's mirror image, without the cross. The glass is in the right
// kinds of strips, not in the order of the real panes, and what's under the
// porch behind its screen is guessed.

/** The middle, where the ridges meet, and the way the east one runs. */
const MIDDLE: Place = [0.2, 0.05];
const EAST: Place = [0.9466, -0.3223];
const SOUTH: Place = [0.3223, 0.9466];

const back = ([x, z]: Place): Place => [-x, -z];
const NORTH = back(SOUTH);
const WEST = back(EAST);

const RIDGE = 12.2;

/** Metres down for each metre across. */
const FALL = 1.165;
const LEAN = Math.hypot(1, FALL);

/** How far out the ridges and verges end, and the pyramids' eaves. */
const VERGE = 8.4;
const EAVES = 8.5;

const FLOOR = 0.18;
const FOOT = -2.2;
const LOW_TOP = 1.85;

const SHINGLE = 0xc8c8c8;
const JOINT = 0x8e8e8e;
const FAINT = 0xaaaaaa;
const CAP = 0x565656;
const DARK = 0x4e4e4e;
const TIMBER = 0x707070;
const BOARDS = 0x525252;
const PANEL = 0xc4c4c4;
const SOFFIT = 0xd8d8d8;
const ROUGHCAST = 0xb0b0b0;
const CONCRETE = 0xa6a6a6;
const BLOCKWORK = 0x5c5c5c;
const FRAME = 0x868686;

/** Coloured panes: what they look like by day and how they glow at night. */
const BLUE = [0x505050, 0x565656] as const;
const GREEN = [0x6a6a6a, 0x7c7c7c] as const;
const WHITE = [0xbcbcbc, 0xa0a0a0] as const;
const RED = [0x7a7a7a, 0x686868] as const;
const BLACK = [0x3a3a3a, 0x0c0c0c] as const;

/** `out` from the middle along one ridge, and `along` toward the next. */
type At = (out: number, along: number, y: number) => Vec;

const frame =
  (out: Place, along: Place): At =>
  (o, a, y) => [
    MIDDLE[0] + out[0] * o + along[0] * a,
    y,
    MIDDLE[1] + out[1] * o + along[1] * a,
  ];

/** Points of an outline on a wall, and how far it is out from it. */
type Onto = (p: number, y: number, v: number) => Vec;

/** Up against a ridge's own wall, or on a gable square across its end. */
const beside =
  (at: At): Onto =>
  (p, y, v) =>
    at(p, v, y);

const across =
  (at: At): Onto =>
  (p, y, v) =>
    at(v, p, y);

const slope = (p: number) => RIDGE - FALL * p;

const mean = (points: readonly Vec[]): Vec => {
  const sum: Vec = [0, 0, 0];

  for (const p of points) for (const k of [0, 1, 2]) sum[k] += p[k];

  return [
    sum[0] / points.length,
    sum[1] / points.length,
    sum[2] / points.length,
  ];
};

/** What's left of a convex outline on the near side of a line across it. */
function cut(points: readonly Span[], [a, c]: Span, most: number): Span[] {
  const over = ([p, q]: Span) => p * a + q * c - most;

  return points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length];
    const [d, e] = [over(p), over(q)];
    const kept: Span[] = d <= 0 ? [p] : [];

    if (d < 0 !== e < 0 && d !== e) {
      const t = d / (d - e);
      kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }

    return kept;
  });
}

const between = (points: readonly Span[], way: Span, [low, high]: Span) =>
  cut(cut(points, way, high), [-way[0], -way[1]], -low);

/** What's left of a convex outline inside another. */
function within(points: readonly Span[], outline: readonly Span[]) {
  const [[x0, y0], [x1, y1], [x2, y2]] = outline;
  const turn = Math.sign((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0));

  return outline.reduce<readonly Span[]>((left, p, i) => {
    const q = outline[(i + 1) % outline.length];
    const way: Span = [(q[1] - p[1]) * turn, (p[0] - q[0]) * turn];

    return cut(left, way, p[0] * way[0] + p[1] * way[1]);
  }, points);
}

/** A flat piece from `near` to `far` off its wall. */
function plate(
  b: ModelBuilder,
  onto: Onto,
  points: readonly Span[],
  near: number,
  far: number
) {
  const [inner, outer] = [near, far].map((v) =>
    points.map(([p, y]) => onto(p, y, v))
  );

  b.polygon(mean(inner), outer);
  b.polygon(mean(outer), inner);
  const middle = mean([...inner, ...outer]);

  inner.forEach((p, i) => {
    const j = (i + 1) % inner.length;
    b.quad(middle, p, inner[j], outer[j], outer[i]);
  });
}

const rectangle = ([l, r]: Span, [low, high]: Span): Span[] => [
  [l, low],
  [r, low],
  [r, high],
  [l, high],
];

/** A straight timber between two points on a wall, `deep` m across. */
function timber(
  b: ModelBuilder,
  onto: Onto,
  [p, q]: [Span, Span],
  deep: number,
  [near, far]: Span
) {
  const [dp, dy] = [q[0] - p[0], q[1] - p[1]];
  const half = deep / 2 / Math.hypot(dp, dy);
  const [x, y] = [-dy * half, dp * half];

  plate(
    b,
    onto,
    [
      [p[0] - x, p[1] - y],
      [q[0] - x, q[1] - y],
      [q[0] + x, q[1] + y],
      [p[0] + x, p[1] + y],
    ],
    near,
    far
  );
}

/** The side of a diamond shingle from corner to corner. */
const DIAMOND = 0.5;

/** From a saw-tooth edge in to the points of the teeth, and their roots. */
const TIP = 0.13;
const ROOT = TIP + DIAMOND / 2;

/**
 * A slope of shingles laid as diamonds. `outline` is in metres along level
 * lines and metres down the slope, and its first side is the saw-tooth one,
 * `[level, down]`s from its top to its foot, with the slope on `side` of it.
 */
function shingles(
  b: ModelBuilder,
  put: (level: number, down: number, lift: number) => Vec,
  outline: readonly Span[],
  side: 1 | -1
) {
  const inside = put(outline[0][0], outline[0][1], -9);
  const edge = outline[0][0];
  const field = cut(outline, [-side, 0], -(edge + side * ROOT) * side);

  const draw = (points: readonly Span[], lift: number) => {
    if (points.length > 2)
      b.polygon(
        inside,
        points.map(([l, d]) => put(l, d, lift))
      );
  };

  b.use(CAP);
  draw(cut(outline, [side, 0], (edge + side * (ROOT + 0.02)) * side), 0);

  b.use(SHINGLE);
  draw(field, 0.02);

  const [top, foot] = [outline[0][1], outline[1][1]];

  for (let d = top; d < foot; d += DIAMOND) {
    const tooth: Span[] = [
      [edge + side * ROOT, d],
      [edge + side * ROOT, d + DIAMOND],
      [edge + side * TIP, d + DIAMOND / 2],
    ];

    draw(within(tooth, outline), 0.02);
  }

  for (const way of [
    [1, 1],
    [1, -1],
  ] as const) {
    const ends = outline.map((p) => p[0] * way[0] + p[1] * way[1]);
    // One way of the diamonds overlaps the other, and shows more.
    const bold = way[1] === side;
    const wide = bold ? 0.02 : 0.013;
    b.use(bold ? JOINT : FAINT);
    const from = Math.ceil(Math.min(...ends) / DIAMOND) * DIAMOND;

    // The joints meet the edge at the teeth's roots.
    const shift = (((edge + side * ROOT) % DIAMOND) + DIAMOND) % DIAMOND;

    for (let k = from + shift - DIAMOND; k < Math.max(...ends); k += DIAMOND)
      draw(between(field, way, [k - wide, k + wide]), 0.035);
  }
}

/** The part of a ridge's wall that shows over the roof beside it. */
const DIAGONAL: [Span, Span] = [
  [7.1, 11.75],
  [3.5, slope(3.5) - 0.05],
];

/**
 * Strips of coloured glass, `strips` metres along each, over a convex outline:
 * broad ones of blue and green, and narrow dark ones with a few pale panes.
 */
function colouredGlass(
  b: ModelBuilder,
  onto: Onto,
  outline: readonly Span[],
  strips: readonly number[],
  v: number,
  seed: number
) {
  const inside = onto(outline[0][0], outline[0][1], v - 9);

  const draw = (points: readonly Span[], lift = 0) => {
    if (points.length > 2)
      b.polygon(
        inside,
        points.map(([p, y]) => onto(p, y, v + lift))
      );
  };

  const [low, high] = [
    Math.min(...outline.map((p) => p[1])),
    Math.max(...outline.map((p) => p[1])),
  ];

  strips.slice(1).forEach((to, i) => {
    const from = strips[i];
    const strip = between(outline, [1, 0], [from, to]);
    const broad = i % 2 === 0;
    const inset = broad ? 0 : (to - from) * 0.22;
    const panes = between(outline, [1, 0], [from + inset, to - inset]);
    let y = high;

    if (!broad) {
      b.use(BLACK[0], BLACK[1]);
      draw(strip);
    }

    for (let n = 0; y > low; n++) {
      const turn = (n * 5 + i * 3 + seed * 7) % 11;

      // A narrow strip is black but for a few panes, one under the other.
      const [paint, tall] = broad
        ? ([turn % 2 ? BLUE : GREEN, 0.92 + 0.23 * (turn % 3)] as const)
        : n % 2
          ? ([turn % 5 ? WHITE : RED, 0.23 + 0.23 * (turn % 3)] as const)
          : ([undefined, 0.46 + 0.23 * (turn % 4)] as const);

      if (paint) {
        b.use(paint[0], paint[1]);
        draw(between(panes, [0, 1], [y - tall, y]), broad ? 0 : 0.008);
      }

      y -= tall;
    }

    // Small square tiles.
    b.use(DARK);

    for (let line = high - 0.23; line > low; line -= 0.23)
      draw(between(strip, [0, 1], [line - 0.012, line + 0.012]), 0.016);

    const tiles = Math.round((to - from) / 0.23);

    for (let n = 1; n < tiles; n++) {
      const line = from + ((to - from) * n) / tiles;
      draw(between(strip, [1, 0], [line - 0.012, line + 0.012]), 0.016);
    }

    b.use(FRAME);
    draw(between(outline, [1, 0], [to - 0.025, to + 0.025]), 0.024);
  });
}

/**
 * One ridge's wall over the pyramid beside it: boards, glass and white panels.
 * It's seen from the porch too where that's behind it.
 */
function ridgeWall(b: ModelBuilder, at: At, open: boolean, seed: number) {
  const onto = beside(at);
  const inner = open ? -0.09 : 0;

  const boards: Span[] = [
    [0.1, RIDGE],
    [7, RIDGE],
    [3.4, slope(3.4)],
  ];

  b.use(BOARDS);
  plate(b, onto, boards, inner, 0.09);

  for (let p = 0.42; p < 6.8; p += 0.32) {
    const batten = between(boards, [1, 0], [p, p + 0.07]);

    if (batten.length > 2) plate(b, onto, batten, 0.09, 0.13);
  }

  const glass: Span[] = [
    [6.95, slope(6.95) - 0.1],
    [6.95, 11.5],
    [3.55, slope(3.55)],
  ];

  const strips = [3.5, 4.3, 4.75, 5.55, 6.05, 6.95];
  colouredGlass(b, onto, glass, strips, 0, seed);

  if (open)
    colouredGlass(b, (p, y, v) => onto(p, y, -v), glass, strips, 0.01, seed);

  b.use(TIMBER);
  timber(b, onto, DIAGONAL, 0.34, [open ? -0.16 : 0, 0.16]);
  const deep = open ? -0.13 : 0;
  plate(b, onto, rectangle([6.95, 7.17], [slope(7.17), RIDGE]), deep, 0.14);

  b.use(PANEL);
  const [from, to] = [7.17, 8.13];
  const panels = rectangle([from, to], [slope(to) - 0.1, RIDGE]);
  plate(b, onto, panels, inner / 2, 0.06);

  b.use(DARK);

  for (let y = 10.75; y > slope(from); y -= 1.62)
    plate(b, onto, rectangle([from, to], [y - 0.045, y + 0.045]), deep, 0.1);

  // The post under the ridge's end, down to the beam that crosses it.
  b.use(TIMBER);
  plate(b, onto, rectangle([to, VERGE - 0.02], [1.7, RIDGE]), -0.14, 0.14);
  plate(b, onto, rectangle([7.3, 8.95], [1.75, 2.12]), -0.17, 0.17);

  // Where the shingles meet the wall.
  b.use(CAP);

  timber(
    b,
    onto,
    [
      [0.2, slope(0.2) + 0.06],
      [EAVES, slope(EAVES) + 0.06],
    ],
    0.14,
    [0.02, 0.2]
  );
}

/** A slope that falls outwards to level eaves, and the low wall under it. */
function pyramid(b: ModelBuilder, at: At, wall: number) {
  // It's a mirror image of the one round the corner.
  shingles(
    b,
    (level, down, lift) =>
      at(down / LEAN, level, slope(down / LEAN) + lift * LEAN),
    [
      [0.1, 0.1],
      [0.1, EAVES * LEAN],
      [EAVES, EAVES * LEAN],
    ],
    1
  );

  const eaves = slope(EAVES);
  const onto = across(at);

  // Gutter, and the ends of the rafters under it.
  b.use(DARK);

  plate(
    b,
    onto,
    [
      [0.1, eaves - 0.17],
      [EAVES + 0.08, eaves - 0.17],
      [EAVES + 0.08, eaves + 0.03],
      [0.1, eaves + 0.03],
    ],
    EAVES - 0.02,
    EAVES + 0.09
  );

  b.use(SOFFIT);
  b.quad(
    at(8, 4, 9),
    at(EAVES, 0, eaves - 0.12),
    at(EAVES, EAVES, eaves - 0.12),
    at(7.2, 7.2, eaves + 0.1),
    at(7.2, 0, eaves + 0.1)
  );

  b.use(TIMBER);

  for (let a = 0.55; a < 8.1; a += 0.67) {
    b.loft([
      [
        at(Math.max(7.5, a), a - 0.05, eaves - 0.42),
        at(Math.max(7.5, a), a + 0.05, eaves - 0.42),
        at(Math.max(7.5, a), a + 0.05, eaves - 0.05),
        at(Math.max(7.5, a), a - 0.05, eaves - 0.05),
      ],
      [
        at(EAVES - 0.1, a - 0.05, eaves - 0.33),
        at(EAVES - 0.1, a + 0.05, eaves - 0.33),
        at(EAVES - 0.1, a + 0.05, eaves - 0.12),
        at(EAVES - 0.1, a - 0.05, eaves - 0.12),
      ],
    ]);
  }

  // Dark blockwork, with a concrete beam along its top.
  const [from, to] = [-1.75, 5.7];
  b.use(BLOCKWORK);
  plate(b, onto, rectangle([from, to], [FOOT, LOW_TOP - 0.36]), 5.6, wall);
  b.use(CONCRETE);
  plate(b, onto, rectangle([from, to], [LOW_TOP - 0.36, LOW_TOP]), 5.6, wall);
  b.use(DARK);
  plate(b, onto, rectangle([0, 7.3], [LOW_TOP, eaves + 0.1]), 5.6, wall - 0.35);

  // Rough-cast across the corner.
  b.use(ROUGHCAST);
  b.quad(
    at(0, 0, 0),
    at(wall + 0.1, 5.65, FOOT),
    at(6.75, 6.75, FOOT),
    at(6.75, 6.75, eaves),
    at(wall + 0.1, 5.65, eaves)
  );
  b.quad(
    at(9, 9, 0),
    at(wall + 0.1, 5.65, FOOT),
    at(6.3, 5.65, FOOT),
    at(6.3, 5.65, eaves),
    at(wall + 0.1, 5.65, eaves)
  );

  // The boxed window, which looks out sideways.
  b.use(CONCRETE);
  plate(b, onto, rectangle([1.35, 3.6], [0.32, 1.52]), wall, wall + 0.48);
  b.use(FRAME);

  for (const a of [1.35, 3.6]) {
    const side = a < 2 ? -0.03 : 0.03;
    plate(
      b,
      onto,
      rectangle([Math.min(a, a + side), Math.max(a, a + side)], [0.45, 1.4]),
      wall + 0.06,
      wall + 0.4
    );
  }

  smallWindow(b, onto, [-0.42, 0.06], [0.8, 1.38], wall);
  smallWindow(b, onto, [-1.62, -1.3], [0.3, 1.5], wall);
}

/** A small pane in a bright timber frame. */
function smallWindow(
  b: ModelBuilder,
  onto: Onto,
  [l, r]: Span,
  [low, high]: Span,
  v: number
) {
  b.use(FRAME);
  plate(b, onto, rectangle([l, r], [low, high]), v, v + 0.05);
  b.use(0x3c3c3c, 0x6c6c6c);

  plate(
    b,
    onto,
    rectangle([l + 0.07, r - 0.07], [low + 0.07, high - 0.07]),
    v + 0.05,
    v + 0.065
  );
}

/** A slope that falls inwards to the valley, with its verge out in the air. */
function butterfly(b: ModelBuilder, at: At) {
  shingles(
    b,
    (level, down, lift) =>
      at(level, down / LEAN, slope(down / LEAN) + lift * LEAN),
    [
      [VERGE, 0],
      [VERGE, VERGE * LEAN],
      [0.1, 0.1],
      [0.1, 0],
    ],
    -1
  );

  const onto = across(at);
  const under = 0.42;

  b.use(SOFFIT);
  b.triangle(
    at(4, 2, 20),
    at(0, 0, RIDGE - under),
    at(VERGE, 0, RIDGE - under),
    at(VERGE, VERGE, slope(VERGE) - under)
  );

  // The flashing along the verge, and the board under it.
  b.use(CAP);

  const edge = (from: number, to: number): Span[] => [
    [0, RIDGE + from],
    [0, RIDGE + to],
    [VERGE + 0.1, slope(VERGE + 0.1) + to],
    [VERGE + 0.1, slope(VERGE + 0.1) + from],
  ];

  plate(b, onto, edge(-0.14, 0.1), VERGE - 0.1, VERGE + 0.07);
  b.use(TIMBER);
  plate(b, onto, edge(-0.52, -0.14), VERGE - 0.07, VERGE + 0.03);
}

/** Rafters, the pair of beams under them, and the strut to the ridge's post. */
function porchTimbers(b: ModelBuilder, at: At) {
  const onto = across(at);

  b.use(TIMBER);

  for (const o of [4.35, 5.2, 6.05, 6.9, 7.75])
    plate(
      b,
      onto,
      [
        [0.1, slope(0.1) - 0.4],
        [o, slope(o) - 0.4],
        [o, slope(o) - 0.66],
        [0.1, slope(0.1) - 0.66],
      ],
      o - 0.04,
      o + 0.04
    );

  b.use(DARK);

  for (const o of [7.22, 7.46])
    plate(
      b,
      onto,
      [
        [0.1, slope(0.1) - 0.6],
        [7.3, slope(7.3) - 0.6],
        [7.3, slope(7.3) - 1.05],
        [0.1, slope(0.1) - 1.05],
      ],
      o - 0.05,
      o + 0.05
    );

  b.use(0x8a8a8a);
  timber(
    b,
    onto,
    [
      [3.1, slope(3.1) - 0.8],
      [0.1, 3.9],
    ],
    0.2,
    [7.27, 7.41]
  );
}

/** Under the porch on one side of its valley. */
function porchSide(b: ModelBuilder, at: At) {
  const onto = across(at);
  const wall = beside(at);

  // The ridge's wall below its glass, and the beam over it.
  b.use(ROUGHCAST);
  plate(
    b,
    wall,
    [
      [3.5, FOOT],
      [7.9, FOOT],
      [7.9, slope(7.9)],
      [3.5, slope(3.5)],
    ],
    -0.1,
    0.12
  );
  b.use(DARK);
  timber(
    b,
    wall,
    [
      [3.4, slope(3.4)],
      [8.2, slope(8.2)],
    ],
    0.36,
    [0.02, 0.3]
  );

  // The chapel's own front behind the porch: doors, a louvred screen, glass.
  const front = 3.62;
  b.use(DARK);

  plate(
    b,
    onto,
    [
      [0, FLOOR],
      [front, FLOOR],
      [front, slope(front) - 0.4],
      [0, RIDGE - 0.4],
    ],
    front - 0.12,
    front
  );

  b.use(ROUGHCAST);
  plate(b, onto, rectangle([0.1, 1.7], [FLOOR, 2.3]), front, front + 0.12);
  b.use(FRAME);
  plate(b, onto, rectangle([1.72, 2.8], [FLOOR, 2.3]), front, front + 0.06);
  b.use(0x424242, 0x3c3c3c);
  plate(b, onto, rectangle([1.8, 2.72], [FLOOR, 2.2]), front, front + 0.08);

  // Tall narrow lights between boards, a few of them clear.
  const rows: Span[] = [
    [2.4, 3.6],
    [3.6, 4.8],
    [4.8, 6.1],
  ];

  rows.forEach(([low, high], n) => {
    for (let i = 0; i < 7; i++) {
      const p = 0.3 + i * 0.35;
      const clear = (i * 5 + n * 4) % 7 < 2;
      b.use(clear ? 0x9a9a9a : 0x464646, clear ? 0x606060 : 0x181818);
      plate(
        b,
        onto,
        rectangle([p, p + 0.35], [low, high]),
        front,
        front + 0.05
      );
      b.use(DARK);
      plate(b, onto, rectangle([p, p + 0.1], [low, high]), front, front + 0.2);
    }

    plate(
      b,
      onto,
      rectangle([0.25, 2.8], [low - 0.07, low + 0.07]),
      front + 0.05,
      front + 0.24
    );
  });

  colouredGlass(
    b,
    onto,
    [
      [0.3, 6.35],
      [2.75, 6.35],
      [2.75, slope(2.75) - 0.75],
      [0.3, slope(0.3) - 0.75],
    ],
    [0.3, 1.1, 1.5, 2.3, 2.75],
    front + 0.03,
    4
  );

  b.use(ROUGHCAST);
  plate(
    b,
    onto,
    [
      [2.85, FLOOR],
      [front + 0.4, FLOOR],
      [front + 0.4, slope(front + 0.4) - 0.5],
      [2.85, slope(2.85) - 0.5],
    ],
    front - 0.1,
    front + 0.4
  );

  // A low box with a flat top either side of the way in.
  plate(b, onto, rectangle([0.1, 2.5], [FOOT, 2.2]), 4.75, 6.75);
  b.use(FRAME);
  plate(b, onto, rectangle([0.45, 1.45], [FLOOR, 1.95]), 6.75, 6.79);
  b.use(0x3c3c3c, 0x3c3c3c);
  plate(b, onto, rectangle([0.53, 1.37], [FLOOR, 1.87]), 6.79, 6.8);
}

/** The gable that closes the sanctuary, under the verge. */
function gable(b: ModelBuilder, at: At, cross: boolean, seed: number) {
  const onto = across(at);
  const wall = 7.95;

  b.use(ROUGHCAST);
  plate(
    b,
    onto,
    [
      [0, FOOT],
      [7.9, FOOT],
      [7.9, slope(7.9) - 0.3],
      [0, RIDGE - 0.3],
    ],
    wall - 0.3,
    wall
  );

  colouredGlass(
    b,
    onto,
    [
      [0.35, 3.5],
      [0.35, slope(0.35) - 0.65],
      [3.65, slope(3.65) - 0.65],
      [3.65, 7.35],
    ],
    [0.35, 1.05, 1.4, 2.1, 2.45, 3.05, 3.3, 3.65],
    wall + 0.03,
    seed
  );

  b.use(TIMBER);
  timber(
    b,
    onto,
    [
      [4.05, slope(4.05) - 0.4],
      [0.1, 3.05],
    ],
    0.36,
    [wall, wall + 0.2]
  );
  plate(b, onto, rectangle([0, 0.35], [1.8, RIDGE - 0.4]), wall, wall + 0.2);

  timber(
    b,
    onto,
    [
      [0.1, slope(0.1) - 0.62],
      [7.9, slope(7.9) - 0.62],
    ],
    0.3,
    [wall, wall + 0.22]
  );

  if (!cross) return;
  b.use(0x8a8a8a);
  plate(b, onto, rectangle([3.8, 4.1], [-0.2, 5.6]), wall, wall + 0.1);
  plate(b, onto, rectangle([2.1, 5.8], [2.55, 2.85]), wall, wall + 0.1);
}

/** What runs down the line where two slopes meet, up on them or under. */
function crease(
  b: ModelBuilder,
  at: At,
  [from, to]: Span,
  half: number,
  [low, high]: Span
) {
  const side = half * Math.SQRT1_2;

  b.loft(
    [from, to].map((r) => [
      at(r - side, r + side, slope(r) + low),
      at(r + side, r - side, slope(r) + low),
      at(r + side, r - side, slope(r) + high),
      at(r - side, r + side, slope(r) + high),
    ])
  );
}

/** The cut end of the beam under a pyramid's corner, out past its eaves. */
function cornerBeam(b: ModelBuilder, at: At) {
  const side = 0.1;

  b.loft(
    (
      [
        [7.4, 1.9, 2.4],
        [8.95, 1.5, 1.86],
      ] as const
    ).map(([r, low, high]) => [
      at(r - side, r + side, low),
      at(r + side, r - side, low),
      at(r + side, r - side, high),
      at(r - side, r + side, high),
    ])
  );
}

/** The column, the pool it stands in, the floor and its steps. */
function porchFloor(b: ModelBuilder, at: At) {
  const block = ([o, p]: Span, [a, c]: Span, y: Span) =>
    plate(b, across(at), rectangle([a, c], y), o, p);

  b.use(CONCRETE);
  block([0, 6.4], [0, 7.6], [FOOT, FLOOR]);
  block([6.4, 7.6], [0, 6.4], [FOOT, FLOOR]);

  // Steps on the west side.
  for (const n of [0, 1, 2, 3])
    block(
      [7.6 + n * 0.36, 7.96 + n * 0.36],
      [2, 6.2],
      [FOOT, FLOOR - 0.2 * (n + 1)]
    );

  // The pool.
  const [near, far] = [6.2, 10.3];
  b.use(0x8a8a8a);
  block([near, far], [far - 0.28, far], [FOOT, 0]);
  block([far - 0.28, far], [near, far], [FOOT, 0]);
  block([near, far], [near, near + 0.2], [FOOT, 0]);
  block([near, near + 0.2], [near, far], [FOOT, 0]);
  b.use(0x3e3e3e);
  block([near, far - 0.2], [near, far - 0.2], [FOOT, -0.22]);

  b.use(ROUGHCAST);
  block([6.25, 7.4], [6.25, 7.4], [FOOT, slope(7.4) - 0.3]);

  // A wall and a planter on the lawn's side.
  b.use(0x7a7a7a);
  block([2.6, 6.2], [9.9, 10.2], [FOOT, 0.5]);
  b.use(DARK);
  block([5, 7.4], [10.4, 10.95], [FOOT, 0.2]);

  // The handrail down the steps.
  b.use(0xb4b4b4);
  b.sides = 6;
  const rail = [at(7.4, 2.05, 0.95), at(8.9, 2.05, 0.3)];
  b.cylinder(rail[0], rail[1], 0.035);
  b.cylinder(at(7.4, 2.05, FLOOR), rail[0], 0.035);
  b.cylinder(at(8.9, 2.05, FOOT), rail[1], 0.035);
  b.sides = 8;
}

/** A flat-sided cap along a ridge, out past the ends of the roof. */
function ridgeCap(b: ModelBuilder, at: At) {
  b.use(CAP);

  b.loft(
    [0, VERGE + 0.16].map((o) =>
      [
        [-0.27, RIDGE - 0.16],
        [0.27, RIDGE - 0.16],
        [0.27, RIDGE + 0.12],
        [0, RIDGE + 0.2],
        [-0.27, RIDGE + 0.12],
      ].map(([a, y]) => at(o, a, y))
    )
  );
}

function chapel(b: ModelBuilder) {
  // Out along one ridge and on toward the next, both ways round each corner.
  const outward = [
    [EAST, NORTH],
    [NORTH, EAST],
    [WEST, SOUTH],
    [SOUTH, WEST],
  ] as const;

  outward.forEach(([out, along], i) => {
    const at = frame(out, along);
    pyramid(b, at, 7.75);
    ridgeWall(b, at, out === NORTH || out === WEST, i + 1);
    ridgeCap(b, at);
  });

  for (const at of [frame(EAST, NORTH), frame(WEST, SOUTH)]) {
    b.use(CAP);
    crease(b, at, [0.1, EAVES + 0.05], 0.1, [0, 0.1]);
    b.use(TIMBER);
    cornerBeam(b, at);
  }

  for (const [out, along] of [
    [WEST, NORTH],
    [NORTH, WEST],
  ] as const) {
    const at = frame(out, along);
    butterfly(b, at);
    porchTimbers(b, at);
    porchSide(b, at);
  }

  for (const [out, along] of [
    [SOUTH, EAST],
    [EAST, SOUTH],
  ] as const) {
    const at = frame(out, along);
    butterfly(b, at);
    gable(b, at, out === SOUTH, out === SOUTH ? 2 : 5);
  }

  for (const at of [frame(WEST, NORTH), frame(EAST, SOUTH)]) {
    b.use(CAP);
    crease(b, at, [0.1, VERGE], 0.07, [0, 0.07]);
    b.use(TIMBER);
    crease(b, at, [3.5, 9], 0.13, [-0.72, -0.3]);
  }

  porchFloor(b, frame(WEST, NORTH));
}

export const futuna: Civic = {
  id: "futuna",
  name: "Futuna Chapel",
  osm: 587376813,
  site: [1745609.7, 5428502.8, 163.8],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    chapel(b);

    return { solid: b.build() };
  },
};

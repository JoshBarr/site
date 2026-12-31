import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// What Wellington High School's concrete blocks share. William Alington's of
// the 1970s and 80s: square blocks of board-marked concrete on one grid, with
// columns and beams that stand out from white panels and narrow windows, green
// roofs with a lantern on top, green fins down the top floor of the tall ones,
// and stairs in round-ended drums with sloping tops.
//
// Set out off the council's textured model of 2022, from above and square on,
// with Ballofstring's photos of 2015 and 2017 and an old one of Alington's
// corner detail, all on Wikimedia Commons.

export const CONCRETE = 0x7e7e7e;
export const PANEL = 0xacacac;
export const ROOF = 0x767676;
const RIB = 0x6c6c6c;
const FIN = 0x6c6c6c;

/** The red round the windows, and the timber under them. */
const FRAME = 0x4e4e4e;
const TIMBER = 0x5c5c5c;
const JOINT = 0x6c6c6c;

/** The main block's middle, which the whole school's set out from. */
const MAIN: Place = [1748582.2, 5426343.4];

const BEARING = 24;

/**
 * The school's own axes for one site: `u` is metres north-north-east of the
 * main block's middle, and `v` east-south-east. The land is drawn 1.15 times
 * its height, so `level` stretches the storeys by a ninth as well: that way
 * they meet the low yards, the hill behind and the link between.
 */
export function yard([east, north, ground]: Civic["site"]) {
  const turn = (BEARING * Math.PI) / 180;
  const [x, z] = [east - MAIN[0], MAIN[1] - north];

  const frame = axes(BEARING, [
    x * Math.sin(turn) - z * Math.cos(turn),
    x * Math.cos(turn) + z * Math.sin(turn),
  ]);

  return {
    ...frame,

    /** Metres above the sea to a height in the model. */
    level: (height: number) => 29.415 + (height - 25.7) * 1.117 - ground * 1.15,
  };
}

export type Yard = ReturnType<typeof yard>;

/** A bay from one column to the next: windows, and white panels as minuses. */
const BAYS = [
  [0.6, -1.2, 1.3, -1.8, 2.4, -0.3],
  [-0.5, 2.3, -1.6, 2.4, -0.8],
  [-0.5, 0.6, -1.5, 1.7, -1.7, 1.2, -0.4],
];

/** One storey of a bay, between its beams. */
function bay(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  parts: readonly number[],
  v: number,
  { seed, plain }: { seed: number; plain: boolean }
) {
  const { b } = wall;
  const whole = parts.reduce((sum, wide) => sum + Math.abs(wide), 0);
  let from = l;

  parts.forEach((wide, i) => {
    const to = from + (Math.abs(wide) * (r - l)) / whole;
    const span: Span = [from, to];

    if (wide < 0) {
      b.use(plain ? 0x868686 : PANEL);
      patch(wall, span, [low, high], v);
    } else {
      const chance = roll(seed * 37 + i * 11);
      const tone = [0x30, 0x36, 0x3e][Math.floor(roll(seed * 17 + i) * 3)];
      const night = chance < 0.24 ? Math.round(300 * (0.3 + chance)) : 9;
      b.use(tone * 0x010101, night * 0x010101);
      patch(wall, span, [low, high], v - 0.05);

      if (!plain) {
        b.use(TIMBER);
        patch(wall, span, [low, low + (high - low) * 0.24], v - 0.03);
        b.use(FRAME);
        patch(wall, [from, from + 0.09], [low, high], v - 0.01);
        patch(wall, [to - 0.09, to], [low, high], v - 0.01);

        if (to - from > 1.9)
          patch(wall, around((from + to) / 2, 0.05), [low, high], v - 0.02);
      }
    }

    if (i && !plain) {
      b.use(CONCRETE);
      wall.block(around(from, 0.07), [low, high], v + 0.2, v - 0.06, "upright");
    }

    from = to;
  });
}

export interface ConcreteBlock {
  /** Its middle, and how far from there its eaves are. */
  middle: Place;
  half: number;
  /** The eaves, and the lowest ground round it, m above the sea. */
  eaves: number;
  foot: number;
  /** How far in from the eaves its columns are, and where along a side. */
  recess: number;
  columns: readonly number[];
  /** The storeys' windows and the beams between them, from the top down. */
  storeys: readonly Span[];
  beams: readonly Span[];
  /** Green fins over the top storey, or else a deep concrete edge. */
  finned: boolean;
  /** How low the concrete goes over the top storey. */
  fascia: number;
  /** The top of the plain wall at the foot, and how far the columns go up. */
  base: number;
  heads: number;
  lantern: { half: number; low: number; high: number; tip?: number };
  seed: number;
}

/** The sides of an oblong, from the south round by the east: each from its left. */
export const oblong = (
  [south, north]: Span,
  [west, east]: Span
): [from: Place, to: Place][] => {
  const corners: Place[] = [
    [south, west],
    [south, east],
    [north, east],
    [north, west],
  ];

  return corners.map((corner, i) => [corner, corners[(i + 1) % 4]]);
};

const square = ([u, v]: Place, half: number) =>
  oblong(around(u, half), around(v, half));

export function concreteBlock(
  b: ModelBuilder,
  frame: Yard,
  block: ConcreteBlock
) {
  const { level } = frame;
  const { middle, half, recess, columns, storeys, beams, finned } = block;
  const heights = ([low, high]: Span): Span => [level(low), level(high)];
  const eaves = level(block.eaves);
  const foot = level(block.foot) - 1;
  const face = -recess;
  const glass = face - 0.7;
  const wide = 0.7;

  square(middle, half).forEach((side, s) => {
    const wall = frame.side(b, ...side);
    const { length } = wall;
    const lines = columns.map((at) => half + at);

    lines.slice(1).forEach((to, k) => {
      const span: Span = [
        k ? lines[k] + wide / 2 : -glass,
        k === lines.length - 2 ? length + glass : to - wide / 2,
      ];

      storeys.forEach((storey, floor) =>
        bay(wall, span, heights(storey), BAYS[(s + k) % 3], glass, {
          seed: block.seed + s * 131 + k * 23 + floor * 7,
          plain: floor === 0 && finned,
        })
      );
    });

    // The columns go up past the top beam, and stand clear of the glass.
    b.use(CONCRETE);

    lines.forEach((at, k) => {
      const span: Span =
        k === 0
          ? [-face, at + wide / 2]
          : k === lines.length - 1
            ? [at - wide / 2, length + face]
            : around(at, wide / 2);

      wall.block(span, [foot, level(block.heads)], face, glass - 0.02);

      if (finned)
        wall.block(
          span,
          heights([block.heads, block.fascia]),
          face,
          glass - 0.02,
          "upright"
        );
    });

    // The beams' ends stick out past the corners, one over the other.
    const reach: Span = [-face - 0.36, length + face + 0.36];

    for (const beam of beams) {
      bar(wall, reach, heights(beam), face - 0.08, glass - 0.02);
      ends(wall, reach, heights(beam), face - 0.08, glass - 0.02);
    }

    const base: Span = [foot, level(block.base)];

    wall.moulding(
      [-face, length + face],
      [
        [face - 0.12, base[0]],
        [face - 0.12, base[1]],
        [glass - 0.02, base[1] + (finned ? 0 : 0.35)],
      ],
      false
    );

    if (finned) {
      const top: Span = [0.4, length - 0.4];
      bar(wall, top, heights([38.8, 39.85]), -0.4, glass - 0.02);

      bar(wall, top, [level(block.fascia), eaves - 0.3], -0.4, glass - 0.02);

      b.use(FIN);
      const step = (columns[1] - columns[0]) / 7;
      const n = Math.round((lines[lines.length - 1] - lines[0]) / step);

      for (let i = 0; i <= n; i++)
        wall.block(
          around(
            lines[0] + (i * (lines[lines.length - 1] - lines[0])) / n,
            0.05
          ),
          [level(38.35), eaves - 0.4],
          -0.06,
          -0.38
        );

      // Its gutter.
      wall.moulding(
        [0, length],
        [
          [-0.5, eaves - 0.42],
          [-0.02, eaves - 0.42],
          [0, eaves],
        ],
        false
      );
    } else {
      wall.moulding(
        [0, length],
        [
          [glass - 0.02, level(block.fascia)],
          [-0.12, level(block.fascia)],
          [-0.12, eaves - 0.06],
        ],
        false
      );
      b.use(RIB);
      bar(wall, [0, length], [eaves - 0.12, eaves], 0, -0.12);
    }
  });

  hippedRoof(b, frame, block, eaves);
}

/** The green roof, up to a square lantern with a flat or a pointed top. */
function hippedRoof(
  b: ModelBuilder,
  { at, side }: Yard,
  { middle, half, eaves: foot, lantern }: ConcreteBlock,
  eaves: number
) {
  const [u, v] = middle;
  const low = eaves + lantern.low - foot;
  const high = eaves + lantern.high - foot;
  const inside = at(u, v, eaves - 30);

  const on = (reach: number, t: number, turn: number, y: number) => {
    const [p, q] = [
      [-reach, t],
      [t, reach],
      [reach, -t],
      [-t, -reach],
    ][turn];

    return at(u + p, v + q, y);
  };

  for (let turn = 0; turn < 4; turn++) {
    b.use(ROOF);
    b.quad(
      inside,
      on(half, -half, turn, eaves),
      on(half, half, turn, eaves),
      on(lantern.half, lantern.half, turn, low),
      on(lantern.half, -lantern.half, turn, low)
    );
    b.use(RIB);

    // Every few of its ribs, each as far up as the hip.
    const n = Math.round(half / 0.6);

    for (let i = 1; i < n; i++) {
      const t = -half + (i * 2 * half) / n;
      const reach = Math.max(Math.abs(t), lantern.half);

      const y =
        low + ((eaves - low) * (reach - lantern.half)) / (half - lantern.half);

      b.quad(
        inside,
        on(half, t - 0.04, turn, eaves + 0.03),
        on(half, t + 0.04, turn, eaves + 0.03),
        on(reach, t + 0.04, turn, y + 0.03),
        on(reach, t - 0.04, turn, y + 0.03)
      );
    }

    // The cap along the hip.
    const hip = (reach: number, y: number, over: number): [Vec, Vec, Vec] => [
      on(reach, reach - over, turn, y + 0.05),
      on(reach + 0.02, reach + 0.02, turn, y + 0.09),
      on(reach - over, reach, turn, y + 0.05),
    ];

    const [foot3, top3] = [hip(half, eaves, 0.2), hip(lantern.half, low, 0.2)];
    b.quad(inside, foot3[0], foot3[1], top3[1], top3[0]);
    b.quad(inside, foot3[1], foot3[2], top3[2], top3[1]);
  }

  for (const line of square(middle, lantern.half)) {
    const wall = side(b, ...line);
    b.use(0x6a6a6a);
    patch(wall, [0, wall.length], [low - 0.1, high], 0);
    b.use(0x5e5e5e);
    wall.row([0.1, wall.length - 0.1], [low, high], 0.02, 0.62, 0.1);
    b.use(ROOF);
    bar(wall, [-0.12, wall.length + 0.12], [high - 0.2, high], 0.12, 0);
  }

  const lid = lantern.half + 0.12;
  const corners = square(middle, lid).map(([corner]) => corner);
  b.use(lantern.tip ? ROOF : 0xa0a0a0);

  if (lantern.tip) {
    const tip = at(u, v, high + lantern.tip - lantern.high);

    corners.forEach((corner, i) =>
      b.triangle(
        inside,
        at(...corner, high),
        at(...corners[(i + 1) % 4], high),
        tip
      )
    );
  } else
    sheet(
      b,
      corners.map((corner) => at(...corner, high))
    );
}

/**
 * A stair in its own drum: from `from`, the middle of its flat end, `long` m to
 * the tip of its round one. Its top slopes from `tops[0]` down to `tops[1]`,
 * and the roof's sunk behind the edge.
 */
export function drum(
  b: ModelBuilder,
  { at, level }: Yard,
  {
    from: [u, v],
    way: [du, dv],
    long,
    wide,
    tops,
    foot,
  }: {
    from: Place;
    way: Place;
    long: number;
    wide: number;
    tops: Span;
    foot: number;
  }
) {
  const STEPS = 7;
  const [high, low] = [level(tops[0]), level(tops[1])];
  const top = (s: number) => high + ((low - high) * s) / long;

  const spot = (s: number, t: number, y: number) =>
    at(u + du * s - dv * t, v + dv * s + du * t, y);

  const outline = (radius: number, start: number): Place[] => [
    [start, -radius],
    ...Array.from({ length: STEPS + 1 }, (_, i): Place => {
      const angle = Math.PI * (i / STEPS - 0.5);

      return [
        long - wide / 2 + Math.cos(angle) * radius,
        Math.sin(angle) * radius,
      ];
    }),
    [start, radius],
  ];

  const [outer, inner] = [outline(wide / 2, 0), outline(wide / 2 - 0.2, 0.2)];
  const line = outline(wide / 2 + 0.012, 0);
  const inside = spot(long / 2, 0, (high + foot) / 2);
  const joints = [29.2, 32.45, 35.7, 38.8].filter((h) => h > foot + 1);
  const ground = level(foot) - 1;

  outer.forEach((p, i) => {
    const j = (i + 1) % outer.length;
    const [q, r, s] = [outer[j], inner[j], inner[i]];
    b.use(CONCRETE);

    b.quad(
      inside,
      spot(...p, ground),
      spot(...q, ground),
      spot(...q, top(q[0])),
      spot(...p, top(p[0]))
    );

    // Its edge, and the inner side of that down to the roof.
    b.quad(
      spot(long / 2, 0, -99),
      spot(...p, top(p[0])),
      spot(...q, top(q[0])),
      spot(...r, top(r[0])),
      spot(...s, top(s[0]))
    );
    b.use(0x6e6e6e);
    b.quad(
      spot((r[0] + s[0]) * 2 - long * 1.5, (r[1] + s[1]) * 2, top(long / 2)),
      spot(...s, top(s[0])),
      spot(...r, top(r[0])),
      spot(...r, top(r[0]) - 0.5),
      spot(...s, top(s[0]) - 0.5)
    );

    if (j === 0) return;
    b.use(JOINT);

    for (const h of joints)
      b.quad(
        inside,
        spot(...line[i], level(h) - 0.05),
        spot(...line[j], level(h) - 0.05),
        spot(...line[j], level(h) + 0.05),
        spot(...line[i], level(h) + 0.05)
      );
  });

  b.use(0x5a5a5a);
  sheet(
    b,
    inner.map((p) => spot(...p, top(p[0]) - 0.45))
  );

  // The slot down its nose that lights the stair.
  const tip = long - wide / 2 + (Math.cos(Math.PI / STEPS / 2) * wide) / 2;

  const slot = (half: number, out: number, edge: number) =>
    b.quad(
      inside,
      spot(tip + out, -half, ground),
      spot(tip + out, half, ground),
      spot(tip + out, half, low - edge),
      spot(tip + out, -half, low - edge)
    );

  b.use(FRAME);
  slot(0.24, 0.015, 0.7);
  b.use(0x343434, 0x2a2a2a);
  slot(0.15, 0.03, 0.8);
}

/**
 * A stretch of the covered way that ties the blocks together: a floor, a flat
 * roof with a low edge, and windows down the `sides` that show, numbered as
 * `oblong`'s are.
 */
export function linkway(
  b: ModelBuilder,
  { side, deck, level }: Yard,
  {
    u: [south, north],
    v: [west, east],
    floor,
    roof,
    sides,
    every = 1.35,
    rail = 0.95,
    cover = 0x929292,
  }: {
    u: Span;
    v: Span;
    /** Metres above the sea. */
    floor: number;
    roof: number;
    sides: readonly number[];
    every?: number;
    /** How high the concrete goes under the glass. */
    rail?: number;
    /** What its roof's painted. */
    cover?: number;
  }
) {
  const [low, high] = [level(floor), level(roof)];

  b.use(0x5c5c5c);
  deck(b, [south, north], [west, east], low - 0.4, false);
  b.use(cover);
  deck(b, [south, north], [west, east], high);

  const walls = oblong([south, north], [west, east]);

  for (const k of sides) {
    const wall = side(b, ...walls[k]);
    const whole: Span = [0, wall.length];
    const glass: Span = [low + rail, high - 0.3];

    b.use(CONCRETE);
    bar(wall, whole, [low - 0.4, glass[0]], 0, -0.2);
    bar(wall, whole, [glass[1], high + 0.26], 0.05, -0.2);
    b.use(0x343434, 0x383838);
    patch(wall, whole, glass, -0.14);
    b.use(0xa0a0a0);

    const n = Math.max(1, Math.round(wall.length / every));

    for (let i = 0; i <= n; i++)
      wall.block(
        around(0.06 + ((wall.length - 0.12) * i) / n, 0.06),
        glass,
        -0.02,
        -0.14,
        "upright"
      );
  }
}

/** What the city's blocks leave out for something: lines of `u`, and of `v`. */
export const cleared = (
  { outline }: Yard,
  [south, north]: Span,
  [west, east]: Span,
  high = 40
) => ({
  outline: outline(oblong([south, north], [west, east]).map(([from]) => from)),
  high,
});

import { round } from "./abelSmithParts";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { shopWindow } from "./ghuzneeParts";
import { ends, patch } from "./officeFronts";
import type { PaneBuilder } from "./shapes";
import { tiled } from "./shopParts";

// What the shops at the top of Cuba Street share, between Abel Smith and Webb
// Streets: shopfronts that turn in to a door, and what's over and under them.

interface Shopfront {
  /** The ground along the wall. */
  foot: (u: number) => number;
  /** The glass's top, and the small panes' over it, if it has them. */
  top: number;
  over?: Span;
  /** The top of the wall. */
  up: number;
  /** How far up the glass starts. */
  stall?: number;
  tone: number;
  frame: number;
  stallTone?: number;
  tiles?: { paint: number; joint: number; size: Span };
  glow?: number;
  show?: "goods" | "tables" | "nothing";
}

interface Length {
  door?: boolean;
  /** Small panes across the top, and sheets of glass under them. */
  panes?: number;
  sheets?: number;
  seed: number;
}

/** A length of shopfront between two places, each along and out from a wall. */
export function turning(
  wall: Elevation,
  glass: PaneBuilder,
  from: Span,
  to: Span,
  {
    foot,
    top,
    over,
    up,
    stall = 0.6,
    tone,
    frame,
    stallTone = tone,
    tiles,
    glow = 0x90,
    show = "goods",
  }: Shopfront,
  { door = false, panes = 2, sheets = 1, seed }: Length
) {
  const { b } = wall;
  const part = new Elevation(b, wall.place(...from), wall.place(...to));
  const { length } = part;
  const ground = Math.max(foot(from[0]), foot(to[0]));
  const u: Span = [0.05, length - 0.05];

  const main: Opening = {
    u: door ? [0.08, length - 0.08] : u,
    y: [ground + (door ? 0.12 : stall), top],
  };

  const holes = over ? [main, { u, y: over }] : [main];
  b.use(tone);
  part.skin([0, length], [ground - 0.6, up], 0, holes, -0.12);

  if (door) {
    sashes(part, glass, main, {
      v: -0.06,
      paint: frame,
      meet: 0.42,
      lit: 1,
      glow,
      frame: 0.12,
      seed,
    });
    b.use(frame);
    patch(part, main.u, [main.y[0], main.y[0] + 0.8], -0.02);
  } else {
    shopWindow(part, glass, main, {
      v: -0.06,
      frame,
      across: sheets,
      show: length > 1.1 ? show : "nothing",
      glow,
      seed,
    });
    const low: Span = [ground - 0.5, ground + stall - 0.06];

    if (tiles) tiled(part, [0, length], low, 0.012, tiles);
    else {
      b.use(stallTone);
      patch(part, [0, length], low, 0.012);
    }

    b.use(frame);
    part.block([0, length], [low[1], low[1] + 0.06], 0.05);
  }

  if (over)
    sashes(
      part,
      glass,
      { u, y: over },
      {
        v: -0.06,
        paint: frame,
        meet: 0,
        across: panes,
        lit: 1,
        glow,
        frame: 0.05,
        seed: seed + 1,
      }
    );
}

/** A level floor or ceiling, from one place out from a wall to another. */
export const level = (
  wall: Elevation,
  [l, r]: Span,
  y: number,
  [near, far]: Span,
  up: 1 | -1
) =>
  wall.face(
    [
      [l, y, near],
      [r, y, near],
      [r, y, far],
      [l, y, far],
    ],
    [0, up, 0]
  );

/** The floor of a way in, and its edge down to the footpath. */
export function step(
  wall: Elevation,
  [l, r]: Span,
  y: number,
  [near, far]: Span
) {
  level(wall, [l, r], y, [near, far], 1);
  patch(wall, [l, r], [y - 0.8, y], far);
}

/** The side of a way in, square to the wall: it faces right for 1. */
export const flank = (
  wall: Elevation,
  u: number,
  [low, high]: Span,
  [near, far]: Span,
  way: 1 | -1
) =>
  wall.face(
    [
      [u, low, near],
      [u, low, far],
      [u, high, far],
      [u, high, near],
    ],
    [way, 0, 0]
  );

/** A lamp in a way in's ceiling. */
export function porchLamp(wall: Elevation, u: number, y: number, v: number) {
  wall.b.use(0x808080, 0xffffff);
  wall.block([u - 0.08, u + 0.08], [y - 0.07, y], v + 0.08, v - 0.08, "hung");
}

/** Stones up a pilaster, with a dark joint between each and the next. */
export function quoins(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  count: number,
  [stone, joint]: readonly [stone: number, joint: number]
) {
  const { b } = wall;
  const tall = (high - low) / count;
  b.use(stone);
  patch(wall, [l, r], [low, high], v);
  ends(wall, [l, r], [low, high], v);
  b.use(joint);

  for (let i = 1; i < count; i++)
    patch(
      wall,
      [l, r],
      [low + tall * i - 0.022, low + tall * i + 0.022],
      v + 0.008
    );
}

/** The iron verandah's edge that 295 to 303 share, up from the north end. */
const edgeAt = (u: number) => 3.16 + u * 0.042;

/** How far out it goes, and how deep the board along its edge is. */
const OUT = 2.5;
const BOARD = 0.36;

export const boardAt = (u: number, from: number): Span => [
  edgeAt(from + u) - BOARD,
  edgeAt(from + u),
];

/** Cast-iron lace from a post's head, on one side of it or both. */
function lace(
  wall: Elevation,
  u: number,
  top: number,
  sides: readonly number[]
) {
  for (const side of sides)
    for (const [reach, drop] of [
      [0.55, 0.42],
      [0.3, 0.24],
    ]) {
      const arc = Array.from({ length: 5 }, (_, k): Span => {
        const angle = (k / 4) * (Math.PI / 2);

        return [
          u + side * (0.04 + reach * (1 - Math.cos(angle))),
          top - drop * (1 - Math.sin(angle)),
        ];
      });

      for (let k = 1; k < arc.length; k++) {
        const [p, q] = [arc[k - 1], arc[k]];

        for (const way of [1, -1])
          wall.face(
            [
              [p[0], p[1], OUT],
              [p[0] + side * 0.05, p[1] - 0.05, OUT],
              [q[0] + side * 0.03, q[1] - 0.05, OUT],
              [q[0], q[1], OUT],
            ],
            [0, 0, way]
          );
      }
    }
}

/**
 * A length of that verandah, which climbs with the street, on cast posts.
 * `from` is how far along it this length starts, and `last` closes its end.
 */
export function climbing(
  wall: Elevation,
  [l, r]: Span,
  {
    from = 0,
    stands,
    foot,
    tone,
    last = false,
  }: {
    from?: number;
    stands: readonly number[];
    foot: (u: number) => number;
    tone: number;
    last?: boolean;
  }
) {
  const { b } = wall;
  const near = (u: number) => 3.96 + (from + u) * 0.012;
  const far = (u: number) => edgeAt(from + u);

  const slope = ([p, q]: Span, lift: number, way: 1 | -1) =>
    wall.face(
      [
        [p, near(p) + lift, 0],
        [q, near(q) + lift, 0],
        [q, far(q) + lift, OUT],
        [p, far(p) + lift, OUT],
      ],
      [0, way, way * 0.3]
    );

  // It twists as it climbs, so it's laid in short lengths.
  const n = Math.round((r - l) / 0.42);
  const at = (i: number) => l + ((r - l) * i) / n;
  const lay = 3;

  for (let i = 0; i < n; i += lay) {
    const part: Span = [at(i), at(Math.min(i + lay, n))];
    b.use(0x808080);
    slope(part, 0, 1);
    b.use(0x606060);
    slope(part, -0.04, -1);
  }

  b.use(0x747474);

  for (let i = 1; i < n; i++) slope([at(i) - 0.05, at(i) + 0.05], 0.016, 1);

  // The board, sloping with the street, and the gutter on top of it.
  b.use(tone);

  for (const [v, way] of [
    [OUT + 0.03, 1],
    [OUT - 0.03, -1],
  ])
    wall.face(
      [
        [l, far(l) - BOARD, v],
        [r, far(r) - BOARD, v],
        [r, far(r), v],
        [l, far(l), v],
      ],
      [0, 0, way]
    );

  wall.face(
    [
      [l, far(l) - BOARD, OUT + 0.03],
      [r, far(r) - BOARD, OUT + 0.03],
      [r, far(r) - BOARD, OUT - 0.03],
      [l, far(l) - BOARD, OUT - 0.03],
    ],
    [0, -1, 0]
  );

  for (const [v, w, y, z, up] of [
    [OUT + 0.03, OUT + 0.12, -0.04, -0.02, -1],
    [OUT + 0.12, OUT + 0.12, -0.02, 0.05, 0],
    [OUT + 0.12, OUT - 0.03, 0.05, 0.05, 1],
  ])
    wall.face(
      [
        [l, far(l) + y, v],
        [r, far(r) + y, v],
        [r, far(r) + z, w],
        [l, far(l) + z, w],
      ],
      [0, up, up ? 0 : 1]
    );

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ]) {
    if (side > 0 ? !last : from) continue;

    for (const way of [side, -side])
      wall.face(
        [
          [u, near(u), 0],
          [u, far(u), OUT],
          [u, far(u) - BOARD, OUT],
          [u, far(u) - BOARD, 0],
        ],
        [way, 0, 0]
      );
  }

  for (const u of stands) {
    const top = far(u) - BOARD;
    round(
      wall,
      [u, OUT - 0.03],
      [
        [foot(u) - 0.35, 0.09],
        [foot(u) + 0.1, 0.09],
        [foot(u) + 0.16, 0.055],
        [top - 0.42, 0.045],
        [top - 0.38, 0.085],
        [top - 0.3, 0.05],
        [top, 0.075],
      ],
      6
    );
    lace(
      wall,
      u,
      top + 0.02,
      [-1, 1].filter((side) => u + side * 0.55 > l && u + side * 0.55 < r)
    );
  }
}

/** Round the top of a shallow arch from left to right, in short steps. */
export const bow = (u: number, half: number, foot: number, rise: number) => {
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const reach = Math.asin(half / radius);

  return Array.from({ length: 13 }, (_, i): Span => {
    const angle = reach * (i / 6 - 1);

    return [
      u + Math.sin(angle) * radius,
      foot + rise - radius + Math.cos(angle) * radius,
    ];
  });
};

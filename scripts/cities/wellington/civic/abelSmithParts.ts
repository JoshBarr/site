import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { sign, widthOf } from "./letters";
import { around, bar, patch, post } from "./officeFronts";
import type { PaneBuilder } from "./shapes";
import { iron, prop } from "./shopParts";
import { shade } from "./upperCubaParts";

// What the shops on Cuba Street either side of Abel Smith Street share: walls
// of lapped boards and of iron, verandahs that lean out on posts, and letters
// painted on a board that's folded.

/** What openings leave of a line along a wall at a height. */
function clear([l, r]: Span, y: number, holes: readonly Opening[]) {
  const spans: Span[] = [];
  let from = l;

  for (const { u } of holes
    .filter((hole) => hole.y[0] < y && hole.y[1] > y)
    .toSorted((p, q) => p.u[0] - q.u[0])) {
    if (u[0] > from + 0.02) spans.push([from, u[0]]);
    from = Math.max(from, u[1]);
  }

  if (r > from + 0.02) spans.push([from, r]);

  return spans;
}

/** Lines along a wall: the laps of its boards, or the shade in iron's waves. */
export function laps(
  wall: Elevation,
  along: Span | ((y: number) => Span),
  [low, high]: Span,
  tone: number,
  {
    holes = [],
    every = 0.21,
    wide = 0.028,
    v = 0.012,
  }: {
    holes?: readonly Opening[];
    every?: number;
    wide?: number;
    v?: number;
  } = {}
) {
  const n = Math.round((high - low) / every);
  wall.b.use(tone);

  for (let i = 1; i < n; i++) {
    const y = low + ((high - low) * i) / n;

    for (const span of clear(
      along instanceof Function ? along(y) : along,
      y,
      holes
    ))
      patch(wall, span, around(y, wide / 2), v);
  }
}

/** A front of lapped boards, its openings cut and its laps drawn. */
export function boarded(
  wall: Elevation,
  along: Span,
  heights: Span,
  tone: number,
  {
    holes = [],
    every,
    back = -0.24,
  }: { holes?: Opening[]; every?: number; back?: number } = {}
) {
  wall.b.use(tone);
  wall.skin(along, heights, 0, holes, back);
  laps(wall, along, heights, shade(tone, 0.8), { holes, every });
}

/** Upright lines on a wall: iron's ribs, or battens over sheets. */
export function ribs(
  wall: Elevation,
  [l, r]: Span,
  heights: (u: number) => Span,
  tone: number,
  { every = 0.3, wide = 0.05, v = 0.012 } = {}
) {
  const n = Math.max(2, Math.round((r - l) / every));
  wall.b.use(tone);

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;
    patch(wall, around(u, wide / 2), heights(u), v);
  }
}

/** A sash window in a frame that stands out from the wall, with a sill. */
export function framedSash(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    trim,
    paint,
    wide = 0.13,
    out = 0.06,
    sill = 0.12,
    ...rest
  }: Parameters<typeof sashes>[3] & {
    trim: number;
    wide?: number;
    out?: number;
    sill?: number;
  }
) {
  const [l, r] = hole.u;
  const [low] = hole.y;
  sashes(wall, glass, hole, { paint, ...rest });
  wall.b.use(trim);
  wall.surround(hole, wide, out);
  wall.block(
    [l - wide - 0.06, r + wide + 0.06],
    [low - 0.1, low],
    out + sill,
    0,
    "all"
  );
}

interface Lean {
  /** Where its iron meets the wall, and its edge. */
  high: number;
  low: number;
  reach: number;
  iron: number;
  rib: number;
  board: number;
  /** The depth of the board along its edge. */
  deep?: number;
  /** The boards that close its ends, at the left and the right. */
  ends?: readonly [boolean, boolean];
}

/** A verandah that leans straight out from a wall, with a board on its edge. */
export function lean(
  wall: Elevation,
  [l, r]: Span,
  {
    high,
    low,
    reach,
    iron: paint,
    rib,
    board,
    deep = 0.3,
    ends = [true, true],
  }: Lean
) {
  const { b } = wall;
  iron(
    wall,
    [l, r],
    [
      [0, high],
      [reach, low],
    ],
    { paint, rib, under: 0x585858, every: 0.24 }
  );
  b.use(board);
  wall.block([l, r], [low - deep, low + 0.03], reach + 0.05, reach);

  for (const [i, [u, side]] of (
    [
      [l, -1],
      [r, 1],
    ] as const
  ).entries()) {
    if (!ends[i]) continue;

    for (const way of [side, -side])
      wall.face(
        [
          [u, high, 0],
          [u, low, reach],
          [u, low - deep, reach],
          [u, low - deep, 0],
        ],
        [way, 0, 0]
      );
  }
}

/** Posts with a small bracket each way at their heads. */
export function braced(
  wall: Elevation,
  along: readonly number[],
  v: number,
  foot: (u: number) => number,
  top: number,
  { half = 0.05, arm = 0.35 } = {}
) {
  for (const [i, u] of along.entries()) {
    prop(wall, [u, v], [foot(u) - 0.3, top], half);

    if (!arm) continue;

    for (const side of [-1, 1]) {
      if ((side < 0 && !i) || (side > 0 && i === along.length - 1)) continue;

      for (const facing of [1, -1])
        wall.face(
          [
            [u + side * half, top - arm, v],
            [u + side * (half + arm * 0.35), top - arm * 0.35, v],
            [u + side * (half + arm), top, v],
            [u + side * half, top, v],
          ],
          [0, 0, facing]
        );
    }
  }
}

/** Cast-iron lace in the corners between posts and what's over them. */
export function laces(
  wall: Elevation,
  along: readonly number[],
  v: number,
  top: number
) {
  for (const [i, u] of along.entries())
    for (const side of [-1, 1]) {
      if (side < 0 ? !i : i === along.length - 1) continue;

      for (const [reach, drop, wide] of [
        [0.52, 0.5, 0.035],
        [0.3, 0.28, 0.03],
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
                [p[0], p[1], v],
                [p[0] + side * wide, p[1] - wide, v],
                [q[0] + side * wide * 0.5, q[1] - wide, v],
                [q[0], q[1], v],
              ],
              [0, 0, way]
            );
        }
      }
    }
}

/** Something round, from [up, radius]s: a ball on a post, seen all round. */
export function round(
  wall: Elevation,
  [u, v]: Span,
  outline: readonly Span[],
  sides = 7
) {
  wall.b.loft(
    outline.map(([y, radius]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;

        return wall.at([
          u + Math.cos(angle) * radius,
          y,
          v + Math.sin(angle) * radius,
        ]);
      })
    ),
    { caps: false }
  );
}

/** A pipe down a wall. */
export const pipe = (wall: Elevation, u: number, heights: Span, v = 0.02) =>
  post(wall, [u, v], heights, 0.055, [-1, 0, 1]);

/** A shelf's edge along a wall, its top and its foot. */
export const ledge = (
  wall: Elevation,
  along: Span,
  y: number,
  thick: number,
  out: number
) => bar(wall, along, [y, y + thick], out);

/** Keeps a sign's strokes flat, as places along and up. */
class Strokes extends ModelBuilder {
  readonly shapes: Span[][] = [];

  override slab(points: Vec[]) {
    this.shapes.push(points.map(([x, y]): Span => [x, y]));
  }
}

/** Letters as flat shapes, [along, up]s, from where they start. */
function strokes(
  text: string,
  [u, y]: Span,
  size: number,
  { weight = 0.2, wide = 1 } = {}
) {
  const held = new Strokes();
  sign(held, text, [0, 0, 0], [1, 0], { size, weight, depth: 0 });

  return held.shapes.map((shape) =>
    shape.map(([p, q]): Span => [u + p * wide, y + q])
  );
}

/** Letters that start at a place, and run up to another. */
export const filling = (
  text: string,
  [l, r]: Span,
  y: number,
  size: number,
  weight?: number
) =>
  strokes(text, [l, y], size, {
    weight,
    wide: (r - l) / (widthOf(text) * size),
  });

/** What's left of a flat shape on one side of a height. */
function cut(points: readonly Span[], y: number, side: 1 | -1) {
  return points.flatMap((p, i): Span[] => {
    const q = points[(i + 1) % points.length];
    const [from, to] = [(p[1] - y) * side, (q[1] - y) * side];
    const kept = from >= 0 ? [p] : [];

    if (from * to >= 0) return kept;

    const t = from / (from - to);

    return [...kept, [p[0] + (q[0] - p[0]) * t, y]];
  });
}

/**
 * Paint on a board that's folded along a height: flat shapes, bent where they
 * cross the fold. `out` is how far out the board is at each height.
 */
export function folded(
  wall: Elevation,
  shapes: readonly (readonly Span[])[],
  fold: number,
  out: (y: number) => number,
  lift = 0.012
) {
  for (const shape of shapes)
    for (const side of [1, -1] as const) {
      const part = cut(shape, fold, side);

      if (part.length < 3) continue;
      wall.face(
        part.map(([u, y]) => [u, y, out(y) + lift] as const),
        [0, 0, 1]
      );
    }
}

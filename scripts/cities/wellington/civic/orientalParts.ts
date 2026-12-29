import { BufferAttribute, type BufferGeometry } from "three";
import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the old houses and flats along Oriental Parade share: a frame that
// stands square to the street, plain windows in many shapes, and railings.

/**
 * A building that looks `degrees` round from east, clockwise as seen from
 * above: metres along to the right as its front's seen from the street, up,
 * and out towards the street, all from the site's middle.
 */
export function frame(b: ModelBuilder, degrees: number) {
  const angle = (degrees * Math.PI) / 180;
  const [nx, nz] = [Math.cos(angle), Math.sin(angle)];

  const place = (u: number, v: number): Place => [
    u * nz + v * nx,
    -u * nx + v * nz,
  ];

  const wall = (p: Span, q: Span) => new Elevation(b, place(...p), place(...q));

  return {
    place,
    wall,

    at: (u: number, y: number, v: number): Vec => {
      const [x, z] = place(u, v);

      return [x, y, z];
    },

    /** Walls that face the street, or left or right as seen from there. */
    front: (v: number) => wall([0, v], [1, v]),
    left: (u: number) => wall([u, 0], [u, 1]),
    right: (u: number) => wall([u, 0], [u, -1]),

    outline: (corners: readonly Span[]) => corners.map(([u, v]) => place(u, v)),
  };
}

export type Frame = ReturnType<typeof frame>;

/** A flat strip on a wall. */
export const patch = (
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number
) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A flat shape at a height, that faces up or down. It has to be convex. */
export const level = (
  b: ModelBuilder,
  f: Frame,
  corners: readonly Span[],
  y: number,
  up = true
) => {
  const [u, v] = [0, 1].map(
    (k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length
  );

  b.polygon(
    f.at(u, y + (up ? -9 : 9), v),
    corners.map(([p, q]) => f.at(p, y, q))
  );
};

/** A flat ribbon along a line of [along, up]s, as wide as `wide`. */
export function ribbon(
  e: Elevation,
  line: readonly Span[],
  wide: number,
  v: number
) {
  const side = line.map((p, i): Span => {
    const a = line[Math.max(i - 1, 0)];
    const c = line[Math.min(i + 1, line.length - 1)];
    const [du, dy] = [c[0] - a[0], c[1] - a[1]];
    const length = Math.hypot(du, dy) || 1;

    return [(-dy / length) * (wide / 2), (du / length) * (wide / 2)];
  });

  for (let i = 1; i < line.length; i++) {
    const [p, q, s, t] = [line[i - 1], line[i], side[i - 1], side[i]];

    e.face(
      [
        [p[0] - s[0], p[1] - s[1], v],
        [q[0] - t[0], q[1] - t[1], v],
        [q[0] + t[0], q[1] + t[1], v],
        [p[0] + s[0], p[1] + s[1], v],
      ],
      [0, 0, 1]
    );
  }
}

/** Part of a circle or an oval, in degrees anticlockwise from its right. */
export const arc = (
  [u, y]: Span,
  [wide, tall]: Span,
  [from, to]: Span,
  steps: number
) =>
  Array.from({ length: steps + 1 }, (_, i): Span => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;

    return [u + Math.cos(angle) * wide, y + Math.sin(angle) * tall];
  });

/** Thin lines across a wall at even steps: the shadows under its boards. */
function lines(
  e: Elevation,
  [low, high]: Span,
  edges: Span | ((y: number) => Span),
  { every, v, thick = 0.03 }: { every: number; v: number; thick?: number }
) {
  const n = Math.max(1, Math.round((high - low) / every));

  for (let i = 1; i < n; i++) {
    const y = low + ((high - low) * i) / n;
    const [l, r] = edges instanceof Function ? edges(y) : edges;

    if (r - l > 0.05) patch(e, [l, r], [y - thick / 2, y + thick / 2], v);
  }
}

export const darker = (tone: number, by: number) =>
  Math.round((tone & 255) * by) * 0x010101;

/** A wall of boards: one face, and the shadow under each board. */
export function boarded(
  e: Elevation,
  heights: Span,
  edges: Span,
  tone: number,
  { v = 0, every = 0.24 }: { v?: number; every?: number } = {}
) {
  e.b.use(tone);
  patch(e, edges, heights, v);
  e.b.use(darker(tone, 0.72));
  lines(e, heights, edges, { every, v: v + 0.006 });
}

export interface Window {
  /** What its sashes and bars are painted, and what's round it. */
  paint: number;
  trim?: number;
  /** Where its upright bars are, 0 to 1 across it, and its rails, 0 to 1 up. */
  bars?: readonly number[];
  rails?: readonly number[];
  /** Only over the highest rail: the bars of a row of small lights. */
  top?: readonly number[];
  /** How wide what's round it is, and how far out. */
  wide?: number;
  out?: number;
  sill?: number;
  /** How thick its own frame and its bars are. */
  frame?: number;
  thin?: number;
  v?: number;
  lit?: number;
  glow?: number;
  /** The same for windows of one room, so they're lit or dark together. */
  seed?: number;
}

/** A window that stands on a wall's face, over a dark sheet lit at night. */
export function casement(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    paint,
    trim = paint,
    bars = [],
    rails = [],
    top = [],
    wide = 0.12,
    out = 0.09,
    sill = 0.08,
    frame: rim = 0.05,
    thin = 0.045,
    v = 0,
    lit = 0.5,
    glow = 0x8c,
    seed,
  }: Window
) {
  const { b } = e;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  e.glaze(glass, hole, { v: v + 0.06, across: 1, lit, glow, seed });
  b.use(paint);

  const front = v + 0.068;
  patch(e, [l, l + rim], [low, high], front);
  patch(e, [r - rim, r], [low, high], front);
  patch(e, [l, r], [low, low + rim], front);
  patch(e, [l, r], [high - rim, high], front);

  const y = (t: number) => low + (high - low) * t;
  const u = (t: number) => l + (r - l) * t;

  for (const t of rails)
    patch(e, [l, r], [y(t) - thin / 2, y(t) + thin / 2], front + 0.004);

  for (const t of bars)
    patch(e, [u(t) - thin / 2, u(t) + thin / 2], [low, high], front + 0.004);

  const head = Math.max(0, ...rails);

  for (const t of top)
    patch(
      e,
      [u(t) - thin / 2, u(t) + thin / 2],
      [y(head), high],
      front + 0.004
    );

  b.use(trim);

  if (hole.rise) {
    // Its corners are what's left over an arch.
    const line = arc(
      [(l + r) / 2, high - hole.rise],
      [(r - l) / 2, hole.rise],
      [180, 0],
      8
    );

    line.slice(1).forEach((q, i) => {
      const p = line[i];
      const side = p[0] + q[0] < l + r ? l : r;

      e.face(
        [
          [side, high, front + 0.008],
          [p[0], p[1], front + 0.008],
          [q[0], q[1], front + 0.008],
        ],
        [0, 0, 1]
      );
    });
  }

  if (wide) e.surround({ u: hole.u, y: hole.y }, wide, v + out, v);

  if (sill)
    e.block(
      [l - wide - 0.04, r + wide + 0.04],
      [low - sill, low],
      v + out + 0.06,
      v
    );
}

/** Thin bars between two rails, seen from both sides. */
export function railing(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  {
    every = 0.2,
    thin = 0.025,
    rail = 0.05,
  }: { every?: number; thin?: number; rail?: number } = {}
) {
  const n = Math.max(1, Math.round((r - l) / every));

  for (const way of [-1, 1]) {
    const face = ([a, c]: Span, [y, z]: Span) =>
      e.face(
        [
          [a, y, v],
          [c, y, v],
          [c, z, v],
          [a, z, v],
        ],
        [0, 0, way]
      );

    face([l, r], [high - rail, high]);
    face([l, r], [low + 0.06, low + 0.06 + rail * 0.7]);

    for (let i = 0; i <= n; i++) {
      const u = l + ((r - l) * i) / n;
      face([u - thin / 2, u + thin / 2], [low, high - rail]);
    }
  }
}

/** A square post that stands clear of any wall. */
export function post(
  b: ModelBuilder,
  f: Frame,
  [u, v]: Span,
  [low, high]: Span,
  half: number
) {
  b.loft(
    [low, high].map((y) => [
      f.at(u - half, y, v - half),
      f.at(u + half, y, v - half),
      f.at(u + half, y, v + half),
      f.at(u - half, y, v + half),
    ]),
    { caps: false }
  );
}

/** A box between two places along, two heights and two distances out. */
export function box(
  b: ModelBuilder,
  f: Frame,
  [l, r]: Span,
  [low, high]: Span,
  [back, front]: Span
) {
  b.loft(
    [low, high].map((y) => [
      f.at(l, y, back),
      f.at(r, y, back),
      f.at(r, y, front),
      f.at(l, y, front),
    ])
  );
}

/** A line moved out from its wall, its corners still meeting. */
const outward = (line: readonly Span[], by: number) =>
  line.map(([u, v], i): Span => {
    const [a, c] = [
      line[Math.max(i - 1, 0)],
      line[Math.min(i + 1, line.length - 1)],
    ];

    const [du, dv] = [c[0] - a[0], c[1] - a[1]];
    const length = Math.hypot(du, dv) || 1;

    return [u - (dv / length) * by, v + (du / length) * by];
  });

/**
 * A window that bends round a wall: glass on each length of its line, all lit
 * together, in a thin frame with rails across it, 0 to 1 up. Its glass goes
 * apart from the rest, for `seamless`.
 */
export function curved(
  b: ModelBuilder,
  f: Frame,
  glass: PaneBuilder,
  line: readonly Span[],
  [low, high]: Span,
  {
    paint,
    rails = [],
    seed = low * 31 + line[0][0] * 7,
    lit = 0.5,
    glow = 0x8c,
  }: {
    paint: number;
    rails?: readonly number[];
    seed?: number;
    lit?: number;
    glow?: number;
  }
) {
  const out = outward(line, 0.08);

  out.slice(1).forEach((q, i) => {
    const e = f.wall(out[i], q);

    e.glaze(
      glass,
      { u: [0, e.length], y: [low, high] },
      { v: 0, across: 1, seed, lit, glow }
    );
    b.use(paint);

    for (const [y, half] of [
      [low + 0.03, 0.03],
      [high - 0.03, 0.03],
      ...rails.map((t) => [low + (high - low) * t, 0.022]),
    ])
      patch(e, [0, e.length], [y - half, y + half], 0.01);
  });
}

/**
 * All of a model's glass. The shader frames every pane, but a bent one's are
 * lengths of one sheet: they say they're the middle of a pane from end to end.
 */
export function seamless(flat: PaneBuilder, bent: PaneBuilder) {
  const [one, two]: BufferGeometry[] = [flat.build(), bent.build()];
  const panes = two.getAttribute("pane");

  for (let i = 0; i < panes.count; i++) panes.setX(i, 0.5);

  for (const name of ["position", "normal", "pane", "look"]) {
    const [p, q] = [one, two].map((g) => g.getAttribute(name));
    const values = new Float32Array(p.array.length + q.array.length);
    values.set(p.array);
    values.set(q.array, p.array.length);
    one.setAttribute(name, new BufferAttribute(values, p.itemSize));
  }

  return one;
}

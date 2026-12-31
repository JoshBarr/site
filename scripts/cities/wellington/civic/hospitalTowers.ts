import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { Elevation, type Opening, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the hospital's blocks of the 1970s share, the medical school among
// them: raw concrete in storeys of 3.83 m, each with a white edge to its floor,
// and open galleries round the outside with the windows set back behind.

/** What these need of a building's own `axes`. */
export interface Axes {
  at: (u: number, v: number, y: number) => Vec;
  side: (b: ModelBuilder, from: Place, to: Place) => Elevation;
  deck: (
    b: ModelBuilder,
    along: Span,
    across: Span,
    y: number,
    up?: boolean
  ) => void;
}

export const STOREY = 3.83;

export const CONCRETE = 0x8a8a8a;
export const WEATHERED = 0x6e6e6e;
export const EDGE = 0xbcbcbc;
export const JOINT = 0x626262;
export const BRICK = 0x686868;
export const SILL = 0xb0b0b0;
export const PANEL = 0x767676;
export const ROOF = 0x505050;
export const RAIL = 0x909090;
export const GLASS = 0x32;

/** How high a floor's white edge is. */
export const LIP = 0.95;

/** The feet of so many floors' edges, from the top one down. */
export const feet = (top: number, count: number) =>
  Array.from({ length: count }, (_, i) => top - i * STOREY);

/** Plain walls round a block, by the ways they face, and its roof if it has one. */
export function mass(
  b: ModelBuilder,
  ax: Axes,
  [south, north]: Span,
  [west, east]: Span,
  [low, high]: Span,
  hex: number,
  { sides = "nesw", roof }: { sides?: string; roof?: number } = {}
) {
  b.use(hex);

  for (const [way, from, to] of [
    ["n", [north, east], [north, west]],
    ["e", [south, east], [north, east]],
    ["s", [south, west], [south, east]],
    ["w", [north, west], [south, west]],
  ] as const) {
    if (!sides.includes(way)) continue;

    const wall = ax.side(b, from, to);
    patch(wall, [0, wall.length], [low, high], 0);
  }

  if (roof === undefined) return;

  b.use(roof);
  ax.deck(b, [south, north], [west, east], high);
}

/** Upright faces along a line of places, seen from its right-hand side. */
export function round(
  b: ModelBuilder,
  ax: Axes,
  line: readonly Place[],
  up: Span
) {
  for (let i = 1; i < line.length; i++) {
    const wall = ax.side(b, line[i - 1], line[i]);
    patch(wall, [0, wall.length], up, 0);
  }
}

/** Floors that show as white bands on a plain wall. */
export function bands(
  wall: Elevation,
  along: Span,
  levels: readonly number[],
  v = 0.12,
  hex = EDGE
) {
  wall.b.use(hex);

  for (const foot of levels) bar(wall, along, [foot, foot + LIP], v);
}

/** The upright joints between a wall's panels, `every` m or so. */
export function joints(
  wall: Elevation,
  [l, r]: Span,
  up: Span,
  every: number,
  hex = JOINT,
  v = 0.025
) {
  const n = Math.max(1, Math.round((r - l) / every));
  wall.b.use(hex);

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;
    patch(wall, [u - 0.035, u + 0.035], up, v);
  }
}

/** The level joints, a line at the foot of each storey. */
export function courses(
  wall: Elevation,
  along: Span,
  levels: readonly number[],
  hex = JOINT,
  v = 0.03
) {
  wall.b.use(hex);

  for (const y of levels) patch(wall, along, [y - 0.05, y + 0.05], v);
}

/** Dark glass with rooms lit here and there. */
export const glazed = (
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  v: number,
  across = Math.max(1, Math.round((hole.u[1] - hole.u[0]) / 1.6))
) =>
  wall.glaze(glass, hole, {
    v,
    across,
    lit: 0.36,
    glow: 0x70,
    behind: GLASS,
  });

/** What's between a line's columns, each `wide` m, from `l` to `r`. */
export function gaps([l, r]: Span, columns: readonly number[], wide: number) {
  const edges = [l, ...columns.flatMap((u) => [u - wide / 2, u + wide / 2]), r];

  return Array.from({ length: edges.length / 2 }, (_, i): Span => [
    edges[2 * i],
    edges[2 * i + 1],
  ]).filter(([from, to]) => to > from + 0.2);
}

export interface Gallery {
  /** From one end of it to the other, along the wall. */
  along: Span;
  /** The feet of its white edges, from the top one down. */
  levels: readonly number[];
  /** How far in the wall is. */
  deep: number;
  /** The columns that stand out of the wall, by their middles. */
  columns: readonly number[];
  wide?: number;
  /** The wall under the windows: how high, over the floor, and its grey. */
  sill?: number;
  under?: number;
  /** A concrete rail on posts, this far apart. */
  posts?: number;
  /** The underside of the roof over the top floor. */
  head?: number;
  /** The column's grey, and that of the thin posts up each side of it. */
  column?: number;
  jamb?: number;
  /** What fills in the rail between its posts. */
  infill?: number;
  /** Plain panels behind it, with no windows. */
  blank?: boolean;
}

/**
 * Open galleries, one over the other, with a wall of windows behind them:
 * `wall` is the line of their outer edges.
 */
export function gallery(
  wall: Elevation,
  glass: PaneBuilder,
  {
    along: [l, r],
    levels,
    deep,
    columns,
    wide = 0.6,
    sill = 1.05,
    under = PANEL,
    posts,
    head = levels[0] + STOREY,
    column = CONCRETE,
    jamb,
    infill,
    blank = false,
  }: Gallery
) {
  const { b } = wall;

  levels.forEach((foot, i) => {
    const floor = foot + LIP;
    const soffit = i ? levels[i - 1] : head;

    b.use(EDGE);
    bar(wall, [l, r], [foot, floor], 0, -deep);

    if (soffit - floor < 0.6) return;

    b.use(under);
    patch(wall, [l, r], [floor, blank ? soffit : floor + sill], -deep);

    if (!blank) {
      b.use(SILL);
      bar(
        wall,
        [l, r],
        [floor + sill, floor + sill + 0.12],
        -deep + 0.12,
        -deep
      );

      for (const u of gaps([l, r], columns, wide))
        glazed(
          wall,
          glass,
          { u, y: [floor + sill + 0.12, soffit] },
          -deep + 0.07
        );
    }

    for (const u of columns) {
      const [from, to] = [u - wide / 2, u + wide / 2];

      b.use(column);
      wall.block([from, to], [floor, soffit], -deep + 0.4, -deep, "upright");

      if (jamb === undefined) continue;

      b.use(jamb);
      patch(wall, [from, from + 0.34], [floor, soffit], -deep + 0.43);
      patch(wall, [to - 0.34, to], [floor, soffit], -deep + 0.43);
    }

    if (infill !== undefined) {
      b.use(infill);
      patch(wall, [l, r], [floor, floor + 0.72], -0.17);
    }

    if (posts === undefined) return;

    b.use(RAIL);
    bar(wall, [l, r], [floor + 0.72, floor + 0.94], -0.06, -0.2);
    const n = Math.max(1, Math.round((r - l) / posts));

    for (let k = 0; k <= n; k++) {
      const u = l + 0.07 + ((r - l - 0.14) * k) / n;

      wall.block(
        [u - 0.07, u + 0.07],
        [floor, floor + 0.72],
        -0.06,
        -0.18,
        "upright"
      );
    }
  });
}

/** A round pipe, from one place to another on plan. */
export function pipe(
  b: ModelBuilder,
  ax: Axes,
  from: readonly [u: number, v: number, y: number],
  to: readonly [u: number, v: number, y: number],
  radius: number,
  sides = 6
) {
  const before = b.sides;
  b.sides = sides;
  b.cylinder(ax.at(...from), ax.at(...to), radius);
  b.sides = before;
}

/** A flat shape by its corners, `u`, `v` and `y`. */
export const plane = (
  b: ModelBuilder,
  ax: Axes,
  corners: readonly (readonly [u: number, v: number, y: number])[],
  up = true
) =>
  sheet(
    b,
    corners.map((p) => ax.at(...p)),
    up
  );

/**
 * A roof that slopes up `inset` m from the walls' tops, on the sides named.
 * With a `floor`, the flat roof inside it is lower, and it's seen from within.
 */
export function mansard(
  b: ModelBuilder,
  ax: Axes,
  [south, north]: Span,
  [west, east]: Span,
  [low, high]: Span,
  inset: number,
  hex: number,
  {
    sides = "nesw",
    floor = high,
    roof,
  }: { sides?: string; floor?: number; roof?: number } = {}
) {
  const by = (way: string) => (sides.includes(way) ? inset : 0);

  const [s, n] = [south + by("s"), north - by("n")];
  const [w, e] = [west + by("w"), east - by("e")];

  for (const [way, p, q, r, t] of [
    ["n", [north, east], [north, west], [n, w], [n, e]],
    ["e", [south, east], [north, east], [n, e], [s, e]],
    ["s", [south, west], [south, east], [s, e], [s, w]],
    ["w", [north, west], [south, west], [s, w], [n, w]],
  ] as const) {
    if (!sides.includes(way)) continue;

    b.use(hex);
    plane(b, ax, [
      [...p, low],
      [...q, low],
      [...r, high],
      [...t, high],
    ]);

    if (floor < high) round(b, ax, [r, t], [floor, high]);
  }

  if (roof === undefined) return;

  b.use(roof);
  ax.deck(b, [s, n], [w, e], floor);
}

/**
 * A block with the same roof all along: `line` is the roof's outline, along `u`
 * and up, starting at the low `u`, and it runs from `v` to `v`. Turned, the
 * outline goes along `v`.
 */
export function ridged(
  b: ModelBuilder,
  ax: Axes,
  line: readonly Span[],
  [from, to]: Span,
  {
    foot,
    hex,
    roof,
    turned = false,
  }: { foot: number; hex: number; roof: number; turned?: boolean }
) {
  const [first, last] = [line[0], line[line.length - 1]];
  const width = last[0] - first[0];
  const at = (p: number, q: number): Place => (turned ? [q, p] : [p, q]);

  // Seen from outside, the outline runs left to right on one end only.
  const [near, far] = turned ? [from, to] : [to, from];

  const shape = [
    [0, foot],
    [width, foot],
    ...line.toReversed().map(([p, y]): Span => [p - first[0], y]),
  ];

  b.use(hex);
  ax.side(b, at(first[0], near), at(last[0], near)).face(
    shape.map(([u, y]) => [u, y, 0] as const),
    [0, 0, 1]
  );
  ax.side(b, at(last[0], far), at(first[0], far)).face(
    shape.map(([u, y]) => [width - u, y, 0] as const),
    [0, 0, 1]
  );

  if (first[1] > foot + 0.05)
    round(b, ax, [at(first[0], far), at(first[0], near)], [foot, first[1]]);

  if (last[1] > foot + 0.05)
    round(b, ax, [at(last[0], near), at(last[0], far)], [foot, last[1]]);

  b.use(roof);

  for (let i = 1; i < line.length; i++) {
    const [[p, low], [q, high]] = [line[i - 1], line[i]];

    plane(b, ax, [
      [...at(p, from), low],
      [...at(q, from), high],
      [...at(q, to), high],
      [...at(p, to), low],
    ]);
  }
}

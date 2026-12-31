import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the shops at the east end of Courtenay Place share: doors in leaves,
// bars on both sides of a rail, new tops for the council's slabs, and ribbed
// roofs over the footpath.

/** Doors in one opening, each a pane over a panel, with lights over them. */
export function leaves(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    count,
    paint,
    v,
    panel = 0.3,
    over = 0,
    glow = 0x70,
    lit = 1,
    seed,
  }: {
    count: number;
    paint: number;
    /** Out from the wall to the glass. */
    v: number;
    /** The panel's share of a leaf, and how tall the lights over them are. */
    panel?: number;
    over?: number;
    glow?: number;
    lit?: number;
    seed: number;
  }
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const top = high - over;

  sashes(wall, glass, hole, {
    v,
    paint,
    meet: 0,
    lit,
    glow,
    seed,
    frame: 0.09,
  });

  if (over) patch(wall, [l, r], [top - 0.05, top + 0.05], v + 0.04);

  if (panel) patch(wall, [l, r], [low, low + (top - low) * panel], v + 0.034);

  for (let i = 1; i < count; i++) {
    const u = l + ((r - l) * i) / count;
    patch(wall, around(u, 0.08), [low, top], v + 0.036);
    b.use(0x3a3a3a);
    patch(wall, around(u, 0.008), [low, top], v + 0.044);
    b.use(paint);

    if (over) patch(wall, around(u, 0.03), [top, high], v + 0.036);
  }
}

/** Upright bars that are seen from both sides, between two heights. */
export function bars(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  every: number,
  wide = 0.035
) {
  const n = Math.max(1, Math.round((r - l) / every));

  for (let i = 0; i <= n; i++) {
    const u = l + ((r - l) * i) / n;

    for (const side of [-1, 1])
      wall.face(
        [
          [u - wide / 2, low, v],
          [u + wide / 2, low, v],
          [u + wide / 2, high, v],
          [u - wide / 2, high, v],
        ],
        [0, 0, side]
      );
  }
}

/** The back of something that stands up over a roof, `v` m out from the wall. */
export const backed = (
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number
) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, -1]
  );

/**
 * What's between two lines on plan that keep pace with each other, flat: the
 * top of a verandah, say, or its underside.
 */
export function between(
  b: ModelBuilder,
  near: readonly Place[],
  far: readonly Place[],
  y: number,
  up = true
) {
  for (let i = 1; i < near.length; i++)
    flat(b, [near[i - 1], near[i], far[i], far[i - 1]], y, up);
}

/** Ribs on a flat iron roof that run out from a wall. */
export function ribs(
  wall: Elevation,
  [l, r]: Span,
  y: number,
  [from, to]: Span,
  every: number,
  wide = 0.05
) {
  const n = Math.max(1, Math.round((r - l) / every));

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;

    wall.face(
      [
        [u, y, from],
        [u + wide, y, from],
        [u + wide, y, to],
        [u, y, to],
      ],
      [0, 1, 0]
    );
  }
}

/** The line of a wall, from one end of it to the other. */
export const along = (wall: Elevation, v: number): Place[] => [
  wall.place(0, v),
  wall.place(wall.length, v),
];

/** The walls of a line on plan, each counted from its own left end. */
export const walls = (b: ModelBuilder, line: readonly Place[]) =>
  line.slice(1).map((to, i) => new Elevation(b, line[i], to));

/**
 * A ribbed iron roof over a footpath, from [out, up]s that start at the wall.
 * Its ribs run down it, and both its ends are closed down to `foot`.
 */
export function ribbed(
  wall: Elevation,
  [l, r]: Span,
  line: readonly Span[],
  {
    tone,
    rib,
    every,
    foot,
    wide = 0.05,
  }: { tone: number; rib: number; every: number; foot: number; wide?: number }
) {
  const { b } = wall;
  const n = Math.max(1, Math.round((r - l) / every));

  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    const strip = (from: number, to: number, up: number) =>
      wall.face(
        [
          [from, y + up, v],
          [to, y + up, v],
          [to, z + up, w],
          [from, z + up, w],
        ],
        [0, 1, 0.2]
      );

    b.use(tone);
    strip(l, r, 0);

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      wall.face(
        [
          [u, foot, v],
          [u, foot, w],
          [u, z, w],
          [u, y, v],
        ],
        [side, 0, 0]
      );
    b.use(rib);

    for (let k = 0; k <= n; k++) {
      const u = l + ((r - l - wide) * k) / n;
      strip(u, u + wide, 0.022);
    }
  }
}

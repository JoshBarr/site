import { ShapeUtils, Vector2 } from "three/webgpu";
import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the smaller buildings round Wellington Hospital share: windows in thin
// frames, walls of tiles or panels, and flat roofs of any outline.

/** A corner of a roof: where it is on plan, and how high. */
export type Corner = readonly [x: number, z: number, y: number];

/** How a window is split up, and what it's made of. */
export interface Frame {
  /** Its frame's grey. */
  paint: number;
  /** Lights side by side, and one over the other. */
  across?: number;
  /** Where the bars across it are, from 0 at its foot to 1. */
  bars?: readonly number[];
  /** How wide the frame is, and the bars in it. */
  wide?: number;
  thin?: number;
  /** How far out the glass is. */
  v?: number;
  /** How far the frame stands out from the glass. */
  proud?: number;
  lit?: number;
  glow?: number;
  behind?: number;
  seed?: number;
}

/** A window in a thin frame, with bars that are flat to it. */
export function lightsIn(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  {
    paint,
    across = 1,
    bars = [],
    wide = 0.07,
    thin = 0.05,
    v = 0.08,
    proud = 0.04,
    lit = 0.36,
    glow = 0x70,
    behind = 0x32,
    seed = u[0] * 7 + y[0] * 31,
  }: Frame
) {
  const { b } = wall;
  const out = v + proud;

  wall.glaze(glass, { u, y }, { v, across: 1, lit, glow, behind, seed });
  b.use(paint);

  for (const [l, r] of [
    [u[0] - wide, u[0]],
    [u[1], u[1] + wide],
  ] as const)
    patch(wall, [l, r], y, out);

  for (const [low, high] of [
    [y[0] - wide, y[0]],
    [y[1], y[1] + wide],
  ] as const)
    patch(wall, [u[0] - wide, u[1] + wide], [low, high], out);

  for (let i = 1; i < across; i++) {
    const at = u[0] + ((u[1] - u[0]) * i) / across;
    patch(wall, [at - thin / 2, at + thin / 2], y, out);
  }

  for (const t of bars) {
    const at = y[0] + (y[1] - y[0]) * t;
    patch(wall, u, [at - thin / 2, at + thin / 2], out);
  }
}

/** Lines across a wall and up it: the joints between its tiles or panels. */
export function jointed(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    paint,
    across,
    up,
    v = 0.012,
    wide = 0.03,
  }: { paint: number; across: number; up: number; v?: number; wide?: number }
) {
  wall.b.use(paint);
  const [n, m] = [Math.round((r - l) / across), Math.round((high - low) / up)];

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;
    patch(wall, [u - wide / 2, u + wide / 2], [low, high], v);
  }

  for (let i = 1; i < m; i++) {
    const y = low + ((high - low) * i) / m;
    patch(wall, [l, r], [y - wide / 2, y + wide / 2], v);
  }
}

/** A flat patch in one grey. */
export function panel(
  wall: Elevation,
  u: Span,
  y: Span,
  hex: number,
  v = 0,
  glow = 0
) {
  wall.b.use(hex, glow);
  patch(wall, u, y, v);
}

/** A block that stands out of a wall, all of its sides in one grey. */
export function box(
  wall: Elevation,
  u: Span,
  y: Span,
  [back, v]: Span,
  hex: number
) {
  wall.b.use(hex);
  wall.block(u, y, v, back);
}

/** A flat face of any outline, seen from above or from below. */
export function cover(
  b: ModelBuilder,
  corners: readonly Place[],
  y: number,
  up = true
) {
  for (const [p, q, r] of ShapeUtils.triangulateShape(
    corners.map(([x, z]) => new Vector2(x, z)),
    []
  )) {
    const [i, j, k] = [p, q, r].map((n): Vec => [
      corners[n][0],
      y,
      corners[n][1],
    ]);

    b.triangle([i[0], y + (up ? -9 : 9), i[2]], i, j, k);
  }
}

/** A sloping face by its corners, seen from above or from below. */
export function slope(
  b: ModelBuilder,
  corners: readonly Corner[],
  { up = true, lift = 0 }: { up?: boolean; lift?: number } = {}
) {
  const points = corners.map(([x, z, y]): Vec => [x, y + lift, z]);

  const [x, y, z] = [0, 1, 2].map(
    (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length
  );

  b.polygon([x, y + (up ? -20 : 20), z], points);
}

/** The height of a sloping face over a place, from three of its corners. */
export function over([p, q, r]: readonly Corner[], [x, z]: Place) {
  const d = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]);
  const s = ((q[1] - r[1]) * (x - r[0]) + (r[0] - q[0]) * (z - r[1])) / d;
  const t = ((r[1] - p[1]) * (x - r[0]) + (p[0] - r[0]) * (z - r[1])) / d;

  return s * p[2] + t * q[2] + (1 - s - t) * r[2];
}

/**
 * The ribs of an iron roof, or the lines between a flat one's sheets: strips
 * down a slope from its top edge to its foot, which keep pace with each other.
 */
export function ribs(
  b: ModelBuilder,
  [topLeft, topRight, footRight, footLeft]: readonly Corner[],
  every: number,
  hex: number,
  { wide = 0.05, lift = 0.02 }: { wide?: number; lift?: number } = {}
) {
  const length = Math.hypot(
    footRight[0] - footLeft[0],
    footRight[1] - footLeft[1]
  );

  const n = Math.max(1, Math.round(length / every));
  const half = wide / 2 / length;

  const on = (p: Corner, q: Corner, t: number): Corner => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
    p[2] + (q[2] - p[2]) * t,
  ];

  b.use(hex);

  for (let i = 1; i < n; i++) {
    const t = i / n;

    slope(
      b,
      [
        on(topLeft, topRight, t - half),
        on(topLeft, topRight, t + half),
        on(footLeft, footRight, t + half),
        on(footLeft, footRight, t - half),
      ],
      { lift }
    );
  }
}

/**
 * The same outline `by` metres further in. Outlines here go the way walls are
 * seen from outside, left to right: west to east along a south side.
 */
export function inset(ring: readonly Place[], by: number): Place[] {
  const edges = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const length = Math.hypot(dx, dz);
    const way: Place = [dx / length, dz / length];

    return { way, from: [p[0] + way[1] * by, p[1] - way[0] * by] as const };
  });

  return ring.map((p, i) => {
    const [a, c] = [edges[(i + ring.length - 1) % ring.length], edges[i]];
    const turn = a.way[0] * c.way[1] - a.way[1] * c.way[0];

    if (Math.abs(turn) < 1e-3) return c.from;

    const [x, z] = [c.from[0] - a.from[0], c.from[1] - a.from[1]];
    const t = (x * c.way[1] - z * c.way[0]) / turn;

    return [a.from[0] + a.way[0] * t, a.from[1] + a.way[1] * t];
  });
}

/** Upright walls round an outline, seen from outside or from within. */
export function shell(
  b: ModelBuilder,
  ring: readonly Place[],
  up: Span,
  hex: number,
  { within = false, open = false }: { within?: boolean; open?: boolean } = {}
) {
  b.use(hex);

  ring.forEach((p, i) => {
    if (open && i === ring.length - 1) return;

    const q = ring[(i + 1) % ring.length];
    const wall = within ? new Elevation(b, q, p) : new Elevation(b, p, q);
    patch(wall, [0, wall.length], up, 0);
  });
}

/** A flat roof with a kerb round it: how high the kerb is, and the roof. */
export function flatRoof(
  b: ModelBuilder,
  ring: readonly Place[],
  [floor, top]: Span,
  { kerb, roof, wide = 0.3 }: { kerb: number; roof: number; wide?: number }
) {
  const inner = inset(ring, wide);
  shell(b, inner, [floor, top], kerb, { within: true });

  ring.forEach((p, i) => {
    const j = (i + 1) % ring.length;

    slope(b, [
      [...p, top],
      [...ring[j], top],
      [...inner[j], top],
      [...inner[i], top],
    ]);
  });

  b.use(roof);
  cover(b, inner, floor);
}

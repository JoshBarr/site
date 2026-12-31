import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, patch, rim, sheet } from "./officeFronts";
import type { Look, PaneBuilder } from "./shapes";
import type { Place } from "./plan";
import { wire } from "./teAroParts";

// What the old motor showrooms and warehouses round Taranaki Street share:
// windows of many panes, banded stone round an arch, and iron stays.

const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

export const between = ([low, high]: Span, share: number) =>
  low + (high - low) * share;

interface Bars {
  /** The glass's own plane, out from the wall's line. */
  v: number;
  paint: number;
  /** Where its posts and rails are, as shares of its width and height. */
  posts?: readonly number[];
  rails?: readonly number[];
  /** Half of a bar, and how wide the frame round the outside is. */
  half?: number;
  frame?: number;
  lit?: number;
  glow?: number;
  seed?: number;
}

/** Equal parts, as shares: where the bars between them are. */
export const parts = (count: number) =>
  Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);

/** Glass with its frame and bars as flat strips, however they're set out. */
export function barred(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v,
    paint,
    posts = [],
    rails = [],
    half = 0.035,
    frame = 0.08,
    lit = 0.4,
    glow = 0x80,
    seed = hole.u[0] * 7 + hole.y[0] * 31,
  }: Bars
) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const out = v + 0.03;

  wall.glaze(glass, hole, { v, across: 1, lit, glow, seed, look: PANES });
  wall.b.use(paint);

  if (hole.rise) rim(wall, head(hole), -frame, out);
  else patch(wall, [l, r], [high - frame, high], out);

  const spring = head(hole)[0][1];

  if (frame) {
    patch(wall, [l, l + frame], [low, spring], out);
    patch(wall, [r - frame, r], [low, spring], out);
    patch(wall, [l, r], [low, low + frame], out);
  }

  for (const share of posts)
    patch(wall, around(between([l, r], share), half), [low, high], out + 0.005);

  for (const share of rails)
    patch(wall, [l, r], around(between([low, high], share), half), out + 0.01);
}

/** A sill along the foot of a window, or a ledge over one. */
export const ledge = (
  wall: Elevation,
  [l, r]: Span,
  y: number,
  {
    out,
    back,
    tall = 0.14,
    past = 0.12,
  }: {
    out: number;
    back: number;
    tall?: number;
    past?: number;
  }
) => wall.block([l - past, r + past], [y - tall, y], out, back);

/** How far from its middle an arch's ring reaches, `y` m up. */
function reach(
  { u: [l, r], y: [, top], rise = 0 }: Opening,
  wide: number,
  y: number
) {
  const half = (r - l) / 2;
  const spring = top - rise;

  if (y <= spring) return half;

  return Math.sqrt(Math.max((half + wide) ** 2 - (y - spring) ** 2, 0));
}

/**
 * Lines of shadow between the courses of a banded wall, that stop at its
 * openings and at the ring of stones over each arch.
 */
export function banded(
  wall: Elevation,
  [l, r]: Span,
  levels: readonly number[],
  holes: readonly Opening[],
  { v, wide, half = 0.02 }: { v: number; wide: number; half?: number }
) {
  for (const y of levels) {
    let from = l;

    for (const hole of holes) {
      const middle = (hole.u[0] + hole.u[1]) / 2;
      const gap = y > hole.y[0] ? reach(hole, wide, y) : 0;

      if (!gap) continue;

      if (middle - gap > from)
        patch(wall, [from, middle - gap], around(y, half), v);
      from = middle + gap;
    }

    if (r > from) patch(wall, [from, r], around(y, half), v);
  }
}

/** The joints of the stones round an arch's ring, out from its edge. */
export function rays(
  wall: Elevation,
  { u: [l, r], y: [, top], rise = 0 }: Opening,
  count: number,
  { v, wide, half = 0.02 }: { v: number; wide: number; half?: number }
) {
  const radius = (r - l) / 2;
  const middle = l + radius;
  const spring = top - rise;

  for (let i = 0; i <= count; i++) {
    const angle = (Math.PI * i) / count;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

    const at = (out: number, side: number): Span => [
      middle + cos * out - sin * side * half,
      spring + sin * out + cos * side * half,
    ];

    sheet(
      wall,
      [
        at(radius, -1),
        at(radius + wide, -1),
        at(radius + wide, 1),
        at(radius, 1),
      ],
      v
    );
  }
}

/** An iron stay like a ladder, from the wall down to a verandah's edge. */
export function stay(
  wall: Elevation,
  u: number,
  [high, low]: Span,
  [near, far]: Span,
  half = 0.13
) {
  const at = (side: number, t: number) =>
    wall.at([
      u + side * half,
      high + (low - high) * t,
      near + (far - near) * t,
    ]);

  for (const side of [-1, 1]) wire(wall.b, at(side, 0), at(side, 1), 0.03);

  for (let i = 1; i < 7; i++) wire(wall.b, at(-1, i / 7), at(1, i / 7), 0.018);
}

/**
 * What stands `far` m out in front of a wall, from `l` to `r` along it: an
 * outline for a model's `gone`, to take away the council's own verandah.
 */
export function ahead(
  start: Place,
  end: Place,
  [l, r]: Span,
  far: number,
  near = -0.2
): Place[] {
  const [dx, dz] = [end[0] - start[0], end[1] - start[1]];
  const length = Math.hypot(dx, dz);

  return (
    [
      [l, near],
      [r, near],
      [r, far],
      [l, far],
    ] satisfies Place[]
  ).map(([u, v]): Place => [
    start[0] + (dx * u - dz * v) / length,
    start[1] + (dz * u + dx * v) / length,
  ]);
}

/** Where two lines meet, each through two places. */
export function meet(
  [p, q]: readonly [Place, Place],
  [r, s]: readonly [Place, Place]
): Place {
  const [ax, az] = [q[0] - p[0], q[1] - p[1]];
  const [bx, bz] = [s[0] - r[0], s[1] - r[1]];

  const k = ((r[0] - p[0]) * bz - (r[1] - p[1]) * bx) / (ax * bz - az * bx);

  return [p[0] + ax * k, p[1] + az * k];
}

import type { Vec } from "../../../../src/components/scene/models/builder";
import { boards, light, strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import type { PaneBuilder } from "./shapes";
import { painted } from "./shopParts";
import { roll } from "./weathered";

// What Thorndon's old timber buildings share: sash windows in wide frames, the
// brackets under their eaves, turned balusters, and boards cut to a slope.

export const grey = (k: number) =>
  Math.min(Math.max(Math.round(k), 0), 255) * 0x010101;

interface Boarding {
  every?: number;
  holes?: readonly Opening[];
  v?: number;
  seed: number;
}

/** Painted boards a little wider than the shops', as these houses have. */
export const broad = (
  e: Elevation,
  heights: Span,
  edges: Span | ((y: number) => Span),
  tone: number,
  boarding: Boarding
) => painted(e, heights, edges, tone, { every: 0.215, ...boarding });

/**
 * How bright a window is at night: by the room behind it, about 3 m wide, and
 * one room in three has its lights off.
 */
export function lit(e: Elevation, { u, y }: Opening, glow: number) {
  const [x, , z] = e.at([(u[0] + u[1]) / 2, 0, 0]);

  const by = roll(
    Math.floor(x / 3) * 7919 +
      Math.floor(z / 3) * 104_729 +
      Math.floor((y[0] + 1) / 3.4) * 1_299_709
  );

  return Math.round(glow * (by < 0.34 ? 0.3 : 0.6 + by * 0.8));
}

interface Hung {
  /** The frame's paint, and the sashes' own. */
  paint: number;
  sash?: number;
  wide?: number;
  out?: number;
  /** Lights across the upper sash, and across the lower. */
  across?: readonly [upper: number, lower: number];
  /** Rows of lights in each. */
  rows?: readonly [upper: number, lower: number];
  /** How far up they meet: 0 to 1. */
  meet?: number;
  glow?: number;
  /** It's one of several to a room, which all glow just as they're told. */
  steady?: boolean;
  sill?: number;
  /** How far the wall it's on is out. */
  v?: number;
}

/** A sash window whose two sashes can have lights of their own. */
export function hung(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    paint,
    sash = paint,
    wide = 0.14,
    out = 0.06,
    across = [1, 1],
    rows = [1, 1],
    meet = 0.5,
    glow = 0x60,
    steady = false,
    sill = 0.07,
    v = 0,
  }: Hung
) {
  const { b } = e;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  light(e, glass, hole, {
    v: v + 0.045,
    across: 1,
    glow: steady ? glow : lit(e, hole, glow),
  });

  b.use(sash);
  const front = v + 0.055;
  const middle = low + (high - low) * meet;
  strip(e, [l, l + 0.045], [low, high], front);
  strip(e, [r - 0.045, r], [low, high], front);
  strip(e, [l, r], [low, low + 0.07], front);
  strip(e, [l, r], [high - (hole.rise ?? 0) - 0.05, high], front - 0.002);

  if (meet) strip(e, [l, r], [middle - 0.03, middle + 0.03], front + 0.004);

  for (const [i, [foot, top]] of [
    [middle, high],
    [low, meet ? middle : high],
  ].entries()) {
    if (!meet && i === 0) continue;

    for (let k = 1; k < across[i]; k++) {
      const u = l + ((r - l) * k) / across[i];
      strip(e, [u - 0.015, u + 0.015], [foot, top], front);
    }

    for (let k = 1; k < rows[i]; k++) {
      const y = foot + ((top - foot) * k) / rows[i];
      strip(e, [l, r], [y - 0.015, y + 0.015], front);
    }
  }

  b.use(paint);

  if (wide) e.surround(hole, wide, v + out, v);

  if (sill)
    e.block(
      [l - wide - 0.05, r + wide + 0.05],
      [low - sill, low],
      v + out + 0.06,
      v
    );
}

/** A bracket under a ledge: deep at the top, and cut back in a curve below. */
export function corbel(
  e: Elevation,
  u: number,
  [low, high]: Span,
  out: number,
  half: number,
  back = 0
) {
  const deep = out - back;
  const tall = high - low;

  const line: Span[] = [
    [back, low],
    [back + deep * 0.3, low + tall * 0.05],
    [back + deep * 0.42, low + tall * 0.4],
    [back + deep * 0.95, low + tall * 0.72],
    [out, high],
  ];

  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    e.face(
      [
        [u - half, y, v],
        [u + half, y, v],
        [u + half, z, w],
        [u - half, z, w],
      ],
      [0, v - w - 0.001, z - y]
    );
  }

  for (const side of [-1, 1])
    e.face(
      [...line, [back, high] satisfies Span].map(([v, y]) => [
        u + side * half,
        y,
        v,
      ]),
      [side, 0, 0]
    );
}

/** A post with a head and a foot, `half` m from its middle to its sides. */
export function post(
  e: Elevation,
  [u, v]: Span,
  [low, high]: Span,
  half: number,
  sides = 8
) {
  const { b } = e;

  const ring = (y: number, size: number): Vec[] =>
    Array.from({ length: sides }, (_, i) => {
      const angle = ((i + 0.5) / sides) * Math.PI * 2;

      return e.at([u + Math.cos(angle) * size, y, v + Math.sin(angle) * size]);
    });

  b.loft([ring(low, half), ring(high, half)], { caps: false });
}

/** Turned balusters between two rails, each a flat outline seen both ways. */
export function balusters(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  every = 0.2,
  half = 0.05
) {
  const n = Math.max(Math.round((r - l) / every), 1);
  const tall = high - low;

  const shape: Span[] = [
    [0.45, 0],
    [1, 0.28],
    [0.4, 0.62],
    [0.7, 1],
  ];

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.5)) / n;

    for (let k = 1; k < shape.length; k++) {
      const [[w0, t0], [w1, t1]] = [shape[k - 1], shape[k]];

      for (const way of [-1, 1])
        e.face(
          [
            [u - w0 * half, low + tall * t0, v],
            [u + w0 * half, low + tall * t0, v],
            [u + w1 * half, low + tall * t1, v],
            [u - w1 * half, low + tall * t1, v],
          ],
          [0, 0, way]
        );
    }
  }
}

/** A flat bar in the wall's own plane from one [along, up] to another. */
export function brace(
  e: Elevation,
  p: Span,
  q: Span,
  wide: number,
  [back, v]: Span
) {
  const [du, dy] = [q[0] - p[0], q[1] - p[1]];
  const length = Math.hypot(du, dy);
  const [nu, ny] = [(-dy / length) * wide * 0.5, (du / length) * wide * 0.5];

  const points: Span[] = [
    [p[0] + nu, p[1] + ny],
    [q[0] + nu, q[1] + ny],
    [q[0] - nu, q[1] - ny],
    [p[0] - nu, p[1] - ny],
  ];

  e.shape(points, v, back);
  e.face(
    points.map(([u, y]) => [u, y, back]),
    [0, 0, -1]
  );
}

/**
 * A wall of boards for the sides that are seen from further off: one face, and
 * the shadow under each board.
 */
export function lapped(
  e: Elevation,
  [low, high]: Span,
  edges: Span,
  tone: number,
  {
    every = 0.22,
    holes = [],
    v = 0,
  }: { every?: number; holes?: readonly Opening[]; v?: number } = {}
) {
  e.b.use(grey(tone));
  e.skin(edges, [low, high], v, [...holes], v - 0.03);
  boards(e, [low, high], () => edges, {
    paint: grey(tone * 0.7),
    every,
    v: v + 0.008,
    skip: holes,
  });
}

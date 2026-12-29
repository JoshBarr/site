import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the old buildings of Newtown, Berhampore, Mount Victoria and Strathmore
// share: cornices and eaves that turn corners, small panes, and roofs.

const unit = ([x, z]: Place): Place => {
  const length = Math.hypot(x, z) || 1;

  return [x / length, z / length];
};

/** The way out from each corner of a line, and as far as a mitre there goes. */
function mitres(path: readonly Place[], closed: boolean): Place[] {
  const n = path.length;

  const outs = path.map((p, i): Place => {
    const q = path[(i + 1) % n];
    const [dx, dz] = unit([q[0] - p[0], q[1] - p[1]]);

    return [-dz, dx];
  });

  return path.map((_, i) => {
    const after = outs[!closed && i === n - 1 ? n - 2 : i];
    const before = outs[closed ? (i + n - 1) % n : Math.max(i - 1, 0)];
    const share = 1 + before[0] * after[0] + before[1] * after[1];

    return [(before[0] + after[0]) / share, (before[1] + after[1]) / share];
  });
}

/** A line `out` m outside another, which runs left to right as seen from there. */
export function outside(
  path: readonly Place[],
  out: number,
  closed = false
): Place[] {
  const ways = mitres(path, closed);

  return path.map(([x, z], i) => [x + ways[i][0] * out, z + ways[i][1] * out]);
}

/**
 * An outline of [out, up], from its foot round to its top, run along a line of
 * walls and mitred where they turn.
 */
export function run(
  b: ModelBuilder,
  path: readonly Place[],
  outline: readonly Span[],
  { closed = false, ends = true }: { closed?: boolean; ends?: boolean } = {}
) {
  const ways = mitres(path, closed);

  const at = (i: number, [out, y]: Span): Vec => [
    path[i][0] + ways[i][0] * out,
    y,
    path[i][1] + ways[i][1] * out,
  ];

  for (let i = 0; i < path.length - (closed ? 0 : 1); i++) {
    const j = (i + 1) % path.length;
    const [dx, dz] = unit([path[j][0] - path[i][0], path[j][1] - path[i][1]]);

    for (let k = 1; k < outline.length; k++) {
      const [p, q] = [outline[k - 1], outline[k]];
      const corners = [at(i, p), at(j, p), at(j, q), at(i, q)] as const;
      const out = q[1] - p[1];
      const up = p[0] - q[0];

      const middle = [0, 1, 2].map(
        (n) => corners.reduce((sum, c) => sum + c[n], 0) / 4
      );

      b.quad(
        [middle[0] + dz * out, middle[1] - up, middle[2] - dx * out],
        ...corners
      );
    }
  }

  if (closed || !ends) return;

  for (const [i, j] of [
    [0, 1],
    [path.length - 1, path.length - 2],
  ]) {
    const [dx, dz] = [path[j][0] - path[i][0], path[j][1] - path[i][1]];
    const [x, y, z] = at(i, outline[0]);

    b.polygon(
      [x + dx, y, z + dz],
      outline.map((p) => at(i, p))
    );
  }
}

/** A flat shape at one height that faces up or down. It has to be convex. */
export function deck(
  b: ModelBuilder,
  corners: readonly Place[],
  y: number,
  up = true
) {
  const share = (k: 0 | 1) =>
    corners.reduce((sum, p) => sum + p[k] / corners.length, 0);

  b.polygon(
    [share(0), y + (up ? -20 : 20), share(1)],
    corners.map(([x, z]): Vec => [x, y, z])
  );
}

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

/** What's left of a strip of a wall by the openings that cross it. */
export function between(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  holes: readonly Opening[]
) {
  const cuts = holes
    .flatMap(({ u, y }) =>
      y[0] < high - 0.01 && y[1] > low + 0.01 && u[1] > l && u[0] < r ? [u] : []
    )
    .toSorted((p, q) => p[0] - q[0]);

  let from = l;

  for (const [a, c] of [...cuts, [r, r]]) {
    if (a > from + 0.01) patch(e, [from, Math.min(a, r)], [low, high], v);
    from = Math.max(from, c);
  }
}

/** Joints in plaster or courses of stone: thin dark lines at even steps. */
export function joints(
  e: Elevation,
  span: Span,
  [low, high]: Span,
  every: number,
  v: number,
  holes: readonly Opening[] = [],
  thick = 0.03
) {
  const n = Math.max(1, Math.round((high - low) / every));

  for (let i = 1; i < n; i++) {
    const y = low + ((high - low) * i) / n;
    between(e, span, [y - thick / 2, y + thick / 2], v, holes);
  }
}

/** Glass with its frame and bars: `across` lights wide and `up` lights tall. */
export function panes(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    paint,
    across = 2,
    up = [],
    v = -0.1,
    lit = 0.5,
    seed,
    frame = 0.05,
    thin = 0.024,
    glow,
  }: {
    paint: number;
    across?: number;
    /** Where its bars across are, 0 to 1 up it. The first is its thick rail. */
    up?: readonly number[];
    v?: number;
    lit?: number;
    seed?: number;
    frame?: number;
    thin?: number;
    glow?: number;
  }
) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  e.glaze(glass, hole, { v, across: 1, lit, seed, glow });
  e.b.use(paint);

  const out = v + 0.012;
  patch(e, [l, l + frame], hole.y, out);
  patch(e, [r - frame, r], hole.y, out);
  patch(e, hole.u, [low, low + frame], out);

  if (!hole.rise) patch(e, hole.u, [high - frame, high], out);

  for (let i = 1; i < across; i++) {
    const u = l + ((r - l) * i) / across;
    patch(e, [u - thin / 2, u + thin / 2], hole.y, out);
  }

  up.forEach((t, i) => {
    const y = low + (high - low) * t;
    const half = i ? thin / 2 : frame / 2;
    patch(e, hole.u, [y - half, y + half], out + 0.003);
  });
}

/** A roof's flat face between corners, seen from above. */
export const slope = (b: ModelBuilder, corners: readonly Vec[]) => {
  const share = (k: 0 | 1 | 2) =>
    corners.reduce((sum, p) => sum + p[k] / corners.length, 0);

  b.polygon([share(0), share(1) - 20, share(2)], [...corners]);
};

/**
 * Dressings of pale stone down a brick wall: a strip that's wider at every
 * other stone. `side` is which way the wide ones reach, or both.
 */
export function stones(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    more,
    side = 0,
    out = 0.03,
    tall = 0.62,
  }: { more: number; side?: -1 | 0 | 1; out?: number; tall?: number }
) {
  patch(e, [l, r], [low, high], out);
  const n = Math.max(1, Math.round((high - low) / tall));

  for (let i = 0; i < n; i += 2) {
    const y: Span = [
      low + ((high - low) * i) / n,
      low + ((high - low) * (i + 1)) / n,
    ];

    if (side <= 0) patch(e, [l - more, l], y, out);

    if (side >= 0) patch(e, [r, r + more], y, out);
  }
}

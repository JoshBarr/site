/** x, z and the ground, m. */
export type Point = [x: number, z: number, ground: number];

/** A line's looked at this often along it, m. */
const STEP = 0.5;

/** One no further than this over the edge of a road's moved out to it, m. */
const OVER = 2.5;

/** And stands this far clear of it, m. */
const CLEAR = 0.3;

/** Looking for the edge, m at a time. */
const FEEL = 0.25;

/** What's left of a line has to be this long to keep, m. */
const LEAST = 1.2;

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const between = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * A line's parts that aren't on a road, `blocked` saying what is: moved off
 * it where it runs along just inside an edge, and cut where it goes across.
 * Null if none of it was on one.
 */
export function offRoad(
  points: Point[],
  blocked: (x: number, z: number, ground: number) => boolean
): Point[][] | null {
  const samples = (a: Point, b: Point) => {
    const pieces = Math.max(1, Math.ceil(distance(a, b) / STEP));

    return Array.from({ length: pieces + 1 }, (_, k) =>
      between(a, b, k / pieces)
    );
  };

  const clear = (p: Point) => !blocked(...p);

  if (points.every((p, i) => i === 0 || samples(points[i - 1], p).every(clear)))
    return null;

  const beside = aside(points, blocked);
  const kept: Point[][] = [];

  for (let i = 1; i < beside.length; i++) {
    const row = samples(beside[i - 1], beside[i]);

    for (let k = 1; k < row.length; k++) {
      if (!clear(row[k - 1]) || !clear(row[k])) continue;
      const run = kept.at(-1);
      const end = run?.at(-1);

      if (!run || !end || distance(end, row[k - 1]) > 1e-6) {
        kept.push([row[k - 1], row[k]]);
        continue;
      }

      // On along the same piece: only its end moves.
      if (k > 1 && run.length > 1) run.pop();
      run.push(row[k]);
    }
  }

  return kept.filter(
    (run) =>
      run.reduce((sum, p, i) => sum + (i ? distance(run[i - 1], p) : 0), 0) >=
      LEAST
  );
}

/** The line with its points on a road moved sideways off it, those that can be. */
function aside(
  points: Point[],
  blocked: (x: number, z: number, ground: number) => boolean
): Point[] {
  const normals = points.map((_, i) => {
    const a = points[Math.max(i - 1, 0)];
    const b = points[Math.min(i + 1, points.length - 1)];
    const length = distance(a, b) || 1;

    return [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
  });

  /** How far to one side of point i the road ends, m; Infinity if too far. */
  const room = (i: number, side: number) => {
    const [x, z, ground] = points[i];
    const [nx, nz] = normals[i];

    for (let d = 0; d <= OVER; d += FEEL)
      if (!blocked(x + nx * d * side, z + nz * d * side, ground))
        return d && d + CLEAR;

    return Infinity;
  };

  const ways = [-1, 1].map((side) => points.map((_, i) => room(i, side)));

  // All to one side, whichever frees more of it and then is nearer.
  const [left, right] = ways.map((way) => ({
    stuck: way.filter((d) => d === Infinity).length,
    far: way.reduce((sum, d) => sum + (d === Infinity ? 0 : d), 0),
  }));

  const pick =
    left.stuck < right.stuck ||
    (left.stuck === right.stuck && left.far <= right.far)
      ? 0
      : 1;

  const side = pick ? 1 : -1;
  const moves = ways[pick].map((d) => (d === Infinity ? 0 : d));

  return points.map(([x, z, ground], i) => {
    const [nx, nz] = normals[i];

    // With its neighbours, so that it comes back to its line gradually.
    const d = Math.max(
      moves[i],
      ((moves[i - 1] ?? moves[i]) + (moves[i + 1] ?? moves[i])) / 2
    );

    return [x + nx * d * side, z + nz * d * side, ground];
  });
}

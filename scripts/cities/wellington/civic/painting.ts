import type { Elevation, Span } from "./elevation";

// What's painted on a wall, drawn on a photo's own grid: across and down, with
// how wide a stroke is there.

export type Point = readonly [x: number, y: number, wide: number];

const grey = (k: number) => Math.round(k) * 0x010101;

/** More points between each two, on a smooth curve through them all. */
const smooth = (points: readonly Point[], steps = 3): readonly Point[] =>
  points.flatMap((p, i) => {
    const next = points[i + 1];

    if (!next) return [p];
    const [before, after] = [points[i - 1] ?? p, points[i + 2] ?? next];

    const at = (k: 0 | 1 | 2, t: number) =>
      0.5 *
      (2 * p[k] +
        (next[k] - before[k]) * t +
        (2 * before[k] - 5 * p[k] + 4 * next[k] - after[k]) * t * t +
        (3 * p[k] - before[k] - 3 * next[k] + after[k]) * t ** 3);

    return Array.from({ length: steps }, (_, n): Point => {
      const t = n / steps;

      return [at(0, t), at(1, t), Math.max(at(2, t), 2)];
    });
  });

/**
 * Brushes for a photo's grid: `at` is where a place on it falls on the wall.
 * Each takes a grey, how far out from the wall it is, and `glow`, how much of
 * the grey it keeps at night, for a wall with lamps on it.
 */
export function painter(at: (x: number, y: number) => Span, glow = 0) {
  const use = (e: Elevation, tone: number) =>
    e.b.use(grey(tone), grey(tone * glow));

  return {
    /** A flat shape that's wider or narrower along its way. */
    ribbon(
      e: Elevation,
      tone: number,
      v: number,
      corners: readonly Point[],
      steps?: number
    ) {
      const points = corners.length > 2 ? smooth(corners, steps) : corners;

      const edges = points.map(([x, y, wide], i) => {
        const [p, q] = [
          points[Math.max(i - 1, 0)],
          points[Math.min(i + 1, points.length - 1)],
        ];

        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

        const [dx, dy] = [
          ((q[0] - p[0]) / length) * (wide / 2),
          ((q[1] - p[1]) / length) * (wide / 2),
        ];

        return [at(x - dy, y + dx), at(x + dy, y - dx)];
      });

      use(e, tone);

      for (let i = 1; i < edges.length; i++)
        e.face(
          [edges[i - 1][0], edges[i][0], edges[i][1], edges[i - 1][1]].map(
            ([u, y]) => [u, y, v] as const
          ),
          [0, 0, 1]
        );
    },

    /** A convex shape. */
    shape(
      e: Elevation,
      tone: number,
      v: number,
      points: readonly (readonly [number, number])[]
    ) {
      use(e, tone);
      e.face(
        points.map(([x, y]) => {
          const [u, up] = at(x, y);

          return [u, up, v];
        }),
        [0, 0, 1]
      );
    },

    disc(
      e: Elevation,
      tone: number,
      v: number,
      [x, y, radius]: Point,
      sides = 10
    ) {
      const [u, up] = at(x, y);
      use(e, tone);
      e.disc(u, up, at(x + radius, y)[0] - u, v, { sides });
    },
  };
}

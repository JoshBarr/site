import type { Elevation, Opening, Span } from "./elevation";

// Old weatherboards and shingles whose paint has gone at different rates, so
// that no two boards in a row are the same grey, with bare patches on some.

/** The same each time, and different for each: 0 to 1. */
export const roll = (seed: number) => {
  let n = Math.round(seed) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/** From the list, by a chance of 0 to 1. */
export const pick = (from: readonly number[], chance: number) =>
  from[Math.min(Math.floor(chance * from.length), from.length - 1)];

const clamp = (k: number, low: number, high: number) =>
  Math.min(Math.max(k, low), high);

export interface Weathered {
  /** The greys its boards have worn to, at a height. */
  tones: (y: number) => readonly number[];
  /** The shadow under each board. */
  joint: number;
  /** How tall a board is, and how long the longest are, m. */
  every: number;
  longest: number;
  /** How far out the wall is, and how far each board leans out over the next. */
  v: number;
  lap?: number;
  holes?: readonly Opening[];
  /** What shows where the paint's gone, and the share of boards it has from. */
  bare?: readonly number[];
  worn?: number;
  seed: number;
}

/** A wall of them. `edges` gives its two ends at each height. */
export function weathered(
  e: Elevation,
  [low, high]: Span,
  edges: (y: number) => Span,
  {
    tones,
    joint,
    every,
    longest,
    v,
    lap = 0.018,
    holes = [],
    bare = [],
    worn = 0,
    seed,
  }: Weathered
) {
  const n = Math.max(1, Math.round((high - low) / every));
  const step = (high - low) / n;
  const [start, end] = [edges(low), edges(high)];

  const [first, last] = [
    Math.min(start[0], end[0]),
    Math.max(start[1], end[1]),
  ];

  for (let i = 0; i < n; i++) {
    const [foot, top] = [low + step * i, low + step * (i + 1)];
    const out = (y: number) => v + (lap * (top - y)) / step;

    // Where one board ends and the next begins.
    const ends = [first - 1];
    let next = first + longest * roll(seed + i * 61);

    while (next < last) {
      ends.push(next);
      next += longest * (0.35 + 0.65 * roll(seed + i * 61 + ends.length));
    }

    ends.push(last + 1);

    // A window's sill or head can come partway up a board.
    const levels = [
      foot,
      ...holes
        .flatMap((hole) => [...hole.y])
        .filter((y) => y > foot + 0.004 && y < top - 0.004),
      top,
    ].toSorted((p, q) => p - q);

    for (let k = 1; k < levels.length; k++) {
      const [y, z] = [levels[k - 1], levels[k]];
      const [below, above] = [edges(y), edges(z)];

      const cuts = holes
        .filter((hole) => hole.y[0] < z - 0.002 && hole.y[1] > y + 0.002)
        .map((hole) => hole.u);

      for (let j = 1; j < ends.length; j++) {
        const chance = (salt: number) =>
          roll(seed * 3 + i * 1009 + j * 37 + salt * 7919);

        let spans: Span[] = [
          [
            Math.max(ends[j - 1], Math.min(below[0], above[0])),
            Math.min(ends[j], Math.max(below[1], above[1])),
          ],
        ];

        for (const [l, r] of cuts)
          spans = spans.flatMap(([a, c]): Span[] => [
            [a, Math.min(c, l)],
            [Math.max(a, r), c],
          ]);

        for (const [l, r] of spans) {
          if (r - l < 0.01) continue;

          const [p, q] = [l, r].map((u) => clamp(u, below[0], below[1]));
          const [s, t] = [l, r].map((u) => clamp(u, above[0], above[1]));

          e.b.use(pick(tones((foot + top) / 2), chance(1)));
          e.face(
            [
              [p, y, out(y)],
              [q, y, out(y)],
              [t, z, out(z)],
              [s, z, out(z)],
            ],
            [0, 0, 1]
          );

          if (k === 1) {
            e.b.use(joint);
            e.face(
              [
                [p, foot, v + lap],
                [q, foot, v + lap],
                [q, foot - 0.02, v + 0.001],
                [p, foot - 0.02, v + 0.001],
              ],
              [0, -1, 1]
            );
          }

          // Only on what's a whole board, square at both ends.
          if (chance(2) > worn || levels.length > 2 || q - p < 0.3) continue;

          if (Math.abs(p - s) > 0.001 || Math.abs(q - t) > 0.001) continue;

          const long = Math.min(0.15 + 0.7 * chance(3), q - p - 0.04);
          const from = p + 0.02 + (q - p - 0.04 - long) * chance(4);
          const tall = step * (0.2 + 0.4 * chance(5));

          const up =
            foot + 0.004 + (step - tall - 0.01) * (chance(6) > 0.5 ? 0 : 1);

          e.b.use(pick(bare, chance(7)));
          e.face(
            [
              [0, 0.15 + 0.5 * chance(8)],
              [0.12 + 0.3 * chance(9), 0],
              [0.7 + 0.2 * chance(10), 0.1 * chance(11)],
              [1, 0.25 + 0.5 * chance(12)],
              [0.55 + 0.35 * chance(13), 0.8 + 0.2 * chance(14)],
              [0.12 + 0.25 * chance(15), 1],
            ].map(([t, k]) => {
              const at = up + tall * k;

              return [from + long * t, at, out(at) + 0.003];
            }),
            [0, 0, 1]
          );
        }
      }
    }
  }
}

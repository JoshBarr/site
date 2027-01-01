import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import {
  beside,
  between,
  chance,
  clip,
  type Shore,
  spaced,
} from "../monuments/shore";
import patches from "./civicGround.json";

// What the civic centre's squares and gardens are put together from.
//
// civicGround.json is the drawn ground round each, in centimetres, from its
// north west corner row by row: the same terrain groundHeight in
// scripts/lib/geo.mjs reads.

export type Ground = (p: Plan) => number;

export const CONCRETE = 0x9a9a9a;
export const STONE = 0xb4b4b4;
export const CAP = 0xc4c4c4;
export const BRICK = 0x868686;
export const SOIL = 0x454545;
export const METAL = 0x4a4a4a;
export const WOOD = 0x686868;

/** The drawn ground at a place, m. */
export function groundOf(id: keyof typeof patches): Ground {
  const { west, north, step, rows } = patches[id];

  return ([e, n]) => {
    const u = Math.min(Math.max((e - west) / step, 0), rows[0].length - 1.001);
    const v = Math.min(Math.max((north - n) / step, 0), rows.length - 1.001);
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [s, t] = [u - i, v - j];

    const row = (k: number) => rows[k][i] * (1 - s) + rows[k][i + 1] * s;

    return (row(j) * (1 - t) + row(j + 1) * t) / 100;
  };
}

export function within(ring: readonly Plan[], [e, n]: Plan) {
  let inside = false;

  ring.forEach(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    if (b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a)
      inside = !inside;
  });

  return inside;
}

const middleOf = (ring: readonly Plan[]): Plan => [
  ring.reduce((sum, p) => sum + p[0], 0) / ring.length,
  ring.reduce((sum, p) => sum + p[1], 0) / ring.length,
];

/** A ring drawn in towards its middle, or out if it's over 1. */
export const scaled = (ring: readonly Plan[], k: number): Plan[] => {
  const middle = middleOf(ring);

  return ring.map((p) => between(middle, p, k));
};

/** A line closed back on itself, for what runs all round something. */
export const round = (ring: readonly Plan[]): Plan[] => [...ring, ring[0]];

/**
 * A floor or a top laid in pieces, each its own grey: `long` by `wide`, m,
 * turned along `way`. Only convex outlines.
 */
export function laid(
  s: Shore,
  ring: readonly Plan[],
  top: number | Ground,
  {
    way,
    long,
    wide,
    tone,
    up = 0,
  }: {
    way: Plan;
    long: number;
    wide: number;
    tone: (p: Plan) => number;
    up?: number;
  }
) {
  const size = Math.hypot(...way);
  const [x, y] = [way[0] / size, way[1] / size];
  const [e, n] = ring[0];
  const along = (p: Plan) => (p[0] - e) * x + (p[1] - n) * y;
  const across = (p: Plan) => (p[1] - n) * x - (p[0] - e) * y;

  const span = (of: (p: Plan) => number, step: number) => {
    const all = ring.map(of);

    return [
      Math.floor(Math.min(...all) / step),
      Math.ceil(Math.max(...all) / step),
    ];
  };

  const [low, high] = span(across, wide);

  for (let j = low; j < high; j++) {
    const row = clip(
      clip([...ring], (p) => across(p) - j * wide),
      (p) => (j + 1) * wide - across(p)
    );

    if (row.length < 3) continue;
    const [west, east] = span(along, long);

    for (let i = west - 1; i < east; i++) {
      // Every other row starts half way along.
      const from = (i + (j % 2 ? 0.5 : 0)) * long;

      const piece = clip(
        clip(row, (p) => along(p) - from),
        (p) => from + long - along(p)
      );

      if (piece.length > 2)
        s.deck(piece, top, { up }, tone(middleOf(piece)) * 0x10101);
    }
  }
}

/** A wall with a paler cap that oversails it a little. */
export function capped(
  s: Shore,
  path: Plan[],
  half: number,
  low: number | ((i: number) => number),
  high: number | ((i: number) => number),
  { tone = STONE, cap = CAP, deep = 0.12 } = {}
) {
  s.use(tone).bar(path, [-half, half], [low, high]);
  s.use(cap).bar(
    path,
    [-half - 0.05, half + 0.05],
    [high, high],
    [-0.02, deep]
  );
}

/** One of Ian Athfield's metal nīkau: a ringed trunk and a crown of fronds. */
export function nikau(
  s: Shore,
  p: Plan,
  h: number,
  { foot = 0, neck = 5.6, turn = 0 } = {}
) {
  const { b } = s;

  const ring = (up: number, r: number) =>
    Array.from({ length: 7 }, (_, i): Vec => {
      const a = (i / 7) * 2 * Math.PI;

      return s.at([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r], h, up);
    });

  // The copper round its foot, the trunk, and the bulge the fronds come from.
  s.use(0x565656);
  b.loft([ring(foot, 0.34), ring(foot + 1.5, 0.32)], { caps: false });
  s.use(0x6a6a6a);
  b.loft(
    [
      ring(foot + 1.5, 0.3),
      ring(neck - 0.8, 0.26),
      ring(neck - 0.3, 0.4),
      ring(neck + 0.3, 0.3),
    ],
    { caps: false }
  );
  s.use(0x949494);

  const FRONDS = 11;
  const LEAVES = 7;

  for (let i = 0; i < FRONDS; i++) {
    const a = turn + (i / FRONDS) * 2 * Math.PI;
    const tall = i % 2 ? 2.7 : 3;
    const [x, y] = [Math.cos(a), Math.sin(a)];

    const at = (t: number, side: number) => {
      const r = 0.24 + 1.05 * t + 0.72 * t ** 2.5 - Math.abs(side) * 0.12;

      return s.at(
        [p[0] + x * r - y * side, p[1] + y * r + x * side],
        h,
        neck - 0.1 + tall * t ** 0.9
      );
    };

    const inside = s.at(p, h, neck + 4);
    b.triangle(inside, at(0, -0.12), at(0, 0.12), at(1.04, 0));

    for (let k = 0; k < LEAVES; k++) {
      const t = 0.1 + (0.82 * k) / LEAVES;
      const reach = 0.24 + 0.36 * Math.sin(Math.min(t * 2.6, 2.4));

      for (const way of [-1, 1])
        b.triangle(
          inside,
          at(t - 0.02, 0),
          at(t + 0.1, 0),
          at(Math.min(t + 0.17, 1.03), way * reach)
        );
    }
  }
}

/** A platform to sit on: painted sides, and hardwood boards over them. */
export function platform(
  s: Shore,
  ring: Plan[],
  h: number,
  way: Plan,
  seed: number,
  { tall = 0.47, side = 0x6a6a6a } = {}
) {
  const any = chance(seed);
  const TOP = 0.1;
  s.use(side).bar(
    round(scaled(ring, 0.97)),
    [-0.02, 0.02],
    [h, h],
    [0.05, tall - TOP]
  );
  s.use(0x5a5a5a).bar(round(ring), [-0.02, 0.02], [h, h], [tall - TOP, tall]);
  laid(s, ring, h, {
    way,
    long: 99,
    wide: 0.15,
    up: tall,
    tone: () => 0x5e + Math.floor(any() * 0x16),
  });
}

/** Low plants scattered over a bed: a dome or a tuft of blades each. */
export function planting(
  s: Shore,
  ring: readonly Plan[],
  top: number | Ground,
  {
    gap = 0.8,
    size = 0.45,
    seed,
    clear = () => false,
  }: {
    gap?: number;
    size?: number;
    seed: number;
    clear?: (p: Plan) => boolean;
  }
) {
  const { b } = s;
  const any = chance(seed);
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const level = (p: Plan) => (top instanceof Function ? top(p) : top);

  for (let y = Math.min(...n); y < Math.max(...n); y += gap)
    for (let x = Math.min(...e); x < Math.max(...e); x += gap) {
      const p: Plan = [x + any() * gap, y + any() * gap];
      const [wide, tall, turn] = [0.6 + any() * 0.8, any(), any() * 6];
      const tone = (0x36 + Math.floor(any() * 0x1c)) * 0x10101;

      if (!within(ring, p) || clear(p)) continue;
      const h = level(p);
      const r = (size / 2) * wide;
      s.use(tone);

      if (tall > 0.35) {
        // Blades out of one place: flax, or a small toetoe.
        for (let k = 0; k < 5; k++) {
          const a = turn + (k / 5) * 2 * Math.PI;
          const [c, d] = [Math.cos(a), Math.sin(a)];

          b.triangle(
            s.at(p, h, -1),
            s.at([p[0] - d * 0.07, p[1] + c * 0.07], h, -0.03),
            s.at([p[0] + d * 0.07, p[1] - c * 0.07], h, -0.03),
            s.at([p[0] + c * r * 1.5, p[1] + d * r * 1.5], h, size * 1.5 * tall)
          );
        }

        continue;
      }

      const rim = (k: number, up: number) =>
        Array.from({ length: 5 }, (_, i) => {
          const a = turn + (i / 5) * 2 * Math.PI;

          return s.at(
            [p[0] + Math.cos(a) * r * k, p[1] + Math.sin(a) * r * k],
            h,
            up
          );
        });

      const inside = s.at(p, h, 0);
      const up = size * (0.4 + 0.5 * tall);
      const high = rim(0.45, up);
      b.loft([rim(0.9, -0.04), rim(1, up * 0.55), high], { caps: false });
      b.polygon(inside, high);
    }
}

/** A handrail up or down a slope, its places' heights given, m. */
export function handrail(
  s: Shore,
  path: [p: Plan, h: number][],
  { up = 0.95, thick = 0.05, posts = true, tone = METAL } = {}
) {
  s.use(tone);

  for (const [i, [q, k]] of path.entries()) {
    if (posts) s.beam(s.at(q, k, -0.05), s.at(q, k, up), thick);

    if (!i) continue;
    const [p, h] = path[i - 1];
    s.beam(s.at(p, h, up), s.at(q, k, up), thick);
  }
}

/** Steel posts with a top rail and panes of glass or bars between. */
export function balustrade(
  s: Shore,
  path: Plan[],
  h: number | ((p: Plan) => number),
  { gap = 1.6, tall = 1.1, tone = 0x5c5c5c, fill = true } = {}
) {
  const level = (p: Plan) => (h instanceof Function ? h(p) : h);

  for (let i = 1; i < path.length; i++) {
    const posts = spaced([path[i - 1], path[i]], gap);
    s.use(tone);

    for (const p of posts.slice(i > 1 ? 1 : 0))
      s.beam(s.at(p, level(p), -0.05), s.at(p, level(p), tall), 0.05);

    for (let k = 1; k < posts.length; k++) {
      const [p, q] = [posts[k - 1], posts[k]];
      s.beam(s.at(p, level(p), tall), s.at(q, level(q), tall), 0.06);

      if (!fill) continue;

      // Thin bars, a few to a bay.
      for (const up of [0.25, 0.5, 0.75])
        s.beam(s.at(p, level(p), up), s.at(q, level(q), up), 0.02);
    }
  }
}

/** A list of places, or of outlines, typed as one. */
export const places = (...all: Plan[]) => all;
export const rings = (...all: Plan[][]) => all;

/** A concrete column with a globe on it, as outside the old library. */
export function globeColumn(s: Shore, p: Plan, h: number, tall = 2.45) {
  const { b } = s;

  const ring = (r: number, up: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * 2 * Math.PI;

      return s.at([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r], h, up);
    });

  s.use(0xa8a8a8);
  b.loft([ring(0.42, -0.1), ring(0.42, 0.14), ring(0.3, 0.3)]);
  b.loft([ring(0.27, 0.28), ring(0.2, tall)]);
  s.use(METAL);
  b.loft([ring(0.2, tall), ring(0.13, tall + 0.1)]);
  s.globe(s.at(p, h, tall + 0.32), 0.25);
}

/** A bench: slats on two steel feet, with or without a back. */
export function bench(
  s: Shore,
  from: Plan,
  to: Plan,
  h: number,
  { wide = 0.5, back = false, tone = WOOD } = {}
) {
  const path = [from, to];

  /** So far along it, and this far to the right. */
  const spot = (t: number, off: number) => {
    const [p, q] = beside(path, off);

    return between(p, q, t);
  };

  s.use(tone);

  for (const off of [-0.36, 0, 0.36]) {
    const [p, q] = beside(path, off * wide);
    s.beam(s.at(p, h, 0.43), s.at(q, h, 0.43), wide * 0.3, 0.05);
  }

  if (back)
    for (const up of [0.62, 0.78]) {
      const [p, q] = beside(path, wide * 0.55);
      s.beam(s.at(p, h, up), s.at(q, h, up), 0.04, 0.11);
    }

  s.use(METAL);

  for (const t of [0.15, 0.85]) {
    const [p, q] = [spot(t, -0.42 * wide), spot(t, 0.42 * wide)];

    s.beam(s.at(p, h, 0.38), s.at(q, h, 0.38), 0.05);

    for (const foot of [p, q])
      s.beam(s.at(foot, h, -0.05), s.at(foot, h, 0.4), 0.05);

    if (back) {
      const r = spot(t, wide * 0.55);
      s.beam(s.at(r, h, 0.3), s.at(r, h, 0.84), 0.05);
    }
  }
}

/** A litter bin, square, with a dark mouth. */
export function bin(s: Shore, p: Plan, h: number, way: Plan, tone = 0x626262) {
  s.use(tone).post(p, h - 0.05, 1.15, 0.55, way);
  s.use(0x2c2c2c).post(p, h, 1.02, 0.57, way);
  s.use(tone).post(p, h, 0.84, 0.58, way);
}

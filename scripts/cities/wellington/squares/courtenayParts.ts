import { readFileSync } from "node:fs";
import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import {
  between,
  chance,
  clip,
  DARK,
  type Shore,
  STEEL,
} from "../monuments/shore";

// What the squares from Courtenay Place to Te Papa and Mount Victoria share:
// seats, planting, bollards and bike stands, and the ground they stand on.

interface Ground {
  west: number;
  north: number;
  /** How far apart the corners are, m, if it isn't the usual. */
  cell?: number;
  /** Places in a row, west to east. */
  wide: number;
  heights: number[];
}

/** How far apart the ground's corners are, m. */
const CELL = 2;

/** The drawn ground at its own corners, before it's exaggerated, cm. */
const GROUND: Record<string, Ground> = JSON.parse(
  readFileSync("scripts/cities/wellington/squares/courtenayGround.json", "utf8")
);

/** The ground anywhere in one of the places in courtenayGround.json. */
export function groundOf(place: string) {
  const { west, north, cell = CELL, wide, heights } = GROUND[place];
  const rows = heights.length / wide;

  return ([e, n]: Plan) => {
    const x = Math.min(Math.max((e - west) / cell, 0), wide - 1.001);
    const y = Math.min(Math.max((north - n) / cell, 0), rows - 1.001);
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [s, t] = [x - i, y - j];
    const h = (a: number, b: number) => heights[(j + b) * wide + i + a] / 100;

    return (
      (h(0, 0) * (1 - s) + h(1, 0) * s) * (1 - t) +
      (h(0, 1) * (1 - s) + h(1, 1) * s) * t
    );
  };
}

export type Level = ReturnType<typeof groundOf>;

/** Whether a place is inside an outline. */
export function within(ring: readonly Plan[], [e, n]: Plan) {
  let inside = false;

  ring.forEach(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    if (b > n !== d > n && e < a + ((n - b) * (c - a)) / (d - b))
      inside = !inside;
  });

  return inside;
}

/** A line with more places in it, none further apart than `gap`, m. */
export function finer(path: Plan[], gap: number, closed = false): Plan[] {
  const round = closed ? [...path, path[0]] : path;

  return round.flatMap((p, i) => {
    const q = round[i + 1];

    if (!q) return [p];
    const count = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / gap);

    return Array.from({ length: count }, (_, k) => between(p, q, k / count));
  });
}

/** An oval's outline, turned this far from east, degrees. */
export function oval(
  [e, n]: Plan,
  [long, wide]: readonly [number, number],
  turn: number,
  sides = 24
): Plan[] {
  const [c, s] = [Math.cos, Math.sin].map((f) => f((turn * Math.PI) / 180));

  return Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2;
    const [x, y] = [Math.cos(angle) * long, Math.sin(angle) * wide];

    return [e + x * c - y * s, n + x * s + y * c];
  });
}

/** A kerb or a low wall along a line that follows the ground. */
export function edge(
  s: Shore,
  path: Plan[],
  ground: Level,
  {
    wide = 0.15,
    tall = 0.12,
    tone = 0x8a8a8a,
    closed = false,
    gap = 4,
  }: {
    wide?: number;
    tall?: number;
    tone?: number;
    closed?: boolean;
    gap?: number;
  } = {}
) {
  const line = finer(path, gap, closed);
  const h = (i: number) => ground(line[i]);

  s.use(tone).bar(line, [-wide / 2, wide / 2], [h, h], [-0.15, tall]);
}

/** One shrub: a mound with an uneven top. */
function shrub(
  s: Shore,
  p: Plan,
  h: number,
  [radius, tall]: readonly [number, number],
  lift: number,
  any: () => number
) {
  const sides = 5;
  const turn = any() * Math.PI;

  const ring = (k: number, up: number) =>
    Array.from({ length: sides }, (_, i): Vec => {
      const angle = turn + (i / sides) * Math.PI * 2;
      const r = radius * k * (0.75 + 0.5 * any());

      return s.at(
        [p[0] + Math.cos(angle) * r, p[1] + Math.sin(angle) * r],
        h,
        lift + up * tall * (0.8 + 0.4 * any())
      );
    });

  const [low, high] = [ring(0.9, -0.1), ring(0.85, 0.62)];
  s.b.loft([low, high], { caps: false });

  const top = s.at(
    [p[0] + (any() - 0.5) * radius * 0.5, p[1] + (any() - 0.5) * radius * 0.5],
    h,
    lift + tall
  );

  const inside = s.at(p, h, lift);
  high.forEach((q, i) => s.b.triangle(inside, q, high[(i + 1) % sides], top));
}

/**
 * Shrubs all over a bed, `gap` m apart, in the tones given. Which one goes
 * where, and its size, is made up.
 */
export function planting(
  s: Shore,
  ring: Plan[],
  ground: Level,
  {
    gap = 1,
    tall = 0.6,
    tones = [0x4c4c4c, 0x5a5a5a, 0x666666],
    share = 1,
    lift = 0,
    leaves = 0,
    seed,
  }: {
    gap?: number;
    tall?: number;
    tones?: number[];
    /** How much of it's planted, 0 to 1. */
    share?: number;
    /** How far over the ground its soil is, m. */
    lift?: number;
    /** Long leaves for each in place of a mound, which reads as rock close up. */
    leaves?: number;
    seed: number;
  }
) {
  const any = chance(seed);
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const [west, south] = [Math.min(...e), Math.min(...n)];
  const rows = Math.ceil((Math.max(...n) - south) / (gap * 0.87));
  const count = Math.ceil((Math.max(...e) - west) / gap);

  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= count; i++) {
      const p: Plan = [
        west + (i + (j % 2) / 2 + (any() - 0.5) * 0.5) * gap,
        south + (j + (any() - 0.5) * 0.5) * gap * 0.87,
      ];

      const [tone, size, there] = [any(), 0.75 + 0.5 * any(), any()];

      if (there > share || !within(ring, p)) continue;
      s.use(tones[Math.floor(tone * tones.length)]);

      if (leaves > 0) {
        const long = size * Math.max(tall, gap * 0.8);
        tuft(s, s.at(p, ground(p), lift), [long, long * 0.3], leaves, any, 2);
      } else
        shrub(s, p, ground(p), [gap * 0.62 * size, tall * size], lift, any);
    }
}

/** A bush clipped round, or near enough: `rough` is how uneven it is, 0 to 1. */
export function dome(
  s: Shore,
  p: Plan,
  h: number,
  [radius, tall]: readonly [number, number],
  tone: number,
  any: () => number,
  rough = 0.05
) {
  const sides = radius > 0.8 ? 10 : 7;

  const ring = ([up, out]: readonly [number, number]) =>
    Array.from({ length: sides }, (_, i): Vec => {
      const angle = (i / sides) * Math.PI * 2;
      const r = radius * out * (1 + (any() - 0.5) * 2 * rough);

      return s.at(
        [p[0] + Math.cos(angle) * r, p[1] + Math.sin(angle) * r],
        h,
        tall * up * (1 + (any() - 0.5) * rough * 0.4)
      );
    });

  const shape: [number, number][] = [
    [-0.05, 0.72],
    [0.25, 0.98],
    [0.5, 0.97],
    [0.75, 0.74],
    [0.93, 0.4],
    [1, 0.08],
  ];

  s.use(tone).b.loft(shape.map(ring));
}

/** A bed with a wall round it, its soil a hand's width below the top. */
export function raisedBed(
  s: Shore,
  ring: Plan[],
  ground: Level,
  {
    wide = 0.3,
    high = 0.6,
    tone = 0x8f8f8f,
    ...rest
  }: { wide?: number; high?: number; tone?: number } & Omit<
    Parameters<typeof planting>[3],
    "lift"
  >
) {
  const lift = high - 0.12;
  s.deck(ring, ground, { up: lift }, 0x464646);
  edge(s, ring, ground, { wide, tall: high, tone, closed: true });
  planting(s, ring, ground, { ...rest, lift });
}

/** A clipped hedge along a line. */
export function hedge(
  s: Shore,
  path: Plan[],
  ground: Level,
  [wide, tall]: readonly [number, number],
  tone = 0x4a4a4a
) {
  const line = finer(path, 2);
  const h = (i: number) => ground(line[i]);

  s.use(tone).sweep(line, [
    [-wide / 2, h, -0.1],
    [-wide * 0.46, h, tall * 0.9],
    [-wide * 0.34, h, tall],
    [wide * 0.34, h, tall],
    [wide * 0.46, h, tall * 0.9],
    [wide / 2, h, -0.1],
  ]);
}

/** A slatted seat from one end to the other, with a back on its left. */
export function bench(
  s: Shore,
  from: Plan,
  to: Plan,
  ground: Level,
  { back = true, tone = 0x868686 }: { back?: boolean; tone?: number } = {}
) {
  const h = Math.max(ground(from), ground(to));
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [x, y] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];

  const at = (d: number, across: number, up: number) =>
    s.at([from[0] + x * d + y * across, from[1] + y * d - x * across], h, up);

  s.use(tone);

  for (const across of [-0.13, 0.02, 0.17])
    s.beam(at(0, across, 0.45), at(long, across, 0.45), 0.13, 0.05);

  if (back)
    for (const up of [0.62, 0.8])
      s.beam(at(0, -0.24, up), at(long, -0.27, up), 0.04, 0.13);

  s.use(DARK);

  for (const d of [0.25, long - 0.25]) {
    s.beam(at(d, 0, -0.15), at(d, 0, 0.42), 0.34, 0.06);

    if (back) s.beam(at(d, -0.2, 0.4), at(d, -0.24, 0.88), 0.05);
  }
}

/** Bollards at these places. */
export function bollards(
  s: Shore,
  places: Plan[],
  ground: Level,
  { tall = 1, radius = 0.07, tone = STEEL } = {}
) {
  s.b.sides = 6;
  s.use(tone);

  for (const p of places) {
    const h = ground(p);
    s.b.cylinder(s.at(p, h, -0.15), s.at(p, h, tall), radius);
  }

  s.b.sides = 8;
}

/** Hoops to lock a bike to, in a row along a line, each across it. */
export function bikeStands(
  s: Shore,
  from: Plan,
  to: Plan,
  count: number,
  ground: Level
) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;

  const [x, y] = [
    ((to[1] - from[1]) / long) * 0.42,
    (-(to[0] - from[0]) / long) * 0.42,
  ];

  s.use(0x8e8e8e);

  for (let i = 0; i < count; i++) {
    const p = between(from, to, count > 1 ? i / (count - 1) : 0);
    const h = ground(p);

    const at = (k: number, up: number) =>
      s.at([p[0] + x * k, p[1] + y * k], h, up);

    s.beam(at(-1, -0.1), at(-1, 0.72), 0.05);
    s.beam(at(-1, 0.72), at(-0.75, 0.84), 0.05);
    s.beam(at(-0.75, 0.84), at(0.75, 0.84), 0.05);
    s.beam(at(0.75, 0.84), at(1, 0.72), 0.05);
    s.beam(at(1, 0.72), at(1, -0.1), 0.05);
  }
}

/**
 * Courtenay Place's own lamps: a mast at the kerb, a boom out over the
 * footpath from it with a stay to its top, and a bell hung off the end.
 */
export function boomLamp(s: Shore, post: Plan, lamp: Plan, ground: Level) {
  const h = ground(post);
  const long = Math.hypot(lamp[0] - post[0], lamp[1] - post[1]);
  const back = between(post, lamp, -0.9 / long);

  s.use(0x5c5c5c);
  s.b.sides = 6;
  s.b.cylinder(s.at(post, h, -0.2), s.at(post, h, 7.6), 0.085);
  s.b.cylinder(s.at(post, h, -0.2), s.at(post, h, 3), 0.12);
  s.beam(s.at(back, h, 5.55), s.at(lamp, h, 5.95), 0.07, 0.11);
  s.cable(s.at(post, h, 7.5), s.at(between(post, lamp, 0.94), h, 5.95), 0.025);
  s.cable(s.at(post, h, 7.5), s.at(back, h, 5.6), 0.025);

  const ring = (r: number, up: number) =>
    Array.from({ length: 6 }, (_, i): Vec => {
      const angle = (i / 6) * Math.PI * 2;

      return s.at(
        [lamp[0] + Math.cos(angle) * r, lamp[1] + Math.sin(angle) * r],
        h,
        up
      );
    });

  s.use(0xb4b4b4).b.loft([ring(0.3, 5.3), ring(0.22, 5.55), ring(0.06, 5.9)]);
  s.use(0x808080, 0xffffff);
  s.b.polygon(s.at(lamp, h, 6), ring(0.25, 5.28));
  s.b.sides = 8;
}

/** An iron grate round a young tree, and the four stakes that guard it. */
export function treeGuard(
  s: Shore,
  p: Plan,
  ground: Level,
  way: Plan,
  size = 1.05
) {
  const h = ground(p);
  const long = Math.hypot(...way);
  const [x, y] = [way[0] / long, way[1] / long];

  const at = (a: number, b: number): Plan => [
    p[0] + x * a + y * b,
    p[1] + y * a - x * b,
  ];

  const square = (k: number): Plan[] => [
    at(-k, -k),
    at(k, -k),
    at(k, k),
    at(-k, k),
  ];

  s.deck(square(size / 2), ground, { foot: h - 0.1, up: 0.075 }, 0x4a4a4a);
  s.use(0x343434);
  const posts = square(0.27);

  for (const q of posts) s.post(q, h, 1.75, 0.06, way);

  posts.forEach((q, i) =>
    s.beam(s.at(q, h, 1.68), s.at(posts[(i + 1) % 4], h, 1.68), 0.04)
  );
}

/** Long leaves out from one place: flax on the ground, or a cabbage tree's head. */
export function tuft(
  s: Shore,
  from: Vec,
  [long, droop]: readonly [number, number],
  leaves: number,
  any: () => number,
  /** How much wider than flax's. */
  broad = 1
) {
  for (let i = 0; i < leaves; i++) {
    const turn = ((i + any() * 0.7) / leaves) * Math.PI * 2;
    const [x, z] = [Math.cos(turn), Math.sin(turn)];
    const steep = 0.35 + 0.75 * any();
    const reach = long * (0.75 + 0.4 * any());
    const wide = (0.05 * long + 0.02) * broad;

    const along = (k: number, side: number): Vec => [
      from[0] + x * Math.cos(steep) * reach * k - z * wide * side,
      from[1] + Math.sin(steep) * reach * k - droop * k * k,
      from[2] + z * Math.cos(steep) * reach * k + x * wide * side,
    ];

    const [a, b, c, d] = [
      along(0.05, -0.5),
      along(0.05, 0.5),
      along(0.6, 1),
      along(0.6, -1),
    ];

    // Both sides, since a head of them is seen from under it.
    for (const side of [-9, 9]) {
      const behind: Vec = [from[0], from[1] + side, from[2]];
      s.b.quad(behind, a, b, c, d);
      s.b.triangle(behind, d, c, along(1, 0));
    }
  }
}

/** A cabbage tree: a bare trunk that forks, and a head of leaves on each. */
export function cabbageTree(
  s: Shore,
  p: Plan,
  h: number,
  tall: number,
  seed: number
) {
  const any = chance(seed);
  const fork = tall * 0.55;
  s.b.sides = 6;
  s.use(0x5e5e5e).b.cylinder(s.at(p, h, -0.1), s.at(p, h, fork), 0.13);

  for (let i = 0; i < 3; i++) {
    const turn = ((i + any() * 0.5) / 3) * Math.PI * 2;
    const out = tall * 0.13;
    const q: Plan = [p[0] + Math.cos(turn) * out, p[1] + Math.sin(turn) * out];
    const top = s.at(q, h, tall * (0.76 + 0.1 * any()));
    s.use(0x5e5e5e).b.cylinder(s.at(p, h, fork - 0.1), top, 0.08);
    s.use(0x565656);
    tuft(s, top, [tall * 0.24, tall * 0.07], 20, any);
    s.use(0x484848);
    tuft(s, top, [tall * 0.2, tall * 0.24], 14, any);
  }

  s.b.sides = 8;
}

/** A box with its corners anywhere on the plan, and its foot sunk a little. */
export function box(
  s: Shore,
  ring: Plan[],
  ground: Level,
  [low, high]: readonly [number, number],
  tone: number
) {
  const h = Math.max(...ring.map(ground));

  s.use(tone).b.loft([low, high].map((up) => ring.map((p) => s.at(p, h, up))));
}

/** The corners of a rectangle about its middle, its length along `way`. */
export function rectangle(
  [e, n]: Plan,
  way: Plan,
  [long, wide]: readonly [number, number]
): Plan[] {
  const far = Math.hypot(...way);
  const [x, y] = [way[0] / far / 2, way[1] / far / 2];

  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]): Plan => [
    e + x * long * a - y * wide * b,
    n + y * long * a + x * wide * b,
  ]);
}

/** A table on two legs, `tall` m high, with a bench down each side if wanted. */
export function table(
  s: Shore,
  at: Plan,
  way: Plan,
  ground: Level,
  {
    size = [1.8, 0.75],
    tall = 0.74,
    benches = false,
    lift = 0,
  }: {
    size?: readonly [number, number];
    tall?: number;
    benches?: boolean;
    lift?: number;
  } = {}
) {
  const [long, wide] = size;
  const far = Math.hypot(...way);
  const [x, y] = [way[0] / far, way[1] / far];

  const off = (a: number, b: number): Plan => [
    at[0] + x * a - y * b,
    at[1] + y * a + x * b,
  ];

  const level = () => ground(at);
  box(
    s,
    rectangle(at, way, size),
    level,
    [lift + tall - 0.06, lift + tall],
    0x8c8c8c
  );

  for (const a of [-1, 1])
    box(
      s,
      rectangle(off(a * (long / 2 - 0.3), 0), way, [0.08, wide * 0.7]),
      level,
      [lift - 0.1, lift + tall - 0.06],
      0x444444
    );

  if (!benches) return;

  for (const b of [-1, 1]) {
    const mid = off(0, b * (wide / 2 + 0.3));
    box(
      s,
      rectangle(mid, way, [long, 0.3]),
      level,
      [lift + 0.4, lift + 0.45],
      0x848484
    );

    for (const a of [-1, 1])
      box(
        s,
        rectangle(
          off(a * (long / 2 - 0.3), b * (wide / 2 + 0.3)),
          way,
          [0.07, 0.24]
        ),
        level,
        [lift - 0.1, lift + 0.4],
        0x444444
      );
  }
}

/** Ground in one tone, cut up small so that it follows a level that isn't flat. */
export function spread(
  s: Shore,
  ring: Plan[],
  ground: Level,
  up: number,
  tone: number,
  cell = 3
) {
  const strips = (part: Plan[], axis: 0 | 1) => {
    const along = part.map((p) => p[axis]);
    const first = Math.floor(Math.min(...along) / cell);
    const last = Math.ceil(Math.max(...along) / cell);

    return Array.from({ length: last - first }, (_, i) => {
      const from = (first + i) * cell;

      return clip(
        clip(part, (p) => p[axis] - from),
        (p) => from + cell - p[axis]
      );
    }).filter((piece) => piece.length > 2);
  };

  s.use(tone);

  for (const strip of strips(ring, 0))
    for (const piece of strips(strip, 1)) s.deck(piece, ground, { up });
}

/** A painted line over `spread` ground. */
export function mark(
  s: Shore,
  path: Plan[],
  ground: Level,
  up: number,
  wide = 0.12,
  tone = 0xb0b0b0
) {
  const line = finer(path, 2);
  const h = (i: number) => ground(line[i]);

  s.use(tone).sweep(
    line,
    [
      [-wide / 2, h, up],
      [wide / 2, h, up],
    ],
    { open: true }
  );
}

/** Tussocks all over a bed, `gap` m apart: a tuft each, no soil. */
export function tussocks(
  s: Shore,
  ring: Plan[],
  ground: Level,
  {
    gap = 1,
    tall = 0.7,
    lift = 0,
    leaves = 9,
    tones = [0x5c5c5c, 0x6c6c6c, 0x7a7a7a],
    share = 1,
    seed,
  }: {
    gap?: number;
    tall?: number;
    lift?: number;
    leaves?: number;
    tones?: number[];
    share?: number;
    seed: number;
  }
) {
  const any = chance(seed);
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const [west, south] = [Math.min(...e), Math.min(...n)];

  for (let y = south; y < Math.max(...n); y += gap)
    for (let x = west; x < Math.max(...e); x += gap) {
      const p: Plan = [x + any() * gap * 0.8, y + any() * gap * 0.8];
      const [tone, there, size] = [any(), any(), 0.75 + any() * 0.5];

      if (there > share || !within(ring, p)) continue;
      s.use(tones[Math.floor(tone * tones.length)]);
      tuft(
        s,
        s.at(p, ground(p), lift),
        [tall * size, tall * 0.55],
        leaves,
        any
      );
    }
}

/** Places, and lengths from one to another, listed where they're used. */
export const spots = (...list: Plan[]) => list;
export const runs = (...list: [from: Plan, to: Plan][]) => list;

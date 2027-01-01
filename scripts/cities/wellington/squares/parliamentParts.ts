import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore, spaced } from "../monuments/shore";
import drawn from "./parliamentGround.json";

// What the squares round Parliament have in common: the ground they stand on,
// and the grounds' own lamps, benches, flagpoles, piers, hedges and kerbs.
//
// Most of where things are is OpenStreetMap's, which has every lamp, bench and
// bollard here, checked against the council's aerial photo of 2025. Their
// shapes are off street photos of April 2025 on Panoramax and off Wikimedia
// Commons. A lamp's 7 m and a flagpole's 6.5 m are from how tall the people
// beside them are.

export const IRON = 0x383838;
export const BRONZE = 0x464646;
export const STONE = 0x9a9a9a;
export const CONCRETE = 0x8c8c8c;
export const HEDGE = 0x4a4a4a;
export const EARTH = 0x444444;

/** Some places, for going through. */
export const plans = (...list: Plan[]) => list;

/** The terrain's corners, cm: it's flat between them, near enough. */
const ROWS = drawn.rows.map((row) => row.split(" ").map(Number));

/** The ground that's drawn, m over the sea, before it's exaggerated. */
export function ground([e, n]: Plan) {
  const [x, y] = [
    (e - drawn.west) / drawn.step,
    (drawn.north - n) / drawn.step,
  ];

  const i = Math.min(Math.max(Math.floor(x), 0), ROWS[0].length - 2);
  const j = Math.min(Math.max(Math.floor(y), 0), ROWS.length - 2);
  const [u, v] = [x - i, y - j];

  const along = (row: number[]) => row[i] + (row[i + 1] - row[i]) * u;
  const [a, b] = [along(ROWS[j]), along(ROWS[j + 1])];

  return (a + (b - a) * v) / 100;
}

/** A line with a corner at least every `gap` m, so it can follow the ground. */
export function close(path: Plan[], gap = 2): Plan[] {
  const parts = path
    .slice(1)
    .flatMap((q, i) => spaced([path[i], q], gap).slice(i ? 1 : 0));

  return parts;
}

export const unit = ([a, b]: Plan, [c, d]: Plan): Plan => {
  const long = Math.hypot(c - a, d - b);

  return [(c - a) / long, (d - b) / long];
};

/** A kerb, low wall or hedge, as high over the ground as `up` all along. */
export function kerb(
  s: Shore,
  path: Plan[],
  wide: number,
  up: number,
  tone: number,
  gap = 2
) {
  const line = close(path, gap);
  const h = (i: number) => ground(line[i]);
  s.use(tone).bar(line, [-wide / 2, wide / 2], [h, h], [-0.25, up]);
}

/** A clipped hedge: a little narrower at its top, which isn't quite level. */
export function hedge(
  s: Shore,
  path: Plan[],
  wide: number,
  up: number,
  seed: number,
  tone = HEDGE
) {
  const any = chance(seed);
  const line = close(path, 1.6);
  const h = (i: number) => ground(line[i]);
  const tops = line.map(() => up * (0.94 + 0.12 * any()));
  const half = wide / 2;

  const rise = (k: number) => (i: number) => h(i) + ((tops[i] - up) * k) / 1.15;

  s.use(tone).sweep(line, [
    [-half, h, -0.2],
    [-half, rise(0.6), up * 0.75],
    [-half * 0.7, rise(1), up],
    [half * 0.7, rise(1), up],
    [half, rise(0.6), up * 0.75],
    [half, h, -0.2],
  ]);
}

/** A ring of corners round a place, for what's round. */
export const round = (
  s: Shore,
  [e, n]: Plan,
  h: number,
  radius: number,
  up: number,
  sides = 8
) =>
  Array.from({ length: sides }, (_, i): Vec => {
    const angle = ((i + 0.5) / sides) * Math.PI * 2;

    return s.at(
      [e + Math.cos(angle) * radius, n + Math.sin(angle) * radius],
      h,
      up
    );
  });

/** The grounds' lamps: green iron on a tall square foot, white globes over. */
export function lamp(
  s: Shore,
  p: Plan,
  way: Plan = [0, 1],
  {
    tall = 6.3,
    globes = 2,
    h = ground(p),
  }: {
    tall?: number;
    globes?: number;
    h?: number;
  } = {}
) {
  const { b } = s;
  const long = Math.hypot(...way);
  const [x, y] = [way[0] / long, way[1] / long];
  s.use(IRON);
  s.post(p, h - 0.15, 0.3, 0.72, way).post(p, h, 0.95, 0.5, way);
  s.post(p, h, 1.06, 0.6, way);
  b.loft([
    round(s, p, h, 0.14, 1, 6),
    round(s, p, h, 0.1, 1.9, 6),
    round(s, p, h, 0.065, tall - 0.5, 6),
  ]);

  const places =
    globes === 1 ? [0] : globes === 2 ? [-0.42, 0.42] : [-0.42, 0, 0.42];

  if (globes > 1)
    s.beam(
      s.at([p[0] - x * 0.46, p[1] - y * 0.46], h, tall - 0.55),
      s.at([p[0] + x * 0.46, p[1] + y * 0.46], h, tall - 0.55),
      0.09
    );

  for (const d of places) {
    const q: Plan = [p[0] + x * d, p[1] + y * d];
    const up = tall + (globes === 3 && !d ? 0.35 : 0);
    s.use(IRON).beam(s.at(q, h, tall - 0.6), s.at(q, h, up - 0.2), 0.1);
    s.globe(s.at(q, h, up), 0.27);
  }
}

/** Painted white, with a cap. */
export function flagpole(s: Shore, p: Plan, tall = 6.5, h = ground(p)) {
  const { b } = s;
  b.sides = 6;
  s.use(0xc8c8c8);
  b.loft([round(s, p, h, 0.065, -0.2, 6), round(s, p, h, 0.045, tall, 6)]);
  s.use(0xb0b0b0);
  b.loft([round(s, p, h, 0.09, tall, 6), round(s, p, h, 0.07, tall + 0.09, 6)]);
  b.sides = 8;
}

/**
 * A garden bench with a back, iron ends and painted slats. `way` is where it
 * looks, and it's there its slats face.
 */
export function bench(
  s: Shore,
  p: Plan,
  way: Plan,
  { long = 1.9, h = ground(p), tone = 0x3c3c3c } = {}
) {
  const [x, y] = unit([0, 0], way);

  const at = (along: number, out: number, up: number) =>
    s.at([p[0] + y * along + x * out, p[1] - x * along + y * out], h, up);

  s.use(tone);

  for (const out of [-0.14, 0.02, 0.18])
    s.beam(at(-long / 2, out, 0.45), at(long / 2, out, 0.45), 0.13, 0.04);

  for (const up of [0.62, 0.78])
    s.beam(at(-long / 2, -0.28, up), at(long / 2, -0.28, up), 0.04, 0.12);
  s.use(IRON);

  for (const end of [-long / 2 + 0.06, long / 2 - 0.06]) {
    s.beam(at(end, 0.24, -0.1), at(end, 0.24, 0.62), 0.05);
    s.beam(at(end, -0.22, -0.1), at(end, -0.3, 0.88), 0.05);
    s.beam(at(end, 0.26, 0.64), at(end, -0.28, 0.66), 0.06, 0.04);
    s.beam(at(end, 0.24, 0.4), at(end, -0.24, 0.4), 0.05);
  }
}

/** Two litter bins side by side, slatted. */
export function bins(s: Shore, p: Plan, way: Plan, count = 2) {
  const [x, y] = unit([0, 0], way);
  const h = ground(p);

  for (let i = 0; i < count; i++) {
    const d = (i - (count - 1) / 2) * 0.66;
    const q: Plan = [p[0] + y * d, p[1] - x * d];
    s.use(0x6a6a6a).post(q, h - 0.1, 1.05, 0.5, way);
    s.use(0x343434).post(q, h, 1.14, 0.42, way);
  }
}

export function bollard(
  s: Shore,
  p: Plan,
  { tall = 0.9, radius = 0.09, tone = 0x6e6e6e, h = ground(p) } = {}
) {
  s.use(tone);
  s.b.loft([
    round(s, p, h, radius, -0.15, 6),
    round(s, p, h, radius, tall - 0.06, 6),
    round(s, p, h, radius * 0.5, tall, 6),
  ]);
}

/** A stone pier: a plinth, a shaft and a cap that stands out from it. */
export function pier(
  s: Shore,
  p: Plan,
  way: Plan,
  {
    wide = 0.7,
    tall = 2,
    globe = false,
    tone = STONE,
    h = ground(p),
  }: {
    wide?: number;
    tall?: number;
    globe?: boolean;
    tone?: number;
    h?: number;
  } = {}
) {
  s.use(tone - 0x0a0a0a).post(p, h - 0.25, 0.55, wide + 0.14, way);
  s.use(tone).post(p, h, tall - 0.2, wide, way);
  s.use(tone + 0x0a0a0a).post(
    p,
    h + (tall - 0.22) / 1.15,
    0.2,
    wide + 0.16,
    way
  );

  if (!globe) return;
  s.use(IRON).beam(s.at(p, h, tall - 0.1), s.at(p, h, tall + 0.3), 0.16);
  s.globe(s.at(p, h, tall + 0.52), 0.26);
}

/** Iron palings: posts, two rails, and bars a hand or so apart. */
export function palings(
  s: Shore,
  path: Plan[],
  {
    tall = 1.1,
    from = 0,
    gap = 0.3,
    bay = 2.4,
    tone = IRON,
    h: over = ground,
  }: {
    tall?: number;
    from?: number;
    gap?: number;
    bay?: number;
    tone?: number;
    /** What they stand on, if that's not the ground. */
    h?: (p: Plan) => number;
  } = {}
) {
  const line = close(path, bay);
  s.use(tone);

  for (const [i, q] of line.entries()) {
    const h = over(q);
    s.beam(s.at(q, h, from - 0.15), s.at(q, h, from + tall + 0.08), 0.06);

    if (!i) continue;
    const p = line[i - 1];
    const low = over(p);

    for (const up of [0.14, tall - 0.14])
      s.beam(s.at(p, low, from + up), s.at(q, h, from + up), 0.04);
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const count = Math.floor(long / gap);
    // Flat ones, seen from both sides: there are a great many.
    const [x, y] = unit(p, q);

    for (let k = 1; k < count; k++) {
      const t = k / count;
      const m = between(p, q, t);
      const up = low + (h - low) * t;
      const half = 0.011;

      const [l, r]: [Plan, Plan] = [
        [m[0] - x * half, m[1] - y * half],
        [m[0] + x * half, m[1] + y * half],
      ];

      for (const side of [-1, 1])
        s.b.quad(
          s.at([m[0] - y * side, m[1] + x * side], up, from),
          s.at(l, up, from + 0.08),
          s.at(r, up, from + 0.08),
          s.at(r, up, from + tall),
          s.at(l, up, from + tall)
        );
    }
  }
}

/** A low shrub: a dark lump with leaves standing out all over it. */
export function shrub(
  s: Shore,
  p: Plan,
  size: number,
  any: () => number,
  tone = 0x464646,
  h = ground(p)
) {
  const turn = any() * 3;
  const radius = size / 2;

  const at = (angle: number, out: number, up: number) =>
    s.at(
      [
        p[0] + Math.cos(angle) * radius * out,
        p[1] + Math.sin(angle) * radius * out,
      ],
      h,
      up * size
    );

  const ring = (out: number, up: number) =>
    Array.from({ length: 5 }, (_, i) =>
      at(turn + (i / 5) * Math.PI * 2, out, up)
    );

  const inside = s.at(p, h, -0.1);
  const own = tone + Math.floor(any() * 8) * 0x10101;
  s.use(own - 0x0a0a0a);
  s.b.loft([ring(0.72, -0.1), ring(0.6, 0.36)], { caps: false });

  for (let i = 0; i < 12; i++) {
    const angle = turn + i * 2.4 + any() * 0.6;
    // From lying out at the foot to standing up in the middle.
    const rise = 0.12 + 0.88 * (i / 11);
    const out = Math.sqrt(1 - rise * rise * 0.9) * (0.9 + 0.3 * any());
    const up = 0.12 + rise * 0.5 * (0.85 + 0.3 * any());
    s.use(own + Math.floor(rise * 14) * 0x10101);
    s.b.quad(
      inside,
      at(angle, out * 0.3, up * 0.72),
      at(angle - 0.42, out * 0.74, up * 0.96),
      at(angle, out * 1.12, up),
      at(angle + 0.42, out * 0.74, up * 0.96)
    );
  }
}

/** Flax, sedge or tussock: a tuft of blades leaning out from one place. */
export function tuft(
  s: Shore,
  p: Plan,
  size: number,
  any: () => number,
  tone = 0x8a8a8a
) {
  const h = ground(p);
  const turn = any() * 6;
  const blades = 9;
  const wide = size * 0.07;
  s.use(tone + Math.floor((any() - 0.5) * 20) * 0x10101);

  for (let i = 0; i < blades; i++) {
    const angle = turn + ((i + 0.6 * any()) / blades) * Math.PI * 2;
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const reach = size * (0.25 + 0.45 * any());
    const up = size * (0.4 + 0.45 * any());
    const foot: Plan = [p[0] + x * size * 0.08, p[1] + y * size * 0.08];
    s.b.triangle(
      s.at([p[0], p[1]], h, -0.4),
      s.at([foot[0] - y * wide, foot[1] + x * wide], h, -0.05),
      s.at([foot[0] + y * wide, foot[1] - x * wide], h, -0.05),
      s.at([p[0] + x * reach, p[1] + y * reach], h, up)
    );
  }
}

/** Whether a place is inside a ring. */
export function inside(ring: readonly Plan[], [e, n]: Plan) {
  let odd = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[a, b], [c, d]] = [ring[i], ring[j]];

    if (b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a) odd = !odd;
  }

  return odd;
}

/** Places all over a ring, about `gap` m apart and none quite in line. */
export function scattered(
  ring: readonly Plan[],
  gap: number,
  any: () => number
) {
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const places: Plan[] = [];

  for (let y = Math.min(...n); y < Math.max(...n); y += gap)
    for (let x = Math.min(...e); x < Math.max(...e); x += gap) {
      const p: Plan = [
        x + (any() - 0.5) * gap * 0.9,
        y + (any() - 0.5) * gap * 0.9,
      ];

      if (inside(ring, p)) places.push(p);
    }

  return places;
}

/** Ground laid between two lines that have as many corners as each other. */
export function apron(
  s: Shore,
  one: Plan[],
  other: Plan[],
  top: (p: Plan) => number,
  tone: number,
  up = 0.065
) {
  s.use(tone);

  for (let i = 1; i < one.length; i++)
    s.deck([one[i - 1], one[i], other[i], other[i - 1]], top, { up });
}

/** The grounds' wall along the streets: a plinth, pebbled concrete, a cap. */
export function streetWall(s: Shore, path: Plan[], up = 0.95, piers = 9) {
  const line = close(path, 3);
  const h = (i: number) => ground(line[i]);

  s.use(0x868686).sweep(line, [
    [-0.27, h, -0.35],
    [-0.27, h, 0.2],
    [-0.2, h, 0.25],
    [-0.2, h, up - 0.14],
    [-0.26, h, up - 0.1],
    [-0.2, h, up],
    [0.2, h, up],
    [0.26, h, up - 0.1],
    [0.2, h, up - 0.14],
    [0.2, h, -0.35],
  ]);

  const places = spaced(path, piers);

  for (const [i, p] of places.slice(1, -1).entries()) {
    const way = unit(places[i], places[i + 2]);
    pier(s, p, way, { wide: 0.56, tall: up + 0.5, tone: 0x8a8a8a });
  }
}

/** One of the big piers a gate hangs on, with a lamp post stood on it. */
export function gatePier(s: Shore, p: Plan, way: Plan, h = ground(p)) {
  s.use(0x7e7e7e).post(p, h - 0.3, 0.8, 1.2, way);
  s.use(0x8a8a8a).post(p, h, 2.15, 1, way);
  s.use(0x949494).post(p, h + 2.1 / 1.15, 0.22, 1.28, way);
  s.use(0x8a8a8a).post(p, h + 2.3 / 1.15, 0.2, 0.95, way);
  s.use(0x8a8a8a).post(p, h + 2.5 / 1.15, 0.28, 0.62, way);
  const foot = h + 2.75 / 1.15;
  const { b } = s;
  s.use(IRON);
  b.loft([round(s, p, foot, 0.17, 0, 6), round(s, p, foot, 0.1, 0.9, 6)]);
  b.loft([round(s, p, foot, 0.1, 0.9, 6), round(s, p, foot, 0.07, 2.5, 6)]);
  const long = Math.hypot(...way);

  for (const d of [-0.42, 0, 0.42]) {
    const q: Plan = [p[0] + (way[0] / long) * d, p[1] + (way[1] / long) * d];
    const up = d ? 2.55 : 2.95;
    s.use(IRON);

    if (d) s.beam(s.at(p, foot, 2.1), s.at(q, foot, up - 0.2), 0.06);
    else s.beam(s.at(p, foot, 2.4), s.at(q, foot, up - 0.2), 0.1);
    s.globe(s.at(q, foot, up), 0.25);
  }
}

/**
 * An iron leaf of a gate: bars, and a scrolled heart with a boss over it where
 * its top rises in the middle.
 */
export function gateLeaf(s: Shore, p: Plan, q: Plan, tall: number, heart = 1) {
  const [low, high] = [ground(p), ground(q)];

  const at = (t: number, up: number) =>
    s.at(between(p, q, t), low + (high - low) * t, up);

  const crown = (t: number) => tall * (0.8 + 0.2 * Math.sin(t * Math.PI) ** 2);
  s.use(IRON);

  for (const t of [0.01, 0.99])
    s.beam(at(t, 0.05), at(t, crown(t) + 0.05), 0.07);

  for (const up of [0.12, 0.42, tall * 0.62])
    s.beam(at(0, up), at(1, up), 0.05);

  for (let i = 0; i < 8; i++)
    s.beam(at(i / 8, crown(i / 8)), at((i + 1) / 8, crown((i + 1) / 8)), 0.05);
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const bars = Math.round(long / 0.16);

  for (let i = 1; i < bars; i++) {
    const t = i / bars;
    const middle = Math.abs(t - 0.5) < 0.3;
    s.beam(at(t, 0.1), at(t, middle ? tall * 0.34 : crown(t)), 0.022);
  }

  // Half of it, from the point below to where it curls in at the top.
  const curl: [across: number, up: number][] = [
    [0, 0.34],
    [0.14, 0.45],
    [0.27, 0.6],
    [0.25, 0.72],
    [0.14, 0.77],
    [0.04, 0.7],
  ];

  for (const side of [-heart, heart])
    for (let i = 1; i < curl.length; i++) {
      const [a, b] = [curl[i - 1], curl[i]];
      s.beam(
        at(0.5 + side * a[0], a[1] * tall),
        at(0.5 + side * b[0], b[1] * tall),
        0.04
      );
    }

  const half = 0.15 / long;
  s.beam(at(0.5 - half, tall * 0.86), at(0.5 + half, tall * 0.86), 0.05, 0.3);
}

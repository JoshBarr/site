import { ShapeUtils, Vector2 } from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  type Plan,
  WATERFRONT_ORIGIN,
} from "../../../../src/components/scene/port/wharfPlan";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";
import type { Monument } from "./types";

// What the steps, walls, decks and rocks along the waterfront are put together
// from. They're traced off the council's aerial photos of 2025, and their
// heights are its lidar's. So they're built in its metres: east and north of
// WATERFRONT_ORIGIN, and up from the sea. Heights are exaggerated as the
// terrain is, or they'd come away from it, but what stands on them isn't.

/** A height in metres, the same all over or by where it is. */
type Height = number | ((p: Plan) => number);

/** And along a line, by the place in it. */
type Along = number | ((i: number) => number);

/** Down in the sea, below any tide. */
export const UNDER = -1.6;

export const WALL = 0x8f8f8f;
export const PALE = 0xa6a6a6;
export const DARK = 0x606060;
export const TIMBER = 0x7c7c7c;
export const STEEL = 0x3c3c3c;

const PLANKS = [0x7c7c7c, 0x747474, 0x828282, 0x6e6e6e, 0x868686, 0x787878];

const heightAt = (h: Height, p: Plan) => (h instanceof Function ? h(p) : h);

/** The same every time it's baked: numbers from 0 to 1, one after another. */
export function chance(seed: number) {
  let state = seed;

  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;

    return state / 2 ** 32;
  };
}

/** What's on one side of a line across the plan, which `keep` is over 0 on. */
export function clip(ring: Plan[], keep: (p: Plan) => number) {
  return ring.flatMap((p, i): Plan[] => {
    const q = ring[(i + 1) % ring.length];
    const [a, b] = [keep(p), keep(q)];
    const own: Plan[] = a >= 0 ? [p] : [];

    if (a * b < 0) {
      const t = a / (a - b);
      own.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }

    return own;
  });
}

/** A height between the ones measured, in order of where they were. */
export function level(table: readonly [at: number, h: number][], at: number) {
  const next = table.findIndex(([own]) => own >= at);

  if (next <= 0) return table.at(next)![1];
  const [[a, low], [b, high]] = [table[next - 1], table[next]];

  return low + ((high - low) * (at - a)) / (b - a);
}

/** Somewhere between two places. */
export const between = ([a, b]: Plan, [c, d]: Plan, t: number): Plan => [
  a + (c - a) * t,
  b + (d - b) * t,
];

/** How far along a line is nearest a place, in corners, and how far off, m. */
export function nearest(
  path: readonly (readonly number[])[],
  [e, n]: readonly number[]
): [at: number, off: number] {
  let best: [number, number] = [0, Infinity];

  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1];
    const [x, y] = [path[i][0] - a, path[i][1] - b];

    const t = Math.min(
      Math.max(((e - a) * x + (n - b) * y) / (x * x + y * y), 0),
      1
    );

    const off = Math.hypot(e - a - x * t, n - b - y * t);

    if (off < best[1]) best = [i - 1 + t, off];
  }

  return best;
}

/**
 * A line in two, with a way through it round a place: this far back along it
 * and this far on, m. Whatever else its corners have is shared out between.
 */
export function parted<T extends number[]>(
  path: T[],
  place: readonly number[],
  [back, on]: readonly [number, number]
): [before: T[], after: T[]] {
  const far = path.reduce<number[]>((sum, [e, n], i) => {
    const [a, b] = path[Math.max(i - 1, 0)];

    return [...sum, (sum.at(-1) ?? 0) + Math.hypot(e - a, n - b)];
  }, []);

  const [at] = nearest(path, place);
  const i = Math.min(Math.floor(at), path.length - 2);
  const here = far[i] + (far[i + 1] - far[i]) * (at - i);

  const cut = (d: number) => {
    const k = Math.max(
      1,
      far.findIndex((own) => own >= d)
    );

    const t = (d - far[k - 1]) / (far[k] - far[k - 1]);

    // SAFETY: it has as many numbers as the corners either side of it.
    return path[k - 1].map((v, j) => v + (path[k][j] - v) * t) as T;
  };

  const [from, to] = [here - back, here + on];
  const last = far.at(-1)!;

  return [
    from > 0 ? [...path.filter((_, k) => far[k] < from), cut(from)] : [],
    to < last ? [cut(to), ...path.filter((_, k) => far[k] > to)] : [],
  ];
}

/** The way across a line at each place in it, to the right, longer at corners. */
function rights(path: Plan[]) {
  const ways = path.slice(1).map(([c, d], i): Plan => {
    const [a, b] = path[i];
    const long = Math.hypot(c - a, d - b);

    return [(c - a) / long, (d - b) / long];
  });

  return path.map((_, i): Plan => {
    const [a, b] = ways[Math.max(i - 1, 0)];
    const [c, d] = ways[Math.min(i, ways.length - 1)];
    const [x, y] = [b + d, -(a + c)];
    // No longer than twice, round a hairpin.
    const k = 2 / Math.max(x * x + y * y, 1);

    return [x * k, y * k];
  });
}

/** A line beside another: to its right, or its left if `across` is negative. */
export function beside(path: Plan[], across: number): Plan[] {
  const own = rights(path);

  return path.map(([e, n], i) => [
    e + own[i][0] * across,
    n + own[i][1] * across,
  ]);
}

/** Places along a line, `gap` m apart or a little less, from end to end. */
export function spaced(path: Plan[], gap: number): Plan[] {
  const lengths = path
    .slice(1)
    .map(([c, d], i) => Math.hypot(c - path[i][0], d - path[i][1]));

  const total = lengths.reduce((a, b) => a + b, 0);
  const count = Math.max(1, Math.ceil(total / gap));
  let [i, past] = [0, 0];

  return Array.from({ length: count + 1 }, (_, k) => {
    const at = (total * k) / count;

    while (i < lengths.length - 1 && past + lengths[i] < at)
      past += lengths[i++];

    return between(path[i], path[i + 1], Math.min((at - past) / lengths[i], 1));
  });
}

export class Shore {
  readonly b = new ModelBuilder();

  constructor(private readonly middle: Plan) {}

  /** For the monument that's made of this: y is up from the sea. */
  static site([e, n]: Plan): Monument["site"] {
    return [WATERFRONT_ORIGIN[0] + e, WATERFRONT_ORIGIN[1] + n, 0];
  }

  /** `h` is up from the sea, and `up` from there without the exaggeration. */
  at([e, n]: Plan, h: number, up = 0): Vec {
    return [e - this.middle[0], h * VERTICAL_SCALE + up, this.middle[1] - n];
  }

  use(hex: number, glow = 0) {
    this.b.use(hex, glow);

    return this;
  }

  /** A face whose front is on the side of `out`. */
  private face(a: Vec, b: Vec, c: Vec, d: Vec, out: Vec) {
    const behind = (k: 0 | 1 | 2) => (a[k] + b[k] + c[k] + d[k]) / 4 - out[k];
    const inside: Vec = [behind(0), behind(1), behind(2)];

    this.b.quad(inside, a, b, c, d);
  }

  /**
   * Flat ground, whatever its outline, with sides down to `foot`. `up` is how
   * far its top is over `top` without the exaggeration.
   */
  deck(
    ring: Plan[],
    top: Height,
    { foot, side, up = 0 }: { foot?: Height; side?: number; up?: number } = {},
    tone?: number
  ) {
    if (tone !== undefined) this.use(tone);
    const outline = ring.map(([e, n]) => new Vector2(e, n));
    const over = ring.map((p) => this.at(p, heightAt(top, p), up));

    for (const corners of ShapeUtils.triangulateShape(outline, [])) {
      const [a, b, c] = corners.map((i) => over[i]);

      const below: Vec = [a[0], Math.min(a[1], b[1], c[1]) - 9, a[2]];
      this.b.triangle(below, a, b, c);
    }

    if (foot === undefined) return this;

    if (side !== undefined) this.use(side);
    // Which way round it goes decides which way is out.
    const turn = Math.sign(ShapeUtils.area(outline));

    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length;
      const q = ring[j];

      this.face(
        over[i],
        over[j],
        this.at(q, heightAt(foot, q)),
        this.at(p, heightAt(foot, p)),
        [(q[1] - p[1]) * turn, 0, (q[0] - p[0]) * turn]
      );
    });

    return this;
  }

  /** The underside of a deck, `deep` m below its top. */
  soffit(ring: Plan[], top: Height, deep: number) {
    const outline = ring.map(([e, n]) => new Vector2(e, n));
    const over = ring.map((p) => this.at(p, heightAt(top, p), -deep));

    for (const corners of ShapeUtils.triangulateShape(outline, [])) {
      const [a, b, c] = corners.map((i) => over[i]);
      this.b.triangle([a[0], Math.max(a[1], b[1], c[1]) + 9, a[2]], a, b, c);
    }

    return this;
  }

  /** A deck that isn't flat, cut up where `across` passes each of `cuts`. */
  sloped(
    ring: Plan[],
    top: Height,
    across: (p: Plan) => number,
    cuts: number[]
  ) {
    let rest = ring;

    for (const cut of cuts) {
      const part = clip(rest, (p) => cut - across(p));

      if (part.length > 2) this.deck(part, top);
      rest = clip(rest, (p) => across(p) - cut);
    }

    if (rest.length > 2) this.deck(rest, top);

    return this;
  }

  /**
   * A line of one profile: each side of it runs from one of its corners to the
   * next, `across` to the right of the line and `h` up. In order round it, the
   * outside is on the left. Unless `open`, it closes and has ends.
   */
  sweep(
    path: Plan[],
    profile: readonly (readonly [across: number, h: Along, up?: number])[],
    { open = false }: { open?: boolean } = {}
  ) {
    const own = rights(path);

    const corner = (i: number, k: number) => {
      const [across, h, up = 0] = profile[k];

      return this.at(
        [path[i][0] + own[i][0] * across, path[i][1] + own[i][1] * across],
        h instanceof Function ? h(i) : h,
        up
      );
    };

    const sides = open ? profile.length - 1 : profile.length;

    for (let i = 0; i < path.length - 1; i++)
      for (let k = 0; k < sides; k++) {
        const j = (k + 1) % profile.length;

        const [a, b, c, d] = [
          corner(i, k),
          corner(i, j),
          corner(i + 1, j),
          corner(i + 1, k),
        ];

        // Left of the way from one corner to the next, across the line.
        const [dx, dy] = [profile[j][0] - profile[k][0], b[1] - a[1]];
        const long = Math.hypot(dx, dy) || 1;
        const [r, u] = [-dy / long, dx / long];
        this.face(a, b, c, d, [own[i][0] * r, u, -own[i][1] * r]);
      }

    if (open) return this;

    for (const [i, next] of [
      [0, 1],
      [path.length - 1, path.length - 2],
    ]) {
      const ring = profile.map((_, k) => corner(i, k));
      const [x, y] = [path[next][0] - path[i][0], path[next][1] - path[i][1]];
      const mid = ring[0];
      this.b.polygon([mid[0] + x, mid[1], mid[2] - y], ring);
    }

    return this;
  }

  /** A wall along a line, or a kerb, or a rail: square in section. */
  bar(
    path: Plan[],
    [left, right]: readonly [number, number],
    [low, high]: readonly [Along, Along],
    [under, over]: readonly [number, number] = [0, 0]
  ) {
    return this.sweep(path, [
      [left, low, under],
      [left, high, over],
      [right, high, over],
      [right, low, under],
    ]);
  }

  /** A square post, turned to face along the plan's `way`. */
  post(p: Plan, low: number, up: number, wide: number, way: Plan = [0, 1]) {
    const long = Math.hypot(...way);
    const [x, y] = [(way[0] / long) * (wide / 2), (way[1] / long) * (wide / 2)];

    const ring: Plan[] = [
      [p[0] + x - y, p[1] + y + x],
      [p[0] + x + y, p[1] + y - x],
      [p[0] - x + y, p[1] - y - x],
      [p[0] - x - y, p[1] - y + x],
    ];

    this.b.loft([
      ring.map((q) => this.at(q, low)),
      ring.map((q) => this.at(q, low, up)),
    ]);

    return this;
  }

  /** A straight member between two places, its width level. */
  beam(a: Vec, b: Vec, wide: number, deep = wide) {
    const axis = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(axis[0], axis[2]);
    const long = Math.hypot(flat, axis[1]);
    const side = flat ? [-axis[2] / flat, 0, axis[0] / flat] : [1, 0, 0];

    const up = [
      (axis[1] * side[2] - axis[2] * side[1]) / long,
      (axis[2] * side[0] - axis[0] * side[2]) / long,
      (axis[0] * side[1] - axis[1] * side[0]) / long,
    ];

    const corner = (p: Vec, s: number, t: number): Vec => [
      p[0] + (side[0] * s * wide + up[0] * t * deep) / 2,
      p[1] + (side[1] * s * wide + up[1] * t * deep) / 2,
      p[2] + (side[2] * s * wide + up[2] * t * deep) / 2,
    ];

    this.b.loft(
      [a, b].map((p) => [
        corner(p, -1, -1),
        corner(p, 1, -1),
        corner(p, 1, 1),
        corner(p, -1, 1),
      ])
    );

    return this;
  }

  /** A stay, thin enough for three sides. */
  cable(a: Vec, b: Vec, radius = 0.03) {
    this.b.sides = 3;
    this.b.cylinder(a, b, radius);
    this.b.sides = 8;

    return this;
  }

  /**
   * Steps up from one edge to another, both given from left to right, in
   * `count` rises. Solid down to `foot`.
   */
  steps(
    [lowLeft, lowRight]: [Plan, Plan],
    [highLeft, highRight]: [Plan, Plan],
    [low, high]: [number, number],
    count: number,
    { foot = low, nose }: { foot?: number; nose?: number } = {},
    tone = WALL
  ) {
    for (let i = 0; i < count; i++) {
      const [t, u] = [i / count, (i + 1) / count];
      const h = low + (high - low) * u;

      const ring: Plan[] = [
        between(lowLeft, highLeft, t),
        between(lowRight, highRight, t),
        between(lowRight, highRight, u),
        between(lowLeft, highLeft, u),
      ];

      this.deck(ring, h, { foot }, tone);

      if (nose === undefined) continue;

      // The strip painted along its edge.
      const deep =
        0.09 / Math.hypot(ring[3][0] - ring[0][0], ring[3][1] - ring[0][1]);

      this.deck(
        [
          ring[0],
          ring[1],
          between(ring[1], ring[2], deep),
          between(ring[0], ring[3], deep),
        ],
        h,
        { up: 0.006 },
        nose
      );
    }

    return this;
  }

  /** Posts along a line with rails between them. */
  railing(
    path: Plan[],
    h: Along,
    {
      gap = 2,
      tall = 1.05,
      rails = [0.55, 1.05],
      thick = 0.05,
    }: { gap?: number; tall?: number; rails?: number[]; thick?: number } = {}
  ) {
    const level = (i: number) => (h instanceof Function ? h(i) : h);

    for (let i = 0; i < path.length - 1; i++) {
      const [p, q] = [path[i], path[i + 1]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const count = Math.max(1, Math.round(long / gap));

      const at = (t: number, up: number) =>
        this.at(between(p, q, t), level(i) + (level(i + 1) - level(i)) * t, up);

      for (let k = i ? 1 : 0; k <= count; k++)
        this.beam(at(k / count, -0.05), at(k / count, tall), thick);

      for (const up of rails) this.beam(at(0, up), at(1, up), thick);
    }

    return this;
  }

  /** A globe that's lit at night. */
  globe([x, y, z]: Vec, radius: number) {
    this.use(0xd8d8d8, 0xffffff);
    const { b } = this;
    const sides = 6;

    const ring = (up: number): Vec[] =>
      Array.from({ length: sides }, (_, i) => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;
        const r = Math.sqrt(1 - up * up) * radius;

        return [
          x + Math.cos(angle) * r,
          y + up * radius,
          z + Math.sin(angle) * r,
        ];
      });

    b.loft([-0.95, -0.5, 0, 0.5, 0.95].map(ring));

    return this;
  }

  /** The waterfront's tall lamp posts: two bells on arms. */
  twinLamp(p: Plan, h: number, way: Plan, tall = 8) {
    const { b } = this;
    const long = Math.hypot(...way);
    b.sides = 8;
    this.use(STEEL);
    b.cylinder(this.at(p, h, -0.3), this.at(p, h, tall), 0.09);
    b.cylinder(this.at(p, h, -0.3), this.at(p, h, 2.4), 0.13);

    for (const side of [-0.75, 0.75]) {
      const q: Plan = [
        p[0] + (way[0] / long) * side,
        p[1] + (way[1] / long) * side,
      ];

      this.use(STEEL).beam(
        this.at(p, h, tall - 0.75),
        this.at(q, h, tall - 0.6),
        0.06
      );

      const ring = (r: number, up: number) =>
        Array.from({ length: 6 }, (_, i): Vec => {
          const angle = (i / 6) * Math.PI * 2;

          return this.at(
            [q[0] + Math.cos(angle) * r, q[1] + Math.sin(angle) * r],
            h,
            up
          );
        });

      this.use(0x4a4a4a);
      b.loft([ring(0.3, tall - 1.05), ring(0.1, tall - 0.55)]);
      this.use(0xd8d8d8, 0xffffff);
      b.polygon(this.at(q, h, tall), ring(0.26, tall - 1.07));
    }

    return this;
  }

  /** A rock on the ground at `h`, `size` across. */
  boulder(p: Plan, h: number, size: number, any: () => number, foot = h) {
    const sides = 5;
    const turn = any() * Math.PI;
    const long = 0.8 + 0.45 * any();
    const tall = 0.75 + 0.5 * any();

    /** `k` is how wide it is there, and `up` how high, both of its size. */
    const point = (angle: number, k: number, up: number): Vec =>
      this.at(
        [
          p[0] + Math.cos(angle) * (size / 2) * k * long,
          p[1] + (Math.sin(angle) * (size / 2) * k) / long,
        ],
        h,
        up * size * tall
      );

    const ring = (k: number, up: number) =>
      Array.from({ length: sides }, (_, i) =>
        point(
          turn + ((i + 0.7 * any()) / sides) * Math.PI * 2,
          k * (0.8 + 0.4 * any()),
          up * (0.7 + 0.6 * any())
        )
      );

    const tone = 0x66 + Math.floor(any() * 0x36);
    this.use(tone * 0x10101);
    const [low, shoulder] = [ring(1.08, -0.14), ring(0.8, 0.26)];

    // On down to what it stands on.
    for (const q of low) q[1] = Math.min(q[1], this.at(p, foot)[1]);
    // Its highest place is nowhere near the middle.
    const top = point(any() * Math.PI * 2, 0.35, 0.44 + 0.12 * any());
    const inside = this.at(p, h, -0.3 * size);
    this.b.loft([low, shoulder], { caps: false });
    shoulder.forEach((q, i) =>
      this.b.triangle(inside, q, shoulder[(i + 1) % sides], top)
    );
  }

  /**
   * Rocks tipped along a line, the sea on its left: down from `top` at the
   * line to the sea bed `wide` m out, in heaps about `size` m across. None
   * where `clear` says there's something else.
   */
  rocks(
    path: Plan[],
    {
      wide,
      top,
      size = 1.15,
      toe = 5,
      seed,
      clear,
    }: {
      wide: number;
      top: number;
      size?: number;
      /** How far past the rocks what's under them goes, m. */
      toe?: number;
      seed: number;
      clear?: (p: Plan) => boolean;
    }
  ) {
    const any = chance(seed);
    // What shows between them.
    this.use(0x474747).sweep(
      path,
      [
        [-wide - toe, UNDER - 2.6],
        [-wide - 0.6, UNDER - 0.3],
        [0.3, top - 0.25],
      ],
      { open: true }
    );

    const rows = Math.max(1, Math.round(wide / (size * 0.86)));

    for (let row = 0; row < rows; row++) {
      const t = (row + 0.5) / rows;
      const line = beside(path, -t * wide);

      for (const p of spaced(line, size * 0.98)) {
        const [e, n] = [any() - 0.5, any() - 0.5];
        const h = top + (UNDER + 0.6 - top) * t ** 1.15;
        const big = size * (0.8 + 0.65 * any());
        const at: Plan = [p[0] + e * size * 0.5, p[1] + n * size * 0.5];

        if (!clear?.(at)) this.boulder(at, h - 0.1, big, any);
      }
    }

    return this;
  }

  build() {
    return { solid: this.b.build() };
  }
}

/** Boards across a strip, from the first of its corners to the second. */
export function planks(
  s: Shore,
  ring: readonly [Plan, Plan, Plan, Plan],
  top: Height,
  any: () => number,
  wide = 0.3,
  deep = 0.02
) {
  const [a, b, c, d] = ring;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const count = Math.round(long / wide);

  const under = (p: Plan) => heightAt(top, p) - deep;
  s.deck([...ring], under, {}, 0x404040);

  for (let i = 0; i < count; i++) {
    const [t, u] = [(i + 0.03) / count, (i + 0.97) / count];
    s.deck(
      [between(a, b, t), between(a, b, u), between(d, c, u), between(d, c, t)],
      top,
      {},
      PLANKS[Math.floor(any() * PLANKS.length)]
    );
  }
}

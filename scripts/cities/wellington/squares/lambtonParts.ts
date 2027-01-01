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
import patches from "./lambtonGround.json";

// What the squares along Lambton Quay and The Terrace are put together from:
// seats, planted beds, glazed vaults, lamps and bins.
//
// lambtonGround.json has the drawn ground under each of them, every 2 m and in
// centimetres, so a wall's foot goes into it wherever it is: rows from north to
// south, each from west to east. It's the same ground
// the painted sheets lie on (../drape.ts).

export type Ground = (p: Plan) => number;

export const STEEL = 0x5c5c5c;
export const BRONZE = 0x565656;
export const KERB = 0x7e7e7e;
export const SOIL = 0x3e3e3e;
export const WOOD = 0x6a6a6a;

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

/** The highest the ground is near a place: the scene draws it with fewer
 * corners than it has, so it can be over what's measured there. */
export const over =
  (ground: Ground, lift = 0.05, near = 1.4): Ground =>
  ([e, n]) => {
    let top = ground([e, n]);

    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      top = Math.max(
        top,
        ground([e + Math.cos(angle) * near, n + Math.sin(angle) * near])
      );
    }

    return top + lift;
  };

/** Paving that lies over uneven ground, in squares `size` m across. */
export function laid(
  s: Shore,
  ring: Plan[],
  h: Ground,
  tone: number,
  size = 2
) {
  const [es, ns] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  s.use(tone);

  for (let e = Math.min(...es); e < Math.max(...es); e += size) {
    const column = clip(
      clip(ring, (p) => p[0] - e),
      (p) => e + size - p[0]
    );

    for (let n = Math.min(...ns); n < Math.max(...ns); n += size) {
      const cell = clip(
        clip(column, (p) => p[1] - n),
        (p) => n + size - p[1]
      );

      if (cell.length > 2) s.deck(cell, h);
    }
  }
}

/** A bar bent along some places, `sides` round. */
export function rod(
  s: Shore,
  path: Vec[],
  radius: number | ((i: number) => number),
  sides = 4
) {
  const rings = path.map((p, i): Vec[] => {
    const [a, b] = [
      path[Math.max(i - 1, 0)],
      path[Math.min(i + 1, path.length - 1)],
    ];

    const way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = Math.hypot(way[0], way[1], way[2]);
    const [x, y, z] = way.map((k) => k / long);
    // Any way across it that stays the same way round from ring to ring.
    const flat = Math.hypot(x, z);
    const u = flat > 0.02 ? [-z / flat, 0, x / flat] : [1, 0, 0];

    const v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];

    const r = radius instanceof Function ? radius(i) : radius;

    return Array.from({ length: sides }, (_, k): Vec => {
      const angle = ((k + 0.5) / sides) * Math.PI * 2;
      const [c, d] = [Math.cos(angle) * r, Math.sin(angle) * r];

      return [
        p[0] + u[0] * c + v[0] * d,
        p[1] + u[1] * c + v[1] * d,
        p[2] + u[2] * c + v[2] * d,
      ];
    });
  });

  s.b.loft(rings);
}

export const within = (ring: Plan[], [e, n]: Plan) =>
  ring.reduce((inside, [a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    return b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a
      ? !inside
      : inside;
  }, false);

/** Strap-leaved plants all over a bed: flax, rengarenga and the like. */
export function clumps(
  s: Shore,
  ring: Plan[],
  h: number | Ground,
  {
    gap = 0.75,
    tall = 0.55,
    seed,
    up = 0,
  }: { gap?: number; tall?: number; seed: number; up?: number }
) {
  const any = chance(seed);
  const [es, ns] = [ring.map((p) => p[0]), ring.map((p) => p[1])];

  for (let n = Math.min(...ns); n < Math.max(...ns); n += gap)
    for (let e = Math.min(...es); e < Math.max(...es); e += gap) {
      const p: Plan = [e + any() * gap, n + any() * gap];
      const [turn, size, shade] = [any() * 6, 0.7 + 0.6 * any(), any()];

      if (!within(ring, p)) continue;

      const foot = h instanceof Function ? h(p) : h;
      s.use((0x38 + Math.floor(shade * 0x1e)) * 0x10101);

      // Each leaf goes up and out, and hangs over at its end.
      for (let k = 0; k < 6; k++) {
        const angle = turn + ((k + any() * 0.6) / 6) * Math.PI * 2;
        const [x, y] = [Math.cos(angle), Math.sin(angle)];

        const at = (out: number, side: number, rise: number) =>
          s.at(
            [
              p[0] + (x * out - y * side) * size,
              p[1] + (y * out + x * side) * size,
            ],
            foot,
            up + rise * size
          );

        const [a, b] = [at(0.03, -0.035, -0.05), at(0.03, 0.035, -0.05)];
        const [c, d] = [at(0.22, 0.045, tall), at(0.22, -0.045, tall)];
        const tip = at(0.52, 0, tall * 0.74);
        const under = at(0.45, 0, 0);
        const over = at(0, 0, tall * 2);
        // Seen from above and from outside.
        s.b.quad(under, a, b, c, d);
        s.b.quad(over, a, b, c, d);
        s.b.triangle(under, d, c, tip);
      }
    }
}

/** Clipped or bushy planting: one low lump after another. */
export function shrubs(
  s: Shore,
  path: Plan[],
  h: Ground,
  {
    gap = 0.9,
    wide = 1.1,
    tall = 0.8,
    seed,
    up = 0,
  }: {
    gap?: number;
    wide?: number;
    tall?: number;
    seed: number;
    up?: number;
  }
) {
  const any = chance(seed);

  for (const p of spaced(path, gap)) {
    const turn = any() * 3;
    const size = 0.8 + 0.4 * any();
    s.use((0x3c + Math.floor(any() * 0x1a)) * 0x10101);

    const ring = (r: number, rise: number) =>
      Array.from({ length: 6 }, (_, i): Vec => {
        const angle = turn + (i / 6) * Math.PI * 2;
        const own = (r * size * wide * (0.85 + 0.3 * any())) / 2;

        return s.at(
          [p[0] + Math.cos(angle) * own, p[1] + Math.sin(angle) * own],
          h(p),
          up + rise * tall * size
        );
      });

    s.b.loft([ring(0.8, -0.1), ring(1, 0.45), ring(0.55, 1)]);
  }
}

/**
 * A wall of one level top, its foot in the ground: `up` m over the height
 * it's given, which is as the terrain's.
 */
export function wall(
  s: Shore,
  path: Plan[],
  ground: Ground,
  [left, right]: readonly [number, number],
  top: number | ((i: number) => number),
  up = 0
) {
  s.bar(path, [left, right], [(i) => ground(path[i]) - 0.3, top], [0, up]);
}

/** A bed inside a kerb or a low wall, and what grows in it. */
export function bed(
  s: Shore,
  ring: Plan[],
  ground: Ground,
  {
    thick = 0.2,
    top,
    up = 0,
    tone = KERB,
    seed,
    gap,
    tall,
  }: {
    thick?: number;
    top: number;
    up?: number;
    tone?: number;
    seed?: number;
    gap?: number;
    tall?: number;
  }
) {
  const closed = [...ring, ring[0], ring[1]];

  // Which side is in depends on which way round it goes.
  const turn = Math.sign(
    ring.reduce((sum, [a, b], i) => {
      const [c, d] = ring[(i + 1) % ring.length];

      return sum + a * d - b * c;
    }, 0)
  );

  s.use(tone);

  for (let i = 0; i < ring.length; i++) {
    const edge = [closed[i], closed[i + 1]];
    wall(s, edge, ground, turn > 0 ? [-thick, 0] : [0, thick], top, up);
  }

  s.deck(ring, top, { up: up - 0.08 }, SOIL);

  if (seed !== undefined)
    clumps(s, ring, top, { seed, gap, tall, up: up - 0.08 });
}

/** A seat of slats, with a back to the left of the way it runs or none. */
export function bench(
  s: Shore,
  [from, to]: readonly [Plan, Plan],
  h: number,
  {
    back = true,
    wide = 0.48,
    tone = WOOD,
  }: { back?: boolean; wide?: number; tone?: number } = {}
) {
  const line = [from, to];
  s.use(tone);

  for (const k of [-1, 0, 1]) {
    const [p, q] = beside(line, (k * wide) / 3);
    s.beam(s.at(p, h, 0.43), s.at(q, h, 0.43), wide / 3.6, 0.045);
  }

  if (back)
    for (const up of [0.6, 0.76]) {
      const [p, q] = beside(line, -wide / 2 - (up - 0.43) * 0.25);
      s.beam(s.at(p, h, up), s.at(q, h, up), 0.035, 0.12);
    }

  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const feet = Math.max(2, Math.round(long / 1.5));
  s.use(0x3e3e3e);

  for (let i = 0; i < feet; i++) {
    const t = (i + 0.25) / (feet - 0.5);

    const [a, b] = [0.85, -0.85].map((k) => {
      const [p, q] = beside(line, (k * wide) / 2);

      return between(p, q, t);
    });

    s.beam(s.at(a, h, -0.05), s.at(a, h, 0.42), 0.05);
    s.beam(s.at(b, h, -0.05), s.at(b, h, back ? 0.8 : 0.42), 0.05);
    s.beam(s.at(a, h, 0.39), s.at(b, h, 0.39), 0.05);
  }
}

/** A litter bin: a box on two legs. */
export function bin(s: Shore, p: Plan, h: number, way: Plan, tone = 0x707070) {
  s.use(0x444444).post(p, h - 0.05, 0.2, 0.3, way);
  s.use(tone);
  s.b.loft([0.16, 0.95].map((up) => square(s, p, h, up, 0.5, way)));
  s.use(0x484848);
  s.b.loft([0.95, 1.02].map((up) => square(s, p, h, up, 0.54, way)));
}

/** A square's corners, level, turned along `way`. */
export function square(
  s: Shore,
  p: Plan,
  h: number,
  up: number,
  wide: number,
  way: Plan,
  deep = wide
): Vec[] {
  const long = Math.hypot(...way);
  const [x, y] = [way[0] / long, way[1] / long];

  return (
    [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ] as const
  ).map(([i, j]) =>
    s.at(
      [
        p[0] + (x * i * wide - y * j * deep) / 2,
        p[1] + (y * i * wide + x * j * deep) / 2,
      ],
      h,
      up
    )
  );
}

/** A lamp on a pole, with a flat head out along `way`. */
export function lamp(s: Shore, p: Plan, h: number, way: Plan, tall = 5) {
  const long = Math.hypot(...way);

  const q: Plan = [
    p[0] + (way[0] / long) * 0.55,
    p[1] + (way[1] / long) * 0.55,
  ];

  s.use(0x505050);
  rod(s, [s.at(p, h, -0.3), s.at(p, h, 1), s.at(p, h, tall)], 0.06, 6);
  s.beam(s.at(p, h, tall - 0.05), s.at(q, h, tall), 0.05);
  s.b.loft([0.02, 0.12].map((up) => square(s, q, h, tall + up, 0.6, way, 0.3)));
  s.use(0x808080, 0xffffff);
  s.b.loft(
    [-0.02, 0.02].map((up) => square(s, q, h, tall + up, 0.5, way, 0.24))
  );
}

/** A clipped hedge, its foot in the ground and its top with it. */
export function hedge(
  s: Shore,
  path: Plan[],
  ground: Ground,
  wide: number,
  tall: number,
  tone = 0x464646
) {
  // Every 2 m, and at each corner.
  const line = path.flatMap((p, i) =>
    i ? spaced([path[i - 1], p], 2).slice(1) : [p]
  );

  const h = (i: number) => ground(line[i]);
  const half = wide / 2;

  s.use(tone).sweep(line, [
    [-half, (i) => h(i) - 0.2],
    [-half * 0.95, h, tall * 0.92],
    [-half * 0.7, h, tall],
    [half * 0.7, h, tall],
    [half * 0.95, h, tall * 0.92],
    [half, (i) => h(i) - 0.2],
  ]);
}

/** An iron fence on a low kerb. */
export function palings(
  s: Shore,
  path: Plan[],
  ground: Ground,
  {
    tall = 1,
    kerb = 0.25,
    gap = 0.24,
    tone = 0x3c3c3c,
  }: { tall?: number; kerb?: number; gap?: number; tone?: number } = {}
) {
  s.use(0x747474);
  s.bar(
    path,
    [-0.14, 0.14],
    [(i) => ground(path[i]) - 0.3, (i) => ground(path[i])],
    [0, kerb]
  );

  for (let i = 1; i < path.length; i++) {
    const [p, q] = [path[i - 1], path[i]];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const count = Math.max(1, Math.round(long / gap));
    const level = (t: number) => ground(p) + (ground(q) - ground(p)) * t;
    const at = (t: number, up: number) => s.at(between(p, q, t), level(t), up);
    s.use(tone);

    for (const up of [kerb + 0.12, tall - 0.12])
      s.beam(at(0, up), at(1, up), 0.03, 0.04);

    for (let k = 0; k <= count; k++) {
      const post = k % 10 === 0 || k === count;
      s.cable(
        at(k / count, kerb - 0.02),
        at(k / count, tall + (post ? 0.08 : 0)),
        post ? 0.035 : 0.014
      );
    }
  }
}

/** A round bollard with a dome on it. */
export function bollard(
  s: Shore,
  p: Plan,
  h: number,
  { tall = 0.95, radius = 0.1, tone = 0x3e3e3e } = {}
) {
  const ring = (r: number, up: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = (i / 8) * Math.PI * 2;

      return s.at(
        [p[0] + Math.cos(angle) * r, p[1] + Math.sin(angle) * r],
        h,
        up
      );
    });

  s.use(tone);
  s.b.loft([
    ring(radius * 1.25, -0.1),
    ring(radius * 1.25, 0.12),
    ring(radius, 0.14),
    ring(radius, tall * 0.8),
    ring(radius * 1.2, tall * 0.82),
    ring(radius * 1.2, tall * 0.9),
    ring(radius * 0.5, tall),
  ]);
}

/** A row of hoops to lock bicycles to, standing across the row. */
export function hoops(s: Shore, row: Plan[], ground: Ground, way: Plan) {
  const long = Math.hypot(...way);
  const [x, y] = [(way[0] / long) * 0.38, (way[1] / long) * 0.38];
  s.use(0x8c8c8c);

  for (const p of row) {
    const h = ground(p);

    const at = (k: number, up: number) =>
      s.at([p[0] + x * k, p[1] + y * k], h, up);

    rod(
      s,
      [
        at(-1, -0.1),
        at(-1, 0.62),
        at(-0.7, 0.8),
        at(0.7, 0.8),
        at(1, 0.62),
        at(1, -0.1),
      ],
      0.028
    );
  }
}

/** The corners of a regular shape, `sides` round, level. */
export const round = (
  s: Shore,
  p: Plan,
  h: number,
  up: number,
  radius: number,
  sides = 8,
  turn = 0
) =>
  Array.from({ length: sides }, (_, i): Vec => {
    const angle = turn + ((i + 0.5) / sides) * Math.PI * 2;

    return s.at(
      [p[0] + Math.cos(angle) * radius, p[1] + Math.sin(angle) * radius],
      h,
      up
    );
  });

/**
 * A seat of slats on two blocks of concrete that taper to the ground, as the
 * council has round Lambton Quay. It's 2 m along `way`; a `back` of 1 or -1
 * has one that faces left or right of that.
 */
export function plinth(
  s: Shore,
  p: Plan,
  h: number,
  way: Plan,
  {
    back = 0,
    long = 2,
    wide = 1,
  }: { back?: number; long?: number; wide?: number } = {}
) {
  const size = Math.hypot(...way);
  const [x, y] = [way[0] / size, way[1] / size];

  const on = (u: number, v: number): Plan => [
    p[0] + x * u - y * v,
    p[1] + y * u + x * v,
  ];

  for (const k of [-1, 1]) {
    const q = on((k * long) / 4, 0);
    const half = long / 2 - 0.015;
    s.use(0x545454);
    s.b.loft([
      square(s, q, h, -0.12, half - 0.16, way, wide - 0.3),
      square(s, q, h, 0.4, half, way, wide),
    ]);
  }

  const slats = Math.round(wide / 0.14);

  for (let i = 0; i < slats; i++) {
    const v = ((i + 0.5) / slats - 0.5) * wide;
    s.use(i === 1 ? 0x4c4c4c : 0x686868);
    s.beam(
      s.at(on(-long / 2, v), h, 0.455),
      s.at(on(long / 2, v), h, 0.455),
      wide / slats - 0.025,
      0.08
    );
  }

  if (!back) return;

  s.use(0x686868);

  for (const up of [0.66, 0.8, 0.94]) {
    const v = -back * (0.02 + (up - 0.5) * 0.25);
    s.beam(s.at(on(-0.55, v), h, up), s.at(on(0.55, v), h, up), 0.05, 0.11);
  }

  s.use(0x404040);

  for (const u of [-0.35, 0.35])
    s.beam(
      s.at(on(u, 0.04 * back), h, 0.45),
      s.at(on(u, -0.16 * back), h, 0.98),
      0.06,
      0.03
    );
}

/** A café's table and four chairs under an umbrella. */
export function cafe(s: Shore, p: Plan, h: number, radius = 1.3) {
  const ring = (r: number, up: number) => round(s, p, h, up, r, 8);
  s.use(0x444444);
  rod(s, [s.at(p, h, -0.05), s.at(p, h, 1.4), s.at(p, h, 2.7)], 0.025);
  s.use(0x3c3c3c);
  s.b.loft([ring(radius, 2.12), ring(radius, 2.24), ring(0.06, 2.72)]);
  s.use(0x6a6a6a);
  s.b.loft([ring(0.42, 0.71), ring(0.42, 0.74)]);

  for (let i = 0; i < 4; i++) {
    const angle = 0.5 + (i * Math.PI) / 2;
    const way: Plan = [Math.cos(angle), Math.sin(angle)];
    const q: Plan = [p[0] + way[0] * 0.72, p[1] + way[1] * 0.72];
    s.use(0x8a8a8a);
    s.b.loft([0.42, 0.46].map((up) => square(s, q, h, up, 0.42, way)));
    const [a, b, c, d] = square(s, q, h, 0, 0.4, way);

    for (const [foot, tall] of [
      [a, 0.82],
      [b, 0.82],
      [c, 0.42],
      [d, 0.42],
    ] as const)
      s.cable(foot, [foot[0], foot[1] + tall * 1.15, foot[2]], 0.014);

    s.beam([a[0], a[1] + 0.82, a[2]], [b[0], b[1] + 0.82, b[2]], 0.025, 0.2);
  }
}

/** Steps of brick under dark treads, from one edge up to another. */
export function flight(
  s: Shore,
  low: [Plan, Plan],
  top: [Plan, Plan],
  [from, to]: [number, number],
  count: number,
  [riser, tread]: readonly [number, number] = [0x6c6c6c, 0x525252]
) {
  for (let i = 0; i < count; i++) {
    const [t, u] = [i / count, (i + 1) / count];
    const h = from + (to - from) * u;

    const ring = [
      between(low[0], top[0], t),
      between(low[1], top[1], t),
      between(low[1], top[1], u),
      between(low[0], top[0], u),
    ];

    s.deck(ring, h, { foot: h - 0.6, side: riser }, tread);
  }
}

/** A handrail on a few posts, straight up a flight. */
export function handrail(
  s: Shore,
  from: Plan,
  to: Plan,
  [low, top]: [number, number]
) {
  s.use(0x9a9a9a);
  rod(
    s,
    [0, 0.5, 1].map((t) =>
      s.at(between(from, to, t), low + (top - low) * t, 0.95)
    ),
    0.028,
    6
  );

  for (const t of [0.02, 0.34, 0.66, 0.98]) {
    const p = between(from, to, t);
    const h = low + (top - low) * t;
    s.cable(s.at(p, h, -0.1), s.at(p, h, 0.95), 0.022);
  }
}

/** Some things written out where they're used, and what kind they are. */
export const list = <T>(...items: T[]) => items;

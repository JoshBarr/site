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

// What the squares round Cuba Street are put together from: kerbs and paving
// that follow the drawn ground, seats, planters, cabbage trees and lamps. Each
// takes the Shore it's built with, and the ground it stands on.

export type Ground = (p: Plan) => number;

/** The grid the terrain's drawn on close up, m. */
const GRID = 2;

/** A place's ground off ./cubaGround.json. */
interface Levels {
  west: number;
  north: number;
  step: number;
  rows: number[][];
}

/**
 * What's underfoot, off a table of it: cm above the sea, each row a step south
 * of the one before, from this corner. It's the terrain, or a footpath's top
 * where there's one over it.
 */
export function drawn({ west, north, step, rows }: Levels): Ground {
  const at = (i: number, j: number) => {
    const row = rows[Math.min(Math.max(j, 0), rows.length - 1)];

    return row[Math.min(Math.max(i, 0), row.length - 1)] / 100;
  };

  return ([e, n]) => {
    const [x, y] = [(e - west) / step, (north - n) / step];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j];

    return (
      (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) +
      (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
    );
  };
}

/** Flat paving over ground that isn't: cut up where the ground's grid bends. */
export function laid(
  s: Shore,
  ring: Plan[],
  ground: Ground,
  { up = 0.1, foot }: { up?: number; foot?: number } = {}
) {
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const from = (v: number[]) => Math.floor(Math.min(...v) / GRID) * GRID;

  for (let x = from(e); x < Math.max(...e); x += GRID)
    for (let y = from(n); y < Math.max(...n); y += GRID) {
      const part = [
        (p: Plan) => p[0] - x,
        (p: Plan) => x + GRID - p[0],
        (p: Plan) => p[1] - y,
        (p: Plan) => y + GRID - p[1],
      ].reduce(clip, ring);

      if (part.length > 2) s.deck(part, ground, { up });
    }

  if (foot === undefined) return;
  const edge = [...ring, ring[0]];

  for (let i = 0; i < ring.length; i++) {
    const side = spaced([edge[i], edge[i + 1]], GRID);
    s.sweep(
      side,
      [
        [0, (k) => ground(side[k]), up],
        [0, (k) => ground(side[k]), foot],
      ],
      { open: true }
    );
  }
}

/** A kerb or low wall on the ground along a line, `tall` m over it. */
export function kerb(
  s: Shore,
  path: Plan[],
  ground: Ground,
  {
    wide = [-0.15, 0.15],
    tall = 0.14,
    sunk = 0.2,
  }: { wide?: [number, number]; tall?: number; sunk?: number } = {}
) {
  const line = path
    .slice(1)
    .flatMap((q, i) => spaced([path[i], q], GRID).slice(i ? 1 : 0));

  const h = (i: number) => ground(line[i]);
  s.bar(line, wide, [h, h], [-sunk, tall]);
}

/** A ring a distance inside another, which goes round either way. */
export function inset(ring: Plan[], by: number): Plan[] {
  const turn = ring.reduce((sum, [e, n], i) => {
    const [x, y] = ring[(i + 1) % ring.length];

    return sum + e * y - x * n;
  }, 0);

  const round = [ring.at(-1)!, ...ring, ring[0]];

  return beside(round, turn > 0 ? -by : by).slice(1, -1);
}

/**
 * Square tiles, each half light and half dark across a corner: laid over
 * `ring`, which must be convex, in squares `size` m across turned from east.
 */
export function triangleTiles(
  s: Shore,
  ring: Plan[],
  ground: Ground,
  {
    size,
    turn,
    tones,
    up,
    seed,
    except = [],
  }: {
    size: number;
    turn: number;
    tones: number[];
    up: number;
    seed: number;
    /** None where their middles are in this. */
    except?: Plan[];
  }
) {
  const any = chance(seed);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [e, n] = ring[0];
  const reach = Math.max(...ring.map(([x, y]) => Math.hypot(x - e, y - n)));
  const count = Math.ceil(reach / size);

  const turns = Math.sign(
    ring.reduce((sum, [a, b], i) => {
      const [c, d] = ring[(i + 1) % ring.length];

      return sum + a * d - c * b;
    }, 0)
  );

  const sides = ring.map(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    return ([x, y]: Plan) => turns * ((c - a) * (y - b) - (d - b) * (x - a));
  });

  for (let i = -count; i < count; i++)
    for (let j = -count; j < count; j++) {
      const corner = (a: number, b: number): Plan => [
        e + ((i + a) * cos - (j + b) * sin) * size,
        n + ((i + a) * sin + (j + b) * cos) * size,
      ];

      const half: Plan[] =
        (i + j) % 2
          ? [corner(0, 0), corner(1, 0), corner(0, 1)]
          : [corner(0, 0), corner(1, 0), corner(1, 1)];

      const part = sides.reduce(clip, half);

      if (part.length < 3 || within(between(half[1], half[2], 0.5), except))
        continue;
      s.deck(part, ground, { up }, tones[Math.floor(any() * tones.length)]);
    }
}

/** A bench's slats on two or more feet, its back to the right of the line. */
export function bench(
  s: Shore,
  [from, to]: [Plan, Plan],
  ground: Ground,
  {
    wide = 0.5,
    back = false,
    tone = 0x7a7a7a,
    feet = 0x3a3a3a,
    up = 0,
  }: {
    wide?: number;
    back?: boolean;
    tone?: number;
    feet?: number;
    /** Of what it stands on, over the ground. */
    up?: number;
  } = {}
) {
  const h = Math.max(ground(from), ground(to));
  const way: Plan = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(...way);
  const count = Math.max(2, Math.round(long / 1.6));
  const slats = Math.max(2, Math.round(wide / 0.16));
  s.use(tone);

  for (let i = 0; i < slats; i++) {
    const off = ((i + 0.5) / slats - 0.5) * wide;
    const [a, b] = beside([from, to], off);
    s.beam(s.at(a, h, up + 0.43), s.at(b, h, up + 0.43), 0.12, 0.05);
  }

  if (back)
    for (const high of [0.62, 0.8]) {
      const [a, b] = beside([from, to], wide / 2 + 0.05);
      s.beam(s.at(a, h, up + high), s.at(b, h, up + high), 0.04, 0.12);
    }

  s.use(feet);

  for (let i = 0; i < count; i++) {
    const t = 0.08 + (0.84 * i) / (count - 1);
    const p = between(from, to, t);

    const [a, b] = [-wide * 0.42, wide * 0.42].map((off): Plan => [
      p[0] + (way[1] / long) * off,
      p[1] - (way[0] / long) * off,
    ]);

    s.beam(s.at(a, h, up + 0.37), s.at(b, h, up + 0.37), 0.07);

    for (const q of [a, b])
      s.beam(s.at(q, ground(q), up - 0.15), s.at(q, h, up + 0.37), 0.06);

    if (back) s.beam(s.at(b, h, up + 0.37), s.at(b, h, up + 0.84), 0.05);
  }
}

/** Long leaves from one place, as flax and tussock grow: two faces each. */
export function tuft(
  s: Shore,
  p: Plan,
  h: number,
  {
    tall,
    wide = tall * 0.85,
    leaves = 16,
    tone = 0x4c4c4c,
    up = 0,
  }: {
    tall: number;
    wide?: number;
    leaves?: number;
    tone?: number;
    up?: number;
  },
  any: () => number
) {
  for (let i = 0; i < leaves; i++) {
    const angle = ((i + any()) / leaves) * Math.PI * 2;
    const out = wide * (0.45 + 0.55 * any());
    const top = tall * (0.6 + 0.4 * any());
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    const thick = 0.014 + tall * 0.022;

    const at = (d: number, side: number, lift: number) =>
      s.at([p[0] + x * d - y * side, p[1] + y * d + x * side], h, up + lift);

    const own = tone + Math.round((any() - 0.5) * 20) * 0x10101;
    s.use(own);

    const mid = [
      at(out * 0.5, thick, top * 0.86),
      at(out * 0.5, -thick, top * 0.86),
    ];

    const foot = at(0, 0, -0.05);
    const tip = at(out, 0, top * 0.72);
    const over = at(out * 0.5, 0, top * 2);
    const under = at(out * 0.5, 0, -top);
    s.b.triangle(under, foot, mid[0], mid[1]);
    s.b.triangle(over, tip, mid[0], mid[1]);
  }
}

/** A clipped or rounded shrub, `wide` m across. */
export function bush(
  s: Shore,
  p: Plan,
  h: number,
  {
    wide,
    tall,
    tone = 0x4a4a4a,
    up = 0,
  }: { wide: number; tall: number; tone?: number; up?: number },
  any: () => number
) {
  const sides = 6;
  const turn = any() * 2;

  const ring = (k: number, lift: number) =>
    Array.from({ length: sides }, (_, i): Vec => {
      const angle = turn + (i / sides) * Math.PI * 2;
      const r = (wide / 2) * k * (0.82 + 0.36 * any());

      return s.at(
        [p[0] + Math.cos(angle) * r, p[1] + Math.sin(angle) * r],
        h,
        up + tall * lift * (0.9 + 0.2 * any())
      );
    });

  const own = tone + Math.round((any() - 0.5) * 16) * 0x10101;
  s.use(own - 0x0c0c0c);
  s.b.loft([ring(0.6, -0.05), ring(0.78, 0.42), ring(0.38, 0.78)]);

  // Leaves that stick out of it, or it would look like a rock.
  const middle = s.at(p, h, up + tall * 0.3);

  for (let i = 0; i < 44; i++) {
    const angle = i * 2.4 + any();
    const rise = Math.asin(1.2 * any() - 0.25);

    const [x, y, z] = [
      Math.cos(angle) * Math.cos(rise),
      Math.sin(rise),
      Math.sin(angle) * Math.cos(rise),
    ];

    const size = 0.07 + wide * 0.085;

    const at = (k: number, side: number, lift: number): Vec => [
      middle[0] + ((x * wide) / 2) * k - Math.sin(angle) * side * size,
      middle[1] + y * tall * 0.68 * k + lift * size,
      middle[2] + ((z * wide) / 2) * k + Math.cos(angle) * side * size,
    ];

    s.use(own + Math.round(any() * 26 - 4) * 0x10101);
    s.b.triangle(
      middle,
      at(0.72, -1, 0.5),
      at(0.72, 1, 0.5),
      at(1.08 + 0.16 * any(), (any() - 0.5) * 0.8, 0.9 - 1.5 * any())
    );
  }
}

/** Planting over a bed: shrubs and tussocks about `gap` m apart. */
export function planting(
  s: Shore,
  ring: Plan[],
  ground: Ground,
  {
    gap,
    tall,
    up = 0,
    seed,
    tone = 0x4c4c4c,
    bushes = 0.5,
  }: {
    gap: number;
    tall: number;
    up?: number;
    seed: number;
    tone?: number;
    /** The share that are bushes, and not long leaves. */
    bushes?: number;
  }
) {
  const any = chance(seed);
  const inside = inset(ring, gap * 0.3);
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];

  for (let x = Math.min(...e) + gap / 2; x < Math.max(...e); x += gap)
    for (let y = Math.min(...n) + gap / 2; y < Math.max(...n); y += gap) {
      const p: Plan = [
        x + (any() - 0.5) * gap * 0.6,
        y + (any() - 0.5) * gap * 0.6,
      ];

      const size = 0.75 + 0.55 * any();
      const kind = any();

      if (!within(p, inside)) continue;

      if (kind < bushes)
        bush(
          s,
          p,
          ground(p),
          { wide: gap * 1.25 * size, tall: tall * size, up, tone },
          any
        );
      else tuft(s, p, ground(p), { tall: tall * size * 1.2, up, tone }, any);
    }
}

/** Whether a place is inside a ring. */
export function within([e, n]: Plan, ring: Plan[]) {
  let inside = false;

  ring.forEach(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    if (b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a)
      inside = !inside;
  });

  return inside;
}

/** A box of planting on the ground, its walls `tall` over it. */
export function planter(
  s: Shore,
  ring: Plan[],
  ground: Ground,
  {
    tall,
    wall = 0.1,
    tone,
    soil = 0x3c3c3c,
    plants,
    seed = 3,
    gap = 0.7,
    bushes,
    sunk = 0.2,
  }: {
    tall: number;
    wall?: number;
    tone: number;
    soil?: number;
    /** How tall what's in it is, m. */
    plants?: number;
    seed?: number;
    gap?: number;
    bushes?: number;
    sunk?: number;
  }
) {
  const h = Math.max(...ring.map(ground));
  const low = Math.min(...ring.map(ground));
  const inner = inset(ring, wall);
  s.use(tone);

  ring.forEach((p, i) => {
    const j = (i + 1) % ring.length;
    const [q, a, b] = [ring[j], inner[i], inner[j]];
    const middle = between(between(p, q, 0.5), between(a, b, 0.5), 0.5);
    const inside = s.at(middle, h, tall / 2);
    // Its outside, its rim, and the inside down to the soil.
    s.b.quad(
      inside,
      s.at(p, low, -sunk),
      s.at(q, low, -sunk),
      s.at(q, h, tall),
      s.at(p, h, tall)
    );
    s.b.quad(
      inside,
      s.at(p, h, tall),
      s.at(q, h, tall),
      s.at(b, h, tall),
      s.at(a, h, tall)
    );
    s.b.quad(
      inside,
      s.at(a, h, tall),
      s.at(b, h, tall),
      s.at(b, h, tall - 0.12),
      s.at(a, h, tall - 0.12)
    );
  });

  s.deck(inner, h, { up: tall - 0.07 }, soil);

  if (plants)
    planting(s, inner, () => h, {
      gap,
      tall: plants,
      up: tall - 0.08,
      seed,
      bushes,
    });
}

/** A cabbage tree: a bare trunk that forks, with a head of blades on each. */
export function cabbageTree(
  s: Shore,
  p: Plan,
  h: number,
  tall: number,
  any: () => number,
  { heads = 3, up = 0 }: { heads?: number; up?: number } = {}
) {
  const { b } = s;
  const fork = tall * (heads > 1 ? 0.55 : 0.8);
  const lean: Plan = [(any() - 0.5) * 0.5, (any() - 0.5) * 0.5];

  const along = (t: number): Plan => [
    p[0] + lean[0] * t ** 1.5,
    p[1] + lean[1] * t ** 1.5,
  ];

  b.sides = 5;
  s.use(0x6a6a6a);
  b.cylinder(s.at(p, h, up - 0.2), s.at(along(0.5), h, up + fork / 2), 0.13);
  b.cylinder(
    s.at(along(0.5), h, up + fork / 2),
    s.at(along(1), h, up + fork),
    0.1
  );

  for (let k = 0; k < heads; k++) {
    const angle = ((k + 0.5 * any()) / heads) * Math.PI * 2;
    const out = heads > 1 ? tall * (0.09 + 0.07 * any()) : 0.05;

    const top: Plan = [
      along(1)[0] + Math.cos(angle) * out,
      along(1)[1] + Math.sin(angle) * out,
    ];

    const high = up + tall * (0.76 + 0.14 * any());
    b.sides = 4;
    s.use(0x646464);
    b.cylinder(s.at(along(1), h, up + fork - 0.05), s.at(top, h, high), 0.07);

    // The blades: some up, most out, and the old ones hanging.
    const middle = s.at(top, h, high);
    const long = Math.min(1.05, tall * 0.23);

    for (let i = 0; i < 34; i++) {
      const turn = i * 2.4 + any();
      const pitch = 1.35 - (i / 33) * 2.2;
      const [x, z] = [Math.cos(turn), Math.sin(turn)];
      const reach = long * (0.8 + 0.3 * any());
      const wide = 0.075;

      const at = (d: number, side: number, drop: number): Vec => [
        middle[0] + x * Math.cos(pitch) * d - z * side,
        middle[1] + Math.sin(pitch) * d - drop,
        middle[2] + z * Math.cos(pitch) * d + x * side,
      ];

      s.use((0x46 + Math.floor(any() * 0x1e)) * 0x10101);
      const knee = [at(reach * 0.55, wide, 0), at(reach * 0.55, -wide, 0)];
      const over: Vec = [middle[0], middle[1] - 3, middle[2]];
      b.triangle(over, at(0, 0, 0), knee[0], knee[1]);
      b.triangle(over, at(reach, 0, reach * 0.16), knee[0], knee[1]);
    }
  }

  b.sides = 8;
}

/** A bin: a steel box with a dark slot. */
export function bin(
  s: Shore,
  p: Plan,
  ground: Ground,
  way: Plan,
  { tall = 1.25, wide = 0.62, tone = 0x707070, up = 0 } = {}
) {
  const h = ground(p);
  s.use(tone).post(p, h - 0.1, tall + up, wide, way);
  s.use(0x2c2c2c).post(p, h, tall + up - 0.16, wide + 0.02, way);
  s.use(tone).post(p, h, tall + up - 0.3, wide + 0.04, way);
}

/** A bollard. */
export function bollard(
  s: Shore,
  p: Plan,
  ground: Ground,
  { tall = 0.9, thick = 0.07, tone = 0x3c3c3c, up = 0 } = {}
) {
  const h = ground(p);
  s.b.sides = 6;
  s.use(tone);
  s.b.cylinder(s.at(p, h, up - 0.2), s.at(p, h, up + tall), thick);
  s.b.sides = 8;
}

/** Hoops to lock bikes to, `count` of them square to the line. */
export function bikeStands(
  s: Shore,
  [from, to]: [Plan, Plan],
  ground: Ground,
  count: number,
  { tone = 0x8a8a8a, up = 0 } = {}
) {
  const way: Plan = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(...way);
  s.use(tone);

  for (let i = 0; i < count; i++) {
    const p = between(from, to, count > 1 ? i / (count - 1) : 0.5);
    const h = ground(p);

    const at = (off: number, lift: number) =>
      s.at(
        [p[0] + (way[1] / long) * off, p[1] - (way[0] / long) * off],
        h,
        up + lift
      );

    s.beam(at(-0.4, -0.1), at(-0.4, 0.8), 0.05);
    s.beam(at(0.4, -0.1), at(0.4, 0.8), 0.05);
    s.beam(at(-0.43, 0.8), at(0.43, 0.8), 0.05);
  }
}

/** Rough stones on the outside of a wall, from one corner to the next. */
function stones(
  s: Shore,
  [p, q]: [Plan, Plan],
  [low, high]: [number, number],
  h: number,
  tone: number,
  any: () => number
) {
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [x, y] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
  const rows = Math.max(1, Math.round((high - low) / 0.26));

  for (let row = 0; row < rows; row++) {
    const [a, b] = [row, row + 1].map(
      (k) => low + ((high - low) * k) / rows + 0.02
    );

    for (let d = 0.05 + 0.2 * any(); d < long - 0.2;) {
      const wide = Math.min(0.28 + 0.34 * any(), long - d);
      const out = 0.02 + 0.03 * any();

      const at = (along: number, up: number): Vec =>
        s.at([p[0] + x * along + y * out, p[1] + y * along - x * out], h, up);

      const [j, k] = [any() * 0.06, any() * 0.06];
      s.use((tone + Math.floor((any() - 0.4) * 34)) * 0x10101);
      s.b.quad(
        s.at([p[0] + x * d - y, p[1] + y * d + x], h, a),
        at(d + j, a),
        at(d + wide - 0.05, a + k * 0.5),
        at(d + wide - 0.05 - k, b - 0.05),
        at(d + k, b - 0.05 - j * 0.5)
      );
      d += wide;
    }
  }
}

/** A raised bed in walls of rubble, as Cuba Mall's are. */
export function stoneBed(
  s: Shore,
  ring: Plan[],
  ground: Ground,
  {
    tall = 0.45,
    seed,
    plants = 0.5,
    gap = 0.55,
    bushes = 0.35,
  }: {
    tall?: number;
    seed: number;
    plants?: number;
    gap?: number;
    bushes?: number;
  }
) {
  planter(s, ring, ground, {
    tall,
    wall: 0.28,
    tone: 0x6c6c6c,
    plants,
    seed,
    gap,
    bushes,
  });

  const any = chance(seed + 1);
  const low = Math.min(...ring.map(ground));

  const turn = Math.sign(
    ring.reduce((sum, [a, b], i) => {
      const [c, d] = ring[(i + 1) % ring.length];

      return sum + a * d - c * b;
    }, 0)
  );

  // The outside is on the right of a line that goes round to the left.
  const round = turn > 0 ? ring : ring.toReversed();
  const h = Math.max(...ring.map(ground));
  round.forEach((p, i) =>
    stones(
      s,
      [p, round[(i + 1) % round.length]],
      [(low - h) * 1.15 - 0.02, tall],
      h,
      0x6a,
      any
    )
  );
}

/** One of Cuba Street's lamps: a column with a broad round hat. */
export function hatLamp(s: Shore, p: Plan, h: number, tall = 4.2) {
  const { b } = s;
  b.sides = 6;
  s.use(0x4a4a4a);
  b.cylinder(s.at(p, h, -0.3), s.at(p, h, 1.1), 0.11);
  b.cylinder(s.at(p, h, 1.1), s.at(p, h, tall), 0.065);

  const ring = (r: number, up: number): Vec[] =>
    Array.from({ length: 8 }, (_, i) =>
      s.at(
        [
          p[0] + Math.cos((i * Math.PI) / 4) * r,
          p[1] + Math.sin((i * Math.PI) / 4) * r,
        ],
        h,
        up
      )
    );

  s.use(0x808080, 0xffffff);
  b.loft([ring(0.1, tall), ring(0.16, tall + 0.3)]);
  s.use(0x5c5c5c);
  b.loft([
    ring(0.5, tall + 0.3),
    ring(0.44, tall + 0.36),
    ring(0.08, tall + 0.62),
  ]);
  b.sides = 8;
}

/** A plain column with a flat lamp on top of it. */
export function postLamp(s: Shore, p: Plan, h: number, way: Plan, tall = 4.2) {
  const long = Math.hypot(...way);
  s.b.sides = 6;
  s.use(0x5a5a5a);
  s.b.cylinder(s.at(p, h, -0.3), s.at(p, h, tall), 0.06);
  s.b.sides = 8;

  const end: Plan = [
    p[0] + (way[0] / long) * 0.6,
    p[1] + (way[1] / long) * 0.6,
  ];

  s.beam(s.at(p, h, tall + 0.02), s.at(end, h, tall + 0.06), 0.22, 0.07);
  s.use(0x808080, 0xffffff).beam(
    s.at(between(p, end, 0.35), h, tall - 0.02),
    s.at(between(p, end, 0.95), h, tall + 0.015),
    0.16,
    0.02
  );
}

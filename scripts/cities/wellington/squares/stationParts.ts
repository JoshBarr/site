import { ShapeUtils, Vector2 } from "three";

import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import type { Panes } from "../civic/quayParts";
import {
  beside,
  between,
  chance,
  clip,
  type Shore,
  spaced,
} from "../monuments/shore";
import patches from "./stationGround.json";

// What the places round the railway station are put together from: paving and
// kerbs on the drawn ground, planting, the glass roofs over the footpaths, the
// white shells on the street corners, seats, poles and stands.
//
// stationGround.json is what's drawn there, in centimetres above the sea every
// 2 m, rows from north to south: the baked terrain, or the footpath or road
// over it, as ../street/settle.ts finds them.

type Ground = (p: Plan) => number;

/** Takes a list of places as what they are, and not as any numbers. */
export const places = (...list: Plan[]) => list;

/** The grid the terrain's drawn on, m. */
const GRID = 2;

/** Dark steel, as the walks' posts and the seats' ends are. */
export const IRON = 0x464646;
export const EDGE = 0x868686;
const SOIL = 0x404040;
export const BRICK = 0x666666;

const ROOF_GLASS = { tone: 0.34, day: 0.34, night: 0.16, mesh: 0 };
const SCREEN = { tone: 0.3, day: 0.22, night: 0.2, mesh: 0 };

/** What's seen underfoot at a place, m: the ground, a footpath or a road. */
export function ground([e, n]: Plan) {
  const patch =
    Object.values(patches).find(
      ({ west, north, rows }) =>
        e >= west &&
        n <= north &&
        e < west + GRID * (rows[0].length - 1) &&
        n > north - GRID * (rows.length - 1)
    ) ?? patches.square;

  const { west, north, rows } = patch;
  const u = Math.min(Math.max((e - west) / GRID, 0), rows[0].length - 1.001);
  const v = Math.min(Math.max((north - n) / GRID, 0), rows.length - 1.001);
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [s, t] = [u - i, v - j];

  const [[a, b], [c, d]] = [
    rows[j].slice(i, i + 2),
    rows[j + 1].slice(i, i + 2),
  ];

  // Two triangles to a square, so that what's laid over what stays over it.
  return s + t < 1
    ? (a + (b - a) * s + (c - a) * t) / 100
    : (d + (c - d) * (1 - s) + (b - d) * (1 - t)) / 100;
}

/** Whether a place is inside an outline. */
export function inside(ring: Plan[], [e, n]: Plan) {
  let own = false;

  ring.forEach(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    if (b > n !== d > n && e < ((c - a) * (n - b)) / (d - b) + a) own = !own;
  });

  return own;
}

export function middleOf(ring: Plan[]): Plan {
  const sum = ring.reduce(([a, b], [e, n]) => [a + e, b + n], [0, 0]);

  return [sum[0] / ring.length, sum[1] / ring.length];
}

/** An outline drawn in or out from its middle. */
export const scaled = (ring: Plan[], k: number, middle = middleOf(ring)) =>
  ring.map((p) => between(middle, p, k));

/** A circle, or an oval turned `turn` radians from east. */
/** An outline as a cut in the council's blocks is given, a little over size. */
export const cut = (ring: Plan[], [e, n]: Plan, k = 1.06) =>
  scaled(ring, k).map(([a, b]) => [a - e, n - b] as const);

export const round = (
  [e, n]: Plan,
  long: number,
  count = 12,
  wide = long,
  turn = 0
): Plan[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const [x, y] = [Math.cos(angle) * long, Math.sin(angle) * wide];

    return [
      e + x * Math.cos(turn) - y * Math.sin(turn),
      n + x * Math.sin(turn) + y * Math.cos(turn),
    ];
  });

/** Paving `up` m over ground that isn't flat: cut where the ground bends. */
export function laid(s: Shore, ring: Plan[], up: number, on = ground) {
  const outline = ring.map(([e, n]) => new Vector2(e, n));

  // An outline that turns in on itself can't be cut along a line, so its
  // triangles are.
  for (const corners of ShapeUtils.triangulateShape(outline, [])) {
    const own = corners.map((i) => ring[i]);
    const [e, n] = [0, 1].map((k) => own.map((p) => p[k]));
    const from = (v: number[]) => Math.floor(Math.min(...v) / GRID) * GRID;

    for (let x = from(e); x < Math.max(...e); x += GRID)
      for (let y = from(n); y < Math.max(...n); y += GRID)
        for (const half of [-1, 1]) {
          const fold = (p: Plan) => (p[0] - x - p[1] + y) * half;

          const part = [
            (p: Plan) => p[0] - x,
            (p: Plan) => x + GRID - p[0],
            (p: Plan) => p[1] - y,
            (p: Plan) => y + GRID - p[1],
            fold,
          ].reduce(clip, own);

          if (part.length > 2) s.deck(part, on, { up });
        }
  }

  return s;
}

/** A kerb or a low wall along the ground, `tall` m over it. */
export function edging(
  s: Shore,
  path: Plan[],
  {
    wide = [-0.1, 0.1],
    tall = 0.14,
    sunk = 0.25,
    on = ground,
  }: {
    wide?: [number, number];
    tall?: number;
    sunk?: number;
    on?: Ground;
  } = {}
) {
  const line = path
    .slice(1)
    .flatMap((q, i) => spaced([path[i], q], GRID).slice(i ? 1 : 0));

  const h = (i: number) => on(line[i]);

  return s.bar(line, wide, [h, h], [-sunk, tall]);
}

/** One low bush: five-sided, widest under its middle. */
export function bush(
  s: Shore,
  p: Plan,
  h: number,
  [wide, tall]: [number, number],
  any: () => number
) {
  const turn = any() * 6;

  const ring = (k: number, up: number) =>
    Array.from({ length: 5 }, (_, i): Vec => {
      const angle = turn + (i / 5) * Math.PI * 2;
      const r = (wide / 2) * k * (0.8 + 0.4 * any());

      return s.at(
        [p[0] + Math.cos(angle) * r, p[1] + Math.sin(angle) * r],
        h,
        up * tall
      );
    });

  s.use((0x30 + Math.floor(any() * 0x12)) * 0x10101);
  const [foot, belly] = [ring(0.7, -0.5), ring(1, 0.45)];
  const top = s.at(p, h, tall * (0.85 + 0.3 * any()));
  const middle = s.at(p, h, tall * 0.2);
  s.b.loft([foot, belly], { caps: false });
  belly.forEach((q, i) =>
    s.b.triangle(middle, q, belly[(i + 1) % belly.length], top)
  );
}

/** A planted bed: soil `up` m over the ground, and bushes all over it. */
export function planting(
  s: Shore,
  ring: Plan[],
  {
    up = 0.25,
    size = 0.8,
    tall = 0.4,
    seed,
    on = ground,
  }: {
    up?: number;
    size?: number;
    tall?: number;
    seed: number;
    on?: Ground;
  }
) {
  const any = chance(seed);
  laid(s.use(SOIL), ring, up, on);
  const inner = scaled(ring, 0.94);
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];

  for (let x = Math.min(...e); x < Math.max(...e); x += size)
    for (let y = Math.min(...n); y < Math.max(...n); y += size) {
      const p: Plan = [x + any() * size * 0.7, y + any() * size * 0.7];
      const own = 0.75 + 0.6 * any();

      if (inside(inner, p))
        bush(s, p, on(p), [size * 1.35 * own, up + tall * own], any);
    }
}

/** A park seat with a back: dark slats between iron ends. */
export function bench(
  s: Shore,
  middle: Plan,
  facing: Plan,
  { long = 1.9, back = true, up = 0, tone = 0x5c5c5c, on = ground } = {}
) {
  const size = Math.hypot(...facing);
  const [x, y] = [facing[0] / size, facing[1] / size];
  const h = on(middle);

  const at = (along: number, out: number, rise: number) =>
    s.at(
      [middle[0] - y * along + x * out, middle[1] + x * along + y * out],
      h,
      up + rise
    );

  const [a, b] = [-long / 2, long / 2];
  s.use(tone);

  for (const out of [-0.16, 0.02, 0.2])
    s.beam(at(a, out, 0.44), at(b, out, 0.44), 0.15, 0.04);

  if (back)
    for (const rise of [0.62, 0.8])
      s.beam(
        at(a, -0.24 - rise * 0.06, rise),
        at(b, -0.24 - rise * 0.06, rise),
        0.03,
        0.12
      );

  s.use(0x383838);

  for (const end of [a + 0.15, b - 0.15]) {
    s.beam(at(end, 0.24, 0), at(end, 0.18, 0.43), 0.06);
    s.beam(at(end, -0.28, 0), at(end, -0.2, 0.43), 0.06);

    if (back) s.beam(at(end, -0.2, 0.42), at(end, -0.3, 0.9), 0.05);
  }
}

/** A round litter bin, fluted. */
export function bin(s: Shore, p: Plan, up = 0) {
  const ring = (r: number, rise: number) =>
    round(p, r, 9).map((q) => s.at(q, ground(p), up + rise));

  s.use(0x4a4a4a);
  s.b.loft([ring(0.27, -0.1), ring(0.3, 0.8)]);
  s.use(0x5e5e5e);
  s.b.loft([ring(0.33, 0.78), ring(0.33, 0.9)]);
}

/** A bar bent along some places, `sides` round. */
export function rod(
  s: Shore,
  path: Vec[],
  radius: number | ((i: number) => number),
  sides = 5
) {
  const rings = path.map((p, i): Vec[] => {
    const [a, b] = [
      path[Math.max(i - 1, 0)],
      path[Math.min(i + 1, path.length - 1)],
    ];

    const way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = Math.hypot(way[0], way[1], way[2]);
    const [x, y, z] = way.map((k) => k / long);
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

export function bollard(s: Shore, p: Plan, tall = 0.95, tone = 0x545454) {
  const at = (up: number) => s.at(p, ground(p), up);
  rod(s.use(tone), [at(-0.2), at(tall - 0.04), at(tall)], (i) =>
    i < 2 ? 0.07 : 0.05
  );
}

/** Hoops for bicycles in a row, each square across it. */
export function hoops(s: Shore, [from, to]: [Plan, Plan], count: number) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [x, y] = [(to[1] - from[1]) / long, (from[0] - to[0]) / long];
  s.use(0x8c8c8c);

  for (let i = 0; i < count; i++) {
    const p = between(from, to, i / (count - 1));
    const h = ground(p);

    const at = (across: number, up: number) =>
      s.at([p[0] + x * across, p[1] + y * across], h, up);

    rod(
      s,
      [
        at(-0.4, -0.1),
        at(-0.4, 0.66),
        at(-0.28, 0.8),
        at(0.28, 0.8),
        at(0.4, 0.66),
        at(0.4, -0.1),
      ],
      0.027,
      4
    );
  }
}

/**
 * A glass roof over a footpath: two rows of posts, a beam across from each
 * pair, and panes between ribs that fall to a gutter along the middle.
 */
export function walk(
  s: Shore,
  panes: Panes,
  path: Plan[],
  {
    wide,
    high = 2.6,
    bays,
    ribs = 2,
    posts = [-1, 1],
    inset = 0.45,
    steel = IRON,
    thick = 0.1,
    dip = 0.16,
    up = 0,
  }: {
    wide: number;
    /** Over the ground to the edge of the glass, m. */
    high?: number;
    /** About how far apart its posts are, m. */
    bays: number;
    /** Panes to a bay. */
    ribs?: number;
    posts?: number[];
    /** How far in from the edge they stand, m. */
    inset?: number;
    steel?: number;
    /** Half a post's width, m. */
    thick?: number;
    /** How much lower its middle is, m. */
    dip?: number;
    up?: number;
  }
) {
  // A post wherever it bends, and the rest shared out between.
  const line: [p: Plan, post: boolean][] = path.slice(1).flatMap((q, i) => {
    const own = spaced([path[i], q], bays);

    return own
      .slice(1)
      .flatMap((to, k): [Plan, boolean][] =>
        Array.from({ length: ribs }, (_, r) => [
          between(own[k], to, r / ribs),
          !r,
        ])
      );
  });

  line.push([path.at(-1)!, true]);

  const middle = line.map(([p]) => p);
  const half = wide / 2;
  const across = (d: number) => beside(middle, d);
  const edges = [across(-half), across(half)];
  const rows = posts.map((side) => across(side * (half - inset)));

  const at = (p: Plan, i: number, rise: number) =>
    s.at(p, ground(middle[i]), up + rise);

  line.forEach(([p, post], i) => {
    const gutter = at(p, i, high - dip);
    const ends = edges.map((edge) => at(edge[i], i, high));
    s.use(steel);

    for (const end of ends)
      s.beam(gutter, end, post ? 0.09 : 0.05, post ? 0.12 : 0.06);

    if (post)
      for (const row of rows) {
        const q = row[i];
        const foot = s.at(q, ground(q), -0.15);
        rod(s, [foot, at(q, i, high - 0.06)], thick, 6);
      }

    if (!i) return;
    s.beam(at(middle[i - 1], i - 1, high - dip - 0.03), gutter, 0.16, 0.08);
    edges.forEach((edge, k) => {
      const [a, b] = [at(edge[i - 1], i - 1, high), ends[k]];
      s.beam(a, b, 0.05, 0.1);
      const lift = (v: Vec): Vec => [v[0], v[1] + 0.055, v[2]];

      // Either slope's corners go round so as to be seen from above.
      const [p, q, r, t] = [
        at(middle[i - 1], i - 1, high - dip),
        gutter,
        b,
        a,
      ].map(lift);

      panes.sheet(k ? [q, p, t, r] : [p, q, r, t], [0, 1, 0], 1, 1, ROOF_GLASS);
    });
  });
}

/**
 * The council's white corner canopies, by Architecture+ (2000 to 2003): a
 * fibreglass shell on brown arms, out of the top of each flat steel column.
 */
export function shell(
  s: Shore,
  ring: Plan[],
  columns: [p: Plan, way: Plan][],
  { high = 2.62, reach = 1.1 } = {}
) {
  const middle = middleOf(ring);
  const h = ground(middle);

  const level = (k: number, up: number) =>
    scaled(ring, k, middle).map((p) => s.at(p, h, high + up));

  s.use(0xa2a2a2);
  s.b.loft([level(0.05, -0.1), level(0.6, -0.1), level(0.95, -0.02)], {
    caps: false,
  });
  s.b.polygon(s.at(middle, h, high + 1), level(0.05, -0.1));
  s.use(0xd4d4d4);
  s.b.loft(
    [
      level(0.95, -0.02),
      level(1, 0.04),
      level(0.96, 0.12),
      level(0.66, 0.25),
      level(0.05, 0.31),
    ],
    { caps: false }
  );
  s.b.polygon(s.at(middle, h, high - 1), level(0.05, 0.31));

  for (const [p, way] of columns) {
    const long = Math.hypot(...way);
    const turn = Math.atan2(way[1] / long, way[0] / long);
    const own = ground(p);

    const oval = (up: number) =>
      round(p, 0.25, 10, 0.1, turn).map((q) => s.at(q, own, up));

    s.use(0x8e8e8e);
    s.b.loft([oval(-0.15), oval(2.02)]);

    for (const k of [0, 1, 2]) {
      const angle = turn + (k * Math.PI * 2) / 3;

      const q = (r: number): Plan => [
        p[0] + Math.cos(angle) * r,
        p[1] + Math.sin(angle) * r,
      ];

      rod(
        s.use(0x4c4c4c),
        [
          s.at(q(0.08), own, 1.98),
          s.at(q(0.16), own, 2.14),
          s.at(q(reach * 0.9), own, 2.36),
          s.at(q(reach), own, 2.56),
        ],
        0.035
      );
    }
  }
}

/** A sheet of glass stood on the ground between two places. */
export function screen(
  s: Shore,
  panes: Panes,
  [from, to]: [Plan, Plan],
  [low, high]: [number, number],
  across = 1,
  look = SCREEN
) {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(x, y);

  const [a, b, c, d] = [
    s.at(from, ground(from), low),
    s.at(to, ground(to), low),
    s.at(to, ground(to), high),
    s.at(from, ground(from), high),
  ];

  // It's looked through from either side.
  panes.sheet([a, b, c, d], [y / long, 0, x / long], across, 1, look);
  panes.sheet([b, a, d, c], [-y / long, 0, -x / long], across, 1, look);
}

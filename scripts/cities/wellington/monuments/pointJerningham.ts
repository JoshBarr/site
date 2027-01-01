import type { Vec } from "../../../../src/components/scene/models/builder";
import {
  JERNINGHAM,
  type Plan,
} from "../../../../src/components/scene/port/wharfPlan";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";
import {
  beside,
  between,
  chance,
  DARK,
  nearest,
  PALE,
  parted,
  Shore,
  spaced,
  STEEL,
  TIMBER,
  UNDER,
} from "./shore";
import type { Monument } from "./types";
import ground from "../waterfront/jerningham.json";

// Ōmarukaikuru, Point Jerningham, at the end of Oriental Parade: the walls of
// precast blocks that Isthmus drew for the council's cycleway, with the walk
// between them, the seats, the broad steps down to the rocks and the louvred
// lookout over the sea.
//
// Plan off the council's aerial photo of 2025, and levels off its lidar. The
// blocks' shapes are from the photos on Isthmus's page, which gives no sizes:
// how wide the outer ones are is counted in the aerial, and how far they lean
// and where they're creased is judged by eye. So are the rocks.

const OUTER = JERNINGHAM;

/** The walk, at each corner of the outer wall. */
const LEVELS = [
  2.66, 2.7, 2.72, 2.68, 2.52, 2.38, 2.3, 2.2, 2.2, 2.19, 2.2, 2.18, 2.17, 2.12,
  2.45,
];

const floor = (p: Plan) => {
  const [at] = nearest(OUTER, p);
  const i = Math.min(Math.floor(at), LEVELS.length - 2);

  return LEVELS[i] + (LEVELS[i + 1] - LEVELS[i]) * (at - i);
};

/** Where the cycle path ends, up over the walk, and how high it is there. */
const EDGE = ground.edge.map(([e, n, h]): [number, number, number] => [
  e,
  n,
  h,
]);

function path(p: Plan) {
  const [at] = nearest(EDGE, p);
  const i = Math.min(Math.floor(at), EDGE.length - 2);

  return EDGE[i][2] + (EDGE[i + 1][2] - EDGE[i][2]) * (at - i);
}

/** The steps to the rocks go down through the wall here. */
const STEPS: Plan = [2014.8, -62.36];

/** And the blocks stop this far either side of that, m. */
const GAP = [0.62, 1.47] as const;

/** And out over it stands the lookout, south of this and north of that. */
const LOOKOUT = { from: -106.8, to: -113.6, near: 2074.2, out: 2078.1 };

/** The model's two halves: either side of this far east. */
const HALF = 2024;

/** A line, m by m, and only what's in one half of it. */
const half = (path: Plan[], gap: number, west: boolean) =>
  spaced(path, gap).filter(([e]) => (west ? e < HALF + gap : e >= HALF));

/**
 * A wall of precast blocks a metre long, on what's left of the old one: they
 * lean out over the sea, then back in. None where there's a way through.
 */
export function leaningBlocks(
  s: Shore,
  line: Plan[],
  floor: (p: Plan) => number,
  any: () => number,
  open?: (p: Plan) => boolean
) {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const [h, g] = [floor(p), floor(q)];
    const tops = (k: number) => [h, g][k];
    // The old wall's what's under them.
    s.use(0x7c7c7c).bar([p, q], [-0.3, 0.4], [UNDER, tops], [0, -0.5]);

    if (open?.(between(p, q, 0.5))) continue;

    const gap = 0.018;
    const pair = [between(p, q, gap), between(p, q, 1 - gap)];
    const tone = 0xa8 + Math.floor(any() * 0x0c);
    s.use(tone * 0x10101).sweep(pair, [
      [-0.3, tops, -0.55],
      [-0.56, tops, -0.08],
      [-0.24, tops, 0.56],
      [0.04, tops, 0.56],
      [0.1, tops, -0.55],
    ]);
    s.use(0x3a3a3a).bar([p, q], [-0.2, 0], [tops, tops], [-0.5, 0.5]);
  }
}

/** The outer wall, and the handrail along it. */
function outerWall(s: Shore, west: boolean) {
  const any = chance(west ? 3 : 4);

  for (const run of parted(OUTER, STEPS, GAP)) {
    const line = half(run, 1.02, west);

    if (line.length > 1)
      leaningBlocks(
        s,
        line,
        floor,
        any,
        ([, n]) => n < LOOKOUT.from && n > LOOKOUT.to
      );
  }

  // The handrail, out over the sea on brackets.
  let run: Plan[] = [];
  const runs: Plan[][] = [];

  for (const p of half(OUTER, 2.04, west)) {
    const near = Math.hypot(p[0] - STEPS[0], p[1] - STEPS[1]) < 4.6;
    const box = p[1] < LOOKOUT.from + 1 && p[1] > LOOKOUT.to - 1;

    if (!near && !box) {
      run.push(p);
      continue;
    }

    if (run.length > 1) runs.push(run);
    run = [];
  }

  if (run.length > 1) runs.push(run);

  for (const own of runs) {
    s.use(0x505050);
    s.b.sides = 5;

    for (let i = 0; i < own.length; i++) {
      const q = own[Math.min(i + 1, own.length - 1)];
      const o = own[Math.max(i - 1, 0)];
      const long = Math.hypot(q[0] - o[0], q[1] - o[1]);

      const off = (p: Plan, by: number): Plan => [
        p[0] - ((q[1] - o[1]) / long) * by,
        p[1] + ((q[0] - o[0]) / long) * by,
      ];

      const h = floor(own[i]);
      s.beam(
        s.at(off(own[i], 0.12), h, 0.54),
        s.at(off(own[i], 0.4), h, 0.86),
        0.05
      );

      if (!i) continue;
      const before = own[i - 1];
      s.b.cylinder(
        s.at(off(before, 0.4), floor(before), 0.88),
        s.at(off(own[i], 0.4), h, 0.88),
        0.04
      );
    }

    s.b.sides = 8;
  }
}

/** Along the terrace there's another wall, and the blocks stop for it. */
const TERRACE: Plan = [2060.6, -81.9];

/** Each lamp has a gap of its own in them. */
const LAMP = [0.38, 0.38] as const;

const INNER = parted(
  beside(
    EDGE.map(([e, n]): Plan => [e, n]),
    -0.16
  ),
  TERRACE,
  [6, 9.7]
).flatMap((run) =>
  ground.lamps.reduce(
    (runs, lamp) =>
      runs.flatMap((own) =>
        own.length > 1 && nearest(own, lamp)[1] < 1
          ? parted(own, lamp, LAMP)
          : [own]
      ),
    [run]
  )
);

/**
 * The inner wall, which hides the cycle path's edge: every one's creased its
 * own way, and their tops zigzag a little above the path.
 */
function innerWall(s: Shore, west: boolean) {
  const any = chance(west ? 5 : 6);
  const over = (p: Plan) => (path(p) - floor(p)) * VERTICAL_SCALE;

  // Steel stands across behind each lamp.
  for (const [k, run] of INNER.slice(1).entries()) {
    const [p, q] = [INNER[k].at(-1)!, run[0]];

    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1 || p[0] < HALF !== west)
      continue;
    s.use(0x4c4c4c).bar(
      [p, q],
      [0.1, 0.16],
      [floor(p), floor(p)],
      [-0.3, over(p) + 0.1]
    );
  }

  let last = 0.3;

  for (const [a, b] of INNER.flatMap((run) => {
    const line = spaced(run, 1.25);

    return line.slice(1).map((q, i) => [line[i], q]);
  })) {
    if (between(a, b, 0.5)[0] < HALF !== west) continue;
    const [p, q] = [between(a, b, 0.012), between(a, b, 0.988)];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    // To the walk.
    const out: Plan = [-(q[1] - p[1]) / long, (q[0] - p[0]) / long];
    const [h, g] = [floor(p), floor(q)];
    // One in three starts up or down a step from the last, and they slope
    // either way, back to the middle.
    const start = any() < 0.35 ? 0.16 + 0.3 * any() : last;
    const slope = (0.04 + 0.16 * any()) * (start > 0.3 ? -1 : 1);
    last = Math.min(Math.max(start + slope, 0.14), 0.48);

    const [from, to] = [over(p) + start, over(q) + last].map((up) =>
      Math.max(up, 0.5)
    );

    const at = (t: number, across: number, up: number): Vec => {
      const own = between(p, q, t);

      return s.at(
        [own[0] + out[0] * across, own[1] + out[1] * across],
        h + (g - h) * t,
        up
      );
    };

    const inside = at(0.5, -0.12, 0.2);
    const [tl, tr] = [at(0, 0.02, from), at(1, 0.02, to)];
    // Its foot's out further at one side, and the crease runs up from there.
    const feet = [0.06 + 0.05 * any(), 0.2 + 0.1 * any()];

    if (any() < 0.5) feet.reverse();
    const [bl, br] = feet.map((across, k) => at(k, across, -0.35));
    const [kl, kr] = [at(0, -0.24, from), at(1, -0.24, to)];
    const [fl, fr] = [at(0, -0.3, -0.35), at(1, -0.3, -0.35)];
    const tone = 0xa2 + Math.floor(any() * 0x12);
    s.use(tone * 0x10101);

    if (feet[1] > feet[0]) {
      s.b.triangle(inside, tl, tr, br);
      s.b.triangle(inside, tl, br, bl);
    } else {
      s.b.triangle(inside, tl, tr, bl);
      s.b.triangle(inside, tr, br, bl);
    }

    s.b.quad(inside, tl, tr, kr, kl);
    s.b.quad(inside, kl, kr, fr, fl);
    s.b.quad(inside, tl, kl, fl, bl);
    s.b.quad(inside, tr, kr, fr, br);
  }
}

/** Across a ridge: of its width, and of its height, or m under the sea. */
const STRATA: [across: number, up: number][] = [
  [-0.6, -1.9],
  [-0.44, 0.35],
  [-0.26, 0.9],
  [-0.1, 0.5],
  [0.08, 1.05],
  [0.3, 0.45],
  [0.6, -1.9],
];

/** A long ridge of rock: the strata stand on edge, and run out to sea. */
export function ridge(
  s: Shore,
  from: Plan,
  to: Plan,
  wide: number,
  high: number,
  any: () => number
) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const count = Math.max(5, Math.round(long / 1.35));
  const side: Plan = [(to[1] - from[1]) / long, -(to[0] - from[0]) / long];
  // Where along it there's a crack, it drops, and starts again to one side.
  let shift = 0;
  let drop = 1;

  const rings = Array.from({ length: count + 1 }, (_, i): Vec[] => {
    const t = i / count;
    const p = between(from, to, t);

    if (any() < 0.45) {
      shift = (any() - 0.5) * 0.5;
      drop = 0.55 + 0.45 * any();
    }

    // Down into the sea at the far end.
    const fall = drop * (1 - 0.8 * t ** 3);
    const own = wide * (0.75 + 0.5 * any()) * (i === count ? 0.4 : 1);

    return STRATA.map(([x, y]) => {
      const across = own * (x + shift * 0.4 + 0.13 * (any() - 0.5));
      const h = y < 0 ? y : high * y * fall * (0.6 + 0.4 * any());

      return s.at(
        [
          p[0] + side[0] * across + (any() - 0.5) * 0.5,
          p[1] + side[1] * across + (any() - 0.5) * 0.5,
        ],
        h
      );
    });
  });

  for (let i = 1; i < rings.length; i++) {
    const tone = 0x5e + Math.floor(any() * 0x28);
    s.use(tone * 0x10101);
    s.b.loft([rings[i - 1], rings[i]], { caps: i === rings.length - 1 });
  }
}

/** The ground there, or the sea bed, m: the drawn terrain's, every 6 m. */
function bed([e, n]: Plan) {
  const { west, north, step, rows } = ground;

  const along = (v: number, most: number): Plan => {
    const at = Math.min(Math.max(v / step, 0), most - 1.001);

    return [Math.floor(at), at % 1];
  };

  const [i, x] = along(e - west, rows[0].length);
  const [j, y] = along(north - n, rows.length);

  const row = (k: number) => rows[k][i] + (rows[k][i + 1] - rows[k][i]) * x;

  return row(j) + (row(j + 1) - row(j)) * y;
}

/** A rock on it, or standing up out of the shallows. None where it's deep. */
function loose(s: Shore, p: Plan, size: number, any: () => number) {
  const foot = bed(p);
  const h = Math.max(foot, Math.min(foot + size * 0.5, 0.15)) - 0.1 * any();

  if (h + size * 0.3 > 0) s.boulder(p, h, size, any, foot - 0.3);
}

/** Broken rock all over between the ridges, on the bed the ground makes. */
function reef(s: Shore, ring: Plan[], count: number, any: () => number) {
  const [es, ns] = [ring.map(([e]) => e), ring.map(([, n]) => n)];
  const [west, south] = [Math.min(...es), Math.min(...ns)];
  const [wide, tall] = [Math.max(...es) - west, Math.max(...ns) - south];

  const within = ([e, n]: Plan) =>
    ring.reduce((inside, [a, b], i) => {
      const [c, d] = ring[(i + 1) % ring.length];

      return b > n !== d > n && e < a + ((n - b) / (d - b)) * (c - a)
        ? !inside
        : inside;
    }, false);

  for (let i = 0; i < count;) {
    const p: Plan = [west + wide * any(), south + tall * any()];

    if (!within(p) || Math.hypot(p[0] - STEPS[0], p[1] - STEPS[1] - 1) < 3.6)
      continue;
    i++;
    loose(s, p, 0.7 + 1.5 * any() ** 2, any);
  }
}

/** A steel box with a timber top, to sit on. */
function box(s: Shore, p: Plan, way: Plan, long: number) {
  const h = floor(p);
  const size = Math.hypot(...way);

  const end = (k: number): Plan => [
    p[0] + ((way[0] / size) * long * k) / 2,
    p[1] + ((way[1] / size) * long * k) / 2,
  ];

  s.use(0x585858).beam(s.at(end(-1), h, 0.2), s.at(end(1), h, 0.2), 0.62, 0.44);

  s.use(TIMBER).beam(
    s.at(end(-1.04), h, 0.46),
    s.at(end(1.04), h, 0.46),
    0.72,
    0.08
  );
}

/**
 * Down to the rocks, off the aerial photo: along the wall from the middle of
 * the way through, out to sea at each end, and the top's height. The first is
 * level with the walk as it's drawn, which is a little over the lidar's, and a
 * seat over the next.
 */
const SLABS: [west: number, east: number, out: [number, number], h: number][] =
  [
    [-0.6, 1.45, [0.78, 0.7], 2.42],
    [-0.6, 1.73, [1.83, 1.45], 1.93],
    [-1.82, 2.05, [2.99, 2.29], 1.75],
    [-1.11, 2.66, [3.58, 2.9], 1.57],
  ];

function steps(s: Shore) {
  // Along the wall, and out to sea.
  const way: Plan = [0.977, 0.214];

  const at = (along: number, out: number): Plan => [
    STEPS[0] + way[0] * along - way[1] * out,
    STEPS[1] + way[1] * along + way[0] * out,
  ];

  for (const [i, [west, east, [left, right], h]] of SLABS.entries()) {
    const ring = (inset: number): Plan[] => [
      at(west + inset, i ? 0.1 : -0.12),
      at(east - inset, i ? 0.1 : -0.12),
      at(east - inset, right - inset),
      at(west + inset, left - inset),
    ];

    // Each overhangs what it stands on.
    const under = h - (i ? 0.13 : 0.4);
    s.deck(ring(0), h, { foot: under, side: 0xa4a4a4, up: 0.02 }, 0x969696);
    s.deck(ring(0.07), under + 0.02, { foot: 0.2, side: 0x686868 });
  }
}

/** Four sides of steel louvres, and the wall that swells into it. */
function lookout(s: Shore) {
  const { from, to, near, out } = LOOKOUT;
  const h = 2.16;
  const at = (e: number, n: number, up: number) => s.at([e, n], h, up);
  const tall = 2.7;
  const { b } = s;

  // The floor, deeper at the wall than out over the water.
  s.use(0x5a5a5a);
  b.loft([
    [
      at(near - 0.1, from, 0.02),
      at(near - 0.1, to, 0.02),
      at(near - 0.1, to, -1.25),
      at(near - 0.1, from, -1.25),
    ],
    [
      at(out, from, 0.02),
      at(out, to, 0.02),
      at(out, to, -0.4),
      at(out, from, -0.4),
    ],
  ]);
  s.use(0x747474);
  b.quad(
    at(near + 1.8, (from + to) / 2, -3),
    at(near - 0.1, from, 0.05),
    at(near - 0.1, to, 0.05),
    at(out, to, 0.05),
    at(out, from, 0.05)
  );

  // Steel plate at both ends.
  for (const n of [from, to]) {
    s.use(0x666666);
    b.loft([
      [
        at(near, n - 0.03, -0.9),
        at(out, n - 0.03, -0.4),
        at(out, n - 0.03, tall),
        at(near, n - 0.03, tall),
      ],
      [
        at(near, n + 0.03, -0.9),
        at(out, n + 0.03, -0.4),
        at(out, n + 0.03, tall),
        at(near, n + 0.03, tall),
      ],
    ]);
  }

  // Louvres up the front and over the top, open to look out between.
  const count = 27;

  for (let k = 0; k <= count; k++) {
    const n = from + ((to - from) * k) / count;
    s.use(0x5e5e5e).beam(at(out, n, -0.4), at(out, n, tall), 0.05, 0.3);
    s.use(0x9a9a9a).beam(at(near, n, tall), at(out, n, tall), 0.05, 0.22);
  }

  s.use(0x4a4a4a);

  for (const e of [near + 0.05, out - 0.2])
    s.beam(at(e, from, tall - 0.18), at(e, to, tall - 0.18), 0.12, 0.2);

  // A long seat looking out.
  s.use(TIMBER).beam(
    at(near + 2.3, from - 0.6, 0.45),
    at(near + 2.3, to + 0.6, 0.45),
    0.55,
    0.1
  );
  s.use(DARK).beam(
    at(near + 2.3, from - 0.9, 0.2),
    at(near + 2.3, to + 0.9, 0.2),
    0.35,
    0.4
  );
  // Closed in under it, where it stands on a buttress.
  s.use(0x9c9c9c);
  b.loft([
    [
      at(near - 0.1, from - 1, -4.4),
      at(near - 0.1, to + 1, -4.4),
      at(near + 1.6, to + 1, -4.4),
      at(near + 1.6, from - 1, -4.4),
    ],
    [
      at(near - 0.1, from - 1, -0.9),
      at(near - 0.1, to + 1, -0.9),
      at(near + 0.7, to + 1, -0.9),
      at(near + 0.7, from - 1, -0.9),
    ],
  ]);
}

const WEST: Plan = [1992, -84];
const EAST: Plan = [2050, -92];

const RIDGES: [from: Plan, to: Plan, wide: number, high: number][] = [
  [[2010.2, -61], [2011.4, -40], 2.6, 1.7],
  [[2012.8, -58.5], [2013.4, -39.5], 2.1, 1.35],
  [[2019.6, -60], [2019.8, -41.5], 2.5, 1.8],
  [[2017.3, -58], [2016.9, -43], 2.1, 1.4],
  [[2002, -66], [1996.4, -57.5], 2.6, 1.5],
  [[2005, -64.5], [1999.6, -53], 2.3, 1.3],
  [[2007.4, -63], [2004, -49], 2.3, 1.15],
  [[1998.6, -68.4], [1994.6, -60.5], 2.4, 1.1],
  [[1984, -83], [1987, -72.5], 2.2, 0.85],
];

const EAST_RIDGES: typeof RIDGES = [
  [[2028.5, -60], [2030, -46], 2, 1],
  [[2031.4, -60.2], [2033, -50], 1.7, 0.8],
  [[2034.6, -60], [2036.4, -49.5], 1.9, 0.95],
  [[2024.3, -59.8], [2025.6, -48], 2, 0.95],
];

/** On the terrace, up at the cycleway's level. */
const STOOLS: Plan[] = [
  [2058.5, -79],
  [2060.2, -81.3],
  [2062, -83.6],
  [2063.7, -86.1],
  [2065.1, -88.6],
];

const REEF: Plan[] = [
  [1992, -76],
  [1994, -60],
  [2003, -48],
  [2009, -40],
  [2022, -41],
  [2024, -60],
  [2010, -62.6],
  [1999, -68],
];

const pointJerninghamWest: Monument = {
  id: "pointJerninghamWest",
  name: "Point Jerningham",
  site: Shore.site(WEST),
  create() {
    const s = new Shore(WEST);
    const any = chance(12);
    outerWall(s, true);
    innerWall(s, true);
    steps(s);

    for (const own of RIDGES) ridge(s, ...own, any);
    reef(s, REEF, 150, any);

    // Loose ones along the wall's foot.
    for (const [from, to] of [
      [OUTER[1], OUTER[4]],
      [OUTER[4], OUTER[6]],
    ])
      for (const p of spaced([from, to], 2.3)) {
        const off = 1.6 + 4.5 * any();
        const at: Plan = [p[0] - off * 0.55 + any(), p[1] + off * 0.85];

        if (Math.hypot(at[0] - STEPS[0], at[1] - STEPS[1] - 2) > 5)
          loose(s, at, 1.4 + 1.5 * any(), any);
      }

    // The beacon out on the rock.
    const beacon: Plan = [2016.8, -55.4];
    s.use(0x9c9c9c).post(beacon, 0.6, 1.1, 0.9);
    s.use(STEEL).beam(s.at(beacon, 0.6, 1), s.at(beacon, 0.6, 5.2), 0.16);
    s.use(0xc8c8c8);
    s.b.loft([
      [
        s.at([2016.2, -55.43], 0.6, 3.9),
        s.at([2017.4, -55.43], 0.6, 3.9),
        s.at([2016.8, -55.43], 0.6, 5.1),
      ],
      [
        s.at([2016.2, -55.37], 0.6, 3.9),
        s.at([2017.4, -55.37], 0.6, 3.9),
        s.at([2016.8, -55.37], 0.6, 5.1),
      ],
    ]);

    box(s, [1973.4, -102.6], [0.62, 0.78], 1.5);
    box(s, [1975.9, -99.7], [0.62, 0.78], 1.5);

    return s.build();
  },
};

const pointJerninghamEast: Monument = {
  id: "pointJerninghamEast",
  name: "Point Jerningham",
  site: Shore.site(EAST),
  create() {
    const s = new Shore(EAST);
    const any = chance(13);
    outerWall(s, false);
    innerWall(s, false);
    lookout(s);

    for (const own of EAST_RIDGES) ridge(s, ...own, any);

    for (const p of spaced(OUTER.slice(7, 14), 2.6)) {
      const [x, y] = [p[0] - 2040, p[1] + 105];
      const long = Math.hypot(x, y);
      const off = 1.8 + 4.5 * any();
      const at: Plan = [p[0] + (x / long) * off, p[1] + (y / long) * off];

      if (at[1] > LOOKOUT.from + 1 || at[0] > LOOKOUT.out + 1)
        loose(s, at, 1.4 + 1.6 * any(), any);
    }

    // The terrace with its five stools, up at the cycleway's level.
    const wall: Plan[] = [
      [2054.6, -74],
      [2061, -80.6],
      [2067, -90],
      [2068.1, -93],
    ];

    s.use(PALE).bar(
      wall,
      [-0.2, 0.2],
      [2, (i) => Math.max(path(wall[i]), 2.5)],
      [0, 0.28]
    );
    s.deck(
      [...wall, [2066.4, -92.4], [2061.5, -84.6], [2056.8, -78.6], [2053, -75]],
      path,
      { foot: 2.1, side: PALE, up: 0.06 },
      0x9a9a9a
    );

    for (const p of STOOLS) {
      s.use(0x565656).post(p, path(p), 0.45, 0.95, [0.6, -0.8]);
      s.use(0x8c8c8c).post(p, path(p), 0.5, 0.72, [0.6, -0.8]);
    }

    box(s, [2038.6, -66.2], [0.97, -0.24], 1.7);

    // Planting between the walk and the cycleway.
    const bed: Plan[] = [
      [2040.2, -66.6],
      [2044.4, -67.9],
      [2050.2, -72],
      [2049.6, -73],
      [2045, -70.2],
      [2040, -67.6],
    ];

    s.deck(bed, 2.25, { foot: 2, side: PALE, up: 0.2 }, 0x565656);

    for (const [i, p] of spaced([bed[1], bed[2]], 0.7).entries()) {
      const at: Plan = [p[0] - 0.4, p[1] - 0.6 + 0.3 * (i % 2)];
      s.use((0x5a + Math.floor(any() * 0x18)) * 0x10101);
      const h = 2.25;

      for (let k = 0; k < 4; k++) {
        const angle = k * 1.7 + any();

        const tip: Plan = [
          at[0] + Math.cos(angle) * 0.4,
          at[1] + Math.sin(angle) * 0.4,
        ];

        s.beam(s.at(at, h, 0.15), s.at(tip, h, 0.8 + 0.3 * any()), 0.1, 0.03);
      }
    }

    return s.build();
  },
};

export const pointJerningham = [pointJerninghamWest, pointJerninghamEast];

import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { level, Shore } from "./shore";
import type { Monument } from "./types";

// The lobster loos on Queens Wharf: two public toilets made of slices of
// concrete, each with a long snout for a vent, under overlapping steel plates
// (Bret Thurston, 2011).
//
// Where they are, how long and how wide is off the council's aerial photo of
// 2025. The heights, the snouts and the strips of concrete between them are
// from a photo of the side, whose camera was worked out from the windows of
// Foxglove behind it, and LINZ's lidar agrees to a third of a metre. The end
// with the door is from two more photos. How many slices and plates there are
// is about right, and the bollards are where that photo has them.

const MIDDLE: Plan = [-75, 213.5];
const GROUND = 2.16;

const PLATE = 0x686868;
const CROWN = 0x707070;
const EDGE = 0x565656;
const BOLT = 0x4c4c4c;
const SLICES = [0xb4b4b4, 0xaaaaaa, 0xbababa];
const DARK = 0x2c2c2c;

type Table = readonly [at: number, value: number][];

/** Along each: its door's hood is at 0, its neck at 7.5, its snout's end at 12. */
const NECK = 7.5;
const END = 12;

/** Half the concrete's width, and its top and bottom over the ground. */
const WIDE: Table = [
  [0, 1.4],
  [0.85, 1.48],
  [1.8, 1.8],
  [2.8, 1.7],
  [3.8, 1.5],
  [4.8, 1.28],
  [5.8, 0.95],
  [6.8, 0.68],
  [7.5, 0.56],
  [8.5, 0.48],
  [11, 0.37],
  [12, 0.34],
];

const TOP: Table = [
  [0, 2.9],
  [0.85, 2.92],
  [2.5, 3.12],
  [3.8, 3.02],
  [4.8, 2.84],
  [5.8, 2.6],
  [6.8, 2.44],
  [7.5, 2.42],
  [9, 2.6],
  [11, 2.94],
  [12, 3.06],
];

const FOOT: Table = [
  [0, 0],
  [5.1, 0],
  [5.5, 0.15],
  [6.3, 0.38],
  [7.5, 0.7],
  [9, 1.13],
  [10.5, 1.6],
  [12, 2.08],
];

/** Half the plates' width, which stand off it. */
const PLATED: Table = [
  [0, 1.76],
  [0.8, 1.86],
  [1.8, 1.93],
  [2.8, 1.81],
  [3.8, 1.64],
  [4.8, 1.43],
  [5.8, 1.1],
  [6.8, 0.82],
  [7.5, 0.7],
  [8.5, 0.62],
  [11.2, 0.54],
  [12, 0.55],
];

/** From the middle of its foot up to its crown: [across, up], each of 1. */
type Half = readonly (readonly [number, number])[];

const BODY: Half = [
  [0, 0],
  [0.45, 0],
  [0.8, 0],
  [0.93, 0.18],
  [1, 0.4],
  [0.98, 0.58],
  [0.88, 0.77],
  [0.68, 0.9],
  [0.36, 0.975],
  [0, 1],
];

const SNOUT: Half = [
  [0, 0],
  [0.42, 0.02],
  [0.74, 0.1],
  [0.93, 0.26],
  [1, 0.46],
  [0.98, 0.65],
  [0.88, 0.82],
  [0.67, 0.94],
  [0.35, 0.99],
  [0, 1],
];

/** Where the plates start, and where the one over the crown does. */
const [SKIRT, SHOULDER, TIP] = [4, 6, 9];

/** A curve through a half's corners, `i` of them along. */
function curve(own: Half, i: number): [number, number] {
  const from = Math.min(Math.floor(i), own.length - 2);
  const t = i - from;

  // It carries on over the crown as its own mirror image.
  const corner = (k: number): readonly [number, number] => {
    const [x, y] = own[k < own.length ? Math.max(k, 0) : own.length - 2];

    return [k < own.length ? x : -x, y];
  };

  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => corner(from + k));

  const along = (k: 0 | 1) =>
    b[k] +
    (t / 2) *
      (c[k] -
        a[k] +
        t *
          (2 * a[k] -
            5 * b[k] +
            4 * c[k] -
            d[k] +
            t * (3 * (b[k] - c[k]) + d[k] - a[k])));

  return [along(0), Math.max(along(1), 0)];
}

/** What a slice is like `at` along it, `i` corners up. */
function outline(at: number, i: number): [number, number] {
  const t = Math.min(Math.max((at - 5.1) / 1.9, 0), 1);
  const [[x, y], [u, v]] = [curve(BODY, i), curve(SNOUT, i)];

  return [x + (u - x) * t, y + (v - y) * t];
}

/** All its corners, or `fine` times as many where it's seen from close to. */
const half = (at: number, fine = 1): [number, number][] =>
  Array.from({ length: TIP * fine + 1 }, (_, i) => outline(at, i / fine));

interface Lobster {
  /** The middle of its hood's edge, of its neck, and of its snout's end. */
  back: Plan;
  neck: Plan;
  snout: Plan;
  /** Which side of its door the lamp is, looking at it: 1 is the right. */
  lamp: 1 | -1;
}

/** North and south: each other's mirror image, and so are their doors here. */
const LOBSTERS: readonly Lobster[] = [
  {
    back: [-73.75, 218.95],
    neck: [-77.3, 212.4],
    snout: [-80.4, 209.4],
    lamp: -1,
  },
  {
    back: [-69.2, 216.15],
    neck: [-75, 211.6],
    snout: [-77.9, 208],
    lamp: 1,
  },
];

const unit = ([a, b]: Plan, [c, d]: Plan): Plan => {
  const long = Math.hypot(c - a, d - b);

  return [(c - a) / long, (d - b) / long];
};

function lobster(s: Shore, { back, neck, snout, lamp }: Lobster) {
  const [first, second] = [unit(back, neck), unit(neck, snout)];

  /** `at` along it, `across` to its right and `up` from the ground. */
  const place = (at: number, across: number, up: number): Vec => {
    const [from, to, t] =
      at < NECK
        ? [back, neck, at / NECK]
        : [neck, snout, (at - NECK) / (END - NECK)];

    // It turns over a metre or so either side of its neck.
    const turn = Math.min(Math.max((at - NECK + 0.8) / 1.6, 0), 1);
    const e = first[0] + (second[0] - first[0]) * turn;
    const n = first[1] + (second[1] - first[1]) * turn;
    const long = Math.hypot(e, n);

    return s.at(
      [
        from[0] + (to[0] - from[0]) * t + (n / long) * across,
        from[1] + (to[1] - from[1]) * t - (e / long) * across,
      ],
      GROUND,
      up
    );
  };

  /** Round a slice, by what it's like at `like` and as wide and tall as `k`. */
  const slice: Slice = (at, like, k = 1, lift = 0, fine = 1) => {
    const [wide, top, foot] = [WIDE, TOP, FOOT].map((own) => level(own, like));
    const middle = foot + (top - foot) * lift;

    const side = half(like, fine).map(([x, y]): [number, number] => [
      x * wide * k,
      middle + (foot + (top - foot) * y - middle) * k,
    ]);

    return [
      ...side.map(([x, y]) => place(at, x, y)),
      ...side
        .slice(1, -1)
        .toReversed()
        .map(([x, y]) => place(at, -x, y)),
    ];
  };

  const inside = (at: number) =>
    place(at, 0, (level(TOP, at) + level(FOOT, at)) / 2);

  slices(s, slice);
  door(s, place, slice, lamp);
  mouth(s, place, slice);
  plates(s, place, inside);
}

type Place = (at: number, across: number, up: number) => Vec;

type Slice = (
  at: number,
  like: number,
  k?: number,
  lift?: number,
  fine?: number
) => Vec[];

/** How far along each slice starts: fat ones, then thinner along its neck. */
const STARTS = [
  ...Array.from({ length: 14 }, (_, i) => 0.85 + i * 0.468),
  ...Array.from({ length: 13 }, (_, i) => 7.4 + i * 0.335),
];

function slices(s: Shore, slice: Slice) {
  STARTS.slice(0, -1).forEach((from, i) => {
    const to = STARTS[i + 1];
    const like = (from + to) / 2;

    // The ends of the first and the last are made elsewhere, with holes.
    s.use(SLICES[i % SLICES.length]);
    s.b.loft([slice(from, like, 0.975, 0.4), slice(to, like, 1.01, 0.4)], {
      caps: i > 0 && i < STARTS.length - 2,
    });
  });
}

/** A slice's end with a hole in it, and how deep the hole goes. */
function rim(
  s: Shore,
  outer: Vec[],
  inner: Vec[],
  deep: Vec[],
  behind: Vec,
  tones: readonly [number, number]
) {
  outer.forEach((corner, i) => {
    const j = (i + 1) % outer.length;
    s.use(tones[0]).b.quad(behind, corner, outer[j], inner[j], inner[i]);

    const over = inner[(i + inner.length / 2) % inner.length];

    const out: Vec = [
      inner[i][0] * 2 - over[0],
      inner[i][1] * 2 - over[1],
      inner[i][2] * 2 - over[2],
    ];

    s.use(tones[1]).b.quad(out, inner[i], inner[j], deep[j], deep[i]);
  });
}

/** The end with the door: a fluted wall inside a ring of concrete. */
function door(s: Shore, place: Place, slice: Slice, lamp: 1 | -1) {
  const [from] = STARTS;
  const like = (STARTS[0] + STARTS[1]) / 2;
  const wall = from + 0.14;
  const behind = place(from + 3, 0, 1.4);

  const inner = (at: number) => slice(at, like, 0.84, 0, 2);

  rim(
    s,
    slice(from, like, 0.975, 0.4, 2),
    inner(from),
    inner(wall),
    behind,
    [0xc0c0c0, 0x8a8a8a]
  );

  s.use(0xb4b4b4).b.polygon(behind, inner(wall));

  /** On the wall, `off` m out from it. */
  const panel = (
    tone: number,
    [l, r]: readonly [number, number],
    [low, high]: readonly [number, number],
    off: number,
    glow = 0
  ) =>
    s
      .use(tone, glow)
      .b.quad(
        behind,
        place(wall - off, l * lamp, low),
        place(wall - off, r * lamp, low),
        place(wall - off, r * lamp, high),
        place(wall - off, l * lamp, high)
      );

  // Dark glass over the door, as far as the ring.
  const over = half(like, 2)
    .map(([x, y]) => [
      x * level(WIDE, like) * 0.83,
      y * level(TOP, like) * 0.835,
    ])
    .filter(([, y]) => y > 1.9);

  s.use(DARK).b.polygon(behind, [
    place(wall - 0.02, 1.13, 2.02),
    ...over.map(([x, y]) => place(wall - 0.02, x, Math.max(y, 2.02))),
    ...over
      .slice(0, -1)
      .toReversed()
      .map(([x, y]) => place(wall - 0.02, -x, Math.max(y, 2.02))),
    place(wall - 0.02, -1.13, 2.02),
  ]);

  for (const [l, r] of [
    [-1.1, -0.74],
    [0.36, 1.1],
  ])
    for (let x = l; x < r; x += 0.115)
      panel(0x909090, [x, x + 0.045], [0.02, 2.02], 0.012);

  panel(0x5a5a5a, [-0.68, 0.28], [0.03, 2.02], 0.025);
  panel(0xb0b0b0, [0.14, 0.21], [0.93, 1.1], 0.04);
  panel(0x606060, [0.62, 0.84], [1.12, 1.52], 0.04);
  panel(0xcccccc, [0.56, 0.9], [1.68, 1.8], 0.06, 0xffffff);
}

/** The end of its snout: a pale ring, and a dark grille well back in it. */
function mouth(s: Shore, place: Place, slice: Slice) {
  const at = STARTS.at(-1)!;
  const like = (STARTS.at(-2)! + at) / 2;
  const behind = place(at - 2, 0, level(TOP, at) - 0.8);

  const inner = (own: number) => slice(own, like, 0.66, 0.5, 2);

  rim(
    s,
    slice(at, like, 1.01, 0.4, 2),
    inner(at),
    inner(at - 0.2),
    behind,
    [0xc0c0c0, 0x7a7a7a]
  );

  s.use(0x1e1e1e).b.polygon(behind, inner(at - 0.2));
}

interface Shell {
  from: number;
  to: number;
  /** Where its foot is, in corners up. */
  skirt?: number;
  /** It's a hood, with this many times the corners. */
  fine?: number;
}

const SHELLS: readonly Shell[] = [
  { from: 0, to: 1.2, skirt: 3.72, fine: 2 },
  ...Array.from({ length: 13 }, (_, i) => ({
    from: 1.1 + i * 0.465,
    to: 1.1 + (i + 1) * 0.465 + 0.09,
  })),
  ...Array.from({ length: 10 }, (_, i) => ({
    from: 7.62 + i * 0.345,
    to: 7.62 + (i + 1) * 0.345 + 0.07,
  })),
  { from: 11, to: END, fine: 2 },
];

/** How thick a plate is, and how far its crown stands over its sides. */
const THICK = 0.03;
const LAP = 0.03;

/** The steel over it: each has two sides and a strip over its crown. */
function plates(s: Shore, place: Place, inside: (at: number) => Vec) {
  for (const { from, to, skirt = SKIRT, fine = 1 } of SHELLS) {
    // Each stands out a little more at the end that laps over the next.
    const lifts = from ? [0, 0.055] : [0.06, 0.03];

    const corner = (end: 0 | 1, i: number, way: number, more: number): Vec => {
      const at = end ? to : from;
      const [foot, top] = [level(FOOT, at), level(TOP, at)];
      const [x, y] = outline(at, i);
      const off = lifts[end] + more;

      return place(
        at,
        way * x * (level(PLATED, at) + off),
        foot + y * (top + 0.1 + off - foot)
      );
    };

    const middle = inside((from + to) / 2);

    const beyond = (p: Vec): Vec => [
      p[0] * 3 - middle[0] * 2,
      p[1] * 3 - middle[1] * 2,
      p[2] * 3 - middle[2] * 2,
    ];

    /** A strip of it from `i` corners up to `j`, `more` out from the rest. */
    const strip = (i: number, j: number, way: number, more: number) => {
      const own = (end: 0 | 1, deep: number): [Vec, Vec] => [
        corner(end, i, way, more - deep),
        corner(end, j, way, more - deep),
      ];

      const [[a, b], [c, d]] = [own(0, 0), own(1, 0)];
      const [[e, f], [g, h]] = [own(0, THICK), own(1, THICK)];
      s.b.quad(middle, a, b, d, c);
      s.b.quad(beyond(a), e, f, h, g);

      // Its edge, at the end that stands out.
      if (from) s.b.quad(inside(from - 2), c, d, h, g);
      else s.b.quad(inside(to + 2), a, b, f, e);

      // It rests on the next, so there's no sky between them from below.
      const [k, l] = own(1, lifts[1] + more + THICK);

      if (to < END) s.b.quad(inside(to + 2), c, d, l, k);
    };

    /** An edge along it, `i` corners up, seen from below (or `above`). */
    const edge = (i: number, way: number, over: number, above = false) => {
      const [x, y, z] = middle;

      s.use(EDGE).b.quad(
        [x, y + (above ? -9 : 9), z],
        corner(0, i, way, over),
        corner(1, i, way, over),
        corner(1, i, way, -THICK),
        corner(0, i, way, -THICK)
      );
    };

    for (const way of [-1, 1]) {
      s.use(PLATE);

      for (let i = SKIRT; i < SHOULDER; i += 1 / fine)
        strip(i === SKIRT ? skirt : i, i + 1 / fine, way, 0);

      s.use(CROWN);

      for (let i = SHOULDER; i < TIP; i += 1 / fine)
        strip(i, i + 1 / fine, way, LAP);

      edge(skirt, way, 0);
      edge(SHOULDER, way, LAP);

      if (fine > 1) edge(SHOULDER, way, LAP, true);
      bolts(s, corner, way, from, to);
    }
  }
}

/** The bolts that hold a plate off the concrete: three to a side. */
function bolts(
  s: Shore,
  corner: (end: 0 | 1, i: number, way: number, more: number) => Vec,
  way: number,
  from: number,
  to: number
) {
  s.use(BOLT);

  const spots = to - from > 0.8 ? [0.25, 0.75] : [0.5];

  for (const t of spots)
    for (const u of [0.25, 1, 1.7]) {
      const i = SKIRT + Math.floor(u);
      const [a, b] = [corner(0, i, way, 0), corner(1, i, way, 0)];
      const [c, d] = [corner(0, i + 1, way, 0), corner(1, i + 1, way, 0)];
      const [x, y] = [t, u % 1];

      const p = a.map(
        (_, k) =>
          (a[k] * (1 - x) + b[k] * x) * (1 - y) +
          (c[k] * (1 - x) + d[k] * x) * y
      );

      const out = corner(0, i, way, 1).map((v, k) => v - a[k]);
      const along = b.map((v, k) => v - a[k]);
      const long = Math.hypot(...along);

      const at = (f: number, up: number, off: number): Vec => [
        p[0] + (along[0] / long) * f + out[0] * off,
        p[1] + up + out[1] * off,
        p[2] + (along[2] / long) * f + out[2] * off,
      ];

      const ring = [
        at(-0.045, 0, 0),
        at(0, -0.045, 0),
        at(0.045, 0, 0),
        at(0, 0.045, 0),
      ];

      const point = at(0, 0, 0.07);

      ring.forEach((q, k) =>
        s.b.triangle(at(0, 0, -1), q, ring[(k + 1) % 4], point)
      );
    }
}

/** How high the ground is by how far north, m. */
const FALL: Table = [
  [206, 2.1],
  [208, 2.15],
  [210, 2.18],
  [213, 2.19],
];

/** The gravel between them, strips of concrete across it, and the bollards. */
function ground(s: Shore) {
  const way: Plan = [Math.sin(1.95), Math.cos(1.95)];

  /** `on` from the first strip towards the road, and `along` from its west. */
  const at = (on: number, along: number): Plan => [
    -78.3 - way[0] * 0.15 - on * 0.53 + along * way[0],
    213.6 - on * 0.78 + along * way[1],
  ];

  /** The ground as it's drawn falls to the south, and this is `up` from it. */
  const over =
    (up: number) =>
    ([, n]: Plan) =>
      level(FALL, n) + up;

  s.deck(
    [at(-0.5, -0.1), at(-0.5, 5.6), at(5.5, 5.6), at(5.5, -0.1)],
    over(0.06),
    { foot: GROUND - 0.3 },
    0x6e6e6e
  );

  for (let i = 0; i < 8; i++) {
    const on = i * 0.72;

    s.deck(
      [at(on, 0), at(on, 5.4), at(on + 0.33, 5.4), at(on + 0.33, 0)],
      over(0.085),
      { foot: GROUND - 0.1 },
      0xa8a8a8
    );
  }

  s.b.sides = 10;

  for (const p of [
    [-85.5, 210.1],
    [-81.7, 207.6],
    [-78.5, 207.4],
    [-74.2, 207.6],
    [-69.6, 207.9],
  ] satisfies Plan[]) {
    s.use(0x343434).b.cylinder(
      s.at(p, GROUND, -0.2),
      s.at(p, GROUND, 0.82),
      0.085
    );
    s.use(0x8a8a8a).b.cylinder(
      s.at(p, GROUND, 0.81),
      s.at(p, GROUND, 0.835),
      0.088
    );
  }

  s.b.sides = 8;
}

export const lobsterLoos: Monument = {
  id: "lobsterLoos",
  name: "the lobster loos",
  site: Shore.site(MIDDLE),
  // The council's own wedges, which the city draws as two sheds.
  gone: [
    {
      outline: [
        [-9, 8.5],
        [9.5, 8.5],
        [9.5, -8],
        [-9, -8],
      ],
      high: 9,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);

    for (const own of LOBSTERS) lobster(s, own);

    ground(s);

    return s.build();
  },
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { curve, type Look, PaneBuilder, type Station } from "../civic/shapes";
import { Shore } from "./shore";
import type { Monument } from "./types";

// The old tug moored by Freyberg Beach, for years a restaurant and now shut:
// a steel hull with a dining room built all round its deck, another over the
// stern, the tug's own funnel and wheelhouse in the middle, and an annex hung
// off the harbour's side.
//
// The hull's outline is off LINZ's aerial photo of 2025, straightened to lie
// along it, and every roof's height is its lidar's, less the tide that day. The
// windows, the sheer and the rest are off the user's photos from both ends and
// both sides. What's in the rooms, the hull under water and the harbour's side
// behind the annex are guesses. It's dark at night, as it's closed.
//
// It's set out in metres: `u` towards the bow from the middle, `v` to port and
// `y` up from the water. It doesn't rise and fall with the tide.

const MIDDLE: Plan = [834.6, -509.45];

/** The way the bow points, degrees anticlockwise from east. */
const HEADING = (29.1 * Math.PI) / 180;
const [COS, SIN] = [Math.cos(HEADING), Math.sin(HEADING)];

type Spot = [u: number, v: number];

// It's red, gold and black in life.
const HULL = 0x8c8c8c;
const PLATES = 0x989898;
const STRAKE = 0x6b6b6b;
const RED = 0x767676;
const RED_ROOF = 0x747474;
const BLACK = 0x262626;
const FRAME = 0x1f1f1f;
const DECKING = 0xbcbcbc;
const TAN = 0x909090;
const WHITE = 0xd4d4d4;
const INSIDE = 0x3e3e3e;

const GLASS: Look = { tone: 0.07, day: 0.5, night: 0.4, mesh: 0 };
const GRIMY: Look = { tone: 0.2, day: 0.72, night: 0.5, mesh: 0 };

const STERN = -19.8;
const BOW = 19.65;

/** Half as wide as the hull is at its rubbing strake. */
const halfAt = curve([
  [-19.8, 0],
  [-19.65, 0.85],
  [-19.1, 2.1],
  [-18.1, 3.5],
  [-17, 4.15],
  [-15.7, 4.6],
  [-13, 5],
  [-10.5, 5.2],
  [-5, 5.3],
  [5.3, 5.25],
  [8, 5.18],
  [10.6, 4.98],
  [13.2, 4.45],
  [15.3, 3.7],
  [16.6, 2.98],
  [17.8, 2.1],
  [18.8, 1.2],
  [19.4, 0.55],
  [19.65, 0],
]);

/** Up the hull from the stern to the bow: its strake, and its windows' sill. */
const strakeAt = curve([
  [-20, 1.35],
  [-6, 1.15],
  [6, 1.3],
  [14, 1.75],
  [20, 2.25],
]);

const sillAt = curve([
  [-20, 2.6],
  [-6, 2.45],
  [6, 2.55],
  [14, 2.8],
  [20, 3.1],
]);

const eaveAt = curve([
  [-20, 4.5],
  [-4, 4.45],
  [8, 4.2],
  [20, 4.05],
]);

/** Along each side of it: closer together where it curves. */
const STATIONS = [
  -19.8, -19.65, -19.3, -18.7, -17.8, -16.6, -15.2, -13.6, -12, -10.4, -8.8,
  -7.2, -5.6, -4, -2.6, -1.3, 0.3, 1.9, 3.5, 5.1, 6.7, 8.3, 9.9, 11.5, 12.8, 14,
  15.2, 16.3, 17.2, 18, 18.7, 19.2, 19.5, 19.65,
];

/** The outline at the strake, from the bow down to port and back up. */
const OUTLINE: Spot[] = [
  ...STATIONS.toReversed().map((u): Spot => [u, halfAt(u)]),
  ...STATIONS.slice(1, -1).map((u): Spot => [u, -halfAt(u)]),
];

/** The same, drawn in or out at either end and at the sides. */
const shaped = (stern: number, bow: number, wide: number) =>
  OUTLINE.map(([u, v]): Spot => {
    const t = (u - STERN) / (BOW - STERN);

    return [stern + (bow - stern) * t, v * wide];
  });

/** The hull just over the water, and just under the strake: shaped()'s. */
const LOW = [-17.7, 17.95, 0.96] as const;
const BELLY = [-18.9, 18.7, 0.985] as const;

class Boat {
  readonly b = new ModelBuilder();
  readonly glass = new PaneBuilder();
  private panes = 0;

  /** East, up and south of the middle. */
  at = ([u, v]: Spot, y: number): Vec => [
    u * COS - v * SIN,
    y,
    -(u * SIN + v * COS),
  ];

  use(hex: number) {
    this.b.use(hex);

    return this;
  }

  ring = (spots: Spot[], y: number | ((spot: Spot, i: number) => number)) =>
    spots.map((p, i) => this.at(p, y instanceof Function ? y(p, i) : y));

  box([u0, u1]: Spot, [v0, v1]: Spot, [y0, y1]: Spot, lean = 0) {
    const own: Spot[] = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];

    const top = own.map(([u, v]): Spot => [u + lean, v]);
    this.b.loft([this.ring(own, y0), this.ring(top, y1)]);

    return this;
  }

  /** Windows along a line, their frames between them, and what's over and under. */
  windows(
    line: Spot[],
    low: (p: Spot) => number,
    high: (p: Spot) => number,
    {
      out = 0,
      sill = 0.12,
      head = 0.16,
      frame = FRAME,
      post = 0.09,
      look = GLASS,
      lookOf,
    }: {
      /** How far their heads lean out, m. */
      out?: number;
      sill?: number;
      head?: number;
      frame?: number;
      post?: number;
      look?: Look;
      lookOf?: (pane: number) => Look;
    } = {}
  ) {
    const { b, glass, at } = this;

    // Square to the line, on one side of it.
    const own = line.map((_, i): Spot => {
      const [p, q] = [
        line[Math.max(i - 1, 0)],
        line[Math.min(i + 1, line.length - 1)],
      ];

      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);

      return [(q[1] - p[1]) / long, -(q[0] - p[0]) / long];
    });

    // The side away from the boat's middle, going by halfway along.
    const half = Math.floor(line.length / 2);
    const [m, k] = [line[half], own[half]];
    const away = m[0] * k[0] + m[1] * k[1] < 0 ? -1 : 1;
    const ways = own.map(([u, v]): Spot => [u * away, v * away]);

    const place = (i: number, off: number, y: number, lean = 0): Vec => {
      const [u, v] = line[i];
      const [x, w] = ways[i];

      return at([u + x * (off + lean), v + w * (off + lean)], y);
    };

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];
      const [l0, l1, h0, h1] = [low(p), low(q), high(p), high(q)];

      for (const [a, c, k, m] of [
        [l0, l1, 0, sill],
        [h0 - head, h1 - head, 1, head],
      ]) {
        const lean = out * k;
        const inside = place(i, -1, a);

        b.use(frame).quad(
          inside,
          place(i - 1, 0.02, a, lean),
          place(i, 0.02, c, lean),
          place(i, 0.02, c + m, lean),
          place(i - 1, 0.02, a + m, lean)
        );
      }

      // Glass can't lean, so where the heads do it's halfway out.
      const station = (k: number): Station => {
        const [x, , z] = place(k, 0, 0, out / 2);
        const [e, , s] = at(ways[k], 0);

        return {
          at: [x, z],
          out: [e, s],
        };
      };

      glass.bay(station(i - 1), station(i), {
        bay: this.panes++,
        off: 0,
        foot: [l0 + sill, l1 + sill],
        head: [h0 - head, h1 - head],
        lookAt: lookOf?.(i - 1) ?? look,
      });
    }

    for (let i = 0; i < line.length; i++) {
      const [l, h] = [low(line[i]), high(line[i])];
      const [x, w] = ways[i];
      const k = post / 2;

      const foot = [
        [-k, -0.05],
        [k, -0.05],
        [k, 0.05],
        [-k, 0.05],
      ].map(([along, off]): Spot => [
        line[i][0] - w * along + x * off,
        line[i][1] + x * along + w * off,
      ]);

      const top = foot.map(([u, v]): Spot => [u + x * out, v + w * out]);
      b.use(frame).loft([this.ring(foot, l), this.ring(top, h)]);
    }

    return this;
  }

  /** A roof or a skirt of one between two outlines of as many places each. */
  skirt(
    outer: Spot[],
    low: (p: Spot) => number,
    inner: Spot[],
    high: number | ((p: Spot) => number),
    closed = false
  ) {
    const top = high instanceof Function ? high : () => high;
    const middle = outer.reduce((sum, [u]) => sum + u / outer.length, 0);

    for (let i = closed ? 0 : 1; i < outer.length; i++) {
      const j = (i + outer.length - 1) % outer.length;
      const [a, c, d, e] = [outer[j], outer[i], inner[i], inner[j]];
      const under = this.at([middle, 0], low(c) - 3);

      this.b.quad(
        under,
        this.at(a, low(a)),
        this.at(c, low(c)),
        this.at(d, top(d)),
        this.at(e, top(e))
      );
    }

    return this;
  }

  /** A flat roof, facing up, or a ceiling. */
  flat(outline: Spot[], y: number, down = false) {
    const middle = outline.reduce(
      ([a, c], [u, v]): Spot => [
        a + u / outline.length,
        c + v / outline.length,
      ],
      [0, 0]
    );

    const inside = this.at(middle, y + (down ? 5 : -5));

    for (let i = 0; i < outline.length; i++)
      this.b.triangle(
        inside,
        this.at(middle, y),
        this.at(outline[i], y),
        this.at(outline[(i + 1) % outline.length], y)
      );

    return this;
  }
}

/** Where the anchor's recess is, on either side of the bow. */
const ANCHOR = 16.4;

/** Half as wide as the bow is there, under the strake: hull()'s two rings. */
function bowAt(u: number, y: number) {
  const at = ([stern, bow, wide]: readonly [number, number, number]) =>
    halfAt(STERN + ((u - stern) / (bow - stern)) * (BOW - STERN)) * wide;

  const t = (y - 0.3) / (strakeAt(u) - 0.35 - 0.3);
  const [low, high] = [at(LOW), at(BELLY)];

  return low + (high - low) * t;
}

/** The hull, from the keel up to the sill of the windows round its deck. */
function hull(t: Boat) {
  const { b } = t;
  const foot = shaped(-15.5, 16.6, 0.78);
  const water = shaped(-17.3, 17.7, 0.95);
  const belly = shaped(...BELLY);
  const lip = shaped(-19.95, 19.8, 1.02);

  // It leans in over the strake but for the bow.
  const top = OUTLINE.map(([u, v]): Spot => {
    const lean = 0.9 + 0.08 * Math.min(Math.max((u - 6) / 10, 0), 1);

    return [u < 0 ? u * 0.972 : u * 0.992, v * lean];
  });

  const under =
    (by: number) =>
    ([u]: Spot) =>
      strakeAt(u) + by;

  b.use(0x4a4a4a).loft([t.ring(foot, -2.4), t.ring(water, -0.05)]);
  // What the tide leaves on it, then paint.
  b.use(0x575757).loft([t.ring(water, -0.05), t.ring(shaped(...LOW), 0.3)], {
    caps: false,
  });
  b.use(HULL).loft(
    [
      t.ring(shaped(...LOW), 0.3),
      t.ring(belly, under(-0.35)),
      t.ring(OUTLINE, under(0)),
    ],
    { caps: false }
  );
  b.use(STRAKE).loft(
    [
      t.ring(OUTLINE, under(0)),
      t.ring(lip, under(0.03)),
      t.ring(lip, under(0.2)),
      t.ring(OUTLINE, under(0.23)),
    ],
    { caps: false }
  );

  // The plates over it, some of them patched.
  OUTLINE.forEach((p, i) => {
    const j = (i + 1) % OUTLINE.length;
    const [q, r, s] = [OUTLINE[j], top[j], top[i]];
    const pale = p[0] > 9.5 && p[0] < 14.8 && p[1] > 0;
    const odd = ((i * 7919) % 13) - 6;
    b.use(pale ? 0xbdbdbd : PLATES + odd * 0x10101).quad(
      t.at([p[0], 0], 1),
      t.at(p, strakeAt(p[0]) + 0.23),
      t.at(q, strakeAt(q[0]) + 0.23),
      t.at(r, sillAt(r[0])),
      t.at(s, sillAt(s[0]))
    );
  });
  // Its deck, just under the sills.
  b.use(INSIDE);
  t.flat(top, 1.85);

  // Portholes, the scuppers and the anchor's recess either side of the bow.
  for (const u of [-9.4, -8.2, -5.9]) {
    const v = -halfAt(u) * 0.985 - 0.02;
    b.use(BLACK).cylinder(
      t.at([u, v + 0.2], 0.72),
      t.at([u, v - 0.03], 0.72),
      0.17
    );
  }

  for (const side of [-1, 1]) {
    // A panel lying on the plates there, `off` m out from them.
    const panel = (wide: number, tall: number, off: number) =>
      [
        [-wide, -tall],
        [wide, -tall],
        [wide, tall],
        [-wide, tall],
      ].map(([along, up]) => {
        const u = ANCHOR + along;
        const y = strakeAt(ANCHOR) - 0.78 + up;

        return t.at([u, (bowAt(u, y) + off) * side], y);
      });

    const back = t.at([ANCHOR - 1, 0], 1);

    for (const [tone, ring] of [
      [STRAKE, panel(0.62, 0.42, 0.04)],
      [BLACK, panel(0.48, 0.3, 0.06)],
      [WHITE, panel(0.1, 0.2, 0.08)],
    ] as const) {
      const [a, c, d, e] = ring;
      b.use(tone).quad(back, a, c, d, e);
    }
  }

  return top;
}

/** Where the harbour's side is the annex's, and past that a balcony. */
const ANNEX = [-4.5, 6.3] as const;
const BALCONY = -12.5;

/** The dining room all round the deck, under a roof that slopes in. */
function deck(t: Boat, top: Spot[]) {
  const { b } = t;
  const line = top.map(([u, v]): Spot => [u * 0.985, v * 0.955]);
  const port = (u: number) => u > ANNEX[0] + 0.5 && u < ANNEX[1] - 0.5;
  const sill = ([u]: Spot) => sillAt(u) - 0.04;
  const eave = ([u]: Spot) => eaveAt(u);

  // From the annex's front, round the bow to the stern and up to its back.
  const count = line.length;
  const from = line.findIndex(([u, v]) => v > 0 && port(u));
  const to = line.findLastIndex(([u, v]) => v > 0 && port(u));

  const own = Array.from(
    { length: count - (to - from) },
    (_, i) => line[(to + i) % count]
  );

  const fine = own.flatMap((p, i): Spot[] => {
    const q = own[i + 1];

    if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.35) return [p];

    return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]];
  });

  // The two ends' curves have places closer than panes are.
  const panes = fine.filter(
    (p, i) =>
      !i ||
      i === fine.length - 1 ||
      Math.hypot(p[0] - fine[i - 1][0], p[1] - fine[i - 1][1]) > 0.42
  );

  t.windows(panes, sill, eave, {
    lookOf: (i) => ((i * 31) % 7 < 2 ? GRIMY : GLASS),
  });

  const eaves = top.map(([u, v]): Spot => [u * 1.003, v * 1.0]);
  const edge = ([u]: Spot) => eaveAt(u) + 0.02;
  const cut = (keep: (p: Spot) => boolean) => eaves.filter(keep);

  /** Up the stern, from one side round to the other. */
  const aft = cut(([u]) => u < -1.2).toSorted((p, q) => order(p) - order(q));

  const upper = aft.map(([u, v]): Spot => [
    -1.3 + ((u + 1.3) * 15.9) / 18,
    v * 0.655,
  ]);

  b.use(BLACK);
  t.skirt(aft, edge, upper, 5.32);

  // Beside the tug's own house it's red, and round the bow glass, then flat.
  for (const side of [-1, 1]) {
    const mid = cut(
      ([u, v]) => u > -1.4 && u < 11.6 && Math.sign(v) === side
    ).toSorted(([p], [q]) => p - q);

    b.use(RED_ROOF);
    t.skirt(
      mid,
      edge,
      mid.map(([u, v]): Spot => [u, Math.min(Math.abs(v) - 0.5, 3.75) * side]),
      4.95
    );
  }

  const fore = cut(([u]) => u > 11.4).toSorted((p, q) => p[1] - q[1]);

  const inner = fore.map(([u, v]): Spot => [
    11.3 + ((u - 11.4) * 6.1) / 8.1,
    v * 0.68,
  ]);

  // Panels of plastic, some gone grey.
  for (let i = 1; i < fore.length; i++) {
    b.use(i % 4 === 1 ? 0x606060 : 0x565656);
    t.skirt([fore[i - 1], fore[i]], edge, [inner[i - 1], inner[i]], 5.55);
  }

  b.use(0x333333);
  t.flat(inner, 5.56);

  // Ceilings, and what's left of the tables.
  b.use(0x4c4c4c);
  t.flat(eaves, 4.02, true);
  furnish(
    t,
    [
      [-15, 1.6],
      [-14.6, -2],
      [-12.4, -3.2],
      [-12, 0.4],
      [-9.6, -3],
      [-9, 2.8],
      [-6.6, -3.2],
      [-6, 1.4],
      [13, -2.4],
      [13.4, 1.9],
      [15.4, -0.6],
    ],
    1.86
  );
  // The engine room's casing, and the stairs.
  b.use(0x5c5c5c);
  t.box([-3.5, 11], [-3, 3], [1.86, 4.02]);

  return upper;
}

/** Round the outline from the port side of the middle to the other. */
const order = ([u, v]: Spot) => Math.atan2(-(u + 1), v);

function furnish(t: Boat, spots: Spot[], floor: number) {
  for (const [u, v] of spots) {
    t.use(0x8a8a8a).box(
      [u - 0.45, u + 0.45],
      [v - 0.4, v + 0.4],
      [floor + 0.7, floor + 0.76]
    );
    t.use(0x2c2c2c).box(
      [u - 0.06, u + 0.06],
      [v - 0.06, v + 0.06],
      [floor, floor + 0.7]
    );

    for (const side of [-0.85, 0.85]) {
      const w = u + side;
      t.use(0x747474).box(
        [w - 0.2, w + 0.2],
        [v - 0.2, v + 0.2],
        [floor + 0.38, floor + 0.45]
      );
      t.box(
        [w + side * 0.2 - 0.03, w + side * 0.2 + 0.03],
        [v - 0.2, v + 0.2],
        [floor + 0.45, floor + 0.9]
      );
    }
  }
}

/** The dining room over the stern. */
function upstairs(t: Boat, outline: Spot[]) {
  const { b } = t;

  const line = outline.filter(
    (p, i) =>
      !i ||
      i === outline.length - 1 ||
      Math.hypot(p[0] - outline[i - 1][0], p[1] - outline[i - 1][1]) > 0.35
  );

  const fine = line.flatMap((p, i): Spot[] => {
    const q = line[i + 1];

    if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.2) return [p];

    return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]];
  });

  t.windows(
    fine,
    () => 5.28,
    () => 7.12,
    {
      lookOf: (i) => ((i * 17) % 9 < 2 ? GRIMY : GLASS),
    }
  );

  const grown = (by: number, back: number) =>
    outline.map(([u, v]): Spot => [
      -1.3 + (u + 1.3) * ((15.9 + back) / 15.9),
      v + Math.sign(v) * Math.min(by, Math.abs(v)),
    ]);

  // Its eaves, the roof up from them, and the flat of it.
  const eaves = grown(0.28, 0.35);
  const ridge = grown(-0.75, -0.9);
  b.use(BLACK);
  t.skirt(eaves, () => 7.08, eaves, 7.24);
  t.skirt(eaves, () => 7.24, ridge, 7.72);
  t.use(0x2d2d2d).flat(ridge, 7.72);
  t.use(0x4a4a4a).flat(eaves, 7.08, true);
  t.use(INSIDE).flat(outline, 5.3);
  t.use(RED).box([-1.45, -1.25], [-3.3, 3.3], [5.3, 7.6]);
  furnish(
    t,
    [
      [-15, 0.6],
      [-13, -1.3],
      [-12.4, 1.4],
      [-10, -1.5],
      [-9.4, 1.2],
      [-7, -1.4],
      [-6.4, 1.3],
      [-4, -0.6],
    ],
    5.3
  );

  // On top: a hatch, a lifebuoy, vents along the ridge and two air conditioners.
  t.use(WHITE).box([-10.1, -9.25], [-0.2, 0.75], [7.7, 7.95]);
  t.use(0x9c9c9c).box([-4.7, -3.9], [0.7, 1.5], [7.7, 7.95]);

  for (const u of [-15.6, -15, -14.3, -13.8, -11.5, -7.3])
    t.use(0x8c8c8c).box([u - 0.08, u + 0.08], [0.3, 0.46], [7.7, 7.9]);

  for (const u of [-5.3, -3.6])
    t.use(WHITE).box([u - 0.45, u + 0.45], [3.5, 3.85], [5.6, 6.3]);

  // The flue up the landward side, bent in over the eaves.
  b.sides = 6;
  t.use(WHITE);
  b.cylinder(t.at([-7.6, -4], 4.75), t.at([-7.6, -3.75], 5.2), 0.12);
  b.cylinder(t.at([-7.6, -3.75], 5.2), t.at([-7.75, -3.6], 7.75), 0.12);
  b.sides = 8;
}

/** The tug's own house: the saloon, the wheelhouse over it and the funnel. */
function house(t: Boat) {
  const { b } = t;

  /** Square behind and round in front, from the starboard side. */
  const nose = (
    back: number,
    front: number,
    half: number,
    round: number
  ): Spot[] => {
    const arc = Array.from({ length: 9 }, (_, i): Spot => {
      const angle = (-0.5 + i / 8) * Math.PI;

      return [front - round + Math.cos(angle) * round, Math.sin(angle) * half];
    });

    return [[back, -half], ...arc, [back, half]];
  };

  const saloon = nose(6.6, 11.65, 3.35, 2.7);
  b.use(RED).loft([t.ring(saloon, 4.6), t.ring(saloon, 5.62)]);
  t.windows(
    saloon,
    () => 5.6,
    () => 6.72,
    {
      frame: 0xa9a9a9,
      sill: 0.06,
      head: 0.08,
      post: 0.13,
    }
  );
  t.use(0x3a3a3a).flat(nose(6.6, 11.3, 3, 2.5), 5.63);
  t.use(BLACK).skirt(nose(6.6, 12.1, 3.75, 2.9), () => 6.7, saloon, 7.06);
  t.flat(nose(6.6, 12.1, 3.75, 2.9), 6.7, true);
  t.use(0x343434).flat(saloon, 7.06);
  // Its sides, back as far as the saloon's, with a window or two in each.
  t.use(RED).box([-1.25, 6.7], [-3.8, 3.8], [4.6, 7.02]);

  for (const side of [-1, 1])
    for (const [u, w] of [
      [-0.35, 0.55],
      [0.85, 0.55],
      [2.5, 0.85],
      [4.4, 0.85],
      [6, 0.45],
    ]) {
      const v = 3.8 * side;
      t.use(0xb0b0b0).box(
        [u - w - 0.06, u + w + 0.06],
        [v - 0.03, v + 0.03],
        [5.5, 6.66]
      );
      t.use(0x1c1c1c).box([u - w, u + w], [v - 0.05, v + 0.05], [5.56, 6.6]);
    }

  // The terrace on its roof, in behind a low wall.
  t.use(DECKING).box([-1.25, 3.4], [-3.75, 3.75], [7.02, 7.08]);
  t.use(RED).box([-1.4, -1.25], [-3.8, 3.8], [7.02, 7.55]);

  // The wheelhouse, out to the sides at the back and round at the front.
  t.use(RED).box([3.9, 6.6], [-3.95, 3.95], [7.02, 9.42]);

  for (const side of [-1, 1]) {
    const v = 3.95 * side;
    t.use(0xb0b0b0).box([4.55, 5.95], [v - 0.03, v + 0.03], [7.98, 9.12]);
    t.use(0x232323).box([4.62, 5.88], [v - 0.05, v + 0.05], [8.05, 9.05]);
    const [a, c] = [2.95 * side, 3.7 * side];
    t.use(0xb0b0b0).box(
      [6.58, 6.63],
      [Math.min(a, c), Math.max(a, c)],
      [7.98, 9.12]
    );
    t.use(0x232323).box(
      [6.6, 6.66],
      [Math.min(a, c) + 0.06, Math.max(a, c) - 0.06],
      [8.05, 9.05]
    );
  }

  const wheel = nose(6.5, 10.8, 2.7, 2.3);
  b.use(RED).loft([t.ring(wheel, 7.02), t.ring(wheel, 7.98)]);
  t.windows(
    wheel,
    () => 7.96,
    () => 9.42,
    {
      out: 0.32,
      sill: 0.1,
      head: 0.1,
      frame: 0x3c3c3c,
      post: 0.1,
    }
  );
  t.use(INSIDE).flat(wheel, 7.99);
  t.use(0x5a5a5a).box([9.1, 9.7], [-1.5, 1.5], [7.99, 8.8]);

  const brim = nose(3.8, 11.35, 3.05, 2.6);
  b.use(RED).loft([t.ring(brim, 9.4), t.ring(brim, 9.58)]);
  t.use(0x2f2f2f).flat(nose(3.9, 11.25, 2.95, 2.5), 9.59);
  t.use(RED).box([3.8, 6.7], [-4.05, 4.05], [9.4, 9.58]);
  t.use(0x2f2f2f).box([3.88, 6.62], [-3.97, 3.97], [9.57, 9.6]);
  t.use(0xa4a4a4).box([7.2, 8.6], [-0.6, 0.7], [9.59, 9.75]);

  // The funnel, with a flat lid, and the stack that's really used.
  const oval = (long: number, wide: number) =>
    Array.from({ length: 16 }, (_, i): Spot => {
      const angle = (i / 16) * Math.PI * 2;

      return [3.55 + Math.cos(angle) * long, Math.sin(angle) * wide];
    });

  b.use(RED).loft([
    t.ring(oval(1.95, 1.22), 7.05),
    t.ring(oval(1.95, 1.22), 9.86),
  ]);
  b.use(WHITE).loft([
    t.ring(oval(2.06, 1.33), 9.86),
    t.ring(oval(1.9, 1.17), 10.06),
  ]);
  b.use(RED).cylinder(t.at([4.2, 0.3], 10), t.at([4.2, 0.3], 11.15), 0.27);
  b.cylinder(t.at([4.2, 0.3], 11.15), t.at([4.2, 0.3], 11.35), 0.36);
  b.use(BLACK).cylinder(t.at([4.2, 0.3], 11.3), t.at([4.2, 0.3], 11.37), 0.24);
  b.sides = 5;
  b.use(WHITE).cylinder(
    t.at([7.05, -0.9], 9.55),
    t.at([7.05, -0.9], 12.6),
    0.05
  );
  b.sides = 8;
}

/** The dining room over the water, and the balcony behind it. */
function annex(t: Boat) {
  const { b } = t;
  const [back, front] = ANNEX;
  const [near, far] = [4.6, 7.55];
  t.use(TAN).box([back, front], [near, far], [0.95, 2.12]);
  t.use(0x2a2a2a).box(
    [back + 0.1, front - 0.1],
    [near, far - 0.1],
    [0.75, 0.95]
  );

  const side = Array.from({ length: 10 }, (_, i): Spot => [
    front - ((front - back) * i) / 9,
    far - 0.03,
  ]);

  t.windows(
    side,
    () => 2.1,
    () => 3.3,
    { frame: 0x3a3a3a, look: GRIMY }
  );

  // Its ends go up to the slope of the roof, a window in the front one.
  for (const [u, dir] of [
    [front, 1],
    [back, -1],
  ]) {
    const end = (off: number, y: (v: number) => number, v0 = near, v1 = far) =>
      [v0, v1].map((v) => t.at([u + off * dir, v], y(v)));

    const roof = (v: number) => 4.66 - ((v - near) / (far - near)) * 1.3;
    const [a, c] = end(0, () => 2.1);
    const [d, e] = end(0, roof);
    b.use(TAN).quad(t.at([u - dir, 6], 2), a, c, e, d);
    const [f, g] = end(0.03, () => 2.3, 5.4, 7.1);
    const [h, i] = end(0.03, () => 3.2, 5.4, 7.1);
    b.use(0x202020).quad(t.at([u - dir, 6], 2), f, g, i, h);
  }

  b.use(RED_ROOF).slab(
    [
      t.at([back - 0.15, 4.3], 4.8),
      t.at([front + 0.15, 4.3], 4.8),
      t.at([front + 0.15, 7.95], 3.2),
      t.at([back - 0.15, 7.95], 3.2),
    ],
    [0, 0.12, 0]
  );
  t.use(INSIDE).flat(
    [
      [back, near],
      [front, near],
      [front, far],
      [back, far],
    ],
    2.13
  );
  t.use(0x5a5a5a).box([back, front], [4.3, 4.6], [1.8, 4.5]);

  // The balcony's floor, the wall round it and its tables.
  t.use(0x3c3c3c).box([BALCONY, back], [4.6, 7.2], [0.92, 1.1]);
  t.use(TAN).box([BALCONY, back], [7.2, 7.32], [0.85, 2.05]);
  t.box([BALCONY, BALCONY + 0.1], [4.9, 7.2], [0.85, 1.5]);
  t.use(WHITE).box([BALCONY, back], [7.17, 7.35], [2.05, 2.11]);

  for (const u of [-11.4, -9, -6.6])
    t.use(RED_ROOF).box([u - 0.7, u + 0.7], [6.35, 6.95], [1.1, 1.75]);
}

export const tugboat: Monument = {
  id: "tugboat",
  name: "The tug at Freyberg Beach",
  site: Shore.site(MIDDLE),
  create() {
    const t = new Boat();
    const top = hull(t);
    upstairs(t, deck(t, top));
    house(t);
    annex(t);

    return { solid: t.b.build(), glass: t.glass.build() };
  },
};

/** Where on the plan a place on it is, for what's tied to it. */
export const aboard = (u: number, v: number): Plan => [
  MIDDLE[0] + u * COS - v * SIN,
  MIDDLE[1] + u * SIN + v * COS,
];

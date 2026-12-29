import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign } from "./letters";
import { type Place, sub, unit } from "./plan";
import type { Look, PaneBuilder, Station } from "./shapes";

// What's fixed to a wall that's already there: boards, timbers, windows,
// doors, railings and cornices, laid out on the wall's own face. `along` is
// metres from its left end as it's seen from outside, `up` is height, and
// `off` is how far out from it.

export type Spot = readonly [along: number, up: number];

type Span = readonly [low: number, high: number];

export type Hole = readonly [l: number, r: number, low: number, high: number];

/** How far out from a wall its cladding is, so the two don't fight. */
const SKIN = 0.04;

/** Panes over a wall that has no hole behind them. */
const DARK_GLASS: Look = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

/** What shows through them, by day. */
const DIM = 0x303030;

interface WindowStyle {
  /** The grey of its frame, and how wide that is, m. */
  trim: number;
  wide?: number;
  /** Panes across, and up. */
  across?: number;
  up?: number;
  /** How bright it is at night. */
  lit?: number;
  /** How much higher its middle is than its sides, for a pointed head. */
  point?: number;
  /** How far out the glass is. */
  off?: number;
  /** Whether it has a sill that stands out. */
  sill?: boolean;
}

/**
 * The four corners of each length of a line `wide` m wide, mitred where one
 * length meets the next unless it doubles back.
 */
function stroke(spots: Spot[], wide: number) {
  const last = spots.length - 1;

  const ways = spots.slice(1).map((q, i): Spot => {
    const p = spots[i];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
  });

  const closed =
    Math.hypot(spots[0][0] - spots[last][0], spots[0][1] - spots[last][1]) <
    1e-6;

  // Half the line's width, across the joint between two lengths.
  const across = (i: number, own: Spot): Spot => {
    const joined = closed ? (i + last) % last : i;
    const p = ways[closed ? (joined + last - 1) % last : i - 1] ?? own;
    const q = ways[joined] ?? own;
    const k = 1 + p[0] * q[0] + p[1] * q[1];

    const [du, dy] =
      k < 0.7 ? [-own[1], own[0]] : [-(p[1] + q[1]) / k, (p[0] + q[0]) / k];

    return [(du * wide) / 2, (dy * wide) / 2];
  };

  return ways.map((way, i): Spot[] => {
    const [p, q] = [spots[i], spots[i + 1]];
    const [m, n] = [across(i, way), across(i + 1, way)];

    return [
      [p[0] - m[0], p[1] - m[1]],
      [q[0] - n[0], q[1] - n[1]],
      [q[0] + n[0], q[1] + n[1]],
      [p[0] + m[0], p[1] + m[1]],
    ];
  });
}

export class Front {
  readonly length: number;
  readonly way: Place;
  readonly out: Place;

  constructor(
    private b: ModelBuilder,
    private glass: PaneBuilder,
    readonly start: Place,
    end: Place
  ) {
    this.length = Math.hypot(...sub(end, start));
    this.way = unit(sub(end, start));
    this.out = [-this.way[1], this.way[0]];
  }

  place(along: number, off = 0): Place {
    return [
      this.start[0] + this.way[0] * along + this.out[0] * off,
      this.start[1] + this.way[1] * along + this.out[1] * off,
    ];
  }

  at(along: number, up: number, off = 0): Vec {
    const [x, z] = this.place(along, off);

    return [x, up, z];
  }

  station(along: number): Station {
    return { at: this.place(along), out: this.out };
  }

  /** A flat convex shape on the wall. */
  shape(tone: number, spots: Spot[], off = SKIN, glow = 0) {
    const points = spots.map(([u, y]) => this.at(u, y, off));

    const [u, y] = [0, 1].map(
      (k) => spots.reduce((sum, s) => sum + s[k], 0) / spots.length
    );

    this.b.use(tone, glow);
    this.b.polygon(this.at(u, y, off - 5), points);
  }

  panel(tone: number, [l, r]: Span, [low, high]: Span, off = SKIN, glow = 0) {
    this.shape(
      tone,
      [
        [l, low],
        [r, low],
        [r, high],
        [l, high],
      ],
      off,
      glow
    );
  }

  /** A painted line through some spots. */
  line(tone: number, spots: Spot[], wide: number, off = SKIN, glow = 0) {
    for (const part of stroke(spots, wide)) this.shape(tone, part, off, glow);
  }

  /**
   * Cladding over all of a part of the wall but its holes, which are left,
   * right, foot and head. In courses `course` m high, what's behind it shows
   * as the joints between them.
   */
  clad(
    tone: number | ((row: number) => number),
    [l, r]: Span,
    [low, high]: Span,
    holes: readonly Hole[] = [],
    { off = SKIN, course = 0, joint = 0.05 } = {}
  ) {
    const rows = course ? Math.ceil((high - low) / course - 0.01) : 1;
    const rise = course || high - low;

    for (let row = 0; row < rows; row++) {
      const y = low + row * rise;
      const top = Math.min(y + rise - (course ? joint : 0), high);
      const cut = holes.filter((h) => h[2] < top && h[3] > y);
      const edges = new Set([l, r]);

      for (const u of cut.flatMap((h) => [h[0], h[1]]))
        if (u > l && u < r) edges.add(u);

      const at = [...edges].sort((p, q) => p - q);

      for (let i = 1; i < at.length; i++) {
        const middle = (at[i - 1] + at[i]) / 2;
        let from = y;

        const over = cut
          .filter((h) => h[0] < middle && h[1] > middle)
          .sort((p, q) => p[2] - q[2]);

        const fill = (to: number) => {
          if (to > from + 0.01)
            this.panel(
              tone instanceof Function ? tone(row) : tone,
              [at[i - 1], at[i]],
              [from, to],
              off
            );
        };

        for (const [, , foot, head] of over) {
          fill(foot);
          from = Math.max(from, head);
        }

        fill(top);
      }
    }
  }

  /** A timber on the wall from one spot to another: its face and long edges. */
  stick(
    tone: number,
    p: Spot,
    q: Spot,
    wide: number,
    { off = SKIN, deep = 0.05 } = {}
  ) {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const k = wide / 2 / length;
    const [du, dy] = [-(q[1] - p[1]) * k, (q[0] - p[0]) * k];
    const far = off + deep;
    const middle = this.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, off - 0.2);
    this.b.use(tone);

    const edge = (side: number, out: number): [Vec, Vec] => [
      this.at(p[0] + du * side, p[1] + dy * side, out),
      this.at(q[0] + du * side, q[1] + dy * side, out),
    ];

    const [a, c] = edge(-1, far);
    const [d, e] = edge(1, far);
    this.b.quad(middle, a, c, e, d);

    for (const side of [-1, 1]) {
      const [near, last] = edge(side, off);
      const [n, l] = edge(side, far);
      this.b.quad(middle, near, last, l, n);
    }
  }

  /** Timbers from spot to spot. */
  sticks(tone: number, wide: number, runs: [Spot, Spot][], style = {}) {
    for (const [p, q] of runs) this.stick(tone, p, q, wide, style);
  }

  /** An X of timbers in a panel. */
  cross(tone: number, [l, r]: Span, [low, high]: Span, wide: number) {
    this.stick(tone, [l, low], [r, high], wide, { deep: 0.04 });
    this.stick(tone, [l, high], [r, low], wide, { deep: 0.045 });
  }

  /** Something square standing out from the wall. */
  box(
    tone: number,
    [l, r]: Span,
    [low, high]: Span,
    [near, far]: Span,
    glow = 0
  ) {
    this.b.use(tone, glow);
    this.b.loft(
      [l, r].map((u): Vec[] => [
        this.at(u, low, near),
        this.at(u, low, far),
        this.at(u, high, far),
        this.at(u, high, near),
      ])
    );
  }

  /** A cornice, or whatever else keeps one outline (off, up) along the wall. */
  mould(tone: number, [l, r]: Span, outline: Spot[], glow = 0) {
    this.b.use(tone, glow);
    this.b.loft(
      [l, r].map((u) => outline.map(([off, y]) => this.at(u, y, off)))
    );
  }

  /**
   * A band that rises from `spring` at both ends to `crest` in the middle, as
   * over a door or on a pediment.
   */
  arch(
    tone: number,
    [l, r]: Span,
    [spring, crest]: Span,
    [near, far]: Span,
    thick: number,
    { parts = 7, glow = 0 } = {}
  ) {
    this.b.use(tone, glow);
    this.b.loft(
      this.arc([l, r], [spring, crest], parts).map(([u, y]): Vec[] => [
        this.at(u, y - thick, near),
        this.at(u, y - thick, far),
        this.at(u, y, far),
        this.at(u, y, near),
      ])
    );
  }

  /** The spots along such a curve, left to right: part of a circle. */
  arc([l, r]: Span, [spring, crest]: Span, parts = 10): Spot[] {
    const half = (r - l) / 2;
    const rise = crest - spring;
    const radius = (half * half + rise * rise) / (2 * rise);
    const most = Math.asin(Math.min(half / radius, 1));

    return Array.from({ length: parts + 1 }, (_, i): Spot => {
      const turn = most * ((2 * i) / parts - 1);

      return [
        l + half + radius * Math.sin(turn),
        crest - radius * (1 - Math.cos(turn)),
      ];
    });
  }

  /**
   * A bracket under something: a thin plate whose edge runs through `spots`
   * (off, up) from the wall outward, with its top out of sight.
   */
  bracket(tone: number, along: number, half: number, spots: Spot[]) {
    this.b.use(tone);
    const top = Math.max(...spots.map(([, y]) => y));
    const [off] = spots[0];
    const outline: Spot[] = [...spots, [off, top]];
    const inside = this.at(along, top + 0.2, off);

    const side = (u: number) => outline.map(([o, y]) => this.at(u, y, o));

    const [l, r] = [side(along - half), side(along + half)];
    this.b.polygon(inside, l);
    this.b.polygon(inside, r);

    for (let i = 1; i < spots.length; i++)
      this.b.quad(inside, l[i - 1], l[i], r[i], r[i - 1]);
  }

  /** A square bar from place to place: along, up and out. */
  bar(
    tone: number,
    p: readonly [number, number, number],
    q: readonly [number, number, number],
    half: number
  ) {
    this.b.use(tone);
    const [a, c] = [this.at(...p), this.at(...q)];
    const d = [0, 1, 2].map((k) => c[k] - a[k]);
    const flat = Math.hypot(d[0], d[2]);

    // Square to the bar: level, and square to that.
    const side =
      flat < 1e-3 ? [1, 0, 0] : [(-d[2] / flat) * 1, 0, (d[0] / flat) * 1];

    const length = Math.hypot(...d);

    const over = [
      (d[1] * side[2] - d[2] * side[1]) / length,
      (d[2] * side[0] - d[0] * side[2]) / length,
      (d[0] * side[1] - d[1] * side[0]) / length,
    ];

    this.b.loft(
      [a, c].map((end) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([m, n]): Vec => [
          end[0] + (side[0] * m + over[0] * n) * half,
          end[1] + (side[1] * m + over[1] * n) * half,
          end[2] + (side[2] * m + over[2] * n) * half,
        ])
      ),
      { caps: false }
    );
  }

  /** A window or a glazed door, with its frame round it. */
  window(
    [l, r]: Span,
    [low, high]: Span,
    {
      trim,
      wide = 0.12,
      across = 1,
      up = 2,
      lit = 0,
      point = 0,
      off = SKIN,
      sill = true,
    }: WindowStyle
  ) {
    const middle = (l + r) / 2;

    const head = (u: number) =>
      high + point * (1 - Math.abs(u - middle) / (middle - l));

    const outline: Spot[] = [
      [l, low],
      [r, low],
      [r, high],
    ];

    if (point) outline.push([middle, high + point]);
    outline.push([l, high]);
    this.shape(DIM, outline, off + 0.01, lit);

    // Two halves, for a head that comes to a point.
    const bays = point ? Math.max(2, across) : across;
    const at = (i: number) => l + ((r - l) * i) / bays;

    for (let i = 0; i < bays; i++)
      this.glass.bay(this.station(at(i)), this.station(at(i + 1)), {
        bay: i,
        off: off + 0.04,
        foot: [low, low],
        head: [head(at(i)), head(at(i + 1))],
        sill: low,
        rise: (high - low) / up,
        lookAt: DARK_GLASS,
      });

    const style = { off, deep: 0.08 };
    const k = wide / 2;
    this.stick(trim, [l - k, low], [l - k, high + k], wide, style);
    this.stick(trim, [r + k, low], [r + k, high + k], wide, style);

    if (point) {
      this.stick(
        trim,
        [l - wide, high],
        [middle, high + point + k],
        wide,
        style
      );
      this.stick(
        trim,
        [middle, high + point + k],
        [r + wide, high],
        wide,
        style
      );
    } else
      this.stick(trim, [l - wide, high + k], [r + wide, high + k], wide, style);

    if (sill)
      this.stick(
        trim,
        [l - wide * 1.3, low - 0.05],
        [r + wide * 1.3, low - 0.05],
        0.1,
        { off, deep: 0.14 }
      );
  }

  /** A solid door or a boarded one, with its frame, up to a point if it has one. */
  door(
    [l, r]: Span,
    [low, high]: Span,
    {
      tone,
      trim,
      wide = 0.14,
      point = 0,
      leaves = 2,
      off = SKIN,
    }: {
      tone: number;
      trim: number;
      wide?: number;
      point?: number;
      leaves?: number;
      off?: number;
    }
  ) {
    const middle = (l + r) / 2;

    const outline: Spot[] = [
      [l, low],
      [r, low],
      [r, high],
    ];

    if (point) outline.push([middle, high + point]);
    outline.push([l, high]);
    this.shape(tone, outline, off + 0.015);
    const style = { off, deep: 0.08 };
    const k = wide / 2;
    this.stick(trim, [l - k, low], [l - k, high], wide, style);
    this.stick(trim, [r + k, low], [r + k, high], wide, style);
    const top: Spot = [middle, high + point + k];
    this.stick(trim, [l - wide, high + (point ? 0 : k)], top, wide, style);
    this.stick(trim, top, [r + wide, high + (point ? 0 : k)], wide, style);

    for (let i = 1; i < leaves; i++) {
      const u = l + ((r - l) * i) / leaves;
      this.stick(trim, [u, low], [u, high + point], 0.04, {
        off,
        deep: 0.03,
      });
    }
  }

  /** A timber railing with an X in each bay, `off` out from the wall. */
  balustrade(
    tone: number,
    [l, r]: Span,
    [foot, top]: Span,
    off: number,
    bays: number,
    { post = 0.06, thin = 0.03 } = {}
  ) {
    for (let i = 0; i <= bays; i++) {
      const u = l + ((r - l) * i) / bays;
      this.bar(tone, [u, foot, off], [u, top + 0.06, off], post);

      if (i === bays) continue;
      const v = l + ((r - l) * (i + 1)) / bays;
      const [low, high] = [foot + 0.14, top - 0.06];
      this.bar(tone, [u, low, off], [v, high, off], thin);
      this.bar(tone, [u, high, off], [v, low, off], thin);
    }

    this.bar(tone, [l, top, off], [r, top, off], post * 0.8);
    this.bar(tone, [l, foot + 0.14, off], [r, foot + 0.14, off], thin * 1.2);
  }

  /** Slats and a cap over an opening, sloping out and down. */
  awning(tone: number, [l, r]: Span, [low, high]: Span, reach: number) {
    this.mould(
      tone,
      [l, r],
      [
        [SKIN, high],
        [reach, low + 0.06],
        [reach, low],
        [SKIN, high - 0.08],
      ]
    );
  }
}

/** A wall that bends: `along` goes round all of it, left to right. */
export class Bend {
  readonly length: number;
  readonly fronts: Front[];
  private outs: Place[];
  private starts: number[] = [];

  constructor(
    private b: ModelBuilder,
    glass: PaneBuilder,
    private corners: Place[]
  ) {
    this.fronts = corners
      .slice(1)
      .map((p, i) => new Front(b, glass, corners[i], p));

    let sum = 0;

    for (const { length } of this.fronts) {
      this.starts.push(sum);
      sum += length;
    }

    this.length = sum;

    // At a corner, out is between its two walls, and further to keep both.
    this.outs = corners.map((_, i): Place => {
      const p = (this.fronts[i - 1] ?? this.fronts[i]).out;
      const q = (this.fronts[i] ?? this.fronts[i - 1]).out;
      const k = 1 + p[0] * q[0] + p[1] * q[1];

      return [(p[0] + q[0]) / k, (p[1] + q[1]) / k];
    });
  }

  at(along: number, up: number, off = 0): Vec {
    let i = this.fronts.length - 1;

    while (i && this.starts[i] > along) i--;
    const t = (along - this.starts[i]) / this.fronts[i].length;

    const [x, z] = [0, 1].map((k) => {
      const [p, q] = [i, i + 1].map(
        (n) => this.corners[n][k] + this.outs[n][k] * off
      );

      return p + (q - p) * t;
    });

    return [x, up, z];
  }

  /** Where it has to be cut to go round its corners from `l` to `r`. */
  private cuts([l, r]: Span) {
    return [l, ...this.starts.filter((u) => u > l && u < r), r];
  }

  mould(tone: number, span: Span, outline: Spot[], glow = 0) {
    this.b.use(tone, glow);
    this.b.loft(
      this.cuts(span).map((u) => outline.map(([off, y]) => this.at(u, y, off)))
    );
  }

  shape(tone: number, spots: Spot[], off = SKIN, glow = 0) {
    const [u, y] = [0, 1].map(
      (k) => spots.reduce((sum, s) => sum + s[k], 0) / spots.length
    );

    this.b.use(tone, glow);
    this.b.polygon(
      this.at(u, y, off - 3),
      spots.map((s) => this.at(s[0], s[1], off))
    );
  }

  /** A painted band, its heights at each end or by where. */
  band(
    tone: number,
    span: Span,
    low: (along: number) => number,
    high: (along: number) => number,
    off = SKIN,
    glow = 0
  ) {
    const cuts = this.cuts(span);

    for (let i = 1; i < cuts.length; i++) {
      const [u, v] = [cuts[i - 1], cuts[i]];
      this.shape(
        tone,
        [
          [u, low(u)],
          [v, low(v)],
          [v, high(v)],
          [u, high(u)],
        ],
        off,
        glow
      );
    }
  }

  /** A painted line through some spots. */
  line(tone: number, spots: Spot[], wide: number, off = SKIN) {
    for (const part of stroke(spots, wide)) this.shape(tone, part, off);
  }
}

/** A wall's front, clear of the sills that the blocks have under their windows. */
export function wallFront(
  b: ModelBuilder,
  glass: PaneBuilder,
  p: Place,
  q: Place,
  clear = 0.07
) {
  const [x, z] = unit(sub(q, p));

  return new Front(
    b,
    glass,
    [p[0] - z * clear, p[1] + x * clear],
    [q[0] - z * clear, q[1] + x * clear]
  );
}

/** Puts only the faces of the letters it's given into another model. */
class Faces extends ModelBuilder {
  constructor(
    private model: ModelBuilder,
    private place: (p: Vec) => Vec = (p) => p
  ) {
    super();
  }

  override slab(outline: Vec[], [x, y, z]: Vec) {
    this.model.polygon(
      this.place(outline[0]),
      outline.map((p) => this.place([p[0] + x, p[1] + y, p[2] + z]))
    );
  }
}

/** A small sign: sign()'s letters without their edges, a sixth of the work. */
export function painted(
  b: ModelBuilder,
  text: string,
  start: Vec,
  way: Place,
  { size, weight = 0.18 }: { size: number; weight?: number }
) {
  sign(new Faces(b), text, start, way, { size, weight, depth: 0.03 });
}

/** The same, turned to read up the wall from [along, up], `off` m out. */
export function paintedUp(
  b: ModelBuilder,
  text: string,
  front: Front,
  [along, up]: Spot,
  off: number,
  { size, weight = 0.18 }: { size: number; weight?: number }
) {
  const turned = new Faces(b, ([x, y, z]) =>
    front.at(along - y, up + x, off + z)
  );

  sign(turned, text, [0, 0, 0], [1, 0], { size, weight, depth: 0.03 });
}

/** A turned finial that comes to a spike, standing on `foot`. */
export function finial(
  b: ModelBuilder,
  tone: number,
  [x, y, z]: Vec,
  tall: number,
  wide = 0.08
) {
  b.use(tone);

  const ring = (up: number, half: number): Vec[] => [
    [x - half, y + up, z - half],
    [x + half, y + up, z - half],
    [x + half, y + up, z + half],
    [x - half, y + up, z + half],
  ];

  b.loft(
    [
      ring(0, wide),
      ring(tall * 0.45, wide),
      ring(tall * 0.5, wide * 1.7),
      ring(tall * 0.55, wide * 0.9),
      ring(tall, 0.012),
    ],
    { caps: false }
  );
}

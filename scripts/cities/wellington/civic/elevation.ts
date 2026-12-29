import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sign, widthOf } from "./letters";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";

// Old fronts, set out as a drawing of one is: metres along the wall from its
// left end as it's seen from the street, metres up, and metres out from it.

export type Span = readonly [from: number, to: number];

type Font = Parameters<typeof widthOf>[1];

type Spot = readonly [along: number, up: number, out: number];

/**
 * An opening in a wall. `rise` is how far an arched head goes up at its
 * middle, to a point if it's `pointed`.
 */
export interface Opening {
  u: Span;
  y: Span;
  rise?: number;
  pointed?: boolean;
}

const DIM: Look = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

/** Steps round half a circle: enough that a doorway's arch looks round. */
const STEPS = 10;

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  let n = Math.round(seed) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/** Round an arched head from left to right, along and up. */
export function head({
  u: [l, r],
  y: [, top],
  rise = 0,
  pointed = false,
}: Opening): Span[] {
  if (!rise)
    return [
      [l, top],
      [r, top],
    ];

  const half = (r - l) / 2;

  if (pointed) {
    const radius = (half ** 2 + rise ** 2) / (2 * half);
    const reach = Math.asin(rise / radius);
    const steps = half > 1.2 ? 5 : half > 0.75 ? 3 : 2;

    const left = Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = (reach * i) / steps;

      return [
        l + radius - Math.cos(angle) * radius,
        top - rise + Math.sin(angle) * radius,
      ];
    });

    return [
      ...left,
      ...left
        .slice(0, -1)
        .reverse()
        .map(([u, y]): Span => [l + r - u, y]),
    ];
  }

  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const reach = Math.asin(Math.min(half / radius, 1));
  const turn = rise > half ? Math.PI - reach : reach;
  const steps = Math.max(4, Math.round((STEPS * turn * 2) / Math.PI));

  return Array.from(
    { length: steps + 1 },
    (_, i): readonly [number, number] => {
      const angle = -turn + (2 * turn * i) / steps;

      return [
        l + half + Math.sin(angle) * radius,
        top - radius + Math.cos(angle) * radius,
      ];
    }
  );
}

/** Letters as their faces alone, for signs too flat or too small for sides. */
class FlatLetters extends ModelBuilder {
  constructor(private readonly onto: ModelBuilder) {
    super();
  }

  override slab([p, q, r, s]: Vec[], [x, y, z]: Vec) {
    const out = ([a, b, c]: Vec): Vec => [a + x, b + y, c + z];

    this.onto.quad(p, out(p), out(q), out(r), out(s));
  }
}

/** Which faces a block has: some are up against others, or never seen. */
type Faces = "all" | "upright" | "hung";

export class Elevation {
  readonly length: number;
  private readonly way: Place;

  constructor(
    readonly b: ModelBuilder,
    private readonly start: Place,
    private readonly end: Place
  ) {
    const [dx, dz] = [end[0] - start[0], end[1] - start[1]];
    this.length = Math.hypot(dx, dz);
    this.way = [dx / this.length, dz / this.length];
  }

  at([u, y, v]: Spot): Vec {
    const [dx, dz] = this.way;

    return [
      this.start[0] + dx * u - dz * v,
      y,
      this.start[1] + dz * u + dx * v,
    ];
  }

  /** On plan, `u` along and `v` out. */
  place(u: number, v: number): Place {
    const [x, , z] = this.at([u, 0, v]);

    return [x, z];
  }

  /** A flat convex shape that faces the way of `facing`. */
  face(points: Spot[], facing: Spot) {
    const middle = [0, 1, 2].map(
      (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length
    );

    this.b.polygon(
      this.at([
        middle[0] - facing[0],
        middle[1] - facing[1],
        middle[2] - facing[2],
      ]),
      points.map((p) => this.at(p))
    );
  }

  /** What stands out from the wall, `v` m: a pilaster, a sill or a panel. */
  block(
    [l, r]: Span,
    [low, high]: Span,
    v: number,
    back = 0,
    faces: Faces = "all"
  ) {
    this.moulding(
      [l, r],
      [
        ...(faces === "upright" ? [] : [[back, low] as const]),
        [v, low],
        [v, high],
        ...(faces === "all" ? [[back, high] as const] : []),
      ],
      false
    );

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      this.face(
        [
          [u, low, back],
          [u, low, v],
          [u, high, v],
          [u, high, back],
        ],
        [side, 0, 0]
      );
  }

  /** An outline of [out, up], from its foot round to its top, run along the wall. */
  moulding([l, r]: Span, outline: Span[], ends = true) {
    const middle = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;

    for (let i = 1; i < outline.length; i++) {
      const [[v, y], [w, z]] = [outline[i - 1], outline[i]];

      // It faces out, or up or down if it's flat: to the right going round.
      this.face(
        [
          [l, y, v],
          [r, y, v],
          [r, z, w],
          [l, z, w],
        ],
        v === w && y === z ? [0, y - middle, 1] : [0, v - w, z - y]
      );
    }

    if (!ends) return;

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      this.face(
        outline.map(([v, y]): Spot => [u, y, v]),
        [side, 0, 0]
      );
  }

  /** A flat convex shape on the wall, `v` m thick, from [along, up]s. */
  shape(points: Span[], v: number, back = 0) {
    this.face(
      points.map(([u, y]): Spot => [u, y, v]),
      [0, 0, 1]
    );

    const middle = [0, 1].map(
      (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length
    );

    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];

      this.face(
        [
          [p[0], p[1], back],
          [q[0], q[1], back],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [(p[0] + q[0]) / 2 - middle[0], (p[1] + q[1]) / 2 - middle[1], 0]
      );
    });
  }

  /**
   * A band that follows a line of [along, up]s, `wide` m over or left of it:
   * without `under`, its lower side's left out, where something else is.
   */
  band(line: readonly Span[], wide: number, v: number, back = 0, under = true) {
    const over = line.map((p, i): Span => {
      const [a, c] = [
        line[Math.max(i - 1, 0)],
        line[Math.min(i + 1, line.length - 1)],
      ];

      const [du, dy] = [c[0] - a[0], c[1] - a[1]];
      const length = Math.hypot(du, dy);

      return [p[0] - (dy / length) * wide, p[1] + (du / length) * wide];
    });

    this.strip(line, over, v, back, under);
  }

  /** What's between two lines that keep pace with each other, `v` m thick. */
  private strip(
    line: readonly Span[],
    over: readonly Span[],
    v: number,
    back: number,
    under = true
  ) {
    for (let i = 1; i < line.length; i++) {
      const [p, q, s, t] = [line[i - 1], line[i], over[i], over[i - 1]];

      this.face(
        [p, q, s, t].map(([u, y]): Spot => [u, y, v]),
        [0, 0, 1]
      );

      for (const [[a, c], [d, e], side] of [
        [p, q, -1],
        [t, s, 1],
      ] as const) {
        if (side < 0 && !under) continue;

        if (Math.hypot(a - d, c - e) < 1e-6) continue;

        this.face(
          [
            [a, c, back],
            [d, e, back],
            [d, e, v],
            [a, c, v],
          ],
          [side * (t[0] - p[0]), side * (t[1] - p[1]), 0]
        );
      }
    }

    const last = line.length - 1;

    for (const [p, q, side] of [
      [line[0], over[0], line[1]],
      [line[last], over[last], line[last - 1]],
    ])
      this.face(
        [
          [p[0], p[1], back],
          [q[0], q[1], back],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [p[0] - side[0], p[1] - side[1], 0]
      );
  }

  /** A round boss, its back at `back`: with none, only its face. */
  disc(
    u: number,
    y: number,
    radius: number,
    v: number,
    { sides = 12, back }: { sides?: number; back?: number } = {}
  ) {
    const points = Array.from({ length: sides }, (_, i): Span => {
      const angle = ((i + 0.5) / sides) * Math.PI * 2;

      return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });

    if (back === undefined)
      this.face(
        points.map(([x, z]): Spot => [x, z, v]),
        [0, 0, 1]
      );
    else this.shape(points, v, back);
  }

  /**
   * Small blocks at even steps under a ledge, dentils or brackets, that no one
   * sees the tops of. Or with no `back`, flat strips: bars or a fringe.
   */
  row(
    [l, r]: Span,
    [low, high]: Span,
    v: number,
    every: number,
    wide = every / 2,
    back?: number
  ) {
    const n = Math.max(1, Math.round((r - l - wide) / every));

    for (let i = 0; i <= n; i++) {
      const u = l + ((r - l - wide) * i) / n;

      if (back === undefined)
        this.face(
          [
            [u, low, v],
            [u + wide, low, v],
            [u + wide, high, v],
            [u, high, v],
          ],
          [0, 0, 1]
        );
      else this.block([u, u + wide], [low, high], v, back, "hung");
    }
  }

  /** The face of a wall `v` m out over the block's own, with its openings cut. */
  skin([l, r]: Span, [low, high]: Span, v: number, holes: Opening[], back = 0) {
    const levels = [
      ...new Set([low, high, ...holes.flatMap((hole) => [...hole.y])]),
    ]
      .filter((y) => y >= low && y <= high)
      .toSorted((p, q) => p - q);

    for (let i = 1; i < levels.length; i++) {
      const [foot, top] = [levels[i - 1], levels[i]];

      const cuts = holes
        .filter((hole) => hole.y[0] < top - 1e-6 && hole.y[1] > foot + 1e-6)
        .toSorted((p, q) => p.u[0] - q.u[0]);

      let from = l;

      for (const to of [...cuts.map((hole) => hole.u), [r, r]]) {
        if (to[0] > from + 1e-6)
          this.face(
            [
              [from, foot, v],
              [to[0], foot, v],
              [to[0], top, v],
              [from, top, v],
            ],
            [0, 0, 1]
          );

        from = Math.max(from, to[1]);
      }
    }

    for (const hole of holes) this.reveal(hole, v, back);
  }

  /** An opening's sides, and what an arched head leaves of its corners. */
  private reveal(hole: Opening, v: number, back: number) {
    const [l, r] = hole.u;
    const [sill, top] = hole.y;
    const line = head(hole);
    const middle = (l + r) / 2;

    const round: Span[] = [[l, sill], ...line, [r, sill], [l, sill]];

    for (let i = 1; i < round.length; i++) {
      const [p, q] = [round[i - 1], round[i]];

      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6) continue;

      this.face(
        [
          [p[0], p[1], back],
          [q[0], q[1], back],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [
          middle - (p[0] + q[0]) / 2,
          (sill + top) / 2 -
            (p[1] + q[1]) / 2 +
            (i === round.length - 1 ? 9 : 0),
          0,
        ]
      );
    }

    if (!hole.rise) return;

    line.slice(1).forEach((q, i) => {
      const p = line[i];
      const side = (p[0] + q[0]) / 2 < middle ? l : r;

      this.face(
        [
          [side, top, v],
          [p[0], p[1], v],
          [q[0], q[1], v],
        ],
        [0, 0, 1]
      );
    });
  }

  /**
   * Glass in an opening, `v` m out, over a dark wall that's lit at night:
   * there's no room behind it. `across` panes wide and `rise` m tall.
   */
  glaze(
    glass: PaneBuilder,
    { u: [l, r], y: [sill, top] }: Opening,
    {
      v = 0.09,
      across = 2,
      rise = 0,
      from = sill,
      seed = l * 7 + sill * 31,
      lit = 0.6,
      glow = 0x8c,
      behind = 0x34,
      look = DIM,
    }: {
      v?: number;
      across?: number;
      rise?: number;
      from?: number;
      seed?: number;
      /** The share of windows that are lit. */
      lit?: number;
      glow?: number;
      behind?: number;
      look?: Look;
    } = {}
  ) {
    const chance = roll(seed * 100 + 5);
    const tone = Math.round(glow * (0.6 + 0.4 * roll(seed * 100 + 9)));

    this.b.use(behind * 0x010101, (chance < lit ? tone : 0x0c) * 0x010101);
    this.face(
      [
        [l, sill, v - 0.05],
        [r, sill, v - 0.05],
        [r, top, v - 0.05],
        [l, top, v - 0.05],
      ],
      [0, 0, 1]
    );

    const stations = straight(this.place(l, v), this.place(r, v), across);

    for (let i = 1; i < stations.length; i++)
      glass.bay(stations[i - 1], stations[i], {
        bay: i - 1,
        off: 0,
        foot: [sill, sill],
        head: [top, top],
        sill: from,
        rise,
        lookAt: look,
      });
  }

  /** A plain moulding round an opening, `wide` m, and its sill. */
  surround(hole: Opening, wide: number, v: number, back = 0) {
    const [l, r] = hole.u;
    const line = head(hole);
    const spring = line[0][1];

    this.block([l - wide, l], [hole.y[0], spring], v, back, "upright");
    this.block([r, r + wide], [hole.y[0], spring], v, back, "upright");

    const half = (r - l) / 2;

    if (!hole.rise)
      this.block([l - wide, r + wide], [spring, spring + wide], v, back);
    else if (hole.rise > half * 0.6) this.band(line, wide, v, back);
    else {
      // A flat arch's is as wide as its jambs, which it goes straight up from.
      const middle = l + half;

      const over = line.map(([u, y]): Span => [
        middle + ((u - middle) * (half + wide)) / half,
        y + wide,
      ]);

      this.strip(
        [line[0], ...line, line[line.length - 1]],
        [[l - wide, spring], ...over, [r + wide, spring]],
        v,
        back
      );
    }
  }

  /** Letters centred on `u`, standing on `y`. */
  letters(
    text: string,
    [u, y, v]: Spot,
    size: number,
    {
      weight = 0.17,
      depth = 0.1,
      font,
      flat = false,
    }: {
      weight?: number;
      depth?: number;
      font?: Font;
      flat?: boolean;
    } = {}
  ) {
    const wide = widthOf(text, font) * size;

    sign(
      flat ? new FlatLetters(this.b) : this.b,
      text,
      this.at([u - wide / 2, y, v]),
      this.way,
      {
        size,
        weight,
        depth,
        font,
      }
    );
  }
}

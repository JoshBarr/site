import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { from, type Look, type PaneBuilder, type Station } from "./shapes";

// A front that runs straight and then sweeps round a corner, set out as if it
// were unrolled: metres along it from its left end as it's seen from the
// street, metres up, and metres out from it.

type Spot = readonly [along: number, up: number, out: number];

/** How long each flat piece of the curve is, about, m. */
const FACET = 0.3;

export class RoundedWall {
  constructor(
    readonly b: ModelBuilder,
    /** Its left end, and the way it goes. */
    private readonly start: Place,
    private readonly way: Place,
    /** How far it's straight for, and how it turns right after that. */
    readonly straight: number,
    private readonly radius: number
  ) {}

  station(s: number): Station {
    const [dx, dz] = this.way;
    const run = Math.min(s, this.straight);
    const [x, z] = [this.start[0] + dx * run, this.start[1] + dz * run];

    if (s <= this.straight) return { at: [x, z], out: [-dz, dx] };

    const turn = (s - this.straight) / this.radius;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const out: Place = [-dz * cos + dx * sin, dx * cos + dz * sin];

    return {
      at: [
        x + dz * this.radius + out[0] * this.radius,
        z - dx * this.radius + out[1] * this.radius,
      ],
      out,
    };
  }

  at([s, y, v]: Spot): Vec {
    return from(this.station(s), v, y);
  }

  /** A flat drawing board that touches the wall at `s`, which is its 0. */
  board(s: number): Elevation {
    const { at, out } = this.station(s);

    return new Elevation(this.b, at, [at[0] + out[1], at[1] - out[0]]);
  }

  /** Where it has to be cut to go round the curve. */
  cuts([l, r]: Span): number[] {
    const arc = Math.max(r, this.straight) - Math.max(l, this.straight);
    const n = Math.ceil(arc / FACET - 1e-6);
    const from0 = Math.max(l, this.straight);

    return [
      ...(l < this.straight ? [l] : []),
      ...(n
        ? Array.from({ length: n + 1 }, (_, i) => from0 + (arc * i) / n)
        : [r]),
    ];
  }

  /** What's between two lines of [out, up] run along it, facing `facing`. */
  strip(span: Span, [p, q]: readonly [Span, Span], facing: Span) {
    const cuts = this.cuts(span);

    for (let i = 1; i < cuts.length; i++) {
      const [s, t] = [cuts[i - 1], cuts[i]];
      const middle = (s + t) / 2;

      this.b.quad(
        this.at([
          middle,
          (p[1] + q[1]) / 2 - facing[1],
          (p[0] + q[0]) / 2 - facing[0],
        ]),
        this.at([s, p[1], p[0]]),
        this.at([t, p[1], p[0]]),
        this.at([t, q[1], q[0]]),
        this.at([s, q[1], q[0]])
      );
    }
  }

  /** A flat strip of the wall's face, `v` m out. */
  face(span: Span, [low, high]: Span, v: number) {
    this.strip(
      span,
      [
        [v, low],
        [v, high],
      ],
      [1, 0]
    );
  }

  /** An outline of [out, up] from its foot round to its top, run along it. */
  moulding(span: Span, outline: readonly Span[]) {
    for (let i = 1; i < outline.length; i++) {
      const [p, q] = [outline[i - 1], outline[i]];
      this.strip(span, [p, q], [q[1] - p[1], p[0] - q[0]]);
    }

    for (const [s, side] of [
      [span[0], -1],
      [span[1], 1],
    ]) {
      const [v, y] = [0, 1].map(
        (k) => outline.reduce((sum, p) => sum + p[k], 0) / outline.length
      );

      this.b.polygon(
        this.at([s - side, y, v]),
        outline.map(([out, up]) => this.at([s, up, out]))
      );
    }
  }

  /** What stands out from it, from `back` to `v`. */
  block(span: Span, [low, high]: Span, v: number, back = 0) {
    this.moulding(span, [
      [back, low],
      [v, low],
      [v, high],
      [back, high],
    ]);
  }

  /** Its face with openings cut in it, and their sides back to `back`. */
  skin([l, r]: Span, [low, high]: Span, holes: Opening[], v = 0, back = -0.2) {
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

      let next = l;

      for (const to of [...cuts.map((hole) => hole.u), [r, r]]) {
        if (to[0] > next + 1e-6) this.face([next, to[0]], [foot, top], v);

        next = Math.max(next, to[1]);
      }
    }

    for (const { u, y } of holes) {
      for (const [level, up] of [
        [y[0], 1],
        [y[1], -1],
      ])
        this.strip(
          u,
          [
            [back, level],
            [v, level],
          ],
          [0, up]
        );

      for (const [s, side] of [
        [u[0], 1],
        [u[1], -1],
      ])
        this.b.quad(
          this.at([s - side, (y[0] + y[1]) / 2, (v + back) / 2]),
          this.at([s, y[0], back]),
          this.at([s, y[0], v]),
          this.at([s, y[1], v]),
          this.at([s, y[1], back])
        );
    }
  }

  /** Panes from post to post, `v` m out, and the posts and rails they're in. */
  window(
    glass: PaneBuilder,
    { u: [l, r], y: [sill, top] }: Opening,
    {
      posts,
      rails = [],
      paint,
      look,
      v = -0.1,
      half = 0.035,
    }: {
      /** Where its posts are, between its ends. */
      posts: readonly number[];
      /** Heights of bars across it: all along, or from one post on. */
      rails?: readonly number[];
      paint: number;
      look: Look;
      v?: number;
      half?: number;
    }
  ) {
    const ends = [l, ...posts, r];

    // Each pane's flat, though the wall round it isn't.
    for (let i = 1; i < ends.length; i++)
      glass.bay(this.station(ends[i - 1]), this.station(ends[i]), {
        bay: i,
        off: v,
        foot: [sill, sill],
        head: [top, top],
        lookAt: look,
      });

    this.b.use(paint);

    for (const [i, s] of ends.entries()) {
      const wide = i % (ends.length - 1) ? half : half * 1.2;
      const middle = i ? (i < ends.length - 1 ? s : s - wide) : s + wide;
      this.block([middle - wide, middle + wide], [sill, top], v + 0.05, v);
    }

    for (const y of [sill + half, ...rails, top - half])
      this.block([l, r], [y - half * 0.8, y + half * 0.8], v + 0.04, v);
  }
}

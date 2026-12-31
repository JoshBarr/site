import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, type PaneBuilder, straight } from "./shapes";
import { roll } from "./weathered";

// What the offices round the railway station share: long runs of glass with
// some of the rooms behind them lit, and fronts that follow a bend.

/** Dark office glass, which hides most of what's behind it by day. */
export const WINDOW: Look = { tone: 0.055, day: 0.8, night: 0.16, mesh: 0 };

/** Glass in a balustrade. */
export const RAIL: Look = { tone: 0.2, day: 0.25, night: 0.25, mesh: 0 };

/** Panes about `pane` m wide over part of a wall, `v` m out. */
export function panes(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  {
    pane = 1.5,
    rise = 0,
    v = 0.05,
    look = WINDOW,
  }: { pane?: number; rise?: number; v?: number; look?: Look } = {}
) {
  const n = Math.max(1, Math.round((r - l) / pane));

  for (let i = 0; i < n; i++) {
    const [p, q] = [
      wall.place(l + ((r - l) * i) / n, v),
      wall.place(l + ((r - l) * (i + 1)) / n, v),
    ];

    const [from, to] = straight(p, q, 1);

    glass.bay(from, to, {
      bay: i,
      off: 0,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise,
      lookAt: look,
    });
  }
}

/** What's behind the glass, `v` m out: some rooms have their lights on. */
export function rooms(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    v = 0.02,
    seed,
    wide = 5,
    lit = 0.36,
    tone = 0x36,
  }: { v?: number; seed: number; wide?: number; lit?: number; tone?: number }
) {
  const n = Math.max(1, Math.round((r - l) / wide));

  for (let i = 0; i < n; i++) {
    const on = roll(seed * 97 + i * 13) < lit;
    const glow = Math.round(0x68 + 0x48 * roll(seed * 31 + i * 7));

    wall.b.use(tone * 0x010101, on ? glow * 0x010101 : 0x0c0c0c);
    spread(
      wall,
      [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n],
      [low, high],
      v
    );
  }
}

/** A patch that turns every corner of the wall it's on. */
export function spread(wall: Elevation, span: Span, height: Span, v: number) {
  const parts = wall instanceof BentWall ? wall.split(span) : [span];

  for (const part of parts) patch(wall, part, height, v);
}

/** A wall a little out from its line, so that nothing of the block's shows. */
export function proud(b: ModelBuilder, from: Place, to: Place, v = 0.06) {
  const line = new Elevation(b, from, to);

  return new Elevation(b, line.place(0, v), line.place(line.length, v));
}

/** Plain walls over the block's own, from corner to corner as in a BentWall. */
export function clad(
  b: ModelBuilder,
  line: readonly Place[],
  height: Span,
  v = 0.05
) {
  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);

    patch(wall, [0, wall.length], height, v);
  }
}

/** A front that bends, set out as if it were straight. */
export class BentWall extends Elevation {
  private readonly ends: number[] = [0];

  constructor(
    b: ModelBuilder,
    /** Left to right as it's seen from outside. */
    private readonly line: readonly Place[]
  ) {
    super(b, line[0], line[1]);

    for (let i = 1; i < line.length; i++)
      this.ends.push(
        this.ends[i - 1] +
          Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
      );
  }

  /** How long it is all the way round. */
  get round() {
    return this.ends[this.ends.length - 1];
  }

  /** What's between two places along it, bend by bend. */
  split([l, r]: Span): Span[] {
    const stops = [
      l,
      ...this.ends.filter((u) => u > l + 0.01 && u < r - 0.01),
      r,
    ];

    return stops.slice(1).map((u, i): Span => [stops[i], u]);
  }

  override at([u, y, v]: readonly [number, number, number]): Vec {
    let i = 1;

    while (i < this.line.length - 1 && u > this.ends[i]) i++;

    const [p, q] = [this.line[i - 1], this.line[i]];
    const long = this.ends[i] - this.ends[i - 1];
    const [dx, dz] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    const t = u - this.ends[i - 1];

    return [p[0] + dx * t - dz * v, y, p[1] + dz * t + dx * v];
  }
}

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Place } from "./plan";
import { from, type Station, straight } from "./shapes";

// Straight walls to put things on, by how far along, how far out and how
// high: for the public buildings whose fronts are flat ones with a lot on.

/** From one side to the other, or from the foot to the top. */
export type Span = readonly [from: number, to: number];

/** A wall from its left end to its right, as it's seen from outside. */
export class Side {
  readonly length: number;
  readonly way: Place;
  private readonly start: Station;

  constructor(a: Place, b: Place) {
    [this.start] = straight([...a], [...b], 1);
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.way = [(b[0] - a[0]) / this.length, (b[1] - a[1]) / this.length];
  }

  station(along: number): Station {
    const { at, out } = this.start;

    return {
      at: [at[0] + this.way[0] * along, at[1] + this.way[1] * along],
      out,
    };
  }

  /** A place on it: metres along, out and up. */
  at(along: number, off: number, y: number): Vec {
    return from(this.station(along), off, y);
  }
}

/** A flat piece on a wall. */
export function panel(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  [low, high]: Span,
  off: number
) {
  b.quad(
    side.at((l + r) / 2, off - 5, (low + high) / 2),
    side.at(l, off, low),
    side.at(r, off, low),
    side.at(r, off, high),
    side.at(l, off, high)
  );
}

/** A piece that stands out from a wall: no back, and a top or foot if asked. */
export function block(
  b: ModelBuilder,
  side: Side,
  [l, r]: Span,
  [low, high]: Span,
  off: number,
  { top = false, foot = false, back = 0 } = {}
) {
  panel(b, side, [l, r], [low, high], off);
  const middle = side.at((l + r) / 2, (back + off) / 2, (low + high) / 2);

  for (const u of [l, r])
    b.quad(
      middle,
      side.at(u, back, low),
      side.at(u, off, low),
      side.at(u, off, high),
      side.at(u, back, high)
    );

  for (const y of [...(top ? [high] : []), ...(foot ? [low] : [])])
    b.quad(
      middle,
      side.at(l, back, y),
      side.at(r, back, y),
      side.at(r, off, y),
      side.at(l, off, y)
    );
}

/** A wall over the whole of a side but for its openings. */
export function pierced(
  b: ModelBuilder,
  side: Side,
  [low, high]: Span,
  openings: readonly (readonly [across: Span, up: Span])[],
  off: number
) {
  let done = 0;

  for (const [[l, r], [sill, head]] of openings) {
    panel(b, side, [done, l], [low, high], off);

    if (sill > low) panel(b, side, [l, r], [low, sill], off);

    if (head < high) panel(b, side, [l, r], [head, high], off);
    done = r;
  }

  panel(b, side, [done, side.length], [low, high], off);
}

/** Letters cut in or painted on a wall: only their faces are ever seen. */
export class FlatLetters extends ModelBuilder {
  override slab(outline: Vec[], thickness: Vec) {
    const [x, y, z] = outline[0];

    this.polygon(
      [x - thickness[0] * 50, y, z - thickness[2] * 50],
      outline.map((p): Vec => [
        p[0] + thickness[0],
        p[1] + thickness[1],
        p[2] + thickness[2],
      ])
    );
  }
}

/** The corners of a wall's line, each facing halfway between its two sides. */
export function corners(line: Place[]): Station[] {
  const outs = line.slice(1).map((q, i): Place => {
    const p = line[i];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [(p[1] - q[1]) / length, (q[0] - p[0]) / length];
  });

  return line.map((at, i): Station => {
    const p = outs[Math.max(i - 1, 0)];
    const q = outs[Math.min(i, outs.length - 1)];
    const share = 1 + p[0] * q[0] + p[1] * q[1];

    return { at, out: [(p[0] + q[0]) / share, (p[1] + q[1]) / share] };
  });
}

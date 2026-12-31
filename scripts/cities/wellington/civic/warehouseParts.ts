import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the produce warehouses of Blair and Allen Streets share: long fronts of
// piers with windows in threes between them, and restaurants at their feet.

/** A front `length` m long, from its left end and the way it runs. */
export const frontage = (
  b: ModelBuilder,
  [x, z]: Place,
  [dx, dz]: Place,
  length: number
) => new Elevation(b, [x, z], [x + dx * length, z + dz * length]);

/** Part of a front as one of its own, `v` m out from it. */
export const part = (wall: Elevation, [l, r]: Span, v = 0) =>
  new Elevation(wall.b, wall.place(l, v), wall.place(r, v));

/** Every opening's glass and sashes, all of one kind. */
export function windows(
  wall: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[],
  options: Parameters<typeof sashes>[3]
) {
  for (const hole of holes) sashes(wall, glass, hole, options);
}

/** A string course or a cornice: how far out it is, up its height. */
export function ledge(
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  out: number,
  back = 0,
  ends = true
) {
  const tall = high - low;

  wall.moulding(
    span,
    [
      [back, low],
      [back + (out - back) * 0.45, low + tall * 0.12],
      [back + (out - back) * 0.55, low + tall * 0.5],
      [out, low + tall * 0.7],
      [out, high - tall * 0.06],
      [back, high],
    ],
    ends
  );
}

/** A blank sign that hangs out over the footpath. */
export function hangingSign(
  wall: Elevation,
  [u, y]: Span,
  {
    from,
    wide,
    tall,
    board,
  }: {
    /** How far out it starts, m. */
    from: number;
    wide: number;
    tall: number;
    board: number;
  }
) {
  const { b } = wall;
  b.use(board);
  wall.block(around(u, 0.06), [y, y + tall], from + wide, from);
  b.use(0x4a4a4a);
  wall.block(around(u, 0.025), [y + tall * 0.8, y + tall * 0.86], from, 0);
}

/** A flat roof over a door or an awning, that slopes from the wall. */
export function awning(
  wall: Elevation,
  [l, r]: Span,
  {
    from,
    high,
    out,
    low,
    fringe,
    tone,
    under = 0x5a5a5a,
  }: {
    from: number;
    high: number;
    out: number;
    low: number;
    /** What hangs off its edge, m. */
    fringe: number;
    tone: number;
    under?: number;
  }
) {
  const { b } = wall;

  const slope = (lift: number, facing: Vec) =>
    wall.face(
      [
        [l, high + lift, from],
        [r, high + lift, from],
        [r, low + lift, out],
        [l, low + lift, out],
      ],
      facing
    );

  b.use(tone);
  slope(0, [0, out - from, high - low + 0.01]);
  patch(wall, [l, r], [low - fringe, low], out);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, high, from],
        [u, low, out],
        [u, low - fringe, out],
        [u, low - fringe, from],
      ],
      [side, 0, 0]
    );
  b.use(under);
  slope(-0.03, [0, from - out, low - high - 0.01]);
}

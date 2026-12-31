import { boards } from "./chapelParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around } from "./officeFronts";
import { flat } from "./riddifordRow";
import type { PaneBuilder } from "./shapes";
import { lamps, posts, shade } from "./upperCubaParts";

// What the shops round Riddiford and Constable Streets' corner share: timber
// fronts with a window of each one's own, and flat verandahs on posts.

export interface Sash {
  hole: Opening;
  /** Where its sashes meet, or its small top lights start, of its height. */
  meet?: number;
  across?: number;
}

/** Lapped boards with windows set back in them, each with its own sashes. */
export function timber(
  wall: Elevation,
  glass: PaneBuilder,
  along: Span,
  y: Span,
  {
    windows,
    paint,
    frame,
    trim,
    wide = 0.13,
    every = 0.21,
    seed,
  }: {
    windows: readonly Sash[];
    paint: number;
    /** The sashes, and the boards round them. */
    frame: number;
    trim: number;
    wide?: number;
    every?: number;
    seed: number;
  }
) {
  const { b } = wall;
  const holes = windows.map(({ hole }) => hole);
  b.use(paint);
  wall.skin(along, y, 0, holes, -0.16);
  boards(wall, y, () => along, {
    paint: shade(paint, 0.7),
    every,
    skip: holes,
  });

  for (const [i, { hole, meet, across }] of windows.entries()) {
    sashes(wall, glass, hole, {
      v: -0.12,
      paint: frame,
      meet,
      across,
      seed: seed + i * 3,
    });
    b.use(trim);
    wall.surround(hole, wide, 0.05);
    wall.block(
      [hole.u[0] - wide - 0.05, hole.u[1] + wide + 0.05],
      [hole.y[0] - 0.1, hole.y[0]],
      0.12,
      -0.12
    );
  }
}

/** A flat verandah on posts, a deep board along its edge and a beam under it. */
export function awning(
  wall: Elevation,
  along: Span,
  {
    edge,
    reach,
    board,
    beam,
    deep = 0.24,
    props,
    prop,
    foot,
  }: {
    edge: Span;
    reach: number;
    board: number;
    beam: number;
    deep?: number;
    /** Where its posts are, and their paint. */
    props: readonly number[];
    prop: number;
    foot: (u: number) => number;
  }
) {
  const { b } = wall;
  flat(wall, along, { edge, reach, board });
  b.use(beam);
  wall.block(along, [edge[0] - deep, edge[0]], reach - 0.02, reach - 0.12);

  for (const u of along)
    wall.block(around(u, 0.05), [edge[0] - deep, edge[0]], reach - 0.12, 0);
  b.use(prop);
  posts(wall, props, reach - 0.12, foot, edge[0], 0.05);
  lamps(wall, along, edge[0] + 0.1, reach * 0.5, 2.6);
}

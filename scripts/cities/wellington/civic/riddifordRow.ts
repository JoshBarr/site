import { boards } from "./chapelParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway } from "./ghuzneeParts";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";
import { cheek, iron } from "./shopParts";
import { shade } from "./upperCubaParts";

// What the shops on the east side of Riddiford Street share: walls of lapped
// boards with sashes set back in them, and straight iron verandahs on posts.

/** The footpath in front of them, a little below the site's own ground. */
export const footpath = () => -0.08;

/**
 * What's over the footpath along a front, for the tiles to leave out. The
 * council's verandahs run on past the ends of their own shops.
 */
export function overhead([start, end]: readonly Place[], past = 0.8): Place[] {
  const [dx, dz] = [end[0] - start[0], end[1] - start[1]];
  const k = past / Math.hypot(dx, dz);

  return footway(
    [
      [start[0] - dx * k, start[1] - dz * k],
      [end[0] + dx * k, end[1] + dz * k],
    ],
    3.9
  );
}

/** A wall of lapped boards, its windows double-hung and set back in it. */
export function boarded(
  wall: Elevation,
  glass: PaneBuilder,
  along: Span,
  y: Span,
  {
    holes = [],
    paint,
    frame,
    trim,
    wide = 0.14,
    every = 0.2,
    seed = 1,
  }: {
    holes?: readonly Opening[];
    paint: number;
    /** The sashes, and the boards round them. */
    frame: number;
    trim: number;
    wide?: number;
    every?: number;
    seed?: number;
  }
) {
  const { b } = wall;
  b.use(paint);
  wall.skin(along, y, 0, [...holes], -0.16);
  boards(wall, y, () => along, {
    paint: shade(paint, 0.7),
    every,
    skip: holes,
  });

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, { v: -0.12, paint: frame, seed: seed + i * 3 });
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

/** A verandah of straight iron from the wall down to a gutter on a beam. */
export function lean(
  wall: Elevation,
  [l, r]: Span,
  {
    high,
    low,
    reach,
    paint,
    gutter,
    beam,
    deep = 0.26,
  }: {
    /** Where it meets the wall, and its gutter. */
    high: number;
    low: number;
    reach: number;
    paint: number;
    gutter: number;
    beam: number;
    /** How deep the beam under the gutter is. */
    deep?: number;
  }
) {
  const { b } = wall;

  const line: Span[] = [
    [0, high],
    [reach, low],
  ];

  iron(wall, [l, r], line, {
    paint,
    rib: shade(paint, 0.91),
    under: 0x606060,
    every: 0.3,
  });
  b.use(gutter);
  wall.block([l, r], [low - 0.1, low + 0.03], reach + 0.1, reach - 0.03);
  b.use(beam);
  wall.block([l, r], [low - 0.1 - deep, low - 0.1], reach - 0.02, reach - 0.14);
  b.use(shade(beam, 0.8));

  // The beam's own back, and the two ends under the iron.
  wall.face(
    [
      [l, low - 0.1 - deep, reach - 0.14],
      [r, low - 0.1 - deep, reach - 0.14],
      [r, low, reach - 0.14],
      [l, low, reach - 0.14],
    ],
    [0, 0, -1]
  );
  cheek(wall, l, line, low, -1);
  cheek(wall, r, line, low, 1);
}

/** A flat verandah hung from the wall, a deep board along its edge. */
export function flat(
  wall: Elevation,
  [l, r]: Span,
  {
    edge: [low, high],
    reach,
    board,
    roof = 0x6a6a6a,
  }: { edge: Span; reach: number; board: number; roof?: number }
) {
  const { b } = wall;

  const level = (y: number, up: 1 | -1) =>
    wall.face(
      [
        [l, y, 0],
        [r, y, 0],
        [r, y, reach],
        [l, y, reach],
      ],
      [0, up, 0]
    );

  b.use(roof);
  level(high - 0.08, 1);
  b.use(0x626262);
  level(low + 0.12, -1);
  b.use(board);
  wall.block([l, r], [low, high], reach + 0.06, reach - 0.04);
  wall.face(
    [
      [l, low, reach - 0.04],
      [r, low, reach - 0.04],
      [r, high, reach - 0.04],
      [l, high, reach - 0.04],
    ],
    [0, 0, -1]
  );

  for (const u of [
    [l, l + 0.05],
    [r - 0.05, r],
  ] satisfies Span[])
    wall.block(u, [low, high], reach, 0);
}

/** A piece of parapet that's seen from behind too, over the roof. */
export function upstand(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  back: number
) {
  wall.block([l, r], [low, high], v, back);
  wall.face(
    [
      [l, low, back],
      [r, low, back],
      [r, high, back],
      [l, high, back],
    ],
    [0, 0, -1]
  );
}

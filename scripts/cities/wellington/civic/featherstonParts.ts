import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { along, type Place, sub, unit } from "./plan";

// What the buildings on and by Featherston Street share.

/**
 * A wall from `start` to `end`, left to right from the street, whose metres
 * along are the council's side picture's: `from` of them at its start. It's
 * drawn `out` over the block's own, where that isn't quite flat.
 */
export const ruled = (
  b: ModelBuilder,
  start: Place,
  end: Place,
  from: number,
  out = 0
) => {
  const way = unit(sub(end, start));
  const clear: Place = [-way[1], way[0]];

  return new Elevation(
    b,
    along(along(start, way, -from), clear, out),
    along(end, clear, out)
  );
};

/** A parapet with an uneven top: its line of [along, up]s, over `low`. */
export function crest(
  wall: Elevation,
  line: readonly Span[],
  low: number,
  v: number,
  back: number
) {
  for (let i = 1; i < line.length; i++) {
    const [[l, p], [r, q]] = [line[i - 1], line[i]];

    // A step straight up has only a side, which faces the lower part.
    if (r - l < 1e-6) {
      wall.face(
        [
          [l, p, back],
          [l, p, v],
          [l, q, v],
          [l, q, back],
        ],
        [p < q ? -1 : 1, 0, 0]
      );
      continue;
    }

    for (const [out, side] of [
      [v, 1],
      [back, -1],
    ])
      wall.face(
        [
          [l, low, out],
          [r, low, out],
          [r, q, out],
          [l, p, out],
        ],
        [0, 0, side]
      );

    wall.face(
      [
        [l, p, back],
        [l, p, v],
        [r, q, v],
        [r, q, back],
      ],
      [0, 1, 0]
    );
  }
}

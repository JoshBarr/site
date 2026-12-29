import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";

// For buildings that don't stand square to north: `u` is metres along the
// building's own bearing, and `v` metres to the right of that.

/** A flat shape that faces up, or down. */
export function sheet(b: ModelBuilder, points: Vec[], up = true) {
  const middle = [0, 1, 2].map(
    (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length
  );

  b.polygon([middle[0], middle[1] + (up ? -20 : 20), middle[2]], points);
}

/** How to set things out along `degrees` from north, with the site at `middle`. */
export function axes(degrees: number, middle: Place = [0, 0]) {
  const bearing = (degrees * Math.PI) / 180;
  const [sin, cos] = [Math.sin(bearing), Math.cos(bearing)];

  const place = (u: number, v: number): Place => {
    const [along, over] = [u - middle[0], v - middle[1]];

    return [along * sin + over * cos, over * sin - along * cos];
  };

  const at = (u: number, v: number, y: number): Vec => {
    const [x, z] = place(u, v);

    return [x, y, z];
  };

  return {
    place,
    at,

    /** A wall from its left end to its right, as it's seen from outside. */
    side: (b: ModelBuilder, from: Place, to: Place) =>
      new Elevation(b, place(...from), place(...to)),

    /** A block between two lines of `u` and two of `v`. */
    block: (
      b: ModelBuilder,
      [south, north]: Span,
      [west, east]: Span,
      [low, high]: Span
    ) =>
      b.loft(
        [south, north].map((u): Vec[] => [
          at(u, west, low),
          at(u, east, low),
          at(u, east, high),
          at(u, west, high),
        ])
      ),

    /** A flat floor or roof between them. */
    deck: (
      b: ModelBuilder,
      [south, north]: Span,
      [west, east]: Span,
      y: number,
      up = true
    ) =>
      sheet(
        b,
        [
          at(south, west, y),
          at(south, east, y),
          at(north, east, y),
          at(north, west, y),
        ],
        up
      ),

    /** Corners in `u` and `v`, for what the tiles leave out. */
    outline: (corners: readonly Place[]) =>
      corners.map(([u, v]) => place(u, v)),
  };
}

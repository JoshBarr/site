import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { Elevation, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { square } from "./shopParts";

// What the fronts of Cuba Street just south of Vivian Street share: flat
// canopies that turn corners, and signs' two faces.

/** A canopy's top or its underside, between a line of walls and its edge. */
export function deck(
  b: ModelBuilder,
  line: readonly Place[],
  edge: readonly Place[],
  [near, far]: Span,
  up = true
) {
  for (let i = 1; i < line.length; i++)
    sheet(
      b,
      [
        [line[i - 1][0], near, line[i - 1][1]],
        [line[i][0], near, line[i][1]],
        [edge[i][0], far, edge[i][1]],
        [edge[i - 1][0], far, edge[i - 1][1]],
      ],
      up
    );
}

/** A word on a wall, no wider than there's room for. */
export function fitted(
  wall: Elevation,
  text: string,
  [u, y, v]: readonly [along: number, up: number, out: number],
  size: number,
  room: number,
  weight = 0.17
) {
  const most = Math.min(size, room / widthOf(text));

  wall.letters(text, [u, y, v], most, { flat: true, depth: 0.02, weight });
}

/** The two faces of a board that sticks out from a wall, `half` m each way. */
export const sides = (
  wall: Elevation,
  u: number,
  half: number,
  [near, far]: Span
): Elevation[] => [
  new Elevation(wall.b, wall.place(u - half, near), wall.place(u - half, far)),
  new Elevation(wall.b, wall.place(u + half, far), wall.place(u + half, near)),
];

/** Balusters you can see the sky between, and the rails they stand in. */
export function balusters(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  /** Its two faces, out from the wall. */
  [back, front]: Span,
  every: number
) {
  const { b } = wall;
  const rail = (high - low) * 0.17;

  for (const y of [
    [low, low + rail],
    [high - rail, high],
  ] satisfies Span[])
    slab(wall, [l, r], y, [back, front]);

  const n = Math.max(1, Math.round((r - l) / every));
  const [foot, top] = [low + rail, high - rail];
  const v = (back + front) / 2;

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.5)) / n;

    b.loft(
      [
        [foot, 0.045],
        [foot + (top - foot) * 0.36, 0.08],
        [foot + (top - foot) * 0.8, 0.036],
        [top, 0.055],
      ].map(([y, half]) => square(wall, [u, v], half, y)),
      { caps: false }
    );
  }
}

/** A block with a back to it as well, for what stands clear of a roof. */
export function slab(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  [back, front]: Span
) {
  wall.block([l, r], [low, high], front, back);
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

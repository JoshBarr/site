import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { strut } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { shopWalls } from "./shopParts";
import { shade } from "./upperCubaParts";

// What the shops on Riddiford Street south of Rintoul Street share: which way
// the street runs, flat verandahs hung on stays, and signs in lights.
//
// Along these fronts `u` is metres from the site's middle, not from the wall's
// end, and so is how far out they are: the council's own walls are easiest to
// line up with that way.

/** Bearings of the fronts, their left end to their right. */
const WEST_SIDE = -12.1;
const EAST_SIDE = 167.9;

const bearing = (side: "west" | "east") =>
  side === "west" ? WEST_SIDE : EAST_SIDE;

/** A shop's front and its two sides, `out` m towards the street. */
export const shopFronts = (
  b: ModelBuilder,
  side: "west" | "east",
  [left, right]: Span,
  out: number
) => shopWalls(b, bearing(side), { left, right, front: out, back: -9 });

/** What the tiles leave out: a stretch of the front, and from how far out to how far. */
export const without = (
  side: "west" | "east",
  [left, right]: Span,
  [near, far]: Span
): Place[] =>
  axes(bearing(side)).outline([
    [left, near],
    [right, near],
    [right, far],
    [left, far],
  ]);

/** A flat verandah's iron, a little higher at the wall than at its edge. */
export function canopy(
  wall: Elevation,
  [l, r]: Span,
  {
    high,
    low,
    reach,
    roof,
    soffit,
  }: {
    /** Its top at the wall and at its edge, and its underside. */
    high: number;
    low: number;
    soffit: number;
    reach: number;
    roof: number;
  }
) {
  const { b } = wall;
  b.use(roof);
  wall.face(
    [
      [l, high, 0],
      [r, high, 0],
      [r, low, reach],
      [l, low, reach],
    ],
    [0, reach, high - low]
  );
  b.use(shade(roof, 0.88));

  const n = Math.max(1, Math.round((r - l) / 0.9));

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;
    wall.face(
      [
        [u - 0.03, high + 0.012, 0],
        [u + 0.03, high + 0.012, 0],
        [u + 0.03, low + 0.012, reach],
        [u - 0.03, low + 0.012, reach],
      ],
      [0, reach, high - low]
    );
  }

  b.use(0x606060);
  wall.face(
    [
      [l, soffit, 0],
      [r, soffit, 0],
      [r, soffit, reach],
      [l, soffit, reach],
    ],
    [0, -1, 0]
  );

  for (const [u, way] of [
    [l, -1],
    [r, 1],
  ]) {
    b.use(shade(roof, 0.8));
    wall.face(
      [
        [u, soffit, 0],
        [u, soffit, reach],
        [u, low, reach],
        [u, high, 0],
      ],
      [way, 0, 0]
    );
  }
}

/** The stays that hold one up, from plates on the wall down to its edge. */
export function stays(
  wall: Elevation,
  along: readonly number[],
  [high, low]: Span,
  reach: number,
  { tone = 0x6a6a6a, lean = 0 } = {}
) {
  for (const u of along) {
    wall.b.use(tone);
    strut(wall, [u, high, 0], [u + lean, low, reach], 0.024);
    wall.b.use(shade(tone, 1.25));
    wall.block(around(u, 0.07), around(high, 0.09), 0.05);
  }
}

/** A way in with a solid door: its panels, its handle, and a light over it. */
export function plainDoor(
  wall: Elevation,
  { u: [l, r], y: [low, high] }: Opening,
  v: number,
  tone: number,
  glazed = 0
) {
  const { b } = wall;
  b.use(tone);
  patch(wall, [l, r], [low, high], v);
  b.use(shade(tone, 0.8));
  patch(wall, [l + 0.12, r - 0.12], [low + 0.18, low + 0.75], v + 0.006);

  if (glazed) {
    b.use(0x3e3e3e, 0x1c1c1c);
    patch(wall, [l + 0.12, r - 0.12], [high - glazed, high - 0.14], v + 0.006);
  }

  b.use(0xa0a0a0);
  wall.block(around(r - 0.1, 0.02), [low + 0.9, low + 1.15], v + 0.05, v);
}

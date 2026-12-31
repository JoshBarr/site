import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { bar as rod } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import { barred } from "./girlsCollege";
import { patch } from "./officeFronts";
import type { PaneBuilder } from "./shapes";

// What the buildings round Wellington East Girls' College's main block share:
// its walls with their windows cut in them, its ribbed metal, its roofs with
// their seams, and the handrails down the hill.

export const WHITE = 0xc2c2c2;
export const CREAM = 0xb0b0b0;
export const GREY = 0x606060;
export const DARK = 0x484848;
export const FRAME = 0xbcbcbc;
export const ROOF = 0x767676;
export const SEAM = 0x7e7e7e;
export const CONCRETE = 0x8a8a8a;

/** How far windows are set back: `barred` has its bars just in front of that. */
const RECESS = 0.12;

/** A window, how many panes it has each way, and its frame's grey. */
export interface Light extends Opening {
  across: number;
  up: number;
  tone?: number;
}

/** The same window again and again along a wall, `starts` being left sides. */
export const lightsAt = (
  starts: readonly number[],
  wide: number,
  y: Span,
  panes: Omit<Light, "u" | "y">
): Light[] => starts.map((l) => ({ u: [l, l + wide], y, ...panes }));

/** A stretch of wall in one paint, with its windows. */
export function front(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  rise: Span,
  paint: number,
  lights: readonly Light[] = [],
  sill?: number
) {
  wall.b.use(paint);
  wall.skin(
    span,
    rise,
    0,
    lights.map(({ u, y }) => ({ u, y })),
    -RECESS - 0.05
  );

  for (const { u, y, across, up, tone = FRAME } of lights) {
    barred(wall, glass, { u, y }, { across, up, tone, v: -RECESS });

    if (sill === undefined) continue;

    wall.b.use(sill);
    wall.block([u[0] - 0.08, u[1] + 0.08], [y[0] - 0.1, y[0]], 0.07);
  }
}

/** The lines down ribbed metal, further apart than in life. */
export function ribs(
  wall: Elevation,
  span: Span,
  rise: Span,
  paint: number,
  { every = 0.45, v = 0.012 }: { every?: number; v?: number } = {}
) {
  wall.b.use(paint);
  wall.row(span, rise, v, every, 0.05);
}

/**
 * A flat stretch of roof, whatever its slope: its first two corners are along
 * its eave, and its seams go straight up from there.
 */
export function roof(
  b: ModelBuilder,
  corners: readonly Vec[],
  {
    paint = ROOF,
    seam = SEAM,
    edge = DARK,
    every = 1.2,
    thick = 0.16,
  }: {
    paint?: number;
    seam?: number;
    edge?: number;
    every?: number;
    thick?: number;
  } = {}
) {
  const under = corners.map(([x, y, z]): Vec => [x, y - thick, z]);

  const middle = [0, 1, 2].map(
    (k) => corners.reduce((sum, p) => sum + p[k], 0) / corners.length
  );

  const from = (y: number): Vec => [middle[0], middle[1] + y, middle[2]];

  b.use(edge);
  b.loft([under, [...corners]], { caps: false });
  b.polygon(from(20), under);
  b.use(paint);
  b.polygon(from(-20), [...corners]);

  if (!every) return;

  const [p, q] = corners;
  const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
  const [dx, dz] = [(q[0] - p[0]) / length, (q[2] - p[2]) / length];
  const along = ([x, , z]: Vec) => (x - p[0]) * dx + (z - p[2]) * dz;
  const stations = corners.map(along);
  const [first, last] = [Math.min(...stations), Math.max(...stations)];
  const n = Math.max(1, Math.round((last - first) / every));
  b.use(seam);

  for (let i = 0; i < n; i++) {
    const s = first + ((i + 0.5) * (last - first)) / n;

    // Where a line straight up the slope comes in over the edge, and goes out.
    const ends = corners.flatMap((a, j): Vec[] => {
      const c = corners[(j + 1) % corners.length];
      const [t, w] = [stations[j], stations[(j + 1) % corners.length]];

      if (t < s === w < s) return [];

      const k = (s - t) / (w - t);

      return [
        [
          a[0] + (c[0] - a[0]) * k,
          a[1] + (c[1] - a[1]) * k + 0.025,
          a[2] + (c[2] - a[2]) * k,
        ],
      ];
    });

    if (ends.length !== 2) continue;

    const beside = ([x, y, z]: Vec, off: number): Vec => [
      x + dx * off,
      y,
      z + dz * off,
    ];

    b.polygon(from(-20), [
      beside(ends[0], -0.035),
      beside(ends[1], -0.035),
      beside(ends[1], 0.035),
      beside(ends[0], 0.035),
    ]);
  }
}

/** A handrail on its posts, from place to place along the ground. */
export function railing(
  b: ModelBuilder,
  line: readonly Vec[],
  { paint = 0x9a9a9a, high = 1, every = 2 } = {}
) {
  b.use(paint);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const n = Math.max(1, Math.round(length / every));

    const over = ([x, y, z]: Vec, up: number): Vec => [x, y + up, z];

    for (const up of [high, high * 0.5])
      rod(b, over(p, up), over(q, up), 0.03, [1, 0]);

    for (let j = 0; j <= n; j++) {
      const t = j / n;

      const foot: Vec = [
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t,
        p[2] + (q[2] - p[2]) * t,
      ];

      rod(b, foot, over(foot, high), 0.025, [1, 0]);
    }
  }
}

/** A vent or a flue through a roof, with a wider cap. */
export function flue(b: ModelBuilder, foot: Vec, high: number, radius = 0.16) {
  const [x, y, z] = foot;
  const { sides } = b;
  b.sides = 6;
  b.use(0x9c9c9c);
  b.cylinder([x, y - 0.3, z], [x, y + high, z], radius);
  b.cylinder([x, y + high, z], [x, y + high + 0.22, z], radius * 1.7);
  b.sides = sides;
}

/** A lamp under a canopy or over a door, lit at night. */
export function lamp(wall: Elevation, [u, y]: Span, v = 0.06) {
  wall.b.use(0x808080, 0xffffff);
  patch(wall, [u - 0.16, u + 0.16], [y - 0.06, y + 0.06], v);
}

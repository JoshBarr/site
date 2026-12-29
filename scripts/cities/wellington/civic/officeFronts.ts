import type { Elevation, Opening, Span } from "./elevation";
import { head } from "./elevation";
import type { PaneBuilder } from "./shapes";

// What the tall fronts round Lambton Quay share: windows by the hundred, set
// out by floor and bay, so each is as few triangles as it can be.

export const around = (u: number, half: number): Span => [u - half, u + half];

/** A flat patch on a wall. */
export const patch = (
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number
) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The front of something long, its top and its underside, with no ends. */
export const bar = (
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  v: number,
  back = 0
) =>
  wall.moulding(
    span,
    [
      [back, low],
      [v, low],
      [v, high],
      [back, high],
    ],
    false
  );

/** A column's near half, `v` m out from the wall to its middle. */
export function post(
  wall: Elevation,
  [u, v]: Span,
  [low, high]: Span,
  radius: number,
  steps = [-1, -0.62, 0, 0.62, 1]
) {
  const line = steps.map((t): Span => [
    u + t * radius,
    v + Math.sqrt(1 - t * t) * radius,
  ]);

  for (let i = 1; i < line.length; i++) {
    const [[p, near], [q, far]] = [line[i - 1], line[i]];

    wall.face(
      [
        [p, low, near],
        [q, low, far],
        [q, high, far],
        [p, high, near],
      ],
      [(p + q) / 2 - u, 0, (near + far) / 2 - v]
    );
  }
}

/** The two ends of something that stands `v` m out, its front built apart. */
export function ends(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  back = 0
) {
  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, low, back],
        [u, low, v],
        [u, high, v],
        [u, high, back],
      ],
      [side, 0, 0]
    );
}

/** `parts` windows side by side in a span, `gap` m between them. */
export function lights([l, r]: Span, parts: number, gap = 0.1): Span[] {
  const wide = (r - l + gap) / parts;

  return Array.from({ length: parts }, (_, i): Span => [
    l + i * wide,
    l + (i + 1) * wide - gap,
  ]);
}

/** An outline on a wall as a flat face: an arch's panel, say. */
export const sheet = (wall: Elevation, points: Span[], v: number) =>
  wall.face(
    points.map(([u, y]) => [u, y, v] as const),
    [0, 0, 1]
  );

/** A flat strip along an arch's line, `wide` m over it: a band with no edges. */
export function rim(wall: Elevation, line: Span[], wide: number, v: number) {
  const over = line.map(([u, y], i): Span => {
    const [p, q] = [
      line[Math.max(i - 1, 0)],
      line[Math.min(i + 1, line.length - 1)],
    ];

    const [du, dy] = [q[0] - p[0], q[1] - p[1]];
    const length = Math.hypot(du, dy);

    return [u - (dy / length) * wide, y + (du / length) * wide];
  });

  for (let i = 1; i < line.length; i++)
    sheet(wall, [line[i - 1], line[i], over[i], over[i - 1]], v);
}

/** A round-headed or flat-arched window: glass, and wall over its corners. */
export function arched(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  v: number,
  behind: number,
  options: Parameters<Elevation["glaze"]>[2] = {}
) {
  const line = head(hole);
  const [l, r] = hole.u;

  wall.glaze(glass, hole, { v, ...options });
  wall.b.use(behind);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    sheet(wall, [[p[0] + q[0] < l + r ? l : r, hole.y[1]], p, q], v + 0.01);
  }
}

/** A clock's face: a dark dial, pale marks for the hours, and its hands. */
export function clock(
  wall: Elevation,
  [u, y]: Span,
  radius: number,
  v: number,
  [rim, dial, marks]: [number, number, number]
) {
  const { b } = wall;

  const spoke = (
    turns: number,
    [from, to]: Span,
    wide: number,
    out: number
  ) => {
    const [x, z] = [
      Math.sin(turns * Math.PI * 2),
      Math.cos(turns * Math.PI * 2),
    ];

    sheet(
      wall,
      [
        [u + x * from - z * wide, y + z * from + x * wide],
        [u + x * from + z * wide, y + z * from - x * wide],
        [u + x * to + z * wide, y + z * to - x * wide],
        [u + x * to - z * wide, y + z * to + x * wide],
      ],
      out
    );
  };

  b.use(rim);
  wall.disc(u, y, radius * 1.1, v, { sides: 20, back: 0 });
  b.use(dial);
  wall.disc(u, y, radius, v + 0.02, { sides: 20 });
  b.use(marks);

  for (let hour = 0; hour < 12; hour++)
    spoke(
      hour / 12,
      [radius * 0.66, radius * 0.92],
      radius * (hour % 3 ? 0.05 : 0.08),
      v + 0.03
    );

  spoke(0.17, [-radius * 0.12, radius * 0.5], radius * 0.05, v + 0.05);
  spoke(0.72, [-radius * 0.15, radius * 0.8], radius * 0.035, v + 0.06);
}

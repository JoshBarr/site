import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { around, bar, ends, lights, patch } from "./officeFronts";
import { roll } from "./weathered";

// What the two halls of Kāinga Rua share. They're one design: rooms round a
// court with open galleries on its side, pale panels and dark boards outside,
// the same few windows over and over, and thin pale roofs that stand out past
// the walls. Heights are floor to floor, 2.65 m, in both.

export const WHITE = 0xc4c4c4;
export const RED = 0x565656;
export const NAVY = 0x565656;
export const BASE = 0x7e7e7e;
const ROOF = 0xb8b8b8;
const EDGE = 0x9e9e9e;
const FRAME = 0xcccccc;
const RAIL = 0xc8c8c8;

/** A wall from `low` up to a top that can slope from one end to the other. */
export function clad(
  wall: Elevation,
  [l, r]: Span,
  [low, left, right = left]: readonly [number, number, number?],
  tone: number,
  v = 0
) {
  wall.b.use(tone);
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, right, v],
      [l, left, v],
    ],
    [0, 0, 1]
  );
}

/** Pale panels, and the joints between them at the floors and at `uprights`. */
export function panels(
  wall: Elevation,
  span: Span,
  heights: readonly [number, number, number?],
  floors: number[],
  uprights: number[] = []
) {
  const [low, left, right = left] = heights;
  clad(wall, span, heights, WHITE);
  wall.b.use(0xa2a2a2);

  for (const y of floors) patch(wall, span, around(y, 0.02), 0.02);

  for (const u of uprights)
    patch(wall, around(u, 0.02), [low, Math.min(left, right)], 0.02);
}

/** Dark boards with raised battens along them, 1.3 m apart. */
export function battened(
  wall: Elevation,
  span: Span,
  heights: readonly [number, number, number?],
  battens: number[]
) {
  clad(wall, span, heights, RED);
  wall.b.use(0x6c6c6c);

  for (const y of battens) bar(wall, span, around(y, 0.05), 0.045);
}

/** Weatherboards: a line of shade under each. */
export function boarded(
  wall: Elevation,
  span: Span,
  heights: readonly [number, number, number?],
  tone: number,
  shade: number,
  step = 0.25
) {
  const [low, left, right = left] = heights;
  clad(wall, span, heights, tone);
  wall.b.use(shade);

  for (let y = low + step; y < Math.min(left, right) - 0.1; y += step)
    patch(wall, span, around(y, 0.025), 0.02);
}

/**
 * A window: its frame, `panes` of glass side by side, and its sill. It stands
 * far enough out to cover the battens behind it.
 */
export function lit(
  wall: Elevation,
  [l, r]: Span,
  [sill, top]: Span,
  {
    panes = 1,
    bars = [],
    frame = FRAME,
    v = 0.075,
    edge = 0.06,
  }: {
    panes?: number;
    /** Heights of bars across it. */
    bars?: number[];
    frame?: number;
    v?: number;
    edge?: number;
  } = {}
) {
  const { b } = wall;
  const seed = Math.round(Math.abs(l) * 710 + sill * 1310 + r * 90);
  const chance = roll(seed);
  b.use(frame);
  patch(wall, [l - edge, r + edge], [sill - edge, top + edge], v);
  wall.moulding(
    [l - edge, r + edge],
    [
      [v, sill - edge],
      [v + 0.07, sill - edge],
      [v + 0.07, sill],
      [v, sill + 0.02],
    ],
    false
  );

  const glow = chance < 0.4 ? 0x34 + Math.round(chance * 120) : 0x06;
  b.use(0x34 * 0x010101 + Math.round(chance * 8) * 0x010101, glow * 0x010101);

  for (const pane of lights([l, r], panes, 0.07))
    patch(wall, pane, [sill, top], v + 0.03);

  b.use(frame);

  for (const y of bars) patch(wall, [l, r], around(y, 0.03), v + 0.055);
}

/** The same windows on each of several floors. */
export function stack(
  wall: Elevation,
  columns: readonly (readonly [number, number, number?])[],
  rows: readonly Span[],
  options: Parameters<typeof lit>[3] = {}
) {
  for (const row of rows)
    for (const [l, r, panes = 1] of columns)
      lit(wall, [l, r], row, { ...options, panes });
}

export interface Walk {
  /** The floors people walk along, over the ground. */
  floors: number[];
  ground: number;
  /** The underside of the roof. */
  top: number;
  deep?: number;
  /** How far apart the rooms' doors are. */
  rooms?: number;
}

/**
 * Open galleries on a side of the court, set out along the line of their
 * balustrades: the rooms' wall and doors behind, and posts up to the roof.
 */
export function galleries(
  wall: Elevation,
  [l, r]: Span,
  { floors, ground, top, deep = 1.6, rooms = 3.3 }: Walk
) {
  const { b } = wall;
  const count = Math.max(1, Math.round((r - l) / rooms));
  const room = (r - l) / count;
  b.use(0x868686);
  patch(wall, [l, r], [ground - 0.5, top], -deep);

  for (const floor of [ground, ...floors]) {
    if (floor + 2.1 > top + 0.2) continue;

    for (let i = 0; i < count; i++) {
      const u = l + room * (i + 0.5) + (i % 2 ? 0.35 : -0.35);
      b.use(0x424242);
      patch(
        wall,
        around(u, 0.45),
        [floor, Math.min(floor + 2.05, top)],
        0.03 - deep
      );

      if (i % 2) continue;

      const chance = roll(Math.round(u * 77 + floor * 510));
      b.use(0x8a8a8a, chance < 0.75 ? 0xb4b4b4 : 0);
      patch(
        wall,
        around(u + room / 2, 0.16),
        [floor + 2.12, Math.min(floor + 2.26, top)],
        0.05 - deep
      );
    }
  }

  // Each floor's edge and its solid balustrade are one pale band.
  for (const floor of floors) {
    b.use(WHITE);
    wall.moulding(
      [l, r],
      [
        [-deep, floor - 0.22],
        [0, floor - 0.22],
        [0, floor + 1.05],
        [-0.1, floor + 1.05],
        [-0.1, floor],
        [-deep, floor],
      ],
      false
    );
  }

  b.use(RAIL);

  for (let i = 0; i <= count; i++)
    wall.block(
      around(l + 0.06 + ((r - l - 0.12) * i) / count, 0.06),
      [ground - 0.5, top],
      0.05,
      -0.07,
      "upright"
    );
}

/** A thin roof through its corners, in order round it: top, edges and underside. */
export function lid(b: ModelBuilder, corners: readonly Vec[], thick = 0.24) {
  const points = [...corners];
  const lower = points.map(([x, y, z]): Vec => [x, y - thick, z]);

  const middle = [0, 1, 2].map(
    (k) => points.reduce((sum, p) => sum + p[k], 0) / points.length
  );

  b.use(ROOF);
  sheet(b, points);
  b.use(EDGE);
  sheet(b, lower, false);

  points.forEach((p, i) => {
    const next = (i + 1) % points.length;
    b.quad(
      [middle[0], (p[1] + points[next][1]) / 2, middle[2]],
      p,
      points[next],
      lower[next],
      lower[i]
    );
  });
}

/** A dark line on the roofs where two slopes meet. */
export function crease(b: ModelBuilder, p: Vec, q: Vec, half = 0.07) {
  const [dx, dz] = [q[0] - p[0], q[2] - p[2]];
  const length = Math.hypot(dx, dz);
  const [x, z] = [(-dz / length) * half, (dx / length) * half];
  b.use(0x848484);
  sheet(b, [
    [p[0] - x, p[1] + 0.05, p[2] - z],
    [p[0] + x, p[1] + 0.05, p[2] + z],
    [q[0] + x, q[1] + 0.05, q[2] + z],
    [q[0] - x, q[1] + 0.05, q[2] - z],
  ]);
}

/** Struts from a wall up to the edge of the roof over it. */
export function struts(
  wall: Elevation,
  places: number[],
  [low, high]: Span,
  out: number
) {
  wall.b.use(RAIL);

  for (const u of places) {
    const line: Span[] = [
      [0, low],
      [out, high],
    ];

    for (const side of [-1, 1])
      wall.face(
        [
          [u + side * 0.04, line[0][1], 0],
          [u + side * 0.04, line[1][1], out],
          [u + side * 0.04, line[1][1] + 0.1, out],
          [u + side * 0.04, line[0][1] + 0.14, 0],
        ],
        [side, 0, 0]
      );

    wall.face(
      [
        [u - 0.04, low, 0],
        [u + 0.04, low, 0],
        [u + 0.04, high, out],
        [u - 0.04, high, out],
      ],
      [0, -1, 0.6]
    );
  }
}

/** A flat canopy on a wall. */
export function canopy(wall: Elevation, span: Span, y: Span, out: number) {
  wall.b.use(RAIL);
  bar(wall, span, y, out);
  ends(wall, span, y, out);
}

/** Downpipes. */
export function pipes(wall: Elevation, places: number[], y: Span, tone = RAIL) {
  wall.b.use(tone);

  for (const u of places) wall.block(around(u, 0.05), y, 0.1, 0, "upright");
}

/** A door, plain and dark, in a pale frame. */
export function door(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  tone = 0x424242
) {
  wall.b.use(FRAME);
  patch(wall, [l - 0.07, r + 0.07], [low, high + 0.07], 0.03);
  wall.b.use(tone);
  patch(wall, [l, r], [low, high], 0.06);
}

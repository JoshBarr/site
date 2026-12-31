import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { roll } from "./weathered";

// What the blocks of Massey University's Wellington campus share: long bands
// of windows, handrails round flat roofs, and the machines on them. There are
// a lot of windows, so each is as few triangles as will do.

export const GLASS = 0x363636;

/** A thin bar with no ends, of three sides unless `sides` says more. */
export function spar(
  b: ModelBuilder,
  p: Vec,
  q: Vec,
  radius: number,
  sides = 3
) {
  const axis = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const flat = Math.hypot(axis[0], axis[2]);
  const length = Math.hypot(flat, axis[1]);

  if (length < 1e-4) return;

  // Across it on the level, and then square to both.
  const across: Vec =
    flat < 1e-3 ? [1, 0, 0] : [-axis[2] / flat, 0, axis[0] / flat];

  const over: Vec =
    flat < 1e-3
      ? [0, 0, 1]
      : [
          (-axis[0] * axis[1]) / (flat * length),
          flat / length,
          (-axis[2] * axis[1]) / (flat * length),
        ];

  b.loft(
    [p, q].map((end) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = ((i + 0.5) / sides) * 2 * Math.PI + Math.PI / 2;
        const [c, s] = [Math.cos(angle) * radius, Math.sin(angle) * radius];

        return [
          end[0] + across[0] * c + over[0] * s,
          end[1] + over[1] * s,
          end[2] + across[2] * c + over[2] * s,
        ];
      })
    ),
    { caps: false }
  );
}

/** A handrail along a line of feet: its posts, a top rail and one or more under it. */
export function railing(
  b: ModelBuilder,
  line: readonly Vec[],
  {
    high = 1.05,
    every = 2.4,
    under = [0.5],
    radius = 0.03,
  }: { high?: number; every?: number; under?: number[]; radius?: number } = {}
) {
  const lift = ([x, y, z]: Vec, up: number): Vec => [x, y + up, z];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    for (const up of [high, ...under.map((k) => k * high)])
      spar(b, lift(p, up), lift(q, up), radius);

    const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const steps = Math.max(1, Math.round(length / every));

    for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
      const t = k / steps;

      const foot: Vec = [
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t,
        p[2] + (q[2] - p[2]) * t,
      ];

      spar(b, foot, lift(foot, high), radius);
    }
  }
}

export interface Ribbon {
  /** How far out the glass is. */
  v?: number;
  /** The rooms behind it, each of them lit or dark after nightfall. */
  rooms?: number;
  panes?: number;
  frame?: number;
  /** How wide its mullions are. */
  wide?: number;
  /** Heights of bars that run the length of it. */
  bars?: number[];
  seed?: number;
  /** The share of rooms that are lit. */
  lit?: number;
  glass?: number;
}

/** A band of windows: dark glass, and the bars between its panes. */
export function ribbon(
  wall: Elevation,
  [l, r]: Span,
  [sill, top]: Span,
  {
    v = 0.05,
    rooms = Math.max(1, Math.round((r - l) / 3.6)),
    panes = Math.max(1, Math.round((r - l) / 1.2)),
    frame = 0x8c8c8c,
    wide = 0.07,
    bars = [],
    seed = l * 13 + sill * 101,
    lit = 0.32,
    glass = GLASS,
  }: Ribbon = {}
) {
  const { b } = wall;
  const room = (r - l) / rooms;

  for (let i = 0; i < rooms; i++) {
    const chance = roll(seed * 10 + i * 37 + 11);
    const glow = chance < lit ? 0x58 + Math.round(chance * 90) : 0x08;
    b.use(glass + Math.round(chance * 6) * 0x010101, glow * 0x010101);
    patch(wall, [l + room * i, l + room * (i + 1)], [sill, top], v);
  }

  b.use(frame);

  for (let i = 1; i < panes; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / panes, wide / 2),
      [sill, top],
      v + 0.02
    );

  for (const y of bars) patch(wall, [l, r], around(y, wide / 2), v + 0.025);
}

/** One of the big fans or coolers that stand on the roofs. */
export function cooler(
  b: ModelBuilder,
  [x, y, z]: Vec,
  [wide, high, deep]: Vec
) {
  b.use(0x929292);
  b.box(
    [x - wide / 2, y, z - deep / 2],
    [x + wide / 2, y + high, z + deep / 2]
  );
  b.use(0x4a4a4a);
  const radius = Math.min(wide, deep) * 0.38;

  b.polygon(
    [x, y, z],
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = ((i + 0.5) / 8) * 2 * Math.PI;

      return [
        x + Math.cos(angle) * radius,
        y + high + 0.02,
        z + Math.sin(angle) * radius,
      ];
    })
  );
}

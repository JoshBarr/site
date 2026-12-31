import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { type axes, sheet } from "./axes";
import { Elevation, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { pick, roll } from "./weathered";

// What Wellington College's buildings share: dark ribbed metal, weathered
// boards, brick with a window or two in it, and white-framed windows. There
// are hundreds of windows, so each is a white sheet with its panes over it.

export const CONCRETE = 0x848484;
export const METAL = 0x424242;
export const WHITE = 0xc4c4c4;
export const BRICK = 0x636363;
export const PALE_ROOF = 0x9e9e9e;
export const BOARDS = 0x767676;

/** Grey by day, and at night some panes lit and the rest nearly dark. */
export function dark(b: ModelBuilder, seed: number, lit = 0.3) {
  const chance = roll(seed);
  const glow = chance < lit ? 0x46 + Math.round((chance / lit) * 34) : 0x07;

  b.use(pick([0x2f2f2f, 0x343434, 0x393939], roll(seed + 71)), glow * 0x010101);
}

export interface Paned {
  v?: number;
  /** Panes across: how many, or where the bars between them are, 0 to 1. */
  across?: number | readonly number[];
  /** Bars that lie across it, from its sill at 0 to its head at 1. */
  bars?: readonly number[];
  frame?: number;
  wide?: number;
  seed?: number;
  lit?: number;
}

/** A framed window: a sheet of the frame's colour, and its panes over that. */
export function paned(
  wall: Elevation,
  [l, r]: Span,
  [sill, top]: Span,
  {
    v = 0.04,
    across = 1,
    bars = [],
    frame = WHITE,
    wide = 0.07,
    seed = l * 17 + sill * 131,
    lit = 0.3,
  }: Paned = {}
) {
  const { b } = wall;
  b.use(frame);
  patch(wall, [l, r], [sill, top], v);

  const inner =
    across instanceof Array
      ? across
      : Array.from(
          { length: Number(across) - 1 },
          (_, i) => (i + 1) / Number(across)
        );

  const lines = [0, ...inner, 1].map((t) => l + (r - l) * t);
  const levels = [0, ...bars, 1].map((t) => sill + (top - sill) * t);
  dark(b, seed * 7 + 3, lit);

  for (let i = 1; i < lines.length; i++)
    for (let j = 1; j < levels.length; j++)
      patch(
        wall,
        [
          lines[i - 1] + (i === 1 ? wide : wide / 2),
          lines[i] - (i === lines.length - 1 ? wide : wide / 2),
        ],
        [
          levels[j - 1] + (j === 1 ? wide : wide / 2),
          levels[j] - (j === levels.length - 1 ? wide : wide / 2),
        ],
        v + 0.02
      );
}

interface Ribbed {
  tone?: number;
  rib?: number;
  every?: number;
  wide?: number;
  v?: number;
}

/** A plain wall with upright ribs, or the shadows between boards, down it. */
export function ribbed(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  { tone = METAL, rib = 0x555555, every = 0.5, wide = 0.12, v = 0 }: Ribbed = {}
) {
  wall.b.use(tone);
  patch(wall, [l, r], [low, high], v);
  wall.b.use(rib);
  wall.row([l + 0.1, r - 0.1], [low, high], v + 0.02, every, wide);
}

/** Lines that lie along a wall: the laps of boards, or joints. */
export function laps(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  every: number,
  { v = 0.02, tone = 0x686868, wide = 0.05 } = {}
) {
  wall.b.use(tone);
  const n = Math.max(1, Math.round((high - low) / every));

  for (let i = 1; i < n; i++)
    patch(wall, [l, r], around(low + ((high - low) * i) / n, wide / 2), v);
}

/** The walls round these corners, each given from its left end as it's seen. */
export const walls = (b: ModelBuilder, corners: readonly Place[]) =>
  corners.map(
    (corner, i) => new Elevation(b, corner, corners[(i + 1) % corners.length])
  );

/** A flat roof with a lip round it: its top, its fascia and its soffit. */
export function lid(
  b: ModelBuilder,
  corners: readonly Place[],
  [low, high]: Span,
  {
    top = PALE_ROOF,
    edge = METAL,
    soffit,
  }: {
    top?: number;
    edge?: number;
    soffit?: number;
  } = {}
) {
  const level = (y: number) => corners.map(([x, z]): Vec => [x, y, z]);
  b.use(top);
  sheet(b, level(high));
  b.use(edge);
  b.loft([level(low), level(high)], { caps: false });

  if (soffit === undefined) return;

  b.use(soffit);
  sheet(b, level(low), false);
}

type Frame = ReturnType<typeof axes>;

/**
 * One slope of a roof, between two lines of `u`, from `[v, y]` to `[v, y]`:
 * its ribs, its edge all round and its soffit.
 */
export function slope(
  b: ModelBuilder,
  { at }: Frame,
  [u0, u1]: Span,
  [from, to]: readonly [Span, Span],
  {
    top = PALE_ROOF,
    rib = 0x8c8c8c,
    edge = WHITE,
    soffit = 0xa6a6a6,
    deep = 0.22,
    every = 1.05,
  }: {
    top?: number;
    rib?: number;
    edge?: number;
    soffit?: number;
    deep?: number;
    every?: number;
  } = {}
) {
  const sheeted = (off: number): Vec[] => [
    at(u0, from[0], from[1] + off),
    at(u0, to[0], to[1] + off),
    at(u1, to[0], to[1] + off),
    at(u1, from[0], from[1] + off),
  ];

  b.use(top);
  sheet(b, sheeted(0));
  b.use(edge);
  b.loft([sheeted(-deep), sheeted(0)], { caps: false });
  b.use(soffit);
  sheet(b, sheeted(-deep), false);
  b.use(rib);
  const n = Math.round((u1 - u0) / every);

  for (let i = 1; i < n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;

    sheet(b, [
      at(u - 0.05, from[0], from[1] + 0.03),
      at(u - 0.05, to[0], to[1] + 0.03),
      at(u + 0.05, to[0], to[1] + 0.03),
      at(u + 0.05, from[0], from[1] + 0.03),
    ]);
  }
}

/** A dark board with a name on it, in one line or two. */
export function named(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  text: readonly string[],
  size: number,
  v = 0.06
) {
  const { b } = wall;
  b.use(0x3a3a3a);
  wall.block([l, r], [low, high], v, 0);
  b.use(WHITE);

  text.forEach((line, i) =>
    wall.letters(
      line,
      [
        (l + r) / 2,
        low +
          ((high - low) * (text.length - i - 0.5)) / text.length -
          size * 0.36,
        v + 0.015,
      ],
      size,
      { flat: true, weight: 0.13, depth: 0.012 }
    )
  );
}

/**
 * One side of a hipped roof, ribbed: its eave from left to right as it's seen,
 * and the shorter edge at its top, level with that.
 */
export function hip(
  b: ModelBuilder,
  { side, place }: Frame,
  eave: readonly [Place, Place],
  over: readonly [Place, Place],
  [low, high]: Span,
  { top = PALE_ROOF, rib = 0x8c8c8c, every = 1.05 } = {}
) {
  const wall = side(b, ...eave);
  const { length } = wall;
  const [x0, z0] = place(...eave[0]);
  const [dx, dz] = wall.place(1, 0);
  const way = [dx - x0, dz - z0];

  const [near, far] = over.map((p): Span => {
    const [x, z] = place(...p);

    return [
      (x - x0) * way[0] + (z - z0) * way[1],
      (x - x0) * way[1] - (z - z0) * way[0],
    ];
  });

  const deep = near[1];
  b.use(top);
  sheet(b, [
    wall.at([0, low, 0]),
    wall.at([length, low, 0]),
    wall.at([far[0], high, -deep]),
    wall.at([near[0], high, -deep]),
  ]);
  b.use(rib);
  const n = Math.round(length / every);

  for (let i = 1; i < n; i++) {
    const s = (i * length) / n;

    const t = Math.min(
      near[0] > 0.01 ? s / near[0] : 1,
      length - far[0] > 0.01 ? (length - s) / (length - far[0]) : 1,
      1
    );

    const y = low + (high - low) * t + 0.03;

    sheet(b, [
      wall.at([s - 0.05, low + 0.03, 0]),
      wall.at([s + 0.05, low + 0.03, 0]),
      wall.at([s + 0.05, y, -deep * t]),
      wall.at([s - 0.05, y, -deep * t]),
    ]);
  }
}

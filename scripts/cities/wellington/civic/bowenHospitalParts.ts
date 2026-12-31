import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { lightsIn } from "./hospitalGrounds";
import { bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// What Bowen Hospital's buildings in Crofton Downs share: white block walls,
// brown boards under long bands of windows, and white gutters round tiled
// roofs. They're all set out on one grid, so they meet where they should.

/** The grid's own corner, NZTM: x is east of it and z south. */
const [EAST, NORTH] = [1748030, 5430960];

export const BLOCKWORK = 0xb0b0b0;
export const COURSE = 0x9c9c9c;
export const BOARDS = 0x484848;
export const GAP = 0x3c3c3c;
export const CONCRETE = 0x8c8c8c;
export const TRIM = 0xbcbcbc;
export const GUTTER = 0xa0a0a0;
export const STEEL = 0xb0b0b0;
export const SHADE = 0x3a3a3a;
const LAMP = 0x808080;
const LIT = 0xffffff;

/** Turns places on the hospital's grid into a building's own metres. */
export function grounds([east, north]: Civic["site"]) {
  const [dx, dz] = [EAST - east, north - NORTH];
  const place = ([x, z]: Place): Place => [x + dx, z + dz];

  const side = (b: ModelBuilder, from: Place, to: Place) =>
    new Elevation(b, place(from), place(to));

  return {
    place,

    /** A wall from its left end to its right, as it's seen from outside. */
    side,

    /** Walls one after the other round a line of places, left to right. */
    round: (b: ModelBuilder, line: readonly Place[]) =>
      line.slice(1).map((to, i) => side(b, line[i], to)),

    /** What the tiles leave out: a wall as thin as they have it. */
    wall: (from: Place, to: Place, high: number) => {
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const [x, z] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
      const [out, past] = [0.15, 0.1];

      const corner = (p: Place, along: number, by: number) =>
        place([p[0] + x * along - z * by, p[1] + z * along + x * by]);

      return {
        outline: [
          corner(from, -past, out),
          corner(to, past, out),
          corner(to, past, -out),
          corner(from, -past, -out),
        ],
        high,
      };
    },
  };
}

/** Upright boards in dark stain, with the gaps between some of them. */
export function boarded(
  wall: Elevation,
  [l, r]: Span,
  y: Span,
  { v = 0.02, every = 0.75, hex = BOARDS, gap = GAP } = {}
) {
  wall.b.use(hex);
  patch(wall, [l, r], y, v);
  const n = Math.round((r - l) / every);
  wall.b.use(gap);

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;
    patch(wall, [u - 0.02, u + 0.02], y, v + 0.01);
  }
}

/** A pier or a wall of white blocks that stands out `v` m, with its courses. */
export function blockwork(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  { back = 0, course = 0.6, hex = BLOCKWORK, line = COURSE } = {}
) {
  wall.b.use(hex);
  wall.block([l, r], [low, high], v, back, "upright");
  wall.b.use(line);
  const n = Math.round((high - low) / course);

  for (let i = 1; i < n; i++) {
    const y = low + ((high - low) * i) / n;
    patch(wall, [l, r], [y - 0.012, y + 0.012], v + 0.008);
  }
}

/** A long band of windows in white frames: a room to every few of them. */
export function ribbon(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  y: Span,
  {
    v = 0.09,
    room = 2.7,
    light = 0.75,
    paint = TRIM,
    bars = [],
    lit = 0.34,
    seed = 1,
    drawn = 0.25,
  }: {
    v?: number;
    room?: number;
    /** How wide each light is. */
    light?: number;
    paint?: number;
    bars?: readonly number[];
    lit?: number;
    seed?: number;
    /** The share of rooms with their blinds down. */
    drawn?: number;
  } = {}
) {
  const rooms = Math.max(1, Math.round((r - l) / room));
  const wide = (r - l) / rooms;

  for (let i = 0; i < rooms; i++) {
    const from = l + wide * i;
    const own = seed * 13 + i * 5;
    const blind = ((own * 37) % 100) / 100 < drawn;

    lightsIn(wall, glass, [from + 0.04, from + wide - 0.04], y, {
      paint,
      across: Math.max(1, Math.round(wide / light)),
      bars,
      v,
      wide: 0.05,
      thin: 0.045,
      lit,
      glow: 0x7c,
      behind: blind ? 0x86 : 0x34,
      seed: own,
    });
  }
}

/** A ward's window: a wide pane, and a casement on each side of it. */
export function casements(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  { v = 0.14, lit = 0.4, seed = 1 } = {}
) {
  const blind = (seed * 37) % 100 < 35;

  lightsIn(wall, glass, [l, r], [low, high], {
    paint: TRIM,
    v,
    lit,
    glow: 0x7c,
    behind: blind ? 0x88 : 0x36,
    seed,
  });

  wall.b.use(TRIM);
  const wide = (r - l) * 0.26;
  const bar = low + (high - low) * 0.56;

  for (const [from, to] of [
    [l, l + wide],
    [r - wide, r],
  ]) {
    const at = from === l ? to : from;
    patch(wall, [at - 0.03, at + 0.03], [low, high], v + 0.04);
    patch(wall, [from, to], [bar - 0.03, bar + 0.03], v + 0.04);
  }
}

/** A white gutter along a roof's edge, left to right from outside. */
export function gutter(wall: Elevation, y: number, hex = GUTTER) {
  wall.b.use(hex);
  bar(wall, [-0.12, wall.length + 0.12], [y - 0.2, y + 0.05], 0.15, 0.01);
}

/** Something flat laid against a wall, with a top, an underside and ends. */
export function ledge(
  wall: Elevation,
  u: Span,
  y: Span,
  [back, v]: Span,
  hex: number
) {
  wall.b.use(hex);
  bar(wall, u, y, v, back);
  ends(wall, u, y, v, back);
}

/** A sunshade of level slats that stands out over a band of windows. */
export function sunshade(
  wall: Elevation,
  u: Span,
  [low, high]: Span,
  [back, v]: Span,
  { hex = 0xb4b4b4, slat = 0x8a8a8a, slats = 6 } = {}
) {
  ledge(wall, u, [low, high], [back, v], hex);
  wall.b.use(slat);

  for (let i = 1; i < slats; i++) {
    const y = low + ((high - low) * i) / slats;
    patch(wall, u, [y - 0.03, y + 0.03], v + 0.012);
  }
}

/** The same wall `v` m further out, or in if it's less than nothing. */
export const further = (wall: Elevation, v: number) =>
  new Elevation(wall.b, wall.place(0, v), wall.place(wall.length, v));

/** A rail along a line of places, level or up a slope, with upright posts. */
export function handrail(
  b: ModelBuilder,
  line: readonly Vec[],
  { tall = 1.05, every = 1.3, bars = [1, 0.12], thick = 0.05 } = {}
) {
  for (const [i, q] of line.slice(1).entries()) {
    const p = line[i];
    const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const [x, z] = [(q[0] - p[0]) / long, (q[2] - p[2]) / long];
    const [dx, dz] = [(-z * thick) / 2, (x * thick) / 2];

    const strip = (from: Vec, to: Vec, low: number, high: number) =>
      b.slab(
        [
          [from[0] - dx, from[1] + low, from[2] - dz],
          [to[0] - dx, to[1] + low, to[2] - dz],
          [to[0] - dx, to[1] + high, to[2] - dz],
          [from[0] - dx, from[1] + high, from[2] - dz],
        ],
        [dx * 2, 0, dz * 2]
      );

    for (const t of bars) strip(p, q, tall * t - 0.06, tall * t);

    const n = Math.max(1, Math.round(long / every));

    for (let k = 0; k <= n; k++) {
      const t = k / n;

      const at: Vec = [
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t,
        p[2] + (q[2] - p[2]) * t,
      ];

      strip(
        [at[0] - x * 0.025, at[1], at[2] - z * 0.025],
        [at[0] + x * 0.025, at[1], at[2] + z * 0.025],
        0,
        tall - 0.06
      );
    }
  }
}

/** Lamps in a ceiling: small squares that face down. */
export function downlights(
  b: ModelBuilder,
  places: readonly Place[],
  y: number,
  half = 0.14
) {
  b.use(LAMP, LIT);

  for (const [x, z] of places) {
    const corner = (dx: number, dz: number): Vec => [
      x + dx * half,
      y,
      z + dz * half,
    ];

    b.polygon(
      [x, y + 9, z],
      [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
    );
  }
}

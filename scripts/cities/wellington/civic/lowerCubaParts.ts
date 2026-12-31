import type { BufferGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Elevation, Opening, Span } from "./elevation";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Panes } from "./quayParts";
import type { Look, PaneBuilder } from "./shapes";
import { roll } from "./weathered";

// What the old fronts of lower Cuba Street share: arches of a few flat
// lengths, since a front has dozens of them, and windows of one pane with
// their sashes drawn over it.

const PANE: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

/** Round an arched head from left to right, along and up, in `steps` lengths. */
export function arch(
  { u: [l, r], y: [, top], rise = 0 }: Opening,
  steps = 6
): Span[] {
  if (!rise)
    return [
      [l, top],
      [r, top],
    ];

  const half = (r - l) / 2;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const turn = Math.asin(Math.min(half / radius, 1));

  return Array.from({ length: steps + 1 }, (_, i): Span => {
    const angle = turn * ((2 * i) / steps - 1);

    return [
      l + half + Math.sin(angle) * radius,
      top - radius + Math.cos(angle) * radius,
    ];
  });
}

/** Steps for an arch: a flat one needs few, and a wide one more. */
const stepsFor = ({ u: [l, r], rise = 0 }: Opening) => {
  if (rise < (r - l) * 0.4) return 4;

  return r - l > 1.2 ? 9 : 6;
};

/** A wall's face with its openings cut and their sides back to the glass. */
export function pierced(
  wall: Elevation,
  span: Span,
  heights: Span,
  v: number,
  holes: readonly Opening[],
  back: number
) {
  wall.skin(
    span,
    heights,
    v,
    holes.map(({ u, y }) => ({ u, y })),
    back
  );

  // An arch's corners: the wall over it, and the arch's own underside.
  for (const hole of holes) {
    if (!hole.rise) continue;

    const { u, y } = hole;
    const line = arch(hole, stepsFor(hole));
    const middle = (u[0] + u[1]) / 2;

    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];
      const at = (p[0] + q[0]) / 2;

      sheet(wall, [[at < middle ? u[0] : u[1], y[1]], p, q], v);
      wall.face(
        [
          [p[0], p[1], back],
          [q[0], q[1], back],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [middle - at, -1, 0]
      );
    }
  }
}

/** A moulding over an arch, `wide` m, whose underside is the wall's own. */
export function hood(
  wall: Elevation,
  hole: Opening,
  {
    wide,
    v,
    back,
    gap = 0,
  }: { wide: number; v: number; back: number; gap?: number }
) {
  const { u, y, rise = 0 } = hole;

  const over: Opening = {
    u: [u[0] - gap, u[1] + gap],
    y: [y[0], y[1] + gap],
    rise: rise ? rise + gap * Math.min(1, rise / ((u[1] - u[0]) / 2)) : 0,
  };

  wall.band(arch(over, stepsFor(hole)), wide, v, back, gap > 0);
}

interface Sashed {
  v: number;
  paint: number;
  /** Where its sashes meet, as a share of its height, or 0. */
  meet?: number;
  /** Small panes in the upper sash, across and up. */
  small?: Span;
  /** Bars across at these shares of its height. */
  bars?: readonly number[];
  frame?: number;
  lit?: number;
  glow?: number;
  seed?: number;
}

/** A window's one pane, lit or not after dark, and its sashes over it. */
export function sashed(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v,
    paint,
    meet = 0.5,
    small,
    bars = [],
    frame = 0.06,
    lit = 0.45,
    glow = 0x80,
    seed = hole.u[0] * 7 + hole.y[0] * 31,
  }: Sashed
) {
  const { b } = wall;
  const { u, y } = hole;
  const [low, high] = y;
  const out = v + 0.03;
  const line = arch(hole, stepsFor(hole));
  const spring = line[0][1];
  const y0 = low + (high - low) * meet;

  wall.glaze(glass, { u, y }, { v, across: 1, lit, glow, seed, look: PANE });
  b.use(paint);

  for (const side of [
    [u[0], u[0] + frame],
    [u[1] - frame, u[1]],
  ] satisfies Span[])
    patch(wall, side, [low, spring], out);

  patch(wall, u, [low, low + frame * 1.4], out);

  if (hole.rise) {
    const middle = (u[0] + u[1]) / 2;
    const foot = Math.min(spring, high - hole.rise);

    const inner = line.map(([a, c]): Span => {
      const length = Math.hypot(a - middle, c - foot) || 1;

      return [
        a - ((a - middle) / length) * frame,
        c - ((c - foot) / length) * frame,
      ];
    });

    for (let i = 1; i < line.length; i++)
      sheet(wall, [line[i - 1], line[i], inner[i], inner[i - 1]], out);
  } else patch(wall, u, [high - frame, high], out);

  if (meet) bar(wall, u, [y0 - 0.03, y0 + 0.03], out + 0.02, v);

  for (const share of bars)
    patch(wall, u, around(low + (high - low) * share, 0.016), out);

  if (!small) return;

  for (let i = 1; i < small[0]; i++)
    patch(
      wall,
      around(u[0] + ((u[1] - u[0]) * i) / small[0], 0.014),
      [y0, high],
      out
    );

  for (let i = 1; i < small[1]; i++)
    patch(wall, u, around(y0 + ((high - y0) * i) / small[1], 0.014), out);
}

interface Steel {
  v: number;
  /** Panes across and up. */
  grid: Span;
  lit?: number;
  glow?: number;
  behind?: number;
  /** Lit in parts this wide, m, as a long one's rooms are. */
  room?: number;
}

/** A window whose bars the scene's own glass draws, dark or lit behind it. */
export function steel(
  wall: Elevation,
  glass: Panes,
  hole: Opening,
  { v, grid, lit = 0.45, glow = 0x80, behind = 0x34, room = 99 }: Steel
) {
  const [l, r] = hole.u;
  const rooms = Math.max(1, Math.round((r - l) / room));

  for (let i = 0; i < rooms; i++) {
    const seed = Math.round((l + i * 3.7) * 131 + hole.y[0] * 517);
    const on = roll(seed + 40000) < lit;
    const tone = on ? glow * (0.6 + 0.4 * roll(seed + 70000)) : 0x0c;

    wall.b.use(behind * 0x010101, Math.round(tone) * 0x010101);
    patch(
      wall,
      [l + ((r - l) * i) / rooms, l + ((r - l) * (i + 1)) / rooms],
      hole.y,
      v - 0.05
    );
  }

  glass.add(wall, hole, v, grid[0], grid[1]);
}

/** All of a front's glass, from the two that make it. */
export const allGlass = (one: PaneBuilder, other: Panes): BufferGeometry =>
  mergeGeometries([one.build(), other.build()]);

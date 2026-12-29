import type { Elevation, Opening, Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Look, PaneBuilder } from "./shapes";

// What Wellington Girls' College's two blocks share (brookBlock.ts and
// pipiteaBlock.ts). Heights are over the ground between them.

export const WHITE = 0xb6b6b6;
export const GREY = 0x585858;
export const DARK = 0x464646;
export const FRAME = 0xc2c2c2;
export const ROOF = 0x9c9c9c;

export const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

/** The ground there on the council's model, and its middle. */
export const SITE = [1749094, 5429175, 14.2] as const;

/** Glass in steel bars, `across` panes wide and `up` high, all in `tone`. */
export function barred(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    across,
    up,
    tone = FRAME,
    v = -0.12,
    seed = hole.u[0] * 5 + hole.y[0] * 11,
  }: { across: number; up: number; tone?: number; v?: number; seed?: number }
) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;

  wall.glaze(glass, hole, { v, across: 1, lit: 0.12, seed, look: PANES });
  wall.b.use(tone);

  for (let i = 0; i <= across; i++) {
    const u = l + 0.04 + ((r - l - 0.08) * i) / across;
    patch(wall, [u - 0.04, u + 0.04], [low, high], v + 0.03);
  }

  for (let i = 0; i <= up; i++) {
    const y = low + 0.03 + ((high - low - 0.06) * i) / up;
    patch(wall, [l, r], [y - 0.03, y + 0.03], v + 0.032);
  }
}

/** A stretch of wall in bands of paint, each with its own windows cut in it. */
export function banded(
  wall: Elevation,
  span: Span,
  bands: readonly (readonly [Span, number])[],
  holes: readonly Opening[]
) {
  for (const [y, tone] of bands) {
    wall.b.use(tone);
    wall.skin(
      span,
      y,
      0,
      holes.filter((hole) => hole.y[0] >= y[0] && hole.y[1] <= y[1]),
      -0.17
    );
  }
}

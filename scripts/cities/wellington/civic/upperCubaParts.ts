import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { PROUD, shopWindow } from "./ghuzneeParts";
import { ends, patch } from "./officeFronts";
import type { PaneBuilder } from "./shapes";
import { iron, prop } from "./shopParts";

// What the old buildings of upper Cuba Street share: shops with their lights
// under a verandah, curved iron verandahs, and plain windows at the back.

/** What's between a front that stands out from the block and the block itself. */
export const returns = (
  wall: Elevation,
  tone: number,
  y: Span,
  along?: Span
) => {
  wall.b.use(tone);
  ends(wall, along ?? [0, wall.length], y, 0, -PROUD);
};

interface Bay {
  u: Span;
  /** A way in, its glass down to the step. */
  door?: boolean;
  /** Dark, and nothing to see: a passage. */
  dark?: boolean;
  across?: number;
  /** The panes over it, or none. */
  over?: number;
  show?: "goods" | "tables" | "nothing";
}

/** The street's side of some shops: the wall, its glass and what's behind that. */
export function shopRow(
  wall: Elevation,
  glass: PaneBuilder,
  bays: readonly Bay[],
  {
    foot,
    top,
    up = top + 0.3,
    tone,
    frame = 0x4a4a4a,
    riser = 0.5,
    line = top,
    glow = 0x80,
    seed,
    along = [0, wall.length],
  }: {
    /** The ground along it. */
    foot: (u: number) => number;
    /** The top of the glass, and of the wall over it. */
    top: number;
    up?: number;
    tone: number;
    frame?: number;
    riser?: number;
    /** What the small panes are over. */
    line?: number;
    glow?: number;
    seed: number;
    along?: Span;
  }
) {
  const { b } = wall;
  const low = Math.min(foot(along[0]), foot(along[1])) - 0.6;

  const cut = bays.map((bay) => {
    const ground = Math.max(foot(bay.u[0]), foot(bay.u[1]));
    const open = bay.door || bay.dark;
    const head = bay.over ? line : top;

    const main: Opening = {
      u: bay.u,
      y: [ground + (open ? 0.03 : riser), head],
    };

    const over: Opening = { u: bay.u, y: [line + 0.08, top] };

    return { bay, main, over };
  });

  b.use(tone);
  wall.skin(
    along,
    [low, up],
    0,
    cut.flatMap(({ bay, main, over }) => (bay.over ? [main, over] : [main])),
    -0.24
  );

  for (const [i, { bay, main, over }] of cut.entries()) {
    if (bay.dark) {
      b.use(0x3a3a3a, 0x141414);
      patch(wall, main.u, main.y, -0.23);
    } else if (bay.door)
      sashes(wall, glass, main, {
        v: -0.17,
        paint: frame,
        meet: 0.28,
        across: bay.across ?? 2,
        lit: 1,
        glow,
        frame: 0.09,
        seed: seed + i,
      });
    else
      shopWindow(wall, glass, main, {
        v: -0.15,
        frame,
        across: bay.across,
        show: bay.show,
        glow,
        seed: seed + i,
      });

    if (bay.over)
      sashes(wall, glass, over, {
        v: -0.17,
        paint: frame,
        meet: 0,
        across: bay.over,
        lit: 1,
        glow,
        frame: 0.05,
        seed: seed + i,
      });
  }
}

/** A verandah of curved iron, its gutter along the edge and its ends closed. */
export function bullnose(
  wall: Elevation,
  [l, r]: Span,
  {
    high,
    low,
    reach,
    paint,
    rib,
    gutter,
  }: {
    /** Where it meets the wall, and its gutter. */
    high: number;
    low: number;
    reach: number;
    paint: number;
    rib: number;
    gutter: number;
  }
) {
  const drop = high - low;

  const line = [
    [0, 0],
    [0.5, 0.1],
    [0.78, 0.3],
    [0.94, 0.62],
    [1, 1],
  ].map(([out, down]): Span => [reach * out, high - drop * down]);

  iron(wall, [l, r], line, { paint, rib, under: 0x5c5c5c, every: 0.34 });
  wall.b.use(gutter);
  wall.block([l, r], [low - 0.1, low + 0.03], reach + 0.08, reach - 0.04);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [...line, [0, low] as const].map(([out, up]) => [u, up, out] as const),
      [side, 0, 0]
    );
}

/** Verandah posts, each from the footpath under it. */
export function posts(
  wall: Elevation,
  along: readonly number[],
  v: number,
  foot: (u: number) => number,
  top: number,
  half = 0.05
) {
  for (const u of along) prop(wall, [u, v], [foot(u) - 0.3, top], half);
}

/** Plain windows straight on a wall of the block's, for backs and sides. */
export function plainWindows(
  wall: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[],
  {
    paint,
    sill,
    meet = 0.5,
    across = 1,
    grid,
    lit = 0.35,
  }: {
    paint: number;
    /** The sill's grey, if it has one. */
    sill?: number;
    meet?: number;
    across?: number;
    grid?: Span;
    lit?: number;
  }
) {
  for (const hole of holes) {
    sashes(wall, glass, hole, {
      v: 0.08,
      paint,
      meet,
      across,
      grid,
      lit,
      frame: 0.06,
    });

    if (sill === undefined) continue;
    wall.b.use(sill);
    wall.block(
      [hole.u[0] - 0.08, hole.u[1] + 0.08],
      [hole.y[0] - 0.12, hole.y[0]],
      0.16,
      0,
      "all"
    );
  }
}

/** A small lamp under a verandah, every so far along. */
export function lamps(
  wall: Elevation,
  [l, r]: Span,
  y: number,
  v: number,
  every: number
) {
  const n = Math.max(1, Math.round((r - l) / every));
  wall.b.use(0x808080, 0xffffff);

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.5)) / n;
    wall.block([u - 0.06, u + 0.06], [y - 0.1, y], v + 0.06, v - 0.06, "hung");
  }
}

/** A grey so many times as bright. */
export const shade = (tone: number, by: number) =>
  Math.round((tone & 255) * by) * 0x010101;

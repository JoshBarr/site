import type { Elevation, Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Look, PaneBuilder } from "./shapes";
import { roll } from "./weathered";

// What the towers round Willis Street and Harris Street share: long strips of
// office glass, lit room by room, and outlines whose sides move in or out.

export const OFFICE: Look = { tone: 0.04, day: 0.66, night: 0.16, mesh: 0 };

/** A strip of windows `panes` wide, with a room behind every few of them. */
export function strip(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  y: Span,
  {
    v = 0.05,
    panes,
    rooms = Math.max(1, Math.round((r - l) / 5)),
    rise = 0,
    lit = 0.34,
    glow = 0xa8,
    seed = 1,
    behind = 0x34,
    look = OFFICE,
  }: {
    v?: number;
    panes: number;
    rooms?: number;
    rise?: number;
    lit?: number;
    glow?: number;
    seed?: number;
    behind?: number;
    look?: Look;
  }
) {
  const wide = (r - l) / panes;
  let from = 0;

  for (let i = 0; i < rooms; i++) {
    const to = Math.round((panes * (i + 1)) / rooms);

    if (to === from) continue;

    e.glaze(
      glass,
      { u: [l + from * wide, l + to * wide], y },
      {
        v,
        across: to - from,
        rise,
        lit,
        glow,
        behind,
        look,
        seed: seed * 17 + i * 3 + y[0],
      }
    );
    from = to;
  }
}

/** Flat upright bars at even steps across a span, its two ends among them. */
export function mullions(
  e: Elevation,
  [l, r]: Span,
  y: Span,
  parts: number,
  v: number,
  wide = 0.07
) {
  for (let i = 0; i <= parts; i++) {
    const u = l + wide / 2 + ((r - l - wide) * i) / parts;
    patch(e, [u - wide / 2, u + wide / 2], y, v);
  }
}

/**
 * A convex outline with each side moved out by what `by` says of it, or in if
 * it's under zero. Its corners go left to right as they're seen from outside.
 */
export function shifted(ring: readonly Place[], by: (side: number) => number) {
  const lines = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const way: Place = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];

    return {
      way,
      at: [p[0] - way[1] * by(i), p[1] + way[0] * by(i)] satisfies Place,
    };
  });

  return lines.map(({ at, way }, i): Place => {
    const last = lines[(i + lines.length - 1) % lines.length];
    const turn = last.way[0] * way[1] - last.way[1] * way[0];

    const along =
      ((at[0] - last.at[0]) * way[1] - (at[1] - last.at[1]) * way[0]) / turn;

    return [last.at[0] + last.way[0] * along, last.at[1] + last.way[1] * along];
  });
}

/** Rough slabs of wall, a shade darker or paler each, all `v` m out. */
export function mottled(
  e: Elevation,
  spans: readonly Span[],
  rows: readonly Span[],
  v: number,
  tones: readonly number[],
  seed = 1
) {
  spans.forEach((u, i) =>
    rows.forEach((y, j) => {
      e.b.use(tones[Math.floor(roll(seed + i * 31 + j * 7) * tones.length)]);
      patch(e, u, y, v);
    })
  );
}

/** A row of shop windows at the street: lit glass in frames over a low wall. */
export function shopRow(
  e: Elevation,
  glass: PaneBuilder,
  list: readonly Span[],
  [low, high]: Span,
  {
    v = 0.06,
    frame = 0x505050,
    wide = 1.4,
    seed = 1,
  }: { v?: number; frame?: number; wide?: number; seed?: number } = {}
) {
  list.forEach((u, i) => {
    const panes = Math.max(1, Math.round((u[1] - u[0]) / wide));

    strip(e, glass, u, [low, high], {
      v,
      panes,
      rooms: Math.max(1, Math.round(panes / 3)),
      seed: seed + i,
      lit: 0.9,
      glow: 0x9c,
      behind: 0x48,
      look: { tone: 0.05, day: 0.6, night: 0.1, mesh: 0 },
    });
    e.b.use(frame);
    patch(e, u, [high - 0.09, high], v + 0.02);
    patch(e, u, [low, low + 0.08], v + 0.02);
    mullions(e, u, [low, high], panes, v + 0.02, 0.08);
  });
}

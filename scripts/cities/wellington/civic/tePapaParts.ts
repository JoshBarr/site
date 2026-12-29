import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Front } from "./joinery";
import type { Look, PaneBuilder } from "./shapes";

// What Te Papa's sides share: their greys, and glass over what's solid.

export const CREAM = 0xb6b6b6;
export const TAN = 0xa2a2a2;
export const BASALT = 0x585858;
export const DARK_STONE = 0x3e3e3e;
export const PALE_STONE = 0x6c6c6c;
export const CONCRETE = 0xc6c6c6;
export const WHITE = 0xe0e0e0;
export const ZINC = 0x7c7c7c;
export const LIT = 0x8c8c8c;

const PANE: Look = { tone: 0.05, day: 0.7, night: 0.25, mesh: 0 };

/** The same each time, and different for each: 0 to 1. */
export const roll = (seed: number) => {
  let n = Math.round(seed) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/** Dim panes over a wall that's solid, lit from behind at night. */
export function panes(
  b: ModelBuilder,
  glass: PaneBuilder,
  front: Front,
  [l, r]: [number, number],
  low: number,
  high: (along: number) => number,
  {
    across,
    rise,
    lit = LIT,
    off = 0.05,
  }: { across: number; rise: number; lit?: number; off?: number }
) {
  const at = (i: number) => l + ((r - l) * i) / across;

  for (let i = 0; i < across; i++) {
    const [u, v] = [at(i), at(i + 1)];
    front.shape(
      0x303030,
      [
        [u, low],
        [v, low],
        [v, high(v)],
        [u, high(u)],
      ],
      off,
      lit
    );
    glass.bay(front.station(u), front.station(v), {
      bay: i,
      off: off + 0.05,
      foot: [low, low],
      head: [high(u), high(v)],
      sill: low,
      rise,
      lookAt: PANE,
    });
  }
}

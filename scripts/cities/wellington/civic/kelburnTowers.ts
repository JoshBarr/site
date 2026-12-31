import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import { Elevation, type Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { around } from "./reserveBank";
import { roll } from "./weathered";

// What the Murphy and von Zedlitz Buildings share: they were put up as twins,
// square towers with their corners cut off, two wide bays of windows on each
// side and a window that wraps round each corner.

/** Along Kelburn Parade to the north, and across it to the east. */
export const kelburn = axes(24.06);

export interface Tones {
  wall: number;
  sill: number;
  frame: number;
  spandrel: number;
}

interface Tower {
  /** Its walls, in kelburn's `u` and `v`. */
  south: number;
  north: number;
  west: number;
  east: number;
  foot: number;
  /** The head of its top windows, and the top of the wall over them. */
  head: number;
  crown: number;
  storeys: number;
  tones: Tones;
  seed: number;
}

const { place } = kelburn;

/** A square's corners cut off, in the order its sides are seen in. */
export const cut = (
  [south, north]: Span,
  [west, east]: Span,
  off: number
): Place[] =>
  (
    [
      [north - off, west],
      [south + off, west],
      [south, west + off],
      [south, east - off],
      [south + off, east],
      [north - off, east],
      [north, east - off],
      [north, west + off],
    ] satisfies Span[]
  ).map(([u, v]) => place(u, v));

const STOREY = 3.07;
const OPENING = 2.1;

/** How far the windows are set back in the walls. */
const DEEP = 0.4;
const CORNER = 1.52;
const SPANDREL = 0.62;

/** Along each wide side from its left end: the piers, and the bays between. */
const PIERS: Span[] = [
  [1.5, 2.8],
  [8.65, 10],
  [15.85, 17.15],
];

const BAYS: Span[] = [
  [2.8, 8.65],
  [10, 15.85],
];

const PANES = 5;

export function tower(b: ModelBuilder, t: Tower) {
  const { tones, head, storeys, foot, crown, seed } = t;
  const corners = cut([t.south, t.north], [t.west, t.east], CORNER);
  const lowest = head - STOREY * (storeys - 1) - OPENING;

  // One dark sheet behind it all, with what's lit or has its blinds down.
  b.use(0x303030, 0x080808);

  around(b, corners, [
    [-DEEP, lowest - 0.1],
    [-DEEP, head + 0.1],
  ]);

  const walls = corners.map(
    (p, i) => new Elevation(b, p, corners[(i + 1) % corners.length])
  );

  for (let k = 0; k < storeys; k++) {
    const top = head - STOREY * k;
    const sill = top - OPENING + SPANDREL;

    walls.forEach((wall, i) => {
      const spans = i % 2 ? [[0.2, wall.length - 0.2] as const] : BAYS;

      spans.forEach(([l, r], j) => {
        const parts = i % 2 ? 1 : PANES;
        const wide = (r - l) / parts;
        const room = roll(seed * 911 + k * 97 + i * 13 + j * 5);

        for (let n = 0; n < parts; n++) {
          const chance = roll(seed * 577 + k * 211 + i * 31 + j * 7 + n);
          const lit = n < 3 ? room < 0.3 : room > 0.78;

          if (!lit && chance > 0.34) continue;

          const glow = Math.round(0x54 + chance * 0x50) * 0x010101;
          b.use(chance < 0.34 ? 0x5e5e5e : 0x363636, lit ? glow : 0x0a0a0a);

          patch(
            wall,
            [l + n * wide, l + (n + 1) * wide],
            [sill, top],
            0.015 - DEEP
          );
        }
      });
    });

    b.use(tones.spandrel);

    around(b, corners, [
      [0.03 - DEEP, sill - SPANDREL],
      [0.03 - DEEP, sill],
    ]);

    b.use(tones.frame);

    for (const y of [sill, top - 0.5])
      around(b, corners, [
        [0.045 - DEEP, y - 0.04],
        [0.045 - DEEP, y + 0.04],
      ]);
  }

  // The bars go up behind every band of the wall.
  b.use(tones.frame);
  const tall: Span = [lowest, head];

  walls.forEach((wall, i) => {
    const bar = (u: number, half: number) =>
      patch(wall, [u - half, u + half], tall, 0.06 - DEEP);

    if (i % 2) {
      bar(0.22, 0.05);
      bar(wall.length / 2 - 0.42, 0.035);
      bar(wall.length / 2 + 0.42, 0.035);
      bar(wall.length - 0.22, 0.05);

      return;
    }

    for (const [l, r] of BAYS)
      for (let n = 0; n <= PANES * 2; n++) {
        const u = l + ((r - l) * n) / (PANES * 2);
        bar(Math.min(Math.max(u, l + 0.05), r - 0.05), n % 2 ? 0.025 : 0.05);
      }

    for (const u of [0.8, wall.length - 0.8]) bar(u, 0.04);
  });

  b.use(tones.wall);

  walls.forEach((wall, i) => {
    if (i % 2) return;

    for (const span of PIERS)
      wall.block(span, [foot, head + 0.05], 0, -DEEP, "upright");
  });

  for (let k = 0; k < storeys; k++) {
    const y = head - STOREY * k - OPENING;
    const low = k === storeys - 1 ? foot : y - (STOREY - OPENING);
    b.use(tones.wall);

    around(b, corners, [
      [-DEEP, low],
      [0, low],
      [0, y],
    ]);

    b.use(tones.sill);

    around(b, corners, [
      [0, y],
      [-DEEP, y + 0.2],
    ]);
  }

  b.use(tones.wall);

  around(b, corners, [
    [-DEEP, head],
    [0, head],
    [0, crown],
    [-0.35, crown],
    [-0.35, crown - 0.3],
  ]);

  b.use(0x4e4e4e);

  sheet(
    b,
    corners.map(([x, z]) => [x, crown - 0.2, z])
  );
}

/** The plant room on its roof, with a slot of louvres round it. */
export function plantRoom(
  b: ModelBuilder,
  us: Span,
  vs: Span,
  [foot, skirt, slot, top]: readonly [number, number, number, number],
  tone: number
) {
  const corners = cut(us, vs, 0.75);

  b.use(0x3e3e3e);

  if (skirt > foot)
    around(b, corners, [
      [-0.7, foot],
      [-0.7, skirt],
    ]);

  around(b, corners, [
    [-0.25, slot - 0.02],
    [-0.25, slot + 0.36],
  ]);

  b.use(tone);

  around(b, corners, [
    [-0.7, skirt],
    [0, skirt],
    [0, slot],
    [-0.3, slot],
  ]);

  around(b, corners, [
    [-0.3, slot + 0.32],
    [0, slot + 0.32],
    [0, top - 0.3],
    [-0.35, top],
  ]);

  b.use(0xb8b8b8);

  sheet(
    b,
    cut([us[0] + 0.33, us[1] - 0.33], [vs[0] + 0.33, vs[1] - 0.33], 0.6).map(
      ([x, z]) => [x, top, z]
    )
  );
}

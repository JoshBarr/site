import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { roll } from "./weathered";

// What the science buildings at Kelburn share. Cotton and Laby were built to
// one drawing in the 1970s: storeys of 3.72 m, white concrete ledges that slope
// back to the glass, and white columns in pairs with a dark pier between them.
// Measured off the council's textured model of 2022.

/** The way the whole hillside is laid out: `u` is uphill of north. */
export const CAMPUS = axes(24);

export const WHITE = 0xb8b8b8;
export const DARK = 0x3c3c3c;

export const STOREY = 3.72;

/** The near face of each of a pair of columns, from the pier's middle. */
const COLUMN: Span = [0.68, 1.04];

/**
 * A row of windows in as few triangles as it can be: rooms side by side, some
 * of them lit at night, with their frames in front.
 */
export function panes(
  wall: Elevation,
  { u: [l, r], y }: Opening,
  v: number,
  {
    rooms = 1,
    frames = 1,
    rails = [],
    frame = 0x4c4c4c,
    wide = 0.08,
    lit = 0.3,
    glow = 0xb0,
    tones = [0x30, 0x36, 0x3e],
    seed,
  }: {
    rooms?: number;
    /** How many uprights there are between the ends, and rails at what heights. */
    frames?: number;
    rails?: readonly number[];
    frame?: number;
    wide?: number;
    lit?: number;
    glow?: number;
    tones?: readonly number[];
    seed: number;
  }
) {
  for (let i = 0; i < rooms; i++) {
    const chance = roll(seed * 31 + i * 7 + 3);
    const tone = tones[Math.floor(roll(seed * 17 + i * 5) * tones.length)];

    const night =
      chance < lit ? Math.round(glow * (0.5 + chance / lit / 2)) : 9;

    wall.b.use(tone * 0x010101, night * 0x010101);

    patch(
      wall,
      [l + ((r - l) * i) / rooms, l + ((r - l) * (i + 1)) / rooms],
      y,
      v
    );
  }

  wall.b.use(frame);

  for (let i = 1; i <= frames; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / (frames + 1), wide / 2),
      y,
      v + 0.04
    );

  for (const rail of rails)
    patch(wall, [l, r], around(rail, wide / 2), v + 0.05);
}

interface Bays {
  /** The middles of the piers along the wall: there's a bay between each two. */
  piers: readonly number[];
  /** The foot of each storey's ledge. */
  sills: readonly number[];
  /** The deep white band along the top. */
  fascia: Span;
  /** Where the columns and piers come down to. */
  foot: number;
  /** The piers' grey, and the wall's between a window and the next ledge. */
  pier: number;
  spandrel?: number;
  white?: number;
  /** Whether there's a white rail over each window, and a pale panel in it. */
  rail?: boolean;
  /** Bays with something else in them, by the pier to their left. */
  skip?: readonly number[];
  /** Whether the columns swell at every floor. */
  haunches?: boolean;
  seed: number;
}

/** One side of Cotton or Laby. */
export function bays(
  wall: Elevation,
  {
    piers,
    sills,
    fascia: [low, high],
    foot,
    pier,
    spandrel = pier,
    white = WHITE,
    rail = false,
    skip = [],
    haunches = true,
    seed,
  }: Bays
) {
  const { b, length } = wall;

  for (let i = 1; i < piers.length; i++) {
    if (skip.includes(i - 1)) continue;

    const span: Span = [piers[i - 1] + COLUMN[1], piers[i] - COLUMN[1]];

    sills.forEach((sill, floor) => {
      const next = Math.min(sill + STOREY, low + 0.3);
      const head = Math.min(sill + (rail ? 2.52 : 2.78), next);

      b.use(white);

      wall.moulding(
        span,
        [
          [-0.95, sill],
          [0, sill],
          [0, sill + 0.34],
          [-0.86, sill + 0.98],
        ],
        false
      );

      panes(wall, { u: span, y: [sill + 0.95, head] }, -0.86, {
        rooms: 2,
        frames: 3,
        seed: seed + i * 13 + floor * 101,
      });

      if (rail) {
        b.use(white);
        patch(
          wall,
          around((span[0] + span[1]) / 2, 0.27),
          [sill + 0.95, head],
          -0.8
        );
        bar(wall, span, [head, head + 0.32], -0.2, -0.86);
      }

      if (next - head > 0.4) {
        b.use(spandrel);

        wall.moulding(
          span,
          [
            [-0.86, head + (rail ? 0.32 : 0)],
            [-0.55, head + (rail ? 0.32 : 0)],
            [-0.55, next],
          ],
          false
        );
      }
    });
  }

  for (const middle of piers) {
    const span: Span = [
      Math.max(middle - COLUMN[0], 0),
      Math.min(middle + COLUMN[0], length),
    ];

    b.use(pier);
    patch(wall, span, [foot, low + 0.2], -0.45);
    b.use(white);

    for (const side of [-1, 1]) {
      const [near, far] = COLUMN.map((k) => middle + k * side);
      const post: Span = [Math.min(near, far), Math.max(near, far)];

      if (post[0] < -0.05 || post[1] > length + 0.05) continue;

      wall.block(post, [foot, low + 0.4], 0.1, -0.95, "upright");

      // Each column swells where a floor's beams come through it.
      if (haunches)
        for (const sill of sills)
          wall.moulding(post, [
            [0.1, sill - 0.35],
            [0.32, sill + 0.15],
            [0.1, sill + 0.8],
          ]);

      // Its head runs up into the fascia.
      wall.moulding(post, [
        [0.1, low],
        [0.42, low + 0.5],
        [0.3, high - 0.35],
      ]);
    }
  }

  b.use(white);

  wall.moulding(
    [0, length],
    [
      [-0.95, low],
      [-0.12, low],
      [0.16, high],
      [-0.5, high],
    ]
  );
}

/**
 * The low wings' roof: dark sheets in high bays, with gutters between and a
 * ridge along the middle.
 */
export function crossRoof(
  b: ModelBuilder,
  {
    u: [south, north],
    v: [west, east],
    ridge,
    bays: middles,
    heights: [gutter, bay, top],
  }: {
    u: Span;
    v: Span;
    ridge: Span;
    /** The middle of each bay along `u`. */
    bays: readonly number[];
    heights: readonly [gutter: number, bay: number, ridge: number];
  }
) {
  const { block, deck } = CAMPUS;

  b.use(0x4c4c4c);
  deck(b, [south, north], [west, east], gutter);
  b.use(0x545454);
  block(b, [south, north - 0.6], ridge, [gutter, top]);

  for (const u of middles)
    for (const [near, far] of [
      [west + 0.8, ridge[0]],
      [ridge[1], east - 0.4],
    ]) {
      b.use(0x545454);
      block(b, [u - 2.3, u + 2.3], [near, far], [gutter, bay]);

      // A small roof light.
      b.use(0xb4b4b4);
      const middle = (near + far) / 2;
      deck(b, around(u, 0.25), around(middle, 0.25), bay + 0.04);
    }
}

/** A stair in bronze glass that stands out from a wall, with white landings. */
export function glazedStair(
  b: ModelBuilder,
  corners: readonly (readonly [u: number, v: number])[],
  [foot, high]: Span,
  { white = WHITE, seed }: { white?: number; seed: number }
) {
  corners.slice(1).forEach((to, k) => {
    const wall = CAMPUS.side(b, corners[k], to);
    const whole: Span = [0, wall.length];

    for (let y = foot, i = 0; y < high - 0.5; y += STOREY, i++) {
      const top = Math.min(y + STOREY, high);

      panes(wall, { u: whole, y: [y + 0.55, top] }, 0, {
        frames: Math.max(1, Math.round(wall.length / 1.3) - 1),
        rails: [y + 2.1],
        frame: DARK,
        wide: 0.14,
        tones: [0x3a, 0x40],
        lit: 0.7,
        glow: 0x48,
        seed: seed + i,
      });

      b.use(white);
      bar(wall, [-0.08, wall.length + 0.08], [y, y + 0.58], 0.12, -0.1);
      b.use(0x404040);
      bar(wall, [-0.12, wall.length + 0.12], [y + 1.95, y + 2.25], 0.18, 0);
    }

    b.use(white);
    bar(wall, [-0.1, wall.length + 0.1], [high - 0.1, high + 0.35], 0.14, -0.3);
  });
}

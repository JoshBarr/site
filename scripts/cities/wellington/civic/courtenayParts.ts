import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, ends, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import type { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";

// What the fronts on Courtenay Place share. Each is a wall set just off the
// council's own, with its glass between the two, and the council's slab of a
// verandah kept and given an edge, lamps and stays.

/** How far the new walls are off the council's, and their glass behind them. */
const OFF = 0.25;
export const SUNK = -0.16;

/** A wall just off the council's, from its left end as seen from the street. */
export function clearOf(
  b: ModelBuilder,
  start: Place,
  end: Place,
  out = OFF
): Elevation {
  const [p, q] = moved([start, end], out);

  return new Elevation(b, p, q);
}

/** The ends of such a wall, back to the council's. */
export const returned = (
  wall: Elevation,
  heights: Span,
  v = 0,
  back = -OFF - 0.02
) => ends(wall, [0, wall.length], heights, v, back);

/** One end of a wall that stands `v` m out, back to what's behind it. */
export const flank = (
  wall: Elevation,
  u: number,
  side: -1 | 1,
  [low, high]: Span,
  v = 0,
  back = -OFF - 0.02
) =>
  wall.face(
    [
      [u, low, back],
      [u, low, v],
      [u, high, v],
      [u, high, back],
    ],
    [side, 0, 0]
  );

/** A board round the edge of a slab, along a line on plan. */
export function edged(
  b: ModelBuilder,
  line: readonly Place[],
  [low, high]: Span,
  tone: number
) {
  b.use(tone);
  course(
    b,
    line,
    [
      [-0.06, low],
      [0.07, low],
      [0.07, high],
      [-0.06, high],
    ],
    { back: -0.06 }
  );
}

interface Edge {
  /** The foot and head of the slab as the council has it. */
  slab: Span;
  /** The board along its edge, if that's deeper. */
  board?: Span;
  /** How far the slab comes out from this wall. */
  out: number;
  /** The board's grey, or none where it's drawn apart. */
  tone?: number;
  /** Where its lamps are, and its stays, with how high they're fixed. */
  lamps?: readonly number[];
  stays?: readonly (readonly [u: number, y: number])[];
  stay?: number;
}

/** What's on the council's slab over the footpath. */
export function awning(
  wall: Elevation,
  [l, r]: Span,
  {
    slab,
    board = slab,
    out,
    tone,
    lamps = [],
    stays = [],
    stay = 0x707070,
  }: Edge
) {
  const { b } = wall;

  if (tone !== undefined) {
    b.use(tone);
    wall.block(
      [l, r],
      [board[0] - 0.02, board[1] + 0.03],
      out + 0.07,
      out - 0.03
    );
  }

  b.use(stay);

  for (const [u, y] of stays)
    wire(b, wall.at([u, y, 0]), wall.at([u, slab[1], out - 0.3]), 0.028);

  b.use(0x808080, 0xffffff);

  for (const u of lamps)
    wall.block(
      around(u, 0.28),
      [slab[0] - 0.05, slab[0]],
      out * 0.5 + 0.07,
      out * 0.5 - 0.07
    );
}

interface Bay {
  /** Where it leaves the wall, and its flat face. */
  root: Span;
  face: Span;
  out: number;
}

/** A splayed bay's line on plan, left to right as it's seen from outside. */
export const splayed = (
  wall: Elevation,
  { root, face, out }: Bay,
  more = 0
): Place[] => [
  wall.place(root[0] - more, 0),
  wall.place(face[0] - more * 0.5, out + more),
  wall.place(face[1] + more * 0.5, out + more),
  wall.place(root[1] + more, 0),
];

/** A bay's walls between two heights. */
export function girdled(
  b: ModelBuilder,
  line: readonly Place[],
  [low, high]: Span,
  tone: number
) {
  b.use(tone);
  course(
    b,
    line,
    [
      [0, low],
      [0, high],
    ],
    { caps: false }
  );
}

/** A flat top on a bay, or a flat underside. */
export const lidded = (
  b: ModelBuilder,
  line: readonly Place[],
  y: number,
  up = true
) => flat(b, [...line], y, up);

/** Several lights side by side in one frame, posts between them. */
export function grouped(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    parts,
    paint,
    meet = 0.62,
    small,
    v = SUNK,
    post = 0.07,
    lit,
    glow,
    seed = hole.u[0] * 7 + hole.y[0] * 31,
  }: {
    /** Each light's share of the width. */
    parts: readonly number[];
    paint: number;
    meet?: number;
    small?: readonly Span[];
    v?: number;
    post?: number;
    lit?: number;
    glow?: number;
    seed?: number;
  }
) {
  const all = parts.reduce((sum, part) => sum + part, 0);
  const wide = hole.u[1] - hole.u[0];
  let from = hole.u[0];

  parts.forEach((part, i) => {
    const to = from + (wide * part) / all;
    sashes(
      wall,
      glass,
      { u: [from, to], y: hole.y },
      {
        v,
        paint,
        meet,
        small: small?.[i],
        lit,
        glow,
        // The lights of one window are one room's.
        seed,
        frame: 0.055,
      }
    );

    if (i) wall.block(around(from, post / 2), hole.y, v + 0.08, v, "upright");

    from = to;
  });
}

/** Two lots of glass as one. */
export function together(...parts: readonly BufferGeometry[]) {
  const all = new BufferGeometry();

  for (const name of ["position", "normal", "pane", "look"]) {
    const lists = parts.map((part) => part.getAttribute(name));

    all.setAttribute(
      name,
      new BufferAttribute(
        new Float32Array(lists.flatMap((list) => [...list.array])),
        lists[0].itemSize
      )
    );
  }

  return all;
}

/**
 * A parapet that goes up and down along its line of [along, up]s, with wall
 * under it down to `foot`.
 */
export function skyline(
  wall: Elevation,
  line: readonly Span[],
  foot: number,
  v: number,
  back: number
) {
  for (let i = 1; i < line.length; i++) {
    const [[l, p], [r, q]] = [line[i - 1], line[i]];

    if (r - l < 0.01) {
      wall.face(
        [
          [l, p, back],
          [l, p, v],
          [l, q, v],
          [l, q, back],
        ],
        [p - q, 0, 0]
      );
      continue;
    }

    for (const [out, way] of [
      [v, 1],
      [back, -1],
    ])
      wall.face(
        [
          [l, foot, out],
          [r, foot, out],
          [r, q, out],
          [l, p, out],
        ],
        [0, 0, way]
      );

    wall.face(
      [
        [l, p, back],
        [l, p, v],
        [r, q, v],
        [r, q, back],
      ],
      [p - q, r - l, 0]
    );
  }

  const last = line.length - 1;

  for (const [[u, y], side] of [
    [line[0], -1],
    [line[last], 1],
  ] as const)
    wall.face(
      [
        [u, foot, back],
        [u, foot, v],
        [u, y, v],
        [u, y, back],
      ],
      [side, 0, 0]
    );
}

/** Part of a wall as a wall of its own, `v` m out from it. */
export const stretched = (wall: Elevation, [l, r]: Span, v = 0) =>
  new Elevation(wall.b, wall.place(l, v), wall.place(r, v));

/**
 * A plain window on a side wall that's left as the council has it: glass just
 * off the wall, flat bars over that, and a sill.
 */
export function applied(
  wall: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [low, high] }: Opening,
  {
    paint,
    sill,
    across = 1,
    rails = [],
    lit = 0.35,
    glow = 0x70,
    seed,
  }: {
    paint: number;
    /** The sill's grey, if it has one. */
    sill?: number;
    across?: number;
    /** Bars across it, as shares of its height. */
    rails?: readonly number[];
    lit?: number;
    glow?: number;
    seed?: number;
  }
) {
  const { b } = wall;
  wall.glaze(
    glass,
    { u: [l, r], y: [low, high] },
    { v: 0.07, across: 1, lit, glow, seed }
  );
  b.use(paint);

  for (const u of [
    [l, l + 0.06],
    [r - 0.06, r],
  ] satisfies Span[])
    patch(wall, u, [low, high], 0.085);

  for (const share of [0.025, ...rails, 0.975])
    patch(wall, [l, r], around(low + (high - low) * share, 0.032), 0.085);

  for (let i = 1; i < across; i++)
    patch(wall, around(l + ((r - l) * i) / across, 0.022), [low, high], 0.085);

  if (sill === undefined) return;

  b.use(sill);
  wall.block([l - 0.06, r + 0.06], [low - 0.1, low], 0.12);
}

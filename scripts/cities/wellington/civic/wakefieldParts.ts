import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { sign, widthOf } from "./letters";
import { pierced, sashed } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import type { PaneBuilder } from "./shapes";
import { ledge } from "./warehouseParts";

// What the old warehouses at the Wakefield Street end of Allen and Blair
// Streets share: windows with heavy bars under their arches, walls cut to look
// like courses of stone, and the two floors that 1 Allen Street and 272
// Wakefield Street have in common, built as one in 1907.

/** The ground, lower than any of it: the walls go down to here. */
export const DOWN = -1.6;

/** How high an opening is at `u`, under its arch. */
function topAt({ u: [l, r], y: [, top], rise = 0 }: Opening, u: number) {
  if (!rise) return top;

  const half = (r - l) / 2;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);

  return (
    top - radius + Math.sqrt(Math.max(radius ** 2 - (u - l - half) ** 2, 0))
  );
}

/** An opening's width at `y`, less over where its arch springs. */
function widthAt(
  { u: [l, r], y: [, top], rise = 0 }: Opening,
  y: number
): Span {
  if (y <= top - rise) return [l, r];

  const half = (r - l) / 2;
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const reach = Math.sqrt(Math.max(radius ** 2 - (y - top + radius) ** 2, 0));

  return around(l + half, Math.min(reach, half));
}

interface Leads {
  v: number;
  /** How far along each upright is, as a share of the width. */
  up?: readonly number[];
  /** How high each bar across is, m, and between which shares if not all. */
  across?: readonly (readonly [y: number, from?: number, to?: number])[];
  wide?: number;
}

/** A window's own posts and bars, stopped by its arch. */
export function leads(
  wall: Elevation,
  hole: Opening,
  { v, up = [], across = [], wide = 0.09 }: Leads
) {
  const [l, r] = hole.u;

  for (const share of up) {
    const u = l + (r - l) * share;
    patch(wall, around(u, wide / 2), [hole.y[0], topAt(hole, u) - 0.02], v);
  }

  for (const [y, from = 0, to = 1] of across) {
    const [p, q] = widthAt(hole, y);

    bar(
      wall,
      [Math.max(p, l + (r - l) * from), Math.min(q, l + (r - l) * to)],
      [y - wide / 2, y + wide / 2],
      v + 0.02,
      v - 0.02
    );
  }
}

/** What's left of a wall between its openings at a height. */
export function clear(
  [l, r]: Span,
  y: number,
  holes: readonly Opening[],
  gap = 0
): Span[] {
  const left: Span[] = [];
  let from = l;

  for (const hole of holes
    .filter((hole) => hole.y[0] < y && hole.y[1] > y)
    .toSorted((p, q) => p.u[0] - q.u[0])) {
    const [p, q] = widthAt(hole, y);

    if (p - gap > from + 0.02) left.push([from, p - gap]);

    from = Math.max(from, q + gap);
  }

  if (r > from + 0.02) left.push([from, r]);

  return left;
}

/**
 * The joints of a wall cut like stone, as thin dark lines: one at each of
 * `levels`, and with `blocks` upright ones that far apart between those.
 */
export function joints(
  wall: Elevation,
  span: Span,
  levels: readonly number[],
  {
    v,
    holes = [],
    tone,
    blocks = 0,
    thick = 0.028,
  }: {
    v: number;
    holes?: readonly Opening[];
    tone: number;
    blocks?: number;
    thick?: number;
  }
) {
  wall.b.use(tone);

  for (const [i, y] of levels.entries()) {
    for (const part of clear(span, y, holes))
      patch(wall, part, [y - thick / 2, y + thick / 2], v);

    const next = levels[i + 1];

    if (!blocks || next === undefined) continue;

    for (const [l, r] of clear(span, (y + next) / 2, holes, 0.12))
      for (
        let u = Math.ceil(l / blocks) * blocks + (i % 2) * blocks * 0.5;
        u < r;
        u += blocks
      )
        patch(wall, around(u, thick / 2), [y, next], v);
  }
}

/** Ribs along a wall, one over the other, each with a shadow under it. */
export function ribs(
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  count: number,
  v: number,
  back: number
) {
  const step = (high - low) / count;

  for (let i = 0; i < count; i++)
    bar(wall, span, [low + step * (i + 0.42), low + step * (i + 1)], v, back);
}

/** Letters as their faces alone: painted ones, or too small for sides. */
class Painted extends ModelBuilder {
  constructor(private readonly onto: ModelBuilder) {
    super();
  }

  override slab([p, q, r, s]: Vec[], [x, y, z]: Vec) {
    const out = ([a, b, c]: Vec): Vec => [a + x, b + y, c + z];

    this.onto.quad(p, out(p), out(q), out(r), out(s));
  }
}

/** Letters centred on `u`, narrower than they'd be by `squeeze`. */
export function narrowLetters(
  wall: Elevation,
  text: string,
  [u, y, v]: readonly [number, number, number],
  {
    size,
    squeeze,
    weight = 0.17,
    depth = 0.02,
    flat = false,
  }: {
    size: number;
    squeeze: number;
    weight?: number;
    depth?: number;
    flat?: boolean;
  }
) {
  const wide = widthOf(text) * size * squeeze;
  const [p, q] = [wall.place(0, 0), wall.place(squeeze, 0)];

  sign(
    flat ? new Painted(wall.b) : wall.b,
    text,
    wall.at([u - wide / 2, y, v]),
    [q[0] - p[0], q[1] - p[1]],
    { size, weight, depth: depth / squeeze }
  );
}

/** A pilaster's leafy head, with a scroll at each corner under its slab. */
export function capital(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    v,
    back,
    tone,
    dark,
  }: { v: number; back: number; tone: number; dark: number }
) {
  const { b } = wall;
  const tall = high - low;

  b.use(dark);
  wall.moulding(
    [l - 0.02, r + 0.02],
    [
      [back, low],
      [v + 0.05, low],
      [v + 0.06, low + tall * 0.5],
      [v + 0.17, high - tall * 0.18],
      [back, high - tall * 0.18],
    ]
  );
  b.use(tone);
  bar(wall, [l - 0.06, r + 0.06], [low - 0.05, low + 0.03], v + 0.08, back);
  wall.block([l - 0.13, r + 0.13], [high - tall * 0.2, high], v + 0.24, back);

  const count = Math.max(2, Math.round((r - l) / 0.24));
  const wide = (r - l) / count;

  for (let i = 0; i < count; i++) {
    const u = l + wide * (i + 0.5);

    wall.face(
      [
        [u - wide * 0.4, low + tall * 0.06, v + 0.07],
        [u + wide * 0.4, low + tall * 0.06, v + 0.07],
        [u + wide * 0.34, low + tall * 0.42, v + 0.12],
        [u, low + tall * 0.6, v + 0.18],
        [u - wide * 0.34, low + tall * 0.42, v + 0.12],
      ],
      [0, 0, 1]
    );
  }

  for (const u of [l + 0.02, r - 0.02])
    wall.disc(u, high - tall * 0.34, tall * 0.16, v + 0.23, {
      sides: 7,
      back: v + 0.06,
    });
}

/** A blank round sign that hangs out over the footpath. */
export function roundSign(
  wall: Elevation,
  [u, y]: Span,
  {
    from,
    wide,
    tall,
    rim,
    board,
    glow = 0,
  }: {
    from: number;
    /** Half its width, and half its height. */
    wide: number;
    tall: number;
    rim: number;
    board: number;
    glow?: number;
  }
) {
  const { b } = wall;
  const middle = wide + 0.15;

  const round = (share: number) =>
    Array.from({ length: 16 }, (_, i): Span => {
      const angle = ((i + 0.5) / 16) * Math.PI * 2;

      return [
        middle + Math.cos(angle) * (wide - share),
        y + Math.sin(angle) * (tall - share),
      ];
    });

  for (const way of [-1, 1]) {
    const near = wall.place(u + way * 0.05, from);
    const far = wall.place(u + way * 0.05, from + middle * 2);

    const face =
      way < 0 ? new Elevation(b, near, far) : new Elevation(b, far, near);

    b.use(rim);
    face.shape(round(0), 0.03, -0.05);
    b.use(board, glow);
    face.shape(round(0.07), 0.045, 0.03);
  }

  b.use(0x4a4a4a);
  wall.block(
    around(u, 0.03),
    [y + tall * 0.6, y + tall * 0.6 + 0.06],
    from + 0.3,
    from - 0.1
  );
}

/** How far out the bond stores' glass, walls and piers are. */
export const GLASS = 0.08;

export const FACE = 0.34;

export const PIER = 0.46;

/** Their tall round-headed windows, and the plain ones under those. */
const ARCHES: Span = [8.55, 10.85];
const SASHES: Span = [4.85, 6.98];

export interface Store {
  span: Span;
  /** Which end is a street corner, if one is. */
  corner?: -1 | 1;
  piers: readonly Span[];
  /** Round arches, and the narrow ones in pairs with a flatter head. */
  round: readonly Span[];
  narrow: readonly Span[];
  first: readonly Span[];
  tones: {
    wall: number;
    ledge: number;
    boss: number;
    relief: number;
    paint: number;
  };
  /** The round windows' own bars. */
  bars: Omit<Leads, "v">;
}

/** A round window as an opening. */
export const roundHead = (u: Span): Opening => ({
  u,
  y: ARCHES,
  rise: (u[1] - u[0]) / 2,
});

export const narrowHead = (u: Span): Opening => ({ u, y: ARCHES, rise: 0.42 });

/** The wall between piers, and at both ends of them. */
const between = ([l, r]: Span, piers: readonly Span[]): Span[] => {
  const edges = [l, ...piers.flat(), r];

  return edges.flatMap((from, i): Span[] =>
    i % 2 || edges[i + 1] - from < 0.05 ? [] : [[from, edges[i + 1]]]
  );
};

/** A wall's length with its end at a street corner moved on, `by` m. */
export const lap = ([l, r]: Span, corner: number, by: number): Span => [
  corner < 0 ? l - by : l,
  corner > 0 ? r + by : r,
];

/** An urn between two scrolls, in a sunk panel. */
function relief(wall: Elevation, u: number, { tones }: Store) {
  const { b } = wall;
  const wide: Span = around(u, 0.54);

  b.use(tones.relief);
  patch(wall, wide, [7.64, 8.06], FACE + 0.012);
  b.use(tones.ledge);
  bar(wall, around(u, 0.58), [8.04, 8.09], FACE + 0.05, FACE);
  bar(wall, around(u, 0.58), [7.6, 7.65], FACE + 0.05, FACE);

  for (const side of [-1, 1]) {
    patch(wall, around(u + side * 0.56, 0.02), [7.64, 8.06], FACE + 0.05);
    wall.disc(u + side * 0.33, 7.87, 0.1, FACE + 0.04, { sides: 7 });
    patch(wall, around(u + side * 0.24, 0.09), [7.74, 7.79], FACE + 0.035);
  }

  wall.disc(u, 7.88, 0.13, FACE + 0.05, { sides: 8 });
  patch(wall, around(u, 0.05), [7.68, 7.78], FACE + 0.045);
}

/** The two upper floors, up to the foot of the parapet. */
export function store(wall: Elevation, glass: PaneBuilder, front: Store) {
  const { b } = wall;
  const { span, piers, tones } = front;
  const round = front.round.map(roundHead);
  const narrow = front.narrow.map(narrowHead);
  const first = front.first.map((u): Opening => ({ u, y: SASHES }));
  const bays = between(span, piers);

  b.use(tones.wall);
  pierced(
    wall,
    span,
    [4.6, 12.05],
    FACE,
    [...round, ...narrow, ...first],
    0.02
  );

  for (const hole of round) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: tones.paint,
      meet: 0,
      frame: 0.1,
      lit: 0.5,
    });
    leads(wall, hole, { v: GLASS + 0.035, ...front.bars });
  }

  for (const hole of narrow) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: tones.paint,
      meet: 0,
      frame: 0.09,
      lit: 0.4,
    });
    leads(wall, hole, { v: GLASS + 0.035, across: [[9.72], [9.15]] });
  }

  for (const hole of first) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: tones.paint,
      meet: 0.3,
      frame: 0.09,
      lit: 0.45,
    });
    leads(wall, hole, { v: GLASS + 0.04, across: [[6.25]] });
  }

  const ends = [span[0], span[1]];

  for (const bay of bays) {
    // The bay that turns the corner runs on by as much as each thing's out.
    const turns = front.corner && ends.includes(bay[front.corner < 0 ? 0 : 1]);
    const on = (by: number) => lap(bay, turns ? (front.corner ?? 0) : 0, by);

    b.use(tones.ledge);
    ledge(wall, on(0.15), [8.3, 8.52], FACE + 0.15, FACE, false);
    ledge(wall, on(0.08), [7.26, 7.38], FACE + 0.08, FACE, false);
    b.use(tones.wall);
    ribs(wall, on(0.08), [11.32, 12.02], 5, FACE + 0.08, FACE);
  }

  for (const u of piers) {
    b.use(tones.wall);
    wall.block(u, [4.6, 12.02], PIER, FACE);
    b.use(tones.boss);
    wall.disc((u[0] + u[1]) / 2, 11.7, 0.26, PIER + 0.05, {
      sides: 14,
      back: PIER,
    });
  }

  for (const u of front.narrow) relief(wall, (u[0] + u[1]) / 2, front);
}

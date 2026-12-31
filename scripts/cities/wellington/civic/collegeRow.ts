import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// What the teaching blocks of Wellington College share. The library, maths,
// technology and science blocks are one long low row, wall to wall, so they're
// all set out from the same place: metres along the row towards the east, and
// metres south.

export const BRICK = 0x626262;
export const WHITE = 0xb4b4b4;
export const IRON = 0xa8a8a8;
export const PANEL = 0x7e7e7e;
export const DARK = 0x3c3c3c;
export const STEEL = 0x848484;
const SOFFIT = 0x8c8c8c;
const FELT = 0x565656;

/** As far down as any wall goes: the ground falls away to the north. */
export const DOWN = -3.4;

/** Up a classroom's wall: under its windows, over them, and its top lights. */
const SILL = 1.25;
const BAND = 2.35;
const CLEAR: Span = [2.45, 3.4];

const TURN = 1.2;
const HOME: Civic["site"] = [1749132.2, 5425960.5, 26.2];

export type Grid = ReturnType<typeof axes>;

/** The row's metres, for a building whose own middle is `site`. */
export function row([east, north]: Civic["site"]): Grid {
  const angle = (TURN * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [x, z] = [east - HOME[0], HOME[1] - north];

  return axes(90 + TURN, [x * cos + z * sin, z * cos - x * sin]);
}

/** Four corners at the same height, or at one for each end of `along`. */
export const flat = (
  [west, east]: Span,
  [north, south]: Span,
  y: number,
  far = y
): Vec[] => [
  [west, north, y],
  [east, north, far],
  [east, south, far],
  [west, south, y],
];

/**
 * A roof over convex corners of [along, south, up], `deep` m at its edge: deep
 * enough to be the wall as well, where it steps up from a lower one. The edges
 * in `open` run on into the next piece of the same roof, so they aren't drawn.
 */
export function lid(
  b: ModelBuilder,
  { at }: Grid,
  corners: readonly Vec[],
  deep: number,
  { top = IRON, edge = WHITE, under = SOFFIT } = {},
  open: readonly number[] = []
) {
  const over = corners.map((p) => at(...p));
  const below = over.map(([x, y, z]): Vec => [x, y - deep, z]);

  const middle = [0, 1, 2].map(
    (k) =>
      [...over, ...below].reduce((sum, p) => sum + p[k], 0) / over.length / 2
  );

  b.use(top);
  sheet(b, over);
  b.use(under);
  sheet(b, below, false);
  b.use(edge);

  over.forEach((p, i) => {
    if (open.includes(i)) return;

    const j = (i + 1) % over.length;
    b.quad([middle[0], middle[1], middle[2]], p, over[j], below[j], below[i]);
  });
}

/** Plain walls under a roof's corners of [along, south, up], down to `low`. */
export function walls(
  b: ModelBuilder,
  { at }: Grid,
  corners: readonly Vec[],
  low = DOWN
) {
  const u = corners.reduce((sum, p) => sum + p[0], 0) / corners.length;
  const v = corners.reduce((sum, p) => sum + p[1], 0) / corners.length;

  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];

    b.quad(
      at(u, v, (p[2] + low) / 2),
      at(p[0], p[1], low),
      at(q[0], q[1], low),
      at(...q),
      at(...p)
    );
  });
}

/** A low roof of felt or clear sheets between two higher ones. */
export const felt = (
  b: ModelBuilder,
  grid: Grid,
  along: Span,
  south: Span,
  y: number,
  far = y
) => {
  b.use(FELT);
  sheet(
    b,
    flat(along, south, y, far).map((p) => grid.at(...p))
  );
};

/** Lit or not, a room at a time. */
const night = (seed: number, glow = 0x70) =>
  roll(seed * 100 + 5) < 0.55
    ? Math.round(glow * (0.6 + 0.4 * roll(seed * 100 + 9))) * 0x010101
    : 0x0a0a0a;

/** Small windows in a row, high in a wall that's over a lower roof. */
export function slots(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  every: number,
  wide: number,
  seed: number
) {
  const n = Math.round((r - l) / every);

  for (let i = 0; i < n; i++) {
    wall.b.use(DARK, night(seed + Math.floor(i / 5)));
    patch(
      wall,
      around(l + ((r - l) * (i + 0.5)) / n, wide / 2),
      [low, high],
      0.03
    );
  }
}

/** A bay of a classroom's wall, in the row's metres. */
interface Bay {
  at: Span;
  /** Glass to the ground, or a door, in place of a window over a panel. */
  kind?: "tall" | "door";
}

/**
 * A classroom's wall: brick, with bays of windows between white piers, top
 * lights all along over them, and the roof's beams coming out to its edge.
 */
export function classrooms(
  wall: Elevation,
  glass: PaneBuilder,
  {
    from,
    bays,
    benches = [],
    eaves,
    reach = 0.78,
    low = DOWN,
    seed,
  }: {
    /** The row's metres at the wall's left end. */
    from: number;
    bays: readonly Bay[];
    benches?: readonly Span[];
    /** Where the beams' tops are. */
    eaves: number;
    reach?: number;
    low?: number;
    seed: number;
  }
) {
  const { b, length } = wall;

  const along = ([p, q]: Span): Span => {
    const [l, r] = [Math.abs(p - from), Math.abs(q - from)];

    return l < r ? [l, r] : [r, l];
  };

  const spans = bays
    .map(({ at, kind }) => ({ span: along(at), kind }))
    .toSorted((p, q) => p.span[0] - q.span[0]);

  b.use(BRICK);
  let start = 0;

  for (const { span } of [...spans, { span: [length, length] as const }]) {
    if (span[0] > start + 0.01) patch(wall, [start, span[0]], [low, BAND], 0);
    start = span[1];
  }

  b.use(WHITE);
  bar(wall, [0, length], [BAND, CLEAR[0]], 0.06, 0);
  patch(wall, [0, length], [CLEAR[1], eaves], 0);

  // The top lights, a room's worth at a time.
  const rooms = Math.max(1, Math.round(length / 8));

  for (let i = 0; i < rooms; i++)
    wall.glaze(
      glass,
      { u: [(length * i) / rooms, (length * (i + 1)) / rooms], y: CLEAR },
      { v: 0.03, across: Math.round(length / rooms / 1.45), seed: seed + i }
    );

  b.use(WHITE);
  patch(wall, [0, length], [CLEAR[1] - 0.05, CLEAR[1] + 0.03], 0.07);
  const beams = Math.round(length / 1.45);

  for (let i = 0; i <= beams; i++) {
    const at = Math.min(Math.max((length * i) / beams, 0.06), length - 0.06);
    wall.block(around(at, 0.06), [eaves - 0.34, eaves], reach, 0, "hung");
    patch(wall, around(at, 0.045), CLEAR, 0.07);
  }

  spans.forEach(({ span: [l, r], kind }, i) => {
    const foot = kind ? 0 : SILL;

    if (kind !== "door") {
      b.use(WHITE);

      for (const u of [l, r])
        wall.block(around(u, 0.13), [low, BAND], 0.5, 0, "upright");

      if (!kind) {
        b.use(PANEL);
        patch(wall, [l, r], [low, SILL], 0.02);
        b.use(WHITE);
        bar(wall, [l, r], [SILL - 0.09, SILL], 0.16, 0);
      }
    }

    if (kind) {
      b.use(PANEL);
      patch(wall, [l, r], [low, 0], 0.02);
    }

    wall.glaze(
      glass,
      { u: [l, r], y: [foot, BAND] },
      {
        v: 0.05,
        across: Math.max(1, Math.round((r - l) / (kind ? 1 : 1.5))),
        rise: kind === "tall" ? 1.2 : 0,
        seed: seed + 20 + i,
        lit: 0.5,
      }
    );

    // White frames, and a bar up the middle.
    b.use(WHITE);

    for (const u of [l + 0.16, (l + r) / 2, r - 0.16])
      patch(wall, around(u, 0.04), [foot, BAND], 0.09);
  });

  b.use(WHITE);

  for (const bench of benches) {
    bar(wall, along(bench), [0.36, 0.46], 0.42, 0.1);

    for (const u of along(bench))
      wall.block(around(u, 0.05), [low, 0.36], 0.4, 0.12, "upright");
  }
}

/** A brick end of a wing, under a white fascia that's as deep as its roof. */
export function gableEnd(wall: Elevation, top: Span, low = DOWN) {
  wall.b.use(BRICK);
  wall.face(
    [
      [0, low, 0],
      [wall.length, low, 0],
      [wall.length, top[1], 0],
      [0, top[0], 0],
    ],
    [0, 0, 1]
  );
}

/** A round vent on a roof. */
export function vent(
  b: ModelBuilder,
  { at }: Grid,
  [u, v]: Span,
  y: number,
  { radius = 0.36, tall = 0.42 } = {}
) {
  const ring = (r: number, h: number) =>
    Array.from({ length: 6 }, (_, i): Vec => {
      const angle = (i * Math.PI) / 3;

      return at(u + Math.cos(angle) * r, v + Math.sin(angle) * r, y + h);
    });

  b.use(0x9a9a9a);
  b.loft([ring(radius * 0.7, -0.15), ring(radius * 0.7, tall * 0.5)], {
    caps: false,
  });
  b.loft([ring(radius, tall * 0.5), ring(radius * 0.6, tall)]);
}

/** A dark skylight, or a bank of them, that lies on a roof. */
export function skylight(
  b: ModelBuilder,
  { at }: Grid,
  [west, east]: Span,
  [north, south]: Span,
  y: (u: number, v: number) => number,
  parts = 1
) {
  const wide = (east - west) / parts;

  for (let i = 0; i < parts; i++) {
    const [l, r] = [
      west + wide * i,
      west + wide * (i + (parts > 1 ? 0.78 : 1)),
    ];

    b.use(DARK, 0x303030);
    sheet(
      b,
      [
        [l, north],
        [r, north],
        [r, south],
        [l, south],
      ].map(([u, v]) => at(u, v, y(u, v) + 0.05))
    );
  }
}

/** A square post from the ground to a roof. */
export function stand(
  b: ModelBuilder,
  grid: Grid,
  [u, v]: Span,
  [low, high]: Span,
  half = 0.05
) {
  const at = (y: number) =>
    flat(around(u, half), around(v, half), y).map((p) => grid.at(...p));

  b.loft([at(low), at(high)], { caps: false });
}

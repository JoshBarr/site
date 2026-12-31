import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Opening, Span } from "./elevation";
import { shopWindow } from "./ghuzneeParts";
import { sashed } from "./lowerCubaParts";
import { around, bar, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";
import { scallops } from "./shopParts";
import { leads, narrowLetters, roundSign } from "./wakefieldParts";
import { frontage, ledge } from "./warehouseParts";

// What the warehouses down the east side of Blair Street share, numbers 9 to
// 25. They stand in one line, so they're all set out in the same metres along
// the street: 0 is where number 9 begins, and they run south to Courtenay
// Place. The Blackwell Building's front is two buildings', number 13 to 15 and
// number 17 to 19, each the other's mirror image from the first floor up, so
// that's here too.

const WAY: Place = [-0.412385, 0.91101];

/** The line of fronts, from where a building of its own has number 9 begin. */
export const street = (b: ModelBuilder, start: Place) =>
  frontage(b, start, WAY, 64);

/** The footpath, which rises to the south. */
export const footpath = (u: number) => -1.03 + 0.0128 * u;

/**
 * How high something on a street floor is, `y` m over the footpath in a photo:
 * the footpath's drawn lower than it is, so these floors are stretched.
 */
export const up = (u: number, y: number) => footpath(u) + y * 1.15;

/** Lower than any of the footpath. */
export const DOWN = -1.7;

/** Round the head of an opening whose top corners are quarter circles. */
export function softHead(
  [l, r]: Span,
  top: number,
  round: number,
  steps = 3
): Span[] {
  const turn = (i: number) => (i / steps) * (Math.PI / 2);

  const left = Array.from({ length: steps + 1 }, (_, i): Span => [
    l + round * (1 - Math.cos(turn(i))),
    top - round * (1 - Math.sin(turn(i))),
  ]);

  return [...left, ...left.toReversed().map(([u, y]): Span => [l + r - u, y])];
}

/** What rounding its corners leaves of an opening: wall, and its underside. */
export function corners(
  wall: Elevation,
  { u, y }: Opening,
  round: number,
  v: number,
  back: number
) {
  const line = softHead(u, y[1], round);
  const middle = (u[0] + u[1]) / 2;

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const at = (p[0] + q[0]) / 2;

    if (Math.abs(p[1] - q[1]) < 1e-6) continue;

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

/** A white wooden window: a post, a rail, and small lights along the top. */
export function casement(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v,
    paint,
    rail = 0.68,
    lit = 0.4,
    small = true,
  }: { v: number; paint: number; rail?: number; lit?: number; small?: boolean }
) {
  const [low, high] = hole.y;
  const cross = low + (high - low) * rail;

  sashed(wall, glass, hole, { v, paint, meet: 0, frame: 0.08, lit });
  leads(wall, hole, {
    v: v + 0.035,
    up: [0.5],
    across: [[cross]],
    wide: 0.09,
  });

  if (!small) return;

  for (const share of [0.25, 0.75])
    patch(
      wall,
      around(hole.u[0] + (hole.u[1] - hole.u[0]) * share, 0.018),
      [cross, high],
      v + 0.034
    );
}

const SLATE = 0x5e5e5e;
const PIER = 0x666666;
const SHADE = 0x4c4c4c;
const LEDGE = 0x6a6a6a;
const WHITE = 0xc6c6c6;
const FRAME = 0xc0c0c0;

export const CREAM = 0xb2b2b2;

/** The middle of the Blackwell Building's front, where its halves meet. */
const MIDDLE = 25.17;

const GLASS = 0.11;
const WALL = 0.24;
const FIRST: Span = [4.98, 7.1];
const TOP: Span = [8.5, 10.45];

/** A white scroll that stands under the frieze. */
function bracket(wall: Elevation, u: number) {
  wall.moulding(around(u, 0.08), [
    [WALL, 10.84],
    [WALL + 0.1, 10.84],
    [WALL + 0.13, 11.36],
    [WALL + 0.24, 11.52],
    [WALL + 0.24, 11.8],
    [WALL, 11.8],
  ]);
  bar(wall, around(u, 0.105), [11.62, 11.74], WALL + 0.27, WALL + 0.1);
}

/**
 * Half of the Blackwell Building's front, from the first floor up. Spans are
 * metres from its middle, and `side` is which way they go from there.
 */
export function blackwell(
  wall: Elevation,
  glass: PaneBuilder,
  side: -1 | 1,
  name?: string
) {
  const { b } = wall;

  const span = (near: number, far: number): Span =>
    side > 0 ? [MIDDLE + near, MIDDLE + far] : [MIDDLE - far, MIDDLE - near];

  const bays = [span(0.33, 2.64), span(3.3, 5.62)];

  const plain = [span(0.45, 2.51), span(3.44, 5.5)].flatMap((u): Opening[] => [
    { u, y: FIRST },
    { u, y: TOP },
  ]);

  const deep: Opening = { u: span(6.7, 8.75), y: FIRST };
  const round: Opening = { u: span(6.7, 8.75), y: [8.45, 10.45] };

  b.use(SLATE);
  wall.skin(span(0, 5.7), [4.5, 11.95], WALL, plain, 0.06);
  wall.skin(span(5.7, 9.4), [4.5, 12.8], WALL - 0.04, [deep, round], 0.06);
  corners(wall, round, 0.42, WALL - 0.04, 0.06);

  for (const hole of [...plain, deep])
    casement(wall, glass, hole, { v: GLASS, paint: FRAME });
  casement(wall, glass, round, { v: GLASS, paint: FRAME, small: false });
  rim(wall, softHead(round.u, round.y[1], 0.42), -0.08, GLASS + 0.034);
  b.use(SLATE);
  corners(wall, round, 0.42, GLASS + 0.036, GLASS + 0.03);

  for (const bay of bays) {
    b.use(LEDGE);
    ledge(wall, bay, [7.3, 7.46], WALL + 0.14, WALL, false);
    ledge(wall, bay, [8.28, 8.44], WALL + 0.14, WALL, false);
    b.use(SHADE);
    patch(wall, bay, [10.86, 11.8], WALL + 0.012);
    b.use(0x565656);

    const step = (bay[1] - bay[0] - 0.15) / 4;

    for (let i = 0; i < 4; i++)
      patch(
        wall,
        around(bay[0] + 0.075 + step * (i + 0.5), 0.13),
        [11.08, 11.5],
        WALL + 0.03
      );
    b.use(WHITE);

    for (let i = 0; i < 5; i++) bracket(wall, bay[0] + 0.075 + step * i);
  }

  // The end bay: an arch of three steps over a balcony that's only a panel.
  b.use(PIER);

  for (const [gap, wide, v] of [
    [0.05, 0.13, 0.27],
    [0.18, 0.14, 0.36],
    [0.32, 0.16, 0.46],
  ]) {
    const [l, r] = [round.u[0] - gap, round.u[1] + gap];

    wall.band(
      [[l, 8.6], ...softHead([l, r], round.y[1] + gap, 0.42 + gap), [r, 8.6]],
      wide,
      v,
      WALL - 0.04
    );

    for (const u of [l - wide / 2, r + wide / 2])
      wall.block(around(u, wide / 2), [4.6, 7.72], v, 0.1, "upright");
  }

  const bay = span(6.27, 9.25);
  b.use(SLATE);
  bar(wall, bay, [12.05, 12.8], 0.46, 0.1);
  b.use(LEDGE);
  ledge(wall, bay, [11.8, 12.06], 0.52, 0.2, false);
  b.use(WHITE);

  const key = (bay[0] + bay[1]) / 2;

  wall.shape(
    [
      [key - 0.13, 10.98],
      [key + 0.13, 10.98],
      [key + 0.2, 11.62],
      [key - 0.2, 11.62],
    ],
    0.58,
    0.2
  );
  b.use(WHITE);
  wall.block(around(key, 0.25), [11.62, 11.76], 0.63, 0.2);

  b.use(SLATE);
  bar(wall, bay, [7.76, 8.6], 0.66, 0.1);
  b.use(LEDGE);
  ledge(wall, bay, [8.52, 8.72], 0.76, 0.2, false);
  ledge(wall, bay, [7.62, 7.82], 0.74, 0.2, false);

  const board = span(6.5, 9.02);
  b.use(LEDGE);
  patch(wall, board, [7.92, 8.46], 0.672);
  b.use(SHADE);
  patch(wall, [board[0] + 0.05, board[1] - 0.05], [7.97, 8.41], 0.68);

  if (name) {
    b.use(WHITE);
    narrowLetters(wall, name, [key, 8.12, 0.684], {
      size: 0.19,
      squeeze: 0.74,
      flat: true,
    });
  }

  b.use(PIER);

  for (const u of [span(0, 0.33), span(2.64, 3.3)])
    wall.block(u, [4.5, 11.95], 0.5, 0.1, "upright");

  for (const u of [span(5.62, 6.27), span(9.25, 10.1)])
    wall.block(u, [4.5, 12.8], 0.64, 0.1, "upright");

  // The frieze, and a cornice that breaks forward over the end bay.
  const inner = span(0, 5.62);
  const outer = span(5.44, 10.12);
  b.use(SLATE);
  bar(wall, inner, [11.95, 12.6], 0.5, 0.1);
  b.use(LEDGE);
  bar(wall, inner, [11.9, 12.0], 0.56, 0.4);
  ledge(wall, inner, [12.52, 13.36], 1.0, 0.3, false);
  ledge(wall, outer, [12.7, 13.5], 1.24, 0.3);
  b.use(SLATE);
  bar(wall, span(0, 10.1), [13.3, 13.8], 0.3, -0.34);
  b.use(PIER);

  for (const u of [
    span(0, 0.3),
    span(2.67, 3.27),
    span(5.62, 6.24),
    span(9.3, 9.98),
  ])
    wall.block(u, [13.3, 14.02], 0.4, -0.36);

  // The cornice over the street floor breaks forward with it.
  b.use(CREAM);
  ledge(wall, inner, [4.22, 4.62], 0.86, 0.3, false);
  ledge(wall, outer, [4.2, 4.7], 1.06, 0.3);
}

/** A round sign with nothing on it, over the footpath. */
export const blankRound = (
  wall: Elevation,
  at: Span,
  from: number,
  radius: number,
  board: number,
  rimTone: number
) =>
  roundSign(wall, at, {
    from,
    wide: radius,
    tall: radius,
    rim: rimTone,
    board,
  });

/** Glazed doors: each leaf's frame, its foot, and the lights over them. */
export function doors(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v,
    paint,
    leaves,
    kick = 0.4,
    over = 0,
    show = "nothing",
    seed,
  }: {
    v: number;
    paint: number;
    leaves: number;
    kick?: number;
    /** How deep the lights over them are, m. */
    over?: number;
    show?: "goods" | "tables" | "nothing";
    seed: number;
  }
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const top = high - over;
  shopWindow(wall, glass, hole, {
    v,
    frame: paint,
    across: leaves,
    thick: 0.13,
    show,
    seed,
  });
  patch(wall, [l, r], [low, low + kick], v + 0.034);

  if (over) wall.block([l, r], [top - 0.05, top + 0.08], v + 0.1, v, "all");

  // Where two leaves meet.
  b.use(0x3e3e3e);

  for (let i = 1; i < leaves; i++)
    patch(
      wall,
      around(l + ((r - l) * i) / leaves, 0.009),
      [low, top - 0.05],
      v + 0.037
    );
}

/** Sunk or raised panels in a door, each a pale edge round its own face. */
export function panelled(
  wall: Elevation,
  [l, r]: Span,
  heights: readonly Span[],
  v: number,
  [face, edge]: readonly [number, number],
  across = 2
) {
  const { b } = wall;
  const wide = (r - l) / across;

  for (const [low, high] of heights)
    for (let i = 0; i < across; i++) {
      const [p, q] = [l + wide * (i + 0.16), l + wide * (i + 0.84)];
      b.use(edge);
      patch(wall, [p, q], [low, high], v);
      b.use(face);
      patch(wall, [p + 0.03, q - 0.03], [low + 0.03, high - 0.03], v + 0.004);
    }
}

/** A blind that's a quarter round, from the wall down to a hanging edge. */
export function barrel(
  wall: Elevation,
  [l, r]: Span,
  { from, out, high, low }: Record<"from" | "out" | "high" | "low", number>,
  /** How far down its scallops hang, m. */
  fringe: number,
  [tone, edge]: Span
) {
  const { b } = wall;
  const steps = 4;

  const line = Array.from({ length: steps + 1 }, (_, i): Span => {
    const turn = (i / steps) * (Math.PI / 2);

    return [
      from + (out - from) * Math.sin(turn),
      low + (high - low) * Math.cos(turn),
    ];
  });

  b.use(tone);

  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    wall.face(
      [
        [l, y, v],
        [r, y, v],
        [r, z, w],
        [l, z, w],
      ],
      [0, w - v, y - z]
    );
  }

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, low, from],
        ...line.map(([v, y]): [number, number, number] => [u, y, v]),
      ],
      [side, 0, 0]
    );

  scallops(wall, [l, r], () => low, low - fringe, out, [tone, edge], 0.24);
  b.use(0x3e3e3e);
  wall.face(
    [
      [l, low, from],
      [r, low, from],
      [r, low, out - 0.01],
      [l, low, out - 0.01],
    ],
    [0, -1, 0]
  );
}

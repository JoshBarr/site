import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { fill } from "./glass";
import type { Place } from "./plan";
import { type Look, type PaneBuilder, straight } from "./shapes";

// What the parts of the Dowse (dowse.ts) are laid out with. They're all on its
// own lines, as in the architects' drawings: u runs along the front from its
// north end, and d back from it, in metres. The drawings' columns are 15 feet
// apart, which gave their scale, and the best fit of their plan to the lidar
// where they go: within half a metre or so.

const CORNER: Place = [-3.48, -45.12];
const ALONG: Place = [-0.4218, 0.9067];
const IN: Place = [0.9067, 0.4218];

/** The deck, over the path in front. */
export const DECK = 0.74;

// Greys.
export const WHITE = 0xc8c8c8;
export const CREAM = 0xbababa;
export const BLUE = 0xb0b0b0;
export const COPING = 0x6c6c6c;
export const STEEL = 0x8e8e8e;
export const LINE = 0xa0a0a0;
export const ROOFING = 0x9c9c9c;
export const SEAL = 0x787878;
export const DARK = 0x3c3c3c;

const CLEAR: Look = { tone: 0.05, day: 0.55, night: 0.12, mesh: 0 };

export const place = (u: number, d: number): Place => [
  CORNER[0] + ALONG[0] * u + IN[0] * d,
  CORNER[1] + ALONG[1] * u + IN[1] * d,
];

/** A point, `u` along, `y` up and `d` back. */
export const stand = (u: number, y: number, d: number): Vec => {
  const [x, z] = place(u, d);

  return [x, y, z];
};

export const around = (u: number, half: number): Span => [u - half, u + half];

/** Which way a wall faces, as the drawings name them: west is the front. */
export type Way = "west" | "east" | "north" | "south";

/** A wall `at` so far back or along, that spans what it does the other way. */
export function facing(b: ModelBuilder, way: Way, [p, q]: Span, at: number) {
  const ends: Record<Way, [Place, Place]> = {
    west: [place(p, at), place(q, at)],
    east: [place(q, at), place(p, at)],
    south: [place(at, p), place(at, q)],
    north: [place(at, q), place(at, p)],
  };

  return new Elevation(b, ...ends[way]);
}

/** A block on the plan, with no underside. */
export function block(b: ModelBuilder, u: Span, [low, high]: Span, d: Span) {
  const loop = (y: number): Vec[] => [
    stand(u[0], y, d[0]),
    stand(u[1], y, d[0]),
    stand(u[1], y, d[1]),
    stand(u[0], y, d[1]),
  ];

  const top = loop(high);
  b.loft([loop(low), top], { caps: false });
  b.polygon(stand((u[0] + u[1]) / 2, low, (d[0] + d[1]) / 2), top);
}

/** The joints between a wall's panels, at each of `us` and of `ys`. */
export function seams(
  wall: Elevation,
  us: number[],
  [low, high]: Span,
  ys: number[] = [],
  v = 0.004
) {
  wall.b.use(LINE);

  for (const [[l, r], [foot, top]] of [
    ...us.map((u): [Span, Span] => [around(u, 0.012), [low, high]]),
    ...ys.map((y): [Span, Span] => [[0, wall.length], around(y, 0.012)]),
  ])
    wall.face(
      [
        [l, foot, v],
        [r, foot, v],
        [r, top, v],
        [l, top, v],
      ],
      [0, 0, 1]
    );
}

/** Glass by itself, a little out from what's on the wall. */
export function panes(
  glass: PaneBuilder,
  wall: Elevation,
  [l, r]: Span,
  [sill, top]: Span,
  across: number,
  look = CLEAR
) {
  const stations = straight(wall.place(l, 0.02), wall.place(r, 0.02), across);

  for (let i = 1; i < stations.length; i++)
    glass.bay(stations[i - 1], stations[i], {
      bay: i - 1,
      off: 0,
      foot: [sill, sill],
      head: [top, top],
      sill,
      rise: top - sill,
      lookAt: look,
    });
}

/** Glass with a room behind it, in rows from one of `rows` to the next. */
export function glazed(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Elevation,
  {
    u: [l, r],
    rows,
    across,
    deep,
    seed,
    look = CLEAR,
  }: {
    u: Span;
    rows: number[];
    across: number;
    deep: number;
    seed: number;
    look?: Look;
  }
) {
  const [x, z] = wall.place(0, 0);
  const [ex, ez] = wall.place(1, 0);
  const step = (r - l) / across;
  const top = rows[rows.length - 1] + 0.4;

  fill(
    b,
    glass,
    {
      at: [x, z],
      right: [ex - x, ez - z],
      width: wall.length,
      foot: rows[0] - 0.02,
      roof: [top, top],
      deep,
      panes: rows
        .slice(1)
        .flatMap((head, k) =>
          Array.from(
            { length: across },
            (_, i): [number, number, number, number] => [
              l + step * i,
              l + step * (i + 1),
              rows[k],
              head,
            ]
          )
        ),
      doors: [],
    },
    { lit: 0.8, seed, look }
  );
}

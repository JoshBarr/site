import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { fill } from "./glass";
import { patch } from "./interislander";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";

// What the office on Queens Wharf (./queensWharfOffice.ts) is put together
// from, set out on the building's own axes: `u` metres to its east and `v` to
// its north, from a place near its middle. Heights are from the model's foot.

/** Where the axes start, and how far north is turned from the building's. */
const START = [1748937, 5428150] as const;
const TURN = (-6 * Math.PI) / 180;

export const SITE = [1748935.3, 5428154.1, 2.7] as const;

export type Spot = readonly [u: number, v: number];

export const at = ([u, v]: Spot): Place => [
  START[0] - SITE[0] + u * Math.cos(TURN) + v * Math.sin(TURN),
  SITE[1] - START[1] + u * Math.sin(TURN) - v * Math.cos(TURN),
];

export const up = (u: number, v: number, y: number): Vec => {
  const [x, z] = at([u, v]);

  return [x, y, z];
};

/** A wall between two places, left to right as it's seen from outside. */
export const wallOf = (b: ModelBuilder, from: Spot, to: Spot) =>
  new Elevation(b, at(from), at(to));

/** A table of [u, y] to read between, in straight lines. */
export const along =
  (table: readonly Span[], over = 0) =>
  (u: number) => {
    let i = 1;

    while (i < table.length - 1 && u > table[i][0]) i++;
    const [[a, p], [b, q]] = [table[i - 1], table[i]];

    return p + ((q - p) * (u - a)) / (b - a) + over;
  };

/** What's the same all over, or goes by how far along it is. */
type Height = number | ((u: number) => number);

const read = (y: Height, u: number) => (y instanceof Function ? y(u) : y);

/** A box on the building's axes. */
export function block(
  b: ModelBuilder,
  [l, r]: Span,
  [near, far]: Span,
  [low, high]: Span
) {
  b.loft(
    [low, high].map((y) => [
      up(l, near, y),
      up(r, near, y),
      up(r, far, y),
      up(l, far, y),
    ])
  );
}

/** An end wall at `v`, looking north (1) or south (-1), split at `us`. */
export function end(
  b: ModelBuilder,
  us: readonly number[],
  v: number,
  way: 1 | -1,
  low: Height,
  top: Height
) {
  for (let i = 1; i < us.length; i++) {
    const [l, r] = [us[i - 1], us[i]];

    b.quad(
      up((l + r) / 2, v - way, (read(low, l) + read(top, r)) / 2),
      up(l, v, read(low, l)),
      up(r, v, read(low, r)),
      up(r, v, read(top, r)),
      up(l, v, read(top, l))
    );
  }
}

const IRON = 0x5c5c5c;
const CAP = 0x6c6c6c;
const FASCIA = 0xbcbcbc;
const SOFFIT = 0xc4c4c4;

/**
 * A roof of dark iron that follows `line` across the building, pale at its
 * edges and underneath.
 */
export function roof(
  b: ModelBuilder,
  line: readonly Span[],
  [south, north]: Span,
  { deep = 0.3, glow = 0, caps = true } = {}
) {
  for (let i = 1; i < line.length; i++) {
    const [[l, p], [r, q]] = [line[i - 1], line[i]];
    const middle = up((l + r) / 2, (south + north) / 2, (p + q) / 2 - deep / 2);

    b.use(IRON);
    b.quad(
      middle,
      up(l, south, p),
      up(r, south, q),
      up(r, north, q),
      up(l, north, p)
    );
    b.use(SOFFIT, glow);
    b.quad(
      middle,
      up(l, south, p - deep),
      up(r, south, q - deep),
      up(r, north, q - deep),
      up(l, north, p - deep)
    );
    b.use(FASCIA);

    for (const v of [south, north])
      b.quad(
        middle,
        up(l, v, p - deep),
        up(r, v, q - deep),
        up(r, v, q),
        up(l, v, p)
      );
  }

  for (const [[u, y], other] of [
    [line[0], line[1]],
    [line[line.length - 1], line[line.length - 2]],
  ])
    b.quad(
      up(other[0], (south + north) / 2, y),
      up(u, south, y - deep),
      up(u, north, y - deep),
      up(u, north, y),
      up(u, south, y)
    );

  if (!caps) return;
  b.use(CAP);

  for (const [u, y] of line.slice(1, -1))
    for (const side of [-1, 1])
      b.quad(
        up(u, (south + north) / 2, y - 3),
        up(u, south, y + 0.05),
        up(u, north, y + 0.05),
        up(u + side * 0.28, north, y - 0.05),
        up(u + side * 0.28, south, y - 0.05)
      );
}

/** A square steel member. */
export function steel(b: ModelBuilder, p: Vec, q: Vec, half = 0.07) {
  b.sides = 4;
  b.cylinder(p, q, half * Math.SQRT2);
  b.sides = 8;
}

/**
 * An open truss under a gable: its top follows the roof, `chord` is the height
 * of its foot, and its webs lean in to the middle from `posts`.
 */
export function truss(
  b: ModelBuilder,
  line: readonly Span[],
  v: number,
  chord: number,
  posts: readonly number[],
  half = 0.07
) {
  const top = along(line, -0.42);

  const [l, r] = [line[0], line[line.length - 1]].map(([u, y]) => {
    const [next] = line[u === line[0][0] ? 1 : line.length - 2];
    const slope = (top(next) - top(u)) / (next - u);

    return y - 0.42 > chord ? u : u + (chord - (y - 0.42)) / slope;
  });

  const rises = [l, ...line.slice(1, -1).map(([u]) => u), r].filter(
    (u) => u >= l && u <= r
  );

  for (let i = 1; i < rises.length; i++)
    steel(
      b,
      up(rises[i - 1], v, top(rises[i - 1])),
      up(rises[i], v, top(rises[i])),
      half * 1.15
    );

  steel(b, up(l, v, chord), up(r, v, chord), half);
  const middle = posts[(posts.length - 1) / 2];

  posts.forEach((u, i) => {
    steel(b, up(u, v, chord), up(u, v, top(u)), half * 0.8);

    if (u === middle) return;
    const inner = posts[u < middle ? i + 1 : i - 1];

    steel(b, up(u, v, top(u)), up(inner, v, chord), half * 0.8);
  });
}

const RAIL = 0xc8c8c8;

/** A white rail of thin uprights along a wall's line, seen from outside. */
export function rail(b: ModelBuilder, from: Spot, to: Spot, foot: number) {
  const line = wallOf(b, from, to);
  const all: Span = [0, line.length];

  b.use(RAIL);
  line.block(all, [foot + 1, foot + 1.07], 0.03, -0.03);
  line.block(all, [foot + 0.1, foot + 0.15], 0.02, -0.02);
  line.row(all, [foot + 0.15, foot + 1], 0, 0.17, 0.045);

  // And from behind, where the deck's seen from.
  const back = wallOf(b, to, from);
  back.row(all, [foot + 0.15, foot + 1], 0, 0.51, 0.045);

  const posts = Math.max(1, Math.round(line.length / 1.9));

  for (let i = 0; i <= posts; i++) {
    const u = ((line.length - 0.06) * i) / posts;
    line.block([u, u + 0.06], [foot, foot + 1], 0.04, -0.04, "upright");
  }
}

const PANEL = 0xc6c6c6;
const JOINT = 0x8a8a8a;

/** White panels with their joints, with openings cut in them. */
export function panels(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  holes: Opening[] = [],
  { tone = PANEL, wide = 2.4, tall = 1.17 } = {}
) {
  wall.b.use(tone);
  wall.skin([l, r], [low, high], 0, holes, -0.12);
  wall.b.use(JOINT);

  const clear = ([p, q]: Span, [s, t]: Span) =>
    holes.every(
      (hole) =>
        hole.u[0] >= q || hole.u[1] <= p || hole.y[0] >= t || hole.y[1] <= s
    );

  for (let y = low + tall; y < high - 0.3; y += tall)
    if (clear([l, r], [y, y + 0.03])) patch(wall, [l, r], [y, y + 0.03], 0.012);

  const bays = Math.round((r - l) / wide);

  for (let i = 1; i < bays; i++) {
    const u = l + ((r - l) * i) / bays;

    if (clear([u, u + 0.03], [low, high]))
      patch(wall, [u, u + 0.03], [low, high], 0.012);
  }
}

/** Heights one over the next, as the rows of panes between them. */
export const rows = (...levels: number[]) =>
  levels.slice(1).map((high, i): Span => [levels[i], high]);

/** Even panes in a wall, in rows, with a made-up room behind them. */
export function glazed(
  wall: Elevation,
  glass: PaneBuilder,
  {
    u: [l, r],
    y,
    across,
    deep,
    foot = y[0][0] - 0.05,
    top = y[y.length - 1][1] + 0.25,
    doors = [],
    lit = 0.7,
    seed = 1,
    frame = 0x4a4a4a,
  }: {
    u: Span;
    /** Each row's sill and head, going up. */
    y: readonly Span[];
    across: number;
    deep: number;
    /** The heights of its floor, and of what's over its ceiling. */
    foot?: number;
    top?: number;
    doors?: [number, number, number, number][];
    lit?: number;
    seed?: number;
    frame?: number;
  }
) {
  const [p, q] = [wall.place(l - 0.15, -0.06), wall.place(l + 0.85, -0.06)];
  const wide = (r - l) / across;

  fill(
    wall.b,
    glass,
    {
      at: [p[0], p[1]],
      right: [q[0] - p[0], q[1] - p[1]],
      width: r - l + 0.3,
      foot,
      roof: [top, top],
      deep,
      panes: y.flatMap(([low, high]) =>
        Array.from(
          { length: across },
          (_, i): [number, number, number, number] => [
            0.15 + wide * i,
            0.15 + wide * (i + 1),
            low,
            high,
          ]
        )
      ),
      doors: doors.map(([from, to, low, high]) => [
        from - l + 0.15,
        to - l + 0.15,
        low,
        high,
      ]),
    },
    { lit, seed }
  );

  wall.b.use(frame);

  // A frame round each run of rows, and a bar between two that touch.
  y.forEach(([low, high], i) => {
    wall.block([l, r], [high - 0.07, high], 0.02, -0.08);

    if (y[i - 1]?.[1] !== low)
      wall.block([l, r], [low, low + 0.07], 0.02, -0.08);

    for (const u of [l, r - 0.07])
      wall.block([u, u + 0.07], [low, high], 0.02, -0.08, "upright");
  });
}

/** Round on a wall: a flat ring, or a bar if it's the whole way across. */
export function ring(
  wall: Elevation,
  [u, y]: Span,
  radius: number,
  wide: number,
  v: number,
  sides = 28
) {
  const spot = (i: number, far: number): [number, number, number] => {
    const angle = (i / sides) * Math.PI * 2;

    return [u + Math.cos(angle) * far, y + Math.sin(angle) * far, v];
  };

  for (let i = 0; i < sides; i++)
    wall.face(
      [
        spot(i, radius - wide / 2),
        spot(i, radius + wide / 2),
        spot(i + 1, radius + wide / 2),
        spot(i + 1, radius - wide / 2),
      ],
      [0, 0, 1]
    );
}

/** A flat bar on a wall between two places on it. */
export function spoke(
  wall: Elevation,
  p: Span,
  q: Span,
  wide: number,
  v: number
) {
  const [du, dy] = [q[0] - p[0], q[1] - p[1]];
  const k = wide / 2 / Math.hypot(du, dy);

  wall.face(
    [
      [p[0] - dy * k, p[1] + du * k, v],
      [p[0] + dy * k, p[1] - du * k, v],
      [q[0] + dy * k, q[1] - du * k, v],
      [q[0] - dy * k, q[1] + du * k, v],
    ],
    [0, 0, 1]
  );
}

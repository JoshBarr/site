import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { box, rail, rim, sides } from "./kelburnQuad";
import { CAMPUS } from "./kelburnScience";
import { widthOf } from "./letters";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// Te Puni Village, student homes by Architectus (2009): three blocks down the
// hill, with bridges between them. The two taller ones are in terracotta tiles
// with narrow windows that change places floor by floor, cream at their ends
// and round their stairs, and cut through by a glazed floor on steel trusses.
// The third, on Fairlie Terrace, is cream bays with charcoal between.
//
// Every window, roof and bay was measured off the council's textured model
// (2022). The truss floor, the ends, the entrance and its name are off Paul
// McCredie's photos for the architects (2009).
//
// Guessed: the sides that face each other across the bridges, most of the
// Tower's back, what's under the car deck, and which rooms are lit.

const TILE = 0x7a7a7a;
const TILE_JOINT = 0x6e6e6e;
const CREAM = 0xacacac;
const CREAM_JOINT = 0x9e9e9e;
const CHARCOAL = 0x424242;
const STEEL = 0xb8b8b8;
const FASCIA = 0x464646;
const ROOF = 0x5a5a5a;
const RIM = 0x8c8c8c;
const CONCRETE = 0x828282;

const STOREY = 3.01;

/** How wide the narrow windows are, and how far apart a pair's are. */
const SLOT = 0.85;
const PAIR = 1.57;
const EVERY = 5.5;

const { at, block, deck, side } = CAMPUS;

type Walls = ReturnType<typeof sides>;

/** From the hill's metres to a wall's, whichever way it faces. */
const along =
  (from: number) =>
  ([p, q]: Span): Span =>
    q < from + 0.01 && p < from ? [from - q, from - p] : [p - from, q - from];

const pairs = (first: number, count: number) =>
  Array.from({ length: count }, (_, i) => [
    first + i * EVERY,
    first + i * EVERY + PAIR,
  ]).flat();

/** A wall of tiles, with a joint at every fourth course. */
function tiled(
  wall: Elevation,
  [low, high]: Span,
  cream: boolean,
  [l, r]: Span = [0, wall.length]
) {
  const { b } = wall;
  b.use(cream ? CREAM : TILE);
  patch(wall, [l, r], [low, high], 0);
  b.use(cream ? CREAM_JOINT : TILE_JOINT);

  for (let y = low + 0.75; y < high - 0.2; y += 0.753)
    patch(wall, [l, r], [y, y + 0.05], 0.012);
}

/** Some rooms lit, the same ones each time. */
const night = (seed: number, share = 0.42) => {
  const chance = roll(seed * 13 + 7);

  return chance < share
    ? Math.round(0x58 + (chance / share) * 0x48) * 0x010101
    : 0x090909;
};

const shades = [0x3a3a3a, 0x3c3c3c, 0x464646];

/** A narrow window, with a dark tile over it and a rail at its foot. */
function slot(wall: Elevation, l: number, [low, high]: Span, seed: number) {
  const { b } = wall;
  const r = l + SLOT;
  b.use(CHARCOAL);
  patch(wall, [l, r], [low, high], 0.025);
  const head = Math.min(high - 0.55, low + 2.35);

  b.use(shades[Math.floor(roll(seed * 5 + 1) * 3)], night(seed));
  patch(wall, [l + 0.06, r - 0.06], [low + 0.1, head], 0.04);
  b.use(0x747474);
  patch(wall, [l + 0.03, r - 0.03], [low + 0.72, low + 0.79], 0.055);
}

/** Two walls' share of a window that goes round the corner between them. */
function corner(
  [p, u]: [Elevation, Span],
  [q, w]: [Elevation, Span],
  [low, high]: Span,
  seed: number
) {
  for (const [wall, [l, r]] of [
    [p, u],
    [q, w],
  ] as const) {
    const { b } = wall;
    b.use(CHARCOAL);
    patch(wall, [l, r], [low, high], 0.025);
    b.use(0x4e4e4e, night(seed, 0.5));
    const head = high - 0.75;
    patch(wall, [l + 0.06, r - 0.06], [low + 0.1, head], 0.04);
    b.use(0x9a9a9a);
    patch(wall, [l, r], [low + 0.62, low + 0.7], 0.055);
    patch(wall, around((l + r) / 2, 0.035), [low + 0.1, head], 0.055);
  }
}

/** The corridors' window up a cream end, bright all night. */
function strip(
  wall: Elevation,
  [l, r]: Span,
  floors: Span[],
  whole: Span,
  seed: number,
  glow = 0x8c
) {
  const { b } = wall;
  b.use(CHARCOAL);
  patch(wall, [l, r], whole, 0.03);

  for (const [i, [low, high]] of floors.entries()) {
    const tone = Math.round(glow * (0.75 + 0.25 * roll(seed + i)));
    b.use(0x565656, tone * 0x010101);
    patch(wall, [l + 0.14, r - 0.14], [low + 0.08, high - 0.62], 0.045);
  }
}

/** A dark roof in a pale metal rim. */
function top(b: ModelBuilder, u: Span, v: Span, y: number) {
  b.use(ROOF);
  deck(b, u, v, y - 0.22);
  b.use(RIM);
  rim(b, u, v, { top: y, floor: y - 0.22, thick: 0.28 });
}

/** Steel from post to post along a wall, leaning in turn each way. */
function truss(
  b: ModelBuilder,
  from: Place,
  to: Place,
  [low, high]: Span,
  bays: number
) {
  b.use(STEEL);

  const spot = (t: number, y: number) =>
    at(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, y);

  for (let i = 0; i <= bays; i++) {
    rod(b, spot(i / bays, low), spot(i / bays, high), 0.16);

    if (i === bays) continue;

    const [near, far] = i < bays / 2 ? [high, low] : [low, high];
    rod(b, spot(i / bays, near), spot((i + 1) / bays, far), 0.12);
  }
}

/** Curtain wall behind the trusses, lit all along at night. */
function shared(wall: Elevation, y: Span, seed: number) {
  const { b, length } = wall;
  const n = Math.max(1, Math.round(length / 3.4));

  for (let i = 0; i < n; i++) {
    const tone = Math.round(0x54 + 0x30 * roll(seed + i * 3));
    b.use(i % 3 ? 0x505050 : 0x5c5c5c, tone * 0x010101);
    patch(wall, [(length * i) / n, (length * (i + 1)) / n], y, 0);
  }

  b.use(0x3e3e3e);
  const bars = Math.round(length / 1.7);

  for (let i = 0; i <= bars; i++)
    patch(wall, around((length * i) / bars, 0.04), y, 0.02);
}

/** The dark bands over and under the truss floor, and its floor and ceiling. */
function sandwich(b: ModelBuilder, u: Span, v: Span, [low, high]: Span) {
  const { north, east, south, west } = sides(b, u, v);

  for (const wall of [north, east, south, west]) {
    b.use(FASCIA);
    bar(wall, [0, wall.length], [low - 0.72, low], 0.06, 0);
    bar(wall, [0, wall.length], [high - 0.75, high], 0.06, 0);
    b.use(0x747474);
    bar(wall, [0, wall.length], [low - 0.06, low + 0.02], 0.1, 0);
  }

  b.use(0x5e5e5e);
  deck(b, u, v, low + 0.01);
  b.use(0x6a6a6a, 0x161616);
  deck(b, u, v, high - 0.75, false);
}

/** The block by the field. */
function edge(b: ModelBuilder) {
  const [south, step, north] = [-18.3, -7.3, 37.4];
  const [west, inner, east] = [14.1, 14.9, 27.2];
  const roofs = { low: 9.8, high: 25.9 };
  const foot = -17;

  const lower = sides(b, [south, north], [west, east]);
  const upper = sides(b, [step, north], [inner, east]);
  const under = roofs.low - 0.72;
  const over = 13.1;

  for (const [walls, y] of [
    [lower, [foot, under]],
    [upper, [over, roofs.high]],
  ] satisfies [Walls, Span][]) {
    tiled(walls.north, y, true);
    tiled(walls.east, y, false);
    tiled(walls.south, y, true);
    tiled(walls.west, y, false);
  }

  // Floors from the top, by whether their windows are the first pattern's.
  const highs = [22.2, 19.15, 16.1, 13.12];
  const lows = [6.2, 3.18, 0.17, -2.84, -5.86, -8.86];
  let n = 100;

  for (const [walls, floors, end] of [
    [upper, highs, step],
    [lower, lows, south],
  ] as const) {
    const [e, w] = [along(end), along(north)];
    const inside = end === step ? inner : west;

    for (const [i, low] of floors.entries()) {
      const y: Span = [low, low === 22.2 ? roofs.high - 0.08 : low + 2.92];
      const first = i % 2 === 0;

      const fronts = first
        ? [...pairs(-16.4, 4), ...pairs(11.1, 5)]
        : [...pairs(-13.65, 4), ...pairs(13.8, 4)];

      for (const u of fronts)
        if (u > end + 0.3 && (low > -6 || u < 6))
          slot(walls.east, e([u, u])[0], y, n++);

      const backs = first
        ? [...pairs(-16, 4), ...pairs(17.1, 3), 33.6]
        : [...pairs(-13.2, 3), 3.3, ...pairs(19.7, 3)];

      for (const u of backs)
        if (u > end + 0.3 && low > (u > 10 ? -4 : 2))
          slot(walls.west, w([u, u + SLOT])[0], y, n++);

      if (first) continue;

      const length = walls.north.length;
      const right: Span = [walls.east.length - 1.4, walls.east.length];

      if (low > -7)
        corner([walls.east, right], [walls.north, [0, 1.45]], y, n++);

      corner(
        [walls.east, [0, 1.6]],
        [walls.south, [length - 1.6, length]],
        y,
        n++
      );
      corner(
        [walls.west, [0, 1.3]],
        [walls.north, [length - 1.7, length]],
        y,
        n++
      );

      if (low > -4)
        corner(
          [walls.west, [walls.west.length - 1.6, walls.west.length]],
          [walls.south, [0, inside === inner ? 1.6 : 1.9]],
          y,
          n++
        );
    }

    const tall = floors.map((low): Span => [low, low + STOREY]);

    const whole: Span = end === step ? [over, roofs.high - 0.05] : [-9, under];

    const mid = east - 21.25;
    strip(walls.north, around(mid, 0.85), tall, whole, n);
    strip(walls.south, around(20 - inside, 0.9), tall, whole, n + 9);
  }

  // The glazed floor, set in all round.
  sandwich(b, [step, north], [inner, east], [roofs.low, over]);

  const glass = sides(b, [step + 0.9, north - 1.2], [inner + 0.7, east - 0.9]);
  const y: Span = [roofs.low, over - 0.75];
  shared(glass.north, y, 1);
  shared(glass.east, y, 40);
  shared(glass.south, y, 80);
  shared(glass.west, y, 120);

  b.use(STEEL);

  for (let i = 0; i < 9; i++) {
    const u = step + 0.35 + i * 5.5;
    block(
      b,
      around(Math.min(u, north - 0.3), 0.17),
      around(east - 0.35, 0.17),
      y
    );
    block(
      b,
      around(Math.min(u, north - 0.3), 0.14),
      around(inner + 0.3, 0.14),
      y
    );
  }

  for (const u of [step + 0.3, north - 0.3])
    truss(b, [u, inner + 0.3], [u, east - 0.35], y, 4);

  b.use(0x9a9a9a);
  rod(
    b,
    at(step, east - 0.08, y[0] + 1),
    at(north, east - 0.08, y[0] + 1),
    0.05
  );
  rod(
    b,
    at(north - 0.1, inner, y[0] + 1),
    at(north - 0.1, east, y[0] + 1),
    0.05
  );

  // The end's roof is a terrace, in a rail.
  b.use(0x626262);
  deck(b, [south, step + 1], [west, east], roofs.low - 0.02);
  deck(b, [step, north], [west, inner], roofs.low - 0.02);
  b.use(RIM);

  rim(b, [south, step + 0.3], [west, east], {
    top: roofs.low + 0.3,
    floor: roofs.low - 0.02,
  });
  b.use(FASCIA);

  for (const wall of [lower.east, lower.south, lower.west]) {
    const span: Span =
      wall === lower.east
        ? [0, step - south]
        : wall === lower.west
          ? [0, wall.length]
          : [0, wall.length];

    bar(
      wall,
      span,
      [under, roofs.low + (wall === lower.west ? 0 : 0.3)],
      0.06,
      0
    );
  }

  b.use(0x8a8a8a);
  rail(
    b,
    [
      at(step, west + 0.5, 10),
      at(south + 0.5, west + 0.5, 10),
      at(south + 0.5, east - 0.5, 10),
      at(step, east - 0.5, 10),
    ],
    { tall: 0.9, every: 3.6 }
  );
  top(b, [step, north], [inner, east], roofs.high);

  // Kitchens in glass boxes, one floor's shifted along from the next's.
  const e = along(south);

  for (const [i, low] of [...highs, ...lows].entries()) {
    const first = i < 4 ? i % 2 === 0 : i % 2 === 0;
    const u = first ? e([5.6, 8.2]) : e([6.85, 9.35]);
    const high = low + (low === 22.2 ? 2.95 : 2.85);
    b.use(CHARCOAL);
    lower.east.block(u, [low, high], 0.75);
    b.use(0x4e4e4e, night(300 + i * 3, 0.75));
    patch(
      lower.east,
      [u[0] + 0.14, u[1] - 0.14],
      [low + 0.5, high - 0.35],
      0.77
    );
    b.use(0xa4a4a4);
    bar(lower.east, u, [low + 0.95, low + 1.03], 0.82, 0.75);
    patch(
      lower.east,
      around((u[0] + u[1]) / 2, 0.04),
      [low + 0.5, high - 0.35],
      0.785
    );
    b.use(0x8e8e8e);
    bar(lower.east, [u[0] - 0.02, u[1] + 0.02], [low, low + 0.1], 0.78, 0);
  }

  // Vents on the roof.
  b.use(0xb4b4b4);

  for (const u of [-1.5, 4.2, 9.6, 15, 20.6, 26, 31.6, 33.8])
    block(b, around(u, 0.25), around(21.9, 0.25), [25.6, 26.3]);

  block(b, [35.2, 36.3], [18, 19.1], [25.6, 26.35]);
}

/** The changing rooms at the Edge's foot, with steps to sit on by the field. */
function grandstand(b: ModelBuilder) {
  const wall = side(b, [-18.3, 27.2], [37.4, 27.2]);
  const u = along(-18.3);
  b.use(0x9a9a9a);
  bar(wall, u([-18.3, 5.6]), [-17, -9.6], 0.08, 0);
  b.use(0x7c7c7c);
  bar(wall, u([9.4, 37.4]), [-9.6, -6.1], 0.05, 0);
  b.use(0x424242);
  patch(wall, u([9.4, 37.4]), [-17, -9.6], 0.06);
  b.use(FASCIA);
  patch(wall, u([5.6, 9.4]), [-17, -8.9], 0.06);
  b.use(0x3c3c3c, 0x2a2a2a);

  for (const start of [13.8, 19.4, 24.9, 30.4])
    for (const p of [start, start + PAIR])
      patch(wall, u([p, p + SLOT]), [-8.9, -8.35], 0.07);

  b.use(0x646464);

  for (const p of [11, 18, 27, 34])
    patch(wall, u([p, p + 1.8]), [-12.5, -10], 0.08);

  // A long thin roof over it.
  b.use(0x747474);
  block(b, [9.4, 38.9], [27.2, 29.2], [-6.15, -5.98]);
  b.use(0x5e5e5e);

  for (let p = 10; p < 38; p += 3.4)
    rod(b, at(p, 27.25, -7), at(p, 29, -6.2), 0.08);

  for (let i = 0; i < 6; i++) {
    b.use(i % 2 ? 0x8a8a8a : 0x949494);
    const y = -11.2 - i * 0.75;
    block(b, [9.4, 37.4], [27.2 + i * 0.85, 28.05 + i * 0.85], [-17, y]);
  }
}

/** The Edge's stair and lift, in cream, with plant behind it on the roof. */
function stair(b: ModelBuilder) {
  const [u, v] = [
    [4.9, 15.2],
    [10.7, 15],
  ] satisfies Span[];

  const walls = sides(b, u, v);

  for (const wall of [walls.north, walls.west, walls.south]) {
    tiled(wall, [-12, 28.1], true);
    b.use(0x505050);
    bar(wall, [0, wall.length], [-5.8, -2.8], 0.03, 0);
  }

  const floors = Array.from({ length: 10 }, (_, i): Span => [
    -2.8 + i * STOREY,
    -2.8 + (i + 1) * STOREY,
  ]);

  strip(walls.west, [6, 7.6], floors, [-2.8, 28.05], 30, 0x98);
  tiled(walls.east, [25.6, 28.1], true);
  top(b, u, v, 28.1);
  box(b, [5.2, 14.9], [14.2, 16.5], [25.6, 28.12], 0x565656, ROOF);
  b.use(0xaaaaaa);
  block(b, [11.8, 12.9], [14, 15.1], [27.9, 28.7]);
  block(b, [5.4, 6.3], [13.6, 15.2], [27.9, 28.6]);
  b.use(0x6e6e6e);

  for (const p of [7.4, 9.8]) rod(b, at(p, 12, 28), at(p, 12, 30.4), 0.05);

  // The low roof at its foot.
  box(b, [-3, 11.1], [6.8, 14.2], [-10, 2.6], 0x5c5c5c, 0x525252);
  const low = side(b, [11.1, 6.8], [-3, 6.8]);
  b.use(FASCIA);
  bar(low, [0, low.length], [1.9, 2.75], 0.12, 0);
  b.use(0x484848, 0x4c4c4c);
  patch(low, [2, 8], [-6, 1.8], 0.03);
  b.use(0x3e3e3e);

  for (let p = 2; p <= 8; p += 1.5)
    patch(low, around(p, 0.05), [-6, 1.8], 0.05);
}

/** The block in the middle, the tallest. */
function tower(b: ModelBuilder) {
  const [end, south, north] = [-23.9, -21.1, 4.5];
  const [west, east] = [-13.8, -1.2];
  const [low, high] = [9.8, 13.1];
  const foot = -5;
  const under = low - 0.72;

  const main = sides(b, [south, north], [west, east]);
  const step = sides(b, [end, south], [west, east]);
  const whole = sides(b, [end, north], [west, east]);

  tiled(main.north, [high, 32.2], true);
  tiled(main.east, [high, 32.2], false);
  tiled(main.west, [high, 32.2], false);
  tiled(main.south, [28.9, 32.2], true);
  tiled(step.south, [high, 29.2], true);
  tiled(step.east, [high, 29.2], false);
  tiled(step.west, [high, 29.2], false);
  tiled(whole.north, [foot, under], true);
  tiled(whole.east, [foot, under], false);
  tiled(whole.south, [foot, under], true);
  tiled(whole.west, [foot, under], false);

  const [e, w] = [along(end), along(north)];
  let n = 500;

  for (const [i, sill] of [
    28.3, 25.25, 22.24, 19.25, 16.25, 13.22, 6.2, 3.1,
  ].entries()) {
    const y: Span = [sill, i ? sill + 2.9 : 32.1];
    const first = i % 2 === 0;

    const fronts = first
      ? [...pairs(-19.2, 2), -8.2, ...pairs(-2.7, 1)]
      : [...pairs(-21.9, 3), ...pairs(0.1, 1)];

    for (const u of fronts) {
      if (i > 5 && u > -9) continue;

      slot(whole.east, e([u, u])[0], y, n++);
    }

    const backs = first
      ? [...pairs(-19.2, 1), -14.2, 0.4]
      : [...pairs(-16.6, 1), -21.8, ...pairs(-0.6, 1)];

    for (const u of backs) slot(whole.west, w([u, u + SLOT])[0], y, n++);

    if (!first) continue;

    const { length } = whole.north;
    corner(
      [whole.east, [whole.east.length - 1.6, whole.east.length]],
      [whole.north, [0, 1.8]],
      y,
      n++
    );
    corner(
      [whole.west, [0, 1.4]],
      [whole.north, [length - 1.8, length]],
      y,
      n++
    );

    // The step in its south end leaves the top floor without them.
    if (!i) continue;

    corner(
      [whole.east, [0, 1.55]],
      [whole.south, [length - 1.8, length]],
      y,
      n++
    );
    corner(
      [whole.west, [whole.west.length - 1.5, whole.west.length]],
      [whole.south, [0, 1.8]],
      y,
      n++
    );
  }

  const floors = (from: number, count: number) =>
    Array.from({ length: count }, (_, i): Span => [
      from + i * STOREY,
      from + (i + 1) * STOREY,
    ]);

  strip(main.north, [5.35, 7.1], floors(13.15, 6), [high, 32.1], 60);
  strip(whole.north, [5.35, 7.1], floors(3.1, 2), [0, under], 70);
  strip(step.south, [5.4, 7.2], floors(16.2, 4), [14.6, 29.1], 75);
  strip(main.south, [5.4, 7.2], floors(29.2, 1), [29.2, 32.1], 79);

  // Small vents on the north end, every other floor.
  b.use(CHARCOAL);

  for (const y of [27.5, 21.5, 15.5, 8.5])
    patch(whole.north, around(4.4, 0.3), around(y, 0.18), 0.03);

  sandwich(b, [end, north], [west, east], [low, high]);
  const glass = sides(b, [end + 0.6, north - 1.2], [west + 0.7, east - 0.7]);
  const y: Span = [low, high - 0.75];
  shared(glass.north, y, 11);
  shared(glass.east, y, 51);
  shared(glass.south, y, 91);
  shared(glass.west, y, 131);

  for (const u of [north - 0.3, end + 0.3])
    truss(b, [u, west + 0.3], [u, east - 0.3], y, 4);

  // The south half of the east side has pale blinds.
  b.use(0x8e8e8e, 0x5a5a5a);
  patch(whole.east, e([-23.7, -7.6]), [low + 0.15, high - 0.8], -0.1);
  b.use(STEEL);

  for (const u of [-18.4, -12.9, -7.4, 1.9])
    block(b, around(u, 0.14), around(east - 0.25, 0.14), y);

  // Boxes on every other floor, as on the Edge.
  for (const [i, sill] of [25.4, 19.4, 13.9].entries()) {
    const u = e([-5.6, -3.1]);
    b.use(CHARCOAL);
    whole.east.block(u, [sill, sill + 2.8], 0.75);
    b.use(0x545454, night(400 + i * 5, 0.9));
    patch(
      whole.east,
      [u[0] + 0.12, u[1] - 0.12],
      [sill + 0.55, sill + 2.45],
      0.77
    );
    b.use(0xaeaeae);
    bar(whole.east, u, [sill + 0.1, sill + 0.5], 0.79, 0);
    bar(whole.east, u, [sill + 2.66, sill + 2.82], 0.79, 0);
  }

  top(b, [south, north], [west, east], 32.2);
  top(b, [end, south], [west, east], 29.2);

  // Its foyer, under the tiles.
  b.use(FASCIA);
  patch(whole.east, [0.1, whole.east.length], [foot, 3], 0.03);
  b.use(0x808080, 0x7a7a7a);

  for (const [p, q] of [
    [-22.8, -18.2],
    [-17.8, -14.6],
    [-14.2, -10.6],
  ])
    patch(whole.east, e([p, q]), [0.4, 2.4], 0.05);

  // The stair and lifts on its back, and the low stair at its south end.
  const core = sides(b, [-12.6, -1.4], [-17.8, west]);

  for (const wall of [core.north, core.west, core.south])
    tiled(wall, [-3, 34.3], true);

  strip(core.west, [3.4, 5.1], floors(4.2, 10), [0, 34.2], 200, 0x90);
  box(b, [-12.6, -1.4], [west, -11.8], [31.9, 34.32], 0x565656, ROOF);
  top(b, [-12.6, -1.4], [-17.8, west], 34.3);
  b.use(0xaaaaaa);
  block(b, [-10, -8.9], [-15.8, -14.7], [34, 35.3]);
  block(b, [-11.3, -10.1], [-14.6, -13.4], [34, 34.9]);
  block(b, [-3.6, -2.7], [-14.4, -13.4], [34, 34.9]);

  const annexe = sides(b, [-27.4, end], [-13.6, -4]);

  for (const wall of [annexe.east, annexe.south, annexe.west])
    tiled(wall, [foot, 14.6], true);

  strip(annexe.south, [5.2, 7], floors(-0.4, 5), [-3, 14.5], 230);
  top(b, [-27.4, end], [-13.6, -4], 14.6);

  // Dishes and masts.
  b.use(0xb8b8b8);
  rod(b, at(-5.4, -7.6, 32), at(-5.4, -7.6, 33.5), 0.07);
  const dish = side(b, [-5.9, -7.6], [-4.9, -7.6]);
  dish.disc(0.5, 33.3, 0.55, 0.1, { sides: 10, back: 0 });

  for (const [u, v] of [
    [-1.6, -6.7],
    [-5.6, -5.4],
    [-5.6, -7.3],
  ])
    block(b, around(u, 0.3), around(v, 0.3), [31.9, 32.6]);
}

/** Glazed bridges on trusses, and what the roofs between the blocks cover. */
function links(b: ModelBuilder) {
  // From the Tower to the Edge, over the road.
  const [u, v] = [
    [-7.2, 2],
    [-1.2, 14.9],
  ] satisfies Span[];

  const [low, high] = [9.8, 14.3];
  b.use(0x545454);
  deck(b, u, v, low - 0.55, false);
  b.use(ROOF);
  deck(b, u, v, high);
  const glass = sides(b, [u[0] + 0.35, u[1] - 0.35], v);
  const outer = sides(b, u, v);

  for (const [i, wall] of [glass.north, glass.south].entries())
    shared(wall, [low, 13.3], 260 + i * 9);

  for (const wall of [outer.north, outer.south]) {
    b.use(FASCIA);
    bar(wall, [0, wall.length], [low - 0.55, low + 0.08], 0, -0.4);
    bar(wall, [0, wall.length], [13.2, high], 0, -0.4);
    b.use(RIM);
    bar(wall, [0, wall.length], [high - 0.1, high + 0.04], 0.04, -0.2);
  }

  for (const p of [u[0] + 0.15, u[1] - 0.15])
    truss(b, [p, v[0] + 0.2], [p, v[1] - 0.8], [low + 0.05, 13.25], 4);

  // The low link from Terrace to Tower.
  const link = sides(b, [-22.6, -13], [-32.8, -13.8]);
  b.use(CHARCOAL);
  patch(link.south, [0, link.south.length], [-5, 14], 0);
  patch(link.north, [0, link.north.length], [-2, 14], 0);
  b.use(0x606060);
  bar(link.south, [0, link.south.length], [13.3, 14.05], 0.1, 0);
  bar(link.south, [0, link.south.length], [9.6, 9.9], 0.06, 0);
  b.use(0x4a4a4a, 0x6a6a6a);

  for (const [p, q] of [
    [1.2, 4.6],
    [5, 8.4],
    [9.8, 13.2],
    [13.6, 17],
  ])
    patch(link.south, [p, q], [10.3, 12.7], 0.03);

  top(b, [-22.6, -13], [-32.8, -13.8], 14.05);
}

/** The way in from the north: a deep canopy with the village's name on it. */
function entrance(b: ModelBuilder) {
  const [south, north] = [-13, -4.7];
  const [west, east] = [-32.8, -17.8];
  const [low, high] = [14.35, 15.6];

  const { at: spot } = CAMPUS;

  // It slopes up to its front underneath.
  b.use(0x505050);
  b.loft(
    [west, east].map((v): Vec[] => [
      spot(south, v, 13.9),
      spot(north, v, low),
      spot(north, v, high),
      spot(south, v, high),
    ])
  );
  b.use(ROOF);
  deck(b, [south, north - 0.2], [west, east], high + 0.02);
  const front = side(b, [north, east], [north, west]);
  b.use(0x7a7a7a);
  bar(front, [-0.05, front.length + 0.05], [low, high + 0.05], 0.05, 0);
  b.use(0x6c6c6c);

  for (let u = 1.2; u < front.length; u += 1.2)
    patch(front, around(u, 0.02), [low, high], 0.06);

  // The letters stand clear of it, a word at a time.
  const size = 0.62;
  b.use(0xd0d0d0, 0x505050);
  let from = 5.1;

  for (const word of ["TE", "PUNI", "VILLAGE"]) {
    const letters = [...word];
    const wide = letters.reduce((sum, c) => sum + widthOf(c) * size + 0.2, 0);
    let u = from;

    for (const c of letters) {
      const w = widthOf(c) * size;
      front.letters(c, [u + w / 2, low + 0.38, 0.12], size, { depth: 0.08 });
      u += w + 0.2;
    }

    from += wide + 0.45;
  }

  // Lamps in the ceiling.
  b.use(0x808080, 0xffffff);

  for (const v of [-20.4, -23.4, -26.4, -29.4])
    deck(b, around(-6.8, 0.12), around(v, 0.12), 14.18, false);

  b.use(0x565656);

  for (const [u, v] of [
    [-5.6, -20.6],
    [-5.6, -26],
    [-5.6, -31],
    [-9.4, -31.4],
  ])
    b.cylinder(at(u, v, 5), at(u, v, 14.35), 0.17);

  // The foyer's glass, and a screen of tall timbers before its door.
  const back = side(b, [south + 0.05, east], [south + 0.05, west]);

  for (let i = 0; i < 6; i++) {
    const u = 0.4 + i * 1.7;
    b.use(0x5a5a5a, 0x8c8c8c);
    patch(back, [u, u + 1.62], [6, 11.3], 0.03);
  }

  b.use(0x3e3e3e);
  bar(back, [0, back.length], [11.3, 13.9], 0.08, 0);

  for (let i = 0; i < 17; i++) {
    b.use(i % 2 ? 0x6a6a6a : 0x747474);
    const v = -22.2 - i * 0.42;
    block(b, [-9.7, -9.42], around(v, 0.05), [5, 14.2]);
  }

  b.use(0x5e5e5e);
  block(b, [-9.65, -9.47], [-29, -22.1], [11.2, 11.36]);
}

/** Charcoal and cream in turn, on the street. */
function terrace(b: ModelBuilder) {
  const [south, north] = [-44.7, -4.6];
  const [west, east] = [-44.6, -32.9];
  const high = 26.4;
  const base = 13;

  // North of its stairs it stands clear of the ground, on posts.
  const hang = -17;
  const lift = 18.7;
  const back = sides(b, [south, hang], [west, east]);
  const near = sides(b, [hang, north], [west, east]);
  const whole = sides(b, [south, north], [west, east]);

  for (const wall of [back.west, back.east]) tiled(wall, [base, high], true);

  tiled(back.south, [base, high], true);

  for (const wall of [near.north, near.west, near.east])
    tiled(wall, [lift, high], true);

  b.use(0x5a5a5a);
  deck(b, [hang, north], [west, east], lift, false);
  b.use(CONCRETE);

  for (const wall of [back.west, back.east, back.south])
    patch(wall, [0, wall.length], [2, base], -0.5);

  b.use(0x6a6a6a);
  deck(b, [south, hang], [west, east], base, false);
  const inside = side(b, [hang, east - 0.5], [hang, west + 0.5]);
  b.use(CHARCOAL);
  patch(inside, [0, inside.length], [5, lift], 0);
  b.use(0x505050, 0x707070);

  for (let i = 0; i < 4; i++)
    patch(inside, [0.8 + i * 2.5, 3 + i * 2.5], [15.4, 18.2], 0.03);

  top(b, [south, north], [west, east], high);
  const [e, w] = [along(south), along(north)];
  let n = 700;

  // Tall charcoal slots with a window on each floor.
  const tall = (wall: Elevation, u: Span, sills: number[]) => {
    b.use(CHARCOAL);
    patch(wall, u, [sills[0] - 0.4, high - 0.05], 0.025);

    for (const sill of sills) {
      b.use(0x464646, night(n++, 0.6));
      patch(wall, [u[0] + 0.12, u[1] - 0.12], [sill, sill + 2.05], 0.04);
      b.use(0x7e7e7e);
      patch(wall, [u[0] + 0.12, u[1] - 0.12], around(sill + 0.75, 0.04), 0.055);
      patch(wall, around((u[0] + u[1]) / 2, 0.035), [sill, sill + 2.05], 0.055);
    }
  };

  tall(whole.west, w([-10.2, -7.8]), [19.3, 22.4]);
  tall(whole.west, w([-39.9, -37.4]), [13.3, 16.3, 19.3, 22.4]);
  tall(whole.east, e([-11.75, -9.4]), [19.3, 22.4]);
  tall(whole.east, e([-39.8, -37.5]), [13.3, 16.3, 19.3, 22.4]);

  /** One window in a dark panel, as wide as it's asked to be. */
  const single = (wall: Elevation, [l, r]: Span, [y0, y1]: Span) => {
    b.use(CHARCOAL);
    patch(wall, [l, r], [y0, y1], 0.025);
    b.use(shades[n % 3], night(n++));
    patch(
      wall,
      [l + 0.08, r - 0.08],
      [y0 + 0.1, Math.min(y1 - 0.35, y0 + 2.2)],
      0.04
    );
    b.use(0x7e7e7e);
    patch(wall, [l + 0.08, r - 0.08], around(y0 + 0.8, 0.035), 0.055);
  };

  single(whole.west, w([-7.4, -6.2]), [19.2, 22.3]);
  single(whole.east, e([-7.7, -6.5]), [19.2, 22.3]);

  for (const y of [13.4, 19.35]) {
    single(whole.west, w([-42.8, -41.6]), [y, y + 2.95]);
    single(whole.east, e([-42.8, -41.6]), [y, y + 2.95]);
    single(back.south, [1.9, 2.8], [y, y + 2.95]);
    single(back.south, [7.8, 8.7], [y, y + 2.95]);
  }

  single(near.north, [7.5, 8.4], [19.2, 22.3]);
  const { length } = back.south;

  for (const [y0, y1] of [
    [16.35, 19.35],
    [22.35, high - 0.05],
  ] satisfies Span[]) {
    corner(
      [whole.west, w([-44.7, -43.4])],
      [back.south, [0, 1]],
      [y0, y1],
      n++
    );
    corner(
      [whole.east, e([-44.7, -43.5])],
      [back.south, [length - 1, length]],
      [y0, y1],
      n++
    );

    if (y0 < 20) continue;

    corner(
      [whole.west, w([-5.7, -4.6])],
      [near.north, [length - 1, length]],
      [y0, y1],
      n++
    );
    corner([whole.east, e([-5.9, -4.6])], [near.north, [0, 1]], [y0, y1], n++);
  }

  // Bays that stand out from both sides, their roofs tilted up behind.
  const bays: Span[] = [
    [-36.25, -32.6],
    [-31.4, -27.7],
    [-26.5, -22.85],
    [-21.5, -18],
    [-16.55, -12.95],
  ];

  for (const [i, u] of bays.entries()) {
    for (const [out, wall, from, way] of [
      [west - 0.55, side(b, [u[1], west - 0.55], [u[0], west - 0.55]), west, 1],
      [
        east + 0.55,
        side(b, [u[0], east + 0.55], [u[1], east + 0.55]),
        east,
        -1,
      ],
    ] as const) {
      const foot = i === 4 ? lift : base;
      const wide = wall.length;
      const [tip, tail] = [27.8, 25.95];
      const slope = from + way * 3.3;

      // Its body, then the wedge that catches the light.
      b.use(CREAM);
      block(b, u, out < from ? [out, from] : [from, out], [foot, 26.4]);
      b.use(CHARCOAL);

      for (const p of u)
        b.polygon(at(p === u[0] ? p + 1 : p - 1, from, 26), [
          at(p, out, 26.3),
          at(p, slope, 26.1),
          at(p, slope, tail + 0.2),
          at(p, out, tip),
        ]);

      b.use(0x7e7e7e);
      sheet(b, [
        at(u[0], out, tip),
        at(u[1], out, tip),
        at(u[1], slope, tail + 0.2),
        at(u[0], slope, tail + 0.2),
      ]);
      tiled(wall, [foot, tip], true);

      // The stairs' bay is blank to the street.
      if (i === 3 && way > 0) {
        b.use(CHARCOAL);
        patch(wall, [wide / 2, wide], [24.9, tip - 0.05], 0.03);

        continue;
      }

      const half = wide / 2;
      const right: Span = [half + 0.05, wide - 0.25];
      const left: Span = [0.25, half - 0.05];
      const [upper, lower] = way > 0 ? [right, left] : [left, right];
      b.use(CHARCOAL);
      patch(
        wall,
        way > 0 ? [half, wide] : [0, half],
        [24.6, tip - 0.05],
        0.025
      );

      for (const [k, sill] of [22.4, 19.4, 16.4, 13.4].entries()) {
        if (sill < foot) continue;

        single(wall, k % 2 ? lower : upper, [sill, sill + 2.45]);
      }
    }

    // Charcoal between one and the next.
    if (i === bays.length - 1) continue;

    const gap: Span = [u[1], bays[i + 1][0]];
    b.use(CHARCOAL);
    patch(whole.west, w(gap), [base, high - 0.05], 0.02);
    patch(whole.east, e(gap), [base, high - 0.05], 0.02);
  }

  // The stairs' box goes right over the roof.
  box(b, [-21.4, -18.1], [west, east], [26, 27.68], 0x565656, ROOF);
  b.use(0xb4b4b4);

  for (const u of [
    -42.6, -33.7, -32.8, -31.2, -30.2, -26.6, -25.6, -16.2, -6.6,
  ])
    block(
      b,
      around(u, 0.3),
      around(-38.9 + (Math.round(u) % 3) * 0.35, 0.3),
      [26, 26.6]
    );

  // Posts under its northern half, and the steps up through them.
  b.use(0x8e8e8e);

  for (const u of [-5.4, -10.2, -15])
    for (const v of [west + 0.6, -38.7, east - 0.6])
      rod(b, at(u, v, 5), at(u, v, lift), 0.2);

  const steps = 22;

  for (let i = 0; i < steps; i++) {
    const v = -33.4 - i * 0.34;
    const y = 9.9 + (i + 1) * 0.2;
    b.use(i % 2 ? 0x6c6c6c : 0x787878);
    deck(b, [-13.4, -10.8], [v - 0.34, v], y);
    const riser = side(b, [-13.4, v], [-10.8, v]);
    b.use(0x565656);
    patch(riser, [0, riser.length], [y - 0.6, y], 0);
  }

  b.use(0x9a9a9a);

  for (const u of [-13.3, -10.9])
    rail(b, [at(u, -33.4, 10.1), at(u, -40.9, 14.4)], { every: 2.5 });
}

/** Parking on a deck south of the Tower, in a low wall. */
function parking(b: ModelBuilder) {
  const y = 0.35;
  const [south, bend, north] = [-42.5, -27.5, -7.5];
  const [west, near, east] = [-6.4, -1.2, 9.8];
  b.use(0x5e5e5e);
  block(b, [south, bend], [west, east], [-8, y]);
  block(b, [bend, north], [near, east], [-8, y]);
  b.use(0x8a8a8a);

  const line: Place[] = [
    [north, east],
    [south, east],
    [south, west],
    [bend, west],
  ];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    const [u, v] = [0, 1].map((k): Span => [
      Math.min(p[k], q[k]) - 0.12,
      Math.max(p[k], q[k]) + 0.12,
    ]);

    block(b, u, v, [-8, 1.4]);
  }

  b.use(0xb0b0b0);

  for (let u = -14; u > -31; u -= 2.45)
    deck(b, around(u, 0.05), [5.2, east - 0.3], y + 0.02);
}

function build() {
  const b = new ModelBuilder();
  b.sides = 8;
  edge(b);
  grandstand(b);
  stair(b);
  tower(b);
  links(b);
  entrance(b);
  terrace(b);
  parking(b);

  return { solid: b.build() };
}

export const tePuniVillage: Civic = {
  id: "te-puni-village",
  name: "Te Puni Village",
  osm: 38031741,
  site: [1747986.6, 5427291.9, 83],
  instead: "building",
  create: build,
};

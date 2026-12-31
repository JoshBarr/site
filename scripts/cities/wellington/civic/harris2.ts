import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { mullions, strip } from "./willisParts";

// 2 Harris Street, behind the central library: two six-sided towers in grey
// metal panels, joined by a low block, with deep pale window boxes hung on the
// sides that look out to the harbour and the city.
//
// The council's 2022 model has the towers, their roofs, the boxes' bodies and
// the steps of the low floors. What's on them was measured off its photos of
// every side (2022): a strip of windows to a floor, with one round each corner,
// and four boxes up a side, each two floors deep. How the boxes, the fins and
// the leaning bands over the pavement look is from photos along Jervois Quay
// (Mapillary, March 2021, on Wikimedia Commons).
//
// Guessed: the glass at the pavement, which is in deep shade in every photo,
// where its doors are, and how far the bands lean. The names on it are left
// off.

const PANEL = 0x7c7c7c;
const JOINT = 0x646464;
const BOX = 0xaaaaaa;
const LIP = 0xb8b8b8;
const FIN = 0x464646;
const SHADE = 0x3e3e3e;
const COLUMN = 0x6e6e6e;

const TOP = 37.7;
const STOREY = 3.23;
const STREET = -0.3;

/** The first window strip's head, and how tall each is. */
const HEAD = 36;
const TALL = 1.3;

/** Up the boxes' fronts, and how far they stand out. */
const BOXES = [0, 1, 2, 3].map((i) => 33.85 - 6.46 * i);
const OUT = 1.72;

/** A tower's corners, left to right from the left end of its west side. */
const SOUTH: Place[] = [
  [-2.4, 7],
  [-0.85, 23.2],
  [13.85, 29.95],
  [27, 20.4],
  [25.4, 4.3],
  [10.65, -2.4],
];

const NORTH: Place[] = [
  [-6.7, -33],
  [-5.1, -17],
  [9.9, -10.3],
  [22.8, -19.9],
  [21.15, -36],
  [6.5, -42.6],
];

/** A side of panels: strips of windows, and the window round each corner. */
function side(
  e: Elevation,
  glass: PaneBuilder,
  { boxed, foot, seed }: { boxed: boolean; foot: number; seed: number }
) {
  const { b, length } = e;
  b.use(PANEL);
  patch(e, [0, length], [foot, TOP], 0.03);
  b.use(JOINT);

  for (let i = 1; i < 15; i++)
    patch(e, around((length * i) / 15, 0.02), [foot, TOP], 0.036);

  // A shallow lip at the head of the wall, and one under the top strip.
  b.use(LIP);
  bar(e, [0, length], [TOP - 0.35, TOP + 0.05], 0.14, 0);

  const floors = Math.floor((HEAD - foot) / STOREY);

  for (let i = 0; i < floors; i++) {
    const y: Span = [HEAD - TALL - STOREY * i, HEAD - STOREY * i];

    for (const [k, u] of [
      [0, [0.03, 1.55]],
      [1, [length - 1.55, length - 0.03]],
    ] satisfies [number, Span][])
      strip(e, glass, u, y, { v: 0.1, panes: 1, seed: seed + i * 5 + k });

    if (boxed && i) continue;

    strip(e, glass, [2.9, length - 2.9], y, {
      v: 0.1,
      panes: 9,
      rooms: 3,
      seed: seed + i * 7,
    });
    b.use(JOINT);
    patch(e, [2.9, length - 2.9], [y[0] - 0.12, y[0]], 0.1);
  }

  if (!boxed) return;

  for (const [i, top] of BOXES.entries())
    if (top - 5 > foot) box(e, glass, top, seed + i * 11);
}

/** A box of windows: pale bands, fins across the glass, and splayed ends. */
function box(e: Elevation, glass: PaneBuilder, top: number, seed: number) {
  const { b, length } = e;
  const middle = length / 2;
  const front = around(middle, 4.66);
  const low = top - 3.72;
  const sill = top - 3.02;
  const head = top - 1.42;

  b.use(BOX);
  patch(e, front, [head, top], OUT);
  patch(e, front, [low, sill], OUT);
  b.use(LIP);
  bar(e, front, [top - 0.16, top + 0.04], OUT + 0.06, 1.2);
  bar(e, front, [low - 0.04, low + 0.1], OUT + 0.05, 1.2);

  strip(e, glass, front, [sill, head], {
    v: OUT,
    panes: 7,
    rooms: 2,
    seed,
    lit: 0.4,
  });

  // Dark blades stand out over the glass between its panes.
  b.use(FIN);

  for (let i = 1; i < 7; i++)
    e.block(
      around(front[0] + ((front[1] - front[0]) * i) / 7, 0.05),
      [sill - 0.35, head + 0.2],
      OUT + 0.42,
      OUT
    );

  // The ends lean back to the wall, with a window in each.
  for (const [at, way] of [
    [front[0], -1],
    [front[1], 1],
  ]) {
    const back = at + way * 1.04;

    const slope = (y: Span, off: number) =>
      e.face(
        [
          [at + way * off, y[0], OUT],
          [back + way * off, y[0], 0.05],
          [back + way * off, y[1], 0.05],
          [at + way * off, y[1], OUT],
        ],
        [way, 0, 0.6]
      );

    b.use(BOX);
    slope([low, sill], 0.04);
    slope([head, top], 0.04);
    b.use(0x343434, 0x181818);
    slope([sill, head], 0.04);
  }

  // Its underside slopes back in to the wall, in shade.
  b.use(0x565656);
  e.face(
    [
      [front[0], low, OUT],
      [front[1], low, OUT],
      [front[1] + 0.9, low - 1.9, 0.06],
      [front[0] - 0.9, low - 1.9, 0.06],
    ],
    [0, -1, 0.6]
  );
}

/** One of the low floors' bands of panels, which leans out to its foot. */
function band(e: Elevation, u: Span, [low, high]: Span, v: number) {
  const { b } = e;
  b.use(PANEL);
  e.moulding(
    u,
    [
      [0, low],
      [v + 0.42, low],
      [v + 0.12, high],
      [0, high],
    ],
    true
  );
  b.use(JOINT);
  const parts = Math.round((u[1] - u[0]) / 1.2);

  for (let i = 1; i < parts; i++) {
    const at = u[0] + ((u[1] - u[0]) * i) / parts;

    e.face(
      [
        [at - 0.02, low, v + 0.43],
        [at + 0.02, low, v + 0.43],
        [at + 0.02, high, v + 0.13],
        [at - 0.02, high, v + 0.13],
      ],
      [0, 0, 1]
    );
  }

  b.use(LIP);
  bar(e, u, [high - 0.05, high + 0.09], v + 0.2, 0);
}

/** The two low floors on the quay and round the corners from it. */
function low(
  e: Elevation,
  glass: PaneBuilder,
  {
    seed,
    upper = true,
    columns = 4,
  }: {
    seed: number;
    upper?: boolean;
    columns?: number;
  }
) {
  const { b, length } = e;
  const all: Span = [0, length];
  b.use(SHADE);
  patch(e, all, [STREET - 0.6, upper ? 9.2 : 5.6], 0.03);

  if (upper) {
    band(e, all, [6.95, 9.1], 0.05);
    strip(e, glass, [2, length - 2], [5, 6.7], {
      panes: Math.round(length / 1.3),
      seed,
      v: 0.1,
    });
  }

  band(e, all, [2.95, 4.8], 0.1);

  strip(e, glass, [1.2, length - 1.2], [STREET + 0.35, 2.55], {
    panes: Math.round(length / 1.7),
    rooms: 3,
    seed: seed + 3,
    lit: 0.7,
    glow: 0x78,
    behind: 0x3e,
    v: 0.1,
  });

  b.use(COLUMN);

  for (let i = 0; i < columns; i++) {
    const u = 0.9 + ((length - 1.8) * i) / (columns - 1);
    e.block(around(u, 0.42), [STREET - 0.6, 2.95], 0.36, 0, "upright");
  }
}

/** The lower wing on Harris Street, up to the lane by the police station. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const upper = new Elevation(b, [-25.2, 9], [-1.3, 19.7]);
  const u: Span = [0, 24.6];
  b.use(PANEL);
  patch(upper, u, [5.7, 14.8], 0.03);
  b.use(JOINT);

  for (let i = 1; i < 20; i++)
    patch(upper, around((u[1] * i) / 20, 0.02), [5.7, 14.8], 0.036);

  b.use(LIP);
  bar(upper, u, [14.6, 14.95], 0.14, 0);

  // It stands further out at the lane's end.
  const near = new Elevation(b, [-26, 11.7], [-14.4, 16.8]);
  b.use(PANEL);
  patch(near, [0, near.length], [5.7, 14.5], 0.03);
  b.use(LIP);
  bar(near, [0, near.length], [14.3, 14.6], 0.14, 0);

  for (const [e, from, to, panes] of [
    [upper, 13.4, 23.6, 9],
    [near, 1.2, 11.4, 9],
  ] satisfies [Elevation, number, number, number][])
    for (const y of [10.9, 7.6])
      strip(e, glass, [from, to], [y, y + 1.4], {
        v: 0.1,
        panes,
        seed: y + from,
      });

  const street = new Elevation(b, [-24.7, 13.5], [-3.6, 22.9]);
  low(street, glass, { seed: 71, upper: false, columns: 6 });

  // The lane's side, plain but for its strips of windows.
  const back = new Elevation(b, [-16, -11.3], [-25.1, 9.2]);
  b.use(PANEL);
  patch(back, [0, back.length], [STREET - 0.3, 14.8], 0.03);
  b.use(LIP);
  bar(back, [0, back.length], [14.6, 14.95], 0.14, 0);

  for (const y of [10.9, 7.6, 4.3])
    strip(back, glass, [1.5, back.length - 1.5], [y, y + 1.3], {
      v: 0.1,
      panes: 14,
      seed: y + 91,
    });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  for (const [ring, boxed, seed] of [
    // West, south-west, south-east, east, north-east and north-west.
    [SOUTH, [true, false, true, true, true, false], 100],
    [NORTH, [true, false, true, true, false, true], 400],
  ] satisfies [Place[], boolean[], number][])
    ring.forEach((p, i) => {
      const e = new Elevation(b, p, ring[(i + 1) % ring.length]);
      const foot = i === 1 && ring === SOUTH ? 5.8 : 9.3;
      side(e, glass, { boxed: boxed[i], foot, seed: seed + i * 40 });
    });

  // Along Jervois Quay, stepping back between the towers.
  for (const [p, q, seed] of [
    [[29.3, 21.1], [27.4, 3], 11],
    [[26, 2.3], [23.8, -18.1], 23],
    [[25.2, -18.9], [23.4, -35.7], 37],
    [[23.5, -35.9], [4.7, -44.2], 41],
    [[4.8, -44.2], [-6.8, -35.8], 53],
  ] satisfies [Place, Place, number][])
    low(new Elevation(b, p, q), glass, { seed });

  // The south tower comes down to Harris Street over one low floor.
  low(new Elevation(b, [-2.1, 25.4], [13.3, 32.3]), glass, {
    seed: 61,
    upper: false,
  });
  low(new Elevation(b, [15.4, 32.3], [29.3, 22.2]), glass, {
    seed: 67,
    upper: false,
  });
  wing(b, glass);

  // A plain board for its name, on the quay.
  const quay = new Elevation(b, [26, 2.3], [23.8, -18.1]);
  b.use(0x4c4c4c);
  quay.block([8, 13.2], [3.3, 4.4], 0.62, 0.3);
  ends(quay, [8, 13.2], [3.3, 4.4], 0.62);

  // Trees grow in concrete tubs along the pavement.
  b.use(0x7e7e7e);

  for (const u of [2.4, 6.6, 15.6])
    quay.moulding(
      [u, u + 2],
      [
        [3.4, STREET - 0.3],
        [4.5, STREET - 0.3],
        [4.65, 0.62],
        [3.25, 0.62],
        [3.4, STREET - 0.3],
      ]
    );

  b.use(0x4e4e4e);
  mullions(quay, [0, quay.length], [9.2, 13.4], 12, 0.02, 0.04);

  return { solid: b.build(), glass: glass.build() };
}

export const harris2: Civic = {
  id: "harris-2",
  name: "2 Harris Street",
  osm: 844134478,
  site: [1748866.2, 5427774, 1.3],
  create,
};

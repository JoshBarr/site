import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { block, sheet } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { ends, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { board, type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// 10 Waterloo Quay, by Athfield Architects, 2018: two floors of offices in a
// long glass box, a quarter of it out over the paving at the southern end, on
// a podium of concrete and glass, with a brown metal one stood on that at the
// north. The council's block has only its outline, so this is all of it.
//
// Lengths and heights are measured off the photos on the owner's page and the
// Institute of Architects' (2018 to 2019), from the south-west, the south and
// the north, with the aerial photo of 2025 for its roof. The harbour side and
// the arcades are from Alixun's street photos of 2025.
//
// The widths of the concrete panels are about right, not counted one by one.
// Which rooms are lit, what's inside the ground floor and how high the plant
// on the roof stands are guesses. The tenant's signs are left off.

/** The west corner, and the ways along the quay from it and to the harbour. */
const CORNER: Place = [-49, 41];
const ALONG: Place = [0.588, -0.809];
const ACROSS: Place = [0.809, 0.588];

type Mark = readonly [along: number, across: number];

const spot = ([s, t]: Mark): Place => [
  CORNER[0] + ALONG[0] * s + ACROSS[0] * t,
  CORNER[1] + ALONG[1] * s + ACROSS[1] * t,
];

const rect = ([s0, s1]: Span, [t0, t1]: Span): Place[] =>
  [
    [s0, t0],
    [s1, t0],
    [s1, t1],
    [s0, t1],
  ].map(([s, t]) => spot([s, t]));

/** The glass box, and the podium and the brown box, along and across. */
const BOX = { s: [0, 99.5], t: [0, 24.3] } as const;
const PODIUM = { s: [28.4, 108], t: [0.3, 26.7] } as const;
const NORTH = { s: [99.5, 107.8], t: [3.4, 21.6] } as const;

const FOOT = -2;
const SOFFIT = 3.8;
const MIDDLE = 7.8;
const TERRACE = 12;
const UNDER = 11.39;
const SILL = 11.96;
const FLOOR = 15.8;
const HEAD = 19.8;
const ROOF = 20.2;
const TOP = 20.8;

const WHITE = 0xc0c0c0;
const CONCRETE = 0x9c9c9c;
const PIER = 0x8a8a8a;
const FRAME = 0x3c3c3c;
const TIMBER = 0x5e5e5e;
const BROWN = 0x646464;
const SLATE = 0x4e4e4e;
const LAMP = 0x808080;
const LIT = 0xffffff;

const CLEAR: Look = { tone: 0.07, day: 0.5, night: 0.12, mesh: 0 };
const WINDOW: Look = { tone: 0.05, day: 0.76, night: 0.18, mesh: 0 };
const SHOP: Look = { tone: 0.05, day: 0.42, night: 0.1, mesh: 0 };
const RAIL: Look = { tone: 0.2, day: 0.25, night: 0.25, mesh: 0 };

const between = (b: ModelBuilder, p: Mark, q: Mark) =>
  new Elevation(b, spot(p), spot(q));

/** Panes about `pane` m wide over part of a wall, `v` m out. */
function panes(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  {
    pane = 1.52,
    rise = 0,
    v = 0,
    look = WINDOW,
  }: { pane?: number; rise?: number; v?: number; look?: Look } = {}
) {
  const stations = straight(
    wall.place(l, v),
    wall.place(r, v),
    Math.max(1, Math.round((r - l) / pane))
  );

  for (let i = 1; i < stations.length; i++)
    glass.bay(stations[i - 1], stations[i], {
      bay: i - 1,
      off: 0,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise,
      lookAt: look,
    });
}

/** What's seen in through the glass, `back` m in: some rooms with lights on. */
function rooms(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  {
    back,
    seed,
    wide = 6,
    lit = 0.45,
    tone = 0x40,
  }: { back: number; seed: number; wide?: number; lit?: number; tone?: number }
) {
  const n = Math.max(1, Math.round((r - l) / wide));

  for (let i = 0; i < n; i++) {
    const on = roll(seed * 97 + i * 13) < lit;
    const glow = Math.round(0x60 + 0x40 * roll(seed * 31 + i * 7));

    wall.b.use(tone * 0x010101, on ? glow * 0x010101 : 0x0c0c0c);
    patch(
      wall,
      [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n],
      [low, high],
      -back
    );
  }
}

/** The two floors of the box: white braces stand inside its glass. */
function glassBox(b: ModelBuilder, glass: PaneBuilder) {
  const [s0, s1] = BOX.s;
  const [t0, t1] = BOX.t;

  const walls = [
    between(b, [s1, t0], [s0, t0]),
    between(b, [s0, t0], [s0, t1]),
    between(b, [s0, t1], [s1, t1]),
    between(b, [s1, t1], [s1, t0]),
  ];

  walls.forEach((wall, k) => {
    const { length } = wall;

    for (const [i, [low, high]] of (
      [
        [SILL, FLOOR],
        [FLOOR, HEAD],
      ] as const
    ).entries()) {
      panes(wall, glass, [0, length], [low, high], {
        look: CLEAR,
        rise: high - low,
      });
      rooms(wall, [3.5, length - 3.5], [low, high], {
        back: 3.5,
        seed: k * 5 + i,
        tone: 0x4a,
      });

      // The braces lean together in pairs, those over between those under.
      b.use(WHITE, 0x1c1c1c);
      const bay = length / Math.round(length / 11);

      for (let u = i ? bay / 2 : bay; u < length - 1; u += bay)
        for (const side of [-1, 1]) {
          const foot = u + side * bay * 0.36;

          if (foot < 0.4 || foot > length - 0.4) continue;

          wall.face(
            [
              [foot - 0.2, low + 0.1, -0.4],
              [foot + 0.2, low + 0.1, -0.4],
              [u + side * 0.35 + 0.2, high - 0.3, -0.4],
              [u + side * 0.35 - 0.2, high - 0.3, -0.4],
            ],
            [0, 0, 1]
          );
        }

      b.use(WHITE, 0x101010);
      patch(wall, [0.1, length - 0.1], [high - 0.3, high], -0.12);
    }

    b.use(WHITE);
    wall.moulding(
      [-0.12, length + 0.12],
      [
        [0, UNDER],
        [0.12, UNDER],
        [0.12, SILL],
        [0, SILL],
      ],
      false
    );
    wall.moulding(
      [-0.12, length + 0.12],
      [
        [0, HEAD],
        [0.12, HEAD],
        [0.12, ROOF],
        [-0.5, ROOF],
      ],
      false
    );
  });

  const all = rect(BOX.s, BOX.t);

  // Floors and ceilings, seen in through all that glass.
  b.use(0x8c8c8c, 0x343434);
  sheet(b, all, FLOOR - 0.3, "down");
  sheet(b, all, HEAD - 0.05, "down");
  b.use(0x6a6a6a, 0x101010);
  sheet(b, all, SILL + 0.05, "up");
  sheet(b, all, FLOOR + 0.05, "up");

  b.use(SLATE);
  sheet(b, rect([s0 + 0.5, s1], [t0 + 0.5, t1 - 0.5]), ROOF, "up");
  b.use(TIMBER);
  sheet(b, all, UNDER, "down");

  b.use(LAMP, LIT);

  for (const s of [1, 9.5, 17.5, 25.5, 33.5])
    for (const t of [1.4, 12.4, 22.9])
      if (t === 22.9 || (s < 4 && t < 12) || (t === 12.4 && s < 12))
        sheet(b, rect([s, s + 0.3], [t, t + 0.3]), UNDER - 0.02, "down");
}

/** A face of the dark-framed glass that hangs under the box. */
function hung(
  b: ModelBuilder,
  glass: PaneBuilder,
  p: Mark,
  q: Mark,
  seed: number
) {
  const wall = between(b, p, q);
  const span: Span = [0, wall.length];

  b.use(FRAME);

  for (const [low, high] of [
    [3.43, 4.2],
    [7.56, 8.2],
    [UNDER - 0.35, UNDER],
  ])
    patch(wall, span, [low, high], 0.08);

  for (const [i, storey] of (
    [
      [4.2, 7.56],
      [8.2, UNDER - 0.35],
    ] as const
  ).entries()) {
    panes(wall, glass, span, storey, { pane: 2.3, rise: 1.12, v: 0.04 });
    rooms(wall, span, storey, { back: 0.6, seed: seed + i, wide: 4, lit: 0.6 });
  }
}

function underBox(b: ModelBuilder, glass: PaneBuilder) {
  // The street's side, round the corner that comes nearest to the crossing,
  // and back along the harbour's.
  hung(b, glass, [29, 3.2], [11.8, 3.2], 11);
  hung(b, glass, [7.4, 3.2], [4, 3.2], 13);
  hung(b, glass, [4, 3.2], [4, 10], 15);
  hung(b, glass, [4, 10], [15, 10], 17);
  hung(b, glass, [15, 10], [15, 19.6], 19);
  hung(b, glass, [15, 19.6], [33, 19.6], 21);
  hung(b, glass, [28.4, 0.3], [28.4, 3.2], 23);

  b.use(BROWN);
  patch(between(b, [11.8, 3], [7.4, 3]), [0, 4.4], [3.43, UNDER], 0);
  ends(between(b, [11.8, 3.3], [7.4, 3.3]), [0, 4.4], [3.43, UNDER], 0.3);
  patch(between(b, [33, 19.6], [38.4, 19.6]), [0, 5.4], [3.43, UNDER], 0);
  patch(between(b, [38.4, 19.6], [38.4, 25.3]), [0, 5.7], [SOFFIT, UNDER], 0);

  for (const s of [20.8, 29])
    board(b, spot([s, 3.2]), spot([s, 2.1]), [3.2, UNDER], 0.3);

  b.use(0x8c8c8c, 0x2a2a2a);
  sheet(b, rect([4, 15], [3.2, 10]), 3.43, "down");
  sheet(b, rect([15, 38.4], [3.2, 19.6]), 3.43, "down");
  sheet(b, rect([11.8, 15], [3.2, 10]), 3.42, "down");

  // White posts, each with a blade of timber hung off it.
  b.sides = 6;

  for (const [s, t] of [
    [7.6, 16.1],
    [14.3, 23.9],
    [21.5, 23.9],
    [28.2, 23.9],
  ]) {
    const [x, z] = spot([s, t]);
    b.use(WHITE);
    b.cylinder([x, -1, z], [x, UNDER, z], 0.17);
    b.use(TIMBER);

    const across = (y: number, from: number, to: number): Vec[] =>
      [
        [from, -0.17],
        [to, -0.17],
        [to, 0.17],
        [from, 0.17],
      ].map(([along, side]) => {
        const [px, pz] = spot([
          s - 0.55 * along + 0.83 * side,
          t + 0.83 * along + 0.55 * side,
        ]);

        return [px, y, pz];
      });

    b.loft([
      across(-0.3, 0.75, 1.5),
      across(4, 0.3, 1.5),
      across(UNDER - 0.15, 0.25, 1.5),
    ]);
  }

  b.use(WHITE);

  for (const [s, t] of [
    [4.8, 9],
    [21, 4],
    [27.6, 4],
  ]) {
    const [x, z] = spot([s, t]);
    b.cylinder([x, FOOT, z], [x, 3.43, z], 0.22);
  }

  b.sides = 8;
}

/** Glass by the pavement, with a room lit up behind it. */
function shopfront(
  b: ModelBuilder,
  glass: PaneBuilder,
  p: Mark,
  q: Mark,
  seed: number
) {
  const wall = between(b, p, q);
  const span: Span = [0, wall.length];

  panes(wall, glass, span, [0.1, SOFFIT], { rise: 2.7, look: SHOP });
  rooms(wall, span, [FOOT, SOFFIT], {
    back: 2.6,
    seed,
    wide: 5,
    lit: 0.6,
    tone: 0x76,
  });
  b.use(FRAME);
  patch(wall, span, [FOOT, 0.1], 0.02);
}

/** One panel wide, one slot: how far along each ends, never quite the same. */
function panels([l, r]: Span, seed: number, shift: number) {
  const spans: Span[] = [];
  let u = l + shift;

  for (let i = 0; u < r - 0.8; i++) {
    const wide = 1.9 + 1.2 * roll(seed + i * 17);
    spans.push([Math.max(u, l), Math.min(u + wide, r)]);
    u += wide + 1.3 + 1.1 * roll(seed + i * 29 + 3);
  }

  return spans;
}

/** Concrete panels a floor tall, out over glass, those over not quite on those under. */
function clad(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Elevation,
  span: Span,
  seed: number,
  top = UNDER
) {
  for (const [i, [low, high]] of (
    [
      [SOFFIT, MIDDLE],
      [MIDDLE, top],
    ] as const
  ).entries()) {
    const slabs = panels(span, seed, i ? 0 : 0.55);

    b.use(CONCRETE);

    for (const [l, r] of slabs)
      wall.block([l, r], [low, high - 0.06], i ? 0.2 : 0.14, 0, "upright");

    panes(wall, glass, span, [low, high], {
      pane: 1.5,
      rise: high - low - 0.6,
      v: 0.05,
    });
    rooms(wall, span, [low, high], { back: 0.1, seed: seed + i, wide: 4.9 });
  }

  b.use(FRAME);
  patch(wall, span, [MIDDLE - 0.12, MIDDLE + 0.12], 0.08);
}

function podium(b: ModelBuilder, glass: PaneBuilder) {
  const [s0, s1] = PODIUM.s;
  const [t0, t1] = PODIUM.t;

  // The street's side: glass near its north end, and a glass bay that stands
  // out where the lifts are.
  const street = between(b, [s1, t0], [s0, t0]);
  b.use(CONCRETE);
  street.block([0, 2.8], [SOFFIT, TERRACE], 0.2, 0, "upright");
  b.use(FRAME);
  patch(street, [2.8, 8.6], [TERRACE - 0.5, TERRACE], 0.06);
  rooms(street, [2.8, 8.6], [SOFFIT, TERRACE], { back: 0.1, seed: 41 });
  panes(street, glass, [2.8, 8.6], [SOFFIT, TERRACE - 0.5], {
    pane: 1.45,
    rise: 3.4,
    v: 0.05,
  });
  clad(b, glass, street, [8.6, 47.4], 43);
  clad(b, glass, street, [53.6, street.length], 47);

  const bay = between(b, [60.6, -0.8], [54.4, -0.8]);
  rooms(bay, [0, 6.2], [SOFFIT, UNDER], { back: 0.05, seed: 51 });
  panes(bay, glass, [0, 6.2], [SOFFIT, UNDER], { rise: 3.6, v: 0.04 });
  b.use(FRAME);
  ends(bay, [0, 6.2], [SOFFIT, UNDER], 0.04, -1.1);
  sheet(b, rect([54.4, 60.6], [-0.8, 0.3]), SOFFIT, "down");

  // The end by the shed, with glass at both its corners.
  const end = between(b, [s1, t1], [s1, t0]);
  rooms(end, [0, 3.2], [SOFFIT, TERRACE], { back: 0.1, seed: 53 });
  panes(end, glass, [0, 3.2], [SOFFIT, TERRACE], { rise: 4.1, v: 0.05 });
  clad(b, glass, end, [3.2, end.length - 1.7], 59, TERRACE);
  rooms(end, [end.length - 1.7, end.length], [SOFFIT, TERRACE], {
    back: 0.1,
    seed: 61,
  });
  panes(end, glass, [end.length - 1.7, end.length], [SOFFIT, TERRACE], {
    rise: 4.1,
    v: 0.05,
  });

  // All glass to the harbour, and a terrace on top of it.
  const quay = between(b, [38.4, t1], [s1, t1]);

  for (const [i, storey] of (
    [
      [SOFFIT, MIDDLE],
      [MIDDLE, TERRACE],
    ] as const
  ).entries()) {
    rooms(quay, [0, quay.length], storey, { back: 0.4, seed: 71 + i });
    panes(quay, glass, [0, quay.length], storey, { rise: 3.4, v: 0.02 });
  }

  const side = between(b, [38.4, 25.3], [38.4, t1]);
  rooms(side, [0, 1.4], [SOFFIT, TERRACE], { back: 0.05, seed: 77, lit: 1 });
  panes(side, glass, [0, 1.4], [SOFFIT, TERRACE], { rise: 4.1, v: 0.02 });

  b.use(FRAME);

  for (const wall of [end, quay, side])
    patch(wall, [0, wall.length], [SOFFIT - 0.12, SOFFIT + 0.12], 0.21);

  for (const wall of [
    quay,
    side,
    between(b, [s1, t1], [s1, NORTH.t[1]]),
    between(b, [s1, NORTH.t[0]], [s1, t0]),
    between(b, [s1, t0], [BOX.s[1], t0]),
  ])
    panes(wall, glass, [0, wall.length], [TERRACE, TERRACE + 1.1], {
      look: RAIL,
      v: -0.1,
    });

  b.use(0x7e7e7e);
  sheet(b, rect([38.4, s1], [t0, t1]), TERRACE, "up");
  b.use(0x949494, 0x202020);
  sheet(b, rect([38.4, s1], [t0, t1]), SOFFIT, "down");
  sheet(b, rect([s0, 38.4], [t0, 8.5]), SOFFIT, "down");
}

function groundFloor(b: ModelBuilder, glass: PaneBuilder) {
  shopfront(b, glass, [28.4, 8.5], [13, 8.5], 81);
  shopfront(b, glass, [13, 8.5], [13, 19.4], 83);
  shopfront(b, glass, [13, 19.4], [38.4, 19.4], 85);
  shopfront(b, glass, [38.4, 22.6], [104.8, 22.6], 87);
  shopfront(b, glass, [104.8, 22.6], [104.8, 4], 89);
  shopfront(b, glass, [104.8, 4], [28.4, 4], 91);

  // Square piers and a beam to the street, round columns to the harbour.
  const street = between(b, [PODIUM.s[1], 0.3], [PODIUM.s[0], 0.3]);
  b.use(PIER);
  patch(street, [0, street.length], [SOFFIT - 0.55, SOFFIT], 0);

  for (let s = 107.2; s > 29; s -= 7.2)
    block(b, rect([s - 1.1, s], [0.35, 1.3]), [FOOT, SOFFIT - 0.02]);

  b.use(WHITE);
  const quay = between(b, [38.4, 25.6], [107.2, 25.6]);
  const round = [-1, -0.5, 0.5, 1];

  for (let u = 0.8; u < quay.length; u += 7.2)
    post(quay, [u, 0], [-0.4, SOFFIT], 0.24, round);

  const end = between(b, [107, 25.6], [107, 1]);

  for (const u of [0, 7.2, 14.4])
    post(end, [u, 0], [-0.4, SOFFIT], 0.24, round);

  // The braces cross inside the hall at the southern end.
  b.sides = 6;

  for (const [t, lean] of [
    [12, 2.6],
    [17.2, -2.6],
  ]) {
    const [p, q] = [spot([14.6, t]), spot([14.6, t + lean])];
    b.cylinder([p[0], FOOT, p[1]], [q[0], SOFFIT, q[1]], 0.25);
  }

  b.sides = 8;
}

/** The brown metal box on the podium's north end. */
function northBox(b: ModelBuilder, glass: PaneBuilder) {
  const [s0, s1] = NORTH.s;
  const [t0, t1] = NORTH.t;

  const street = between(b, [s1, t0], [s0, t0]);
  b.use(BROWN);
  patch(street, [0, street.length], [TERRACE, TOP], 0);

  // A window that stands out in a wedge.
  const wedge = (u: number, v: number) => street.place(u, v);
  const [p, q, r] = [wedge(3.6, 0), wedge(4.3, 1.3), wedge(8, 0)];
  const pane = new Elevation(b, p, q);
  rooms(pane, [0, pane.length], [TERRACE, 19], {
    back: 0.02,
    seed: 95,
    lit: 1,
  });
  panes(pane, glass, [0, pane.length], [TERRACE, 19], { rise: 3.6, v: 0.02 });
  b.use(0x707070);
  const back = new Elevation(b, q, r);
  patch(back, [0, back.length], [TERRACE, 19.1], 0);
  sheet(b, [p, q, r], 19.1, "up");
  b.use(WHITE);
  pane.block([pane.length - 0.12, pane.length + 0.1], [TERRACE, 19.15], 0.06);

  const end = between(b, [s1, t1], [s1, t0]);
  const wide = end.length;
  b.use(BROWN);
  end.block([0, wide], [18.9, TOP], 0.25, -0.5);
  patch(end, [wide - 0.8, wide], [TERRACE, 18.9], 0.24);
  ends(end, [wide - 0.8, wide], [TERRACE, 18.9], 0.24, -0.4);

  for (const [i, storey] of (
    [
      [TERRACE, 15.9],
      [15.9, 18.9],
    ] as const
  ).entries()) {
    rooms(end, [0, wide - 0.8], storey, {
      back: 0.4,
      seed: 101 + i,
      wide: 3.1,
    });
    panes(end, glass, [0, wide - 0.8], storey, {
      pane: 1.55,
      rise: 3.3,
      v: -0.35,
    });
  }

  // Blades of metal across the windows, open to the east, that shut out the
  // street: from the north they're one stepped wall.
  for (let i = 0; i < 5; i++) {
    const u = wide - 3.4 - i * 3.1;
    const blade = end.place(u, -0.3);
    const tip = end.place(u - 2.2, 1.5);
    board(b, blade, tip, [TERRACE + 0.1, 18.6], 0.28);
  }

  const quay = between(b, [s0, t1], [s1, t1]);
  rooms(quay, [0, quay.length], [TERRACE, 18.9], { back: 0.5, seed: 107 });
  panes(quay, glass, [0, quay.length], [TERRACE, 18.9], { rise: 3.6, v: -0.4 });
  b.use(BROWN);
  quay.block([0, quay.length], [18.9, TOP], 0.02, -0.5);
  quay.block([quay.length - 0.5, quay.length], [TERRACE, 18.9], 0.02, -0.5);
  b.use(TIMBER);

  for (let i = 0; i < 5; i++)
    quay.block([0.8 + i * 1.4, 1.05 + i * 1.4], [TERRACE, 18.9], 0.3, -0.35);

  b.use(SLATE);
  sheet(b, rect(NORTH.s, NORTH.t), TOP, "up");
  b.use(BROWN);
  patch(between(b, [s0, t0], [s0, t1]), [0, t1 - t0], [ROOF, TOP], 0);
}

function onRoof(b: ModelBuilder) {
  b.use(0xb0b0b0);
  block(b, rect([52, 69], [6.5, 17.3]), [ROOF, 23]);

  b.use(0x9a9a9a);
  block(b, rect([48, 52], [9.4, 10.3]), [ROOF, 21.2]);
  block(b, rect([47, 52], [11.6, 12.4]), [ROOF, 21.2]);

  b.use(0x6e6e6e);
  sheet(b, rect([70.2, 84], [6.5, 17]), ROOF + 0.03, "up");

  for (const s of [73.6, 78.6]) {
    b.use(0x5c5c5c);
    block(b, rect([s, s + 3.4], [9, 14.4]), [ROOF, 22.2]);
    b.use(0x424242);

    for (let i = 0; i < 8; i++) {
      const [x, z] = spot([
        s + (i % 2 ? 2.5 : 0.9),
        9.7 + Math.floor(i / 2) * 1.32,
      ]);

      sheet(
        b,
        Array.from({ length: 6 }, (_, k): Place => [
          x + Math.cos((k * Math.PI) / 3) * 0.55,
          z + Math.sin((k * Math.PI) / 3) * 0.55,
        ]),
        22.22,
        "up"
      );
    }
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  glassBox(b, glass);
  underBox(b, glass);
  podium(b, glass);
  groundFloor(b, glass);
  northBox(b, glass);
  onRoof(b);

  return { solid: b.build(), glass: glass.build() };
}

export const waterloo10: Civic = {
  id: "waterloo-10",
  name: "10 Waterloo Quay",
  osm: 374880157,
  site: [1749052.2, 5428481.5, 2],
  instead: "building",
  create,
};

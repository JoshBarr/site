import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { windows } from "./terraceParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Aurora Centre at 56 The Terrace: a slab of offices with its narrow end to
// the street, in a dark metal frame that hangs out over a glass podium. The
// ends are bands of glass between deep ledges, and the long sides a grid of
// columns and sunshades. A lower wing of glass runs beside it up Aurora
// Terrace, with thin tan fins scattered over its floors. They're fronts on the
// council's block.
//
// Off three photos by Panamitsu on Wikimedia Commons (2026), from both ends of
// the street front. The bays, the floors, the side to the car park, the back
// and the machinery on the roof are off the council's photos of 2022.
//
// Guessed: where each fin is, though there are about as many as in life, the
// shops, and the foot of the back. The names of who's there are left off.

const FRAME = 0x565656;
const LEDGE = 0x484848;
const SHADE = 0x6c6c6c;
const COLUMN = 0x585858;
const DARK = 0x444444;
const TAN = 0x949494;
const STEEL = 0x505050;
const RAIL = 0x8a8a8a;
const SCREEN = 0x6e6e6e;

/** `a` m to the street side of the middle, and `c` m to the north. */
const at = (a: number, c: number): Place => [
  a * 0.9877 + c * 0.1561,
  a * 0.1561 - c * 0.9877,
];

/** How far the tower's sides are from the site's middle. */
const [EAST, NORTH, WEST, SOUTH] = [27, 9.82, -51.2, -8];

/** The wing's end to the street, its end up the hill, and its long side. */
const [WING, HILL, SIDE] = [23.95, -32.15, -20.35];

/** The podium's front, and its side to the car park. */
const [PODIUM, YARD] = [28.85, 18.8];

const TOP = 47.6;
const STOREY = 3.12;

/** How wide the plain panel at each end of a long side is, and a bay. */
const [PLAIN, BAY] = [3.45, 5.46];

/** The top of each floor's ledge on the long sides. */
const LEDGES = Array.from({ length: 15 }, (_, k) => 45.45 - k * STOREY);

/** A long side: a sheet of glass to a bay, behind sunshades and columns. */
function long(
  e: Elevation,
  glass: PaneBuilder,
  low: number,
  foot: Span,
  open: (u: number, y: number) => boolean
) {
  const { b } = e;
  b.use(DARK);
  patch(e, [0, e.length], [low, TOP], 0.03);

  const bays = Array.from({ length: 13 }, (_, i): Span => [
    PLAIN + i * BAY,
    PLAIN + (i + 1) * BAY,
  ]);

  windows(
    e,
    glass,
    bays.flatMap(([l, r]) =>
      LEDGES.filter((y) => open((l + r) / 2, y)).map((y): Opening => ({
        u: [l + 0.25, r - 0.25],
        y: [y, y + 1.45],
      }))
    ),
    { v: 0.1, across: 1, lit: 0.36 }
  );

  for (const y of LEDGES) {
    const seen = bays.filter(([l, r]) => open((l + r) / 2, y));

    if (!seen.length) continue;
    b.use(SHADE);
    e.moulding(
      [seen[0][0], seen[seen.length - 1][1]],
      [
        [0.03, y - 1.68],
        [0.3, y - 1.6],
        [0.3, y - 0.2],
        [0.62, y - 0.2],
        [0.62, y - 0.05],
        [0.03, y],
      ],
      false
    );
  }

  b.use(COLUMN);

  for (let i = 0; i <= 13; i++)
    e.block(around(PLAIN + i * BAY, 0.26), [low, TOP - 0.4], 0.5, 0, "upright");

  // The plain panels at its ends hang down as low as the frame on the street.
  b.use(FRAME);
  e.block([-0.6, PLAIN - 0.2], [Math.min(low, foot[0]), TOP], 0.5, 0);
  e.block(
    [e.length - PLAIN + 0.35, e.length + 0.6],
    [Math.min(low, foot[1]), TOP],
    0.5,
    0
  );
  e.block([0, e.length], [TOP - 0.55, TOP + 0.12], 0.55, -0.3);
}

/** An end of the slab: bands of glass and deep ledges, in a square frame. */
function end(e: Elevation, glass: PaneBuilder, low: number) {
  const { b } = e;
  const [l, r] = [0.7, e.length - 0.7];

  const ledges = Array.from({ length: 16 }, (_, k) => 45.2 - k * 3.13).filter(
    (y) => y > low + 1.4
  );

  b.use(DARK);
  patch(e, [0, e.length], [low, TOP], 0.03);
  windows(
    e,
    glass,
    [...ledges, low + 1.35].flatMap((y) =>
      [0, 1].map((i): Opening => {
        const wide = (r - l) / 2;

        return {
          u: [l + i * wide, l + (i + 1) * wide],
          y: [y, Math.min(y + 2.05, TOP - 0.5)],
        };
      })
    ),
    { v: 0.1, across: 6, lit: 0.42 }
  );
  b.use(LEDGE);

  for (const y of ledges) bar(e, [l, r], [y - 1.08, y], 0.55, 0.03);

  b.use(FRAME);

  for (const u of [
    [0, l],
    [r, e.length],
  ] satisfies Span[])
    e.block(u, [low, TOP], 0.72, 0, "upright");

  e.block([0, e.length], [TOP - 0.5, TOP + 0.12], 0.72, -0.3);
  e.block([0, e.length], [low, low + 1.3], 0.72, 0);
}

/** The wing's long side: seven floors of glass, and fins dealt out over them. */
function wing(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const long = WING - HILL;
  const floors = Array.from({ length: 7 }, (_, k) => 18.6 - k * 3.1);
  b.use(DARK);
  patch(e, [0, long], [-3.1, 18.6], 0.03);

  floors.forEach((top, k) => {
    const sheets = 8;
    const wide = long / sheets;

    windows(
      e,
      glass,
      Array.from({ length: sheets }, (_, i): Opening => ({
        u: [i * wide, (i + 1) * wide],
        y: [top - 2.95, top],
      })),
      { v: 0.1, across: 5, lit: 0.4 }
    );

    if (k > 5) return;
    b.use(TAN);

    for (let i = 0; i < 22; i++) {
      const u = ((i + 0.15 + 0.7 * roll(k * 53 + i * 7)) * long) / 22;
      e.block([u, u + 0.24], [top - 2.98, top - 0.05], 0.38, 0.05, "upright");
    }
  });

  b.use(RAIL);

  for (const top of floors) patch(e, [0, long], [top - 0.05, top + 0.03], 0.1);
}

/** The podium's side up the hill: tan panels, slots, and a café's window. */
function slope(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const from = 27;
  b.use(DARK);
  patch(e, [0, e.length], [-13.4, -3.1], 0.04);
  b.use(TAN);
  patch(e, [from, e.length], [-6.4, -3], 0.09);
  b.use(DARK);

  for (let u = from + 1.3; u < e.length; u += 1.42)
    patch(e, around(u, 0.018), [-6.4, -3], 0.1);

  windows(
    e,
    glass,
    [31, 36.8, 42.5, 48.2, 53.8].map((u): Opening => ({
      u: [u, u + 0.85],
      y: [-6.4, -3],
    })),
    { v: 0.17, across: 1, lit: 0.5 }
  );

  // Its foot is as high as the street there.
  windows(
    e,
    glass,
    [{ u: [e.length - 7.4, e.length - 0.3], y: [-11.3, -7.3] }],
    {
      v: 0.12,
      across: 4,
      lit: 1,
      glow: 0xa0,
      behind: 0x50,
    }
  );
}

/** The front on The Terrace: glass and thin fins, over shops. */
function podium(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const sheets = 7;
  const wide = e.length / sheets;
  b.use(DARK);
  patch(e, [0, e.length], [-13.4, -2.9], 0.03);

  windows(
    e,
    glass,
    Array.from({ length: sheets }, (_, i): Opening => ({
      u: [i * wide, (i + 1) * wide],
      y: [-6.5, -3.05],
    })),
    { v: 0.11, across: 4, lit: 0.8, glow: 0x78 }
  );
  windows(
    e,
    glass,
    Array.from({ length: sheets }, (_, i): Opening => ({
      u: [i * wide + 0.35, (i + 1) * wide - 0.35],
      y: [-12.1, -7.7],
    })),
    { v: 0.1, across: 4, lit: 1, glow: 0x98, behind: 0x48 }
  );
  b.use(STEEL);

  for (let i = 0; i <= sheets * 4; i++)
    e.block(
      around(Math.min(Math.max((i * wide) / 4, 0.05), e.length - 0.05), 0.035),
      [-6.6, -2.95],
      0.26,
      0.03,
      "upright"
    );

  b.use(COLUMN);

  for (let i = 0; i <= sheets; i++)
    e.block(
      around(Math.min(Math.max(i * wide, 0.3), e.length - 0.3), 0.3),
      [-13.4, -7.6],
      0.3,
      0,
      "upright"
    );

  b.use(RAIL);
  e.block([0, e.length], [-2.98, -2.8], 0.3, -0.2);

  // A glass canopy over the pavement, on steel arms.
  b.use(0x747474);
  const [near, far] = [0.3, 2.9];

  for (const [y, up] of [
    [-6.98, 1],
    [-7.06, -1],
  ])
    e.face(
      [
        [0.4, y, near],
        [e.length - 1, y, near],
        [e.length - 1, y - 0.12, far],
        [0.4, y - 0.12, far],
      ],
      [0, up, 0]
    );

  b.use(STEEL);
  bar(e, [0.4, e.length - 1], [-7.3, -7.08], far + 0.05, far - 0.05);

  for (let i = 0; i <= 14; i++) {
    const u = 0.5 + (i * (e.length - 1.6)) / 14;
    e.block([u - 0.04, u + 0.04], [-7, -6.72], far - 0.2, 0.1);
  }

  b.use(0x808080, 0xf0f0f0);

  for (let i = 1; i < 14; i += 2) {
    const u = 0.5 + (i * (e.length - 1.6)) / 14;
    e.face(
      [
        [u - 0.5, -7.1, 1.4],
        [u + 0.5, -7.1, 1.4],
        [u + 0.5, -7.1, 1.55],
        [u - 0.5, -7.1, 1.55],
      ],
      [0, -1, 0]
    );
  }

  // The centre's own sign, hung square to the street so both ways can read it.
  for (const [p, q] of [
    [0.6, 2.6],
    [2.6, 0.6],
  ]) {
    const board = new Elevation(b, e.place(17.2, p), e.place(17.2, q));
    b.use(0xb8b8b8);
    board.block([0, 2], [-7.95, -7.5], 0.05);
    b.use(0x4a4a4a);
    board.letters("THE AURORA CENTRE", [1, -7.78, 0.055], 0.13, {
      flat: true,
      depth: 0.01,
    });
  }
}

/** A room of machinery on the roof, in a screen of thin uprights. */
function plant(
  b: ModelBuilder,
  [west, east]: Span,
  [south, north]: Span,
  [low, high]: Span
) {
  const line = [
    at(west, south),
    at(east, south),
    at(east, north),
    at(west, north),
    at(west, south),
  ];

  for (let i = 1; i < line.length; i++) {
    const e = new Elevation(b, line[i - 1], line[i]);
    b.use(SCREEN);
    patch(e, [0, e.length], [low, high], 0.1);
    b.use(RAIL);
    e.row([0, e.length], [low + 0.2, high - 0.1], 0.14, 1.36, 0.1);

    for (const y of [low + 0.3, (low + high) / 2, high - 0.15])
      patch(e, [0, e.length], [y, y + 0.14], 0.15);
    bar(e, [-0.1, e.length + 0.1], [high - 0.05, high + 0.1], 0.2, -0.1);
  }
}

export const auroraCentre: Civic = {
  id: "aurora-centre",
  name: "The Aurora Centre",
  osm: 133129638,
  site: [1748624.3, 5428536.6, 25.8],
  gone: [
    // The canopy, which the council has as a slab.
    {
      outline: [at(28.2, -21.5), at(34.5, -21.5), at(34.5, 17), at(28.2, 17)],
      high: -5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const wall = (p: Span, q: Span) =>
      new Elevation(b, at(p[0], p[1]), at(q[0], q[1]));

    end(wall([EAST, SOUTH], [EAST, NORTH]), glass, -3.2);
    end(wall([WEST, NORTH], [WEST, SOUTH]), glass, 1.3);
    long(
      wall([EAST, NORTH], [WEST, NORTH]),
      glass,
      -0.3,
      [-3.2, 0],
      () => true
    );
    long(
      wall([WEST, SOUTH], [EAST, SOUTH]),
      glass,
      0.5,
      [0.5, -3.2],
      (u, y) => y > 20 || u < HILL - WEST
    );

    const hillside = wall([HILL, SIDE], [PODIUM, SIDE]);
    wing(hillside, glass);
    slope(hillside, glass);

    const street = wall([WING, SIDE], [WING, SOUTH - 0.55]);
    const top = wall([HILL, SOUTH], [HILL, SIDE]);

    for (const [e, low, floors] of [
      [street, -3.05, 7],
      [top, 0, 6],
    ] satisfies [Elevation, number, number][]) {
      b.use(DARK);
      patch(e, [0, e.length], [low, 18.6], 0.03);
      const half = e.length / 2;
      windows(
        e,
        glass,
        Array.from({ length: floors }, (_, k) => 18.6 - k * 3.1).flatMap((y) =>
          [0, 1].map((i): Opening => ({
            u: [i * half, (i + 1) * half],
            y: [y - 3.02, y],
          }))
        ),
        { v: 0.1, across: 6, lit: 0.4 }
      );
    }

    // The wing's roof, out over its glass.
    b.use(LEDGE);
    course(
      b,
      [at(HILL, SIDE), at(WING, SIDE), at(WING, SOUTH - 0.55)],
      [
        [0, 18.62],
        [1.1, 18.85],
        [1.1, 19.45],
        [-0.4, 19.65],
      ]
    );

    podium(wall([PODIUM, SIDE], [PODIUM, YARD]), glass);

    // The podium's side to the car park, dark metal with slots cut in it, and
    // a floor of glass on top that's set back from the street.
    const yard = wall([PODIUM, YARD], [1.65, YARD]);
    const over = wall([24.5, NORTH + 0.6], [24.5, YARD]);
    b.use(FRAME);
    patch(yard, [0, yard.length], [-13.2, -2.9], 0.05);
    patch(yard, [4.35, yard.length], [-2.9, 0.45], 0.05);
    patch(over, [0, over.length], [-3, 0.45], 0.05);
    windows(
      yard,
      glass,
      [1.4, 3.1, 7.6, 9.5, 13.6, 17.2, 19].map((u): Opening => ({
        u: [u, u + 0.75],
        y: [-6.4, -3.2],
      })),
      { v: 0.12, across: 1, lit: 0.5 }
    );
    windows(yard, glass, [{ u: [5.4, 13.2], y: [-2.7, 0.1] }], {
      v: 0.12,
      across: 6,
      lit: 1,
      glow: 0x70,
    });
    windows(over, glass, [{ u: [0.3, over.length - 0.3], y: [-2.7, 0.1] }], {
      v: 0.12,
      across: 6,
      lit: 1,
      glow: 0x70,
    });
    b.use(RAIL);
    bar(yard, [4.35, yard.length], [0.25, 0.55], 0.25, -0.2);
    bar(over, [0, over.length + 0.25], [0.25, 0.55], 0.25, -0.2);
    b.use(DARK);
    patch(yard, [0, yard.length], [-13.2, -7], 0.07);

    // The floor set back over the slab, and the machinery over that.
    for (const [e, sheets] of [
      [wall([24.95, 7.2], [-36.5, 7.2]), 11],
      [wall([WEST + 14.5, SOUTH + 0.8], [24.3, SOUTH + 0.8]), 11],
      [wall([24.95, -6.4], [24.95, 7]), 2],
    ] satisfies [Elevation, number][]) {
      const wide = e.length / sheets;
      b.use(COLUMN);
      patch(e, [0, e.length], [47.6, 50.35], 0.3);
      windows(
        e,
        glass,
        Array.from({ length: sheets }, (_, i): Opening => ({
          u: [i * wide + 0.15, (i + 1) * wide - 0.15],
          y: [48.3, 49.95],
        })),
        { v: 0.36, across: 2, lit: 0.3 }
      );
      b.use(RAIL);
      bar(e, [0, e.length], [50.2, 50.45], 0.6, 0);
    }

    plant(b, [-4.25, 12.9], [-8.05, 0.75], [50.4, 56.9]);
    plant(b, [-37.4, -25.3], [-8.05, -0.1], [50.4, 54]);

    return { solid: b.build(), glass: glass.build() };
  },
};

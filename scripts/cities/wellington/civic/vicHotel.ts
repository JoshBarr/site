import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { bars, footway, fronts, strut } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// The former Vic Private Hotel, 154 to 156 Cuba Street (1935), flats over
// shops now: four bays between fluted piers that run up past a stepped
// parapet, zigzags over the windows, thin iron balconies, and "The Vic" over a
// fan of blades in the middle.
//
// The council's block is behind it. The front is off Heritage New Zealand's
// two photos of it and Ewan Munro's of its parapet, all from before its last
// repaint, which is off Tom Ackroyd's of the street (2023): off-white, its
// trims dark. The sizes, and the back's windows, are from the council's aerial
// photos (2022).
//
// Guessed: the shops, which have changed hands since the photos, and so have
// plain boards; and how far out the balconies are.

const WALL = 0xb4b4b4;
const PALE = 0xc4c4c4;
const TRIM = 0x484848;
const GREY = 0x6a6a6a;
const SASH = 0xb8b8b8;
const DARK = 0x444444;

/** The block's own wall goes on past the front's right end. */
const LINE: Place[] = [
  [3.39, 8.54],
  [8.42, -3.2],
];

const PIERS = [0.24, 3.32, 6.4, 9.48, 12.53];
const MIDDLE = PIERS[2];

const VERANDAH: Span = [3, 3.55];
const REACH = 2.8;

const LOW: Span = [5.15, 6.8];
const HIGH: Span = [7.95, 9.6];
const FLOOR = 7.32;

const ground = (u: number) => -0.1 - u * 0.024;

/** A window's middle and its two sides, with small panes along the top. */
function lights(
  wall: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [low, high] }: Opening,
  seed: number
) {
  const { b } = wall;
  const v = -0.2;
  const near = v + 0.03;
  const rail = low + (high - low) * 0.72;
  const [p, q] = [l + 0.52, r - 0.52];

  for (const [i, u] of (
    [
      [l, p],
      [p, q],
      [q, r],
    ] satisfies Span[]
  ).entries())
    wall.glaze(
      glass,
      { u, y: [low, high] },
      {
        v,
        across: 1,
        lit: 0.5,
        glow: 0x80,
        seed: seed + (i === 1 ? 0 : 1),
      }
    );

  // Curtains, drawn back.
  b.use(0x8a8a8a, 0x2c2c2c);

  for (const [i, u] of (
    [
      [l + 0.05, l + 0.3],
      [r - 0.4, r - 0.05],
    ] satisfies Span[]
  ).entries())
    if ((seed + i) % 3) patch(wall, u, [low, rail], v - 0.04);

  b.use(SASH);

  for (const u of [l + 0.035, p, q, r - 0.035])
    patch(wall, around(u, 0.04), [low, high], near);

  for (const y of [low + 0.05, rail, high - 0.035])
    patch(wall, [l, r], around(y, 0.04), near + 0.004);
  patch(wall, around((p + q) / 2, 0.02), [low, rail], near);

  for (const [from, to, n] of [
    [l, p, 3],
    [p, q, 6],
    [q, r, 3],
  ])
    for (let i = 1; i < n; i++)
      patch(
        wall,
        around(from + ((to - from) * i) / n, 0.012),
        [rail, high],
        near
      );
}

/** The zigzag over each bay, pale on dark. */
function zigzag(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [low, high]: Span = [9.72, 10.02];
  b.use(GREY);
  patch(wall, [l, r], [low, high], 0.02);
  b.use(PALE);
  wall.block([l, r], [high - 0.02, high + 0.06], 0.06);
  const n = 16;

  const at = (i: number): Span => [
    l + ((r - l) * i) / n,
    i % 2 ? high - 0.1 : low + 0.03,
  ];

  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i), at(i + 1)];
    sheet(wall, [p, q, [q[0], q[1] + 0.1], [p[0], p[1] + 0.1]], 0.05);
  }
}

function balcony(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const out = 0.82;
  b.use(WALL);
  wall.block([l, r], [FLOOR - 0.14, FLOOR], out);
  b.use(GREY);
  bars(wall, [l + 0.03, r - 0.03], [FLOOR + 0.06, FLOOR + 1.02], out - 0.04, {
    every: 0.13,
    wide: 0.02,
    rail: 0.045,
  });

  for (const u of [l + 0.03, r - 0.06]) {
    wall.block([u, u + 0.03], [FLOOR + 1, FLOOR + 1.045], out - 0.04, 0);
    wall.block([u, u + 0.03], [FLOOR + 0.04, FLOOR + 0.08], out - 0.04, 0);

    for (const v of [0.2, 0.4, 0.6])
      wall.block(
        [u, u + 0.02],
        [FLOOR + 0.06, FLOOR + 1],
        v + 0.02,
        v,
        "upright"
      );
  }
}

/** A pier: its fluted face, the dark strip down it and the arrows below. */
function pier(wall: Elevation, u: number, middle: boolean) {
  const { b } = wall;
  const top = middle ? 10.25 : 11.95;
  b.use(PALE);
  wall.block(around(u, 0.24), [VERANDAH[0], top], 0.14, -0.3);
  wall.block(
    around(u, 0.12),
    [VERANDAH[0], top + (middle ? 0 : 0.2)],
    0.22,
    -0.3
  );
  b.use(0x969696);

  for (const side of [-1, 1])
    patch(wall, around(u + side * 0.18, 0.02), [3.6, top - 0.1], 0.146);

  b.use(TRIM);
  wall.block(
    around(u, 0.075),
    middle ? [9.8, 10.3] : [9.8, 12.24],
    0.26,
    middle ? 0.22 : -0.26
  );

  for (const y of [9.4, 8.92, 8.5])
    wall.shape(
      [
        [u - 0.09, y + 0.12],
        [u, y + 0.05],
        [u + 0.09, y + 0.12],
        [u + 0.09, y - 0.05],
        [u, y - 0.13],
        [u - 0.09, y - 0.05],
      ],
      0.26,
      0.22
    );
}

/** The parapet's ribs, its raised middle and the name over the fan. */
function parapet(wall: Elevation) {
  const { b, length } = wall;
  const [p, q] = [PIERS[1], PIERS[3]];
  const raised: Span = [MIDDLE - 0.95, MIDDLE + 0.95];
  b.use(WALL);

  for (const [u, top] of [
    [[0, p], 11.42],
    [[q, length], 11.42],
    [[p, raised[0]], 11.7],
    [[raised[1], q], 11.7],
    [raised, 12.08],
  ] as const)
    wall.block(u, [9.6, top], 0, -0.3);

  const ribs = [
    ...[0, 3].flatMap((i) =>
      [0.33, 0.76].map((k) => [PIERS[i] + (PIERS[i + 1] - PIERS[i]) * k, 11.58])
    ),
    [p + 1.02, 11.86],
    [q - 1.02, 11.86],
  ];

  for (const [u, top] of ribs) {
    wall.block(around(u, 0.09), [10.12, top], 0.07, -0.34);
    wall.block(around(u, 0.045), [10.12, top + 0.06], 0.1, -0.34);
  }

  for (const u of raised) {
    wall.block(around(u, 0.1), [11.62, 12.24], 0.1, -0.36);
    b.use(TRIM);
    wall.block(around(u, 0.035), [11.56, 12.28], 0.13, 0.1);
    b.use(WALL);
  }

  wall.block(around(MIDDLE, 0.16), [11.72, 12.4], 0.1, -0.36);
  b.use(TRIM);
  wall.block(around(MIDDLE, 0.07), [11.6, 12.5], 0.16, -0.38);

  // The name, and the fan of blades it stands on.
  b.use(0x565656);
  wall.letters("THE", [MIDDLE - 0.56, 11.06, 0.02], 0.4, {
    depth: 0.04,
    weight: 0.13,
    flat: true,
  });
  wall.letters("VIC", [MIDDLE + 0.6, 11.06, 0.02], 0.4, {
    depth: 0.04,
    weight: 0.13,
    flat: true,
  });

  for (const side of [-1, 1])
    for (const k of [0, 0.07])
      patch(
        wall,
        around(MIDDLE + side * (1.16 + k), 0.015),
        [11.36, 11.46],
        0.03
      );

  for (const side of [-1, 1]) {
    const blade = (points: Span[], tone: number, v: number) => {
      b.use(tone);
      wall.shape(
        points.map(([u, y]): Span => [MIDDLE + side * u, y]),
        v
      );
    };

    blade(
      [
        [0.3, 10.2],
        [1.42, 10.8],
        [0.98, 10.8],
        [0.24, 10.32],
      ],
      0x545454,
      0.07
    );

    for (const [i, near] of [0.66, 0.44, 0.22].entries())
      blade(
        [
          [0.1, 10.24],
          [0.2 - i * 0.04, 10.24],
          [near + 0.23, 10.84],
          [near + 0.03, 10.88],
        ],
        i % 2 ? PALE : 0x9a9a9a,
        0.1 + i * 0.02
      );
  }

  b.use(TRIM);
  wall.shape(
    [
      [MIDDLE - 0.1, 10.24],
      [MIDDLE + 0.1, 10.24],
      [MIDDLE + 0.24, 10.92],
      [MIDDLE - 0.24, 10.92],
    ],
    0.27
  );
}

function verandah(wall: Elevation) {
  const { b, length } = wall;
  const [low, high] = VERANDAH;
  b.use(0x585858);
  wall.block([0.02, length - 0.02], [low + 0.06, high - 0.05], REACH);
  b.use(DARK);
  wall.block([0, length], [low, high], REACH + 0.06, REACH);

  for (const u of [
    [0, 0.05],
    [length - 0.05, length],
  ] satisfies Span[])
    wall.block(u, [low, high], REACH, 0);
  b.use(0x747474);
  patch(wall, [0.15, 3.4], [low + 0.08, high - 0.08], REACH + 0.066);
  b.use(0x5e5e5e);

  for (const u of [0.3, 3.32, 6.4, 9.48, 12.4])
    strut(wall, [u, 4.7, 0.16], [u, high, REACH - 0.3], 0.022);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;

  const bays = PIERS.slice(1).map((to, i): Span => [
    PIERS[i] + 0.24,
    to - 0.24,
  ]);

  const holes = bays.flatMap(([l, r]) =>
    [LOW, HIGH].map((y): Opening => ({ u: [l + 0.13, r - 0.13], y }))
  );

  b.use(WALL);
  wall.skin([0, length], [VERANDAH[0], 9.62], 0, holes, -0.24);

  for (const [i, hole] of holes.entries()) {
    lights(wall, glass, hole, i * 5 + 3);
    b.use(PALE);
    wall.block(
      [hole.u[0] - 0.06, hole.u[1] + 0.06],
      [hole.y[0] - 0.1, hole.y[0]],
      0.08,
      -0.2
    );
  }

  for (const [i, bay] of bays.entries()) {
    zigzag(wall, bay);
    balcony(wall, [bay[0] - (i ? 0.02 : 0), bay[1] + 0.02]);
  }

  for (const [i, u] of PIERS.entries()) pier(wall, u, i === 2);

  parapet(wall);
  verandah(wall);
  returns(wall, WALL, [-1.6, 11.42]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.5, 2.9], across: 2, over: 3 },
      { u: [3.15, 4.15], door: true, across: 1, over: 1 },
      { u: [4.5, 7], across: 2, over: 2 },
      { u: [7.2, 8.7], door: true, over: 1 },
      { u: [8.9, 11.2], across: 2, over: 2 },
      { u: [11.5, 12.4], dark: true },
    ],
    {
      foot: ground,
      top: 2.7,
      up: VERANDAH[0] + 0.1,
      line: 2.15,
      tone: 0x6a6a6a,
      frame: 0x4a4a4a,
      seed: 151,
    }
  );
  lamps(wall, [0.4, length - 0.4], VERANDAH[0] + 0.06, 1.4, 2.8);

  const back = new Elevation(b, [-1.7, -8.2], [-7.1, 4]);
  plainWindows(
    back,
    glass,
    [
      { u: [0.95, 2.55], y: [8.45, 9.9] },
      { u: [0.95, 2.55], y: [5.4, 6.7] },
      { u: [3.95, 5], y: [8.45, 9.9] },
      { u: [8.5, 9.4], y: [8.45, 9.9] },
      { u: [8.5, 9.4], y: [5.4, 6.7] },
      { u: [10.4, 11.9], y: [8.45, 9.9] },
      { u: [10.4, 11.9], y: [5.4, 6.7] },
    ],
    { paint: SASH, sill: WALL, grid: [3, 2], meet: 0 }
  );
  b.use(DARK);
  patch(back, [5.5, 7.4], [7.7, 9.8], 0.03);
  patch(back, [5.5, 7.4], [5, 6.7], 0.03);

  return { solid: b.build(), glass: glass.build() };
}

export const vicHotel: Civic = {
  id: "vic-hotel",
  name: "The Vic Private Hotel",
  osm: 640473153,
  site: [1748628.1, 5427083.2, 11.8],
  gone: [{ outline: footway([LINE[0], [9, -4.3]], 3.4), high: 4.3 }],
  create,
};

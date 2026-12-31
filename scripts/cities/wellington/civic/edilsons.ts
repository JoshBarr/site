import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, posts, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Edilson's Building, 171 Cuba Street (1928), with the music venue San Fran
// upstairs and its balcony over the whole of the footpath: cream plaster, a
// plain parapet with the building's name on it, and the balcony's front solid,
// with a row of small windows and stubby ribbons under them.
//
// The council's block is behind it, with its roofs, less the balcony. The
// front is off Heritage New Zealand's photo of it, the city council's by
// Charles Collins on AudioCulture (2014), and Tom Ackroyd's two of the street
// in 2023 and 2024, for the balcony's ends. The sizes are from the council's
// aerial photos (2022).
//
// Guessed: the shops, which have changed hands since those photos, and how
// far down the windows go behind the balcony. The shops' boards are plain.

const CREAM = 0xa6a6a6;
const EDGE = 0xb0b0b0;
const RIBBON = 0x828282;
const DARK = 0x444444;
const CAP = 0x4e4e4e;

const LINE: Place[] = [
  [-11.25, -12.42],
  [-16.83, -0.4],
];

/** The balcony: under it, its floor and its rail, and how far out it is. */
const UNDER = 3.02;
const FLOOR = 4.85;
const RAIL = 5.95;
const OUT = 2.75;

/** The parapet's wings and its middle. */
const WING = 8.8;
const TOP = 9.72;
const MIDDLE: Span = [0.9, 12.3];

const ground = (u: number) => -0.8 + u * 0.03;

function parapet(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const main: Opening[] = [
    { u: [1.8, 3.6], y: [5.4, 7.7] },
    { u: [4.1, 5.2], y: [5.4, 7.7] },
    { u: [5.8, 7.4], y: [FLOOR, 7.7] },
    { u: [7.9, 9], y: [5.4, 7.7] },
    { u: [9.6, 11.3], y: [5.4, 7.7] },
  ];

  const wings: Opening[] = [
    { u: [0.22, 0.7], y: [5.4, 7.4] },
    { u: [length - 0.75, length - 0.27], y: [5.4, 7.4] },
  ];

  b.use(CREAM);
  wall.skin([0, MIDDLE[0]], [UNDER, WING], 0, wings.slice(0, 1), -0.24);
  wall.skin([MIDDLE[1], length], [UNDER, WING], 0, wings.slice(1), -0.24);
  wall.skin(MIDDLE, [UNDER, TOP], 0.12, main, -0.24);

  for (const [i, hole] of [...main, ...wings].entries())
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: DARK,
      meet: 0.74,
      across: i > 4 ? 1 : i === 2 ? 2 : i % 4 ? 2 : 3,
      lit: 0.9,
      glow: 0x70,
      frame: 0.08,
    });

  // The sides of the middle, the back of it, and its dark-capped cornice.
  b.use(CREAM);

  for (const [u, side] of [
    [MIDDLE[0], -1],
    [MIDDLE[1], 1],
  ])
    wall.face(
      [
        [u, UNDER, 0],
        [u, UNDER, 0.12],
        [u, TOP, 0.12],
        [u, TOP, -0.7],
        [u, WING, -0.7],
      ],
      [side, 0, 0]
    );
  wall.face(
    [
      [MIDDLE[0], WING - 0.5, -0.7],
      [MIDDLE[1], WING - 0.5, -0.7],
      [MIDDLE[1], TOP, -0.7],
      [MIDDLE[0], TOP, -0.7],
    ],
    [0, 0, -1]
  );
  b.use(EDGE);
  wall.moulding(
    [MIDDLE[0] - 0.3, MIDDLE[1] + 0.3],
    [
      [0.12, TOP - 0.36],
      [0.2, TOP - 0.3],
      [0.24, TOP - 0.16],
      [0.46, TOP - 0.02],
      [0.46, TOP + 0.06],
    ]
  );
  b.use(CAP);
  wall.block(
    [MIDDLE[0] - 0.34, MIDDLE[1] + 0.34],
    [TOP + 0.06, TOP + 0.14],
    0.5,
    -0.74
  );

  for (const u of [
    [-0.02, MIDDLE[0]],
    [MIDDLE[1], length + 0.02],
  ] satisfies Span[]) {
    b.use(EDGE);
    wall.block(u, [WING - 0.16, WING], 0.2, -0.3);
    b.use(CAP);
    wall.block(u, [WING, WING + 0.07], 0.24, -0.34);
  }

  // The ledges over the windows, the name, and what's either side of it.
  b.use(EDGE);
  wall.block(MIDDLE, [7.9, 7.99], 0.17, 0.12);
  wall.block([3.8, 9.4], [8.98, 9.05], 0.16, 0.12);
  b.use(0x7a7a7a);
  wall.letters("EDILSON'S BUILDING", [6.6, 8.38, 0.132], 0.34, {
    weight: 0.13,
    depth: 0.02,
    flat: true,
  });

  for (const l of [1.35, 9.95]) {
    b.use(RIBBON);
    patch(wall, [l, l + 1.95], [8.42, 8.7], 0.128);
    b.use(0x686868);
    wall.row([l + 0.05, l + 1.9], [8.46, 8.66], 0.134, 0.18, 0.06);
  }

  for (const u of [0.46, length - 0.51]) {
    b.use(EDGE);
    wall.disc(u, 7.72, 0.24, 0.06, { sides: 8, back: 0 });
    b.use(RIBBON);
    wall.disc(u, 7.72, 0.13, 0.07, { sides: 8 });
    patch(wall, around(u, 0.26), [8.12, 8.4], 0.014);
  }
}

/** The balcony's own three walls, and what's on them. */
function balcony(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0.02, length - 0.02];
  b.use(CREAM);
  wall.block(all, [UNDER, FLOOR], OUT);
  wall.block(all, [FLOOR, RAIL - 0.05], OUT, OUT - 0.16, "upright");

  for (const u of [
    [0.02, 0.18],
    [length - 0.18, length - 0.02],
  ] satisfies Span[])
    wall.block(u, [FLOOR, RAIL - 0.05], OUT - 0.16, 0, "upright");
  // Inside it, its front from behind and its floor.
  b.use(0x808080);
  wall.face(
    [
      [0.18, FLOOR, OUT - 0.16],
      [length - 0.18, FLOOR, OUT - 0.16],
      [length - 0.18, RAIL, OUT - 0.16],
      [0.18, RAIL, OUT - 0.16],
    ],
    [0, 0, -1]
  );
  b.use(0x5a5a5a);
  wall.face(
    [
      [0.18, FLOOR + 0.01, 0],
      [length - 0.18, FLOOR + 0.01, 0],
      [length - 0.18, FLOOR + 0.01, OUT - 0.16],
      [0.18, FLOOR + 0.01, OUT - 0.16],
    ],
    [0, 1, 0]
  );

  b.use(DARK);
  wall.block(
    [-0.03, length + 0.03],
    [RAIL - 0.05, RAIL + 0.05],
    OUT + 0.05,
    OUT - 0.22
  );

  for (const u of [
    [-0.03, 0.24],
    [length - 0.24, length + 0.03],
  ] satisfies Span[])
    wall.block(u, [RAIL - 0.05, RAIL + 0.05], OUT - 0.22, 0);

  const small: Span[] = [
    [0.35, 1.4],
    [2, 3.6],
    [4.1, 5.3],
    [5.85, 7.45],
    [8, 9.1],
    [9.65, 11.3],
    [11.75, length - 0.35],
  ];

  for (const u of small) {
    const y: Span = [RAIL - 0.98, RAIL - 0.36];
    wall.glaze(
      glass,
      { u, y },
      { v: OUT + 0.06, across: 1, lit: 0.8, glow: 0x50, seed: u[0] }
    );
    b.use(EDGE);

    for (const [p, q] of [
      [u, [y[0] - 0.05, y[0] + 0.02]],
      [u, [y[1] - 0.02, y[1] + 0.05]],
      [[u[0] - 0.05, u[0] + 0.02], y],
      [[u[1] - 0.02, u[1] + 0.05], y],
    ] satisfies [Span, Span][])
      wall.block(p, q, OUT + 0.09, OUT);
  }

  // The ribbons under them, their ends notched, and a stud between each.
  const studs = [1.64, 3.84, 5.57, 7.72, 9.37, 11.53];
  const line = [-0.1, ...studs, length + 0.1];
  const [low, high]: Span = [RAIL - 1.62, RAIL - 1.26];

  for (const [i, from] of line.slice(0, -1).entries()) {
    const [l, r] = [
      Math.max(from + 0.3, 0.05),
      Math.min(line[i + 1] - 0.3, length - 0.05),
    ];

    const middle = (low + high) / 2;
    b.use(RIBBON);

    for (const y of [
      [low, middle],
      [middle, high],
    ])
      sheet(
        wall,
        [
          [l + (y[0] === middle ? 0.13 : 0), y[0]],
          [r - (y[0] === middle ? 0.13 : 0), y[0]],
          [r - (y[0] === middle ? 0 : 0.13), y[1]],
          [l + (y[0] === middle ? 0 : 0.13), y[1]],
        ],
        OUT + 0.02
      );
    wall.block([l, r], [high - 0.03, high + 0.05], OUT + 0.07, OUT);
  }

  for (const u of studs)
    wall.disc(u, (low + high) / 2, 0.15, OUT + 0.08, { sides: 9, back: OUT });

  // The venue's name on both ends, with five tapered marks over it on one.
  const north = new Elevation(b, wall.place(0.02, 0), wall.place(0.02, OUT));

  const south = new Elevation(
    b,
    wall.place(length - 0.02, OUT),
    wall.place(length - 0.02, 0)
  );

  b.use(0x3a3a3a);
  north.letters("SAN FRAN", [1.42, 4.62, 0.012], 0.4, {
    flat: true,
    depth: 0.01,
    weight: 0.16,
  });
  south.letters("SAN FRAN", [1.35, 5.36, 0.012], 0.29, {
    flat: true,
    depth: 0.01,
    weight: 0.14,
  });

  for (const [i, [tall, half]] of [
    [0.17, 0.035],
    [0.3, 0.05],
    [0.38, 0.065],
    [0.3, 0.05],
    [0.17, 0.035],
  ].entries()) {
    const u = 0.75 + i * 0.335;
    sheet(
      north,
      [
        [u - half * 0.55, 5.42 - tall / 2],
        [u + half * 0.55, 5.42 - tall / 2],
        [u + half, 5.42 + tall / 2],
        [u - half, 5.42 + tall / 2],
      ],
      0.012
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;

  parapet(wall, glass);
  balcony(wall, glass);
  returns(wall, CREAM, [-1.6, WING]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.3, 1.45], dark: true },
      { u: [1.9, 4.3], across: 2, over: 3 },
      { u: [4.5, 5.6], door: true, over: 1 },
      { u: [6, 8.55], across: 2, over: 3 },
      { u: [8.75, 9.85], door: true, over: 1 },
      { u: [10.2, 12.8], across: 2, over: 3 },
    ],
    {
      foot: ground,
      top: 2.7,
      up: UNDER,
      line: 2.1,
      tone: 0x505050,
      frame: 0x3e3e3e,
      seed: 61,
    }
  );
  b.use(0x5a5a5a);
  posts(wall, [2.4, 6.6, 12.1], OUT - 0.3, ground, UNDER, 0.06);
  lamps(wall, [0.4, length - 0.4], UNDER, 1.4, 2.6);

  // The back: pale sheets with ledges, and the few windows there.
  const back = new Elevation(b, [8.3, 11.2], [13.5, -0.6]);
  b.use(EDGE);
  back.block([0.1, back.length - 0.1], [7.35, 7.5], 0.08);
  back.block([0.1, back.length - 0.1], [4.7, 4.82], 0.06);
  b.use(0x6a6a6a);

  for (const [l, r] of [
    [2.55, 3.3],
    [8.6, 9.4],
  ])
    patch(back, [l, r], [4.2, 8.6], 0.03);
  plainWindows(
    back,
    glass,
    [
      [9.75, 10.2],
      [10.5, 11],
      [11.5, 12],
    ].map(([l, r]) => ({ u: [l, r], y: [5.5, 7] })),
    { paint: 0x9a9a9a, sill: EDGE }
  );

  return { solid: b.build(), glass: glass.build() };
}

export const edilsons: Civic = {
  id: "edilsons",
  name: "Edilson’s Building",
  osm: 261173687,
  site: [1748662.5, 5427068.1, 12.1],
  // Its balcony, a little past the end of its wall.
  gone: [
    {
      outline: footway(
        [
          [-11, -12.4],
          [-16.3, 0.3],
        ],
        3.9
      ),
      high: 6.4,
    },
  ],
  create,
};

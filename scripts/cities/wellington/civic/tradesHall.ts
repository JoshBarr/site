import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Trades Hall on Vivian Street, of 1929: the unions' own offices over a
// row of shops, in mauve render with the ends cut like blocks of stone, iron
// balconets under the windows, and a little temple front over the door with
// LABOR OMNIA VINCIT under it.
//
// The council's 2022 model has the walls and what's on the roof. Where
// everything goes on the front was measured off the council's aerial photos
// (2022), and what it's like off photos from across the street on Wikimedia
// Commons, Tom Ackroyd's (2023) and Paora's (2025): the shops and their signs
// are as they were then.
//
// Guessed: how far things stand out, how deep the canopy is, and what's in the
// shop windows. I found no photo of it after dark, so no signs are lit. The
// windows on every side are read by the city's own bake. The side to the north
// west is blank, as the council's photos of it are smeared.

const RENDER = 0x6c6c6c;
const FLUSH = 0x666666;
const END = 0x848484;
const TRIM = 0x909090;
const STONE = 0x9e9e9e;
const LINE = 0x4e4e4e;
const IRON = 0x3c3c3c;
const DARK = 0x3a3a3a;
const FRAME = 0x505050;
const SIGN = 0xa8a8a8;
const LETTER = 0x424242;

/** The top of the photo's ruler: heights below are down from it. */
const TOP = 14.92;
const DOWN = -1.4;

const around = (u: number, half: number): Span => [u - half, u + half];

/** From the photo's ruler, head first, to heights. */
const up = (top: number, foot: number): Span => [TOP - foot, TOP - top];

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** How far out the walls between the windows stand. */
const WALL = 0.2;

const ENDS: Span[] = [
  [0, 3.45],
  [23.95, 27.05],
];

const END_WINDOWS: Span[] = [
  [1.55, 2.75],
  [24.8, 25.95],
];

const WINDOWS: Span[] = [
  [4.65, 6.8],
  [8.9, 11],
  [16.45, 18.6],
  [20.75, 22.85],
];

const NARROW: Span = [13.15, 14.4];

const UPPER: Span = [3.0, 4.95];
const LOWER: Span = [6.8, 8.85];

/** Glazing bars: three lights across, and two down to each half. */
function bars(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = wall;
  const across = r - l > 1.6 ? 4 : 2;

  b.use(DARK);

  for (let i = 1; i < across; i++)
    patch(
      wall,
      around(
        l + ((r - l) * i) / across,
        across === 4 && i === 2 ? 0.05 : 0.025
      ),
      [low, high],
      0.05
    );

  for (const t of [0.33, 0.67])
    patch(wall, [l, r], around(low + (high - low) * t, 0.022), 0.052);
}

/** The panel between two windows, with a boss at each of its corners. */
function panel(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [low, high] = up(5.12, 6.62);

  b.use(TRIM);
  wall.block([l + 0.12, r - 0.12], [low, high], 0.13, 0.05);

  for (const u of [l + 0.1, r - 0.1])
    for (const y of [low + 0.04, high - 0.04])
      wall.block(around(u, 0.07), around(y, 0.07), 0.16, 0.05, "hung");
}

/** The walls upstairs: smooth in the middle, and cut in courses at the ends. */
function upstairs(wall: Elevation) {
  const { b } = wall;
  const slots = [...WINDOWS.slice(0, 2), NARROW, ...WINDOWS.slice(2)];
  const rise = up(UPPER[0], LOWER[1]);

  b.use(RENDER);
  wall.skin(
    [3.45, 23.95],
    up(2.7, 9),
    WALL,
    slots.map((u): Opening => ({ u, y: rise }))
  );
  b.use(FLUSH);

  for (const slot of slots) {
    wall.block(slot, up(UPPER[1], LOWER[0]), 0.05, 0);

    if (slot !== NARROW) panel(wall, slot);
  }

  for (const slot of [...slots, ...END_WINDOWS])
    for (const row of [UPPER, LOWER]) {
      bars(wall, slot, up(row[0], row[1]));
      b.use(RENDER);
      wall.block(
        [slot[0] - 0.05, slot[1] + 0.05],
        up(row[1], row[1] + 0.12),
        0.27
      );
    }

  for (const [i, end] of ENDS.entries()) {
    const [l, r] = END_WINDOWS[i];

    b.use(END);
    wall.skin(end, up(1.72, 9), 0.1, [
      { u: [l, r], y: up(UPPER[0], UPPER[1]) },
      { u: [l, r], y: up(LOWER[0], LOWER[1]) },
    ]);
    panel(wall, [l, r]);
    b.use(LINE);

    // The joints of its courses, round the windows and their panel.
    for (let y = 2.1; y < 8.95; y += 0.37)
      for (const span of [
        [end[0], l - 0.12],
        [r + 0.12, end[1]],
      ] satisfies Span[])
        patch(wall, span, up(y, y + 0.045), 0.106);

    b.use(TRIM);
    wall.block(end, up(1.55, 1.82), 0.18, -0.25);
  }
}

/** The cornice, and the low gable over it with a block at each end. */
function crown(wall: Elevation) {
  const { b } = wall;
  const span: Span = [3.05, 24.35];

  b.use(RENDER);
  wall.moulding(span, [
    [0, TOP - 2.95],
    [WALL + 0.06, TOP - 2.95],
    [WALL + 0.12, TOP - 2.8],
    [WALL + 0.12, TOP - 2.7],
    [0, TOP - 2.7],
  ]);
  b.use(FLUSH);
  wall.block(span, up(2.15, 2.7), WALL + 0.04);
  b.use(RENDER);
  wall.moulding(
    [span[0] - 0.4, span[1] + 0.4],
    [
      [0, TOP - 2.2],
      [WALL + 0.12, TOP - 2.2],
      [WALL + 0.24, TOP - 2.02],
      [WALL + 0.68, TOP - 1.92],
      [WALL + 0.7, TOP - 1.68],
      [WALL + 0.8, TOP - 1.56],
      [-0.2, TOP - 1.5],
    ]
  );

  b.use(TRIM);
  wall.shape(
    [
      [3.9, TOP - 1.55],
      [23.5, TOP - 1.55],
      [23.5, TOP - 1.3],
      [13.7, TOP - 0.88],
      [3.9, TOP - 1.3],
    ],
    0.12,
    -0.25
  );

  for (const [u, half, high] of [
    [4.0, 0.5, 0.86],
    [13.7, 0.82, 0.62],
    [23.4, 0.5, 0.86],
  ])
    wall.block(around(u, half), up(high, 1.55), 0.2, -0.35);
}

/** An iron balconet, all of one plane but for its rails. */
function balconet(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [low, high] = up(9.32, 10.02);
  const out = 0.66;

  b.use(IRON);

  for (const y of [low, low + 0.12, high - 0.13, high - 0.03])
    wall.block([l, r], [y, y + 0.035], out, out - 0.03);

  wall.row([l, r], [low, high], out - 0.01, 0.17, 0.022);

  for (const u of [l, r])
    for (const y of [low, high - 0.03])
      wall.block(around(u, 0.015), [y, y + 0.035], out, 0.35, "upright");

  // A ring in the middle of it, crossed.
  const u = (l + r) / 2;
  const y = (low + high) / 2;

  for (const side of [-1, 1])
    wall.band(
      [
        [u - 0.24, y - 0.22 * side],
        [u + 0.24, y + 0.22 * side],
      ],
      0.03,
      out + 0.01,
      out - 0.01
    );

  b.use(TRIM);

  for (const x of [l + 0.15, r - 0.15])
    wall.shape(
      [
        [x - 0.07, low - 0.26],
        [x + 0.07, low - 0.26],
        [x + 0.07, low],
        [x - 0.07, low],
      ],
      out - 0.08,
      0.35
    );
}

/** The band under the windows that the balconets hang on. */
function band(wall: Elevation) {
  const { b } = wall;
  const span: Span = [-0.12, 27.15];

  b.use(TRIM);
  wall.moulding(span, [
    [0, TOP - 10.82],
    [0.46, TOP - 10.82],
    [0.46, TOP - 10.66],
    [0.35, TOP - 10.58],
    [0.35, TOP - 9.18],
    [0.48, TOP - 9.08],
    [0.48, TOP - 8.96],
    [0, TOP - 8.9],
  ]);

  for (const [l, r] of [...WINDOWS, ...END_WINDOWS])
    balconet(wall, [l - 0.3, r + 0.3]);
}

/** Round the window over the door: columns, a gable and a fan of stones. */
function temple(wall: Elevation) {
  const { b } = wall;
  const u = 13.78;
  const [foot, head]: Span = up(6.95, 9.85);

  b.use(STONE);

  for (const side of [-1, 1]) {
    const x = u + side * 0.93;

    wall.block(around(x, 0.24), [foot - 0.12, foot + 0.18], 0.85, 0.2);
    b.cylinder(
      wall.at([x, foot + 0.18, 0.6]),
      wall.at([x, head - 0.16, 0.6]),
      0.16
    );
    wall.block(around(x, 0.21), [head - 0.16, head + 0.02], 0.82, 0.2);
    wall.block(around(x, 0.25), [head + 0.02, head + 0.3], 0.86, 0.2);

    // Half of the gable: a sloping block that leans on the other.
    wall.band(
      side < 0
        ? [
            [u - 1.38, head + 0.3],
            [u, head + 0.98],
          ]
        : [
            [u, head + 0.98],
            [u + 1.38, head + 0.3],
          ],
      0.16,
      0.98,
      0.2
    );
  }

  // Three stones that fan out over the window's head.
  for (const [i, lean] of [-1, 0, 1].entries()) {
    const at = u + lean * 0.26;

    wall.shape(
      [
        [at - 0.12, head - 0.1],
        [at + 0.12, head - 0.1],
        [at + 0.2 + lean * 0.14, head + (i === 1 ? 0.78 : 0.56)],
        [at - 0.2 + lean * 0.14, head + (i === 1 ? 0.78 : 0.56)],
      ],
      i === 1 ? 0.5 : 0.4,
      WALL
    );
  }

  // The shield with the year on it.
  wall.shape(
    [
      [u, foot - 0.32],
      [u + 0.3, foot - 0.12],
      [u + 0.42, foot + 0.2],
      [u + 0.52, foot + 0.46],
      [u + 0.2, foot + 0.42],
      [u, foot + 0.52],
      [u - 0.2, foot + 0.42],
      [u - 0.52, foot + 0.46],
      [u - 0.42, foot + 0.2],
      [u - 0.3, foot - 0.12],
    ],
    1.0,
    0.7
  );
  b.use(LETTER);
  wall.letters("1929", [u, foot + 0.02, 1.005], 0.25, {
    depth: 0.01,
    flat: true,
  });

  // The ledge it all stands on, and the motto under that.
  b.use(STONE);
  wall.block(around(u, 1.55), up(9.95, 10.15), 1.05, 0.3);
  wall.block(around(u, 2.35), up(10.12, 10.4), 0.95, 0.3);
  wall.block(around(u, 2.5), up(10.4, 10.56), 1.05, 0.3);
  wall.block(around(u, 1.42), up(10.56, 11.18), 0.92, 0.3);

  for (const side of [-1, 1])
    wall.shape(
      [
        [1.42, 10.56],
        [2.1, 10.56],
        [1.85, 10.85],
        [1.42, 11.1],
      ].map(([x, y]): Span => [u + x * side, TOP - y]),
      0.7,
      0.3
    );

  b.use(LETTER);
  wall.letters("LABOR OMNIA VINCIT", [u, TOP - 10.98, 0.925], 0.2, {
    weight: 0.15,
    depth: 0.01,
    flat: true,
  });
}

/** The door between the shops: an arch in a wall of cut stone. */
function door(wall: Elevation) {
  const { b } = wall;
  const span: Span = [11.75, 15.8];
  const u = 13.78;
  const v = 0.42;
  const arch: Opening = { u: around(u, 0.88), y: [DOWN, 2.72], rise: 0.88 };

  b.use(STONE);
  wall.skin(span, [DOWN, TOP - 10.8], v, [arch]);

  for (const [l, side] of [
    [span[0], -1],
    [span[1], 1],
  ])
    wall.face(
      [
        [l, DOWN, 0],
        [l, DOWN, v],
        [l, TOP - 10.8, v],
        [l, TOP - 10.8, 0],
      ],
      [side, 0, 0]
    );

  b.use(LINE);

  for (let y = -0.4; y < 1.8; y += 0.4)
    for (const course of [
      [span[0], arch.u[0]],
      [arch.u[1], span[1]],
    ] satisfies Span[])
      patch(wall, course, [y, y + 0.03], v + 0.006);

  // The joints round the arch run out from its middle.
  for (let i = 0; i <= 8; i++) {
    const angle = (Math.PI * i) / 8;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];

    const reach = Math.min(
      1.9 / Math.max(Math.abs(c), 1e-6),
      1.95 / Math.max(s, 1e-6)
    );

    wall.face(
      [
        [0.9, -0.015],
        [reach, -0.015],
        [reach, 0.015],
        [0.9, 0.015],
      ].map(([out, across]) => [
        u + c * out - s * across,
        1.84 + s * out + c * across,
        v + 0.006,
      ]),
      [0, 0, 1]
    );
  }

  // Its timber doors, and dark glass over them.
  b.use(DARK, 0x202020);
  patch(wall, arch.u, [1.7, 2.75], 0.05);
  b.use(FRAME);
  patch(wall, arch.u, [DOWN, 1.7], 0.1);
  wall.block(arch.u, [1.66, 1.8], 0.2);
  b.use(LINE);
  patch(wall, around(u, 0.02), [DOWN, 1.66], 0.11);

  for (const x of [-0.44, 0.44])
    for (const [low, high] of [
      [-0.05, 0.55],
      [0.7, 1.5],
    ])
      patch(wall, around(u + x, 0.27), [low, high], 0.11);

  b.use(DARK);
  patch(wall, [11.85, 12.72], [1.0, 1.42], v + 0.02);
  b.use(SIGN);
  wall.letters("TRADES HALL", [12.285, 1.17, v + 0.025], 0.085, {
    depth: 0.005,
    flat: true,
  });
}

/** The canopy in two halves, on rods from the wall, with the shops' signs. */
function canopy(wall: Elevation) {
  const { b } = wall;
  const reach = 2.9;
  const [low, high]: Span = [3.5, 3.78];

  for (const [l, r] of [
    [-0.1, 11.7],
    [15.85, 27.15],
  ]) {
    b.use(DARK);
    wall.block([l, r], [low, high], reach);
    b.use(FRAME, 0x1c1c1c);
    wall.face(
      [
        [l, low - 0.01, 0.05],
        [r, low - 0.01, 0.05],
        [r, low - 0.01, reach],
        [l, low - 0.01, reach],
      ],
      [0, -1, 0]
    );
  }

  b.use(IRON);

  for (const u of [0.6, 4.1, 8.2, 11.2, 16.4, 20.2, 24.3, 26.6])
    b.cylinder(
      wall.at([u, TOP - 9.6, 0.3]),
      wall.at([u, high, reach - 0.4]),
      0.02
    );

  for (const [l, r, foot, text, back, front] of [
    [2.2, 7.0, 3.36, "Capital Barbers", SIGN, LETTER],
    [16.05, 18.9, 3.4, "WELLINGTON RUBBER STAMP CO.", SIGN, LETTER],
    [18.95, 21.7, 3.42, "WWW.RUBBERSTAMP.CO.NZ", FRAME, SIGN],
  ] as const) {
    b.use(back);
    wall.block([l, r], [foot, foot + 0.48], reach + 0.06, reach - 0.02);
    b.use(front);
    wall.letters(
      text,
      [(l + r) / 2, foot + 0.15, reach + 0.065],
      text.length > 16 ? 0.122 : 0.27,
      { depth: 0.005, flat: true }
    );
  }

  b.use(SIGN);
  wall.block([21.8, 26.2], [low + 0.06, high - 0.06], reach + 0.03, reach);
}

/** The shops' own piers, sills and doors. */
function shops(wall: Elevation) {
  const { b } = wall;

  b.use(STONE);

  for (const [l, r] of [
    [0, 0.35],
    [3.35, 3.9],
    [7.35, 7.95],
    [15.8, 16.3],
    [19.72, 20.3],
    [23.95, 24.35],
  ])
    wall.block([l, r], [DOWN, 3.5], 0.3, 0, "upright");

  // Tiled walls under the glass, and lights over it.
  for (const [l, r, sill, tone] of [
    [3.9, 7.35, 0.72, FRAME],
    [7.95, 11.15, 0.72, FRAME],
    [16.3, 19.72, 0.52, DARK],
    [20.3, 23.95, 0.42, DARK],
  ]) {
    b.use(tone);
    wall.block([l, r], [DOWN, sill], 0.2);
    wall.block([l, r], [2.55, 2.63], 0.16);
    b.use(FRAME);

    const lights = 3;

    for (let i = 0; i <= lights; i++)
      wall.block(
        around(l + 0.04 + ((r - l - 0.08) * i) / lights, 0.035),
        [sill, 3.5],
        0.15,
        0,
        "upright"
      );
  }

  // Shutters over the last of them.
  b.use(FLUSH);
  patch(wall, [24.35, 27], [DOWN, 3.5], 0.06);
  b.use(LINE);

  for (let y = -0.2; y < 3.4; y += 0.3)
    patch(wall, [24.35, 27], [y, y + 0.03], 0.066);

  b.use(DARK, 0x282828);
  patch(wall, [16.6, 19.4], [1.95, 2.45], 0.17);
  b.use(SIGN);
  wall.letters("WELLINGTON RUBBER STAMP CO.", [18, 2.135, 0.175], 0.118, {
    depth: 0.005,
    flat: true,
  });
}

const FRONT = [
  [-20.88, 3.41],
  [3.82, 14.57],
] satisfies [Place, Place];

export const tradesHall: Civic = {
  id: "tradesHall",
  name: "Trades Hall",
  osm: 644796289,
  site: [1748745.8, 5426958.6, 9.9],
  create: () => {
    const b = new ModelBuilder();
    const wall = new Elevation(b, ...FRONT);

    upstairs(wall);
    crown(wall);
    band(wall);
    temple(wall);
    door(wall);
    canopy(wall);
    shops(wall);

    return { solid: b.build() };
  },
};

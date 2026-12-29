import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Wellington's Central Fire Station on Oriental Parade, of 1937: long, plain
// cream wings either side of a tall middle with five engine doors, its name
// in red over them, wavy gold trims, and a clock tower behind.
//
// The council's 2022 model has the walls, the stepped top and the tower with
// its notched corners. Where everything goes on the front, the ends and the
// tower was measured off the council's aerial photos (2022), and what it's
// like off Heritage New Zealand's photos of the front, one on Wikimedia
// Commons (elphix, 2021) and Panoramax's from the street (Alixun, 2025),
// where the tower and the lettering are still as they were.
//
// Guessed: how far things stand out, and the shape of the hood's underside.
// I found no photo of it after dark, so nothing outside is lit. Most of the
// windows, all the engine doors' glass and the yard behind are read by the
// city's own bake.

const CREAM = 0x8a8a8a;
const PALE = 0x9a9a9a;
const GOLD = 0x707070;
const RED = 0x4a4a4a;
const DARK = 0x3a3a3a;
const LINE = 0x767676;
const FRAME = 0xb0b0b0;
const DIAL = 0xc0c0c0;

/** The top of the photos' ruler: heights below are down from it. */
const TOP = 25.4;
const DOWN = 27.2;

const around = (u: number, half: number): Span => [u - half, u + half];

/** From the photos' ruler, head first, to heights. */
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

/** The middle stands out from the wings this far. */
const OUT = 0.3;

const MIDDLE: Span = [18.8, 42.5];
const BAYS = [21.1, 25.05, 29.05, 33.0, 36.95];
const BAY = 2.8;

/** Three lights to a bay, the middle one wide. */
const LIGHTS: Span[] = [
  [0, 0.63],
  [0.93, 1.85],
  [2.16, BAY],
];

const LEFT_WING = [1.75, 4.2, 6.65, 9.05, 11.5, 13.95, 16.4];
const RIGHT_WING = [44.65, 47.1, 49.55, 52.0, 54.4, 56.85, 59.3];

const ROWS: Span[] = [
  [15.4, 17],
  [18.6, 20.2],
  [21.85, 23.45],
];

/** The middle's own narrow windows, one over another at each side. */
const SLITS: Opening[] = [19.7, 41.65].flatMap((u) =>
  [up(15.6, 17.2), up(18.9, 20.5), up(22, 23.6)].map((y) => ({
    u: around(u, 0.35),
    y,
  }))
);

/** A gold strip with one straight edge and one that waves, `wide` m at most. */
function wave(
  wall: Elevation,
  from: Span,
  to: Span,
  wide: number,
  v: number,
  every = 1
) {
  const [du, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(du, dy);
  const steps = Math.max(1, Math.round(length / every)) * 4;

  const at = (i: number) => {
    const t = i / steps;
    const deep = wide * (0.62 - 0.38 * Math.cos((i / 2) * Math.PI));

    return [
      [from[0] + du * t, from[1] + dy * t, v],
      [
        from[0] + du * t + (dy / length) * deep,
        from[1] + dy * t - (du / length) * deep,
        v,
      ],
    ] as const;
  };

  for (let i = 0; i < steps; i++) {
    const [[p, q], [s, r]] = [at(i), at(i + 1)];

    wall.face([p, q, r, s], [0, 0, 1]);
  }
}

/** A plain wing: lines scored round it, sills, and a wavy band at its top. */
function wing(wall: Elevation, span: Span, windows: number[], skip?: number) {
  const { b } = wall;

  b.use(LINE);

  for (const y of [15.25, 17.4, 18.45, 20.6, 21.7, 23.85, 24.2, 24.55, 24.9])
    patch(wall, span, up(y, y + 0.03), 0.012);

  b.use(PALE);

  for (const u of windows)
    for (const [i, row] of ROWS.entries())
      if (!(u === skip && i === 2))
        wall.block(around(u, 0.62), up(row[1], row[1] + 0.13), 0.12);

  b.use(CREAM);
  wall.block(span, up(13.86, 13.98), 0.2, -0.2);
  b.use(GOLD);
  wall.block(span, up(13.98, 14.12), 0.12, 0, "hung");
  wave(wall, [span[0], TOP - 14.12], [span[1], TOP - 14.12], 0.22, 0.03, 1.2);
}

/** The door in the left wing, under a ribbed hood with steps over it. */
function sideDoor(wall: Elevation) {
  const { b } = wall;
  const u = 11.55;

  b.use(PALE);

  for (const [half, top, v] of [
    [1.05, 21.95, 0.2],
    [0.75, 21.55, 0.14],
    [0.45, 21.2, 0.08],
  ])
    wall.block(around(u, half), up(top, 22.5), v);

  for (const [i, half] of [1.22, 1.3, 1.22].entries())
    wall.block(
      around(u, half),
      up(22.4 + i * 0.14, 22.53 + i * 0.14),
      0.86 + (i % 2) * 0.08
    );

  b.use(CREAM);

  for (const side of [-1, 1])
    wall.block(
      around(u + side * 0.92, 0.2),
      up(22.82, DOWN),
      0.22,
      0,
      "upright"
    );

  b.use(LINE);
  wall.block(around(u, 0.95), up(25.2, DOWN), 0.6);
  wall.block(around(u, 1.15), up(25.38, DOWN), 0.95);
}

/** Round the five bays: the wall of the middle, with its stepped edges. */
function middle(wall: Elevation) {
  const { b } = wall;
  const [first, last] = [BAYS[0], BAYS[4] + BAY];

  const openings: Opening[] = [
    ...BAYS.map((u): Opening => ({ u: [u, u + BAY], y: up(15.1, 20.42) })),
    ...BAYS.map((u): Opening => ({ u: [u, u + BAY], y: up(21.62, DOWN) })),
    ...SLITS,
  ];

  b.use(CREAM);
  wall.skin(MIDDLE, up(12.95, DOWN), OUT, openings);

  // It steps back to the wings at each edge.
  for (const [k, side] of [
    [0, -1],
    [1, 1],
  ] as const)
    for (const [near, far, v, top] of [
      [0, 0.22, OUT, 12.95],
      [0.22, 0.44, 0.2, 13.2],
      [0.44, 0.66, 0.1, 13.5],
    ]) {
      const [p, q] = [MIDDLE[k] + side * near, MIDDLE[k] + side * far];

      wall.block([Math.min(p, q), Math.max(p, q)], up(top, DOWN), v);
    }

  // Low steps along the top, up to a flat gable with the flagpole on it.
  for (const [l, r, y] of [
    [20.6, 24.6, 12.72],
    [22.6, 24.6, 12.58],
    [36.6, 40.6, 12.72],
    [36.6, 38.6, 12.58],
  ])
    wall.block([l, r], up(y, 12.95), OUT, -0.2);

  const gable = [
    [24.6, 12.95],
    [36.6, 12.95],
    [36.6, 12.4],
    [30.6, 12.0],
    [24.6, 12.4],
  ].map(([u, y]): Span => [u, TOP - y]);

  wall.shape(gable, OUT, -0.2);

  b.use(GOLD);
  wave(wall, [19.12, TOP - 24.6], [19.12, TOP - 13.55], 0.2, OUT + 0.02);
  wave(wall, [19.12, TOP - 13.4], [24.5, TOP - 13.4], 0.2, OUT + 0.02);
  wave(wall, [36.7, TOP - 13.4], [42.18, TOP - 13.4], 0.2, OUT + 0.02);
  wave(wall, [42.18, TOP - 13.55], [42.18, TOP - 24.6], 0.2, OUT + 0.02);

  // Round everything between the slits.
  b.use(PALE);
  wall.moulding(
    [first - 0.85, last + 0.85],
    [
      [OUT, TOP - 15.02],
      [OUT + 0.08, TOP - 15.02],
      [OUT + 0.14, TOP - 14.92],
      [OUT + 0.14, TOP - 14.86],
      [OUT, TOP - 14.82],
    ]
  );

  for (const u of [first - 0.75, last + 0.75])
    wall.block(around(u, 0.07), up(15.02, 20.5), OUT + 0.07, OUT, "upright");

  for (const { u, y } of SLITS)
    wall.block(
      [u[0] - 0.05, u[1] + 0.05],
      [y[0] - 0.12, y[0]],
      OUT + 0.08,
      OUT
    );

  // The gold wave over the doors, on a ledge.
  b.use(CREAM);
  wall.block([first - 0.95, last + 0.95], up(20.62, 21.5), OUT + 0.2, OUT);
  b.use(PALE);
  wall.block([first - 1, last + 1], up(20.5, 20.66), OUT + 0.3, OUT);
  b.use(GOLD);
  wave(
    wall,
    [first - 0.95, TOP - 20.66],
    [last + 0.95, TOP - 20.66],
    0.3,
    OUT + 0.22,
    1.2
  );
  wall.disc(30.45, TOP - 21.05, 0.17, OUT + 0.26, { back: OUT + 0.2 });
}

/** One bay: tall lights, squares in gold under them, and an engine door. */
function bay(wall: Elevation, from: number) {
  const { b } = wall;
  const span: Span = [from, from + BAY];

  b.use(CREAM);

  for (const u of [from + 0.78, from + 2.005])
    wall.block(around(u, 0.15), up(15.1, 20.42), 0.2, 0, "upright");

  wall.block(span, up(18.02, 19.48), 0.13);
  wall.block(span, up(20.3, 20.42), 0.24);

  for (const light of LIGHTS) {
    const [l, r]: Span = [from + light[0], from + light[1]];

    for (const [inset, tone] of [
      [0.04, GOLD],
      [0.15, PALE],
      [0.25, GOLD],
    ])
      if (r - l > inset * 2.4) {
        b.use(tone);
        patch(
          wall,
          [l + inset, r - inset],
          up(18.18 + inset, 19.32 - inset),
          0.14 + inset * 0.05
        );
      }

    // Thin glazing bars: one row in three is a deep one.
    b.use(FRAME);

    for (const y of [15.95, 16.45, 16.95, 17.45])
      patch(wall, [l, r], up(y, y + 0.04), 0.05);

    if (r - l > 0.8)
      for (const u of [l + 0.24, r - 0.24])
        patch(wall, around(u, 0.02), up(15.2, 18), 0.05);
  }

  // The door's red foot, two panels high, in pale rails.
  b.use(RED);
  patch(wall, span, up(23.92, 25.42), 0.1);
  b.use(FRAME);

  for (const y of [23.92, 24.62, 25.32])
    patch(wall, span, up(y, y + 0.06), 0.11);

  for (const k of [0, 1, 2, 3, 4])
    patch(
      wall,
      around(from + 0.03 + ((BAY - 0.06) * k) / 4, 0.03),
      up(21.62, 25.4),
      0.11
    );
}

/** Between the engine doors: splayed piers that stand in black boots. */
function piers(wall: Elevation) {
  const { b } = wall;

  const spans: Span[] = [
    [BAYS[0] - 0.85, BAYS[0]],
    ...BAYS.slice(1).map((u, i): Span => [BAYS[i] + BAY, u]),
    [BAYS[4] + BAY, BAYS[4] + BAY + 0.85],
  ];

  for (const [i, [l, r]] of spans.entries()) {
    const [foot, high] = up(21.5, 24.45);

    for (const [low, top, grow, tone] of [
      [foot, high, 0, CREAM],
      [TOP - DOWN, foot, 0.05, DARK],
    ]) {
      const v = 0.62 + grow;
      const [p, q] = [l - grow, r + grow];
      const [s, t] = [p + 0.14, q - 0.14];

      b.use(tone);
      patch(wall, [s, t], [low, top], v);

      for (const [near, far] of [
        [p, s],
        [q, t],
      ])
        wall.face(
          [
            [near, low, 0.05],
            [far, low, v],
            [far, top, v],
            [near, top, 0.05],
          ],
          [near - far, 0, 0]
        );

      if (grow)
        wall.face(
          [
            [p, top, 0.05],
            [q, top, 0.05],
            [t, top, v],
            [s, top, v],
          ],
          [0, 1, 0]
        );
    }

    if (i === 0 || i === spans.length - 1) continue;

    // The pilaster over it, fluted at its edges.
    b.use(PALE);
    wall.block(
      [l + 0.24, r - 0.24],
      up(15.02, 20.5),
      OUT + 0.12,
      OUT,
      "upright"
    );
    b.use(LINE);

    for (const u of [l + 0.12, r - 0.12])
      patch(wall, around(u, 0.02), up(15.1, 20.42), OUT + 0.006);
  }
}

/** The name in red, a badge at each end of it, and the flagpole. */
function names(wall: Elevation) {
  const { b } = wall;

  b.use(RED);

  for (const [word, l, r] of [
    ["CENTRAL", 24.85, 27.95],
    ["FIRE", 30.0, 31.55],
    ["STATION", 33.6, 36.75],
  ] as const) {
    const letters = [...word];

    for (const [i, letter] of letters.entries())
      wall.letters(
        letter,
        [l + ((r - l) * i) / (letters.length - 1), TOP - 14.72, OUT],
        0.46,
        { weight: 0.18, depth: 0.05, flat: true }
      );
  }

  for (const u of [22.75, 38.6]) {
    b.use(GOLD);
    wall.disc(u, TOP - 14.45, 0.4, OUT + 0.05, { back: OUT });
    b.use(RED);
    wall.disc(u, TOP - 14.45, 0.31, OUT + 0.06);
    b.use(GOLD);

    // Flames.
    for (const x of [-0.16, 0, 0.16])
      wall.face(
        [
          [u + x - 0.05, TOP - 14.62, OUT + 0.07],
          [u + x + 0.03, TOP - 14.62, OUT + 0.07],
          [u + x + 0.07, TOP - 14.42, OUT + 0.07],
          [u + x - 0.02, TOP - 14.26, OUT + 0.07],
        ],
        [0, 0, 1]
      );
  }

  // The pole stands in a ribbed lantern that hangs over the wall's top.
  const u = 30.6;

  for (const [i, half] of [0.13, 0.24, 0.24, 0.24, 0.24, 0.2].entries()) {
    const foot = TOP - 13.5 + i * 0.29;

    b.use(i % 2 ? PALE : GOLD);
    wall.block(around(u, half), [foot, foot + 0.29], OUT + half + 0.08, -0.12);
  }

  b.use(GOLD);

  for (const side of [-1, 1])
    wall.shape(
      [
        [0.2, 12.12],
        [0.95, 12.12],
        [0.8, 11.95],
        [0.2, 11.8],
      ].map(([x, y]): Span => [u + x * side, TOP - y]),
      OUT - 0.05,
      -0.15
    );

  b.use(DIAL);
  b.cylinder(wall.at([u, TOP - 11.8, 0.2]), wall.at([u, 18.9, 0.2]), 0.055);
  b.use(GOLD);
  wall.block(around(u, 0.1), [18.88, 19.0], 0.3, 0.1);

  // Signs to say that engines come out, at each end of the doors.
  b.use(RED);

  for (const x of [19.35, 42.0]) {
    wall.block(around(x, 0.04), up(21.35, 21.95), OUT + 0.75, OUT + 0.05);
    wall.block(around(x, 0.12), up(22.05, 22.3), OUT + 0.25, OUT);
  }

  b.use(DARK);

  for (const x of [19.65, 41.7])
    patch(wall, around(x, 0.3), up(24.1, 24.5), OUT + 0.01);
}

/** The tower's sides from the front one round, each left to right. */
const TOWER: [Place, Place][] = [
  [
    [4.54, 2.47],
    [2.07, 4.91],
  ],
  [
    [2.2, 5.68],
    [4.59, 8.09],
  ],
  [
    [5.31, 8.31],
    [7.83, 5.82],
  ],
  [
    [7.73, 5.04],
    [5.27, 2.58],
  ],
];

const TOWER_FOOT = 10.6;

function tower(b: ModelBuilder) {
  for (const [side, [start, end]] of TOWER.entries()) {
    const wall = new Elevation(b, start, end);
    const u = wall.length / 2;
    const y = TOP - 3.05;

    clock(wall, u, y);

    b.use(PALE);
    wall.band(
      [
        [0.25, TOP - 1.15],
        [u - 0.55, TOP - 0.82],
        [u + 0.55, TOP - 0.82],
        [wall.length - 0.25, TOP - 1.15],
      ],
      0.14,
      0.07
    );
    wall.block([-0.03, wall.length + 0.03], [TOP - 0.22, TOP], 0.05, -0.2);

    // Three wavy louvres, and the windows' sills. The back has other windows.
    b.use(GOLD);

    for (const top of [5.0, 5.3, 5.6])
      wave(wall, [u - 0.75, TOP - top], [u + 0.75, TOP - top], 0.17, 0.02, 0.5);

    if (side !== 2) {
      b.use(PALE);

      for (const sill of [7.45, 10.15])
        wall.block(around(u, 0.8), up(sill, sill + 0.14), 0.1);
    }

    // The notch on its right, filled with gold blocks between pale bands.
    const next = TOWER[(side + 1) % TOWER.length][0];
    corner(b, start, end, next);
  }
}

function corner(b: ModelBuilder, start: Place, end: Place, next: Place) {
  const wall = new Elevation(b, start, end);
  const { length } = wall;
  const [dx, dz] = [next[0] - end[0], next[1] - end[1]];

  const way: Place = [
    (end[0] - start[0]) / length,
    (end[1] - start[1]) / length,
  ];

  // How far along and back the next side starts.
  const along = dx * way[0] + dz * way[1];
  const back = dx * way[1] - dz * way[0];

  const block = ([low, high]: Span, inset: number) => {
    const at = (u: number, v: number): Vec => wall.at([u, low, v]);
    const [r, v] = [length + along - inset, -inset];

    b.slab(
      [
        at(length - 0.05, v),
        at(r, v),
        at(r, -back - 0.05),
        at(length - 0.05, -back - 0.05),
      ],
      [0, high - low, 0]
    );
  };

  b.use(GOLD);
  block([TOWER_FOOT, TOP - 0.75], 0.12);
  b.use(PALE);

  for (let top = 0.7; top < 13.5; top += 1.06)
    block([TOP - top - 0.14, TOP - top], 0.05);
}

function clock(wall: Elevation, u: number, y: number) {
  const { b } = wall;
  const radius = 1.22;

  b.use(DARK);
  wall.disc(u, y, radius, 0.05, { sides: 24, back: 0 });
  b.use(DIAL);
  wall.disc(u, y, radius - 0.06, 0.06, { sides: 24 });
  b.use(DARK);

  const spoke = (angle: number, from: number, to: number, half: number) => {
    const [s, c] = [Math.sin(angle), Math.cos(angle)];

    wall.face(
      [
        [from, -half],
        [to, -half],
        [to, half],
        [from, half],
      ].map(([out, across]) => [
        u + s * out + c * across,
        y + c * out - s * across,
        0.075,
      ]),
      [0, 0, 1]
    );
  };

  for (let hour = 0; hour < 12; hour++)
    spoke((hour * Math.PI) / 6, 0.84, 1.06, hour % 3 ? 0.05 : 0.08);

  spoke((2.25 * Math.PI) / 6, -0.15, 0.6, 0.05);
  spoke((3.1 * Math.PI) / 6, -0.2, 0.95, 0.035);
}

const FRONT = [
  [15.8, -27.44],
  [-28.4, 15.04],
] satisfies [Place, Place];

/** The two ends, with the middles of their windows and the windows' rows. */
const ENDS: { wall: [Place, Place]; windows: number[]; rows: number[] }[] = [
  {
    wall: [
      [22.62, -20.27],
      [15.82, -27.46],
    ],
    windows: [2.0, 4.9, 7.7],
    rows: [17.3, 20.55, 23.75],
  },
  {
    wall: [
      [-28.45, 14.99],
      [-21.4, 22.3],
    ],
    windows: [2.15, 5.03, 7.95],
    rows: [16.9, 20.05, 23.2],
  },
];

export const centralFireStation: Civic = {
  id: "centralFireStation",
  name: "Wellington Central Fire Station",
  osm: 256919356,
  site: [1749442.6, 5427144.9, 2],
  create: () => {
    const b = new ModelBuilder();
    const wall = new Elevation(b, ...FRONT);

    wing(wall, [0, 18.2], LEFT_WING, 11.5);
    wing(wall, [43.1, wall.length], RIGHT_WING);
    sideDoor(wall);
    middle(wall);

    for (const from of BAYS) bay(wall, from);

    piers(wall);
    names(wall);
    tower(b);

    for (const end of ENDS) {
      const side = new Elevation(b, ...end.wall);

      b.use(PALE);

      for (const sill of end.rows)
        for (const u of end.windows)
          side.block(around(u, 0.62), up(sill, sill + 0.13), 0.12);

      b.use(CREAM);
      side.block([0, side.length], up(13.86, 13.98), 0.2, -0.2);
      b.use(GOLD);
      wave(side, [0, TOP - 13.98], [side.length, TOP - 13.98], 0.34, 0.03, 1.2);
    }

    return { solid: b.build() };
  },
};

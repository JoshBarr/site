import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved } from "./cubaParts";
import type { Elevation, Span } from "./elevation";
import { ruled } from "./featherstonParts";
import { around, bar, patch } from "./officeFronts";
import { flat, type Place, wall as upright } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 20 Customhouse Quay, by Studio Pacific, finished in 2018: fourteen storeys
// of mirror glass in three long facets to the quay, the steel frame crossing
// behind it, over white legs that lean in pairs round an open foot. It's all
// modelled, in place of the council's block, whose walls come straight down to
// the ground. The outline and height are the council's. The crossing lines,
// the sunshades' edges and the grey panels on the back are measured on its
// pictures from the air (2022); the foot is from the architects' and the
// glaziers' photos and Panamitsu's on Wikimedia Commons (2026). The lobby's
// inside, the canopy's depth and the far side's foot are guessed. The firms'
// names that are on it in life are left off.

const STEEL = 0x3e;
const SLAT = 0x4a;
const PANEL = 0x7c;
const WHITE = 0xb8;
const STONE = 0x84;

const grey = (tone: number) => tone * 0x010101;

const MIRROR: Look = { tone: 0.09, day: 0.6, night: 0.2, mesh: 0 };

const TOP = 61.8;
const FOOT = 5.6;
const STOREYS = 14;
const PITCH = (TOP - FOOT) / STOREYS;

/** Round it from its north corner, as the street sees it. */
const NORTH: Place = [-9.2, -30.6];

const STEP: Place[] = [
  [-15.1, -17.3],
  [-13.8, -16.9],
];

const WEST: Place = [-28.9, 16.5];

const QUAY: Place[] = [
  [-5.65, 27.2],
  [3.5, 12.9],
  [10.3, -2.2],
  [15.4, -19.7],
];

const ALL: Place[] = [NORTH, ...STEP, WEST, ...QUAY];

/** Its outline without the step, for what's flat. */
const ROUND: Place[] = [NORTH, STEP[0], WEST, ...QUAY];

const CENTRE: Place = [-6.5, -1];

/** A wall's glass, storey by storey, each in a few lengths lit apart. */
function curtain(wall: Elevation, glass: PaneBuilder, seed: number) {
  const parts = Math.max(1, Math.round(wall.length / 3.1));

  for (let k = 0; k < STOREYS; k++)
    for (let i = 0; i < parts; i++)
      wall.glaze(
        glass,
        {
          u: [(wall.length * i) / parts, (wall.length * (i + 1)) / parts],
          y: [FOOT + k * PITCH, FOOT + (k + 1) * PITCH],
        },
        {
          v: 0,
          across: Math.max(1, Math.round(wall.length / parts / 1.55)),
          rise: PITCH,
          look: MIRROR,
          behind: 0x3a,
          lit: 0.3,
          glow: 0x68,
          seed: seed + k * 13.1 + i * 3.3,
        }
      );
}

/** A straight line of the frame's across the glass, by metres from the top. */
function strut(
  wall: Elevation,
  [u, p]: Span,
  [w, q]: Span,
  wide: number,
  v: number
) {
  const [du, dy] = [w - u, p - q];
  const long = Math.hypot(du, dy);
  const [nu, ny] = [(-dy / long) * wide * 0.5, (du / long) * wide * 0.5];

  wall.face(
    [
      [u - nu, TOP - p - ny, v],
      [w - nu, TOP - q - ny, v],
      [w + nu, TOP - q + ny, v],
      [u + nu, TOP - p + ny, v],
    ],
    [0, 0, 1]
  );
}

/** One facet to the quay: its lines cross high up, and meet at its corners. */
function facet(wall: Elevation) {
  const { b, length } = wall;
  const middle = length / 2;

  b.use(grey(STEEL));

  for (const [from, to] of [
    [
      [0, 0],
      [middle, 16.5],
    ],
    [
      [length, 0],
      [middle, 16.5],
    ],
    [
      [middle, 16.5],
      [0, 40],
    ],
    [
      [middle, 16.5],
      [length, 40],
    ],
    [
      [0, 40],
      [middle * 0.72, TOP - FOOT],
    ],
    [
      [length, 40],
      [length - middle * 0.72, TOP - FOOT],
    ],
  ] satisfies [Span, Span][])
    strut(wall, from, to, 0.17, 0.05);
}

/** Where a line of [along, metres from the top]s is at `v`. */
function on(line: readonly Span[], v: number) {
  const i = line.findIndex(([, w]) => w >= v);

  if (i < 0) return line[line.length - 1][0];

  if (!i) return line[0][0];

  const [[u, p], [w, q]] = [line[i - 1], line[i]];

  return u + ((w - u) * (v - p)) / (q - p || 1);
}

/** What's left of the shades' field, and what's right of it, going down. */
const LEFT: Span[] = [
  [7.6, 0],
  [7.5, 2],
  [0.1, 14.5],
  [0.3, 19],
  [8.1, 38.5],
  [8.2, 40],
  [1.3, 57],
];

const RIGHT: Span[] = [
  [26.7, 0],
  [26.7, 37],
  [25, 41],
  [18.2, 57],
];

/** Strips of bare glass that cross it, and how wide they are. */
const STRIPS: Span[][] = [
  [
    [8, 0],
    [16.5, 15],
    [24.5, 38],
  ],
  [
    [25, 0],
    [16.5, 15],
    [8.2, 39],
    [14.2, 57],
  ],
];

const STRIP = 0.62;

/** Sunshades in long banks, a storey to each, cut where the frame crosses. */
function shades(wall: Elevation) {
  const { b } = wall;

  for (let k = 0; k < STOREYS; k++) {
    const [high, low] = [k * PITCH + 0.35, (k + 1) * PITCH - 1];
    const middle = (high + low) / 2;

    const cuts = STRIPS.filter((line) => middle < line[line.length - 1][1])
      .toSorted((p, q) => on(p, middle) - on(q, middle))
      .flatMap((line) => [
        (v: number) => on(line, v) - STRIP,
        (v: number) => on(line, v) + STRIP,
      ]);

    const edges = [
      (v: number) => on(LEFT, v),
      ...cuts,
      (v: number) => on(RIGHT, v),
    ];

    for (let i = 0; i < edges.length; i += 2) {
      const [l, r] = [edges[i], edges[i + 1]];

      const slab = (from: number, to: number, v: number) => {
        const [p, q] = [
          [l(from), r(from)],
          [l(to), r(to)],
        ];

        if (Math.min(p[1] - p[0], q[1] - q[0]) < 0.25) return;

        wall.face(
          [
            [p[0], TOP - from, v],
            [p[1], TOP - from, v],
            [q[1], TOP - to, v],
            [q[0], TOP - to, v],
          ],
          [0, 0, 1]
        );
      };

      b.use(grey(0x3a));
      slab(high, low, 0.42);
      b.use(grey(SLAT));

      for (let n = 0; n < 6; n++) {
        const y = high + ((low - high) * n) / 6;
        slab(y, y + 0.17, 0.47);
      }

      b.use(grey(0x60));
      slab(high - 0.1, high, 0.5);
    }
  }

  // The frame shows along the strips.
  b.use(grey(STEEL));

  for (const line of STRIPS)
    for (let i = 1; i < line.length; i++)
      for (const side of [-STRIP, STRIP])
        strut(
          wall,
          [line[i - 1][0] + side, line[i - 1][1]],
          [line[i][0] + side, line[i][1]],
          0.12,
          0.52
        );
}

/** Pale panels up the middle of the back, by metres along the whole of it. */
const BACK_LEFT: Span[] = [
  [14.5, 1.2],
  [9.5, 16.5],
  [13.5, 26],
  [8, 38],
  [8, 48],
];

const BACK_RIGHT: Span[] = [
  [36.5, 1.5],
  [46.5, 29],
  [46.5, 48],
];

function panels(wall: Elevation, [from, to]: Span) {
  const { b } = wall;

  for (let k = 0; k < 12; k++) {
    const [high, low] = [1.4 + k * PITCH, 1.4 + (k + 1) * PITCH - 0.07];

    const clip = (u: number) => Math.min(Math.max(u, from), to) - from;

    b.use(grey(PANEL));
    wall.face(
      [
        [clip(on(BACK_LEFT, high)), TOP - high, 0.08],
        [clip(on(BACK_RIGHT, high)), TOP - high, 0.08],
        [clip(on(BACK_RIGHT, low)), TOP - low, 0.08],
        [clip(on(BACK_LEFT, low)), TOP - low, 0.08],
      ],
      [0, 0, 1]
    );
  }

  b.use(grey(0x5e));

  for (let u = 11.4; u < 46; u += 2.8) {
    if (u < from || u > to) continue;

    const highest = u < 14.5 ? 15 : u > 37 ? 1.5 + (u - 36.5) * 2.75 : 1.5;
    patch(wall, around(u - from, 0.035), [TOP - 48, TOP - highest], 0.1);
  }

  b.use(grey(0x3a));

  for (const u of [18.4, 33])
    if (u > from && u < to)
      patch(wall, around(u - from, 0.4), [TOP - 48, TOP - 6.3], 0.11);
}

/** Two legs that lean apart from one foot. */
function legs(b: ModelBuilder, wall: Elevation, u: number, lean = 2.35) {
  const v = -0.75;

  b.use(grey(WHITE));
  b.sides = 7;

  for (const side of [-1, 1]) {
    const [p, q] = [u + side * 0.3, u + side * lean];

    if (q < -0.6 || q > wall.length + 0.6) continue;

    b.cylinder(wall.at([p, -0.3, v]), wall.at([q, FOOT + 0.05, v]), 0.36);
  }

  b.sides = 8;
}

/** The lobby behind them, its steps, and the canopy that's hung off them. */
function foot(b: ModelBuilder, glass: PaneBuilder) {
  // Its floor, two steps over the street.
  b.use(grey(STONE));
  course(
    b,
    [WEST, ...QUAY, NORTH],
    [
      [0.9, -2.6],
      [0.9, -0.12],
      [0.45, -0.12],
      [0.45, 0.04],
      [0.05, 0.04],
      [0.05, 0.2],
      [-3.4, 0.2],
    ]
  );

  // The underside of the storeys over it.
  b.use(grey(0x98), 0x202020);
  flat(b, ROUND, FOOT, false);
  b.use(grey(STEEL));
  course(
    b,
    [...ALL, NORTH],
    [
      [-0.3, FOOT],
      [0.04, FOOT],
      [0.04, FOOT + 0.35],
      [0, FOOT + 0.35],
    ]
  );

  const lobby = moved([WEST, ...QUAY, NORTH], -3.1);

  for (let i = 1; i < lobby.length; i++) {
    const wall = ruled(b, lobby[i - 1], lobby[i], 0);
    const parts = Math.max(1, Math.round(wall.length / 5));

    for (let j = 0; j < parts; j++)
      wall.glaze(
        glass,
        {
          u: [(wall.length * j) / parts, (wall.length * (j + 1)) / parts],
          y: [0.2, FOOT],
        },
        {
          v: 0,
          across: Math.max(1, Math.round(wall.length / parts / 1.7)),
          rise: 2.9,
          lit: 1,
          glow: 0xb0,
          seed: i * 7 + j,
        }
      );
  }

  // The back's foot is a plain wall, down to the lane.
  b.use(grey(0x5c));

  for (const [p, q] of [
    [NORTH, STEP[0]],
    [STEP[0], STEP[1]],
    [STEP[1], WEST],
  ])
    upright(b, p, q, -2.6, FOOT, CENTRE);

  // Legs all round the street sides.
  const sides = [...QUAY, NORTH].map((end, i) =>
    ruled(b, [WEST, ...QUAY][i], end, 0)
  );

  for (const [wall, feet] of [
    [sides[0], [2.2, 10.5, 18.8]],
    [sides[1], [0.6, 8.5]],
    [sides[2], [0.2, 8.3]],
    [sides[3], [0.1, 8.6, 16.8]],
    [sides[4], [2.3, 9.8, 18, 25]],
  ] as const)
    for (const u of feet) legs(b, wall, u);

  // The canopy's steel, with nothing drawn for its glass.
  const out = 2.5;
  const line = [...QUAY, NORTH];
  b.use(grey(STEEL));
  course(b, line, [
    [out - 0.12, 4.35],
    [out, 4.35],
    [out, 4.6],
    [out - 0.12, 4.6],
    [out - 0.12, 4.35],
  ]);

  for (const wall of sides.slice(1)) {
    const ribs = Math.round(wall.length / 2.1);

    for (let i = 0; i <= ribs; i++) {
      const u = (wall.length * i) / ribs;

      wall.face(
        [
          [u, 4.5, out],
          [u, 4.62, out],
          [u, 5, -0.7],
          [u, 4.7, -0.7],
        ],
        [1, 0, 0]
      );
      wall.face(
        [
          [u, 4.5, out],
          [u, 4.62, out],
          [u, 5, -0.7],
          [u, 4.7, -0.7],
        ],
        [-1, 0, 0]
      );
      wall.face(
        [
          [u - 0.05, 4.62, out],
          [u + 0.05, 4.62, out],
          [u + 0.05, 5, -0.7],
          [u - 0.05, 5, -0.7],
        ],
        [0, 1, 0]
      );
    }
  }

  b.use(grey(0x68));
  course(b, line, [
    [1.2, 4.72],
    [1.28, 4.72],
    [1.28, 4.84],
    [1.2, 4.84],
  ]);
}

/** The roof: a white lid over the plant, and a trench of coolers beside it. */
function roof(b: ModelBuilder) {
  const back = moved([...ALL, NORTH], -0.35);

  b.use(grey(STEEL));
  course(
    b,
    [...ALL, NORTH],
    [
      [0.03, TOP - 0.35],
      [0.06, TOP + 0.02],
      [-0.35, TOP + 0.02],
      [-0.35, TOP - 1],
    ]
  );
  b.use(grey(0x62));
  flat(b, [back[0], back[1], back[3], ...back.slice(4, 8)], TOP - 1);

  const lid: Place[] = [
    [-9.5, -21.4],
    [-23.2, 9.4],
    [-20.5, 15.6],
    [-9, 20.4],
    [1, 11.8],
    [6.1, -20.1],
    [-2, -23.6],
  ];

  b.use(grey(0xb0));
  flat(b, lid, 62.44);
  b.use(grey(0x74));

  lid.forEach((p, i) =>
    upright(b, p, lid[(i + 1) % lid.length], TOP - 1, 62.44, [-8, -2])
  );

  // Coolers in the trench on the quay's side.
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const [x, z] = [8.6 - 4.4 * t, -14 + 17 * t];

    b.use(grey(0x90));
    b.box([x - 0.9, TOP - 1, z - 0.95], [x + 0.9, TOP - 0.05, z + 0.95]);
    b.use(grey(0x40));
    b.sides = 8;
    b.cylinder([x, TOP - 0.05, z], [x, TOP, z], 0.6);
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const ends = [...ALL, NORTH];

  const walls = ends.slice(1).map((end, i) => ruled(b, ends[i], end, 0));
  walls.forEach((wall, i) => curtain(wall, glass, i * 41));

  const [end, , back, , first, second, third, side] = walls;

  for (const wall of [first, second, third]) facet(wall);

  shades(side);
  panels(end, [0, end.length]);
  panels(back, [14.6, 14.6 + back.length]);

  // The shades turn the corner onto the back as far as the panels.
  for (let k = 0; k < STOREYS; k++) {
    const high = TOP - k * PITCH - 0.35;
    b.use(grey(0x3a));
    patch(end, [0, 6.6], [high - 2.65, high], 0.3);
    b.use(grey(SLAT));

    for (let n = 0; n < 3; n++)
      patch(end, [0, 6.6], [high - 0.3 - n * 0.9, high - n * 0.9], 0.34);
  }

  // Bands at the floors tie the plain sides together.
  b.use(grey(STEEL));

  for (const wall of [back, walls[3]])
    for (let k = 1; k < STOREYS; k++)
      bar(
        wall,
        [0, wall.length],
        [FOOT + k * PITCH - 0.06, FOOT + k * PITCH + 0.06],
        0.05,
        0
      );

  strut(walls[3], [0, 6], [walls[3].length, 48], 0.15, 0.07);
  strut(walls[3], [walls[3].length, 2], [3, 50], 0.15, 0.07);

  foot(b, glass);
  roof(b);

  return { solid: b.build(), glass: glass.build() };
}

export const customhouseQuay20: Civic = {
  id: "customhouse-quay-20",
  name: "20 Customhouse Quay",
  osm: 256663669,
  site: [1748899.4, 5428320.7, 1.5],
  instead: "building",
  create: build,
};

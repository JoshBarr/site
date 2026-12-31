import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Span } from "./elevation";
import { chiller, rim, seams, sides } from "./kelburnQuad";
import { CAMPUS, panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { Panes } from "./quayParts";
import type { Look } from "./shapes";
import type { Civic } from "./types";

// Te Huinga, the Hub, in the middle of Victoria University's Kelburn campus:
// what was the windy Quad until 2013, when it was roofed over and a reading
// room in dark metal was hung in the middle of it on a few big columns, with
// glass roofs all round to the buildings on each side.
//
// It's all modelled, as the council's block of 2022 goes straight down to the
// ground where the reading room stands out over the courtyard. The room's box,
// the seven skylights, the plant well and the glass roofs were measured off
// the council's textured model (2022), and the white roof next to the library,
// which that lacks, off its aerial photo of 2025. The courtyard front, the
// columns, the white underside and the way in are off Paul McCredie's photos
// for the architects (2013), and so are the room and the hall inside.
//
// Guessed: what's seen through the glass past that, how high the glass wall
// between the Hub and the library is, the south-east end by the alley, and how
// it's all lit.

const ZINC = 0x565656;
const SEAM = 0x686868;
const FOLD = 0x626262;
const ROOF = 0x6c6c6c;
const WHITE = 0xc4c4c4;
const ROOF_WHITE = 0xb8b8b8;
const DARK = 0x3a3a3a;
const CONCRETE = 0x8a8a8a;
const RAFTER = 0xc0c0c0;
const SKYLIGHT = [0xa6a6a6, 0x969696] as const;

/** Clear glass, and the sloping roofs' with the sky in it. */
const CLEAR: Look = { tone: 0.04, day: 0.42, night: 0.08, mesh: 0 };
const OVERHEAD: Look = { tone: 0.07, day: 0.5, night: 0.1, mesh: 0 };

const { at, block, deck, side } = CAMPUS;

/** The reading room's box: along the hill, across it, and its heights. */
const LONG: Span = [-15.25, 28.9];
const WIDE: Span = [-16.8, 6.75];
const FASCIA = 6.55;
const FLOOR = 7.45;
const LIP = 10.5;
const TOP = 16.42;
const FLAT = 15.02;

/** The glass roofs' outer edges, and the buildings past them. */
const WEST = -20.0;
const EAST = 9.68;
const SOUTH = -18.5;
const LIBRARY = 13.95;
const EASTERFIELD = -20.35;
const MACLAURIN = -28.4;

/** The white roof's top, and where the hall's glass front is. */
const LID = 12.14;
const FRONT = 18.65;

const FOLDS = [2, 5, 6, 9, 11, 14, 17, 19, 21];

function readingRoom(b: ModelBuilder, glass: Panes) {
  const walls = sides(b, LONG, WIDE);

  for (const [way, wall] of Object.entries(walls)) {
    const whole: Span = [0, wall.length];
    b.use(ZINC);
    patch(wall, whole, [LIP, TOP], 0);
    b.use(SEAM);
    const seen = way === "north" || way === "east";
    seams(wall, whole, [LIP, TOP], 0.04, seen ? 0.94 : 1.9, 0.05);
    b.use(WHITE, 0x202020);
    patch(wall, whole, [FASCIA, FLOOR - 0.12], 0);
    b.use(DARK);
    bar(wall, whole, [FLOOR - 0.12, FLOOR], 0.05, -0.3);

    glass.sheet(
      [
        wall.at([0, FLOOR, -0.1]),
        wall.at([wall.length, FLOOR, -0.1]),
        wall.at([wall.length, LIP, -0.1]),
        wall.at([0, LIP, -0.1]),
      ],
      [
        wall.at([0, 0, 1])[0] - wall.at([0, 0, 0])[0],
        0,
        wall.at([0, 0, 1])[2] - wall.at([0, 0, 0])[2],
      ],
      Math.round(wall.length / 2.35),
      1,
      CLEAR
    );
  }

  const { north, east } = walls;

  // Some of the sheets on the front are folded into long triangles.
  b.use(FOLD);

  FOLDS.forEach((k, i) => {
    const [l, r] = [k * 0.94, (k + 1) * 0.94];
    const low = LIP + (i % 3) * 0.9;

    north.face(
      [
        [l, TOP - 0.1, 0.03],
        [r, TOP - 0.1, 0.03],
        [i % 2 ? l : r, low, 0.03],
      ],
      [0, 0, 1]
    );
  });

  // The ledge over the windows, that runs out to nothing down the east side.
  b.use(ZINC);
  north.block([-0.02, north.length + 0.6], [LIP - 0.04, LIP + 0.12], 0.95);
  const back = east.length - 10;

  for (const [y, up] of [
    [LIP - 0.04, -1],
    [LIP + 0.12, 1],
  ])
    east.face(
      [
        [back, y, 0],
        [east.length + 0.95, y, 0.75],
        [east.length + 0.95, y, 0],
      ],
      [0, up, 0]
    );

  east.face(
    [
      [back, LIP - 0.04, 0],
      [east.length + 0.95, LIP - 0.04, 0.75],
      [east.length + 0.95, LIP + 0.12, 0.75],
      [back, LIP + 0.12, 0],
    ],
    [0, 0, 1]
  );

  // The room: a dark floor, a white ceiling, lamps, shelves and tables.
  const [south, tip] = LONG;
  b.use(0x484848, 0x282828);
  deck(b, LONG, WIDE, FLOOR);
  b.use(0xa8a8a8, 0x707070);
  deck(b, LONG, WIDE, LIP, false);
  b.use(0x808080, 0xffffff);

  for (const v of [-13, -5, 3])
    for (let u = south + 3; u < tip - 3; u += 6)
      deck(b, [u, u + 2.4], [v, v + 0.16], LIP - 0.03, false);

  b.use(0xb0b0b0, 0x404040);

  for (let u = -6; u < 20; u += 3.2)
    block(b, [u, u + 0.45], [-12, -4.5], [FLOOR, FLOOR + 1.35]);

  for (const v of [-13.5, -8.6, -3.7, 1.2])
    block(b, [24.6, 25.8], [v, v + 3.4], [FLOOR + 0.68, FLOOR + 0.76]);

  // Its white underside comes down a little to the middle.
  b.use(WHITE, 0x2c2c2c);

  const edge: Span[] = [
    [south, WIDE[0]],
    [south, WIDE[1]],
    [tip, WIDE[1]],
    [tip, WIDE[0]],
  ];

  const belly: Span[] = [
    [south + 5, WIDE[0] + 4],
    [south + 5, WIDE[1] - 4],
    [tip - 6, WIDE[1] - 6],
    [tip - 6, WIDE[0] + 4],
  ];

  const LOW = 5.7;

  edge.forEach((p, i) => {
    const j = (i + 1) % 4;

    const corners = [
      at(...p, FASCIA),
      at(...edge[j], FASCIA),
      at(...belly[j], LOW),
      at(...belly[i], LOW),
    ];

    sheet(b, corners, false);
  });

  sheet(
    b,
    belly.map((p) => at(...p, LOW)),
    false
  );

  // One great fluted column, and the thin ones at the corners.
  for (const [u, v, radius, sided] of [
    [19.9, 0.1, 0.95, 16],
    [8, 0.1, 0.95, 12],
    [-4, 0.1, 0.95, 12],
    [21.4, 5.7, 0.24, 8],
    [21.6, -15.8, 0.42, 10],
    [8, -12, 0.6, 10],
  ] as const) {
    b.sides = sided;
    b.use(radius > 0.5 ? 0xa4a4a4 : CONCRETE, 0x181818);
    b.cylinder(at(u, v, -0.4), at(u, v, FASCIA), radius);
  }

  b.sides = 8;
}

/** The skylights: glass that slopes south from a ridge, over white trusses. */
function skylights(b: ModelBuilder) {
  const [west, east] = [-15.2, -1.1];
  const bays = 13;

  for (let i = 0; i < 7; i++) {
    const ridge = 24.65 - 6.01 * i;
    const [low, high] = [15.58, 16.5];
    const foot = ridge - 3.4;
    const v = (k: number) => west + ((east - west) * k) / bays;

    for (let k = 0; k < bays; k++) {
      const [l, r] = [v(k), v(k + 1)];

      const corners: Vec[] = [
        at(foot, l, low),
        at(foot, r, low),
        at(ridge, r, high),
        at(ridge, l, high),
      ];

      // The trusses under it show through as a zigzag.
      const [p, q, s, t] = corners;
      const other = k % 2;
      b.use(SKYLIGHT[0], 0x8c8c8c);
      sheet(b, other ? [p, q, s] : [p, q, t]);
      b.use(SKYLIGHT[1], 0x747474);
      sheet(b, other ? [p, s, t] : [q, s, t]);
    }

    b.use(WHITE);

    for (let k = 0; k <= bays; k++)
      rod(b, at(foot, v(k), low + 0.05), at(ridge, v(k), high + 0.05), 0.045);

    rod(b, at(ridge, west - 0.08, high), at(ridge, east + 0.08, high), 0.1);
    b.use(0x8c8c8c);

    const back = side(b, [ridge + 0.05, east], [ridge + 0.05, west]);
    patch(back, [0, back.length], [FLAT, high], 0);
    const kerb = side(b, [foot - 0.05, west], [foot - 0.05, east]);
    bar(kerb, [-0.1, kerb.length + 0.1], [FLAT, low + 0.03], 0.1, -0.1);

    for (const [end, beyond] of [
      [west - 0.05, 1],
      [east + 0.05, -1],
    ])
      b.polygon(at((foot + ridge) / 2, end + beyond, FLAT), [
        at(foot, end, FLAT),
        at(ridge, end, FLAT),
        at(ridge, end, high),
        at(foot, end, low),
      ]);
  }
}

function boxRoof(b: ModelBuilder) {
  const [south, north] = LONG;
  const [west, east] = WIDE;
  const well: Span = [0.5, 6.35];
  const end = 6.6;

  b.use(ROOF);
  deck(b, [end, north], WIDE, FLAT);
  deck(b, [south, end], [west, well[0]], FLAT);
  b.use(0x444444);
  rim(b, LONG, WIDE, { top: TOP, floor: FLAT });

  // The plant's in a well, under dark slats.
  b.use(0x3e3e3e);
  deck(b, [south, end], well, 13.9);
  b.use(ZINC);
  block(b, [south, end + 0.2], [well[0] - 0.12, well[0] + 0.12], [13.9, TOP]);
  block(b, [end, end + 0.25], [well[0], east], [13.9, TOP]);
  b.use(0x5a5a5a);

  for (let u = south + 1.1; u < end; u += 0.55)
    if (u < -8 || u > 4.6)
      deck(b, [u, u + 0.16], [well[0] + 0.1, east - 0.3], 15.2);

  chiller(b, [-0.9, 4.2], [2.5, 4.7], [13.9, 16.16], [5, 2]);
  chiller(b, [-7.3, -2.2], [2.5, 4.7], [13.9, 16.01], [5, 2]);
  chiller(b, [-11.6, -10.4], [1.3, 2.5], [15.2, 15.9], [1, 1]);
  chiller(b, [-12.1, -10.9], [4, 5.2], [15.2, 15.9], [1, 1]);
}

/** The glass roofs on three sides, on white rafters. */
function glassRoofs(b: ModelBuilder, glass: Panes) {
  const [south] = LONG;
  const [west, east] = WIDE;
  const [high, low] = [13.76, 13.45];
  const start = 9.5;

  const slopes: {
    corners: [Place, Place, Place, Place];
    bays: number;
  }[] = [
    // Each from its low edge, left to right as it's seen from outside.
    {
      corners: [
        [start, WEST],
        [SOUTH, WEST],
        [south, west],
        [start, west],
      ],
      bays: 28,
    },
    {
      corners: [
        [SOUTH, WEST],
        [SOUTH, EAST],
        [south, east],
        [south, west],
      ],
      bays: 30,
    },
    {
      corners: [
        [SOUTH, EAST],
        [start, EAST],
        [start, east],
        [south, east],
      ],
      bays: 28,
    },
  ];

  for (const { corners, bays } of slopes) {
    const [p, q, s, t] = corners;

    glass.sheet(
      [at(...p, low), at(...q, low), at(...s, high), at(...t, high)],
      [0, 1, 0],
      1,
      1,
      OVERHEAD
    );

    // Rafters square to the wall, cut short where two slopes meet.
    const [pu, pv] = p;
    const [qu, qv] = q;
    const across = Math.abs(qu - pu) < 0.1;
    b.use(RAFTER);

    for (let k = 0; k <= bays; k++) {
      const u = pu + ((qu - pu) * k) / bays;
      const v = pv + ((qv - pv) * k) / bays;

      const reach = across
        ? Math.min(1, (v - WEST) / (west - WEST), (EAST - v) / (EAST - east))
        : Math.min(1, (u - SOUTH) / (south - SOUTH));

      if (reach < 0.08) continue;

      const to: Place = across
        ? [u + (south - SOUTH) * reach, v]
        : [u, v + (t[1] - pv) * reach];

      rod(
        b,
        at(u, v, low + 0.08),
        at(...to, low + (high - low) * reach + 0.08),
        0.055
      );
    }

    b.use(0x8e8e8e);
    rod(b, at(...p, low), at(...q, low), 0.14);
    b.use(DARK);
    rod(b, at(...t, high), at(...s, high), 0.1);
  }

  b.use(RAFTER);

  for (const [from, to] of [
    [
      [SOUTH, WEST],
      [south, west],
    ],
    [
      [SOUTH, EAST],
      [south, east],
    ],
  ] satisfies [Place, Place][])
    rod(b, at(...from, low + 0.06), at(...to, high + 0.06), 0.08);
}

/** The white roof beside the library and along to Maclaurin. */
function whiteRoof(b: ModelBuilder) {
  const EDGE = 15.9;
  b.use(ROOF_WHITE);
  deck(b, [9.5, FRONT + 0.15], [WIDE[1], LIBRARY], LID);
  deck(b, [SOUTH, 9.5], [EAST, LIBRARY], LID);
  deck(b, [MACLAURIN, SOUTH], [EASTERFIELD, EDGE], LID);
  deck(b, [SOUTH, -15.9], [LIBRARY, EDGE], LID);
  b.use(WHITE, 0x282828);
  deck(b, [9.5, FRONT], [WIDE[1], LIBRARY], LID - 0.95, false);
  deck(b, [SOUTH, 9.5], [EAST, LIBRARY], LID - 0.95, false);
  deck(b, [MACLAURIN, SOUTH], [EASTERFIELD, EDGE], LID - 0.95, false);

  b.use(WHITE);

  for (const [from, to] of [
    [
      [FRONT + 0.15, LIBRARY],
      [FRONT + 0.15, WIDE[1]],
    ],
    [
      [-15.9, EDGE],
      [-15.9, LIBRARY],
    ],
    [
      [MACLAURIN, EDGE],
      [-15.9, EDGE],
    ],
    [
      [-21.2, EASTERFIELD],
      [MACLAURIN, EASTERFIELD],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, from, to);
    bar(wall, [0, wall.length], [LID - 0.95, LID + 0.06], 0.02, -0.3);
  }

  // Towards the library it drops to that roof.
  const east = side(b, [-15.9, LIBRARY], [FRONT, LIBRARY]);
  patch(east, [0, east.length], [10.2, LID], 0);

  // Under the glass roofs' edges.
  b.use(0x9a9a9a);
  const { south, east: long } = sides(b, [SOUTH, 9.5], [WEST, EAST]);
  patch(south, [0, south.length], [LID, 13.4], 0);
  patch(long, [0, long.length], [LID, 13.4], 0);

  const end = side(b, [9.5, EAST], [9.5, WIDE[1]]);
  patch(end, [0, end.length], [LID, 13.7], 0);

  // Its sheets, and a rack of pipes over to the library.
  b.use(0xa4a4a4);

  for (let v = -18; v < EDGE; v += 2.6)
    deck(b, [MACLAURIN + 0.3, SOUTH - 0.9], [v, v + 0.07], LID + 0.02);

  for (const u of [10.2, 10.8, 11.4])
    rod(b, at(u, WIDE[1], LID + 0.4), at(u, LIBRARY + 4, LID + 0.4), 0.06);
}

/** The hall's glass front, its floor and what's in it. */
function hall(b: ModelBuilder, glass: Panes) {
  const pane = (from: Place, to: Place, y: Span, across: number, up = 1) => {
    const wall = side(b, from, to);

    glass.add(wall, { u: [0, wall.length], y }, 0, across, up, CLEAR);

    return wall;
  };

  // Beside the library it's as tall as the roof, and lower under the room.
  const tall = pane([FRONT, LIBRARY], [FRONT, WIDE[1]], [0, LID - 0.95], 4);
  const wide = pane([FRONT, WIDE[1]], [FRONT, EASTERFIELD], [-0.1, 6], 14);
  b.use(DARK);

  for (const y of [3.45, 7.2])
    patch(tall, [0, tall.length], [y, y + 0.14], 0.06);

  seams(tall, [0, tall.length], [0, LID - 0.95], 0.07, 1.8, 0.09);
  seams(wide, [0, wide.length], [-0.1, 6], 0.07, 1.94, 0.09);
  // A floor crosses behind the glass.
  b.use(0x6a6a6a, 0x202020);
  block(b, [-18, FRONT - 0.5], [LIBRARY - 3, LIBRARY], [6.3, 6.9]);

  // The gap beside Easterfield is glazed too, from the skylights' end.
  pane([9.45, WIDE[0]], [9.45, EASTERFIELD], [6, 13.5], 2, 2);

  // By the alley.
  const alley = pane([MACLAURIN, 15.85], [-15.9, 15.85], [1, 11.2], 7, 4);
  b.use(DARK);
  seams(alley, [0, alley.length], [1, 11.2], 0.06, 1.78, 0.08);
  const yard = side(b, [-21.2, EASTERFIELD], [MACLAURIN, EASTERFIELD]);
  b.use(DARK);
  patch(yard, [0, yard.length], [-1, 11.2], 0);

  // The floor, a flight of wide wooden steps, and the floor above them.
  b.use(0x5a5a5a, 0x282828);
  deck(b, [2, FRONT], [EASTERFIELD, LIBRARY], 0.12);
  deck(b, [-8, 2], [EASTERFIELD, LIBRARY], 1.55);
  b.use(0x5a5a5a, 0x2c2c2c);
  deck(b, [MACLAURIN, -12], [EASTERFIELD, 15.8], 4.05);
  b.use(0x868686, 0x363636);

  for (let i = 0; i < 5; i++)
    block(b, [-12 + i * 0.8, -11.2 + i * 0.8], [-14, 5], [1, 4 - i * 0.5]);

  b.use(0x9a9a9a, 0x4c4c4c);
  const back = side(b, [MACLAURIN + 0.2, EASTERFIELD], [MACLAURIN + 0.2, 15.7]);
  patch(back, [0, back.length], [4, 11.2], 0);
  b.use(0x808080, 0xffffff);

  for (let u = -26; u < 18; u += 5)
    deck(b, [u, u + 2.4], [10.6, 10.8], LID - 1, false);

  for (let v = -18; v < 14; v += 5)
    deck(b, [-23.4, -23.2], [v, v + 2.4], LID - 1, false);

  // The way in: a dark glass box, with doors in the middle of its front.
  const [near, far] = [FRONT, 22.2];
  const lobby: Span = [6.95, 12.2];
  const room = sides(b, [near, far], lobby);
  b.use(DARK);
  patch(room.east, [0, far - near], [-0.3, 3.5], 0);
  patch(room.west, [0, far - near], [-0.3, 3.5], 0);
  bar(room.north, [0, room.north.length], [2.95, 3.5], 0.02, -0.4);
  panes(room.north, { u: [0.25, 5], y: [0, 2.95] }, -0.05, {
    frames: 3,
    rails: [1.15],
    frame: 0x2e2e2e,
    lit: 1,
    glow: 0x70,
    seed: 5,
  });
  b.use(0x909090);
  deck(b, [near, far + 0.02], lobby, 3.52);
}

function build() {
  const b = new ModelBuilder();
  const glass = new Panes();
  readingRoom(b, glass);
  skylights(b);
  boxRoof(b);
  glassRoofs(b, glass);
  whiteRoof(b);
  hall(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const theHub: Civic = {
  id: "the-hub",
  name: "Te Huinga, The Hub",
  osm: 252032254,
  site: [1748075.1, 5427620.4, 99.9],
  instead: "building",

  // The roof towards Maclaurin is a block of its own.
  gone: [
    {
      outline: CAMPUS.outline([
        [-28, -20.7],
        [-14.9, -20.7],
        [-14.9, 16.1],
        [-28, 16.1],
      ]),
      high: 14.2,
    },
  ],
  create: build,
};

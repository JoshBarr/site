import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { grounds } from "./dowseGrounds";
import {
  around,
  BLUE,
  block,
  COPING,
  CREAM,
  DARK,
  DECK,
  facing,
  glazed,
  LINE,
  panes,
  place,
  ROOFING,
  SEAL,
  seams,
  stand,
  STEEL,
  type Way,
  WHITE,
} from "./dowsePlan";
import { back } from "./dowseBack";
import { name } from "./dowseSign";
import { Elevation, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Dowse Art Museum in Lower Hutt: the galleries of 1971, and the front
// that Athfield Architects gave them in 2006, with a white box over the door
// and a café behind screens of pierced steel, three of which swing open.
//
// It's the whole building, as the city's block is one flat box in the wrong
// place. Its plan, and the heights of the front and the south side, are off
// Athfield's own drawings, laid on the lidar, which also has the roofs. The
// front is as in photos by Matt Paterson and Simon Devitt (2006 to 2013), Tom
// Ackroyd (2021) and others the owner of this site sent. The black square with
// the museum's name on is newer than all but the last of those, and has taken
// the place of the older signs, which are left out.
//
// The north-east corner is off Stuart Yeates's photo of 2013, without its
// lettering. Guessed: the rest of the north and east sides, which no photo or
// drawing turned up of, and the insides.
//
// The back is in dowseBack.ts, and the deck and steps in dowseGrounds.ts.

/** The front of the white box, and how far back it goes. */
const BOX: Span = [29.3, 45.25];
const PROUD = -2.67;
const BOX_BACK = 9.6;
const BOX_TOP = 8.9;
const UNDER = 3.27;

/** The screens, and the wall behind them. */
const SCREENS: Span = [49.6, 71.2];
const WALL = -0.4;
const SCREEN = 0.44;
const TOP = 7.6;
const COLUMNS = 9;
const ROWS = 6;

/** The columns that open, and by how many rows. */
const OPEN = [3, 5, 7];
const DOORS = 4;

/** How wide the black square with the name on is. */
const SQUARE = 5.63;

/** A sheet of pierced steel: its holes run in rows, some of them broken. */
function pierced(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  seed: number
) {
  const { b } = wall;
  const rows = 9;
  const wide = r - l - 0.16;

  b.use(0x565656, 0x161616);

  for (let i = 0; i < rows; i++) {
    const y = low + ((high - low) * (i + 0.5)) / rows;

    // Every third runs right across, and between them are short runs.
    const runs: Span[] =
      i % 3 === 1
        ? [[0, 1]]
        : [0, 1, 2].map((k): Span => {
            const from = ((seed * 7 + i * 5 + k * 11) % 9) / 40;

            return [k / 3 + from * 0.7, k / 3 + from * 0.7 + 0.19];
          });

    for (const [s, e] of runs)
      wall.face(
        [
          [l + 0.08 + wide * s, y - 0.016, v],
          [l + 0.08 + wide * Math.min(e, 1), y - 0.016, v],
          [l + 0.08 + wide * Math.min(e, 1), y + 0.016, v],
          [l + 0.08 + wide * s, y + 0.016, v],
        ],
        [0, 0, 1]
      );
  }
}

function screens(b: ModelBuilder, glass: PaneBuilder) {
  const front = facing(b, "west", SCREENS, WALL);
  const wide = front.length / COLUMNS;
  const rise = (TOP - DECK - 0.04) / ROWS;
  const row = (i: number) => DECK + 0.04 + rise * i;

  const holes = OPEN.map((c) => ({
    u: [wide * c + 0.12, wide * (c + 1) - 0.12] as const,
    y: [DECK, 3.2] as const,
  }));

  b.use(BLUE);
  front.skin([0, front.length], [DECK - 0.1, TOP - 0.15], 0, holes, -0.12);

  holes.forEach(({ u, y }, i) => {
    glazed(b, glass, front, {
      u,
      rows: [...y],
      across: 2,
      deep: 4.6,
      seed: 41 + i * 7,
    });
    b.use(STEEL);
    front.surround({ u, y }, 0.05, 0.03, -0.1);
  });

  for (let c = 0; c < COLUMNS; c++)
    for (let i = 0; i < ROWS; i++) {
      if (OPEN.includes(c) && i < DOORS) continue;

      const u: Span = [wide * c + 0.03, wide * (c + 1) - 0.03];
      const y: Span = [row(i) + 0.012, row(i + 1) - 0.012];

      b.use(i % 2 ? 0x828282 : 0x7c7c7c);
      front.block(u, y, SCREEN, SCREEN - 0.04);
      pierced(front, u, y, SCREEN + 0.004, c * 3 + i);
    }

  // The posts they're fixed to, in shadow between them.
  b.use(DARK);

  for (let c = 0; c <= COLUMNS; c++)
    front.block(
      around(Math.min(Math.max(wide * c, 0.06), front.length - 0.06), 0.05),
      [DECK, TOP - 0.1],
      SCREEN - 0.05,
      0,
      "upright"
    );

  // Those that open swing on their south sides, and stand straight out.
  const out = WALL - SCREEN;
  const y: Span = [row(0) + 0.03, row(DOORS) - 0.02];

  for (const c of OPEN) {
    const hinge = SCREENS[0] + wide * (c + 1) - 0.08;
    const tip = hinge - 0.2;
    const reach = wide - 0.14;

    const south = new Elevation(
      b,
      place(tip, out - reach),
      place(hinge, out - 0.02)
    );

    const north = new Elevation(
      b,
      place(hinge - 0.1, out - 0.02),
      place(tip - 0.1, out - reach)
    );

    const { length } = south;

    for (let i = 0; i < DOORS; i++) {
      const own: Span = [
        i ? row(i) + 0.012 : y[0],
        i === DOORS - 1 ? y[1] : row(i + 1) - 0.012,
      ];

      b.use(i % 2 ? 0x767676 : 0x707070);
      south.block([0.08, length], own, 0, -0.03);
      pierced(south, [0.08, length], own, 0.004, c + i * 2);
      pierced(north, [0, length - 0.08], own, -0.06, c + i * 2);
    }

    // Its frame shows from behind.
    b.use(0xb0b0b0);
    south.block([0, 0.08], y, 0.01, -0.12);
    north.block([0, 0.07], y, 0, -0.07);

    for (let i = 0; i <= DOORS; i++)
      north.block(
        [0, length],
        around(y[0] + ((y[1] - y[0]) * i) / DOORS, 0.03),
        0,
        -0.07
      );
    b.use(DARK);
    b.cylinder(
      south.at([0.05, DECK, -0.06]),
      south.at([0.05, y[0], -0.06]),
      0.03
    );
  }

  // They go round the corner, on to the end.
  const end = facing(b, "south", [out, 1.06], SCREENS[1] + 0.12);

  for (let i = 0; i < ROWS; i++) {
    const own: Span = [row(i) + 0.012, row(i + 1) - 0.012];

    b.use(i % 2 ? 0x767676 : 0x707070);
    end.block([0, end.length], own, 0.04, 0);
    pierced(end, [0, end.length], own, 0.044, i + 5);
  }
}

/** The café's end and roof, and the link between it and the white box. */
function cafe(b: ModelBuilder, glass: PaneBuilder) {
  const end = facing(b, "south", [WALL, 5.4], SCREENS[1]);
  const sliding: Span = [1.5, 4.55];
  const tall: Span = [4.6, 5.7];
  const low: Span = [DECK, 3.1];

  b.use(BLUE);
  end.skin(
    [0, end.length],
    [-0.4, TOP - 0.15],
    0,
    [
      { u: sliding, y: low },
      { u: tall, y: [3.64, 6.6] },
    ],
    -0.15
  );
  glazed(b, glass, end, {
    u: sliding,
    rows: [...low],
    across: 2,
    deep: 6,
    seed: 77,
  });
  glazed(b, glass, end, {
    u: tall,
    rows: [3.64, 6.6],
    across: 1,
    deep: 4,
    seed: 78,
  });
  b.use(STEEL);
  end.surround({ u: sliding, y: low }, 0.06, 0.03, -0.1);
  end.surround({ u: tall, y: [3.64, 6.6] }, 0.06, 0.03, -0.1);
  seams(end, [1.5, 3], [3.2, TOP - 0.2]);

  const rear = facing(b, "east", [66.3, SCREENS[1]], 5.4);
  b.use(BLUE);
  rear.skin([0, rear.length], [-0.4, TOP - 0.15], 0, []);

  // The link stands on nothing, over a way in.
  const link = facing(b, "west", [BOX[1], SCREENS[0]], -0.74);
  const window: Span = [0.12, link.length - 0.1];
  const sill: Span = [3.78, 5.35];

  b.use(BLUE);
  link.skin(
    [0, link.length],
    [UNDER, TOP - 0.15],
    0,
    [{ u: window, y: sill }],
    -0.15
  );
  glazed(b, glass, link, {
    u: window,
    rows: [...sill],
    across: 3,
    deep: 4.5,
    seed: 52,
  });
  b.use(STEEL);
  link.surround({ u: window, y: sill }, 0.05, 0.04, -0.1);
  seams(link, [1.45, 2.9], [5.42, TOP - 0.2]);

  b.use(0x7a7a7a);
  b.quad(
    stand(47, 9, 0),
    stand(BOX[1], UNDER, -0.74),
    stand(SCREENS[0], UNDER, -0.74),
    stand(SCREENS[0], UNDER, 0.9),
    stand(BOX[1], UNDER, 0.9)
  );

  const way = facing(b, "west", [BOX[1], SCREENS[0]], 0.8);
  glazed(b, glass, way, {
    u: [0.1, way.length - 0.1],
    rows: [DECK, 3.2],
    across: 3,
    deep: 4,
    seed: 53,
  });
  b.use(DARK);
  block(b, [SCREENS[0], SCREENS[0] + 0.1], [DECK, UNDER], [-0.8, 0.8]);

  // One roof over both, with a dark edge.
  b.use(ROOFING);
  block(b, [BOX[1], SCREENS[1]], [TOP - 0.3, TOP - 0.12], [-0.6, 5.4]);
  b.use(COPING);

  for (const wall of [end, link, rear])
    wall.block([0, wall.length], [TOP - 0.15, TOP], 0.03, -0.12);
  block(b, SCREENS, [TOP - 0.02, TOP + 0.02], [WALL - SCREEN, WALL]);
  facing(b, "west", SCREENS, WALL).block(
    [0, SCREENS[1] - SCREENS[0]],
    [TOP - 0.15, TOP],
    0.03,
    -0.12
  );
}

/** The white box, with the museum's name on its north end. */
function box(b: ModelBuilder) {
  const sides: [Way, Span, number][] = [
    ["west", BOX, PROUD],
    ["north", [PROUD, BOX_BACK], BOX[0]],
    ["south", [PROUD, BOX_BACK], BOX[1]],
    ["east", BOX, BOX_BACK],
  ];

  for (const [way, span, at] of sides) {
    const wall = facing(b, way, span, at);
    const { length } = wall;

    b.use(WHITE);
    wall.skin([0, length], [UNDER, BOX_TOP - 0.08], 0, []);
    seams(
      wall,
      Array.from(
        { length: Math.floor((length - 0.2) / 1.2) },
        (_, i) => 0.82 + i * 1.2
      ).filter((u) => u < length - 0.2),
      [UNDER, BOX_TOP - 0.08],
      [6.18]
    );
    b.use(COPING);
    wall.block([-0.04, length + 0.04], [BOX_TOP - 0.08, BOX_TOP], 0.04, -0.3);
    b.use(WHITE);
    wall.face(
      [
        [0, 7.7, -0.3],
        [length, 7.7, -0.3],
        [length, BOX_TOP - 0.08, -0.3],
        [0, BOX_TOP - 0.08, -0.3],
      ],
      [0, 0, -1]
    );
  }

  // Dark red boards underneath, and the roof well down inside.
  b.use(0x484848, 0x202020);
  b.quad(
    stand(37, 9, 0),
    stand(BOX[0], UNDER, PROUD),
    stand(BOX[1], UNDER, PROUD),
    stand(BOX[1], UNDER, 1),
    stand(BOX[0], UNDER, 1)
  );
  b.use(SEAL);
  b.quad(
    stand(37, 0, 3),
    stand(BOX[0], 7.8, PROUD),
    stand(BOX[1], 7.8, PROUD),
    stand(BOX[1], 7.8, BOX_BACK),
    stand(BOX[0], 7.8, BOX_BACK)
  );

  // The machines on it.
  for (const [u, y, d] of [
    [
      [34, 37.6],
      [7.8, 9.3],
      [2.6, 8.4],
    ],
    [
      [30, 33.2],
      [7.8, 8.6],
      [-1.4, 1],
    ],
    [
      [30.2, 31.2],
      [7.8, 8.5],
      [1, 8],
    ],
    [
      [38.4, 43],
      [7.8, 8.5],
      [-1.5, 0.4],
    ],
    [
      [39.6, 40.6],
      [7.8, 8.6],
      [0.4, 6],
    ],
    [
      [41.6, 44],
      [7.8, 8.75],
      [2.4, 5.6],
    ],
  ] satisfies [Span, Span, Span][]) {
    b.use(0xa4a4a4);
    block(b, u, y, d);
  }

  const front = facing(b, "west", BOX, PROUD);

  b.use(0x3c3c3c);
  front.face(
    [
      [0, UNDER, 0.012],
      [SQUARE, UNDER, 0.012],
      [SQUARE, BOX_TOP - 0.08, 0.012],
      [0, BOX_TOP - 0.08, 0.012],
    ],
    [0, 0, 1]
  );
  b.use(0x4a4a4a);

  for (const u of [0.82, 2.02, 3.22, 4.42])
    front.face(
      [
        [u, UNDER, 0.016],
        [u + 0.02, UNDER, 0.016],
        [u + 0.02, BOX_TOP - 0.08, 0.016],
        [u, BOX_TOP - 0.08, 0.016],
      ],
      [0, 0, 1]
    );

  b.use(0xd2d2d2, 0x2a2a2a);
  name(front, 0.024);
  b.use(DARK);

  for (const u of [3.86, 12.15])
    front.disc(u, 7.25, 0.09, 0.14, { sides: 8, back: 0 });
}

/** Under the box: the way in, and the foyer's glass. */
function foyer(b: ModelBuilder, glass: PaneBuilder) {
  const doors = facing(b, "west", [BOX[0], 36.9], 0.9);

  glazed(b, glass, doors, {
    u: [0.06, doors.length - 0.06],
    rows: [DECK, 3.24],
    across: 5,
    deep: 4.5,
    seed: 11,
    look: { tone: 0.3, day: 0.62, night: 0.2, mesh: 0 },
  });

  const front = facing(b, "west", [36.9, 45.05], PROUD + 0.12);
  glazed(b, glass, front, {
    u: [0.05, 5.55],
    rows: [DECK, 3.24],
    across: 4,
    deep: 3.2,
    seed: 12,
  });
  b.use(0x6c6c6c, 0x5a5a5a);
  front.block([5.55, 8.12], [DECK, 3.24], -0.06, -0.1);
  panes(glass, front, [5.55, 8.12], [DECK, 3.24], 2, {
    tone: 0.55,
    day: 0.88,
    night: 0.55,
    mesh: 0,
  });

  const side = facing(b, "north", [PROUD + 0.12, 0.9], 36.9);
  panes(glass, side, [0.05, side.length - 0.05], [DECK, 3.24], 3, {
    tone: 0.05,
    day: 0.55,
    night: 0.12,
    mesh: 0,
  });

  // The south end's glass is dark and frosted, over the lift.
  const lift = facing(b, "south", [PROUD + 0.12, 0.8], 45.05);
  b.use(0x3a3a3a, 0x141414);
  lift.block([0, lift.length], [DECK, 3.24], -0.06, -0.1);
  panes(glass, lift, [0, lift.length], [DECK, 3.24], 2, {
    tone: 0.16,
    day: 0.85,
    night: 0.5,
    mesh: 0,
  });

  b.use(0xa8a8a8);

  for (const u of [0.05, 5.55, 8.1])
    front.block(around(u, 0.05), [DECK, UNDER], 0.03, -0.08, "upright");
  front.block([0, 8.15], [3.18, UNDER], 0.02, -0.08);

  b.use(0x7a7a7a);
  block(b, [28.1, BOX[0]], [0, 5.44], [0.6, 0.95]);
}

/** The old galleries' front and north side, that a wide band runs round. */
function north(b: ModelBuilder, glass: PaneBuilder) {
  const SOFFIT = 5.44;
  const EAVES = 7.05;
  const DEEP = 38.1;
  const LONG = 28.4;
  const SILL = 3.38;
  const inset = 0.7;

  const front = facing(b, "west", [0, LONG], 0);
  const side = facing(b, "north", [0, DEEP], 0);
  const back = facing(b, "east", [0, LONG], DEEP);
  const along = (d: number) => DEEP - d;

  b.use(CREAM);

  for (const wall of [front, side, back])
    wall.skin([0, wall.length], [SOFFIT, EAVES - 0.2], 0, []);
  b.use(COPING);

  for (const wall of [front, side, back])
    wall.block([-0.05, wall.length + 0.05], [EAVES - 0.2, EAVES], 0.05, -0.2);

  b.use(CREAM);
  b.quad(
    stand(14, 9, 19),
    stand(0, SOFFIT, 0),
    stand(LONG, SOFFIT, 0),
    stand(LONG, SOFFIT, DEEP),
    stand(0, SOFFIT, DEEP)
  );

  // Below it the walls stand out in panels, and there's glass between them.
  block(b, [5.35, 23.65], [0.3, SOFFIT], [0, inset + 0.05]);
  block(b, [0, inset + 0.05], [0.1, SOFFIT], [5.4, 21]);
  block(b, [0, inset + 0.05], [0.1, SOFFIT], [26.1, 35.1]);
  block(b, [3.1, LONG], [0.1, SOFFIT], [37, DEEP]);
  b.use(0x747474);
  block(b, [0.3, LONG], [-0.5, 0.32], [0.3, 1]);
  block(b, [0.3, 1], [-0.5, 0.3], [0.3, DEEP - 0.3]);
  block(b, [0.3, LONG], [-0.5, 0.3], [DEEP - 1, DEEP - 0.3]);
  seams(
    front,
    Array.from({ length: 7 }, (_, i) => 7.64 + i * 2.33),
    [0.3, SOFFIT],
    [],
    0.004
  );
  seams(
    front,
    Array.from({ length: 12 }, (_, i) => 0.65 + i * 2.33),
    [SOFFIT, EAVES - 0.2]
  );
  seams(
    side,
    Array.from({ length: 16 }, (_, i) => 1.2 + i * 2.33),
    [SOFFIT, EAVES - 0.2]
  );

  const inner = facing(b, "west", [inset, LONG], inset);
  const flank = facing(b, "north", [inset, DEEP - 0.8], inset);
  const span = (from: number, to: number): Span => [from - inset, to - inset];

  const rows = [0.6, 2.77, 3.27, SOFFIT - 0.05];

  for (const [wall, u, across, seed] of [
    [inner, span(1, 5.16), 4, 21],
    [inner, span(23.9, 28.05), 4, 22],
    [
      flank,
      [flank.length - (5.1 - inset), flank.length - (0.98 - inset)],
      4,
      23,
    ],
  ] satisfies [Elevation, Span, number, number][]) {
    b.use(0x7a7a7a);
    wall.block([u[0] - 0.3, u[1] + 0.2], [0.2, 0.6], 0, -0.2);
    glazed(b, glass, wall, { u, rows, across, deep: 4, seed });
    b.use(0xb4b4b4);

    for (let i = 0; i <= across; i++)
      wall.block(
        around(u[0] + ((u[1] - u[0]) * i) / across, 0.035),
        [0.6, SOFFIT],
        0.03,
        -0.06,
        "upright"
      );

    for (const y of rows)
      wall.block([u[0], u[1]], around(y, 0.035), 0.03, -0.06);
  }

  // The square posts at the corners.
  b.use(CREAM);

  for (const [u, d] of [
    [0.45, 0.45],
    [5.2, 0.6],
    [23.8, 0.6],
    [0.6, 5.25],
  ])
    block(b, around(u, 0.2), [0, SOFFIT], around(d, 0.2));

  // Its other side, over the lower roofs.
  facing(b, "south", [0, DEEP], LONG).skin([0, DEEP], [-0.4, EAVES], 0, []);

  // A way out down some steps, by a window.
  const from = along(23.6) - 0.8;
  b.use(0x464646, 0x101010);
  flank.block([from - 2.6, from + 2.7], [-0.4, SOFFIT], -0.05, -0.1);
  flank.block([from, from + 2.35], [0.35, SOFFIT], 0, -0.1);
  flank.block([from - 2.4, from - 0.1], [0.35, SOFFIT], 0, -0.1);
  panes(glass, flank, [from, from + 2.35], [0.45, 2.75], 2);
  panes(glass, flank, [from, from + 2.35], [2.85, SOFFIT], 2);
  panes(glass, flank, [from - 2.4, from - 0.1], [0.45, SOFFIT], 2);
  b.use(SEAL);

  for (let i = 0; i < 3; i++)
    block(b, [-0.9 + i * 0.35, 0.7], [-0.4, 0.12 * (i + 1)], [21.1, 23.8]);

  // The corner: black glass over a sill, and boarded up below it, level with
  // the walls either side. A black band goes on from there, that had the name
  // on.
  const corner = facing(b, "east", [0.1, 3.15], DEEP - 0.04);
  const other = facing(b, "north", [35.1, DEEP - 0.1], 0.04);

  for (const wall of [corner, other]) {
    const { length } = wall;

    b.use(0x3a3a3a);
    wall.block([0, length], [SILL, SOFFIT], -0.02, -0.1);
    panes(glass, wall, [0, length], [SILL, SOFFIT], 3);
    b.use(COPING);
    wall.block([0, length], [SILL - 0.45, SILL], 0.2, -0.1);
    wall.block([0, length], [0, 0.3], 0.14, -0.1);
    wall.block([0, length], [SOFFIT - 0.06, SOFFIT], 0.07, 0);
    b.use(CREAM);
    wall.block([0, length], [0.3, SILL - 0.45], 0, -0.1);
    b.use(0x747474);

    for (let i = 0; i <= 3; i++)
      wall.block(
        around((length * i) / 3, 0.03),
        [0.3, SOFFIT],
        0.03,
        0,
        "upright"
      );
  }

  b.use(COPING);
  block(b, around(0.14, 0.2), [0, SOFFIT], around(DEEP - 0.14, 0.2));
  block(b, around(0.12, 0.28), [SILL - 0.45, SILL], around(DEEP - 0.12, 0.28));
  b.use(0x3a3a3a);

  const strip = (wall: Elevation, [l, r]: Span) =>
    wall.face(
      [
        [l, SILL, 0.012],
        [r, SILL, 0.012],
        [r, SOFFIT, 0.012],
        [l, SOFFIT, 0.012],
      ],
      [0, 0, 1]
    );

  strip(back, [LONG - 10.1, LONG - 3.15]);
  strip(side, [along(35.1), along(31)]);

  roof(b, LONG, DEEP, EAVES);
}

/** A low hipped roof, with panels for the sun on its south side. */
function roof(b: ModelBuilder, long: number, deep: number, eaves: number) {
  const ridge: [Vec, Vec] = [stand(14.3, 7.8, 14.3), stand(14.3, 7.8, 25)];

  const [a, c, e, f] = [
    stand(0, eaves - 0.04, 0),
    stand(long, eaves - 0.04, 0),
    stand(long, eaves - 0.04, deep),
    stand(0, eaves - 0.04, deep),
  ];

  const inside = stand(14.3, 2, 19);

  b.use(ROOFING);
  b.triangle(inside, a, c, ridge[0]);
  b.quad(inside, c, e, ridge[1], ridge[0]);
  b.triangle(inside, e, f, ridge[1]);
  b.quad(inside, f, a, ridge[0], ridge[1]);

  const over = (u: number) => eaves + ((long - u) / (long - 14.3)) * 0.75;

  b.use(0x3a3a3a);

  for (const [u, d] of [
    [
      [14.7, 16.3],
      [16.7, 25.1],
    ],
    [
      [19.2, 20.8],
      [21.5, 29.4],
    ],
    [
      [24, 25.6],
      [19, 30.8],
    ],
  ] satisfies [Span, Span][])
    b.loft([
      [
        stand(u[0], over(u[0]) + 0.1, d[0]),
        stand(u[1], over(u[1]) + 0.1, d[0]),
        stand(u[1], over(u[1]) + 0.1, d[1]),
        stand(u[0], over(u[0]) + 0.1, d[1]),
      ],
      [
        stand(u[0], over(u[0]) + 0.16, d[0]),
        stand(u[1], over(u[1]) + 0.16, d[0]),
        stand(u[1], over(u[1]) + 0.16, d[1]),
        stand(u[0], over(u[0]) + 0.16, d[1]),
      ],
    ]);

  // Trays of cable, and what they go to.
  b.use(LINE);

  for (const [u, d] of [
    [
      [26.9, 27.5],
      [8, 32],
    ],
    [
      [20.4, 27.5],
      [32, 32.6],
    ],
    [
      [20.4, 21],
      [32.6, 38],
    ],
  ] satisfies [Span, Span][])
    block(b, u, [eaves - 0.1, eaves + 0.45], d);
  b.use(0xa4a4a4);
  block(b, [23.2, 25], [eaves, 8.1], [34.6, 36.4]);
  block(b, [26, 27], [eaves, 7.8], [34, 37.4]);
}

function create() {
  const solid = new ModelBuilder();
  const glass = new PaneBuilder();

  north(solid, glass);
  box(solid);
  foyer(solid, glass);
  cafe(solid, glass);
  screens(solid, glass);
  back(solid, glass);
  grounds(solid);

  return { solid: solid.build(), glass: glass.build() };
}

export const dowse: Civic = {
  id: "dowse",
  name: "The Dowse Art Museum",
  osm: 167957697,
  site: [1759656.8, 5435975, 3.89],
  instead: "building",
  create,
};

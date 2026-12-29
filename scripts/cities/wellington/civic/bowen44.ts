import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { atrium } from "./bowenAtrium";
import {
  blade,
  block,
  BRONZE,
  chillers,
  CONCRETE,
  curtain,
  DARK_BRONZE,
  downlights,
  finned,
  ground,
  laid,
  offices,
  PALE,
  parapet,
  RIBBED,
  ROOF,
  SHADE,
  sheet,
  sides,
  SITE,
  SOFFIT,
  splayed,
  STONE,
  up,
} from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 44 Bowen Street (Tennent Brown Architects, 2023): six floors of dark glass
// over a street that climbs past it, with a front in five steps that follows
// the street's curve. 40 Bowen Street (bowen40.ts) shares its atrium.
//
// Laid out from the architects' photos on the New Zealand Institute of
// Architects' site (2024): each one's camera was worked out from the corners
// of the buildings round it, and its walls flattened to metres. The roof and
// plant are off the council's lidar and its aerial photos of 2025. The survey
// of 2022 has it half built.
//
// Guessed: the north side, the fins on the east, how far back the open corner
// at the north west goes, and the rooms. The signs of who's in it are left
// out, on purpose.

const NORTH_WEST: Place = [-33.8, -53.9];
const SOUTH_WEST: Place = [-37.2, -9.9];
const SOUTH_EAST: Place = [-7.1, 11.7];
const NORTH_EAST: Place = [-4.3, -52.6];

/** The front's steps from west to east: each bay's end, then the next's start. */
const STEPS: readonly (readonly [Place, Place])[] = [
  [
    [-31.4, -6.9],
    [-31.3, -5.6],
  ],
  [
    [-25.55, -2.4],
    [-25.45, -1.25],
  ],
  [
    [-19.6, 1.9],
    [-19.45, 3.15],
  ],
  [
    [-13.7, 6.4],
    [-13.55, 7.6],
  ],
];

const FRONT: readonly Place[] = [SOUTH_WEST, ...STEPS.flat(), SOUTH_EAST];
const OUTLINE: readonly Place[] = [NORTH_WEST, ...FRONT, NORTH_EAST];

/** Where the top floor stops, for a terrace in its north east corner. */
const NOTCH: readonly [Place, Place, Place] = [
  [-25, -53.5],
  [-25.3, -46.7],
  [-4.55, -45.8],
];

const UPPER: readonly Place[] = [
  NORTH_WEST,
  ...FRONT,
  NOTCH[2],
  NOTCH[1],
  NOTCH[0],
];

const FLOORS = [27, 31, 35, 39, 43];
const TOP_FLOOR = 47;
const FOOT = 25.45;
const HEAD = 51.3;
const DECK = 50.5;
const TERRACE = 47.4;

/** Fins step along by a pane every two floors. */
const GROUPS: readonly Span[] = [
  [43, HEAD],
  [35, 43],
  [FOOT, 35],
];

const WEST_FINS = [1.7, 7.5, 13.3, 19.1, 25.7, 32.3, 38.7];
const WEST_BETWEEN = [3.25, 9.05, 14.9, 20.7, 27.25, 33.8, 40.2];

/** The ground floor, in under the rest. */
const LOW_WEST: Place = [-36.1, -11.9];
const LOW_NORTH: Place = [-32.75, -53];
const LOW_CORNER: Place = [-10.2, 7.2];
const LOW_EAST: Place = [-7, 5.4];

/** How far the open corner goes, along the west side and in from it. */
const OPEN = 10.6;
const UNDER = 21.5;

const CORE: readonly Place[] = [
  [-24.8, -43.5],
  [-27.2, -13.5],
  [-15.6, -5.5],
  [-13.4, -42.8],
];

/** Precast on the east side, where the stairs and lifts are. */
const PRECAST: Span = [32.7, 48.3];

function front(b: ModelBuilder, glass: PaneBuilder) {
  for (let i = 1; i < FRONT.length; i++) {
    const wall = new Elevation(b, FRONT[i - 1], FRONT[i]);
    const bay = i % 2 === 1;

    curtain(wall, glass, [0, wall.length], [FOOT, HEAD], {
      pane: wall.length / (bay ? 4 : 1),
    });

    if (bay && i > 1) blade(b, wall, 0.05, [up(FOOT), up(HEAD - 1.1)]);
  }
}

function west(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, NORTH_WEST, SOUTH_WEST);

  finned(
    wall,
    glass,
    [0, wall.length],
    GROUPS.map((y, i) => ({ y, fins: i === 1 ? WEST_BETWEEN : WEST_FINS }))
  );
}

/** Panels a storey high, with rough strips between them and a few slots. */
function precast(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const foot = ground(16);
  b.use(CONCRETE);
  patch(wall, [l, r], [foot, up(TERRACE)], 0.02);

  if (up(HEAD) > up(TERRACE))
    patch(wall, [l, r], [up(TERRACE), up(HEAD)], 0.02);

  for (let floor = 19, row = 0; floor < HEAD - 1; floor += 4, row++) {
    const [low, high] = [up(floor), up(Math.min(floor + 4, HEAD))];
    b.use(SHADE);
    patch(wall, [l, r], [low - 0.02, low + 0.02], 0.03);

    const strips = row % 2 ? [2.2, 7, 11.3, 14.1] : [1.5, 4.25, 7.75, 12.6];

    strips.forEach((u, i) => {
      b.use(STONE);
      patch(wall, [l + u, l + u + 0.72], [low, high], 0.03);

      if (i !== (row % 2 ? 1 : 2)) return;
      b.use(0x4a4a4a, 0x7a7a7a);
      patch(wall, [l + u + 0.08, l + u + 0.64], [low, low + 1.95], 0.04);
    });
  }
}

function east(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, SOUTH_EAST, NORTH_EAST);
  const [from, to] = PRECAST;
  const notch = (SOUTH_EAST[1] - NOTCH[2][1]) * 1.001;

  finned(
    wall,
    glass,
    [0, from],
    GROUPS.map((y, i) => ({
      y,
      fins: i === 1 ? [4.5, 10.7, 16.9, 23.1] : [3, 9.2, 15.4, 21.6, 27.8],
    }))
  );
  precast(wall, [from, to]);

  for (const y of GROUPS)
    finned(
      wall,
      glass,
      [to, notch],
      [{ y, fins: y[0] === 35 ? [53.4] : [51.9] }]
    );

  // Lower past the terrace.
  for (const y of GROUPS) {
    const high = Math.min(y[1], TERRACE);
    finned(wall, glass, [notch, wall.length], [{ y: [y[0], high], fins: [] }]);
  }

  // It comes straight down to the lane north of the atrium.
  curtain(wall, glass, [18, from], [18.2, FOOT]);
  b.use(STONE);
  patch(wall, [18, from], [ground(16), up(18.2)], 0.02);
  patch(wall, [to, wall.length], [ground(15.6), up(21.5)], 0.02);
  curtain(wall, glass, [to, wall.length], [21.5, FOOT]);
}

function north(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, NORTH_EAST, NORTH_WEST);
  const notch = NORTH_EAST[0] - NOTCH[0][0];

  for (const [i, y] of GROUPS.entries()) {
    const fins =
      i === 1 ? [4.4, 10.2, 16, 21.8, 26.2] : [2.9, 8.7, 14.5, 20.9, 24.7];

    finned(
      wall,
      glass,
      [0, notch],
      [{ y: [y[0], Math.min(y[1], TERRACE)], fins }]
    );
    finned(wall, glass, [notch, wall.length], [{ y, fins }]);
  }
}

/** The floor at the street, and the one over it, both set in under the rest. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  b.use(SOFFIT);
  sheet(b, OUTLINE, up(FOOT), "down");

  // Along Bowen Street: a plinth where the street's high, then glass to it.
  const low = new Elevation(b, LOW_WEST, LOW_CORNER);
  curtain(low, glass, [0, low.length], [21.6, FOOT], { floor: 21.9 });
  curtain(low, glass, [9.2, low.length], [17.4, 21.6], { floor: 21.9 });
  b.use(CONCRETE);
  low.block([0, 9.2], [ground(17.6), up(21.6)], 0.06, -0.1);
  b.use(DARK_BRONZE);
  low.block([9.2, low.length], [up(21.45), up(21.6)], 0.08);

  const door = new Elevation(b, LOW_CORNER, LOW_EAST);
  curtain(door, glass, [0, door.length], [17.4, FOOT], {
    pane: 1.3,
    floor: 21.9,
  });
  b.use(DARK_BRONZE);
  door.block([0, door.length], [up(20.7), up(21.5)], 0.08);

  // Down the west side, and open at its north end on two posts.
  const side = new Elevation(b, LOW_NORTH, LOW_WEST);
  curtain(side, glass, [0, side.length], [UNDER, FOOT], { floor: 21.9 });
  curtain(side, glass, [OPEN, side.length], [18.5, UNDER], { floor: 21.9 });
  b.use(CONCRETE);
  side.block([OPEN, side.length], [ground(16), up(18.5)], 0.1, -0.1);

  const deep = 9;

  const under: Place[] = [
    LOW_NORTH,
    side.place(OPEN, 0),
    side.place(OPEN, -deep),
    side.place(0, -deep),
  ];

  b.use(SOFFIT);
  sheet(b, under, up(UNDER) - 0.02, "down");
  b.use(CONCRETE);

  for (const [p, q] of [
    [under[1], under[2]],
    [under[2], under[3]],
  ])
    board(b, p, q, [ground(15.6), up(UNDER)], 0.2);

  b.use(DARK_BRONZE);

  for (const u of [0.3, 6.9]) {
    const [x, z] = side.place(u, -0.3);
    b.cylinder([x, ground(15.6), z], [x, up(UNDER), z], 0.22);
  }

  // Its north side is a wall, with a door for cars in it.
  const back = new Elevation(b, [-4.4, -51.7], LOW_NORTH);
  curtain(back, glass, [0, back.length], [UNDER, FOOT]);
  b.use(STONE);
  patch(back, [0, back.length - deep], [ground(15.4), up(UNDER)], 0);
  b.use(SHADE);
  patch(back, [6, 11], [ground(15.4), up(19.6)], 0.03);

  // Inside, and lamps in the soffit all the way along.
  const room: Place[] = [
    side.place(OPEN, 0),
    LOW_WEST,
    LOW_CORNER,
    LOW_EAST,
    [-5.2, -35],
  ];

  offices(b, room, CORE, 17.9, { tall: 3.5, desks: false });

  // The ground's higher than that by the street, where the scene has it.
  b.use(0x4c4c4c, 0x202020);
  laid(
    b,
    [
      [
        [-28.5, 0.5, -20],
        [-7.4, 0.45, -20],
      ],
      [
        [-28, 1.3, -5.8],
        [-10.4, 0.5, 6.8],
      ],
    ],
    1
  );
  offices(
    b,
    [LOW_NORTH, LOW_WEST, LOW_CORNER, LOW_EAST, [-4.5, -51.7]],
    CORE,
    UNDER + 0.4,
    { tall: 3.45, desks: false }
  );

  downlights(b, [-34.4, -9.6], [-9.3, 9.1], up(FOOT));
  downlights(b, [-33.2, -7.6], [-8.6, 10.3], up(FOOT), 5.2);

  const way: Place = [0.795, 0.606];

  for (const [place, height] of [
    [[-32.6, -9], 19],
    [[-22.1, -0.9], 18.6],
    [[-11.6, 7], 18.1],
  ] satisfies [Place, number][])
    splayed(b, place, ground(height), up(FOOT), way);
}

function terrace(b: ModelBuilder, glass: PaneBuilder) {
  const [edge, corner, end] = NOTCH;
  const floor = up(TOP_FLOOR) + 0.1;
  b.use(0x969696);
  sheet(b, [edge, corner, end, NORTH_EAST], floor, "up");
  b.use(RIBBED);

  for (const [p, q] of [
    [edge, NORTH_EAST],
    [NORTH_EAST, end],
  ])
    board(b, p, q, [floor - 0.2, up(TERRACE)], 0.3);

  // Glass doors on to it.
  for (const wall of [
    new Elevation(b, edge, corner),
    new Elevation(b, end, corner),
  ]) {
    curtain(wall, glass, [0, wall.length], [TOP_FLOOR + 0.1, HEAD]);
  }

  // A balustrade well in from the edge.
  const rail: Place[] = [
    [-24.7, -51.7],
    [-6.6, -50.9],
    [-6.35, -46],
  ];

  for (let i = 1; i < rail.length; i++) {
    const [p, q] = [rail[i - 1], rail[i]];
    b.use(DARK_BRONZE);
    board(b, p, q, [floor + 1.05, floor + 1.12], 0.07);

    const run = new Elevation(b, p, q);

    for (let u = 0; u < run.length; u += 1.8)
      board(
        b,
        run.place(u, 0),
        run.place(u + 0.05, 0),
        [floor, floor + 1.05],
        0.05
      );
  }

  for (const x of [-19.8, -17.3, -11.4]) {
    const z = -48.6;
    b.use(0x7c7c7c);
    b.box([x - 0.9, floor + 0.68, z - 0.4], [x + 0.9, floor + 0.75, z + 0.4]);

    for (const side of [-1, 1])
      b.box(
        [x - 0.9, floor + 0.4, z + side * 0.72 - 0.14],
        [x + 0.9, floor + 0.46, z + side * 0.72 + 0.14]
      );
  }
}

/** The plant room, with one side of it open to the sky. */
function roof(b: ModelBuilder) {
  const deck = up(DECK);
  b.use(ROOF);
  sheet(b, UPPER, deck, "up");
  parapet(b, UPPER, deck, up(HEAD));

  const outer: readonly Place[] = [
    [-31.2, -38.2],
    [-32.3, -13.4],
    [-6.6, -12.4],
    [-5.4, -36.9],
  ];

  const well: readonly Place[] = [
    [-30.9, -37.9],
    [-32, -13.7],
    [-27.2, -13.5],
    [-26, -37.7],
  ];

  const cover: readonly Place[] = [well[3], well[2], outer[2], outer[3]];
  b.use(RIBBED);
  sides(b, outer, [deck, up(54.9)]);
  sides(b, well, [deck, up(54.9)], true);
  b.use(ROOF);
  sheet(b, cover, up(54.6), "up");
  b.use(DARK_BRONZE);

  for (let i = 0; i < 4; i++)
    board(b, outer[i], outer[(i + 1) % 4], [up(54.78), up(54.92)], 0.35);
  board(b, well[2], well[3], [up(54.6), up(54.92)], 0.3);

  chillers(b, [-28.95, -31.6], [11, 2.4], [up(51.6), up(53.3)], "along");
  chillers(b, [-29.75, -19.6], [11, 2.4], [up(51.6), up(53.3)], "along");

  const box: readonly Place[] = [
    [-16.6, -33.8],
    [-17.4, -17.5],
    [-11.1, -17.2],
    [-10.3, -33.4],
  ];

  b.use(RIBBED);
  sides(b, box, [up(54.6), up(55.7)]);
  b.use(ROOF);
  sheet(b, box, up(55.7), "up");
  b.use(PALE);
  block(
    b,
    [
      [-14.6, -36.6],
      [-14.7, -34.5],
      [-10.6, -34.3],
      [-10.5, -36.4],
    ],
    [up(54.6), up(55)]
  );
}

export const bowen44: Civic = {
  id: "bowen44",
  name: "44 Bowen Street",
  osm: 1050467783,
  site: SITE,
  instead: "building",
  // The building site's walkways and hoardings, from the year of the survey.
  gone: [
    {
      outline: [
        [-41, -59],
        [1, -59],
        [1, -27],
        [-41, -27],
      ],
      high: 5.6,
    },
    {
      outline: [
        [-53, -29],
        [-35, -29],
        [-35, -5],
        [-53, -5],
      ],
      high: 6.6,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    front(b, glass);
    west(b, glass);
    east(b, glass);
    north(b, glass);
    street(b, glass);
    terrace(b, glass);
    roof(b);

    for (const [i, floor] of FLOORS.entries())
      offices(b, OUTLINE, CORE, floor, { lit: [0.9, 0.5, 0.8, 0.3, 0.85][i] });
    offices(b, UPPER, CORE, TOP_FLOOR, { lit: 0.6 });

    b.use(BRONZE);
    atrium(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { fin, hung, lamps, lobby, room } from "./aitkenParts";
import { block, chillers, parapet, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 34 to 38 Bowen Street, a state office block of 1961 (Gordon Wilson) that was
// taken back to its frame and doubled in 2018 (Warren and Mahoney): a long
// glass slab end on to the street, and a lower wing on its Beehive side, in a
// deep bronze frame that stops short of a sharp glass corner over the door.
//
// Heights, storeys and bays are off the council's survey and aerial photos of
// 2022. The wing's slanted end, which that survey squares off, is off the 2025
// aerial photo and the lidar. What it's made of is from Thermosash's photos
// (2018 and 2023).
//
// Guessed: the foot on the side by Parliament's grounds and the one round the
// back, and the rooms. Who's in it isn't written on it here.

const NORTH_WEST: Place = [-25.6, -29.9];
const NORTH_EAST: Place = [0.3, -28.5];
const SOUTH_EAST: Place = [-3.5, 37.5];
const SOUTH_WEST: Place = [-29.3, 36.1];
const SLAB: readonly Place[] = [NORTH_WEST, NORTH_EAST, SOUTH_EAST, SOUTH_WEST];

/** The wing, from where it leaves the slab's back round to the door. */
const LINK_WEST: Place = [-24.8, -43.5];
const LINK_EAST: Place = [-7.6, -42.5];
const WING_NORTH: Place = [-7.9, -46.6];
const WING_EAST: Place = [14.2, -45.4];
const FRAMED: Place = [11.2, 14.9];
const TIP: Place = [9.9, 32.4];
const DOOR: Place = [-2.6, 25.2];

const WING: readonly Place[] = [
  NORTH_WEST,
  LINK_WEST,
  LINK_EAST,
  WING_NORTH,
  WING_EAST,
  FRAMED,
  TIP,
  DOOR,
  NORTH_EAST,
];

/** The first floor over the street, and from each floor to the next. */
const FIRST = 4.9;
const STOREY = 3.35;
const floor = (k: number) => FIRST + STOREY * k;

const TOP = 36.7;
const DECK = 35.9;
const WING_TOP = 25.9;
const WING_DECK = 25.1;

const BRONZE = 0x565656;
const REVEAL = 0x444444;
const METAL = 0x7a7a7a;
const EDGE = 0x5a5a5a;
const CONCRETE = 0xa0a0a0;
const JOINT = 0x848484;
const UNDER = 0x585858;
const PLINTH = 0x606060;
const COLUMN = 0x4c4c4c;
const ROOF = 0x5e5e5e;
const RIBBED = 0x4e4e4e;

/** Glass in storeys, with a line at each floor and thin fins if there are any. */
function curtain(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [from, to]: Span,
  {
    pane = 1.6,
    fins = false,
    lines = 0.16,
    lit = 0.42,
    seed = 1,
  }: {
    pane?: number;
    fins?: boolean;
    lines?: number;
    lit?: number;
    seed?: number;
  }
) {
  const { b } = wall;
  const panes = Math.max(1, Math.round((r - l) / pane));

  hung(wall, glass, [l, r], [floor(from), floor(to)], to - from, {
    v: 0.05,
    panes,
    room: 3,
    wall: 0.2,
    lit,
    behind: 0x3c,
    seed,
  });

  b.use(fins ? METAL : EDGE);

  for (let k = from; k <= to; k++)
    patch(wall, [l, r], [floor(k) - lines / 2, floor(k) + lines / 2], 0.09);

  if (fins)
    for (let i = 0; i <= panes; i++)
      fin(wall, l + ((r - l) * i) / panes, [floor(from), floor(to)], {
        wide: 0.07,
        v: 0.2,
      });
}

/** The long slab: glass on its sides, and a concrete core down its street end. */
function slab(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, NORTH_WEST, SOUTH_WEST);
  const south = new Elevation(b, SOUTH_WEST, SOUTH_EAST);
  const east = new Elevation(b, SOUTH_EAST, NORTH_EAST);
  const north = new Elevation(b, NORTH_EAST, NORTH_WEST);

  curtain(west, glass, [0, west.length], [0, 9], { fins: true, seed: 3 });
  curtain(south, glass, [0, 7.6], [0, 9], { fins: true, lines: 0.5, seed: 5 });
  curtain(south, glass, [18.3, south.length], [0, 9], {
    fins: true,
    lines: 0.5,
    seed: 7,
  });
  // Along from the street it's clear of the wing, and then stands over it.
  curtain(east, glass, [0, 12.3], [0, 6], { fins: true, lines: 0.5, seed: 9 });
  curtain(east, glass, [0, east.length], [6, 9], {
    fins: true,
    lines: 0.5,
    seed: 13,
  });
  curtain(north, glass, [0, north.length], [6, 9], { fins: true, seed: 17 });

  // Darker uprights at every sixth pane, down the lane's side.
  b.use(EDGE);

  for (let i = 1; i < 7; i++)
    fin(west, (west.length * i) / 7, [FIRST, floor(9)], { wide: 0.3, v: 0.26 });

  for (const wall of [west, south, east, north]) {
    b.use(EDGE);
    bar(wall, [0, wall.length], [floor(9), TOP], 0.16, -0.3);
    b.use(METAL);
    patch(wall, [0, wall.length], [TOP - 0.24, TOP], 0.18);
  }

  // Precast panels, ribbed by the storey.
  b.use(CONCRETE);
  south.block([7.6, 18.3], [-1.5, 35.4], 0.9, -0.2);
  b.use(JOINT);

  for (let k = 0; k <= 9; k++)
    patch(south, [7.6, 18.3], [floor(k) - 0.09, floor(k) + 0.09], 0.92);

  for (let u = 8.65; u < 18; u += 1.07)
    patch(south, [u - 0.04, u + 0.04], [1, 35.4], 0.915);
}

/** The wing's deep frame, on the sides to Ballantrae Place and Parliament. */
function frame(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, WING_EAST, WING_NORTH);
  const east = new Elevation(b, FRAMED, WING_EAST);
  const slabs = [0, 1, 2, 3, 4, 5];

  for (const [wall, panes, seed] of [
    [north, 10, 21],
    [east, 36, 23],
  ] satisfies [Elevation, number, number][]) {
    hung(wall, glass, [0, wall.length], [FIRST, floor(6)], 6, {
      v: 0.05,
      panes,
      room: panes > 10 ? 3 : 2,
      lit: 0.45,
      behind: 0x3c,
      seed,
    });
    b.use(BRONZE);
    wall.block([0, wall.length], [floor(6), WING_TOP + 0.3], 0.8, -0.4);

    for (const k of slabs)
      wall.block(
        [0, wall.length],
        [floor(k) - 0.24, floor(k) + 0.16],
        wall === north ? 0.72 : 0.56,
        -0.1
      );
  }

  // Nine windows wide to the hill, with a pier each side of every one.
  for (let i = 0; i <= 10; i++) {
    const end = i % 10 === 0;
    const u = 0.2 + (i * (north.length - 0.4)) / 10;

    fin(north, u, [FIRST, WING_TOP], {
      wide: end ? 0.5 : 0.3,
      v: end ? 0.84 : 0.76,
    });
  }

  // To Parliament's grounds, six bays between pairs of uprights, and in them
  // thinner ones that change places from floor to floor.
  const wide = (east.length - 0.8) / 6;

  for (let i = 0; i <= 6; i++) {
    const u = 0.4 + i * wide;

    for (const at of i % 6 ? [u - 0.36, u + 0.36] : [u])
      fin(east, at, [FIRST - 0.3, WING_TOP + 0.3], { wide: 0.34, v: 0.95 });

    if (i % 6) {
      b.use(REVEAL);
      patch(east, [u - 0.2, u + 0.2], [FIRST, WING_TOP], 0.3);
      b.use(BRONZE);
    }

    if (i === 6) break;

    for (const k of slabs)
      for (const t of (i + k) % 2 ? [0.13, 0.25, 0.8] : [0.2, 0.74, 0.87])
        fin(east, u + wide * t, [floor(k) + 0.16, floor(k + 1) - 0.24], {
          wide: 0.2,
          v: 0.48,
        });
  }

  // The ends of the two frames, where they stop at glass.
  ends(east, [0, east.length], [FIRST - 0.24, WING_TOP + 0.3], 0.5);
}

/** The rest of the wing: flat glass, to a sharp corner over the door. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  for (const [p, q, seed] of [
    [WING_NORTH, LINK_EAST, 31],
    [LINK_EAST, LINK_WEST, 33],
    [LINK_WEST, NORTH_WEST, 35],
    [DOOR, TIP, 37],
    [TIP, FRAMED, 39],
  ] satisfies [Place, Place, number][]) {
    const wall = new Elevation(b, p, q);
    curtain(wall, glass, [0, wall.length], [0, 6], {
      pane: 1.85,
      lines: 0.1,
      seed,
    });
    b.use(EDGE);
    bar(wall, [0, wall.length], [floor(6), WING_TOP], 0.1, -0.3);
    bar(wall, [0, wall.length], [FIRST - 0.4, FIRST + 0.08], 0.1, -0.3);
  }
}

/** Glass at the street, in under both, with dark columns out at the edge. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const back: Place = [-24, -42.6];
  const garage: Place = [-6.6, -41.6];

  const line: readonly Place[] = [
    [-28.4, 35.2],
    [-4.7, 36.2],
    [-3.7, 23],
    [7.6, 28.8],
    [8.7, 14.6],
    [11.4, -39.8],
    [-6.5, -40.8],
    garage,
    back,
  ];

  /** Each wall's foot: the ground falls away to the east. */
  const feet = [0.2, 0.2, 0.2, -0.6, -1.4, -0.6, -0.8, -0.8, -0.3];

  line.forEach((p, i) => {
    const wall = new Elevation(b, p, line[(i + 1) % line.length]);
    const foot = feet[i];

    // The garage's doors are under the wing's north end.
    if (i === 5) {
      b.use(PLINTH);
      patch(wall, [0, wall.length], [-6, FIRST - 0.2], 0);
      b.use(REVEAL);

      for (const u of [1.6, 7.4, 13])
        patch(wall, [u, u + 4.4], [-2.4, 1.6], 0.03);

      return;
    }

    lobby(wall, glass, [0, wall.length], [foot, FIRST - 0.2], {
      pane: 1.7,
      rise: 2.5,
    });
    b.use(PLINTH);
    patch(wall, [0, wall.length], [-6, foot], 0);
  });

  const core: readonly Place[] = [
    [-20, -24],
    [-4, -23],
    [-9, 27],
    [-22, 26],
  ];

  room(b, line, core, [-0.4, FIRST - 0.25], 0.8);
  lamps(b, [-26, 32], [-22.8, -26], FIRST - 0.27, 3.2, 0.3);
  lamps(b, [6, 24], [8.6, -36], FIRST - 0.27, 3.2, 0.3);
  lamps(b, [-18, 31], [-6, 31.6], FIRST - 0.27, 2.6, 0.3);

  b.use(UNDER);
  sheet(b, SLAB, FIRST - 0.2, "down");
  sheet(b, WING, FIRST - 0.2, "down");
  b.use(COLUMN);

  const post = ([x, z]: Place, low: number, high: number, half = 0.24) =>
    sides(
      b,
      [
        [x - half, z - half],
        [x + half, z - half],
        [x + half, z + half],
        [x - half, z + half],
      ],
      [low, high]
    );

  const east = new Elevation(b, FRAMED, WING_EAST);
  const west = new Elevation(b, NORTH_WEST, SOUTH_WEST);
  const north = new Elevation(b, WING_EAST, WING_NORTH);

  for (let i = 0; i <= 6; i++)
    post(east.place(0.5 + i * 9.9, -0.7), -6.5, FIRST);

  for (const u of [7.4, 14.6, 21.4]) post(north.place(u, -0.8), -5, FIRST);

  // A thin canopy down the lane, on the side towards number 40.
  b.use(EDGE);
  west.block([1, 62], [3.3, 3.55], 1.7);

  door(b, post);
}

/** The canopy over the door: a deep dark beam on posts, glass between. */
function door(
  b: ModelBuilder,
  post: (at: Place, low: number, high: number, half?: number) => void
) {
  const outline: readonly Place[] = [
    [-2.9, 25.6],
    [9.3, 32.6],
    [9.1, 35.9],
    [-3.3, 35.2],
  ];

  b.use(0x464646);

  outline.forEach((p, i) =>
    board(b, p, outline[(i + 1) % 4], [3.35, 4.35], 0.24)
  );

  for (const t of [0.3, 0.62]) {
    const at = (p: Place, q: Place): Place => [
      p[0] + (q[0] - p[0]) * t,
      p[1] + (q[1] - p[1]) * t,
    ];

    board(
      b,
      at(outline[0], outline[1]),
      at(outline[3], outline[2]),
      [3.6, 4.2],
      0.2
    );
  }

  b.use(0x7e7e7e);
  sheet(b, outline, 4.1, "up");
  b.use(0x6a6a6a, 0x202020);
  sheet(b, outline, 4.05, "down");
  b.use(0x808080, 0xffffff);

  for (const [p, q] of [
    [
      [-1.6, 31.2],
      [2.2, 34],
    ],
    [
      [1.8, 30.4],
      [5.6, 33.8],
    ],
    [
      [4.4, 31.4],
      [8, 34.6],
    ],
  ] satisfies [Place, Place][])
    b.quad(
      [p[0], 9, p[1]],
      [p[0], 3.98, p[1]],
      [p[0] + 0.14, 3.98, p[1] - 0.1],
      [q[0] + 0.14, 3.98, q[1] - 0.1],
      [q[0], 3.98, q[1]]
    );

  b.use(COLUMN);

  for (const [x, z] of [
    [9, 35.5],
    [9.15, 32.4],
    [9.4, 28.6],
    [9.6, 24.8],
    [9.8, 21],
  ] satisfies Place[])
    post([x, z], -2.4, z > 32 ? 3.6 : FIRST, 0.17);
}

function roof(b: ModelBuilder) {
  b.use(ROOF);
  sheet(b, WING, WING_DECK, "up");
  parapet(b, WING, WING_DECK, WING_TOP, 0.35);
  b.use(ROOF);
  sheet(b, SLAB, DECK, "up");
  parapet(b, SLAB, DECK, TOP, 0.35);

  const [nw, ne, se, sw] = [
    [-18.5, -16.7],
    [-8.1, -16.1],
    [-10.4, 24.1],
    [-20.8, 23.5],
  ] satisfies Place[];

  const between = (p: Place, q: Place, t: number): Place => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
  ];

  b.use(RIBBED);
  sides(b, [nw, ne, se, sw], [DECK, 42.4]);

  // Lids at both ends, and between them machines that are open to the sky.
  const [a, c] = [0.3, 0.77];

  const well = [
    between(nw, sw, a),
    between(ne, se, a),
    between(ne, se, c),
    between(nw, sw, c),
  ];

  b.use(ROOF);
  sheet(b, [nw, ne, well[1], well[0]], 42.4, "up");
  sheet(b, [well[3], well[2], se, sw], 42.4, "up");
  b.use(0x6c6c6c);
  sheet(b, well, 39.4, "up");
  b.use(RIBBED);
  sides(b, well, [39.4, 42.4], true);
  chillers(b, [-17.2, 0.4], [8, 2.4], [39.8, 41.7], "along");
  chillers(b, [-17.7, 9], [6, 2.4], [39.8, 41.7], "along");
  chillers(b, [-12.6, 5.6], [9, 2.4], [39.8, 41.7], "along");

  // Louvred doors along both its sides.
  for (const [p, q] of [
    [se, ne],
    [nw, sw],
  ]) {
    const wall = new Elevation(b, p, q);
    b.use(0x747474);

    for (let i = 0; i < 4; i++)
      patch(wall, [10.6 + i * 4.8, 14.9 + i * 4.8], [36.8, 38.8], 0.03);
    b.use(EDGE);
    bar(wall, [0, wall.length], [42.2, 42.6], 0.3, -0.2);
  }

  b.use(0xb0b0b0);

  for (const [x, z] of [
    [-10, -17.4],
    [-14.6, -14.2],
    [-12.8, -7],
    [-14.4, 22],
  ] satisfies Place[]) {
    const low = z < -17 ? DECK : 42.4;
    const corner = (i: number, j: number): Place => [x + i * 0.6, z + j * 0.6];
    block(
      b,
      [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
      [low, low + 0.8]
    );
  }

  // A long hatch on the wing's roof, where it meets the slab.
  const hatch: Vec = [-18, WING_DECK, -31.4];
  b.box(hatch, [hatch[0] + 8.4, WING_DECK + 0.7, hatch[2] + 0.8]);
}

export const defenceHouse: Civic = {
  id: "defence-house",
  name: "34 to 38 Bowen Street",
  osm: 62197394,
  site: [1748660.6, 5428842.8, 13],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    slab(b, glass);
    frame(b, glass);
    link(b, glass);
    street(b, glass);
    roof(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

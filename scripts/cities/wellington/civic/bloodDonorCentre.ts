import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import {
  box,
  type Corner,
  cover,
  flatRoof,
  inset,
  jointed,
  lightsIn,
  over,
  panel,
  shell,
  slope,
} from "./hospitalGrounds";
import { railing } from "./masseyParts";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The blood donor centre on the bend in Hospital Road: two storeys of glass in
// white grids between concrete columns, on an open car park, with a wide metal
// eave on raking struts that follows the bend, a wedge of a canopy over the
// steps to the door, and a round-fronted drum on the roof.
//
// The front, the canopy, the steps and the struts are off Heidi Meudt's photo on
// Wikimedia Commons (April 2024). The plan, the folds of the roof and the other
// sides are off the council's 2022 blocks and aerial photos, and the skylights
// off its photo from above of 2025.
//
// Guessed: how far in the walls stand under the eaves, what fills the points of
// the roof at the north and west ends, and how deep the car park goes. The
// boards by the door carry the names of who's in the building, so they're blank.

const CONCRETE = 0x868686;
const BAND = 0x8e8e8e;
const GRID = 0xbababa;
const WHITE = 0xb0b0b0;
const EAVE = 0xacacac;
const SOFFIT = 0x707070;
const ROOF = 0xb2b2b2;
const CANOPY = 0x989898;
const STEEL = 0x9c9c9c;
const RAIL = 0x8c8c8c;
const DOOR = 0x727272;
const DARK = 0x404040;

const FOOT = -3.6;

/** Heights of the two storeys' glass, and of the floor under them. */
const LOWER: Span = [3, 5.75];
const UPPER: Span = [6.5, 8.62];
const UNDER = 1.95;
const LANDING = 2.6;

/** What the bend, the drum and the skylights round it all turn about. */
const HUB: Place = [1, -10.4];

const round = (degrees: number, radius: number): Place => {
  const angle = (degrees * Math.PI) / 180;

  return [HUB[0] + Math.cos(angle) * radius, HUB[1] + Math.sin(angle) * radius];
};

/** The bend's roof: a cone, from the drum's foot down to the eave. */
const CREST = 12.65;
const coned = (radius: number) => CREST - ((radius - 7) * (CREST - 9.1)) / 11;
const BEND = [90, 80, 70, 62.5, 55, 46, 37, 26, 14] as const;

const SOUTH_WEST: Corner = [-24.8, 6.9, 9.1];
const EAST: Corner = [19.5, -11.5, 9.1];
const NORTH_EAST: Corner = [21.6, -18.3, 7.4];
const PROW: Corner = [13.2, -23.1, 10.3];
const NORTH_WEST: Corner = [3.1, -23.1, 7.4];
const TURN: Corner = [1.4, -16.6, 9.1];
const NOOK: Corner = [0.2, -11.5, 9.1];
const YARD: Corner = [-24.1, -12.5, 9.1];
const WEST: Corner = [-26.6, -3, 12.3];

/** The roof's edge, from its south-west corner round by the road. */
const EDGE: readonly Corner[] = [
  SOUTH_WEST,
  [-1.8, 7.55, 9.1],
  ...BEND.map((degrees): Corner => [...round(degrees, 18), 9.1]),
  EAST,
  NORTH_EAST,
  PROW,
  NORTH_WEST,
  TURN,
  NOOK,
  YARD,
  WEST,
];

/** How deep the eave's edge is, and how far in the walls are. */
const DEEP = 0.36;

const WALLS = inset(
  EDGE.map(([x, z]): Place => [x, z]),
  1
);

/** Glass in a white grid of so many lights. */
function grid(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  [across, up]: readonly [across: number, up: number],
  { paint = GRID, lit = 0.55 } = {}
) {
  lightsIn(wall, glass, u, y, {
    paint,
    across,
    bars: Array.from({ length: up - 1 }, (_, i) => (i + 1) / up),
    thin: 0.07,
    proud: 0.05,
    lit,
    glow: 0x74,
  });
}

/** A concrete column in front of the glass, and the struts at its head. */
function column(wall: Elevation, u: number, foot: number, struts = true) {
  const { b } = wall;
  box(wall, [u - 0.26, u + 0.26], [foot, 6.7], [0, 0.5], CONCRETE);

  if (!struts) return;

  b.use(STEEL);
  wire(b, wall.at([u, 6.7, 0.3]), wall.at([u, 8.75, 0.3]), 0.06);

  for (const side of [-1.35, 1.35])
    wire(b, wall.at([u, 7, 0.32]), wall.at([u + side, 8.8, 0.92]), 0.05);
}

/** Two storeys of glass, with concrete between them and under the lower one. */
function storeys(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  lights: number,
  { upper = true, from = l }: { upper?: boolean; from?: number } = {}
) {
  wall.b.use(BAND);
  bar(wall, [l - 0.3, r + 0.3], [LOWER[1], UPPER[0]], 0.24);
  bar(wall, [l - 0.3, r + 0.3], [UNDER, LOWER[0]], 0.24);
  grid(wall, glass, [from, r], LOWER, [lights, 4]);

  if (upper) grid(wall, glass, [l, r], UPPER, [lights, 3]);
}

/** Where cars go in under the floor: a dark place with a back and sides. */
function bay(wall: Elevation, [l, r]: Span, sides: readonly number[] = [0, 1]) {
  const { b } = wall;
  const deep = -4.5;
  b.use(0x4e4e4e);
  patch(wall, [l, r], [FOOT, UNDER], deep);

  for (const side of sides) {
    const u = side ? r : l;

    wall.face(
      [
        [u, FOOT, deep],
        [u, FOOT, 0],
        [u, UNDER, 0],
        [u, UNDER, deep],
      ],
      [side ? -1 : 1, 0, 0]
    );
  }

  b.use(0x5c5c5c);
  wall.face(
    [
      [l, UNDER, deep],
      [r, UNDER, deep],
      [r, UNDER, 0.24],
      [l, UNDER, 0.24],
    ],
    [0, -1, 0]
  );
}

/** A wide door to the car park, of slats. */
function shutter(wall: Elevation, [l, r]: Span, top = UNDER) {
  panel(wall, [l, r], [FOOT, UNDER], CONCRETE);
  panel(wall, [l + 0.3, r - 0.3], [FOOT, top - 0.15], DOOR, 0.03);
  wall.b.use(0x626262);

  for (let y = -1.8; y < top - 0.3; y += 0.6)
    patch(wall, [l + 0.3, r - 0.3], [y, y + 0.06], 0.045);
}

/** The roof's slopes, its eave all round, and what's under the eave. */
function roof(b: ModelBuilder) {
  const middle: Corner = [1, -2.9, 12.35];
  const fold: Corner = [9.7, -10.3, 10.3];
  const inner: Corner = [6.3, -10.1, 10.1];
  const bend = EDGE.slice(2, 2 + BEND.length);
  const crest = BEND.map((degrees): Corner => [...round(degrees, 7), CREST]);
  const [last, top] = [bend[bend.length - 1], crest[crest.length - 1]];

  b.use(ROOF);

  for (const face of [
    [SOUTH_WEST, EDGE[1], bend[0], middle, WEST],
    [YARD, WEST, middle, [1, -11.5, 9.1]],
    [fold, PROW, NORTH_EAST],
    [fold, NORTH_EAST, EAST],
    [fold, EAST, last],
    [NORTH_WEST, PROW, fold],
    [NORTH_WEST, fold, inner],
    [TURN, NORTH_WEST, inner],
    [TURN, inner, NOOK],
  ] satisfies Corner[][])
    slope(b, face);

  for (let i = 1; i < BEND.length; i++)
    slope(b, [bend[i - 1], bend[i], crest[i], crest[i - 1]]);

  // The step from the bend's roof down to the north wing's.
  b.use(WHITE);
  b.triangle(
    [12, 9, 0],
    [last[0], 9.1, last[1]],
    [top[0], 10, top[1]],
    [top[0], CREST, top[1]]
  );

  EDGE.forEach(([x, z, y], i) => {
    const j = (i + 1) % EDGE.length;
    const [p, q] = [WALLS[i], WALLS[j]];
    const [r, s, high] = EDGE[j];
    const wall = new Elevation(b, [x, z], [r, s]);

    b.use(EAVE);
    wall.face(
      [
        [0, y - DEEP, 0],
        [wall.length, high - DEEP, 0],
        [wall.length, high, 0],
        [0, y, 0],
      ],
      [0, 0, 1]
    );

    if (i < 11)
      jointed(wall, [0, wall.length], [y - DEEP, y], {
        paint: 0x8a8a8a,
        across: 1.5,
        up: 9,
      });

    b.use(SOFFIT);
    slope(
      b,
      [
        [x, z, y - DEEP],
        [r, s, high - DEEP],
        [...q, high - DEEP],
        [...p, y - DEEP],
      ],
      { up: false }
    );
  });
}

/** A light in a slope: white round the edge, and dark in the middle. */
function skylight(
  b: ModelBuilder,
  height: (at: Place) => number,
  [x, z]: Place,
  degrees: number,
  [wide, long]: Span
) {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

  const lid = (half: number, reach: number, lift: number) =>
    slope(
      b,
      [
        [-reach, -half],
        [reach, -half],
        [reach, half],
        [-reach, half],
      ].map(([along, across]): Corner => {
        const at: Place = [
          x + cos * along - sin * across,
          z + sin * along + cos * across,
        ];

        return [...at, height(at)];
      }),
      { lift }
    );

  b.use(0xc0c0c0);
  lid(wide / 2, long / 2, 0.06);
  b.use(DARK, 0x1a1a1a);
  lid(wide / 2 - 0.09, long / 2 - 0.1, 0.1);
}

/** The ring of lights round the drum's foot, and the others in the slopes. */
function skylights(b: ModelBuilder) {
  const cone = ([x, z]: Place) => coned(Math.hypot(x - HUB[0], z - HUB[1]));

  for (let i = 0; i < 11; i++) {
    const degrees = 84 - i * 6.3;
    skylight(b, cone, round(degrees, 7.95), degrees, [0.84, 1.5]);
  }

  for (const degrees of [64.2, 59.4, 43.4, 38.6])
    skylight(b, cone, round(degrees, 11.7), degrees, [0.92, 2.1]);

  const fold: Corner = [9.7, -10.3, 10.3];

  for (const [face, places] of [
    [
      [NORTH_WEST, PROW, fold],
      [
        [10, -16.1],
        [9.7, -14.1],
      ],
    ],
    [
      [fold, PROW, NORTH_EAST],
      [
        [12.2, -15.7],
        [11.8, -13.8],
      ],
    ],
  ] satisfies [Corner[], Place[]][])
    for (const at of places)
      skylight(b, (place) => over(face, place), at, 14, [0.8, 1.2]);
}

/** The drum on the roof, which hides the plant: round where it faces the road. */
function drum(b: ModelBuilder) {
  const ring: Place[] = [
    [0.75, -3.7],
    ...[90, 74.5, 59, 43.5, 28, 12.5].map((degrees) => round(degrees, 6.7)),
    [0.75, -10.6],
  ];

  shell(b, ring, [9, 15.8], WHITE);

  ring.forEach((p, i) => {
    const wall = new Elevation(b, p, ring[(i + 1) % ring.length]);

    if (wall.length < 1) return;

    jointed(wall, [0, wall.length], [9.2, 15.6], {
      paint: 0x9e9e9e,
      across: 0.45,
      up: 9,
      wide: 0.1,
    });
  });

  flatRoof(b, ring, [14.6, 15.8], { kerb: 0x9a9a9a, roof: 0x8a8a8a });
  b.use(STEEL);

  for (const [x, z] of [
    [3.1, -5.4],
    [4.9, -7],
  ] as const) {
    b.cylinder([x, 14.6, z], [x, 17.1, z], 0.17);
    b.cylinder([x, 16.95, z], [x, 17.2, z], 0.23);
  }

  b.use(0xb8b8b8);

  for (const [x, z] of [
    [1.7, -7.8],
    [2.9, -8.7],
    [3.9, -9.2],
  ] as const)
    b.box([x - 0.4, 14.6, z - 0.4], [x + 0.4, 15.3, z + 0.4]);
}

/** The canopy over the steps, the columns it's on and what stands on top. */
function canopy(b: ModelBuilder) {
  const turns = [97, 90, 80, 70, 63.5];
  const near = turns.map((degrees) => round(degrees, 16.9));
  const far = turns.map((degrees) => round(degrees, 19.6));

  for (let i = 1; i < turns.length; i++) {
    const [p, q, r, s] = [near[i - 1], near[i], far[i], far[i - 1]];
    const edge = new Elevation(b, s, r);
    b.use(CANOPY);
    slope(b, [
      [...p, 6.6],
      [...q, 6.6],
      [...r, 6.6],
      [...s, 6.6],
    ]);
    b.use(0xa6a6a6);
    patch(edge, [0, edge.length], [6.22, 6.6], 0);
    b.use(0x868686);
    slope(
      b,
      [
        [...p, 5.8],
        [...q, 5.8],
        [...r, 6.22],
        [...s, 6.22],
      ],
      { up: false }
    );

    // The joints between the sheets under it, and its lamps.
    b.use(0x6a6a6a);
    slope(
      b,
      [
        [...q, 5.79],
        [q[0] + 0.05, q[1], 5.79],
        [r[0] + 0.05, r[1], 6.21],
        [...r, 6.21],
      ],
      { up: false }
    );

    const [x, z] = round((turns[i - 1] + turns[i]) / 2, 18.4);
    b.use(0x808080, 0xffffff);
    slope(
      b,
      [
        [x - 0.12, z - 0.12, 5.98],
        [x + 0.12, z - 0.12, 5.98],
        [x + 0.12, z + 0.12, 5.98],
        [x - 0.12, z + 0.12, 5.98],
      ],
      { up: false }
    );
  }

  b.use(0xa6a6a6);

  for (const [p, q] of [
    [near[0], far[0]],
    [far[far.length - 1], near[near.length - 1]],
  ]) {
    const end = new Elevation(b, p, q);
    const low = p === near[0] ? [5.8, 6.22] : [6.22, 5.8];

    end.face(
      [
        [0, low[0], 0],
        [end.length, low[1], 0],
        [end.length, 6.6, 0],
        [0, 6.6, 0],
      ],
      [0, 0, 1]
    );
  }

  b.use(CONCRETE);

  for (const degrees of [96, 73]) {
    const [x, z] = round(degrees, 18.2);
    b.cylinder([x, 0, z], [x, 6.05, z], 0.34);
  }

  // Cooling units in a row on top, each with its fan to the road.
  for (const degrees of [91, 87.4, 83.8, 80.2, 76.6]) {
    const [p, q] = [round(degrees + 1.4, 17.7), round(degrees - 1.4, 17.7)];
    const unit = new Elevation(b, p, q);
    box(unit, [0, unit.length], [6.6, 7.45], [-0.4, 0], 0xb4b4b4);
    b.use(0x565656);
    unit.disc(unit.length * 0.42, 7.03, 0.3, 0.02, { sides: 8 });
  }
}

/** The steps up from the bend, the ramp along the front, and their walls. */
function approach(b: ModelBuilder) {
  b.use(0x8c8c8c);
  cover(
    b,
    [
      [-3.6, 5.8],
      [-3.6, 9.4],
      [4.6, 9.4],
      [5, 9.6],
      [9.8, 7.7],
      [9, 5],
    ],
    LANDING
  );

  shell(
    b,
    [
      [-3.6, 5.8],
      [-3.6, 9.4],
      [4.9, 9.4],
    ],
    [-0.9, LANDING],
    CONCRETE,
    { open: true }
  );

  // They widen on the way down, more to the west than to the east.
  const steps = 10;

  for (let i = 0; i < steps; i++) {
    const z = 9.4 + 0.34 * (i + 1);
    const y = LANDING - 0.17 * (i + 1);
    const west = -0.4 - 0.3 * i - (i > 4 ? 0.6 : 0);
    const front = new Elevation(b, [west, z], [4.9 + (z - 9.7) * 1.37, z]);
    box(front, [0, front.length], [-0.9, y], [-0.4, 0], 0x6c6c6c);
    panel(front, [0, front.length], [y - 0.06, y], 0x9a9a9a, 0.01);
  }

  const foot: Vec = [8.6, 0.9, 12.8];
  const half: Vec = [6.6, 1.75, 11.2];
  b.use(RAIL);
  railing(b, [[4.7, LANDING, 9.5], half, foot], { every: 1.6 });
  railing(
    b,
    [
      [1.6, LANDING, 9.3],
      [1.6, 1.7, 11.2],
    ],
    { every: 1.2 }
  );
  railing(
    b,
    [
      [-15.5, 1.45, 8.5],
      [-3.6, LANDING, 8.7],
      [-0.6, LANDING, 9.3],
      [-1.4, 1.7, 11.1],
    ],
    { every: 2.4 }
  );

  b.use(0x8c8c8c);
  slope(b, [
    [-16, 5.6, 1.4],
    [-3.6, 5.6, LANDING],
    [-3.6, 8.6, LANDING],
    [-16, 8.6, 1.4],
  ]);

  const ramp = new Elevation(b, [-16, 8.6], [-3.6, 8.6]);
  b.use(WHITE);
  ramp.face(
    [
      [0, -1, 0],
      [ramp.length, -1, 0],
      [ramp.length, LANDING + 0.12, 0],
      [0, 1.5, 0],
    ],
    [0, 0, 1]
  );

  // The bed in front of it, behind a low wall.
  const bed = new Elevation(b, [-15, 9.6], [-2.4, 11.7]);
  box(bed, [0, bed.length], [-1, 1.42], [-0.22, 0], CONCRETE);
  b.use(0x5a5a5a);
  cover(
    b,
    [
      [-15, 9.4],
      [-2.4, 11.5],
      [-2.4, 8.6],
      [-15, 8.6],
    ],
    1.34
  );

  // The wall on the bend, higher than the landing it holds up.
  for (const [p, q, top] of [
    [[4.9, 9.75], [9.9, 7.75], 3.1],
    [[9.9, 7.75], [9.1, 5.2], 3.1],
    [[9.6, 6.6], [14.1, 3.35], 0.9],
  ] satisfies [Place, Place, number][]) {
    const wall = new Elevation(b, p, q);
    box(wall, [0, wall.length], [FOOT, top], [-0.25, 0], 0x7c7c7c);
  }
}

/** The long side to the road, and the way in under the canopy. */
function front(b: ModelBuilder, glass: PaneBuilder, walls: Elevation[]) {
  const [long, ...door] = walls;
  const wide = long.length / 4;
  long.b.use(BAND);
  bar(long, [0, long.length], [LOWER[1], UPPER[0]], 0.24);

  for (let i = 0; i < 4; i++) {
    const [l, r] = [i * wide + 0.3, (i + 1) * wide - 0.3];
    grid(long, glass, [l, r], UPPER, [8, 3]);
    column(long, i * wide + (i ? 0 : 0.26), FOOT);

    // The third and the last have white walls beside their glass.
    const [from, to] = [i === 3 ? l + 2.2 : l, i === 2 ? r - 1.7 : r];
    grid(long, glass, [from, to], LOWER, [Math.round((to - from) / 0.7), 4]);
  }

  column(long, long.length, FOOT);
  panel(long, [3 * wide + 0.45, 3 * wide + 2.2], [3.2, 5.5], 0xbcbcbc, 0.06);

  // Yellow frames round the door, and yellow walls over the canopy.
  door.forEach((wall, i) => {
    const u: Span = [0.15, wall.length - 0.15];
    panel(wall, [0, wall.length], [LANDING, UPPER[0]], 0x8a8a8a, 0.02);
    panel(wall, [0, wall.length], [UPPER[0], 8.74], 0x929292, 0.02);
    grid(wall, glass, u, [LANDING + 0.1, 5.6], [i === 1 ? 2 : 3, 4], {
      paint: 0x969696,
      lit: 1,
    });

    if (i === 1) panel(wall, u, [4.75, 5.55], 0xbcbcbc, 0.16);
  });
}

export const bloodDonorCentre: Civic = {
  id: "blood-donor-centre",
  name: "Blood Donor Centre, Hospital Road",
  osm: 257396118,
  site: [1748917, 5425663.6, 14.5],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const walls = EDGE.map(
      (_, i) => new Elevation(b, WALLS[i], WALLS[(i + 1) % WALLS.length])
    );

    // Every wall up to the eave's underside, from the floor over the car park.
    walls.forEach((wall, i) => {
      const [y, high] = [EDGE[i][2], EDGE[(i + 1) % EDGE.length][2]];
      b.use(i === 0 ? WHITE : BAND);
      wall.face(
        [
          [0, UNDER, 0],
          [wall.length, UNDER, 0],
          [wall.length, high - DEEP, 0],
          [0, y - DEEP, 0],
        ],
        [0, 0, 1]
      );
    });

    const whole = (i: number): Span => [0, walls[i].length];

    const within = (i: number, by = 0.3): Span => [by, walls[i].length - by];

    front(b, glass, walls.slice(0, 4));

    for (const i of [0, 1, 2, 3, 4, 5, 17, 18])
      panel(walls[i], whole(i), [FOOT, UNDER], i < 4 ? WHITE : CONCRETE);

    // Glass from the landing to the eave, beside the canopy.
    for (const i of [4, 5])
      grid(walls[i], glass, within(i, 0.1), [LOWER[0], 8.62], [3, 8]);

    // The side to the road, over the car park's ways in.
    for (const i of [6, 7, 8, 9])
      storeys(walls[i], glass, within(i, 0.1), i < 8 ? 4 : 5);

    storeys(walls[10], glass, within(10), 8);
    storeys(walls[11], glass, within(11), 9, { upper: false });
    grid(walls[11], glass, [0.3, 3], [6.5, 7.6], [4, 2]);
    shutter(walls[6], whole(6), 1.1);
    shutter(walls[7], whole(7), 1.1);
    grid(walls[6], glass, within(6), [1.2, 1.8], [4, 1]);
    grid(walls[7], glass, within(7), [1.2, 1.8], [4, 1]);
    bay(walls[8], whole(8), [0]);
    bay(walls[9], whole(9), [1]);
    shutter(walls[10], whole(10));
    bay(walls[11], whole(11));

    for (const i of [6, 8, 10, 11]) column(walls[i], 0, FOOT);

    // The north wing's point, and its side to the yard.
    for (const i of [12, 13]) {
      storeys(walls[i], glass, within(i), 11, { upper: false });
      bay(walls[i], whole(i));
      column(walls[i], 0, FOOT, false);
    }

    column(walls[13], walls[13].length, FOOT, false);

    for (const i of [14, 15]) {
      storeys(walls[i], glass, within(i, 0.6), 6, { upper: i === 15 });
      panel(walls[i], whole(i), [FOOT, UNDER], 0x6e6e6e);
    }

    // The long side to the yard, with room for cars under half of it.
    const wide = walls[16].length / 4;

    for (let i = 0; i < 4; i++) {
      const u: Span = [i * wide, (i + 1) * wide];
      storeys(walls[16], glass, [u[0] + 0.3, u[1] - 0.3], 8);

      if (i < 2) bay(walls[16], u);
      else shutter(walls[16], u);

      column(walls[16], u[1] - (i === 3 ? 0.26 : 0), FOOT, false);
    }

    for (const i of [17, 18]) {
      const middle = walls[i].length / 2;
      storeys(walls[i], glass, [0.4, middle - 0.3], 6);
      storeys(walls[i], glass, [middle + 0.3, walls[i].length - 0.4], 6);
    }

    roof(b);
    skylights(b);
    drum(b);
    canopy(b);
    approach(b);

    b.use(STEEL);

    for (const [x, z, y] of [
      [-6, -0.6, 12.4],
      [-19, -2.6, 12.9],
      [-22.3, 3.1, 11.2],
    ] satisfies Corner[])
      b.cylinder([x, 10, z], [x, y, z], 0.24);

    return { solid: b.build(), glass: glass.build() };
  },
};

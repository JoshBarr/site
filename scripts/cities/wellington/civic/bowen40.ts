import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  blade,
  block,
  chillers,
  CONCRETE,
  curtain,
  DARK_BRONZE,
  downlights,
  finned,
  ground,
  offices,
  parapet,
  RIBBED,
  ROOF,
  SHADE,
  sheet,
  sides,
  SITE,
  SOFFIT,
  SPANDREL,
  splayed,
  STONE,
  up,
  WHITE,
} from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// 40 Bowen Street (Tennent Brown Architects, 2023): five floors of dark glass
// that come to a point where the street bends, down the hill from number 44
// and joined to it by an atrium (bowenAtrium.ts).
//
// The plan, the roof and the plant on it are off the council's survey of 2022,
// which has this one finished. The rest is off the architects' photos, as
// number 44's is (bowen44.ts).
//
// Guessed: the north side, most of the west one, the lane's side below its
// glass, and the rooms. The signs of who's in it are left out, on purpose, and
// so are the adverts on the shop at the corner. The sculpture of two rings in
// the lane isn't here either.

const WEST: Place = [-0.1, 18.1];
const POINT: Place = [34.4, 55.6];
const NORTH_EAST: Place = [38.4, -11.9];
const NORTH_WEST: Place = [1.8, -14];

/** The front's steps from west to east: each bay's end, then the next's start. */
const STEPS: readonly (readonly [Place, Place])[] = [
  [
    [4.5, 22.1],
    [4.6, 23.2],
  ],
  [
    [9.4, 27.5],
    [9.5, 28.6],
  ],
  [
    [14.4, 32.9],
    [14.4, 33.9],
  ],
  [
    [19.2, 38.2],
    [19.3, 39.2],
  ],
  [
    [24.2, 43.5],
    [24.2, 44.6],
  ],
  [
    [29.2, 48.8],
    [29.1, 50],
  ],
];

const FRONT: readonly Place[] = [WEST, ...STEPS.flat(), POINT];
const OUTLINE: readonly Place[] = [NORTH_WEST, ...FRONT, NORTH_EAST];

const FLOORS = [23, 27, 31, 35, 39];
const FOOT = 21.5;
const HEAD = 43.4;
const DECK = 42.65;

/** Fins step along by a pane every two floors. */
const GROUPS: readonly Span[] = [
  [35, HEAD],
  [27, 35],
  [FOOT, 27],
];

/** The floor at the street, in under the rest: its front's one straight wall. */
const SILL = 18.6;
const LOW_WEST: Place = [1, 12.4];
const LOW_CORNER: Place = [31.3, 48.2];
const LOW_POINT: Place = [34.3, 46.9];
const LOW_NORTH_EAST: Place = [37.75, -9.4];
const LOW_NORTH_WEST: Place = [1.7, -11.4];

const PANEL = 0x484848;

/** Where the plinth stops along the front, for a side door and then a shop. */
const PLINTH = 31.3;
const SHOP = 33.8;

const CORE: readonly Place[] = [
  [12.2, -3],
  [11.2, 17.5],
  [24.6, 25.5],
  [26.2, -2.2],
];

const CLEAR: Look = { tone: 0.04, day: 0.45, night: 0.1, mesh: 0 };

function front(b: ModelBuilder, glass: PaneBuilder) {
  for (let i = 1; i < FRONT.length; i++) {
    const wall = new Elevation(b, FRONT[i - 1], FRONT[i]);
    const bay = i % 2 === 1;

    curtain(wall, glass, [0, wall.length], [FOOT, HEAD], {
      pane: wall.length / (bay ? 4 : 1),
    });

    if (bay) blade(b, wall, 0.05, [up(FOOT), up(HEAD - 0.9)]);
  }
}

const every = (first: number, count: number) =>
  Array.from({ length: count }, (_, i) => first + i * 6.2);

function others(b: ModelBuilder, glass: PaneBuilder) {
  for (const [p, q, wide, fins] of [
    [POINT, NORTH_EAST, 0.5, [every(5.4, 10), every(6.9, 10)]],
    [NORTH_EAST, NORTH_WEST, 0.5, [every(4.2, 5), every(5.7, 5)]],
    [NORTH_WEST, WEST, 0.8, [every(0.9, 5), every(5.4, 5)]],
  ] satisfies [Place, Place, number, [number[], number[]]][]) {
    const wall = new Elevation(b, p, q);

    finned(
      wall,
      glass,
      [0, wall.length],
      GROUPS.map((y, i) => ({ y, fins: fins[i % 2] })),
      { wide }
    );
  }
}

/** Glass with a room behind it, from its floor to the soffit. */
function shopfront(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  pane: number,
  look = CLEAR
) {
  const panes = Math.max(1, Math.round((r - l) / pane));
  const stations = straight(wall.place(l, 0), wall.place(r, 0), panes);

  for (let i = 0; i < panes; i++)
    glass.bay(stations[i], stations[i + 1], {
      bay: i,
      off: 0,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise: high - low,
      lookAt: look,
    });
}

function street(b: ModelBuilder, glass: PaneBuilder) {
  b.use(SOFFIT);
  sheet(b, OUTLINE, up(FOOT), "down");

  const sill = up(SILL);
  const soffit = up(FOOT);
  const wall = new Elevation(b, LOW_WEST, LOW_CORNER);
  const end = new Elevation(b, LOW_CORNER, LOW_POINT);
  shopfront(wall, glass, [0, PLINTH], [sill, soffit], 1.95);
  shopfront(wall, glass, [PLINTH, wall.length], [up(19.1), soffit], 1.9);
  shopfront(end, glass, [0, end.length], [up(19.1), soffit], 1.1);

  // Stone, deeper as the street goes down.
  b.use(STONE);
  wall.block([-0.2, PLINTH], [ground(13), sill], 0.1, -0.1);
  b.use(SHADE);

  for (let u = 1.2; u < PLINTH; u += 1.2)
    patch(wall, [u, u + 0.025], [ground(13), sill], 0.105);
  patch(wall, [0, PLINTH], [up(17.65), up(17.68)], 0.105);

  // The side door and its louvres, then dark glass at the shop's floor.
  patch(wall, [PLINTH, SHOP], [ground(13), up(19.1)], -0.4);
  b.use(DARK_BRONZE);

  for (let y = up(15.6); y < up(18.6); y += 0.22)
    patch(wall, [SHOP - 0.55, SHOP], [y, y + 0.12], -0.3);
  shopfront(
    wall,
    glass,
    [SHOP, wall.length],
    [up(18), up(19.1)],
    1.9,
    SPANDREL
  );
  shopfront(end, glass, [0, end.length], [up(18), up(19.1)], 1.1, SPANDREL);

  // Under that the corner's all dark panels, as wide as the glass is.
  for (const [face, from, wide] of [
    [wall, SHOP, 1.9],
    [end, 0, 1.1],
  ] as const) {
    b.use(PANEL);
    patch(face, [from, face.length], [ground(12.4), up(18)], 0);
    b.use(SHADE);

    for (let u = from + wide; u < face.length - 0.3; u += wide)
      patch(face, [u - 0.015, u + 0.015], [ground(12.4), up(18)], 0.012);
  }

  lane(b, glass);

  const inside: readonly Place[] = [
    LOW_NORTH_WEST,
    LOW_WEST,
    LOW_CORNER,
    LOW_POINT,
    LOW_NORTH_EAST,
  ];

  offices(b, inside, CORE, SILL, { tall: 2.85 });

  const [near, far] = [
    [1.9, 17.2],
    [31.6, 51.2],
  ] satisfies Place[];

  downlights(b, near, far, soffit);
  downlights(b, [2.6, 15.3], [32.1, 49.7], soffit, 5.2);

  const way: Place = [0.682, 0.731];

  for (const [place, height] of [
    [[4, 20.1], 16.8],
    [[13.1, 29.9], 16],
    [[22.2, 39.8], 15.2],
    [[31.7, 49.8], 14],
  ] satisfies [Place, number][])
    splayed(b, place, ground(height), soffit, way);
}

/** The lane between it and the Ministry of Defence, a floor under the street. */
function lane(b: ModelBuilder, glass: PaneBuilder) {
  const sill = up(SILL);
  const foot = ground(12);
  const wall = new Elevation(b, LOW_POINT, LOW_NORTH_EAST);
  shopfront(wall, glass, [0, wall.length], [sill, up(FOOT)], 1.55);

  // Concrete cast against boards, with tall louvres let into it.
  b.use(CONCRETE);
  wall.block([13, wall.length], [foot, sill], 0.12, -0.1);
  b.use(SHADE);

  for (let u = 22; u < wall.length - 4; u += 2.4)
    patch(wall, [u, u + 0.38], [foot + 1.7, sill - 0.9], 0.13);

  // Doors, under louvres and a canopy of glass on bronze arms.
  b.use(DARK_BRONZE);
  wall.block([0, 13], [foot, sill - 0.75], 0.1, -0.1);
  b.use(SHADE);

  for (let u = 1.6; u < 13; u += 1.9)
    patch(wall, [u, u + 0.04], [foot, sill - 0.8], 0.11);

  for (let y = sill - 0.72; y < sill - 0.05; y += 0.16) {
    b.use(DARK_BRONZE);
    patch(wall, [0, 13], [y, y + 0.09], 0.06);
  }

  const over = sill - 1.1;
  b.use(DARK_BRONZE);

  for (let u = 5; u <= 13; u += 2)
    board(b, wall.place(u, 0.1), wall.place(u, 2.3), [over - 0.2, over], 0.1);
  board(
    b,
    wall.place(4.9, 2.3),
    wall.place(13.1, 2.3),
    [over - 0.2, over],
    0.1
  );
  b.use(0x9c9c9c);
  sheet(
    b,
    [
      wall.place(4.8, 0.1),
      wall.place(13.2, 0.1),
      wall.place(13.2, 2.45),
      wall.place(4.8, 2.45),
    ],
    over + 0.03,
    "up"
  );

  // Round the back, which the lane comes up to by steps.
  const back = new Elevation(b, LOW_NORTH_EAST, LOW_NORTH_WEST);
  shopfront(back, glass, [0, back.length], [sill, up(FOOT)], 1.9);
  b.use(SHADE);
  back.block([0, back.length], [foot, sill], 0.08, -0.1);
  downlights(b, [37, -10.8], [3, -12.8], up(FOOT), 5);
}

/** What's on the roof: plant with one side of it open to the sky. */
function roof(b: ModelBuilder) {
  const deck = up(DECK);
  b.use(ROOF);
  sheet(b, OUTLINE, deck, "up");
  parapet(b, OUTLINE, deck, up(HEAD));

  const outer: readonly Place[] = [
    [6.3, -4.7],
    [4.85, -1.6],
    [4.05, 14.1],
    [10.8, 21.1],
    [31.9, 22.5],
    [33.1, -0.7],
    [32.4, -3.2],
  ];

  const well: readonly Place[] = [
    [6.6, -4.4],
    [6.1, 1.6],
    [31.7, 2.9],
    [32, -2.9],
  ];

  const cover: readonly Place[] = [well[1], ...outer.slice(2, 6), well[2]];
  const top = up(46.75);
  b.use(RIBBED);
  sides(b, outer, [deck, top]);
  sides(b, well, [deck, top], true);
  b.use(ROOF);
  sheet(b, cover, up(46.6), "up");
  sheet(b, [outer[0], outer[1], outer[2], well[1], well[0]], up(46.6), "up");
  b.use(DARK_BRONZE);

  outer.forEach((p, i) =>
    board(b, p, outer[(i + 1) % outer.length], [top - 0.1, top + 0.02], 0.3)
  );
  board(b, well[1], well[2], [top - 0.15, top + 0.02], 0.3);

  chillers(b, [12.65, -1.2], [9, 2.4], [up(43.4), up(45.5)], "across");
  chillers(b, [25.7, -0.4], [9, 2.4], [up(43.4), up(45.5)], "across");

  const box: readonly Place[] = [
    [12.9, 1.9],
    [12.4, 11.2],
    [24.2, 11.9],
    [24.7, 2.5],
  ];

  b.use(RIBBED);
  sides(b, box, [up(46.6), up(48.1)]);
  b.use(ROOF);
  sheet(b, box, up(48), "up");

  // A white hatch, and a rail round a few small things.
  b.use(WHITE);
  block(
    b,
    [
      [12.6, 18.2],
      [12.5, 20.6],
      [16.5, 20.8],
      [16.6, 18.4],
    ],
    [up(46.6), up(47.1)]
  );

  const rail: readonly Place[] = [
    [12.3, 13],
    [12.1, 17.4],
    [23.9, 18],
    [24.1, 13.6],
  ];

  for (let i = 1; i < rail.length; i++)
    for (const y of [47.1, 47.65])
      board(b, rail[i - 1], rail[i], [up(y), up(y) + 0.05], 0.05);

  for (const [x, z] of [
    [13, 14.4],
    [15, 13.7],
    [22.9, 15.6],
  ])
    b.box([x - 0.5, up(46.6), z - 0.4], [x + 0.5, up(47.4), z + 0.4]);
}

export const bowen40: Civic = {
  id: "bowen40",
  name: "40 Bowen Street",
  osm: 1050467385,
  site: SITE,
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    front(b, glass);
    others(b, glass);
    street(b, glass);
    roof(b);

    for (const [i, floor] of FLOORS.entries())
      offices(b, OUTLINE, CORE, floor, { lit: [0.6, 0.9, 0.4, 0.8, 0.7][i] });

    return { solid: b.build(), glass: glass.build() };
  },
};

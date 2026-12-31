import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { column, fin, grey, hung, lamps, lobby, room } from "./aitkenParts";
import { block, parapet, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Charles Fergusson Building between Bowen Street and Ballantrae Place, a
// government tower of the 1970s that Warren and Mahoney stripped to its frame
// and hung with glass in 2018: flat blue glass all over, cut by dark slots
// from the roof to a tall floor at the street.
//
// Its plan, its height and the plant on it are off the council's survey of
// 2022. The slots, the panes and the storeys were measured off the council's
// aerial photos and the photos sent in for its architecture award (2018); the
// foot and the canopy by the lane are off Thermosash's (2018).
//
// Guessed: the foot on the sides away from the lane, and the rooms.

const NW: Place = [-21.7, -13.4];
const NE: Place = [14.2, -11.5];
const SE: Place = [12.7, 17.3];
const SW: Place = [-23.2, 15.4];
const OUTLINE: readonly Place[] = [NW, NE, SE, SW];

const TOP = 56.4;
const HEAD = 55.6;

/** The glass stops here, over the tall floor at the street. */
const FOOT = 7.9;
const STOREYS = 14;
const DECK = 55.5;

const SLOT = 0x3c3c3c;
const FRAME = 0x565656;
const EDGE = 0x666666;
const UNDER = 0x5c5c5c;
const COLUMN = 0x6a6a6a;
const PLINTH = 0x626262;
const ROOF = 0x5c5c5c;
const RIBBED = 0x4e4e4e;
const PALE = 0xa8a8a8;

interface Side {
  p: Place;
  q: Place;
  /** Along the wall, where the dark slots are. */
  slots: readonly number[];
  /** Where the glass at the street starts, which goes up the hill. */
  street: Span;
}

const SIDES: readonly Side[] = [
  { p: SW, q: SE, slots: [5.1, 12.2, 19.5, 27], street: [1.2, -0.7] },
  { p: SE, q: NE, slots: [8.8, 20], street: [-0.7, 1.4] },
  { p: NE, q: NW, slots: [9, 16.6, 23.8, 30.9], street: [1.4, 3.4] },
  { p: NW, q: SW, slots: [8.9, 20.1], street: [3.4, 2.8] },
];

const INSET = 1.3;

function tower(b: ModelBuilder, glass: PaneBuilder) {
  SIDES.forEach(({ p, q, slots }, side) => {
    const wall = new Elevation(b, p, q);
    const edges = [0, ...slots, wall.length];
    const rise = (HEAD - FOOT) / STOREYS;

    for (let i = 1; i < edges.length; i++) {
      const [l, r] = [
        edges[i - 1] + (i > 1 ? 0.2 : 0),
        edges[i] - (i < edges.length - 1 ? 0.2 : 0),
      ];

      hung(wall, glass, [l, r], [FOOT, HEAD], STOREYS, {
        panes: Math.round((r - l) / 1.46),
        room: 3,
        wall: 0.32,
        lit: 0.42,
        behind: 0x3e,
        seed: side * 37 + i * 5,
      });
    }

    // Two lines to a storey: at each floor, and where its windows start.
    b.use(FRAME);

    for (let k = 1; k < STOREYS; k++)
      patch(
        wall,
        [0, wall.length],
        [FOOT + k * rise + rise * 0.32 - 0.03, FOOT + k * rise + rise * 0.32],
        0.1
      );

    b.use(SLOT);

    for (const u of slots) {
      patch(wall, [u - 0.2, u + 0.2], [FOOT, TOP], 0.02);
      fin(wall, u - 0.2, [FOOT, TOP - 0.1], { wide: 0.09, v: 0.2 });
      fin(wall, u + 0.2, [FOOT, TOP - 0.1], { wide: 0.09, v: 0.2 });
    }

    b.use(EDGE);
    bar(wall, [0, wall.length], [HEAD, TOP], 0.1, -0.2);
    bar(wall, [0, wall.length], [FOOT - 0.35, FOOT + 0.05], 0.12, -0.2);
  });
}

/** The tall floor at the street: glass on dark columns, in under the rest. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  // In a little from each corner, on the building's own axes.
  const inner = (
    [
      [NW, 1, 1],
      [NE, -1, 1],
      [SE, -1, -1],
      [SW, 1, -1],
    ] satisfies [Place, number, number][]
  ).map(([[x, z], e, s]): Place => [
    x + e * INSET - s * 0.05,
    z + s * INSET + e * 0.05,
  ]);

  b.use(UNDER);
  sheet(b, OUTLINE, FOOT - 0.35, "down");

  const [nw, ne, se, sw] = inner;

  for (const [i, [p, q]] of [
    [sw, se],
    [se, ne],
    [ne, nw],
    [nw, sw],
  ].entries()) {
    const { slots, street: ground } = SIDES[i];
    const wall = new Elevation(b, p, q);
    const parts = i % 2 ? 3 : 4;

    for (let k = 0; k < parts; k++) {
      const u: Span = [
        (wall.length * k) / parts,
        (wall.length * (k + 1)) / parts,
      ];

      const low = Math.max(
        ground[0] + ((ground[1] - ground[0]) * k) / parts,
        ground[0] + ((ground[1] - ground[0]) * (k + 1)) / parts
      );

      lobby(wall, glass, u, [low + 0.25, FOOT - 0.35], {
        pane: 1.7,
        rise: 2.45,
      });
      b.use(PLINTH);
      patch(wall, u, [-3.4, low + 0.25], 0);
    }

    b.use(FRAME);
    bar(wall, [0, wall.length], [4, 4.5], 0.08);
    b.use(COLUMN);

    for (const u of slots)
      wall.block(
        [u - INSET - 0.45, u - INSET + 0.45],
        [-3.4, FOOT],
        INSET - 0.2
      );
  }

  const core: readonly Place[] = [
    [-12, -5],
    [4, -4.2],
    [3.4, 8.6],
    [-12.6, 7.8],
  ];

  room(b, inner, core, [2.9, FOOT - 0.4], 1);
  room(b, inner, core, [-0.5, 2.6], 1);

  for (const [p, q] of [
    [sw, se],
    [se, ne],
    [nw, sw],
    [ne, nw],
  ]) {
    const wall = new Elevation(b, p, q);
    lamps(
      b,
      wall.place(2, -2.6),
      wall.place(wall.length - 2, -2.6),
      7.4,
      3,
      0.3
    );
    lamps(
      b,
      wall.place(2, 0.7),
      wall.place(wall.length - 2, 0.7),
      FOOT - 0.36,
      3.6
    );
  }

  // The way in from the lane, under a dark canopy with bars of light in it.
  const lane = new Elevation(b, SW, SE);
  b.use(0x484848);
  lane.block([23.6, 34.8], [3.5, 4.35], 3.1, -1.3);
  b.use(0x808080, 0xffffff);

  for (let k = 0; k < 5; k++)
    lane.face(
      [
        [25 + k * 1.9, 3.48, 0.1],
        [25.16 + k * 1.9, 3.48, 0.1],
        [25.16 + k * 1.9, 3.48, 2.7],
        [25 + k * 1.9, 3.48, 2.7],
      ],
      [0, -1, 0]
    );
  b.use(0x9a9a9a, grey(0.42));
  lane.block([27.6, 31.4], [-0.6, 2.4], -1.1, -1.4);
  b.use(COLUMN);

  for (const u of [23.9, 34.5])
    column(b, lane.place(u, 2.8), [-2, 3.5], 0.14, 6);
}

function roof(b: ModelBuilder) {
  b.use(ROOF);
  sheet(b, OUTLINE, DECK, "up");
  parapet(b, OUTLINE, DECK, TOP, 0.35);

  const plant: readonly Place[] = [
    [-14.8, -5.9],
    [6.6, -4.7],
    [5.8, 9.4],
    [-15.5, 8.2],
  ];

  b.use(RIBBED);
  sides(b, plant, [DECK, 60.2]);
  b.use(0x5e5e5e);

  plant.forEach((q, i) => {
    const wall = new Elevation(b, plant[(i + 1) % 4], q);

    for (let u = 0.5; u < wall.length; u += 1)
      patch(wall, [u, u + 0.3], [DECK, 60], 0.03);
  });

  // A pale slab over it, a little in, that shows over the glass from the hill.
  const upper: readonly Place[] = [
    [-14.3, -4.9],
    [5.9, -3.8],
    [5.2, 9],
    [-14.9, 7.9],
  ];

  b.use(ROOF);
  sheet(b, plant, 60.2, "up");
  b.use(RIBBED);
  sides(b, upper, [60.2, 62]);
  b.use(PALE);
  sides(b, upper, [62, 63.1]);
  b.use(ROOF);
  sheet(b, upper, 62.6, "up");
  b.use(PALE);
  parapet(b, upper, 62.6, 63.1, 0.3);
  b.use(0x3e3e3e);

  for (const [x, z] of [
    [-9, 1],
    [-2.6, 1.3],
  ])
    block(
      b,
      [
        [x - 1.1, z - 1.9],
        [x + 1.1, z - 1.8],
        [x + 1, z + 1.9],
        [x - 1.2, z + 1.8],
      ],
      [62.6, 62.75]
    );
}

export const fergusson: Civic = {
  id: "fergusson",
  name: "Charles Fergusson Building",
  osm: 62197393,
  site: [1748615.7, 5428906.8, 13.4],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    tower(b, glass);
    street(b, glass);
    roof(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

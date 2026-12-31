import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { grey, hung, lamps, lobby } from "./aitkenParts";
import { block, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 133 Molesworth Street, the long office block over the motorway. It was built
// in 1982 as the William Clayton Building, the first in the world to stand on
// lead and rubber bearings, and Studio Pacific gave it a new skin in 2016:
// folded white bands that bend with the walls, and plain dark ends between.
//
// Its plan and heights are off the council's survey, and which parts are white
// and which dark, the windows and the roof off the council's aerial photos of
// 2022 and that of 2025. The folds, the entrance and its canopy are off the
// architects' photos (2016).
//
// Guessed: the bands' exact depth, the low storey by the motorway, which is
// behind trees, and the rooms. Who's in it isn't written on it here.

/** The first storey's window head, and from each storey to the next. */
const HEAD = 4.7;
const STOREY = 4.05;
const WINDOW = 1.75;
const TOP = 22.7;
const head = (k: number) => HEAD + STOREY * k;

/** Where the white bands stop, over a lower storey that's set back. */
const UNDER = head(1);
const FOOT = -8.4;
const PODIUM = 6.45;

/** How far in the glass is behind the bands' folds. */
const DEEP = 0.7;

const WHITE = 0xc8c8c8;
const DARK = 0x606060;
const JOINT = 0x4a4a4a;
const STEEL = 0x707070;
const PALE = 0xb4b4b4;
const ROOF = 0xbcbcbc;
const SLOT = 0x5a5a5a;

const NORTH: Place = [14.4, -52.7];
const WEST: Place = [-48.3, 26.1];
const EAST: Place = [34.8, -35.5];

/** The walls that bend, each from its left end as it's seen from outside. */
const TO_THE_MOTORWAY: readonly Place[] = [
  EAST,
  [30.6, -38.4],
  [26.2, -41.5],
  NORTH,
  [-20.4, -9.2],
  [-26.3, -1.5],
  [-29.7, 1],
  [-31.2, 4.5],
  [-35.3, 9.8],
  [-38.4, 12],
  [-41.7, 19.2],
  WEST,
  [-36.8, 34.2],
];

const AT_THE_DOOR: readonly Place[] = [
  [11, 4.7],
  [16.6, 0.3],
  [19.6, -6.2],
  [23.1, -10.7],
];

const BY_THE_CORNER: readonly Place[] = [[30.2, -30.3], EAST];

/** The dark ends, straight and flat, that go down to the ground. */
const PLAIN: readonly (readonly Place[])[] = [
  [
    [-34.9, 34.8],
    [-22.3, 45],
    [0.8, 17],
    [7.3, 22.4],
    [17.4, 9.8],
    [11, 4.7],
  ],
  [
    [23.1, -10.7],
    [24.6, -10.4],
    [34.5, -22.9],
    [28.2, -28],
  ],
];

const OUTLINE: readonly Place[] = [
  ...TO_THE_MOTORWAY,
  ...PLAIN[0],
  ...AT_THE_DOOR.slice(1),
  ...PLAIN[1].slice(1),
];

/** One bay of a wall that bends: `turn` is how far its ends lean at the bends. */
interface Bay {
  wall: Elevation;
  turn: Span;
}

function bays(b: ModelBuilder, line: readonly Place[]): Bay[] {
  const ways = line.slice(1).map((q, i): Place => {
    const [dx, dz] = [q[0] - line[i][0], q[1] - line[i][1]];
    const long = Math.hypot(dx, dz);

    return [dx / long, dz / long];
  });

  const lean = (i: number) => {
    if (i === 0 || i === ways.length) return 0;
    const [[ax, az], [cx, cz]] = [ways[i - 1], ways[i]];

    return (cx * az - cz * ax) / (1 + cx * ax + cz * az);
  };

  return ways.map((_, i) => ({
    wall: new Elevation(b, line[i], line[i + 1]),
    turn: [lean(i), lean(i + 1)],
  }));
}

/** A line of [out, up]s drawn along a bay, and mitred at its bends. */
function folded({ wall, turn: [p, q] }: Bay, line: readonly Span[]) {
  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    wall.face(
      [
        [-v * p, y, v],
        [wall.length + v * q, y, v],
        [wall.length + w * q, z, w],
        [-w * p, z, w],
      ],
      [0, v - w, z - y]
    );
  }
}

/** The white bands from the roof down, and dark glass deep between them. */
function white(
  b: ModelBuilder,
  glass: PaneBuilder,
  line: readonly Place[],
  seed: number
) {
  bays(b, line).forEach((bay, i) => {
    const { wall, turn } = bay;
    const [l, r] = [DEEP * turn[0], wall.length - DEEP * turn[1]];

    hung(wall, glass, [l, r], [UNDER, head(4)], 3, {
      v: 0.05 - DEEP,
      panes: Math.max(1, Math.round((r - l) / 1.45)),
      room: 4,
      wall: 1 - WINDOW / STOREY,
      lit: 0.45,
      seed: seed + i * 7,
    });

    b.use(WHITE);
    folded(bay, [
      [-DEEP, head(4)],
      [-0.26, head(4)],
      [0, head(4) + 0.8],
      [-0.12, TOP],
    ]);

    // Each leans out to a fold and back in, so half's in shade.
    for (let k = 1; k < 4; k++)
      folded(bay, [
        [-DEEP, head(k)],
        [-0.26, head(k)],
        [0, head(k) + 1],
        [-0.2, head(k + 1) - WINDOW],
        [-DEEP, head(k + 1) - WINDOW],
      ]);
  });
}

/** Dark panels and ribbons of glass, one flush with the other. */
function plain(
  b: ModelBuilder,
  glass: PaneBuilder,
  line: readonly Place[],
  seed: number
) {
  bays(b, line).forEach(({ wall }, i) => {
    const { length } = wall;

    if (length < 2) {
      b.use(DARK);
      patch(wall, [0, length], [FOOT, TOP], 0);

      return;
    }

    hung(wall, glass, [0, length], [head(-1), head(4)], 5, {
      v: -0.06,
      panes: Math.round(length / 1.4),
      room: 4,
      wall: 1 - WINDOW / STOREY,
      lit: 0.36,
      seed: seed + i * 5,
    });
    b.use(DARK);
    bar(wall, [0, length], [head(4), TOP], 0, -0.15);

    for (let k = 0; k < 4; k++)
      bar(wall, [0, length], [head(k), head(k + 1) - WINDOW], 0, -0.15);
    bar(wall, [0, length], [FOOT, head(0) - WINDOW], 0, -0.15);

    // A line of light metal under each window, and the joints between panels.
    b.use(STEEL);

    for (let k = 0; k <= 4; k++)
      patch(
        wall,
        [0, length],
        [head(k) - WINDOW - 0.1, head(k) - WINDOW],
        0.02
      );

    b.use(JOINT);
    const panels = Math.max(1, Math.round(length / 7.2));

    for (let j = 1; j < panels; j++) {
      const u = (length * j) / panels;
      patch(wall, [u - 0.04, u + 0.04], [FOOT, TOP], 0.025);
    }
  });
}

/** By the motorway: a low storey in dark panels, and one set back over it. */
function podium(b: ModelBuilder, glass: PaneBuilder) {
  const line: readonly Place[] = [
    [34, -35],
    [25.9, -40.4],
    [13.7, -50.7],
    [-47.2, 24.5],
    [-36.6, 33.6],
  ];

  bays(b, line).forEach((bay, i) => {
    const { wall, turn } = bay;
    const { length } = wall;
    const [l, r] = [1.2 * turn[0], length - 1.2 * turn[1]];

    hung(wall, glass, [0, length], [head(0) - WINDOW, head(0)], 1, {
      v: -0.06,
      panes: Math.round(length / 1.5),
      room: 5,
      lit: 0.3,
      seed: 71 + i,
    });
    hung(wall, glass, [l, r], [PODIUM, UNDER], 1, {
      v: -1.2,
      panes: Math.round(length / 1.5),
      room: 5,
      lit: 0.36,
      seed: 81 + i,
    });
    b.use(DARK);
    bar(wall, [0, length], [FOOT, head(0) - WINDOW], 0, -0.15);
    bar(wall, [0, length], [head(0), PODIUM], 0, -0.15);
    b.use(JOINT);

    for (let u = 7; u < length - 3; u += 7)
      patch(wall, [u - 0.04, u + 0.04], [FOOT, PODIUM], 0.02);
    b.use(PALE);
    folded(bay, [
      [0.06, PODIUM - 0.16],
      [0.06, PODIUM + 0.06],
      [-0.4, PODIUM + 0.06],
    ]);
  });

  b.use(0x7c7c7c);
  sheet(b, [...line, [-30, 30], [28, -29]], PODIUM, "up");
  b.use(0x9a9a9a);
  sheet(b, OUTLINE, UNDER, "down");
}

/** The way in: glass under the white, and a canopy folded like a dart. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const floor = 1.4;

  bays(b, AT_THE_DOOR).forEach(({ wall, turn }, i) => {
    const [l, r] = [DEEP * turn[0], wall.length - DEEP * turn[1]];

    lobby(wall, glass, [l, r], [floor, HEAD], { pane: 1.5, v: -DEEP });
    hung(wall, glass, [l, r], [HEAD, UNDER], 1, {
      v: 0.05 - DEEP,
      panes: Math.round((r - l) / 1.45),
      wall: 1 - WINDOW / STOREY,
      lit: 0.6,
      seed: 91 + i,
    });
    b.use(0x747474);
    patch(wall, [l, r], [FOOT, floor], -DEEP);
    b.use(DARK);
    patch(wall, [l, r], [HEAD - 0.1, HEAD + 0.3], 0.08 - DEEP);
  });

  const lobbyFloor: readonly Place[] = [
    ...AT_THE_DOOR,
    [17.4, -15.2],
    [5.4, -0.2],
  ];

  b.use(0x5c5c5c, grey(0.22));
  sheet(b, lobbyFloor, floor + 0.02, "up");
  b.use(0xa0a0a0, grey(0.42));
  sheet(b, lobbyFloor, HEAD - 0.05, "down");
  const back = new Elevation(b, [5.4, -0.2], [17.4, -15.2]);
  b.use(0x8a8a8a, grey(0.36));
  patch(back, [0, back.length], [floor, HEAD], 0.1);
  lamps(b, [11, 1], [19.2, -10.6], HEAD - 0.07, 2, 0.2);

  // From the wall out to its edge: low at both ends, and high at the fold.
  const wall = new Elevation(b, [12.4, 3.6], [22, -8.6]);

  const [low, ridge, end]: Span[] = [
    [-0.6, 5],
    [6, 6.7],
    [wall.length + 0.4, 5.4],
  ];

  const reach = 3.8;
  const thick = 0.4;

  for (const [[u, y], [w, z]] of [
    [low, ridge],
    [ridge, end],
  ]) {
    b.use(WHITE);
    wall.face(
      [
        [u, y, 0],
        [w, z, 0],
        [w, z, reach],
        [u, y, reach],
      ],
      [0, 1, 0]
    );
    wall.face(
      [
        [u, y - thick, reach],
        [w, z - thick, reach],
        [w, z, reach],
        [u, y, reach],
      ],
      [0, 0, 1]
    );
    b.use(0xb4b4b4, 0x1e1e1e);
    wall.face(
      [
        [u, y - thick, 0],
        [w, z - thick, 0],
        [w, z - thick, reach],
        [u, y - thick, reach],
      ],
      [0, -1, 0]
    );
  }

  b.use(WHITE);

  for (const [[u, y], side] of [
    [low, -1],
    [end, 1],
  ] satisfies [Span, number][])
    wall.face(
      [
        [u, y - thick, 0],
        [u, y - thick, reach],
        [u, y, reach],
        [u, y, 0],
      ],
      [side, 0, 0]
    );

  // It rests on a wall at one end, and on struts that lean under the fold.
  wall.block([end[0] - 3.4, end[0] - 2.6], [-0.6, 5.3], 3.2, 0.6);
  b.use(0xa4a4a4);

  for (const [u, w] of [
    [ridge[0] - 3.4, ridge[0] - 0.3],
    [ridge[0] + 3.6, ridge[0] + 0.3],
  ])
    for (const [y, z, v] of [
      [4.5, 6.25, 2.4],
      [4.5, 6.25, 0.4],
    ])
      wall.face(
        [
          [u - 0.1, y, v],
          [u + 0.1, y, v],
          [w + 0.1, z, v],
          [w - 0.1, z, v],
        ],
        [0, 0, 1]
      );

  // Steps up to it.
  b.use(0x8a8a8a);

  for (let i = 0; i < 4; i++)
    wall.block([1, wall.length - 1], [-1.2, floor - 0.3 * i], 5 + i * 0.45, -1);
}

function roof(b: ModelBuilder) {
  b.use(ROOF);
  sheet(b, OUTLINE, TOP - 0.12, "up");

  // Two long dark gutters.
  b.use(SLOT);

  for (const [[ax, az], [cx, cz]] of [
    [
      [20.3, -45.2],
      [-40, 29.3],
    ],
    [
      [26.6, -28],
      [-27, 39.2],
    ],
  ] satisfies [Place, Place][]) {
    const at = (x: number, z: number, s: number): Vec => [
      x + 0.23 * s,
      TOP - 0.1,
      z + 0.19 * s,
    ];

    b.quad(
      [ax, 0, az],
      at(ax, az, -1),
      at(ax, az, 1),
      at(cx, cz, 1),
      at(cx, cz, -1)
    );
  }

  const north: readonly Place[] = [
    [7.5, -28.5],
    [13.4, -23.7],
    [12.4, -22.6],
    [17.7, -17.7],
    [3.9, 0],
    [-8, -9.7],
  ];

  const south: readonly Place[] = [
    [-16.4, 1.3],
    [-5.6, 10.9],
    [-20, 30],
    [-26.4, 24.9],
    [-25.2, 23.4],
    [-30.4, 18.5],
  ];

  b.use(PALE);
  block(b, north, [TOP - 0.12, 25.7]);
  block(b, south, [TOP - 0.12, 26]);

  // Between them, machines behind louvres with the sky over them.
  const well: readonly Place[] = [north[5], north[4], south[1], south[0]];
  b.use(0x8e8e8e);
  sides(b, well, [TOP - 0.12, 24.8]);
  sides(b, well, [TOP - 0.12, 24.8], true);
  b.use(SLOT);
  sheet(b, well, TOP - 0.06, "up");

  for (const [x, z] of [
    [-4.7, -2.2],
    [-8.6, 2.6],
  ] satisfies Place[]) {
    const at = (u: number, v: number): Place => [
      x + 0.78 * u - 0.63 * v,
      z + 0.63 * u + 0.78 * v,
    ];

    b.use(0xa4a4a4);
    block(
      b,
      [at(-3.6, -1.2), at(3.6, -1.2), at(3.6, 1.2), at(-3.6, 1.2)],
      [TOP, 24.4]
    );
    b.use(0x484848);

    for (let i = 0; i < 12; i++) {
      const [cx, cz] = at(-2.95 + (i % 6) * 1.18, i < 6 ? -0.58 : 0.58);
      sheet(
        b,
        Array.from({ length: 6 }, (_, k): Place => [
          cx + Math.cos((k * Math.PI) / 3) * 0.46,
          cz + Math.sin((k * Math.PI) / 3) * 0.46,
        ]),
        24.42,
        "up"
      );
    }
  }

  // The glass porch at the corner by the lights.
  const porch: readonly Place[] = [
    [28.2, -28],
    [34.4, -23.2],
    [34.7, -24.6],
    [33.8, -34.2],
  ];

  b.use(0x868686);
  sheet(b, porch, 5.2, "up");
  b.use(0x747474, 0x141414);
  sheet(b, porch, 5, "down");
  b.use(DARK);
  sides(b, porch, [4.9, 5.3]);
}

export const healthMolesworth: Civic = {
  id: "health-molesworth",
  name: "133 Molesworth Street",
  osm: 334114072,
  site: [1748862.5, 5429403.5, 21.9],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    white(b, glass, TO_THE_MOTORWAY, 3);
    white(b, glass, AT_THE_DOOR, 5);
    white(b, glass, BY_THE_CORNER, 9);
    PLAIN.forEach((line, i) => plain(b, glass, line, 31 + i * 20));

    // A dark strip where the white meets the plain, and glass in the corner.
    const strip = new Elevation(b, [-36.8, 34.2], [-34.9, 34.8]);
    b.use(DARK);
    patch(strip, [0, strip.length], [FOOT, TOP], -0.2);
    const corner = new Elevation(b, [28.2, -28], [30.2, -30.3]);
    hung(corner, glass, [0, corner.length], [0.6, TOP], 5, {
      panes: 2,
      lit: 0.6,
      seed: 5,
    });
    const under = new Elevation(b, [30.2, -30.3], EAST);
    hung(under, glass, [0, under.length], [0.6, UNDER], 2, {
      panes: 5,
      lit: 0.6,
      seed: 6,
    });

    podium(b, glass);
    entrance(b, glass);
    roof(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

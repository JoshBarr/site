import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Opening, Span } from "./elevation";
import { around, arched, bar, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import {
  awning,
  frontage,
  hangingSign,
  ledge,
  windows,
} from "./warehouseParts";

// The warehouse at 26 Allen Street that was put up in 1923, with flats on top
// of it since the late 1990s and the Fringe Bar at its foot: two floors of
// blue plaster with a hood over the windows and a pale frame round the doors,
// and three pale floors over those, the middle of them glazed.
//
// The council's block has the walls, which step out in the middle and back at
// the top. The front and the side over next door's roof were measured off its
// aerial photos (2022), and what's in them is off Bayleys' photos of 2018. The
// awnings are only in the later ones.
//
// Guessed: how far things stand out, and the bars in the side's windows. The
// flats were to come down by an order of 2018, but they're still there in the
// aerial photo of 2025.

const BLUE = 0x5e5e5e;
const DEEP = 0x464646;
const CREAM = 0xb0b0b0;
const PALE = 0xb6b6b6;
const WORN = 0x9a9a9a;
const SASH = 0xc0c0c0;
const DARK = 0x3c3c3c;
const STEEL = 0x5a5a5a;
const TIMBER = 0x666666;

const DOWN = -0.6;
const WAY: Place = [0.4086, -0.9127];

/** The middle: three bays, and the whole of it further out than the sides. */
const BAYS: Span[] = [
  [1.0, 3.55],
  [4.2, 6.75],
  [7.45, 10.05],
];

function middle(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [14.42, 11.22], WAY, 11.24);
  const { length } = wall;
  const whole: Span = [0, length];

  const holes = BAYS.flatMap((u): Opening[] => [
    { u, y: [16.35, 18.55] },
    { u, y: [13.75, 15.45] },
  ]);

  b.use(PALE);
  wall.skin(whole, [12.3, 18.7], 0.05, holes, 0.02);
  windows(wall, glass, holes, {
    v: 0.09,
    paint: STEEL,
    meet: 0,
    grid: [5, 3],
    frame: 0.05,
    lit: 0.5,
  });
  b.use(BLUE);

  for (const u of BAYS) patch(wall, u, [12.4, 13.45], 0.07);
  b.use(PALE);

  for (const [l, r] of [
    [0.02, 0.9],
    [3.62, 4.13],
    [6.82, 7.38],
    [10.12, length - 0.02],
  ] satisfies Span[])
    wall.block([l, r], [12.35, 18.7], 0.3, 0, "upright");

  for (const u of BAYS) {
    ledge(wall, u, [13.5, 13.78], 0.24, 0.05, false);
    ledge(wall, u, [16.1, 16.36], 0.24, 0.05, false);
  }

  for (const [low, high, out] of [
    [15.5, 16.1, 0.6],
    [18.6, 19.25, 0.62],
  ])
    ledge(wall, [-0.3, length + 0.3], [low, high], out);

  // The blue floors, their hood and the little diamond over it.
  const tall = [
    [1.0, 3.6],
    [4.2, 6.75],
    [7.45, 10.0],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [7.05, 9.45] }));

  b.use(BLUE);
  wall.skin(whole, [6, 12.35], 0.05, tall, 0.02);
  patch(wall, whole, [DOWN, 6], 0.05);
  windows(wall, glass, tall, {
    v: 0.09,
    paint: SASH,
    meet: 0.5,
    small: [4, 2],
    across: 4,
    frame: 0.09,
    lit: 0.6,
  });
  b.use(SASH);

  for (const { u, y } of tall) {
    wall.surround({ u, y }, 0.1, 0.12);
    wall.block([u[0] - 0.14, u[1] + 0.14], [y[0] - 0.2, y[0]], 0.26);
  }

  b.use(BLUE);

  for (const u of [0.42, length - 0.42])
    wall.block(around(u, 0.4), [DOWN, 12.1], 0.26, 0, "upright");
  b.use(DEEP);
  ledge(wall, [-0.12, length + 0.12], [11.98, 12.36], 0.42);
  ledge(wall, [0.7, length - 0.9], [10.2, 10.75], 0.9);
  bar(wall, [0.9, length - 1.1], [9.95, 10.2], 0.3);
  b.use(0x8e8e8e);

  const [u, y] = [5.56, 11.35];

  const diamond = (r: number): Span[] => [
    [u - r, y],
    [u, y - r],
    [u + r, y],
    [u, y + r],
  ];

  wall.shape(diamond(0.42), 0.12);
  b.use(DEEP);
  wall.shape(diamond(0.24), 0.14, 0.12);

  portal(wall, glass);
}

/** The frame round the doors, which steps up in its middle. */
function portal(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = [0.5, 10.75];

  const openings: Opening[] = [
    { u: [1.35, 3.6], y: [0.25, 4.05] },
    { u: [4.55, 6.75], y: [DOWN, 4.05] },
    { u: [7.65, 9.95], y: [DOWN, 3.9] },
  ];

  const boards = openings.map(({ u }): Opening => ({ u, y: [4.4, 5.05] }));
  b.use(CREAM);
  wall.skin([l, r], [DOWN, 6.15], 0.34, [...openings, ...boards], 0.05);
  wall.block([1.7, 9.55], [6.15, 6.75], 0.34);
  wall.block([1.3, 9.95], [6.15, 6.45], 0.33);
  b.use(WORN);
  wall.row([2.0, 9.25], [6.35, 6.58], 0.4, 0.34, 0.16, 0.34);
  bar(wall, [1.7, 9.55], [6.68, 6.8], 0.42, 0.3);

  // Lines let into it, and the two piers in the middle.
  for (const [u, low, high] of [
    [l + 0.42, DOWN, 5.7],
    [r - 0.42, DOWN, 5.7],
  ] as const)
    wall.block(around(u, 0.09), [low, high], 0.4, 0.34, "upright");
  bar(wall, [l + 0.33, r - 0.33], [5.56, 5.72], 0.4, 0.34);

  for (const u of [4.08, 7.2]) {
    wall.block(around(u, 0.24), [DOWN, 4.7], 0.46, 0.34, "upright");
    wall.block(around(u, 0.33), [4.7, 4.95], 0.56, 0.34);
  }

  const [shown, door, open] = openings;
  windows(wall, glass, [shown], {
    v: 0.12,
    paint: SASH,
    meet: 0,
    grid: [4, 5],
    lit: 1,
    glow: 0x84,
  });
  windows(wall, glass, boards, { v: 0.2, paint: WORN, meet: 0, lit: 0.8 });

  // A wall set back with a round-headed door in it, and an open doorway.
  const leaf: Opening = { u: [5.1, 6.1], y: [DOWN, 2.95], rise: 0.5 };
  b.use(0xa2a2a2);
  wall.skin(door.u, door.y, 0.16, [leaf], 0.02);
  arched(wall, glass, leaf, 0.08, 0xa2a2a2, { across: 2, lit: 1, glow: 0x90 });
  b.use(SASH);
  wall.surround(leaf, 0.1, 0.22);
  b.use(DARK, 0x303030);
  patch(wall, open.u, open.y, 0.1);
  b.use(STEEL);

  for (const u of [open.u[0] + 0.05, open.u[1] - 0.05])
    wall.block(around(u, 0.05), open.y, 0.3, 0.1, "upright");

  hangingSign(wall, [6.95, 3.1], {
    from: 0.55,
    wide: 1.05,
    tall: 1.2,
    board: 0x424242,
  });
}

/** One side of the front: a flat's balcony, a hole, a window and a shop. */
function flank(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Elevation,
  [l, r]: Span,
  { outer, u }: { outer: Span; u: Span },
  seed: number
) {
  const pit = { u, y: [13.75, 14.95] } satisfies Opening;
  const hole = { u, y: [10.5, 11.45] } satisfies Opening;
  const sash = { u, y: [6.25, 8.6] } satisfies Opening;
  b.use(PALE);
  wall.skin([l, r], [12.05, 16.8], 0.24, [pit], 0.03);
  wall.face(
    [
      [l, 16.8, -0.25],
      [r, 16.8, -0.25],
      [r, 16.8, 0.24],
      [l, 16.8, 0.24],
    ],
    [0, 1, 0]
  );
  b.use(BLUE);
  wall.skin([l, r], [4.4, 12.05], 0.24, [hole, sash], 0.03);

  for (const { u: span, y } of [pit, hole]) {
    b.use(DARK, 0x1a1a1a);
    patch(wall, span, y, 0.035);
    b.use(STEEL);
    bar(wall, span, [y[0] + 0.32, y[0] + 0.37], 0.16, 0.12);
  }

  windows(wall, glass, [sash], {
    v: 0.12,
    paint: SASH,
    meet: 0.5,
    small: [4, 2],
    across: 4,
    frame: 0.09,
    seed,
    lit: 0.7,
  });
  b.use(SASH);
  wall.block([u[0] - 0.1, u[1] + 0.1], [6.02, 6.25], 0.42, 0.24);
  wall.block([u[0] - 0.05, u[1] + 0.05], [10.0, 10.45], 0.36, 0.24);

  b.use(BLUE);
  wall.block(outer, [DOWN, 12.0], 0.42);
  b.use(DEEP);
  ledge(wall, [l, r], [11.72, 12.08], 0.46);
  wall.block([outer[0] - 0.05, outer[1] + 0.05], [11.95, 12.25], 0.56);

  // Doors for the vans that came in here, four leaves of timber and glass.
  const garage: Opening = { u, y: [DOWN, 3.05] };
  b.use(BLUE);
  wall.skin([l, r], [DOWN, 4.4], 0.24, [garage], 0.03);
  b.use(TIMBER);
  patch(wall, u, garage.y, 0.07);
  const leaves = lights([u[0] + 0.04, u[1] - 0.04], 4, 0.05);

  for (const leaf of leaves) {
    b.use(0x767676);

    for (const y of [
      [-0.05, 0.75],
      [0.85, 1.6],
    ] satisfies Span[])
      patch(wall, [leaf[0] + 0.07, leaf[1] - 0.07], y, 0.085);
  }

  windows(
    wall,
    glass,
    leaves.map(([p, q]): Opening => ({
      u: [p + 0.07, q - 0.07],
      y: [1.75, 2.9],
    })),
    { v: 0.12, paint: TIMBER, meet: 0.5, lit: 0.6, frame: 0.03, seed }
  );
  windows(wall, glass, [{ u, y: [4.65, 5.4] }], {
    v: 0.27,
    paint: STEEL,
    meet: 0,
    across: 3,
    lit: 0.8,
  });
  awning(wall, [u[0] - 0.2, u[1] + 0.3], {
    from: 0.24,
    high: 3.95,
    out: 1.4,
    low: 3.3,
    fringe: 0.3,
    tone: 0x7e7e7e,
  });
}

/** The floor that's set back behind the balconies, and the one over that. */
function setBack(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [11.0, 13.52], WAY, 18.2);

  for (const u of [
    [0.55, 3.1],
    [15.1, 17.9],
  ] satisfies Span[])
    windows(wall, glass, [{ u, y: [16.85, 18.3] }], {
      v: 0.09,
      paint: STEEL,
      meet: 0,
      across: 4,
      lit: 0.6,
    });
  b.use(PALE);
  ledge(wall, [0, 18.1], [19.75, 20.05], 0.2);

  const top = frontage(b, [7.85, 11.95], [0.4075, -0.9132], 11);
  const strip: Opening = { u: [0.4, 10.6], y: [20.45, 21.65] };
  windows(top, glass, [strip], { v: 0.09, paint: STEEL, meet: 0, across: 9 });
  b.use(WORN);
  ledge(top, [-0.2, 11.2], [22.35, 22.7], 0.45);
}

/** The side that shows over next door's roof. */
function overNextDoor(b: ModelBuilder, glass: PaneBuilder) {
  const wall = frontage(b, [20.0, -2.6], [-0.9147, -0.4042], 24.5);

  const small = [
    [2.2, 3.8],
    [7.8, 9.5],
  ].flatMap(([l, r]): Opening[] => [
    { u: [l, r], y: [16.45, 17.15] },
    { u: [l, r], y: [13.3, 13.95] },
  ]);

  windows(
    wall,
    glass,
    [
      ...small,
      { u: [14.75, 15.75], y: [16.5, 17.2] },
      { u: [19.75, 21.6], y: [16.6, 17.35] },
    ],
    { v: 0.09, paint: STEEL, meet: 0, across: 2, frame: 0.05 }
  );

  for (const y of [
    [16.35, 17.7],
    [13.35, 14.5],
  ] satisfies Span[]) {
    b.use(DARK, 0x1a1a1a);
    patch(wall, [11, 13.6], y, 0.04);
    b.use(STEEL);
    bar(wall, [11, 13.6], [y[0] + 0.45, y[0] + 0.5], 0.12, 0.04);
  }

  b.use(WORN);

  for (const y of [10.3, 15.0, 18.2])
    patch(wall, [0.3, 24.2], around(y, 0.02), 0.03);
}

/** The back, over the car park: a balcony and a window for each flat. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far] = [
    frontage(b, [-2.2, -11.9], [-0.4075, 0.9135], 8.1),
    frontage(b, [-7.06, -5.14], [-0.4175, 0.9087], 8.9),
  ];

  const floors: Span[] = [
    [15.55, 17.9],
    [12.35, 14.75],
    [9.35, 11.65],
    [5.65, 8.05],
  ];

  const look = { v: 0.12, paint: STEEL, meet: 0, frame: 0.06 };

  for (const y of floors) {
    b.use(DARK, 0x1a1a1a);
    patch(near, [0.7, 4.85], y, 0.05);
    patch(far, [2.75, 4.2], y, 0.05);
    b.use(STEEL);
    bar(near, [0.7, 4.85], [y[0] + 0.95, y[0] + 1.02], 0.12, 0.05);
    bar(far, [2.75, 4.2], [y[0] + 0.95, y[0] + 1.02], 0.12, 0.05);
    windows(near, glass, [{ u: [5.1, 6.1], y }], look);
    windows(far, glass, [{ u: [0.4, 2.65], y }], { ...look, across: 2 });
    windows(
      far,
      glass,
      [{ u: [4.5, 5.45], y: [y[0] + 0.75, y[1] - 0.6] }],
      look
    );
  }

  windows(
    near,
    glass,
    [
      { u: [0.7, 3.45], y: [19.75, 21.3] },
      { u: [5.1, 6.2], y: [19.75, 21.3] },
    ],
    { ...look, across: 2 }
  );
  windows(
    far,
    glass,
    [
      { u: [0.4, 4.2], y: [19.8, 21.2] },
      { u: [4.5, 5.45], y: [19.8, 21.2] },
    ],
    { ...look, across: 2 }
  );
}

export const allen26: Civic = {
  id: "allen-26",
  name: "Warehouse, 26 Allen Street",
  osm: 293131756,
  site: [1749200.3, 5427157.5, 2.5],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    middle(b, glass);

    const start: Place = [12.3, 14.28];
    const left = frontage(b, start, WAY, 3.7);

    const right = frontage(
      b,
      [start[0] + WAY[0] * 14.93, start[1] + WAY[1] * 14.93],
      WAY,
      3.62
    );

    flank(b, glass, left, [0, 3.7], { outer: [0, 0.85], u: [1.05, 3.45] }, 3);
    flank(
      b,
      glass,
      right,
      [0, 3.62],
      { outer: [2.72, 3.6], u: [0.15, 2.5] },
      8
    );
    setBack(b, glass);
    overNextDoor(b, glass);
    behind(b, glass);

    // Out from the sides to the middle, and round the outer ends.
    b.use(PALE);
    left.face(
      [
        [0, 12.05, 0],
        [0, 12.05, 0.24],
        [0, 16.8, 0.24],
        [0, 16.8, 0],
      ],
      [-1, 0, 0]
    );
    right.face(
      [
        [right.length, 12.05, 0],
        [right.length, 12.05, 0.24],
        [right.length, 16.8, 0.24],
        [right.length, 16.8, 0],
      ],
      [1, 0, 0]
    );

    return { solid: b.build(), glass: glass.build() };
  },
};

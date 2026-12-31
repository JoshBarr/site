import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  bands,
  BRICK,
  CONCRETE,
  courses,
  EDGE,
  feet,
  gallery,
  glazed,
  joints,
  LIP,
  mass,
  pipe,
  plane,
  RAIL,
  ROOF,
  round,
  SILL,
  STOREY,
} from "./hospitalTowers";
import { bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Clinical Services Block, opened in 1978: twelve floors of raw concrete,
// with sunshade galleries down its two long sides, brick under the windows and
// the old helipad on its roof.
//
// The plan and the heights are the council's 2022 block. The floors' edges, the
// brick, the windows, the panels' joints, the lift shafts and the slot windows
// beside them are measured off the council's own aerial photos (2022), and the
// helipad, its net and the roofs are off the aerial photo of 2025.
//
// Guessed: how far in the galleries go, how the windows are divided, and
// what's behind the low roofs round its foot, where no photo sees.

/** `u` is north along the building's length, `v` east. */
const ax = axes(-12);

const FOOT = -1.5;
const PALE_ROOF = 0x9c9c9c;
const WHITE = 0xc0c0c0;
const RUST = 0x6a6a6a;
const PAD = 0x4c4c4c;
const MARK = 0x8a8a8a;
const NET = 0x585858;

/** The feet of the white edges, from under the top floor's windows down. */
const FLOORS = feet(42.1, 11);

/** Windows in one flat wall: glass under a floor's edge, then a sill and brick. */
function windows(
  wall: Elevation,
  glass: PaneBuilder,
  bays: readonly Span[],
  levels: readonly number[]
) {
  const { b } = wall;

  for (const foot of levels)
    for (const bay of bays) {
      glazed(wall, glass, { u: bay, y: [foot - 1.55, foot] }, 0.08, 5);
      b.use(SILL);
      bar(wall, bay, [foot - 1.8, foot - 1.55], 0.16);
      b.use(BRICK);
      patch(wall, bay, [foot - STOREY + LIP, foot - 1.8], 0.05);
    }
}

/** The north end of the middle, which looks over the old hospital's roofs. */
function northEnd(b: ModelBuilder, glass: PaneBuilder) {
  const wall = ax.side(b, [21.1, 8.2], [21.1, -12.9]);
  const { length } = wall;

  b.use(CONCRETE);
  patch(wall, [0, 7.3], [FOOT, 49.2], 0);
  patch(wall, [7.3, length], [FOOT, 47.9], 0);
  windows(
    wall,
    glass,
    [
      [0.7, 7],
      [7.5, 13.6],
    ],
    [FLOORS[0] + STOREY, ...FLOORS.slice(0, 10)]
  );
  joints(wall, [13.6, length], [FOOT, 47.9], 1.25);
  bands(wall, [0, length], [FLOORS[0] + STOREY, ...FLOORS]);

  // Round the corner it's blank, and then windows as far as the wing.
  const west = ax.side(b, [21.1, -12.9], [7.9, -12.9]);
  b.use(CONCRETE);
  patch(west, [0, 8.1], [FOOT, 47.9], 0);
  joints(west, [0, 8.1], [FOOT, 47.9], 1.35);
  bands(west, [0, 8.1], FLOORS);
  gallery(west, glass, {
    along: [8.1, west.length],
    levels: FLOORS,
    deep: 0.5,
    columns: [],
    under: BRICK,
    head: 47.9,
  });

  // Over the low link to the ward block there's only plain sheet.
  const east = ax.side(b, [7.9, 8.2], [21.1, 8.2]);
  b.use(0x8a8a8a);
  patch(east, [0, east.length], [42.9, 49.2], 0);

  // The rusty roof, a step up from the white one, with its ribs.
  b.use(PALE_ROOF);
  ax.deck(b, [4.9, 21.1], [-12.9, 0.9], 47.6);
  b.use(RUST);
  ax.deck(b, [6, 21.2], [0.9, 8.2], 49);
  mass(b, ax, [6, 21.2], [0.9, 8.2], [47.6, 49], 0x747474, { sides: "sw" });
  b.use(0x7c7c7c);

  for (let v = 1.8; v < 8; v += 0.9)
    plane(b, ax, [
      [6, v, 49.03],
      [6, v + 0.12, 49.03],
      [21.2, v + 0.12, 49.03],
      [21.2, v, 49.03],
    ]);
}

/** One of the long sides: galleries between two blank towers. */
function longSide(b: ModelBuilder, glass: PaneBuilder, east: boolean) {
  const [edge, inner] = east ? [22.7, 16.1] : [-26.9, -20.3];
  const deep = 1.45;
  const top = east ? 44.5 : 45.2;
  const roof = east ? 43.3 : 44.2;

  const [near, far]: [Span, Span] = [
    [-25.1, -23.1],
    [3, 7.9],
  ];

  const wall = east
    ? ax.side(b, [near[1], edge], [far[0], edge])
    : ax.side(b, [far[0], edge], [near[1], edge]);

  const { length } = wall;

  gallery(wall, glass, {
    along: [0, length],
    levels: FLOORS.slice(0, 10),
    deep,
    columns: [6.4, 13.1, 19.7],
    wide: 0.7,
    under: BRICK,
    head: 43.05,
  });

  // Under the lowest gallery.
  b.use(CONCRETE);
  patch(wall, [0, length], [FOOT, FLOORS[9]], -deep);

  // Concrete fins lean from the roof's edge out to the top floor's.
  b.use(0x484848);
  wall.face(
    [
      [0, 43.05, -0.35],
      [length, 43.05, -0.35],
      [length, roof + 0.4, -deep],
      [0, roof + 0.4, -deep],
    ],
    [0, 1, 1]
  );
  b.use(EDGE);

  for (let i = 0; i <= 22; i++) {
    const u = 0.1 + ((length - 0.2) * i) / 22;
    const line = [u - 0.08, u + 0.08];

    wall.face(
      [
        [line[0], 43.05, -0.04],
        [line[1], 43.05, -0.04],
        [line[1], roof + 0.75, -deep],
        [line[0], roof + 0.75, -deep],
      ],
      [0, 1, 1]
    );

    for (const side of [0, 1])
      wall.face(
        [
          [line[side], 43.05, -0.04],
          [line[side], 43.05, -0.45],
          [line[side], roof + 0.75, -deep],
        ],
        [side * 2 - 1, 0, 0]
      );
  }

  b.use(PALE_ROOF);
  const reach = edge + (east ? -deep : deep);
  ax.deck(
    b,
    [near[1], far[0]],
    [Math.min(inner, reach), Math.max(inner, reach)],
    roof
  );

  // The towers at each end of it.
  const across: Span = east ? [inner, edge] : [edge - 0.2, inner];

  for (const along of [near, far]) {
    mass(b, ax, along, across, [FOOT, top], CONCRETE, { roof: PALE_ROOF });

    const front = east
      ? ax.side(b, [along[0], edge], [along[1], edge])
      : ax.side(b, [along[1], edge - 0.2], [along[0], edge - 0.2]);

    bands(front, [0, front.length], FLOORS.slice(0, 10));
    joints(front, [0, front.length], [FOOT, top], 1.7);
  }

  const north = ax.side(b, [far[1], across[1]], [far[1], across[0]]);
  bands(north, [0, north.length], FLOORS.slice(0, 10));
  joints(north, [0, north.length], [FOOT, top], 1.6);

  const south = ax.side(b, [near[0], across[0]], [near[0], across[1]]);
  bands(south, [0, south.length], FLOORS.slice(0, 10), 0.06, 0x8c8c8c);
  joints(south, [0, south.length], [FOOT, top], 1.3);

  // The top floor stands further in, with windows between white piers.
  const set = east
    ? ax.side(b, [-25, inner], [6.8, inner])
    : ax.side(b, [6.8, inner], [-25, inner]);

  b.use(WHITE);
  patch(set, [0, set.length], [roof, 47.7], 0);

  for (let i = 0; i < 4; i++) {
    const from = 3.4 + i * 6.7;
    glazed(set, glass, { u: [from, from + 6], y: [45.1, 46.7] }, 0.08, 4);
  }

  b.use(EDGE);
  bar(set, [0, set.length], [46.9, 47.95], 0.14, -0.3);
}

/** The south end, with the lifts in the middle of it. */
function southEnd(b: ModelBuilder, glass: PaneBuilder) {
  const wall = ax.side(b, [-30.7, -12.8], [-30.7, 8.3]);
  const { length } = wall;

  b.use(CONCRETE);
  patch(wall, [0, length], [FOOT, 47.7], 0);
  joints(wall, [0, 5.7], [FOOT, 47.7], 1.4);
  joints(wall, [15.8, length], [FOOT, 47.7], 1.35);
  courses(wall, [0, length], [FLOORS[0] + STOREY + LIP, ...FLOORS]);

  // The lift shaft, and a slot of windows up each side of it.
  b.use(0x8a8a8a);
  wall.block([7, 14.3], [FOOT, 47.7], 0.18, 0, "upright");
  courses(wall, [7, 14.3], FLOORS, 0x6e6e6e, 0.21);

  for (const slot of [
    [5.9, 7],
    [14.3, 15.5],
  ] as const) {
    b.use(0x5c5c5c);
    patch(wall, slot, [FOOT, 45.9], 0.04);

    for (const foot of FLOORS.slice(0, 10)) {
      glazed(wall, glass, { u: slot, y: [foot - 1.75, foot - 0.1] }, 0.12, 1);
      b.use(EDGE);
      bar(wall, slot, [foot - 1.98, foot - 1.75], 0.22);
    }
  }

  // Its sides.
  for (const side of [
    ax.side(b, [-24.2, -12.8], [-30.7, -12.8]),
    ax.side(b, [-30.7, 8.3], [-24.2, 8.3]),
  ]) {
    b.use(CONCRETE);
    patch(side, [0, side.length], [FOOT, 47.7], 0);
    joints(side, [0, side.length], [FOOT, 47.7], 1.4);
    bands(side, [0, side.length], FLOORS, 0.06, 0x949494);
  }

  // Windows in the corners each side of it, then a blank end to the wings.
  for (const [from, to, blank] of [
    [-18.4, -12.8, [-20.3, -18.4]],
    [8.3, 14.2, [14.2, 16.1]],
  ] as const) {
    const inner = ax.side(b, [-25, from], [-25, to]);
    gallery(inner, glass, {
      along: [0, inner.length],
      levels: FLOORS,
      deep: 0.7,
      columns: [],
      under: BRICK,
      head: 47.7,
    });

    const end = ax.side(b, [-25.05, blank[0]], [-25.05, blank[1]]);
    b.use(CONCRETE);
    patch(end, [0, end.length], [FOOT, 47.7], 0);
    ends(end, [0, end.length], [FOOT, 47.7], 0, -0.8);
    bands(end, [0, end.length], FLOORS.slice(0, 10), 0.06, 0x8c8c8c);
  }

  b.use(PALE_ROOF);
  ax.deck(b, [-30.7, -25], [-12.8, 8.3], 47.6);
  mass(b, ax, [-30.75, -23.3], [-5.8, 1.5], [47.6, 52.2], 0x8c8c8c, {
    roof: ROOF,
  });
  mass(b, ax, [-28.3, -25.6], [1.6, 3.9], [47.6, 49.9], RAIL, {
    roof: RAIL,
  });
}

/** The old helipad: a dark deck with a cross, and a net out round its edge. */
function helipad(b: ModelBuilder) {
  const [along, across]: [Span, Span] = [
    [-19.2, 3.8],
    [-13.6, 9.2],
  ];

  mass(b, ax, along, across, [47.6, 49.3], 0x5c5c5c, { roof: PAD });

  const [u, v] = [-7.7, -2.2];
  b.use(MARK);

  for (const [long, wide] of [
    [4.7, 1.55],
    [1.55, 4.7],
  ])
    ax.deck(b, [u - long, u + long], [v - wide, v + wide], 49.34);

  // The net is a little higher at its outer edge, with its corners cut off.
  const reach = 1.25;

  const inner = [
    [along[1], across[0]],
    [along[1], across[1]],
    [along[0], across[1]],
    [along[0], across[0]],
  ] as const;

  inner.forEach(([p, q], i) => {
    const [r, s] = inner[(i + 1) % 4];
    const [du, dv] = [Math.sign(r - p), Math.sign(s - q)];
    const long = Math.hypot(r - p, s - q);

    // Out from the deck there: north, east, south and west in turn.
    const [ou, ov] = [dv, -du];

    const at = (t: number, out: number, y: number) =>
      [p + du * t + ou * out, q + dv * t + ov * out, y] as const;

    b.use(NET);
    plane(b, ax, [
      at(0, 0, 49.25),
      at(long, 0, 49.25),
      at(long, reach, 49.6),
      at(0, reach, 49.6),
    ]);
    plane(b, ax, [
      at(long, 0, 49.25),
      at(long, reach, 49.6),
      at(long + reach, 0, 49.6),
    ]);
    b.use(EDGE);

    // The frame it's laced to.
    const n = Math.round(long / 2.5);

    for (let k = 0; k <= n; k++) {
      const t = (long * k) / n;
      plane(b, ax, [
        at(t - 0.05, 0, 49.3),
        at(t + 0.05, 0, 49.3),
        at(t + 0.05, reach, 49.65),
        at(t - 0.05, reach, 49.65),
      ]);
    }

    plane(b, ax, [
      at(0, reach - 0.08, 49.65),
      at(long, reach - 0.08, 49.65),
      at(long, reach + 0.04, 49.65),
      at(0, reach + 0.04, 49.65),
    ]);
  });
}

/** The corner that joins the ward block, with the stair up to the helipad. */
function corner(b: ModelBuilder) {
  const line = [
    [7.9, 23.3],
    [9.8, 24],
    [13.2, 17.7],
    [20.1, 20.5],
    [21, 16.6],
    [21.1, 8.2],
  ] as const;

  b.use(CONCRETE);
  round(b, ax, line, [FOOT, 43.2]);

  const north = ax.side(b, line[4], line[5]);
  joints(north, [0, north.length], [FOOT, 43.2], 1.7);
  courses(north, [0, north.length], FLOORS);

  b.use(0x747474);
  plane(b, ax, [
    [7.9, 8.2, 42.9],
    [7.9, 23.3, 42.9],
    [9.8, 24, 42.9],
    [13.2, 17.7, 42.9],
  ]);
  plane(b, ax, [
    [7.9, 8.2, 42.9],
    [13.2, 17.7, 42.9],
    [20.1, 20.5, 42.9],
    [21, 16.6, 42.9],
    [21.1, 8.2, 42.9],
  ]);

  // A shed of ribbed sheet on a low plinth, turned to face the ward block.
  const plinth = [
    [20.6, 14.2],
    [20.4, 12.2],
    [16.7, 10.2],
    [14.1, 14.9],
    [18.9, 17.4],
    [20.6, 14.2],
  ] as const;

  b.use(0x8a8a8a);
  round(b, ax, plinth, [42.9, 44.7]);
  plane(
    b,
    ax,
    plinth.slice(1).map(([u, v]) => [u, v, 44.7] as const)
  );

  const shed = [
    [20, 13, 44.85],
    [17, 11.5, 44.85],
    [15.3, 14.7, 47.1],
    [18.3, 16.3, 47.1],
  ] as const;

  shed.forEach(([u, v, left], i) => {
    const [p, q, right] = shed[(i + 1) % 4];
    const wall = ax.side(b, [u, v], [p, q]);

    b.use(RAIL);
    wall.face(
      [
        [0, 44.7, 0],
        [wall.length, 44.7, 0],
        [wall.length, right, 0],
        [0, left, 0],
      ],
      [0, 0, 1]
    );
  });

  b.use(0x747474);
  plane(b, ax, shed);

  // White walls round the stair, with a roof that slopes up to the lift's.
  const [low, high] = [51.7, 53.6];
  b.use(WHITE);

  for (const [v, way] of [
    [8.3, -1],
    [11.4, 1],
  ] as const) {
    const wall =
      way > 0
        ? ax.side(b, [4.7, v], [13.9, v])
        : ax.side(b, [13.9, v], [4.7, v]);

    const turn = (t: number) => (way > 0 ? t : wall.length - t);

    wall.face(
      [
        [turn(0), 42.9, 0],
        [turn(9.2), 42.9, 0],
        [turn(9.2), high, 0],
        [turn(5.8), high, 0],
        [turn(0), low, 0],
      ],
      [0, 0, 1]
    );
  }

  mass(b, ax, [4.7, 13.9], [8.3, 11.4], [42.9, high], WHITE, { sides: "n" });
  mass(b, ax, [4.7, 13.9], [8.3, 11.4], [42.9, low], WHITE, { sides: "s" });
  plane(b, ax, [
    [4.7, 8.3, low],
    [4.7, 11.4, low],
    [10.5, 11.4, high],
    [10.5, 8.3, high],
  ]);
  ax.deck(b, [10.5, 13.9], [8.3, 11.4], high);

  // Steps down its outside to the lower roof.
  const stair = ax.side(b, [4.7, 11.4], [16, 11.4]);
  b.use(EDGE);
  stair.face(
    [
      [0.4, 47.7, 1.1],
      [6.8, 43, 1.1],
      [6.8, 43.35, 1.1],
      [0.4, 48.05, 1.1],
    ],
    [0, 0, 1]
  );
  stair.face(
    [
      [0.4, 48.05, 0],
      [0.4, 48.05, 1.1],
      [6.8, 43.35, 1.1],
      [6.8, 43.35, 0],
    ],
    [0, 1, 0]
  );
  b.use(RAIL);
  stair.face(
    [
      [0.4, 48.85, 1.12],
      [6.8, 44.15, 1.12],
      [6.8, 44.25, 1.12],
      [0.4, 48.95, 1.12],
    ],
    [0, 0, 1]
  );
  pipe(b, ax, [5.2, 12.45, 47.9], [5.2, 12.45, 49], 0.05, 4);
}

/** The rest of the main roof, and the walls that show between the parts. */
function middle(b: ModelBuilder) {
  b.use(PALE_ROOF);
  ax.deck(b, [-25, 6.8], [-20.3, 16.1], 47.6);
  mass(b, ax, [-25, 6.8], [-20.3, 16.1], [40, 47.7], CONCRETE, {
    sides: "n",
  });

  // A low kerb round it, and the tank's cover by the stair.
  b.use(EDGE);

  for (const [p, q] of [
    [
      [-25, -20.3],
      [-25, -12.8],
    ],
    [
      [-25, 8.3],
      [-25, 16.1],
    ],
    [
      [-30.7, -12.8],
      [-30.7, -5.8],
    ],
    [
      [-30.7, 1.5],
      [-30.7, 8.3],
    ],
  ] as const) {
    const kerb = ax.side(b, p, q);
    kerb.block([0, kerb.length], [47.5, 47.95], 0.05, -0.25);
  }

  mass(b, ax, [-1, 4.6], [9.3, 12.8], [47.6, 48.8], 0x7c7c7c, {
    roof: 0x6c6c6c,
  });
}

/** The recess on the north side, between the west wing and the middle. */
function recess(b: ModelBuilder, glass: PaneBuilder) {
  const wall = ax.side(b, [6.8, -12.9], [6.8, -18.7]);

  gallery(wall, glass, {
    along: [0, wall.length],
    levels: FLOORS,
    deep: 0.6,
    columns: [],
    under: BRICK,
    head: 46,
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  middle(b);
  northEnd(b, glass);
  longSide(b, glass, true);
  longSide(b, glass, false);
  southEnd(b, glass);
  recess(b, glass);
  corner(b);
  helipad(b);

  return { solid: b.build(), glass: glass.build() };
}

export const clinicalServices: Civic = {
  id: "clinical-services",
  name: "Clinical Services Block, Wellington Regional Hospital",
  osm: 561924154,
  site: [1749035.3, 5425353.4, 19.1],
  instead: "building",
  gone: [
    // The corner is in one block with the ward support block.
    {
      outline: ax.outline([
        [-1.5, -0.5],
        [22, -0.5],
        [22.4, 21.5],
        [14, 22],
        [10.4, 25.6],
        [-1.5, 24.8],
      ]),
      high: 54,
    },
  ],
  create,
};

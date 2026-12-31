import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  BRICK,
  CONCRETE,
  courses,
  EDGE,
  feet,
  gallery,
  glazed,
  joints,
  LIP,
  mansard,
  mass,
  PANEL,
  pipe,
  plane,
  RAIL,
  ridged,
  round,
  SILL,
  STOREY,
} from "./hospitalTowers";
import { bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Grace Neill Block: nine floors of concrete galleries, a cream metal roof
// with little gabled houses on top, and two blank stair towers at its south
// end. The covered way from the main hospital comes in by the first of them.
//
// The plan, the roofs and the heights are the council's 2022 block. The
// galleries, their rails and columns, the windows and the panels are measured
// off the council's own aerial photos (2022) and a photo of the south-east
// corner on Wikimedia Commons (2023), and the roofs' greys are off the aerial
// photo of 2025. It was being done up in 2026, and it's drawn without the
// scaffolding.
//
// Guessed: how deep the galleries are, what's behind the trees on the west
// side, the underside of the covered way and what it stands on.

/** `u` is along the building towards the north, `v` across it to the east. */
const ax = axes(15);

const CREAM = 0xa6a6a6;
const DARK = 0x464646;
const PIER = 0x8a8a8a;
const METAL = 0x505050;
const BROWN = 0x707070;
const TOWER = 0x707070;
const EAVE: Span = [35.9, 37.2];
const TOP = 33.5;

/** The feet of the white edges under the top floor's, going down. */
const FLOORS = feet(29.2, 9);

/** The top floor: a deck all round, and a strip of windows under the eaves. */
function topFloor(
  wall: Elevation,
  glass: PaneBuilder,
  columns: readonly number[],
  deep = 1.7,
  struts = 0
) {
  const { b, length } = wall;

  gallery(wall, glass, {
    along: [0, length],
    levels: [TOP],
    deep,
    columns,
    wide: 0.35,
    sill: 0.1,
    head: EAVE[0],
  });

  b.use(CREAM);
  bar(wall, [0, length], EAVE, 0.02, -deep);

  if (!struts) return;

  b.use(RAIL);
  bar(wall, [0, length], [TOP + LIP + 0.6, TOP + LIP + 0.7], -0.05, -0.12);
  const n = Math.round(length / struts);

  for (let i = 0; i <= n; i++) {
    const u = 0.1 + ((length - 0.2) * i) / n;
    wall.block(
      [u - 0.06, u + 0.06],
      [TOP + LIP, EAVE[0]],
      -0.05,
      -0.2,
      "upright"
    );
  }
}

/** The side to the car park. */
function eastSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = ax.side(b, [-12.8, 15.9], [25.7, 15.9]);
  const deep = 1.7;

  gallery(wall, glass, {
    along: [0, 26.6],
    levels: FLOORS.slice(0, 5),
    deep,
    columns: [1.7, 10.8, 20],
    wide: 2.7,
    column: BROWN,
    jamb: 0x929292,
    infill: METAL,
    sill: 0.6,
    posts: 1.83,
    head: TOP,
  });

  // A tall slot in the shade, then a blank pale wall beside it.
  b.use(METAL);
  patch(wall, [26.6, 28.1], [3, TOP], -deep);
  b.use(PIER);
  wall.block([28.1, 30.4], [2.5, TOP], 0, -deep, "upright");
  courses(wall, [28.1, 30.4], FLOORS.slice(0, 7));

  gallery(wall, glass, {
    along: [30.4, 37.3],
    levels: FLOORS.slice(0, 7),
    deep,
    columns: [],
    infill: METAL,
    posts: 1.7,
    head: TOP,
  });
  b.use(CONCRETE);
  patch(wall, [30.4, 37.3], [1.5, FLOORS[6]], -deep + 0.5);
  wall.block([37.3, wall.length], [1.5, TOP], -0.3, -deep, "upright");

  // Below the lowest one: brown metal, windows, a ledge and then the way in.
  const under: Span = [0, 28.1];
  b.use(METAL);
  patch(wall, under, [11.9, FLOORS[4]], -0.9);
  joints(wall, under, [11.9, FLOORS[4]], 0.95, 0x4a4a4a, -0.87);
  glazed(wall, glass, { u: under, y: [9.8, 11.9] }, -1.1, 15);
  b.use(EDGE);
  bar(wall, under, [9.1, 9.8], 0, -deep);
  b.use(PANEL);
  patch(wall, under, [3, 9.1], -deep);

  for (let i = 0; i < 7; i++) {
    const u = 5.4 + i * 3.2;
    glazed(wall, glass, { u: [u, u + 2.7], y: [6.6, 8.8] }, -deep + 0.08, 2);
  }

  // Its terrace, with a thin rail, and the pale wall beside it.
  mass(b, ax, [-8.3, 15.8], [14.2, 16.6], [2.8, 6.3], BRICK, {
    roof: 0x747474,
  });
  const front = ax.side(b, [-8.3, 16.6], [15.8, 16.6]);
  b.use(DARK);
  bar(front, [0, front.length], [7.2, 7.27], -0.05, -0.1);

  for (let i = 0; i <= 12; i++) {
    const u = 0.1 + ((front.length - 0.2) * i) / 12;
    patch(front, [u - 0.03, u + 0.03], [6.3, 7.2], -0.05);
  }

  mass(b, ax, [-12.6, -8.3], [14.2, 16.7], [2.8, 7], 0xa2a2a2, {
    roof: DARK,
  });

  topFloor(wall, glass, [], deep, 1.83);
}

/** The side to the bush, over a lower wing. */
function westSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = ax.side(b, [25.7, -16.8], [-20.2, -16.8]);
  const { length } = wall;
  const deep = 1.6;
  const columns = [9.4, 18.5, 27.7, 36.8];

  gallery(wall, glass, {
    along: [1.2, length - 1.4],
    levels: FLOORS.slice(0, 5),
    deep,
    columns,
    wide: 2.7,
    column: BROWN,
    jamb: 0x929292,
    infill: METAL,
    sill: 0.6,
    posts: 1.83,
    head: TOP,
  });

  gallery(wall, glass, {
    along: [1.2, 8.7],
    levels: FLOORS.slice(5, 7),
    deep,
    columns: [],
    posts: 1.83,
    head: FLOORS[4],
  });

  b.use(CONCRETE);
  patch(wall, [0, 8.7], [-8, FLOORS[6]], 0);
  wall.block([0, 1.2], [FLOORS[6], TOP], 0, -deep, "upright");
  wall.block([length - 1.4, length], [10, TOP], 0, -deep, "upright");

  // What shows between the wing's roof and the lowest gallery.
  b.use(PANEL);
  patch(wall, [8.7, length - 1.4], [10, FLOORS[4]], -deep);
  glazed(
    wall,
    glass,
    { u: [9.4, length - 2], y: [12.2, FLOORS[4]] },
    -deep + 0.08,
    20
  );

  topFloor(wall, glass, columns, deep);
}

/** The north end, with a bay of galleries that stands out in the middle. */
function northEnd(b: ModelBuilder, glass: PaneBuilder) {
  const east = ax.side(b, [25.7, 15.9], [25.7, 6.8]);
  b.use(CONCRETE);
  patch(east, [0, east.length], [-1.5, EAVE[1]], 0);
  joints(east, [0, east.length], [-1.5, EAVE[1]], 2.2);
  courses(east, [0, east.length], [TOP, ...FLOORS]);

  const slot = ax.side(b, [25.7, -6.6], [25.7, -8.7]);
  gallery(slot, glass, {
    along: [0, slot.length],
    levels: FLOORS,
    deep: 1,
    columns: [],
    head: TOP,
  });

  const west = ax.side(b, [25.7, -8.7], [25.7, -16.8]);
  b.use(CONCRETE);
  patch(west, [0, west.length], [-8, TOP], 0);
  ends(west, [0, west.length], [-2, TOP], 0, -1);
  joints(west, [0, west.length], [-8, TOP], 1.9);
  courses(west, [0, west.length], FLOORS);
  topFloor(ax.side(b, [25.7, -6.6], [25.7, -16.8]), glass, [5.4]);

  // The bay.
  const top = 34.6;

  for (const side of [
    ax.side(b, [25.7, 6.8], [29, 6.8]),
    ax.side(b, [29, -6.6], [25.7, -6.6]),
  ]) {
    b.use(CONCRETE);
    patch(side, [0, side.length], [-2, top], 0);
    courses(side, [0, side.length], FLOORS);
  }

  const wall = ax.side(b, [29, 6.8], [29, -6.6]);
  const { length } = wall;
  const inside: Span = [0.35, length - 0.35];
  const columns = [5.4, 9.1];

  gallery(wall, glass, {
    along: inside,
    levels: FLOORS.slice(0, 7),
    deep: 1.5,
    columns,
    wide: 0.4,
    column: PIER,
    posts: 1.83,
    head: top,
  });

  b.use(CONCRETE);

  for (const u of [0, length - 0.35])
    wall.block([u, u + 0.35], [-2, top], 0, -1.5, "upright");

  b.use(CONCRETE);
  patch(wall, inside, [-2, FLOORS[6]], -0.9);
  glazed(wall, glass, { u: [1.4, length - 1.2], y: [4.4, 6] }, -0.82, 8);

  // A balcony at the top, tucked under the roof.
  b.use(EDGE);
  bar(wall, [0, length], [top, top + 0.3], 0.03, -1.5);
  b.use(METAL);
  patch(wall, [0, length], [top, 36.6], -1.5);
  b.use(RAIL);
  bar(wall, [0, length], [35.6, 35.75], -0.04, -0.14);

  for (let i = 0; i <= 8; i++) {
    const u = 0.1 + ((length - 0.2) * i) / 8;
    wall.block([u - 0.07, u + 0.07], [top + 0.3, 36.5], -0.04, -0.2, "upright");
  }

  ridged(
    b,
    ax,
    [
      [19.7, 39.6],
      [23.2, 43],
      [27.5, 38.2],
    ],
    [-6.6, 6.8],
    { foot: 36.4, hex: PIER, roof: CREAM }
  );
  b.use(CREAM);
  plane(b, ax, [
    [29.1, -6.7, 36.5],
    [29.1, 6.9, 36.5],
    [27.5, 6.9, 38.2],
    [27.5, -6.7, 38.2],
  ]);
  b.use(DARK);
  plane(
    b,
    ax,
    [
      [29.1, -6.7, 36.45],
      [29.1, 6.9, 36.45],
      [25.7, 6.9, 36.45],
      [25.7, -6.7, 36.45],
    ],
    false
  );
}

/** The south end: blank panels, and the stairs in two towers. */
function southEnd(b: ModelBuilder, glass: PaneBuilder) {
  const west = ax.side(b, [-20.2, -16.8], [-20.2, -6.1]);
  b.use(CONCRETE);
  patch(west, [0, west.length], [-8, TOP], 0);
  joints(west, [0, west.length], [-8, TOP], 1.8);
  courses(west, [0, west.length], FLOORS);
  topFloor(west, glass, [1.7, 7]);

  const paneled = (wall: Elevation, top: number) => {
    joints(wall, [0, wall.length], [-6.5, top], 1.8, 0x707070);
    courses(wall, [0, wall.length], [TOP + STOREY, TOP, ...FLOORS], 0x808080);
  };

  ridged(
    b,
    ax,
    [
      [-22.9, 42.6],
      [-18.2, 46.7],
      [-15.7, 44.5],
    ],
    [-6.1, 0.1],
    { foot: -6.5, hex: TOWER, roof: CREAM }
  );
  paneled(ax.side(b, [-22.9, -6.1], [-22.9, 0.1]), 42.6);

  const recess = ax.side(b, [-19.6, 0.1], [-19.6, 8.2]);
  b.use(PANEL);
  patch(recess, [0, recess.length], [-6.5, EAVE[1]], 0);
  courses(recess, [0, recess.length], [TOP, ...FLOORS]);

  for (let i = 0; i < 9; i++)
    for (const u of [4.2, 6.3]) {
      const top = 36.4 - i * STOREY;
      glazed(recess, glass, { u: [u, u + 1.5], y: [top - 1.6, top] }, 0.08, 1);
    }

  ridged(
    b,
    ax,
    [
      [8.2, 44.1],
      [11.6, 46.7],
      [15.4, 44.1],
    ],
    [-22.1, -13],
    { foot: -6.5, hex: TOWER, roof: CREAM, turned: true }
  );
  const tower = ax.side(b, [-22.1, 8.2], [-22.1, 15.4]);
  paneled(tower, 44.1);
  b.use(METAL);
  patch(tower, [2.15, 2.85], [0, 43.6], 0.05);

  for (const foot of [TOP + STOREY, TOP, ...FLOORS.slice(0, 8)])
    glazed(
      tower,
      glass,
      { u: [2.15, 2.85], y: [foot + 0.4, foot + 2.6] },
      0.1,
      1
    );

  const side = ax.side(b, [-22.1, 15.4], [-13, 15.4]);
  paneled(side, 44.1);

  // The roof over the way in, on two rows of posts.
  b.use(0x747474);
  plane(b, ax, [
    [-25.7, -6, -1.4],
    [-25.7, 15.4, -1.4],
    [-20, 15.4, -1.1],
    [-20, -6, -1.1],
  ]);
  b.use(DARK);
  ax.deck(b, [-25.7, -20], [-6, 15.4], -1.6, false);
  const edge = ax.side(b, [-25.7, -6], [-25.7, 15.4]);
  b.use(EDGE);
  bar(edge, [0, edge.length], [-1.75, -1.35], 0.06, -0.1);

  for (let i = 0; i < 6; i++)
    pipe(
      b,
      ax,
      [-25.2, -5.4 + i * 4.1, -6.4],
      [-25.2, -5.4 + i * 4.1, -1.6],
      0.09
    );
}

/** The lower wing on the west side, down the bank. */
function lowWing(b: ModelBuilder, glass: PaneBuilder) {
  const [along, across]: [Span, Span] = [
    [-19.7, 17],
    [-24.6, -16.8],
  ];

  mass(b, ax, along, across, [-9, 10.2], PANEL, { sides: "nsw" });
  mansard(b, ax, along, across, [10.2, 11.3], 0.7, 0x6c6c6c, {
    sides: "nsw",
    roof: DARK,
  });

  // A pale kerb on its roof.
  b.use(EDGE);
  ax.block(b, [-18.4, 17], [-23.9, -23.3], [11.2, 11.6]);
  ax.block(b, [-18.4, -17.8], [-23.3, -17], [11.2, 11.6]);
  ax.block(b, [16.4, 17], [-23.3, -18], [11.2, 11.6]);

  for (const end of [
    ax.side(b, [along[1], across[1]], [along[1], across[0]]),
    ax.side(b, [along[0], across[0]], [along[0], across[1]]),
  ]) {
    joints(end, [0, end.length], [-9, 10.2], 1.8);
    courses(end, [0, end.length], FLOORS.slice(6));
  }

  // Windows under its roof, then a front with upright blades all along it.
  const wall = ax.side(b, [17, across[0]], [along[0], across[0]]);
  const length = 28.3;

  for (let i = 0; i < 4; i++) {
    const from = i ? 0.8 + i * 9.2 : 0.8;
    const to = Math.min(9.6 + i * 9.2, wall.length - 0.4);
    glazed(wall, glass, { u: [from, to], y: [7.8, 9.8] }, 0.08, 6);
  }

  const front = ax.side(b, [16.8, -26.5], [16.8 - length, -26.5]);
  mass(b, ax, [16.8 - length, 16.8], [-26.1, across[0]], [-9, 7.3], METAL, {
    sides: "ns",
  });
  b.use(METAL);
  ax.deck(b, [16.8 - length, 16.8], [-26.5, across[0]], 7.3);
  patch(front, [0, length], [-9, 7.3], -0.4);

  for (const foot of FLOORS.slice(6))
    glazed(
      front,
      glass,
      { u: [0.3, length - 0.3], y: [foot - 2, foot + 0.2] },
      -0.32,
      16
    );

  b.use(RAIL);

  for (const foot of FLOORS.slice(6))
    bar(front, [0, length], [foot + 0.3, foot + 0.55], -0.05, -0.4);

  b.use(0x606060);
  front.row([0, length], [-9, 7.35], 0, 0.92, 0.1, -0.35);

  // Beside it, three open galleries.
  gallery(ax.side(b, [16.8 - length, -26.2], [-18.6, -26.2]), glass, {
    along: [0, 7.1],
    levels: FLOORS.slice(6),
    deep: 1.55,
    columns: [],
    posts: 1.8,
    head: 9.9,
  });
  mass(b, ax, [-18.9, -18.6], [-26.2, across[0]], [-9, 9.9], CONCRETE, {
    roof: CONCRETE,
  });
}

/** The roof, and the plant on it in cream metal. */
function roofs(b: ModelBuilder) {
  mansard(b, ax, [-20.2, 25.7], [-16.8, 15.9], [EAVE[1], 39.5], 3.3, CREAM, {
    floor: 38.9,
    roof: DARK,
  });

  const screen = 0x969696;
  mass(b, ax, [-13.3, 18], [-9.2, -7.2], [38.9, 43.1], screen, { roof: CREAM });
  mass(b, ax, [-0.8, 6.4], [-10.3, -9.2], [38.9, 42.2], screen, {
    sides: "nsw",
    roof: CREAM,
  });
  mass(b, ax, [-7, 11], [-7.2, 2.5], [38.9, 40.7], screen, {
    sides: "e",
    roof: 0x4c4c4c,
  });
  mass(b, ax, [-2, 8], [-7.2, -5.4], [40.7, 42.4], screen, {
    sides: "nes",
    roof: CREAM,
  });
  mass(b, ax, [-15.9, -11.7], [-5.8, 2.4], [38.9, 42.4], screen, {
    roof: CREAM,
  });

  ridged(
    b,
    ax,
    [
      [11, 44.4],
      [14, 46.7],
      [17.7, 42.4],
    ],
    [-7.8, 2.6],
    { foot: 38.9, hex: screen, roof: CREAM }
  );
  ridged(
    b,
    ax,
    [
      [-11.7, 43.4],
      [-9, 45.9],
      [-6.8, 43.2],
    ],
    [-7.4, 2.5],
    { foot: 38.9, hex: screen, roof: CREAM }
  );

  b.use(METAL);
  pipe(b, ax, [-8, -1.2, 44.5], [-8, -1.2, 46.8], 0.35, 8);
  pipe(b, ax, [-8, -2.4, 44.5], [-8, -2.4, 46.8], 0.35, 8);
  b.use(SILL);
  ax.block(b, [15.8, 16.6], [-4, -2.4], [43.8, 45.4]);
}

/**
 * The covered way to the main hospital: glass panels of all colours between
 * white frames, a floor up, on posts. `left` and `right` are its sides, going
 * away from this building.
 */
const WAY: readonly {
  left: readonly [Place, Place];
  right: readonly [Place, Place];
  /** The feet of its walls, and the roof. */
  up: Span;
  ground: Span;
  roof: number;
}[] = [
  {
    left: [
      [-20.2, -6.9],
      [-43.4, -26.8],
    ],
    right: [
      [-20.2, -9.6],
      [-41.4, -28.7],
    ],
    up: [-4.1, -0.3],
    ground: [-5.8, -7.8],
    roof: 0x868686,
  },
  {
    left: [
      [-46.2, -30.6],
      [-57.9, -55.2],
    ],
    right: [
      [-43, -32.5],
      [-54.9, -56.7],
    ],
    up: [-5.3, -1.5],
    ground: [-8.1, -9.7],
    roof: 0xb0b0b0,
  },
];

const ROOMS: readonly { line: readonly Place[]; top: number }[] = [
  {
    line: [
      [-25, -9.3],
      [-28.5, -12.7],
      [-31.8, -9],
      [-28.2, -5.7],
    ],
    top: -1.8,
  },
  {
    line: [
      [-30.4, -11.3],
      [-34, -10.5],
      [-33.2, -6.4],
      [-29.7, -7.1],
    ],
    top: -2.5,
  },
];

const TINTS = [0x5a, 0x8e, 0x74, 0xa2, 0x66, 0x82].map(
  (grey) => grey * 0x10101
);

function coveredWay(b: ModelBuilder) {
  WAY.forEach(({ left, right, up: [low, high], ground, roof }, part) => {
    const walls = [
      ax.side(b, left[1], left[0]),
      ax.side(b, right[0], right[1]),
    ];

    walls.forEach((wall, side) => {
      const { length } = wall;
      const n = Math.round(length / 1.35);

      b.use(EDGE);
      bar(wall, [0, length], [low, low + 0.5], 0.05, -0.3);
      bar(wall, [0, length], [high - 0.35, high], 0.05, -0.3);

      for (let i = 0; i < n; i++) {
        const [l, r] = [(length * i) / n, (length * (i + 1)) / n];
        const tint = TINTS[(i * 5 + side * 2 + part * 3 + (i >> 2)) % 6];

        b.use(tint);
        patch(wall, [l, r], [low + 0.5, high - 0.35], -0.06);
        b.use(EDGE);
        patch(wall, [l - 0.05, l + 0.05], [low + 0.5, high - 0.35], -0.02);
      }
    });

    const corners = [...left, right[1], right[0]];

    b.use(roof);
    plane(
      b,
      ax,
      corners.map(([u, v]) => [u, v, high] as const)
    );
    b.use(METAL);
    plane(
      b,
      ax,
      corners.map(([u, v]) => [u, v, low] as const),
      false
    );

    // Pairs of posts, down to the bank.
    b.use(RAIL);

    for (const t of [0.12, 0.5, 0.88])
      for (const [p, q] of [left, right]) {
        const [u, v] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        const foot = ground[0] + (ground[1] - ground[0]) * t - 0.6;
        const inward = p === left[0] ? -0.25 : 0.25;

        pipe(b, ax, [u, v + inward, foot], [u, v + inward, low], 0.14);
      }
  });

  // Two small rooms beside it, turned the same way.
  for (const { line, top } of ROOMS) {
    b.use(PANEL);
    round(b, ax, [...line, line[0]], [-7.6, top]);
    b.use(0x8e8e8e);
    plane(
      b,
      ax,
      line.map(([u, v]) => [u, v, top] as const)
    );
  }

  // The landing where it turns.
  const landing = [
    [-41.4, -28.7],
    [-43.4, -26.8],
    [-46.2, -30.6],
    [-43, -32.5],
  ] as const;

  for (const [p, q] of [
    [landing[2], landing[1]],
    [landing[0], landing[3]],
  ]) {
    const wall = ax.side(b, p, q);
    b.use(DARK);
    patch(wall, [0, wall.length], [-5.3, -0.9], 0);
    b.use(EDGE);
    bar(wall, [0, wall.length], [-5.3, -4.8], 0.05, -0.2);
    bar(wall, [0, wall.length], [-1.2, -0.85], 0.05, -0.2);
  }

  b.use(DARK);
  plane(
    b,
    ax,
    landing.map(([u, v]) => [u, v, -0.9] as const)
  );
  plane(
    b,
    ax,
    landing.map(([u, v]) => [u, v, -5.3] as const),
    false
  );
}

export const graceNeill: Civic = {
  id: "grace-neill",
  name: "Grace Neill Block, Wellington Regional Hospital",
  osm: 1155361067,
  site: [1749057.1, 5425494.6, 27.8],
  instead: "building",
  gone: [
    // The council has the covered way solid down to the bank.
    {
      outline: ax.outline([
        [-19.8, -10.6],
        [-19.8, -5.8],
        [-43.6, -25.6],
        [-47.4, -30],
        [-59.2, -55],
        [-54.4, -57.8],
        [-42.2, -33.2],
        [-40.4, -29.6],
      ]),
      high: 0.6,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    eastSide(b, glass);
    westSide(b, glass);
    northEnd(b, glass);
    southEnd(b, glass);
    lowWing(b, glass);
    roofs(b);
    coveredWay(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

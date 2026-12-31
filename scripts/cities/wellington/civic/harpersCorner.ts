import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { between, leaves, walls } from "./courtenayEast";
import { edged, flank, SUNK } from "./courtenayParts";
import { course, moved, sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Harper's Corner, 1925, where Courtenay Place meets Cambridge Terrace: three
// floors painted black, pairs of small-paned windows, and a cream cornice that
// leans out over them with a scalloped edge.
//
// It's off L Maule's photos (Wikimedia Commons, 2022) and Alixun's (Panoramax,
// 2025). Where its windows are is off the council's textured survey, and so
// are its roof and its verandah's slab. An agency's name is painted along its
// top floor, which isn't here.
//
// Guessed: the shops on Cambridge Terrace, and the corner's door.

const BLACK = 0x484848;
const RAISED = 0x505050;
const FRAME = 0x444444;
const CREAM = 0xb4b4b4;
const WHITE = 0xc2c2c2;

const FOOT = -2.6;
const DECK = 2.67;
const HEAD = 10.86;

/** Cambridge Terrace, the corner's splay, and Courtenay Place. */
const WALLS: readonly Place[] = [
  [3.5, 4.3],
  [7.3, -4.2],
  [6.6, -6.1],
  [-3.4, -10.6],
];

/** The council's posts under its slab, which are painted black. */
const POSTS: readonly Place[] = [
  [5.23, 4.9],
  [9.44, -4.48],
  [7.84, -8.55],
  [-2.08, -12.9],
];

/** The council's slab over the footpath. */
const EDGE: readonly Place[] = [
  [5.49, 5.55],
  [9.98, -4.48],
  [8.23, -8.93],
  [-2.32, -13.55],
];

const NORTH: readonly Span[] = [
  [1.2, 2.35],
  [2.62, 3.78],
  [4.66, 5.84],
  [6.1, 7.26],
  [8.05, 9.2],
  [9.44, 10.6],
];

const EAST: readonly Span[] = [
  [0.75, 1.87],
  [2.2, 3.3],
  [3.62, 4.74],
  [5.75, 6.82],
  [7.15, 8.25],
];

const FLOORS: readonly Span[] = [
  [4.55, 6.45],
  [8, 9.85],
];

function upper(wall: Elevation, glass: PaneBuilder, windows: readonly Span[]) {
  const { b, length } = wall;
  const holes = FLOORS.flatMap((y) => windows.map((u): Opening => ({ u, y })));
  b.use(BLACK);
  wall.skin([0, length], [2.2, HEAD - 0.1], 0, holes, SUNK - 0.06);

  for (const hole of holes) {
    const [l, r] = hole.u;
    sashes(wall, glass, hole, {
      v: SUNK,
      paint: FRAME,
      meet: 0.42,
      across: 2,
      small: [2, 2],
      lit: 0.45,
      glow: 0x80,
      frame: 0.07,
    });
    wall.block(
      around((l + r) / 2, 0.035),
      hole.y,
      SUNK + 0.05,
      SUNK,
      "upright"
    );
    b.use(RAISED);
    wall.block([l - 0.07, r + 0.07], [hole.y[0] - 0.13, hole.y[0]], 0.1);
    wall.block([l - 0.05, r + 0.05], [hole.y[1], hole.y[1] + 0.12], 0.04);
  }

  // Joints in its plaster, and a shallow band between the floors.
  b.use(0x414141);

  for (const y of [3.4, 7, 7.5])
    patch(wall, [0, length], around(y, 0.012), 0.006);
}

/** The cornice, all the way round: it leans out, with scallops under it. */
function cornice(b: ModelBuilder, line: readonly Place[]) {
  b.use(CREAM);
  course(
    b,
    line,
    [
      [0, HEAD - 0.16],
      [0.12, HEAD - 0.12],
      [0.62, HEAD + 0.42],
      [0.7, HEAD + 0.46],
      [0.7, HEAD + 0.6],
      [-0.4, HEAD + 0.62],
    ],
    { back: -0.4 }
  );

  for (const wall of walls(b, moved(line, 0.12))) {
    const { length } = wall;
    const n = Math.round(length / 0.46);

    // Each scallop is a little fan, laid against the slope.
    for (let i = 0; i < n; i++) {
      const u = (length * (i + 0.5)) / n;
      const half = (length / n) * 0.42;
      b.use(0x9a9a9a);
      wall.face(
        [
          [u - half * 0.4, HEAD - 0.08, 0.035],
          [u + half * 0.4, HEAD - 0.08, 0.035],
          [u + half, HEAD + 0.3, 0.4],
          [u, HEAD + 0.36, 0.46],
          [u - half, HEAD + 0.3, 0.4],
        ],
        [0, -0.6, 1]
      );
    }
  }
}

/** The verandah, with white hoods along it and the plant on its roof. */
function verandah(b: ModelBuilder, line: readonly Place[]) {
  b.use(0x5a5a5a);
  between(b, line, EDGE, DECK);
  b.use(0x545454);
  between(b, line, EDGE, 2.36, false);
  edged(b, EDGE, [2.2, 2.76], 0x404040);

  for (const [x, z] of POSTS)
    b.box([x - 0.12, FOOT, z - 0.12], [x + 0.12, 2.3, z + 0.12]);

  const [east, , north] = walls(b, moved(EDGE, 0.08));

  // Curved white hoods stand on its edge, one to a shop.
  for (const [wall, spans] of [
    [north, [[4.6, 6.7]]],
    [
      east,
      [
        [2.6, 5.2],
        [7.2, 9.6],
      ],
    ],
  ] as const)
    for (const span of spans) {
      b.use(WHITE);
      wall.moulding(span, [
        [-0.2, 2.02],
        [0.12, 2.02],
        [0.12, 2.5],
        [0.02, 2.82],
        [-0.2, 2.96],
      ]);
    }

  const [, , front] = walls(b, line);

  for (const [u, v] of [
    [5.1, 0.55],
    [6.5, 0.55],
    [8.9, 0.6],
  ]) {
    b.use(0xa4a4a4);
    front.block(around(u, 0.46), [DECK + 0.12, DECK + 0.98], v + 0.2, v - 0.18);
    b.use(0x5e5e5e);
    front.disc(u - 0.1, DECK + 0.55, 0.32, v + 0.205, { sides: 10 });
    front.block(around(u, 0.4), [DECK, DECK + 0.12], v + 0.12, v - 0.1);
  }

  b.use(0x808080, 0xffffff);

  for (const u of [1.8, 5.5, 9])
    front.block(around(u, 0.35), [2.3, 2.35], 1.56, 1.44);
  const [side] = walls(b, line);

  for (const u of [2.2, 6.4])
    side.block(around(u, 0.35), [2.3, 2.35], 1.26, 1.14);
}

function street(
  wall: Elevation,
  glass: PaneBuilder,
  bays: readonly Span[],
  foot: number
) {
  const { b, length } = wall;
  const holes = bays.map((u): Opening => ({ u, y: [foot, 1.85] }));
  b.use(BLACK);
  wall.skin([0, length], [FOOT, 2.2], 0, holes, SUNK - 0.06);

  for (const [i, hole] of holes.entries()) {
    leaves(wall, glass, hole, {
      count: Math.max(2, Math.round((hole.u[1] - hole.u[0]) / 0.72)),
      paint: FRAME,
      v: SUNK,
      panel: 0.05,
      over: 0.42,
      lit: 0.8,
      glow: 0x68,
      seed: 150 + i + Math.round(length),
    });

    // Paper over the glass inside, as there was in 2022.
    if (i === 0) {
      b.use(0x8c8c8c, 0x242424);
      patch(wall, hole.u, [foot + 0.2, 1.35], SUNK - 0.02);
    }
  }
}

export const harpersCorner: Civic = {
  id: "harpers-corner",
  name: "Harper’s Corner",
  osm: 919975135,
  site: [1749314.6, 5427034.3, 5.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const line = moved(WALLS, 0.25);
    const [east, splay, north] = walls(b, line);

    upper(east, glass, EAST);
    upper(splay, glass, []);
    upper(north, glass, NORTH);
    cornice(b, line);
    verandah(b, line);
    street(
      east,
      glass,
      [
        [0.6, 3.9],
        [4.7, 8.7],
      ],
      -1.24
    );
    street(splay, glass, [around(splay.length / 2, 0.7)], -1.24);
    street(
      north,
      glass,
      [
        [0.5, 3.6],
        [4.3, 7.1],
        [7.8, 10.5],
      ],
      -1.2
    );

    // A step and a dark plinth along the foot of it.
    b.use(0x424242);

    for (const wall of [east, splay, north]) {
      bar(wall, [0, wall.length], [FOOT, -1.24], 0.04, -0.2);
      wall.block([0, 0.16], [FOOT, 2.2], 0.04, 0, "upright");
      wall.block(
        [wall.length - 0.16, wall.length],
        [FOOT, 2.2],
        0.04,
        0,
        "upright"
      );
    }

    b.use(BLACK);
    flank(east, 0, -1, [FOOT, HEAD], 0);
    flank(north, north.length, 1, [FOOT, HEAD], 0);

    return { solid: b.build(), glass: glass.build() };
  },
};

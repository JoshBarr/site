import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { backed, between, leaves, walls } from "./courtenayEast";
import { flank, SUNK } from "./courtenayParts";
import { course, moved, sashes } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";
import { hangingSign } from "./warehouseParts";

// 14-16 Courtenay Place, 1905, on the corner of Blair Street: two plastered
// floors painted a dark navy, round-headed windows under white hoods, a deep
// cornice, and a balcony that goes round the corner behind panes of glass.
//
// The Courtenay Place side is off an agent's photos of next door (2025). Blair
// Street's is off another's photo along the footpath (CBRE) and the council's
// textured survey, which has where every window is.
//
// Guessed: what's under the balcony round the corner, which is in shadow in
// every photo, and the two pilasters at the Blair Street end.

const WALL = 0x565656;
const RAISED = 0x5e5e5e;
const LEDGE = 0x606060;
const WHITE = 0xc0c0c0;
const SASH = 0x4a4a4a;
const POST = 0x3e3e3e;

const FOOT = -1.2;
const HEAD = 10.22;
const SPRING = 7.44;

/** Blair Street, the corner's splay, and Courtenay Place. */
const WALLS: readonly Place[] = [
  [0, -11.9],
  [-7.25, 3.92],
  [-6.31, 5.56],
  [2.38, 7.67],
];

/** The council's slab of a balcony, round the corner to next door's. */
const EDGE: readonly Place[] = [
  [-6.39, -3.92],
  [-9.61, 3.14],
  [-9.66, 4.27],
  [-9.42, 5.69],
  [-8.93, 6.63],
  [-8.1, 7.49],
  [-5.85, 8.59],
  [1.71, 10.55],
];

const DECK = 4.98;
const RAIL = 6.1;

/** Laid over the terrace: the light comes through it. */
const CLEAR: Look = { tone: 0.42, day: 0.3, night: 0.16, mesh: 0 };

const round = (u: number, half: number, foot: number): Opening => ({
  u: around(u, half),
  y: [foot, SPRING + half],
  rise: half,
});

const WEST = [2.5, 5.5, 8.5, 12.45, 15.2].map((u) => round(u, 0.43, 6.15));

const SOUTH: readonly Opening[] = [
  round(2.12, 0.34, 6.2),
  round(3.08, 0.34, 6.2),
  { u: [6.4, 7.36], y: [DECK, 8.02], rise: 0.48 },
];

/** Down on Blair Street, two more like the ones over them. */
const LOW: readonly Opening[] = [5.5, 8.35].map((u) => ({
  u: around(u, 0.43),
  y: [2.2, 4.43],
  rise: 0.43,
}));

/** A white hood over one arch or two, with an end that turns out each side. */
function hood(
  wall: Elevation,
  arches: readonly Span[],
  spring: number,
  [l, r]: Span
) {
  const { b } = wall;
  b.use(WHITE);

  for (const [u, half] of arches)
    wall.band(
      head({ u: around(u, half), y: [0, spring + half], rise: half }),
      0.12,
      0.1
    );
  const [first, last] = [arches[0], arches[arches.length - 1]];

  for (const span of [
    [l, first[0] - first[1]],
    [last[0] + last[1], r],
  ] satisfies Span[])
    wall.block(span, [spring - 0.02, spring + 0.1], 0.1);
}

/** A pilaster through both floors, with a plain head on each. */
function pier(wall: Elevation, u: number, half = 0.26) {
  wall.b.use(RAISED);

  for (const [foot, top] of [
    [FOOT, 5.02],
    [5.45, 8.3],
  ]) {
    wall.block(around(u, half), [foot, top], 0.1, 0, "upright");
    wall.block(around(u, half + 0.05), [top - 0.14, top], 0.17);
    wall.block(around(u, half + 0.03), [top - 0.34, top - 0.28], 0.14);
  }

  wall.block(around(u, half + 0.05), [5.45, 5.68], 0.14);
}

function upper(
  wall: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[],
  seed: number
) {
  wall.b.use(WALL);
  wall.skin([0, wall.length], [5.2, 9], 0, [...holes], SUNK - 0.06);

  for (const [i, hole] of holes.entries()) {
    const door = hole.y[0] === DECK;
    sashes(wall, glass, hole, {
      v: SUNK,
      paint: door ? WHITE : SASH,
      meet: door ? 0 : 0.52,
      lit: 0.6,
      seed: seed + i,
      frame: door ? 0.09 : 0.06,
    });

    if (door) {
      bar(wall, hole.u, [7.3, 7.42], SUNK + 0.07, SUNK);
      continue;
    }

    wall.b.use(LEDGE);
    wall.block(
      [hole.u[0] - 0.1, hole.u[1] + 0.1],
      [hole.y[0] - 0.12, hole.y[0]],
      0.1
    );
  }
}

/** The ledges that go round all three walls. */
function ledges(b: ModelBuilder, line: readonly Place[]) {
  b.use(LEDGE);
  course(b, line, [
    [0, 5.02],
    [0.1, 5.06],
    [0.16, 5.2],
    [0.26, 5.28],
    [0.26, 5.36],
    [0.08, 5.46],
    [0, 5.46],
  ]);
  course(b, line, [
    [0, 8.3],
    [0.08, 8.3],
    [0.12, 8.5],
    [0.3, 8.62],
    [0.52, 8.72],
    [0.6, 8.86],
    [0.6, 8.94],
    [0, 9.02],
  ]);
  b.use(WALL);
  course(
    b,
    line,
    [
      [0, 9],
      [0, HEAD - 0.16],
    ],
    { caps: false }
  );
  b.use(0x8a8a8a);
  course(
    b,
    line,
    [
      [-0.02, HEAD - 0.16],
      [0.1, HEAD - 0.14],
      [0.1, HEAD],
      [-0.4, HEAD],
    ],
    { back: -0.4 }
  );
}

/** Its balcony: a board round the slab, posts outside that, and panes. */
function balcony(b: ModelBuilder, glass: PaneBuilder, line: readonly Place[]) {
  const west = walls(b, line)[0];
  const start = west.place(west.length - 7.6, 0);

  const inner = [
    start,
    line[1],
    line[1],
    line[1],
    line[2],
    line[2],
    line[2],
    line[3],
  ];

  b.use(0x5a5a5a);
  between(b, inner, EDGE, DECK);
  b.use(0x6c6c6c);
  between(b, inner, EDGE, 4.37, false);

  b.use(0x4c4c4c);
  course(
    b,
    [start, ...EDGE],
    [
      [-0.05, 4.33],
      [0.06, 4.33],
      [0.06, DECK + 0.03],
      [-0.05, DECK + 0.03],
    ],
    { back: -0.05 }
  );

  const sides = walls(b, moved([start, ...EDGE], 0.02));

  for (const [i, side] of sides.entries()) {
    const panes = Math.max(1, Math.round(side.length / 1.45));
    const stations = straight(side.place(0, 0), side.place(side.length, 0), 1);

    glass.bay(stations[0], stations[1], {
      bay: i,
      off: 0,
      foot: [DECK + 0.08, DECK + 0.08],
      head: [RAIL, RAIL],
      lookAt: CLEAR,
    });
    b.use(POST);

    for (let k = i ? 0 : 1; k < panes; k++) {
      const u = (side.length * k) / panes;
      side.block(around(u, 0.055), [4.28, RAIL + 0.06], 0.24, 0.03);
      backed(side, around(u, 0.055), [DECK, RAIL + 0.06], 0.03);
    }
  }

  // Tables on it, and lamps under it.
  const south = sides[sides.length - 1];

  for (const [wall, u, v] of [
    [sides[1], 2, -1.4],
    [sides[1], 5, -1.4],
    [south, 1.6, -1.5],
    [south, 5.4, -1.5],
  ] as const) {
    b.use(0x747474);
    wall.block(around(u, 0.7), [5.96, 6.02], v + 0.3, v - 0.3);
    b.use(0x444444);

    for (const p of [u - 0.6, u + 0.56])
      wall.block([p, p + 0.05], [DECK, 5.96], v + 0.03, v - 0.03, "upright");
  }

  b.use(0x808080, 0xffffff);

  for (const [wall, u, v] of [
    [sides[1], 1.5, -1.5],
    [sides[1], 4.6, -1.5],
    [south, 1.8, -1.6],
    [south, 4.4, -1.6],
    [south, 6.8, -1.6],
  ] as const)
    wall.block(around(u, 0.14), [4.3, 4.35], v + 0.07, v - 0.07);
}

/** Tall lights side by side in a dark frame, over a solid foot. */
function bays(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const [l, r] = hole.u;
  const count = Math.round((r - l) / 0.8);

  sashes(wall, glass, hole, {
    v: SUNK,
    paint: SASH,
    meet: 0.72,
    lit: 1,
    glow: 0x78,
    seed: 14,
    frame: 0.08,
  });

  for (let i = 1; i < count; i++)
    wall.block(
      around(l + ((r - l) * i) / count, 0.05),
      hole.y,
      SUNK + 0.09,
      SUNK,
      "upright"
    );
  wall.b.use(LEDGE);
  wall.block([l - 0.12, r + 0.12], [hole.y[0] - 0.14, hole.y[0]], 0.12);
}

function street(west: Elevation, glass: PaneBuilder) {
  const { b, length } = west;

  const shops: readonly Opening[] = [
    { u: [10.2, 13.3], y: [1.25, 3.75] },
    { u: [14.1, 16.6], y: [1.25, 3.75] },
  ];

  b.use(WALL);
  west.skin([0, length], [FOOT, 5.2], 0, [...LOW, ...shops], SUNK - 0.06);

  for (const [i, hole] of LOW.entries()) {
    sashes(west, glass, hole, { v: SUNK, paint: SASH, lit: 1, seed: 40 + i });
    const u = (hole.u[0] + hole.u[1]) / 2;
    hood(west, [[u, 0.72]], 4, [u - 1.15, u + 1.15]);
    b.use(LEDGE);
    west.block([u - 0.55, u + 0.55], [2.08, 2.2], 0.1);
  }

  for (const hole of shops) bays(west, glass, hole);

  // A plain door for deliveries, at the far end.
  b.use(0x4a4a4a);
  west.block([1.9, 2.95], [-0.5, 2], 0.03);
  b.use(LEDGE);
  west.surround({ u: [1.9, 2.95], y: [-0.5, 2] }, 0.12, 0.06);
}

function front(south: Elevation, glass: PaneBuilder) {
  const { b, length } = south;

  const holes: readonly Opening[] = [1.8, 3.3, 6.45].map((u) => ({
    u: around(u, 0.36),
    y: [1.5, 3.55],
  }));

  b.use(WALL);
  south.skin([0, length], [FOOT, 5.2], 0, [...holes], SUNK - 0.06);

  for (const [i, hole] of holes.entries()) {
    sashes(south, glass, hole, {
      v: SUNK,
      paint: WHITE,
      meet: 0.76,
      lit: 1,
      glow: 0x88,
      seed: 50 + i,
      frame: 0.09,
    });
    b.use(LEDGE);
    south.block([hole.u[0] - 0.12, hole.u[1] + 0.12], [1.36, 1.5], 0.12);
  }

  for (const u of [0.3, 4.75, length - 0.3]) pier(south, u);
}

function corner(splay: Elevation, glass: PaneBuilder) {
  const { b, length } = splay;

  const door: Opening = {
    u: around(length / 2, 0.62),
    y: [0.22, 3.6],
    rise: 0.62,
  };

  b.use(WALL);
  splay.skin([0, length], [FOOT, 5.2], 0, [door], SUNK - 0.06);
  leaves(splay, glass, door, {
    count: 2,
    paint: 0x4e4e4e,
    v: SUNK,
    over: 0.72,
    seed: 60,
  });
  hood(splay, [[length / 2, 0.7]], 2.98, [0.14, length - 0.14]);
  b.use(RAISED);

  for (const u of [0.12, length - 0.12])
    splay.block(around(u, 0.11), [FOOT, 5.02], 0.12, 0, "upright");
}

export const courtenay14: Civic = {
  id: "courtenay-14",
  name: "14 to 16 Courtenay Place",
  osm: 919975838,
  site: [1749303.1, 5427107.3, 2.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const line = moved(WALLS, 0.25);
    const [west, splay, south] = walls(b, line);

    upper(west, glass, WEST, 14);
    upper(splay, glass, [round(splay.length / 2, 0.38, 6.15)], 24);
    upper(south, glass, SOUTH, 34);

    // Each hood runs along to the next pilaster.
    for (const [u, l, r] of [
      [2.5, 0.65, 3.75],
      [5.5, 4.25, 6.75],
      [8.5, 7.25, 9.5],
      [12.45, 11.62, 13.5],
      [15.2, 14.1, 16.7],
    ])
      hood(west, [[u, 0.76]], SPRING, [l, r]);
    hood(splay, [[splay.length / 2, 0.6]], SPRING, [0.1, splay.length - 0.1]);
    hood(
      south,
      [
        [2.12, 0.48],
        [3.08, 0.48],
      ],
      SPRING,
      [0.6, 4.45]
    );
    hood(south, [[6.88, 0.74]], SPRING, [5.05, 8.55]);

    for (const u of [0.3, 4, 7, 9.75, 13.75, west.length - 0.3]) pier(west, u);

    // French doors out to the balcony, square-headed.
    leaves(
      west,
      glass,
      { u: [10.12, 11.52], y: [DECK, 7.25] },
      { count: 2, paint: 0x9a9a9a, v: 0.05, panel: 0.12, seed: 71 }
    );
    b.use(LEDGE);
    west.surround({ u: [10.12, 11.52], y: [DECK, 7.25] }, 0.08, 0.12);

    street(west, glass);
    front(south, glass);
    corner(splay, glass);
    ledges(b, line);
    balcony(b, glass, line);

    b.use(WALL);
    flank(west, 0, -1, [FOOT, HEAD], 0);
    flank(south, south.length, 1, [FOOT, HEAD], 0);

    // Small pale caps along the parapet, one over each pilaster.
    for (const [wall, list] of [
      [west, [0.3, 7, 13.75, west.length - 0.2]],
      [south, [0.2, 4.75, south.length - 0.3]],
    ] as const)
      for (const u of list) {
        b.use(0x9c9c9c);
        wall.block(around(u, 0.24), [HEAD, HEAD + 0.18], 0.08, -0.38);
        backed(wall, around(u, 0.24), [HEAD, HEAD + 0.18], -0.38);
      }

    // The deck's own soffit has a hanging sign, at the corner.
    hangingSign(south, [0.7, 3.72], {
      from: 0.7,
      wide: 1.9,
      tall: 0.46,
      board: 0x3c3c3c,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};

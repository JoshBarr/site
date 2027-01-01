import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { CLEAR, grey, hung, lamps, lobby, OFFICE, rooms } from "./aitkenParts";
import { block, sheet, sides } from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// 55 Molesworth Street, by the cathedral: ten storeys of glass on a stone base,
// finished in 2026 where 61 Molesworth Street came down after the earthquake of
// 2016. Jasmax drew it. It's three slabs side by side, whose ends are pleated
// and step back at the corner by the cathedral, and whose long sides are flat.
//
// Its plan, the pleats and what's on the roof are off LINZ's aerial photo of
// 2025, taken as it was being finished; its heights off the 1 m lidar; and its
// fronts to the street and the cathedral off two photos on Wikimedia Commons
// (2026). Guessed: the other two sides, as more of the same, which floors the
// ledges on those are at, and the rooms. Who's in it isn't written on it here.

/** Off north, clockwise, as Molesworth Street is. */
const TURN = (3 * Math.PI) / 180;

/** From the middle, `u` along the street's side and `v` down it, m. */
const at = (u: number, v: number): Place => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

const all = (points: readonly Span[]) => points.map(([u, v]) => at(u, v));

const WEST = -20.2;
const EAST = 20.2;
const NORTH = -25.5;
const SOUTH = 26;

/** Between the slabs. */
const JOINTS: Span = [-6.6, 6.4];

/** Where the corner steps back, and back again. */
const STEP: Span = [7.1, 20.3];
const CORNER: Span = [13.2, 11.6];

const BASE = 7.6;
const STOREY = 4.12;
const FLOORS = 10;
const TOP = BASE + STOREY * FLOORS;

/** The middle slab's south end goes up to hide the lift machinery. */
const RAISED = TOP + 2.8;
const FOOT = -2;

/** The machines on the roof are down in a well. */
const WELL = 37.4;

const floor = (k: number) => BASE + STOREY * k;

/** A pleat: how wide, how much of that is its long side, and how deep, m. */
const PLEAT = 1.5;
const LONG = 1.12;
const DEEP = 0.62;

const STONE = 0x9c9c9c;
const STONE_SHADE = 0x848484;
const FRAME = 0x3a3a3a;
const LEDGE = 0xa2a2a2;
const ROOF = 0xa2a2a2;
const DECK = 0x8c8c8c;
const PLANT = 0x565656;

/** A stretch of pleats, and the floors its ledges are at the foot of. */
interface Fold {
  to: number;
  ledges: readonly number[];
  high?: number;
}

/** One end of the slabs: pleated glass, in lengths with a dark slot between. */
function pleated(
  b: ModelBuilder,
  glass: PaneBuilder,
  [start, end]: readonly [Place, Place],
  folds: readonly Fold[],
  seed: number
) {
  const wall = new Elevation(b, start, end);
  let from = 0;

  folds.forEach(({ to, ledges, high = TOP }, i) => {
    const [l, r] = [from + 0.22, to - 0.22];
    const count = Math.max(1, Math.round((r - l) / PLEAT));
    const wide = (r - l) / count;
    const storeys = Math.round((high - BASE) / STOREY);

    rooms(wall, [l, r], [BASE, TOP], FLOORS, {
      v: -0.12,
      panes: count,
      room: 2,
      lit: 0.4,
      seed: seed + i * 13,
    });
    b.use(FRAME);
    patch(wall, [from, to], [BASE, high], -0.16);

    for (let k = 0; k < count; k++) {
      const u = l + k * wide;
      const turn = u + (wide * LONG) / PLEAT;

      for (const [p, q, bay] of [
        [wall.place(u, 0), wall.place(turn, DEEP), 2 * k],
        [wall.place(turn, DEEP), wall.place(u + wide, 0), 2 * k + 1],
      ] satisfies [Place, Place, number][]) {
        const [a, c] = straight(p, q, 1);
        glass.bay(a, c, {
          bay,
          off: 0,
          foot: [BASE, BASE],
          head: [high, high],
          sill: BASE,
          rise: (high - BASE) / storeys,
          lookAt: OFFICE,
        });
      }

      // What's seen of each pleat from over it, and under it.
      for (const [y, facing] of [
        [high, 1],
        [BASE, -1],
      ])
        wall.face(
          [
            [u, y, -0.16],
            [u, y, 0],
            [turn, y, DEEP],
            [u + wide, y, 0],
            [u + wide, y, -0.16],
          ],
          [0, facing, 0]
        );
    }

    b.use(LEDGE);

    for (const k of ledges)
      wall.block([from, to], [floor(k) - 0.14, floor(k) + 0.1], DEEP + 0.2);
    b.use(FRAME);
    from = to;
  });
}

/** A long side: glass all but flush, with thin uprights on its first floors. */
function flush(
  wall: Elevation,
  glass: PaneBuilder,
  seed: number,
  finned: number
) {
  const { b, length } = wall;
  const panes = Math.round(length / 1.5);

  hung(wall, glass, [0, length], [BASE, TOP], FLOORS, {
    panes,
    room: 3,
    lit: 0.4,
    seed,
  });
  b.use(LEDGE);

  if (finned) bar(wall, [0, length], [floor(3) - 0.1, floor(3) + 0.1], 0.3);

  for (let i = 1; i < panes && finned; i++) {
    const u = (length * i) / panes;
    wall.block([u - 0.04, u + 0.04], [BASE, floor(3)], 0.3, 0, "upright");
  }

  bar(wall, [0, length], [TOP - 0.16, TOP + 0.02], 0.14, -0.3);
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  // From their left ends as they're seen from outside.
  const [a, c] = JOINTS;

  pleated(
    b,
    glass,
    [at(EAST, NORTH), at(WEST, NORTH)],
    [
      { to: EAST - 13, ledges: [3, 7] },
      { to: EAST - c, ledges: [5] },
      { to: EAST - 0, ledges: [4, 8] },
      { to: EAST - a, ledges: [6] },
      { to: EAST - a + 6.8, ledges: [3, 8] },
      { to: EAST - WEST, ledges: [5] },
    ],
    3
  );
  pleated(
    b,
    glass,
    [at(WEST, SOUTH), at(STEP[0], SOUTH)],
    [
      { to: 6.8, ledges: [3, 8] },
      { to: a - WEST, ledges: [6] },
      { to: a - WEST + 6.6, ledges: [5, 9], high: RAISED },
      { to: STEP[0] - WEST, ledges: [4], high: RAISED },
    ],
    29
  );
  pleated(
    b,
    glass,
    [at(STEP[0], STEP[1]), at(CORNER[0], STEP[1])],
    [{ to: CORNER[0] - STEP[0], ledges: [5, 8] }],
    47
  );
  pleated(
    b,
    glass,
    [at(CORNER[0], CORNER[1]), at(EAST, CORNER[1])],
    [{ to: EAST - CORNER[0], ledges: [3, 7] }],
    59
  );

  const wall = (p: Span, q: Span) => new Elevation(b, at(...p), at(...q));
  flush(wall([WEST, NORTH], [WEST, SOUTH]), glass, 67, 0);
  flush(wall([EAST, CORNER[1]], [EAST, NORTH]), glass, 71, 1);

  // The steps' sides face the morning across each other, and are darker.
  for (const [p, q, seed] of [
    [[STEP[0], SOUTH], STEP, 83],
    [[CORNER[0], STEP[1]], CORNER, 89],
  ] satisfies [Span, Span, number][]) {
    const side = wall(p, q);
    hung(side, glass, [0, side.length], [BASE, TOP], FLOORS, {
      panes: Math.round(side.length / 1.5),
      lit: 0.34,
      behind: 0x24,
      seed,
    });
    b.use(LEDGE);
    bar(side, [0, side.length], [floor(5) - 0.1, floor(5) + 0.1], 0.1);
  }
}

/** What the roof's made of, each on its own side of the well. */
function roof(b: ModelBuilder) {
  const [a, c] = JOINTS;

  const well: Span[] = [
    [-8.6, -9.5],
    [7, -9.5],
    [7, 3.6],
    [-0.9, 3.6],
    [-0.9, 6.6],
    [-8.6, 6.6],
  ];

  const level = TOP - 0.12;
  b.use(ROOF);

  for (const shape of [
    [
      [WEST, NORTH],
      [well[0][0], NORTH],
      [well[0][0], SOUTH],
      [WEST, SOUTH],
    ],
    [
      [well[0][0], NORTH],
      [7, NORTH],
      [7, -9.5],
      [well[0][0], -9.5],
    ],
    [
      [7, NORTH],
      [EAST, NORTH],
      [EAST, CORNER[1]],
      CORNER,
      [CORNER[0], STEP[1]],
      STEP,
    ],
    [
      [well[0][0], 6.6],
      [a, 6.6],
      [a, SOUTH],
      [well[0][0], SOUTH],
    ],
  ] satisfies Span[][])
    sheet(b, all(shape), level, "up");

  const raised = all([
    [a, 6.6],
    [-0.9, 6.6],
    [-0.9, 3.6],
    [c, 3.6],
    [STEP[0], STEP[1]],
    [STEP[0], SOUTH],
    [a, SOUTH],
  ]);

  sheet(b, raised, RAISED - 0.1, "up");
  // Its south end is glass already.
  b.use(0x9a9a9a);

  const risers: readonly (readonly [Span, Span])[] = [
    [
      [-0.9, 6.6],
      [a, 6.6],
    ],
    [
      [-0.9, 3.6],
      [-0.9, 6.6],
    ],
    [
      [c, 3.6],
      [-0.9, 3.6],
    ],
    [STEP, [c, 3.6]],
    [[STEP[0], SOUTH], STEP],
    [
      [a, 6.6],
      [a, SOUTH],
    ],
  ];

  for (const [p, q] of risers) {
    const side = new Elevation(b, at(...p), at(...q));
    patch(side, [0, side.length], [level, RAISED], 0);
  }

  b.use(PLANT);
  sides(b, all(well), [WELL, level], true);
  b.use(0x484848);
  sheet(b, all(well), WELL, "up");

  // Chillers in threes, with four fans in each, and the tank room's lid.
  for (const [u, v] of [
    [-3.4, -3.4],
    [-3.4, 1],
    [2.4, 1],
  ]) {
    b.use(0xb0b0b0);
    block(
      b,
      all([
        [u - 1.8, v - 1.8],
        [u + 1.8, v - 1.8],
        [u + 1.8, v + 1.8],
        [u - 1.8, v + 1.8],
      ]),
      [WELL + 1, WELL + 3.4]
    );
    b.use(0x303030);

    for (let i = 0; i < 12; i++) {
      const [x, z] = [
        u - 1.35 + (i % 4) * 0.9,
        v - 1.2 + Math.floor(i / 4) * 1.2,
      ];

      sheet(
        b,
        all(
          Array.from({ length: 6 }, (_, k): Span => [
            x + Math.cos((k * Math.PI) / 3) * 0.34,
            z + Math.sin((k * Math.PI) / 3) * 0.34,
          ])
        ),
        WELL + 3.42,
        "up"
      );
    }
  }

  b.use(0xa8a8a8);
  block(
    b,
    all([
      [-0.6, -8.2],
      [2.6, -8.2],
      [2.6, -2],
      [-0.6, -2],
    ]),
    [WELL, WELL + 4.6]
  );

  // Air conditioning along the west slab, and hatches.
  b.use(0x9a9a9a);

  for (const [u, v, wide, long, high] of [
    [-11.6, -16.2, 2.4, 6.4, 1.5],
    [-11.2, 11.6, 2.6, 7, 1.2],
    [-12.2, 21.4, 1.4, 2.4, 1.3],
  ]) {
    block(
      b,
      all([
        [u - wide / 2, v - long / 2],
        [u + wide / 2, v - long / 2],
        [u + wide / 2, v + long / 2],
        [u - wide / 2, v + long / 2],
      ]),
      [level, level + high]
    );
  }
}

/** The stone base, with the way in cut out of its corner by the cathedral. */
function base(b: ModelBuilder, glass: PaneBuilder) {
  const east = EAST + 0.7;
  const south = 24.6;
  const wall = (p: Span, q: Span) => new Elevation(b, at(...p), at(...q));

  // Its roof beside the tower, and the edge that stands up round it.
  b.use(DECK);
  sheet(
    b,
    all([
      [STEP[0], CORNER[1]],
      [EAST, CORNER[1]],
      [east, CORNER[1]],
      [east, south],
      [STEP[0], south],
    ]),
    BASE,
    "up"
  );

  // To the street: shops behind piers, and a long canopy over them.
  const street = wall([east, south], [east, NORTH]);
  const { length } = street;
  const head = 4.6;
  b.use(STONE);
  bar(street, [0, length], [head, BASE + 0.5], 0, -0.7);

  const bays: Span[] = [];

  for (let u = 4.4; u + 5 < length; u += 5.6) bays.push([u, u + 4.6]);
  let from = 0;

  for (const [l, r] of [...bays, [length, length] satisfies Span]) {
    b.use(STONE);
    patch(street, [from, l], [FOOT, head], 0);
    from = r;

    if (l === r) break;
    hung(street, glass, [l, r], [0.1, head], 1, {
      v: -0.5,
      panes: 3,
      room: 3,
      lit: 0.9,
      glow: 0x90,
      look: CLEAR,
      seed: l,
    });
    b.use(STONE_SHADE);
    patch(street, [l, r], [FOOT, 0.1], -0.5);

    for (const [u, side] of [
      [l, 1],
      [r, -1],
    ])
      street.face(
        [
          [u, FOOT, -0.5],
          [u, FOOT, 0],
          [u, head, 0],
          [u, head, -0.5],
        ],
        [side, 0, 0]
      );
  }

  b.use(0x5a5a5a);
  street.block([9, 39], [head - 0.5, head - 0.32], 2.4);

  // To the cathedral: the way in, two storeys high and set back in the shade.
  const way = wall([STEP[0], south], [east, south]);
  const [l, r]: Span = [2.6, way.length - 1.1];
  const lintel = 5.9;
  const back = -3.4;
  b.use(STONE);
  bar(way, [0, way.length], [lintel, BASE + 0.5], 0, -0.7);
  patch(way, [0, l], [FOOT, lintel], 0);
  patch(way, [r, way.length], [FOOT, lintel], 0);
  b.use(STONE_SHADE);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    way.face(
      [
        [u, FOOT, back],
        [u, FOOT, 0],
        [u, lintel, 0],
        [u, lintel, back],
      ],
      [side, 0, 0]
    );
  way.face(
    [
      [l, lintel, back],
      [r, lintel, back],
      [r, lintel, 0],
      [l, lintel, 0],
    ],
    [0, -1, 0]
  );
  lobby(way, glass, [l, r], [0.1, lintel], { pane: 1.5, v: back });
  b.use(0x6c6c6c, grey(0.3));
  patch(way, [l, r], [0.1, lintel], back - 4);
  b.use(0x707070);
  way.face(
    [
      [l, 0.1, back - 4],
      [r, 0.1, back - 4],
      [r, 0.1, 0.4],
      [l, 0.1, 0.4],
    ],
    [0, 1, 0]
  );
  lamps(
    b,
    way.place(l + 0.8, -1.7),
    way.place(r - 0.8, -1.7),
    lintel - 0.02,
    4
  );

  // The sides nobody passes: stone, and louvres to the car park.
  for (const [p, q] of [
    [
      [EAST, NORTH],
      [WEST, NORTH],
    ],
    [
      [WEST, NORTH],
      [WEST, SOUTH],
    ],
    [
      [WEST, SOUTH],
      [STEP[0], SOUTH],
    ],
  ] satisfies [Span, Span][]) {
    const side = wall(p, q);
    b.use(STONE);
    patch(side, [0, side.length], [FOOT, BASE], 0);
    b.use(FRAME);

    for (let u = 2; u + 4 < side.length; u += 6)
      patch(side, [u, u + 4.4], [4.4, 6.6], 0.03);
  }

  // The base's short side back to the tower, and the end by the lights.
  b.use(STONE);

  for (const [p, q] of [
    [
      [STEP[0], SOUTH],
      [STEP[0], south],
    ],
    [
      [east, NORTH],
      [EAST, NORTH],
    ],
  ] satisfies [Span, Span][]) {
    const side = wall(p, q);
    patch(side, [0, side.length], [FOOT, BASE], 0);
  }

  b.use(STONE);
  sheet(
    b,
    all([
      [EAST, NORTH],
      [east, NORTH],
      [east, CORNER[1]],
      [EAST, CORNER[1]],
    ]),
    BASE,
    "up"
  );
}

export const molesworth55: Civic = {
  id: "molesworth-55",
  name: "55 Molesworth Street",
  osm: 908234813,
  site: [1748866.4, 5429127.1, 18.9],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    tower(b, glass);
    roof(b);
    base(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

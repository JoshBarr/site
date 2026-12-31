import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { blankRound, doors, DOWN, footpath, street, up } from "./blairParts";
import type { Elevation, Opening, Span } from "./elevation";
import { shopWindow } from "./ghuzneeParts";
import { sashed } from "./lowerCubaParts";
import { around, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { leads } from "./wakefieldParts";
import { ledge } from "./warehouseParts";

// 25 Blair Street: four floors, slate blue, with a parapet that's a shallow
// curve, white windows in three bays, and French doors in the middle one on to
// two rounded iron balconies.
//
// The council's block has the walls and roof. Where the balconies are, it has
// a solid lump down to the ground, which is left out. The front was measured
// off the council's photos from the air (2022), and looked at in an agent's
// (listed in November 2025).
//
// Guessed: how far things stand out, how the windows' panes are divided, and
// the lower half of the street floor, which cars and a bin hide. The sign over
// the footpath is left blank.

const BLUE = 0x585858;
const PIER = 0x5e5e5e;
const LEDGE = 0x646464;
const WHITE = 0xc0c0c0;
const IRON = 0x3e3e3e;
const LOW = 0x505050;

const GLASS = 0.17;
const FACE = 0.42;
const OUT = 0.62;

const WHOLE: Span = [52.2, 63.78];
const LEFT: Span = [52.86, 55.68];
const MIDDLE: Span = [56.48, 59.36];
const RIGHT: Span = [60.3, 63.02];

const PIERS: readonly Span[] = [
  [52.2, 52.78],
  [55.76, 56.4],
  [59.44, 60.22],
  [63.1, 63.78],
];

/** Each window, how many lights across, and where its bar is, m up. */
const WINDOWS: readonly (readonly [
  span: Span,
  heights: Span,
  lights: number,
  bar: number,
])[] = [
  [LEFT, [12.35, 14.72], 3, 13.95],
  [RIGHT, [12.35, 14.72], 3, 13.95],
  [LEFT, [9.35, 11.4], 3, 10.7],
  [RIGHT, [9.2, 11.1], 3, 0],
  [LEFT, [6.15, 8.1], 3, 0],
  [RIGHT, [5.75, 7.65], 3, 0],
  [MIDDLE, [12.05, 14.72], 4, 14],
  [MIDDLE, [8.8, 11.35], 4, 10.7],
  [MIDDLE, [4.95, 7.85], 4, 7.2],
];

export const blair25: Civic = {
  id: "blair-25",
  name: "25 Blair Street",
  osm: 919975837,
  site: [1749312.8, 5427122.2, 2.8],
  // The lump: the balconies, and the air between them and under them.
  gone: [
    {
      outline: [
        [-6.32, -4.11],
        [-7.96, -4.85],
        [-9.77, -0.85],
        [-8.13, -0.1],
      ],
      high: 12.7,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = street(b, [16.6, -55.1]);
    const holes = WINDOWS.map(([u, y]): Opening => ({ u, y }));

    const side: Opening = { u: [54.12, 54.92], y: [up(54, 0.1), up(54, 3.5)] };
    const main: Opening = { u: [56.6, 59.1], y: [up(58, 0.1), up(58, 3.35)] };
    const shop: Opening = { u: [60.7, 62.9], y: [up(62, 1.05), up(62, 3.3)] };

    b.use(BLUE);
    wall.skin(WHOLE, [DOWN, 15.6], FACE, [...holes, side, main, shop], 0.11);
    ends(wall, WHOLE, [DOWN, 16.05], FACE, -0.1);

    for (const [u, y, lights, bar] of WINDOWS) {
      const hole: Opening = { u, y };
      sashed(wall, glass, hole, {
        v: GLASS,
        paint: WHITE,
        meet: 0,
        frame: 0.1,
        lit: 0.5,
      });
      leads(wall, hole, {
        v: GLASS + 0.034,
        up: Array.from({ length: lights - 1 }, (_, i) => (i + 1) / lights),
        across: bar ? [[bar]] : [],
        wide: lights > 3 ? 0.15 : 0.12,
      });

      if (lights > 3) continue;
      b.use(LEDGE);
      wall.block([u[0], u[1]], [y[0] - 0.12, y[0]], FACE + 0.1, FACE);
    }

    b.use(PIER);

    for (const span of PIERS)
      wall.block(span, [DOWN, 14.95], OUT, 0.2, "upright");

    // The parapet, a shallow curve between two shoulders.
    b.use(BLUE);
    wall.block(WHOLE, [14.94, 16.05], OUT, -0.24);
    wall.shape(
      [
        [52.92, 15.9],
        [63.06, 15.9],
        [63.06, 16.3],
        [61.2, 16.5],
        [59.4, 16.62],
        [58, 16.65],
        [56.6, 16.62],
        [54.8, 16.5],
        [52.92, 16.3],
      ],
      OUT - 0.01,
      -0.23
    );
    b.use(LEDGE);
    ledge(wall, WHOLE, [14.9, 15.06], OUT + 0.08, OUT, false);

    for (const y of [12.02, 8.76]) balcony(wall, [56.2, 59.9], y);

    streetFloor(wall, glass, { side, main, shop });

    return { solid: b.build(), glass: glass.build() };
  },
};

/** A balcony that's half round on plan: its floor, two rails and its bars. */
function balcony(wall: Elevation, [l, r]: Span, y: number) {
  const { b } = wall;
  const steps = 9;
  const middle = (l + r) / 2;

  const edge = Array.from({ length: steps + 1 }, (_, i): Span => {
    const turn = Math.PI * (1 - i / steps);

    return [
      middle + (Math.cos(turn) * (r - l)) / 2,
      FACE + 0.2 + Math.sin(turn) * 1.15,
    ];
  });

  const strip = ([low, high]: Span) => {
    for (let i = 1; i < edge.length; i++) {
      const [p, q] = [edge[i - 1], edge[i]];
      const facing = [(p[0] + q[0]) / 2 - middle, 0, q[0] - p[0]] as const;

      // Both its sides, as a rail's back is seen through the front.
      for (const way of low > y ? [1, -1] : [1])
        wall.face(
          [
            [p[0], low, p[1]],
            [q[0], low, q[1]],
            [q[0], high, q[1]],
            [p[0], high, p[1]],
          ],
          [facing[0] * way, 0, facing[2] * way]
        );
    }
  };

  b.use(LOW);

  for (const [at, facing] of [
    [y, 1],
    [y - 0.16, -1],
  ])
    wall.face(
      [
        [l, at, FACE],
        ...edge.map(([u, v]): [number, number, number] => [u, at, v]),
        [r, at, FACE],
      ],
      [0, facing, 0]
    );

  b.use(IRON);
  strip([y - 0.16, y + 0.03]);
  strip([y + 1, y + 1.05]);
  strip([y + 0.12, y + 0.15]);

  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]];

    for (const share of [0, 0.34, 0.67]) {
      const at = [0, 0.02].map((more): Span => {
        const t = share + more / Math.hypot(q[0] - p[0], q[1] - p[1]);

        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      });

      wall.face(
        [
          [at[0][0], y, at[0][1]],
          [at[1][0], y, at[1][1]],
          [at[1][0], y + 1, at[1][1]],
          [at[0][0], y + 1, at[0][1]],
        ],
        [(p[0] + q[0]) / 2 - middle, 0, q[0] - p[0]]
      );
    }
  }
}

/** Two doors and a shop window, a canopy, and a low wall round some seats. */
function streetFloor(
  wall: Elevation,
  glass: PaneBuilder,
  { side, main, shop }: Record<"side" | "main" | "shop", Opening>
) {
  const { b } = wall;

  doors(wall, glass, side, {
    v: GLASS,
    paint: WHITE,
    leaves: 1,
    kick: 0.2,
    over: 0.9,
    seed: 131,
  });
  doors(wall, glass, main, {
    v: GLASS,
    paint: WHITE,
    leaves: 3,
    kick: 0.3,
    over: 0.7,
    show: "tables",
    seed: 137,
  });
  shopWindow(wall, glass, shop, {
    v: GLASS,
    frame: WHITE,
    across: 3,
    thick: 0.1,
    show: "tables",
    seed: 141,
  });
  patch(wall, shop.u, around(shop.y[1] - 0.72, 0.05), GLASS + 0.032);

  b.use(LOW);
  wall.block([56.42, 60.1], [4.56, 4.74], 1.5, 0.2);
  b.use(WHITE);
  patch(wall, [56.42, 60.1], [4.66, 4.74], 1.504);

  // The rail along the canopy, before the first floor's doors.
  b.use(IRON);
  wall.row([56.46, 60.06], [4.74, 5.7], 1.44, 0.3, 0.025);
  wall.block([56.42, 60.1], [5.66, 5.72], 1.46, 1.42);

  // The seats' wall, with a white rail over it.
  const seats: Span = [59.7, 63.72];
  const floor = footpath(62);
  b.use(LOW);
  wall.block(seats, [DOWN, floor + 0.72], 1.95, 1.82);
  wall.block([seats[0], seats[0] + 0.14], [DOWN, floor + 0.72], 1.95, FACE);
  b.use(WHITE);
  wall.block(seats, [floor + 1.04, floor + 1.1], 1.92, 1.85);

  for (const u of [59.74, 61.7, 63.66])
    wall.block(around(u, 0.03), [floor + 0.7, floor + 1.06], 1.92, 1.86);

  blankRound(wall, [52.72, 5.8], 0.66, 0.72, 0x5c5c5c, 0x4a4a4a);
}

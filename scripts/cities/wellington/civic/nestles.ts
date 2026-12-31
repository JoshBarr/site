import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { moved, sashes, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { bars, shopWindow } from "./ghuzneeParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import type { Civic } from "./types";
import { plainWindows } from "./upperCubaParts";

// The Nestlés Building at 103 Ghuznee Street (1932), built for the chocolate
// makers, and Bar Bodega until 2016: a white front of four steel windows
// between fluted pilasters, a row of roundels over them, and dark stone and
// tiles under a deep verandah.
//
// The council's block is behind it, with a new front on it. The front's off a
// photo of 2019 on Tilley's site, after it was done up, and the side with its
// fire escape off the council's photos of 2022, which the sizes are from.
//
// Guessed: what's in the capitals, and what shows through the shop's glass.
// Whoever's there now has a small name on a window, which is left out.

const WHITE = 0x9a9a9a;
const BRIGHT = 0xa6a6a6;
const SHADE = 0x868686;
const STEEL = 0x464646;
const FASCIA = 0x4e4e4e;
const TILE = 0x484848;
const STONE = 0x6c6c6c;
const TIMBER = 0x545454;

const FRONT: readonly Place[] = [
  [14.55, -13.35],
  [1.45, -19.25],
];

/** The wall beside the car park, from the back to the street. */
const SIDE: readonly Place[] = [
  [0.8, 18.1],
  [14.7, -13.3],
];

const OUT = 0.26;
const TOP = 8.5;
const WINDOWS = [2.65, 5.7, 8.72, 11.78];
const PILASTERS = [1.22, 4.18, 7.21, 10.25, 13.2];

/** The footpath, which climbs to the right. */
const foot = (u: number) => -2.95 + 0.05 * u;

function upstairs(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const upper = WINDOWS.map((u): Opening => ({
    u: around(u, 1.03),
    y: [4.4, 6.65],
  }));

  const lower = WINDOWS.map((u): Opening => ({
    u: around(u, 1.03),
    y: [1.9, 3.12],
  }));

  b.use(WHITE);
  front.skin([0, length], [1.7, TOP], 0, [...upper, ...lower], -OUT + 0.02);
  front.block([-0.2, 0.02], [-3.6, 6.9], 0, -OUT);
  front.block([length - 0.02, length + 0.12], [-3.6, 6.9], 0, -OUT);

  for (const [i, hole] of [...upper, ...lower].entries()) {
    sashes(front, glass, hole, {
      v: -0.17,
      paint: STEEL,
      meet: 0,
      grid: i < 4 ? [6, 5] : [6, 3],
      frame: 0.05,
      lit: 0.7,
      glow: 0x90,
      seed: i * 3 + 2,
    });

    if (i > 3) continue;
    b.use(STEEL);

    // The part that opens, a heavier line round it.
    for (const u of [-0.34, 0.34])
      patch(front, around(WINDOWS[i] + u, 0.026), hole.y, -0.13);
    patch(front, around(WINDOWS[i], 0.34), around(5.3, 0.026), -0.13);
    b.use(SHADE);
    front.block([hole.u[0], hole.u[1]], [4.32, 4.4], 0.05);
  }

  for (const [i, u] of PILASTERS.entries()) {
    const half = i % 4 ? 0.29 : 0.19;
    b.use(BRIGHT);
    front.block(around(u, half), [1.7, 6.5], 0.1, 0, "upright");
    b.use(SHADE);

    for (let k = 0; k < (i % 4 ? 4 : 2); k++)
      patch(
        front,
        around(u + (k - (i % 4 ? 1.5 : 0.5)) * 0.13, 0.026),
        [1.9, 6.4],
        0.104
      );

    // Its head: a leafy band under a plain slab.
    b.use(WHITE);
    front.block(around(u, half + 0.02), [6.5, 6.74], 0.14);
    b.use(SHADE);
    front.row(around(u, half - 0.02), [6.53, 6.7], 0.146, 0.12, 0.06);
    b.use(BRIGHT);
    front.block(around(u, half + 0.05), [6.74, 6.84], 0.18);
  }
}

/** The roundels, the cornice and the parapet between its two end piers. */
function crown(front: Elevation) {
  const { b, length } = front;
  const span: Span = [1.02, length - 1.02];

  b.use(BRIGHT);
  bar(front, span, [6.84, 6.98], 0.12);
  bar(front, span, [7.5, 7.58], 0.08);
  front.moulding(span, [
    [0, 7.6],
    [0.12, 7.64],
    [0.24, 7.76],
    [0.24, 7.82],
    [0, 7.86],
  ]);

  const count = 21;
  const step = (span[1] - span[0]) / count;

  for (let i = 0; i < count; i++) {
    const u = span[0] + step * (i + 0.5);
    b.use(SHADE);
    front.disc(u, 7.24, 0.2, 0.012, { sides: 10 });
    b.use(BRIGHT);
    front.disc(u, 7.25, 0.15, 0.05, { sides: 8, back: 0 });
    patch(front, around(u + step / 2, 0.035), [7.02, 7.48], 0.014);
  }

  b.use(WHITE);

  for (const u of [
    [-0.2, 1.02],
    [length - 1.02, length + 0.12],
  ] satisfies Span[]) {
    front.block(u, [6.9, 8.66], 0.07, -0.55);
    b.use(BRIGHT);
    front.block([u[0] - 0.04, u[1] + 0.04], [8.52, 8.66], 0.13, -0.6);
    front.block([u[0] - 0.01, u[1] + 0.01], [7.96, 8.02], 0.1);
    b.use(SHADE);

    // Leaves and a flower, carved.
    front.row([u[0] + 0.1, u[1] - 0.1], [8.08, 8.44], 0.075, 0.17, 0.08);
    front.disc((u[0] + u[1]) / 2, 8.26, 0.17, 0.12, { sides: 8, back: 0.07 });
    b.use(WHITE);
  }

  b.use(SHADE);
  front.block([1, length - 1], [TOP, TOP + 0.06], 0.05, -0.55);
  b.use(WHITE);
  front.face(
    [
      [0, 7, -0.55],
      [length, 7, -0.55],
      [length, TOP, -0.55],
      [0, TOP, -0.55],
    ],
    [0, 0, -1]
  );
}

/** Under the verandah: windows and doors in dark tiles and grey stone. */
function street(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  const top = 1.45;

  const shown: Opening[] = [
    { u: [1.05, 3.15], y: [foot(2) + 0.75, top] },
    { u: [5.95, 6.9], y: [foot(6.4) + 0.75, top] },
    { u: [8.1, 9.5], y: [foot(8.8) + 0.75, top] },
  ];

  const doors: Opening[] = [
    { u: [3.95, 5.55], y: [foot(5) + 0.1, top] },
    { u: [11.4, 12.8], y: [foot(12) + 0.1, top] },
  ];

  b.use(STONE);
  front.skin([0, length], [-3.7, 1.75], 0, [...shown, ...doors], -OUT + 0.02);
  b.use(TILE);

  for (const u of [
    [0, 0.92],
    [7.02, 7.98],
    [10.05, 11.28],
    [12.95, length],
  ] satisfies Span[])
    front.block(u, [-3.7, 1.75], 0.025, 0, "upright");
  b.use(0x5e5e5e);

  for (const u of [
    [3.25, 3.85],
    [9.62, 10.05],
  ] satisfies Span[])
    patch(front, u, [-3.7, 1.75], 0.012);

  for (const [i, hole] of shown.entries())
    shopWindow(front, glass, hole, {
      frame: STEEL,
      show: i ? "goods" : "nothing",
      across: i ? 2 : 3,
      glow: 0x88,
      seed: i + 11,
    });

  for (const [i, hole] of doors.entries()) {
    sashes(front, glass, hole, {
      v: -0.15,
      paint: TIMBER,
      meet: 0.72,
      across: 2,
      small: i ? [5, 4] : [4, 1],
      frame: 0.12,
      lit: 1,
      glow: 0x88,
      seed: i + 5,
    });
    b.use(TIMBER);
    patch(front, hole.u, [hole.y[0], hole.y[0] + 0.32], -0.115);
  }

  // The bar at the top of the shop's windows.
  b.use(STEEL);

  for (const { u } of shown) patch(front, u, [0.72, 0.8], -0.11);

  verandah(front, [-0.6, length + 0.6], {
    out: 2.9,
    edge: [1.78, 2.26],
    soffit: 1.86,
    board: FASCIA,
    top: 0x5c5c5c,
    under: 0x868686,
    rods: PILASTERS.slice(1, -1).map((u) => [u, 3.3] as const),
    lamps: [2.6, 5.4, 8.7, 11.9],
  });
  b.use(FASCIA);
  front.moulding(
    [-0.72, length + 0.72],
    [
      [2.8, 2.2],
      [3.03, 2.24],
      [3.1, 2.38],
      [2.8, 2.42],
    ]
  );
}

/** The car park's side: plain windows, and a fire escape. */
function side(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  b.use(0x8e8e8e);
  patch(wall, [0, wall.length], [-3.4, 7.75], 0);

  const hole = (u: number, half: number, y: Span): Opening => ({
    u: around(u, half),
    y,
  });

  plainWindows(
    wall,
    glass,
    [
      ...[6.2, 8.2, 10.8, 12.75, 15.35, 17.3, 19.8, 24.9, 27.4].map((u) =>
        hole(u, 0.44, [4.6, 6.65])
      ),
      ...[10.75, 12.75, 15.3, 17.25, 27.4].map((u) =>
        hole(u, 0.44, [0.65, 2.75])
      ),
    ],
    { paint: STEEL, sill: SHADE, grid: [2, 4], meet: 0, lit: 0.4 }
  );
  plainWindows(
    wall,
    glass,
    [hole(6.7, 0.9, [-0.1, 2.75]), hole(31.4, 0.55, [-1.5, 0.3])],
    { paint: STEEL, grid: [4, 3], meet: 0, lit: 0.5 }
  );
  b.use(TIMBER);

  for (const [u, half, low, high] of [
    [2.45, 0.42, -0.7, 2],
    [19.7, 0.9, -1.2, 2.7],
    [22.5, 0.45, 3.92, 6.65],
    [22.5, 0.45, -0.4, 2.7],
  ])
    patch(wall, around(u, half), [low, high], 0.05);
  b.use(SHADE);
  rod(wall, [13.85, -1.6, 0.1], [13.85, 7.4, 0.1], 0.06);

  // Two landings, and a flight from each: down to the right, then back.
  const deck = 3.9;
  const low = 1.55;
  const [near, far] = [0.06, 1.05];
  b.use(FASCIA);
  wall.block([21.3, 23.4], [deck - 0.1, deck], far, near);
  wall.block([25, 26.1], [low - 0.1, low], far * 2, near);

  const flight = ([u, y]: Span, [w, z]: Span, [v0, v1]: Span) => {
    for (const v of [v0, v1])
      for (const way of [-1, 1])
        wall.face(
          [
            [u, y, v],
            [w, z, v],
            [w, z - 0.24, v],
            [u, y - 0.24, v],
          ],
          [0, 0, way]
        );

    const n = Math.round(Math.abs(y - z) / 0.24);

    for (let i = 1; i < n; i++) {
      const at = u + ((w - u) * i) / n;
      const up = y + ((z - y) * i) / n;
      wall.block(around(at, 0.13), [up - 0.03, up], v1, v0);
    }

    wall.face(
      [
        [u, y + 0.95, v1],
        [w, z + 0.95, v1],
        [w, z + 0.89, v1],
        [u, y + 0.89, v1],
      ],
      [0, 0, 1]
    );
  };

  flight([23.4, deck], [25, low], [near + 0.1, far]);
  flight([25, low], [21.4, -2.2], [far + 0.05, far * 2]);
  bars(wall, [21.3, 23.4], [deck + 0.1, deck + 0.95], far, { every: 0.2 });
  bars(wall, [25, 26.1], [low + 0.1, low + 0.95], far * 2, { every: 0.2 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [start, end] = moved(FRONT, OUT);
  const front = new Elevation(b, start, end);
  upstairs(front, glass);
  crown(front);
  street(front, glass);
  const [back, corner] = moved(SIDE, 0.05);
  side(new Elevation(b, back, corner), glass);

  return { solid: b.build(), glass: glass.build() };
}

export const nestles: Civic = {
  id: "nestles",
  name: "Nestlés Building",
  osm: 256399651,
  site: [1748467, 5427229.1, 16.7],
  create,
};

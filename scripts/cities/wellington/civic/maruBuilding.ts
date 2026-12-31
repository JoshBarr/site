import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { seams } from "./kelburnQuad";
import { CAMPUS, panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Maru, of 2019: a plain gabled shed of pale metal that Victoria University put
// up over its own car park, on columns at the edge of the bush. Its south end
// is ribbed plastic that glows at dusk, with a dark slot for the door.
//
// It's all modelled, as the council's block is solid down to the ground. The
// shape, the windows and the stair at the back were measured off the council's
// textured model (2022). The glowing end, the frames in the windows, the black
// louvre and the columns are off Jason Mann's photos (2019 to 2020).
//
// Guessed: how far apart the columns are, the back of the car park, and what
// the stair at the back is like lower down.

const METAL = 0xa2a2a2;
const JOINT = 0x8a8a8a;
const ROOF = 0xb0b0b0;
const TRIM = 0x868686;
const BLACK = 0x3a3a3a;
const CLOUDY = 0xa6a6a6;

const { at, block, deck, side } = CAMPUS;

const NORTH = 25.62;
const SOUTH = -8.82;
const WEST = -9.13;
const EAST = 7.2;

/** The ridge, the eaves, and the floor inside. */
const RIDGE: Place = [-0.9, 11.28];
const EAVES = [8.98, 9.08] as const;
const FLOOR = 2;

/** The slab the cars are on. */
const CARS = -0.72;

/** The tall windows, from the south end. */
const WINDOWS = Array.from({ length: 7 }, (_, i): Span => [
  3.07 + i * 4.3,
  4.79 + i * 4.3,
]);

/** How high the roof is over a place across the building. */
const roofAt = (v: number) =>
  v < RIDGE[0]
    ? EAVES[0] + ((RIDGE[1] - EAVES[0]) * (v - WEST)) / (RIDGE[0] - WEST)
    : EAVES[1] + ((RIDGE[1] - EAVES[1]) * (EAST - v)) / (EAST - RIDGE[0]);

/** A long wall, its windows set back between sheets of metal. */
function long(
  wall: Elevation,
  windows: readonly Span[],
  {
    foot,
    top,
    louvre,
    seed,
  }: { foot: number; top: number; louvre?: number; seed: number }
) {
  const { b, length } = wall;
  const holes = windows.map((u) => ({ u, y: [2.5, 8.72] satisfies Span }));
  b.use(METAL);
  wall.skin([0, length], [foot, top], 0, holes, -0.22);
  b.use(JOINT);
  let from = 0;

  for (const [l, r] of [...windows, [length, length] satisfies Span]) {
    const steps = Math.max(1, Math.round((l - from) / 0.9));

    for (let i = 0; i <= steps; i++) {
      const u = Math.min(from + ((l - from) * i) / steps, length - 0.03);
      patch(wall, [u, u + 0.03], [foot, top], 0.02);
    }

    from = r;
  }

  windows.forEach((u, i) => {
    if (i === louvre) {
      b.use(BLACK);
      patch(wall, u, [2.5, 8.72], -0.2);
      b.use(0x4a4a4a);

      for (let y = 2.8; y < 8.6; y += 0.42)
        patch(wall, [u[0] + 0.05, u[1] - 0.05], [y, y + 0.14], -0.17);

      return;
    }

    for (const y of [
      [2.5, 5.05],
      [5.6, 8.72],
    ] satisfies Span[])
      panes(wall, { u, y }, -0.2, {
        frames: 0,
        rails: [y[0] + 1.05],
        frame: BLACK,
        wide: 0.09,
        tones: [0x30, 0x34],
        lit: 0.85,
        glow: 0xb8,
        seed: seed + i * 3 + y[0],
      });

    // A floor crosses it, and the narrow light opens.
    b.use(BLACK);
    patch(wall, u, [5.05, 5.6], -0.19);
    patch(wall, around(u[0] + 0.55, 0.05), [2.5, 8.72], -0.13);
  });
}

/** Ribbed plastic with light behind it, under the slope of the roof. */
function cloudy(wall: Elevation, [l, r]: Span, foot: number) {
  const { b } = wall;
  const steps = Math.round((r - l) / 1.03);
  const top = (u: number) => roofAt(WEST + u) - 0.12;

  for (let i = 0; i < steps; i++) {
    const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / steps);

    // The lights are on the floors, so it fades towards the roof.
    for (const [low, high, glow] of [
      [foot, 4.9, 0x98],
      [4.9, 5.7, 0x8c],
      [5.7, 6.7, 0x90],
      [6.7, 7.5, 0x74],
      [7.5, 8.2, 0x54],
      [8.2, undefined, 0x34],
    ] as const) {
      b.use(CLOUDY, (glow + (i % 3) * 4) * 0x010101);

      wall.face(
        [
          [p, low, 0],
          [q, low, 0],
          [q, high ?? top(q), 0],
          [p, high ?? top(p), 0],
        ],
        [0, 0, 1]
      );
    }

    // A rib at each joint.
    b.use(0x868686);
    patch(wall, [p, p + 0.05], [foot, top(p) - 0.02], 0.03);
  }

  b.use(TRIM);
  patch(wall, [l, r], [foot - 0.02, foot + 0.12], 0.04);
}

function southEnd(b: ModelBuilder) {
  const wall = side(b, [SOUTH, WEST], [SOUTH, EAST]);
  const { length } = wall;
  const slot: Span = [3.35, 5.95];
  cloudy(wall, [0.2, slot[0]], 2.15);
  cloudy(wall, [slot[1], length - 0.2], 1.55);

  // The slot: a door, a dark floor and a window, well back.
  const back = -1.1;
  b.use(0x404040);

  for (const [u, way] of [
    [slot[0], 1],
    [slot[1], -1],
  ])
    wall.face(
      [
        [u, FLOOR, 0],
        [u, FLOOR, back],
        [u, 10.3, back],
        [u, 10.3, 0],
      ],
      [way, 0, 0]
    );

  b.use(BLACK);
  patch(wall, slot, [FLOOR, 10.4], back);

  panes(wall, { u: [3.6, 5.75], y: [FLOOR, 4.75] }, back + 0.05, {
    frames: 2,
    rails: [4.2],
    frame: 0x505050,
    lit: 1,
    glow: 0xe0,
    seed: 3,
  });

  panes(wall, { u: [3.6, 5.75], y: [5.9, 8.3] }, back + 0.05, {
    frames: 1,
    frame: 0x505050,
    lit: 1,
    glow: 0xb0,
    seed: 5,
  });

  // The step up to it from the car park, and its name on a post.
  b.use(0x7a7a7a);
  block(b, [SOUTH - 1.6, SOUTH + 1], [WEST - 0.2, -2.6], [-1.2, FLOOR]);
  b.use(0x3e3e3e);
  const sign = side(b, [SOUTH - 0.3, WEST - 2.2], [SOUTH - 0.3, WEST - 1]);
  sign.block([0, 1.1], [3, 3.75], 0.05);
  b.use(0x5a5a5a);
  sign.block(around(0.55, 0.04), [1.6, 3], 0.02, -0.04);
  b.use(0xc8c8c8);
  sign.letters("MARU", [0.55, 3.26, 0.06], 0.24, { flat: true, depth: 0.01 });

  // The metal at the corners, and along the slopes.
  b.use(TRIM);
  wall.block([-0.06, 0.2], [1.5, EAVES[0]], 0.06, -0.02, "hung");
  wall.block([length - 0.2, length + 0.06], [1.5, EAVES[1]], 0.06, -0.02);
}

function roof(b: ModelBuilder) {
  const [south, north] = [SOUTH - 0.35, NORTH + 0.35];
  const thick = 0.22;

  const edges = [
    [WEST - 0.45, roofAt(WEST) - 0.1],
    [RIDGE[0], RIDGE[1] + 0.05],
    [EAST + 0.45, roofAt(EAST) - 0.1],
  ] as const;

  for (const [low, high] of [
    [edges[0], edges[1]],
    [edges[2], edges[1]],
  ]) {
    b.use(ROOF);

    sheet(b, [
      at(south, low[0], low[1]),
      at(north, low[0], low[1]),
      at(north, high[0], high[1]),
      at(south, high[0], high[1]),
    ]);

    b.use(TRIM);

    // Its edges up the gables, and the gutter.
    for (const [u, out] of [
      [south, -1],
      [north, 1],
    ])
      b.polygon(at(u - out, 0, 9), [
        at(u, low[0], low[1]),
        at(u, high[0], high[1]),
        at(u, high[0], high[1] - thick),
        at(u, low[0], low[1] - thick),
      ]);

    sheet(
      b,
      [
        at(south, low[0], low[1] - thick),
        at(north, low[0], low[1] - thick),
        at(north, high[0], high[1] - thick),
        at(south, high[0], high[1] - thick),
      ],
      false
    );

    block(b, [south, north], around(low[0], 0.07), [low[1] - 0.24, low[1]]);
    b.use(0xa0a0a0);

    for (let u = south + 2.5; u < north; u += 3.6)
      rod(
        b,
        at(u, low[0], low[1] + 0.02),
        at(u, high[0], high[1] + 0.02),
        0.03
      );
  }

  b.use(0x9a9a9a);
  rod(b, at(south, ...edges[1]), at(north, ...edges[1]), 0.09);
}

function northEnd(b: ModelBuilder) {
  const wall = side(b, [NORTH, EAST], [NORTH, WEST]);
  const { length } = wall;
  b.use(METAL);

  wall.face(
    [
      [0, -4, 0],
      [length, -4, 0],
      [length, EAVES[0], 0],
      [EAST - RIDGE[0], RIDGE[1], 0],
      [0, EAVES[1], 0],
    ],
    [0, 0, 1]
  );

  b.use(JOINT);
  seams(wall, [0.4, length - 0.4], [-1, 8.9], 0.02, 1.3, 0.03);
  b.use(BLACK);
  patch(wall, [13.6, 14.8], [5.9, 8.05], 0.05);

  // The way out from the upper floor, and its stair in pale steel.
  b.use(0x9c9c9c);
  block(b, [NORTH + 0.03, 27.1], [-7.4, -4.9], [5.66, 5.86]);

  const flights = [
    { u: [25.75, 26.85], from: [-4.9, 5.8], to: [0.6, 2.7] },
    { u: [27, 28.1], from: [0.6, 2.7], to: [-4.4, -0.4] },
  ] as const;

  for (const { u, from, to } of flights) {
    const steps = 9;

    for (let i = 0; i < steps; i++) {
      const [v, y] = [0, 1].map(
        (k) => from[k] + ((to[k] - from[k]) * (i + 0.5)) / steps
      );

      b.use(0x9c9c9c);
      deck(b, u, around(v, 0.3), y);
    }

    // Solid sides that go down with it.
    for (const edge of u) {
      const middle = at(edge, 0, 0);

      for (const way of [-1, 1]) {
        b.use(0xb0b0b0);

        b.polygon(
          at(edge + way, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.3),
          [
            at(edge, from[0], from[1] - 0.3),
            at(edge, to[0], to[1] - 0.3),
            at(edge, to[0], to[1] + 1),
            at(edge, from[0], from[1] + 1),
          ]
        );
      }

      b.use(0x7a7a7a);
      rod(b, [middle[0], -4, middle[2]], [middle[0], 3.6, middle[2]], 0.06);
    }
  }

  b.use(0xb0b0b0);
  const guard = side(b, [27.1, -4.9], [27.1, -7.4]);
  guard.block([0, guard.length], [5.66, 6.9], 0.03, -0.03);
  b.use(0x9c9c9c);
  deck(b, [25.75, 28.1], [0.4, 1.9], 2.68);
}

/** The car park under it, open to the bush. */
function under(b: ModelBuilder) {
  const [south, north] = [SOUTH, NORTH];
  b.use(0x5a5a5a, 0x101010);
  deck(b, [south, north], [WEST, 9.2], CARS);
  b.use(0x747474, 0x141414);
  deck(b, [south, north], [WEST, EAST], 1.62, false);
  b.use(0x6e6e6e);
  const face = side(b, [south, EAST - 0.12], [north, EAST - 0.12]);
  patch(face, [0, face.length], [1.62, 2.02], 0);
  const front = side(b, [south, -2.6], [south, EAST]);
  patch(front, [0, front.length], [1.2, 1.6], -0.05);

  // The bank behind the cars.
  b.use(0x585858);
  const bank = side(b, [south, WEST + 0.3], [north, WEST + 0.3]);
  patch(bank, [0, bank.length], [CARS, 1.62], 0);

  // The slab's edge, with a low wall and a rail along it.
  const edge = side(b, [south, 9.4], [north, 8.9]);
  b.use(0x747474);
  patch(edge, [0, edge.length], [-1.1, 0.26], 0);
  b.use(0x4c4c4c);
  patch(edge, [0, edge.length], [-8, -1.1], -0.2);
  patch(side(b, [north, 8.65], [south, 9.15]), [0, 34], [CARS, 0.26], 0);
  const stop = side(b, [south, EAST - 2], [south, 9.4]);
  patch(stop, [0, stop.length], [-8, CARS + 0.02], 0);
  b.use(0x8a8a8a);
  slabRail(b, edge);

  b.sides = 10;
  b.use(0x9a9a9a);

  for (let u = -6.6; u < 25; u += 5.75)
    for (const v of [-5.5, 0.4, 6.3])
      b.cylinder(at(u, v, CARS), at(u, v, 1.62), 0.28);

  b.sides = 8;
  b.use(0x808080, 0xffffff);

  for (const u of [-3, 6, 15, 22]) deck(b, [u, u + 1.3], [2.8, 3], 1.58, false);
}

/** The rail along the outside of the slab. */
function slabRail(b: ModelBuilder, edge: Elevation) {
  for (const y of [0.55, 0.85])
    rod(b, edge.at([0, y, -0.12]), edge.at([edge.length, y, -0.12]), 0.03);

  b.use(0x747474);
  edge.block([0, edge.length], [0.2, 0.28], 0, -0.25);
}

function build() {
  const b = new ModelBuilder();
  const bush = side(b, [SOUTH, 7.06], [NORTH, 7.28]);
  long(bush, WINDOWS, { foot: FLOOR, top: 9.02, seed: 11 });
  const road = side(b, [NORTH, -9.08], [SOUTH, -9.18]);

  long(
    road,
    WINDOWS.map(([l, r]): Span => [road.length - r, road.length - l]).reverse(),
    { foot: -1.2, top: 8.96, louvre: 5, seed: 47 }
  );

  southEnd(b);
  northEnd(b);
  roof(b);
  under(b);

  return { solid: b.build() };
}

export const maruBuilding: Civic = {
  id: "maru-building",
  name: "Maru",
  osm: 641155810,
  site: [1748093.2, 5427483.4, 102.1],
  instead: "building",
  create: build,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { Elevation, type Span } from "./elevation";
import {
  bays,
  CAMPUS,
  crossRoof,
  DARK,
  glazedStair,
  panes,
} from "./kelburnScience";
import { around, bar, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Laby Building, Cotton's twin at the southern end of the science block:
// a tower of the same white concrete frame, a low wing behind a brick lift
// tower on the service road, another on tall columns with cars parked under it,
// and the covered bridge over the road to Te Toki a Rata.
//
// Measured off the council's textured model of 2022, when the tower was
// behind scaffolding: that isn't there in its aerial photo of 2025, so it's
// left out. The bays show through it. The bronze glass stair and the little
// sign are off Ballofstring's photo of 2014 on Wikimedia Commons, and the ducts
// down its west side off RLB's from the air.
//
// Guessed: the pipes and ducts all over the roof, which are fewer here, the
// sides that face the wings, the stairs at the south end, and what's under the
// south-west wing.

const PAINT = 0xacacac;
const AGGREGATE = 0x5c5c5c;
const BRICK = 0x646464;
const ROOF = 0x626262;
const PALE = 0xa8a8a8;
const PLANT = 0x808080;
const STEEL = 0xb4b4b4;
const PLINTH = 0x868686;
const NIGHT = 0x464646;
const MIST = 0x848484;
const PANEL = 0x6c6c6c;

const { side, block, deck, at, outline } = CAMPUS;

/** The tower's sides, and the grid of its piers. */
const [SOUTH, NORTH]: Span = [-16.15, 22.45];
const [WEST, EAST]: Span = [-11.67, 5.56];

const SILLS = [19.45, 15.73, 12.01, 8.29, 4.57, 0.85];

function tower(b: ModelBuilder) {
  const east = side(b, [SOUTH, EAST], [NORTH, EAST]);
  const west = side(b, [NORTH, WEST], [SOUTH, WEST]);

  const frame = {
    fascia: [23.2, 27] as const,
    pier: AGGREGATE,
    white: PAINT,
    rail: true,
  };

  bays(east, {
    ...frame,
    sills: [...SILLS, -2.87],
    piers: [-14.85, -8.4, -1.95, 4.5, 10.95, 14.75, 21.2].map((u) => u - SOUTH),
    foot: -9,
    skip: [4],
    seed: 2000,
  });

  bays(west, {
    ...frame,
    sills: SILLS.slice(0, 4),
    piers: [21.4, 15.3, 10.95, 4.5, -1.95, -8.4, -14.85].map((u) => NORTH - u),
    foot: 0,
    seed: 2300,
  });

  // A duct up the east side, in place of a pier.
  b.use(PAINT);
  east.block(around(4.5 - SOUTH, 0.95), [-1, 25.6], 0.42, -0.4);

  // The loading way in at its foot, by the car park.
  east.block([14.95 - SOUTH, east.length], [3.4, 8.3], 0.3, -0.5);
  b.use(DARK, 0x282828);
  patch(east, [17.6 - SOUTH, 20.4 - SOUTH], [3.4, 7.1], 0.33);

  glazedStair(
    b,
    [
      [11.97, EAST - 0.4],
      [11.97, 8.18],
      [14.85, 8.18],
      [14.85, EAST - 0.4],
    ],
    [6.2, 26],
    { white: PAINT, seed: 2600 }
  );

  b.use(PAINT);
  block(b, [11.9, 14.92], [EAST - 0.4, 8.22], [3.4, 6.3]);
  b.use(ROOF);
  deck(b, [11.97, 14.85], [EAST - 0.4, 8.18], 26);

  const board = side(b, [14.92, 8.22], [14.92, EAST - 0.4]);
  b.use(NIGHT);
  board.block([0.6, 2.1], [4.95, 5.75], 0.05);
  b.use(0xd0d0d0);
  board.letters("Laby", [1.05, 5.4, 0.06], 0.24, { depth: 0.01, flat: true });

  board.letters("Building", [1.26, 5.09, 0.06], 0.24, {
    depth: 0.01,
    flat: true,
  });

  // The narrow ends have a band of windows a floor either side of the stairs.
  const south = side(b, [SOUTH, WEST], [SOUTH, EAST]);
  const north = side(b, [NORTH, EAST], [NORTH, WEST]);

  for (const [wall, spans, low, seed] of [
    [
      south,
      [
        [0.9, 4],
        [12.9, 16.4],
      ],
      -9,
      2700,
    ],
    [north, [[0.8, north.length - 0.8]], 8, 2800],
  ] as const) {
    b.use(PAINT);
    patch(wall, [0, wall.length], [low, 24], -0.6);

    for (const [i, sill] of [21.5, 17.6, 13.88, 10.16, 6.44, 2.72].entries()) {
      if (sill < low + 6) continue;

      for (const [k, span] of spans.entries()) {
        b.use(PAINT);

        wall.moulding(
          span,
          [
            [-0.6, sill - 1.3],
            [0, sill - 1.3],
            [0, sill - 0.6],
            [-0.5, sill],
          ],
          false
        );

        panes(wall, { u: span, y: [sill, sill + 2.55] }, -0.55, {
          rooms: wall === north ? 4 : 1,
          frames: wall === north ? 11 : 2,
          seed: seed + i * 3 + k,
        });
      }
    }

    b.use(PAINT);

    for (const u of [0.35, wall.length - 0.35])
      wall.block(around(u, 0.35), [low, 24.4], 0.1, -0.6, "upright");

    wall.moulding(
      [0, wall.length],
      [
        [-0.95, 24.1],
        [-0.12, 24.1],
        [0.16, 27],
        [-0.5, 27],
      ]
    );
  }

  // The stairs and ducts outside its south end.
  glazedStair(
    b,
    [
      [SOUTH, -7.5],
      [-20.45, -7.5],
      [-20.45, 0.8],
      [SOUTH, 0.8],
    ],
    [-8.9, 24.2],
    { white: PAINT, seed: 2900 }
  );

  b.use(PAINT);
  block(b, [-20.8, SOUTH], [-4.6, -4.2], [-9, 24.6]);
  block(b, [-20.8, SOUTH], [-1.4, -1], [-9, 24.6]);
  b.use(ROOF);
  deck(b, [-20.45, SOUTH], [-7.5, 0.8], 24.3);
}

function roof(b: ModelBuilder) {
  b.use(ROOF);
  deck(b, [SOUTH + 0.4, NORTH - 0.4], [WEST + 0.4, EAST - 0.4], 26);

  b.use(PLANT);
  block(b, [3.9, 22], [-5.65, -0.25], [26, 29.65]);
  b.use(DARK);

  for (const u of [6, 11, 16])
    block(b, [u, u + 3.2], [-5.72, -5.5], [26.6, 28.6]);

  // Ducts and flues, thick over the southern half: rows of them off one along
  // the middle.
  b.use(STEEL);

  for (let i = 0; i < 9; i++) {
    const v = -9.8 + i * 1.5;
    const long = 2.4 + 3.6 * roll(i * 7 + 1);
    const high = 26.5 + 0.5 * roll(i * 5 + 2);
    block(b, [-9 - long, -9], [v, v + 0.5], [high, high + 0.7]);

    if (i % 3 !== 1)
      block(b, [-9, -7.6 + long], [v + 0.3, v + 0.75], [26.4, 27]);
  }

  block(b, [-9.5, -8.6], [-10, 3.4], [26.6, 27.7]);
  block(b, [-4, -1.4], [-9.8, -7.2], [26, 27.6]);
  block(b, [-1.8, 1.2], [0.8, 3.4], [26, 28]);

  // One big duct goes round in a loop.
  block(b, [2.4, 9.4], [2.4, 3.3], [26.3, 27.5]);
  block(b, [1.2, 2.5], [-3, 3.3], [26.3, 27.5]);
  block(b, [9.3, 10.2], [2.4, 6.6], [26.2, 27.3]);
  block(b, [15, 18.6], [-9.6, -7.4], [26, 27.9]);
  block(b, [19.6, 21.2], [-9.4, -7.6], [26, 28.2]);
  b.sides = 6;

  for (const [u, v] of [
    [-13, -10.2],
    [-10.6, -10.2],
    [-8.2, -10.2],
    [-13, 4],
    [-10.6, 4],
    [-8.2, 4],
    [-5.8, 4],
    [-14.6, -6],
    [-14.6, -3.4],
    [-14.6, -0.8],
  ])
    b.cylinder(at(u, v, 26), at(u, v, 28.6), 0.22);

  // Pipes and ducts come down the west side from them, over the piers.
  for (const [middle, wide, tone] of [
    [4.5, 0.2, 0xa8a8a8],
    [-1.95, 0.2, 0xa0a0a0],
    [-8.2, 0.16, 0x626262],
  ])
    for (const k of [-1, 0, 1]) {
      const u = middle + k * wide * 2.4;
      b.use(tone);
      b.cylinder(at(u, WEST - 0.5, 11), at(u, WEST - 0.5, 27.3), wide);
    }

  b.sides = 8;
}

/** What joins it to the MacDiarmid Building, open at the foot. */
function link(b: ModelBuilder) {
  const [near, far]: Span = [NORTH, 28.4];
  const [west, east]: Span = [-12, 6];
  const [low, high]: Span = [8.65, 19.75];

  const walls = [
    side(b, [near, east], [far, east]),
    side(b, [far, west], [near, west]),
  ];

  walls.forEach((wall, k) => {
    const whole: Span = [0, wall.length];
    b.use(PALE);
    bar(wall, whole, [17.5, high], 0, -0.4);

    for (const [i, y] of [14.85, 11.15].entries()) {
      panes(wall, { u: whole, y: [y, y + 1.55] }, -0.1, {
        rooms: 2,
        frames: 3,
        lit: 0.6,
        seed: 3000 + i + k * 5,
      });

      b.use(MIST);
      patch(wall, whole, [y + 1.55, y + 2.7], -0.04);
      b.use(PALE);
      bar(wall, whole, [y + 1.45, y + 1.65], 0.25);
      bar(wall, whole, [y - 0.25, y], 0.25);
    }

    b.use(MIST);
    patch(wall, whole, [12.7, 14.85], -0.05);
    patch(wall, whole, [low, 11.15], -0.05);
  });

  b.use(PALE);
  block(b, [far - 0.4, far], [west - 0.05, east + 0.15], [4, high]);
  b.use(NIGHT);
  deck(b, [near, far], [west, east], low, false);

  // The wall under it, back from the car park.
  const back = side(b, [near, 1], [far, 1]);
  b.use(NIGHT);
  patch(back, [0, back.length], [2.5, low], 0);
  b.use(0x989898);
  deck(b, [near, far], [west, east], high - 0.2);
}

/** The low wing on the service road, and its brick lift tower. */
function wing(b: ModelBuilder) {
  const [south, north]: Span = [-3.1, 31.4];
  const [west, east]: Span = [-39.6, -14.9];
  const front = side(b, [north, west], [south, west]);

  bays(front, {
    piers: [28.7, 22.07, 15.4, 11.45, 4.8, -1.86].map((u) => north - u),
    sills: [10.5, 6.78, 3.06],
    fascia: [12.95, 15.7],
    foot: -2.6,
    pier: AGGREGATE,
    white: 0xb8b8b8,
    skip: [2],
    seed: 3100,
  });

  b.use(PLINTH);
  bar(front, [0, front.length], [-3.4, 3.1], -0.7, -1);

  panes(front, { u: [0.5, front.length - 0.5], y: [0.2, 2.5] }, -0.65, {
    rooms: 9,
    frames: 17,
    seed: 3200,
  });

  b.use(BRICK);
  block(b, [10.7, 16.4], [-46, west + 0.6], [-3.4, 14.8]);
  b.use(0xb8b8b8);
  block(b, [10.65, 16.45], [-46.05, west + 0.6], [14.8, 16.6]);
  b.use(PALE);
  deck(b, [10.9, 16.2], [-45.8, west], 16.63);

  // The low way in beside it.
  b.use(NIGHT);
  block(b, [22.9, 26.4], [-52.2, west], [-2.5, 6.9]);
  b.use(0xb8b8b8);
  block(b, [22.7, 26.6], [-52.4, west], [6.9, 7.6]);

  panes(
    side(b, [26.4, -52.25], [22.9, -52.25]),
    { u: [0.3, 3.2], y: [-1, 6] },
    0,
    { frames: 2, rails: [2.4], lit: 1, glow: 0x60, seed: 3300 }
  );

  const over = side(b, [south, west], [south, east]);
  const back = side(b, [south, east], [north, east]);
  const end = side(b, [north, east], [north, west]);

  for (const wall of [over, back, end]) {
    b.use(PLINTH);
    patch(wall, [0, wall.length], [-3, 15], 0);
    b.use(0xb8b8b8);
    wall.block([0, wall.length], [13.4, 15.7], 0.14, -0.5);
  }

  panes(over, { u: [1, over.length - 1], y: [11.7, 13.2] }, 0.05, {
    rooms: 7,
    frames: 13,
    seed: 3400,
  });

  crossRoof(b, {
    u: [south, north],
    v: [west, east],
    ridge: [-29.4, -24.2],
    bays: [28, 21.6, 15, 8.4, 1.8],
    heights: [14.3, 15.2, 15.5],
  });

  b.use(0x4a4a4a);
  block(b, [11.4, 15.8], [-29.4, -25], [15.2, 17.5]);
}

/** The south-west wing: a curve of dark cladding on columns. */
function curved(b: ModelBuilder) {
  const edge: Place[] = [
    [-37.4, -13.1],
    [-39.2, -9.3],
    [-43.4, -0.4],
    [-44.1, 3.1],
    [-42.9, 6.6],
    [-40.4, 8.6],
    [-36.9, 9.6],
    [-31.9, 10.1],
    [-27.9, 11.1],
    [-21.6, 13.6],
    [-15.9, 16.1],
  ];

  const inside: Place[] = [
    CAMPUS.place(SOUTH, WEST),
    CAMPUS.place(-3.1, -14.9),
  ];

  const middle: Place = [-29, 1];
  const ring = [...edge, ...inside];

  const spread = (y: number, up: boolean) =>
    ring.forEach((p, i) =>
      flat(b, [middle, p, ring[(i + 1) % ring.length]], y, up)
    );

  edge.slice(1).forEach((to, i) => {
    const wall = new Elevation(b, edge[i], to);
    const whole: Span = [0, wall.length];
    const frames = Math.max(1, Math.round(wall.length / 1.25) - 1);

    // Bluish glass in a white frame by the wing, and at the far end.
    if (i === 0 || i === edge.length - 2) {
      panes(wall, { u: whole, y: [5.6, 11.2] }, 0, {
        frames: Math.min(frames, 3),
        rails: [7.4, 8.4, 9.8],
        frame: 0xb0b0b0,
        tones: [0x48, 0x4e],
        lit: 0.8,
        glow: 0x70,
        seed: 3500 + i,
      });

      b.use(0xb8b8b8);
      bar(wall, whole, [11.1, 11.4], 0.1, -0.3);
    } else {
      b.use(NIGHT);
      bar(wall, whole, [8.3, 11.3], 0.06, -0.3);

      panes(wall, { u: whole, y: [6.6, 8.3] }, -0.2, {
        frames,
        lit: 0.5,
        seed: 3500 + i,
      });

      // The rails outside the windows.
      b.use(0xa0a0a0);

      for (const y of [6.9, 7.4, 7.9]) patch(wall, whole, [y, y + 0.09], 0.05);

      for (let k = 0; k <= frames; k++)
        patch(
          wall,
          around((wall.length * k) / (frames + 1), 0.04),
          [6.6, 8.3],
          0.04
        );
    }

    b.use(NIGHT);
    bar(wall, whole, [5.1, 6.6], 0.06, -0.3);
  });

  b.use(PALE);
  b.sides = 10;

  for (const [x, z] of [
    [-37.9, -10.6],
    [-41.1, -3.8],
    [-42.8, 3.4],
    [-38.4, 8.3],
    [-31, 9.6],
    [-23.6, 12],
  ])
    b.cylinder([x, -8, z], [x, 5.1, z], 0.42);

  b.sides = 8;
  b.use(0x5a5a5a);
  spread(5.1, false);
  b.use(0xa4a4a4);
  spread(10.6, true);

  const back: Place[] = [
    [-32.4, -10.9],
    [-36, -2],
    [-34.6, 2.4],
    [-27.6, 4.2],
    [-17.4, 9.4],
  ];

  back.slice(1).forEach((to, i) => {
    const wall = new Elevation(b, back[i], to);
    b.use(0x5a5a5a);
    patch(wall, [0, wall.length], [-9, 5.1], 0);
    b.use(PANEL);
    patch(wall, around(wall.length / 2, 1.3), [-4, 0.2], 0.04);
    b.use(0xd0d0d0, 0x909090);
    patch(wall, around(wall.length / 2, 0.7), [3.9, 4.05], 0.05);
  });

  // On its roof: a square plant room, and a roof light.
  const box: Place[] = [
    [-26.4, 4.3],
    [-20.8, 6.8],
    [-23.4, 12.2],
    [-28.9, 9.6],
  ];

  b.use(0x5c5c5c);
  b.loft([10.6, 14].map((y) => box.map(([x, z]): Vec => [x, y, z])));
  b.use(0x808080);

  b.loft(
    [14, 14.15].map((y) => box.map(([x, z]): Vec => [x, y, z])),
    { caps: true }
  );

  b.use(0x5a5a5a, 0x303030);
  const light = side(b, [-8.8, -33.6], [-14, -33.6]);
  light.block([0, light.length], [10.6, 11.1], 0.6, -0.6);
}

/** The covered bridge over the road to Te Toki a Rata. */
function bridge(b: ModelBuilder) {
  const [low, high]: Span = [4.2, 8.7];
  const [west, east]: Span = [-54.8, -32.5];
  const [north, south]: Span = [-25.4, -22.1];

  const walls = [
    new Elevation(b, [west, south], [east, south]),
    new Elevation(b, [east, north], [west, north]),
  ];

  walls.forEach((wall, k) => {
    const whole: Span = [0, wall.length];
    b.use(NIGHT);
    patch(wall, whole, [low, 5.5], 0);
    patch(wall, whole, [7.9, high], 0);

    panes(wall, { u: whole, y: [5.5, 7.9] }, -0.06, {
      rooms: 4,
      frames: 13,
      lit: 1,
      glow: 0x50,
      seed: 3700 + k,
    });

    b.use(0x5a5a5a);
    bar(wall, whole, [low - 0.05, low + 0.3], 0.1, 0);
    bar(wall, whole, [high - 0.2, high + 0.1], 0.1, -0.2);
  });

  const deckAt = (y: number, up: boolean) =>
    sheet(
      b,
      [
        [west, y, north],
        [east, y, north],
        [east, y, south],
        [west, y, south],
      ],
      up
    );

  b.use(0x5c5c5c);
  deckAt(low - 0.05, false);
  b.use(0x9c9c9c);
  deckAt(high, true);
}

export const labyBuilding: Civic = {
  id: "laby-building",
  name: "Laby Building",
  osm: 26127574,
  site: [1748037.7, 5427428.8, 100.3],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [32, 9],
        [-26, 9],
        [-26, -41],
        [-5.4, -41],
        [-5.4, -66],
        [1.6, -66],
        [1.6, -53.5],
        [32, -53.5],
      ]),
      high: 40,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    tower(b);
    roof(b);
    link(b);
    wing(b);
    curved(b);
    bridge(b);

    return { solid: b.build() };
  },
};

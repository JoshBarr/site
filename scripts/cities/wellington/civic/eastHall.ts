import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CONCRETE,
  CREAM,
  DARK,
  flue,
  FRAME,
  front,
  GREY,
  lamp,
  type Light,
  lightsAt,
  railing,
  roof,
} from "./eastParts";
import { Elevation, type Span } from "./elevation";
import { barred } from "./girlsCollege";
import { bar, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington East Girls' College's hall, with what's joined to its east end:
// the two storeys of the Service Block, the staff room up the bank behind it,
// and the glazed link of 2019 that runs from there to the main building.
//
// From the builder's photos from the air of 2016 and 2017, the council's
// oblique photos of 2022, and the 2025 aerial photo, which has the awnings,
// the pale boxes along the back and the link's roofs. Heights are from the
// council's lidar. The link's front is from Andy Spain's photo of the yard:
// what's etched on its glass is left out.
//
// Guessed: the doors in the shade under the verandah, the staff room's side to
// the bank, and what's under the link where it goes over the drop.

const { at, place, side, block, outline } = axes(73.7);

const FOOT = -1.2;
const LIGHT = { paint: 0x9a9a9a, seam: 0xa2a2a2, edge: 0x868686 };
const SHADE = { paint: 0x5e5e5e, seam: 0x6a6a6a };
const TRIM = 0xc6c6c6;
const PLINTH = 0x7c7c7c;
const LINK = 0x626262;

type Corner = readonly [u: number, v: number, y: number];

const corners = (...points: Corner[]): Vec[] =>
  points.map(([u, v, y]) => at(u, v, y));

/** The hall itself, under one long pale roof. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const [west, east] = [-18.5, 13];
  const [north, ridge, south] = [-7.2, -0.3, 6.3];

  const back = side(b, [west, south], [east, south]);

  const tall = (u: Span): Light => ({ u, y: [2.35, 4.65], across: 4, up: 4 });

  const lights: Light[] = [
    tall([9.6, 11.2]),
    tall([12.7, 14.4]),
    { u: [16.1, 17.7], y: [3.2, 4.65], across: 4, up: 2 },
    { u: [16.1, 17.7], y: [0, 3], across: 2, up: 1, tone: 0x5a5a5a },
    tall([19.5, 21.2]),
    tall([22.7, 24.4]),
    { u: [25.8, 27.5], y: [3.2, 4.65], across: 4, up: 2 },
    { u: [25.8, 27.5], y: [0, 3], across: 2, up: 1, tone: 0x5a5a5a },
  ];

  front(back, glass, [6, back.length], [FOOT, 5.1], CREAM, lights);
  b.use(PLINTH);

  for (const span of [
    [6, 16],
    [17.8, 25.7],
    [27.6, 31.5],
  ] as const)
    patch(back, span, [FOOT, 1.6], 0.012);

  b.use(TRIM);

  for (const { u, y } of lights) {
    if (y[0] < 1) continue;

    back.surround({ u, y }, 0.09, 0.05);
    const middle = (u[0] + u[1]) / 2;
    back.block([middle - 0.09, middle + 0.09], y, 0, -0.12);
  }

  for (const u of [8.7, 11.95, 15.2, 18.5, 21.95, 25.1, 28.3])
    back.block([u - 0.1, u + 0.1], [FOOT, 4.9], 0.08, 0, "upright");

  // The yard's side: windows in pairs over the verandah's roof.
  const yard = side(b, [east, north], [west, north]);
  front(
    yard,
    glass,
    [0, yard.length],
    [3, 4.85],
    CREAM,
    [-9, 1, 4.4, 7.7, 11, 14.3, 17.6].flatMap((off) =>
      [0, 0.85].map((more): Light => ({
        u: [9.4 + off + more, 10.1 + off + more],
        y: [3.85, 4.45],
        across: 2,
        up: 1,
      }))
    )
  );

  for (const [u, from, to] of [
    [west, north, south],
    [east, south, north],
  ]) {
    const end = side(b, [u, from], [u, to]);
    const middle = Math.abs(ridge - from);
    b.use(CREAM);
    sheet(
      end,
      [
        [0, FOOT],
        [end.length, FOOT],
        [end.length, to === north ? 4.8 : 5.1],
        [middle, 8],
        [0, from === north ? 4.8 : 5.1],
      ],
      0
    );
    b.use(TRIM);
    end.band(
      [
        [-0.4, from === north ? 4.55 : 4.85],
        [middle, 7.85],
        [end.length + 0.4, to === north ? 4.55 : 4.85],
      ],
      0.24,
      0.22
    );
  }

  roof(
    b,
    corners(
      [east + 0.2, north - 0.45, 4.75],
      [west - 0.25, north - 0.45, 4.75],
      [west - 0.25, ridge, 8.15],
      [east + 0.2, ridge, 8.15]
    ),
    LIGHT
  );
  roof(
    b,
    corners(
      [west - 0.25, south + 0.45, 5.05],
      [east + 0.2, south + 0.45, 5.05],
      [east + 0.2, ridge, 8.15],
      [west - 0.25, ridge, 8.15]
    ),
    LIGHT
  );
  b.use(0xb4b4b4);
  back.block([-0.2, 31.7], [4.88, 5.04], 0.5, 0.36);

  // The dark end past the stage.
  const [far, eave] = [15.8, 4.95];

  for (const [from, to] of [
    [
      [east, south],
      [far, south],
    ],
    [
      [far, north],
      [east, north],
    ],
  ] as const) {
    const wall = side(b, from, to);
    front(wall, glass, [0, wall.length], [FOOT, eave], CREAM);
  }

  roof(
    b,
    corners(
      [far + 0.2, north - 0.3, eave],
      [east, north - 0.3, eave],
      [east, ridge, 6.9],
      [far + 0.2, ridge, 6.9]
    ),
    { ...SHADE, every: 0 }
  );
  roof(
    b,
    corners(
      [east, south + 0.3, eave],
      [far + 0.2, south + 0.3, eave],
      [far + 0.2, ridge, 6.9],
      [east, ridge, 6.9]
    ),
    { ...SHADE, every: 0 }
  );

  // The box by the drop, and the long pale ones that stand along the back.
  b.use(CREAM);
  block(b, [9.5, 12.7], [south, 8], [FOOT, 4]);
  b.use(0xb8b8b8);
  block(b, [9.4, 12.9], [south, 8.15], [4, 4.14]);

  for (const [l, r] of [
    [-11.1, -3.1],
    [-1.3, 6.6],
  ]) {
    b.use(0x9e9e9e);
    block(b, [l, r], [6.7, 7.8], [0.15, 1.3]);
    b.use(0x7a7a7a);
    block(b, [l - 0.04, r + 0.04], [6.66, 7.84], [1.3, 1.38]);
    b.use(0x6a6a6a);

    for (const t of [0.22, 0.78]) {
      const u = l + (r - l) * t;
      block(b, [u - 0.12, u + 0.12], [7.8, 7.95], [-0.1, 0.6]);
    }
  }
}

/** The verandah along the yard, and the awnings past it. */
function verandah(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [3.5, -7.2], [-18.5, -7.2]);

  front(wall, glass, [0, wall.length], [FOOT, 3.3], CREAM, [
    { u: [1.2, 2.8], y: [-0.5, 1.9], across: 2, up: 1, tone: 0x5a5a5a },
    ...lightsAt([4, 6.2, 8.4], 1.7, [0.7, 1.9], { across: 3, up: 2 }),
    { u: [11.4, 13], y: [-0.5, 1.9], across: 2, up: 1, tone: 0x5a5a5a },
  ]);
  roof(
    b,
    corners(
      [3.5, -9.75, 3],
      [-18.3, -9.75, 3],
      [-18.3, -7.2, 3.35],
      [3.5, -7.2, 3.35]
    ),
    { paint: 0x6e6e6e, seam: 0x7a7a7a }
  );

  for (const u of [0.7, -0.3, -2.6, -3.3, -5.7, -6.5]) {
    b.use(DARK);
    block(b, [u - 0.06, u + 0.06], [-9.55, -9.43], [FOOT, 2.9]);
  }

  // Past the corner of the West Block it's walled in.
  b.use(CREAM);
  block(b, [-18.4, -10], [-9.4, -9.2], [FOOT, 2.9]);
  lamp(wall, [2, 2.4]);

  // The canteen's wall, in the shade under its awning.
  const shop = side(b, [16.3, -9.5], [3.5, -9.5]);

  front(shop, glass, [0, shop.length], [FOOT, 4], CREAM, [
    { u: [0.6, 1.9], y: [-0.4, 1.9], across: 2, up: 1, tone: 0x5a5a5a },
    ...lightsAt([3, 4.7, 6.4], 1.2, [0.9, 2], { across: 2, up: 1 }),
    { u: [8.6, 10.6], y: [0.9, 2.4], across: 3, up: 1 },
    { u: [11.2, 12.3], y: [-0.4, 2.2], across: 1, up: 1, tone: 0x5a5a5a },
  ]);
  const flank = side(b, [3.5, -9.5], [3.5, -7.2]);
  front(flank, glass, [0, flank.length], [FOOT, 4], CREAM);
  roof(
    b,
    corners(
      [16.4, -9.6, 3.95],
      [3.4, -9.6, 3.95],
      [3.4, -7.2, 4.35],
      [16.4, -7.2, 4.35]
    ),
    { paint: 0x9e9e9e, seam: 0xa8a8a8 }
  );
  roof(
    b,
    corners(
      [24.5, -12.4, 2.6],
      [3.4, -12.4, 2.6],
      [3.4, -9.6, 3.75],
      [24.5, -9.6, 3.75]
    ),
    { ...LIGHT, paint: 0xa6a6a6, thick: 0.1 }
  );
  roof(
    b,
    corners(
      [24.5, -9.6, 3.75],
      [16.4, -9.6, 3.75],
      [16.4, -6.6, 4.3],
      [24.5, -6.6, 4.3]
    ),
    { ...LIGHT, paint: 0xa6a6a6, thick: 0.1 }
  );
  b.use(0x8a8a8a);

  for (const u of [3.8, 8, 12.2, 16.4, 20.5, 24.2])
    block(b, [u - 0.06, u + 0.06], [-12.2, -12.08], [FOOT, 2.6]);

  for (const u of [6, 14.3, 20.5]) lamp(shop, [16.3 - u, 2.55]);
}

/** The foyer across the west end: a gable of its own, and a pergola. */
function foyer(b: ModelBuilder, glass: PaneBuilder) {
  const [north, ridge, south] = [-5.5, -0.3, 2.8];
  const inside = -18.4;
  /** Its end isn't square to the rest, but lies along the drive. */
  const end = (v: number) => -24.1 - ((v + 5.4) * 3.1) / 14.1;

  const wall = new Elevation(b, place(end(north), north), place(end(8.7), 8.7));

  const slant = wall.length / (8.7 - north);
  const m = (v: number) => (v - north) * slant;

  const pairs = [-5.2, -4.2, -2.85, -1.8, -0.8, 0.25, 1.3].map((v): Light => ({
    u: [m(v), m(v + 0.66)],
    y: [1.8, 3.1],
    across: 1,
    up: 2,
  }));

  front(wall, glass, [0, m(south)], [FOOT, 4], CREAM, pairs);
  sheet(
    wall,
    [
      [0, 4],
      [m(south), 4],
      [m(south), 5.2],
      [m(ridge), 6.5],
    ],
    0
  );
  front(
    wall,
    glass,
    [m(south), wall.length],
    [FOOT, 3.35],
    CREAM,
    [4.9, 6.9].map((v) => ({
      u: [m(v), m(v) + 0.62],
      y: [2.1, 2.75],
      across: 1,
      up: 1,
    }))
  );
  b.use(PLINTH);
  patch(wall, [0, wall.length], [FOOT, 0.75], 0.012);
  b.use(TRIM);
  wall.band(
    [
      [-0.3, 3.75],
      [m(ridge), 6.42],
      [m(south) + 0.35, 5],
    ],
    0.26,
    0.3
  );
  roof(
    b,
    corners(
      [inside, north - 0.2, 4],
      [end(north) - 0.3, north - 0.2, 4],
      [end(ridge) - 0.3, ridge, 6.7],
      [inside, ridge, 6.7]
    ),
    LIGHT
  );
  roof(
    b,
    corners(
      [end(south) - 0.3, south + 0.3, 5.1],
      [inside, south + 0.3, 5.1],
      [inside, ridge, 6.7],
      [end(ridge) - 0.3, ridge, 6.7]
    ),
    LIGHT
  );
  const flank = side(b, [end(south), south], [inside, south]);
  front(flank, glass, [0, flank.length], [3, 5.2], CREAM);

  // Its low part to the south, half of it under pale iron.
  const back = side(b, [end(8.7), 8.7], [-12.5, 8.7]);
  front(back, glass, [0, back.length], [FOOT, 3.35], CREAM);
  const turn = side(b, [-12.5, 8.7], [-12.5, 6.3]);
  front(turn, glass, [0, turn.length], [FOOT, 3.35], CREAM);
  b.use(CONCRETE);
  b.polygon(
    at(-25, 5, -20),
    corners(
      [end(south), south, 3.36],
      [-23.3, south, 3.36],
      [-23.3, 8.7, 3.36],
      [end(8.7), 8.7, 3.36]
    )
  );
  roof(
    b,
    corners(
      [-23.4, 8.9, 3.4],
      [-12.3, 8.9, 3.4],
      [-12.3, south, 3.6],
      [-23.4, south, 3.6]
    ),
    LIGHT
  );

  // The corner by the yard, with three tall windows, and the way in beside it.
  const [near, out] = [-20.6, -9.2];
  const corner = side(b, [near, out], [near, north]);
  front(corner, glass, [0, corner.length], [FOOT, 3.6], CREAM, [
    { u: [0.3, 1.2], y: [0.4, 2.7], across: 1, up: 2 },
    { u: [1.4, 2.3], y: [0.4, 2.7], across: 1, up: 2 },
  ]);
  const face = side(b, [inside, out], [near, out]);
  front(face, glass, [0, face.length], [FOOT, 3.6], CREAM, [
    { u: [0.9, 1.8], y: [0.4, 2.7], across: 1, up: 2 },
  ]);
  roof(
    b,
    corners(
      [inside, out - 0.3, 3.6],
      [near - 0.3, out - 0.3, 3.6],
      [near - 0.3, north, 4.1],
      [inside, north, 4.5]
    ),
    LIGHT
  );
  const entry = side(b, [near, north], [end(north), north]);
  front(entry, glass, [0, entry.length], [FOOT, 4], CREAM, [
    { u: [0.7, 2.7], y: [-0.4, 2.1], across: 2, up: 1, tone: 0x5a5a5a },
  ]);
  lamp(entry, [1.7, 2.45]);
  b.use(TRIM);

  for (let i = 0; i < 5; i++) {
    const u = -23.9 + i * 0.8;

    b.loft(
      [-8.2, north].map((v) => {
        const y = 3.55 + (v + 8.2) * 0.16;

        return corners(
          [u, v, y],
          [u + 0.1, v, y],
          [u + 0.1, v, y + 0.22],
          [u, v, y + 0.22]
        );
      })
    );
  }

  block(b, [-24.1, near], [-8.35, -8.2], [3.5, 3.8]);
  block(b, [-24.1, -23.9], [-8.35, -8.15], [FOOT, 3.6]);
}

/** The Service Block: a cream gable of two storeys over the drop. */
function service(b: ModelBuilder, glass: PaneBuilder) {
  const [west, ridge, east] = [16.2, 20.6, 25.1];
  const [north, south] = [-6.6, 4.8];
  const [left, right, top] = [8.6, 7.9, 10.4];

  const drive = side(b, [west, north], [west, south]);
  const sash = { across: 1, up: 2 };
  front(drive, glass, [0, drive.length], [FOOT, left], CREAM, [
    { u: [0.7, 1.35], y: [7, 8.15], ...sash },
    { u: [1.55, 2.2], y: [7, 8.15], ...sash },
    { u: [2.9, 4.9], y: [7, 8.15], across: 3, up: 2 },
    { u: [8.4, 10.2], y: [7, 8.1], across: 2, up: 2 },
  ]);

  const bank = side(b, [east, south], [east, north]);
  front(bank, glass, [0, bank.length], [FOOT, right], CREAM, [
    { u: [1, 1.9], y: [5.6, 7.6], across: 1, up: 1, tone: 0x5a5a5a },
    { u: [4, 5.4], y: [6.3, 7.4], across: 2, up: 2 },
  ]);

  for (const [v, from, to] of [
    [south, west, east],
    [north, east, west],
  ]) {
    const end = side(b, [from, v], [to, v]);
    const middle = Math.abs(ridge - from);

    const lights: Light[] =
      v === south
        ? [
            { u: [5.7, 6.7], y: [7, 7.8], across: 2, up: 2 },
            { u: [0.9, 2.9], y: [2.7, 4.2], across: 3, up: 2 },
            { u: [3.5, 5.5], y: [2.7, 4.2], across: 3, up: 2 },
            { u: [6.1, 8.1], y: [2.7, 4.2], across: 3, up: 2 },
          ]
        : [
            { u: [1.1, 2.7], y: [5.6, 7.1], across: 2, up: 2 },
            { u: [3.7, 5.3], y: [5.6, 7.1], across: 2, up: 2 },
            { u: [6.3, 7.9], y: [5.6, 7.1], across: 2, up: 2 },
          ];

    front(end, glass, [0, end.length], [FOOT, right], CREAM, lights);
    sheet(
      end,
      [
        [0, right],
        [end.length, right],
        [end.length, to === east ? right : left],
        [middle, top],
        [0, from === east ? right : left],
      ],
      0
    );
    b.use(TRIM);
    end.band(
      [
        [-0.25, (from === east ? right : left) - 0.2],
        [middle, top - 0.08],
        [end.length + 0.25, (to === east ? right : left) - 0.2],
      ],
      0.22,
      0.2
    );

    if (v !== south) continue;

    b.use(PLINTH);
    end.block([0, end.length], [FOOT, 1.9], 0.06);
  }

  roof(
    b,
    corners(
      [west - 0.35, north - 0.3, left - 0.05],
      [west - 0.35, south + 0.35, left - 0.05],
      [ridge, south + 0.35, top + 0.12],
      [ridge, north - 0.3, top + 0.12]
    ),
    { paint: 0x666666, seam: 0x747474 }
  );
  roof(
    b,
    corners(
      [east + 0.3, south + 0.35, right - 0.05],
      [east + 0.3, north - 0.3, right - 0.05],
      [ridge, north - 0.3, top + 0.12],
      [ridge, south + 0.35, top + 0.12]
    ),
    SHADE
  );

  // The deck between it and the staff room, and the footbridge from there.
  b.use(CREAM);
  block(b, [east, 28.5], [-1, 3.6], [FOOT, 5.6]);
  b.use(CONCRETE);
  block(b, [east, 28.6], [-1, 3.8], [5.6, 5.8]);
  footbridge(b);
}

/** Over the drop from beside the Service Block to the path up the bank. */
function footbridge(b: ModelBuilder) {
  const [l, r] = [23.9, 25.3];

  const line = [
    [3.9, 7.1],
    [4.9, 7.2],
    [15.2, 9.3],
  ] as const;

  b.use(CONCRETE);
  b.loft(
    line.map(([v, y]) =>
      corners([l, v, y - 0.3], [r, v, y - 0.3], [r, v, y], [l, v, y])
    )
  );

  for (const u of [l + 0.05, r - 0.05])
    railing(
      b,
      line.slice(1).map(([v, y]) => at(u, v, y)),
      { paint: 0xa2a2a2, high: 1.1, every: 1.8 }
    );
  b.use(GREY);

  for (const v of [8, 11.6])
    for (const u of [l + 0.2, r - 0.2])
      block(b, [u - 0.08, u + 0.08], [v - 0.08, v + 0.08], [0.5, 7.7]);
}

/** Up the bank, where the scene's ground is a metre higher than in life. */
function staffRoom(b: ModelBuilder, glass: PaneBuilder) {
  const lift = 0.9;
  const [west, east] = [28.6, 38.6];
  const [north, south, far] = [-1, 8.2, 10.4];
  const eave = 11.6 + lift;
  const low = 10.9 + lift;
  const foot = 5;
  const step = 33.6;

  const drop = side(b, [west, north], [west, south]);
  front(drop, glass, [0, drop.length], [foot, eave], CREAM, [
    { u: [2.6, 3.6], y: [10 + lift, 11 + lift], across: 1, up: 1 },
    { u: [4.8, 5.8], y: [10 + lift, 11 + lift], across: 1, up: 1 },
  ]);

  const porch = side(b, [west, south], [step, south]);
  front(porch, glass, [0, porch.length], [foot, eave], CREAM, [
    {
      u: [2.9, 4.1],
      y: [7.8 + lift, 10.1 + lift],
      across: 1,
      up: 1,
      tone: 0x5a5a5a,
    },
    { u: [0.7, 1.9], y: [9 + lift, 10.2 + lift], across: 2, up: 1 },
  ]);
  lamp(porch, [3.5, 10.4 + lift]);

  const inner = side(b, [step, south], [step, far]);
  front(inner, glass, [0, inner.length], [foot, low], CREAM);
  const end = side(b, [step, far], [east, far]);
  front(end, glass, [0, end.length], [foot, low], CREAM, [
    { u: [1.6, 3.4], y: [9 + lift, 10.2 + lift], across: 3, up: 1 },
  ]);
  const bank = side(b, [east, far], [east, north]);
  front(
    bank,
    glass,
    [0, bank.length],
    [foot, low],
    CREAM,
    lightsAt([1.4, 4.6, 7.8], 1.9, [9 + lift, 10.2 + lift], {
      across: 3,
      up: 1,
    })
  );
  const back = side(b, [east, north], [west, north]);
  front(back, glass, [0, back.length], [foot, low], CREAM);

  // Two slopes meet along a ridge that's hipped at its south end.
  const [ridge, top] = [32.2, 13.5 + lift];
  const pale = { ...LIGHT, paint: 0xa4a4a4 };
  roof(
    b,
    corners(
      [west - 0.3, north - 0.2, eave],
      [west - 0.3, south + 0.3, eave],
      [ridge, 5, top],
      [ridge, north - 0.2, top]
    ),
    LIGHT
  );
  roof(
    b,
    corners(
      [west - 0.3, south + 0.3, eave],
      [step, south + 0.3, eave + 0.1],
      [ridge, 5, top]
    ),
    {
      ...LIGHT,
      every: 0,
    }
  );
  roof(
    b,
    corners(
      [east + 0.3, far + 0.3, low],
      [east + 0.3, north - 0.2, low],
      [ridge, north - 0.2, top],
      [ridge, 5, top],
      [step - 0.2, far + 0.3, eave]
    ),
    { ...pale, every: 0 }
  );

  for (const [u, v] of [
    [31.4, 2.4],
    [32.8, 2.4],
    [32.7, 4.9],
  ]) {
    const y = top - Math.abs(u - ridge) * 0.45;
    b.use(0xb4b4b4);
    block(b, [u - 0.5, u + 0.5], [v - 0.45, v + 0.45], [y - 0.4, y + 0.35]);
  }

  flue(b, at(30.2, 0.2, 13.4), 0.7, 0.12);
  flue(b, at(37, 7.4, 12.3), 0.8, 0.1);
}

/** The link of 2019: three floors of glass and dark panels over the yard. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const [west, step] = [24.6, 36];
  const [north, south] = [-24.7, -8.9];
  const top = 11.6;

  const yard = side(b, [west, north], [west, -6.6]);
  const face: Span = [0.35, 12.5];
  b.use(LINK);
  patch(yard, [0, yard.length], [FOOT, top], 0);

  for (const [low, high] of [
    [-0.45, 3.6],
    [4.6, 7.2],
    [8.55, 9.95],
  ])
    barred(
      yard,
      glass,
      { u: face, y: [low, high] },
      { across: 16, up: 1, v: 0.09, tone: 0x5a5a5a }
    );

  b.use(0x6e6e6e);

  for (const [low, high] of [
    [3.6, 4.6],
    [7.2, 8.55],
    [9.95, 10.5],
  ])
    bar(yard, face, [low, high], 0.1);

  b.use(0x686868);
  bar(yard, [-0.1, 13], [10.5, top], 0.16, -0.3);
  b.use(DARK);

  for (let i = 0; i <= 16; i++) {
    const u = face[0] + ((face[1] - face[0]) * i) / 16;
    yard.block([u - 0.03, u + 0.03], [FOOT, 10.5], 0.17, 0.1, "upright");
  }

  const doors = side(b, [west, north], [west, -6.6]);
  b.use(0x6a6a6a);

  for (const u of [7.3, 9.05])
    doors.surround({ u: [u, u + 1.4], y: [FOOT, 2] }, 0.08, 0.15, 0.1);

  // Behind, where it stands over the drive to the East Wing.
  const back = side(b, [step, south], [step - 0.3, -17.5]);
  front(back, glass, [0, back.length], [FOOT, 10.8], LINK, [
    { u: [1, 4.2], y: [7.9, 9.8], across: 4, up: 1, tone: 0x5a5a5a },
    { u: [5, 7.6], y: [7.9, 9.8], across: 3, up: 1, tone: 0x5a5a5a },
    { u: [1, 4.2], y: [4.2, 6], across: 4, up: 1, tone: 0x5a5a5a },
  ]);
  const nose = new Elevation(b, place(step - 0.3, -17.5), place(west, north));
  front(nose, glass, [0, nose.length], [FOOT, 10.8], LINK);
  roof(
    b,
    corners(
      [west, north, top - 0.1],
      [west, south, top - 0.1],
      [step + 0.2, south, 10.8],
      [step + 0.2, -17.4, 10.8]
    ),
    SHADE
  );

  // The dark part on the bank's side of it, with a higher box on its roof.
  const [l, r] = [26.4, 40.8];
  const bank = side(b, [r, -1], [r, south]);
  front(bank, glass, [0, bank.length], [FOOT, 11.7], 0x6a6a6a, [
    { u: [1.4, 3.4], y: [9.1, 10.9], across: 2, up: 1, tone: 0x5a5a5a },
  ]);
  const over = side(b, [r, south], [step, south]);
  front(over, glass, [0, over.length], [FOOT, 11.8], LINK, [
    { u: [1.2, 3.6], y: [8.4, 10.6], across: 3, up: 1, tone: 0x5a5a5a },
  ]);
  const front2 = side(b, [l, -1], [r, -1]);
  front(front2, glass, [0, front2.length], [FOOT, 11.7], LINK);
  const near = side(b, [l, -6.6], [l, -1]);
  front(near, glass, [0, near.length], [FOOT, 11.8], LINK, [
    { u: [1.6, 4], y: [6.2, 8.4], across: 3, up: 1, tone: 0x5a5a5a },
  ]);
  roof(
    b,
    corners(
      [l - 0.2, -0.8, 11.8],
      [r + 0.2, -0.8, 11.8],
      [r + 0.2, south, 12.15],
      [l - 0.2, south, 12.15]
    ),
    { ...SHADE, thick: 0.35 }
  );
  b.use(LINK);
  block(b, [27.2, 30.6], [-6, -0.9], [11.6, 13.2]);
  roof(
    b,
    corners(
      [27, -0.7, 13.2],
      [30.8, -0.7, 13.2],
      [30.8, -6.2, 13.45],
      [27, -6.2, 13.45]
    ),
    SHADE
  );
  b.use(0xb0b0b0);
  block(b, [26.6, 36], [-10.6, -9.1], [11.2, 11.75]);

  // A guard rail round the hatch, and vents.
  railing(
    b,
    corners([26.8, -7.2, 12.1], [29.4, -7.2, 12.1], [29.4, -6.2, 12.1]),
    { every: 1.3 }
  );

  for (const [u, v] of [
    [33.8, -6.3],
    [40, -6.2],
    [27.9, -11.7],
  ])
    flue(b, at(u, v, 11.6), 0.5, 0.14);

  b.use(FRAME);
  yard.block([12.7, 12.8], [FOOT, 10.4], 0.14, 0, "upright");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  hall(b, glass);
  verandah(b, glass);
  foyer(b, glass);
  service(b, glass);
  staffRoom(b, glass);
  link(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const eastHall: Civic = {
  id: "east-hall",
  name: "Wellington East Girls’ College, Hall",
  osm: 645159027,
  site: [1749455.5, 5426083.5, 50.9],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-28.2, 9.2],
        [-25, -5.5],
        [-25, -9.45],
        [-7.6, -9.45],
        [-7.6, -10],
        [3, -10],
        [3, -13],
        [23.8, -13],
        [23.8, -26.6],
        [25, -26.6],
        [33.8, -20],
        [37.4, -17.2],
        [37.4, -10],
        [42.8, -10],
        [42.8, 11.2],
        [28, 11.2],
        [28, 16.5],
        [23, 16.5],
        [23, 7],
        [13.6, 7],
        [13.6, 9.2],
      ]),
      high: 22,
      dark: true,
    },
  ],
  create,
};

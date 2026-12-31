import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { cooler, ribbon, spar } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Civic } from "./types";

// Massey University's Block 1: two storeys, nine bays long, with its white
// beams on show over the roof and down the walls. The council's block has the
// beams, the plant on the roof and the parts that stand out from the walls. The
// frame, the ribbed panels in it, the sunshades along the side over the car
// park and the glass roofs at the end are off the council's own aerial photos of
// 2022 and 2025.
//
// Nobody's put a photo from the ground where it can be used, so what's under
// the sunshades is a guess, and so is which windows are lit.

const WHITE = 0xb8b8b8;
const PALE = 0x9c9c9c;
const RIBBED = 0x6c6c6c;
const RIB = 0x585858;
const DARK = 0x424242;
const MESH = 0x848484;

/** From one beam to the next, and where the first bay starts. */
const BAY = 7.69;

/** Panels of ribbed metal, with a line for every other rib. */
function ribbed(wall: Elevation, [l, r]: Span, y: Span) {
  const { b } = wall;
  b.use(RIBBED);
  patch(wall, [l, r], y, 0.03);
  b.use(RIB);
  wall.row([l + 0.2, r - 0.2], y, 0.045, 0.62, 0.1);
}

/** Four long blades that lean out over the upper windows. */
function sunshade(wall: Elevation, [l, r]: Span, blades = 4) {
  const { b } = wall;

  for (let i = 0; i < blades; i++) {
    const y = 7.42 - i * 0.74;
    b.use(WHITE);
    wall.moulding(
      [l, r],
      [
        [0.92, y],
        [0.95, y + 0.06],
        [0.5, y + 0.6],
      ],
      false
    );
    b.use(0x5a5a5a);
    wall.face(
      [
        [l, y, 0.9],
        [r, y, 0.9],
        [r, y + 0.56, 0.45],
        [l, y + 0.56, 0.45],
      ],
      [0, -1, -1]
    );
  }
}

function carPark(b: ModelBuilder) {
  const wall = new Elevation(b, [25.18, -8.82], [-38.3, -36.8]);
  const bay = (i: number): Span => [i * BAY - 0.02, i * BAY + 7.2];

  for (let i = 0; i < 9; i++) {
    const [l, r] = bay(i);

    if (i !== 6 && i !== 7)
      ribbon(wall, [l + 0.2, r], [5, 7.9], { rooms: 2, panes: 6 });

    if (i === 1) sunshade(wall, [l + 5, r]);
    else if (i === 5) sunshade(wall, [l + 0.1, r], 2);
    else if (i < 6 || i === 8) sunshade(wall, [l + 0.1, r]);

    b.use(PALE);
    bar(wall, [l, r], [4.72, 4.95], 0.16);
    bar(wall, [l, r], [7.95, 8.24], 0.2);

    if (i !== 7) ribbed(wall, [l + 0.1, r], [-0.2, 4.7]);

    if (i < 6 && i !== 1)
      ribbon(wall, [l + 1, l + 3], [1.5, 2.9], { rooms: 1, panes: 2 });
  }

  // The beams come down the wall between the bays.
  b.use(WHITE);

  for (let i = 0; i <= 9; i++)
    wall.block(
      around(Math.min(i * BAY - 0.25, wall.length - 0.2), 0.2),
      [-0.3, 9.85],
      1.05,
      0,
      "all"
    );

  // Doors.
  b.use(DARK);

  for (const [i, u, wide] of [
    [2, 5, 1.8],
    [3, 4.6, 1.8],
    [4, 3.6, 3],
  ]) {
    const [l] = bay(i);
    patch(wall, [l + u, l + u + wide], [-0.1, 3], 0.07);
  }

  // A stair behind mesh, and next to it a wide door with a white band over it.
  const [l] = bay(6);
  b.use(MESH);
  wall.block([l + 1.4, l + 7], [-0.3, 9.7], 1.1, 0);
  b.use(0x747474);

  for (let i = 0; i < 4; i++) {
    const [low, high] = [0.6 + i * 2.2, 2.8 + i * 2.2];

    const line: Span[] = [
      [l + 1.8, i % 2 ? high : low],
      [l + 6.6, i % 2 ? low : high],
    ];

    wall.band(line, 0.24, 1.14, 1.1);
  }

  const [next, end] = bay(7);
  b.use(WHITE);
  bar(wall, [next, end], [6.3, 7.95], 0.3);
  ribbon(wall, [next + 0.1, end], [4.95, 6.3], { rooms: 2, panes: 6 });
  b.use(RIBBED);
  patch(wall, [next, end], [-0.2, 4.7], 0.03);
  b.use(PALE);
  bar(wall, [next + 0.3, next + 6.2], [2.85, 3.1], 0.3);
  b.use(0x8a8a8a);

  for (let y = 0; y < 2.8; y += 0.36)
    patch(wall, [next + 0.4, next + 6.1], [y, y + 0.3], 0.06);
}

/** The frame both ends have: a deep beam, a post by each corner, and a lower beam. */
function frame(wall: Elevation, top: Span, inner: [Span, Span]) {
  const { b } = wall;
  const long = wall.length;
  b.use(WHITE);
  bar(wall, [0, long], top, 0.24);

  for (const u of [0.85, long - 0.85])
    wall.block(around(u, 0.5), [-0.4, top[0]], 0.24, 0, "upright");

  for (const [l, r] of inner) {
    ribbed(wall, [l, r], [4.75, top[0]]);
    b.use(WHITE);
    bar(wall, [l, r], [3.8, 4.75], 0.22);
  }
}

function frontDoor(b: ModelBuilder) {
  const wall = new Elevation(b, [11.6, 22.24], [25.72, -9.32]);
  frame(
    wall,
    [8.6, 9.92],
    [
      [1.35, 9.2],
      [25.3, 33.2],
    ]
  );

  for (const u of [9.45, 17.25, 25.05]) {
    b.use(WHITE);
    wall.block(around(u, 0.22), [6.3, 9.95], 1, 0);
  }

  for (const [l, r] of [
    [9.7, 17],
    [17.5, 24.8],
  ]) {
    b.use(DARK);
    patch(wall, [l, r], [6, 8.6], 0.03);
    b.use(WHITE);
    bar(wall, [l, r], [7.3, 8.1], 0.4);

    for (const y of [6.95, 6.6, 6.25]) bar(wall, [l, r], [y, y + 0.12], 0.35);
  }

  ribbon(wall, [1.5, 6], [2.2, 3.6], { rooms: 1, panes: 4 });
  b.use(RIBBED);
  patch(wall, [28.4, 33.2], [-0.3, 3.8], 0.03);
  b.use(DARK);
  patch(wall, [29.3, 30.3], [-0.2, 2.6], 0.05);

  // The low part in front, under two long roofs of glass.
  const low = new Elevation(b, [20.63, 19.6], [27.82, 3.62]);
  b.use(0x5a5a5a);
  patch(low, [0, 17.4], [-0.4, 1.9], 0.03);
  b.use(PALE);
  low.moulding(
    [-0.05, 17.45],
    [
      [0, 1.85],
      [0.3, 1.85],
      [0.12, 4.42],
      [0, 4.42],
    ]
  );
  b.use(0x7c7c7c);

  for (let u = 0.8; u < 17; u += 0.85)
    low.face(
      [
        [u, 1.95, 0.31],
        [u + 0.14, 1.95, 0.31],
        [u + 0.14, 4.3, 0.145],
        [u, 4.3, 0.145],
      ],
      [0, 0, 1]
    );

  for (const [p, q] of [
    [
      [-5.27, 4.16],
      [-3.87, 6.46],
    ],
    [
      [-2.77, 4.22],
      [-3.87, 6.46],
    ],
    [
      [-2.72, 4.36],
      [-1.57, 6.46],
    ],
    [
      [-0.52, 4.36],
      [-1.57, 6.46],
    ],
  ]) {
    const side = p[0] < q[0] ? -1 : 1;
    b.use(0x3e3e3e, 0x2c2c2c);
    low.face(
      [
        [0.7, p[1], p[0]],
        [17.1, p[1], p[0]],
        [17.1, q[1], q[0]],
        [0.7, q[1], q[0]],
      ],
      [0, 0.6, side]
    );
    b.use(WHITE);

    for (let i = 0; i <= 13; i++) {
      const u = 0.7 + i * 1.262;
      spar(b, low.at([u, p[1], p[0]]), low.at([u, q[1], q[0]]), 0.045);
    }
  }

  // Its glazed end, where the way in is.
  const porch = new Elevation(b, [27.82, 3.62], [29.29, 0.36]);
  ribbon(porch, [0.2, 3.4], [0, 5.6], {
    rooms: 1,
    panes: 4,
    lit: 1,
    bars: [2.6, 4.1],
    frame: PALE,
  });
  b.use(WHITE);
  bar(porch, [-0.2, 3.7], [5.7, 6.32], 0.3);
}

function street(b: ModelBuilder) {
  const wall = new Elevation(b, [-38.28, -37.62], [-52.36, -6]);
  frame(
    wall,
    [9, 9.85],
    [
      [1.4, 9],
      [25.2, 33.2],
    ]
  );

  for (const [l, r] of [
    [10, 16.7],
    [17.7, 24.5],
  ]) {
    b.use(DARK);
    patch(wall, [l, r], [7.95, 9], 0.03);
    b.use(WHITE);
    bar(wall, [l, r], [6.8, 8], 0.24);
    ribbed(wall, [l, r], [-0.3, 6.8]);
  }

  b.use(WHITE);
  bar(wall, [10.9, 15.7], [3.65, 4.1], 0.7);
  wall.block([11.4, 11.6], [-0.3, 1.9], 0.2, 0, "upright");
  wall.block([13.8, 14], [-0.3, 1.9], 0.2, 0, "upright");
  wall.block([11.4, 14], [1.9, 2.05], 0.2);
  b.use(DARK);
  patch(wall, [11.6, 13.8], [-0.2, 1.9], 0.07);
  patch(wall, [21.1, 22.8], [-0.2, 2.5], 0.07);
  patch(wall, [32.6, 33.2], [-0.2, 2.2], 0.26);
}

/** Towards Block 2: blind walls, small windows and the pipes from the roof. */
function court(b: ModelBuilder) {
  const wall = new Elevation(b, [-52.05, -6.68], [11.55, 21.45]);
  b.use(RIBBED);
  patch(wall, [3.5, 17.9], [-0.3, 5.3], 0.03);
  patch(wall, [46, 69.4], [-0.3, 3.8], 0.03);

  for (const [l, r] of [
    [3.6, 7.8],
    [8.3, 15.4],
  ])
    ribbon(wall, [l, r], [5.45, 6.45], {
      rooms: 2,
      panes: Math.round((r - l) / 0.9),
      frame: WHITE,
      wide: 0.22,
    });

  ribbon(wall, [62.3, 69], [4.7, 6.5], {
    rooms: 2,
    panes: 7,
    frame: WHITE,
    wide: 0.16,
    bars: [5.6],
  });

  b.use(WHITE);
  bar(wall, [3.5, 15.6], [5.2, 5.45], 0.12);
  bar(wall, [62.2, 69.2], [3.8, 4.7], 0.14);

  for (const u of [7.9, 15.65, 46.4, 54.2, 62, 69.35])
    wall.block(around(u, 0.2), [-0.3, 9.8], 0.7, 0);

  b.use(0xa8a8a8);

  for (const [u, foot] of [
    [55.6, 2.9],
    [56.5, 2.4],
    [57.4, 3.2],
  ]) {
    b.cylinder(wall.at([u, foot, 0.45]), wall.at([u, 9.6, 0.45]), 0.32);
    b.cylinder(wall.at([u, 9.5, 0.6]), wall.at([u, 9.5, -2.2]), 0.32);
  }

  // The two lower blocks that stand out from it, with small lights in their
  // steep roofs.
  for (const [from, to] of [
    [
      [-34.32, 6.18],
      [-24.7, 10.42],
    ],
    [
      [-19.15, 12.98],
      [-9.54, 17.02],
    ],
  ] as const) {
    const low = new Elevation(b, [from[0], from[1]], [to[0], to[1]]);
    b.use(PALE);
    bar(low, [0, low.length], [2.7, 2.95], 0.14);
    ribbon(low, [1, 4.4], [1.5, 2.4], { rooms: 1, panes: 4, frame: WHITE });
    ribbon(low, [6, 9.4], [1.5, 2.4], { rooms: 1, panes: 4, frame: WHITE });
    b.use(DARK, 0x202020);

    for (const u of [2, 5, 8])
      low.face(
        [
          [u, 6.3, -1.42],
          [u + 0.9, 6.3, -1.42],
          [u + 0.9, 7.3, -2.05],
          [u, 7.3, -2.05],
        ],
        [0, 0.6, 1]
      );
  }
}

/** Fans on the plant by Wallace Street, in the row they stand in. */
function plant(b: ModelBuilder) {
  const row: [Vec, Vec] = [
    [-41.6, 9.8, -8.2],
    [-37.6, 9.8, -17.2],
  ];

  for (let i = 0; i < 6; i++) {
    const t = i / 5;

    cooler(
      b,
      [
        row[0][0] + (row[1][0] - row[0][0]) * t,
        9.2,
        row[0][2] + (row[1][2] - row[0][2]) * t,
      ],
      [1.2, 1.1, 1.2]
    );
  }
}

export const masseyBlock1: Civic = {
  id: "massey-block-1",
  name: "Massey University, Block 1",
  osm: 24742333,
  site: [1748632.3, 5426227.3, 38.1],
  create: () => {
    const b = new ModelBuilder();
    carPark(b);
    frontDoor(b);
    street(b);
    court(b);
    plant(b);

    return { solid: b.build() };
  },
};

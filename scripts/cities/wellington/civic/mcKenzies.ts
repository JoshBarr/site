import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts, shopWindow } from "./ghuzneeParts";
import { around, bar, ends, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// McKenzies' old department store in Cuba Mall, whose long side is one wall of
// the Left Bank arcade: a plain plaster front with a curved parapet, and down
// the side two rows of odd windows over a timber canopy on iron posts.
//
// The council's block is behind it, less its canopy. The front is off the
// council's aerial photos (2022), as there's no good photo of it from the
// street. The canopy, its posts, and the timber and brick behind them are off
// photos of the Left Bank on Flickr (2012 to 2016) and an agent's photo.
//
// Guessed: the shopfront on the mall, which shops there are down the side, and
// where one ends and the next starts.

const PAINT = 0x8c8c8c;
const TRIM = 0x989898;
const SHADE = 0x707070;
const SASH = 0x565656;
const TIMBER = 0x727272;
const BRICK = 0x626262;
const CONCRETE = 0x868686;
const IRON = 0x6e6e6e;

/** The block's walls: the front, then down the Left Bank as far as a step. */
const LINE: Place[] = [
  [28.2, 15.2],
  [31.45, 7.9],
  [-8.85, -10],
];

const LENGTH = 7.95;
const MIDDLE = 4;
const PARAPET = 13.95;

function front(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const upper: Span[] = [
    [1.62, 3.78],
    [4.22, 6.4],
  ];

  const lower: Span[] = [
    [1.62, 3.05],
    [4.35, 6.4],
  ];

  const holes = [
    ...upper.map((u): Opening => ({ u, y: [10.02, 12] })),
    ...lower.map((u): Opening => ({ u, y: [6.5, 8.35] })),
  ];

  b.use(PAINT);
  wall.skin([0, LENGTH], [4.3, PARAPET], 0, holes, -0.24);

  for (const [i, hole] of holes.entries())
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: SASH,
      meet: 0.7,
      across: i === 2 ? 2 : 3,
      frame: 0.06,
      lit: 0.5,
    });

  // Flat piers up both sides, and the deep hood over the top windows.
  b.use(PAINT);

  for (const at of [0.68, LENGTH - 0.72])
    wall.block(around(at, 0.6), [4.4, PARAPET - 0.35], 0.07, 0, "upright");
  b.use(TRIM);
  wall.moulding(
    [1.3, LENGTH - 1.3],
    [
      [0, 12.14],
      [0.5, 12.2],
      [0.58, 12.26],
      [0.58, 12.42],
      [0, 12.6],
    ]
  );

  for (const at of [1.5, MIDDLE, LENGTH - 1.5])
    wall.moulding(around(at, 0.07), [
      [0, 11.72],
      [0.4, 12.08],
      [0.4, 12.2],
    ]);
  wall.block([1.3, LENGTH - 1.3], [9.86, 10.02], 0.16);
  wall.moulding(
    [0, LENGTH],
    [
      [0.07, 9.36],
      [0.16, 9.4],
      [0.2, 9.52],
      [0.07, 9.6],
    ]
  );
  wall.block([1.3, LENGTH - 1.3], [8.6, 8.72], 0.06);
  wall.block([1.3, LENGTH - 1.3], [6.3, 6.5], 0.16);
  wall.moulding(
    [0.1, LENGTH - 0.1],
    [
      [0, 5.62],
      [0.14, 5.66],
      [0.14, 5.8],
      [0, 5.86],
    ]
  );
  b.use(SHADE);
  patch(wall, [1.4, LENGTH - 1.4], [8.86, 9.22], 0.006);

  // Vents over the shop.
  for (const at of [1.9, 2.9, 4, 5.2])
    patch(wall, around(at, 0.3), [4.84, 4.98], 0.008);

  // The parapet, which goes up in a curve over the windows.
  b.use(PAINT);
  wall.block([0, LENGTH], [PARAPET - 0.6, PARAPET], 0, -0.32);

  const curve = head({
    u: [1.38, LENGTH - 1.38],
    y: [PARAPET, 15.5],
    rise: 0.95,
  });

  wall.shape(
    [[1.38, PARAPET - 0.1], ...curve, [LENGTH - 1.38, PARAPET - 0.1]],
    0.02,
    -0.32
  );
  b.use(TRIM);
  wall.band(curve, 0.12, 0.1, -0.36);

  for (const u of [
    [-0.02, 1.42],
    [LENGTH - 1.42, LENGTH + 0.02],
  ] satisfies Span[])
    wall.block(u, [PARAPET, PARAPET + 0.1], 0.08, -0.36);
}

/** The shop on the mall, under a verandah with a curved edge. */
function shop(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const windows: Opening[] = [
    { u: [0.7, 2.9], y: [0.55, 3] },
    { u: [4.7, 7.2], y: [0.45, 3] },
  ];

  const door: Opening = { u: [3.05, 4.55], y: [0.18, 3] };
  b.use(PAINT);
  wall.skin([0, LENGTH], [-0.8, 4.3], 0, [...windows, door], -0.24);

  for (const [i, hole] of windows.entries())
    shopWindow(wall, glass, hole, { seed: 151 + i, across: 2 });
  shopWindow(wall, glass, door, {
    show: "nothing",
    seed: 155,
    across: 2,
    thick: 0.08,
    v: -0.19,
  });

  const out = 1.5;
  const steps = 8;

  const edge = Array.from({ length: steps + 1 }, (_, i): Span => {
    const t = i / steps;

    return [
      1.1 + (LENGTH - 1.3) * t,
      out - 0.42 + 0.42 * Math.sin(Math.PI * t),
    ];
  });

  for (let i = 1; i < edge.length; i++) {
    const [[u, v], [w, x]] = [edge[i - 1], edge[i]];

    b.use(TRIM);
    wall.face(
      [
        [u, 3.62, v],
        [w, 3.62, x],
        [w, 4.22, x],
        [u, 4.22, v],
      ],
      [0, 0, 1]
    );

    for (const [y, up] of [
      [4.16, 1],
      [3.7, -1],
    ]) {
      b.use(up > 0 ? SHADE : TRIM);
      wall.face(
        [
          [u, y, 0],
          [w, y, 0],
          [w, y, x],
          [u, y, v],
        ],
        [0, up, 0]
      );
    }
  }

  b.use(TRIM);
  const [first, last] = [edge[0], edge[steps]];

  for (const [[u, v], way] of [
    [first, -1],
    [last, 1],
  ] as const)
    wall.face(
      [
        [u, 3.62, 0],
        [u, 3.62, v],
        [u, 4.22, v],
        [u, 4.22, 0],
      ],
      [way, 0, 0]
    );

  b.use(CONCRETE);

  for (const at of [0.35, 7.55])
    wall.block(around(at, 0.24), [-0.8, 3.62], 0.12);
}

/** The long side's windows, as they come: left, right, foot and head. */
const ROWS: [number, number, number, number][] = [
  [5.6, 6.8, 10.5, 11.85],
  [7.45, 8.7, 9.45, 12.3],
  [10.5, 11.75, 10.5, 11.85],
  [12.8, 14.05, 10.5, 11.85],
  [15.4, 16.65, 11, 12.15],
  [17.2, 18.5, 11, 12.15],
  [19.1, 20.3, 10.7, 11.8],
  [21.85, 24.2, 10.65, 11.85],
  [25.95, 28.3, 10.65, 11.85],
  [30.55, 31.7, 10.7, 11.8],
  [33.7, 34.9, 10.95, 12.15],
  [35.25, 36.45, 10.95, 12.15],
  [37.3, 38.55, 10.95, 12.15],
  [38.9, 40.1, 10.95, 12.15],
  [5.6, 6.8, 6.8, 8.35],
  [7.75, 9, 6.8, 8.35],
  [10.5, 11.75, 6.8, 8.35],
  [12.8, 14.05, 6.8, 8.35],
  [15.45, 16.7, 7.15, 8.25],
  [17.2, 18.5, 7.15, 8.25],
  [19, 20.3, 7.15, 8.25],
  [21.6, 22.85, 7.1, 8.25],
  [23.3, 24.5, 7.1, 8.25],
  [26.05, 28, 6.6, 8.35],
  [30.1, 32.15, 6.6, 8.35],
  [33.75, 34.9, 7.35, 8.5],
  [35.25, 36.4, 7.35, 8.5],
  [37.3, 38.5, 7.35, 8.5],
  [38.9, 40.05, 7.35, 8.5],
];

function side(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const holes = ROWS.map(([l, r, low, high]): Opening => ({
    u: [l, r],
    y: [low, high],
  }));

  b.use(PAINT);
  wall.skin([0, length], [4.8, 13.4], 0, holes, -0.16);
  bar(wall, [0, length], [13.36, 13.5], 0.05, -0.4);

  for (const [i, hole] of holes.entries()) {
    const wide = hole.u[1] - hole.u[0];
    const v = -0.12;
    wall.glaze(glass, hole, {
      v,
      across: 1,
      lit: 0.4,
      seed: i + 5,
      glow: 0x78,
    });
    b.use(SASH);
    const parts = wide > 1.8 ? 3 : 2;

    for (let k = 1; k < parts; k++)
      patch(
        wall,
        around(hole.u[0] + (wide * k) / parts, 0.035),
        hole.y,
        v + 0.03
      );
    patch(
      wall,
      hole.u,
      around(hole.y[0] + (hole.y[1] - hole.y[0]) * 0.72, 0.03),
      v + 0.03
    );
    b.use(TRIM);
    bar(
      wall,
      [hole.u[0] - 0.06, hole.u[1] + 0.06],
      [hole.y[0] - 0.13, hole.y[0]],
      0.07
    );
  }

  // The door to a stair that's gone has a panel under its light.
  b.use(BRICK);
  patch(wall, [7.5, 8.65], [9.5, 10.3], -0.08);

  // Painted over at the mall end, to about as high as a ladder goes.
  b.use(SHADE);
  patch(wall, [2.5, 4.9], [5.8, 7.2], 0.006);
  patch(wall, [4.9, 5.4], [5.8, 6.6], 0.006);
  patch(wall, [7.4, 8.6], [5.75, 6.2], 0.006);
}

/** How high the arcade's paving is, along the wall. */
const paving = (u: number) => 0.05 + (1.15 * u) / 44;

const HEAD = 3.62;

/** Under the canopy: concrete posts, and timber and glass on brick. */
function arcade(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const bays = 11;
  const step = (length - 0.6) / bays;

  const list = Array.from({ length: bays }, (_, i) => {
    const l = 0.55 + i * step;
    const door = i % 3 === 1;

    const u: Span = [l + 0.1, l + step - 0.42];
    const ground = paving(l + step);

    return { u, ground, door, split: u[0] + 1.05 };
  });

  const holes = list.flatMap(({ u, ground, door, split }): Opening[] =>
    door
      ? [
          { u: [u[0], split - 0.08], y: [ground - 0.12, HEAD] },
          { u: [split + 0.02, u[1]], y: [ground + 0.75, HEAD] },
        ]
      : [{ u, y: [ground + 0.75, HEAD] }]
  );

  b.use(BRICK);
  wall.skin([0, length], [-1, 4.8], 0, holes, -0.24);
  b.use(PAINT);
  patch(wall, [0, length], [HEAD + 0.1, 4.8], 0.012);
  b.use(TIMBER);
  bar(wall, [0, length], [HEAD, HEAD + 0.12], 0.06);

  for (const [i, hole] of holes.entries()) {
    const wide = hole.u[1] - hole.u[0];
    const door = hole.y[0] < paving(hole.u[1]) + 0.3;

    shopWindow(wall, glass, hole, {
      seed: 161 + i,
      frame: TIMBER,
      across: door ? 1 : Math.max(2, Math.round(wide / 0.62)),
      thick: 0.075,
      show: door ? "nothing" : "goods",
    });

    if (door) continue;
    b.use(TIMBER);
    bar(
      wall,
      [hole.u[0] - 0.05, hole.u[1] + 0.05],
      [hole.y[0] - 0.1, hole.y[0] + 0.02],
      0.14
    );
  }

  b.use(CONCRETE);

  for (let i = 0; i <= bays; i++)
    post(wall, [0.4 + i * step, -0.02], [-1, 4.4], 0.2);
}

/** Rafters and boards down from the wall to a beam, on posts in concrete. */
function canopy(wall: Elevation) {
  const { b, length } = wall;
  const out = 2.1;
  const [high, low]: Span = [5.02, 3.98];
  const span: Span = [0.1, length];

  for (const up of [1, -1]) {
    b.use(up > 0 ? 0x6a6a6a : 0x5e5e5e);
    wall.face(
      [
        [span[0], high - (up > 0 ? 0 : 0.05), 0],
        [span[1], high - (up > 0 ? 0 : 0.05), 0],
        [span[1], low - (up > 0 ? 0 : 0.05), out],
        [span[0], low - (up > 0 ? 0 : 0.05), out],
      ],
      [0, up, 0]
    );
  }

  // Clear sheets here and there, and the joints between them.
  const many = 48;
  const step = (span[1] - span[0]) / many;

  for (let i = 0; i <= many; i++) {
    const u = span[0] + i * step;

    if (i < many && i % 4 === 2) {
      b.use(0x8e8e8e);
      wall.face(
        [
          [u, high + 0.012, 0],
          [u + step, high + 0.012, 0],
          [u + step, low + 0.012, out],
          [u, low + 0.012, out],
        ],
        [0, 1, 0]
      );
    }

    b.use(TIMBER);
    wall.face(
      [
        [u - 0.03, high - 0.2, 0],
        [u + 0.03, high - 0.2, 0],
        [u + 0.03, low - 0.18, out],
        [u - 0.03, low - 0.18, out],
      ],
      [0, -1, 0]
    );
    b.use(0x4e4e4e);
    wall.face(
      [
        [u - 0.02, high + 0.02, 0],
        [u + 0.02, high + 0.02, 0],
        [u + 0.02, low + 0.02, out],
        [u - 0.02, low + 0.02, out],
      ],
      [0, 1, 0]
    );
  }

  b.use(TIMBER);
  wall.block(span, [low - 0.24, low + 0.02], out + 0.06, out - 0.06);

  for (const [u, way] of [
    [span[0], -1],
    [span[1], 1],
  ])
    wall.face(
      [
        [u, high, 0],
        [u, high - 0.25, 0],
        [u, low - 0.2, out],
        [u, low, out],
      ],
      [way, 0, 0]
    );

  const posts = 17;

  for (let i = 0; i <= posts; i++) {
    const u = 0.45 + ((length - 0.9) * i) / posts;
    const ground = paving(u);
    const middle = out - 0.02;
    b.use(CONCRETE);
    wall.block(
      around(u, 0.15),
      [ground - 0.5, ground + 0.72],
      middle + 0.15,
      middle - 0.15
    );
    b.use(IRON);
    b.sides = 6;
    b.cylinder(
      wall.at([u, ground + 0.7, middle]),
      wall.at([u, low - 0.24, middle]),
      0.055
    );
    b.sides = 8;
    wall.block(
      around(u, 0.13),
      [ground + 0.8, ground + 0.83],
      middle + 0.13,
      middle - 0.13
    );
    wall.block(
      around(u, 0.13),
      [low - 0.27, low - 0.24],
      middle + 0.13,
      middle - 0.13
    );
  }

  // Shops' boards, hung square to the wall, and a lamp by each.
  for (let i = 0; i < 6; i++) {
    const u = 5.2 + i * 6.7;
    b.use(i % 2 ? 0xa0a0a0 : 0x4a4a4a);
    wall.block(around(u, 0.05), [3.2, 3.62], 1.75, 0.45);
    b.use(0x808080, 0xffffff);
    wall.block(around(u + 2.2, 0.09), [3.3, 3.48], 1.1, 0.92);
  }
}

/** The few windows on the other side, over the roofs next door. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-12.3, -2.9], [28.2, 15.1]);

  for (const [l, r, low, high] of [
    [5.6, 6.6, 7.4, 8.4],
    [8.6, 9.9, 7.4, 8.4],
    [20.6, 22.9, 10.8, 12.2],
    [24.4, 25.6, 11.1, 12.5],
    [26.6, 28, 11.1, 12.5],
  ]) {
    const hole: Opening = { u: [l, r], y: [low, high] };
    wall.glaze(glass, hole, { v: 0.1, across: 2, lit: 0.4, glow: 0x70 });
    b.use(SASH);
    wall.surround(hole, 0.06, 0.13);
    b.use(TRIM);
    bar(wall, [l - 0.08, r + 0.08], [low - 0.1, low], 0.16);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [mall, lane] = fronts(b, LINE);

  front(mall, glass);
  shop(mall, glass);
  side(lane, glass);
  arcade(lane, glass);
  canopy(lane);
  back(b, glass);
  b.use(PAINT);
  ends(mall, [0, mall.length], [-0.8, PARAPET - 0.6], 0, -0.3);
  ends(lane, [0, lane.length], [-1, 13.4], 0, -0.3);

  return { solid: b.build(), glass: glass.build() };
}

export const mcKenzies: Civic = {
  id: "mc-kenzies",
  name: "McKenzies Department Store",
  osm: 666620306,
  site: [1748669.4, 5427237.2, 8.3],
  // The council's canopy down the Left Bank, past both ends of the wall.
  gone: [
    {
      outline: footway(
        [
          [34.8, 9.38],
          [-15.2, -12.83],
        ],
        2.6
      ),
      high: 5.2,
    },
  ],
  create,
};

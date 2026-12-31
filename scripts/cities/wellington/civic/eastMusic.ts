import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CREAM,
  DARK,
  flue,
  front,
  lamp,
  type Light,
  lightsAt,
  railing,
  roof,
} from "./eastParts";
import type { Span } from "./elevation";
import { patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The music rooms at the top of Wellington East Girls' College, which the
// school calls its Portacom Building: white prefabs in a row along the field,
// with a verandah down their north side. The three cream prefabs across the
// path from them, its Stanley Block, go with it.
//
// From the council's oblique photos of 2022, the 2025 aerial photo and the
// lidar: every window to the south, the gaps between the prefabs, the
// verandah's posts and rails, and each porch and its steps.
//
// Guessed: the doors in the shade of the verandah, and the Stanley Block's
// windows but for those by its porches, which show in a photo from the air.

const { at, side, block, outline } = axes(79.6);

const FOOT = -1;
const PAINT = 0xbababa;
const SKIRT = 0x7c7c7c;
const WHITE_ROOF = { paint: 0xb2b2b2, seam: 0xbababa, edge: 0xa2a2a2 };
const GREY_ROOF = { paint: 0x5e5e5e, seam: 0x686868, edge: 0x8c8c8c };

/** The north and south sides of the row, and out to the verandah's edge. */
const [NORTH, SOUTH] = [-3.4, 2.6];
const EDGE = -5.1;
const EAVE = 3.05;

const two = { across: 2, up: 1, tone: 0x9e9e9e };

/** One prefab: its long sides have windows at `south` and `north`. */
function prefab(
  b: ModelBuilder,
  glass: PaneBuilder,
  [l, r]: Span,
  [near, far]: Span,
  south: readonly number[],
  north: readonly Light[] = []
) {
  const y: Span = [FOOT, EAVE];

  const bank = side(b, [l, far], [r, far]);
  front(
    bank,
    glass,
    [0, bank.length],
    y,
    PAINT,
    lightsAt(
      south.map((u) => u - l - 0.75),
      1.5,
      [1.75, 2.75],
      two
    )
  );
  b.use(SKIRT);
  patch(bank, [0, bank.length], [FOOT, 0.45], 0.012);
  b.use(0x9e9e9e);

  // The joints between its panels.
  for (let u = 2.4; u < bank.length - 1; u += 2.4)
    patch(bank, [u, u + 0.03], [0.45, EAVE], 0.012);

  const field = side(b, [r, near], [l, near]);
  front(field, glass, [0, field.length], y, PAINT, north);

  for (const [u, from, to] of [
    [l, near, far],
    [r, far, near],
  ]) {
    const end = side(b, [u, from], [u, to]);
    front(end, glass, [0, end.length], y, PAINT);
    sheet(
      end,
      [
        [0, EAVE],
        [end.length, EAVE],
        [end.length / 2, EAVE + 0.3],
      ],
      0
    );
  }

  const middle = (near + far) / 2;

  for (const [from, to, edge] of [
    [r + 0.12, l - 0.12, near - 0.1],
    [l - 0.12, r + 0.12, far + 0.12],
  ])
    roof(
      b,
      [
        at(from, edge, EAVE),
        at(to, edge, EAVE),
        at(to, middle, EAVE + 0.33),
        at(from, middle, EAVE + 0.33),
      ],
      WHITE_ROOF
    );
}

const door = (u: number): Light => ({
  u: [u, u + 1],
  y: [0.35, 2.4],
  across: 1,
  up: 1,
  tone: 0x7a7a7a,
});

function row(b: ModelBuilder, glass: PaneBuilder) {
  prefab(
    b,
    glass,
    [-43, -21.4],
    [NORTH, SOUTH],
    [-41.4, -38, -34.6, -30.6, -27.4, -23.8],
    [
      ...lightsAt([15.1, 18.4], 1.5, [1.5, 2.5], two),
      { u: [2.6, 4.2], y: [1.4, 2.4], ...two },
      door(5.4),
      { u: [8, 9.6], y: [1.4, 2.4], ...two },
      door(11),
    ]
  );
  prefab(
    b,
    glass,
    [-15.4, 9.9],
    [NORTH, SOUTH],
    [-13.6, -10.5, -6.9, -2.7, 0.4, 4],
    [
      door(1.6),
      ...lightsAt([4, 9.2, 15.4, 20.4], 1.6, [1.4, 2.4], two),
      door(7),
      door(13.2),
      door(18.4),
    ]
  );

  // The link between those two, set back, with a strip of windows up high.
  const link = side(b, [-21.4, 0.7], [-15.4, 0.7]);
  front(link, glass, [0, link.length], [FOOT, 2.85], PAINT, [
    { u: [0.7, 5.2], y: [2.35, 2.75], across: 5, up: 1, tone: 0x9e9e9e },
  ]);
  const back = side(b, [-15.4, NORTH + 0.2], [-21.4, NORTH + 0.2]);
  front(back, glass, [0, back.length], [FOOT, 2.85], PAINT, [door(2.5)]);
  roof(
    b,
    [
      at(-21.4, 0.9, 2.85),
      at(-15.4, 0.9, 2.85),
      at(-15.4, NORTH, 3.1),
      at(-21.4, NORTH, 3.1),
    ],
    WHITE_ROOF
  );

  // Small ones stand end on past it, with gaps to walk through.
  for (const [l, r, near, far, windows] of [
    [11.2, 14.9, -0.5, SOUTH, []],
    [16, 22.1, -0.6, SOUTH, [18.8]],
    [18.6, 22.2, -5, -2.1, []],
  ] as const)
    prefab(b, glass, [l, r], [near, far], windows, [door(1)]);

  // The roof between those lets light through, in strips.
  const cover = [
    at(18.6, EDGE, 2.75),
    at(7, EDGE, 2.75),
    at(7, -0.5, 3.12),
    at(18.6, -0.5, 3.12),
  ];

  roof(b, cover, { ...WHITE_ROOF, every: 0, thick: 0.1 });
  b.use(0x9e9e9e);

  for (const u of [8.4, 10.4, 12.4, 14.4, 16.4])
    b.polygon(at(u, -3, -20), [
      at(u, EDGE, 2.77),
      at(u + 0.6, EDGE, 2.77),
      at(u + 0.6, -0.6, 3.14),
      at(u, -0.6, 3.14),
    ]);
}

/** Along the north, from the third window to the way through at the east. */
function verandah(b: ModelBuilder) {
  const [l, r] = [-34.4, 7];
  roof(
    b,
    [
      at(r, EDGE - 0.1, 2.72),
      at(l, EDGE - 0.1, 2.72),
      at(l, NORTH - 0.05, 2.98),
      at(r, NORTH - 0.05, 2.98),
    ],
    WHITE_ROOF
  );
  const floor = 0.32;
  b.use(0x8e8e8e);
  block(b, [l, 18.6], [EDGE + 0.05, NORTH], [FOOT, floor]);
  b.use(0xb4b4b4);

  for (let u = l + 0.1; u <= 18.6; u += 4.4)
    block(b, [u - 0.05, u + 0.05], [EDGE, EDGE + 0.1], [FOOT, 2.7]);

  // Rails between the ways up on to it.
  for (const [from, to] of [
    [l, -34],
    [-30, -7],
    [-2.6, 5.4],
    [10.4, 18.6],
  ])
    railing(b, [at(from, EDGE + 0.05, floor), at(to, EDGE + 0.05, floor)], {
      paint: 0x8a8a8a,
      every: 2.2,
    });

  for (const [from, to] of [
    [-34, -30],
    [-6.2, -3],
  ]) {
    b.use(0x9a9a9a);
    block(b, [from, to], [EDGE - 0.75, EDGE], [FOOT, 0.06]);
    block(b, [from, to], [EDGE - 0.4, EDGE], [FOOT, 0.2]);
  }

  const front2 = side(b, [18.6, NORTH], [l, NORTH]);

  for (const u of [14, 21, 28, 40, 49]) lamp(front2, [u, 2.65], 0.05);

  // A ramp down to the path, and the roof over the way across.
  b.use(0x9a9a9a);
  b.loft(
    [
      [10.6, floor],
      [21, 0],
    ].map(([u, y]): Vec[] => [
      at(u, -6.6, FOOT),
      at(u, EDGE - 0.1, FOOT),
      at(u, EDGE - 0.1, y),
      at(u, -6.6, y),
    ])
  );
  railing(b, [at(10.6, -6.55, floor), at(21, -6.55, 0)], {
    paint: 0x8a8a8a,
    every: 2.6,
  });
  roof(
    b,
    [
      at(7.3, EDGE + 0.1, 2.95),
      at(10.4, EDGE + 0.1, 2.95),
      at(10.4, -11, 3.05),
      at(7.3, -11, 3.05),
    ],
    { ...WHITE_ROOF, thick: 0.1 }
  );
  b.use(0xa4a4a4);

  for (const u of [7.4, 10.3])
    for (const v of [-10.6, -8, -5.5])
      block(b, [u - 0.05, u + 0.05], [v - 0.05, v + 0.05], [FOOT, 2.95]);
}

/** A cream prefab of the Stanley Block, with a ridge along it. */
function stanley(
  b: ModelBuilder,
  glass: PaneBuilder,
  [l, r]: Span,
  south: readonly number[],
  porches: readonly Span[]
) {
  const [near, far] = [-19.9, -10.8];
  const [eave, top] = [3.25, 4.4];
  const middle = -15.5;
  const path = side(b, [l, far], [r, far]);

  const doors = porches.map(([from, to]): Light => {
    const u = (from + to) / 2 - l;

    return {
      u: [u - 0.9, u + 0.9],
      y: [0.45, 2.5],
      across: 2,
      up: 1,
      tone: 0x7a7a7a,
    };
  });

  front(
    path,
    glass,
    [0, path.length],
    [FOOT, eave],
    CREAM,
    [
      ...lightsAt(
        south.map((u) => u - l),
        1.7,
        [1.35, 2.6],
        { across: 2, up: 2 }
      ),
      ...doors,
    ],
    0xbcbcbc
  );
  const trees = side(b, [r, near], [l, near]);
  front(
    trees,
    glass,
    [0, trees.length],
    [FOOT, eave],
    CREAM,
    lightsAt(
      Array.from(
        { length: Math.floor((r - l - 2) / 3.6) },
        (_, i) => 1.4 + i * 3.6
      ),
      2.2,
      [1.2, 2.6],
      { across: 3, up: 2 }
    )
  );

  for (const [u, from, to] of [
    [l, near, far],
    [r, far, near],
  ]) {
    const end = side(b, [u, from], [u, to]);
    front(end, glass, [0, end.length], [FOOT, eave], CREAM, [
      { u: [3.7, 5.3], y: [1.2, 2.5], across: 2, up: 2 },
    ]);
    sheet(
      end,
      [
        [0, eave],
        [end.length, eave],
        [Math.abs(middle - from), top - 0.1],
      ],
      0
    );
  }

  b.use(SKIRT);
  patch(path, [0, path.length], [FOOT, 0.4], 0.012);

  for (const [from, to, edge] of [
    [r + 0.35, l - 0.35, near - 0.3],
    [l - 0.35, r + 0.35, far + 0.35],
  ])
    roof(
      b,
      [
        at(from, edge, eave),
        at(to, edge, eave),
        at(to, middle, top),
        at(from, middle, top),
      ],
      GREY_ROOF
    );

  for (const [from, to] of porches) {
    const wide = to - from;
    roof(
      b,
      [
        at(from, far + 1, 2.75),
        at(to, far + 1, 2.75),
        at(to, far, 2.95),
        at(from, far, 2.95),
      ],
      { ...WHITE_ROOF, every: 0, thick: 0.1 }
    );
    b.use(0x969696);
    block(b, [from, to], [far, far + 1.2], [FOOT, 0.4]);

    for (const [out, y] of [
      [1.55, 0.27],
      [1.9, 0.13],
    ])
      block(
        b,
        [from + wide * 0.2, to - wide * 0.2],
        [far, far + out],
        [FOOT, y]
      );

    for (const u of [from + 0.05, to - 0.05])
      railing(b, [at(u, far, 0.4), at(u, far + 1.9, 0.1)], {
        paint: 0x8a8a8a,
        every: 1.9,
      });

    lamp(path, [(from + to) / 2 - l, 2.65]);
  }
}

function prefabs(b: ModelBuilder, glass: PaneBuilder) {
  stanley(
    b,
    glass,
    [-46, -28.4],
    [-39.6, -36.4, -33.2],
    [
      [-45.9, -41.2],
      [-29.9, -28.6],
    ]
  );
  stanley(b, glass, [-22.4, 1.9], [-20.9, -17.8, -6.4, -3.2], [[-12.7, -8]]);
  stanley(b, glass, [4.9, 22.1], [11.6, 14.4], [[17.2, 19.8]]);

  // The first has a wing across its west end, under a ridge of its own.
  const [west, east] = [-54.6, -45.6];
  const [north, south] = [-22, -11];
  const [eave, top, ridge] = [3.25, 4.4, -49.9];

  for (const [from, to, lights] of [
    [
      [west, north],
      [west, south],
      lightsAt([1.2, 4.6, 8], 2.2, [1.2, 2.6], { across: 3, up: 2 }),
    ],
    [
      [west, south],
      [east, south],
      lightsAt([1, 5.4], 1.8, [1.35, 2.6], { across: 2, up: 2 }),
    ],
    [[east, north], [west, north], []],
    [[east, -19.9], [east, north], []],
  ] satisfies [Span, Span, Light[]][]) {
    const wall = side(b, from, to);
    front(wall, glass, [0, wall.length], [FOOT, eave], CREAM, lights);

    if (from[1] !== to[1]) continue;

    b.use(CREAM);
    sheet(
      wall,
      [
        [0, eave],
        [wall.length, eave],
        [Math.abs(ridge - from[0]), top - 0.1],
      ],
      0
    );
  }

  for (const [edge, from, to] of [
    [west - 0.35, north - 0.35, south + 0.35],
    [east + 0.35, south + 0.35, north - 0.35],
  ])
    roof(
      b,
      [
        at(edge, from, eave),
        at(edge, to, eave),
        at(ridge, to, top),
        at(ridge, from, top),
      ],
      GREY_ROOF
    );

  b.use(DARK);
  flue(b, at(2.7, -15.4, 2.4), 0.5, 0.12);
}

export const eastMusic: Civic = {
  id: "east-music",
  name: "Wellington East Girls’ College, Music Block",
  osm: 645157848,
  site: [1749542.3, 5426038.5, 68.5],
  instead: "building",
  gone: [
    {
      outline: outline([
        [-55.8, -10.2],
        [-55.8, -23.2],
        [-44.4, -23.2],
        [-44.4, -21],
        [23.4, -21],
        [23.4, 3.6],
        [-44, 3.6],
        [-44, -4.6],
        [-35.4, -6],
        [-35.4, -10.2],
      ]),
      high: 8,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    row(b, glass);
    verandah(b);
    prefabs(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

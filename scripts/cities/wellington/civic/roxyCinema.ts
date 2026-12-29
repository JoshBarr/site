import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Roxy on Park Road in Miramar: the Capitol of 1928, gutted and opened
// again in 2011 with an Art Deco front in blue, dark red and cream. A stepped
// wall with round-headed windows, a striped canopy that arches up over the
// doors, and a neon sign like a fan with the name down it.
//
// The council's 2022 model has the walls and the canopy with its arch, and no
// more. Where the windows, panels and sign go was measured off the council's
// aerial photos (2022), and all that's under the canopy, the mouldings and
// the sign's parts off a photo from across the road on Cinema Treasures
// (2024). What's lit after dark is off Gordon Haws' photo on Wikimedia
// Commons (2012): the neon, the bulbs round the arch, and the foyer.
//
// Guessed: how far things stand out, and that every bulb still works. The
// etching on the doors is simpler than the real one. The glass at the bottom
// and the windows on the back are read by the city's own bake.

const BLUE = 0x6c6c6c;
const SILL = 0x7e7e7e;
const RED = 0x5a5a5a;
const STRIPE = 0x484848;
const CREAM = 0x9c9c9c;
const TIMBER = 0x505050;
const DARK = 0x3c3c3c;
const LAMP_OFF = 0x808080;
const LAMP = 0xffffff;

const DOWN = -1.4;

/** How far the painted wall stands out from the block's. */
const WALL = 0.22;

/** The front of the canopy, and its underside. */
const FASCIA = 2.86;
const SOFFIT = 2.97;

const LEFT = -10.1;
const RIGHT = 9.55;

const ARCHED = [-6.6, -5.07, -3.52, 3.52, 5.05, 6.6];

const SHOPS: Span[] = [
  [-7.35, -3.2],
  [3.1, 7.2],
];

const DOORS: Span = [-2.15, 2];
const DOOR: Span = [DOWN, 2.8];
const SHOP: Span = [0.86, 2.9];

const around = (u: number, half: number): Span => [u - half, u + half];

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The ends of a wall that stands out, from `back` to `v`. */
function ends(
  wall: Elevation,
  span: Span,
  [low, high]: Span,
  v: number,
  back: number
) {
  for (const [u, side] of [
    [span[0], -1],
    [span[1], 1],
  ])
    wall.face(
      [
        [u, low, back],
        [u, low, v],
        [u, high, v],
        [u, high, back],
      ],
      [side, 0, 0]
    );
}

/** A dark red moulding along the top of a wall, and a stripe under it. */
function cornice(wall: Elevation, span: Span, top: number, v: number) {
  const [l, r] = span;

  wall.b.use(RED);
  wall.moulding(
    [l - 0.22, r + 0.22],
    [
      [v - 0.2, top - 0.36],
      [v + 0.12, top - 0.36],
      [v + 0.14, top - 0.2],
      [v + 0.3, top - 0.14],
      [v + 0.3, top + 0.05],
      [v - 0.5, top + 0.05],
    ]
  );
  wall.b.use(STRIPE);
  wall.block([l - 0.03, r + 0.03], [top - 0.58, top - 0.48], v + 0.05, v - 0.1);
}

/** The first floor's six windows, each with a sill like a small bench. */
function firstFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = ARCHED.map((u) => ({
    u: around(u, 0.45),
    y: [5.76, 7.4] satisfies Span,
    rise: 0.45,
  }));

  b.use(BLUE);
  wall.skin([-8, 7.5], [3.7, 8], WALL, holes);
  ends(wall, [-8, 7.5], [3.7, 8], WALL, -0.1);

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    const u = (l + r) / 2;

    wall.glaze(glass, hole, { v: 0.09, across: 1, lit: 0.7, seed: i + 3 });

    // The leading: a border inside the frame, and a bar at the arch's foot.
    b.use(DARK);
    wall.band(
      [
        [l, hole.y[0]],
        [l, 6.95],
        ...head(hole).slice(1, -1),
        [r, 6.95],
        [r, hole.y[0]],
      ],
      -0.05,
      0.13,
      0.09
    );
    patch(wall, around(l + 0.17, 0.012), [5.78, 7.2], 0.1);
    patch(wall, around(r - 0.17, 0.012), [5.78, 7.2], 0.1);
    patch(wall, hole.u, around(6.95, 0.015), 0.1);
    patch(wall, hole.u, around(6.1, 0.012), 0.1);

    b.use(SILL);
    wall.block(around(u, 0.6), [5.56, 5.76], WALL + 0.16, WALL);
    wall.block(around(u, 0.52), [5.22, 5.56], WALL + 0.09, WALL);

    for (const side of [-0.41, 0.41])
      wall.block(around(u + side, 0.11), [5.02, 5.22], WALL + 0.09, WALL);
  }

  cornice(wall, [-8, -2.55], 8, WALL);
  cornice(wall, [2.5, 7.5], 8, WALL);

  // A scroll at each side, where the wall steps up.
  b.use(SILL);

  for (const side of [-1, 1])
    wall.shape(
      [
        [-2.9, 8.05],
        [-3.75, 8.05],
        [-3.7, 8.22],
        [-3.45, 8.32],
        [-3.2, 8.55],
        [-3.0, 8.62],
        [-2.9, 8.6],
      ].map(([u, y]): Span => [u * side, y]),
      0.12,
      -0.05
    );
}

/** The middle of the wall, a floor higher, and what's set back beside it. */
function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const tower: Span = [-2.85, 2.8];

  const slots = [-1.65, 1.65].map((u): Opening => ({
    u: around(u, 0.45),
    y: [9.48, 10.02],
  }));

  b.use(BLUE);
  wall.skin(tower, [8, 11.1], WALL, slots, -0.14);
  ends(wall, tower, [8, 11.1], WALL, -0.3);

  for (const slot of slots) {
    wall.glaze(glass, slot, { v: 0, across: 1, lit: 0 });
    b.use(SILL);
    wall.block(
      around((slot.u[0] + slot.u[1]) / 2, 0.55),
      [9.3, 9.48],
      WALL + 0.12,
      WALL
    );
  }

  cornice(wall, tower, 11.2, WALL);

  for (const [side, middles] of [
    [
      [-7.75, -3.2],
      [-6.72, -5.24, -3.76],
    ],
    [
      [3.15, 7.25],
      [3.72, 5.18, 6.62],
    ],
  ] satisfies [Span, number[]][]) {
    const back = -2.12;

    b.use(BLUE);
    patch(wall, side, [7.9, 11.1], back);
    cornice(wall, side, 11.2, back);
    b.use(SILL);

    for (const u of middles)
      wall.block(around(u, 0.58), [9.28, 10.14], back + 0.06, back);

    // Its panels are framed by a line cut round them.
    b.use(BLUE);

    for (const u of middles)
      patch(wall, around(u, 0.5), [9.36, 10.06], back + 0.07);
  }
}

/** The cream walls at each side, set back, with a tall window in each. */
function flanks(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const back = -2.56;

  for (const [span, u, pipe] of [
    [[-10.2, -8], -8.85, -9.85],
    [[7.5, 9.35], 8.4, 9.22],
  ] satisfies [Span, number, number][]) {
    const hole: Opening = { u: around(u, 0.48), y: [5.7, 8.1], rise: 0.48 };

    b.use(CREAM);
    wall.skin(span, [4, 10.3], back + 0.16, [hole], back);
    wall.glaze(glass, hole, { v: back + 0.08, across: 2, rise: 0.8, lit: 0.4 });
    b.use(CREAM);
    wall.block(around(pipe, 0.07), [4, 9.4], back + 0.3, back + 0.16);
    wall.shape(
      [
        [pipe - 0.1, 9.35],
        [pipe + 0.1, 9.35],
        [pipe + 0.24, 9.75],
        [pipe + 0.24, 9.95],
        [pipe - 0.24, 9.95],
        [pipe - 0.24, 9.75],
      ],
      back + 0.42,
      back + 0.16
    );
  }
}

/** The canopy's edge from its lower line to its upper one, left to right. */
const EDGE: [inner: Span, outer: Span][] = (() => {
  // Round the arch from left to right: a slice off the top of a circle.
  const arc = (half: number, foot: number, top: number) => {
    const radius = (half ** 2 + (top - foot) ** 2) / (2 * (top - foot));
    const reach = Math.asin(half / radius);

    return Array.from({ length: 15 }, (_, i): Span => {
      const angle = reach * (i / 7 - 1);

      return [
        Math.sin(angle) * radius,
        top - radius + Math.cos(angle) * radius,
      ];
    });
  };

  const inner = arc(2.45, 3.6, 4.45);
  const outer = arc(2.6, 4.36, 5.36);

  const side = (s: number): [Span, Span][] => [
    [
      [s < 0 ? LEFT : RIGHT, SOFFIT],
      [s < 0 ? LEFT : RIGHT, 3.88],
    ],
    [
      [2.45 * s, SOFFIT],
      [3.5 * s, 3.88],
    ],
    [
      [2.45 * s, 3.3],
      [3.2 * s, 4.02],
    ],
  ];

  return [
    ...side(-1),
    ...inner.map((p, i): [Span, Span] => [p, outer[i]]),
    ...side(1).toReversed(),
  ];
})();

/** A line along the canopy's edge, `t` of the way from its foot to its top. */
const line = (t: number) =>
  EDGE.map(([p, q]): Span => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
  ]);

/** The striped canopy, and the vault over the doors with bulbs round it. */
function canopy(wall: Elevation) {
  const { b } = wall;
  const bands = 4;

  // Each band stands out over the one below it, with a shadow between.
  for (let k = 0; k < bands; k++) {
    const [foot, shade, top] = [
      k / bands,
      (k + 0.22) / bands,
      (k + 1) / bands,
    ].map(line);

    const v = FASCIA + 0.07 * k;

    for (const [low, high, out, tone] of [
      [foot, shade, v, STRIPE],
      [shade, top, v + 0.06, RED],
    ] as const) {
      b.use(tone);

      for (let i = 1; i < low.length; i++) {
        const [p, q, r, s] = [low[i - 1], low[i], high[i], high[i - 1]];

        wall.face(
          [p, q, r, s].map(([u, y]) => [u, y, out] as const),
          [0, 0, 1]
        );
        wall.face(
          [
            [p[0], p[1], out - 0.09],
            [q[0], q[1], out - 0.09],
            [q[0], q[1], out],
            [p[0], p[1], out],
          ],
          [q[1] - p[1], p[0] - q[0], 0]
        );
      }
    }
  }

  // Its top edge, back to the block's own canopy, and its ends.
  b.use(CREAM);
  const top = line(1);

  for (let i = 1; i < top.length; i++) {
    const [p, q] = [top[i - 1], top[i]];

    wall.face(
      [
        [p[0], p[1], 2.3],
        [q[0], q[1], 2.3],
        [q[0], q[1], FASCIA + 0.27],
        [p[0], p[1], FASCIA + 0.27],
      ],
      [p[1] - q[1], q[0] - p[0], 0]
    );
  }

  b.use(RED);
  ends(wall, [LEFT, RIGHT], [SOFFIT, 3.88], FASCIA + 0.1, 0.1);

  // The ceiling, glowing with what's under it, and the vault.
  b.use(CREAM, 0x343434);

  for (const [l, r] of [
    [LEFT, -2.45],
    [2.45, RIGHT],
  ])
    wall.face(
      [
        [l, SOFFIT, 0.1],
        [r, SOFFIT, 0.1],
        [r, SOFFIT, FASCIA],
        [l, SOFFIT, FASCIA],
      ],
      [0, -1, 0]
    );

  const vault = line(0).slice(1, -1);

  b.use(CREAM, 0x606060);

  for (let i = 1; i < vault.length; i++) {
    const [p, q] = [vault[i - 1], vault[i]];

    wall.face(
      [
        [p[0], p[1], 0.1],
        [q[0], q[1], 0.1],
        [q[0], q[1], FASCIA],
        [p[0], p[1], FASCIA],
      ],
      [q[1] - p[1], p[0] - q[0], 0]
    );
  }

  bulbs(wall);
}

/** The bulbs just inside the arch, and lamps in the flat ceiling. */
function bulbs(wall: Elevation) {
  const { b } = wall;
  const count = 16;

  b.use(LAMP_OFF, LAMP);

  for (let i = 0; i <= count; i++) {
    const u = -2.3 + (4.6 * i) / count;
    const y = 3.56 + 0.84 * (1 - (u / 2.45) ** 2);

    wall.block(around(u, 0.035), [y - 0.08, y - 0.01], 2.61, 2.54);
  }

  for (const u of [-8.8, -6.4, -4, 4, 6.2, 8.4])
    wall.face(
      Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2;

        return [
          u + Math.cos(angle) * 0.11,
          SOFFIT - 0.02,
          1.5 + Math.sin(angle) * 0.11,
        ] as const;
      }),
      [0, -1, 0]
    );
}

/** The fan-shaped sign: a pale shield, its name in neon, and a mask each side. */
function neon(wall: Elevation) {
  const { b } = wall;
  const [back, front] = [WALL + 0.3, WALL + 0.44];

  const mirrored = (points: Span[], side: number) =>
    points.map(([u, y]): Span => [u * side, y]);

  const wing: Span[] = [
    [0.28, 5.88],
    [0.36, 5.88],
    [0.92, 7.5],
    [1.0, 8.05],
    [0.9, 8.5],
    [0.62, 8.8],
    [0.5, 8.8],
  ];

  const shield: Span[] = [
    [-0.34, 5.84],
    [0.34, 5.84],
    [0.64, 9.55],
    [0.44, 9.78],
    [0.2, 9.9],
    [-0.2, 9.9],
    [-0.44, 9.78],
    [-0.64, 9.55],
  ];

  for (const side of [-1, 1]) {
    b.use(DARK);
    wall.shape(mirrored(wing, side), back, WALL);
    b.use(0x909090);
    wall.shape(
      mirrored(
        [
          [0.36, 5.95],
          [0.42, 5.95],
          [0.82, 7.3],
          [0.76, 7.85],
          [0.55, 7.85],
        ],
        side
      ),
      back + 0.04,
      back
    );

    // Three bent tubes that sweep out from the shield, as its hair does.
    for (let i = 0; i < 3; i++) {
      b.use(LAMP_OFF, LAMP);

      const y = 8.2 - i * 0.13;
      const reach = 0.98 - i * 0.07;

      wall.band(
        [
          [0.5 * side, y],
          [(0.5 + (reach - 0.5) * 0.6) * side, y - 0.08],
          [(0.5 + (reach - 0.5) * 0.9) * side, y - 0.32],
          [reach * side, y - 0.62],
        ],
        0.035,
        back + 0.09,
        back + 0.05
      );
    }

    // The star over them.
    b.use(CREAM);

    for (let i = 0; i < 5; i++) {
      const [tip, l, r] = [0, -0.63, 0.63].map((lean) => {
        const angle = Math.PI / 2 + (i * Math.PI * 2) / 5 + lean;
        const radius = lean ? 0.06 : 0.17;

        return [
          0.71 * side + Math.cos(angle) * radius,
          8.42 + Math.sin(angle) * radius,
          back + 0.04,
        ] as const;
      });

      wall.face([[0.71 * side, 8.42, back + 0.06], l, tip, r], [0, 0, 1]);
    }
  }

  b.use(0xc0c0c0, 0x565656);
  wall.shape(shield, front, WALL);

  // A tube down each edge of it.
  b.use(LAMP_OFF, LAMP);

  for (const side of [-1, 1])
    wall.band(
      [
        [0.29 * side, 5.9],
        [0.57 * side, 9.52],
      ],
      0.035 * side,
      front + 0.05,
      front + 0.02
    );

  for (const [i, letter] of [..."ROXY"].entries()) {
    const y = 8.86 - i * 0.77;
    const size = 0.68 - i * 0.03;

    b.use(STRIPE);
    wall.letters(letter, [0, y, front + 0.02], size, {
      weight: 0.21,
      depth: 0.05,
    });
    b.use(LAMP_OFF, LAMP);
    wall.letters(letter, [0, y, front + 0.075], size, {
      weight: 0.07,
      depth: 0.01,
      flat: true,
    });
  }
}

/** A glazed case of posters in a timber frame. */
function posters(wall: Elevation, span: Span, [low, high]: Span) {
  const { b } = wall;
  const [l, r] = span;
  const v = WALL + 0.1;

  b.use(TIMBER);
  wall.block(span, [low, high], v + 0.08, v);
  wall.block([l - 0.05, r + 0.05], [high, high + 0.09], v + 0.12, v);
  b.use(DARK, 0x303030);
  patch(wall, [l + 0.08, r - 0.08], [low + 0.09, high - 0.09], v + 0.085);
  b.use(0x9a9a9a, 0x5c5c5c);
  patch(wall, [l + 0.14, r - 0.14], [low + 0.55, high - 0.16], v + 0.09);
  b.use(0x6e6e6e, 0x404040);
  patch(wall, [l + 0.14, r - 0.14], [low + 0.16, low + 0.48], v + 0.09);
}

/** The street: shop windows in timber, and four doors between them. */
function street(wall: Elevation) {
  const { b } = wall;
  const v = WALL + 0.1;

  b.use(BLUE, 0x141414);
  wall.skin(
    [-9.85, 9.45],
    [DOWN, 4.5],
    v,
    [...SHOPS.map((u): Opening => ({ u, y: SHOP })), { u: DOORS, y: DOOR }],
    0.12
  );

  for (const shop of SHOPS) {
    const [l, r] = shop;

    b.use(TIMBER);
    wall.block([l - 0.08, r + 0.08], [SHOP[0] - 0.12, SHOP[0]], v + 0.12, 0.12);
    wall.block(shop, [SHOP[1] - 0.09, SHOP[1]], v - 0.02, 0.12, "hung");

    for (let i = 0; i <= 4; i++) {
      const u = l + 0.045 + ((r - l - 0.09) * i) / 4;

      wall.block(around(u, 0.045), SHOP, v - 0.02, 0.12, "upright");
    }
  }

  const [l, r] = DOORS;
  const leaf = (r - l) / 4;
  const face = 0.2;

  b.use(TIMBER);
  wall.block(DOORS, [DOOR[1] - 0.14, DOOR[1]], face, 0.12, "hung");

  for (let i = 0; i < 4; i++) {
    const [from, to]: Span = [l + leaf * i, l + leaf * (i + 1)];
    const u = (from + to) / 2;

    b.use(TIMBER);
    wall.block([from, from + 0.16], [DOWN, 2.66], face, 0.12, "upright");
    wall.block([to - 0.16, to], [DOWN, 2.66], face, 0.12, "upright");
    wall.block([from, to], [DOWN, 0.52], face, 0.12);
    wall.block([from, to], [2.46, 2.66], face, 0.12, "hung");

    // Etched in the glass: a fan at its head and rays up from its foot.
    b.use(0xa0a0a0, 0x585858);

    for (const lean of [-0.2, -0.1, 0, 0.1, 0.2]) {
      wall.face(
        [
          [u + lean * 0.3 - 0.008, 0.6, 0.15],
          [u + lean * 0.3 + 0.008, 0.6, 0.15],
          [u + lean + 0.012, 1.35, 0.15],
          [u + lean - 0.012, 1.35, 0.15],
        ],
        [0, 0, 1]
      );
      wall.face(
        [
          [u + lean * 0.2 - 0.008, 1.55, 0.15],
          [u + lean * 0.2 + 0.008, 1.55, 0.15],
          [u + lean + 0.02, 2.36, 0.15],
          [u + lean - 0.02, 2.36, 0.15],
        ],
        [0, 0, 1]
      );
    }

    // Each pair shares a carved plate where its leaves meet.
    b.use(DARK);
    wall.block(
      i % 2 ? [from, from + 0.13] : [to - 0.13, to],
      [1.15, 1.95],
      face + 0.07,
      face
    );
  }

  posters(wall, [-8.4, -7.6], [0.95, 2.45]);
  posters(wall, [-3.05, -2.3], [0.95, 2.45]);
  posters(wall, [2.15, 2.95], [0.95, 2.45]);
  posters(wall, [7.75, 8.55], [0.95, 2.45]);
  posters(wall, [8.6, 9.35], [0.95, 2.45]);

  b.use(0x484848, 0x202020);
  wall.letters("ROXY", [-0.07, 3.33, v], 0.66, { weight: 0.12, depth: 0.05 });
}

const FRONT: [Place, Place] = [
  [14.91, 5.58],
  [15.44, 4.73],
];

const plan = new Elevation(new ModelBuilder(), ...FRONT);

export const roxyCinema: Civic = {
  id: "roxyCinema",
  name: "Roxy Cinema",
  osm: 431499814,
  site: [1752014.1, 5424591.1, 2.2],
  // The canopy's arch is drawn here, a little narrower than the block's.
  gone: [
    {
      outline: [
        plan.place(-3.8, -0.12),
        plan.place(3.3, -0.12),
        plan.place(3.3, 3),
        plan.place(-3.8, 3),
      ],
      high: 5.6,
    },
    {
      outline: [
        plan.place(1.6, 2.25),
        plan.place(9.5, 2.25),
        plan.place(9.5, 2.7),
        plan.place(1.6, 2.7),
      ],
      high: 4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = new Elevation(b, ...FRONT);

    firstFloor(wall, glass);
    upper(wall, glass);
    flanks(wall, glass);
    canopy(wall);
    neon(wall);
    street(wall);

    return { solid: b.build(), glass: glass.build() };
  },
};

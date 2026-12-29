import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { finial, Front, type Spot, wallFront } from "./joinery";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Wellington Rowing Club's boat shed by the lagoon, Clere's for the Naval
// Artillery Volunteers in 1894: white boards and dark timbers, a jettied gable
// and an eight-sided tower with a crown of arches.
//
// The block has the shed, the tower and the low front of 1995. What's added is
// off Heritage New Zealand's photos of it (list numbers 1453 and 1431, 2008 to
// 2019), read against the block's own sizes: the timbers, windows, doors and
// balcony. Guesses: the low front's south side, what's behind it, the windows
// over the deck on the north, and how far the balcony stands out, as the block
// already comes out to its edge. The crown's a solid drum in the block, so its
// arches have a pale board behind them. The boards on the lagoon's gable have
// names on them that the photos are too small to read, so they're left plain.

const WHITE = 0xdcdcdc;
const SHADED = 0xb4b4b4;
const TIMBER = 0x464646;
const RED = 0x505050;
const CROWN = 0x5a5a5a;
const ROOF = 0x6a6a6a;
const RAIL = 0x606060;
const STONE = 0x9c9c9c;

const GROUND = 0.05;
const BASE = 1.15;

/** The tower's corners, sunwise from where its city side starts. */
const TOWER: Place[] = [
  [5.54, 0.4],
  [6.48, -0.63],
  [6.67, -2.23],
  [5.7, -3.67],
  [3.78, -3.75],
  [2.76, -2.44],
  [2.75, -0.74],
  [3.73, 0.47],
];

/** Below the first floor's windows: dark, with a row of white arches cut in it. */
function arches(front: Front, l: number, r: number) {
  front.panel(TIMBER, [l, r], [GROUND - 0.4, BASE], 0.05);
  const count = Math.max(1, Math.round((r - l) / 0.88));
  const wide = (r - l) / count;

  for (let i = 0; i < count; i++) {
    const [a, c] = [l + wide * (i + 0.12), l + wide * (i + 0.88)];
    const middle = (a + c) / 2;
    front.shape(
      WHITE,
      [
        [a, 0.12],
        [c, 0.12],
        [c, 0.55],
        [middle + 0.17, 0.86],
        [middle, 0.94],
        [middle - 0.17, 0.86],
        [a, 0.55],
      ],
      0.07
    );
  }
}

/** The brackets close together under the eaves. */
function eaves(front: Front, l: number, r: number, top: number) {
  const count = Math.round((r - l) / 0.5);

  for (let i = 0; i <= count; i++) {
    const u = l + ((r - l) * i) / count;
    front.bracket(TIMBER, u, 0.05, [
      [0.04, top - 0.42],
      [0.3, top - 0.08],
      [0.3, top],
    ]);
  }
}

/** The long wall to the city: its two storeys south of the low front. */
function cityWall(front: Front) {
  front.panel(WHITE, [0, 13.9], [GROUND, 8.5], 0.02);

  for (const [y, wide] of [
    [1.22, 0.14],
    [3.55, 0.14],
    [4.45, 0.26],
    [5.45, 0.15],
    [7.76, 0.18],
  ])
    front.stick(TIMBER, [0, y], [6.6, y], wide);

  for (const u of [0.02, 1.16, 3.38, 4.35, 6.4])
    front.stick(TIMBER, [u, BASE], [u, 8.3], 0.14);

  for (const u of [0.62, 2.25, 3.85, 5.4])
    front.stick(TIMBER, [u, 3.6], [u, 4.35], 0.1);

  arches(front, 0, 6.4);

  for (const [span, rise] of [
    [
      [0.15, 1.09],
      [5.52, 7.68],
    ],
    [
      [3.45, 4.28],
      [5.52, 7.68],
    ],
    [
      [0.15, 1.09],
      [1.3, 3.48],
    ],
    [
      [3.45, 4.28],
      [1.3, 3.48],
    ],
    [
      [4.42, 6.33],
      [1.3, 3.48],
    ],
  ] as const)
    front.cross(TIMBER, span, rise, 0.12);

  front.window([1.38, 3.2], [5.55, 7.55], {
    trim: TIMBER,
    across: 2,
    lit: 0x9a9a9a,
  });
  front.window([5.2, 5.92], [5.6, 7.55], { trim: TIMBER, lit: 0x7a7a7a });
  front.sticks(TIMBER, 0.11, [
    [
      [4.42, 6.55],
      [5.05, 7.66],
    ],
    [
      [4.42, 6.55],
      [5.05, 5.52],
    ],
    [
      [6.33, 6.55],
      [6.05, 7.66],
    ],
    [
      [6.33, 6.55],
      [6.05, 5.52],
    ],
  ]);
  front.window([1.75, 2.95], [1.3, 2.95], { trim: TIMBER, lit: 0x5a5a5a });
  front.awning(RED, [1.55, 3.15], [2.95, 3.42], 0.55);
  eaves(front, 0.25, 6.2, 8.34);
}

/** The gable that hangs over it on two brackets. */
function gable(b: ModelBuilder, front: Front) {
  const face = 0.3;
  const edge = 0.78;
  const [l, r, middle] = [6.6, 11.75, 9.17];
  // Up to just under the roof's slope.
  const roof = (u: number) => 11.32 - Math.abs(u - middle) * 0.485;
  const style = { off: face + 0.01, deep: 0.05 };

  front.shape(
    WHITE,
    [
      [l, 5.3],
      [r, 5.3],
      [r, roof(r)],
      [middle, roof(middle)],
      [l, roof(l)],
    ],
    face
  );

  // Its cheeks, back to the wall.
  for (const [u, inner] of [
    [l, l + 0.02],
    [r, r - 0.02],
  ])
    front.box(
      SHADED,
      [Math.min(u, inner), Math.max(u, inner)],
      [5.3, roof(r) - 0.05],
      [0, face]
    );

  const posts: [number, number, number][] = [
    [l + 0.08, 5.3, roof(l)],
    [8.14, 5.3, roof(8.14)],
    [middle, 8.66, roof(middle)],
    [10.08, 5.3, roof(10.08)],
    [r - 0.08, 5.3, roof(r)],
    [7.45, 8.66, roof(7.45)],
    [10.85, 8.66, roof(10.85)],
  ];

  for (const [u, low, high] of posts)
    front.stick(TIMBER, [u, low], [u, high], 0.13, style);

  for (const y of [5.38, 7.7, 8.66])
    front.stick(TIMBER, [l, y], [r, y], 0.15, style);

  const cross = ([a, c]: Spot, [low, high]: Spot) => {
    front.stick(TIMBER, [a, low], [c, high], 0.11, style);
    front.stick(TIMBER, [a, high], [c, low], 0.11, style);
  };

  cross([6.75, 8.08], [5.46, 7.62]);
  cross([10.15, 11.6], [5.46, 7.62]);
  cross([6.75, 8.08], [7.78, 8.58]);
  cross([10.15, 11.6], [7.78, 8.58]);
  cross([8.21, 9.1], [8.74, 10.45]);
  cross([9.24, 10.01], [8.74, 10.45]);

  front.window([8.3, 9.92], [5.45, 7.5], {
    trim: RED,
    across: 2,
    off: face,
    lit: 0xa0a0a0,
    sill: false,
  });

  for (const span of [
    [8.32, 8.98],
    [9.28, 9.92],
  ] as const)
    front.window(span, [7.86, 8.52], {
      trim: TIMBER,
      wide: 0.08,
      up: 1,
      off: face,
      lit: 0x707070,
      sill: false,
    });

  // Its roof, brought out over the edge, and the boards along that.
  for (const end of [5.8, 12.54]) {
    const [low, high] = [roof(end) + 0.22, roof(middle) + 0.22];

    const across = (off: number, y: number): [Vec, Vec] => [
      front.at(end, low + y, off),
      front.at(middle, high + y, off),
    ];

    const [p, q] = across(edge, 0.02);
    const [s, t] = across(0, 0.02);
    b.use(ROOF);
    b.quad(front.at(middle, 5, 0.4), p, q, t, s);
    const [d, e] = across(edge, -0.1);
    const [f, g] = across(0.05, -0.1);
    b.use(SHADED);
    b.quad(front.at(middle, 20, 0.4), d, e, g, f);
    front.stick(TIMBER, [end, low - 0.1], [middle, high - 0.1], 0.28, {
      off: edge,
      deep: 0.07,
    });
  }

  // The fretwork in its peak, over a tie.
  const lace = edge - 0.02;
  front.shape(
    WHITE,
    [
      [7.95, 10.72],
      [10.4, 10.72],
      [middle, 11.32],
    ],
    lace
  );
  front.stick(TIMBER, [7.7, 10.68], [10.65, 10.68], 0.13, {
    off: lace,
    deep: 0.08,
  });

  for (const [u, y] of [
    [8.45, 10.98],
    [8.75, 11.1],
    [9.6, 11.1],
    [9.9, 10.98],
  ])
    front.stick(TIMBER, [middle, 10.7], [u, y], 0.05, {
      off: lace,
      deep: 0.03,
    });

  const [x, , z] = front.at(middle, 0, edge + 0.04);
  finial(b, TIMBER, [x, 10.45, z], 2.5, 0.07);

  for (const u of [l - 0.1, r + 0.1])
    front.mould(
      TIMBER,
      [u - 0.08, u + 0.08],
      [
        [0.03, 7.75],
        [0.2, 7.75],
        [0.34, 8.5],
        [0.72, 9.4],
        [0.72, 9.72],
        [0.03, 9.72],
      ]
    );
}

/** Between the gable and the tower, where the block has a notch. */
function notch(front: Front) {
  front.mould(
    WHITE,
    [11.45, 13.95],
    [
      [0.05, 5.2],
      [0.05, 8.55],
      [-1.3, 8.55],
      [-1.3, 5.2],
    ]
  );
  front.mould(
    ROOF,
    [11.45, 13.95],
    [
      [0.4, 8.5],
      [0.4, 8.62],
      [-1.5, 9.65],
      [-1.5, 8.5],
    ]
  );
  const style = { off: 0.05, deep: 0.05 };

  for (const y of [5.42, 7.76])
    front.stick(TIMBER, [11.5, y], [13.95, y], 0.15, style);

  for (const u of [11.95, 13.9])
    front.stick(TIMBER, [u, 5.3], [u, 8.5], 0.13, style);

  front.window([12.45, 13.2], [5.75, 7.5], {
    trim: TIMBER,
    off: 0.05,
    lit: 0x9a9a9a,
  });
  front.sticks(
    TIMBER,
    0.1,
    [
      [
        [12.06, 6.5],
        [12.32, 7.65],
      ],
      [
        [12.06, 6.5],
        [12.32, 5.5],
      ],
      [
        [13.83, 6.55],
        [13.34, 7.66],
      ],
      [
        [13.83, 6.55],
        [13.34, 5.5],
      ],
    ],
    style
  );
  eaves(front, 12.2, 13.7, 8.4);
}

/** A window with studs on both sides, over the tower's roof line. */
function lantern(side: Front, studs: boolean) {
  const end = side.length;
  const middle = end / 2;
  side.panel(WHITE, [0, end], [8.5, 11.5], 0.03);
  side.stick(TIMBER, [0.06, 8.5], [0.06, 11.5], 0.13);
  side.stick(TIMBER, [end - 0.06, 8.5], [end - 0.06, 11.5], 0.13);

  if (studs) {
    for (const y of [9.28, 10.98]) side.stick(TIMBER, [0, y], [end, y], 0.13);

    for (const k of [-0.36, 0.36])
      side.stick(TIMBER, [middle + k, 8.5], [middle + k, 11.5], 0.1);
  }

  side.window([middle - 0.24, middle + 0.24], [9.45, 10.88], {
    trim: TIMBER,
    lit: 0x8a8a8a,
  });
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const sides = TOWER.map((p, i) =>
    wallFront(b, glass, p, TOWER[(i + 1) % TOWER.length])
  );

  sides.forEach((side, i) => {
    if (i < 4) lantern(side, i < 2);
    else {
      side.panel(WHITE, [0, side.length], [8.6, 11.5], 0.03);
      side.stick(TIMBER, [0.06, 8.6], [0.06, 11.5], 0.13);
      side.stick(
        TIMBER,
        [side.length - 0.06, 8.6],
        [side.length - 0.06, 11.5],
        0.13
      );
    }
  });

  // Below, its corner's square: the harbour side runs on past the lantern's.
  const wide = wallFront(b, glass, TOWER[1], [6.83, -3.58]);
  const end = wide.length;
  wide.mould(
    WHITE,
    [1.3, end],
    [
      [0.03, GROUND - 0.4],
      [0.03, 8.5],
      [-1.25, 8.6],
      [-1.25, GROUND - 0.4],
    ]
  );
  wide.panel(WHITE, [0, 1.4], [GROUND, 8.5], 0.03);
  wide.stick(TIMBER, [0, 8.5], [end + 0.05, 8.5], 0.24, { deep: 0.1 });
  wide.stick(TIMBER, [0, 7.75], [end, 7.75], 0.15);
  wide.stick(TIMBER, [0.07, GROUND], [0.07, 8.4], 0.16);
  wide.stick(TIMBER, [end - 0.07, GROUND], [end - 0.07, 8.4], 0.16);

  for (const span of [
    [0.38, 1.16],
    [1.66, 2.44],
  ] as const)
    wide.window(span, [5.5, 7.45], { trim: TIMBER, lit: 0x9a9a9a });

  wide.window([0.42, 1.16], [1.25, 3.2], { trim: TIMBER, lit: 0x5a5a5a });
  wide.awning(RED, [0.2, 1.42], [3.2, 3.68], 0.55);
  arches(wide, 0.2, 1.4);

  // The city side under the lantern, and the way in.
  const city = wallFront(b, glass, TOWER[0], TOWER[1]);
  city.panel(WHITE, [0, city.length], [GROUND, 8.5], 0.03);
  city.stick(TIMBER, [0, 8.5], [city.length, 8.5], 0.24, { deep: 0.1 });
  city.stick(TIMBER, [0, 7.75], [city.length, 7.75], 0.15);
  city.stick(TIMBER, [0.06, 5.3], [0.06, 8.4], 0.13);
  city.window([0.46, 0.94], [5.6, 7.5], { trim: TIMBER, lit: 0x8a8a8a });
  city.door([0.55, 1.22], [GROUND, 2.35], {
    tone: RED,
    trim: TIMBER,
    leaves: 1,
  });

  crown(b, glass);
}

/** The eaves round its top, and the arches that stand on them. */
function crown(b: ModelBuilder, glass: PaneBuilder) {
  const middle: Place = [
    TOWER.reduce((sum, p) => sum + p[0] / 8, 0),
    TOWER.reduce((sum, p) => sum + p[1] / 8, 0),
  ];

  const round = (k: number): Place[] =>
    TOWER.map(([x, z]) => [
      middle[0] + (x - middle[0]) * k,
      middle[1] + (z - middle[1]) * k,
    ]);

  const ring = (k: number, y: number) =>
    round(k).map(([x, z]): Vec => [x, y, z]);

  b.use(TIMBER);
  b.loft([ring(1.03, 11.25), ring(1.2, 11.52), ring(1.2, 11.64)]);
  b.use(ROOF);
  b.loft([ring(1.2, 11.64), ring(0.98, 11.8)], { caps: false });

  const corners = round(1);

  corners.forEach((p, i) => {
    const side = wallFront(b, glass, p, corners[(i + 1) % 8]);
    const end = side.length;
    side.panel(0xc2c2c2, [0, end], [11.7, 12.94], 0);
    side.bar(CROWN, [0, 11.6, 0.03], [0, 13.35, 0.03], 0.06);
    side.stick(CROWN, [0, 12.95], [end, 12.95], 0.12, { off: 0, deep: 0.08 });
    side.stick(CROWN, [end / 2, 11.7], [end / 2, 12.9], 0.07, { off: 0 });

    // Two arches to a side.
    for (const k of [0, 1]) {
      const [l, r] = [(k * end) / 2, ((k + 1) * end) / 2];

      const spot = (t: number): Spot => [
        (l + r) / 2 - ((r - l) / 2) * Math.cos(t * Math.PI),
        12.42 + 0.44 * Math.sin(t * Math.PI),
      ];

      for (let n = 0; n < 6; n++)
        side.stick(CROWN, spot(n / 6), spot((n + 1) / 6), 0.08, {
          off: 0,
          deep: 0.04,
        });
    }
  });
}

/** The low front of 1995, on the car park. */
function lowFront(b: ModelBuilder, glass: PaneBuilder) {
  const top = 5.24;

  const corners: Place[] = [
    [0.74, 6.03],
    [4.39, 9.32],
    [7.88, 5.31],
    [5.64, 3.58],
    [5.91, 0],
  ];

  const [south, face, turn, east] = corners
    .slice(1)
    .map((p, i) => wallFront(b, glass, corners[i], p));

  for (const front of [south, face, turn, east]) {
    const end = front.length;
    front.panel(WHITE, [0, end], [GROUND, 5.3], 0.03);
    front.stick(TIMBER, [0, top], [end, top], 0.17, { deep: 0.1 });
    front.stick(TIMBER, [0.02, GROUND], [0.02, top], 0.24);
    front.stick(TIMBER, [end - 0.02, GROUND], [end - 0.02, top], 0.24);
  }

  // The two sides that are timbered all along.
  for (const [front, posts] of [
    [south, [1.4, 2.45, 3.5]],
    [face, [1.6, 2.61, 3.56]],
  ] as const) {
    const end = front.length;

    for (const y of [1.22, 3.42, 3.97])
      front.stick(TIMBER, [0, y], [end, y], 0.13);

    for (const u of posts) front.stick(TIMBER, [u, 3.42], [u, top], 0.12);

    for (const u of [posts[0] / 2, (posts[2] + end) / 2])
      front.stick(TIMBER, [u, 3.42], [u, 3.97], 0.11);

    front.sticks(TIMBER, 0.12, [
      [
        [0.16, 4.1],
        [posts[0] - 0.08, 5.1],
      ],
      [
        [posts[0] + 0.08, 4.1],
        [posts[1] - 0.08, 5.1],
      ],
      [
        [posts[1] + 0.08, 5.1],
        [posts[2] - 0.08, 4.1],
      ],
      [
        [posts[2] + 0.08, 5.1],
        [end - 0.16, 4.1],
      ],
    ]);
    front.cross(TIMBER, [0.16, posts[0] - 0.08], [1.3, 3.36], 0.12);
    front.cross(TIMBER, [posts[2] + 0.08, end - 0.16], [1.3, 3.36], 0.12);
    arches(front, 0.05, end - 0.05);
  }

  face.window([1.75, 3.5], [1.3, 2.85], {
    trim: TIMBER,
    across: 2,
    lit: 0x8c8c8c,
  });
  face.awning(RED, [1.45, 3.8], [2.85, 3.4], 0.6);
  south.window([1.65, 3.25], [1.3, 2.85], { trim: TIMBER, across: 2 });

  // Round the corner: one more cross, then glass as far as the door.
  for (const y of [1.22, 3.42, 3.97])
    turn.stick(TIMBER, [0, y], [1.3, y], 0.13);

  turn.stick(TIMBER, [1.25, GROUND], [1.25, top], 0.14);
  turn.stick(TIMBER, [0.65, 3.42], [0.65, 3.97], 0.1);
  turn.stick(TIMBER, [0.15, 4.1], [1.18, 5.1], 0.12);
  turn.cross(TIMBER, [0.15, 1.18], [1.3, 3.36], 0.12);
  arches(turn, 0.05, 1.2);

  for (const [front, l, r, across] of [
    [turn, 1.38, 2.74, 3],
    [east, 0.12, 2.2, 5],
  ] as const) {
    front.window([l, r], [1.28, 3.5], {
      trim: TIMBER,
      across,
      up: 1,
      lit: 0xb0b0b0,
      sill: false,
    });
    front.stick(TIMBER, [l, 1.2], [r, 1.2], 0.14);

    for (let i = 0; i <= across; i++) {
      const u = l + ((r - l) * i) / across;
      front.stick(TIMBER, [u, 3.55], [u, top], 0.08);
      front.stick(TIMBER, [u, GROUND], [u, 1.2], 0.08);
    }
  }

  const door = 2.92;
  east.stick(TIMBER, [2.34, GROUND], [2.34, top], 0.14);

  for (const y of [2.55, 3.35, 4.2])
    east.stick(TIMBER, [2.34, y], [3.5, y], 0.12);

  east.stick(TIMBER, [door, 3.35], [door, top], 0.1);
  east.stick(TIMBER, [door, 5.1], [2.42, 4.3], 0.1);
  east.stick(TIMBER, [door, 5.1], [3.42, 4.3], 0.1);
  east.panel(0x3c3c3c, [2.42, 3.42], [GROUND, 2.5], 0.05);
}

/** The timbered end toward the city's bridge. */
function southEnd(front: Front) {
  const end = front.length;
  front.panel(WHITE, [0, end], [GROUND, 8.45], 0.03);

  for (const [y, wide] of [
    [1.32, 0.14],
    [3.56, 0.14],
    [4.42, 0.3],
    [5.3, 0.14],
    [7.72, 0.16],
  ])
    front.stick(TIMBER, [0, y], [end, y], wide);

  const posts = [0.02, 1.22, 2.28, 3.62, 6.24, 7.2, 8.4, end - 0.02];

  for (const u of posts) front.stick(TIMBER, [u, GROUND], [u, 8.35], 0.14);

  for (const [i, j] of [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
  ])
    for (const rise of [
      [5.38, 7.63],
      [1.4, 3.48],
    ] as const)
      front.cross(TIMBER, [posts[i] + 0.07, posts[j] - 0.07], rise, 0.12);

  // A zigzag under the sills, and studs in the rows below and at the foot.
  for (let i = 0; i < 12; i++) {
    const [l, r] = [i, i + 1].map((k) => 0.15 + ((end - 0.3) * k) / 12);
    const up = i % 2 === 0;
    front.stick(TIMBER, [l, up ? 5.22 : 4.6], [r, up ? 4.6 : 5.22], 0.1);
  }

  for (let u = 0.6; u < end; u += 0.62) {
    front.stick(TIMBER, [u, 3.6], [u, 4.3], 0.08);
    front.stick(TIMBER, [u, GROUND], [u, 1.28], 0.08);
  }

  front.window([3.82, 6.04], [5.5, 7.58], {
    trim: TIMBER,
    across: 2,
    lit: 0x9a9a9a,
  });
  front.door([4.6, 5.5], [GROUND, 2.7], {
    tone: 0x3c3c3c,
    trim: TIMBER,
    leaves: 1,
  });
  eaves(front, 0.2, end - 0.2, 8.36);
}

/** The boat doors, balcony and plain gable on the lagoon. */
function lagoonSide(b: ModelBuilder, glass: PaneBuilder) {
  const lower = wallFront(b, glass, [-10.92, -4.77], [-14.99, 9.42]);
  const end = lower.length;
  const floor = 4.48;
  lower.panel(WHITE, [0, end], [GROUND, 4.25], 0.03);
  lower.panel(SHADED, [0, end], [floor, 5.24], 0.03);

  for (const [l, r] of [
    [0.7, 3],
    [4.55, 6.65],
    [8.75, 11.05],
  ])
    lower.door([l, r], [GROUND, 2.85], { tone: RED, trim: TIMBER });

  for (const span of [
    [11.6, 12.55],
    [13.25, 14.35],
  ] as const)
    lower.window(span, [2.35, 3.5], { trim: TIMBER, up: 1, lit: 0x6a6a6a });

  lower.stick(TIMBER, [end - 0.07, GROUND], [end - 0.07, 4.3], 0.14);
  lower.box(RAIL, [-0.1, end], [4.22, floor], [0.02, 0.5]);
  lower.balustrade(RAIL, [0, end - 0.05], [floor, 5.5], 0.44, 8);

  for (let i = 0; i <= 8; i++) {
    const u = Math.min(Math.max((i * end) / 8, 0.1), end - 0.1);
    lower.stick(TIMBER, [u, 2.95], [u, 4.22], 0.1);
    lower.bar(TIMBER, [u, 3.15, 0.08], [u, 4.2, 0.45], 0.05);
  }

  // The end of the balcony, on the south.
  const turn = wallFront(b, glass, [-14.99, 9.42], [-13.21, 9.57]);
  turn.panel(WHITE, [0, turn.length], [GROUND, 4.25], 0.03);
  turn.panel(SHADED, [0, turn.length], [floor, 5.24], 0.03);
  turn.stick(RAIL, [0, 4.35], [turn.length, 4.35], 0.26);
  turn.balustrade(RAIL, [0, turn.length], [floor, 5.5], 0.1, 1);

  const upper = wallFront(b, glass, [-9.34, -5.19], [-12.48, 6.2]);
  const wide = upper.length;
  const middle = 5.95;
  upper.shape(
    WHITE,
    [
      [0, 5.2],
      [wide, 5.2],
      [wide, 8.75],
      [middle, 11.3],
      [0, 8.75],
    ],
    0.03
  );
  upper.stick(TIMBER, [0.07, 5.2], [0.07, 8.8], 0.14);

  for (const span of [
    [1.4, 3.4],
    [7.75, 9.75],
  ] as const)
    upper.window(span, [5.5, 7.6], {
      trim: TIMBER,
      across: 2,
      lit: 0x9c9c9c,
    });

  upper.window([4.95, 6.65], [5.3, 7.7], {
    trim: RED,
    across: 2,
    lit: 0x9c9c9c,
    sill: false,
  });

  // Two name boards, one white and one red.
  upper.box(0xececec, [4.35, 5.95], [8.1, 9.65], [0.04, 0.12]);
  upper.stick(TIMBER, [4.35, 8.1], [5.95, 8.1], 0.05, { off: 0.12 });
  upper.box(RED, [6, 8.3], [8.1, 9.65], [0.04, 0.12]);

  // The boards on the roof's edge, tied across under the peak.
  const slope = (u: number) => 11.42 - Math.abs(u - middle) * 0.455;

  for (const u of [-0.55, wide + 0.05])
    upper.stick(
      RAIL,
      [u, slope(u) - 0.1],
      [middle, slope(middle) - 0.1],
      0.26,
      {
        off: 0.46,
        deep: 0.06,
      }
    );

  upper.stick(RAIL, [4.1, 10.45], [7.8, 10.45], 0.12, { off: 0.42 });
  upper.stick(RAIL, [middle, 9.85], [middle, 11.4], 0.12, { off: 0.44 });
  const [x, , z] = upper.at(middle, 0, 0.5);
  finial(b, TIMBER, [x, 11.35, z], 1.25, 0.06);

  const hip = wallFront(b, glass, [-12.46, 6.09], [-13.26, 9.78]);
  hip.panel(WHITE, [0, hip.length], [5.2, 8.45], 0.03);
  hip.window([1.25, 2.1], [5.75, 7.6], { trim: TIMBER, lit: 0x6a6a6a });
  hip.stick(TIMBER, [hip.length - 0.07, 5.2], [hip.length - 0.07, 8.4], 0.14);
}

/** The wall over the deck, and the stairs up to that from the wharf. */
function northSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = wallFront(b, glass, [5.55, -3.68], [-9.34, -5.19]);
  wall.panel(WHITE, [0, wall.length], [5.22, 8.7], 0.03);
  wall.stick(TIMBER, [0, 8.6], [wall.length, 8.6], 0.2);

  for (const l of [1.6, 3.4, 7.6, 11.6])
    wall.window([l, l + 0.85], [5.75, 7.6], { trim: TIMBER, lit: 0x9a9a9a });

  wall.door([5.3, 6.4], [5.22, 7.5], { tone: RED, trim: TIMBER });

  const stair = wallFront(b, glass, [5.6, -3.27], [12, -2.57]);
  const end = stair.length;
  const run = 1.98;
  const ramp = (u: number) => 5.02 - (3.22 * u) / end;
  const steps = 15;

  for (let i = 0; i < steps; i++) {
    const [l, r] = [i, i + 1].map((k) => 0.1 + ((end - 0.1) * k) / steps);
    stair.box(STONE, [l, r], [ramp(r) - 0.1, ramp(l) + 0.03], [-run, 0.02]);
  }

  // The last few, down past the end of the block's.
  for (let i = 0; i < 8; i++)
    stair.box(
      STONE,
      [end + i * 0.27, end + (i + 1) * 0.27],
      [-0.4, 1.66 - i * 0.2],
      [-run, 0.02]
    );

  stair.shape(
    WHITE,
    [
      [0, GROUND - 0.3],
      [end, GROUND - 0.3],
      [end, 1.75],
      [0, 4.95],
    ],
    0.03
  );
  const foot = end + 1.9;

  const lines: Spot[] = [
    [0, 5.02],
    [end, 1.8],
    [foot, 0.45],
  ];

  for (const side of [0.06, -run - 0.02])
    for (let i = 1; i < lines.length; i++) {
      const [[u, y], [v, w]] = [lines[i - 1], lines[i]];
      const bays = i === 1 ? 5 : 2;
      stair.bar(RAIL, [u, y - 0.05, side], [v, w - 0.05, side], 0.1);
      stair.bar(RAIL, [u, y + 1, side], [v, w + 1, side], 0.05);

      for (let k = 0; k < bays; k++) {
        const [s, e] = [k, k + 1].map((n) => {
          const t = n / bays;

          return [u + (v - u) * t, y + (w - y) * t] as const;
        });

        stair.bar(RAIL, [s[0], s[1], side], [s[0], s[1] + 1.05, side], 0.05);
        stair.bar(
          RAIL,
          [s[0], s[1] + 0.1, side],
          [e[0], e[1] + 0.95, side],
          0.025
        );
        stair.bar(
          RAIL,
          [s[0], s[1] + 0.95, side],
          [e[0], e[1] + 0.1, side],
          0.025
        );
      }

      stair.bar(RAIL, [v, w - 0.4, side], [v, w + 1.05, side], 0.05);
    }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const city = wallFront(b, glass, [-3.43, 10.92], [6.48, -0.63]);
  cityWall(city);
  gable(b, city);
  notch(city);
  tower(b, glass);
  lowFront(b, glass);
  southEnd(wallFront(b, glass, [-13.26, 9.78], [-3.43, 10.92]));
  lagoonSide(b, glass);
  northSide(b, glass);

  // The flue from the bar's fire.
  b.use(CROWN).cylinder([-5.4, 8.6, 9.6], [-5.4, 10.2, 9.6], 0.11);

  return { solid: b.build(), glass: glass.build() };
}

export const rowingClub: Civic = {
  id: "rowing-club",
  name: "Wellington Rowing Club",
  osm: 841564859,
  site: [1749025.8, 5427652.4, 2],
  create,
};

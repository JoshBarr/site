import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { patch, sweep } from "./interislander";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Clyde Quay Wharf (Athfield Architects, 2014): flats and restaurants the
// length of the old Overseas Passenger Terminal, whose white spire still
// stands in the middle of the roof. A tall block at the shore end wears black
// fins, zinc boxes stand out along the harbour's side, and a folded white prow
// ends it out in the water.
//
// The council's 2022 model has all the walls, roofs, boxes and fins. The city's
// own bake has the glass. What's here was measured off that model's own photos
// (WCC and AAM, 2022): which parts are zinc and which white, and where the
// floors run. The spire's height is that model's too, its lantern's plan and
// the rooflights are the 2025 aerial's (WCC), and their look is from Jason
// Mann's photos for its architects. So are the strut and the dark blades under
// the roof at the end. The rails are by eye, and the lit rooms made up.

const WHITE = 0xc2c2c2;
const PALE = 0xacacac;
const ZINC = 0x525252;
const FIN = 0x404040;
const RAIL = 0x8c8c8c;
const PANE = 0x8e8e8e;
const GLASS = 0x444444;

const DOWN = -0.6;

const SPIRE: Place = [-3.3, 27.1];

/** The boxes on the harbour's side: where each stands out, south to north. */
const HARBOUR: { out: [Place, Place]; back: [Place, Place] }[] = [
  {
    out: [
      [15.58, 77.49],
      [14.29, 64.96],
    ],
    back: [
      [13.2, 77.73],
      [11.87, 65.21],
    ],
  },
  {
    out: [
      [13.02, 53.24],
      [11.73, 40.71],
    ],
    back: [
      [10.61, 53.48],
      [9.26, 40.96],
    ],
  },
  {
    out: [
      [10.64, 29.24],
      [9.35, 16.71],
    ],
    back: [
      [8.03, 29.5],
      [6.68, 16.99],
    ],
  },
  {
    out: [
      [8, 4.85],
      [6.71, -7.67],
    ],
    back: [
      [5.4, 5.11],
      [3.93, -7.39],
    ],
  },
  {
    out: [
      [5.34, -19.21],
      [4.05, -31.74],
    ],
    back: [
      [2.76, -18.95],
      [1.49, -31.47],
    ],
  },
  {
    out: [
      [2.77, -43.47],
      [1.45, -56.01],
    ],
    back: [
      [0.3, -43.22],
      [-0.99, -55.76],
    ],
  },
];

/** The shallower ones towards the marina, each from north to south. */
const MARINA: [Place, Place][] = [
  [
    [-22.5, -41.45],
    [-21.21, -28.48],
  ],
  [
    [-20.04, -17.48],
    [-18.74, -4.5],
  ],
  [
    [-17.27, 6.66],
    [-15.98, 19.64],
  ],
  [
    [-14.78, 30.9],
    [-13.49, 43.88],
  ],
  [
    [-12.25, 55.25],
    [-10.96, 68.23],
  ],
];

/** The edge of a floor along a wall, and thin rails over it. */
function floor(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v = 0.14,
  rails = 3
) {
  const { b } = wall;

  b.use(WHITE);
  wall.block([l, r], [low, high], v);
  b.use(RAIL);

  for (let i = 0; i < rails; i++) {
    const y = high + 0.28 + i * 0.32;

    wall.moulding(
      [l, r],
      [
        [v - 0.08, y],
        [v - 0.02, y],
        [v - 0.02, y + 0.06],
        [v - 0.08, y + 0.06],
      ],
      false
    );
  }
}

/** The harbour's side of the long middle block. */
function harbourSide(b: ModelBuilder) {
  const [foot, top] = [3.25, 10.85];

  HARBOUR.forEach(({ out, back }, i) => {
    const front = new Elevation(b, out[0], out[1]);
    const { length } = front;

    // Zinc wraps each box: its two sides, and the edges of its front.
    b.use(ZINC);

    for (const wall of [
      new Elevation(b, back[0], out[0]),
      new Elevation(b, out[1], back[1]),
    ])
      wall.block([0, wall.length], [foot, top], 0.05, 0, "all");

    for (const [l, r] of [
      [-0.05, 0.42],
      [length - 0.42, length + 0.05],
      [length / 2 - 0.12, length / 2 + 0.12],
    ] satisfies Span[])
      front.block([l, r], [foot, top], 0.12);

    front.block([0, length], [foot, foot + 0.3], 0.1);

    for (const y of [
      [3.6, 4.05],
      [6.72, 7.1],
      [10.05, 10.4],
    ] satisfies Span[])
      floor(front, [0.45, length - 0.45], y, 0.08);

    // A tall panel of zinc fills the southern third of some of them.
    if (i % 2) {
      b.use(ZINC);
      patch(front, [0.4, length * 0.3], [foot + 0.3, 10], 0.1);
    }

    // Between this box and the next, a white post and the floors behind it.
    if (i === HARBOUR.length - 1) return;

    const between = new Elevation(b, back[1], HARBOUR[i + 1].back[0]);
    const middle = between.length / 2;

    b.use(PALE);
    between.block([middle - 0.24, middle + 0.24], [2.6, 12.7], 0.3, 0);
    between.block([middle - 0.9, middle + 0.9], [8.1, 8.45], 0.26, 0);

    for (const y of [
      [3.35, 3.75],
      [6.3, 6.7],
      [9.4, 9.85],
    ] satisfies Span[]) {
      floor(between, [0.3, middle - 0.3], y);
      floor(between, [middle + 0.3, between.length - 0.3], y);
    }
  });

  // The roof's white edge.
  b.use(WHITE);

  const eave = new Elevation(b, [13.2, 77.54], [-0.99, -55.76]);

  eave.block([0, eave.length], [12.72, 13.12], 0.24, -0.2);
}

/** The marina's side: shallow bays of balconies, and white posts between. */
function marinaSide(b: ModelBuilder) {
  MARINA.forEach(([from, to], i) => {
    const front = new Elevation(b, from, to);
    const { length } = front;

    b.use(ZINC);

    for (const u of [0, length - 0.3])
      front.block([u, u + 0.3], [3.4, 11], 0.14, -0.2);

    b.use(PALE);
    front.block([length / 2 - 0.15, length / 2 + 0.15], [3.4, 13], 0.1);

    for (const y of [
      [3.95, 4.45],
      [6.9, 7.25],
      [9.95, 10.4],
    ] satisfies Span[])
      floor(front, [0.32, length - 0.32], y);

    if (i === MARINA.length - 1) return;

    const between = new Elevation(b, to, MARINA[i + 1][0]);
    const middle = between.length / 2;

    b.use(PALE);

    for (const off of [-1.1, 0.75])
      between.block(
        [middle + off, middle + off + 0.35],
        [DOWN, 9.6],
        0.2,
        -0.6
      );

    b.use(WHITE);
    between.block([0.2, between.length - 0.2], [9.55, 9.95], 0.12, -0.6);
    between.block([0.2, between.length - 0.2], [6.95, 7.25], 0.12, -0.6);
  });

  b.use(WHITE);

  const eave = new Elevation(b, [-22.98, -58.8], [-8.53, 80.07]);

  eave.block([0, eave.length], [12.72, 13.12], 0.24, -0.2);
}

/** The tall block by the shore. */
function shoreBlock(b: ModelBuilder) {
  // Nine black fins, a little proud of the ones they cover.
  const line = new Elevation(b, [20.06, 107.52], [17.36, 83.2]);

  b.use(FIN);

  for (let i = 0; i < 9; i++) {
    const u = (line.length * i) / 8;

    line.moulding(
      [u - 0.23, u + 0.23],
      [
        [-0.72, 6.55],
        [0.44, 7.3],
        [0.86, 16.5],
        [-0.72, 16.5],
      ]
    );
  }

  const wall = new Elevation(b, [19.85, 116.22], [17.27, 82.55]);

  for (const [low, high] of [
    [6.5, 7],
    [9.05, 9.6],
    [11.85, 12.35],
    [14.95, 15.6],
  ]) {
    b.use(WHITE);
    wall.block([8.4, wall.length], [low, high], 0.1);
  }

  // Deep white balconies go round the corner that faces the shore.

  for (const [low, high] of [
    [6.9, 7.9],
    [9.95, 10.95],
    [13, 13.8],
  ])
    round(b, [low, high]);

  b.use(WHITE);

  // The flat roof that oversails it, and the plant on top.
  sweep(
    b,
    [
      [8.04, 118.2],
      [20.63, 116.83],
      [17.83, 91.17],
      [5.24, 92.55],
    ],
    [
      [-0.4, 18],
      [0.06, 18.04],
      [0.06, 18.44],
      [-0.4, 18.46],
    ]
  );
  sweep(
    b,
    [
      [6.92, 103.08],
      [12.1, 102.54],
      [11.06, 92.53],
      [5.89, 93.07],
    ],
    [
      [0.04, 18.4],
      [0.04, 21.2],
      [-0.2, 21.24],
    ]
  );

  // Raked columns under the balconies.
  b.use(PALE);

  for (const [x, z] of [
    [9.6, 117.2],
    [14.3, 116.7],
    [19, 116],
  ])
    b.cylinder([x, DOWN, z - 0.6], [x + 0.2, 7, z - 0.2], 0.24);
}

/** A white balcony front, its corners turned in a curve. */
function round(b: ModelBuilder, [low, high]: Span) {
  const line: Place[] = [
    [8.05, 112.2],
    [8.62, 117.25],
    [8.95, 117.62],
    [19.35, 116.5],
    [19.86, 115.95],
    [19.02, 108.5],
  ];

  b.use(WHITE);

  line.slice(1).forEach((end, i) => {
    const wall = new Elevation(b, line[i], end);

    wall.block([0, wall.length], [low, high], 0.16);
  });
}

/** Glazing set back under a roof: dark panes, some of them lit, and mullions. */
function glazed(b: ModelBuilder, line: Place[], [low, high]: Span) {
  line.slice(1).forEach((end, i) => {
    const wall = new Elevation(b, line[i], end);
    const panes = Math.max(1, Math.round(wall.length / 1.55));
    const step = wall.length / panes;

    for (let k = 0; k < panes; k++) {
      // Lit room by room, two or three panes together.
      const room = Math.floor(k / 2.5) + i * 5;

      b.use(GLASS, (room * 7 + 3) % 5 < 3 ? 0x747474 : 0x0c0c0c);
      patch(wall, [k * step, (k + 1) * step], [low, high], 0.03);
      b.use(k % 4 ? RAIL : WHITE);
      patch(
        wall,
        [k * step, k * step + (k % 4 ? 0.07 : 0.24)],
        [low, high],
        0.045
      );
    }
  });
}

/** The block out in the water: white floors, posts, and a rounded end. */
function prow(b: ModelBuilder) {
  const west = new Elevation(b, [-29.92, -100.61], [-25.98, -59.65]);

  const north: Place[] = [
    [-0.32, -69.03],
    [-2.93, -92.9],
    [-4.43, -98.5],
    [-7.57, -110.23],
    [-8.2, -111.2],
    [-8.89, -111.56],
    [-10.73, -111.52],
    [-19.46, -110.23],
    [-18.04, -104.15],
  ];

  for (const y of [
    [6.05, 6.55],
    [8.95, 9.65],
    [12.15, 12.9],
  ] satisfies Span[])
    floor(west, [0.2, west.length], y, 0.12);

  north.slice(1).forEach((end, i) => {
    const wall = new Elevation(b, north[i], end);
    const { length } = wall;
    const last = i === north.length - 2;

    for (const y of [
      [8.95, 9.65],
      [12.15, 12.9],
    ] satisfies Span[])
      floor(wall, [0, last ? 2.8 : length], y, 0.14, last ? 0 : 3);

    // The council's block stops short of the lowest floor.
    b.use(GLASS, 0x303030);
    wall.block([-0.4, length + 0.4], [6.5, 7.2], -0.55, -0.8, "upright");
    b.use(WHITE);
    wall.block([0, length], [6.05, 6.55], 0.14, last ? -0.6 : -2.6, "all");
  });

  // The other block's end, round to the first of its posts.
  const end: Place[] = [
    [-24.15, -102.41],
    [-29.33, -100.95],
    [-29.92, -100.61],
    [-30.36, -99.73],
  ];

  end.slice(1).forEach((to, i) => {
    const wall = new Elevation(b, end[i], to);

    for (const y of [
      [6.05, 6.55],
      [8.95, 9.65],
      [12.15, 12.9],
    ] satisfies Span[])
      floor(wall, [0, wall.length], y, 0.12);
  });

  // The photos are too blurred to count panes in at these two ends.
  for (const y of [
    [6.55, 8.95],
    [9.65, 12.15],
    [12.9, 14.13],
  ] satisfies Span[]) {
    glazed(b, end, y);
    glazed(b, [...north.slice(3, 8), [-18.82, -107.5]], y);
  }

  // The top floor's glass stands back from its balconies.
  glazed(
    b,
    [
      [-23.9, -102.23],
      [-19.84, -64.89],
    ],
    [13.14, 15.05]
  );
  glazed(
    b,
    [
      [-7, -66.6],
      [-11.18, -103.74],
    ],
    [13.14, 15.2]
  );
  glazed(
    b,
    [
      [-10.2, -103.9],
      [-11.3, -109.7],
      [-19.05, -109],
      [-17.95, -104.2],
    ],
    [13.14, 15.18]
  );

  // White edges to the roofs over them.
  for (const line of [
    [
      [-1.81, -67.07],
      [-4.44, -91.9],
      [-9.5, -111.83],
      [-14.87, -111.04],
    ],
    [
      [-23.67, -100.13],
      [-28.95, -99.56],
      [-25.13, -64.61],
    ],
  ] satisfies Place[][])
    line.slice(1).forEach((end, i) => {
      const wall = new Elevation(b, line[i], end);

      b.use(WHITE);
      wall.block([0, wall.length], [15.2, 15.88], 0.07, -0.1);
    });

  terrace(b);

  // The posts lean out from the walls: white blocks over the council's.
  const post = (x: number, z: number, [dx, dz]: Place, low: number) => {
    const long = 1.12;

    const corner = (along: number, side: number, y: number): Vec => [
      x - dx * along - dz * side,
      y,
      z - dz * along + dx * side,
    ];

    const ring = (y: number) => [
      corner(-0.06, -0.25, y),
      corner(-0.06, 0.25, y),
      corner(long, 0.25, y),
      corner(long, -0.25, y),
    ];

    b.use(PALE);
    b.loft([ring(low), ring(14.35)]);
  };

  for (const [x, z] of [
    [-30.2, -96.32],
    [-29.58, -90.3],
    [-28.95, -84.27],
    [-28.3, -78.2],
    [-27.7, -72.12],
    [-27.02, -66.08],
    [-26.4, -60.05],
  ])
    post(x, z, [-0.95, -0.31], z > -74 ? DOWN : 5.4);

  for (const [x, z] of [
    [-0.24, -68.86],
    [-0.9, -74.93],
    [-1.58, -80.94],
    [-2.19, -87.05],
    [-2.93, -93],
    [-4.44, -98.64],
  ])
    post(x, z, [0.89, -0.46], 5.8);
}

/** What stands on the terrace at the end, under the roof's great overhang. */
function terrace(b: ModelBuilder) {
  const FLOOR = 3.46;
  const SOFFIT = 16.25;

  const [ne, nw]: Place[] = [
    [-11.6, -109.6],
    [-19.24, -109.3],
  ];

  // A pale wall under the lowest balconies, and a wide window onto the terrace.
  b.use(PALE);

  for (const [from, to] of [
    [[-10.6, -104.2], ne],
    [ne, nw],
    [nw, [-18.04, -104.15]],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, from, to);

    wall.block([0, wall.length], [FLOOR, 6.2], 0, -0.2);
  }

  const face = new Elevation(b, [-19.46, -110.23], [-18.04, -104.15]);

  b.use(GLASS, 0x606060);
  patch(face, [3.2, 5.9], [3.95, 5.4], 0.05);

  // Dark blades, on edge, over its three floors of windows.
  b.use(FIN);

  for (let i = 0; i < 12; i++) {
    const u = 2.95 + i * 0.275;

    face.block([u, u + 0.07], [5.55, 14.7], 0.5, 0.14, "all");
  }

  // One broad white strut leans out to hold the roof up.
  const ring = (
    y: number,
    [near, far]: Span,
    x: number,
    half: number
  ): Vec[] => [
    [x - half, y, near],
    [x + half, y, near],
    [x + half, y, far + 0.3],
    [x, y, far],
    [x - half, y, far + 0.3],
  ];

  b.use(0xd0d0d0);
  b.loft([
    ring(FLOOR, [-105.9, -107], -21, 0.2),
    ring(SOFFIT, [-109, -110.6], -20.9, 0.27),
  ]);
  b.use(PALE);
  b.cylinder([-24.1, FLOOR, -103.1], [-24.1, SOFFIT, -103.1], 0.22);

  // The roof's underside is white, and folded like paper.
  const fold: Vec = [-19.5, 15.75, -112];
  const above: Vec = [-19, 30, -110];

  const rim: Vec[] = [
    [-17.6, 16.05, -104.8],
    [-23.95, 16.12, -103.9],
    [-21, 16.12, -117.2],
    [-19.3, 16.12, -118.8],
    [-17.4, 16.05, -117.9],
    [-11.4, 16.05, -105],
  ];

  rim.forEach((from, i) => {
    b.use([0xf4f4f4, 0xe2e2e2, 0xd0d0d0][i % 3], 0x0c0c0c);
    b.triangle(above, from, rim[(i + 1) % rim.length], fold);
  });

  // Posts for the folded canopy, and a beam along its middle.
  b.use(WHITE);

  for (const along of [-2.5, 0, 2.5])
    for (const across of [-1, 1.1]) {
      const [x, z] = [
        -23.8 + 0.805 * along + 0.593 * across,
        -109.4 - 0.593 * along + 0.805 * across,
      ];

      b.cylinder([x, FLOOR, z], [x, 6.25, z], 0.09);
    }

  const middle = new Elevation(b, [-26.05, -107.75], [-21.55, -111.05]);

  middle.block([0, middle.length], [6.02, 6.16], 0.2, -0.2, "all");
  b.use(PALE);
  middle.block([-0.1, middle.length + 0.1], [3.3, 3.5], 0.2, -0.2);
}

/** Along the ridge towards the shore, and across it to the harbour's side. */
const ALONG: Place = [0.108, 0.9942];
const ACROSS: Place = [0.9942, -0.108];

/** Where the ridge is, this far along. */
const ridge = (z: number): Place => [-6.54 + 0.1085 * z, z];

/**
 * A flat piece on one slope of the roof, `off` from the ridge: half as wide
 * across it and along it as `half`, `y` high in its middle.
 */
function onRoof(
  b: ModelBuilder,
  z: number,
  off: number,
  half: Span,
  y: number,
  fall: number
) {
  const [x0, z0] = ridge(z);

  const corner = (i: number, k: number): Vec => {
    const across = off + i * half[0];
    const along = k * half[1];

    return [
      x0 + ACROSS[0] * across + ALONG[0] * along,
      y - Math.sign(off) * fall * i * half[0],
      z0 + ACROSS[1] * across + ALONG[1] * along,
    ];
  };

  b.polygon(
    [x0 + ACROSS[0] * off, y - 5, z0 + ACROSS[1] * off],
    [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
  );
}

/** Rooflights down the marina's slope, louvres down the harbour's. */
function roof(b: ModelBuilder) {
  const LIGHTS = [
    7.9, 9.35, 10.8, 14.1, 17.4, 19.25, 21.1, 23, 26.3, 28.2, 30, 31.9, 35.4,
    38.6, 40.1, 41.5, 44.8, 46.2, 47.6,
  ];

  for (const [z, off, y, fall] of [
    ...LIGHTS.map((z) => [z, -4.1, 14.38, 0.237]),
    ...[-96.7, -95.3].map((z) => [z, -2.85, 17.2, 0.147]),
    ...[-77.9, -76.1, -74.65, -72.7].map((z) => [z, -2.85, 17.22, 0.147]),
  ]) {
    b.use(PALE);
    onRoof(b, z, off, [1.35, 0.3], y + 0.08, fall);
    b.use(FIN, 0x181818);
    onRoof(b, z, off, [1.2, 0.16], y + 0.11, fall);
  }

  for (const [z, off, y, fall] of [
    [-83.3, 2.7, 17.35, 0.147],
    [-77.1, 2.7, 17.36, 0.147],
    [-52.6, 5, 13.5, 0.225],
    [-28.2, 5, 13.5, 0.225],
    [-3.7, 5, 13.5, 0.225],
    [20.7, 5, 14.2, 0.16],
    [45.2, 5, 14.17, 0.16],
    [69.8, 5, 13.68, 0.16],
  ]) {
    b.use(WHITE);
    onRoof(b, z, off, [0.95, 2.6], y + 0.09, fall);
    b.use(FIN);

    for (let k = 0; k < 14; k++)
      onRoof(b, z + (k - 6.5) * 0.36, off, [0.85, 0.09], y + 0.12, fall);
  }

  // Openings to the sky over the end block's balconies, three to a bay.
  b.use(ZINC);

  for (const [from, to, y] of [
    [[-27.72, -97.2], [-24.3, -66], 15.88],
    [[-2.95, -69], [-5.2, -90.5], 16],
  ] satisfies [Place, Place, number][]) {
    const line = new Elevation(b, from, to);
    const bays = Math.round(line.length / 6.05);

    for (let i = 0; i < bays * 3; i++) {
      const u = ((i + 0.5) * line.length) / (bays * 3);
      const near = line.at([u - 0.72, y, 0.55]);
      const far = line.at([u + 0.72, y, 0.55]);

      b.polygon(line.at([u, y - 3, 0]), [
        near,
        far,
        line.at([u + 0.72, y, -0.55]),
        line.at([u - 0.72, y, -0.55]),
      ]);
    }
  }
}

/** The old terminal's spire, on a long six-sided lantern of pale glass. */
function spire(b: ModelBuilder) {
  const place = (along: number, across: number, y: number): Vec => [
    SPIRE[0] + ALONG[0] * along + ACROSS[0] * across,
    y,
    SPIRE[1] + ALONG[1] * along + ACROSS[1] * across,
  ];

  const lantern = (y: number, more = 0): Vec[] => [
    place(3.15 + more, 0, y),
    place(1.75 + more / 2, 2.15 + more, y),
    place(-1.75 - more / 2, 2.15 + more, y),
    place(-3.15 - more, 0, y),
    place(-1.75 - more / 2, -2.15 - more, y),
    place(1.75 + more / 2, -2.15 - more, y),
  ];

  const square = (y: number, half: number): Vec[] => [
    place(half, half, y),
    place(-half, half, y),
    place(-half, -half, y),
    place(half, -half, y),
  ];

  b.use(WHITE);
  b.loft([square(14, 1.49), square(15.45, 1.49)]);
  b.loft([lantern(15.4, 0.04), lantern(15.78, 0.04)]);
  b.use(PANE, 0x505050);
  b.loft([lantern(15.78), lantern(17.95)], { caps: false });
  b.use(WHITE);
  b.loft([lantern(17.92, 0.05), lantern(18.35, 0.05)]);

  // Its glass is in tall sheets.
  b.use(RAIL);

  const corners = lantern(15.78, 0.015);

  corners.forEach(([x, , z], i) => {
    const [X, , Z] = corners[(i + 1) % corners.length];
    const wall = new Elevation(b, [X, Z], [x, z]);

    for (let k = 0; k < 3; k++)
      patch(
        wall,
        [(wall.length * k) / 3 - 0.02, (wall.length * k) / 3 + 0.03],
        [15.78, 17.95],
        0.01
      );
  });

  // The needle's foot sweeps out to four corners.
  b.use(0xd4d4d4, 0x202020);
  b.loft([
    square(18.35, 1.85),
    square(18.5, 1.8),
    square(18.85, 1.4),
    square(19.35, 1.02),
    square(19.85, 0.75),
    square(20.4, 0.6),
    square(27, 0.33),
    square(34.16, 0.04),
  ]);
}

export const clydeQuayWharf: Civic = {
  id: "clydeQuayWharf",
  name: "Clyde Quay Wharf",
  osm: 103734012,
  site: [1749542.3, 5427575.8, 2.7],
  // The council's own spire, three thin triangles on a box.
  gone: [
    {
      outline: [
        [-5.7, 25],
        [-5.4, 29.3],
        [-0.7, 28.9],
        [-1.1, 24.7],
      ],
      high: 36,
    },
    // A wall under the canopy, which stands on posts.
    {
      outline: [
        [-26.4, -108],
        [-21.85, -111.4],
        [-21.2, -110.85],
        [-25.8, -107.4],
      ],
      high: 6.2,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    harbourSide(b);
    marinaSide(b);
    shoreBlock(b);
    prow(b);
    roof(b);
    spire(b);

    return { solid: b.build() };
  },
};

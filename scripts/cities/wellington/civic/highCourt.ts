import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { rod } from "./majesticCentre";
import { along, type Place, sub, unit } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington High Court, on the corner of Molesworth Street, with Environment
// House behind it. The council's block has the court's floors as ledges with
// nothing between them but a wall 3 m back: these are the blank concrete panels
// that fill the gaps, the screens of glass blocks and the round columns at the
// corners they leave open, the ribbed metal roof, the glass porch's steel
// frame and the green pergola along the street.
//
// Off Alixun's photos from the street on Panoramax, April 2025, which the
// panels, the glass blocks and the southern column were measured from. The
// porch and the west corner are off a photo on Wikimedia Commons of 2022.
//
// Guessed: that the south-west front is the same at both ends, how far apart
// the pergola's posts are, and how much of the porch is lit.

const PANEL = 0x9c9c9c;
const BAND = 0x8c8c8c;
const JOINT = 0x565656;
const BASE = 0x464646;
const METAL = 0x5e5e5e;
const SEAM = 0x747474;
const BLOCKS = 0x868686;
const GREEN = 0x4e4e4e;
const STEEL = 0xa8a8a8;
const LEDGE = 0xb0b0b0;
const PIER = 0x565656;

/** The storeys between the ledges. */
const STOREYS: Span[] = [
  [0.25, 3.9],
  [4.75, 8.42],
];

/** The ledges' corners, from the west round to the east. */
const WEST: Place = [-8.8, 28.7];
const SOUTH: Place = [7.6, 47];
const EAST: Place = [20.15, 47.7];
const FAR: Place = [28.2, 40.1];

/** The wall behind them, where the corners are open. */
const BACK: [Place, Place] = [
  [-8.5, 24.35],
  [11.9, 47.15],
];

const CORNERS: Place[] = [BACK[0], WEST, SOUTH, EAST, FAR, [28.45, 36.6]];

/** The plain walls to the east and north. */
const PLAIN: [Place, Place][] = [
  [
    [28.7, 32.5],
    [25.9, 29.3],
  ],
  [
    [25.9, 29.3],
    [26.4, 18],
  ],
  [
    [26.4, 18],
    [22.4, 13.5],
  ],
  [
    [22.4, 13.5],
    [23.2, 0.4],
  ],
  [
    [20.2, -1],
    [20.9, -15.8],
  ],
  [
    [20.9, -15.8],
    [17.4, -19.7],
  ],
  [
    [16.6, -25.95],
    [-6.5, -27.2],
  ],
];

/** Concrete panels between the joints at `us`, a little inside the ledges. */
function panels(b: ModelBuilder, e: Elevation, us: number[], v = -0.1) {
  for (const [low, high] of STOREYS) {
    b.use(JOINT);
    e.block([us[0], us[us.length - 1]], [low, high], v - 0.03, v - 0.3);
    b.use(PANEL);

    for (let i = 1; i < us.length; i++)
      e.face(
        [
          [us[i - 1] + 0.03, low, v],
          [us[i] - 0.03, low, v],
          [us[i] - 0.03, high - 0.05, v],
          [us[i - 1] + 0.03, high - 0.05, v],
        ],
        [0, 0, 1]
      );
  }
}

/** A screen of glass blocks between two storeys' floors. */
function screen(
  b: ModelBuilder,
  glass: PaneBuilder,
  e: Elevation,
  [l, r]: Span
) {
  for (const [k, [low, high]] of STOREYS.entries()) {
    e.glaze(
      glass,
      { u: [l, r], y: [low, high] },
      { v: 0.12, across: 2, rise: 1.8, lit: 1, glow: 0x5c, seed: l + k }
    );

    b.use(BLOCKS, 0x101010);
    e.row([l, r], [low, high], 0.14, 0.3, 0.05);

    for (let y = low + 0.3; y < high - 0.1; y += 0.3)
      e.face(
        [
          [l, y, 0.14],
          [r, y, 0.14],
          [r, y + 0.05, 0.14],
          [l, y + 0.05, 0.14],
        ],
        [0, 0, 1]
      );
  }
}

function court(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Elevation(b, WEST, SOUTH);
  const back = new Elevation(b, ...BACK);
  const south = new Elevation(b, SOUTH, EAST);
  const east = new Elevation(b, EAST, FAR);
  const [l, r] = [6.9, 17.7];

  panels(b, front, [l, l + 2.7, l + 5.4, l + 8.1, r]);
  panels(b, south, [4.35, 5.9, 8.3, 10.6, south.length]);
  panels(b, east, [0, 2.2, 4.4, 6.6, 8.8, east.length]);
  panels(b, new Elevation(b, FAR, CORNERS[5]), [0, 3.4]);

  // The walls that slant back from the middle to the glass.
  const [first, last] = [5.6, 25];

  const left = new Elevation(b, back.place(first, 0.1), front.place(l, -0.1));
  const right = new Elevation(b, front.place(r, -0.1), back.place(last, 0.1));
  const [a, c] = [left.length, right.length];
  panels(b, left, [0, a / 2 - 0.4, a - 0.8, a], 0);
  panels(b, right, [0, 0.8, c / 2 + 0.4, c], 0);

  for (const span of [
    [0.9, first],
    [last, 29.7],
  ] as const)
    screen(b, glass, back, span);

  b.use(PANEL);

  for (const [x, z] of [WEST, SOUTH])
    b.cylinder([x, -3.8, z], [x, 8.42, z], 0.42);

  // It's painted dark under the lowest ledge.
  b.use(BASE);
  back.block([0, back.length], [-4, -0.8], 0.04);
  south.block([4.3, 9.2], [-4, -0.8], 0.03);
  south.block([9.2, south.length], [-4, -0.8], -0.3, -0.5);
  east.block([0, east.length], [-4, -0.8], -0.3, -0.5);

  // Each ledge is a slightly darker band, and the top one's a parapet.
  b.use(BAND);

  for (let i = 1; i < CORNERS.length; i++) {
    const e = new Elevation(b, CORNERS[i - 1], CORNERS[i]);

    for (const [low, high] of [
      [-0.8, 0.3],
      [3.87, 4.8],
      [8.4, 10.42],
    ])
      e.block([-0.03, e.length + 0.03], [low, high], 0.04);
  }

  b.use(STEEL);

  for (let i = 2; i < CORNERS.length; i++) {
    const e = new Elevation(b, CORNERS[i - 1], CORNERS[i]);
    const posts = Math.max(1, Math.round(e.length / 2.4));
    rod(b, e.at([0, 10.75, -0.12]), e.at([e.length, 10.75, -0.12]), 0.025);

    for (let k = 0; k < posts; k++) {
      const u = (e.length * k) / posts;
      e.block([u - 0.02, u + 0.02], [10.4, 10.75], -0.1, -0.14, "upright");
    }
  }

  // The floors carry on round the plain walls to the east as joints.
  b.use(JOINT);

  for (const [p, q] of PLAIN) {
    const e = new Elevation(b, p, q);

    for (const y of [0.3, 3.87, 4.8, 8.4, 9.4])
      e.block([0, e.length], [y - 0.025, y + 0.025], 0.03, 0, "upright");
  }
}

/** The metal roofs' feet and tops, corner for corner. */
const ROOFS: [Place[], Place[], Span][] = [
  [
    [
      [-6.1, -5.2],
      [-7.8, 23.9],
      [12.2, 46.5],
      [16.1, 46.7],
      [27.6, 36.4],
      [27.7, 32.9],
      [24.9, 29.8],
      [25.5, 18.4],
      [21.6, 14],
      [21.9, 10],
    ],
    [
      [-4.5, -5.1],
      [-6.1, 23.5],
      [13.2, 45],
      [15.6, 45.1],
      [26.2, 35.6],
      [26.3, 33.3],
      [23.4, 30.2],
      [24, 18.9],
      [20, 14.4],
      [20.3, 10],
    ],
    [13.5, 15.7],
  ],
  [
    [
      [-4.3, 9.3],
      [-3.7, -6],
      [-19.6, -6.8],
      [-18.7, -27.1],
      [-11.2, -26.7],
    ],
    [
      [-3, 7.9],
      [-2.3, -7.3],
      [-18.1, -8.1],
      [-17.1, -25.4],
      [-11.3, -24.9],
    ],
    [15.9, 18.25],
  ],
  [
    [
      [-6.2, -26.3],
      [16, -25.4],
      [16.9, -24.3],
      [16.7, -19.2],
      [20.1, -15.4],
      [19.2, -0.1],
    ],
    [
      [-6.1, -24.6],
      [15.3, -23.6],
      [15.3, -23.55],
      [15.1, -19],
      [18.6, -14.9],
      [17.8, 1.1],
    ],
    [15.9, 18.2],
  ],
];

function roof(b: ModelBuilder) {
  for (const [feet, tops, [low, high]] of ROOFS)
    for (let i = 1; i < feet.length; i++) {
      const ends = [feet[i - 1], feet[i], tops[i], tops[i - 1]];
      const way = unit(sub(ends[1], ends[0]));

      // Out from the roof: away from its top.
      const over = sub(ends[0], ends[3]);
      const side = way[1] * over[0] - way[0] * over[1] > 0 ? 1 : -1;
      const out: Place = [way[1] * side, -way[0] * side];

      const at = (p: Place, y: number, lift: number): Vec => [
        p[0] + out[0] * lift,
        y + lift,
        p[1] + out[1] * lift,
      ];

      const inside: Vec = [
        ends[2][0] - out[0] * 20,
        low - 20,
        ends[2][1] - out[1] * 20,
      ];

      b.use(METAL);

      b.quad(
        inside,
        at(ends[0], low, 0.05),
        at(ends[1], low, 0.05),
        at(ends[2], high, 0.05),
        at(ends[3], high, 0.05)
      );

      const [foot, top] = [
        Math.hypot(...sub(ends[1], ends[0])),
        Math.hypot(...sub(ends[2], ends[3])),
      ];

      const ribs = Math.round(foot / 0.62);
      b.use(SEAM);

      for (let k = 0; k <= ribs; k++) {
        const t = k / ribs;
        const p = along(ends[0], sub(ends[1], ends[0]), t);

        const q =
          top < 0.5 ? ends[3] : along(ends[3], sub(ends[2], ends[3]), t);

        const strip = (d: number, lift: number) =>
          [
            at(along(p, way, d), low, lift),
            at(along(q, way, d), high, lift),
          ] as const;

        const ridge = strip(0, 0.11);

        for (const d of [-0.035, 0.035]) {
          const edge = strip(d, 0.05);
          const under = strip(-d * 9, -0.5);

          b.quad(under[0], edge[0], edge[1], ridge[1], ridge[0]);
        }
      }
    }
}

/** The porch: a glass vault on a steel frame, over the way in. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const [l, r]: Place[] = [
    [-12.75, -3.1],
    [-13.65, 12.75],
  ];

  const e = new Elevation(b, l, r);

  // Out from the front's line, and up.
  const vault: Span[] = [
    [0.42, 8.46],
    [-1.05, 10.47],
    [-3.95, 10.47],
    [-5.65, 8.76],
  ];

  b.use(0x4a4a4a, 0x2a2a2a);

  for (let i = 1; i < vault.length; i++) {
    const [[v, y], [w, z]] = [vault[i - 1], vault[i]];

    e.face(
      [
        [0, y, v],
        [e.length, y, v],
        [e.length, z, w],
        [0, z, w],
      ],
      [0, 1, i === 1 ? 0.6 : i === 3 ? -0.6 : 0]
    );
  }

  b.use(STEEL);
  const frames = 9;

  for (let k = 0; k <= frames; k++) {
    const u = (e.length * k) / frames;

    for (let i = 1; i < vault.length; i++)
      rod(
        b,
        e.at([u, vault[i - 1][1] + 0.05, vault[i - 1][0]]),
        e.at([u, vault[i][1] + 0.05, vault[i][0]]),
        0.05
      );

    e.block([u - 0.06, u + 0.06], [-0.3, 8.4], 0.14, 0, "upright");
  }

  const rails: Span[] = [...vault, [-0.3, 9.47], [-2.5, 10.47], [-4.8, 9.6]];

  for (const [v, y] of rails)
    rod(b, e.at([0, y + 0.06, v]), e.at([e.length, y + 0.06, v]), 0.05);

  for (const y of [2.6, 5.4, 8.2])
    e.block([0, e.length], [y, y + 0.14], 0.16, 0);

  // Its end towards the street corner, in the shape of the vault.
  const end = new Elevation(b, r, [-8, 13.05]);

  for (const [u, high] of [
    [0.05, 8.9],
    [1.3, 10.3],
    [2.75, 10.3],
    [4.15, 10.2],
    [5.6, 8.7],
  ])
    end.block([u - 0.06, u + 0.06], [-0.3, high], 0.14, 0, "upright");

  for (const y of [2.6, 5.4, 8.2]) end.block([0, 5.65], [y, y + 0.14], 0.16, 0);

  // Doors, and a light over them.
  e.glaze(
    glass,
    { u: [6.2, 9.8], y: [-0.1, 2.5] },
    { v: 0.1, across: 4, lit: 1, glow: 0x9c }
  );

  b.use(PANEL, 0xffffff);
  e.block([6.4, 9.6], [2.62, 2.72], 0.3, 0.1);
}

/** The green pergola: tilted blades on two tubes, and posts that carry on up. */
function pergola(
  b: ModelBuilder,
  line: Vec[],
  wide: number,
  ground: (t: number) => number
) {
  const [p, q] = line;
  const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
  const way: Place = [(q[0] - p[0]) / length, (q[2] - p[2]) / length];

  // `v` is from its street side in towards the building.
  const at = (u: number, v: number, up: number): Vec => {
    const t = u / length;

    return [
      p[0] + way[0] * u + way[1] * v,
      p[1] + (q[1] - p[1]) * t + up,
      p[2] + way[1] * u - way[0] * v,
    ];
  };

  b.use(GREEN);

  for (const v of [0.35, wide - 0.5])
    rod(b, at(0, v, -0.12), at(length, v, -0.12), 0.08);

  const blades = Math.round(length / 0.6);

  for (let k = 0; k <= blades; k++) {
    const u = (length * k) / blades;

    const blade: [Vec, Vec, Vec, Vec] = [
      at(u - 0.15, 0, -0.03),
      at(u - 0.15, wide, -0.03),
      at(u + 0.13, wide, 0.13),
      at(u + 0.13, 0, 0.13),
    ];

    b.quad(at(u + 2, wide / 2, -3), ...blade);
    b.quad(at(u - 2, wide / 2, 3), ...blade);
  }

  const posts = Math.max(2, Math.round(length / 4.6));

  for (let k = 0; k <= posts; k++) {
    const u = 0.4 + ((length - 0.8) * k) / posts;
    const foot = at(u, wide - 0.5, 0);
    foot[1] = ground(u / length) - 0.2;
    b.cylinder(foot, at(u, wide - 0.5, 0), 0.11);
    rod(b, at(u, wide - 0.5, 0), at(u, wide + 0.15, 1.35), 0.1);
    rod(b, at(u, wide + 0.05, 1.1), at(u, 0.35, 0.05), 0.02);
  }
}

/** Environment House: its piers, and the pale panels under its windows. */
function neighbour(b: ModelBuilder) {
  const e = new Elevation(b, [24.1, -26.4], [22.92, -6.1]);
  const angled = new Elevation(b, [22.92, -6.1], [24.9, 6.4]);
  const rows = [30, 26.6, 23.3, 19.9, 16.55];

  for (const [wall, piers] of [
    [e, [0.6, 5.6, 10.55, 15.5, 20.2]],
    [angled, [0.2, 4.1, 8, 12.1]],
  ] as const) {
    b.use(PIER);

    for (const u of piers)
      wall.block([u - 0.4, u + 0.4], [12, 30.4], 0.28, 0, "upright");

    for (const [k, top] of rows.entries()) {
      const sill = top - (k ? 1.75 : 2.05);

      for (let i = 1; i < piers.length; i++) {
        const span: Span = [piers[i - 1] + 0.4, piers[i] - 0.4];
        b.use(LEDGE);
        wall.block(span, [sill - 0.95, sill - 0.05], 0.2);
      }
    }

    b.use(PIER);

    wall.moulding(
      [-0.1, wall.length + 0.1],
      [
        [0, 30.2],
        [0.7, 30.45],
        [0.7, 30.62],
        [0, 30.75],
      ]
    );
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  court(b, glass);
  roof(b);
  porch(b, glass);
  neighbour(b);

  pergola(
    b,
    [
      [-37.3, 5.8, -27.4],
      [-11.2, 2.35, 29.9],
    ],
    2.7,
    (t) => 2.5 - 4.8 * t
  );

  pergola(
    b,
    [
      [5.6, 0.2, 59.4],
      [58.6, 0.15, 30.5],
    ],
    2.6,
    () => -3.5
  );

  pergola(
    b,
    [
      [-4.9, 0.2, 43.9],
      [2.6, 0.2, 58.4],
    ],
    2.6,
    () => -3.3
  );

  return { solid: b.build(), glass: glass.build() };
}

export const highCourt: Civic = {
  id: "highCourt",
  name: "Wellington High Court",
  osm: 258707211,
  site: [1748929.9, 5428847.9, 6.2],
  // The pergolas, which are thin solid roofs on the block.
  gone: [
    {
      outline: [
        [-37.5, -27.6],
        [-34.6, -27.3],
        [-9.3, 27.2],
        [-8.9, 28.5],
        [-11.2, 30],
      ],
      high: 6,
    },
    {
      outline: [
        [-5.1, 43.9],
        [-2.5, 42.6],
        [3.9, 56.2],
        [5.4, 56.7],
        [57.7, 28],
        [59, 30.4],
        [5.6, 59.5],
        [1.4, 58.1],
      ],
      high: 0.35,
    },
  ],
  create: build,
};

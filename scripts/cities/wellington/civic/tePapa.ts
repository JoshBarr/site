import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Bend, Front, type Hole, painted, type Spot } from "./joinery";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { widthOf } from "./letters";
import { harbourEnd, harbourGone } from "./tePapaMarae";
import {
  BASALT,
  CONCRETE,
  CREAM,
  DARK_STONE,
  LIT,
  PALE_STONE,
  panes,
  roll,
  TAN,
  WHITE,
  ZINC,
} from "./tePapaParts";
import type { Civic } from "./types";

// Te Papa Tongarewa, the Museum of New Zealand (Jasmax, 1998): cream walls,
// round at one end, on both sides of a long dark one of basalt.
//
// The block has the shapes, but for what's open under them: its brim, canopies
// and eaves go down to the ground. So what's added is mostly on their faces:
// the cream and the odd darker stones, the brim's slats and the pennants under
// it, the way in and its folded canopy, the two great openings at the dark
// wall's end, the struts under the roof on Cable Street, its sign, and the
// awning and round window on the harbour side.
//
// It's all off photos on Wikimedia Commons: Ulrich Lange's of the front (2009)
// and from across the harbour (2010), Tom Ackroyd's of the corner (2020),
// rheins's of the way in (2013), Ballofstring's of the dark wall square on
// (2018), Neil Stewart's of the round end (2011), Michael Coghlan's of the
// sign (2016), and Andrew McMillan's from the harbour (about 2000). Each
// was measured by the camera that fits the block's own corners. The darker
// stones are where they are in life on the front part of the dark wall, and
// past that they're only like it. Guesses: how deep the canopy's wing goes
// over the cream wall, and the panels' greys on Cable Street. The end towards the
// sea is in tePapaMarae.ts, and the rest of the dark wall in tePapaHarbour.ts. The deck and stairs outside, and the lagoon's
// rooms, are the waterfront's (src/components/scene/port).

const JOINT = 0x8a8a8a;
const SHADE = 0x3a3a3a;
const STEEL = 0x464646;
const PIPE = 0xc0c0c0;
const LAMP = 0x808080;

/** The round end's outside, from the harbour corner to the way in. */
const ROUND: Place[] = [
  [-80.33, -22.38],
  [-78.01, -1.29],
  [-77.32, 0.92],
  [-76.54, 2.66],
  [-75.22, 4.45],
  [-73.9, 5.86],
  [-72, 7.36],
  [-70.34, 8.18],
  [-68.1, 9],
  [-66.2, 9.3],
  [-64.3, 9.4],
  [-62, 9.2],
];

/** And over the brim, where it's set back. */
const OVER: Place[] = [
  [-77.78, -22.7],
  [-75.67, -2.19],
  [-75.18, -0.7],
  [-74.76, 0.5],
  [-73.6, 2.5],
  [-72.4, 3.9],
  [-70.9, 5.1],
  [-69.4, 5.9],
  [-67.5, 6.6],
  [-65.6, 6.9],
  [-64, 6.9],
  [-62.1, 6.6],
  [-60, 6],
];

/** How high the brim is, and the top of the wall. */
const BRIM = 21.7;
const TOP = 23.78;

const COURSE = { off: 0.05, course: 1.9 };

function roundEnd(b: ModelBuilder, glass: PaneBuilder) {
  const round = new Bend(b, glass, ROUND);
  const over = new Bend(b, glass, OVER);

  round.fronts.forEach((front, i) => {
    const end = front.length;

    // The bake's windows are holes in it: a tall one, and a band all round.
    const holes: Hole[] =
      i === 0
        ? [
            [1.98, 6.2, 10.66, 17.46],
            [6.2, end, 10.66, 12.2],
            [1.98, 6.25, 5.24, 7.76],
          ]
        : i < 9
          ? [[0, end, 10.72, 12.22]]
          : [];

    front.clad(CREAM, [0, end], [-0.6, BRIM], holes, COURSE);
  });

  for (const front of over.fronts)
    front.clad(CREAM, [0, front.length], [BRIM, TOP], [], COURSE);

  const first = round.fronts[0];
  first.window([8.2, 11.1], [1.5, 2.45], {
    trim: JOINT,
    across: 2,
    up: 1,
    lit: LIT,
    sill: false,
  });

  // The corner by the harbour, and the step to the brim's edge.
  const corner = new Front(b, glass, [-78.87, -32.93], [-77.78, -22.6]);
  corner.clad(
    CREAM,
    [0, corner.length],
    [-0.6, TOP],
    [3.14, 8.34, 12.74, 18.04].map((y) => [2.56, 6.8, y, y + 1.22]),
    COURSE
  );
  const step = new Front(b, glass, [-77.7, -22.72], [-80.33, -22.38]);
  step.clad(CREAM, [0, step.length + 0.05], [-0.6, BRIM], [], COURSE);

  // The brim's slats, on arms.
  for (const out of [0.35, 0.85, 1.35, 1.85])
    round.mould(
      PIPE,
      [0, 31],
      [
        [out, BRIM - 0.12],
        [out + 0.13, BRIM - 0.12],
        [out + 0.13, BRIM],
        [out, BRIM],
      ]
    );

  for (let u = 0.1; u < 31.1; u += 3.1) {
    b.use(PIPE);
    b.loft(
      [0, 2].map((out) =>
        [
          [-0.06, -0.3 + out * 0.06],
          [0.06, -0.3 + out * 0.06],
          [0.06, -0.12],
          [-0.06, -0.12],
        ].map(([side, y]): Vec => round.at(u + side, BRIM + y, out))
      )
    );
  }

  // Pennants under it, one of them white.
  for (let i = 0; i < 16; i++) {
    const u = 10.4 + i * 1.32;
    round.shape(
      i === 6 ? 0xf0f0f0 : 0x868686,
      [
        [u - 0.52, 20.1],
        [u, 17.9],
        [u + 0.52, 20.1],
      ],
      0.08
    );
  }

  shop(b, glass, round);
}

/** The shop's windows, under a lip that sticks out. */
function shop(b: ModelBuilder, glass: PaneBuilder, round: Bend) {
  const [l, r] = [18.6, 33.2];
  round.mould(
    CONCRETE,
    [l, r],
    [
      [0, 4.15],
      [2, 4.3],
      [2, 4.95],
      [0, 4.95],
    ]
  );

  // On the wall, and on the block's box in front of it.
  const faces = [
    new Front(b, glass, [-78.15, -0.55], [-78.1, 0.62]),
    new Front(b, glass, [-78.1, 0.62], [-76.52, 3.02]),
    new Front(b, glass, [-76.52, 3.02], [-75.5, 4.02]),
    ...round.fronts.slice(5, 8),
  ];

  for (const front of faces)
    panes(b, glass, front, [0.05, front.length - 0.05], 0.3, () => 4.1, {
      across: 1,
      rise: 0,
      lit: 0xb0b0b0,
      off: 0.07,
    });

  for (const u of [21.3, 25.2, 28.6]) {
    const [x, , z] = round.at(u, 0, 1.4);
    b.use(CONCRETE);
    b.cylinder([x, -0.6, z], [x, 4.2, z], 0.2);
  }
}

/** The cream walls on the harbour: the awning's, and the banded one. */
function harbourSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-33.36, -12.72], [-78.87, -32.93]);
  front.clad(
    CREAM,
    [0, front.length],
    [-0.6, TOP],
    [
      [9.1, 40.6, 14.86, 16.28],
      [40.6, 44.8, 14.76, 18.88],
      [8.5, 41.5, -1, 11.4],
    ],
    COURSE
  );

  // The glass under the awning, which the block has out at its edge.
  const face = new Front(b, glass, [-41.32, -19.93], [-71.65, -33.57]);
  const end = face.length;
  panes(b, glass, face, [0.2, end - 0.2], 3.5, () => 10.9, {
    across: 14,
    rise: 1.85,
  });
  face.panel(0xa8a8a8, [0, end], [10.9, 11.75], 0.04);

  for (const u of [6, 14, 22, 30])
    face.box(CONCRETE, [u - 0.3, u + 0.3], [-0.6, 10.9], [0, 0.6]);

  const slat = 1.55;

  for (let u = 0; u < end - 0.5; u += slat) {
    // Each of its leaves is tipped, so its edge is a row of teeth.
    b.use(0x9c9c9c);
    b.loft(
      [0, slat].map((du): Vec[] => {
        const y = 11.95 + (du ? 0.4 : 0);

        return [
          face.at(u + du, y, -1.2),
          face.at(u + du, y - 0.75, 2.4),
          face.at(u + du, y - 0.67, 2.4),
          face.at(u + du, y + 0.08, -1.2),
        ];
      })
    );
    face.bar(0x8c8c8c, [u, 13.2, -0.2], [u, 11.4, 2], 0.05);
  }

  // The next wall along is in pale and darker bands.
  const banded: Place[] = [
    [-15.87, -33.56],
    [-23.59, -21.84],
    [-27.66, -16.48],
    [-32.08, -11.75],
    [-35.9, -7.97],
  ];

  const wall = new Bend(b, glass, banded);

  for (let row = 0; row < 13; row++)
    wall.band(
      row % 2 ? TAN : CREAM,
      [0, wall.length],
      () => -0.6 + row * 1.88,
      () => Math.min(-0.6 + row * 1.88 + 1.84, 23.55),
      0.05
    );

  // A rail of glass along its roof.
  for (let u = 0.6; u < wall.length; u += 3) {
    const [x, , z] = wall.at(u, 0, -0.7);
    b.use(PIPE);
    b.box([x - 0.05, 23.5, z - 0.05], [x + 0.05, 25.3, z + 0.05]);
  }

  wall.mould(
    PIPE,
    [0.6, wall.length],
    [
      [-0.76, 25.2],
      [-0.64, 25.2],
      [-0.64, 25.32],
      [-0.76, 25.32],
    ]
  );

  roundWindow(b, glass);

  // Shades like shelves on the glass round its corner.
  const side = new Front(b, glass, [-6.84, -22.42], [-15.87, -33.56]);

  for (const y of [7.6, 9.9, 12.2, 14.5])
    side.mould(
      0xb4b4b4,
      [0.3, side.length + 0.9],
      [
        [0.02, y],
        [1.7, y + 0.55],
        [1.7, y + 0.63],
        [0.02, y + 0.12],
      ]
    );
}

/** The half-round window that looks out on the bush. */
function roundWindow(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-23.55, -26], [-29.35, -18.05]);
  const middle = front.length / 2;
  const half = 4.75;
  const [spring, crest] = [7.55, 12.3];
  const inner = front.arc([middle - 4.3, middle + 4.3], [spring, 11.85], 12);
  front.shape(
    0x343434,
    [[middle - 4.3, 3], ...inner, [middle + 4.3, 3]],
    0.3,
    0x747474
  );
  front.arch(
    0xa6a6a6,
    [middle - half, middle + half],
    [spring, crest],
    [-0.6, 0.75],
    0.45,
    { parts: 14 }
  );

  for (const way of [-1, 1])
    front.box(
      0xa6a6a6,
      [middle + way * half, middle + way * (half - 0.45)],
      [2.6, spring],
      [-0.6, 0.75]
    );

  // Louvres across it.
  for (let i = 0; i < 6; i++) {
    const y = 6.2 + i * 0.95;
    const rise = Math.max(y - spring, 0);
    const wide = Math.sqrt(4.25 * 4.25 - rise * rise);
    front.box(
      0x9a9a9a,
      [middle - wide, middle + wide],
      [y, y + 0.3],
      [0.34, 0.5]
    );
  }
}

/** The dark wall's own line, on its harbour side, from the city end back. */
const WALL = { from: [-58, 19.19], to: [-86.36, 43.4] } as const;

/** Darker stones, off the photo that's square on: left, right, foot, head. */
const STONES: Hole[] = [
  [0, 4.1, 24.05, 25.1],
  [9.78, 15.5, 23.45, 24.6],
  [4.09, 7.8, 21.71, 22.8],
  [13.54, 25.64, 20.9, 22.1],
  [17.5, 23.56, 18.53, 19.6],
  [7.7, 17.4, 15.75, 16.9],
  [21.56, 27.7, 15.06, 16.1],
  [3.92, 13.51, 13.96, 15.05],
  [15.48, 27.7, 13.12, 14.25],
  [13.52, 17.46, 8.15, 9.1],
  [29.98, 37.4, 22.7, 23.8],
  [27.8, 37.2, 12.55, 13.6],
  [35.3, 37.4, 18.15, 19.2],
  [34.9, 37.4, 9.62, 10.6],
  [34.6, 37.4, 6.78, 7.7],
];

/** Its windows. */
const WINDOWS: Hole[] = [
  [5.1, 12.35, 19.62, 21.14],
  [0.9, 3, 10.72, 12.2],
  [5.1, 12.35, 10.72, 12.24],
  [14.55, 21.8, 10.72, 12.24],
  [5.1, 12.35, 6.52, 7.84],
  [14.55, 21.8, 6.52, 7.84],
];

/** The two openings, one over the other. */
const OPENINGS: Hole[] = [
  [27.8, 35, 15.4, 22.1],
  [27.8, 34.4, 6.1, 12.35],
];

function darkWall(b: ModelBuilder, glass: PaneBuilder) {
  // The block's is in pieces, one behind another, so this is out past them all.
  const line = new Front(b, glass, WALL.from, WALL.to);
  const far = 37.4;
  const wall = new Front(b, glass, line.place(0, 0.95), line.place(far, 0.95));
  const brow = 24.2;

  const top: Spot[] = [
    [0, 25.7],
    [13.5, 25.95],
    [18, 25.5],
    [22.5, 25.1],
    [far, brow],
  ];

  wall.clad(BASALT, [0, far], [-1.2, brow], OPENINGS, {
    off: 0,
    course: 1.02,
    joint: 0.04,
  });
  wall.clad(0x3c3c3c, [0, far], [-1.2, brow], OPENINGS, { off: -0.04 });
  wall.shape(BASALT, [[0, brow], [far, brow], ...top.slice(0, 4).reverse()], 0);

  // Its top.
  b.use(BASALT);

  for (let i = 1; i < top.length; i++) {
    const [p, q] = [top[i - 1], top[i]];
    b.quad(
      wall.at(p[0], 15, -0.5),
      wall.at(p[0], p[1], 0),
      wall.at(q[0], q[1], 0),
      wall.at(q[0], q[1], -1.1),
      wall.at(p[0], p[1], -1.1)
    );
  }

  for (const [l, r, low, high] of STONES)
    wall.panel(DARK_STONE, [l, r], [low, high], 0.03);

  for (const [l, r, low, high] of WINDOWS) {
    wall.panel(0x8c8c8c, [l - 0.1, r + 0.1], [low - 0.1, high + 0.1], 0.045);
    panes(b, glass, wall, [l, r], low, () => high, {
      across: Math.max(2, Math.round((r - l) / 1.2)),
      rise: 0,
      off: 0.06,
    });
  }

  for (const [l, r, low, high] of OPENINGS) {
    // The block has a roof's edge just behind the upper one.
    const deep = low > 15 ? -0.03 : -0.3;
    wall.panel(SHADE, [l, r], [low, high], deep);
    const middle = [(l + r) / 2, (low + high) / 2];

    // Its four sides look in.
    for (const [p, q, tone] of [
      [[l, low], [r, low], PALE_STONE],
      [[r, low], [r, high], 0x4c4c4c],
      [[r, high], [l, high], SHADE],
      [[l, high], [l, low], SHADE],
    ] as const) {
      const away = [
        2 * ((p[0] + q[0]) / 2) - middle[0],
        2 * ((p[1] + q[1]) / 2) - middle[1],
      ];

      b.use(tone);
      b.quad(
        wall.at(away[0], away[1], -0.2),
        wall.at(p[0], p[1], 0),
        wall.at(q[0], q[1], 0),
        wall.at(q[0], q[1], deep),
        wall.at(p[0], p[1], deep)
      );
    }
  }

  towerEnd(b, glass, wall.place(far));
  eave(b, glass);
}

/** The end of the dark wall on Cable Street, two stones wide, and its back. */
function towerEnd(b: ModelBuilder, glass: PaneBuilder, corner: Place) {
  const back: Place = [-83.82, 47.01];
  const end = new Front(b, glass, corner, back);
  const side = new Front(b, glass, back, [-76.4, 40.8]);
  const tones = [BASALT, DARK_STONE, BASALT, 0x4c4c4c, PALE_STONE, BASALT];

  for (const [front, top, seed] of [
    [end, 24.2, 11],
    [side, 24.2, 53],
  ] as const) {
    const stones = Math.max(2, Math.round(front.length / 2.5));
    const wide = front.length / stones;

    for (let row = 0; row < 24; row++) {
      const low = -1.2 + row * 1.06;

      for (let i = 0; i < stones; i++)
        front.panel(
          tones[Math.floor(roll(seed + row * 17 + i * 5) * tones.length)],
          [i * wide, (i + 1) * wide - (i < stones - 1 ? 0.03 : 0)],
          [low, Math.min(low + 1.03, top)],
          0
        );
    }
  }

  // What shows between the stones, and the top.
  for (const front of [end, side])
    front.panel(0x343434, [0, front.length], [-1.2, 24.15], -0.05);

  const inner = end.place(0, -1.2);
  b.use(BASALT);
  b.polygon(
    [-83, 15, 43],
    [corner, back, [-76.4, 40.8], [-79.5, 36.5], inner].map(([x, z]): Vec => [
      x,
      24.2,
      z,
    ])
  );
}

/** The roof's own edge over the dark wall, which dips and turns up. */
function eave(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-60.8, 20.2], [-81.8, 38.2]);

  const edge: [number, number, number][] = [
    [9.8, 27.9, 0.75],
    [12, 27.6, 1],
    [14.5, 27.35, 1.2],
    [17.3, 27.25, 1.2],
    [20, 27.45, 1.15],
    [22.8, 27.95, 1.05],
    [25.4, 28.55, 0.9],
    [27.75, 29.2, 0.75],
  ];

  b.use(0x8a8a8a);
  b.loft(
    edge.map(([u, y, thick]): Vec[] => [
      front.at(u, y - thick, 0.1),
      front.at(u, y - thick, 1.5),
      front.at(u, y, 1.6),
      front.at(u, y, 0.1),
    ])
  );

  // The dark underneath of it, down to the wall.
  for (let i = 1; i < edge.length; i++) {
    const [[u, y, t], [v, w, s]] = [edge[i - 1], edge[i]];
    front.shape(
      SHADE,
      [
        [u, 24.6],
        [v, 24.6],
        [v, w - s],
        [u, y - t],
      ],
      0.12
    );
  }
}

/** Under the dark wall: the long thin canopy, which the block has as solid. */
function lip(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-65.64, 22.89], [-88.24, 37.97]);
  const side = new Front(b, glass, [-88.24, 37.97], [-83.2, 40.2]);

  for (const [f, l] of [
    [front, 0],
    [side, -0.2],
  ] as const) {
    f.panel(SHADE, [0, f.length], [-1.2, 3.75], 0.05);
    f.box(CONCRETE, [l, f.length + 0.2], [3.75, 4.62], [0, 0.35]);
  }

  // Its lamps, and the way through to the car park.
  for (let u = 2; u < front.length - 1; u += 2.4)
    front.box(LAMP, [u, u + 0.35], [3.66, 3.75], [0.1, 0.3], 0xffffff);

  front.panel(0x303030, [6.8, 12.6], [-0.8, 2.5], 0.08, 0x383838);

  // A strip of glass where it meets the wall.
  const line = new Front(b, glass, WALL.from, WALL.to);
  const wall = new Front(b, glass, line.place(0, 0.95), line.place(30, 0.95));
  panes(b, glass, wall, [9.5, 29], 4.62, () => 5.3, {
    across: 12,
    rise: 0,
    lit: 0x585858,
  });
}

/** The way in: glass under a folded roof, and more glass over that. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  // The folded roof's edge: a wing, two valleys, the peak, another wing.
  const edge: Vec[] = [
    [-76, 9.1, 6.6],
    [-70.75, 6.75, 11.15],
    [-69.95, 9.05, 16.25],
    [-67.35, 6.7, 20.75],
    [-65, 8.7, 25.1],
  ];

  edge.slice(1).forEach((q, i) => {
    const p = edge[i];
    const front = new Front(b, glass, [p[0], p[2]], [q[0], q[2]]);
    const end = front.length;
    const roof = (u: number) => p[1] + ((q[1] - p[1]) * u) / end;

    // The first wing hangs in front of the cream wall, over nothing.
    if (i > 0)
      panes(b, glass, front, [0.05, end - 0.05], -0.5, (u) => roof(u) - 0.35, {
        across: i === 3 ? 2 : 3,
        rise: 2.4,
        lit: 0xb0b0b0,
        off: -0.12,
      });

    front.bar(0xd0d0d0, [0, p[1], 0.5], [end, q[1], 0.5], 0.09);
    front.bar(STEEL, [0, p[1] - 0.18, 0.4], [end, q[1] - 0.18, 0.4], 0.12);
    front.bar(STEEL, [0, p[1] - 0.95, 0.4], [end, q[1] - 0.95, 0.4], 0.09);

    for (let k = 0; k < 5; k++) {
      const [u, v] = [k, k + 1].map((n) => (end * n) / 5);
      const [s, t] = k % 2 ? [0.95, 0.18] : [0.18, 0.95];
      front.bar(STEEL, [u, roof(u) - s, 0.4], [v, roof(v) - t, 0.4], 0.05);
    }
  });

  // The wing's glass, and rafters on the rest.
  const inner: Vec[] = [
    [-71.5, 9.1, 8],
    [-61.4, 6.85, 9.75],
    [-60.5, 9.2, 12.7],
    [-58.7, 6.8, 16],
    [-58, 8.85, 19.3],
  ];

  b.use(0x7a7a7a);
  b.slab([edge[0], edge[1], [-67.5, 6.9, 9.9], inner[0]], [0, 0.06, 0]);

  for (let i = 1; i < 4; i++)
    for (const t of [0, 0.25, 0.5, 0.75]) {
      const at = (line: Vec[]): Vec => {
        const [p, q] = [line[i], line[i + 1]];

        return [
          p[0] + (q[0] - p[0]) * t,
          p[1] + (q[1] - p[1]) * t + 0.08,
          p[2] + (q[2] - p[2]) * t,
        ];
      };

      const [p, q] = [at(edge), at(inner)];
      b.use(t ? 0x9a9a9a : STEEL);
      b.loft(
        [p, q].map(([x, y, z]): Vec[] => [
          [x, y, z - 0.07],
          [x, y + 0.1, z - 0.07],
          [x, y + 0.1, z + 0.07],
          [x, y, z + 0.07],
        ]),
        { caps: false }
      );
    }

  // It stands on two trees of steel with stone feet.
  for (const [x, y, z] of [edge[1], edge[3]]) {
    const [fx, fz] = [x - 0.75, z + 0.25];
    b.use(0x9c9c9c);
    b.cylinder([fx, -0.6, fz], [fx, 1.5, fz], 0.42);
    b.use(STEEL);

    for (const [dx, dz] of [
      [-0.3, -1.7],
      [-0.3, 1.7],
      [1, -1],
      [1, 1],
    ])
      b.cylinder([fx, 1.4, fz], [fx + dx, y - 0.6, fz + dz], 0.13);
  }

  // Its name, over the doors.
  const board = new Front(b, glass, [-71.2, 12.2], [-68.45, 19.8]);
  const wide = board.length;
  board.box(WHITE, [0, wide], [2.75, 4], [0, 0.18], 0x505050);
  b.use(0x3a3a3a);

  for (const [text, y] of [
    ["Museum of New Zealand", 3.45],
    ["Te Papa Tongarewa", 2.92],
  ] as const) {
    const size = 0.42;
    painted(
      b,
      text,
      board.at(wide / 2 - (widthOf(text) * size) / 2, y, 0.18),
      board.way,
      { size, weight: 0.15 }
    );
  }

  glassBox(b, glass);
}

/** Over the way in: a metal roof, white pipes across the glass, a banner. */
function glassBox(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-62.3, 7], [-57.9, 19.3]);
  const end = front.length;
  front.mould(
    ZINC,
    [0.1, end],
    [
      [0, 20.05],
      [1.4, 20.35],
      [1.5, 21.1],
      [0.6, 21.3],
      [0.6, 22.2],
      [0, 22.2],
    ]
  );

  for (const y of [9.8, 12.4, 15, 17.6])
    front.bar(PIPE, [0.3, y, 1], [end - 0.2, y, 1], 0.06);

  for (const u of [0.5, 3.4, 10, end - 0.4])
    front.bar(PIPE, [u, 8.6, 1], [u, 20.2, 1], 0.05);

  // What's on it changes with what's showing.
  front.box(0xb0b0b0, [3.7, 9.7], [9.6, 17.3], [1.08, 1.14], 0x484848);
  front.panel(0x5c5c5c, [3.7, 9.7], [9.6, 11.2], 1.16, 0x282828);
}

/** The long side on Cable Street. */
function cableStreet(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [-81.8, 38.2], [25.18, 86.01]);
  const end = front.length;

  // Six bays of glass that the bake has.
  const bays: [number, number][] = [
    [7.5, 20.55],
    [22.55, 37.9],
    [40, 55.35],
    [57.45, 72.7],
    [74.8, 90.1],
    [92.1, 107.25],
  ];

  const eaves = 26.2;
  front.clad(
    CREAM,
    [5.8, end],
    [-1.4, eaves],
    [
      ...bays.map(([l, r]): Hole => [l, r, -2, 13.02]),
      ...[15.2, 17.4, 19.5, 21.7].map((y): Hole => [62.05, 68.85, y, y + 1.6]),
    ],
    { off: 0.06, course: 1.97, joint: 0.06 }
  );

  // The roof goes far out over it in life: here it's a dark band, and an edge.
  front.panel(SHADE, [5.8, end], [eaves, 28.2], 0.05);
  front.box(ZINC, [0, end + 0.3], [28.05, 29], [0, 0.7]);

  bays.forEach(([l, r], n) => {
    // Cars go in under two floors of glass and painted panels.
    front.panel(SHADE, [l, r], [-1.4, 4.1], 0.04, 0x1c1c1c);

    for (const [low, high, row] of [
      [4.1, 6.1, 0],
      [8.5, 10.3, 1],
    ])
      for (let i = 0; i < 6; i++) {
        const u = l + ((r - l) * i) / 6;
        const k = roll(n * 41 + row * 13 + i * 3);
        front.panel(
          Math.round(70 + 95 * k) * 0x010101,
          [u, u + (r - l) / 6 - 0.05],
          [low, high],
          0.04,
          0x202020
        );
      }

    front.stick(CREAM, [(l + r) / 2, 4.1], [(l + r) / 2, 13], 0.35, {
      deep: 0.12,
    });

    // Struts in a V, from the pier up to the roof's edge.
    const foot = n < 5 ? (r + bays[n + 1][0]) / 2 : r + 1.05;
    front.shape(
      0x5a5a5a,
      [
        [foot, 13.3],
        [foot + 0.45, 14.9],
        [foot - 0.45, 14.9],
      ],
      0.3
    );

    for (const way of [-1, 1])
      front.bar(
        0xaeaeae,
        [foot, 14.4, 0.25],
        [foot + way * 3.9, 28.1, 0.65],
        0.11
      );
  });
}

/** The sign on Cable Street: a curved plate on a stone wedge. */
function streetSign(b: ModelBuilder, glass: PaneBuilder) {
  const plate = new Bend(b, glass, [
    [-92.6, 50.45],
    [-93.75, 50.55],
    [-94.5, 51.25],
    [-95.1, 52.25],
    [-95.4, 53.05],
  ]);

  const wide = plate.length;
  const low = (u: number) => 1.95 - (1.7 * u) / wide;
  const high = (u: number) => 8.95 + (1.35 * u) / wide;
  plate.band(0xa4a4a4, [0, wide], low, high, 0.06, 0x202020);

  for (const y of [2.6, 4.2, 5.8, 7.4, 8.9])
    plate.line(
      0x7c7c7c,
      [
        [0, y],
        [1.1, y],
        [2.1, y],
        [3.2, y],
        [wide, y],
      ],
      0.03,
      0.07
    );

  const middle = 1.95;

  for (const [l, r] of [
    [middle - 1, middle],
    [middle, middle + 1],
  ])
    plate.band(
      0x626262,
      [l, r],
      () => 7.15,
      () => 7.95,
      0.08
    );

  // Letter by letter, as the plate's curved.
  let u = middle - 0.86;

  for (const letter of "TE PAPA") {
    if (letter !== " ") {
      const [p, q] = [u, u + 0.2].map((k) => plate.at(k, 7.3, 0.1));
      const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
      b.use(0xf4f4f4, 0x707070);
      painted(b, letter, p, [(q[0] - p[0]) / long, (q[2] - p[2]) / long], {
        size: 0.5,
        weight: 0.2,
      });
    }

    u += letter === " " ? 0.12 : (widthOf(letter) + 0.12) * 0.42;
  }

  // The museum's thumbprint: rings that don't quite close.
  const [cu, cy] = [middle, 5.35];

  for (let ring = 0; ring < 6; ring++) {
    const size = 0.14 + ring * 0.2;
    const open = 0.5 + roll(ring + 91) * 1.1;
    const start = roll(ring + 7) * 6.28;
    const parts = 5 + ring * 2;
    plate.line(
      0x3a3a3a,
      Array.from({ length: parts + 1 }, (_, i): Spot => {
        const turn = start + ((6.28 - open) * i) / parts;

        return [
          cu + size * 0.86 * Math.cos(turn),
          cy + size * 1.2 * Math.sin(turn),
        ];
      }),
      0.09,
      0.08
    );
  }

  const base = new Front(b, glass, [-92.6, 49.5], [-97.8, 53.3]);
  b.use(0xc8c8c8, 0x404040);
  painted(b, "55", base.at(0.5, 0.35, 0.06), base.way, { size: 0.8 });
}

/** Out in front: three flagpoles, off the aerial photo, and three boulders. */
function forecourt(b: ModelBuilder) {
  for (const [x, z] of [
    [-113.5, 25.9],
    [-109.6, 27],
    [-105.6, 28.2],
  ]) {
    b.use(WHITE);
    b.cylinder([x, -1.2, z], [x, 11.6, z], 0.09);
    b.box([x - 0.16, 11.6, z - 0.16], [x + 0.16, 11.75, z + 0.16]);
  }

  for (const [x, z, size, tone, seed] of [
    [-85.5, 25.8, 1.25, 0xa8a8a8, 3],
    [-87.4, 29.9, 1.7, 0x747474, 19],
    [-90.6, 32.4, 1.6, 0x4c4c4c, 37],
  ]) {
    b.use(tone);
    b.loft(
      [
        [-0.5, 0.62],
        [0.15, 0.95],
        [0.75, 0.9],
        [1.2, 0.45],
      ].map(([up, wide], k) =>
        Array.from({ length: 7 }, (_, i): Vec => {
          const turn = (i / 7) * Math.PI * 2;
          const r = size * wide * (0.82 + 0.36 * roll(seed + i * 5 + k * 3));

          return [
            x + r * 1.15 * Math.cos(turn),
            -0.45 + up * size,
            z + r * Math.sin(turn),
          ];
        })
      )
    );
  }
}

function create() {
  const b = new ModelBuilder();
  b.sides = 6;
  const glass = new PaneBuilder();
  roundEnd(b, glass);
  harbourSide(b, glass);
  darkWall(b, glass);
  harbourEnd(b, glass);
  lip(b, glass);
  entrance(b, glass);
  cableStreet(b, glass);
  streetSign(b, glass);
  forecourt(b);

  return { solid: b.build(), glass: glass.build() };
}

export const tePapa: Civic = {
  id: "te-papa",
  name: "Museum of New Zealand Te Papa Tongarewa",
  osm: 190557095,
  site: [1749221.6, 5427483.4, 3.4],
  gone: harbourGone,
  create,
};

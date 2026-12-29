import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Bend, Front, type Spot } from "./joinery";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";
import { darkFace, harbourWall, TERRACE } from "./tePapaHarbour";
import { CONCRETE, CREAM, LIT, panes, TAN, WHITE, ZINC } from "./tePapaParts";
import type { Civic } from "./types";

// Te Papa's end towards the sea: the marae, its terrace, and what's round it.
//
// Two masts hold a wide thin canopy over the terrace, with the marae's stained
// glass set back under it. A room with a wavy roof runs along the dark wall
// beside it, and a round one stands on the other side. The council's block had
// the canopy, the rooms' eaves and the box at the end as solid to the ground,
// so those are left out of the city's tiles (`harbourGone`) and are here.
//
// Outlines and most heights are the council's 2022 survey's. What it lacks is
// off Jasmax's photo from over the harbour, by the camera that fits the
// survey's corners: the glass and the pillars the masts stand on, the masts'
// height, the roofs' waves, the pennants, and the end wall's white slats beside
// what's really teal. The gate and posts on the terrace are where the survey's
// photos have them. The pattern in the glass is a likeness, and the inside of
// the box is only partly to be seen.

/** What's teal in life, and what's red. */
const TEAL = 0x848484;
const RED = 0x565656;

const ROOF = 0x9a9a9a;
const RIB = 0x8a8a8a;
const PALE_RIB = 0xacacac;
const DEEP = 0x4a4a4a;
const FROST = 0x9c9c9c;

/** The canopy's front edge, from its garden side to the lagoon's. */
const BROW = { from: [49.89, -39.32], to: [35.25, -57.56] } as const;

/** How far back under it the glass is, and the canopy goes. */
const BACK = 5.5;
const DEPTH = 12.4;

/** The canopy's top and underside, by how far back: it sags like a sail. */
const OVER: Spot[] = [
  [0, 22.12],
  [3, 21.95],
  [6.5, 21.82],
  [9.5, 21.92],
  [DEPTH, 22.15],
];

const UNDER: Spot[] = [
  [0, 21.65],
  [2, 21.32],
  [4.5, 21.08],
  [7.5, 21.05],
  [10, 21.35],
  [DEPTH, 21.75],
];

/** Between the spots of a line. */
function level(spots: Spot[], at: number) {
  const i = Math.max(
    1,
    spots.findIndex(([u]) => u >= at)
  );

  const [p, q] = [spots[i - 1], spots[i]];

  return p[1] + ((q[1] - p[1]) * (at - p[0])) / (q[0] - p[0]);
}

function canopy(b: ModelBuilder, glass: PaneBuilder) {
  const brow = new Front(b, glass, BROW.from, BROW.to);
  const wide = brow.length;

  const sheet = (tone: number, spots: Spot[], up: number, glow = 0) => {
    b.use(tone, glow);

    for (let i = 1; i < spots.length; i++) {
      const [[s, y], [t, h]] = [spots[i - 1], spots[i]];
      b.quad(
        brow.at(wide / 2, y - up * 5, -(s + t) / 2),
        brow.at(0, y, -s),
        brow.at(wide, y, -s),
        brow.at(wide, h, -t),
        brow.at(0, h, -t)
      );
    }
  };

  sheet(ROOF, OVER, 1);
  sheet(0xa4a4a4, UNDER, -1, 0x5c5c5c);

  // Its edges are ribbed, and dark along the front.
  for (let i = 0; i < 52; i++) {
    const [u, v] = [(wide * i) / 52, (wide * (i + 1)) / 52];
    brow.panel(i % 2 ? DEEP : 0x5a5a5a, [u, v], [UNDER[0][1], OVER[0][1]], 0);
  }

  for (const u of [0, wide]) {
    const inside = brow.at(wide / 2, 21.6, -DEPTH / 2);

    for (let i = 0; i < 30; i++) {
      const [s, t] = [(DEPTH * i) / 30, (DEPTH * (i + 1)) / 30];
      b.use(i % 2 ? RIB : PALE_RIB);
      b.quad(
        inside,
        brow.at(u, level(UNDER, s), -s),
        brow.at(u, level(UNDER, t), -t),
        brow.at(u, level(OVER, t), -t),
        brow.at(u, level(OVER, s), -s)
      );
    }
  }

  // The masts, and four stays from each.
  for (const [x, z, feet] of [
    [
      42.6,
      -39.25,
      [
        [43.05, -45.25],
        [48.4, -39.1],
        [42.2, -34.6],
        [37.9, -40.1],
      ],
    ],
    [
      34.08,
      -50.42,
      [
        [34.5, -55.8],
        [39.8, -49.6],
        [33.7, -45.3],
        [28.6, -50.7],
      ],
    ],
  ] as const) {
    const [wx, wz] = brow.way;
    const [ox, oz] = brow.out;
    b.use(0xd0d0d0);
    b.loft(
      [
        [21.7, 0.43, 0],
        [24.4, 0.43, 0],
        [25.2, 0.32, 0],
        [27.45, 0.32, 0.12],
      ].map(([y, half, tip]) =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([p, q]): Vec => [
          x + wx * half * p + ox * 0.24 * q,
          y - tip * p,
          z + wz * half * p + oz * 0.24 * q,
        ])
      )
    );

    for (const [fx, fz] of feet) {
      const long = Math.hypot(fx - x, fz - z);
      const from = 0.5 / long;
      b.use(WHITE);
      b.cylinder(
        [x + (fx - x) * from, 24.15, z + (fz - z) * from],
        [fx, 21.95, fz],
        0.08
      );
    }
  }
}

/** The marae's glass, between the pillars the masts stand on. */
function marae(b: ModelBuilder, glass: PaneBuilder) {
  const brow = new Front(b, glass, BROW.from, BROW.to);

  const front = new Front(
    b,
    glass,
    brow.place(0, -BACK),
    brow.place(brow.length, -BACK)
  );

  const top = 21.2;
  const foot = TERRACE;

  // Glass from pillar to pillar, with doors in the narrow parts.
  const bays = [
    [4.9, 6.35, 2],
    [7.4, 14.95, 9],
    [15.9, 17.95, 2],
  ];

  for (const [l, r, across] of bays) {
    panes(b, glass, front, [l, r], foot, () => top, {
      across,
      rise: 2.1,
      lit: 0xa0a0a0,
    });

    for (const y of [16.45, 18.65])
      front.box(0xc0c0c0, [l, r], [y, y + 0.2], [0.05, 0.22]);
  }

  // Its rafters and curls, a likeness: one gable over another.
  const middle = 11.17;

  for (const [apex, half, foot] of [
    [20.75, 3.4, 18.9],
    [20.1, 2.1, 18.9],
    [19.5, 1, 18.9],
    [18.5, 2.6, 16.7],
    [17.8, 1.4, 16.7],
  ])
    for (const way of [-1, 1])
      front.line(
        0x242424,
        [
          [middle + way * half, foot],
          [middle, apex],
        ],
        0.2,
        0.12
      );

  for (const way of [-1, 1])
    for (const [u, tone] of [
      [2.6, FROST],
      [3.2, 0x2c2c2c],
    ])
      front.line(
        tone,
        [
          [middle + way * u, 20.9],
          [middle + way * (u + 0.35), 20],
          [middle + way * (u - 0.3), 19.1],
        ],
        0.12,
        0.13
      );

  // The pillars. Lamps light the tops of the two inside.
  for (const [l, r, high, out] of [
    [3.45, 4.95, 19.7, 0.95],
    [4.05, 4.95, top, 0.7],
    [6.35, 7.4, top, 0.45],
    [14.95, 15.9, top, 0.45],
    [17.95, 19.1, top, 0.7],
  ])
    front.box(CREAM, [l, r], [foot, high], [-0.3, out]);

  for (const l of [6.4, 15])
    front.panel(0xd8d8d8, [l, l + 0.85], [18.9, top], 0.47, 0xffffff);

  // The way in beside them, under a band of zinc.
  front.panel(0x707070, [0.7, 3.45], [foot, 17.3], 0, 0x2c2c2c);
  panes(b, glass, front, [1.2, 2.9], foot, () => 16.6, {
    across: 2,
    rise: 0,
    off: 0.04,
  });
  front.box(ZINC, [0.7, 3.45], [17.25, 18.5], [-0.1, 0.25]);

  // What's behind: its sides, and the roof by the pillar.
  const inside = front.at(11, 17, -3);
  b.use(CREAM);
  b.quad(
    inside,
    front.at(4.05, 18.4, 0),
    front.at(4.05, 18.4, -9.4),
    front.at(4.05, top + 0.4, -9.4),
    front.at(4.05, top + 0.4, 0)
  );
  b.use(ROOF);
  b.quad(
    front.at(2, 10, -4),
    front.at(0.7, 18.5, 0.2),
    front.at(4.05, 18.5, 0.2),
    front.at(4.05, 18.5, -9.4),
    front.at(0.7, 18.5, -9.4)
  );

  // And on to the dark wall, over the room there.
  front.panel(0x9a9a9a, [19.1, 22.3], [foot, 19.2], -0.05);
  panes(b, glass, front, [19.1, 22.3], 19.2, () => top, { across: 4, rise: 0 });
}

/** Over the dark wall: teal and white slats under the curved roof's end. */
function gable(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [30.22, -49.62], [15.28, -37.6]);

  // How the roof curves over it, off the survey.
  const arc: Spot[] = [
    [0, 24.22],
    [1.24, 25.2],
    [2.9, 26.02],
    [5.15, 26.47],
    [8.3, 26.3],
    [11.3, 26.02],
    [15.8, 25.18],
    [19.15, 24.2],
  ];

  const teal = (spots: Spot[]) => front.shape(TEAL, spots, 0.08);
  teal([
    [-6.3, 19.85],
    [3.5, 19.85],
    [3.5, 20.65],
    [-6.3, 20.65],
  ]);
  teal([
    [3.5, 19.85],
    [16.3, 19.85],
    [16.3, 21.3],
    [3.5, 21.3],
  ]);
  teal([
    [6.7, 21.3],
    [18.8, 21.3],
    [18.8, 22.8],
    [15.5, 23.6],
    [9, 25.1],
  ]);

  // A lit strip between it and the canopy.
  panes(b, glass, front, [-6.3, 3.5], 20.65, () => 21.3, {
    across: 10,
    rise: 0,
    lit: LIT,
    off: 0.08,
  });
  front.panel(0x6a6a6a, [-1, 6.8], [21.3, 25], 0.04);

  // The slats, in four panels, the last cut off by the teal.
  for (const [l, r, slope, high] of [
    [1.5, 3.2, 0, 25],
    [3.35, 4.95, 0, 25.3],
    [5.1, 6.7, 0, 25.3],
    [6.8, 6.8, 0.62, 25],
  ])
    for (let y = 21.95; y < high - 0.1; y += 0.24) {
      const lean = slope * (y - 21.95);
      front.shape(
        WHITE,
        [
          [l, y],
          [r + lean, y],
          [r + lean + slope * 0.16, y + 0.16],
          [l, y + 0.16],
        ],
        0.1
      );
    }

  front.shape(
    0xc4c4c4,
    [
      [0, 21.9],
      [0.9, 21.9],
      [1.45, 24.9],
      [0.6, 24.6],
    ],
    0.12
  );

  // The roof's own edge, ribbed.
  const ribs = 46;

  for (let i = 0; i < ribs; i++) {
    const [u, v] = [(19.15 * i) / ribs, (19.15 * (i + 1)) / ribs];
    const thick = (at: number) => 0.35 + Math.min(at * 0.35, 0.65) + at * 0.02;
    front.shape(
      i % 2 ? RIB : PALE_RIB,
      [
        [u, level(arc, u) - thick(u)],
        [v, level(arc, v) - thick(v)],
        [v, level(arc, v)],
        [u, level(arc, u)],
      ],
      0.34
    );
  }

  // Louvres under its eave, over the canopy.
  const under = new Front(b, glass, [40.36, -36.22], [30.15, -49]);
  under.clad(0x8c8c8c, [2, under.length - 0.1], [22, 24.2], [], {
    off: 0.05,
    course: 0.28,
    joint: 0.06,
  });
  under.panel(DEEP, [2, under.length - 0.1], [22, 24.2], 0.02);
}

/** The room beside the terrace, along the dark wall. */
function room(b: ModelBuilder, glass: PaneBuilder) {
  const wall = darkFace(b, glass);

  /** Its roof's top along it, which dips over the door and climbs. */
  const wave: Spot[] = [
    [17.7, 18.55],
    [19.2, 18.28],
    [21.2, 18.1],
    [24, 18.2],
    [28, 18.6],
    [38, 19.4],
  ];

  const thick = 0.62;
  const [far, near] = [-4.75, 0.08];
  b.use(ROOF);

  for (let i = 1; i < wave.length; i++) {
    const [[u, y], [v, h]] = [wave[i - 1], wave[i]];
    const middle = (u + v) / 2;
    b.use(ROOF);
    b.quad(
      wall.at(middle, 0, -2),
      wall.at(u, y, near),
      wall.at(v, h, near),
      wall.at(v, h, far),
      wall.at(u, y, far)
    );
    b.use(0x787878, 0x303030);
    b.quad(
      wall.at(middle, 30, -2),
      wall.at(u + 0.3, y - thick, near),
      wall.at(v, h - thick, near),
      wall.at(v, h - thick, far),
      wall.at(u + 0.3, y - thick, far)
    );
  }

  const ribs = 48;

  for (let i = 0; i < ribs; i++) {
    const at = (k: number) => 17.7 + (20.3 * k) / ribs;
    const [u, v] = [at(i), at(i + 1)];

    for (const [off, tones, inward] of [
      [near, [RIB, PALE_RIB], -2],
      [far, [0x6c6c6c, 0x747474], -2],
    ] as const) {
      b.use(tones[i % 2]);
      b.quad(
        wall.at((u + v) / 2, 18, inward),
        wall.at(u + (i ? 0 : 0.3), level(wave, u) - thick, off),
        wall.at(v, level(wave, v) - thick, off),
        wall.at(v, level(wave, v), off),
        wall.at(u, level(wave, u), off)
      );
    }
  }

  // The front of it leans, and it's dark.
  for (let i = 0; i < 12; i++) {
    const at = (k: number) => far + ((near - far) * k) / 12;
    b.use(i % 2 ? DEEP : 0x5a5a5a);
    b.quad(
      wall.at(22, 18, -2),
      wall.at(18, 17.93, at(i)),
      wall.at(18, 17.93, at(i + 1)),
      wall.at(17.7, 18.55, at(i + 1)),
      wall.at(17.7, 18.55, at(i))
    );
  }

  // Two rows of rooflights.
  for (const off of [-1.35, -3.3])
    for (let i = 0; i < 8; i++) {
      const u = 19.6 + i * 2.15 + (off < -2 ? 0.6 : 0);
      const y = level(wave, u);
      wall.box(0xc0c0c0, [u, u + 0.5], [y - 0.1, y + 0.36], [off, off + 0.5]);
    }

  // Glass along the dark wall, then what's teal in life.
  const side = new Front(
    b,
    glass,
    wall.place(22.2, -0.96),
    wall.place(39, -0.96)
  );

  const eave = (u: number) => level(wave, u + 22.2) - thick;
  panes(b, glass, side, [0.05, 8.2], TERRACE, eave, {
    across: 7,
    rise: 0,
    lit: 0x9a9a9a,
  });

  for (let i = 0; i <= 7; i++)
    side.box(
      0xb0b0b0,
      [(8.15 * i) / 7, (8.15 * i) / 7 + 0.09],
      [15.1, 17.7],
      [0.1, 0.2]
    );
  wall.shape(
    TEAL,
    [
      [30.9, 16.4],
      [38.9, 16.4],
      [38, 18.8],
      [30.2, 18.1],
    ],
    -0.3
  );
  const dark = side.at(12, 16, 0);
  b.use(DEEP);
  b.quad(
    dark,
    wall.at(30.9, 15.1, -0.3),
    wall.at(30.9, 15.1, -1),
    wall.at(30.2, 18.1, -1),
    wall.at(30.2, 18.1, -0.3)
  );

  // Its door on the terrace, in a red frame.
  const end = new Front(
    b,
    glass,
    wall.place(22.2, -3.8),
    wall.place(22.2, -0.96)
  );

  panes(b, glass, end, [0, end.length], TERRACE, () => 17.45, {
    across: 5,
    rise: 0,
    lit: 0x9a9a9a,
  });
  end.window([0.75, 2.3], [TERRACE, 16.7], {
    across: 2,
    up: 1,
    trim: 0xc8c8c8,
    wide: 0.12,
    off: 0.1,
  });
  end.bar(RED, [-0.35, 17.35, 0.5], [2.95, 17.35, 0.5], 0.13);
  end.bar(RED, [-0.2, 17.35, 0.5], [0.15, TERRACE, 0.5], 0.13);
  end.bar(RED, [2.8, 17.35, 0.5], [3.1, TERRACE, 0.5], 0.13);

  // The lower part beside the court, with a flat roof.
  const court = new Front(
    b,
    glass,
    wall.place(36, -6.97),
    wall.place(22.87, -6.97)
  );

  const lobby = new Front(
    b,
    glass,
    wall.place(22.87, -6.97),
    wall.place(22.87, -3.8)
  );

  wall.box(CONCRETE, [22.6, 36], [16.95, 17.33], [-7.25, -3.7]);

  for (const [front, across] of [
    [court, 10],
    [lobby, 3],
  ] as const)
    panes(b, glass, front, [0, front.length], TERRACE, () => 16.95, {
      across,
      rise: 0,
      lit: LIT,
    });

  const upper = new Front(
    b,
    glass,
    wall.place(38, -3.8),
    wall.place(22.2, -3.8)
  );

  upper.panel(DEEP, [0, upper.length], [17.3, 18.1], 0);
}

/** The round room on the terrace's other side, and the walls behind it. */
function round(b: ModelBuilder, glass: PaneBuilder) {
  const spots: Place[] = [
    [49.75, -24.22],
    [53.04, -35.96],
    [53.11, -37.12],
    [52.84, -37.94],
    [52.33, -38.8],
    [51.75, -39.25],
    [51.08, -39.58],
    [49.99, -39.66],
    [49.41, -39.54],
    [48.4, -39.06],
    [37.81, -30.65],
  ];

  const wall = new Bend(b, glass, spots);
  const flat = (y: number) => () => y;
  wall.band(ZINC, [0, wall.length], flat(17.6), flat(18.6), 0.07);

  for (let u = 0.6; u < wall.length; u += 0.9)
    wall.line(
      0x646464,
      [
        [u, 17.6],
        [u, 18.6],
      ],
      0.06,
      0.09
    );

  for (let i = 1; i < 9; i++) {
    const part = new Front(b, glass, spots[i - 1], spots[i]);
    panes(b, glass, part, [0, part.length], 14.7, () => 17.45, {
      across: i > 1 ? 1 : 9,
      rise: 0,
    });
    part.panel(0x787878, [0, part.length], [TERRACE - 0.3, 14.7], 0.05);
  }

  wall.band(CREAM, [18.6, wall.length], flat(TERRACE), flat(17.6), 0.05);

  // White slats out from it, like the brim of a hat.
  const outer: Place[] = [
    [52.3, -28.37],
    [54.2, -35.43],
    [54.47, -36.67],
    [54.4, -37.49],
    [53.99, -38.76],
    [53.31, -39.69],
    [52.4, -40.26],
    [51.55, -40.63],
    [50.96, -40.73],
    [50.13, -40.67],
    [48.94, -40.33],
  ];

  const inner: Place[] = [
    [51.04, -28.74],
    ...spots.slice(1, 3),
    [52.98, -37.5],
    ...spots.slice(3, 7),
    [50.5, -39.66],
    ...spots.slice(7, 9),
  ];

  b.use(0xc4c4c4);
  b.loft(
    outer.map(([x, z], i): Vec[] => {
      const [p, q] = inner[i];

      return [
        [p, 17.42, q],
        [x, 17.5, z],
        [x, 17.62, z],
        [p, 17.66, q],
      ];
    })
  );

  // Zinc behind its roof, and a cream wall end on.
  const behind = new Front(b, glass, [47.55, -18.54], [36.42, -32.38]);
  behind.panel(0x5c5c5c, [0, behind.length], [18.4, 20.28], 0.06);

  const fin: Place[] = [
    [47.75, -15.66],
    [50.09, -24.15],
    [49.18, -24.41],
    [46.84, -15.92],
  ];

  for (const [i, low] of [
    [0, TERRACE],
    [1, TERRACE],
    [2, 18.35],
  ])
    new Front(b, glass, fin[i], fin[i + 1]).clad(
      CREAM,
      [0, i === 1 ? 0.95 : 8.8],
      [low, 20.36],
      [],
      { off: 0.05, course: 0.87, joint: 0.04 }
    );

  // Beside that, zinc over shades and glass.
  const bay = new Front(b, glass, [51.89, -13.12], [48.29, -17.6]);
  const wide = bay.length;
  bay.box(0x606060, [0, wide], [18.3, 20.28], [0, 0.3]);
  bay.box(0x606060, [0, wide], [13.1, 14.8], [0, 0.3]);
  panes(b, glass, bay, [0.6, wide], 14.8, () => 18.3, { across: 4, rise: 0 });
  bay.panel(CREAM, [0, 0.6], [14.8, 18.3], 0.05);
  bay.panel(0x2c2c2c, [0, wide], [4, 13.1], 0.04);

  for (const y of [16.7, 17.5]) shade(bay, [0.2, wide], y);
}

/** A row of white shades, tilted out over glass. */
function shade(front: Front, [l, r]: [number, number], y: number) {
  front.mould(
    0xcccccc,
    [l, r],
    [
      [0.1, y + 0.62],
      [1.2, y],
      [1.2, y + 0.07],
      [0.1, y + 0.7],
    ]
  );
}

/** The cream walls towards the park, with pennants, and the box on them. */
function parkSide(b: ModelBuilder, glass: PaneBuilder) {
  const front = new Front(b, glass, [57.79, 18.69], [14.51, -33.94]);
  const course = { off: 0.05, course: 0.87, joint: 0.04 };
  front.clad(CREAM, [0, 20.2], [-1.1, 24.6], [[0, 8.3, 9.1, 18.2]], course);
  front.clad(CREAM, [20.2, 54.2], [20.26, 24.6], [], course);

  for (let i = 0; i < 7; i++) {
    const u = 1.45 + i * 1.72;
    front.shape(
      0x4a4a4a,
      [
        [u, 23.5],
        [u + 0.72, 21.1],
        [u + 1.44, 23.5],
      ],
      0.08
    );
  }

  // The curved wall that runs out towards the terrace.
  const curve = new Bend(b, glass, [
    [45.04, 3.18],
    [48.19, -5.87],
    [49.65, -9.01],
    [51.08, -11.18],
    [52.26, -12.45],
    [53.48, -13.46],
    [53.01, -14.02],
    [51.88, -13.1],
  ]);

  for (let y = 3; y < 21; y += 1.74)
    curve.band(
      CREAM,
      [0, curve.length],
      () => y,
      () => Math.min(y + 1.69, 21.08),
      0.05
    );

  // The long one down from the terrace.
  const slope = new Front(b, glass, [51.08, -14.09], [59.18, -44.44]);
  slope.shape(
    TAN,
    [
      [0, 1],
      [slope.length, 0],
      [slope.length, 15.34],
      [6.3, 7.52],
      [0, 7.52],
    ],
    0.05
  );

  box(b, glass);
}

/** A square room out from the corner, open like a picture frame. */
function box(b: ModelBuilder, glass: PaneBuilder) {
  const corners: Place[] = [
    [55.81, 20.43],
    [60.53, 19.08],
    [53.9, 11.08],
    [52.5, 12.25],
  ];

  const [low, high] = [9, 18.24];
  const front = new Front(b, glass, corners[1], corners[2]);
  const wide = front.length;
  const deep = 1.3;
  const [l, r, foot, head] = [0.6, wide - 1.05, 9.8, 17.4];
  const course = { off: 0, course: 0.87, joint: 0.04 };

  const across = [
    [0, l, low, high],
    [r, wide, low, high],
    [l, r, low, foot],
    [l, r, head, high],
  ];

  for (const [p, q, down, up] of across)
    front.clad(CREAM, [p, q], [down, up], [], course);

  for (const [i, end] of [
    [0, 4.9],
    [2, 1.8],
  ])
    new Front(b, glass, corners[i], corners[i + 1]).clad(
      CREAM,
      [0, end],
      [low, high],
      [],
      course
    );

  // Its top and underside, and the reveals.
  for (const [y, inside, tone] of [
    [high, 0, ROOF],
    [low, 30, 0x707070],
  ]) {
    b.use(tone);
    b.polygon(
      [56.5, inside, 16],
      [...corners, [57.79, 18.69] as const].map(([x, z]): Vec => [x, y, z])
    );
  }

  b.use(TAN);
  const middle: Spot = [(l + r) / 2, (foot + head) / 2];

  for (const [p, q] of [
    [
      [l, foot],
      [r, foot],
    ],
    [
      [r, foot],
      [r, head],
    ],
    [
      [r, head],
      [l, head],
    ],
    [
      [l, head],
      [l, foot],
    ],
  ] as const) {
    // They look in.
    const out = [p[0] + q[0] - middle[0], p[1] + q[1] - middle[1]];
    b.quad(
      front.at(out[0], out[1], -deep / 2),
      front.at(p[0], p[1], 0),
      front.at(q[0], q[1], 0),
      front.at(q[0], q[1], -deep),
      front.at(p[0], p[1], -deep)
    );
  }

  front.panel(0x8c8c8c, [l, r], [foot, head], -deep);
  const back = -deep + 0.03;
  panes(b, glass, front, [3, r], foot, () => head, {
    across: 6,
    rise: 2.4,
    lit: 0x585858,
    off: back,
  });

  for (const u of [3.4, 5.6])
    front.box(0xc4c4c4, [u, u + 0.6], [foot, head], [back, back + 0.35]);
  front.box(WHITE, [4.9, r], [13.4, 13.9], [back, back + 0.5]);
  front.box(WHITE, [4.9, 5.35], [foot, 13.4], [back, back + 0.5]);

  for (const y of [15.75, 16.5]) {
    const inner = new Front(
      b,
      glass,
      front.place(0, -deep),
      front.place(wide, -deep)
    );

    shade(inner, [1.4, r], y);
  }
}

/** Paving, the gate and posts across it, and the garden. */
function terrace(b: ModelBuilder, glass: PaneBuilder) {
  b.use(0xa8a8a8);
  b.polygon(
    [46, 0, -48],
    [
      [30.4, -47.2],
      [51, -63.8],
      [63.05, -48.97],
      [59.1, -45.7],
      [48.4, -39.06],
      [37.8, -30.65],
    ].map(([x, z]): Vec => [x, TERRACE + 0.02, z])
  );

  const line = new Front(b, glass, [56.6, -50.3], [48.3, -59.1]);
  const gate = 6.1;

  // Two tall white forms, with the gate between them.
  for (const [u, notch] of [
    [gate - 2.6, 1],
    [gate + 1.1, -1],
  ]) {
    const outline: Spot[] = [
      [u, TERRACE],
      [u + 1.5, TERRACE],
      [u + 1.5, TERRACE + (notch > 0 ? 2.5 : 3)],
      [u + (notch > 0 ? 0.55 : 0.95), TERRACE + 2.6],
      [u, TERRACE + (notch > 0 ? 3 : 2.5)],
    ];

    b.use(0xd4d4d4);
    b.loft(
      [-0.35, 0.35].map((off) => outline.map(([v, y]) => line.at(v, y, off)))
    );
  }

  for (const u of [gate - 1, gate + 1])
    line.box(RED, [u - 0.06, u + 0.06], [TERRACE, 17.3], [-0.06, 0.06]);

  for (const y of [14.6, 15.7, 16.9])
    line.box(RED, [gate - 1, gate + 1], [y, y + 0.1], [-0.05, 0.05]);
  line.box(RED, [gate - 0.95, gate + 0.95], [14.65, 15.2], [-0.03, 0.03]);

  for (const u of [0, 0.9, 1.8, 2.7, 9.3, 10.2, 11.1, 12])
    line.box(RED, [u - 0.08, u + 0.08], [TERRACE, 16.7], [-0.08, 0.08]);

  // A bed of low planting, with a kerb.
  const bed: Place[] = [
    [51, -42.3],
    [55.6, -48.6],
    [56.9, -48],
    [55.4, -41.5],
    [54.4, -40.3],
  ];

  for (const [tone, low, high, grow] of [
    [0x9c9c9c, TERRACE, 14.85, 1],
    [0x3e3e3e, 14.8, 15.35, 0.9],
  ]) {
    b.use(tone);
    b.loft(
      [low, high].map((y) =>
        bed.map(([x, z]): Vec => [
          54.6 + (x - 54.6) * grow,
          y,
          -44.1 + (z + 44.1) * grow,
        ])
      )
    );
  }
}

export function harbourEnd(b: ModelBuilder, glass: PaneBuilder) {
  harbourWall(b, glass);
  terrace(b, glass);
  canopy(b, glass);
  marae(b, glass);
  gable(b, glass);
  room(b, glass);
  round(b, glass);
  parkSide(b, glass);
}

/** What the council's block has as solid there, down to the ground. */
export const harbourGone: Civic["gone"] = [
  // The marae's end: the dark wall, its room, the canopy and the lookout.
  {
    outline: [
      [62.6, -80.3],
      [65.9, -75.3],
      [58.4, -69.4],
      [56.9, -67.9],
      [51.7, -63.4],
      [50.6, -39],
      [40.2, -30.9],
      [37.6, -34],
      [40.2, -36.3],
      [29.7, -49.4],
      [27.6, -46.8],
      [25, -49.9],
      [35, -58.2],
    ],
    high: 22.1,
  },
  // The boxes along the lagoon.
  {
    outline: [
      [30.6, -58],
      [32.4, -53],
      [-3.2, -24],
      [-5, -27.2],
    ],
    high: 18.85,
  },
  // The brim of the round room.
  {
    outline: [
      [52.5, -28],
      [54.8, -36.6],
      [54.3, -39],
      [52.6, -40.6],
      [51, -41.1],
      [48.6, -40.7],
      [48.7, -39.1],
      [50, -39.5],
      [51.6, -39],
      [52.6, -38],
      [52.9, -37.1],
      [52.8, -36],
      [50.8, -28.8],
    ],
    high: 17.64,
  },
  // The box towards the park.
  {
    outline: [
      [52.1, 12.2],
      [53.9, 10.6],
      [61.2, 19.2],
      [55.4, 21],
      [56.2, 19.6],
      [57.4, 18.9],
    ],
    high: 18.24,
  },
];

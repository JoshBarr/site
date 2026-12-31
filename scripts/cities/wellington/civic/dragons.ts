import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { edged, flank } from "./courtenayParts";
import { tiles } from "./courtenayTiles";
import { course, moved, sashes, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, post, rim, sheet } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";
import { hangingSign } from "./warehouseParts";

// Dragons, on the corner of Tory Street and Courtenay Place: a long cream
// building with sashes between flat piers, a strip of glass behind round
// columns over them, and a tiled roof with deep eaves. Its cut-off corner has
// a big arched window under a gable.
//
// The Courtenay Place side and the corner are off Alixun's street photos
// (Panoramax, 2025), measured on them square on. The Tory Street side is off
// the council's textured survey of 2022 and a night photo by the hotel across
// the street, which has the restaurant's signs. The council's block is behind
// it, without its street walls, eaves and verandah.
//
// Guessed: the shopfronts, which are black with posters in the photos and
// left plain, the pattern of the ironwork, and where that verandah meets the
// glazed one.

const WALL = 0x8e8e8e;
const RAISED = 0x9a9a9a;
const SHADE = 0x5e5e5e;
const WHITE = 0xb4b4b4;
const DARK = 0x424242;
const FRAME = 0x464646;

/** The street walls: Tory Street, the cut-off corner, Courtenay Place. */
const WALLS: readonly Place[] = [
  [2.56, -26.02],
  [-15.3, 13.5],
  [-13.4, 18.45],
  [0.86, 24.73],
];

/** Just off the edge of the verandah, as the council has it. */
const EDGE = moved(
  [
    [1.4, -26.4],
    [-17.55, 14.2],
    [-17.82, 15.4],
    [-17.8, 16.5],
    [-17.5, 17.7],
    [-17.1, 18.8],
    [-16.5, 19.6],
    [-15.9, 20.4],
    [-14.7, 21.1],
    [-0.35, 27.75],
  ],
  0.14
);

/** Where the glazed verandah starts along Tory Street. */
const MEET = 29.5;

const SASH: Span = [6.5, 7.95];
const SILL = 9.28;
const PLATE = 10.33;

/** How far the eaves come out, and how low that is. */
const EAVES = { out: 0.9, y: 9.79 } as const;

type Head = "point" | "round" | "none";

interface Side {
  windows: readonly { u: Span; parts?: number; head: Head }[];
  piers: readonly number[];
  columns: readonly number[];
}

const three = (u: number, wide: number): Side["windows"] =>
  ([0, 1, 2] as const).map((i) => ({
    u: [u + i * wide, u + i * wide + 1.05],
    head: i === 1 ? "round" : "point",
  }));

const TORY_PIERS = [5.9, 11.3, 16.6, 23.4, 30, 36.75];

const TORY: Side = {
  windows: [
    { u: [1.5, 5], parts: 4, head: "none" },
    { u: [6.9, 10.4], parts: 4, head: "none" },
    { u: [12.2, 15.7], parts: 4, head: "none" },
    ...three(17.6, 1.95),
    ...three(24.25, 1.97),
    ...three(31, 1.97),
    ...three(37.6, 2),
  ],
  piers: [0.3, ...TORY_PIERS, 43],
  columns: [0.95, ...TORY_PIERS.flatMap((u) => [u - 0.72, u + 0.72]), 42.4],
};

const COURTENAY: Side = {
  windows: [
    { u: [0.88, 1.93], head: "point" },
    { u: [2.7, 3.73], head: "round" },
    { u: [4.48, 5.52], head: "point" },
    { u: [7.03, 8.08], head: "round" },
    { u: [8.88, 9.92], head: "point" },
    { u: [11.63, 12.68], head: "round" },
    { u: [13.45, 14.5], head: "point" },
  ],
  piers: [0.3, 6.25, 10.6, 15.25],
  columns: [1.05, 5.6, 7.1, 9.9, 11.3, 14.5],
};

/** The little pediment in the frieze over a window. */
function crowned(front: Elevation, [l, r]: Span, head: Head) {
  if (head === "none") return;

  const middle = (l + r) / 2;

  const line: Span[] =
    head === "point"
      ? [
          [l - 0.12, 8.35],
          [middle, 8.54],
          [r + 0.12, 8.35],
        ]
      : Array.from({ length: 7 }, (_, i): Span => {
          const t = i / 3 - 1;

          return [middle + t * (r - l + 0.24) * 0.5, 8.35 + 0.19 * (1 - t * t)];
        });

  front.band(line, 0.06, 0.08);
}

/** The strings, the piers and the storey of sashes. */
function middle(front: Elevation, glass: PaneBuilder, side: Side) {
  const { b, length } = front;
  const holes = side.windows.map(({ u }): Opening => ({ u, y: SASH }));
  b.use(WALL);
  front.skin([0, length], [4, 9.05], 0, holes, -0.2);

  side.windows.forEach(({ u, parts = 1, head }, i) => {
    const every = (u[1] - u[0]) / parts;

    for (let k = 0; k < parts; k++)
      sashes(
        front,
        glass,
        { u: [u[0] + every * k, u[0] + every * (k + 1)], y: SASH },
        {
          v: -0.17,
          paint: WHITE,
          // The wide ones' middle two lights are fixed.
          meet: k > 0 && k < parts - 1 ? 0 : 0.52,
          lit: 0.4,
          seed: 180 + i,
        }
      );

    b.use(RAISED);
    front.surround({ u, y: SASH }, 0.15, 0.07);
    front.block([u[0] - 0.2, u[1] + 0.2], [SASH[0] - 0.13, SASH[0]], 0.12);
    crowned(front, u, head);
  });

  for (const u of side.piers) {
    b.use(WALL);
    front.block(around(u, 0.27), [5.76, 8.1], 0.1, 0, "upright");
    b.use(RAISED);
    front.block(around(u, 0.3), [5.56, 5.8], 0.16);
    front.block(around(u, 0.3), [8.06, 8.74], 0.17);
  }

  b.use(RAISED);

  for (const outline of [
    [
      [0, 5.62],
      [0.08, 5.65],
      [0.08, 5.76],
      [0, 5.79],
    ],
    [
      [0, 8.06],
      [0.08, 8.1],
      [0.13, 8.2],
      [0.13, 8.27],
      [0, 8.3],
    ],
  ] satisfies Span[][])
    front.moulding([0, length], outline);
}

/** The strip of glass behind round columns, and the eaves over it. */
function topFloor(
  front: Elevation,
  glass: PaneBuilder,
  { piers, columns }: Side,
  seed: number
) {
  const { b, length } = front;

  for (let i = 1; i < piers.length; i++) {
    const [l, r] = [
      i === 1 ? 0 : piers[i - 1],
      i === piers.length - 1 ? length : piers[i],
    ];

    const across = Math.max(1, Math.round((r - l) / 0.92));

    front.glaze(
      glass,
      { u: [l, r], y: [SILL - 0.05, PLATE] },
      { v: -0.34, across, lit: 0.45, glow: 0x60, seed: seed + i * 3 }
    );
    b.use(FRAME);

    for (let k = 0; k < across; k++)
      patch(
        front,
        around(l + ((r - l) * k) / across, 0.03),
        [SILL, PLATE],
        -0.3
      );
  }

  b.use(RAISED);
  front.block([0, length], [9, SILL], 0.03, -0.36);

  for (const u of columns) {
    front.block(around(u, 0.2), [SILL, SILL + 0.09], 0.05, -0.33);
    post(front, [u, -0.14], [SILL + 0.09, PLATE - 0.14], 0.15);
    front.block(around(u, 0.2), [PLATE - 0.14, PLATE], 0.05, -0.33);
  }

  // The eaves: a sloping underside, and a gutter.
  b.use(0x747474);
  front.face(
    [
      [0, PLATE, -0.36],
      [length, PLATE, -0.36],
      [length, EAVES.y, EAVES.out],
      [0, EAVES.y, EAVES.out],
    ],
    [0, -1, -0.3]
  );
  b.use(SHADE);
  front.block(
    [-0.05, length + 0.05],
    [EAVES.y - 0.08, EAVES.y + 0.1],
    EAVES.out + 0.1,
    EAVES.out - 0.05
  );

  for (const [u, way] of [
    [0, -1],
    [length, 1],
  ])
    front.face(
      [
        [u, PLATE - 0.1, -0.36],
        [u, EAVES.y, EAVES.out],
        [u, EAVES.y + 0.1, EAVES.out],
        [u, PLATE + 0.34, -0.36],
      ],
      [way, 0, 0]
    );
}

/** The cut-off corner: a tall window, a big arched one, and a gable. */
function corner(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  const centre = length / 2;
  const tall: Opening = { u: around(centre, 0.56), y: [5.86, 8.24] };

  const slim = [-1.45, 1.45].map((off): Opening => ({
    u: around(centre + off, 0.26),
    y: [6.24, 7.95],
  }));

  b.use(WALL);
  front.skin([0, length], [4, 9.05], 0, [slim[0], tall, slim[1]], -0.2);
  sashes(front, glass, tall, {
    v: -0.17,
    paint: WHITE,
    meet: 0,
    across: 2,
    lit: 1,
    seed: 5,
  });
  b.use(WHITE);

  for (const y of [6.3, 7.88]) patch(front, tall.u, around(y, 0.03), -0.13);

  for (const hole of slim)
    sashes(front, glass, hole, { v: -0.17, paint: WHITE, lit: 1, seed: 6 });

  b.use(RAISED);

  for (const hole of [tall, ...slim]) front.surround(hole, 0.1, 0.06);

  front.band(
    [
      [centre - 0.85, 8.36],
      [centre, 8.6],
      [centre + 0.85, 8.36],
    ],
    0.08,
    0.2
  );
  front.block(around(centre, 0.85), [8.3, 8.37], 0.18);

  for (const u of [0.24, length - 0.24]) {
    b.use(WALL);
    front.block(around(u, 0.24), [4.1, 8.1], 0.1, 0, "upright");
    b.use(RAISED);
    front.block(around(u, 0.27), [8.06, 8.74], 0.16);
  }

  for (const u of [
    [0, centre - 0.8],
    [centre + 0.8, length],
  ] satisfies Span[])
    front.block(u, [8.08, 8.26], 0.12);

  // The arch, and a light and two half columns each side of it.
  const half = 1.22;

  const arch: Opening = {
    u: around(centre, half),
    y: [9.05, 11.5],
    rise: half,
  };

  const inner = around(centre, half + 0.14);

  const rake = (u: number) => 12.62 - Math.abs(u - centre) * 0.7;

  b.use(WALL);
  front.skin(inner, [9.05, 11.56], 0, [arch], -0.3);
  sheet(
    front,
    [
      [inner[0], 11.56],
      [inner[1], 11.56],
      [inner[1], rake(inner[1])],
      [centre, rake(centre)],
      [inner[0], rake(inner[0])],
    ],
    0
  );
  sashes(front, glass, arch, {
    v: -0.27,
    paint: FRAME,
    meet: 0.5,
    across: 3,
    lit: 1,
    glow: 0x60,
    seed: 8,
  });
  b.use(RAISED);
  rim(front, archLine(centre, half), 0.12, 0.012);
  front.band(archLine(centre, half + 0.12), 0.07, 0.1);

  for (const side of [-1, 1]) {
    const [near, far] = [centre + side * (half + 0.14), centre + side * centre];

    const span: Span = side < 0 ? [far, near] : [near, far];

    const light: Opening = {
      u: around(centre + side * (half + 0.72), 0.26),
      y: [9.05, 10.5],
    };

    b.use(WALL);
    front.skin(span, [9.05, 10.72], 0, [light], -0.25);
    sheet(
      front,
      [
        [span[0], 10.72],
        [span[1], 10.72],
        [span[1], rake(span[1])],
        [span[0], rake(span[0])],
      ],
      0
    );
    sashes(front, glass, light, {
      v: -0.22,
      paint: FRAME,
      meet: 0,
      lit: 1,
      glow: 0x60,
      seed: 8,
    });
    b.use(RAISED);

    for (const off of [half + 0.28, half + 1.16]) {
      const u = centre + side * off;
      post(front, [u, 0.02], [9.12, 10.5], 0.13);
      front.block(around(u, 0.18), [10.5, 10.64], 0.2);
    }
  }

  // The gable's roof, back to the main one.
  const [out, back] = [0.55, -3.3];
  const wide = centre + 0.5;

  for (const side of [-1, 1])
    tiles(
      front,
      [
        [centre + side * wide, rake(centre + wide) + 0.12, back],
        [centre + side * wide, rake(centre + wide) + 0.12, out],
      ],
      [
        [centre, rake(centre) + 0.12, back],
        [centre, rake(centre) + 0.12, out],
      ],
      11
    );

  b.use(RAISED);
  front.band(
    [
      [centre - wide, rake(centre + wide) - 0.12],
      [centre, rake(centre) - 0.12],
      [centre + wide, rake(centre + wide) - 0.12],
    ],
    0.24,
    out + 0.04,
    0
  );
}

/** Along the top of an arch of the corner's, from left to right. */
const archLine = (centre: number, radius: number): Span[] =>
  Array.from({ length: 13 }, (_, i) => {
    const angle = Math.PI * (1 - i / 12);

    return [
      centre + Math.cos(angle) * radius,
      10.28 + Math.sin(angle) * radius,
    ];
  });

/** The verandahs: glazed round the corner, iron-edged up Tory Street. */
function verandahs(b: ModelBuilder, tory: Elevation) {
  const [, southWest, southEast, east] = moved(WALLS, 0.02);
  const meet = tory.place(MEET, 0);
  const edge = tory.place(MEET, 2.34);

  // Its panes slope down from the walls to the edge, fanned round the corner.
  const pairs = EDGE.map((to, i): readonly [Place, Place] => {
    if (i === 0) return [meet, edge];

    if (i === EDGE.length - 1) return [east, to];
    const t = (i - 1) / (EDGE.length - 3);

    return [
      [
        southWest[0] + (southEast[0] - southWest[0]) * t,
        southWest[1] + (southEast[1] - southWest[1]) * t,
      ],
      to,
    ];
  });

  const [high, low] = [5.5, 4.52];

  for (let i = 1; i < pairs.length; i++) {
    const [[p, q], [r, s]] = [pairs[i - 1], pairs[i]];
    b.use(0x484848);
    b.polygon(
      [(p[0] + s[0]) / 2, 0, (p[1] + s[1]) / 2],
      [
        [p[0], high, p[1]],
        [q[0], low, q[1]],
        [s[0], low, s[1]],
        [r[0], high, r[1]],
      ]
    );

    const n = Math.max(1, Math.round(Math.hypot(s[0] - q[0], s[1] - q[1])));
    b.use(0x969696);

    for (let k = 0; k < n; k++) {
      const t = k / n;
      const at = (a: Place, c: Place, i: 0 | 1) => a[i] + (c[i] - a[i]) * t;
      wire(
        b,
        [at(p, r, 0), high + 0.03, at(p, r, 1)],
        [at(q, s, 0), low + 0.03, at(q, s, 1)],
        0.035
      );
    }
  }

  edged(b, [edge, ...EDGE.slice(1)], [4, 4.56], DARK);
  b.use(SHADE);

  for (let i = 1; i < pairs.length; i++) {
    const [[p, q], [r, s]] = [pairs[i - 1], pairs[i]];
    flat(b, [p, q, s, r], 4.04, false);
  }

  b.use(DARK);
  tory.face(
    [
      [MEET, 3.6, 0],
      [MEET, 3.6, 2.34],
      [MEET, 4.56, 2.34],
      [MEET, 5.5, 0],
    ],
    [-1, 0, 0]
  );

  // The other's flat, with ironwork hung from its edge.
  const iron = new Elevation(b, tory.place(0, 2.32), tory.place(MEET, 2.32));
  b.use(0x6e6e6e);

  for (const [y, up] of [
    [4.05, 1],
    [3.6, -1],
  ])
    tory.face(
      [
        [0, y, 0],
        [MEET, y, 0],
        [MEET, y, 2.32],
        [0, y, 2.32],
      ],
      [0, up, 0]
    );

  // A low lid along the wall, on a box.
  b.use(0x7a7a7a);
  tory.moulding(
    [8.9, 19],
    [
      [0.8, 4.05],
      [0.8, 4.44],
      [1.25, 4.44],
      [1.25, 4.54],
      [0, 4.92],
    ]
  );
  b.use(0x585858);
  iron.block([0, MEET], [3.62, 4.1], 0.07, -0.05);
  b.use(0x7a7a7a);
  iron.block([0, MEET], [4.04, 4.14], 0.12, -0.05);
  iron.block([0, MEET], [3.56, 3.62], 0.1, -0.05);

  for (let u = 0.2; u < MEET - 0.2; u += 0.42)
    iron.disc(u, 3.83, 0.12, 0.08, { sides: 6 });

  iron.row([0, MEET], [3.36, 3.56], 0.04, 0.21, 0.1);
}

function street(
  tory: Elevation,
  front: Elevation,
  splay: Elevation,
  glass: PaneBuilder
) {
  const { b } = tory;

  shops(
    tory,
    glass,
    [
      { span: [0.4, 5.6], door: [3.9, 5.4], over: 4, seed: 25 },
      { span: [6.2, 11], over: 4, seed: 26 },
      { span: [11.6, 16.3], door: [12, 13.2], over: 4, seed: 27 },
      { span: [17, 23], door: [21.6, 22.8], over: 5, seed: 28 },
      { span: [23.8, 29.6], door: [24, 25.2], over: 5, seed: 29 },
    ],
    {
      foot: (u) => -0.8 + u * 0.014,
      top: 3.05,
      tone: 0x565656,
      frame: FRAME,
      riser: 0.5,
      transom: 0.7,
    }
  );

  // Black boards, with a door or two, where the posters go.
  b.use(DARK);
  course(
    b,
    [
      tory.place(MEET - 0.1, 0),
      splay.place(0, 0),
      front.place(0, 0),
      front.place(front.length, 0),
    ],
    [
      [0.03, -0.9],
      [0.03, 4.05],
    ],
    { caps: false }
  );

  for (const [wall, spans, door] of [
    [tory, [30.4, 32.8, 35.2, 37.6, 41.2], 39.8],
    [splay, [0.4, 2.95], undefined],
    [front, [0.45, 2.85, 6.4, 8.4, 12.2], 10.8],
  ] as const) {
    for (const u of spans) {
      b.use(0x767676);
      wall.block([u, u + 1.9], [0.55, 2.5], 0.07, 0.03);
      b.use(0x9a9a9a);
      patch(wall, [u + 0.06, u + 0.92], [0.62, 2.43], 0.075);
      b.use(0x848484);
      patch(wall, [u + 0.98, u + 1.84], [0.62, 2.43], 0.075);
    }

    if (door === undefined) continue;

    b.use(0x3c3c3c, 0x1c1c1c);
    wall.block([door, door + 1.1], [-0.5, 2.2], 0.05, 0.03);
  }

  b.use(0x808080, 0xffffff);

  for (const u of [2.5, 8.5, 14.5, 20.5, 26.5])
    tory.block(around(u, 0.3), [3.45, 3.5], 1.2, 1.06);

  for (const u of [3, 8, 13])
    front.block(around(u, 0.3), [3.99, 4.04], 1.6, 1.46);

  // The restaurant's signs, under the verandah by its door.
  for (const u of [3.4, 6.1, 9.2])
    hangingSign(tory, [u, 2.55], {
      from: 0.35,
      wide: 1.75,
      tall: 0.6,
      board: 0x5a5a5a,
    });
}

/** The street walls' line with its two ends a little longer. */
const BAND: readonly Place[] = [
  [2.62, -26.16],
  WALLS[1],
  WALLS[2],
  [0.92, 24.78],
];

export const dragons: Civic = {
  id: "dragons",
  name: "Dragons",
  osm: 293131747,
  site: [1749165.1, 5427161.8, 2.6],
  gone: [
    {
      outline: [...moved(BAND, -0.14), ...moved(BAND, 0.95).reverse()],
      high: 11.1,
    },
    // The verandah, which is thinner than the council's round the corner.
    {
      outline: [...moved(BAND, -0.14), ...moved(BAND, 3.6).reverse()],
      high: 5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [north, west, south, east] = moved(WALLS, 0.02);
    const tory = new Elevation(b, north, west);
    const splay = new Elevation(b, west, south);
    const front = new Elevation(b, south, east);

    middle(tory, glass, TORY);
    middle(front, glass, COURTENAY);
    topFloor(tory, glass, TORY, 40);
    topFloor(front, glass, COURTENAY, 80);
    corner(splay, glass);
    b.use(RAISED);
    course(
      b,
      [north, west, south, east],
      [
        [0, 8.7],
        [0.1, 8.74],
        [0.15, 8.84],
        [0.3, 8.9],
        [0.3, 9],
        [0, 9.06],
      ]
    );

    // The tiled slopes along the two streets.
    const { length } = tory;
    tiles(
      tory,
      [
        [0, EAVES.y, EAVES.out],
        [length + 0.25, EAVES.y, EAVES.out],
      ],
      [
        [0, 12.43, -3.5],
        [length, 12.43, -3.5],
      ],
      15
    );
    tiles(
      front,
      [
        [-0.25, EAVES.y, EAVES.out],
        [front.length, EAVES.y, EAVES.out],
      ],
      [
        [0.4, 12.43, -3.5],
        [front.length, 11.55, -3.5],
      ],
      15
    );

    verandahs(b, tory);
    street(tory, front, splay, glass);
    b.use(WALL);
    flank(tory, 0, -1, [-1.3, 9.1], 0, -0.3);
    flank(front, front.length, 1, [-0.8, 9.1], 0, -0.3);

    return { solid: b.build(), glass: glass.build() };
  },
};

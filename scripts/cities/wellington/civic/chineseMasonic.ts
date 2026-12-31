import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { moved, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { bars } from "./ghuzneeParts";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import type { Civic } from "./types";

// The Chinese Masonic Society's hall at 23 Frederick Street (1925), home of
// the Chee Kung Tong until 1975: a small plastered front with its name along
// the parapet, a balcony over the door, and three characters in a panel.
//
// The council's block is behind it, with a new front on it. The front's off
// the Wellington Heritage Festival's photo of July 2026, sizes from the
// council's photos of 2022, and its name and date from Heritage New Zealand.
//
// Guessed: the balcony's depth, how the back stair goes, and the lower windows
// down the alley, which is mostly hidden.

const WALL = 0x828282;
const TRIM = 0x747474;
const RAISED = 0x929292;
const WORN = 0x585858;
const IRON = 0x464646;
const DOOR = 0x3e3e3e;
const STEP = 0x5a5a5a;
const BOARDS = 0x4a4a4a;

/** The block's corners: the street front from its left, then the alley. */
const FRONT: readonly Place[] = [
  [6.3, -6],
  [-0.9, -9.2],
];

const ALLEY: readonly Place[] = [
  [-1.05, -9.25],
  [-7, 4.05],
];

const OUT = 0.22;
const MIDDLE = 3.68;
const DOORS = [1.45, 5.95];
const DECK = 3.6;

/** 致公堂, Chee Kung Tong: strokes in a square one across. */
const CHARACTERS: readonly (readonly (readonly Span[])[])[] = [
  [
    [
      [0.05, 0.92],
      [0.48, 0.92],
    ],
    [
      [0.24, 0.92],
      [0.1, 0.62],
      [0.42, 0.66],
    ],
    [
      [0.36, 0.76],
      [0.46, 0.58],
    ],
    [
      [0.08, 0.36],
      [0.46, 0.36],
    ],
    [
      [0.27, 0.56],
      [0.27, 0.1],
    ],
    [
      [0.03, 0.08],
      [0.5, 0.14],
    ],
    [
      [0.68, 0.98],
      [0.54, 0.66],
    ],
    [
      [0.62, 0.78],
      [0.96, 0.78],
    ],
    [
      [0.84, 0.78],
      [0.76, 0.42],
      [0.5, 0.04],
    ],
    [
      [0.62, 0.6],
      [0.78, 0.28],
      [0.98, 0.04],
    ],
  ],
  [
    [
      [0.42, 0.95],
      [0.1, 0.5],
    ],
    [
      [0.58, 0.95],
      [0.9, 0.5],
    ],
    [
      [0.48, 0.5],
      [0.22, 0.12],
      [0.72, 0.16],
    ],
    [
      [0.62, 0.34],
      [0.8, 0.05],
    ],
  ],
  [
    [
      [0.5, 1],
      [0.5, 0.84],
    ],
    [
      [0.26, 0.96],
      [0.34, 0.84],
    ],
    [
      [0.74, 0.96],
      [0.66, 0.84],
    ],
    [
      [0.1, 0.66],
      [0.12, 0.8],
      [0.9, 0.8],
      [0.86, 0.66],
    ],
    [
      [0.3, 0.7],
      [0.3, 0.48],
      [0.7, 0.48],
      [0.7, 0.7],
    ],
    [
      [0.24, 0.3],
      [0.76, 0.3],
    ],
    [
      [0.5, 0.46],
      [0.5, 0.04],
    ],
    [
      [0.08, 0.04],
      [0.92, 0.04],
    ],
  ],
];

/** Lines on a wall, each a flat strip `wide` m across. */
function strokes(
  wall: Elevation,
  lines: readonly (readonly Span[])[],
  [u, y]: Span,
  size: number,
  v: number,
  wide: number
) {
  for (const line of lines)
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]].map(([a, c]): Span => [
        u + (a - 0.5) * size,
        y + c * size,
      ]);

      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

      const [dx, dy] = [
        (((q[0] - p[0]) / length) * wide) / 2,
        (((q[1] - p[1]) / length) * wide) / 2,
      ];

      sheet(
        wall,
        [
          [p[0] - dx - dy, p[1] - dy + dx],
          [q[0] + dx - dy, q[1] + dy + dx],
          [q[0] + dx + dy, q[1] + dy - dx],
          [p[0] - dx + dy, p[1] - dy - dx],
        ],
        v
      );
    }
}

/** A flat hood on a frieze, over a door. */
function hood(front: Elevation, u: number, half: number, y: number) {
  front.block(around(u, half - 0.08), [y, y + 0.18], 0.07);
  front.moulding(around(u, half), [
    [0.07, y + 0.16],
    [0.16, y + 0.2],
    [0.24, y + 0.3],
    [0.24, y + 0.36],
    [0, y + 0.39],
  ]);
}

function wallOf(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const upper = DOORS.map((u): Opening => ({
    u: around(u, 0.42),
    y: [DECK, 5.85],
  }));

  const lower = DOORS.map((u): Opening => ({
    u: around(u, 0.32),
    y: [0.85, 2.15],
  }));

  const way: Opening = { u: around(MIDDLE, 0.74), y: [-0.25, 2.28] };

  b.use(WALL);
  front.skin(
    [0, length],
    [-1.6, 8.84],
    0,
    [...upper, ...lower, way],
    -OUT + 0.02
  );
  ends(front, [0, length], [-1.6, 8.84], 0, -OUT);
  b.use(TRIM);
  front.block([0, length], [-1.6, -0.35], 0.04);

  for (const hole of upper) {
    const u = (hole.u[0] + hole.u[1]) / 2;
    sashes(front, glass, hole, {
      v: -0.15,
      paint: DOOR,
      meet: 0,
      frame: 0.17,
      lit: 0.6,
      seed: u,
    });
    b.use(DOOR);
    patch(front, hole.u, [DECK, DECK + 0.9], -0.11);
    b.use(TRIM);
    front.surround(hole, 0.19, 0.05);
    hood(front, u, 0.8, 6.02);
    b.use(RAISED);
    front.disc(u, 6.63, 0.13, 0.03, { sides: 12, back: 0 });
    b.use(WALL);
    front.disc(u, 6.63, 0.085, 0.034, { sides: 12 });
  }

  for (const hole of lower) {
    sashes(front, glass, hole, {
      v: -0.16,
      paint: DOOR,
      meet: 0.66,
      small: [3, 2],
      lit: 0.7,
      frame: 0.05,
      seed: hole.u[0] + 3,
    });
    b.use(TRIM);
    front.surround(hole, 0.12, 0.03);
    front.block(
      [hole.u[0] - 0.24, hole.u[1] + 0.24],
      [hole.y[0] - 0.14, hole.y[0]],
      0.14
    );
  }

  // The way in: a dark porch behind an iron gate, up tiled steps.
  b.use(0x4c4c4c, 0x1c1c1c);
  patch(front, way.u, way.y, -OUT + 0.02);
  b.use(DOOR, 0x101010);
  patch(front, around(MIDDLE + 0.1, 0.46), [-0.25, 1.9], -OUT + 0.025);
  b.use(IRON);
  bars(front, around(MIDDLE, 0.7), [-0.15, 1.85], -0.05, {
    every: 0.13,
    wide: 0.022,
    rail: 0.03,
  });
  b.use(STEP);

  for (let i = 0; i < 4; i++)
    front.block(
      around(MIDDLE, 0.74),
      [-1.5, -0.25 - 0.17 * i],
      0.02 + 0.27 * i,
      -OUT + 0.02
    );
  b.use(TRIM);

  for (const side of [-1, 1]) {
    const u = MIDDLE + side * 0.92;
    front.block(around(u, 0.18), [-1.2, 2.3], 0.08, 0, "upright");
    front.block(around(u, 0.11), [-0.7, 2.05], 0.12, 0, "upright");
    front.block(around(u, 0.21), [2.12, 2.3], 0.15);
    front.block(around(u, 0.23), [-1.2, -0.6], 0.14);
  }

  front.block(around(MIDDLE, 1.1), [2.3, 2.78], 0.09);
  front.moulding(around(MIDDLE, 1.3), [
    [0.09, 2.74],
    [0.2, 2.8],
    [0.3, 2.94],
    [0.3, 3.02],
    [0, 3.06],
  ]);
}

/** The three characters in their frame, and the name and date over them. */
function lettered(front: Elevation) {
  const { b, length } = front;
  b.use(TRIM);
  const panel: Opening = { u: around(MIDDLE, 0.5), y: [4.62, 6.36] };
  front.surround(panel, 0.24, 0.05);
  front.surround({ u: around(MIDDLE, 0.62), y: [4.5, 6.48] }, 0.1, 0.09, 0.05);
  front.moulding(around(MIDDLE, 0.95), [
    [0, 4.34],
    [0.12, 4.4],
    [0.16, 4.5],
    [0, 4.54],
  ]);
  b.use(RAISED);

  for (const [i, character] of CHARACTERS.entries())
    strokes(front, character, [MIDDLE, 5.86 - i * 0.55], 0.4, 0.03, 0.05);

  front.letters(
    "THE WELLINGTON CHINESE MASONIC SOCIETY INCORPORATED",
    [length / 2, 7.92, 0],
    0.2,
    { weight: 0.15, depth: 0.03, flat: true }
  );

  for (const [text, side] of [
    ["19", -1],
    ["25", 1],
  ] as const)
    front.letters(text, [MIDDLE + side * 1.03, 8.5, 0], 0.26, {
      weight: 0.17,
      depth: 0.05,
      flat: true,
    });
}

/** The cornice on its small brackets, and the round-headed top. */
function crown(front: Elevation) {
  const { b, length } = front;
  const span: Span = [0.3, length - 0.3];

  b.use(WALL);

  for (const y of [6.86, 7.02])
    front.block([0.12, length - 0.12], [y, y + 0.05], 0.03);

  front.moulding(span, [
    [0, 7.18],
    [0.08, 7.22],
    [0.08, 7.32],
    [0, 7.34],
  ]);
  b.use(WORN);
  front.row([0.5, length - 0.5], [7.36, 7.48], 0.26, 0.56, 0.11, 0);
  front.moulding(span, [
    [0, 7.48],
    [0.34, 7.49],
    [0.38, 7.6],
    [0.44, 7.66],
    [0, 7.78],
  ]);
  b.use(TRIM);
  front.block([0.3, length - 0.3], [8.36, 8.44], 0.06);

  // The coping, over to the back of the parapet.
  b.use(0x6a6a6a);
  front.block([-0.03, length + 0.03], [8.84, 8.9], 0.04, -0.5);

  const half = 0.74;

  const dome = Array.from({ length: 13 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 12);

    return [
      MIDDLE + Math.cos(angle) * half,
      8.88 + Math.sin(angle) * half * 0.98,
    ];
  });

  const outline: Span[] = [
    [MIDDLE - half, 8.44],
    ...dome,
    [MIDDLE + half, 8.44],
  ];

  b.use(WALL);
  front.shape(outline, 0.03, -0.3);
  front.face(
    outline.map(([u, y]) => [u, y, -0.3] as const),
    [0, 0, -1]
  );
  b.use(0x606060);
  front.band(dome.slice(2, 11), 0.05, 0.05, -0.32);

  // The square and compasses.
  b.use(RAISED);
  strokes(
    front,
    [
      [
        [0.12, 0.1],
        [0.5, 0.95],
        [0.88, 0.1],
      ],
      [
        [0.1, 0.62],
        [0.5, 0.12],
        [0.9, 0.62],
      ],
    ],
    [MIDDLE, 8.72],
    0.62,
    0.05,
    0.05
  );
}

/** A balcony on a wall: its floor, and rails on three sides. */
function balcony(
  wall: Elevation,
  [l, r]: Span,
  deck: number,
  out: number,
  floor: number
) {
  const { b } = wall;
  b.use(floor);
  wall.block([l, r], [deck - 0.17, deck], out);
  b.use(IRON);

  const sides = [
    { along: wall, span: [l + 0.03, r - 0.03] as const, v: out - 0.05 },
    {
      along: new Elevation(b, wall.place(l + 0.05, 0), wall.place(l + 0.05, 1)),
      span: [0.05, out - 0.05] as const,
      v: 0,
    },
    {
      along: new Elevation(b, wall.place(r - 0.05, 1), wall.place(r - 0.05, 0)),
      span: [1.05 - out, 0.95] as const,
      v: 0,
    },
  ];

  for (const { along, span, v } of sides) {
    bars(along, span, [deck + 0.1, deck + 0.88], v, {
      every: 0.16,
      rail: 0.04,
    });
    along.block(span, [deck + 0.99, deck + 1.03], v + 0.025, v - 0.025);
  }
}

/** Down the alley: windows, and a balcony on a curve of boards. */
function alleyOf(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  b.use(WALL);
  patch(wall, [0, wall.length], [-1.4, 6.62], 0);
  ends(wall, [0, wall.length], [-1.4, 6.62], 0, -0.12);
  // The front's high wall, back round the corner.
  wall.block([0, 2.42], [6.62, 8.19], 0, -0.3);

  for (const [u, half, low, high] of [
    [1.5, 0.42, 4.5, 6.35],
    [4.6, 0.95, 3.6, 6.35],
    [8.1, 0.9, 4.6, 6.35],
    [6.4, 0.42, 0.2, 2.1],
    [8.9, 0.45, 0.5, 2.1],
  ])
    sashes(
      wall,
      glass,
      { u: around(u, half), y: [low, high] },
      { v: 0.08, paint: DOOR, meet: 0, across: half > 0.6 ? 3 : 1, seed: u }
    );

  b.use(TRIM);

  for (const [u, half] of [
    [1.5, 0.5],
    [4.6, 1.05],
    [8.1, 1],
  ])
    wall.block(around(u, half), [6.35, 6.47], 0.1);

  const span: Span = [3.1, 9.4];
  const deck = 3.45;
  balcony(wall, span, deck, 1, WORN);
  b.use(BOARDS);

  const curve = [0, 1, 2, 3, 4].map((i): Span => {
    const angle = (i / 4) * (Math.PI / 2);

    return [0.96 * Math.cos(angle), deck - 0.17 - 1.05 * Math.sin(angle)];
  });

  for (let i = 1; i < curve.length; i++) {
    const [[v, y], [w, z]] = [curve[i - 1], curve[i]];
    wall.face(
      [
        [span[0], y, v],
        [span[1], y, v],
        [span[1], z, w],
        [span[0], z, w],
      ],
      [0, -1, 0.6]
    );
  }

  for (const [u, side] of [
    [span[0], -1],
    [span[1], 1],
  ])
    wall.face(
      [[0, deck - 0.17] as const, ...curve].map(([v, y]) => [u, y, v] as const),
      [side, 0, 0]
    );

  // The stair at the end of the alley, up to the balcony.
  const [near, far] = [0.95, 4.1];
  const foot = 0.1;
  const count = 14;
  b.use(STEP);

  for (let i = 0; i < count; i++) {
    const v = far - ((far - near) * i) / count;
    const y = foot + ((deck - foot) * (i + 1)) / count;
    wall.block([9.5, 10.5], [y - 0.06, y], v, v - (far - near) / count - 0.02);
  }

  b.use(TRIM);

  for (const u of [9.5, 10.5])
    for (const side of [-1, 1])
      wall.face(
        [
          [u, foot - 0.2, far],
          [u, foot + 0.1, far],
          [u, deck, near],
          [u, deck - 0.45, near],
        ],
        [side, 0, 0]
      );
  b.use(IRON);
  rod(wall, [9.5, foot + 1, far], [9.5, deck + 1, near], 0.025);
}

/** Its gutter, and the front balcony's brackets. */
function smallThings(front: Elevation, alley: Elevation) {
  const { b, length } = front;
  b.use(TRIM);
  front.row([0.5, length - 0.7], [3.2, 3.43], 0.75, 1.62, 0.16, 0);
  b.use(WORN);
  bar(front, [-0.02, length - 0.42], [3.36, 3.46], 0.98);
  b.use(0x5c5c5c);
  alley.block([2.2, 11.4], [6.62, 6.74], 0.16);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [start, end] = moved(FRONT, OUT);
  const front = new Elevation(b, start, end);
  const [near, far] = moved(ALLEY, 0.1);
  const alley = new Elevation(b, near, far);
  wallOf(front, glass);
  lettered(front);
  crown(front);
  balcony(front, [-0.05, front.length - 0.4], DECK, 0.95, WORN);
  smallThings(front, alley);
  alleyOf(alley, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const chineseMasonic: Civic = {
  id: "chinese-masonic",
  name: "Chinese Masonic Society Building",
  osm: 254754563,
  site: [1748861, 5426797, 11.4],
  create,
};

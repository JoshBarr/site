import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Metropolitan Cathedral of the Sacred Heart on Hill Street: Francis
// Petre's basilica of 1901, in red brick and white plaster, with a portico of
// six Ionic columns that looks east.
//
// The council flew over in 2022, when the whole church was wrapped up in
// scaffolding, and that's what its model has: a box a metre and more outside
// each wall, steps of planks in front of the gable, and nothing at all behind
// the columns' place. So all of that is GONE, and only the block's roof, its
// crosses and what adjoins it are kept. The front is from Gordon Haws' photo
// of 2005, taken square on, and the side to Hill Street from Pear285's of
// 2015, both on Wikimedia Commons: they're as wide as each other's columns and
// the block's roof make them. The bell frame is in both. The west end and the
// north side are only seen through the scaffolding from the air, so they're
// plainer, and what's low down on them is a guess, like the lamps.

const BRICK = 0x626262;
const WHITE = 0xcacaca;
const SHADE = 0x8e8e8e;
const FLUTE = 0x9c9c9c;
const GREY = 0x868686;
const PLINTH = 0x7c7c7c;
const PEDESTAL = 0x747474;
const STONE = 0x6c6c6c;
const LEAD = 0x7a7a7a;
const GLASS = 0x3e3e3e;
const BAR = 0x606060;
const DOOR = 0x4a4a4a;
const PANEL = 0x5a5a5a;
const GOLD = 0x767676;
const STEEL = 0x4e4e4e;
const BRONZE = 0x707070;
const DARK = 0x4a4a4a;
const LAMP = 0xffffff;
const LIT = 0x6a6a6a;

/** Each side as its photo has it: from its left end, and out from the middle. */
const SIDES = {
  east: [
    [-0.69, 12.67],
    [0.0541, -0.9985],
  ],
  south: [
    [-31.3, -1.46],
    [0.9989, 0.0466],
  ],
  north: [
    [14.02, 0.8],
    [-0.9984, -0.057],
  ],
  west: [
    [0.66, -11.74],
    [-0.0563, 0.9984],
  ],
} satisfies Record<string, [Place, Place]>;

function facing(b: ModelBuilder, side: keyof typeof SIDES) {
  const [[x, z], [dx, dz]] = SIDES[side];

  return new Elevation(b, [x, z], [x + dx * 10, z + dz * 10]);
}

/** The middle of the front, and its columns to either side of it. */
const MIDDLE = 12.1;
const COLUMNS = [-6.65, -3.99, -1.33, 1.33, 3.99, 6.65].map((u) => MIDDLE + u);

/** How far out things are on the front. */
const BACK = 7.9;
const COLUMN = 10.3;
const FRIEZE = 10.83;

/** Each wall to the south, from the ridge outwards. */
const CLERESTORY = 7.24;
const AISLE = 9.87;
const TOWER = 10.5;

/** The portico's floor. */
const FLOOR = -0.35;

/** Under the ground on every side. */
const FOOT = -5;

/** The mouldings along the top of every wall, [out, up from its foot]. */
const CROWN: Span[] = [
  [0, 0],
  [0.05, 0],
  [0.05, 0.42],
  [0.13, 0.5],
  [0.02, 0.52],
  [0.02, 1.32],
  [0.12, 1.36],
  [0.12, 1.56],
  [0.4, 1.62],
  [0.42, 1.8],
  [0.56, 1.96],
];

/** Half a circle from left to right, about [u, y]. */
const round = (u: number, y: number, radius: number, steps = 7) =>
  Array.from({ length: steps + 1 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / steps);

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

/** A flat shape on a wall. */
const flat = (wall: Elevation, points: Span[], v: number) =>
  wall.face(
    points.map(([u, y]) => [u, y, v]),
    [0, 0, 1]
  );

const wide = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  flat(
    wall,
    [
      [l, low],
      [r, low],
      [r, high],
      [l, high],
    ],
    v
  );

/** Mouldings round what stands out from a wall: its front and both its ends. */
function crown(
  wall: Elevation,
  [l, r]: Span,
  [back, v]: Span,
  profile: Span[],
  top = true
) {
  const rings = profile.map(([out, y]): Vec[] => [
    wall.at([l - out, y, back]),
    wall.at([l - out, y, v + out]),
    wall.at([r + out, y, v + out]),
    wall.at([r + out, y, back]),
  ]);

  wall.b.loft(rings, { caps: false, ring: false });

  if (!top) return;
  const [out, y] = profile[profile.length - 1];

  wall.face(
    [
      [l - out, y, back],
      [l - out, y, v + out],
      [r + out, y, v + out],
      [r + out, y, back],
    ],
    [0, 1, 0]
  );
}

const raised = (y: number, tall = 1, out = 1) =>
  CROWN.map(([v, up]): Span => [v * out, y + up * tall]);

/** The ledge halfway up, round the towers and along the front. */
const STRING: Span[] = [
  [0, 5.55],
  [0.06, 5.55],
  [0.06, 5.75],
  [0.26, 5.82],
  [0.3, 5.96],
  [0, 6.04],
];

/** White plaster lined out as blocks of stone. */
function rusticated(wall: Elevation, [l, r]: Span, y: Span, v: number) {
  const { b } = wall;
  b.use(WHITE);
  wide(wall, [l, r], y, v);
  b.use(SHADE);
  const n = Math.round((y[1] - y[0]) / 0.44);

  for (let i = 1; i < n; i++) {
    const at = y[0] + ((y[1] - y[0]) * i) / n;
    wide(wall, [l, r], [at - 0.025, at + 0.025], v + 0.02);
  }
}

/** A round-headed window with bars across it, in a white frame on a sill. */
function arched(
  wall: Elevation,
  u: number,
  half: number,
  [sill, top]: Span,
  v: number,
  { lit = false, frame = 0.17, bars = 3 } = {}
) {
  const { b } = wall;
  const spring = top - half;
  const line = round(u, spring, half);

  b.use(GLASS, lit ? LIT : 0);
  flat(wall, [[u - half, sill], ...line, [u + half, sill]], v + 0.02);

  b.use(BAR);
  wide(wall, [u - 0.025, u + 0.025], [sill, top], v + 0.035);

  for (let i = 1; i <= bars; i++) {
    const y = sill + ((spring - sill) * i) / bars;
    wide(wall, [u - half, u + half], [y - 0.02, y + 0.02], v + 0.035);
  }

  b.use(WHITE);
  wall.band(line, frame, v + 0.12, v, false);

  for (const side of [-1, 1]) {
    const [p, q] = [u + side * half, u + side * (half + frame)];
    wall.block(
      [Math.min(p, q), Math.max(p, q)],
      [sill, spring],
      v + 0.12,
      v,
      "upright"
    );
  }

  wall.block(
    [u - half - frame - 0.08, u + half + frame + 0.08],
    [sill - 0.16, sill],
    v + 0.22,
    v
  );
}

/** The white arch that a bay's brick is set in, down to the ledge under it. */
function bay(
  wall: Elevation,
  u: number,
  radius: number,
  [foot, spring]: Span,
  v: number,
  imposts = true
) {
  wall.b.use(WHITE);
  wall.band(round(u, spring, radius, 8), 0.24, v + 0.1, v, false);

  for (const side of [-1, 1]) {
    const middle = u + side * (radius + 0.12);
    wide(wall, [middle - 0.1, middle + 0.1], [foot, spring], v + 0.03);

    if (!imposts) continue;

    wall.block(
      [middle - 0.17, middle + 0.17],
      [spring - 0.2, spring],
      v + 0.13,
      v
    );
  }
}

function pilaster(wall: Elevation, u: number, [low, high]: Span, v: number) {
  wall.b.use(GREY);
  wall.block([u - 0.3, u + 0.3], [low, high - 0.2], v + 0.26, v, "upright");
  wall.block([u - 0.38, u + 0.38], [high - 0.2, high], v + 0.34, v, "hung");

  // What's down behind a ledge has no foot to show.
  if (low < 5) wall.block([u - 0.36, u + 0.36], [low, low + 0.24], v + 0.33, v);
}

/** One Ionic column on its pedestal, its capital's scrolls to the front. */
function column(wall: Elevation, u: number, v: number, turned = true) {
  const { b } = wall;

  b.use(PEDESTAL);

  const tier = (half: number, y: number) =>
    [
      [u - half, v - half],
      [u - half, v + half],
      [u + half, v + half],
      [u + half, v - half],
    ].map(([p, q]) => wall.at([p, y, q]));

  b.loft(
    [
      tier(0.8, FLOOR),
      tier(0.8, 0),
      tier(0.7, 0.06),
      tier(0.7, 1.74),
      tier(0.84, 1.98),
    ],
    { caps: false }
  );
  wall.face(
    [-1, 1].flatMap((side) => [
      [u - side * 0.84, 1.98, v - 0.84] as const,
      [u + side * 0.84, 1.98, v + 0.84] as const,
    ]),
    [0, 1, 0]
  );

  if (turned)
    for (const [tone, half, low, high] of [
      [STONE, 0.47, 0.32, 1.5],
      [PLINTH, 0.41, 0.38, 1.44],
    ]) {
      b.use(tone);
      wide(
        wall,
        [u - half, u + half],
        [low, high],
        v + 0.69 + (0.5 - half) / 5
      );
    }

  const ring = (radius: number, y: number, sides: number) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = ((i + 0.5) / sides) * Math.PI * 2;

      return wall.at([
        u + Math.sin(angle) * radius,
        y,
        v + Math.cos(angle) * radius,
      ]);
    });

  b.use(WHITE);

  if (turned) b.loft([tier(0.68, 1.98), tier(0.68, 2.1)]);

  b.loft(
    (turned
      ? [
          [0.67, 2.1],
          [0.57, 2.22],
          [0.63, 2.33],
          [0.5, 2.44],
        ]
      : [
          [0.7, 1.98],
          [0.5, 2.44],
        ]
    ).map(([radius, y]) => ring(radius, y, turned ? 11 : 8)),
    { caps: false }
  );

  // The flutes are every other side of it, in shade.
  const sides = turned ? 24 : 12;
  const [foot, neck] = [ring(0.5, 2.44, sides), ring(0.42, 9.06, sides)];
  const inside = wall.at([u, 5, v]);

  for (const [tone, from] of [
    [WHITE, 0],
    [FLUTE, 1],
  ]) {
    b.use(tone);

    for (let i = from; i < sides; i += 2)
      b.quad(
        inside,
        foot[i],
        foot[(i + 1) % sides],
        neck[(i + 1) % sides],
        neck[i]
      );
  }

  b.use(WHITE);
  wall.block([u - 0.5, u + 0.5], [9.06, 9.42], v + 0.44, v - 0.44);
  wall.block([u - 0.6, u + 0.6], [9.42, 9.64], v + 0.52, v - 0.52, "hung");

  if (!turned) return;

  for (const side of [-1, 1]) {
    b.use(WHITE);
    wall.disc(u + side * 0.52, 9.2, 0.25, v + 0.5, {
      sides: 8,
      back: v - 0.5,
    });
    b.use(SHADE);
    wall.disc(u + side * 0.52, 9.19, 0.17, v + 0.515, { sides: 8 });
    b.use(WHITE);
    wall.disc(u + side * 0.52, 9.18, 0.1, v + 0.53, { sides: 6 });
  }
}

/** The gable's sloping mouldings, by how far under its top they start and end. */
function rake(wall: Elevation, [low, high]: Span, v: number, back: number) {
  const reach = 8.15;
  const [foot, top] = [11.62, 16.18];

  for (const side of [-1, 1])
    wall.shape(
      [
        [MIDDLE + side * reach, foot - low],
        [MIDDLE, top - low],
        [MIDDLE, top - high],
        [MIDDLE + side * reach, foot - high],
      ],
      v,
      back
    );
}

/** The sloping row of dentils under them, only their shades. */
function teeth(wall: Elevation) {
  const slope = (16.18 - 11.62) / 8.15;
  wall.b.use(SHADE);

  for (const side of [-1, 1])
    for (let i = 0; i < 27; i++) {
      const [p, q] = [0.32 + i * 0.26, 0.45 + i * 0.26];

      const at = (u: number, under: number): Span => [
        MIDDLE + side * u,
        16.18 - slope * u - under,
      ];

      flat(wall, [at(p, 0.98), at(q, 0.98), at(q, 0.8), at(p, 0.8)], 10.99);
    }
}

function portico(b: ModelBuilder) {
  const wall = facing(b, "east");
  const ends: Span = [4.92, 19.28];

  for (const u of COLUMNS) column(wall, u, COLUMN);

  // Two more stand against the wall behind the end ones.
  for (const u of [COLUMNS[0], COLUMNS[5]]) column(wall, u, 8.5, false);

  b.use(WHITE);
  crown(wall, ends, [BACK, FRIEZE - 0.02], raised(9.64), false);

  // The beam over the columns from under, and the ceiling behind it.
  const [l, r] = ends;

  const down = (u: Span, v: Span, y: number) =>
    wall.face(
      [
        [u[0], y, v[0]],
        [u[1], y, v[0]],
        [u[1], y, v[1]],
        [u[0], y, v[1]],
      ],
      [0, -1, 0]
    );

  down([l - 0.05, r + 0.05], [9.85, FRIEZE + 0.05], 9.64);
  down([l - 0.05, l + 0.95], [BACK, 9.85], 9.64);
  down([r - 0.95, r + 0.05], [BACK, 9.85], 9.64);
  b.use(0xb0b0b0);
  down([l + 0.95, r - 0.95], [BACK, 9.85], 10.3);

  for (const [u, side] of [
    [l + 0.95, 1],
    [r - 0.95, -1],
  ])
    wall.face(
      [
        [u, 9.64, BACK],
        [u, 9.64, 9.85],
        [u, 10.3, 9.85],
        [u, 10.3, BACK],
      ],
      [side, 0, 0]
    );

  // To the north the block's eaves come out further than it: they're white too.
  b.use(WHITE);
  wide(wall, [r, r + 0.47], [10.84, 11.62], FRIEZE - 0.01);
  wide(
    new Elevation(b, [11.18, -6.42], [8.5, -6.57]),
    [0, 2.68],
    [10.84, 11.62],
    0.03
  );

  b.use(SHADE);
  wall.row([l, r], [11.02, 11.18], FRIEZE + 0.13, 0.26, 0.12);

  b.use(GOLD);
  wall.letters(
    "S S. CORDI JESU DEDICATUM. A.D. MCMI.",
    [MIDDLE, 10.28, FRIEZE + 0.03],
    0.56,
    { weight: 0.19, flat: true }
  );

  // The gable: plain, in deep mouldings.
  b.use(WHITE);
  flat(
    wall,
    [
      [MIDDLE - 7.6, 11.5],
      [MIDDLE + 7.6, 11.5],
      [MIDDLE, 15.6],
    ],
    FRIEZE + 0.03
  );
  rake(wall, [0.72, 1.06], 10.97, 10.7);
  rake(wall, [0.3, 0.74], 11.22, 10.6);
  rake(wall, [0, 0.32], 11.36, 9.6);
  teeth(wall);

  // The floor, and six steps down to the forecourt.
  b.use(STONE);

  for (let i = 0; i < 7; i++) {
    const out = 11.35 + i * 0.33;
    const y = FLOOR - i * 0.21;
    wall.block([4.1, 24.4], [i < 6 ? y - 0.21 : -2.6, y], out, out - 0.4);
  }

  wall.block([1.95, 24.4], [-2.6, FLOOR], 11.35, BACK - 0.2);
}

function doorway(
  wall: Elevation,
  u: number,
  half: number,
  top: number,
  leaves: number
) {
  const { b } = wall;
  const v = BACK;

  b.use(WHITE);
  wall.block(
    [u - half - 0.24, u - half],
    [FLOOR, top + 0.2],
    v + 0.16,
    v,
    "upright"
  );
  wall.block(
    [u + half, u + half + 0.24],
    [FLOOR, top + 0.2],
    v + 0.16,
    v,
    "upright"
  );
  wall.block([u - half, u + half], [top, top + 0.2], v + 0.16, v, "hung");
  wall.moulding(
    [u - half - 0.3, u + half + 0.3],
    [
      [v, top + 0.2],
      [v + 0.18, top + 0.2],
      [v + 0.18, top + 0.52],
      [v + 0.38, top + 0.6],
      [v + 0.42, top + 0.74],
      [v, top + 0.8],
    ]
  );

  b.use(DOOR);
  wide(wall, [u - half, u + half], [FLOOR, top], v + 0.03);
  const each = (half * 2) / leaves;

  for (let i = 0; i < leaves; i++) {
    const l = u - half + each * i;
    b.use(PANEL);

    for (const [low, high] of [
      [0.02, 0.24],
      [0.3, 0.6],
      [0.66, 0.94],
    ])
      wide(
        wall,
        [l + each * 0.16, l + each * 0.84],
        [FLOOR + (top - FLOOR) * low, FLOOR + (top - FLOOR) * high],
        v + 0.05
      );
  }

  if (leaves < 2) return;
  b.use(0x3a3a3a);
  wide(wall, [u - 0.02, u + 0.02], [FLOOR, top], v + 0.055);
}

/** The brick wall behind the columns, with its three doors and windows. */
function front(b: ModelBuilder) {
  const wall = facing(b, "east");
  b.use(BRICK);
  wide(wall, [1.95, 22.45], [FOOT, 11.6], BACK);

  b.use(PLINTH);
  wall.block([3.2, 21.15], [FLOOR, 0.97], BACK + 0.12, BACK);

  b.use(WHITE);
  wall.moulding(
    [3.2, 21.15],
    STRING.map(([v, y]): Span => [BACK + v * 0.6, y]),
    false
  );
  wall.block([5.4, 18.8], [7.1, 7.3], BACK + 0.12, BACK);

  b.use(SHADE);
  wall.row([3.2, 5], [5.62, 5.74], BACK + 0.05, 0.26, 0.12);
  wall.row([5.9, 18.3], [5.62, 5.74], BACK + 0.05, 0.26, 0.12);
  wall.row([19.2, 21.1], [5.62, 5.74], BACK + 0.05, 0.26, 0.12);

  for (const u of [MIDDLE - 5.45, MIDDLE, MIDDLE + 5.45])
    arched(wall, u, 0.67, [7.3, 9.72], BACK, { lit: true });

  doorway(wall, MIDDLE - 5.45, 0.68, 3.42, 1);
  doorway(wall, MIDDLE + 5.45, 0.68, 3.42, 1);
  doorway(wall, MIDDLE, 0.86, 3.5, 2);

  // The middle one has a gable over it, and a small cross.
  b.use(WHITE);
  wall.shape(
    [
      [MIDDLE - 1.3, 4.3],
      [MIDDLE + 1.3, 4.3],
      [MIDDLE + 1.3, 4.42],
      [MIDDLE, 5.02],
      [MIDDLE - 1.3, 4.42],
    ],
    BACK + 0.4,
    BACK
  );
  wall.block([MIDDLE - 0.05, MIDDLE + 0.05], [5, 5.6], BACK + 0.3, BACK + 0.2);
  wall.block([MIDDLE - 0.2, MIDDLE + 0.2], [5.3, 5.4], BACK + 0.3, BACK + 0.2);

  // Lamps in the ceiling.
  b.use(0x909090, LAMP);

  for (const u of [-5.32, 0, 5.32])
    wall.block(
      [MIDDLE + u - 0.12, MIDDLE + u + 0.12],
      [10.2, 10.29],
      9.12,
      8.88
    );
}

/** A tower at a corner of the front, as wide as `along` on its own side. */
function tower(
  b: ModelBuilder,
  side: "south" | "north",
  along: Span,
  out: number,
  inner: number
) {
  const wall = facing(b, side);
  const east = facing(b, "east");
  const [l, r] = along;
  const south = side === "south";

  // Brick, with a white pier at each corner of it.
  b.use(BRICK);
  crown(
    wall,
    along,
    [inner, out - 0.12],
    [
      [0, FOOT],
      [0, 9.7],
    ],
    false
  );

  const piers: Span[] = south
    ? [
        [l, l + 1.45],
        [r - 1.1, r],
      ]
    : [
        [l, l + 1.1],
        [r - 1.45, r],
      ];

  for (const pier of piers) {
    b.use(WHITE);
    wall.block(pier, [0.97, 9.7], out - 0.01, out - 0.12, "upright");
    rusticated(wall, pier, [0.97, 5.55], out);
    rusticated(wall, pier, [6.04, 9.7], out);
  }

  const corner: Span = south ? [1.95, 3.2] : [21.2, 22.55];
  rusticated(east, corner, [0.97, 5.55], 8.36);
  rusticated(east, corner, [6.04, 9.7], 8.36);
  b.use(WHITE);
  east.block(corner, [0.97, 9.7], 8.35, BACK, "upright");

  crown(wall, along, [inner, out], STRING);
  crown(wall, along, [inner, out], raised(9.64));
  b.use(PLINTH);
  crown(
    wall,
    along,
    [inner, out],
    [
      [0.08, FOOT],
      [0.08, 0.86],
      [0, 0.98],
    ]
  );

  b.use(SHADE);
  wall.row([l - 0.1, r + 0.1], [11.02, 11.18], out + 0.13, 0.26, 0.12);
  wall.row([l, r], [5.6, 5.74], out + 0.075, 0.26, 0.12);
  east.row(
    south ? [1.85, 4.6] : [19.6, 22.55],
    [11.02, 11.18],
    8.49,
    0.26,
    0.12
  );

  // A tall window upstairs and a round-headed one under it.
  const middle = (piers[0][1] + piers[1][0]) / 2;
  b.use(GLASS);
  wide(wall, [middle - 0.34, middle + 0.34], [6.75, 8.75], out - 0.09);
  b.use(WHITE);

  for (const at of [-0.44, 0.34])
    wall.block(
      [middle + at, middle + at + 0.1],
      [6.75, 8.75],
      out - 0.02,
      out - 0.12,
      "upright"
    );

  wall.block([middle - 0.5, middle + 0.5], [8.75, 8.95], out, out - 0.12);
  wall.block([middle - 0.5, middle + 0.5], [6.58, 6.75], out, out - 0.12);
  arched(wall, middle, 0.42, [1.5, 4.05], out - 0.12, { frame: 0.14 });
}

/** The red steel frame on the south tower, and the bells hung in it. */
function bells(b: ModelBuilder) {
  const wall = facing(b, "east");
  const [l, r] = [2.45, 5.15];
  const [near, far] = [7.55, 5.1];
  const base = 11.6;

  const bar = (line: Vec[], radius: number) => {
    for (let i = 1; i < line.length; i++)
      b.cylinder(line[i - 1], line[i], radius);
  };

  b.use(STEEL);
  b.sides = 4;

  // A hoop to the north and another to the south.
  for (const u of [l, r]) {
    const half = (near - far) / 2;

    bar(
      [
        [u, base, near] as const,
        ...round(near - half, 13.1, half, 6)
          .toReversed()
          .map(([v, y]) => [u, y, v] as const),
        [u, base, far] as const,
      ].map((p) => wall.at([...p])),
      0.07
    );
  }

  // A wider one across the front, on two beams.
  const middle = (l + r) / 2;

  for (const v of [near, far])
    for (const y of [12.5, 13.1])
      bar([wall.at([l, y, v]), wall.at([r, y, v])], 0.07);

  bar(
    round(middle, 13.1, (r - l) / 2, 6).map(([u, y]) =>
      wall.at([u, y + 0.1, (near + far) / 2])
    ),
    0.07
  );
  bar(
    [
      wall.at([l, 13.1, (near + far) / 2]),
      wall.at([r, 13.1, (near + far) / 2]),
    ],
    0.09
  );

  b.use(BRONZE);

  for (const [u, size] of [
    [middle - 0.55, 0.36],
    [middle + 0.6, 0.28],
  ])
    b.loft(
      [
        [0.4, 1],
        [0.62, 0.7],
        [0.72, 0.25],
        [1, 0],
      ].map(([radius, up]) =>
        Array.from({ length: 8 }, (_, i) => {
          const angle = (i / 8) * Math.PI * 2;

          return wall.at([
            u + Math.cos(angle) * radius * size,
            13.02 - size * 2 + up * size * 1.8,
            (near + far) / 2 + Math.sin(angle) * radius * size,
          ]);
        })
      )
    );
}

/** The pilasters down the side to Hill Street, every four metres and a bit. */
const BAYS = [31.4, 27, 22.6, 18.2, 13.8, 9.4];

function flank(b: ModelBuilder) {
  const wall = facing(b, "south");
  const [west, east] = [4, 35.2];

  b.use(BRICK);
  wide(wall, [west, east], [FOOT, 5.2], AISLE);
  wide(wall, [4.6, east], [6, 9.8], CLERESTORY);

  for (const [u, high, v] of [
    [west, 5.9, AISLE],
    [4.6, 11.3, CLERESTORY],
  ])
    wall.face(
      [
        [u, FOOT, 5.5],
        [u, FOOT, v],
        [u, high, v],
        [u, high, 5.5],
      ],
      [-1, 0, 0]
    );

  b.use(PLINTH);
  wall.moulding(
    [west, east],
    [
      [AISLE + 0.1, FOOT],
      [AISLE + 0.1, 0.8],
      [AISLE, 0.92],
    ],
    false
  );

  // The aisle's ledge, its flat roof, and the eaves over the windows above.
  b.use(WHITE);
  crown(
    wall,
    [west, east],
    [CLERESTORY, AISLE],
    raised(5.1, 0.46, 0.85),
    false
  );
  crown(wall, [4.6, east], [6.6, CLERESTORY], raised(9.72, 0.95, 0.9), false);

  b.use(LEAD);
  wall.face(
    [
      [west - 0.47, 6, AISLE + 0.47],
      [east, 6, AISLE + 0.47],
      [east, 6.35, CLERESTORY],
      [west - 0.47, 6.35, CLERESTORY],
    ],
    [0, 1, 0.1]
  );
  wall.face(
    [
      [4.2, 11.58, CLERESTORY + 0.5],
      [east, 11.58, CLERESTORY + 0.5],
      [east, 12.02, 6.7],
      [4.2, 12.02, 6.7],
    ],
    [0, 1, 0.6]
  );

  BAYS.forEach((u) => {
    pilaster(wall, u, [0.92, 5.1], AISLE);
    pilaster(wall, u, [6.2, 9.72], CLERESTORY);
  });

  [35.8, ...BAYS].forEach((u, i) => {
    const middle = u - 2.2;
    bay(wall, middle, 1.42, [0.92, 3.25], AISLE);
    arched(wall, middle, 0.66, [1.5, 3.8], AISLE, { lit: i % 3 === 1 });

    if (i > 5) return;
    bay(wall, middle, 1.42, [6.3, 7.6], CLERESTORY);
    arched(wall, middle, 0.5, [6.95, 8.2], CLERESTORY, { bars: 1 });
  });

  // White corners at the far end of both.
  for (const [pier, y, v] of [
    [[4, 4.95], [0.92, 5.1], AISLE],
    [[4.6, 6.6], [6.3, 9.72], CLERESTORY],
  ] satisfies [Span, Span, number][]) {
    b.use(WHITE);
    wall.block(pier, y, v + 0.11, v, "upright");
    rusticated(wall, pier, y, v + 0.12);
  }
}

/** The path beside it, over a dark wall to the street with a red rail on it. */
function street(b: ModelBuilder) {
  const wall = facing(b, "south");
  const out = 11.7;

  b.use(DARK);
  wall.block([4, 38.4], [FOOT, -1.45], out, AISLE);

  b.use(STEEL);

  for (const y of [-0.95, -0.55])
    wall.block([4, 38.4], [y - 0.03, y + 0.03], out - 0.1, out - 0.16, "hung");

  wall.row([4, 38.4], [-1.45, -0.52], out - 0.1, 2.28, 0.07, out - 0.17);
  wall.row([4, 38.4], [-0.95, -0.55], out - 0.13, 0.42, 0.035);

  // The gabled doorway in the wall's end, under the tower.
  const [l, r] = [38.4, 42.2];
  const face = 11.95;
  b.use(0x626262);
  wall.shape(
    [
      [l, FOOT],
      [r, FOOT],
      [r, -0.35],
      [(l + r) / 2, 0.62],
      [l, -0.55],
    ],
    face,
    9
  );
  b.use(0x747474);
  wall.band(
    [
      [l - 0.05, -0.62],
      [(l + r) / 2, 0.55],
      [r + 0.05, -0.42],
    ],
    0.16,
    face + 0.08,
    9
  );
  const middle = (l + r) / 2 + 0.2;
  b.use(0x808080);
  flat(wall, round(middle, -1.25, 0.86), face + 0.02);
  b.use(0x3a3a3a);
  wide(wall, [middle - 0.8, middle + 0.8], [-3.9, -1.3], face + 0.03);
}

function northern(b: ModelBuilder) {
  const wall = facing(b, "north");
  const v = 6.6;

  b.use(WHITE);
  wall.moulding(
    [10.6, 39.7],
    raised(9.9, 0.9, 0.9).map(([out, y]): Span => [v + out, y]),
    false
  );

  // Round heads to the west, where only their tops show from the air.
  for (let i = 0; i < 4; i++) {
    const u = 26 + i * 4.2;
    bay(wall, u, 1.42, [6.3, 7.8], v, false);
    arched(wall, u, 0.5, [7.1, 8.4], v, { bars: 0 });
    pilaster(wall, u + 2.1, [6.2, 9.9], v);
  }

  // Square ones to the east, between white posts, in a room that stands out.
  const room = 9.19;

  for (const u of [12.4, 15.2, 18, 20.8]) {
    b.use(GLASS);
    wide(wall, [u - 1, u + 1], [7.4, 8.8], room + 0.02);
    b.use(WHITE);

    for (const at of [-1, -0.33, 0.33, 1])
      wall.block(
        [u + at - 0.06, u + at + 0.06],
        [7.4, 8.8],
        room + 0.09,
        room,
        "upright"
      );

    wall.block([u - 1.15, u + 1.15], [7.26, 7.4], room + 0.16, room);
  }
}

function western(b: ModelBuilder) {
  const wall = facing(b, "west");

  // The low end, with three blind arches.
  const low = 29.03;
  b.use(BRICK);
  wide(wall, [0.9, 20.2], [FOOT, 5.7], low);
  b.use(WHITE);
  wall.moulding(
    [0.9, 20.2],
    [
      [low, 5.62],
      [low + 0.1, 5.65],
      [low + 0.1, 6],
      [low + 0.35, 6.12],
      [low + 0.35, 6.3],
      [low - 0.2, 6.34],
    ]
  );

  for (const u of [6.6, 12.1, 17.6]) bay(wall, u, 1.5, [0.9, 3.6], low, false);

  // The gable's end over it is plaster, with brick in the middle.
  const high = 26.75;
  b.use(WHITE);
  wide(wall, [5.4, 19.1], [6.1, 11.4], high);
  b.use(BRICK);
  wide(wall, [9.3, 15], [8.2, 11.1], high + 0.03);

  for (const u of [7.4, 17.1]) {
    b.use(BRICK);
    wide(wall, [u - 0.9, u + 0.9], [8.1, 11.1], high + 0.03);
    b.use(GLASS);
    wide(wall, [u - 0.55, u + 0.55], [8.6, 10.6], high + 0.05);
    b.use(WHITE);
    wide(wall, [u - 0.05, u + 0.05], [8.6, 10.6], high + 0.07);
    wide(wall, [u - 0.55, u + 0.55], [9.6, 9.7], high + 0.07);
    wall.block([u - 0.75, u + 0.75], [8.42, 8.6], high + 0.16, high);
  }

  b.use(WHITE);
  wall.moulding(
    [5.4, 19.1],
    raised(11.1, 0.45, 0.8).map(([out, y]): Span => [high + out, y])
  );
}

function create() {
  const b = new ModelBuilder();

  portico(b);
  front(b);
  tower(b, "south", [35.2, 39.6], TOWER, 6.9);
  tower(b, "north", [5.75, 10.6], 9.9, 6.4);
  bells(b);
  flank(b);
  street(b);
  northern(b);
  western(b);

  return { solid: b.build() };
}

export const sacredHeart: Civic = {
  id: "sacredHeart",
  name: "Metropolitan Cathedral of the Sacred Heart",
  osm: -11491634,
  site: [1748713.9, 5429000.8, 30.4],
  // What stood round it in 2022: the wrapping down the side to the street, a
  // wall of it in front of the columns and up the gable, a tower of scaffolding
  // by the north end, and a lean-to of it to the west.
  gone: [
    {
      outline: [
        [-28.04, 5.7],
        [12.2, 7.6],
        [12, 13.4],
        [-28.3, 13.4],
      ],
      high: 13.2,
    },
    {
      outline: [
        [10.45, -7.4],
        [14.9, -7.4],
        [14.2, 9.4],
        [10.45, 9.4],
      ],
      high: 14.2,
    },
    {
      outline: [
        [4.72, -11.7],
        [14.5, -11.2],
        [14.5, -6.4],
        [4.72, -6.6],
      ],
      high: 11.2,
    },
    {
      outline: [
        [-32.2, -11.2],
        [-28.6, -11],
        [-29.4, 7.8],
        [-32.2, 7.8],
      ],
      high: 4.8,
    },
  ],
  create,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington Railway Station, on Bunny Street: Gray Young, Morton and Young's
// of 1937, brick with a stone portico of eight tall columns.
//
// The council's 2022 model has its walls and roofs, plain columns, a slab for
// the cornice and the outline of the clock's surround. What it lacks is here:
// the portico with its arched window, the canopy, the clock, the attic's stone
// and brickwork, and along the wings the brick piers, the string courses and
// the cornice. On Featherston Street there's the bay over the side way in,
// with its three arched windows. Sizes along the front are from Tony Hisgett's
// square-on photo (2016) and Michael Coghlan's (2016) on Wikimedia Commons,
// the arch and the lights in the portico from DB Thats-Me's at night, and
// Featherston Street from Dabbelju's (2006). The wings are measured off the
// council's own aerial photos of 2022, as is the side towards the bus stops.
//
// The council's columns drift a metre out of line towards the east, so they're
// GONE, and these stand in a straight row. The portico's back wall is one flat
// face in the block: its middle is really a couple of metres further in than
// it's drawn here. The carving round the clock is only its outline.

const STONE = 0xb4b4b4;
const SHADE = 0x9c9c9c;
const FOOT = 0x6c6c6c;
const BRICK = 0x585858;
const JOINT = 0x4c4c4c;
const DARK = 0x4a4a4a;
const STEEL = 0x404040;
const GUTTER = 0x565656;
const POLE = 0xc4c4c4;
const LAMP = 0xffffff;

/** Floodlights stand behind the columns, and light the wall there. */
const LIT = 0x303030;

const PANE: Look = { tone: 0.05, day: 0.72, night: 0.2, mesh: 0 };

const around = (u: number, half: number): Span => [u - half, u + half];

/** A wall between two places, `u` along it at the first, as in its photo. */
function run(b: ModelBuilder, [x, z]: Place, to: Place, u: number) {
  const long = Math.hypot(to[0] - x, to[1] - z);
  const [dx, dz] = [(to[0] - x) / long, (to[1] - z) / long];

  return new Elevation(b, [x - dx * u, z - dz * u], to);
}

/** The front, from its photo's left end, and which way it runs. */
const START: Place = [-31.84, -25.22];
const ALONG: Place = [0.7839, 0.6209];

/** How far out the wall of the portico and its row of columns are. */
const BACK = 54.98;
const ROW = 56.8;
const BEAM = 57.5;
const MIDDLE = 63.92;
const FLOOR = 0.2;
const COLUMNS = [47.65, 52.25, 56.8, 61.45, 66.9, 71.5, 76, 80.55];

function columns(front: Elevation) {
  const { b } = front;

  for (const u of COLUMNS) {
    const ring = ([y, radius]: Span): Vec[] =>
      Array.from({ length: 12 }, (_, i) => {
        const turn = ((i + 0.5) / 12) * Math.PI * 2;

        return front.at([
          u + Math.cos(turn) * radius,
          y,
          ROW + Math.sin(turn) * radius,
        ]);
      });

    b.use(STONE, 0x040404);
    b.loft(
      [
        [FLOOR + 0.3, 1],
        [FLOOR + 0.5, 0.98],
        [FLOOR + 0.62, 0.87],
        [11.5, 0.71],
        [11.56, 0.78],
        [11.66, 0.73],
        [11.86, 0.74],
        [12.08, 0.95],
      ].map(([y, radius]) => ring([y, radius])),
      { caps: false }
    );
    front.block(around(u, 1), [12.08, 12.36], ROW + 1, ROW - 1, "hung");
    b.use(FOOT);
    front.block(around(u, 1.06), [-0.6, FLOOR + 0.3], ROW + 1.06, ROW - 1);
  }
}

/** The beam over them, with the station's name, and the cornice. */
function beam(front: Elevation) {
  const { b } = front;
  const [l, r] = [46.65, 81.55];

  b.use(STONE, 0x040404);
  front.moulding(
    [l, r],
    [
      [BEAM - 1.4, 12.36],
      [BEAM - 0.08, 12.36],
      [BEAM - 0.08, 12.75],
      [BEAM, 12.75],
      [BEAM, 13.12],
      [BEAM + 0.14, 13.16],
      [BEAM + 0.14, 13.28],
      [BEAM, 13.32],
      [BEAM, 14.4],
      [BEAM + 0.2, 14.44],
      [BEAM + 0.2, 14.62],
    ]
  );
  b.use(DARK);
  front.face(
    [
      [l, 14.45, BEAM + 0.22],
      [r, 14.45, BEAM + 0.22],
      [r, 14.62, BEAM + 0.22],
      [l, 14.62, BEAM + 0.22],
    ],
    [0, 0, 1]
  );
  b.use(STONE);
  front.row([l, r], [14.44, 14.62], BEAM + 0.3, 0.46, 0.27);

  // Over the edge of the block's own slab.
  front.moulding(
    [45.55, 82.2],
    [
      [BEAM, 14.62],
      [58.5, 14.66],
      [58.5, 15.12],
      [58.6, 15.16],
      [58.8, 15.5],
      [58.8, 15.68],
      [57.4, 15.76],
    ]
  );

  // The stone that steps up behind it towards the clock.
  b.use(SHADE);
  front.block([46.65, 81], [15.7, 16.86], 57.52, 57);
  front.block([56, 71.8], [16.86, 17.24], 57.5, 56.9);
  front.block([60.1, 67.7], [17.24, 17.62], 57.48, 56.9);

  b.use(DARK);

  for (const [letter, u] of [
    ["R", 57.7],
    ["A", 58.7],
    ["I", 59.43],
    ["L", 60.05],
    ["W", 60.98],
    ["A", 61.98],
    ["Y", 62.96],
    ["S", 65.28],
    ["T", 66.2],
    ["A", 67.18],
    ["T", 68.18],
    ["I", 68.92],
    ["O", 69.68],
    ["N", 70.66],
  ] as const)
    front.letters(letter, [u, 13.5, BEAM + 0.02], 0.74, {
      weight: 0.11,
      depth: 0.03,
      flat: true,
    });

  clock(front);
}

/** A clock's white face, its hours and its hands. */
function dial(
  wall: Elevation,
  u: number,
  y: number,
  radius: number,
  v: number
) {
  const { b } = wall;
  b.use(0xd8d8d8, 0x707070);
  wall.disc(u, y, radius, v, { sides: 20 });
  b.use(0x3c3c3c);

  const mark = (turn: number, from: number, to: number, half: number) => {
    const [across, up] = [Math.sin(turn), Math.cos(turn)];

    const spot = (reach: number, side: number) =>
      [
        u + across * reach * radius + up * side * half * radius,
        y + up * reach * radius - across * side * half * radius,
        v + 0.02,
      ] as const;

    wall.face(
      [spot(from, -1), spot(from, 1), spot(to, 1), spot(to, -1)],
      [0, 0, 1]
    );
  };

  for (let hour = 0; hour < 12; hour++)
    mark((hour / 12) * Math.PI * 2, 0.68, 0.92, 0.055);

  mark(Math.PI * 1.72, -0.12, 0.5, 0.05);
  mark(Math.PI * 0.4, -0.16, 0.74, 0.035);
}

function clock(front: Elevation) {
  const { b } = front;
  const V = 57.24;
  const Y = 17.95;

  // The carving: scrolls that sweep in from low shoulders to a crown.
  b.use(STONE);

  for (const side of [-1, 1]) {
    const half: Span[] = [
      [0, 16.3],
      [0.7, 16.35],
      [1.9, 16.9],
      [2.65, 17.2],
      [2.7, 17.85],
      [2.1, 18],
      [1.45, 18.7],
      [0.95, 19.35],
      [0, 19.55],
    ];

    front.shape(
      half.map(([across, y]): Span => [MIDDLE + side * across, y]),
      V + 0.18,
      V - 0.2
    );
  }

  front.disc(MIDDLE, Y, 1.32, V + 0.34, { sides: 20, back: V });
  b.use(SHADE);
  front.disc(MIDDLE, Y, 1.08, V + 0.38, { sides: 20 });
  dial(front, MIDDLE, Y, 0.95, V + 0.42);

  b.use(STONE);

  for (const [half, low, high] of [
    [0.6, 19.3, 19.7],
    [0.42, 19.7, 20.05],
    [0.16, 20.05, 20.36],
  ])
    front.block(around(MIDDLE, half), [low, high], V + 0.36, V - 0.2);

  // Leaves below the shoulders, and a tassel at each end.
  b.use(SHADE);

  for (const side of [-1, 1]) {
    for (const [from, y, to, low] of [
      [1.35, 17.3, 2.35, 17.55],
      [1.3, 17, 2.1, 17.05],
      [1.1, 16.75, 1.6, 16.6],
    ])
      front.face(
        [
          [MIDDLE + side * from, y, V + 0.24],
          [MIDDLE + side * (from + to) * 0.5, (y + low) / 2 - 0.12, V + 0.3],
          [MIDDLE + side * to, low, V + 0.22],
          [MIDDLE + side * (from + to) * 0.5, (y + low) / 2 + 0.14, V + 0.3],
        ],
        [0, 0, 1]
      );

    front.block(
      around(MIDDLE + side * 2.55, 0.13),
      [16.55, 17.3],
      V + 0.36,
      V,
      "all"
    );
  }
}

/** One of the bays either side: three windows, one over another. */
function bay(front: Elevation, glass: PaneBuilder, u: number, v: number) {
  const { b } = front;
  const wide = around(u, 1.2);

  for (const [low, high, lit, seed] of [
    [9.65, 11.75, 0.35, 1],
    [5.9, 8.05, 0.6, 2],
    [1.3, 4.15, 0.25, 3],
  ])
    front.glaze(
      glass,
      { u: wide, y: [low, high] },
      {
        v: v - 0.3,
        across: 3,
        rise: high - low > 2.5 ? 0.95 : 1.4,
        lit,
        seed: u * 3 + seed,
        glow: 0x90,
        look: PANE,
      }
    );

  // A pale panel between the lower two, in the same frame.
  b.use(0xc0c0c0, 0x181818);
  front.face(
    [
      [wide[0], 4.15, v - 0.28],
      [wide[1], 4.15, v - 0.28],
      [wide[1], 5.9, v - 0.28],
      [wide[0], 5.9, v - 0.28],
    ],
    [0, 0, 1]
  );
  b.use(STEEL);

  for (const y of [4.12, 5.84])
    front.block(wide, [y, y + 0.1], v - 0.18, v - 0.3, "hung");

  for (const side of [-0.4, 0.4])
    front.block(around(u + side, 0.04), [1.3, 8], v - 0.2, v - 0.3, "upright");

  // The carved panel under the top one.
  b.use(SHADE, LIT);
  front.block([u - 1.25, u + 1.25], [9.35, 9.62], v + 0.14, v);
  front.block([u - 1.1, u + 1.1], [8.35, 9.15], v + 0.05, v);
  b.use(STONE, LIT);
  front.disc(u, 8.75, 0.3, v + 0.12, { sides: 10, back: v });
}

function portico(b: ModelBuilder, glass: PaneBuilder) {
  // How far out things are is from a line through the middle of the block.
  const out = new Elevation(b, START, [
    START[0] + ALONG[0] * 100,
    START[1] + ALONG[1] * 100,
  ]);

  columns(out);
  beam(out);

  const WINGS: [Span, number[]][] = [
    [
      [44.95, 57.3],
      [49.7, 54.15],
    ],
    [
      [70.55, 82.9],
      [73.65, 78.1],
    ],
  ];

  const V = 55.72;

  for (const [span, bays] of WINGS) {
    b.use(STONE, LIT);
    out.skin(
      span,
      [-0.6, 14.6],
      V,
      bays.flatMap((u): Opening[] => [
        { u: around(u, 1.2), y: [1.3, 8.05] },
        { u: around(u, 1.2), y: [9.65, 11.75] },
      ]),
      V - 0.36
    );

    for (const [u, side] of [
      [span[0], -1],
      [span[1], 1],
    ])
      out.face(
        [
          [u, -0.6, BACK],
          [u, -0.6, V],
          [u, 14.6, V],
          [u, 14.6, BACK],
        ],
        [side, 0, 0]
      );

    for (const u of bays) bay(out, glass, u, V);

    // Pilasters behind the columns, and a cornice along the wall.
    b.use(STONE, LIT);

    for (const u of COLUMNS.filter((c) => c > span[0] && c < span[1]))
      out.block(around(u, 0.72), [0.9, 12.1], V + 0.1, V, "upright");

    b.use(SHADE, LIT);
    out.moulding(span, [
      [V, 12.1],
      [V + 0.2, 12.2],
      [V + 0.34, 12.5],
      [V + 0.34, 12.65],
      [V, 12.7],
    ]);
    b.use(FOOT);
    out.block(span, [-0.6, 0.9], V + 0.14, V);
  }

  arch(out, glass);

  // The ceiling, which the lights catch.
  b.use(SHADE, 0x383838);
  out.face(
    [
      [46.65, 13.4, BACK],
      [81.55, 13.4, BACK],
      [81.55, 13.4, BEAM - 1.4],
      [46.65, 13.4, BEAM - 1.4],
    ],
    [0, -1, 0]
  );
  out.block([46.65, 81.55], [12.36, 13.4], BEAM - 1.38, BEAM - 1.4, "hung");

  // The floor and the steps up to it.
  b.use(FOOT);

  for (const [i, wide] of [0, 0.4, 0.8].entries())
    out.block(
      [45.2 - wide, 82.7 + wide],
      [-0.8, FLOOR - i * 0.15],
      58.1 + wide,
      BACK
    );

  canopy(out);
  attic(out);

  // Where the front steps out from the wings, stone down its corners.
  b.use(STONE);

  for (const [u, side] of [
    [44.87, -1],
    [82.98, 1],
  ])
    for (const [low, high] of [
      [11.3, 12.2],
      [14.6, 15.66],
    ])
      out.block(
        side < 0 ? [u - 0.2, u + 0.1] : [u - 0.1, u + 0.2],
        [low, high],
        55.76,
        51.6
      );
}

/** The great arched window in the middle, and the ways in under it. */
function arch(out: Elevation, glass: PaneBuilder) {
  const { b } = out;
  const V = BACK + 0.3;
  const span: Span = [57.3, 70.55];
  const hole: Opening = { u: around(MIDDLE, 3.3), y: [3.7, 11.9], rise: 3.3 };
  const doors: Opening = { u: around(MIDDLE, 2.7), y: [0.3, 3] };

  b.use(STONE, LIT);
  out.skin(span, [-0.6, 13.4], V, [hole, doors], BACK + 0.04);

  out.glaze(glass, hole, {
    v: BACK + 0.12,
    across: 8,
    rise: 0.92,
    lit: 1,
    glow: 0xb4,
    seed: 4,
    look: PANE,
  });
  out.glaze(glass, doors, {
    v: BACK + 0.12,
    across: 6,
    rise: 2.1,
    lit: 1,
    glow: 0xa0,
    seed: 9,
    look: PANE,
  });

  // A heavy bar across where the arch springs, and ribs that follow it round.
  b.use(STEEL);
  out.block(hole.u, [8.42, 8.68], V - 0.02, BACK + 0.06, "hung");

  for (const radius of [1.15, 2.25])
    out.band(
      head({ u: around(MIDDLE, radius), y: [8.6, 8.6 + radius], rise: radius }),
      0.07,
      BACK + 0.2,
      BACK + 0.1,
      false
    );

  for (const side of [-1.1, 1.1])
    out.block(
      around(MIDDLE + side, 0.06),
      [3.7, 11.6],
      V - 0.1,
      BACK,
      "upright"
    );

  // Its broad stone surround, a rim outside that, and the key.
  b.use(SHADE, LIT);

  for (const [wide, from, deep] of [
    [1.05, 0, 0.16],
    [0.3, 1.05, 0.3],
  ])
    out.surround(
      {
        u: around(MIDDLE, 3.3 + from),
        y: [FLOOR, 11.9 + from],
        rise: 3.3 + from,
      },
      wide,
      V + deep,
      V
    );

  b.use(STONE, LIT);

  for (const side of [-1, 1]) {
    const inner = MIDDLE + side * 3.25;
    const outer = MIDDLE + side * 4.75;

    out.moulding(side < 0 ? [outer, inner] : [inner, outer], [
      [V, 8.1],
      [V + 0.4, 8.35],
      [V + 0.4, 8.6],
      [V, 8.65],
    ]);
    out.disc(MIDDLE + side * 4.9, 11.9, 0.55, V + 0.1, { sides: 12, back: V });

    // A bronze door each side, under the canopy.
    b.use(DARK, 0x101010);
    out.block(around(MIDDLE + side * 5.45, 0.5), [FLOOR, 2.5], V + 0.06, V);
    b.use(STONE, LIT);
  }

  out.shape(
    [
      [MIDDLE - 0.3, 11.9],
      [MIDDLE + 0.3, 11.9],
      [MIDDLE + 0.42, 13.1],
      [MIDDLE - 0.42, 13.1],
    ],
    V + 0.45,
    V
  );
}

/** The dark canopy over the way in, with its three round lamps. */
function canopy(out: Elevation) {
  const { b } = out;
  const [l, r] = [56.4, 71.35];

  b.use(STEEL);
  out.block([l, r], [2.92, 3.62], 61.1, 60.86, "all");

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    out.block(
      side < 0 ? [u, u + 0.24] : [u - 0.24, u],
      [2.92, 3.62],
      60.9,
      55.3
    );

  out.moulding(
    [l - 0.15, r + 0.15],
    [
      [61.05, 3.5],
      [61.28, 3.55],
      [61.28, 3.7],
      [60.8, 3.72],
    ]
  );

  // Its beams run out from between the columns.
  for (const u of [59.1, 61.5, 66.35, 68.75])
    out.block(around(u, 0.12), [2.78, 3.1], 61.2, 55.4, "hung");

  for (const u of [59.15, MIDDLE, 68.7]) {
    b.use(STEEL);
    out.block(around(u, 0.03), [2.7, 2.95], 60.6, 60.54, "upright");
    b.use(LAMP, LAMP);
    const [x, y, z] = out.at([u, 2.52, 60.57]);

    const ring = (radius: number, rise: number) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const turn = (i / 8) * Math.PI * 2;

        return [
          x + Math.cos(turn) * radius,
          y + rise,
          z + Math.sin(turn) * radius,
        ];
      });

    b.loft([
      ring(0.09, -0.21),
      ring(0.22, -0.08),
      ring(0.22, 0.08),
      ring(0.09, 0.21),
    ]);
  }
}

/** A sunk panel in the brickwork, with a row of brick ends round it. */
function panel(out: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = out;
  b.use(JOINT);

  for (const [from, to, foot, top] of [
    [l, r, high - 0.14, high],
    [l, r, low, low + 0.14],
    [l, l + 0.14, low, high],
    [r - 0.14, r, low, high],
  ])
    out.block([from, to], [foot, top], v + 0.08, v);

  const inset = Math.min(0.55, (r - l) * 0.24);
  b.use(0x5a5a5a);
  out.face(
    [
      [l + inset, low + 0.45, v + 0.03],
      [r - inset, low + 0.45, v + 0.03],
      [r - inset, high - 0.45, v + 0.03],
      [l + inset, high - 0.45, v + 0.03],
    ],
    [0, 0, 1]
  );
}

/** The brick over the cornice, with its stone top and its two flagpoles. */
function attic(out: Elevation) {
  const { b } = out;
  const V = BACK + 0.02;

  panel(out, [53.4, 74.45], [18.3, 20.75], V);

  for (const side of [-1, 1]) {
    const u = MIDDLE + side * 14.15;
    panel(out, around(u, 0.95), [18.3, 20.75], V);

    b.use(BRICK);

    for (const off of [12.35, 16.1, 18.6])
      out.block(
        around(MIDDLE + side * off, off > 18 ? 0.42 : 0.68),
        [15.7, 21.3],
        V + 0.16,
        V - 0.1,
        "upright"
      );

    b.use(DARK);
    out.block(around(u, 0.14), [18.8, 19.2], V + 0.55, V);
    out.block(around(u, 0.12), [22.3, 22.6], V + 0.6, V);
    b.use(POLE);
    b.cylinder(out.at([u, 18.7, V + 0.5]), out.at([u, 29.2, V + 0.5]), 0.08);
    out.disc(u, 29.3, 0.16, V + 0.55, { sides: 6, back: V + 0.4 });
  }

  b.use(STONE);
  out.moulding(
    [44.8, 83.05],
    [
      [V, 21.25],
      [V + 0.22, 21.35],
      [V + 0.22, 21.75],
      [V + 0.5, 22.05],
      [V + 0.5, 22.2],
      [V + 0.24, 22.3],
      [V + 0.24, 23.02],
      [V - 0.4, 23.05],
    ]
  );
  out.block([46.7, 81.1], [23, 23.28], V + 0.18, V - 0.4);
}

interface Wing {
  from: Place;
  to: Place;
  /** Where it starts and ends in its photo, m. */
  along: Span;
  /** Its windows, by the bay they're in. */
  bays: Span[];
  /** How far the block's own cornice stands out: none, and it's all ours. */
  cornice?: number;
  /** How far back the wall over the cornice is. */
  attic?: number;
  /** Whether the row of windows under the roof is there. */
  roof?: boolean;
}

/** Bays of three windows, with half a bay at the ends. */
const threes = (first: number, count: number, wide = 3.85): Span[] =>
  Array.from({ length: count }, (_, i) => [
    first + i * 6.1,
    first + i * 6.1 + wide,
  ]);

const WINGS: Wing[] = [
  {
    from: [-54.8, 22.77],
    to: [-28.87, 43.27],
    along: [11.8, 44.85],
    bays: [[12.8, 13.8], ...threes(16.1, 4), [40.5, 42.8]],
    cornice: 1.42,
  },
  {
    from: [1.25, 66.69],
    to: [26.71, 86.87],
    along: [83, 115.49],
    bays: [[84.4, 86.7], ...threes(89.3, 4), [113.2, 114]],
    cornice: 1.55,
  },
  {
    from: [27.25, 87.07],
    to: [66.32, 37.66],
    along: [3.4, 66.39],
    bays: [[6.7, 9], ...threes(11.3, 8), [60.2, 62.5]],
    cornice: 1.36,
  },
  {
    from: [-39.27, 3.13],
    to: [-54.8, 22.77],
    along: [110.86, 135.89],
    bays: [
      [113, 115.4],
      [117.8, 121.7],
      [123.9, 127.8],
      [130, 132.4],
    ],
    cornice: 1.42,
  },
  {
    from: [-29.29, -10.07],
    to: [-38.67, 1.85],
    along: [94.31, 109.47],
    bays: [
      [96.6, 97.4],
      [99.2, 100.7],
      [102, 103.5],
      [104.8, 106.3],
      [107.7, 108.6],
    ],
    roof: false,
  },
  {
    from: [-16.24, -31.41],
    to: [-32.05, -11.61],
    along: [69.44, 94.78],
    bays: [
      [72.8, 75.1],
      [77.4, 81.2],
      [83.5, 87.3],
      [89.6, 92],
    ],
    attic: -0.85,
  },
  {
    from: [66.32, 37.67],
    to: [54.03, 28.07],
    along: [0.01, 15.61],
    bays: [],
    cornice: 1.24,
  },
];

function wing(
  b: ModelBuilder,
  { from, to, along, bays, cornice, attic = 0, roof = true }: Wing
) {
  const wall = run(b, from, to, along[0]);
  const [l, r] = along;

  // Brick piers between the bays, from the plinth to the string course.
  const edges = [l, ...bays.flatMap(([p, q]) => [p - 0.35, q + 0.35]), r];
  b.use(BRICK);

  if (bays.length)
    for (let i = 0; i < edges.length; i += 2)
      wall.block(
        [edges[i], edges[i + 1]],
        [1, 11.35],
        0.24,
        0,
        i && i + 2 < edges.length ? "upright" : "all"
      );

  // The windows in a bay stand in one frame, with patterned brick between.
  b.use(JOINT);

  for (const [p, q] of bays)
    for (const [low, high] of [
      [4.15, 5.7],
      [8, 9.35],
    ])
      wall.face(
        [
          [p, low, 0.04],
          [q, low, 0.04],
          [q, high, 0.04],
          [p, high, 0.04],
        ],
        [0, 0, 1]
      );

  b.use(FOOT);
  wall.moulding(
    [l, r],
    [
      [0.34, -3.4],
      [0.34, 0.85],
      [0, 1.05],
    ],
    true
  );

  b.use(STONE);
  wall.moulding(
    [l, r],
    [
      [0, 11.3],
      [0.32, 11.36],
      [0.32, 11.72],
      [0.42, 11.8],
      [0.42, 12.12],
      [0, 12.24],
    ]
  );

  // The cornice, over the edge of the block's where it has one.
  const out = cornice ?? 1.15;
  b.use(STONE);
  wall.moulding(
    [l - (cornice ? out : 0), r + (cornice ? out : 0)],
    [
      [cornice ? out - 0.3 : 0, 14.56],
      [out + 0.05, 14.6],
      [out + 0.05, 15.05],
      [out + 0.18, 15.25],
      [out + 0.18, 15.6],
      [0, 15.7],
    ]
  );
  b.use(SHADE);
  wall.moulding(
    [l, r],
    [
      [0, 14.32],
      [0.24, 14.36],
      [0.24, 14.58],
    ],
    false
  );
  wall.row([l, r], [14.36, 14.6], 0.42, 0.56, 0.32);

  // Along the parapet.
  b.use(STONE);
  wall.moulding(
    [l, r],
    [
      [0, 16.5],
      [0.2, 16.55],
      [0.2, 17],
      [attic, 17.12],
    ]
  );

  if (!roof) return;

  b.use(STONE);
  wall.block([l, r], [18.82, 19.2], attic + 0.12, attic, "hung");
  b.use(GUTTER);
  wall.moulding(
    [l - 0.4, r + 0.4],
    [
      [attic, 19.16],
      [attic + 0.7, 19.2],
      [attic + 0.78, 19.48],
      [attic + 0.5, 19.5],
    ]
  );
}

/** The bay over the side way in, on Featherston Street. */
function sideDoor(b: ModelBuilder, glass: PaneBuilder) {
  const wall = run(b, [-29.29, -10.07], [-38.67, 1.85], 94.31);
  const V = 0.3;

  const lights = [99.95, 102.75, 105.53].map((u): Opening => ({
    u: around(u, 0.75),
    y: [17.35, 21.2],
    rise: 0.75,
  }));

  b.use(BRICK);
  wall.skin([94.4, 109.4], [17.05, 22], V, lights, 0.02);

  for (const light of lights) {
    wall.glaze(glass, light, {
      v: 0.1,
      across: 3,
      rise: 0.62,
      seed: light.u[0],
      look: PANE,
    });
    b.use(STONE);
    wall.block(
      [light.u[0] - 0.15, light.u[1] + 0.15],
      [17.05, 17.35],
      V + 0.2,
      0.02
    );
    b.use(SHADE);
    wall.band(head(light), 0.22, V + 0.05, V - 0.02);
    b.use(STONE);
    wall.block(
      around((light.u[0] + light.u[1]) / 2, 0.13),
      [21.2, 21.75],
      V + 0.14,
      V
    );
  }

  // Brick pilasters with stone caps, and the entablature on them.
  for (const u of [94.95, 98.5, 101.35, 104.14, 107, 108.95]) {
    b.use(BRICK);
    wall.block(around(u, 0.36), [17.05, 21.6], V + 0.22, V, "upright");
    b.use(STONE);
    wall.block(around(u, 0.46), [21.55, 21.95], V + 0.34, V);
  }

  wall.moulding(
    [94.31, 109.47],
    [
      [0, 21.95],
      [V + 0.24, 22],
      [V + 0.24, 22.6],
      [V + 0.6, 22.85],
      [V + 0.6, 23.12],
      [0, 23.2],
    ]
  );

  // A niche each side, with a figure in it and a stone band over it.
  for (const u of [96.75, 107.95]) {
    const niche: Opening = { u: around(u, 0.42), y: [17.4, 19.5], rise: 0.42 };

    b.use(0x484848);
    wall.face(
      [[u - 0.42, 17.4], ...head(niche), [u + 0.42, 17.4]].map(([p, y]) => [
        p,
        y,
        V + 0.02,
      ]),
      [0, 0, 1]
    );
    b.use(FOOT);
    wall.shape(
      [
        [u - 0.2, 17.4],
        [u + 0.2, 17.4],
        [u + 0.24, 18.5],
        [u + 0.1, 18.95],
        [u - 0.1, 18.95],
        [u - 0.24, 18.5],
      ],
      V + 0.2,
      V
    );
    b.use(STONE);
    wall.block(around(u, 0.85), [20.3, 20.6], V + 0.08, V);
  }

  // The round clock between the floors.
  b.use(STEEL);
  wall.disc(102.75, 8.6, 0.72, 0.34, { sides: 16, back: 0 });
  dial(wall, 102.75, 8.6, 0.6, 0.37);

  // The glass porch at the foot of it.
  const porch = run(b, [-37.96, -16.23], [-45.34, -3.22], 0);
  porch.glaze(
    glass,
    { u: [0.2, 14.8], y: [0.2, 3.9] },
    { v: 0.14, across: 10, rise: 2.4, lit: 1, glow: 0x70, look: PANE }
  );
  b.use(STEEL);
  porch.block([0, 15], [3.9, 4.16], 0.24, -0.3);

  for (let i = 0; i <= 10; i += 2)
    porch.block(around(0.2 + i * 1.46, 0.07), [0.2, 3.9], 0.24, 0, "upright");

  b.use(BRICK);
  porch.block([-0.2, 15.1], [-3.4, 0.24], 0.3, 0);
}

/** The council's columns, which these stand in place of. */
const GONE: Civic["gone"] = COLUMNS.map((u, i) => {
  const [across, out] = [u - 0.04, 56.62 + i * 0.09];

  return {
    outline: [
      [-1, -1],
      [1, -1],
      [1, 1.08],
      [-1, 1.08],
    ].map(([p, q]) => {
      const [along, v] = [across + p, out + q];

      return [
        START[0] + ALONG[0] * along - ALONG[1] * v,
        START[1] + ALONG[1] * along + ALONG[0] * v,
      ];
    }),
    high: 14.62,
  };
});

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  portico(b, glass);

  for (const each of WINGS) wing(b, each);

  sideDoor(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const railwayStation: Civic = {
  id: "railwayStation",
  name: "Wellington Railway Station",
  osm: 5184061,
  site: [1749098.7, 5428755.1, 2.6],
  gone: GONE,
  create,
};

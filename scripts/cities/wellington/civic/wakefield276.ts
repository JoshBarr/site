import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { sashed } from "./lowerCubaParts";
import { around, bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";
import { DOWN, lap, leads, roundSign } from "./wakefieldParts";
import { ledge } from "./warehouseParts";

// S. Luke and Company's warehouse of 1906 and 1907, at 276 to 282 Wakefield
// Street, from Blair Street almost to Allen Street: cream piers with deep
// windows between them, their top corners rounded, and brackets under the
// parapet. On its roof, at the Blair Street end, are three flats of concrete
// and glass by Architecture Workshop, of 2001, each stepped back from the last.
//
// The council's block has the walls, the roofs and the flats' own boxes. Both
// fronts were measured off its aerial photos (2022) and the agent's photos for
// a lease (Bayleys, 2026), with one of the west end from the sale of the
// building next door (Bayleys, 2023). The flats are from Paul McCredie's
// photo of them in Home magazine (2016).
//
// The wall of the end flat came down to the street in the block, so it's left
// out there and made here. Guessed: how far things stand out, the Blair Street
// shops that a tree hides, and what's behind the glass.

const CREAM = 0xb4b4b4;
const LEDGE = 0xbcbcbc;
const SHADE = 0x9c9c9c;
const PAINT = 0x6a6a6a;
const CONCRETE = 0x8a8a8a;
const BOARD = 0xa2a2a2;
const STEEL = 0x545454;
const PANEL = 0x767676;

const GLASS = 0.08;
const FACE = 0.32;
const PIER = 0.52;

const SOUTH: Place = [6.39, 17.42];
const CORNER: Place = [16.63, -5.87];
const WEST: Place = [-6.71, -16.56];

const TOP: Span = [8.6, 10.9];
const FIRST: Span = [4.9, 7.3];

interface Front {
  corner: -1 | 1;
  span: Span;
  piers: readonly Span[];
  bays: readonly Span[];
  /** Openings at the foot whose top corners are round. */
  shops: readonly Opening[];
  /** And those that are square. */
  square: readonly Opening[];
}

const WAKEFIELD: Front = {
  corner: -1,
  span: [-FACE, 25.6],
  piers: [
    [-PIER, 0.8],
    [3.7, 4.6],
    [7.05, 7.75],
    [10.65, 11.45],
    [12.5, 13.4],
    [14.4, 15.15],
    [17.8, 18.6],
    [21.3, 22.15],
    [25, 25.62],
  ],
  bays: [
    [1.0, 3.5],
    [4.75, 6.7],
    [7.95, 10.4],
    [11.55, 12.35],
    [13.45, 14.15],
    [15.3, 17.6],
    [18.75, 21.1],
    [22.3, 24.7],
  ],
  shops: [
    { u: [1.0, 3.5], y: [1.05, 3.35] },
    { u: [4.75, 6.7], y: [0.35, 3.35] },
    { u: [7.95, 10.4], y: [DOWN, 3.35] },
    { u: [11.55, 12.35], y: [0.9, 3.35] },
    { u: [19.35, 21.1], y: [0.3, 3.35] },
    { u: [22.3, 24.7], y: [0.3, 3.35] },
  ],
  square: [{ u: [15.2, 18.7], y: [DOWN, 2.95] }],
};

const BLAIR: Front = {
  corner: 1,
  span: [0, 25.44 + FACE],
  piers: [
    [0.5, 1.2],
    [3.9, 4.8],
    [8.15, 9.0],
    [12.35, 13.2],
    [16.65, 17.4],
    [20.9, 21.7],
    [25, 25.44 + PIER],
  ],
  bays: [
    [1.4, 3.8],
    [5.0, 8.05],
    [9.15, 12.25],
    [13.4, 16.5],
    [17.6, 20.75],
    [21.85, 24.8],
  ],
  shops: [
    { u: [9.15, 12.25], y: [0.35, 3.35] },
    { u: [13.4, 16.5], y: [0.35, 3.35] },
  ],
  square: [
    { u: [1.4, 3.8], y: [DOWN, 3.5] },
    { u: [5.0, 8.05], y: [DOWN, 3.5] },
    { u: [17.6, 20.75], y: [DOWN, 3.5] },
    { u: [21.85, 24.8], y: [0.2, 3.35] },
  ],
};

/** An opening's square top corners filled in till they're round. */
function eased(
  wall: Elevation,
  { u: [l, r], y: [, top] }: Opening,
  v: number,
  most = 0.6
) {
  const radius = Math.min(most, (r - l) * 0.42);
  const steps = 4;

  for (const [corner, side] of [
    [l, -1],
    [r, 1],
  ]) {
    const line = Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = (i / steps) * (Math.PI / 2);

      return [
        corner - side * radius * (1 - Math.cos(angle)),
        top - radius * (1 - Math.sin(angle)),
      ];
    });

    for (let i = 1; i <= steps; i++) {
      const [p, q] = [line[i - 1], line[i]];

      sheet(wall, [[corner, top], p, q], v);
      wall.face(
        [
          [p[0], p[1], 0.02],
          [q[0], q[1], 0.02],
          [q[0], q[1], v],
          [p[0], p[1], v],
        ],
        [-side, -1, 0]
      );
    }
  }
}

/** Three lights with small ones over them, or one if it's narrow. */
function joinery(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  transom: number,
  lit = 0.45
) {
  const wide = hole.u[1] - hole.u[0];

  sashed(wall, glass, hole, {
    v: GLASS,
    paint: PAINT,
    meet: 0,
    frame: 0.1,
    lit,
    glow: lit > 0.9 ? 0x86 : 0x7a,
  });
  leads(wall, hole, {
    v: GLASS + 0.035,
    up: wide > 2.2 ? [0.34, 0.66] : wide > 1 ? [0.5] : [],
    across: [[transom]],
    wide: 0.1,
  });
}

function storeys(wall: Elevation, glass: PaneBuilder, front: Front) {
  const { b } = wall;
  const { span, piers, bays, corner } = front;
  const tops = bays.map((u): Opening => ({ u, y: TOP }));
  const firsts = bays.map((u): Opening => ({ u, y: FIRST }));

  b.use(CREAM);
  wall.skin(
    span,
    [DOWN, 12.1],
    FACE,
    [...tops, ...firsts, ...front.shops, ...front.square],
    0.02
  );

  for (const hole of [...tops, ...front.shops]) eased(wall, hole, FACE);

  for (const hole of tops) joinery(wall, glass, hole, 10.02);

  for (const hole of firsts) joinery(wall, glass, hole, 6.68);

  for (const [l, r] of piers) {
    b.use(CREAM);
    wall.block([l, r], [DOWN, 12.05], PIER, FACE, "upright");
  }

  // Between the piers: a sill and a ledge for each floor, and the brackets.
  const gaps = piers.slice(1).map(([l], i): Span => [piers[i][1], l]);

  if (corner > 0) gaps.unshift([0, piers[0][0]]);

  for (const gap of gaps) {
    if (gap[1] - gap[0] < 0.6) continue;

    b.use(LEDGE);
    ledge(wall, gap, [8.38, 8.58], FACE + 0.16, 0.1, false);
    ledge(wall, gap, [7.55, 7.7], FACE + 0.09, FACE, false);
    ledge(wall, gap, [4.7, 4.88], FACE + 0.16, 0.1, false);
    bar(wall, gap, [11.72, 11.92], PIER - 0.04, FACE);
    b.use(CREAM);
    wall.row(
      [gap[0] + 0.08, gap[1] - 0.08],
      [11.36, 11.72],
      PIER - 0.07,
      0.34,
      0.17,
      FACE
    );
  }

  // The parapet, and a line under its coping of bricks on edge.
  b.use(CREAM);
  wall.block(lap(span, corner, 0.26), [11.92, 12.64], PIER + 0.06, -0.3);
  b.use(SHADE);
  patch(wall, lap(span, corner, 0.26), [12.38, 12.41], PIER + 0.072);
  patch(wall, lap(span, corner, 0.26), [12.02, 12.05], PIER + 0.072);
}

/** The street floor's windows, sills and plinth. */
function shopfronts(wall: Elevation, glass: PaneBuilder, front: Front) {
  const { b } = wall;

  b.use(CREAM);
  bar(
    wall,
    lap(front.span, front.corner, PIER - 0.02 - FACE),
    [3.58, 4.1],
    PIER - 0.02,
    FACE
  );

  for (const hole of front.shops) {
    if (hole.y[0] < 0) continue;

    const [l, r] = hole.u;
    joinery(wall, glass, hole, 2.58, 1);
    b.use(LEDGE);
    ledge(
      wall,
      [l - 0.12, r + 0.12],
      [hole.y[0] - 0.16, hole.y[0]],
      FACE + 0.1,
      0.1
    );
    b.use(CREAM);
    ledge(wall, [l - 0.15, r + 0.15], [-0.08, 0.12], PIER - 0.03, FACE, false);
    bar(wall, [l - 0.15, r + 0.15], [DOWN, -0.06], PIER - 0.08, FACE);
  }
}

/** Glass from the ground up, with doors in it. */
function doorway(
  wall: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [, high] }: Opening,
  ground: number,
  parts: number,
  paint = PAINT
) {
  const { b } = wall;
  const line = high - 0.65;

  wall.glaze(
    glass,
    { u: [l, r], y: [ground, high] },
    { v: GLASS, across: 1, lit: 1, glow: 0x7c }
  );
  b.use(paint);

  for (let i = 0; i <= parts; i++)
    patch(
      wall,
      around(l + 0.05 + ((r - l - 0.1) * i) / parts, 0.05),
      [ground, high],
      GLASS + 0.03
    );

  for (const y of [line, high - 0.05])
    bar(wall, [l, r], around(y, 0.05), GLASS + 0.06, GLASS);
  patch(wall, [l, r], [ground, ground + 0.22], GLASS + 0.03);
  b.use(SHADE);
  wall.block([l, r], [DOWN, ground], FACE - 0.04, 0.02);
}

/** The porch at number 282: a cream door in deep, up three steps. */
function porch(wall: Elevation) {
  const { b } = wall;
  const [l, r] = [7.95, 10.4];
  b.use(SHADE, 0x101010);
  patch(wall, [l, r], [DOWN, 3.35], 0.05);
  b.use(CREAM, 0x141414);
  wall.block([l + 0.35, l + 1.35], [-0.1, 2.6], 0.12, 0.05);
  b.use(0x464646, 0x3c3c3c);
  patch(wall, [l + 0.42, l + 0.62], [0, 2.35], 0.125);
  b.use(0x6a6a6a);
  patch(wall, [l + 1.62, l + 1.85], [1.25, 1.7], 0.06);

  for (const [i, y] of [-0.62, -0.36, -0.1].entries()) {
    b.use(i % 2 ? 0x868686 : 0x7c7c7c);
    wall.block([l, r], [DOWN, y], PIER + 0.3 - i * 0.24, 0.02);
  }

  b.use(0x585858);
  wall.letters("282", [7.4, 1.45, PIER], 0.13, { flat: true });
}

/** The wide door of 1906 brought up to date, and the building's name over it. */
function mau(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const door: Opening = { u: [15.2, 18.7], y: [DOWN, 2.95] };

  // The wall's flat here, as far out as the piers.
  b.use(CREAM);
  wall.skin([12.5, 19.2], [DOWN, 3.62], PIER, [door], FACE);
  wall.face(
    [
      [19.2, DOWN, FACE],
      [19.2, DOWN, PIER],
      [19.2, 3.62, PIER],
      [19.2, 3.62, FACE],
    ],
    [1, 0, 0]
  );
  eased(wall, door, PIER, 0.35);
  doorway(wall, glass, door, -0.75, 4);
  b.use(0x444444);
  wall.letters("TWO SEVEN SIX WAKEFIELD", [17.2, 3.05, PIER], 0.15, {
    flat: true,
    weight: 0.17,
  });
  b.use(0x3e3e3e);
  patch(wall, [14.35, 14.85], [0.75, 1.5], PIER + 0.012);
}

function bays(blair: Elevation, glass: PaneBuilder) {
  const { b } = blair;
  const [first, second, entrance, show] = BLAIR.square;
  doorway(blair, glass, first, -0.4, 2);
  doorway(blair, glass, second, -0.45, 4);
  doorway(blair, glass, entrance, -0.55, 3);

  // Pots of flowers at the shop's door.
  for (let i = 0; i < 6; i++) {
    const u = 17.95 + i * 0.32 + (i > 2 ? 1.2 : 0);
    b.use(0x5c5c5c);
    blair.block(around(u, 0.11), [-0.85, -0.5], FACE + 0.24, FACE);
    b.use(i % 2 ? 0xa8a8a8 : 0x787878);
    blair.block(around(u, 0.15), [-0.5, -0.2], FACE + 0.28, FACE - 0.02);
  }

  // Pictures fill the corner window, three across and three up.
  blair.glaze(glass, show, { v: GLASS + 0.06, across: 1, lit: 1, glow: 0x50 });
  const [l, r] = show.u;
  const [low, high] = show.y;

  for (let i = 0; i < 9; i++) {
    const wide = (r - l) / 3;
    const tall = (high - low) / 3;
    const [u, y] = [l + (i % 3) * wide, low + Math.floor(i / 3) * tall];
    b.use([0x707070, 0x565656, 0x828282, 0x626262][(i * 3) % 4], 0x202020);
    patch(
      blair,
      [u + 0.02, u + wide - 0.02],
      [y + 0.02, y + tall - 0.02],
      GLASS + 0.03
    );

    for (let k = 0; k < 3; k++) {
      b.use(k % 2 ? 0x4c4c4c : 0x9a9a9a, 0x1c1c1c);
      blair.disc(
        u + wide * (0.25 + 0.24 * k),
        y + tall * (0.3 + 0.2 * ((i + k) % 3)),
        0.13,
        GLASS + 0.035,
        { sides: 7 }
      );
    }
  }

  b.use(CREAM);
  ledge(blair, [21.7, 25], [0.02, 0.2], PIER - 0.03, 0.1, false);
  bar(blair, [21.7, 25], [DOWN, 0.03], PIER - 0.08, FACE);
}

/** A glass balustrade along a line, with its posts. */
function balustrade(
  b: ModelBuilder,
  glass: PaneBuilder,
  line: readonly Place[],
  foot: number
) {
  for (let i = 1; i < line.length; i++) {
    const wall = new Elevation(b, line[i - 1], line[i]);
    const count = Math.max(2, Math.round(wall.length / 1.1));

    const stations = straight(line[i - 1], line[i], 1);
    glass.bay(stations[0], stations[1], {
      bay: 0,
      off: -0.04,
      foot: [foot + 0.08, foot + 0.08],
      head: [foot + 1.02, foot + 1.02],
      lookAt: { tone: 0.12, day: 0.3, night: 0.3, mesh: 0 },
    });
    b.use(0x9a9a9a);

    for (let k = 0; k <= count; k++)
      patch(
        wall,
        around(0.03 + ((wall.length - 0.06) * k) / count, 0.022),
        [foot, foot + 1.0],
        0
      );
    bar(wall, [0, wall.length], [foot + 0.98, foot + 1.03], 0.02, -0.05);
  }
}

/** A face of one of the glass rooms: two floors of it, one over the other. */
function room(
  wall: Elevation,
  glass: PaneBuilder,
  parts: number,
  seed: number
) {
  const { b, length } = wall;

  for (const [i, y] of (
    [
      [12.4, 14.88],
      [15.12, 17.42],
    ] satisfies Span[]
  ).entries()) {
    wall.glaze(
      glass,
      { u: [0, length], y },
      { v: 0.1, across: 1, lit: 0.7, glow: 0x76, seed: seed + i }
    );
    b.use(STEEL);

    for (let k = 0; k <= parts; k++)
      patch(wall, around(0.05 + ((length - 0.1) * k) / parts, 0.05), y, 0.13);
  }

  b.use(STEEL);
  bar(wall, [-0.12, length + 0.12], [14.86, 15.14], 0.2, 0.02);
  bar(wall, [-0.16, length + 0.16], [17.4, 17.68], 0.26, 0.02);
}

interface Flat {
  /** Its slanting face to Blair Street. */
  face: readonly [Place, Place];
  /** Its glass room, from the south round to the north. */
  room: readonly Place[];
  /** The storey on its roof, to Blair Street. */
  over: readonly [Place, Place];
  /** The top of that. */
  high: number;
}

const FLATS: readonly Flat[] = [
  {
    face: [
      [5.98, 16.52],
      [5.13, 11.32],
    ],
    room: [
      [4.96, 10.91],
      [7.51, 12.07],
      [8.68, 9.47],
    ],
    over: [
      [4.49, 12.03],
      [6.22, 8.03],
    ],
    high: 19.2,
  },
  {
    face: [
      [8.9, 9.58],
      [8.06, 4.21],
    ],
    room: [
      [8.24, 3.57],
      [10.85, 4.74],
      [12.09, 1.83],
    ],
    over: [
      [7.71, 4.74],
      [9.71, 0.33],
    ],
    high: 19.15,
  },
  {
    face: [
      [12.47, 2.0],
      [11.64, -3.37],
    ],
    room: [
      [11.68, -4.08],
      [14.32, -2.88],
      [15.58, -5.61],
      [12.93, -6.84],
    ],
    over: [
      [11.13, -2.92],
      [13.27, -7.55],
    ],
    high: 18.88,
  },
];

function flat(
  b: ModelBuilder,
  glass: PaneBuilder,
  { face, room: line, over, high }: Flat,
  seed: number
) {
  const wall = new Elevation(b, face[0], face[1]);
  const { length } = wall;

  // A concrete side, and three rows of glass beyond it.
  b.use(CONCRETE);
  wall.block([-0.05, 0.85], [12.3, 17.3], 0.3, 0);
  b.use(BOARD);
  wall.block([-0.15, length + 0.1], [17.3, 17.72], 0.45, 0);
  const span: Span = [0.85, length];

  for (const [i, [y, lit]] of (
    [
      [[12.4, 13.75], 0.3],
      [[13.9, 14.7], 0],
      [[14.8, 17.25], 0.7],
    ] satisfies [Span, number][]
  ).entries()) {
    const middle = (span[0] + span[1]) / 2;

    for (const [k, u] of (
      [
        [span[0] + 0.08, middle - 0.04],
        [middle + 0.04, span[1] - 0.05],
      ] satisfies Span[]
    ).entries())
      if (i === 1 && k) {
        b.use(PANEL);
        patch(wall, u, y, 0.08);
      } else
        wall.glaze(
          glass,
          { u, y },
          { v: 0.1, across: 1, lit, glow: 0x7c, seed: seed + i * 3 + k }
        );
    b.use(0x9c9c9c);

    for (const u of [span[0] + 0.04, middle, span[1] - 0.03])
      patch(wall, around(u, 0.045), [12.4, 17.3], 0.13);

    for (const at of [13.82, 14.75])
      patch(wall, span, around(at, 0.075), 0.132);
  }

  for (let i = 1; i < line.length; i++)
    room(
      new Elevation(b, line[i - 1], line[i]),
      glass,
      i === 2 ? 2 : 2,
      seed + 20 + i
    );
  balustrade(b, glass, line, 17.68);

  // The storey over it: a window, and a grey panel beside it.
  const top = new Elevation(b, over[0], over[1]);
  const mid = top.length * 0.52;
  b.use(CONCRETE);
  top.block([0, 0.55], [17.65, high], 0.06, 0);
  top.block([top.length - 0.3, top.length], [17.65, high], 0.06, 0);
  top.glaze(
    glass,
    { u: [0.6, mid], y: [17.72, high - 0.2] },
    { v: 0.08, across: 1, lit: 0.6, glow: 0x7c, seed }
  );
  b.use(PANEL);
  patch(top, [mid, top.length - 0.3], [17.72, high - 0.2], 0.04);
  b.use(0x9c9c9c);
  patch(top, around(mid, 0.05), [17.72, high - 0.1], 0.11);
  patch(top, [0.55, top.length - 0.3], [high - 0.24, high - 0.1], 0.11);
  b.use(LEDGE);
  bar(top, [-0.1, top.length + 0.1], [high - 0.12, high + 0.05], 0.22, -0.3);
}

/** The end flat's side to Wakefield Street: boards with gaps between them. */
function end(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const BACK = -0.45;
  const [l, r, west] = [3.75, 8.6, 10.55];
  const [low, high] = [13.3, 18.85];
  const out = 0.16;

  b.use(CONCRETE);
  patch(wall, [l - 0.02, west], [12.2, high], BACK);

  for (const u of [l + 1.2, l + 2.4, l + 3.6, l + 4.8]) {
    b.use(0x747474);
    patch(wall, around(u, 0.012), [12.4, 14.0], BACK + 0.012);
  }

  for (const [u, y] of [
    [
      [4.7, 6.1],
      [12.78, 13.08],
    ],
    [
      [7.35, 7.62],
      [12.66, 13.24],
    ],
  ] satisfies [Span, Span][]) {
    b.use(0xa8a8a8);
    patch(
      wall,
      [u[0] - 0.06, u[1] + 0.06],
      [y[0] - 0.05, y[1] + 0.05],
      BACK + 0.015
    );
    b.use(0x343434, 0x303030);
    patch(wall, u, y, BACK + 0.022);
  }

  b.use(BOARD);
  wall.block([l, r], [low, high], out, BACK);

  for (const y of [
    14.05, 14.82, 15.6, 16.46, 16.86, 17.26, 17.66, 18.06, 18.45,
  ])
    for (const [tone, from, to] of [
      [0x505050, -0.045, 0.045],
      [0x8c8c8c, -0.045, -0.005],
    ]) {
      b.use(tone);
      patch(wall, [l, r], [y + from, y + to], out + (to < 0 ? 0.014 : 0.01));
    }

  const slit: Opening = { u: [5.55, 7.35], y: [14.92, 15.5] };
  b.use(STEEL);
  wall.surround(slit, 0.06, out + 0.05, out);
  wall.glaze(glass, slit, { v: out + 0.06, across: 1, lit: 1, glow: 0x74 });

  // A tall slot of glass beside it, under a flap of the roof.
  for (const y of [
    [14.05, 16.3],
    [16.42, 18.7],
  ] satisfies Span[])
    wall.glaze(
      glass,
      { u: [r + 0.05, west - 0.05], y },
      { v: -0.2, across: 1, lit: 0.8, glow: 0x7a }
    );
  b.use(CONCRETE);
  wall.block([r, west], [12.2, 14.0], -0.12, BACK);
  b.use(STEEL);

  for (const u of [r + 0.3, west - 0.05])
    patch(wall, around(u, 0.05), [14.0, high], -0.16);
  bar(wall, [r, west], [16.28, 16.44], -0.1, -0.25);
  bar(wall, [r, west], [14.0, 14.1], -0.02, -0.25);
  wall.face(
    [
      [west, 12.2, -0.62],
      [west, high, -0.62],
      [west, high, -0.12],
      [west, 12.2, -0.12],
    ],
    [1, 0, 0]
  );
  b.use(LEDGE);
  wall.block([l - 0.1, r], [high, high + 0.14], out + 0.08, -0.7);
  wall.block([r - 0.1, west + 0.15], [high - 0.12, high + 0.16], 0.72, -0.7);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const blair = new Elevation(b, SOUTH, CORNER);
  const wakefield = new Elevation(b, CORNER, WEST);

  for (const [wall, front] of [
    [blair, BLAIR],
    [wakefield, WAKEFIELD],
  ] as const) {
    storeys(wall, glass, front);
    shopfronts(wall, glass, front);
  }

  const cornice: Span[] = [
    [FACE, 4.04],
    [PIER + 0.05, 4.08],
    [PIER + 0.08, 4.2],
    [PIER + 0.3, 4.3],
    [PIER + 0.3, 4.42],
    [PIER, 4.5],
    [FACE, 4.5],
  ];

  // It stops for one pier near the far end.
  b.use(LEDGE);
  course(b, [SOUTH, CORNER, wakefield.place(21.3, 0)], cornice);
  wakefield.moulding([22.15, 25.62], cornice);

  porch(wakefield);
  mau(wakefield, glass);
  bays(blair, glass);

  for (const [wall, at] of [
    [wakefield, [7.4, 3.3]],
    [blair, [21.3, 3.3]],
  ] satisfies [Elevation, Span][])
    roundSign(wall, at, {
      from: PIER,
      wide: 0.46,
      tall: 0.46,
      rim: 0x6a6a6a,
      board: 0xb8b8b8,
      glow: 0x202020,
    });

  end(wakefield, glass);

  for (const [i, one] of FLATS.entries()) flat(b, glass, one, i * 50 + 11);

  return { solid: b.build(), glass: glass.build() };
}

export const wakefield276: Civic = {
  id: "wakefield-276",
  name: "S. Luke and Company’s Warehouse, 276 to 282 Wakefield Street",
  osm: 292242007,
  site: [1749305.3, 5427204.6, 2.3],
  gone: [
    {
      outline: [
        [6.85, -10.3],
        [7.2, -11.1],
        [13.6, -8.1],
        [13.4, -7.4],
        [8.8, -9.5],
        [7.1, -10.1],
      ],
      high: 20,
    },
  ],
  create,
};

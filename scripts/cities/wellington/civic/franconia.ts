import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { railing } from "./orientalParts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { bent, windows, wrap } from "./terraceParts";
import type { Civic } from "./types";

// Franconia at 136 The Terrace: flats of 1938 by Edmund Anscombe, white, with
// three fluted piers up the front, windows that bend round the corner of the
// street, and another round bay looking over the motorway. All of it's a
// model, as the council's block has neither bend.
//
// Off two photos on Heritage New Zealand's list, of the front and the back,
// from when it was yellow and blue, and those of its sale on realestate.co.nz
// (2025) for the white it is now. Heights, widths and the windows of the north
// side are off the council's photos of 2022.
//
// Guessed: the side against its neighbour, which nothing shows, the bank under
// the terrace at the back, and how far the entrance is set in.

const WALL = 0x9a9a9a;
const TRIM = 0xa6a6a6;
const LINE = 0x7c7c7c;
const PIER = 0x767676;
const FLUTE = 0x848484;
const SHAFT = 0x646464;
const SHADE = 0x4a4a4a;
const IRON = 0x505050;
const ROOF = 0x8e8e8e;
const GROUND = 0x7a7a7a;

const [SOUTH, CORNER, BACK, INNER]: Place[] = [
  [11.35, 7.45],
  [14.49, -1.87],
  [0.05, -7.6],
  [-2.9, 0.95],
];

/** Round the notch in the side against the neighbour. */
const NOTCH: Place[] = [
  [1.5, 2.6],
  [1.75, 1.95],
  [5.9, 3.3],
  [5.35, 5.3],
];

/** Where the front starts to bend, and how tightly. */
const [FLAT, ROUND] = [7.5, 2.3];

const FOOT = -4.8;
const PARAPET = 15.85;
const TOP = 19.4;

/** The sill and the head of the windows on each floor, from the top. */
const FLOORS: Span[] = [
  [13, 14.5],
  [9.95, 11.4],
  [6.95, 8.45],
  [4, 5.45],
];

const stacked = (columns: Span[], rows: Span[]) =>
  columns.flatMap((u) => rows.map((y): Opening => ({ u, y })));

/** The bend at the street corner: glass on three floors over a square foot. */
function corner(
  b: ModelBuilder,
  glass: PaneBuilder,
  front: Elevation,
  north: Elevation
) {
  const bend = Array.from({ length: 7 }, (_, i): Place => {
    const angle = (i * 1.62) / 6;

    return front.place(
      FLAT + Math.sin(angle) * ROUND,
      -ROUND + Math.cos(angle) * ROUND
    );
  });

  const line = [
    front.place(6.4, 0),
    front.place(6.95, 0),
    ...bend,
    north.place(2.9, 0),
  ];

  let foot = 6.75;

  for (const [sill, top] of FLOORS.slice(0, 3).toReversed()) {
    b.use(WALL);
    wrap(b, line, [foot, sill]);
    bent(b, glass, line, [sill, top], { rows: 4, lit: 0.7 });
    b.use(TRIM);
    course(b, line, [
      [-0.1, sill - 0.02],
      [0.05, sill - 0.02],
      [0.05, sill - 0.12],
      [0, sill - 0.12],
    ]);
    foot = top;
  }

  b.use(WALL);
  wrap(b, line, [foot, PARAPET]);
  flat(b, [front.place(6.4, 0), CORNER, north.place(2.9, 0)], 6.75);
  flat(b, [front.place(6, -2.2), front.place(6, 0), ...bend], PARAPET);

  // The balcony's rail.
  b.use(IRON);

  for (const y of [16.1, 16.35, 16.6])
    wrap(b, [...bend, north.place(2.9, 0)], [y, y + 0.045], -0.12);

  for (const [x, z] of [bend[1], bend[3], bend[5]])
    b.box([x - 0.03, PARAPET, z - 0.03], [x + 0.03, 16.62, z + 0.03]);
}

/** A stepped pier up the front, with a fan of flutes at its head. */
function pier(e: Elevation, u: number) {
  const { b } = e;
  b.use(PIER);
  e.block(around(u, 0.48), [3.1, 14.75], 0.12);
  e.block(around(u, 0.36), [3.1, 14.95], 0.2, 0.12);
  e.block(around(u, 0.24), [3.1, 15.1], 0.27, 0.2);
  b.use(FLUTE);

  for (const d of [-0.14, 0, 0.14])
    patch(e, around(u + d, 0.045), [14.25, 14.85], 0.29);

  for (const y of [13.95, 14.08]) patch(e, around(u, 0.2), [y, y + 0.05], 0.29);
}

function street(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const holes: Opening[] = [
    ...stacked([[1, 2.13]], FLOORS),
    ...stacked(
      [
        [3.2, 3.72],
        [4.8, 5.32],
      ],
      [...FLOORS.slice(0, 3), [3.65, 5.45]]
    ),
  ];

  b.use(WALL);
  e.skin([0, 6.4], [3.1, 15.5], 0, holes, -0.1);
  windows(e, glass, holes, { across: 2, rows: 4, sill: TRIM });

  const last: Opening = { u: [6.5, 7.8], y: FLOORS[3] };
  b.use(WALL);
  e.skin([6.4, e.length], [3.1, 6.75], 0, [last], -0.1);
  windows(e, glass, [last], { across: 3, rows: 4, sill: TRIM });

  for (const u of [2.66, 4.26, 5.87]) pier(e, u);

  // The parapet's lines, and small combs hung from it.
  b.use(TRIM);
  bar(e, [0, 6.4], [15.5, PARAPET], 0.05);
  b.use(LINE);

  for (const y of [15.52, 15.66]) patch(e, [0, 6.4], [y, y + 0.03], 0.06);

  for (const u of [0.5, 1.95, 3.45, 5.05])
    e.row(around(u, 0.24), [15.28, 15.5], 0.03, 0.1, 0.055);

  // Shops between piers, at the pavement.
  b.use(GROUND);
  bar(e, [0, e.length], [2.4, 3.1], 0.05);

  const shops: Opening[] = (
    [
      [0.4, 2.35],
      [2.95, 5.6],
      [6.2, 8.9],
    ] satisfies Span[]
  ).map((u) => ({ u, y: [0.1, 2.4] }));

  b.use(WALL);
  e.skin([0, e.length], [-1.6, 2.4], 0.02, shops, -0.5);
  windows(e, glass, shops, {
    v: -0.45,
    across: 2,
    rows: 1,
    lit: 0.8,
    glow: 0x70,
    behind: 0x44,
  });
  e.letters("136", [9.35, 2.6, 0.06], 0.3, { flat: true, depth: 0.02 });
}

/** The top floor's front room, flush with the street, bent back at one end. */
function penthouse(b: ModelBuilder, glass: PaneBuilder, e: Elevation) {
  const bend = Array.from({ length: 6 }, (_, i): Place => {
    const angle = (i * Math.PI) / 10;

    return e.place(5.6 + Math.sin(angle) * 2.2, -2.2 + Math.cos(angle) * 2.2);
  });

  const line = [
    ...Array.from({ length: 7 }, (_, i) => e.place(1 + i * 0.66, 0)),
    ...bend,
  ];

  const whole = [e.place(0, 0), ...bend];
  b.use(WALL);
  patch(e, [0, 1], [PARAPET, 17.4], 0);
  wrap(b, line, [PARAPET, 16.1]);
  bent(b, glass, line, [16.1, 17.4], { rows: 3, lit: 1, glow: 0x74 });
  b.use(TRIM);
  course(b, whole, [
    [-0.1, 17.4],
    [0.3, 17.4],
    [0.36, 17.5],
    [0.36, 17.66],
    [0.24, 17.76],
    [0.05, 17.8],
  ]);
  b.use(ROOF);
  flat(b, [e.place(0, -2.2), ...whole], 17.8);
}

/** The shaft of glass that lights the stairs, in a dark case with a cap. */
function stairs(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [low, high] = [4.3, 14.15];
  b.use(SHAFT);
  e.block([7.55, 8.25], [2.8, 14.6], 0.42);
  e.block([9.7, 10.1], [2.8, 14.6], 0.42);
  e.block([7.45, 10.2], [14.6, 14.85], 0.55);
  bar(e, [8.25, 9.7], [high, 14.6], 0.3);
  bar(e, [8.25, 9.7], [2.8, low], 0.3);

  for (const u of [7.72, 7.9, 8.08])
    e.block(around(u, 0.05), [2.8, 14.6], 0.48, 0.42, "upright");

  e.glaze(
    glass,
    { u: [8.25, 9.7], y: [low, high] },
    { v: 0.2, across: 3, rise: 0.82, lit: 1, glow: 0x60, behind: 0x3a }
  );
}

function side(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const rows: Span[] = [[16.3, 17.2], ...FLOORS];

  const holes: Opening[] = [
    ...stacked([[4.65, 5.1]], rows.slice(0, 4)),
    ...stacked(
      [
        [11.95, 12.4],
        [14.1, 14.55],
      ],
      [...rows, [0.9, 2.3]]
    ),
    { u: [8.45, 9.5], y: [16.2, 17.4] },
    { u: [4.65, 5.1], y: FLOORS[3] },
  ];

  b.use(WALL);
  e.skin([2.9, e.length], [FOOT, TOP], 0, holes, -0.1);
  windows(e, glass, holes, { across: 1, rows: 3, lit: 0.35, sill: TRIM });

  const first: Opening = { u: [1.1, 1.65], y: FLOORS[3] };
  b.use(WALL);
  patch(e, [2.25, 2.9], [PARAPET, TOP], 0);
  e.skin([0, 2.9], [FOOT, 6.75], 0, [first], -0.1);
  windows(e, glass, [first], { across: 1, rows: 4, sill: TRIM });

  // Lines round the top, as far as the street.
  b.use(LINE);

  for (const y of [17.7, 17.95, 18.2])
    patch(e, [2.25, e.length], [y, y + 0.04], 0.015);

  stairs(e, glass);

  // The way in, under a long flat canopy, with a wall between it and the drop.
  b.use(SHADE, 0x181818);
  patch(e, [2.6, 5.2], [-1.4, 2.35], 0.02);
  b.use(TRIM);
  e.block([1.4, 9.6], [2.45, 2.75], 1.7);
  b.use(0x808080, 0xe0e0e0);

  for (const u of [3, 5, 7])
    e.face(
      [
        [u, 2.44, 0.7],
        [u + 0.3, 2.44, 0.7],
        [u + 0.3, 2.44, 1],
        [u, 2.44, 1],
      ],
      [0, -1, 0]
    );
  b.use(SHAFT);
  e.block([5.4, 10.4], [FOOT, 0.55], 1.9, 1.7);
  e.block([5.4, 5.6], [FOOT, 0.55], 1.7);
}

/** The back: a round bay five floors high, a fire escape, and a terrace. */
function motorway(b: ModelBuilder, glass: PaneBuilder, e: Elevation) {
  const turn = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;

    return e.place(ROUND - Math.cos(angle) * ROUND, Math.sin(angle) * ROUND);
  };

  const panes = [
    [6, 25, 44],
    [53, 68.75, 84.5, 100.25, 116],
  ].map((line) => line.map(turn));

  const round = [
    turn(0),
    ...panes[0],
    ...panes[1],
    turn(132),
    turn(148),
    turn(164),
    turn(180),
  ];

  const rows: Span[] = [
    [13.05, 14.6],
    [10, 11.6],
    [6.85, 8.5],
    [3.85, 5.4],
    [0.35, 2.4],
  ];

  let foot = FOOT;

  for (const [sill, top] of rows.toReversed()) {
    b.use(WALL);
    wrap(b, round, [foot, sill]);

    for (const line of [
      round.slice(0, 2),
      [turn(44), turn(53)],
      round.slice(8),
    ])
      wrap(b, line, [sill, top]);

    for (const line of panes) {
      bent(b, glass, line, [sill, top], { rows: 4, lit: 0.5 });
      b.use(TRIM);
      course(b, line, [
        [-0.1, sill - 0.02],
        [0.05, sill - 0.02],
        [0.05, sill - 0.12],
        [0, sill - 0.12],
      ]);
    }

    foot = top;
  }

  b.use(WALL);
  wrap(b, round, [foot, PARAPET]);
  flat(b, round, PARAPET - 0.1);
  b.use(IRON);

  for (const y of [16.1, 16.4]) wrap(b, round, [y, y + 0.045], -0.1);

  // The windows beside it, a floor apart, with a small one off each landing.
  const wide = stacked(
    [[6.35, 8]],
    [[16.4, 17.4], ...rows.slice(0, 4), [0.95, 2.4]]
  );

  const small = stacked(
    [[4.85, 5.4]],
    rows.map(([, top]): Span => [top - 0.95, top])
  );

  const door: Opening = { u: [1.1, 2.3], y: [PARAPET, 17.5] };
  b.use(WALL);
  e.skin([0, 4.6], [PARAPET - 0.1, TOP], 0, [door], -0.1);
  e.skin([4.6, e.length], [FOOT, TOP], 0, [...wide, ...small], -0.1);
  windows(e, glass, wide, { across: 4, rows: 4, sill: TRIM });
  windows(e, glass, [...small, door], { across: 1, rows: 2 });
  escape(e);

  // The terrace over the bank, with pipes for a rail.
  const edge = [e.place(-1.4, 0.6), e.place(-0.6, 3), e.place(9.3, 3)];
  b.use(GROUND);
  flat(b, [...edge, e.place(9.3, 0), e.place(0, 0)], 0.1);
  course(b, edge, [
    [-0.5, -0.45],
    [0, -0.45],
    [0, 0.1],
  ]);
  b.use(SHADE);
  wrap(b, edge, [FOOT, -0.45], -0.35);
  b.use(LINE);

  for (const y of [0.4, 0.68, 0.96, 1.2])
    wrap(b, edge.slice(1), [y, y + 0.05], -0.1);

  const rail = new Elevation(b, edge[1], edge[2]);

  for (let u = 0.15; u < rail.length; u += 1.6)
    rail.block(around(u, 0.03), [0.1, 1.25], -0.07, -0.13, "upright");
}

/** Landings with rails, and a steep iron stair from each to the next. */
function escape(e: Elevation) {
  const { b } = e;
  const landings = [3.1, 6.1, 9.2, 12.3];

  for (const y of landings) {
    b.use(WALL);
    e.block([4.66, 6.2], [y - 0.16, y], 0.95);
    b.use(IRON);
    railing(e, [4.66, 6.2], [y, y + 0.9], 0.93, { every: 0.5, rail: 0.04 });
  }

  for (const y of [...landings, 15.4])
    for (const v of [0.35, 0.75]) {
      const line: Span[] = [
        [5.95, y - 3.05],
        [4.95, y + 0.9],
      ];

      b.use(IRON);
      e.band(line, 0.06, v, v - 0.03);
    }

  for (const y of [...landings, 15.4])
    for (let k = 0; k < 7; k++) {
      const t = k / 7;
      const at = 5.93 - t * 0.78;
      e.face(
        [
          [at - 0.1, y - 3 + t * 3.05, 0.33],
          [at + 0.1, y - 3 + t * 3.05, 0.33],
          [at + 0.1, y - 3 + t * 3.05, 0.74],
          [at - 0.1, y - 3 + t * 3.05, 0.74],
        ],
        [0, 1, 0]
      );
    }
}

/** The main roof, its edges, the wall behind the penthouse and the lift. */
function roofs(b: ModelBuilder, front: Elevation, north: Elevation) {
  const [near, far] = [front.place(0, -2.2), north.place(2.25, 0)];
  const middle = front.place(4, -2.2);
  const [p, q, r, s] = NOTCH;

  b.use(WALL);
  wrap(b, [INNER, ...NOTCH, near], [FOOT, TOP]);
  wrap(b, [near, SOUTH], [FOOT, 17.8]);
  wrap(b, [near, far], [PARAPET, TOP]);

  b.use(ROOF);
  flat(b, [BACK, far, middle, r, q, [-2.7, 0.4]], 19.1);
  flat(b, [[-2.7, 0.4], INNER, p, q], 19.1);
  flat(b, [r, middle, near, s], 19.1);
  b.use(TRIM);
  course(
    b,
    [INNER, ...NOTCH, near, far, BACK, INNER],
    [
      [-0.22, 19.1],
      [-0.22, TOP],
      [0.03, TOP],
      [0.03, TOP - 0.18],
    ]
  );

  const lift = (grow: number, y: number): Vec[] =>
    (
      [
        [4.1, -4.4, -1, -1],
        [6.85, -3.5, 1, -1],
        [6, -1.1, 1, 1],
        [3.3, -2.1, -1, 1],
      ] as const
    ).map(([x, z, dx, dz]): Vec => [x + dx * grow, y, z + dz * grow]);

  b.use(WALL);
  b.loft([lift(0, 19.1), lift(0, 21.6)], { caps: false });
  b.use(ROOF);
  b.loft([lift(0.2, 21.6), lift(0.2, 21.8)]);
}

export const franconia: Civic = {
  id: "franconia",
  name: "Franconia House",
  osm: 596352943,
  site: [1748568.3, 5428207.4, 28.7],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [
        [-3.3, 1.2],
        [1.6, 2.9],
        [5.4, 4.9],
        [11.4, 7.6],
        [14.2, -0.4],
        [13.6, -2.1],
        [12.4, -3],
        [0.2, -7.9],
        [-1.5, -8.1],
        [-3, -6.8],
        [-3.4, -5],
        [-2.2, -3],
      ],
      high: 22.5,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = new Elevation(b, SOUTH, CORNER);
    const north = new Elevation(b, CORNER, BACK);

    street(front, glass);
    corner(b, glass, front, north);
    penthouse(b, glass, front);
    side(north, glass);
    motorway(b, glass, new Elevation(b, BACK, INNER));
    roofs(b, front, north);

    return { solid: b.build(), glass: glass.build() };
  },
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { doors, panelled } from "./blairParts";
import type { Elevation, Opening, Span } from "./elevation";
import { sashed } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { DOWN, leads, ribs } from "./wakefieldParts";
import { awning, frontage, hangingSign, ledge } from "./warehouseParts";

// The Exchange's other front, 20 to 28 Blair Street: produce merchants' stores
// of the 1900s, white upstairs with grey banded pilasters, windows in moulded
// frames, and a pediment over the door in the middle. The Allen Street half of
// it, which an arcade runs through to, is allen19.ts.
//
// The council's block has the walls and roof. The left half was measured off
// an agent's photo taken square on (Number 28's lease, listed in 2026), and
// the right half off another agent's of the whole row and the council's from
// the air (2022).
//
// Guessed: how far things stand out, the two bays at the right end, which no
// photo shows from the street, and what's behind the glass. Raised letters on
// the right half's frieze start THOM, and the rest is out of the picture, so
// they're left off. The two bars at the left have closed: their signs are
// blank.

const WHITE = 0xc2c2c2;
const LEDGE = 0xc8c8c8;
const FRIEZE = 0xb0b0b0;
const GREY = 0x8c8c8c;
const BAND = 0x828282;
const FRAME = 0x464646;
const DARK = 0x4a4a4a;
const DARKER = 0x424242;
const EDGE = 0x565656;
const RIGHT = 0x7c7c7c;
const RUST = 0x565656;
const INK = 0xb8b8b8;

const GLASS = 0.09;
const FACE = 0.28;
const PIER = 0.46;

/** The frieze over the windows, clear of the cornice that the block has. */
const FRONT = 0.49;

const SPAN: Span = [0.02, 33.52];

const UPPER: Span = [5.93, 8.35];

/** Windows upstairs that share a frame, and how many lights each has. */
const WINDOWS: readonly (readonly [spans: readonly Span[], lights: number])[] =
  [
    [[[1.9, 2.9]], 1],
    [[[5.2, 6.2]], 1],
    [[[7.32, 9.38]], 3],
    [[[10.45, 11.48]], 1],
    [[[13.75, 14.72]], 1],
    [
      [
        [15.98, 16.9],
        [17.1, 18.02],
      ],
      1,
    ],
    [[[19.28, 20.25]], 1],
    [[[22.52, 23.55]], 1],
    [[[24.62, 26.68]], 3],
    [[[27.8, 28.8]], 1],
    [[[31.1, 32.1]], 1],
  ];

const PILASTERS: readonly Span[] = [
  [0.05, 0.78],
  [3.8, 4.48],
  [12.15, 12.86],
  [21.14, 21.85],
  [29.52, 30.2],
  [32.86, 33.5],
];

/** The street floor's piers, and how dark each is painted. */
const PIERS: readonly (readonly [span: Span, tone: number])[] = [
  [[0.05, 0.76], GREY],
  [[3.87, 4.4], GREY],
  [[5.76, 6.3], GREY],
  [[9.67, 10.2], DARK],
  [[12.28, 12.84], DARK],
  [[15.4, 15.95], DARK],
  [[18.05, 18.6], DARK],
  [[21.2, 21.72], RIGHT],
  [[23.8, 24.32], RIGHT],
  [[27.7, 28.2], RIGHT],
  [[29.68, 30.2], RIGHT],
  [[33, 33.5], RIGHT],
];

/** The footpath, which falls to the right. */
const ground = (u: number) => -0.32 - 0.018 * u;

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = WINDOWS.flatMap(([spans]) =>
    spans.map((u): Opening => ({ u, y: UPPER }))
  );

  b.use(WHITE);
  wall.skin(SPAN, [5.1, 8.95], FACE, holes, 0.03);
  ends(wall, SPAN, [DOWN, 9.1], FACE, 0);

  for (const [spans, lights] of WINDOWS) {
    for (const u of spans) {
      const hole: Opening = { u, y: UPPER };
      sashed(wall, glass, hole, {
        v: GLASS,
        paint: FRAME,
        meet: 0,
        frame: 0.075,
        lit: 0.4,
      });
      leads(wall, hole, {
        v: GLASS + 0.034,
        up: lights > 1 ? [0.25, 0.75] : [],
        across: [[7.72], [6.52]],
        wide: 0.06,
      });
    }

    // Its frame: jambs with ears at the head, a key, and a sill on brackets.
    const [l, r] = [spans[0][0], spans[spans.length - 1][1]];
    const middle = (l + r) / 2;
    b.use(LEDGE);
    wall.surround({ u: [l, r], y: UPPER }, 0.15, FACE + 0.07, FACE);

    if (spans.length > 1)
      wall.block([spans[0][1], spans[1][0]], UPPER, FACE + 0.04, 0.1);

    for (const side of [-1, 1]) {
      const edge = side < 0 ? l : r;
      wall.block(
        around(edge + side * 0.24, 0.09),
        [6.02, 8.42],
        FACE + 0.03,
        FACE,
        "upright"
      );
      wall.block(
        around(edge + side * 0.27, 0.13),
        [8.24, 8.62],
        FACE + 0.1,
        FACE
      );
    }

    ledge(wall, [l - 0.4, r + 0.4], [8.54, 8.7], FACE + 0.16, FACE);
    wall.shape(
      [
        [middle - 0.08, 8.38],
        [middle + 0.08, 8.38],
        [middle + 0.14, 8.86],
        [middle - 0.14, 8.86],
      ],
      FACE + 0.2,
      FACE
    );
    ledge(wall, [l - 0.42, r + 0.42], [5.68, 5.88], FACE + 0.18, 0.1);
  }

  for (const [l, r] of PILASTERS) {
    b.use(BAND);
    wall.block([l, r], [5.12, 8.9], PIER - 0.06, FACE, "upright");
    b.use(GREY);

    for (let i = 0; i < 6; i++)
      wall.block(
        [l - 0.02, r + 0.02],
        [5.98 + i * 0.46, 6.26 + i * 0.46],
        PIER + 0.04,
        FACE
      );
    wall.block([l - 0.03, r + 0.03], [5.12, 5.78], PIER + 0.02, FACE);
    wall.block([l - 0.08, r + 0.08], [8.7, 8.9], PIER + 0.08, FACE);
  }

  // Over the windows: a moulding, a plain frieze, the cornice and a parapet.
  b.use(LEDGE);
  ledge(wall, SPAN, [8.84, 9.16], FACE + 0.42, 0.05);
  b.use(FRIEZE);
  wall.block(SPAN, [9.12, 9.78], FRONT, -0.3, "upright");
  b.use(LEDGE);
  ledge(wall, SPAN, [9.7, 10.12], FACE + 0.5, 0.05);
  b.use(WHITE);
  wall.block(SPAN, [10.06, 10.36], FRONT - 0.04, -0.32);
}

/** A pier of the street floor: a panelled head, bands, and a pedestal. */
function pier(wall: Elevation, [l, r]: Span, tone: number) {
  const { b } = wall;
  const light = tone === GREY ? 0x969696 : tone === DARK ? 0x545454 : 0x868686;
  const foot = ground(l);

  b.use(tone);
  wall.block([l + 0.03, r - 0.03], [DOWN, 4.32], PIER - 0.05, FACE, "upright");
  b.use(light);
  wall.block([l, r], [3.42, 4.24], PIER, FACE);
  wall.block([l - 0.05, r + 0.05], [3.28, 3.42], PIER + 0.06, FACE);
  b.use(tone);
  patch(wall, [l + 0.12, r - 0.12], [3.56, 4.1], PIER + 0.012);
  b.use(light);

  for (let i = 0; i < 6; i++)
    wall.block(
      [l, r],
      [foot + 0.78 + i * 0.46, foot + 1.12 + i * 0.46],
      PIER,
      FACE,
      "upright"
    );
  wall.block([l - 0.05, r + 0.05], [DOWN, foot + 0.6], PIER + 0.08, FACE);
}

/** Pairs of panelled doors, that aren't glazed. */
function solid(wall: Elevation, hole: Opening, tone: number, edge: number) {
  const { b } = wall;
  const { u, y } = hole;
  const tall = y[1] - y[0];

  b.use(tone);
  patch(wall, u, y, GLASS);
  panelled(
    wall,
    u,
    [
      [0.05, 0.27],
      [0.32, 0.66],
      [0.71, 0.94],
    ].map(([p, q]): Span => [y[0] + tall * p, y[0] + tall * q]),
    GLASS + 0.006,
    [tone, edge],
    4
  );
  b.use(0x3a3a3a);
  patch(wall, around((u[0] + u[1]) / 2, 0.012), y, GLASS + 0.012);
}

function streetFloor(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const hole = (u: Span, low: number, high: number): Opening => ({
    u,
    y: [ground(u[0]) + low, high],
  });

  const folding = hole([0.95, 3.72], 0.08, 3.05);
  const glazed = hole([4.55, 5.62], 0.05, 3.05);
  const gate = hole([6.5, 9.5], 0, 3.1);
  const pair = hole([10.35, 12.12], 0.08, 3.05);
  const open = hole([13, 15.28], 0, 3.1);
  const main = hole([16.12, 17.9], 0.45, 4.1);
  const arcade = hole([18.76, 21.06], 0.04, 3.36);
  const right = hole([21.88, 23.66], 0.08, 2.72);
  const last = hole([24.5, 27.56], 0.08, 3.1);
  const narrow = hole([28.34, 29.56], 0.08, 2.9);
  const end = hole([30.34, 32.86], 0.5, 3.1);

  const holes = [
    folding,
    glazed,
    gate,
    pair,
    open,
    main,
    arcade,
    right,
    last,
    narrow,
    end,
  ];

  for (const [span, tone] of [
    [[SPAN[0], 6.5], GREY],
    [[6.5, 18.6], DARK],
    [[18.6, SPAN[1]], RIGHT],
  ] satisfies [Span, number][]) {
    b.use(tone);
    wall.skin(
      span,
      [DOWN, 4.35],
      FACE,
      holes.filter(({ u }) => u[0] >= span[0] && u[0] < span[1]),
      0.03
    );
  }

  // The left bar: windows that fold away, behind low mesh gates, and doors.
  doors(wall, glass, folding, {
    v: GLASS,
    paint: DARKER,
    leaves: 4,
    kick: 0.2,
    over: 0.6,
    show: "tables",
    seed: 201,
  });
  doors(wall, glass, glazed, {
    v: GLASS,
    paint: DARK,
    leaves: 2,
    kick: 0.15,
    over: 0.55,
    seed: 207,
  });

  const mesh: Span = [folding.y[0], folding.y[0] + 1.1];
  b.use(RUST);
  wall.row(folding.u, mesh, 0.31, 0.1, 0.035);

  for (const share of [0.02, 0.26, 0.5, 0.74, 0.98]) {
    const y = mesh[0] + 1.1 * share;
    patch(wall, folding.u, around(y, 0.02), 0.313);
  }

  // The other's way in: a lattice gate, drawn across the dark.
  for (const { u, y } of [gate, open]) {
    b.use(0x3a3a3a, 0x080808);
    patch(wall, u, y, 0.05);
  }

  b.use(0xa8a8a8);
  const [low, high] = [gate.y[0] + 0.12, gate.y[0] + 2.0];
  const lean = 0.62;
  const step = 0.23;

  for (let u = gate.u[0] + 0.02; u + lean < gate.u[1]; u += step)
    for (const [p, q] of [
      [u, u + lean],
      [u + lean, u],
    ])
      wall.face(
        [
          [p - 0.018, low, 0.2],
          [p + 0.018, low, 0.2],
          [q + 0.018, high, 0.2],
          [q - 0.018, high, 0.2],
        ],
        [0, 0, 1]
      );

  solid(wall, pair, DARKER, EDGE);

  // The open bay: a pale wall inside, and an iron fence of squares.
  b.use(0x6e6e6e, 0x161616);
  patch(wall, [13, 14.55], [open.y[0], open.y[1]], 0.06);
  b.use(0x5a5a5a, 0x121212);
  patch(wall, [13, 14.55], [open.y[0], open.y[0] + 1.5], 0.064);
  b.use(DARKER);
  const fence = open.y[0] + 1.05;
  patch(wall, open.u, [fence, fence + 0.05], 0.24);

  for (let i = 0; i < 5; i++) {
    const at = 13.05 + i * 0.45;

    for (const y of [0.12, 0.56]) {
      const foot = open.y[0] + y + (i % 2) * 0.08;
      patch(wall, [at, at + 0.36], [foot, foot + 0.025], 0.24);
      patch(wall, [at, at + 0.36], [foot + 0.32, foot + 0.345], 0.24);
      patch(wall, [at, at + 0.025], [foot, foot + 0.34], 0.24);
      patch(wall, [at + 0.335, at + 0.36], [foot, foot + 0.34], 0.24);
    }
  }

  middleDoor(wall, glass, main);

  // The arcade's glass front, its name across the top.
  doors(wall, glass, arcade, {
    v: GLASS,
    paint: DARKER,
    leaves: 3,
    kick: 0.12,
    over: 1.15,
    show: "nothing",
    seed: 221,
  });
  b.use(INK, 0xa0a0a0);
  wall.letters("THE EXCHANGE", [19.91, 2.78, GLASS + 0.05], 0.22, {
    flat: true,
    weight: 0.16,
  });
  wall.letters("22 BLAIR STREET", [19.91, 2.5, GLASS + 0.05], 0.11, {
    flat: true,
    weight: 0.16,
  });

  solid(wall, right, DARKER, EDGE);
  b.use(0x9c9c9c);

  for (const u of [22.66, 22.88])
    patch(wall, around(u, 0.018), [right.y[0] + 1, right.y[0] + 1.5], 0.13);

  doors(wall, glass, last, {
    v: GLASS,
    paint: DARK,
    leaves: 4,
    over: 0.6,
    show: "tables",
    seed: 229,
  });
  solid(wall, narrow, 0x9a9a9a, 0xa8a8a8);
  doors(wall, glass, end, {
    v: GLASS,
    paint: 0x9a9a9a,
    leaves: 3,
    over: 0.6,
    show: "goods",
    seed: 235,
  });

  // Over them: louvres in some of the bays, plain dark boards in the others.
  for (const [l, r] of [
    [0.95, 3.72],
    [4.55, 5.62],
    [18.76, 21.06],
    [21.88, 23.66],
    [24.5, 27.56],
  ]) {
    b.use(l < 6 ? 0x5e5e5e : DARKER);
    patch(wall, [l, r], [3.46, 4.24], FACE + 0.01);
    b.use(l < 6 ? 0x7a7a7a : EDGE);
    ribs(wall, [l, r], [3.5, 4.22], 7, FACE + 0.05, FACE);
  }
}

/** Number 24's door, up two steps between scrolls that hold a pediment. */
function middleDoor(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = wall;
  const [low] = hole.y;
  const top = 3.2;

  solid(wall, { u: hole.u, y: [low, top] }, DARKER, EDGE);
  b.use(DARK);
  wall.block(hole.u, [top, top + 0.16], 0.24, 0.05);
  sashed(
    wall,
    glass,
    { u: hole.u, y: [top + 0.16, hole.y[1]] },
    { v: GLASS, paint: DARK, meet: 0, lit: 1, glow: 0x70 }
  );
  leads(
    wall,
    { u: hole.u, y: [top + 0.16, hole.y[1]] },
    { v: GLASS + 0.035, up: [0.33, 0.67], wide: 0.05 }
  );

  b.use(0x6a6a6a);

  for (let i = 0; i < 3; i++)
    wall.block(
      [15.98, 18.02],
      [DOWN, low - 0.3 + i * 0.15],
      PIER + 0.42 - i * 0.24,
      0.05
    );

  for (const u of [15.68, 18.33]) {
    b.use(EDGE);
    wall.moulding(around(u, 0.17), [
      [PIER, 3.42],
      [PIER + 0.1, 3.44],
      [PIER + 0.12, 3.8],
      [PIER + 0.4, 4.12],
      [PIER + 0.44, 4.5],
      [PIER, 4.5],
    ]);
    b.use(DARK);
    wall.block(around(u, 0.3), [4.46, 4.9], PIER + 0.44, FACE);
  }

  const [l, r] = [15.12, 18.88];
  const [apex, eave] = [5.78, 5.0];
  const middle = (l + r) / 2;
  const out = PIER + 0.62;
  b.use(DARK);
  wall.shape(
    [
      [l + 0.1, eave],
      [r - 0.1, eave],
      [middle, apex + 0.02],
    ],
    out - 0.22,
    0.2
  );
  b.use(GREY);
  ledge(wall, [l, r], [4.86, 5.06], out, 0.2);
  wall.band(
    [
      [l, eave + 0.02],
      [middle, apex],
      [r, eave + 0.02],
    ],
    0.15,
    out,
    0.2
  );
}

export const blair26: Civic = {
  id: "blair-26",
  name: "The Exchange, 20 to 28 Blair Street",
  osm: 293131763,
  site: [1749284.6, 5427145.5, 3],
  // The council's slab for the left end of the awning, which slopes in life.
  gone: [
    {
      outline: [
        [-0.04, 16.14],
        [2.24, 17.18],
        [5.14, 10.81],
        [2.87, 9.77],
      ],
      high: 3.4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = frontage(b, [0.4, 15.9], [0.4153, -0.9097], 33.55);

    upstairs(wall, glass);
    streetFloor(wall, glass);

    for (const [span, tone] of PIERS) pier(wall, span, tone);

    // The entablature over the street floor, dark under a grey cornice.
    b.use(BAND);
    ledge(wall, SPAN, [4.26, 4.54], FACE + 0.28, 0.05);
    b.use(DARK);
    bar(wall, SPAN, [4.5, 4.96], FACE + 0.1, 0.05);
    ends(wall, SPAN, [4.5, 4.96], FACE + 0.1, 0.05);
    b.use(BAND);
    ledge(wall, SPAN, [4.9, 5.2], FACE + 0.5, 0.05);

    for (const [l, r] of PILASTERS)
      for (const u of [l + 0.16, r - 0.16])
        wall.moulding(
          around(u, 0.07),
          [
            [FACE + 0.1, 4.56],
            [FACE + 0.16, 4.6],
            [FACE + 0.34, 4.92],
          ],
          true
        );

    // The metal awning over the left half, its seams, and a blank box on it.
    const slope = { from: FACE, high: 3.3, out: 1.72, low: 2.62 };
    awning(wall, [-0.02, 14.98], { ...slope, fringe: 0.14, tone: DARK });
    b.use(EDGE);

    for (let i = 1; i < 20; i++) {
      const u = i * 0.75;
      wall.face(
        [
          [u - 0.02, slope.high + 0.012, slope.from],
          [u + 0.02, slope.high + 0.012, slope.from],
          [u + 0.02, slope.low + 0.012, slope.out],
          [u - 0.02, slope.low + 0.012, slope.out],
        ],
        [0, 1.44, 0.68]
      );
    }

    b.use(0x5a5a5a);
    wall.block([10.72, 11.5], [3.42, 3.86], 1.3, FACE);
    hangingSign(wall, [24.06, 2.95], {
      from: PIER + 0.12,
      wide: 0.55,
      tall: 0.95,
      board: 0x6a6a6a,
    });

    // The numbers' boards on the pier by the middle door.
    for (const [i, tone] of [
      0x9c9c9c, 0x4a4a4a, 0x5a5a5a, 0xb0b0b0,
    ].entries()) {
      b.use(tone);
      patch(
        wall,
        [18.09, 18.56],
        [1.62 - i * 0.4, 1.94 - i * 0.4],
        PIER + 0.03
      );
    }

    return { solid: b.build(), glass: glass.build() };
  },
};

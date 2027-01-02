import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { patch } from "./interislander";
import {
  along,
  block,
  end,
  glazed,
  panels,
  rail,
  ring,
  roof,
  rows,
  SITE,
  type Spot,
  spoke,
  steel,
  truss,
  up,
  wallOf,
} from "./queensWharfParts";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// 3 Queens Wharf, a shopping centre in the 1990s and offices now: three long
// gabled roofs side by side, the middle one taller, with open trusses and
// balconies at their ends.
//
// The roofs, walls, columns, balconies and what's on top were measured off the
// council's 2022 3D model and its photos (WCC and AAM), and the roofs' detail
// off the 2025 aerial photo. The front's from photos taken on the plaza by day
// and by night: the round window, the door's dark frame and its letters were
// set out from one of them, and line up with it. The north end's from a photo
// taken on the deck of the bar next door. Everything was measured on the
// building's own axes, and heights are the survey's over the sea, less 2.6 m.
//
// Guessed: every room, the harbour side's doors and louvres, the west side's
// windows and doors, which are in shade in the survey, how the ramps under the
// west colonnade run, and the stair at the north end, which a tree hides most
// of. Its tenants' signs are left off.

const WHITE = 0xc6c6c6;
const DARK = 0x404040;
const GABLE = 0x343434;
const STEEL = 0x3e3e3e;
const SLAB = 0x3a3a3a;
const COLUMN = 0x4c4c4c;
const TIMBER = 0x9a9a9a;
const TILE = 0x7c7c7c;
const CONCRETE = 0x959595;
const PALE = 0xd0d0d0;
const LAMP = 0xd8d8d8;

const PANE: Look = { tone: 0.04, day: 0.55, night: 0.12, mesh: 0 };
const DIM: Look = { tone: 0.05, day: 0.8, night: 0.35, mesh: 0 };

/** Where every wall goes down to, under the lowest ground. */
const DOWN = -1.6;
/** The plaza, and the floor upstairs. */

const PLAZA = 0.8;
/** The walk under the colonnade, where the ground falls away. */

const WALK = 0.68;
const UPSTAIRS = 5.3;

const SOUTH = -35;
const NORTH = 33.85;
const WEST = -23.4;
const EAST = 26.6;
/** The harbour side stands further out between these. */

const BAY: Span = [-19.84, 10.2];
const BAY_EAST = 28.75;

const WEST_NAVE: Span[] = [
  [-24.41, 8.33],
  [-13.81, 12.24],
  [-3.4, 8.4],
];

const EAST_NAVE: Span[] = [
  [6.1, 7.82],
  [16.6, 11.94],
  [27.1, 7.82],
];

const HOOD: Span[] = [
  [-7.42, 12.18],
  [1.44, 15.49],
  [10.42, 12.14],
];

const westTop = along(WEST_NAVE);
const eastTop = along(EAST_NAVE);
const hoodTop = along(HOOD);

const SIDES: Span[][] = [
  [
    [-9.66, 11.18],
    [-5.09, 12.52],
  ],
  [
    [8.27, 12.52],
    [13.11, 11.17],
  ],
];

const [westSide, eastSide] = SIDES.map((line) => along(line));

/** The walls that close the slots between the middle roof and its sides. */
const SLOTS = [-5.5, 8.4] as const;

interface Kit {
  b: ModelBuilder;
  glass: PaneBuilder;
}

/** Walls by which way they face, `u` or `v` along them from the axes' middle. */
const southern = (b: ModelBuilder, v: number) => wallOf(b, [0, v], [1, v]);
const northern = (b: ModelBuilder, v: number) => wallOf(b, [0, v], [-1, v]);
const eastern = (b: ModelBuilder, u: number) => wallOf(b, [u, 0], [u, 1]);
const western = (b: ModelBuilder, u: number) => wallOf(b, [u, 0], [u, -1]);

const less = (height: (u: number) => number, down: number) => (u: number) =>
  height(u) - down;

/** Where walls that go up into a roof are cut off: between its two faces. */
const IN = 0.15;

/** How far along a gable a wall of some height meets its roof, either side. */
const meets = ([[l, p], [ridge, top], [r, q]]: readonly Span[], y: number) => [
  l + ((y + IN - p) * (ridge - l)) / (top - p),
  r - ((y + IN - q) * (r - ridge)) / (top - q),
];

/** Panels' level joints across a wall, wherever it goes between two lines. */
function joints(
  wall: Elevation,
  [l, r]: Span,
  levels: readonly number[],
  low: (u: number) => number,
  top: (u: number) => number
) {
  wall.b.use(0x8a8a8a);

  for (const y of levels) {
    let from: number | undefined;

    for (let i = 0; i <= 80; i++) {
      const u = l + ((r - l) * i) / 80;
      const inside = low(u) < y && top(u) > y + 0.03;

      if (inside) from ??= u;

      if (from !== undefined && (!inside || i === 80)) {
        patch(wall, [from, u], [y, y + 0.03], 0.012);
        from = undefined;
      }
    }
  }
}

function roofs(b: ModelBuilder) {
  const [south, north] = [-37.55, 35.06];

  // The naves' stop at the middle one's walls, but for their ends.
  roof(
    b,
    [WEST_NAVE[0], WEST_NAVE[1], [-9.66, westTop(-9.66)]],
    [SOUTH, NORTH]
  );
  roof(b, WEST_NAVE, [south, SOUTH], { glow: 0x2c2c2c });
  roof(
    b,
    [WEST_NAVE[0], WEST_NAVE[1], [-9.66, westTop(-9.66)]],
    [NORTH, north]
  );
  roof(
    b,
    [[13.11, eastTop(13.11)], EAST_NAVE[1], EAST_NAVE[2]],
    [SOUTH, NORTH]
  );
  roof(b, EAST_NAVE, [south, SOUTH], { glow: 0x2c2c2c });
  roof(b, EAST_NAVE, [NORTH, 37.01], { glow: 0x2c2c2c });
  // Out over the harbour side's bay.
  roof(b, [EAST_NAVE[2], [29.03, 7.06]], [BAY[0] - 0.12, BAY[1] + 0.12]);

  // The middle one's wider at its ends.
  const narrow: Span[] = [
    [-5.95, hoodTop(-5.95)],
    HOOD[1],
    [8.76, hoodTop(8.76)],
  ];

  roof(b, HOOD, [-41.65, SOUTH], { glow: 0x1c1c1c });
  // The hall's ceiling.
  roof(b, HOOD, [SOUTH, -25.2], { glow: 0x6c6c6c });
  roof(b, narrow, [-25.2, 24.2]);
  roof(b, HOOD, [24.2, 34.5]);

  for (const line of SIDES) roof(b, line, [SOUTH - 0.25, NORTH + 0.25]);

  // The walls in the steps between them.
  b.use(0x565656);

  for (const [u, low, high, way] of [
    [-9.6, westTop(-9.6) - 0.2, westSide(-9.6) - 0.2, -1],
    [13.05, eastTop(13.05) - 0.2, eastSide(13.05) - 0.2, 1],
    [SLOTS[0], westSide(SLOTS[0]) - 0.2, hoodTop(SLOTS[0]) - 0.1, -1],
    [SLOTS[1], eastSide(SLOTS[1]) - 0.2, hoodTop(SLOTS[1]) - 0.1, 1],
  ] as const)
    b.quad(
      up(u - way, 0, low),
      up(u, SOUTH, low),
      up(u, NORTH, low),
      up(u, NORTH, high),
      up(u, SOUTH, high)
    );

  // Glass in the side roofs, in a pale grid.
  for (const [l, r, height] of [
    [-9.3, -6, westSide],
    [8.7, 12.3, eastSide],
  ] as const) {
    const on = (u: number, v: number, off: number) => up(u, v, height(u) + off);

    const strip = ([p, q]: Span, [s, e]: Span, off: number) =>
      b.quad(
        up((p + q) / 2, (s + e) / 2, 0),
        on(p, s, off),
        on(q, s, off),
        on(q, e, off),
        on(p, e, off)
      );

    b.use(0x707070, 0x383838);
    strip([l, r], [-16.7, 17.5], 0.03);
    b.use(0xa8a8a8);

    for (let i = 0; i <= 36; i++) {
      const v = -16.7 + (34.14 * i) / 36;
      strip([l, r], [v, v + 0.07], 0.05);
    }

    for (let i = 0; i <= 3; i++) {
      const u = l + ((r - l - 0.07) * i) / 3;
      strip([u, u + 0.07], [-16.7, 17.5], 0.055);
    }
  }
}

/** What stands on the roofs. */
function plant(b: ModelBuilder) {
  const pair: Span[] = [
    [-3, -0.9],
    [3.1, 5.1],
  ];

  for (const v of [15.5, 7, -6.7, -15])
    for (const [l, r] of pair) {
      const [low, high] = [hoodTop(l), hoodTop(r)].toSorted((p, q) => p - q);
      b.use(0x7a7a7a);
      block(b, [l, r], [v - 0.85, v + 0.85], [low - 0.1, high + 0.35]);

      if (v !== 7 && v !== -15) continue;
      const u = l < 0 ? -3.75 : 6;
      b.use(0x9a9a9a);
      b.cylinder(up(u, v, hoodTop(u) - 0.4), up(u, v, hoodTop(u) + 0.65), 0.62);
      b.use(0x303030);
      b.cylinder(up(u, v, hoodTop(u) + 0.6), up(u, v, hoodTop(u) + 0.68), 0.45);
    }

  // Two hoods over the side roofs.
  for (const [u, height] of [
    [-8.5, westSide],
    [11.3, eastSide],
  ] as const) {
    b.use(0xb0b0b0);
    block(
      b,
      [u - 0.9, u + 0.9],
      [25.2, 26.9],
      [height(u) - 0.6, height(u) + 0.7]
    );
  }

  b.use(0x585858);
  block(b, [21, 22.2], [-16.95, -15.7], [9.5, 12.32]);
  b.use(0x3a3a3a);
  block(b, [21.2, 22], [-16.75, -15.9], [12.3, 12.4]);

  const flues: [number, number, (u: number) => number][] = [
    [-10.9, 7, westTop],
    [-12.3, -9.2, westTop],
    [-12.1, -17, westTop],
    [14.8, 13.4, eastTop],
    [14.8, 6.3, eastTop],
    [14.9, -18.2, eastTop],
    [13.8, -20.5, eastTop],
    [17.7, -19.4, eastTop],
    [20.3, -20.4, eastTop],
    [3.3, 28.8, hoodTop],
    [6.8, 26.1, hoodTop],
    [-8.4, 28.6, westSide],
  ];

  b.use(PALE);

  for (const [u, v, height] of flues)
    block(
      b,
      [u - 0.28, u + 0.28],
      [v - 0.28, v + 0.28],
      [height(u) - 0.2, height(u) + 0.5]
    );

  block(
    b,
    [24.5, 26.2],
    [6.1, 7.9],
    [eastTop(26.2) - 0.1, eastTop(24.5) + 0.3]
  );
  b.use(0x4a4a4a);
  block(
    b,
    [24.85, 25.85],
    [6.5, 7.5],
    [eastTop(24.5) + 0.2, eastTop(24.5) + 0.32]
  );
}

/** The trusses under the gables' ends. */
function trusses(b: ModelBuilder) {
  const spread = (middle: number, every: number, each: number) =>
    Array.from({ length: each * 2 + 1 }, (_, i) => middle + (i - each) * every);

  b.use(STEEL);
  truss(b, WEST_NAVE, -37.3, 8.95, spread(-13.81, 2.3, 3));
  truss(b, EAST_NAVE, -37.3, 8.95, spread(16.6, 2.3, 3));
  truss(b, EAST_NAVE, 36.75, 9.05, spread(16.6, 2.3, 3));
  truss(b, HOOD, -41.35, 12.45, spread(1.44, 2.3, 3));
}

/** The glass over the door, its round window and the hall behind it. */
function middle({ b, glass }: Kit) {
  const wall = southern(b, SOUTH);
  const uprights = [-3.5, -2.25, -1, 0.22, 1.44, 2.7, 3.95, 5.2, 6.48];
  const levels = [UPSTAIRS, 5.96, 6.84, 7.9, 8.9, 10.2, 11.4, 12.65];

  for (let i = 1; i < uprights.length; i++) {
    const [l, r] = [uprights[i - 1], uprights[i]];

    const [p, q] = straight(wall.place(l, -0.06), wall.place(r, -0.06), 1);

    const pane = (foot: number, head: [number, number]) =>
      glass.bay(p, q, {
        bay: i,
        off: 0,
        foot: [foot, foot],
        head,
        sill: foot,
        rise: Math.max(...head) - foot,
        lookAt: PANE,
      });

    for (const [low, high] of rows(...levels)) pane(low, [high, high]);
    pane(levels[7], [hoodTop(l) - 0.3, hoodTop(r) - 0.3]);
  }

  // Its bars, which the panes' own frames are too thin for.
  b.use(0x484848);

  for (const u of uprights.slice(1, -1))
    wall.block(
      [u - 0.035, u + 0.035],
      [UPSTAIRS, hoodTop(u) - 0.3],
      0.02,
      -0.05,
      "upright"
    );

  for (const y of levels.slice(1))
    wall.block([-3.5, 6.48], [y - 0.035, y + 0.035], 0.025, -0.05);

  b.use(0xb4b4b4);
  const hub: Span = [1.44, 8.9];
  ring(wall, hub, 3.12, 0.15, 0.06, 36);
  ring(wall, hub, 1.08, 0.12, 0.065, 20);

  for (let i = 0; i < 8; i++) {
    const [cos, sin] = [
      Math.cos((i * Math.PI) / 4),
      Math.sin((i * Math.PI) / 4),
    ];

    spoke(
      wall,
      [hub[0] + cos * 0.1, hub[1] + sin * 0.1],
      [hub[0] + cos * 3.06, hub[1] + sin * 3.06],
      0.09,
      0.055
    );
  }

  hall(b);

  // The white panels either side, over the naves' roofs too.

  const cheeks: Span[] = [
    [-6.4, -3.5],
    [6.48, 9.3],
  ];

  for (const [l, r] of cheeks) {
    b.use(WHITE);
    const wide = r - l;
    const [side, slot] = l < 0 ? [westSide, SLOTS[0]] : [eastSide, SLOTS[1]];
    const out = l < 0 ? -9.66 : 13.11;
    const nave = l < 0 ? westTop : eastTop;
    const ordered = [l, slot, r].toSorted((p, q) => p - q);

    for (let i = 1; i < ordered.length; i++) {
      const under = (ordered[i - 1] + ordered[i]) / 2;
      const beyond = l < 0 ? under < slot : under > slot;

      end(
        b,
        [ordered[i - 1], ordered[i]],
        SOUTH,
        -1,
        UPSTAIRS,
        less(beyond ? side : hoodTop, 0.15)
      );
    }

    const over: Span = l < 0 ? [out, l] : [r, out];

    end(b, over, SOUTH, -1, less(nave, 0.15), less(side, 0.15));

    const heights = [6.47, 7.64, 8.81, 9.98, 11.15, 12.32];

    joints(
      wall,
      [l, r],
      heights,
      () => UPSTAIRS,
      (u) => ((l < 0 ? u < slot : u > slot) ? side(u) : hoodTop(u)) - 0.3
    );
    joints(wall, over, heights, nave, less(side, 0.3));
    patch(wall, [l + wide / 2, l + wide / 2 + 0.03], [UPSTAIRS, 11.9], 0.012);
  }
}

/** The one tall room behind the round window. */
function hall(b: ModelBuilder) {
  const [l, r] = [SLOTS[0] + 0.1, SLOTS[1] - 0.1];
  const [front, back] = [SOUTH + 0.02, -25.3];
  const middleOf = (y: number) => up(1.44, (front + back) / 2, y);

  b.use(0x5a5a5a, 0x2c2c2c);
  b.quad(
    middleOf(0),
    up(l, front, UPSTAIRS + 0.02),
    up(r, front, UPSTAIRS + 0.02),
    up(r, back, UPSTAIRS + 0.02),
    up(l, back, UPSTAIRS + 0.02)
  );

  b.use(0x8e8e8e, 0x5c5c5c);
  end(b, [l, r], back, -1, UPSTAIRS, 8.3);
  b.use(0xaaaaaa, 0x787878);
  end(b, [l, 1.44, r], back, -1, 8.3, less(hoodTop, 0.2));

  for (const [u, way] of [
    [l, -1],
    [r, 1],
  ])
    b.quad(
      up(u + way, -30, 8),
      up(u, front, UPSTAIRS),
      up(u, back, UPSTAIRS),
      up(u, back, hoodTop(u) - 0.2),
      up(u, front, hoodTop(u) - 0.2)
    );

  // A floor of offices across the back, with its lamps.
  b.use(0x8a8a8a, 0x505050);
  block(b, [l, r], [-31, back], [8.25, 8.6]);
  b.use(LAMP, 0xffffff);

  for (const v of [-30, -27.6])
    for (let u = -4; u < 7; u += 2.4)
      block(b, [u, u + 1.2], [v, v + 0.5], [8.19, 8.24]);

  // The roof's own truss, just behind the glass.
  const line: Span[] = [
    [l + 0.1, hoodTop(l + 0.1)],
    [1.44, hoodTop(1.44)],
    [r - 0.1, hoodTop(r - 0.1)],
  ];

  b.use(STEEL);
  truss(b, line, -34.6, 11.1, [-2.6, -0.6, 1.44, 3.5, 5.5]);

  // The pale frames that stand in it.
  b.use(0xb4b4b4, 0x707070);

  for (const v of [-33, -28.5]) {
    const frame: Span[] = [
      [-4.9, 9.6],
      [1.44, 12.1],
      [7.8, 9.6],
    ];

    for (let i = 1; i < frame.length; i++)
      steel(
        b,
        up(frame[i - 1][0], v, frame[i - 1][1]),
        up(frame[i][0], v, frame[i][1]),
        0.09
      );
    steel(b, up(-4.9, v, 9.6), up(7.8, v, 9.6), 0.07);

    for (const u of [-4.9, 7.8])
      steel(b, up(u, v, UPSTAIRS), up(u, v, 9.6), 0.09);
  }

  b.use(0x3c3c3c, 0x181818);

  for (const [u, v] of [
    [-3, -33],
    [0.2, -32.6],
    [3.9, -33.2],
  ])
    block(b, [u, u + 1.7], [v, v + 0.8], [UPSTAIRS, UPSTAIRS + 0.75]);
}

/** The dark frame round the door, and the building's name on it. */
function portal({ b, glass }: Kit) {
  const wall = southern(b, SOUTH);
  const front = southern(b, -35.9);

  glazed(front, glass, {
    u: [-2.16, 5.2],
    y: rows(PLAZA, 3.65, 5.06),
    across: 6,
    deep: 4.8,
    top: 5.28,
    lit: 1,
    seed: 754,
    frame: 0x2e2e2e,
    doors: [
      [0.29, 1.52, PLAZA, 3.65],
      [1.52, 2.75, PLAZA, 3.65],
    ],
  });
  b.use(0x303030);

  for (const u of [-2.88, 5.2])
    wall.block([u, u + 0.72], [DOWN, 5.06], 1.25, 0, "upright");
  wall.block([-2.88, 5.92], [5.06, 5.58], 1.25);
  front.block([-2.16, 5.2], [DOWN, PLAZA], 0.03, -0.1);

  // Lit along the jambs.
  b.use(LAMP, 0xffffff);

  for (const u of [-2.11, 5.11])
    front.block([u, u + 0.05], [0.9, 4.9], 0.16, 0.12, "upright");

  b.use(0xdcdcdc, 0x909090);
  wall.letters("3 Queens Wharf", [-1.08, 5.2, 1.26], 0.24, {
    weight: 0.13,
    flat: true,
  });
}

/** The south end: shops under balconies. */
function south({ b, glass }: Kit) {
  const wall = southern(b, SOUTH);
  const door = (u: Span, top = 4.35): Opening => ({ u, y: [PLAZA, top] });

  // Downstairs, white round big panes.
  const shops: [Span, number, number, number][] = [
    [[-22.3, -14.6], 5, 4.35, 0x6a6a6a],
    [[-14, -6.3], 5, 4.35, 0x6a6a6a],
    [[-3.78, -3.14], 1, 5, 0x3a3a3a],
    [[6.04, 6.66], 1, 5, 0x3a3a3a],
    [[9, 12.5], 2, 4.3, 0xbcbcbc],
    [[13.3, 18.9], 5, 3.75, 0x868686],
    [[19.5, 25.1], 5, 3.75, 0x868686],
  ];

  const low: Span = [DOWN, 4.86];

  panels(
    wall,
    [WEST, -2.85],
    low,
    shops.slice(0, 3).map(([u, , top]) => door(u, Math.min(top, 4.8)))
  );
  panels(
    wall,
    [5.9, EAST],
    low,
    shops.slice(3).map(([u, , top]) => door(u, Math.min(top, 4.8)))
  );

  shops.forEach(([u, across, head, frame], i) => {
    const top = Math.min(head, 4.8);

    glazed(wall, glass, {
      u,
      y: across === 1 ? [[PLAZA, top]] : rows(PLAZA, top - 0.95, top),
      across,
      deep: across === 1 ? 0.9 : 4.8,
      lit: 0.9,
      seed: 31 + i * 17,
      frame,
      doors:
        across === 5
          ? [
              [
                u[0] + ((u[1] - u[0]) * 2) / 5,
                u[0] + ((u[1] - u[0]) * 3) / 5,
                PLAZA,
                top - 0.95,
              ],
            ]
          : [],
    });
  });

  // Upstairs, more glass behind the balconies, dark over it.
  const upper = rows(UPSTAIRS, 7.72, 8.22, 8.7);

  const floors: [Span, number, number][] = [
    [[-21.9, -6.4], 8, 5],
    [[9.3, 24.3], 8, 9],
  ];

  for (const [u, across, seed] of floors)
    glazed(wall, glass, {
      u,
      y: upper,
      across,
      deep: 4.8,
      top: 8.87,
      lit: 0.6,
      seed,
    });

  for (const [l, r, line, nave] of [
    [WEST, -6.4, WEST_NAVE, westTop],
    [9.3, EAST, EAST_NAVE, eastTop],
  ] as const) {
    const [from, to] = meets(line, 8.7);
    const ridge = line[1][0];

    const us = [Math.max(l, from), ridge, Math.min(r, to)];

    b.use(GABLE);
    end(b, us, SOUTH, -1, 8.7, less(nave, IN));

    // The outer corner's white, up to the eaves.
    const corner = l === WEST ? [l, from, -21.9] : [24.3, to, r];
    const top = (u: number) => Math.min(8.7, nave(u) - IN);

    b.use(WHITE);
    end(b, corner, SOUTH, -1, UPSTAIRS, top);
    joints(wall, [corner[0], corner[2]], [6.47, 7.64], () => UPSTAIRS, top);

    // Bars, where it's dark glass.
    b.use(0x4e4e4e);

    for (let u = us[0] + 2.1; u < us[2] - 1; u += 2.1)
      if (nave(u) - 0.35 > 9)
        patch(wall, [u, u + 0.06], [8.7, nave(u) - 0.33], 0.015);
  }

  balconies(b, [
    [-24.3, -3.8],
    [6.7, 28.2],
  ]);

  // Posts at the balconies' edge: some go on up to the roof.
  b.use(STEEL);

  for (const [u, top] of [
    [-22.9, westTop(-22.9) - 0.3],
    [-19.2, 4.9],
    [-15, 4.9],
    [-10.5, 4.9],
    [-5.9, westTop(-5.9) - 0.3],
    [8.8, eastTop(8.8) - 0.3],
    [13.3, 4.9],
    [17.6, 4.9],
    [21.9, 4.9],
    [25.6, eastTop(25.6) - 0.3],
  ]) {
    b.use(STEEL);
    b.sides = 6;
    b.cylinder(up(u, -36.75, 1.3), up(u, -36.75, top), 0.11);
    b.sides = 8;
    b.use(COLUMN);
    block(b, [u - 0.32, u + 0.32], [-37.07, -36.43], [DOWN, 1.35]);
  }

  for (const u of [-5.3, 8.25]) column(b, [u, -41.2], 7.6, hoodTop(u) - 0.3);
}

function balconies(b: ModelBuilder, all: readonly Span[]) {
  for (const [l, r] of all) {
    b.use(SLAB);
    block(b, [l, r], [-37.05, SOUTH], [4.86, UPSTAIRS]);
    rail(b, [l, -37], [r, -37], UPSTAIRS);

    const [west, east] = [l + 0.04, r - 0.04];

    rail(b, [west, SOUTH], [west, -37], UPSTAIRS);
    rail(b, [east, -37], [east, SOUTH], UPSTAIRS);

    b.use(LAMP, 0xffffff);

    for (let u = l + 1.6; u < r - 1; u += 3.1)
      block(b, [u, u + 0.22], [-36.1, -35.88], [4.8, 4.87]);
  }
}

/** A fat square column that tapers to a flared head, and a post on it. */
function column(b: ModelBuilder, [u, v]: Spot, neck: number, top?: number) {
  const ring = (half: number, y: number) => [
    up(u - half, v - half, y),
    up(u + half, v - half, y),
    up(u + half, v + half, y),
    up(u - half, v + half, y),
  ];

  const k = top ? 1 : 0.8;
  b.use(COLUMN);
  b.loft([ring(0.64 * k, DOWN), ring(0.47 * k, neck)]);
  b.loft([
    ring(0.47 * k, neck),
    ring(0.82 * k, neck + 0.5),
    ring(0.82 * k, neck + 0.75),
  ]);

  if (!top) return;
  const foot = neck + 0.7;
  const inward = u < 1.44 ? 1 : -1;

  b.use(STEEL);
  b.cylinder(up(u, v, foot), up(u, v, top), 0.17);

  for (const [du, dv] of [
    [inward * 2.9, 0],
    [0, 3.4],
    [-inward * 1.6, 0],
  ])
    steel(b, up(u, v, foot), up(u + du, v + dv, hoodTop(u + du) - 0.35), 0.08);
}

/** The side on the harbour, a dark wall with its glass high up. */
function harbour({ b, glass }: Kit) {
  const wall = eastern(b, EAST);
  const bay = eastern(b, BAY_EAST);

  const dark = (u: Span, y: Span, on = wall) => {
    b.use(DARK);
    patch(on, u, y, 0);
  };

  const white = (us: readonly number[], y: Span, on = wall) => {
    b.use(WHITE);

    for (const v of us)
      on.block([v - 0.18, v + 0.18], y, 0.06, -0.06, "upright");
  };

  // South of the bay.
  const under = eastTop(EAST) - 0.2;
  b.use(DARK);
  wall.skin([SOUTH, BAY[0]], [DOWN, under], 0, [
    { u: [-34.7, -23], y: [3.5, 5] },
    { u: [-34.7, -23], y: [6.2, 7.5] },
  ]);

  const bays: [Span, number, number, number][] = [
    [[-34.7, -28.9], 4, 1.3, 61],
    [[-28.9, -23], 4, 4.7, 67],
  ];

  for (const [u, across, deep, seed] of bays)
    glazed(wall, glass, {
      u,
      y: [
        [3.5, 5],
        [6.2, 7.5],
      ],
      across,
      deep,
      foot: 2.9,
      top: 7.72,
      lit: 0.5,
      seed,
    });
  white([-33.5, -25.2], [6.2, 7.5]);
  white([-33.5, -25.2], [3.5, 5]);
  panels(eastern(b, EAST + 0.03), [-22.9, -20.2], [6.2, 7.5], [], {
    wide: 1.4,
  });
  b.use(0x4c4c4c);
  wall.block([SOUTH, BAY[0]], [2.4, 3.3], 0.1);
  b.use(TIMBER);
  block(b, [EAST, 28.28], [-34.98, BAY[0]], [5.14, 6.12]);

  // The bay.
  const top = eastTop(27.1) - (BAY_EAST - 27.1) * 0.393 - 0.2;

  const rowsOf: Span[] = [
    [3.95, 5.05],
    [5.65, 6.6],
  ];

  b.use(DARK);

  for (const v of BAY) {
    const way = v < 0 ? -1 : 1;

    b.quad(
      up(27.7, v - way, 2),
      up(EAST - 0.1, v, DOWN),
      up(BAY_EAST, v, DOWN),
      up(BAY_EAST, v, top),
      up(EAST - 0.1, v, under)
    );
  }

  bay.skin([BAY[0], 1.4], [DOWN, 3.7], 0, []);
  bay.skin([1.4, BAY[1]], [DOWN, 1.7], 0, []);
  b.use(DARK);
  patch(bay, [BAY[0], -16.7], [3.7, top], 0);
  b.use(WHITE);
  bay.skin([-16.7, 1.4], [3.7, top], 0, [
    { u: [-16.5, 1.2], y: rowsOf[0] },
    { u: [-16.5, 1.2], y: rowsOf[1] },
  ]);
  panels(
    bay,
    [1.4, BAY[1]],
    [1.7, top],
    [
      { u: [1.6, 7.5], y: rowsOf[1] },
      { u: [7.8, 10], y: [2.1, 5.3] },
    ]
  );

  glazed(bay, glass, {
    u: [-16.5, 1.2],
    y: rowsOf,
    across: 12,
    deep: 4.7,
    foot: 3.2,
    top: 6.85,
    lit: 0.6,
    seed: 71,
  });
  glazed(bay, glass, {
    u: [1.6, 7.5],
    y: [rowsOf[1]],
    across: 4,
    deep: 4,
    foot: 4.6,
    top: 6.85,
    lit: 0.5,
    seed: 73,
  });
  glazed(bay, glass, {
    u: [7.8, 10],
    y: rows(2.1, 3.7, 5.3),
    across: 2,
    deep: 3,
    lit: 0.7,
    seed: 79,
  });
  white([-8.9, -0.3], [3.95, top], bay);

  // Doors and louvres in the dark below.
  const vents: [Span, Elevation, Span][] = [
    [[-32, -29.6], wall, [-0.8, 1.6]],
    [[-26, -23.6], wall, [-0.8, 1.6]],
    [[-14, -11.2], bay, [-0.8, 1.7]],
    [[-5, -2.2], bay, [-0.8, 1.7]],
    [[3.6, 5], bay, [-0.8, 1.4]],
  ];

  for (const [u, on, y] of vents) {
    b.use(0x565656);
    on.block(u, y, 0.05);
    b.use(0x343434);

    for (let low = y[0] + 0.3; low < y[1] - 0.2; low += 0.3)
      patch(on, [u[0] + 0.12, u[1] - 0.12], [low, low + 0.1], 0.065);
  }

  b.use(LAMP, 0xffffff);

  for (let v = -33.8; v < BAY[0] - 0.6; v += 3.3)
    wall.block([v, v + 0.2], [2, 2.14], 0.16);

  for (let v = BAY[0] + 1.6; v < 9; v += 3.3)
    bay.block([v, v + 0.2], [2, 2.14], 0.16);

  tower(b);
  terrace({ b, glass });
  dark([13, 13.25], [DOWN, under]);
}

/** The lift's tower, which goes up through the eaves. */
function tower(b: ModelBuilder) {
  b.use(WHITE);
  block(b, [25.16, 28.3], [10.2, 13], [DOWN, 10.5]);
  b.use(0x8a8a8a);

  for (const wall of [eastern(b, 28.3)])
    for (let y = 1.2; y < 10; y += 1.17)
      patch(wall, [10.2, 13], [y, y + 0.03], 0.012);

  for (const wall of [northern(b, 13), southern(b, 10.2)])
    for (let y = 1.2; y < 10; y += 1.17) {
      const span: Span =
        wall.at([1, 0, 0])[0] > wall.at([0, 0, 0])[0]
          ? [25.16, 28.3]
          : [-28.3, -25.16];

      patch(wall, span, [y, y + 0.03], 0.012);
    }

  patch(eastern(b, 28.3), [11.6, 11.63], [DOWN, 10.5], 0.012);
  b.use(0xdadada);

  const rim: [Span, Span][] = [
    [
      [24.89, 25.3],
      [9.94, 13.29],
    ],
    [
      [27.94, 28.35],
      [9.94, 13.29],
    ],
    [
      [25.3, 27.94],
      [9.94, 10.35],
    ],
    [
      [25.3, 27.94],
      [12.88, 13.29],
    ],
  ];

  for (const [u, v] of rim) block(b, u, v, [10.5, 10.85]);
  b.use(0x5c5c5c);
  block(b, [25.3, 27.94], [10.35, 12.88], [10.45, 10.6]);
}

/** North of the lift: a long trough of a balcony over a tiled terrace. */
function terrace({ b, glass }: Kit) {
  const wall = eastern(b, EAST);
  const under = eastTop(EAST) - 0.2;

  b.use(DARK);
  wall.skin([13.25, NORTH], [DOWN, under], 0, [
    { u: [16.3, 33], y: [6.2, 7.5] },
    { u: [16.6, 32.6], y: [0.95, 4] },
  ]);

  const bays: [Span, number, number, number][] = [
    [[16.3, 27.6], 8, 4, 83],
    [[27.6, 33], 4, 1.5, 89],
  ];

  for (const [u, across, deep, seed] of bays)
    glazed(wall, glass, {
      u,
      y: [[6.2, 7.5]],
      across,
      deep,
      foot: 5.3,
      top: 7.72,
      lit: 0.5,
      seed,
    });
  glazed(wall, glass, {
    u: [16.6, 32.6],
    y: rows(0.95, 3.1, 4),
    across: 10,
    deep: 1,
    lit: 0.5,
    seed: 97,
  });
  b.use(WHITE);

  for (const v of [16.2, 24.6, 32.9])
    wall.block([v - 0.18, v + 0.18], [6.2, 7.5], 0.06, -0.06, "upright");
  panels(eastern(b, EAST + 0.03), [13.25, 16], [5.6, 7.55], [], { wide: 1.4 });

  // The trough.
  const [near, far] = [15.44, 36.3];
  b.use(TIMBER);
  block(b, [EAST, 29.1], [near, far], [4.98, 5.13]);
  block(b, [28.9, 29.1], [near, far], [5.1, 5.98]);

  for (const v of [near, far - 0.2])
    block(b, [EAST, 28.9], [v, v + 0.2], [5.1, 5.98]);
  b.use(STEEL);

  for (const u of [EAST + 0.1, 28.7])
    steel(b, up(EAST + 0.1, NORTH - 0.1, 2.9), up(u, far - 0.3, 5), 0.07);

  // The terrace, its parapet, and steps down at either end.
  b.use(TILE);
  block(b, [EAST - 0.4, 29.63], [12.75, 37], [DOWN, 0.86]);
  block(b, [7.3, EAST - 0.4], [NORTH, 37], [DOWN, 0.86]);
  b.use(TIMBER);
  block(b, [29.63, 29.85], [10.8, 33.56], [DOWN, 1.9]);
  b.use(TILE);

  for (let i = 0; i < 5; i++) {
    const y = 0.86 - 0.29 * (i + 1);

    block(b, [24.5, 29.63], [37 + i * 0.35, 37.35 + i * 0.35], [DOWN, y]);
    block(b, [28.35, 29.63], [12.4 - i * 0.35, 12.75 - i * 0.35], [DOWN, y]);
  }
}

/** The north end: a balcony like the front's, and a stair down from it. */
function north({ b, glass }: Kit) {
  const wall = northern(b, NORTH);

  // Of the east nave, as `-u` along.
  b.use(DARK);
  wall.skin([-EAST, -6.1], [DOWN, UPSTAIRS + 0.3], 0, [
    { u: [-25.4, -12.9], y: [0.95, 4.4] },
    { u: [-12, -8.6], y: [0.95, 4.4] },
  ]);
  glazed(wall, glass, {
    u: [-25.4, -12.9],
    y: rows(0.95, 3.2, 4.4),
    across: 8,
    deep: 4.7,
    lit: 0.5,
    seed: 101,
  });
  glazed(wall, glass, {
    u: [-12, -8.6],
    y: rows(0.95, 3.2, 4.4),
    across: 2,
    deep: 4.7,
    lit: 0.5,
    seed: 103,
  });
  b.use(WHITE);
  wall.block([-12.7, -12.2], [0.86, 5.2], 0.25);

  glazed(wall, glass, {
    u: [-24.3, -8.8],
    y: rows(5.6, 6.9, 7.8, 8.6),
    across: 9,
    deep: 4.8,
    top: 8.85,
    lit: 0.5,
    seed: 107,
    frame: 0x9a9a9a,
  });

  const [from, to] = meets(EAST_NAVE, 8.6);
  const under = (u: number) => Math.min(8.6, eastTop(u) - IN);

  b.use(DARK);
  end(b, [24.3, to, EAST], NORTH, 1, 5.6, under);
  b.use(WHITE);
  end(b, [6.1, from, 8.8], NORTH, 1, 5.6, under);
  joints(
    wall,
    [-8.8, -6.1],
    [6.77, 7.94],
    () => 5.6,
    (a) => under(-a)
  );
  b.use(GABLE);
  end(b, [from, 16.6, to], NORTH, 1, 8.6, less(eastTop, IN));

  b.use(SLAB);
  block(b, [6.1, 26.55], [NORTH, 36.95], [UPSTAIRS, 5.6]);
  rail(b, [26.5, 36.9], [7.4, 36.9], 5.6);

  for (const u of [24.9, 7.9]) column(b, [u, 36.35], 7.35);

  for (const u of [20.5, 16.5, 12.5]) {
    b.use(STEEL);
    b.cylinder(up(u, 36.6, 1.5), up(u, 36.6, UPSTAIRS), 0.09);
    b.use(CONCRETE);
    block(b, [u - 0.25, u + 0.25], [36.35, 36.85], [0.8, 1.75]);
  }

  b.use(CONCRETE);
  block(b, [7.5, 24.45], [37, 37.95], [DOWN, 0.25]);
  b.use(0x626262);
  block(b, [7.7, 24.25], [37.1, 37.85], [0.2, 0.7]);

  // The middle roof's end: white, with dark glass under its ridge.
  const sill = 13.35;
  const edge = less(hoodTop, IN);
  const [left, right] = meets(HOOD, sill);

  b.use(WHITE);
  end(b, [-9.66, SLOTS[0]], NORTH, 1, 7, less(westSide, IN));
  end(b, [SLOTS[0], left, right, SLOTS[1]], NORTH, 1, 9, (u) =>
    Math.min(edge(u), sill)
  );
  end(b, [SLOTS[0], 6.1], NORTH, 1, 7, 9);
  end(b, [6.1, SLOTS[1]], NORTH, 1, less(eastTop, IN), 9);
  end(b, [SLOTS[1], 13.11], NORTH, 1, less(eastTop, IN), less(eastSide, IN));
  end(b, [1.24, 6.1], NORTH, 1, DOWN, 7);
  b.use(GABLE);
  end(b, [left, 1.44, right], NORTH, 1, sill, edge);
  b.use(0x5c5c5c);

  for (let u = left + 1.5; u < right - 1; u += 1.33)
    patch(wall, [-u, 0.06 - u], [sill, edge(u) - IN], 0.015);

  const lines = [
    0.6, 1.77, 2.94, 4.11, 5.28, 6.45, 7.62, 8.79, 9.96, 11.13, 12.3,
  ];

  joints(
    wall,
    [-13.1, 9.66],
    lines.slice(6),
    (a) => Math.max(-a > 6.1 ? eastTop(-a) : 7, -a < -4 ? westTop(-a) : 7),
    (a) =>
      (-a < SLOTS[0]
        ? westSide(-a)
        : -a > SLOTS[1]
          ? eastSide(-a)
          : Math.min(hoodTop(-a), sill)) - 0.3
  );
  joints(
    wall,
    [-6.1, -1.24],
    lines.slice(0, 6),
    () => 0,
    () => 7
  );

  stair(b);

  // Of the west nave, white where the gable isn't dark. Cars go in under it.
  const way: Opening = { u: [14.5, 22], y: [DOWN, 1.5] };
  const [west, east] = [meets(WEST_NAVE, 9.7)[0], -9.66];

  b.use(WHITE);
  wall.skin([12.39, -WEST], [DOWN, 7], 0, [way], -1.5);
  end(b, [WEST, west, east], NORTH, 1, 7, (u) =>
    Math.min(9.7, westTop(u) - IN)
  );
  b.use(GABLE);
  end(b, [west, -13.81, east], NORTH, 1, 9.7, less(westTop, IN));
  b.use(0x1c1c1c);
  patch(wall, [14.5, 22], [DOWN, 1.5], -1.5);
  joints(
    wall,
    [12.39, -WEST],
    [2.67, 3.84, 5.01, 6.18, 7.35, 8.52],
    () => 0,
    (a) => westTop(-a) - 0.3
  );
}

function stair(b: ModelBuilder) {
  // Down west from the balcony, then north beside the service block.
  const turn = 2.6;

  const flight = (from: Spot, to: Spot, high: number, low: number) => {
    const n = 12;
    const [du, dv] = [(to[0] - from[0]) / n, (to[1] - from[1]) / n];

    b.use(CONCRETE);

    for (let i = 0; i < n; i++) {
      const [u, v] = [from[0] + du * i, from[1] + dv * i];
      const y = high - ((high - low) * (i + 1)) / (n + 1);

      const size: [Span, Span] = du
        ? [
            [u + du, u],
            [v, v + 1.4],
          ]
        : [
            [u, u + 1.3],
            [v, v + dv],
          ];

      block(b, ...size, [y - 0.42, y]);
    }

    b.use(0xc8c8c8);

    for (const side of [0.04, du ? 1.36 : 1.26]) {
      const edge = (t: number, y: number) =>
        up(
          from[0] + du * n * t + (du ? 0 : side),
          from[1] + dv * n * t + (du ? side : 0),
          high + (low - high) * t + y
        );

      for (const y of [0.5, 1]) steel(b, edge(0, y), edge(1, y), 0.03);

      for (let i = 0; i <= 3; i++)
        steel(b, edge(i / 3, -0.3), edge(i / 3, 1), 0.03);
    }
  };

  flight([6.1, 35.2], [turn, 35.2], 5.6, turn);
  b.use(CONCRETE);
  block(b, [1.3, turn], [35.2, 36.6], [DOWN, turn]);
  flight([1.3, 36.6], [1.3, 41], turn, -0.85);
}

/** The low block behind, for deliveries, with its plant on top. */
function services({ b }: Kit, glass: PaneBuilder) {
  const [l, r] = [-12.39, 1.24];
  const far = 44.87;
  const [sill, head] = [5.8, 7.35];

  const sides: [Elevation, Span, boolean[]][] = [
    [northern(b, far), [-r, -l], [true, false, true, true, false, true, true]],
    [eastern(b, r), [NORTH, far], [true, false, true, true, true]],
    [western(b, l), [-far, -NORTH], [true, true, false, true, true]],
  ];

  for (const [wall, [p, q], bays] of sides) {
    b.use(0x484848);
    patch(wall, [p, q], [DOWN, sill], 0);
    b.use(WHITE);
    patch(wall, [p, q], [head, 7.7], 0);
    const wide = (q - p) / bays.length;

    bays.forEach((isGlass, i) => {
      const u: Span = [p + wide * i, p + wide * (i + 1)];

      if (isGlass)
        wall.glaze(
          glass,
          { u, y: [sill, head] },
          { v: 0.02, across: 2, look: DIM, lit: 0.4, seed: i * 7 + p }
        );
      else {
        b.use(WHITE);
        patch(wall, u, [sill, head], 0);
      }

      b.use(0x5c5c5c);
      wall.block([u[0] - 0.04, u[0] + 0.04], [sill, head], 0.05, 0, "upright");
    });
    wall.block([p, q], [sill - 0.08, sill], 0.06);
  }

  // Its doors.
  const wall = northern(b, far);
  const top = 4.5;

  const doors: [Span, number][] = [
    [[-0.95, 2.1], 0xb0b0b0],
    [[2.4, 5.3], 0x9c9c9c],
    [[5.8, 6.9], 0xa4a4a4],
    [[7.4, 12], 0xa8a8a8],
  ];

  for (const [u, tone] of doors) {
    b.use(tone);
    wall.block(u, [-1.2, top], 0.04);
  }

  b.use(0x6e6e6e);

  for (let y = -0.6; y < top; y += 0.35)
    patch(wall, [2.45, 5.25], [y, y + 0.05], 0.055);

  for (const u of [0.55, 8.9, 9.7, 10.5])
    patch(wall, [u, u + 0.03], [-1.2, u > 1 ? 2.2 : top], 0.055);
  patch(wall, [7.4, 12], [2.2, 2.25], 0.055);
  b.use(0x3a3a3a);
  patch(wall, [5.8, 6.9], [1.5, 1.75], 0.055);

  b.use(PALE);
  block(b, [-13.55, 2.39], [NORTH + 0.05, 46.02], [7.65, 7.91]);

  // A well of fans, behind a kerb.
  const kerb: [Span, Span][] = [
    [
      [-12, -3],
      [41, 41.2],
    ],
    [
      [-12, -3],
      [44.8, 45],
    ],
    [
      [-12, -11.8],
      [41.2, 44.8],
    ],
    [
      [-3.2, -3],
      [41.2, 44.8],
    ],
  ];

  for (const [u, v] of kerb) block(b, u, v, [7.88, 8.15]);
  b.use(0x4e4e4e);
  block(b, [-11.8, -3.2], [41.2, 44.8], [7.85, 7.95]);
  b.use(0xa6a6a6);
  block(b, [-11.4, -7.4], [41.5, 44.3], [7.9, 8.5]);
  b.use(0x2c2c2c);

  for (const u of [-10.7, -9.4, -8.1])
    for (const v of [42.2, 43.6])
      b.cylinder(up(u, v, 8.45), up(u, v, 8.56), 0.56);

  // The open frame of steel that stands against the middle roof.
  const corners: Spot[] = [
    [-5.3, 34.95],
    [-2.75, 34.95],
    [-2.75, 35.85],
    [-5.3, 35.85],
  ];

  b.use(STEEL);
  corners.forEach(([u, v], i) => {
    const [p, q] = corners[(i + 1) % 4];
    steel(b, up(u, v, 7.9), up(u, v, 16.1), 0.09);

    for (let k = 1; k <= 5; k++)
      steel(b, up(u, v, 7.9 + k * 1.5), up(p, q, 7.9 + k * 1.5), 0.05);

    if (i % 2 === 0)
      for (let k = 0; k < 5; k += 2)
        steel(b, up(u, v, 7.9 + k * 1.5), up(p, q, 9.4 + k * 1.5), 0.04);
  });

  const lid = (out: number, y: number) =>
    corners.map(([u, v], i) =>
      up(u + (i % 3 ? out : -out), v + (i > 1 ? out : -out), y)
    );

  b.use(0x8a8a8a);
  b.loft([lid(0.08, 16.05), lid(0.5, 16.45), lid(0.5, 16.58)]);
}

/** The side on the town: a colonnade under a lower roof. */
function town({ b, glass }: Kit) {
  const wall = western(b, WEST);
  const top = westTop(WEST) - 0.2;

  const roofOf = along([
    [-28.12, 3.66],
    [-23.35, 4.47],
  ]);

  const lights = [29, 20.5, 12, 4, -4.5, -13, -21.5, -29.5];

  b.use(DARK);
  patch(wall, [-NORTH, -SOUTH], [DOWN, top], 0);
  b.use(0x565656);
  wall.block([-NORTH, -SOUTH], [7.72, 7.8], 0.06);

  for (const v of lights) {
    const [wide, across] = v === 12 ? [4.1, 4] : [2.1, 2];
    const u: Span = [-v - wide / 2, -v + wide / 2];

    const windows: Span[] = [
      [4.95, 5.85],
      [2.55, 3.55],
    ];

    for (const y of windows) {
      wall.glaze(
        glass,
        { u, y },
        { v: 0.07, across, look: DIM, lit: 0.5, seed: v * 3 + y[0] * 11 }
      );
      wall.b.use(0x8a8a8a);
      wall.block([u[0] - 0.06, u[1] + 0.06], [y[0] - 0.08, y[0]], 0.1);
      wall.block([u[0] - 0.06, u[1] + 0.06], [y[1], y[1] + 0.06], 0.1);
    }

    // And a strip of glass under the eaves, in lengths.
    wall.glaze(
      glass,
      { u: [-v - 3.3, -v + 1.2], y: [6.95, 7.6] },
      { v: 0.07, across: 4, look: DIM, lit: 0.5, seed: v * 5 + 2 }
    );
  }

  // Doors on to the walk.
  const ways: [Span, number][] = [
    [[-26.6, -24.9], WALK + 2.4],
    [[13.2, 15], 3.9],
    [[30.9, 33.9], 3.2],
  ];

  for (const [u, high] of ways) {
    const foot = high - 2.4;

    wall.glaze(
      glass,
      { u, y: [foot, high] },
      { v: 0.07, across: 2, look: DIM, lit: 1, seed: u[0] }
    );
    b.use(0x8a8a8a);
    wall.surround({ u, y: [foot, high] }, 0.08, 0.1);
  }

  const [north, south]: Span = [34.5, -36];
  roof(
    b,
    [
      [-28.12, roofOf(-28.12)],
      [WEST, roofOf(WEST)],
    ],
    [south, north],
    { deep: 0.18 }
  );

  for (const v of lights) {
    const half = v === 12 ? 2 : 1.1;
    const on = (u: number, w: number, y: number) => up(u, w, roofOf(u) + y);

    for (const [l, r, near, far, off, tone, glow] of [
      [-26.75, -24.55, v - half, v + half, 0.05, 0x8c8c8c, 0],
      [
        -26.65,
        -24.65,
        v - half + 0.1,
        v + half - 0.1,
        0.07,
        0x666666,
        0x303030,
      ],
    ]) {
      b.use(tone, glow * 1);
      b.quad(
        up(l, v, 0),
        on(l, near, off),
        on(r, near, off),
        on(r, far, off),
        on(l, far, off)
      );
    }
  }

  // What it stands on, and the posts.
  b.use(TILE);
  block(b, [-28.5, WEST], [17, north], [DOWN, WALK]);

  // Steps down off it, and a rail where the drop's deeper.
  for (const i of [1, 2])
    block(b, [-28.5 - i * 0.35, -28.5], [19.4, 21.6], [DOWN, WALK - 0.16 * i]);

  rail(b, [-28.42, north - 0.3], [-28.42, 22], WALK);

  for (let i = 0; i < 9; i++) {
    const v = 32.7 - i * 8.3125;
    b.use(0x4a4a4a);
    block(b, [-28.35, -27.65], [v - 0.35, v + 0.35], [DOWN, 1.55]);
    b.use(0xb8b8b8);
    block(b, [-28.4, -27.6], [v - 0.4, v + 0.4], [1.55, 1.7]);
    b.use(STEEL);
    b.cylinder(up(-28, v, 1.6), up(-28, v, roofOf(-28) - 0.15), 0.11);
    steel(b, up(-28, v, 2.6), up(-26.8, v, roofOf(-26.8) - 0.2), 0.05);

    if (!i) continue;
    b.use(LAMP, 0xffffff);
    block(b, [-25.9, -25.65], [v + 3.9, v + 4.15], [3.8, 3.92]);
  }

  // Its north end is closed.
  b.use(0x8a8a8a);
  const ends = northern(b, north - 0.1);
  end(b, [-28.1, WEST], north - 0.1, 1, DOWN, less(roofOf, 0.1));
  end(b, [-28.1, WEST], north - 0.25, -1, WALK, less(roofOf, 0.1));
  b.use(0x707070);

  for (let y = 0.2; y < 3.4; y += 0.5)
    patch(ends, [-WEST, 28.1], [y, y + 0.05], 0.012);

  // The ramps, one on from the other, and steps down off the end.
  const ramp: [number, number][] = [
    [16, WALK],
    [-12, 1.35],
    [-14, 1.35],
    [-28, 1.7],
  ];

  const [l, r] = [-26.3, -24.3];

  for (let i = 1; i < ramp.length; i++) {
    const [[v, y], [w, z]] = [ramp[i - 1], ramp[i]];
    b.use(CONCRETE);
    b.loft([
      [
        up(l, v, WALK - 0.1),
        up(r, v, WALK - 0.1),
        up(r, v, y + 0.01),
        up(l, v, y + 0.01),
      ],
      [
        up(l, w, WALK - 0.1),
        up(r, w, WALK - 0.1),
        up(r, w, z + 0.01),
        up(l, w, z + 0.01),
      ],
    ]);
    b.use(0xc4c4c4);

    for (const u of [l + 0.05, r - 0.05]) {
      for (const over of [0.55, 1])
        steel(b, up(u, v, y + over), up(u, w, z + over), 0.03);
      const posts = Math.max(1, Math.round((v - w) / 2.4));

      for (let k = 0; k < posts; k++) {
        const t = k / posts;
        const [s, e] = [v + (w - v) * t, y + (z - y) * t];
        steel(b, up(u, s, e), up(u, s, e + 1), 0.03);
      }
    }
  }

  b.use(CONCRETE);

  for (let i = 0; i < 6; i++)
    block(
      b,
      [l, r],
      [-28.3 - i * 0.32, -27.98 - i * 0.32],
      [WALK - 0.1, 1.7 - (i + 1) * 0.155]
    );
}

export const queensWharfOffice: Civic = {
  id: "queensWharfOffice",
  name: "3 Queens Wharf",
  osm: 38139157,
  site: SITE,
  instead: "building",
  create: () => {
    const kit: Kit = { b: new ModelBuilder(), glass: new PaneBuilder() };
    const { b, glass } = kit;

    roofs(b);
    plant(b);
    trusses(b);
    middle(kit);
    portal(kit);
    south(kit);
    harbour(kit);
    north(kit);
    services(kit, glass);
    town(kit);

    return { solid: b.build(), glass: glass.build() };
  },
};

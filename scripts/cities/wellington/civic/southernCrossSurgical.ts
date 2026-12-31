import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import {
  evenly,
  fan,
  fins,
  glazed,
  oddOnes,
  rail,
  windows,
} from "./finnedFronts";
import { widthOf } from "./letters";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { board, type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Southern Cross's surgical centre at 88 Hanson Street, which opened in late
// 2025: three floors on the street and a fourth for the plant on its roof. The
// council's 2022 model has the building that stood here before, so all of it's
// made here.
//
// Its plan is the council's aerial photo of 2025. How high and how wide things
// are was worked out from photos by Peddle Thorp, its architects, and Naylor
// Love, its builders (2025), which agree with each other to within 20 cm: the
// whole street front, the north end, the roof and the stair on the south side.
// The street after dark is from Southern Cross's own photo.
//
// Guessed: the west side against the hill, which no photo shows; how high the
// bridge to the old hospital is; that hospital's lift tower beyond its roof;
// and what's behind the glass. The deck of the car park is 1.5 m higher than
// in life, as the hill's drawn as it was before. The company's cross beside
// its name is left out, and so is the clinic's sign.

const { side, block, deck, place, at, outline } = axes(104);

/** Heights are metres over the pavement at the south-east corner till then. */
const up = (height: number) => height - 2.95;

const levels = (low: number, high: number): Span => [up(low), up(high)];

const BRICK = 0x606060;

/** Its odd bricks, burnt darker or left pale. */
const BURNT = [0x505050, 0x565656, 0x585858, 0x686868, 0x6c6c6c];

const JOINT = 0x404040;
const FRAME = 0x3e3e3e;
const FIN = 0x4a4a4a;
const BRONZE = 0x5c5c5c;
const PANEL = 0x686868;
const COPING = 0x3c3c3c;
const ROOF = 0x868686;
const PLANT = 0x606060;
const CONCRETE = 0x9c9c9c;
const PAVING = 0x8a8a8a;
const STEEL = 0x545454;
const TIMBER = 0x6c6c6c;
const PALE = 0xb8b8b8;
const DARK = 0x3a3a3a;
const LAMP = 0x808080;
const LIT = 0xffffff;

const FOOT = -3.7;

const MESH: Look = { tone: 0.12, day: 0.72, night: 0.4, mesh: 1 };

/** Where the walls change: how far east, and how far south. */
const FRONT = 12.93;
const UPPER = 11.06;
const HALL = 9.9;
const WEST = -19.3;
const SOUTH = 8.83;
const STEP = -11.2;
const NORTH = -20.2;
const END = -44.2;

/** A wall that faces the street, and a place on it by how far south that is. */
const facingStreet = (
  b: ModelBuilder,
  x: number,
  from: number,
  to: number
) => ({
  wall: side(b, [x, from], [x, to]),
  span: (south: number, north: number): Span => [from - south, from - north],
});

/** A dark line between two sheets of brick or panel. */
const joint = (wall: Elevation, u: number, y: Span, v: number) =>
  patch(wall, [u - 0.03, u + 0.03], y, v);

/**
 * Brick with tall windows. A joint runs up each side of every one, and over
 * its head they step sideways, as if the wall had been slid along.
 */
function brickwork(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  holes: Opening[],
  { v = 0.1, line = 0, seed = 1 } = {}
) {
  const { b } = wall;

  b.use(BRICK);
  wall.skin([l, r], [low, high], v, holes, -0.12);
  oddOnes(wall, [l, r], [low, high], {
    holes,
    v: v + 0.006,
    tones: BURNT,
    seed,
  });

  windows(
    wall,
    glass,
    holes.filter(({ u }) => u[1] - u[0] < 2),
    { v: -0.02, seed }
  );

  windows(
    wall,
    glass,
    holes.filter(({ u }) => u[1] - u[0] >= 2),
    { v: -0.02, seed: seed + 5, across: 3 }
  );

  b.use(JOINT);

  if (line) patch(wall, [l, r], [line - 0.03, line + 0.03], v + 0.008);

  for (const { u, y } of holes) {
    const turn = y[1] + 0.95;
    const [from, to] = [u[0] - 0.02, u[1] + 0.02];

    joint(wall, from, [y[1], turn], v + 0.01);
    joint(wall, to, [y[1], turn], v + 0.01);
    patch(wall, [from, to + 0.3], [turn - 0.03, turn + 0.03], v + 0.01);
    joint(wall, from + 0.3, [turn, high], v + 0.01);
    joint(wall, to + 0.3, [turn, high], v + 0.01);

    if (!line) continue;

    joint(wall, from, [low, y[0]], v + 0.01);
    joint(wall, to, [low, y[0]], v + 0.01);
  }
}

/** Plain grey panels, with the joints between them every `every` m or so. */
function panels(
  wall: Elevation,
  [l, r]: Span,
  y: Span,
  { every = 2.4, v = 0, tone = PANEL, line = 0 } = {}
) {
  const { b } = wall;
  b.use(tone);
  patch(wall, [l, r], y, v);
  b.use(JOINT);

  const count = Math.max(0, Math.round((r - l) / every) - 1);

  for (const u of evenly([l, r], count)) joint(wall, u, y, v + 0.01);

  if (line) patch(wall, [l, r], [line - 0.025, line + 0.025], v + 0.01);
}

/** The south half of the lower front: glass and fins in a deep metal frame. */
function finnedBox(b: ModelBuilder, glass: PaneBuilder) {
  const { wall, span } = facingStreet(b, FRONT, SOUTH, STEP);
  const flank = side(b, [9.45, SOUTH], [FRONT, SOUTH]);
  const [low, high] = levels(3.35, 7.66);
  const front = span(SOUTH, -0.5);

  for (const [on, [l, r], panes, seed] of [
    [wall, [0.14, front[1] - 0.24], 14, 2],
    [flank, [0.4, flank.length - 0.14], 5, 3],
  ] as const) {
    glazed(
      on,
      glass,
      [l, r],
      [
        { y: levels(3.35, 3.85), blank: true },
        { y: levels(3.85, 6.5) },
        { y: levels(6.5, 7.66), blank: true },
      ],
      { panes, v: -0.2, seed, room: 4, blinds: 0.3 }
    );

    b.use(FIN);
    fins(on, evenly([l, r], panes - 1), [low, high], { out: 0.1, back: -0.2 });
  }

  b.use(FRAME);
  wall.block([-0.02, 0.14], [low, high], 0.02, -0.22, "upright");
  b.use(BRONZE);
  wall.block([front[1] - 0.24, front[1]], [low, high], 0.36, -0.2, "upright");
  flank.block([0, 0.4], [low, high], 0.36, -0.2, "upright");
}

/** The roof of the lower front, and the edge of it all round. */
function ledge(b: ModelBuilder) {
  const [low, high] = levels(7.66, 7.94);

  const eaves: Place[] = [
    [9.45, SOUTH + 0.38],
    [FRONT + 0.38, SOUTH + 0.38],
    [FRONT + 0.38, -0.5],
    [FRONT + 0.14, -0.5],
    [FRONT + 0.14, STEP - 0.14],
    [HALL, STEP - 0.14],
  ];

  b.use(COPING);

  for (let i = 1; i < eaves.length; i++)
    patch(
      side(b, eaves[i - 1], eaves[i]),
      [
        0,
        Math.hypot(
          eaves[i][0] - eaves[i - 1][0],
          eaves[i][1] - eaves[i - 1][1]
        ),
      ],
      [low, high],
      0
    );

  deck(b, [9.45, FRONT + 0.38], [-0.5, SOUTH + 0.38], low, false);
  deck(b, [UPPER, FRONT + 0.38], [-0.5, SOUTH + 0.38], high);
  deck(b, [9.45, UPPER], [SOUTH, SOUTH + 0.38], high);
  deck(b, [UPPER, FRONT + 0.14], [STEP - 0.14, -0.5], high);
  b.use(ROOF);
  deck(b, [UPPER, FRONT - 0.3], [STEP + 0.3, SOUTH - 0.3], high + 0.015);
}

/** Brick beside the glass box, round to the entrance. */
function brickHalf(b: ModelBuilder, glass: PaneBuilder) {
  const { wall, span } = facingStreet(b, FRONT, SOUTH, STEP);
  const y = levels(3.92, 6.03);

  const holes = [
    [-1.62, -2.4],
    [-3.67, -4.4],
    [-5.68, -6.33],
    [-7.7, -8.34],
    [-9.75, -10.35],
  ].map(([south, north]): Opening => ({ u: span(south, north), y }));

  brickwork(wall, glass, span(-0.5, STEP), levels(3.3, 7.68), holes, {
    line: up(3.86),
    seed: 4,
  });

  const end = side(b, [FRONT, STEP], [HALL, STEP]);

  brickwork(
    end,
    glass,
    [-0.1, end.length],
    levels(3.3, 7.68),
    [{ u: [1.8, 2.5], y }],
    { line: up(3.86), seed: 8 }
  );
}

/** What's under it at the street: a glass front between piers, and a door. */
function groundFloor(b: ModelBuilder, glass: PaneBuilder) {
  const { wall, span } = facingStreet(b, FRONT, SOUTH, STEP);
  const [low, high] = levels(0.55, 2.95);
  const flank = side(b, [9.45, SOUTH], [FRONT, SOUTH]);

  const piers = [
    [-3.35, -4.3],
    [-5.3, -6.3],
    [-8.4, -9.4],
    [-10.7, STEP],
  ].map(([south, north]) => span(south, north));

  const from = [0.16, ...piers.map(([, r]) => r)];

  piers.forEach(([l], i) => {
    const wide = l - from[i];
    glazed(wall, glass, [from[i], l], [{ y: [low, high] }], {
      panes: Math.max(1, Math.round(wide / 1.05)),
      v: -0.1,
      seed: 20 + i,
      lit: 0.75,
      room: 4,
      blinds: 0.12,
    });
  });

  glazed(flank, glass, [0.1, flank.length - 0.16], [{ y: [low, high] }], {
    panes: 3,
    v: -0.1,
    seed: 29,
    lit: 1,
    blinds: 0,
  });

  b.use(FRAME);
  fins(wall, evenly(span(8.6, -3.35), 10), [low, high], {
    out: 0.02,
    back: -0.1,
    wide: 0.1,
  });
  wall.block([-0.02, 0.16], [low, high], 0.02, -0.12, "upright");
  patch(flank, [flank.length - 0.16, flank.length + 0.02], [low, high], 0.02);
  patch(wall, [0, wall.length], levels(2.9, 3.35), 0.03);
  patch(flank, [0, flank.length], levels(2.9, 3.35), 0.03);

  b.use(BRICK);

  for (const pier of piers)
    wall.block(pier, [low, high], 0.06, -0.12, "upright");

  // The walk along the front, its steps, and the wall it ends in.
  b.use(CONCRETE);
  patch(wall, [0, wall.length], [FOOT, low], 0.04);
  patch(flank, [0, flank.length], [FOOT, low], 0.04);
  block(b, [FRONT, 14.45], [-8.4, 3], [FOOT, up(0.5)]);
  block(b, [14.45, 14.65], [-8, 3], [FOOT, up(0.85)]);
  block(b, [HALL, 14.45], [NORTH, -8.4], [FOOT, up(0.52)]);
  b.use(PAVING);
  deck(b, [HALL, 14.45], [NORTH, 3], up(0.55));

  b.use(CONCRETE);

  for (let i = 0; i < 4; i++)
    block(
      b,
      [14.4, 14.75 + i * 0.32],
      [-13.8, -9],
      [FOOT, up(0.42 - i * 0.14)]
    );

  // The steps at the corner go up to a side door.
  for (let i = 0; i < 4; i++)
    block(
      b,
      [10.2, 13 + i * 0.32],
      [SOUTH, SOUTH + 1.6],
      [FOOT, up(0.5 - i * 0.14)]
    );
}

/** The glass roof over the walk, on a row of steel posts. */
function canopy(b: ModelBuilder) {
  const [low, high] = levels(3.02, 3.3);
  const [near, far] = [FRONT + 0.05, 14.95];
  const [south, north] = [10.9, -19.2];

  b.use(STEEL);

  for (const [from, to] of [
    [
      [far, south],
      [far, north],
    ],
    [
      [near, south],
      [far, south],
    ],
    [
      [near - 3.2, south],
      [near, south],
    ],
    [
      [near, SOUTH],
      [near, north],
    ],
    [
      [far - 0.95, south],
      [far - 0.95, north],
    ],
  ] satisfies Place[][])
    board(b, place(...from), place(...to), [low, high], 0.1);

  // Bars across it carry the glass, which is a sheet you see from both sides.
  for (let v = south - 1.5; v > north; v -= 1.5)
    board(b, place(near, v), place(far, v), [low + 0.08, high], 0.06);

  for (let u = near - 3; u < near; u += 1)
    board(b, place(u, SOUTH), place(u, south), [low + 0.08, high], 0.06);

  b.use(0x606060);

  for (const facing of [true, false]) {
    deck(b, [near, far], [north, south], high - 0.02, facing);
    deck(b, [near - 3.2, near], [SOUTH, south], high - 0.02, facing);
  }

  for (const v of [10, 8.3, 3, -2.5, -7.9, -15.2, -18.9]) {
    b.use(PALE);
    b.cylinder(at(14.3, v, up(-0.3)), at(14.3, v, low), 0.07);
  }

  for (const v of [6.5, 1.5, -3.5, -8.5]) {
    b.use(LAMP, LIT);
    deck(b, [13.35, 13.65], [v, v + 0.3], low - 0.01, false);
  }

  // Rails by the steps, and along the wall of the walk.
  b.use(PALE);
  rail(
    b,
    (
      [
        [14.55, 2.9],
        [14.55, -7.9],
      ] satisfies Place[]
    ).map(([u, v]) => place(u, v)),
    up(0.85),
    { tall: 0.75, every: 2.7 }
  );

  for (const v of [-9.1, -11.4, -13.7])
    b.cylinder(at(14.4, v, up(1.5)), at(15.9, v, up(0.95)), 0.03);

  for (const v of [-9.1, -11.4, -13.7])
    for (const [u, top] of [
      [14.4, 1.5],
      [15.9, 0.95],
    ])
      b.cylinder(at(u, v, up(-0.2)), at(u, v, up(top)), 0.03);
}

/** The entrance hall: glass three floors high, set back between the bricks. */
function hall(b: ModelBuilder, glass: PaneBuilder) {
  const { wall, span } = facingStreet(b, HALL, STEP, NORTH);
  const [l, r] = span(STEP, NORTH);
  const upper = span(-12.4, NORTH);

  glazed(
    wall,
    glass,
    [l, r],
    [
      { y: levels(0.55, 2.95) },
      { y: levels(2.95, 3.7), blank: true },
      { y: levels(3.7, 6) },
      { y: levels(6, 7.4), blank: true },
    ],
    { panes: 7, v: 0, seed: 40, lit: 0.95, blinds: 0, room: 7 }
  );

  glazed(
    wall,
    glass,
    upper,
    [{ y: levels(7.4, 9.73) }, { y: levels(9.73, 11.6), blank: true }],
    { panes: 6, v: 0, seed: 41, lit: 0.95, blinds: 0, room: 6 }
  );

  // Bare concrete between the two pairs of doors.
  b.use(CONCRETE);
  wall.block([3.4, 6.1], levels(0.55, 3.2), 0.5);

  b.use(BRONZE);
  fins(wall, evenly([l, r], 6), levels(3.7, 6), { out: 0.32, wide: 0.09 });
  fins(wall, evenly(upper, 7), levels(7.4, 9.73), { out: 0.32, wide: 0.09 });
  b.use(FRAME);

  for (const y of [2.95, 6, 7.4, 9.73])
    patch(wall, y > 7 ? upper : [l, r], levels(y - 0.05, y + 0.05), 0.03);

  // A roof of its own over the doors, with a wooden ceiling and long lamps.
  b.use(COPING);
  block(b, [HALL, FRONT + 0.05], [NORTH, STEP], levels(3.32, 3.6));
  b.use(TIMBER, 0x202020);
  deck(b, [HALL, FRONT + 0.05], [NORTH, STEP], up(3.31), false);

  for (const v of [-13, -15, -17, -19]) {
    b.use(LAMP, LIT);
    deck(b, [10.3, 12.6], [v, v + 0.1], up(3.3), false);
  }
}

/** The top floor, set back over the lower front: fins from end to end. */
function topFloor(b: ModelBuilder, glass: PaneBuilder) {
  const { wall, span } = facingStreet(b, UPPER, SOUTH, -12.4);
  const [l, r] = span(SOUTH, -11.85);

  glazed(
    wall,
    glass,
    [l + 0.15, r],
    [
      { y: levels(7.94, 8.3), blank: true },
      { y: levels(8.3, 10.15) },
      { y: levels(10.15, 11.62), blank: true },
    ],
    { panes: 32, seed: 60, room: 4, blinds: 0.22 }
  );

  b.use(FRAME);
  wall.block([-0.02, 0.15], levels(7.94, 11.62), 0.2, 0, "upright");
  patch(wall, [l, r], levels(10.1, 10.2), 0.02);
  b.use(FIN);
  fins(wall, evenly([l + 0.15, r], 31), levels(7.98, 11.62), {
    out: 0.24,
    wide: 0.08,
  });
  panels(wall, [r, wall.length], levels(7.66, 11.62), { v: 0.24 });

  const words = "Southern Cross";
  const long = 6.2;

  b.use(0xb8b8b8, 0xe0e0e0);
  wall.letters(words, [SOUTH - 2.98, up(10.45), 0.3], long / widthOf(words), {
    weight: 0.15,
    depth: 0.1,
  });

  // The end of it, over the entrance, and what's under that.
  panels(
    side(b, [UPPER + 0.24, -12.4], [HALL, -12.4]),
    [0, UPPER + 0.24 - HALL],
    levels(7.66, 11.62),
    { every: 9 }
  );
  b.use(PANEL);
  deck(b, [HALL, UPPER + 0.24], [-12.4, STEP], up(7.67), false);
}

/** The south side: dark glass and panels over the ambulances' way in. */
function southSide(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [WEST, SOUTH], [UPPER, SOUTH]);
  const step = 9.45 - WEST;

  for (const [span, panes, rows] of [
    [
      [0, step],
      24,
      [
        { y: levels(0.55, 3.35), blank: true },
        { y: levels(3.35, 5.6), blank: true },
        { y: levels(5.6, 7.94), blank: true },
        { y: levels(7.94, 9.7), blank: true },
        { y: levels(9.7, 11.62), blank: true },
      ],
    ],
    [
      [step, wall.length],
      2,
      [
        { y: levels(7.94, 9.7), blank: true },
        { y: levels(9.7, 11.62), blank: true },
      ],
    ],
  ] as const)
    glazed(wall, glass, span, rows, { panes, seed: 80 });

  // A few narrow windows, which are all it has.
  windows(
    wall,
    glass,
    [21, 24.6, 27.2].map((u): Opening => ({
      u: [u, u + 0.62],
      y: levels(8.6, 10.5),
    })),
    { v: 0.06, seed: 83 }
  );
  b.use(CONCRETE);
  patch(wall, [0, step], [FOOT, up(0.55)], 0.03);
}

/** The open stair on that side, in a cage of dark mesh. */
function stairCage(b: ModelBuilder, glass: PaneBuilder) {
  const [west, east] = [-14, -6.5];
  const [near, far] = [9.1, 11.8];
  const middle = (near + far) / 2;
  const floors = [0.4, 3.2, 6, 8.8, 11.45];

  floors.forEach((floor, i) => {
    b.use(i === floors.length - 1 ? ROOF : STEEL);
    block(b, [west, east], [near, far], levels(floor, floor + 0.16));

    if (i === floors.length - 1) return;
    b.use(LAMP, LIT);
    deck(
      b,
      [-11, -9.6],
      [middle - 0.08, middle + 0.08],
      up(floors[i + 1]) - 0.03,
      false
    );

    // Half a flight up one side and half back down the other's.
    const [low, high] = [floor + 0.16, floors[i + 1] + 0.1];
    const half = (low + high) / 2;

    b.use(CONCRETE);

    for (const [v0, v1, from, to] of [
      [near + 0.2, middle - 0.1, low, half],
      [middle + 0.1, far - 0.2, high, half],
    ])
      b.slab(
        [
          at(-12.4, v0, up(from)),
          at(-12.4, v1, up(from)),
          at(-8.2, v1, up(to)),
          at(-8.2, v0, up(to)),
        ],
        [0, -0.18, 0]
      );
  });

  b.use(STEEL);

  for (const [u, v] of [
    [west, far],
    [-10.25, far],
    [east, far],
    [east, near],
    [west, near],
  ])
    board(b, place(u - 0.07, v), place(u + 0.07, v), [FOOT, up(11.5)], 0.14);

  for (const [from, to, panes] of [
    [[west, far], [east, far], 6],
    [[east, far], [east, near], 2],
    [[west, near], [west, far], 2],
  ] satisfies [Place, Place, number][]) {
    const wall = side(b, from, to);
    const wide = wall.length / panes;

    for (let i = 0; i < panes; i++)
      glass.bay(
        { at: wall.place(i * wide, 0.03), out: [0, 0] },
        { at: wall.place((i + 1) * wide, 0.03), out: [0, 0] },
        {
          bay: i,
          off: 0,
          foot: [up(0.6), up(0.6)],
          head: [up(11.4), up(11.4)],
          sill: up(0.6),
          rise: 2.8,
          lookAt: MESH,
        }
      );
  }
}

/** The wing to the north, over cars at its far end. */
function northWing(b: ModelBuilder, glass: PaneBuilder) {
  const { wall, span } = facingStreet(b, 13, NORTH, END);
  const tops = levels(2.5, 7.7);
  const y = levels(3.68, 5.92);

  const holes = [
    [-20.89, -21.76],
    [-22.84, -23.76],
    [-24.79, -25.72],
    [-26.82, -27.72],
    [-28.84, -31.69],
    [-32.7, -33.68],
  ].map(([south, north]): Opening => ({ u: span(south, north), y }));

  brickwork(wall, glass, span(NORTH, -34.74), tops, holes, { seed: 100 });

  // One long shop window under them.
  const shop: Opening = { u: span(-20.85, -31.4), y: levels(-0.12, 2.34) };
  b.use(BRICK);
  wall.skin(span(NORTH, -34.74), levels(-0.35, 2.5), 0.1, [shop], -0.1);
  glazed(wall, glass, shop.u, [{ y: shop.y }], {
    panes: 8,
    v: -0.06,
    seed: 110,
    lit: 1,
    blinds: 0.25,
    room: 4,
  });
  b.use(BRONZE);
  wall.block([shop.u[0] - 0.12, shop.u[0]], shop.y, 0.24, 0);
  wall.block([shop.u[1], shop.u[1] + 0.12], shop.y, 0.24, 0);
  wall.block(
    [shop.u[0] - 0.12, shop.u[1] + 0.12],
    [shop.y[1], shop.y[1] + 0.12],
    0.24,
    0
  );

  // Glass and fins in a frame, as on the other half.
  const bay = span(-34.74, -43.2);
  const gate = span(-39.3, -43.2);
  const [foot, head] = levels(-0.1, 7.1);

  glazed(
    wall,
    glass,
    [bay[0] + 0.22, bay[1] - 0.12],
    [{ y: levels(3.7, 6.05) }, { y: levels(6.05, 7.1), blank: true }],
    { panes: 13, v: -0.2, seed: 120, blinds: 0.3, room: 4 }
  );
  glazed(
    wall,
    glass,
    [bay[0] + 0.22, bay[1] - 0.12],
    [{ y: levels(2.5, 3.7), blank: true }],
    { panes: 13, v: -0.2 }
  );
  glazed(wall, glass, [bay[0] + 0.22, gate[0]], [{ y: [foot, up(2.5)] }], {
    panes: 7,
    v: -0.2,
    seed: 123,
    blinds: 0.3,
    room: 4,
  });

  const places = evenly([bay[0] + 0.22, bay[1] - 0.12], 12);

  b.use(FIN);
  fins(
    wall,
    places.filter((u) => u < gate[0]),
    [foot, head],
    { out: 0.1, back: -0.2 }
  );
  fins(
    wall,
    places.filter((u) => u >= gate[0]),
    [up(2.5), head],
    { out: 0.1, back: -0.2 }
  );
  b.use(BRONZE);
  wall.block([bay[0], bay[0] + 0.22], [foot, head], 0.36, -0.2, "upright");
  wall.block([bay[0], bay[1]], [head, head + 0.2], 0.36, -0.2);
  wall.block([gate[0], gate[0] + 0.12], [foot, up(2.5)], 0.2, -0.2, "upright");
  wall.block([gate[0], gate[1]], levels(2.4, 2.52), 0.2, -0.2);

  b.use(BRICK);
  patch(wall, [bay[0], bay[1]], [head + 0.2, tops[1]], 0.1);
  wall.block(
    [bay[1], wall.length + 0.1],
    [FOOT, tops[1]],
    0.1,
    -0.7,
    "upright"
  );
  b.use(CONCRETE);
  patch(wall, span(NORTH, -39.3), [FOOT, up(-0.35)], 0.06);
  patch(wall, span(-34.74, -39.3), [FOOT, foot], 0.06);

  // Its north end, over the way in for the cars.
  const end = side(b, [13, END], [0, END]);

  brickwork(
    end,
    glass,
    [-0.1, end.length + 0.1],
    levels(2.2, 7.7),
    [{ u: [1.46, 4.52], y: levels(3.07, 5.89) }],
    { seed: 130 }
  );
  b.use(CONCRETE);
  deck(b, [3, 13], [END, -36], up(2.2), false);
  patch(side(b, [5, -36], [5, END]), [0, -36 - END], [FOOT, up(2.2)], 0);
  patch(side(b, [13, -36], [5, -36]), [0, 8], [FOOT, up(2.2)], 0);
  b.use(LAMP, LIT);

  for (const v of [-38, -41.5])
    deck(b, [8, 9.4], [v, v + 0.12], up(2.18), false);

  b.use(STEEL);
  block(b, [8.3, 8.55], [END + 0.1, END + 0.35], [FOOT, up(2.2)]);

  // Its south end, beside the entrance, and its back by the car park.
  brickwork(
    side(b, [HALL, NORTH], [13, NORTH]),
    glass,
    [0, 3.1],
    levels(0.4, 7.7),
    [{ u: [1.1, 1.95], y }],
    { seed: 140 }
  );
  panels(side(b, [0, END], [0, NORTH]), [0, NORTH - END], [2, tops[1]], {
    tone: 0x5c5c5c,
    line: up(5.6),
  });

  b.use(COPING);

  for (const [from, to] of [
    [
      [13.12, NORTH],
      [13.12, END - 0.12],
    ],
    [
      [13.12, END - 0.12],
      [-0.12, END - 0.12],
    ],
    [
      [-0.12, END - 0.12],
      [-0.12, NORTH],
    ],
    [
      [HALL, NORTH],
      [13.12, NORTH],
    ],
  ] satisfies [Place, Place][])
    board(b, place(...from), place(...to), levels(7.66, 7.92), 0.24);

  b.use(ROOF);
  deck(b, [0, 13], [END, NORTH], up(7.6));
  b.use(0x9c9c9c);

  for (const [u, v] of [
    [1.6, -42.4],
    [6.4, -37.4],
    [7.9, -38.6],
    [5.8, -28.5],
    [1.2, -23],
  ])
    block(b, [u - 0.22, u + 0.22], [v - 0.22, v + 0.22], levels(7.6, 7.95));

  b.use(DARK);
  block(b, [10.2, 11.4], [-35, -34.2], levels(7.6, 8.25));
}

/** The sides that face the hill and the car park, over its roof. */
function backs(b: ModelBuilder, glass: PaneBuilder) {
  const north = side(b, [HALL, NORTH], [-12.2, NORTH]);

  panels(north, [0, north.length], levels(5, 11.62), {
    line: up(9.9),
    every: 3.2,
  });
  windows(
    north,
    glass,
    [
      [7.73, 7.07],
      [-0.99, -1.84],
      [-3.69, -4.6],
      [-6.77, -7.75],
      [-8.32, -9.26],
      [-9.84, -10.9],
    ].map(([east, west]): Opening => ({
      u: [HALL - east, HALL - west],
      y: levels(east > 0 ? 8 : 7.6, 9.7),
    })),
    { v: 0.06, seed: 150 }
  );
  windows(
    north,
    glass,
    [-1.5, -5.4, -9.6].map((east): Opening => ({
      u: [HALL - east, HALL - east + 1.2],
      y: levels(5.75, 6.9),
    })),
    { v: 0.06, seed: 155 }
  );

  panels(side(b, [-12.2, NORTH], [-12.2, -16.2]), [0, 4], levels(3, 11.62));
  panels(
    side(b, [-12.2, -16.2], [WEST, -16.2]),
    [0, -12.2 - WEST],
    levels(3, 11.62),
    {
      line: up(7.8),
    }
  );

  const west = side(b, [WEST, -16.2], [WEST, SOUTH]);

  panels(west, [0, west.length], levels(-0.5, 11.62), { line: up(7.8) });
  windows(
    west,
    glass,
    [2, 5.2, 8.4, 14.4, 17.6, 21].map((u): Opening => ({
      u: [u, u + 0.9],
      y: levels(8.6, 10.4),
    })),
    { v: 0.06, seed: 160 }
  );
}

/** The roof: its edge, the plant rooms, the open yard of fans and its rails. */
function roof(b: ModelBuilder) {
  const edge: Place[] = [
    [UPPER, SOUTH],
    [UPPER, -12.4],
    [HALL, -12.4],
    [HALL, NORTH],
    [-12.2, NORTH],
    [-12.2, -16.2],
    [WEST, -16.2],
    [WEST, SOUTH],
  ];

  b.use(COPING);

  edge.forEach((from, i) =>
    board(
      b,
      place(...from),
      place(...edge[(i + 1) % edge.length]),
      levels(11.55, 11.86),
      i === 0 ? 0.62 : 0.24
    )
  );

  b.use(ROOF);
  deck(b, [-12.2, HALL], [NORTH, SOUTH], up(11.66));
  deck(b, [HALL, UPPER], [-12.4, SOUTH], up(11.66));
  deck(b, [WEST, -12.2], [-16.2, SOUTH], up(11.66));

  // The plant room's roof falls to the street, as its ribbed sides show.
  const ribbed = (from: Place, to: Place, [l, r]: Span) => {
    const wall = side(b, from, to);
    b.use(PLANT);
    wall.face(
      [
        [0, up(11.6), 0],
        [wall.length, up(11.6), 0],
        [wall.length, up(r), 0],
        [0, up(l), 0],
      ],
      [0, 0, 1]
    );
    b.use(0x545454);

    for (const u of evenly([0, wall.length], Math.round(wall.length / 0.9)))
      patch(
        wall,
        [u - 0.05, u + 0.05],
        [up(11.7), up(Math.min(l, r)) - 0.06],
        0.02
      );
  };

  const [low, middle, high] = [13.45, 13.62, 14.18];

  ribbed([1.4, -1.5], [1.4, -13.5], [middle, middle]);
  ribbed([1.4, -13.5], [3.6, -13.5], [middle, low]);
  ribbed([3.6, -13.5], [3.6, -20], [low, low]);
  ribbed([3.6, -20], [-7.2, -20], [low, high]);
  ribbed([-7.2, -20], [-7.2, -1.5], [high, high]);
  ribbed([-7.2, -1.5], [1.4, -1.5], [high, middle]);

  b.use(ROOF);
  sheet(b, [
    at(1.5, -1.4, up(middle) + 0.02),
    at(1.5, -20.1, up(middle) + 0.02),
    at(-7.3, -20.1, up(high) + 0.02),
    at(-7.3, -1.4, up(high) + 0.02),
  ]);
  sheet(b, [
    at(3.7, -13.4, up(low) + 0.02),
    at(3.7, -20.1, up(low) + 0.02),
    at(1.5, -20.1, up(middle) + 0.02),
    at(1.5, -13.4, up(middle) + 0.02),
  ]);

  // Lower roofs west of it, and pipes across to them.
  b.use(PLANT);
  block(b, [WEST + 0.2, -7.3], [-11, 0], levels(11.6, 12.9));
  block(b, [WEST + 0.2, -11.8], [0, 4.5], levels(11.6, 12.9));
  b.use(ROOF);
  deck(b, [WEST + 0.1, -7.3], [-11.1, 0.1], up(12.92));
  deck(b, [WEST + 0.1, -11.7], [0.1, 4.6], up(12.92));
  b.use(PALE);

  for (const v of [-13.5, -13.1, -12.7, -12.3])
    block(b, [-13.5, -7.2], [v, v + 0.16], levels(12, 12.18));

  // The yard, with two rows of fans and a rack of white pipes.
  b.use(0x7a7a7a);
  block(b, [-7.1, 1.1], [-1.4, 8.2], levels(11.66, 11.9));
  b.use(PALE);
  rail(
    b,
    (
      [
        [-7.1, 8.2],
        [1.1, 8.2],
        [1.1, -1.4],
      ] satisfies Place[]
    ).map(([u, v]) => place(u, v)),
    up(11.9),
    { every: 2.2, tall: 1.05 }
  );
  block(b, [-3.7, -0.2], [1.1, 3.6], levels(11.9, 13.75));

  for (const v of [-0.6, 0.4, 1.4, 2.4, 3.6, 4.8, 6])
    block(b, [-6.8, -4.5], [v, v + 0.22], levels(12.6, 12.85));

  for (const u of [-6.6, -5.6, -4.8])
    block(b, [u, u + 0.2], [-0.9, 6.6], levels(12.3, 12.6));

  b.use(DARK);

  for (const u of [-3.25, -2.4, -1.5, -0.65])
    for (const v of [1.75, 2.95]) fan(b, at(u, v, up(13.77)), 0.38);

  for (const v of [1.4, 2.5])
    patch(
      side(b, [-0.2, v + 0.9], [-0.2, v]),
      [0, 0.9],
      levels(12.2, 13.5),
      0.02
    );

  // Cowls and hatches, where the photo from the air has them.
  b.use(0xa4a4a4);

  for (const [u, v, half, top] of [
    [-0.1, -13.9, 0.6, 14.1],
    [-1.1, -6.2, 0.6, 14.1],
    [-6, -8.7, 0.4, 14.5],
    [-5.3, -18.6, 0.3, 14.4],
    [4.6, -1.2, 0.3, 12.1],
    [-15, 3, 0.35, 13.3],
    [-14.7, -10, 0.3, 13.3],
    [-10, -17.7, 0.3, 12.1],
    [-8.7, 6.6, 0.3, 12.1],
    [-17.7, 6.6, 0.3, 12.1],
  ])
    block(
      b,
      [u - half, u + half],
      [v - half, v + half],
      levels(top - 0.9, top)
    );

  // Two dishes on the plant room.
  for (const u of [-6.3, -2.8]) {
    b.use(PALE);
    b.cylinder(at(u, -16.1, up(13.6)), at(u, -16.1, up(14.7)), 0.05);
    b.loft([
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return at(
          u + Math.cos(angle) * 0.42,
          -16.5 + Math.sin(angle) * 0.2,
          up(14.8 + Math.sin(angle) * 0.4)
        );
      }),
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return at(
          u + Math.cos(angle) * 0.2,
          -16.2 + Math.sin(angle) * 0.1,
          up(14.75 + Math.sin(angle) * 0.2)
        );
      }),
    ]);
  }
}

/** The bridge across to the old hospital, and the lift it goes to there. */
function bridge(b: ModelBuilder, glass: PaneBuilder) {
  const [west, east] = [-16.3, -13.5];
  const [low, high] = levels(8, 11.1);

  b.use(PANEL);
  block(b, [west, east], [SOUTH, 25], [low, low + 0.5]);
  deck(b, [west, east], [SOUTH, 25], low, false);
  b.use(PALE);
  block(b, [west - 0.1, east + 0.1], [SOUTH, 25], [high - 0.35, high]);

  for (const [from, to, seed] of [
    [[east, 25], [east, SOUTH], 200],
    [[west, SOUTH], [west, 25], 205],
  ] satisfies [Place, Place, number][]) {
    const wall = side(b, from, to);

    glazed(wall, glass, [0, wall.length], [{ y: [low + 0.5, high - 0.35] }], {
      panes: 9,
      seed,
      lit: 0.9,
      blinds: 0,
      room: 9,
    });
  }

  b.use(STEEL);

  for (const u of [west + 0.3, east - 0.3])
    block(b, [u - 0.15, u + 0.15], [17, 17.3], [FOOT, low]);

  const top = up(11.6);

  b.use(0xa2a2a2);
  block(b, [-15.8, -8.2], [25, 30.8], [FOOT, top + 0.5]);
  block(b, [-8.2, -5.6], [25.6, 30.8], [FOOT, top - 0.3]);
  block(b, [-19, -15.8], [26, 30.8], [FOOT, top - 1]);

  const north = side(b, [-8.2, 25], [-15.8, 25]);
  b.use(JOINT);

  for (const u of [1.9, 3.8, 5.7]) joint(north, u, [-2, top + 0.4], 0.01);

  const south = side(b, [-15.8, 30.8], [-5.6, 30.8]);

  for (const u of [2.5, 5, 7.6]) joint(south, u, [-2, top - 0.4], 0.01);

  windows(
    side(b, [-5.6, 30.8], [-5.6, 25.6]),
    glass,
    [0.8, 5.2, 8.6].map((h): Opening => ({
      u: [2, 3.2],
      y: levels(h, h + 1.3),
    })),
    { v: 0.06, seed: 210 }
  );
}

/** The upper car park, the ramp under it, and what stands along the street. */
function grounds(b: ModelBuilder) {
  const top = 2.5;

  b.use(0x5c5c5c);
  deck(b, [-13.6, 0], [NORTH, -56.3], top);
  deck(b, [0, 5.2], [END, -56.3], top);
  b.use(CONCRETE);

  const upstand: [Place, Place][] = [
    [
      [5.2, END],
      [5.2, -56.3],
    ],
    [
      [5.2, -56.3],
      [-13.6, -56.3],
    ],
    [
      [-13.6, -56.3],
      [-13.6, NORTH],
    ],
  ];

  for (const [from, to] of upstand) {
    const wall = side(b, from, to);
    wall.block([-0.1, wall.length + 0.1], [top - 0.3, top + 0.55], 0.1, -0.12);
    patch(wall, [0, wall.length], [FOOT, top], 0);
  }

  const ramp = side(b, [5.2, END], [5.2, -56.3]);
  b.use(DARK);
  patch(ramp, [0.9, 7.6], [FOOT, -0.15], 0.03);
  b.use(LAMP, LIT);
  patch(ramp, [2.2, 3.4], [-0.35, -0.25], 0.04);
  patch(ramp, [5, 6.2], [-0.35, -0.25], 0.04);

  // Lines between the cars' places.
  b.use(PALE);

  for (let v = -22.8; v > -55; v -= 2.6)
    deck(b, [-13.2, -8.4], [v, v + 0.1], top + 0.015);

  // Planting along the street, and slats round the bins.
  b.use(CONCRETE);
  block(b, [13.2, 14.6], [END + 1, NORTH - 0.4], [FOOT, -2.85]);
  b.use(0x585858);
  deck(b, [13.3, 14.5], [END + 1.1, NORTH - 0.5], -2.83);

  const bins: [Place, Place][] = [
    [
      [13.95, 14.3],
      [13.95, 10.6],
    ],
    [
      [10, 14.3],
      [13.95, 14.3],
    ],
    [
      [10, 10.6],
      [10, 14.3],
    ],
  ];

  for (const [from, to] of bins) {
    const wall = side(b, from, to);
    b.use(0x4c4c4c);
    wall.block([0, wall.length], [FOOT, up(2.1)], 0, -0.06);
    b.use(0x747474);

    for (let i = 0; i < 9; i++)
      patch(
        wall,
        [0, wall.length],
        [up(0.25) + i * 0.21, up(0.25) + i * 0.21 + 0.16],
        0.03
      );
  }

  // Two signs with nothing on them.
  b.use(0x868686, 0x181818);
  block(b, [13.7, 14], [-21.4, -19.8], [FOOT, up(3)]);
  block(b, [14, 15.5], [-44.6, -44.3], [FOOT, up(1.4)]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  finnedBox(b, glass);
  brickHalf(b, glass);
  ledge(b);
  groundFloor(b, glass);
  canopy(b);
  hall(b, glass);
  topFloor(b, glass);
  southSide(b, glass);
  stairCage(b, glass);
  northWing(b, glass);
  backs(b, glass);
  roof(b);
  bridge(b, glass);
  grounds(b);

  return { solid: b.build(), glass: glass.build() };
}

export const southernCrossSurgical: Civic = {
  id: "southern-cross-surgical",
  name: "Southern Cross Wellington Surgical Centre",
  osm: -3556114,
  site: [1748667.1, 5425440.4, 27.6],
  instead: "building",
  // The sheds and shops that stood along the street to its north.
  gone: [
    {
      outline: outline([
        [-22, -60],
        [18, -60],
        [18, 24.5],
        [-22, 24.5],
      ]),
      high: 20,
    },
  ],
  create,
};

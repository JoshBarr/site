import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { CAMPUS, DARK, panes } from "./kelburnScience";
import { widthOf } from "./letters";
import { rod } from "./majesticCentre";
import { around, bar, patch, post } from "./officeFronts";
import type { Civic } from "./types";

// The Alan MacDiarmid Building, by Jasmax, 2010: pale precast concrete between
// Cotton and Laby, its roof climbing to a high glass front over the harbour.
//
// The two fronts and the north-west corner are off the architects' photos of
// about 2010, as the Institute of Architects has them: the white sunshades over
// blue glass, the grooved concrete, the timber fins in their frame, the four
// white vents on the roof. Their sizes, the long sides and the solar panels are
// measured off the council's textured model of 2022.
//
// Guessed: the side towards Laby below its lowest windows, what's behind the
// glass at the foot, and how far the timber fins stand out.

const CONCRETE = 0x9c9c9c;
const GROOVE = 0x6a6a6a;
const FRAME = 0x8a8a8a;
const WHITE = 0xc4c4c4;
const ROOF = 0xb0b0b0;
const TIMBER = 0x767676;
const GREEN = 0x6a6a6a;
const LOUVRE = 0x4a4a4a;
const PLINTH = 0x848484;

/** Blue-green glass is paler than the dark kind. */
const TINT = [0x44, 0x4a, 0x50];

const { side, block, deck, at, outline } = CAMPUS;

const [SOUTH, STEP, NORTH] = [-13.45, -5.3, 13];
const [WEST, EAST]: Span = [-34.3, 27.7];

/** The top of the walls by the harbour, at the bend, and by the road. */
const CREST: readonly Span[] = [
  [EAST, 21.4],
  [-11.8, 19],
  [-18.9, 15.9],
];

/** Dark lines down a panel, unevenly spaced, as they're cast in it. */
function grooved(wall: Elevation, [l, r]: Span, y: Span, v: number) {
  wall.b.use(CONCRETE);
  patch(wall, [l, r], y, v);
  wall.b.use(GROOVE);

  const every = 0.52;

  for (let u = l + 0.3, i = 0; u < r - 0.2; u += every, i++) {
    const wide = i % 4 === 1 ? 0.16 : 0.1;
    patch(wall, [u, u + wide], [y[0], y[1] - 0.02], v + 0.02);
  }
}

/** A long window with a white panel across its middle, and a hood. */
function ribbon(wall: Elevation, hole: Opening, seed: number) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [sill, head] = hole.y;
  const middle = sill + (head - sill) * 0.52;

  panes(wall, hole, -0.32, {
    rooms: Math.max(1, Math.round((r - l) / 4.4)),
    frames: Math.round((r - l) / 1.7) - 1,
    frame: 0x707070,
    lit: 0.4,
    seed,
  });

  b.use(WHITE);
  bar(wall, [l, r], around(middle, 0.22), -0.1, -0.32);
  bar(wall, [l, r], [head - 0.02, head + 0.1], 0.32, -0.32);
}

/** The long side towards Cotton. */
function northSide(b: ModelBuilder) {
  const wall = side(b, [NORTH, EAST], [NORTH, WEST]);
  const across = ([v, y]: Span): Span => [EAST - v, y];

  const top: Opening = { u: [26, 39.6], y: [14.3, 16.3] };
  const middle: Opening = { u: [26, 59.3], y: [10, 12.05] };
  const low: Opening = { u: [47, 59.3], y: [6.15, 8.1] };

  b.use(CONCRETE);
  wall.skin([26, wall.length], [3.6, 13.5], 0, [middle, low], -0.32);
  wall.skin([26, 44.08], [13.5, 17], 0, [top], -0.32);
  patch(wall, [46.6, wall.length], [13.5, 15.3], 0);
  patch(wall, [9.6, 26], [15.4, 17], 0);

  const sloped = (points: Span[]) =>
    wall.face(
      points.map(([u, y]) => [u, y, 0] as const),
      [0, 0, 1]
    );

  sloped([
    [44.08, 13.5],
    [46.6, 13.5],
    [46.6, 15.9],
    [44.08, 17],
  ]);

  sloped([[0, 17], [44.08, 17], across(CREST[1]), across(CREST[0])]);
  grooved(wall, [44.4, 59.3], [12.3, 14.4], 0.02);
  grooved(wall, [47, 59.4], [3.6, 6.1], 0.02);

  [top, middle, low].forEach((hole, i) => ribbon(wall, hole, 10 + i));

  // Its joints.
  b.use(0x808080);

  for (const u of [5.4, 10.6, 16, 21.3, 26.6, 32, 37.4])
    patch(wall, [u, u + 0.05], [17, 21.2 - u * 0.062], 0.015);

  // The corner by the harbour is glass and grooved panels, floor by floor.
  const corner = side(b, [NORTH - 3.2, EAST - 0.1], [NORTH - 0.02, EAST - 0.1]);

  for (const [i, [sill, head, panel]] of [
    [14.9, 16.95, 12.7],
    [11.1, 12.7, 9.2],
    [7.3, 9.2, 3.9],
  ].entries())
    for (const [face, span] of [
      [wall, [0, 9.7]],
      [corner, [0, corner.length]],
    ] as const) {
      const long = face === wall;

      panes(face, { u: [span[0], span[1]], y: [sill, head] }, -0.12, {
        rooms: long ? 3 : 1,
        frames: long ? 6 : 1,
        frame: 0x707070,
        tones: TINT,
        lit: 0.5,
        seed: 40 + i,
      });

      grooved(face, [span[0], span[1]], [panel, sill], 0);

      if (!long) continue;
      b.use(WHITE);
      bar(face, [0.2, 9.6], [head - 0.55, head - 0.42], 0.75);
      bar(face, [0.2, 9.6], [head - 1.25, head - 1.12], 0.55);
    }

  // The glass stair that leans on this side.
  const [near, far]: Span = [1.8, 17.9];
  const out = 15.6;

  const box = [
    side(b, [NORTH, far], [out, far]),
    side(b, [out, far], [out, near]),
    side(b, [out, near], [NORTH, near]),
  ];

  box.forEach((face, k) => {
    for (const [i, y] of [8.7, 12.1].entries())
      panes(face, { u: [0, face.length], y: [y, y + 2.95] }, 0, {
        rooms: k === 1 ? 4 : 1,
        frames: k === 1 ? 8 : 1,
        frame: GREEN,
        tones: TINT,
        lit: 0.7,
        glow: 0x80,
        seed: 60 + k * 3 + i,
      });

    b.use(0x949494);

    for (const y of [8.3, 11.65, 15.05])
      bar(face, [-0.05, face.length + 0.05], [y, y + 0.45], 0.06, -0.2);
  });

  b.use(ROOF);
  deck(b, [NORTH, out], [near, far], 15.4);
}

/** The side towards Laby. */
function southSide(b: ModelBuilder) {
  const wall = side(b, [SOUTH, -30.4], [SOUTH, 26.2]);

  const holes: Opening[] = [
    { u: [23, 52.8], y: [14.3, 16.1] },
    { u: [3, 52.8], y: [10.2, 12] },
    { u: [3, 52.8], y: [6.1, 7.9] },
  ];

  b.use(0x929292);
  wall.skin([0, wall.length], [-7.5, 16.3], 0, holes, -0.3);

  wall.face(
    [
      [6, 16.3, 0],
      [wall.length, 16.3, 0],
      [wall.length, 20.2, 0],
    ],
    [0, 0, 1]
  );

  holes.forEach((hole, i) =>
    panes(wall, hole, -0.3, {
      rooms: 11,
      frames: Math.round((hole.u[1] - hole.u[0]) / 1.65) - 1,
      frame: 0x808080,
      seed: 90 + i,
    })
  );

  b.use(DARK, 0x141414);
  patch(wall, [3, 11], [-5.6, -1.2], 0.02);
  b.use(0x767676);

  for (const y of [4.6, 9, 13])
    patch(wall, [0, wall.length], [y, y + 0.05], 0.015);

  for (const u of [8, 14.6, 21.2, 27.8, 34.4, 41, 47.6, 53.4])
    for (const y of [
      [4.6, 6],
      [8, 10.1],
      [12.1, 14.2],
    ] as const)
      patch(wall, [u, u + 0.05], y, 0.015);

  b.use(WHITE);

  wall.face(
    [
      [0, 16.3, 0.05],
      [6, 16.3, 0.05],
      [6, 16.55, 0.05],
      [0, 16.55, 0.05],
    ],
    [0, 0, 1]
  );
}

/** The front to the road: timber fins in a frame, over an open foot. */
function westFront(b: ModelBuilder) {
  const front = side(b, [NORTH, WEST], [STEP, WEST]);
  const { length } = front;

  b.use(CONCRETE);
  front.block([0, 0.5], [3.6, 15.3], 0.12, -1.6);
  b.use(WHITE);
  front.block([0, length + 0.05], [14.95, 15.4], 0.3, -1.6);
  front.block([length - 0.3, length + 0.05], [6.8, 15.3], 0.3, -1.6);

  panes(front, { u: [0.5, length - 0.3], y: [8.2, 14.95] }, -1.1, {
    rooms: 9,
    frames: 10,
    rails: [11.6],
    lit: 0.55,
    seed: 120,
  });

  panes(front, { u: [0.5, length - 0.3], y: [5, 8.2] }, -0.5, {
    rooms: 5,
    frames: 11,
    rails: [7.2],
    frame: GREEN,
    tones: TINT,
    lit: 0.6,
    seed: 130,
  });

  b.use(GREEN);
  bar(front, [0.5, length], [3.6, 5], -0.2, -1);
  bar(front, [0.5, length], [8.05, 8.35], -0.3, -1.1);

  // Timber, with a white edge to every one, long and short by turns.
  const FINS = 11;

  for (let i = 0; i < FINS; i++) {
    const u = 1.5 + (i * (length - 2.6)) / (FINS - 1);

    for (const [at, y] of [
      [u, [8, 14.9]],
      [u - 0.82, [8.7, 13.9]],
    ] as const) {
      if (at < 0.7) continue;
      b.use(TIMBER);
      front.block([at - 0.05, at + 0.05], y, 0.02, -0.75, "upright");
      b.use(WHITE);
      patch(front, [at - 0.07, at + 0.07], y, 0.05);
    }
  }

  b.use(WHITE);
  bar(front, [0.6, length - 0.3], [13.7, 13.85], 0, -0.1);

  // The frame's far side, and the wall set back behind it.
  const [ground, terrace] = [-7.5, -0.75];
  const back = side(b, [STEP, -31.55], [SOUTH, -31.55]);
  b.use(CONCRETE);
  patch(back, [0, 1.6], [3.6, 16.3], 0);
  patch(back, [5.45, back.length], [ground, 16.4], 0);
  patch(back, [1.6, 5.45], [14.1, 16.4], 0);
  back.block([5.4, 5.55], [ground, 14.2], 0.08, -0.5);

  panes(back, { u: [1.6, 5.45], y: [-3, 14.1] }, -0.45, {
    frames: 2,
    rails: [0.8, 4.4, 7.2, 10.6],
    frame: GREEN,
    lit: 1,
    glow: 0x54,
    seed: 141,
  });

  b.use(CONCRETE);
  patch(side(b, [STEP, -31.5], [STEP, WEST]), [0, 2.8], [3.6, 15.3], 0);

  // Under it: the soffit, the glass set back round the café, slim columns, and
  // the terrace they stand on.
  b.use(0x9a9a9a);
  deck(b, [STEP, NORTH], [WEST, -19], 3.6, false);

  for (const [i, wall] of [
    side(b, [6.6, -30], [SOUTH + 0.2, -30]),
    side(b, [6.6, -19], [6.6, -30]),
  ].entries())
    panes(wall, { u: [0, wall.length], y: [terrace, 3.6] }, 0, {
      rooms: 5,
      frames: 9,
      rails: [2.3],
      frame: 0x8c8c8c,
      lit: 0.9,
      glow: 0x90,
      seed: 150 + i,
    });

  b.use(WHITE);
  b.sides = 8;

  for (const [u, v] of [
    [12.2, -33.4],
    [12.2, -26.6],
    [6, -33.4],
    [-0.6, -33.4],
  ])
    b.cylinder(at(u, v, u < 5 ? ground : terrace), at(u, v, 3.6), 0.14);

  // The terrace keeps back from the service road, which comes close at one end.
  b.use(PLINTH);
  block(b, [5, 13.6], [-34.5, -18.5], [ground, terrace]);
  block(b, [SOUTH, 5], [-30.6, -18.5], [ground, terrace]);

  // The building's own board, by the steps.
  const board = side(b, [10.9, -34.5], [8.7, -34.5]);
  b.use(0x484848);
  board.block([0, 2.2], [-0.4, 1.1], 0.1, 0.02);
  b.use(0xd0d0d0);

  for (const [i, line] of ["Alan", "MacDiarmid", "Building"].entries())
    board.letters(
      line,
      [0.28 + widthOf(line) * 0.12, 0.66 - i * 0.32, 0.11],
      0.24,
      { depth: 0.01, flat: true }
    );
}

/** The front to the harbour: a tall frame of glass on slim columns. */
function eastFront(b: ModelBuilder) {
  // The blank stair tower beside it.
  const tower = side(b, [SOUTH, 26.2], [STEP, 26.2]);
  b.use(CONCRETE);

  tower.skin(
    [0, tower.length],
    [-2.6, 20.2],
    0,
    [{ u: [4.2, 4.85], y: [0.4, 18] }],
    -0.4
  );

  b.use(DARK, 0x202020);
  patch(tower, [4.2, 4.85], [0.4, 18], -0.4);

  for (const [i, y] of [3.2, 7, 10.8, 14.6].entries())
    panes(tower, { u: [6.2, 7.5], y: [y, y + 1.7] }, 0.02, {
      frames: 0,
      lit: 0.5,
      seed: 170 + i,
    });

  const front = side(b, [STEP, EAST], [NORTH, EAST]);
  const { length } = front;
  const [low, high]: Span = [3.9, 21.35];
  const [left, right]: Span = [0.95, 14.2];

  b.use(FRAME);
  front.block([0, left], [low, high], 0.1, -1.6);
  front.block([0, length], [20.75, high], 0.1, -1.8);
  front.block([right, right + 0.9], [low, 17.6], 0.1, -0.6);
  front.block([0, right + 0.9], [low, 5.1], 0.1, -0.6);
  front.block([left, right + 0.9], [16.9, 17.6], 0.1, -1.8);
  b.use(WHITE);
  front.block([length - 0.5, length + 0.02], [16.95, high], 0.12, -1.8);
  front.block([right + 0.9, length], [16.95, 17.7], 0.06, -1.8);

  // The plant floor, behind its louvres.
  b.use(LOUVRE);
  patch(front, [left, length - 0.5], [17.6, 20.75], -1.6);
  b.use(0x3a3a3a);

  for (let u = left + 0.4; u < length - 0.6; u += 0.8)
    patch(front, [u, u + 0.3], [17.65, 20.7], -1.55);

  // Three floors of glass, each with a pale panel under it and three shades.
  for (const [i, floor] of [13.1, 9.2, 5.1].entries()) {
    b.use(0x888888);
    patch(front, [left, right], [floor, floor + 0.85], -0.25);

    panes(front, { u: [left, right], y: [floor + 0.85, floor + 3.9] }, -0.25, {
      rooms: 4,
      frames: 7,
      rails: [floor + 2],
      frame: 0x6a6a6a,
      tones: TINT,
      lit: 0.5,
      seed: 180 + i,
    });

    b.use(WHITE);

    for (const y of [0.85, 1.95, 3.15])
      front.block(
        [left - 0.15, right + 0.15],
        [floor + y, floor + y + 0.13],
        0.72,
        -0.2
      );
  }

  // The open foot.
  b.use(0x9a9a9a);
  deck(b, [STEP, NORTH], [17, EAST], low, false);
  const foot = side(b, [STEP, 20.4], [NORTH + 4, 20.4]);

  panes(foot, { u: [0.2, foot.length - 0.2], y: [-1.7, low] }, 0, {
    rooms: 6,
    frames: 11,
    rails: [1],
    frame: 0x8c8c8c,
    tones: TINT,
    lit: 0.85,
    glow: 0x90,
    seed: 200,
  });

  b.use(CONCRETE);
  patch(side(b, [STEP, 26.2], [STEP, 20.4]), [0, 5.8], [-2.6, low], -0.02);
  b.use(WHITE);

  for (const u of [3.4, 7.9, 10.3, 14.9])
    post(front, [u, -1], [-2.6, low], 0.17);

  rod(b, front.at([16.8, -2.6, -0.6]), front.at([18, low, -3.4]), 0.12);
  rod(b, front.at([17.6, -2.6, -0.6]), front.at([15.4, low, -3.4]), 0.12);
}

/** The roofs, stepping up to the harbour, and what's on them. */
function roofs(b: ModelBuilder) {
  // The low strip along the south side.
  b.use(ROOF);
  deck(b, [SOUTH, -4.4], [-31.5, -24.4], 16.3);

  sheet(b, [
    at(SOUTH, -24.4, 16.3),
    at(-4.4, -24.4, 16.3),
    at(-4.4, 26.2, 20.1),
    at(SOUTH, 26.2, 20.1),
  ]);

  deck(b, [STEP, NORTH], [WEST, -18.7], 15.1);

  // The ledge round the raised part.
  sheet(b, [
    at(12, EAST, 21.4),
    at(NORTH, EAST, 21.4),
    at(NORTH, -11.8, 19),
    at(12, -11.8, 19),
  ]);

  sheet(b, [
    at(12, -11.8, 19),
    at(NORTH, -11.8, 19),
    at(NORTH, -18.9, 15.9),
    at(12, -18.9, 15.9),
  ]);

  /** The raised roof's line, by the harbour, at the bend and at its foot. */
  const line: readonly Span[] = [
    [26.6, 23.8],
    [-10.4, 20.6],
    [-19, 15.9],
  ];

  const [near, far]: Span = [-4.5, 12.1];
  b.use(0xbcbcbc);

  for (const [i, to] of line.slice(1).entries()) {
    const from = line[i];

    sheet(b, [
      at(near, from[0], from[1]),
      at(far, from[0], from[1]),
      at(far, to[0], to[1]),
      at(near, to[0], to[1]),
    ]);
  }

  // Glass all round under it, but for the steep end.
  const north = side(b, [far, 26.6], [far, -10.4]);
  const count = 8;

  for (let i = 0; i < count; i++) {
    const [p, q] = [i, i + 1].map((k) => (north.length * k) / count);

    const [low, high] = [
      (u: number) => 21.5 - u * 0.0615,
      (u: number) => 23.5 - u * 0.0865,
    ];

    const lit = i % 3 === 1;
    b.use(lit ? 0x505050 : 0x444444, lit ? 0x3c3c3c : 0x0c0c0c);

    north.face(
      [
        [p, low(p), 0],
        [q - 0.12, low(q - 0.12), 0],
        [q - 0.12, high(q - 0.12), 0],
        [p, high(p), 0],
      ],
      [0, 0, 1]
    );
  }

  b.use(WHITE);

  north.face(
    [
      [-0.1, 23.45, 0.12],
      [north.length, 20.25, 0.12],
      [north.length, 20.6, 0.12],
      [-0.1, 23.8, 0.12],
    ],
    [0, 0, 1]
  );

  const steep = [
    at(far, -10.4, 20.6),
    at(far, -10.4, 18.8),
    at(far, -19, 15.8),
    at(far, -19, 15.9),
  ];

  b.polygon(at(0, -14, 17), steep);

  const east = side(b, [near, 26.6], [far, 26.6]);
  b.use(LOUVRE);
  patch(east, [0, east.length], [20, 23.4], 0);
  b.use(WHITE);
  east.block([-0.1, east.length + 0.1], [23.4, 23.85], 0.25, -0.2);

  // The south side of it, over the strip.
  b.use(0x949494);

  b.polygon(at(0, 0, 18), [
    at(near, 26.6, 20),
    at(near, 26.6, 23.8),
    at(near, -10.4, 20.6),
    at(near, -19, 15.9),
  ]);

  // Solar panels down the steep end.
  const slope = (v: number) => 20.6 - ((-10.4 - v) * 4.7) / 8.6 + 0.12;

  for (const u of [-2.6, 0.7, 4, 7.3, 10.4]) {
    b.use(0x3c3c3c);

    sheet(b, [
      at(u - 0.85, -11.2, slope(-11.2)),
      at(u + 0.85, -11.2, slope(-11.2)),
      at(u + 0.85, -17.8, slope(-17.8)),
      at(u - 0.85, -17.8, slope(-17.8)),
    ]);

    b.use(0x707070);

    for (const v of [-13.4, -15.6])
      sheet(b, [
        at(u - 0.85, v, slope(v) + 0.02),
        at(u + 0.85, v, slope(v) + 0.02),
        at(u + 0.85, v - 0.09, slope(v - 0.09) + 0.02),
        at(u - 0.85, v - 0.09, slope(v - 0.09) + 0.02),
      ]);
  }

  // Four white vents in a row behind them, their tops cut on a slant.
  for (const u of [-1, 2.3, 5.6, 8.9]) {
    b.use(0xd0d0d0);

    b.loft(
      [-8.8, -2.6].map((v): Vec[] => [
        at(u - 0.62, v, 20.4),
        at(u + 0.62, v, 20.4),
        at(u + 0.62, v, 24.1),
        at(u - 0.62, v, 25),
      ])
    );

    b.use(0x808080);
    const face = side(b, [u + 0.64, -2.6], [u + 0.64, -8.8]);

    for (const y of [22.1, 22.7, 23.3])
      patch(face, [0.3, 5.9], [y, y + 0.2], 0);
  }
}

/** The glass way through to Cotton, under a flat white roof. */
function link(b: ModelBuilder) {
  const far = 21.06;
  const [west, east]: Span = [-21, 18.7];

  for (const [i, wall] of [
    side(b, [far, west + 1], [NORTH, west + 1]),
    side(b, [NORTH, east - 0.6], [far, east - 0.6]),
  ].entries()) {
    panes(wall, { u: [0, wall.length], y: [-1, 7.9] }, 0, {
      rooms: 3,
      frames: 5,
      rails: [2.6, 5.2],
      frame: GREEN,
      tones: TINT,
      lit: 1,
      glow: 0x88,
      seed: 220 + i,
    });

    b.use(PLINTH);
    bar(wall, [0, wall.length], [-3.4, -1], 0.05, -0.2);
  }

  b.use(WHITE);
  block(b, [NORTH, far], [west, east], [7.9, 8.6]);
  block(b, [11.5, 15.4], [-25.4, west + 1], [3, 3.35]);

  // A lower one by the harbour, over the foot's glass.
  block(b, [NORTH - 0.4, 17.6], [east - 0.2, 26.8], [5.4, 6.2]);

  const low = side(b, [17.2, 20.4], [17.2, east - 0.6]);
  b.use(DARK, 0x1c1c1c);
  patch(low, [0, low.length], [-2, 5.4], 0);

  b.use(WHITE);
  b.cylinder(at(17, 26, -2.6), at(17, 26, 5.4), 0.12);
}

export const alanMacDiarmid: Civic = {
  id: "alan-mac-diarmid",
  name: "Alan MacDiarmid Building",
  osm: 38099461,
  site: [1748036.8, 5427479.2, 105.6],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-14.6, -36],
        [22, -36],
        [22, 29.5],
        [-14.6, 29.5],
      ]),
      high: 40,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    northSide(b);
    southSide(b);
    westFront(b);
    eastFront(b);
    roofs(b);
    link(b);

    return { solid: b.build() };
  },
};

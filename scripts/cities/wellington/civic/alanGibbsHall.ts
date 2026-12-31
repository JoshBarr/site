import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import { CONCRETE, METAL, paned, ribbed } from "./collegeParts";
import type { Elevation, Span } from "./elevation";
import { railing } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Wellington College's Alan Gibbs Centre, its memorial hall and performing
// arts rooms, by architecture + and opened in 2018: a low dark box of ribbed
// metal with pale fins stepping down it, and deep porches lined in bronze.
//
// Its north-east and north-west sides are from architecture +'s photos for the
// New Zealand Institute of Architects' awards in 2019 and So technical
// restrictions' of September 2025 on Wikimedia Commons. The other two sides,
// the folds of the roof and the windows by the ground are off the council's
// textured model of 2022 and its aerials of 2025. How deep the porches go, and
// the east corner behind Firth Hall, are guesses. The memorial window's glass
// is left plain.

const { at, place, side } = axes(156.02, [19.5, 16.444]);

const LONG = 40.6;
const WIDE = 35.1;
const FOOT = -2.4;
const TOP = 7.7;

const BRONZE = 0x5e5e5e;
const SEAM = 0x4c4c4c;
const FIN = 0x9c9c9c;
const SOFFIT = 0x666666;

/** The roof: level at its corners, and dipping to the middle of the back. */
const roofAt = (u: number, v: number) =>
  Math.max(
    TOP - (1.1 * u) / LONG,
    TOP - (1.1 * v) / 10.7,
    TOP - (1.1 * (WIDE - v)) / 9.8
  );

/** Bronze boards, in a wall that's anywhere. */
function boards(wall: Elevation, span: Span, height: Span, v = 0) {
  ribbed(wall, span, height, {
    tone: BRONZE,
    rib: SEAM,
    every: 0.42,
    wide: 0.035,
    v,
  });
}

/** Ribs with fins on them, each a rib along from the one over it. */
function finned(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  ribbed(wall, [l, r], [low, high], { every: 0.34, wide: 0.1 });
  const { b } = wall;
  const tall = 1.62;
  b.use(FIN);

  for (let u = l - 1.2; u < r; u += 1.02)
    for (let row = 0; row < 5; row++) {
      const s = u + row * 0.34 + 0.17;

      if (s < l + 0.1 || s > r - 0.1) continue;

      const top = high - 0.1 - row * tall;
      const foot = Math.max(top - tall, low + 0.1);

      if (top - foot > 0.3)
        wall.block(around(s, 0.035), [foot, top], 0.13, 0, "upright");
    }
}

/** A room cut into the box: its ceiling and its floor. */
function room(b: ModelBuilder, plan: readonly Place[], floor: number, y = 7.2) {
  b.use(SOFFIT);
  sheet(
    b,
    plan.map(([u, v]) => at(u, v, y)),
    false
  );
  b.use(0x8c8c8c);
  sheet(
    b,
    plan.map(([u, v]) => at(u, v, floor))
  );
}

/** A pair of steel doors with a pull on each. */
function doors(wall: Elevation, s: number, floor: number) {
  const { b } = wall;
  b.use(0x8a8a8a);
  patch(wall, around(s, 0.85), [floor, floor + 2.5], 0.04);
  b.use(0x4a4a4a);
  patch(wall, around(s, 0.015), [floor, floor + 2.5], 0.05);
  b.use(0xb0b0b0);
  patch(wall, around(s + 0.15, 0.025), [floor + 0.7, floor + 1.7], 0.07);
}

/** The front to the drive: a porch at one end, and the way in at the other. */
function front(b: ModelBuilder) {
  const wall = side(b, [0, 0], [0, WIDE]);
  const plinth = -0.75;

  ribbed(wall, [0, 0.6], [plinth, 7.52], { every: 0.3 });
  finned(wall, [5.2, 16], [plinth, 7.52]);
  finned(wall, [18.5, 29.3], [plinth, 7.52]);
  ribbed(wall, [33.9, WIDE], [plinth, 7.52], { every: 0.34 });

  b.use(CONCRETE);

  for (const [l, r] of [
    [-0.06, 0.6],
    [5.2, 29.3],
    [33.9, WIDE + 0.06],
  ])
    wall.block([l, r], [FOOT, plinth], 0.08, 0);

  // The memorial window, from the ground to the roof.
  b.use(0x6c6c6c, 0x3c3c3c);
  patch(wall, [16, 18.5], [plinth, 7.52], -0.08);
  b.use(0x444444);

  for (const y of [plinth + 0.05, 0.75, 6, 7.35])
    patch(wall, [16, 18.5], around(y, 0.05), -0.04);

  for (const s of [16.05, 17.25, 18.45])
    patch(wall, around(s, 0.04), [plinth, 7.52], -0.03);

  // The corner porch: steps, and a wall that turns in from the front.
  const floor = -0.95;

  const plan: Place[] = [
    [0, 0.6],
    [0, 5.2],
    [3.4, 4.1],
    [4.4, 0.6],
  ];

  room(b, plan, floor);

  const inner = [
    [plan[1], plan[2]],
    [plan[2], plan[3]],
    [plan[3], plan[0]],
  ] as const;

  // Seen from the porch, each runs the other way.
  inner.forEach(([from, to], i) => {
    const lining = side(b, to, from);
    boards(lining, [0, lining.length], [floor, 7.2]);

    if (i < 2) doors(lining, lining.length * (i ? 0.62 : 0.5), floor);
  });

  b.use(0x949494);

  for (let k = 0; k < 5; k++)
    wall.block([0.6, 5.2], [FOOT, floor - k * 0.17], k * 0.32 + 0.02, 0);

  b.use(0xa8a8a8);
  railing(b, [at(-1.3, 2.9, floor - 0.8), at(0.4, 2.9, floor)], {
    high: 1,
    every: 9,
    under: [],
    radius: 0.035,
  });

  entrance(b, wall);
}

/** The way in, set back under a balcony, behind bars with fins on them. */
function entrance(b: ModelBuilder, wall: Elevation) {
  const span: Span = [29.3, 33.9];
  const back = -2.3;
  const floor = -0.95;

  room(
    b,
    [
      [0, span[0]],
      [0, span[1]],
      [-back, span[1]],
      [-back, span[0]],
    ],
    floor
  );

  paned(wall, span, [floor, 2.7], {
    v: back,
    across: [0.26, 0.5, 0.74],
    bars: [0.66],
    frame: 0x6a6a6a,
    seed: 91,
    lit: 1,
  });
  paned(wall, span, [3.2, 7.2], {
    v: back,
    across: 3,
    bars: [0.3, 0.62],
    frame: 0x6a6a6a,
    seed: 93,
    lit: 1,
  });

  for (const [from, to] of [
    [
      [-back, span[0]],
      [0, span[0]],
    ],
    [
      [0, span[1]],
      [-back, span[1]],
    ],
  ] as const) {
    const cheek = side(b, to, from);
    boards(cheek, [0, cheek.length], [floor, 7.2]);
  }

  // The balcony, with its mesh.
  b.use(0x5a5a5a);
  bar(wall, span, [2.75, 3.15], -0.35, back);
  b.use(0x707070);
  patch(wall, span, [3.15, 4.35], -0.35);
  b.use(0x4c4c4c);
  wall.row(span, [3.15, 4.35], -0.34, 0.3, 0.1);
  b.use(FIN);

  for (const y of [2.5, 3.65, 4.8, 5.9, 7.0])
    wall.block(span, around(y, 0.035), -0.02, -0.09);

  for (let k = 0; k < 9; k++) {
    const s = span[0] + 0.25 + k * 0.51;
    const shift = [0, 0.55, 1.05][k % 3];

    for (const y of [2.25, 4.9])
      wall.block(
        around(s, 0.04),
        [y + shift, Math.min(y + shift + 1.6, 7.35)],
        0.1,
        -0.02
      );
  }

  // Up to it, a ramp and a step from the path.
  b.use(0x8c8c8c);
  wall.block([29.3, 33.9], [FOOT, floor], 1.6, 0);
  b.use(0x7a7a7a);
  wall.block([29.3, 33.9], [FOOT, floor - 0.2], 2.1, 0);
}

/** The side to Firth Hall's drive: a tall porch on slim columns. */
function drive(b: ModelBuilder) {
  const wall = side(b, [LONG, 0], [0, 0]);
  const s = (u: number) => LONG - u;
  const [l, r]: Span = [21.5, 33.2];
  const floor = -0.65;

  finned(wall, [r, LONG], [-0.95, 7.52]);
  ribbed(wall, [17, l], [-0.5, 7.52]);
  finned(wall, [9, 17], [-0.5, 7.52]);
  ribbed(wall, [2.4, 9], [FOOT, 7.52], { every: 0.5 });
  b.use(CONCRETE);
  wall.block([r, LONG + 0.06], [FOOT, -0.95], 0.08, 0);
  wall.block([9, l], [FOOT, -0.5], 0.08, 0);

  const plan: Place[] = [
    [s(r), 0],
    [s(r) + 1.6, 3.6],
    [s(l), 3.6],
    [s(l), 0],
  ];

  room(b, plan, floor, 5.75);

  const angled = side(b, plan[1], plan[0]);
  const back = side(b, [plan[2][0], 3.6], [plan[1][0], 3.6]);
  const glazed = side(b, plan[3], plan[2]);
  boards(angled, [0, angled.length], [floor, 5.75]);
  boards(back, [0, back.length], [floor, 5.75]);

  for (const u of [2.3, 5.6, 8.9]) doors(back, u, floor);

  // The foyer's glass and its doors, warm inside after dark.
  paned(glazed, [0, glazed.length], [floor, 5.7], {
    v: 0,
    across: 4,
    bars: [0.4, 0.62],
    frame: 0x4e4e4e,
    seed: 97,
    lit: 1,
  });

  // Over the porch, more bronze behind the columns, and a deep dark roof.
  const band: Span = [5.75, 7.4];
  boards(wall, [l, r], band, -0.4);
  b.use(SOFFIT);
  sheet(
    b,
    [
      at(s(l), 0, 7.4),
      at(s(l), 0.45, 7.4),
      at(s(r), 0.45, 7.4),
      at(s(r), 0, 7.4),
    ],
    false
  );
  b.use(0xa6a6a6);

  for (const u of [24.1, 27.2, 30.2, 33.1])
    wall.block(around(u, 0.11), [FOOT, 7.5], -0.02, -0.26);

  b.use(0x969696);
  wall.block([l, r], [FOOT, floor], 0.35, 0);
  wall.block([l, r], [FOOT, floor - 0.18], 0.7, 0);
}

/** The sides to the tower and to the theatre, which are plain. */
function behind(b: ModelBuilder) {
  const south = side(b, [0, WIDE], [LONG, WIDE]);
  ribbed(south, [0, LONG], [FOOT, 7.52], { every: 0.5, wide: 0.13 });

  for (const [l, r, panes] of [
    [5.2, 12.2, 5],
    [18.9, 21, 2],
    [25.2, 27.4, 2],
  ])
    paned(south, [l, r], [-0.25, 1.35], {
      across: panes,
      frame: 0x6a6a6a,
      seed: l * 3,
    });

  paned(south, [33, 34.1], [4, 5.4], { seed: 113 });

  const back = side(b, [LONG, WIDE], [LONG, 0]);
  const line = (s: number) => roofAt(LONG, WIDE - s) - 0.3;

  // Ribs up to the dip in the roof.
  b.use(METAL);

  for (const [l, r] of [
    [0, 9.8],
    [9.8, 24.4],
    [24.4, 26.2],
  ])
    back.face(
      [
        [l, FOOT, 0],
        [r, FOOT, 0],
        [r, line(r) + 0.15, 0],
        [l, line(l) + 0.15, 0],
      ],
      [0, 0, 1]
    );

  b.use(0x555555);

  for (let s = 0.4; s < 26; s += 0.5)
    patch(back, around(s, 0.06), [FOOT, line(s) + 0.15], 0.02);

  for (const [k, [l, r]] of [
    [10, 13.3],
    [13.5, 16.6],
    [16.8, 19.9],
    [20.1, 24.2],
  ].entries())
    paned(back, [l, r], [4.55, 6], {
      across: 3,
      frame: 0x5e5e5e,
      seed: k + 121,
    });

  b.use(FIN);
  bar(back, [9.8, 24.4], [6.05, 6.3], 0.5, 0);

  // The corner by Firth Hall is cut away, with one column at its edge.
  const cut: Place[] = [
    [LONG, 0],
    [LONG, 8.9],
    [LONG - 2.4, 8.9],
    [LONG - 2.4, 0],
  ];

  b.use(SOFFIT);
  sheet(
    b,
    cut.map(([u, v]) => at(u, v, 6.7)),
    false
  );
  const inner = side(b, cut[2], cut[3]);
  ribbed(inner, [0, inner.length], [FOOT, 6.75], { every: 0.5 });
  const cheek = side(b, cut[1], cut[2]);
  ribbed(cheek, [0, cheek.length], [FOOT, 6.75], { every: 0.5 });
  paned(inner, [2.2, 5.2], [3, 5.4], {
    across: 3,
    frame: 0x5e5e5e,
    seed: 131,
    lit: 1,
  });
  b.use(FIN);
  back.block(around(29, 0.1), [FOOT, 7], -0.05, -0.25);
}

/** The roof, its thin dark edge, and what stands on it. */
function top(b: ModelBuilder) {
  const [north, west, south, p, q, east]: Vec[] = [
    [0, 0],
    [0, WIDE],
    [LONG, WIDE],
    [LONG, WIDE - 9.8],
    [LONG, 10.7],
    [LONG, 0],
  ].map(([u, v]) => at(u, v, roofAt(u, v)));

  b.use(0x606060);
  sheet(b, [north, west, p, q]);
  sheet(b, [west, south, p]);
  sheet(b, [north, q, east]);

  // The edge hangs down over the tops of the walls.
  const rim: Place[] = [
    [0, 0],
    [0, WIDE],
    [LONG, WIDE],
    [LONG, WIDE - 9.8],
    [LONG, 10.7],
    [LONG, 0],
  ];

  b.use(METAL);

  rim.forEach((from, i) => {
    const to = rim[(i + 1) % rim.length];
    const edge = side(b, from, to);
    const [a, c] = [roofAt(...from), roofAt(...to)];

    edge.face(
      [
        [-0.14, a - 0.2, 0.14],
        [edge.length + 0.14, c - 0.2, 0.14],
        [edge.length + 0.14, c + 0.03, 0.14],
        [-0.14, a + 0.03, 0.14],
      ],
      [0, 0, 1]
    );

    // Its underside.
    b.quad(
      at(LONG / 2, WIDE / 2, 90),
      edge.at([0, a - 0.2, -0.05]),
      edge.at([edge.length, c - 0.2, -0.05]),
      edge.at([edge.length + 0.14, c - 0.2, 0.14]),
      edge.at([-0.14, a - 0.2, 0.14])
    );

    b.quad(
      at(LONG / 2, WIDE / 2, -90),
      edge.at([0, a, 0]),
      edge.at([edge.length, c, 0]),
      edge.at([edge.length + 0.14, c + 0.03, 0.14]),
      edge.at([-0.14, a + 0.03, 0.14])
    );
  });

  b.use(0x6c6c6c);

  for (let v = 1.4; v < WIDE; v += 1.9) {
    const fold =
      v < 10.7
        ? (LONG * v) / 10.7
        : v > WIDE - 9.8
          ? (LONG * (WIDE - v)) / 9.8
          : LONG;

    for (const [from, to] of [
      [0, fold],
      [fold, LONG],
    ])
      if (to - from > 0.1)
        sheet(b, [
          at(from, v - 0.04, roofAt(from, v) + 0.03),
          at(to, v - 0.04, roofAt(to, v) + 0.03),
          at(to, v + 0.04, roofAt(to, v) + 0.03),
          at(from, v + 0.04, roofAt(from, v) + 0.03),
        ]);
  }

  // Five vents in the middle, and two fans at the back.
  for (const [x, z, half, high, tone] of [
    [-0.3, -11.2, 0.55, 0.7, 0x8a8a8a],
    [-11, -6.5, 0.55, 0.7, 0x8a8a8a],
    [-3.3, -3.3, 0.55, 0.7, 0x8a8a8a],
    [5, 1, 0.55, 0.7, 0x8a8a8a],
    [-5.7, 5.8, 0.55, 0.7, 0x8a8a8a],
    [-3, 19.8, 0.32, 0.5, 0xb0b0b0],
    [-3.8, 22.9, 0.32, 0.5, 0xb0b0b0],
  ]) {
    b.use(tone);
    b.box([x - half, 6.6, z - half], [x + half, TOP + high, z + half]);
    b.use(0x4c4c4c);
    b.box(
      [x - half * 0.6, TOP + high, z - half * 0.6],
      [x + half * 0.6, TOP + high + 0.06, z + half * 0.6]
    );
  }
}

/** The school's name on a concrete wall by the way in, and the hall's. */
function signs(b: ModelBuilder) {
  const wall = side(b, [-0.7, 35.95], [-0.7, 40.7]);
  b.use(0x8e8e8e);
  wall.block([0, wall.length], [FOOT, 0.55], 0, -0.25);
  b.use(0x808080);

  for (const y of [-0.85, -0.4, 0.05])
    patch(wall, [0, wall.length], around(y, 0.012), 0.01);

  b.use(0x3a3a3a);
  wall.letters("Wellington College", [2.35, -0.32, 0.02], 0.37, {
    flat: true,
    weight: 0.14,
    depth: 0.02,
  });
  wall.letters(
    "Te Kāreti Tamatāne o Te Whanganui-a-Tara",
    [2.35, -0.68, 0.02],
    0.15,
    { flat: true, weight: 0.14, depth: 0.02 }
  );
  wall.letters("Founded 1867", [2.35, -0.95, 0.02], 0.13, {
    flat: true,
    weight: 0.14,
    depth: 0.02,
  });

  const board = side(b, [-4.4, 8], [-4.4, 11.4]);
  b.use(0xb8b8b8);
  board.block([0, board.length], [-1.75, -0.55], 0, -0.12);
  b.use(0x3e3e3e);

  for (const s of [0.3, board.length - 0.3])
    board.block(around(s, 0.05), [FOOT, -1.7], -0.03, -0.09, "upright");

  board.letters("Alan Gibbs Centre", [1.7, -1.05, 0.02], 0.27, {
    flat: true,
    weight: 0.16,
    depth: 0.02,
  });
  board.letters("Memorial Hall and Performing Arts", [1.7, -1.42, 0.02], 0.14, {
    flat: true,
    weight: 0.14,
    depth: 0.02,
  });
}

export const alanGibbsHall: Civic = {
  id: "alan-gibbs-hall",
  name: "Alan Gibbs Centre, Wellington College",
  osm: 640743624,
  site: [1749190.3, 5426017.4, 23.5],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [
        [-0.6, -0.35],
        [-0.6, WIDE + 0.6],
        [LONG + 0.6, WIDE + 0.6],
        [LONG + 0.6, -0.35],
      ].map(([u, v]) => place(u, v)),
      high: 9,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    front(b);
    drive(b);
    behind(b);
    top(b);
    signs(b);

    return { solid: b.build() };
  },
};

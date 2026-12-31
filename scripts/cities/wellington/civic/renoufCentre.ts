import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import { hip, laps, METAL, named, paned, slope, WHITE } from "./collegeParts";
import type { Elevation, Span } from "./elevation";
import { railing, spar } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Wellington College's Renouf Sports Centre, the new gymnasium of 1982, on the
// bank over the fields: a wide hall under a low hipped roof with a louvred
// lantern, and skirts of weathered boards round it that stand on posts where
// the bank falls away.
//
// The front, with its steep gable, is from So technical restrictions' photo of
// September 2025 on Wikimedia Commons. All the rest is off the council's
// textured model of 2022 and its aerials of 2025. The posts under the north
// side, the verandahs and the doors beside the gable are partly guessed, and
// the long south wall, in shade in every picture, is plain.

const frame = axes(105.04);
const { at, side } = frame;

type B = ModelBuilder;

const FOOT = -8.6;
const BOARD = 0x565656;
const LAP = 0x444444;
const CONCRETE = 0x8a8a8a;

/** The green the posts and beams are painted. */
const POST = 0x5e5e5e;

/** The hall's walls, and the lantern's. */
const HALL: readonly [Span, Span] = [
  [-7.9, 25.2],
  [-6.8, 14.4],
];

const LANTERN: readonly [Span, Span] = [
  [5.3, 11.55],
  [2.2, 5.5],
];

/** Corners from the north-west, each wall left to right. */
const round = ([u0, u1]: Span, [v0, v1]: Span): Place[] => [
  [u0, v0],
  [u0, v1],
  [u1, v1],
  [u1, v0],
];

function weathered(wall: Elevation, span: Span, height: Span, v = 0) {
  wall.b.use(BOARD);
  patch(wall, span, height, v);
  laps(wall, span, height, 0.24, { v: v + 0.012, tone: LAP, wide: 0.05 });
}

/** The hall: concrete panels, a hipped roof, and the lantern on top. */
function hall(b: B) {
  const eaves = round(...HALL);
  const tops = round(...LANTERN);

  eaves.forEach((from, i) => {
    const to = eaves[(i + 1) % 4];
    const wall = side(b, from, to);
    const { length } = wall;
    b.use(CONCRETE);
    patch(wall, [0, length], [FOOT, 7.1], 0);
    b.use(0x9a9a9a);
    bar(wall, [-0.1, length + 0.1], [5.85, 7.1], 0.12, 0);
    b.use(0x6e6e6e);

    for (let s = 0.2; s < length + 1; s += 4.15)
      wall.block(around(Math.min(s, length - 0.2), 0.17), [FOOT, 5.85], 0.1, 0);

    b.use(0x747474);

    for (const y of [1.6, 3.7]) patch(wall, [0, length], around(y, 0.02), 0.02);

    b.use(WHITE);
    bar(wall, [-0.25, length + 0.25], [7.08, 7.3], 0.25, 0);
    hip(b, frame, [from, to], [tops[i], tops[(i + 1) % 4]], [7.3, 9.45]);
  });

  // Six rooflights down the south slope.
  const [, south] = HALL[1];

  for (let k = 0; k < 6; k++) {
    const u = 0.8 + k * 3.2;

    for (const [half, far, tone, off] of [
      [0.75, 5.2, 0xaaaaaa, 0.05],
      [0.7, 4.3, 0x525252, 0.08],
    ]) {
      const [p, q] = [south - 2.5, south - far];
      const y = (v: number) => 7.3 + ((south - v) * 2.15) / (south - 5.5) + off;
      b.use(tone);
      sheet(b, [
        at(u - half, p, y(p)),
        at(u + half, p, y(p)),
        at(u + half, q, y(q)),
        at(u - half, q, y(q)),
      ]);
    }
  }

  // The lantern: louvres under a steep gable that runs with the hall.
  const sides = round(...LANTERN);

  sides.forEach((from, i) => {
    const wall = side(b, from, sides[(i + 1) % 4]);
    const { length } = wall;
    b.use(0x5a5a5a);
    patch(wall, [0, length], [9.2, 10.3], 0);
    laps(wall, [0, length], [9.4, 10.2], 0.2, { tone: 0x8a8a8a, wide: 0.08 });

    if (i % 2) return;

    b.use(0x5a5a5a);
    wall.face(
      [
        [0, 10.3, 0],
        [length, 10.3, 0],
        [length / 2, 11.9, 0],
      ],
      [0, 0, 1]
    );
    b.use(0x8a8a8a);

    for (const y of [10.55, 10.8, 11.05, 11.3])
      patch(
        wall,
        around(length / 2, ((11.9 - y) * length) / 3.4),
        around(y, 0.04),
        0.02
      );
  });

  const over = { deep: 0.14, every: 0.9 };
  slope(
    b,
    frame,
    [4.6, 12.2],
    [
      [1.8, 10.05],
      [3.85, 12.1],
    ],
    over
  );
  slope(
    b,
    frame,
    [4.6, 12.2],
    [
      [3.85, 12.1],
      [5.9, 10.05],
    ],
    over
  );
}

/** A window that's a slot, with a white sill. */
function slot(wall: Elevation, [l, r]: Span, y: number, seed: number) {
  paned(wall, [l, r], [y, y + 0.6], {
    across: Math.max(1, Math.round((r - l) / 1.3)),
    wide: 0.09,
    v: 0.03,
    seed,
  });
}

/** Boards that hang over the bank on posts, with the ground open below. */
function hung(b: B, wall: Elevation, foot: number, top: number, posts: number) {
  const { length } = wall;
  weathered(wall, [0, length], [foot + 0.3, top]);
  b.use(POST);
  bar(wall, [-0.05, length + 0.05], [foot, foot + 0.32], 0.06, -0.25);
  b.use(0x9a9a9a);

  for (let k = 0; k <= posts; k++)
    wall.block(
      around(0.15 + (k * (length - 0.3)) / posts, 0.11),
      [FOOT, foot],
      -0.05,
      -0.27,
      "upright"
    );

  b.use(0xb0b0b0);

  for (let k = 0; k <= posts; k++)
    patch(
      wall,
      around(0.15 + (k * (length - 0.3)) / posts, 0.06),
      [foot + 0.3, top],
      0.05
    );
}

/** The skirt along the north, and the box that stands out from it. */
function north(b: B) {
  const wall = side(b, [11.75, -11.2], [-5.85, -11.2]);
  hung(b, wall, 0.9, 4.15, 4);
  slot(wall, [0.7, 4], 3, 11);
  slot(wall, [8.2, 11.2], 2.7, 12);
  slot(wall, [15.6, 16.9], 2.7, 13);
  const end = side(b, [11.75, -6.8], [11.75, -11.2]);
  weathered(end, [0, end.length], [0.9, 4.2]);
  b.use(BOARD);
  end.face(
    [
      [0, 4.2, 0],
      [end.length, 4.2, 0],
      [0, 7.1, 0],
    ],
    [0, 0, 1]
  );
  b.use(CONCRETE);
  const behind = side(b, [11.75, -8.6], [-15, -8.6]);
  patch(behind, [0, behind.length], [FOOT, 1], 0);

  // Its floor, seen from the bank below.
  b.use(0x5a5a5a);
  sheet(
    b,
    [
      at(11.75, -11.2, 0.9),
      at(-13.3, -11.2, 0.9),
      at(-13.3, -8.6, 0.9),
      at(11.75, -8.6, 0.9),
    ],
    false
  );

  hip(
    b,
    frame,
    [
      [11.95, -11.75],
      [-13.1, -11.75],
    ],
    [
      [11.95, -6.8],
      [-7.9, -6.8],
    ],
    [4.25, 7.25]
  );
  b.use(WHITE);
  const gutter = side(b, [11.95, -11.75], [-13.1, -11.75]);
  bar(gutter, [0, gutter.length], [4.08, 4.28], 0.02, -0.5);

  // Two skylights.
  for (const [u, tone] of [
    [0.6, 0xb0b0b0],
    [-3.2, 0x4a4a4a],
  ]) {
    const y = (v: number) => 4.25 + ((v + 11.75) * 3) / 4.95 + 0.06;
    b.use(tone);
    sheet(b, [
      at(u, -9.9, y(-9.9)),
      at(u + 0.9, -9.9, y(-9.9)),
      at(u + 0.9, -9, y(-9)),
      at(u, -9, y(-9)),
    ]);
  }

  const box = round([-13.3, -5.85], [-14, -11.2]);
  const front = side(b, box[3], box[0]);
  hung(b, front, 0.4, 4.3, 2);
  slot(front, [0.6, 4.6], 2.5, 14);
  slot(front, [5.4, 6.9], 2.5, 15);

  for (const wall of [side(b, box[0], box[1]), side(b, box[2], box[3])]) {
    weathered(wall, [0, wall.length], [0.7, 4.3]);
    b.use(POST);
    bar(wall, [0, wall.length], [0.4, 0.72], 0.06, -0.2);
  }

  b.use(0x5a5a5a);
  sheet(
    b,
    box.map(([u, v]) => at(u, v, 0.4)),
    false
  );
  slope(
    b,
    frame,
    [-13.55, -5.6],
    [
      [-14.3, 4.5],
      [-11, 4.55],
    ],
    { every: 9 }
  );
}

/** The steep gable over the way in, with louvres up its middle. */
function gable(b: B) {
  const [n, s] = [-2.95, 1.15];
  const middle = -0.9;
  const front = side(b, [-17.4, n], [-17.4, s]);
  const { length } = front;

  const top = (at: number) =>
    4.35 + (2.55 * (2.05 - Math.abs(at - 2.05))) / 2.05;

  b.use(BOARD);
  front.face(
    [
      [0, -1.6, 0],
      [length, -1.6, 0],
      [length, top(length), 0],
      [length / 2, top(length / 2), 0],
      [0, top(0), 0],
    ],
    [0, 0, 1]
  );
  b.use(LAP);

  for (let y = 0.24; y < 6.4; y += 0.24) {
    const half = y < 4.35 ? 2.05 : (2.05 * (6.9 - y)) / 2.55;
    patch(front, around(2.05, half), around(y, 0.025), 0.012);
  }

  // Two posts, with louvres between them down to the door.
  b.use(POST);

  for (const at of [1.15, 2.95])
    front.block(around(at, 0.17), [-0.5, 5.75], 0.28, 0);

  bar(front, [0.98, 3.12], [5.1, 5.4], 0.3, 0);
  b.use(0x4e4e4e);
  patch(front, [1.32, 2.78], [2.4, 5.1], 0.06);
  laps(front, [1.32, 2.78], [2.4, 5.1], 0.27, {
    v: 0.1,
    tone: 0x808080,
    wide: 0.11,
  });
  paned(front, [1.32, 2.78], [0, 2.4], {
    v: 0.02,
    across: 2,
    bars: [0.85],
    frame: POST,
    seed: 21,
    lit: 1,
  });
  b.use(0xd0d0d0, 0x909090);
  front.disc(3.05, 4.4, 0.17, 0.32, { sides: 10 });

  for (const [from, to] of [
    [
      [-10, n],
      [-17.4, n],
    ],
    [
      [-17.4, s],
      [-10, s],
    ],
  ] as const) {
    const wall = side(b, from, to);
    weathered(wall, [0, wall.length], [-1.6, 4.5]);
  }

  // Its roof, with a deep white edge, runs back into the hall's.
  const run: Span = [-18.3, -7.2];
  const over = { deep: 0.3, every: 0.9 };
  slope(
    b,
    frame,
    run,
    [
      [-3.35, 4.45],
      [middle, 7.2],
    ],
    over
  );
  slope(
    b,
    frame,
    run,
    [
      [middle, 7.2],
      [1.55, 4.45],
    ],
    over
  );
}

/** Left of the gable: boards over a concrete foot, the name, and a stair. */
function left(b: B) {
  const wall = side(b, [-15.4, -8.6], [-15.4, -2.95]);
  const { length } = wall;
  weathered(wall, [0, length], [-0.75, 3.35]);
  b.use(CONCRETE);
  patch(wall, [0, length], [FOOT, -0.75], 0.02);
  named(wall, [0.35, 3.35], [-0.5, 0.02], ["Sports Centre"], 0.31);
  slot(wall, [0.6, 2.4], 1.15, 31);
  slot(wall, [2.9, 3.4], 1.15, 32);
  slot(wall, [2.4, 3.5], 2.1, 33);

  // The skirt's west slope, down over the stair's porch.
  hip(
    b,
    frame,
    [
      [-15.7, -12.4],
      [-15.7, -2.9],
    ],
    [
      [-7.9, -6.8],
      [-7.9, -2.9],
    ],
    [2.85, 7.25]
  );
  b.use(WHITE);
  const gutter = side(b, [-15.7, -12.4], [-15.7, -2.9]);
  bar(gutter, [0, gutter.length], [2.65, 2.88], 0.02, -0.4);

  // The porch: posts, a slotted beam, a white rail, and steps down the bank.
  const open = side(b, [-15.4, -12.2], [-15.4, -8.6]);
  b.use(0x7a7a7a);
  sheet(b, [
    at(-15.4, -12.2, -0.75),
    at(-15.4, -8.6, -0.75),
    at(-13.3, -8.6, -0.75),
    at(-13.3, -12.2, -0.75),
  ]);
  bar(open, [0, open.length], [-1.05, -0.75], 0.03, -2);
  const inner = side(b, [-13.3, -12.2], [-13.3, -8.6]);
  weathered(inner, [0, inner.length], [FOOT, 3.4]);
  b.use(POST);

  for (const s of [0.12, 1.9, open.length - 0.12])
    open.block(around(s, 0.1), [FOOT, 2.7], 0, -0.2);

  bar(open, [0, open.length], [2.15, 2.65], 0, -0.12);
  b.use(LAP);
  open.row([0.3, open.length - 0.2], [2.25, 2.5], 0.015, 0.34, 0.12);
  b.use(WHITE);

  for (const y of [-0.55, 0.2])
    bar(open, [0.2, 1.85], around(y, 0.05), -0.04, -0.12);

  open.row([0.25, 1.8], [-0.5, 0.15], -0.06, 0.24, 0.13);
  b.use(0x808080);

  for (let k = 0; k < 9; k++)
    open.block(
      [2, 3.4],
      [-1 - (k + 1) * 0.18, -0.95 - k * 0.18],
      0.3 + k * 0.3,
      k * 0.3
    );

  b.use(POST);

  for (const s of [1.95, 3.42])
    railing(b, [open.at([s, -0.75, 0]), open.at([s, -2.4, 2.8])], {
      high: 0.95,
      every: 1.4,
      under: [0.35, 0.65],
      radius: 0.035,
    });
}

/** Right of the gable: a low roof, a white clerestory over it, a verandah. */
function right(b: B) {
  const wall = side(b, [-15.4, 1.15], [-15.4, 7.5]);
  const { length } = wall;
  weathered(wall, [0, length], [-0.6, 3]);
  b.use(POST);
  patch(wall, [0.35, 1.3], [-0.1, 2.2], 0.03);
  paned(wall, [1.5, 2.1], [0.2, 2.2], { frame: POST, seed: 41 });
  paned(wall, [3.4, 5.6], [0.9, 2.1], { across: 3, frame: POST, seed: 42 });
  b.use(WHITE);
  spar(b, wall.at([0.2, -0.5, 0.1]), wall.at([0.2, 3, 0.1]), 0.05, 5);
  slope(
    b,
    frame,
    [-15.9, -13],
    [
      [1.1, 3.25],
      [12.5, 3.25],
    ],
    { every: 9 }
  );

  const upper = side(b, [-13.4, 0.9], [-13.4, 10.9]);
  b.use(WHITE);
  patch(upper, [0, upper.length], [3.2, 5.4], 0);
  laps(upper, [0, upper.length], [3.2, 5.4], 0.24, { tone: 0xaaaaaa, v: 0.01 });

  for (const [l, r, panes] of [
    [1.6, 4.4, 2],
    [4.7, 7.6, 3],
    [8, 9.4, 1],
  ])
    paned(upper, [l, r], [3.6, 5.15], { across: panes, seed: l * 60 });

  const cheek = side(b, [-13.4, 10.9], [-10.6, 10.9]);
  b.use(WHITE);
  patch(cheek, [0, cheek.length], [3.2, 5.4], 0);
  slope(
    b,
    frame,
    [-13.7, -10.4],
    [
      [0.5, 5.6],
      [11.1, 5.6],
    ],
    { every: 9 }
  );

  // Between that and the hall's eaves.
  hip(
    b,
    frame,
    [
      [-14.4, 1],
      [-14.4, 14.4],
    ],
    [
      [-7.9, 1],
      [-7.9, 14.4],
    ],
    [3.3, 7.3]
  );

  // The verandah at the south corner.
  const porch = round([-18, -15.4], [7.5, 12.3]);

  const [front, south, , north] = porch.map((from, i) =>
    side(b, from, porch[(i + 1) % 4])
  );

  for (const face of [front, south, north]) {
    b.use(POST);
    bar(face, [0, face.length], [2.4, 3.05], 0, -0.15);
    b.use(LAP);
    face.row([0.25, face.length - 0.2], [2.55, 2.85], 0.015, 0.34, 0.12);
  }

  b.use(POST);

  for (const s of [0.1, 2.4, front.length - 0.1])
    front.block(around(s, 0.1), [-1, 2.4], 0, -0.2);

  slope(
    b,
    frame,
    [-18.35, -15.3],
    [
      [7.2, 3.28],
      [12.7, 3.28],
    ],
    { every: 9 }
  );
  const inner = side(b, [-15.4, 7.5], [-15.4, 12.3]);
  weathered(inner, [0, inner.length], [-0.6, 3]);
  b.use(METAL);
  patch(inner, [1.4, 3.2], [-0.1, 2.1], 0.03);

  const end = side(b, [-15.4, 12.3], [-7.9, 12.3]);
  weathered(end, [0, end.length], [-1, 3.2]);
  b.use(BOARD);
  end.face(
    [
      [1, 3.2, 0],
      [end.length, 3.2, 0],
      [end.length, 7.2, 0],
    ],
    [0, 0, 1]
  );
}

/** The store at the east corner, with a wide dark door. */
function store(b: B) {
  const [n, s] = [7, 14.2];
  const face = side(b, [29.3, s], [29.3, n]);
  weathered(face, [0, face.length], [-1.6, 4.5]);
  b.use(WHITE);
  patch(face, [1.4, 5.1], [-0.4, 3.35], 0.03);
  b.use(0x3e3e3e);
  patch(face, [1.55, 4.95], [-0.4, 3.2], 0.05);
  laps(face, [1.55, 4.95], [-0.2, 3.2], 0.34, {
    v: 0.06,
    tone: 0x4c4c4c,
    wide: 0.04,
  });

  for (const [from, to, far] of [
    [[25.2, s], [29.3, s], true],
    [[29.3, n], [25.2, n], false],
  ] as const) {
    const end = side(b, from, to);
    weathered(end, [0, end.length], [-2.6, 4.5]);
    b.use(BOARD);
    end.face(
      [
        [0, 4.5, 0],
        [end.length, 4.5, 0],
        [far ? 0 : end.length, 7, 0],
      ],
      [0, 0, 1]
    );
  }

  hip(
    b,
    frame,
    [
      [29.7, 14.45],
      [29.7, 6.75],
    ],
    [
      [25.2, 14.45],
      [25.2, 6.75],
    ],
    [4.55, 7.3]
  );
  b.use(WHITE);
  const gutter = side(b, [29.7, 14.45], [29.7, 6.75]);
  bar(gutter, [0, gutter.length], [4.35, 4.58], 0.02, -0.4);
}

export const renoufCentre: Civic = {
  id: "renouf-centre",
  name: "Renouf Sports Centre, Wellington College",
  osm: 640767017,
  site: [1749288.1, 5426004, 35.2],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    hall(b);
    north(b);
    gable(b);
    left(b);
    right(b);
    store(b);

    return { solid: b.build() };
  },
};

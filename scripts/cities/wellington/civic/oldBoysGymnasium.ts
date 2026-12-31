import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import {
  dark,
  laps,
  METAL,
  named,
  paned,
  ribbed,
  slope,
  WHITE,
} from "./collegeParts";
import type { Elevation, Span } from "./elevation";
import { railing, spar } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Wellington College's Old Boys' Centre, which was its gymnasium from the
// 1960s, with the International Centre and the Frank Crist Centre built on to
// it: painted concrete block and ribbed metal over a dark foot, under pale
// roofs that rise and fall across all three.
//
// The fronts to the drive and the south wall's near end are from So technical
// restrictions' photos of September 2025 on Wikimedia Commons. The roofs, the
// north wall and the back are off the council's textured model of 2022 and its
// aerials of 2025: trees hide most of the gymnasium's back, so that's plain.
// How deep the International Centre's entry goes is a guess. A sponsor's sign
// is left out, and the scoreboard is blank.

const frame = axes(108);
const { at, place, side } = frame;

type B = ModelBuilder;

const FOOT = -3;
const PAINT = 0xb0b0b0;
const BASE = 0x4a4a4a;
const GREY = 0x767676;

const plain = (wall: Elevation, span: Span, height: Span, tone: number) => {
  wall.b.use(tone);
  patch(wall, span, height, 0);
};

/** Painted concrete blocks. */
function blocks(wall: Elevation, span: Span, [low, high]: Span) {
  plain(wall, span, [low, high], PAINT);
  laps(wall, span, [low, high], 0.4, { v: 0.01, tone: 0xa0a0a0, wide: 0.025 });
}

/** The gymnasium: a wide low gable, its eaves white underneath. */
function gymnasium(b: B) {
  const [west, east] = [-18.9, 7.6];
  const [north, south] = [-4.7, 13.7];
  const eaves = 4.18;
  const ridge = 6.72;
  const middle = 4.5;
  const front = side(b, [west, north], [west, south]);
  const right = side(b, [west, south], [east, south]);
  const back = side(b, [east, south], [east, north]);
  const left = side(b, [east, north], [west, north]);

  for (const wall of [front, right, back, left]) {
    const all: Span = [0, wall.length];
    plain(wall, all, [FOOT, 0.45], BASE);
    blocks(wall, all, [0.45, 2.85]);
    ribbed(wall, all, [2.85, eaves + 0.05], {
      tone: GREY,
      rib: 0x868686,
      every: 0.3,
      v: 0.03,
    });
  }

  for (const wall of [front, back]) {
    const { length } = wall;
    b.use(GREY);
    wall.face(
      [
        [0, eaves, 0.03],
        [length, eaves, 0.03],
        [length / 2, ridge, 0.03],
      ],
      [0, 0, 1]
    );
    b.use(0x868686);

    for (let s = 0.4; s < length; s += 0.3)
      patch(
        wall,
        around(s, 0.06),
        [
          eaves,
          ridge - (Math.abs(s - length / 2) * (ridge - eaves)) / (length / 2),
        ],
        0.05
      );

    b.use(0x5c5c5c);
    patch(wall, [0, length], [2.8, 2.9], 0.06);
  }

  // Vents, and the name by the corner.
  for (let k = 0; k < 8; k++) {
    const s = 1.1 + k * 2.32;
    b.use(0x8a8a8a);
    patch(front, [s, s + 0.5], [2.2, 2.48], 0.02);
    b.use(0x5a5a5a);

    for (const y of [2.27, 2.34, 2.41])
      patch(front, [s + 0.04, s + 0.46], around(y, 0.015), 0.03);
  }

  named(front, [2.4, 5.6], [1.4, 2.05], ["Old Boys' Centre"], 0.27);

  // Doors at the near end of the south wall.
  b.use(0x5e5e5e);
  patch(right, [3.2, 6], [-0.6, 2.8], 0.03);
  b.use(METAL);
  patch(right, around(4.6, 0.02), [-0.6, 2.8], 0.04);

  slope(
    b,
    frame,
    [-19.7, 8.2],
    [
      [-5.4, 4.6],
      [middle, 7.04],
    ],
    { deep: 0.3, every: 1.2 }
  );
  slope(
    b,
    frame,
    [-19.7, 8.2],
    [
      [middle, 7.04],
      [14.4, 4.6],
    ],
    { deep: 0.3, every: 1.2 }
  );
  b.use(0x8a8a8a);
  b.loft(
    [-14.2, -9.8].map((u) => [
      at(u, 2.9, 6.6),
      at(u, 4.4, 7),
      at(u, 4.3, 7.4),
      at(u, 3, 7.1),
    ])
  );

  // The stores along the back, half in the bank.
  const store: Place[] = [
    [7.6, -0.1],
    [7.6, 9.3],
    [10.5, 9.3],
    [10.5, -0.1],
  ];

  const wall = side(b, store[1], store[2]);
  blocks(wall, [0, wall.length], [FOOT, 3.4]);
  const far = side(b, store[2], store[3]);
  blocks(far, [0, far.length], [FOOT, 3.4]);
  const near = side(b, store[3], store[0]);
  blocks(near, [0, near.length], [FOOT, 3.4]);
  slope(
    b,
    frame,
    [7.6, 10.6],
    [
      [-0.2, 3.6],
      [9.4, 3.6],
    ],
    { every: 9 }
  );
}

/** The International Centre, under two roofs that drain to a gutter between. */
function international(b: B) {
  const valley = -12.9;
  const [west, east] = [-14.7, 3.8];

  const roofAt = (v: number) =>
    v > valley
      ? 2.62 + ((v - valley) * 1.82) / 7.6
      : 2.62 + ((valley - v) * 2.58) / 11.7;

  slope(
    b,
    frame,
    [west - 0.15, 3.9],
    [
      [valley, 2.62],
      [-4.8, 4.56],
    ]
  );
  slope(
    b,
    frame,
    [west - 0.15, 3.9],
    [
      [-24.62, 5.2],
      [valley, 2.62],
    ]
  );

  // The window wall, over a dark foot.
  const front = side(b, [west, -24.6], [west, -5.2]);
  const v = (s: number) => -24.6 + s;
  const under = (s: number) => roofAt(v(s)) - 0.24;
  const [sill, r] = [1.45, 8.6];
  plain(front, [0, r], [FOOT, sill], BASE);
  laps(front, [0, r], [-0.6, sill], 0.4, { v: 0.01, tone: 0x585858 });
  b.use(WHITE);
  front.face(
    [
      [0, sill, 0],
      [r, sill, 0],
      [r, under(r), 0],
      [0, under(0), 0],
    ],
    [0, 0, 1]
  );

  const bays = 8;

  for (let k = 0; k < bays; k++) {
    const [p, q] = [k, k + 1].map((i) => (i * r) / bays);
    let low = sill + 0.08;

    for (const row of [0.62, 1.4, 2.2, 3.4]) {
      const [a, c] = [under(p) - 0.12, under(q) - 0.12];
      const high = sill + row;
      dark(b, k * 11 + row * 100, 0.3);

      if (low < c - 0.15)
        front.face(
          [
            [p + 0.05, low, 0.02],
            [q - 0.05, low, 0.02],
            [q - 0.05, Math.min(high - 0.04, c), 0.02],
            [p + 0.05, Math.min(high - 0.04, a), 0.02],
          ],
          [0, 0, 1]
        );

      low = high + 0.04;
    }
  }

  // The panel with the name on, as far as the gutter.
  b.use(PAINT);
  front.face(
    [
      [r, FOOT, 0],
      [11.7, FOOT, 0],
      [11.7, under(11.7), 0],
      [r, under(r), 0],
    ],
    [0, 0, 1]
  );
  named(
    front,
    [r + 0.3, r + 2.5],
    [1.55, 2.2],
    ["International", "Centre"],
    0.25
  );
  b.use(WHITE);
  spar(
    b,
    at(west - 0.08, valley + 0.1, 0.4),
    at(west - 0.08, valley + 0.1, 2.4),
    0.06,
    5
  );
  b.use(0x8a8a8a);
  front.block([11.35, 11.9], [2.35, 2.7], 0.3, 0);

  // The entry, set back under a white beam that slopes up to the gym.
  const deep = 2.6;
  const inner = side(b, [west + deep, valley], [west + deep, -4.8]);
  const { length } = inner;
  const head = (s: number) => roofAt(valley + s) - 0.24;
  blocks(inner, [0, length], [0.4, 1.75]);
  b.use(WHITE);
  inner.face(
    [
      [0, 1.75, 0],
      [length, 1.75, 0],
      [length, head(length), 0],
      [0, head(0), 0],
    ],
    [0, 0, 1]
  );

  for (let k = 0; k < 6; k++) {
    const [p, q] = [k, k + 1].map((i) => 0.4 + (i * (length - 0.6)) / 6);
    dark(b, k * 19 + 7, 0.7);
    inner.face(
      [
        [p + 0.06, 1.87, 0.02],
        [q - 0.06, 1.87, 0.02],
        [q - 0.06, Math.max(head(q) - 0.16, 1.9), 0.02],
        [p + 0.06, Math.max(head(p) - 0.16, 1.9), 0.02],
      ],
      [0, 0, 1]
    );
  }

  b.use(BASE);
  patch(inner, [5.3, 6.3], [0.95, 2.95], 0.04);
  const cheek = side(b, [west, valley], [west + deep, valley]);
  plain(cheek, [0, cheek.length], [FOOT, 2.35], BASE);
  b.use(WHITE);
  front.face(
    [
      [11.7, under(11.7) - 0.3, 0.05],
      [19.6, under(19.6) - 0.34, 0.05],
      [19.6, under(19.6) + 0.05, 0.05],
      [11.7, under(11.7) + 0.02, 0.05],
    ],
    [0, 0, 1]
  );

  // The deck and the walls that hold it up, with rails and a step.
  const deck = side(b, [west - 1.9, -21], [west - 1.9, -5]);
  const high: Span = [10.4, 16];
  b.use(0x808080);
  sheet(b, [
    at(west - 1.9, -21, 0.4),
    at(west - 1.9, -5, 0.4),
    at(west + deep, -5, 0.4),
    at(west + deep, -21, 0.4),
  ]);
  sheet(b, [
    at(west - 1.9, -10.6, 0.95),
    at(west - 1.9, -5, 0.95),
    at(west + deep, -5, 0.95),
    at(west + deep, -10.6, 0.95),
  ]);
  b.use(BASE);
  patch(deck, [0, high[0]], [FOOT, 0.48], 0.02);
  bar(deck, high, [FOOT, 1.02], 0.02, -0.2);
  const end = side(b, [west, -21], [west - 1.9, -21]);
  patch(side(b, [-14.8, -21], [-16.6, -21]), [0, end.length], [FOOT, 0.48], 0);
  const rise = side(b, [west - 1.9, -10.6], [west + deep, -10.6]);
  patch(rise, [0, rise.length], [0.4, 1.02], 0);
  b.use(0x8a8a8a);
  deck.block([8.6, high[0]], [FOOT, -0.35], 0.75, 0);
  deck.block([8.9, high[0]], [FOOT, -0.05], 0.4, 0);

  b.use(0x9a9a9a);
  railing(b, [at(west - 1.8, -20.9, 0.48), at(west - 1.8, -10.6, 0.48)], {
    every: 1.7,
  });
  railing(b, [at(west - 1.8, -10.5, 1.02), at(west - 1.8, -5.1, 1.02)], {
    every: 1.8,
  });

  // The back, mostly bank, and the taller part with a machine room.
  const back = side(b, [east, -5.2], [east, -20.6]);
  b.use(GREY);
  back.face(
    [
      [0, FOOT, 0],
      [back.length, FOOT, 0],
      [back.length, roofAt(-20.6) - 0.1, 0],
      [-(valley + 5.2), 2.5, 0],
      [0, 4.2, 0],
    ],
    [0, 0, 1]
  );

  for (const s of [1.4, 4.2, 9.6, 12.4])
    paned(back, [s, s + 1.8], [1.4, 2.35], { across: 3, seed: s * 40 });

  const room: Place[] = [
    [-0.75, -25.1],
    [-0.75, -20.7],
    [3.7, -20.7],
    [3.7, -25.1],
  ];

  room.forEach((from, i) => {
    const wall = side(b, from, room[(i + 1) % 4]);
    ribbed(wall, [0, wall.length], [FOOT, 5.95], {
      tone: 0x7c7c7c,
      rib: 0x8a8a8a,
      every: 0.4,
    });
    b.use(0x7c7c7c);

    const [a, c] = [from[1], room[(i + 1) % 4][1]].map((z) =>
      z < -23 ? 7 : 6
    );

    wall.face(
      [
        [0, 5.9, 0],
        [wall.length, 5.9, 0],
        [wall.length, c, 0],
        [0, a, 0],
      ],
      [0, 0, 1]
    );
  });
  slope(
    b,
    frame,
    [-0.95, 3.9],
    [
      [-25.3, 7.24],
      [-20.45, 6.2],
    ]
  );
}

/** The Frank Crist Centre: two gables with a step between, and a canopy. */
function crist(b: B) {
  const [west, east] = [-21, -0.9];
  const [north, south] = [-40.7, -24.75];
  const front = side(b, [west, north], [west, south]);
  const s = (v: number) => v - north;

  const joint = s(-29.9);
  const headAt = (at: number) => 7.36 - ((at - s(-35.1)) * 2.26) / 10.35;

  // The north part: pale metal over white, with a big window to its roof.
  plain(front, [0, front.length], [FOOT, 3.1], PAINT);
  b.use(0x9c9c9c);
  front.face(
    [
      [0, 3.1, 0],
      [s(-35.1), 3.1, 0],
      [s(-35.1), 8.5, 0],
      [0, 6.5, 0],
    ],
    [0, 0, 1]
  );
  front.face(
    [
      [s(-35.1), 3.1, 0],
      [joint, 3.1, 0],
      [joint, headAt(joint), 0],
      [s(-35.1), 7.36, 0],
    ],
    [0, 0, 1]
  );
  b.use(METAL);
  front.face(
    [
      [joint, 2.95, 0.05],
      [front.length, 2.95, 0.05],
      [front.length, 5.1, 0.05],
      [joint, headAt(joint), 0.05],
    ],
    [0, 0, 1]
  );
  b.use(0x5a5a5a);

  for (let k = joint + 0.2; k < front.length; k += 0.28)
    patch(front, around(k, 0.04), [2.95, headAt(k)], 0.07);

  const big = [0.9, 2.8, 4.7, 6.6, 8.5, 10.4];
  const lid = (k: number) => Math.min(5.15 + k * 0.32, 7.6 - k * 0.12);
  b.use(METAL);
  front.face(
    [
      [0.8, 3.4, 0.04],
      [10.5, 3.4, 0.04],
      [10.5, lid(10.5), 0.04],
      [5.6, lid(5.6), 0.04],
      [0.8, lid(0.8), 0.04],
    ],
    [0, 0, 1]
  );

  big.slice(1).forEach((q, k) => {
    dark(b, k * 5 + 803, 0.5);

    for (const [low, high] of [
      [3.48, 4.45],
      [4.52, 9],
    ])
      front.face(
        [
          [big[k] + 0.05, low, 0.06],
          [q - 0.05, low, 0.06],
          [q - 0.05, Math.min(high, lid(q) - 0.08), 0.06],
          [big[k] + 0.05, Math.min(high, lid(big[k]) - 0.08), 0.06],
        ],
        [0, 0, 1]
      );
  });

  named(front, [0.25, joint - 0.1], [2.7, 3.24], ["Frank Crist Centre"], 0.34);
  paned(front, [3.1, 7.9], [0.3, 2.6], {
    across: 5,
    bars: [0.62],
    frame: METAL,
    seed: 811,
  });
  b.use(0x6e6e6e);
  patch(front, [joint + 0.15, joint + 0.85], [0.7, 2.85], 0.03);
  laps(front, [joint + 0.18, joint + 0.82], [0.75, 2.8], 0.16, {
    v: 0.04,
    tone: 0x8a8a8a,
  });
  b.use(0x3a3a3a);
  front.block([joint + 1.3, joint + 3.9], [3.75, 5.05], 0.2, 0.05);
  b.use(0x5c5c5c);

  for (const [l, r, low, high] of [
    [1.45, 2.45, 4.45, 4.85],
    [2.75, 3.75, 4.45, 4.85],
    [1.45, 2.45, 3.9, 4.25],
    [2.75, 3.75, 3.9, 4.25],
  ])
    patch(front, [joint + l, joint + r], [low, high], 0.22);

  entry(b, west, south);

  // North, along the bank, pale panels with a strip of glass at the top.
  const bank = side(b, [east, north], [west, north]);
  ribbed(bank, [0, bank.length], [FOOT, 6.5], {
    tone: 0x9c9c9c,
    rib: 0x868686,
    every: 2.5,
    wide: 0.05,
  });
  paned(bank, [0.6, bank.length - 0.6], [5.7, 6.35], {
    across: 9,
    frame: 0x8a8a8a,
    seed: 821,
  });
  paned(bank, [8.5, 9.7], [2.6, 3.7], { seed: 822 });
  paned(bank, [13, 14.2], [2.6, 3.7], { seed: 823 });

  // The end by the hill, with a stair up to a door.
  const hill = side(b, [east, south], [east, north]);
  const t = (v: number) => south - v;
  b.use(0x9c9c9c);
  hill.face(
    [
      [0, FOOT, 0],
      [hill.length, FOOT, 0],
      [hill.length, 6.5, 0],
      [t(-33.4), 9.1, 0],
      [0, 6.2, 0],
    ],
    [0, 0, 1]
  );
  b.use(BASE);
  patch(hill, [6, 7], [3.2, 5.3], 0.03);
  b.use(0x8a8a8a);
  hill.block([5.4, 8], [3.05, 3.2], 1.3, 0);
  railing(
    b,
    [
      hill.at([5.4, 3.2, 1.25]),
      hill.at([8, 3.2, 1.25]),
      hill.at([12.4, 0.6, 1.25]),
    ],
    { every: 1.4 }
  );
  b.use(0x8a8a8a);

  for (let k = 0; k < 12; k++)
    hill.block(
      [8 + k * 0.36, 8.36 + k * 0.36],
      [2.85 - k * 0.21, 3 - k * 0.21],
      1.25,
      0
    );

  // The step in the roof looks south, and what's under the higher part.
  const step = side(b, [-21, -35.05], [-14.1, -35.05]);
  ribbed(step, [0, step.length], [7, 8.6], { tone: 0x8a8a8a, rib: 0x9c9c9c });
  const over = side(b, [-15.3, -33.4], [-15.3, -24.75]);
  b.use(0x8a8a8a);
  over.face(
    [
      [0, 5, 0],
      [over.length, 5, 0],
      [over.length, 6.1, 0],
      [0, 8.6, 0],
    ],
    [0, 0, 1]
  );
  const rear = side(b, [-15.3, south], [east, south]);
  plain(rear, [0, rear.length], [4.6, 6.1], 0x8a8a8a);

  slope(
    b,
    frame,
    [-21.3, -14.2],
    [
      [-41, 6.66],
      [-35, 8.8],
    ]
  );
  slope(
    b,
    frame,
    [-14.2, -0.7],
    [
      [-41, 6.66],
      [-33.35, 9.38],
    ]
  );
  slope(
    b,
    frame,
    [-21.3, -15.1],
    [
      [-35, 7.58],
      [-24.6, 5.3],
    ]
  );
  slope(
    b,
    frame,
    [-15.4, -0.6],
    [
      [-33.4, 8.8],
      [-24.6, 6.3],
    ]
  );
  b.use(0x8a8a8a);
  b.box([1.2, 7.4, -29.4], [2.1, 8.4, -28.5]);

  // A lean-to in the corner behind.
  const shed: Place[] = [
    [0.7, -29.8],
    [0.7, -25.2],
    [3.7, -25.2],
    [3.7, -29.8],
  ];

  shed.forEach((from, i) => {
    const wall = side(b, from, shed[(i + 1) % 4]);
    plain(wall, [0, wall.length], [FOOT, 3], 0x8a8a8a);
  });
  slope(
    b,
    frame,
    [0.6, 3.85],
    [
      [-29.95, 3.05],
      [-25.1, 3.35],
    ],
    { edge: 0x8a8a8a }
  );
}

/** The Frank Crist Centre's south end: dark metal over white, and the way in. */
function entry(b: B, west: number, south: number) {
  const wall = side(b, [west, south], [-14.7, south]);
  const { length } = wall;
  plain(wall, [0, length], [FOOT, 2.95], PAINT);
  ribbed(wall, [0, length], [2.95, 5.1], {
    tone: METAL,
    rib: 0x5a5a5a,
    every: 0.28,
    wide: 0.08,
    v: 0.05,
  });
  paned(wall, [0.35, 3.35], [3.5, 4.9], {
    frame: 0x505050,
    v: 0.08,
    wide: 0.12,
    seed: 831,
    lit: 0.7,
  });

  for (const s of [3.95, 5.2])
    paned(wall, [s, s + 0.65], [3.85, 4.65], {
      frame: 0x3a3a3a,
      v: 0.08,
      seed: s * 9,
    });

  b.use(0x8a8a8a);
  patch(wall, [0.1, 1.15], [-0.6, 1.9], 0.02);
  b.use(0x3a3a3a);
  patch(wall, [0.2, 0.85], [-0.6, 1.75], 0.03);

  // The canopy: a sheet on posts, and frosted screens round half of it.
  const low = 2.35;
  b.use(0x8c8c8c);
  sheet(b, [
    wall.at([0.2, 2.65, 0]),
    wall.at([length, 2.65, 0]),
    wall.at([length, low, 1.9]),
    wall.at([0.2, low, 1.9]),
  ]);
  b.use(METAL);
  sheet(
    b,
    [
      wall.at([0.2, 2.58, 0]),
      wall.at([length, 2.58, 0]),
      wall.at([length, low - 0.07, 1.9]),
      wall.at([0.2, low - 0.07, 1.9]),
    ],
    false
  );
  bar(wall, [0.15, length + 0.05], [low - 0.12, low + 0.03], 1.94, 1.86);

  for (const s of [0.4, 2.7, length - 0.1])
    wall.block(around(s, 0.05), [FOOT, low - 0.1], 1.9, 1.8, "upright");

  const screen = side(b, wall.place(2.7, 1.85), wall.place(length - 0.1, 1.85));
  const flank = side(b, wall.place(2.7, 0), wall.place(2.7, 1.85));

  for (const [pane, panes] of [
    [screen, 3],
    [flank, 2],
  ] as const) {
    b.use(0x9a9a9a);
    patch(pane, [0, pane.length], [-0.4, 2.1], 0);
    b.use(METAL);

    for (let k = 0; k <= panes; k++)
      patch(pane, around((k * pane.length) / panes, 0.04), [FOOT, 2.2], 0.02);

    for (const y of [-0.4, 2.1])
      patch(pane, [0, pane.length], around(y, 0.05), 0.025);
  }

  // Bollards.
  b.use(0x8a8a8a);

  for (const s of [-0.3, 0.8, 3, 3.9, 5.4])
    spar(b, wall.at([s, FOOT, 2.6]), wall.at([s, 0.45, 2.6]), 0.09, 6);
}

export const oldBoysGymnasium: Civic = {
  id: "old-boys-gymnasium",
  name: "Old Boys' Centre, Wellington College",
  osm: 640767489,
  site: [1749363.7, 5426048.5, 26.6],
  instead: "building",
  gone: [
    {
      outline: [
        [-22, -41.6],
        [-22, 15],
        [11.2, 15],
        [11.2, -41.6],
      ].map(([u, v]) => place(u, v)),
      high: 12,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    gymnasium(b);
    international(b);
    crist(b);

    return { solid: b.build() };
  },
};

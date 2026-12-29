import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { widthOf } from "./letters";
import { rod } from "./majesticCentre";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Embassy of the United States in Thorndon, as it's been since it was clad
// again: pale boards in deep courses with dark red panels by the windows, and a
// big flat canopy lined with timber over the way in, which the council's block
// has only the edges of. This is what shows from the street and in the
// embassy's own photo of it lit up at night, on Wikimedia Commons (2022), and
// another there from Murphy Street in January 2026. The red panels and the
// canopy were measured off the council's pictures of the sides, and the name's
// wall and the flagpole off its aerial photo of 2025.
//
// Guessed: how deep the boards' courses are, the glass at the far end, and how
// brightly the walls are lit. Nothing's shown of its security.

const BOARDS = 0xacacac;
const RED = 0x5c5c5c;
const CAPPING = 0x6c6c6c;
const BASE = 0x6a6a6a;
const TIMBER = 0x808080;
const GROOVE = 0x606060;
const EDGE = 0x4c4c4c;
const POST = 0x585858;
const ROOF = 0xb8b8b8;
const FRAME = 0x9a9a9a;
const STONE = 0x9c9c9c;
const NAME = 0x484848;
const PALE = 0xc8c8c8;

const SHADOW = 0x707070;

const COURSE = 0.36;
/** How wide the pieces of a lit wall are. */

const LIT = 1.2;

type Holes = readonly Opening[];

const hole = (l: number, low: number, r: number, high: number): Opening => ({
  u: [l, r],
  y: [low, high],
});

/** Its walls' corners, left to right as they're seen from outside. */
const NORTH_EAST: [Place, Place] = [
  [29.9, 12.2],
  [3.7, -26.7],
];

const NORTH_WEST: [Place, Place] = [
  [3.7, -26.7],
  [-8.6, -18.4],
];

const INNER: [Place, Place] = [
  [-8.6, -18.35],
  [17.5, 20.5],
];

const SOUTH_EAST: [Place, Place] = [
  [17.5, 20.5],
  [29.9, 12.2],
];

const WING_FRONT: [Place, Place] = [
  [-10.4, -7.1],
  [-22.5, 0.9],
];

const WING_STREET: [Place, Place] = [
  [-22.5, 0.9],
  [-6.4, 24.85],
];

const WING_BACK: [Place, Place] = [
  [-6.4, 24.95],
  [13, 12.1],
];

/** The canopy's corners, and where the long roof behind it ends. */
const CANOPY: Place[] = [
  [-18.3, -18.8],
  [-12, -23.1],
  [-4.8, -12.7],
  [-10.9, -8.6],
];

const FAR: [Place, Place] = [
  [12, 12.2],
  [5.7, 16.4],
];

/**
 * Boards in courses round the windows, each with a shadow at its foot. With
 * `glow` they're lit from the ground, in pieces as each has only one light.
 */
function boards(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  holes: Holes,
  glow?: (u: number, up: number) => number
) {
  const courses = Math.round((high - low) / COURSE);
  const tall = (high - low) / courses;

  const piece = ([a, c]: Span, foot: number, top: number) => {
    const light = (glow?.((a + c) / 2, foot - low) ?? 0) * 0x010101;
    e.b.use(SHADOW, light);

    e.moulding(
      [a, c],
      [
        [0.08, foot],
        [0.08, foot + 0.045],
      ],
      false
    );

    e.b.use(BOARDS, light);

    e.moulding(
      [a, c],
      [
        [0.08, foot + 0.045],
        [0.035, top],
      ],
      false
    );
  };

  for (let k = 0; k < courses; k++) {
    const [foot, top] = [low + tall * k, low + tall * (k + 1)];

    const cuts = holes
      .filter((h) => h.y[0] < top - 0.12 && h.y[1] > foot + 0.12)
      .map((h) => h.u)
      .toSorted((p, q) => p[0] - q[0]);

    let from = l;

    for (const [to, next] of [...cuts, [r, r]]) {
      while (from < to - 0.02) {
        const end = glow ? (Math.floor(from / LIT + 0.05) + 1) * LIT : to;
        const until = end > to - 0.1 ? to : end;
        piece([from, until], foot, top);
        from = until;
      }

      from = Math.max(from, next);
    }
  }
}

function red(e: Elevation, panels: readonly (readonly [Span, Span])[]) {
  e.b.use(RED);

  for (const [u, y] of panels) e.block(u, y, 0.085);
}

function capping(e: Elevation, [l, r]: Span, high: number) {
  e.b.use(CAPPING);
  e.block([l, r], [high - 0.38, high + 0.04], 0.12, -0.2);
}

/** Uplights along the walls by the way in: each lights a strip, less as it rises. */
const pools = (u: number, up: number) =>
  Math.round(
    0x12 + 0x40 * Math.cos((u / (LIT * 4)) * Math.PI) ** 2 * (1 - up / 14)
  );

function office(b: ModelBuilder, glass: PaneBuilder) {
  const street = new Elevation(b, ...NORTH_EAST);

  const upper = [
    hole(1.6, 6.6, 9.1, 8.3),
    hole(14.3, 7.2, 18.2, 8.3),
    hole(31.1, 6.2, 31.8, 8.4),
    hole(33.2, 5.8, 44.3, 8.2),
    hole(0.1, 3.4, 2.7, 5),
    hole(3.4, 3.4, 8.9, 5),
    hole(12.6, 3.4, 18.2, 5),
    hole(32.8, 3.4, 37.6, 5),
    hole(42.9, 3.4, 46.9, 5),
  ];

  boards(street, [0, street.length], [2.45, 11.05], upper);

  red(street, [
    [
      [14.5, 18.2],
      [8.25, 9.45],
    ],
    [
      [30.2, 31.05],
      [5.8, 10.9],
    ],
    [
      [8.9, 12.6],
      [3.5, 4.9],
    ],
  ]);

  b.use(BASE);
  street.skin([0, street.length], [-3.9, 2.45], 0.03, [
    hole(11.6, -0.7, 19.4, 1.8),
  ]);
  capping(street, [-0.1, street.length + 0.1], 11.4);

  const front = new Elevation(b, ...NORTH_WEST);

  boards(
    front,
    [0, front.length],
    [2.1, 11.05],
    [
      hole(1.9, 7.1, 5, 8.4),
      hole(8.6, 6.1, 14.8, 8.4),
      hole(1.1, 3.7, 2.3, 5),
      hole(3, 3.7, 5.9, 5),
      hole(6.6, 3.7, 7.7, 5),
    ],
    pools
  );

  red(front, [
    [
      [2, 4.9],
      [8.35, 9.5],
    ],
    [
      [14, front.length + 0.08],
      [5.7, 8.35],
    ],
    [
      [2.3, 3],
      [3.5, 5],
    ],
    [
      [5.9, 6.6],
      [3.5, 5],
    ],
  ]);

  capping(front, [-0.1, front.length + 0.1], 11.4);

  // Under the canopy, the red panel goes on round the corner to a window.
  const inner = new Elevation(b, ...INNER);

  const [large, small, low] = [
    hole(1.15, 5.85, 3, 8.1),
    hole(4.3, 4.05, 6.1, 4.75),
    hole(0.6, 3.5, 2.6, 4.9),
  ];

  boards(inner, [0, 6.75], [2.1, 9], [large, small, low], () => 0x2c);

  for (const [i, opening] of [large, small, low].entries()) {
    b.use(FRAME);
    inner.surround(opening, 0.08, 0.1);

    inner.glaze(glass, opening, {
      across: i === 1 ? 3 : 2,
      rise: i ? 0 : 1.45,
      lit: 1,
      glow: 0x58,
    });
  }

  red(inner, [
    [
      [-0.08, 1.07],
      [5.7, 8.35],
    ],
  ]);

  boards(inner, [6.75, 37.2], [9.25, 11.05], []);

  boards(
    inner,
    [37.2, inner.length],
    [-0.6, 11.05],
    [
      hole(42.1, 7.2, 44.3, 8.4),
      hole(37.2, 3.5, 39.1, 5.2),
      hole(42.5, 3.5, 45.4, 5.2),
      hole(37.5, 0.1, 38.3, 2.1),
      hole(40.1, 0.1, 40.9, 2.1),
      hole(42.8, 0.1, 43.6, 2.1),
    ]
  );

  red(inner, [
    [
      [37.2, 42.1],
      [6.65, 8.2],
    ],
    [
      [44.3, inner.length + 0.08],
      [6.65, 8.2],
    ],
  ]);

  capping(inner, [-0.1, inner.length + 0.1], 11.4);

  const back = new Elevation(b, ...SOUTH_EAST);

  boards(
    back,
    [0, back.length],
    [-0.6, 11.05],
    [
      hole(0.1, 7.4, 3.9, 8.5),
      hole(9.1, 7.4, 12.9, 8.5),
      hole(11.5, 3.9, 14.5, 5.2),
    ]
  );

  red(back, [
    [
      [9.4, 13],
      [8.45, 9.5],
    ],
    [
      [0.2, 3.8],
      [6.6, 7.4],
    ],
  ]);

  capping(back, [-0.1, back.length + 0.1], 11.4);
}

function wing(b: ModelBuilder) {
  const front = new Elevation(b, ...WING_FRONT);

  boards(
    front,
    [0, front.length],
    [1.4, 6.95],
    [hole(1.55, 2.9, 6.95, 5.3)],
    pools
  );

  red(front, [
    [
      [0.3, 6.95],
      [5.25, 5.85],
    ],
  ]);

  capping(front, [-0.1, front.length + 0.1], 7.3);

  const street = new Elevation(b, ...WING_STREET);

  boards(
    street,
    [0, street.length],
    [-0.6, 6.95],
    [
      hole(10.3, 2.8, 11.6, 5),
      hole(13.1, 3.3, 16, 5.1),
      hole(16.8, 3.3, 28.5, 5.1),
      hole(15, 0.1, 20.6, 1.8),
      hole(23.2, 0.1, 27.9, 1.8),
    ]
  );

  red(street, [
    [
      [13.2, 16],
      [5.05, 5.9],
    ],
  ]);

  capping(street, [-0.1, street.length + 0.1], 7.3);

  const back = new Elevation(b, ...WING_BACK);

  boards(
    back,
    [0, 14.4],
    [-0.6, 6.95],
    [
      hole(0.7, 3.4, 3, 5.2),
      hole(4.6, 3.4, 7.5, 5.2),
      hole(10.1, 2.5, 14.4, 5.4),
      hole(4.7, 0.5, 14.4, 1.8),
    ]
  );

  red(back, [
    [
      [4.7, 7.4],
      [5.15, 5.7],
    ],
  ]);

  capping(back, [-0.1, 14.4], 7.3);
}

/** The long roof between the two, and the canopy it carries on out as. */
function spine(b: ModelBuilder, glass: PaneBuilder) {
  const [outer, tip, near, wall] = CANOPY;
  b.use(ROOF);
  flat(b, [outer, tip, FAR[0], FAR[1]], 9.24);

  // The soffit's strips of timber run along it, and are lit from in it.
  b.use(TIMBER, 0x424242);
  flat(b, CANOPY, 8.88, false);
  const under = new Elevation(b, outer, wall);
  const wide = 7.5;
  const long = under.length;
  b.use(GROOVE, 0x181818);

  for (let i = 1; i < 25; i++) {
    const v = (-wide * i) / 25;

    under.face(
      [
        [0.1, 8.87, v],
        [long, 8.87, v],
        [long, 8.87, v - 0.05],
        [0.1, 8.87, v - 0.05],
      ],
      [0, -1, 0]
    );
  }

  b.use(PALE, 0xffffff);

  for (let i = 0; i < 6; i++)
    for (const v of [-1.1, -6.5]) {
      const [x, z] = under.place(1.2 + i * 2, v);

      flat(
        b,
        [
          [x - 0.11, z - 0.11],
          [x + 0.11, z - 0.11],
          [x + 0.11, z + 0.11],
          [x - 0.11, z + 0.11],
        ],
        8.86,
        false
      );
    }

  b.use(EDGE);

  for (const [p, q] of [
    [outer, FAR[1]],
    [tip, outer],
    [near, tip],
  ] as const) {
    const e = new Elevation(b, p, q);
    e.block([-0.06, e.length + 0.06], [8.84, 9.32], 0.06, -0.06);
  }

  b.use(POST);
  const post = under.place(5.6, -1);
  const at = new Elevation(b, post, under.place(5.9, -1));
  at.block([-0.15, 0.15], [1.2, 8.88], 0.15, -0.15, "upright");

  at.b.quad(
    at.at([0, 5, 0]),
    at.at([-0.15, 1.2, -0.15]),
    at.at([0.15, 1.2, -0.15]),
    at.at([0.15, 8.88, -0.15]),
    at.at([-0.15, 8.88, -0.15])
  );

  // The way in, two storeys of glass.
  const lobby = new Elevation(b, near, wall);
  const doors = hole(0.15, 1.5, lobby.length - 0.1, 8.85);

  lobby.glaze(glass, doors, {
    across: 5,
    rise: 2.4,
    from: 2,
    lit: 1,
    glow: 0x90,
  });

  b.use(FRAME);

  for (const u of [0.15, 2.95, 4.35, lobby.length - 0.2])
    lobby.block([u - 0.07, u + 0.07], [1.5, 8.85], 0.16, 0, "upright");

  for (const y of [4.35, 6.6])
    lobby.block([0.1, lobby.length - 0.1], [y, y + 0.14], 0.15);

  // Windows over the wing's roof, and the glass at the other end.
  const high = new Elevation(b, [-11.3, -8.4], [5.65, 16.75]);

  high.glaze(
    glass,
    { u: [0.4, high.length - 0.3], y: [7.42, 8.8] },
    { v: 0.08, across: 24, lit: 1, glow: 0x3c }
  );

  const end = new Elevation(b, ...WING_BACK);

  end.glaze(
    glass,
    { u: [15.4, end.length - 0.15], y: [-1.4, 8.8] },
    { v: 0.1, across: 6, rise: 2.2, lit: 1, glow: 0x34 }
  );
}

/** The low wall with its name on, and the flag behind it. */
function forecourt(b: ModelBuilder) {
  const e = new Elevation(b, [-15.6, -13.2], [-25.3, -6.9]);
  b.use(STONE, 0x141414);
  e.block([0, e.length], [1, 3.15], 0.2, -0.2);
  b.use(NAME);
  const right = e.length - 1.5;

  for (const [words, y] of [
    ["EMBASSY OF THE", 2.68],
    ["UNITED STATES OF AMERICA", 2.32],
  ] as const)
    e.letters(words, [right - widthOf(words, "slab") * 0.12, y, 0.13], 0.24, {
      weight: 0.13,
      flat: true,
      font: "slab",
    });

  const seal = e.length - 0.75;
  e.disc(seal, 2.6, 0.38, 0.22, { back: 0.2 });
  b.use(STONE, 0x282828);
  e.disc(seal, 2.6, 0.32, 0.235);
  b.use(NAME);
  e.disc(seal, 2.6, 0.14, 0.24, { sides: 8 });

  const [x, z]: Place = [-19.3, -4.75];
  const top = 12.2;
  b.use(FRAME);
  b.cylinder([x, 1.6, z], [x, top, z], 0.06);
  b.box([x - 0.1, top, z - 0.1], [x + 0.1, top + 0.18, z + 0.1]);

  // The flag, blown out by a northerly.
  const flag = new Elevation(b, [x + 0.05, z], [x + 1.4, z + 2]);
  const [long, tall, folds] = [2.4, 1.35, 5];

  const wave = (u: number) =>
    Math.sin((u / long) * Math.PI * 2.2) * 0.13 * (u / long);

  const drop = (u: number) => u * 0.12;

  const cloth = ([l, r]: Span, [low, high]: Span, lift: number) => {
    const n = Math.max(1, Math.round(((r - l) / long) * folds));

    for (let i = 0; i < n; i++) {
      const [a, c] = [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n];

      for (const side of [1, -1])
        flag.face(
          [
            [a, top - 0.25 - drop(a) - high, wave(a) + lift * side],
            [c, top - 0.25 - drop(c) - high, wave(c) + lift * side],
            [c, top - 0.25 - drop(c) - low, wave(c) + lift * side],
            [a, top - 0.25 - drop(a) - low, wave(a) + lift * side],
          ],
          [0, 0, side]
        );
    }
  };

  for (let i = 0; i < 13; i++) {
    b.use(i % 2 ? PALE : RED);
    const stripe = tall / 13;

    cloth(
      [i < 7 ? long * 0.4 : 0, long],
      [stripe * i, stripe * (i + 1)],
      0.006
    );
  }

  b.use(EDGE);
  cloth([0, long * 0.4], [0, (tall * 7) / 13], 0.006);

  // The handrails by the steps up to the door.
  b.use(FRAME);

  const [p, q]: [Place, Place] = [
    [-15.2, -14],
    [-11.6, -8.9],
  ];

  for (const y of [2.6, 3]) rod(b, [p[0], y, p[1]], [q[0], y, q[1]], 0.025);

  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    const [u, w] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    rod(b, [u, 1.8, w], [u, 3, w], 0.025);
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  office(b, glass);
  wing(b);
  spine(b, glass);
  forecourt(b);

  return { solid: b.build(), glass: glass.build() };
}

export const usEmbassy: Civic = {
  id: "usEmbassy",
  name: "Embassy of the United States of America",
  osm: 222468048,
  site: [1748976.8, 5429439.1, 20.3],
  create: build,
};

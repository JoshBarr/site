import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Front, painted, type Spot, wallFront } from "./joinery";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";

// Circa Theatre: the front of the old Westport Chambers of 1916, moved here
// and now painted black and white, and the black metal part that has since
// been built on its harbour side, with a canopy of hanging ribbons.
//
// The council's block is from before the new part, and has a low verandah
// there, which this is built over. What's here is off photos on Wikimedia
// Commons: Tony Hisgett's of the old front, square on (2016), Tom Ackroyd's
// of all of it from the harbour (2025), and L Maule's of the round wall
// (2025), read against the block's sizes. How far the new part and its canopy
// stand out is off the council's aerial photo of 2025. Guesses: the doors
// under the canopy, which the hedges hide, and how the ribbons are folded.

const WALL = 0x3e3e3e;
const WHITE = 0xd4d4d4;
const SHADED = 0xb0b0b0;
const CAP = 0x3a3a3a;
const JOINT = 0x8c8c8c;
const METAL = 0x404040;
const SEAM = 0x505050;
const BOARDS = 0x484848;
const TIMBER = 0x5c5c5c;
const SIGN = 0x565656;
const LETTER = 0xf0f0f0;
const POSTER = 0x6a6a6a;
const LAMP = 0x808080;
const LIT = 0x8c8c8c;

/** A white pier in blocks, with its cap. */
function pier(front: Front, l: number, r: number, low = 4.55, high = 8.6) {
  front.box(WHITE, [l, r], [low, high - 0.25], [0, 0.12]);
  front.box(WHITE, [l - 0.07, r + 0.07], [high - 0.25, high], [0, 0.2]);

  for (let i = 1; i < 7; i++) {
    const y = low + ((high - 0.4 - low) * i) / 7;
    front.panel(JOINT, [l, r], [y - 0.025, y + 0.025], 0.125);
  }
}

/** A sash window upstairs: white all round, down to the band under it. */
function sash(front: Front, l: number, r: number, foot = 4.55) {
  front.panel(WHITE, [l - 0.26, r + 0.26], [foot, 7.7], 0.03);
  front.window([l, r], [5.53, 7.43], {
    trim: WHITE,
    across: 3,
    up: 4,
    lit: LIT,
    wide: 0.14,
  });
}

function keystone(front: Front, tone: number, u: number, low: number) {
  front.shape(
    tone,
    [
      [u - 0.13, low],
      [u + 0.13, low],
      [u + 0.2, low + 0.5],
      [u - 0.2, low + 0.5],
    ],
    0.17
  );
}

/** The curved pediment over an end bay, and the garland under it. */
function pediment(front: Front, l: number, r: number) {
  const middle = (l + r) / 2;
  front.arch(WHITE, [l, r], [8.85, 9.62], [0, 0.55], 0.2);
  front.arch(CAP, [l - 0.12, r + 0.12], [8.9, 9.7], [0, 0.68], 0.09);

  for (const way of [-1, 1])
    front.line(
      WHITE,
      [
        [middle + 0.2 * way, 8.72],
        [middle + 0.34 * way, 8.4],
        [middle + 0.54 * way, 8.32],
        [middle + 0.74 * way, 8.46],
        [middle + 0.86 * way, 8.74],
        [middle + 0.93 * way, 8.3],
        [middle + 0.88 * way, 7.95],
      ],
      0.15,
      0.12
    );

  front.shape(
    WHITE,
    [
      [middle - 0.1, 7.68],
      [middle + 0.1, 7.68],
      [middle + 0.27, 8.05],
      [middle + 0.36, 8.5],
      [middle + 0.22, 8.86],
      [middle - 0.22, 8.86],
      [middle - 0.36, 8.5],
      [middle - 0.27, 8.05],
    ],
    0.2
  );
}

/** Pictures of what's on, lit at night. */
function posters(front: Front, spans: [number, number][]) {
  for (const [l, r] of spans) {
    front.box(WHITE, [l, r], [1.35, 2.9], [0, 0.09]);
    front.panel(POSTER, [l + 0.06, r - 0.06], [1.42, 2.83], 0.1, 0x585858);
  }
}

/** The old front, facing the square. */
function chambers(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [10.84, 4.73], [17.5, -10.02]);
  const end = front.length;
  front.panel(WALL, [0, end], [-0.4, 9.98], 0.01);
  front.box(WHITE, [0, 6.6], [-0.4, 1.12], [0, 0.1]);
  front.box(WHITE, [9.15, end], [-0.4, 1.12], [0, 0.1]);
  front.box(WHITE, [0, 6.6], [1.12, 1.24], [0, 0.16]);
  front.box(WHITE, [9.15, end], [1.12, 1.24], [0, 0.16]);
  front.box(WHITE, [-0.1, end + 0.1], [4.22, 4.55], [0, 0.17]);

  for (const [l, r] of [
    [0.03, 0.63],
    [3.14, 3.71],
    [6.08, 6.6],
    [9.21, 9.73],
    [12.16, 12.74],
    [15.5, 16.1],
  ])
    pier(front, l, r);

  for (const [l, r] of [
    [1.32, 2.57],
    [4.42, 5.38],
    [7.42, 8.4],
    [10.46, 11.43],
    [13.4, 14.67],
  ])
    sash(front, l, r);

  for (const u of [4.9, 7.91, 10.95]) keystone(front, CAP, u, 7.42);

  // The frieze with its name, and the cornice.
  front.box(WHITE, [3.1, 12.74], [7.98, 8.2], [0, 0.14]);
  front.box(WHITE, [6.08, 9.75], [7.98, 8.48], [0, 0.17]);
  const name = "WESTPORT CHAMBERS";
  b.use(0x6a6a6a);
  painted(b, name, front.at(6.24, 8.12, 0.17), front.way, {
    size: 3.35 / widthOf(name),
    weight: 0.16,
  });
  front.mould(
    WHITE,
    [3.55, 12.35],
    [
      [0, 8.62],
      [0.2, 8.66],
      [0.42, 8.84],
      [0.55, 8.86],
      [0.55, 8.98],
      [0, 8.98],
    ]
  );
  front.box(CAP, [3.55, 12.35], [8.98, 9.05], [0, 0.62]);

  for (let u = 3.8; u < 12.3; u += 0.8)
    front.box(WHITE, [u, u + 0.24], [8.5, 8.68], [0, 0.26]);

  pediment(front, -0.05, 3.6);
  pediment(front, 12.32, 16.2);

  // The parapet: piers, three slotted panels, and a cap.
  for (const [l, r] of [
    [3.5, 3.95],
    [5.95, 6.95],
    [8.95, 9.95],
    [11.95, 12.4],
  ])
    front.box(WALL, [l, r], [9.05, 10], [0, 0.09]);

  for (const l of [4.12, 7.12, 10.12])
    for (let i = 0; i < 7; i++)
      front.panel(
        0x565656,
        [l + i * 0.25, l + i * 0.25 + 0.1],
        [9.22, 9.78],
        0.03
      );

  front.box(CAP, [-0.05, end + 0.05], [9.98, 10.2], [-0.3, 0.16]);

  ground(b, front);
  posters(front, [
    [0.08, 1],
    [2.6, 3.55],
    [5.45, 5.95],
    [9.85, 10.32],
    [12.3, 13.2],
    [15.05, 16],
  ]);

  for (const [u, y] of [
    [3.04, 12.3],
    [8.07, 13.9],
    [13.9, 12.3],
  ])
    front.bar(0xb8b8b8, [u, 9.8, -0.4], [u, y, -0.4], 0.035);
}

/** Downstairs on the old front: the door under its hood, and two arches. */
function ground(b: ModelBuilder, front: Front) {
  const style = { trim: WHITE, lit: LIT, across: 2, up: 2 };
  front.window([1.24, 2.5], [1.5, 3.1], style);
  front.window([4.42, 5.3], [1.5, 3.5], style);
  front.window([10.44, 11.46], [1.5, 3.5], style);

  // The arches' heads are fans of glass.
  for (const [l, r, foot] of [
    [1.24, 2.5, 3.16],
    [13.46, 14.65, 2.98],
  ]) {
    const middle = (l + r) / 2;
    front.shape(0x303030, front.arc([l, r], [foot, foot + 0.56]), 0.05, LIT);
    front.arch(
      WHITE,
      [l - 0.1, r + 0.1],
      [foot, foot + 0.66],
      [0.02, 0.12],
      0.11
    );

    for (const k of [-0.3, 0, 0.3])
      front.stick(WHITE, [middle, foot], [middle + k, foot + 0.5], 0.03, {
        deep: 0.03,
      });

    keystone(front, WHITE, middle, foot + 0.6);
  }

  front.door([13.46, 14.65], [0, 2.92], { tone: 0x464646, trim: SHADED });
  keystone(front, WHITE, 4.86, 3.62);
  keystone(front, WHITE, 10.95, 3.62);

  // The way in.
  front.box(WHITE, [6.9, 7.16], [0, 3.62], [0, 0.16]);
  front.box(WHITE, [8.58, 8.84], [0, 3.62], [0, 0.16]);
  front.box(WHITE, [6.9, 8.84], [3.36, 3.62], [0, 0.18]);
  front.panel(0x6c6c6c, [7.16, 8.58], [0, 2.75], 0.03);
  front.panel(0x3a3a3a, [7.16, 8.58], [2.85, 3.36], 0.03, 0x909090);
  front.stick(0x505050, [7.87, 0], [7.87, 2.75], 0.05, { deep: 0.02 });

  for (const l of [6.04, 9.2]) pier(front, l, l + 0.5, 1.24, 4.2);

  // Its hood, on brackets.
  for (const u of [6.29, 9.45])
    front.bracket(CAP, u, 0.13, [
      [0.12, 3.75],
      [0.3, 3.8],
      [1.05, 4.2],
      [1.05, 4.32],
    ]);

  front.arch(CAP, [5.6, 10.14], [4.34, 5.12], [0.02, 1.2], 0.16);
  front.arch(WHITE, [5.78, 9.96], [4.24, 4.96], [0.02, 1.08], 0.1);
  front.box(LAMP, [7.6, 8.14], [4.72, 4.78], [0.5, 0.7], 0xffffff);
  front.box(0xc4c4c4, [6.86, 8.88], [3.88, 4.42], [0.12, 0.2], 0x484848);
  b.use(0x3a3a3a);
  painted(b, "CIRCA", front.at(6.96, 4.04, 0.2), front.way, {
    size: 0.29,
    weight: 0.22,
  });
  painted(b, "THEATRE", front.at(7.95, 4.04, 0.2), front.way, {
    size: 0.17,
  });
}

/** Round the corner of the old front, facing the harbour. */
function corner(b: ModelBuilder, glass: PaneBuilder) {
  const front = wallFront(b, glass, [17.5, -10.02], [13.79, -11.65]);
  const end = front.length;
  front.panel(WALL, [0, end], [-0.4, 9.98], 0.01);
  front.box(WHITE, [-0.1, end], [-0.4, 1.12], [0, 0.1]);
  front.box(WHITE, [-0.16, end], [1.12, 1.24], [0, 0.16]);
  front.box(WHITE, [-0.17, end], [4.22, 4.55], [0, 0.17]);
  pier(front, 0, 0.5);
  pier(front, 3.35, 3.88);
  sash(front, 1.1, 2.42);
  pediment(front, -0.05, 3.8);
  front.box(CAP, [-0.05, end], [9.98, 10.2], [-0.3, 0.16]);
  front.box(0xc8c8c8, [1.5, 2.5], [1.8, 2.35], [0, 0.06]);
}

/** The metal part's corners, round from the old front to the old timber one. */
const OUTLINE: Place[] = [
  [13.9, -11.6],
  [15.08, -14.3],
  [13.4, -15.05],
  [14.15, -16.9],
  [-0.9, -23.8],
  [-1.72, -21.95],
  [-3.3, -22.67],
  [-4.72, -19.35],
];

const METAL_TOP = 8.7;

function metalPart(b: ModelBuilder, glass: PaneBuilder) {
  const fronts = OUTLINE.slice(1).map(
    (p, i) => new Front(b, glass, OUTLINE[i], p)
  );

  for (const front of fronts) {
    const end = front.length;
    front.panel(METAL, [0, end], [-0.5, METAL_TOP], 0);
    front.box(SEAM, [-0.05, end + 0.05], [METAL_TOP, 8.84], [-0.25, 0.07]);
    const seams = Math.round(end / 0.5);

    for (let i = 1; i < seams; i++) {
      const u = (end * i) / seams;
      front.panel(SEAM, [u - 0.02, u + 0.02], [-0.3, METAL_TOP], 0.03);
    }
  }

  // Two level roofs, as its outline is stepped at both ends.
  const [a, c, d, e, f, g, h, i] = OUTLINE;
  b.use(0x4c4c4c);
  flat(b, [a, c, h, i], METAL_TOP + 0.02);
  flat(b, [d, e, f, g], METAL_TOP + 0.02);

  const style = { trim: METAL, wide: 0.1, off: 0.06, sill: false, lit: LIT };
  const [first, , second, long, third, , last] = fronts;

  for (const [front, l, r] of [
    [first, 1.1, 1.9],
    [second, 0.75, 1.5],
    [third, 0.55, 1.35],
    [last, 1.4, 2.4],
  ] as const) {
    front.window([l, r], [5.25, 7.3], style);
    front.window([l, r], [0.9, 3.35], style);
  }

  // Pairs of lamps that light the wall up and down.
  for (const [front, u] of [
    [first, 2.55],
    [second, 0.4],
  ] as const) {
    front.box(LAMP, [u - 0.05, u + 0.05], [4.1, 4.3], [0.05, 0.16], 0xffffff);
    front.box(LAMP, [u - 0.05, u + 0.05], [1.7, 1.9], [0.05, 0.16], 0xffffff);
  }

  for (const [l, r, across] of [
    [0.8, 1.6, 1],
    [2.1, 3.3, 2],
    [3.9, 4.7, 1],
    [6.2, 9.7, 4],
    [11.2, 12.2, 1],
    [13.4, 14.4, 1],
  ]) {
    long.window([l, r], [5.25, 7.35], { ...style, across });
    long.window([l, r], [across > 2 ? 0.1 : 0.9, 3.45], {
      ...style,
      across,
      lit: 0xb0b0b0,
    });
  }

  // Its name along the top, lit.
  long.box(0xa8a8a8, [0.95, 1.8], [7.72, 8.62], [0, 0.12], 0x404040);
  long.shape(
    METAL,
    [0, 1, 2, 3, 4, 5, 6, 7].map((k): Spot => {
      const turn = ((k + 0.5) * Math.PI) / 4;

      return [1.375 + 0.31 * Math.cos(turn), 8.17 + 0.31 * Math.sin(turn)];
    }),
    0.13
  );
  b.use(0xb8b8b8, 0x9a9a9a);
  sign(b, "CIRCA", long.at(1.95, 7.76, 0.06), long.way, {
    size: 0.82,
    weight: 0.19,
    depth: 0.14,
  });
  painted(b, "THEATRE", long.at(5.1, 7.86, 0.06), long.way, {
    size: 0.36,
    weight: 0.18,
  });

  return long;
}

/** The canopy: four curtains of ribbon hung in rings from a curved rim. */
function canopy(b: ModelBuilder, wall: Front) {
  const [middle, half, reach, parts] = [7.9, 7.3, 4.3, 18];

  const spot = (share: number, i: number): [number, number] => {
    const turn = Math.PI * (1 - i / parts);

    return [
      middle + half * share * Math.cos(turn),
      0.1 + reach * share * Math.max(Math.sin(turn), 0) ** 0.8,
    ];
  };

  const rim = (share: number, y: number, i: number): Vec => {
    const [u, off] = spot(share, i);

    return wall.at(u, y, off);
  };

  /**
   * Hung round the curve. A loft faces away from its own middle, and a ribbon
   * has none: rounding would say which way each part of it looked.
   */
  const ribbon = (
    share: (i: number) => number,
    foot: (i: number) => number,
    top: number
  ) => {
    const inside = wall.at(middle, top, 0);

    for (let i = 0; i < parts; i++) {
      const next = i + 1;
      b.quad(
        inside,
        rim(share(i), foot(i), i),
        rim(share(i), top, i),
        rim(share(next), top, next),
        rim(share(next), foot(next), next)
      );
    }
  };

  b.use(CAP);
  b.loft(
    Array.from({ length: parts + 1 }, (_, i) => [
      rim(1, 5.22, i),
      rim(1.02, 5.22, i),
      rim(1.02, 5.38, i),
      rim(1, 5.38, i),
    ])
  );
  b.use(0xc0c0c0, 0x808080);
  ribbon(
    () => 1.022,
    () => 5.26,
    5.3
  );

  // The outer one's the palest, as there's least of it to see through.
  for (const [share, foot, tone] of [
    [0.99, 4.35, 0x9c9c9c],
    [0.8, 3.95, 0x888888],
    [0.6, 3.6, 0x767676],
    [0.4, 3.3, 0x686868],
  ]) {
    const hem = (i: number) => foot + 0.08 * Math.sin(i * 1.1);

    const fold = (i: number) =>
      share + (share > 0.9 ? 0 : 0.025) * Math.sin(i * 0.9);

    b.use(tone, 0x202020);
    ribbon(fold, hem, 5.24);
  }

  // Arms out to the rim, posts under it, and rods up to the wall.
  for (const i of [2, 6, 10, 14, 18]) {
    const [u, off] = spot(1, i);
    wall.bar(CAP, [u, 5.3, 0], [u, 5.3, off], 0.05);

    if (i % 10) wall.bar(CAP, [u, 5.3, off * 0.75], [u, 7.6, 0.05], 0.025);
  }

  for (const i of [2, 8, 13, 17]) {
    const [u, off] = spot(0.97, i);
    wall.bar(CAP, [u, 0, off], [u, 5.25, off], 0.06);
  }
}

/** The terrace under it: hedges in boxes, a glass rail, and benches. */
function terrace(b: ModelBuilder, glass: PaneBuilder, wall: Front) {
  const edge: [number, number][] = [
    [0.6, 1.4],
    [1.7, 3.6],
    [4.6, 4.7],
    [7.9, 5.1],
    [10.9, 4.7],
    [13.4, 3.6],
  ];

  edge.slice(1).forEach(([u, off], i) => {
    const [l, near] = edge[i];
    const front = new Front(b, glass, wall.place(l, near), wall.place(u, off));
    const end = front.length;
    front.box(CAP, [0, end], [-0.3, 0.92], [-0.35, 0.35]);
    front.box(0x5a5a5a, [0.05, end - 0.05], [0.92, 1.38], [-0.28, 0.28]);

    if (i % 2 === 0 || i === 3)
      for (let k = 0; k < 2; k++)
        front.box(
          0x9c9c9c,
          [end / 2 - 0.8, end / 2 + 0.8],
          [0.04 + k * 0.26, 0.26 + k * 0.26],
          [0.37, 0.95]
        );
  });
}

/** The old timber corner on the harbour, with its signs. */
function timberCorner(b: ModelBuilder, glass: PaneBuilder) {
  const harbour = wallFront(b, glass, [-4.7, -19.6], [-8.34, -21.15]);
  const street = wallFront(b, glass, [-8.34, -21.15], [-10.72, -15.87]);
  const [across, down] = [harbour.length, street.length];
  const style = { trim: 0xc8c8c8, wide: 0.1, lit: LIT };

  for (const [front, end, posts] of [
    [harbour, across, [0.1, 0.95, 2.75, across - 0.1]],
    [street, down, [0.1, 0.8, 2.75, down - 0.1]],
  ] as const) {
    front.panel(BOARDS, [0, end], [-0.4, 7.6], 0.01);

    for (const u of posts)
      front.stick(TIMBER, [u, -0.3], [u, 7.6], 0.14, { off: 0.01 });

    front.stick(TIMBER, [0, 4.25], [end, 4.25], 0.2, { off: 0.01 });
  }

  harbour.window([1.35, 2.35], [5.2, 6.85], style);
  harbour.window([1.25, 2.45], [1.5, 3.4], { ...style, across: 2 });
  street.window([1.2, 2.35], [5.2, 6.9], style);
  street.door([1.15, 2.4], [0.1, 3.5], {
    tone: 0x3c3c3c,
    trim: TIMBER,
    leaves: 1,
  });

  // The signs are boxes round its top.
  harbour.box(SIGN, [0, across + 0.16], [7.55, 9.1], [-0.2, 0.16]);
  street.box(SIGN, [-0.16, 3.5], [7.55, 9.1], [-0.2, 0.16]);

  for (const [front, text, l, r] of [
    [harbour, "CIRCA", 0.35, across - 0.25],
    [street, "THEATRE", 0.2, 3.3],
  ] as const) {
    const size = (r - l) / widthOf(text);
    b.use(LETTER, 0x8c8c8c);
    painted(b, text, front.at(l, 8.32 - size / 2, 0.16), front.way, {
      size,
      weight: 0.2,
    });
  }

  // A silver duct down the wall behind.
  const duct: [number, number][] = [
    [8.2, -0.4],
    [8.2, 0.45],
    [3.7, 0.45],
    [3.1, 0.1],
  ];

  duct.slice(1).forEach(([y, off], i) => {
    const [top, near] = duct[i];
    street.bar(0xa4a4a4, [4.6, top, near], [4.6, y, off], 0.34);
  });
}

/** The old timber house on the street: a balcony cut in it, and windows. */
function house(b: ModelBuilder, glass: PaneBuilder) {
  const north = wallFront(b, glass, [-4.86, -13.24], [-14.56, -17.59]);
  const west = wallFront(b, glass, [-14.56, -17.59], [-18.29, -9.23]);
  const style = { trim: 0xc8c8c8, wide: 0.1, lit: LIT };

  for (const [front, l, r] of [
    [north, 6.5, north.length],
    [west, 0, west.length],
  ] as const) {
    front.panel(BOARDS, [l, r], [-0.6, 9.05], 0.01);
    front.stick(TIMBER, [l, 4.5], [r, 4.5], 0.16, { off: 0.01 });
    front.stick(TIMBER, [r - 0.08, -0.4], [r - 0.08, 9.05], 0.16, {
      off: 0.01,
    });
  }

  west.stick(TIMBER, [0.08, -0.4], [0.08, 9.05], 0.16, { off: 0.01 });

  for (const u of [2.85, 4.5, 6, 7.5])
    west.stick(TIMBER, [u, 4.5], [u, 9.05], 0.1, { off: 0.01 });

  for (const l of [1.25, 3.95, 6.75])
    west.window([l, l + 1.1], [5.7, 7.4], style);

  // The balcony's as deep as a dark wall makes it look.
  const [l, r] = [6.75, 10.35];
  north.panel(0x343434, [l, r], [4.6, 7.05], 0.02);
  north.stick(TIMBER, [l, 7.1], [r, 7.1], 0.18, { off: 0.02, deep: 0.1 });
  north.window([l + 0.2, l + 1.3], [4.7, 6.7], { ...style, across: 2 });
  north.window([l + 1.6, l + 2.7], [5.6, 6.7], style);
  north.window([l + 2.95, l + 3.5], [4.7, 6.9], style);
  north.bar(CAP, [l, 5.62, 0.2], [r, 5.62, 0.2], 0.04);

  for (let u = l; u <= r; u += 0.24)
    north.panel(CAP, [u, u + 0.04], [4.6, 5.6], 0.2);
}

/** The round wall on the street, from its middle to the square. */
const ROUND: Place[] = [
  [-3.17, 22.66],
  [-2.21, 23.12],
  [-1.23, 23.53],
  [-0.3, 23.74],
  [0.63, 23.82],
  [2.31, 23.75],
  [4.04, 23.31],
  [5.39, 22.78],
  [6.54, 22.07],
  [7.7, 20.73],
  [8.39, 19.69],
];

function roundWall(b: ModelBuilder, glass: PaneBuilder) {
  const fronts = ROUND.slice(1).map((p, i) =>
    wallFront(b, glass, ROUND[i], p, 0.05)
  );

  // Painted boards, and past the round end the same metal as at the front.
  const street = wallFront(b, glass, [-20.37, 9.11], [-3.17, 22.66], 0.05);

  for (const front of [street, ...fronts]) {
    front.panel(BOARDS, [0, front.length], [-0.4, 6.5], 0);

    for (let y = 0.8; y < 6.3; y += 1.05)
      front.panel(CAP, [0, front.length], [y, y + 0.035], 0.008);
  }

  const side: Place[] = [
    [8.39, 19.69],
    [9.36, 17.04],
    [10.1, 11.49],
    [10.84, 4.73],
  ];

  side.slice(1).forEach((p, i) => {
    const front = wallFront(b, glass, side[i], p, 0.05);
    front.panel(METAL, [0, front.length], [0.5, 4.27], 0);
    front.panel(0x7c7c7c, [0, front.length], [-0.4, 0.5], 0);

    for (let u = 0.4; u < front.length; u += 0.8)
      front.panel(SEAM, [u, u + 0.04], [0.5, 4.27], 0.03);
  });

  // A band of thin louvres, its colours running into each other.
  const tones = [0x9a9a9a, 0x868686, 0x6c6c6c, 0x747474, 0x808080, 0x5c5c5c];

  fronts.forEach((front, i) => {
    const end = front.length;

    front.box(
      tones[i % tones.length],
      [-0.03, end + 0.03],
      [3.7, 4.56],
      [0.02, 0.2]
    );

    for (let k = 1; k < 6; k++)
      front.panel(
        0x4a4a4a,
        [-0.03, end + 0.03],
        [3.68 + k * 0.15, 3.71 + k * 0.15],
        0.205
      );

    if (i < fronts.length - 3)
      front.box(LAMP, [0, end], [4.86, 4.91], [0.02, 0.09], 0xb0b0b0);
  });

  // Its name goes round with it.
  const lengths = fronts.map((front) => front.length);

  const write = (text: string, start: number, y: number, size: number) => {
    let u = start;

    for (const letter of text) {
      let [i, along] = [0, u];

      while (along > lengths[i]) along -= lengths[i++];
      painted(b, letter, fronts[i].at(along, y, 0.04), fronts[i].way, {
        size,
        weight: size > 0.5 ? 0.24 : 0.18,
      });
      u += widthOf(letter) * size + size * 0.24;
    }
  };

  const total = lengths.reduce((sum, length) => sum + length, 0);
  b.use(0xa8a8a8, 0x707070);
  write("CIRCA", total - 4, 5.3, 0.8);
  write("THEATRE", total - 3.4, 4.8, 0.32);

  // A way in for scenery, set back under it.
  const [back, last] = fronts.slice(-2);
  back.panel(0x343434, [0.1, back.length], [0.4, 3.7], 0.02);
  last.panel(0x343434, [0, last.length], [0.4, 3.7], 0.02);
  back.door([0.2, 1.7], [0.45, 2.7], { tone: 0x464646, trim: TIMBER });

  for (let k = 0; k < 3; k++)
    back.box(
      0x9a9a9a,
      [0, back.length],
      [-0.4, 0.4 - k * 0.2],
      [0.02, 0.4 + k * 0.3]
    );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  chambers(b, glass);
  corner(b, glass);
  const wall = metalPart(b, glass);
  canopy(b, wall);
  terrace(b, glass, wall);
  timberCorner(b, glass);
  house(b, glass);
  roundWall(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const circa: Civic = {
  id: "circa",
  name: "Circa Theatre",
  osm: 62153752,
  site: [1749090.9, 5427485.2, 2.8],
  create,
};

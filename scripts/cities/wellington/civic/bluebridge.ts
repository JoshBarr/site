import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { sweep, patch } from "./interislander";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Bluebridge ferries' terminal on Waterloo Quay (AONUI Architecture): a
// low hall with a long curved front, dark blue now from end to end, with a
// tall box at one end of it and a curved wall of its own at the other.
//
// The council's 2022 model has the walls and the thin canopy round the curve.
// The company's names, the stripes and the bars over the windows were measured
// off that model's own photos (WCC and AAM, 2022). The posts under the canopy
// and the frame of the big door are from the architects' photo, taken when it
// was new and still white and red. How far things stand out is by eye.

const LETTER = 0xd2d2d2;
const GLOW = 0x242424;
const STRIPE = 0xc6c6c6;
const BLUE = 0x3e3e3e;
const EDGE = 0x5a5a5a;
const DOOR = 0x8a8a8a;
const PLINTH = 0x8c8c8c;

const DOWN = -0.8;

/** The long curve above the canopy, from the tall box round to the south. */
const CURVE: Place[] = [
  [12.99, -18.56],
  [11.95, -18.31],
  [9.29, -17.11],
  [7.15, -15.97],
  [4.92, -14.2],
  [2.9, -12.36],
  [0.85, -9.85],
  [-0.58, -7.54],
  [-1.73, -5.02],
  [-3.3, 0.79],
  [-3.34, 5.01],
  [-2.62, 10.12],
  [-1.14, 14.06],
];

/** The outer face of the curved wall that stands apart. */
const FIN: Place[] = [
  [-11.34, 7.55],
  [-10.93, 10.19],
  [-10.22, 12.96],
  [-9.44, 15.29],
  [-7.59, 19.19],
  [-6.64, 20.63],
];

/** The edge of the canopy. */
const CANOPY: Place[] = [
  [10.1, -20.8],
  [5.4, -18.3],
  [1.1, -14.8],
  [-2.1, -10.8],
  [-4.6, -5.9],
  [-6.1, -1.4],
  [-6.6, 3.4],
  [-6.4, 7.5],
];

/** A bent wall, measured along from its left end as one length. */
class Bent {
  private readonly parts: { wall: Elevation; from: number }[] = [];
  readonly length: number;

  constructor(b: ModelBuilder, corners: Place[]) {
    let from = 0;

    corners.slice(1).forEach((end, i) => {
      const wall = new Elevation(b, corners[i], end);

      this.parts.push({ wall, from });
      from += wall.length;
    });
    this.length = from;
  }

  /** The straight parts that lie in a length of it, each by its own ruler. */
  between([l, r]: Span) {
    return this.parts.flatMap(({ wall, from }) => {
      const span: Span = [
        Math.max(l - from, 0),
        Math.min(r - from, wall.length),
      ];

      return span[1] - span[0] > 0.01 ? [{ wall, span, from }] : [];
    });
  }

  /** A stripe round the bends. */
  stripe(length: Span, y: Span, v: number) {
    for (const { wall, span } of this.between(length)) patch(wall, span, y, v);
  }

  /** Words set out to fill a length, each letter square to its own part. */
  words(text: string, [l, r]: Span, y: number, size: number, weight = 0.19) {
    const letters = [...text];
    const gap = 0.06;
    const wide = (c: string) => (c === " " ? 0.36 : widthOf(c));
    const plain = letters.reduce((sum, c) => sum + wide(c) + gap, -gap) * size;
    const spread = (r - l - plain) / (letters.length - 1);
    let u = l;

    for (const c of letters) {
      const middle = u + (wide(c) * size) / 2;

      const on =
        this.parts.findLast(({ from }) => middle >= from) ?? this.parts[0];

      if (c !== " ")
        on.wall.letters(c, [middle - on.from, y, 0.05], size, {
          weight,
          depth: 0.02,
          flat: true,
        });

      u += (wide(c) + gap) * size + spread;
    }
  }
}

/** The company's name with what it runs under it, starting a little in. */
function name(on: Bent, [l, r]: Span, y: number, size: number) {
  on.words("BLUEBRIDGE", [l, r], y, size);
  on.words(
    "COOK STRAIT FERRIES",
    [l + (r - l) * 0.08, r - (r - l) * 0.02],
    y - size * 0.76,
    size * 0.42
  );
}

/** Two white stripes, cut on the slant, the lower one shorter. */
function stripes(on: Bent, to: number, [low, high]: Span, tall: number) {
  for (const [y, end] of [
    [high, to],
    [low, to - 0.35],
  ])
    for (const { wall, span, from } of on.between([0, end])) {
      const last = from + span[1] > end - 0.02;

      wall.face(
        [
          [span[0], y, 0.05],
          [span[1] - (last ? tall : 0), y, 0.05],
          [span[1], y + tall, 0.05],
          [span[0], y + tall, 0.05],
        ],
        [0, 0, 1]
      );
    }
}

/** The side towards the ships, with its row of glass under white bars. */
function shipSide(b: ModelBuilder) {
  const corners: Place[] = [
    [-1.02, 14.47],
    [17.1, 1.25],
  ];

  const on = new Bent(b, corners);
  const wall = new Elevation(b, corners[0], corners[1]);

  b.use(STRIPE);
  stripes(on, 8.2, [4.52, 4.95], 0.22);
  b.use(LETTER, GLOW);
  name(on, [8.7, 14.4], 4.5, 0.7);

  // An upright beside each small pane, and the sill they all stand on.
  b.use(STRIPE);

  for (const [l, r] of [
    [1, 5],
    [5.15, 14.5],
    [14.65, 20],
  ] satisfies Span[]) {
    wall.block([l, r], [2.66, 2.84], 0.12);

    const count = Math.round((r - l) / 1.17);

    for (let i = 0; i <= count; i++) {
      const u = l + ((r - l - 0.1) * i) / count;

      wall.block([u, u + 0.1], [2.84, 3.5], 0.1, 0, "upright");
    }
  }

  wall.surround({ u: [20.6, 22.1], y: [DOWN, 2.6] }, 0.12, 0.1);
  wall.block([21.3, 21.42], [DOWN, 2.6], 0.08, 0, "upright");
  b.use(PLINTH);
  wall.block([0, 20.4], [DOWN, 0.18], 0.08);
}

/** The tall box: a name on its side, and the baggage hall's door on its end. */
function tallBox(b: ModelBuilder) {
  const side = new Bent(b, [
    [20.51, -6.87],
    [18.2, -20.45],
  ]);

  b.use(STRIPE);
  stripes(side, 3.35, [4.74, 5.34], 0.3);
  b.use(LETTER, GLOW);
  name(side, [4, 11.35], 4.73, 0.95);

  const end = new Elevation(b, [18.2, -20.45], [12.83, -19.53]);

  b.use(DOOR);
  end.block([0.55, 4.85], [DOWN, 5.3], 0.03);
  b.use(BLUE);
  end.surround({ u: [0.55, 4.85], y: [DOWN, 5.3] }, 0.5, 0.3);

  for (let y = 0.3; y < 5.2; y += 0.36)
    patch(end, [0.6, 4.8], [y, y + 0.05], 0.035);
}

/** The curve: stripes that run most of its length, then the name. */
function curve(b: ModelBuilder) {
  const on = new Bent(b, CURVE);
  // The name's on the long flat part near its south end.
  const from = on.length - 6.02 - 4.22 - 5.16 - 4.21;

  b.use(STRIPE);
  stripes(on, from - 0.35, [4.24, 4.64], 0.2);
  b.use(LETTER, GLOW);
  name(on, [from + 0.2, from + 4.75], 4.35, 0.68);
  b.use(STRIPE);
  on.stripe([from + 1, on.length - 4.2], [3.42, 3.52], 0.05);
  b.use(EDGE);

  for (const { wall, span } of on.between([0, on.length]))
    wall.block(span, [5.2, 5.34], 0.07, -0.1);
}

/** The wall on its own: a white top with the owner's name, and the ferries'. */
function fin(b: ModelBuilder) {
  const on = new Bent(b, FIN);

  // The white is cut on the slant at its far end.
  b.use(LETTER, 0x141414);

  for (const { wall, span, from } of on.between([0, 11.4])) {
    const last = from + span[1] > 11.39;

    wall.face(
      [
        [span[0], 4.42, 0.04],
        [span[1] - (last ? 0.8 : 0), 4.42, 0.04],
        [span[1], 5.68, 0.04],
        [span[0], 5.68, 0.04],
      ],
      [0, 0, 1]
    );
  }

  b.use(BLUE);
  on.words("STRAIT", [5.2, 8.7], 4.7, 0.7, 0.22);
  b.use(0x929292);
  on.words("NZ", [8.95, 10.15], 4.7, 0.7, 0.16);
  b.use(LETTER, GLOW);
  name(on, [2.6, 10.3], 3, 0.95);
  b.use(PLINTH);

  for (const { wall, span } of on.between([0, on.length]))
    wall.block(span, [DOWN, 0.3], 0.07);
}

/** The canopy's edge, its posts, and lamps under it. */
function canopy(b: ModelBuilder) {
  const edge = new Bent(b, CANOPY);

  b.use(EDGE);

  for (const { wall, span } of edge.between([0, edge.length]))
    wall.moulding(
      span,
      [
        [-0.1, 2.72],
        [0.04, 2.76],
        [0.06, 2.98],
        [-0.12, 3.02],
      ],
      false
    );

  for (let u = 1.4; u < edge.length; u += 4.35)
    for (const { wall, from } of edge.between([u, u + 0.05])) {
      b.use(EDGE);
      b.cylinder(
        wall.at([u - from, DOWN, -1.15]),
        wall.at([u - from, 2.8, -0.95]),
        0.13
      );
      b.use(0x808080, 0xffffff);
      wall.block([u - from + 1.9, u - from + 2.15], [2.66, 2.71], -1.3, -1.55);
    }
}

export const bluebridge: Civic = {
  id: "bluebridge",
  name: "Bluebridge Ferry Terminal",
  osm: 153924628,
  site: [1749185.6, 5428617.7, 2.1],
  create: () => {
    const b = new ModelBuilder();

    shipSide(b);
    tallBox(b);
    curve(b);
    fin(b);
    canopy(b);

    // A thin cap round the top of the box.
    b.use(EDGE);
    sweep(
      b,
      [
        [20.51, -6.87],
        [18.2, -20.45],
        [12.83, -19.53],
        [15.14, -5.95],
      ],
      [
        [0, 6],
        [0.06, 6],
        [0.06, 6.14],
        [-0.2, 6.14],
      ]
    );

    return { solid: b.build() };
  },
};

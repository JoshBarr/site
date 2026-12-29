import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { around } from "./reserveBank";
import type { Civic } from "./types";

// The Aon Centre, 1 Willis Street: a square tower of dark glass from 1984,
// built as the BNZ Centre. The council's block has its shape, and its windows
// are read off the council's own pictures of the sides, all nine by
// twenty-four of them, with the two open floors of plant in the middle. Here's
// what those leave out: the fine bars over the glass, the braces that show
// through it at the top and the foot, the legs it stands on, the signs on its
// roof and the black verandah along Willis Street.
//
// Off Tom Ackroyd's photos on Wikimedia Commons (AON_Centre,_Wellington.jpg
// and MLC_and_AON_Centre_buildings, 2023), and Alixun's of the street on
// Panoramax (2025) for the shops.
//
// Guessed: that the braces are the same on all four sides (I could make them
// out on two), and that the signs are lit at night.

const BAR = 0x5e5e5e;
const FRAME = 0x4c4c4c;
const BRACE = 0x464646;
const BEAM = 0x6e6e6e;
const DARK = 0x3a3a3a;
const BLACK = 0x404040;
const WHITE = 0xd0d0d0;

const TOP = 98.9;
const FOOT = 10.05;

/** Its windows: the first one's left side, how wide, and how far apart. */
const FIRST = 0.94;
const WIDE = 2.65;
const PITCH = 3.7;
const HEAD = 97.2;
const STOREY = 3.675;
const TALL = 2.6;

/** Its corners, each side left to right as it's seen from outside. */
const TOWER: Place[] = [
  [20.4, -17.8],
  [-11.2, -31.8],
  [-25.1, -0.4],
  [6.5, 13.6],
];

const PLANT: Place[] = [
  [14.7, -15.8],
  [-8.95, -26.45],
  [-19.4, -2.9],
  [4.1, 8.1],
];

/** The bays with a brace across two floors, and which way each goes up. */
const BRACES: readonly (readonly [bay: number, way: 1 | -1])[] = [
  [0, -1],
  [2, 1],
  [3, -1],
  [5, 1],
  [6, -1],
  [8, 1],
];

const left = (bay: number) => FIRST + bay * PITCH;

function braces(e: Elevation) {
  e.b.use(BRACE);

  for (const [row, turn] of [
    [0, 1],
    [22, -1],
  ])
    for (const [bay, way] of BRACES) {
      const high = HEAD - STOREY * row;
      const low = high - STOREY - TALL;
      const [l, r] = [left(bay) - 0.35, left(bay) + WIDE + 0.35];
      const [foot, head] = way * turn > 0 ? [l, r] : [r, l];

      e.face(
        [
          [foot - 0.28, low, 0.035],
          [foot + 0.28, low, 0.035],
          [head + 0.28, high, 0.035],
          [head - 0.28, high, 0.035],
        ],
        [0, 0, 1]
      );
    }
}

/** One side: the bars over its glass, and what it stands on. */
function side(e: Elevation) {
  braces(e);
  e.b.use(BAR);

  for (let bay = 0; bay < 9; bay++)
    for (const u of [left(bay), left(bay) + WIDE])
      e.block([u - 0.05, u + 0.05], [FOOT, TOP], 0.13, 0, "upright");

  for (let k = 0; k < 24; k++)
    for (const y of [HEAD - STOREY * k, HEAD - STOREY * k - TALL])
      e.moulding(
        [0.05, e.length - 0.05],
        [
          [0, y - 0.05],
          [0.09, y - 0.05],
          [0.09, y + 0.05],
        ],
        false
      );

  // The legs, and the dark lobby set back between them.
  const third = (e.length - 1.3) / 3;

  for (let i = 0; i < 3; i++) {
    const [l, r] = [1.3 + third * i, third * (i + 1)];

    e.b.use(DARK, 0x262626);
    e.face(
      [
        [l, -2, 0.03],
        [r, -2, 0.03],
        [r, 8.4, 0.03],
        [l, 8.4, 0.03],
      ],
      [0, 0, 1]
    );

    e.b.use(FRAME);
    e.row([l, r], [-2, 8.4], 0.08, 1.6, 0.08);
  }

  e.b.use(FRAME);

  for (let i = 0; i < 4; i++)
    e.block([third * i, third * i + 1.3], [-2, 8.4], 0.55, 0, "upright");
}

const roofSigns: readonly (readonly [side: number, along: number])[] = [
  [0, 21.4],
  [1, 12.6],
  [2, 4.4],
  [3, 21.4],
];

/** Along Willis Street: the verandah's black fascia, its shops' names. */
function verandah(b: ModelBuilder) {
  const e = new Elevation(b, [-20.5, -48.8], [-45.7, 7.9]);
  const reach = 1.9;
  const under: Span = [2.75, 2.95];

  b.use(BLACK);
  e.moulding(
    [-0.4, e.length + 0.2],
    [
      [0, under[0]],
      [reach, under[1]],
      [reach, under[1] + 0.12],
      [0, 4.6],
    ]
  );

  // The folds of its steel.
  b.use(0x565656);

  for (let u = 0.6; u < e.length; u += 1.55)
    e.face(
      [
        [u, 3.12, reach - 0.02],
        [u + 0.16, 3.12, reach - 0.02],
        [u + 0.16, 4.62, 0.04],
        [u, 4.62, 0.04],
      ],
      [0, 1, 1]
    );

  // Posts between the shops, and the boards that hang over the path.
  b.use(DARK);

  for (const u of [0.2, 13.75, 26.75, 38.75, 49.75, 60.6])
    e.block([u - 0.45, u + 0.45], [-2, 2.8], 0.12, 0, "upright");

  for (const u of [8, 33, 55]) {
    const sign = new Elevation(b, e.place(u, 0.35), e.place(u, 1.55));
    const back = new Elevation(b, e.place(u, 1.55), e.place(u, 0.35));

    b.use(0x3e3e3e, 0x141414);
    sign.block([0, 1.2], [1.35, 2.55], 0.05, -0.05);
    b.use(WHITE, 0x8a8a8a);

    for (const face of [sign, back]) {
      face.block([0.06, 1.14], [1.4, 1.66], 0.065, 0.05);
      face.shape(
        [
          [0.2, 1.8],
          [0.95, 1.8],
          [0.95, 2.05],
          [0.45, 2.4],
          [0.2, 2.4],
        ],
        0.065,
        0.05
      );
    }

    b.use(0x3e3e3e);

    for (const face of [sign, back])
      face.letters("WILLIS LANE", [0.6, 1.46, 0.07], 0.13, {
        depth: 0.01,
        flat: true,
      });
  }

  b.use(WHITE, 0xa0a0a0);
  e.letters("WILLIS LANE", [54.8, 1.75, 0.16], 0.5, {
    depth: 0.03,
    flat: true,
  });
  e.letters("KATHMANDU", [44, 1.75, 0.16], 0.5, { depth: 0.03, flat: true });
  e.letters("LEGO", [20, 1.75, 0.16], 0.55, {
    depth: 0.03,
    flat: true,
    weight: 0.24,
  });
}

function build() {
  const b = new ModelBuilder();

  TOWER.forEach((p, i) => side(new Elevation(b, p, TOWER[(i + 1) % 4])));

  // The beam over the legs, and the pale edge of the roof.
  b.use(BEAM);
  around(b, TOWER, [
    [0, 8.4],
    [0.6, 8.4],
    [0.6, 9.4],
    [0.3, FOOT],
    [0, FOOT],
  ]);
  b.use(0x8a8a8a);
  around(b, TOWER, [
    [0, 98.7],
    [0.16, 98.7],
    [0.16, 99.02],
    [-0.3, 99.02],
  ]);

  b.use(0xe0e0e0, 0xd8d8d8);

  for (const [i, u] of roofSigns)
    new Elevation(b, PLANT[i], PLANT[(i + 1) % 4]).letters(
      "AON",
      [u, 99.7, 0.35],
      2.6,
      { weight: 0.24, depth: 0.25 }
    );

  verandah(b);

  return { solid: b.build() };
}

export const aonCentre: Civic = {
  id: "aonCentre",
  name: "Aon Centre",
  osm: 842911391,
  site: [1748762.9, 5427861.2, 2.8],
  create: build,
};

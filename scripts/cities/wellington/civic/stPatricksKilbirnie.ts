import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  type Aspect,
  facing,
  type Gable,
  timber,
  verge,
} from "./allSaintsHataitai";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Civic } from "./types";

// St Patrick's, Kilbirnie, of 1990: a low church of white boards over a base of
// blockwork, under one big hipped roof, with a white flat-roofed way in from
// the street behind an open gabled frame.
//
// The frame, the canopy, the boards with the times and the little gables on
// the roof are off a small street photo in the parish's own history. The base
// is off the council's aerial photos of 2025, as is the skylight. Its windows
// are the ones read off those photos, not modelled here.
//
// The block has the frame as a solid slab, and a box for the boards: `gone`
// leaves them out.
//
// Guessed: how far down the boards with the times come. A big tree hides the
// north-east side.

const WHITE = 0xb2b2b2;
const BLOCKWORK = 0x7c7c7c;
const LEDGE = 0x929292;
const BOARD = 0xa2a2a2;
const HEADING = 0x4c4c4c;
const DARK = 0x3a3a3a;
const LEGS = 0x8e8e8e;

/** Where the white boards stop and the blockwork starts, all the way round. */
const LINE = 1.4;

interface Side {
  aspect: Aspect;
  out: number;
  u: Span;
  foot: number;
  holes?: Opening[];
}

const SIDES: Side[] = [
  // To the street, north-west.
  {
    aspect: { from: [6.36, -11.68], right: [-0.4785, 0.8781] },
    out: 8.75,
    u: [2, 19.2],
    foot: -1.6,
  },
  // To the playground, south-east, with a door and two windows in it.
  {
    aspect: { from: [-5.29, 9.49], right: [0.487, -0.8734] },
    out: 13.95,
    u: [0, 10.65],
    foot: -2.6,
    holes: [
      { u: [0.95, 2.7], y: [-0.28, 0.72] },
      { u: [5.4, 6.4], y: [-1.18, 0.82] },
      { u: [7.95, 9.7], y: [0.17, 0.77] },
    ],
  },
  // To the car park, east, with the garage.
  {
    aspect: { from: [3.41, 11.76], right: [-0.2781, -0.9606] },
    out: 14.11,
    u: [2.55, 14.4],
    foot: -2.7,
    holes: [{ u: [4.8, 8.3], y: [-0.99, 0.86] }],
  },
  {
    aspect: { from: [2.01, 1.06], right: [0.8836, 0.4682] },
    out: 11.16,
    u: [0, 11.4],
    foot: -2.6,
  },
];

function base(b: ModelBuilder) {
  for (const { aspect, out, u, foot, holes = [] } of SIDES) {
    const e = facing(b, aspect, out);

    b.use(BLOCKWORK);
    e.skin(u, [foot, LINE], 0.03, holes);
    b.use(LEDGE);
    e.block(u, [LINE, LINE + 0.07], 0.07);
  }
}

/** The frame's front, from its north end, and how thick it is. */
const FRAME = { from: [-15.2, 2.6], to: [-13.6, 7.9] } as const;
const THICK = -0.5;

function frame(b: ModelBuilder) {
  const e = new Elevation(b, FRAME.from, FRAME.to);
  const wide = e.length;
  const middle = wide / 2;

  b.use(WHITE);

  for (const side of [-1, 1]) {
    const at = (out: number, y: number): Span => [middle + side * out, y];

    // A leg, then the slope from it up to the point.
    e.shape(
      [
        at(middle, -0.2),
        at(middle, 4.8),
        at(middle - 0.45, 4.55),
        at(middle - 0.45, -0.2),
      ],
      0,
      THICK
    );
    e.shape(
      [
        at(middle, 4.8),
        at(0, 6.22),
        at(0, 5.72),
        at(middle - 0.45, 4.49),
        at(middle - 0.45, 4.55),
      ],
      0,
      THICK
    );
  }

  e.block([-0.2, wide - 0.45], [3.42, 3.8], 0.04, THICK);
  e.block([middle - 0.05, middle + 0.05], [3.8, 5.75], -0.2, -0.3, "upright");
}

/**
 * The boards with the times of the services, under pointed heads. They meet at
 * a post in front of the frame, one for each way along the street.
 */
function notices(b: ModelBuilder) {
  for (const e of [
    new Elevation(b, [-14.85, 3.65], [-15.35, 5.1]),
    new Elevation(b, [-15.35, 5.1], [-14.1, 5.85]),
  ]) {
    const wide = e.length;

    const board = (inset: number, v: number, back: number) =>
      e.shape(
        [
          [inset, 2 + inset],
          [wide - inset, 2 + inset],
          [wide - inset, 3.1 - inset],
          [wide / 2, 3.28 - inset],
          [inset, 3.1 - inset],
        ],
        v,
        back
      );

    b.use(WHITE);
    board(0, 0, -0.08);
    b.use(BOARD);
    board(0.07, 0.02, 0);
    b.use(HEADING);
    e.block([0.07, wide - 0.07], [2.72, 2.9], 0.03, 0.01, "hung");

    // Rows of small print.
    for (const y of [2.16, 2.3, 2.44, 2.58])
      e.block([0.16, wide - 0.2], [y, y + 0.045], 0.03, 0.02, "hung");
  }

  b.use(LEGS);

  for (const [x, z] of [
    [-14.83, 3.62],
    [-15.38, 5.1],
    [-14.07, 5.87],
  ])
    timber(b, [x, 0, z], [x, 3.12, z], 0.065);
}

/** The flat white roof from the frame to the door. */
function canopy(b: ModelBuilder) {
  const ring = (y: number): Vec[] => [
    [-10.5, y, 1.32],
    [-14.72, y, 2.55],
    [-13.22, y, 7.62],
    [-9.05, y, 6.25],
  ];

  b.use(WHITE);
  b.loft([ring(3.44), ring(3.86)]);
}

/** The small gables on both sides of the roof, near its top. */
function gablets(b: ModelBuilder) {
  for (const e of [
    new Elevation(b, [0, 2.8], [1.4, 7.4]),
    new Elevation(b, [6.7, 5.8], [5.4, 1.3]),
  ]) {
    const middle = e.length / 2;
    const gable: Gable = { middle, top: 9.42, pitch: 0.63, reach: middle };

    b.use(DARK);
    e.face(
      [
        [middle - 1.7, 7.94, 0.06],
        [middle + 1.7, 7.94, 0.06],
        [middle, 9.05, 0.06],
      ],
      [0, 0, 1]
    );
    b.use(LEDGE);
    verge(e, gable, { down: 0.2, wide: 0.16, v: 0.14 });
  }
}

/** The skylight in the roof's east slope. */
function skylight(b: ModelBuilder) {
  const at = (along: number, out: number): Vec => [
    11.75 - 0.2781 * along + 0.9606 * out,
    4.56 - 0.207 * out,
    1.65 - 0.9606 * along - 0.2781 * out,
  ];

  b.use(BOARD);
  b.polygon(
    [11.75, 0, 1.65],
    [at(-1.15, -0.42), at(1.15, -0.42), at(1.15, 0.42), at(-1.15, 0.42)]
  );
}

function create() {
  const b = new ModelBuilder();

  base(b);
  frame(b);
  notices(b);
  canopy(b);
  gablets(b);
  skylight(b);

  return { solid: b.build() };
}

export const stPatricksKilbirnie: Civic = {
  id: "stPatricksKilbirnie",
  name: "St Patrick’s Catholic Church, Kilbirnie",
  osm: 257577168,
  site: [1750140, 5424513.9, 3.9],
  gone: [
    {
      outline: [
        [-15.7, 2.3],
        [-14.4, 2.3],
        [-12.85, 7.9],
        [-13.9, 8.1],
        [-15.9, 5.4],
      ],
      high: 6.5,
    },
  ],
  create,
};

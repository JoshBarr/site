import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { balustrade, course, pediment, pilaster, sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { footway } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { signboard, stripes } from "./riddifordMiddle";
import { upstand } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { prop } from "./shopParts";
import { bullnose, lamps, posts, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Pearce's Boot Arcade, 133 to 137 Riddiford Street: a plaster front in three
// bays, the middle one standing forward under a pediment, with carved heads to
// its windows and its name still on its frieze. The café Black Coffee, a
// barber and the back of a pharmacy are in its shops.
//
// The council's block is behind it, less the verandah. The front's off Alixun's
// photos of April 2025 on Panoramax, and its sizes off the council's aerial
// photos (2022). Its name's from the Newtown history on newtown.org.nz.
//
// Guessed: the middle of the frieze and of the parapet, behind trees in every
// photo, what the carving is of, and the shops in the verandah's shade.

const WALL = 0xb2b2b2;
const PALE = 0xbebebe;
const CARVED = 0x929292;
const SASH = 0xc6c6c6;

/** The front, a little out from the council's. */
const START: Place = [-19.07, -1.51];
const END: Place = [-16.63, 9.99];

/** The middle bay, and how far it stands forward. */
const MIDDLE: Span = [3.75, 7.65];
const OUT = 0.48;

const SILL = 5.9;
const HEADS = 8.38;
const EDGE = 2.3;

const ground = (u: number) => -0.42 + u * 0.025;

interface Bay {
  span: Span;
  v: number;
  lights: Span[];
}

const BAYS: Bay[] = [
  {
    span: [0, 3.75],
    v: 0,
    lights: [
      [1.25, 1.9],
      [2.3, 2.95],
    ],
  },
  {
    span: MIDDLE,
    v: OUT,
    lights: [
      [4.62, 5.1],
      [5.42, 6.18],
      [6.5, 6.98],
    ],
  },
  {
    span: [7.65, 11.75],
    v: 0,
    lights: [
      [8.8, 9.45],
      [9.85, 10.5],
    ],
  },
];

/** The carving over a bay's windows: leaves in the two halves of a low gable. */
function carving(wall: Elevation, [l, r]: Span, v: number) {
  const { b } = wall;
  const middle = (l + r) / 2;
  const [foot, top] = [HEADS + 0.1, 8.98];

  const line: Span[] = [
    [l, foot],
    [middle, top - 0.1],
    [r, foot],
  ];

  b.use(shade(CARVED, 0.72));
  sheet(wall, line, v + 0.012);
  b.use(PALE);
  wall.band(line, 0.1, v + 0.1, v);

  for (const side of [-1, 1]) {
    const reach = (r - l) / 2 - 0.12;

    // Each half's leaves fan out from its foot by the mullion.
    for (const [i, [from, to, tall]] of (
      [
        [0.04, 0.2, 0.86],
        [0.2, 0.42, 0.7],
        [0.42, 0.66, 0.48],
        [0.66, 0.95, 0.24],
      ] satisfies [number, number, number][]
    ).entries()) {
      b.use(shade(CARVED, i % 2 ? 1.12 : 1.28));
      wall.face(
        [
          [middle + side * reach * from, foot + 0.03, v + 0.03],
          [middle + side * reach * to, foot + 0.03, v + 0.03],
          [
            middle + side * reach * (from + 0.03),
            foot + (top - foot - 0.1) * tall,
            v + 0.09,
          ],
        ],
        [0, 0, 1]
      );
    }
  }
}

function bay(wall: Elevation, glass: PaneBuilder, { span, v, lights }: Bay) {
  const { b } = wall;
  const [first, last] = [lights[0][0], lights[lights.length - 1][1]];
  const holes = lights.map((u): Opening => ({ u, y: [SILL, HEADS] }));
  b.use(WALL);
  wall.skin(span, [4.2, 9.85], v, holes, v - 0.24);

  for (const [i, hole] of holes.entries())
    sashes(wall, glass, hole, {
      v: v - 0.19,
      paint: SASH,
      meet: 0.52,
      frame: 0.06,
      lit: 0.4,
      seed: span[0] * 9 + i * 5 + 3,
    });

  b.use(PALE);
  wall.block([first - 0.16, last + 0.16], [SILL - 0.13, SILL], v + 0.13, v);
  wall.block([first - 0.1, last + 0.1], [HEADS, HEADS + 0.1], v + 0.07, v);

  // Slim strips beside the lights and between them.
  for (const u of [
    first - 0.09,
    ...lights.slice(1).map(([l], i) => (lights[i][1] + l) / 2),
    last + 0.09,
  ])
    wall.block(around(u, 0.055), [SILL, HEADS], v + 0.05, v, "upright");

  carving(wall, [first - 0.16, last + 0.16], v);
}

/** Broad pilasters at the ends of the bays, and on up the frieze. */
function piers(wall: Elevation) {
  const { b, length } = wall;

  for (const [u, half, v] of [
    [0.36, 0.26, 0],
    [MIDDLE[0] + 0.27, 0.21, OUT],
    [MIDDLE[1] - 0.27, 0.21, OUT],
    [length - 0.36, 0.26, 0],
  ]) {
    b.use(PALE);
    wall.block(around(u, half + 0.05), [5.46, 5.92], v + 0.14, v);
    pilaster(wall, u, half, [5.92, 8.94], v + 0.09, {
      tone: PALE,
      back: v,
      order: "leaves",
    });
    b.use(shade(WALL, 0.9));
    patch(wall, around(u, half * 0.55), [6.3, 8.2], v + 0.096);
    b.use(PALE);
    wall.block(around(u, half), [9.05, 9.46], v + 0.06, v, "upright");
  }
}

function top(wall: Elevation) {
  const { b, length } = wall;

  const line = [
    [0, 0],
    [MIDDLE[0], 0],
    [MIDDLE[0], OUT],
    [MIDDLE[1], OUT],
    [MIDDLE[1], 0],
    [length, 0],
  ].map(([u, v]) => wall.place(u, v));

  // The ledge under the windows, the frieze's foot and the cornice.
  for (const outline of [
    [
      [0, 5.16],
      [0.08, 5.2],
      [0.18, 5.34],
      [0.18, 5.42],
      [0, 5.47],
    ],
    [
      [0, 8.96],
      [0.08, 8.98],
      [0.11, 9.06],
      [0, 9.08],
    ],
    [
      [0, 9.44],
      [0.09, 9.46],
      [0.13, 9.56],
      [0.34, 9.66],
      [0.42, 9.8],
      [0.42, 9.86],
      [0, 9.9],
    ],
  ] satisfies Span[][]) {
    b.use(PALE);
    course(b, line, outline);
  }

  b.use(shade(PALE, 0.94));

  for (const [span, v] of [
    [[0.1, MIDDLE[0]], 0],
    [MIDDLE, OUT],
    [[MIDDLE[1], length - 0.1], 0],
  ] satisfies [Span, number][])
    wall.row(span, [9.5, 9.6], v + 0.2, 0.24, 0.12, v);

  b.use(0x5a5a5a);
  wall.letters("BOOT", [2.1, 9.13, 0.02], 0.27, { depth: 0.04 });
  wall.letters("ARCADE", [9.65, 9.13, 0.02], 0.27, { depth: 0.04 });

  for (const span of [
    [0.62, MIDDLE[0]],
    [MIDDLE[1], length - 0.62],
  ] satisfies Span[])
    balustrade(wall, span, [9.88, 11.02], -0.04, {
      tone: PALE,
      back: -0.36,
      every: 0.3,
      behind: 0x7c7c7c,
    });

  for (const u of [0.34, length - 0.34]) {
    b.use(PALE);
    upstand(wall, around(u, 0.28), [9.86, 11.06], 0.05, -0.62);
    wall.block(around(u, 0.35), [11.06, 11.18], 0.13, -0.68);
    b.use(shade(WALL, 0.88));
    patch(wall, around(u, 0.15), [10.1, 10.86], 0.056);
  }

  // The pediment, with a plain wall behind it.
  b.use(WALL);
  upstand(wall, MIDDLE, [9.86, 11.06], OUT - 0.3, -0.6);
  b.use(PALE);
  wall.block(
    [MIDDLE[0] - 0.05, MIDDLE[1] + 0.05],
    [11.06, 11.16],
    OUT - 0.24,
    -0.66
  );
  pediment(wall, MIDDLE, [9.9, 11.3], {
    v: OUT,
    back: OUT - 0.32,
    out: 0.28,
    thick: 0.28,
    tone: PALE,
    field: WALL,
    dentils: 0.3,
  });
  b.use(CARVED);
  wall.disc((MIDDLE[0] + MIDDLE[1]) / 2, 10.32, 0.24, OUT + 0.06, {
    sides: 10,
    back: OUT,
  });
}

/** The iron over the footpath, its ribbed ends, and the boards along it. */
function verandah(wall: Elevation) {
  const { b, length } = wall;
  bullnose(wall, [0, length], {
    high: 5.1,
    low: 4.42,
    reach: EDGE,
    paint: 0x707070,
    rib: 0x5e5e5e,
    gutter: 0xb4b4b4,
  });

  // Upright boards on the two ends, under the curve.
  b.use(0x9a9a9a);

  for (const [u, side] of [
    [0, -1],
    [length, 1],
  ])
    for (let v = 0.12; v < EDGE - 0.2; v += 0.24)
      wall.face(
        [
          [u + side * 0.01, 4.42, v],
          [u + side * 0.01, 4.42, v + 0.13],
          [u + side * 0.01, 4.94 - (v / EDGE) ** 3 * 0.3, v + 0.13],
          [u + side * 0.01, 4.98 - (v / EDGE) ** 3 * 0.3, v],
        ],
        [side, 0, 0]
      );

  const out = EDGE + 0.05;

  for (const [span, tone] of [
    [[0.03, 3.55], 0x484848],
    [[3.6, 6.2], 0xc2c2c2],
    [[6.24, 8.7], 0x767676],
    [[8.74, length - 0.03], 0xc2c2c2],
  ] satisfies [Span, number][])
    signboard(wall, span, [3.42, 4.3], out, tone);

  // The café's board turns the corner.
  const turn = new Elevation(b, wall.place(0, 0.1), wall.place(0, EDGE));
  signboard(turn, [0, turn.length], [3.42, 4.36], 0.04, 0x6c6c6c);

  b.use(0x585858);
  posts(wall, [0.2, 3.7, length - 0.2], EDGE - 0.12, ground, 4.36, 0.055);

  // One post's painted as a barber's pole.
  for (let y = ground(7.4) - 0.2, i = 0; y < 3.4; y += 0.3, i++) {
    b.use(i % 2 ? 0x565656 : 0xc4c4c4);
    prop(wall, [7.4, EDGE - 0.12], [y, y + 0.3], 0.065);
  }

  lamps(wall, [0.5, length - 0.5], 3.95, 1.1, 2.6);
}

function shops(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [1.5, 2.45], door: true, across: 1, over: 1 },
      { u: [2.6, 3.6], show: "tables" },
      { u: [4.05, 5.5], across: 1 },
      { u: [5.65, 6.6], door: true, across: 1, over: 1 },
      { u: [6.75, 7.6] },
      { u: [8, 9.55], across: 1 },
      { u: [9.7, 10.6], door: true, across: 1, over: 1 },
      { u: [10.75, 11.45] },
    ],
    {
      foot: ground,
      top: 3,
      up: 4.3,
      line: 2.35,
      tone: 0x606060,
      frame: 0x4a4a4a,
      riser: 0.5,
      glow: 0x94,
      seed: 135,
    }
  );
  b.use(0x484848);
  patch(wall, [0.3, 1.36], [ground(0), 3], 0.01);
  b.use(0xc4c4c4);
  stripes(wall, [0.36, 1.3], [ground(0) + 0.2, 2.9], 0.016, 0.28);

  // The piers between the shops.
  b.use(0x8e8e8e);

  for (const u of [0.12, 3.82, 7.8, 11.62])
    wall.block(around(u, 0.12), [-0.8, 4.3], 0.06, 0, "upright");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, START, END);
  const { length } = wall;

  for (const each of BAYS) bay(wall, glass, each);
  b.use(WALL);
  ends(wall, MIDDLE, [4.2, 9.85], OUT, 0);
  ends(wall, [0, length], [-0.9, 9.88], 0, -0.45);
  piers(wall);
  top(wall);
  shops(wall, glass);
  verandah(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const pearcesBootArcade: Civic = {
  id: "pearces-boot-arcade",
  name: "Pearce’s Boot Arcade, 135 Riddiford Street",
  osm: 561923667,
  site: [1748967.8, 5425068.7, 20.3],
  // Its verandah.
  gone: [
    {
      outline: footway(
        [
          [-18.7, -1.9],
          [-16.1, 10.4],
        ],
        3.6
      ),
      high: 4.8,
    },
  ],
  create,
};

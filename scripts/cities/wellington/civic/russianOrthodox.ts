import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { barges, type Gable, slopeAt, strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Russian Orthodox Church of Christ the Saviour, Darlington Road,
// Miramar: a plain plastered hall under a low iron roof, with no domes. What
// marks it is its west gable: three tall windows set deep in the wall between
// two square piers, and over them a cross made of small vents.
//
// The gable, the piers and the gutter are off KartaView's street photos of May
// 2019, from the north-west; the sizes, and where the first of the three
// windows is, off the council's aerial photos of 2022. The windows down both
// sides are read off those too.
//
// Guessed: how far down the three windows go, which a bus shelter hides, and
// the pier at the south corner, which is a copy of the north one.

const PLASTER = 0x868686;
const PIER = 0x909090;
const TRIM = 0xb4b4b4;
const HEADER = 0x9c9c9c;
const FASCIA = 0x4c4c4c;
const VENT = 0x3e3e3e;

const WEST: [Place, Place] = [
  [-10.14, -3.26],
  [-13.64, 6.64],
];

const MIDDLE = 5.25;

/** How far out the gable's face stands, for its windows to be deep in. */
const DEEP = 0.26;

const roof: Gable = {
  middle: MIDDLE,
  top: 7.2,
  pitch: 0.306,
  reach: 6.15,
  out: 0.5,
};

/** What's under the roof's edge there. */
const under = (u: number) => slopeAt(roof, u) - 0.22;

function gable(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, ...WEST);
  const foot = -0.6;
  const high = 5.3;

  const holes = [-2.65, 0, 2.65].map((from): Opening => ({
    u: [MIDDLE + from - 0.45, MIDDLE + from + 0.45],
    y: [0.9, 4.7],
  }));

  b.use(PLASTER);
  e.skin([0, e.length], [foot, high], DEEP, holes, 0);
  e.face(
    [
      [0, high, DEEP],
      [e.length, high, DEEP],
      [e.length, under(e.length), DEEP],
      [MIDDLE, under(MIDDLE), DEEP],
      [0, under(0), DEEP],
    ],
    [0, 0, 1]
  );

  for (const { u, y } of holes) {
    const [l, r] = u;

    e.glaze(
      glass,
      { u: [l, r], y: [y[0], 4.35] },
      { v: 0.08, across: 2, rise: 0.69, lit: 1, glow: 0x84 }
    );

    // The pale band over the glass, and the sill.
    b.use(HEADER);
    e.block([l, r], [4.35, y[1]], 0.13, 0, "hung");
    b.use(TRIM);
    e.block([l, r], [4.3, 4.37], 0.12, 0.02, "hung");
    e.moulding(
      [l - 0.05, r + 0.05],
      [
        [DEEP, y[0] - 0.12],
        [DEEP + 0.07, y[0] - 0.12],
        [DEEP + 0.07, y[0] - 0.04],
        [0, y[0] + 0.03],
      ]
    );
  }

  // The cross: a vent at its head, three across its arms and two down it.
  b.use(VENT);

  for (const [u, y] of [
    [0, 6.4],
    [-0.36, 6.02],
    [0, 6.02],
    [0.36, 6.02],
    [0, 5.55],
    [0, 5.12],
  ])
    strip(
      e,
      [MIDDLE + u - 0.09, MIDDLE + u + 0.09],
      [y - 0.13, y + 0.13],
      DEEP + 0.012
    );

  barges(e, roof, { wide: 0.18, paint: FASCIA, edge: TRIM, back: 0.3 });
}

/** The square piers at the gable's corners, each with a shallow cap. */
function piers(b: ModelBuilder) {
  const e = new Elevation(b, ...WEST);

  for (const [l, r] of [
    [-0.4, 0.62],
    [e.length - 0.62, e.length + 0.4],
  ] satisfies Span[]) {
    b.use(PIER);
    e.block([l, r], [-0.7, 5.35], 0.52, -0.5, "upright");

    // Its back, where it comes out past the side wall.
    e.face(
      [
        [l, -0.7, -0.5],
        [r, -0.7, -0.5],
        [r, 5.35, -0.5],
        [l, 5.35, -0.5],
      ],
      [0, 0, -1]
    );
    e.block([l - 0.05, r + 0.05], [5.35, 5.45], 0.57, -0.55);
    e.block([l - 0.03, r + 0.03], [5.2, 5.25], 0.55, -0.5);
  }
}

/** The gutters along the eaves, and the pipes down from them. */
function gutters(b: ModelBuilder) {
  b.use(TRIM);

  const north = new Elevation(b, [7.07, 1.71], [-9.81, -4.23]);
  const south = new Elevation(b, [-13.64, 6.64], [3.23, 12.59]);

  for (const e of [north, south])
    e.block([0.3, e.length - 0.6], [5.02, 5.14], 0.62, 0.5);

  for (const [e, u, foot] of [
    [north, 1.05, 3.62],
    [north, north.length - 1.2, 3.62],
    [south, 0.75, -0.5],
    [south, 9.65, -0.5],
  ] as const) {
    e.block([u - 0.05, u + 0.05], [foot, 4.75], 0.12, 0.02, "upright");
    e.moulding(
      [u - 0.05, u + 0.05],
      [
        [0.02, 4.75],
        [0.12, 4.75],
        [0.6, 5.02],
        [0.48, 5.04],
        [0.02, 4.86],
      ]
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  gable(b, glass);
  piers(b);
  gutters(b);

  return { solid: b.build(), glass: glass.build() };
}

export const russianOrthodox: Civic = {
  id: "russianOrthodox",
  name: "Russian Orthodox Church of Christ the Saviour",
  osm: 968946836,
  site: [1752771.3, 5425254.1, 4.9],
  create,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { type Aspect, cross, facing } from "./allSaintsHataitai";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// St George's Anglican Church on Ferry Street, Seatoun: a plain white church
// of the middle of last century, with a tall slab of a tower by its doors.
//
// The tower, the front and the doors are off the photo on the parish's page at
// Join My Church, and the rest off the council's aerial photos of 2022 and
// 2025.
//
// Guessed: the tower's two sides away from the street, which are taken to be
// as the ones across from them. Trees hide the end over the altar and the side
// against the hill, so nothing's added there but the edge of the roof.

const TRIM = 0xb4b4b4;
const LINE = 0x747474;
const SLATS = 0x707070;
const DARK = 0x3a3a3a;
const ROOF = 0x7e7e7e;
const BOARD = 0x464646;
const PANEL = 0x5c5c5c;

const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

const NORTHEAST: Aspect = { from: [9.85, 10.52], right: [-0.6833, -0.7301] };
const SOUTHEAST: Aspect = { from: [-5.14, 5.17], right: [0.705, -0.7092] };
const NORTHWEST: Aspect = { from: [5.25, -4.93], right: [-0.7287, 0.6848] };

/** The tower's corners, round from its south: the street's side is first. */
const TOWER: Place[] = [
  [13.37, 7.22],
  [15.12, 5.7],
  [13.2, 3.62],
  [11.45, 5.18],
];

/** Slats in an upright slot, in a thin white frame. */
function slot(e: Elevation, [l, r]: Span, [low, high]: Span) {
  const { b } = e;

  b.use(DARK);
  e.block([l, r], [low, high], 0.02, 0, "upright");
  b.use(SLATS);

  for (let y = low + 0.04; y < high - 0.08; y += 0.17)
    e.face(
      [
        [l, y, 0.07],
        [r, y, 0.07],
        [r, y + 0.1, 0.03],
        [l, y + 0.1, 0.03],
      ],
      [0, 0.4, 1]
    );

  b.use(TRIM);
  e.block([l - 0.05, l], [low, high], 0.08, 0, "upright");
  e.block([r, r + 0.05], [low, high], 0.08, 0, "upright");
  e.block([l - 0.05, r + 0.05], [low - 0.06, low], 0.1);
}

function tower(b: ModelBuilder) {
  TOWER.forEach((from, i) => {
    const e = new Elevation(b, from, TOWER[(i + 1) % 4]);

    // Each narrow side has two slots, cut across near the top so that the
    // wall between them is a cross; each wide side has one.
    if (i % 2 === 0)
      for (const [l, r] of [
        [0.7, 1.04],
        [1.28, 1.62],
      ] satisfies Span[]) {
        slot(e, [l, r], [10.1, 12.2]);
        slot(e, [l, r], [12.42, 12.95]);
      }
    else slot(e, [e.length / 2 - 0.3, e.length / 2 + 0.3], [10, 12.9]);

    b.use(LINE);

    for (const [y, tall] of [
      [9.12, 0.03],
      [8.8, 0.05],
      [7.45, 0.025],
    ])
      e.block([-0.02, e.length + 0.02], [y, y + tall], 0.025, 0, "hung");

    b.use(TRIM);
    e.block([-0.16, e.length + 0.16], [13.04, 13.2], 0.16, 0);
  });

  // The low peak on it.
  const middle: Vec = [
    TOWER.reduce((sum, p) => sum + p[0] / 4, 0),
    14.05,
    TOWER.reduce((sum, p) => sum + p[1] / 4, 0),
  ];

  const edge = TOWER.map(([x, z]): Vec => [
    middle[0] + (x - middle[0]) * 1.12,
    13.2,
    middle[2] + (z - middle[2]) * 1.12,
  ]);

  b.use(ROOF);
  edge.forEach((p, i) => {
    b.triangle([middle[0], 0, middle[2]], p, edge[(i + 1) % 4], middle);
  });

  // The notice on the side by the front.
  const street = new Elevation(b, TOWER[0], TOWER[1]);

  b.use(TRIM);
  street.block([0.2, 1.3], [1.85, 3.4], 0.12);
  b.use(BOARD);
  street.block([0.28, 1.22], [1.95, 3.3], 0.13, 0.1, "upright");
  b.use(TRIM);
  cross(street, [0.75, 2.45], 0.6, { v: 0.14, back: 0.125, half: 0.03 });
  street.row([0.42, 1.08], [2.1, 2.16], 0.135, 0.66, 0.62);
  street.row([0.42, 1.08], [2.24, 2.3], 0.135, 0.66, 0.62);

  // And the sign by the doors: a cross over two plaques.
  const side = new Elevation(b, TOWER[1], TOWER[2]);

  b.use(LINE);
  side.block([1.08, 1.8], [1.95, 2.55], 0.05);
  b.use(BOARD);
  side.block([1.08, 1.84], [1.25, 1.85], 0.05);
  b.use(TRIM);
  cross(side, [1.55, 1.98], 0.66, {
    v: 0.08,
    back: 0.05,
    half: 0.035,
    arm: 0.25,
    up: 0.62,
  });
}

/** The gable by the street, and the one window that goes most of the way up. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, SOUTHEAST, 12.93);
  const [l, r] = [3.55, 5.05];
  const [low, high, peak] = [2.7, 7.12, 7.62];
  const middle = 4.6;

  b.use(TRIM);
  e.face(
    [
      [l - 0.08, 0.7, 0.03],
      [r + 0.08, 0.7, 0.03],
      [r + 0.08, high + 0.05, 0.03],
      [middle, peak + 0.1, 0.03],
      [l - 0.08, high - 0.15, 0.03],
    ],
    [0, 0, 1]
  );
  b.use(DARK, 0x5c5c5c);
  e.face(
    [
      [l, low, 0.04],
      [r, low, 0.04],
      [r, high, 0.04],
      [middle, peak, 0.04],
      [l, high - 0.2, 0.04],
    ],
    [0, 0, 1]
  );

  for (const [from, to, heads] of [
    [l, middle, [high - 0.2, peak]],
    [middle, r, [peak, high]],
  ] satisfies [number, number, Span][]) {
    const [p, q] = straight(e.place(from, 0.07), e.place(to, 0.07), 1);

    glass.bay(p, q, {
      bay: 0,
      off: 0,
      foot: [low, low],
      head: heads,
      lookAt: DIM,
    });
  }

  b.use(TRIM);

  for (let y = low; y < 6.8; y += 0.74)
    e.block([l, r], [y - 0.09, y + 0.09], 0.12, 0.04, "all");

  for (const u of [l - 0.04, r + 0.04])
    e.block([u - 0.05, u + 0.05], [0.7, high - 0.1], 0.13, 0, "upright");

  // The grey panel under it.
  b.use(PANEL);
  e.block([l, r], [0.7, 2.55], 0.06, 0, "upright");

  b.use(TRIM);
  e.band(
    [
      [2.2, 7.2],
      [4.62, 8.22],
      [6.42, 7.46],
    ],
    0.2,
    0.32,
    -0.1
  );

  // The low wing between it and the tower.
  const wing = facing(b, SOUTHEAST, 13.4);

  b.use(TRIM);
  wing.block([6, 11.62], [3, 3.24], 0.42, -0.1);
  wing.block([7.17, 9.93], [1.62, 1.72], 0.08);

  for (const u of [7.2, 8.1, 9, 9.9])
    wing.block([u - 0.05, u + 0.05], [1.72, 2.72], 0.06, 0, "upright");
}

/** The way in, under a flat canopy, and the long gutter over the windows. */
function north(b: ModelBuilder) {
  const e = facing(b, NORTHEAST, 6.52);

  b.use(TRIM);
  e.block([2.72, 8.5], [2.98, 3.2], 0.95, -0.1);
  e.block([3.4, 7], [2.6, 2.7], 0.08);

  for (const u of [3.42, 4.32, 5.2, 6.08, 6.98])
    e.block([u - 0.06, u + 0.06], [0.1, 2.62], 0.09, 0, "upright");

  // Rails across the doors' lower halves.
  for (const u of [4.76, 5.64])
    e.block([u - 0.4, u + 0.4], [0.12, 0.42], 0.07, 0.02, "all");

  const nave = facing(b, NORTHEAST, 2.61);

  b.use(TRIM);
  nave.block([4.5, 25.2], [6.28, 6.44], 0.42, 0.3);

  // The pipe down between the windows.
  nave.block([9.78, 9.86], [3.3, 6.3], 0.1, 0.02, "upright");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  tower(b);
  front(b, glass);
  north(b);

  // The roof's edge over the altar's end.
  const back = facing(b, NORTHWEST, 14.21);

  b.use(TRIM);
  back.band(
    [
      [6.55, 7.05],
      [9.2, 8.22],
      [11.85, 7.05],
    ],
    0.18,
    0.25,
    -0.1
  );

  return { solid: b.build(), glass: glass.build() };
}

export const stGeorgesSeatoun: Civic = {
  id: "stGeorgesSeatoun",
  name: "St George’s Anglican Church, Seatoun",
  osm: 968946267,
  site: [1753049.2, 5423878.5, 9.7],
  create,
};

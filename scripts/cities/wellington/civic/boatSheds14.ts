import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  apron,
  behind,
  BLUE,
  DARK,
  doors,
  endWall,
  gables,
  lamp,
  type Line,
  recessed,
  roofs,
  streetWall,
  TRIM,
  WHITE,
} from "./boatShedParts";
import { strip } from "./chapelParts";
import { Elevation, head, type Opening } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The second row of boat sheds at Clyde Quay: fourteen white gables with a
// moulding inside a moulding, a dark beam all along under them, a low arched
// window over each pair of blue doors, and a pipe down between one shed and the
// next. Two later sheds painted blue all over stand at its east end.
//
// All of it is modelled, on the plan of the council's block. Its front's gables
// are half a metre too low there, so they're as high as the first row's, which
// photos have them level with. The doors are off the council's aerial photos of
// 2022, the fronts off a photo in NZ Life & Leisure of 2017, Bernard Spragg's
// of 2023 and Michael Coghlan's of 2016, and the roofs off the aerial photos of
// 2025.
//
// Guessed: the numbers, counted on from the row before; and the blue sheds'
// doors, which are only small in the photos, so they've no numbers. There's
// lettering on the west end that's too small to read in them, so it's left out.

const GROUND = -0.73;
const HEAD = 1.4;
const BEAM = 1.66;
const VALLEY = 1.93;
const PEAK = 2.55;
const TOP = 2.48;

const FRONT: [Place, Place] = [
  [27.2, -3.8],
  [-18.8, -1.4],
];

const WEST: Place = [-18.45, 4.95];
const MEET: Place = [27.55, 2.42];
const EAST: Place = [36.2, 1.95];
const STREET = [EAST, WEST];

const SHEDS = 14;
const FIRST = 1.48;
const EVERY = 3.285;
const DOOR = 2.14;

const middle = (i: number) => FIRST + EVERY * i;

/** The two blue sheds: their front, and how far back their west side goes. */
const BLUE_FRONT: [Place, Place] = [
  [38.3, -5.15],
  [27.75, -4.6],
];

const BLUE_BACK: [Place, Place] = [
  [38.7, 1.8],
  [28.1, 2.4],
];

function blueSheds(b: ModelBuilder) {
  const e = new Elevation(b, ...BLUE_FRONT);
  const half = e.length / 2;
  const [low, high] = [1.72, 2.62];
  const back = new Elevation(b, BLUE_BACK[1], BLUE_BACK[0]);

  // Pale iron on the roofs, one slope in the light.
  for (const i of [0, 1])
    for (const [end, paint] of [
      [i * half, 0xb2b2b2],
      [(i + 1) * half, 0x9e9e9e],
    ]) {
      const ridge = (i + 0.5) * half;

      const at = (u: number, y: number, v: number) =>
        v > 0 ? e.at([u, y, v]) : back.at([back.length - u, y, 0]);

      b.use(paint);
      const inside = e.at([ridge, -20, 0]);
      b.quad(
        inside,
        at(ridge, high, 0.2),
        at(ridge, high, -1),
        at(end, low, -1),
        at(end, low, 0.2)
      );
      b.use(0x8c8c8c);

      for (let k = 1; k < 5; k++) {
        const u = ridge + ((end - ridge) * k) / 5;
        const y = high - ((high - low) * k) / 5 + 0.012;
        const wide = 0.02;
        b.quad(
          inside,
          at(u - wide, y, 0.2),
          at(u - wide, y, -1),
          at(u + wide, y, -1),
          at(u + wide, y, 0.2)
        );
      }
    }

  const holes: Opening[] = [0.5, 1.5].map((k) => ({
    u: [half * k - 1.35, half * k + 1.35],
    y: [GROUND, HEAD - 0.05],
  }));

  b.use(0xa0a0a0);
  e.skin([0, e.length], [GROUND - 1.6, low], 0, holes, -0.07);

  for (const i of [0, 1]) {
    const ridge = (i + 0.5) * half;
    b.use(0xa0a0a0);
    e.face(
      [
        [i * half, low, 0],
        [(i + 1) * half, low, 0],
        [ridge, high, 0],
      ],
      [0, 0, 1]
    );
    b.use(BLUE);

    for (const end of [i * half, (i + 1) * half])
      e.face(
        [
          [end, low, 0.21],
          [ridge, high, 0.21],
          [ridge, high - 0.16, 0.21],
          [end, low - 0.16, 0.21],
        ],
        [0, 0, 1]
      );
    doors(e, ridge, 2.7, [GROUND, HEAD - 0.05]);
  }

  b.use(WHITE);

  for (const [from, to] of [
    [BLUE_FRONT[1], BLUE_BACK[1]],
    [BLUE_BACK[0], BLUE_FRONT[0]],
  ]) {
    const side = new Elevation(b, from, to);
    strip(side, [0, side.length], [-3, low], 0);
  }

  b.use(0x9a9a9a);
  back.face(
    [
      [0, -3, 0],
      [back.length, -3, 0],
      [back.length, low, 0],
      [0, low, 0],
    ],
    [0, 0, 1]
  );

  for (const i of [0, 1])
    back.face(
      [
        [i * half, low, 0],
        [(i + 1) * half, low, 0],
        [(i + 0.5) * half, high, 0],
      ],
      [0, 0, 1]
    );
  apron(e, [0, e.length], GROUND, [1.3, GROUND - 0.02]);
}

function create() {
  const b = new ModelBuilder();
  const e = new Elevation(b, ...FRONT);
  const end = e.length;
  const line = (u: number): Line => ({ u, back: behind(e, u, STREET) });
  const sheds = Array.from({ length: SHEDS }, (_, i) => i);

  const valleys: Line[] = [
    { u: 0, back: MEET },
    ...sheds.slice(1).map((i) => line(middle(i - 0.5))),
    { u: end, back: WEST },
  ];

  const ridges = sheds.map((i) => line(middle(i)));

  roofs(b, e, {
    valleys,
    ridges,
    street: STREET,
    low: VALLEY,
    high: PEAK,
    back: TOP - 0.04,
    out: 0.2,
    paint: [0x626262, 0x565656],
  });

  gables(
    e,
    valleys,
    ridges,
    [VALLEY, PEAK],
    [
      [WHITE, 0.1, 0.21],
      [TRIM, 0.07, 0.15],
      [WHITE, 0.07, 0.09],
    ]
  );

  recessed(
    e,
    end,
    [GROUND - 1.6, VALLEY],
    sheds.map((i) => ({
      u: [middle(i) - DOOR / 2, middle(i) + DOOR / 2],
      y: [GROUND, HEAD],
    }))
  );

  for (const i of sheds) {
    const u = middle(i);
    doors(e, u, DOOR, [GROUND, HEAD], String(27 - i));

    if (i % 2) lamp(e, u, HEAD + 0.12);

    // A dark opening with blue bars, under a segment of an arch.
    const window: Opening = {
      u: [u - 0.6, u + 0.6],
      y: [BEAM, 2.04],
      rise: 0.2,
    };

    const arch = head(window);
    b.use(0x3c3c3c);
    e.face(
      [
        [u - 0.6, BEAM, 0.012],
        [u + 0.6, BEAM, 0.012],
        ...arch
          .toReversed()
          .map(([p, y]): [number, number, number] => [p, y, 0.012]),
      ],
      [0, 0, 1]
    );
    b.use(BLUE);

    for (const k of [-0.3, 0, 0.3])
      strip(e, [u + k - 0.015, u + k + 0.015], [BEAM, 1.98], 0.02);
    strip(e, [u - 0.6, u + 0.6], [1.83, 1.855], 0.02);
  }

  b.use(DARK);
  e.moulding(
    [0, end],
    [
      [0, HEAD + 0.02],
      [0.13, HEAD + 0.02],
      [0.16, BEAM - 0.08],
      [0.16, BEAM - 0.03],
      [0, BEAM],
    ]
  );

  // A pipe from each gutter, standing off the wall by its own shadow.
  for (const { u } of valleys.slice(1, -1)) {
    b.use(0x5e5e5e);
    strip(e, [u - 0.075, u - 0.03], [GROUND, HEAD], 0.006);
    b.use(TRIM);
    e.block([u - 0.035, u + 0.035], [GROUND, VALLEY - 0.1], 0.23, 0.17);
    e.block([u - 0.035, u + 0.035], [GROUND, HEAD], 0.09, 0.02, "upright");
  }

  endWall(b, FRONT[1], WEST, TOP + 0.02);
  endWall(b, MEET, FRONT[0], TOP + 0.02);
  streetWall(b, WEST, EAST, TOP, [0.2, 8.2, 16.4, 24.6, 32.8, 41, 49.2]);
  // As far as the blue sheds'.
  apron(e, [-0.7, end], GROUND, [2.2, GROUND - 0.02]);
  blueSheds(b);

  return { solid: b.build() };
}

export const boatSheds14: Civic = {
  id: "boat-sheds-14",
  name: "Clyde Quay Boat Sheds 14 to 27",
  osm: 1499871718,
  site: [1749648.4, 5427342.9, 2.1],
  instead: "building",
  create,
};

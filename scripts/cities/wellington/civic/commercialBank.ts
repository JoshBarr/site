import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old Commercial Bank of Australia at 328 Lambton Quay: seven storeys of
// white paint, sash windows in tall strips between flat pilasters, a toothed
// cornice at the top and another over the banking hall.
//
// The council's 2022 model has the walls and the rooms on the roof. Where the
// windows and ledges go was measured off the council's aerial photos (2022).
// What it looks like is from Krzysztof Golik's photo on Wikimedia Commons
// (2017); the bank's name, which a National Library photo of about 1940 shows
// on the frieze, had gone by then. The shops under the canopy are guessed.
// The sides are against the neighbours, or seen only from their roofs.

const WHITE = 0xa4a4a4;
const PALE = 0xb8b8b8;
const PANEL = 0x969696;
const SHADE = 0x747474;
const DARK = 0x464646;

const FLOORS = [17.82, 14.55, 11.27, 7.97, 4.7, 1.43].map((top): Span => [
  top - 1.95,
  top,
]);

/** The strips of windows, in twos and a three between the pilasters. */
const STRIPS: Span[] = [
  [1.35, 2.4],
  [2.75, 3.8],
  [4.85, 5.87],
  [6.18, 7.24],
  [7.55, 8.6],
  [9.65, 10.7],
  [11.02, 12.08],
];

const FOOT = -0.62;
const TOP = 19.3;
const OUT = 0.34;
const PAVEMENT = -14.4;

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const u of STRIPS)
    for (const [i, y] of FLOORS.entries()) {
      wall.glaze(
        glass,
        { u, y },
        { v: 0.08, across: 3, rise: 0.4875, lit: 0.45 }
      );

      const under = FLOORS[i + 1]?.[1] ?? FOOT;

      b.use(PANEL);
      bar(wall, u, [under, y[0]], 0.17);
      b.use(PALE);
      bar(wall, u, [y[0] - 0.1, y[0]], 0.25, 0.1);

      // A pair of small drops on each panel.
      if (i === FLOORS.length - 1) continue;
      b.use(SHADE);

      for (const side of [-1, 1])
        patch(
          wall,
          around((u[0] + u[1]) / 2 + side * 0.24, 0.17),
          [y[0] - 0.44, y[0] - 0.36],
          0.18
        );
    }

  b.use(WHITE);
  wall.skin(
    [0, wall.length],
    [FOOT, 18.45],
    OUT,
    STRIPS.map((u): Opening => ({ u, y: [FOOT, FLOORS[0][1]] })),
    0.02
  );
  ends(wall, [0, wall.length], [FOOT, 18.45], OUT);

  // The pilasters between the twos and the three stand further out.
  for (const u of [
    [0.25, 1.05],
    [4.08, 4.58],
    [8.88, 9.38],
    [12.35, 12.85],
  ] satisfies Span[])
    wall.block(u, [FOOT, 18.45], OUT + 0.14, OUT, "hung");
}

function cornice(wall: Elevation) {
  const { b, length } = wall;
  const c = length / 2;

  b.use(PALE);
  wall.moulding(
    [-0.12, length + 0.1],
    [
      [OUT, 18.45],
      [OUT + 0.26, 18.62],
      [OUT + 0.3, 18.86],
      [OUT + 0.72, 18.98],
      [OUT + 0.78, 19.24],
      [-0.3, TOP + 0.08],
    ]
  );
  b.use(SHADE);
  wall.row([0.1, length - 0.1], [18.6, 18.84], OUT + 0.46, 0.44, 0.22, OUT);

  // The blocking course steps up twice to the flagpole.
  b.use(WHITE);
  wall.block([0.5, length - 0.5], [TOP, 19.75], 0.1, -0.35);
  wall.block(around(c, 4.1), [19.75, 20.1], 0.1, -0.35);
  wall.block(around(c, 3.2), [20.1, 20.4], 0.1, -0.35);

  const [x, , z] = wall.at([c, 0, -0.15]);

  b.use(PALE);
  b.cylinder([x, 20.3, z], [x, 27.5, z], 0.07);
  b.use(SHADE);

  for (const u of [0.72, 4.33, 9.13, 12.6])
    wall.disc(u, 18.15, 0.27, OUT + 0.2, { sides: 10, back: OUT });
}

/** The banking hall: a cornice, a plain frieze, dark piers and tall glass. */
function hall(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const whole: Span = [0, length];
  const c = length / 2;

  b.use(WHITE);
  wall.block(whole, [-2, FOOT], OUT + 0.16);
  b.use(DARK);

  for (const u of [
    [0.35, 3.6],
    [9.45, 12.6],
  ] satisfies Span[]) {
    patch(wall, u, [-1.78, -0.86], OUT + 0.17);
    b.use(SHADE);
    wall.row(
      [u[0] + 0.75, u[1] - 0.35],
      [-1.66, -0.98],
      OUT + 0.19,
      0.42,
      0.26
    );
    b.use(DARK);
  }

  // What's left of a crest, over the middle of the ledge.
  b.use(PALE);
  wall.shape(
    [
      [c - 0.75, FOOT],
      [c + 0.75, FOOT],
      [c + 0.2, -0.05],
      [c - 0.2, -0.05],
    ],
    OUT + 0.24,
    OUT
  );
  wall.moulding(
    [-0.12, length + 0.1],
    [
      [OUT, -2.78],
      [OUT + 0.3, -2.6],
      [OUT + 0.36, -2.3],
      [OUT + 0.82, -2.18],
      [OUT + 0.86, -1.95],
      [OUT, -1.84],
    ]
  );
  b.use(DARK);
  wall.row([0.1, length - 0.1], [-2.6, -2.34], OUT + 0.5, 0.4, 0.2, OUT);

  const bays: Opening[] = [
    [1.45, 3.75],
    [4.85, 8.6],
    [9.65, 12.05],
  ].map(([l, r]) => ({ u: [l, r], y: [-7.7, -3.98] }));

  b.use(WHITE);
  wall.block(whole, [-3.95, -2.75], OUT + 0.08);
  b.use(SHADE);

  for (const u of [0.72, length - 0.65])
    wall.disc(u, -3.3, 0.24, OUT + 0.14, { sides: 10, back: OUT });

  b.use(DARK);
  wall.skin(whole, [-8.9, -3.95], OUT, bays, 0.02);

  for (const [i, hole] of bays.entries()) {
    wall.glaze(glass, hole, {
      v: 0.1,
      across: i === 1 ? 4 : 2,
      rise: 2.6,
      lit: 1,
      glow: 0x90,
      behind: 0x4c,
    });
  }

  // The end pier's still white.
  b.use(WHITE);
  wall.block([12.2, length], [-8.9, -3.95], OUT + 0.05);
}

/** Under the canopy, which hangs from the wall on rods. */
function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const shops: Opening[] = [
    [0.9, 6],
    [6.7, 12.1],
  ].map(([l, r]) => ({ u: [l, r], y: [-13.4, -9.5] }));

  b.use(DARK);
  wall.skin([0, length], [PAVEMENT, -8.9], OUT, shops, 0.02);

  for (const hole of shops)
    wall.glaze(glass, hole, {
      v: 0.1,
      across: 4,
      rise: 2.8,
      lit: 1,
      glow: 0xb0,
      behind: 0x4c,
    });

  b.use(PALE);
  wall.moulding(
    [0.05, length - 0.05],
    [
      [0, -9.1],
      [2.9, -9.1],
      [2.9, -8.62],
      [0, -8.5],
    ]
  );
  b.use(DARK);

  for (let u = 1; u < length; u += 2.72)
    b.cylinder(wall.at([u, -6.9, OUT]), wall.at([u, -8.6, 2.6]), 0.035);

  b.use(0x808080, 0xc0c0c0);

  for (let u = 1.6; u < length; u += 3.2)
    wall.face(
      [
        [u, -9.12, 1.3],
        [u + 0.8, -9.12, 1.3],
        [u + 0.8, -9.12, 1.5],
        [u, -9.12, 1.5],
      ],
      [0, -1, 0]
    );
}

export const commercialBank: Civic = {
  id: "commercialBank",
  name: "Commercial Bank of Australia Building",
  osm: 916481582,
  site: [1748689.3, 5428022.6, 14.1],
  create: () => {
    const b = new ModelBuilder();
    b.sides = 6;

    const glass = new PaneBuilder();
    const front = new Elevation(b, [7.77, 3.14], [3.82, -9.27]);

    windows(front, glass);
    cornice(front);
    hall(front, glass);
    street(front, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

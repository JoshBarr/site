import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The old South British Insurance building at 326 Lambton Quay: a plain cream
// front of cut stone, four windows wide, with a cornice like a lid.
//
// The council's 2022 model has the walls and the roof. Where the windows go was
// measured off the council's aerial photos (2022), what it looks like is from
// Krzysztof Golik's photo on Wikimedia Commons (2017), and the two carved panels
// are only hinted at. The company's name was cut in the stone under the
// cornice, as a National Library photo of about 1940 shows: it's filled in now,
// so it's left out. The shops under the canopy are partly guessed.

const CREAM = 0x929292;
const PALE = 0xa4a4a4;
const JOINT = 0x7e7e7e;
const CARVED = 0x808080;
const DARK = 0x424242;

const OUT = 0.3;
const TOP = 14.55;
const COLUMNS = [2.1, 4.48, 6.83, 9.18];

const FLOORS = [11.05, 7.6, 4.15, 0.85].map((top): Span => [top - 2.22, top]);

const FIRST: Span = [-5.5, -3.32];

/** Steel windows: small panes over and under a tall one. */
function pane(wall: Elevation, glass: PaneBuilder, u: Span, y: Span) {
  wall.glaze(glass, { u, y }, { v: 0.07, across: 2, rise: 0, lit: 0.5 });
  wall.b.use(0x9a9a9a);

  for (const [low, high] of [
    [y[0] + 0.32, y[0] + 0.38],
    [y[1] - 0.62, y[1] - 0.55],
  ])
    patch(wall, u, [low, high], 0.1);

  for (const side of [0.24, u[1] - u[0] - 0.28])
    patch(wall, [u[0] + side, u[0] + side + 0.04], [y[0], y[1] - 0.6], 0.1);
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const whole: Span = [0, length];

  const upper = COLUMNS.flatMap((u) =>
    FLOORS.map((y): Opening => ({ u: around(u, 0.57), y }))
  );

  const lower = (
    [
      around(2.15, 0.58),
      [3.95, 4.8],
      [5.1, 6.3],
      [6.6, 7.45],
      around(9.2, 0.58),
    ] satisfies Span[]
  ).map((u): Opening => ({ u, y: FIRST }));

  const holes = [...upper, ...lower];

  b.use(CREAM);
  wall.skin(whole, [-6.2, 13], OUT, holes, 0.02);
  ends(wall, whole, [-6.2, 13], OUT);

  for (const { u, y } of holes) pane(wall, glass, u, y);

  // Joints in the stone, clear of the windows.
  b.use(JOINT);

  for (const [low, high] of FLOORS) {
    patch(wall, [0.2, length - 0.2], [high + 0.3, high + 0.33], OUT + 0.01);
    patch(wall, [0.2, length - 0.2], [low - 0.33, low - 0.3], OUT + 0.01);
  }

  b.use(PALE);

  for (const u of COLUMNS)
    bar(
      wall,
      around(u, 0.78),
      [FLOORS[3][0] - 0.2, FLOORS[3][0]],
      OUT + 0.2,
      OUT
    );

  // A flat frame round the first floor's three, and carving over the others.
  wall.block([3.35, 8.05], [-2.62, -2.48], OUT + 0.12, OUT);
  wall.block([3.35, 3.5], [-5.65, -2.62], OUT + 0.08, OUT, "upright");
  wall.block([7.9, 8.05], [-5.65, -2.62], OUT + 0.08, OUT, "upright");

  for (const u of [2.15, 9.2]) {
    b.use(PALE);
    wall.block(around(u, 0.68), [-3.2, -3.12], OUT + 0.1, OUT);
    b.use(CARVED);
    wall.block(around(u, 0.62), [-3.12, -2.44], OUT + 0.05, OUT);
    b.use(PALE);

    for (const [off, radius] of [
      [-0.38, 0.14],
      [0, 0.22],
      [0.38, 0.14],
    ])
      wall.disc(u + off, -2.78, radius, OUT + 0.1, { sides: 7, back: OUT });
  }

  // Two ledges over the shops, and the cornice with the wall over it.
  b.use(PALE);
  wall.moulding(whole, [
    [OUT, -6.35],
    [OUT + 0.2, -6.2],
    [OUT + 0.28, -5.98],
    [OUT, -5.92],
  ]);
  b.use(CREAM);
  wall.block(whole, [-7.1, -6.3], OUT + 0.06);
  b.use(PALE);
  wall.moulding(whole, [
    [OUT, -7.36],
    [OUT + 0.3, -7.2],
    [OUT + 0.34, -7],
    [OUT, -6.95],
  ]);
  bar(wall, [0.12, length - 0.12], [12.55, 12.63], OUT + 0.06, OUT);
  wall.moulding(
    [-0.06, length + 0.28],
    [
      [OUT, 12.98],
      [OUT + 0.3, 13.14],
      [OUT + 0.36, 13.62],
      [-0.2, 13.7],
    ]
  );
  b.use(CREAM);
  wall.block([0, length + 0.12], [13.68, TOP], OUT - 0.02, -0.4);
}

/** The shops: stone piers, glass, and a canopy with a glass lean-to on it. */
function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const shops: Opening[] = [
    [0.8, 3.3],
    [4.1, 7],
    [7.9, 10.5],
  ].map(([l, r]) => ({ u: [l, r], y: [-13.3, -10.2] }));

  b.use(CREAM);
  wall.skin([0, length], [-14.5, -7.3], OUT, shops, 0.02);
  ends(wall, [0, length], [-14.5, -6.2], OUT);

  for (const hole of shops)
    wall.glaze(glass, hole, {
      v: 0.08,
      across: 2,
      rise: 2.5,
      lit: 1,
      glow: 0xb0,
      behind: 0x4c,
    });

  b.use(DARK);
  wall.moulding(
    [0, length],
    [
      [0, -9.95],
      [2.9, -9.95],
      [2.9, -9.6],
      [0, -9.55],
    ]
  );
  b.use(0x7c7c7c);
  wall.face(
    [
      [0.1, -9.52, 2.5],
      [length - 0.1, -9.52, 2.5],
      [length - 0.1, -7.6, OUT + 0.02],
      [0.1, -7.6, OUT + 0.02],
    ],
    [0, 1, 1]
  );
  b.use(DARK);

  for (let u = 0.1; u < length; u += 0.98)
    wall.face(
      [
        [u, -9.49, 2.52],
        [u + 0.07, -9.49, 2.52],
        [u + 0.07, -7.57, OUT + 0.04],
        [u, -7.57, OUT + 0.04],
      ],
      [0, 1, 1]
    );

  b.use(0x808080, 0xc0c0c0);

  for (let u = 1.4; u < length; u += 3.5)
    wall.face(
      [
        [u, -9.97, 1.3],
        [u + 0.8, -9.97, 1.3],
        [u + 0.8, -9.97, 1.5],
        [u, -9.97, 1.5],
      ],
      [0, -1, 0]
    );
}

/** The blank side to the north: a louvre and three slots. */
function flank(wall: Elevation) {
  const { b } = wall;

  b.use(DARK);
  patch(wall, [1.2, 3.1], [12.1, 13.3], 0.02);

  for (const [u, y] of [
    [6.4, 8.6],
    [8.3, 7],
    [6.4, 4.9],
  ])
    patch(wall, around(u, 0.18), [y, y + 1.6], 0.02);

  b.use(PALE);
  wall.row([1.2, 3.1], [12.1, 13.3], 0.05, 0.38, 0.05);

  for (const y of [12.3, 12.6, 12.9, 13.2])
    patch(wall, [1.2, 3.1], [y, y + 0.08], 0.04);

  bar(wall, [1.1, 3.2], [11.98, 12.1], 0.14);
}

export const southBritish: Civic = {
  id: "southBritish",
  name: "South British Insurance Building",
  osm: 916481583,
  site: [1748673.8, 5428028.2, 14.1],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = new Elevation(b, [18.73, -3.41], [15.23, -14.11]);

    front(wall, glass);
    street(wall, glass);
    flank(new Elevation(b, [14.98, -14.56], [-15.2, -4.76]));

    return { solid: b.build(), glass: glass.build() };
  },
};

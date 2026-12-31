import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { flank } from "./courtenayParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { upstand } from "./riddifordRow";
import { shade } from "./upperCubaParts";
import type { Civic } from "./types";

// Newtown Substation, 1924: brick between white plaster, built with two shops
// in its foot. It's no longer in use, and its windows look to be painted over.
//
// The council's block is the roof and the other sides. The front's off the
// council's aerial photos (2022), as no photo from the street turned up.
//
// Guessed: how far back the doorway goes, its door, and the top of the
// parapet, which is as low as the block's.

const SOUTH: Place = [9.4, 0.1];
const NORTH: Place = [6.8, -12.4];

const BRICK = 0x6c6c6c;
const PLASTER = 0xb4b4b4;
const PAINTED = 0xa8a8a8;
const DARK = 0x4a4a4a;

/** Up from the footpath: the fascia over the shops, the cornice, and the top. */
const FOOT = -0.6;
const FASCIA: Span = [3.65, 4.65];
const CORNICE = 7;
const TOP = 8.44;
const BACK = -0.95;

const SHOPS: readonly Span[] = [
  [0.35, 3.05],
  [8.98, 11.72],
];

const SHUT: Span = [0.85, 3.1];
const PORCH: Span = [3.2, 8.85];
const INNER: Span = [4.4, 7.45];

/** A window that's been painted over, its bars still there. */
function blind(wall: Elevation, { u, y }: Opening, across: number, v: number) {
  const { b } = wall;
  b.use(PAINTED);
  patch(wall, u, y, v);
  b.use(shade(PAINTED, 0.72));

  for (let i = 1; i < across; i++)
    patch(wall, around(u[0] + ((u[1] - u[0]) * i) / across, 0.03), y, v + 0.01);
}

function shops(wall: Elevation) {
  const { b } = wall;
  const porch: Opening = { u: PORCH, y: [FOOT, 3.55] };
  b.use(PLASTER);
  wall.skin(
    [0, wall.length],
    [FOOT, FASCIA[0]],
    0,
    [...SHOPS.map((u) => ({ u, y: SHUT })), porch],
    -0.12
  );

  for (const u of SHOPS) {
    blind(wall, { u, y: SHUT }, 3, -0.1);
    b.use(shade(PAINTED, 0.72));
    patch(wall, u, around(1.75, 0.025), -0.09);
    patch(wall, u, around(2.65, 0.025), -0.09);

    // Darker boards under the glass, and a sill.
    b.use(0x6e6e6e);
    patch(wall, [u[0] - 0.05, u[1] + 0.05], [FOOT, 0.72], 0.02);
    b.use(PLASTER);
    wall.block([u[0] - 0.08, u[1] + 0.08], [0.74, 0.85], 0.07);
  }

  // The doorway between them, its sides splayed back to a plain wall.
  const places = [
    wall.place(PORCH[0], 0),
    wall.place(INNER[0], BACK),
    wall.place(INNER[1], BACK),
    wall.place(PORCH[1], 0),
  ];

  const [left, back, right] = places
    .slice(1)
    .map((end, i) => new Elevation(b, places[i], end));

  for (const side of [left, back, right]) {
    const all: Span = [0, side.length];
    b.use(PAINTED);
    patch(side, all, [FOOT, 2.85], 0);
    b.use(DARK);
    patch(side, all, [2.85, 3.55], 0);
  }

  for (const side of [left, right]) {
    blind(side, { u: [0.1, side.length - 0.1], y: [0.85, 2.8] }, 2, 0.02);
    b.use(0x6e6e6e);
    patch(side, [0.05, side.length - 0.05], [FOOT, 0.78], 0.02);
  }

  b.use(0x7e7e7e);
  patch(back, [1.75, 2.7], [0.3, 2.45], 0.02);
  b.use(shade(PAINTED, 0.75));
  back.surround({ u: [1.75, 2.7], y: [0.3, 2.45] }, 0.09, 0.05);

  // Its ceiling, and its step.
  b.use(0x5a5a5a);
  wall.face(
    [
      [PORCH[0], 3.55, 0],
      [PORCH[1], 3.55, 0],
      [INNER[1], 3.55, BACK],
      [INNER[0], 3.55, BACK],
    ],
    [0, -1, 0]
  );
  b.use(0x808080);
  wall.face(
    [
      [PORCH[0], 0.3, 0],
      [PORCH[1], 0.3, 0],
      [INNER[1], 0.3, BACK],
      [INNER[0], 0.3, BACK],
    ],
    [0, 1, 0]
  );
  patch(wall, PORCH, [FOOT, 0.3], 0);

  b.use(PLASTER);
  patch(wall, [0, wall.length], FASCIA, 0.03);
  bar(wall, [0, wall.length], [FASCIA[0] - 0.04, FASCIA[0] + 0.08], 0.12);
  bar(wall, [0, wall.length], [FASCIA[1] - 0.12, FASCIA[1]], 0.16);
}

function upstairs(wall: Elevation) {
  const { b, length } = wall;

  const ends: Opening[] = [
    { u: [1.3, 1.95], y: [5.36, 6.7] },
    { u: [10.27, 10.92], y: [5.36, 6.7] },
  ];

  const middle: Opening[] = [
    { u: [4.72, 5.35], y: [5.3, 6.68] },
    { u: [5.52, 6.68], y: [5.3, 6.68] },
    { u: [6.85, 7.48], y: [5.3, 6.68] },
  ];

  b.use(BRICK);

  for (const [span, holes] of [
    [[0, 4.5], [ends[0]]],
    [[7.75, length], [ends[1]]],
  ] satisfies [Span, Opening[]][])
    wall.skin(span, [FASCIA[1], CORNICE], 0, holes, -0.16);

  b.use(PLASTER);
  wall.skin([4.5, 7.75], [FASCIA[1], CORNICE], 0.06, middle, -0.12);

  for (const hole of ends) blind(wall, hole, 1, -0.15);

  middle.forEach((hole, i) => blind(wall, hole, i === 1 ? 2 : 1, -0.11));
  b.use(PLASTER);

  // White heads over the end windows, and a wide block under each.
  for (const { u } of ends)
    wall.block([u[0] - 0.2, u[1] + 0.2], [6.7, CORNICE], 0.06);

  wall.block([0.3, 2.02], [4.86, 5.36], 0.08);
  wall.block([10.2, 11.92], [4.86, 5.36], 0.08);
  wall.block([4.62, 7.6], [5.2, 5.3], 0.13, 0.06);

  for (const u of [
    [0, 0.32],
    [3.05, 3.65],
    [8.6, 9.2],
    [11.95, length],
  ] satisfies Span[]) {
    b.use(BRICK);
    wall.block(u, [FASCIA[1], 6.5], 0.1, 0, "upright");
    b.use(PLASTER);
    wall.block([u[0] - 0.04, u[1] + 0.04], [6.5, CORNICE], 0.17);
  }
}

function parapet(wall: Elevation) {
  const { b, length } = wall;
  b.use(PLASTER);
  wall.moulding(
    [0, length],
    [
      [0, CORNICE - 0.02],
      [0.2, CORNICE + 0.06],
      [0.24, CORNICE + 0.24],
      [0.38, CORNICE + 0.36],
      [0.38, CORNICE + 0.5],
      [0, CORNICE + 0.62],
    ]
  );

  const foot = CORNICE + 0.55;
  b.use(BRICK);
  patch(wall, [0, 3], [foot, TOP], 0.01);
  patch(wall, [9.3, length], [foot, TOP], 0.01);
  b.use(PLASTER);
  wall.block([3, 9.3], [foot, TOP], 0.07);
  upstand(wall, [0, 11.85], [TOP - 0.02, TOP + 0.1], 0.14, -0.6);

  // The last pier's higher, as its side wall is.
  b.use(BRICK);
  wall.block([11.85, length], [foot, 8.92], 0.05, 0);
  b.use(PLASTER);
  upstand(wall, [11.8, length + 0.04], [8.9, 9.02], 0.14, -0.6);
}

function create() {
  const b = new ModelBuilder();
  const wall = new Elevation(b, SOUTH, NORTH);
  shops(wall);
  upstairs(wall);
  parapet(wall);

  // Its two ends, back to the block's own sides.
  for (const [u, side] of [
    [-0.005, -1],
    [wall.length + 0.005, 1],
  ] as const)
    for (const [tone, y] of [
      [PLASTER, [FOOT, FASCIA[1]]],
      [BRICK, [FASCIA[1], TOP]],
    ] satisfies [number, Span][]) {
      b.use(tone);
      flank(wall, u, side, y, 0, -0.6);
    }

  return { solid: b.build() };
}

export const newtownSubstation: Civic = {
  id: "newtown-substation",
  name: "Newtown Substation",
  osm: 553204433,
  site: [1748963.8, 5424855.2, 23],
  // The front wall, for the doorway to go back into.
  gone: [
    {
      outline: [
        [10, 0.3],
        [8.95, 0.5],
        [6.3, -12.5],
        [7.3, -12.9],
      ],
      high: 9.2,
    },
  ],
  create,
};

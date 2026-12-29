import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { sweep, walls } from "./interislander";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Dockside, which was the Harbour Board's Shed 3: two dark storeys of
// weatherboard on the edge of Queens Wharf, under a low hipped roof, with a
// white marquee over its deck on the water.
//
// This is all of it. The council's block of 2022 is a flat slab less than half
// as high as the building. The plan of the roofs, the marquee, the deck, the
// umbrellas and the kiosk is off the council's aerial photo of 2025, and so is
// the height of the eaves, from the length of their shadow beside Shed 1's.
// The south side is from Panoramax (2025). The side on the water is from a
// photo on Wikimedia Commons (Queens Wharf, 2006), when the boards were green,
// so its doors may have changed since. The east end and the piles are guessed.

const BOARDS = 0x424242;
const LINE = 0x3a3a3a;
const WHITE = 0xc4c4c4;
const ROOF = 0x5e5e5e;
const RIDGE_CAP = 0x707070;
const CANVAS = 0xd0d0d0;
const DECK = 0x6c6c6c;
const PILE = 0x4c4c4c;
const DARK = 0x3a3a3a;
const PALE = 0x9c9c9c;

const EAVES = 8.45;
const RIDGE = 10.5;

/** The upper floor, and where the marquee's roof meets the wall under it. */
const FLOOR = 5.15;
const SEA = -4.4;

/** The walls, round from the south-west corner. */
const CORNERS: Place[] = [
  [-12.75, 8.95],
  [11.3, 5.62],
  [10.68, -2.2],
  [-13.42, 1.05],
];

const around = (u: number, half: number): Span => [u - half, u + half];

/** Laps of weatherboard, as the thin shadows under them. */
function laps(wall: Elevation, [low, high]: Span) {
  wall.b.use(LINE);

  for (let y = low + 0.3; y < high; y += 0.3)
    wall.face(
      [
        [0, y, 0.004],
        [wall.length, y, 0.004],
        [wall.length, y + 0.045, 0.004],
        [0, y + 0.045, 0.004],
      ],
      [0, 0, 1]
    );
}

/** A window in a white frame, with a bar across the middle. */
function sash(wall: Elevation, glass: PaneBuilder, u: number, y: Span) {
  const hole: Opening = { u: around(u, 0.52), y };

  wall.glaze(glass, hole, { v: 0.06, across: 1, lit: 0.75, glow: 0xa0 });
  wall.b.use(WHITE);
  wall.surround(hole, 0.16, 0.1);
  wall.block(around(u, 0.7), [y[0] - 0.14, y[0]], 0.14);
  wall.block(around(u, 0.52), around((y[0] + y[1]) / 2, 0.05), 0.09);
}

/** Glazed doors in a white frame, with fixed lights either side. */
function doors(wall: Elevation, glass: PaneBuilder, u: Span, y: Span) {
  wall.glaze(glass, { u, y }, { v: 0.05, across: 4, lit: 0.9, glow: 0xa0 });
  wall.b.use(WHITE);
  wall.surround({ u, y }, 0.13, 0.1);
  wall.block(u, around(y[1] - 0.62, 0.045), 0.09, 0.03);
  wall.row(u, y, 0.085, (u[1] - u[0] - 0.09) / 4, 0.09);
  wall.block(u, [y[0], y[0] + 0.25], 0.09);
}

/** A band of small square panes along the wall, white between them. */
function lights(wall: Elevation, glass: PaneBuilder, u: Span, groups: number) {
  const y: Span = [2.9, 3.85];
  const step = (u[1] - u[0]) / groups;

  wall.b.use(WHITE);
  wall.block([u[0] - 0.16, u[1] + 0.16], [y[0] - 0.16, y[0]], 0.12);
  wall.block([u[0] - 0.16, u[1] + 0.16], [y[1], y[1] + 0.14], 0.12);

  for (let i = 0; i < groups; i++) {
    const l = u[0] + step * i;
    const pane: Span = [l + 0.12, l + step - 0.12];

    wall.glaze(glass, { u: pane, y }, { v: 0.05, across: 5, lit: 0.85 });
    wall.b.use(WHITE);
    wall.block([l - 0.12, l + 0.12], y, 0.11, 0, "upright");
    wall.row(pane, y, 0.075, (pane[1] - pane[0] - 0.06) / 5, 0.06);
  }

  wall.b.use(WHITE);
  wall.block(around(u[1], 0.12), y, 0.11, 0, "upright");
}

function main(b: ModelBuilder, glass: PaneBuilder) {
  const [south, east, north, west] = walls(b, CORNERS);

  for (const wall of [south, east, north, west]) {
    b.use(BOARDS);
    wall.block([0, wall.length], [-0.4, EAVES + 0.05], 0, -0.3, "upright");
    laps(wall, [0, EAVES]);
    b.use(BOARDS);

    for (const u of [0, wall.length - 0.14])
      wall.block([u, u + 0.14], [-0.2, EAVES], 0.05, 0, "upright");
  }

  // Towards the wharf: seven sashes upstairs, and small panes between floors.
  for (const u of [2.05, 5.25, 6.95, 9.75, 13.95, 18.1, 21.9])
    sash(south, glass, u, [5.35, 7.75]);

  lights(south, glass, [0.75, south.length - 0.75], 6);
  doors(south, glass, [9.4, 11.7], [0, 2.4]);

  for (const u of [15.4, 16.9]) {
    const hole: Opening = { u: around(u, 0.38), y: [1.35, 2.15] };

    south.glaze(glass, hole, { v: 0.05, across: 1 });
    b.use(WHITE);
    south.surround(hole, 0.13, 0.09);
    south.block(hole.u, [1.22, 1.35], 0.09);
  }

  // Towards the water: six pairs of doors onto the balcony, lamps between.
  const bay = north.length / 6;

  for (let i = 0; i < 6; i++) {
    doors(north, glass, around(bay * (i + 0.5), 1.15), [FLOOR + 0.1, 8]);

    if (i) lantern(north, bay * i, 7.1);
  }

  for (let i = 0; i < 5; i++)
    doors(north, glass, around(4 + i * 4.4, 1.7), [0, 2.5]);

  // The west end, with a small balcony on dark struts.
  doors(west, glass, [2.7, 4.9], [FLOOR + 0.1, 7.9]);
  doors(west, glass, [1.2, 3.4], [0, 2.4]);
  sash(west, glass, 6.7, [0.9, 2.3]);
  balcony(b, west, [1.7, 5.9], 1.3);

  for (const u of [2, 5.6]) {
    b.use(DARK);
    b.cylinder(
      west.at([u, FLOOR - 1.7, 0.05]),
      west.at([u, FLOOR - 0.15, 1.15]),
      0.08
    );
  }

  lantern(west, 0.6, 2.6);
  lantern(west, 7.7, 2.6);
  balcony(b, north, [0.2, north.length - 0.2], 1.25);
  sash(east, glass, 2.4, [5.35, 7.75]);
  sash(east, glass, 5.4, [5.35, 7.75]);

  roof(b);
}

/** A round white lamp on the wall. */
function lantern(wall: Elevation, u: number, y: number) {
  wall.b.use(0x808080, 0xffffff);
  wall.disc(u, y, 0.13, 0.2, { sides: 8, back: 0 });
}

/** A floor on the outside of a wall, with a rail round it. */
function balcony(b: ModelBuilder, wall: Elevation, [l, r]: Span, out: number) {
  b.use(DARK);
  wall.block([l, r], [FLOOR - 0.2, FLOOR], out);
  b.use(PALE);

  for (const y of [0.18, 0.42, 0.66, 0.98])
    wall.block([l, r], [FLOOR + y, FLOOR + y + 0.045], out - 0.02, out - 0.07);

  wall.row([l, r], [FLOOR, FLOOR + 1.02], out, 1.9, 0.07, out - 0.08);

  for (const u of [l, r - 0.05])
    for (const y of [0.42, 0.98])
      wall.block([u, u + 0.05], [FLOOR + y, FLOOR + y + 0.045], out, 0);
}

/** Four slopes of dark iron, and a white gutter all round. */
function roof(b: ModelBuilder) {
  const eave: Vec[] = [
    [-13.2, EAVES, 9.55],
    [11.9, EAVES, 6.1],
    [11.18, EAVES, -2.8],
    [-13.98, EAVES, 0.55],
  ];

  const [west, east]: [Vec, Vec] = [
    [-8.5, RIDGE, 4.4],
    [6.7, RIDGE, 2.35],
  ];

  const inside: Vec = [-1, 5, 3.4];
  const [p, q, r, s] = eave;

  b.use(ROOF);
  b.quad(inside, p, q, east, west);
  b.triangle(inside, q, r, east);
  b.quad(inside, r, s, west, east);
  b.triangle(inside, s, p, west);
  b.use(RIDGE_CAP);
  b.cylinder(west, east, 0.09);

  for (const [from, to] of [
    [p, west],
    [s, west],
    [q, east],
    [r, east],
  ])
    b.cylinder(from, to, 0.08);

  b.use(WHITE);
  sweep(
    b,
    eave.map(([x, , z]): Place => [x, z]),
    [
      [-0.62, EAVES - 0.02],
      [-0.04, EAVES - 0.26],
      [0.08, EAVES - 0.26],
      [0.1, EAVES + 0.06],
      [-0.05, EAVES + 0.06],
    ]
  );
}

/** White canvas over the deck: six bays, open to the water over a rail. */
function marquee(b: ModelBuilder, glass: PaneBuilder) {
  // From the east to the west as the water sees it.
  const front = new Elevation(b, [5.3, -9.35], [-14.35, -7]);
  const back = new Elevation(b, [5.75, -1.75], [-13.9, 0.75]);
  const { length } = front;
  const [low, high] = [2.75, 4.85];
  const bay = length / 6;

  b.use(CANVAS, 0x101010);

  for (let i = 0; i < 6; i++) {
    const [l, r] = [bay * i + 0.05, bay * (i + 1) - 0.05];
    const [ul, ur] = [(l / length) * back.length, (r / length) * back.length];

    b.slab(
      [
        front.at([l, low, 0]),
        front.at([r, low, 0]),
        back.at([ur, high, 0]),
        back.at([ul, high, 0]),
      ],
      [0, 0.06, 0]
    );
  }

  b.use(WHITE);
  front.block([0, length], [low - 0.28, low + 0.05], 0.04, -0.04);

  for (let i = 0; i <= 6; i++) {
    const u = Math.min(bay * i, length - 0.14);

    front.block([u, u + 0.14], [0, low], 0.05, -0.09, "upright");
    b.cylinder(
      front.at([u + 0.07, low + 0.06, 0]),
      back.at([
        Math.min((u / length) * back.length, back.length),
        high + 0.06,
        0,
      ]),
      0.05
    );
  }

  // Clear blinds over the rail, which keep the wind out.
  for (let i = 0; i < 6; i++) {
    const [l, r] = [bay * i + 0.14, bay * (i + 1)];

    b.use(WHITE);
    front.block([l, r], [0.92, 1], 0.03, -0.03);
    front.block([l, r], [0.1, 0.18], 0.03, -0.03);
    front.row([l, r], [0.15, 0.95], 0.02, 0.32, 0.035);

    const ends = [front.place(l, 0), front.place(r, 0)];
    const out = front.place(0, 1);
    const from = front.place(0, 0);
    const way: Place = [out[0] - from[0], out[1] - from[1]];

    glass.bay(
      { at: ends[0], out: way },
      { at: ends[1], out: way },
      {
        bay: i,
        off: 0,
        foot: [1, 1],
        head: [low - 0.28, low - 0.28],
        lookAt: { tone: 0.3, day: 0.25, night: 0.15, mesh: 0 },
      }
    );
  }

  // The west end of it is walled in white, with a rail before it.
  const end = new Elevation(b, [-14.35, -7], [-13.9, 0.75]);

  b.use(WHITE);
  end.face(
    [
      [0, low - 0.3, 0],
      [end.length, low - 0.3, 0],
      [end.length, high, 0],
      [0, low, 0],
    ],
    [0, 0, 1]
  );
  end.block([0, end.length], [0.92, 1], 0.03, -0.03);
  end.row([0, end.length], [0, 0.95], 0.02, 0.32, 0.035);

  // A warm floor and lamps under it by night.
  b.use(0x5a5a5a, 0x1c1c1c);
  b.quad(
    [-4, -5, -4],
    front.at([0.1, 0.02, -0.1]),
    front.at([length - 0.1, 0.02, -0.1]),
    back.at([back.length - 0.1, 0.02, 0]),
    back.at([0.1, 0.02, 0])
  );

  for (let i = 0; i < 6; i++) {
    const u = bay * (i + 0.5);

    b.use(0x808080, 0xffffff);
    b.box(
      sub(front.at([u, 3.1, -3.5]), 0.1),
      sub(front.at([u, 3.3, -3.5]), -0.1)
    );
  }
}

const sub = ([x, y, z]: Vec, k: number): Vec => [x - k, y, z - k];

/** The small hipped room at the east end of the deck, and the lean-to by it. */
function annexes(b: ModelBuilder, glass: PaneBuilder) {
  const room: Place[] = [
    [5.95, -2.4],
    [10.75, -3.05],
    [10.2, -9.35],
    [5.4, -8.8],
  ];

  for (const [i, wall] of walls(b, room).entries()) {
    b.use(BOARDS);
    wall.block([0, wall.length], [-0.4, 3.1], 0, -0.2, "upright");
    laps(wall, [0, 3.1]);

    if (i === 2) sash(wall, glass, 2.4, [1.2, 2.4]);

    if (i === 1) doors(wall, glass, [2, 4], [0, 2.3]);
  }

  const eave = room.map(([x, z]): Vec => {
    const [mx, mz] = [8.08, -5.9];

    return [mx + (x - mx) * 1.12, 3.05, mz + (z - mz) * 1.1];
  });

  const [near, far]: [Vec, Vec] = [
    [8.2, 4.35, -4.9],
    [8, 4.35, -6.9],
  ];

  const inside: Vec = [8, 1, -6];

  b.use(ROOF);
  b.triangle(inside, eave[0], eave[1], near);
  b.quad(inside, eave[1], eave[2], far, near);
  b.triangle(inside, eave[2], eave[3], far);
  b.quad(inside, eave[3], eave[0], near, far);
  b.use(WHITE);
  sweep(
    b,
    eave.map(([x, , z]): Place => [x, z]),
    [
      [-0.4, 3.02],
      [0.05, 2.9],
      [0.06, 3.08],
      [-0.02, 3.08],
    ]
  );

  // A flat-roofed store against the east end.
  const store: Place[] = [
    [11.3, 5.2],
    [13.7, 4.9],
    [13.1, -3.2],
    [10.7, -2.9],
  ];

  b.use(BOARDS);

  for (const wall of walls(b, store))
    wall.block([0, wall.length], [-0.4, 2.9], 0, -0.2, "upright");

  b.use(ROOF);
  b.polygon(
    [12, 0, 1],
    store.map(([x, z]): Vec => [x, 2.9, z])
  );
  sweep(b, store, [
    [0, 2.74],
    [0.08, 2.74],
    [0.08, 2.98],
    [-0.1, 2.98],
  ]);
}

/** The wharf under it all: boards, a kerb along the water, and piles. */
function deck(b: ModelBuilder) {
  const edge: Place[] = [
    [-17.4, 11.6],
    [13.6, 8.4],
    [12.2, -11.75],
    [-18.7, -8.35],
  ];

  b.use(DECK);
  b.loft([
    edge.map(([x, z]): Vec => [x, -0.42, z]),
    edge.map(([x, z]): Vec => [x, 0.04, z]),
  ]);

  // The wharf's own kerb and piles, which the port has, run along the water:
  // only the edge to the west, over the boat steps, is this one's.
  const west = walls(b, edge)[3];

  b.use(PILE);
  west.block([0, west.length], [-0.8, -0.3], 0.02, -0.3);
  west.block([0, west.length], [0, 0.24], -0.06, -0.36);

  for (let u = 0.5; u < west.length; u += 3.1)
    for (const v of [-0.5, -4.2])
      b.cylinder(west.at([u, SEA, v]), west.at([u, -0.3, v]), 0.2);
}

/** Umbrellas over the tables on the wharf, and the black kiosk by them. */
function terrace(b: ModelBuilder) {
  for (const [x, z] of [
    [4.1, 11.3],
    [4.6, 15.8],
    [-0.8, 11.9],
    [-0.3, 16.4],
  ]) {
    const top: Vec = [x, 3.2, z];

    const corners = [
      [-1.65, -1.85],
      [1.85, -1.65],
      [1.65, 1.85],
      [-1.85, 1.65],
    ].map(([dx, dz]): Vec => [x + dx, 2.5, z + dz]);

    b.use(CANVAS);

    for (let i = 0; i < 4; i++) {
      const [p, q] = [corners[i], corners[(i + 1) % 4]];

      b.triangle([x, 1.5, z], p, q, top);
      b.triangle([x, 5, z], p, q, [x, 3.17, z]);
      b.quad([x, 2.4, z], p, q, [q[0], 2.32, q[2]], [p[0], 2.32, p[2]]);
    }

    b.use(PILE);
    b.cylinder([x, 0, z], [x, 3.2, z], 0.05);
    b.use(DECK);

    for (const [dx, dz] of [
      [-0.8, 0.2],
      [0.9, -0.3],
    ])
      b.box(
        [x + dx - 0.36, 0, z + dz - 0.36],
        [x + dx + 0.36, 0.72, z + dz + 0.36]
      );
  }

  const kiosk: Place[] = [
    [7.7, 15.6],
    [12.2, 15],
    [11.6, 10.6],
    [7.1, 11.2],
  ];

  b.use(DARK);

  const sides = walls(b, kiosk);

  for (const wall of sides)
    wall.block([0, wall.length], [-0.2, 2.6], 0, -0.1, "upright");

  b.use(PILE);
  b.polygon(
    [9.6, 0, 13],
    kiosk.map(([x, z]): Vec => [x, 2.6, z])
  );

  // Its counter, under a flap that lifts up.
  const counter = sides[3];

  b.use(0x606060, 0x707070);
  counter.block([0.8, 3.4], [1.05, 1.95], 0.02);
  b.use(PILE);
  counter.face(
    [
      [0.7, 2.45, 0.05],
      [3.5, 2.45, 0.05],
      [3.5, 1.95, 1],
      [0.7, 1.95, 1],
    ],
    [0, 1, 0.5]
  );
  counter.face(
    [
      [0.7, 2.43, 0.05],
      [3.5, 2.43, 0.05],
      [3.5, 1.93, 1],
      [0.7, 1.93, 1],
    ],
    [0, -1, -0.5]
  );
}

export const dockside: Civic = {
  id: "dockside",
  name: "Shed 3",
  osm: 258708592,
  site: [1749020.5, 5428122.8, 2.05],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    deck(b);
    main(b, glass);
    marquee(b, glass);
    annexes(b, glass);
    terrace(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

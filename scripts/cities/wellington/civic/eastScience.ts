import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CREAM,
  DARK,
  flue,
  front,
  lamp,
  type Light,
  lightsAt,
  railing,
  roof,
} from "./eastParts";
import type { Elevation, Span } from "./elevation";
import { sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Te Ranga a Hiwi, Wellington East Girls' College's science block of 1985, on
// its ledge up the bank: two storeys of cream plaster with small windows, a
// parapet round a dark roof that comes down low over the bank behind.
//
// The front and the end by the steps are from the council's oblique photos of
// 2022: every window, the pipes, the joint between floors and the ladder. The
// roof's lines are from the 2025 aerial photo, and heights from the lidar.
//
// It stands as much higher than the lidar has it as the scene draws the ground
// there too high. Guessed: the side to the bank, which trees hide, the doors
// and the north-east end.

const { at, side, block, outline } = axes(66.9);

/** The scene's ground here is this much higher than it is in life. */
const LIFT = 1.2;

const TOP = 17.1 + LIFT;
const JOINT = TOP - 5.05;
const FOOT = 8.4;

const WEST = -15.7;
const EAST = 24.1;
const FRONT = -10.3;

/** Where the parapet stops, and the roof runs on down to the bank. */
const TURN = -1.3;
const BANK = 4.4;

const DARKER = { paint: 0x5a5a5a, seam: 0x646464, edge: 0x4a4a4a };
const TRIM = 0xb8b8b8;
const JOIN = 0x8e8e8e;

/** Its windows, from the left end of the front as it's seen from the yard. */
const ALONG = [
  1.45, 5.2, 9.2, 11.6, 13.9, 16.6, 19.1, 21.9, 24.4, 27.9, 31.1, 34, 37.8,
];

/** A window in its raised plaster panel, with a slot and a ledge below it. */
function panelled(wall: Elevation, lights: readonly Light[]) {
  const { b } = wall;

  for (const { u, y } of lights) {
    const [l, r] = [u[0] - 0.13, u[1] + 0.13];
    b.use(TRIM);
    wall.block([l, u[0]], [y[0] - 0.75, y[1]], 0.07, 0, "upright");
    wall.block([u[1], r], [y[0] - 0.75, y[1]], 0.07, 0, "upright");
    wall.block([l, r], [y[1], y[1] + 0.13], 0.07);
    wall.block([l, r], [y[0] - 0.28, y[0]], 0.09);
    wall.block([l, r], [y[0] - 0.75, y[0] - 0.4], 0.07);
  }
}

const windows = (alongs: readonly number[], head: number) =>
  lightsAt(
    alongs.map((u) => u - 0.5),
    1,
    [head - 1.35, head],
    { across: 1, up: 2, tone: 0x9a9a9a }
  );

function yard(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [EAST, FRONT], [WEST, FRONT]);

  const doors: Light[] = [
    { u: [8.4, 10], y: [FOOT, 11.6], across: 2, up: 2, tone: 0x6a6a6a },
    { u: [27.1, 28.7], y: [FOOT, 11.6], across: 2, up: 2, tone: 0x6a6a6a },
  ];

  const upper = windows(ALONG, TOP - 1.6);

  const lower = windows(
    ALONG.filter((u) => u !== 9.2 && u !== 27.9),
    TOP - 5.25
  );

  front(wall, glass, [0, wall.length], [FOOT, TOP], CREAM, [
    ...upper,
    ...lower,
    ...doors,
  ]);
  panelled(wall, [...upper, ...lower]);
  trims(wall);

  // The pipes down it from their rainwater heads, and the ladder.
  b.use(0x5c5c5c);

  for (const u of [13.1, 26.5]) {
    wall.block([u - 0.2, u + 0.2], [TOP - 1.2, TOP - 0.55], 0.25);
    wall.block([u - 0.05, u + 0.05], [FOOT, TOP - 1.2], 0.12, 0, "upright");
  }

  b.use(0x8a8a8a);

  for (const u of [3.6, 4.05])
    wall.block([u - 0.03, u + 0.03], [FOOT + 2, TOP + 0.8], 0.24, 0.18);

  for (let y = FOOT + 2.3; y < TOP; y += 0.45)
    wall.block([3.6, 4.05], [y, y + 0.04], 0.22, 0.19, "upright");

  b.use(DARK);

  for (const { u } of doors) {
    b.use(DARK);
    wall.block([u[0] - 0.4, u[1] + 0.4], [11.75, 11.9], 1.1);
    lamp(wall, [(u[0] + u[1]) / 2, 11.68], 0.1);
  }
}

/** The joint between floors, and the band round under the parapet's cap. */
function trims(wall: Elevation) {
  const { b } = wall;
  const span: Span = [0, wall.length];
  b.use(JOIN);
  wall.block(span, [JOINT - 0.03, JOINT + 0.03], 0.02);
  b.use(TRIM);
  wall.block([-0.06, wall.length + 0.06], [TOP - 0.45, TOP + 0.02], 0.06, -0.3);
}

function sides(b: ModelBuilder, glass: PaneBuilder) {
  // By the steps: what's seen in the photo, then the lean-to's end.
  const west = side(b, [WEST, FRONT], [WEST, TURN]);
  const top = windows([2.4, 5.7], TOP - 1.6);
  const below = windows([5.7], TOP - 5.05);
  front(west, glass, [0, west.length], [FOOT, TOP], CREAM, [...top, ...below]);
  panelled(west, [...top, ...below]);
  trims(west);

  const east = side(b, [EAST, TURN], [EAST, FRONT]);
  const ends = windows([2.4, 6.6], TOP - 1.6);

  front(east, glass, [0, east.length], [FOOT, TOP], CREAM, [
    ...ends,
    { u: [5.9, 7.1], y: [FOOT, 11.7], across: 1, up: 2, tone: 0x6a6a6a },
  ]);
  panelled(east, ends);
  trims(east);

  // The parapet's short returns behind.
  for (const [from, to] of [
    [WEST, -7],
    [16.5, EAST],
  ]) {
    const wall = side(b, [from, TURN], [to, TURN]);
    b.use(CREAM);
    wall.skin([0, wall.length], [FOOT, TOP], 0, []);
    trims(wall);
  }
}

/** Under the low roof, towards the bank. */
function bank(b: ModelBuilder, glass: PaneBuilder) {
  const low = 13.2 + LIFT;

  const wall = side(b, [-7, BANK], [16.5, BANK]);
  front(
    wall,
    glass,
    [0, wall.length],
    [FOOT, low],
    CREAM,
    lightsAt([1, 4.4, 7.8, 13.6, 17, 20.4], 2.2, [low - 1.35, low - 0.45], {
      across: 3,
      up: 1,
      tone: 0x9a9a9a,
    })
  );

  for (const [u, facing] of [
    [-7, -1],
    [16.5, 1],
  ]) {
    const end =
      facing < 0
        ? side(b, [u, TURN], [u, BANK])
        : side(b, [u, BANK], [u, TURN]);

    const high = 15.35 + LIFT;
    b.use(CREAM);
    sheet(
      end,
      [
        [0, FOOT],
        [end.length, FOOT],
        [end.length, facing < 0 ? low : high],
        [0, facing < 0 ? high : low],
      ],
      0
    );
  }

  // The little wings at each corner: one with a strip of windows high up.
  const south = side(b, [-12.3, TURN], [-12.3, 2.2]);
  front(south, glass, [0, south.length], [FOOT, 13.9 + LIFT], CREAM, [
    {
      u: [0.5, 3.1],
      y: [13 + LIFT, 13.7 + LIFT],
      across: 4,
      up: 1,
    },
  ]);

  const porch = side(b, [-12.3, 2.2], [-7, 2.2]);
  front(porch, glass, [0, porch.length], [FOOT, 13.9 + LIFT], CREAM, [
    { u: [0.9, 2.9], y: [12.5 + LIFT, 13.6 + LIFT], across: 2, up: 1 },
  ]);

  const nook = side(b, [16.5, 2.2], [21, 2.2]);
  front(nook, glass, [0, nook.length], [FOOT, 14 + LIFT], CREAM, [
    { u: [1.4, 3.1], y: [12.6 + LIFT, 13.7 + LIFT], across: 2, up: 1 },
  ]);
  const corner = side(b, [21, 2.2], [21, TURN]);
  front(corner, glass, [0, corner.length], [FOOT, 14 + LIFT], CREAM, [
    { u: [1, 2], y: [11.7 + LIFT, 13.6 + LIFT], across: 1, up: 2 },
  ]);

  // The flat bits beside them, on the way up the bank.
  b.use(CREAM);
  block(b, [21, 24], [TURN, 2.7], [FOOT, 11.3 + LIFT]);
  block(b, [-12.3, -7], [2.2, 4], [FOOT, 10.8 + LIFT]);
  b.use(0x6a6a6a);
  block(b, [21, 24.1], [TURN, 2.8], [11.3 + LIFT, 11.45 + LIFT]);
  block(b, [-12.4, -7], [2.2, 4.1], [10.8 + LIFT, 10.95 + LIFT]);
}

function roofs(b: ModelBuilder) {
  const up = (u: number, v: number, y: number) => at(u, v, y + LIFT);
  const [l, r] = [WEST + 1, EAST - 0.4];
  const [w, e] = [-10.2, 21.8];
  const [north, ridge, south] = [FRONT + 1.2, -5.1, TURN];
  const eave = 16.75;
  const peak = 18.75;

  roof(
    b,
    [
      up(r, north, eave),
      up(l, north, eave),
      up(w, ridge, peak),
      up(e, ridge, peak),
    ],
    DARKER
  );
  roof(b, [up(l, north, eave), up(l, south, eave), up(w, ridge, peak)], {
    ...DARKER,
    paint: 0x545454,
  });
  roof(b, [up(r, south, eave), up(r, north, eave), up(e, ridge, peak)], DARKER);

  // It runs on over the bank between the parapet's ends.
  for (const corners of [
    [
      up(l, south, eave),
      up(-6.6, south, eave),
      up(-6.6, ridge, peak),
      up(w, ridge, peak),
    ],
    [
      up(16.2, south, eave),
      up(r, south, eave),
      up(e, ridge, peak),
      up(16.2, ridge, peak),
    ],
    [
      up(-7.3, BANK + 0.4, 13.05),
      up(16.8, BANK + 0.4, 13.05),
      up(16.8, ridge, peak),
      up(-7.3, ridge, peak),
    ],
    [
      up(-12.6, 2.5, 13.85),
      up(-7, 2.5, 13.85),
      up(-7, TURN, 15.6),
      up(-9, TURN, 15.6),
    ],
    [up(-12.6, TURN, 13.85), up(-12.6, 2.5, 13.85), up(-9, TURN, 15.6)],
    [
      up(16.5, 2.5, 13.95),
      up(21.2, 2.5, 13.95),
      up(18, TURN, 15.6),
      up(16.5, TURN, 15.6),
    ],
    [up(21.2, 2.5, 13.95), up(21.2, TURN, 13.95), up(18, TURN, 15.6)],
  ] satisfies Vec[][])
    roof(b, corners, DARKER);

  // The gutter behind the parapet, or you'd see down through to the windows.
  b.use(0x4e4e4e);
  block(
    b,
    [WEST + 0.3, EAST - 0.3],
    [FRONT + 0.3, TURN - 0.3],
    [16.45 + LIFT, 16.6 + LIFT]
  );

  // The back of the parapet, which stands clear of the roof.
  b.use(CREAM);

  for (const [u, v] of [
    [
      [WEST, EAST],
      [FRONT, FRONT + 0.4],
    ],
    [
      [WEST, WEST + 0.4],
      [FRONT, TURN],
    ],
    [
      [EAST - 0.4, EAST],
      [FRONT, TURN],
    ],
    [
      [WEST, -6.8],
      [TURN - 0.4, TURN],
    ],
    [
      [16.4, EAST],
      [TURN - 0.4, TURN],
    ],
  ] satisfies [Span, Span][])
    block(b, u, v, [TOP - 0.7, TOP]);

  for (const [u, v, y] of [
    [0, -2, 16.7],
    [9.2, 3.1, 14.1],
    [20.2, -2.7, 17.3],
  ]) {
    b.sides = 8;
    b.use(0xb8b8b8);
    b.cylinder(up(u, v, y - 0.2), up(u, v, y + 0.35), 0.18);
    b.cylinder(up(u, v, y + 0.35), up(u, v, y + 0.75), 0.36);
  }

  flue(b, up(4.6, -6.4, 18.1), 0.8);
}

/** The edge of its ledge, with a rail along the drop to the East Wing. */
function terrace(b: ModelBuilder) {
  railing(b, [at(EAST, -14.2, 9.3), at(-8.4, -14.2, 9.3)], { every: 2.4 });
}

export const eastScience: Civic = {
  id: "east-science",
  name: "Wellington East Girls’ College, Science Block",
  osm: 645159128,
  site: [1749535.1, 5426085.9, 50.9],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-17, -14],
        [25.2, -14],
        [25.2, 5.6],
        [-13.4, 5.6],
        [-13.4, 3.2],
        [-17, 3.2],
      ]),
      high: 22,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    yard(b, glass);
    sides(b, glass);
    bank(b, glass);
    roofs(b);
    terrace(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  back,
  DARK,
  FACE,
  FLOOR,
  HEAD,
  NORTH,
  penthouse,
  REAR,
  SOUTH,
  steel,
  STONE,
  TERRACE,
  TRIM,
} from "./dentalSchoolBack";
import type { Elevation, Opening, Span } from "./elevation";
import { fill } from "./glass";
import { widthOf } from "./letters";
import { around, bar, patch } from "./officeFronts";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Dominion Training School for Dental Nurses on Willis Street (Government
// Architect John Mair, 1940), where children were sent to be practised on. The
// tall windows lit one long room, with a nurse and a chair at each. It's been
// the Augusta Apartments since the 1990s, with a new top on it.
//
// Laid out on the council's textured survey of 2022 and its aerial photo of
// 2025, which have every window: the front's details and the doorway are off
// photos from the street. The back and the roof are in dentalSchoolBack.ts.
//
// Guessed: the coat of arms, which is only an outline, how the steps and the
// front gardens are laid out, what's behind the hedge, and the rooms.

const { at, side, block, deck } = axes(23.6);

const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

/** Thirteen bays, and a slim window at each end. */
const STEP = 3.07;
const BAYS = Array.from({ length: 13 }, (_, i) => 5.15 + STEP * i);

const SLIM: readonly Span[] = [
  [1.8, 2.55],
  [44.5, 45.25],
];

/** The bay the door's in, and its middle. */
const DOOR_BAY = 6;
const DOOR = BAYS[DOOR_BAY];

const PLINTH = 3;
const STREET_FLOOR: Span = [PLINTH, 5.4];
const FIRST: Span = [7.8, 10.8];
const HALL: Span = [13.6, 18.8];
const HALL_WIDE: Span = [4, 43.1];

/** A landing by the door, and the steps down from it to the street. */
const LANDING = 1.5;
const FRONT_PATH: Span = [-1.45, 2.6];

/** Bars across a window of three lights: a short one over and under a tall. */
function lights(wall: Elevation, { u, y }: Opening) {
  const tall = y[1] - y[0];
  wall.b.use(DARK);

  for (const share of [0.2, 0.78])
    bar(
      wall,
      u,
      [y[0] + tall * share - 0.025, y[0] + tall * share + 0.025],
      -0.13,
      -0.2
    );
}

function windows(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const low = BAYS.filter((_, i) => i !== DOOR_BAY);

  const street = [
    ...low.map((u): Opening => ({ u: around(u, 0.74), y: STREET_FLOOR })),
    ...SLIM.map((u): Opening => ({ u, y: STREET_FLOOR })),
  ];

  const first = [
    ...BAYS.map((u): Opening => ({ u: around(u, 0.88), y: FIRST })),
    ...SLIM.map((u): Opening => ({ u, y: FIRST })),
  ];

  const under = low.map((u): Opening => ({
    u: around(u, 0.74),
    y: [-1.5, 1.5],
  }));

  const door: Opening = { u: around(DOOR, 0.95), y: [LANDING, 5] };

  b.use(DARK);
  front.skin(
    [0, front.length],
    [-4, PLINTH],
    0.04,
    [...under, { u: door.u, y: [LANDING, PLINTH] }],
    -0.25
  );
  b.use(STONE);
  front.skin(
    [0, front.length],
    [PLINTH, 13.4],
    0,
    [...street, ...first, { u: door.u, y: [PLINTH, door.y[1]] }],
    -0.25
  );

  [...under, ...street, ...first].forEach((hole, i) => {
    const slim = hole.u[1] - hole.u[0] < 1;

    front.glaze(glass, hole, {
      v: -0.18,
      across: slim ? 1 : 3,
      seed: i * 3 + 1,
      lit: 0.45,
      look: PANES,
    });
    lights(front, hole);
  });

  b.use(TRIM);

  for (const { u, y } of first)
    front.block([u[0] - 0.08, u[1] + 0.08], [y[0] - 0.22, y[0]], 0.1);
}

/** The long clinic's windows, between piers as tall as the room. */
function clinic(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const slim = SLIM.map((u): Opening => ({ u, y: HALL }));
  b.use(STONE);
  front.skin(
    [0, front.length],
    [13.4, TERRACE],
    0,
    [{ u: HALL_WIDE, y: HALL }, ...slim],
    -0.45
  );

  slim.forEach((hole, i) =>
    front.glaze(glass, hole, {
      v: -0.18,
      across: 1,
      rise: 1.04,
      seed: i + 90,
      look: PANES,
    })
  );

  const piers = BAYS.slice(1).map((u) => u - STEP / 2);

  for (const u of piers) {
    b.use(DARK);
    front.block(around(u, 0.46), [13.4, HALL[1]], -0.06, -0.45, "upright");
    b.use(0x5e5e5e);
    front.row([u - 0.32, u + 0.32], [13.6, 18.6], -0.045, 0.2, 0.08);
  }

  // Homes now, of two bays or three.
  const edges = [HALL_WIDE[0], ...piers, HALL_WIDE[1]];

  for (const [from, to] of [
    [0, 2],
    [2, 4],
    [4, 6],
    [6, 9],
    [9, 11],
    [11, 13],
  ]) {
    const [x, z] = front.place(0, -0.3);
    const [far, on] = front.place(1, -0.3);

    const panes = Array.from({ length: to - from }, (_, k) => {
      const l = edges[from + k] + (from + k ? 0.46 : 0);
      const r = edges[from + k + 1] - (from + k < 12 ? 0.46 : 0);

      return [0, 1, 2].flatMap((i) =>
        [0, 1, 2, 3, 4].map((j): [number, number, number, number] => [
          l + ((r - l) * i) / 3,
          l + ((r - l) * (i + 1)) / 3,
          HALL[0] + 1.04 * j,
          HALL[0] + 1.04 * (j + 1),
        ])
      );
    }).flat();

    fill(
      b,
      glass,
      {
        at: [x, z],
        right: [far - x, on - z],
        width: front.length,
        foot: 13.4,
        roof: [19.2, 19.2],
        deep: 6,
        panes,
        doors: [],
      },
      { lit: from % 4 ? 0.8 : 0.35, seed: from * 41 + 7, look: PANES }
    );
  }
}

/** Ledges and cornices, from the string over the street floor up. */
function mouldings(front: Elevation) {
  const { b, length } = front;
  const all: Span = [0, length];
  b.use(TRIM);

  for (const outline of [
    [
      [0, 6.6],
      [0.12, 6.65],
      [0.12, 6.82],
      [0, 6.92],
    ],
    [
      [0, 12.3],
      [0.1, 12.35],
      [0.1, 12.55],
      [0, 12.55],
    ],
    [
      [0, 13],
      [0.13, 13.05],
      [0.24, 13.25],
      [0.24, 13.42],
      [0, 13.45],
    ],
    [
      [0, 19.62],
      [0.2, 19.66],
      [0.24, 19.86],
      [0, 19.95],
    ],
    [
      [0, 20.75],
      [0.12, 20.8],
      [0.3, 21.05],
      [0.36, 21.25],
      [0.36, HEAD],
      [0, HEAD],
    ],
  ] satisfies Span[][])
    front.moulding(all, outline);

  front.row([0.1, length - 0.1], [19.32, 19.62], 0.15, 0.32, 0.16, 0);
  b.use(0x8a8a8a);
  front.row([0.1, length - 0.1], [12.62, 12.94], 0.02, 0.24, 0.1);

  // The parapet, a step higher over the middle.
  b.use(STONE);
  patch(front, all, [TERRACE, HEAD], 0);
  b.use(TRIM);
  front.block(all, [HEAD - 0.1, HEAD], 0.05, -0.62);
  front.block(around(DOOR, 7.7), [HEAD, HEAD + 0.28], 0.2, -0.5);
  b.use(0xb8b8b8);
  b.sides = 6;
  b.cylinder(front.at([DOOR, HEAD, -0.3]), front.at([DOOR, 27.4, -0.3]), 0.05);
  b.sides = 8;
}

function doorway(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const half = 1.62;
  const top = 6.75;
  b.use(TRIM);

  for (const way of [-1, 1]) {
    front.block(
      around(DOOR + way * 1.36, 0.27),
      [LANDING - 0.4, 5],
      0.38,
      0,
      "upright"
    );
    // The bead round the inside of it.
    front.block(
      around(DOOR + way * 1.02, 0.07),
      [LANDING, 5],
      0.2,
      0,
      "upright"
    );
  }

  front.block([DOOR - half, DOOR + half], [5, 6.45], 0.38);
  front.moulding(
    [DOOR - half - 0.12, DOOR + half + 0.12],
    [
      [0.3, 6.4],
      [0.46, 6.46],
      [0.58, 6.62],
      [0.58, top],
      [0, top + 0.05],
    ]
  );
  front.moulding(
    [DOOR - half, DOOR + half],
    [
      [0.38, 5],
      [0.44, 5.04],
      [0.44, 5.12],
      [0.38, 5.15],
    ]
  );

  b.use(0x484848);
  const words = { depth: 0.03, weight: 0.13, flat: true };
  front.letters("CHILDREN'S", [DOOR, 5.9, 0.385], 0.25, words);

  const [left, right] = ["DENTAL", "CLINIC"].map(
    (text) => widthOf(text) * 0.24
  );

  front.letters("DENTAL", [DOOR - 0.3 - left / 2, 5.4, 0.385], 0.24, words);
  front.letters("CLINIC", [DOOR + 0.3 + right / 2, 5.4, 0.385], 0.24, words);

  // The lantern that hangs between the two words.
  b.use(DARK);
  front.block(around(DOOR, 0.05), [5.72, 5.8], 0.62);
  front.block(around(DOOR, 0.17), [5.66, 5.72], 0.72, 0.4);
  b.use(0xb0b0b0, 0xf0f0f0);
  front.block(around(DOOR, 0.13), [5.26, 5.66], 0.68, 0.42);

  // The coat of arms: a shield, a crown, and someone on either side.
  b.use(0x9a9a9a);
  front.shape(
    [
      [DOOR, 6.86],
      [DOOR + 0.27, 7.05],
      [DOOR + 0.27, 7.42],
      [DOOR - 0.27, 7.42],
      [DOOR - 0.27, 7.05],
    ],
    0.32,
    0
  );
  front.block(around(DOOR, 0.14), [7.44, 7.62], 0.26);

  for (const way of [-1, 1])
    front.shape(
      (
        [
          [0.34, 6.86],
          [0.72, 6.86],
          [0.6, 7.3],
          [0.5, 7.52],
          [0.36, 7.35],
        ] satisfies Span[]
      ).map(([u, y]) => [DOOR + way * u, y]),
      0.24,
      0
    );
  front.block(around(DOOR, 0.8), [6.78, 6.87], 0.36);

  const [l, r] = around(DOOR, 0.95);
  b.use(DARK);
  patch(front, [l, r], [LANDING, 5], -0.2);

  for (const u of [around(DOOR - 0.47, 0.42), around(DOOR + 0.47, 0.42)]) {
    b.use(0x5a5a5a);
    front.block(u, [LANDING + 0.05, 4.05], -0.13, -0.2);
    b.use(0x464646);
    patch(front, [u[0] + 0.12, u[1] - 0.12], [LANDING + 0.2, 2.35], -0.125);
    front.glaze(
      glass,
      { u: [u[0] + 0.12, u[1] - 0.12], y: [2.5, 3.9] },
      { v: -0.07, across: 2, rise: 0.47, lit: 1, seed: u[0], look: PANES }
    );
  }

  front.glaze(
    glass,
    { u: [l + 0.05, r - 0.05], y: [4.15, 4.95] },
    { v: -0.12, across: 4, lit: 1, seed: 5, look: PANES }
  );
}

/** The steps, the sunk gardens on each side of them, and the street's fence. */
function gardens(b: ModelBuilder) {
  const [l, r] = FRONT_PATH;
  const foot = 16;
  b.use(0x909090);
  block(b, [l, r], [FACE, 13.3], [-4, LANDING]);
  const steps = 9;

  for (let i = 0; i < steps; i++) {
    const near = 13.3 + (i * (foot - 13.3)) / steps;
    block(
      b,
      [l, r],
      [near, near + (foot - 13.3) / steps],
      [-2, LANDING - (LANDING * (i + 1)) / (steps + 0.4)]
    );
  }

  block(b, [l, r], [foot, 19], [-2, 0.03]);

  for (const u of [l - 0.36, r]) {
    b.use(DARK);
    block(b, [u, u + 0.36], [FACE, foot + 0.2], [-4, LANDING + 0.55]);
    b.use(TRIM);
    block(
      b,
      [u - 0.05, u + 0.41],
      [FACE, foot + 0.25],
      [LANDING + 0.55, LANDING + 0.65]
    );
  }

  // Rails down the steps, and a wide bowl of plants at each side's foot.
  for (const u of [l + 0.35, r - 0.35]) {
    b.use(0x424242);
    b.sides = 5;

    b.cylinder(at(u, 13.2, LANDING + 0.9), at(u, foot, 0.95), 0.03);

    for (const [v, y] of [
      [13.2, LANDING],
      [14.6, 0.75],
      [foot, 0],
    ])
      b.cylinder(at(u, v, y), at(u, v, y + 0.93), 0.025);
    b.sides = 8;
  }

  for (const u of [l - 0.75, r + 0.75]) {
    b.use(0xa2a2a2);
    b.cylinder(at(u, 17.6, -0.1), at(u, 17.6, 0.35), 0.28);
    b.cylinder(at(u, 17.6, 0.35), at(u, 17.6, 0.8), 0.55);
    b.use(0x525252);
    b.cylinder(at(u, 17.6, 0.8), at(u, 17.6, 1.15), 0.42);
  }

  b.use(DARK);

  for (const u of [-16.4, -7.3, 8.1, 17.2])
    block(b, [u - 0.1, u + 0.1], [FACE, 15], [-4, -0.5]);

  for (const [from, to] of [
    [SOUTH - 0.3, l - 0.4],
    [r + 0.4, NORTH - 0.5],
  ]) {
    b.use(0x7e7e7e);
    block(b, [from, to], [15, 15.2], [-4, -0.3]);
    block(b, [from, to], [18.8, 19], [-1.5, 0.32]);
    b.use(0x3a3a3a);
    const fence = side(b, [from, 18.9], [to, 18.9]);
    const behind = side(b, [to, 18.9], [from, 18.9]);

    for (const run of [fence, behind]) {
      run.row([0, run.length], [0.32, 1.55], 0, 0.24, 0.035);
      patch(run, [0, run.length], [1.38, 1.43], 0.01);
      patch(run, [0, run.length], [0.42, 0.47], 0.01);
    }
  }
}

export const dentalSchool: Civic = {
  id: "dentalSchool",
  name: "The Dominion Training School for Dental Nurses",
  osm: 252037090,
  site: [1748320, 5427058, 22],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = side(b, [SOUTH, FACE], [NORTH, FACE]);
    windows(front, glass);
    clinic(front, glass);
    mouldings(front);
    doorway(front, glass);
    gardens(b);

    // The terrace behind the parapet.
    b.use(FLOOR);
    deck(b, [SOUTH, NORTH], [REAR, FACE], TERRACE);
    b.use(STONE);
    patch(
      side(b, [NORTH, FACE - 0.6], [SOUTH, FACE - 0.6]),
      [0, front.length],
      [TERRACE, HEAD],
      0
    );
    penthouse(b, glass);
    back(b, glass);
    steel(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

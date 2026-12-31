import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import {
  EDGE,
  glazed,
  joints,
  mass,
  pipe,
  plane,
  ridged,
} from "./hospitalTowers";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The hospital's emergency department: a low white building behind the car park
// on Riddiford Street, under pale metal roofs that lean together in shallow
// valleys, with high windows where one roof stands over the next.
//
// The plan, the slopes and the heights are the council's 2022 block. The west
// side's glass, the high windows and the walls on the south are measured off
// the council's own aerial photos (2022), and the roofs' greys and the canopy
// are off the aerial photo of 2025.
//
// Guessed: the ambulance doors under the canopy, the walls that face the
// buildings on either side, and how the glass is divided.

/** `u` is along Riddiford Street towards the north, `v` across it to the east. */
const ax = axes(-12);

const WALL = 0xa4a4a4;
const PALE = 0xb2b2b2;
const METAL = 0x9e9e9e;
const GREY = 0x767676;
const DARK = 0x4a4a4a;
const GUTTER = 0x646464;
const FOOT = -1.5;

/**
 * One block under one roof. The roof's `line` goes from south to north, `u` and
 * up, and it's the same all the way from the west side to the east.
 */
function leaf(
  b: ModelBuilder,
  line: readonly Span[],
  [west, east]: Span,
  { foot = FOOT, wall = WALL, roof = METAL } = {}
) {
  ridged(b, ax, line, [west, east], { foot, hex: wall, roof });

  const [l, r] = [west - 0.25, east + 0.25];
  const [first, last] = [line[0], line[line.length - 1]];

  for (let i = 1; i < line.length; i++) {
    const [[p, low], [q, high]] = [line[i - 1], line[i]];

    for (const [up, hex] of [
      [0.2, roof],
      [-0.12, GREY],
    ]) {
      b.use(hex);
      plane(
        b,
        ax,
        [
          [p, l, low + up],
          [q, l, high + up],
          [q, r, high + up],
          [p, r, low + up],
        ],
        up > 0
      );
    }

    // The roof's edges, up one side and down the other.
    b.use(EDGE);

    for (const [side, from, to] of [
      [ax.side(b, [q, l], [p, l]), high, low],
      [ax.side(b, [p, r], [q, r]), low, high],
    ] as const)
      side.face(
        [
          [0, from - 0.12, 0],
          [side.length, to - 0.12, 0],
          [side.length, to + 0.2, 0],
          [0, from + 0.2, 0],
        ],
        [0, 0, 1]
      );
  }

  for (const [end, y] of [
    [ax.side(b, [first[0], l], [first[0], r]), first[1]],
    [ax.side(b, [last[0], r], [last[0], l]), last[1]],
  ] as const) {
    b.use(EDGE);
    bar(end, [0, end.length], [y - 0.12, y + 0.2], 0.1, -0.1);
  }
}

/** A window in a white frame. */
function pane(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  across?: number
) {
  wall.b.use(0x8a8a8a);
  patch(wall, [u[0] - 0.09, u[1] + 0.09], [y[0] - 0.09, y[1] + 0.09], 0.03);
  glazed(wall, glass, { u, y }, 0.08, across);
}

/** Glass from over the doors up to a sloping roof, in white squares. */
function screen(
  b: ModelBuilder,
  glass: PaneBuilder,
  from: Place,
  to: Place,
  [left, right]: Span,
  foot = 2.7
) {
  const wall = ax.side(b, from, to);
  const { length } = wall;
  const n = Math.round(length / 1.35);

  b.use(DARK);
  wall.face(
    [
      [0, foot, 0.03],
      [length, foot, 0.03],
      [length, right, 0.03],
      [0, left, 0.03],
    ],
    [0, 0, 1]
  );

  for (let i = 0; i < n; i++) {
    const u: Span = [(length * i) / n + 0.05, (length * (i + 1)) / n - 0.05];
    const top = left + ((right - left) * (i + (right < left ? 1 : 0))) / n;
    glazed(wall, glass, { u, y: [foot + 0.1, top - 0.05] }, 0.08, 1);
  }

  b.use(PALE);

  for (let i = 0; i <= n; i++) {
    const u = 0.05 + ((length - 0.1) * i) / n;
    patch(
      wall,
      [u - 0.05, u + 0.05],
      [foot, left + ((right - left) * i) / n],
      0.14
    );
  }

  for (let y = foot; y < Math.max(left, right) - 0.4; y += 1.25) {
    // A bar stops where the roof comes down to it.
    const cut = (y - left) / (right - left);

    const along: Span =
      y < Math.min(left, right)
        ? [0, length]
        : right > left
          ? [length * cut, length]
          : [0, length * cut];

    patch(wall, along, [y - 0.05, y + 0.05], 0.13);
  }
}

/** The big roofs, from the north end to the south. */
function blocks(b: ModelBuilder) {
  // The highest, with its valley and the high windows over the next one.
  leaf(
    b,
    [
      [-1.2, 8.7],
      [6.6, 7.6],
      [21.8, 8.8],
    ],
    [-7.5, 29.9]
  );

  leaf(
    b,
    [
      [-12.2, 6.85],
      [-1.2, 5.25],
    ],
    [-10.8, 3.6]
  );
  leaf(
    b,
    [
      [-31, 5.6],
      [-25, 4.95],
      [-12.2, 6.85],
      [-1.2, 5.25],
    ],
    [3.6, 29.6]
  );
  leaf(
    b,
    [
      [-31, 6.85],
      [-24.6, 5.75],
      [-12.3, 7.8],
    ],
    [-13, 3.5]
  );
  leaf(
    b,
    [
      [-42.8, 4.65],
      [-31.1, 5.4],
    ],
    [-13, 29.5],
    { foot: -3.5 }
  );

  // A part that stands a little higher, over the middle.
  leaf(
    b,
    [
      [-20.3, 6.5],
      [-12, 7.8],
      [-5.3, 6.8],
    ],
    [11, 19.9],
    { foot: 4.8 }
  );
  mass(b, ax, [-5.3, -2], [11.3, 19.8], [4.8, 6], GREY, { roof: DARK });

  // The west side's, which is lower, and its older end with a dark roof.
  leaf(
    b,
    [
      [0, 3.95],
      [24.2, 5.75],
    ],
    [-24, -9.8]
  );
  mass(b, ax, [-6.2, 0], [-24, -10.8], [FOOT, 4.35], WALL, { roof: 0x747474 });
  mass(b, ax, [0, 21.6], [-9.8, -7.5], [FOOT, 4], GREY, { roof: DARK });

  for (const [u, v, top, roof] of [
    [[24.2, 28], [-9.6, -5.6], 4.4, 0x8c8c8c],
    [[24.3, 27.4], [-27.6, -23.7], 3.6, 0x8c8c8c],
    [[-7, 30], [30, 35], 7.6, 0x7c7c7c],
    [[-12.8, -7], [32, 39], 7.7, 0x7c7c7c],
    [[-28, -20], [29.5, 32.6], 4.8, METAL],
  ] as const) {
    mass(b, ax, u, v, [FOOT, top], WALL, { roof });

    for (const wall of [
      ax.side(b, [u[1], v[0]], [u[0], v[0]]),
      ax.side(b, [u[0], v[0]], [u[0], v[1]]),
      ax.side(b, [u[0], v[1]], [u[1], v[1]]),
      ax.side(b, [u[1], v[1]], [u[1], v[0]]),
    ]) {
      b.use(EDGE);
      bar(wall, [0, wall.length], [top - 0.25, top + 0.15], 0.1, -0.15);
    }
  }

  // Gutters down the valleys, and a round vent.
  b.use(GUTTER);
  ax.deck(b, [6.3, 6.9], [-7.7, 30.1], 7.88);
  ax.deck(b, [-25.3, -24.7], [3.9, 29.8], 5.24);
  ax.deck(b, [-24.9, -24.3], [-13.2, 3.4], 6.05);
  pipe(b, ax, [9, -14.2, 4.5], [9, -14.2, 5.6], 0.9, 10);
  b.use(GREY);
  pipe(b, ax, [9, -14.2, 5.6], [9, -14.2, 5.75], 0.75, 10);
}

/** The side to the car park and the street. */
function westSide(b: ModelBuilder, glass: PaneBuilder) {
  // Glass under the two highest slopes, and the doors below.
  screen(b, glass, [-6.4, -10.8], [-12.2, -10.8], [5.85, 6.7]);
  screen(b, glass, [-12.4, -13], [-20.2, -13], [7.6, 6.35]);

  const low = ax.side(b, [-6.4, -10.8], [-12.2, -10.8]);
  pane(low, glass, [0.6, 5.2], [0.35, 2.4], 4);

  const front = ax.side(b, [-12.4, -13], [-31, -13]);
  b.use(DARK);
  patch(front, [0.3, 3.2], [0, 2.5], 0.04);
  glazed(front, glass, { u: [0.5, 3], y: [0.1, 2.35] }, 0.1, 2);
  pane(front, glass, [4.4, 7.2], [0.9, 2.3], 2);

  // The ambulance doors, in the shade of the canopy.
  b.use(0x5c5c5c);
  patch(front, [7.9, 17.6], [0, 5.3], 0.04);

  for (const u of [8.4, 11.6, 14.8]) {
    glazed(front, glass, { u: [u, u + 2.5], y: [0.6, 3] }, 0.1, 2);
    b.use(PALE);
    bar(front, [u - 0.1, u + 2.6], [3, 3.3], 0.2);
  }

  // The canopy: ribbed sheet that lets the light through, on white posts.
  const line = [
    [-30.2, 6.5],
    [-24.6, 5.7],
    [-20, 6.4],
  ] as const;

  const [near, far] = [-17, -13.25];

  for (let i = 1; i < line.length; i++) {
    const [[p, low], [q, high]] = [line[i - 1], line[i]];

    for (const up of [true, false]) {
      b.use(up ? 0xb0b0b0 : 0x868686);
      plane(
        b,
        ax,
        [
          [p, near, low + (up ? 0.06 : 0)],
          [q, near, high + (up ? 0.06 : 0)],
          [q, far, high + (up ? 0.06 : 0)],
          [p, far, low + (up ? 0.06 : 0)],
        ],
        up
      );
    }

    b.use(EDGE);
    const edge = ax.side(b, [q, near], [p, near]);
    edge.face(
      [
        [0, high - 0.2, 0.02],
        [edge.length, low - 0.2, 0.02],
        [edge.length, low + 0.12, 0.02],
        [0, high + 0.12, 0.02],
      ],
      [0, 0, 1]
    );

    // Its ribs run across it.
    b.use(0x8e8e8e);

    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      const [u, y] = [p + (q - p) * t, low + (high - low) * t + 0.1];
      ax.deck(b, [u - 0.05, u + 0.05], [near, far], y);
    }
  }

  b.use(PALE);

  for (const [u, top] of [
    [-29.8, 6.4],
    [-24.6, 5.7],
    [-20.3, 6.3],
  ])
    pipe(b, ax, [u, near + 0.2, -0.4], [u, near + 0.2, top], 0.1);

  // Its south end is plain, with a joint every few metres.
  const south = ax.side(b, [-31.2, -13], [-42.8, -13]);
  joints(south, [0, south.length], [-1.5, 4.6], 2.4, 0x8c8c8c);
  pane(south, glass, [1.4, 3.6], [1.2, 2.5], 2);
  pane(south, glass, [6.8, 9], [1.2, 2.5], 2);

  // The lower part beside the drive.
  const side = ax.side(b, [12, -24], [-6.2, -24]);

  for (const u of [0.7, 2.7, 4.7, 6.7])
    pane(side, glass, [u, u + 1.4], [2.3, 3.1], 1);

  // A dark board over the way in to the drive, with nothing on it.
  b.use(0x505050);
  side.block([9.9, 12.9], [2.5, 3.6], 0.14, 0);
  pane(side, glass, [14.2, 17], [0.9, 2.4], 2);
}

/** The decks that ambulances back up to, and the open canopy over one of them. */
function decks(b: ModelBuilder) {
  const seal = 0x5a5a5a;

  const [along, across]: [Span, Span] = [
    [-40.4, -20.4],
    [-34, -13],
  ];

  mass(b, ax, along, across, [FOOT, 0.56], GREY, { roof: seal });

  // A low wall round the outer sides of the bigger one.
  b.use(0x969696);
  ax.block(b, along, [-34.4, -34.1], [FOOT, 1.55]);
  ax.block(b, [-40.7, -40.4], [-34.4, -13], [FOOT, 1.55]);

  const canopy: [Span, Span] = [
    [11.2, 23.5],
    [-33.9, -23.9],
  ];

  b.use(0x969696);
  ax.deck(b, ...canopy, 4.55);
  b.use(GREY);
  ax.deck(b, ...canopy, 4.25, false);
  mass(b, ax, ...canopy, [4.2, 4.6], EDGE);
  b.use(PALE);

  for (const u of [11.5, 17.3, 23.2])
    for (const v of [-33.5, -24.4])
      pipe(b, ax, [u, v, -0.5], [u, v, 4.25], 0.14, 8);
}

/** The south end, the back, and the high windows between the roofs. */
function otherSides(b: ModelBuilder, glass: PaneBuilder) {
  const south = ax.side(b, [-42.8, -13], [-42.8, 29.5]);
  b.use(GREY);
  patch(south, [0, south.length], [-3.5, 0.9], 0.06);

  for (const [u, y] of [
    [
      [0.4, 3.3],
      [1, 2.5],
    ],
    [
      [10.2, 11.5],
      [1.3, 2.5],
    ],
    [
      [12.7, 14.7],
      [1.3, 2.5],
    ],
    [
      [24.4, 26.2],
      [1, 2.5],
    ],
    [
      [30, 32],
      [1.3, 2.5],
    ],
    [
      [36, 38],
      [1.3, 2.5],
    ],
  ] as const)
    pane(south, glass, u, y);

  // Three vents, close under the eaves.
  b.use(DARK);

  for (const u of [1.8, 8.3, 14.6])
    patch(south, [u, u + 0.4], [3.8, 4.1], 0.05);

  // High windows between white piers, looking south over the lower roof.
  const high = ax.side(b, [-1.2, -7.5], [-1.2, 29.9]);

  for (let i = 0; i < 4; i++)
    for (const from of [2.4 + i * 8.3, 6.1 + i * 8.3])
      pane(high, glass, [from, from + 3.4], [6.7, 8.2], 3);

  // The back, beside the clinical services block.
  const back = ax.side(b, [-42.8, 29.5], [-31, 29.5]);
  pane(back, glass, [1.6, 4], [1.2, 2.5], 2);
  b.use(GREY);
  patch(back, [6.2, 7.4], [-0.4, 2], 0.04);

  const middle = ax.side(b, [-20, 29.6], [-7, 29.6]);
  joints(middle, [0, middle.length], [-1.5, 5.2], 2.6, 0x8c8c8c);
  b.use(GREY);

  for (const y of [1.2, 1.7, 2.2, 2.7])
    bar(middle, [1.2, 9.8], [y, y + 0.12], 0.25, 0.1);

  const passage = ax.side(b, [-7, 35], [30, 35]);

  for (let i = 0; i < 9; i++)
    pane(passage, glass, [1 + i * 4, 3.9 + i * 4], [5.3, 6.8], 2);

  const end = ax.side(b, [-12.8, 32], [-12.8, 39]);
  pane(end, glass, [1.4, 5.6], [5.2, 6.8], 3);

  const north = ax.side(b, [24.2, -9.8], [24.2, -24]);

  for (const [l, r] of [
    [3.4, 6.1],
    [7.9, 9.3],
    [10.9, 12.2],
  ])
    pane(north, glass, [l, r], [2.8, 4], 1);
}

export const emergencyDepartment: Civic = {
  id: "emergency-department",
  name: "Emergency Department, Wellington Regional Hospital",
  osm: 956058555,
  site: [1748977.7, 5425323.6, 19.4],
  instead: "building",
  joined: true,
  gone: [
    // All of it: the council has it in one block with the main hospital.
    {
      outline: ax.outline([
        [21.9, -5.2],
        [21.9, 28],
        [31.2, 28],
        [31.2, 36],
        [-6.6, 36],
        [-6.6, 39.6],
        [-13.2, 39.6],
        [-13.2, 33],
        [-28.4, 33],
        [-28.4, 30],
        [-43.2, 30],
        [-43.2, -13.4],
        [-31.2, -13.4],
        [-31.2, -17],
        [-20, -17],
        [-20, -13.4],
        [-12.6, -13.4],
        [-12.6, -11.2],
        [-7.4, -11.2],
        [-7.4, -24.5],
        [10.8, -24.5],
        [10.8, -34.6],
        [24.8, -34.6],
        [24.8, -28],
        [28, -28],
        [28, -23.4],
        [24.8, -23.4],
        [24.8, -10],
        [28.3, -10],
        [28.3, -5.2],
      ]),
      high: 10,
    },
    // The deck beside the canopy, whose edges are in this model.
    {
      outline: ax.outline([
        [-19.9, -12.2],
        [-19.9, -35],
        [-41.2, -35],
        [-41.2, -12.2],
      ]),
      high: 1.8,
    },
    // Tents and cabins on the drive in 2022, which had gone by 2025.
    {
      outline: ax.outline([
        [-6.7, -24.1],
        [-6.7, -13],
        [-15.6, -13],
        [-15.6, -16],
        [-30.2, -16],
        [-30.2, -22.8],
        [-15.6, -22.8],
        [-15.6, -24.1],
      ]),
      high: 5.4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    blocks(b);
    westSide(b, glass);
    decks(b);
    otherSides(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import {
  dark,
  laps,
  lid,
  METAL,
  named,
  paned,
  slope,
  walls,
  WHITE,
} from "./collegeParts";
import type { Elevation, Span } from "./elevation";
import { railing } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Wellington College's Music Centre, part of the arts and music block of 1988:
// low rooms in weathered boards round two sides of a court behind the hall,
// with a covered way along them to the theatre.
//
// The boards, the doors, the sign and the corner window under the covered way
// are from So technical restrictions' photo of September 2025 on Wikimedia
// Commons. Its shape, the covered way's piers and the other windows are off
// the council's textured model of 2022 and its aerials of 2025. The walls
// under the covered way that the photo doesn't show, and the side in the trees,
// are guesses.

const frame = axes(155.94, [5.732, -15.292]);
const { at, place, side } = frame;

type B = ModelBuilder;

const FOOT = 1.6;
const FLOOR = 3.78;
const BOARD = 0x646464;
const LAP = 0x4e4e4e;
const TIMBER = 0x545454;

function weathered(wall: Elevation, span: Span, height: Span, v = 0) {
  wall.b.use(BOARD);
  patch(wall, span, height, v);
  laps(wall, span, height, 0.22, { v: v + 0.012, tone: LAP, wide: 0.045 });
}

/** The rooms' walls: corners from the west, each wall left to right. */
const ROOMS: readonly Place[] = [
  [0, -8.06],
  [0, -9.9],
  [-1.68, -11.7],
  [-1.65, -18.37],
  [-0.03, -20.05],
  [0, -26.1],
];

/** The long part of the building, under a flat roof with a white edge. */
function rooms(b: B) {
  const tall: Span = [FOOT, 7.3];

  ROOMS.slice(1).forEach((from, i) => {
    const wall = side(b, from, ROOMS[i]);
    const { length } = wall;
    weathered(wall, [0, length], tall);
    b.use(WHITE);
    bar(wall, [-0.03, length + 0.03], [7.3, 7.68], 0.05, -0.3);

    // Dark glass in a timber frame, round the corner by the doors.
    if (i === 1 || i === 2)
      paned(
        wall,
        i === 1 ? [0.12, length - 0.1] : [length - 5.4, length - 0.1],
        [FLOOR + 0.75, FLOOR + 2],
        {
          across: i === 1 ? 1 : 3,
          frame: TIMBER,
          wide: 0.1,
          seed: i + 11,
          lit: 1,
        }
      );
    else if (i === 4)
      paned(wall, [1.2, 4.6], [FLOOR + 0.75, FLOOR + 2], {
        across: 3,
        frame: TIMBER,
        wide: 0.1,
        seed: 17,
      });
  });

  const back = side(b, [10.68, -8.06], [10.68, -26.1]);
  weathered(back, [0, back.length], tall);
  b.use(WHITE);
  bar(back, [0, back.length], [7.3, 7.68], 0.05, -0.3);

  // Fins stand out from it into the trees, with a window in each bay.
  for (let k = 0; k < 6; k++) {
    const s = 1 + k * 2.9;
    paned(back, [s + 0.5, s + 2.3], [4.9, 6.3], {
      across: 2,
      frame: TIMBER,
      seed: k + 31,
    });
    b.use(TIMBER);
    back.block(around(s, 0.05), [6.95, 7.2], 0.95, 0);
  }

  const end = side(b, [9.15, -26.1], [9.15, -33.5]);
  weathered(end, [0, end.length], tall);
  const turn = side(b, [10.68, -26.1], [9.15, -26.1]);
  weathered(turn, [0, turn.length], tall);
  b.use(WHITE);
  bar(end, [0, end.length], [7.3, 7.68], 0.05, -0.3);
  bar(turn, [0, turn.length], [7.3, 7.68], 0.05, -0.3);

  // The roof, in parts, below its edge.
  b.use(0xa2a2a2);

  const flat = (corners: readonly Place[]) =>
    sheet(
      b,
      corners.map(([u, v]) => at(u, v, 7.36))
    );

  flat([
    [0, -8.06],
    [10.68, -8.06],
    [10.68, -26.1],
    [0, -26.1],
  ]);
  flat([
    [-1.68, -11.7],
    [0, -9.9],
    [0, -20.05],
    [-1.65, -18.37],
  ]);
  flat([
    [-1.4, -26.1],
    [9.15, -26.1],
    [9.15, -33.6],
    [-1.4, -33.6],
  ]);
  const over = side(b, [-1.4, -32], [-1.4, -26.1]);
  weathered(over, [0, over.length], [6, 7.3]);
  b.use(WHITE);
  bar(over, [0, over.length], [7.3, 7.68], 0.05, -0.3);
  b.use(0x8e8e8e);

  for (let v = -31; v < -8.5; v += 1.4)
    sheet(b, [
      at(0.2, v - 0.04, 7.39),
      at(0.2, v + 0.04, 7.39),
      at(9, v + 0.04, 7.39),
      at(9, v - 0.04, 7.39),
    ]);
}

/** The taller part at the near end, across the others. */
function near(b: B) {
  const [front, west, south, east] = walls(
    b,
    [
      [0, -8.06],
      [0, 0],
      [12.36, 0],
      [12.36, -8.06],
    ].map(([u, v]) => place(u, v))
  );

  for (const wall of [front, west, south, east]) {
    const { length } = wall;
    weathered(wall, [0, length], [FOOT, 8.2]);
    b.use(WHITE);
    bar(wall, [-0.05, length + 0.05], [8.2, 8.6], 0.05, -0.3);
  }

  // The doors and the name, under the covered way.
  b.use(TIMBER);
  patch(front, [0.1, 2.15], [FLOOR, FLOOR + 2.25], 0.03);
  b.use(0x3a3a3a);
  patch(front, [0.22, 2.03], [FLOOR + 0.03, FLOOR + 2.15], 0.05);
  b.use(0x5a5a5a);
  patch(front, around(1.12, 0.012), [FLOOR + 0.03, FLOOR + 2.15], 0.06);
  b.use(0xb0b0b0);
  patch(front, [1.18, 1.25], [FLOOR + 0.95, FLOOR + 1.25], 0.07);
  named(front, [2.5, 4.9], [FLOOR + 1.4, FLOOR + 1.85], ["Music Centre"], 0.26);
  paned(front, [5.2, 7.7], [4.4, 6.5], {
    across: 4,
    bars: [0.5],
    frame: 0x8a8a8a,
    seed: 41,
  });

  // Low windows to the yard, and two small ones by the corner.
  for (const [k, s] of [4.4, 6.9, 9.4].entries())
    paned(west, [s, s + 1.7], [4, 5.2], {
      across: 3,
      frame: 0x8a8a8a,
      seed: k + 43,
    });

  for (const [k, s] of [0.8, 2].entries())
    paned(west, [s, s + 0.6], [5.6, 6.3], { frame: 0x8a8a8a, seed: k + 47 });

  for (const [k, s] of [1, 5.6].entries())
    paned(south, [s, s + 1.1], [5.4, 6.4], { frame: 0x8a8a8a, seed: k + 51 });

  // A stair's landing on the end by the trees.
  b.use(METAL);
  patch(south, [3, 3.95], [4.9, 6.95], 0.04);
  b.use(0x6e6e6e);
  south.block([2.6, 6.9], [4.72, 4.88], 1.4, 0);
  railing(
    b,
    [
      south.at([2.6, 4.88, 1.35]),
      south.at([6.9, 4.88, 1.35]),
      south.at([6.9, 4.88, 0.1]),
    ],
    { every: 1.4 }
  );
  b.use(0x5a5a5a);

  for (const s of [2.7, 6.8])
    south.block(around(s, 0.06), [FOOT, 4.72], 1.35, 1.22, "upright");

  // Its roof falls each way, inside its white edge.
  const plain = { deep: 0.02, edge: 0x8e8e8e, every: 1.4 };
  slope(
    b,
    frame,
    [0.25, 12.1],
    [
      [-7.8, 8.12],
      [-4.03, 8.78],
    ],
    plain
  );
  slope(
    b,
    frame,
    [0.25, 12.1],
    [
      [-4.03, 8.78],
      [-0.25, 8.12],
    ],
    plain
  );
}

/** The covered way: a concrete roof on piers, round the court. */
function covered(b: B) {
  const span: Span = [5.85, 6.2];
  const concrete = { top: 0x828282, edge: 0xb4b4b4, soffit: 0xb8b8b8 };

  const parts: readonly (readonly Place[])[] = [
    [
      [-4.95, -2.65],
      [-2.52, -1.3],
      [-0.02, -1.3],
      [-0.02, -5.26],
      [-3.66, -5.26],
    ],
    [
      [-3.66, -5.26],
      [-0.02, -5.26],
      [-0.02, -24.95],
      [-3.66, -24.95],
    ],
    [
      [-3.66, -24.95],
      [-0.02, -24.95],
      [-0.02, -26.1],
      [-1.4, -28],
      [-7.15, -28.4],
    ],
    [
      [-7.15, -28.4],
      [-1.4, -28],
      [-1.4, -32],
      [-7.6, -32],
    ],
    [
      [-7.15, -28.4],
      [-7.6, -32],
      [-10.5, -35],
      [-16.45, -35],
      [-18.05, -30.95],
    ],
  ];

  for (const part of parts)
    lid(
      b,
      part.map(([u, v]) => place(u, v)),
      span,
      concrete
    );

  // Down lights in its ceiling.
  b.use(0xc8c8c8, 0xd0d0d0);

  for (const [u, v] of [
    [-1.9, -4],
    [-1.9, -8.2],
    [-2.6, -12.6],
    [-2.6, -17],
    [-1.9, -21.8],
    [-4.4, -28.6],
    [-9, -31.6],
    [-14, -32.6],
  ])
    sheet(
      b,
      [
        at(u - 0.14, v - 0.14, 5.84),
        at(u + 0.14, v - 0.14, 5.84),
        at(u + 0.14, v + 0.14, 5.84),
        at(u - 0.14, v + 0.14, 5.84),
      ],
      false
    );

  // Its floor, up a little from the court.
  b.use(0x7a7a7a);
  const paving = side(b, [-3.55, -24.95], [-3.55, -5.26]);
  bar(paving, [0, paving.length], [FOOT, FLOOR], 0, -3.55);

  for (const v of [-5.5, -8.7, -11.9, -15.1, -18.3, -21.5, -24.7]) {
    b.use(0x969696);
    paving.block(
      around(v + 24.95, 0.17),
      [FOOT, span[0]],
      -0.05,
      -0.4,
      "upright"
    );
  }

  const [p, q]: Place[] = [
    [-7.05, -28.35],
    [-3.7, -25.05],
  ];

  const slant = side(b, p, q);

  for (const s of [0.4, slant.length / 2])
    slant.block(around(s, 0.17), [FOOT, span[0]], -0.05, -0.4, "upright");

  const drive = side(b, [-18, -30.95], [-7.2, -28.45]);

  for (const s of [0.4, 3.7, 7.2])
    drive.block(around(s, 0.17), [FOOT, span[0]], -0.05, -0.4, "upright");

  // The glazed screen where it meets Firth Hall.
  const screen = side(b, [-16.4, -34.9], [-16.4, -31]);
  b.use(WHITE);
  patch(screen, [0, screen.length], [FLOOR - 1, span[0]], 0);

  for (let k = 0; k < 4; k++) {
    dark(b, k + 61, 1);
    const wide = screen.length / 4;
    patch(
      screen,
      [k * wide + 0.07, (k + 1) * wide - 0.07],
      [FLOOR - 0.6, span[0] - 0.15],
      0.02
    );
  }
}

/** The wall and rail along the court's open sides, where the ground drops. */
function court(b: B) {
  const line: Place[] = [
    [-6.7, -5.4],
    [-7.1, -17],
    [-0.4, -19.9],
  ];

  line.slice(1).forEach(([x, z], i) => {
    const [px, pz] = line[i];
    const length = Math.hypot(x - px, z - pz);
    const [ox, oz] = [((z - pz) * 0.12) / length, ((px - x) * 0.12) / length];
    b.use(0x9a9a9a);
    b.loft(
      [line[i], line[i + 1]].map(([u, w]) => [
        [u - ox, FOOT - 1, w - oz],
        [u + ox, FOOT - 1, w + oz],
        [u + ox, FLOOR + 0.14, w + oz],
        [u - ox, FLOOR + 0.14, w - oz],
      ])
    );
  });

  b.use(0x8a8a8a);
  railing(
    b,
    line.map(([x, z]) => [x, FLOOR + 0.14, z]),
    { every: 1.7, under: [0.28, 0.52, 0.76] }
  );
}

export const collegeMusic: Civic = {
  id: "college-music",
  name: "Wellington College Music Centre",
  osm: 640750419,
  site: [1749209.4, 5425980.4, 23.5],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [
        [0.3, 0.4],
        [12.8, 0.4],
        [12.8, -8.4],
        [11.1, -8.4],
        [11.1, -26.4],
        [9.5, -26.4],
        [9.5, -33.7],
        [-1.3, -33.7],
        [-1.3, -32.4],
        [-7.5, -32.4],
        [-10.4, -35.4],
        [-16.8, -35.4],
        [-16.8, -33.6],
        [-20.6, -33.6],
        [-20.6, -30.6],
        [-18, -30.6],
        [-7.4, -28],
        [-4, -24.8],
        [-4, -5.4],
        [-5.3, -2.6],
        [-2.6, -0.9],
        [-0.3, -0.9],
      ].map(([u, v]) => place(u, v)),
      high: 9.1,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    rooms(b);
    near(b);
    covered(b);
    court(b);

    return { solid: b.build() };
  },
};

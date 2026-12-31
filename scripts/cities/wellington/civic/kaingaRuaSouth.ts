import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import {
  BASE,
  battened,
  canopy,
  clad,
  crease,
  door,
  galleries,
  lid,
  lit,
  panels,
  pipes,
  RED,
  stack,
  WHITE,
} from "./kaingaRuaParts";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The second hall of Kāinga Rua, behind the first and up against the bank
// below the old museum: the same rooms, windows and galleries on a court that
// isn't square. It's all from the council's own photos from the air (2022)
// and its aerial of 2025, as no street passes it. Guessed: the windows on the
// side towards the bank, which trees hide but for a few, and the rooms' doors
// along the galleries.

/** A wall that stands in from the line of the roof's edge over it. */
function under(b: ModelBuilder, from: Place, to: Place, back = 0.3) {
  const line = new Elevation(b, from, to);

  return new Elevation(b, line.place(0, -back), line.place(line.length, -back));
}

type Columns = readonly (readonly [number, number, number?])[];

const SMALL = { edge: 0.05 };

function roofs(b: ModelBuilder) {
  // The low ones, along the car park and the drive, with a valley between.
  lid(b, [
    [-4.05, 6, -27.5],
    [-15.8, 5.95, -1.1],
    [-9.4, 5.65, 1.8],
    [-0.2, 5.65, -17.7],
  ]);

  lid(b, [
    [-4.05, 6, -27.5],
    [-0.2, 5.65, -17.7],
    [13, 5.6, -11.7],
    [16.3, 5.9, -16.9],
    [-3.4, 6, -25.8],
  ]);

  lid(
    b,
    [
      [-3.8, 6.6, -27.6],
      [21.06, 6.6, -16.5],
      [20.35, 6.6, -14.95],
      [16.35, 6.6, -16.9],
      [-4.9, 6.6, -25.1],
    ],
    0.7
  );

  // The high ones: towards the bank, across the south end, and at the west.
  lid(b, [
    [16.4, 8.75, -17.1],
    [22.9, 8.25, -13.05],
    [5.3, 8.3, 14.75],
    [-1.3, 8.8, 11.3],
  ]);

  lid(
    b,
    [
      [-11.4, 9.7, 4.9],
      [-14.8, 9.7, 12.4],
      [2.8, 8.65, 23.6],
      [7.5, 8.65, 16.1],
      [-0.9, 9.1, 10.6],
    ],
    0.3
  );

  lid(b, [
    [-16.5, 8.3, -1.4],
    [-19.7, 8.3, 5.8],
    [-21, 8.3, 9.7],
    [-14.4, 8.55, 12.6],
    [-10.8, 8.55, 5.2],
    [-9.1, 8.5, 1.9],
  ]);

  crease(b, [-4, 6.01, -27.3], [-0.3, 5.68, -17.8]);
  b.use(0x8a8a8a);

  const vents: Vec[] = [
    [-9.4, 5.8, -9.2],
    [-13.2, 5.8, -1.6],
    [10, 8.4, 4.5],
    [17.8, 8.4, -11],
    [-4.2, 9.2, 14.6],
    [-15, 8.4, 5.4],
  ];

  for (const [x, y, z] of vents) b.cylinder([x, y, z], [x, y + 0.6, z], 0.09);
}

/** White panels along the car park, and the start of the dark boards. */
function carpark(b: ModelBuilder) {
  const from: Place = [-4.05, -27.52];
  const to: Place = [-15.82, -1.11];
  const front = under(b, from, to, 0.1);
  const wall = under(b, from, to, 0.45);

  // The end with the way in stands a little out from the rest.
  panels(front, [0.15, 7.4], [0.6, 5.85], [3.35], [3.4]);
  panels(wall, [7.3, 25.15], [1.4, 5.8], [3.35], [12.6, 17.7, 22]);
  clad(front, [0.15, 7.4], [-2.4, 0.62], BASE);
  clad(wall, [7.3, 25.15], [-0.6, 1.42], BASE);
  b.use(0xa4a4a4);
  front.face(
    [
      [7.4, -0.6, 0],
      [7.4, 5.85, 0],
      [7.4, 5.85, -0.4],
      [7.4, -0.6, -0.4],
    ],
    [1, 0, 0]
  );

  stack(
    front,
    [
      [3.85, 4.4],
      [5.1, 5.65],
      [6.3, 6.85],
    ],
    [[4.2, 5.3]]
  );

  lit(front, [4.05, 5.75], [1.65, 2.7], { panes: 3 });
  door(front, [6.05, 6.95], [0.6, 2.75]);
  canopy(front, [5.85, 7.35], [2.95, 3.1], 0.9);

  const tall: Columns = [
    [10.55, 11.1],
    [17, 17.55],
    [18.1, 18.65],
  ];

  stack(wall, tall, [
    [2.1, 3.15],
    [4.6, 5.6],
  ]);

  stack(
    wall,
    [
      [8.55, 9.1],
      [12.9, 13.45],
      [14.55, 15.1],
      [20.45, 21],
      [22.1, 22.65],
    ],
    [[5.1, 5.45]],
    SMALL
  );

  stack(
    wall,
    [
      [8.4, 9.25],
      [11.8, 12.6],
      [15.4, 16.2],
      [19.35, 20.2],
      [22.95, 23.8],
    ],
    [[2.65, 2.95]],
    SMALL
  );

  battened(front, [25.15, 28.9], [0.7, 5.8], [1.95, 3.35, 4.7]);
  clad(front, [25.15, 28.9], [-0.6, 0.72], BASE);
  lit(front, [25.35, 25.95], [4.3, 5.45]);
  lit(front, [27.4, 28.05], [4.65, 5.35]);
  lit(front, [25.95, 27.15], [1.55, 2.7], { panes: 2 });
  lit(front, [27.3, 27.9], [2.1, 2.75]);
  pipes(wall, [7.5, 16.4, 24.9], [-0.4, 5.7]);
}

/** The west end, three floors of dark boards. */
function west(b: ModelBuilder) {
  const heights = [1.2, 2.5, 3.8, 5.1, 6.4, 7.7];
  const first = under(b, [-16.49, -1.4], [-19.73, 5.78]);
  const second = under(b, [-19.26, 6.03], [-20.94, 9.75]);
  const end = under(b, [-20.94, 9.75], [-14.2, 12.72]);
  const north = under(b, [-9.14, 1.92], [-16.49, -1.4]);
  const run: Span = [0.3, 7.9];

  battened(first, run, [-0.4, 8.1], heights);
  battened(second, [-0.1, 3.8], [-0.4, 8.1], heights);
  battened(end, [0.3, 7.25], [-0.4, 8.1, 8.35], heights);
  battened(north, [0, 7.8], [5.6, 8.3, 8.1], [6.4, 7.7]);

  b.use(BASE);
  patch(first, run, [-0.8, 0.5], 0.07);
  patch(second, [-0.1, 3.8], [-0.8, 0.5], 0.07);
  patch(end, [0.3, 7.6], [-0.8, 0.5], 0.07);

  stack(
    first,
    [
      [0.7, 1.75],
      [6.35, 7.35],
    ],
    [[7.2, 7.65]]
  );

  stack(
    first,
    [
      [0.72, 1.4],
      [6.6, 7.3],
    ],
    [[4.4, 5.1]]
  );

  stack(
    first,
    [[3.25, 4.75, 2]],
    [
      [3.8, 5.1],
      [6.6, 7.85],
    ]
  );

  lit(first, [2.2, 3.7], [1.8, 3], { panes: 2 });

  // The stairs' long windows, and the big one at the foot of them.
  lit(second, [0.65, 1.5], [7.2, 7.8]);
  lit(second, [3.05, 3.6], [6.6, 7.85]);
  lit(second, [0.95, 3.45], [4.65, 5.35], { panes: 4 });
  lit(second, [0.95, 3.45], [1.8, 3], { panes: 3 });

  lit(end, [4.3, 6.7], [6.75, 7.6], { panes: 4 });
  lit(end, [4.05, 6.4], [4.25, 4.95], { panes: 4 });
  lit(end, [4.05, 6.4], [1.4, 2.65], { panes: 3 });
  pipes(first, [7.75], [-0.4, 8.1], 0x8a8a8a);
}

/** The south end, over a low lean-to. */
function south(b: ModelBuilder) {
  const wall = under(b, [-13.12, 13.4], [2.6, 23.45]);
  const low = under(b, [-13.83, 14.54], [1.64, 24.26], 0.2);
  const side = under(b, [2.75, 23.65], [7.48, 16.11]);
  const step = under(b, [7.48, 16.11], [5.3, 14.7]);

  panels(wall, [-0.9, 18.4], [3.6, 9.35, 8.35], [6.3], [3.4, 9.4, 15.6]);
  panels(side, [0.3, 8.8], [-0.5, 8.35], [6.3, 3.6], [4.4]);
  panels(step, [0, 2.6], [1, 8.35], [6.3]);
  clad(
    under(b, [-14.2, 12.72], [-13.12, 13.4]),
    [-0.3, 1.5],
    [-0.6, 9.4],
    WHITE
  );

  // The high roof's end shows over the lower one next to it.
  clad(under(b, [-11.4, 4.9], [-14.75, 12.4]), [0, 8.2], [8.2, 9.45], WHITE);

  const tall: Columns = [
    [9.65, 10.2],
    [10.8, 11.4],
    [12.6, 13.2],
    [13.8, 14.4],
  ];

  stack(wall, tall, [
    [4.1, 5.15],
    [6.75, 7.8],
  ]);

  stack(
    wall,
    [
      [0.95, 1.8],
      [4.75, 5.6],
      [6.85, 7.7],
      [15.75, 16.6],
    ],
    [[7.4, 7.75]],
    SMALL
  );

  stack(
    wall,
    [
      [0.9, 1.45],
      [5.05, 5.6],
      [6.85, 7.4],
      [15.75, 16.25],
    ],
    [[4.5, 5]],
    SMALL
  );

  panels(low, [0, 18.27], [0.6, 3.7], [], [5, 11.4]);
  clad(low, [0, 18.27], [-0.6, 0.62], BASE);
  clad(
    under(b, [-13.05, 13.35], [-13.83, 14.54], 0),
    [0, 1.35],
    [-0.6, 3.7],
    WHITE
  );
  clad(under(b, [1.6, 24.2], [2.3, 23.1], 0.1), [0.1, 1.3], [-0.6, 3.7], WHITE);

  lit(low, [0.45, 2.55], [1.85, 2.85], { panes: 4 });
  lit(low, [6.3, 8.6], [1.85, 2.3], { panes: 5 });
  lit(low, [13.1, 14.3], [1.75, 2.75], { panes: 2 });

  lid(
    b,
    [
      [-13.05, 3.95, 13.3],
      [-13.95, 3.8, 14.6],
      [1.6, 3.8, 24.4],
      [2.45, 3.95, 23.2],
    ],
    0.18
  );
}

/** Towards the drive, in white: two floors of the same windows. */
function drive(b: ModelBuilder) {
  const wall = under(b, [21.06, -16.48], [-3.82, -27.6]);
  const end = under(b, [22.85, -13.05], [16.41, -17.05]);
  const corner = under(b, [20.35, -14.95], [21.06, -16.48]);

  panels(wall, [0.3, 27.1], [0.7, 6.1], [3.3], [6, 11.6, 17.2, 22.4]);
  clad(wall, [0.3, 27.1], [-2.6, 0.72], BASE);
  panels(corner, [-0.2, 1.4], [-1, 6.1], [3.3]);
  panels(end, [0.3, 3.2], [-0.5, 8.05, 8.2], [5.9]);
  panels(end, [3.2, 7.6], [6.4, 8.2, 8.5], []);
  lit(end, [1.6, 2.35], [7.3, 7.85]);

  const tall: Columns = [
    [0.9, 1.4],
    [2.05, 2.6],
    [18.9, 19.4],
    [20.05, 20.55],
    [21.9, 22.4],
    [23.05, 23.55],
  ];

  stack(wall, tall, [
    [1.5, 2.45],
    [4.15, 5.15],
  ]);

  const small = [4.1, 8.2, 10.1, 14.2, 16, 25];

  stack(
    wall,
    small.map((u) => [u, u + 0.5]),
    [[4.45, 4.9]],
    SMALL
  );

  stack(
    wall,
    small.map((u) => [u - 0.15, u + 0.65]),
    [[2, 2.25]],
    SMALL
  );
}

/** Towards the bank: white, with slots high up between the trees. */
function bank(b: ModelBuilder) {
  const wall = under(b, [5.35, 14.72], [22.85, -13.05]);
  panels(wall, [-0.3, 32.5], [-0.5, 8.05], [6.3], [3.8, 11.8, 19.8, 29.6]);

  stack(
    wall,
    [4.6, 6.6, 12.6, 14.6, 20.6, 22.6, 28.4, 30.5].map((u) => [u, u + 0.75]),
    [[7.1, 7.4]],
    SMALL
  );

  pipes(wall, [3.6, 29.4, 32.3], [2, 8]);
}

/** The court's four sides. */
function court(b: ModelBuilder) {
  // From the side by the drive round to the west, as they're seen from it.
  galleries(under(b, [-0.18, -17.7], [13.04, -11.73]), [0, 14.4], {
    floors: [3.5],
    ground: 0.2,
    top: 5.4,
  });

  galleries(under(b, [13.04, -11.73], [-1.05, 10.64]), [0, 26.4], {
    floors: [3.55, 6.2],
    ground: 0.1,
    top: 8.5,
  });

  galleries(under(b, [-1.42, 11.25], [-10.32, 5.64]), [0, 10.5], {
    floors: [3.7, 6.45],
    ground: 0.2,
    top: 8.85,
  });

  galleries(under(b, [-10.7, 5.38], [-9.1, 1.9]), [0, 3.8], {
    floors: [3.55, 6.1],
    ground: 0.2,
    top: 8.25,
  });

  galleries(under(b, [-9.46, 2.67], [-0.18, -17.7]), [0.8, 22.4], {
    floors: [3.5],
    ground: 0.2,
    top: 5.45,
  });

  // A white lean-to runs along the foot of the south side.
  const low = under(b, [-1.05, 10.64], [-10.02, 5], 0.05);
  const glazed = under(b, [-1.05, 10.64], [-10.02, 5], 0.4);
  b.use(0xbcbcbc);
  bar(low, [0, 10.6], [3.2, 3.95], 0, -0.9);
  clad(glazed, [0, 10.6], [-0.4, 3.2], 0x9a9a9a);
  lit(glazed, [1.6, 5.2], [0.8, 2.6], { panes: 4 });
  lit(glazed, [6.2, 9.8], [0.8, 2.6], { panes: 4 });

  // The west end's inner wall over the low roof beside it.
  clad(under(b, [-10.7, 5.4], [-11.4, 4.95]), [0, 0.8], [0, 9.4], RED);
}

function build() {
  const b = new ModelBuilder();
  roofs(b);
  carpark(b);
  west(b);
  south(b);
  drive(b);
  bank(b);
  court(b);

  return { solid: b.build() };
}

export const kaingaRuaSouth: Civic = {
  id: "kainga-rua-south",
  name: "Kāinga Rua, behind Taranaki Street",
  osm: -3790427,
  site: [1748703.6, 5426536.9, 21.3],
  instead: "building",
  create: build,
};

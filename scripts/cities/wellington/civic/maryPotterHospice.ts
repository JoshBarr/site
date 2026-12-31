import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import {
  box,
  cover,
  type Frame,
  lightsIn,
  panel,
  ribs,
  slope,
} from "./hospitalGrounds";
import { bar, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Mary Potter Hospice, up a drive from Mein Street: a long white roof that
// bends along the hill, with small gabled rooms side by side down its west, each
// under a round-topped ridge, and two bigger parts on posts over the car park
// where the ground falls away to the east. Built on land bought in 1989.
//
// The council's own 2022 blocks have the roofs right, caps and all, so they
// stay. The windows, doors, posts and boards are off its aerial photos of that
// year, one for each side, and the skylights and glass roofs off that of 2025.
//
// Guessed: the glass in the gables that trees hide, and how far back the car
// park goes. A mural on the Mein Street end (2017) is left out: that's plain.

const TRIM = 0xbababa;
const WHITE = 0xb4b4b4;
const SHEET = 0xc2c2c2;
const VENT = 0x626262;
const SLAT = 0x808080;
const UNDER = 0x3c3c3c;
const DARK = 0x404040;

const window: Frame = { paint: TRIM, across: 2, wide: 0.08, lit: 0.5 };

/** One gabled end, from left to right as it's seen from outside. */
interface Gable {
  from: Place;
  to: Place;
  /** How far out from that line the wall is. */
  out: number;
  /** The round cap over the ridge: where it starts and stops, and its top. */
  cap: Span;
  top: number;
  /** The sloping edges either side: where each ends, and how high there. */
  left?: Span;
  right?: Span;
  /** Tall glass under the cap, and windows beside it. */
  tall?: boolean;
  windows?: readonly (readonly [u: number, wide: number, y: Span])[];
}

const ROOM: Span = [0.85, 2.15];

const GABLES: readonly Gable[] = [
  // Down the west side, from the north.
  {
    from: [-12.9, -22.5],
    to: [-12.4, -19.2],
    out: -0.42,
    cap: [0.55, 2.8],
    top: 4.12,
    left: [-0.4, 2.55],
    right: [3.6, 2.7],
    tall: true,
  },
  {
    from: [-11.1, -19.4],
    to: [-10.5, -15.7],
    out: 0.12,
    cap: [1, 3.1],
    top: 4.12,
    left: [0, 2.8],
    right: [3.7, 2.8],
    tall: true,
  },
  {
    from: [-12.8, -15.1],
    to: [-11.7, -9.3],
    out: -0.32,
    cap: [1.7, 3.9],
    top: 4.95,
    left: [-0.4, 2.5],
    right: [6.3, 2.6],
    tall: true,
    windows: [[4.4, 1.3, ROOM]],
  },
  {
    from: [-10.5, -9.5],
    to: [-9.2, -2.7],
    out: -0.06,
    cap: [2, 4.4],
    top: 4.95,
    left: [0.6, 2.8],
    right: [6.9, 2.4],
    tall: true,
    windows: [[4.7, 1.5, ROOM]],
  },
  {
    from: [-7, -3.2],
    to: [-6.2, 0.3],
    out: 0.02,
    cap: [0.1, 2.15],
    top: 4.12,
    right: [3.8, 2.4],
    tall: true,
  },
  {
    from: [-5.4, 4],
    to: [-4.8, 8.2],
    out: 0.16,
    cap: [1.2, 3.55],
    top: 4.15,
    left: [-0.3, 2.35],
    tall: true,
  },
  {
    from: [-7.1, 8.7],
    to: [-6.2, 14.5],
    out: -0.08,
    cap: [1.65, 4.15],
    top: 5.2,
    left: [-0.4, 2.7],
    right: [5.4, 3],
    tall: true,
    windows: [[4.4, 0.9, ROOM]],
  },
  {
    from: [-9.6, 15.2],
    to: [-8.4, 21.4],
    out: 0.24,
    cap: [1.85, 4.1],
    top: 4.6,
    left: [-0.4, 2.2],
    right: [6.7, 2.2],
    tall: true,
    windows: [[0.5, 1, ROOM]],
  },

  // The pair to Mein Street.
  {
    from: [-8.9, -41.2],
    to: [-12.3, -38.6],
    out: 0.06,
    cap: [0.25, 2.55],
    top: 4.78,
    right: [4.1, 2.8],
  },
  {
    from: [-13.6, -40.3],
    to: [-19.2, -36.3],
    out: 0.22,
    cap: [2.2, 4.45],
    top: 4.75,
    left: [-0.4, 2.4],
    right: [7.2, 2],
  },

  // The pair to the south, over the car park, and the backs of the same two.
  {
    from: [2.5, 45.6],
    to: [10.2, 47],
    out: 0.06,
    cap: [2.7, 5.1],
    top: 4.88,
    left: [-0.4, 2.05],
    right: [8, 2.15],
  },
  {
    from: [11, 43.2],
    to: [17.6, 44.2],
    out: -0.1,
    cap: [1.5, 3.95],
    top: 4.88,
    left: [0.2, 3],
    right: [7, 1.75],
    windows: [
      [0.75, 0.85, [0.95, 2.2]],
      [3.05, 1.6, [0.95, 2.2]],
    ],
  },
  {
    from: [13.4, 26.9],
    to: [7.1, 25.7],
    out: 0.07,
    cap: [2.2, 4.4],
    top: 4.9,
    windows: [[2.4, 1.6, ROOM]],
  },
  {
    from: [20.9, 26.2],
    to: [13.6, 24.9],
    out: 0.23,
    cap: [2.7, 5.2],
    top: 4.85,
    left: [-0.4, 1.75],
    right: [7.9, 2.2],
    windows: [
      [1, 1.4, [0.7, 1.7]],
      [5.4, 1.5, ROOM],
    ],
  },
];

/** The same wall, `out` metres nearer to whoever's looking at it. */
function standing(b: ModelBuilder, from: Place, to: Place, out: number) {
  const line = new Elevation(b, from, to);

  return new Elevation(b, line.place(0, out), line.place(line.length, out));
}

/** The vent that fills the end of a round cap, and boards along the slopes. */
function gable(
  b: ModelBuilder,
  glass: PaneBuilder,
  { from, to, out, cap: [l, r], top, left, right, tall, windows = [] }: Gable
) {
  const wall = standing(b, from, to, out);
  const middle = (l + r) / 2;
  const half = (r - l) / 2 - 0.22;
  const spring = top - 0.62;

  const arch = Array.from({ length: 9 }, (_, i): Span => {
    const angle = (Math.PI * i) / 8;

    return [
      middle + Math.cos(angle) * half,
      spring + Math.sin(angle) * (top - 0.16 - spring),
    ];
  });

  b.use(VENT);
  sheet(
    wall,
    [[middle - half, spring - 0.55], [middle + half, spring - 0.55], ...arch],
    0.05
  );
  b.use(SLAT);

  for (let y = spring - 0.4; y < spring + 0.2; y += 0.17)
    patch(wall, [middle - half, middle + half], [y, y + 0.05], 0.065);

  for (const [end, foot, edge] of [
    [left, l, -1],
    [right, r, 1],
  ] as const) {
    if (!end) continue;

    const high = 3.72;
    b.use(TRIM);
    wall.face(
      [
        [foot, high - 0.22, 0.47],
        [end[0], end[1] - 0.22, 0.47],
        [end[0], end[1] + 0.02, 0.47],
        [foot, high + 0.02, 0.47],
      ],
      [0, 0, 1]
    );
    patch(
      wall,
      edge < 0 ? [foot, foot + 0.12] : [foot - 0.12, foot],
      [2.9, top - 0.5],
      0.07
    );
  }

  if (tall)
    lightsIn(
      wall,
      glass,
      [middle - 0.62, middle + 0.62],
      [-0.3, spring - 0.75],
      { ...window, bars: [0.38, 0.72] }
    );

  for (const [u, wide, y] of windows) {
    lightsIn(wall, glass, [u, u + wide], y, window);
    box(
      wall,
      [u - 0.12, u + wide + 0.12],
      [y[0] - 0.2, y[0] - 0.08],
      [0, 0.16],
      TRIM
    );
  }
}

/** A row of windows of one size in a plain wall. */
function row(
  wall: Elevation,
  glass: PaneBuilder,
  starts: readonly number[],
  wide: number,
  y: Span,
  across = 2
) {
  for (const l of starts)
    lightsIn(wall, glass, [l, l + wide], y, { ...window, across });
}

/** Open ground under a floor, dark behind a row of white posts. */
function posts(
  wall: Elevation,
  [l, r]: Span,
  [foot, floor]: Span,
  places: readonly number[]
) {
  panel(wall, [l, r], [foot, floor], UNDER, 0.03);
  panel(wall, [l, r], [foot, foot + 1.5], 0x4c4c4c, 0.045);

  for (const u of places)
    box(wall, [u - 0.14, u + 0.14], [foot, floor], [0.05, 0.4], WHITE);
}

/** The curved window at the south end, under a hood of its own. */
function bow(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = [2.05, 5.75];

  const line = Array.from({ length: 6 }, (_, i): Span => {
    const t = i / 5;

    return [l + (r - l) * t, 0.12 + 0.95 * Math.sin(Math.PI * t)];
  });

  for (let i = 1; i < line.length; i++) {
    const [[p, near], [q, far]] = [line[i - 1], line[i]];
    const face = new Elevation(b, wall.place(p, near), wall.place(q, far));
    const across: Span = [0, face.length];
    panel(face, across, [0.1, 2.75], WHITE);
    lightsIn(face, glass, [0.05, face.length - 0.05], [0.75, 2.25], {
      ...window,
      across: 1,
      wide: 0.05,
      seed: 4,
      lit: 1,
      glow: 0x58,
    });
    b.use(0xa2a2a2);
    wall.face(
      [
        [p, 2.75, near + 0.1],
        [q, 2.75, far + 0.1],
        [q, 3.35, 0.05],
        [p, 3.35, 0.05],
      ],
      [0, 1, 0.5]
    );
    b.use(UNDER);
    wall.face(
      [
        [p, 0.1, near],
        [q, 0.1, far],
        [q, 0.1, 0],
        [p, 0.1, 0],
      ],
      [0, -1, 0]
    );
  }
}

/** The two parts that stand on posts over the car park, and their glass. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  // The long side of the south wing: a plain white wall over a deep shade.
  const wing = standing(b, [17.6, 44.2], [20.9, 26.2], 0.24);
  posts(wing, [0.2, 18.1], [-6.6, 0], [2.3, 4.5, 6.7, 14.3, 16.3]);
  box(wing, [0.1, 18.2], [0, 1.5], [0, 0.42], WHITE);
  row(
    standing(b, [17.6, 44.2], [20.9, 26.2], 0.66),
    glass,
    [10.4],
    2,
    [0.75, 1.35],
    3
  );

  const south = standing(b, [2.5, 45.6], [10.2, 47], 0.06);
  posts(south, [0, 7.8], [-5, 0], [0.2, 7.6]);
  bow(south, glass);

  const end = standing(b, [11, 43.2], [17.6, 44.2], -0.08);
  posts(end, [0, 6.6], [-6.4, 0], [6.4]);
  panel(end, [1.4, 2.4], [-4.6, -2.5], 0x5e5e5e, 0.06);

  // The block in the middle: two storeys, with a hood between them.
  const block = standing(b, [16.3, 20.6], [16.7, 12.3], 0.08);
  row(block, glass, [1.3, 5], 1.6, [4.05, 4.65]);
  box(block, [0, 8.2], [2.85, 3.75], [0, 0.35], WHITE);
  row(block, glass, [0.9, 4.9], 2.8, [0.45, 2.1], 4);
  box(block, [0, 8.2], [-0.5, 0.25], [0, 0.35], WHITE);
  posts(block, [0, 8.2], [-7.8, -0.5], [0.9, 2.3, 3.8, 5.3, 6.9]);

  const upper = standing(b, [16.7, 12.3], [16.4, 6.3], 0.08);
  row(upper, glass, [0.6, 3.7], 1.8, [3.5, 4.4]);

  const middle = standing(b, [18, 12.3], [17.9, 6.2], -0.03);
  row(middle, glass, [0.8], 4.2, [0.8, 1.7], 5);
  posts(middle, [0, 6.1], [-8, -0.4], []);

  // An open frame of white beams out in front of it, on posts of its own.
  b.use(TRIM);

  for (const z of [6.4, 8.25, 10.1, 11.95])
    b.box([17.9, -0.15, z - 0.09], [20.5, 0.12, z + 0.09]);

  for (const x of [18.9, 20.4])
    b.box([x - 0.1, -0.4, 6.2], [x + 0.1, -0.15, 12.15]);

  for (const z of [6.4, 8.25, 10.1, 11.95])
    b.box([20.28, -9, z - 0.11], [20.52, -0.4, z + 0.11]);

  const last = standing(b, [20.2, 6], [18.9, -1.9], 0.1);
  row(last, glass, [0.6, 2.6], 1.2, [0.8, 1.7]);

  // The gutters under the middle block's roof.
  b.use(TRIM);
  bar(block, [-0.3, 8.4], [4.85, 5.02], 0.55);
  bar(upper, [-0.2, 6.2], [4.85, 5.02], 0.55);
}

/** The white roof between everything else, which bends along the hill. */
const SPINE: readonly Place[] = [
  [-2, -33.6],
  [-0.2, -31.2],
  [1.2, -23.1],
  [0.9, -21.6],
  [-0.2, -20.6],
  [3.5, -12.8],
  [4.3, -9.3],
  [5.3, -4],
  [6.2, 4.4],
  [6.9, 6.3],
  [6.9, 19.8],
  [7.8, 19.9],
  [7.1, 25.7],
  [6.6, 31],
  [4.9, 38],
  [3, 44.6],
  [0.4, 44.1],
  [1.7, 37],
  [-0.4, 37.2],
  [-1, 33.6],
  [-1.5, 29.8],
  [-2.4, 26.8],
  [-2.9, 24],
  [-4.1, 24.3],
  [-4.8, 21],
  [4.8, 19],
  [3.7, 13.6],
  [5.2, 12.6],
  [4.5, 7.8],
  [2.4, 6.7],
  [1.9, 3.5],
  [-1, 3.1],
  [-1.6, 1.1],
  [-1.5, -0.4],
  [0.8, -1.8],
  [0.4, -4.9],
  [1.8, -5.4],
  [0.9, -10.6],
  [-0.4, -11.8],
  [-1.2, -16.8],
  [-2.8, -17.2],
  [-3.3, -20.4],
  [-4.8, -20.8],
  [-5.2, -23.6],
  [-8.2, -23.4],
  [-8.6, -25.1],
  [-10.1, -25.3],
  [-10.9, -26.8],
  [-8, -29],
  [-6.4, -30.9],
];

function roofs(b: ModelBuilder) {
  b.use(SHEET);
  cover(b, SPINE, 2.4);

  // Square skylights in it, each with bars across.
  for (const [x, z, bearing, top] of [
    [-3.95, -22.95, 35, 3.75],
    [0.8, -14.5, 24, 3.2],
    [2.95, -9, 14, 3.6],
    [2.7, 1, 8, 3.35],
    [6, 10.1, 0, 3.35],
    [6, 15.1, 0, 3.35],
    [5.9, 22.1, -4, 3.35],
    [0.8, 30.8, 10, 3.5],
    [4.8, 29.9, -8, 3.6],
  ] as const) {
    const angle = (bearing * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

    const corners = [
      [-1.05, 1.15],
      [1.05, 1.15],
      [1.05, -1.15],
      [-1.05, -1.15],
    ].map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos] as const);

    corners.forEach((p, i) => {
      const side = new Elevation(b, p, corners[(i + 1) % 4]);
      panel(side, [0, side.length], [2.4, top], 0xa4a4a4);
    });

    const [p, q, r, s] = corners.map(([i, k]) => [i, k, top] as const);
    b.use(DARK, 0x181818);
    slope(b, [p, q, r, s]);
    ribs(b, [p, s, r, q], 0.58, 0xb0b0b0, { wide: 0.12 });
  }

  // Glass roofs either side of the last gable, and by the way in.
  for (const corners of [
    [
      [-5.7, 16.9, 3.6],
      [-9.3, 17.6, 3.6],
      [-9.8, 15.7, 2.85],
      [-6.1, 15, 2.85],
    ],
    [
      [-8.9, 20.4, 3.05],
      [-5.2, 19.7, 3.05],
      [-4.9, 21.2, 2.4],
      [-8.6, 22, 2.4],
    ],
    [
      [-6.5, 30.2, 3.75],
      [-2, 29.3, 3.75],
      [-2.4, 27.5, 3.12],
      [-7, 28.4, 3.12],
    ],
  ] as const) {
    b.use(DARK, 0x141414);
    slope(b, corners, { lift: 0.08 });
    ribs(b, corners, 0.62, 0xa8a8a8, { lift: 0.11, wide: 0.07 });
  }
}

/** The sides without gables: the wing to the drive, the court, the way in. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const wing = standing(b, [-19.2, -36.3], [-12.2, -26.3], 0.1);
  row(wing, glass, [1, 3.6, 6.3, 9], 1.7, [0.75, 1.75], 3);

  // The court between the fifth gable and the sixth has a curved glass end.
  const curve: readonly Place[] = [
    [-1.62, -0.3],
    [-1.75, 0.85],
    [-1.6, 2],
    [-1.2, 3],
  ];

  for (let i = 1; i < curve.length; i++) {
    const wall = new Elevation(b, curve[i - 1], curve[i]);
    row(wall, glass, [0.05], wall.length - 0.1, [-0.3, 2.1], 1);
  }

  // The covered way from the drive, on white posts, and the doors beyond it.
  for (const [p, q, out] of [
    [[-14.6, 33.9], [-5.8, 32], 0.05],
    [[-6.7, 29.8], [-15.1, 31.6], 0.08],
  ] satisfies [Place, Place, number][]) {
    const side = standing(b, p, q, out);
    panel(side, [0.2, side.length - 0.1], [-1.6, 2.9], UNDER, 0.02);

    for (const t of [0.02, 0.34, 0.66, 0.97]) {
      const u = t * side.length;
      box(side, [u - 0.12, u + 0.12], [-1.6, 3], [0, 0.2], WHITE);
    }

    b.use(TRIM);
    bar(side, [0, side.length], [2.9, 3.35], 0.24);
  }

  const doors = standing(b, [-5, 20.6], [-4.1, 24.3], 0.06);
  row(doors, glass, [0.6], 2.6, [-0.5, 1.9], 4);

  // High windows in the middle block, which look out over the white roof.
  const north = standing(b, [5.1, -4.2], [6.45, 4.4], -0.02);
  row(north, glass, [1, 3.4, 6], 1.5, [3.6, 4.3]);

  const south = standing(b, [6.9, 6.3], [6.9, 19.6], -0.12);
  row(south, glass, [1.4, 6.2, 11], 1.5, [3.6, 4.3]);
}

export const maryPotterHospice: Civic = {
  id: "mary-potter-hospice",
  name: "Mary Potter Hospice",
  osm: 561924360,
  site: [1749242.1, 5425208.4, 42.5],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const end of GABLES) gable(b, glass, end);

    west(b, glass);
    east(b, glass);
    roofs(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

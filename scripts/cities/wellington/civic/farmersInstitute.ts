import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import {
  arched,
  around,
  bar,
  ends,
  lights,
  patch,
  post,
  rim,
  sheet,
} from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Dominion Farmers' Institute on the corner of Featherston and Ballance
// Streets, Collins and Harman's, opened in 1920 and called Seabridge House
// now: a white tower with a stack of bay windows over a Gothic door, and
// gables over more bay windows down both streets.
//
// The council's 2022 model has the walls, the dormers, the mansard and the
// tower's tapered top. Where the windows go was measured off the council's
// aerial photos (2022). What it looks like is from Tony Hisgett's two photos
// of the tower on Wikimedia Commons (2016). The bay windows stand a little
// shallower than in life. The far end of Ballance Street's front, which the
// photos cut off, is its near end over again. The door's tracery and the
// ironwork on the tower are only hinted at.

const WHITE = 0xa4a4a4;
const PALE = 0xb6b6b6;
const SHADE = 0x868686;
const GREY = 0x4c4c4c;
const DARK = 0x3e3e3e;
const TRIM = 0x5e5e5e;
const IRON = 0x545454;

const DOWN = -0.8;
const PLINTH = 2.9;

const ROWS: Span[] = [
  [3.8, 6.35],
  [8, 10.4],
  [11.9, 14.2],
  [15.7, 17.9],
  [19.4, 21.65],
  [23.45, 25.45],
];

/** The lines of moulding between the floors, and the parapet's top. */
const LINES = [7, 10.85, 14.6, 18.45, 22.35];
const TOP = 27.55;

/** A moulding that casts a line of shade, `v` m out from `back`. */
const line = (wall: Elevation, u: Span, y: number, v = 0.22, back = 0) =>
  wall.moulding(
    u,
    [
      [back, y - 0.14],
      [back + v, y],
      [back + v, y + 0.1],
      [back, y + 0.2],
    ],
    false
  );

/** Steel windows, a tall row between two of small panes. */
const steel = (
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  v: number,
  across: number
) =>
  wall.glaze(glass, hole, {
    v,
    across,
    rise: (hole.y[1] - hole.y[0]) / 3,
    lit: 0.45,
  });

/** A plain bay: one broad window to a floor, and maybe words under some. */
function plain(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  window: Span,
  words: Record<number, string> = {}
) {
  const { b } = wall;
  const holes = ROWS.map((y): Opening => ({ u: window, y }));
  const across = Math.round((window[1] - window[0]) / 0.68);

  b.use(WHITE);
  wall.skin([l, r], [PLINTH, TOP], 0.16, holes, 0.02);

  for (const [i, hole] of holes.entries()) {
    steel(wall, glass, hole, 0.07, across);
    b.use(PALE);
    bar(
      wall,
      [window[0] - 0.12, window[1] + 0.12],
      [hole.y[0] - 0.13, hole.y[0]],
      0.28,
      0.16
    );

    const word = words[i];

    if (word)
      wall.letters(
        word,
        [(window[0] + window[1]) / 2, hole.y[0] - 0.66, 0.16],
        0.42,
        { weight: 0.18, depth: 0.06, flat: true }
      );
    else if (i)
      wall.row(window, [hole.y[0] - 0.62, hole.y[0] - 0.13], 0.2, 1.02, 0.08);
  }

  for (const y of LINES) line(wall, [l, r], y, 0.24, 0.16);

  // Sunk panels along the parapet, between two mouldings.
  line(wall, [l, r], 26, 0.3, 0.16);
  line(wall, [l, r], TOP - 0.2, 0.24, 0.16);
  b.use(SHADE);
  wall.row([l + 0.3, r - 0.3], [26.4, 27.05], 0.17, 0.95, 0.72);
}

/** Three walls that stand out from one: a bay window's side, front and side. */
function canted(
  wall: Elevation,
  [l, r]: Span,
  [near, far]: Span,
  cant: number
) {
  const stations: Span[] = [
    [l, near],
    [l + cant, far],
    [r - cant, far],
    [r, near],
  ];

  return stations
    .slice(1)
    .map(
      ([u, v], i) =>
        new Elevation(
          wall.b,
          wall.place(stations[i][0], stations[i][1]),
          wall.place(u, v)
        )
    );
}

/** One floor of a bay window, on a sill, with a roof like a shelf. */
function bow(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  [sill, top]: Span,
  back: number
) {
  const { b } = wall;
  const [near, far] = [back + 0.03, back + 0.5];

  for (const [i, side] of canted(wall, u, [near, far], 0.72).entries()) {
    const whole: Span = [0, side.length];

    const hole: Opening = {
      u: [0.07, side.length - 0.07],
      y: [sill, top],
    };

    b.use(WHITE);
    side.skin(whole, [sill - 0.72, top + 0.24], 0, [hole], -0.1);
    steel(
      side,
      glass,
      hole,
      -0.06,
      i === 1 ? Math.round(side.length / 0.75) : 1
    );
    b.use(PALE);
    bar(side, [-0.05, side.length + 0.05], [sill - 0.12, sill], 0.1);
    side.moulding(
      [-0.09, side.length + 0.09],
      [
        [0, top + 0.22],
        [0.16, top + 0.22],
        [0.16, top + 0.42],
      ],
      false
    );
    b.use(SHADE);

    if (i === 1) side.row(whole, [sill - 0.66, sill - 0.14], 0.02, 1.02, 0.06);
  }

  // Its top and its underside.
  b.use(PALE);

  for (const [y, up] of [
    [sill - 0.72, -1],
    [top + 0.42, 1],
  ])
    wall.face(
      [
        [u[0], y, near],
        [u[0] + 0.72, y, far + 0.1],
        [u[1] - 0.72, y, far + 0.1],
        [u[1], y, near],
      ],
      [0, up, 0]
    );
}

/** A bay that stands forward, with bay windows under an arch and a gable. */
function gabled(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  window: Span
) {
  const { b } = wall;
  const out = 0.82;
  const front = out + 0.05;
  const c = (window[0] + window[1]) / 2;
  const half = (window[1] - window[0]) / 2;

  for (const y of ROWS.slice(1, 5)) bow(wall, glass, window, y, front);

  const low: Opening = { u: window, y: ROWS[0] };

  const arch: Opening = {
    u: around(c, half - 0.25),
    y: [23.5, 25.75],
    rise: 0.75,
  };

  b.use(WHITE);
  wall.skin([l, r], [PLINTH, 23], front, [low], front - 0.03);
  wall.skin([l, r], [23, 26.85], front + 0.12, [arch], front - 0.03);
  ends(wall, [l, r], [PLINTH, 26.85], front + 0.06, 0);
  steel(wall, glass, low, front + 0.02, 5);
  arched(wall, glass, arch, front + 0.03, WHITE, {
    across: 5,
    rise: 0.8,
    lit: 0.5,
  });
  b.use(PALE);
  wall.band(head(arch), 0.2, front + 0.26, front);

  for (const y of LINES)
    for (const u of [
      [l, window[0]],
      [window[1], r],
    ] satisfies Span[])
      line(wall, u, y, 0.2, front);

  line(wall, [l, r], 22.75, 0.3, front);

  // The gable and its blank roundel, between two stumps of pier.
  b.use(WHITE);
  wall.shape(
    [
      [c - 1.65, 26.8],
      [c + 1.65, 26.8],
      [c, 29.75],
    ],
    front + 0.1,
    front - 0.75
  );
  b.use(PALE);
  wall.band(
    [
      [c - 1.72, 26.75],
      [c, 29.8],
      [c + 1.72, 26.75],
    ],
    0.16,
    front + 0.24,
    front - 0.75
  );
  b.use(SHADE);
  wall.disc(c, 27.75, 0.52, front + 0.12, { sides: 12 });

  for (const u of [l + 0.42, r - 0.42]) {
    b.use(WHITE);
    wall.block(around(u, 0.42), [26.8, 27.95], front + 0.12, 0.2);
    b.use(PALE);
    wall.block(around(u, 0.5), [27.95, 28.15], front + 0.2, 0.12);
  }
}

/** The grey plinth, with grilles to the basement. */
function plinth(wall: Elevation, [l, r]: Span, v: number) {
  const { b } = wall;

  b.use(GREY);
  wall.block([l, r], [DOWN, PLINTH - 0.2], v);
  wall.block([l, r], [PLINTH - 0.25, PLINTH + 0.05], v + 0.1, v - 0.4);
  b.use(DARK);

  for (const u of lights([l + 0.8, r - 0.8], 2, 0.9))
    patch(wall, u, [0.75, 1.85], v + 0.01);
}

/** Round shafts side by side beside the tower, ringed at each floor. */
function shafts(wall: Elevation, at: number) {
  const { b } = wall;

  b.use(PALE);

  for (const off of [-0.3, 0, 0.3])
    post(wall, [at + off, 0.2], [PLINTH, 22.5], 0.13, [-1, -0.4, 0.4, 1]);

  for (const y of [...LINES, 22.6])
    wall.block(around(at, 0.52), [y - 0.1, y + 0.1], 0.46, 0.1);

  b.use(WHITE);
  wall.block(around(at, 0.42), [23, TOP + 0.45], 0.42, -0.2);
  b.use(PALE);
  wall.block(around(at, 0.52), [TOP + 0.45, TOP + 0.62], 0.52, -0.3);
  wall.block(around(at, 0.5), [25.95, 26.2], 0.5, 0.1);
}

/** The top of one of the tower's sides: turrets, small holes and a cornice. */
function crown(wall: Elevation, whole = true) {
  const { b, length } = wall;

  b.use(WHITE);

  for (const u of [
    [0, 1.1],
    [length - 1.1, length],
  ] satisfies Span[]) {
    wall.moulding(u, [
      [0, 28.35],
      [0.12, 28.4],
      [0.46, 29.05],
      [0.46, 29.3],
      [0.3, 29.4],
      [0.3, 32.1],
      [0, 32.1],
    ]);
    b.use(GREY);

    for (const y of [30.05, 31.25])
      patch(wall, [u[0] + 0.36, u[0] + 0.72], [y, y + 0.55], 0.31);

    b.use(WHITE);
  }

  b.use(PALE);
  wall.moulding(
    [-0.46, length + 0.46],
    [
      [0, 32],
      [0.3, 32.15],
      [0.46, 32.45],
      [0.46, 32.72],
      [-0.3, 32.8],
    ]
  );
  b.use(GREY);
  wall.row([1.35, length - 1.35], [31.2, 31.72], 0.04, 0.56, 0.24);

  if (!whole) return;

  // Ironwork along the cornice: a rail, and scrolls at the corners.
  b.use(IRON);
  bar(wall, [0.9, length - 0.9], [33.2, 33.26], 0.2, 0.15);
  wall.row([0.9, length - 0.9], [32.8, 33.2], 0.18, 0.6, 0.05);

  for (const u of [0.25, length - 0.25])
    wall.band(
      Array.from({ length: 8 }, (_, i): Span => {
        const angle = Math.PI * 1.5 - (i * Math.PI) / 3.5;

        return [u + Math.cos(angle) * 0.42, 33.3 + Math.sin(angle) * 0.42];
      }),
      0.08,
      0.2,
      0.12,
      false
    );
}

/** The tower's front, over the door's canopy. */
function tower(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const c = length / 2;
  const window = around(c, 1.95);

  const arch: Opening = {
    u: around(c, 1.6),
    y: [23.35, 27.35],
    rise: 1.3,
  };

  const low: Opening = { u: around(c, 1.75), y: [8.1, 10.75] };

  b.use(WHITE);
  wall.skin([0, length], [6, 32.4], 0.12, [arch, low], 0.02);
  ends(wall, [0, length], [6, 32.4], 0.12);
  steel(wall, glass, low, 0.06, 5);
  arched(wall, glass, arch, 0.05, SHADE, { across: 6, rise: 0.95, lit: 0.6 });

  for (const y of ROWS.slice(2, 5)) bow(wall, glass, window, y, 0.12);

  // A deep hood over the arch, a sill like a shelf, and the blank roundel.
  b.use(PALE);
  wall.band(head(arch), 0.18, 0.3, 0.05);

  const hood: Opening = {
    u: around(c, 2),
    y: [25.3, 27.85],
    rise: 1.55,
  };

  wall.band(head(hood), 0.2, 0.42, 0.1);
  wall.moulding(around(c, 2.3), [
    [0.1, 22.75],
    [0.5, 22.95],
    [0.55, 23.15],
    [0.1, 23.32],
  ]);
  wall.disc(c, 29.55, 0.86, 0.16, { sides: 18, back: 0.1 });
  b.use(WHITE);
  wall.disc(c, 29.55, 0.76, 0.17, { sides: 18 });

  // A round shaft up each corner, ringed at each floor.
  b.use(PALE);

  for (const u of [0.24, length - 0.24]) {
    post(wall, [u, 0.16], [6, 28.4], 0.2);

    for (const y of LINES.slice(1)) {
      wall.block(around(u, 0.28), [y - 0.1, y + 0.1], 0.46, 0.1);
    }
  }

  for (const y of LINES.slice(1))
    for (const u of [
      [0.5, window[0]],
      [window[1], length - 0.5],
    ] satisfies Span[])
      line(wall, u, y, 0.14, 0.12);
}

/** A round-fronted canopy of quatrefoils, on carved corbels. */
function canopy(wall: Elevation) {
  const { b, length } = wall;
  const c = length / 2;
  const steps = 13;

  const line = (grow: number) =>
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = Math.PI * (i / steps - 0.5);

      return [
        c + Math.sin(angle) * (4.05 + grow),
        0.1 + Math.cos(angle) * (2.05 + grow),
      ];
    });

  const front = line(0);
  const lip = line(0.12);

  for (let i = 1; i < front.length; i++) {
    const face = new Elevation(
      b,
      wall.place(front[i - 1][0], front[i - 1][1]),
      wall.place(front[i][0], front[i][1])
    );

    const middle = face.length / 2;

    b.use(GREY);
    patch(face, [0, face.length], [6.35, 8.05], 0);
    b.use(PALE);

    // Each one's four leaves, as a cross with its corners cut.
    const reach = Math.min(0.32, middle * 0.72);

    patch(face, around(middle, reach), [7.24, 7.52], 0.02);
    patch(face, around(middle, reach * 0.45), [7.06, 7.7], 0.02);
  }

  for (const [low, high, shade] of [
    [6.35, 6.6, TRIM],
    [7.98, 8.18, TRIM],
  ]) {
    b.use(shade);

    for (let i = 1; i < lip.length; i++) {
      const [p, q] = [lip[i - 1], lip[i]];

      wall.face(
        [
          [p[0], low, p[1]],
          [q[0], low, q[1]],
          [q[0], high, q[1]],
          [p[0], high, p[1]],
        ],
        [p[0] + q[0] - 2 * c, 0, p[1] + q[1]]
      );
    }
  }

  for (const [y, up] of [
    [6.35, -1],
    [8.18, 1],
  ]) {
    b.use(up < 0 ? TRIM : GREY);
    wall.face(
      lip.map(([u, v]) => [u, y, v] as const),
      [0, up, 0]
    );
  }
}

/** The Gothic door: white tracery in a grey arch, shafts, and marble steps. */
function doorway(wall: Elevation) {
  const { b, length } = wall;
  const c = length / 2;

  const door: Opening = {
    u: around(c, 1.68),
    y: [0.95, 5.3],
    rise: 1.75,
    pointed: true,
  };

  b.use(GREY);
  wall.skin([0, length], [DOWN, 6.4], 0.5, [door], 0.05);
  ends(wall, [0, length], [DOWN, 6.4], 0.5);

  for (const [wide, v] of [
    [0.42, 0.58],
    [0.2, 0.68],
  ]) {
    b.use(wide > 0.3 ? DARK : TRIM);
    wall.band(head(door), wide, v, 0.45);
  }

  // White doors with ribs in them that branch into pointed heads.
  b.use(0xa8a8a8);
  sheet(
    wall,
    [[door.u[0], 0.95], [door.u[1], 0.95], ...head(door).reverse()],
    0.12
  );
  b.use(SHADE);

  const leaves = lights(door.u, 6, 0);

  for (const [i, u] of leaves.entries()) {
    if (i)
      patch(
        wall,
        around(u[0], i === 3 ? 0.05 : 0.025),
        [1.1, i === 3 ? 5.2 : 4.1],
        0.14
      );

    for (const y of [2.6, 3.9])
      rim(
        wall,
        head({
          u: [u[0] + 0.03, u[1] - 0.03],
          y: [y - 0.5, y],
          rise: 0.42,
          pointed: true,
        }),
        0.045,
        0.14
      );
  }

  for (const side of [-1, 1]) {
    b.use(0x7c7c7c);

    for (const off of [1.86, 2.1])
      post(wall, [c + side * off, 0.62], [0.95, 3.5], 0.1, [-1, -0.4, 0.4, 1]);

    b.use(TRIM);
    wall.block(around(c + side * 1.98, 0.28), [3.5, 3.72], 0.8, 0.5);
    wall.moulding(around(c + side * 2.75, 0.26), [
      [0.5, 4.5],
      [0.75, 5],
      [0.8, 5.2],
      [1.3, 6.1],
      [1.3, 6.4],
      [0.5, 6.4],
    ]);
  }

  b.use(0x8e8e8e);

  for (let i = 0; i < 5; i++)
    wall.block(
      around(c, 1.75 + i * 0.16),
      [i === 4 ? DOWN : 0.7 - i * 0.24, 0.95 - i * 0.24],
      0.75 + i * 0.32
    );

  // The lamp under the canopy.
  b.use(0x808080, 0xffffff);
  wall.face(
    [
      [c - 0.25, 6.33, 1.1],
      [c + 0.25, 6.33, 1.1],
      [c + 0.25, 6.33, 1.6],
      [c - 0.25, 6.33, 1.6],
    ],
    [0, -1, 0]
  );
}

/** The tapered top: a window like a dormer, a cap, ironwork and a pole. */
function lantern(wall: Elevation) {
  const { b, length } = wall;
  const c = length / 2;

  b.use(WHITE);
  wall.block(around(c, 0.72), [32.8, 34.4], -0.55, -2.4);
  b.use(PALE);
  wall.block(around(c, 0.86), [34.4, 34.6], -0.42, -2.6);
  b.use(DARK);
  patch(wall, around(c, 0.4), [32.95, 34.2], -0.53);

  const [x, , z] = [7.45, 0, 3.3];

  b.use(IRON);
  b.sides = 5;

  for (const dx of [-1.45, 1.45])
    for (const dz of [-1.45, 1.45])
      b.cylinder([x + dx, 39, z + dz], [x + dx, 40.5, z + dz], 0.05);

  for (const [from, to] of [
    [
      [-1.45, -1.45],
      [1.45, -1.45],
    ],
    [
      [1.45, -1.45],
      [1.45, 1.45],
    ],
    [
      [1.45, 1.45],
      [-1.45, 1.45],
    ],
    [
      [-1.45, 1.45],
      [-1.45, -1.45],
    ],
  ])
    for (const y of [39.35, 39.95])
      b.cylinder(
        [x + from[0], y, z + from[1]],
        [x + to[0], y, z + to[1]],
        0.035
      );

  b.use(0xb0b0b0);
  b.cylinder([x, 39, z], [x, 48, z], 0.06);
}

export const farmersInstitute: Civic = {
  id: "farmersInstitute",
  name: "Dominion Farmers’ Institute Building",
  osm: 260393634,
  site: [1748865.8, 5428443.2, 1.6],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Featherston Street, the tower on the corner, then Ballance Street.
    const featherston = new Elevation(b, [4.9, 16.69], [9.44, 6.52]);

    gabled(featherston, glass, [0, 5.55], [0.65, 4.9]);
    plain(featherston, glass, [5.55, 10.35], [6.4, 9.6], {
      4: "DOMINION",
      3: "FARMERS",
      2: "INSTITUTE",
    });
    shafts(featherston, 10.6);
    plinth(featherston, [0, 5.55], 1.02);
    plinth(featherston, [5.55, featherston.length], 0.32);

    const ballance = new Elevation(b, [8.44, -0.31], [-4.8, -20.64]);

    shafts(ballance, 0.45);
    plain(ballance, glass, [0.75, 4.28], [1.05, 3.95], { 4: "DOMINION" });
    gabled(ballance, glass, [4.28, 9.85], [4.95, 9.2]);
    plain(ballance, glass, [9.85, 13.5], [10.6, 13]);
    gabled(ballance, glass, [13.5, 19.06], [14.15, 18.4]);
    plain(ballance, glass, [19.06, ballance.length], [20.05, 23]);

    for (const [u, v] of [
      [[0, 4.28], 0.32],
      [[4.28, 9.85], 1.02],
      [[9.85, 13.5], 0.32],
      [[13.5, 19.06], 1.02],
      [[19.06, ballance.length], 0.32],
    ] satisfies [Span, number][])
      plinth(ballance, u, v);

    const corners = [
      [10.84, 6.52],
      [10.44, -0.13],
      [4.17, 0.17],
      [4.67, 6.82],
    ] satisfies Span[];

    const front = new Elevation(b, corners[0], corners[1]);

    tower(front, glass);
    canopy(front);
    doorway(front);
    crown(front);
    crown(new Elevation(b, corners[1], corners[2]));
    crown(new Elevation(b, corners[2], corners[3]), false);
    crown(new Elevation(b, corners[3], corners[0]));
    lantern(front);

    return { solid: b.build(), glass: glass.build() };
  },
};

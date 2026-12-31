import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { cleared, oblong, yard } from "./highSchoolParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Riley Centre of Wellington High School and what's grown on to it: the old
// hall, rendered, with wide pilasters and tall steel windows under a dark
// hipped roof; the white box of the music rooms, which stands out over dark
// glass; the library, a green fan of a roof round a small court; and the low
// white roofs that join them.
//
// Set out off the council's textured model of 2022, from above and square to
// every side, with Ballofstring's two photos of 2018 on Wikimedia Commons, of
// the drive and the white front. The aerial of 2025 shows the hall under a new
// roof, the flat top of its south wing carried back to its wall, and the timber
// stair on the east gone: it's made that way.
//
// Guessed: the glass round the court and under the white box, the library's
// walls behind its trees, and a plain panel for the door the old stair went up
// to. The school's crest and the big letters on the west end are left off.

const SITE = [1748637, 5426325.6, 37.9] as const;

const school = yard(SITE);

/** The hall's own axes: it stands a degree off the rest, round the site. */
const hall = axes(25.15);

/** Metres above the sea, as the city's own block has them. */
const up = (height: number) => height - SITE[2];

const RENDER = 0x9c9c9c;
const TRIM = 0xa6a6a6;
const WHITE = 0xb6b6b6;
const SLATE = 0x646464;
const SEAM = 0x5a5a5a;
const PALE = 0xa2a2a2;
const GREEN = 0x868686;
const FRAME = 0x8c8c8c;

/** Glass, some of it lit after dark. */
function pane(b: ModelBuilder, seed: number) {
  const chance = roll(seed * 13 + 5);
  const tone = [0x30, 0x34, 0x3c][Math.floor(roll(seed * 7 + 1) * 3)];
  const night = chance < 0.3 ? Math.round(210 * (0.25 + chance)) : 9;
  b.use(tone * 0x010101, night * 0x010101);
}

/** An old steel window of small panes. */
function steel(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  [columns, rows]: Span,
  seed: number
) {
  const { b } = wall;
  pane(b, seed);
  patch(wall, [l, r], [low, high], 0.02);
  b.use(FRAME);

  for (let i = 1; i < columns; i++)
    patch(wall, around(l + ((r - l) * i) / columns, 0.025), [low, high], 0.035);

  for (let i = 1; i < rows; i++)
    patch(wall, [l, r], around(low + ((high - low) * i) / rows, 0.025), 0.035);

  b.use(TRIM);
  wall.block([l - 0.12, r + 0.12], [low - 0.14, low], 0.12);
}

/** Glass in frames from one end to the other, with a rail across. */
function glazing(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  every: number,
  { v = 0.02, frame = WHITE, seed = 1 } = {}
) {
  const { b } = wall;
  const n = Math.max(1, Math.round((r - l) / every));

  for (let i = 0; i < n; i++) {
    pane(b, seed * 31 + i);
    patch(
      wall,
      [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n],
      [low, high],
      v
    );
  }

  b.use(frame);

  for (let i = 0; i <= n; i++)
    patch(wall, around(l + ((r - l) * i) / n, 0.045), [low, high], v + 0.02);

  patch(wall, [l, r], around(low + (high - low) * 0.68, 0.035), v + 0.025);
  patch(wall, [l, r], [low, low + 0.12], v + 0.025);
}

/** Every side of a line of corners, each from its left as seen from outside. */
const sides = (
  b: ModelBuilder,
  line: Place[],
  frame: Pick<typeof school, "side"> = school
) => line.slice(1).map((to, i) => frame.side(b, line[i], to));

// The old hall.

const HALL = { u: [-16.4, 17.6], v: [12.35, 35.3], eaves: 14.1 } as const;

/** Where its north corners are cut off. */
const CUT = 12.1;
const PILASTERS = [-9.9, -4.5, 0.9, 6.5, 11.55];

const RING: Place[] = [
  [HALL.u[0], HALL.v[0]],
  [HALL.u[0], HALL.v[1]],
  [CUT, HALL.v[1]],
  [HALL.u[1], 32.3],
  [HALL.u[1], 15.3],
  [CUT, HALL.v[0]],
];

function longSide(
  wall: Elevation,
  along: (u: number) => number,
  east: boolean
) {
  const { b, length } = wall;
  const { eaves } = HALL;

  b.use(RENDER);
  patch(wall, [0, length], [-3, eaves], 0);

  // A cornice, a course over the basement, and the basement in grey.
  b.use(TRIM);
  wall.moulding(
    [0, length],
    [
      [0.02, eaves - 0.95],
      [0.34, eaves - 0.8],
      [0.34, eaves - 0.2],
      [0.5, eaves],
    ],
    false
  );
  bar(wall, [0, length], [3.35, 3.6], 0.12);
  b.use(0x6e6e6e);
  patch(wall, [0, length], [1.2, 3.35], 0.02);

  for (const [i, u] of PILASTERS.entries()) {
    b.use(TRIM);
    wall.block(around(along(u), 0.5), [3.6, eaves - 0.9], 0.28, 0, "upright");

    // A pipe runs down beside each.
    b.use(0x828282);
    wall.block(
      around(along(u + 0.62), 0.06),
      [1, eaves - 0.9],
      0.14,
      0,
      "upright"
    );

    if (!i) continue;

    const middle = (PILASTERS[i - 1] + u) / 2;
    const span = around(along(middle), 1.1);

    if (i < 4 || !east) {
      steel(wall, span, [9.2, 12.9], [4, 8], i * 3 + Number(east));
      steel(wall, span, [6.2, 7.5], [4, 3], i * 5 + Number(east));
    } else {
      steel(wall, span, [12, 12.9], [4, 2], 21);
      b.use(TRIM);
      patch(wall, around(along(9.1), 0.7), [8.05, 10.4], 0.03);
      steel(wall, span, [6.2, 7.5], [4, 3], 22);
    }
  }
}

/** The blank pale end to the north, and the two cut corners beside it. */
function northEnd(b: ModelBuilder) {
  const [east, north, west] = sides(b, RING.slice(2), hall);

  for (const [i, wall] of [east, west].entries()) {
    b.use(RENDER);
    patch(wall, [0, wall.length], [-3, HALL.eaves], 0);
    b.use(TRIM);
    bar(wall, [0, wall.length], [HALL.eaves - 0.3, HALL.eaves], 0.3);
    bar(wall, [0, wall.length], [4.1, 4.35], 0.12);
    steel(wall, around(wall.length / 2, 0.95), [12.1, 12.9], [4, 3], 31 + i);
  }

  steel(east, [0.6, east.length - 0.6], [2.4, 3.9], [5, 2], 33);
  b.use(0xa8a8a8);
  wallBox(north, [0, north.length], [-3, HALL.eaves + 1.2], 0.3);
  b.use(0x9c9c9c);

  for (let y = 2.4; y < HALL.eaves; y += 2.4)
    patch(north, [0, north.length], around(y, 0.02), 0.31);
}

/** A thick flat panel on a wall that's seen from above and behind too. */
function wallBox(wall: Elevation, span: Span, y: Span, v: number) {
  wall.block(span, y, v);
  wall.face(
    [
      [span[0], y[0], -0.05],
      [span[1], y[0], -0.05],
      [span[1], y[1], -0.05],
      [span[0], y[1], -0.05],
    ],
    [0, 0, -1]
  );
}

function hallRoof(b: ModelBuilder) {
  const { at, side, deck } = hall;
  const { eaves } = HALL;
  const inside = at(0, 24, -20);

  const [s, n, w, e] = [-11.3, 12, 17.9, 29.5];
  const top = (u: number, v: number) => at(u, v, 16.7);
  const low = (u: number, v: number) => at(u, v, eaves);
  const o = 0.45;
  const [south, north] = [HALL.u[0] - o, HALL.u[1] + 0.2];
  const [west, east] = [HALL.v[0] - o, HALL.v[1] + o];

  b.use(SLATE);
  b.quad(inside, low(south, west), low(south, east), top(s, e), top(s, w));
  b.quad(inside, low(south, east), low(CUT, east), top(n, e), top(s, e));
  b.triangle(inside, low(CUT, east), low(north, 32.5), top(n, e));
  b.quad(inside, low(north, 32.5), low(north, 15.1), top(n, w), top(n, e));
  b.triangle(inside, low(north, 15.1), low(CUT, west), top(n, w));
  b.quad(inside, low(CUT, west), low(south, west), top(s, w), top(n, w));

  // Its flat top, with an edge that stands up all round.
  for (const line of oblong([s, n], [w, e])) {
    const wall = side(b, ...line);
    b.use(0x5e5e5e);
    bar(wall, [-0.1, wall.length + 0.1], [16.65, 16.95], 0.08, 0);
  }

  b.use(0x5a5a5a);
  deck(b, [s - 0.05, n + 0.05], [w - 0.05, e + 0.05], 16.95);

  // Seams down the long sides.
  b.use(SEAM);

  for (let u = s + 1.2; u < n; u += 1.2)
    for (const [foot, head] of [
      [west, w],
      [east, e],
    ])
      b.quad(
        inside,
        at(u, foot, eaves + 0.03),
        at(u + 0.07, foot, eaves + 0.03),
        at(u + 0.07, head, 16.73),
        at(u, head, 16.73)
      );
}

/** The lower wing across the hall's south end, the front of the old school. */
function southWing(b: ModelBuilder) {
  const { at, side, deck } = hall;
  const [south, north] = [-26.7, HALL.u[0]];
  const [west, east] = [13, 35.2];
  const eaves = 10.2;

  const [front, right, left] = [
    side(b, [south, west], [south, east]),
    side(b, [south, east], [north, east]),
    side(b, [north, west], [south, west]),
  ];

  for (const wall of [front, right, left]) {
    const { length } = wall;
    b.use(RENDER);
    patch(wall, [0, length], [-2, eaves], 0);
    b.use(TRIM);
    bar(wall, [0, length], [eaves - 0.55, eaves - 0.3], 0.1);
    b.use(0x6e6e6e);
    patch(wall, [0, length], [-2, wall === front ? 0.9 : 3.3], 0.02);

    // The rafters' ends, under the eaves.
    b.use(0x8a8a8a);
    wall.row(
      [0.3, length - 0.3],
      [eaves - 0.28, eaves - 0.05],
      0.4,
      0.9,
      0.1,
      0
    );
  }

  const u = (v: number) => v - west;

  for (const [i, v] of [20.1, 22.8, 25.5, 28.15].entries()) {
    steel(front, around(u(v), 0.8), [5.4, 9.5], [4, 9], 41 + i);
    steel(front, around(u(v), 0.75), [1.9, 3.65], [3, 3], 47 + i);
  }

  for (const [i, v] of [16.25, 32].entries()) {
    steel(front, around(u(v), 0.8), [7.85, 9.6], [2, 3], 52 + i);
    steel(front, around(u(v), 0.8), [5.35, 6.7], [2, 2], 55 + i);
  }

  b.use(0x7c7c7c);

  for (const v of [18.4, 24.1, 29.4])
    front.block(around(u(v), 0.06), [0.5, eaves - 0.5], 0.14, 0, "upright");

  // The roof, pale and flat along its ridge.
  const inside = at(-21, 24, -20);
  const o = 0.5;
  const ridge = 12.85;
  const [s, n, w, e] = [-22.2, -20.4, 17.9, 30.3];
  const low = (p: number, q: number) => at(p, q, eaves);
  const top = (p: number, q: number) => at(p, q, ridge);
  b.use(SLATE);
  b.quad(
    inside,
    low(south - o, west - o),
    low(south - o, east + o),
    top(s, e),
    top(s, w)
  );
  b.quad(
    inside,
    low(south - o, east + o),
    low(north, east + o),
    top(n, e),
    top(s, e)
  );
  b.quad(
    inside,
    low(north, west - o),
    low(south - o, west - o),
    top(s, w),
    top(n, w)
  );
  b.quad(
    inside,
    low(north, east + o),
    low(north, west - o),
    top(n, w),
    top(n, e)
  );

  // Its flat top goes right back to the hall's wall.
  b.use(0x707070);
  deck(b, [s - 0.1, north], [w - 0.1, e + 0.1], ridge + 0.05);
  b.use(0x606060);

  for (const [from, to] of [
    [
      [north, w - 0.05],
      [n, w - 0.05],
    ],
    [
      [n, e + 0.05],
      [north, e + 0.05],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, from, to);
    patch(wall, [0, wall.length], [eaves, ridge + 0.05], 0);
  }

  for (const v of [16.4, 31.3])
    for (const p of [-18.4, -21]) {
      b.use(0x9a9a9a);
      hall.block(b, around(p, 0.16), around(v, 0.16), [11, 12.35]);
    }

  // Steel shelters stand against its foot.
  for (const [p, q] of [
    [13.2, 18.9],
    [29.2, 34.6],
  ]) {
    b.use(0xa8a8a8);

    for (const v of [p, (p + q) / 2, q])
      hall.block(b, around(south - 3.2, 0.05), around(v, 0.05), [-0.5, 4.3]);

    const face = side(b, [south - 3.2, p], [south - 3.2, q]);

    for (const y of [1.1, 2.1, 3.1, 4.2])
      bar(face, [0, q - p], [y, y + 0.09], 0.03, -0.05);

    for (let v = p; v < q + 0.1; v += (q - p) / 4)
      b.slab(
        [
          at(south - 3.3, v, 4.3),
          at(south, v, 4.8),
          at(south, v, 4.9),
          at(south - 3.3, v, 4.4),
        ],
        offset(0.07)
      );

    b.use(0x4c4c4c);
    b.quad(
      at(south - 1.6, p + 2, -5),
      at(south - 3.4, p - 0.1, 4.42),
      at(south - 3.4, q + 0.1, 4.42),
      at(south, q + 0.1, 4.92),
      at(south, p - 0.1, 4.92)
    );
  }
}

/** A step to the right in the hall's axes, for a slab's thickness. */
const offset = (thick: number): Vec => {
  const [x, z] = hall.place(0, thick);

  return [x, 0, z];
};

function oldHall(b: ModelBuilder) {
  const [front, east] = sides(b, RING.slice(0, 3), hall);
  const west = hall.side(b, RING[5], RING[0]);

  b.use(RENDER);
  patch(front, [0, front.length], [9, HALL.eaves], 0);
  b.use(TRIM);
  bar(front, [0, front.length], [HALL.eaves - 0.3, HALL.eaves], 0.4);
  longSide(east, (u) => u - HALL.u[0], true);
  longSide(west, (u) => CUT - u, false);
  northEnd(b);
  hallRoof(b);
  southWing(b);

  // A shallow stair bay on the east, its top sloped.
  b.use(RENDER);
  east.moulding(
    [0.7, 4.7],
    [
      [0.95, -2],
      [0.95, 8.9],
      [0, 10.3],
    ]
  );
  b.use(TRIM);
  bar(east, [0.7, 4.7], [6.4, 6.6], 1.02, 0.9);
}

// The white box, and the low roofs from there to the hall and the library.

const BOX = { floor: up(41.5), top: up(48.3) };
const FOOT = -3;

const WALLS: Place[] = [
  [-11.3, 41.7],
  [-25.4, 41.7],
  [-25.4, 65.9],
  [-13, 65.9],
  [-13, 63.6],
  [-5.1, 63.6],
  [-5.1, 52.6],
  [-6.6, 52.6],
  [-6.6, 49],
  [-11.3, 49],
  [-11.3, 41.7],
];

function whiteBox(b: ModelBuilder) {
  const { deck, side } = school;
  const { floor, top } = BOX;
  const walls = sides(b, WALLS);

  walls.forEach((wall, i) => {
    const { length } = wall;
    b.use(WHITE);
    patch(wall, [0, length], [i < 2 ? floor : FOOT, top], 0);
    bar(wall, [0, length], [top - 0.18, top], 0.05, -0.3);
    b.use(0x9a9a9a);
    patch(wall, [0, length], around(up(45.7), 0.025), 0.012);
  });

  b.use(0xaeaeae);
  deck(b, [-25.35, -13], [41.75, 65.85], top - 0.15);
  deck(b, [-13, -11.3], [41.75, 63.55], top - 0.15);
  deck(b, [-11.3, -6.6], [49, 63.55], top - 0.15);
  deck(b, [-6.6, -5.1], [52.6, 63.55], top - 0.15);

  // Its small windows, in twos and fours.
  const [west, south] = walls;

  const small: [Elevation, number][] = [
    ...[5.65, 6.8, 17.65, 18.8, 20.1, 21.15].map((u): [Elevation, number] => [
      south,
      u,
    ]),
    ...[0.95, 2, 9.85, 11].map((u): [Elevation, number] => [west, u]),
  ];

  small.forEach(([wall, u], i) => {
    b.use(0x5a5a5a);
    patch(wall, around(u, 0.38), [up(43.52), up(44.33)], 0.015);
    pane(b, 61 + i);
    patch(wall, around(u, 0.31), [up(43.6), up(44.25)], 0.03);
  });

  b.use(0x6a6a6a);
  south.letters("Wellington High School", [8.05, up(42.62), 0.02], 0.62, {
    weight: 0.14,
    depth: 0.04,
    flat: true,
  });
  south.letters(
    "Te Kura Tuarua o Taraika ki Pukeahu",
    [7.35, up(42.08), 0.02],
    0.36,
    { weight: 0.13, depth: 0.03, flat: true }
  );

  // Set back under it, dark glass between dark piers.
  b.use(0x7a7a7a);
  deck(b, [-25.4, -11.3], [41.7, 43.2], floor, false);
  deck(b, [-25.4, -23.8], [43.2, 65.9], floor, false);

  for (const [wall, from] of [
    [side(b, [-11.3, 43.1], [-23.9, 43.1]), 0.4],
    [side(b, [-23.9, 43.1], [-23.9, 65.9]), 0.4],
  ] satisfies [Elevation, number][]) {
    const { length } = wall;
    b.use(0x4a4a4a);
    patch(wall, [0, length], [FOOT, floor], 0);
    glazing(wall, [from, length - 0.5], [up(38.5), floor - 0.35], 1.7, {
      frame: 0x9c9c9c,
      seed: Math.round(length),
    });
    b.use(0x484848);

    for (let u = 5.4; u < length - 1; u += 5.4)
      wall.block(around(u, 0.2), [FOOT, floor], 0.2, 0, "upright");
  }

  b.use(0x484848);

  for (const [u, v] of [
    [-25.2, 41.9],
    [-25.2, 49.7],
    [-25.2, 57.6],
    [-25.2, 65.6],
    [-18.3, 41.9],
  ])
    school.block(b, around(u, 0.11), around(v, 0.11), [FOOT, floor]);

  // A slanted wall closes the corner towards the library.
  const slant = side(b, [-7, 49], [-8.6, 41.7]);
  b.use(WHITE);
  patch(slant, [0, slant.length], [FOOT, up(47)], 0);
  bar(slant, [0, slant.length], [up(46.85), up(47)], 0.04, -0.3);
  const end = side(b, [-8.6, 41.7], [-11.3, 41.7]);
  patch(end, [0, 2.7], [FOOT, up(47)], 0);
  glazing(slant, [0.3, 1.9], [up(43.4), up(44.9)], 0.8, { seed: 71 });
  b.use(0xaeaeae);
  sheet(
    b,
    [
      [-7, 49],
      [-8.6, 41.7],
      [-11.3, 41.7],
      [-11.3, 49],
    ].map(([u, v]) => school.at(u, v, up(46.85)))
  );
}

const LOW = up(43.15);

function lowRoofs(b: ModelBuilder) {
  const { at, side, deck, block } = school;

  const pieces: Place[][] = [
    [
      [1.8, 36.9],
      [1.7, 40.9],
      [-2.8, 46],
      [4.4, 46],
      [4.4, 36.9],
    ],
    [
      [-2.8, 46],
      [-1.4, 51.5],
      [4.4, 51.5],
      [4.4, 46],
    ],
    [
      [-1.4, 51.5],
      [-5.2, 52.6],
      [-5.2, 69.6],
      [4.4, 69.6],
      [4.4, 51.5],
    ],
    [
      [-13, 63.6],
      [-13, 69.6],
      [-5.2, 69.6],
      [-5.2, 63.6],
    ],
    [
      [-25.2, 65.9],
      [-25.2, 69.8],
      [-13, 69.7],
      [-13, 65.9],
    ],
  ];

  b.use(0xaeaeae);

  for (const piece of pieces)
    sheet(
      b,
      piece.map(([u, v]) => at(u, v, LOW))
    );

  // The glass round the front court, under a white edge.
  const court = sides(b, [
    [4.4, 36.9],
    [1.8, 36.9],
    [1.7, 40.9],
    [-2.8, 46],
    [-1.4, 51.5],
    [-5.2, 52.6],
  ]);

  court.forEach((wall, i) => {
    const { length } = wall;
    b.use(WHITE);
    patch(wall, [0, length], [-5, LOW], -0.02);
    bar(wall, [0, length], [LOW - 0.6, LOW + 0.12], 0.25, -0.2);

    if (i && i !== 3)
      glazing(wall, [0.3, length - 0.3], [-0.6, LOW - 0.7], 1.3, {
        seed: 81 + i,
        frame: 0x6a6a6a,
      });
  });

  // The end of the gap to the hall: a pale wall and doors, a screen behind it.
  const gap = side(b, [-25.2, 65.9], [-25.2, 70]);
  b.use(WHITE);
  patch(gap, [0, gap.length], [-2, up(44.2)], 0);
  bar(gap, [0, gap.length], [up(44), up(44.2)], 0.05, -0.25);
  b.use(0x7e7e7e);
  patch(gap, [0.25, gap.length - 0.35], [0, up(42.9)], 0.02);
  b.use(0x9a9a9a);
  patch(gap, around(gap.length / 2, 0.03), [0, up(42.9)], 0.03);
  b.use(PALE);
  block(b, [-15.2, -15.05], [65.95, 69.5], [LOW, up(46)]);

  for (const [i, u] of [-12, -9.4, -7.2].entries()) {
    b.use([0x8e8e8e, 0x9a9a9a, 0x868686][i]);
    block(b, around(u, 0.75), [66.2, 67.9], [LOW, LOW + 1.1 + i * 0.25]);
  }

  // Three skylights in a slope, right across.
  const ridge: [Vec, Vec] = [at(4.05, 62.8, up(46)), at(-4.8, 57.6, up(46))];

  const foot: [Vec, Vec] = [
    at(3.95, 59.95, LOW + 0.5),
    at(-4.95, 54.25, LOW + 0.5),
  ];

  const under = at(0, 58.5, -30);

  const on = (s: number, t: number, lift: number): Vec => {
    const [p, q] = [0, 1, 2].reduce<[number[], number[]]>(
      ([low, high], k) => [
        [...low, foot[0][k] + (foot[1][k] - foot[0][k]) * s],
        [...high, ridge[0][k] + (ridge[1][k] - ridge[0][k]) * s],
      ],
      [[], []]
    );

    return [
      p[0] + (q[0] - p[0]) * t,
      p[1] + (q[1] - p[1]) * t + lift,
      p[2] + (q[2] - p[2]) * t,
    ];
  };

  b.use(0x5a5a5a);
  b.quad(under, on(0, 0, 0), on(1, 0, 0), on(1, 1, 0), on(0, 1, 0));
  b.use(WHITE);
  const back = side(b, [-4.8, 57.6], [4.05, 62.8]);
  patch(back, [0, back.length], [LOW, up(46)], 0);

  for (const [line, [low, high]] of [
    [
      [
        [4.05, 62.8],
        [3.95, 59.95],
      ],
      [up(46), LOW + 0.5],
    ],
    [
      [
        [-4.95, 54.25],
        [-4.8, 57.6],
      ],
      [LOW + 0.5, up(46)],
    ],
  ] satisfies [[Place, Place], Span][]) {
    const wall = side(b, ...line);
    wall.face(
      [
        [0, LOW, 0],
        [wall.length, LOW, 0],
        [wall.length, high, 0],
        [0, low, 0],
      ],
      [0, 0, 1]
    );
  }

  const front = side(b, [3.95, 59.95], [-4.95, 54.25]);
  patch(front, [0, front.length], [LOW, LOW + 0.5], 0);

  for (const s of [0.2, 0.44, 0.68]) {
    b.use(0xa0a0a0);
    b.quad(
      under,
      on(s, 0.2, 0.05),
      on(s + 0.17, 0.2, 0.05),
      on(s + 0.17, 0.8, 0.05),
      on(s, 0.8, 0.05)
    );
    b.use(0x4c4c4c, 0x1c1c1c);
    b.quad(
      under,
      on(s + 0.025, 0.27, 0.08),
      on(s + 0.145, 0.27, 0.08),
      on(s + 0.145, 0.73, 0.08),
      on(s + 0.025, 0.73, 0.08)
    );
  }

  b.use(0x8a8a8a);
  block(b, [-2.6, 1], [62.2, 66], [LOW, up(47.1)]);
  b.use(0x626262);
  block(b, [-2.75, 1.15], [62.05, 66.15], [up(47.1), up(47.4)]);

  // The white stair tower against the hall, a small window to each floor.
  const tower = oblong([10.4, 17.7], [66.4, 69.6]);
  const roof = up(49.6);

  tower.forEach((line, k) => {
    const wall = side(b, ...line);
    b.use(WHITE);
    patch(wall, [0, wall.length], [FOOT - 1, roof], 0);
    bar(wall, [0, wall.length], [roof - 0.15, roof], 0.04, -0.25);

    if (k === 2)
      for (const [i, y] of [3.5, 6.95, 9.5].entries()) {
        b.use(0x6a6a6a);
        patch(wall, [0.75, 1.95], [y - 0.08, y + 1.03], 0.015);
        pane(b, 91 + i);
        patch(wall, [0.83, 1.87], [y, y + 0.95], 0.03);
      }
  });

  b.use(0xaeaeae);
  deck(b, [10.4, 17.7], [66.4, 69.6], roof - 0.12);
}

// The library.

const EDGE: Place[] = [
  [36.5, 51.4],
  [30.6, 43.6],
  [23, 37.7],
  [20.9, 41],
  [12.8, 37.8],
  [4.4, 36.6],
];

const INNER: Place[] = [
  [24.1, 58.3],
  [19.5, 55],
  [14.1, 53.5],
  [8.9, 53.5],
];

const COURT: Place[] = [
  [8.3, 57],
  [11.3, 58.2],
  [14.1, 60.2],
  [16.3, 63],
];

const [EAVES, HEAD] = [up(42), up(43.5)];

function library(b: ModelBuilder) {
  const { at, side, block } = school;
  const inside = at(14, 48, -40);
  const low = ([u, v]: Place, lift = 0) => at(u, v, EAVES + lift);
  const high = ([u, v]: Place, lift = 0) => at(u, v, HEAD + lift);
  const tail = up(44.6);

  b.use(GREEN);
  b.quad(inside, low(EDGE[0]), low(EDGE[1]), high(INNER[1]), high(INNER[0]));
  b.polygon(inside, [
    high(INNER[1]),
    low(EDGE[1]),
    low(EDGE[2]),
    low(EDGE[3]),
    high(INNER[2]),
  ]);
  b.quad(inside, low(EDGE[3]), low(EDGE[4]), high(INNER[3]), high(INNER[2]));
  b.quad(
    inside,
    low(EDGE[4]),
    low(EDGE[5]),
    at(4.4, 53.5, up(43.7)),
    high(INNER[3])
  );
  b.use(0x929292);
  b.quad(
    inside,
    high(INNER[3]),
    at(4.4, 53.5, up(43.7)),
    at(4.4, 63.4, tail),
    at(6.4, 63.4, tail)
  );

  // Its hips, and the seams between, which run up the slope.
  b.use(0x767676);

  for (const [from, to] of [
    [EDGE[1], INNER[1]],
    [EDGE[3], INNER[2]],
    [EDGE[4], INNER[3]],
  ])
    b.quad(
      inside,
      low([from[0] - 0.09, from[1]], 0.04),
      low([from[0] + 0.09, from[1]], 0.04),
      high([to[0] + 0.09, to[1]], 0.04),
      high([to[0] - 0.09, to[1]], 0.04)
    );

  b.use(0x7e7e7e);

  for (const [[p, q], [r, s], n] of [
    [[EDGE[0], EDGE[1]], [INNER[0], INNER[1]], 9],
    [[EDGE[3], EDGE[4]], [INNER[2], INNER[3]], 8],
    [[EDGE[4], EDGE[5]], [INNER[3], [4.4, 53.5]], 7],
  ] satisfies [[Place, Place], [Place, Place], number][])
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const foot: Place = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const top: Place = [r[0] + (s[0] - r[0]) * t, r[1] + (s[1] - r[1]) * t];

      b.quad(
        inside,
        low([foot[0] - 0.025, foot[1]], 0.03),
        low([foot[0] + 0.025, foot[1]], 0.03),
        high([top[0] + 0.025, top[1]], 0.03),
        high([top[0] - 0.025, top[1]], 0.03)
      );
    }

  // The outer walls, under the eaves: white, with dark glass set back between.
  sides(b, EDGE).forEach((wall, i) => {
    const { length } = wall;
    b.use(0x7a7a7a);
    bar(wall, [0, length], [EAVES - 0.22, EAVES], 0.02, -0.5);

    if (i === 1) {
      b.use(0x808080);
      patch(wall, [0.2, length - 0.2], [-6, up(38.9)], -0.35);
      glazing(wall, [0.2, length - 0.2], [up(38.9), EAVES - 0.2], 1.5, {
        v: -0.45,
        frame: 0x585858,
        seed: 101,
      });

      return;
    }

    b.use(WHITE);
    patch(wall, [0.15, length - 0.15], [up(39.4), EAVES - 0.2], -0.35);
    b.use(0x7c7c7c);
    patch(wall, [0.15, length - 0.15], [-6, up(39.4)], i ? -0.38 : -1);

    if (!i) {
      b.use(0x8a8a8a);
      bar(wall, [0.15, length - 0.15], [up(39.38), up(39.4)], -0.35, -1);
    }

    for (const u of length < 5 ? [] : [length * 0.3, length * 0.64]) {
      b.use(0x6a6a6a);
      patch(wall, around(u, 0.72), [up(40.3), up(41.6)], -0.33);
      pane(b, 111 + Math.round(u * 7) + i);
      patch(wall, around(u, 0.64), [up(40.38), up(41.52)], -0.315);
    }
  });

  // The straight wall down its east side stands up past the roof.
  const long = side(b, [16.3, 63], [36.5, 51.4]);
  b.use(WHITE);
  wallBox(long, [0, long.length], [-6, up(43.7)], 0.02);
  bar(long, [0, long.length], [up(43.62), up(43.75)], 0.06, -0.2);

  for (const [i, u] of [7.5, 9.8, 12.1].entries()) {
    b.use(0x6a6a6a);
    patch(long, around(u, 0.36), [up(39.7), up(41.3)], 0.035);
    pane(b, 121 + i);
    patch(long, around(u, 0.28), [up(39.78), up(41.22)], 0.05);
  }

  b.use(0x8a8a8a);
  patch(long, [9.2, 10.6], [-3.5, up(38.4)], 0.035);

  // High windows over the flat pale roof round the court, and the glass below.
  for (const [i, wall] of sides(b, [...INNER].reverse()).entries()) {
    b.use(0x6a6a6a);
    patch(wall, [0, wall.length], [up(41.9), HEAD], -0.02);
    glazing(wall, [0.15, wall.length - 0.15], [up(42.35), HEAD - 0.2], 1.4, {
      frame: 0x7a7a7a,
      seed: 131 + i,
    });
  }

  b.use(0xaeaeae);
  sheet(
    b,
    [INNER[1], INNER[2], INNER[3], ...COURT, INNER[0]].map(([u, v]) =>
      at(u, v, up(41.9))
    )
  );

  sides(b, COURT).forEach((wall, i) => {
    b.use(WHITE);
    patch(wall, [0, wall.length], [-5, up(41.9)], -0.03);
    bar(wall, [0, wall.length], [up(41.4), up(41.95)], 0.2, -0.1);
    glazing(wall, [0.1, wall.length - 0.1], [-1.9, up(41.3)], 1.1, {
      frame: 0x6a6a6a,
      seed: 141 + i,
    });
  });

  // And the tall glass at its south, up to where the hall's corner comes in.
  const passage = side(b, [6.4, 63.4], COURT[0]);

  const porch = sides(b, [
    [10.4, 69.6],
    [10.4, 66.5],
    [6.4, 63.4],
  ]);

  glazing(passage, [0, passage.length], [-1.9, up(43.4)], 1.1, {
    frame: 0x6a6a6a,
    seed: 151,
  });
  b.use(GREEN);
  passage.shape(
    [
      [0, up(43.4)],
      [passage.length, up(43.4)],
      [passage.length, up(43.65)],
      [0, tail],
    ],
    0.05
  );

  for (const [i, wall] of porch.entries()) {
    glazing(wall, [0, wall.length], [-1.9, 1.6], 1.2, {
      frame: 0x6a6a6a,
      seed: 152 + i,
    });
    glazing(wall, [0, wall.length], [1.6, 6.9], 1.2, {
      frame: 0x6a6a6a,
      seed: 154 + i,
    });
    b.use(0x5e5e5e);
    bar(wall, [0, wall.length], [6.85, 7.05], 0.08, -0.2);
  }

  b.use(SLATE);
  sheet(
    b,
    [
      [4.4, 63.4],
      [4.4, 69.6],
      [10.4, 69.6],
      [10.4, 66.5],
      [6.4, 63.4],
    ].map(([u, v]) => at(u, v, 7))
  );

  // The white wall between here and the low roofs.
  b.use(WHITE);
  block(b, [4.25, 4.55], [36.75, 53.5], [LOW - 0.4, up(43.9)]);
  const step = side(b, [4.35, 53.5], [4.35, 69.6]);
  wallBox(step, [0, step.length], [LOW - 0.2, up(45)], 0.05);
}

// What stands round the hall.

function outside(b: ModelBuilder) {
  const { at, side, block } = school;
  const inside = at(19, 72, -20);

  // A dark lean-to round its north-west corner, and thin white canopies by it.
  const [e, t] = [1.8, 4.1];
  b.use(SLATE);
  b.quad(
    inside,
    at(17.6, 66.5, e),
    at(20.6, 66.5, e),
    at(22.9, 72.9, t),
    at(17.6, 69.6, t)
  );
  b.triangle(inside, at(20.6, 66.5, e), at(22.9, 68.1, e), at(22.9, 72.9, t));

  for (const wall of sides(b, [
    [22.8, 72.9],
    [22.8, 68.2],
    [20.5, 66.6],
    [17.6, 66.6],
  ])) {
    b.use(0x8e8e8e);
    patch(wall, [0, wall.length], [-4, e], 0);
    b.use(0x747474);
    patch(wall, [0, wall.length], [e - 0.18, e], 0.06);
  }

  const cheek = side(b, [22.8, 72.9], [22.8, 68.2]);
  b.use(0x8e8e8e);
  cheek.face(
    [
      [0, e, 0],
      [cheek.length, e, 0],
      [0, t, 0],
    ],
    [0, 0, 1]
  );

  b.use(WHITE);
  block(b, [22.8, 24.3], [80.6, 86], [up(41.78), up(42)]);
  b.use(0x9a9a9a);
  block(b, [24.3, 25.7], [83.8, 88], [up(39.55), up(39.8)]);
  b.use(0x8a8a8a);

  for (const v of [83.9, 87.9])
    block(b, [25.5, 25.62], around(v, 0.06), [-3, up(39.55)]);

  for (const v of [80.75, 85.85])
    block(b, [24.15, 24.27], around(v, 0.06), [-3, up(41.78)]);

  // On the east, a low platform where the old timber stair stood, and a canopy.
  b.use(0x8c8c8c);
  block(b, [4.4, 11], [92.1, 93.9], [-2, 0.75]);
  b.use(WHITE);
  block(b, [-10, -7.1], [92.3, 95], [up(39.55), up(39.8)]);
  b.use(0x8a8a8a);

  for (const u of [-9.9, -7.2])
    block(b, around(u, 0.05), [94.85, 94.95], [-2, up(39.55)]);
}

export const rileyCentre: Civic = {
  id: "riley-centre",
  name: "Riley Centre, Wellington High School",
  osm: 221801346,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [cleared(school, [-31, 37.4], [36.2, 98.3])],
  create: () => {
    const b = new ModelBuilder();
    oldHall(b);
    whiteBox(b);
    lowRoofs(b);
    library(b);
    outside(b);

    return { solid: b.build() };
  },
};

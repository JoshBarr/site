import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { curve, PaneBuilder, type Table } from "./shapes";
import type { Civic } from "./types";

// The Band Rotunda on Oriental Bay's beach: the half-round pavilion of 1936,
// with a restaurant and a terrace built on its top in the 1980s. It has been
// shut since 2021, and its rebuilding, begun again in 2026, isn't finished, so
// this is how it was last seen: the restaurant's awning and signs gone and its
// windows boarded up.
//
// The front is off Alixun's photo on Panoramax of February 2025 and Nick
// James's for RNZ of January 2024, its curve and bays off the council's aerial
// photos of 2025.
//
// The block has the terrace as solid down to the beach, and open where it
// stands in the water: `gone` leaves that out, and all under the restaurant is
// built again here.
//
// Guessed: the west half, which is drawn as the east's; and the four windows on
// the street side, which only the aerial photos show. Nothing's lit at night,
// as the building stands empty.

const WHITE = 0xc6c6c6;
const PANEL = 0xcecece;
const STAINED = 0xb6b6b6;
const SHADE = 0xa8a8a8;
const BOARDED = 0xd2d2d2;
const SLOT = 0x4e4e4e;
const DARK = 0x3c3c3c;
const LIP = 0x565656;
const CONCRETE = 0x868686;
const DECK = 0x8c8c8c;
const RAIL = 0x565656;
const POLE = 0x4a4a4a;
const GLOBE = 0x9c9c9c;

const BAYS = 25;

/** The middle its curves are measured from, and their radii by angle, m. */
const MIDDLE: Place = [1.4, 3];

const TERRACE: Table = [
  [0.257, 20.07],
  [0.347, 19.82],
  [0.603, 19.27],
  [0.774, 18.75],
  [0.935, 18.45],
  [1.33, 17.9],
  [1.587, 17.75],
  [1.927, 17.65],
  [2.467, 18.1],
  [2.767, 18.6],
  [3.009, 19.2],
  [3.257, 19.74],
  [3.377, 20.06],
];

const UPPER: Table = [
  [0.249, 17.85],
  [0.414, 17.44],
  [0.677, 16.77],
  [0.9, 16.4],
  [1.159, 16.22],
  [1.43, 16],
  [1.713, 15.84],
  [2.043, 15.84],
  [2.424, 16],
  [2.737, 16.5],
  [3.061, 17.1],
  [3.219, 17.44],
  [3.387, 17.68],
];

const terrace = curve(TERRACE);
const upper = curve(UPPER);

const spot = (angle: number, radius: number): Place => [
  MIDDLE[0] + Math.cos(angle) * radius,
  MIDDLE[1] - Math.sin(angle) * radius,
];

/** Where its bays meet: even steps along the terrace's edge, east to west. */
const ANGLES = (() => {
  const [from, to] = [0.257, 3.377];
  const n = 400;
  const run = [0];
  const at = (i: number) => from + ((to - from) * i) / n;

  for (let i = 1; i <= n; i++) {
    const [p, q] = [i - 1, i].map((k) => spot(at(k), terrace(at(k))));

    run.push(run[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }

  return Array.from({ length: BAYS + 1 }, (_, i) =>
    at(run.findIndex((length) => length >= (run[n] * i) / BAYS - 1e-6))
  );
})();

/** A line round it, `off` m out from the terrace's edge. */
const round = (off: number) => ANGLES.map((a) => spot(a, terrace(a) + off));

const above = (off: number) => ANGLES.map((a) => spot(a, upper(a) + off));

/** What's between two lines round it, each with its own height. */
function band(
  b: ModelBuilder,
  [p, y]: [Place[], number],
  [q, z]: [Place[], number],
  facing: "out" | "in" | "up" | "down"
) {
  for (let i = 1; i < p.length; i++) {
    const corners: Vec[] = [
      [p[i - 1][0], y, p[i - 1][1]],
      [p[i][0], y, p[i][1]],
      [q[i][0], z, q[i][1]],
      [q[i - 1][0], z, q[i - 1][1]],
    ];

    const middle = (y + z) / 2;

    const inside: Vec =
      facing === "up"
        ? [corners[0][0], middle - 9, corners[0][2]]
        : facing === "down"
          ? [corners[0][0], middle + 9, corners[0][2]]
          : facing === "out"
            ? [MIDDLE[0], middle, MIDDLE[1]]
            : [
                corners[0][0] * 3 - MIDDLE[0] * 2,
                middle,
                corners[0][2] * 3 - MIDDLE[1] * 2,
              ];

    b.quad(inside, corners[0], corners[1], corners[2], corners[3]);
  }
}

const strip = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

const EDGE: Span = [2.92, 4.2];
const FLOOR = 3.12;
const LEDGE = 1.55;

/** How far in from the terrace's edge the wall under it is. */
const UNDER = -2.35;

/** The sea wall it stands on, and the lip round it. */
function plinth(b: ModelBuilder) {
  const [wall, lip, foot] = [round(-1.7), round(-1.25), round(-1.75)];

  b.use(CONCRETE);
  band(b, [foot, -4.4], [foot, 0.45], "out");
  b.use(LIP);
  band(b, [foot, 0.45], [lip, 1.05], "out");
  band(b, [lip, 1.05], [lip, 1.4], "out");
  band(b, [lip, 1.4], [wall, 1.42], "up");
  b.use(WHITE);
  band(b, [wall, 1.42], [wall, LEDGE], "out");
  b.use(STAINED);
  band(b, [wall, LEDGE], [round(UNDER), LEDGE], "up");

  // Its two ends, back to what's left of the block.
  const ends: [Elevation, Span, Span][] = [];
  const east = new Elevation(b, [18.8, -0.7], foot[0]);
  const west = new Elevation(b, foot[BAYS], [-15.1, 7.7]);

  ends.push([east, [east.length, east.length + 0.5], [0, east.length - 0.6]]);
  ends.push([west, [-0.5, 0], [0.6, west.length]]);

  for (const [e, lipped, inner] of ends) {
    b.use(CONCRETE);
    strip(e, [0, e.length], [-4.4, 1.05], 0);
    b.use(LIP);
    strip(e, lipped, [1.05, 1.4], 0);
    e.face(
      [
        [e === east ? e.length : 0, 0.45, 0],
        [lipped[0], 1.05, 0],
        [lipped[1], 1.05, 0],
      ],
      [0, 0, 1]
    );
    b.use(WHITE);
    strip(e, [0, e.length], [1.05, LEDGE], 0);
    strip(e, inner, [LEDGE, EDGE[0]], 0);
  }

  // The back of it, seen down the steps from the street.
  b.use(SHADE);
  strip(
    new Elevation(b, [-15.1, 7.4], [18.7, -1.1]),
    [0, 34.8],
    [-4.4, EDGE[1]],
    0
  );
}

/** The windows under the terrace, and the brackets it rests on between them. */
function under(b: ModelBuilder, glass: PaneBuilder) {
  const wall = round(UNDER);

  b.use(SHADE);
  band(b, [wall, LEDGE], [wall, EDGE[0] + 0.05], "out");
  band(b, [wall, EDGE[0] + 0.05], [round(-0.1), EDGE[0]], "down");

  for (let i = 0; i < BAYS; i++) {
    const e = new Elevation(b, wall[i], wall[i + 1]);
    const [l, r] = [0.34, e.length - 0.34];
    const window: Opening = { u: [l, r], y: [1.72, 2.52] };

    // One's bricked up, near the east end.
    if (i === 1) {
      b.use(STAINED);
      strip(e, [l - 0.05, r + 0.05], [LEDGE, 2.62], 0.03);
      continue;
    }

    e.glaze(glass, window, { v: 0.07, across: 3, lit: 0 });
    b.use(WHITE);

    for (const [u, y] of [
      [
        [l - 0.08, r + 0.08],
        [2.52, 2.6],
      ],
      [
        [l - 0.08, r + 0.08],
        [1.62, 1.72],
      ],
      [
        [l - 0.08, l],
        [1.72, 2.52],
      ],
      [
        [r, r + 0.08],
        [1.72, 2.52],
      ],
    ] satisfies [Span, Span][])
      strip(e, u, y, 0.1);
  }

  // Each bracket's edge, from its foot on the ledge out to the terrace's.
  const shape: Span[] = [
    [0.5, LEDGE],
    [0.52, 2.1],
    [0.6, 2.4],
    [0.78, 2.6],
    [1.15, 2.74],
    [2.2, 2.93],
  ];

  ANGLES.forEach((angle, i) => {
    const [x, z] = [Math.cos(angle), -Math.sin(angle)];
    const [px, pz] = wall[i];
    const half = 0.13;

    const at = (out: number, y: number, side: number): Vec => [
      px + x * out - z * half * side,
      y,
      pz + z * out + x * half * side,
    ];

    const inside = at(0.3, 2.9, 0);
    b.use(WHITE);

    for (const side of [-1, 1])
      b.polygon(inside, [
        at(0, EDGE[0], side),
        at(0, LEDGE, side),
        ...shape.map(([out, y]) => at(out, y, side)),
      ]);

    for (let k = 1; k < shape.length; k++) {
      const [p, q] = [shape[k - 1], shape[k]];

      b.quad(
        inside,
        at(p[0], p[1], -1),
        at(p[0], p[1], 1),
        at(q[0], q[1], 1),
        at(q[0], q[1], -1)
      );
    }
  });
}

/** The terrace, and the panels with slots in them round its edge. */
function edge(b: ModelBuilder) {
  const [out, back] = [round(0), round(-0.16)];

  b.use(DECK);
  band(b, [back, FLOOR], [above(-0.1), FLOOR], "up");
  b.use(PANEL);
  band(b, [out, EDGE[0]], [out, EDGE[1]], "out");
  band(b, [out, EDGE[1]], [back, EDGE[1]], "up");
  band(b, [back, FLOOR], [back, EDGE[1]], "in");
  band(b, [out, EDGE[0]], [back, EDGE[0]], "down");

  for (let i = 0; i < BAYS; i++) {
    const e = new Elevation(b, out[i], out[i + 1]);

    b.use(SLOT);
    e.row([0.2, e.length - 0.2], [3.2, 3.95], 0.015, 0.2, 0.075);
    b.use(STAINED);
    strip(e, [-0.02, 0.02], EDGE, 0.012);
  }

  // Its two ends, back to the walls.
  for (const [from, to] of [
    [above(0)[0], out[0]],
    [out[BAYS], above(0)[BAYS]],
  ]) {
    const e = new Elevation(b, from, to);

    b.use(PANEL);
    e.block([0, e.length], EDGE, 0, -0.16);
    strip(e, [0, e.length], EDGE, 0.002);
    b.use(SLOT);
    e.row([0.2, e.length - 0.2], [3.2, 3.95], 0.015, 0.2, 0.075);
  }
}

/** The restaurant's boarded windows, the parapet over them and its rails. */
function restaurant(b: ModelBuilder) {
  const line = above(0.05);
  const [face, top] = [above(0.18), 6.1];
  const head = 5.08;

  for (let i = 0; i < BAYS; i++) {
    const e = new Elevation(b, line[i], line[i + 1]);

    b.use(BOARDED);
    strip(e, [0, e.length], [FLOOR, head], 0);
    b.use(DARK);
    strip(
      e,
      [e.length * 0.62, e.length * 0.62 + 0.17],
      [FLOOR + 0.1, head - 0.06],
      0.012
    );
    b.use(STAINED);
    strip(
      e,
      [e.length * 0.12, e.length * 0.12 + 0.03],
      [FLOOR + 0.1, head - 0.06],
      0.012
    );

    if (i % 4 !== 2) continue;
    b.use(WHITE);
    e.block([-0.18, 0.18], [FLOOR, head], 0.1, 0, "upright");
  }

  b.use(WHITE);
  band(b, [line, head], [face, head], "down");
  b.use(STAINED);
  band(b, [face, head], [face, 5.7], "out");
  b.use(WHITE);
  band(b, [face, 5.7], [face, top], "out");
  band(b, [face, top], [above(-0.4), top], "up");

  // Square posts on every other bay, with four rails between.
  const posts = above(-0.05);

  for (let i = 0; i <= BAYS; i += i === BAYS - 1 ? 1 : 2) {
    const [x, z] = posts[i];
    const e = new Elevation(b, [x, z], spot(ANGLES[i] + 0.1, upper(ANGLES[i])));

    b.use(WHITE);
    b.loft(
      [-0.13, 0.13].map((v): Vec[] => [
        e.at([-0.13, top, v]),
        e.at([0.13, top, v]),
        e.at([0.13, 7.12, v]),
        e.at([-0.13, 7.12, v]),
      ]),
      { caps: true }
    );
  }

  b.use(RAIL);

  for (const y of [6.3, 6.52, 6.74, 6.96])
    band(b, [posts, y], [posts, y + 0.05], "out");

  for (const y of [6.3, 6.52, 6.74, 6.96])
    band(b, [posts, y], [posts, y + 0.05], "in");
}

/** Globe lamps on the roof, round inside its rails, and the mast. */
function lamps(b: ModelBuilder) {
  for (const [x, z] of [
    [-9.1, 2.6],
    [-7.4, -1.1],
    [-4.3, -3.9],
    [-0.6, -5.9],
    [3.7, -6.15],
    [7.85, -4.95],
    [11.05, -2.45],
  ]) {
    b.use(POLE);
    b.cylinder([x, 6.4, z], [x, 9.1, z], 0.045);
    b.use(GLOBE);
    b.loft(
      [
        [9.06, 0.08],
        [9.16, 0.18],
        [9.3, 0.21],
        [9.43, 0.17],
        [9.5, 0.06],
      ].map(([y, radius]) =>
        Array.from({ length: 6 }, (_, i): Vec => {
          const angle = (i / 6) * Math.PI * 2;

          return [
            x + Math.cos(angle) * radius,
            y,
            z + Math.sin(angle) * radius,
          ];
        })
      )
    );
  }

  b.use(POLE);
  b.cylinder([18.85, 4.2, -0.9], [18.85, 10.4, -0.9], 0.06);
  b.cylinder([18.85, 10.4, -0.9], [18.85, 12.4, -0.9], 0.025);
}

/** The boarded doors of the low switch room, at the east end by the path. */
function switchRoom(b: ModelBuilder) {
  const e = new Elevation(b, [22.09, 2.8], [21.37, -0.21]);
  const doors: Span = [0.42, e.length - 0.32];

  b.use(WHITE);
  strip(e, [0, e.length], [0.2, 3.74], 0.02);
  b.use(STAINED);
  e.block([-0.08, e.length + 0.08], [3.6, 3.8], 0.1, -0.2);
  b.use(DARK);
  strip(e, doors, [1.4, 3.6], 0.03);
  b.use(SHADE);
  e.row([doors[0] + 0.03, doors[1] - 0.03], [1.4, 3.54], 0.04, 0.21, 0.195);
  b.use(DARK);
  strip(e, [1.1, 1.13], [1.4, 3.54], 0.05);

  for (const u of [0.66, 1.42, 2.2])
    for (const y of [1.76, 3.16]) {
      b.use(WHITE);
      strip(e, [u, u + 0.36], [y, y + 0.27], 0.05);
      b.use(SHADE);
      strip(e, [u + 0.05, u + 0.31], [y + 0.05, y + 0.22], 0.06);
    }
}

/** The windows on the street's side, and the rails round the plant room. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-1.71, 9.66], [7.13, 7.51]);

  for (const u of [0.55, 1.65, 4.75, 5.85]) {
    const window: Opening = { u: [u, u + 0.7], y: [2.5, 3.1] };

    wall.glaze(glass, window, { across: 1, lit: 0 });
    b.use(WHITE);
    wall.surround(window, 0.07, 0.13);
  }

  const south = new Elevation(b, [-3.45, 9.67], [8.48, 6.71]);
  b.use(RAIL);

  for (const y of [7.3, 7.5, 7.7, 7.9])
    b.cylinder(south.at([0.1, y, -0.1]), south.at([12.1, y, -0.1]), 0.03);

  b.use(WHITE);

  for (const u of [0.1, 3.1, 6.1, 9.1, 12.1])
    b.loft(
      [7.1, 8.05].map((y): Vec[] => [
        south.at([u - 0.12, y, 0.02]),
        south.at([u + 0.12, y, 0.02]),
        south.at([u + 0.12, y, -0.22]),
        south.at([u - 0.12, y, -0.22]),
      ])
    );
}

function create() {
  const b = new ModelBuilder();
  b.sides = 6;
  const glass = new PaneBuilder();

  plinth(b);
  under(b, glass);
  edge(b);
  restaurant(b);
  lamps(b);
  switchRoom(b);
  street(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

/** All of the block under the restaurant, and its terrace with its ends. */
const BEACH: Place[] = [
  [21.6, -1.9],
  ...round(0.6),
  [-18.7, 7.95],
  [-15.68, 7.72],
  ...above(-0.25).toReversed(),
  [18.86, -1],
];

export const bandRotunda: Civic = {
  id: "bandRotunda",
  name: "Oriental Bay Band Rotunda",
  osm: 195968976,
  site: [1750285.6, 5427388.4, 1.5],
  gone: [{ outline: BEACH, high: 4.6 }],
  create,
};

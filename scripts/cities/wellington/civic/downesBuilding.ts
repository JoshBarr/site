import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { bars, footway, fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { prop } from "./shopParts";
import { slab } from "./southCubaParts";
import { posts, returns } from "./upperCubaParts";
import type { Civic } from "./types";

// The former Downes Building at 201 Cuba Street (McKay and MacGregor, 1901),
// built for a dentist and long a restaurant: a small white brick front set
// back from the street, with one arch round its window, another round its
// door, and leaves along the frieze.
//
// The council's block is behind it, with its iron roof. The front is off
// Heritage New Zealand's photos by Chris Horwell (2017) and Anika Klee (2009),
// and its sizes are from the council's aerial photos (2022).
//
// Guessed: what's behind the glass.

const WALL = 0x9c9c9c;
const TRIM = 0xb0b0b0;
const SHADE = 0x868686;
const DARK = 0x3c3c3c;
const IRON = 0x424242;
const STONE = 0x767676;

const LINE: Place[] = [
  [-4, -5.7],
  [-7.5, 2.1],
];

const LONG = 8.46;
const SASHES: Span = [4.16, 5.9];
const foot = (u: number) => -0.98 + u * 0.02;

const upper = [
  [0.45, 1.3],
  [1.72, 2.57],
  [2.98, 3.83],
  [5.4, 6.25],
  [6.66, 7.51],
].map((u): Opening => ({ u: [u[0], u[1]], y: SASHES }));

/** The two arches: round the window, and round the door. */
const window: Opening = { u: [0.84, 2.88], y: [-0.72, 2.54], rise: 0.98 };
const way: Opening = { u: [5.58, 7.62], y: [-0.86, 2.54], rise: 0.98 };
const doors: Opening = { u: [3.62, 4.56], y: [-0.74, 1.56] };

function storey(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const [i, hole] of upper.entries()) {
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: TRIM,
      meet: 0.52,
      small: [3, 2],
      lit: 0.6,
      seed: i * 5 + 3,
      frame: 0.08,
    });
    b.use(TRIM);
    wall.surround(hole, 0.07, 0.04);
  }

  // Thin pilasters each side of each, up to the frieze.
  for (const u of [0.2, 1.51, 2.775, 4.03, 5.19, 6.455, 7.72]) {
    b.use(TRIM);
    wall.block(around(u, 0.075), [4.1, 6.5], 0.1, 0, "upright");
    wall.block(around(u, 0.11), [6.02, 6.1], 0.14);
  }

  // A panel of leaves over each window, and one over the wall between.
  for (const u of [0.86, 2.14, 3.4, 4.61, 5.82, 7.09]) {
    b.use(SHADE);
    patch(wall, around(u, 0.36), [6.14, 6.42], 0.01);
    b.use(TRIM);

    for (const side of [-1, 1])
      for (const [out, y, lean] of [
        [0.1, 6.27, 0.09],
        [0.2, 6.24, -0.07],
        [0.3, 6.28, 0.06],
      ])
        sheet(
          wall,
          [
            [u + side * (out - 0.08), y - 0.02],
            [u + side * out, y - 0.05],
            [u + side * (out + 0.05), y + lean],
            [u + side * (out - 0.04), y + 0.05],
          ],
          0.03
        );
    wall.disc(u, 6.27, 0.06, 0.05, { sides: 8, back: 0.01 });
  }

  b.use(TRIM);

  // The sill's course and the string under it, then the eaves and the gutter.
  for (const [low, out] of [
    [3.94, 0.13],
    [3.02, 0.15],
  ])
    wall.moulding(
      [0, LONG - 0.3],
      [
        [0, low],
        [0.06, low + 0.02],
        [0.08, low + 0.09],
        [out, low + 0.11],
        [out, low + 0.17],
        [0, low + 0.2],
      ]
    );

  wall.moulding(
    [-0.04, LONG],
    [
      [0, 6.46],
      [0.1, 6.48],
      [0.14, 6.58],
      [0.32, 6.62],
      [0.36, 6.76],
      [0.3, 6.78],
      [-0.36, 6.94],
    ]
  );
}

/** A moulding in three steps round an arch, down to the ground. */
function arch(wall: Elevation, hole: Opening) {
  const { b } = wall;
  const [l, r] = hole.u;
  const middle = (l + r) / 2;
  const half = (r - l) / 2;
  const line = head(hole);
  const spring = line[0][1];

  for (const [from, wide, out, tone] of [
    [0, 0.14, 0.04, WALL],
    [0.14, 0.16, 0.09, TRIM],
    [0.3, 0.1, 0.15, TRIM],
  ]) {
    b.use(tone);
    const k = (half + from) / half;

    wall.band(
      line.map(([u, y]): Span => [
        middle + (u - middle) * k,
        spring + (y - spring) * k,
      ]),
      wide,
      out
    );

    for (const side of [-1, 1]) {
      const [p, q] = [
        middle + side * (half + from),
        middle + side * (half + from + wide),
      ];

      wall.block(
        p < q ? [p, q] : [q, p],
        [foot(middle) - 0.2, spring + 0.02],
        out,
        0,
        "upright"
      );
    }
  }
}

/** Two or more narrow doors, glass over a panel. */
function leaves(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  count: number
) {
  const { b } = wall;
  const wide = (r - l) / count;

  for (let i = 0; i < count; i++) {
    const [p, q]: Span = [l + i * wide, l + (i + 1) * wide];
    b.use(TRIM);
    patch(wall, [p, p + 0.09], [low, high], -0.13);
    patch(wall, [q - 0.09, q], [low, high], -0.13);
    patch(wall, [p, q], [high - 0.09, high], -0.128);
    patch(wall, [p, q], [low, low + 0.86], -0.128);
    b.use(SHADE);
    patch(wall, [p + 0.12, q - 0.12], [low + 0.16, low + 0.74], -0.122);
  }
}

/** The window's arch: four glazed doors under a fanlight of small panes. */
function dining(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = window.u;
  const middle = (l + r) / 2;
  wall.glaze(glass, window, { v: -0.18, across: 2, lit: 1, glow: 0x74 });
  leaves(wall, window.u, [window.y[0], 1.52], 4);
  b.use(TRIM);
  wall.block([l, r], [1.5, 1.68], -0.06, -0.2);

  for (const u of [middle - 0.42, middle + 0.42])
    patch(wall, around(u, 0.05), [1.68, 2.52], -0.12);

  for (const u of [-0.8, -0.62, -0.21, 0, 0.21, 0.62, 0.8])
    patch(wall, around(middle + u, 0.014), [1.68, 2.5], -0.125);

  for (const y of [1.9, 2.12, 2.34])
    patch(wall, [l, r], around(y, 0.014), -0.125);
}

/** The door: small arched lights over two panes, and a lit pane beside it. */
function entrance(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = way.u;
  const door: Span = [6.12, 7.1];
  wall.glaze(glass, way, { v: -0.18, across: 2, lit: 1, glow: 0x6c });
  b.use(TRIM);

  for (const span of [
    [l, l + 0.12],
    [door[0] - 0.08, door[0]],
    [door[1], door[1] + 0.12],
    [r - 0.1, r],
  ] satisfies Span[])
    patch(wall, span, way.y, -0.11);
  wall.block([l, r], [1.56, 1.7], -0.06, -0.2);
  // The door itself, less its panes.
  wall.skin(
    door,
    [way.y[0], 1.56],
    -0.12,
    [
      { u: [6.24, 6.56], y: [0.18, 0.86] },
      { u: [6.66, 6.98], y: [0.18, 0.86] },
      ...[0, 1, 2, 3, 4].map((i): Opening => ({
        u: [6.22 + i * 0.158, 6.36 + i * 0.158],
        y: [1.12, 1.46],
        rise: 0.06,
      })),
    ],
    -0.17
  );
  b.use(SHADE);

  for (const u of [
    [6.24, 6.56],
    [6.66, 6.98],
  ] satisfies Span[])
    patch(wall, u, [-0.66, 0.02], -0.115);

  // Beside it, a panel under small panes.
  patch(wall, [l + 0.12, door[0] - 0.08], [way.y[0], 0.1], -0.11);
  b.use(TRIM);

  for (const y of [0.62, 1.1, 1.33])
    patch(wall, [l + 0.12, door[0] - 0.08], around(y, 0.016), -0.115);
}

/** The barrel roof over the way in, on two posts, with a flat white front. */
function porch(wall: Elevation) {
  const { b } = wall;
  const out = 1.98;
  const round: Opening = { u: [5.62, 7.68], y: [1.5, 2.6], rise: 1 };
  const line = head(round);
  const spring = 1.5;
  b.use(TRIM);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const way: Span = [p[1] - q[1], q[0] - p[0]];

    for (const [k, tone] of [
      [1, TRIM],
      [-1, SHADE],
    ]) {
      b.use(tone);
      wall.face(
        [
          [p[0], p[1], 0],
          [q[0], q[1], 0],
          [q[0], q[1], out],
          [p[0], p[1], out],
        ],
        [way[0] * k, way[1] * k, 0]
      );
    }
  }

  // The front, and the moulding round it.
  b.use(0xb8b8b8);
  sheet(
    wall,
    [[round.u[0], spring - 0.02], ...line, [round.u[1], spring - 0.02]],
    out
  );
  b.use(SHADE);
  wall.face(
    [...line].map(([u, y]) => [u, y, out - 0.02] as const),
    [0, 0, -1]
  );
  b.use(TRIM);
  wall.band(line, 0.08, out + 0.05, out - 0.04);
  wall.block([round.u[0] - 0.1, round.u[1] + 0.1], [1.42, 1.54], out + 0.06, 0);

  for (const u of [round.u[0] + 0.1, round.u[1] - 0.1]) {
    b.use(TRIM);
    posts(wall, [u], out - 0.1, foot, 1.44, 0.075);
    wall.block(
      around(u, 0.13),
      [foot(u) - 0.2, foot(u) + 0.5],
      out + 0.03,
      out - 0.23
    );
    wall.block(around(u, 0.11), [1.3, 1.44], out + 0.01, out - 0.21);
  }

  // Two steps up to the door.
  b.use(STONE);
  wall.block([5.6, 7.7], [-1.3, -1], 1.7);
  wall.block([5.6, 7.7], [-1.3, -0.87], 0.9);
}

/** The low wall along the footpath and the iron railing on it. */
function yard(wall: Elevation) {
  const { b } = wall;
  const out = 1.86;
  const [from, to] = [-0.35, 4.98];
  b.use(STONE);
  wall.block([from, to], [-1.6, -0.86], out, out - 0.18);
  wall.face(
    [
      [from, -1.6, out - 0.18],
      [to, -1.6, out - 0.18],
      [to, -0.86, out - 0.18],
      [from, -0.86, out - 0.18],
    ],
    [0, 0, -1]
  );
  wall.block([to - 0.18, to], [-1.6, -0.86], out - 0.18, 0);
  b.use(IRON);
  bars(wall, [from, to], [-0.72, 0.16], out - 0.09, {
    every: 0.17,
    wide: 0.022,
  });

  // The same from inside the yard: a flat bar only shows one of its sides.
  for (const y of [-0.72, 0.16])
    slab(wall, [from, to], around(y, 0.022), [out - 0.12, out - 0.06]);

  for (let i = 0; i <= 4; i++) {
    const u = from + ((to - from) * i) / 4;
    prop(wall, [u, out - 0.09], [-0.9, 0.26], 0.03);
  }

  prop(wall, [to, 0.9], [-0.9, 0.2], 0.025);
  wall.block(around(to, 0.02), around(0.16, 0.022), out - 0.1, 0);
}

export const downesBuilding: Civic = {
  id: "downes-building",
  name: "Downes Building (former)",
  osm: 254945191,
  site: [1748611.9, 5426974.7, 14.7],
  joined: true,
  // The council's own porch.
  gone: [{ outline: footway(LINE, 3), high: 3.4 }],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [wall] = fronts(b, LINE);
    b.use(WALL);
    wall.skin([0, LONG], [-1.6, 6.6], 0, [...upper, window, way, doors], -0.24);
    returns(wall, WALL, [-1.6, 6.6]);
    storey(wall, glass);
    arch(wall, window);
    arch(wall, way);
    dining(wall, glass);
    wall.glaze(glass, doors, { v: -0.18, across: 1, lit: 1, glow: 0x74 });
    leaves(wall, doors.u, doors.y, 2);
    entrance(wall, glass);
    porch(wall);
    yard(wall);

    // The downpipe, and the lamp over the porch.
    b.use(TRIM);
    wall.block([0.02, 0.1], [-1, 6.5], 0.1, 0.02, "upright");
    b.use(DARK);
    wall.block(around(6.6, 0.06), [2.84, 2.94], 0.42, 0.1);

    return { solid: b.build(), glass: glass.build() };
  },
};

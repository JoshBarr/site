import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts, strut } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { slab } from "./southCubaParts";
import { plainWindows, returns } from "./upperCubaParts";
import type { Civic } from "./types";

// The commercial building of 1920 at 216 Cuba Street, a narrow cream front with
// dark grey mouldings: three arched windows, a bracketed cornice, and a shop
// with a tiled doorway under a flat verandah.
//
// The council's block is behind it, with its roof and its blank side to the car
// park. The front, down to the bulbs under the verandah and the steel gull on
// the wall, is off the photo it was let with in 2025; its sizes, and the
// windows at the back, are from the council's aerial photos (2022).
//
// Guessed: how deep the doorway goes, as there's no room here behind the front.
// It stood empty in that photo, so it has no name.

const WALL = 0x949494;
const TRIM = 0x5e5e5e;
const SASH = 0x707070;
const TILE = 0xb4b4b4;
const LINING = 0x7c7c7c;
const WOOD = 0x505050;

const LINE: Place[] = [
  [6.8, 6.2],
  [9.32, 0.54],
];

const LONG = 6.2;
const TOP = 10.4;
const DECK: Span = [4.02, 4.5];
const REACH = 2.42;

const arches = [
  [1.3, 2.2],
  [2.57, 3.47],
  [3.84, 4.74],
].map((u): Opening => ({ u: [u[0], u[1]], y: [6.1, 8.02], rise: 0.44 }));

const foot = (u: number) => 0.75 - u * 0.02;

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const [i, hole] of arches.entries()) {
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: SASH,
      meet: 0.49,
      lit: 0.5,
      seed: i * 11 + 4,
      frame: 0.09,
    });
    b.use(SASH);

    for (const y of [6.6, 7.52]) patch(wall, hole.u, around(y, 0.025), -0.14);

    // The arch, in two steps, and its key.
    const line = head(hole);
    const middle = (hole.u[0] + hole.u[1]) / 2;
    b.use(TRIM);
    wall.band(line, 0.13, 0.06, 0);
    wall.band(
      line.map(([u, y]): Span => [middle + (u - middle) * 1.28, y + 0.12]),
      0.12,
      0.11,
      0
    );
    wall.shape(
      [
        [middle - 0.08, 8.16],
        [middle + 0.08, 8.16],
        [middle + 0.12, 8.62],
        [middle - 0.12, 8.62],
      ],
      0.18
    );
    wall.block([hole.u[0], hole.u[1]], [5.98, 6.1], 0.07);
  }

  // The pilasters each side of them, their caps and their feet.
  for (const u of [1.1, 2.385, 3.655, 4.94]) {
    b.use(TRIM);
    wall.block(around(u, 0.115), [5.6, 7.62], 0.07, 0, "upright");
    wall.block(around(u, 0.15), [5.58, 5.72], 0.11);
    wall.block(around(u, 0.17), [7.6, 7.7], 0.15);
    wall.block(around(u, 0.14), [7.5, 7.6], 0.1);
  }
}

/** The string like a rope, the band, the bosses and the bracketed cornice. */
function mouldings(wall: Elevation) {
  const { b } = wall;
  b.use(TRIM);
  wall.block([-0.03, LONG], [5.34, 5.54], 0.06);
  b.use(0x747474);

  for (let u = 0.02; u < LONG - 0.1; u += 0.155)
    wall.face(
      [
        [u, 5.38, 0.065],
        [u + 0.07, 5.38, 0.065],
        [u + 0.13, 5.5, 0.065],
        [u + 0.06, 5.5, 0.065],
      ],
      [0, 0, 1]
    );

  b.use(TRIM);
  wall.moulding(
    [0.06, LONG - 0.06],
    [
      [0, 8.76],
      [0.06, 8.78],
      [0.09, 8.93],
      [0, 8.96],
    ]
  );

  for (const u of [0.35, 1.78, 3.03, 4.28, 5.72]) {
    b.use(TRIM);
    wall.disc(u, 9.13, 0.14, 0.06, { sides: 12, back: 0 });

    for (const side of [-1, 1])
      wall.moulding(around(u + side * 0.13, 0.075), [
        [0, 9.32],
        [0.12, 9.38],
        [0.16, 9.5],
        [0.3, 9.56],
        [0.3, 9.64],
      ]);
  }

  wall.moulding(
    [-0.06, LONG],
    [
      [0, 9.62],
      [0.34, 9.64],
      [0.34, 9.72],
      [0.42, 9.8],
      [0.42, 9.86],
      [0, 9.92],
    ]
  );
  slab(wall, [-0.02, LONG], [TOP - 0.06, TOP + 0.02], [-0.46, 0.03]);
}

/** The gull: a flat steel figure, its wings up and down. */
function gull(wall: Elevation) {
  const { b } = wall;
  b.use(0xb8b8b8);

  for (const points of [
    [
      [0.36, 7.72],
      [0.62, 7.72],
      [0.7, 7.86],
      [0.44, 7.88],
    ],
    [
      [0.42, 7.84],
      [0.6, 7.84],
      [0.44, 8.12],
      [0.2, 8.42],
    ],
    [
      [0.5, 7.74],
      [0.68, 7.78],
      [0.94, 7.44],
      [1.02, 7.26],
      [0.76, 7.44],
    ],
  ] satisfies Span[][])
    wall.shape(points, 0.07, 0.03);
}

/** The flat verandah, its near corner cut off, with bulbs under it. */
function verandah(wall: Elevation) {
  const { b } = wall;
  const [low, high] = DECK;

  // Round its edge from the wall: how far along, and how far out.
  const edge: Span[] = [
    [0.02, 0],
    [0.02, REACH - 0.62],
    [0.62, REACH],
    [LONG, REACH],
    [LONG, 0],
  ];

  for (const [y, up, tone] of [
    [high - 0.06, 1, 0x6a6a6a],
    [low + 0.06, -1, LINING],
  ]) {
    b.use(tone);
    wall.face(
      edge.map(([u, v]) => [u, y, v] as const),
      [0, up, 0]
    );
  }

  b.use(TRIM);

  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]];

    const side = new Elevation(
      b,
      wall.place(p[0], p[1]),
      wall.place(q[0], q[1])
    );

    slab(side, [0, side.length], [low, high], [-0.06, 0]);
    side.block([0, side.length], [high - 0.07, high + 0.02], 0.05);
  }

  b.use(0x808080, 0xffffff);

  // Rows of bulbs from the edge to the wall, and along the wall between.
  const rows: [Span, Span][] = [
    [
      [0.3, 1.5],
      [0.55, 0.3],
    ],
    [
      [0.85, 2.2],
      [1.1, 0.3],
    ],
    [
      [2.4, 2.2],
      [2.35, 0.3],
    ],
    [
      [3.7, 2.2],
      [3.75, 0.3],
    ],
    [
      [5.35, 2.2],
      [5, 0.3],
    ],
    [
      [1.1, 0.3],
      [2.35, 0.3],
    ],
  ];

  for (const [p, q] of rows)
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      const u = p[0] + (q[0] - p[0]) * t;
      const v = p[1] + (q[1] - p[1]) * t;
      wall.block(
        around(u, 0.035),
        [low - 0.06, low + 0.02],
        v + 0.035,
        v - 0.035,
        "hung"
      );
    }

  // Two rods each side, from one plate on the wall.
  b.use(0x7a7a7a);

  for (const [u, ends] of [
    [0.62, [0.12]],
    [5.4, [5.1, 6.05]],
  ] as const) {
    wall.block(around(u, 0.07), around(6.5, 0.07), 0.05);

    for (const end of ends)
      strut(wall, [u, 6.5, 0.04], [end, high, REACH - 0.7], 0.022);
  }
}

/** The shop: its window over white tiles, and the tiled way in beside it. */
function shop(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const top = 3.72;
  const show: Opening = { u: [0.26, 2.34], y: [1.32, top] };
  const lobby: Opening = { u: [2.78, 5.6], y: [foot(4) + 0.03, top] };
  b.use(TILE);
  wall.skin([0, LONG], [0, 4.3], 0, [show, lobby], -0.24);
  sashes(wall, glass, show, {
    v: -0.12,
    paint: TRIM,
    meet: 0,
    lit: 0,
    frame: 0.09,
  });
  b.use(TRIM);
  wall.surround(show, 0.05, 0.03);
  wall.block([-0.02, 0.1], [0, 4.1], 0.05, 0, "upright");

  // The tiles' dark lines.
  b.use(0x484848);

  for (const y of [1.2, 1.26, 2.62]) {
    patch(wall, [2.42, 2.76], around(y, 0.012), 0.004);
    patch(wall, [3.32, 4.7], around(y, 0.012), -0.196);

    if (y < 2) patch(wall, [0.12, 2.42], around(y, 0.012), 0.004);
  }

  // Inside: a timber door side on, a tiled wall, and the glazed door upstairs.
  b.use(0x989898);
  patch(wall, [3.3, 4.72], lobby.y, -0.2);
  b.use(WOOD);
  wall.block([2.8, 3.3], [lobby.y[0], 3.5], -0.12, -0.24);
  b.use(0x444444);
  patch(wall, [2.8, 3.3], [3.5, top], -0.2);
  patch(wall, [2.9, 3.2], [lobby.y[0] + 0.9, 3.36], -0.115);
  sashes(
    wall,
    glass,
    { u: [4.72, 5.6], y: [lobby.y[0], top] },
    {
      v: -0.19,
      paint: WOOD,
      meet: 0,
      grid: [3, 1],
      lit: 1,
      glow: 0x58,
      frame: 0.12,
    }
  );
  b.use(0x6e6e6e);
  wall.block([2.78, 5.6], [0.4, lobby.y[0]], 0.12);
}

/** The back, and the short side to the car park behind the blank one. */
function rear(b: ModelBuilder, glass: PaneBuilder) {
  const side = new Elevation(b, [-7.7, -3], [-3.7, -1.2]);
  const back = new Elevation(b, [-3.7, -1.2], [-4.7, 1.1]);
  const look = { paint: 0x8a8a8a, sill: WALL };
  plainWindows(
    side,
    glass,
    [
      { u: [0.5, 1], y: [6.6, 8] },
      { u: [2.62, 3.12], y: [6.5, 7.6] },
      { u: [3.75, 4.2], y: [6.5, 7.6] },
    ],
    look
  );
  plainWindows(back, glass, [{ u: [0.15, 2.1], y: [6.5, 8.5] }], {
    ...look,
    across: 2,
  });
  b.use(0x7c7c7c);
  side.block([0, 4.38], [8.42, 8.56], 0.08);
}

export const cuba216: Civic = {
  id: "cuba-216",
  name: "216 Cuba Street",
  osm: 254945194,
  site: [1748557.1, 5426928.7, 14.5],
  joined: true,
  // The council's own verandah.
  gone: [
    {
      outline: footway(
        [
          [6.8, 6.2],
          [9.4, 0.3],
        ],
        3.4
      ),
      high: 5,
    },
  ],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [wall] = fronts(b, LINE);
    b.use(WALL);
    wall.skin([0, LONG], [4.3, TOP], 0, arches, -0.24);
    returns(wall, WALL, [0, TOP]);
    windows(wall, glass);
    mouldings(wall);
    gull(wall);
    verandah(wall);
    shop(wall, glass);
    rear(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

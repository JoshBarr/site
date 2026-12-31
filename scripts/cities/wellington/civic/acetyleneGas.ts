import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, lights, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { awning, frontage, ledge, part, windows } from "./warehouseParts";

// The building the Acetylene Gas Lighting Company put up in 1917 at 5 Tory
// Street, Colebrook House now: three floors of red brick between corner piers
// cut in courses, with a bay window up the middle between two tall pilasters,
// and two plain concrete floors of flats added on top.
//
// The council's block has the walls and roof. The front is off a photo taken
// for a sale there (2023), with its heights and widths measured off the
// council's aerial photos (2022), and so are the other three sides.
//
// Guessed: how far things stand out, the carving on the pilasters, and the
// doors on the balconies at the back. The café's names on the shutter and the
// sign are left off, and so is what's on the hoarding.

const BRICK = 0x6e6e6e;
const COURSE = 0x666666;
const FAN = 0x808080;
const DARK = 0x4a4a4a;
const DEEP = 0x404040;
const STONE = 0x909090;
const TRIM = 0x7c7c7c;
const CONCRETE = 0x929292;
const SASH = 0x484848;

const DOWN = -1.1;

/** The middle, which stands out under a parapet of its own. */
const MIDDLE: Span = [4.05, 9.6];
const PILASTERS = [4.62, 9.03];

const SIDES: Span[] = [
  [1.1, 3.98],
  [9.68, 12.56],
];

/** A flat arch of long bricks, splayed out from its middle. */
function fan(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const { b } = wall;
  const mid = (l + r) / 2;
  const n = 11;

  for (let i = 0; i < n; i++) {
    b.use(i % 2 ? COURSE : FAN);
    const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / n);
    const splay = (u: number) => u + ((u - mid) / (r - l)) * 0.55;

    sheet(
      wall,
      [
        [p, low],
        [q, low],
        [splay(q), high],
        [splay(p), high],
      ],
      v
    );
  }
}

/** The brick floors at each side of the bay, with their wide windows. */
function flanks(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const holes = SIDES.flatMap((u): Opening[] => [
    { u, y: [9.2, 11.35] },
    { u, y: [5.42, 7.5] },
  ]);

  b.use(BRICK);
  wall.skin([0, length], [4.6, 11.8], 0.2, holes, 0.02);
  windows(wall, glass, holes, {
    v: 0.07,
    paint: SASH,
    meet: 0.62,
    across: 3,
    frame: 0.09,
    lit: 0.5,
  });

  for (const [l, r] of SIDES) {
    const mid = (l + r) / 2;
    b.use(TRIM);
    ledge(wall, [l - 0.1, r + 0.1], [8.98, 9.2], 0.36, 0.1);
    ledge(wall, [l - 0.1, r + 0.1], [7.5, 7.78], 0.36, 0.1);
    b.use(DARK);
    patch(wall, [l - 0.05, r + 0.05], [7.78, 8.98], 0.22);
    b.use(STONE);
    wall.block([l + 0.18, r - 0.18], [8.12, 8.76], 0.27, 0.2);
    b.use(DARK);
    rim(
      wall,
      Array.from({ length: 11 }, (_, i): Span => {
        const angle = (i / 10) * Math.PI * 2;

        return [mid - Math.cos(angle) * 0.15, 8.44 + Math.sin(angle) * 0.15];
      }),
      0.05,
      0.28
    );

    for (const side of [-1, 1]) {
      const [p, q] = [mid + side * 0.32, mid + side * 1.0].toSorted(
        (a, c) => a - c
      );

      bar(wall, [p, q], [8.4, 8.48], 0.3, 0.27);

      for (const u of [p, q]) patch(wall, around(u, 0.025), [8.3, 8.58], 0.28);
    }
  }

  // Corner piers, every other course cut back.
  b.use(BRICK);

  for (const u of [0.48, length - 0.48])
    for (let y = 5.5; y < 11.4; y += 0.46)
      wall.block(around(u, 0.46), [y, y + 0.36], 0.31, 0.2);

  for (const u of [0.42, length - 0.42])
    for (let y = -0.3; y < 4.1; y += 0.46)
      wall.block(around(u, 0.4), [y, y + 0.36], 0.31, 0.2);
}

/** The bay between the pilasters: painted below, brick above, a gable between. */
function bay(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [near, far] = [0.12, 0.68];

  const line: Place[] = [
    wall.place(5.14, near),
    wall.place(5.86, far),
    wall.place(7.79, far),
    wall.place(8.51, near),
  ];

  const faces = line.slice(1).map((p, i) => new Elevation(b, line[i], p));

  for (const [i, face] of faces.entries()) {
    const edge = i === 1 ? 0.2 : 0.14;
    const u: Span = [edge, face.length - edge];
    const low: Opening = { u, y: [5.62, 7.5] };
    const high: Opening = { u, y: [9.3, 11.3] };
    b.use(DARK);
    face.skin([0, face.length], [5.4, 7.75], 0, [low], -0.09);
    b.use(BRICK);
    face.skin([0, face.length], [7.75, 11.75], 0, [high], -0.09);
    windows(face, glass, [low, high], {
      v: -0.05,
      paint: SASH,
      meet: 0.66,
      across: i === 1 ? 2 : 1,
      frame: 0.07,
      lit: 0.6,
      seed: 4 + i * 0.01,
    });
  }

  b.use(TRIM);
  course(b, line, [
    [0, 7.62],
    [0.08, 7.68],
    [0.12, 7.86],
    [0.22, 7.94],
    [0, 8.06],
  ]);
  course(b, line, [
    [0, 9.02],
    [0.1, 9.1],
    [0.1, 9.24],
    [0, 9.3],
  ]);

  const gable: Span[] = [
    [5.92, 8.04],
    [6.825, 8.62],
    [7.73, 8.04],
  ];

  b.use(DARK);
  sheet(wall, gable, far + 0.06);
  b.use(TRIM);
  wall.band(gable, 0.14, far + 0.2, far - 0.1);
}

/** The two tall pilasters, their carved heads, and the feet they stand on. */
function pilasters(wall: Elevation) {
  const { b } = wall;

  for (const u of PILASTERS) {
    b.use(BRICK);
    wall.block(around(u, 0.4), [5.95, 11.8], 0.62, 0, "upright");
    b.use(STONE);
    wall.block(around(u, 0.46), [5.38, 5.88], 0.7);
    wall.block(around(u, 0.42), [5.88, 6.0], 0.65);

    // A shield in a frame, with husks that hang below it.
    wall.block(around(u, 0.43), [11.0, 11.75], 0.68);
    wall.block(around(u, 0.5), [11.62, 11.8], 0.74);

    for (const side of [-1, 1]) {
      wall.block(around(u + side * 0.24, 0.1), [10.3, 11.0], 0.68);
      wall.disc(u + side * 0.32, 11.5, 0.12, 0.78, { sides: 7, back: 0.66 });
      wall.disc(u + side * 0.3, 10.92, 0.09, 0.76, { sides: 6, back: 0.66 });
    }

    const oval = (wide: number, tall: number) =>
      Array.from({ length: 10 }, (_, i): Span => {
        const angle = (i / 10) * Math.PI * 2;

        return [u + Math.cos(angle) * wide, 11.2 + Math.sin(angle) * tall];
      });

    b.use(0x929292);
    wall.shape(oval(0.25, 0.36), 0.78, 0.66);
    b.use(TRIM);
    wall.shape(oval(0.16, 0.25), 0.83, 0.76);
    b.use(STONE);

    for (const [i, y] of [10.68, 10.5, 10.34].entries())
      wall.disc(u, y, 0.09 - i * 0.018, 0.72, { sides: 6, back: 0.6 });

    // At the street they're stone, on dark feet.
    wall.block(around(u, 0.42), [0.35, 4.32], 0.56, 0, "upright");
    wall.block(around(u, 0.5), [4.3, 4.62], 0.68);
    wall.block(around(u, 0.5), [0.1, 0.35], 0.64);
    b.use(DARK);
    wall.block(around(u, 0.52), [DOWN, 0.1], 0.68);
    b.use(0x929292);
    patch(wall, around(u, 0.28), [0.7, 4.0], 0.575);
  }
}

/** The parapet and the courses, which step out round the middle. */
function courses(wall: Elevation) {
  const { b, length } = wall;

  for (const [span, out] of [
    [[-0.04, MIDDLE[0]], 0.32],
    [MIDDLE, 0.84],
    [[MIDDLE[1], length + 0.04], 0.32],
  ] satisfies [Span, number][]) {
    b.use(DARK);
    wall.block(span, [11.75, 13.4], out);
    b.use(TRIM);
    const step = out > 0.5 ? 0.12 : 0;
    ledge(wall, span, [11.72, 12.16], out + 0.2, out - 0.1);
    ledge(wall, span, [13.2 + step, 13.5 + step], out + 0.2, 0);
    ledge(wall, span, [4.98, 5.4], out + 0.12, 0.1);
    ledge(wall, span, [4.3, 4.62], out - (step ? 0.4 : 0) + 0.06, 0.1);
  }

  b.use(TRIM);

  for (const u of [0.45, length - 0.45])
    wall.disc(u, 12.36, 0.12, 0.36, { sides: 9, back: 0.3 });
}

/** The street floor: a shutter, two casements, and the way in upstairs. */
function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const shutter: Opening = { u: [1.05, 3.98], y: [DOWN, 3.5] };
  const porch: Opening = { u: [9.72, 12.62], y: [DOWN, 3.5] };

  const pair: Opening[] = [
    { u: [5.32, 6.66], y: [0.85, 3.5] },
    { u: [6.98, 8.32], y: [0.85, 3.5] },
  ];

  b.use(BRICK);
  wall.skin([0, length], [DOWN, 4.62], 0.2, [shutter, porch, ...pair], 0.02);

  for (const { u } of [shutter, porch])
    fan(wall, [u[0] + 0.06, u[1] - 0.06], [3.56, 4.28], 0.215);

  for (const { u } of pair) fan(wall, u, [3.56, 4.28], 0.215);
  b.use(DARK);

  for (const u of [1.75, 3.3, 5.99, 7.65, 10.4, 11.9]) {
    wall.block(around(u, 0.13), [3.7, 4.3], 0.4, 0.2);
    wall.block(around(u, 0.17), [4.1, 4.3], 0.46, 0.2);
  }

  windows(wall, glass, pair, {
    v: 0.08,
    paint: SASH,
    meet: 0.7,
    across: 2,
    frame: 0.1,
    lit: 1,
    glow: 0x90,
  });
  b.use(0x8c8c8c);
  wall.block([5.14, 8.5], [0.64, 0.85], 0.36);

  // The shutter, in a dark frame with a board over it.
  b.use(DEEP);
  patch(wall, shutter.u, shutter.y, 0.05);
  b.use(DARK);

  for (const u of [1.13, 3.9])
    wall.block(around(u, 0.08), [DOWN, 3.5], 0.17, 0, "upright");
  bar(wall, shutter.u, [2.3, 2.55], 0.17);
  bar(wall, shutter.u, [3.38, 3.5], 0.17);
  patch(wall, [2.42, 3.82], [2.62, 3.3], 0.1);

  for (let y = -0.7; y < 2.25; y += 0.17)
    bar(wall, [1.21, 3.82], [y, y + 0.1], 0.09, 0.05);
  b.use(0x808080);
  patch(wall, [2.05, 2.5], [2.62, 2.98], 0.12);

  // The way in: panelled timber across the back, and a dark lobby beside it.
  b.use(DEEP, 0x202020);
  patch(wall, porch.u, porch.y, 0.03);
  b.use(0x747474, 0x1e1e1e);

  for (const u of lights([10.2, 11.7], 3, 0.02))
    for (const y of lights([-0.2, 2.55], 4, 0.02)) patch(wall, u, y, 0.05);
  b.use(0xb8b8b8, 0x606060);
  wall.letters("COLEBROOK", [10.95, 2.12, 0.055], 0.17, {
    flat: true,
    depth: 0.02,
  });
  wall.letters("HOUSE", [10.95, 1.86, 0.055], 0.17, {
    flat: true,
    depth: 0.02,
  });
  b.use(DARK);

  for (const u of [9.8, 12.54])
    wall.block(around(u, 0.08), [DOWN, 3.5], 0.17, 0, "upright");
  patch(wall, [11.78, 12.42], [-0.2, 2.0], 0.05);
  b.use(0x808080, 0xffffff);
  wall.block([10.6, 11.3], [3.2, 3.25], 0.6, 0.45);
  awning(wall, [9.6, 12.72], {
    from: 0.22,
    high: 3.5,
    out: 1.15,
    low: 3.05,
    fringe: 0.42,
    tone: 0x464646,
  });
  b.use(0x8a8a8a);

  for (const [i, out] of [1.25, 0.95, 0.65].entries())
    wall.block([9.5, 12.95], [DOWN, -0.52 + i * 0.15], out, 0.1);

  // Tubs of grass at both sides of the steps.
  for (const u of [9.98, 12.5]) {
    b.use(0x565656);
    wall.block(around(u, 0.26), [-0.55, 0.32], 1.25, 0.75);
    b.use(0x6a6a6a);

    for (let i = 0; i < 7; i++) {
      const lean = (i - 3) * 0.12;

      sheet(
        wall,
        [
          [u + lean * 0.5 - 0.05, 0.32],
          [u + lean * 0.5 + 0.05, 0.32],
          [u + lean * 1.3, 0.78 - Math.abs(lean) * 0.5],
        ],
        1.0 + (i % 3) * 0.08
      );
    }
  }
}

/** The two floors of flats on top: concrete, with metal strips let into it. */
function flats(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const rooms: Opening[] = [];
  const open: Opening[] = [];

  for (const y of [
    [19.2, 21.4],
    [15.5, 17.8],
  ] satisfies Span[]) {
    rooms.push({ u: [0.85, 4.0], y }, { u: [9.5, 12.65], y });
    open.push({ u: [5.05, 8.4], y });
  }

  b.use(CONCRETE);
  wall.skin([0, length], [13.3, 23.36], 0.1, [...rooms, ...open], 0.02);
  windows(wall, glass, rooms, {
    v: 0.06,
    paint: 0x5a5a5a,
    meet: 0.66,
    across: 3,
    frame: 0.06,
    lit: 0.6,
  });
  b.use(0x6c6c6c);

  for (const y of [14.75, 18.5, 22.1])
    patch(wall, [0, length], around(y, 0.05), 0.112);

  for (const u of [4.5, 8.95])
    patch(wall, around(u, 0.03), [13.4, 23.3], 0.112);

  // Balconies that are let into it, dark by day.
  for (const { u, y } of open) {
    b.use(DEEP, 0x202020);
    patch(wall, u, y, 0.035);
    b.use(0x9c9c9c);
    patch(wall, u, [y[1] - 0.28, y[1]], 0.045);
    b.use(0x5a5a5a);
    bar(wall, u, [y[0] + 0.55, y[0] + 0.6], 0.12, 0.08);
    wall.surround({ u, y }, 0.06, 0.13, 0.1);
  }
}

/** The side over the yard, dark above and pale below, and the back. */
function others(b: ModelBuilder, glass: PaneBuilder) {
  const side = frontage(b, [11.5, 1.6], [-0.9129, -0.4081], 18.06);
  const look = { v: 0.12, paint: 0x5a5a5a, frame: 0.05 };
  b.use(0x5c5c5c);
  patch(side, [1.62, 18.04], [12.95, 23.36], 0.05);
  b.use(0xaeaeae);
  patch(side, [1.62, 18.04], [5.95, 12.95], 0.05);
  patch(side, [11, 18.04], [3.75, 5.95], 0.05);

  const wide = [
    [2.58, 4.28],
    [5.7, 8.28],
    [9.46, 11.96],
    [14.06, 17.1],
  ].flatMap(([l, r]): Opening[] => [
    { u: [l, r], y: [19.15, 21.2] },
    { u: [l, r], y: [15.4, 17.5] },
  ]);

  const small = [
    [2.58, 4.28],
    [5.7, 6.65],
    [7.3, 8.28],
    [9.46, 10.4],
    [11.16, 12],
    [14.06, 15.1],
    [16.1, 17.1],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [13.12, 14.0] }));

  windows(side, glass, wide, { ...look, meet: 0.75, across: 3, lit: 0.6 });
  windows(side, glass, small, { ...look, meet: 0, across: 2, lit: 0.3 });
  b.use(0x8c8c8c);

  for (const { u, y } of [...wide, ...small])
    side.block([u[0] - 0.05, u[1] + 0.05], [y[0] - 0.08, y[0]], 0.18);
  b.use(0x565656);
  side.block([5.7, 17.7], [8.42, 11.55], 0.2, 0);
  b.use(0x6a6a6a);
  side.surround({ u: [5.7, 17.7], y: [8.42, 11.55] }, 0.07, 0.24);
  b.use(0x808080, 0xc0c0c0);

  for (const u of [8.2, 11.7, 15.2])
    side.block(around(u, 0.25), [8.05, 8.13], 1.0, 0.75);
  b.use(0x5a5a5a);

  for (const u of [8.2, 11.7, 15.2])
    side.block(around(u, 0.03), [8.13, 8.2], 0.9, 0);

  const back = frontage(b, [6, 14.3], [0.4117, -0.9113], 13.6);

  windows(
    back,
    glass,
    [
      { u: [2.8, 3.7], y: [16.7, 17.9] },
      { u: [2.7, 3.6], y: [13.1, 14.0] },
      { u: [6.2, 7.2], y: [13.1, 14.0] },
    ],
    { ...look, meet: 0, across: 2 }
  );

  // Glass doors on to the balconies, which are the block's.
  const nook = frontage(b, [8.0, 5.6], [0.3916, -0.9201], 5.1);

  const doors = [18.15, 14.55, 9.0].map((foot): Opening => ({
    u: [1.0, 4.1],
    y: [foot, foot + 2.1],
  }));

  windows(nook, glass, doors, { ...look, meet: 0, across: 3, lit: 0.7 });

  const south = frontage(b, [-10.6, 6.8], [0.9128, 0.4083], 18.2);

  windows(
    south,
    glass,
    [
      { u: [6.2, 7.9], y: [19.35, 21.35] },
      { u: [14.6, 16.4], y: [19.35, 21.35] },
      { u: [9.6, 10.3], y: [19.6, 21] },
      { u: [4.8, 5.5], y: [16, 17.8] },
      { u: [9.6, 10.3], y: [16, 17.8] },
      { u: [14.2, 14.9], y: [16.8, 17.9] },
    ],
    { ...look, meet: 0, across: 2 }
  );
}

export const acetyleneGas: Civic = {
  id: "acetylene-gas",
  name: "Acetylene Gas Lighting Company Building",
  osm: 1150364166,
  site: [1749202.2, 5427243.1, 2.2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = frontage(b, [-5.04, -5.66], [-0.4105, 0.9119], 13.65);
    flanks(wall, glass);
    bay(part(wall, [0, wall.length], 0), glass);
    pilasters(wall);
    courses(wall);
    street(wall, glass);
    flats(wall, glass);
    b.use(BRICK);
    ends(wall, [0, wall.length], [DOWN, 11.8], 0.2);
    others(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

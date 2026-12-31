import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { clearOf, edged, returned, SUNK } from "./courtenayParts";
import { course, moved } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { barred, parts } from "./taranakiParts";
import type { Civic } from "./types";

// Courtenay Central: cinemas and shops from 2002, shut since 2019. Red
// pilasters and cream panels along Courtenay Place, round-headed windows
// under an arch, and a round front that steps back floor by floor.
//
// It's off Bayleys' photo from the air and Radio New Zealand's from the street
// (both 2026), with its heights off the council's textured survey of 2022. The
// council's block, with its roofs and its canopy, is behind it.
//
// Guessed: the hoardings' joints and doors, and the terrace's doors. The
// hoardings' paintings and the cinema's own signs are left off. A new front
// has been approved for it, which none of this is.

const CREAM = 0xacacac;
const RED = 0x666666;
const TRIM = 0x747474;
const COPING = 0xb4b4b4;
const DARK = 0x404040;
const BAR = 0x4e4e4e;
const RAIL = 0x545454;
const BOARD = 0x7c7c7c;
const PLAIN = 0xb4b4b4;

const FOOT = 4.7;
const TOP = 14.42;
const FRIEZE = 13.9;

/** The round front's lowest edge on plan, over the footpath. */
const DRUM: readonly Place[] = [
  [-37.6, 16.9],
  [-36.7, 19.4],
  [-35.3, 21.8],
  [-33.9, 23.3],
  [-32, 25.1],
  [-29.5, 26.6],
  [-26.8, 27.6],
  [-24.5, 27.8],
  [-23.1, 27.7],
];

/** Its top floor, set back in a hollow curve. */
const HOLLOW: readonly Place[] = [
  [-37.6, 16.6],
  [-35, 16.8],
  [-32.8, 17.6],
  [-30.9, 18.3],
  [-29.1, 19.4],
  [-27.6, 20.7],
  [-25.7, 23.1],
  [-23.9, 25.9],
  [-23.2, 27.6],
];

/** Dark glass in small panes. None of it's lit: no one's there. */
function panes(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  [across, up]: Span
) {
  barred(wall, glass, hole, {
    v: SUNK,
    paint: BAR,
    posts: parts(across),
    rails: parts(up),
    half: 0.022,
    frame: 0.06,
    lit: 0,
  });
}

/** Red pilasters, from the canopy up. */
function pilasters(
  wall: Elevation,
  list: readonly Span[],
  top: number,
  v = 0.16
) {
  wall.b.use(RED);

  for (const u of list) wall.block(u, [FOOT, top], v);
}

/** A cream frieze between a brown moulding and a coping. */
function cornice(wall: Elevation, span: Span) {
  const { b } = wall;
  b.use(TRIM);
  wall.moulding(span, [
    [0.05, FRIEZE - 0.06],
    [0.24, FRIEZE],
    [0.24, FRIEZE + 0.12],
    [0.05, FRIEZE + 0.16],
  ]);
  b.use(COPING);
  wall.block(span, [FRIEZE + 0.1, TOP - 0.06], 0.1, 0);
  b.use(TRIM);
  wall.block(span, [TOP - 0.06, TOP + 0.08], 0.2, -0.6);
}

/** The arch in the long front, on two capped piers. */
function arch(wall: Elevation) {
  const { b } = wall;
  const [l, r]: Span = [14.05, 21.2];
  const line = head({ u: [l, r], y: [FRIEZE, 16], rise: 1.05 });
  const steps = line.length - 1;
  b.use(COPING);
  wall.block([l, r], [13.85, 14.95], 0.08, -0.5);
  wall.shape(line, 0.08, -0.5);
  b.use(RED);
  wall.band(line, 0.36, 0.34, -0.55);
  b.use(COPING);
  wall.band(
    line.map(([u, y], i): Span => [
      l + (r - l) * (i / steps) + (u - l - (r - l) * (i / steps)) * 1.08,
      y + 0.36,
    ]),
    0.12,
    0.42,
    -0.6
  );

  for (const u of [
    [12.45, 14.2],
    [21.05, 22.8],
  ] satisfies Span[]) {
    b.use(RED);
    wall.block(u, [13.4, 15.15], 0.3, -0.5);
    b.use(TRIM);

    for (const [y, out] of [
      [13.4, 0.36],
      [14.35, 0.38],
      [15.05, 0.44],
    ])
      wall.block([u[0] - 0.06, u[1] + 0.06], [y, y + 0.16], out, -0.52);
  }

  b.use(TRIM);
  bar(wall, [14.15, 21.1], [FRIEZE - 0.06, FRIEZE + 0.1], 0.16);
}

function long(b: ModelBuilder, glass: PaneBuilder) {
  const wall = clearOf(b, [-11.2, 37.2], [21.1, 51.9]);

  const bays: readonly Span[] = [
    [1.22, 3.54],
    [5, 7.37],
    [8.85, 11.17],
    [24.13, 26.5],
    [27.9, 30.3],
    [31.75, 34.1],
  ];

  const rounds = [14.98, 16.42, 18.86, 20.3].map((u): Opening => ({
    u: around(u, 0.64),
    y: [8.15, 12.5],
    rise: 0.64,
  }));

  const tall = bays.map((u): Opening => ({ u, y: [7.4, 11.45] }));
  const low = bays.map((u): Opening => ({ u, y: [5, 6.45] }));
  b.use(CREAM);
  wall.skin(
    [0, wall.length],
    [FOOT, FRIEZE],
    0,
    [...tall, ...low, ...rounds],
    -0.24
  );

  for (const hole of tall) panes(wall, glass, hole, [4, 5]);

  for (const hole of low) panes(wall, glass, hole, [4, 1]);

  for (const hole of rounds) panes(wall, glass, hole, [2, 6]);

  // The grime under the cream panels, and their joints.
  b.use(0x9a9a9a);

  for (const [l, r] of bays) {
    patch(wall, [l, r], [6.45, 6.6], 0.006);
    patch(wall, [l, r], [12.62, 12.65], 0.006);
  }

  pilasters(
    wall,
    [
      [-0.2, 1.22],
      [11.17, 14.2],
      [21.05, 24.13],
      [34.1, wall.length + 0.05],
    ],
    FRIEZE
  );
  pilasters(
    wall,
    [
      [3.54, 5],
      [7.37, 8.85],
      [26.5, 27.9],
      [30.3, 31.75],
      [17.2, 18.05],
    ],
    13.45,
    0.12
  );
  cornice(wall, [-0.2, 12.45]);
  cornice(wall, [22.8, wall.length + 0.05]);
  arch(wall);
  b.use(CREAM);
  returned(wall, [FOOT, FRIEZE]);

  // Lamps on the pilasters, long since off.
  b.use(DARK);

  for (const u of [0.5, 4.27, 8.1, 12.6, 22.6, 27.2, 31, 34.8])
    wall.block(around(u, 0.1), [7.25, 7.45], 0.5, 0.12);

  return wall;
}

/**
 * The wings each side of the round front: a tall window in a cream strip, and
 * three in red with the middle one arched. `at` turns one into the other.
 */
function wing(wall: Elevation, glass: PaneBuilder, at: (u: number) => number) {
  const { b, length } = wall;

  const span = (l: number, r: number): Span => {
    const [p, q] = [at(l), at(r)];

    return [Math.max(0, Math.min(p, q)), Math.min(length, Math.max(p, q))];
  };

  const slits: Opening[] = [
    { u: span(1.95, 3.5), y: [8.45, 11.65] },
    { u: span(1.95, 3.5), y: [5.2, 6.75] },
  ];

  const sides: Opening[] = [
    { u: span(6.95, 8.05), y: [6.1, 11.75] },
    { u: span(11.75, 12.8), y: [6.1, 11.75] },
  ];

  const middle: Opening = {
    u: span(8.72, 11.12),
    y: [6.1, 13.1],
    rise: 1.2,
  };

  b.use(CREAM);
  wall.skin(span(-1, 5), [FOOT, FRIEZE], 0, slits, -0.24);
  b.use(RED);
  wall.skin(span(5, 16), [FOOT, FRIEZE], 0, [...sides, middle], -0.24);

  for (const hole of slits)
    panes(wall, glass, hole, [2, hole.y[0] > 7 ? 4 : 2]);

  for (const hole of sides) panes(wall, glass, hole, [2, 7]);
  panes(wall, glass, middle, [4, 8]);

  // A shallow iron balcony at the foot of the arched one.
  b.use(DARK);
  wall.block(middle.u, [6.1, 6.2], 0.3, SUNK);
  wall.block(middle.u, [6.95, 7.02], 0.32, 0.26);
  wall.row(middle.u, [6.2, 6.95], 0.29, 0.2, 0.035);

  // The wall's paler over the arch.
  b.use(0x747474);
  patch(wall, span(6.3, 8.6), [11.95, 13.75], 0.01);
  patch(wall, span(11.25, 13.4), [11.95, 13.75], 0.01);

  pilasters(wall, [span(-0.3, 1.3), span(13.45, 15.6)], FRIEZE);
  pilasters(wall, [span(4.17, 6.3)], 14.75, 0.3);
  b.use(TRIM);

  for (const [y, out] of [
    [13.85, 0.36],
    [14.72, 0.42],
  ]) {
    const [l, r] = span(4.17, 6.3);
    wall.block([l - 0.08, r + 0.08], [y, y + 0.18], out, -0.3);
  }

  cornice(wall, span(-0.3, 4.1));
  cornice(wall, span(6.38, 15.6));
  b.use(CREAM);
  returned(wall, [FOOT, FRIEZE]);
}

/** A tall blade of a sign, square to the wall: the cinema's name is off it. */
function blade(wall: Elevation, u: number) {
  const { b } = wall;
  b.use(PLAIN);

  for (const [out, back, low, high] of [
    [2.35, 0.3, 5.2, 12.6],
    [2, 0.3, 12.6, 13.3],
    [1.5, 0.3, 13.3, 13.8],
  ])
    wall.block(around(u, 0.13), [low, high], out, back);
  b.use(DARK);

  for (const y of [6.2, 9.2, 12.2])
    wall.block(around(u, 0.05), [y, y + 0.1], 0.32);
}

/** The round front: a board over the footpath, a terrace, and what's behind. */
function round(b: ModelBuilder, glass: PaneBuilder) {
  // The strip of glass, and the cream board over that.
  b.use(CREAM);
  course(
    b,
    DRUM,
    [
      [0.03, 5.36],
      [0.12, 5.4],
      [0.12, 7.2],
    ],
    { caps: false }
  );
  b.use(RED);
  course(
    b,
    DRUM,
    [
      [0.12, 7.2],
      [0.2, 7.22],
      [0.2, 7.36],
      [-0.2, 7.36],
    ],
    { caps: false }
  );
  course(
    b,
    DRUM,
    [
      [-0.05, 3.74],
      [0.04, 3.74],
      [0.04, 3.95],
      [-0.05, 3.95],
    ],
    { caps: false }
  );

  const rim = moved(DRUM, -0.12);
  const strip = moved(DRUM, -0.14);

  for (let i = 1; i < DRUM.length; i++) {
    const wall = new Elevation(b, strip[i - 1], strip[i]);
    barred(
      wall,
      glass,
      { u: [0, wall.length], y: [3.9, 5.38] },
      {
        v: 0.02,
        paint: BAR,
        posts: parts(Math.max(1, Math.round(wall.length / 0.8))),
        rails: [0.33, 0.66],
        half: 0.015,
        frame: 0.03,
        lit: 0,
      }
    );

    // Plain dark boards over it, a bar's before it shut.
    if (i === 2 || i === 3 || i === 7) {
      b.use(DARK);
      wall.block([0.1, wall.length - 0.1], [4.05, 5.5], 0.34, 0.1);
    }

    const run = new Elevation(b, rim[i - 1], rim[i]);
    b.use(RAIL);

    for (const y of [7.5, 8.35])
      run.block([0, run.length], around(y, 0.03), 0.02, -0.02);
    const count = Math.round(run.length / 0.2);

    for (let k = 0; k < count; k++) {
      const u = (run.length * (k + 0.5)) / count;
      const half = k % 6 ? 0.012 : 0.03;

      for (const way of [1, -1])
        run.face(
          [
            [u - half, 7.36, 0],
            [u + half, 7.36, 0],
            [u + half, 8.35, 0],
            [u - half, 8.35, 0],
          ],
          [0, 0, way]
        );
    }
  }

  // The terrace's doors, under a deep cream band.
  const doors = clearOf(b, [-36, 18.1], [-24.6, 26.9], 0.1);
  const wide = doors.length;
  b.use(RED);
  doors.skin(
    [0, wide],
    [7.2, 9.3],
    0.12,
    [0, 1, 2, 3].map((i) => ({
      u: [0.35 + i * 3.55, 3.4 + i * 3.55] as const,
      y: [7.25, 9.05] as const,
    })),
    0
  );

  for (let i = 0; i < 4; i++)
    barred(
      doors,
      glass,
      { u: [0.35 + i * 3.55, 3.4 + i * 3.55], y: [7.25, 9.05] },
      { v: 0.06, paint: BAR, posts: parts(4), rails: [0.72], lit: 0 }
    );
  b.use(CREAM);
  doors.moulding(
    [-0.6, wide + 0.4],
    [
      [0, 9.05],
      [0.5, 9.15],
      [0.5, 9.45],
      [0.66, 9.55],
      [0.66, 9.95],
      [-0.3, 10],
    ]
  );

  // The bits of wall between the doors and the two wings.
  const ends: readonly (readonly Place[])[] = [
    [
      [-37.7, 16.5],
      [-36.8, 16.6],
      [-35.95, 18.2],
    ],
    [
      [-24.8, 26.84],
      [-23.3, 27.2],
      [-22.9, 28.1],
    ],
  ];

  b.use(RED);

  for (const end of ends)
    course(
      b,
      moved(end, 0.14),
      [
        [0, 7.2],
        [0, 9.95],
      ],
      { caps: false }
    );

  // The top floor.
  const back = moved(HOLLOW, 0.2);

  for (let i = 1; i < back.length; i++) {
    const wall = new Elevation(b, back[i - 1], back[i]);
    const count = wall.length > 2.6 && i < back.length - 1 ? 2 : 1;
    const step = wall.length / count;

    const holes = Array.from({ length: count }, (_, k): Opening => ({
      u: [step * k + 0.38, step * (k + 1) - 0.38],
      y: [9.9, 12.75],
    }));

    b.use(RED);
    wall.skin([0, wall.length], [9.7, FRIEZE], 0, holes, -0.18);

    for (const hole of holes) {
      barred(wall, glass, hole, {
        v: -0.12,
        paint: BAR,
        posts: [0.5],
        rails: [0.35, 0.7],
        half: 0.025,
        lit: 0,
      });
      b.use(COPING);
      patch(wall, hole.u, [12.8, 13.6], 0.02);
    }
  }

  b.use(COPING);
  course(
    b,
    back,
    [
      [0.05, FRIEZE],
      [0.1, FRIEZE + 0.05],
      [0.1, TOP - 0.05],
    ],
    { caps: false }
  );
  b.use(TRIM);

  for (const [low, high, out] of [
    [FRIEZE - 0.06, FRIEZE + 0.08, 0.2],
    [TOP - 0.05, TOP + 0.08, 0.2],
  ])
    course(
      b,
      back,
      [
        [0, low],
        [out, low],
        [out, high],
        [-0.6, high],
      ],
      { caps: false }
    );
}

/** The canopy's edges, and plain hoardings along the footpath under it. */
function street(
  b: ModelBuilder,
  glass: PaneBuilder,
  walls: readonly Elevation[]
) {
  edged(
    b,
    [
      [-49.1, 8.4],
      [-50.5, 10.6],
      [-38.3, 20.2],
      [-36.6, 19.4],
    ],
    [4.12, 4.84],
    TRIM
  );
  edged(
    b,
    [
      [-25.8, 27.6],
      [-26.2, 29.7],
      [-13.1, 39.8],
      [0.1, 45.8],
    ],
    [4.2, 4.88],
    TRIM
  );
  edged(
    b,
    [
      [7, 48.9],
      [19.8, 54.8],
      [21, 52.1],
    ],
    [4.1, 4.76],
    TRIM
  );
  edged(
    b,
    [
      [0.8, 43],
      [-0.4, 45.6],
      [7, 48.8],
      [8.1, 46.3],
    ],
    [6.26, 7],
    CREAM
  );

  const tones = [0x7c7c7c, 0x747474, 0x828282, 0x787878];
  const drum = clearOf(b, [-36, 18.1], [-24.6, 26.9], 0.12);

  for (const [n, wall] of [...walls, drum].entries()) {
    const { length } = wall;
    const last = n === 2;
    b.use(0x4c4c4c);
    patch(wall, [0, length], [3.05, n === 3 ? 3.85 : 4.3], 0);
    const count = Math.round(length / 2.4);

    for (let i = 0; i < count; i++) {
      const u: Span = [(length * i) / count, (length * (i + 1)) / count];

      if (last && u[1] > 14.5 && u[0] < 20.8) continue;

      b.use(tones[(i + n) % 4]);
      wall.block([u[0], u[1] - 0.03], [-0.4, 3.05], 0.06, 0);
    }

    // A door or two let into them.
    b.use(DARK);

    for (const u of last ? [6.1, 29.6] : [length * 0.62])
      patch(wall, around(u, 0.5), [-0.3, 2.1], 0.07);
  }

  // The way in to the shops: its doors are shut, and dark behind.
  const [, , front] = walls;
  barred(
    front,
    glass,
    { u: [14.4, 20.9], y: [-0.1, 5.9] },
    {
      v: 0.05,
      paint: BAR,
      posts: parts(6),
      rails: [0.4, 0.7],
      half: 0.035,
      lit: 0,
    }
  );
  b.use(RED);

  for (const u of [14.2, 21])
    front.block(around(u, 0.3), [-0.4, 6.2], 0.3, 0, "upright");
}

/** The back on Wakefield Street: ways in for cars, and a big blank board. */
function wakefield(b: ModelBuilder) {
  const wall = new Elevation(b, [56, -22.9], [-17.8, -56.3]);
  b.use(DARK);
  patch(wall, [1.2, 16.9], [-1.3, 5.3], 0.03);
  patch(wall, [71.6, 80.4], [0, 6.1], 0.03);
  b.use(CREAM);

  for (const u of [8.2, 76])
    wall.block(around(u, 0.25), [-1.4, 5.4], 0.12, 0.03);
  b.use(0x6c6c6c);
  patch(wall, [31, 71], [-0.8, 0.9], 0.03);

  // Boards with nothing on them, and lamps on arms over those.
  b.use(0x5c5c5c);
  wall.block([2.6, 16.2], [7.6, 14], 0.42, 0.28);
  b.use(BOARD);
  wall.block([2.6, 16.2], [7.6, 9.8], 0.46, 0.28);

  for (const span of [
    [35.2, 40.3],
    [54.2, 59.2],
  ] satisfies Span[])
    for (const y of [2.6, 9.1]) bar(wall, span, around(y, 0.05), 0.08);
  b.use(DARK);

  for (const u of [35.8, 39.5, 41.6, 46.4, 51.2, 53.6, 58.2]) {
    wall.block(around(u, 0.03), [8.3, 8.36], 1.1, 0, "hung");
    wall.block(around(u, 0.18), [8.2, 8.42], 1.35, 1.05);
  }
}

export const courtenayCentral: Civic = {
  id: "courtenay-central",
  name: "Courtenay Central",
  osm: 250854843,
  site: [1749053.8, 5427230.7, 2.9],
  instead: "glass",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const west = clearOf(b, [-49.1, 8.2], [-37.7, 16.5]);
    const east = clearOf(b, [-23.2, 28], [-11.2, 37.3]);
    wing(west, glass, (u) => 14.9 - u);
    wing(east, glass, (u) => u);
    round(b, glass);
    const front = long(b, glass);
    blade(east, 14.3);
    street(b, glass, [west, east, front]);
    wakefield(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

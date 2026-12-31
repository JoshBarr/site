import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, pediment, sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts, PROUD, shopWindow } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Gear Meat Company's shop of 1896, on the corner of Ghuznee Street and
// Cuba Mall: two storeys, pilasters and a broken pediment on both streets, a
// row of arched windows along Ghuznee, and a curved iron verandah on posts.
//
// The council's block is behind it, with its roof and chimney. Its corner is
// off two of Bahnfrend's photos of January 2013, on Wikimedia Commons, and
// the rest, with its sizes, off the council's aerial photos (2022). By then
// the dark red of its pilasters had gone the same pale cream as its walls.
//
// Guessed: the shops, which have changed hands since those photos, so there's
// no name on them.

const PAINT = 0x9e9e9e;
const TRIM = 0xacacac;
const SHADE = 0x7c7c7c;
const SASH = 0x5a5a5a;
const ZINC = 0x808080;
const IRON = 0x8a8a8a;
const TIMBER = 0x505050;

/** The block's walls: along Ghuznee Street to the corner, then the mall. */
const LINE: Place[] = [
  [-10.9, 2],
  [12, 12.2],
  [15.82, 3.75],
];

const CORNICE = 9;
const STRING = 4.84;
const SILL = 5.9;
const TOP = 11.45;

/** Where the taller corner part starts, along Ghuznee Street. */
const STEP = 15.95;

interface Corner {
  pilasters: number[];
  windows: number[];
  door: number;
  /** Which two pilasters its pediment's over. */
  over: Span;
}

const TALL: Corner[] = [
  {
    pilasters: [16.45, 18.75, 20.75, 22.7, 25],
    windows: [17.62, 19.75, 21.7],
    door: 23.85,
    over: [18.6, 22.85],
  },
  {
    pilasters: [0.68, 3.05, 4.98, 6.95, 9.15],
    windows: [4.02, 5.96, 8.06],
    door: 1.85,
    over: [2.9, 7.1],
  },
];

const ARCHES = [4.8, 7.1, 11.95, 13.75, 15.05];
const ARCHED_DOORS = [2.4, 9.8];

/** Zinc slats round a small deck, with round-ended slots between them. */
function balcony(wall: Elevation, at: number) {
  const { b } = wall;
  const half = 0.78;
  const out = 0.95;
  const [low, high]: Span = [STRING + 0.02, 5.98];
  b.use(ZINC);
  wall.block(around(at, half), [low - 0.12, low], out);

  const front = new Elevation(
    b,
    wall.place(at - half, out),
    wall.place(at + half, out)
  );

  const left = new Elevation(
    b,
    wall.place(at - half, 0),
    wall.place(at - half, out)
  );

  const right = new Elevation(
    b,
    wall.place(at + half, out),
    wall.place(at + half, 0)
  );

  for (const side of [front, left, right]) {
    b.use(ZINC);
    side.row([0, side.length], [low, high - 0.06], 0, 0.21, 0.12);
    side.block([0, side.length], [high - 0.08, high], 0.05, -0.05);
    side.block([0, side.length], [low + 0.04, low + 0.12], 0.02, -0.02);
  }

  b.use(SHADE);

  for (const side of [-1, 1])
    wall.moulding(around(at + side * half * 0.8, 0.04), [
      [0, low - 0.7],
      [out * 0.85, low - 0.2],
      [out * 0.85, low - 0.12],
    ]);
}

/** A pilaster with a panel down it, a ribbed block for a head and a flared foot. */
function pier(wall: Elevation, at: number) {
  const { b } = wall;
  b.use(TRIM);
  wall.block(around(at, 0.21), [STRING, CORNICE - 0.1], 0.1, 0, "upright");
  wall.moulding(around(at, 0.25), [
    [0, STRING - 0.72],
    [0.1, STRING - 0.6],
    [0.22, STRING - 0.12],
    [0.22, STRING],
    [0, STRING + 0.05],
  ]);
  wall.moulding(around(at, 0.24), [
    [0.1, 8.3],
    [0.12, 8.34],
    [0.26, 8.8],
    [0.26, CORNICE - 0.08],
  ]);
  b.use(SHADE);

  for (const off of [-0.12, 0, 0.12])
    wall.face(
      [
        [at + off - 0.028, 8.38, 0.14],
        [at + off + 0.028, 8.38, 0.14],
        [at + off + 0.028, 8.76, 0.256],
        [at + off - 0.028, 8.76, 0.256],
      ],
      [0, -0.2, 1]
    );
  patch(wall, around(at, 0.018), [STRING + 0.3, 8.1], 0.104);
}

function corner(
  wall: Elevation,
  glass: PaneBuilder,
  { pilasters, windows, door, over }: Corner
) {
  const { b } = wall;

  for (const at of pilasters) pier(wall, at);

  for (const at of windows) {
    const hole: Opening = { u: around(at, 0.46), y: [SILL, 8.35] };
    sashes(wall, glass, hole, { v: -0.17, paint: SASH, meet: 0.5, lit: 0.6 });
    b.use(TRIM);
    wall.surround(hole, 0.13, 0.05);
    wall.block(around(at, 0.6), [SILL - 0.14, SILL], 0.13);
  }

  const hole: Opening = { u: around(door, 0.48), y: [STRING, 8.35] };
  sashes(wall, glass, hole, {
    v: -0.19,
    paint: SASH,
    meet: 0.78,
    across: 2,
    lit: 0.8,
  });
  b.use(TRIM);
  wall.surround(hole, 0.13, 0.05);
  balcony(wall, door);

  // The pediment is open at its foot, over a sunk field.
  pediment(wall, over, [CORNICE + 0.12, 10.24], {
    v: 0.02,
    back: 0,
    out: 0.42,
    thick: 0.3,
    tone: TRIM,
    field: SHADE,
  });

  // A gablet on the parapet, over the same.
  const at = (over[0] + over[1]) / 2;
  b.use(PAINT);
  wall.shape(
    [
      [at - 1, 10.62],
      [at + 1, 10.62],
      [at + 0.95, TOP + 0.12],
      [at + 0.5, TOP + 0.66],
      [at, TOP + 0.86],
      [at - 0.5, TOP + 0.66],
      [at - 0.95, TOP + 0.12],
    ],
    0.1,
    -0.45
  );
}

/** Ghuznee Street's lower part, with its arched windows and two doors. */
function arcade(wall: Elevation, glass: PaneBuilder, holes: Opening[]) {
  const { b } = wall;

  for (const [i, hole] of holes.entries()) {
    const door = i >= ARCHES.length;
    const at = (hole.u[0] + hole.u[1]) / 2;
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: SASH,
      meet: door ? 0.72 : 0.5,
      across: door ? 2 : 1,
      lit: 0.5,
    });
    b.use(TRIM);
    wall.band(head(hole), 0.13, 0.06);
    wall.shape(
      [
        [at - 0.07, hole.y[1] - 0.02],
        [at + 0.07, hole.y[1] - 0.02],
        [at + 0.11, hole.y[1] + 0.26],
        [at - 0.11, hole.y[1] + 0.26],
      ],
      0.11
    );

    if (door) balcony(wall, at);
    else wall.block(around(at, 0.6), [6.08, 6.22], 0.12);
  }

  for (const at of [0.22, 8.6, STEP - 0.3]) pier(wall, at);

  b.use(TRIM);
  wall.moulding(
    [-0.02, STEP],
    [
      [0, 9.1],
      [0.1, 9.12],
      [0.16, 9.24],
      [0.34, 9.34],
      [0.38, 9.5],
      [0, 9.58],
    ]
  );
  b.use(PAINT);
  wall.block([0, STEP], [9.5, 10.06], 0.02, -0.4);
  b.use(TRIM);
  wall.block([0, STEP], [10.02, 10.14], 0.09, -0.44);
}

/** Curved iron from the walls to a gutter, on posts at the kerb. */
function verandah(b: ModelBuilder, walls: Elevation[]) {
  const line = moved(LINE, PROUD);
  const out = 2.2;

  const curve: Span[] = [
    [out, 3.34],
    [out - 0.03, 3.56],
    [out - 0.16, 3.76],
    [out - 0.42, 3.9],
    [0, 4.36],
  ];

  b.use(0x9a9a9a);
  course(b, line, curve, { caps: false });
  b.use(0x8a8a8a);
  course(
    b,
    line,
    curve.toReversed().map(([v, y]): Span => [v, y - 0.05]),
    { caps: false }
  );
  b.use(0xa8a8a8);
  course(b, line, [
    [out - 0.06, 3.22],
    [out + 0.05, 3.22],
    [out + 0.05, 3.36],
    [out - 0.06, 3.36],
    [out - 0.06, 3.22],
  ]);

  for (const [i, wall] of walls.entries()) {
    // The iron's ribs, and at its ends a board under the curve.
    const [from, to]: Span = i
      ? [-out + 0.4, wall.length]
      : [0.1, wall.length + out - 0.4];

    const many = Math.round((to - from) / 0.42);
    b.use(0x7e7e7e);

    for (let k = 0; k <= many; k++) {
      const u = from + ((to - from) * k) / many;
      const past = i ? -u : u - wall.length;

      // Round the corner a rib starts from the hip, not from the wall.
      const near = Math.max(past, 0);

      for (let n = 1; n < curve.length; n++) {
        const [[v, y], [w, z]] = [curve[n - 1], curve[n]];

        if (v <= near + 0.05) continue;
        const t = w < near ? (v - near) / (v - w) : 1;
        const [far, high] = [v + (w - v) * t, y + (z - y) * t];

        wall.face(
          [
            [u, y + 0.006, v + 0.006],
            [u + 0.09, y + 0.006, v + 0.006],
            [u + 0.09, high + 0.006, far + 0.006],
            [u, high + 0.006, far + 0.006],
          ],
          [0, 1, 0.6]
        );
      }
    }

    const posts = i ? 4 : 9;

    for (let k = i; k <= posts; k++) {
      const u =
        i === 0
          ? 0.3 + ((wall.length + out - 0.42) * k) / posts
          : -out + 0.12 + ((wall.length + out - 0.4) * k) / posts;

      const low = i ? -1.6 : 0.2 - (0.9 * k) / posts - 0.9;
      b.sides = 6;
      b.use(IRON);
      b.cylinder(
        wall.at([u, low, out - 0.12]),
        wall.at([u, 3.25, out - 0.12]),
        0.062
      );
      wall.block(around(u, 0.11), [low, low + 1.15], out, out - 0.24);
      wall.block(around(u, 0.1), [3.06, 3.16], out - 0.02, out - 0.22);
      b.sides = 8;
    }
  }
}

function street([ghuznee, mall]: Elevation[], glass: PaneBuilder) {
  const { b } = ghuznee;

  const windows: [Elevation, Span, number][] = [
    [ghuznee, [0.6, 3.3], 0.75],
    [ghuznee, [4.9, 7.6], 0.7],
    [ghuznee, [8.9, 11.6], 0.6],
    [ghuznee, [13.2, 15.6], 0.5],
    [ghuznee, [16.4, 19.6], 0.3],
    [ghuznee, [20, 23.1], 0.2],
    [mall, [3.6, 5.7], 0.05],
    [mall, [7, 9], 0],
  ];

  const doors: [Elevation, Span, number][] = [
    [ghuznee, [3.5, 4.6], 0.1],
    [ghuznee, [11.8, 12.9], -0.1],
    [mall, [2.2, 3.4], -0.6],
    [mall, [5.85, 6.85], -0.7],
  ];

  for (const wall of [ghuznee, mall]) {
    b.use(TIMBER);
    wall.skin(
      [0, wall.length],
      [-1.5, 3.6],
      0,
      [
        ...windows.flatMap(([on, u, low]) =>
          on === wall ? [{ u, y: [low, 2.75] satisfies Span }] : []
        ),
        ...doors.flatMap(([on, u, low]) =>
          on === wall ? [{ u, y: [low, 2.75] satisfies Span }] : []
        ),
      ],
      -0.24
    );
    b.use(PAINT);
    wall.block([0, wall.length], [2.95, 3.6], 0.03);
  }

  for (const [i, [wall, u, low]] of windows.entries()) {
    const hole: Opening = { u, y: [low, 2.75] };
    shopWindow(wall, glass, hole, { seed: 101 + i, frame: TIMBER, across: 3 });
    b.use(TIMBER);

    for (const y of [low + (2.75 - low) * 0.45, low + (2.75 - low) * 0.76])
      patch(wall, u, around(y, 0.03), -0.1);
  }

  for (const [i, [wall, u, low]] of doors.entries())
    shopWindow(
      wall,
      glass,
      { u, y: [low, 2.75] },
      {
        show: "nothing",
        seed: 121 + i,
        across: 1,
        thick: 0.1,
        v: -0.19,
        frame: TIMBER,
      }
    );

  // Bills pasted up round the corner post.
  for (let i = 0; i < 12; i++) {
    const wall = i < 6 ? ghuznee : mall;
    const from = i < 6 ? wall.length - 1.5 : 0.25;
    b.use([0x9c9c9c, 0x6c6c6c, 0x888888, 0x5c5c5c][(i * 7) % 4]);
    patch(
      wall,
      [from + (i % 2) * 0.62, from + 0.56 + (i % 2) * 0.62],
      [-0.1 + ((i % 6) >> 1) * 0.86, 0.68 + ((i % 6) >> 1) * 0.86],
      0.012
    );
  }
}

/** The end wall by the car park: two more arched windows. */
function end(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-7.2, -6.5], [-11.9, 4.2]);
  const v = 0.05;

  for (const at of [1.55, 4.15]) {
    const hole: Opening = { u: around(at, 0.46), y: [6.25, 8.3], rise: 0.44 };
    b.use(TRIM);
    sheet(wall, head({ u: around(at, 0.52), y: [6.2, 8.38], rise: 0.5 }), v);
    patch(wall, around(at, 0.52), [6.2, 7.89], v);
    sashes(wall, glass, hole, { v: v + 0.07, paint: SASH, meet: 0.5 });
    b.use(TRIM);
    wall.block(around(at, 0.58), [6.08, 6.2], v + 0.08, 0);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE);
  const [ghuznee, mall] = walls;

  const arches = [
    ...ARCHES.map((at): Opening => ({
      u: around(at, 0.45),
      y: [6.22, 8.28],
      rise: 0.42,
    })),
    ...ARCHED_DOORS.map((at): Opening => ({
      u: around(at, 0.48),
      y: [STRING, 8.3],
      rise: 0.44,
    })),
  ];

  for (const [i, wall] of walls.entries()) {
    const { windows, door } = TALL[i];

    b.use(PAINT);
    wall.skin(
      [0, wall.length],
      [3.4, 9.6],
      0,
      [
        ...windows.map((at): Opening => ({
          u: around(at, 0.46),
          y: [SILL, 8.35],
        })),
        { u: around(door, 0.48), y: [STRING, 8.35] },
        ...(i ? [] : arches),
      ],
      -0.24
    );
    corner(wall, glass, TALL[i]);
  }

  arcade(ghuznee, glass, arches);

  // What runs round the taller corner: string, cornice and parapet.
  const line: Place[] = [
    ghuznee.place(STEP, 0),
    mall.place(0, 0),
    mall.place(mall.length, 0),
  ];

  b.use(TRIM);
  course(b, line, [
    [0, STRING - 0.12],
    [0.1, STRING - 0.1],
    [0.1, STRING],
    [0, STRING + 0.04],
  ]);
  course(b, line, [
    [0, CORNICE - 0.1],
    [0.2, CORNICE - 0.08],
    [0.28, CORNICE + 0.04],
    [0.46, CORNICE + 0.1],
    [0.5, CORNICE + 0.24],
    [0, CORNICE + 0.32],
  ]);
  b.use(PAINT);
  course(
    b,
    line,
    [
      [0, 9.4],
      [0, TOP - 0.1],
    ],
    { back: -0.4 }
  );
  b.use(TRIM);
  course(b, line, [
    [0, 10.56],
    [0.12, 10.6],
    [0.14, 10.74],
    [0, 10.8],
  ]);
  course(
    b,
    line,
    [
      [0, TOP - 0.12],
      [0.07, TOP - 0.12],
      [0.07, TOP + 0.02],
      [-0.5, TOP + 0.04],
    ],
    { back: -0.45 }
  );
  b.use(TRIM);
  ghuznee.moulding(
    [0, STEP],
    [
      [0, STRING - 0.12],
      [0.1, STRING - 0.1],
      [0.1, STRING],
      [0, STRING + 0.04],
    ]
  );

  // The two ends of the front, which stands out from the block.
  b.use(PAINT);
  ghuznee.block([0, 0.02], [-1.5, 9.6], 0, -0.3);
  mall.block([mall.length - 0.02, mall.length], [-1.5, TOP - 0.1], 0, -0.3);

  end(b, glass);
  verandah(b, walls);
  street(walls, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const gearMeat: Civic = {
  id: "gear-meat",
  name: "Gear Meat Company Building",
  osm: 666620735,
  site: [1748665.1, 5427188.7, 9.9],
  // The council's verandah, round the corner.
  gone: [{ outline: footway(LINE, 2.9), high: 4.5 }],
  create,
};

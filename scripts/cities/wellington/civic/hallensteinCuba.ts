import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import {
  edgeOf,
  fascia,
  footway,
  fronts,
  shopWindow,
  span,
} from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { roll } from "./weathered";
import type { Civic } from "./types";

// The old Hallenstein Brothers' on the corner of Cuba and Ghuznee Streets
// (Edwin Royden Wells, for Fletcher, 1920), and the restaurant 1154 in it:
// brown plaster with ribbed blocks along its parapet, and since 2017 a black
// iron balcony on posts round both sides.
//
// The council's block is behind it, less its balcony and awnings. The fronts
// are off Quilt Phase's photo of 2021 and Paora's of December 2025, on
// Wikimedia Commons, and their sizes are from the council's aerial photos
// (2022).
//
// Guessed: what's behind the glass, and where the tables on the balcony are.

const BROWN = 0x646464;
const PALE = 0x6e6e6e;
const DEEP = 0x4c4c4c;
const IRON = 0x3c3c3c;
const SASH = 0xc0c0c0;

/** The block's walls: up Cuba Street to the corner, then down Ghuznee. */
const LINE: Place[] = [
  [5.6, 9.2],
  [9.4, 0.55],
  [-6.59, -6.74],
];

const EDGE = 2.75;
const CORNER = 1.9;

/** How far along Ghuznee Street the balcony goes. */
const END = 11.55;

/** Its floor, its rail and the foot of the bars that hang under it. */
const DECK = 4.78;
const RAIL = 5.86;
const FRINGE = 3.62;

const TOP = 10.92;

interface Front {
  /** The middle, which stands up higher: from block to block. */
  middle: Span;
  /** The windows each side of it. */
  windows: Span[];
  doors: Span;
  /** Where the lower bays start and end. */
  bays: Span[];
}

const SIDES: Front[] = [
  {
    middle: [2.75, 6.55],
    windows: [
      [0.95, 2.5],
      [6.95, 8.45],
    ],
    doors: [3.3, 6.05],
    bays: [
      [0.2, 2.5],
      [6.8, 9.05],
    ],
  },
  {
    middle: [6.62, 11.75],
    windows: [
      [1.3, 3.4],
      [4.25, 6.35],
      [12.1, 14.25],
      [15.05, 17.1],
    ],
    doors: [7.15, 11.25],
    bays: [
      [0.65, 6.4],
      [11.95, 17.2],
    ],
  },
];

/** Ribs with a lozenge between them, along the parapet. */
function frieze(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const many = Math.max(1, Math.round((r - l) / 1.45));
  const wide = (r - l) / many;

  for (let i = 0; i < many; i++) {
    const at = l + (i + 0.5) * wide;
    b.use(DEEP);

    for (const y of [10.32, 10.46, 10.6]) {
      patch(wall, [at - wide / 2 + 0.06, at - 0.2], [y, y + 0.06], 0.045);
      patch(wall, [at + 0.2, at + wide / 2 - 0.06], [y, y + 0.06], 0.045);
    }

    for (const [out, tone] of [
      [0.19, DEEP],
      [0.11, PALE],
    ]) {
      b.use(tone);
      sheet(
        wall,
        [
          [at - out, 10.49],
          [at, 10.49 - out],
          [at + out, 10.49],
          [at, 10.49 + out],
        ],
        tone === DEEP ? 0.045 : 0.05
      );
    }
  }
}

/** A ribbed block on the parapet, with a drop under it. */
function block(wall: Elevation, at: number, top: number, half = 0.33) {
  const { b } = wall;
  b.use(PALE);
  wall.block(around(at, half), [top - 0.86, top], 0.2, -0.5);
  wall.block(around(at, half + 0.05), [top - 0.12, top + 0.04], 0.25, -0.55);
  wall.block(around(at, half * 0.55), [top - 1.32, top - 0.86], 0.13);
  b.use(DEEP);

  for (let i = 0; i < 4; i++) {
    const y = top - 0.72 + i * 0.14;
    patch(wall, around(at, half - 0.06), [y, y + 0.055], 0.206);
  }
}

function front(
  wall: Elevation,
  glass: PaneBuilder,
  { middle, windows, doors, bays }: Front
) {
  const { b, length } = wall;

  const holes: Opening[] = [
    ...windows.map((u): Opening => ({ u, y: [5.45, 7.95] })),
    { u: doors, y: [DECK, 7.95] },
  ];

  b.use(BROWN);
  wall.skin([0, length], [4.25, TOP - 0.05], 0, holes, -0.24);

  for (const [i, hole] of holes.entries()) {
    const door = i === windows.length;
    sashes(wall, glass, hole, {
      v: -0.16,
      paint: door ? IRON : SASH,
      meet: 0,
      across: door ? 4 : 2,
      frame: door ? 0.06 : 0.09,
      lit: 0.9,
      glow: 0x74,
      seed: i + length,
    });

    if (door) continue;
    b.use(SASH);

    for (const y of [6.2, 7.2]) patch(wall, hole.u, around(y, 0.045), -0.125);
    patch(wall, around((hole.u[0] + hole.u[1]) / 2, 0.06), hole.y, -0.12);

    for (const k of [0.25, 0.75])
      patch(
        wall,
        around(hole.u[0] + (hole.u[1] - hole.u[0]) * k, 0.02),
        hole.y,
        -0.125
      );
  }

  // The hoods and sills that run right across each bay of windows.
  b.use(PALE);

  for (const span of bays) {
    wall.moulding(span, [
      [0, 8],
      [0.08, 8.02],
      [0.2, 8.14],
      [0.2, 8.26],
      [0, 8.34],
    ]);
    wall.block(span, [5.3, 5.44], 0.1);
  }

  for (const [i, u] of windows.entries())
    if (i % 2 && windows.length > 2)
      wall.block(
        around((windows[i - 1][1] + u[0]) / 2, 0.24),
        [5.5, 7.95],
        0.06
      );

  // The parapet, with its string course, up to the taller middle.
  for (const span of [
    [0, middle[0]],
    [middle[1], length],
  ] satisfies Span[]) {
    b.use(PALE);
    wall.moulding(
      span,
      [
        [0, 9.76],
        [0.14, 9.84],
        [0.14, 9.98],
        [0, 10.04],
      ],
      false
    );
    b.use(BROWN);
    wall.block(span, [10.16, TOP], 0.04, -0.4);
    b.use(PALE);
    wall.block(span, [TOP - 0.1, TOP], 0.1, -0.42);
    frieze(wall, [span[0] + 0.45, span[1] - 0.45]);
  }

  const half = (middle[0] + middle[1]) / 2;
  b.use(BROWN);
  wall.block(middle, [9.6, 11.46], 0.05, -0.4);
  wall.shape(
    [
      [middle[0] + 0.5, 11.46],
      [middle[1] - 0.5, 11.46],
      [half, 11.8],
    ],
    0.05,
    -0.4
  );
  b.use(PALE);
  wall.band(
    [
      [middle[0] + 0.45, 11.44],
      [half, 11.76],
      [middle[1] - 0.45, 11.44],
    ],
    0.12,
    0.12,
    -0.42
  );

  for (const at of [middle[0] + 0.3, middle[1] - 0.3]) block(wall, at, 11.62);
}

/** The empty frame on Cuba Street, for a sign, and Ghuznee Street's panels. */
function panels([cuba, ghuznee]: Elevation[]) {
  const { b } = cuba;
  const [l, r]: Span = [3.75, 5.55];
  const [low, high]: Span = [8.7, 10.95];
  b.use(DEEP);
  cuba.surround({ u: [l, r], y: [low, high] }, 0.05, 0.1, 0.04);
  cuba.block([l - 0.05, r + 0.05], [low - 0.05, low], 0.1, 0.04);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    for (const y of [low + 0.12, high - 0.12])
      for (const k of [0, 1])
        patch(
          cuba,
          around(u + side * (0.14 + k * 0.13), 0.02),
          around(y, 0.12),
          0.07
        );
  b.use(PALE);

  for (const u of [
    [7.3, 9.05],
    [9.3, 11.05],
  ] satisfies Span[]) {
    ghuznee.surround({ u, y: [8.75, 10.75] }, 0.07, 0.09, 0.04);
    ghuznee.block([u[0] - 0.07, u[1] + 0.07], [8.68, 8.75], 0.09, 0.04);
  }
}

/** The corner's two pilasters, and the block over them. */
function corner(b: ModelBuilder, [cuba, ghuznee]: Elevation[]) {
  const c = cuba.length;
  b.use(PALE);
  cuba.block([c - 0.62, c + 0.07], [-1.4, 9.9], 0.08);
  ghuznee.block([-0.07, 0.62], [-1.4, 9.9], 0.08);

  const line = moved(
    [cuba.place(c - 0.75, 0), cuba.place(c, 0), ghuznee.place(0.75, 0)],
    0
  );

  course(
    b,
    line,
    [
      [0, 9.7],
      [0.14, 9.72],
      [0.14, 10.98],
      [0.2, 11.02],
      [0.2, 11.14],
      [-0.5, 11.18],
    ],
    { back: -0.2 }
  );
  b.use(DEEP);

  for (const [wall, u] of [
    [cuba, [c - 0.62, c - 0.08]],
    [ghuznee, [0.08, 0.62]],
  ] as const) {
    for (let i = 0; i < 4; i++)
      patch(wall, u, [10.36 + i * 0.16, 10.42 + i * 0.16], 0.146);
    patch(wall, u, [8.35, 8.41], 0.086);
  }
}

function balcony(b: ModelBuilder) {
  const [start, turn, far] = LINE;
  const long = Math.hypot(far[0] - turn[0], far[1] - turn[1]);

  const line = moved(
    [
      start,
      turn,
      [
        turn[0] + ((far[0] - turn[0]) * END) / long,
        turn[1] + ((far[1] - turn[1]) * END) / long,
      ],
    ],
    0.2
  );

  const edge = edgeOf(line, EDGE - 0.2, CORNER);
  b.use(0x565656);
  span(b, line, edge, [DECK, DECK]);
  b.use(0x4a4a4a);
  span(b, line, edge, [DECK - 0.2, DECK - 0.2], false);
  b.use(IRON);
  fascia(b, line, edge, [DECK - 0.24, DECK + 0.03]);

  const runs = fronts(b, [line[0], ...edge, line[2]], 0);

  for (const [i, run] of runs.entries()) {
    const whole: Span = [0, run.length];
    run.row(whole, [FRINGE, DECK - 0.24], -0.02, 0.15, 0.07);
    run.row(whole, [DECK, RAIL], -0.02, 0.15, 0.024);
    run.block(whole, [RAIL, RAIL + 0.06], 0.02, -0.05);

    if (i === 0 || i === runs.length - 1) continue;

    // Posts from the footpath to the rail.
    const many = Math.max(1, Math.round(run.length / 2.9));

    for (let k = i === 1 ? 0 : 1; k <= many; k++) {
      const u = 0.05 + ((run.length - 0.1) * k) / many;
      run.block(around(u, 0.055), [-1.5, RAIL + 0.02], 0.01, -0.1, "upright");
    }
  }

  // Tables up there, and what people are left to sit on.
  for (const [i, run] of [runs[1], runs[3]].entries())
    for (let u = 1.4; u < run.length - 0.8; u += 2.1) {
      const chance = roll(Math.round(u * 10) + i * 71);
      b.use(chance > 0.5 ? 0x7a7a7a : 0x565656);
      run.block(around(u, 0.34), [DECK + 0.95, DECK + 1], -0.45, -1.1);
      run.block(around(u, 0.04), [DECK, DECK + 0.95], -0.74, -0.82, "upright");
      b.use(0x6a6a6a);
      run.block(
        around(u + 0.62, 0.17),
        [DECK + 0.62, DECK + 0.68],
        -0.5,
        -0.84
      );
      run.block(
        around(u + 0.62, 0.03),
        [DECK, DECK + 0.62],
        -0.62,
        -0.7,
        "upright"
      );
    }
}

/** A sloping black awning on a frame, over the doors to the balcony. */
function awning(wall: Elevation, [l, r]: Span, out: number, [low, high]: Span) {
  const { b } = wall;
  b.use(IRON);

  for (const up of [1, -1])
    wall.face(
      [
        [l, high - (up < 0 ? 0.05 : 0), 0.02],
        [r, high - (up < 0 ? 0.05 : 0), 0.02],
        [r, low - (up < 0 ? 0.05 : 0), out],
        [l, low - (up < 0 ? 0.05 : 0), out],
      ],
      [0, up, 0]
    );
  wall.block([l, r], [low - 0.22, low + 0.01], out + 0.02, out - 0.02);

  for (const u of [l, r - 0.07]) {
    wall.block([u, u + 0.07], [DECK, low], out - 0.04, out - 0.11, "upright");
    wall.face(
      [
        [u, high, 0.02],
        [u, low, out],
        [u, low - 0.2, out],
      ],
      [u === l ? -1 : 1, 0, 0]
    );
  }
}

function street(walls: Elevation[], glass: PaneBuilder) {
  const [cuba, ghuznee] = walls;
  const { b } = cuba;

  // Rows of small lights, just under the balcony.
  const small: Opening[][] = [
    [
      { u: [0.95, 3.55], y: [3.42, 4.1] },
      { u: [6.35, 8.85], y: [3.42, 4.1] },
    ],
    [
      { u: [0.8, 3.1], y: [3.42, 4.1] },
      { u: [3.9, 6.2], y: [3.42, 4.1] },
    ],
  ];

  const shown: Opening[][] = [
    [
      { u: [0.95, 3.75], y: [-0.4, 2.62] },
      { u: [4.1, 5.95], y: [-0.7, 2.62] },
      { u: [6.35, 8.98], y: [-0.4, 2.62] },
    ],
    [
      { u: [0.72, 3.1], y: [-0.42, 2.62] },
      { u: [3.2, 6.2], y: [-0.42, 2.62] },
    ],
  ];

  /** Steel windows in small squares, to the floor. */
  const steel: Opening[] = [
    { u: [7.05, 9.15], y: [-0.55, 3.9] },
    { u: [9.55, 11.35], y: [-0.85, 3.9] },
    { u: [12.2, 14.2], y: [0, 3.35] },
    { u: [15.05, 17.05], y: [-0.7, 3.35] },
  ];

  for (const [i, wall] of walls.entries()) {
    b.use(BROWN);
    wall.skin(
      [0, wall.length],
      [-1.5, 4.3],
      0,
      [...small[i], ...shown[i], ...(i ? steel : [])],
      -0.24
    );

    for (const [k, hole] of small[i].entries())
      sashes(wall, glass, hole, {
        v: -0.14,
        paint: IRON,
        meet: 0,
        across: 3,
        lit: 1,
        glow: 0x60,
        seed: 5 + k,
        frame: 0.05,
      });

    for (const [k, hole] of shown[i].entries())
      shopWindow(wall, glass, hole, {
        show: "tables",
        frame: IRON,
        across: 2,
        seed: 3 + i * 7 + k,
        glow: 0x78,
      });
  }

  for (const [k, hole] of steel.entries()) {
    sashes(ghuznee, glass, hole, {
      v: -0.14,
      paint: IRON,
      meet: 0,
      grid: k > 1 ? [6, 7] : [5, 8],
      lit: 1,
      glow: k > 1 ? 0x30 : 0x5c,
      seed: 20 + k,
      frame: 0.07,
    });
  }

  // A roller door, half down.
  b.use(DEEP);
  patch(ghuznee, [12.2, 14.2], [-0.95, 1.7], 0.02);
  b.use(BROWN);

  for (let i = 0; i < 9; i++)
    patch(ghuznee, [12.2, 14.2], [-0.7 + i * 0.26, -0.66 + i * 0.26], 0.025);

  // The restaurant's boards, one each side of the corner.
  for (const [wall, at] of [
    [cuba, cuba.length - 1.05],
    [ghuznee, 1.05],
  ] as const) {
    b.use(0xc0c0c0, 0x505050);
    wall.block(around(at, 0.95), [2.86, 3.12], 0.16, 0.05);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE);

  walls.forEach((wall, i) => front(wall, glass, SIDES[i]));
  panels(walls);
  corner(b, walls);
  balcony(b);
  awning(walls[0], [3.2, 6.85], 1.95, [7.2, 8]);
  awning(walls[1], [6.7, 11.45], 2.4, [6.95, 8.3]);
  street(walls, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const hallensteinCuba: Civic = {
  id: "hallenstein-cuba",
  name: "Hallenstein Brothers Building, Cuba Street",
  osm: 1027605029,
  site: [1748661.5, 5427163, 10.5],
  // The council's balcony, its rails and its awnings.
  gone: [{ outline: footway(LINE, 3.2), high: 8.7 }],
  create,
};

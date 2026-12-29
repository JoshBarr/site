import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import {
  balusters,
  broad,
  corbel,
  grey,
  hung,
  lapped,
  post,
} from "./thorndonParts";
import type { Civic } from "./types";

// The tower building of Queen Margaret College at 53 Hobson Street: a timber
// house of 1878 by Charles Tringham, with an Italian tower, and a verandah on
// four pairs of blue columns under a balcony.
//
// Its wings, its roofs and the rest of the school are the council's block of
// 2022. The tower, the verandah and the porch at the tower's foot are modelled,
// with the walls by them, off two photos on Wikimedia Commons (2023) and two on
// Heritage New Zealand's list: Vivienne Morrell's (2012) and Barbara Fill's of
// the tower (1985). Heights are the block's, and the council's photos from the
// air have the room on the roof.
//
// Guessed: the right-hand pair of the porch's columns and the door behind them,
// which a wing hides, the second bay under the verandah to the right of its
// first window, and the tower's back, taken to be the same as its front.

const WALL = 0xb0;
const CREAM = 0xc4c4c4;
const STONE = 0xa0a0a0;
const BLUE = 0x5a5a5a;
const RED = 0x686868;
const GUTTER = 0x4a4a4a;
const SHADE = 0x848484;
const JOINT = 0x808080;
const DECK = 0x868686;
const IRON = 0x929292;
const HEDGE = 0x545454;

const LOOK = { paint: CREAM, wide: 0.13, out: 0.05 };

/** So far along from the big wing's left corner, and so far to its front. */
const plan = (along: number, out: number): Place => {
  const p = along - 23.2;

  return [-0.559 * p + 0.829 * out, -0.829 * p - 0.559 * out];
};

/** A wall that faces the drive: metres along it are plan's. */
const facing = (b: ModelBuilder, out: number) =>
  new Elevation(b, plan(0, out), plan(24, out));

/** The big wing's front wall and its right-hand end. */
const WING = 26.06;
const WING_END = 15.52;
const EAVE = 9.42;

const FLOOR = 0.1;
const BEAM: Span = [3.88, 4.38];
const LEDGE = 4.6;
const RAIL = 5.58;

/** The verandah's beam: its two ends, and its front. */
const ENDS: Span = [1.14, 14.3];
const FRONT = 28.95;

const TOWER = { l: 14.66, r: 21.17, back: 12.8, front: 19.98 };
const CORNICE = 16.1;

/** A moulding that turns the corner at each end, from [out, up]s. */
function turned(
  e: Elevation,
  outline: readonly Span[],
  [l, r]: Span = [0, e.length]
) {
  for (let i = 1; i < outline.length; i++) {
    const [[v, y], [w, z]] = [outline[i - 1], outline[i]];

    e.face(
      [
        [l - v, y, v],
        [r + v, y, v],
        [r + w, z, w],
        [l - w, z, w],
      ],
      [0, v - w, z - y]
    );
  }
}

/** A block with a paler panel let into its face. */
function panelled(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  back = 0,
  edge = 0.14
) {
  e.b.use(STONE);
  e.block([l, r], [low, high], v, back, "upright");
  e.b.use(CREAM);
  strip(e, [l + edge, r - edge], [low + edge, high - edge], v + 0.012);
}

/** Corner blocks cut to look like stone. */
function quoins(e: Elevation, [l, r]: Span, [low, high]: Span) {
  const n = Math.round((high - low) / 0.42);
  const tall = (high - low) / n;
  e.b.use(STONE);

  for (let i = 0; i < n; i++)
    e.block(
      [l, r],
      [low + tall * i + 0.03, low + tall * (i + 1) - 0.03],
      0.06,
      0,
      "upright"
    );
}

function brackets(
  e: Elevation,
  [l, r]: Span,
  high: number,
  every: number,
  out = 0.38
) {
  const n = Math.max(Math.round((r - l) / every), 1);
  e.b.use(BLUE);

  for (let i = 0; i <= n; i++)
    corbel(e, l + ((r - l) * i) / n, [high - 0.44, high], out, 0.06);
}

/** A blue column with its white head, on a line `v` m out. */
function column(e: Elevation, u: number, v: number, foot = FLOOR) {
  const { b } = e;
  b.use(BLUE);
  post(e, [u, v], [foot, BEAM[0] - 0.16], 0.195, 10);
  b.use(CREAM);
  post(e, [u, v], [BEAM[0] - 0.18, BEAM[0] - 0.08], 0.235, 8);
  e.block(
    [u - 0.27, u + 0.27],
    [BEAM[0] - 0.08, BEAM[0]],
    v + 0.27,
    v - 0.27,
    "hung"
  );
}

/** What the columns carry on one side, with the gutter and the ledge over it. */
function beam(e: Elevation, span: Span) {
  const { b } = e;
  b.use(CREAM);
  turned(
    e,
    [
      [0, BEAM[0]],
      [0, BEAM[1]],
    ],
    span
  );
  e.face(
    [
      [span[0], BEAM[0], -0.5],
      [span[1], BEAM[0], -0.5],
      [span[1], BEAM[0], 0],
      [span[0], BEAM[0], 0],
    ],
    [0, -1, 0]
  );
  b.use(JOINT);
  strip(e, span, [BEAM[0] + 0.08, BEAM[0] + 0.105], 0.012);
  b.use(SHADE);
  turned(
    e,
    [
      [0, BEAM[1] - 0.06],
      [0.2, BEAM[1]],
      [0.3, BEAM[1] + 0.06],
    ],
    span
  );
  b.use(GUTTER);
  turned(
    e,
    [
      [0.3, BEAM[1] + 0.06],
      [0.32, LEDGE - 0.03],
      [0, LEDGE],
    ],
    span
  );
}

/** A balustrade from pier to pier, `v` m out: red balusters under a rail. */
function balustrade(e: Elevation, piers: readonly Span[], v: number) {
  const { b } = e;

  for (const [l, r] of piers) {
    panelled(e, [l, r], [LEDGE, RAIL - 0.12], v, v - 0.3, 0.2);
    b.use(STONE);
    e.block([l - 0.04, r + 0.04], [RAIL - 0.12, RAIL], v + 0.05, v - 0.35);
  }

  for (let i = 1; i < piers.length; i++) {
    const run: Span = [piers[i - 1][1], piers[i][0]];
    b.use(CREAM);
    e.moulding(
      run,
      [
        [v - 0.24, LEDGE + 0.2],
        [v - 0.02, LEDGE + 0.2],
        [v - 0.02, LEDGE + 0.29],
        [v - 0.24, LEDGE + 0.29],
      ],
      false
    );
    e.row(run, [LEDGE, LEDGE + 0.2], v - 0.06, 0.2, 0.1);
    b.use(STONE);
    e.moulding(
      run,
      [
        [v - 0.27, RAIL - 0.2],
        [v, RAIL - 0.2],
        [v, RAIL - 0.05],
        [v - 0.27, RAIL - 0.05],
      ],
      false
    );
    b.use(RED);
    balusters(e, run, [LEDGE + 0.29, RAIL - 0.2], v - 0.13, 0.19, 0.062);
  }
}

/**
 * Two pairs of round-headed windows on a side of the tower, and its panels: the
 * `rear` is only seen from a long way off.
 */
function storey(e: Elevation, glass: PaneBuilder, rear: boolean) {
  const { b } = e;
  const long = e.length;
  const middle = long / 2;

  const piers: Span[] = [
    [-0.08, 0.92],
    [middle - 0.43, middle + 0.43],
    [long - 0.92, long + 0.08],
  ];

  const bays = [(0.92 + middle - 0.43) / 2, (long - 0.92 + middle + 0.43) / 2];

  const windows = bays.flatMap((u) =>
    [-0.41, 0.41].map((off): Opening => ({
      u: [u + off - 0.27, u + off + 0.27],
      y: [11.96, 14.16],
      rise: 0.26,
    }))
  );

  b.use(CREAM);
  e.skin([0, long], [10.28, CORNICE], 0, windows, -0.1);

  for (const [i, hole] of windows.entries())
    hung(e, glass, hole, {
      ...LOOK,
      wide: 0,
      sill: 0,
      v: -0.1,
      glow: 0x40 + i * 6,
    });

  for (const u of bays) {
    b.use(CREAM);

    for (const off of [-0.78, 0, 0.78]) {
      e.block(
        [u + off - 0.075, u + off + 0.075],
        [11.96, 14.3],
        0.05,
        0,
        "upright"
      );
      e.block(
        [u + off - 0.09, u + off + 0.09],
        [11.26, 11.78],
        0.06,
        0,
        "upright"
      );
    }

    b.use(STONE);
    e.block([u - 0.9, u + 0.9], [14.3, 14.36], 0.07);
    e.block([u - 0.9, u + 0.9], [14.44, 14.52], 0.1);
    e.surround(
      { u: [u - 0.6, u + 0.6], y: [14.52, 15.12], rise: 0.6 },
      0.2,
      0.09
    );
    e.disc(u, 14.86, 0.29, 0.07, { sides: 14, back: 0 });
    b.use(CREAM);
    e.disc(u, 14.86, 0.19, 0.08);
    e.block([u - 0.1, u + 0.1], [15.12, 15.52], 0.14);
    b.use(JOINT);

    for (let i = 0; i < (rear ? 0 : 9); i++) {
      const angle = (Math.PI * (i + 0.5)) / 9;

      if (i !== 4)
        e.disc(
          u + Math.cos(angle) * 0.7,
          14.52 + Math.sin(angle) * 0.7,
          0.045,
          0.1,
          { sides: 4 }
        );
    }
  }

  for (const [l, r] of piers) {
    const u = (l + r) / 2;
    panelled(e, [l, r], [11.94, 15.52], 0.08, 0, 0.17);
    b.use(STONE);
    e.shape(
      [
        [u, 13.05],
        [u + 0.4, 13.65],
        [u, 14.25],
        [u - 0.4, 13.65],
      ],
      0.14,
      0.09
    );
    b.use(CREAM);
    e.face(
      [
        [u, 13.38, 0.15],
        [u + 0.18, 13.65, 0.15],
        [u, 13.92, 0.15],
        [u - 0.18, 13.65, 0.15],
      ],
      [0, 0, 1]
    );
    panelled(e, [l, r], [11.24, 11.8], 0.1);
    panelled(e, [l, r], [10.42, 11], 0.1);
  }

  b.use(STONE);

  for (const outline of [
    [
      [0, 10.28],
      [0.12, 10.3],
      [0.12, 10.4],
      [0, 10.44],
    ],
    [
      [0, 10.96],
      [0.12, 11],
      [0.24, 11.1],
      [0.24, 11.18],
      [0, 11.27],
    ],
    [
      [0, 11.76],
      [0.14, 11.82],
      [0.14, 11.92],
      [0, 11.97],
    ],
    [
      [0, 15.5],
      [0.13, 15.54],
      [0.13, 15.62],
      [0, 15.65],
    ],
  ] satisfies Span[][])
    turned(e, outline);

  brackets(e, [0.06, long - 0.06], CORNICE, rear ? 0.8 : 0.62);
  b.use(SHADE);
  turned(e, [
    [0, CORNICE],
    [0.42, CORNICE],
  ]);
  b.use(CREAM);
  turned(e, [
    [0.42, CORNICE],
    [0.42, 16.2],
    [0.52, 16.28],
    [0.52, 16.42],
    [-0.8, 16.46],
  ]);
}

/** The balustrade round the tower's top, with a leaf at each corner. */
function crown(e: Elevation) {
  const { b } = e;
  const long = e.length;
  const middle = long / 2;
  const [v, back] = [-0.26, -0.6];
  const [low, high] = [16.42, 17.66];
  const corner = 0.98;

  // Each side has the pier at its own left end, and the next side the other.
  b.use(STONE);
  e.block([0.26, corner], [low, high - 0.14], v, -corner);
  e.block([0.2, corner + 0.06], [high - 0.14, high], v + 0.06, -corner - 0.06);
  panelled(e, [middle - 0.4, middle + 0.4], [low, high - 0.2], v, back, 0.18);
  b.use(STONE);
  e.block(
    [middle - 0.45, middle + 0.45],
    [high - 0.2, high - 0.06],
    v + 0.05,
    back - 0.04
  );
  b.use(CREAM);

  for (const [l, r] of [
    [0.26, corner],
    [long - corner, long - 0.26],
  ] satisfies Span[])
    strip(e, [l + 0.16, r - 0.16], [low + 0.2, high - 0.32], v + 0.012);

  for (const run of [
    [corner, middle - 0.4],
    [middle + 0.4, long - corner],
  ] satisfies Span[]) {
    b.use(STONE);
    e.block(run, [low, low + 0.2], v - 0.03, back + 0.03);
    e.block(run, [high - 0.36, high - 0.18], v, back);
    b.use(RED);
    balusters(e, run, [low + 0.2, high - 0.36], v - 0.17, 0.25, 0.075);
  }

  // Half of a leaf on each side of a corner, its back to the corner's edge.
  b.use(CREAM);

  for (const [u, way] of [
    [0.3, 1],
    [long - 0.3, -1],
  ])
    for (const side of [1, -1]) {
      const leaf: Span[] = [
        [0, 0],
        [0.6, 0],
        [0.52, 0.2],
        [0.42, 0.34],
        [0.4, 0.62],
        [0.24, 0.94],
        [0, 1.12],
      ];

      e.face(
        leaf.map(([p, y]) => [
          u + way * p,
          high + y,
          side > 0 ? v - 0.03 : v - 0.2,
        ]),
        [0, 0, side]
      );

      if (side > 0)
        for (let i = 2; i < leaf.length; i++) {
          const [[p, y], [q, z]] = [leaf[i - 1], leaf[i]];
          e.face(
            [
              [u + way * p, high + y, v - 0.03],
              [u + way * q, high + z, v - 0.03],
              [u + way * q, high + z, v - 0.2],
              [u + way * p, high + y, v - 0.2],
            ],
            [way, 0.5, 0]
          );
        }
    }
}

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const { l, r, back, front } = TOWER;
  const e = new Elevation(b, plan(l, front), plan(r, front));

  const sides = [
    e,
    new Elevation(b, plan(l, back), plan(l, front)),
    new Elevation(b, plan(r, front), plan(r, back)),
    new Elevation(b, plan(r, back), plan(l, back)),
  ];

  for (const [i, side] of sides.entries()) {
    storey(side, glass, i === 3);
    crown(side);
  }

  for (const side of sides.slice(1))
    lapped(side, [8.6, 10.28], [0, side.length], WALL);

  // Under a pediment, the window over the porch.
  const at = 18.1 - l;

  const lights: Opening[] = [
    { u: [at - 1.13, at - 0.68], y: [6.55, 8.85] },
    { u: [at - 0.48, at + 0.48], y: [6.55, 8.85] },
    { u: [at + 0.68, at + 1.13], y: [6.55, 8.85] },
  ];

  const door: Opening = { u: [at - 0.5, at + 0.5], y: [FLOOR, 2.95] };

  const beside: Opening[] = [
    { u: [at - 1.05, at - 0.7], y: [0.95, 2.95] },
    { u: [at + 0.7, at + 1.05], y: [0.95, 2.95] },
  ];

  broad(e, [LEDGE - 0.1, 10.28], [0.7, e.length], WALL, {
    seed: 11,
    holes: lights,
  });
  lapped(e, [-1.2, LEDGE - 0.1], [0.7, e.length], WALL, {
    holes: [door, ...beside],
  });

  for (const hole of lights)
    hung(e, glass, hole, { ...LOOK, wide: 0, glow: 0x70, steady: true });

  b.use(CREAM);

  for (const [p, q] of [
    [at - 1.32, at - 1.13],
    [at - 0.68, at - 0.48],
    [at + 0.48, at + 0.68],
    [at + 1.13, at + 1.32],
  ] satisfies Span[])
    e.block([p, q], [6.5, 9], 0.07);

  e.block([at - 1.32, at + 1.32], [8.85, 9.08], 0.07);
  e.block([at - 1.42, at + 1.42], [6.4, 6.55], 0.16);
  b.use(STONE);
  e.block([at - 1.6, at + 1.6], [9.32, 9.46], 0.34);

  for (const way of [-1, 1])
    e.band(
      way < 0
        ? [
            [at - 1.62, 9.46],
            [at, 10.02],
          ]
        : [
            [at, 10.02],
            [at + 1.62, 9.46],
          ],
      0.15,
      0.34
    );

  b.use(CREAM);
  e.shape(
    [
      [at - 1.5, 9.46],
      [at + 1.5, 9.46],
      [at, 10.02],
    ],
    0.12
  );
  b.use(BLUE);

  for (const u of [-1.36, -0.58, 0.58, 1.36])
    corbel(e, at + u, [8.84, 9.32], 0.3, 0.075);

  // The door, in panels, with glass over it and to each side.
  for (const hole of beside)
    hung(e, glass, hole, {
      ...LOOK,
      wide: 0.1,
      rows: [3, 2],
      across: [2, 2],
      glow: 0x90,
      steady: true,
    });

  hung(
    e,
    glass,
    { u: door.u, y: [2.35, 2.95] },
    { ...LOOK, meet: 0, sill: 0, glow: 0x90, steady: true }
  );
  b.use(CREAM);
  strip(e, door.u, [FLOOR, 2.35], 0.02);
  b.use(SHADE);

  for (const [p, q] of [
    [at - 0.4, at - 0.06],
    [at + 0.06, at + 0.4],
  ] satisfies Span[])
    for (const y of [
      [0.3, 0.95],
      [1.1, 2.2],
    ] satisfies Span[])
      strip(e, [p, q], y, 0.032);

  // The low roof in the middle of the tower's top.
  const [p, q] = [plan(16.66, 15.18), plan(19.21, 17.68)];
  const [s, t] = [plan(19.21, 15.18), plan(16.66, 17.68)];
  b.use(IRON);
  b.loft(
    [16.4, 17.96].map((y) => [p, s, q, t].map(([x, z]) => [x, y, z])),
    { caps: true }
  );

  b.use(CREAM);
  post(facing(b, 19.05), [18, 0], [16.4, 22.4], 0.05, 6);
}

/** A bay with a slanting light to each side of its front, floor to beam. */
function bay(e: Elevation, glass: PaneBuilder, l: number, seed: number) {
  const { b } = e;
  const deep = 0.82;

  const corners = [
    e.place(l, 0),
    e.place(l + 1.08, deep),
    e.place(l + 2.76, deep),
    e.place(l + 3.84, 0),
  ];

  for (let i = 1; i < corners.length; i++) {
    const f = new Elevation(b, corners[i - 1], corners[i]);
    const wide = f.length;
    const half = i === 2 ? 0.51 : 0.4;

    const hole: Opening = {
      u: [wide / 2 - half, wide / 2 + half],
      y: [0.72, 3.4],
    };

    b.use(CREAM);
    f.skin([0, wide], [FLOOR, BEAM[0]], 0, [hole], -0.06);
    hung(f, glass, hole, {
      ...LOOK,
      wide: 0.15,
      v: -0.02,
      out: 0.07,
      across: [2, 2],
      rows: [2, 2],
      glow: seed ? 0x38 : 0x78,
      steady: true,
    });
    b.use(CREAM);
    f.block([-0.04, wide + 0.04], [3.68, BEAM[0]], 0.1);
    f.block([-0.03, wide + 0.03], [FLOOR, 0.34], 0.06);
  }
}

/** The wall under the verandah, its floor and the steps up to it. */
function verandah(b: ModelBuilder, glass: PaneBuilder) {
  const wall = facing(b, WING);
  lapped(wall, [-1.6, LEDGE], [0, WING_END], WALL);
  bay(wall, glass, 2.35, 0);
  bay(wall, glass, 8.8, 1);
  b.use(CREAM);

  for (const [l, r] of [
    [1.14, 1.56],
    [13.88, 14.3],
  ] satisfies Span[]) {
    wall.block([l, r], [FLOOR, 3.7], 0.14);
    wall.block([l - 0.05, r + 0.05], [3.7, BEAM[0]], 0.2);
  }

  const e = facing(b, FRONT);
  const back = WING - FRONT;

  for (const u of [1.37, 2.12, 5.4, 6.12, 9.27, 10, 13.16, 13.9])
    column(e, u, -0.25, FLOOR + 0.05);

  // A block under each pair, on the low wall that holds up the floor.
  b.use(STONE);

  for (const u of [1.745, 5.76, 9.635, 13.53])
    e.block([u - 0.66, u + 0.66], [-0.05, FLOOR + 0.05], 0.06, -0.56);

  b.use(CREAM);
  e.block([1.1, 14.36], [-1.9, -0.03], 0.02, back);
  b.use(STONE);
  e.block([1.05, 14.41], [-0.08, 0], 0.07, back);
  b.use(DECK);
  e.block([1.14, 14.3], [0, FLOOR - 0.01], 0, back);

  beam(e, ENDS);
  const left = new Elevation(b, plan(ENDS[0], WING), plan(ENDS[0], FRONT));
  const right = new Elevation(b, plan(ENDS[1], FRONT), plan(ENDS[1], WING));
  beam(left, [0, left.length]);
  beam(right, [0, right.length]);

  b.use(SHADE);
  e.face(
    [
      [ENDS[0], BEAM[0] + 0.05, back],
      [ENDS[1], BEAM[0] + 0.05, back],
      [ENDS[1], BEAM[0] + 0.05, 0],
      [ENDS[0], BEAM[0] + 0.05, 0],
    ],
    [0, -1, 0]
  );
  b.use(DECK);
  e.face(
    [
      [ENDS[0], LEDGE, back],
      [ENDS[1], LEDGE, back],
      [ENDS[1], LEDGE, 0],
      [ENDS[0], LEDGE, 0],
    ],
    [0, 1, 0]
  );

  balustrade(
    e,
    [
      [1.04, 2.17],
      [5.3, 6.42],
      [9.43, 10.54],
      [13.56, 14.4],
    ],
    0.1
  );
  balustrade(
    left,
    [
      [0.05, 0.95],
      [1.8, 3.07],
    ],
    0.1
  );
  balustrade(
    right,
    [
      [-0.1, 0.9],
      [2.1, 2.97],
    ],
    0.1
  );

  // Steps down to the drive, between low walls with a pier at each end.
  const [foot, middle, half] = [-1.5, 7.6, 0.66];
  const risers = 6;
  b.use(DECK);

  for (let i = 1; i <= risers; i++)
    e.block(
      [middle - half, middle + half],
      [foot, FLOOR - (i * (FLOOR + 1.3)) / (risers + 1)],
      0.02 + i * 0.28,
      0.02 + (i - 1) * 0.28,
      "upright"
    );

  for (let i = 1; i <= risers; i++) {
    const y = FLOOR - (i * (FLOOR + 1.3)) / (risers + 1);
    e.face(
      [
        [middle - half, y, 0.02 + (i - 1) * 0.28],
        [middle + half, y, 0.02 + (i - 1) * 0.28],
        [middle + half, y, 0.02 + i * 0.28],
        [middle - half, y, 0.02 + i * 0.28],
      ],
      [0, 1, 0]
    );
  }

  for (const way of [-1, 1]) {
    const u = middle + way * (half + 0.2);
    const [l, r] = [u - 0.2, u + 0.2];
    b.use(CREAM);
    e.moulding(
      [l + 0.06, r - 0.06],
      [
        [1.6, foot],
        [1.6, -0.55],
        [0.3, 0.4],
        [0.3, foot],
      ]
    );

    for (const [v, w, top] of [
      [0.42, 0, 0.55],
      [2.05, 1.55, -0.35],
    ]) {
      b.use(CREAM);
      e.block([l, r], [foot, top], v, w);
      b.use(STONE);
      e.block([l - 0.05, r + 0.05], [top, top + 0.09], v + 0.05, w - 0.05);
    }
  }

  // Box hedges along the foot of it.
  b.use(HEDGE);
  e.block([1.3, 6.3], [-1.9, -0.72], 0.6, 0.14);
  e.block([8.9, 14.2], [-1.9, -0.72], 0.6, 0.14);
}

/** The boarded room on the balcony, and its roof up to the wing's eave. */
function sunroom(b: ModelBuilder, glass: PaneBuilder) {
  const front = 28.2;
  const [l, r] = [1.9, 14.28];
  const high = 7.82;
  const e = facing(b, front);

  const light = (from: number, to: number): Opening => ({
    u: [from, to],
    y: [5.9, 7.46],
  });

  const windows = [
    light(2.85, 3.54),
    light(3.7, 4.38),
    light(4.55, 5.21),
    light(7.07, 7.76),
    light(8.78, 9.46),
    light(11.17, 11.82),
    light(11.98, 12.62),
    light(12.78, 13.4),
  ];

  broad(e, [LEDGE, high], [l, r], WALL, { seed: 31, holes: windows });

  for (const [i, hole] of windows.entries())
    hung(e, glass, hole, {
      ...LOOK,
      wide: 0.08,
      meet: 0,
      sill: 0,
      glow: 0x50 + ((i * 5) % 7) * 8,
    });

  b.use(CREAM);

  for (const [p, q] of [
    [2.68, 5.38],
    [6.9, 7.93],
    [8.61, 9.63],
    [11, 13.57],
  ])
    e.block([p, q], [5.76, 5.86], 0.14);

  b.use(STONE);
  e.block([l - 0.03, l + 0.24], [LEDGE, high], 0.05);
  b.use(CREAM);
  e.block([r - 0.16, r + 0.03], [LEDGE, high], 0.05);

  // Its two ends, each with a wide window of small panes.
  const deep = front - WING;

  const ends = [
    new Elevation(b, plan(l, WING), plan(l, front)),
    new Elevation(b, plan(r, front), plan(r, WING)),
  ];

  for (const end of ends) {
    const hole: Opening = { u: [0.35, deep - 0.45], y: [5.8, 7.46] };
    lapped(end, [LEDGE, high], [0, deep], WALL, { holes: [hole] });
    hung(end, glass, hole, {
      ...LOOK,
      meet: 0,
      across: [1, 5],
      rows: [1, 4],
      glow: 0x68,
    });
  }

  // The gutter, and the roof.
  const [p, q] = [l - 0.18, r + 0.2];
  b.use(CREAM);
  e.block([p, q], [high - 0.02, high + 0.12], 0.24, -0.1);
  b.use(GUTTER);
  e.block([p, q], [high + 0.12, high + 0.28], 0.32, 0.1);
  b.use(IRON);
  const top = 8.6;
  e.face(
    [
      [p, high + 0.28, 0.3],
      [q, high + 0.28, 0.3],
      [q, top, -deep],
      [p, top, -deep],
    ],
    [0, 1, 0.2]
  );
  b.use(grey(WALL));

  for (const [u, side] of [
    [p, -1],
    [q, 1],
  ])
    e.face(
      [
        [u, high, 0.24],
        [u, high + 0.28, 0.3],
        [u, top, -deep],
        [u, high, -deep],
      ],
      [side, 0, 0]
    );
}

/** The big wing's walls by the verandah, and the brackets under its eave. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, WING);
  lapped(e, [LEDGE, EAVE], [0, WING_END], WALL);
  quoins(e, [0, 0.72], [LEDGE + 0.1, 8.8]);
  quoins(e, [0, 0.72], [-1.2, LEDGE - 0.1]);
  quoins(e, [WING_END - 0.62, WING_END], [-1, 8.8]);
  brackets(e, [0.1, WING_END - 0.1], EAVE, 0.96);

  const left = new Elevation(b, plan(-0.03, 24.3), plan(-0.03, WING));
  lapped(left, [-1.6, EAVE], [0, left.length], WALL);
  quoins(left, [left.length - 0.72, left.length], [-1.2, 8.8]);
  brackets(left, [0.2, left.length - 0.1], EAVE, 0.6);

  const right = new Elevation(
    b,
    plan(WING_END, WING),
    plan(WING_END, TOWER.front)
  );

  lapped(right, [-1.3, EAVE], [0, right.length], WALL);
  quoins(right, [0, 0.62], [-1, 8.8]);
  brackets(right, [0.1, right.length - 0.7], EAVE, 0.8);

  b.use(CREAM);

  for (const u of [1.05, 2.3])
    right.block([u - 0.045, u + 0.045], [-1, EAVE], 0.14, 0.05, "upright");

  // The room on the roof, with windows most of the way round.
  const upper: [Elevation, number][] = [
    [new Elevation(b, plan(7.39, 18.52), plan(14.6, 18.52)), 6],
    [new Elevation(b, plan(7.36, 13.64), plan(7.36, 18.52)), 4],
  ];

  for (const [f, n] of upper) {
    const step = (f.length - 0.4) / n;

    const holes = Array.from({ length: n }, (_, i): Opening => ({
      u: [0.2 + step * i + 0.08, 0.2 + step * (i + 1) - 0.08],
      y: [11.35, 12.55],
    }));

    b.use(CREAM);
    f.skin([0, f.length], [9.5, 12.86], 0.02, holes, -0.05);

    for (const hole of holes)
      hung(f, glass, hole, {
        ...LOOK,
        wide: 0,
        sill: 0,
        meet: 0,
        across: [1, 3],
        rows: [1, 3],
        glow: 0x58,
      });

    b.use(CREAM);
    f.block([-0.3, f.length], [12.82, 13.08], 0.32);
  }
}

/** The porch at the tower's foot, with the school's bell hung in it. */
function porch(b: ModelBuilder) {
  const [l, r] = [WING_END + 0.02, 20.38];
  const out = 22.6;
  const e = facing(b, out);
  const back = TOWER.front - out;
  const [p, q] = [l, r - 0.12];

  b.use(STONE);
  e.block([l, r], [-1.4, FLOOR - 0.02], 0.1, back);
  b.use(DECK);
  e.block([l + 0.3, r - 0.3], [-1.4, FLOOR - 0.2], 0.45, 0.1);
  e.block([l + 0.3, r - 0.3], [-1.4, FLOOR - 0.4], 0.8, 0.45);

  for (const u of [p + 0.36, p + 1.1, q - 1.1, q - 0.36]) column(e, u, -0.27);

  beam(e, [p, q]);
  const right = new Elevation(b, plan(q, out), plan(q, TOWER.front));
  beam(right, [0, right.length]);

  for (const [tone, y, way] of [
    [SHADE, BEAM[0] + 0.05, -1],
    [DECK, LEDGE, 1],
  ]) {
    b.use(tone);
    e.face(
      [
        [p, y, back],
        [q, y, back],
        [q, y, 0],
        [p, y, 0],
      ],
      [0, way, 0]
    );
  }

  balustrade(
    e,
    [
      [p, p + 0.95],
      [q - 0.85, q + 0.1],
    ],
    0.1
  );
  balustrade(
    right,
    [
      [-0.1, 0.85],
      [right.length - 0.6, right.length],
    ],
    0.1
  );

  const at = p + 0.73;
  b.use(BLUE);
  e.block([at - 0.02, at + 0.02], [2.5, BEAM[0]], -0.25, -0.29, "upright");

  const ring = (y: number, size: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2;

      return e.at([
        at + Math.cos(angle) * size,
        y,
        -0.27 + Math.sin(angle) * size,
      ]);
    });

  b.loft([ring(2.18, 0.16), ring(2.28, 0.11), ring(2.52, 0.07)]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  tower(b, glass);
  verandah(b, glass);
  sunroom(b, glass);
  wing(b, glass);
  porch(b);

  return { solid: b.build(), glass: glass.build() };
}

const outline = ([l, r]: Span, [back, front]: Span): Place[] => [
  plan(l, back),
  plan(r, back),
  plan(r, front),
  plan(l, front),
];

export const queenMargaret: Civic = {
  id: "queen-margaret",
  name: "Queen Margaret College Tower Building",
  osm: 222468070,
  site: [1749083.7, 5429470.5, 15.9],
  gone: [
    { outline: outline([0.92, 14.6], [25.95, 29.23]), high: 8.4 },
    { outline: outline([14.4, 20.5], [19.7, 22.9]), high: 5.7 },
    { outline: outline([14.2, 21.6], [12.35, 20.42]), high: 18.2 },
  ],
  create,
};

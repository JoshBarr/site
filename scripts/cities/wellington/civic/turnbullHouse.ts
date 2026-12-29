import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Turnbull House: the brick house William Turnbull drew for Alexander Turnbull
// and his library, of 1916. The council's block is roofs and gables with
// hardly a wall under them, so this is the whole of it.
//
// Its plan and its heights are the block's, and its fronts are off photos on
// Wikimedia Commons of the east side and the porch, and the council's of the
// others. It's been wrapped in scaffolding since, and this leaves that off.
// The back was seldom photographed: its windows are guessed.

const BRICK = 0x686868;
const STONE = 0x888888;
const WORN = 0x767676;
const SLATE = 0x505050;
const TIMBER = 0xc0c0c0;
const IRON = 0x3c3c3c;
const DOOR = 0x3e3e3e;
const STEP = 0x8c8c8c;

const GROUND = -3;

/** The house's own axes: east along its north front, and south from it. */
const EAST: Place = [0.9866, 0.163];

const at = (p: number, q: number): Place => [
  -9.3 + p * EAST[0] - q * EAST[1],
  -8.5 + p * EAST[1] + q * EAST[0],
];

const over = (p: number, q: number, y: number): Vec => {
  const [x, z] = at(p, q);

  return [x, y, z];
};

/** A flat piece of roof, from [east, south, up]s. */
function slope(
  b: ModelBuilder,
  ...corners: (readonly [number, number, number])[]
) {
  const [p, q, y] = [0, 1, 2].map(
    (k) => corners.reduce((sum, c) => sum + c[k], 0) / corners.length
  );

  b.polygon(
    over(p, q, y - 9),
    corners.map((c) => over(...c))
  );
}

interface Window {
  /** Its middle and its width. */
  u: number;
  wide: number;
  y: Span;
  /** What's over it: a ledge, or one with a half round on it. */
  hood?: "ledge" | "round";
  lit?: number;
}

const hole = ({ u, wide, y }: Window): Opening => ({
  u: [u - wide / 2, u + wide / 2],
  y,
});

/** Small white panes, in a stone frame that's bonded into the bricks. */
function windowed(e: Elevation, glass: PaneBuilder, window: Window, v = 0) {
  const { b } = e;
  const { u, wide, y, hood, lit = 0.4 } = window;
  const opening = hole(window);
  const [l, r] = opening.u;

  e.glaze(glass, opening, {
    v: v - 0.1,
    across: Math.max(2, Math.round(wide / 0.36)),
    rise: 0.36,
    lit,
  });

  // A white post between its casements, and a rail across a tall one.
  b.use(TIMBER);

  for (let i = 1; i < Math.round(wide / 0.75); i++) {
    const post = l + (wide * i) / Math.round(wide / 0.75);
    e.block([post - 0.05, post + 0.05], y, v - 0.04, v - 0.1, "upright");
  }

  if (y[1] - y[0] > 1.7) {
    const rail = y[0] + (y[1] - y[0]) * 0.55;
    e.block([l, r], [rail - 0.05, rail + 0.05], v - 0.03, v - 0.1);
  }

  b.use(STONE);
  e.surround(opening, 0.17, v + 0.05, v);
  e.block([l - 0.26, r + 0.26], [y[0] - 0.2, y[0]], v + 0.14, v);

  for (const edge of [-1, 1])
    for (let i = 0; y[0] + 0.3 + i * 0.8 < y[1]; i++) {
      const from = u + edge * (wide / 2 + 0.17);
      const to = from + edge * 0.17;

      e.face(
        [
          [from, y[0] + 0.2 + i * 0.8, v + 0.04],
          [to, y[0] + 0.2 + i * 0.8, v + 0.04],
          [to, y[0] + 0.55 + i * 0.8, v + 0.04],
          [from, y[0] + 0.55 + i * 0.8, v + 0.04],
        ],
        [0, 0, 1]
      );
    }

  if (!hood) return;

  const foot = y[1] + 0.22;
  b.use(WORN);
  e.moulding(
    [l - 0.42, r + 0.42],
    [
      [v, foot],
      [v + 0.28, foot + 0.12],
      [v + 0.28, foot + 0.26],
      [v, foot + 0.32],
    ]
  );

  if (hood === "ledge") return;

  const round = Array.from({ length: 7 }, (_, i): Span => {
    const angle = Math.PI - (i / 6) * Math.PI;

    return [u + Math.cos(angle) * 0.36, foot + 0.3 + Math.sin(angle) * 0.36];
  });

  b.use(STONE);
  e.band(round, 0.15, v + 0.14, v, false);
  e.shape(round, v + 0.03, v);
}

/** A ball on a post, on a gable's peak. */
function finial(b: ModelBuilder, [x, z]: Place, y: number) {
  b.use(WORN);
  b.loft(
    [
      [0.13, 0],
      [0.09, 0.28],
      [0.17, 0.42],
      [0.17, 0.56],
      [0.04, 0.72],
    ].map(([radius, up]) =>
      Array.from({ length: 6 }, (_, i): Vec => {
        const angle = (i / 6) * Math.PI * 2;

        return [
          x + Math.cos(angle) * radius,
          y + up,
          z + Math.sin(angle) * radius,
        ];
      })
    )
  );
}

/**
 * A brick wall with windows in it, and gables over it with stone copings:
 * each a line of [along, up]s from one shoulder over its peak to the other.
 */
function front(
  e: Elevation,
  glass: PaneBuilder,
  {
    wall: [l, r, top],
    gables = [],
    windows = [],
    slits = [],
    low = GROUND,
    thick = 0.4,
  }: {
    wall: readonly [from: number, to: number, top: number];
    gables?: readonly (readonly Span[])[];
    windows?: readonly Window[];
    /** Narrow stone loops high in a gable: along, and from the foot up. */
    slits?: readonly (readonly [number, number, number])[];
    low?: number;
    thick?: number;
  }
) {
  const { b } = e;
  b.use(BRICK);
  e.skin([l, r], [low, top], 0, windows.map(hole), -0.16);

  for (const line of gables) {
    const [first, last] = [line[0], line[line.length - 1]];
    b.use(BRICK);

    for (const [v, facing] of [
      [0, 1],
      [-thick, -1],
    ])
      e.face(
        [
          [first[0], top, v],
          ...line.map(([u, y]) => [u, y, v] as const),
          [last[0], top, v],
        ],
        [0, 0, facing]
      );

    b.use(STONE);
    e.band(line, 0.16, 0.1, -thick - 0.05);

    const peak = line.reduce((best, p) => (p[1] > best[1] ? p : best));
    finial(b, e.place(peak[0], -thick / 2), peak[1] + 0.12);
  }

  for (const window of windows) windowed(e, glass, window);

  for (const [u, from, to] of slits) {
    b.use(STONE);
    e.block([u - 0.14, u + 0.14], [from, to], 0.05, 0);
    e.block([u - 0.27, u + 0.27], [from, from + 0.2], 0.05, 0);
    e.block([u - 0.27, u + 0.27], [to - 0.3, to - 0.1], 0.05, 0);
    b.use(DOOR);
    e.face(
      [
        [u - 0.05, from + 0.25, 0.06],
        [u + 0.05, from + 0.25, 0.06],
        [u + 0.05, to - 0.35, 0.06],
        [u - 0.05, to - 0.35, 0.06],
      ],
      [0, 0, 1]
    );
  }
}

/**
 * A stone bay round its corners, left to right as it's seen: windows on each
 * floor, brick between them and in the parapet.
 */
function bay(
  b: ModelBuilder,
  glass: PaneBuilder,
  corners: readonly Place[],
  floors: readonly Span[],
  top: number
) {
  for (let i = 1; i < corners.length; i++) {
    const e = new Elevation(b, corners[i - 1], corners[i]);
    const long = e.length;
    const wide = long - 0.56;

    const windows = floors.flatMap((y): Window[] =>
      wide > 0.4 ? [{ u: long / 2, wide, y }] : []
    );

    const head = top - 0.75;
    b.use(STONE);
    e.skin([0, long], [floors[0][0] - 0.3, head], 0, windows.map(hole), -0.14);
    b.use(BRICK);
    e.block([0, long], [GROUND, floors[0][0] - 0.3], 0.05, 0);
    e.block([0, long], [head, top - 0.08], 0, -0.3);

    for (let k = 1; k < floors.length; k++)
      e.face(
        [
          [0, floors[k - 1][1] + 0.42, 0.02],
          [long, floors[k - 1][1] + 0.42, 0.02],
          [long, floors[k][0] - 0.4, 0.02],
          [0, floors[k][0] - 0.4, 0.02],
        ],
        [0, 0, 1]
      );

    b.use(WORN);

    for (const [y, out] of [
      [floors[0][0] - 0.3, 0.12],
      ...floors.slice(1).map((floor) => [floor[0] - 0.3, 0.1] as const),
      ...floors.map((floor) => [floor[1] + 0.22, 0.24] as const),
    ])
      e.moulding(
        [-out * 0.4, long + out * 0.4],
        [
          [0, y - 0.1],
          [out, y],
          [out, y + 0.12],
          [0, y + 0.2],
        ]
      );

    b.use(STONE);
    e.block([-0.04, long + 0.04], [top - 0.1, top + 0.06], 0.08, -0.36);

    for (const window of windows) {
      e.glaze(glass, hole(window), {
        v: -0.08,
        across: Math.max(2, Math.round(wide / 0.36)),
        rise: 0.36,
        lit: 0.5,
      });
      b.use(TIMBER);

      const [low, high] = window.y;
      const rail = low + (high - low) * 0.6;
      e.block(
        [long / 2 - wide / 2, long / 2 + wide / 2],
        [rail - 0.05, rail + 0.05],
        -0.02,
        -0.08
      );

      for (let k = 1; k < Math.round(wide / 0.8); k++) {
        const u = long / 2 - wide / 2 + (wide * k) / Math.round(wide / 0.8);
        e.block([u - 0.05, u + 0.05], window.y, -0.02, -0.08, "upright");
      }
    }
  }

  b.use(SLATE);
  const lid = corners.map(([x, z]): Vec => [x, top - 0.35, z]);
  b.polygon([lid[0][0], GROUND, lid[0][2]], lid);
}

/** The porch: two stone columns, the house's name, and a curved pediment. */
function porch(b: ModelBuilder) {
  const e = new Elevation(b, at(17.45, 8.1), at(17.45, 4.9));
  const [l, r, floor] = [0.02, 3.18, 0.35];
  const middle = (l + r) / 2;
  b.use(BRICK);

  for (const [from, to] of [
    [l, l + 0.62],
    [r - 0.62, r],
  ])
    e.block([from, to], [GROUND, floor], 0.12, -1.85);

  b.use(STEP);
  e.block([l + 0.6, r - 0.6], [GROUND, floor], -0.1, -1.85);

  for (let i = 0; i < 7; i++)
    e.moulding(
      [l + 0.6, r - 0.6],
      [
        [-0.1 + (i + 1) * 0.33, floor - (i + 1) * 0.17],
        [-0.1 + i * 0.33, floor - (i + 1) * 0.17],
        [-0.1 + i * 0.33, floor - i * 0.17],
      ],
      false
    );

  b.use(STONE);

  for (const u of [l + 0.32, r - 0.32]) {
    const [x, z] = e.place(u, -0.2);

    b.loft(
      [
        [0.25, floor],
        [0.25, floor + 0.12],
        [0.2, floor + 0.2],
        [0.17, 3.42],
        [0.24, 3.52],
        [0.24, 3.62],
      ].map(([radius, y]) =>
        Array.from({ length: 12 }, (_, i): Vec => {
          const angle = (i / 12) * Math.PI * 2;

          return [
            x + Math.cos(angle) * radius,
            y,
            z + Math.sin(angle) * radius,
          ];
        })
      ),
      { caps: false }
    );
    e.block([u - 0.2, u + 0.2], [floor, 3.62], -1.5, -1.85, "upright");
  }

  e.block([l, r], [3.62, 4.3], 0.08, -1.85);
  b.use(WORN);
  e.moulding(
    [l - 0.12, r + 0.12],
    [
      [0.08, 4.28],
      [0.34, 4.38],
      [0.34, 4.5],
      [0.08, 4.54],
    ]
  );

  const arc = [-1, -0.72, -0.4, 0, 0.4, 0.72, 1].map((k): Span => [
    middle + k * 1.62,
    4.5 + 0.66 * (1 - k * k),
  ]);

  e.band(arc, 0.18, 0.34, -0.1);
  b.use(STONE);
  e.shape(arc, 0.1, -0.1);
  b.use(BRICK);
  e.block([l + 0.1, r - 0.1], [4.5, 5.42], -0.12, -1.85);
  b.use(STONE);
  e.block([l + 0.04, r - 0.04], [5.4, 5.54], -0.04, -1.85);
  b.use(IRON);
  e.letters("TURNBULL HOUSE", [middle, 3.84, 0.09], 0.27, { depth: 0.03 });

  // Panelled doors, in shadow, with a lamp in the porch over them.
  b.use(DOOR);
  e.block([middle - 0.85, middle + 0.85], [floor, 2.95], -1.7, -1.85);
  b.use(0x343434);

  for (const u of [middle - 0.68, middle - 0.24, middle + 0.16, middle + 0.5])
    for (const [y, high] of [
      [0.6, 0.7],
      [1.5, 1.2],
    ])
      e.block([u, u + 0.2], [y, y + high], -1.68, -1.7, "upright");

  b.use(0x808080, 0xffffff);
  e.block([middle - 0.1, middle + 0.1], [3.3, 3.55], -0.85, -1.05);
}

/** The white timber balcony of windows on the west side. */
function balcony(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [l, r, v] = [11, 17.6, 0.35];
  b.use(TIMBER);

  for (const [low, high, out] of [
    [4.1, 4.65, v],
    [6.75, 7.3, v],
    [9.9, 10.3, v + 0.12],
  ])
    e.block([l, r], [low, high], out, 0);

  for (const y of [
    [4.65, 6.75],
    [7.3, 9.9],
  ] satisfies Span[])
    for (let i = 0; i < 4; i++) {
      const [from, to] = [i, i + 1].map((k) => l + ((r - l) * k) / 4);
      b.use(TIMBER);
      e.block([from, from + 0.16], y, v, 0, "upright");
      e.glaze(
        glass,
        { u: [from + 0.16, to], y },
        { v: v - 0.06, across: 3, rise: 0.75 }
      );
    }

  b.use(TIMBER);
  e.block([r - 0.02, r + 0.14], [4.65, 9.9], v, 0, "upright");
}

function roofs(b: ModelBuilder) {
  b.use(SLATE);

  // Two ridges run south from the front, with a valley between them.
  slope(
    b,
    [-0.15, 0.3, 10.3],
    [4.5, 0.3, 14.5],
    [4.5, 17.7, 14.5],
    [-0.15, 17.7, 10.3]
  );
  slope(
    b,
    [8.1, 0.3, 11.1],
    [4.5, 0.3, 14.5],
    [4.5, 17.7, 14.5],
    [8.1, 17.7, 11.1]
  );
  slope(
    b,
    [8.1, 0.3, 11.1],
    [11.7, 0.3, 14.4],
    [11.7, 13.3, 14.4],
    [8.1, 13.3, 11.1]
  );
  slope(
    b,
    [16, 0.3, 10.5],
    [11.7, 0.3, 14.4],
    [11.7, 13.3, 14.4],
    [16, 13.3, 10.5]
  );

  // The east gable's, and those of the little gables on either side.
  for (const [q, half, front, ridge, foot] of [
    [10.5, 2.9, 16.3, 13.4, 10.8],
    [2.9, 1.6, 15.8, 12.1, 10.9],
  ]) {
    const back = 11.7 + (14.4 - ridge) / 0.907;
    const low = 11.7 + (14.4 - foot) / 0.907;

    for (const edge of [-1, 1])
      slope(
        b,
        [front, q, ridge],
        [back, q, ridge],
        [low, q + edge * half, foot],
        [front, q + edge * half, foot]
      );
  }

  for (const q of [2.9, 8.5])
    for (const edge of [-1, 1])
      slope(
        b,
        [0.3, q, 11.9],
        [1.6, q, 11.9],
        [0.55, q + edge * 1.5, 10.9],
        [0.3, q + edge * 1.5, 10.9]
      );

  // Behind, a ridge the other way, with a long slope down to the south.
  slope(
    b,
    [0.3, 18, 11.5],
    [13.3, 18.2, 11.5],
    [13.3, 22.8, 7.5],
    [0.3, 22.8, 7.5]
  );
  slope(
    b,
    [8, 18.2, 11.5],
    [13.3, 18.2, 11.5],
    [13.3, 14.3, 8.5],
    [8, 14.3, 8.5]
  );

  // The side porch's.
  for (const edge of [-1, 1])
    slope(
      b,
      [16.3, 16.4, 6],
      [13.4, 16.4, 6],
      [13.4, 16.4 + edge * 1.6, 4.8],
      [16.3, 16.4 + edge * 1.6, 4.8]
    );

  b.use(0x5c5c5c);
  slope(b, [0.4, 22.6, 4.1], [7, 22.6, 4.1], [7, 25.5, 4.1], [0.4, 25.5, 4.1]);

  // Gutters, and the pipes down from them.
  b.use(0x6e6e6e);

  for (const [p, from, to] of [
    [15.95, 4.65, 7.5],
    [15.95, 0.4, 1.2],
  ]) {
    const e = new Elevation(b, at(p, to), at(p, from));
    e.block([0, to - from], [10.38, 10.56], 0.12, -0.35);
  }

  for (const [p, q] of [
    [15.7, 4.85],
    [15.7, 0.8],
  ]) {
    const [x, z] = at(p, q);
    b.box([x - 0.06, GROUND, z - 0.06], [x + 0.06, 10.4, z + 0.06]);
  }
}

/** The side door, under an arch beside the little gable. */
function sideDoor(b: ModelBuilder) {
  const e = new Elevation(b, at(16.5, 18.05), at(16.5, 13.5));
  const way: Opening = { u: [3.3, 4.35], y: [-0.2, 3.95], rise: 0.52 };
  b.use(BRICK);
  e.skin([2.95, 4.55], [GROUND, 4.75], 0, [way], -0.7);
  b.use(STONE);
  e.block([2.9, 4.55], [4.75, 4.92], 0.06, -0.4);
  b.use(WORN);
  e.band(
    Array.from({ length: 7 }, (_, i): Span => {
      const angle = Math.PI - (i / 6) * Math.PI;

      return [3.825 + Math.cos(angle) * 0.53, 3.43 + Math.sin(angle) * 0.53];
    }),
    0.2,
    0.04,
    0
  );
  b.use(DOOR);
  e.face(
    [
      [3.3, -0.2, -0.65],
      [4.35, -0.2, -0.65],
      [4.35, 3.95, -0.65],
      [3.3, 3.95, -0.65],
    ],
    [0, 0, 1]
  );
  b.use(STEP);

  for (let i = 0; i < 4; i++)
    e.block([3.2, 4.45], [GROUND, -0.2 - i * 0.17], 0.3 + i * 0.3, -0.6);
}

function north(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, at(16, 0), at(0, 0));

  front(e, glass, {
    wall: [0, 16, 11.4],
    gables: [
      [
        [0, 11.55],
        [1, 11.55],
        [4.3, 14.85],
        [7.4, 12],
        [8.4, 12],
      ],
      [
        [7.4, 12],
        [8.4, 12],
        [11.5, 14.95],
        [15, 11.55],
        [16, 11.55],
      ],
    ],
    windows: [4.3, 11.5].map((u) => ({
      u,
      wide: 2.3,
      y: [9.15, 10.6],
      hood: "round",
    })),
    slits: [
      [4.3, 12.4, 14.1],
      [11.5, 12.5, 14.2],
    ],
  });

  for (const u of [4.35, 11.5]) {
    const p = 16 - u;

    bay(
      b,
      glass,
      [
        at(p + 2.5, 0),
        at(p + 2.5, -0.75),
        at(p + 1.4, -1.9),
        at(p - 1.4, -1.9),
        at(p - 2.5, -0.75),
        at(p - 2.5, 0),
      ],
      [
        [2.2, 4.4],
        [5.85, 8],
      ],
      9
    );
  }
}

function east(b: ModelBuilder, glass: PaneBuilder) {
  // The recessed middle, over the porch.
  front(new Elevation(b, at(15.6, 7.5), at(15.6, 0)), glass, {
    wall: [0, 7.5, 10.5],
    windows: [
      { u: 1.35, wide: 1.3, y: [9.2, 10.2], lit: 0.2 },
      { u: 1.35, wide: 1.4, y: [6.15, 8.3], lit: 1 },
    ],
  });

  // The little gable by the corner.
  front(new Elevation(b, at(15.95, 4.6), at(15.95, 1.2)), glass, {
    wall: [0, 3.4, 11.3],
    gables: [
      [
        [0, 11.35],
        [0.3, 11.35],
        [1.7, 12.55],
        [3.1, 11.35],
        [3.4, 11.35],
      ],
    ],
    windows: [
      { u: 1.7, wide: 1.5, y: [9.1, 10.65], hood: "round" },
      { u: 1.7, wide: 1.6, y: [5.9, 8.3], hood: "ledge" },
    ],
  });

  // The big one.
  front(new Elevation(b, at(16.5, 13.5), at(16.5, 7.5)), glass, {
    wall: [0, 6, 11.4],
    gables: [
      [
        [0, 11.6],
        [0.5, 11.6],
        [3, 13.9],
        [5.5, 11.6],
        [6, 11.6],
      ],
    ],
    windows: [
      { u: 3, wide: 1.6, y: [9.1, 10.65], hood: "round" },
      { u: 3, wide: 2.3, y: [5.8, 7.9], hood: "ledge", lit: 1 },
    ],
    slits: [[3, 11.85, 13.2]],
  });

  bay(
    b,
    glass,
    [
      at(16.5, 12.6),
      at(17.3, 12.6),
      at(18.4, 11.55),
      at(18.4, 9.45),
      at(17.3, 8.4),
      at(16.5, 8.4),
    ],
    [[2.1, 4.4]],
    5.45
  );

  // The back wing's gable, and the porch wing before it.
  front(new Elevation(b, at(13.5, 22.6), at(13.5, 13.5)), glass, {
    wall: [0, 9.1, 8.5],
    gables: [
      [
        [0, 8.5],
        [0.5, 8.5],
        [4.3, 11.8],
        [7.7, 8.8],
        [8.3, 8.8],
      ],
    ],
    windows: [
      { u: 4.1, wide: 1.5, y: [5.8, 7.4], hood: "round" },
      { u: 1.8, wide: 0.9, y: [6.2, 7.3] },
      { u: 1.8, wide: 1.4, y: [2.1, 4.3], hood: "ledge" },
    ],
    slits: [[4.3, 9.1, 10.8]],
  });

  front(new Elevation(b, at(16.5, 18.05), at(16.5, 15.1)), glass, {
    wall: [0, 2.95, 4.75],
    gables: [
      [
        [0, 4.85],
        [1.55, 6.35],
        [2.95, 4.95],
      ],
    ],
    windows: [
      { u: 0.95, wide: 0.62, y: [2.2, 3.1] },
      { u: 2.1, wide: 0.62, y: [2.2, 3.1] },
    ],
    slits: [[1.55, 4.4, 5.6]],
  });
}

function west(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, at(0.3, 0), at(0.3, 18));
  front(e, glass, { wall: [0, 18, 10.3] });

  for (const q of [2.9, 8.5])
    front(new Elevation(b, at(0, q - 1.6), at(0, q + 1.6)), glass, {
      wall: [0, 3.2, 11.2],
      gables: [
        [
          [0, 11.25],
          [0.3, 11.25],
          [1.6, 12.3],
          [2.9, 11.25],
          [3.2, 11.25],
        ],
      ],
      windows: [
        { u: 1.6, wide: 1.5, y: [9.1, 10.6], hood: "round" },
        { u: 1.6, wide: 1.6, y: [6.1, 8.3], hood: "ledge" },
        { u: 1.6, wide: 1.6, y: [2.6, 4.9], hood: "ledge" },
      ],
    });

  balcony(e, glass);
}

function south(b: ModelBuilder, glass: PaneBuilder) {
  front(new Elevation(b, at(0.3, 18), at(8.1, 18)), glass, {
    wall: [0, 7.8, 11.4],
    gables: [
      [
        [0, 11.6],
        [0.7, 11.6],
        [4.2, 15],
        [7.1, 12.1],
        [7.8, 12.1],
      ],
    ],
    windows: [{ u: 4.2, wide: 1.2, y: [11.9, 13] }],
  });

  front(new Elevation(b, at(8.1, 13.5), at(16.5, 13.5)), glass, {
    wall: [0, 8.4, 11],
    gables: [
      [
        [0, 11.4],
        [3.6, 14.8],
        [7.6, 11.1],
      ],
    ],
  });

  const back = new Elevation(b, at(0.3, 22.6), at(13.5, 22.6));

  front(back, glass, {
    wall: [0, 13.2, 7.5],
    windows: [8.6, 11.4].map((u) => ({ u, wide: 1.1, y: [5, 6.4] })),
  });

  front(new Elevation(b, at(0.4, 25.5), at(7, 25.5)), glass, {
    wall: [0, 6.6, 4.1],
    windows: [{ u: 3.3, wide: 1.4, y: [2.4, 3.6] }],
  });

  // The ends and sides that join them up.
  b.use(BRICK);

  for (const [from, to, top] of [
    [at(0.3, 18), at(0.3, 22.6), 11.4],
    [at(0.4, 22.6), at(0.4, 25.5), 4.1],
    [at(7, 25.5), at(7, 22.6), 4.1],
    [at(16.5, 7.5), at(15.6, 7.5), 11.4],
    [at(15.95, 1.2), at(15.6, 1.2), 11.2],
    [at(15.6, 4.6), at(15.95, 4.6), 11.2],
    [at(0.3, 1.3), at(0, 1.3), 11.2],
    [at(0, 4.5), at(0.3, 4.5), 11.2],
    [at(0.3, 6.9), at(0, 6.9), 11.2],
    [at(0, 10.1), at(0.3, 10.1), 11.2],
    [at(13.5, 18.05), at(16.5, 18.05), 4.8],
    [at(13.5, 14.4), at(8.1, 14.4), 8.6],
  ] satisfies [Place, Place, number][]) {
    const e = new Elevation(b, from, to);
    e.skin([0, e.length], [GROUND, top], 0, []);
  }

  // A brick box stands in the valley.
  const [middle, low, high] = [at(8.5, 13), 9, 12.9];
  const box = [at(7.5, 11.3), at(9.5, 11.3), at(9.5, 15), at(7.5, 15)];

  box.forEach((p, i) => {
    const q = box[(i + 1) % 4];
    b.quad(
      [middle[0], 11, middle[1]],
      [p[0], low, p[1]],
      [q[0], low, q[1]],
      [q[0], high, q[1]],
      [p[0], high, p[1]]
    );
  });
  b.use(0x5c5c5c);
  b.polygon(
    [middle[0], low, middle[1]],
    box.map(([x, z]): Vec => [x, high, z])
  );
}

export const turnbullHouse: Civic = {
  id: "turnbullHouse",
  name: "Turnbull House",
  osm: 62197397,
  site: [1748773.2, 5428743.1, 6.5],
  instead: "building",
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    north(b, glass);
    east(b, glass);
    west(b, glass);
    south(b, glass);
    roofs(b);
    porch(b);
    sideDoor(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

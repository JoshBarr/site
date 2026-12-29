import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import type { Opening } from "./elevation";
import { chimney, panelled, sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import {
  casement,
  downpipe,
  gableEnd,
  gutter,
  lines,
  sheer,
} from "./suburbParts";
import type { Civic } from "./types";

// Chew Cottage, at 19 Ottawa Road, 1865: a small house of steep gables in dark
// red boards with white edges, by the footpath, with a glazed room along its
// garden side.
//
// All of it is modelled. Its plan, its roofs and the windows of every side are
// off the council's survey of 2022. The gables by the drive are off Roue2's
// photo on Wikimedia Commons (2015), and the garden side's off one on Heritage
// New Zealand's list.
//
// Guessed: the wall behind the bushes south of the glazed room, so it's blank,
// and the panes of the small windows by the road.

const RED = 0x4a4a4a;
const JOINT = 0x3a3a3a;
const WHITE = 0xc8c8c8;
const IRON = 0xa2a2a2;
const RIB = 0x929292;

const BOARDS = { wall: RED, joint: JOINT, trim: WHITE, every: 0.2 };

const SHEET = {
  paint: IRON,
  line: RIB,
  ribs: 0.24,
  under: 0xb0b0b0,
  thick: 0.07,
};

const FRAME = { trim: WHITE, across: 2, up: 4, glow: 0x74, wide: 0.13 };
const LIGHT = { paint: WHITE, wide: 0.11 };

/** The ground falls away from the road to the garden. */
const LOW = -1.6;

type Lines = ReturnType<typeof lines>;

/** The range along the garden, and the one that runs out to the road. */
function ranges({ roof, wall }: Lines, glass: PaneBuilder) {
  for (const [edge, y] of [
    [-0.92, 4.24],
    [4.22, 4.24],
  ])
    roof(
      [
        [edge, -3.95, y],
        [edge, 6.6, y],
        [1.7, 6.6, 7.02],
        [1.7, -3.95, 7.02],
      ],
      SHEET
    );

  for (const edge of [0.42, 5.12])
    roof(
      [
        [1.95, 2.8, 6.84],
        [4.2, edge, 4.2],
        [10.28, edge, 4.2],
        [10.28, 2.8, 6.84],
      ],
      SHEET
    );

  // The gable over the glazed room.
  for (const edge of [-0.95, 3.6])
    roof(
      [
        [-0.95, 1.35, 6.82],
        [-0.95, edge, 4.2],
        [1.72, 1.35, 6.82],
      ],
      SHEET
    );

  const ends = { foot: LOW, eave: 4.24, edge: RIB };

  const drive = wall([-0.76, 6.42], [4.06, 6.42]);
  gableEnd(drive, [-0.76, 4.06], { ...ends, top: 7.02, middle: 1.7 }, BOARDS);
  sash(drive, glass, { u: [1.28, 2.2], y: [3.72, 5.4] }, FRAME);
  sash(drive, glass, { u: [1.28, 2.2], y: [1, 2.62] }, FRAME);

  const north = wall([4.06, -3.8], [-0.76, -3.8]);
  gableEnd(north, [-4.06, 0.76], { ...ends, top: 7.02, middle: -1.7 }, BOARDS);
  sash(north, glass, { u: [-2.18, -1.28], y: [3.8, 5.38] }, FRAME);

  const road = wall([10.13, 4.97], [10.13, 0.57]);
  gableEnd(road, [-4.97, -0.57], { ...ends, top: 6.84, eave: 4.2 }, BOARDS);
  sash(road, glass, { u: [-3.26, -2.34], y: [3.8, 5.36] }, FRAME);
  sash(road, glass, { u: [-3.26, -2.34], y: [0.95, 2.58] }, FRAME);

  const garden = wall([-0.78, -0.72], [-0.78, 3.42]);
  gableEnd(
    garden,
    [-0.72, 3.42],
    { ...ends, foot: 3.4, eave: 4.2, top: 6.82, middle: 1.35 },
    { ...BOARDS, corner: 0 }
  );

  for (const u of [0.46, 1.56])
    casement(
      garden,
      glass,
      { u: [u, u + 0.62], y: [4.28, 5.42] },
      {
        ...LIGHT,
        lights: 1,
        split: 2,
        bars: [0.33, 0.66],
      }
    );

  // What shows of the long walls over the lean-tos, and past the end of one.
  sheer(wall([-0.77, 5.7], [-0.77, 6.42]), [5.7, 6.42], [LOW, 2.5], BOARDS);
  sheer(wall([-0.77, -3.8], [-0.77, 6.42]), [-3.8, 6.42], [2.5, 4.26], BOARDS);
  sheer(wall([4.06, 6.42], [4.06, 4.9]), [-6.42, -4.9], [2.8, 4.26], BOARDS);
  sheer(wall([4.06, 4.97], [10.13, 4.97]), [4.06, 10.13], [2.8, 4.22], BOARDS);
  sheer(
    wall([10.13, 0.57], [4.06, 0.57]),
    [-10.13, -4.06],
    [LOW, 4.22],
    BOARDS
  );
}

/** The door and a window, under a long low roof by the drive. */
function entry({ roof, wall }: Lines, glass: PaneBuilder) {
  roof(
    [
      [4.1, 4.95, 3.42],
      [10.2, 4.95, 3.42],
      [10.2, 6.62, 2.88],
      [4.1, 6.62, 2.88],
    ],
    SHEET
  );

  const e = wall([4.06, 6.42], [10.1, 6.42]);
  sheer(e, [4.06, 10.1], [LOW, 2.88], BOARDS);
  gutter(e, [4.1, 10.2], 2.86, 0.3);
  panelled(e, [5.1, 5.86], [0.1, 2.02], {
    door: 0x3e3e3e,
    panel: 0x4c4c4c,
    trim: WHITE,
  });

  // Glass beside it and over it.
  casement(
    e,
    glass,
    { u: [5.1, 5.86], y: [2.14, 2.46] },
    {
      ...LIGHT,
      lights: 1,
      split: 2,
      sill: 0,
    }
  );
  casement(
    e,
    glass,
    { u: [4.32, 4.92], y: [1, 2.46] },
    {
      ...LIGHT,
      lights: 1,
      split: 2,
      bars: [0.25, 0.5, 0.75],
    }
  );
  sash(e, glass, { u: [6.75, 7.75], y: [0.78, 2.42] }, { ...FRAME, up: 4 });
  e.b.use(0x8c8c8c);
  e.block([4.9, 6.06], [LOW, 0.06], 0.7);
  e.b.use(0x3c3c3c);
  e.block([6.16, 6.28], [1.55, 1.8], 0.14, 0.02);

  // Its open end, by the footpath.
  const end = wall([10.1, 6.42], [10.1, 4.9]);
  e.b.use(RED);
  end.face(
    [
      [-6.42, LOW, 0],
      [-4.9, LOW, 0],
      [-4.9, 3.4, 0],
      [-6.42, 2.86, 0],
    ],
    [0, 0, 1]
  );
  e.b.use(JOINT);

  for (let y = LOW + 0.2; y < 2.8; y += 0.2)
    strip(end, [-6.42, -4.9], [y, y + 0.03], 0.008);

  e.b.use(WHITE);
  end.shape(
    [
      [-6.64, 2.64],
      [-4.9, 3.2],
      [-4.9, 3.42],
      [-6.64, 2.88],
    ],
    0.12
  );
  end.block([-6.42, -6.28], [LOW, 2.8], 0.035, 0, "upright");
  downpipe(end, -4.86, [-0.4, 4.1], 0.04);
}

/** The roof that runs on down towards the road. */
function catslide({ roof, wall }: Lines, glass: PaneBuilder) {
  roof(
    [
      [4.18, -3.72, 4.26],
      [7.8, -3.72, 2.3],
      [7.8, 0.56, 2.3],
      [4.18, 0.56, 4.26],
    ],
    SHEET
  );

  const e = wall([7.6, 0.57], [7.6, -3.62]);
  sheer(e, [-0.57, 3.62], [LOW, 2.4], BOARDS);
  gutter(e, [-0.56, 3.72], 2.3, 0.32);

  for (const u of [0.15, 1.95])
    casement(
      e,
      glass,
      { u: [u, u + 0.7], y: [1.1, 1.78] },
      {
        ...LIGHT,
        lights: 1,
        split: 2,
      }
    );

  // The end of it to the north, down to the low part there.
  const end = wall([7.6, -3.62], [4.06, -3.62]);
  e.b.use(RED);
  end.face(
    [
      [-7.6, LOW, 0],
      [-4.06, LOW, 0],
      [-4.06, 4.2, 0],
      [-7.6, 2.34, 0],
    ],
    [0, 0, 1]
  );
}

/** Two little gables in a row, with a skylight in the gutter between them. */
function north({ roof, wall }: Lines, glass: PaneBuilder) {
  const back = -6.62;

  for (const [l, r, middle, top] of [
    [-2.08, 1.2, -0.36, 4.3],
    [2.42, 5.12, 3.78, 4.2],
  ]) {
    for (const edge of [l, r])
      roof(
        [
          [edge, -6.78, 2.86],
          [edge, -3.7, 2.86],
          [middle, -3.7, top],
          [middle, -6.78, top],
        ],
        SHEET
      );

    const e = wall([r - 0.1, back], [l + 0.1, back]);
    gableEnd(
      e,
      [0.1 - r, -0.1 - l],
      {
        foot: LOW,
        eave: 2.86,
        top,
        middle: -middle,
        reach: (r - l) / 2,
        barge: 0.16,
        edge: RIB,
      },
      BOARDS
    );

    if (middle < 0)
      casement(
        e,
        glass,
        { u: [-0.36, 0.46], y: [1.18, 2.52] },
        {
          ...LIGHT,
          lights: 2,
          bars: [0.5],
        }
      );
    else
      casement(
        e,
        glass,
        { u: [-3.95, -3.38], y: [2.44, 3.12] },
        {
          ...LIGHT,
          lights: 1,
          split: 2,
          bars: [0.5],
        }
      );
  }

  const PALE = { ...SHEET, paint: 0xb6b6b6, line: 0xa8a8a8 };
  roof(
    [
      [1.1, -6.84, 2.58],
      [2.52, -6.84, 2.58],
      [2.52, -3.7, 2.92],
      [1.1, -3.7, 2.92],
    ],
    PALE
  );
  roof(
    [
      [5, -6.98, 2.58],
      [6.8, -6.98, 2.58],
      [6.8, -3.55, 2.92],
      [5, -3.55, 2.92],
    ],
    SHEET
  );

  // Over the low roofs, under the edges of the little gables'.
  sheer(wall([5.02, -3.6], [5.02, back]), [3.6, -back], [2.4, 2.92], BOARDS);
  sheer(wall([-1.98, back], [-1.98, -3.5]), [back, -3.5], [LOW, 2.92], BOARDS);

  const between = wall([2.55, back], [1.05, back]);
  sheer(between, [-2.55, -1.05], [LOW, 2.62], { ...BOARDS, corner: 0 });

  const room = wall([6.62, -6.8], [5, -6.8]);
  sheer(room, [-6.62, -5], [LOW, 2.62], BOARDS);
  sheer(wall([5, -6.8], [5, back]), [-6.8, back], [LOW, 2.62], BOARDS);
  casement(
    room,
    glass,
    { u: [-6.35, -5.3], y: [1.55, 2.42] },
    {
      ...LIGHT,
      lights: 2,
    }
  );

  const side = wall([6.62, -3.6], [6.62, -6.8]);
  sheer(side, [3.6, 6.8], [LOW, 2.8], BOARDS);
  downpipe(side, 5.1, [-0.3, 2.7]);

  // The skylight stands up on a white kerb.
  const { b } = between;
  b.use(WHITE);
  between.block([-2.24, -1.4], [2.7, 3.02], -1.05, -2.1);
  b.use(0x4a4a4a, 0x3c3c3c);
  between.block([-2.14, -1.5], [3.02, 3.06], -1.15, -2);
}

/** The glazed room, and what's under low roofs at each end of it. */
function garden(
  { roof, wall, at }: Lines,
  b: ModelBuilder,
  glass: PaneBuilder
) {
  roof(
    [
      [-0.75, 2.2, 3.74],
      [-0.75, 5.95, 3.74],
      [-3.78, 5.95, 2.8],
      [-3.78, 2.2, 2.8],
    ],
    SHEET
  );
  roof(
    [
      [-1.35, -3.5, 3.36],
      [-4.45, -3.5, 2.54],
      [-4.45, -5.65, 2.54],
      [-1.35, -5.65, 3.36],
    ],
    SHEET
  );

  // Its roof is glass in dark bars, with blinds drawn under some of it.
  const over = (east: number, south: number, up = 0) =>
    at(east, south, 3.72 + ((east + 0.76) * 1.08) / 3.72 + up);

  b.use(0x5a5a5a, 0x4c4c4c);
  b.polygon(at(-2.5, -0.6, 0), [
    over(-0.76, -3.5),
    over(-0.76, 2.2),
    over(-4.48, 2.2),
    over(-4.48, -3.5),
  ]);
  b.use(0xa0a0a0, 0x505050);

  for (const [p, q] of [
    [-3.1, -1.9],
    [-1.7, -0.4],
    [-0.2, 0.9],
    [1.1, 2],
  ])
    b.polygon(at(-2.5, -0.6, 0), [
      over(-1.1, p, 0.012),
      over(-1.1, p + (q - p) * 0.45, 0.012),
      over(-4.1, q, 0.012),
      over(-4.1, p + (q - p) * 0.3, 0.012),
    ]);

  b.use(WHITE);

  for (let i = 0; i <= 8; i++) {
    const south = -3.47 + (5.64 * i) / 8;
    b.polygon(at(-2.5, south, 0), [
      over(-0.76, south - 0.025, 0.03),
      over(-0.76, south + 0.025, 0.03),
      over(-4.48, south + 0.025, 0.03),
      over(-4.48, south - 0.025, 0.03),
    ]);
  }

  const e = wall([-4.32, -3.42], [-4.32, 2.12]);

  const holes: Opening[] = [
    { u: [-3.12, -1.52], y: [0.5, 2.22] },
    { u: [-1.24, 0.02], y: [-0.2, 2.22] },
    { u: [0.24, 1.46], y: [-0.2, 2.22] },
    { u: [1.66, 1.96], y: [-0.2, 2.22] },
  ];

  sheer(e, [-3.42, 2.12], [LOW, 2.66], BOARDS, holes);
  b.use(0x9a9a9a);
  e.block([-3.5, 2.2], [2.5, 2.64], 0.22, 0.06);

  for (const [i, hole] of holes.entries())
    casement(e, glass, hole, {
      ...LIGHT,
      lights: [3, 2, 2, 1][i],
      glow: 0x88,
      sill: i ? 0 : 0.07,
    });

  // The deck it opens on to.
  b.use(0x7c7c7c);
  e.block([-1.5, 2.1], [-0.42, -0.26], 1.7, 0);
  b.use(0x5c5c5c);
  e.block([-1.4, 2], [LOW, -0.42], 1.6, 0);

  // Its two ends, over the roofs beside it.
  b.use(RED);

  for (const [side, way] of [
    [wall([-0.76, -3.46], [-4.32, -3.46]), -1],
    [wall([-4.32, 2.16], [-0.76, 2.16]), 1],
  ] as const)
    side.face(
      [
        [way * -4.32, LOW, 0],
        [way * -0.76, LOW, 0],
        [way * -0.76, 3.7, 0],
        [way * -4.32, 2.66, 0],
      ],
      [0, 0, 1]
    );

  const ends = [
    { e: wall([-3.6, 2.12], [-3.6, 5.78]), u: [2.12, 5.78], top: 2.86 },
    { e: wall([-4.3, -5.5], [-4.3, -3.42]), u: [-5.5, -3.42], top: 2.6 },
  ] as const;

  for (const { e: side, u, top } of ends) sheer(side, u, [LOW, top], BOARDS);

  casement(
    ends[1].e,
    glass,
    { u: [-5.2, -3.75], y: [1.2, 2.1] },
    {
      ...LIGHT,
      lights: 2,
      split: 2,
      bars: [0.5],
    }
  );

  // The ends of the low roofs, their tops on a slope.
  for (const { e: side, line } of [
    {
      e: wall([-3.6, 5.78], [-0.76, 5.78]),
      line: [
        [-3.6, LOW],
        [-0.76, LOW],
        [-0.76, 3.72],
        [-3.6, 2.84],
      ],
    },
    {
      e: wall([-1.4, -5.5], [-4.3, -5.5]),
      line: [
        [1.4, LOW],
        [4.3, LOW],
        [4.3, 2.58],
        [1.4, 3.34],
      ],
    },
  ]) {
    b.use(RED);
    side.face(
      line.map(([u, y]) => [u, y, 0]),
      [0, 0, 1]
    );
    b.use(JOINT);
    const [l, r] = [line[0][0], line[1][0]];

    for (let y = LOW + 0.2; y < 2.5; y += 0.2)
      strip(side, [l, r], [y, y + 0.03], 0.008);

    b.use(WHITE);

    for (const u of [l, r - 0.13])
      side.block([u, u + 0.13], [LOW, 2.6], 0.035, 0, "upright");
  }

  casement(
    wall([-1.4, -5.5], [-4.3, -5.5]),
    glass,
    { u: [2.62, 3.78], y: [1, 2.3] },
    { ...LIGHT, lights: 2 }
  );
}

export const chewCottage: Civic = {
  id: "chew-cottage",
  name: "Chew Cottage",
  osm: 943397880,
  site: [1748644.4, 5432079.4, 92.9],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    // `east` is out to the road, and `south` to the drive beside it.
    const house = lines(b, -32.3);
    ranges(house, glass);
    entry(house, glass);
    catslide(house, glass);
    north(house, glass);
    garden(house, b, glass);
    chimney(
      b,
      (m, n) => house.on(2.85 + m * 0.42, 2.1 + n * 0.3),
      [5.9, 7.35],
      { brick: 0xc0c0c0 }
    );
    b.use(0xb4b4b4);

    for (const p of [2.65, 3.05]) {
      const [x, y, z] = house.at(p, 2.1, 7.35);
      b.cylinder([x, y, z], [x, y + 0.36, z], 0.12);
    }

    return { solid: b.build(), glass: glass.build() };
  },
};

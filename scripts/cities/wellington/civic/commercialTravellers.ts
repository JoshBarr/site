import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { around, front, glaze, grid, outside, Panes } from "./quayParts";
import { hanging, rod } from "./shopParts";
import type { Civic } from "./types";

// The Commercial Travellers' and Warehousemen's club on Customhouse Quay, of
// about 1930, later the United Building and now Barlow House: five storeys of
// red brick between a cream base with five round-headed windows and a cream
// top with three open balconies under a deep cornice.
//
// The council's 2022 model has the walls and the roof. Where the windows and
// bands go was measured off its aerial photos (2022), and what they look like
// is from a photo from across the street by Quilt Phase on Wikimedia Commons
// and an older, closer one on Heritage New Zealand's list. The cornice is
// taken to be a little higher than the council's roof, by the street photo.
// How far things stand out is by eye, and the carving over the first floor's
// windows is only a plain shield. The other sides are up against the
// neighbours, or as the council has them.

const BRICK = 0x5c5c5c;
const CREAM = 0xa8a8a8;
const TRIM = 0xb2b2b2;
const SHADE = 0x8c8c8c;
const MARBLE = 0x454545;
const IRON = 0x404040;
const STEEL = 0x848484;
const GREEN = 0x8e8e8e;

const DOWN = -1;
const TOP = 33.5;

/** The council's front, left to right from the street. */
const BLOCK: Place[] = [
  [-13.6, -13.3],
  [-21.4, 4],
];

const OUT = 0.3;

/** What's cream or brick: the front's two ends, and the brick's in them. */
const WIDE: Span = [0.6, 18.95];
const BRICKED: Span = [1.1, 18.5];

const MIDDLE = 9.75;
const COLUMNS = [2.95, 6.35, MIDDLE, 13.15, 16.55];
const HALF = 0.68;

const ROWS: Span[] = [
  [15.35, 17.2],
  [18.85, 20.65],
  [22.2, 24],
  [25.55, 27.3],
];

const FIRST: Span = [12.05, 14.05];
const ARCHED: Span = [8, 10.4];
const LOGGIA: Span = [29.3, 31.6];

/** A cream frame with a sill, round a window in the brick. */
function frame(e: Elevation, hole: Opening, wide: number) {
  e.b.use(CREAM);
  e.surround(hole, wide, 0.07);
  e.b.use(TRIM);
  e.block(
    [hole.u[0] - wide - 0.05, hole.u[1] + wide + 0.05],
    [hole.y[0] - 0.2, hole.y[0]],
    0.14
  );
}

function brickwork(e: Elevation, panes: Panes) {
  const { b } = e;
  const rows = COLUMNS.map((u) => around(u, HALF));
  const holes = grid(rows, ROWS);
  const first = grid(rows, [FIRST]);

  const glass = { deep: 0.24, across: 3, up: 4, blinds: 0.2 };

  front(e, panes, BRICKED, [11.95, 27.75], [...holes, ...first], BRICK, {
    ...glass,
    seed: 5,
  });
  b.use(CREAM);

  for (const u of [
    [WIDE[0], BRICKED[0]],
    [BRICKED[1], WIDE[1]],
  ] as const)
    strip(e, u, [11.95, 27.75], 0);

  for (const hole of holes) frame(e, hole, 0.2);

  // The first floor's have a tall head with a hood on it.
  for (const u of COLUMNS) {
    b.use(CREAM);

    for (const side of [-1, 1])
      e.block(
        around(u + side * (HALF + 0.17), 0.17),
        [11.95, FIRST[1]],
        0.09,
        0,
        "upright"
      );

    e.block(around(u, HALF + 0.34), [FIRST[1], 14.75], 0.09, 0, "upright");
    b.use(TRIM);
    e.moulding(around(u, HALF + 0.55), [
      [0, 14.7],
      [0.14, 14.72],
      [0.34, 14.92],
      [0.34, 15],
      [0, 15.04],
    ]);
    b.use(SHADE);
    e.shape(
      [
        [u - 0.22, 14.6],
        [u - 0.2, 14.3],
        [u, 14.14],
        [u + 0.2, 14.3],
        [u + 0.22, 14.6],
      ],
      0.13,
      0.09
    );
  }
}

/** The base: cream plaster, with five round-headed windows. */
function base(e: Elevation, panes: Panes) {
  const { b } = e;
  const half = 0.85;

  const holes = COLUMNS.map((u): Opening => ({
    u: around(u, half),
    y: ARCHED,
    rise: half,
  }));

  front(e, panes, WIDE, [5, 11.95], holes, CREAM, {
    deep: 0.26,
    across: 3,
    up: 3,
    lit: 0.6,
    seed: 21,
  });

  for (const hole of holes) {
    b.use(TRIM);
    e.surround(hole, 0.24, 0.08);
    const u = (hole.u[0] + hole.u[1]) / 2;
    e.block(around(u, 0.15), [10.35, 10.9], 0.18);
  }

  b.use(TRIM);
  e.block(WIDE, [7.72, 7.96], 0.1);
  e.moulding(
    [WIDE[0] - 0.15, WIDE[1] + 0.15],
    [
      [0, 11],
      [0.1, 11.05],
      [0.16, 11.2],
      [0.34, 11.34],
      [0.34, 11.46],
      [0.04, 11.5],
      [0.04, 11.95],
      [0, 11.97],
    ]
  );
  b.use(0xc4c4c4);
  e.letters("BARLOW   HOUSE", [MIDDLE - 0.2, 11.53, 0.05], 0.42, {
    depth: 0.06,
    weight: 0.2,
  });

  // The iron balcony at the middle window.
  const [l, r] = around(MIDDLE, 2);
  b.use(SHADE);
  e.block([l, r], [7.3, 7.45], 0.6);
  b.use(IRON);

  for (const y of [7.5, 8.2]) e.block([l, r], [y, y + 0.05], 0.6, 0.55);

  e.row([l, r], [7.5, 8.2], 0.58, 0.16, 0.03);

  for (const u of [l, r])
    e.block(around(u, 0.02), [7.45, 8.25], 0.58, 0, "upright");
}

/** The top: a window at each end, and three balconies with slim columns. */
function top(e: Elevation, panes: Panes) {
  const { b } = e;

  const ends: Opening[] = [COLUMNS[0], COLUMNS[4]].map((u) => ({
    u: around(u, 0.7),
    y: [29.6, 31.4],
  }));

  const open: Opening[] = COLUMNS.slice(1, 4).map((u) => ({
    u: around(u, 1.12),
    y: LOGGIA,
  }));

  b.use(CREAM);
  e.skin(WIDE, [27.75, TOP - 0.4], 0, [...ends, ...open], -OUT + 0.03);
  glaze(e, panes, ends, { deep: 0.22, across: 3, up: 3, seed: 61 });

  for (const hole of open) {
    glaze(e, panes, [hole], {
      deep: 0.26,
      across: 2,
      seed: hole.u[0],
      behind: 0x40,
      glow: 0x50,
    });
    const u = (hole.u[0] + hole.u[1]) / 2;
    b.use(TRIM);

    for (const side of [-1, 1]) {
      e.block(around(u + side * 1.02, 0.1), LOGGIA, 0.04, -0.12, "upright");
      e.block(
        around(u + side * 1.02, 0.15),
        [LOGGIA[1] - 0.2, LOGGIA[1]],
        0.09
      );
      e.block(around(u + side * 1.75, 0.3), [29.4, 31.6], 0.05);
    }

    // The balcony's front, on its brackets.
    b.use(CREAM);
    e.block(around(u, 1.45), [28.3, 29.25], 0.5);
    b.use(TRIM);
    e.block(around(u, 1.52), [29.2, 29.36], 0.58);
    e.moulding(around(u, 1.4), [
      [0, 27.78],
      [0.18, 27.85],
      [0.46, 28.3],
      [0, 28.3],
    ]);
    b.use(SHADE);
    strip(e, around(u, 1.05), [28.5, 29.02], 0.51);
  }

  b.use(TRIM);
  e.block([WIDE[0], WIDE[1]], [27.72, 27.95], 0.14);
  e.block([WIDE[0], WIDE[1]], [28.95, 29.2], 0.16);
  e.block([WIDE[0], WIDE[1]], [31.75, 31.95], 0.1);

  for (const hole of ends) {
    b.use(SHADE);
    e.surround(hole, 0.1, 0.04);
  }

  // The cornice, over a row of dentils.
  b.use(SHADE);
  e.block(WIDE, [32.35, 32.6], 0.12);
  b.use(TRIM);
  e.row(WIDE, [32.36, 32.56], 0.26, 0.36, 0.18, 0.12);
  e.moulding(
    [WIDE[0] - 0.55, WIDE[1] + 0.55],
    [
      [-1, 32.6],
      [0.3, 32.6],
      [0.6, 32.86],
      [0.72, 33.05],
      [0.72, 33.18],
      [0.05, 33.26],
      [0.05, TOP],
      [-1, TOP],
    ]
  );
}

const PIERS: Span[] = [
  [0.6, 1.5],
  [4.3, 5.15],
  [7.55, 8.4],
  [11, 11.85],
  [14.3, 15.15],
  [17.7, 18.95],
];

/** The shops: green marble piers, cream panels, and glass under those. */
function shops(e: Elevation, panes: Panes) {
  const { b } = e;

  const windows = PIERS.slice(1).map(([to], i): Opening => ({
    u: [PIERS[i][1], to],
    y: [DOWN, 2.95],
  }));

  b.use(CREAM);
  e.skin(WIDE, [DOWN, 5], -0.06, windows, -0.26);
  glaze(e, panes, windows, {
    deep: 0.24,
    across: 3,
    lit: 1,
    glow: 0xa8,
    behind: 0x3a,
    seed: 81,
  });
  b.use(MARBLE);

  for (const u of PIERS) e.block(u, [DOWN, 4.85], 0.06, -0.06, "upright");

  b.use(IRON);
  e.block([WIDE[0], WIDE[1]], [4.85, 5.05], 0.12);

  for (const { u } of windows) e.block(u, [2.86, 2.98], 0, -0.2);

  b.use(0xc4c4c4);

  for (const [text, k] of [
    ["103", 1],
    ["105", 3],
    ["107", 5],
  ] as const)
    e.letters(text, [(PIERS[k][0] + PIERS[k][1]) / 2, 1.75, 0.07], 0.32, {
      flat: true,
      depth: 0.01,
    });

  b.use(GREEN, 0x303030);

  for (const side of hanging(e, 6.4, [0.2, 1.5], [3.35, 3.85], 0.09)) {
    b.use(IRON);
    side.letters("ZAMBESI", [side.length / 2, 3.48, 0.01], 0.22, {
      flat: true,
      depth: 0.01,
    });
    b.use(GREEN, 0x303030);
  }
}

/** The glass canopy, that tips up towards the street on round steel arms. */
function canopy(e: Elevation, panes: Panes) {
  const { b } = e;
  const [l, r] = [0.3, 19.2];

  const [near, far] = [
    [0.15, 5.25],
    [2.75, 6.1],
  ];

  panes.sheet(
    [
      e.at([l, near[1], near[0]]),
      e.at([r, near[1], near[0]]),
      e.at([r, far[1], far[0]]),
      e.at([l, far[1], far[0]]),
    ],
    [0, 1, 0],
    24,
    4,
    { tone: 0.45, day: 0.42, night: 0.3, mesh: 0 }
  );
  b.use(STEEL);

  for (const u of [1.05, 4.7, 7.95, 11.4, 14.7, 18.3]) {
    rod(e, [u, near[1] - 0.12, 0], [u, far[1] - 0.12, far[0] + 0.2], 0.09, 6);
    rod(e, [u, far[1], far[0] - 0.2], [u, 7.35, 0.02], 0.02);
  }

  for (const t of [0, 0.5, 1]) {
    const [v, y] = [0, 1].map((k) => near[k] + (far[k] - near[k]) * t);
    e.block([l, r], [y - 0.07, y - 0.01], v + 0.03, v - 0.03);
  }
}

export const commercialTravellers: Civic = {
  id: "commercial-travellers",
  name: "Commercial Travellers’ Building",
  osm: 597938079,
  site: [1748786.4, 5427963, 1.3],
  create: () => {
    const b = new ModelBuilder();
    const panes = new Panes();
    const [start, end] = outside(BLOCK, OUT);
    const e = new Elevation(b, start, end);

    brickwork(e, panes);
    base(e, panes);
    top(e, panes);
    shops(e, panes);
    canopy(e, panes);

    // The front's two ends, back to the block.
    b.use(CREAM);

    for (const [u, side] of [
      [WIDE[0], -1],
      [WIDE[1], 1],
    ])
      e.face(
        [
          [u, DOWN, -OUT],
          [u, DOWN, 0],
          [u, TOP - 0.4, 0],
          [u, TOP - 0.4, -OUT],
        ],
        [side, 0, 0]
      );

    return { solid: b.build(), glass: panes.build() };
  },
};

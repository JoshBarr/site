import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { bars, leaves, ribbed } from "./courtenayEast";
import { clearOf, flank, SUNK } from "./courtenayParts";
import { sashes } from "./cubaParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { around, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { coursed, wire } from "./teAroParts";
import type { Civic } from "./types";

// 11-13 Courtenay Place, 1911: four brick gables in a row over one verandah,
// each with two windows under blind arches. The brick has never been painted.
// Beside it is the black steel canopy over the way in to Hyde Lane.
//
// The front, the shops and the signs are off an agent's photos (2025), one of
// them square on, with Tom Ackroyd's (Wikimedia Commons, 2023) for the gables.
// Its widths, and the gables' height, are off the council's textured survey and
// its block, whose roofs are behind them.
//
// The council's block has an older gabled canopy over the lane, which has gone.
// Guessed: how far back the lane's canopy goes, and its gate.

const BRICK = 0x686868;
const MORTAR = 0x747474;
const DEEP = 0x585858;
const CLAY = 0x7c7c7c;
const FRAME = 0x565656;
const METAL = 0x8e8e8e;
const LEAD = 0x5a5a5a;
const BLACK = 0x3e3e3e;
const WHITE = 0xb4b4b4;
const TILE = 0x4c4c4c;

const START: Place = [14.7, -13.6];
const END: Place = [-0.9, -20.6];

const FOOT = -1.1;
const SHEET = 4.36;
const EAVES = 9.5;
const PEAK = 11.1;

const PIERS: readonly Span[] = [
  [0, 0.44],
  [3.98, 4.5],
  [8.05, 8.6],
  [12.28, 12.85],
  [16.58, 17.1],
];

/** The gables' own middles, in front of the council's roofs. */
const RIDGES = [1.98, 6.35, 10.46, 14.79];

const WINDOWS = [1.38, 3.02, 5.5, 7.14, 9.64, 11.28, 13.92, 15.56];
const SPRING = 7.73;

/** The recess each window's in, with its blind arch. */
const recess = (u: number): Opening => ({
  u: around(u, 0.6),
  y: [5.34, SPRING + 0.6],
  rise: 0.6,
});

function upper(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;
  const holes = WINDOWS.map(recess);
  b.use(BRICK);
  front.skin([0, length], [4.2, EAVES], 0, holes, SUNK - 0.06);

  for (const [i, u] of WINDOWS.entries()) {
    const hole: Opening = { u: around(u, 0.53), y: [5.47, 7.56] };

    // Herringbone under the arch, as slanting courses that meet in a point.
    b.use(DEEP);
    patch(front, around(u, 0.6), [7.72, SPRING + 0.6], -0.07);
    b.use(MORTAR);

    for (const side of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const y = 7.76 + k * 0.13;
        const wide = 0.5 - k * 0.08;
        sheet(
          front,
          [
            [u, y + 0.1],
            [u, y + 0.13],
            [u + side * wide, y - wide * 0.05 + 0.03],
            [u + side * wide, y - wide * 0.05],
          ],
          -0.062
        );
      }

    // A course of upright bricks over the glass, and the arch's own.
    b.use(CLAY);
    front.block(around(u, 0.6), [7.56, 7.74], -0.03, SUNK - 0.05);
    b.use(DEEP);
    front.row(around(u, 0.58), [7.58, 7.72], -0.024, 0.13, 0.02);
    b.use(BRICK);

    for (const side of [-1, 1])
      front.block(
        around(u + side * 0.565, 0.036),
        [5.34, 7.56],
        -0.07,
        SUNK - 0.05,
        "upright"
      );
    b.use(CLAY);
    front.band(head(recess(u)), 0.17, 0.03);
    b.use(DEEP);
    rim(
      front,
      head(recess(u)).map(([p, y]) => [p, y]),
      0.03,
      0.036
    );

    sashes(front, glass, hole, {
      v: SUNK,
      paint: FRAME,
      meet: 0.56,
      small: [4, 3],
      lit: 0.55,
      seed: 11 + Math.floor(i / 2),
      frame: 0.065,
    });
    front.block(around(u, 0.035), [5.47, 6.64], SUNK + 0.05, SUNK, "upright");
    b.use(CLAY);
    front.block(around(u, 0.72), [5.22, 5.36], 0.05, SUNK - 0.05);
  }

  // Its clay string course, and the lead over the verandah.
  b.use(CLAY);
  front.block([0, length], [4.8, 4.9], 0.07);
  b.use(LEAD);
  front.block([0, length], [4.2, 4.8], 0.03);
}

/** Piers, gables and downpipes, and the bricks' courses between them. */
function bays(front: Elevation) {
  const { b } = front;

  for (const [l, r] of PIERS) {
    b.use(BRICK);
    front.block([l, r], [4.9, 8.9], 0.11, 0, "upright");
    front.block([l - 0.3, r + 0.3], [8.86, EAVES - 0.2], 0.24);
    b.use(CLAY);
    front.block([l - 0.33, r + 0.33], [EAVES - 0.2, EAVES], 0.31, -0.3);
  }

  for (let i = 1; i < PIERS.length; i++) {
    const [l, r] = [PIERS[i - 1][1], PIERS[i][0]];
    const middle = RIDGES[i - 1];
    const half = 1.62;

    coursed(front, [l, r], [8.6, EAVES - 0.24], 0.006, {
      paint: MORTAR,
      every: 0.17,
      half: 0.009,
    });
    coursed(front, [l, r], [4.9, 5.24], 0.006, {
      paint: MORTAR,
      every: 0.17,
      half: 0.009,
    });

    // The gable itself, on a band of clay, with a flat metal cap.
    b.use(BRICK);
    front.shape(
      [
        [middle - half, EAVES],
        [middle + half, EAVES],
        [middle, PEAK],
      ],
      0,
      -0.3
    );
    front.face(
      [
        [middle - half, EAVES, -0.3],
        [middle + half, EAVES, -0.3],
        [middle, PEAK, -0.3],
      ],
      [0, 0, -1]
    );
    b.use(CLAY);
    front.block([l, r], [EAVES - 0.2, EAVES], 0.19);
    b.use(MORTAR);

    for (let k = 1; k < 8; k++) {
      patch(
        front,
        around(middle, half * (1 - k / 9)),
        around(EAVES + ((PEAK - EAVES) * k) / 9, 0.009),
        0.006
      );
    }

    b.use(CLAY);
    front.disc(middle, 10.62, 0.1, 0.05, { sides: 6, back: 0 });
    b.use(LEAD);
    front.band(
      [
        [middle - 1.74, 9.18],
        [middle, 10.89],
        [middle + 1.74, 9.18],
      ],
      0.18,
      0.22,
      -0.34
    );

    // A clay pipe beside each pier, bent out over the verandah at its foot.
    b.use(CLAY);
    const u = r - 0.13;
    front.block(around(u, 0.055), [4.75, 8.9], 0.15, 0.03);
    front.block(around(u, 0.1), [8.72, 8.9], 0.2, 0);
    front.block(around(u, 0.055), [4.5, 4.75], 0.34, 0.03);

    for (const y of [5.9, 7.6])
      front.block(around(u, 0.09), [y, y + 0.05], 0.17, 0);
  }
}

/** The verandah. */
function verandah(front: Elevation) {
  const { b, length } = front;
  const out = 1.98;
  const [low, high]: Span = [2.62, 3.5];
  ribbed(
    front,
    [-0.12, length + 0.1],
    [
      [0, SHEET],
      [out - 0.05, 3.44],
    ],
    { tone: METAL, rib: 0x787878, every: 0.62, foot: 2.75, wide: 0.04 }
  );

  for (const [span, tone] of [
    [[-0.3, 3.77], 0x444444],
    [[3.8, 13.88], BLACK],
    [[13.91, length + 0.2], TILE],
  ] as const) {
    b.use(tone);
    front.block(span, [low, high], out + 0.05, out - 0.05);
  }

  // Chains hold it up, a pair to each pier.
  b.use(0x747474);

  for (const [l, r] of PIERS)
    for (const u of [l + 0.06, r - 0.06])
      wire(b, front.at([u, 5.05, 0.1]), front.at([u, 3.6, out - 0.2]), 0.018);
  b.use(0x808080, 0xffffff);

  for (const u of [2.4, 7, 10.8, 14.8])
    front.block(around(u, 0.4), [2.66, 2.71], 1.2, 1.08);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const holes: readonly Opening[] = [
    { u: [0.88, 4.25], y: [-0.28, 2.35] },
    { u: [5.6, 8], y: [-0.4, 2.2] },
    { u: [9.5, 11.95], y: [-0.4, 2.05] },
    { u: [13.75, 15.75], y: [-0.4, 2.25] },
  ];

  b.use(BRICK);
  front.skin([0, length], [FOOT, 4.2], 0, [...holes], SUNK - 0.06);

  // Upright black boards round the first shop.
  b.use(BLACK);

  for (const [span, high] of [
    [
      [0, 0.88],
      [FOOT, 3],
    ],
    [
      [4.25, 5.05],
      [FOOT, 3],
    ],
    [
      [0.88, 4.25],
      [2.35, 3],
    ],
  ] as const) {
    b.use(BLACK);
    front.block(span, high, 0.05);
    b.use(0x4a4a4a);
    front.row(span, high, 0.056, 0.2, 0.02);
  }

  b.use(0x9a9a9a);
  front.block([0.12, 0.72], [0.35, 1.4], 0.12, 0.05);
  b.use(WHITE);

  for (const [span, high] of [
    [
      [5.35, 5.6],
      [FOOT, 3],
    ],
    [
      [8, 8.2],
      [FOOT, 3],
    ],
    [
      [5.6, 8],
      [2.2, 3],
    ],
    [
      [9.35, 12.05],
      [2.2, 3],
    ],
  ] as const)
    front.block(span, high, 0.04);

  // Dark tiles round the last shop's way in, laid like bricks.
  for (const [span, high] of [
    [
      [12.92, 13.75],
      [FOOT, 3],
    ],
    [
      [15.75, length],
      [FOOT, 3],
    ],
    [
      [13.75, 15.75],
      [2.25, 3],
    ],
  ] as const) {
    b.use(TILE);
    front.block(span, high, 0.09);
    b.use(0x686868);

    for (let y = -0.4; y < 2.95; y += 0.17)
      if (y > high[0]) patch(front, [span[0], span[1]], [y, y + 0.014], 0.096);
  }

  for (const [i, { count, panel, paint }] of [
    { count: 3, panel: 0, paint: 0x4a4a4a },
    { count: 2, panel: 0, paint: 0x4a4a4a },
    { count: 4, panel: 0, paint: 0x505050 },
    { count: 3, panel: 0, paint: 0x424242 },
  ].entries())
    leaves(front, glass, holes[i], {
      count,
      paint,
      v: SUNK,
      panel,
      glow: i === 0 ? 0xa0 : 0x70,
      seed: 110 + i,
    });

  // Plants on the sill, and notices on the glass.
  b.use(0x5e5e5e);

  for (const u of [6.2, 6.7, 7.4])
    front.disc(u, 0.1, 0.26, SUNK + 0.02, { sides: 7 });
  b.use(0xa8a8a8);

  for (const u of [9.72, 11.6])
    front.row([u - 0.14, u + 0.2], [0.2, 1.5], SUNK + 0.04, 0.18, 0.13);

  for (const [l, r] of PIERS.slice(1, 4)) {
    b.use(BRICK);
    front.block([l + 0.05, r + 0.2], [FOOT, 3], 0.12, 0, "upright");
  }
}

/** The lane's canopy: a black steel box with boards under it, on posts. */
function lane(front: Elevation) {
  const { b } = front;
  const span: Span = [-3.32, -0.2];
  const [low, high]: Span = [5.62, 6.66];
  b.use(0x424242);
  front.block(span, [low, high], 3.45, -2.6);
  front.face(
    [
      [span[0], low, -2.6],
      [span[1], low, -2.6],
      [span[1], high, -2.6],
      [span[0], high, -2.6],
    ],
    [0, 0, -1]
  );
  b.use(0x7a7a7a);

  const boards: Span = [span[0] + 0.14, span[1] - 0.14];
  front.face(
    [
      [boards[0], low - 0.012, -2.4],
      [boards[1], low - 0.012, -2.4],
      [boards[1], low - 0.012, 3.3],
      [boards[0], low - 0.012, 3.3],
    ],
    [0, -1, 0]
  );
  b.use(0x5c5c5c);

  for (let u = boards[0] + 0.24; u < boards[1]; u += 0.24)
    front.face(
      [
        [u, low - 0.022, -2.4],
        [u + 0.02, low - 0.022, -2.4],
        [u + 0.02, low - 0.022, 3.3],
        [u, low - 0.022, 3.3],
      ],
      [0, -1, 0]
    );
  b.use(0x808080, 0xffffff);

  for (const v of [-1.4, 0.6, 2.4])
    front.block(
      around(-1.76, 0.07),
      [low - 0.05, low - 0.02],
      v + 0.07,
      v - 0.07
    );

  // Its posts go on down the lane, a pair at a time, with bars between.
  for (const v of [-0.3, -2.5, -4.9, -7.3])
    for (const u of [span[0] + 0.1, span[1] - 0.12]) {
      b.use(0x444444);
      front.block(around(u, 0.08), [-1.4, low], v + 0.08, v - 0.08);

      if (v < -2.6)
        front.block([u - 0.08, u + 0.08], [low - 0.16, low], v + 2.4, v + 0.08);
    }

  b.use(BLACK);

  for (const v of [-4.9, -7.3])
    front.block(
      [span[0] + 0.1, span[1] - 0.1],
      [low - 0.16, low],
      v + 0.08,
      v - 0.08
    );
  bars(front, [-3.1, -2.2], [-1.1, 1.8], -0.3, 0.13, 0.03);
  front.block([-3.1, -2.2], [1.8, 1.86], -0.27, -0.33);
}

export const courtenay11: Civic = {
  id: "courtenay-11",
  name: "11 to 13 Courtenay Place",
  osm: 295313326,
  site: [1749267.6, 5427044.2, 4.1],
  // The lane's old canopy, a gable of iron between this and next door.
  gone: [
    {
      outline: [
        [17.55, -11.61],
        [14.59, -12.94],
        [16.19, -16.5],
        [19.15, -15.17],
      ],
      high: 4.4,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, START, END);
    const { length } = front;

    upper(front, glass);
    bays(front);
    verandah(front);
    street(front, glass);
    lane(front);
    b.use(BRICK);
    flank(front, 0, -1, [FOOT, EAVES], 0);
    flank(front, length, 1, [FOOT, EAVES], 0);

    return { solid: b.build(), glass: glass.build() };
  },
};

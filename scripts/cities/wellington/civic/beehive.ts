import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation } from "./elevation";
import { flat, type Place, wall } from "./plan";
import { type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// The Beehive, the executive wing of Parliament: Basil Spence's drum of
// offices on a ring of columns, finished in 1981, with the podium it stands
// on, the low wing behind it and the glazed links to Parliament House.
//
// The heights are off LINZ's lidar, moved onto the council's ground, and the
// radii are the council's block's and the lidar's, which agree. The rest is
// off photos on Wikimedia Commons: from below by the Cenotaph (Jakob, 2026)
// and by Parliament's steps (2012), level from Molesworth Street, and from a
// tower on The Terrace, as well as the 2025 aerial. There are 30 columns and
// 150 fins to a floor by fitting circles to where they are in those. Which
// windows are lit, the rooms behind the columns, the low wing's windows and
// the podium's courtyard side are guesses.

/** Clockwise from east as it's seen from above: Parliament House's own turn. */
const TURN = 3.2;

const COLUMNS = 30;
const FINS = 150;
const BAY = 360 / COLUMNS;
const FIN = 360 / FINS;

/** Facets round what's smooth, and round what's hardly seen. */
const ROUND = 150;
const ROUGH = 75;

const GROUND = -5.6;
const PODIUM = 4;
const SAUCER = 6;
const SOFFIT = 16.05;
const SLAB = 16.45;

/** The office floors' ledges from the lowest: how high, and how far out. */
const LEDGES = [
  [20.3, 23.7],
  [23.95, 22.5],
  [27.6, 21.3],
  [31.25, 20.1],
  [34.9, 18.9],
] as const;

/** A ledge's face, how far fins stand out from it, and how far windows are in. */
const BAND = 1;
const PROUD = 0.6;
const SET = 0.03;

const CABINET = 34.9;
const EAVE = 38.45;

const CONCRETE = 0xa8a8a8;
const PALE = 0xb6b6b6;
const FIN_GREY = 0x9c9c9c;
const BOARDED = 0x6c6c6c;
const MARBLE = 0xc0c0c0;
const STONE = 0xa2a2a2;
const PAVED = 0x727272;
const COPPER = 0x4c4c4c;
const SEAM = 0x5c5c5c;
const LOUVRE = 0x424242;
const BRONZE = 0x464646;
const DARK = 0x3a3a3a;
const SHADE = 0x3c3c3c;
const RAIL = 0x404040;
const WHITE = 0xd0d0d0;
const LAMP = 0x808080;

const OFFICE: Look = { tone: 0.05, day: 0.8, night: 0.22, mesh: 0 };
const HALL: Look = { tone: 0.04, day: 0.8, night: 0.16, mesh: 0 };

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  let n = Math.round(seed) >>> 0;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) >>> 0;
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39) >>> 0;

  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/** Which way that is from the middle, x and z. */
const way = (degrees: number): Place => {
  const angle = ((degrees + TURN) * Math.PI) / 180;

  return [Math.cos(angle), Math.sin(angle)];
};

/** Out from the middle, and up. */
type Edge = readonly [out: number, up: number];

const point = (degrees: number, [r, y]: Edge): Vec => {
  const [x, z] = way(degrees);

  return [x * r, y, z * r];
};

/** The same, moved `across` clockwise: for what's as thick all the way in. */
const beside = (degrees: number, [r, y]: Edge, across: number): Vec => {
  const [x, z] = way(degrees);

  return [x * r - z * across, y, z * r + x * across];
};

/** An outline spun round the middle: up its outside, then in over the top. */
function spin(
  b: ModelBuilder,
  outline: Edge[],
  steps: number,
  [start, end]: readonly [number, number] = [0, 360]
) {
  for (let i = 0; i < steps; i++) {
    const [p, q] = [i, i + 1].map((k) => start + ((end - start) * k) / steps);

    for (let k = 1; k < outline.length; k++) {
      const [low, high] = [outline[k - 1], outline[k]];
      const [dr, dy] = [high[0] - low[0], high[1] - low[1]];

      const behind = point((p + q) / 2, [
        (low[0] + high[0]) / 2 - dy,
        (low[1] + high[1]) / 2 + dr,
      ]);

      b.quad(
        behind,
        point(p, low),
        point(q, low),
        point(q, high),
        point(p, high)
      );
    }
  }
}

/** A plate that points at the middle, `thick` m through, with its edges. */
function plate(
  b: ModelBuilder,
  degrees: number,
  outline: Edge[],
  thick: number,
  /** Its edges that show, from one corner to the next. */
  edges: number[]
) {
  const [near, far] = [-thick / 2, thick / 2];
  const at = (side: number) => outline.map((p) => beside(degrees, p, side));
  const [left, right] = [at(near), at(far)];
  b.polygon(right[0], left);
  b.polygon(left[0], right);

  const middle = beside(
    degrees,
    [
      outline.reduce((sum, p) => sum + p[0] / outline.length, 0),
      outline.reduce((sum, p) => sum + p[1] / outline.length, 0),
    ],
    0
  );

  for (const k of edges) {
    const next = (k + 1) % outline.length;
    b.quad(middle, left[k], left[next], right[next], right[k]);
  }
}

/** Thin uprights under a rail, all the way round. */
function railing(b: ModelBuilder, r: number, foot: number, every: number) {
  const n = Math.round((Math.PI * 2 * r) / every);
  b.use(RAIL);
  spin(
    b,
    [
      [r, foot + 0.98],
      [r, foot + 1.04],
      [r - 0.05, foot + 1.04],
    ],
    ROUGH
  );

  for (let i = 0; i < n; i++) {
    const at = (360 * i) / n;

    b.quad(
      point(at, [r - 1, foot]),
      beside(at, [r, foot], -0.014),
      beside(at, [r, foot], 0.014),
      beside(at, [r, foot + 0.98], 0.014),
      beside(at, [r, foot + 0.98], -0.014)
    );
  }
}

const station = (degrees: number, r: number): Station => {
  const out = way(degrees);

  return { at: [out[0] * r, out[1] * r], out };
};

/** The dish it all stands on, and the ring of columns with the halls in it. */
function columns(b: ModelBuilder, glass: PaneBuilder) {
  b.use(DARK);
  spin(
    b,
    [
      [21, PODIUM],
      [21, 4.75],
    ],
    ROUGH
  );
  b.use(BOARDED);
  spin(
    b,
    [
      [21, 4.75],
      [26.9, 5.45],
    ],
    ROUGH
  );
  b.use(PALE);
  spin(
    b,
    [
      [26.9, 5.45],
      [27.2, 5.5],
      [27.2, SAUCER],
    ],
    ROUND
  );
  b.use(PAVED);
  spin(
    b,
    [
      [27.2, SAUCER],
      [18.5, SAUCER],
    ],
    ROUGH
  );
  railing(b, 27.05, SAUCER + 0.06, 0.6);

  // The slab over them, its edge deeper than it is.
  b.use(0x5e5e5e);
  spin(
    b,
    [
      [18.5, SOFFIT],
      [25.6, SOFFIT],
      [25.6, 15.8],
    ],
    ROUGH
  );
  b.use(PALE);
  spin(
    b,
    [
      [25.6, 15.8],
      [25.9, 15.8],
      [25.9, SLAB],
    ],
    ROUND
  );
  b.use(0x9a9a9a);
  spin(
    b,
    [
      [25.9, SLAB],
      [23.4, SLAB],
    ],
    ROUGH
  );
  railing(b, 25.75, SLAB + 0.06, 0.6);

  // What's behind the glass: two floors round a core.
  const [front, core, gallery] = [23.15, 18.6, 12.4];
  b.use(0x6a6a6a, 0x202020);
  spin(
    b,
    [
      [core, SOFFIT - 0.9],
      [front, SOFFIT - 0.9],
    ],
    COLUMNS
  );
  b.use(0x505050, 0x141414);
  spin(
    b,
    [
      [front, gallery],
      [core, gallery],
    ],
    COLUMNS
  );
  b.use(0x8a8a8a, 0x2c2c2c);
  spin(
    b,
    [
      [core, gallery - 0.35],
      [front, gallery - 0.35],
    ],
    COLUMNS
  );

  for (let i = 0; i < COLUMNS; i++) {
    const at = i * BAY;

    for (const [low, high, k] of [
      [SAUCER, gallery - 0.35, 1],
      [gallery, SOFFIT - 0.9, 2],
    ]) {
      const chance = roll(i * 37 + k * 101);
      const grey = Math.round(0x48 + 0x48 * chance);
      b.use(grey * 0x010101, Math.round(0x18 + 0x34 * chance) * 0x010101);
      spin(
        b,
        [
          [core, low],
          [core, high],
        ],
        1,
        [at, at + BAY]
      );
    }

    // A chandelier to a bay upstairs, and lamps in the ceiling below.
    b.use(LAMP, 0xf0f0f0);

    for (const [r, y, half, turn] of [
      [21.4, 14.2, 0.13, 3.4],
      [21.4, 14.2, 0.13, 8.6],
      [21, gallery - 0.45, 0.09, 3],
      [21, gallery - 0.45, 0.09, 6],
      [21, gallery - 0.45, 0.09, 9],
    ]) {
      const [p, q] = [-half, half].map((side) =>
        beside(at + turn, [r, y], side)
      );

      b.quad(
        point(at + turn, [r - 1, y]),
        p,
        q,
        [q[0], y + half * 1.6, q[2]],
        [p[0], y + half * 1.6, p[2]]
      );
    }
  }

  // North, where the way in from Parliament House is, a bay has louvres.
  const LINKED = Math.round((-88 - TURN + 360) / BAY);

  for (let i = 0; i < COLUMNS; i++) {
    const at = i * BAY;

    b.use(CONCRETE);
    plate(
      b,
      at,
      [
        [24.35, SAUCER],
        [25.62, SAUCER],
        [25.62, 15.82],
        [24.35, 15.82],
      ],
      0.46,
      [1, 3]
    );

    // Two short beams tie each to a pier faced in marble.
    for (const y of [11.55, 12.4])
      plate(
        b,
        at,
        [
          [23.65, y],
          [24.4, y],
          [24.4, y + 0.38],
          [23.65, y + 0.38],
        ],
        0.36,
        [0, 2]
      );

    b.use(MARBLE);
    plate(
      b,
      at,
      [
        [22.95, SAUCER],
        [23.7, SAUCER],
        [23.7, 15.2],
        [22.95, 15.2],
      ],
      0.6,
      [1]
    );

    b.use(FIN_GREY);

    for (const k of [0, 1, 2])
      plate(
        b,
        at + (k * BAY) / 3,
        [
          [22.9, 15.1],
          [23.6, 15.1],
          [25.65, 15.72],
          [25.65, SOFFIT],
          [22.9, SOFFIT],
        ],
        0.3,
        k ? [0, 1, 2] : [0, 1]
      );

    const side = 0.76;

    if (i === LINKED || i === LINKED + 1) {
      b.use(LOUVRE);
      spin(
        b,
        [
          [23.3, SAUCER],
          [23.3, 15.2],
        ],
        1,
        [at + side, at + BAY - side]
      );
      b.use(SEAM);

      for (let y = 12.2; y < 15; y += 0.28)
        spin(
          b,
          [
            [23.3, y + 0.12],
            [23.42, y],
            [23.42, y + 0.05],
          ],
          1,
          [at + side, at + BAY - side]
        );

      continue;
    }

    const panes = 8;
    const step = (BAY - side * 2) / panes;

    for (let k = 0; k < panes; k++)
      for (const [low, high, rise] of [
        [SAUCER, 12, 2],
        [12.75, 15.1, 0],
      ])
        glass.bay(
          station(at + side + step * k, 23.2),
          station(at + side + step * (k + 1), 23.2),
          {
            bay: k,
            off: 0,
            foot: [low, low],
            head: [high, high],
            sill: low,
            rise: rise || high - low,
            lookAt: HALL,
          }
        );

    b.use(BRONZE);
    spin(
      b,
      [
        [23.2, 12],
        [23.24, 12],
        [23.24, 12.75],
        [23.2, 12.75],
      ],
      1,
      [at + side, at + BAY - side]
    );
    b.use(DARK);
    spin(
      b,
      [
        [23.2, 15.1],
        [23.2, SOFFIT],
      ],
      1,
      [at + side, at + BAY - side]
    );
  }
}

/** One of the five floors of offices, from `foot` up to its ledge's top. */
function offices(
  b: ModelBuilder,
  glass: PaneBuilder,
  floor: number,
  foot: number
) {
  const [top, face] = LEDGES[floor];
  const under = top - BAND;
  const outer = face + PROUD;
  const window = face - SET;
  const inner = LEDGES[floor + 1]?.[1] ?? 14;

  b.use(PALE);
  spin(
    b,
    [
      [face, under],
      [face, top],
    ],
    ROUND
  );
  b.use(0x969696);
  spin(
    b,
    [
      [face, top],
      [inner - 0.3, top],
    ],
    ROUGH
  );

  // The slat between the fins that shades the glass.
  const slat = under - 0.78;
  b.use(PALE);
  spin(
    b,
    [
      [window, slat],
      [outer - 0.16, slat],
      [outer - 0.16, slat + 0.1],
    ],
    ROUGH
  );

  for (let i = 0; i < FINS; i++) {
    const at = i * FIN;

    b.use(FIN_GREY);
    plate(
      b,
      at,
      [
        [window - 0.02, foot],
        [outer, foot],
        [outer, under - 0.92],
        [face, under],
        [window - 0.02, under],
      ],
      0.2,
      [1, 2]
    );

    // Offices are lit a few together, and here and there one that isn't.
    const bay = Math.floor(i / 5 + roll(floor * 91) * 3);
    const busy = roll(floor * 1009 + bay * 31) < 0.42;
    const on = roll(floor * 2003 + i * 17) < (busy ? 0.86 : 0.07);
    const chance = roll(floor * 503 + i * 13);
    const blind = 0x30 + Math.round(chance * chance * 0x4c);

    b.use(
      blind * 0x010101,
      (on ? 0x78 + Math.round(0x58 * chance) : 0x0a) * 0x010101
    );
    spin(
      b,
      [
        [window - 0.3, foot],
        [window - 0.3, under],
      ],
      1,
      [at, at + FIN]
    );
    glass.bay(station(at, window), station(at + FIN, window), {
      bay: i,
      off: 0,
      foot: [foot, foot],
      head: [under, under],
      sill: foot,
      rise: under - foot,
      lookAt: OFFICE,
    });
  }
}

/** The Cabinet's floor under the roof, set back behind leaning posts. */
function cabinet(b: ModelBuilder, glass: PaneBuilder) {
  railing(b, 18.72, CABINET + 0.05, 0.6);

  b.use(0x9c9c9c);
  spin(
    b,
    [
      [15, EAVE + 0.3],
      [18, EAVE],
    ],
    ROUGH
  );

  for (let i = 0; i < COLUMNS; i++) {
    const at = i * BAY;
    b.use(PALE);
    plate(
      b,
      at,
      [
        [16.15, CABINET],
        [16.8, CABINET],
        [16.1, EAVE + 0.18],
        [15.45, EAVE + 0.24],
      ],
      0.44,
      [1, 3]
    );
    b.use(SHADE);
    plate(
      b,
      at,
      [
        [16.05, EAVE + 0.08],
        [18, EAVE - 0.1],
        [18, EAVE],
        [16.05, EAVE + 0.2],
      ],
      0.07,
      [0]
    );

    const chance = roll(i * 59 + 7);
    b.use(
      Math.round(0x34 + 0x30 * chance) * 0x010101,
      (chance < 0.6 ? 0x90 : 0x10) * 0x010101
    );
    spin(
      b,
      [
        [15, CABINET],
        [15, EAVE + 0.3],
      ],
      2,
      [at, at + BAY]
    );

    for (let k = 0; k < 3; k++)
      glass.bay(
        station(at + (BAY * k) / 3, 15.4),
        station(at + (BAY * (k + 1)) / 3, 15.4),
        {
          bay: k,
          off: 0,
          foot: [CABINET, CABINET],
          head: [EAVE + 0.26, EAVE + 0.26],
          sill: CABINET,
          rise: 2.9,
          lookAt: OFFICE,
        }
      );
  }
}

/** The copper roof, from over its lip to the foot of the drum. */
const ROOF: Edge[] = [
  [18.25, 38.8],
  [17.85, 39.1],
  [16.05, 44],
  [15.55, 44.9],
  [14.6, 45.35],
  [9.3, 45.85],
];

/** How far out the roof is, at a height on its long slope. */
const slopeAt = (y: number) => 17.85 - ((y - 39.1) / 4.9) * 1.8;

/** Boxes of copper fins that stand out of the roof, six of them. */
const BOXES = 6;
const BOX_FINS = 11;
const BOX_FIN = 0.9;

function roof(b: ModelBuilder, glass: PaneBuilder) {
  b.use(COPPER);
  spin(b, [[18, EAVE], ...ROOF], ROUGH);

  // Its seams stand up from it, but where the boxes are.
  b.use(SEAM);

  for (let i = 0; i < FINS; i++) {
    const at = (i + 0.5) * FIN;
    const off = Math.abs(((at + 30) % 60) - 30);

    for (let k = 2; k < ROOF.length; k++) {
      if (k === 2 && off < 14) continue;
      const [p, q] = [ROOF[k - 1], ROOF[k]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);

      const [dr, dy] = [
        ((q[1] - p[1]) / long) * 0.11,
        (-(q[0] - p[0]) / long) * 0.11,
      ];

      b.quad(
        point(at - 1, p),
        point(at, p),
        point(at, q),
        point(at, [q[0] + dr, q[1] + dy]),
        point(at, [p[0] + dr, p[1] + dy])
      );
    }
  }

  for (let i = 0; i < BOXES; i++) {
    const at = i * 60;
    const span = (BOX_FIN * (BOX_FINS - 1)) / 2;

    // In it, its fins are side by side, not fanned out.
    const corner = (across: number, y: number, r: number): Vec =>
      beside(at, [Math.sqrt(r * r - across * across), y], across);

    for (let k = 0; k < BOX_FINS; k++) {
      const across = k * BOX_FIN - span;
      const thick = k && k < BOX_FINS - 1 ? 0.07 : 0.12;

      const outline = [
        [slopeAt(39.45) - 0.05, 39.45],
        [18, 39.3],
        [18, 44.1],
        [16.05, 44.1],
      ] as const;

      const [near, far] = [across - thick, across + thick].map((side) =>
        outline.map(([r, y]) => corner(side, y, r))
      );

      b.use(k % 2 ? COPPER : 0x545454);
      b.polygon(far[0], near);
      b.polygon(near[0], far);
      b.use(SEAM);
      b.quad(corner(across, 41, 15), near[1], near[2], far[2], far[1]);
      b.quad(corner(across, 40, 17), near[2], near[3], far[3], far[2]);
    }

    // Behind them it's dark, with a window in the middle.
    const back = (from: number, to: number, y: [number, number], out: number) =>
      b.quad(
        point(at, [0, y[0]]),
        corner(from, y[0], slopeAt(y[0]) + out),
        corner(to, y[0], slopeAt(y[0]) + out),
        corner(to, y[1], slopeAt(y[1]) + out),
        corner(from, y[1], slopeAt(y[1]) + out)
      );

    b.use(DARK);

    for (let k = 0; k < 4; k++)
      back(
        -span + (span * k) / 2,
        -span + (span * (k + 1)) / 2,
        [39.6, 44],
        0.07
      );

    b.use(DARK, i % 3 ? 0x707070 : 0x0c0c0c);
    back(-1.35, 1.35, [40.6, 43.2], 0.14);
  }

  // The drum on top, ribbed, with a parapet round its roof.
  const [drum, foot, top] = [9.3, 45.8, 49.3];
  b.use(COPPER);
  spin(
    b,
    [
      [drum, foot],
      [drum, top],
      [drum - 0.3, top],
      [drum - 0.3, 48.3],
    ],
    96
  );
  b.use(0x5c5c5c);
  spin(
    b,
    [
      [drum - 0.3, 48.3],
      [0, 48.3],
    ],
    48
  );
  b.use(SEAM);

  for (let i = 0; i < 144; i++) {
    const at = (i * 360) / 144;
    const window = Math.abs(((at + 60) % 60) - 30) < 8.5;

    b.quad(
      point(at - 1, [drum, 47]),
      point(at, [drum, window ? 46.85 : foot]),
      point(at, [drum + 0.1, window ? 46.85 : foot]),
      point(at, [drum + 0.1, top]),
      point(at, [drum, top])
    );
  }

  for (let i = 0; i < BOXES; i++)
    for (let k = 0; k < 4; k++) {
      const [p, q] = [k, k + 1].map((n) => 22 + i * 60 + n * 4);
      b.use(SHADE, i % 2 ? 0x909090 : 0x101010);
      spin(
        b,
        [
          [drum + 0.03, 46.05],
          [drum + 0.03, 46.8],
        ],
        1,
        [p, q]
      );
      glass.bay(station(p, drum + 0.07), station(q, drum + 0.07), {
        bay: k,
        off: 0,
        foot: [46.05, 46.05],
        head: [46.8, 46.8],
        sill: 46.05,
        rise: 0.75,
        lookAt: OFFICE,
      });
    }
}

/** What's on the drum's roof: the mast on its three legs, and plant. */
function mast(b: ModelBuilder) {
  b.use(0x8c8c8c);
  spin(
    b,
    [
      [2.1, 48.3],
      [2.1, 50.1],
      [1.3, 50.1],
      [1.3, 50.6],
      [0, 50.6],
    ],
    16
  );

  b.use(0x747474);
  b.box([-6.6, 48.3, 3.4], [-3, 49.5, 5]);
  b.box([2.4, 48.3, -6.8], [5.6, 49.2, -5.4]);
  b.box([-7.2, 48.3, -2.6], [-6, 49.6, -1]);

  b.use(WHITE);
  b.sides = 6;
  const legs = [20, 140, 260];

  for (const at of legs) {
    b.cylinder(point(at, [2.1, 50]), point(at, [0.16, 56]), 0.14);
    b.cylinder(point(at, [1.45, 52]), point(at + 120, [1.45, 52]), 0.07);
    b.cylinder(point(at, [1.45, 52]), point(at + 120, [0.8, 54]), 0.05);
  }

  b.cylinder([0, 50.6, 0], [0, 58, 0], 0.17);
  b.cylinder([0, 58, 0], [0, 65.2, 0], 0.1);
  b.sides = 5;

  // Aerials on arms, either side.
  for (const at of [75, 200, 320]) {
    b.cylinder(point(at, [0.9, 53.2]), point(at, [2.5, 53.2]), 0.04);
    b.cylinder(point(at, [2.5, 52]), point(at, [2.5, 54.8]), 0.05);
  }

  b.sides = 8;

  // New Zealand's flag, blown out from the pole by the north-westerly.
  const waves = [0, 0.16, -0.1, 0.12, 0];

  for (let i = 1; i < waves.length; i++) {
    const [p, q] = [i - 1, i].map((k): Vec => {
      const out = 0.1 + k * 0.62;

      return [
        out * 0.72 - waves[k] * 0.7,
        64.4 - k * 0.09,
        out * 0.7 + waves[k] * 0.72,
      ];
    });

    b.use(i === 1 ? 0x7c7c7c : 0x484848);
    b.quad(
      [p[0] - 1, p[1], p[2] + 1],
      p,
      q,
      [q[0], q[1] - 1.4, q[2]],
      [p[0], p[1] - 1.4, p[2]]
    );
  }
}

/** The podium's corners from its north-east one, clockwise from above. */
const BASE: Place[] = [
  [28.9, -25.8],
  [25.9, 29.6],
  [-44.5, 25.7],
  [-41.4, -29.5],
];

function podium(b: ModelBuilder) {
  const middle: Place = [-8, 0];

  b.use(PAVED);
  flat(b, BASE, PODIUM);

  BASE.forEach((p, i) => {
    const q = BASE[(i + 1) % 4];
    const side = new Elevation(b, q, p);

    // Panels of stone, the least bit unlike each other, with a coping.
    const panels = Math.max(1, Math.round(side.length / 5.8));

    for (let k = 0; k < panels; k++) {
      const [l, r] = [k, k + 1].map((n) => (side.length * n) / panels);

      const tone =
        STONE + Math.round((roll(i * 71 + k * 7) - 0.5) * 14) * 0x010101;

      b.use(tone);
      wall(b, side.place(l, 0), side.place(r, 0), GROUND, PODIUM, middle);
      b.use(0x7e7e7e);
      side.block(
        [l - 0.02, l + 0.02],
        [GROUND, PODIUM - 0.3],
        0.015,
        0,
        "upright"
      );
    }

    b.use(PALE);
    side.block([0, side.length], [PODIUM - 0.28, PODIUM + 0.22], 0.08, -0.35);
  });

  // The rooms under it have skylights, three rows and two of odd ones.
  for (const x of [-38.5, -34.4, -30.3])
    for (let i = 0; i < 7; i++) {
      const z = -13.6 + i * 6;
      const lean = (z + 13.6) * -0.055;
      skylight(b, x + lean, z, 1.7, 0.85);
    }

  for (const [x, z] of [
    [-28.4, -23.9],
    [-24.9, -24],
    [-20.8, -23.8],
    [-16.4, -23.6],
    [-28.5, -18],
  ])
    skylight(b, x, z, 1.2, 0.9);
}

function skylight(
  b: ModelBuilder,
  x: number,
  z: number,
  wide: number,
  deep: number
) {
  b.use(0x5a5a5a);
  b.box(
    [x - wide / 2, PODIUM, z - deep / 2],
    [x + wide / 2, PODIUM + 0.3, z + deep / 2]
  );
  b.use(DARK, 0x282828);
  flat(
    b,
    [
      [x - wide / 2 + 0.1, z - deep / 2 + 0.1],
      [x + wide / 2 - 0.1, z - deep / 2 + 0.1],
      [x + wide / 2 - 0.1, z + deep / 2 - 0.1],
      [x - wide / 2 + 0.1, z + deep / 2 - 0.1],
    ],
    PODIUM + 0.32
  );
}

/** The long low wing behind, with a ribbed roof. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const corners: Place[] = [
    [-41.4, -29.5],
    [-44.5, 25.7],
    [-57.2, 25.1],
    [-54.2, -30.2],
  ];

  const top = 9;
  const middle: Place = [-49.3, -2.2];

  b.use(0x484848);
  flat(b, corners, top - 0.12);

  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4];
    const side = new Elevation(b, q, p);
    const low = i ? GROUND : PODIUM;
    b.use(STONE);
    wall(b, p, q, low, top, middle);
    b.use(PALE);
    side.block([0, side.length], [top - 0.75, top + 0.15], 0.35, -0.3);

    // Windows between fins down both long sides.
    if (i % 2) return;
    const bays = 24;
    const step = side.length / bays;

    for (let k = 0; k < bays; k++) {
      const u = k * step;
      b.use(CONCRETE);
      side.block([u - 0.12, u + 0.12], [low, top - 0.75], 0.3, 0, "upright");
      side.glaze(
        glass,
        { u: [u + 0.14, u + step - 0.14], y: [i ? 5.2 : 6.2, top - 0.95] },
        { across: 2, rise: 1.2, lit: 0.35, seed: i * 100 + k }
      );
    }
  });

  // The roof's ribs run the length of it.
  b.use(0x545454);

  for (let k = 1; k < 16; k++) {
    const share = k / 16;

    const [p, q] = [
      [corners[0], corners[3]],
      [corners[1], corners[2]],
    ].map(([r, s]): Place => [
      r[0] + (s[0] - r[0]) * share,
      r[1] + (s[1] - r[1]) * share,
    ]);

    b.quad(
      [p[0] + 1, top, p[1]],
      [p[0], top - 0.12, p[1]],
      [q[0], top - 0.12, q[1]],
      [q[0], top - 0.03, q[1]],
      [p[0], top - 0.03, p[1]]
    );
  }
}

/** The way in for visitors: a long bronze canopy, glazed below. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const corners: Place[] = [
    [32.1, -31.9],
    [31.8, -26.6],
    [10.8, -27.7],
    [11, -33],
  ];

  const middle: Place = [21.4, -29.8];
  const [foot, head, top] = [0, 3.7, 4.95];

  b.use(0x9a9a9a);
  flat(b, corners, top);
  b.use(0x5c5c5c, 0x303030);
  flat(b, corners, head, false);

  corners.forEach((p, i) => {
    const q = corners[(i + 1) % 4];
    b.use(BRONZE);
    wall(b, p, q, head, top, middle);
  });

  // Marble round the end, then glass, then slats as far as the steps.
  const end = new Elevation(b, corners[1], corners[0]);
  const north = new Elevation(b, corners[0], corners[3]);
  b.use(MARBLE);
  end.block([0, end.length], [foot - 1, head], -0.25, -0.6);
  north.block([0.25, 1.1], [foot - 1, head], -0.25, -0.6);
  b.use(STONE);
  north.block([1.1, 10], [foot - 1, 0.5], -0.25, -0.6);
  north.glaze(
    glass,
    { u: [1.1, 10], y: [0.5, head] },
    { v: -0.35, across: 9, lit: 1, glow: 0x90, behind: 0x48, rise: 3.2 }
  );
  b.use(SHADE, 0x181818);
  north.block([10, north.length], [foot - 1, head], -0.5, -0.9);
  b.use(SHADE);

  for (let u = 1.05; u < north.length; u += 1.05)
    north.block([u, u + 0.03], [head, top], 0.012, 0, "upright");

  // The slats are taller than the canopy's underside, in front of it.
  b.use(BRONZE);

  for (let u = 10.2; u < 18.5; u += 0.92)
    north.block([u, u + 0.16], [foot - 1, head + 0.45], 0.55, 0.02);

  for (let u = 0.6; u < 13; u += 1.95) {
    b.use(0x5a5a5a);
    north.block([u, u + 0.5], [-0.4, 1.75], 4.2, 3.7);
    b.use(WHITE);
    north.block([u - 0.01, u + 0.51], [1.52, 1.64], 4.21, 3.69, "upright");
  }

  // Lower roofs join it to the podium and the link.
  b.use(0x8c8c8c);
  b.box([-7.7, 0, -33.9], [-0.7, 4.5, -29.3]);
  b.box([3.9, 0, -32.9], [10.8, 4.5, -27.5]);
}

/** Glazed bridges to Parliament House, between posts of stone. */
function links(b: ModelBuilder, glass: PaneBuilder) {
  for (const [x0, x1, north, south, low, high, bays, floors] of [
    [-0.55, 3.75, -36.1, -23.6, 6, 12, 5, 2],
    [-52.2, -48.9, -36.5, -30, 5.2, 8.8, 3, 1],
  ]) {
    b.use(CONCRETE);
    b.box([x0, low - 0.5, north], [x1, low, south]);
    b.box([x0 - 0.1, high - 0.45, north], [x1 + 0.1, high, south]);
    b.use(0x9a9a9a, 0x3c3c3c);
    b.box([x0 + 1.6, low, north], [x1 - 1.6, high - 0.45, south]);

    for (const side of [
      new Elevation(b, [x1, south], [x1, north]),
      new Elevation(b, [x0, north], [x0, south]),
    ]) {
      const step = side.length / bays;
      const rise = (high - 0.45 - low) / floors;

      for (let k = 0; k <= bays; k++) {
        const u = Math.min(Math.max(k * step, 0.22), side.length - 0.22);
        b.use(PALE);
        side.block([u - 0.22, u + 0.22], [low, high - 0.45], 0.12, -0.3);
      }

      for (let f = 0; f < floors; f++) {
        const foot = low + rise * f;
        b.use(BRONZE);
        side.block([0, side.length], [foot, foot + 0.4], 0, -0.1);

        for (let k = 0; k < bays; k++)
          side.glaze(
            glass,
            {
              u: [k * step + 0.24, (k + 1) * step - 0.24],
              y: [foot + 0.4, foot + rise - (f + 1 < floors ? 0 : 0.05)],
            },
            { v: -0.05, across: 2, lit: 1, glow: 0x80, behind: 0x5c }
          );
      }
    }
  }
}

export const beehive: Civic = {
  id: "beehive",
  name: "The Beehive",
  osm: 26022581,
  site: [1748789.5, 5428810.9, 11.1],
  instead: "building",
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    podium(b);
    wing(b, glass);
    entrance(b, glass);
    links(b, glass);
    columns(b, glass);
    LEDGES.forEach((_, floor) =>
      offices(b, glass, floor, floor ? LEDGES[floor - 1][0] : SLAB)
    );
    cabinet(b, glass);
    roof(b, glass);
    mast(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

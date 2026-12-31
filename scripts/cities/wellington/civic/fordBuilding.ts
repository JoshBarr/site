import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import { barred } from "./taranakiParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The Colonial Motor Company's building of 1922 by J. M. Dawson, where cars
// came in crates and were put together a floor at a time on their way down. Its
// back on York Street still looks it: seven bays of steel windows, eight floors
// up. Courtenay Place has folded mirror glass, most likely from when it was
// strengthened and done up in 1986.
//
// York Street's off Kristina Hoeppner's photo of 2011 and Inner City
// Wellington's of about 2021, and the other front off Wei-Hang Chua's of 2012.
// Where each window is was read off the council's aerial photos of 2022.
//
// The name's in the plaster over York Street, in a flowing hand there and plain
// letters here. Guessed: York Street's lowest floor, which is behind cars and
// other buildings in every photo, and how far things stand out.

const CREAM = 0x949494;
const PALE = 0xa0a0a0;
const DARK = 0x686868;
const DEEP = 0x3e3e3e;
const PANEL = 0x868686;
const JOINT = 0x707070;
const GRID = 0xa8a8a8;
const ROOF = 0xb8b8b8;

const OUT = 0.24;

const MIRROR: Look = { tone: 0.13, day: 0.9, night: 0.35, mesh: 0 };

const BAYS: Span[] = [
  [0.8, 3.9],
  [4.95, 8.1],
  [9.15, 12.4],
  [13.45, 16.7],
  [17.7, 20.95],
  [22.05, 25.2],
  [26.2, 29.35],
];

const ROWS: Span[] = [
  [5.3, 7.1],
  [8.7, 10.6],
  [11.95, 13.85],
  [15.15, 17.05],
  [18.45, 20.35],
  [21.8, 23.7],
  [25.1, 27],
  [28.2, 30.1],
];

/** Four crosses in a dark strip, or however many it's told. */
function strapwork(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  count: number,
  across = false
) {
  const { b } = wall;
  b.use(DARK);
  wall.block([l, r], [low, high], OUT + 0.1, OUT);
  b.use(PALE);

  for (let i = 0; i < count; i++) {
    const [u, y] = across
      ? [l + ((r - l) * (i + 0.5)) / count, (low + high) / 2]
      : [(l + r) / 2, low + ((high - low) * (i + 0.5)) / count];

    const half = Math.min(across ? high - low : r - l, 0.5) * 0.34;

    for (const side of [-1, 1])
      sheet(
        wall,
        [
          [u - half - 0.03, y - side * half],
          [u - half + 0.03, y - side * half],
          [u + half + 0.03, y + side * half],
          [u + half - 0.03, y + side * half],
        ],
        OUT + 0.11
      );
  }
}

/** A round boss with diamonds that hang from it, as a chain. */
function drop(wall: Elevation, u: number) {
  const { b } = wall;

  b.use(DARK);
  wall.disc(u, 23.85, 0.32, OUT + 0.2, { sides: 10, back: OUT });

  for (const [y, half] of [
    [23.28, 0.26],
    [22.85, 0.24],
    [22.45, 0.2],
  ])
    wall.shape(
      [
        [u - half * 0.7, y],
        [u, y + half],
        [u + half * 0.7, y],
        [u, y - half],
      ],
      OUT + 0.1,
      OUT
    );
  b.use(CREAM);

  for (const y of [23.28, 22.85])
    sheet(
      wall,
      [
        [u - 0.08, y],
        [u, y + 0.12],
        [u + 0.08, y],
        [u, y - 0.12],
      ],
      OUT + 0.11
    );
}

function yorkStreet(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = [0.05, 30.15];

  const holes = ROWS.flatMap((y) => BAYS.map((u): Opening => ({ u, y })));

  b.use(CREAM);
  wall.skin([l, r], [4.5, 31.4], OUT, holes, 0.1);

  for (const { u, y } of holes)
    wall.glaze(
      glass,
      { u, y },
      {
        v: 0.17,
        across: 4,
        rise: (y[1] - y[0]) / 3,
        lit: 0.4,
        glow: 0x78,
      }
    );

  // Strings: two heavy dark ones, and a pale one between the top floors.
  for (const [tone, y, out] of [
    [DARK, [7.95, 8.2], 0.22],
    [DARK, [24.1, 24.32], 0.3],
    [DARK, [24.4, 24.52], 0.18],
    [PALE, [27.35, 27.5], 0.12],
    [DARK, [30.32, 30.5], 0.2],
    [DARK, [4.25, 4.5], 0.16],
  ] satisfies [number, Span, number][]) {
    b.use(tone);
    wall.block([l - 0.02, r + 0.02], y, OUT + out, OUT);
  }

  // Three little brackets stand at the head of each pier in the middle.
  b.use(DARK);

  for (const i of [1, 2, 3, 4]) {
    const u = (BAYS[i][1] + BAYS[i + 1][0]) / 2;

    for (const high of [30.36, 24.12])
      for (const side of [-0.26, 0, 0.26])
        wall.block(
          around(u + side, 0.07),
          [high - 0.85, high],
          OUT + 0.13,
          OUT
        );
  }

  for (const u of [0.27, 4.42, 25.68, 29.9]) {
    strapwork(wall, around(u, 0.21), [24.6, 31.4], 9);
    drop(wall, u);
  }

  for (const span of [BAYS[0], BAYS[6]]) {
    strapwork(wall, span, [30.62, 31.2], 6, true);
    b.use(PALE);
    wall.block(span, [27.5, 27.68], OUT + 0.12, OUT);
    wall.row(span, [27.18, 27.36], OUT + 0.1, 0.34, 0.16, OUT);
  }

  parapet(wall, [l, r]);

  // Hoods over vents between the floors, and the pipes.
  b.use(PALE);

  for (const y of [10.95, 14.2, 17.45, 20.75, 27.75])
    for (const u of [6.5, 15.05, 23.6])
      wall.block(around(u, 0.15), [y, y + 0.24], OUT + 0.2, OUT);

  b.sides = 5;
  b.use(JOINT);

  for (const u of [0.12, 25.35, 30.05])
    b.cylinder(
      wall.at([u, 0.3, OUT + 0.14]),
      wall.at([u, 31.6, OUT + 0.14]),
      0.06
    );
  b.sides = 8;
}

/** A low gable with a block at its middle, between two squarer ends. */
function parapet(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [from, to] = [4.7, 25.4];
  const [left, right] = [12.6, 17.5];

  b.use(CREAM);

  for (const line of [
    [
      [from, 31.4],
      [left, 31.4],
      [left, 32.5],
      [from, 32],
    ],
    [
      [left, 31.4],
      [right, 31.4],
      [right, 32.85],
      [left, 32.85],
    ],
    [
      [right, 31.4],
      [to, 31.4],
      [to, 32],
      [right, 32.5],
    ],
  ] satisfies Span[][])
    wall.shape(line, OUT, -0.25);

  for (const span of [
    [l, from],
    [to, r],
  ] satisfies Span[]) {
    b.use(CREAM);
    wall.block(span, [31.4, 32.55], OUT, -0.4);
    b.use(PALE);
    wall.block([span[0] - 0.1, span[1] + 0.1], [31.42, 31.66], OUT + 0.24, OUT);
    wall.block([span[0] + 0.5, span[1] - 0.5], [32.55, 32.9], OUT - 0.06, -0.6);
  }

  b.use(DARK);

  for (const line of [
    [
      [from, 31.98],
      [left, 32.48],
    ],
    [
      [left - 0.12, 32.83],
      [right + 0.12, 32.83],
    ],
    [
      [right, 32.48],
      [to, 31.98],
    ],
  ] satisfies Span[][])
    wall.band(line, 0.13, OUT + 0.12, -0.3);

  // The name, and an outline at each side of it like a ribbon.
  wall.letters("Ford", [15.05, 31.12, OUT], 1.25, {
    weight: 0.15,
    depth: 0.08,
    font: "plain",
  });

  for (const side of [-1, 1]) {
    const at = (u: number, y: number): Span => [15.05 + side * u, y];

    const line = [
      at(2.75, 31.95),
      at(6.6, 31.62),
      at(6.6, 31.05),
      at(2.75, 30.95),
      at(3.1, 31.45),
      at(2.75, 31.95),
    ];

    wall.band(side > 0 ? line.toReversed() : line, 0.08, OUT + 0.06, OUT);
  }
}

/** The lowest floor on York Street: roller doors, and windows with bars. */
function garage(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  b.use(PANEL);
  wall.skin(
    [0.05, 30.15],
    [-1, 4.3],
    OUT,
    BAYS.map((u, i): Opening => ({ u, y: i % 2 ? [-0.4, 3.4] : [1.3, 3.4] })),
    0.1
  );

  for (const [i, u] of BAYS.entries()) {
    if (i % 2) {
      b.use(0x606060);
      patch(wall, u, [-0.4, 3.4], 0.14);
      b.use(DEEP);

      for (let y = -0.1; y < 3.3; y += 0.35)
        patch(wall, u, [y, y + 0.05], 0.15);
      continue;
    }

    wall.glaze(
      glass,
      { u, y: [1.3, 3.4] },
      { v: 0.17, across: 4, rise: 0.7, lit: 0.4 }
    );
  }
}

/** The top floor's glass, and the thin white roof that sails out over it. */
function penthouse(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-21.2, 20.1], [1.8, 30.4]);
  const { length } = wall;

  wall.glaze(
    glass,
    { u: [0.1, length - 0.1], y: [32.2, 33.6] },
    { v: 0.1, across: 18, lit: 0.7, glow: 0x70 }
  );
  b.use(ROOF);
  wall.block([-1.5, length + 1.5], [33.72, 34.3], 1.55, -0.2);
}

/** Each floor's windows in the grey wings on Courtenay Place. */
function wing(wall: Elevation, glass: PaneBuilder, span: Span, u: number) {
  const { b } = wall;

  b.use(PANEL);
  patch(wall, span, [4.8, 31.05], 0.09);
  b.use(JOINT);

  for (let y = 5.2; y < 30.8; y += 1.63)
    patch(wall, span, around(y, 0.015), 0.1);

  for (const at of [u - 1.35, u + 1.35])
    patch(wall, around(at, 0.015), [4.8, 31.05], 0.1);

  for (let i = 0; i < 7; i++) {
    const y: Span = [9.65 + i * 3.26, 11.1 + i * 3.26];
    const hole: Opening = { u: around(u, 0.82), y };

    barred(wall, glass, hole, {
      v: 0.17,
      paint: DEEP,
      posts: [0.5],
      frame: 0.06,
      lit: 0.4,
    });
    b.use(DARK);
    wall.surround(hole, 0.14, 0.24, 0.09);
    wall.block([hole.u[0] - 0.14, hole.u[1] + 0.14], [y[0] - 0.5, y[0]], 0.13);
  }

  b.use(ROOF);
  wall.block([span[0] - 0.05, span[1] + 0.05], [30.95, 31.2], 0.2, -0.3);
}

/** A fold of mirror glass in small panes, with pale bars between them. */
function curtain(
  wall: Elevation,
  glass: PaneBuilder,
  [low, high]: Span,
  seed: number
) {
  const { b, length } = wall;
  const floors = Math.max(1, Math.round((high - low) / 3.25));

  for (let i = 0; i < floors; i++) {
    const y: Span = [
      low + ((high - low) * i) / floors,
      low + ((high - low) * (i + 1)) / floors,
    ];

    wall.glaze(
      glass,
      { u: [0, length], y },
      {
        v: 0.1,
        across: 1,
        seed: seed * 17 + i * 5,
        lit: 0.35,
        glow: 0x70,
        look: MIRROR,
      }
    );
  }

  b.use(GRID);

  const [columns, rows] = [length, high - low].map((size) =>
    Math.max(1, Math.round(size / 0.92))
  );

  for (let i = 0; i <= columns; i++)
    patch(wall, around((length * i) / columns, 0.04), [low, high], 0.13);

  for (let i = 0; i <= rows; i++)
    patch(
      wall,
      [0, length],
      around(low + ((high - low) * i) / rows, 0.04),
      0.135
    );

  // Closes the gap where two folds meet at an outer corner.
  for (const u of [0, length])
    wall.block(around(u, 0.05), [low, high], 0.14, -0.1);
}

/**
 * Half of a folded gable: a strip of glass that's a metre tall in the valley
 * and three at the fold, in front of the top floor's dark windows.
 */
function gable(
  wall: Elevation,
  glass: PaneBuilder,
  valleyFirst: boolean,
  seed: number
) {
  const { b, length } = wall;

  const [near, far] = [
    { foot: 33.15, head: 34.2 },
    { foot: 32.3, head: 35.32 },
  ];

  const [start, end] = valleyFirst ? [near, far] : [far, near];

  const at = (k: number) => ({
    foot: start.foot + (end.foot - start.foot) * k,
    head: start.head + (end.head - start.head) * k,
  });

  wall.glaze(
    glass,
    { u: [0, length], y: [31.35, 33.2] },
    { v: 0.08, across: 3, seed, lit: 0.4, glow: 0x50 }
  );

  // The kerb it stands behind, and a post at each fold.
  b.use(JOINT);
  wall.block([-0.05, length + 0.05], [30.75, 31.37], 0.3, -0.2);
  b.use(DEEP);

  for (const u of [0, length])
    wall.block(around(u, 0.06), [31.3, 33.4], 0.13, -0.1);

  b.use(0x5c5c5c, 0x101010);
  wall.shape(
    [
      [0, start.foot],
      [length, end.foot],
      [length, end.head],
      [0, start.head],
    ],
    0.16,
    0.08
  );

  const [left, right] = straight(
    wall.place(0, 0.2),
    wall.place(length, 0.2),
    1
  );

  glass.bay(left, right, {
    bay: seed,
    off: 0,
    foot: [start.foot, end.foot],
    head: [start.head, end.head],
    lookAt: MIRROR,
  });

  b.use(GRID);

  for (let i = 0; i <= 4; i++) {
    const { foot, head } = at(i / 4);

    patch(
      wall,
      around((length * i) / 4, i % 4 ? 0.035 : 0.06),
      [foot, head],
      0.23
    );
  }

  // Its sloping edges, top and bottom.
  for (const edge of ["foot", "head"] as const)
    wire(
      b,
      wall.at([0, start[edge], 0.2]),
      wall.at([length, end[edge], 0.2]),
      0.06
    );
}

const FOLDS: Place[] = [
  [12.9, 0.8],
  [10.5, -2.4],
  [7.8, -2.3],
  [6.4, -4.1],
  [4.2, -4.1],
  [2.7, -5.9],
  [0, -5.9],
  [-1.4, -7.7],
  [-6.1, -7.7],
];

/** The folded gables over the glass: where each fold is, along and out. */
const PEAKS: Span[] = [
  [6.5, -0.47],
  [8.1, 0.21],
  [10.4, -0.65],
  [12.4, 0.35],
  [14.6, -0.65],
  [16.6, 0.48],
  [18.9, -0.64],
  [20.9, 0.46],
  [22.7, -0.4],
];

function courtenayPlace(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  wing(wall, glass, [0, 4.58], 2.65);
  wing(wall, glass, [25.35, length], 27.05);

  for (let i = 1; i < FOLDS.length; i++) {
    const side = new Elevation(b, FOLDS[i - 1], FOLDS[i]);

    curtain(side, glass, [8.6, 30.75], i);
    b.use(DEEP);
    side.block([-0.02, side.length + 0.02], [8.25, 8.6], 0.2, 0);
    b.use(PANEL);
    patch(side, [0, side.length], [4.8, 8.25], 0.06);
  }

  for (let i = 1; i < PEAKS.length; i++) {
    const [p, q] = [PEAKS[i - 1], PEAKS[i]].map(([u, v]) => wall.place(u, v));

    gable(new Elevation(b, p, q), glass, i % 2 === 1, i);
  }

  b.use(0x8a8a8a);

  for (const [u, y] of [
    [8.1, 35.2],
    [12.4, 35.2],
    [16.6, 35.4],
    [20.9, 35.2],
  ])
    wire(b, wall.at([u, y - 0.1, 0.4]), wall.at([u, y + 3, 0.4]), 0.045);

  // The top floor at each side of them, its roof's edge rounded at the end.
  for (const [span, v, end] of [
    [[-0.35, 6.3], -1.68, -0.35],
    [[23.1, 29.4], -1.3, 29.4],
  ] satisfies [Span, number, number][]) {
    wall.glaze(
      glass,
      { u: span, y: [31.2, 33.15] },
      { v, across: 7, lit: 0.5, glow: 0x60 }
    );
    b.use(ROOF);
    wall.block(span, [33.15, 33.95], v + 0.25, v - 0.2);

    const side = end === span[0] ? 1 : -1;

    wall.block(
      side > 0 ? [end, end + 0.32] : [end - 0.32, end],
      [31.2, 33.2],
      v + 0.25,
      v - 0.2,
      "upright"
    );

    const corner = Array.from({ length: 6 }, (_, i): Span => {
      const angle = (Math.PI / 2) * (i / 5);

      return [
        end + side * (1.5 - Math.cos(angle) * 1.5),
        32.1 + Math.sin(angle) * 1.5,
      ];
    });

    wall.shape(
      [[end - side * 0.05, 33.95], [end - side * 0.05, 32.1], ...corner],
      v + 0.24,
      v
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const york = new Elevation(b, [-24.2, 21.7], [3.6, 34.3]);
  const north = new Elevation(b, [17.1, 2.6], [-10.1, -9.4]);

  yorkStreet(york, glass);
  garage(york, glass);
  penthouse(b, glass);
  courtenayPlace(north, glass);

  // Its strings turn the corners a little way on to the blind sides.
  const west = new Elevation(b, [-10.8, -8.2], [-24.1, 21.7]);
  const east = new Elevation(b, [3.7, 34.3], [17, 4.5]);
  b.use(DARK);

  for (const [low, high] of [
    [24.1, 24.52],
    [30.32, 30.5],
    [31.42, 31.66],
  ]) {
    west.block([west.length - 2.3, west.length + 0.3], [low, high], 0.24);
    east.block([-0.3, 2.3], [low, high], 0.24);
  }

  // A round window in the arched wall that hides the machinery.
  const crown = new Elevation(b, [11.9, 8.3], [-11.2, -2]);
  b.use(0x929292);
  patch(crown, [6.35, 18.55], [34.12, 37], 0.05);
  b.use(ROOF);
  crown.disc(12.6, 38, 0.72, 0.1, { sides: 16, back: 0 });
  b.use(DEEP);
  crown.disc(12.6, 38, 0.55, 0.12, { sides: 16 });

  return { solid: b.build(), glass: glass.build() };
}

export const fordBuilding: Civic = {
  id: "ford-building",
  name: "Colonial Motor Company Building",
  osm: 916181709,
  site: [1748975.2, 5427167.4, 4.1],
  create,
};

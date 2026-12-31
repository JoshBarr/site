import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts, PROUD, strut } from "./ghuzneeParts";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, plainWindows, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// The L.T. Watkins Building on the corner of Cuba and Vivian Streets (Robert
// Roy MacGregor, 1904), a warehouse until a printer bought it in 1926 and flats
// now, over the bar The Flying Burrito Brothers and the café Midnight
// Espresso: three storeys of windows in twos and threes between tall
// pilasters, "Wholesale & Retail" raised on both streets, all of it slate grey.
//
// The council's block is behind it, with what's on its roof. The fronts are
// off DB Thats-Me's photo of the corner in its old cream paint, on Panoramio,
// and Heritage New Zealand's of it since; the café's own is off NZHistory's.
// The sizes, and the other two sides' windows, are from the council's aerial
// photos (2022). Its gables and parapet had gone long before any of them.
//
// Guessed: the shop between the bar and the café, whose board is left plain
// here, as is the big picture on the wall towards Marion Street; and what's
// behind the glass.

const SLATE = 0x5a5a5a;
const EDGE = 0x686868;
const DEEP = 0x4e4e4e;
const SASH = 0x424242;
const NAME = 0x848484;
const DARK = 0x3c3c3c;
const RAW = 0x747474;

/** The walls: along Vivian Street to the corner, then along Cuba Street. */
const LINE: Place[] = [
  [-16, 5.98],
  [5.55, 15.95],
  [14.3, -3.7],
];

const FLAT = 13.75;
const CORNICE = 14.32;
const TOP = 19.25;
const STAIR = 20.75;
const VERANDAH: Span = [3.42, 3.94];
const REACH = 2.8;

/** Each storey's sills and heads, and the caps on the piers between. */
const STOREYS: Span[] = [
  [5.8, 8.6],
  [10.32, 12.72],
  [14.62, 16.6],
];

interface Street {
  pilasters: readonly number[];
  bays: readonly (readonly Span[])[];
}

const CUBA: Street = {
  pilasters: [0.44, 5.55, 10.62, 15.77, 20.95],
  bays: [
    [
      [0.95, 2],
      [2.45, 3.55],
      [4, 5.08],
    ],
    [
      [6.3, 8],
      [8.4, 10.1],
    ],
    [
      [11.3, 13],
      [13.45, 15.15],
    ],
    [
      [16.32, 17.35],
      [17.8, 18.85],
      [19.3, 20.4],
    ],
  ],
};

const VIVIAN: Street = {
  pilasters: [3.55, 8.6, 13.55, 18.6, 23.32],
  bays: [
    [
      [4.12, 5.05],
      [5.55, 6.48],
      [7.02, 7.95],
    ],
    [
      [9.2, 10.85],
      [11.35, 13],
    ],
    [
      [14.2, 15.8],
      [16.35, 17.98],
    ],
    [
      [19.2, 20.15],
      [20.8, 21.75],
      [22.2, 22.85],
    ],
  ],
};

const vivian = (u: number) => 0.72 - u * 0.03;
const cuba = (u: number) => -u * 0.024;

/** What's between the first and last pilaster: three storeys of windows. */
function storeys(
  wall: Elevation,
  glass: PaneBuilder,
  { pilasters, bays }: Street
) {
  const { b } = wall;
  const holes: Opening[] = [];

  for (const [i, bay] of bays.entries()) {
    const [l, r] = [pilasters[i] + 0.42, pilasters[i + 1] - 0.42];

    for (const [k, y] of STOREYS.entries()) {
      const arched = k === 2 && bay.length === 3;

      for (const [j, u] of bay.entries()) {
        const hole: Opening = { u, y, rise: arched ? 0.24 : 0 };
        holes.push(hole);
        sashes(wall, glass, hole, {
          v: -0.2,
          paint: SASH,
          meet: 0.74,
          small: [3, 2],
          lit: 0.42,
          glow: 0x78,
          seed: i * 31 + k * 7 + j + Math.round(wall.length),
        });
        b.use(DEEP);
        wall.block([u[0] - 0.04, u[1] + 0.04], [y[0] - 0.14, y[0]], 0.1, -0.2);

        if (k < 2) continue;

        // The hoods on top: arches with a key, or flat ledges.
        b.use(EDGE);

        if (arched) {
          wall.band(head(hole), 0.16, 0.1);
          const middle = (u[0] + u[1]) / 2;
          wall.block(around(middle, 0.1), [y[1] - 0.04, y[1] + 0.38], 0.17);
        } else wall.block([u[0] - 0.06, u[1] + 0.06], [y[1], y[1] + 0.17], 0.1);
      }

      // The piers between, each with a foot and a cap.
      for (const [j, u] of bay.slice(1).entries()) {
        const pier: Span = [bay[j][1] + 0.03, u[0] - 0.03];
        const wide: Span = [pier[0] - 0.05, pier[1] + 0.05];
        b.use(EDGE);
        wall.block(pier, y, 0.08, 0, "upright");

        if (k < 2) wall.block(wide, [y[0] - 0.02, y[0] + 0.24], 0.13);

        wall.block(wide, [y[1] - 0.32, y[1] - 0.2], 0.14);
      }

      if (k === 2) continue;

      // The moulding right across over each three, and the panel over that.
      b.use(EDGE);
      wall.moulding(
        [l, r],
        [
          [0, y[1] + 0.06],
          [0.07, y[1] + 0.08],
          [0.12, y[1] + 0.2],
          [0.12, y[1] + 0.27],
          [0, y[1] + 0.31],
        ]
      );

      if (k) continue;
      b.use(DEEP);
      wall.block([l, r], [9.36, 9.72], 0.06);
    }
  }

  for (const u of pilasters) {
    b.use(SLATE);
    wall.block(around(u, 0.42), [5.38, 12.92], 0.12, 0, "upright");
    b.use(EDGE);
    wall.block(around(u, 0.47), [5.38, 5.78], 0.17);
    wall.block(around(u, 0.46), [12.66, 12.94], 0.18);
    wall.block(around(u, 0.4), [CORNICE, 16.62], 0.1, 0, "upright");
    wall.block(around(u, 0.45), [16.62, 16.9], 0.2);
    // A bracket over each, up to the band.
    b.use(DEEP);
    wall.block(around(u, 0.2), [16.9, 17.5], 0.14);
  }

  return holes;
}

/** The words along the frieze, each letter on its own mark. */
function words(wall: Elevation, from: number, step: number) {
  wall.b.use(NAME);

  for (const [i, letter] of [..."-WHOLESALE & RETAIL-"].entries()) {
    if (letter === " ") continue;
    wall.letters(letter, [from + i * step, 13.16, 0.05], 0.46, {
      weight: 0.2,
      depth: 0.03,
      flat: true,
    });
  }
}

function vivianSide(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  // The stair's windows, in pairs half way between the storeys.
  const stairs = (
    [
      [15.2, 16.5],
      [12.45, 13.55],
      [10.35, 11.45],
      [7.9, 9.2],
      [5.8, 6.9],
      [3.75, 4.75],
    ] satisfies Span[]
  ).flatMap((y): Opening[] => [
    { u: [0.72, 1.55], y },
    { u: [1.85, 2.65], y },
  ]);

  const low: Opening[] = [
    ...[14.75, 16.1, 17.45, 19.55, 20.95, 22.35].map((u): Opening => ({
      u: around(u, 0.36),
      y: [0.95, 3.55],
    })),
    ...[9.55, 11, 12.45].map((u): Opening => ({
      u: around(u, 0.4),
      y: [1.6, 4.3],
    })),
    { u: [5.95, 6.8], y: [1.6, 4.3] },
    { u: [7.15, 8], y: [1.6, 4.3] },
  ];

  const door: Opening = { u: [4.1, 5.5], y: [vivian(4) + 0.04, 3.7] };
  const upper = storeys(wall, glass, VIVIAN);
  const holes = [...upper, ...stairs, ...low, door];

  b.use(SLATE);
  wall.skin([0, length], [-0.6, TOP], 0, holes, -0.24);
  wall.block([0, VIVIAN.pilasters[1]], [TOP - 0.02, STAIR], 0, -0.6);

  for (const hole of stairs)
    sashes(wall, glass, hole, { v: -0.18, paint: SASH, lit: 0.7 });

  for (const hole of low)
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: DARK,
      meet: 0.72,
      grid: hole.u[0] > 14 ? [1, 4] : undefined,
      lit: hole.u[0] > 14 ? 1 : 0.5,
      glow: 0x74,
    });
  sashes(wall, glass, door, {
    v: -0.2,
    paint: DARK,
    meet: 0.72,
    across: 2,
    lit: 1,
    frame: 0.12,
  });

  words(wall, 6.6, 0.72);
}

/** The café's round sign, with a cup on it: only its shape. */
function cup(wall: Elevation, u: number, v: number) {
  const { b } = wall;
  b.use(0xa8a8a8);
  wall.disc(u, 4, 0.52, v + 0.04, { sides: 14, back: v });
  b.use(0x5a5a5a);
  wall.shape(
    [
      [u - 0.3, 4.12],
      [u - 0.2, 3.76],
      [u + 0.12, 3.76],
      [u + 0.24, 4.12],
    ],
    v + 0.05,
    v
  );
  wall.block([u + 0.2, u + 0.36], [3.9, 4.06], v + 0.05, v);
  b.use(0xc0c0c0);
  wall.disc(u - 0.03, 4.16, 0.24, v + 0.06, { sides: 8 });
}

/** The flat verandah on Cuba Street, on rods from the wall. */
function verandah(wall: Elevation) {
  const { b, length } = wall;
  const [low, high] = VERANDAH;
  const [from, to]: Span = [0.02, length - 0.02];
  b.use(0x545454);

  for (const [y, up] of [
    [high - 0.08, 1],
    [low + 0.1, -1],
  ])
    wall.face(
      [
        [from, y, 0],
        [to, y, 0],
        [to, y, REACH],
        [from, y, REACH],
      ],
      [0, up, 0]
    );

  for (const [u, tone] of [
    [[from, 9.6], DARK],
    [[9.62, 14.9], 0x6e6e6e],
    [[14.92, to], 0x424242],
  ] as const) {
    b.use(tone);
    wall.block(u, [low, high], REACH + 0.06, REACH);
  }

  b.use(DARK);

  for (const u of [
    [from, from + 0.06],
    [to - 0.06, to],
  ] satisfies Span[])
    wall.block(u, [low, high], REACH, 0);
  b.use(0xa0a0a0);
  wall.block(
    [from, 9.6],
    [low + 0.05, low + 0.08],
    REACH + 0.075,
    REACH + 0.06
  );
  cup(wall, 18, REACH + 0.06);
  b.use(0x9a9a9a);

  // Two stars on the café's board.
  for (const u of [16.2, 19.8])
    for (const turn of [0, 1])
      wall.shape(
        [0, 1, 2].map((i): Span => {
          const angle = ((i / 3 + turn / 6) * 2 + 0.5) * Math.PI;

          return [u + Math.cos(angle) * 0.2, 3.68 + Math.sin(angle) * 0.2];
        }),
        REACH + 0.075 + turn * 0.004,
        REACH + 0.06
      );
  b.use(0x5e5e5e);

  for (const u of [0.4, 3, 5.5, 8.1, 10.6, 13.2, 15.8, 18.2, 20.6])
    strut(wall, [u, 4.62, 0.06], [u + 0.6, high, REACH - 0.1], 0.022);
}

function cubaSide(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const upper = storeys(wall, glass, CUBA);
  b.use(SLATE);
  wall.skin([0, length], [4.6, TOP], 0, upper, -0.24);
  words(wall, 3.6, 0.72);
  verandah(wall);

  shopRow(
    wall,
    glass,
    [
      { u: [0.6, 2.7], across: 2, over: 3, show: "tables" },
      { u: [3, 4.3], door: true, over: 2 },
      { u: [4.6, 9.4], across: 4, over: 6, show: "tables" },
      { u: [10.1, 11.2], door: true, across: 1, over: 1 },
      { u: [11.4, 14.7], across: 2, over: 4 },
      { u: [15.4, 16.6], door: true, over: 2 },
      { u: [16.8, 19.1], across: 1, over: 3, show: "tables" },
      { u: [19.4, 20.8], across: 2, over: 2, show: "tables" },
    ],
    {
      foot: cuba,
      top: 3.05,
      up: 4.7,
      line: 2.45,
      tone: 0x4e4e4e,
      frame: 0x424242,
      riser: 0.55,
      seed: 131,
    }
  );

  // The small lights between the verandah and the string.
  for (const [i, bay] of CUBA.bays.entries())
    sashes(
      wall,
      glass,
      { u: [bay[0][0], bay[bay.length - 1][1]], y: [4.02, 4.5] },
      { v: 0.09, paint: 0x6c6c6c, meet: 0, across: 6, lit: 0.6, seed: i * 9 }
    );

  // The café's name on its window, and its coloured bulbs.
  b.use(0xa4a4a4, 0x5a5a5a);
  wall.letters("178 CUBA", [17.95, 1.32, -0.1], 0.26, {
    flat: true,
    depth: 0.004,
  });
  wall.letters("Midnight Espresso", [17.95, 1, -0.1], 0.19, {
    flat: true,
    depth: 0.004,
    weight: 0.13,
  });
  b.use(0x808080, 0xffffff);

  for (let u = 15.1; u < length - 0.2; u += 0.62)
    wall.disc(u, 3.33, 0.045, REACH - 0.05, { sides: 5 });
  lamps(wall, [0.6, 9.4], 3.52, 1.5, 2.2);
  lamps(wall, [10, 14.8], 3.52, 1.5, 2.4);
}

/** The two sides nobody dressed: bare cement, with windows here and there. */
function plainSides(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, [14.3, -3.7], [-7.4, -13.3]);
  const west = new Elevation(b, [-7.4, -13.4], [-15.9, 5.8]);
  b.use(RAW);
  north.skin([0.05, 15.1], [14, 19.05], 0.03, []);
  west.skin([0.6, 15.6], [15.1, 19.4], 0.03, []);
  b.use(0x5e5e5e);
  west.block([11.4, 19.8], [4.9, 13.9], 0.16);
  b.use(DARK);
  west.block([11.5, 19.7], [5, 13.8], 0.18);

  plainWindows(
    north,
    glass,
    [
      ...[0.75, 3.15, 5.7, 8, 10.75, 13.4].map((u): Opening => ({
        u: around(u, 0.45),
        y: [14.9, 16.9],
      })),
      ...[10.75, 13.4].map((u): Opening => ({
        u: around(u, 0.5),
        y: [11.6, 13.2],
      })),
    ],
    { paint: SASH, sill: RAW, grid: [2, 4] }
  );
  plainWindows(
    west,
    glass,
    [
      { u: [7.3, 8.8], y: [12.6, 14.9] },
      { u: [1.45, 2.45], y: [11.4, 13.2] },
      { u: [2.1, 3.6], y: [6.3, 8.7] },
    ],
    { paint: 0x8a8a8a, sill: RAW }
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const walls = fronts(b, LINE);
  const [side, front] = walls;

  vivianSide(side, glass);
  cubaSide(front, glass);
  returns(side, SLATE, [-0.6, TOP], [0, side.length]);
  returns(front, SLATE, [-1.4, TOP], [0, front.length]);

  // What goes round the corner: the string, the frieze and the cornices.
  const face = moved(LINE, PROUD);

  for (const [tone, outline] of [
    [
      EDGE,
      [
        [0, 4.62],
        [0.1, 4.66],
        [0.22, 4.82],
        [0.22, 4.92],
        [0, 5.02],
      ],
    ],
    [
      EDGE,
      [
        [0, 12.94],
        [0.13, 12.97],
        [0.13, 13.06],
        [0.04, 13.09],
        [0.04, FLAT - 0.04],
        [0, FLAT],
      ],
    ],
    [
      DEEP,
      [
        [0, FLAT - 0.06],
        [0.12, FLAT],
        [0.12, FLAT + 0.2],
        [0.42, FLAT + 0.28],
        [0.42, FLAT + 0.46],
        [0, CORNICE + 0.05],
      ],
    ],
    [
      DEEP,
      [
        [0, 17.5],
        [0.14, 17.56],
        [0.14, 17.72],
        [0, 17.78],
      ],
    ],
    [
      EDGE,
      [
        [0, 18.16],
        [0.07, 18.18],
        [0.07, 18.32],
        [0, 18.34],
      ],
    ],
    [
      EDGE,
      [
        [0, TOP - 0.14],
        [0.06, TOP - 0.14],
        [0.06, TOP + 0.02],
        [-0.5, TOP + 0.02],
      ],
    ],
  ] satisfies [number, Span[]][]) {
    b.use(tone);
    course(b, face, outline);
  }

  b.use(EDGE);

  for (const [wall, from] of [
    [side, 0.1],
    [front, 0.45],
  ] as const)
    wall.row(
      [from, wall.length - 0.45],
      [FLAT + 0.02, FLAT + 0.2],
      0.25,
      0.5,
      0.21
    );

  plainSides(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const watkinsBuilding: Civic = {
  id: "watkins-building",
  name: "L.T. Watkins Building",
  osm: 256814952,
  site: [1748597, 5427026.2, 13.1],
  gone: [{ outline: footway(LINE.slice(1), 3.4), high: 4.5 }],
  create,
};

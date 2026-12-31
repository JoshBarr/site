import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  BLOCKWORK,
  blockwork,
  boarded,
  CONCRETE,
  further,
  grounds,
  gutter,
  handrail,
  ledge,
  ribbon,
  SHADE,
  STEEL,
  TRIM,
} from "./bowenHospitalParts";
import type { Elevation, Span } from "./elevation";
import { fan } from "./finnedFronts";
import { box, cover, jointed, lightsIn, panel } from "./hospitalGrounds";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Bowen Hospital's south block: one long floor of windows over brown boards,
// between white block piers, under a tiled roof. The hill falls away beneath
// it, so its gorge end stands on columns. The low wing with a plant yard at
// its road end goes with it.
//
// The outlines and roofs are the council's (2022), and everything on the walls
// was measured off its photos from the air of the same year. The photo from
// above (2025) has it the same. No photo from the ground came to light: the
// blockwork and the boards are drawn as they are at the hospital's entrance,
// where there are photos.
//
// Guessed: how far back the dark wall under the gorge end is, and its columns
// behind the trees; and what's behind the windows.

const site: Civic["site"] = [1748058.2, 5430913.4, 87.8];
const hospital = grounds(site);

const FENCE = 0x848484;
const PALE = 0x9c9c9c;
const CAP = 0xacacac;

/** The levels that run round the block: its band, boards, glass and soffit. */
const BAND: Span = [-0.35, 0.85];
const GLASS: Span = [2.18, 3.6];
const TOP = 4.75;

/** The flat part's band, and its kerb. */
const FLAT: Span = [0.1, 0.68];
const KERB = 5;
const ROOF = 4.3;

/** How low walls and columns go where the hill's steep. */
const DEEP = -11.5;

/** The gorge end, which stands clear of the ground, left to right. */
const OPEN: readonly Place[] = [
  [35.86, 61.11],
  [55.85, 50.48],
  [57.08, 46.5],
  [48.41, 30.29],
];

const OPEN_FLAT: readonly Place[] = [
  [48.41, 30.29],
  [50.44, 29.18],
  [45.34, 19.59],
  [39.02, 24.35],
  [37.21, 21.83],
];

/** The wall set back under it. */
const BACK: readonly Place[] = [
  [37.2, 60.35],
  [34.6, 55.5],
  [51.4, 46.5],
  [44.2, 33],
  [41, 27],
  [38.4, 26.4],
  [36.6, 22.3],
];

/** The long band of windows over boards, with a pale band under it. */
function floor(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  windows: readonly Span[],
  seed: number,
  { band = BAND, y = GLASS, top = TOP } = {}
) {
  boarded(wall, [l, r], [band[1], top], { v: 0.03, every: 0.6 });
  wall.b.use(CONCRETE);
  wall.block([l, r], band, 0.12, 0);

  for (const [i, u] of windows.entries())
    ribbon(wall, glass, u, y, { v: 0.12, seed: seed * 7 + i * 3, light: 0.72 });
}

/** The road's end and the south side as far as the hill falls away. */
function solid(b: ModelBuilder, glass: PaneBuilder) {
  const [end, corner, south] = hospital.round(b, [
    [5.97, 46.97],
    [5.18, 66],
    [8.39, 68.31],
    [35.86, 61.11],
  ]);

  floor(
    end,
    glass,
    [0, end.length],
    [
      [0.9, 11.6],
      [11.9, 18.8],
    ],
    1
  );
  panel(end, [0, end.length], [-2.6, BAND[0]], CONCRETE, 0.1);

  boarded(corner, [0, corner.length], [-3, TOP]);
  blockwork(corner, [0.55, 3.45], [-3, TOP - 0.35], 0.16);

  floor(
    south,
    glass,
    [0, south.length],
    [
      [0.2, 1.4],
      [2.8, 9.2],
      [9.5, 11.2],
      [14.1, 19.8],
      [22.5, 25.3],
    ],
    5
  );

  panel(south, [0, south.length], [-5.5, BAND[0]], CONCRETE, 0.04);

  // A walk behind a rail, between two of the piers.
  panel(south, [13.9, 19.9], [-2.4, BAND[0]], SHADE, 0.05);
  ledge(south, [13.9, 19.9], [-1, -0.86], [0.05, 0.14], TRIM);
  ledge(south, [13.9, 19.9], [-1.5, -1.42], [0.05, 0.12], TRIM);

  for (const u of [
    [11.3, 13.9],
    [19.9, 22.35],
    [25.4, south.length],
  ] as const)
    blockwork(south, u, [-5.5, TOP], 0.26);
}

/** The gorge end, open underneath. */
function raised(b: ModelBuilder, glass: PaneBuilder) {
  const [south, turn, gorge] = hospital.round(b, OPEN);

  floor(
    south,
    glass,
    [0, south.length],
    [
      [1.8, 10.2],
      [13, 21.9],
    ],
    11
  );

  blockwork(south, [0, 1.6], [-6, TOP], 0.26, { back: -0.6 });
  blockwork(south, [10.4, 12.8], [0.62, TOP], 0.26);
  floor(turn, glass, [0, turn.length], [[0.35, 3]], 13);
  boarded(turn, [3.1, turn.length], [GLASS[0], GLASS[1]], { v: 0.04 });

  floor(
    gorge,
    glass,
    [0, gorge.length],
    [
      [0.3, 3.2],
      [3.5, 6.8],
      [7.1, 9.9],
      [12.8, 15.4],
      [15.7, 18.2],
    ],
    17
  );

  // A bay stands out over the trees.
  boarded(further(gorge, 0.7), [10.2, 12.5], [1.05, 1.5], { v: 0 });
  box(gorge, [10.15, 12.55], [1.05, 1.2], [0, 0.75], TRIM);
  box(gorge, [10.15, 12.55], [3.6, 3.8], [0, 0.75], TRIM);

  for (const u of [
    [10.15, 10.25],
    [12.45, 12.55],
  ] as const)
    box(gorge, u, [1.2, 3.6], [0, 0.74], TRIM);

  lightsIn(gorge, glass, [10.3, 12.4], [1.6, 3.55], {
    paint: TRIM,
    across: 3,
    v: 0.68,
    seed: 5,
  });

  b.use(CONCRETE);

  for (const [wall, places] of [
    [south, [9.6, 21.6]],
    [gorge, [0.4, 9.1, 17.8]],
  ] as const)
    for (const l of places)
      wall.block([l, l + 0.5], [DEEP, BAND[0]], -0.1, -0.6, "upright");

  // Two props lean out from its foot to the floor above.
  for (const u of [8.4, 9.2])
    b.slab(
      [
        south.at([u, BAND[0], -0.1]),
        south.at([u + 0.35, BAND[0], -0.1]),
        south.at([u + 1.35, -4.6, -1.9]),
        south.at([u + 1, -4.6, -1.9]),
      ],
      [0, 0, -0.35]
    );
}

/** The part with a flat roof, between the block and the wards. */
function flat(b: ModelBuilder, glass: PaneBuilder) {
  const walls = hospital.round(b, OPEN_FLAT);
  const [step, gorge, north, inner] = walls;
  const panes: Span = [1.95, 3.25];
  const plain = { band: FLAT, y: panes, top: KERB };

  for (const [i, [wall, windows]] of (
    [
      [step, []],
      [
        gorge,
        [
          [0.2, 3.2],
          [3.4, 6.7],
          [7, 9.9],
        ],
      ],
      [north, [[0.6, 5.65]]],
      [inner, [[0.7, 2.6]]],
    ] as const
  ).entries())
    floor(wall, glass, [0, wall.length], windows, 23 + i, plain);

  // Its gorge side has a metal head, over a white rail.
  panel(gorge, [0, gorge.length], [3.95, KERB], 0x7c7c7c, 0.045);
  ledge(gorge, [-0.05, gorge.length], [3.75, 3.95], [0.03, 0.16], TRIM);

  for (const wall of walls) {
    b.use(CAP);
    wall.block(
      [-0.05, wall.length + 0.05],
      [KERB - 0.08, KERB + 0.02],
      0.1,
      -0.3
    );
    const within = further(wall, -0.3);

    within.face(
      [
        [0, ROOF - 0.1, 0],
        [within.length, ROOF - 0.1, 0],
        [within.length, KERB, 0],
        [0, KERB, 0],
      ],
      [0, 0, -1]
    );
  }

  b.use(CONCRETE);

  for (const [wall, l] of [
    [gorge, 9],
    [gorge, 0.3],
    [north, 2.7],
    [north, 7.2],
  ] as const)
    wall.block([l, l + 0.55], [DEEP, FLAT[0]], 0, -0.5, "upright");

  // Its last wall stands on the council's block, by the wards.
  const last = hospital.side(b, [37.21, 21.83], [24.63, 29.8]);
  boarded(last, [0, 3.2], [FLAT[1], KERB], { v: 0.04 });
  panel(last, [0, 3.2], [-3.5, FLAT[1]], CONCRETE, 0.05);
  ribbon(last, glass, [0.35, 3], [1.95, 3.3], { v: 0.13, seed: 31 });
}

/** The soffits, and the dark wall set back under the gorge end. */
function under(b: ModelBuilder) {
  const back = BACK.map(hospital.place);

  b.use(0x6c6c6c);
  cover(
    b,
    [...OPEN.map(hospital.place), ...back.slice(1, 4).reverse()],
    BAND[0],
    false
  );
  cover(
    b,
    [...OPEN_FLAT.map(hospital.place), ...back.slice(3).reverse()],
    FLAT[0],
    false
  );

  for (const wall of hospital.round(b, BACK)) {
    panel(wall, [0, wall.length], [DEEP, 0.2], 0x5c5c5c);
    jointed(wall, [0, wall.length], [DEEP, 0.2], {
      paint: 0x505050,
      across: 3,
      up: 3,
    });
  }
}

/** The court in the middle, and what stands on the flat roof. */
function roofs(b: ModelBuilder, glass: PaneBuilder) {
  const court = hospital.side(b, [29.25, 45.96], [15.3, 49.61]);
  const long = court.length;
  boarded(court, [0, long], [ROOF, 7.15]);
  panel(court, [0.1, long - 0.1], [5.4, 6.2], TRIM, 0.05);

  for (const u of [
    [0.4, 6.8],
    [7.2, 13.6],
  ] as const)
    ribbon(court, glass, u, [6.32, 7], { v: 0.1, seed: u[0] + 40 });

  // Windows look out over the roof from under the brown one.
  const upper = hospital.side(b, [14.85, 38.93], [26.27, 32.98]);
  panel(upper, [0, upper.length], [ROOF, 6.95], PALE, 0.03);

  for (const [i, l] of [1.6, 2.9, 4.2, 5.5, 6.8, 8.1].entries())
    lightsIn(upper, glass, [l + 0.05, l + 1.05], [5.8, 6.7], {
      paint: TRIM,
      v: 0.1,
      seed: i + 50,
    });

  const wing = hospital.side(b, [-0.6, 46.29], [12.33, 39.46]);
  panel(wing, [0, wing.length], [ROOF, 6.3], PALE, 0.03);
  boarded(wing, [0, wing.length], [5.3, 6.3], { v: 0.04 });

  // Two skylights, and a row of machines along the tiled roof's foot.
  for (const [x, z] of [
    [27.1, 39.3],
    [29.1, 38.4],
  ] as const) {
    const [px, pz] = hospital.place([x, z]);
    b.use(TRIM);
    b.box([px - 0.8, ROOF, pz - 0.8], [px + 0.8, ROOF + 0.35, pz + 0.8]);
    b.use(0x5c5c5c, 0x50);
    b.box(
      [px - 0.68, ROOF + 0.35, pz - 0.68],
      [px + 0.68, ROOF + 0.42, pz + 0.68]
    );
  }

  const foot = hospital.side(b, [27.36, 41.17], [47.09, 30.99]);

  for (const l of [8.6, 9.9, 11.2])
    box(foot, [l, l + 1], [ROOF, ROOF + 1], [-1.35, -0.8], CAP);
}

/** The low wing by the road, its plant yard, and the way under between. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const [north, end, south] = hospital.round(b, [
    [-5.72, 41.27],
    [-17.43, 37.7],
    [-19.41, 44.12],
    [-7.73, 47.77],
  ]);

  boarded(north, [0, north.length], [1, 6.35]);
  panel(north, [0, north.length], [1, 2.85], CONCRETE, 0.05);

  for (const [l, r] of [
    [0.3, 1.5],
    [6.9, 8],
  ])
    panel(north, [l, r], [2.9, 5.3], 0x909090, 0.06);

  for (const [i, u] of (
    [
      [2.1, 3.6],
      [4, 5.6],
      [8.8, 10.6],
    ] as const
  ).entries())
    lightsIn(north, glass, u, [3.8, 5.3], {
      paint: TRIM,
      across: 2,
      v: 0.1,
      seed: i + 60,
    });

  blockwork(end, [0, end.length], [-0.4, 6.35], 0.04);
  blockwork(south, [0, south.length], [-1.4, 6.35], 0.04);

  // The way in where it meets the entrance wing.
  const inner = hospital.side(b, [-0.37, 38.55], [-5.72, 41.27]);
  blockwork(inner, [0, inner.length], [0.6, 6.35], 0.03);
  panel(inner, [3.6, 4.9], [2.7, 5.2], 0x909090, 0.05);

  lightsIn(inner, glass, [1.1, 2.9], [2.7, 5.2], {
    paint: TRIM,
    across: 2,
    bars: [0.8],
    v: 0.1,
    lit: 0.8,
    seed: 70,
  });

  // A pale box on its roof hides a flue.
  for (const wall of hospital.round(b, [
    [-10.98, 46.44],
    [-8.87, 47.12],
    [-7.58, 43.13],
    [-9.69, 42.45],
    [-10.98, 46.44],
  ])) {
    boarded(wall, [-0.04, wall.length + 0.04], [6.3, 9.55], {
      v: 0.04,
      every: 1.1,
      hex: 0xa4a4a4,
      gap: 0x949494,
    });

    ledge(wall, [-0.06, wall.length + 0.06], [9.48, 9.64], [0, 0.08], CAP);
  }

  // A close fence round the machines, and the fans on top of them.
  const fence = hospital.round(b, [
    [-9.27, 48.28],
    [-9.86, 49.99],
    [-4.43, 53.65],
    [0.51, 53.82],
    [0.72, 48.38],
  ]);

  for (const wall of fence)
    boarded(wall, [0, wall.length], [-2, 5.44], {
      v: 0.04,
      every: 0.5,
      hex: FENCE,
      gap: 0x747474,
    });

  b.use(SHADE);

  for (const [x, z] of [
    [-3.25, 50.25],
    [-1.75, 50.3],
    [-3.25, 51.4],
    [-1.75, 51.45],
  ] as const) {
    const [px, pz] = hospital.place([x, z]);
    fan(b, [px, 5.4, pz], 0.5);
  }

  const way = hospital.side(b, [0.72, 48.38], [5.97, 46.97]);
  panel(way, [0, way.length], [-2.4, 4.2], SHADE, 0.03);
  ledge(way, [-0.1, way.length], [4.15, 5.05], [0, 0.12], BLOCKWORK);

  b.use(STEEL);
  handrail(b, [way.at([0.2, -0.9, 0.9]), way.at([way.length, -0.9, 0.9])]);
}

/** White gutters along the tiled roofs. */
function eaves(b: ModelBuilder) {
  for (const [line, y] of [
    [
      [
        [5.26, 47.17],
        [4.47, 66.35],
        [8.25, 69.07],
        [36.12, 61.76],
        [56.44, 50.97],
        [57.84, 46.43],
        [49.03, 29.96],
      ],
      5.1,
    ],
    [
      [
        [-5.82, 40.2],
        [-18.1, 36.44],
        [-20.65, 44.77],
        [-6.34, 49.26],
      ],
      6.55,
    ],
  ] as const)
    for (const wall of hospital.round(b, line)) gutter(wall, y);
}

const walls = [OPEN, OPEN_FLAT].flatMap((line) =>
  line.slice(1).map((to, i) => hospital.wall(line[i], to, KERB))
);

export const bowenSouth: Civic = {
  id: "bowen-south",
  name: "Bowen Hospital, south block",
  osm: 768962574,
  site,
  gone: [
    ...walls,
    // A van that the council's survey took for a building.
    {
      outline: (
        [
          [45.9, 57.2],
          [50.7, 57.2],
          [50.7, 61],
          [45.9, 61],
        ] as const
      ).map(hospital.place),
      high: -1,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    solid(b, glass);
    raised(b, glass);
    flat(b, glass);
    under(b);
    roofs(b, glass);
    wing(b, glass);
    eaves(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

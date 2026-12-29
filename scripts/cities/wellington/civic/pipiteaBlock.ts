import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { barred, DARK, FRAME, PANES, SITE, WHITE } from "./girlsCollege";
import { fill } from "./glass";
import { bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Pipitea Block at Wellington Girls' College (Designgroup Stapleton Elliott,
// 2011): three floors of classrooms like drawers left open towards Pipitea
// Street, under a wide roof, with a tall glass stair beside them.
//
// The council's block has it joined to a tower of 1969 that came down by May
// 2024, so all of that's left out. This is off the council's survey and
// textures, a photo of it new (2011), and the college's photos and the aerial
// photo of 2025 for the white walls it was given where the tower had been.
//
// Guessed: how the white walls are set out on the yard's side, which no photo
// shows from near by, the ground floor, and the rooms. The classrooms that
// stood on the tower's site went in November 2026, and it's left empty.

const { at, side, block, outline } = axes(2);

const FOOT = -1;
const RIBBED = 0x4a4a4a;
const RIB = 0x3c3c3c;
const SOFFIT = 0x9e9e9e;

/** Corners round the drawers, from the west of their front to the east. */
const FRONT_WEST: Place = [-37.6, -5.2];
const FRONT_EAST: Place = [-39.4, 5];
const BACK_EAST: Place = [-35.3, 6.1];

/** Where the stair's glass meets what stood beside it. */
const STAIR: Place = [-36.4, 10.2];

/** The west wall, which bends as it goes back to the older block. */
const BEND: readonly Place[] = [
  [2.6, -4.2],
  [-1, -3.6],
  [-6, -2.6],
  [-11.5, -2],
  [-17.9, -2.3],
  [-28.6, -3.4],
  FRONT_WEST,
];

const FLOORS: readonly Span[] = [
  [4.1, 7.75],
  [7.95, 11.45],
  [11.65, 15.1],
];

/** The wing behind, and the white one that's a little higher. */
const WING = 15.35;
const HIGH = 16.25;

/** Corrugated iron, its ribs further apart than in life. */
function ribbed(wall: Elevation, span: Span, [low, high]: Span, v: number) {
  const { b } = wall;
  b.use(RIB);

  for (let y = low + 0.12; y < high - 0.05; y += 0.24)
    patch(wall, span, [y, y + 0.09], v + 0.012);
}

/** The drawers' open ends: glass set back in a deep frame, one on another. */
function drawers(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, FRONT_WEST, FRONT_EAST);
  const { length } = wall;
  const inner: Span = [0.35, length - 0.2];
  const back = -1.25;

  FLOORS.forEach(([low, high], floor) => {
    const [sill, head] = [low + 0.4, high - 0.32];

    b.use(DARK);
    wall.block([0, length], [low, sill], 0.05, back);
    wall.block([0, length], [head, high], 0.05, back);
    b.use(WHITE);
    wall.block([-0.02, inner[0]], [sill, head], 0, back);
    // Its other cheek is lower, and lets the light round the corner.
    wall.block([inner[1], length + 0.02], [sill, sill + 1.1], 0, back);
    b.use(0xb0b0b0);
    patch(wall, inner, [head - 0.35, head], back + 0.02);

    const [x, z] = wall.place(0, back);
    const [far, on] = wall.place(1, back);
    const count = 6;
    const wide = (inner[1] - inner[0]) / count;
    const rows = [sill, sill + 0.95, sill + 2.15, head - 0.35];

    fill(
      b,
      glass,
      {
        at: [x, z],
        right: [far - x, on - z],
        width: length,
        foot: low + 0.35,
        roof: [high - 0.2, high - 0.2],
        deep: 7,
        panes: Array.from({ length: count }, (_, i) =>
          rows
            .slice(1)
            .map((y, j): [number, number, number, number] => [
              inner[0] + wide * i,
              inner[0] + wide * (i + 1),
              rows[j],
              y,
            ])
        ).flat(),
        doors: [],
      },
      { lit: floor === 1 ? 0.55 : 0.25, seed: floor * 131 + 9, look: PANES }
    );
    b.use(FRAME);

    for (const y of rows) patch(wall, inner, [y - 0.03, y + 0.03], back + 0.03);

    for (let i = 0; i <= count; i++) {
      const u = inner[0] + wide * i;
      patch(wall, [u - 0.035, u + 0.035], [sill, rows[3]], back + 0.03);
    }
  });

  // The gaps between them are in shadow.
  b.use(0x343434);

  for (const y of [7.75, 11.45])
    wall.block([0.1, length - 0.1], [y, y + 0.2], -0.15, back);
}

/** Ribbed walls with a strip of windows for each floor. */
function flank(
  wall: Elevation,
  glass: PaneBuilder,
  windows: Span | undefined,
  floors: readonly Span[]
) {
  const { b, length } = wall;

  for (const [low, high] of floors) {
    const strip: Span = [low + 1.45, low + 2.45];
    const holes: Opening[] = windows ? [{ u: windows, y: strip }] : [];
    b.use(RIBBED);
    wall.skin([0, length], [low, high], 0, holes, -0.2);
    ribbed(wall, [0, length], [low, strip[0]], 0);
    ribbed(wall, [0, length], [strip[1], high], 0);

    if (!windows) {
      ribbed(wall, [0, length], strip, 0);
      continue;
    }

    const wide = windows[1] - windows[0];
    barred(
      wall,
      glass,
      { u: windows, y: strip },
      {
        across: Math.max(2, Math.round(wide / 0.75)),
        up: 1,
        seed: low * 7 + wide,
      }
    );
  }
}

function west(b: ModelBuilder, glass: PaneBuilder) {
  // What's between the floors, and down to the ground on the older part.
  for (let i = 1; i < BEND.length; i++) {
    const wall = side(b, BEND[i - 1], BEND[i]);

    const own: Span[] = FLOORS.map(([low, high], k) => [
      low,
      FLOORS[k + 1]?.[0] ?? (i < 5 ? WING : high),
    ]);

    const windows: readonly (Span | undefined)[] = [
      undefined,
      [0.5, wall.length - 0.3],
      [0.3, wall.length - 0.3],
      [0.3, wall.length - 0.4],
      [0.3, wall.length - 0.3],
      undefined,
    ];

    flank(wall, glass, windows[i - 1], own);

    if (i < 5) {
      b.use(RIBBED);
      wall.skin([0, wall.length], [FOOT, FLOORS[0][0]], 0, []);
      b.use(DARK);
      bar(wall, [0, wall.length], [WING - 0.05, WING + 0.12], 0.12, -0.3);
    }
  }

  // Under the drawers it's set back, behind raking props.
  const [from, to]: [Place, Place] = [
    [-17.9, -1.7],
    [-31, -2.6],
  ];

  const wall = side(b, from, to);

  const windows = [1.4, 4.4, 7.4, 10.4].map((u): Opening => ({
    u: [u, u + 1.5],
    y: [1, 3],
  }));

  b.use(0x606060);
  wall.skin([0, wall.length], [FOOT, 4.1], 0, windows, -0.15);

  for (const hole of windows) barred(wall, glass, hole, { across: 2, up: 3 });
  b.use(0x7a7a7a);
  b.sides = 6;

  for (const u of [-20.4, -26.6])
    for (const lean of [-1.7, 1.7])
      b.cylinder(at(u, -2.6, FOOT), at(u + lean, -2.7, 4.1), 0.14);
  b.sides = 8;
}

/** The other side of the drawers, and the glass stair in the corner by it. */
function stair(b: ModelBuilder, glass: PaneBuilder) {
  const cheek = side(b, FRONT_EAST, BACK_EAST);
  flank(cheek, glass, [1.3, cheek.length], FLOORS);
  b.use(0x343434);

  for (const y of [7.75, 11.45])
    patch(cheek, [0, cheek.length], [y, y + 0.2], -0.1);

  const wall = side(b, BACK_EAST, STAIR);
  const { length } = wall;
  const [x, z] = wall.place(0, 0);
  const [far, on] = wall.place(1, 0);
  const rows = [0.1, 2.5, 5, 7.6, 10.2, 12.8, 15.6];

  const panes = rows
    .slice(1)
    .flatMap((y, j) =>
      [0, 1].map((i): [number, number, number, number] => [
        0.1 + ((length - 0.2) * i) / 2,
        0.1 + ((length - 0.2) * (i + 1)) / 2,
        rows[j],
        y,
      ])
    );

  fill(
    b,
    glass,
    {
      at: [x, z],
      right: [far - x, on - z],
      width: length,
      foot: 0,
      roof: [15.8, 15.8],
      deep: 6,
      panes,
      doors: [],
    },
    { lit: 0.9, seed: 77, look: PANES }
  );
  b.use(FRAME);

  for (const y of rows) patch(wall, [0, length], [y - 0.04, y + 0.04], 0.03);

  for (const u of [0.05, length / 2, length - 0.05])
    patch(wall, [u - 0.04, u + 0.04], [0, 15.6], 0.032);

  // The stair itself, up from floor to floor behind the glass.
  b.use(0x8c8c8c);

  for (let i = 0; i < 4; i++) {
    const [low, high] = [i * 3.75, (i + 1) * 3.75];
    const [l, r] = i % 2 ? [length - 0.7, 0.6] : [0.6, length - 0.7];

    for (const v of [-1.6, -2.6])
      wall.face(
        [
          [l, low, v],
          [l, low + 0.35, v],
          [r, high + 0.35, v],
          [r, high, v],
        ],
        [0, 0, 1]
      );
    wall.block([0.1, length - 0.1], [high - 0.12, high + 0.12], -3, -5);
  }
}

/** The ground floor under the drawers: columns, glass, and a low wall. */
function under(b: ModelBuilder, glass: PaneBuilder) {
  b.use(0x5a5a5a);

  for (const [u, v] of [
    [-36.6, -4.3],
    [-38, 4.2],
    [-31.6, -3.6],
    [-32.6, 5],
  ])
    block(b, [u - 0.16, u + 0.16], [v - 0.16, v + 0.16], [FOOT, 4.1]);

  b.use(0x747474);
  sheet(
    b,
    [
      at(...FRONT_WEST, 4.1),
      at(...FRONT_EAST, 4.1),
      at(...BACK_EAST, 4.1),
      at(-28.6, -3.4, 4.1),
    ],
    false
  );

  const wall = side(b, [-31, -2.6], [-32.4, 6]);
  const { length } = wall;
  b.use(DARK);
  wall.skin(
    [0, length],
    [FOOT, 4.1],
    0,
    [{ u: [0.2, length - 0.2], y: [0.05, 3.7] }],
    -0.15
  );
  const [x, z] = wall.place(0, -0.1);
  const [far, on] = wall.place(1, -0.1);
  const wide = (length - 0.4) / 6;

  fill(
    b,
    glass,
    {
      at: [x, z],
      right: [far - x, on - z],
      width: length,
      foot: 0,
      roof: [4, 4],
      deep: 6,
      panes: Array.from({ length: 6 }, (_, i) =>
        [
          [0.05, 2.4],
          [2.4, 3.7],
        ].map(([low, high]): [number, number, number, number] => [
          0.2 + wide * i,
          0.2 + wide * (i + 1),
          low,
          high,
        ])
      ).flat(),
      doors: [],
    },
    { lit: 0.8, seed: 91, look: PANES }
  );

  b.use(0xa0a0a0);
  block(b, [-41, -40.75], [-0.2, 6.2], [FOOT, 1.05]);
  b.use(0x747474);
  b.sides = 5;

  for (const v of [-5.6, -3.9, -2.2])
    b.cylinder(at(-40.9, v, FOOT), at(-40.9, v, 0.95), 0.06);
  b.sides = 8;
}

/** The wide roof over the drawers, higher at its back, with a thin edge. */
function canopy(b: ModelBuilder) {
  const corners = [
    [-40.9, -6.1, 15.95],
    [-40.6, 12.55, 16.3],
    [-26, 12.75, 16.7],
    [-26, 9.4, 16.65],
    [-17, 9.2, 16.8],
    [-17, -5.4, 16.3],
  ];

  const middle: Vec = at(-29, 2, 16.5);
  b.use(0xc0c0c0);

  corners.forEach(([u, v, y], i) => {
    const [w, x, z] = corners[(i + 1) % corners.length];
    sheet(b, [at(u, v, y), at(w, x, z), middle]);
  });
  // Underneath, it's one pale sheet.
  const low: Vec = at(-29, 2, 16.15);
  b.use(SOFFIT);

  corners.forEach(([u, v, y], i) => {
    const [w, x, z] = corners[(i + 1) % corners.length];
    sheet(b, [at(u, v, y - 0.28), at(w, x, z - 0.28), low], false);
  });
  b.use(0xa8a8a8);
  corners.forEach(([u, v, y], i) => {
    const [w, x, z] = corners[(i + 1) % corners.length];
    b.quad(
      at(-29, 2, 16),
      at(u, v, y - 0.28),
      at(w, x, z - 0.28),
      at(w, x, z + 0.02),
      at(u, v, y + 0.02)
    );
  });
  b.use(0x808080, 0xffffff);

  // A line of lamps set in the soffit, along the street.
  for (let v = -4.4; v < 10; v += 1.6)
    block(b, [-39.95, -39.8], [v, v + 0.9], [15.62, 15.7]);
}

/** The wing behind, its plant, and the white walls where the tower was. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  b.use(0x505050);
  sheet(b, [
    ...BEND.slice(0, 5).map(([u, v]) => at(u, v, WING)),
    at(-17.9, 8.4, WING),
    at(-8.6, 7.6, WING),
    at(0, 6.2, WING),
    at(6.2, 4.6, WING),
  ]);

  // What it has on the older block's side, in the gap between the two.
  b.use(RIBBED);
  const gap = side(b, [9.4, 12.6], [2.6, -4.2]);
  patch(gap, [0, gap.length], [FOOT, WING], 0);

  // The plant, in a cage.
  b.use(0x8c8c8c);

  for (const [u, v] of [
    [-13.9, 4.4],
    [-13.9, 6.1],
    [-12.2, 4.4],
    [-12.2, 6.1],
  ])
    block(b, [u - 0.65, u + 0.65], [v - 0.6, v + 0.6], [WING, WING + 1.3]);
  b.use(0xa8a8a8);
  b.sides = 5;

  const cage: readonly Place[] = [
    [-15, 3.4],
    [-11.2, 3.4],
    [-11.2, 7.2],
    [-15, 7.2],
  ];

  cage.forEach((corner, i) => {
    const next = cage[(i + 1) % cage.length];

    for (const y of [16.2, 17, 17.8])
      b.cylinder(at(...corner, y), at(...next, y), 0.035);
    b.cylinder(at(...corner, WING), at(...corner, 17.8), 0.05);
    b.cylinder(
      at((corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2, WING),
      at((corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2, 17.8),
      0.04
    );
  });
  b.sides = 8;

  /** White iron, whose ribs go up and down. */
  const white = (
    from: Place,
    to: Place,
    high: number,
    holes: Opening[] = []
  ) => {
    const wall = side(b, from, to);
    b.use(WHITE);
    wall.skin([0, wall.length], [FOOT, high], 0, holes, -0.2);
    b.use(0x9c9c9c);

    for (let u = 0.3; u < wall.length; u += 0.6)
      if (!holes.some((hole) => u > hole.u[0] - 0.1 && u < hole.u[1] + 0.1))
        patch(wall, [u, u + 0.07], [FOOT, high], 0.012);

    for (const y of [5.3, 10.2]) {
      b.use(0x909090);
      patch(wall, [0, wall.length], [y, y + 0.08], 0.016);
    }

    return wall;
  };

  // Beside the glass stair, as high as the roof.
  white(STAIR, [-36.6, 12.2], 15.9);
  white([-36.6, 12.2], [-26.2, 12.4], 15.9);
  white([-26.2, 12.4], [-26.2, 8.8], 16.2);
  white([-26.2, 8.8], [-8.6, 8.8], 16.2);

  // The higher wing, with a slot of glass up it near the older block.
  const slot: Opening = { u: [14.7, 15.6], y: [0.3, 14.6] };
  white([-8.6, 8.8], [-8.6, 12.4], HIGH);
  const wall = white([-8.6, 12.4], [9.3, 12.7], HIGH, [slot]);
  barred(wall, glass, slot, { across: 1, up: 9 });
  b.use(0x6c6c6c);
  wall.row([14.7, 15.6], [14.7, 15.9], 0.02, 0.12, 0.06);
  b.use(WHITE);
  const inner = side(b, [6.2, 4.6], [-8.6, 7.6]);
  patch(inner, [0, inner.length], [WING, HIGH], 0);
  const last = side(b, [-8.6, 7.6], [-8.6, 8.8]);
  patch(last, [0, last.length], [WING, HIGH], 0);

  const top = [
    at(6.2, 4.6, HIGH),
    at(9.3, 12.7, HIGH),
    at(-8.6, 12.4, HIGH),
    at(-8.6, 7.6, HIGH),
  ];

  b.use(0xaeaeae);
  sheet(b, top);
  b.use(0x929292);

  for (let u = -8.2; u < 6; u += 0.8)
    sheet(b, [
      at(u, 7.5 - (u + 8.6) * 0.2, HIGH + 0.02),
      at(u + 0.1, 7.5 - (u + 8.6) * 0.2, HIGH + 0.02),
      at(u + 0.1, 12.4, HIGH + 0.02),
      at(u, 12.4, HIGH + 0.02),
    ]);

  for (const u of [-3.4, 3.8]) {
    b.use(0xa0a0a0);
    block(b, [u - 0.6, u + 0.6], [9.4, 10.7], [HIGH, HIGH + 0.4]);
    b.use(0x909090);
    b.cylinder(
      at(u - 0.6, 10.05, HIGH + 0.6),
      at(u + 0.6, 10.05, HIGH + 0.6),
      0.55
    );
  }

  // Low boxes in the yard.
  b.use(WHITE);
  block(b, [-16.4, -10.7], [8.8, 13.2], [FOOT, 4.4]);
  b.use(0xa0a0a0);
  block(b, [-16.5, -10.6], [8.8, 13.3], [4.4, 4.55]);
}

export const pipiteaBlock: Civic = {
  id: "pipiteaBlock",
  name: "Wellington Girls' College, Pipitea Block",
  osm: 976016302,
  site: SITE,
  instead: "building",
  joined: true,
  // It and the tower, which are one block in the survey.
  gone: [
    {
      outline: outline([
        [-41.6, -6.8],
        [-17, -6.4],
        [1.4, -5],
        [10.4, 13],
        [10.4, 28],
        [-41.6, 28],
      ]),
      high: 40,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    drawers(b, glass);
    west(b, glass);
    stair(b, glass);
    under(b, glass);
    canopy(b);
    behind(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

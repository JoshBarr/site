import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  DARK,
  FRAME,
  front,
  GREY,
  lamp,
  type Light,
  railing,
  ribs,
  roof,
} from "./eastParts";
import { Elevation, type Span } from "./elevation";
import { barred } from "./girlsCollege";
import { bar, patch, post, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Matairangi, with the reception called Taupaepae Matua, at Wellington East
// Girls' College: the low west side of the block WSP designed in 2019, with a
// floor of classrooms in dark metal over a covered way along the yard.
//
// The yard's side is from Andy Spain's photos: its ribbed metal, its windows
// in groups, the round posts, and the glazed joint to the main building with
// plant on the roof behind it. The street's side, with its long canopy, is
// from the council's oblique photos of 2022. Roof, vents and the fan of steps
// are from the 2025 aerial photo, and heights from the lidar.
//
// Guessed: the doors along the ground floor, and both its ends.

const { at, side, block, deck, outline } = axes(344.2);

const FOOT = -1.4;
const GROUND = -0.5;
const EAVE = 8.2;
const RIDGE = 9.1;
const SOFFIT = 4.2;

const [SOUTH, NORTH] = [-22, 17.9];
const STREET = -11.5;
const YARD = 4.5;
/** The ground floor's wall, in the shade behind the posts. */

const INNER = 1.4;

const METAL = 0x6c6c6c;
const RIB = 0x787878;
const TILE = 0x8a8a8a;
const BRICK = 0x686868;
const PLASTER = 0xa8a8a8;
const PANE = { up: 1, tone: 0x5a5a5a };

function yard(b: ModelBuilder, glass: PaneBuilder) {
  const upper = side(b, [SOUTH, YARD], [10.3, YARD]);

  const groups: readonly (readonly [Span, number])[] = [
    [[0.4, 2.7], 3],
    [[3.5, 7], 4],
    [[8, 11.6], 4],
    [[12.5, 16], 4],
    [[17, 20.5], 4],
    [[21.5, 25.1], 4],
    [[26, 28.6], 3],
  ];

  front(
    upper,
    glass,
    [0, upper.length],
    [SOFFIT, EAVE],
    METAL,
    groups.map(([u, across]): Light => ({
      u,
      y: [5.35, 7.45],
      across,
      ...PANE,
    }))
  );

  // Ribs over and under the windows, but not across them.
  ribs(upper, [0, upper.length], [SOFFIT, 5.3], RIB, { every: 0.35 });
  ribs(upper, [0, upper.length], [7.5, EAVE], RIB, { every: 0.35 });
  b.use(0x7a7a7a);

  for (const [u] of groups)
    upper.block([u[0] - 0.06, u[1] + 0.06], [5.27, 5.36], 0.09);

  b.use(DARK);
  bar(upper, [0, upper.length], [SOFFIT - 0.12, SOFFIT + 0.06], 0.04, -3.1);
  b.use(0x8e8e8e);
  deck(b, [SOUTH, 10.3], [INNER, YARD], SOFFIT - 0.13, false);

  const wall = side(b, [SOUTH, INNER], [NORTH, INNER]);

  const doors: Light[] = [
    [2, 5.4],
    [7.6, 10.4],
    [13.2, 16.6],
    [19.4, 22.8],
    [25.4, 28.8],
  ].map(([l, r], i) => ({
    u: [l, r],
    y: [GROUND + (i % 2 ? 0 : 0.9), 2.4],
    across: 4,
    ...PANE,
  }));

  front(wall, glass, [0, wall.length], [FOOT, SOFFIT], TILE, doors);
  b.use(0x6e6e6e);

  // Its tiles run in courses, some darker than others.
  for (const y of [0.35, 1.2, 2.55, 3.4])
    bar(wall, [0, 1.9], [y, y + 0.42], 0.015);

  for (const [l, r] of [
    [5.6, 7.4],
    [10.6, 13],
    [16.8, 19.2],
    [23, 25.2],
  ])
    for (const y of [-0.1, 0.8, 1.7, 2.6, 3.5])
      patch(wall, [l, r], [y, y + 0.3], 0.012);

  b.use(DARK);

  for (const u of [0.35, 6, 12.1, 18.1, 24, 30])
    post(upper, [u, -0.4], [FOOT, SOFFIT], 0.17, [-1, -0.5, 0.5, 1]);

  for (const u of [3.7, 9, 14.9, 21.1, 27.1]) lamp(wall, [u, 2.75]);

  stair(b);
}

/**
 * Down from the door at the south end: a flight along under the eave, then
 * steps that spread out like a fan into the yard.
 */
function stair(b: ModelBuilder) {
  const [out, landing] = [5.65, 2.1];

  const line = [
    [SOUTH + 0.2, SOFFIT],
    [-19.4, SOFFIT],
    [-13, landing],
    [-12.1, landing],
  ] as const;

  b.use(0x8a8a8a);
  b.loft(
    line.map(([u, y]): Vec[] => [
      at(u, 4.6, y - 0.28),
      at(u, out, y - 0.28),
      at(u, out, y),
      at(u, 4.6, y),
    ])
  );
  railing(
    b,
    line.map(([u, y]) => at(u, out - 0.05, y)),
    { every: 1.7 }
  );
  b.use(DARK);

  for (const [u, y] of [
    [-19.4, SOFFIT],
    [-16.2, 2.9],
  ])
    block(b, [u - 0.08, u + 0.08], [out - 0.2, out - 0.04], [FOOT, y]);

  const steps = 9;

  const top = [
    [-12.9, 4.6],
    [-11.3, 4.6],
    [-12.1, out],
  ] as const;

  const foot = [
    [-6.9, 4.9],
    [-9.8, 8.6],
  ] as const;

  /** Across the fan at each step, and how high that is. */
  const across = (t: number) =>
    foot.map(([u, v], i) => {
      const [l, w] = top[i + 1];

      return [l + (u - l) * t, w + (v - w) * t] as const;
    });

  const rise = (k: number) => GROUND + (landing - GROUND) * (1 - k / steps);

  const solid = (corners: readonly (readonly [number, number])[], y: number) =>
    b.loft(
      [FOOT, y].map((high) => corners.map(([u, v]): Vec => at(u, v, high)))
    );

  b.use(0x929292);
  solid(top, landing);

  for (let k = 1; k < steps; k++) {
    const [near, far] = [across((k - 1) / steps), across(k / steps)];
    b.use(k % 2 ? 0x868686 : 0x969696);
    solid([near[0], near[1], far[1], far[0]], rise(k));
  }

  railing(b, [at(-12.1, out, landing), at(-9.8, 8.6, GROUND + 0.2)], {
    every: 1.6,
  });
}

function street(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [NORTH, STREET], [SOUTH, STREET]);

  const upper = (
    [
      [1.9, 3.6],
      [9.2, 11.8],
      [12.7, 16],
      [17.2, 20.5],
      [21.6, 25.1],
      [26.2, 29.5],
      [30.5, 34],
      [35, 37.6],
    ] as const
  ).map((u): Light => ({
    u,
    y: [5.9, 7.75],
    across: Math.round((u[1] - u[0]) / 0.86),
    ...PANE,
  }));

  front(wall, glass, [0, wall.length], [3, EAVE], METAL, upper);
  ribs(wall, [0, wall.length], [3.05, 5.85], RIB, { every: 0.4 });

  // North of the canopy it's plain down to a wide door.
  front(wall, glass, [0, 12.5], [FOOT, 3], METAL, [
    { u: [9.3, 11], y: [0.4, 2.3], across: 2, ...PANE },
  ]);
  b.use(GREY);
  wall.block([1.9, 7.2], [FOOT, 1.4], 0.06);
  b.use(0x6e6e6e);

  for (let i = 1; i < 6; i++)
    patch(wall, [1.9, 7.2], [-0.5 + i * 0.32, -0.46 + i * 0.32], 0.065);

  // The brick below the canopy goes in and out like a saw, with a way in at
  // the back of each tooth.
  const start = 12.5;
  const tooth = 5.02;

  for (let i = 0; i < 5; i++) {
    const l = start + i * tooth;
    const [near, far] = [wall.place(l, 1), wall.place(l + tooth, -0.25)];
    const face = new Elevation(b, near, far);
    front(face, glass, [0, face.length], [FOOT, 2.75], BRICK, [
      {
        u: [3.95, 4.85],
        y: [-0.4, 1.85],
        across: 1,
        up: 1,
        tone: i === 3 ? 0x9a9a9a : 0x4e4e4e,
      },
    ]);
    b.use(0x747474);

    for (let y = -0.25; y < 2.8; y += 0.5)
      patch(face, [0, 3.85], [y, y + 0.05], 0.01);

    const back = new Elevation(
      b,
      wall.place(l + tooth, -0.25),
      wall.place(l + tooth, 1)
    );

    b.use(BRICK);
    patch(back, [0, back.length], [FOOT, 2.75], 0);
    lamp(face, [4.4, 2.3]);
  }

  canopy(b, wall, start, tooth);
  b.use(FRAME);

  for (const u of [8.3, 38.6])
    wall.block([u - 0.05, u + 0.05], [FOOT, EAVE - 0.1], 0.1, 0, "upright");
}

/** A long white canopy with a point over each way in. */
function canopy(
  b: ModelBuilder,
  wall: Elevation,
  start: number,
  tooth: number
) {
  const [low, high] = [2.72, 2.95];
  const end = start + tooth * 5;
  const edge: Span[] = [[start, 1.5]];

  for (let i = 1; i < 5; i++) {
    const u = start + i * tooth;
    edge.push([u - 1.25, 1.5], [u - 0.1, 2.5], [u + 1, 1.5]);
  }

  edge.push([end, 1.5]);

  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]];

    const ring = (y: number) => [
      wall.at([p[0], y, -0.05]),
      wall.at([p[0], y, p[1]]),
      wall.at([q[0], y, q[1]]),
      wall.at([q[0], y, -0.05]),
    ];

    b.use(PLASTER);
    b.loft([ring(low), ring(high)]);
  }
}

/** Its two ends: one's against the hall, the other by the main building. */
function ends(b: ModelBuilder, glass: PaneBuilder) {
  const south = side(b, [SOUTH, STREET], [SOUTH, YARD]);
  front(south, glass, [0, south.length], [FOOT, EAVE], METAL, [
    { u: [2.2, 4], y: [5.9, 7.6], across: 2, ...PANE },
  ]);
  ribs(south, [0, south.length], [4.2, 5.8], RIB, { every: 0.4 });

  const north = side(b, [NORTH, YARD - 1.2], [NORTH, STREET]);
  front(north, glass, [0, north.length], [FOOT, EAVE], METAL, [
    { u: [11, 13.4], y: [5.9, 7.6], across: 3, ...PANE },
  ]);
  ribs(north, [0, north.length], [FOOT, 5.8], RIB, { every: 0.4 });

  // Where the yard's eave steps back for the glazed joint.
  const step = side(b, [10.3, YARD], [10.3, 3.3]);
  b.use(METAL);
  patch(step, [0, step.length], [FOOT, EAVE], 0);
  const behind = side(b, [10.3, 3.3], [NORTH, 3.3]);
  patch(behind, [0, behind.length], [FOOT, EAVE], 0);
}

/** The joint to the main building: glass under a deep dark edge. */
function joint(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far] = [
    [10.5, 3.4],
    [13.4, 9.6],
  ] as const;

  const wall = side(b, near, far);
  const long = wall.length;
  b.use(METAL);
  patch(wall, [0, long], [FOOT, 7.4], -0.02);

  for (const [low, high] of [
    [GROUND, 2.7],
    [4, 6.1],
  ])
    barred(
      wall,
      glass,
      { u: [0.3, long - 0.2], y: [low, high] },
      { across: 8, up: 1, v: 0.06, tone: 0x5a5a5a }
    );

  b.use(0x5e5e5e);
  bar(wall, [0.3, long - 0.2], [2.7, 4], 0.08);
  b.use(DARK);
  bar(wall, [-0.1, long], [6.1, 7.5], 0.3, -0.4);
  b.use(0x5a5a5a);

  for (let i = 1; i < 7; i++)
    patch(wall, [i * 0.98, i * 0.98 + 0.04], [6.15, 7.45], 0.305);

  b.use(0xa4a4a4);
  const lid = [at(10.4, 3.3, 7.45), at(13.4, 9.7, 7.45), at(17.8, 3.3, 7.45)];
  b.polygon(at(14, 5, -20), lid);

  // Plant between here and there, over a covered way from the street and
  // behind a screen of louvres.
  const infill = [
    [NORTH, -5.4],
    [24.3, -5.4],
    [NORTH, 3.4],
  ] as const;

  b.use(METAL);
  b.loft([FOOT, 8].map((y) => infill.map(([u, v]): Vec => at(u, v, y))));
  const screen = side(b, [24.3, -5.4], [NORTH, -5.4]);
  b.use(0x3a3a3a);
  patch(screen, [2.6, 5.5], [FOOT, 2.7], 0.02);
  b.use(DARK);
  screen.block([0, screen.length], [3, 3.3], 0.08);
  lamp(screen, [4, 2.95], 0.12);
  b.use(0x8a8a8a);
  screen.block([0.3, screen.length], [7.9, 10], 0.05, -0.05);
  ribs(screen, [0.3, screen.length], [8, 9.9], 0x707070, {
    every: 0.3,
    v: 0.06,
  });

  for (const [u, v] of [
    [18.8, -3.4],
    [18.8, -1.9],
    [18.8, 0.2],
    [20.5, -3.4],
    [20.5, -1.9],
  ]) {
    b.use(0xa8a8a8);
    block(b, [u - 0.55, u + 0.55], [v - 0.5, v + 0.5], [8, 9.3]);
    b.use(0x4a4a4a);
    deck(b, [u - 0.4, u + 0.4], [v - 0.36, v + 0.36], 9.32);
  }
}

function roofs(b: ModelBuilder) {
  const [s, n] = [SOUTH - 0.3, NORTH + 0.3];
  const [w, e] = [STREET - 0.1, YARD + 0.65];
  const [l, r] = [-17, 12.7];
  const ridge = -5.6;
  const paint = { paint: 0x646464, seam: 0x6a6a6a, thick: 0.28 };

  for (const points of [
    [at(n, w, EAVE), at(s, w, EAVE), at(l, ridge, RIDGE), at(r, ridge, RIDGE)],
    [at(s, w, EAVE), at(s, e, EAVE), at(l, ridge, RIDGE)],
    [
      at(s, e, EAVE),
      at(10.2, e, EAVE),
      at(10.2, ridge, RIDGE),
      at(l, ridge, RIDGE),
    ],
    [
      at(10.2, 4, EAVE + 0.1),
      at(16.4, 4, EAVE + 0.02),
      at(r, ridge, RIDGE),
      at(10.2, ridge, RIDGE),
    ],
    [at(n, 1.4, EAVE), at(n, w, EAVE), at(r, ridge, RIDGE), at(16.4, 4, EAVE)],
  ] satisfies Vec[][])
    roof(b, points, paint);

  // Square vents along the ridge, and the little ones for ropes.
  for (const [u, half] of [
    [-16.5, 0.26],
    [-11.3, 0.22],
    [-10.3, 0.22],
    [-9.3, 0.22],
    [-7.2, 0.32],
    [2.9, 0.32],
    [4.6, 0.32],
    [10.6, 0.32],
    [11.8, 0.22],
  ]) {
    b.use(0x5a5a5a);
    block(b, [u - half, u + half], [-4.95 - half, -4.95 + half], [8.8, 9.35]);
    b.use(0xaeaeae);
    block(
      b,
      [u - half * 1.35, u + half * 1.35],
      [-4.95 - half * 1.35, -4.95 + half * 1.35],
      [9.35, 9.5]
    );
  }

  b.use(0xb4b4b4);

  for (const v of [-8.6, 0.4])
    for (const u of [-19, -10.5, -2, 6.4, 14.8])
      block(b, [u - 0.13, u + 0.13], [v - 0.13, v + 0.13], [8.4, 8.8]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  yard(b, glass);
  street(b, glass);
  ends(b, glass);
  joint(b, glass);
  roofs(b);
  const yardEnd = side(b, [SOUTH, YARD], [10.3, YARD]);
  b.use(DARK);
  sheet(
    yardEnd,
    [
      [0, EAVE - 0.18],
      [yardEnd.length, EAVE - 0.18],
      [yardEnd.length, EAVE],
      [0, EAVE],
    ],
    0.62
  );

  return { solid: b.build(), glass: glass.build() };
}

export const eastWestBlock: Civic = {
  id: "east-west-block",
  name: "Wellington East Girls’ College, West Block",
  osm: 970640063,
  site: [1749435, 5426110.1, 50.9],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: outline([
        [-22.4, 5.2],
        [-22.4, -14.6],
        [19.2, -12.4],
        [19.2, -7],
        [25.6, -6.8],
        [13, 12],
        [10, 5.2],
        [-6, 5.2],
        [-9.8, 9.4],
        [-14, 5.2],
      ]),
      high: 14,
      dark: true,
    },
  ],
  create,
};

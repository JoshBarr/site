import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import {
  arched,
  around,
  bar,
  ends,
  lights,
  patch,
  post,
  rim,
} from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The T&G Building on the corner of Lambton Quay and Grey Street, opened in
// 1928 for the Australian Temperance and General Mutual Life Assurance
// Society, A and K Henderson's, and a hotel since 2018: flat pilasters, dark
// panels between the windows, and an arcade under great bracketed eaves.
//
// The council's 2022 model has the walls, the eaves' outline and the canopy.
// Where the windows go was measured off the council's aerial photos (2022).
// What it looks like is from Tony Wills's photo on Wikimedia Commons (2012),
// repainted the one grey-brown all over that Alixun's street photo on
// Panoramax shows (2025). Lambton Quay's front is mostly out of sight in the
// photos: its details are Grey Street's. The shops are guessed, no sign of the
// hotel's could be made out, and the side to the south-east is left plain.

const WALL = 0x7e7e7e;
const PALE = 0x8c8c8c;
const PANEL = 0x4c4c4c;
const EDGE = 0x5c5c5c;
const POLE = 0x565656;
const SHADE = 0x464646;

/** What a corner adds to each wall's end for every metre out: they're alike. */
const TURN = 0.325;

const FLOORS: Span[] = [
  [7.2, 9.1],
  [10.4, 12.4],
  [13.8, 15.75],
  [17.1, 19.1],
  [20.4, 22.4],
  [23.55, 25.2],
];

/** The balconies' ledge over the shops, and the one under the arcade. */
const LEDGE = 7;
const GALLERY = 27;
const EAVES = 30.3;

/** How far out the pilasters are. */
const OUT = 0.42;

interface Plan {
  /** The bays with one window, by their middles, and the ones with more. */
  singles: number[];
  wide: Span[];
  reach: Span;
  mullions?: boolean;
}

/** A tall bay: a row of windows to a floor, with dark panels between. */
function tall(wall: Elevation, glass: PaneBuilder, u: Span, mullions: boolean) {
  const { b } = wall;

  const parts = mullions
    ? [
        [u[0], u[0] + 0.55],
        [u[0] + 0.78, u[1] - 0.78],
        [u[1] - 0.55, u[1]],
      ]
    : [u];

  for (const [i, y] of FLOORS.entries()) {
    for (const [l, r] of parts)
      wall.glaze(
        glass,
        { u: [l, r], y },
        {
          v: 0.09,
          across: mullions ? 1 : 4,
          rise: 1.28,
          lit: 0.5,
        }
      );

    if (mullions) {
      b.use(PALE);

      for (const at of [u[0] + 0.665, u[1] - 0.665])
        wall.block(around(at, 0.115), y, 0.2, 0.05, "upright");
    }

    if (!i) continue;

    const under: Span = [FLOORS[i - 1][1], y[0]];
    const middle: Span = [under[0] + 0.16, under[1] - 0.24];

    b.use(PANEL);
    bar(wall, u, under, 0.2);
    bar(wall, [u[0] - 0.05, u[1] + 0.05], [y[0] - 0.12, y[0]], 0.3, 0.1);
    b.use(EDGE);

    const third = (u[1] - u[0]) / 4;

    for (const [l, r] of [
      [u[0] + 0.1, u[0] + third - 0.05],
      [u[0] + third + 0.08, u[1] - third - 0.08],
      [u[1] - third + 0.05, u[1] - 0.1],
    ])
      patch(wall, [l, r], middle, 0.21);
  }
}

/** A bay with one window to a floor, and a balcony on scrolls over it. */
function single(wall: Elevation, glass: PaneBuilder, c: number) {
  const { b } = wall;
  const bay = around(c, 1.55);
  const holes = FLOORS.map((y): Opening => ({ u: around(c, 0.77), y }));

  b.use(WALL);
  wall.skin(bay, [LEDGE, 25.9], 0.24, holes, 0.02);

  for (const hole of holes) {
    wall.glaze(glass, hole, { v: 0.08, across: 2, rise: 1.28, lit: 0.5 });
    b.use(PANEL);
    bar(wall, around(c, 0.92), [hole.y[0] - 0.13, hole.y[0]], 0.36, 0.2);
  }

  b.use(PALE);

  for (const side of [-1.18, 1.18])
    scroll(wall, c + side, [23.75, 25.85], 0.24);

  balcony(wall, around(c, 1.75), 25.75, 1.02);
}

/** A carved scroll that carries a balcony. */
const scroll = (wall: Elevation, u: number, [low, top]: Span, back: number) =>
  wall.moulding(around(u, 0.19), [
    [back, low],
    [back + 0.32, low + 0.3],
    [back + 0.3, low + 1.05],
    [back + 0.6, top - 0.45],
    [back + 0.72, top],
    [back, top],
  ]);

/** A parapet with balusters in it, that stands `v` m out. */
function balcony(wall: Elevation, u: Span, foot: number, v: number) {
  const { b } = wall;
  const hole: Span = [u[0] + 0.55, u[1] - 0.55];

  b.use(PALE);
  wall.block(u, [foot, foot + 0.5], v);
  wall.block([u[0], hole[0]], [foot + 0.5, foot + 1.08], v - 0.03);
  wall.block([hole[1], u[1]], [foot + 0.5, foot + 1.08], v - 0.03);
  wall.block([u[0] - 0.05, u[1] + 0.05], [foot + 1.08, foot + 1.25], v + 0.05);
  b.use(SHADE);
  patch(wall, hole, [foot + 0.5, foot + 1.08], v - 0.24);
  b.use(PALE);
  wall.row(hole, [foot + 0.5, foot + 1.08], v - 0.08, 0.27, 0.14);
}

/** The arcade: a round-headed window over each bay, and dark columns. */
function arcade(wall: Elevation, glass: PaneBuilder, plan: Plan) {
  const { b, length } = wall;
  const [l, r] = plan.reach;

  const middles = [
    ...plan.singles,
    ...plan.wide.map((u) => (u[0] + u[1]) / 2),
  ].toSorted((p, q) => p - q);

  b.use(WALL);
  patch(wall, [-l * 0.04, length + r * 0.04], [GALLERY - 0.4, EAVES], 0.05);

  for (const c of middles) {
    const hole: Opening = { u: around(c, 0.72), y: [27.05, 28.72], rise: 0.72 };

    arched(wall, glass, hole, 0.1, WALL, { across: 3, rise: 0.95, lit: 0.6 });
    b.use(EDGE);
    rim(wall, head(hole), 0.1, 0.12);
  }

  // Columns in pairs between the bays, and one against each end's stone.
  const gaps = middles.slice(1).map((c, i) => (c + middles[i]) / 2);

  const columns = [
    middles[0] - 1.55,
    ...gaps.flatMap((u) => [u - 0.32, u + 0.32]),
    middles[middles.length - 1] + 1.55,
  ];

  b.use(POLE);

  for (const u of columns) {
    post(wall, [u, 0.22], [GALLERY, 29.35], 0.15, [-1, -0.5, 0.5, 1]);
    bar(wall, around(u, 0.2), [29.32, 29.46], 0.44, 0.05);
  }

  // Stone in courses at the ends.
  b.use(WALL);

  const stone = [
    [-l * OUT, middles[0] - 1.75],
    [middles[middles.length - 1] + 1.75, length + r * OUT],
  ] satisfies Span[];

  for (const u of stone) {
    if (u[1] - u[0] < 0.1) continue;

    for (let y = GALLERY; y < 29.3; y += 0.4)
      wall.block(u, [y + 0.04, Math.min(y + 0.4, 29.46)], OUT, 0, "hung");
  }
}

/** The eaves: a plain band, big brackets, and the gutter's long moulding. */
function eaves(wall: Elevation, [l, r]: Span) {
  const { b, length } = wall;
  const run = (v: number): Span => [-l * v, length + r * v];

  b.use(WALL);
  wall.block(run(0.5), [29.46, EAVES], 0.5);
  b.use(PALE);
  bar(wall, run(0.6), [EAVES - 0.1, EAVES], 0.6, 0.4);
  b.use(WALL);
  bar(wall, run(1.75), [30.95, 31.02], 1.75);
  b.use(POLE);

  const brackets = Math.round((length - 0.6) / 1.32);

  for (let i = 0; i <= brackets; i++) {
    const u = 0.3 + ((length - 0.6) * i) / brackets;

    wall.moulding(around(u, 0.2), [
      [0.1, EAVES],
      [0.8, EAVES + 0.12],
      [1.5, 30.68],
      [1.5, 30.95],
    ]);
  }

  // The gutter is cut at an angle at its ends, to meet the next front's.
  const gutter: Span[] = [
    [1.6, 30.9],
    [1.75, 30.9],
    [1.78, 31.12],
    [2, 31.4],
    [2.02, 31.7],
    [1.2, 33.27],
  ];

  for (let i = 1; i < gutter.length; i++) {
    const [[v, y], [w, z]] = [gutter[i - 1], gutter[i]];
    const [p, q] = [run(v), run(w)];

    b.use(w < v ? EDGE : PALE);
    wall.face(
      [
        [p[0], y, v],
        [p[1], y, v],
        [q[1], z, w],
        [q[0], z, w],
      ],
      [0, v - w, z - y]
    );
  }

  b.use(PALE);

  for (const side of [0, 1])
    wall.face(
      gutter.map(([v, y]) => [run(v)[side], y, v] as const),
      [side * 2 - 1, 0, 0]
    );
}

/** One street's front, all but its shops. */
function front(wall: Elevation, glass: PaneBuilder, plan: Plan) {
  const { b, length } = wall;
  const [l, r] = plan.reach;
  const run = (v: number): Span => [-l * v, length + r * v];

  for (const u of plan.wide) tall(wall, glass, u, plan.mullions ?? false);

  for (const c of plan.singles) single(wall, glass, c);

  const holes = [
    ...plan.wide.map((u): Opening => ({ u, y: [LEDGE, 25.4] })),
    ...plan.singles.map((c): Opening => ({
      u: around(c, 1.55),
      y: [LEDGE, 25.6],
    })),
  ];

  b.use(WALL);
  wall.skin(run(OUT), [LEDGE, 25.9], OUT, holes, 0.02);
  ends(wall, run(OUT), [LEDGE, 25.9], OUT);

  // The pilasters' middles stand out a little more.
  b.use(PALE);

  for (const { u } of holes)
    for (const at of [u[0] - 0.32, u[1] + 0.32])
      if (at > 0.2 && at < length - 0.2)
        wall.block(around(at, 0.16), [LEDGE, 25.6], OUT + 0.09, OUT, "hung");

  bar(wall, run(0.55), [25.62, 26.25], 0.55);
  bar(wall, run(0.62), [26.83, GALLERY], 0.62);

  for (const u of plan.wide)
    balcony(wall, [u[0] - 0.4, u[1] + 0.4], 25.75, plan.mullions ? 0.95 : 0.6);

  if (plan.mullions)
    for (const { u } of holes)
      for (const at of [u[0] - 0.85, u[0] - 0.3, u[1] + 0.3, u[1] + 0.85])
        scroll(wall, at, [23.6, 25.8], OUT);

  b.use(WALL);
  bar(wall, run(0.5), [25.9, 26.9], 0.5);

  // The balconies over the shops.
  b.use(PALE);
  bar(wall, run(0.62), [5.75, LEDGE + 0.02], 0.62);

  for (const u of plan.wide)
    balcony(wall, [u[0] - 0.4, u[1] + 0.4], 5.75, plan.mullions ? 1.3 : 0.7);

  for (const c of plan.singles) balcony(wall, around(c, 1.6), 5.75, 1.25);

  arcade(wall, glass, plan);
  eaves(wall, plan.reach);
  shops(wall, glass, run(0.4));
}

/** The mezzanine's dark stone, and the shops under the canopy. */
function shops(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;
  const parts = Math.max(1, Math.round((r - l) / 5));

  const windows = lights([l + 0.5, r - 0.5], parts, 0.7).map((u): Opening => ({
    u,
    y: [0.15, 3.1],
  }));

  const over = lights([l + 0.9, r - 0.9], parts * 2, 1.2).map((u): Opening => ({
    u,
    y: [4.35, 5.4],
  }));

  b.use(EDGE);
  wall.skin([l, r], [3.6, 5.8], 0.4, over, 0.02);
  b.use(SHADE);
  wall.skin([l, r], [-0.8, 3.6], 0.36, windows, 0.02);

  for (const hole of over)
    wall.glaze(glass, hole, { v: 0.12, across: 2, lit: 0.5 });

  for (const hole of windows)
    wall.glaze(glass, hole, {
      v: 0.1,
      across: Math.max(1, Math.round((hole.u[1] - hole.u[0]) / 1.5)),
      rise: 2.3,
      lit: 1,
      glow: 0xb0,
      behind: 0x48,
    });
}

export const tgBuilding: Civic = {
  id: "tgBuilding",
  name: "T&G Building",
  osm: 638665198,
  site: [1748705.8, 5428162.8, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Lambton Quay, the cut-off corner, then Grey Street.
    front(new Elevation(b, [-18.33, -23], [-21.06, 2.8]), glass, {
      singles: [3.31, 11.3, 19.3],
      wide: [
        [5.8, 8.65],
        [13.8, 16.65],
        [21.8, 24.65],
      ],
      reach: [0, TURN],
    });
    front(new Elevation(b, [-21.33, 2.82], [-18.02, 8.53]), glass, {
      singles: [],
      wide: [[1.75, 4.85]],
      reach: [TURN, TURN],
      mullions: true,
    });

    const grey = new Elevation(b, [-18.02, 8.54], [4.49, 18.54]);

    front(grey, glass, {
      singles: [6.05, 14.15, 22.1],
      wide: [
        [0.7, 3.6],
        [8.75, 11.65],
        [16.85, 19.75],
      ],
      reach: [TURN, 0.6],
    });

    return { solid: b.build(), glass: glass.build() };
  },
};

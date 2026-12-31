import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pilaster, sashes, scroll } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { banded, barred, ledge, rays } from "./taranakiParts";
import type { Civic } from "./types";

// The old police station at 25 to 29 Taranaki Street, of 1914: red brick over
// banded plaster, with an arch at one side for the carts. Bars are in it now.
//
// The front's off an agent's photos of 2026, one of them square on, and Charles
// Fearnley's of 1979. The council's block has its walls and its flat roof.
//
// Guessed: how deep the mouldings are. The arch goes through to a yard, which
// is only a dark wall here, with some daylight on it. The back's not been seen.

const BRICK = 0x5c5c5c;
const CREAM = 0xaeaeae;
const PALE = 0xb8b8b8;
const BANDS = 0x7c7c7c;
const JOINT = 0x585858;
const SASH = 0x5a5a5a;
const DARK = 0x3c3c3c;
const DOOR = 0x5e5e5e;

const LOWER = 0.24;
const UPPER = 0.2;
const PIER = 0.58;

const PILASTERS = [4.23, 7.57, 10.94, 14.32];
const ARCHES = [2.16, 5.97, 12.54];

const WINDOWS: Span[] = [
  [1.42, 2.82],
  [5.25, 6.65],
  [8.54, 9.94],
  [11.85, 13.25],
  [15.77, 17.18],
];

const DOORWAY: Opening = { u: [8.5, 9.98], y: [0.85, 4.06], rise: 0.74 };
const CARTS: Opening = { u: [15, 17.5], y: [0.3, 4.26], rise: 1.25 };

const arch = (u: number): Opening => ({
  u: around(u, 0.66),
  y: [2.12, 4.24],
  rise: 0.66,
});

/** Banded plaster, its arches, and the plinth it all stands on. */
function ground(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const holes = [...ARCHES.map(arch), DOORWAY, CARTS];
  const inOrder = holes.toSorted((p, q) => p.u[0] - q.u[0]);

  b.use(BANDS);
  wall.skin([0, length], [-0.3, 4.9], LOWER, holes);
  b.use(JOINT);
  banded(
    wall,
    [0.22, length - 0.22],
    Array.from({ length: 9 }, (_, i) => 1.42 + i * 0.4),
    inOrder.filter((hole) => hole !== DOORWAY),
    { v: LOWER + 0.006, wide: 0.72 }
  );

  for (const hole of ARCHES.map(arch))
    rays(wall, hole, 12, { v: LOWER + 0.006, wide: 0.72 });
  rays(wall, CARTS, 16, { v: LOWER + 0.006, wide: 0.6 });

  for (const u of ARCHES) {
    const hole = arch(u);

    barred(wall, glass, hole, {
      v: 0.1,
      paint: SASH,
      posts: [0.25, 0.5, 0.75],
      rails: [0.22, 0.45, 0.68],
      half: 0.025,
      frame: 0.07,
      lit: 0.7,
    });
    b.use(CREAM);
    ledge(wall, hole.u, hole.y[0], { out: LOWER + 0.16, back: 0.05 });
    b.use(PALE);
    wall.block(around(u, 0.17), [4.2, 4.86], LOWER + 0.08, LOWER);
    b.use(DARK);
    patch(wall, around(u + 0.25, 0.55), [0.5, 0.86], LOWER + 0.09);
  }

  // The way through to the yard, and the daylight at the far end of it.
  b.use(DARK);
  patch(wall, CARTS.u, CARTS.y, 0.03);
  b.use(0x666666);
  patch(wall, [15.05, 15.7], [0.35, 3.3], 0.04);
  b.use(0x4c4c4c);
  patch(wall, [15.7, 16.02], [0.35, 3.42], 0.04);

  // The cream foot of the wall, but not across the arch.
  b.use(CREAM);
  wall.block([0, CARTS.u[0]], [-0.3, 1.02], LOWER + 0.08, LOWER);
  wall.block([CARTS.u[1], length], [-0.3, 1.02], LOWER + 0.08, LOWER);
  patch(wall, [0, 0.24], [1.02, 4.9], LOWER + 0.02);
  patch(wall, [length - 0.24, length], [1.02, 4.9], LOWER + 0.02);
}

function door(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = DOORWAY.u;
  const middle = (l + r) / 2;

  b.use(CREAM);
  wall.surround(DOORWAY, 0.14, LOWER + 0.1, LOWER);
  barred(
    wall,
    glass,
    { ...DOORWAY, y: [3.24, DOORWAY.y[1]] },
    { v: 0.1, paint: SASH, posts: [0.5], frame: 0.05, lit: 1 }
  );
  b.use(DOOR);
  wall.block([l, r], [0.85, 3.24], 0.1, 0, "upright");
  b.use(DARK);
  patch(wall, around(middle, 0.015), [0.9, 3.2], 0.11);

  // Two panels to each leaf.
  b.use(0x525252);

  for (const u of [middle - 0.37, middle + 0.37])
    for (const y of [
      [1.1, 1.8],
      [2, 3],
    ] satisfies Span[])
      patch(wall, around(u, 0.24), y, 0.11);

  b.use(CREAM);
  wall.block([l - 0.35, r + 0.35], [-0.2, 0.55], 0.9, 0.2);
  wall.block([l - 0.2, r + 0.2], [0.5, 0.86], 0.6, 0.1);

  // Its hood, on a scroll at each side.
  b.use(PALE);

  for (const u of [l - 0.2, r + 0.2]) {
    scroll(wall, u, [3.7, 4.92], 0.16, 0.66, LOWER);
    wall.block(around(u, 0.2), [0.9, 2.95], LOWER + 0.12, LOWER, "upright");
    wall.block(around(u, 0.23), [2.95, 3.12], LOWER + 0.16, LOWER);
  }

  wall.moulding(
    [l - 0.52, r + 0.52],
    [
      [LOWER, 4.88],
      [0.95, 4.92],
      [1.05, 5.06],
      [1.05, 5.16],
      [UPPER, 5.24],
    ]
  );
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const y: Span = [6.02, 7.68];
  const holes = WINDOWS.map((u): Opening => ({ u, y }));

  b.use(BRICK);
  wall.skin([0, length], [5.05, 7.9], UPPER, holes);
  b.use(CREAM);

  for (const u of [
    [0, 0.24],
    [length - 0.24, length],
  ] satisfies Span[])
    wall.block(u, [5.05, 7.9], UPPER + 0.05, UPPER, "upright");

  wall.moulding(
    [0, length],
    [
      [LOWER, 4.84],
      [LOWER + 0.12, 4.88],
      [LOWER + 0.12, 5.06],
      [UPPER, 5.12],
    ]
  );

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    const middle = (l + r) / 2;

    for (const [j, u] of [
      [l, middle - 0.09],
      [middle + 0.09, r],
    ].entries())
      sashes(
        wall,
        glass,
        { u: [u[0], u[1]], y },
        {
          v: 0.08,
          paint: SASH,
          meet: 0.52,
          across: 2,
          frame: 0.05,
          seed: i * 5 + j,
        }
      );

    b.use(CREAM);
    wall.block(around(middle, 0.09), y, UPPER, 0.05, "upright");
    wall.surround(hole, 0.15, UPPER + 0.1, UPPER);
    ledge(wall, [l - 0.12, r + 0.12], y[0], {
      out: UPPER + 0.3,
      back: UPPER,
      tall: 0.16,
    });

    // A plain panel under it, or over the door the hood's own top.
    if (i !== 2)
      wall.block([l - 0.12, r + 0.12], [5.22, 5.86], UPPER + 0.08, UPPER);
    else wall.block([l - 0.3, r + 0.3], [5.2, 5.86], UPPER + 0.16, UPPER);
  }
}

/** What's over the pilasters: it steps out above each pair of them. */
function top(wall: Elevation) {
  const { b, length } = wall;

  for (const [span, out] of [
    [[0, length], 0.32],
    [[3.8, 8.02], PIER + 0.06],
    [[10.5, 14.76], PIER + 0.06],
  ] satisfies [Span, number][]) {
    b.use(PALE);
    wall.moulding(span, [
      [0, 7.82],
      [out, 7.84],
      [out, 8.1],
      [out + 0.05, 8.12],
      [out + 0.05, 8.2],
      [out - 0.02, 8.22],
      [out - 0.02, 8.74],
    ]);
  }

  wall.moulding(
    [-0.12, length + 0.1],
    [
      [0.1, 8.7],
      [PIER + 0.1, 8.74],
      [PIER + 0.34, 8.88],
      [PIER + 0.38, 9.02],
      [0.1, 9.1],
    ]
  );
  b.use(CREAM);
  patch(wall, [0, length], [9.05, 10], 0.14);
  b.use(PALE);
  wall.block([0, length], [9.94, 10.16], 0.2, -0.3);
}

/** Two bars' signs: one along the parapet, and one that hangs by the door. */
function signs(wall: Elevation) {
  const { b } = wall;
  const [l, r] = [7.05, 11.35];

  b.use(DARK);
  wall.block([l, r], [9.08, 9.98], 0.32, 0.1);

  const [near, far] = [1.12, 1.92];
  const u = 9.24;

  b.use(DARK);
  wall.block(around(u, 0.07), [3.95, 5.05], far, near);
  b.use(0x606060);
  wall.block(around(u, 0.03), [5.05, 5.12], far, 0.9);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, [0.01, -16.56], [-7.92, 0.55]);

  ground(wall, glass);
  upstairs(wall, glass);

  for (const u of PILASTERS) {
    b.use(CREAM);
    wall.block(around(u, 0.46), [-0.3, 1.9], PIER + 0.12, LOWER);
    pilaster(wall, u, 0.32, [1.9, 7.86], PIER, { tone: CREAM, back: UPPER });
    wall.block(around(u, 0.4), [7.42, 7.56], PIER + 0.07, UPPER);
    wall.block(around(u, 0.46), [7.66, 7.86], PIER + 0.12, UPPER);
  }

  door(wall, glass);
  top(wall);
  signs(wall);

  // A pipe down each end.
  b.sides = 5;
  b.use(CREAM);

  for (const u of [0.12, wall.length - 0.14])
    b.cylinder(wall.at([u, 0.3, 0.42]), wall.at([u, 8.7, 0.42]), 0.055);
  b.sides = 8;

  return { solid: b.build(), glass: glass.build() };
}

export const taranakiPolice: Civic = {
  id: "taranaki-police",
  name: "Taranaki Street Police Station",
  osm: 914034529,
  site: [1749004.9, 5427330.3, 2],
  create,
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  classrooms,
  DOWN,
  felt,
  flat,
  gableEnd,
  lid,
  row,
  skylight,
  slots,
  stand,
  WHITE,
} from "./collegeRow";
import type { Span } from "./elevation";
import { bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The maths block at Wellington College: brick classrooms under four low
// iron roofs, with flat ones between them, next to the library.
//
// The wall towards the yard, with its white piers, benches, top lights and
// the way in at its south end, is off So technical restrictions' photo on
// Wikimedia Commons (2025). The plan, the heights of the roofs, the north
// wall's bays and the windows over the low roofs were measured off the
// council's aerial photos and its 3D model (2022), and checked against its
// aerial photo of 2025.
//
// Guessed: the south wall, where only one window shows between the trees, and
// which windows are lit after dark.

const SITE = [1749132.2, 5425960.5, 26.2] as const;

const BLOCKWORK = 0x9a9a9a;
const DOOR = 0x4a4a4a;

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const grid = row([...SITE]);

  // Low roofs first: along the middle, and both ways in.
  lid(b, grid, flat([4.3, 9], [-9.6, 11.5], 3.36), 0.12);
  lid(b, grid, flat([-4.85, 18.25], [-9.6, -6.5], 3.32), 0.12);
  lid(b, grid, flat([-4.85, 18.25], [8.6, 11.5], 3.48), 0.4);
  felt(b, grid, [18.2, 21.4], [-17.7, 20.3], 3.4);
  felt(b, grid, [17, 18.25], [-9.4, -6.7], 3.36);
  felt(b, grid, [17, 18.25], [8.7, 11.4], 3.52);

  // The covered way over to the technology block, open underneath.
  lid(b, grid, flat([-8.1, -4.7], [-9.6, -6.45], 3.42), 0.22);
  b.use(WHITE);

  for (const v of [-9.4, -6.65]) stand(b, grid, [-7.9, v], [-1, 3.25], 0.06);

  // The four higher roofs.
  lid(b, grid, flat([-3.5, 18.3], [-18.3, -9.5], 4.11), 0.3);
  lid(b, grid, flat([-4.4, 4.4], [-6.65, 8.7], 4.1, 4.4), 0.28);
  lid(b, grid, flat([8.95, 17.8], [-6.9, 8.55], 4.6, 4.28), 0.28);
  lid(b, grid, flat([-3.35, 18.35], [11.4, 20.05], 4.46), 0.32);

  // What stands over the low roofs: white, with small windows in a row.
  const over: [Span, Span, Span, Span, number][] = [
    [[-3.1, -9.55], [18.2, -9.55], [3.2, 3.85], [3.55, 3.8], 1],
    [[4.3, 8.6], [4.3, -6.55], [3.2, 4.15], [3.72, 4.02], 2],
    [[9.05, -6.8], [9.05, 8.45], [3.2, 4.35], [3.85, 4.18], 3],
    [[18.25, 11.5], [-3, 11.5], [3.3, 4.2], [3.8, 4.12], 4],
  ];

  for (const [from, to, tall, panes, seed] of over) {
    const wall = grid.side(b, from, to);
    b.use(WHITE);
    patch(wall, [0, wall.length], tall, 0);
    slots(wall, [0.1, wall.length - 0.1], panes, 1.53, 1.12, 200 + seed * 9);
  }

  b.use(BLOCKWORK);

  for (const [from, to, high] of [
    [[17.7, 8.45], [17.7, -6.8], 4.05],
    [[18.2, 20], [18.2, 11.5], 4.2],
    [[18.2, -9.6], [18.2, -18.2], 3.9],
    [[4.3, -6.6], [-3.6, -6.6], 3.95],
    [[17.7, -6.85], [9, -6.85], 4.1],
    [[-3.6, 8.6], [4.3, 8.6], 3.95],
    [[9, 8.45], [17.7, 8.45], 4.1],
  ] as const) {
    const wall = grid.side(b, from, to);
    patch(wall, [0, wall.length], [DOWN, high], 0);
  }

  for (const v of [-2, 3.65])
    skylight(b, grid, [5.95, 7.4], [v, v + 0.75], () => 3.36);

  classrooms(grid.side(b, [18.3, -17.45], [-3.05, -17.45]), glass, {
    from: 18.3,
    bays: [{ at: [14.85, 12] }, { at: [5.7, 2.85] }],
    benches: [
      [10.9, 7],
      [5.4, 3.1],
      [-1.6, -2.6],
    ],
    eaves: 3.82,
    seed: 60,
  });

  // The west ends of the two wings: brick, and a window by the corner.
  const end = grid.side(b, [-3.05, -17.45], [-3.05, -9.5]);
  gableEnd(end, [3.85, 3.85]);
  b.use(WHITE);
  patch(end, [0.55, 1.7], [-0.1, 2.15], 0.03);
  end.glaze(glass, { u: [0.65, 1.6], y: [0, 2.05] }, { v: 0.1, seed: 71 });

  const wing = grid.side(b, [-2.95, 11.4], [-2.95, 19.25]);
  gableEnd(wing, [4.2, 4.2]);
  b.use(WHITE);
  patch(wing, [0, wing.length], [3.35, 4.2], 0.03);

  classrooms(grid.side(b, [-3.62, -6.6], [-3.62, 8.7]), glass, {
    from: -6.6,
    bays: [{ at: [-3.45, -0.35] }, { at: [2.65, 5.75] }],
    benches: [
      [-3.2, -0.6],
      [2.9, 5.5],
    ],
    eaves: 3.8,
    reach: 0.72,
    seed: 80,
  });

  // The way in at the south end, between walls of white blocks.
  const porch = grid.side(b, [-4.8, 8.6], [-4.8, 11.5]);
  b.use(BLOCKWORK);
  porch.block([-0.1, 0.12], [DOWN, 3.1], 0, -1.6);
  porch.block([2.6, 3], [DOWN, 3.4], 0.02, -1.6);
  b.use(WHITE);
  bar(porch, [-0.1, 3], [2.72, 3.48], 0.05, -0.05);
  b.use(DOOR);
  patch(porch, [0.1, 2.6], [DOWN, 2.75], -1.55);
  b.use(WHITE);
  patch(porch, [1.5, 2.55], [0, 2.4], -1.52);
  porch.glaze(
    glass,
    { u: [1.6, 2.45], y: [0.1, 2.3] },
    { v: -1.44, across: 1, rise: 1.1, seed: 90, lit: 1 }
  );

  classrooms(grid.side(b, [-2.95, 19.25], [18.25, 19.25]), glass, {
    from: -2.95,
    bays: [{ at: [3, 6] }, { at: [11.5, 14.5] }],
    eaves: 4.14,
    seed: 95,
  });

  return { solid: b.build(), glass: glass.build() };
}

export const collegeMaths: Civic = {
  id: "college-maths",
  name: "Wellington College, Maths Block",
  osm: 640750727,
  site: [...SITE],
  instead: "building",
  create,
};

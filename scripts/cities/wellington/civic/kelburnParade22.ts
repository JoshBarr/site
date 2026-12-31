import type { Elevation, Span } from "./elevation";
import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 22 Kelburn Parade: a rambling white house under steep dark roofs, end on to
// the street. A gable faces north, with one side of its roof sweeping down over
// the porch, and two little gabled windows stand in the roof of the front part.
//
// All of it is modelled. Its plan, its roofs and the windows of its north and
// west sides are off the council's survey of 2022, and the sweep of the roof
// over the porch is off the photos in that. The aerial photo of 2025 shows it
// the same.
//
// Guessed: how high the windows on the street side are, as bushes and the
// eaves hide most of them, and the door in the porch. The side by number 24
// can't be seen, so it's blank.

const PAINTS = {
  wall: 0xaeaeae,
  joint: 0x8c8c8c,
  trim: 0xcacaca,
  roof: 0x565656,
  rib: 0x4c4c4c,
  cap: 0x666666,
  courses: 0.7,
  every: 0.32,
};

const STONE = 0x848484;
const LOW = -3.4;

function roofs({ b, at, slope, cap, gutter }: House) {
  // The front part, hipped to the street.
  slope(
    [-1.85, 3.1, 8.75],
    [7.1, 3.1, 8.8],
    [9.8, -0.6, 5.7],
    [1.76, -0.6, 5.7]
  );
  slope(
    [-1.85, 3.1, 8.75],
    [7.1, 3.1, 8.8],
    [9.8, 7.05, 5.7],
    [1.76, 7.05, 5.7]
  );
  slope([7.1, 3.1, 8.8], [9.8, -0.6, 5.7], [9.8, 7.05, 5.7]);
  cap([-1.85, 3.1, 8.77], [7.1, 3.1, 8.8]);
  cap([7.1, 3.1, 8.8], [9.8, -0.6, 5.7]);
  cap([7.1, 3.1, 8.8], [9.8, 7.05, 5.7]);
  gutter([9.8, 7.05], [9.8, -0.6], 5.7);
  gutter([9.8, -0.6], [1.8, -0.6], 5.7);

  // Across it, with the long sweep down over the porch.
  slope(
    [-1.85, -3.6, 8.7],
    [-1.85, 3.1, 8.7],
    [1.27, -0.1, 6.11],
    [3.7, -0.1, 4.09],
    [3.7, -3.6, 4.09]
  );
  slope(
    [3.7, -3.6, 4.09],
    [3.7, -0.1, 4.09],
    [5.15, -0.1, 3.3],
    [5.15, -3.6, 3.3]
  );
  slope([-1.85, 3.1, 8.7], [-1.85, 7.2, 8.7], [1.76, 7.2, 5.7]);
  slope(
    [-1.85, -3.6, 8.7],
    [-1.85, 7.2, 8.7],
    [-4.05, 7.2, 5.85],
    [-4.05, -3.6, 5.85]
  );
  cap([-1.85, -3.6, 8.7], [-1.85, 7.2, 8.7]);
  gutter([5.15, -0.1], [5.15, -3.6], 3.3);

  // Behind, one range back from it and one across the end of that.
  slope(
    [-12.65, -0.65, 8.6],
    [-1.9, -0.65, 8.6],
    [-3.9, -3.6, 5.75],
    [-12.65, -3.6, 5.75]
  );
  slope(
    [-12.65, -0.65, 8.6],
    [-1.9, -0.65, 8.6],
    [-3.9, 1.6, 5.8],
    [-12.65, 1.6, 5.8]
  );
  cap([-12.65, -0.65, 8.6], [-2, -0.65, 8.6]);
  gutter([-4, -3.6], [-12.65, -3.6], 5.75);
  slope(
    [-10.35, -0.35, 8.2],
    [-10.35, 7, 8.2],
    [-12.65, 7, 5.6],
    [-12.65, 1.8, 5.6]
  );
  slope(
    [-10.35, -0.35, 8.2],
    [-10.35, 7, 8.2],
    [-8.7, 7, 5.8],
    [-8.7, 1.4, 5.8]
  );
  cap([-10.35, -0.35, 8.2], [-10.35, 7, 8.2]);

  // The flat roof between them.
  b.use(0xbababa);
  b.quad(
    at(-6, 4, 0),
    at(-8.9, 1.4, 5.86),
    at(-3.95, 1.4, 5.86),
    at(-3.95, 6.7, 5.86),
    at(-8.9, 6.7, 5.86)
  );
}

function base(b: House["b"], e: Elevation, [l, r]: Span, top: number) {
  b.use(STONE);
  e.block([l, r], [LOW, top], 0.07, 0);
}

/** The gable that faces north, and the porch under the sweep of its roof. */
function gabled(made: House) {
  const { b, north, front, south, wall, window, gable, door, stair, railing } =
    made;

  const e = north(-3.2);
  const upper = { u: [1.05, 2.9], y: [5.5, 6.4] } as const;
  const lower = { u: [0.95, 3], y: [2.15, 3.1] } as const;
  const small = { u: [-1.2, -0.7], y: [2.65, 3.2] } as const;

  gable(e, {
    middle: 1.85,
    top: 8.7,
    eaves: [
      [-3.7, 4.09],
      [4.05, 5.85],
    ],
    out: 0.42,
    wall: [-2, 3.9, LOW],
    holes: [upper, lower, small],
    jetty: 6.75,
  });

  window(e, upper, { lights: 3 });
  window(e, lower, { lights: 3, hood: 0.35 });
  window(e, small);
  base(b, e, [-2, 3.9], 1.1);

  // On down over the porch, to a post.
  b.use(PAINTS.trim);
  e.face(
    [
      [-5.15, 3.05, 0.45],
      [-3.7, 3.84, 0.45],
      [-3.7, 4.06, 0.45],
      [-5.15, 3.27, 0.45],
    ],
    [0, 0, 1]
  );
  e.block([-4.75, -4.55], [LOW, 3.4], 0.05, -0.15, "upright");
  b.use(STONE);
  e.block([-4.6, -2], [LOW, 1.1], 0, -1.9);
  b.use(PAINTS.wall);
  e.block([-4.55, -2.05], [1.1, 1.95], 0.02, -0.16);

  const inner = north(-1.3);
  wall(inner, [-4.7, -2], [1.1, 3.42], { corner: 0 });
  b.use(PAINTS.wall);
  inner.face(
    [
      [-4.7, 3.42, 0],
      [-2, 3.42, 0],
      [-2, 5.4, 0],
      [-3.7, 4, 0],
    ],
    [0, 0, 1]
  );
  door(inner, [-3.7, -2.8], [1.1, 3.15], { light: 0.9 });
  wall(front(2), [1.3, 3.2], [1.1, 5.4], { corner: 0 });

  const street = front(4.7);
  const lights = { u: [0.4, 1.25], y: [2.2, 3.05] } as const;
  wall(street, [0.1, 1.35], [LOW, 3.48], { holes: [lights], corner: 0 });
  window(street, lights, { lights: 2 });
  stair(street, [-0.9, -1.5], [1.4, 1.1], [0.15, 1.2], { count: 10 });
  b.use(STONE);
  street.block([1.4, 3.2], [0.98, 1.1], 1.25, 0);
  street.block([1.45, 3.15], [LOW, 0.98], 1.15, 0, "upright");
  railing(street, [1.4, 1.1], [3.2, 1.1], 1.2);
  wall(south(-0.1), [2, 4.7], [LOW, 1.1], { every: 0, corner: 0 });
}

/** The front part, end on to the street, with two dormers on its north side. */
function street({ b, front, north, south, wall, window, gable, bay }: House) {
  const e = front(8.8);
  wall(e, [-6.5, 0.1], [LOW, 6.02], { ground: -1 });

  const three = { lights: [0, 4, 0], inset: 0.5 };

  const round = [
    [-5.4, 0],
    [-5.4, 0.65],
    [-0.6, 0.65],
    [-0.6, 0],
  ] as const;

  bay(e, round, {
    ...three,
    foot: LOW,
    sill: 2.2,
    head: 3.5,
    top: 4.4,
    rails: [3.15],
  });
  bay(e, round, { ...three, foot: 4.4, sill: 4.75, head: 5.45, top: 5.9 });

  const side = north(-0.1);
  const pair = { u: [-7, -5.55], y: [2.2, 3.25] } as const;
  wall(side, [-8.8, -2], [LOW, 6.05], { holes: [pair] });
  window(side, pair, { lights: 2 });
  base(b, side, [-8.8, -4.7], 1.6);

  for (const middle of [-6.4, -3.1]) {
    const dormer = north(-0.3);

    gable(dormer, {
      middle,
      top: 7.4,
      eaves: [
        [middle - 1.05, 6.62],
        [middle + 1.05, 6.62],
      ],
      out: 0.28,
      back: [1.75, 0.85, 0.85],
      wall: [middle - 0.85, middle + 0.85, 5.6],
      barge: 0.14,
    });
    window(
      dormer,
      { u: [middle - 0.55, middle + 0.55], y: [5.95, 6.6] },
      { lights: 2 }
    );
  }

  wall(south(6.5), [-4, 8.8], [LOW, 5.8], { every: 0.52 });

  // The flat-topped dormer on its uphill side.
  b.use(PAINTS.wall);
  south(6.3).block([1.1, 2.5], [5.9, 7.15], 0, -2.3);
}

/** What's behind: the glazed room, and the two gables at the back. */
function behind(made: House) {
  const { b, north, back, south, wall, window, gable, door, steps } = made;
  const e = north(-3.2);

  const eaves = [
    { u: [4.8, 6.6], y: [5, 5.6] },
    { u: [8.1, 10.1], y: [5, 5.6] },
  ] as const;

  wall(e, [3.9, 12.2], [LOW, 6], { holes: eaves });

  for (const row of eaves) window(e, row, { lights: 3 });

  door(e, [9.35, 10.2], [1.35, 3.35], { paint: 0x5e5e5e });
  steps(e, [9.25, 10.3], [LOW, 1.35], [0, 1.3], 4, 0x808080);

  // The glazed room, on its own stone wall.
  const sun = north(-4);
  const row = { u: [6, 8.85], y: [2.35, 3.9] } as const;
  wall(sun, [5.75, 9.05], [1.9, 4.2], { holes: [row], corner: 0 });
  window(sun, row, { lights: 4, rails: [3.45] });
  b.use(0x5a5a5a);
  sun.block([3.9, 5.75], [1.9, 4.1], -0.35, -0.8);
  b.use(STONE);
  sun.block([3.85, 9.1], [LOW, 1.9], 0.05, -0.8);
  b.use(0xbababa);
  sun.block([3.8, 9.2], [4.15, 4.32], 0.12, -0.8);
  wall(back(-9.05), [-4, -3.2], [1.9, 4.2], { corner: 0 });

  const west = back(-12.25);

  const pair = [
    { u: [-2.6, -1.6], y: [4.9, 5.6] },
    { u: [0.45, 1.45], y: [4.9, 5.6] },
  ] as const;

  gable(west, {
    middle: -0.65,
    top: 8.6,
    eaves: [
      [-3.6, 5.75],
      [1.75, 5.75],
    ],
    out: 0.4,
    wall: [-3.2, 1.4, LOW],
    holes: pair,
    jetty: 6.5,
  });

  for (const hole of pair) window(west, hole, { lights: 2 });

  door(west, [-1.1, 0], [1.6, 3.8], { paint: 0x6e6e6e });
  steps(west, [-1.3, 0.2], [LOW, 1.6], [0, 1.4], 4, 0x808080);
  wall(west, [1.4, 6.6], [LOW, 5.8], { every: 0.52 });

  const uphill = south(6.6);

  gable(uphill, {
    middle: -10.35,
    top: 8.2,
    eaves: [
      [-12.65, 5.6],
      [-8.6, 5.7],
    ],
    out: 0.4,
    wall: [-12.25, -8.9, LOW],
  });

  wall(uphill, [-8.9, -4], [LOW, 5.84], { every: 0.52, corner: 0 });

  gable(south(6.8), {
    middle: -1.85,
    top: 8.7,
    eaves: [
      [-4.05, 5.85],
      [1.76, 5.7],
    ],
    out: 0.4,
    wall: [-4, 1.6, 5.8],
  });
}

export const kelburnParade22: Civic = {
  id: "kelburn-parade-22",
  name: "22 Kelburn Parade",
  osm: 767977732,
  site: [1748065, 5427799.5, 87.2],
  instead: "building",

  create() {
    const made = house(-24.06, PAINTS);

    for (const part of [roofs, gabled, street, behind]) part(made);

    return made.finish();
  },
};

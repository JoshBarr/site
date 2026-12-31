import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 14 Kelburn Parade: a square white house of two storeys under one hipped
// roof, with long rows of leaded lights upstairs, a glazed front room built out
// under them, a brick garage by the footpath, and a low iron-roofed building
// behind.
//
// All of it is modelled. Its plan and its windows are off the council's survey
// of 2022. The roof had orange tiles then, and is dark grey with white edges in
// the aerial photo of 2025, so that's what it has here. The garage's two doors
// are off a photo of the row on Wikimedia Commons (2002).
//
// Guessed: the steps up beside the garage and the door they go to, which are
// in shadow, and the box window on the north side, which is seen at a slant.

const PAINTS = {
  wall: 0xb0b0b0,
  joint: 0x8e8e8e,
  trim: 0xcacaca,
  roof: 0x565656,
  rib: 0x4c4c4c,
  cap: 0xb4b4b4,
  ribs: 1.1,
  every: 0.32,
};

/** The pale iron of the building behind. */
const PALE = { roof: 0x949494, rib: 0x868686, cap: 0xa2a2a2, ribs: 1.2 };

const BRICK = 0x686868;
const LOW = -1.8;

/** Where the lights over the windows are. */
const UPPER = { rails: [7] };

function main({ hip, front, north, back, south, wall, window }: House) {
  hip({
    east: [-8, 7.2],
    south: [-5.25, 7.2],
    eave: 7.6,
    ridge: [
      [-2.2, 1],
      [1.4, 1],
    ],
    top: 10.35,
  });

  const street = front(6.75);
  const four = { u: [-4.35, -2.2], y: [5.95, 7.45] } as const;
  const eight = { u: [-0.85, 3.65], y: [5.95, 7.45] } as const;
  wall(street, [-6.75, 4.8], [4.4, 7.7], { holes: [four, eight] });
  window(street, four, { lights: 4, ...UPPER });
  window(street, eight, { lights: 8, ...UPPER });

  const by10 = north(-4.8);

  const rows = [
    { u: [-5.6, -4.7], y: [5.85, 7.4] },
    { u: [-3.3, -2.4], y: [5.85, 7.4] },
    { u: [-1.4, 2.6], y: [5.85, 7.4] },
    { u: [3.65, 4.5], y: [5.85, 7.4] },
    { u: [5.9, 6.8], y: [5.85, 7.4] },
  ] as const;

  wall(by10, [-6.75, 7.55], [LOW, 7.7], { holes: rows, every: 0.6 });

  for (const [i, row] of rows.entries())
    window(by10, row, { lights: i === 2 ? 5 : 2, ...UPPER, slim: true });

  const yard = back(-7.55);

  const panes = [
    { u: [0.5, 1.05], y: [6.2, 7.35] },
    { u: [3.25, 3.85], y: [5.25, 6.65] },
    { u: [5.4, 6.2], y: [6.1, 7.4] },
  ] as const;

  wall(yard, [-4.8, 6.75], [LOW, 7.7], { holes: panes, every: 0.55 });

  for (const pane of panes)
    window(yard, pane, { rails: [(pane.y[0] + pane.y[1]) / 2], wide: 0.08 });

  const by16 = south(6.75);
  wall(by16, [-7.55, 6.75], [LOW, 7.7], { every: 0 });

  for (const [l, r, low, high] of [
    [-5.35, -4.5, 6, 7.35],
    [-2.2, -1.8, 6.3, 7.4],
    [-1.55, -0.2, 6.3, 7.4],
    [0, 0.4, 6.3, 7.4],
    [2.2, 2.9, 6.4, 7],
    [-0.65, 0.15, 4, 4.85],
    [1.75, 2.45, 4, 4.8],
  ])
    window(by16, { u: [l, r], y: [low, high] }, { slim: true });
}

/** The front room under its lean-to, and the porch at the uphill end of it. */
function room({
  b,
  front,
  north,
  south,
  wall,
  window,
  door,
  slope,
  gutter,
  steps,
  stair,
}: House) {
  slope([6.7, -5, 4.75], [6.7, 3.5, 4.75], [9.95, 3.5, 4.3], [9.95, -5, 4.3]);
  slope(
    [6.7, 3.5, 4.75],
    [6.7, 6.95, 4.75],
    [8.85, 6.95, 4.42],
    [8.85, 3.5, 4.42]
  );
  gutter([9.95, 3.5], [9.95, -5], 4.3);
  gutter([8.85, 6.95], [8.85, 3.5], 4.42);

  const e = front(9.5);
  wall(e, [-2, 4.65], [LOW, 4.28], {
    holes: [{ u: [-0.8, 3.3], y: [2.05, 4.1] }],
    ground: 1.1,
  });

  for (const u of [
    [-0.7, -0.2],
    [0, 2.55],
    [2.75, 3.25],
  ] as const)
    window(e, { u, y: [2.15, 4] }, { rails: [3.5] });

  b.use(0x7a7a7a);
  e.block([0.5, 1.4], [0.75, 0.98], 0.03, 0);
  wall(north(-4.65), [-9.5, -6.7], [LOW, 4.28]);
  b.use(PAINTS.wall);
  north(-4.65).face(
    [
      [-9.5, 4.28, 0],
      [-6.7, 4.28, 0],
      [-6.7, 4.66, 0],
    ],
    [0, 0, 1]
  );

  // The porch, open to the street beside the room.
  const inner = front(8.4);
  const small = { u: [-5.35, -4.05], y: [3.15, 4.15] } as const;
  wall(inner, [-6.65, -2], [LOW, 4.4], { holes: [small], ground: 1.9 });
  window(inner, small, { lights: 3, rails: [3.65] });
  door(inner, [-3.3, -2.4], [1.9, 3.95], { light: 0.9 });
  wall(south(2), [8.4, 9.5], [1.9, 4.28], { corner: 0 });
  wall(south(6.65), [6.7, 8.4], [LOW, 4.4], { every: 0.5 });
  b.use(0x808080);
  inner.block([-3.5, -2], [LOW, 1.9], 2.2, 0);
  steps(south(2), [9.55, 10.65], [LOW, 1.9], [-2, 1.6], 1, 0x808080);
  stair(e, [-0.05, -0.4], [-2, 1.9], [0.12, 1.15], { count: 7 });
}

function garage({ b, slope, front, south, north }: House) {
  slope(
    [8.95, 3.4, 2.3],
    [17.6, 3.4, 2.3],
    [17.6, 7.75, 2.24],
    [8.95, 7.75, 2.24]
  );
  slope([10.7, 2, 2.32], [17.6, 2, 2.32], [17.6, 3.4, 2.3], [10.7, 3.4, 2.3]);

  const e = front(17.4);
  b.use(BRICK);

  for (const [side, l, r] of [
    [e, -7.6, -2.15],
    [south(7.6), 9.1, 17.4],
    [north(2.15), -17.4, -10.8],
  ] as const)
    side.face(
      [
        [l, -2, 0],
        [r, -2, 0],
        [r, 2.24, 0],
        [l, 2.24, 0],
      ],
      [0, 0, 1]
    );

  // Two doors between brick piers, and the long opening in its north side.
  for (const u of [-7.2, -4.7]) {
    b.use(0x9a9a9a);
    e.block([u, u + 2.1], [-2, 1.85], 0.05, 0);
    b.use(0x828282);

    for (let i = 1; i < 5; i++)
      e.block(
        [u + i * 0.42 - 0.02, u + i * 0.42 + 0.02],
        [-1, 1.85],
        0.06,
        0.04,
        "upright"
      );
  }

  b.use(PAINTS.trim);
  e.block([-7.7, -2.05], [2, 2.2], 0.22, 0);
  b.use(0x3a3a3a);
  north(2.15).block([-16.4, -11.5], [0.85, 1.85], 0.03, 0);
}

/** The lean-tos on its north side and at the back. */
function leanTos(made: House) {
  const { b, slope, gutter, north, back, wall, window, bay } = made;
  slope(
    [-9.95, -7, 4.45],
    [-2.35, -7, 4.45],
    [-2.35, -4.75, 4.95],
    [-7.5, -4.75, 4.95]
  );
  slope(
    [-9.95, -7, 4.45],
    [-7.5, -4.75, 4.95],
    [-7.5, -0.4, 4.95],
    [-9.95, -0.4, 4.45]
  );
  gutter([-2.35, -7], [-9.95, -7], 4.45);
  gutter([-9.95, -7], [-9.95, -0.4], 4.45);

  const e = north(-6.65);
  const four = { u: [4.45, 6.65], y: [2.3, 4] } as const;
  const two = { u: [8.1, 9.05], y: [2, 3.45] } as const;
  wall(e, [2.6, 9.6], [LOW, 4.43], { holes: [four, two], every: 0.36 });
  window(e, four, { lights: 4, rails: [3.5] });
  window(e, two, { lights: 2, slim: true });

  const yard = back(-9.6);
  const pane = { u: [-2.1, -1.45], y: [3.15, 4] } as const;
  wall(yard, [-6.65, -0.6], [LOW, 4.43], { holes: [pane], every: 0.52 });
  window(yard, pane, { rails: [3.6], slim: true });

  bay(
    north(-4.8),
    [
      [-5.8, 0],
      [-5.8, 0.65],
      [-2.7, 0.65],
      [-2.7, 0],
    ],
    {
      foot: 1.3,
      sill: 2,
      head: 3.95,
      top: 4.3,
      lights: [0, 4, 0],
      rails: [3.4],
      roof: [4.75, 0.12],
    }
  );

  b.use(PAINTS.wall);
  north(-4.8).block([-5.8, -2.7], [1.2, 1.32], 0.65, 0);
}

/** The low building behind, and the way through to it. */
function behind({
  reroof,
  hip,
  slope,
  north,
  back,
  south,
  front,
  wall,
  window,
  gable,
}: House) {
  reroof(PALE);
  hip({
    east: [-23.3, -11.4],
    south: [-5.45, 6.9],
    eave: 3.05,
    ridge: [
      [-17.6, -5.45],
      [-17.6, 1.4],
    ],
    top: 5.1,
    sides: "esw",
  });

  slope([-7.5, 1.4, 4.7], [-7.5, 6.6, 4.7], [-13, 6.6, 3.1], [-13, 1.4, 3.1]);
  slope(
    [-23.3, -8.7, 2.25],
    [-16.3, -8.7, 2.25],
    [-16.3, -5.4, 2.8],
    [-23.3, -5.4, 2.8]
  );

  gable(north(-5.2), {
    middle: 17.6,
    top: 5.1,
    eaves: [
      [11.4, 3],
      [23.3, 3],
    ],
    out: 0.25,
    wall: [11.7, 23, LOW],
    barge: 0.16,
  });

  wall(north(-8.4), [16.6, 23], [LOW, 2.3], { every: 0.7, corner: 0 });
  wall(front(-16.6), [5.2, 8.4], [LOW, 2.25], { every: 0.7, corner: 0 });
  wall(front(-11.7), [-6.6, 5.2], [LOW, 3.1], { every: 0.7, corner: 0 });
  wall(back(-23), [-8.4, 6.6], [LOW, 3.05], { every: 0.7, corner: 0 });

  const e = south(6.6);
  wall(e, [-23, -11.7], [LOW, 3.1], { every: 0.7, corner: 0 });

  for (const u of [-15.7, -13.5])
    window(e, { u: [u, u + 1.5], y: [2.2, 2.95] }, { lights: 2, slim: true });

  const link = south(6.35);
  wall(link, [-11.7, -7.5], [LOW, 3.4], { every: 0.7, corner: 0 });
  wall(north(1.6), [7.5, 11.7], [LOW, 3.4], { every: 0, corner: 0 });
  window(link, { u: [-9.35, -8.4], y: [2.3, 3.05] }, { slim: true });
}

export const kelburnParade14: Civic = {
  id: "kelburn-parade-14",
  name: "14 Kelburn Parade",
  osm: 650814409,
  site: [1748082.5, 5427850.4, 82.3],
  instead: "building",

  create() {
    const made = house(-24.06, PAINTS);

    for (const part of [main, room, garage, leanTos, behind]) part(made);

    return made.finish();
  },
};

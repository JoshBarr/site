import type { Vec } from "../../../../src/components/scene/models/builder";
import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 18 Kelburn Parade: number 16's taller neighbour, pale and square under one
// dark roof that comes to a point, with the same room set across its northern
// corner upstairs. A flat-topped bay goes up both storeys at its uphill end,
// and its door is under a flat hood between them.
//
// All of it is modelled. Its plan, its roof and the windows of its front and
// its back are off the council's survey of 2022. The aerial photo of 2025 shows
// it the same.
//
// Guessed: the door itself and its steps, which are in shadow, and the door at
// the head of the stair behind. The wall by number 16 is too close to be seen,
// so it's blank.

const PAINTS = {
  wall: 0xa2a2a2,
  joint: 0x818181,
  trim: 0xc8c8c8,
  roof: 0x5e5e5e,
  rib: 0x545454,
  cap: 0x6c6c6c,
  ribs: 0.8,
};

const LOW = -1.9;
const APEX: Vec = [1.95, 3.6, 10.2];

/** Where the ridge of the corner room runs into the roof. */
const MEET: Vec = [6.38, -0.68, 8.4];

function roofs({ slope, cap, gutter }: House) {
  const [w, e, n, s, eave] = [-4.2, 8.1, -2.4, 9.65, 7.7];
  slope([w, n, eave], [5.35, n, eave], MEET, APEX);
  slope(MEET, [e, -0.1, eave], [e, s, eave], APEX);
  slope([e, s, eave], [w, s, eave], APEX);
  slope([w, s, eave], [w, n, eave], APEX);
  cap(APEX, MEET);

  for (const [east, south] of [
    [e, s],
    [w, s],
    [w, n],
  ])
    cap(APEX, [east, south, eave]);

  gutter([5.1, n], [w, n], eave);
  gutter([w, n], [w, s], eave);
  gutter([w, s], [e, s], eave);
  gutter([e, s], [e, 0.35], eave);

  slope(
    [-7.45, -1.45, 4.35],
    [-7.45, 1.4, 4.35],
    [-3.8, 1.4, 4.9],
    [-3.8, -1.45, 4.9]
  );
  gutter([-7.45, -1.45], [-7.45, 1.4], 4.35);
}

function street({ b, front, wall, window, door, bay, steps }: House) {
  const e = front(7.65);
  const tall = { u: [-3.9, -3.15], y: [5.95, 7.5] } as const;
  const small = { u: [-5.2, -4.6], y: [2.9, 3.7] } as const;
  const entry = { u: [-4.25, -2.75], y: [1.2, 4] } as const;

  wall(e, [-9.3, -0.05], [LOW, 7.6], {
    holes: [tall, small, entry, { u: [-8.4, -5.45], y: [LOW, 7.5] }],
    ground: 0.4,
  });
  window(e, tall, { rails: [6.75] });
  window(e, small);
  door(e, [-4.1, -3.2], [1.2, 3.35], { light: 1 });
  window(e, { u: [-3.02, -2.78], y: [1.6, 3.35] }, { slim: true, wide: 0.05 });

  // Its flat hood, on two brackets.
  b.use(PAINTS.trim);
  e.block([-4.7, -2.65], [4.42, 4.62], 1.05, 0);

  for (const u of [-4.55, -2.9])
    e.moulding(
      [u, u + 0.1],
      [
        [0, 3.75],
        [0.12, 3.8],
        [0.75, 4.42],
        [0, 4.42],
      ]
    );

  steps(e, [-4.5, -2.8], [LOW, 1.2], [0, 1.6], 5, 0x808080);

  const round = [
    [-8.45, 0],
    [-8.4, 0.5],
    [-5.45, 0.5],
    [-5.4, 0],
  ] as const;

  const three = { lights: [0, 3, 0] };
  bay(e, round, {
    ...three,
    foot: LOW,
    sill: 2.9,
    head: 4.5,
    top: 5.2,
    rails: [4],
  });
  bay(e, round, { ...three, foot: 5.2, sill: 5.95, head: 7.15, top: 7.4 });
  b.use(PAINTS.trim);
  e.block([-8.6, -5.3], [7.36, 7.52], 0.66, 0);
  e.block([-8.5, -5.4], [5.1, 5.24], 0.56, 0);
}

/** The corner, cut off at an angle, and the room upstairs that stands over it. */
function corner({ between, wall, window, oriel }: House) {
  const e = between([7.65, 0.05], [5.35, -2.1]);

  const pair = [
    { u: [0.5, 1.12], y: [2.65, 4.2] },
    { u: [2, 2.62], y: [2.65, 4.2] },
  ] as const;

  wall(e, [0, e.length], [LOW, 5], { holes: pair });

  for (const pane of pair) window(e, pane, { rails: [3.7] });

  oriel(
    [
      [7.65, 0.05],
      [8.3, -1],
      [6.3, -3],
      [5.3, -2.15],
    ],
    {
      foot: 4.8,
      sill: 5.75,
      head: 7.45,
      eave: 7.62,
      top: 8.4,
      back: 1.6,
      rails: [6.95],
    }
  );
}

function sides({ b, north, south, back, wall, window }: House) {
  wall(north(-2.1), [-5.35, 3.85], [LOW, 7.8], { every: 0.4 });
  b.use(PAINTS.wall);
  north(-2.1).block([-1.85, -0.35], [LOW, 6.5], 0.55, 0);

  const by20 = south(9.3);
  wall(by20, [-3.85, 7.65], [LOW, 7.8], { every: 0.4 });

  for (const [l, r, low, high] of [
    [-1, -0.3, 3.7, 4.4],
    [1.05, 1.9, 3.5, 4.1],
    [5.5, 6.1, 3.9, 4.5],
  ])
    window(by20, { u: [l, r], y: [low, high] }, { slim: true });

  const e = back(-3.85);

  const panes = [
    { u: [0.2, 1], y: [6.3, 7.45] },
    { u: [3.05, 3.65], y: [6.6, 7.45] },
    { u: [2.5, 3.05], y: [3.4, 4.75] },
    { u: [3.9, 4.55], y: [3.4, 4.75] },
  ] as const;

  wall(e, [-2.1, 9.3], [LOW, 7.8], { holes: panes, every: 0.36 });

  for (const pane of panes)
    window(e, pane, { rails: [(pane.y[0] + pane.y[1]) / 2] });

  window(e, { u: [2.5, 2.75], y: [7.05, 7.45] }, { slim: true });

  // The brick flue up the wall, boxed in at its top.
  b.use(PAINTS.wall);
  e.block([4.95, 6], [LOW, 7.05], 0.45, 0);
  b.use(PAINTS.trim);
  e.block([4.88, 6.07], [6.95, 7.15], 0.52, 0);

  const lean = back(-7.1);
  const wide = { u: [-0.7, 0.62], y: [3.2, 3.95] } as const;
  wall(lean, [-1.2, 1.15], [LOW, 4.36], {
    holes: [wide],
    every: 0.36,
    ground: 2,
  });
  window(lean, wide);
  const downhill = north(-1.2);
  const pane = { u: [4.85, 5.42], y: [3.2, 4.4] } as const;
  wall(downhill, [3.85, 7.1], [LOW, 4.36], {
    holes: [pane],
    every: 0.36,
    ground: 2,
  });
  window(downhill, pane, { rails: [3.85] });
  wall(south(1.15), [-7.1, -3.85], [LOW, 4.36], { every: 0.4 });
}

/** The stair down from the back door. */
function stairs({ b, back, door, stair, railing }: House) {
  const e = back(-3.85);
  door(e, [6.25, 7.05], [3.9, 5.9], { light: 0.9 });
  b.use(0x8a8a8a);
  e.block([6, 7.15], [3.78, 3.9], 1.2, 0);
  e.block([8.9, 9.6], [2.3, 2.42], 1.2, 0);
  stair(e, [8.9, 2.42], [7.15, 3.9], [0.1, 1.15], { count: 7 });
  railing(e, [6, 3.9], [7.15, 3.9], 1.15);
  railing(e, [8.9, 2.42], [9.6, 2.42], 1.15);
  b.use(PAINTS.trim);

  for (const u of [6.05, 8.95, 9.5])
    e.block([u, u + 0.1], [LOW, u < 7 ? 3.8 : 2.32], 1.15, 1.05, "upright");
}

export const kelburnParade18: Civic = {
  id: "kelburn-parade-18",
  name: "18 Kelburn Parade",
  osm: 650815016,
  site: [1748074, 5427829.3, 83.1],
  instead: "building",

  create() {
    const made = house(-24.06, PAINTS);

    for (const part of [roofs, street, corner, sides, stairs]) part(made);

    return made.finish();
  },
};

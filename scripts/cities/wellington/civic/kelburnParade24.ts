import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 24 Kelburn Parade: the last of the row, a long dark house of about 1910 with
// pale edges, its gable to the street over a pair of bays that go up both
// storeys, side by side.
//
// All of it is modelled. Its plan, its roof and the windows of its front and
// its back are off the council's survey of 2022, and its date is off a note
// with an amateur's model of it. The aerial photo of 2025 shows it the same.
//
// Guessed: how high the two windows on the north side are, and the shelter
// over the back door. The rest of its long sides is too close to the buildings
// next to them to be seen, so it's blank.

const PAINTS = {
  wall: 0x545454,
  joint: 0x434343,
  trim: 0xb8b8b8,
  roof: 0x868686,
  rib: 0x797979,
  cap: 0x949494,
  ribs: 0.75,
};

const LOW = -5;

function roofs({ b, at, slope, cap, gutter }: House) {
  slope(
    [-12.4, 0.45, 7.5],
    [5, 0.45, 7.5],
    [5, -4.2, 5.25],
    [-17.1, -4.2, 5.25]
  );
  slope(
    [-12.4, 0.45, 7.5],
    [5, 0.45, 7.5],
    [5, 5.05, 5.25],
    [-17.1, 5.05, 5.25]
  );
  slope([-12.4, 0.45, 7.5], [-17.1, -4.2, 5.25], [-17.1, 5.05, 5.25]);
  cap([-12.4, 0.45, 7.5], [5, 0.45, 7.5]);
  cap([-12.4, 0.45, 7.5], [-17.1, -4.2, 5.25]);
  cap([-12.4, 0.45, 7.5], [-17.1, 5.05, 5.25]);
  gutter([5, -4.2], [-17.1, -4.2], 5.25);
  gutter([-17.1, 5.05], [5, 5.05], 5.25);
  gutter([-17.1, -4.2], [-17.1, 5.05], 5.25);

  b.use(PAINTS.trim);
  b.sides = 8;
  b.cylinder(at(-2, 1.4, 6.9), at(-2, 1.4, 7.45), 0.17);
}

function street({ b, front, gable, bay }: House) {
  const e = front(4.6);

  gable(e, {
    middle: -0.45,
    top: 7.5,
    eaves: [
      [-5.05, 5.25],
      [4.2, 5.25],
    ],
    out: 0.42,
    wall: [-4.7, 3.85, LOW],
    holes: [
      { u: [-4.2, -0.85], y: [LOW, 5.3] },
      { u: [-0.1, 3.25], y: [LOW, 5.3] },
    ],
    barge: 0.26,
  });

  // The tie across the gable.
  b.use(PAINTS.trim);
  e.block([-2.55, 1.65], [6.16, 6.3], 0.4, 0.3);

  for (const u of [-4.7, 3.72])
    e.block([u, u + 0.13], [LOW, 5.35], 0.035, 0, "upright");

  for (const [l, r] of [
    [-4.2, -0.85],
    [-0.1, 3.25],
  ]) {
    const round = [
      [l, 0],
      [l, 0.98],
      [r, 0.98],
      [r, 0],
    ] as const;

    const two = { lights: [0, 2, 0], inset: 0.5 };
    bay(e, round, {
      ...two,
      foot: LOW,
      sill: -0.85,
      head: 1.45,
      top: 1.7,
      rails: [0.95],
    });
    bay(e, round, {
      ...two,
      foot: 1.7,
      sill: 2.8,
      head: 4.85,
      top: 5.1,
      rails: [4.15],
      roof: [5.62, 0.14],
    });
    b.use(PAINTS.trim);
    e.block([l - 0.06, r + 0.06], [1.62, 1.8], 1.05, 0);
  }
}

function sides({ b, north, south, back, wall, window, door, steps }: House) {
  const by22 = north(-3.85);

  const two = [
    { u: [-2.2, -1.4], y: [2.9, 4.6] },
    { u: [-0.55, 0.05], y: [2.9, 4.6] },
  ] as const;

  wall(by22, [-4.6, 16.75], [LOW, 5.4], {
    holes: two,
    every: 0.45,
    ground: -2.4,
  });

  for (const pane of two) window(by22, pane, { rails: [3.8] });

  const uphill = south(4.7);
  wall(uphill, [-16.75, 4.6], [LOW, 5.4], { every: 0.45, ground: -2.6 });

  // White slats along under the eaves on the uphill side.
  b.use(0xc4c4c4);
  uphill.block([-11.3, 0], [4.42, 4.54], 1.3, 1.2);

  for (let u = -11.2; u < 0; u += 0.86)
    uphill.block([u, u + 0.08], [4.54, 4.64], 1.35, 0);

  const e = back(-16.75);

  const upper = [
    { u: [-2.65, -0.95], y: [3.8, 5] },
    { u: [-0.4, 1.45], y: [3.8, 5] },
    { u: [1.95, 3.75], y: [3.8, 5] },
  ] as const;

  const lower = [
    { u: [0.3, 1.4], y: [0.35, 2.4] },
    { u: [2.05, 3.75], y: [0.35, 2.4] },
  ] as const;

  wall(e, [-3.85, 4.7], [LOW, 5.4], {
    holes: [...upper, ...lower],
    ground: -2.2,
  });

  for (const hole of upper) window(e, hole, { lights: 2 });

  for (const hole of lower) window(e, hole, { lights: 2, rails: [1.05, 1.75] });

  door(e, [-1.6, -0.7], [-0.6, 1.5], { light: 0.9 });
  b.use(PAINTS.trim);
  e.block([-2.85, 0.1], [1.72, 1.9], 1.15, 0);

  for (const u of [-2.8, -0.05])
    e.block([u, u + 0.1], [LOW, 1.72], 1.1, 1, "upright");

  steps(e, [-2.75, 0], [LOW, -0.6], [0, 2.2], 5, 0x808080);
}

export const kelburnParade24: Civic = {
  id: "kelburn-parade-24",
  name: "24 Kelburn Parade",
  osm: 767977731,
  site: [1748063.5, 5427787.3, 89.6],
  instead: "building",
  // The council has it in one block with the buildings uphill of it.
  joined: true,
  gone: [
    {
      outline: [
        [-14.8, -11.98],
        [7.84, -1.87],
        [3.66, 7.49],
        [-1.82, 5.05],
        [-2.2, 5.92],
        [-13.25, 0.98],
        [-12.86, 0.12],
        [-18.98, -2.62],
      ],
      high: 9,
    },
  ],

  create() {
    const made = house(-24.06, PAINTS);

    for (const part of [roofs, street, sides]) part(made);

    return made.finish();
  },
};

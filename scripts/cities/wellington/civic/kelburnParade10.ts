import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 10 Kelburn Parade: the tall pale house of many gables, under steep dark
// roofs: one to each side, and two to the street, where the lower one has a
// bowed bay of leaded lights under it and the steps go up beside it.
//
// All of it is modelled. Its plan, its roofs and its windows are off the
// council's survey of 2022, and the aerial photo of 2025 shows it the same. A
// photo of the row on Wikimedia Commons (2002) has its gables and its bay.
//
// Guessed: the door at the head of the steps, which faces the street, and how
// many steps there are. A tree hides the lower left of the front, so there's
// nothing on it.

const PAINTS = {
  wall: 0xa2a2a2,
  joint: 0x808080,
  trim: 0xc8c8c8,
  roof: 0x5a5a5a,
  rib: 0x505050,
  cap: 0x686868,
  courses: 0.55,
  every: 0.3,
};

const LOW = -1.6;

function roofs({ slope, cap, gutter }: House) {
  // The highest runs back from the street, and ends just past the one across.
  slope(
    [-8.5, 2.1, 10.5],
    [-0.1, 2.1, 10.5],
    [0.5, 1.5, 9.9],
    [-3.9, -2.7, 5.8],
    [-8.5, -2.7, 5.8]
  );
  slope(
    [-8.5, 2.1, 10.5],
    [-0.1, 2.1, 10.5],
    [0.5, 2.75, 9.9],
    [-3.9, 6.9, 5.8],
    [-8.5, 6.9, 5.8]
  );
  slope([-0.1, 2.1, 10.5], [0.5, 1.5, 9.9], [0.5, 2.75, 9.9]);
  cap([-8.5, 2.1, 10.5], [-0.1, 2.1, 10.5]);
  gutter([-4, -2.7], [-8.5, -2.7], 5.8);
  gutter([-8.5, 6.9], [-3.9, 6.9], 5.8);

  slope([0.5, -4, 9.9], [0.5, 1.5, 9.9], [-3.9, -2.7, 5.8], [-3.9, -4, 5.8]);
  slope(
    [0.5, 2.75, 9.9],
    [0.5, 7.55, 9.9],
    [-3.9, 7.55, 5.8],
    [-3.9, 6.9, 5.8]
  );
  slope([0.5, -4, 9.9], [0.5, 7.55, 9.9], [4.9, 7.55, 5.8], [4.9, -4, 5.8]);
  cap([0.5, -4, 9.9], [0.5, 1.5, 9.9]);
  cap([0.5, 2.75, 9.9], [0.5, 7.55, 9.9]);

  // The street gable's north slope goes on down over the lower gable.
  slope(
    [8.8, 4.05, 9],
    [1.5, 4.05, 9],
    [4.55, 0.15, 5.92],
    [4.55, -1.95, 4.26],
    [8.8, -1.95, 4.26]
  );
  slope(
    [9.1, 0.8, 6.43],
    [8.8, 0.8, 6.43],
    [8.8, -1.95, 4.26],
    [9.1, -1.95, 4.26]
  );
  slope([9.1, 0.8, 6.43], [8.4, 0.8, 6.43], [8.4, 3.1, 4.2], [9.1, 3.1, 4.2]);
  slope([8.8, 4.05, 9], [1.5, 4.05, 9], [4.9, 7.7, 5.8], [8.8, 7.7, 5.8]);
  cap([8.8, 4.05, 9], [1.5, 4.05, 9]);
  gutter([4.7, 7.7], [8.8, 7.7], 5.8);
  gutter([9.1, -1.95], [4.6, -1.95], 4.26);
}

function street({ front, wall, window, gable, bay }: House) {
  const attic = { u: [-5.1, -3], y: [6.2, 7.2] } as const;

  gable(front(8.4), {
    middle: -4.05,
    top: 9,
    eaves: [
      [-7.7, 5.8],
      [-0.4, 6.1],
    ],
    out: 0.4,
    wall: [-7.1, -0.5, LOW],
    holes: [attic],
  });

  window(front(8.4), attic, { lights: 4 });

  const low = front(8.75);

  gable(low, {
    middle: -0.8,
    top: 6.43,
    eaves: [
      [-3.1, 4.2],
      [1.95, 4.26],
    ],
    wall: [-2.75, 1.65, LOW],
    holes: [{ u: [-1.75, 0.95], y: [1.5, 4.5] }],
  });

  bay(
    low,
    [
      [-1.8, 0],
      [-1.2, 0.42],
      [-0.4, 0.58],
      [0.4, 0.42],
      [1, 0],
    ],
    {
      foot: LOW,
      sill: 2.8,
      head: 4.25,
      top: 4.42,
      rails: [3.85],
      sweep: 1.5,
      roof: [4.62, 0.12],
    }
  );

  // Beside the steps, the side of the gable that faces north.
  wall(front(4.55), [-0.6, 3.6], [LOW, 6.04]);
}

/** Up beside the lower gable to a door that faces the street. */
function entry(made: House) {
  const { b, north, front, wall, window, door, stair, railing } = made;
  const e = north(-1.8);
  const lights = { u: [-6.85, -5.4], y: [3.2, 4.05] } as const;
  wall(e, [-8.75, -4.5], [LOW, 4.35], { holes: [lights] });
  window(e, lights, { lights: 3 });

  stair(e, [-8.7, -0.2], [-6.3, 1.7], [0.12, 1.35], { count: 10 });
  b.use(0x8a8a8a);
  e.block([-6.3, -4.55], [1.5, 1.7], 1.35, 0);
  railing(e, [-6.3, 1.7], [-4.6, 1.7], 1.3);
  b.use(PAINTS.wall);
  e.block([-6.2, -4.55], [LOW, 1.5], 1.25, 0, "upright");

  door(front(4.55), [1.95, 2.85], [1.7, 3.7], { light: 1 });
}

function north({ north: facing, wall, window, gable }: House) {
  const e = facing(-3.6);
  const row = { u: [-0.1, 2.5], y: [3.5, 4.1] } as const;
  const other = { u: [-3.7, -0.95], y: [3.65, 4.1] } as const;

  const pairs = [
    { u: [-2.4, -0.95], y: [6.3, 7] },
    { u: [0.5, 2.05], y: [6.3, 7] },
  ] as const;

  gable(e, {
    middle: -0.5,
    top: 9.9,
    eaves: [
      [-4.9, 5.8],
      [3.9, 5.8],
    ],
    out: 0.4,
    wall: [-4.55, 3.55, LOW],
    holes: [...pairs, row, other],
    jetty: 7.24,
  });

  for (const pair of pairs) window(e, pair, { lights: 2 });

  window(e, row, { lights: 5, hood: 0.3 });
  window(e, other, { lights: 4 });
  wall(facing(-2.3), [3.55, 8.1], [LOW, 6.04], { every: 0.4 });
}

function south({ b, south: facing, wall, window, gable }: House) {
  const e = facing(7.1);
  const stairs = { u: [2.8, 3.7], y: [4.7, 6.2] } as const;
  const pair = { u: [-0.1, 1.4], y: [3.5, 5] } as const;

  const slits = [
    { u: [-1.1, -0.7], y: [6.5, 7.6] },
    { u: [0.55, 0.95], y: [6.5, 7.6] },
  ] as const;

  gable(e, {
    middle: 0.5,
    top: 9.9,
    eaves: [
      [-3.9, 5.8],
      [4.9, 5.8],
    ],
    out: 0.45,
    wall: [-3.45, 4.5, 5.9],
    holes: slits,
  });

  wall(e, [-3.45, 8.4], [LOW, 6.04], { holes: [stairs, pair] });
  window(e, stairs, { rails: [5.45] });
  window(e, pair, { lights: 2, rails: [4.55] });

  for (const slit of slits) window(e, slit, { slim: true });

  // A box out from the wall, and the pipes.
  b.use(PAINTS.wall);
  e.block([5.6, 7], [LOW, 4], 0.5, 0);
  b.use(PAINTS.trim);

  for (const u of [-1.6, 2.4, 5])
    e.block([u - 0.05, u + 0.05], [LOW, 5.8], 0.12, 0.02, "upright");

  const further = facing(6.35);
  const small = { u: [-8.35, -6.4], y: [3.5, 4.05] } as const;
  wall(further, [-9.8, -3.45], [LOW, 6.3], { holes: [small], every: 0.4 });
  window(further, small, { lights: 3 });
  window(further, { u: [-4.8, -4.4], y: [3.55, 4] }, { slim: true });
}

function behind({ b, back, north, wall, window, gable }: House) {
  const e = back(-8.1);
  const glazed = { u: [-0.35, 1.3], y: [5.6, 7.5] } as const;

  gable(e, {
    middle: 2.1,
    top: 10.5,
    eaves: [
      [-2.7, 5.8],
      [6.9, 5.8],
    ],
    out: 0.4,
    wall: [-2.3, 6.35, LOW],
    holes: [glazed],
  });

  window(e, glazed, { lights: 2, rails: [6.2, 6.8] });

  gable(back(-9.8), {
    middle: 4.15,
    top: 8.5,
    eaves: [
      [1.7, 6.1],
      [6.75, 6.1],
    ],
    out: 0.35,
    back: [1.7, 1.7, 1.7],
    wall: [2, 6.35, LOW],
  });

  wall(north(2), [8.1, 9.8], [LOW, 6.3], { corner: 0 });

  // The deck over the back door.
  const deck = back(-9.3);
  b.use(PAINTS.trim);
  deck.block([-1.6, 2], [4.6, 5.45], 0, -1.2);
  b.use(PAINTS.wall);
  deck.block([-1.5, 2], [LOW, 4.6], -0.08, -1.2, "upright");
  window(
    deck,
    { u: [-0.25, 1.35], y: [1.9, 3.7] },
    { lights: 2, rails: [2.35, 2.8, 3.25], v: -0.08, paint: 0x6a6a6a }
  );
}

export const kelburnParade10: Civic = {
  id: "kelburn-parade-10",
  name: "10 Kelburn Parade",
  osm: 650813948,
  site: [1748094.2, 5427863.1, 80.6],
  instead: "building",

  create() {
    const made = house(-26.9, PAINTS);

    for (const part of [roofs, street, entry, north, south, behind]) part(made);

    return made.finish();
  },
};

import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 6 Kelburn Parade: a white wooden house of about 1905 at the foot of the row,
// under a big pale hipped roof. A gable at its uphill end faces the street,
// over a bow window under a flat curved hood, and another faces north.
//
// All of it is modelled. Its plan, its roofs and its windows are off the
// council's survey of 2022, and the dentils under the gable off a photo of
// the row on Wikimedia Commons (2002). The aerial photo of 2025 shows it the
// same.
//
// Guessed: how the bow goes down to the ground, behind the bushes. The wall
// by number 8 and the back can't be seen, and are blank. So is what's behind
// the bushes on the street side, where its door may be.

const PAINTS = {
  wall: 0xb0b0b0,
  joint: 0x8c8c8c,
  trim: 0xcacaca,
  roof: 0x9e9e9e,
  rib: 0x909090,
  cap: 0xacacac,
  ribs: 0.62,
};

const LOW = -1.8;

/** The hipped roof, and the lower one behind it that comes down to the north. */
function roofs({ hip, slope, cap, gutter }: House) {
  hip({
    east: [-8.4, 4.15],
    south: [-6.8, 3.55],
    eave: 5.85,
    ridge: [
      [-3.3, -1.1],
      [-1.5, -1.1],
    ],
    top: 10.2,
    sides: "nsw",
  });

  // Its slope to the street stops at the gable's.
  slope(
    [4.15, -6.8, 5.85],
    [4.15, -1.85, 5.85],
    [0.5, 0.9, 8.64],
    [-1.5, -1.1, 10.2]
  );
  gutter([4.15, -1.9], [4.15, -6.8], 5.85);
  cap([4.15, -6.8, 5.85], [-1.5, -1.1, 10.2]);
  cap([0.5, 0.9, 8.64], [-1.5, -1.1, 10.2]);

  slope([-11.3, -1, 7.5], [-6.5, -1, 7.5], [-8.2, -7, 3.3], [-11.3, -7, 3.3]);
  slope([-11.3, -1, 7.5], [-6.5, -1, 7.5], [-8.2, 1.4, 5.9], [-11.3, 1.4, 5.9]);
  cap([-11.3, -1, 7.5], [-6.5, -1, 7.5]);
  gutter([-8.2, -7], [-11.3, -7], 3.3);
}

function street({ b, front, wall, window, gable, bay }: House) {
  const e = front(3.65);
  const attic = { u: [-1.6, 0.45], y: [4.95, 6] } as const;
  const side = { u: [4.2, 5.85], y: [4.8, 5.62] } as const;
  const parlour = { u: [4.15, 5.4], y: [1.75, 2.9] } as const;

  wall(e, [-3.15, 6.35], [LOW, 6.02], { holes: [attic, side, parlour] });
  window(e, attic, { lights: 4 });
  window(e, side, { lights: 3 });
  window(e, parlour, { lights: 2 });

  gable(e, {
    middle: -0.9,
    top: 8.6,
    eaves: [
      [-3.65, 5.9],
      [1.8, 5.9],
    ],
    out: 0.45,
    back: [3.15, 3.15, -0.45],
    wall: [-3.15, 1.5, 6.05],
    jetty: 6.42,
  });

  b.use(PAINTS.trim);
  e.row([-3, 1.28], [6.18, 6.32], 0.13, 0.3, 0.12, 0);

  // The bow, and the flat hood round it.
  bay(
    e,
    [
      [-2.4, 0],
      [-1.75, 0.7],
      [-0.95, 1],
      [-0.05, 1],
      [0.75, 0.7],
      [1.4, 0],
    ],
    {
      foot: LOW,
      sill: 1.75,
      head: 2.95,
      top: 3.1,
      roof: [3.52, 0.2],
      slim: true,
    }
  );
}

function north({ north: facing, wall, window, gable }: House) {
  const e = facing(-6.4);
  const hooded = { u: [6.35, 7.9], y: [2.3, 3.1] } as const;
  const upper = { u: [3.75, 4.7], y: [4.5, 5.4] } as const;
  const small = { u: [3.6, 4.5], y: [3.05, 3.35] } as const;

  wall(e, [-3.65, 8.1], [LOW, 6.05], { holes: [hooded, upper, small] });
  window(e, hooded, { lights: 3, hood: 0.3 });
  window(e, upper, { lights: 2 });
  window(e, small, { slim: true });

  gable(e, {
    middle: 5.4,
    top: 8.3,
    eaves: [
      [1.6, 5.85],
      [8.35, 5.75],
    ],
    out: 0.5,
    back: [2.7, -0.5, -0.5],
    wall: [2.1, 8.1, 6],
  });

  // The low wall at the back, under the long slope.
  wall(facing(-6.55), [8.1, 10.9], [LOW, 3.5]);
}

function behind({ back, south, wall, gable }: House) {
  wall(back(-8.1), [-6.4, 3.15], [LOW, 6.02], { every: 0.5 });

  gable(back(-10.9), {
    middle: -1,
    top: 7.5,
    eaves: [
      [-7, 3.3],
      [1.4, 5.9],
    ],
    out: 0.4,
    wall: [-6.55, 1, LOW],
  });

  wall(south(1), [-10.9, -8.1], [LOW, 6.05], { every: 0.5 });
  wall(south(3.15), [-8.1, 3.65], [LOW, 6.02], { every: 0.5 });
}

export const kelburnParade6: Civic = {
  id: "kelburn-parade-6",
  name: "6 Kelburn Parade",
  osm: 650812933,
  site: [1748106.5, 5427881, 80.2],
  instead: "building",

  create() {
    const made = house(-23.9, PAINTS);

    for (const part of [roofs, street, north, behind]) part(made);

    return made.finish();
  },
};

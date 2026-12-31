import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { flank } from "./courtenayParts";
import type { Elevation } from "./elevation";
import {
  footpath,
  PROUD,
  roundHeaded,
  streetFront,
  upper,
  WALL,
} from "./riddifordArcade";
import { flat } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 185 Riddiford Street: the south end of the long front of 1895, with four
// round-headed windows in pairs, and a verandah lower than its neighbour's.
//
// The council's block is behind it, less the verandah. The windows, cornice
// and verandah are off the council's aerial photos (2022), and the urns are
// off the lease photos of the shoe shop across Constable Street
// (realestate.co.nz), which show all five along the parapet.
//
// Guessed: its number, and all of what's under the verandah.

/** Metres along the front are from the building's corner, as 179's are. */
const START = 21.2;
const END = 31.3;
const LAST = 31.02;

const FLOOR = 2.6;

function shops(wall: Elevation, glass: PaneBuilder) {
  shopRow(
    wall,
    glass,
    [
      { u: [21.6, 24], across: 2 },
      { u: [24.2, 25.1], door: true, across: 1 },
      { u: [25.3, 26], across: 1 },
      { u: [26.5, 28.6], across: 2 },
      { u: [28.8, 29.7], door: true, across: 1 },
      { u: [29.9, 31], across: 1 },
    ],
    {
      foot: footpath,
      top: 2.1,
      up: FLOOR,
      tone: shade(WALL, 0.84),
      frame: 0x4c4c4c,
      riser: 0.45,
      seed: 185,
      along: [START, END],
    }
  );
  flat(wall, [START + 0.03, 30.6], {
    edge: [2.55, 3.55],
    reach: 2.45,
    board: 0x505050,
    roof: 0x7a7a7a,
  });
  lamps(wall, [START + 0.3, 30.4], 2.66, 1.3, 2.4);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = streetFront(b, [5.3, 21.9]);

  upper(wall, glass, {
    along: [START, END],
    low: FLOOR,
    piers: [START, 26.2, LAST],
    windows: [23, 24.45, 27.85, 29.3].map(roundHeaded),
    top: [10.72, 10.62],
    joined: true,
    urns: [26.2, LAST],
  });
  shops(wall, glass);

  // Its south end, back to the council's wall.
  b.use(WALL);
  flank(wall, END, 1, [-1.4, 8.92], 0, -PROUD - 0.03);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford185: Civic = {
  id: "riddiford-185",
  name: "185 Riddiford Street",
  osm: 553203275,
  site: [1749000.4, 5424853, 24.1],
  // Its verandah, and the verandah's posts.
  gone: [
    {
      outline: [
        [-6.85, -3.35],
        [-4.7, 7.1],
        [-7.6, 7.8],
        [-9.9, -2.7],
      ],
      high: 4.7,
    },
  ],
  create,
};

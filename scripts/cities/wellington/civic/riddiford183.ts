import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation } from "./elevation";
import {
  boardsOn,
  footpath,
  roundHeaded,
  streetFront,
  upper,
  WALL,
} from "./riddifordArcade";
import { flat } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 183 Riddiford Street: the middle of the long front of 1895 that starts at
// Constable Street, with three round-headed windows and urns on its parapet.
//
// The council's block is behind it, less the verandah, which 179's leaves out.
// The upper floor is off the council's aerial photos (2022), and the lease
// photos of the shoe shop across Constable Street (realestate.co.nz), which
// show its cornice, brackets and urns from the side.
//
// Guessed: all of what's under the verandah, which no photo shows. The last
// 10 m of the front, to the south, are 185's.

/** Metres along the front are from the building's corner, as 179's are. */
const START = 10.5;
const END = 21.2;

const FLOOR = 2.95;
const EDGE = 2.72;

function shops(wall: Elevation, glass: PaneBuilder) {
  shopRow(
    wall,
    glass,
    [
      { u: [10.85, 13], across: 2 },
      { u: [13.2, 14.1], door: true, across: 1 },
      { u: [14.3, 15.6], across: 1 },
      { u: [16.1, 17.4], across: 1 },
      { u: [17.6, 18.5], door: true, across: 1 },
      { u: [18.7, 20.9], across: 2 },
    ],
    {
      foot: footpath,
      top: 2.4,
      up: FLOOR,
      tone: shade(WALL, 0.84),
      frame: 0x4c4c4c,
      riser: 0.45,
      seed: 183,
      along: [START, END],
    }
  );
  flat(wall, [START, END], {
    edge: [2.95, 3.95],
    reach: EDGE,
    board: 0x5a5a5a,
    roof: 0x7a7a7a,
  });
  boardsOn(wall, [[16.7, 21]], [3.12, 3.85], EDGE + 0.07, 0xb4b4b4);
  lamps(wall, [START + 0.3, END - 0.3], 3.05, 1.35, 2.4);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = streetFront(b, [1.4, 12.9]);

  upper(wall, glass, {
    along: [START, END],
    low: FLOOR,
    piers: [START, 13.92, 17.52, END],
    windows: [roundHeaded(12.1), roundHeaded(15.75), roundHeaded(19.42)],
    top: [10.86, 10.72],
    joined: true,
    urns: [13.92, 17.52, END],
  });
  shops(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford183: Civic = {
  id: "riddiford-183",
  name: "183 Riddiford Street",
  osm: 553203271,
  site: [1748996.5, 5424862, 24.1],
  create,
};

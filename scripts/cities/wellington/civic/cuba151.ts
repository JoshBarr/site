import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { awning } from "./courtenayParts";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { plainWindows, posts, returns, shopRow } from "./upperCubaParts";
import { ledge } from "./warehouseParts";
import type { Civic } from "./types";

// 151 Cuba Street, a narrow shop with a dwelling over it (G. G. Schwartz,
// 1896 to 1897), beside the Berry Building: painted brick, a pair of sashes
// between two pilasters, and dentils under its cornice.
//
// The council's block is behind it, with its roof and its verandah. The front
// is off its left edge in Tom Ackroyd's photo of April 2020 and Siobhan
// Leachman's of that November, on Wikimedia Commons. Everything else is from
// the council's aerial photos (2022).
//
// Guessed: the heads of the two windows, the verandah's posts, and the shop
// under it, which no photo shows.

const LINE: Place[] = [
  [-5.249, -5.344],
  [-7.469, -0.377],
];

const PAINT = 0x727272;
const TRIM = 0x808080;
const SHADE = 0x565656;

const VERANDAH: Span = [4.15, 4.65];
const REACH = 2.68;

const WINDOWS: Opening[] = [
  { u: [1.98, 2.66], y: [6.42, 8.02], rise: 0.12 },
  { u: [2.96, 3.64], y: [6.42, 8.02], rise: 0.12 },
];

const PILASTERS = [0.42, 5.02];
const CORNICE: Span = [9.06, 9.34];
const TOP = 10.1;

const ground = (u: number) => 0.4 + u * 0.02;

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];
  b.use(PAINT);
  wall.skin(all, [VERANDAH[0], TOP], 0, WINDOWS, -0.24);

  for (const hole of WINDOWS) {
    sashes(wall, glass, hole, {
      v: -0.17,
      paint: 0x9a9a9a,
      meet: 0.5,
      lit: 0.7,
      glow: 0x80,
    });
    b.use(TRIM);
    wall.surround(hole, 0.1, 0.05);
  }

  // The two windows' one sill, on the ledge that runs the front's width.
  wall.block([1.8, 3.82], [6.3, 6.42], 0.17);
  ledge(wall, all, [6.16, 6.34], 0.11);
  ledge(wall, all, [5.2, 5.38], 0.12);

  for (const u of PILASTERS) {
    b.use(PAINT);
    wall.block(around(u, 0.23), [5.38, 6.18], 0.08);
    wall.block(around(u, 0.175), [6.34, 7.95], 0.07);
    b.use(TRIM);
    wall.block(around(u, 0.21), [6.34, 6.46], 0.1);
    wall.block(around(u, 0.19), [7.93, 7.99], 0.1);
    wall.block(around(u, 0.2), [8.06, 8.24], 0.1);
    wall.block(around(u, 0.25), [8.24, 8.33], 0.15);
  }

  b.use(TRIM);
  ledge(wall, all, [8.36, 8.54], 0.14);

  // Bold dentils, the shade behind them, and the cornice on top.
  b.use(SHADE);
  bar(wall, all, [8.8, CORNICE[0]], 0.02);
  b.use(TRIM);
  wall.row([0.08, length - 0.08], [8.84, CORNICE[0] + 0.02], 0.2, 0.3, 0.15, 0);
  ledge(wall, [-0.02, length + 0.05], CORNICE, 0.4);

  // The parapet, plain between two small square blocks.
  ledge(wall, [0, length + 0.02], [TOP - 0.12, TOP + 0.04], 0.12, -0.34);

  for (const u of [0.27, length - 0.25]) {
    b.use(PAINT);
    wall.block(around(u, 0.24), [CORNICE[1], TOP + 0.16], 0.09, -0.36);
    b.use(TRIM);
    wall.block(around(u, 0.29), [TOP + 0.14, TOP + 0.27], 0.15, -0.42);
  }

  b.use(SHADE);
  wall.block(around(0.07, 0.04), [VERANDAH[1], 8.8], 0.09, 0, "upright");
}

/** The wall along the car park, a hoarding's empty frame on it, and the back. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const flank = new Elevation(b, [-7.4, -0.4], [5.2, 5.2]);
  b.use(0xa8a8a8);
  flank.block([-0.02, 9.6], [9.2, 9.36], 0.12);
  b.use(0x4a4a4a);

  for (const y of [4.6, 8.8]) flank.block([0.7, 3.5], around(y, 0.05), 0.1);

  for (const u of [0.75, 3.45])
    flank.block(around(u, 0.05), [4.6, 8.8], 0.1, 0, "upright");
  b.use(0x747474);
  patch(flank, [0.8, 3.4], [4.65, 8.75], 0.05);
  b.use(0x5a5a5a);

  for (const u of [4.4, 9.5])
    flank.block(around(u, 0.05), [0.4, 9.2], 0.1, 0, "upright");

  const back = new Elevation(b, [5.2, 5.2], [8.5, -2.4]);
  plainWindows(
    back,
    glass,
    [
      { u: [1.5, 2.4], y: [5.7, 7.1] },
      { u: [3.2, 4.2], y: [5.7, 7.1] },
    ],
    { paint: 0x9a9a9a, sill: 0x9a9a9a, lit: 0.5 }
  );
  b.use(0xa8a8a8);
  back.block([0, 5.2], [7.9, 8.04], 0.12);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;
  front(wall, glass);
  sides(b, glass);
  returns(wall, PAINT, [-0.4, TOP]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.3, 1.95], across: 1, over: 2 },
      { u: [2.2, 3.2], door: true, over: 1 },
      { u: [3.45, length - 0.3], across: 1, over: 2 },
    ],
    {
      foot: ground,
      top: 3.72,
      up: VERANDAH[0],
      line: 3.05,
      tone: 0x4a4a4a,
      frame: 0x3e3e3e,
      seed: 1896,
    }
  );
  awning(wall, [0.03, length - 0.03], {
    slab: VERANDAH,
    board: [VERANDAH[0] - 0.04, VERANDAH[1] + 0.02],
    out: REACH - 0.24,
    tone: 0x505050,
    lamps: [1.4, 4],
  });
  b.use(0x686868);
  wall.block(
    [0, length],
    [VERANDAH[1] + 0.02, VERANDAH[1] + 0.1],
    REACH - 0.12,
    REACH - 0.3
  );
  b.use(0x4a4a4a);
  posts(wall, [0.35, length - 0.35], REACH - 0.5, ground, VERANDAH[0], 0.05);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba151: Civic = {
  id: "cuba-151",
  name: "151 Cuba Street",
  osm: 257865036,
  site: [1748681.6, 5427132.4, 9.7],
  create,
};

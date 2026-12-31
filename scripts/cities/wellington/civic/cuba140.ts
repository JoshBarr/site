import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops, verandah } from "./cubaParts";
import type { Elevation, Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roll } from "./weathered";

// 140 Cuba Street, a draper's shop when it was built in the 1930s and one
// again since 2024, with a food market in between: one low storey, its wall
// two plain sunk panels in a frame of pink plaster.
//
// The council's block is behind it, with its roofs. The wall over the verandah
// is off Paora's photo of December 2025 on Wikimedia Commons, taken from the
// corner of Ghuznee Street, and set out from the council's aerial photos
// (2022).
//
// Guessed: all that's under the verandah, which a truck hides in that photo.
// The draper's name is left off, since no photo shows how it's put up.

const PINK = 0x8a8a8a;
const SUNK = 0x7e7e7e;
const PIPE = 0x5a5a5a;
const DARK = 0x4a4a4a;

const LENGTH = 8.42;
const TOP = 6.36;

const LINE: Place[] = [
  [16.1, 12.6],
  [19.5, 4.9],
];

const PANELS: Span[] = [
  [0.5, 3.6],
  [4.2, 7.95],
];

const foot = (u: number) => -0.22 - 0.03 * u;

function upper(wall: Elevation) {
  const { b } = wall;
  const heights: Span = [3.95, 5.98];
  b.use(PINK);
  wall.skin(
    [0, LENGTH],
    [2.7, TOP],
    0,
    PANELS.map((u) => ({ u, y: heights })),
    -0.2
  );
  wall.block([0, LENGTH], [TOP - 0.02, TOP + 0.08], 0.05, -0.35);
  b.use(SUNK);

  for (const u of PANELS) patch(wall, u, heights, -0.2);

  bar(wall, [0, LENGTH], [3.84, 3.95], 0.05);
  b.use(PIPE);
  wall.block([LENGTH - 0.16, LENGTH - 0.06], [3.2, 6.2], 0.1, 0, "upright");
}

/** Rolls of cloth on end in the windows. */
function cloth(wall: Elevation, [l, r]: Span, seed: number) {
  const { b } = wall;

  for (let u = l + 0.1, i = 0; u < r - 0.22; i++) {
    const tone = 0x4c + Math.round(roll(seed + i) * 0x54);
    const tall = 0.75 + 0.5 * roll(seed + i + 50);
    b.use(tone * 0x010101, 0x202020);
    patch(wall, [u, u + 0.15], [0.35, 0.35 + tall], -0.188);
    u += 0.2 + 0.12 * roll(seed + i + 90);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upper(wall);
  shops(
    wall,
    glass,
    [
      { span: [0.5, 3.5], seed: 6 },
      { span: [3.8, 5], door: [3.8, 5], seed: 9 },
      { span: [5.3, 7.95], seed: 17 },
    ],
    { foot, top: 2.4, tone: PINK, frame: DARK, riser: 0.42 }
  );
  cloth(wall, [0.5, 3.5], 31);
  cloth(wall, [5.3, 7.95], 77);
  b.use(PINK);
  ends(wall, [0, LENGTH], [-1, TOP], 0, -0.3);

  verandah(wall, [0.02, LENGTH - 0.02], {
    out: 2.6,
    edge: [2.9, 3.5],
    soffit: 2.98,
    board: 0x767676,
    under: 0xa4a4a4,
    rods: [0.7, 2.6, 5.2, 7.4].map((u) => [u, 4.95] as const),
    lamps: [1.6, 4.4, 7],
  });

  return { solid: b.build(), glass: glass.build() };
}

export const cuba140: Civic = {
  id: "cuba-140",
  name: "140 Cuba Street",
  osm: 1027605026,
  site: [1748640.1, 5427142.4, 10.5],
  // The council's verandah.
  gone: [
    {
      outline: [
        [15.76, 13],
        [19.56, 4.38],
        [22.6, 5.7],
        [18.8, 14.4],
      ],
      high: 4.25,
    },
  ],
  create,
};

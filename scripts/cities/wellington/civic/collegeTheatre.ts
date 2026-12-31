import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { laps, METAL, paned, WHITE } from "./collegeParts";
import { Elevation, type Span } from "./elevation";
import { spar } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Wellington College's Brierley Theatre, part of the arts and music block of
// 1988: a tall blind box with its corners cut off, in weathered boards under a
// white edge, with lower rooms round it. It's deep in trees, and the hall
// hides it from the drive, so there are no photos of it from the ground: this
// is its fronts, on the council's own block, off the council's textured model
// of 2022 and its aerials of 2025. The boards are matched to the Music
// Centre's next door, which So technical restrictions photographed in
// September 2025 (Wikimedia Commons). Its doors are guesses.

const BOARD = 0x646464;
const LAP = 0x4e4e4e;
const OUT = 0.04;

/** Its walls, left to right, from the foot to the top. */
const WALLS: readonly {
  name: string;
  from: Place;
  to: Place;
  height: Span;
}[] = [
  { name: "back", from: [-8.8, 16.5], to: [8, 9], height: [5, 12.5] },
  { name: "bank", from: [7.9, 8.9], to: [1.2, -6.2], height: [8.7, 12.5] },
  { name: "cut", from: [1.2, -6.2], to: [-3.6, -8.05], height: [7.3, 12.5] },
  {
    name: "drive",
    from: [-3.6, -8.05],
    to: [-13.7, -3.5],
    height: [7.3, 12.5],
  },
  {
    name: "corner",
    from: [-13.7, -3.5],
    to: [-15.65, 1.1],
    height: [2.6, 12.5],
  },
  { name: "court", from: [-15.65, 1.1], to: [-8.8, 16.5], height: [2.6, 12.5] },
  { name: "hill", from: [14.7, -1.2], to: [10.3, -10.95], height: [2.8, 9.2] },
  { name: "end", from: [12.2, 5.2], to: [14.7, -1.2], height: [5, 9.2] },
  { name: "side", from: [7.2, 7.3], to: [12.2, 5.1], height: [5, 9.2] },
  { name: "return", from: [10.3, -11], to: [6.9, -9.4], height: [2.8, 9.2] },
  { name: "rooms", from: [6.9, -9.5], to: [3, -18.2], height: [1.6, 7.8] },
  { name: "foyer", from: [-16.5, -8.2], to: [-14, -2.7], height: [2.6, 9.9] },
];

function create() {
  const b = new ModelBuilder();

  for (const { name, from, to, height } of WALLS) {
    const wall = new Elevation(b, from, to);
    const { length } = wall;
    const [foot, top] = height;
    b.use(BOARD);
    patch(wall, [0, length], [foot, top - 0.3], OUT);
    laps(wall, [0, length], [foot, top - 0.3], 0.24, {
      v: OUT + 0.012,
      tone: LAP,
      wide: 0.045,
    });

    // The white edge, and boards at the corners.
    b.use(WHITE);
    bar(wall, [-0.06, length + 0.06], [top - 0.32, top + 0.05], 0.1, -0.32);
    b.use(0x747474);

    for (const s of [0.05, length - 0.05])
      patch(wall, around(s, 0.07), [foot, top - 0.32], OUT + 0.02);

    if (name === "bank")
      // Two hatches, with ladders down to the roof below.
      for (const s of [4.6, 11.4]) {
        b.use(0x7a7a7a);
        wall.block([s, s + 1.1], [9.6, 11.2], 0.5, OUT);
        b.use(0x5a5a5a);
        patch(wall, [s + 0.1, s + 1], [9.7, 11.1], 0.52);
        b.use(0x8a8a8a);

        for (const rail of [s + 0.2, s + 0.8])
          wall.block(around(rail, 0.03), [9.2, 9.6], 1.3, 0.5);
      }

    if (name === "rooms") {
      paned(wall, [2.2, 4.5], [4.4, 6], {
        v: OUT + 0.02,
        across: 3,
        seed: 11,
        lit: 0.6,
      });
      paned(wall, [5.6, 8.6], [4.4, 6], {
        v: OUT + 0.02,
        across: 4,
        seed: 12,
        lit: 0.6,
      });
      b.use(METAL);
      patch(wall, [0.7, 1.6], [3.7, 5.8], OUT + 0.03);
    }

    // The way in, from the covered way.
    if (name === "corner") {
      paned(wall, [1.2, 3.8], [3.8, 5.8], {
        v: OUT + 0.02,
        across: [0.25, 0.5, 0.75],
        bars: [0.12],
        frame: 0x545454,
        wide: 0.09,
        seed: 13,
        lit: 1,
      });
      b.use(0xb0b0b0);

      for (const s of [2.42, 2.58])
        patch(wall, around(s, 0.02), [4.6, 5.1], OUT + 0.07);
    }

    if (name === "court" || name === "back") {
      b.use(0x3e3e3e);
      const s = name === "court" ? 2 : 12.5;
      const sill = name === "court" ? 3.8 : 8;
      patch(wall, [s, s + 1.8], [sill, sill + 2.1], OUT + 0.03);
      b.use(0x5a5a5a);
      patch(wall, around(s + 0.9, 0.012), [sill, sill + 2.1], OUT + 0.04);
    }
  }

  roofs(b);

  return { solid: b.build() };
}

/** Pale sheets over the council's roofs, which are dark there as the hall's is. */
function roofs(b: ModelBuilder) {
  const [north, south]: Vec[] = [
    [-8.5, 12.4, -5.2],
    [-0.6, 12.5, 12.1],
  ];

  const parts: Vec[][] = [
    [north, [-3.6, 11.6, -7.75], [0.9, 11.6, -5.95], [7.55, 11.6, 8.75], south],
    [north, south, [-8.6, 11.6, 16.1], [-15.3, 11.6, 1.1], [-13.5, 11.6, -3.3]],
    [north, [-13.5, 11.6, -3.3], [-3.6, 11.6, -7.75]],
    [
      [14.3, 8.78, -1.2],
      [10.2, 8.78, -10.55],
      [0.6, 8.78, -6.35],
      [7.1, 8.78, 7.1],
      [12.1, 8.78, 5],
    ],
    [
      [-9.1, 10.28, -5.6],
      [-11.3, 10.28, -10.6],
      [-16.2, 9.68, -8.4],
      [-13.7, 9.68, -3.5],
    ],
    [
      [-9.1, 10.28, -5.6],
      [-11.3, 10.28, -10.6],
      [-6.3, 9.68, -12.8],
      [-4.1, 9.68, -7.9],
    ],
    [
      [6.6, 7.38, -9.4],
      [2.8, 7.38, -17.75],
      [-6, 7.38, -13.8],
      [-3.6, 7.38, -8.1],
      [0.9, 7.38, -6.3],
    ],
  ];

  for (const part of parts) {
    b.use(0xa2a2a2);
    sheet(b, part);
  }

  // A cap on the ridge.
  b.use(0x8e8e8e);
  spar(b, north, south, 0.09, 4);
}

export const collegeTheatre: Civic = {
  id: "college-theatre",
  name: "Brierley Theatre, Wellington College",
  osm: 640750418,
  site: [1749234.8, 5426000.5, 23.5],
  create,
};

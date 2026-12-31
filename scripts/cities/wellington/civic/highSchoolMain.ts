import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  cleared,
  concreteBlock,
  CONCRETE,
  drum,
  linkway,
  yard,
} from "./highSchoolParts";
import { around, bar, ends, patch } from "./officeFronts";
import type { Civic } from "./types";

// The main block of Wellington High School: five storeys of concrete columns
// and beams, green fins down the top one, and three stair drums. With it goes
// the bridge from its east side to the library, up on the hill.
//
// Set out off the council's textured model of 2022. The west side with its
// door is off Ballofstring's photo of 2015 on Wikimedia Commons, and the
// joints off an old one there of the corner under the fins.
//
// Guessed: the bridge's windows and the landings between the two east drums,
// which trees hide, and what order the panels go in on the east side.

const SITE = [1748582.2, 5426343.4, 38.1] as const;

/** The top floor of the link and the bridge, level with the hill behind. */
const FLOOR = 38.45;

const frame = yard(SITE);
const { block, deck, level, side } = frame;

function build(b: ModelBuilder) {
  concreteBlock(b, frame, {
    middle: [2.65, 6.2],
    half: 13.7,
    eaves: 43.25,
    foot: 25.7,
    recess: 0.9,
    columns: [-12.45, -4.15, 4.15, 12.45],
    storeys: [
      [39.8, 42.8],
      [36.45, 38.85],
      [33.3, 35.7],
      [30, 32.45],
      [25.75, 29.2],
    ],
    beams: [
      [35.65, 36.5],
      [32.4, 33.35],
      [29.15, 30.05],
    ],
    finned: true,
    fascia: 41.8,
    base: 25.8,
    heads: 38.82,
    lantern: { half: 4.65, low: 48.5, high: 51.35, tip: 53.1 },
    seed: 1100,
  });

  // Roof lights, two to a side but where the lantern's shadow falls.
  const eaves = level(43.25);
  const slope = (48.5 - 43.25) / (13.7 - 4.65);

  for (const [u, v] of [
    [12.45, 0.4],
    [12.45, 8.8],
    [8.5, -3.6],
    [5.5, 15.8],
    [-2.75, 15.8],
    [-6.9, 11.7],
  ]) {
    const reach = Math.max(Math.abs(u - 2.65), Math.abs(v - 6.2));
    const y = eaves + (13.7 - reach) * slope;
    b.use(0x8c8c8c);
    block(b, around(u, 0.62), around(v, 0.62), [y - 0.5, y + 0.42]);
    b.use(0x3a3a3a);
    deck(b, around(u, 0.45), around(v, 0.45), y + 0.44);
  }

  drum(b, frame, {
    from: [-4.5, -6.4],
    way: [0, -1],
    long: 7,
    wide: 3.3,
    tops: [44.6, 40.3],
    foot: 25.7,
  });
  drum(b, frame, {
    from: [5.65, 22.65],
    way: [1, 0],
    long: 5,
    wide: 3.1,
    tops: [43.4, 40.8],
    foot: 25.7,
  });
  drum(b, frame, {
    from: [3, 24.15],
    way: [-1, 0],
    long: 5.1,
    wide: 3.25,
    tops: [43.4, 40.8],
    foot: 25.7,
  });

  door(b);
  landings(b);
  bridge(b);
}

/** The way in from the yard on the west, under the second bay's beam. */
function door(b: ModelBuilder) {
  const wall = side(b, [16.35, -7.5], [-10.95, -7.5]);
  const [foot, high] = [level(25.7) - 0.2, level(28.6)];
  const span = [10.2, 12.1] as const;

  b.use(0x4e4e4e);
  bar(wall, span, [foot, high], -1.42, -1.6);
  b.use(0x3a3a3a, 0x9a9a9a);
  patch(wall, [span[0] + 0.12, span[1] - 0.12], [foot, high - 0.55], -1.4);
  b.use(0x4e4e4e);
  patch(wall, around(11.15, 0.07), [foot, high - 0.55], -1.38);
  b.use(0x8c8c8c);
  patch(wall, [span[0] + 0.12, span[1] - 0.12], [foot, foot + 0.55], -1.39);
}

/** The floors between the two east drums, open to the north and south. */
function landings(b: ModelBuilder) {
  b.use(CONCRETE);

  for (const floor of [29.6, 32.9, 36.1])
    block(b, [2.95, 5.7], [18.6, 25.8], [level(floor - 0.35), level(floor)]);

  block(b, [2.95, 5.7], [18.6, 25.85], [level(41), level(41.43)]);

  // The edges of the floors, up to a rail's height.
  const east = side(b, [2.95, 25.75], [5.7, 25.75]);

  for (const floor of [29.6, 32.9, 36.1])
    bar(east, [0, 2.75], [level(floor), level(floor + 1)], 0, -0.16);
}

function bridge(b: ModelBuilder) {
  const [south, north] = [2.95, 5.85];
  const [near, far] = [25.8, 37.1];

  linkway(b, frame, {
    u: [south, north],
    v: [near, far],
    floor: FLOOR,
    roof: 41.23,
    sides: [0, 2],
  });

  // Two shallow boxes stand out of its north side.
  const wall = side(b, [north, far], [north, near]);
  const [low, high] = [level(FLOOR), level(41.23)];

  for (const v of [32.3, 28.1]) {
    const span = around(far - v, 1.15);
    const y = [low - 0.1, high + 0.1] as const;
    b.use(0x969696);
    bar(wall, span, y, 0.62, 0);
    ends(wall, span, y, 0.62, 0);
    b.use(0x343434, 0x383838);

    patch(
      wall,
      [span[0] + 0.15, span[1] - 0.15],
      [low + 0.95, high - 0.3],
      0.64
    );
  }
}

export const highSchoolMain: Civic = {
  id: "high-school-main",
  name: "Wellington High School, Main Block",
  osm: 221801372,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [
    cleared(frame, [-12.2, 17.6], [-8.8, 21.2]),
    cleared(frame, [-7.4, -1.6], [-14.6, -7]),
    cleared(frame, [-3.4, 11.8], [19, 26.8]),
    cleared(frame, [2, 7.4], [25, 37.5]),
  ],
  create: () => {
    const b = new ModelBuilder();
    build(b);

    return { solid: b.build() };
  },
};

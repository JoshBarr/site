import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { laps, round } from "./abelSmithParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts, shopWindow } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod, tiled } from "./shopParts";
import { slab } from "./southCubaParts";
import type { Civic } from "./types";
import { flank, level, porchLamp, step } from "./webbCubaParts";

// 282 Cuba Street: a cottage from the 1870s with a steep iron roof, and the
// plain plastered shop that was built over its front garden in about 1920. The
// cottage's gable and its spike still show over the top of the shop.
//
// The council's block is behind it, without the shop's front wall, so its door
// can be set back. It's off Tom Ackroyd's photo on Wikimedia Commons (2023) and
// Heritage New Zealand's account of it and photos (1990 to 2018), and the back
// is off the council's aerial photos (2022).
//
// Guessed: how far back the door is.

const PLASTER = 0x9c9c9c;
const BOARDS = 0xa0a0a0;
const DARK = 0x404040;

const LINE: Place[] = [
  [8.89, 6.92],
  [10.92, 2.02],
];

/** The cottage's gable, over the shop's flat roof. */
const GABLE: Place[] = [
  [3.4, 4.2],
  [5.44, -0.44],
];

const TOP = 5.12;
const LINTEL = 2.95;

/** Between the two piers: the way in, and then the glass. */
const OPEN: Span = [0.5, 4.93];
const TURN = 2.1;
const DEEP = -1;

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  b.use(PLASTER);
  patch(wall, [0, length], [LINTEL, 4.5], 0);
  patch(wall, [0, OPEN[0]], [-1.6, LINTEL], 0);
  patch(wall, [OPEN[1], length], [-1.6, LINTEL], 0);
  ends(wall, [0, length], [-1.6, TOP], 0, -0.5);
  slab(wall, [0, length], [4.5, TOP + 0.02], [-0.22, 0]);
  b.use(0xb0b0b0);
  wall.block([OPEN[0], OPEN[1]], [LINTEL - 0.02, LINTEL + 0.04], 0.05);
  b.use(PLASTER);
  level(wall, OPEN, LINTEL, [-0.14, 0], -1);
  flank(wall, OPEN[0], [-1.6, LINTEL], [DEEP, 0], 1);
  flank(wall, OPEN[1], [-1.6, LINTEL], [-0.14, 0], -1);

  // The window is three sheets of glass over dark red tiles.
  shopWindow(
    wall,
    glass,
    { u: [TURN, OPEN[1]], y: [0.14, LINTEL] },
    { v: -0.08, frame: DARK, across: 3, show: "goods", glow: 0x90, seed: 282 }
  );
  b.use(DARK);
  wall.block([TURN, OPEN[1]], [0.02, 0.14], 0.02, -0.12);
  tiled(wall, [TURN, OPEN[1]], [-1.5, 0.02], -0.03, {
    paint: 0x4e4e4e,
    joint: 0x666666,
    size: [0.24, 0.12],
  });

  // The way in, with the shop's window down one side of it.
  b.use(DARK, 0x303030);
  flank(wall, TURN, [-1.6, LINTEL], [DEEP, -0.05], -1);
  b.use(DARK);
  patch(wall, [OPEN[0], TURN], [-1.6, LINTEL], DEEP);
  sashes(
    wall,
    glass,
    { u: [1.05, 1.92], y: [2, 2.75] },
    { v: DEEP + 0.07, paint: DARK, meet: 0, lit: 1, frame: 0.05 }
  );
  sashes(
    wall,
    glass,
    { u: [1.05, 1.92], y: [-0.35, 1.75] },
    { v: DEEP + 0.07, paint: DARK, meet: 0.82, across: 2, lit: 1, frame: 0.11 }
  );
  b.use(0xb8b8b8);
  wall.letters("282", [1.48, 2.3, DEEP + 0.12], 0.2, {
    flat: true,
    depth: 0.01,
  });
  b.use(0x606060);
  step(wall, [OPEN[0], TURN], -0.5, [DEEP, 0.02]);
  b.use(0x6a6a6a);
  level(wall, [OPEN[0], TURN], LINTEL, [DEEP, 0], -1);
  porchLamp(wall, 1.4, LINTEL, -0.45);

  // Four frames for posters up each pier.
  for (const middle of [0.24, length - 0.2])
    for (let i = 0; i < 4; i++) {
      const y: Span = [-0.18 + i * 0.58, 0.36 + i * 0.58];
      b.use(0x545454);
      wall.block(around(middle, 0.18), y, 0.04);
      b.use(i % 2 ? 0x8c8c8c : 0xa4a4a4);
      patch(wall, around(middle, 0.14), [y[0] + 0.04, y[1] - 0.04], 0.05);
    }

  b.use(0x4a4a4a);
  rod(wall, [3.12, TOP - 0.1, -0.12], [3.12, 6.3, -0.12], 0.025);
}

/** Boards under the cottage's roof, with a bargeboard down each side. */
function gable(wall: Elevation) {
  const { b, length } = wall;
  const middle = length / 2;
  const [foot, peak] = [4.6, 7.95];
  const pitch = 1.17;
  const half = (y: number) => Math.max((peak - y) / pitch, 0.02);
  b.use(BOARDS);
  sheet(
    wall,
    [
      [middle - half(foot), foot],
      [middle + half(foot), foot],
      [middle, peak],
    ],
    0
  );
  laps(
    wall,
    (y) => around(middle, Math.max(half(y) - 0.14, 0.03)),
    [foot, peak - 0.2],
    0x828282,
    { every: 0.2 }
  );

  const reach = half(4.4);
  b.use(0xb4b4b4);
  wall.band(
    [
      [middle - reach, 4.4 - 0.1],
      [middle, peak - 0.1],
      [middle + reach, 4.4 - 0.1],
    ],
    0.2,
    0.24,
    -0.06
  );

  // Its spike, and the drop that hangs from the same place.
  round(
    wall,
    [middle, 0.16],
    [
      [peak - 0.55, 0.01],
      [peak - 0.45, 0.05],
      [peak - 0.1, 0.045],
      [peak + 0.2, 0.045],
      [peak + 0.28, 0.08],
      [peak + 0.38, 0.03],
      [peak + 0.72, 0.012],
    ],
    6
  );
}

function rear(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const hole: Opening = { u: [0.65, 1.65], y: [1.2, 2.75] };
  sashes(wall, glass, hole, {
    v: 0.08,
    paint: 0xa8a8a8,
    meet: 0.5,
    grid: [3, 6],
    frame: 0.06,
  });
  b.use(0xb0b0b0);
  wall.surround(hole, 0.1, 0.11);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, 0.04);
  const [over] = fronts(b, GABLE, 0.1);

  shop(wall, glass);
  gable(over);

  const [back] = fronts(
    b,
    [
      [-5.58, -5.4],
      [-6.72, -2.8],
    ],
    0.05
  );

  rear(back, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba282: Civic = {
  id: "cuba-282",
  name: "282 Cuba Street",
  osm: 1082263019,
  site: [1748461.9, 5426720.7, 20.5],
  gone: [{ outline: footway(LINE, 0.3), high: 5 }],
  create,
};

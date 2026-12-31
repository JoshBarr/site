import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { clearOf, returned } from "./courtenayParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { PROUD, shopWindow } from "./ghuzneeParts";
import { sashed } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { boarded } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps } from "./upperCubaParts";
import type { Civic } from "./types";

// Rainbow Fish Supply, a fish and chip shop at 249 Riddiford Street: a narrow
// front of white boards over the shop.
//
// The council's block is behind it, with the verandah it shares with the
// corner shop. The shop's off The Spinoff's photo (2026), its frame dark for
// the blue in that, and the upper floor's off the council's aerial photos
// (2022).
//
// Guessed: the boards themselves, and what's along the verandah's edge.

const NORTH: Place = [-10, -0.8];
const SOUTH: Place = [-9, 3.6];

/** The council's verandah: its outer edge, and that edge's foot and top. */
const EDGE: readonly Place[] = [
  [-13.4, 0.35],
  [-11.5, 9.7],
];

const WHITE = 0xc0c0c0;
const TRIM = 0xc8c8c8;
const BLUE = 0x646464;
const GROUND = -0.42;
const SPLIT = 2.7;

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const door: Opening = { u: [0.4, 1.25], y: [GROUND + 0.06, 1.66] };
  const window: Opening = { u: [1.85, 4.12], y: [0.5, 1.82] };

  const over: Opening[] = [
    { u: [0.4, 1.7], y: [1.98, 2.42] },
    { u: [1.85, 2.75], y: [1.98, 2.42] },
    { u: [2.83, 3.4], y: [1.98, 2.42] },
    { u: [3.48, 4.12], y: [1.98, 2.42] },
  ];

  b.use(BLUE);
  wall.skin([0, length], [-1, SPLIT], 0, [door, window, ...over], -0.2);
  over.forEach((hole, i) =>
    sashed(wall, glass, hole, {
      v: -0.12,
      paint: BLUE,
      meet: 0,
      frame: 0.03,
      lit: 1,
      seed: 249 + i,
    })
  );
  shopWindow(wall, glass, window, {
    v: -0.12,
    frame: BLUE,
    across: 1,
    show: "nothing",
    glow: 0x90,
    seed: 249,
  });

  // A white door with glass in its top half, and a white board beside it.
  b.use(TRIM);
  patch(wall, door.u, door.y, -0.14);
  patch(wall, [1.36, 1.72], [GROUND + 0.1, 1.66], 0.012);
  wall.glaze(
    glass,
    { u: [0.52, 1.13], y: [0.7, 1.5] },
    { v: -0.08, across: 1, lit: 1, glow: 0x90 }
  );
  b.use(0x3a3a3a);
  patch(wall, around(1.17, 0.025), around(0.55, 0.07), -0.12);

  // The roughcast under the window, a shade lighter than its sill.
  b.use(0x707070);
  patch(wall, [1.85, 4.12], [-1, 0.32], 0.012);
  b.use(BLUE);
  bar(wall, [1.76, 4.2], [0.36, 0.48], 0.05);
  wall.block([4.2, length], [-1, SPLIT], 0.08);

  const paint = { weight: 0.15, depth: 0, flat: true };
  b.use(0x484848);
  wall.letters("249", [0.82, 1.75, 0.02], 0.13, paint);
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  boarded(wall, glass, [0, length], [SPLIT, 6.72], {
    holes: [
      { u: [1.62, 2.56], y: [4.62, 6.4] },
      { u: [2.7, 3.64], y: [4.62, 6.4] },
    ],
    paint: WHITE,
    frame: 0x8a8a8a,
    trim: TRIM,
    every: 0.22,
    wide: 0.07,
    seed: 41,
  });
  b.use(TRIM);

  for (const u of [
    [0, 0.12],
    [length - 0.12, length],
  ] satisfies Span[])
    wall.block(u, [SPLIT, 6.6], 0.03);

  // The string at the verandah's roof, and the board under the gutter.
  bar(wall, [0, length], [4.24, 4.4], 0.1);
  wall.block([-0.06, length + 0.02], [6.56, 6.86], 0.14, -PROUD);
  returned(wall, [-1, 6.7]);
}

function verandah(b: ModelBuilder) {
  const edge = new Elevation(b, EDGE[0], EDGE[1]);
  const span: Span = [0, 4.75];
  b.use(0x5a5a5a);
  edge.block(span, [2.62, 3.4], 0.07);
  b.use(TRIM);

  for (const y of [
    [2.62, 2.7],
    [3.32, 3.42],
  ] satisfies Span[])
    edge.block([-0.02, 4.77], y, 0.1);

  lamps(edge, [0.6, 4.4], 2.62, -1.6, 2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = clearOf(b, NORTH, SOUTH, PROUD);
  shop(wall, glass);
  upstairs(wall, glass);
  verandah(b);

  return { solid: b.build(), glass: glass.build() };
}

export const rainbowFish: Civic = {
  id: "rainbow-fish",
  name: "Rainbow Fish Supply, 249 Riddiford Street",
  osm: 553204004,
  site: [1749053.4, 5424619.5, 28.1],
  create,
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { iron } from "./shopParts";
import { slab } from "./southCubaParts";
import { lamps, posts, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Ellmers at 239 to 241 Cuba Street, which has sold mowers and power tools here
// since 1969: a low yellow front with a panel for its name in the parapet and
// gaps each side of that to see the sky through.
//
// The council's block is behind it, less the slab that was its front, with its
// iron roofs. The front is off drivers' photos on KartaView (2019) and what
// shows of it beside a flat for sale in 2025; its sizes are from the council's
// aerial photos (2022).
//
// Guessed: which of the three bays has the door, as cars hide them all, and
// what's in the windows.

const PAINT = 0x9a9a9a;
const EDGE = 0xa6a6a6;
const SIGN = 0xb8b8b8;
const ROOF = 0x7c7c7c;
const FRAME = 0x464646;

const LINE: Place[] = [
  [-9.6, -11],
  [-13.6, -2.2],
];

const LONG = 9.67;
const SILL = 6.42;
const RAIL: Span = [6.94, 7.14];
const DEEP: Span = [-0.3, 0];

/** The two pierced parts of the parapet, and the piers beside its middle. */
const OPEN: readonly Span[] = [
  [0.42, 2.72],
  [6.95, 9.25],
];

const foot = (u: number) => 0.82 + u * 0.01;

function parapet(wall: Elevation) {
  const { b } = wall;
  b.use(PAINT);
  slab(wall, [0, LONG], [4.3, SILL], DEEP);

  for (const [l, r] of OPEN) {
    slab(wall, [l, r], RAIL, DEEP);
    const n = 5;

    // The uprights between the gaps.
    for (let i = 1; i < n; i++)
      slab(wall, around(l + ((r - l) * i) / n, 0.07), [SILL, RAIL[0]], DEEP);
  }

  for (const u of [
    [0, 0.42],
    [9.25, LONG],
  ] satisfies Span[])
    slab(wall, u, [SILL, 7.2], [-0.32, 0.03]);

  slab(wall, [3.1, 6.57], [SILL, 7.1], DEEP);

  for (const u of [
    [2.72, 3.1],
    [6.57, 6.95],
  ] satisfies Span[])
    slab(wall, u, [4.5, 7.36], [-0.34, 0.09]);

  // The panel for a name.
  b.use(0x5a5a5a);
  wall.block([3.3, 6.37], [5.72, 6.86], 0.05);
  b.use(SIGN);
  wall.block([3.36, 6.31], [5.78, 6.8], 0.07);

  // Two lamps on arms, turned back to the panel.
  b.use(FRAME);

  for (const u of [3.9, 5.77]) {
    wall.block(around(u, 0.02), [5.6, 5.64], 0.62, 0);
    wall.block(around(u, 0.12), [5.54, 5.7], 0.72, 0.58);
  }
}

function verandah(wall: Elevation) {
  const { b } = wall;
  const reach = 2.5;

  const line: Span[] = [
    [0, 4.5],
    [reach, 3.98],
  ];

  iron(wall, [0.02, LONG - 0.02], line, {
    paint: ROOF,
    rib: 0x8e8e8e,
    under: 0x5c5c5c,
    every: 0.3,
  });
  b.use(0x6a6a6a);
  wall.block([0.02, LONG - 0.02], [3.8, 3.96], reach + 0.02, reach - 0.08);
  wall.block([0.02, LONG - 0.02], [3.94, 4.02], reach + 0.1, reach + 0.02);

  for (const [u, side] of [
    [0.02, -1],
    [LONG - 0.02, 1],
  ])
    wall.face(
      [
        [u, 4.5, 0],
        [u, 3.98, reach],
        [u, 3.82, reach],
        [u, 4.2, 0],
      ],
      [side, 0, 0]
    );

  b.use(0x5c5c5c);
  posts(wall, [0.15, 3.25, 6.4, LONG - 0.15], reach - 0.03, foot, 3.84, 0.045);
}

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [0.55, 2.95], across: 2, over: 2, show: "goods" },
      { u: [3.55, 6.1], door: true, across: 3, over: 1 },
      { u: [6.7, 9.12], across: 2, over: 2, show: "goods" },
    ],
    {
      foot,
      top: 3.62,
      line: 2.98,
      up: 4.32,
      tone: PAINT,
      frame: FRAME,
      riser: 0.4,
      seed: 239,
    }
  );

  // A board over the middle bay's door.
  b.use(FRAME);
  wall.block([3.55, 6.1], [3.02, 3.62], -0.08, -0.2);
  b.use(EDGE);

  for (const u of [
    [0.02, 0.5],
    [3, 3.5],
    [6.15, 6.65],
    [9.17, LONG - 0.02],
  ] satisfies Span[])
    wall.block(u, [0.4, 1.3], 0.03);
  lamps(wall, [0.4, LONG - 0.4], 4, 0.9, 2.9);
}

export const ellmers: Civic = {
  id: "ellmers",
  name: "Ellmers, 239 to 241 Cuba Street",
  osm: 254754240,
  site: [1748579, 5426886.6, 14.7],
  joined: true,
  // The council's front, as one slab, and its verandah.
  gone: [
    {
      outline: footway(
        [
          [-9.18, -10.96],
          [-13.26, -2],
        ],
        3.6
      ),
      high: 7.4,
    },
  ],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [wall] = fronts(b, LINE, 0.12);
    parapet(wall);
    verandah(wall);
    shop(wall, glass);
    returns(wall, PAINT, [0, 4.4]);

    return { solid: b.build(), glass: glass.build() };
  },
};

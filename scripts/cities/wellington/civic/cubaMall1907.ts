import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, scroll, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { bars, footway, fronts, shopWindow } from "./ghuzneeParts";
import { around, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The commercial building of 1907 behind the Gear Meat Company's corner. Its
// address is in Ghuznee Street, but its front is on Cuba Mall: dark brick with
// cream dressings, and balconies on great scrolled brackets at both sides.
//
// The council's block is behind it, with its roof and its long blank sides.
// The front is off the council's aerial photos (2022), and the edge of three
// of Bahnfrend's street photos of January 2013, on Wikimedia Commons.
//
// Guessed: the shops, and how the sashes are divided. Trees hide the middle of
// the front from the street in every photo.

const BRICK = 0x585858;
const DEEP = 0x4c4c4c;
const CREAM = 0xb0b0b0;
const PAINT = 0x949494;
const SASH = 0x585858;
const IRON = 0x444444;

const LINE: Place[] = [
  [11.12, 9.65],
  [15.32, 0.27],
];

const LENGTH = 10.28;
const MIDDLE = 5.2;
const PIERS = [0.42, 2.92, 7.48, 9.86];
const SIDES = [-1, 1];

/** Each upper floor's windows, from the top, and the foot of the side ones. */
const FLOORS = [
  { sill: 14.55, head: 16.82, door: 13.95 },
  { sill: 10.45, head: 13.02, door: 9.6 },
  { sill: 6.3, head: 8.72, door: 5.86 },
];

const BASE = 5.75;
const LINTEL = 16.9;
const TOP = 19.2;

const middles = [-1.5, 0, 1.5].map((off) => around(MIDDLE + off, 0.58));
const sides = SIDES.map((side) => around(MIDDLE + side * 3.48, 0.64));

function storeys(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = FLOORS.flatMap(({ sill, head, door }) => [
    ...middles.map((u): Opening => ({ u, y: [sill, head] })),
    ...sides.map((u): Opening => ({ u, y: [door, head] })),
  ]);

  b.use(BRICK);
  wall.skin([0, LENGTH], [BASE, LINTEL], 0, holes, -0.24);

  for (const [i, hole] of holes.entries())
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: SASH,
      meet: i % 5 < 3 ? 0.62 : 0.7,
      across: i % 5 < 3 ? 1 : 2,
      frame: 0.06,
      lit: 0.4,
      seed: 3 + i,
    });

  for (const [i, { sill, head }] of FLOORS.entries()) {
    // Posts between the middle lights, pale at their heads.
    for (const off of [-0.75, 0.75]) {
      b.use(i ? BRICK : CREAM);
      wall.block(around(MIDDLE + off, 0.13), [sill, head], 0.06, 0, "upright");
      b.use(CREAM);
      wall.block(around(MIDDLE + off, 0.17), [head - 0.3, head], 0.12);
      wall.block(around(MIDDLE + off, 0.17), [sill, sill + 0.2], 0.1);
    }

    b.use(CREAM);
    const wide = around(MIDDLE, 2.12);
    wall.moulding(wide, [
      [0, sill - 0.26],
      [0.08, sill - 0.24],
      [0.2, sill - 0.12],
      [0.2, sill],
      [0, sill + 0.03],
    ]);

    if (i) wall.block(wide, [head, head + 0.24], 0.07);

    for (const u of sides)
      wall.block(
        [u[0] - 0.1, u[1] + 0.1],
        [head, head + (i ? 0.24 : 0.08)],
        0.07
      );
  }
}

/** The four piers: narrow ones side by side, with a block on top of each. */
function piers(wall: Elevation) {
  const { b } = wall;

  for (const at of PIERS) {
    b.use(DEEP);
    wall.block(around(at, 0.3), [BASE, 16.6], 0.12, 0, "upright");
    b.use(CREAM);
    wall.block(around(at, 0.1), [BASE + 0.5, 16.3], 0.19, 0.1, "upright");

    for (const { head } of FLOORS)
      wall.block(around(at, 0.33), [head - 0.36, head - 0.06], 0.2);
    wall.block(around(at, 0.33), [BASE, BASE + 0.5], 0.2);
    wall.moulding(around(at, 0.36), [
      [0, 16.62],
      [0.2, 16.66],
      [0.3, 16.86],
      [0.3, 17.6],
      [0.42, 17.68],
      [0.42, 17.86],
      [0, 18.04],
    ]);
  }
}

/** A deep cream floor on two scrolls, with a thin iron rail round it. */
function balcony(wall: Elevation, [l, r]: Span, floor: number) {
  const { b } = wall;
  const out = 1;
  b.use(CREAM);
  wall.moulding(
    [l, r],
    [
      [0, floor - 0.46],
      [out - 0.14, floor - 0.44],
      [out - 0.1, floor - 0.3],
      [out, floor - 0.24],
      [out, floor - 0.04],
      [out - 0.04, floor],
      [0, floor],
    ]
  );

  for (const at of [l + 0.3, r - 0.3])
    scroll(wall, at, [floor - 1.7, floor - 0.44], 0.17, out - 0.24);
  b.use(IRON);
  const rail: Span = [floor + 0.06, floor + 0.98];
  bars(wall, [l + 0.05, r - 0.05], rail, out - 0.06, {
    every: 0.24,
    wide: 0.022,
    rail: 0.035,
  });

  for (const side of [
    new Elevation(b, wall.place(l + 0.05, 0), wall.place(l + 0.05, out - 0.06)),
    new Elevation(b, wall.place(r - 0.05, out - 0.06), wall.place(r - 0.05, 0)),
  ])
    bars(side, [0, side.length], rail, 0, {
      every: 0.24,
      wide: 0.022,
      rail: 0.035,
    });
}

function crown(wall: Elevation) {
  const { b } = wall;
  b.use(CREAM);
  wall.moulding(
    [0, LENGTH],
    [
      [0, LINTEL],
      [0.14, LINTEL + 0.02],
      [0.22, LINTEL + 0.14],
      [0.22, LINTEL + 0.24],
      [0, LINTEL + 0.32],
    ]
  );
  b.use(PAINT);
  wall.block([0, LENGTH], [LINTEL, TOP], 0, -0.6);
  b.use(CREAM);
  wall.block([-0.02, LENGTH + 0.02], [TOP - 0.02, TOP + 0.08], 0.05, -0.64);

  // The ledge over the shops.
  wall.moulding(
    [0, LENGTH],
    [
      [0, 5.14],
      [0.12, 5.18],
      [0.18, 5.34],
      [0.34, 5.44],
      [0.36, 5.64],
      [0, 5.78],
    ]
  );
}

/** The long cream side, over the lower shops next door. */
function side(b: ModelBuilder) {
  const wall = new Elevation(b, [15.44, -0.02], [-5.2, -9.3]);
  const v = 0.04;
  b.use(BRICK);

  // The front's brick, toothed into it.
  for (let i = 0; i < 24; i++)
    patch(
      wall,
      [-0.02, i % 2 ? 0.26 : 0.46],
      [8.2 + i * 0.42, 8.6 + i * 0.42],
      v
    );

  // An empty frame for a sign.
  b.use(DEEP);
  const [l, r]: Span = [1.05, 6.95];

  for (const y of [14.2, 17.24]) wall.block([l, r], [y, y + 0.08], 0.09);

  for (const u of [l, r - 0.08])
    wall.block([u, u + 0.08], [14.2, 17.3], 0.09, 0, "upright");
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const windows: Opening[] = [
    { u: [0.45, 2.7], y: [-0.2, 2.35] },
    { u: [4.05, 5.6], y: [-0.25, 2.35] },
    { u: [6.7, 7.6], y: [-0.3, 2.35] },
    { u: [8.65, 9.85], y: [-0.3, 2.35] },
  ];

  const doors: Opening[] = [
    { u: [2.8, 3.8], y: [-0.62, 2.35] },
    { u: [5.75, 6.55], y: [-0.7, 2.35] },
    { u: [7.7, 8.55], y: [-0.75, 2.35] },
  ];

  b.use(0x6a6a6a);
  wall.skin([0, LENGTH], [-1.5, 5.2], 0, [...windows, ...doors], -0.24);

  for (const [i, hole] of windows.entries())
    shopWindow(wall, glass, hole, { seed: 131 + i });

  for (const [i, hole] of doors.entries())
    shopWindow(wall, glass, hole, {
      show: "nothing",
      seed: 141 + i,
      across: 1,
      thick: 0.08,
      v: -0.19,
      glow: i === 1 ? 0x30 : 0x68,
    });

  verandah(wall, [0.1, LENGTH - 0.02], {
    out: 2.25,
    edge: [2.88, 3.42],
    soffit: 2.98,
    board: 0x5c5c5c,
    top: 0x6c6c6c,
    under: 0x9a9a9a,
    rods: PIERS.map((at) => [at, 4.9] as const),
    lamps: [1.8, 5, 8.2],
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  storeys(wall, glass);
  piers(wall);
  crown(wall);

  for (const { door } of FLOORS.slice(0, 2))
    for (const u of [
      [PIERS[0] - 0.3, PIERS[1] + 0.3],
      [PIERS[2] - 0.3, PIERS[3] + 0.3],
    ] satisfies Span[])
      balcony(wall, u, door);
  side(b);
  street(wall, glass);
  b.use(DEEP);
  ends(wall, [0, LENGTH], [-1.5, LINTEL], 0, -0.3);

  return { solid: b.build(), glass: glass.build() };
}

export const cubaMall1907: Civic = {
  id: "cuba-mall-1907",
  name: "Commercial Building of 1907, Cuba Mall",
  osm: 666620734,
  site: [1748669.8, 5427194.6, 9.9],
  // The council's verandah.
  gone: [{ outline: footway(LINE, 2.8), high: 5 }],
  create,
};

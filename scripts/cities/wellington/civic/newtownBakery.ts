import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sashes, scroll } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { fronts, strut } from "./ghuzneeParts";
import { around, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { flat, overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { lamps, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Newtown Bakery's building, 2 Constable Street: the tall white front next to
// the one on the corner, with urns along its parapet, a deep cornice on
// scrolled brackets, and its windows in pairs.
//
// The council's block is behind it. The front's off Alixun's photos of April
// 2025 on Panoramax and those from when 173 Riddiford Street was let (2024),
// which show it from the park, and its sizes off the council's aerial photos
// (2022). It stands further out than the council's, as those show.
//
// Guessed: how the shopfronts are split up under the verandah. The shops'
// pictures and prices are left out.

const WHITE = 0x949494;
const EDGE = 0xa6a6a6;
const RED = 0x4e4e4e;
const DARK = 0x444444;
const SASH = 0x4a4a4a;

/** The end that faces up Constable Street, painted black. */
const BLACK = 0x444444;

const SHOP = 0xa8a8a8;

const LINE: Place[] = [
  [7, -5.9],
  [-6.7, -3],
];

/** How far it stands out from the council's block, which has its eaves here. */
const OUT = 0.55;
const LENGTH = 14;

const TOP = 10.85;
const CORNICE: Span = [8.86, 9.3];
const STRING = 6.86;
const MIDDLES: Span = [7.76, 8.06];
const VERANDAH: Span = [3.12, 3.62];

const PIERS = [0.36, 6.1, 10.1, 13.55];
const HALF = 0.34;

const COLUMNS: Span[] = [
  [1.9, 2.8],
  [3.35, 4.25],
  [6.95, 7.75],
  [8.35, 9.15],
  [11.15, 12.45],
];

const UPPER: Span = [7.14, 8.62];
const LOWER: Span = [4.38, 5.84];

const foot = (u: number) => -0.75 - u * 0.022;

/** What's left of the wall between the windows, along it. */
const between = COLUMNS.map(([l], i): Span => [
  i ? COLUMNS[i - 1][1] : 0,
  l,
]).concat([[COLUMNS[COLUMNS.length - 1][1], LENGTH]]);

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = [UPPER, LOWER].flatMap((y) =>
    COLUMNS.map((u): Opening => ({ u, y }))
  );

  b.use(WHITE);
  wall.skin([0, LENGTH], [3.3, TOP - 0.1], 0, holes, -0.34);

  for (const [i, hole] of holes.entries())
    sashes(wall, glass, hole, {
      v: -0.28,
      paint: SASH,
      meet: 0.5,
      across: i % 5 === 4 ? 2 : 1,
      seed: 565 + i,
    });
}

function mouldings(wall: Elevation) {
  const { b } = wall;
  b.use(EDGE);

  for (const [l, r] of between) {
    // Two courses, one over the other, that stop at each window.
    wall.moulding(
      [l, r],
      [
        [0, MIDDLES[0]],
        [0.07, MIDDLES[0] + 0.02],
        [0.07, MIDDLES[0] + 0.13],
        [0.14, MIDDLES[0] + 0.18],
        [0.14, MIDDLES[1] - 0.03],
        [0, MIDDLES[1]],
      ]
    );
    wall.moulding(
      [l, r],
      [
        [0, 4.98],
        [0.1, 5.04],
        [0.1, 5.12],
        [0, 5.16],
      ]
    );
  }

  // Little consoles down each side of the lower windows.
  for (const [l, r] of COLUMNS)
    for (const u of [l - 0.13, r + 0.13])
      scroll(wall, u, [4.42, 4.99], 0.09, 0.14);

  wall.moulding(
    [0, LENGTH],
    [
      [0, STRING - 0.26],
      [0.08, STRING - 0.24],
      [0.08, STRING - 0.12],
      [0.17, STRING - 0.06],
      [0.17, STRING],
      [0, STRING + 0.05],
    ]
  );

  for (const at of PIERS) {
    b.use(WHITE);
    wall.block(around(at, HALF), [3.6, CORNICE[0]], 0.12, 0, "upright");
    b.use(EDGE);
    wall.block(around(at, HALF + 0.05), [MIDDLES[0], MIDDLES[1]], 0.24);
    wall.block(around(at, HALF + 0.04), [STRING - 0.24, STRING], 0.24);
    scroll(wall, at, [CORNICE[0] - 0.5, CORNICE[0]], 0.17, 0.36, 0.12);
  }

  wall.moulding(
    [-0.12, LENGTH],
    [
      [-0.4, CORNICE[0]],
      [0.14, CORNICE[0]],
      [0.18, CORNICE[0] + 0.12],
      [0.5, CORNICE[0] + 0.2],
      [0.55, CORNICE[1] - 0.04],
      [0.5, CORNICE[1]],
      [-0.4, CORNICE[1] + 0.06],
    ]
  );
}

/** Something round, from [up, radius]s: an urn, or a ventilator. */
const turned = (b: ModelBuilder, [x, y, z]: Vec, rings: readonly Span[]) =>
  b.loft(
    rings.map(([up, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (Math.PI * (i + 0.5)) / 4;

        return [
          x + Math.cos(angle) * radius,
          y + up,
          z + Math.sin(angle) * radius,
        ];
      })
    )
  );

const URN: Span[] = [
  [0, 0.2],
  [0.1, 0.17],
  [0.42, 0.29],
  [0.58, 0.25],
  [0.7, 0.13],
  [0.76, 0.2],
  [0.82, 0.18],
];

const VENTILATOR: Span[] = [
  [-1.4, 0.26],
  [0.3, 0.24],
  [0.34, 0.46],
  [0.62, 0.4],
  [0.66, 0.24],
  [0.98, 0.06],
];

function parapet(wall: Elevation) {
  const { b } = wall;
  crown(
    wall,
    [
      [0, TOP],
      [LENGTH, TOP],
    ],
    TOP - 0.2,
    [0, -0.62],
    { tone: WHITE, cap: EDGE, lip: 0.1 }
  );

  for (const [i, at] of PIERS.entries()) {
    b.use(EDGE);
    wall.block(around(at, 0.24), [CORNICE[1], TOP + 0.03], 0.1, 0, "upright");
    b.use(0x7c7c7c);
    patch(wall, around(at, 0.11), [CORNICE[1] + 0.3, TOP - 0.3], 0.106);

    if (i < 3) {
      b.use(RED);
      turned(b, wall.at([at, TOP + 0.05, -0.2]), URN);
    }
  }
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [0.9, 3.1], across: 2 },
      { u: [3.35, 5.35], across: 1, show: "nothing" },
      { u: [6.6, 7.6], door: true, across: 1 },
      { u: [7.85, 9.7], across: 2, show: "tables" },
      { u: [10.4, 11.4], door: true, across: 1 },
      { u: [11.65, 13.1], across: 1, show: "tables" },
    ],
    {
      foot,
      top: 1.95,
      up: 3.35,
      tone: SHOP,
      frame: 0x8c8c8c,
      riser: 0.45,
      glow: 0x98,
      seed: 565,
    }
  );

  b.use(DARK);
  wall.block([7.1, 13.1], [2.16, 2.84], 0.09);

  const reach = 2.75;
  flat(wall, [-0.1, LENGTH], {
    edge: VERANDAH,
    reach,
    board: DARK,
    roof: 0x8a8a8a,
  });
  lamps(wall, [0.4, LENGTH - 0.4], VERANDAH[0] + 0.1, 1.4, 2.3);
  b.use(0x8a8a8a);

  for (let i = 0; i < 7; i++) {
    const u = 0.9 + (i * (LENGTH - 1.8)) / 6;
    strut(wall, [u, STRING - 0.35, 0], [u, VERANDAH[1], reach - 0.2], 0.022);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, OUT);

  windows(wall, glass);
  mouldings(wall);
  parapet(wall);
  street(wall, glass);

  b.use(BLACK);
  ends(wall, [0, LENGTH], [-1.6, TOP - 0.05], 0, -OUT - 0.05);

  // The big ventilators along the ridge.
  b.use(0xa8a8a8);

  for (const [x, y, z] of [
    [-1.4, 12.2, -1.5],
    [-1.1, 12.8, 2.5],
    [-0.4, 12.9, 6.3],
  ])
    turned(b, [x, y, z], VENTILATOR);

  // The downpipe on the end wall.
  b.use(0xb0b0b0);
  wall.block([-0.16, -0.06], [-1.2, 9.6], -0.35, -0.45);

  return { solid: b.build(), glass: glass.build() };
}

export const newtownBakery: Civic = {
  id: "newtown-bakery",
  name: "Newtown Bakery, 2 Constable Street",
  osm: 553203526,
  site: [1749008.4, 5424877.4, 24.1],
  // The council's verandah.
  gone: [{ outline: overhead(LINE, 0.4), high: 4.6, dark: true }],
  create,
};

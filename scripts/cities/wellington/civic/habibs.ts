import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { canopy, shopFronts, stays } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { cheek } from "./shopParts";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";
import { hangingSign } from "./warehouseParts";

// 144 to 146 Riddiford Street in Newtown: two piers of red brick with a wide
// arched window between them under a tiled ledge, over Habib's Barber.
//
// The council's block is behind it, its gabled roof too. The front's off the
// photos in the listing for the shop next door, Alixun's of April 2025 on
// Panoramax, and Andrew Surgenor's of 2016 on Wikimedia Commons.
//
// Guessed: the shop at the south end, which no photo shows square on.

const BRICK = 0x626262;
const ROUGHCAST = 0xb2b2b2;
const PAINT = 0x868686;
const WHITE = 0xc4c4c4;
const DARK = 0x484848;

const OUT = 13.28;
const LONG: Span = [-4.5, 6.05];
/** The bay between the two piers, and the piers. */

const BAY: Span = [-1.65, 3.15];

const PIERS: readonly Span[] = [
  [LONG[0], BAY[0]],
  [BAY[1], LONG[1]],
];

const REACH = 2.5;
const FASCIA: Span = [2.33, 2.95];
/** How far back the block's own front is. */

const BACK = -0.62;

const ground = () => -0.9;

function piers(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const [i, [l, r]] of PIERS.entries()) {
    const middle = (l + r) / 2 + (i ? -0.08 : 0.08);
    const hole: Opening = { u: around(middle, 0.74), y: [3.95, 6.05] };
    b.use(BRICK);
    wall.skin([l, r], [3.24, 7.52], 0, [hole], -0.26);
    sashes(wall, glass, hole, {
      v: -0.2,
      paint: PAINT,
      meet: 0.68,
      across: 2,
      frame: 0.09,
      glow: 0x78,
      seed: 144 + i * 5,
    });
    b.use(PAINT);
    wall.block(around(middle, 0.88), [3.84, 3.95], 0.08, -0.2);

    // Bricks on end over the window.
    b.use(shade(BRICK, 1.1));
    patch(wall, around(middle, 0.92), [6.05, 6.4], 0.008);
    b.use(shade(BRICK, 0.82));
    wall.row(around(middle, 0.92), [6.05, 6.4], 0.012, 0.12, 0.014);

    // Two stubs over the parapet, and a small ledge and a panel between them.
    const inner: Span = [l + 0.85, r - 0.85];

    for (const u of [
      [l, inner[0]],
      [inner[1], r],
    ] satisfies Span[]) {
      crown(
        wall,
        [
          [u[0], 8.36],
          [u[1], 8.36],
        ],
        7.5,
        [0, BACK],
        { tone: BRICK, cap: shade(BRICK, 0.8), lip: 0.05 }
      );
    }

    crown(
      wall,
      [
        [inner[0], 7.96],
        [inner[1], 7.96],
      ],
      7.5,
      [0, -0.3],
      { tone: BRICK, cap: PAINT, lip: 0 }
    );
    b.use(PAINT);
    wall.moulding(
      [inner[0] - 0.1, inner[1] + 0.1],
      [
        [0, 7.7],
        [0.1, 7.74],
        [0.2, 7.88],
        [0.22, 8],
        [0, 8.03],
      ]
    );
    b.use(ROUGHCAST);
    patch(wall, [inner[0] + 0.02, inner[1] - 0.02], [6.98, 7.44], 0.014);
  }
}

function arch(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const middle = 0.75;
  const hole: Opening = { u: around(middle, 2), y: [3.95, 6.05], rise: 1.96 };
  b.use(ROUGHCAST);
  wall.skin(BAY, [3.24, 7.5], -0.08, [hole], -0.52);
  sashes(wall, glass, hole, {
    v: -0.46,
    paint: PAINT,
    meet: 0.63,
    frame: 0.13,
    lit: 1,
    glow: 0x6c,
    seed: 146,
  });
  b.use(PAINT);

  for (const u of [middle - 0.76, middle + 0.76])
    patch(wall, around(u, 0.06), [4, 5.86], -0.42);
  wall.block([middle - 2.2, middle + 2.2], [3.82, 3.96], 0.1, -0.5);

  // The tiled ledge over it: tiles, the gutter's board and the brackets.
  const span: Span = [BAY[0] - 0.12, BAY[1] + 0.12];
  const [high, low, reach] = [7.06, 6.72, 0.78];

  const line: Span[] = [
    [-0.08, high],
    [reach, low],
  ];

  b.use(0x585858);
  wall.face(
    [
      [span[0], high, -0.08],
      [span[1], high, -0.08],
      [span[1], low, reach],
      [span[0], low, reach],
    ],
    [0, reach, high - low]
  );
  b.use(0x484848);

  for (const t of [0.3, 0.62]) {
    const [y, v] = [high + (low - high) * t, -0.08 + (reach + 0.08) * t];
    wall.block(span, [y - 0.03, y + 0.02], v + 0.05, v - 0.05);
  }

  cheek(wall, span[0], line, 6.6, -1);
  cheek(wall, span[1], line, 6.6, 1);
  b.use(DARK);
  wall.block(span, [6.6, 6.74], reach + 0.03, -0.08);

  for (let i = 0; i < 8; i++) {
    const u = BAY[0] + 0.3 + ((BAY[1] - BAY[0] - 0.6) * i) / 7;
    b.use(DARK);
    wall.block(around(u, 0.07), [6.44, 6.6], reach - 0.16, -0.08);
    b.use(PAINT);
    patch(wall, around(u, 0.07), [6.44, 6.6], reach - 0.155);
  }

  crown(
    wall,
    [
      [BAY[0], 7.5],
      [BAY[1], 7.5],
    ],
    7.06,
    [-0.08, BACK],
    { tone: ROUGHCAST, cap: DARK, lip: 0.04 }
  );
}

/** Stripes on the slant along the barber's stallboard. */
function slants(wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  const n = Math.round((r - l) / 0.15);
  const step = (r - l - 0.2) / n;

  for (let i = 0; i < n; i++) {
    const u = l + 0.2 + step * i;
    wall.b.use([0x505050, 0x7c7c7c, 0x646464][i % 3]);
    wall.face(
      [
        [u, low, v],
        [u + step * 0.45, low, v],
        [u + step * 0.45 - 0.2, high, v],
        [u - 0.2, high, v],
      ],
      [0, 0, 1]
    );
  }
}

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [-4.2, -1.95], across: 1 },
      { u: [-1.7, -0.8], door: true, across: 1 },
      { u: [-0.5, 0.95], across: 1, show: "nothing" },
      { u: [1.12, 2.06], door: true, across: 1 },
      { u: [2.4, 5.36], across: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 1.62,
      up: 2.5,
      tone: 0xb8b8b8,
      frame: 0xb0b0b0,
      riser: 0.62,
      glow: 0x88,
      seed: 146,
      along: LONG,
    }
  );

  slants(wall, [2.4, 5.36], [-0.86, -0.3], 0.01);

  // Broad bands up the pier at the end, and faces' places over the window.
  for (const [i, tone] of [
    0x6a6a6a,
    WHITE,
    0x484848,
    WHITE,
    0x6a6a6a,
  ].entries()) {
    b.use(tone);
    patch(wall, [5.5, 5.92], [-0.8 + i * 0.5, -0.45 + i * 0.5], 0.012);
  }

  // The barber's pole on its bracket.
  for (let i = 0; i < 7; i++) {
    b.use(i % 2 ? 0x585858 : 0xc8c8c8, i % 2 ? 0x202020 : 0x5c5c5c);
    wall.block(around(2.23, 0.1), [0.3 + i * 0.16, 0.46 + i * 0.16], 0.3, 0.1);
  }

  b.use(DARK);
  wall.block(around(2.23, 0.12), [0.22, 0.3], 0.32, 0);
  wall.block(around(2.23, 0.12), [1.42, 1.5], 0.32, 0);
}

function verandah(wall: Elevation) {
  const { b } = wall;
  canopy(wall, LONG, {
    high: 3.05,
    low: 2.89,
    soffit: 2.42,
    reach: REACH,
    roof: 0x8a8a8a,
  });
  signboard(wall, LONG, FASCIA, REACH + 0.05, WHITE);
  signboard(wall, [-0.7, 3.4], [2.36, 2.9], REACH + 0.1, 0x424242);
  stays(wall, [-4.1, -1.6, 0.9, 3.05, 5.4], [3.72, 2.94], REACH - 0.3, {
    lean: -0.7,
  });
  hangingSign(wall, [2.32, 1.84], {
    from: 0.5,
    wide: 1.75,
    tall: 0.42,
    board: 0xb8b8b8,
  });
  lamps(wall, LONG, 2.42, 1.2, 2.4);

  // The band of plaster between the verandah and the brick, and its vents.
  b.use(WHITE);
  wall.skin(LONG, [2.5, 3.24], 0, []);
  wall.block(LONG, [3.2, 3.28], 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shop(front, glass);
  verandah(front);
  piers(front, glass);
  arch(front, glass);

  // The rest of the way back to the block.
  for (const [low, high, tone] of [
    [-1.6, 3.24, WHITE],
    [3.24, 7.52, BRICK],
  ]) {
    b.use(tone);

    for (const [u, way] of [
      [LONG[0], -1],
      [LONG[1], 1],
    ])
      front.face(
        [
          [u, low, BACK],
          [u, low, 0],
          [u, high, 0],
          [u, high, BACK],
        ],
        [way, 0, 0]
      );
  }

  return { solid: b.build(), glass: glass.build() };
}

export const habibs: Civic = {
  id: "habibs",
  name: "144 to 146 Riddiford Street",
  osm: 553203442,
  site: [1748934.1, 5424977, 22.1],
  create,
};

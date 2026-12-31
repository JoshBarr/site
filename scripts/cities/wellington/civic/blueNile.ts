import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { shopWindow } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import {
  canopy,
  plainDoor,
  shopFronts,
  stays,
  without,
} from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { tiled } from "./shopParts";
import { lamps, returns, shade } from "./upperCubaParts";
import type { Civic } from "./types";
import { hangingSign } from "./warehouseParts";

// 142 Riddiford Street in Newtown: a small painted brick shop with two bays
// upstairs, over the French Cancan pastry shop and the door to the flat.
//
// The council's block is behind it, less its bays, which came down to the
// ground, and the verandah it shares with both its neighbours. The front's off
// the photos in its agent's listing, square on, and Alixun's of April 2025 on
// Panoramax.

const BRICK = 0xa8a8a8;
const TRIM = 0x4c4c4c;
const WHITE = 0xc8c8c8;
const BOARD = 0xa6a6a6;

const OUT = 4.3;
const LONG: Span = [-2.92, 4.59];
/** Where the lower strip next to the taller building starts. */

const STRIP = 3.45;
const REACH = 2.5;
const FASCIA: Span = [3.02, 3.64];
const GROUND = -0.35;

/** Half a bay's plan: its width at the wall and at its front, and its depth. */
interface Ring {
  wall: number;
  front: number;
  out: number;
  y: number;
}

/** What goes round a bay's three sides, from one level up to the next. */
function stage(wall: Elevation, middle: number, rings: readonly Ring[]) {
  const corners = ({ wall: wide, front, out, y }: Ring) =>
    [
      [middle - wide, y, 0],
      [middle - front, y, out],
      [middle + front, y, out],
      [middle + wide, y, 0],
    ] as const;

  for (let i = 1; i < rings.length; i++) {
    const [low, high] = [rings[i - 1], rings[i]];
    const [p, q] = [corners(low), corners(high)];
    const rise = high.y - low.y;
    const spread = high.out - low.out;

    for (const [k, way] of [-1, 0, 1].entries())
      wall.face(
        [p[k], p[k + 1], q[k + 1], q[k]],
        [way * rise, -spread, way ? rise * 0.9 : rise]
      );
  }
}

function bay(
  wall: Elevation,
  glass: PaneBuilder,
  middle: number,
  frame: number
) {
  const { b } = wall;
  const [low, high] = [4.67, 6.5];
  const [wide, front, out] = [1.22, 0.76, 0.56];

  const plan = [
    wall.place(middle - wide, 0),
    wall.place(middle - front, out),
    wall.place(middle + front, out),
    wall.place(middle + wide, 0),
  ];

  for (let i = 1; i < plan.length; i++) {
    const side = new Elevation(b, plan[i - 1], plan[i]);

    sashes(
      side,
      glass,
      { u: [0, side.length], y: [low, high] },
      {
        v: -0.03,
        paint: WHITE,
        meet: 0.72,
        frame: 0.1,
        lit: 1,
        glow: 0x74,
        seed: 142 + middle,
      }
    );

    if (i !== 2) continue;
    b.use(frame);
    patch(side, around(side.length / 2, 0.06), [low + 0.1, high - 0.06], 0.012);
  }

  b.use(TRIM);
  stage(wall, middle, [
    { wall: wide, front, out, y: high - 0.02 },
    { wall: wide + 0.25, front: front + 0.13, out: out + 0.2, y: high },
    { wall: wide + 0.27, front: front + 0.14, out: out + 0.22, y: high + 0.1 },
    { wall: wide - 0.08, front: front - 0.1, out: out - 0.2, y: high + 0.24 },
    { wall: wide - 0.3, front: front - 0.16, out: 0.02, y: high + 0.3 },
  ]);
  stage(wall, middle, [
    { wall: 0.52, front: 0.48, out: 0.05, y: 3.95 },
    { wall: wide - 0.1, front: front - 0.06, out: out - 0.04, y: 4.5 },
    { wall: wide + 0.12, front: front + 0.08, out: out + 0.1, y: 4.55 },
    { wall: wide + 0.12, front: front + 0.08, out: out + 0.1, y: 4.63 },
    { wall: wide, front, out, y: low + 0.02 },
  ]);
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  b.use(BRICK);
  wall.skin([LONG[0], STRIP], [3.4, 7.56], 0, []);

  const small: Opening = { u: [3.72, 4.26], y: [4.8, 5.75] };
  wall.skin([STRIP, LONG[1]], [3.4, 6.24], -0.06, [small], -0.24);
  sashes(wall, glass, small, { v: -0.2, paint: TRIM, meet: 0, grid: [3, 4] });
  b.use(TRIM);
  wall.block([3.62, 4.36], [4.66, 4.8], 0.04, -0.2);
  wall.block([STRIP, LONG[1]], [6.24, 6.4], 0.05, -0.5);

  bay(wall, glass, -1.38, WHITE);
  bay(wall, glass, 1.74, TRIM);

  // The cornice, its small blocks under it, and the parapet's two steps.
  b.use(TRIM);
  wall.row([-2.86, 3.4], [7.08, 7.24], 0.1, 0.19, 0.11, 0);
  wall.moulding(
    [LONG[0], STRIP + 0.32],
    [
      [0, 7.24],
      [0.14, 7.26],
      [0.17, 7.42],
      [0.36, 7.48],
      [0.38, 7.56],
      [0, 7.6],
    ]
  );
  crown(
    wall,
    [
      [LONG[0], 8.18],
      [-1.55, 8.18],
      [-1.55, 8.5],
      [1.85, 8.5],
      [1.85, 8.22],
      [STRIP + 0.27, 8.22],
    ],
    7.54,
    [0.27, -0.4],
    { tone: BRICK, cap: TRIM, lip: 0.04 }
  );

  // Downpipes at both ends, with their heads.
  b.use(shade(BRICK, 0.94));

  for (const u of [LONG[0] + 0.16, LONG[1] - 0.12]) {
    wall.block(around(u, 0.05), [3.6, 6.35], 0.1, 0, "upright");
    wall.block(around(u, 0.12), [6.35, 6.6], 0.18);
  }
}

function shop(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const window: Opening = { u: [-2.68, 0.3], y: [0.46, 1.96] };
  const way: Opening = { u: [0.5, 1.4], y: [GROUND + 0.04, 1.8] };
  const over: Opening = { u: [0.5, 1.4], y: [1.88, 2.62] };

  b.use(BOARD);
  wall.skin(LONG, [-1.1, 3.4], 0, [window, way, over], -0.2);
  shopWindow(wall, glass, window, {
    frame: WHITE,
    across: 1,
    show: "tables",
    glow: 0x84,
    seed: 142,
  });

  // The round mark on the window, without its dancer.
  b.use(0x7c7c7c, 0x242424);
  wall.disc(-1.2, 1.22, 0.46, -0.1, { sides: 14 });

  plainDoor(wall, way, -0.16, 0x9a9a9a, 1.15);
  sashes(wall, glass, over, {
    v: -0.18,
    paint: WHITE,
    meet: 0,
    lit: 1,
    glow: 0x80,
  });

  // Lapped boards round the window, and upright ones beside the flat's door.
  b.use(shade(BOARD, 0.78));

  for (const y of [-0.12, 0.12, 0.34, 2.12, 2.34, 2.56, 2.78])
    patch(wall, window.u, [y, y + 0.025], 0.006);
  wall.row([1.52, 2.12], [-0.7, 3], 0.006, 0.12, 0.022);
  wall.row([2.2, 3.2], [1.9, 3], 0.006, 0.12, 0.022);
  b.use(WHITE);
  wall.surround(over, 0.06, 0.03);
  plainDoor(wall, { u: [2.17, 3.05], y: [GROUND, 1.72] }, 0.03, 0x787878, 0.8);

  tiled(wall, [3.24, LONG[1]], [-0.8, 3], 0.02, {
    paint: WHITE,
    joint: 0xa0a0a0,
    size: [0.3, 0.3],
  });
  b.use(BOARD);
  patch(wall, [3.62, 4.56], [2.1, 2.7], 0.035);
  plainDoor(wall, { u: [3.66, 4.5], y: [GROUND, 2.06] }, 0.04, 0x444444);
}

function verandah(wall: Elevation) {
  canopy(wall, LONG, {
    high: 3.74,
    low: 3.58,
    soffit: 3.1,
    reach: REACH,
    roof: 0x8a8a8a,
  });
  signboard(wall, LONG, FASCIA, REACH + 0.05, WHITE);
  stays(wall, [-2.7, 0.08, 3.12], [4.5, 3.62], REACH - 0.3, { lean: -0.5 });
  hangingSign(wall, [1.5, 2.42], {
    from: 0.55,
    wide: 1.3,
    tall: 0.56,
    board: 0x8c8c8c,
  });
  lamps(wall, [-2.8, 4.4], 3.1, 1.2, 2.4);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shop(front, glass);
  upstairs(front, glass);
  returns(front, BRICK, [-1.1, 7.56], [LONG[0], STRIP]);
  returns(front, BRICK, [-1.1, 6.24], [STRIP, LONG[1]]);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const blueNile: Civic = {
  id: "blue-nile",
  name: "142 Riddiford Street",
  osm: 553203124,
  site: [1748941.2, 5424987.7, 21.5],
  gone: [
    // The one verandah over this and the buildings either side of it.
    { outline: without("west", [-13.6, 15.8], [4.3, 6.7]), high: 3.7 },
    // The bays, down to the ground, with the front between them.
    { outline: without("west", [-3.3, 3.6], [4.15, 5]), high: 8.35 },
    // The roof's edge on the south side, which came through next door's front.
    { outline: without("west", [-3.45, -3.05], [-0.3, 4.6]), high: 8.95 },
  ],
  create,
};

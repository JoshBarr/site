import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { boards } from "./chapelParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, ends } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { canopy, shopFronts } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, posts, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 134 Riddiford Street in Newtown: a tall square front of pale boards with one
// wide window in it, and a takeaway under a flat verandah.
//
// The council's block is behind it, less its verandah. All that's over the
// verandah is off Alixun's photos of April 2025 on Panoramax, and how far out
// it is and how wide are off the block.
//
// Guessed: the shop's front, which is in the verandah's shade in every photo,
// and the gate beside it.

const BOARDS = 0xb6b6b6;
const TRIM = 0xc4c4c4;
const WHITE = 0xc4c4c4;

/** The front, out from the site's middle, and its two ends. */
const OUT = 6.46;
const LONG: Span = [-3.66, 1.6];

/** Its verandah runs on over a gap to Book Hound's. */
const COVER: Span = [-3.24, 2.86];
const REACH = 3.1;
const EDGE: Span = [3.02, 3.6];
const TOP = 8.44;

const ground = (u: number) => -0.4 - u * 0.03;

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const hole: Opening = { u: [-1.98, 0.28], y: [4.78, 6.2] };
  const [l, r] = hole.u;
  const [low, high] = hole.y;

  b.use(BOARDS);
  wall.skin(LONG, [3.4, 6.4], 0, [hole], -0.2);
  boards(wall, [3.6, TOP - 0.1], () => LONG, {
    paint: shade(BOARDS, 0.82),
    every: 0.29,
    skip: [hole],
  });
  crown(
    wall,
    [
      [LONG[0], TOP],
      [LONG[1], TOP],
    ],
    6.4,
    [0, -0.55],
    { tone: BOARDS, cap: shade(BOARDS, 0.8), lip: 0.05 }
  );

  // A wide light between two narrow ones, all with small ones over them.
  for (const [i, u] of [
    [l, -1.38],
    [-1.38, -0.32],
    [-0.32, r],
  ].entries())
    sashes(
      wall,
      glass,
      { u: [u[0], u[1]], y: hole.y },
      {
        v: -0.12,
        paint: TRIM,
        meet: 0.7,
        frame: 0.055,
        lit: 0.7,
        glow: 0x70,
        seed: 134 + i,
      }
    );
  b.use(shade(TRIM, 0.94));
  wall.surround(hole, 0.12, 0.05);
  wall.block([l - 0.18, r + 0.18], [low - 0.12, low], 0.13, -0.12);
  wall.block([l - 0.16, r + 0.16], [high + 0.12, high + 0.17], 0.12);

  // Boards down the two corners, and a downpipe at the north one.
  for (const u of [LONG[0] + 0.1, LONG[1] - 0.1])
    wall.block(around(u, 0.1), [3.6, TOP - 0.06], 0.035, 0, "upright");
  b.use(shade(BOARDS, 0.7));
  wall.block(around(LONG[1] - 0.28, 0.045), [3.6, 7.2], 0.1, 0, "upright");
}

function verandah(wall: Elevation) {
  const { b } = wall;
  canopy(wall, COVER, {
    high: 3.72,
    low: EDGE[1] - 0.02,
    soffit: 3.2,
    reach: REACH,
    roof: 0x969696,
  });
  signboard(wall, COVER, EDGE, REACH + 0.06, WHITE);
  signboard(wall, [-1.9, 0.9], [3.06, 3.56], REACH + 0.08, WHITE);
  // A tall board across its south end.
  b.use(shade(WHITE, 0.94));
  wall.block(
    [COVER[0] - 0.06, COVER[0]],
    [EDGE[0], 4.05],
    REACH + 0.06,
    0.05,
    "all"
  );
  b.use(WHITE);
  posts(wall, [-3.1, -0.3, 2.7], REACH - 0.1, ground, 3.22, 0.06);
  lamps(wall, [-2.8, 1.4], 3.2, 1.4, 2.1);
}

/** The gap to Book Hound, with a gate of upright boards across it. */
function gap(wall: Elevation) {
  const { b } = wall;
  const [l, r] = [LONG[1], 2.9];
  b.use(0x6c6c6c);
  wall.block([l, r], [-1.2, 1.7], -0.6, -0.68);
  b.use(0x565656);
  wall.row([l + 0.04, r - 0.04], [-0.5, 1.66], -0.594, 0.16, 0.02);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-3.35, -1.5], across: 2, over: 2, show: "tables" },
      { u: [-1.25, -0.3], door: true, across: 1, over: 1 },
      { u: [-0.05, 1.3], across: 1, over: 1 },
    ],
    {
      foot: ground,
      top: 2.6,
      up: 3.4,
      line: 1.95,
      tone: shade(BOARDS, 0.86),
      frame: 0x8a8a8a,
      riser: 0.6,
      glow: 0x86,
      seed: 134,
      along: LONG,
    }
  );
  upstairs(front, glass);
  b.use(BOARDS);
  ends(front, LONG, [-1.2, 6.4], 0, -0.6);
  gap(front);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford134: Civic = {
  id: "riddiford-134",
  name: "134 Riddiford Street",
  osm: 553203299,
  site: [1748933.8, 5425012.4, 21.2],
  // Its verandah, which the council has running on past the shops next door.
  gone: [
    {
      outline: axes(-12.1).outline([
        [-3.9, 6.3],
        [1.7, 6.3],
        [1.7, 6.5],
        [9.2, 6.5],
        [9.2, 9.7],
        [-3.9, 9.7],
      ]),
      high: 3.85,
    },
  ],
  create,
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { ends, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { canopy, shopFronts, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, posts, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Curry Heaven at 136 Riddiford Street in Newtown: one low storey with a little
// gable on its pink parapet, and a long light box along the verandah.
//
// The council's block is behind it, less its verandah. The parapet, the signs
// and the verandah are off Alixun's photos of April 2025 on Panoramax, and how
// far out they are is off the block.
//
// Guessed: how the shop's front is split. Its window's round head and white
// frames are in the photos, mostly in the verandah's shade.

const PINK = 0x868686;
const COPING = 0xa4a4a4;
const WHITE = 0xc6c6c6;
const RED = 0x4e4e4e;

/** The front, out from the site's middle, and its two ends. */
const OUT = 6.5;
const LONG: Span = [-2.46, 3.78];
const TOP = 5.14;
const REACH = 2.72;

/** The gable: its feet, and its point. */
const GABLE = { feet: [1.02, 2.34], point: [1.66, 5.72] } as const;

const ground = () => -0.25;

function parapet(wall: Elevation) {
  const { b } = wall;
  const [l, r] = GABLE.feet;
  b.use(PINK);
  wall.skin(LONG, [3.6, 4.7], 0, []);
  crown(
    wall,
    [
      [LONG[0], TOP],
      [l, TOP],
      [l, TOP + 0.18],
      GABLE.point,
      [r, TOP + 0.18],
      [r, TOP],
      [LONG[1], TOP],
    ],
    4.7,
    [0, -0.45],
    { tone: PINK, cap: COPING, lip: 0.06 }
  );
  b.use(COPING);
  wall.block([3.3, LONG[1]], [4.1, TOP], 0.06);

  // The board, which goes up into the gable.
  const [a, c] = [0.56, 2.78];
  b.use(WHITE);
  wall.block([a, c], [4.4, 5], 0.05);
  wall.shape(
    [
      [a + 0.3, 5],
      [c - 0.3, 5],
      [2.2, 5.22],
      [1.66, 5.36],
      [1.12, 5.22],
    ],
    0.05
  );
}

function verandah(wall: Elevation) {
  const { b } = wall;
  canopy(wall, [LONG[0] + 0.02, LONG[1] - 0.02], {
    high: 4.26,
    low: 4.12,
    soffit: 3.62,
    reach: REACH,
    roof: 0x6c6c6c,
  });
  const v = REACH + 0.06;
  signboard(wall, [LONG[0] + 0.02, LONG[1] - 0.02], [3.6, 4.15], v, PINK);

  // The long box in front of it, lit from inside.
  const [l, r] = [-0.94, 3.7];
  const y: Span = [3.2, 4.08];
  b.use(RED);
  wall.block([l, r], y, v + 0.3, v);
  b.use(0x464646);
  patch(wall, [l, l + 0.62], y, v + 0.304);
  wall.face(
    [
      [l, y[0], v],
      [r, y[0], v],
      [r, 3.6, v],
      [l, 3.6, v],
    ],
    [0, 0, -1]
  );

  b.use(0xb0b0b0);
  posts(wall, [-2.3, 0.6, 3.6], REACH - 0.12, ground, 3.64, 0.045);
  lamps(wall, [-2.2, 3.4], 3.62, 1.3, 2.8);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-2.1, -1.15], door: true, across: 1, over: 1 },
      { u: [-0.7, 1.5], across: 3, over: 3, show: "tables" },
      { u: [1.9, 3.4], across: 2, over: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 2.9,
      up: 3.6,
      line: 2.15,
      tone: shade(PINK, 0.9),
      frame: WHITE,
      riser: 0.62,
      glow: 0x86,
      seed: 136,
      along: LONG,
    }
  );
  // White boards under the windows.
  b.use(shade(WHITE, 0.94));
  patch(front, [-0.8, 3.5], [-0.24, 0.34], 0.012);
  parapet(front);
  b.use(PINK);
  ends(front, LONG, [-1, 4.7], 0, -0.7);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford136: Civic = {
  id: "riddiford-136",
  name: "Curry Heaven, 136 Riddiford Street",
  osm: 553204373,
  site: [1748935.4, 5425005.1, 21.2],
  // Its verandah.
  gone: [{ outline: without("west", [-1.9, 4.2], [6.1, 9.3]), high: 4.15 }],
  create,
};

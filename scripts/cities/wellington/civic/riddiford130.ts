import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, ends, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { lean } from "./riddifordRow";
import { shopFronts, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, posts, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 130 Riddiford Street in Newtown: a small shop of green boards with a round
// head on its parapet, an iron verandah, and Aunty Dana's Op Shop under it.
//
// The council's block is behind it, less its verandah. All that's over the
// verandah is off Alixun's photos of April 2025 on Panoramax, and how far out
// it is and how wide are off the block.
//
// Guessed: the shop's front, which is in the verandah's shade in every photo,
// and the boards beside it, where only their top shows.

const BOARDS = 0x747474;
const TRIM = 0x565656;
const IRON = 0x626262;

/** The front, out from the site's middle, and its two ends. */
const OUT = 7.16;
const LONG: Span = [-2.8, 2];

/** The wall set back beside it, as far as Planet Spice. */
const SIDE: Span = [2, 3.44];
const LEDGE = 6.1;
const SHOULDER = 7.18;
const REACH = 2.46;

const ground = (u: number) => -0.76 - u * 0.04;

/** The parapet: boards between square shoulders, and a round head. */
function top(wall: Elevation) {
  const { b } = wall;
  const [middle, half, rise] = [-0.36, 1.1, 0.98];

  const arc = Array.from({ length: 13 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 12);

    return [middle + Math.cos(angle) * half, SHOULDER + Math.sin(angle) * rise];
  });

  crown(
    wall,
    [[LONG[0], SHOULDER], ...arc, [LONG[1], SHOULDER]],
    LEDGE,
    [0.06, -0.3],
    { tone: BOARDS, cap: TRIM, lip: 0.04 }
  );
  boards(
    wall,
    [LEDGE + 0.1, SHOULDER + rise - 0.1],
    (y) => {
      if (y < SHOULDER) return LONG;

      const wide = half * Math.sqrt(1 - ((y - SHOULDER) / rise) ** 2) - 0.1;

      return [middle - wide, middle + wide];
    },
    { paint: shade(BOARDS, 0.72), every: 0.2, v: 0.068 }
  );
  // The cornice under it, a thin ledge on a deeper one.
  b.use(TRIM);
  wall.block([LONG[0] - 0.02, LONG[1] + 0.06], [5.94, 6.06], 0.2);
  b.use(BOARDS);
  wall.block([LONG[0] - 0.02, LONG[1] + 0.12], [6.06, 6.16], 0.3);
}

/** Four lights side by side, two of them hung open from the top. */
function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const hole: Opening = { u: [-1.64, 0.92], y: [4.62, 5.84] };
  const [low, high] = hole.y;
  const wide = (hole.u[1] - hole.u[0]) / 4;

  b.use(BOARDS);
  wall.skin(LONG, [3.4, LEDGE], 0, [hole], -0.2);
  boards(wall, [4.2, 5.94], () => LONG, {
    paint: shade(BOARDS, 0.72),
    every: 0.2,
    skip: [hole],
  });
  sashes(wall, glass, hole, {
    v: -0.12,
    paint: TRIM,
    meet: 0,
    across: 4,
    frame: 0.06,
    lit: 0.7,
    glow: 0x70,
    seed: 130,
  });

  for (const i of [0, 2]) {
    const [l, r] = [hole.u[0] + wide * i + 0.05, hole.u[0] + wide * (i + 1)];

    for (const way of [1, -1]) {
      b.use(way > 0 ? 0x8a8a8a : 0x5c5c5c);
      wall.face(
        [
          [l, high - 0.06, -0.1],
          [r, high - 0.06, -0.1],
          [r, low + 0.16, 0.34],
          [l, low + 0.16, 0.34],
        ],
        [0, 0.4 * way, way]
      );
    }
  }

  b.use(TRIM);
  wall.surround(hole, 0.09, 0.05);
  wall.block([hole.u[0] - 0.14, hole.u[1] + 0.14], [low - 0.1, low], 0.12);

  // A lantern each side of it, and boards down the corners.
  for (const u of [-2.3, 1.5]) {
    b.use(0x4a4a4a);
    wall.block(around(u, 0.03), [5.52, 5.6], 0.22);
    b.use(0x808080, 0xffffff);
    wall.block(around(u, 0.07), [5.3, 5.52], 0.24, 0.1);
  }

  b.use(TRIM);

  for (const u of [LONG[0] + 0.06, LONG[1] - 0.06])
    wall.block(around(u, 0.06), [3.9, 5.94], 0.03, 0, "upright");
}

function verandah(wall: Elevation) {
  const { b } = wall;
  const span: Span = [-2.56, 3.4];
  lean(wall, span, {
    high: 4.42,
    low: 3.42,
    reach: REACH,
    paint: IRON,
    gutter: 0x8a8a8a,
    beam: 0x484848,
    deep: 0.5,
  });
  signboard(wall, [-1.5, 2.3], [2.84, 3.3], REACH + 0.04, 0xc0c0c0);
  b.use(TRIM);
  posts(wall, [-2.4, 0.4, 3.24], REACH - 0.08, ground, 2.84, 0.05);
  lamps(wall, [-2, 2.6], 2.98, 1.1, 2.3);
}

/** Boards set back between this and Planet Spice, with a downpipe. */
function beside(wall: Elevation) {
  const { b } = wall;
  const back = -0.42;
  b.use(shade(BOARDS, 0.9));
  wall.face(
    [
      [SIDE[0], -1.5, back],
      [SIDE[1], -1.5, back],
      [SIDE[1], 5.4, back],
      [SIDE[0], 5.4, back],
    ],
    [0, 0, 1]
  );
  boards(wall, [0, 5.4], () => SIDE, {
    paint: shade(BOARDS, 0.68),
    every: 0.2,
    v: back + 0.008,
  });
  b.use(TRIM);
  wall.block([SIDE[0], SIDE[1]], [5.36, 5.46], back + 0.08, back - 0.3);
  wall.block(around(2.3, 0.05), [-1, 5.36], back + 0.1, back, "upright");
  patch(wall, [2.55, 3.3], [-0.9, 1.15], back + 0.02);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-2.5, -0.7], across: 2, over: 2 },
      { u: [-0.5, 0.45], door: true, across: 1, over: 1 },
      { u: [0.65, 1.75], across: 1, over: 1 },
    ],
    {
      foot: ground,
      top: 2.5,
      up: 3.4,
      line: 1.75,
      tone: shade(BOARDS, 0.86),
      frame: 0x9c9c9c,
      riser: 0.55,
      glow: 0x78,
      seed: 130,
      along: LONG,
    }
  );
  upstairs(front, glass);
  b.use(BOARDS);
  ends(front, LONG, [-1.4, LEDGE], 0, -0.5);
  top(front);
  beside(front);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford130: Civic = {
  id: "riddiford-130",
  name: "130 Riddiford Street",
  osm: 553203313,
  site: [1748930.6, 5425023.7, 21.2],
  // Its verandah, and the wall under that, which the windows look through.
  gone: [{ outline: without("west", [-3.3, 3.4], [6.95, 10.4]), high: 4.2 }],
  create,
};

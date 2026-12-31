import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { canopy, shopFronts, stays, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 132 Riddiford Street in Newtown: a rendered front with a low curve in its
// parapet, over Book Hound, which sells second-hand books.
//
// The council's block is behind it, less its verandah's posts. The front's off
// Alixun's photos of April 2025 on Panoramax, and its windows are placed off
// the council's aerial photos (2022).
//
// Guessed: the shop's front, in the verandah's shade in every photo, and
// what's in its windows. Its light's left on at night.

const RENDER = 0x8c8c8c;
const CAP = 0xa0a0a0;
const FRAME = 0x464646;
const WHITE = 0xc4c4c4;

const OUT = 6.18;
const LONG: Span = [-2.94, 3];
const MIDDLE = 0.03;
const SHOULDER = 7.92;
const REACH = 2.92;
const EDGE: Span = [3.02, 3.76];

/** Where the verandah's deep board ends. */
const PARTY = 0.42;

const ground = () => -0.62;

/** A curve between two square shoulders. */
function top(wall: Elevation) {
  const [half, rise] = [1.34, 0.5];

  const arc = Array.from({ length: 11 }, (_, i): Span => {
    const t = i / 5 - 1;

    return [MIDDLE + t * half, SHOULDER + 0.08 + rise * (1 - t * t)];
  });

  crown(
    wall,
    [
      [LONG[0], SHOULDER],
      [MIDDLE - half, SHOULDER],
      ...arc,
      [MIDDLE + half, SHOULDER],
      [LONG[1], SHOULDER],
    ],
    7.2,
    [0, -0.7],
    { tone: RENDER, cap: CAP, lip: 0.03 }
  );
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [low, high] = [4.78, 6.42];

  const holes = [
    [-2.28, -1.6],
    [-0.62, 0.62],
    [1.56, 2.24],
  ].map((u): Opening => ({ u: [u[0], u[1]], y: [low, high] }));

  b.use(RENDER);
  wall.skin(LONG, [3.4, 7.2], 0, holes, -0.2);

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    sashes(wall, glass, hole, {
      v: -0.14,
      paint: FRAME,
      meet: 0.36,
      across: i === 1 ? 2 : 1,
      frame: 0.06,
      lit: 0.7,
      glow: 0x6c,
      seed: 60 + i * 7,
    });
    b.use(shade(RENDER, 0.86));
    wall.block([l - 0.05, r + 0.05], [low - 0.07, low], 0.05, -0.14);
  }

  // A thin line across, where the old signboard's top was.
  b.use(shade(RENDER, 0.8));
  patch(wall, LONG, [4.12, 4.15], 0.004);
  // Its downpipe, at the north end.
  b.use(shade(RENDER, 0.92));
  wall.block(around(LONG[1] - 0.1, 0.05), [3.9, 6.8], 0.1, 0, "upright");
  wall.block(around(LONG[1] - 0.1, 0.13), [6.8, 7.05], 0.18);
}

function verandah(wall: Elevation) {
  const { b } = wall;
  const span: Span = [LONG[0] + 0.02, LONG[1] + 0.42];
  canopy(wall, span, {
    high: 4.08,
    low: EDGE[1] - 0.02,
    soffit: 3.32,
    reach: REACH,
    roof: 0x9c9c9c,
  });
  const v = REACH + 0.06;

  // A deep board with nothing on it, and a gutter with the shop's sign below.
  signboard(wall, [span[0], PARTY], EDGE, v, WHITE);
  signboard(wall, [PARTY, span[1]], [3.3, EDGE[1]], v - 0.02, 0xa8a8a8);
  b.use(WHITE);
  wall.block([PARTY, span[1]], [3.66, 3.78], v + 0.08, v - 0.02);
  signboard(wall, [1.05, 2.6], [2.98, 3.62], v + 0.05, 0xcacaca);
  stays(wall, [-2.75, -1.3, 0.35, 1.9], [4.55, 3.84], REACH - 0.6, {
    tone: 0x484848,
    lean: 0.35,
  });
  b.use(0xb4b4b4);
  posts(wall, [-2.8, -1.4, PARTY, 2.86], REACH - 0.1, ground, 3.34, 0.06);
  lamps(wall, [-2.7, 2.8], 3.32, 1.4, 2.7);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-2.62, -1.1], across: 1, over: 1, show: "goods" },
      { u: [-0.9, 0.14], door: true, across: 1, over: 1 },
      { u: [0.7, 1.62], door: true, across: 1, over: 1 },
      { u: [1.78, 2.78], across: 1, over: 1, show: "goods" },
    ],
    {
      foot: ground,
      top: 2.4,
      up: 3.4,
      line: 1.8,
      tone: 0x767676,
      frame: 0xa4a4a4,
      riser: 0.55,
      glow: 0x84,
      seed: 132,
      along: LONG,
    }
  );
  upstairs(front, glass);
  returns(front, RENDER, [-1.2, 7.2], LONG);
  b.use(RENDER);

  // The rest of the way back to the block.
  for (const [u, way] of [
    [LONG[0], -1],
    [LONG[1], 1],
  ])
    front.face(
      [
        [u, -1.2, -0.6],
        [u, -1.2, -0.28],
        [u, 7.2, -0.28],
        [u, 7.2, -0.6],
      ],
      [way, 0, 0]
    );
  top(front);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const bookHound: Civic = {
  id: "book-hound",
  name: "132 Riddiford Street",
  osm: 553203308,
  site: [1748933.1, 5425018.2, 21.2],
  gone: [
    // The verandah's posts, and the gable over its front.
    { outline: without("west", [-2.95, 3], [6.2, 8.9]), high: 3 },
    { outline: without("west", [-2.65, 3.25], [5.92, 5.95]), high: 8.15 },
  ],
  create,
};

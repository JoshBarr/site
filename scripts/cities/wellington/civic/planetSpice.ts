import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { lean } from "./riddifordRow";
import { shopFronts, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, posts, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Planet Spice, an Indian restaurant at 128 Riddiford Street in Newtown: a
// narrow shop of dark boards, with a round head on its square parapet, next to
// The Office.
//
// The council's block is behind it, less its front and verandah. All that's
// over the verandah is off Alixun's photos of April 2025 on Panoramax, and its
// sizes are off the block and the council's aerial photos (2022).
//
// Guessed: the shop's front, which is in the verandah's shade in every photo.

const BOARDS = 0x4e4e4e;
const TRIM = 0x444444;
const PANEL = 0x808080;

/** The front, out from the site's middle, and its two ends. */
const OUT = 10.46;
const LONG: Span = [-3.02, 1.46];
const PARAPET: Span = [-3.2, 1.46];
const LEDGE = 5.92;
const TOP = 6.94;
const REACH = 2.2;

const ground = () => -0.82;

/** The parapet's round head, between its two square shoulders. */
function top(wall: Elevation) {
  const { b } = wall;
  const [middle, half, rise] = [-0.8, 1.13, 0.82];

  const arc = Array.from({ length: 13 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 12);

    return [
      middle + Math.cos(angle) * half,
      TOP + 0.1 + Math.sin(angle) * (rise - 0.1),
    ];
  });

  crown(
    wall,
    [
      [PARAPET[0], TOP],
      [middle - half, TOP],
      ...arc,
      [middle + half, TOP],
      [PARAPET[1], TOP],
    ],
    LEDGE,
    [0.05, -0.6],
    { tone: BOARDS, cap: TRIM }
  );

  // The board on it.
  b.use(TRIM);
  wall.block([-2.62, 1.06], [LEDGE + 0.06, TOP - 0.06], 0.08, 0.05);
  b.use(PANEL);
  patch(wall, [-2.55, 0.99], [LEDGE + 0.12, TOP - 0.12], 0.085);

  // The ledge under it, its ends turned back.
  b.use(TRIM);
  wall.moulding(
    [PARAPET[0] - 0.1, PARAPET[1] + 0.1],
    [
      [0, LEDGE - 0.3],
      [0.08, LEDGE - 0.27],
      [0.11, LEDGE - 0.12],
      [0.3, LEDGE - 0.05],
      [0.32, LEDGE + 0.05],
      [0, LEDGE + 0.09],
    ]
  );
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = [
    [-2.2, -1.12],
    [-0.42, 0.72],
  ].map((u): Opening => ({ u: [u[0], u[1]], y: [4.34, 5.42] }));

  b.use(BOARDS);
  wall.skin(LONG, [3.6, LEDGE], 0, holes, -0.17);
  boards(wall, [3.7, LEDGE - 0.3], () => LONG, {
    paint: shade(BOARDS, 0.72),
    every: 0.23,
    skip: holes.map(({ u, y }) => ({
      u: [u[0] - 0.12, u[1] + 0.12],
      y: [y[0] - 0.1, y[1] + 0.16],
    })),
  });

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: -0.12,
      paint: i ? 0x8c8c8c : 0x585858,
      meet: 0,
      across: 2,
      lit: 1,
      glow: i ? 0x64 : 0x38,
      seed: 31 + i,
    });
    b.use(TRIM);
    wall.surround(hole, 0.1, 0.05);
    wall.block(
      [hole.u[0] - 0.14, hole.u[1] + 0.14],
      [hole.y[0] - 0.1, hole.y[0]],
      0.1,
      -0.12
    );
    wall.block(
      [hole.u[0] - 0.16, hole.u[1] + 0.16],
      [hole.y[1] + 0.1, hole.y[1] + 0.17],
      0.16
    );
  }

  b.use(TRIM);

  for (const u of [LONG[0] + 0.08, LONG[1] - 0.08])
    wall.block(around(u, 0.08), [3.6, LEDGE - 0.28], 0.04, 0, "upright");
}

function verandah(wall: Elevation) {
  const span: Span = [-3.36, 1.62];
  lean(wall, span, {
    high: 3.86,
    low: 3.34,
    reach: REACH - 0.1,
    paint: 0x666666,
    gutter: 0x565656,
    beam: 0x4a4a4a,
    deep: 0.1,
  });

  const v = REACH + 0.06;
  signboard(wall, [-3.34, -2.5], [2.5, 3.34], v + 0.03, 0x5a5a5a);
  signboard(wall, [-2.5, 1.6], [2.5, 3.24], v, 0x4c4c4c);
  wall.b.use(0x545454);
  posts(wall, [-3.24, -1.65, 0.1, 1.5], REACH - 0.08, ground, 3.2);
  lamps(wall, [-2.8, 1.2], 3.2, 1.1, 2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-2.74, -0.66], across: 2, over: 2, show: "tables" },
      { u: [-0.44, 0.5], door: true, across: 1, over: 1 },
      { u: [0.72, 1.24], across: 1, over: 1, show: "tables" },
    ],
    {
      foot: ground,
      top: 2.35,
      up: 3.6,
      line: 1.75,
      tone: 0x565656,
      frame: 0x9a9a9a,
      riser: 0.6,
      glow: 0x7c,
      seed: 128,
      along: LONG,
    }
  );
  upstairs(front, glass);
  returns(front, BOARDS, [-1.5, LEDGE], LONG);
  top(front);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const planetSpice: Civic = {
  id: "planet-spice",
  name: "Planet Spice, 128 Riddiford Street",
  osm: 561923673,
  site: [1748926.2, 5425029.5, 21.2],
  // Its verandah, and its front with the ends of its eaves.
  gone: [
    { outline: without("west", [-3.3, 1.45], [10.4, 12.4]), high: 3.8 },
    { outline: without("west", [-3.2, 1.75], [10.3, 10.5]), high: 6.75 },
  ],
  create,
};

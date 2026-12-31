import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { ends, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { canopy, shopFronts, stays, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// The shop south of Habib's on Riddiford Street in Newtown: a plain pale front
// with a stepped parapet, and a flat verandah that carries on from next door.
//
// The council's block is behind it, less its front, and the parapet's steps are
// off that. The verandah and the grey of the wall are off Alixun's photos of
// April 2025 on Panoramax.
//
// Guessed: that the wall's plain, as a tree hides the rest of it in every
// photo, and the shop's front. Its number's a guess too.

const RENDER = 0xa8a8a8;
const BOARD = 0x848484;

/** The front, out from the site's middle, and its two ends. */
const OUT = 11;
const LONG: Span = [-3.08, 5.55];
const COVER: Span = [-3.06, 4.1];
const REACH = 2.2;
const EDGE: Span = [3.02, 3.8];

const ground = (u: number) => -0.3 - u * 0.02;

const STEPS: Span[] = [
  [LONG[0], 5.86],
  [-1.92, 5.86],
  [-1.92, 6.62],
  [-0.35, 6.62],
  [-0.35, 7.44],
  [2.95, 7.44],
  [2.95, 6.62],
  [4.48, 6.62],
  [4.48, 5.86],
  [LONG[1], 5.86],
];

function verandah(wall: Elevation) {
  const { b } = wall;
  canopy(wall, COVER, {
    high: 3.86,
    low: EDGE[1] - 0.03,
    soffit: 3.16,
    reach: REACH,
    roof: 0x787878,
  });
  signboard(wall, COVER, EDGE, REACH + 0.06, BOARD);
  // The joints between its boards.
  b.use(shade(BOARD, 0.72));

  for (const u of [-1.2, 0.6, 2.4])
    patch(wall, [u, u + 0.025], EDGE, REACH + 0.066);
  stays(wall, [-2.7, -0.4, 1.8, 3.9], [4.95, 3.86], REACH - 0.2, {
    tone: 0x505050,
  });
  lamps(wall, COVER, 3.16, 1.1, 2.4);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "west", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-2.75, -0.75], across: 2 },
      { u: [-0.4, 0.6], door: true, across: 1, over: 1 },
      { u: [0.95, 2.95], across: 2 },
    ],
    {
      foot: ground,
      top: 2.6,
      up: 3.3,
      line: 2,
      tone: shade(RENDER, 0.94),
      frame: 0xb4b4b4,
      riser: 0.5,
      glow: 0x7c,
      seed: 148,
      along: LONG,
    }
  );
  b.use(RENDER);
  front.skin(LONG, [3.3, 4.9], 0, []);
  ends(front, LONG, [-1.2, 4.9], 0, -0.16);
  crown(front, STEPS, 4.9, [0, -0.45], {
    tone: RENDER,
    cap: shade(RENDER, 0.86),
    lip: 0.04,
  });

  // The way in at the north end, a plain door with a small dark light.
  b.use(shade(RENDER, 1.12));
  patch(front, [3.5, 4.5], [-0.4, 1.9], 0.02);
  b.use(shade(RENDER, 0.72));
  front.surround({ u: [3.5, 4.5], y: [-0.4, 1.9] }, 0.07, 0.05);
  b.use(0x3e3e3e);
  front.shape(
    [
      [4, 1],
      [4.18, 1.25],
      [4, 1.5],
      [3.82, 1.25],
    ],
    0.03,
    0.02
  );
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford148: Civic = {
  id: "riddiford-148",
  name: "148 Riddiford Street",
  osm: 553203466,
  site: [1748938, 5424967.1, 21.9],
  // Its front, with the windows the city guesses for it.
  gone: [{ outline: without("west", [-3.3, 5.7], [10.8, 10.95]), high: 7.5 }],
  create,
};

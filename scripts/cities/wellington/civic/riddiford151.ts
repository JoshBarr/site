import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { ends, patch } from "./officeFronts";
import { crown, setBack, signboard } from "./riddifordMiddle";
import { upstand } from "./riddifordRow";
import { canopy, shopFronts, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 151 Riddiford Street in Newtown, between the offices at 145 to 149 and the
// Baylis Building: a plain modern front of two storeys, half of it a tall
// recess of dark steel and glass with a beam across the top.
//
// The council's block is behind it, less its verandah and the wall it has
// across the recess. All of it's off Alixun's photos of April 2025 on
// Panoramax, and how wide it is and how far out are off the block.
//
// Guessed: how deep the recess is, how its glass is split where a power pole
// hides it, and what's under the verandah at the north end. Its number's a
// guess too.

const CREAM = 0xb0b0b0;
const STEEL = 0x484848;
const TRIM = 0x747474;
const EDGE_STEEL = 0x808080;

/** The front, out from the site's middle, its two ends, and the recess's. */
const OUT = 6.34;
const LONG: Span = [-7.08, 4.83];
const PARTY = 0.78;
const RECESS: Span = [LONG[0], PARTY];
const TOP = 8.12;

/** The beam's front, the glass under it, and the back of them both. */
const BEAM = -0.74;
const GLASS = -1.6;
const BACK = -1.8;

const REACH = 2.3;
const EDGE: Span = [3.55, 3.93];

/** Under the verandah the wall runs on a little past the recess's side. */
const FOOT = -0.96;

const ground = (u: number) => -0.45 + u * 0.03;

/** The solid part, with one tall window and a smaller one over it. */
function pier(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const along: Span = [PARTY, LONG[1]];

  const holes: Opening[] = [
    { u: [2.15, 3.3], y: [4.55, 6.3] },
    { u: [2.15, 3.3], y: [6.72, 7.8] },
  ];

  b.use(CREAM);
  wall.skin(along, [3.5, 7.7], 0, [holes[0], { ...holes[1], y: [6.72, 7.7] }]);
  ends(wall, along, [3.5, 7.7], 0, BACK);
  crown(
    wall,
    [
      [along[0], TOP],
      [along[1], TOP],
    ],
    7.7,
    [0, -0.7],
    { tone: CREAM, cap: shade(CREAM, 0.88), lip: 0.02 }
  );
  // Its back, over the block's own, which isn't quite in line with it.
  b.use(CREAM);
  wall.face(
    [
      [along[0], 5.2, -0.7],
      [along[1], 5.2, -0.7],
      [along[1], 7.7, -0.7],
      [along[0], 7.7, -0.7],
    ],
    [0, 0, -1]
  );

  for (const [i, hole] of holes.entries()) {
    const [low, high] = hole.y;
    b.use(TRIM);
    wall.surround(hole, 0.12, 0.09);
    wall.block([hole.u[0] - 0.12, hole.u[1] + 0.12], [low - 0.12, low], 0.12);

    // The upper one's boarded over.
    if (i) {
      b.use(shade(TRIM, 0.9));
      patch(wall, hole.u, [low, high], 0.012);
      continue;
    }

    sashes(wall, glass, hole, {
      v: -0.08,
      paint: STEEL,
      meet: 0.24,
      frame: 0.05,
      lit: 1,
      glow: 0x74,
      seed: 151,
    });
  }

  // Joints in the render.
  b.use(shade(CREAM, 0.84));
  patch(wall, [PARTY, 2.03], [6.5, 6.52], 0.004);
  patch(wall, [3.42, LONG[1]], [6.5, 6.52], 0.004);
}

/** Dark steel and glass, set well back, and the beam over it. */
function recess(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = RECESS;
  b.use(CREAM);
  upstand(wall, RECESS, [6, 7.42], BEAM, BACK);
  b.use(shade(CREAM, 0.88));
  upstand(wall, RECESS, [7.42, 7.48], BEAM + 0.03, BACK - 0.03);

  // The wall round the glass, which is a wall from behind too.
  b.use(STEEL);
  wall.skin(RECESS, [-1.4, 6], GLASS, []);
  b.use(shade(CREAM, 0.8));
  wall.face(
    [
      [l, 3.9, BACK],
      [r, 3.9, BACK],
      [r, 6, BACK],
      [l, 6, BACK],
    ],
    [0, 0, -1]
  );

  const wide = (r - l) / 3;

  for (let i = 0; i < 3; i++) {
    const u: Span = [l + wide * i + 0.05, l + wide * (i + 1) - 0.05];
    sashes(
      wall,
      glass,
      { u, y: [4.05, 5.95] },
      {
        v: GLASS + 0.08,
        paint: STEEL,
        meet: 0,
        grid: [2, 3],
        frame: 0.05,
        lit: 0.8,
        glow: 0x78,
        seed: 40 + i,
      }
    );

    if (u[0] < FOOT)
      sashes(
        wall,
        glass,
        { u: [u[0], Math.min(u[1], FOOT)], y: [ground(u[0]) + 0.06, 3.3] },
        {
          v: GLASS + 0.08,
          paint: STEEL,
          meet: 0,
          grid: [2, 3],
          frame: 0.06,
          lit: 1,
          glow: 0x84,
          seed: 50 + i,
        }
      );
  }

  // The offices' own side, which shows in the recess.
  b.use(0x8c8c8c);
  wall.face(
    [
      [l + 0.02, -1.4, GLASS],
      [l + 0.02, -1.4, 0.02],
      [l + 0.02, 6, 0.02],
      [l + 0.02, 6, GLASS],
    ],
    [1, 0, 0]
  );
}

function verandah(wall: Elevation) {
  canopy(wall, LONG, {
    high: 3.9,
    low: 3.87,
    soffit: 3.62,
    reach: REACH,
    roof: 0x787878,
  });
  setBack(wall, RECESS, 3.88, GLASS, 0x787878);
  signboard(wall, LONG, EDGE, REACH + 0.06, EDGE_STEEL);
  signboard(
    wall,
    LONG,
    [EDGE[1] - 0.07, EDGE[1] + 0.02],
    REACH + 0.1,
    0x9a9a9a,
    0.1
  );
  // A dark box under it by the recess, where its sign was.
  signboard(wall, [-1.9, 0.2], [3.02, 3.4], 1.5, 0x464646, 0.14);
  lamps(wall, LONG, 3.62, 1, 2.2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "east", LONG, OUT);
  const shop: Span = [FOOT, LONG[1]];

  shopRow(front, glass, [{ u: [2.1, 3.3], across: 1, show: "goods" }], {
    foot: ground,
    top: 2.1,
    up: 3.5,
    tone: shade(CREAM, 0.9),
    frame: STEEL,
    riser: 0.4,
    glow: 0x84,
    seed: 151,
    along: shop,
  });
  // A framed poster, as big as a window.
  b.use(0x6a6a6a);
  front.surround({ u: [-0.55, 0.95], y: [0.6, 2.35] }, 0.06, 0.05);
  b.use(0x8e8e8e);
  patch(front, [-0.55, 0.95], [0.6, 2.35], 0.02);
  b.use(shade(CREAM, 0.9));
  ends(front, shop, [-1.4, 3.6], 0, GLASS);

  pier(front, glass);
  recess(front, glass);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford151: Civic = {
  id: "riddiford-151",
  name: "151 Riddiford Street",
  osm: 553203290,
  site: [1748966.6, 5425017.4, 21.2],
  gone: [
    // The wall across the recess.
    { outline: without("east", [-7.2, 1], [5, 5.35]), high: 8 },
    // Its verandah, which runs on over the offices' next door.
    {
      outline: axes(167.9).outline([
        [-7.1, 5.6],
        [4.9, 5.6],
        [4.9, 8.6],
        [-19.7, 8.6],
        [-19.7, 7.6],
        [-7.1, 7.6],
      ]),
      high: 3.8,
    },
  ],
  create,
};

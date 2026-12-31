import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { crown, signboard } from "./riddifordMiddle";
import { canopy, shopFronts, stays, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Baylis Building on Riddiford Street in Newtown: a long white front with
// its name on the raised middle of its parapet, a band of dark points either
// side of that, and Jimmy's Fruitmarket under the verandah.
//
// The council's block is behind it, its flat roof and verandah too. The front's
// off its aerial photos (2022), which show it square on, and Alixun's photos of
// April 2025 on Panoramax.
//
// Guessed: the shops at the south end, behind a tree in every photo. Boards on
// the verandah that can't be read, or are a chain's, are left blank.

const WHITE = 0xc6c6c6;
const DARK = 0x4e4e4e;
const RED = 0x5e5e5e;

const OUT = 13;
const LONG: Span = [-6.21, 12.66];
/** The raised middle of the parapet. */

const RAISED: Span = [0.3, 6.1];
/** How far back the block's own parapet goes. */

const BACK = -0.85;
const REACH = 2.36;
const FASCIA: Span = [3.2, 3.94];

const ground = () => -0.18;

/** Three lights side by side under a dark lintel, a wide one in the middle. */
const TRIPLES = [-3.98, 1.32, 4.88, 10.18];

function triple(
  wall: Elevation,
  glass: PaneBuilder,
  middle: number,
  seed: number
) {
  const { b } = wall;
  const [low, high] = [4.22, 5.5];

  const lights: [Span, boolean][] = [
    [around(middle - 1.1, 0.26), false],
    [around(middle, 0.62), true],
    [around(middle + 1.1, 0.26), false],
  ];

  const holes = lights.map(([u]): Opening => ({ u, y: [low, high] }));
  b.use(DARK);
  wall.skin(around(middle, 1.4), [low - 0.02, high + 0.2], 0.02, holes, -0.2);

  for (const [i, hole] of holes.entries())
    sashes(wall, glass, hole, {
      v: -0.12,
      paint: WHITE,
      frame: 0.065,
      meet: lights[i][1] ? 0.74 : 0,
      grid: lights[i][1] ? undefined : [1, 4],
      lit: 0.75,
      glow: 0x74,
      seed: seed + (i === 1 ? 0 : 1),
    });
  b.use(shade(WHITE, 0.92));
  wall.block(around(middle, 1.42), [low - 0.09, low], 0.06, -0.12);
}

/** A dark band with a row of points hanging down it, each with a fold. */
function points(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  b.use(DARK);
  wall.block([l, r], [7.1, 7.76], 0.03, 0);
  const n = Math.round((r - l) / 0.42);
  const step = (r - l) / n;

  for (let i = 0; i < n; i++) {
    const u = l + step * i;
    const [top, low, v] = [7.7, 7.32, 0.034];

    for (const way of [-1, 1]) {
      b.use(shade(DARK, way < 0 ? 1.32 : 0.94));
      wall.face(
        [
          [u + step / 2 + (way * step) / 2, top, v],
          [u + step / 2, top, v + 0.09],
          [u + step / 2, low, v],
        ],
        [way, 0, 0.6]
      );
    }
  }
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const small = [-1.42, 7.62].map((u): Opening => ({
    u: around(u, 0.28),
    y: [4.22, 5.5],
  }));

  // The wall, with room for each group of windows.
  const groups = TRIPLES.map((u): Opening => ({
    u: around(u, 1.4),
    y: [4.2, 5.7],
  }));

  b.use(WHITE);
  wall.skin(LONG, [3.3, 7.9], 0, [...groups, ...small], -0.2);

  for (const [i, u] of TRIPLES.entries()) triple(wall, glass, u, 20 + i * 5);

  for (const hole of small) {
    sashes(wall, glass, hole, {
      v: -0.12,
      paint: WHITE,
      meet: 0,
      grid: [1, 4],
      frame: 0.065,
      seed: 9,
    });
    b.use(shade(WHITE, 0.88));
    wall.surround(hole, 0.05, 0.03);
  }

  // A thin line across between the lintels.
  b.use(shade(WHITE, 0.8));
  patch(wall, LONG, [5.66, 5.69], 0.006);

  points(wall, [LONG[0] + 0.02, RAISED[0] - 0.05]);
  points(wall, [RAISED[1] + 0.05, LONG[1] - 0.1]);

  crown(
    wall,
    [
      [LONG[0], 8.18],
      [RAISED[0], 8.18],
    ],
    7.8,
    [0, BACK],
    { tone: WHITE, cap: shade(WHITE, 0.9), lip: 0.02 }
  );
  crown(
    wall,
    [
      [RAISED[1], 8.18],
      [LONG[1], 8.18],
    ],
    7.8,
    [0, BACK],
    { tone: WHITE, cap: shade(WHITE, 0.9), lip: 0.02 }
  );
  crown(
    wall,
    [
      [RAISED[0], 8.42],
      [RAISED[1], 8.42],
    ],
    7.8,
    [0.02, BACK],
    { tone: WHITE, cap: DARK, lip: 0.05 }
  );
  b.use(0x464646);
  wall.letters("BAYLIS BUILDING", [3.12, 7.18, 0.06], 0.36, {
    weight: 0.15,
    depth: 0.05,
  });
}

/** The fruit and flowers out on the footpath, on sloping crates. */
function stand(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const [near, far] = [0.35, 1.5];
  const [back, front] = [0.95, 0.42];
  b.use(0x8c8c8c);
  wall.face(
    [
      [l, back, near],
      [r, back, near],
      [r, front, far],
      [l, front, far],
    ],
    [0, far - near, back - front]
  );
  b.use(0xb8b8b8);
  patch(wall, [l, r], [0.02, front], far);

  for (const [u, way] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, -0.2, near],
        [u, -0.2, far],
        [u, front + 0.1, far],
        [u, back + 0.12, near],
      ],
      [way, 0, 0]
    );

  // Heaps of it, in crates side by side.
  const across = Math.round((r - l) / 0.42);

  for (let row = 0; row < 3; row++)
    for (let i = 0; i < across; i++) {
      const u = l + ((r - l) * (i + 0.5)) / across;
      const t = (row + 0.5) / 3;
      const v = near + (far - near) * t;
      const y = back + (front - back) * t;
      const tall = 0.08 + 0.12 * roll(i * 13 + row * 57);
      b.use([0x5c5c5c, 0x747474, 0x9a9a9a, 0x686868][(i * 3 + row) % 4]);
      wall.block(around(u, 0.17), [y - 0.06, y + tall], v + 0.15, v - 0.14);
    }
}

function verandah(wall: Elevation) {
  const { b } = wall;
  canopy(wall, LONG, {
    high: 4,
    low: 3.84,
    soffit: 3.3,
    reach: REACH,
    roof: 0x6c6c6c,
  });
  const v = REACH + 0.06;
  signboard(wall, LONG, FASCIA, v, WHITE);
  signboard(wall, [LONG[0], 1.1], FASCIA, v + 0.02, RED);
  b.use(RED);
  patch(wall, [7.3, 9.5], [FASCIA[0] + 0.02, FASCIA[1] - 0.04], v + 0.008);
  stays(
    wall,
    [-5.9, -4, -1.9, 0.6, 3.1, 5.6, 8.1, 10.4, 12.3],
    [4.02, 3.9],
    REACH - 0.25,
    { tone: 0x484848, lean: -0.9 }
  );
  lamps(wall, LONG, 3.3, 1.3, 2.7);

  // Boards under it, over the greengrocer's and the shop next door.
  signboard(wall, [-5.7, -2.3], [2.5, 3.02], 0.12, 0x585858, 0.1);
  signboard(wall, [2.1, 4.9], [2.52, 3.06], 0.5, 0xa4a4a4, 0.1);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "east", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-5.75, -2.25], across: 2, over: 2 },
      { u: [-1.7, 0.3], across: 1, over: 1 },
      { u: [0.5, 1.75], door: true, across: 2, over: 1 },
      { u: [2.2, 3.1], door: true, across: 1 },
      { u: [3.4, 4.9], across: 1, over: 1, show: "tables" },
      { u: [5.3, 7.6], across: 2, over: 2, show: "tables" },
      { u: [7.8, 8.8], door: true, across: 1, over: 1 },
      { u: [9.4, 10.3], door: true, across: 1, over: 1 },
      { u: [10.5, 12.35], across: 1, over: 1, show: "tables" },
    ],
    {
      foot: ground,
      top: 2.95,
      up: 3.3,
      line: 2.3,
      tone: shade(WHITE, 0.94),
      frame: 0x707070,
      riser: 0.4,
      glow: 0x88,
      seed: 557,
      along: LONG,
    }
  );
  upstairs(front, glass);
  verandah(front);
  stand(front, [-5.3, -3.4]);
  stand(front, [-1.5, 0.35]);

  // The rest of the way back to the block, up to its eaves.
  b.use(WHITE);

  for (const [u, way] of [
    [LONG[0], -1],
    [LONG[1], 1],
  ])
    front.face(
      [
        [u, -0.8, BACK],
        [u, -0.8, 0],
        [u, 7.9, 0],
        [u, 7.9, BACK],
      ],
      [way, 0, 0]
    );

  return { solid: b.build(), glass: glass.build() };
}

export const baylisBuilding: Civic = {
  id: "baylis-building",
  name: "Baylis Building",
  osm: 553203123,
  site: [1748975.4, 5425008, 21.2],
  // A post under the end of the verandah, where the photos show none.
  gone: [{ outline: without("east", [-6.5, -6.1], [14.75, 15.25]), high: 3.1 }],
  create,
};

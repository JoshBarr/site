import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { iron, painted } from "./shopParts";
import { lamps, posts, returns, shopRow } from "./upperCubaParts";
import { ledge } from "./warehouseParts";
import type { Civic } from "./types";

// 160 Cuba Street, a narrow timber shop of the 1870s: two arched windows in a
// weatherboard front, a big cornice, a plain parapet and an iron verandah.
//
// The council's block is behind it. The front is off Ewan Munro's photo of
// 2012, for its shape, and an estate agent's of 2018 and Tom Ackroyd's of
// March 2023, on Wikimedia Commons, for how it's painted now. The sizes are
// from the council's aerial photos (2022).
//
// Guessed: the shopfront, which is in the dark in all of them.

const LINE: Place[] = [
  [5.302, 5.277],
  [7.301, 0.803],
];

const BOARDS = 0x98;
const SMOOTH = 0x929292;
const WHITE = 0xb4b4b4;
const ACCENT = 0x565656;

const WINDOWS: Span[] = [
  [1.33, 2.05],
  [3.12, 3.84],
];

const SILL = 4.86;
const HEAD = 6.86;
const CORNICE: Span = [7.22, 7.82];
const TOP = 8.44;

const REACH = 2.8;
const EAVE = 2.74;

const ground = (u: number) => -0.5 - u * 0.04;

/** An arched sash in a flat white surround, with a hood and a keystone. */
function arched(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;
  const hole: Opening = { u: [l, r], y: [SILL, HEAD], rise: 0.2 };
  const wide = 0.27;
  const outer: Span = [l - wide, r + wide];
  const middle = (l + r) / 2;
  b.use(WHITE);
  wall.skin(outer, [SILL - 0.06, HEAD + 0.02], 0.07, [hole], -0.17);
  sashes(wall, glass, hole, {
    v: -0.13,
    paint: 0xc0c0c0,
    meet: 0.5,
    lit: 0.6,
    glow: 0x78,
  });

  const hood = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t): Span => [
    middle + t * (outer[1] - middle),
    HEAD - 0.13 + 0.17 * (1 - t * t),
  ]);

  b.use(WHITE);
  sheet(
    wall,
    [[outer[0], HEAD - 0.16], ...hood, [outer[1], HEAD - 0.16]],
    0.074
  );
  b.use(ACCENT);
  wall.band(hood, 0.085, 0.14);
  wall.shape(
    [
      [middle - 0.075, HEAD - 0.06],
      [middle + 0.075, HEAD - 0.06],
      [middle + 0.12, HEAD + 0.26],
      [middle - 0.12, HEAD + 0.26],
    ],
    0.19
  );

  // The sill, and the two brackets it sits on.
  wall.block(
    [outer[0] - 0.06, outer[1] + 0.06],
    [SILL - 0.17, SILL - 0.06],
    0.2
  );

  for (const u of [l - 0.12, r + 0.12])
    wall.shape(
      [
        [u - 0.06, SILL - 0.42],
        [u + 0.06, SILL - 0.42],
        [u + 0.08, SILL - 0.17],
        [u - 0.08, SILL - 0.17],
      ],
      0.13
    );
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  painted(wall, [4.08, CORNICE[0] + 0.05], all, BOARDS, {
    every: 0.21,
    holes: WINDOWS.map(([l, r]) => ({
      u: [l - 0.27, r + 0.27],
      y: [SILL - 0.06, HEAD + 0.02],
    })),
    seed: 160,
  });
  b.use(SMOOTH);
  patch(wall, all, [CORNICE[1] - 0.05, TOP], 0.004);

  for (const window of WINDOWS) arched(wall, glass, window);

  // The corners: white boards with a darker strip down each.
  for (const u of [0.13, length - 0.13]) {
    b.use(WHITE);
    wall.block(around(u, 0.13), [4.05, CORNICE[0]], 0.08);
    b.use(ACCENT);
    patch(wall, around(u, 0.045), [4.3, CORNICE[0] - 0.42], 0.088);
    b.use(WHITE);
    wall.block(around(u, 0.12), [CORNICE[0] - 0.36, CORNICE[0] + 0.1], 0.26);
    wall.block(around(u, 0.12), [CORNICE[1], TOP], 0.05);
  }

  b.use(WHITE);
  ledge(wall, [-0.02, length + 0.04], CORNICE, 0.46);
  wall.block(all, [CORNICE[0] - 0.12, CORNICE[0]], 0.06);
  wall.block([-0.02, length + 0.04], [TOP - 0.06, TOP + 0.05], 0.12, -0.36);
  b.use(SMOOTH);
  patch(wall, all, [2.4, 3.92], 0.004);
  b.use(WHITE);
  ledge(wall, all, [3.9, 4.1], 0.15);
}

function verandah(wall: Elevation) {
  const { b, length } = wall;
  const along: Span = [0.04, length - 0.02];

  iron(
    wall,
    along,
    [
      [0, 3.24],
      [REACH, EAVE],
    ],
    { paint: 0x7c7c7c, rib: 0x8a8a8a, under: 0x5a5a5a, every: 0.3 }
  );
  b.use(ACCENT);
  wall.block(along, [EAVE - 0.2, EAVE + 0.03], REACH + 0.06, REACH - 0.02);

  for (const [u, side] of [
    [along[0], -1],
    [along[1], 1],
  ])
    wall.face(
      [
        [u, EAVE - 0.16, 0],
        [u, EAVE - 0.16, REACH],
        [u, EAVE, REACH],
        [u, 3.24, 0],
      ],
      [side, 0, 0]
    );
  b.use(0x4a4a4a);
  posts(wall, [0.3, length - 0.3], REACH - 0.12, ground, EAVE - 0.1, 0.055);
  lamps(wall, [0.4, length - 0.4], EAVE - 0.02, 1.2, 2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;
  front(wall, glass);
  returns(wall, SMOOTH, [-1.3, TOP]);

  shopRow(
    wall,
    glass,
    [
      { u: [0.28, 1.75], across: 1, over: 2 },
      { u: [2.02, 3], door: true, over: 1 },
      { u: [3.26, length - 0.28], across: 1, over: 2 },
    ],
    {
      foot: ground,
      top: 2.2,
      up: 2.45,
      line: 1.7,
      tone: 0x464646,
      frame: 0x3c3c3c,
      seed: 1870,
    }
  );
  verandah(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba160: Civic = {
  id: "cuba-160",
  name: "160 Cuba Street",
  osm: 640473156,
  site: [1748621.4, 5427069, 12.4],
  // The council's verandah, which is flat.
  gone: [{ outline: footway(LINE, 3), high: 2.9 }],
  create,
};

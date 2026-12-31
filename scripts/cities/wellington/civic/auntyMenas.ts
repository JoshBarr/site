import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { awning } from "./courtenayParts";
import { sashes, turned } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { posts, returns, shopRow } from "./upperCubaParts";
import { hangingSign, ledge } from "./warehouseParts";
import type { Civic } from "./types";

// 165 and 167 Cuba Street, next to Edilson's: Satay Palace and Aunty Mena's
// vegetarian restaurant under one long white front, with twelve windows in
// three groups over a deep verandah.
//
// The council's block is behind it, with its roof and its verandah. The front
// is off its south end in Heritage New Zealand's photo of Edilson's, and one
// of 2014 on AudioCulture; the verandah, its round lamps and the signs that
// hang under it are off a photo on Panoramio of the late 2000s, now on
// Wikimedia Commons. The windows and the sizes are from the council's aerial
// photos (2022).
//
// Guessed: the shopfronts, which are in the dark in all of them, and the boards
// over them.

const LINE: Place[] = [
  [-4.694, -9.206],
  [-9.573, 1.56],
];

const WHITE = 0xb4b4b4;
const TRIM = 0xc0c0c0;
const SHADE = 0x9c9c9c;
const DARK = 0x464646;

/** The council's verandah, and how far out it is from the new wall. */
const SLAB: Span = [2.59, 2.99];
const REACH = 2.86;

const HOOD: Span = [7.32, 7.62];
const TOP = 8.26;

const GROUPS: Span[] = [
  [0.5, 3.88],
  [4.3, 7.7],
  [8.36, 11.54],
];

const ground = (u: number) => -1.1 + u * 0.035;

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];
  const groups = GROUPS.map((u): Opening => ({ u, y: [5.62, 7.26] }));
  b.use(WHITE);
  wall.skin(all, [SLAB[0], TOP], 0, groups, -0.24);

  for (const hole of groups) {
    const [l, r] = hole.u;
    const every = (r - l) / 4;

    for (let i = 0; i < 4; i++) {
      const u: Span = [l + every * i + 0.04, l + every * (i + 1) - 0.04];
      sashes(
        wall,
        glass,
        { u, y: hole.y },
        {
          v: -0.16,
          paint: TRIM,
          meet: 0.68,
          lit: 0.6,
          glow: 0x78,
          frame: 0.08,
        }
      );
    }

    b.use(TRIM);

    for (let i = 1; i < 4; i++)
      wall.block(around(l + every * i, 0.055), hole.y, -0.03, -0.2, "upright");
    wall.block([l - 0.1, r + 0.1], [5.52, 5.62], 0.13);

    // A sunk panel under each group.
    b.use(SHADE);
    wall.block([l, r], [4.52, 4.56], 0.03);
    wall.block([l, r], [5.1, 5.14], 0.03);
  }

  b.use(TRIM);
  ledge(wall, all, [5.26, 5.46], 0.16);
  ledge(wall, all, [4.14, 4.3], 0.1);
  ledge(wall, all, [3.7, 3.94], 0.16);
  ledge(wall, [-0.02, length + 0.02], HOOD, 0.36);

  // The frieze over that, with a boss at each end, then a two-step cap.
  for (const u of [0.22, 4.09, 8.03, length - 0.18])
    wall.disc(u, 7.84, 0.09, 0.05, { sides: 8, back: 0 });
  wall.block([-0.02, length + 0.02], [TOP - 0.2, TOP - 0.08], 0.09, -0.3);
  wall.block([-0.04, length + 0.04], [TOP - 0.08, TOP + 0.05], 0.2, -0.34);

  for (const u of [0.13, length - 0.13])
    wall.block(around(u, 0.13), [HOOD[0] - 0.42, TOP - 0.2], 0.17);
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 2.7], across: 2, over: 3, show: "tables" },
      { u: [2.9, 3.9], door: true, over: 1 },
      { u: [4.1, 5.7], across: 1, over: 2, show: "tables" },
      { u: [6.2, 7.2], door: true, over: 1 },
      { u: [7.4, length - 0.35], across: 3, over: 4, show: "tables" },
    ],
    {
      foot: ground,
      top: 1.95,
      up: SLAB[0],
      line: 1.35,
      tone: 0x606060,
      frame: 0x484848,
      riser: 0.55,
      seed: 165,
    }
  );

  for (const [i, [l, r]] of (
    [
      [0.5, 5.6],
      [6.3, length - 0.45],
    ] satisfies Span[]
  ).entries()) {
    b.use(i ? 0xa4a4a4 : DARK);
    wall.block([l, r], [2.04, 2.5], 0.06);
  }

  // The verandah: a white board, a moulding on it, and ribs under it.
  awning(wall, [0.24, length - 0.03], {
    slab: SLAB,
    board: [SLAB[0] - 0.12, SLAB[1] + 0.06],
    out: REACH,
    tone: WHITE,
  });
  b.use(TRIM);
  wall.block([0.2, length - 0.02], [2.94, 3.06], REACH + 0.15, REACH + 0.02);
  b.use(0x9a9a9a);

  for (const u of [1.6, 3.9, 6.2, 8.5, 10.8])
    wall.block(
      around(u, 0.05),
      [SLAB[0] - 0.08, SLAB[0]],
      REACH - 0.03,
      0,
      "hung"
    );
  wall.block(
    [0.24, length - 0.03],
    [SLAB[0] - 0.09, SLAB[0]],
    1.5,
    1.4,
    "hung"
  );

  // Round lamps on it, and the two restaurants' boards across the footpath.
  b.use(0x808080, 0xffffff);

  for (const u of [2.75, 5.05, 7.35, 9.65])
    turned(
      wall,
      [u, 1.05],
      [
        [SLAB[0] - 0.34, 0.03],
        [SLAB[0] - 0.29, 0.12],
        [SLAB[0] - 0.2, 0.15],
        [SLAB[0] - 0.11, 0.12],
        [SLAB[0] - 0.06, 0.04],
      ]
    );

  for (const [u, tall] of [
    [3.2, 0.36],
    [8.9, 0.59],
  ])
    hangingSign(wall, [u, 2.42 - tall], {
      from: 0.65,
      wide: 1.95,
      tall,
      board: 0xa8a8a8,
    });

  b.use(0x5a5a5a);
  posts(wall, [0.9, 4.4, 7.9, 11.3], REACH - 0.25, ground, SLAB[0], 0.055);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  front(wall, glass);
  street(wall, glass);
  returns(wall, WHITE, [-1.8, TOP]);

  return { solid: b.build(), glass: glass.build() };
}

export const auntyMenas: Civic = {
  id: "aunty-menas",
  name: "165 and 167 Cuba Street, with Aunty Mena’s",
  osm: 261173686,
  site: [1748660.9, 5427082.1, 12.1],
  create,
};

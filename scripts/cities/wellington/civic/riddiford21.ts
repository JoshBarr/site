import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boards } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { footpath, overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { cheek, iron } from "./shopParts";
import {
  lamps,
  plainWindows,
  posts,
  returns,
  shade,
  shopRow,
} from "./upperCubaParts";
import type { Civic } from "./types";

// Three storeys of coloured panels in a dark steel frame, 21 to 25 Riddiford
// Street, each of its three bays in a paint of its own, over an iron verandah
// with a row of coloured panes along its edge.
//
// The council's block is behind, with its roof and its ribbed south wall. The
// front's off Alixun's photos on Panoramax (April 2025), and its sizes are
// from those and the council's aerial photos (2022), as is the back.
//
// Guessed: the shopfronts at the dark north end. The tenants' boards are left
// blank.

const STEEL = 0x484848;
const SLATE = 0x606060;
const CREAM = 0xb0b0b0;
const BLUE = 0x868686;
const SASH = 0x9c9c9c;
const RIBBED = 0x545454;

const LINE: Place[] = [
  [-16.7, -3.7],
  [-14.1, 8.3],
];

const TOP = 11.12;

/** The feet of the top panels, the band between the floors, and the foot. */
const HEAD = 9.55;
const BAND = 5.95;
const FOOT = 4.1;

interface Bay {
  u: Span;
  tone: number;
  /** Its windows, a pair or one. */
  windows: Span[];
}

const BAYS: Bay[] = [
  {
    u: [0.14, 4.24],
    tone: SLATE,
    windows: [
      [1.3, 2.05],
      [2.33, 3.08],
    ],
  },
  { u: [4.24, 8.16], tone: CREAM, windows: [[5.7, 6.7]] },
  {
    u: [8.16, 12.14],
    tone: BLUE,
    windows: [
      [9.27, 10.02],
      [10.3, 11.05],
    ],
  },
];

/** A window's own frame, and one bar partway up. */
function window(wall: Elevation, glass: PaneBuilder, hole: Opening, v: number) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  wall.glaze(glass, hole, {
    v: v - 0.1,
    across: 1,
    lit: 0.4,
    glow: 0x90,
    behind: 0x3c,
  });
  b.use(SASH);

  for (const u of [
    [l, l + 0.06],
    [r - 0.06, r],
  ] satisfies Span[])
    patch(wall, u, hole.y, v - 0.07);
  patch(wall, hole.u, [low, low + 0.07], v - 0.07);
  patch(wall, hole.u, [high - 0.06, high], v - 0.07);
}

/** Panels with a gap between each and the next, and their windows. */
function panels(wall: Elevation, glass: PaneBuilder, bays: Bay[], v: number) {
  const { b } = wall;

  for (const { u, tone, windows } of bays) {
    const span: Span = [windows[0][0], windows[windows.length - 1][1]];

    const storeys: Span[] = [
      [4.36, 5.8],
      [7.3, 9.42],
    ];

    const holes = storeys.flatMap((y) =>
      windows.map((at): Opening => ({ u: at, y }))
    );

    b.use(tone);
    wall.skin(u, [FOOT - 0.3, TOP - 0.06], v, holes, v - 0.14);

    for (const hole of holes) window(wall, glass, hole, v);

    // The steel up each side of the windows and across at the floors.
    b.use(STEEL);

    for (const x of [span[0] - 0.09, span[1] + 0.09])
      wall.block(around(x, 0.045), [FOOT, HEAD], v + 0.035, v, "upright");
    wall.block(u, around(HEAD, 0.045), v + 0.05, v);
    wall.block(u, around(BAND, 0.075), v + 0.09, v);
    wall.block([span[0] - 0.05, span[1] + 0.05], [7.17, 7.28], v + 0.12, v);

    if (windows.length > 1)
      for (const y of storeys)
        patch(wall, [windows[0][1], windows[1][0]], y, v + 0.012);

    b.use(shade(tone, 0.74));

    // The joints in the panels beside them.
    for (const side of [
      [u[0] + 0.16, span[0] - 0.14],
      [span[1] + 0.14, u[1] - 0.16],
    ] satisfies Span[]) {
      const [l, r] = side;

      if (r - l > 1)
        patch(wall, around((l + r) / 2, 0.012), [FOOT, HEAD], v + 0.008);
      patch(wall, side, [8.38, 8.41], v + 0.008);
    }
  }
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  panels(wall, glass, BAYS, 0);
  b.use(STEEL);

  for (const u of [0.14, 4.24, 8.16, length - 0.14])
    wall.block(around(u, 0.14), [FOOT - 0.3, TOP], 0.12, 0, "upright");
  wall.block([0, length], [TOP - 0.08, TOP + 0.03], 0.16, -0.5);
  returns(wall, STEEL, [-1, TOP]);

  // The board under the middle bay's upper window, blank.
  b.use(0xc0c0c0);
  wall.block([5.74, 6.66], [6.12, 7.1], 0.03);
  b.use(shade(BLUE, 0.7));
  patch(wall, [5.84, 6.56], [6.22, 7], 0.036);
}

/** The south wall: one more bay of panels, then ribbed iron. */
function flank(b: ModelBuilder, wall: Elevation, glass: PaneBuilder) {
  const side = new Elevation(b, wall.place(wall.length, 0), [6.7, 3.7]);
  const v = 0.05;
  panels(
    side,
    glass,
    [{ u: [0, 2.7], tone: BLUE, windows: [[0.98, 1.84]] }],
    v
  );

  // The same panels go on down to the ground here.
  b.use(BLUE);
  side.skin([0, 2.7], [-1, FOOT - 0.3], v, []);
  b.use(STEEL);

  for (const u of [0.14, 2.62])
    side.block(around(u, 0.13), [-1, TOP], v + 0.08, 0, "upright");
  side.block([0, 2.75], [FOOT - 0.16, FOOT - 0.04], v + 0.08, 0);
  side.block([0, 2.75], [TOP - 0.1, TOP + 0.03], v + 0.1, 0);

  for (const x of [0.89, 1.93])
    side.block(around(x, 0.045), [-0.6, FOOT - 0.1], v + 0.035, v, "upright");
  b.use(0xb8b8b8);
  side.block([0.95, 1.87], [2.2, 3.3], v + 0.03);

  // Louvres, and the shadows between the ribs further back.
  b.use(shade(RIBBED, 0.9));
  side.block([2.75, 4.3], [3.9, 9.2], v, 0);
  boards(side, [3.9, 9.2], () => [2.8, 4.25], {
    paint: 0x3c3c3c,
    every: 0.24,
    v: v + 0.01,
  });
  b.use(0x4a4a4a);

  for (let u = 4.7; u < side.length - 0.3; u += 0.62)
    patch(side, around(u, 0.025), [-0.8, 9.45], 0.03);
  side.block([4.3, side.length - 0.1], [6.42, 6.56], 0.07, 0);
}

const REACH = 2.75;

/** Its iron, and the panes along its edge, no two together in one grey. */
function verandah(wall: Elevation) {
  const { b, length } = wall;

  const line: Span[] = [
    [0, FOOT + 0.02],
    [REACH + 0.1, 3.76],
  ];

  const ends: Span = [0.02, length - 0.02];
  iron(wall, [3.05, ends[1]], line, {
    paint: 0x7e7e7e,
    rib: 0x727272,
    under: 0x5c5c5c,
    every: 0.4,
  });

  // The north end's is of glass on battens.
  iron(wall, [ends[0], 3.05], line, {
    paint: 0x606060,
    rib: 0x747474,
    under: 0x4a4a4a,
    every: 0.3,
    share: 0.2,
  });
  cheek(wall, ends[0], line, 3.72, -1);
  cheek(wall, ends[1], line, 3.72, 1);
  b.use(0x6a6a6a);
  wall.block(ends, [3.66, 3.78], REACH + 0.16, REACH);
  b.use(STEEL);
  wall.block(ends, [2.98, 3.66], REACH, REACH - 0.1);
  wall.face(
    [
      [ends[0], 2.98, REACH - 0.1],
      [ends[1], 2.98, REACH - 0.1],
      [ends[1], 3.66, REACH - 0.1],
      [ends[0], 3.66, REACH - 0.1],
    ],
    [0, 0, -1]
  );

  for (const [l, r, tone] of [
    [0.45, 1.1, 0x8e8e8e],
    [1.3, 2, 0x5e5e5e],
    [2.15, 2.75, 0xb0b0b0],
    [3.05, 3.75, 0x747474],
    [4.55, 5.5, 0x8e8e8e],
    [5.7, 6.75, 0x565656],
    [6.95, 7.9, 0xb0b0b0],
    [8.4, 9.2, 0x8e8e8e],
    [9.4, 10.75, 0x646464],
    [10.95, 11.85, 0xb0b0b0],
  ]) {
    b.use(tone, shade(tone, 0.22));
    patch(wall, [l, r], [3.08, 3.54], REACH + 0.012);
  }

  const stands = [0.3, 3, 4.3, 8.1, 10.5, 12];
  b.use(0x848484);
  posts(wall, stands, REACH - 0.05, footpath, 3, 0.055);
  b.use(0xb0b0b0);
  posts(wall, stands, REACH - 0.05, footpath, 0.38, 0.12);
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  shopRow(
    wall,
    glass,
    [
      { u: [0.5, 1.6], door: true, across: 1 },
      { u: [2.2, 4], across: 2, show: "nothing" },
      { u: [4.6, 7.1], across: 3 },
      { u: [7.4, 8.5], door: true, across: 2 },
      { u: [8.8, 11.8], across: 3 },
    ],
    {
      foot: footpath,
      top: 2.85,
      up: FOOT - 0.28,
      tone: 0x5e5e5e,
      frame: 0x747474,
      riser: 0.7,
      seed: 281,
    }
  );

  // Pale boards under the glass at the south end, and timber round it.
  b.use(0xa0a0a0);
  patch(wall, [8.8, 11.8], [-0.02, 0.56], 0.012);
  b.use(0x8a8a8a);

  for (const u of [8.68, 11.92])
    wall.block(around(u, 0.09), [-0.4, 2.95], 0.06, 0, "upright");
  lamps(wall, [0.4, length - 0.4], 3.5, 1.4, 2.4);
}

function back(b: ModelBuilder, glass: PaneBuilder) {
  const east = new Elevation(b, [9, 0.4], [7.2, -8]);
  const corner = new Elevation(b, [7.2, 3.9], [8.9, 0.4]);

  const pairs = (at: number): Opening[] =>
    [-0.5, 0.5].flatMap((du) => [
      { u: around(at + du, 0.4), y: [7.6, 9.4] },
      { u: around(at + du, 0.4), y: [4.8, 6.2] },
    ]);

  plainWindows(
    east,
    glass,
    [{ u: [1.35, 2.35], y: [4.9, 6.2] }, ...pairs(6.9)],
    { paint: SASH, meet: 0 }
  );
  plainWindows(corner, glass, pairs(1.95), { paint: SASH, meet: 0 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  front(wall, glass);
  flank(b, wall, glass);
  verandah(wall);
  street(wall, glass);
  back(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford21: Civic = {
  id: "riddiford-21",
  name: "21 to 25 Riddiford Street",
  osm: 522783933,
  site: [1748870, 5425554, 17.4],
  gone: [{ outline: overhead(LINE), high: 4.4 }],
  create,
};

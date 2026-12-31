import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { awning } from "./newtownFronts";
import { around, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { overhead } from "./riddifordRow";
import { PaneBuilder } from "./shapes";
import { shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 172 Riddiford Street, across from the end of Constable Street: the old
// showroom of Janes & Co., who made furniture, with their name still on the
// raised middle of its parapet and three wide windows under it.
//
// The council's block is behind it, with its two roofs. The front's off
// Alixun's photos of April 2025 on Panoramax, when it had been painted grey,
// and its sizes off the council's aerial photos (2022), when it was yellow.
//
// The name's first letter is hard to read: a G, most likely. Guessed: how the
// shopfront is split up. The clinic's own signs are left out.

const GREY = 0x6e6e6e;
const LINE_PAINT = 0x4c4c4c;
const WHITE = 0xc0c0c0;

/** From the south end to the north; the block goes on a little to the south. */
const LINE: Place[] = [
  [11.84, 0.54],
  [9.6, -10.17],
];

/** How far it stands out: clear of the eaves the council's block has here. */
const OUT = 0.55;

const LENGTH = 10.94;
const MIDDLE: Span = [3.53, 7.33];
const FORWARD = 0.09;

const EAVES: Span = [8.5, 8.92];
const HEAD = 6.98;
const SILL = 5.2;

const foot = (u: number) => -0.02 - u * 0.028;

const box = (u: Span, y: Span): Opening => ({ u, y });

const WINDOWS = [
  box([0.88, 3.58], [SILL, HEAD]),
  box([4.35, 6.65], [SILL, HEAD]),
  box([7.42, 10.1], [SILL, HEAD]),
];

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const y: Span = [3.4, EAVES[0]];
  const [left, middle, right] = WINDOWS;

  b.use(GREY);
  wall.skin([0, MIDDLE[0]], y, 0, [left], -0.2);
  wall.skin([MIDDLE[1], LENGTH], y, 0, [right], -0.2);
  wall.skin(MIDDLE, y, FORWARD, [middle], -0.2);

  for (const [u, side] of [
    [MIDDLE[0], -1],
    [MIDDLE[1], 1],
  ])
    wall.face(
      [
        [u, y[0], 0],
        [u, y[0], FORWARD],
        [u, y[1], FORWARD],
        [u, y[1], 0],
      ],
      [side, 0, 0]
    );

  // The end piers stand out as far as the middle does.
  for (const u of [
    [0, 0.42],
    [LENGTH - 0.42, LENGTH],
  ] satisfies Span[])
    wall.block(u, y, FORWARD, 0, "upright");

  for (const [i, hole] of WINDOWS.entries()) {
    const [l, r] = hole.u;
    const v = i === 1 ? FORWARD : 0;

    sashes(wall, glass, hole, {
      v: -0.13,
      paint: WHITE,
      meet: 0.52,
      frame: 0.08,
      lit: i ? 0 : 1,
      seed: 172 + i,
    });

    // A narrow light each side of a wide one.
    b.use(WHITE);

    for (const share of [0.27, 0.73])
      patch(wall, around(l + (r - l) * share, 0.035), hole.y, -0.095);

    // The sill, and the line under it with its turned-down ends.
    b.use(shade(GREY, 1.08));
    wall.block([l - 0.08, r + 0.08], [SILL - 0.1, SILL], v + 0.1);
    b.use(LINE_PAINT);
    patch(wall, [l - 0.05, r + 0.05], [SILL - 0.42, SILL - 0.36], v + 0.006);

    for (const u of [l - 0.02, r + 0.02])
      patch(wall, around(u, 0.03), [SILL - 0.6, SILL - 0.36], v + 0.006);
    wall.block(
      [l - 0.05, r + 0.05],
      [HEAD + 0.3, HEAD + 0.36],
      v + 0.05,
      0,
      "hung"
    );
  }
}

function parapet(wall: Elevation) {
  const { b } = wall;
  const [low, high] = EAVES;
  const [l, r] = MIDDLE;

  for (const [along, v, top] of [
    [[0, l], 0, low],
    [[l, r], FORWARD, high],
    [[r, LENGTH], 0, low],
  ] satisfies [Span, number, number][])
    crown(
      wall,
      [
        [along[0], top],
        [along[1], top],
      ],
      EAVES[0] - 0.3,
      [v, -0.8],
      { tone: GREY, cap: LINE_PAINT, lip: 0.05 }
    );

  b.use(0xc8c8c8);

  for (const [text, y] of [
    ["G. JANES & CO.", high - 0.56],
    ["LTD.", high - 0.98],
  ] as const)
    wall.letters(text, [(l + r) / 2, y, FORWARD], 0.27, {
      weight: 0.18,
      depth: 0.05,
    });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, OUT);

  upper(wall, glass);
  parapet(wall);
  b.use(GREY);
  ends(wall, [0, LENGTH], [-0.9, EAVES[0]], 0, -OUT - 0.05);
  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 2.85], across: 2, show: "nothing" },
      { u: [3.1, 4.05], door: true, across: 1 },
      { u: [4.35, 6.5], across: 2, show: "nothing" },
      { u: [6.75, 8.8], across: 2, show: "nothing" },
      { u: [9.1, 10.05], door: true, across: 1 },
    ],
    {
      foot,
      top: 2.35,
      up: 3.45,
      tone: 0x4a4a4a,
      frame: 0xb8b8b8,
      riser: 0.6,
      glow: 0x8c,
      seed: 172,
    }
  );
  awning(wall, [-0.15, LENGTH + 0.15], {
    edge: [3.2, 3.92],
    reach: 2.7,
    board: WHITE,
    beam: 0x5a5a5a,
    deep: 0.14,
    props: [0.1, 4.2, LENGTH - 0.1],
    prop: 0x7c7c7c,
    foot,
  });

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford172: Civic = {
  id: "riddiford-172",
  name: "Old showroom of Janes & Co., 172 Riddiford Street",
  osm: 553203110,
  site: [1748956.5, 5424879.2, 23],
  // The council's verandah, which went on to the south.
  gone: [
    { outline: overhead(LINE, 4), high: 4.6 },
    // Only the lights behind the new front.
    { outline: overhead(LINE, 1), high: -7, dark: true },
  ],
  create,
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, ends, patch, post, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { rod } from "./shopParts";
import { slab } from "./southCubaParts";
import { lamps } from "./upperCubaParts";
import type { Civic } from "./types";
import { flank, level, porchLamp, step, turning } from "./webbCubaParts";

// Lampard Flats, 284 to 286 Cuba Street: two shops with flats over and behind
// them, by William Fielding in 1936. White plaster with a dark ribbed band
// along its parapet, either side of a stepped block, and its name under that.
// Each window has a row of triangles over it.
//
// The council's block is behind it, without its front wall, so the doors can
// be set back. It's off Chris Horwell's photo for Heritage New Zealand (2018),
// and Leonie Maule's (2024) on Wikimedia Commons for what's there now.
//
// Guessed: how far back the doors are.

const WHITE = 0xa2a2a2;
const TRIM = 0xb0b0b0;
const SLATE = 0x5e5e5e;
const BLACK = 0x3e3e3e;
const GREEN = 0x525252;

const LINE: Place[] = [
  [6.75, 9.5],
  [11.54, -1.55],
];

const TOP = 7.2;
const REACH = 2.45;
const EDGE: Span = [2.75, 3.28];
const SOFFIT = 2.82;

/** The middle of the name, of the raised block and of the window under them. */
const MIDDLE = 6.02;

const ground = (u: number) => -0.5 - u * 0.055;

const WINDOWS = [
  { u: [1.63, 3.72], y: [4.02, 5.75], parts: [0.28, 0.73] },
  { u: [5.48, 6.56], y: [3.96, 5.7], parts: [0.5] },
  { u: [8.38, 10.5], y: [3.96, 5.7], parts: [0.28, 0.73] },
] satisfies (Opening & { parts: number[] })[];

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  b.use(WHITE);
  wall.skin([0, length], [2.6, TOP], 0, WINDOWS, -0.2);
  ends(wall, [0, length], [-2, TOP], 0, -0.7);

  for (const { u, y, parts } of WINDOWS) {
    const [l, r] = u;
    sashes(
      wall,
      glass,
      { u, y },
      { v: -0.12, paint: TRIM, meet: 0.67, lit: 0.6, glow: 0x90, frame: 0.07 }
    );
    b.use(TRIM);

    for (const share of parts)
      patch(wall, around(l + (r - l) * share, 0.035), y, -0.085);

    wall.block([l - 0.1, r + 0.14], [y[0] - 0.08, y[0]], 0.09);

    // Its frame steps back twice, and there are triangles over it.
    for (const side of [
      [l - 0.14, l],
      [r, r + 0.14],
    ] satisfies Span[])
      wall.block(side, [y[0], y[1] + 0.06], 0.04, 0, "upright");

    const band: Span = [y[1] + 0.12, y[1] + 0.32];
    const across: Span = [l - 0.16, r + 0.16];
    b.use(SLATE);
    patch(wall, across, band, 0.02);
    b.use(TRIM);

    for (const [low, high] of [
      [band[0] - 0.05, band[0]],
      [band[1], band[1] + 0.05],
    ] satisfies Span[])
      wall.block(across, [low, high], 0.07);

    const n = Math.round((across[1] - across[0]) / 0.21);
    const wide = (across[1] - across[0]) / n;

    for (let i = 0; i < n; i++) {
      const from = across[0] + wide * i;
      sheet(
        wall,
        [
          [from + 0.015, band[0]],
          [from + wide - 0.015, band[0]],
          [from + wide / 2, band[1] - 0.02],
        ],
        0.035
      );
    }
  }

  for (const [text, y] of [
    ["LAMPARD", 6.47],
    ["FLATS", 6.17],
  ] as const) {
    b.use(0x505050);
    wall.letters(text, [MIDDLE, y, 0.012], 0.23, { depth: 0.03, weight: 0.18 });
  }

  // A pipe down each side, from a stepped box.
  for (const u of [0.68, 11.35]) {
    b.use(TRIM);
    wall.block(around(u, 0.17), [6.05, 6.42], 0.2);
    wall.block(around(u, 0.11), [5.92, 6.5], 0.25);
    post(wall, [u, 0.05], [3.2, 5.95], 0.06, [-1, 0, 1]);
  }

  post(wall, [7.28, 0.05], [3.2, 5.3], 0.05, [-1, 0, 1]);
  wall.block(around(7.28, 0.09), [5.25, 5.42], 0.14);
}

function parapet(wall: Elevation) {
  const { b, length } = wall;
  const back = -0.38;

  const steps: [Span, number][] = [
    [[4.98, 6.9], TOP + 0.1],
    [[5.06, 6.72], TOP + 0.36],
  ];

  b.use(WHITE);
  slab(wall, [0, length], [6.6, TOP], [back, 0]);

  for (const [i, [span, high]] of steps.entries())
    slab(wall, span, [6.8, high], [back, 0.03 + i * 0.03]);

  for (const [l, r] of [
    [0.02, steps[0][0][0]],
    [steps[0][0][1], length - 0.02],
  ] satisfies Span[]) {
    b.use(SLATE);
    patch(wall, [l, r], [TOP - 0.36, TOP - 0.02], 0.015);
    b.use(0x9a9a9a);
    wall.row([l, r], [TOP - 0.36, TOP - 0.02], 0.04, 0.165, 0.055);
    b.use(TRIM);
    wall.block([l, r], [TOP - 0.03, TOP + 0.03], 0.08, back - 0.03);
  }
}

function verandah(wall: Elevation) {
  const { b, length } = wall;
  const [l, r]: Span = [-0.02, length + 0.2];
  b.use(0x7c7c7c);
  level(wall, [l, r], EDGE[1] - 0.1, [0, REACH], 1);
  b.use(0x929292);
  level(wall, [l, r], SOFFIT, [0, REACH], -1);
  b.use(0x747474);

  // Its underside is in panels.
  for (let i = 1; i < 9; i++)
    wall.face(
      [
        [l + ((r - l) * i) / 9 - 0.03, SOFFIT - 0.01, 0],
        [l + ((r - l) * i) / 9 + 0.03, SOFFIT - 0.01, 0],
        [l + ((r - l) * i) / 9 + 0.03, SOFFIT - 0.01, REACH],
        [l + ((r - l) * i) / 9 - 0.03, SOFFIT - 0.01, REACH],
      ],
      [0, -1, 0]
    );

  b.use(TRIM);
  wall.block([l, r], EDGE, REACH + 0.04, REACH - 0.05);
  wall.block([l, r], [EDGE[1] - 0.08, EDGE[1]], REACH + 0.1, REACH);

  for (const u of [l + 0.03, r - 0.03])
    wall.block(around(u, 0.03), EDGE, REACH, 0);

  // A fringe of cast iron hangs under it, with gaps.
  b.use(SLATE);

  for (const span of [
    [0.1, 1.7],
    [3.9, 6.8],
    [7.2, r - 0.1],
  ] satisfies Span[]) {
    patch(wall, span, [EDGE[0] - 0.05, EDGE[0]], REACH - 0.02);
    wall.row(span, [EDGE[0] - 0.13, EDGE[0] - 0.05], REACH - 0.02, 0.17, 0.09);
  }

  b.use(TRIM);

  for (const u of [0.24, 1.3, 4.72, 7.5, 11, 11.9])
    rod(wall, [u, 4.42, 0], [u, EDGE[1] - 0.05, REACH - 0.15], 0.035);

  lamps(wall, [0.6, length - 0.6], SOFFIT, 1.1, 3.6);
}

function shops(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const deep = -0.9;
  const up = 2.62;

  const shop = {
    foot: ground,
    top: 1.75,
    over: [1.84, 2.28],
    up,
    tone: BLACK,
    frame: BLACK,
  } as const;

  const left = { ...shop, stall: 0.55, stallTone: WHITE } as const;
  const right = { ...shop, tone: GREEN, stall: 0.62 } as const;

  turning(wall, glass, [0.65, 0], [4.1, 0], left, {
    sheets: 2,
    panes: 6,
    seed: 606,
  });
  turning(wall, glass, [4.1, 0], [4.98, deep], left, { door: true, seed: 608 });
  turning(wall, glass, [6.72, deep], [7.6, -0.4], right, {
    door: true,
    seed: 610,
  });
  turning(wall, glass, [7.6, -0.4], [8.38, 0], right, { seed: 612 });
  turning(wall, glass, [8.38, 0], [10.85, 0], right, {
    panes: 5,
    seed: 614,
  });

  // The Nut Store's board is along the foot of its window.
  b.use(0x828282, 0x202020);
  patch(wall, [8.5, 10.75], [-0.42, -0.04], 0.03);

  b.use(WHITE);
  patch(wall, [0, 0.65], [-2, up], 0);
  patch(wall, [length - 0.55, length], [-2, up], 0);
  b.use(GREEN);
  wall.block([10.85, length - 0.55], [-2, up], 0.04, -0.1);

  // Between the shops, the flats' own door, with letter boxes up one side.
  b.use(WHITE);
  patch(wall, [4.98, 6.72], [-1.8, up], deep);
  b.use(0x6e6e6e);
  patch(wall, [5.5, 6.45], [-0.75, 1.55], deep + 0.03);
  b.use(0x5c5c5c);

  for (let i = 0; i < 6; i++)
    patch(wall, [5.58, 6.37], [-0.62 + i * 0.27, -0.6 + i * 0.27], deep + 0.04);

  b.use(BLACK, 0x606060);
  patch(wall, [5.6, 6.35], [0.98, 1.44], deep + 0.05);
  patch(wall, [5.45, 6.5], [1.66, 2.02], deep + 0.03);
  b.use(0x606060);

  for (let i = 0; i < 6; i++)
    patch(wall, [5.12, 5.32], [-0.5 + i * 0.27, -0.42 + i * 0.27], deep + 0.03);

  b.use(0x8c8c8c);
  level(wall, [4.1, 8.38], 2.4, [deep, 0], -1);
  b.use(0x606060);
  step(wall, [4.1, 8.38], ground(6) + 0.05, [deep, 0.02]);
  b.use(WHITE);
  patch(wall, [4.1, 8.38], [2.4, up], 0.01);
  flank(wall, 0.65, [-2, up], [-0.12, 0], 1);
  porchLamp(wall, 6, 2.4, -0.45);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, 0.05);

  upstairs(wall, glass);
  parapet(wall);
  verandah(wall);
  shops(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const lampardFlats: Civic = {
  id: "lampard-flats",
  name: "Lampard Flats",
  osm: 254945218,
  site: [1748458.9, 5426712.4, 20.5],
  gone: [{ outline: footway(LINE, 2.75), high: 7 }],
  create,
};

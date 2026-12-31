import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { applied, awning, clearOf, flank } from "./courtenayParts";
import { sashes, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 23 Courtenay Place, next to the Paramount: a plain square front of upright
// boards over a kebab shop, with two steel windows in one frame that stands
// out from it.
//
// It's off Alixun's street photos (Panoramax, 2025), with its heights and its
// back's windows off the council's textured survey of 2022. The council's
// block, its roof and its verandah's slab are behind it.
//
// Guessed: the shop's front, which is behind a bus shelter in the photos.

const WALL = 0x727272;
const RAISED = 0x7c7c7c;
const SHADE = 0x4e4e4e;
const WHITE = 0xb4b4b4;
const BOARD = 0x3e3e3e;

const WIDE = 9.05;
const HEAD = 9.74;

const WINDOWS: readonly Opening[] = [
  { u: [1.3, 3.55], y: [5, 7.55] },
  { u: [5.2, 7.5], y: [5, 7.55] },
];

/** How far the two windows stand out from the wall. */
const OUT = 0.3;

function upper(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  b.use(WALL);
  patch(front, [0, WIDE], [3.3, HEAD], 0);
  b.use(SHADE);
  front.row([0.45, WIDE - 0.4], [3.5, 9.42], 0.008, 0.62, 0.022);

  // The smooth panel between the windows, and the shade over it.
  b.use(RAISED);
  patch(front, [WINDOWS[0].u[1], WINDOWS[1].u[0]], [4.9, 7.6], 0.016);

  for (const hole of WINDOWS) {
    b.use(RAISED);
    ends(front, hole.u, [4.9, 7.6], OUT + 0.03);
    sashes(front, glass, hole, {
      v: OUT,
      paint: WHITE,
      meet: 0,
      grid: [3, 3],
      lit: 0.8,
      frame: 0.05,
    });
    b.use(WHITE);
    patch(front, [hole.u[0], hole.u[1]], [6.62, 6.69], OUT + 0.034);
  }

  b.use(RAISED);
  front.block([1.2, 7.6], [7.55, 7.76], OUT + 0.08);
  front.block([1.2, 7.6], [4.8, 5], OUT + 0.12);

  // A cap along its top and down its two ends.
  front.block([-0.03, WIDE + 0.03], [9.46, HEAD], 0.09, -0.3);
  front.block([0, 0.13], [3.5, 9.46], 0.04, 0, "upright");
  front.block([WIDE - 0.13, WIDE], [3.5, 9.46], 0.04, 0, "upright");
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  shops(
    front,
    glass,
    [
      { span: [0.35, 4.3], door: [3.1, 4.2], over: 3, seed: 23 },
      { span: [4.7, 7.4], over: 2, seed: 29 },
      { span: [7.75, 8.75], door: [7.8, 8.7], seed: 31 },
    ],
    {
      foot: () => -0.2,
      top: 2.45,
      tone: 0x5a5a5a,
      frame: 0x484848,
      transom: 0.45,
      back: -0.05,
      v: 0.02,
    }
  );

  const out = 3.66;
  awning(front, [0, WIDE], {
    slab: [2.55, 3.52],
    out,
    tone: BOARD,
    lamps: [2.2, 6.4],
    stays: [
      [0.4, 4.75],
      [WIDE - 0.4, 4.75],
    ],
    stay: 0x5c5c5c,
  });

  // A flue's box, on the verandah's roof.
  b.use(0x6a6a6a);
  front.block([5.6, 6.5], [3.5, 4.15], 0.9, 0.1);
}

export const courtenay23: Civic = {
  id: "courtenay-23",
  name: "23 Courtenay Place",
  osm: 295313325,
  site: [1749230.1, 5427067.8, 3.4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [9.08, -9.3], [0.8, -12.93], 0.05);
    upper(front, glass);
    street(front, glass);
    b.use(WALL);
    flank(front, 0, -1, [-0.7, HEAD], 0, -0.1);
    flank(front, WIDE, 1, [-0.7, HEAD], 0, -0.1);

    const back = clearOf(b, [-6.1, 2.4], [1.8, 5.8], 0.02);

    for (const [i, u] of (
      [
        [1.6, 2.5],
        [4.25, 4.9],
        [6.05, 6.9],
      ] satisfies Span[]
    ).entries())
      applied(
        back,
        glass,
        { u, y: [6.45, 8.3] },
        { paint: 0x9c9c9c, sill: RAISED, rails: [0.5], seed: 60 + i }
      );

    return { solid: b.build(), glass: glass.build() };
  },
};

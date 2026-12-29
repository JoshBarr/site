import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  type Aspect,
  cross,
  facing,
  type Gable,
  verge,
} from "./allSaintsHataitai";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Anthony's Catholic Church on Ludlam Street, Seatoun: a steep-roofed
// church of 1952 in white boards, with a row of windows under each eave, and a
// rounded glass front added since to its end by the corner.
//
// The gables and their crosses are off J H Fearnley's photo of 1978 in
// Wellington City Recollect. The glass front, the porch and the rest are off
// the council's aerial photos of 2022 and 2025, the only pictures found of the
// church as it is now.
//
// Guessed: that the crosses on the gables, and the big one with a slit of
// window beside it, are still there over the new front.

const WHITE = 0xb8b8b8;
const DARK = 0x3a3a3a;
const EDGE = 0x5a5a5a;

const EAST: Aspect = { from: [-5.6, 24.6], right: [0.2218, -0.9751] };
const WEST: Aspect = { from: [1.75, -6.41], right: [-0.2631, 0.9648] };

/** The rounded front, from its east side round to its west. */
const ROUND: Place[] = [
  [3.32, -4.9],
  [3.36, -6.3],
  [2.95, -7.3],
  [2.12, -8.04],
  [1.12, -8.44],
  [0.2, -8.56],
  [-0.62, -8.53],
  [-1.42, -8.04],
  [-2.03, -7.43],
  [-2.53, -6.42],
];

const GABLE: Gable = { middle: 3.78, top: 8.74, pitch: 1.6, reach: 3.95 };

/** The rounded front's glass, three panes high between white posts. */
function round(b: ModelBuilder, glass: PaneBuilder) {
  for (let i = 1; i < ROUND.length; i++) {
    const e = new Elevation(b, ROUND[i - 1], ROUND[i]);
    const hole = { u: [0.05, e.length - 0.05], y: [0.42, 2.46] } as const;

    e.glaze(glass, hole, {
      v: 0.08,
      across: e.length > 1.2 ? 2 : 1,
      rise: 0.68,
      lit: 1,
      glow: 0x74,
      seed: i,
    });
    b.use(WHITE);
    e.block([-0.05, 0.06], [-0.3, 2.5], 0.12, 0, "upright");
    e.block([-0.03, e.length + 0.03], [0.32, 0.42], 0.13);

    for (const y of [1.08, 1.76])
      e.block(hole.u, [y, y + 0.05], 0.1, 0.06, "hung");

    e.block([-0.12, e.length + 0.12], [2.52, 2.8], 0.36, 0);
  }

  // The last post.
  const e = new Elevation(b, ROUND[8], ROUND[9]);

  b.use(WHITE);
  e.block([e.length - 0.06, e.length + 0.05], [-0.3, 2.5], 0.12, 0, "upright");
}

/** Both gables: white boards along their edges, and the crosses. */
function gables(b: ModelBuilder) {
  const north = new Elevation(b, [2, 0.2], [-5.3, -1.8]);
  const { middle, top } = GABLE;

  b.use(WHITE);
  verge(north, GABLE, { down: 0.24, wide: 0.17, v: 0.24, back: 0.02 });
  b.use(EDGE);
  verge(north, GABLE, { down: 0.05, wide: 0.07, v: 0.28, back: -0.05 });

  // The tall slit of window, and the cross in front of it.
  b.use(DARK, 0x585858);
  north.block([middle + 0.12, middle + 0.4], [3.7, 7.05], 0.03, 0);
  b.use(WHITE);
  north.block([middle + 0.4, middle + 0.47], [3.6, 7.12], 0.08);
  north.block([middle + 0.1, middle + 0.47], [7.05, 7.12], 0.08);

  for (const y of [4.5, 5.2, 6.6])
    north.block([middle + 0.12, middle + 0.4], [y, y + 0.05], 0.06, 0, "hung");

  north.block([middle - 0.13, middle + 0.13], [3.5, 7.2], 0.3, 0.02);
  north.block([middle - 0.92, middle + 0.92], [5.95, 6.2], 0.31, 0.05);

  const south = new Elevation(b, [-10.9, 22.1], [-4.1, 23.9]);

  b.use(WHITE);
  verge(
    south,
    { ...GABLE, middle: 3.52, reach: 3.4 },
    { down: 0.24, wide: 0.17, v: 0.24, back: 0.02 }
  );

  for (const [e, u] of [
    [north, middle],
    [south, 3.52],
  ] satisfies [Elevation, number][])
    cross(e, [u, top - 0.05], 0.72, {
      v: 0.1,
      back: 0.02,
      half: 0.045,
      arm: 0.21,
    });
}

/** The gutters over the long rows of windows, and the porch on the street. */
function sides(b: ModelBuilder) {
  b.use(WHITE);

  for (const [aspect, out, along] of [
    [EAST, 3.4, [5, 21.8]],
    [WEST, 6.21, [10, 26.7]],
  ] satisfies [Aspect, number, Span][]) {
    const e = facing(b, aspect, out);

    b.use(WHITE);
    e.block(along, [4.34, 4.5], 0.36, 0.1);
    b.use(EDGE);
    e.block(along, [2.6, 2.68], 0.06);
  }

  // The porch's roof goes out over the way in, on thin posts.
  const porch = new Elevation(b, [4.28, 4.55], [4.62, 0.05]);

  b.use(WHITE);
  porch.block([0, porch.length], [2.42, 2.72], 0.06, -0.12);

  for (const u of [0.1, porch.length / 2, porch.length - 0.1])
    porch.block([u - 0.06, u + 0.06], [-0.9, 2.42], 0, -0.12, "upright");

  // The corners of the wing beyond it, and the edge of its roof.
  const wing = new Elevation(b, [4.36, -0.3], [4.86, -2.7]);

  wing.block([0, wing.length], [2.6, 2.84], 0.2, -0.1);

  const hall = facing(b, WEST, 7.81);

  hall.block([1.2, 10], [2.64, 2.86], 0.28, -0.1);
  hall.block([26.8, 31.7], [3.14, 3.34], 0.24, -0.1);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  round(b, glass);
  gables(b);
  sides(b);

  return { solid: b.build(), glass: glass.build() };
}

export const stAnthonysSeatoun: Civic = {
  id: "stAnthonysSeatoun",
  name: "St Anthony’s Catholic Church, Seatoun",
  osm: 352522012,
  site: [1753189, 5423649.5, 8.8],
  create,
};

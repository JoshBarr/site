import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  barges,
  clad,
  cross,
  framed,
  type Gable,
  lancet,
  light,
  oblong,
  rim,
  ruled,
  strip,
  vent,
  verge,
} from "./chapelParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Luke's Anglican Church, Wadestown: a red brick church of 1909 by Frederick
// de Jersey Clere, strengthened in 2024, with the white parish centre of 2004
// built on behind it.
//
// The chancel's gable with its three lights in one arch, the porch and the
// windows down the side are off a photo of 1957 in the parish's jubilee history
// (Wellington City Libraries) and the parish's own poster of 2024, which has the
// porch's white slats and frames as they are now. Where everything is, the five
// lights in the far gable and the parish centre are off the council's aerial
// photos of 2022.
//
// Guessed: the tracery of the big window as it is today, and the parish
// centre's window frames.

const WHITE = 0xc4c4c4;
const FRAME = 0xb8b8b8;
const EDGE = 0x8c8c8c;
const HEADS = 0x545454;
const BRICK = 0x5c5c5c;
const STONE = 0xacacac;
const BOARDS = 0xb4b4b4;
const JOINT = 0x909090;
const IRON = 0x444444;
const NOTICE = 0xc8c8c8;

const BARGE = { wide: 0.24, paint: WHITE, edge: EDGE };

const CHANCEL: Gable = {
  middle: -6.18,
  top: 7.92,
  pitch: 1.21,
  reach: 3.35,
  out: 0.1,
};

const PORCH: Gable = {
  middle: 9.08,
  top: 6.34,
  pitch: 1.22,
  reach: 2.2,
  out: 0.1,
};

const NAVE: Gable = {
  middle: -6.02,
  top: 9.3,
  pitch: 1.27,
  reach: 4.1,
  out: 0.08,
};

/** A white window in the brick, under an arch of bricks on end. */
function window(e: Elevation, glass: PaneBuilder, hole: Opening, glow = 0x80) {
  const [l, r] = hole.u;
  const middle = (l + r) / 2;
  const [sill, top] = hole.y;
  const spring = top - (hole.rise ?? 0);

  e.b.use(HEADS);
  e.band(
    head({
      ...hole,
      u: [l - 0.07, r + 0.07],
      y: [sill, top + 0.07],
      rise: (hole.rise ?? 0) + 0.07,
    }),
    0.2,
    0.03
  );
  framed(e, glass, hole, { paint: FRAME, wide: 0.07, out: 0.07, glow });

  // Its bars, up the middle to the arch and across.
  e.b.use(FRAME);
  strip(e, [middle - 0.018, middle + 0.018], [sill, spring + 0.1], 0.085);

  for (const y of [sill + (spring - sill) * 0.48, spring])
    strip(e, [l, r], [y - 0.02, y + 0.02], 0.085);
}

/** The gables by the road: the chancel, and the nave's over it. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [11.02, 12.95], [12.8, 6.62]);

  barges(e, CHANCEL, BARGE);
  vent(e, { ...CHANCEL, top: CHANCEL.top - 0.42 }, 6.62, { paint: WHITE });

  // Three lights under one wide arch of pale stone.
  const outer: Opening = {
    u: [-7.36, -5],
    y: [3.36, 6.12],
    rise: 1.5,
    pointed: true,
  };

  b.use(STONE);
  e.shape(
    [[outer.u[0], 3.36], [outer.u[1], 3.36], ...head(outer).toReversed()],
    0.03
  );
  b.use(WHITE);
  rim(e, outer, 0.1, 0.1);
  e.block([-7.54, -4.82], [3.2, 3.36], 0.16);

  for (const [u, top] of [
    [-6.88, 5.02],
    [-6.18, 5.78],
    [-5.48, 5.02],
  ]) {
    const hole = lancet(u, 0.54, [3.5, top], 0.5);

    light(e, glass, hole, { v: 0.08, glow: 0x98 });
    b.use(FRAME);
    rim(e, hole, 0.05, 0.12, 0.03);

    for (let y = 3.95; y < top - 0.5; y += 0.45)
      strip(e, [u - 0.27, u + 0.27], [y - 0.012, y + 0.012], 0.095);
  }

  b.use(NOTICE);
  e.block([-5.08, -3.86], [1.56, 2.52], 0.06);
  b.use(0x5a5a5a);

  for (const y of [2.3, 2.12, 1.96, 1.8, 1.68])
    strip(e, [-4.9, y > 2.2 ? -4.1 : -4.3], [y, y + 0.05], 0.066);

  // The white edges of the low roofs that lean on it each side.
  const left = ruled(b, [9.65, 15.55], [10.81, 12.6]);
  const right = ruled(b, [12.55, 6.63], [13.01, 3.85]);

  b.use(WHITE);
  verge(
    left,
    [
      [-10.98, 2.36],
      [-7.9, 4],
    ],
    0.2,
    0.1,
    0
  );
  verge(
    right,
    [
      [-4.47, 4],
      [-1.6, 2.24],
    ],
    0.2,
    0.1,
    0
  );

  for (const u of [-3.07, -2.71])
    framed(right, glass, lancet(u, 0.24, [1.5, 2.56], 0.22), {
      paint: FRAME,
      wide: 0.05,
      across: 1,
      glow: 0x60,
    });

  const over = ruled(b, [4.81, 11.29], [6.96, 3.81]);
  barges(over, { ...NAVE, reach: 3.5 }, BARGE);
}

/** The long side over the garden, and the porch. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [-8.57, 8.41], [3.62, 11.92]);

  for (const [i, u] of [-4.48, -1.12, 2.08, 5.42].entries())
    window(e, glass, lancet(u, 0.5, [1.95, 3.42], 0.44), 0x74 + (i % 3) * 12);

  b.use(WHITE);
  e.block([-5.9, 6.6], [3.6, 3.72], 0.14, 0.02);

  const porch = ruled(b, [2.92, 14.05], [7, 15.3]);
  barges(porch, PORCH, BARGE);
  vent(porch, { ...PORCH, top: PORCH.top - 0.42 }, 5.14, { paint: WHITE });
  window(porch, glass, lancet(9.1, 0.52, [2.1, 4.3], 0.46), 0x88);

  // The blind arch in the end of the low part to the west.
  const annexe = ruled(b, [-11.38, 7.6], [-8.59, 8.48]);
  const arch: Opening = { u: [-7.66, -6.56], y: [0.62, 3], rise: 0.52 };

  b.use(WHITE);
  annexe.shape(
    [[arch.u[0], 0.62], [arch.u[1], 0.62], ...head(arch).toReversed()],
    0.04
  );
  b.use(HEADS);
  annexe.band(head(arch), 0.2, 0.05);
}

/** The far gable, with a row of five lights and the cross over it. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [-6.94, -0.19], [-9.27, 7.88]);
  const gable = { ...NAVE, middle: 5.98, reach: 4.1 };

  barges(e, gable, BARGE);

  for (const u of [4.8, 5.42, 6.04, 6.66, 7.28])
    framed(e, glass, lancet(u, 0.32, [5.55, 6.78], 0.28), {
      paint: FRAME,
      wide: 0.06,
      across: 1,
      glow: 0x74,
    });

  b.use(IRON);
  cross(e, [5.98, 9.25, -0.1], { high: 1.15, wide: 0.55, half: 0.028 });

  const low = ruled(b, [-8.93, -0.52], [-11.38, 7.6]);

  for (const u of [3.85, 5.35, 6.85])
    framed(low, glass, lancet(u, 0.3, [1.35, 2.5], 0.26), {
      paint: FRAME,
      wide: 0.05,
      across: 1,
      glow: 0x60,
    });
}

/** The parish centre: white boards over a brick foot. */
function centre(b: ModelBuilder, glass: PaneBuilder) {
  const white = { paint: BOARDS, joint: JOINT, frame: WHITE };
  const road = ruled(b, [14.36, 1.3], [16.72, -6.59]);
  const doors: Span = [5.5, 6.84];

  clad(road, glass, [2.9, 11.09], [1.02, 2.84], {
    ...white,
    holes: [
      oblong(doors, [1.12, 2.78]),
      oblong([7.44, 7.72], [2.3, 2.76]),
      oblong([7.92, 8.2], [2.3, 2.76]),
    ],
  });
  b.use(BRICK);

  for (const u of [5.28, 7.06])
    road.block([u - 0.13, u + 0.13], [-1.5, 2.84], 0.1, 0.03);

  b.use(WHITE);
  road.block([2.9, 11.09], [0.84, 1], 0.09);
  road.block([2.9, 11.09], [0.48, 0.6], 0.07);

  const back = ruled(b, [-0.79, -12.46], [-3.85, -1.92]);

  clad(back, glass, [-11.74, -0.78], [0.4, 3.5], {
    ...white,
    holes: [
      oblong([-10, -7.5], [1.46, 2.86]),
      oblong([-4.9, -2.3], [1.46, 2.86]),
    ],
    glazing: { across: 3 },
  });

  const side = ruled(b, [11.08, -9.02], [-0.8, -12.46]);
  clad(side, glass, [-8.12, 4.22], [0.84, 3.5], { ...white });

  const end = ruled(b, [16.72, -6.59], [10.88, -8.34]);
  clad(end, glass, [-14.11, -8.04], [0.4, 2.85], { ...white });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  east(b, glass);
  south(b, glass);
  west(b, glass);
  centre(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stLukesWadestown: Civic = {
  id: "stLukesWadestown",
  name: "St Luke’s Anglican Church, Wadestown",
  osm: 625227165,
  site: [1748735.1, 5430702, 127.1],
  create,
};

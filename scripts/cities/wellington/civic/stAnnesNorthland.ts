import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  barges,
  boards,
  buttress,
  clad,
  cross,
  framed,
  type Gable,
  gableWall,
  lancet,
  lantern,
  oblong,
  over,
  rim,
  ruled,
  strip,
  verge,
} from "./chapelParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Anne's Anglican Church, Northland: a small red brick church of 1933, the
// Ward Memorial, with a square tower at its side, and the older white timber
// hall that a glass way in now joins to it.
//
// The tower's door, lantern and notice, the vestry and the hall's windows and
// gable are off the photo on the cover of a study of the hall by Bertram and
// Cordery, 2009, whose plans show the cross and the way in. The lancets, the
// buttresses and all of the sizes are off the council's aerial photos of 2022.
//
// Guessed: the hinges' curls, and the windows on the side of the altar's bay
// that a tree hides, which are as those opposite.

const BRICK = 0x5e5e5e;
const ARCH = 0x4c4c4c;
const STONE = 0xa8a8a8;
const FRAME = 0xb0b0b0;
const BOARDS = 0xb6b6b6;
const JOINT = 0x949494;
const TRIM = 0xc4c4c4;
const SASH = 0x808080;
const EDGE = 0x666666;
const DOOR = 0x666666;
const GROOVE = 0x4a4a4a;
const IRON = 0x3a3a3a;

const BARGE = { wide: 0.24, paint: TRIM, edge: EDGE };

/** A lancet in the brick, with a pale frame and sill. */
const light = (
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  glow = 0x70
) => {
  e.b.use(ARCH);
  rim(
    e,
    {
      ...hole,
      u: [hole.u[0] - 0.05, hole.u[1] + 0.05],
      y: [hole.y[0], hole.y[1] + 0.05],
    },
    0.16,
    0.03
  );
  framed(e, glass, hole, {
    paint: FRAME,
    wide: 0.05,
    out: 0.06,
    glow,
    leads: 0.21,
    sill: 0.1,
  });
};

/** A plank door under a pointed arch of brick, in steps. */
function door(e: Elevation, u: number, [foot, top]: Span, wide: number) {
  const { b } = e;
  const hole = lancet(u, wide, [foot, top], wide * 0.86);
  const line = head(hole);

  b.use(DOOR);
  e.face(
    [[hole.u[0], foot], [hole.u[1], foot], ...line.toReversed()].map(
      ([x, y]) => [x, y, 0.03] as const
    ),
    [0, 0, 1]
  );
  b.use(GROOVE);

  for (const k of [-0.25, 0, 0.25])
    strip(
      e,
      [u + k * wide - 0.01, u + k * wide + 0.01],
      [foot, top - Math.abs(k) * wide - 0.12],
      0.036
    );

  // Long hinges that part at their ends.
  b.use(IRON);

  for (const k of [0.2, 0.62]) {
    const y = foot + (top - foot) * k;

    for (const side of [-1, 1]) {
      const [near, far] = [0.47, 0.12].map((x) => u + side * x * wide);

      strip(
        e,
        [Math.min(near, far), Math.max(near, far)],
        [y - 0.03, y + 0.03],
        0.045
      );
      strip(
        e,
        [far + side * 0.1 - 0.03, far + side * 0.1 + 0.03],
        [y - 0.13, y + 0.13],
        0.045
      );
    }
  }

  b.use(BRICK);
  rim(e, hole, 0.14, 0.07);
  b.use(ARCH);
  rim(
    e,
    {
      ...hole,
      u: [hole.u[0] - 0.14, hole.u[1] + 0.14],
      y: [foot, top + 0.16],
      rise: wide * 0.86 + 0.16,
    },
    0.14,
    0.12
  );
}

/** Between the ends of the tower's foot, for its door. */
const DOORWAY: Span = [-5.28, -3.42];

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const sides = [
    [ruled(b, [6.81, 6.58], [6.98, 2.67]), [-6.3, -2.38], -4.4],
    [ruled(b, [6.98, 2.67], [3.02, 2.51]), [-7.08, -3.12], -5.13],
    [ruled(b, [2.87, 6.42], [6.82, 6.57]), [3.12, 7.08], 4.98],
  ] satisfies [Elevation, Span, number][];

  for (const [e, [l, r], u] of sides) {
    light(e, glass, lancet(u, 0.42, [5.62, 7.68], 0.38), 0x60);

    // The coping, and the pale corbels under it.
    b.use(STONE);
    e.block([l - 0.06, r + 0.06], [9.26, 9.46], 0.08);

    for (const k of [0.2, 0.8])
      e.block(
        [l + (r - l) * k - 0.13, l + (r - l) * k + 0.13],
        [9.02, 9.26],
        0.07
      );

    // Its foot stops either side of the door.
    const foot: Span[] =
      e === sides[0][0]
        ? [
            [l, DOORWAY[0]],
            [DOORWAY[1], r],
          ]
        : [[l, r]];

    for (const [p, q] of foot) {
      b.use(BRICK);
      e.block([p - 0.1, q + 0.1], [-1.4, 0.26], 0.12);
      b.use(STONE);
      e.moulding(
        [p - 0.13, q + 0.13],
        [
          [0.15, 0.24],
          [0.15, 0.3],
          [0, 0.42],
        ]
      );
    }
  }

  const [[e]] = sides;
  door(e, -4.35, [-0.12, 2.72], 1.02);
  b.use(STONE);

  for (let i = 0; i < 4; i++)
    e.block(
      [DOORWAY[0] + 0.12 - i * 0.06, DOORWAY[1] - 0.12 + i * 0.06],
      [-1.2, -0.12 - i * 0.18],
      0.35 + i * 0.28
    );

  lantern(e, [-4.1, 4.2], IRON);

  // The notice in its case.
  b.use(TRIM);
  e.block([-5.97, -5.31], [1.14, 2.02], 0.08);
  b.use(SASH);
  strip(e, [-5.91, -5.37], [1.2, 1.96], 0.085);
}

function church(b: ModelBuilder, glass: PaneBuilder) {
  const east = ruled(b, [2.68, 11.41], [3.63, -4.72]);
  const west = ruled(b, [-5.63, -5.26], [-6.58, 10.87]);
  const pier = { paint: BRICK, cap: STONE };

  for (const [i, u] of [-1.08, -0.4, 1.22, 2.05].entries())
    light(east, glass, lancet(u, 0.4, [1.36, 2.9], 0.36), 0x68 + (i % 2) * 14);

  for (const u of [-1.95, 0.42, 2.72]) buttress(east, u, [-0.8, 3.2], pier);

  for (const [i, u] of [-2.14, -1.36, 0.36, 1.14].entries())
    light(west, glass, lancet(u, 0.42, [1.36, 3], 0.36), 0x68 + (i % 2) * 14);

  for (const u of [-2.95, -0.5, 1.98]) buttress(west, u, [-0.8, 3.7], pier);

  b.use(TRIM);
  east.block([-2.2, 2.9], [4.1, 4.28], 0.16);
  west.block([-5, 4.7], [4.12, 4.3], 0.16);

  // The gable over the way in, with its cross.
  const north = ruled(b, [3.63, -4.72], [-5.63, -5.26]);

  b.use(TRIM);
  verge(
    north,
    [
      [-3.45, 4.26],
      [1.02, 8.2],
      [5.95, 4.3],
    ],
    0.28,
    0.1,
    0
  );
  light(north, glass, lancet(1.22, 0.32, [5.6, 6.5], 0.3), 0x60);
  b.use(IRON);
  cross(north, [1.02, 8.15, -0.06], { high: 0.95, wide: 0.5, half: 0.035 });

  // The altar's bay, that has five sides.
  for (const [e, u] of [
    [ruled(b, [-3.11, 13.57], [-0.55, 13.7]), -1.14],
    [ruled(b, [-0.55, 13.7], [1.34, 12.19]), -7.75],
    [ruled(b, [-4.93, 11.58], [-3.11, 13.57]), 6.53],
  ] satisfies [Elevation, number][])
    for (const k of [-0.36, 0.36])
      light(e, glass, lancet(u + k, 0.4, [1.9, 3.14], 0.33), 0x78);
}

function vestry(b: ModelBuilder, glass: PaneBuilder) {
  const south = ruled(b, [3.51, -2.7], [5.83, -2.59]);
  const east = ruled(b, [5.83, -2.59], [5.95, -5.09]);

  door(south, 4.52, [0.02, 2.5], 0.84);
  light(east, glass, lancet(4.12, 0.42, [1.45, 3.02], 0.36), 0x80);
  lantern(south, [5.35, 3.1], IRON);

  for (const [e, l, r] of [
    [south, 3.38, 5.7],
    [east, 2.86, 5.36],
  ] as const) {
    b.use(STONE);
    e.block([l - 0.05, r + 0.05], [4.16, 4.36], 0.08);
    e.block([e === south ? 5.22 : l - 0.05, r + 0.05], [0.1, 0.22], 0.1);
  }

  // The flat white roof of the way in, past the hall's corner.
  const link = ruled(b, [6.81, -5.35], [6.92, -7.84]);

  b.use(TRIM);
  link.block([5.6, 8.2], [3.26, 3.56], 0.14);
}

const HALL: Gable = {
  middle: 1.45,
  top: 7.1,
  pitch: 0.8,
  reach: 3.55,
  out: 0.3,
};

function hall(b: ModelBuilder, glass: PaneBuilder) {
  const east = ruled(b, [5.26, -7.92], [5.93, -20.17]);

  clad(east, glass, [8.24, 20.5], [-2.6, 4.34], {
    paint: BOARDS,
    joint: JOINT,
    every: 0.22,
    frame: SASH,
    holes: [11.15, 14.3, 17.35].map((u) =>
      oblong([u - 0.46, u + 0.46], [1.78, 4])
    ),
    glazing: { across: 2, rise: 1.11 },
  });
  b.use(TRIM);
  east.block([8.24, 8.4], [-1.5, 4.3], 0.06);
  east.block([20.34, 20.5], [-2.6, 4.3], 0.06);
  east.block([8.1, 20.7], [4.24, 4.4], 0.3);

  // The end by the church: a post and a collar out under its peak, and a spike.
  const south = ruled(b, [-1.5, -8.29], [5.26, -7.92]);

  b.use(BOARDS);
  gableWall(south, { ...HALL, top: HALL.top - 0.04 }, [-1.94, 4.81], 3.5, 0.03);
  boards(
    south,
    [3.5, 6.7],
    (y) => {
      const half = Math.min((HALL.top - 0.1 - y) / HALL.pitch, 3.35);

      return [HALL.middle - half, HALL.middle + half];
    },
    { paint: JOINT, every: 0.22, v: 0.036 }
  );
  barges(south, HALL, { ...BARGE, back: 0.03 });
  b.use(TRIM);
  south.block([1.39, 1.51], [5.7, 7.05], 0.3, 0.18);
  south.block([0.35, 2.55], [5.94, 6.06], 0.29, 0.19);
  b.use(0x9c9c9c);
  south.block([1.42, 1.48], [7, 7.95], 0.28, 0.22);
  south.block([1.37, 1.53], [7.24, 7.32], 0.33, 0.17);

  b.use(BOARDS);
  over(
    b,
    [
      [5.93, 4.39, -20.17],
      [2.57, 7.06, -20.36],
      [-0.83, 4.4, -20.54],
      [-0.83, -2, -20.54],
      [5.93, -2.6, -20.17],
    ],
    [0.05, 0, -1]
  );

  const north = ruled(b, [5.93, -20.17], [-0.83, -20.54]);

  barges(
    north,
    { middle: -1.49, top: 7.1, pitch: 0.79, reach: 3.5, out: 0.12 },
    { ...BARGE, back: 0 }
  );

  // The new rooms behind it, seen from their two ends.
  b.use(BOARDS);
  over(
    b,
    [
      [-1.92, 5.56, -15.49],
      [-7.1, 6.24, -15.91],
      [-7.1, 0.4, -15.9],
      [-1.93, 0.4, -15.49],
    ],
    [0.08, 0, -1]
  );
  over(
    b,
    [
      [-2.31, 3.4, -8.75],
      [-2.31, 5.56, -8.75],
      [-7.54, 6.25, -9.17],
      [-7.54, 3.3, -9.17],
    ],
    [-0.08, 0, 1]
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  tower(b, glass);
  church(b, glass);
  vestry(b, glass);
  hall(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stAnnesNorthland: Civic = {
  id: "stAnnesNorthland",
  name: "St Anne’s Anglican Church, Northland",
  osm: 260822637,
  site: [1747216.3, 5428326.9, 155.6],
  create,
};

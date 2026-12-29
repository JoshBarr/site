import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { block, face, on, panesOn, share, upright, wallFrom } from "./faces";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Pipitea Marae's meeting house, at the end that faces its court: a broad gable
// with dark boards along its slopes and a post at each side, and under it a
// pale wall with a dark batten at every joint, one door and one window.
//
// The outline, the roof, the boards and the posts are the council's 2022
// model's, and are only given their darkness here. The wall is measured off a
// photo of 2019 on Wikimedia Commons, taken from above the court at dusk, and
// checked against the council's own photo of that end and the Architecture Now
// site's photos (about 2014), taken in the court and under the porch. The rails
// under the roof and the two posts at the wall's right end are off those.
//
// The boards, posts, door and window frames and the figure at the top are all
// carved. They're left plain on purpose: this shows where they are and how big,
// and isn't a likeness of the carving. The figure's height is off the same
// photo. The other sides are as the council's model has them.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

/** Where that is, NZTM and above the sea. */
const MARAE = [1749150.3, 5429025.8, 3.1] as const;

/** The wall under the porch, the line of the gable, and the wing past it. */
const WALL = wallFrom([19.79, -9.58], [3.51, -20.99]);
const GABLE = wallFrom([23.11, -9.19], [3.03, -23.25]);
const WING = wallFrom([1.01, -17.42], [-4, -21]);

/** The court, and how far along the gable its top is. */
const COURT = 1.75;
const MIDDLE = 12.2;
const RIDGE = 11.97;

/** Where the wall meets the roof: how far along, and how high. */
const SLOPE = [
  [0, 6.16],
  [9.22, 11.38],
  [15.14, 7.97],
  [WALL.length, 5.27],
] as const;

/** One for each joint between the wall's sheets. */
const BATTENS = share(0, WALL.length, 17);
const DOOR = [6.84, 8.43] as const;
const WINDOW = [10.3, 11.95] as const;

// Greys.
const PALE = 0xd2d2d2;
const RED = 0x474747;
const DARK = 0x3a3a3a;
const VENT = 0x6e6e6e;
const FLOOR = 0x5e5e5e;
const TRIM = 0xc0c0c0;

function roofAt(t: number) {
  for (let i = 1; i < SLOPE.length; i++) {
    const [[from, low], [to, high]] = [SLOPE[i - 1], SLOPE[i]];

    if (t <= to) return low + ((high - low) * (t - from)) / (to - from);
  }

  return SLOPE[SLOPE.length - 1][1];
}

/** Part of the wall from the ground to the roof. */
function strip(b: ModelBuilder, left: number, right: number, off: number) {
  const at = (t: number, y: number): Vec => upright(on(WALL, t, off), y);

  b.quad(
    upright(on(WALL, (left + right) / 2, -3), 4),
    at(left, COURT - 0.6),
    at(right, COURT - 0.6),
    at(right, roofAt(right) - 0.03),
    at(left, roofAt(left) - 0.03)
  );
}

function wall(b: ModelBuilder) {
  b.use(PALE);
  const joints = [...BATTENS, SLOPE[1][0]].sort((p, q) => p - q);

  for (let i = 1; i < joints.length; i++)
    strip(b, joints[i - 1], joints[i], 0.03);
  b.use(RED);

  for (const t of BATTENS.slice(1, -1)) strip(b, t - 0.05, t + 0.05, 0.06);
  b.use(VENT);

  for (const t of [5.23, 13.4])
    face(b, WALL, [t - 0.43, t + 0.43], [6.3, 7.6], 0.05);
}

/** The pale underside of the roof over the porch, with rails down its slopes. */
function soffit(b: ModelBuilder) {
  const lay = (near: number, far: number, drop: number) => {
    for (let i = 1; i < SLOPE.length; i++) {
      const [[from, low], [to, high]] = [SLOPE[i - 1], SLOPE[i]];

      b.quad(
        upright(on(WALL, (from + to) / 2, (near + far) / 2), 20),
        upright(on(WALL, from, near), low - drop),
        upright(on(WALL, to, near), high - drop),
        upright(on(WALL, to, far), high - drop),
        upright(on(WALL, from, far), low - drop)
      );
    }
  };

  b.use(0xc6c6c6);
  lay(0.03, 2.05, 0.04);
  b.use(RED);

  for (const off of [0.4, 0.85, 1.3, 1.75]) lay(off, off + 0.07, 0.07);

  // Two broad posts on the wall, at its low end by the road.
  const { length } = WALL;

  for (const t of [length - 1.75, length - 0.75])
    block(b, WALL, [t - 0.2, t + 0.2], [COURT, roofAt(t) - 0.1], [0.03, 0.16]);
}

/** The door and the window, in their deep frames, and the benches by them. */
function openings(b: ModelBuilder, glass: PaneBuilder) {
  const [doorHead, sill, windowHead] = [COURT + 2.45, COURT + 0.9, COURT + 2.1];

  for (const [[left, right], low, high] of [
    [DOOR, COURT, doorHead],
    [WINDOW, sill, windowHead],
  ] as const) {
    b.use(TRIM);
    face(b, WALL, [left - 0.08, right + 0.08], [low, high + 0.08], 0.075);
    b.use(RED);

    for (const [from, to] of [
      [left - 0.42, left - 0.08],
      [right + 0.08, right + 0.42],
    ] as const)
      block(b, WALL, [from, to], [low, high + 0.1], [0.03, 0.24]);
    const ends = [left - 0.62, right + 0.62] as const;
    block(b, WALL, ends, [high + 0.08, high + 0.66], [0.03, 0.32]);
  }

  b.use(RED);
  const [left, right] = WINDOW;
  const ends = [left - 0.5, right + 0.5] as const;
  block(b, WALL, ends, [sill - 0.26, sill - 0.04], [0.03, 0.34]);
  // Two leaves, dark, with glass above.
  b.use(DARK);
  face(b, WALL, DOOR, [COURT, doorHead], 0.09);
  const leaves = share(DOOR[0] + 0.08, DOOR[1] - 0.08, 2);
  const over = { off: 0.115, glow: 0x606060 };
  panesOn(b, glass, WALL, leaves, [COURT + 1.4, doorHead - 0.15], over);
  panesOn(b, glass, WALL, [...WINDOW], [sill, windowHead], over);
  b.use(RED);

  for (const [from, to] of [
    [0.6, 3.05],
    [3.75, 6.1],
    [9, 18.7],
  ]) {
    block(b, WALL, [from, to], [COURT + 0.38, COURT + 0.46], [0.08, 0.48]);
    const legs = Math.round((to - from) / 1.2);

    for (const t of share(from + 0.15, to - 0.15, legs))
      block(b, WALL, [t - 0.04, t + 0.04], [COURT, COURT + 0.38], [0.1, 0.44]);
  }
}

/** The boards down the slopes, the posts, and the pole and figure between. */
function gable(b: ModelBuilder) {
  const { length } = GABLE;
  b.use(RED);

  for (const [t, y] of [
    [0, 4.83],
    [length, 4.78],
  ]) {
    const inside = upright(on(GABLE, (t + MIDDLE) / 2, -3), 8);

    // Its face, and its edge along the top.
    b.quad(
      inside,
      upright(on(GABLE, t, 0.03), y - 1),
      upright(on(GABLE, MIDDLE, 0.03), RIDGE - 1),
      upright(on(GABLE, MIDDLE, 0.03), RIDGE + 0.03),
      upright(on(GABLE, t, 0.03), y + 0.03)
    );
    b.quad(
      upright(on(GABLE, (t + MIDDLE) / 2, 0), 0),
      upright(on(GABLE, t, 0.03), y + 0.03),
      upright(on(GABLE, MIDDLE, 0.03), RIDGE + 0.03),
      upright(on(GABLE, MIDDLE, -0.18), RIDGE + 0.03),
      upright(on(GABLE, t, -0.18), y + 0.03)
    );
  }

  for (const t of [2.6, 21.9]) {
    block(b, GABLE, [t - 0.45, t + 0.45], [COURT - 0.8, 7.17], [-0.3, 0.3]);
    block(b, GABLE, [t - 0.6, t + 0.6], [COURT - 0.8, 2.4], [-0.35, 0.42]);
  }

  // The porch's floor, as the ground falls away to the road at one end.
  b.use(FLOOR);
  block(b, GABLE, [1.9, 22.6], [-2.4, COURT + 0.02], [-2.1, 0.55]);
  b.use(RED);

  const [x, z] = on(GABLE, MIDDLE, -0.1);
  b.cylinder([x, COURT - 0.3, z], [x, 11, z], 0.075);
  b.loft(
    [
      [10.7, 0.22],
      [12.3, 0.25],
      [13.7, 0.19],
    ].map(([y, half]): Vec[] => [
      upright(on(GABLE, MIDDLE - half, 0.06 - half), y),
      upright(on(GABLE, MIDDLE - half, 0.06 + half), y),
      upright(on(GABLE, MIDDLE + half, 0.06 + half), y),
      upright(on(GABLE, MIDDLE + half, 0.06 - half), y),
    ])
  );
}

/** Glass doors in the wing beside it, lit in the evening. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const doors = share(0.35, 3.2, 4);
  panesOn(b, glass, WING, doors, [1.8, 4.5], { glow: 0xb0b0b0, bay: 20 });
  b.use(TRIM);

  for (const t of doors) face(b, WING, [t - 0.05, t + 0.05], [1.8, 4.55], 0.1);
  face(b, WING, [0.3, 3.25], [4.45, 4.6], 0.1);
}

export const pipiteaMarae: Civic = {
  id: "pipitea-marae",
  name: "Pipitea Marae",
  osm: 1153395740,
  site: MARAE,
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();
    wall(solid);
    openings(solid, glass);
    soffit(solid);
    gable(solid);
    wing(solid, glass);

    return { solid: solid.build(), glass: glass.build() };
  },
};

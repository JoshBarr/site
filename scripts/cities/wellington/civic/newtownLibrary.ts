import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import { roll } from "./weathered";
import type { Civic } from "./types";

// Newtown Library, 13 Constable Street, opened in 1990: a low glass front in
// dark frames, its roof coming up to a point over the corner on one stout red
// column, and a flat canopy at the door with its name on it.
//
// The council's block is behind the glass, with its roofs. The front's off
// Tom Ackroyd's photo of April 2020 on Wikimedia Commons and Alixun's of April
// 2025 on Panoramax, and its sizes off the council's aerial photos (2022).
//
// Guessed: the glass round the back of the door, by the neighbour's wall. The
// library's round badge is left out.

const FRAME = 0x444444;
const BROWN = 0x565656;
const PLINTH = 0x8e8e8e;
const GUTTER = 0xa6a6a6;
const ROOF = 0x5a5a5a;
const RED = 0x5e5e5e;
const PALE = 0xc8c8c8;
const DOORS = 0xc8c8c8;

const PANES: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

/** The roof's point, over the corner. */
const APEX = 6.92;

/** Where its slope comes down to the low part, and how high that is. */
const FALL = 12.05;
const LOW = 2.42;

/** A band across the glass at the canopy's height. */
const BAND: Span = [2.3, 2.62];

const CANOPY: Span = [2.28, 2.74];

const ground = (u: number) => -0.62 + u * 0.004;

const south = (u: number) =>
  u < FALL ? APEX - ((APEX - LOW) * u) / FALL : LOW;

const west = (u: number) => 5.62 + ((APEX - 5.62) * u) / 4.9;

/** On past the door, to the neighbour's wall. */
const inner = (u: number) => 4.95 + 0.34 * u;

/** Glass in dark frames from the plinth up to a sloping eave. */
function glazed(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  top: (u: number) => number,
  {
    panes,
    sill,
    seed,
    door,
  }: {
    panes: number;
    /** The top of the blocks under the glass. */
    sill: number;
    seed: number;
    door?: Opening;
  }
) {
  const { b } = wall;
  const v = 0.12;
  const under = 0.1;
  const wide = (r - l) / panes;

  // Something lit behind, not all of it the same.
  for (let i = 0; i < panes; i++) {
    const u: Span = [l + i * wide, l + (i + 1) * wide];

    for (const [low, high] of [
      [() => sill, () => BAND[0]],
      [() => BAND[1], top],
    ] as const) {
      const heights = u.map((at) => Math.max(high(at) - under, low()));

      if (Math.max(...heights) - low() < 0.12) continue;

      const glow = 0x4a + Math.round(0x30 * roll(seed + i * 7 + low() * 31));
      b.use(0x363636, glow * 0x010101);
      wall.face(
        [
          [u[0], low(), v - 0.05],
          [u[1], low(), v - 0.05],
          [u[1], heights[1], v - 0.05],
          [u[0], heights[0], v - 0.05],
        ],
        [0, 0, 1]
      );

      const [p, q] = straight(wall.place(u[0], v), wall.place(u[1], v), 1);
      glass.bay(p, q, {
        bay: i,
        off: 0,
        foot: [low(), low()],
        head: [heights[0], heights[1]],
        lookAt: PANES,
      });
    }
  }

  b.use(PLINTH);
  wall.block([l, r], [-1.3, sill], v + 0.1, 0);
  b.use(BROWN);
  wall.block([l, r], BAND, v + 0.08, 0);
  b.use(FRAME);

  for (let i = 0; i <= panes; i++) {
    const u = l + i * wide;
    const high = top(u) - under;

    if (door && u > door.u[0] + 0.05 && u < door.u[1] - 0.05) {
      if (high > BAND[1])
        wall.block(around(u, 0.035), [BAND[1], high], v + 0.07, v, "upright");
      continue;
    }

    wall.block(around(u, 0.035), [sill, high], v + 0.07, v, "upright");
  }

  for (const y of [sill + 0.03, (sill + BAND[0]) / 2])
    patch(wall, [l, r], around(y, 0.03), v + 0.05);
}

/**
 * The eave along a slope: a dark board and its underside, a pale gutter, and
 * a strip of roof. All cut upright, so that two of them meet at the corner.
 * `back` is how steeply the roof falls away behind a slope.
 */
function eave(wall: Elevation, line: Span[], reach: number, back = 0) {
  const { b } = wall;

  for (let i = 1; i < line.length; i++) {
    const [[u, y], [w, z]] = [line[i - 1], line[i]];

    // Deep under a slope, where the council's own gutters are.
    const deep = y === z ? 0.12 : 0.46;

    const slope = (lift: number, [v0, v1]: Span, up: 1 | -1, drop = 0) =>
      wall.face(
        [
          [u, y + lift - drop, v0],
          [w, z + lift - drop, v0],
          [w, z + lift, v1],
          [u, y + lift, v1],
        ],
        [0, up, 0]
      );

    const front = (low: number, high: number, v: number) =>
      wall.face(
        [
          [u, y + low, v],
          [w, z + low, v],
          [w, z + high, v],
          [u, y + high, v],
        ],
        [0, 0, 1]
      );

    b.use(FRAME);
    slope(-deep, [-0.05, reach], -1);
    front(-deep, 0.16, reach);
    b.use(GUTTER);
    slope(0.13, [reach, reach + 0.08], -1);
    front(0.13, 0.26, reach + 0.08);
    slope(0.26, [reach, reach + 0.08], 1);
    b.use(ROOF);
    slope(0.24, [-1.1, reach], 1, y === z ? 0 : back * (reach + 1.1));
  }
}

function doors(wall: Elevation, hole: Opening) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const v = 0.24;
  b.use(0x363636, 0x5a5a5a);
  patch(wall, hole.u, hole.y, v - 0.02);
  b.use(DOORS);

  for (const [from, to] of [
    [l, (l + r) / 2],
    [(l + r) / 2, r],
  ]) {
    for (const u of [
      [from, from + 0.11],
      [to - 0.11, to],
    ] satisfies Span[])
      patch(wall, u, hole.y, v);

    for (const y of [low + 0.12, low + 0.62, low + 1.12, high - 0.07])
      patch(wall, [from, to], around(y, 0.06), v);
  }

  wall.surround(hole, 0.06, v, 0);
}

/** The slab over the door, on two thin posts, with the name on its side. */
function canopy(b: ModelBuilder) {
  const corners: Place[] = [
    [-3.22, 8],
    [-1.8, 16.45],
    [1.98, 15.7],
    [0.6, 9.4],
  ];

  const at = (y: number) => corners.map(([x, z]): Vec => [x, y, z]);
  b.use(BROWN);
  b.loft([at(CANOPY[0]), at(CANOPY[1])], { caps: false });
  b.use(0x747474);
  sheet(b, at(CANOPY[1]));
  b.use(0x8a8a8a);
  sheet(b, at(CANOPY[0]), false);

  const side = new Elevation(b, corners[0], corners[1]);
  b.use(0xc8c8c8, 0x1c1c1c);
  side.letters("LIBRARY", [side.length - 1.45, 2.36, 0], 0.32, {
    weight: 0.19,
    depth: 0.05,
  });

  b.use(BROWN);

  for (const [x, z] of [
    [-1.55, 16.15],
    [1.72, 15.5],
  ])
    b.cylinder([x, -1, z], [x, CANOPY[0], z], 0.05);
  b.use(0x808080, 0xffffff);

  for (const [x, z] of [
    [-0.9, 13.9],
    [0.6, 15],
    [-1.4, 11.2],
  ])
    b.box(
      [x - 0.09, CANOPY[0] - 0.03, z - 0.09],
      [x + 0.09, CANOPY[0] + 0.02, z + 0.09]
    );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const street = new Elevation(b, [0.75, 14.62], [19.45, 10.62]);
  const side = new Elevation(b, [-0.13, 9.82], [0.75, 14.62]);

  glazed(street, glass, [0, street.length - 0.1], south, {
    panes: 17,
    sill: 0.06,
    seed: 97,
  });

  const door: Opening = { u: [0.95, 2.85], y: [-0.45, 2.1] };
  glazed(side, glass, [0, side.length], west, {
    panes: 5,
    sill: 0,
    seed: 13,
    door,
  });
  doors(side, door);

  const nook = new Elevation(b, [-1.85, 8.62], [-0.13, 9.82]);
  glazed(nook, glass, [0, nook.length], inner, { panes: 2, sill: 0, seed: 29 });
  eave(
    nook,
    [
      [0, inner(0)],
      [nook.length, inner(nook.length)],
    ],
    0.4
  );

  // A long window at the back, over the car park.
  const north = new Elevation(b, [10.3, -20.72], [-3.2, -17.94]);
  const long: Opening = { u: [2, 13.4], y: [0.9, 2.3] };
  north.glaze(glass, long, { v: 0.09, across: 5, lit: 1, glow: 0x60 });
  b.use(FRAME);
  north.surround(long, 0.07, 0.12);
  north.row([1.98, 13.42], long.y, 0.115, 2.27, 0.09);

  // The columns along the street: one red, then two pale, by turns.
  for (const [i, u] of [3.8, 7.2, 10.6, 14, 17.4].entries()) {
    b.use(i === 2 ? RED : PALE);
    post(street, [u, 0.2], [ground(u) - 0.5, south(u) - 0.05], 0.17);
  }

  // The stout one at the corner, in front of the glass.
  const [x, z] = street.place(0.02, 0.18);
  b.sides = 12;
  b.use(RED);
  b.cylinder([x, -1.2, z], [x, APEX - 0.3, z], 0.27);
  b.sides = 8;

  eave(
    street,
    [
      [-0.52, APEX + 0.03],
      [FALL, LOW - 0.02],
      [street.length + 0.1, LOW - 0.02],
    ],
    0.55,
    (APEX - 5.62) / 4.9
  );
  eave(
    side,
    [
      [0, west(0)],
      [side.length + 0.57, APEX + 0.03],
    ],
    0.52,
    (APEX - LOW) / FALL
  );
  b.use(GUTTER);
  street.block([-0.6, -0.5], [APEX + 0.16, APEX + 0.29], 0.63, 0.53);
  canopy(b);

  return { solid: b.build(), glass: glass.build() };
}

export const newtownLibrary: Civic = {
  id: "newtown-library",
  name: "Newtown Library, 13 Constable Street",
  osm: 553203247,
  site: [1749033.9, 5424919.9, 24.1],
  // The council's walls round the door, its canopy, and its eave at the point.
  gone: [
    {
      outline: [
        [-3.35, 7.8],
        [-2.05, 16.9],
        [5, 15.2],
        [4.8, 13.7],
        [2.2, 13.7],
        [0.95, 9.5],
      ],
      high: 7.5,
    },
  ],
  create,
};

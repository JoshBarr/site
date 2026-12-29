import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { clad, light, oblong, ruled, strip, verge } from "./chapelParts";
import { type Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Teresa's Catholic Church, Karori: a big white box of 1968 by King and
// Dawson, over a brick basement. Its blank east end is ribbed from top to
// bottom and has a bronze cross on it, and the altar and the way in are each
// lit from both sides by a window the height of the wall.
//
// The east end, its cross and the panes of the tall windows are off the photo
// on the cover of the booklet for its opening, 1968. The rest, and all of the
// sizes, are off the council's aerial photos of 2022, which still show them.
//
// Guessed: how deep the ribs are, and what is behind the screen at the west.

const WHITE = 0xc0c0c0;
const FRAME = 0xb8b8b8;
const BRICK = 0x565656;
const PANEL = 0x444444;
const BRONZE = 0x4c4c4c;
const PIPE = 0x9a9a9a;

/** How far the east end's ribs and its edge stand out. */
const DEEP = 0.34;

/** The east end: ribs in a frame that follows the roof, over a sloping sill. */
function altar(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [19.54, -4.13], [14.81, -17.08]);
  const [l, r] = [-2.84, 10.95];
  const middle = 4.03;
  const top = (u: number) => 9.3 - Math.abs(u - middle) * 0.067;
  const foot = 0.75;

  b.use(WHITE);

  for (const [p, q] of [
    [l - DEEP, l + 0.3],
    [r - 0.3, r + 0.02],
  ])
    e.shape(
      [
        [p, foot],
        [q, foot],
        [q, top(q)],
        [p, top(p)],
      ],
      DEEP
    );

  verge(
    e,
    [
      [l, top(l)],
      [middle, top(middle)],
      [r, top(r)],
    ],
    0.32,
    DEEP,
    -0.1
  );
  e.moulding(
    [l, r],
    [
      [0, foot],
      [DEEP, foot],
      [DEEP, foot + 0.12],
      [0.02, 1.62],
    ]
  );

  const every = (r - l - 0.6) / 10;

  for (let i = 1; i < 10; i++) {
    const u = l + 0.3 + every * i;

    e.block(
      [u - 0.09, u + 0.09],
      [0.95, top(u) - 0.3],
      DEEP - 0.06,
      0,
      "upright"
    );
  }

  // The cross, whose arms end in bars.
  const y = 5.95;
  const out = DEEP + 0.14;

  b.use(BRONZE);
  e.block([middle - 0.47, middle + 0.47], [y - 0.47, y + 0.47], out, 0.2);

  for (const way of [-1, 1]) {
    const reach = (from: number, to: number): Span =>
      way > 0 ? [from, to] : [-to, -from];

    const [arm, end] = [reach(0.47, 1.18), reach(1.18, 1.46)];

    e.block(
      [middle + arm[0], middle + arm[1]],
      [y - 0.15, y + 0.15],
      out - 0.04,
      0.2
    );
    e.block(
      [middle + end[0], middle + end[1]],
      [y - 0.45, y + 0.45],
      out - 0.02,
      0.2
    );
    e.block(
      [middle - 0.15, middle + 0.15],
      [y + arm[0], y + arm[1]],
      out - 0.04,
      0.2
    );
    e.block(
      [middle - 0.45, middle + 0.45],
      [y + end[0], y + end[1]],
      out - 0.02,
      0.2
    );
  }

  // The basement: three windows between piers, white below them.
  const holes = [-0.62, 3.52, 7.78].map((u) =>
    oblong([u - 1.36, u + 1.36], [-1.02, 0.68])
  );

  clad(e, glass, [l, r], [-3.4, foot], {
    paint: BRICK,
    holes,
    frame: FRAME,
    glazing: { across: 4, glow: 0x48 },
  });

  for (const { u } of holes) {
    b.use(FRAME);

    for (const k of [0.25, 0.5, 0.75]) {
      const x = u[0] + (u[1] - u[0]) * k;

      e.block([x - 0.03, x + 0.03], [-1.02, 0.68], 0.08, 0.03, "upright");
    }

    strip(e, [u[0], u[1]], [-0.6, -0.55], 0.08);
    b.use(WHITE);
    strip(e, [u[0] - 0.06, u[1] + 0.06], [-2.2, -1.1], 0.05);
  }

  b.use(BRICK);

  for (const [p, q] of [
    [0.98, 1.94],
    [5.12, 6.18],
    [9.36, 10.4],
  ])
    e.block([p, q], [-3.4, foot], 0.16);
}

/**
 * One of the four windows as tall as the wall: four bays, in three heights, of
 * two rows of narrow lights with a wide pane between.
 */
function tall(e: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = e;
  const [sill, top] = [1.82, 8.32];
  const gap = 0.3;
  const high = (top - sill - gap * 2) / 3;
  const wide = (r - l) / 4;

  light(e, glass, oblong([l, r], [sill, top]), {
    across: 4,
    v: 0.05,
    glow: 0x90,
  });

  for (let i = 0; i < 3; i++) {
    const foot = sill + (high + gap) * i;
    const [low, up] = [foot + high * 0.38, foot + high * 0.62];

    b.use(PANEL, 0x545454);
    strip(e, [l, r], [low, up], 0.056);
    b.use(FRAME);

    for (const y of [low, up]) strip(e, [l, r], [y - 0.025, y + 0.025], 0.075);

    if (i) e.block([l, r], [foot - gap, foot], 0.12, 0.02);

    for (let k = 0; k < 4; k++) {
      const u = l + wide * (k + 0.5);

      for (const [p, q] of [
        [foot, low],
        [up, foot + high],
      ] as const)
        strip(e, [u - 0.022, u + 0.022], [p, q], 0.075);
    }
  }

  b.use(FRAME);

  for (let k = 1; k < 4; k++)
    e.block(
      [l + wide * k - 0.05, l + wide * k + 0.05],
      [sill, top],
      0.14,
      0.03,
      "upright"
    );

  e.surround(oblong([l, r], [sill, top]), 0.09, 0.14);
}

/** One of the twelve small windows high in the sides. */
function small(e: Elevation, glass: PaneBuilder, u: number) {
  const hole: Opening = oblong([u - 0.27, u + 0.27], [5.8, 6.84]);

  light(e, glass, hole, { across: 1, glow: 0x80, v: 0.05 });
  e.b.use(0xcccccc);
  e.surround(hole, 0.11, 0.1);
}

const side = (e: Elevation, [l, r]: Span, heads: readonly number[]) => {
  const { b } = e;

  // The roof's edge, a gutter's box and a pipe down from it.
  b.use(PIPE);
  e.block([l, r], [8.66, 8.86], 0.1);

  for (const u of heads) {
    e.block([u - 0.16, u + 0.16], [8.02, 8.5], 0.26);
    e.block([u - 0.05, u + 0.05], [3.8, 8.02], 0.13, 0.03, "upright");
  }
};

function sides(b: ModelBuilder, glass: PaneBuilder) {
  const north = ruled(b, [14.81, -17.08], [-19.3, -4.59]);
  const south = ruled(b, [-14.57, 8.35], [19.55, -4.14]);

  tall(north, glass, [-18.52, -15.42]);
  tall(north, glass, [12.58, 15.68]);
  tall(south, glass, [-15.7, -12.56]);
  tall(south, glass, [15.46, 18.5]);

  for (let i = 0; i < 6; i++) {
    small(north, glass, -10.02 + i * 3.446);
    small(south, glass, -7.18 + i * 3.456);
  }

  side(north, [-19.78, 16.55], [-8.74, 5.86]);
  side(south, [-16.55, 19.78], [-5.78, 8.88]);

  // The flat roofs over the aisles have a pale edge too.
  for (const [p, q, l, r] of [
    [[9.56, -18.47], [-10.03, -11.27], -15.34, 5.53],
    [[-2.98, 7.48], [6.5, 4], -5.37, 4.73],
  ] satisfies [Place, Place, number, number][])
    ruled(b, p, q).block([l - 0.06, r + 0.06], [3.6, 3.82], 0.1);
}

/** The basement's brick, where the ground falls away from the church. */
function basement(b: ModelBuilder, glass: PaneBuilder) {
  const brick = { paint: BRICK, frame: FRAME };
  const aisle = ruled(b, [9.56, -18.47], [-10.03, -11.27]);

  const windows = [
    oblong([-11.2, -9.7], [-1.9, 0.68]),
    oblong([-8.02, -6.5], [-1.9, 0.68]),
  ];

  clad(aisle, glass, [-15.34, 5.53], [-3.2, 0.78], {
    ...brick,
    holes: [...windows, oblong([-14.3, -12.8], [0.1, 0.68])],
    glazing: { glow: 0x40 },
  });
  b.use(FRAME);

  for (const { u } of windows)
    for (const y of [-1.05, -0.2])
      strip(aisle, [u[0], u[1]], [y - 0.03, y + 0.03], 0.075);

  // The way in below, under a slab.
  b.use(0x3a3a3a, 0x1c1c1c);
  strip(aisle, [-14.9, -12.1], [-3, -0.5], 0.05);
  b.use(FRAME);
  aisle.block([-15.2, -11.9], [-0.5, -0.24], 1.1);
  aisle.block([-12.12, -12], [-3.2, -0.5], 1, 0.88);

  for (const [p, q, l, r, top] of [
    [[14.81, -17.08], [-19.3, -4.59], -19.78, -15.34, 0.7],
    [[-14.57, 8.35], [19.55, -4.14], 15.49, 19.78, 0.7],
    [[7.78, 7.49], [17.88, 3.78], 10.83, 15.49, 0.7],
    [[17.88, 3.79], [15.52, -2.66], -9.71, -2.85, 0.7],
    [[14.66, 8.92], [13.42, 5.42], -13.32, -9.6, 0.7],
    [[10.63, -15.54], [9.56, -18.47], 10.93, 14.04, 0.7],
    [[-18.08, -1.27], [-24.25, 0.97], 16.6, 18.7, 3.4],
    [[-21.97, 7.27], [-15.78, 5.03], -18.6, -16.6, 3.4],
  ] satisfies [Place, Place, number, number, number][])
    clad(ruled(b, p, q), glass, [l, r], [-3.4, top], brick);
}

/** The west: a glazed screen under the edge of the canopy. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [-24.25, 0.97], [-21.97, 7.27]);
  const [l, r] = [-7.36, -0.66];
  const middle = (l + r) / 2;

  light(e, glass, oblong([l + 0.1, r - 0.1], [0.62, 3.4]), {
    across: 12,
    v: 0.06,
    glow: 0x90,
  });
  b.use(FRAME);

  for (const way of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const u = middle + way * (0.34 + i * 0.36);

      e.block([u - 0.035, u + 0.035], [0.62, 3.4], 0.12, 0.04, "upright");
    }

  for (const y of [1.18, 2.4])
    strip(e, [l + 0.1, r - 0.1], [y - 0.05, y + 0.05], 0.115);

  b.use(WHITE);
  e.block([l - 0.1, r + 0.1], [3.4, 3.98], 0.12);

  for (const u of [l, r - 0.16]) e.block([u, u + 0.16], [0.2, 3.4], 0.1);

  for (const [p, q, from, to] of [
    [[-18.08, -1.27], [-24.25, 0.97], 16.57, 23.2],
    [[-21.97, 7.27], [-15.78, 5.03], -23.2, -16.55],
  ] satisfies [Place, Place, number, number][])
    ruled(b, p, q).block([from, to], [3.4, 3.98], 0.08);

  // Joints up the pale wall over it.
  const wall = ruled(b, [-19.3, -4.59], [-14.57, 8.35]);

  b.use(0x9c9c9c);

  for (let u = -9.6; u < 2.4; u += 1.32)
    strip(
      wall,
      [u - 0.025, u + 0.025],
      [u > -7.6 && u < -0.6 ? 4.02 : 0.7, 8.7],
      0.02
    );

  b.use(PIPE);
  verge(
    wall,
    [
      [-10.95, 8.86],
      [-4.04, 9.33],
      [2.84, 8.86],
    ],
    0.2,
    0.08,
    0
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  altar(b, glass);
  sides(b, glass);
  basement(b, glass);
  porch(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stTeresasKarori: Civic = {
  id: "stTeresasKarori",
  name: "St Teresa’s Catholic Church, Karori",
  osm: 587357702,
  site: [1745238.3, 5428045.7, 163.5],
  create,
};

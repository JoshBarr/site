import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { clad, oblong, over, ruled, strip, verge } from "./chapelParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Wadestown's Presbyterian church, 1958: a steep roof down to the ground
// floor, with a white gable that's mostly glass over a low porch, and a brick
// wing along the side street. It closed in 2023 and was sold after that.
//
// The front is off a photo from the sale (OneRoof, 2024): the big window with a
// cross in its bars, the flat canopies, the bay and its window, and the wing's
// window with its lower panes painted out. The dormers, the row of windows on
// the far side and what's white are off the council's aerial photos of 2022.
//
// Guessed: how the thin bars step in the big window, and the far gable, which
// trees hide.

const WHITE = 0xbcbcbc;
const SHADE = 0xacacac;
const TRIM = 0xc8c8c8;
const EDGE = 0x707070;
const BASE = 0x808080;
const TIMBER = 0x6e6e6e;
const SLAT = 0x545454;
const PLAQUE = 0x5c5c5c;
const PANEL = 0x707070;
const PALE = 0x949494;

/** Dark glass with a sheen by day. */
const DIM = { tone: 0.05, day: 0.66, night: 0.26, mesh: 0 };

/** The front gable: where its slopes start, meet and end. */
const SLOPES = [
  [-4.45, 4.2],
  [0.93, 13.38],
  [7.15, 4.28],
] as const;

const roofAt = (u: number) => {
  const [[l, low], [m, top], [r, foot]] = SLOPES;

  return u < m
    ? low + ((top - low) * (u - l)) / (m - l)
    : top - ((top - foot) * (u - m)) / (r - m);
};

const FRONT: [Place, Place] = [
  [6.92, 7.75],
  [11.48, -2.8],
];

const SILL = 5.45;

/** The lights of the big window, and the thick bars that make a cross. */
function window(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const [l, r] = [-1.36, 3.5];
  const under = 0.72;
  const across = 6;
  const middle = 1.07;
  const at = (i: number) => l + ((r - l) * i) / across;
  const topAt = (u: number) => roofAt(u) - under;

  for (let i = 0; i < across; i++) {
    const [p, q] = [at(i), at(i + 1)];
    const peak = p < SLOPES[1][0] && q > SLOPES[1][0];
    const tops: [number, number] = [topAt(p), topAt(q)];

    b.use(0x3a3a3a, (0x50 + ((i * 5) % 3) * 0x0a) * 0x010101);
    e.face(
      [
        [p, SILL, 0.05],
        [q, SILL, 0.05],
        [q, tops[1], 0.05],
        ...(peak ? [[SLOPES[1][0], topAt(SLOPES[1][0]), 0.05] as const] : []),
        [p, tops[0], 0.05],
      ],
      [0, 0, 1]
    );

    const [from, to] = straight(e.place(p, 0.1), e.place(q, 0.1), 1);

    glass.bay(from, to, {
      bay: i,
      off: 0,
      foot: [SILL, SILL],
      head: tops,
      lookAt: DIM,
    });

    // Each light's cross bars are at heights of their own.
    b.use(TRIM);

    const step = [0.98, 1.34, 0.98, 1.34, 0.98, 1.34][i];

    for (let y = SILL + step; y < Math.min(...tops) - 0.2; y += step)
      strip(e, [p, q], [y - 0.02, y + 0.02], 0.12);
  }

  b.use(TRIM);

  for (let i = 0; i <= across; i++) {
    if (i === 3) continue;
    const u = at(i);
    const wide = i % across ? 0.028 : 0.05;

    e.block([u - wide, u + wide], [SILL, topAt(u)], 0.14, 0.05, "upright");
  }

  const arm = 10.68;
  e.block([middle - 0.085, middle + 0.085], [SILL, topAt(middle)], 0.2, 0.05);
  e.block([-0.62, 2.4], [arm - 0.085, arm + 0.085], 0.19, 0.05);
  e.block([l - 0.05, r + 0.05], [SILL - 0.1, SILL], 0.2);
}

function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, ...FRONT);

  // The white wall, up to the roof.
  b.use(WHITE);
  e.face(
    [
      [-4.4, 3, 0.03],
      [7.1, 3, 0.03],
      [7.1, roofAt(7.1) - 0.1, 0.03],
      [SLOPES[1][0], SLOPES[1][1] - 0.1, 0.03],
      [-4.4, roofAt(-4.4) - 0.1, 0.03],
    ],
    [0, 0, 1]
  );
  window(e, glass);

  // Its deep white edge, that the roof comes out to.
  b.use(TRIM);
  verge(e, SLOPES, 0.36, 0.55, 0);
  b.use(EDGE);
  verge(
    e,
    SLOPES.map(([u, y]): Span => [u, y + 0.07]),
    0.07,
    0.6,
    -0.05
  );

  porch(b, glass);
}

/** The way in and the bay beside it, each under a flat white slab. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [8.33, 7.94], [12.14, -0.61]);

  b.use(SHADE);
  strip(e, [-3.89, -0.72], [-1, 3.1], 0.03);
  strip(e, [3.92, 5.45], [-1.5, 3.1], 0.03);
  b.use(BASE);
  e.block([-3.89, -2.2], [-1, 1.24], 0.07);
  b.use(TIMBER);
  e.block([-1.98, -1.02], [1.1, 2.94], 0.07);
  b.use(SLAT);

  for (const u of [-1.82, -1.62, -1.42, -1.22])
    strip(e, [u - 0.02, u + 0.05], [1.18, 2.88], 0.08);

  b.use(TRIM);
  e.block([-2.08, -1.98], [1, 2.98], 0.1);
  e.block([-1.02, -0.92], [1, 2.98], 0.1);
  b.use(PLAQUE);
  e.block([-2.92, -2.42], [1.86, 2.4], 0.07);
  b.use(BASE);
  e.block([-2.5, -0.9], [-1, 1.06], 0.75);

  b.use(TRIM);
  e.block([-4.5, -0.7], [2.98, 3.2], 0.62);

  // A lamp in its ceiling by the door.
  b.use(0x808080, 0xffffff);
  e.block([-1.6, -1.42], [2.95, 2.98], 0.36, 0.22, "hung");

  const bay = ruled(b, [10.18, 5.27], [12.05, 1.03]);

  b.use(WHITE);
  bay.skin([-0.73, 3.93], [-1.6, 3.24], 0.03, [
    oblong([0.03, 2.13], [1.32, 3.02]),
  ]);

  for (const [side, u] of [
    [new Elevation(b, e.place(-0.72, 0), e.place(-0.72, 0.6)), 0.6],
    [new Elevation(b, e.place(3.92, 0.6), e.place(3.92, 0)), 0.6],
  ] as const)
    strip(side, [0, u], [-1.6, 3.24], 0.03);

  bay.glaze(glass, oblong([0.03, 2.13], [1.32, 3.02]), {
    v: 0.06,
    across: 4,
    rise: 0.425,
    seed: 3,
    lit: 1,
    glow: 0x70,
  });
  b.use(TRIM);
  bay.surround(oblong([0.03, 2.13], [1.32, 3.02]), 0.07, 0.09);

  for (const u of [0.555, 1.08, 1.605])
    bay.block([u - 0.025, u + 0.025], [1.32, 3.02], 0.09, 0.05, "upright");

  for (const y of [1.745, 2.17, 2.595])
    strip(bay, [0.03, 2.13], [y - 0.018, y + 0.018], 0.085);

  b.use(BASE);
  bay.block([-0.78, 3.98], [-1.8, 1.08], 0.06);

  // The slab over it is higher than the porch's, and goes back to the gable.
  b.use(TRIM);
  bay.block([-1.3, 4.3], [3.24, 3.5], 0.42, -2);
}

/** The brick wing: its white window by the front, gutter and sills. */
function wing(b: ModelBuilder) {
  const e = ruled(b, [4.34, 11.93], [6.27, 7.47]);
  const hole = oblong([-7.5, -5.86], [2.12, 3.96]);

  b.use(TRIM);
  e.surround(hole, 0.12, 0.08);
  e.block([-7.66, -5.7], [1.98, 2.12], 0.14);
  e.block([-6.73, -6.63], hole.y, 0.09, 0.02);
  e.block(hole.u, [2.72, 2.82], 0.09, 0.02);
  e.block([-9.26, -4.5], [4.1, 4.3], 0.16);
  e.block([-8.8, -8.72], [0.9, 4.2], 0.1);

  // Its lower panes, painted over.
  b.use(PANEL);
  strip(e, [-7.5, -6.73], [2.12, 2.72], 0.07);
  b.use(PALE);
  strip(e, [-6.63, -5.86], [2.12, 2.72], 0.07);

  const side = ruled(b, [-6.49, 7.25], [4.34, 11.93]);

  b.use(TRIM);
  side.block([-3.08, 8.72], [4.14, 4.3], 0.14);
  side.block([8.44, 8.52], [1.2, 4.2], 0.1);

  for (const u of [-1.45, -0.6, 2.18, 3.1, 5.9, 6.72])
    side.block([u - 0.32, u + 0.32], [3.16, 3.28], 0.09);
}

/** Two small gabled windows, low on the roof over the wing. */
function dormers(b: ModelBuilder, glass: PaneBuilder) {
  for (const [p, q, foot] of [
    [[-2.97, 5.26], [-1.45, 5.88], 4.92],
    [[0.41, 6.75], [1.93, 7.37], 5],
  ] satisfies [Place, Place, number][]) {
    const e = new Elevation(b, p, q);
    const middle = e.length / 2 + 0.06;
    const top = foot + 1.19;

    b.use(SHADE);
    e.face(
      [
        [0, 4.35, 0.03],
        [e.length, 4.35, 0.03],
        [e.length, foot, 0.03],
        [middle, top, 0.03],
        [0, foot, 0.03],
      ],
      [0, 0, 1]
    );

    const hole = oblong([0.22, e.length - 0.22], [4.62, foot + 0.18]);

    e.glaze(glass, hole, { v: 0.08, across: 2, seed: middle * 9, glow: 0x60 });
    b.use(TRIM);
    e.surround(hole, 0.05, 0.1);
    verge(
      e,
      [
        [-0.1, foot - 0.1],
        [middle, top + 0.06],
        [e.length + 0.1, foot - 0.1],
      ],
      0.13,
      0.16,
      0
    );
  }
}

/** The side away from the street: a white strip of windows over plaster. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [11.48, -2.8], [-4.14, -9.54]);

  clad(e, glass, [-7.35, 2.35], [3.42, 4.24], {
    paint: WHITE,
    frame: TRIM,
    holes: [-6.6, -5.7, -4.75, -3.85, -2.9, -2, -1.1, -0.2, 0.75, 1.65].map(
      (u) => oblong([u - 0.24, u + 0.24], [3.62, 4.14])
    ),
    glazing: { across: 1 },
  });
  b.use(PALE);
  strip(e, [-7.85, 7.56], [-5, 2.32], 0.03);
  b.use(TRIM);
  e.block([-7.85, 7.42], [2.3, 2.38], 0.06);

  // The altar's end, that's white all round.
  b.use(SHADE);
  over(
    b,
    [
      [-8.73, 13.34, -4.78],
      [-10.57, 8.41, -2.43],
      [-11.16, 4.29, -2.67],
      [-8.61, 4.29, -8.58],
      [-8.06, 8.15, -8.36],
    ],
    [-0.91, 0.15, -0.39]
  );
  over(
    b,
    [
      [-11.16, 4.29, -2.67],
      [-10.57, 8.41, -2.43],
      [-7.54, 8.48, -1.16],
      [-7.54, 4.29, -1.16],
    ],
    [-0.39, 0, 0.92]
  );
  over(
    b,
    [
      [-5.14, 8.09, -7.14],
      [-8.06, 8.15, -8.36],
      [-8.61, 4.29, -8.58],
      [-7.75, -2.86, -8.22],
      [-5.15, -2.07, -7.14],
    ],
    [0.38, 0, -0.92]
  );

  const side = ruled(b, [-5.14, -7.14], [-8.61, -8.58]);
  const hole = oblong([7.7, 8.75], [5.9, 7.5]);

  side.glaze(glass, hole, {
    v: 0.1,
    across: 2,
    rise: 0.8,
    seed: 4,
    glow: 0x60,
  });
  b.use(TRIM);
  side.surround(hole, 0.07, 0.12);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  front(b, glass);
  wing(b);
  dormers(b, glass);
  back(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const wadestownPresbyterian: Civic = {
  id: "wadestownPresbyterian",
  name: "Wadestown Presbyterian Church",
  osm: 626783217,
  site: [1748524.6, 5430704.2, 111.5],
  create,
};

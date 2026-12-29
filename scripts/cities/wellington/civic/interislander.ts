import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Interislander's passenger terminal at Kaiwharawhara, squeezed between
// the motorway and the ramp up to the ferries: one low storey of dark walls
// under a deep white band, with a tall striped skylight in its white roof.
//
// The council's 2022 model has the walls, the roof, the skylight's shape, the
// canopies and the covered way out to the ships. The white band and its
// joints, the skylight's bars, the braces under the canopies and the board
// over the way in were measured off that model's own photos (WCC and AAM,
// 2022), and the roof checked against the council's aerial photo of 2025. It's
// on the operator's map of the terminal in 2026, while the wharf beside it is
// rebuilt. No good photo from the ground turned up, so the posts of the glass
// and the panels between are by eye.

const WHITE = 0xc4c4c4;
const ROOF = 0xb0b0b0;
const JOINT = 0x9a9a9a;
const DARK = 0x3e3e3e;
const TRIM = 0x565656;
const BOARD = 0x6e6e6e;
const LETTER = 0xd4d4d4;

/** The ground it's drawn on, and the white band's foot and top. */
const GROUND = 2.5;
const BAND: Span = [5.72, 7.62];

const CORNERS: Place[] = [
  [-17.7, 9.8],
  [21.2, 11.55],
  [21.72, -0.62],
  [22.5, -0.6],
  [23.38, -20.3],
  [10.85, -20.75],
  [-17.38, -1.2],
];

/** An outline of [out, up], from its foot round to its top, run right round a building. */
export function sweep(b: ModelBuilder, points: Place[], outline: Span[]) {
  const n = points.length;

  const outward = points.map((p, i): Place => {
    const q = points[(i + 1) % n];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
  });

  const corner = (i: number, v: number, y: number): Vec => {
    const before = outward[(i + n - 1) % n];
    const after = outward[i % n];
    const sum = [before[0] + after[0], before[1] + after[1]];
    const k = (2 * v) / (sum[0] ** 2 + sum[1] ** 2);
    const [x, z] = points[i % n];

    return [x + sum[0] * k, y, z + sum[1] * k];
  };

  for (let i = 0; i < n; i++)
    for (let k = 1; k < outline.length; k++) {
      const [[v, y], [w, z]] = [outline[k - 1], outline[k]];
      const [p, q] = [corner(i, v, y), corner(i + 1, v, y)];
      const [r, s] = [corner(i + 1, w, z), corner(i, w, z)];

      const [x, up, along] = [0, 1, 2].map(
        (c) => (p[c] + q[c] + r[c] + s[c]) / 4
      );

      b.quad(
        [
          x - outward[i][0] * (z - y),
          up - (v - w),
          along - outward[i][1] * (z - y),
        ],
        p,
        q,
        r,
        s
      );
    }
}

/** Every wall of a building whose corners go round as a sweep's do. */
export const walls = (b: ModelBuilder, corners: Place[]) =>
  corners.map(
    (corner, i) => new Elevation(b, corner, corners[(i + 1) % corners.length])
  );

/** A flat patch on a wall. */
export const patch = (
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number
) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The white band of tall panels round the top of the walls. */
function band(b: ModelBuilder) {
  b.use(WHITE);
  sweep(b, CORNERS, [
    [0, BAND[0]],
    [0.14, BAND[0]],
    [0.14, BAND[1] - 0.12],
    [0.2, BAND[1] - 0.12],
    [0.2, BAND[1]],
    [-0.42, BAND[1]],
    [-0.42, BAND[1] - 0.3],
  ]);
  b.use(JOINT);

  for (const wall of walls(b, CORNERS))
    if (wall.length > 2)
      wall.row(
        [0.6, wall.length - 0.6],
        [BAND[0] + 0.04, BAND[1] - 0.14],
        0.15,
        1.2,
        0.035
      );
}

/** The roof between the parapets, white from end to end. */
function roof(b: ModelBuilder) {
  const [a, c, d, e, f, g, h] = CORNERS;

  b.use(ROOF);

  for (const part of [
    [a, c, d, g, h],
    [d, e, f, g],
  ])
    b.polygon(
      [2, 0, 0],
      part.map(([x, z]): Vec => [2 + (x - 2) * 0.985, 7.32, z * 0.985])
    );
}

/** Dark panels under the band, with a pale kerb at their foot. */
function base(b: ModelBuilder) {
  for (const [i, wall] of walls(b, CORNERS).entries()) {
    // The step in the east side, and the front the canopy shades.
    if (wall.length < 2 || i === 5) continue;

    b.use(TRIM);
    wall.block(
      [0, wall.length],
      [GROUND - 3, GROUND + 0.34],
      0.07,
      0,
      "upright"
    );
    b.use(TRIM);
    wall.row(
      [0.2, wall.length - 0.2],
      [GROUND + 0.34, BAND[0]],
      0.05,
      2.4,
      0.06
    );
  }
}

/** The ridge of glass over the hall: dark panes and white bars, both ways. */
function skylight(b: ModelBuilder) {
  const [north, ridge, south] = [
    { from: [-3.32, 8.05, -4.72], to: [8.86, 8.05, -4.2] },
    { from: [-3.52, 10.68, 0.02], to: [8.5, 10.68, 0.42] },
    { from: [-3.72, 8.05, 4.72], to: [8.42, 8.05, 5.24] },
  ] satisfies { from: Vec; to: Vec }[];

  const inside: Vec = [2.5, 6, 0.2];

  /** A place on a slope, `u` along it and `v` down from the ridge. */
  const on =
    (eave: { from: Vec; to: Vec }, side: number) =>
    (u: number, v: number, off: number): Vec => {
      const at = (k: 0 | 1 | 2) => {
        const high = ridge.from[k] + (ridge.to[k] - ridge.from[k]) * u;
        const low = eave.from[k] + (eave.to[k] - eave.from[k]) * u;

        return high + (low - high) * v;
      };

      return [at(0), at(1) + off * 0.87, at(2) + side * off * 0.49];
    };

  const BARS = 21;

  for (const [eave, side] of [
    [north, -1],
    [south, 1],
  ] as const) {
    const at = on(eave, side);

    const strip = ([l, r]: Span, [top, foot]: Span, off: number) =>
      b.quad(
        inside,
        at(l, top, off),
        at(r, top, off),
        at(r, foot, off),
        at(l, foot, off)
      );

    b.use(DARK, 0x5c5c5c);
    strip([0.01, 0.99], [0.02, 0.95], 0.04);
    b.use(WHITE);
    strip([-0.005, 1.005], [0.94, 1.02], 0.07);
    strip([-0.005, 1.005], [-0.005, 0.035], 0.1);

    for (let i = 0; i <= BARS; i++) {
      const u = 0.008 + (0.984 * i) / BARS;

      b.slab(
        [
          at(u - 0.0062, 0.01, 0.03),
          at(u + 0.0062, 0.01, 0.03),
          at(u + 0.0062, 0.97, 0.03),
          at(u - 0.0062, 0.97, 0.03),
        ],
        [0, 0.075, side * 0.04]
      );
    }

    // Small panes stand upright under the eaves.
    const wall =
      side < 0
        ? new Elevation(b, [north.to[0], -4.2], [north.from[0], -4.72])
        : new Elevation(b, [south.from[0], 4.72], [south.to[0], 5.24]);

    b.use(DARK, 0x2c2c2c);
    patch(wall, [0.1, wall.length - 0.1], [7.52, 7.94], 0.05);
    b.use(WHITE);
    wall.row([0, wall.length], [7.46, 8], 0.07, wall.length / BARS, 0.16);
  }
}

/** White boards close the ends of the skylight. */
function gables(b: ModelBuilder) {
  for (const [x, side] of [
    [-3.62, -1],
    [8.72, 1],
  ]) {
    const z = side < 0 ? 0.02 : 0.42;

    b.use(WHITE);
    b.polygon(
      [x - side, 8.8, z],
      [
        [x, 7.3, z - 4.7],
        [x, 7.3, z + 4.76],
        [x, 8.05, z + 4.76],
        [x, 10.68, z],
        [x, 8.05, z - 4.7],
      ]
    );
  }
}

/** The board over the way in, and the braces that hold its canopy up. */
function entrance(b: ModelBuilder) {
  const front = new Elevation(b, CORNERS[5], CORNERS[6]);

  b.use(BOARD, 0x2a2a2a);
  front.block([4.2, 15.8], [6.02, 7.18], 0.24, 0.14);
  b.use(LETTER, 0x808080);
  fern(front, 4.75);
  front.letters("interislander", [8.1, 6.3, 0.25], 0.62, {
    depth: 0.03,
    flat: true,
  });
  front.letters("Departures", [13.1, 6.34, 0.25], 0.72, {
    depth: 0.03,
    flat: true,
  });

  // White braces slope from the wall's foot to the canopy's outer edge.
  b.use(WHITE);

  for (const u of [0.5, 16.6])
    for (const off of [0, 0.5])
      b.cylinder(
        front.at([u + off, GROUND, 0.12]),
        front.at([u + off, 5.75, 2.3 - off * 0.8]),
        0.07
      );

  // A small canopy of its own over the door on the north side.
  const north = new Elevation(b, CORNERS[4], CORNERS[5]);

  b.use(TRIM);

  for (const u of [3.1, 7.75])
    b.cylinder(
      north.at([u, GROUND + 0.5, 0.1]),
      north.at([u, 4.75, 1.9]),
      0.06
    );
}

/** The operator's mark, a dolphin leaping out of a fern: four leaves of it. */
function fern(front: Elevation, left: number) {
  for (let i = 0; i < 4; i++)
    front.face(
      [
        [left + i * 0.2, 6.3 + i * 0.05, 0.255],
        [left + i * 0.2 + 0.16, 6.34 + i * 0.05, 0.255],
        [left + i * 0.2 + 0.3, 6.78 + i * 0.04, 0.255],
      ],
      [0, 0, 1]
    );
}

export const interislander: Civic = {
  id: "interislander",
  name: "Wellington Interislander Terminal",
  osm: 88427546,
  site: [1749685.6, 5430367.3, 0],
  create: () => {
    const b = new ModelBuilder();

    band(b);
    roof(b);
    base(b);
    skylight(b);
    gables(b);
    entrance(b);

    return { solid: b.build() };
  },
};

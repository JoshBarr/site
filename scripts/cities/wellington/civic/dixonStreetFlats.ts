import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Dixon Street Flats of 1944, the state's first big block of flats: long
// white galleries over the hill to the west, small balconies with flower boxes
// to the east, and half-round hoods up both ends. From photos on Wikimedia
// Commons of all but its north end, set out with the council's aerial photos of
// 2022, that its windows and doors were read off too. In 2026 it's wrapped in
// scaffolding while it's done up; it's drawn here without it. How far each part
// stands out is a guess, and so is what's behind the trees by the way in.

const WHITE = 0xa4a4a4;
const SHADE = 0x8c8c8c;
const CREAM = 0x989898;
const PIPE = 0x909090;
const DEEP = 0x3c3c3c;
const BRICK = 0x4a4a4a;

/** From one floor to the next. */
const STOREY = 2.733;

const floors = (n: number, top: number) =>
  Array.from({ length: n }, (_, k) => top - STOREY * k);

const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A pipe rail: three bars and their posts. */
function rail(e: Elevation, [l, r]: Span, y: number, v: number, every = 2.4) {
  e.b.use(PIPE);

  for (const up of [0.3, 0.6, 0.9])
    e.block([l, r], [y + up, y + up + 0.06], v, v - 0.06);

  e.row([l, r], [y, y + 0.92], v - 0.005, every, 0.06, v - 0.055);
}

/** A gallery's parapet, `top` its height, with the floor behind it. */
function gallery(e: Elevation, u: Span, top: number, v: number, high = 1.4) {
  e.b.use(WHITE);
  e.moulding(u, [
    [0, top - high],
    [v, top - high],
    [v, top],
    [v - 0.13, top],
  ]);

  // The floor's edge shows as a line along its foot.
  e.b.use(0x707070);
  panel(e, u, [top - high + 0.24, top - high + 0.29], v + 0.012);

  e.b.use(SHADE);
  e.moulding(
    u,
    [
      [v - 0.13, top],
      [v - 0.13, top - high + 0.2],
      [0, top - high + 0.2],
    ],
    false
  );
}

/** The glazed stair up the middle of the galleries. */
function stair(e: Elevation, glass: PaneBuilder) {
  const [l, r] = [43.6, 50.28];
  const posts = [l, 44.78, 46.22, 47.64, 49.05, r - 0.12];
  const foot = 0.6;

  floors(10, 27.35).forEach((head, k) => {
    // The top floor's is a bay short.
    const right = k ? r : posts[4] + 0.12;
    const sill = head - 1.3;

    e.glaze(
      glass,
      { u: [l, right], y: [sill, head] },
      { v: 0.8, across: k ? 5 : 4, rise: 0.65, lit: 0.8, glow: 0x60 }
    );

    e.b.use(CREAM);
    panel(e, [l, right], [sill - 1.45, sill], 0.8);

    for (const y of [head - 0.5, sill, sill - 1.08])
      e.block([l, right], [y - 0.13, y], 0.88, 0.7);
  });

  e.b.use(CREAM);

  posts.forEach((u, i) => {
    e.block(
      [u, u + 0.12],
      [foot, i > 4 ? 24.7 : 27.4],
      0.9,
      i % 5 ? 0.76 : 0,
      "upright"
    );
  });
}

function west(b: ModelBuilder, glass: PaneBuilder) {
  const at = (u: number, v: number): Place => [
    7.37 - 0.2918 * u - 0.9565 * v,
    -56.8 + 0.9565 * u - 0.2918 * v,
  ];

  const e = new Elevation(b, at(0, -9.62), at(80, -9.62));

  for (const top of floors(9, 26.36)) {
    gallery(e, [7.45, 25.95], top, 0.85);
    gallery(e, [25.95, 39.35], top, 0.77);
    gallery(e, [39.35, 43.6], top, 0.85);
  }

  gallery(e, [49.17, 50.28], 26.3, 0.7);

  for (const top of floors(10, 26.36)) {
    gallery(e, [50.28, 54.55], top, 0.77);
    gallery(e, [54.55, 67.95], top, 0.85);
  }

  for (const top of floors(8, 21.2)) gallery(e, [67.95, 75.3], top, 1, 1.5);

  // Beside the round corner, where the galleries step down to a stair.
  for (const top of floors(7, 18.3)) {
    gallery(e, [75.3, 76.75], top, 0.95, 1.5);
    gallery(e, [76.55, 77.6], top - 0.95, 0.6, 1.5);
  }

  b.use(WHITE);
  e.block([7.45, 67.95], [26.98, 27.62], 0.95);
  e.block([67.85, 75.35], [22.55, 23.22], 1.05);
  e.block([75.3, 77.7], [19.62, 20.4], 1);
  rail(e, [7.6, 67.9], 27.6, 0.85, 3.2);
  rail(e, [68, 75.2], 23.2, 0.95);
  stair(e, glass);
}

/** How far the east wall stands back from the line it's drawn on. */
const back = (u: number) =>
  u < 12.22
    ? -0.88
    : u < 24.68
      ? -0.53
      : u < 26.07
        ? -0.7
        : u < 31.3
          ? -0.94
          : u < 54.46
            ? -0.89
            : -0.97;

function east(b: ModelBuilder) {
  const e = new Elevation(b, [3.53, 26.16], [26.72, -49.36]);

  const balconies: [u: Span, floors: number, top: number][] = [
    [[1.3, 3.0], 8, 19.05],
    [[10, 11.9], 8, 19.05],
    [[14.02, 15.65], 10, 27.25],
    [[22.75, 24.6], 10, 27.25],
    [[26.28, 28.15], 10, 27.25],
    [[39.38, 41.15], 10, 27.25],
    [[43.2, 45], 10, 27.25],
    [[51.98, 53.8], 9, 27.25],
    [[55.7, 57.5], 9, 27.25],
    [[64.5, 66.35], 8, 27.25],
    [[68.3, 70.05], 8, 27.25],
    [[77, 78.8], 8, 27.25],
  ];

  balconies.forEach(([u, n, top], i) => {
    const v = back((u[0] + u[1]) / 2);

    floors(n, top).forEach((head, k) => {
      b.use(DEEP);
      panel(e, u, [head - 1.75, head], v + 0.03);

      // The light wall at the back of the balcony, down one side.
      b.use(SHADE);
      panel(e, [u[1] - 0.42, u[1] - 0.08], [head - 1.5, head - 0.12], v + 0.04);

      // Its flower box: they were painted green, brown and red.
      b.use((i * 5 + k * 3) % 7 < 5 ? 0x585858 : 0x707070);
      e.block(
        [u[0] - 0.06, u[1] + 0.06],
        [head - 2.02, head - 1.5],
        v + 0.5,
        v
      );
    });
  });

  // Slots of windows on the step in the wall.
  b.use(DEEP, 0x0c0c0c);

  for (const head of floors(10, 27.35))
    panel(e, [24.72, 24.98], [head - 1.05, head], -0.67);

  // The bars of the tall stair window.
  b.use(CREAM);

  for (const u of [31.42, 32.9, 33.88, 34.86, 35.9])
    e.block([u, u + 0.12], [3.2, 29.9], 0.1, 0, "upright");

  for (const y of floors(10, 29.9))
    e.block([31.42, 36.02], [y - 0.16, y], 0.09, 0);

  // Copings where the roof steps.
  b.use(WHITE);
  e.block([36.02, 79.2], [30.62, 30.88], -0.8, -1.1);
  e.block([24.68, 31.42], [30.62, 30.88], -0.6, -1.1);
  e.block([12.2, 24.7], [28.92, 29.18], -0.42, -0.7);
}

/** Half-round slabs over an end's narrow windows, and cream between them. */
function hoods(
  e: Elevation,
  u: number,
  tops: number[],
  [sill, reach]: Span,
  v: number
) {
  for (const top of tops) {
    e.b.use(CREAM);
    panel(e, [u - 0.45, u + 0.45], [top, top + sill], v + 0.02);

    const edge = Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 8) * Math.PI;

      return [u - Math.cos(angle) * 0.72, v + Math.sin(angle) * reach] as const;
    });

    e.b.use(WHITE);
    e.face(
      edge.map(([a, c]) => [a, top, c] as const),
      [0, 1, 0]
    );
    e.face(
      edge.map(([a, c]) => [a, top - 0.16, c] as const),
      [0, -1, 0]
    );

    for (let i = 1; i < edge.length; i++) {
      const [p, q] = [edge[i - 1], edge[i]];

      e.face(
        [
          [p[0], top - 0.16, p[1]],
          [q[0], top - 0.16, q[1]],
          [q[0], top, q[1]],
          [p[0], top, p[1]],
        ],
        [(p[0] + q[0]) / 2 - u, 0, (p[1] + q[1]) / 2 - v]
      );
    }
  }
}

/** The round south-west corner, that stands out a little from the end wall. */
function corner(e: Elevation, glass: PaneBuilder) {
  const [low, high] = [-6, 19.66];
  const radius = 1.5;
  const [l, v] = [8.38, 0.1];

  const line: Span[] = [
    [l, -3.3],
    ...Array.from({ length: 9 }, (_, i): Span => {
      const angle = (i / 8) * (Math.PI / 2);

      return [
        l + radius - Math.cos(angle) * radius,
        v - radius + Math.sin(angle) * radius,
      ];
    }),
  ];

  e.b.use(WHITE);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    e.face(
      [
        [p[0], low, p[1]],
        [q[0], low, q[1]],
        [q[0], high, q[1]],
        [p[0], high, p[1]],
      ],
      [p[1] - q[1], 0, q[0] - p[0]]
    );
  }

  const windows = floors(7, 18.2).map((top) => ({
    u: [9.95, 10.65] as const,
    y: [top - 1.05, top] as const,
  }));

  e.skin([l + radius, 11.16], [low, high], v, windows);

  for (const [i, opening] of windows.entries())
    e.glaze(glass, opening, { v: 0.05, across: 1, rise: 0, seed: i + 3 });

  e.b.use(WHITE);
  e.face(
    [
      [11.16, high, -0.42],
      [11.16, high, v],
      ...line.toReversed().map(([u, w]) => [u, high, w] as const),
    ],
    [0, 1, 0]
  );
  e.face(
    [
      [11.16, low, -0.42],
      [11.16, low, v],
      [11.16, high, v],
      [11.16, high, -0.42],
    ],
    [1, 0, 0]
  );
}

/** The way in from Dixon Street: steps under a flat slab on a brick pier. */
function entrance(e: Elevation) {
  const ground = -5.4;

  e.b.use(WHITE);
  e.block([18.1, 24.4], [-1.12, -0.84], 1.25, -3.4);

  e.b.use(BRICK);
  e.block([18.5, 19.85], [ground, -1.12], 0.75, -0.6, "upright");
  e.block([23.3, 23.75], [ground, -2.3], 0.75, -3.2);
  e.block([11.4, 18.5], [ground, -3.35], 0.25, -0.5);

  e.b.use(0x6c6c6c);

  for (let i = 0; i < 8; i++)
    e.moulding(
      [19.85, 23.3],
      [
        [0.4 - i * 0.34, -4.75 + i * 0.17],
        [0.4 - i * 0.34, -4.58 + i * 0.17],
        [0.06 - i * 0.34, -4.58 + i * 0.17],
      ],
      false
    );

  // The name by the door.
  e.b.use(0x5c5c5c);
  e.block([16.6, 17.5], [-0.35, 0.2], -0.34, -0.4);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const south = new Elevation(b, [-16.29, 20.52], [4.2, 26.79]);
  const north = new Elevation(b, [28.54, -50.35], [7.4, -56.85]);

  west(b, glass);
  east(b);
  corner(south, glass);
  hoods(south, 19.02, floors(7, 17.3), [1.15, 0.72], -0.4);
  hoods(north, 3.25, floors(7, 24.75), [1.4, 0.72], -1.29);
  entrance(south);

  b.use(WHITE);
  south.block([11.1, 19.85], [20.3, 20.52], -0.3, -0.7);
  rail(south, [11.2, 19.8], 20.5, -0.4);

  return { solid: b.build(), glass: glass.build() };
}

export const dixonStreetFlats: Civic = {
  id: "dixonStreetFlats",
  name: "Dixon Street Flats",
  osm: 256656486,
  site: [1748456.3, 5427502.7, 29.4],
  create,
};

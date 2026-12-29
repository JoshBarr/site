import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { around, bar, ends, lights, patch, post } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Massey House between Lambton Quay and The Terrace, Plischke and Firth's,
// finished in 1957: Wellington's first glass front, a grid of aluminium hung
// on a salmon-coloured frame. On the Quay it bends with the street, under a
// terrace with a thin roof on round columns.
//
// The council's 2022 model has the walls, with Lambton Quay's bend as two
// straight lines, and the roof. Where the grid's lines go was measured off the
// council's aerial photos (2022). What it looks like is from Paul McCredie's
// photos of both fronts for Architecture+ (2025), and Alixun's street photos
// on Panoramax (2025). The terrace is a hollow under its roof in life, and
// dark wall behind the columns here. How far the canopy reaches over Lambton
// Quay, and the shops under it, are partly guessed. The south side's windows
// are left to the aerial photos.

const SALMON = 0x707070;
const METAL = 0xb2b2b2;
const SPANDREL = 0x6e6e6e;
const COLUMN = 0x9c9c9c;
const ROOF = 0xa8a8a8;
const DARK = 0x3e3e3e;

/** A floor, from one of the grid's thick bars to the next. */
const STOREY = 3.74;

/** Down from each thick bar: small lights, a tall one, small ones, a panel. */
const UPPER: Span = [0.1, 0.62];
const TALL: Span = [0.68, 1.86];
const LOWER: Span = [1.92, 2.42];

/** A stretch of the grid: `panes` wide, a floor under each of `tops`. */
function grid(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  panes: number,
  tops: number[]
) {
  const { b } = wall;
  const wide = (r - l) / panes;
  const top = tops[0];
  const foot = tops[tops.length - 1] - STOREY;

  // Rooms are three or four panes wide, and lit or not by the room.
  const rooms = Math.round(panes / 3.5);

  const edges = Array.from({ length: rooms + 1 }, (_, i) =>
    Math.round((panes * i) / rooms)
  );

  b.use(METAL);
  patch(wall, [l, r], [foot, top + 0.1], 0.05);

  for (const from of tops) {
    b.use(SPANDREL);
    patch(wall, [l, r], [from - STOREY + 0.1, from - LOWER[1]], 0.08);

    for (let i = 1; i < edges.length; i++) {
      const [p, q] = [edges[i - 1], edges[i]];
      const u: Span = [l + p * wide, l + q * wide];
      const seed = from * 13 + p;

      for (const [row, parts] of [
        [UPPER, 2],
        [TALL, 1],
        [LOWER, 2],
      ] satisfies [Span, number][])
        wall.glaze(
          glass,
          { u, y: [from - row[1], from - row[0]] },
          {
            v: 0.12,
            across: (q - p) * parts,
            seed,
            lit: 0.45,
            glow: 0xa0,
            behind: 0x44,
          }
        );
    }

    b.use(METAL);
    bar(wall, [l, r], [from - 0.1, from + 0.1], 0.26, 0.05);

    for (const y of [UPPER[1], TALL[1], LOWER[1]])
      patch(wall, [l, r], [from - y - 0.06, from - y], 0.15);
  }

  bar(wall, [l, r], [foot - 0.1, foot + 0.1], 0.26, 0.05);

  for (let i = 0; i <= panes; i++)
    wall.block(
      around(l + i * wide, 0.055),
      [foot, top + 0.1],
      0.21,
      0.05,
      "upright"
    );
}

const down = (top: number, floors: number) =>
  Array.from({ length: floors }, (_, i) => top - STOREY * i);

/** Pillars and glass at the pavement, set back in life under the front. */
function shops(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  pillars: number[],
  foot = low
) {
  const { b } = wall;
  const parts = Math.max(1, Math.round((r - l) / 5));

  b.use(DARK);
  patch(wall, [l, r], [foot, high], 0.03);

  for (const u of lights([l, r], parts, 0.12))
    wall.glaze(
      glass,
      { u, y: [low, high] },
      {
        v: 0.1,
        across: Math.round((u[1] - u[0]) / 1.4),
        rise: 2.3,
        lit: 1,
        glow: 0xb0,
        behind: 0x4c,
      }
    );

  b.use(COLUMN);

  for (const u of pillars)
    post(wall, [u, 0.12], [foot, high], 0.48, [-1, -0.8, -0.3, 0.3, 0.8, 1]);
}

/** Lambton Quay's two halves, which meet at a pier where the street bends. */
function quay(b: ModelBuilder, glass: PaneBuilder) {
  const corners: Place[] = [
    [14.17, 18.13],
    [13.36, 4.9],
    [14.44, -15.42],
  ];

  const south = new Elevation(b, corners[0], corners[1]);
  const north = new Elevation(b, corners[1], corners[2]);
  const tops = down(22.26, 6);
  const foot = -0.95;

  grid(south, glass, [0.85, 12.15], 9, tops);
  grid(north, glass, [0.95, 19.3], 15, tops);
  b.use(SALMON);

  for (const [wall, u] of [
    [south, [0, 0.8]],
    [south, [12.2, south.length]],
    [north, [0, 0.9]],
    [north, [19.35, north.length]],
  ] satisfies [Elevation, Span][])
    wall.block(u, [foot, 22.4], 0.24, 0, "upright");

  terrace(south, north);

  shops(south, glass, [0.3, 12.9], [-4.3, -1.35], [1.2, 6.2, 11.2], -6);
  shops(north, glass, [0.3, 19.9], [-4.9, -1.35], [2.8, 7.8, 12.8, 17.8], -7);
  canopy(south, north);
}

/** A slab along both halves, `v` m out at its front, bent as they are. */
function slab(
  south: Elevation,
  north: Elevation,
  [low, high]: Span,
  [back, v]: Span
) {
  // Where the two fronts cross, further from the wall than either's corner.
  const bend = v * 0.055;

  for (const [wall, near, far] of [
    [south, 0, south.length - bend],
    [north, bend, north.length],
  ] satisfies [Elevation, number, number][]) {
    for (const [y, up] of [
      [low, -1],
      [high, 1],
    ])
      wall.face(
        [
          [0, y, back],
          [wall.length, y, back],
          [far, y, v],
          [near, y, v],
        ],
        [0, up, 0]
      );

    patch(wall, [near, far], [low, high], v);
    ends(wall, [near, far], [low, high], v, back);
  }
}

/** The open top floor: dark behind, with columns, a rail and a thin roof. */
function terrace(south: Elevation, north: Elevation) {
  const { b } = south;
  const floor = 22.4;
  const high = 25.1;

  for (const [wall, u, columns] of [
    [south, [0.5, south.length], [2.2, 5.3, 8.4, 11.5]],
    [north, [0, 19.8], [1.4, 4.5, 7.6, 10.7, 13.8, 16.9]],
  ] satisfies [Elevation, Span, number[]][]) {
    b.use(DARK);
    patch(wall, u, [floor, high], 0.04);
    b.use(COLUMN);

    for (const at of columns) post(wall, [at, 0.1], [floor, high], 0.24);

    b.use(0x5e5e5e);
    patch(wall, u, [floor + 0.15, floor + 0.92], 0.44);
    b.use(METAL);
    bar(wall, u, [floor - 0.1, floor + 0.1], 0.5, 0.05);
    bar(wall, u, [floor + 0.95, floor + 1.03], 0.5, 0.42);
    wall.row([u[0], u[1]], [floor + 0.1, floor + 0.95], 0.46, 1.25, 0.05);
  }

  b.use(SALMON);
  south.block([0, 0.5], [floor, high], 0.5);
  north.block([19.8, north.length], [floor, high], 0.5);
  b.use(ROOF);
  slab(south, north, [high, 25.5], [-0.4, 1.2]);
}

/** The canopy over the pavement, with round lamps let into it. */
function canopy(south: Elevation, north: Elevation) {
  const { b } = south;

  b.use(ROOF);
  slab(south, north, [-1.32, -0.95], [0, 3.3]);
  b.use(0x808080, 0xe0e0e0);

  for (const wall of [south, north]) {
    const across = Math.round((wall.length - 1.6) / 1.6);

    for (let i = 0; i <= across; i++)
      for (const v of [1.15, 2.35]) {
        const u = 0.8 + ((wall.length - 1.6) * i) / across;

        wall.face(
          Array.from({ length: 6 }, (_, k) => {
            const angle = (k * Math.PI) / 3;

            return [
              u + Math.cos(angle) * 0.24,
              -1.34,
              v + Math.sin(angle) * 0.24,
            ] as const;
          }),
          [0, -1, 0]
        );
      }
  }
}

/** The Terrace's front: no canopy, and its pillars at the pavement. */
function terraceStreet(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-11.33, -19.3], [-16.58, 13.55]);
  const tops = down(29.28, 5);

  grid(wall, glass, [0.7, 21.4], 16, tops);
  grid(wall, glass, [23.2, 31.8], 7, tops);
  b.use(SALMON);

  for (const u of [
    [0, 0.65],
    [21.45, 23.15],
    [31.85, wall.length],
  ] satisfies Span[])
    wall.block(u, [10.6, 29.4], 0.12, 0, "upright");

  bar(wall, [0, wall.length], [29.38, 29.95], 0.32, -0.3);
  b.use(METAL);
  bar(wall, [0, wall.length], [10.22, 10.6], 0.4);
  shops(
    wall,
    glass,
    [0.3, 32.6],
    [8.15, 10.25],
    Array.from({ length: 7 }, (_, i) => 0.7 + i * 5.1),
    6.8
  );
}

export const masseyHouse: Civic = {
  id: "masseyHouse",
  name: "Massey House",
  osm: 62197399,
  site: [1748692.1, 5428569.3, 7.4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    quay(b, glass);
    terraceStreet(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

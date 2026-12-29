import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { patch } from "./interislander";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Shed 1, the last and longest of the sheds on Queens Wharf: one great gable
// of corrugated iron over a white concrete base, let to a helicopter company
// among others, with rows of pale sheets in its roof to light it.
//
// The council's 2022 model has the walls and the roof. The south end and the
// near half of the west side are from Panoramax (2025), the pale sheets were
// counted and placed off the council's aerial photo of 2025, and the painting
// of a woman on the north end is from Panoramax (December 2025), here in a
// few broad greys. Where things stand on the west side is by eye, from far
// off. No photo of the harbour's side turned up, so that's left plain.

const WHITE = 0xbcbcbc;
const CREAM = 0xa6a6a6;
const PANEL = 0x5e5e5e;
const CONCRETE = 0x6c6c6c;
const DARK = 0x3c3c3c;
const BLUE = 0x4a4a4a;
const RED = 0x5a5a5a;
const LETTER = 0xd0d0d0;
const SHEET = 0x9c9c9c;
const IRON = 0x545454;

const DOWN = -0.8;
const EAVES = 8.8;
const RIDGE = 12.2;

const around = (u: number, half: number): Span => [u - half, u + half];

/** A lamp on an arm, that shines down the wall. */
function lamp(wall: Elevation, u: number, y: number) {
  const { b } = wall;

  b.use(IRON);
  b.cylinder(wall.at([u, y + 0.25, 0]), wall.at([u, y + 0.35, 0.5]), 0.035);
  wall.block(around(u, 0.16), [y + 0.1, y + 0.36], 0.72, 0.34);
  b.use(0x808080, 0xffffff);
  wall.block(around(u, 0.11), [y + 0.03, y + 0.1], 0.66, 0.4);
}

/** A window of small panes in a white frame. */
function window(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  across: number
) {
  wall.glaze(glass, { u, y }, { v: 0.18, across, rise: (y[1] - y[0]) / 2 });
  wall.b.use(WHITE);
  wall.surround({ u, y }, 0.12, 0.23);
  wall.block([u[0] - 0.16, u[1] + 0.16], [y[0] - 0.1, y[0]], 0.28);
}

function southEnd(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-4.47, 42.86], [16.55, 40.61]);
  const middle = wall.length / 2;
  const door: Span = [middle - 2.65, middle + 2.65];

  // The white base, either side of the door.
  b.use(WHITE);
  wall.block([3.2, door[0]], [DOWN, 2.5], 0.12);
  wall.block([door[1], wall.length], [DOWN, 2.5], 0.12);
  wall.block([door[1] + 0.5, wall.length + 0.05], [DOWN, 0.12], 0.3);
  b.use(PANEL);
  wall.block([0, 3.2], [DOWN, 6.4], 0.06);

  // The door's bay goes up to a peak under the roof, framed in white.
  const slope = (RIDGE - EAVES) / middle;
  const under = (u: number) => EAVES + (middle - Math.abs(u - middle)) * slope;
  const peak = under(middle) - 0.75;

  b.use(CONCRETE);
  wall.face(
    [
      [door[0], 4.9, 0.05],
      [door[1], 4.9, 0.05],
      [door[1], under(door[1]) - 0.75, 0.05],
      [middle, peak, 0.05],
      [door[0], under(door[0]) - 0.75, 0.05],
    ],
    [0, 0, 1]
  );
  b.use(0x828282);
  wall.face(
    [
      [door[0], 9.5, 0.07],
      [door[1], 9.5, 0.07],
      [door[1], under(door[1]) - 0.75, 0.07],
      [middle, peak, 0.07],
      [door[0], under(door[0]) - 0.75, 0.07],
    ],
    [0, 0, 1]
  );
  b.use(WHITE);

  for (const u of [door[0] - 0.42, door[1]])
    wall.block([u, u + 0.42], [DOWN, under(door[0]) - 0.7], 0.26);

  wall.band(
    [
      [door[0] - 0.42, under(door[0]) - 0.95],
      [middle, peak + 0.05],
      [door[1] + 0.42, under(door[0]) - 0.95],
    ],
    0.3,
    0.28
  );
  wall.block([door[0] - 0.1, door[1] + 0.1], [4.4, 4.92], 0.42);

  // The helicopter company's door.
  b.use(BLUE);
  wall.block(door, [DOWN, 4.4], 0.07);
  b.use(LETTER);
  wall.letters("Wellington", [middle + 0.25, 3.25, 0.075], 0.42, {
    depth: 0.02,
    flat: true,
  });
  wall.letters("Helicopters", [middle + 0.28, 2.55, 0.075], 0.6, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });
  wall.letters("BOOK AT OUR OFFICE", [middle - 0.85, 1.92, 0.075], 0.26, {
    depth: 0.02,
    flat: true,
  });
  wall.letters("IN SHED 6", [middle - 1.5, 1.5, 0.075], 0.26, {
    depth: 0.02,
    flat: true,
  });
  b.use(RED);
  wall.face(
    [
      [door[0] + 0.7, 0.95, 0.075],
      [door[0] + 1.25, 0.68, 0.075],
      [door[0] + 1.25, 1.22, 0.075],
    ],
    [0, 0, 1]
  );
  patch(wall, [door[0] + 1.25, middle - 0.1], [0.85, 1.05], 0.075);
  swoosh(wall, middle - 0.9, 3.05);

  // Windows and a small door in the base, and one window high up.
  for (const u of [4.3, 4.95, 5.6, 6.25])
    window(wall, glass, [u, u + 0.42], [1.15, 1.95], 1);

  window(wall, glass, [14.6, 15.45], [1.15, 1.95], 2);
  window(wall, glass, [18.35, 19.65], [6.7, 8.05], 2);
  b.use(0x747474);
  wall.block([16.15, 16.95], [0, 2], 0.16);
  b.use(LETTER);
  wall.block([17.75, 18.7], [0.75, 1.75], 0.24, 0.1);
  b.use(DARK);
  wall.disc(18.22, 1.25, 0.34, 0.25, { sides: 14 });
  b.use(LETTER);
  wall.disc(18.22, 1.25, 0.2, 0.255, { sides: 12 });

  // The shed's number, with its own lamp.
  wall.disc(17.1, 5.75, 0.42, 0.08, { sides: 18, back: 0 });
  b.use(DARK);
  wall.letters("1", [17.1, 5.5, 0.09], 0.5, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });
  lamp(wall, 17.4, 6.5);
  lamp(wall, 20.4, 8.1);
  lamp(wall, 1, 8);

  // Notices by the door.
  b.use(LETTER);
  wall.block([6.3, 7.45], [3.05, 4.05], 0.06);
  b.use(RED);
  patch(wall, [6.35, 7.4], [3.75, 4], 0.065);
  patch(wall, [6.35, 7.4], [3.1, 3.3], 0.065);
}

/** The curve that goes round the company's name, left open on the right. */
function swoosh(wall: Elevation, u: number, y: number) {
  const steps = 9;

  const ring = (radius: number, tall: number) =>
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = Math.PI * (0.32 + (1.36 * i) / steps);

      return [u + Math.cos(angle) * radius, y + Math.sin(angle) * tall];
    });

  const [outer, inner] = [ring(1.5, 0.85), ring(1.32, 0.76)];

  for (let i = 1; i < outer.length; i++)
    wall.face(
      [outer[i - 1], outer[i], inner[i], inner[i - 1]].map(
        ([x, z]) => [x, z, 0.073] as const
      ),
      [0, 0, 1]
    );
}

/** Painted white, with a loading deck on it and big doors under that. */
function westSide(b: ModelBuilder) {
  const wall = new Elevation(b, [-14.36, -49.09], [-4.47, 42.86]);
  const { length } = wall;
  const from = (u: number) => length - u;

  b.use(CREAM);
  patch(wall, [6, from(0)], [2.4, EAVES - 0.3], 0.03);
  b.use(WHITE);
  wall.block([0, length], [DOWN, 2.4], 0.1);
  b.use(PANEL);
  wall.block([from(20), length], [DOWN, 6.1], 0.12);

  // The deck, and the doors under it.
  b.use(IRON);
  wall.block([from(38), from(21)], [4.95, 5.12], 1.5);
  wall.row([from(38), from(21)], [5.12, 6.1], 1.46, 2.1, 0.06, 1.4);

  for (const y of [5.6, 6.06])
    wall.block([from(38), from(21)], [y, y + 0.05], 1.46, 1.41);

  for (const u of [from(38), from(21.1)])
    wall.block([u, u + 0.1], [DOWN, 4.95], 1.45, 1.35, "upright");

  for (const u of [from(29), from(37.5), from(53), from(66), from(79)]) {
    b.use(WHITE);
    wall.surround({ u: [u, u + 5], y: [DOWN, 4.5] }, 0.3, 0.2);
    b.use(0x969696);
    wall.block([u, u + 5], [DOWN, 4.5], 0.12);
    b.use(0x7a7a7a);

    for (let y = 0.5; y < 4.4; y += 0.5)
      patch(wall, [u + 0.05, u + 4.95], [y, y + 0.05], 0.125);
  }

  // A long board under the eaves by the corner.
  b.use(LETTER);
  wall.block([from(14.5), from(7)], [7.1, 7.85], 0.14);
  b.use(PANEL);
  patch(wall, [from(12.8), from(8.6)], [7.38, 7.56], 0.145);
  patch(wall, [from(14.2), from(13.4)], [7.25, 7.7], 0.145);

  // The tall door of green glass near the north end.
  b.use(DARK, 0x1c1c1c);
  wall.block([2.3, 4.7], [DOWN, 7.6], 0.1);
  b.use(0x5c5c5c);

  for (const u of [2.3, 3.45, 4.6])
    wall.block([u, u + 0.12], [DOWN, 7.6], 0.16, 0.08);

  for (const y of [2.4, 5, 7.5]) wall.block([2.3, 4.72], [y, y + 0.12], 0.17);

  // Gutter and downpipes.
  b.use(0x8c8c8c);
  wall.block([-0.3, length + 0.3], [8.5, 8.72], 0.62, 0.45);

  for (const u of [6, 28.5, 51, 73])
    b.cylinder(wall.at([u, 0, 0.16]), wall.at([u, 8.5, 0.16]), 0.08);
}

/** The painting on the north end: hair, face, jersey and a white collar. */
function northEnd(b: ModelBuilder) {
  const wall = new Elevation(b, [6.66, -51.35], [-14.36, -49.09]);
  const middle = wall.length / 2;
  const v = 0.04;

  const blob = (
    tone: number,
    points: [across: number, up: number][],
    out: number
  ) => {
    b.use(tone);
    wall.face(
      points.map(([x, y]) => [middle + x, y, out] as const),
      [0, 0, 1]
    );
  };

  const oval = (x: number, y: number, wide: number, tall: number) =>
    Array.from({ length: 16 }, (_, i): [number, number] => {
      const angle = (Math.PI * i) / 8;

      return [x + Math.cos(angle) * wide, y + Math.sin(angle) * tall];
    });

  blob(
    DARK,
    [
      [-7.4, 0.2],
      [7.4, 0.2],
      [6.6, 1.5],
      [4.4, 3],
      [1.8, 4.3],
      [-1.8, 4.3],
      [-4.4, 3],
      [-6.6, 1.5],
    ],
    v
  );
  blob(
    LETTER,
    [
      [-4.5, 3],
      [-3.6, 3.7],
      [-0.4, 0.6],
      [-1.2, 0.2],
    ],
    v + 0.01
  );
  blob(
    LETTER,
    [
      [4.5, 3],
      [3.6, 3.7],
      [0.4, 0.6],
      [1.2, 0.2],
    ],
    v + 0.01
  );
  blob(0x9c9c9c, oval(0.1, 8.2, 2.35, 2.5), v + 0.01);
  blob(0xb4b4b4, oval(0, 10.9, 1.45, 0.75), v + 0.02);
  blob(0x808080, oval(0, 6.1, 2, 2.55), v + 0.02);
  blob(0xacacac, oval(-0.3, 8.7, 2, 0.95), v + 0.03);

  for (const side of [-1, 1]) {
    blob(0x505050, oval(side * 0.8, 6.55, 0.36, 0.15), v + 0.03);
    blob(0x686868, oval(side * 0.8, 6.95, 0.5, 0.08), v + 0.03);
  }

  blob(0x5a5a5a, oval(0, 4.85, 0.7, 0.16), v + 0.03);
  blob(
    0x6e6e6e,
    [
      [0, 6.4],
      [0.34, 5.6],
      [-0.2, 5.6],
    ],
    v + 0.03
  );

  // White strips either side of it, where the end's own big door was.
  b.use(CREAM);

  for (const side of [-1, 1])
    patch(wall, around(middle + side * 2.95, 0.2), [4.2, 10.7], v + 0.005);
}

/** Pale sheets in the roof, three staggered rows of them to a side. */
function sheets(b: ModelBuilder) {
  for (const side of [
    {
      // From the north end, on the harbour's slope.
      eave: [
        [7.22, -51.9],
        [16.97, 41.05],
      ],
      ridge: [
        [-3.85, -50.7],
        [6.05, 42.2],
      ],
      rows: [
        [6.1, 0.28],
        [8.2, 0.48],
        [6.4, 0.73],
      ],
    },
    {
      eave: [
        [-14.8, -49.5],
        [-4.95, 43.35],
      ],
      ridge: [
        [-3.85, -50.7],
        [6.05, 42.2],
      ],
      rows: [
        [3.6, 0.29],
        [6.3, 0.52],
        [2.9, 0.73],
      ],
    },
  ]) {
    const [a, c] = side.eave;
    const [d, e] = side.ridge;
    const long = Math.hypot(c[0] - a[0], c[1] - a[1]);

    const at = (u: number, up: number): Vec => {
      const t = u / long;
      const low = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
      const high = [d[0] + (e[0] - d[0]) * t, d[1] + (e[1] - d[1]) * t];

      return [
        low[0] + (high[0] - low[0]) * up,
        8.88 + 3.56 * up,
        low[1] + (high[1] - low[1]) * up,
      ];
    };

    b.use(SHEET, 0x0c0c0c);

    for (const [first, up] of side.rows)
      for (let u = first; u < long - 1.5; u += 5.02)
        b.quad(
          [1, 0, -4],
          at(u - 0.6, up - 0.1),
          at(u + 0.6, up - 0.1),
          at(u + 0.6, up + 0.1),
          at(u - 0.6, up + 0.1)
        );
  }
}

export const shed1: Civic = {
  id: "shed1",
  name: "Shed 1",
  osm: 38138779,
  site: [1749048.7, 5428161.3, 2.3],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    southEnd(b, glass);
    westSide(b);
    northEnd(b);
    sheets(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

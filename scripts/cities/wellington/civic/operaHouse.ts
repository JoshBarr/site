import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Opera House on Manners Street: William Pitt's front of 1913, with
// pilasters between two floors of windows, its name and its date over them, a
// balustrade, and one bay at the end under an arched gable; and in front of
// all that the plain wall and verandah of the shops and the foyer.
//
// The council's 2022 model has the walls, the shops' roof and the verandah's
// flat. The front's measured against it off Tony Hisgett's photo square on
// (2016) and Jonathanischoice's from Te Aro Park (2018), on Wikimedia Commons;
// Kristina D.C. Hoeppner's (2013) has the far end. How far things stand out,
// and what's under the verandah, are guesses. The board for shows is blank.

const PAINT = 0x868686;
const TRIM = 0x949494;
const SHADE = 0x6c6c6c;
const LETTERS = 0x5a5a5a;
const FRAME = 0x3c3c3c;
const FASCIA = 0x8a8a8a;
const DECK = 0x6a6a6a;
const SOFFIT = 0x7c7c7c;
const BOARD = 0x5a5a5a;
const PIER = 0x5c5c5c;
const POLE = 0xb0b0b0;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const DOWN = -2.6;

/** The shops' roof, which the front stands behind, and the cornice. */
const FOOT = 5.96;
const CORNICE: Span = [14.8, 15.5];

/** How far the piers stand out, and the walls the windows are in. */
const FACE = 0.28;
const BAY = 0.16;

const around = (u: number, half: number): Span => [u - half, u + half];

const PILASTERS = [0.45, 4.63, 8.94, 13.2, 17.5, 21.95, 26.8];
const BAYS = [2.62, 6.88, 11.07, 15.27, 19.57];
const END = 24.4;

const UPPER: Span = [10.17, 12.55];
const LOWER: Span = [FOOT, 8.03];

function walls(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const recesses = BAYS.map((u): Opening => ({
    u: around(u, 1),
    y: [FOOT, 13.6],
  }));

  const last: Opening = { u: around(END, 1.62), y: [FOOT, 13.6] };

  b.use(PAINT);
  front.skin(
    [0, front.length],
    [FOOT, CORNICE[0]],
    FACE,
    [...recesses, last],
    BAY
  );

  for (const u of [0.01, front.length - 0.01])
    front.block(around(u, 0.01), [FOOT, CORNICE[0]], FACE, 0, "upright");

  for (const u of BAYS) {
    const holes = [UPPER, LOWER].map((y): Opening => ({
      u: around(u, 0.71),
      y,
    }));

    b.use(PAINT);
    front.skin(around(u, 1), [FOOT, 13.6], BAY, holes);

    for (const hole of holes) {
      front.glaze(glass, hole, { v: 0.08, lit: 0.7 });
      b.use(TRIM);
      front.block(
        hole.u,
        [hole.y[1] - 0.78, hole.y[1] - 0.68],
        0.14,
        0.04,
        "hung"
      );

      for (const side of [-1, 1])
        front.block(
          around(u + side * 0.85, 0.13),
          [hole.y[0], hole.y[1]],
          BAY + 0.07,
          BAY,
          "upright"
        );

      front.block(around(u, 1), [hole.y[1], hole.y[1] + 0.16], BAY + 0.08, BAY);
      front.block(
        around(u, 1),
        [hole.y[1] + 0.16, hole.y[1] + 0.3],
        BAY + 0.18,
        BAY
      );
    }

    front.block(around(u, 1), [9.76, 9.98], BAY + 0.16, BAY);
    b.use(SHADE);
    // A panel of leaves.
    front.shape(
      [
        [u - 0.55, 8.78],
        [u + 0.55, 8.78],
        [u + 0.4, 9.2],
        [u - 0.4, 9.2],
      ],
      BAY + 0.07,
      BAY
    );
  }

  // The end bay has windows in threes, and a small gable between the floors.
  const threes = [UPPER, LOWER].flatMap((y) =>
    [-0.98, 0, 0.98].map((k): Opening => ({ u: around(END + k, 0.37), y }))
  );

  b.use(PAINT);
  front.skin(last.u, last.y, BAY, threes);

  for (const hole of threes) front.glaze(glass, hole, { v: 0.08, lit: 0.8 });

  b.use(TRIM);

  for (const [low, high] of [UPPER, LOWER]) {
    for (const k of [-1.47, -0.49, 0.49, 1.47])
      front.block(
        around(END + k, 0.11),
        [low, high],
        BAY + 0.09,
        BAY,
        "upright"
      );

    front.block(last.u, [high, high + 0.3], BAY + 0.14, BAY);
  }

  front.block(last.u, [9.76, 9.98], BAY + 0.16, BAY);
  front.shape(
    [
      [END - 1.05, 8.33],
      [END + 1.05, 8.33],
      [END, 9.1],
    ],
    BAY + 0.26,
    BAY
  );
  b.use(PAINT);
  front.face(
    [
      [END - 0.68, 8.46, BAY + 0.265],
      [END + 0.68, 8.46, BAY + 0.265],
      [END, 8.94, BAY + 0.265],
    ],
    [0, 0, 1]
  );
}

function order(front: Elevation) {
  const { b } = front;

  for (const u of PILASTERS) {
    b.use(TRIM);
    front.block(around(u, 0.52), [FOOT, 6.3], FACE + 0.2, FACE);
    front.block(around(u, 0.38), [6.3, 13.15], FACE + 0.14, FACE, "upright");
    front.block(around(u, 0.42), [13.15, 13.5], FACE + 0.22, FACE, "hung");
    front.block(around(u, 0.52), [13.5, 13.66], FACE + 0.3, FACE);

    // Its scrolls, and the flutes below them.
    for (const side of [-1, 1])
      front.disc(u + side * 0.38, 13.38, 0.17, FACE + 0.27, {
        sides: 8,
        back: FACE,
      });

    b.use(SHADE);
    front.row(around(u, 0.27), [6.5, 13], FACE + 0.145, 0.24, 0.07);
  }
}

/** One length of the cornice and what's under it, `out` further out. */
function cornice(front: Elevation, span: Span, out: number) {
  const { b } = front;
  const v = FACE + out;

  b.use(TRIM);
  front.moulding(span, [
    [FACE - 0.02, 13.66],
    [v + 0.08, 13.66],
    [v + 0.14, 14.06],
    [v, 14.1],
    [v, 14.76],
    [v + 0.12, 14.96],
    [v + 0.62, 15],
    [v + 0.66, 15.22],
    [v + 0.8, 15.46],
    [-0.02, 15.56],
  ]);
  b.use(SHADE);
  front.row(
    [span[0] + 0.05, span[1] - 0.05],
    [14.79, 14.99],
    v + 0.5,
    0.44,
    0.2,
    v
  );
}

function crown(front: Elevation) {
  const { b } = front;
  const back = -0.42;

  cornice(front, [-0.12, 4.05], 0);
  cornice(front, [4.05, 18.05], 0.16);
  cornice(front, [18.05, 21.35], 0);
  cornice(front, [21.35, front.length + 0.12], 0.16);

  b.use(LETTERS);
  front.letters("THE OPERA HOUSE", [11.3, 14.2, FACE + 0.16], 0.47, {
    font: "slab",
    weight: 0.2,
    depth: 0.06,
  });

  // The balustrade, between piers.
  b.use(PAINT);
  front.block([0, front.length], [15.5, 15.9], 0.3, back);

  for (const [l, r] of [
    [0.95, 4.35],
    [5.1, 8.75],
    [13.5, 17.15],
    [17.95, 21.45],
  ]) {
    b.use(SHADE);
    front.block([l, r], [15.9, 16.62], 0.06, -0.02);
    b.use(TRIM);
    front.row([l + 0.06, r - 0.06], [15.9, 16.62], 0.2, 0.34, 0.19, 0.06);
    front.block([l, r], [16.62, 16.86], 0.32, back);
  }

  for (const [l, r] of [
    [0.02, 0.95],
    [4.35, 5.1],
    [8.75, 9.12],
    [13.1, 13.5],
    [17.15, 17.95],
    [21.45, 22.5],
    [26.4, front.length],
  ]) {
    b.use(PAINT);
    front.block([l, r], [15.9, 17], 0.34, back);
    b.use(TRIM);
    front.block([l - 0.05, r + 0.05], [16.98, 17.16], 0.42, back - 0.05);
  }

  // Its date, over the middle, under a small attic with a spike on it.
  b.use(PAINT);
  front.block([9.12, 13.1], [15.9, 17.45], 0.5, back - 0.12);
  front.block([9.6, 12.62], [17.6, 18.2], 0.34, back);
  b.use(TRIM);
  front.block([9.02, 13.2], [17.42, 17.6], 0.64, back - 0.2);

  for (const side of [-1, 1])
    front.shape(
      [
        [11.11 + side * 1.51, 18.2],
        [11.11 + side * 1.4, 18.5],
        [11.11 + side * 1.1, 18.42],
        [11.11 + side * 0.4, 18.62],
        [11.11, 18.2],
      ],
      0.3,
      0.08
    );

  front.disc(11.11, 18.42, 0.3, 0.36, { sides: 8, back: 0.04 });

  const tip = front.at([11.11, 19.8, 0.2]);

  for (const [a, c] of [
    [-0.12, 0.08],
    [0.12, 0.08],
    [0.12, 0.32],
    [-0.12, 0.32],
  ]
    .map(([u, v]) => front.at([11.11 + u, 18.55, v]))
    .map((p, i, all) => [p, all[(i + 1) % 4]]))
    b.triangle(front.at([11.11, 18.6, 0.2]), a, c, tip);

  front.band(
    [
      [12.4, 16.62],
      [11.95, 16.22],
      [11.11, 16.05],
      [10.27, 16.22],
      [9.82, 16.62],
    ],
    -0.16,
    0.6,
    0.5
  );
  b.use(LETTERS);
  front.letters("1913", [11.11, 16.42, 0.5], 0.56, {
    weight: 0.2,
    depth: 0.06,
  });

  // The arched gable at the end, the wall behind stepped up to a flagpole.
  const arch = head({ u: around(END, 2.68), y: [15.5, 17.12], rise: 1.62 });
  b.use(PAINT);
  front.shape(
    arch.map(([u, y]): Span => [u, y]),
    0.36,
    back
  );
  front.block([22.45, 26.35], [15.5, 17.95], 0.1, -0.95);
  front.block([22.95, 25.85], [17.95, 18.6], 0.05, -0.8);
  b.use(TRIM);
  front.block([22.36, 26.44], [17.82, 17.98], 0.2, -1.02);
  front.block([22.86, 25.94], [18.5, 18.66], 0.14, -0.88);
  front.band(arch, 0.32, FACE + 0.92);
  front.shape(
    [
      [END - 0.95, 18.66],
      [END + 0.95, 18.66],
      [END + 0.7, 18.95],
      [END + 0.24, 19.02],
      [END, 19.24],
      [END - 0.24, 19.02],
      [END - 0.7, 18.95],
    ],
    0.02,
    -0.3
  );
  b.use(POLE);
  b.cylinder(front.at([END, 18.6, -0.4]), front.at([END, 23, -0.4]), 0.06);
}

/** The shops' wall in front, the verandah, and what's under it. */
function street(shops: Elevation, glass: PaneBuilder) {
  const { b } = shops;
  const { length } = shops;
  const out = 0.06;
  const edge = 2.55;

  b.use(PAINT);
  shops.block([0.02, length - 0.02], [3.9, 5.94], out, 0);
  b.use(TRIM);
  shops.block([-0.05, length + 0.05], [5.86, 6.1], out + 0.1, -0.3);

  b.use(FRAME);
  shops.block([6.7, 15.3], [4.55, 5.78], out + 0.2, out);
  b.use(BOARD, 0x3c3c3c);
  shops.block([6.8, 15.2], [4.65, 5.68], out + 0.22, out + 0.1);

  b.use(DECK);
  shops.moulding(
    [-0.1, length + 0.1],
    [
      [edge - 0.05, 4],
      [0, 4.1],
    ],
    false
  );
  b.use(SOFFIT, 0x3c3c3c);
  shops.moulding(
    [-0.1, length + 0.1],
    [
      [0, 3.62],
      [edge - 0.05, 3.62],
    ],
    false
  );
  b.use(FASCIA);
  shops.block([-0.2, length + 0.2], [3.5, 4.12], edge + 0.08, edge - 0.08);
  shops.block([-0.24, length + 0.24], [4.12, 4.2], edge + 0.18, edge - 0.08);
  b.use(LETTERS, 0x3c3c3c);
  shops.letters("THE OPERA HOUSE", [9.2, 3.64, edge + 0.08], 0.33, {
    font: "slab",
    weight: 0.14,
    depth: 0.03,
    flat: true,
  });

  // Glass between piers, all along.
  const bays = 9;
  const step = length / bays;

  const holes = Array.from({ length: bays }, (_, i): Opening => ({
    u: [i * step + 0.22, (i + 1) * step - 0.22],
    y: [i < 5 && i > 0 ? DOWN : 0.95, 3.2],
  }));

  b.use(PIER);
  shops.skin([0, length], [DOWN, 3.7], out + 0.14, holes, out);

  holes.forEach((hole, i) =>
    shops.glaze(glass, hole, {
      v: out + 0.06,
      across: 3,
      rise: 2.3,
      from: 0.45,
      lit: 1,
      glow: i < 5 && i > 0 ? 0xb8 : 0x90,
    })
  );

  b.use(LAMP_OFF, LAMP);

  for (let i = 0; i < bays; i++)
    shops.block(
      around((i + 0.5) * step, 0.14),
      [3.52, 3.62],
      edge - 0.9,
      edge - 1.18,
      "hung"
    );
}

export const operaHouse: Civic = {
  id: "opera-house",
  name: "The Opera House",
  osm: 260864067,
  site: [1748868.3, 5427350.4, 3.5],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    // Seen from Manners Street and Te Aro Park.
    const front = new Elevation(b, [-21.51, 0.44], [0.14, 17.02]);

    walls(front, glass);
    order(front);
    crown(front);
    street(new Elevation(b, [-22.86, 3.24], [1.17, 21.87]), glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

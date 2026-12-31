import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, verandah } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { ruled } from "./featherstonParts";
import { around, bar, patch, post } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Brandon Street Chambers, 20 Brandon Street, of 1911: red brick piers with
// stone between them, over an arcade that a verandah half hides. It's a front
// on the council's block, measured on the council's picture from the air
// (2022). How it's put together is from an Evening Post photo of the 1940s in
// the National Library, and one of 2021 on Wikimedia Commons shows it end on.
// The balustrade in that old photo looks to have gone, so the parapet's plain
// between its pedestals. The shops under the verandah are guessed.

const BRICK = 0x62;
const STONE = 0x92;
const JOINERY = 0x48;

const grey = (tone: number) => tone * 0x010101;

const WALL = 0.24;
const PIER = 0.38;
const LENGTH = 17.98;

const PIERS = [0.44, 3.87, 7.32, 10.65, 14.05, 17.52];

const STOREYS: Span[] = [
  [6.2, 8.5],
  [10.2, 12.2],
  [13.5, 15.2],
];

const SPANDRELS: Span[] = [
  [8.6, 9.85],
  [12.3, 13.4],
];

function bay(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;
  const middle = (l + r) / 2;

  for (const y of STOREYS) {
    for (const u of [
      [l, middle - 0.2],
      [middle + 0.2, r],
    ] satisfies Span[])
      sashes(
        wall,
        glass,
        { u, y },
        { v: 0.08, paint: grey(JOINERY), lit: 0.35 }
      );

    b.use(grey(STONE));
    patch(wall, around(middle, 0.2), y, 0.09);
    post(wall, [middle, 0.1], [y[0] + 0.15, y[1] - 0.2], 0.14, [-1, 0, 1]);
    wall.block(around(middle, 0.2), [y[1] - 0.2, y[1]], 0.27, 0.09, "hung");
    bar(wall, [l, r], [y[0] - 0.12, y[0] + 0.02], 0.28, 0.02);
  }

  for (const [low, high] of SPANDRELS) {
    b.use(grey(STONE));
    patch(wall, [l, r], [low - 0.1, high + 0.35], 0.16);
    b.use(grey(STONE - 0x14));
    wall.surround(
      { u: [l + 0.16, r - 0.16], y: [low + 0.2, high - 0.22] },
      0.06,
      0.22,
      0.16
    );
    wall.disc(middle, (low + high) / 2, 0.34, 0.27, { sides: 10, back: 0.16 });
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = ruled(b, [-14.2, 10.7], [2.2, 18], 0);

  const bays = PIERS.slice(1).map((u, i): Span => [PIERS[i] + 0.6, u - 0.6]);

  b.use(grey(BRICK));
  wall.skin(
    [0, LENGTH],
    [6, 15.4],
    WALL,
    bays.map((u): Opening => ({ u, y: [6.05, 15.3] }))
  );

  for (const u of bays) bay(wall, glass, u);

  // The piers' brick is banded: every few courses stand back.
  for (const u of PIERS) {
    b.use(grey(BRICK));

    for (let y = 6; y < 15.2; y += 0.94)
      wall.block(around(u, 0.42), [y, Math.min(y + 0.82, 15.4)], PIER, WALL);
  }

  b.use(grey(STONE));
  bar(wall, [0, LENGTH], [9.88, 10.08], PIER + 0.07, 0.1);

  // Its cornice, and the parapet's pedestals over the piers.
  wall.moulding(
    [0, LENGTH],
    [
      [WALL, 15.3],
      [PIER + 0.05, 15.3],
      [PIER + 0.05, 15.62],
      [PIER + 0.3, 15.9],
      [1.05, 16.05],
      [1.1, 16.4],
      [-0.1, 16.45],
    ]
  );
  b.use(grey(STONE - 0x0c));
  wall.row([0.1, LENGTH - 0.1], [15.66, 15.9], PIER + 0.26, 0.5, 0.22, PIER);
  b.use(grey(BRICK));
  wall.block([0, LENGTH], [16.4, 17.12], 0.32, -0.12);
  b.use(grey(STONE));
  wall.block([0, LENGTH], [17.05, 17.2], 0.4, -0.2);

  for (const u of PIERS) wall.block(around(u, 0.36), [16.4, 17.42], 0.42, -0.2);

  // The arcade: two wide arches, and a doorway between them.
  const arches: Opening[] = [
    { u: [1, 6.6], y: [-0.2, 5.25], rise: 1.7 },
    { u: [7.75, 10.05], y: [-0.2, 5.1], rise: 1.12 },
    { u: [11.2, 16.8], y: [-0.2, 5.25], rise: 1.7 },
  ];

  b.use(grey(STONE));
  wall.skin([0, LENGTH], [-1.4, 5.5], WALL, arches);
  wall.moulding(
    [0, LENGTH],
    [
      [WALL, 5.42],
      [0.42, 5.5],
      [0.62, 5.78],
      [0.62, 5.98],
      [0.1, 6.06],
    ]
  );

  for (const hole of arches) {
    const wide = hole.u[1] - hole.u[0];

    wall.glaze(
      glass,
      { u: hole.u, y: [3.1, hole.y[1]] },
      { v: 0.08, across: Math.round(wide / 0.8), lit: 1, glow: 0x60 }
    );
    wall.glaze(
      glass,
      { u: hole.u, y: [0.35, 3] },
      { v: 0.08, across: Math.round(wide / 1.4), lit: 1, glow: 0xa0 }
    );
    b.use(grey(JOINERY));
    patch(wall, hole.u, [-0.6, 0.35], 0.1);
    patch(wall, hole.u, [3, 3.1], 0.14);
    b.use(grey(STONE));
    wall.surround(hole, 0.14, WALL + 0.08, WALL);
  }

  // Under the ledge, two brackets to the doorway.
  for (const u of [7.45, 10.35])
    wall.block(around(u, 0.16), [4.5, 5.45], WALL + 0.24, WALL, "hung");

  verandah(wall, [0.05, LENGTH - 0.12], {
    out: 2.5,
    from: WALL,
    edge: [2.95, 3.28],
    soffit: 3,
    lamps: [3.8, 8.9, 14],
    rods: [0.44, 7.32, 10.65, 17.4].map((u) => [u, 4.9] as const),
  });

  return { solid: b.build(), glass: glass.build() };
}

export const brandonChambers: Civic = {
  id: "brandon-chambers",
  name: "Brandon Street Chambers",
  osm: 918604128,
  site: [1748784.5, 5428282.7, 1.9],
  create: build,
};

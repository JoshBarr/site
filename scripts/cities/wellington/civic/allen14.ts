import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { hood, pierced, sashed } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { DOWN, leads } from "./wakefieldParts";
import { ledge } from "./warehouseParts";

// The New Zealand Fruit and Produce Company's warehouse at 14 to 16 Allen
// Street, by Thomas Turnbull and Son, 1905: a stone-coloured front with a row
// of tall round arches over a band of little balusters, a heavy cornice and a
// plain parapet. A flat has been built on its roof, its gable to the street.
//
// The council's block has the walls, the roof and the flat. The front was
// measured off its aerial photo (2022), and checked against the agent's photos
// of the street and the roofs from the sale of 26 Blair Street (Bayleys, 2018),
// which show it only from a long way off.
//
// Guessed: the heights to a third of a metre, how far things stand out, the
// arches' mouldings and the shops at the street, all of which the photos are
// too small to show. The shops' signs are left blank, and one that was on the
// parapet in 2018 is left out.

const STONE = 0x7e7e7e;
const PALE = 0xa2a2a2;
const DEEP = 0x6c6c6c;
const PAINT = 0xa8a8a8;
const DARK = 0x4a4a4a;

const GLASS = 0.08;
const FACE = 0.3;
const PIER = 0.42;

const SPAN: Span = [0, 15.02];
const ARCHES: Span = [6.35, 9.1];
const SPRING = 7.95;

const WIDE: readonly Span[] = [
  [2.7, 5.0],
  [5.65, 7.95],
  [8.85, 11.15],
  [11.8, 14.1],
];

const NARROW: Span = [0.8, 1.7];

/** The street floor's piers, one between each pair of shops. */
const PIERS: readonly Span[] = [
  [0, 0.3],
  [2.15, 2.65],
  [8.05, 8.7],
  [14.35, 15.02],
];

function arches(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = [NARROW, ...WIDE].map((u): Opening => ({
    u,
    y: ARCHES,
    rise: u[1] - u[0] > 1 ? 1.12 : 0.45,
  }));

  b.use(STONE);
  pierced(wall, SPAN, [4.5, 10.4], FACE, holes, 0.02);

  for (const hole of holes) {
    const wide = hole.u[1] - hole.u[0] > 1;

    sashed(wall, glass, hole, {
      v: GLASS,
      paint: PAINT,
      meet: 0,
      frame: 0.1,
      lit: 0.5,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: wide ? [0.34, 0.68] : [0.5],
      across: [[SPRING - 0.05]],
      wide: 0.09,
    });
    b.use(DEEP);
    hood(wall, hole, { wide: 0.14, v: FACE + 0.06, back: FACE, gap: 0.04 });
    b.use(PALE);
    hood(wall, hole, { wide: 0.1, v: FACE + 0.13, back: FACE, gap: 0.18 });
  }

  // The arches spring from a moulding on each length of wall between them.
  const edges = [0.12, ...holes.flatMap(({ u }) => [...u]), 14.95];

  for (let i = 0; i < edges.length; i += 2) {
    const [l, r] = [edges[i], edges[i + 1]];
    b.use(PALE);
    ledge(wall, [l + 0.02, r - 0.02], [7.78, 7.98], FACE + 0.12, FACE);
  }

  // Under them a sill, a band of small balusters, and a cornice.
  b.use(PALE);
  ledge(wall, SPAN, [6.08, 6.36], FACE + 0.26, 0.05);
  ledge(wall, SPAN, [4.86, 5.24], FACE + 0.36, 0.05);
  b.use(DARK);
  patch(wall, [0.3, 14.75], [5.24, 6.08], FACE + 0.01);
  b.use(STONE);
  bar(wall, SPAN, [5.24, 5.36], FACE + 0.13, FACE);
  bar(wall, SPAN, [5.94, 6.1], FACE + 0.13, FACE);

  for (const u of [0.15, 2.2, 5.3, 8.4, 11.5, 14.6])
    wall.block(around(u, 0.26), [5.24, 6.08], FACE + 0.16, FACE, "upright");
  b.use(0x969696);

  for (const u of [
    [0.55, 1.8],
    [2.6, 4.9],
    [5.7, 8.0],
    [8.8, 11.1],
    [11.9, 14.2],
  ] satisfies Span[])
    wall.row(u, [5.34, 5.96], FACE + 0.11, 0.29, 0.14, FACE);
}

/** The great cornice, and the parapet in two steps over it. */
function crown(wall: Elevation) {
  const { b } = wall;
  b.use(STONE);
  wall.moulding(SPAN, [
    [FACE, 9.72],
    [FACE + 0.08, 9.76],
    [FACE + 0.08, 9.9],
    [FACE, 9.94],
  ]);
  b.use(PALE);
  wall.moulding(
    [SPAN[0] - 0.04, SPAN[1] + 0.02],
    [
      [FACE, 10.2],
      [FACE + 0.12, 10.24],
      [FACE + 0.2, 10.46],
      [FACE + 0.26, 10.62],
      [FACE + 0.72, 10.7],
      [FACE + 0.74, 10.94],
      [FACE + 0.84, 11.12],
      [FACE - 0.02, 11.26],
    ]
  );
  b.use(STONE);
  wall.block(SPAN, [11.2, 12.1], FACE - 0.02, -0.1);
  b.use(PALE);
  ledge(wall, SPAN, [11.98, 12.24], FACE + 0.14, 0.02);
  b.use(DEEP);
  wall.block(SPAN, [12.2, 13.6], FACE - 0.08, -0.24);
  b.use(PALE);
  wall.block([SPAN[0] - 0.02, SPAN[1]], [13.52, 14.12], FACE + 0.04, -0.3);
}

function shops(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes: Opening[] = [
    { u: [0.55, 1.95], y: [DOWN, 2.75] },
    { u: [2.8, 7.9], y: [0.25, 3.35] },
    { u: [8.85, 11.35], y: [DOWN, 3.35] },
    { u: [11.65, 14.2], y: [0.25, 3.35] },
  ];

  b.use(DARK);
  wall.skin(SPAN, [DOWN, 4.6], FACE - 0.05, holes, 0.02);

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    const parts = Math.max(2, Math.round((r - l) / 1.25));

    sashed(
      wall,
      glass,
      { ...hole, y: [Math.max(hole.y[0], 0), hole.y[1]] },
      {
        v: GLASS,
        paint: 0x666666,
        meet: 0,
        frame: 0.09,
        lit: 1,
        glow: 0x7a,
        seed: i + 3,
      }
    );
    leads(
      wall,
      { ...hole, y: [Math.max(hole.y[0], 0), hole.y[1]] },
      {
        v: GLASS + 0.035,
        up: Array.from({ length: parts - 1 }, (_, k) => (k + 1) / parts),
        across: [[2.45]],
        wide: 0.08,
      }
    );

    if (hole.y[0] < 0) {
      b.use(DEEP);
      wall.block([l, r], [DOWN, 0], FACE - 0.08, 0.02);
    }
  }

  // Pale boards over the shops, and one over the door at the left.
  b.use(PALE, 0x0c0c0c);
  bar(wall, [2.75, 7.98], [3.5, 3.86], FACE + 0.16, FACE - 0.05);
  bar(wall, [8.8, 14.25], [3.5, 3.86], FACE + 0.16, FACE - 0.05);
  wall.block([0.38, 2.08], [2.95, 4.2], FACE + 0.05, FACE - 0.05);

  for (const [l, r] of PIERS) {
    b.use(l > 2 && l < 3 ? STONE : DEEP);
    wall.block([l, r], [DOWN, 4.5], PIER, 0.1, "upright");
    b.use(STONE);
    wall.block([l - 0.04, r + 0.04], [4.3, 4.56], PIER + 0.08, FACE);
    wall.block([l - 0.04, r + 0.04], [DOWN, 0.42], PIER + 0.07, FACE);
  }

  b.use(STONE);
  bar(wall, SPAN, [4.54, 4.9], FACE + 0.1, FACE - 0.05);
}

/** The rooftop flat's gable: a wide window under deep barge boards. */
function gable(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [10.49, 5.38], [12.93, 0.11]);
  const { length } = wall;
  const middle = length / 2;
  const hole: Opening = { u: [middle - 1.7, middle + 1.7], y: [14.1, 15.3] };

  wall.glaze(glass, hole, { v: 0.1, across: 5, lit: 1, glow: 0x7c });
  b.use(0xb4b4b4);
  wall.surround(hole, 0.1, 0.16);

  for (const share of [0.2, 0.4, 0.6, 0.8])
    patch(wall, around(hole.u[0] + 3.4 * share, 0.04), [14.1, 15.3], 0.13);

  for (const side of [-1, 1]) {
    const at = (share: number) => middle + side * share * (middle + 0.15);

    wall.shape(
      [
        [at(1), 14.72],
        [at(1), 14.94],
        [at(0), 16.22],
        [at(0), 16.0],
      ],
      0.42,
      0
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, [12.25, 11.32], [18.63, -2.32]);

  arches(wall, glass);
  crown(wall);
  shops(wall, glass);
  gable(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const allen14: Civic = {
  id: "allen-14",
  name: "New Zealand Fruit and Produce Company’s Warehouse, 14 to 16 Allen Street",
  osm: 293131742,
  site: [1749220.5, 5427199.4, 2.1],
  create,
};

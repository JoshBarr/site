import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { allGlass, pierced, steel } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { Panes } from "./quayParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Arco House, 45 to 47 Cuba Street (1908), plain by its neighbours: two
// storeys of wide steel windows in dark green plaster with paler panels under
// them, its name in relief along the parapet, and a glass verandah.
//
// The council's block is behind it. The front is off Itineris55's photo of
// November 2022 and the edge of Paora's of May 2026 on Wikimedia Commons,
// measured against the block and the council's aerial photos (2022).
//
// Guessed: how far things stand out. The bar's sign that hangs over the door
// is left blank, since only half its name shows in the photo.

const GREEN = 0x565656;
const EDGE = 0x626262;
const LETTER = 0x787878;
const PANEL = 0x7e7e7e;
const SUNK = 0x6a6a6a;
const OCHRE = 0x7c7c7c;
const BLACK = 0x3c3c3c;
const STEEL = 0x484848;

const FACE = 0.3;
const GLASS = 0.12;
const LENGTH = 9.47;

const CORNICE = 13.23;
const PARAPET = 13.8;
const TOP = 14.57;

const foot = (u: number) => 0.02 * u - 0.02;

/** Each window's place along the front, and how many panes wide it is. */
const BAYS: [Span, number][] = [
  [[0.35, 1.47], 2],
  [[2.18, 4.35], 3],
  [[5.13, 7.25], 3],
  [[7.92, 9.08], 2],
];

const FLOORS: Span[] = [
  [6.07, 8.6],
  [9.93, 12.15],
];

const HOLES = FLOORS.flatMap((y) => BAYS.map(([u]): Opening => ({ u, y })));

function windows(front: Elevation, glass: Panes) {
  const { b } = front;

  for (const [low, high] of FLOORS)
    for (const [u, across] of BAYS) {
      steel(
        front,
        glass,
        { u, y: [low, high] },
        { v: GLASS, grid: [across, 3] }
      );
      b.use(STEEL);
      patch(front, u, [high - 0.07, high], GLASS + 0.02);
      patch(front, u, [low, low + 0.07], GLASS + 0.02);

      for (const at of [u[0] + 0.035, u[1] - 0.035])
        patch(front, around(at, 0.035), [low, high], GLASS + 0.02);

      // The panel under it: a pale frame round a sunk middle.
      const [foot, head] = [low - 0.72, low - 0.06];
      b.use(PANEL);
      front.block([u[0] - 0.04, u[1] + 0.04], [head, low], FACE + 0.1, GLASS);
      patch(front, u, [foot, head], FACE + 0.012);
      b.use(SUNK);
      patch(
        front,
        [u[0] + 0.16, u[1] - 0.16],
        [foot + 0.13, head - 0.14],
        FACE + 0.018
      );
      b.use(GREEN);
      patch(
        front,
        [u[0] + 0.16, u[1] - 0.16],
        [head - 0.24, head - 0.14],
        FACE + 0.022
      );
    }
}

function crown(front: Elevation) {
  const { b } = front;
  b.use(EDGE);
  front.moulding(
    [0, LENGTH],
    [
      [FACE, CORNICE],
      [FACE + 0.14, CORNICE + 0.04],
      [FACE + 0.16, CORNICE + 0.2],
      [FACE + 0.42, CORNICE + 0.3],
      [FACE + 0.46, PARAPET - 0.08],
      [FACE + 0.46, PARAPET],
      [FACE, PARAPET + 0.04],
    ]
  );
  b.use(GREEN);
  patch(front, [0, LENGTH], [PARAPET, TOP], FACE);

  // A border round the name, and the bar between its two words.
  b.use(EDGE);
  front.block([0, LENGTH], [TOP - 0.13, TOP], FACE + 0.1, 0);

  for (const u of [
    [0, 0.42],
    [LENGTH - 0.42, LENGTH],
  ] satisfies Span[])
    front.block(u, [PARAPET, TOP], FACE + 0.08, FACE);

  front.block([3.5, 5.75], [PARAPET + 0.12, TOP - 0.24], FACE + 0.08, FACE);
  b.use(LETTER);

  for (const [text, u] of [
    ["ARCO", 2.05],
    ["HOUSE", 7.35],
  ] as const)
    front.letters(text, [u, PARAPET + 0.14, FACE], 0.4, {
      weight: 0.17,
      depth: 0.05,
    });
}

/** Clear glass on steel bars that slope down from the wall to a beam. */
function canopy(front: Elevation, glass: Panes) {
  const { b } = front;
  const [near, far] = [FACE, 2.7];
  const [high, low] = [5.2, 4.12];

  glass.sheet(
    [
      front.at([-0.05, low, far]),
      front.at([LENGTH + 0.05, low, far]),
      front.at([LENGTH + 0.05, high, near]),
      front.at([-0.05, high, near]),
    ],
    [0, 1, 0],
    12,
    1,
    { tone: 0.05, day: 0.05, night: 0.02, mesh: 0 }
  );
  b.use(STEEL);

  for (let i = 0; i <= 12; i++) {
    const u = around((LENGTH * i) / 12, 0.03);

    front.moulding(u, [
      [near, high + 0.02],
      [near, high + 0.1],
      [far, low + 0.1],
      [far, low + 0.02],
    ]);
  }

  front.block([-0.05, LENGTH + 0.05], [3.86, 4.06], far - 0.05, far - 0.2);

  // Level arms that carry the beam, and a lantern hung under each.
  for (const u of [0.2, 1.82, 4.74, 7.62, LENGTH - 0.2]) {
    b.use(STEEL);
    front.block(around(u, 0.04), [3.88, 4], far - 0.2, FACE);

    if (u < 1 || u > 9) continue;

    front.block(around(u, 0.09), [3.02, 3.4], FACE + 0.42, FACE + 0.24);
    front.block(around(u, 0.02), [3.4, 3.9], FACE + 0.35, FACE + 0.31);
    b.use(0x808080, 0xffffff);
    patch(front, around(u, 0.06), [3.08, 3.32], FACE + 0.425);
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  shops(
    front,
    glass,
    [
      { span: [0.35, 1.38], over: 1, seed: 5 },
      { span: [2.15, 4.4], over: 1, seed: 8 },
      { span: [5.15, 7.4], door: [5.2, 6.1], over: 1, seed: 13 },
    ],
    {
      foot,
      top: 3.5,
      v: FACE,
      tone: OCHRE,
      riser: 0.75,
      transom: 0.55,
      frame: BLACK,
    }
  );
  b.use(OCHRE);
  patch(front, [0, LENGTH], [3.85, 5.05], FACE);
  bar(front, [0, 5.15], [1.62, 1.68], FACE + 0.03, FACE);

  // The way up to the flats: two doors of six pale panels in black.
  const ground = foot(8.5);
  b.use(BLACK);
  patch(front, [7.85, 9.12], [ground, 3.5], FACE + 0.02);
  b.use(OCHRE);

  for (const u of [8.25, 8.72])
    for (const y of [0.35, 1.05, 1.75])
      front.block(around(u, 0.16), [y, y + 0.52], FACE + 0.045, FACE + 0.02);

  // The bar's own sign, square to the wall.
  b.use(BLACK);
  front.block([4.7, 4.78], [2.72, 3.12], FACE + 1.15, FACE + 0.3);
}

function create() {
  const b = new ModelBuilder();
  const shown = new PaneBuilder();
  const glass = new Panes();
  const front = new Elevation(b, [-7.69, -8.82], [-11.44, -0.12]);

  b.use(GREEN);
  pierced(front, [0, LENGTH], [5.05, CORNICE], FACE, HOLES, GLASS - 0.06);
  ends(front, [0, LENGTH], [-1, TOP], FACE);
  windows(front, glass);
  crown(front);

  // The downpipes, one in from each end.
  b.use(EDGE);

  for (const u of [0.1, LENGTH - 0.12]) {
    front.block(around(u, 0.05), [5.05, 12.9], FACE + 0.1, FACE, "upright");
    front.block(around(u, 0.13), [12.85, 13.12], FACE + 0.2, FACE);
  }

  street(front, shown);
  canopy(front, glass);

  return { solid: b.build(), glass: allGlass(shown, glass) };
}

export const arcoHouse: Civic = {
  id: "arco-house",
  name: "Arco House",
  osm: 1152668273,
  site: [1748832.7, 5427454.5, 2.8],
  // The council's verandah, a sloping slab.
  gone: [
    {
      outline: [
        [-7.55, -8.95],
        [-11.6, 0.4],
        [-14.6, -0.9],
        [-10.5, -10.2],
      ],
      high: 5.6,
    },
  ],
  create,
};

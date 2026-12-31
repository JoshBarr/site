import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { sashed } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { capital, DOWN, leads } from "./wakefieldParts";
import { ledge } from "./warehouseParts";

// The narrow commercial building of 1906 at 290 Wakefield Street, beside
// Tadix House: three bays of cream plaster, with pilasters whose heads are
// leafy, two floors of windows in threes, a cornice, and a dark shopfront.
//
// The council's block has the walls and roof. The front was measured off its
// aerial photos (2022) and the agent's photo of the corner next door (Bayleys,
// 2023).
//
// Guessed: how far things stand out, and the shopfront's doors and glass,
// which the photo shows from one side only. The shop's two signs are left
// blank, since who has it now couldn't be found.

const CREAM = 0xb4b4b4;
const LEDGE = 0xc0c0c0;
const SHADE = 0x8e8e8e;
const PAINT = 0xc6c6c6;
const DARK = 0x464646;
const BOARD = 0xa8a8a8;

const GLASS = 0.08;
const FACE = 0.3;
const PIER = 0.44;

const SPAN: Span = [0, 8.26];

const PIERS: Span[] = [
  [0.02, 0.5],
  [2.85, 3.4],
  [5.6, 6.1],
  [7.96, 8.26],
];

const BAYS: Span[] = [
  [0.9, 2.55],
  [3.75, 5.3],
  [6.45, 7.75],
];

const TOP: Span = [8.85, 11.2];
const FIRST: Span = [5.0, 7.38];

function floors(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = BAYS.flatMap((u): Opening[] => [
    { u, y: TOP },
    { u, y: FIRST },
  ]);

  b.use(CREAM);
  wall.skin(SPAN, [4.0, 12.6], FACE, holes, 0.02);

  for (const hole of holes) {
    const [low, high] = hole.y;

    sashed(wall, glass, hole, {
      v: GLASS,
      paint: PAINT,
      meet: 0,
      frame: 0.1,
      lit: 0.45,
    });
    leads(wall, hole, {
      v: GLASS + 0.035,
      up: [0.34, 0.66],
      across: [[low + (high - low) * 0.7]],
      wide: 0.1,
    });
  }

  for (const [i, [from]] of PIERS.slice(1).entries()) {
    const bay: Span = [PIERS[i][1], from];

    b.use(LEDGE);
    ledge(wall, bay, [8.58, 8.8], FACE + 0.15, 0.1, false);
    ledge(wall, bay, [7.68, 7.8], FACE + 0.08, FACE, false);
    ledge(wall, bay, [4.68, 4.92], FACE + 0.15, 0.1, false);
    bar(wall, bay, [11.42, 11.54], FACE + 0.07, FACE);
  }

  for (const [i, pier] of PIERS.entries()) {
    b.use(LEDGE);
    wall.block(pier, [4.3, 12.1], PIER, FACE, "upright");
    wall.block(
      [pier[0] - 0.05, pier[1] + 0.05],
      [4.34, 4.62],
      PIER + 0.06,
      FACE
    );

    if (i < 3)
      capital(wall, pier, [11.0, 11.58], {
        v: PIER,
        back: FACE,
        tone: LEDGE,
        dark: SHADE,
      });
  }
}

/** The cornice, and the parapet over it with a coping. */
function crown(wall: Elevation) {
  const { b } = wall;
  b.use(LEDGE);
  wall.moulding(SPAN, [
    [FACE, 11.98],
    [PIER + 0.02, 12.02],
    [PIER + 0.04, 12.25],
    [PIER + 0.16, 12.36],
    [PIER + 0.2, 12.5],
    [PIER + 0.5, 12.58],
    [PIER + 0.52, 12.76],
    [PIER + 0.58, 12.86],
    [0.2, 12.98],
  ]);
  b.use(CREAM);
  wall.block(SPAN, [12.85, 13.72], 0.24, -0.2);
  b.use(LEDGE);
  wall.block([-0.03, SPAN[1]], [13.68, 13.88], 0.34, -0.24);

  for (const u of [0.26, 8.0])
    wall.block(around(u, 0.24), [12.9, 13.95], 0.36, -0.24);
}

function shopfront(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes: Opening[] = [
    { u: [0.75, 2.6], y: [DOWN, 2.35] },
    { u: [3.0, 4.7], y: [-0.35, 2.35] },
    { u: [5.15, 5.95], y: [DOWN, 2.35] },
    { u: [6.15, 7.85], y: [DOWN, 2.35] },
  ];

  b.use(DARK);
  wall.skin(SPAN, [DOWN, 4.05], FACE - 0.04, holes, 0.02);

  for (const [i, hole] of holes.entries()) {
    const [l, r] = hole.u;
    const low = Math.max(hole.y[0], -0.7);

    wall.glaze(
      glass,
      { u: [l, r], y: [low, 2.35] },
      { v: GLASS, across: 1, lit: 1, glow: 0x7c, seed: i + 2 }
    );
    b.use(i === 3 ? 0x8c8c8c : 0x585858);

    for (const u of [l + 0.05, r - 0.05, ...(r - l > 1 ? [(l + r) / 2] : [])])
      patch(wall, around(u, 0.045), [low, 2.35], GLASS + 0.03);

    for (const y of [low + 0.06, 1.75, 2.3])
      patch(wall, [l, r], around(y, 0.05), GLASS + 0.032);
    b.use(0x545454);
    wall.block([l, r], [DOWN, low], FACE - 0.06, 0.02);
  }

  // The cornice over the shop, and its two boards.
  b.use(0x5c5c5c);
  ledge(wall, SPAN, [3.96, 4.34], PIER + 0.24, 0.1);
  b.use(BOARD, 0x0e0e0e);
  wall.block([0.15, 5.0], [2.55, 3.85], FACE + 0.1, FACE - 0.04);
  wall.block([5.3, 8.15], [2.05, 2.5], FACE + 0.12, FACE - 0.04);
  b.use(0x747474);
  wall.surround({ u: [0.22, 4.93], y: [2.62, 3.78] }, 0.05, FACE + 0.13, FACE);

  // Its hanging sign, blank too, and two planters by the door.
  b.use(0x9a9a9a);
  wall.block(around(1.9, 0.05), [1.8, 2.75], PIER + 1.35, PIER + 0.1);

  for (const u of [0.9, 2.55]) {
    b.use(0x5c5c5c);
    wall.moulding(around(u, 0.34), [
      [FACE, -0.98],
      [FACE + 0.4, -0.98],
      [FACE + 0.5, -0.45],
      [FACE, -0.45],
    ]);
    b.use(0x6e6e6e);

    for (const k of [-0.2, 0, 0.2])
      wall.block(
        around(u + k, 0.09),
        [-0.46, -0.12 - Math.abs(k)],
        FACE + 0.36,
        FACE + 0.12
      );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, [6.64, -10.46], [-0.15, -15.17]);

  floors(wall, glass);
  crown(wall);
  shopfront(wall, glass);

  // The front's own thickness, where it stands past its neighbour's wall.
  const side = new Elevation(b, [5.76, -8.71], wall.place(0, FACE));
  b.use(CREAM);
  patch(side, [0, side.length], [4.0, 13.7], 0.03);
  b.use(DARK);
  patch(side, [0, side.length], [DOWN, 4.0], 0.03);

  return { solid: b.build(), glass: glass.build() };
}

export const wakefield290: Civic = {
  id: "wakefield-290",
  name: "290 Wakefield Street",
  osm: 919975831,
  site: [1749354.1, 5427175.9, 2.4],
  create,
};

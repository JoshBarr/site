import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, scroll, turned } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts, strut } from "./ghuzneeParts";
import { around, patch, rim } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import {
  lamps,
  plainWindows,
  posts,
  returns,
  shade,
  shopRow,
} from "./upperCubaParts";
import type { Civic } from "./types";

// Maguire's Building, 166 to 172 Cuba Street (1901): two storeys of round
// windows in threes over shops, in cement that's never been painted, with a
// little column between each window and the next, bracketed cornices and urns
// along the parapet.
//
// The council's block is behind it, with its four roofs. The front is off
// Heritage New Zealand's photo of it, one of Ewan Munro's of the street (2012)
// and one of Tom Ackroyd's (2024), which has the urns still there. The sizes
// are from the council's aerial photos (2022), as are the back's windows.
//
// Guessed: the shops, which have changed since, and so have plain boards; and
// the carving on the little columns' heads, which is only blocks here.

const CEMENT = 0x747474;
const PALE = 0x8a8a8a;
const GRIMY = 0x636363;
const SASH = 0x5a5a5a;
const BOARD = 0x7e7e7e;

const LINE: Place[] = [
  [8.62, 15.45],
  [17.15, -3.84],
];

const VERANDAH: Span = [3.55, 4.05];
const REACH = 2.85;
const STRING = 8.1;
const CORNICE = 11.3;
const TOP = 13.45;

const PILASTERS = [0.4, 5.42, 10.45, 15.6, 20.68];

/** The windows' middles, in threes between the pilasters. */
const THREES = [
  [1.52, 2.88, 4.24],
  [6.55, 7.92, 9.28],
  [11.62, 13.02, 14.42],
  [16.76, 18.14, 19.52],
];

const HALF = 0.47;

/** Each storey: its sills, where its arches start, and their tops. */
const STOREYS = [
  { sill: 5.28, spring: 6.95, top: 7.42 },
  { sill: 9.28, spring: 10.48, top: 10.95 },
];

const ground = (u: number) => 0.2 - u * 0.029;

/** Three windows with a little column at each side of each. */
function three(
  wall: Elevation,
  glass: PaneBuilder,
  middles: readonly number[],
  { sill, spring, top }: (typeof STOREYS)[number]
) {
  const { b } = wall;

  const holes = middles.map((u): Opening => ({
    u: around(u, HALF),
    y: [sill, top],
    rise: HALF,
  }));

  const gap = middles[1] - middles[0];

  const columns = [middles[0] - gap / 2, ...middles.map((u) => u + gap / 2)];

  for (const hole of holes) {
    sashes(wall, glass, hole, { v: -0.2, paint: SASH, meet: 0.5, lit: 0.5 });
    b.use(CEMENT);
    rim(wall, head(hole), 0.13, 0.012);
  }

  // The hoods, from one column's head to the next.
  b.use(PALE);

  for (const hole of holes)
    wall.band(
      head({
        u: [hole.u[0] - 0.14, hole.u[1] + 0.14],
        y: [0, top + 0.14],
        rise: HALF + 0.1,
      }),
      0.09,
      0.16,
      0,
      false
    );

  for (const [i, u] of columns.entries()) {
    const half = i % 3 ? 0.17 : 0.14;
    b.use(CEMENT);
    wall.block(around(u, half), [sill, spring - 0.3], 0.11, 0, "upright");
    b.use(PALE);
    wall.block(around(u, half + 0.03), [sill, sill + 0.18], 0.14);
    b.use(GRIMY);
    wall.block(around(u, half + 0.01), [spring - 0.3, spring - 0.06], 0.15);
    b.use(PALE);
    wall.block(around(u, half + 0.06), [spring - 0.06, spring + 0.04], 0.2);
  }

  // The panels under the sills, and the ledge below them.
  b.use(GRIMY);

  for (const u of middles)
    patch(wall, around(u, HALF - 0.04), [sill - 0.3, sill - 0.08], 0.012);
  b.use(PALE);
  wall.block(
    [columns[0] - 0.24, columns[3] + 0.24],
    [sill - 0.07, sill],
    0.15,
    -0.2
  );
}

/** An urn on its pedestal, up on the parapet. */
function urn(wall: Elevation, u: number) {
  const { b } = wall;
  b.use(CEMENT);
  wall.block(around(u, 0.33), [CORNICE + 0.4, TOP + 0.12], 0.09, -0.55);
  b.use(PALE);
  wall.block(around(u, 0.4), [TOP + 0.12, TOP + 0.24], 0.16, -0.62);
  b.use(CEMENT);
  turned(
    wall,
    [u, -0.22],
    [
      [TOP + 0.24, 0.16],
      [TOP + 0.34, 0.07],
      [TOP + 0.5, 0.2],
      [TOP + 0.66, 0.22],
      [TOP + 0.76, 0.1],
      [TOP + 0.94, 0.09],
      [TOP + 1.05, 0.02],
    ],
    [-1, -0.5, 0.5, 1]
  );
  wall.face(
    [
      [u - 0.2, TOP + 0.24, -0.24],
      [u + 0.2, TOP + 0.24, -0.24],
      [u + 0.22, TOP + 0.66, -0.24],
      [u, TOP + 1.05, -0.24],
      [u - 0.22, TOP + 0.66, -0.24],
    ],
    [0, 0, -1]
  );
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const all: Span = [0, length];

  const holes = STOREYS.flatMap(({ sill, top }) =>
    THREES.flat().map((u): Opening => ({
      u: around(u, HALF),
      y: [sill, top],
      rise: HALF,
    }))
  );

  b.use(CEMENT);
  wall.skin(all, [VERANDAH[0], CORNICE + 0.4], 0, holes, -0.24);

  for (const storey of STOREYS)
    for (const middles of THREES) three(wall, glass, middles, storey);

  for (const u of PILASTERS) {
    const half = 0.33;
    b.use(CEMENT);

    for (const [low, high] of [
      [4.75, STRING - 0.05],
      [8.85, CORNICE - 0.05],
    ]) {
      wall.block(around(u, half), [low, high], 0.13, 0, "upright");
      b.use(PALE);
      wall.block(around(u, half + 0.05), [low, low + 0.4], 0.17);
      wall.block(around(u, half + 0.05), [high - 0.42, high - 0.34], 0.18);
      wall.block(around(u, half + 0.05), [high - 0.1, high], 0.2);
      b.use(GRIMY);
      wall.row(around(u, half - 0.05), [high - 0.34, high - 0.1], 0.136, 0.15);
      b.use(CEMENT);
    }

    // A small gable over each, on the string between the storeys.
    b.use(PALE);
    wall.shape(
      [
        [u - 0.52, STRING + 0.5],
        [u + 0.52, STRING + 0.5],
        [u, STRING + 0.78],
      ],
      0.36,
      0
    );
    scroll(wall, u - 0.2, [CORNICE - 0.05, CORNICE + 0.4], 0.09, 0.46);
    scroll(wall, u + 0.2, [CORNICE - 0.05, CORNICE + 0.4], 0.09, 0.46);
    urn(wall, u);
  }

  // The string and the main cornice, dark under with a hundred years' soot.
  b.use(PALE);
  wall.moulding(all, [
    [0, STRING],
    [0.08, STRING + 0.04],
    [0.1, STRING + 0.22],
    [0.32, STRING + 0.36],
    [0.32, STRING + 0.48],
    [0, STRING + 0.58],
  ]);
  wall.moulding(all, [
    [0, 4.62],
    [0.1, 4.66],
    [0.1, 4.8],
    [0, 4.88],
  ]);
  wall.moulding(all, [
    [0, CORNICE + 0.38],
    [0.42, CORNICE + 0.42],
    [0.58, CORNICE + 0.58],
    [0.58, CORNICE + 0.68],
    [0, CORNICE + 0.8],
  ]);
  b.use(GRIMY);
  wall.moulding(all, [
    [0, CORNICE - 0.02],
    [0.09, CORNICE + 0.02],
    [0.09, CORNICE + 0.1],
    [0, CORNICE + 0.14],
  ]);

  for (const [i, middles] of THREES.entries()) {
    b.use(GRIMY);

    // Brackets over the little columns between the windows.
    for (const k of [0, 1])
      scroll(
        wall,
        (middles[k] + middles[k + 1]) / 2,
        [CORNICE + 0.1, CORNICE + 0.4],
        0.09,
        0.36
      );

    // The parapet, with a raised piece in the middle of each bay.
    const bay: Span = [PILASTERS[i] + 0.33, PILASTERS[i + 1] - 0.33];
    const raised = around((bay[0] + bay[1]) / 2, 1.15);
    b.use(CEMENT);
    wall.block(bay, [CORNICE + 0.6, TOP - 0.12], 0, -0.4);
    wall.block(raised, [TOP - 0.12, TOP + 0.12], 0.04, -0.42);
    b.use(PALE);
    wall.block([bay[0], raised[0]], [TOP - 0.12, TOP], 0.08, -0.46);
    wall.block([raised[1], bay[1]], [TOP - 0.12, TOP], 0.08, -0.46);
    wall.block(
      [raised[0] - 0.06, raised[1] + 0.06],
      [TOP + 0.12, TOP + 0.24],
      0.12,
      -0.48
    );
    b.use(GRIMY);
    patch(
      wall,
      [bay[0] + 0.25, raised[0] - 0.1],
      [CORNICE + 1, TOP - 0.35],
      0.012
    );
    patch(
      wall,
      [raised[1] + 0.1, bay[1] - 0.25],
      [CORNICE + 1, TOP - 0.35],
      0.012
    );
  }

  b.use(CEMENT);

  // What's left past the outer pilasters.
  for (const u of [
    [0, PILASTERS[0] - 0.3],
    [PILASTERS[4] + 0.3, length],
  ] satisfies Span[])
    if (u[1] - u[0] > 0.02) wall.block(u, [CORNICE + 0.6, TOP], 0, -0.4);
  returns(wall, CEMENT, [-1.2, TOP]);
}

/** The flat verandah, on iron stays. */
function verandah(wall: Elevation) {
  const { b, length } = wall;
  const [low, high] = VERANDAH;
  b.use(0x5a5a5a);
  wall.face(
    [
      [0.03, high - 0.06, 0],
      [length - 0.03, high - 0.06, 0],
      [length - 0.03, high - 0.12, REACH],
      [0.03, high - 0.12, REACH],
    ],
    [0, 1, 0]
  );
  b.use(0x686868);
  wall.face(
    [
      [0.03, low + 0.12, 0],
      [length - 0.03, low + 0.12, 0],
      [length - 0.03, low + 0.12, REACH],
      [0.03, low + 0.12, REACH],
    ],
    [0, -1, 0]
  );
  b.use(BOARD);
  wall.block([0.02, 10.4], [low, high], REACH + 0.06, REACH);
  b.use(shade(BOARD, 0.88));
  wall.block([10.42, length - 0.02], [low, high], REACH + 0.06, REACH);

  for (const u of [
    [0.02, 0.08],
    [length - 0.08, length - 0.02],
  ] satisfies Span[])
    wall.block(u, [low, high], REACH, 0);
  b.use(0x646464);

  for (const u of [1.1, 5.4, 10.45, 15.6, 20.1])
    strut(wall, [u, 6.1, 0.1], [u, high, REACH - 0.15], 0.035);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;

  front(wall, glass);
  verandah(wall);
  shopRow(
    wall,
    glass,
    [
      { u: [0.5, 3.1], across: 2, over: 3 },
      { u: [3.3, 4.4], door: true, across: 1, over: 1 },
      { u: [4.6, 5.7], across: 1, over: 1 },
      { u: [6.1, 9], across: 2, over: 3, show: "tables" },
      { u: [9.2, 10.3], door: true, across: 1, over: 1 },
      { u: [10.7, 11.7], dark: true },
      { u: [12.1, 14.6], across: 2, over: 3 },
      { u: [14.8, 15.9], door: true, over: 1 },
      { u: [16.3, 20.4], across: 3, over: 4 },
    ],
    {
      foot: ground,
      top: 3.35,
      up: VERANDAH[0],
      line: 2.65,
      tone: 0x606060,
      frame: 0x4e4e4e,
      riser: 0.5,
      seed: 113,
    }
  );
  b.use(0x5c5c5c);
  posts(wall, [5.4, 15.6], REACH - 0.2, ground, VERANDAH[0] + 0.12, 0.05);
  lamps(wall, [0.5, length - 0.5], VERANDAH[0] + 0.12, 1.4, 3.4);

  // The back's two rows, under the ends of the four roofs.
  const back = new Elevation(b, [4.6, -9.1], [-3.9, 10.1]);
  plainWindows(
    back,
    glass,
    [
      ...[1.35, 3.95, 6.35, 8.8, 11.7, 14.15, 16.6].map((u): Opening => ({
        u: around(u, 0.43),
        y: [10, 12],
      })),
      ...[0.95, 3.9, 6.3, 8.25, 9.4, 11.15, 12.3, 14.35, 15.85].map(
        (u): Opening => ({ u: around(u, 0.38), y: [6.25, 8.05] })
      ),
    ],
    { paint: 0x6a6a6a, sill: PALE }
  );
  b.use(PALE);
  back.block([0.1, 18], [9.2, 9.4], 0.08);

  return { solid: b.build(), glass: glass.build() };
}

export const maguires: Civic = {
  id: "maguires",
  name: "Maguire’s Building",
  osm: 640473164,
  site: [1748602.8, 5427045.2, 12.6],
  gone: [{ outline: footway(LINE, 3.4), high: 4.6 }],
  create,
};

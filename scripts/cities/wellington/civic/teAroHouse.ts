import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, moved, scroll, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { allGlass, pierced, steel } from "./lowerCubaParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { Panes } from "./quayParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Te Aro House, on the corner of Cuba and Dixon Streets (1925): one tall white
// storey of steel windows set deep between pilasters, over shops, with a big
// cornice that turns the cut-off corner.
//
// The council's block is behind it, with its roof and the glass tower at its
// back. Where the windows and pilasters are is off the council's aerial photos
// (2022), and how they look off a photo of the corner at dusk in August 2018,
// on Wikimedia Commons.
//
// Guessed: the shopfronts round the corner in Dixon Street and up the mall,
// and how far the ledges stand out. The shops are chains', so their boards
// are left plain.

const WHITE = 0xbcbcbc;
const SHADED = 0xa0a0a0;
const STEEL = 0x424242;
const TILES = 0x3c3c3c;

/** The street sides of the council's block, from the mall round to Dixon St. */
const LINE: Place[] = [
  [-1.98, 20.08],
  [9.5, -5.98],
  [8.01, -10.26],
  [-0.33, -13.93],
];

/** Everything here is measured from the front's own face, this far out. */
const FACE = 0.36;
const FRONT = moved(LINE, FACE);
const GLASS = -0.24;

const SILL = 6.95;
const HEAD = 9.5;
const STRING = 5.85;
const ARCHITRAVE = 9.98;
const CORNICE = 11.1;
const PARAPET = 11.62;
const TOP = 13.06;

/** The verandah's edge, whose corners are cut more squarely than the walls'. */
const EDGE: Place[] = [
  [1.3, 21.52],
  [13.72, -6.69],
  [11.83, -12.12],
  [0.97, -16.9],
];

interface Side {
  /** Each window's place along it, and how many panes wide it is. */
  windows: readonly (readonly [Span, number])[];
  pilasters: readonly number[];
  shops: Parameters<typeof shops>[2];
  foot: (u: number) => number;
}

const SIDES: Side[] = [
  {
    windows: [
      [[0.5, 2.25], 2],
      [[3.3, 7.85], 3],
      [[8.9, 12.7], 3],
      [[13.7, 16.4], 2],
      [[17.4, 21.5], 3],
      [[22.4, 25.2], 2],
      [[26.3, 28.05], 1],
    ],
    pilasters: [2.78, 8.37, 13.2, 16.9, 21.95, 25.75],
    shops: [
      { span: [0.6, 5.2], door: [3.9, 5.1], seed: 4 },
      { span: [5.8, 10.8], door: [7.6, 9.2], seed: 9 },
      { span: [11.4, 16.6], door: [13.2, 14.8], seed: 14 },
      { span: [17.2, 22.4], door: [18.8, 20.6], seed: 21 },
      { span: [23, 25.2], seed: 27 },
      { span: [25.8, 28], seed: 31 },
    ],
    foot: (u) => 0.45 - 0.028 * u,
  },
  {
    windows: [[[0.8, 4.05], 3]],
    pilasters: [],
    shops: [
      { span: [0.45, 1.75], seed: 3 },
      { span: [2.3, 4.4], door: [2.4, 3.5], seed: 7 },
    ],
    foot: () => -0.4,
  },
  {
    windows: [
      [[1.05, 2.3], 1],
      [[3.55, 6.35], 2],
      [[7.55, 9.05], 1],
    ],
    pilasters: [2.92, 6.95],
    shops: [
      { span: [0.5, 4.3], seed: 5 },
      { span: [4.9, 8.8], door: [6.2, 7.3], seed: 12 },
    ],
    foot: () => -0.45,
  },
];

function pilasterAt(wall: Elevation, u: number) {
  const { b } = wall;
  b.use(WHITE);
  wall.block(
    around(u, 0.36),
    [STRING - 0.02, ARCHITRAVE - 0.38],
    0.13,
    0,
    "upright"
  );
  wall.block(around(u, 0.42), [STRING - 0.02, STRING + 0.28], 0.18);
  wall.moulding(around(u, 0.44), [
    [0, ARCHITRAVE - 0.42],
    [0.17, ARCHITRAVE - 0.4],
    [0.17, ARCHITRAVE - 0.3],
    [0.26, ARCHITRAVE - 0.16],
    [0.26, ARCHITRAVE],
    [0, ARCHITRAVE],
  ]);

  // A pair of scrolls up to the cornice, and a raised block on the parapet.
  for (const side of [-0.2, 0.2])
    scroll(wall, u + side, [ARCHITRAVE + 0.12, CORNICE + 0.04], 0.12, 0.44);

  wall.block(around(u, 0.55), [PARAPET - 0.06, TOP + 0.08], 0.17, -0.6);
}

function side(
  wall: Elevation,
  shown: PaneBuilder,
  panes: Panes,
  { windows, pilasters, shops: list, foot }: Side
) {
  const { b, length } = wall;
  const holes = windows.map(([u]): Opening => ({ u, y: [SILL, HEAD] }));
  b.use(WHITE);
  pierced(wall, [0, length], [4.4, TOP - 0.1], 0, holes, GLASS - 0.03);

  for (const [u, across] of windows) {
    const y: Span = [SILL, HEAD];
    steel(wall, panes, { u, y }, { v: GLASS, grid: [across, 2], glow: 0x78 });
    b.use(STEEL);

    for (const at of [u[0] + 0.04, u[1] - 0.04])
      patch(wall, around(at, 0.04), y, GLASS + 0.02);

    for (const at of [SILL + 0.04, HEAD - 0.04])
      patch(wall, u, around(at, 0.04), GLASS + 0.02);
  }

  for (const u of pilasters) pilasterAt(wall, u);

  // Sunk panels along the frieze, between one pair of scrolls and the next.
  const stops = [-0.3, ...pilasters, length + 0.3];
  b.use(SHADED);

  stops.slice(1).forEach((r, i) => {
    const span: Span = [stops[i] + 0.62, r - 0.62];
    patch(wall, span, [ARCHITRAVE + 0.22, CORNICE - 0.36], 0.012);
  });

  b.use(WHITE);
  wall.row([0.1, length - 0.1], [CORNICE - 0.2, CORNICE], 0.14, 0.42, 0.2);

  // Small lights between the verandah and the string, in dark steel.
  b.use(STEEL, 0x1a1a1a);
  patch(wall, [0.4, length - 0.4], [4.62, 5.22], 0.012);
  b.use(SHADED);
  const lights = Math.round((length - 0.8) / 0.75);

  for (let i = 1; i < lights; i++)
    patch(
      wall,
      around(0.4 + ((length - 0.8) * i) / lights, 0.03),
      [4.62, 5.22],
      0.02
    );

  shops(wall, shown, list, {
    foot,
    top: 3.05,
    tone: TILES,
    frame: 0x505050,
    riser: 0.4,
  });
}

/** What runs right round the corner without a break. */
function rounds(b: ModelBuilder) {
  b.use(WHITE);
  course(b, FRONT, [
    [0, STRING - 0.52],
    [0.12, STRING - 0.5],
    [0.16, STRING - 0.34],
    [0.32, STRING - 0.2],
    [0.32, STRING - 0.06],
    [0, STRING],
  ]);
  course(b, FRONT, [
    [0, ARCHITRAVE - 0.03],
    [0.12, ARCHITRAVE],
    [0.12, ARCHITRAVE + 0.1],
    [0, ARCHITRAVE + 0.12],
  ]);
  course(b, FRONT, [
    [0, CORNICE - 0.02],
    [0.44, CORNICE],
    [0.48, CORNICE + 0.14],
    [0.72, CORNICE + 0.34],
    [0.72, CORNICE + 0.44],
    [0, PARAPET],
  ]);
  course(b, FRONT, [
    [0, TOP - 0.66],
    [0.07, TOP - 0.64],
    [0.07, TOP - 0.54],
    [0, TOP - 0.52],
  ]);
  course(
    b,
    FRONT,
    [
      [0, TOP - 0.32],
      [0.08, TOP - 0.3],
      [0.17, TOP - 0.14],
      [0.17, TOP],
      [-0.6, TOP + 0.01],
    ],
    { back: -0.6 }
  );
}

/** The verandah: a deep pale edge in two steps, and lamps in its soffit. */
function verandah(b: ModelBuilder, walls: readonly Elevation[]) {
  const back = moved(EDGE, -0.2);

  for (const [y, edge, up] of [
    [3.52, EDGE, -1],
    [4.42, back, 1],
  ] as const) {
    b.use(up > 0 ? 0x808080 : 0x969696);

    for (let i = 1; i < LINE.length; i++)
      b.polygon(
        [LINE[i][0], y - up, LINE[i][1]],
        [LINE[i - 1], LINE[i], edge[i], edge[i - 1]].map(
          ([x, z]) => [x, y, z] as const
        )
      );
  }

  b.use(WHITE);
  course(b, EDGE, [
    [0, 3.52],
    [0, 3.96],
    [-0.2, 3.98],
    [-0.2, 4.42],
  ]);
  b.use(0x808080, 0xffffff);

  for (const wall of walls)
    for (let u = 1.2; u < wall.length - 0.6; u += 2.7)
      wall.block(around(u, 0.09), [3.47, 3.52], 1.7, 1.52);
}

function create() {
  const b = new ModelBuilder();
  const shown = new PaneBuilder();
  const panes = new Panes();

  const walls = SIDES.map((its, i) => {
    const wall = new Elevation(b, FRONT[i], FRONT[i + 1]);
    side(wall, shown, panes, its);

    return wall;
  });

  rounds(b);
  verandah(b, walls);

  // The front's two ends, back to the block.
  b.use(SHADED);

  for (const [wall, u, way] of [
    [walls[0], 0, -1],
    [walls[2], walls[2].length, 1],
  ] as const)
    wall.face(
      [
        [u, -1, -FACE],
        [u, -1, 0],
        [u, TOP, 0],
        [u, TOP, -FACE],
      ],
      [way, 0, 0]
    );

  return { solid: b.build(), glass: allGlass(shown, panes) };
}

export const teAroHouse: Civic = {
  id: "te-aro-house",
  name: "Te Aro House",
  osm: 1098446985,
  site: [1748734.6, 5427320.6, 6.5],
  create,
};

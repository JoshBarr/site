import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { allGlass, pierced, steel } from "./lowerCubaParts";
import { around, bar, ends, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import { Panes } from "./quayParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Civic Chambers, on the corner of Cuba and Wakefield Streets: five storeys of
// narrow steel windows between white piers, with an oriel on the corner and
// another on Cuba Street, its name along the parapet, and two newer floors set
// back on the roof.
//
// The council's block is behind it. The Cuba Street front is off Paora's photo
// of May 2026 on Wikimedia Commons, which looks square at it, and the name on
// Wakefield Street off Nathaniel Watson's of 2017. Sizes on both streets, and
// the floors on the roof, are off the council's aerial photos (2022).
//
// Guessed: how the shops under the verandah are divided. Their names are left
// off, as they're chains'.

const WHITE = 0xc2c2c2;
const PANEL = 0xb4b4b4;
const LINE = 0x8c8c8c;
const LETTER = 0x969696;
const FRAME = 0x565656;
const STONE = 0x6c6c6c;
const BOARD = 0x484848;

/** From the Wakefield Street end, round the corner, to the Cuba Street end. */
const WALLS: Place[] = [
  [13, 1.9],
  [-1.3, -12.4],
  [-5, -11.6],
  [-13.4, 7.4],
];

const CORNER_ORIEL: Place[] = [
  [-1.3, -12.4],
  [-2.2, -13.2],
  [-4.4, -12.7],
  [-4.85, -11.5],
];

const CUBA_ORIEL: Place[] = [
  [-8.4, -3.9],
  [-9.6, -3.6],
  [-10.4, -1.7],
  [-9.75, -0.65],
];

const FLOORS: Span[] = [
  [5.9, 7.45],
  [9.1, 10.65],
  [12.3, 13.85],
  [15.55, 17.05],
  [18.7, 20.1],
];

const FOOT = 5;
const TOP = 21.9;

/** The mullions and panels are this far in from the piers, and the glass. */
const INNER = -0.12;
const GLASS = -0.17;

type Bay = readonly [span: Span, windows: number];

const WAKEFIELD: Bay[] = [
  [[1.3, 3.35], 2],
  [[4.5, 8.85], 4],
  [[9.95, 14.25], 4],
  [[15.3, 19.65], 4],
];

const CUBA: Bay[] = [
  [[0.65, 3.75], 3],
  [[4.6, 7.65], 3],
  [[12.7, 15.7], 3],
  [[16.5, 19.65], 3],
];

/** The ground falls a little from the south to the corner. */
const foot = (u: number) => -0.3 + 0.02 * u;

function storeys(
  wall: Elevation,
  glass: Panes,
  bays: readonly Bay[],
  shift: number
) {
  const { b, length } = wall;

  const spans = bays.map(([[l, r], count]): Bay => [
    [l + shift, r + shift],
    count,
  ]);

  b.use(WHITE);
  pierced(
    wall,
    [0, length],
    [FOOT, TOP],
    0,
    spans.map(([u]): Opening => ({ u, y: [FLOORS[0][0] - 0.35, 20.22] })),
    INNER
  );

  for (const [span, count] of spans) {
    const across = lights(span, count, 0.16);

    const holes = FLOORS.flatMap((y) =>
      across.map(([l, r]): Opening => ({ u: [l + 0.02, r - 0.02], y }))
    );

    b.use(WHITE);
    pierced(
      wall,
      span,
      [FLOORS[0][0] - 0.35, 20.22],
      INNER,
      holes,
      GLASS - 0.05
    );
    bar(wall, [span[0] - 0.08, span[1] + 0.08], [20.22, 20.34], 0.09);

    for (const [i, [low, high]] of FLOORS.entries()) {
      b.use(WHITE);
      bar(wall, span, [low - 0.13, low], INNER + 0.09, INNER);

      if (i === FLOORS.length - 1) continue;

      // A panel in a double border, between one floor's windows and the next's.
      const [from, to] = [high + 0.24, FLOORS[i + 1][0] - 0.24];

      for (const [l, r] of across) {
        b.use(LINE);
        patch(wall, [l + 0.1, r - 0.1], [from, to], INNER + 0.012);
        b.use(PANEL);
        patch(
          wall,
          [l + 0.135, r - 0.135],
          [from + 0.035, to - 0.035],
          INNER + 0.02
        );
      }
    }

    for (const hole of holes) {
      steel(wall, glass, hole, { v: GLASS, grid: [2, 1], lit: 0.35 });
      b.use(FRAME);
      const y = hole.y[1] - 0.42;
      patch(wall, hole.u, [y - 0.025, y + 0.025], GLASS + 0.015);
    }
  }
}

/** A canted bay of windows from the verandah to the parapet. */
function oriel(b: ModelBuilder, glass: Panes, line: readonly Place[]) {
  const faces = fronts(b, line, 0.2);

  for (const [i, face] of faces.entries()) {
    const middle = face.length / 2;

    const across: Span[] =
      i === 1
        ? [
            [middle - 0.94, middle - 0.09],
            [middle + 0.09, middle + 0.94],
          ]
        : [around(middle, 0.27)];

    const holes = FLOORS.flatMap((y) => across.map((u): Opening => ({ u, y })));

    b.use(WHITE);
    pierced(face, [0, face.length], [FOOT, 20.8], 0, holes, -0.12);

    for (const hole of holes) {
      steel(face, glass, hole, {
        v: -0.07,
        grid: [i === 1 ? 2 : 1, 1],
        lit: 0.35,
      });
      b.use(FRAME);
      const y = hole.y[1] - 0.42;
      patch(face, hole.u, [y - 0.025, y + 0.025], -0.055);
    }

    b.use(WHITE);

    for (const [low] of FLOORS)
      face.block(
        [across[0][0] - 0.06, across[across.length - 1][1] + 0.06],
        [low - 0.11, low],
        0.07
      );
  }

  b.use(WHITE);
  course(b, line, [
    [-0.5, 4.45],
    [0.16, 4.92],
    [0.3, 5.02],
    [0.3, 5.14],
    [0.2, 5.2],
  ]);
  course(b, line, [
    [0.2, 20.62],
    [0.36, 20.74],
    [0.36, 20.9],
    [-0.75, 21.12],
  ]);
}

/** Where a front stops at the building next door. */
const end = (wall: Elevation, u: number, side: number) =>
  wall.face(
    [
      [u, -1, -0.3],
      [u, -1, 0],
      [u, TOP, 0],
      [u, TOP, -0.3],
    ],
    [side, 0, 0]
  );

function name(wall: Elevation, middle: number) {
  wall.b.use(LETTER);

  // CIVIC and CHAMBERS, spread out so that they fill the parapet.
  for (const [word, from, step] of [
    ["CIVIC", -6.4, 0.82],
    ["CHAMBERS", -0.35, 0.99],
  ] as const)
    [...word].forEach((letter, i) =>
      wall.letters(letter, [middle + from + i * step, 20.86, 0.02], 0.52, {
        weight: 0.13,
        depth: 0.02,
        flat: true,
      })
    );
}

/** The newer floors' walls, over the council's, with wide aluminium windows. */
function roofFloors(b: ModelBuilder, glass: Panes) {
  const rows: Span[] = [
    [22.05, 23.65],
    [25.05, 26.65],
  ];

  const sheet = (
    wall: Elevation,
    span: Span,
    top: number,
    windows: readonly Bay[],
    up: readonly Span[] = rows
  ) => {
    const holes = up.flatMap((y) =>
      windows.map(([u, across]) => ({ hole: { u, y }, across }))
    );

    b.use(WHITE);
    pierced(
      wall,
      span,
      [21, top],
      0.14,
      holes.map(({ hole }) => hole),
      0.01
    );
    ends(wall, span, [21, top], 0.14, -0.15);
    wall.block(span, [top, top + 0.12], 0.2, -0.3);

    for (const { hole, across } of holes)
      steel(wall, glass, hole, { v: 0.07, grid: [across, 1], lit: 0.4 });
  };

  const wakefield = new Elevation(b, [12.1, 3.6], [0.3, -8.2]);
  sheet(wakefield, [4.6, wakefield.length], 27.4, [
    [[5.55, 8.45], 3],
    [[9.2, 11.95], 3],
    [[12.75, 13.6], 1],
    [[14.95, 16.45], 2],
  ]);
  sheet(
    wakefield,
    [0.6, 4.6],
    24.75,
    [
      [[0.8, 2.9], 2],
      [[3.75, 4.45], 1],
    ],
    rows.slice(0, 1)
  );

  const cuba = new Elevation(b, [-5.67, -7.03], [-11.27, 5.57]);
  sheet(cuba, [0, cuba.length], 27.4, [
    [[0.25, 2.05], 2],
    [[8.05, 9.85], 2],
    [[10.85, 12.75], 2],
  ]);

  // The bay over the oriel, a little taller than the wall it's on.
  const bay = [
    cuba.place(2.75, 0),
    cuba.place(3.45, 0.75),
    cuba.place(6.75, 0.75),
    cuba.place(7.45, 0),
  ];

  fronts(b, bay, 0.14).forEach((face, i) =>
    sheet(face, [0, face.length], 27.6, [
      i === 1
        ? [[0.35, face.length - 0.35], 3]
        : [[0.25, face.length - 0.25], 1],
    ])
  );
  b.use(WHITE);
  b.polygon(
    [bay[0][0], 20, bay[0][1]],
    bay.map(([x, z]) => [x, 27.7, z])
  );
}

function street(
  b: ModelBuilder,
  glass: PaneBuilder,
  [wakefield, corner, cuba]: readonly Elevation[]
) {
  const common = {
    top: 2.95,
    tone: STONE,
    frame: BOARD,
    riser: 0.4,
  };

  shops(
    wakefield,
    glass,
    [
      { span: [0.7, 4.1], door: [1.9, 2.9], seed: 3 },
      { span: [4.9, 9], seed: 7 },
      { span: [9.8, 14.2], door: [11.5, 12.6], seed: 12 },
      { span: [15, 19.7], seed: 21 },
    ],
    { ...common, foot: () => -0.45 }
  );
  shops(corner, glass, [{ span: [0.6, 3.4], door: [1.35, 2.65], seed: 4 }], {
    ...common,
    foot: () => -0.5,
  });
  shops(
    cuba,
    glass,
    [
      { span: [0.7, 4], seed: 31 },
      { span: [4.7, 8.2], door: [6, 7], seed: 36 },
      { span: [8.9, 11.6], door: [9.5, 11], seed: 44 },
      { span: [12.4, 16], seed: 48 },
      { span: [16.7, 20.1], door: [17.9, 18.9], seed: 55 },
    ],
    { ...common, foot }
  );

  for (const wall of [wakefield, corner, cuba]) {
    const { length } = wall;
    b.use(STONE);
    patch(wall, [0, length], [3.25, 3.9], 0);
    b.use(WHITE);
    patch(wall, [0, length], [3.85, FOOT], 0);
    b.use(LINE);
    patch(wall, [0.25, length - 0.25], [4.42, 4.68], 0.012);
    b.use(WHITE);
    wall.row([0.35, length - 0.35], [4.46, 4.64], 0.024, 0.42, 0.2);
    b.use(BOARD);
    patch(wall, [0.3, length - 0.3], [3.92, 4.18], 0.012);
  }

  b.use(WHITE);
  course(b, WALLS, [
    [0.28, 4.74],
    [0.4, 4.8],
    [0.52, 4.94],
    [0.52, 5.06],
    [0.28, 5.14],
  ]);

  // The verandah: dark steel, flat, with bearers over it.
  const out = 3.25;
  b.use(0x5e5e5e);
  course(
    b,
    WALLS,
    [
      [out, 3.76],
      [0.28, 3.84],
    ],
    { caps: false }
  );
  b.use(0x8a8a8a);
  course(
    b,
    WALLS,
    [
      [0.28, 3.44],
      [out, 3.44],
    ],
    { caps: false }
  );
  b.use(BOARD);
  course(
    b,
    WALLS,
    [
      [out - 0.12, 3.36],
      [out, 3.36],
      [out, 3.8],
      [out - 0.12, 3.8],
    ],
    { back: 0.28 }
  );

  for (const [wall, at] of [
    [wakefield, [1.6, 5, 8.4, 11.8, 15.2, 18.6]],
    [cuba, [2, 6.5, 11, 15.5, 19]],
  ] as const) {
    b.use(0x9a9a9a);

    for (const u of at)
      wall.block(around(u, 0.05), [3.8, 3.98], out - 0.4, 0.2);

    b.use(0x808080, 0xffffff);

    for (const u of at)
      wall.block(around(u + 1.4, 0.35), [3.38, 3.44], 1.7, 1.56);
  }
}

function create() {
  const b = new ModelBuilder();
  const shown = new PaneBuilder();
  const glass = new Panes();
  const walls = fronts(b, WALLS);
  const [wakefield, corner, cuba] = walls;
  const shift = cuba.length - 20.77;

  storeys(wakefield, glass, WAKEFIELD, 0);
  storeys(cuba, glass, CUBA, shift);
  b.use(WHITE);
  patch(corner, [0, corner.length], [FOOT, TOP], 0);
  name(wakefield, 10.1);
  name(cuba, 10.45 + shift);

  // The parapet's coping, thin and square.
  course(b, WALLS, [
    [0.28, TOP - 0.14],
    [0.36, TOP - 0.12],
    [0.36, TOP],
    [-0.25, TOP],
  ]);
  end(wakefield, 0, -1);
  end(cuba, cuba.length, 1);

  oriel(b, glass, CORNER_ORIEL);
  oriel(b, glass, CUBA_ORIEL);
  roofFloors(b, glass);
  street(b, shown, walls);

  return { solid: b.build(), glass: allGlass(shown, glass) };
}

export const civicChambers: Civic = {
  id: "civic-chambers",
  name: "Civic Chambers",
  osm: 261293553,
  site: [1748849.7, 5427497, 2],
  // The council's verandah, a slab that runs in under the fronts.
  gone: [
    {
      outline: [
        [16.5, -0.2],
        [0.2, -16.6],
        [-7.6, -15.2],
        [-17, 6.2],
        [-12.6, 8],
        [-4, -10.8],
        [-1.4, -11.4],
        [12.3, 2.6],
      ],
      high: 4.3,
    },
  ],
  create,
};

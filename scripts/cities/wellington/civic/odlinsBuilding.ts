import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import type { Place } from "./plan";
import {
  around,
  front,
  glaze,
  grid,
  ledge,
  outside,
  Panes,
  sweep,
  wallsOf,
} from "./quayParts";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Odlins Building on Cable Street: a timber merchant's warehouse and
// offices of 1907, empty for years, then rebuilt behind its old front in the
// 2000s for the stock exchange. The street front has round arches in pale
// stonework at the bottom, piers up four storeys and a paler bay in the
// middle. The three sides that are new are a plain grid of deep openings, some
// of them balconies, with the share prices running along two ledges.
//
// The council's 2022 model has the walls and the roof. Where things go was
// measured off its aerial photos (2022), and the lagoon side off Heritage New
// Zealand's photo from straight in front. The rest is from Willis Bond's
// photos of the finished building (2011). How far things stand out is by eye.
// The prices are left as the exchange's index in lights. The bottom of the two
// ends, behind the neighbours, was never seen, so it's plain.

const WALL = 0x868686;
const PALE = 0xa6a6a6;
const TRIM = 0x929292;
const JOINT = 0x848484;
const SHADE = 0x707070;
const DARK = 0x3c3c3c;
const METAL = 0x5c5c5c;
const LAMPS = 0x9a9a9a;

const DOWN = -1.4;
const TOP = 23.2;

/** The council's corners, west, south, east and north. */
const BLOCK: Place[] = [
  [-30.44, -0.01],
  [0.65, 24.45],
  [21.48, -2.06],
  [-9.62, -26.52],
];

/** How far out from them the new faces are, for the depth of the openings. */
const OUT = 0.42;

// ---- Cable Street

/** The middles of the bays in pairs of windows, and the wide one's. */
const PAIRS = [3.1, 7.45, 11.8, 16.15, 28.3, 32.65, 36.9];
const MIDDLE = 22.3;
const HALF = 1.47;

/** A storey's bays, and the windows sunk in them: `rise` is their arch's. */
interface Storey {
  bay: Span;
  window: Span;
  rise: number;
}

const STOREYS: readonly Storey[] = [
  { bay: [7.05, 11.35], window: [8.15, 10.75], rise: 0 },
  { bay: [12.05, 15.7], window: [13.05, 15.1], rise: 0 },
  { bay: [16.35, 19.95], window: [17.4, 19.5], rise: 0.42 },
];

const ATTIC: Span = [20.5, 22.25];

/** The arches at the bottom: the middle, half the width, and the top. */
const ARCHES: readonly (readonly [number, number, number])[] = [
  [3.1, 1.2, 5.1],
  [7.45, 1.45, 5.45],
  [11.8, 1.45, 5.45],
  [16.15, 1.45, 5.45],
  [28.3, 1.45, 5.45],
  [32.65, 1.45, 5.45],
  [36.75, 0.95, 5],
];

const GREAT_ARCH: Opening = {
  u: around(MIDDLE - 0.15, 2.8),
  y: [DOWN, 5.4],
  rise: 1.3,
};

/** The stones round an arch, as the lines between them. */
function rays(e: Elevation, [u, half, top]: readonly [number, number, number]) {
  const spring = top - half;

  for (let i = 1; i < 10; i++) {
    const angle = (Math.PI * i) / 10;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.min(half + 0.95, (6.3 - spring) / Math.max(sin, 0.1));

    e.face(
      [
        [u + cos * half + sin * 0.02, spring + sin * half - cos * 0.02, 0.012],
        [u + cos * half - sin * 0.02, spring + sin * half + cos * 0.02, 0.012],
        [
          u + cos * reach - sin * 0.02,
          spring + sin * reach + cos * 0.02,
          0.012,
        ],
        [
          u + cos * reach + sin * 0.02,
          spring + sin * reach - cos * 0.02,
          0.012,
        ],
      ],
      [0, 0, 1]
    );
  }
}

function arcade(e: Elevation, panes: Panes) {
  const { b, length } = e;

  const holes = [
    ...ARCHES.map(([u, half, top]): Opening => ({
      u: around(u, half),
      y: [DOWN, top],
      rise: half,
    })),
    GREAT_ARCH,
  ];

  front(e, panes, [0, length], [DOWN, 6.4], holes, PALE, {
    deep: 0.38,
    across: 3,
    seed: 41,
    lit: 0.6,
    glow: 0x70,
  });

  for (const hole of holes) {
    b.use(PALE);
    e.block(hole.u, [3.55, 3.95], -0.12, -0.36);
  }

  // The joints between the courses, on the piers alone.
  b.use(JOINT);
  const sides = holes.map(({ u }) => u).toSorted((p, q) => p[0] - q[0]);

  for (let y = 0.25; y < 3.9; y += 0.52) {
    let from = 0;

    for (const [l, r] of [...sides, [length, length] as const]) {
      strip(e, [from, l], [y, y + 0.04], 0.012);
      from = r;
    }
  }

  for (const arch of ARCHES) rays(e, arch);

  b.use(TRIM);
  e.moulding(
    [-0.12, length + 0.12],
    [
      [0, 6.3],
      [0.16, 6.42],
      [0.2, 6.75],
      [0, 6.9],
    ]
  );
}

/** Two windows, or four in the middle, sunk in their bay with a sill. */
function lights(
  e: Elevation,
  panes: Panes,
  [l, r]: Span,
  { bay, window, rise }: Storey,
  middles: readonly number[],
  half: number,
  paint: number,
  seed: number
) {
  const { b } = e;

  front(
    e,
    panes,
    [l, r],
    bay,
    middles.map((u) => ({
      u: around(u, half),
      y: window,
      rise: rise && half,
    })),
    paint,
    { v: -0.16, deep: 0.22, across: 1, up: 2, blinds: 0.2, seed }
  );
  b.use(paint === PALE ? 0xb4b4b4 : TRIM);
  e.block([l + 0.12, r - 0.12], [window[0] - 0.2, window[0]], -0.06, -0.18);

  if (bay === STOREYS[0].bay)
    for (const u of [
      middles[0] - half - 0.12,
      (middles[0] + middles[1]) / 2,
      middles[middles.length - 1] + half + 0.12,
    ]) {
      e.block(around(u, 0.14), [window[0], 10.1], -0.09, -0.18, "upright");
      e.block(around(u, 0.2), [10.1, 10.35], -0.04, -0.18);
    }
}

function street(e: Elevation, panes: Panes) {
  const { b, length } = e;
  const wide = around(MIDDLE, 2.95);
  arcade(e, panes);

  const bays = PAIRS.map((u) => around(u, HALF));

  const attics: Opening[] = [
    ...PAIRS.map((u) => ({ u: around(u, 1.22), y: ATTIC })),
    { u: around(MIDDLE, 2.35), y: ATTIC },
  ];

  b.use(WALL);
  e.skin(
    [0, length],
    [6.4, TOP],
    0,
    [
      ...grid(
        [...bays, wide],
        STOREYS.map(({ bay }) => bay)
      ),
      ...attics,
    ],
    -0.18
  );
  glaze(e, panes, attics, {
    deep: 0.17,
    across: 4,
    up: 2,
    seed: 3,
    blinds: 0.3,
  });

  STOREYS.forEach((storey, i) => {
    PAIRS.forEach((u, k) =>
      lights(
        e,
        panes,
        bays[k],
        storey,
        [u - 0.72, u + 0.72],
        0.41,
        SHADE + 0x0a0a0a,
        i * 10 + k
      )
    );
    lights(
      e,
      panes,
      wide,
      storey,
      [-2.15, -0.55, 0.55, 2.15].map((u) => MIDDLE + u),
      0.38,
      PALE,
      i * 10 + 60
    );
  });

  // What the piers carry: a cornice at the fourth storey, and caps below it.
  const edges = [...bays, wide].toSorted((p, q) => p[0] - q[0]);
  let from = 0;

  for (const [l, r] of [...edges, [length, length] as const]) {
    b.use(TRIM);
    e.block([from, l], [18.45, 18.7], 0.1);
    e.block([from, l], [19.7, 20.05], 0.24);
    b.use(WALL);
    e.block([from + 0.12, l - 0.12], [20.05, 22.3], 0.1);
    e.block([from, l], [6.9, 7.45], 0.1);
    from = r;
  }

  b.use(TRIM);
  e.moulding(
    [0, length],
    [
      [0, 19.95],
      [0.1, 20],
      [0.1, 20.16],
      [0, 20.2],
    ]
  );

  // Two tall posts with round heads, either side of the bay in the middle.
  b.use(WALL);

  for (const side of [-1, 1]) {
    const u = MIDDLE + side * 3.6;
    e.block(around(u, 0.38), [6.9, 21.6], 0.34, 0, "upright");
    e.shape(
      Array.from({ length: 7 }, (_, i): Span => {
        const angle = (Math.PI * i) / 6;

        return [u + Math.cos(angle) * 0.38, 21.6 + Math.sin(angle) * 0.38];
      }),
      0.34
    );
  }
}

// ---- The new sides

/** Which openings are balconies, with a glass rail and no window. */
type Open = (column: number, row: number) => boolean;

const never: Open = () => false;

function openings(
  e: Elevation,
  panes: Panes,
  columns: readonly Span[],
  rows: readonly Span[],
  open: Open,
  seed: number
) {
  const { b } = e;

  rows.forEach((y, row) =>
    columns.forEach((u, column) => {
      const hole = { u, y };
      const here = seed + row * 20 + column;

      if (!open(column, row)) {
        glaze(e, panes, [hole], {
          deep: 0.28,
          across: Math.round((u[1] - u[0]) / 0.45),
          up: y[1] - y[0] > 3 ? 4 : 3,
          seed: here,
        });
        b.use(TRIM);
        e.block(
          [u[0] - 0.05, u[1] + 0.05],
          [y[0] - 0.22, y[0]],
          0.07,
          0,
          "all"
        );

        return;
      }

      // Open to the air: the wall at the back of it, with its own dark door.
      const lamp = roll(here * 7) < 0.4 ? 0x3c3c3c : 0x080808;
      b.use(0x3e3e3e, lamp);
      strip(e, u, y, -0.4);
      b.use(DARK, lamp);
      strip(e, [u[0] + 0.3, u[0] + 1.25], [y[0], y[1] - 0.3], -0.39);
      const rail: Opening = { u, y: [y[0] + 0.08, y[0] + 1.05] };
      panes.add(e, rail, -0.05, 2, 1, {
        tone: 0.3,
        day: 0.3,
        night: 0.2,
        mesh: 0,
      });
      b.use(METAL);
      strip(e, u, [y[0] + 1.05, y[0] + 1.11], -0.04);
    })
  );
}

/** A rainwater pipe from its hopper to the ground. */
function pipe(e: Elevation, u: number) {
  const { b } = e;
  b.use(METAL);
  e.block(around(u, 0.07), [DOWN, 22.4], 0.3, 0.16, "upright");
  e.block(around(u, 0.3), [22.35, 22.95], 0.42);
}

/** The prices, on a dark bar with their lights. */
function ticker(e: Elevation, [l, r]: Span, y: number) {
  const { b } = e;
  b.use(DARK);
  e.block([l, r], [y, y + 0.6], 0.62, 0.12);
  b.use(LAMPS, 0xd8d8d8);

  const n = Math.max(1, Math.floor((r - l) / 8.5));

  for (let i = 0; i < n; i++)
    e.letters(
      "NZX 50 INDEX",
      [l + ((r - l) * (i + 0.5)) / n, y + 0.13, 0.63],
      0.36,
      { flat: true, weight: 0.16, depth: 0.01 }
    );
}

const LEDGES: Span[] = [
  [11.35, 12.05],
  [15.55, 16.35],
];

const LAGOON: Span[] = [
  [2.65, 4.7],
  [6.6, 8.6],
  [10.42, 12.46],
  [14.4, 16.44],
  [18.32, 20.4],
  [22.3, 24.3],
  [26.2, 28.25],
  [30.2, 32.15],
  [34, 36.9],
];

const LAGOON_ROWS: Span[] = [
  [19.55, 21.9],
  [16.4, 18.7],
  [12.3, 14.75],
  [7.2, 10.9],
];

function lagoon(e: Elevation, panes: Panes) {
  const { b, length } = e;

  const doors = [
    [2.65, 7.8] as const,
    ...LAGOON.slice(2).map((u): Span => [u[0] - 0.05, u[1] + 0.05]),
  ].map((u): Opening => ({ u, y: [DOWN, 5.3] }));

  b.use(WALL);
  e.skin(
    [0, length],
    [DOWN, TOP],
    0,
    [...grid(LAGOON, LAGOON_ROWS), ...doors],
    -0.4
  );

  const balcony: Open = (column, row) =>
    row ? column < 2 || column > 6 : [1, 3, 7].includes(column);

  openings(e, panes, LAGOON, LAGOON_ROWS, balcony, 100);
  glaze(e, panes, doors, {
    deep: 0.38,
    across: 2,
    up: 2,
    lit: 0.85,
    glow: 0x78,
    seed: 77,
  });
  b.use(METAL);

  for (const { u } of doors.slice(1)) e.block(u, [2.95, 3.2], -0.1, -0.3);

  b.use(TRIM);
  e.block([-0.12, length + 0.12], [5.35, 6.95], 0.12);

  for (const y of LEDGES) e.block([-0.16, length + 0.16], y, 0.16);

  // The piers between the top two rows are a little thicker higher up.
  let from = 0;
  b.use(WALL);

  for (const [l, r] of [...LAGOON, [length, length] as const]) {
    e.block([from, l], [18.95, 22.5], 0.1);
    from = r;
  }

  for (const u of [1.1, 21.45, 38.8]) pipe(e, u);

  ticker(e, [-0.5, 23.4], 11.25);
  ticker(e, [21.2, length + 0.55], 15.5);
}

/** The ambulance's end: windows in pairs where the old floors were. */
function northEnd(e: Elevation, panes: Panes) {
  const { b, length } = e;

  const columns: Span[] = [
    [3.65, 6.05],
    [7.5, 10.5],
    [13.05, 15.5],
    [18.4, 21.35],
    [23.8, 26.75],
    [29.2, 32.1],
  ];

  const rows: Span[] = [
    [19.45, 21.8],
    [16.4, 18.5],
  ];

  const low: Span[] = [
    [3.65, 6.05],
    [8, 8.95],
    [9.3, 10.25],
    [13.4, 14.35],
    [14.7, 15.6],
    [18.85, 19.65],
    [20.1, 21],
    [24.2, 25],
    [25.45, 26.4],
  ];

  const third: Span = [12.35, 14.4];
  b.use(WALL);
  e.skin(
    [0, length],
    [DOWN, TOP],
    0,
    [...grid(columns, rows), ...grid(low, [third])],
    -0.4
  );
  openings(
    e,
    panes,
    columns,
    rows,
    (column, row) => (row ? column === 2 : [1, 2, 4].includes(column)),
    200
  );
  openings(e, panes, low, [third], never, 260);
  b.use(TRIM);

  for (const y of LEDGES) e.block([0, length + 0.16], y, 0.16);

  e.block([0, length + 0.12], [5.35, 6.95], 0.12);
  pipe(e, 32.6);
  pipe(e, 2.2);
  ticker(e, [-0.5, 12.3], 15.5);
}

/** The shed's end, over its roof, with one bay clear of it to the ground. */
function southEnd(e: Elevation, panes: Panes) {
  const { b, length } = e;

  const columns: Span[] = [
    [6.9, 9.2],
    [12.2, 14.6],
    [17.6, 19.9],
    [22.9, 25.3],
    [27.3, 31.3],
  ];

  const rows: Span[] = [
    [20.2, 22.2],
    [16.7, 19],
    [12.5, 14.8],
  ];

  const last: Span[] = [[7.5, 11.2]];
  const door: Span[] = [[DOWN, 5.4]];
  b.use(WALL);
  e.skin(
    [0, length],
    [DOWN, TOP],
    0,
    [...grid(columns, rows), ...grid([columns[4]], [...last, ...door])],
    -0.4
  );

  const balcony: Open = (column, row) => column === 4 || (!row && !column);

  openings(e, panes, columns, rows, balcony, 300);
  openings(e, panes, [columns[4]], last, () => true, 360);
  glaze(e, panes, grid([columns[4]], door), {
    deep: 0.38,
    across: 3,
    up: 2,
    lit: 1,
    seed: 370,
  });
  b.use(TRIM);

  for (const y of LEDGES) e.block([-0.16, length], y, 0.16);

  for (const [i, [l]] of columns.entries())
    e.block([i ? columns[i - 1][1] : 0, l], [19.1, 19.45], 0.1, 0, "all");

  e.block([27, length], [5.35, 6.95], 0.12);
  pipe(e, 32.3);
}

// ---- The roof

/** The lift tower: a lantern of windows under a flat hat. */
function tower(b: ModelBuilder, panes: Panes) {
  const corners = outside(
    [
      [-19.2, -14.9],
      [-16.2, -12.45],
      [-14.35, -14.7],
      [-17.4, -17.15],
    ],
    0.08,
    true
  );

  for (const [i, e] of wallsOf(b, corners, true).entries()) {
    const lantern: Opening = { u: [0.2, e.length - 0.2], y: [25.95, 27.2] };
    front(e, panes, [0, e.length], [22, 27.4], [lantern], WALL, {
      deep: 0.06,
      across: 5,
      lit: 1,
      glow: 0x70,
      seed: 400 + i,
    });
  }

  const eaves = outside(corners, 0.65, true);
  b.use(METAL);
  sweep(
    b,
    eaves,
    [
      [-0.7, 27.4],
      [0, 27.42],
      [0, 27.6],
    ],
    true
  );

  const middle: Vec = [-16.8, 28.15, -14.8];

  eaves.forEach(([x, z], i) => {
    const [p, q] = eaves[(i + 1) % 4];
    b.triangle([middle[0], 20, middle[2]], [x, 27.6, z], [p, 27.6, q], middle);
  });
}

export const odlinsBuilding: Civic = {
  id: "odlins-building",
  name: "Odlins Building",
  osm: 62153731,
  site: [1749012.4, 5427541, 2.2],
  create: () => {
    const b = new ModelBuilder();
    const panes = new Panes();
    const faces = outside(BLOCK, OUT, true);
    const [cable, south, water, north] = wallsOf(b, faces, true);

    street(cable, panes);
    southEnd(south, panes);
    lagoon(water, panes);
    northEnd(north, panes);

    // The coping, over the edge of the council's own roof.
    b.use(TRIM);
    sweep(
      b,
      faces,
      [
        [0, 22.95],
        [0.1, 23],
        [0.1, TOP + 0.08],
      ],
      true
    );
    ledge(b, outside(faces, 0.1, true), -0.85, TOP + 0.08, true);
    tower(b, panes);

    return { solid: b.build(), glass: panes.build() };
  },
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Hope Gibbons Building on Dixon and Taranaki Streets, of 1927: nine floors
// of steel frame in a stone and plaster coat, once offices and a car showroom.
// The fronts are from Paora's photo of 2020 of the Dixon Street side, Tennent
// Brown's of both after they strengthened it, and Heritage New Zealand's, set
// out with the council's aerial photos of 2022. The plain windows on Taranaki
// Street were read off those. The mouldings' depths are guessed, and so is
// what's under the glass canopy up Taranaki Street, which no photo shows well.

const STONE = 0x646464;
const WHITE = 0xb2b2b2;
const CREAM = 0x9e9e9e;
const GREY = 0x868686;
const FRAME = 0xc4c4c4;
const LETTERS = 0x464646;

const CORNER: Place = [17, -13.1];
const NORTH: Place = [1, -20.3];
const SOUTH: Place = [2.2, 19.2];

/** Each floor's windows, from the first. */
const FLOORS: Span[] = [
  [7.15, 8.9],
  [10.6, 12.35],
  [14.05, 15.8],
  [17.5, 19.25],
  [20.95, 22.7],
  [24.2, 25.9],
  [27.35, 28.9],
];

/** Where the white corners' walls stand, and the middle of the front. */
const WALL = 0.14;
const FORWARD = 0.45;

const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A window in its reveal: narrow lights at the sides and over the top. */
function light(e: Elevation, glass: PaneBuilder, hole: Opening, v: number) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const wide = r - l;

  e.glaze(glass, hole, { v, across: 1, lit: 0.45 });
  e.b.use(FRAME);

  const uprights = wide > 1.4 ? [0.18, 0.5, 0.82] : [0.24, 0.76];

  for (const at of uprights)
    panel(
      e,
      [l + wide * at - 0.035, l + wide * at + 0.035],
      [low, high],
      v + 0.02
    );

  for (const at of [0.26, 0.74]) {
    const y = low + (high - low) * at;

    panel(e, [l, r], [y - 0.035, y + 0.035], v + 0.03);
  }
}

const sill = (e: Elevation, [l, r]: Span, y: number, v: number, back = 0) =>
  e.moulding(
    [l - 0.18, r + 0.18],
    [
      [back, y - 0.17],
      [v, y - 0.17],
      [v, y],
      [back, y],
    ]
  );

/** The first floor's windows at the corners have a hood, on two brackets. */
function hood(e: Elevation, [l, r]: Span) {
  const [low, high] = FLOORS[0];

  e.b.use(GREY);
  e.moulding(
    [l - 0.62, r + 0.62],
    [
      [WALL, high + 0.48],
      [0.62, high + 0.62],
      [0.7, high + 0.8],
      [WALL, high + 0.95],
    ]
  );

  for (const u of [l - 0.42, r + 0.18])
    e.block([u, u + 0.24], [high - 0.1, high + 0.5], 0.45, WALL);

  e.b.use(WHITE);

  for (const u of [l - 0.45, r + 0.15])
    e.block([u, u + 0.3], [low - 0.5, high - 0.05], WALL + 0.1, WALL);

  e.block([l - 0.6, r + 0.6], [low - 0.75, low - 0.5], WALL + 0.2, WALL);
}

/** A white corner bay: one window to a floor. */
function cornerBay(e: Elevation, glass: PaneBuilder, bay: Span, window: Span) {
  const holes = FLOORS.map((y): Opening => ({ u: window, y }));

  e.b.use(WHITE);
  e.skin(bay, [6.4, 29.1], WALL, holes);

  // The panel between the top two.
  panel(e, [window[0] - 0.05, window[1] + 0.05], [26.35, 26.95], WALL + 0.03);

  e.b.use(GREY);

  for (const [low] of FLOORS.slice(1)) sill(e, window, low, WALL + 0.14, WALL);

  for (const hole of holes) light(e, glass, hole, 0.05);

  hood(e, window);
}

/** One column over the top two floors, between square capitals and bases. */
function column(e: Elevation, u: number) {
  const v = 0.42;

  e.b.use(GREY);
  e.b.cylinder(e.at([u, 24.1, v]), e.at([u, 28.3, v]), 0.34);
  e.block([u - 0.42, u + 0.42], [23.8, 24.12], v + 0.42, 0.1);

  for (const [half, low, high] of [
    [0.38, 28.3, 28.5],
    [0.44, 28.5, 28.75],
    [0.52, 28.75, 28.95],
  ])
    e.block([u - half, u + half], [low, high], v + half, 0.1);
}

/** The dentilled cornice, from its frieze up; `v` is what it stands out from. */
function cornice(e: Elevation, [l, r]: Span, v: number) {
  e.b.use(GREY);
  e.moulding(
    [l, r],
    [
      [0, 28.95],
      [v + 0.1, 28.95],
      [v + 0.1, 29.1],
      [v + 0.03, 29.12],
      [v + 0.03, 29.85],
      [v + 0.3, 30.0],
      [v + 0.3, 30.35],
    ]
  );

  e.moulding(
    [l - (v > 0.3 ? 0.2 : 0), r + (v > 0.3 ? 0.2 : 0)],
    [
      [v + 0.2, 30.35],
      [v + 0.95, 30.4],
      [v + 1.05, 30.62],
      [v + 1.12, 30.9],
      [-0.1, 31.02],
    ]
  );

  e.b.use(WHITE);
  e.row([l + 0.1, r - 0.1], [30.08, 30.38], v + 0.82, 0.62, 0.26, v + 0.28);
}

/** Two letters' height of sign, spaced out as the building's are. */
const name = (e: Elevation, text: string, u: number, y: number, v: number) =>
  e.letters(text, [u, y, v], 0.46, { weight: 0.17, depth: 0.03, flat: true });

function dixonStreet(e: Elevation, glass: PaneBuilder) {
  const middle: Span = [3.76, 13.76];

  const windows: Span[] = [
    [5.46, 6.61],
    [7.88, 9.63],
    [10.96, 12.11],
  ];

  cornerBay(e, glass, [-WALL, middle[0]], [2.06, 3.21]);
  cornerBay(e, glass, [middle[1], e.length], [14.61, 15.76]);

  const holes = FLOORS.map((y) => windows.map((u): Opening => ({ u, y })));
  const lower = holes.slice(0, 5).flat();
  const upper = holes.slice(5).flat();

  e.b.use(CREAM);
  e.skin(middle, [6.4, 23.3], FORWARD, lower, WALL);

  // Its sides, where it stands forward of the corners.
  for (const u of middle)
    e.block([u - 0.01, u + 0.01], [6.4, 23.3], FORWARD - 0.01, 0, "upright");

  // The top two floors stand back behind the columns.
  e.b.use(WHITE);
  e.skin([5.0, 12.52], [23.8, 29.0], 0.16, upper);

  e.b.use(GREY);

  for (const { u, y } of lower) sill(e, u, y[0], FORWARD + 0.14, FORWARD);

  for (const u of [
    [3.76, 5.02],
    [12.5, 13.76],
  ] as const) {
    e.block(u, [23.8, 29.0], 0.62);
    e.block([u[0] - 0.06, u[1] + 0.06], [28.5, 28.95], 0.72, 0.1);
  }

  for (const hole of lower) light(e, glass, hole, 0.22);

  for (const hole of upper) light(e, glass, hole, 0.06);

  column(e, 7.25);
  column(e, 10.27);

  e.b.use(GREY);
  e.moulding(
    [middle[0] - 0.05, middle[1] + 0.05],
    [
      [0, 23.25],
      [0.55, 23.3],
      [0.62, 23.6],
      [0.7, 23.82],
      [0, 23.86],
    ]
  );

  cornice(e, middle, 0.6);

  e.b.use(LETTERS);
  name(e, "HOPE  GIBBONS  LTD", 8.76, 29.26, 0.63);
  name(e, "HOPE   GIBBONS   LTD", 8.76, 9.42, FORWARD);

  // Clay tiles stand along the parapet, and a flagpole behind them.
  e.b.use(CREAM);
  e.block([3.9, 13.6], [30.95, 31.4], 0.5, -0.4);
  e.b.use(0x6c6c6c);
  e.row([3.9, 13.6], [31.38, 31.78], 0.56, 0.93, 0.34, 0.2);
  e.block([3.9, 13.6], [31.38, 31.54], 0.52, -0.42);

  e.b.use(0xb4b4b4);
  e.b.cylinder(e.at([8.76, 31, -3]), e.at([8.76, 40.5, -3]), 0.08);
}

function taranakiStreet(e: Elevation, glass: PaneBuilder) {
  cornerBay(e, glass, [30.5, e.length + WALL], [32.15, 33.25]);

  const strips: Span[] = [
    [6.1, 8.65],
    [9.45, 13.1],
    [13.65, 17.3],
    [17.9, 21.6],
    [22.15, 25.8],
    [26.55, 29.2],
  ];

  e.b.use(GREY);

  for (const [low] of FLOORS) for (const u of strips) sill(e, u, low, 0.16);

  // Pilasters and panels run through the top two floors.
  for (const u of [
    [4.6, 5.7],
    [8.72, 9.38],
    [13.17, 13.58],
    [17.37, 17.83],
    [21.67, 22.08],
    [25.87, 26.48],
    [29.35, 30.5],
  ] as const)
    e.block(u, [23.85, 29], 0.24);

  e.b.use(0x949494);

  for (const [l, r] of strips) {
    panel(e, [l - 0.05, r + 0.05], [26.0, 27.15], 0.05);
    e.block([l + 0.2, r - 0.2], [26.25, 26.9], 0.1);
  }

  // The bay at its far end has blank panels where windows would be.
  e.b.use(0x7c7c7c);

  for (const y of FLOORS) panel(e, [1.55, 3.15], y, 0.05);
  e.b.use(CREAM);

  for (const [low] of FLOORS) sill(e, [1.55, 3.15], low, 0.1);

  e.b.use(LETTERS);
  name(e, "HOPE   GIBBONS   LIMITED", 17.6, 29.26, 0.18);

  // The bar's round-headed awning, with a pair of antlers on it.
  const awning = Array.from({ length: 9 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 8);

    return [24 + Math.cos(angle) * 1.6, 3.7 + Math.sin(angle) * 1.75];
  });

  e.b.use(0x404040);
  e.shape(awning, 2.75, 0.1);
  e.b.use(0xb4b4b4);

  for (const side of [-1, 1])
    e.band(
      [
        [24 + side * 0.1, 4.2],
        [24 + side * 0.42, 4.5],
        [24 + side * 0.36, 4.95],
      ],
      side * 0.07,
      2.79,
      2.76
    );
}

/** What goes round both streets: the bands, the stone foot and the canopy. */
function round(dixon: Elevation, taranaki: Elevation) {
  const { b } = dixon;

  // Each runs past the corner by as much as the other stands out there.
  for (const [e, l, r] of [
    [dixon, 0, dixon.length + 0.1],
    [taranaki, 0.2, taranaki.length],
  ] as const) {
    const [before, after] = e === dixon ? [1, 0] : [0, 1];

    e.b.use(GREY);
    e.moulding(
      [l - before * 0.36, r + after * 0.36],
      [
        [0, 23.3],
        [0.28, 23.34],
        [0.36, 23.75],
        [0, 23.84],
      ]
    );
    e.moulding(
      [l - before * 0.6, r + after * 0.6],
      [
        [0, 5.9],
        [0.4, 6.0],
        [0.4, 6.12],
        [0.6, 6.25],
        [0.6, 6.42],
        [0, 6.5],
      ]
    );
    cornice(e, [l - before * 0.95, r + after * 0.95], 0.14);
  }

  const doors: Opening[] = [
    { u: [1.72, 3.4], y: [-0.7, 3.9] },
    { u: [5.2, 7.02], y: [1.22, 3.95] },
    { u: [7.8, 9.92], y: [1.22, 3.95] },
    { u: [10.7, 12.52], y: [1.22, 3.95] },
    { u: [14.3, 16.02], y: [-0.85, 3.6] },
  ];

  b.use(STONE);
  dixon.skin([-0.2, dixon.length], [-1.8, 5.95], 0.2, doors);
  taranaki.skin([30.5, taranaki.length + 0.2], [-1.8, 5.95], 0.2, [
    { u: [31.65, 34.05], y: [1.22, 3.7] },
  ]);

  // The joints of the stone, on the piers.
  b.use(0x4c4c4c);

  for (let y = 0.1; y < 5.6; y += 0.52) {
    for (const u of [
      [-0.2, 1.6],
      [3.5, 5.1],
      [7.1, 7.72],
      [10.0, 10.62],
      [12.6, 14.2],
    ] as const)
      panel(dixon, u, [y, y + 0.05], 0.22);

    panel(taranaki, [34.15, taranaki.length + 0.2], [y, y + 0.05], 0.22);
  }

  canopy(dixon, [-2.35, dixon.length + 0.2], [0, dixon.length + 0.2]);
  canopy(taranaki, [5, taranaki.length + 2.35], [5, taranaki.length]);
}

/** Glass on a slope from the wall down to a beam, from `rim` in to `top`. */
function canopy(e: Elevation, rim: Span, top: Span) {
  const [high, low] = [5.75, 3.75];
  const [near, far] = [0.25, 2.35];
  const panes = Math.round((top[1] - top[0]) / 1.05);

  const at = (t: number, half: number, lift: number) =>
    [
      [rim[0] + (rim[1] - rim[0]) * t + half, low + lift, far],
      [top[0] + (top[1] - top[0]) * t + half, high + lift, near],
    ] as const;

  e.b.use(0x8a8a8a);
  e.face([...at(0, 0, 0), ...[...at(1, 0, 0)].reverse()], [0, 2, 1]);
  e.b.use(0x5a5a5a);
  e.face([...at(0, 0, -0.03), ...[...at(1, 0, -0.03)].reverse()], [0, -2, -1]);

  for (let i = 0; i <= panes; i++)
    e.face(
      [
        ...at(i / panes, -0.035, 0.03),
        ...[...at(i / panes, 0.035, 0.03)].reverse(),
      ],
      [0, 2, 1]
    );

  e.b.use(0x4c4c4c);
  e.block(rim, [low - 0.32, low + 0.06], far + 0.06, far - 0.06);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const dixon = new Elevation(b, CORNER, NORTH);
  const taranaki = new Elevation(b, SOUTH, CORNER);

  round(dixon, taranaki);
  dixonStreet(dixon, glass);
  taranakiStreet(taranaki, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const hopeGibbons: Civic = {
  id: "hopeGibbons",
  name: "Hope Gibbons Building",
  osm: 131469593,
  site: [1748897.1, 5427241.4, 4.8],
  create,
};

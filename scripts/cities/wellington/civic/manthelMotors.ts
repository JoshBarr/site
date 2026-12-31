import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course, moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch, post, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import { barred, ledge, meet } from "./taranakiParts";
import { coursed } from "./teAroParts";
import type { Civic } from "./types";

// The old Manthel Motors showroom on the corner of Taranaki and Wakefield
// Streets, of 1913, painted black, with two floors of offices floating over it
// since 2018 inside a box of black metal mesh.
//
// The fronts are off Trends' two photos of 2018, one of each street, and one of
// 2026 of the police station next door. Where the mesh, the roof and the plant
// are was read off the council's aerial photos of 2022 and 2025.
//
// All of it's drawn here, as the council's block has no gap under the mesh.
// The round boards over Wakefield Street carry a company's sign, so they're
// plain. Guessed: how far back the walls behind the mesh are, and their backs.

const BLACK = 0x4c4c4c;
const TRIM = 0x585858;
const PILASTER = 0x686868;
const DARK = 0x3a3a3a;
const WHITE = 0xd0d0d0;
const ROOF = 0x747474;
const GUTTER = 0xa8a8a8;
const PLANT = 0xa0a0a0;

/** The old showroom, a little further out on both streets than the mesh. */
const EAST: Place = [32.68, 2.73];
const NORTH: Place = [-10.28, -30.53];
const WEST: Place = [-23.02, -2.69];
const SOUTH: Place = [19, 27.84];
const NOOK: Place = [28.8, 11.2];
const STEP: Place = [26.76, 10.14];

/** The mesh, round three sides, and the walls behind it. */
const BOX = moved([meet([STEP, SOUTH], [EAST, NORTH]), NORTH, WEST], -0.6);

const MESH: Place[] = [
  STEP,
  meet([STEP, SOUTH], [BOX[0], BOX[1]]),
  BOX[1],
  meet([BOX[1], BOX[2]], [WEST, SOUTH]),
];

const INNER = moved(MESH, -1.25);

const PARAPET = 10.1;
const SOFFIT = 12.6;
const TOP = 21.3;
const RAILS = [13.7, 16.2, 17.7, 20.1];

const METAL: Look = { tone: 0.06, day: 0.6, night: 0.2, mesh: 0.25 };
const SPANDREL: Look = { tone: 0.03, day: 0.94, night: 0.9, mesh: 0 };

const over = (places: readonly Place[], y: number) =>
  places.map(([x, z]): Vec => [x, y, z]);

/** A long front of the old showroom: its windows, by their middles. */
interface Front {
  upper: readonly (readonly [middle: number, half: number])[];
  pilasters: readonly number[];
  /** Openings at the footpath, and its piers between them. */
  shops: readonly Span[];
}

const TARANAKI: Front = {
  upper: [2.85, 6.8, 10.75, 14.7, 18.65, 22.6, 26.55].map(
    (u) => [u, 1.3] as const
  ),
  pilasters: [0.72, 4.8, 8.78, 12.73, 16.68, 20.62, 24.57, 28.6],
  shops: [
    [0.75, 4.35],
    [5.1, 8.3],
    [9.1, 12.2],
    [21.2, 24.1],
  ],
};

const WAKEFIELD: Front = {
  upper: [
    [2.9, 1.5],
    [6.9, 1.2],
    [11.35, 1.9],
    [16.1, 1.2],
    [20.1, 1.3],
    [24.1, 1.3],
    [28.05, 1.3],
    [32, 1.3],
    [35.9, 1.25],
    [39.7, 1.25],
    [43.6, 1.3],
    [47.5, 1.3],
    [51.5, 1.25],
  ],
  pilasters: [
    0.7, 4.95, 8.75, 14.05, 18.1, 22.1, 26.1, 30.05, 33.95, 37.8, 41.6, 45.55,
    49.55, 53.5,
  ],
  shops: [
    [9.4, 13.3],
    [15, 17.5],
    [18.6, 21.6],
    [22.6, 25.6],
    [26.6, 29.5],
    [31.2, 32.8],
    [34.4, 37.3],
    [38.2, 41.1],
    [42, 45],
    [46, 49],
    [49.9, 53.6],
  ],
};

const UPPER: Span = [5.3, 7.75];
const SHOP: Span = [0.15, 3.55];

function showroom(
  wall: Elevation,
  glass: PaneBuilder,
  { upper, pilasters, shops }: Front,
  others: readonly Opening[] = []
) {
  const { b, length } = wall;

  const windows = upper.map(([u, half]): Opening => ({
    u: around(u, half),
    y: UPPER,
  }));

  const fronts = shops.map((u): Opening => ({ u, y: SHOP }));

  b.use(BLACK);
  wall.skin([0, length], [4.9, 8.6], 0, windows, -0.2);
  wall.skin([0, length], [-1.6, 4.9], 0, [...fronts, ...others], -0.35);

  for (const hole of windows) {
    const wide = hole.u[1] - hole.u[0];
    const lights = Math.round(wide / 0.87);

    barred(wall, glass, hole, {
      v: -0.16,
      paint: WHITE,
      posts: Array.from({ length: lights - 1 }, (_, i) => (i + 1) / lights),
      rails: [0.72],
      half: 0.075,
      frame: 0.11,
      lit: 0.7,
    });
    b.use(TRIM);
    ledge(wall, hole.u, UPPER[0], { out: 0.12, back: -0.2, past: 0.05 });
  }

  for (const hole of fronts) {
    barred(wall, glass, hole, {
      v: -0.3,
      paint: 0xb4b4b4,
      posts: hole.u[1] - hole.u[0] > 2 ? [0.5] : [],
      rails: [0.8],
      half: 0.022,
      frame: 0.04,
      lit: 1,
      glow: 0x48,
    });
  }

  for (const u of pilasters) {
    b.use(PILASTER);
    wall.block(around(u, 0.34), [5.25, 8.6], 0.16, 0, "upright");
    b.use(TRIM);
    wall.block(around(u, 0.22), [7.75, 8.35], 0.34, 0.16, "hung");
    wall.block(around(u, 0.4), [8.35, 8.6], 0.3, 0);
  }
}

/** Banding cut in the piers along the footpath. */
function piers(wall: Elevation, spans: readonly Span[]) {
  for (const span of spans)
    coursed(wall, span, [0.1, 4.7], 0, { paint: 0x383838, every: 0.52 });
}

/** An arched hood in the cornice, over a round board. */
function hood(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  const middle = (l + r) / 2;
  const half = (r - l) / 2;
  const [foot, rise] = [9.3, 1.15];
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const reach = Math.asin(half / radius);

  const arc = Array.from({ length: 13 }, (_, i): Span => {
    const angle = reach * (i / 6 - 1);

    return [
      middle + Math.sin(angle) * radius,
      foot + rise - radius + Math.cos(angle) * radius,
    ];
  });

  b.use(DARK);
  sheet(wall, [[l, 8.95], ...arc, [r, 8.95]], 0.66);
  b.use(TRIM);
  wall.band(arc, 0.2, 0.86, 0);
  b.use(BLACK);
  wall.band(
    arc.map(([u, y]) => [u, y + 0.2]),
    0.14,
    1,
    0
  );
  wall.block([l + 0.9, r - 0.9], [PARAPET, 11], 0.1, -0.35);
  b.use(TRIM);
  wall.block([l + 0.8, r - 0.8], [10.94, 11.1], 0.2, -0.4);
  b.use(0x9a9a9a, 0x9a9a9a);
  wall.disc(middle, 9.35, 0.62, 0.8, { sides: 20, back: 0.66 });
}

/** String, cornice and parapet, round the corner of the two streets. */
function ledges(b: ModelBuilder) {
  const line = [NOOK, EAST, NORTH, WEST];

  for (const [tone, outline] of [
    [
      TRIM,
      [
        [0, 4.68],
        [0.18, 4.72],
        [0.28, 4.95],
        [0.28, 5.08],
        [0, 5.16],
      ],
    ],
    [
      BLACK,
      [
        [0, 8.58],
        [0.3, 8.6],
        [0.3, 8.92],
        [0.42, 8.96],
        [0.62, 9.16],
        [0.72, 9.3],
        [0.72, 9.38],
        [0.12, 9.46],
        [0.12, 9.92],
      ],
    ],
    [
      TRIM,
      [
        [0.12, 9.9],
        [0.24, 9.94],
        [0.24, 10.1],
        [-0.35, 10.1],
        [-0.35, 9.5],
      ],
    ],
  ] satisfies [number, Span[]][]) {
    b.use(tone);
    course(b, line, outline);
  }
}

/** The mesh along one side, its rails, and the gap that's left for a window. */
function mesh(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;

  const stations = straight(
    wall.place(l, 0),
    wall.place(r, 0),
    Math.max(1, Math.round((r - l) / 3.8))
  );

  for (let i = 1; i < stations.length; i++)
    glass.bay(stations[i - 1], stations[i], {
      bay: i,
      off: 0,
      foot: [SOFFIT, SOFFIT],
      head: [TOP, TOP],
      lookAt: METAL,
    });

  b.use(0x565656);

  for (const y of RAILS) patch(wall, [l, r], around(y, 0.035), 0.025);

  for (const y of [SOFFIT, TOP])
    bar(wall, [l, r], around(y, 0.08), 0.04, -0.08);
}

/** A bay of glass that breaks the mesh, between two posts like ladders. */
function slot(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;

  b.use(DARK);
  wall.block([l, r], [SOFFIT - 0.1, TOP], 0, -1.3);

  const lights = [l + 0.35, l + 1, r - 1, r - 0.35];

  for (const [y, look, glow] of [
    [[12.75, 13.6], SPANDREL, 0],
    [[13.65, 15.75], undefined, 0x54],
    [[15.8, 17.35], SPANDREL, 0],
    [[17.4, 19.55], undefined, 0x44],
    [[19.6, 20.9], SPANDREL, 0],
  ] satisfies [Span, Look | undefined, number][])
    for (let i = 1; i < lights.length; i++)
      wall.glaze(
        glass,
        { u: [lights[i - 1], lights[i]], y },
        { v: 0.07, across: 1, lit: glow ? 1 : 0, glow, look }
      );

  for (const u of [l, r]) {
    b.use(BLACK);
    wall.block(around(u, 0.16), [SOFFIT - 0.25, TOP + 0.3], 0.3, -0.2);
    b.use(0x707070);

    for (let y = SOFFIT; y < TOP + 0.1; y += 0.34)
      wall.moulding(
        around(u, 0.18),
        [
          [-0.15, y],
          [0.34, y],
          [0.34, y + 0.1],
        ],
        false
      );
  }
}

/** The dark wall behind the mesh, washed with light at night from its foot. */
function behind(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  windows: readonly number[]
) {
  const { b } = wall;

  b.use(DARK);
  patch(wall, span, [9.6, SOFFIT], 0);

  for (const [y, glow] of [
    [[SOFFIT, 14], 0x8c8c8c],
    [[14, 16], 0x585858],
    [[16, 18], 0x303030],
    [[18, 21.2], 0x161616],
  ] satisfies [Span, number][]) {
    b.use(0x4c4c4c, glow);
    patch(wall, span, y, 0);
  }

  for (const u of windows) {
    wall.glaze(
      glass,
      { u: around(u, 0.95), y: [10.95, 11.8] },
      { v: 0.08, across: 2, lit: 0.6, glow: 0x60 }
    );

    for (const y of [
      [12.95, 14.95],
      [16.75, 18.75],
    ] satisfies Span[])
      wall.glaze(
        glass,
        { u: around(u, 0.95), y },
        { v: 0.08, across: 2, lit: 0.45, glow: 0x70 }
      );
  }
}

/** Up over the old showroom: walls, mesh, glass and roof. */
function offices(b: ModelBuilder, glass: PaneBuilder) {
  const [side, wakefield, taranaki] = [1, 2, 3].map(
    (i) => new Elevation(b, MESH[i - 1], MESH[i])
  );

  const inner = [1, 2, 3].map((i) => new Elevation(b, INNER[i - 1], INNER[i]));

  mesh(side, glass, [0, side.length]);
  mesh(wakefield, glass, [0, 5.9]);
  mesh(wakefield, glass, [12.1, 38.5]);
  mesh(wakefield, glass, [43.6, wakefield.length]);
  mesh(taranaki, glass, [0, 14.8]);
  mesh(taranaki, glass, [19.6, taranaki.length]);
  slot(wakefield, glass, [6, 12]);
  slot(wakefield, glass, [38.6, 43.5]);
  slot(taranaki, glass, [14.9, 19.5]);

  behind(inner[0], glass, [0, inner[0].length], [2, 5.6]);
  behind(
    inner[1],
    glass,
    [0, inner[1].length],
    [2.8, 14, 17.8, 21.6, 25.4, 29.2, 33, 36.4, 45.3]
  );
  behind(inner[2], glass, [0, inner[2].length], [2.2, 6, 9.8, 21.4, 25]);

  // Under the mesh, and where it starts against the plain wall at the side.
  b.use(DARK);

  for (let i = 1; i < 4; i++)
    b.polygon(
      [MESH[i][0], TOP, MESH[i][1]],
      over([MESH[i - 1], MESH[i], INNER[i], INNER[i - 1]], SOFFIT)
    );
  b.use(BLACK);
  b.polygon(
    [SOUTH[0], 15, SOUTH[1]],
    (
      [
        [STEP, 9.6],
        [INNER[0], 9.6],
        [INNER[0], 21.2],
        [STEP, 21.2],
      ] satisfies [Place, number][]
    ).map(([[x, z], y]): Vec => [x, y, z])
  );

  const back = meet([INNER[2], INNER[3]], [WEST, SOUTH]);
  b.use(ROOF);
  b.polygon([0, 0, 0], over([SOUTH, STEP, ...INNER.slice(0, 3), back], 21.2));

  // The old parapet hides a narrow terrace.
  b.use(0x5c5c5c);
  b.polygon([0, 0, 0], over([STEP, NOOK, EAST, INNER[1], INNER[0]], 9.6));
  b.polygon([0, 0, 0], over([EAST, NORTH, INNER[2], INNER[1]], 9.6));
  b.polygon([0, 0, 0], over([NORTH, WEST, back, INNER[2]], 9.6));
}

/** The two sides that face car parks, one blank and one with its windows. */
function sides(b: ModelBuilder, glass: PaneBuilder) {
  const east = new Elevation(b, SOUTH, STEP);
  const west = new Elevation(b, WEST, SOUTH);
  const annex = new Elevation(b, NOOK, EAST);
  const nook = new Elevation(b, STEP, NOOK);

  b.use(BLACK);
  patch(east, [0, east.length], [-1.6, 21.2], 0);
  patch(west, [0, west.length], [-1.6, 21.2], 0);
  patch(annex, [0, annex.length], [-1.6, 8.7], 0);
  patch(nook, [0, nook.length], [-1.6, 9.6], 0);

  const first = east.length - 17.5;

  for (const u of [1.6, 4.2, 6.8, 9.4, 12, 14.65])
    for (const y of [
      [5.7, 7.9],
      [9.6, 11.5],
      [13.5, 15.4],
      [17.4, 19.3],
    ] satisfies Span[]) {
      const hole: Opening = { u: around(first + u, 1), y };

      east.glaze(glass, hole, { v: 0.07, across: 2, lit: 0.4 });
      b.use(TRIM);
      ledge(east, hole.u, y[0], { out: 0.1, back: 0, past: 0.04 });
    }

  // The sheets that the blank side's clad in.
  b.use(0x3c3c3c);

  for (const y of [13.2, 17.2])
    patch(west, [0, west.length], around(y, 0.03), 0.01);

  for (let u = 6.4; u < west.length - 3; u += 6.4)
    patch(west, around(u, 0.03), [9.2, 21.1], 0.01);

  b.use(GUTTER);
  west.block([0.4, west.length], [21.15, 21.4], 0.03, -1.15);
  east.block([1.2, east.length], [21.15, 21.4], 0.03, -1.15);

  // The duct from the roof that comes down the corner at the back.
  b.use(PLANT);
  east.block([0.3, 1.2], [4.4, 22.3], 0.95, 0.05);
  west.block([west.length - 10, west.length - 0.4], [21.4, 22.3], -2, -3);

  // And the plant along the middle of the roof.
  for (const [u, y, near, far, tone] of [
    [[15.6, 21.6], [21.5, 23.4], -8.8, -10.8, PLANT],
    [[16.4, 22.6], [21.5, 23], -6.6, -8.4, 0x8c8c8c],
    [[23.4, 28.6], [21.2, 24.4], -7.4, -10, 0xb8b8b8],
    [[29, 34.5], [21.4, 22.6], -8, -9.4, PLANT],
    [[25, 30], [21.2, 22], -11, -14.4, 0x4c4c4c],
    [[41, 45], [21.2, 22.6], -21.6, -23, PLANT],
  ] satisfies [Span, Span, number, number, number][]) {
    b.use(tone);
    west.block(u, y, near, far);
  }

  b.use(0x606060);

  for (let u = 16; u < 21.5; u += 0.62)
    west.block([u, u + 0.12], [23.4, 23.46], -8.9, -10.7);
}

/** The way in on Taranaki Street, under a flat canopy, and a roller door. */
function entrance(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  barred(
    wall,
    glass,
    { u: [13.2, 16.2], y: SHOP },
    {
      v: -0.3,
      paint: 0xb4b4b4,
      posts: [0.34, 0.66],
      rails: [0.8],
      half: 0.03,
      frame: 0.05,
      lit: 1,
      glow: 0x80,
    }
  );
  b.use(DARK, 0x1c1c1c);
  patch(wall, [17.1, 20.1], [-0.3, 3.55], -0.33);
  b.use(0x808080, 0xffffff);
  wall.block(around(18.6, 0.4), [2.42, 2.48], 0.9, 0.75);

  b.use(TRIM);
  wall.block([12.3, 21.1], [2.5, 2.98], 1.55, 0);

  b.use(0x565656);
  patch(wall, [25.1, 28.1], [-0.3, 3.55], -0.33);
  b.use(DARK);

  for (let y = 0; y < 3.5; y += 0.22)
    patch(wall, [25.1, 28.1], [y, y + 0.05], -0.32);

  // Round columns stand at the corner's three shop windows.
  b.use(BLACK);

  for (const u of [0.35, 4.72, 8.7]) {
    post(wall, [u, 0], [-0.4, 3.75], 0.3);
    wall.block(around(u, 0.4), [3.75, 4], 0.38, 0);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wakefield = new Elevation(b, EAST, NORTH);
  const taranaki = new Elevation(b, NORTH, WEST);

  const doors: Opening[] = [
    { u: [13.2, 16.2], y: SHOP },
    { u: [17.1, 20.1], y: [-0.3, 3.55] },
    { u: [25.1, 28.1], y: [-0.3, 3.55] },
  ];

  const garages: Opening[] = [
    { u: [0.9, 4.4], y: [-0.6, 3.4] },
    { u: [5.3, 8.3], y: [-0.6, 3.4] },
  ];

  showroom(wakefield, glass, WAKEFIELD, garages);
  showroom(taranaki, glass, TARANAKI, doors);
  entrance(taranaki, glass);

  for (const { u, y } of garages) {
    b.use(0x4e4e4e);
    patch(wakefield, u, y, -0.33);
    b.use(DARK);

    for (let at = -0.4; at < 3.3; at += 0.3)
      patch(wakefield, u, [at, at + 0.07], -0.32);
  }

  piers(taranaki, [
    [12.3, 13.1],
    [16.3, 17],
    [20.2, 21.1],
    [24.2, 25],
    [28.2, taranaki.length],
  ]);
  piers(wakefield, [
    [8.4, 9.3],
    [13.4, 14.9],
    [17.6, 18.5],
    [21.7, 22.5],
    [25.7, 26.5],
    [29.6, 31.1],
    [32.9, 34.3],
    [37.4, 38.1],
    [41.2, 41.9],
    [45.1, 45.9],
  ]);

  ledges(b);

  // Little square holes in a row along the parapet.
  b.use(DARK);
  taranaki.row([1.2, taranaki.length - 1.2], [9.56, 9.82], 0.126, 0.74, 0.44);
  wakefield.row([14.4, 41], [9.56, 9.82], 0.126, 0.74, 0.44);
  wakefield.row([47, 53.4], [9.56, 9.82], 0.126, 0.74, 0.44);

  hood(wakefield, [7.6, 14.2]);
  hood(wakefield, [41.1, 46.6]);
  offices(b, glass);
  sides(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const manthelMotors: Civic = {
  id: "manthel-motors",
  name: "Manthel Motors Building",
  osm: 250854837,
  site: [1749028, 5427344.1, 2],
  joined: true,
  gone: [
    {
      outline: [
        [-10.3, -31.1],
        [33.3, 2.6],
        [29.1, 11.7],
        [27, 10.7],
        [21.6, 26.8],
        [20.7, 28.7],
        [18.9, 29.6],
        [-23.4, -2.5],
      ],
      high: 40,
    },
  ],
  create,
};

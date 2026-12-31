import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { ahead, barred, ledge } from "./taranakiParts";
import type { Civic } from "./types";

// Van Staveren Brothers' warehouse at 36 Taranaki Street, of 1937 by Swan and
// Lavelle: cream plaster and steel windows, with ribbed bands between floors,
// fins at the corners, and the name across the middle. It's flats now.
//
// The front's off Tony Hisgett's two photos of 2016, and the lane's side, with
// the steel frame that braces it since 2003, off Inner City Wellington's of
// about 2021. Each window was placed from the council's photos of 2022.
//
// Guessed: how far things stand out, and the shopfronts under the canopy. The
// restaurant's board is plain, as nobody's checked that it's still there.

const CREAM = 0x9a9a9a;
const PALE = 0xa6a6a6;
const RIBBED = 0x808080;
const GROOVE = 0x686868;
const GREEN = 0x5c5c5c;
const CANOPY = 0x626262;
const STEEL = 0x868686;
const DARK = 0x3e3e3e;

const CORNER: Place = [9.87, 17.72];
const FAR: Place = [17.1, 1.64];
const LANE: Place = [-12.61, 2.51];

const WALL = 0.2;
const GLASS = 0.09;

const COLUMNS: Span[] = [
  [1, 2.35],
  [3.1, 4.12],
  [4.45, 5.55],
  [6.4, 7.85],
  [8.12, 9.57],
  [9.9, 11.35],
  [12.2, 13.3],
  [13.62, 14.75],
  [15.4, 16.75],
];

const ROWS: Span[] = [
  [6.35, 8.4],
  [9.95, 12],
  [13.6, 15.7],
];

/** Bands of ribs run under the middle windows, their ends rounded off. */
function ribs(wall: Elevation, [low, high]: Span) {
  const { b } = wall;
  const [l, r] = [2.9, 14.95];

  b.use(RIBBED);
  wall.block([l, r], [low, high], WALL + 0.1, WALL);
  wall.block([l - 0.05, r + 0.05], [high - 0.2, high], WALL + 0.17, WALL);
  b.use(GROOVE);

  const n = Math.round((high - low - 0.2) / 0.25);

  for (let i = 1; i < n; i++)
    patch(
      wall,
      [l, r],
      around(low + ((high - 0.2 - low) * i) / n, 0.022),
      WALL + 0.106
    );
}

/** Thin shelves that curve out from the wall, one over another. */
function fins(
  wall: Elevation,
  [l, r]: Span,
  levels: readonly number[],
  deep: number
) {
  const { b } = wall;
  const middle = (l + r) / 2;
  const half = (r - l) / 2;

  const edge = Array.from({ length: 7 }, (_, i): Span => {
    const t = i / 3 - 1;

    return [middle + t * half, WALL + deep * (1 - t ** 4 * 0.75)];
  });

  for (const y of levels) {
    b.use(PALE);
    wall.face(
      [
        [l, y + 0.08, WALL],
        ...edge.map(([u, v]) => [u, y + 0.08, v] as const),
        [r, y + 0.08, WALL],
      ],
      [0, 1, 0]
    );

    for (let i = 1; i < edge.length; i++) {
      const [[p, v], [q, w]] = [edge[i - 1], edge[i]];

      wall.face(
        [
          [p, y - 0.08, v],
          [q, y - 0.08, w],
          [q, y + 0.08, w],
          [p, y + 0.08, v],
        ],
        [0, 0, 1]
      );
    }

    b.use(0x707070);
    wall.face(
      [
        [l, y - 0.08, WALL],
        ...edge.map(([u, v]) => [u, y - 0.08, v] as const),
        [r, y - 0.08, WALL],
      ],
      [0, -1, 0]
    );
  }
}

/** Stepped ornament in relief, of three strips that get shorter. */
function ornament(wall: Elevation, u: number, half: number, [low, high]: Span) {
  const { b } = wall;

  b.use(GREEN);
  wall.block(around(u, half), [low, high], WALL + 0.06, WALL);

  if (half < 0.2) {
    b.use(0x747474);

    for (const y of [0.25, 0.5, 0.75])
      patch(
        wall,
        around(u, half * 0.6),
        around(low + (high - low) * y, 0.05),
        WALL + 0.07
      );

    return;
  }

  wall.block(
    around(u, half * 0.45),
    [low - 0.1, high + 0.06],
    WALL + 0.14,
    WALL
  );
  b.use(0x747474);

  for (const side of [-1, 1])
    patch(
      wall,
      around(u + side * half * 0.72, half * 0.12),
      [low + 0.12, high - 0.12],
      WALL + 0.07
    );
}

function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const windows = ROWS.flatMap((y) => COLUMNS.map((u): Opening => ({ u, y })));

  b.use(CREAM);
  wall.skin([-WALL, length], [4.7, 18.2], WALL, windows);

  for (const { u, y } of windows)
    wall.glaze(
      glass,
      { u, y },
      {
        v: GLASS,
        across: 2,
        rise: (y[1] - y[0]) / 5,
        lit: 0.45,
        glow: 0x78,
      }
    );

  b.use(PALE);

  for (const y of ROWS)
    for (const u of [COLUMNS[0], COLUMNS[8]])
      ledge(wall, u, y[0], { out: WALL + 0.06, back: WALL, past: 0.05 });

  ribs(wall, [12.1, 13.5]);
  ribs(wall, [8.5, 9.85]);
  ribs(wall, [4.72, 6.2]);

  // The name, in letters raised from a long green tablet.
  b.use(GREEN);
  wall.block([4.85, 12.75], [8.88, 9.34], WALL + 0.2, WALL + 0.1);
  b.use(0x9a9a9a);
  wall.letters("VAN STAVEREN BROS LTD", [8.8, 8.95, WALL + 0.2], 0.32, {
    weight: 0.2,
    flat: true,
    depth: 0.02,
  });

  for (const u of [5.87, 11.72]) ornament(wall, u, 0.42, [16.2, 17]);

  for (const u of [7.92, 9.72]) ornament(wall, u, 0.13, [16.2, 17]);
  b.use(0x6a6a6a);

  for (const u of [4.25, 5.87, 7.92, 9.72, 11.72, 13.45])
    wall.block(around(u, 0.14), [17.52, 17.95], WALL + 0.07, WALL);

  for (const span of [
    [0.75, 2.4],
    [15.25, 16.95],
  ] satisfies Span[])
    fins(wall, span, [16.45, 16.8, 17.15, 17.5], 0.34);

  // Studs along the lowest band, and at the corners.
  b.use(PALE);

  for (const u of [0.05, 2.75, 5.85, 8.85, 11.85, 15, length - 0.1])
    for (const [half, y] of [
      [0.16, 5.32],
      [0.13, 5.18],
    ])
      wall.block(around(u, half), [y - 0.06, y + 0.07], WALL + 0.26, WALL);

  wall.block([-WALL, length], [18.1, 18.28], WALL + 0.05, -0.3);
}

/** At the footpath: vents at both ends, shops, and the way up to the flats. */
function street(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const shops: Opening[] = [
    { u: [1, 2.35], y: [0.75, 2.95] },
    { u: [3.4, 5.1], y: [0.25, 2.95] },
    { u: [6, 10.4], y: [0, 2.9] },
    { u: [11, 13.9], y: [0.35, 2.95] },
  ];

  const door: Opening = { u: [15.3, 16.6], y: [-0.4, 2.15] };

  const vents: Opening[] = [COLUMNS[0], COLUMNS[8]].map((u) => ({
    u,
    y: [3.65, 4.6],
  }));

  const over: Opening = { u: [2.95, 14.75], y: [4.2, 4.62] };

  b.use(CREAM);
  wall.skin([-WALL, length], [-1.4, 4.7], WALL, [
    ...shops,
    door,
    ...vents,
    over,
  ]);

  for (const [i, hole] of shops.entries())
    barred(wall, glass, hole, {
      v: GLASS,
      paint: DARK,
      posts: [[], [0.6], [0.25, 0.5, 0.75], []][i],
      rails: i === 2 ? [0.3] : [0.24],
      half: 0.03,
      lit: 1,
      glow: [0x40, 0x54, 0x68, 0x4c][i],
    });
  wall.glaze(glass, over, { v: GLASS, across: 9, lit: 1, glow: 0x3c });

  b.use(0xb0b0b0);
  wall.block(door.u, door.y, 0.1, 0, "upright");
  b.use(0x888888);

  for (const side of [-1, 1])
    for (const y of [
      [0, 0.75],
      [0.95, 1.95],
    ] satisfies Span[])
      patch(wall, around(15.95 + side * 0.32, 0.2), y, 0.11);
  b.use(DARK);
  patch(wall, around(15.95, 0.012), door.y, 0.112);

  // The board over the restaurant.
  b.use(0x6c6c6c, 0x101010);
  wall.block([5.9, 10.5], [2.98, 3.55], WALL + 0.1, WALL);

  for (const { u } of vents) {
    b.use(DARK);
    patch(wall, u, [3.65, 4.6], 0.06);
    fins(wall, u, [3.72, 3.98, 4.24, 4.5], 0.14);
  }

  // Each end has a little canopy of its own, over a window and the door.
  fins(wall, [0.3, 2.75], [3.3], 0.42);
  fins(wall, [14.95, 17.2], [3.1], 0.42);
  b.use(0x6c6c6c);
  wall.letters("VALMA HOUSE", [15.95, 2.42, WALL], 0.2, {
    weight: 0.2,
    flat: true,
    depth: 0.02,
  });
}

/** The canopy's front edge is one long shallow curve. */
function canopy(wall: Elevation) {
  const { b } = wall;
  const [middle, half, deep] = [8.4, 6.2, 2.4];

  const edge = Array.from({ length: 17 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 16);

    return [middle + Math.cos(angle) * half, Math.sin(angle) * deep + WALL];
  });

  const flat = (y: number) => edge.map(([u, v]): Vec => [u, y, v]);

  b.use(0x747474);
  wall.face(flat(4.08), [0, 1, 0]);
  b.use(0x8c8c8c);
  wall.face(flat(3.7), [0, -1, 0]);
  b.use(CANOPY);

  for (let i = 1; i < edge.length; i++) {
    const [[p, v], [q, w]] = [edge[i - 1], edge[i]];

    wall.face(
      [
        [p, 3.7, v],
        [q, 3.7, w],
        [q, 4.16, w],
        [p, 4.16, v],
      ],
      [(p + q) / 2 - middle, 0, 1]
    );
  }

  b.use(0x808080, 0xffffff);

  for (const u of [4.4, 8.2, 12.2])
    wall.block(around(u, 0.3), [3.7, 3.76], 1.15, 1);
}

/** Lukes Lane's side: pairs of windows, pipes, and the steel frame on it. */
function lane(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const v = 0.14;

  const columns: Span[] = [
    [0.55, 2.4],
    [2.7, 4.6],
    [5.65, 7.5],
    [7.8, 9.7],
    [10.7, 12.5],
    [12.85, 14.75],
    [15.65, 17.5],
    [17.85, 19.65],
    [20.7, 22.55],
    [22.85, 24.75],
  ];

  const rows: Span[] = [
    [6.45, 8.35],
    [9.95, 11.85],
    [13.5, 15.5],
  ];

  const windows = rows.flatMap((y) => columns.map((u): Opening => ({ u, y })));

  const doors: Opening[] = [
    { u: [0.4, 4.7], y: [1.3, 4.6] },
    { u: [5.75, 9.75], y: [1.1, 4.6] },
    { u: [10.75, 12.9], y: [1, 4.5] },
    { u: [15.7, 19.6], y: [2.6, 4.9] },
    { u: [21, 24.7], y: [2.65, 4.3] },
  ];

  b.use(CREAM);
  wall.skin([0, length + WALL], [-1.2, 18.2], v, [...windows, ...doors]);

  for (const { u, y } of windows)
    wall.glaze(
      glass,
      { u, y },
      {
        v: 0.08,
        across: 3,
        rise: (y[1] - y[0]) / 5,
        lit: 0.4,
        glow: 0x78,
      }
    );

  for (const [i, { u, y }] of doors.entries())
    wall.glaze(
      glass,
      { u, y },
      {
        v: 0.08,
        across: Math.round((u[1] - u[0]) / 0.9),
        rise: (y[1] - y[0]) / (i < 3 ? 3 : 4),
        lit: 0.5,
        glow: 0x50,
      }
    );

  b.use(PALE);
  wall.block([0, length + WALL], [18.1, 18.28], v + 0.05, -0.3);

  // The frame: two posts, beams at the floors, and struts that lean in.
  b.use(STEEL);
  const [near, far] = [0.24, 0.5];

  for (const u of [15.2, 20.25])
    wall.block(around(u, 0.18), [-0.6, 16.3], far, near, "upright");

  for (const y of [16.12, 12.55, 8.9, 5.3])
    wall.block([15.38, 20.07], around(y, 0.17), far, near);

  for (const top of [15.95, 12.38, 8.73])
    for (const side of [-1, 1])
      wall.band(
        [
          [17.72 + side * 0.4, top],
          [17.72 + side * 2.25, top - 3.2],
        ],
        side * 0.16,
        far - 0.04,
        near + 0.04
      );

  b.sides = 6;
  b.use(0x4c4c4c);

  for (const u of [0.33, 12.68, 22.7]) {
    b.cylinder(wall.at([u, 0.9, v + 0.1]), wall.at([u, 16.1, v + 0.1]), 0.055);
    wall.block(around(u, 0.13), [16.05, 16.4], v + 0.22, v);
  }

  b.sides = 8;
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const main = new Elevation(b, CORNER, FAR);

  front(main, glass);
  street(main, glass);
  canopy(main);
  lane(new Elevation(b, LANE, CORNER), glass);

  return { solid: b.build(), glass: glass.build() };
}

export const vanStaveren: Civic = {
  id: "van-staveren",
  name: "Van Staveren Building",
  osm: 256784737,
  site: [1748949.5, 5427337.7, 2.6],
  gone: [{ outline: ahead(CORNER, FAR, [2, 15], 3), high: 4.4 }],
  create,
};

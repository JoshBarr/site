import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { windows } from "./terraceParts";
import type { Civic } from "./types";

// The old Shell House at 96 The Terrace, by Stephenson and Turner, 1960: ten
// floors of glass hung on a steel frame, one of the city's first towers made
// so. Pale mullions run up three sides of it past bands of glass and dull
// panels, between broad dark columns, and the side to the hill is stone with
// one line of slots. It's modelled as fronts on the council's block, over a
// wider ground floor with a white canopy.
//
// Off L T McGuinness's photo of the front, taken when a power company had it,
// and three from its architects: its glass close to, and the hill side as it
// was new. The stone side, the heights and the bays are off the council's
// photos of 2022, and the canopy's place off its photo of 2025.
//
// Guessed: the ground floor's glass, which trees hide, and how far the canopy
// runs under the palm. The names on it now are left off.

const COLUMN = 0x424242;
const PANEL = 0x565656;
const MULLION = 0x8e8e8e;
const RAIL = 0x7c7c7c;
const STONE = 0x787878;
const JOINT = 0x666666;
const FASCIA = 0x6e6e6e;
const WHITE = 0xb4b4b4;
const SHADE = 0x9a9a9a;
const EDGE = 0x4c4c4c;
const BRICK = 0x5e5e5e;

/** `a` m to the street side of the middle, and `c` m to the north. */
const at = (a: number, c: number): Place => [
  a * 0.9874 + c * 0.1578,
  a * 0.1578 - c * 0.9874,
];

/** How far each side of the tower is from the site's middle. */
const [EAST, NORTH, WEST, SOUTH] = [16.02, 12.79, -17.98, -11.89];

const [FOOT, TOP] = [5.7, 41.2];

/** Ten floors: the sill and the head of each one's glass. */
const FLOORS = Array.from({ length: 10 }, (_, i): Span => [
  38.4 - i * 3.47,
  40.3 - i * 3.47,
]);

/** Glass and panels between columns, `panes` wide in each of the bays. */
function curtain(
  e: Elevation,
  glass: PaneBuilder,
  bays: number,
  panes: number,
  sheets: number
) {
  const { b } = e;
  const pitch = (e.length - 0.6) / bays;
  b.use(PANEL);
  patch(e, [0, e.length], [FOOT, TOP], 0.03);

  for (let i = 0; i < bays; i++) {
    const [l, r] = [0.3 + i * pitch + 0.3, 0.3 + (i + 1) * pitch - 0.3];
    const wide = (r - l) / sheets;

    for (const y of FLOORS)
      for (let k = 0; k < sheets; k++) {
        const u: Span = [l + k * wide, l + (k + 1) * wide];
        windows(e, glass, [{ u, y }], { v: 0.1, across: 1, lit: 0.4 });
      }

    b.use(MULLION);

    for (let k = 0; k <= panes; k++)
      e.block(
        around(l + ((r - l) * k) / panes, 0.032),
        [FOOT, TOP],
        0.17,
        0.06,
        "upright"
      );
  }

  b.use(RAIL);

  for (const [sill, head] of FLOORS)
    for (const y of [sill, head])
      patch(e, [0.3, e.length - 0.3], around(y, 0.035), 0.125);

  b.use(COLUMN);

  for (let i = 0; i <= bays; i++)
    e.block(around(0.3 + i * pitch, 0.3), [FOOT, TOP], 0.22, 0, "upright");
}

/** The side to the hill: stone in tall sheets, and slots for the stairs. */
function stone(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(STONE);
  patch(e, [0, e.length], [FOOT, TOP], 0.04);
  b.use(JOINT);

  for (let u = 1; u < e.length; u += 1.02)
    patch(e, around(u, 0.012), [FOOT, TOP], 0.055);

  for (const [, y] of FLOORS)
    patch(e, [0, e.length], around(y + 0.6, 0.015), 0.055);

  const slots = FLOORS.map(([y]): Opening => ({
    u: [10.55, 12.95],
    y: [y - 0.1, y + 0.45],
  }));

  windows(
    e,
    glass,
    [
      ...slots,
      { u: [3.1, 4.7], y: [35.95, 36.45] },
      { u: [3.1, 4.7], y: [33.75, 34.25] },
    ],
    { v: 0.11, across: 2, lit: 0.6, sill: SHADE, face: 0.04, out: 0.09 }
  );
  b.use(COLUMN);

  for (const u of [0.2, 7.95, 15.85, e.length - 0.2])
    e.block(around(u, 0.24), [FOOT, TOP], 0.16, 0, "upright");
}

/** The wider ground floor on the street, all glass under a plain fascia. */
function ground(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(EDGE);
  patch(e, [0, e.length], [-3.4, 4.7], 0.04);
  b.use(FASCIA);
  e.block([-0.05, e.length + 0.05], [4.75, 5.55], 0.3, 0);
  b.use(EDGE);
  bar(e, [-0.05, e.length + 0.05], [5.55, 5.85], 0.42, -1.4);

  // Its sill keeps to the pavement, which drops away to the north.
  const pitch = e.length / 8;

  for (let i = 0; i < 8; i++) {
    const [l, r] = [i * pitch + 0.25, (i + 1) * pitch - 0.25];
    const low = 2.5 - (i + 0.5) * 0.49;
    windows(e, glass, [{ u: [l, r], y: [low, 4.7] }], {
      v: 0.12,
      across: 4,
      rows: i > 3 ? 2 : 1,
      lit: 1,
      glow: 0x88,
      behind: 0x40,
    });
  }

  b.use(COLUMN);

  for (let i = 0; i <= 8; i++)
    e.block(
      around(Math.min(Math.max(i * pitch, 0.22), e.length - 0.22), 0.22),
      [-3.4, 4.75],
      0.24,
      0,
      "upright"
    );
}

/** A white tray on one post, its underside sloping in to the door. */
function canopy(b: ModelBuilder) {
  // Along from the south end of the tower's front, as the street sees it.
  const place = (u: number, v: number) => at(EAST + v, SOUTH + u);
  const [l, r, back, out] = [8.2, 19.4, 2.1, 6.95];
  const [low, high] = [6.55, 7];
  const inner: Span = [10.4, 17.4];

  const spot = (u: number, y: number, v: number): Vec => {
    const [x, z] = place(u, v);

    return [x, y, z];
  };

  const middle = spot((l + r) / 2, 6.9, 4.4);
  b.use(WHITE);
  course(
    b,
    [place(l, back), place(l, out), place(r, out), place(r, back)],
    [
      [0, low],
      [0, high],
      [-0.3, high + 0.04],
    ],
    { caps: false }
  );
  b.polygon(middle, [
    spot(l, high, back),
    spot(l, high, out),
    spot(r, high, out),
    spot(r, high, back),
  ]);
  b.use(SHADE);

  for (const side of [
    [
      spot(l, low, out),
      spot(r, low, out),
      spot(inner[1], 5.9, 2.5),
      spot(inner[0], 5.9, 2.5),
    ],
    [spot(l, low, back), spot(l, low, out), spot(inner[0], 5.9, 2.5)],
    [spot(r, low, back), spot(r, low, out), spot(inner[1], 5.9, 2.5)],
  ])
    b.polygon(middle, side);

  const post = new Elevation(b, place(11.75, 5.2), place(12.1, 5.2));
  b.use(SHADE);
  post.block([0, post.length], [-0.6, 6.5], 0, -0.35, "upright");

  const lamps = new Elevation(b, place(l, 0), place(r, 0));
  b.use(0x808080, 0xf0f0f0);

  for (const u of [3.2, 5.7, 8.2])
    lamps.face(
      [
        [u - 0.15, 6.02, 3.6],
        [u + 0.15, 6.02, 3.6],
        [u + 0.15, 6.06, 3.9],
        [u - 0.15, 6.06, 3.9],
      ],
      [0, -1, 0]
    );
}

/** The low side to the motorway, in brick with a few small windows. */
function rear(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(BRICK);
  patch(e, [0, e.length], [-4.4, 5.75], 0.04);
  windows(
    e,
    glass,
    [2.2, 4, 8.4, 10.2, 12.1, 14, 15.9].map((u): Opening => ({
      u: [u, u + 0.85],
      y: [2.6, 4.2],
    })),
    { v: 0.11, across: 1, rows: 2, sill: SHADE, face: 0.04 }
  );
}

export const shellHouse: Civic = {
  id: "shell-house",
  name: "Former Shell House",
  osm: 256795628,
  site: [1748601.4, 5428382.6, 14.5],
  gone: [
    // The canopy, which the council has as a longer slab.
    {
      outline: [
        [18.4, -9.4],
        [26.2, -8.1],
        [23.2, 8.3],
        [15.5, 6.9],
      ],
      high: 8,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const wall = (p: Span, q: Span) =>
      new Elevation(b, at(p[0], p[1]), at(q[0], q[1]));

    curtain(wall([EAST, SOUTH], [EAST, NORTH]), glass, 3, 7, 2);
    curtain(wall([EAST, NORTH], [WEST, NORTH]), glass, 6, 5, 1);
    curtain(wall([WEST, SOUTH], [EAST, SOUTH]), glass, 6, 5, 1);
    stone(wall([WEST, NORTH], [WEST, SOUTH]), glass);
    ground(new Elevation(b, [13.75, 22.1], [20.75, -15.8]), glass);
    rear(new Elevation(b, [-17.6, -2.4], [-21.35, 15.4]), glass);
    canopy(b);

    // The roof's thin edge, out over the walls all round.
    b.use(EDGE);

    const roof = [
      at(EAST, SOUTH),
      at(EAST, NORTH),
      at(WEST, NORTH),
      at(WEST, SOUTH),
      at(EAST, SOUTH),
    ];

    for (let i = 1; i < roof.length; i++) {
      const e = new Elevation(b, roof[i - 1], roof[i]);
      e.moulding(
        [-0.55, e.length + 0.55],
        [
          [0, TOP - 0.05],
          [0.55, TOP],
          [0.55, TOP + 0.28],
          [-0.3, TOP + 0.36],
        ],
        false
      );
    }

    // Louvres round the machinery on the roof.
    for (const [p, q] of [
      [
        [4.25, 4.55],
        [5.6, -3.95],
      ],
      [
        [5.6, -3.95],
        [-11.2, -6.95],
      ],
      [
        [-11.2, -6.95],
        [-12.6, 1.55],
      ],
      [
        [-12.6, 1.55],
        [4.25, 4.55],
      ],
    ] satisfies [Place, Place][]) {
      const e = new Elevation(b, p, q);
      b.use(SHADE);
      patch(e, [0, e.length], [41.5, 47.2], 0.12);
      b.use(FASCIA);

      for (const y of [43.3, 45.4])
        patch(e, [0.3, e.length - 0.3], [y, y + 1.3], 0.14);

      b.use(EDGE);
      bar(e, [-0.15, e.length + 0.15], [47.15, 47.5], 0.3, -0.1);
    }

    return { solid: b.build(), glass: glass.build() };
  },
};

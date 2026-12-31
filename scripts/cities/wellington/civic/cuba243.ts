import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { pilaster, sashes } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { balusters, slab } from "./southCubaParts";
import {
  bullnose,
  plainWindows,
  posts,
  returns,
  shopRow,
} from "./upperCubaParts";
import type { Civic } from "./types";

// The commercial building of 1909 at 243 to 245 Cuba Street, a white front over
// a green iron verandah: five windows, the middle one under an arch with a
// shell in it, and a balustrade along the top with a crest.
//
// The council's block is behind it, with its roofs. The front is off Heritage
// New Zealand's photos by Chris Horwell (2017) and Gérard's of the same year on
// Wikimedia Commons; its sizes, and the braces and windows at the back, are
// from the council's aerial photos (2022).
//
// Guessed: how the verandah's posts are spaced, as cars hide their feet, and
// what's behind the glass. A gallery had the shop when it was photographed and
// I found nothing about who has it now, so its boards are left plain.

const WALL = 0x9c9c9c;
const TRIM = 0xb0b0b0;
const CARVED = 0xa6a6a6;
const SASH = 0xb4b4b4;
const IRON = 0x585858;
const BOARD = 0x464646;
const POST = 0x505050;
const DARK = 0x4a4a4a;

const LINE: Place[] = [
  [-6.7, -8.2],
  [-10.7, 0.9],
];

const LONG = 9.94;
const MIDDLE = 4.99;
const SILL = 6.5;
const HEAD = 8.35;
const CORNICE = 9.98;

const outer: Opening[] = [
  { u: [1.13, 2.03], y: [SILL, HEAD] },
  { u: [7.93, 8.83], y: [SILL, HEAD] },
];

const inner: Opening[] = [
  { u: [3.2, 4], y: [SILL, HEAD] },
  { u: [4.42, 5.56], y: [SILL, 8.72] },
  { u: [5.98, 6.78], y: [SILL, HEAD] },
];

const foot = (u: number) => 0.92 + u * 0.018;

/** Fruit and leaves hanging from under a ledge, narrower as they go down. */
function drop(wall: Elevation, u: number, [low, high]: Span, v: number) {
  const n = 5;

  for (let i = 0; i < n; i++) {
    const y = high - ((high - low) * (i + 0.5)) / n;
    const half = 0.085 - i * 0.011;
    wall.b.use(i % 2 ? TRIM : CARVED);
    wall.block(
      around(u + (i % 2 ? 0.012 : -0.012), half),
      around(y, ((high - low) / n) * 0.44),
      v + 0.05 - i * 0.006,
      v,
      "all"
    );
  }
}

/** The ledge over a window or two, on a strip each side with a drop on it. */
function hooded(wall: Elevation, [l, r]: Span, strips: readonly number[]) {
  const { b } = wall;

  for (const u of strips) {
    b.use(TRIM);
    wall.block(around(u, 0.11), [SILL, 8.9], 0.07, 0, "upright");
    wall.block(around(u, 0.13), [8.62, 8.9], 0.12);
    drop(wall, u, [7.78, 8.58], 0.07);
  }

  b.use(TRIM);
  wall.moulding(
    [l, r],
    [
      [0, 8.88],
      [0.1, 8.9],
      [0.16, 9],
      [0.24, 9.04],
      [0.24, 9.12],
      [0, 9.16],
    ]
  );
}

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const [i, hole] of [...outer, ...inner].entries()) {
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: SASH,
      meet: 0.5,
      lit: 0.4,
      seed: i * 7 + 2,
    });
    b.use(TRIM);
    wall.block([hole.u[0] - 0.05, hole.u[1] + 0.05], [SILL - 0.09, SILL], 0.08);
  }

  hooded(wall, [0.72, 2.44], [0.96, 2.2]);
  hooded(wall, [7.52, 9.24], [7.76, 9]);
  hooded(wall, [2.76, 4], [3.03]);
  hooded(wall, [5.98, 7.22], [6.95]);

  // Leaves lying along the ledges beside the middle bay.
  b.use(CARVED);

  for (const side of [-1, 1])
    sheet(
      wall,
      [
        [MIDDLE + side * 1.02, 9.16],
        [MIDDLE + side * 1.42, 9.16],
        [MIDDLE + side * 1.3, 9.24],
        [MIDDLE + side * 1.02, 9.4],
      ],
      0.05
    );
}

/** The middle window's bay: long brackets, a swag, and the arch and shell. */
function bay(wall: Elevation) {
  const { b } = wall;

  for (const u of [4.2, 5.78]) {
    b.use(TRIM);
    wall.block(around(u, 0.15), [SILL, 9.7], 0.12, 0, "upright");
    wall.block(around(u, 0.2), [9.34, 9.72], 0.22);
    wall.moulding(around(u, 0.14), [
      [0.12, 8.3],
      [0.2, 8.42],
      [0.18, 8.72],
      [0.3, 9.06],
      [0.34, 9.34],
      [0.12, 9.36],
    ]);
    drop(wall, u, [8.36, 9.02], 0.24);
    b.use(CARVED);
    wall.disc(u, 9.52, 0.09, 0.25, { sides: 8, back: 0.22 });
  }

  // The swag on its panel, hung from two knots.
  b.use(TRIM);
  wall.moulding(
    [4.38, 5.6],
    [
      [0, 8.84],
      [0.12, 8.86],
      [0.16, 8.96],
      [0, 9],
    ]
  );
  b.use(CARVED);

  for (let i = 0; i <= 8; i++) {
    const t = i / 4 - 1;
    wall.disc(
      MIDDLE + t * 0.44,
      9.34 + t * t * 0.15,
      i % 4 ? 0.07 : 0.09,
      0.07,
      {
        sides: 6,
        back: 0,
      }
    );
  }

  // The arch breaks up through the cornice.
  const arch: Opening = {
    u: [MIDDLE - 0.93, MIDDLE + 0.93],
    y: [9.8, 10.52],
    rise: 0.62,
  };

  const line = head(arch);
  b.use(0x8c8c8c);
  sheet(wall, [...line], 0.05);
  b.use(TRIM);
  wall.band(line, 0.12, 0.2, 0.05);
  wall.band(
    line.map(([u, y]): Span => [
      MIDDLE + ((u - MIDDLE) * 1.05) / 0.93,
      y + 0.115,
    ]),
    0.1,
    0.3,
    0
  );

  // The shell: a fan of leaves on a scrolled foot.
  b.use(TRIM);

  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.4;
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const reach = 0.42 - Math.abs(i) * 0.02;
    sheet(
      wall,
      [
        [MIDDLE + s * 0.06 - c * 0.02, 9.9 + c * 0.06 + s * 0.02],
        [MIDDLE + s * 0.06 + c * 0.02, 9.9 + c * 0.06 - s * 0.02],
        [MIDDLE + s * reach + c * 0.07, 9.9 + c * reach - s * 0.07],
        [MIDDLE + s * (reach + 0.05), 9.9 + c * (reach + 0.05)],
        [MIDDLE + s * reach - c * 0.07, 9.9 + c * reach + s * 0.07],
      ],
      0.1 + (i % 2 ? 0 : 0.015)
    );
  }

  for (const side of [-1, 1])
    wall.disc(MIDDLE + side * 0.4, 9.9, 0.08, 0.13, { sides: 8, back: 0.05 });
}

/** The balustrade along the top, its pedestals, and the crest. */
function skyline(wall: Elevation) {
  const { b } = wall;
  const depth: Span = [-0.42, 0.02];
  b.use(TRIM);

  for (const span of [
    [0.52, 2.8],
    [3.28, 4],
    [5.98, 6.7],
    [7.18, 9.42],
  ] satisfies Span[])
    balusters(wall, span, [CORNICE + 0.06, 10.68], [-0.26, -0.02], 0.2);

  for (const u of [0.27, 3.04, 6.94, 9.67]) {
    slab(wall, around(u, 0.23), [CORNICE, 10.72], depth);
    slab(wall, around(u, 0.29), [10.72, 10.88], [-0.48, 0.08]);
  }

  // The block over the arch, stepped, and its carved crest.
  slab(wall, around(MIDDLE, 0.99), [CORNICE, 10.86], [-0.36, -0.04]);
  slab(wall, around(MIDDLE, 1.03), [10.86, 10.96], [-0.4, 0.04]);

  const crest: Span[] = [
    [MIDDLE - 0.86, 10.96],
    [MIDDLE + 0.86, 10.96],
    [MIDDLE + 0.72, 11.14],
    [MIDDLE + 0.4, 11.3],
    [MIDDLE + 0.2, 11.62],
    [MIDDLE - 0.2, 11.62],
    [MIDDLE - 0.4, 11.3],
    [MIDDLE - 0.72, 11.14],
  ];

  b.use(WALL);

  // Its two halves, as an outline drawn at once has to be convex.
  for (const points of [
    [crest[0], crest[1], crest[2], crest[3], crest[6], crest[7]],
    [crest[6], crest[3], crest[4], crest[5]],
  ]) {
    wall.shape(points, -0.1, -0.3);
    wall.face(
      points.map(([u, y]) => [u, y, -0.3] as const),
      [0, 0, -1]
    );
  }

  b.use(TRIM);

  // Scrolls and leaves down each side of an urn, and a plume over it.
  for (const side of [-1, 1]) {
    for (const [out, y, radius] of [
      [0.74, 11.05, 0.09],
      [0.38, 11.32, 0.1],
    ])
      wall.disc(MIDDLE + side * out, y, radius, -0.05, {
        sides: 8,
        back: -0.2,
      });

    for (const points of [
      [
        [0.3, 11],
        [0.66, 11.02],
        [0.62, 11.16],
        [0.36, 11.2],
      ],
      [
        [0.22, 11.22],
        [0.36, 11.4],
        [0.27, 11.62],
        [0.17, 11.56],
      ],
      [
        [0.05, 11.56],
        [0.2, 11.6],
        [0.16, 11.8],
        [0.06, 11.72],
      ],
    ] satisfies Span[][])
      wall.shape(
        points.map(([out, y]): Span => [MIDDLE + side * out, y]),
        -0.04,
        -0.26
      );
  }

  wall.disc(MIDDLE, 11.36, 0.16, 0.02, { sides: 12, back: -0.1 });
  wall.shape(
    [
      [MIDDLE - 0.07, 11.52],
      [MIDDLE + 0.07, 11.52],
      [MIDDLE + 0.06, 11.8],
      [MIDDLE, 11.94],
      [MIDDLE - 0.06, 11.8],
    ],
    -0.02,
    -0.24
  );
}

/** The cornice: it stands further out over the three middle windows. */
function cornice(wall: Elevation) {
  const { b } = wall;

  const step = ([l, r]: Span, out: number, ends = true) =>
    wall.moulding(
      [l, r],
      [
        [0, 9.6],
        [out, 9.62],
        [out + 0.06, 9.74],
        [out + 0.16, 9.8],
        [out + 0.16, 9.9],
        [out + 0.2, CORNICE],
        [-0.5, CORNICE + 0.02],
      ],
      ends
    );

  b.use(TRIM);
  step([0, LONG], 0.06);
  step([2.4, MIDDLE - 1.02], 0.14);
  step([MIDDLE + 1.02, 7.58], 0.14);
  step([-0.03, 0.52], 0.12);
  step([LONG - 0.52, LONG + 0.03], 0.12);
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  b.use(WALL);
  wall.skin([0, LONG], [4.9, CORNICE], 0, [...outer, ...inner], -0.24);
  windows(wall, glass);
  bay(wall);
  cornice(wall);
  skyline(wall);

  for (const u of [0.27, LONG - 0.27]) {
    pilaster(wall, u, 0.2, [6.5, 9.6], 0.1, { tone: TRIM, order: "leaves" });
    // The stepped foot it stands on.
    b.use(TRIM);
    wall.block(around(u, 0.27), [5.86, 6.5], 0.22);
    wall.block(around(u, 0.22), [5.62, 5.86], 0.16);
  }

  // The plinth under the windows.
  b.use(TRIM);
  wall.moulding(
    [0.5, LONG - 0.5],
    [
      [0, 5.86],
      [0.12, 5.88],
      [0.12, 6.08],
      [0.06, 6.12],
      [0.06, 6.32],
      [0.1, 6.36],
      [0, 6.42],
    ]
  );
}

function verandah(wall: Elevation) {
  const { b } = wall;
  const reach = 2.62;
  bullnose(wall, [0.03, LONG - 0.03], {
    high: 5.72,
    low: 4.72,
    reach,
    paint: IRON,
    rib: 0x626262,
    gutter: 0x4e4e4e,
  });

  const along = [0.12, 2.54, 4.97, 7.4, LONG - 0.12];
  posts(wall, along, reach - 0.05, foot, 4.64, 0.05);

  for (const [i, u] of along.entries()) {
    // Each post's collars, and the boards between.
    b.use(POST);
    wall.block(around(u, 0.075), [3.86, 3.94], reach + 0.03, reach - 0.13);
    wall.block(around(u, 0.075), [2.9, 2.96], reach + 0.03, reach - 0.13);
    wall.block(
      around(u, 0.09),
      [foot(u) - 0.2, foot(u) + 0.5],
      reach + 0.04,
      reach - 0.14
    );

    if (i === along.length - 1) continue;
    const [l, r]: Span = [u + 0.06, along[i + 1] - 0.06];
    b.use(BOARD);
    slab(wall, [l, r], [3.98, 4.56], [reach - 0.08, reach - 0.02]);
    b.use(0x5c5c5c);
    patch(wall, [l + 0.05, r - 0.05], [4.03, 4.05], reach - 0.015);
    patch(wall, [l + 0.05, r - 0.05], [4.49, 4.51], reach - 0.015);
  }
}

/** The back: two storeys of windows behind a pair of crossed braces. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [3, 7.1], [6, 0.3]);
  plainWindows(
    wall,
    glass,
    [
      { u: [1.2, 2.2], y: [5.2, 6.9] },
      { u: [3.9, 4.7], y: [6.7, 8.6] },
      { u: [5.2, 6], y: [6.7, 8.6] },
      { u: [3.9, 4.7], y: [2.8, 5] },
      { u: [5.2, 6], y: [2.8, 5] },
    ],
    { paint: SASH, sill: WALL }
  );
  b.use(TRIM);

  for (const [low, high] of [
    [1.5, 5.2],
    [5.5, 9],
  ]) {
    wall.block([2.7, 6.9], [high - 0.16, high], 0.34, 0.22);

    for (const [p, q] of [
      [2.7, 6.9],
      [6.9, 2.7],
    ])
      wall.band(
        p < q
          ? [
              [p, low],
              [q, high],
            ]
          : [
              [q, high],
              [p, low],
            ],
        0.14,
        p < q ? 0.32 : 0.26,
        p < q ? 0.26 : 0.2
      );
  }

  for (const u of [2.7, 6.9]) wall.block(around(u, 0.08), [0.4, 9], 0.36, 0.1);
}

export const cuba243: Civic = {
  id: "cuba-243",
  name: "243 to 245 Cuba Street",
  osm: 254754239,
  site: [1748572.2, 5426880.7, 14.7],
  joined: true,
  // The council's own verandah.
  gone: [{ outline: footway(LINE, 3.6), high: 6.6 }],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [wall] = fronts(b, LINE);
    street(wall, glass);
    returns(wall, WALL, [0, CORNICE]);
    verandah(wall);
    back(b, glass);
    shopRow(
      wall,
      glass,
      [
        { u: [0.45, 2.95], across: 2, show: "goods" },
        { u: [3.25, 4.65], door: true, across: 2 },
        { u: [4.85, 8.35], across: 3, show: "goods" },
        { u: [8.65, 9.55], door: true, across: 1 },
      ],
      {
        foot,
        top: 3.55,
        up: 4.9,
        tone: DARK,
        frame: 0x9a9a9a,
        riser: 0.25,
        seed: 243,
      }
    );

    return { solid: b.build(), glass: glass.build() };
  },
};

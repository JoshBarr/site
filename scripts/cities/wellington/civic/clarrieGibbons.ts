import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { around, glaze, outside, Panes, sweep, wallsOf } from "./quayParts";
import { prop, rod } from "./shopParts";
import type { Civic } from "./types";

// The Clarrie Gibbons Building, on its own in the middle of Post Office
// Square: a waiting room and ticket office for the trams, from the 1910s, and
// a newsagent's since 1945. It's an L with both ends cut to half an octagon,
// under one tiled roof with a finial at each end, and its shop door's under a
// flat canopy on two posts.
//
// Its plan is OpenStreetMap's, checked against the council's aerial photos
// (2025), as the council's own block stops short under the tree. The way in,
// the windows and the signs are from a photo on Wikimedia Commons by the
// article on the square, the roof and posts also from one of the telephone box
// beside it, and the road side from a street photo (2021). The long side to the
// north-west was only seen at a slant, so its windows are taken to be like the
// others. The posters in the windows are left off.

const BRICK = 0x5a5a5a;
const JOINT = 0x6e6e6e;
const CREAM = 0xaeaeae;
const WHITE = 0xbcbcbc;
const SOFFIT = 0x8c8c8c;
const ROUGH = 0xb0b0b0;
const POST = 0x424242;
const TILE = 0x787878;
const LAP = 0x565656;
const RIDGE = 0x828282;
const MAROON = 0x444444;
const TAR = 0x3c3c3c;
const RED = 0x5c5c5c;

const DOWN = -1.1;
const GROUND = -0.35;
const SILL = 0.8;
const HEAD = 2.4;
const EAVES = 2.55;
const TOP = 2.8;
const RIDGES = 4.7;

/** Along the front from its west corner, and out from it towards the square. */
const place = (s: number, t: number): Place => [
  -6.72 + 0.9055 * s - 0.4244 * t,
  2 + 0.4244 * s + 0.9055 * t,
];

/** Its eaves, from the west corner along the front and round. */
const EDGE = [
  [0, 0],
  [9.55, 0],
  [10.75, -1.55],
  [10.75, -4.3],
  [9.55, -5.85],
  [5.75, -5.85],
  [5.75, -11.3],
  [4.15, -12.9],
  [1.6, -12.9],
  [0, -11.3],
] as const;

const EAVE_LINE = EDGE.map(([s, t]) => place(s, t));

/** Where the two ridges meet, and where each ends. */
const MEET = place(2.92, -2.92);
const EAST = place(7.75, -2.92);
const NORTH = place(2.92, -9.9);

const up = ([x, z]: Place, y: number): Vec => [x, y, z];

const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/** A slope of the roof: its eaves' two ends, and the ridge's over them. */
const SLOPES: readonly (readonly [number, number, Place, Place])[] = [
  [0, 1, MEET, EAST],
  [1, 2, EAST, EAST],
  [2, 3, EAST, EAST],
  [3, 4, EAST, EAST],
  [4, 5, EAST, MEET],
  [5, 6, MEET, NORTH],
  [6, 7, NORTH, NORTH],
  [7, 8, NORTH, NORTH],
  [8, 9, NORTH, NORTH],
  [9, 0, NORTH, MEET],
];

function roof(b: ModelBuilder) {
  const under: Vec = [-2, -40, -1];

  for (const [i, j, over, next] of SLOPES) {
    const [p, q] = [up(EAVE_LINE[i], TOP), up(EAVE_LINE[j], TOP)];
    const [s, t] = [up(over, RIDGES), up(next, RIDGES)];
    b.use(TILE);

    if (over === next) b.triangle(under, p, q, s);
    else b.quad(under, p, q, t, s);

    // The shadow under each course of tiles.
    b.use(LAP);

    for (let k = 1; k < 10; k++) {
      const [low, high] = [k / 10 - 0.012, k / 10 + 0.016];
      const lift = ([x, y, z]: Vec): Vec => [x, y + 0.012, z];

      b.quad(
        under,
        lift(mix(p, s, low)),
        lift(mix(q, t, low)),
        lift(mix(q, t, high)),
        lift(mix(p, s, high))
      );
    }
  }

  b.use(RIDGE);
  b.sides = 5;

  const line = (p: Place, q: Place, y: number) =>
    b.cylinder(up(p, y + 0.01), up(q, RIDGES + 0.01), 0.1);

  line(MEET, EAST, RIDGES);
  line(MEET, NORTH, RIDGES);
  line(EAVE_LINE[0], MEET, TOP);

  for (const i of [1, 2, 3, 4]) line(EAVE_LINE[i], EAST, TOP);

  for (const i of [6, 7, 8, 9]) line(EAVE_LINE[i], NORTH, TOP);

  // A turned finial at each end.
  b.sides = 6;

  for (const [x, z] of [EAST, NORTH])
    for (const [low, high, foot, head] of [
      [4.7, 4.95, 0.12, 0.06],
      [4.95, 5.1, 0.09, 0.05],
      [5.1, 5.32, 0.05, 0.09],
      [5.32, 5.45, 0.09, 0.02],
    ])
      b.loft(
        [
          [low, foot],
          [high, head],
        ].map(([y, radius]) =>
          Array.from({ length: 6 }, (_, i): Vec => {
            const angle = (i * Math.PI) / 3;

            return [
              x + Math.cos(angle) * radius,
              y,
              z + Math.sin(angle) * radius,
            ];
          })
        ),
        { caps: false }
      );

  b.sides = 8;
}

/** The gutter, the boards under it and the ends of the rafters. */
function eaves(b: ModelBuilder, walls: readonly Elevation[]) {
  b.use(WHITE);
  sweep(
    b,
    EAVE_LINE,
    [
      [-0.06, EAVES - 0.02],
      [0, EAVES],
      [0.05, EAVES + 0.1],
      [0.05, TOP],
      [0, TOP + 0.02],
    ],
    true
  );
  b.use(SOFFIT);
  sweep(
    b,
    EAVE_LINE,
    [
      [-0.9, EAVES],
      [0, EAVES],
    ],
    true
  );
  b.use(WHITE);

  for (const e of walls) {
    const n = Math.max(2, Math.round(e.length / 0.75));

    for (let i = 0; i < n; i++) {
      const u = (e.length * (i + 0.5)) / n;
      e.block(around(u, 0.04), [EAVES - 0.1, EAVES], 0.62, 0, "upright");
    }
  }
}

/** A green post on its block of white roughcast, half in the wall. */
function post(e: Elevation, u: number) {
  const { b } = e;
  b.use(ROUGH);
  e.block(around(u, 0.19), [SILL - 0.42, SILL], 0.07);
  b.use(POST);
  e.block(around(u, 0.1), [SILL, HEAD], 0.09, 0, "upright");
  e.block(around(u, 0.13), [HEAD - 0.12, HEAD + 0.02], 0.12);
  e.block(around(u, 0.13), [SILL, SILL + 0.14], 0.12);
}

/** Bars painted cream over a window, `across` lights by two. */
function bars(e: Elevation, { u: [l, r], y }: Opening, across: number) {
  const { b } = e;
  b.use(CREAM);

  for (let i = 0; i <= across; i++)
    strip(e, around(l + ((r - l) * i) / across, 0.03), y, 0.03);

  const middle = (y[0] + y[1]) / 2 + 0.05;
  strip(e, [l, r], [middle - 0.03, middle + 0.03], 0.034);
}

/** A wall: brick up to the sill, windows, and cream boards over them. */
function walling(
  e: Elevation,
  panes: Panes,
  windows: readonly (readonly [Span, number])[],
  seed: number,
  doors: readonly Span[] = []
) {
  const { b, length } = e;
  const edges = [0, length] as const;
  const lights = windows.map(([u]): Opening => ({ u, y: [SILL + 0.08, HEAD] }));
  const ways = doors.map((u): Opening => ({ u, y: [DOWN, HEAD] }));
  b.use(BRICK);
  e.skin(edges, [DOWN, SILL], 0, ways, -0.5);
  b.use(CREAM);
  e.skin(edges, [SILL, EAVES], 0, [...lights, ...ways], -0.1);
  b.use(CREAM);

  for (const hole of lights)
    e.block(
      [hole.u[0] - 0.06, hole.u[1] + 0.06],
      [SILL - 0.02, SILL + 0.08],
      0.06
    );

  b.use(JOINT);

  for (let y = GROUND + 0.1; y < SILL - 0.45; y += 0.16) {
    let from = 0;

    for (const [l, r] of [...doors, [length, length] as const]) {
      strip(e, [from, l], [y, y + 0.014], 0.006);
      from = r;
    }
  }

  glaze(e, panes, lights, {
    deep: 0.09,
    across: 1,
    lit: 0.9,
    glow: 0x70,
    seed,
  });

  windows.forEach(([, across], i) => {
    if (across) bars(e, lights[i], across);
  });
}

/** What's painted on a window: a dark half with its word, and an arch above. */
function advert(e: Elevation, [l, r]: Span, word: string, size: number) {
  const { b } = e;
  const middle = (l + r) / 2;
  const half = (r - l) / 2 - 0.05;
  const meet = (SILL + 0.08 + HEAD) / 2 + 0.05;
  b.use(MAROON, 0x0c0c0c);
  strip(e, around(middle, half), [SILL + 0.1, meet], 0.016);

  e.face(
    Array.from({ length: 9 }, (_, i) => {
      const angle = (Math.PI * i) / 8;

      return [
        middle + Math.cos(angle) * half,
        meet + Math.sin(angle) * 0.62,
        0.016,
      ] as const;
    }),
    [0, 0, 1]
  );
  b.use(WHITE, 0x303030);
  e.letters("Clarries", [middle, meet + 0.2, 0.04], 0.2, {
    flat: true,
    depth: 0.01,
  });
  e.letters(word, [middle, SILL + 0.36, 0.04], size, {
    flat: true,
    weight: 0.22,
    depth: 0.01,
  });
}

/** The canopy over the shop's door, `out` m from the wall. */
function canopy(e: Elevation, [l, r]: Span) {
  const { b } = e;
  const out = 2.2;
  const [near, far] = [e.place(l, 0), e.place(l, out)];

  const rim: Place[] = [near, far, e.place(r, out), e.place(r, 0)];
  b.use(WHITE);
  sweep(b, rim, [
    [-0.1, 2.5],
    [0, 2.52],
    [0.06, 2.78],
    [0, 2.8],
  ]);
  b.use(TAR);
  sweep(b, rim, [
    [0.02, 2.79],
    [-0.02, 2.95],
  ]);
  b.polygon(
    [e.place((l + r) / 2, 1)[0], -20, e.place((l + r) / 2, 1)[1]],
    rim.map((p) => up(p, 2.95))
  );
  b.use(SOFFIT);
  b.polygon(
    [e.place((l + r) / 2, 1)[0], 40, e.place((l + r) / 2, 1)[1]],
    rim.map((p) => up(p, 2.52))
  );

  const row = out - 0.35;
  const posts = [l + 0.35, r - 0.35];

  for (const u of posts) {
    b.use(ROUGH);
    prop(e, [u, row], [DOWN, GROUND + 1.25], 0.2);
    b.use(ROUGH);
    e.face(
      [
        [u - 0.2, GROUND + 1.25, row - 0.2],
        [u + 0.2, GROUND + 1.25, row - 0.2],
        [u + 0.2, GROUND + 1.25, row + 0.2],
        [u - 0.2, GROUND + 1.25, row + 0.2],
      ],
      [0, 1, 0]
    );
    b.use(POST);
    prop(e, [u, row], [GROUND + 1.25, 2.52], 0.1);
    prop(e, [u, row], [2.3, 2.42], 0.14);
    prop(e, [u, row], [GROUND + 1.25, GROUND + 1.4], 0.13);
  }

  // The curved rails between the posts, and from each back to the wall.
  b.use(WHITE);

  const sides = [
    new Elevation(b, e.place(posts[0], row), e.place(posts[1], row)),
    new Elevation(b, e.place(posts[0], 0.1), e.place(posts[0], row)),
    new Elevation(b, e.place(posts[1], row), e.place(posts[1], 0.1)),
  ];

  for (const side of sides) {
    const wide = side.length;

    const line = Array.from({ length: 7 }, (_, i): Span => {
      const t = i / 6;

      return [wide * t, 1.98 + 0.14 * Math.sin(Math.PI * t)];
    });

    side.band(line, 0.06, 0.03, -0.03);
    const n = Math.round(wide / 0.32);

    for (let i = 1; i < n; i++) {
      const t = i / n;
      side.block(
        around(wide * t, 0.018),
        [2.02 + 0.14 * Math.sin(Math.PI * t), 2.52],
        0.018,
        -0.018,
        "upright"
      );
    }
  }

  const middle = (l + r) / 2;
  b.use(CREAM);
  e.block(around(middle, 1.2), [2.42, 2.88], out + 0.13, out + 0.05);
  b.use(MAROON);
  e.letters("CLARRIES", [middle, 2.63, out + 0.14], 0.17, {
    flat: true,
    depth: 0.01,
  });
  e.letters("CONFECTIONERY  NEWSAGENTS", [middle, 2.49, out + 0.14], 0.075, {
    flat: true,
    depth: 0.005,
    weight: 0.2,
  });
}

/** The old pillar box before the shop. */
function pillarBox(b: ModelBuilder, [x, z]: Place) {
  b.sides = 6;

  for (const [low, high, radius, paint] of [
    [GROUND - 0.3, GROUND + 0.32, 0.25, TAR],
    [GROUND + 0.32, GROUND + 1.36, 0.21, RED],
    [GROUND + 1.36, GROUND + 1.46, 0.27, RED],
  ]) {
    b.use(paint);
    b.cylinder([x, low, z], [x, high, z], radius);
  }

  b.loft([
    Array.from({ length: 6 }, (_, i): Vec => {
      const angle = (i * Math.PI) / 3;

      return [
        x + Math.cos(angle) * 0.26,
        GROUND + 1.46,
        z + Math.sin(angle) * 0.26,
      ];
    }),
    Array.from({ length: 6 }, (): Vec => [x, GROUND + 1.72, z]),
  ]);
  b.sides = 8;
}

export const clarrieGibbons: Civic = {
  id: "clarrie-gibbons",
  name: "Clarrie Gibbons Building",
  osm: 962876893,
  site: [1748844.9, 5428119.3, 2.1],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const panes = new Panes();
    const walls = wallsOf(b, outside(EAVE_LINE, -0.75, true), true);

    const [shop, ...others] = walls;
    const news: Span = [5.62, shop.length - 0.35];

    walling(
      shop,
      panes,
      [
        [[0.35, 1.55], 2],
        [[4.15, 5.35], 2],
        [news, 3],
      ],
      1,
      [[1.95, 3.8]]
    );

    // The door, open under its fanlight, and the lit shop behind it.
    glaze(shop, panes, [{ u: [1.95, 3.8], y: [GROUND, HEAD] }], {
      deep: 0.48,
      across: 3,
      lit: 1,
      glow: 0x88,
      seed: 9,
    });
    b.use(MAROON);
    shop.block([1.97, 2.03], [GROUND, 1.75], 0.35, -0.45, "all");
    b.use(CREAM);
    strip(shop, [1.95, 3.8], [1.75, 1.87], -0.38);
    b.use(MAROON);

    for (const u of [2.88, 3.72])
      strip(shop, around(u, 0.05), [GROUND, 1.75], -0.37);

    strip(shop, [2.88, 3.72], [GROUND, GROUND + 0.8], -0.37);

    for (const u of [0.1, 1.75, 3.98, shop.length - 0.12]) post(shop, u);

    advert(shop, news, "NEWSAGENT", 0.29);

    others.forEach((e, i) => {
      const { length } = e;
      const n = Math.max(1, Math.round(length / 2.8));

      // The museum's window is the first round the corner.
      walling(
        e,
        panes,
        Array.from({ length: n }, (_, k) => {
          const u: Span = [
            (length * k) / n + (k ? 0.16 : 0.24),
            (length * (k + 1)) / n - (k < n - 1 ? 0.16 : 0.24),
          ];

          return [u, Math.max(2, Math.round((u[1] - u[0]) / 0.7))] as const;
        }),
        20 + i * 5
      );

      for (let k = 0; k <= n; k++)
        post(e, k ? (k < n ? (length * k) / n : length - 0.1) : 0.1);

      if (!i) advert(e, [0.24, length - 0.24], "MUSEUM", 0.24);
    });

    b.use(WHITE);
    rod(shop, [5.48, GROUND, 0.12], [5.48, EAVES, 0.12], 0.045);

    eaves(b, walls);
    roof(b);
    canopy(shop, [0.8, 3.95]);
    pillarBox(b, shop.place(5.2, 2.6));

    return { solid: b.build(), glass: panes.build() };
  },
};

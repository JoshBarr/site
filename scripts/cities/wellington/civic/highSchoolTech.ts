import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { cleared, yard } from "./highSchoolParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The technology block of Wellington High School: workshops under a wide
// tiled roof with its corners cut off, split down the middle by a sunken strip
// of plant and skylights. Brick panels stand between pale piers, and a lower
// brick wing wraps the north end, with high windows over its roof.
//
// Set out off the council's textured model of 2022, from above and square to
// every side, with Ballofstring's photo of 2018 on Wikimedia Commons
// for the brick wing's corner.
//
// Guessed: the wing's windows behind its trees, the workshop doors under the
// two porches on the south, and the tall blue box beside them, which is made as
// a dust extractor. The painted end there is left plain.

const SITE = [1748687.3, 5426305.5, 37.9] as const;

const frame = yard(SITE);
const { at, block, deck, side } = frame;

/** Metres above the sea, as the city's own block has them. */
const up = (height: number) => height - SITE[2];

const BRICK = 0x5e5e5e;
const PALE = 0xa6a6a6;
const TILE = 0x565656;
const COURSE = 0x4c4c4c;
const WHITE = 0xb0b0b0;

const EAVES = up(42.3);
const RIDGE = up(44.75);

/** The big roof's corners, round from the south-west. */
const ROOF: Place[] = [
  [-3, 100.4],
  [-3, 118.3],
  [0.9, 120.6],
  [22.5, 120.6],
  [26.2, 118.7],
  [26.2, 100.3],
  [22.5, 98.5],
  [0.9, 98.5],
];

/** The walls under it. */
const WALLS: Place[] = [
  [-2.7, 100.65],
  [-2.7, 118.1],
  [1, 120.25],
  [22.4, 120.25],
  [25.9, 118.5],
  [25.9, 100.5],
  [22.4, 98.85],
  [1, 98.85],
  [-2.7, 100.65],
];

/** The brick wing's eaves, and the walls half a metre in. */
const WING: Place[] = [
  [20.2, 120.6],
  [20.2, 123],
  [21.9, 123.9],
  [25.9, 123.9],
  [28.4, 122.7],
  [28.4, 93],
  [26.25, 91.8],
  [23.1, 91.8],
  [20.5, 93],
  [20.5, 98.6],
];

const WING_WALLS: Place[] = [
  [20.7, 120.3],
  [20.7, 122.8],
  [22.1, 123.45],
  [25.7, 123.45],
  [27.95, 122.4],
  [27.95, 93.3],
  [26.05, 92.3],
  [23.3, 92.3],
  [20.95, 93.3],
  [20.95, 98.9],
];

const walls = (b: ModelBuilder, line: Place[]) =>
  line.slice(1).map((to, i) => side(b, line[i], to));

/** Lights side by side in white frames. */
function windows(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  every: number,
  seed: number
) {
  const { b } = wall;
  const n = Math.max(1, Math.round((r - l) / every));
  b.use(0xbababa);
  bar(wall, [l - 0.08, r + 0.08], [low - 0.08, high + 0.08], 0.05);

  for (let i = 0; i < n; i++) {
    const wide = (r - l + 0.08) / n;
    const chance = roll(seed * 23 + i);
    const night = chance < 0.26 ? Math.round(300 * (0.28 + chance)) : 9;
    const tone = [0x30, 0x35, 0x3c][Math.floor(roll(seed + i * 7) * 3)];
    b.use(tone * 0x010101, night * 0x010101);
    patch(wall, [l + i * wide, l + (i + 1) * wide - 0.08], [low, high], 0.065);
  }
}

/** Where the piers are down the long sides, metres north. */
const PIERS = [1.15, 5.1, 8.1, 10.6, 15.3, 18.2, 22.2];

function longSide(wall: Elevation, along: (u: number) => number, seed: number) {
  const { b, length } = wall;
  b.use(PALE);
  patch(wall, [0, length], [-4, EAVES], 0);
  b.use(BRICK);
  patch(wall, [0, length], [-4, up(39.15)], 0.02);
  b.use(0x8e8e8e);
  bar(wall, [0, length], [EAVES - 0.28, EAVES - 0.02], 0.25);

  for (const [i, u] of PIERS.entries()) {
    b.use(PALE);
    wall.block(
      around(along(u), 0.2),
      [up(39.15), EAVES - 0.25],
      0.18,
      0,
      "upright"
    );

    if (!i) continue;
    const [p, q] = [along(PIERS[i - 1]), along(u)].sort((m, n) => m - n);
    const span: Span = [p + 0.2, q - 0.2];

    if (i === 2) {
      // A door here, with its steps, and lights over it.
      windows(wall, span, [up(41), up(41.8)], 0.9, seed + 3);
      b.use(0x4e4e4e);
      patch(wall, around((p + q) / 2, 0.9), [up(38.4), up(40.6)], 0.04);
      b.use(0x909090);
      steps(wall, around((p + q) / 2, 1.3), up(38.4), 3);
      continue;
    }

    b.use(BRICK);
    patch(wall, span, [up(40), up(41.72)], 0.03);
    b.use(0x545454);

    for (let y = up(40.3); y < up(41.7); y += 0.34)
      patch(wall, span, [y, y + 0.025], 0.04);

    windows(wall, span, [up(41.78), up(41.98)], 1.4, seed + i);
  }
}

/** Steps up to a sill, each a little further out. */
function steps(wall: Elevation, [l, r]: Span, sill: number, count: number) {
  for (let i = 0; i < count; i++)
    wall.block([l, r], [-4, sill - i * 0.18], 0.9 + i * 0.32, 0);
}

function roofs(b: ModelBuilder) {
  const inside = at(11, 109.5, -30);
  const low = ([u, v]: Place) => at(u, v, EAVES);
  const top = (u: number, v: number) => at(u, v, RIDGE);
  const [sw, se, es, en, ne, nw, wn, ws] = ROOF.map(low);

  b.use(TILE);

  // The two halves, each up to its own ridge.
  b.quad(inside, ws, wn, top(22.5, 107), top(12, 107));
  b.triangle(inside, ws, top(12, 107), top(0.9, 107.7));
  b.quad(inside, es, en, top(22.5, 112.3), top(12, 112.3));
  b.triangle(inside, es, top(12, 112.3), top(0.9, 111.3));
  b.triangle(inside, ws, sw, top(0.9, 107.7));
  b.triangle(inside, sw, at(-3, 108, EAVES), top(0.9, 107.7));
  b.triangle(inside, es, se, top(0.9, 111.3));
  b.triangle(inside, se, at(-3, 111, EAVES), top(0.9, 111.3));
  b.quad(inside, nw, ne, top(22.5, 112.3), top(22.5, 107));
  b.triangle(inside, wn, nw, top(22.5, 107));
  b.triangle(inside, en, ne, top(22.5, 112.3));

  // Some of the courses of tiles.
  b.use(COURSE);

  for (const [eave, ridge] of [
    [98.5, 107],
    [120.6, 112.3],
  ])
    for (let t = 0.12; t < 1; t += 0.125) {
      const v = eave + (ridge - eave) * t;
      const y = EAVES + (RIDGE - EAVES) * t + 0.03;
      const w = v + (ridge > eave ? 0.07 : -0.07);

      b.quad(
        inside,
        at(1 + t * 9, v, y),
        at(22.5, v, y),
        at(22.5, w, y + 0.02),
        at(1 + t * 9, w, y + 0.02)
      );
    }

  for (let t = 0.2; t < 1; t += 0.2) {
    const u = 26.2 - 3.7 * t;
    const y = EAVES + (RIDGE - EAVES) * t + 0.03;
    b.quad(
      inside,
      at(u, 100.3 + 6.7 * t, y),
      at(u, 118.7 - 6.4 * t, y),
      at(u - 0.07, 118.7 - 6.4 * t, y + 0.04),
      at(u - 0.07, 100.3 + 6.7 * t, y + 0.04)
    );
  }

  // Its eaves from below, and the gutter round them.
  b.use(0x8a8a8a);
  sheet(
    b,
    ROOF.map(([u, v]) => at(u, v, EAVES - 0.2)),
    false
  );

  for (const wall of walls(b, [...ROOF, ROOF[0]]))
    patch(wall, [0, wall.length], [EAVES - 0.2, EAVES + 0.02], 0);

  middle(b);
}

/** The strip down the middle: a wide well, then a narrow roof to the south. */
function middle(b: ModelBuilder) {
  const [well, strip] = [up(43.4), up(42.95)];

  b.use(0xa2a2a2);
  deck(b, [12, 22.4], [106.9, 112.4], well);
  deck(b, [-9, 12], [107.7, 111.3], strip);
  b.use(WHITE);

  for (const [from, to, foot] of [
    [[12, 107], [22.5, 107], well],
    [[22.5, 107], [22.5, 112.3], well],
    [[22.5, 112.3], [12, 112.3], well],
    [[12, 112.3], [12, 111.3], well],
    [[12, 107.7], [12, 107], well],
    [[0.9, 107.7], [12, 107.7], strip],
    [[12, 111.3], [0.9, 111.3], strip],
  ] satisfies [Place, Place, number][]) {
    const wall = side(b, from, to);
    patch(wall, [0, wall.length], [foot, RIDGE + 0.06], 0);
  }

  for (const [from, to] of [
    [
      [-3, 108],
      [0.9, 107.7],
    ],
    [
      [0.9, 111.3],
      [-3, 111],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, from, to);
    const rising = from[0] < 0;
    wall.face(
      [
        [0, strip, 0],
        [wall.length, strip, 0],
        [rising ? wall.length : 0, RIDGE + 0.06, 0],
      ],
      [0, 0, 1]
    );
  }

  // The end that comes out between the porches, under a low pitched roof.
  const [south, north] = [-9, -2.8];
  const inside = at(-6, 109.5, -20);
  const front = side(b, [south, 106.3], [south, 112.5]);
  const [edge, crown] = [up(40.85), up(42.6)];
  b.use(BRICK);
  front.face(
    [
      [0, -2, 0],
      [6.2, -2, 0],
      [6.2, edge, 0],
      [4.5, crown, 0],
      [1.7, crown, 0],
      [0, edge, 0],
    ],
    [0, 0, 1]
  );

  for (const line of [
    [
      [-6.7, 106.3],
      [south, 106.3],
    ],
    [
      [south, 112.5],
      [-6.7, 112.5],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, ...line);
    b.use(0x484848);
    patch(wall, [0, wall.length], [-2, edge], -0.05);
    b.use(WHITE);

    // Its sides are open, with raking posts.
    for (const [foot, head] of [
      [0.3, 0.75],
      [1.9, 1.35],
    ])
      wall.face(
        [
          [foot, -2, 0],
          [foot + 0.13, -2, 0],
          [head + 0.13, edge, 0],
          [head, edge, 0],
        ],
        [0, 0, 1]
      );
  }

  extractor(b);

  b.use(0x6e6e6e);
  patch(front, [2, 4.2], [0.1, up(41.9)], 0.03);
  b.use(TILE);

  for (const [v, w] of [
    [106.1, 108],
    [112.7, 110.8],
  ])
    b.quad(
      inside,
      at(south - 0.2, v, edge - 0.1),
      at(-6.6, v, edge - 0.1),
      at(-6.6, w, crown),
      at(south - 0.2, w, crown)
    );

  b.use(WHITE);

  for (const line of [
    [
      [north, 107.7],
      [south - 0.2, 107.7],
    ],
    [
      [south - 0.2, 107.7],
      [south - 0.2, 111.3],
    ],
    [
      [south - 0.2, 111.3],
      [north, 111.3],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, ...line);
    patch(wall, [0, wall.length], [strip - 0.4, strip + 0.06], 0);
  }

  // Two round vents, and the skylights.
  for (const u of [1.2, -0.6]) {
    b.use(0x727272);
    b.cylinder(at(u, 109.3, strip), at(u, 109.3, strip + 0.5), 0.3);
    b.use(0x808080);
    b.cylinder(at(u, 109.3, strip + 0.5), at(u, 109.3, strip + 0.78), 0.68);
  }

  for (const [u, v, wide] of [
    [19.5, 107.9, 0.5],
    [19.5, 111.3, 0.5],
    [14.4, 109.4, 0.8],
    [20.9, 109.4, 0.8],
  ]) {
    b.use(0xb2b2b2);
    block(b, around(u, wide), around(v, wide), [well, well + 0.3]);
    b.use(0x4a4a4a, 0x181818);
    deck(b, around(u, wide - 0.14), around(v, wide - 0.14), well + 0.32);
  }
}

/** The workshops' dust extractor, a tall steel box on legs over its bin. */
function extractor(b: ModelBuilder) {
  const [south, north, west, east] = [-11.5, -10.3, 107.8, 109.7];
  const top = up(42.6);
  b.use(0x686868);
  block(b, [south, north], [west, east], [up(40.4), top]);
  b.use(0x5c5c5c);
  block(
    b,
    [south - 0.05, north + 0.05],
    [west - 0.05, east + 0.05],
    [top, top + 0.1]
  );
  block(
    b,
    [south + 0.25, north - 0.25],
    [west + 0.4, east - 0.4],
    [up(39.7), up(40.4)]
  );
  block(
    b,
    [south + 0.1, north - 0.1],
    [west + 0.15, east - 0.15],
    [-0.5, up(39.3)]
  );

  for (const u of [south + 0.06, north - 0.06])
    for (const v of [west + 0.06, east - 0.06])
      block(b, around(u, 0.05), around(v, 0.05), [-1, up(40.4)]);
}

function porches(b: ModelBuilder) {
  for (const [w, e] of [
    [100.5, 107.7],
    [111.1, 118.2],
  ]) {
    const roof = up(41.65);
    b.use(WHITE);
    block(b, [-6.7, -2.7], [w, e], [roof - 0.28, roof]);
    b.use(PALE);

    for (const v of [w + 0.15, (w + e) / 2, e - 0.15])
      block(b, [-6.6, -6.4], around(v, 0.1), [-1, roof - 0.28]);

    // Wide workshop doors behind, half of them glass.
    const wall = side(b, [-2.7, w], [-2.7, e]);
    b.use(0x4c4c4c);
    patch(wall, [0.5, e - w - 0.5], [0, 2.9], 0.02);
    windows(wall, [0.7, e - w - 0.7], [1.2, 2.7], 1.15, Math.round(w));
  }
}

function wing(b: ModelBuilder) {
  const inside = at(24, 108, -30);
  const [eaves, head] = [up(39.35), up(40.65)];
  const low = (i: number) => at(...WING[i], eaves);
  const top = (u: number, v: number) => at(u, v, head);
  const [ws, wn] = [top(22.4, 94.9), top(26.1, 94.9)];
  const [es, en] = [top(22.4, 120.7), top(26.1, 120.7)];

  b.use(TILE);
  b.quad(inside, low(4), low(5), wn, en);
  b.triangle(inside, low(5), low(6), wn);
  b.quad(inside, low(6), low(7), ws, wn);
  b.triangle(inside, low(7), low(8), ws);
  b.quad(inside, low(8), low(9), top(22.4, 98.6), ws);
  b.triangle(inside, low(3), low(4), en);
  b.quad(inside, low(2), low(3), en, es);
  b.quad(inside, low(1), low(2), es, at(20.2, 120.6, head - 0.6));
  b.triangle(inside, low(0), low(1), at(20.2, 120.6, head - 0.6));
  b.use(COURSE);

  for (const t of [0.25, 0.5, 0.75]) {
    const [u, y] = [28.4 - 2.3 * t, eaves + 1.3 * t + 0.03];
    b.quad(
      inside,
      at(u, 93 + 1.9 * t, y),
      at(u, 122.7 - 2 * t, y),
      at(u - 0.07, 122.7 - 2 * t, y + 0.04),
      at(u - 0.07, 93 + 1.9 * t, y + 0.04)
    );
  }

  // Pale flat roofs behind, against the big roof's cut corners.
  b.use(0xa2a2a2);
  deck(b, [22.3, 26.2], [94.8, 100.8], head + 0.02);
  deck(b, [22.3, 26.2], [118.2, 120.75], head + 0.02);

  // Glass in the slope, over the passage behind.
  for (let i = 0; i < 6; i++) {
    const v = 107.2 + i * 0.85;
    b.use(i % 2 ? 0x484848 : 0x525252, 0x141414);
    b.quad(
      inside,
      at(28, v, eaves + 0.27),
      at(28, v + 0.75, eaves + 0.27),
      at(26.3, v + 0.75, head - 0.06),
      at(26.3, v, head - 0.06)
    );
  }

  b.use(0x9a9a9a);

  for (const wall of walls(b, WING))
    bar(wall, [0, wall.length], [eaves - 0.18, eaves + 0.01], 0.02, -0.5);

  walls(b, WING_WALLS).forEach((wall, i) => {
    const { length } = wall;
    b.use(BRICK);
    patch(wall, [0, length], [-4, eaves], 0);
    b.use(0x545454);

    for (let y = -1.8; y < eaves; y += 0.34)
      patch(wall, [0, length], [y, y + 0.02], 0.01);

    if (length < 2) return;
    const n = Math.max(1, Math.floor(length / 3.3));

    for (let k = 0; k < n; k++)
      windows(
        wall,
        around((length * (k + 0.5)) / n, 0.85),
        [up(37.6), up(38.95)],
        0.6,
        i * 9 + k
      );
  });
}

/** White beams on posts, in the corners by the wing. */
function pergola(b: ModelBuilder, [south, north]: Span, [west, east]: Span) {
  const y = up(39.2);
  b.use(0xb2b2b2);

  for (let u = south; u < north + 0.1; u += (north - south) / 6)
    block(b, around(u, 0.05), [west, east], [y, y + 0.14]);

  for (let v = west; v < east + 0.1; v += (east - west) / 3)
    block(b, [south, north], around(v, 0.05), [y - 0.16, y]);

  for (const u of [south, north])
    for (const v of [west, east])
      block(b, around(u, 0.07), around(v, 0.07), [-3, y - 0.16]);
}

/** The clear canopy at the other corner, on posts. */
function canopy(b: ModelBuilder) {
  const y = up(39.2);

  const edge: Place[] = [
    [16.6, 120.7],
    [16.8, 125.9],
    [21.4, 128],
    [22.7, 125.2],
    [21.8, 124],
    [20.1, 123.1],
    [20.1, 120.7],
  ];

  const inside = at(19, 123, -20);
  b.use(0xa8a8a8);
  b.polygon(
    inside,
    [...edge.slice(4), ...edge.slice(0, 4)].map(([u, v]) => at(u, v, y))
  );
  b.use(0x929292);
  sheet(
    b,
    [...edge.slice(4), ...edge.slice(0, 4)].map(([u, v]) => at(u, v, y - 0.06)),
    false
  );
  b.use(0xb2b2b2);

  for (const wall of walls(b, edge.slice(0, 4)))
    bar(wall, [0, wall.length], [y - 0.2, y + 0.03], 0.03, -0.05);

  for (const [u, v] of edge.slice(1, 4))
    block(b, around(u, 0.06), around(v - 0.12, 0.06), [-3, y - 0.05]);
}

function build(b: ModelBuilder) {
  roofs(b);
  porches(b);
  wing(b);
  pergola(b, [17.2, 20.3], [93, 98.2]);
  canopy(b);

  const [south, southEast, east, northEast, north, northWest, west, southWest] =
    walls(b, WALLS);

  longSide(east, (u) => u - 1, 11);
  longSide(west, (u) => 22.4 - u, 37);
  b.use(PALE);

  for (const wall of [south, southEast, southWest]) {
    b.use(PALE);
    patch(wall, [0, wall.length], [-2, EAVES], 0);
    b.use(BRICK);
    patch(wall, [0.3, wall.length - 0.3], [-2, up(41.7)], 0.02);
  }

  // High windows look out over the wing's roof.
  for (const wall of [north, northEast, northWest]) {
    b.use(WHITE);
    patch(wall, [0, wall.length], [up(40.3), EAVES], 0);
  }

  windows(northEast, [0.6, 3.3], [up(41), up(42)], 0.55, 71);
  windows(northWest, [0.6, 3.1], [up(41), up(42)], 0.55, 72);

  for (const [i, [l, r]] of [
    [0.5, 4.5],
    [6, 8.4],
    [9.5, 10.5],
    [11.4, 13.8],
    [14.7, 17.6],
  ].entries())
    windows(north, [l, r], [up(41), up(42)], 0.62, 74 + i);
}

export const highSchoolTech: Civic = {
  id: "high-school-tech",
  name: "Wellington High School, Technology Block",
  osm: 221801403,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [cleared(frame, [-12.2, 29], [91, 128.6])],
  create: () => {
    const b = new ModelBuilder();
    build(b);

    return { solid: b.build() };
  },
};

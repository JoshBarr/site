import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Span } from "./elevation";
import { cleared, yard } from "./highSchoolParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The marae of Wellington High School, in two white buildings side by side: a
// long low room under a pitched roof with clear strips in it, and a taller one
// of two floors whose roof falls away to the east. One verandah runs along the
// front of both, and a small dark-roofed room and a porch stand at the east end.
//
// Set out off the council's textured model of 2022, from above and square to
// every side, with Ballofstring's photo of 2018 on Wikimedia Commons
// for the white wall to the north. Only the shapes are here: any carving,
// painting or pattern is left to the place itself, and painted walls are plain.
//
// Guessed: the doors and glass under the verandah, the north side behind its
// trees, and the walls of the small room at the east end.

const SITE = [1748674.3, 5426341.2, 36.4] as const;

const frame = yard(SITE);
const { at, block, side } = frame;

/** Metres above the sea, as the city's own block has them. */
const up = (height: number) => height - SITE[2];

const WHITE = 0xaeaeae;
const JOINT = 0x9c9c9c;
const PAINTED = 0x5c5c5c;
const METAL = 0x949494;
const RIB = 0x868686;
const DARK = 0x565656;
const FOOT = -2;

const [SOUTH, NORTH] = [33.5, 47.5];

/** Windows in pale frames. */
function windows(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  panes: number,
  seed: number
) {
  const { b } = wall;
  const wide = (r - l + 0.07) / panes;
  b.use(0xbababa);
  bar(wall, [l - 0.08, r + 0.08], [low - 0.08, high + 0.08], 0.05);

  for (let i = 0; i < panes; i++) {
    const chance = roll(seed * 19 + i);
    const night = chance < 0.32 ? Math.round(300 * (0.28 + chance)) : 9;
    b.use(0x343434, night * 0x010101);
    patch(wall, [l + i * wide, l + (i + 1) * wide - 0.07], [low, high], 0.065);
  }
}

/** Upright joints between a wall's sheets, up to a sloped top. */
function joints(wall: Elevation, low: number, top: (u: number) => number) {
  wall.b.use(JOINT);

  for (let u = 1.2; u < wall.length - 0.3; u += 1.2)
    patch(wall, around(u, 0.02), [low, top(u)], 0.012);
}

/** The long low room to the west. */
function room(b: ModelBuilder) {
  const [west, ridge, east] = [67.4, 72.55, 77.8];
  const [low, high] = [up(40.4), up(43.1)];
  const inside = at(40, ridge, -20);

  const height = (v: number) =>
    v < ridge
      ? low + ((high - low) * (v - west)) / (ridge - west)
      : low + ((high - low) * (east - v)) / (east - ridge);

  for (const [u, facing] of [
    [SOUTH, 1],
    [NORTH, -1],
  ]) {
    const wall =
      facing > 0
        ? side(b, [u, west], [u, east])
        : side(b, [u, east], [u, west]);

    const on = (s: number) => height(facing > 0 ? west + s : east - s);

    b.use(WHITE);
    wall.face(
      [
        [0, FOOT, 0],
        [wall.length, FOOT, 0],
        [wall.length, low, 0],
        [facing > 0 ? ridge - west : east - ridge, high, 0],
        [0, low, 0],
      ],
      [0, 0, 1]
    );
    joints(wall, FOOT, on);

    // The boards along the edge of its roof.
    b.use(0xb8b8b8);

    for (const [p, q] of [
      [west - 0.2, ridge],
      [ridge, east + 0.1],
    ]) {
      const [s, t] = facing > 0 ? [p - west, q - west] : [east - p, east - q];
      wall.face(
        [
          [s, height(p) - 0.22, 0.25],
          [t, height(q) - 0.22, 0.25],
          [t, height(q) + 0.04, 0.25],
          [s, height(p) + 0.04, 0.25],
        ],
        [0, 0, 1]
      );
    }
  }

  const [s, n] = [SOUTH - 0.25, NORTH + 0.25];

  const slope = ([from, to]: Span, [p, q]: Span, lift = 0) =>
    b.quad(
      inside,
      at(from, p, height(p) + lift),
      at(to, p, height(p) + lift),
      at(to, q, height(q) + lift),
      at(from, q, height(q) + lift)
    );

  b.use(METAL);
  slope([s, n], [west - 0.25, ridge]);
  b.use(0xa0a0a0);
  slope([s, n], [ridge, east + 0.1]);
  b.use(RIB);

  for (let u = s + 0.8; u < n; u += 0.8) {
    slope(around(u, 0.02), [west - 0.25, ridge], 0.03);
    slope(around(u, 0.02), [ridge, east + 0.1], 0.03);
  }

  slope([s, n], [ridge - 0.15, ridge], 0.05);
  slope([s, n], [ridge, ridge + 0.15], 0.05);

  // Clear sheets in the west slope, which glow a little at night.
  b.use(0xacacac, 0x1c1c1c);

  for (const u of [36.2, 37.1, 38, 38.9, 39.8, 40.7, 41.6, 45.4, 46.6])
    slope(around(u, 0.2), [west + 0.2, ridge - 0.35], 0.045);

  const wall = side(b, [NORTH, west], [SOUTH, west]);
  b.use(PAINTED);
  patch(wall, [0, wall.length], [FOOT, low], 0);
  b.use(0x545454);

  for (let y = 0.4; y < low; y += 0.4)
    patch(wall, [0, wall.length], [y, y + 0.02], 0.01);

  b.use(0xb0b0b0);
  bar(wall, [-0.2, wall.length + 0.2], [low - 0.16, low], 0.24, 0);
  windows(wall, around(NORTH - 39.7, 0.55), [up(39.15), up(40)], 2, 5);
  windows(wall, around(NORTH - 36.05, 0.55), [up(39.15), up(40)], 2, 6);
  windows(wall, around(3.4, 0.55), [up(39.15), up(40)], 2, 7);
}

/** Its top where the roof's highest, and how it falls to the east. */
const TALL = { west: 78.3, crest: 80.2, bend: 89.6, east: 95.1 };
const fall = (v: number) => up(44.4) - ((v - TALL.crest) * 1.4) / 14.9;

/** The two-floored one beside it. */
function tall(b: ModelBuilder) {
  const { west, crest, bend, east } = TALL;
  const inside = at(40, 86, -20);
  const low = up(40.2);
  /** North of here only the wider part goes on. */
  const step = 40;

  const front = side(b, [SOUTH, west], [SOUTH, east]);
  const back = side(b, [NORTH, bend], [NORTH, west]);
  const inner = side(b, [step, east], [step, bend]);
  const right = side(b, [SOUTH, east], [step, east]);
  const recess = side(b, [step, bend], [NORTH, bend]);

  b.use(WHITE);
  front.face(
    [
      [0, FOOT, 0],
      [front.length, FOOT, 0],
      [front.length, fall(east), 0],
      [crest - west, fall(crest), 0],
      [0, low, 0],
    ],
    [0, 0, 1]
  );
  back.face(
    [
      [0, FOOT, 0],
      [back.length, FOOT, 0],
      [back.length, low, 0],
      [bend - crest, fall(crest), 0],
      [0, fall(bend), 0],
    ],
    [0, 0, 1]
  );
  inner.face(
    [
      [0, FOOT, 0],
      [inner.length, FOOT, 0],
      [inner.length, fall(bend), 0],
      [0, fall(east), 0],
    ],
    [0, 0, 1]
  );
  patch(right, [0, right.length], [up(40), fall(east)], 0);
  patch(recess, [0, recess.length], [FOOT, fall(bend)], 0);
  joints(front, up(39.8), (u) => (u < 2 ? low : fall(west + u)));
  joints(back, FOOT, (u) => (u > 9 ? low : fall(bend - u)));
  joints(right, up(40), () => fall(east));
  joints(recess, FOOT, () => fall(bend));

  // A painted strip up the north side, by the steep end of its roof.
  b.use(PAINTED);
  back.face(
    [
      [7.6, FOOT, 0.02],
      [9.35, FOOT, 0.02],
      [9.35, fall(crest) - 0.1, 0.02],
      [7.6, fall(crest) - 0.2, 0.02],
    ],
    [0, 0, 1]
  );

  const y = [up(42), up(42.85)] as const;
  windows(front, [2.1, 2.7], [...y], 1, 11);
  windows(front, [5.6, 9.2], [...y], 4, 12);
  windows(front, [12.3, 15.2], [...y], 3, 13);
  windows(back, [3.6, 5.8], [up(41.3), up(42.4)], 2, 14);
  windows(right, [1.9, 4.8], [up(41.5), up(42.7)], 3, 15);
  windows(recess, [2.3, 5.1], [up(41.6), up(42.7)], 2, 16);
  windows(inner, [1.4, 3.6], [up(41.3), up(42.3)], 2, 17);

  // Its roof: nearly flat to the east, and steep and dark to the west.
  const slope = ([from, to]: Span, [p, q]: Span, [m, n]: Span, lift = 0) =>
    b.quad(
      inside,
      at(from, p, m + lift),
      at(to, p, m + lift),
      at(to, q, n + lift),
      at(from, q, n + lift)
    );

  const [s, n] = [SOUTH - 0.2, NORTH + 0.2];
  const over = (v: number) => fall(v) + 0.05;
  b.use(0x6c6c6c);
  slope([s, n], [west - 0.05, crest], [low, over(crest)]);
  b.use(0x9e9e9e);
  slope([s, n], [crest, bend + 0.2], [over(crest), over(bend + 0.2)]);
  slope(
    [s, step + 0.2],
    [bend + 0.2, east + 0.2],
    [over(bend + 0.2), over(east + 0.2)]
  );
  b.use(RIB);

  for (let u = s + 0.8; u < n; u += 0.8) {
    const end = u < step ? east + 0.2 : bend + 0.2;
    slope(around(u, 0.02), [crest, end], [over(crest), over(end)], 0.03);
  }

  // The edge of the roof, all round.
  b.use(0xb8b8b8);

  for (const [wall, line] of [
    [
      front,
      [
        [crest - west, over(crest)],
        [front.length + 0.2, over(east + 0.2)],
      ],
    ],
    [
      back,
      [
        [-0.2, over(bend + 0.2)],
        [bend - crest, over(crest)],
      ],
    ],
  ] satisfies [Elevation, [Span, Span]][])
    wall.face(
      [
        [line[0][0], line[0][1] - 0.25, 0.2],
        [line[1][0], line[1][1] - 0.25, 0.2],
        [line[1][0], line[1][1], 0.2],
        [line[0][0], line[0][1], 0.2],
      ],
      [0, 0, 1]
    );

  bar(
    right,
    [-0.2, right.length + 0.2],
    [over(east) - 0.27, over(east) - 0.02],
    0.2
  );
  bar(
    recess,
    [0.2, recess.length + 0.2],
    [over(bend) - 0.27, over(bend) - 0.02],
    0.2
  );
}

/** The verandah along the front of both. */
function verandah(b: ModelBuilder) {
  const inside = at(33, 80, -20);
  const [west, turn, east] = [70.8, 89.6, 93.4];
  const [out, near] = [up(39.6), up(39.85)];

  const edge: Place[] = [
    [30, west],
    [30, turn],
    [31.6, 91.2],
    [31.6, east],
  ];

  const roof: Place[] = [...edge, [SOUTH, east], [SOUTH, west]];
  const y = (u: number) => out + ((near - out) * (u - 30)) / (SOUTH - 30);
  b.use(0xaeaeae);
  b.polygon(
    inside,
    roof.map(([u, v]) => at(u, v, y(u)))
  );
  b.use(0x8e8e8e);
  sheet(
    b,
    roof.map(([u, v]) => at(u, v, y(u) - 0.2)),
    false
  );
  b.use(0xb8b8b8);

  for (const [i, from] of [[SOUTH, west] satisfies Place, ...edge].entries()) {
    const wall = side(b, from, i < 4 ? edge[i] : [SOUTH, east]);
    patch(wall, [0, wall.length], [out - 0.22, out + 0.03], 0);
  }

  // White posts, with a rail between most of them.
  for (let i = 0; i <= 8; i++) {
    const v = west + 0.1 + ((turn - west - 0.2) * i) / 8;
    block(b, [30.05, 30.17], around(v, 0.06), [FOOT, out - 0.2]);
  }

  block(b, [31.65, 31.77], [east - 0.12, east], [FOOT, out - 0.2]);
  block(b, [30.08, 30.14], [73.2, 87.2], [1, 1.08]);
  block(b, [30.08, 30.14], [73.2, 87.2], [0.45, 0.5]);

  // The floor under it, and the glass and doors behind.
  b.use(0x747474);
  block(b, [30.2, SOUTH], [west, turn], [FOOT, 0.32]);

  const wall = side(b, [SOUTH, 67.4], [SOUTH, 95.1]);
  windows(wall, [4.2, 6.6], [0.4, 2.7], 3, 21);
  windows(wall, [7.4, 9.8], [1.1, 2.7], 3, 22);
  windows(wall, [12.2, 16.6], [0.4, 2.7], 5, 23);
  windows(wall, [18.2, 21.6], [1.1, 2.7], 4, 24);
  windows(wall, [22.8, 24.6], [0.4, 2.7], 2, 25);
}

/** The small room at the east end, and the porch with its stair. */
function eastEnd(b: ModelBuilder) {
  const [west, east] = [89.65, 98.9];
  const [south, north] = [40.1, 47.4];
  const [low, high] = [up(40.6), up(41.05)];
  const inside = at(44, 94, -20);

  for (const line of [
    [
      [south, east],
      [north, east],
    ],
    [
      [north, east],
      [north, west],
    ],
    [
      [south, 95.1],
      [south, east],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, ...line);
    b.use(WHITE);
    patch(wall, [0, wall.length], [FOOT, low], 0);
    joints(wall, FOOT, () => low);
  }

  const end = side(b, [south, east], [north, east]);
  b.use(WHITE);
  end.face(
    [
      [0, low, 0],
      [end.length, low, 0],
      [end.length / 2, high, 0],
    ],
    [0, 0, 1]
  );
  windows(end, [1.2, 3], [1.3, 2.5], 2, 31);
  windows(end, [4.4, 6.2], [1.3, 2.5], 2, 32);
  windows(side(b, [north, east], [north, west]), [3, 5.6], [1.3, 2.5], 3, 33);

  b.use(DARK);

  for (const [p, q] of [
    [south - 0.1, 43.75],
    [north + 0.25, 43.75],
  ])
    b.quad(
      inside,
      at(p, west, low),
      at(p, east + 0.2, low),
      at(q, east + 0.2, high),
      at(q, west, high)
    );

  // A flat white roof on posts over the stair up to the second floor.
  const roof = up(40.4);
  b.use(0xb0b0b0);
  block(b, [34, 40.05], [95.15, 99], [roof - 0.22, roof]);
  b.use(0xb8b8b8);

  for (const u of [34.12, 37.2])
    block(b, around(u, 0.08), [98.75, 98.91], [FOOT, roof - 0.22]);

  const wall = side(b, [SOUTH, 95.1], [40, 95.1]);
  b.use(0x9a9a9a);
  patch(wall, [0, wall.length], [FOOT, up(40)], -0.02);
  b.use(0x484848);
  patch(wall, [2.3, 3.4], [1.35, 3.45], 0.02);
  windows(wall, [4.2, 6], [1.9, 3.2], 2, 34);

  for (let i = 0; i < 7; i++) {
    b.use(0x7c7c7c);
    const v = 95.9 + i * 0.29;
    block(b, [35.6, 37.1], [v, v + 0.29], [FOOT, 1.35 - i * 0.18]);
  }

  b.use(0x7c7c7c);
  block(b, [35.6, 37.1], [95.1, 95.9], [FOOT, 1.35]);
  b.use(0x8a8a8a);

  for (const u of [35.6, 37.05]) {
    b.slab(
      [
        at(u, 95.9, 2.3),
        at(u, 97.95, 1.05),
        at(u, 97.95, 1.13),
        at(u, 95.9, 2.38),
      ],
      [0.05, 0, 0]
    );
    block(b, [u, u + 0.06], [97.9, 97.96], [FOOT, 1.13]);
    block(b, [u, u + 0.06], [95.87, 95.93], [1.35, 2.38]);
  }
}

export const highSchoolMarae: Civic = {
  id: "high-school-marae",
  name: "Wellington High School Marae",
  osm: 221801409,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [cleared(frame, [29.4, 48.6], [66.6, 100.4])],
  create: () => {
    const b = new ModelBuilder();
    room(b);
    b.use(0x6c6c6c);
    block(b, [SOUTH + 0.05, NORTH - 0.05], [77.7, 78.4], [FOOT, up(40.1)]);
    tall(b);
    verandah(b);
    eastEnd(b);

    return { solid: b.build() };
  },
};

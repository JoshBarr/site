import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Span } from "./elevation";
import {
  cleared,
  concreteBlock,
  CONCRETE,
  drum,
  linkway,
  oblong,
  PANEL,
  ROOF,
  yard,
} from "./highSchoolParts";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The science block of Wellington High School, the main block's smaller twin:
// four storeys, two bays a side. With it go the lift tower between the two,
// and the covered link up on the edge of the hill that joins all three.
//
// Set out off the council's textured model of 2022. The south side's off
// Ballofstring's photo of 2017 on Wikimedia Commons, taken from the hill.
//
// The link has two more open walks under it, down the bank. The land's drawn
// from heights 4 m apart, which smooths the bank over them, so only what
// stands clear of it is here. Guessed: the link's windows, which trees hide,
// and the little shelter at its bend on the hill.

const SITE = [1748573.9, 5426298, 28.7] as const;

const frame = yard(SITE);
const { at, block, deck, level, side } = frame;

/** The link's top floor, and its roof. */
const FLOOR = 38.5;
const COVER = 41.05;

const heights = ([low, high]: Span): Span => [level(low), level(high)];

function build(b: ModelBuilder) {
  concreteBlock(b, frame, {
    middle: [-43.25, 10.2],
    half: 9.5,
    eaves: 43.1,
    foot: 28,
    recess: 0.9,
    columns: [-8.25, 0, 8.25],
    storeys: [
      [39.8, 42.7],
      [36.55, 38.85],
      [33.35, 35.75],
      [28.9, 32.5],
    ],
    beams: [
      [35.7, 36.6],
      [32.45, 33.4],
    ],
    finned: true,
    fascia: 41.8,
    base: 29.2,
    heads: 38.82,
    lantern: { half: 3.7, low: 46.5, high: 48.85, tip: 50.3 },
    seed: 2100,
  });

  drum(b, frame, {
    from: [-34.7, 7.35],
    way: [1, 0],
    long: 7,
    wide: 3.2,
    tops: [44.4, 40.4],
    foot: 26.6,
  });
  drum(b, frame, {
    from: [-44.75, 23.95],
    way: [1, 0],
    long: 5,
    wide: 3.2,
    tops: [43.3, 40.5],
    foot: 27.6,
  });
  drum(b, frame, {
    from: [-47.3, 22.35],
    way: [-1, 0],
    long: 5,
    wide: 3.2,
    tops: [43.3, 40.5],
    foot: 27.6,
  });

  landings(b);
  liftTower(b);
  link(b);
  shelter(b);
}

/** The floors between the two east drums. */
function landings(b: ModelBuilder) {
  const u: Span = [-47.35, -44.7];
  b.use(CONCRETE);
  const wall = side(b, [u[0], 25.7], [u[1], 25.7]);

  for (const floor of [32.9, 36.1]) {
    block(b, u, [19, 25.7], heights([floor - 0.35, floor]));
    bar(wall, [0, wall.length], heights([floor, floor + 1]), 0, -0.16);
  }

  block(b, u, [19, 25.8], heights([40.45, 40.85]));
}

/** Lifts and toilets: a plain shaft under a deep concrete skirt and a roof. */
function liftTower(b: ModelBuilder) {
  const foot = level(25.7) - 1;

  // Its windows, one over the other: the middle of the row, and half its width.
  const rows: Span[] = [
    [5.2, 0.95],
    [4.1, 0.6],
    [5, 0.95],
    [3.8, 0.6],
  ];

  oblong([-26.7, -18.5], [14.6, 25.35]).forEach((line, k) => {
    const wall = side(b, ...line);
    const { length } = wall;
    const [middle, half] = rows[k];

    b.use(CONCRETE);
    patch(wall, [0, length], [foot, level(40.85)], 0);
    b.use(0x3e3e3e);
    patch(wall, [0, length], heights([40.85, 41.95]), -0.35);
    b.use(0x6c6c6c);

    for (const h of [28.8, 32, 35.2, 38.4])
      patch(wall, [0, length], [level(h) - 0.05, level(h) + 0.05], 0.012);

    // The east side's rooms open to the link.
    [38.9, 35.6, 32.4, 29.2, 26.1].forEach((sill, i) => {
      const y = heights([sill, sill + 1.75]);
      b.use(0x545454);
      patch(wall, around(middle, half + 0.1), [y[0] - 0.1, y[1] + 0.1], 0.02);
      b.use(0x363636, (i + k) % 4 === 1 ? 0x7c7c7c : 0x0a0a0a);
      patch(wall, around(middle, half), y, 0.03);
      b.use(0x545454);
      patch(
        wall,
        [middle - half, middle + half],
        around((y[0] + y[1]) / 2, 0.04),
        0.035
      );

      if (k % 2 === 0) {
        b.use(PANEL);
        patch(wall, around(middle, half), [y[0] - 0.75, y[0] - 0.1], 0.025);
      }
    });
  });

  // The skirt hangs out over it, and hides the works at the top.
  const [skirt, eaves] = heights([41.95, 45.3]);
  const outer = oblong([-28.2, -16.8], [13, 26.9]);
  b.use(0x5c5c5c);
  deck(b, [-28.2, -16.8], [13, 26.9], skirt, false);

  outer.forEach((line, k) => {
    const wall = side(b, ...line);
    b.use(0x868686);
    patch(wall, [0, wall.length], [skirt, eaves], 0);
    b.use(0x767676);
    patch(wall, around(wall.length / 2, 0.03), [skirt, eaves - 0.4], 0.015);
    b.use(0x5e5e5e);
    bar(
      wall,
      [-0.04, wall.length + 0.04],
      [eaves - 0.4, eaves - 0.12],
      0.14,
      0
    );

    if (k % 2) {
      b.use(0x4c4c4c);

      for (const u of k === 1 ? [4.1, 10] : [3.6])
        patch(wall, around(u, 0.33), [eaves - 1.1, eaves - 0.45], 0.02);
    }
  });

  // Its hipped roof, and the long lantern with a ridge.
  const [low, high, tip] = [47.75, 49.5, 50.05].map((h) => eaves + h - 45.3);
  const inner = oblong([-24.4, -20.45], [16.8, 23]);
  const inside = at(-22.5, 20, eaves - 30);
  const ridge = [18.5, 21.3].map((v) => at(-22.43, v, tip));

  outer.forEach(([p, q], k) => {
    const [r, s] = inner[k];
    const wall = side(b, r, s);

    b.use(ROOF);
    b.quad(
      inside,
      at(...p, eaves),
      at(...q, eaves),
      at(...s, low),
      at(...r, low)
    );
    b.use(0x6a6a6a);
    patch(wall, [0, wall.length], [low - 0.1, high], 0);
    b.use(0x5e5e5e);
    wall.row([0.1, wall.length - 0.1], [low, high], 0.02, 0.62, 0.1);
    b.use(ROOF);
    bar(wall, [-0.1, wall.length + 0.1], [high - 0.15, high], 0.1, 0);

    // The ends slope up to the ridge's, and the long sides to all of it.
    b.polygon(inside, [
      at(...r, high),
      at(...s, high),
      ...[[1, 0], [1], [0, 1], [0]][k].map((end) => ridge[end]),
    ]);
  });
}

function link(b: ModelBuilder) {
  // From the drums to the hill, along the edge of it, and over from the lifts.
  linkway(b, frame, {
    u: [-48.6, -44.7],
    v: [25.8, 33.5],
    floor: FLOOR,
    roof: COVER,
    sides: [0, 2, 3],
  });
  linkway(b, frame, {
    u: [-44.7, -25.3],
    v: [31, 33.4],
    floor: FLOOR,
    roof: COVER,
    sides: [1, 3],
    every: 1.3,
  });
  linkway(b, frame, {
    u: [-25, -19.8],
    v: [25.3, 29.8],
    floor: FLOOR,
    roof: COVER + 0.03,
    sides: [0, 2],
    every: 0.75,
    rail: 0.5,
  });
  b.use(CONCRETE);

  // The floors under that, from the lifts to the bank.
  for (const floor of [32.4, 35.4])
    block(b, [-24.8, -20], [25.3, 29], heights([floor - 0.3, floor]));

  // Boxes stand out of both its sides, higher than its roof.
  const [low, high] = [level(FLOOR), level(COVER) + 0.5];

  for (const [v, from, to] of [
    [31, 1, -1],
    [33.4, -1, 1],
  ]) {
    for (const u of [-42.25, -37.4, -32.6, -27.4]) {
      const wall = side(b, [u + from * 1.45, v], [u + to * 1.45, v]);
      const span: Span = [0, 2.9];
      b.use(0x969696);
      bar(wall, span, [low - 0.3, high], 0.7, -0.3);
      ends(wall, span, [low - 0.3, high], 0.7, -0.3);
      b.use(0x343434, 0x303030);
      patch(wall, [0.14, 2.76], [low + 0.7, high - 0.45], 0.715);
      b.use(0xa0a0a0);
      patch(wall, around(1.45, 0.05), [low + 0.7, high - 0.45], 0.73);
    }
  }

  // The walk below on the bank: its edge, its posts and the dark behind them.
  const walk = side(b, [-25, 29.7], [-44.7, 29.7]);
  const [ground, edge] = heights([35.6, 38.55]);
  b.use(CONCRETE);
  bar(walk, [0, walk.length], [edge - 0.35, edge], 0, -1.3);
  b.use(0x363636);
  patch(walk, [0, walk.length], [ground, edge - 0.3], -1.2);
  b.use(0x929292);

  for (let i = 0; i <= 8; i++)
    walk.block(
      around(0.1 + ((walk.length - 0.2) * i) / 8, 0.08),
      [ground, edge - 0.3],
      -0.04,
      -0.2
    );

  // The wall along the top of the bank, on to the main block's bridge.
  const wall = side(b, [2.8, 30.9], [-19.3, 30.9]);
  b.use(CONCRETE);
  bar(wall, [0, wall.length], heights([36.6, 39.9]), 0, -0.3);
  b.use(0x5c5c5c);
  bar(wall, [0, wall.length], [level(39.9), level(39.9) + 0.08], 0.06, -0.36);
}

/** The shelter at the bend: a brown roof like a small one of the blocks'. */
function shelter(b: ModelBuilder) {
  const [foot, eaves] = [level(37.6), level(41.7)];
  const centre: Place = [-22.4, 32.2];
  const inside = at(...centre, eaves - 20);
  const [low, high] = [eaves + 1.35, eaves + 2.55];
  const sides = oblong([-25.3, -19.5], [29.4, 34.9]);

  const [neck, lid] = [0.95, 1.05].map((half) =>
    oblong(around(centre[0], half), around(centre[1], half))
  );

  sides.forEach(([p, q], k) => {
    const wall = side(b, p, q);
    const [r, s] = neck[k];

    b.use(0x4c4c4c);
    b.quad(
      inside,
      at(...p, eaves),
      at(...q, eaves),
      at(...s, low),
      at(...r, low)
    );

    b.triangle(
      inside,
      at(...lid[k][0], high),
      at(...lid[k][1], high),
      at(...centre, high + 0.35)
    );
    b.use(0x565656);
    patch(side(b, r, s), [0, 1.9], [low - 0.05, high], 0);
    b.use(0x8a8a8a);
    bar(wall, [0, wall.length], [eaves - 0.3, eaves + 0.02], 0, -0.25);
    b.use(CONCRETE);

    // Closed to the north and east, open to the link and the south.
    if (k === 1 || k === 2)
      bar(wall, [0.4, wall.length - 0.4], [foot, eaves - 0.25], -0.35, -0.5);
    else
      for (const u of [0.55, wall.length - 0.55])
        wall.block(around(u, 0.17), [foot, eaves - 0.25], -0.4, -0.74);
  });

  b.use(0x5c5c5c);
  deck(b, [-25.3, -19.5], [29.4, 34.9], eaves - 0.28, false);
}

export const highSchoolScience: Civic = {
  id: "high-school-science",
  name: "Wellington High School, Science Block",
  osm: 221801386,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [
    cleared(frame, [-54.2, -32.2], [-0.6, 21.5]),
    cleared(frame, [-36, -26.2], [4.6, 10]),
    cleared(frame, [-53.8, -38.4], [19, 27.6]),
    cleared(frame, [-30, -15.6], [12, 28]),
    cleared(frame, [-49.8, -17.6], [24.4, 37.6]),
    cleared(frame, [-21, 3.8], [27.6, 33.6]),
  ],
  create: () => {
    const b = new ModelBuilder();
    build(b);

    return { solid: b.build() };
  },
};

import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { Elevation, type Span } from "./elevation";
import {
  box,
  flatRoof,
  type Frame,
  lightsIn,
  panel,
  shell,
} from "./hospitalGrounds";
import { bar } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The hospital's Mein Street Administration Building: three plain storeys of
// pale plaster in the shape of a T, among the trees above Mein Street, with a
// flat roof, windows in twos and an open stair at the corner by the road.
//
// The plan and heights are the council's 2022 blocks, and the windows are
// measured off its own aerial photos of that year; the roof is off the one of
// 2025, and the name off the hospital's map of December 2023.
//
// Guessed: the windows behind the trees on the south-east side, which carry on
// from those that show, the stair's flights, and the porch over the door.

/** `u` is along the longest side towards the north-east, `v` to the south-east. */
const ax = axes(33);

const PLASTER = 0x9a9a9a;
const TRIM = 0xb0b0b0;
const SHADE = 0x7c7c7c;
const DARK = 0x484848;

const TOP = 9.2;
const FOOT = -3.2;

/** The three storeys' windows, from the top one down. */
const FLOORS: readonly Span[] = [
  [7, 8.35],
  [4.4, 5.75],
  [1.8, 3.15],
];

const window: Frame = {
  paint: TRIM,
  across: 2,
  bars: [0.68],
  wide: 0.09,
  lit: 0.3,
};

const RING: readonly Place[] = [
  [-10.5, -0.4],
  [-10.5, 10.1],
  [19.45, 10.4],
  [19.35, 3],
  [7.75, 3.2],
  [7.65, -9.15],
  [0.9, -9.05],
  [0.9, -7.35],
  [-12.3, -7.4],
  [-12.3, -0.4],
];

/** The stair outside the east corner: landings and flights with solid sides. */
function stair(b: ModelBuilder) {
  const [from, to] = [-8.3, -3.8];
  const [near, far] = [10.1, 11.9];
  const middle = (near + far) / 2;

  // Its walls go up past the top landing, open towards the road.
  b.use(TRIM);
  ax.block(b, [from - 0.12, from], [near, far], [-2, TOP - 0.1]);
  ax.block(b, [to, to + 0.12], [near, far], [-2, 6.9]);

  for (const y of [6.05, 3.45, 0.85]) {
    b.use(SHADE);
    ax.block(b, [from, from + 1.2], [near, far], [y - 0.16, y]);
    b.use(TRIM);
    ax.block(b, [from, from + 1.2], [far - 0.08, far], [y, y + 1]);

    // Down to a landing halfway, and back along the wall.
    for (const [v, top, foot, back] of [
      [[middle, far], y, y - 1.3, false],
      [[near, middle], y - 1.3, y - 2.6, true],
    ] as const) {
      const steps = 6;

      for (let i = 0; i < steps; i++) {
        const run = (to - from - 2.4) / steps;
        const at = back ? to - 1.2 - run * i : from + 1.2 + run * i;
        const high = top - ((top - foot) * (i + 0.5)) / steps;
        b.use(SHADE);
        ax.block(b, back ? [at - run, at] : [at, at + run], v, [
          high - 0.3,
          high,
        ]);
      }

      if (back) continue;

      const rail = ax.side(b, [from + 1.2, far], [to - 1.2, far]);
      b.use(TRIM);
      rail.face(
        [
          [0, top - 0.3, 0],
          [rail.length, foot - 0.3, 0],
          [rail.length, foot + 1, 0],
          [0, top + 1, 0],
        ],
        [0, 0, 1]
      );
    }

    b.use(SHADE);
    ax.block(b, [to - 1.2, to], [near, far], [y - 1.46, y - 1.3]);
    b.use(TRIM);
    ax.block(b, [to - 1.2, to], [far - 0.08, far], [y - 1.3, y - 0.3]);
  }

  b.use(TRIM);
  ax.block(
    b,
    [from - 0.12, from + 1.3],
    [near, far + 0.1],
    [TOP - 0.3, TOP - 0.1]
  );
}

export const hospitalAdministration: Civic = {
  id: "hospital-administration",
  name: "Mein Street Administration Building, Wellington Regional Hospital",
  osm: 561923556,
  site: [1749084.2, 5425259, 25.3],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const ring = RING.map(([u, v]) => ax.place(u, v));

    shell(b, ring, [FOOT, TOP - 0.3], PLASTER);
    flatRoof(b, ring, [TOP - 0.18, TOP], {
      kerb: TRIM,
      roof: 0xa4a4a4,
      wide: 0.35,
    });

    // The gutter that goes all round it.
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const wall = new Elevation(b, p, q);
      b.use(TRIM);
      bar(wall, [-0.1, wall.length + 0.1], [TOP - 0.3, TOP], 0.12);
    });

    // The part by the car park has a darker roof, and there's a lift's house.
    b.use(DARK);
    ax.deck(b, [2.3, 7.3], [-8.7, -2.4], TOP - 0.16);
    b.use(0x949494);

    for (const u of [-7.5, -3.2, 12, 16])
      ax.deck(b, [u, u + 0.12], [u > 7 ? 3.6 : 4.4, 9.8], TOP - 0.16);

    b.use(0xa8a8a8);
    ax.block(b, [-4.1, 1.5], [-1.3, 4.15], [TOP - 0.2, 11.1]);
    b.use(0xb4b4b4);
    ax.deck(b, [-4, 1.4], [-1.2, 4.05], 11.12);
    b.use(0x6a6a6a);
    ax.block(b, [-1.2, -0.4], [0.6, 1.4], [11.1, 11.6]);
    ax.block(b, [-2.4, -2], [2, 2.4], [11.1, 11.5]);

    // The side to the car park: the far wing, the blank part and the near one.
    const wing = ax.side(b, [19.35, 3], [7.75, 3.2]);

    for (const l of [0.8, 4.6]) {
      lightsIn(wing, glass, [l, l + 2.7], FLOORS[0], { ...window, across: 4 });
      lightsIn(wing, glass, [l, l + 2.7], [3.8, 5.75], {
        ...window,
        across: 4,
      });
    }

    for (const y of [
      [7.65, 8.3],
      [1.7, 2.3],
    ] as const)
      for (const l of [8.5, 9.3])
        lightsIn(wing, glass, [l, l + 0.65], y, {
          ...window,
          across: 1,
          bars: [],
        });

    const yard = ax.side(b, [0.9, -7.36], [-12.3, -7.4]);

    for (const y of FLOORS)
      for (const l of [0.4, 3.75, 5.45, 8.85, 10.6])
        lightsIn(yard, glass, [l, l + 1.4], y, window);

    // Its slope to the door, with a rail.
    box(yard, [2.2, 8.4], [FOOT, 1], [0.02, 1.4], 0x868686);
    b.use(TRIM);
    bar(yard, [2.2, 8.4], [1.9, 1.95], 1.38, 1.34);
    bar(yard, [2.2, 8.4], [1.45, 1.49], 1.38, 1.34);

    for (let i = 0; i <= 4; i++) {
      const u = 2.24 + i * 1.53;
      yard.block([u - 0.025, u + 0.025], [1, 1.95], 1.39, 1.33, "upright");
    }

    // The porch by the blank wall, under a tiled roof of its own.
    const blank = ax.side(b, [7.65, -9.15], [0.9, -9.05]);
    box(blank, [2.2, 2.4], [FOOT, 2.7], [0, 1.1], PLASTER);
    box(blank, [6.3, 6.5], [FOOT, 2.7], [0, 1.1], PLASTER);
    b.use(0x606060);
    blank.moulding(
      [2, 6.7],
      [
        [0, 2.6],
        [1.3, 2.6],
        [1.3, 2.75],
        [0, 3.2],
      ]
    );
    panel(blank, [2.4, 6.3], [FOOT, 2.6], 0x5c5c5c, 0.02);
    lightsIn(blank, glass, [3.4, 5.4], [0.2, 2.35], {
      paint: TRIM,
      across: 2,
      v: 0.1,
      lit: 1,
      glow: 0x80,
    });

    // The side to the hill, and the narrow lights of its stair.
    const hill = ax.side(b, [7.75, 3.2], [7.65, -9.15]);

    for (const y of FLOORS)
      for (const l of [0.2, 2.9, 4.7, 8.1])
        lightsIn(hill, glass, [l, l + 1.4], y, window);

    for (const y of [
      [6.3, 6.6],
      [3.8, 4.1],
    ] as const)
      lightsIn(hill, glass, [9.9, 12], y, { ...window, bars: [] });

    // The end nearest Mein Street, and the long side behind the trees.
    const end = ax.side(b, [-10.5, -0.4], [-10.5, 10.1]);
    const road = ax.side(b, [-10.5, 10.1], [19.45, 10.4]);
    const far = ax.side(b, [19.45, 10.4], [19.35, 3]);

    for (const y of FLOORS) {
      for (const l of [3.4, 5.2, 8.6])
        lightsIn(end, glass, [l, l + 1.4], y, window);

      for (const l of [4.9, 6.9, 10.3, 12, 15.5, 17.2, 20.7, 22.4, 26])
        if (y[0] > 1 || l > 6) lightsIn(road, glass, [l, l + 1.35], y, window);

      lightsIn(far, glass, [3, 4.4], y, window);
    }

    stair(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

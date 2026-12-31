import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { boarded, laces, round } from "./abelSmithParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { iron, prop, rod } from "./shopParts";
import { slab } from "./southCubaParts";
import type { Civic } from "./types";
import { flank, level, porchLamp, turning } from "./webbCubaParts";

// 288 Cuba Street: a house of 1900 with a shop's bay window put in under its
// balcony a year later. Steps go up to a door each side of the bay, and the
// balcony has flat balusters and cut brackets under a curved iron roof. Carmen
// had her curio shop here in the 1970s.
//
// The council's block is behind it, but it's solid where the balcony and the
// porch are, so that part of it's left out and made here. It's off Tom
// Ackroyd's photo on Wikimedia Commons (2023), Leonie Maule's (2024), and an
// agent's photos from when it was for sale (2025).
//
// Guessed: how far back the walls are behind the balcony, and the chimney's
// height, as it's further off in the photos.

const CREAM = 0xa2a2a2;
const SAGE = 0x868686;
const WHITE = 0xb6b6b6;
const IRON = 0xa8a8a8;

const LINE: Place[] = [
  [6.28, 5.69],
  [8.57, 0.47],
];

/** The house's own wall, behind the balcony. */
const BACK = -1.24;
const PORCH = 0.45;
const DECK = 3.52;
const BEAM = 6.02;
const POSTS = [0.12, 2.85, 5.52];

const ground = (u: number) => -0.2 - u * 0.055;

/** Two doors or casements under a light, their lower halves panelled. */
function doorway(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { across, over }: { across: number; over?: Span }
) {
  const { b } = wall;
  const [low, high] = hole.y;
  sashes(wall, glass, hole, {
    v: BACK - 0.06,
    paint: CREAM,
    meet: 0.42,
    across,
    lit: 1,
    frame: 0.12,
  });
  b.use(CREAM);
  patch(wall, hole.u, [low, low + (high - low) * 0.4], BACK - 0.02);
  b.use(SAGE);

  const wide = (hole.u[1] - hole.u[0]) / 2;

  for (const i of [0, 1])
    patch(
      wall,
      around(hole.u[0] + wide * (i + 0.5), wide * 0.32),
      [low + 0.15, low + (high - low) * 0.34],
      BACK - 0.01
    );

  if (over)
    sashes(
      wall,
      glass,
      { u: hole.u, y: over },
      { v: BACK - 0.06, paint: SAGE, meet: 0, lit: 1, frame: 0.05 }
    );
}

function upstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const doors: Opening = { u: [1.6, 2.66], y: [DECK + 0.05, 5.86] };
  const window: Opening = { u: [4.42, 5.2], y: [4.3, 6], rise: 0.2 };
  const back = fronts(b, [wall.place(0, BACK), wall.place(length, BACK)], 0)[0];

  boarded(back, [0, length], [DECK - 0.1, 7.05], CREAM, {
    holes: [doors, window],
    every: 0.24,
    back: -0.12,
  });
  doorway(wall, glass, doors, { across: 2 });
  sashes(back, glass, window, { v: -0.08, paint: WHITE, lit: 1, frame: 0.06 });
  b.use(SAGE);
  back.surround(doors, 0.12, 0.05);
  back.surround(window, 0.12, 0.05);
  back.block([0, 0.16], [DECK, 7], 0.08);

  // The balcony: its floor, its rail and its roof.
  b.use(0x808080);
  level(wall, [-0.05, length], DECK, [BACK, 0.05], 1);
  b.use(0x969696);
  level(wall, [-0.05, length], DECK - 0.14, [BACK, 0.05], -1);
  b.use(WHITE);
  wall.block([-0.16, length + 0.02], [DECK - 0.13, DECK + 0.02], 0.2, 0);
  const [foot, rail]: Span = [DECK + 0.12, 4.46];

  const lengths = [
    { part: wall, along: [POSTS[0], POSTS[2]], v: 0 },
    {
      part: fronts(b, [wall.place(0.1, BACK), wall.place(0.1, 0)], 0)[0],
      along: [0, -BACK],
      v: 0,
    },
  ] satisfies { part: Elevation; along: Span; v: number }[];

  for (const { part, along, v } of lengths) {
    b.use(SAGE);
    slab(part, along, [foot, foot + 0.09], [v - 0.05, v + 0.04]);
    slab(part, along, [rail - 0.08, rail], [v - 0.06, v + 0.06]);
    b.use(WHITE);
    const n = Math.round((along[1] - along[0]) / 0.235);

    for (let i = 0; i < n; i++) {
      const u = along[0] + ((along[1] - along[0]) * (i + 0.5)) / n;

      for (const way of [1, -1])
        part.face(
          [
            [u - 0.035, foot + 0.09, v],
            [u + 0.035, foot + 0.09, v],
            [u + 0.035, rail - 0.08, v],
            [u - 0.035, rail - 0.08, v],
          ],
          [0, 0, way]
        );

      // Cut like a clover leaf at the head.
      sheet(
        part,
        [
          [u - 0.1, rail - 0.08],
          [u - 0.1, rail - 0.17],
          [u, rail - 0.25],
          [u + 0.1, rail - 0.17],
          [u + 0.1, rail - 0.08],
        ],
        v + 0.01
      );
    }
  }

  b.use(SAGE);

  for (const u of POSTS) {
    prop(wall, [u, 0], [DECK, BEAM], 0.065);
    wall.block(around(u, 0.1), [5.5, 5.62], 0.1, -0.1);
  }

  wall.block([0.02, length], [BEAM - 0.02, BEAM + 0.12], 0.06, -0.06);
  b.use(WHITE);
  laces(wall, POSTS, 0.02, BEAM - 0.02);
  const eave = 6.24;
  iron(
    wall,
    [-0.16, length + 0.04],
    [
      [BACK - 0.05, 7.14],
      [-0.6, 6.98],
      [-0.14, 6.78],
      [0.08, 6.55],
      [0.16, eave],
    ],
    { paint: IRON, rib: 0xbababa, under: 0x707070, every: 0.17, share: 0.4 }
  );
  wall.block([-0.18, length + 0.05], [eave - 0.11, eave + 0.01], 0.24, 0.1);

  for (const u of [-0.12, length])
    for (const way of [1, -1])
      wall.face(
        [
          [u, eave - 0.1, BACK],
          [u, eave - 0.1, 0.14],
          [u, eave, 0.16],
          [u, 6.55, 0.08],
          [u, 6.78, -0.14],
          [u, 6.98, -0.6],
          [u, 7.14, BACK],
        ],
        [way, 0, 0]
      );
}

function downstairs(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const up = DECK - 0.14;

  const doors: Opening[] = [
    { u: [0.25, 0.98], y: [PORCH + 0.03, 2.4] },
    { u: [4.5, 5.24], y: [PORCH + 0.03, 2.4] },
  ];

  const over: Span = [2.5, 2.94];
  const back = fronts(b, [wall.place(0, BACK), wall.place(length, BACK)], 0)[0];

  b.use(SAGE);
  back.skin(
    [0, length],
    [-1.4, up],
    0,
    [...doors, ...doors.map(({ u }) => ({ u, y: over }))],
    -0.12
  );

  for (const hole of doors) doorway(wall, glass, hole, { across: 1, over });

  // The bay: its middle's at the front of the porch, and its sides slope in.
  const bay = {
    foot: () => -0.32,
    top: 3.02,
    up,
    stall: 0.85,
    tone: WHITE,
    frame: WHITE,
    stallTone: SAGE,
    glow: 0xa0,
  } as const;

  turning(wall, glass, [1.18, BACK], [1.74, 0], bay, { seed: 288 });
  turning(wall, glass, [1.74, 0], [3.6, 0], bay, { seed: 290 });
  turning(wall, glass, [3.6, 0], [4.18, BACK], bay, { seed: 292 });
  b.use(CREAM);
  wall.block([1.92, 3.42], [-0.18, 0.32], 0.035);

  // Marble steps up to each door.
  for (const [l, r, count] of [
    [0.2, 1.4, 4],
    [3.95, 5.46, 5],
  ]) {
    const low = ground((l + r) / 2);
    b.use(0xa4a4a4);
    level(wall, [l - 0.2, r + 0.25], PORCH, [BACK, -0.02 - count * 0.22], 1);

    for (let i = 0; i < count; i++) {
      const top = low + ((PORCH - low) * (i + 1)) / count;
      const v = 0.04 - i * 0.24;
      const lean = (count - 1 - i) * 0.04;
      b.use(i % 2 ? 0x9c9c9c : 0xa8a8a8);
      wall.block([l - lean, r + lean], [low - 0.4, top], v, v - 0.36);
    }
  }

  // A boarded screen closes the south end, with a handrail on it.
  b.use(SAGE);

  for (const way of [1, -1] as const)
    flank(wall, 0.06 + way * 0.02, [-1, 2.3], [BACK, -0.04], way);

  b.use(WHITE);
  rod(wall, [0.14, 1.05, 0], [0.14, 1.5, BACK + 0.1], 0.025);
  b.use(SAGE);

  for (const u of [POSTS[0], POSTS[2]]) {
    prop(wall, [u, 0], [-1, up], 0.075);
    wall.block(around(u, 0.11), [2.58, 2.7], 0.11, -0.11);
  }

  // Under the balcony's edge, a band of cut boards and a bracket at each end.
  b.use(SAGE);

  for (const y of [
    [3.08, 3.14],
    [3.33, 3.39],
  ] satisfies Span[])
    slab(wall, [0.05, length - 0.05], y, [-0.03, 0.04]);

  b.use(WHITE);

  for (let i = 0; i < 24; i++) {
    const u = 0.2 + ((length - 0.4) * (i + 0.5)) / 24;

    for (const [from, to] of [
      [-0.1, 0.02],
      [0.1, -0.02],
    ])
      wall.face(
        [
          [u + from - 0.02, 3.13, 0.01],
          [u + from + 0.03, 3.13, 0.01],
          [u + to + 0.03, 3.34, 0.01],
          [u + to - 0.02, 3.34, 0.01],
        ],
        [0, 0, 1]
      );
  }

  laces(wall, [POSTS[0], POSTS[2]], 0.02, 3.08);
  porchLamp(wall, 0.7, up, -0.6);
  porchLamp(wall, 4.9, up, -0.6);
}

/** What stands on the roof, and Lampard Flats' wall beside the balcony. */
function above(wall: Elevation) {
  const { b, length } = wall;
  b.use(0x9c9c9c);
  flank(wall, length + 0.02, [-1.4, 6.6], [BACK - 0.1, 0.04], -1);

  const [u, v] = [3.36, -4.8];
  b.use(0xa6a6a6);
  slab(wall, around(u, 0.55), [7.4, 8.95], [v - 0.28, v + 0.28]);
  slab(wall, around(u, 0.64), [8.95, 9.1], [v - 0.36, v + 0.36]);
  slab(wall, around(u, 0.56), [9.1, 9.28], [v - 0.29, v + 0.29]);
  b.use(0x5e5e5e);

  for (const off of [-0.36, 0, 0.36])
    round(
      wall,
      [u + off, v],
      [
        [9.26, 0.15],
        [9.4, 0.12],
        [9.9, 0.11],
        [9.95, 0.16],
        [10.06, 0.16],
        [10.1, 0.08],
      ],
      8
    );

  // A skylight on the slope towards the street.
  const roof = (out: number) => 7.07 + (-1.17 - out) * 0.43 + 0.06;
  b.use(0x3e3e3e);
  wall.face(
    [
      [2.12, roof(-1.45), -1.45],
      [2.92, roof(-1.45), -1.45],
      [2.92, roof(-2.05), -2.05],
      [2.12, roof(-2.05), -2.05],
    ],
    [0, 1, 0.43]
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE, 0);

  upstairs(wall, glass);
  downstairs(wall, glass);
  above(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba288: Civic = {
  id: "cuba-288",
  name: "288 Cuba Street",
  osm: 256780433,
  site: [1748457.2, 5426703.1, 20.5],
  // Up to the balcony's end, and not as far as Lampard Flats' own wall.
  gone: [
    {
      outline: [
        [5.2, 5.65],
        [7.53, 0.34],
        [8.54, 0.79],
        [6.21, 6.1],
      ],
      high: 6.75,
    },
  ],
  create,
};

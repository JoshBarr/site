import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { backed, between, leaves, ribs } from "./courtenayEast";
import { applied, awning, clearOf, edged, flank, SUNK } from "./courtenayParts";
import { sashes } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 10-12 Courtenay Place, 1935: a white Art Deco front, three floors, with a
// ribbed grey fin up its middle that goes on past the roof, bands of ripples
// on its four piers and a fluted parapet that steps up to the fin.
//
// The front is off an agent's photos (2025), one at dusk from the footpath
// and one from the air. Its widths and heights, and the windows down its east
// side, are off the council's textured survey.
//
// Guessed: how far the ripples and the fin stand out.

const WHITE = 0xc2c2c2;
const PIER = 0xc8c8c8;
const STEEL = 0x8c8c8c;
const FIN = 0x969696;
const DARK = 0x464646;

const START: Place = [-13.82, 9.18];
const END: Place = [-1.57, 12.16];

const EDGE: readonly Place[] = [
  [-14.6, 12.35],
  [-2.17, 15.36],
];

const DECK = 4.38;
const HEAD = 12.12;

const PIERS: readonly Span[] = [
  [0, 1.2],
  [3.85, 4.9],
  [8.2, 9.25],
  [11.75, 12.61],
];

const COLUMNS: readonly Span[] = [
  [1.45, 3.65],
  [5.05, 5.85],
  [7.2, 8],
  [9.45, 11.6],
];

const FLOORS: readonly { y: Span; rows: number }[] = [
  { y: [5.6, 7.25], rows: 4 },
  { y: [8.5, 10.4], rows: 2 },
];

/** The parapet over each bay: it goes up a step beside the fin. */
const TOPS: readonly (readonly [span: Span, top: number])[] = [
  [[1.2, 3.85], HEAD],
  [[4.9, 5.95], HEAD + 0.3],
  [[7.05, 8.2], HEAD + 0.3],
  [[9.25, 11.75], HEAD],
];

/** Ripples across a pier, from `low` up. */
function rippled(front: Elevation, [l, r]: Span, low: number, count: number) {
  const deep = 0.2;

  for (let i = 0; i < count; i++) {
    const y = low + i * deep;
    front.moulding(
      [l, r],
      [
        [0.05, y],
        [0.13, y + 0.06],
        [0.13, y + 0.11],
        [0.05, y + deep - 0.02],
      ],
      false
    );

    for (const [u, side] of [
      [l, -1],
      [r, 1],
    ])
      front.face(
        [
          [u, y, 0.05],
          [u, y + 0.08, 0.13],
          [u, y + deep - 0.02, 0.05],
        ],
        [side, 0, 0]
      );
  }
}

function upper(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const holes = FLOORS.flatMap(({ y, rows }) =>
    COLUMNS.map((u) => ({ hole: { u, y } satisfies Opening, rows }))
  );

  b.use(WHITE);
  front.skin(
    [0, length],
    [3.5, 11.7],
    0,
    holes.map(({ hole }) => hole),
    SUNK - 0.06
  );

  for (const { hole, rows } of holes) {
    const wide = hole.u[1] - hole.u[0] > 1;
    sashes(front, glass, hole, {
      v: SUNK,
      paint: STEEL,
      meet: 0,
      grid: [wide ? 3 : 1, rows],
      lit: 0.55,
      glow: 0x88,
      frame: 0.05,
    });

    // The bars between its lights are stouter than the ones across them.
    if (wide)
      for (const share of [1 / 3, 2 / 3])
        patch(
          front,
          around(hole.u[0] + (hole.u[1] - hole.u[0]) * share, 0.03),
          hole.y,
          SUNK + 0.045
        );
    patch(
      front,
      hole.u,
      around(hole.y[0] + (hole.y[1] - hole.y[0]) * 0.5, 0.03),
      SUNK + 0.045
    );
    b.use(WHITE);
    front.block(
      [hole.u[0] - 0.04, hole.u[1] + 0.04],
      [hole.y[0] - 0.09, hole.y[0]],
      0.07
    );
  }

  b.use(PIER);

  for (const span of PIERS) {
    front.block(span, [3.5, HEAD + 0.02], 0.05, 0, "upright");
    rippled(front, span, 4.5, 4);
    rippled(front, span, 7.25, 6);
    rippled(front, span, 10.4, 8);
  }
}

function parapet(front: Elevation) {
  const { b } = front;

  for (const [span, top] of TOPS) {
    b.use(WHITE);
    front.block(span, [11.7, top], 0, -0.32, "upright");
    backed(front, span, [11.7, top], -0.32);
    front.face(
      [
        [span[0], top, -0.32],
        [span[1], top, -0.32],
        [span[1], top, 0],
        [span[0], top, 0],
      ],
      [0, 1, 0]
    );

    // Flutes along its top, and a dark line under them.
    const n = Math.round((span[1] - span[0]) / 0.27);
    const step = (span[1] - span[0]) / n;
    b.use(PIER);

    for (let i = 0; i < n; i++)
      front.block(
        around(span[0] + (i + 0.5) * step, step * 0.36),
        [top - 0.36, top + 0.015],
        0.05,
        -0.05
      );
    b.use(0x6a6a6a);
    front.block([span[0], span[1]], [top - 0.5, top - 0.44], 0.03);
  }

  for (const span of PIERS) {
    b.use(PIER);
    front.block(span, [HEAD, HEAD + 0.12], 0.07, -0.36);
    backed(front, span, [11.7, HEAD + 0.12], -0.36);
  }
}

/** The fin: a rib with a groove each side of it, and two lower ones. */
function fin(front: Elevation) {
  const { b } = front;
  const u = 6.5;
  b.use(FIN);

  for (const [half, out, top] of [
    [0.52, 0.12, 12.75],
    [0.34, 0.24, 13],
    [0.16, 0.34, 13.15],
  ])
    front.block(around(u, half), [3.5, top], out, -0.36);
  backed(front, around(u, 0.52), [11.7, 12.75], -0.36);
  backed(front, around(u, 0.34), [12.75, 13], -0.36);
  backed(front, around(u, 0.16), [13, 13.15], -0.36);
  b.use(0x6c6c6c);

  for (const [at, out] of [
    [0.43, 0.126],
    [0.25, 0.246],
  ])
    for (const side of [-1, 1])
      patch(front, around(u + side * at, 0.03), [4.5, 12.7], out);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b, length } = front;

  const holes: readonly Opening[] = [
    { u: [0.75, 5], y: [0.45, 3.2] },
    { u: [7.1, 10.9], y: [-0.02, 3.2] },
  ];

  b.use(DARK);
  front.skin([0, length], [-1, 3.5], 0, [...holes], SUNK - 0.06);
  leaves(front, glass, holes[0], {
    count: 4,
    paint: 0x6e6e6e,
    v: SUNK,
    panel: 0,
    glow: 0x90,
    seed: 101,
  });
  leaves(front, glass, holes[1], {
    count: 4,
    paint: 0x767676,
    v: SUNK,
    panel: 0,
    over: 0.4,
    glow: 0xa8,
    seed: 102,
  });
  b.use(0x505050);
  front.surround(holes[0], 0.08, 0.04);
  front.block([0.67, 5.08], [0.35, 0.45], 0.08);

  for (const u of [0.32, 6.05, length - 0.45])
    front.block(around(u, 0.3), [-1, 3.5], 0.08, 0, "upright");
}

/** Down its east side: four steel windows, over the roof next door. */
function side(b: ModelBuilder, glass: PaneBuilder) {
  const east = clearOf(b, [-1.1, 12.3], [7.9, -7.9], 0.02);

  for (const [i, u] of (
    [
      [1.8, 3.3],
      [4.8, 6.3],
      [11.8, 12.6],
      [13.9, 15.4],
    ] satisfies Span[]
  ).entries())
    applied(
      east,
      glass,
      { u, y: [8.8, 10.4] },
      {
        paint: STEEL,
        sill: WHITE,
        across: i === 2 ? 1 : 2,
        rails: [0.33, 0.66],
        lit: 0.5,
        seed: 110 + i,
      }
    );

  // The parapets either side have small square upstands.
  b.use(PIER);

  for (const [wall, list] of [
    [east, [4, 8.6, 13.4, 18]],
    [clearOf(b, [-3.8, -13.1], [-13.7, 9.2], 0.02), [2.5, 7.5, 12.5, 17.5, 22]],
  ] as const)
    for (const u of list) {
      wall.block(around(u, 0.24), [11.9, HEAD + 0.3], 0.02, -0.4);
      backed(wall, around(u, 0.24), [11.9, HEAD + 0.3], -0.4);
    }
}

export const courtenay10: Civic = {
  id: "courtenay-10",
  name: "10 to 12 Courtenay Place",
  osm: 919975839,
  site: [1749319.3, 5427108.8, 2.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, START, END);
    const { length } = front;

    upper(front, glass);
    parapet(front);
    fin(front);
    street(front, glass);
    side(b, glass);
    b.use(WHITE);
    flank(front, 0, -1, [-1, HEAD], 0);
    flank(front, length, 1, [-1, HEAD], 0);

    // The verandah: old ribbed iron, with a flat white board along its edge.
    const near = [front.place(0, 0), front.place(length, 0)];
    b.use(0x868686);
    between(b, near, EDGE, DECK);
    b.use(0x747474);
    ribs(front, [0, length], DECK + 0.016, [0.05, 3], 0.36);
    b.use(0x5a5a5a);
    between(b, near, EDGE, 4.07, false);
    edged(b, EDGE, [3.98, 4.6], 0xb8b8b8);
    awning(front, [0, length], {
      slab: [4.07, DECK],
      out: 3.2,
      lamps: [2.6, 6.4, 9],
      stays: [0.6, 4.4, 8.7, 12.15].map((u) => [u, 7.2] as const),
      stay: 0xa6a6a6,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};

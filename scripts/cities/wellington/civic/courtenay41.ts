import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { awning, clearOf, flank, skyline } from "./courtenayParts";
import { sashes, shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The commercial building of 1909 at 41 Courtenay Place: one floor over a
// shop, with two deep arched windows and a blind arch between them, a dentil
// cornice, and a tall plain parapet between two pedestals.
//
// It's off Alixun's street photos (Panoramax, 2025), measured on them square
// on, and the council's textured survey of 2022, which its heights are off. The
// council's block and its verandah's slab are behind it.
//
// Guessed: the shopfront past its curtain, and the leaves on the capitals,
// which are only fans.

const WALL = 0x989898;
const RAISED = 0xa4a4a4;
const SHADE = 0x7c7c7c;
const WHITE = 0xb4b4b4;
const ROOF = 0x6c6c6c;
const BOARD = 0x5e5e5e;

const WIDE = 5.15;

const PIERS: readonly Span[] = [
  [0, 0.46],
  [4.62, WIDE],
];

const WINDOWS: readonly Opening[] = [
  { u: [0.62, 1.66], y: [4.08, 6.48], rise: 0.52 },
  { u: [3.08, 4.12], y: [4.08, 6.48], rise: 0.52 },
];

/** How deep the glass is set. */
const DEEP = -0.3;

/** A fan of leaves at the head of a strip between two arches. */
function fan(front: Elevation, u: number) {
  front.b.use(RAISED);

  for (const lean of [-0.9, -0.45, 0, 0.45, 0.9]) {
    const [s, c] = [Math.sin(lean), Math.cos(lean)];
    sheet(
      front,
      [
        [u + s * 0.03 - c * 0.02, 5.99 + c * 0.03],
        [u + s * 0.03 + c * 0.02, 5.99 + c * 0.03],
        [u + s * 0.2 + c * 0.035, 5.99 + c * 0.2],
        [u + s * 0.2 - c * 0.035, 5.99 + c * 0.2],
      ],
      0.05
    );
  }
}

function upper(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  b.use(WALL);
  front.skin([0, WIDE], [2.5, 8.14], 0, [...WINDOWS], DEEP);

  WINDOWS.forEach((hole, i) => {
    sashes(front, glass, hole, {
      v: DEEP + 0.04,
      paint: WHITE,
      meet: 0.62,
      frame: 0.08,
      lit: 0.6,
      seed: 14 + i,
    });
    b.use(RAISED);
    front.block(
      [hole.u[0] - 0.04, hole.u[1] + 0.04],
      [hole.y[0] - 0.1, hole.y[0]],
      0.08
    );
  });

  // The blind arch, over a fluted strip.
  const middle = 2.37;
  b.use(RAISED);
  front.band(
    Array.from({ length: 11 }, (_, i): Span => {
      const angle = Math.PI * (1 - i / 10);

      return [middle + Math.cos(angle) * 0.42, 6 + Math.sin(angle) * 0.42];
    }),
    0.06,
    0.06,
    0,
    true
  );
  front.block(around(middle, 0.3), [4.08, 5.9], 0.05, 0);
  b.use(SHADE);
  front.row([middle - 0.26, middle + 0.26], [4.2, 5.8], 0.056, 0.115, 0.04);
  sheet(
    front,
    Array.from({ length: 9 }, (_, i): Span => {
      const angle = Math.PI * (1 - i / 8);

      return [middle + Math.cos(angle) * 0.4, 6 + Math.sin(angle) * 0.4];
    }),
    0.004
  );

  for (const u of [1.86, 2.88, 4.36]) fan(front, u);

  b.use(RAISED);

  for (const u of [1.86, 2.88, 4.36])
    front.block(around(u, 0.11), [5.93, 5.99], 0.05);

  // The ledges between the piers, and out round them.
  for (const [y, tall, out] of [
    [3.72, 0.2, 0.09],
    [6.98, 0.2, 0.1],
  ])
    front.moulding(
      [0, WIDE],
      [
        [0, y],
        [out * 0.6, y + tall * 0.2],
        [out, y + tall * 0.6],
        [out, y + tall],
        [0, y + tall + 0.02],
      ]
    );

  for (const span of PIERS) {
    b.use(WALL);
    front.block(span, [3.05, 7.5], 0.13, 0, "upright");
    b.use(RAISED);
    front.block([span[0], span[1] + 0.04], [6.96, 7.2], 0.24);
    front.block([span[0], span[1]], [7.24, 7.5], 0.18);
  }
}

/** The cornice with its dentils, and the parapet between two pedestals. */
function top(front: Elevation) {
  const { b } = front;
  b.use(RAISED);
  front.moulding(
    [-0.02, WIDE + 0.02],
    [
      [0, 7.46],
      [0.1, 7.5],
      [0.12, 7.68],
      [0.42, 7.74],
      [0.46, 7.94],
      [0.34, 8.02],
      [0.3, 8.16],
      [0, 8.2],
    ]
  );
  front.row([0.02, WIDE - 0.02], [7.53, 7.67], 0.22, 0.17, 0.09, 0.1);

  for (const [l, r] of PIERS)
    front.moulding(
      [l - 0.02, r + 0.04],
      [
        [0.1, 7.44],
        [0.24, 7.5],
        [0.26, 7.68],
        [0.54, 7.74],
        [0.58, 7.95],
        [0.44, 8.04],
        [0.4, 8.2],
        [0, 8.24],
      ]
    );

  b.use(WALL);
  skyline(
    front,
    [
      [0, 9.12],
      [WIDE, 9.12],
    ],
    8.1,
    0.04,
    -0.34
  );
  b.use(RAISED);
  front.block([0, WIDE], [8.2, 8.34], 0.1, 0.04);
  front.moulding(
    [0, WIDE],
    [
      [0.04, 9.02],
      [0.12, 9.08],
      [0.14, 9.18],
      [0.24, 9.22],
      [0.24, 9.32],
      [-0.4, 9.36],
    ]
  );

  for (const [l, r] of PIERS) {
    b.use(WALL);
    front.block([l, r], [8.18, 9.06], 0.14, 0, "upright");
    b.use(RAISED);
    front.block([l, r + 0.03], [8.2, 8.36], 0.2);
    front.block([l - 0.02, r + 0.05], [9.04, 9.32], 0.32, -0.38);
    front.block([l + 0.06, r - 0.06], [9.32, 9.46], 0.2, -0.26);
  }
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  shops(
    front,
    glass,
    [
      { span: [0.5, 1.62], door: [0.6, 1.5], over: 1, seed: 71 },
      { span: [2.05, 4.75], door: [3.6, 4.6], seed: 77 },
    ],
    {
      foot: () => -1.05,
      top: 2,
      tone: 0x868686,
      frame: 0x4a4a4a,
      riser: 0.35,
      transom: 0.5,
      back: DEEP,
    }
  );

  // The slab's edge is deeper than the board on it, as a roof runs down to it.
  const out = 3.84;
  awning(front, [0.03, 5.4], {
    slab: [2.36, 3.56],
    board: [3.02, 3.56],
    out,
    tone: ROOF,
    lamps: [1.4, 3.7],
  });
  b.use(BOARD);
  front.block([0.03, 5.4], [2.2, 3.06], out + 0.12, out - 0.02);
  b.use(WHITE);
  front.block([0.05, 0.85], [2.26, 3.02], out + 0.13, out + 0.12);

  for (const u of [0.12, 2.3, 5.2])
    wire(
      b,
      front.at([u, -1.5, out - 0.12]),
      front.at([u, 2.3, out - 0.12]),
      0.07
    );

  // Two rods from each pier.
  b.use(0x747474);

  for (const u of [0.28, 4.88])
    wire(b, front.at([u, 5.7, 0.13]), front.at([u, 3.56, out - 0.4]), 0.025);
}

export const courtenay41: Civic = {
  id: "courtenay-41",
  name: "41 Courtenay Place",
  osm: 468171474,
  site: [1749171.6, 5427086.6, 3.7],
  // The front wall, for windows set as deep as they are, and the eaves over it.
  gone: [
    {
      outline: [
        [9.72, -16.05],
        [4.1, -18.55],
        [3.85, -19.42],
        [9.98, -16.75],
      ],
      high: 9.8,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [9.38, -16.29], [4.7, -18.45], 0.2);
    upper(front, glass);
    top(front);
    street(front, glass);
    b.use(WALL);
    flank(front, 0, -1, [-1.2, 9.12], 0, -0.4);
    flank(front, WIDE, 1, [-1.2, 9.12], 0, -0.4);
    // A stone at the corner, where the roof's side eaves come forward.
    b.use(RAISED);
    front.block([WIDE - 0.06, WIDE + 0.52], [9.16, 9.7], 0.26, -0.7);

    return { solid: b.build(), glass: glass.build() };
  },
};

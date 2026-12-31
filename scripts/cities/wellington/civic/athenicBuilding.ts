import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  awning,
  clearOf,
  grouped,
  returned,
  skyline,
  SUNK,
} from "./courtenayParts";
import { shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// The Athenic Building on Courtenay Place: three floors of wide windows
// between thin pale strips, its name and 1923 in the panels under the top
// ones, and a low gable for a parapet.
//
// It's off Alixun's street photos (Panoramax, 2025), with its heights off the
// council's textured survey of 2022. The council's block and its verandah's
// slab are behind it.
//
// Guessed: the shops, which the photos only show in shade, and how high the
// gable goes, as the survey cut it off.

const WALL = 0x828282;
const PANEL = 0x969696;
const WHITE = 0xb4b4b4;
const ACCENT = 0x6a6a6a;
const FRAME = 0x464646;
const LOWER = 0x7c7c7c;

/** Where its front starts, past a strip of plain wall, and where it ends. */
const [LEFT, RIGHT] = [0.8, 10.58];

const BAYS: readonly { u: Span; parts: number[]; small: Span[] }[] = [
  {
    u: [1.3, 4.1],
    parts: [1, 3, 1],
    small: [
      [1, 2],
      [4, 2],
      [1, 2],
    ],
  },
  {
    u: [5.05, 6.45],
    parts: [1, 1],
    small: [
      [2, 2],
      [2, 2],
    ],
  },
  {
    u: [7.4, 10.1],
    parts: [1, 3, 1],
    small: [
      [1, 2],
      [4, 2],
      [1, 2],
    ],
  },
];

const FLOORS: readonly Span[] = [
  [5.7, 7.55],
  [9.2, 11.05],
  [12.7, 14.55],
];

const NAMES = ["ATHENIC", "1923", "BUILDINGS"];

/** A raised panel with a step cut up into its foot, like a key's. */
function key(front: Elevation, u: Span, [low, high]: Span) {
  const { b } = front;
  const middle = (u[0] + u[1]) / 2;
  const half = Math.min(0.28, (u[1] - u[0]) * 0.16);
  const wide: Span = [u[0] + 0.12, u[1] - 0.12];
  b.use(PANEL);
  front.block(wide, [low, high], 0.045);
  b.use(WALL);
  patch(front, around(middle, half), [low, low + (high - low) * 0.55], 0.05);
  b.use(PANEL);
  front.block(
    around(middle, half * 0.45),
    [low + 0.08, low + (high - low) * 0.8],
    0.09,
    0.045
  );
}

function windows(front: Elevation, glass: PaneBuilder) {
  const { b } = front;

  const holes = FLOORS.flatMap((y) => BAYS.map(({ u }): Opening => ({ u, y })));
  b.use(WALL);
  front.skin([0, front.length], [3.8, 15.2], 0, holes, -0.24);

  FLOORS.forEach((y, floor) =>
    BAYS.forEach(({ u, parts, small }, bay) => {
      grouped(
        front,
        glass,
        { u, y },
        {
          parts,
          small,
          paint: FRAME,
          meet: 0.66,
          lit: floor ? 0.35 : 0.7,
          seed: floor * 5 + bay * 3 + 2,
        }
      );
      b.use(WALL);
      // Its head and its sill, right across from pier to pier.
      const wide: Span = [u[0] - 0.14, u[1] + 0.14];
      front.block(wide, [y[1], y[1] + 0.13], 0.1);
      front.moulding(wide, [
        [0, y[0] - 0.34],
        [0.05, y[0] - 0.3],
        [0.13, y[0] - 0.12],
        [0.13, y[0]],
        [-0.1, y[0] + 0.02],
      ]);
    })
  );

  for (const { u } of BAYS) {
    key(front, u, [4.35, 5.25]);
    key(front, u, [7.86, 8.74]);
  }

  BAYS.forEach(({ u }, i) => {
    b.use(PANEL);
    front.block([u[0] + 0.06, u[1] - 0.06], [11.34, 12.22], 0.045);
    b.use(WALL);
    front.row(
      around((u[0] + u[1]) / 2, 0.17),
      [11.34, 11.48],
      0.05,
      0.22,
      0.12
    );
    b.use(ACCENT);
    front.letters(
      NAMES[i],
      [(u[0] + u[1]) / 2, 11.58, 0.045],
      [0.46, 0.42, 0.37][i],
      { depth: 0.03, weight: 0.15 }
    );
  });
}

/** Pale strips down the piers, stepped, with a patch of colour on some. */
function strips(front: Elevation) {
  const { b } = front;

  for (const [u, half, lengths, patches] of [
    [
      4.58,
      0.1,
      [
        [14.3, 15.35],
        [11.95, 13.5],
        [5.6, 7.95],
      ],
      [13.1, 7.75],
    ],
    [
      6.92,
      0.1,
      [
        [14.3, 15.35],
        [11.95, 13.5],
        [5.6, 7.95],
      ],
      [13.1, 7.75],
    ],
    [1.02, 0.1, [[4, 15.3]], [12.6, 8.4]],
    [10.36, 0.1, [[4, 15.3]], [12.6, 8.4]],
  ] satisfies [number, number, Span[], number[]][]) {
    b.use(WHITE);

    for (const y of lengths) {
      front.block(around(u, half), y, 0.1);
      // A small step at its head.
      front.block(around(u, half * 0.55), [y[1], y[1] + 0.12], 0.13);
    }

    b.use(ACCENT);

    for (const y of patches)
      front.block(around(u, half + 0.012), [y, y + 0.3], 0.112, 0, "upright");
  }

  // Rainwater from the parapet, down both its sides.
  b.use(PANEL);

  for (const u of [0.86, 10.2]) {
    front.block(around(u, 0.13), [14.5, 14.85], 0.2);
    wire(b, front.at([u, 14.5, 0.12]), front.at([u, 3.9, 0.12]), 0.045);
  }
}

function crown(front: Elevation) {
  const { b } = front;
  const middle = (LEFT + RIGHT) / 2;

  /** One side of it, from its end in: the other is the same turned round. */
  const half: Span[] = [
    [(RIGHT - LEFT) / 2, 15.62],
    [3.1, 15.66],
    [2.85, 15.76],
    [2.66, 15.98],
    [2.6, 16.06],
    [2.42, 16.08],
    [0.5, 16.62],
  ];

  const line: Span[] = [
    ...half.map(([off, y]): Span => [middle - off, y]),
    ...half.toReversed().map(([off, y]): Span => [middle + off, y]),
  ];

  b.use(WALL);
  skyline(front, line, 15.15, 0.03, -0.3);
  b.use(PANEL);
  front.band(line, 0.09, 0.12, -0.34);
  b.use(WALL);
  front.block([0, LEFT], [15.15, 15.3], 0.03, -0.3);
  front.moulding(
    [LEFT - 0.05, RIGHT],
    [
      [0, 15.02],
      [0.08, 15.06],
      [0.16, 15.2],
      [0.16, 15.3],
      [0, 15.3],
    ]
  );
}

export const athenicBuilding: Civic = {
  id: "athenic-building",
  name: "Athenic Building",
  osm: 647584792,
  site: [1749161.5, 5427098.4, 2.9],
  // A little roof on the verandah that runs into the wall, and leaves a gap.
  gone: [
    {
      outline: [
        [5.85, -11.35],
        [3.65, -12.4],
        [5.05, -15.3],
        [7.2, -14.3],
      ],
      high: 4.5,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    // The council's own wall isn't quite straight across.
    const front = clearOf(b, [9.85, -9.51], [0.27, -14.03]);
    windows(front, glass);
    strips(front);
    crown(front);

    shops(
      front,
      glass,
      [
        { span: [1.15, 4.35], door: [3.3, 4.2], over: 3, seed: 12 },
        { span: [4.95, 6.2], door: [5.1, 6.05], seed: 15 },
        { span: [6.8, 10.1], door: [6.95, 7.85], over: 3, seed: 18 },
      ],
      {
        foot: () => -0.2,
        top: 2.75,
        tone: LOWER,
        frame: 0x4c4c4c,
        back: SUNK - 0.05,
      }
    );
    b.use(0x5c5c5c);
    front.block([0, 1.1], [-0.6, 0.3], 0.04);
    front.block([4.4, 4.9], [-0.6, 0.3], 0.04);
    front.block([6.25, 6.75], [-0.6, 0.3], 0.04);
    front.block([10.15, front.length], [-0.6, 0.3], 0.04);
    b.use(WALL);
    front.block([4.2, 7.3], [3.8, 4.6], 0.02);
    b.use(0x7e7e7e);
    front.block([4.2, 7.3], [3.74, 3.92], 3.05, 0);
    b.use(WALL);
    returned(front, [-0.7, 15.2]);
    awning(front, [LEFT, RIGHT], {
      slab: [3.12, 3.88],
      out: 3.05,
      tone: 0x949494,
      lamps: [2.4, 5.6, 8.7],
      stays: [
        [1.02, 5.4],
        [4.58, 5.4],
        [6.92, 5.4],
        [10.36, 5.4],
      ],
    });

    // Its bare flank over the low shops next door, painted only by the street.
    const flank = new Elevation(b, [0.8, 10.3], [9.7, -9.6]);
    b.use(0x6e6e6e);
    patch(flank, [0.1, flank.length - 7.7], [7, 15.05], 0.03);

    return { solid: b.build(), glass: glass.build() };
  },
};

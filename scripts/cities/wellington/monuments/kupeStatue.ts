import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { person, type Pose } from "./figures";
import { finished, type Joint, Spot } from "./forms";
import type { Monument } from "./types";

// The Kupe Group by Whairepo Lagoon: Kupe, Hine Te Aparangi and Pekahourangi
// catching sight of land. William Trethewey made it in plaster for the
// Centennial Exhibition of 1940, and it was cast in bronze in 1999.
//
// The three of them, the rock, the curved wall and the plinth are from photos
// on Wikimedia Commons, from five sides. Where it stands and which way it
// faces are from the council's aerial photo of 2025. How tall it is, 7.5 m
// with the plinth, is worked out from those, since only the plaster's 7 m is
// on record. The figures are after their poses, not their faces, and the
// carving on the plinth and the cloaks is left out.
//
// In the group, x is to the right from in front and y is up from the plinth.

const BRONZE = 0x505050;
const CLOAK = 0x5a5a5a;
const ROCK = 0x464646;
const WALL = 0xb6b6b6;
const PLINTH = 0x5a5a5a;
const CAP = 0x686868;
const CARVED = 0x464646;

const FACING = 41;
const PLINTH_TOP = 2.13;

/** They're this much bigger than somebody 1.8 m tall. */
const SIZE = 1.6;

/** A joint, from the group's metres into a figure's. */
const j = (x: number, y: number, z: number): Vec => [
  x / SIZE,
  y / SIZE,
  z / SIZE,
];

const KUPE: Pose = {
  head: j(-0.12, 4.18, -0.3),
  look: [0.8, 0.05, 0.6],
  neck: j(-0.12, 3.9, -0.4),
  chest: j(-0.05, 3.55, -0.4),
  waist: j(0.02, 3.18, -0.38),
  hips: j(0.05, 2.92, -0.4),
  shoulders: [j(-0.42, 3.74, -0.38), j(0.22, 3.86, -0.4)],
  elbows: [j(-0.78, 3.44, -0.3), j(0.42, 4.3, -0.32)],
  wrists: [j(-0.98, 3.24, -0.06), j(0.42, 4.78, -0.26)],
  thighs: [j(-0.1, 2.86, -0.36), j(0.2, 2.86, -0.4)],
  knees: [j(-0.06, 2.24, -0.02), j(0.24, 2.2, -0.3)],
  ankles: [j(0.02, 1.58, 0.0), j(0.26, 1.56, -0.4)],
  toes: [j(0.06, 1.48, 0.3), j(0.3, 1.48, -0.1)],
};

const HINE: Pose = {
  head: j(-0.62, 3.02, 0.36),
  look: [0.62, 0, 0.78],
  neck: j(-0.68, 2.74, 0.3),
  chest: j(-0.68, 2.44, 0.32),
  waist: j(-0.68, 2.06, 0.32),
  hips: j(-0.62, 1.82, 0.32),
  shoulders: [j(-0.98, 2.58, 0.16), j(-0.42, 2.66, 0.44)],
  elbows: [j(-1.18, 2.12, 0.28), j(0.06, 2.8, 0.76)],
  wrists: [j(-0.8, 1.94, 0.56), j(0.5, 2.9, 1.02)],
  thighs: [j(-0.78, 1.78, 0.28), j(-0.5, 1.76, 0.4)],
  knees: [j(-0.9, 1.0, 0.42), j(-0.24, 1.22, 0.72)],
  ankles: [j(-0.88, 0.28, 0.42), j(0.08, 0.6, 0.86)],
  toes: [j(-0.86, 0.18, 0.72), j(0.22, 0.42, 1.08)],
};

const TOHUNGA: Pose = {
  head: j(0.58, 2.5, 0.42),
  look: [0.72, 0.2, 0.66],
  neck: j(0.52, 2.24, 0.32),
  chest: j(0.52, 1.92, 0.24),
  waist: j(0.56, 1.52, 0.14),
  hips: j(0.62, 1.28, 0.1),
  shoulders: [j(0.24, 2.06, 0.34), j(0.86, 2.06, 0.18)],
  elbows: [j(0.34, 1.7, 0.72), j(1.16, 1.72, 0.42)],
  wrists: [j(0.66, 2.06, 0.84), j(0.82, 2.0, 0.8)],
  thighs: [j(0.48, 1.24, 0.18), j(0.78, 1.22, 0.14)],
  knees: [j(0.42, 1.46, 0.88), j(1.18, 1.0, 0.62)],
  ankles: [j(0.3, 0.76, 0.82), j(1.24, 0.24, 0.62)],
  toes: [j(0.24, 0.66, 1.12), j(1.36, 0.1, 0.9)],
};

/** The rock they're on: where each lump stands, how big, and how high. */
const ROCKS: readonly Joint[][] = [
  // Along the front, like a wave, with a carved prow in it.
  [
    [-1.18, 0.08, 0.36, 0.2, 0.26],
    [-0.8, 0.2, 0.6, 0.28, 0.36],
    [-0.1, 0.24, 0.84, 0.32, 0.36],
    [0.5, 0.2, 0.86, 0.26, 0.32],
    [1.16, 0.06, 0.5, 0.16, 0.26],
  ],
  // Up behind them, to where Kupe stands and leans.
  [
    [0.06, 0.05, -0.05, 1.24, 0.8],
    [0.06, 0.7, -0.08, 1.16, 0.74],
    [0.08, 1.36, -0.24, 0.92, 0.5],
    [0.12, 1.5, -0.3, 0.5, 0.3],
  ],
  [
    [-0.94, 0.6, -0.3, 0.42, 0.36],
    [-0.98, 1.8, -0.36, 0.36, 0.3],
    [-0.96, 2.8, -0.34, 0.3, 0.28],
    [-0.98, 3.1, -0.24, 0.22, 0.22],
  ],
  [
    [0.96, 0.4, -0.3, 0.42, 0.32],
    [1.02, 1.5, -0.4, 0.32, 0.24],
    [1.04, 2.1, -0.4, 0.2, 0.2],
  ],
  [
    [0.62, 1.2, -0.56, 0.32, 0.26],
    [0.72, 2.6, -0.62, 0.2, 0.2],
  ],
  // The stone Kupe has his foot on.
  [
    [0.02, 1.0, 0.36, 0.14, 0.14],
    [0.04, 1.22, 0.3, 0.26, 0.24],
    [0.04, 1.42, 0.2, 0.2, 0.22],
  ],
];

/** What they wear: each piece along its hang. */
const CLOTH: readonly Joint[][] = [
  // Kupe's cloak, off his raised arm and down his back.
  [
    [0.42, 4.24, -0.36, 0.14, 0.14],
    [0.42, 3.96, -0.4, 0.24, 0.17],
    [0.5, 3.5, -0.44, 0.24, 0.17],
    [0.54, 2.9, -0.46, 0.2, 0.16],
    [0.56, 2.3, -0.46, 0.16, 0.14],
  ],
  [
    [0.04, 3.1, -0.4, 0.27, 0.2],
    [0.05, 2.86, -0.38, 0.32, 0.24],
    [0.07, 2.42, -0.34, 0.32, 0.24],
  ],
  // Hine's, off her shoulder, and over her arm.
  [
    [-1.06, 2.66, 0.02, 0.14, 0.12],
    [-1.18, 2.1, 0.02, 0.22, 0.17],
    [-1.2, 1.2, 0.06, 0.28, 0.2],
    [-1.18, 0.48, 0.12, 0.34, 0.22],
  ],
  [
    [-1.16, 2.02, 0.44, 0.17, 0.11],
    [-1.18, 1.7, 0.48, 0.2, 0.1],
    [-1.18, 1.36, 0.5, 0.21, 0.1],
  ],
  [
    [-0.64, 1.96, 0.32, 0.26, 0.2],
    [-0.62, 1.72, 0.34, 0.31, 0.23],
    [-0.68, 1.2, 0.36, 0.3, 0.2],
  ],
  // The tohunga's kilt.
  [
    [0.58, 1.66, 0.16, 0.26, 0.2],
    [0.64, 1.3, 0.2, 0.36, 0.3],
    [0.76, 0.84, 0.44, 0.3, 0.26],
  ],
];

/** Their hair, tied up and dressed. */
const HAIR: readonly Joint[][] = [
  [
    [-0.16, 4.3, -0.36, 0.13, 0.14],
    [-0.2, 4.44, -0.44, 0.07, 0.07],
    [-0.22, 4.52, -0.48, 0.05, 0.05],
  ],
  [
    [-0.66, 3.12, 0.3, 0.14, 0.15],
    [-0.74, 2.94, 0.16, 0.13, 0.12],
  ],
  [
    [0.5, 2.62, 0.34, 0.16, 0.17],
    [0.42, 2.42, 0.24, 0.13, 0.13],
  ],
  // The tohunga's beard.
  [
    [0.66, 2.4, 0.52, 0.09, 0.09],
    [0.72, 2.24, 0.6, 0.04, 0.05],
  ],
];

function plinth(s: Spot) {
  /** Eight-sided, wide in front, its back hard against the wall. */
  const plan = (grow: number, y: number): Vec[] =>
    [
      [-1.5, 0],
      [-1.3, 0.62],
      [-0.62, 1.3],
      [0.62, 1.3],
      [1.3, 0.62],
      [1.5, 0],
      [0.95, -0.72],
      [-0.95, -0.72],
    ].map(([x, z]): Vec => [x * grow, y, z * grow]);

  s.use(PLINTH).loft([plan(0.95, -0.4), plan(0.95, 1.98)]);
  s.use(CAP).loft([plan(1.01, 1.98), plan(1.01, PLINTH_TOP)]);
  s.use(CAP).loft([plan(1.18, -0.4), plan(1.18, 0.14)]);
  // Courses of panels, and the carved one let into its front.
  s.use(0x4a4a4a);

  for (const y of [0.76, 1.37]) s.loft([plan(0.954, y), plan(0.954, y + 0.02)]);
  s.use(CARVED).block([-0.5, 0.3, 1.2], [0.5, 1.9, 1.262]);
  s.use(0x525252);

  for (let i = 0; i < 6; i++)
    s.block([-0.42, 0.42 + i * 0.25, 1.24], [0.42, 0.55 + i * 0.25, 1.285]);
}

/** The pale wall that curves round behind them, from the ground up. */
function wall(s: Spot) {
  const [half, deep, thick] = [1.56, 0.92, 0.12];
  const radius = (half * half + deep * deep) / (2 * deep);
  const reach = Math.asin(half / radius);
  const [low, high] = [-0.4, PLINTH_TOP + 3.75];

  const across = Array.from({ length: 15 }, (_, i): Vec[] => {
    const angle = ((i / 14) * 2 - 1) * reach;

    const at = (r: number, y: number): Vec => [
      Math.sin(angle) * r,
      y,
      radius - deep - Math.cos(angle) * r,
    ];

    return [
      at(radius, low),
      at(radius + thick, low),
      at(radius + thick, high),
      at(radius, high),
    ];
  });

  s.use(WALL).loft(across);
}

export const kupeStatue: Monument = {
  id: "kupeStatue",
  name: "Kupe Group",
  site: [1749054, 5427649, 2.86],
  clear: 2.5,
  create() {
    const b = new ModelBuilder();
    const cast = new ModelBuilder();
    const base = new Spot(b, { at: [-0.28, 0, 0.16], facing: FACING });
    plinth(base);
    wall(base);

    const on: Vec = [-0.28, PLINTH_TOP, 0.16];
    const rock = new Spot(b, { at: on, facing: FACING });
    rock.use(ROCK);

    ROCKS.forEach((joints, i) =>
      rock.limb(joints, { sides: 7, side: i ? [1, 0, 0.12] : [0, 1, 0.1] })
    );

    const group = new Spot(cast, { at: on, facing: FACING });
    group.use(CLOAK);

    for (const piece of CLOTH)
      group.limb(piece, { sides: 9, side: [1, 0, 0.1], round: false });
    group.use(BRONZE);

    for (const piece of HAIR) group.limb(piece, { sides: 8 });

    const figures = new Spot(cast, { at: on, facing: FACING, size: SIZE });
    figures.use(BRONZE);

    for (const pose of [KUPE, HINE, TOHUNGA])
      person(figures, pose, { heavy: 1.2 });

    // Kupe's spear point and feather, and the tohunga's paddle.
    group.use(BRONZE).limb(
      [
        [0.42, 4.8, -0.24, 0.05],
        [0.42, 5.06, -0.23, 0.05],
        [0.42, 5.1, -0.23, 0.075],
        [0.42, 5.26, -0.22, 0.07],
        [0.42, 5.4, -0.22, 0.02],
      ],
      { sides: 7 }
    );
    group.limb(
      [
        [-0.2, 4.44, -0.44, 0.015, 0.02],
        [-0.06, 4.66, -0.38, 0.02, 0.05],
        [0.06, 4.82, -0.32, 0.015, 0.03],
      ],
      { sides: 5 }
    );
    group.bar([0.76, 0.86, 0.94], [0.74, 2.16, 0.88], 0.042, 7);
    group.limb(
      [
        [0.76, 0.42, 0.98, 0.1, 0.03],
        [0.76, 0.56, 0.97, 0.16, 0.035],
        [0.76, 0.78, 0.96, 0.15, 0.035],
        [0.76, 0.92, 0.95, 0.05, 0.035],
      ],
      { sides: 8 }
    );

    return finished(b, cast, 20);
  },
};

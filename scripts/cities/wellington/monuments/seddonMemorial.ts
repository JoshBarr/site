import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { widthOf } from "../civic/letters";
import { person, STANDING, type Pose } from "./figures";
import { curve, finished, FlatLetters, Spot } from "./forms";
import type { Monument } from "./types";

// The Seddon Memorial at the top of Bolton Street Cemetery, by John Campbell,
// of 1910: a granite column over the premier's tomb, with a mourning woman in
// bronze on top.
//
// The steps, the plan and which way it faces are from the council's aerial
// photo of 2025. The pedestal, the column and the capital are from photos on
// Wikimedia Commons (2006 to 2026) and are as high as was reported when it was
// built: 16 feet for the pedestal and 33 for the column. The figure is from
// three of those photos and is 8 feet 6, as Heritage New Zealand has it.
//
// The capital's leaves and the garlands are simpler than they are. The smaller
// inscriptions are blank, and the way down to the vault on the east is left
// out, as the scene's ground is flat there.
//
// z is toward the road and the gates, on the west.

const FACING = 270;

const GRANITE = 0xa2a2a2;
const COURSE = 0x9f9f9f;
const STEP = 0x949494;
const CARVED = 0xacacac;
const MARBLE = 0xc4c4c4;
const LETTER = 0x4a4a4a;
const BRONZE = 0x424242;

/** The top of the pedestal, the shaft and the capital, m. */
const PEDESTAL = 4.9;
const SHAFT = 13.5;
const CAPITAL = 14.85;

/** Her head bowed, a scroll held out in one hand and a wreath in the other. */
const MOURNING: Pose = {
  ...STANDING,
  head: [0.0, 1.64, 0.1],
  look: [0.1, -0.42, 0.9],
  neck: [0, 1.47, -0.01],
  chest: [0, 1.29, 0.01],
  elbows: [
    [-0.31, 1.18, -0.02],
    [0.31, 1.14, 0.02],
  ],
  wrists: [
    [-0.43, 1.3, 0.16],
    [0.42, 0.92, 0.12],
  ],
  toes: [
    [-0.1, 0.05, 0.2],
    [0.1, 0.05, 0.14],
  ],
};

function pedestal(b: ModelBuilder) {
  const s = new Spot(b, { facing: FACING });
  s.use(STEP);

  for (const [y, half] of [
    [-0.4, 3.55],
    [0.47, 2.95],
    [0.94, 2.38],
  ])
    s.stack([
      [y, half],
      [y < 0 ? 0.47 : y + 0.47, half],
    ]);

  s.use(GRANITE).stack([
    [1.4, 1.96],
    [1.86, 1.92],
    [1.95, 1.78],
    [3.15, 1.66],
    [3.18, 1.8],
    [3.42, 1.8],
    [3.5, 1.56],
    [4.55, 1.45],
    [4.62, 1.66],
    [PEDESTAL, 1.62],
  ]);

  // Buttresses at the corners, with a scroll on each.
  for (const turn of [45, 135, 225, 315]) {
    const corner = new Spot(b, { facing: FACING + turn });
    corner.use(GRANITE).stack([
      [1.4, 0.5, 0.75, 0, 2.2],
      [1.86, 0.48, 0.72, 0, 2.2],
      [1.95, 0.42, 0.6, 0, 2.2],
      [3.15, 0.38, 0.45, 0, 2.2],
      [3.18, 0.45, 0.6, 0, 2.2],
      [3.5, 0.45, 0.6, 0, 2.2],
    ]);

    const profile: readonly (readonly [number, number])[] = [
      [1.5, 3.5],
      [2.56, 3.5],
      [2.72, 3.62],
      [2.75, 3.8],
      [2.62, 3.95],
      [2.42, 3.98],
      [2.22, 4.12],
      [2.22, 4.34],
      [2.42, 4.52],
      [2.62, 4.66],
      [2.56, 4.92],
      [1.5, 4.92],
    ];

    corner.use(CARVED).loft(
      [-0.28, 0.28].map((x) => profile.map(([z, y]): Vec => [x, y, z])),
      { hollow: true }
    );
    corner.stack([
      [4.6, 0.36, 0.5, 0, 2.1],
      [4.94, 0.42, 0.62, 0, 2.1],
    ]);
  }

  // On each side a garland between two ribbons, and a tablet under it.
  for (const turn of [0, 90, 180, 270]) {
    const side = new Spot(b, { facing: FACING + turn });
    side.use(CARVED);

    side.limb(
      curve(
        [
          [-0.72, 4.42, 1.5],
          [-0.4, 4.1, 1.58],
          [0, 3.98, 1.61],
          [0.4, 4.1, 1.58],
          [0.72, 4.42, 1.5],
        ],
        6
      ).map(([x, y, z], i) => [
        x,
        y,
        z,
        0.06 + 0.075 * Math.sin((i / 6) * Math.PI),
      ]),
      { sides: 6 }
    );

    for (const x of [-0.74, 0.74]) {
      side.limb(
        [
          [x, 4.4, 1.5, 0.035],
          [x, 4.02, 1.56, 0.045],
          [x, 3.86, 1.58, 0.09],
          [x, 3.76, 1.58, 0.03],
        ],
        { sides: 5, side: [1, 0, 0] }
      );
      side.limb(
        [
          [x, 4.42, 1.5, 0.05],
          [x * 1.45, 4.44, 1.51, 0.08],
          [x * 1.62, 4.26, 1.52, 0.03],
        ],
        { sides: 5 }
      );
    }

    side.use(MARBLE).stack([
      [2.2, 0.92, 0.1, 0, 1.72],
      [2.92, 0.92, 0.1, 0, 1.66],
    ]);
  }

  const size = 0.24;
  b.use(LETTER);
  new Spot(new FlatLetters(b), { facing: FACING }).letters(
    "SEDDON",
    [(-widthOf("SEDDON") * size) / 2, 2.44, 1.805],
    { size, weight: 0.14, depth: 0.03 }
  );
}

function column(b: ModelBuilder) {
  const s = new Spot(b, { facing: FACING });
  s.use(CARVED).stack([
    [PEDESTAL, 1.1],
    [5.12, 1.1],
    [5.14, 1.14],
    [5.28, 1.14],
    [5.32, 1.0],
    [5.52, 0.86],
    [5.54, 0.9],
    [5.66, 0.9],
    [5.7, 0.76],
  ]);

  const courses = 11;
  const wide = (y: number) => 0.76 - ((y - 5.7) / (SHAFT - 5.7)) * 0.16;

  for (let i = 0; i < courses; i++) {
    const [from, to] = [i, i + 1].map(
      (k) => 5.7 + ((SHAFT - 5.7) * k) / courses
    );

    s.use(i % 2 ? COURSE : GRANITE).stack([
      [from, wide(from)],
      [to, wide(to)],
    ]);
  }

  // The capital: a bell, scrolls at its corners, and a lid that curves in.
  s.use(CARVED).stack([
    [SHAFT, 0.66],
    [SHAFT + 0.07, 0.66],
    [SHAFT + 0.09, 0.6],
    [SHAFT + 0.55, 0.64],
    [SHAFT + 0.95, 0.76],
    [SHAFT + 1.12, 0.84],
  ]);

  for (const turn of [45, 135, 225, 315]) {
    const corner = new Spot(b, { facing: FACING + turn });
    corner.limb(
      [
        [-0.13, SHAFT + 0.86, 1.16, 0.2],
        [0.13, SHAFT + 0.86, 1.16, 0.2],
      ],
      { sides: 9, round: false }
    );
    corner.limb(
      [
        [0, SHAFT + 0.1, 0.84, 0.16, 0.05],
        [0, SHAFT + 0.45, 0.96, 0.2, 0.06],
        [0, SHAFT + 0.62, 1.12, 0.1, 0.05],
      ],
      { sides: 6, side: [1, 0, 0] }
    );
  }

  for (const turn of [0, 90, 180, 270]) {
    const side = new Spot(b, { facing: FACING + turn });

    for (const lean of [-0.22, -0.11, 0, 0.11, 0.22])
      side.limb(
        [
          [lean * 0.5, SHAFT + 0.12, 0.62, 0.03, 0.03],
          [lean * 1.3, SHAFT + 0.5 - Math.abs(lean) * 0.6, 0.72, 0.06, 0.04],
        ],
        { sides: 4, side: [1, 0, 0] }
      );

    for (const x of [-0.13, 0.13])
      side.limb(
        [
          [x, SHAFT + 0.92, 0.74, 0.11],
          [x, SHAFT + 0.92, 0.9, 0.11],
        ],
        { sides: 7, round: false }
      );
  }

  const lid: readonly (readonly [number, number])[] = [
    [-0.94, 1.08],
    [-0.5, 0.88],
    [0, 0.82],
    [0.5, 0.88],
    [0.94, 1.08],
  ];

  s.loft(
    [
      [SHAFT + 1.08, 0.94],
      [CAPITAL - 0.1, 1.03],
      [CAPITAL, 1.05],
    ].map(([y, k]) =>
      [0, 90, 180, 270].flatMap((turn) => {
        const angle = (turn * Math.PI) / 180;

        return lid.map(([x, z]): Vec => [
          (Math.cos(angle) * x + Math.sin(angle) * z) * k,
          y,
          (Math.cos(angle) * z - Math.sin(angle) * x) * k,
        ]);
      })
    ),
    { hollow: true }
  );
  s.use(GRANITE).stack([
    [CAPITAL - 0.02, 0.62],
    [CAPITAL + 0.3, 0.58],
  ]);
}

/** Bronze, facing east over the city, away from the road. */
function mourner(cast: ModelBuilder) {
  const s = new Spot(cast, {
    at: [0, CAPITAL + 0.36, 0],
    facing: FACING - 180,
    size: 1.44,
  });

  s.use(BRONZE).stack([
    [-0.06, 0.32],
    [0.02, 0.32],
  ]);
  person(s, MOURNING, { without: ["legs"] });

  // Her skirts, and the shawl drawn across and bunched at her hip.
  s.turned(
    [
      [0.02, 0.27, 0.24, 0, -0.03],
      [0.3, 0.23, 0.2, 0, -0.02],
      [0.7, 0.2, 0.17],
      [0.98, 0.17, 0.13],
      [1.12, 0.15, 0.115],
    ],
    27,
    { folds: 9, deep: 0.07 }
  );
  s.limb(
    [
      [-0.2, 0.62, 0.1, 0.09, 0.05],
      [-0.05, 0.84, 0.14, 0.13, 0.06],
      [0.14, 1.0, 0.1, 0.14, 0.08],
      [0.24, 1.06, -0.06, 0.13, 0.1],
      [0.12, 0.98, -0.2, 0.17, 0.09],
      [-0.12, 0.86, -0.19, 0.17, 0.07],
    ],
    { sides: 8, side: [0, 1, 0] }
  );
  s.limb(
    [
      [-0.2, 1.42, -0.06, 0.1, 0.06],
      [0, 1.3, -0.13, 0.17, 0.07],
      [0.1, 1.08, -0.16, 0.2, 0.09],
      [0.12, 0.8, -0.2, 0.19, 0.09],
      [0.1, 0.42, -0.2, 0.1, 0.05],
    ],
    { sides: 8, side: [1, 0, 0] }
  );
  // Her hair, in a knot.
  s.ball([0, 1.69, 0.02], [0.098, 0.09, 0.11], 8, 5);
  s.ball([0, 1.7, -0.1], [0.05, 0.05, 0.05], 6, 4);

  s.bar([-0.58, 1.34, 0.12], [-0.34, 1.36, 0.28], 0.045, 7);

  const wreath = Array.from({ length: 11 }, (_, i): Vec => {
    const angle = (i / 10) * Math.PI * 2;

    return [
      0.5 + Math.cos(angle) * 0.05,
      0.74 + Math.cos(angle) * 0.17,
      0.14 + Math.sin(angle) * 0.18,
    ];
  });

  s.limb(
    wreath.map(([x, y, z]) => [x, y, z, 0.045]),
    { sides: 5, round: false }
  );
}

export const seddonMemorial: Monument = {
  id: "seddonMemorial",
  name: "Seddon Memorial",
  site: [1748382.8, 5428698.5, 53.4],
  // The council's own lump of it.
  gone: [
    {
      outline: [
        [-4.3, -4.0],
        [4.1, -4.0],
        [4.1, 4.0],
        [-4.3, 4.0],
      ],
      high: 16.4,
    },
  ],
  clear: 8,
  create() {
    const b = new ModelBuilder();
    const cast = new ModelBuilder();
    pedestal(b);
    column(b);
    mourner(cast);

    return finished(b, cast);
  },
};

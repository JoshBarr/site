import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { widthOf } from "../civic/letters";
import { person, STANDING, type Pose } from "./figures";
import { finished, FlatLetters, Spot, type Level } from "./forms";
import type { Monument } from "./types";

// Queen Victoria, by Alfred Drury, of 1905, between Kent and Cambridge
// Terraces: a bronze of 3.05 m on a granite plinth of 4.1 m.
//
// Those sizes are Public Art Heritage Aotearoa's. The steps, the plinth's plan
// and which way she faces, from where the orb is, are from the council's
// aerial photo of 2025. The plinth's front and her robes are from Michal
// Klajban's photo on Wikimedia Commons, a closer one on the Sculpture Trust's
// page, and one of her twin in Portsmouth, off the same mould.
//
// The three reliefs are only roughly as crowded as they are, two of them
// guessed from the one that shows, and her face isn't a likeness. The steps go
// down further on the east than in life, where the scene's ground falls.
//
// z is toward Kent Terrace, the way she looks.

const FACING = 115;

const GRANITE = 0xa8a8a8;
const EDGE = 0xb2b2b2;
const PAVING = 0x858585;
const BRONZE = 0x424242;
const RELIEF = 0x4c4c4c;
const RAISED = 0x5a5a5a;

/** Where the plinth starts and stops, m. */
const FOOT = 0.62;
const TOP = FOOT + 4.1;

const REGAL: Pose = {
  ...STANDING,
  head: [0, 1.66, 0.04],
  look: [-0.06, -0.06, 1],
  shoulders: [
    [-0.21, 1.41, -0.02],
    [0.21, 1.41, -0.02],
  ],
  elbows: [
    [-0.34, 1.12, 0.0],
    [0.34, 1.14, 0.1],
  ],
  wrists: [
    [-0.37, 1.0, 0.22],
    [0.3, 1.17, 0.31],
  ],
};

function plinth(b: ModelBuilder) {
  const s = new Spot(b, { facing: FACING });
  s.use(PAVING);
  s.stack([
    [-1.9, 3.36],
    [0.2, 3.36],
  ]);
  s.stack([
    [0.2, 3.0],
    [0.41, 3.0],
  ]);
  s.stack([
    [0.41, 2.62],
    [FOOT, 2.62],
  ]);

  s.use(GRANITE).stack([
    [FOOT, 1.72],
    [FOOT + 0.42, 1.72],
    [FOOT + 0.5, 1.62],
    [FOOT + 0.6, 1.5],
    [FOOT + 0.72, 1.36],
    [FOOT + 3.2, 1.26],
  ]);
  s.use(EDGE).stack([
    [FOOT + 3.2, 1.29],
    [FOOT + 3.26, 1.29],
    [FOOT + 3.28, 1.24],
    [FOOT + 3.45, 1.25],
    [FOOT + 3.62, 1.44],
    [FOOT + 3.66, 1.58],
    [FOOT + 3.78, 1.6],
    [FOOT + 3.8, 1.74],
    [FOOT + 3.88, 1.76],
    [TOP - 0.14, 1.3],
    [TOP - 0.13, 1.08],
    [TOP, 1.06],
  ]);

  // On the front, her titles, and her arms in a wreath over them.
  s.use(BRONZE).stack([
    [FOOT + 1.0, 0.72, 0.06, 0, 1.34],
    [FOOT + 2.92, 0.72, 0.06, 0, 1.26],
  ]);
  b.use(RAISED);
  const flat = new Spot(new FlatLetters(b), { facing: FACING });

  ["VICTORIA", "REGINA", "ET", "IMPERATRIX", "1837-1901"].forEach((line, i) => {
    const size = i < 4 ? 0.16 : 0.12;
    const y = FOOT + 2.6 - i * 0.33;

    flat.letters(
      line,
      [(-widthOf(line) * size) / 2, y, 1.4 - (y - FOOT - 1) * 0.04],
      {
        size,
        weight: 0.14,
        depth: 0.01,
      }
    );
  });

  const arms: Vec = [0, FOOT + 3.42, 1.42];
  s.use(BRONZE).ball(arms, [0.24, 0.3, 0.14], 8, 5);

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    s.ball(
      [
        arms[0] + Math.sin(angle) * 0.34,
        arms[1] + Math.cos(angle) * 0.38,
        arms[2] - 0.03 + Math.cos(angle) * 0.08,
      ],
      [0.13, 0.13, 0.08],
      5,
      3
    );
  }

  // The reliefs on the other sides, of people in rows.
  for (const turn of [90, 180, 270]) {
    const side = new Spot(b, { facing: FACING + turn });
    side.use(RELIEF).stack([
      [FOOT + 0.95, 0.74, 0.05, 0, 1.33],
      [FOOT + 3.0, 0.74, 0.05, 0, 1.25],
    ]);
    side.use(BRONZE);

    for (let i = 0; i < 5; i++) {
      const x = -0.54 + i * 0.27;
      const y = FOOT + 2.5 - ((i * 7 + turn / 90) % 3) * 0.13;
      side.limb(
        [
          [x, FOOT + 1.02, 1.38, 0.13, 0.04],
          [x + 0.02, y - 0.5, 1.33, 0.1, 0.06],
          [x, y, 1.32, 0.12, 0.05],
        ],
        { sides: 6, side: [1, 0, 0] }
      );
      side.ball([x, y + 0.18, 1.33], [0.075, 0.1, 0.07], 6, 4);
    }
  }
}

function queen(cast: ModelBuilder) {
  const s = new Spot(cast, {
    at: [0, TOP + 0.25, 0],
    facing: FACING,
    size: 1.5,
  });

  s.use(BRONZE).stack([
    [-0.17, 0.46, 0.44, 0, 0.02],
    [-0.09, 0.46, 0.44, 0, 0.02],
    [-0.08, 0.4, 0.4, 0, 0.02],
    [0, 0.4, 0.4, 0, 0.02],
  ]);
  person(s, REGAL, { without: ["legs"], heavy: 1.12 });

  s.turned(
    [
      [0, 0.34, 0.34, 0, 0.04],
      [0.35, 0.29, 0.29, 0, 0.04],
      [0.75, 0.24, 0.23, 0, 0.03],
      [1.0, 0.19, 0.16, 0, 0.02],
      [1.12, 0.155, 0.125, 0, 0.01],
    ],
    30,
    { folds: 10, deep: 0.05 }
  );

  // The robe, wide over her arms and spread behind her past the step.
  const robe: Level[] = [
    [-0.2, 0.62, 0.52, 0.02, -0.24],
    [-0.1, 0.56, 0.46, 0.01, -0.2],
    [0.12, 0.49, 0.36, 0, -0.13],
    [0.6, 0.45, 0.31, 0, -0.1],
    [1.0, 0.42, 0.25, 0, -0.07],
    [1.22, 0.36, 0.2, 0, -0.05],
    [1.38, 0.26, 0.14, 0, -0.04],
    [1.48, 0.12, 0.09, 0, -0.03],
  ];

  s.turned(robe, 33, { folds: 11, deep: 0.05 });

  // Its edges, falling from her wrists on either side of the gown.
  for (const [x, lean] of [
    [-0.36, -0.04],
    [0.34, 0.03],
  ])
    s.limb(
      [
        [x, 1.12, 0.16, 0.08, 0.05],
        [x + lean * 0.5, 0.75, 0.2, 0.11, 0.06],
        [x + lean, 0.3, 0.2, 0.12, 0.06],
        [x + lean * 2, -0.14, 0.22, 0.15, 0.07],
      ],
      { sides: 7, side: [1, 0, 0] }
    );

  // Her veil, and the crown on it.
  s.limb(
    [
      [0, 1.74, -0.01, 0.1, 0.1],
      [0, 1.64, -0.035, 0.125, 0.1],
      [0, 1.5, -0.05, 0.16, 0.09],
      [0, 1.38, -0.09, 0.2, 0.08],
    ],
    { sides: 9, side: [1, 0, 0] }
  );
  s.turned(
    [
      [1.755, 0.082, 0.09, 0, 0.02],
      [1.785, 0.088, 0.096, 0, 0.02],
      [1.81, 0.076, 0.084, 0, 0.02],
      [1.85, 0.05, 0.056, 0, 0.02],
      [1.865, 0.014, 0.014, 0, 0.02],
      [1.9, 0.02, 0.02, 0, 0.02],
    ],
    10
  );

  s.bar([-0.32, 0.78, 0.3], [-0.42, 1.44, 0.18], 0.016, 5);
  s.ball([-0.425, 1.48, 0.175], [0.034, 0.055, 0.034], 6, 4);

  // The orb, with Victory standing on it, one arm up and her wings out.
  s.ball([0.3, 1.27, 0.37], [0.092, 0.09, 0.092], 9, 6);
  s.limb(
    [
      [0.3, 1.35, 0.37, 0.045],
      [0.3, 1.45, 0.37, 0.028],
      [0.3, 1.54, 0.37, 0.034],
      [0.3, 1.6, 0.37, 0.016],
    ],
    { sides: 6 }
  );
  s.ball([0.3, 1.63, 0.37], [0.022, 0.028, 0.024], 5, 4);
  s.bar([0.275, 1.56, 0.37], [0.24, 1.72, 0.39], 0.011, 4);

  for (const side of [-1, 1])
    s.slab(
      [
        [0.3 + side * 0.015, 1.57, 0.345],
        [0.3 + side * 0.13, 1.64, 0.31],
        [0.3 + side * 0.12, 1.55, 0.31],
        [0.3 + side * 0.02, 1.47, 0.345],
      ],
      [0, 0, 0.012]
    );
}

export const queenVictoria: Monument = {
  id: "queenVictoria",
  name: "Queen Victoria Monument",
  site: [1749301, 5426935, 5.47],
  clear: 4,
  create() {
    const b = new ModelBuilder();
    const cast = new ModelBuilder();
    plinth(b);
    queen(cast);

    return finished(b, cast);
  },
};

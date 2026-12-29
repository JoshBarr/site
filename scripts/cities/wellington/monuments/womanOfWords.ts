import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { person, type Pose, STANDING } from "./figures";
import { finished, type Level, Spot } from "./forms";
import type { Monument } from "./types";

// Woman of Words in Midland Park on Lambton Quay, by Virginia King, of 2013:
// Katherine Mansfield in steel plate, twice as large as life, cut all over
// with lines she wrote and lit from inside.
//
// She's from photos on Wikimedia Commons from three sides, by day and at
// night, and where she stands and faces is from the council's aerial photo of
// 2025. She's 3.4 m tall, by the people beside her. The words are only their
// lines here.
//
// She isn't on the list, but she's the best known statue on Lambton Quay.
//
// In front of her, x is to the right and z is toward you.

const STEEL = 0x9c9c9c;
const WORDS = 0x7a7a7a;
const HAIR = 0x868686;
const PEBBLES = 0x6e6e6e;

/** What's thrown up at her at night, besides the light inside. */
const GLOW = 0x202020;

const FACING = 296;
const SIZE = 1.9;

const POSE: Pose = {
  ...STANDING,
  shoulders: [
    [-0.165, 1.41, 0],
    [0.165, 1.41, 0],
  ],
  elbows: [
    [-0.2, 1.14, 0.03],
    [0.2, 1.13, -0.02],
  ],
  wrists: [
    [-0.11, 0.93, 0.19],
    [0.17, 0.89, 0.11],
  ],
};

/** Her skirt and her jacket, from the hem up. */
const SKIRT: readonly Level[] = [
  [0, 0.63, 0.62],
  [0.35, 0.56, 0.54],
  [0.8, 0.45, 0.42],
  [1.25, 0.33, 0.31],
  [1.62, 0.265, 0.25],
  [1.9, 0.225, 0.2],
];

const JACKET: readonly Level[] = [
  [1.88, 0.262, 0.236],
  [1.98, 0.245, 0.215],
  [2.1, 0.215, 0.18],
  [2.4, 0.27, 0.215],
  [2.62, 0.3, 0.19],
  [2.74, 0.24, 0.15],
  [2.8, 0.12, 0.11],
];

/** As wide and deep as `levels` are at a height between them. */
function sizeAt(levels: readonly Level[], y: number): Level {
  const next = levels.findIndex((level) => level[0] >= y);
  const over = levels[Math.max(next, 1)];
  const under = levels[Math.max(next, 1) - 1];
  const t = (y - under[0]) / (over[0] - under[0]);
  const deep = (level: Level) => level[2] ?? level[1];

  return [
    y,
    under[1] + (over[1] - under[1]) * t,
    deep(under) + (deep(over) - deep(under)) * t,
  ];
}

export const womanOfWords: Monument = {
  id: "womanOfWords",
  name: "Woman of Words",
  site: [1748750.7, 5428412.5, 1.56],
  clear: 2,
  create() {
    const b = new ModelBuilder();
    const cast = new ModelBuilder();
    const s = new Spot(b, { facing: FACING });
    s.use(PEBBLES).block([-0.8, -0.4, -0.8], [0.8, 0.05, 0.8]);

    // Plate with a line of words cut through it, and plate again. How much
    // shows changes from word to word, and there's less light up in the jacket.
    const rows = (
      levels: readonly Level[],
      count: number,
      sides: number,
      lit: number
    ) => {
      const [low, high] = [levels[0][0], levels[levels.length - 1][0]];

      const ring = (y: number) => {
        const [, w, d = w] = sizeAt(levels, y);

        return Array.from({ length: sides + 1 }, (_, i) => {
          const angle = (i / sides) * Math.PI * 2;

          return s.at([Math.sin(angle) * w, y, Math.cos(angle) * d]);
        });
      };

      for (let i = 0; i < count; i++) {
        const y = (k: number) => low + ((high - low) * (i + k)) / count;
        const [plate, cut, next] = [ring(y(0)), ring(y(0.5)), ring(y(1))];
        const inside = s.at([0, y(0.5), 0]);

        for (let k = 0; k < sides; k++) {
          s.use(STEEL, GLOW);
          b.quad(inside, plate[k], plate[k + 1], cut[k + 1], cut[k]);

          const word = [1, 0.62, 0.86, 0.3][
            (i * 7 + k * 5 + ((i * k) % 3)) % 4
          ];

          s.use(WORDS, Math.round(lit * word) * 0x010101);
          b.quad(inside, cut[k], cut[k + 1], next[k + 1], next[k]);
        }
      }
    };

    const lifted = SKIRT.map(([y, ...rest]): Level => [y + 0.05, ...rest]);
    rows(lifted, 28, 16, 0x98);
    rows(JACKET, 13, 14, 0x50);

    // The seams down her skirt, and her collar.
    s.use(STEEL, GLOW);

    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;

      s.wire(
        lifted.map(([y, w, d = w]) => [
          Math.sin(angle) * w,
          y,
          Math.cos(angle) * d,
        ]),
        0.014,
        4
      );
    }

    for (const side of [-1, 1])
      s.slab(
        [
          [side * 0.02, 2.5, 0.235],
          [side * 0.15, 2.7, 0.18],
          [side * 0.13, 2.86, 0.08],
          [side * 0.07, 2.84, 0.12],
        ],
        [0, 0.01, 0.02]
      );

    const figure = new Spot(cast, { facing: FACING, size: SIZE });
    figure.use(STEEL, GLOW);
    person(figure, POSE, { without: ["torso", "legs", "head"], heavy: 0.95 });

    // Her face, as plain as the photos show it, looking a little down.
    const face = new Spot(cast, { facing: FACING });
    face.use(STEEL, GLOW).turned(
      [
        [2.72, 0.1, 0.095, 0, 0.01],
        [2.9, 0.088, 0.088, 0, 0.02],
        [2.905, 0.045, 0.055, 0, 0.1],
        [2.94, 0.085, 0.105, 0, 0.085],
        [3.04, 0.128, 0.15, 0, 0.06],
        [3.15, 0.145, 0.175, 0, 0.045],
        [3.24, 0.145, 0.18, 0, 0.04],
      ],
      14
    );
    face.limb(
      [
        [0, 3.15, 0.215, 0.013],
        [0, 3.065, 0.235, 0.022],
      ],
      { sides: 5 }
    );
    face.use(0x5a5a5a);

    for (const x of [-0.055, 0.055])
      face.ball([x, 3.13, 0.2], [0.028, 0.011, 0.02], 7, 4);
    face.ball([0, 2.99, 0.2], [0.035, 0.011, 0.018], 7, 4);

    // Her bob, cut square at the jaw with a fringe.
    const hair = new Spot(cast, { at: [0, 0, 0], facing: FACING });
    hair.use(HAIR, GLOW).turned(
      [
        [2.98, 0.15, 0.09, 0, -0.07],
        [3.0, 0.195, 0.14, 0, -0.05],
        [3.12, 0.21, 0.165, 0, -0.045],
        [3.19, 0.205, 0.175, 0, -0.04],
        [3.2, 0.2, 0.225, 0, 0.012],
        [3.29, 0.175, 0.205, 0, 0.01],
        [3.35, 0.12, 0.14, 0, 0.005],
        [3.38, 0.04, 0.05, 0, 0],
      ],
      16
    );

    return finished(b, cast);
  },
};

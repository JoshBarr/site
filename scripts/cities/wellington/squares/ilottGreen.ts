import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { bench, groundOf, planting, within } from "./civicParts";

// Jack Ilott Green, still a green at the end of 2026: the lawn, the asphalt
// bay and paths edged in brick, the beds round it, and what was left standing
// of the brick hall at its corner when the rest was pulled down.
//
// The outlines and the benches are OpenStreetMap's, over the council's aerial
// photo of 2025.
// The ruin is off three photos on Wikimedia Commons ("Remains of the building
// at Jack Ilott Green"): tiled floors with a step down to the footpath, stumps
// of wall along Harris Street, and one tall pilaster with ivy on it.
//
// Guessed: how high each stump is, where along Jervois Quay the pilaster
// stands, which way the benches face, and what's in the beds. The World Cup sculpture is of players, so
// only the rock it stands on is here; "The Four Winds" is left out too, as no
// photo of it was to be found.

const ground = groundOf("civicSquare");

const BEDS: Plan[][] = [
  // East of the path.
  [
    [-108.6, -295.6],
    [-98.9, -299.4],
    [-97.1, -305.3],
    [-97.3, -313.9],
    [-101, -312.9],
    [-104.9, -307],
    [-105.2, -302.5],
    [-106.9, -299.2],
  ],
  // Under the terrace.
  [
    [-116.9, -333.9],
    [-116.7, -336.3],
    [-104.1, -335],
    [-95.6, -334.2],
    [-96.4, -326],
    [-100.5, -329.5],
    [-106, -332.7],
    [-110.6, -334.1],
  ],
  // Along the walk.
  [
    [-130, -290.5],
    [-136.9, -306.6],
    [-134.8, -314],
    [-133.6, -316.5],
    [-133.4, -308],
    [-131.3, -305.6],
    [-131, -301.3],
    [-125.5, -294.8],
    [-124, -290],
  ],
];

/** The hall's walls on Harris Street, in the order they come from the corner. */
const STUMPS: [from: Plan, to: Plan, tall: number[]][] = [
  [
    [-104.2, -284.9],
    [-108.6, -283],
    [1.15, 0.75, 0.95],
  ],
  [
    [-109, -282.9],
    [-113.7, -280.9],
    [0.8, 0.5, 0.55],
  ],
  [
    [-116, -279.9],
    [-118.4, -278.9],
    [0.6, 0.9],
  ],
  [
    [-120.6, -278],
    [-123.9, -276.6],
    [1.05, 0.9],
  ],
];

/** The benches, and the bearing each faces. */
const BENCHES: [at: Plan, facing: number][] = [
  [[-105.3, -295.6], 83],
  [[-118.4, -290], 24],
  [[-122.4, -288.5], 24],
  [[-106.4, -286.2], 203],
  [[-110.2, -284.8], 203],
  [[-113.7, -283.6], 204],
  [[-132.7, -317.4], 83],
  [[-132.5, -309], 83],
  [[-130.2, -302.9], 83],
];

export const ilottGreen: Monument[] = [
  (() => {
    const MIDDLE: Plan = [-112, -305];

    return {
      id: "ilottGreen",
      name: "Jack Ilott Green",
      site: Shore.site(MIDDLE),
      create() {
        const s = new Shore(MIDDLE);
        const { b } = s;
        const any = chance(51);

        for (const [from, to, tall] of STUMPS) {
          s.use(0x9c9c9c).bar(
            [from, to],
            [-0.24, 0.24],
            [(i) => ground([from, to][i]) - 0.3, (i) => ground([from, to][i])],
            [0, 0.32]
          );

          for (const [i, top] of tall.entries()) {
            const [p, q] = [
              between(from, to, i / tall.length),
              between(from, to, (i + 0.96) / tall.length),
            ];

            // Broken off, so it's uneven along the top.
            const ends = [
              top * (0.8 + 0.3 * any()),
              top * (0.75 + 0.3 * any()),
            ];

            s.use((0x5c + Math.floor(any() * 0x10)) * 0x10101).bar(
              [p, between(p, q, 0.5), q],
              [-0.17, 0.17],
              [ground(p), ground(p)],
              [0.25, top]
            );
            s.use(0x6c6c6c)
              .post(
                between(p, q, 0.15),
                ground(p),
                ends[0] + 0.25,
                0.42,
                [0.92, -0.4]
              )
              .post(
                between(p, q, 0.85),
                ground(q),
                ends[1] + 0.1,
                0.38,
                [0.92, -0.4]
              );
          }
        }

        // The step at the hall's door, painted white once, and its jambs.
        const sill: Plan[] = [
          [-103.3, -285.3],
          [-101, -286.2],
          [-99.9, -287.8],
        ];

        s.use(0xa6a6a6).bar(
          sill,
          [-0.35, 0.2],
          [0.9, (i) => ground(sill[i])],
          [0, 0.16]
        );

        const jambs: [at: Plan, tall: number][] = [
          [[-103.9, -285.1], 1.2],
          [[-99.7, -288.6], 1.05],
        ];

        for (const [p, tall] of jambs) {
          // Broken brick, wider at the foot.
          s.use(0x707070).post(
            p,
            ground(p) - 0.2,
            tall * 0.5,
            0.95,
            [0.9, -0.4]
          );
          s.use(0x666666).post(p, ground(p) - 0.2, tall, 0.55, [0.6, -0.8]);
        }

        // South of it on Jervois Quay, a low wall and the tall pilaster.
        const low: Plan[] = [
          [-99.5, -290.4],
          [-98.7, -296.2],
        ];

        s.use(0x9c9c9c).bar(
          low,
          [-0.2, 0.2],
          [1, (i) => ground(low[i])],
          [0, 0.45]
        );

        const pier: Plan = [-98.6, -297];
        const foot = ground(pier);
        s.use(0x5e5e5e).post(pier, foot - 0.2, 3, 0.62, [0.13, -0.99]);
        s.use(0x585858);

        for (const off of [-0.2, 0, 0.2])
          s.post([pier[0] + 0.33, pier[1] + off], foot - 0.2, 2.75, 0.12);

        s.use(0x7e7e7e).post(
          [-98.45, -296.5],
          foot - 0.2,
          2.85,
          0.36,
          [0.13, -0.99]
        );
        // The ivy.
        s.use(0x343434);

        for (let i = 0; i < 9; i++) {
          const up = 0.4 + i * 0.32;
          const r = 0.26 + 0.12 * any();

          const p: Plan = [
            pier[0] - 0.25 + 0.3 * any(),
            pier[1] - 0.42 + 0.2 * any(),
          ];

          b.cylinder(
            s.at(p, foot, up - 0.22),
            s.at(p, foot, up + 0.22),
            r * 0.85
          );
        }

        // The rock under the sculpture.
        const ridge: Plan[] = [
          [-106.4, -305.9],
          [-105.6, -308],
          [-104.3, -310.6],
          [-102.5, -313],
        ];

        for (const [i, p] of ridge.entries()) {
          s.use((0x3c + Math.floor(any() * 0x0c)) * 0x10101);
          const size = [1.5, 2.3, 2.5, 1.6][i];
          const turn = any() * 2;

          const at = (k: number, up: number) =>
            Array.from({ length: 7 }, (_, j) => {
              const a = turn + (j / 7) * 2 * Math.PI;
              const r = (size / 2) * k * (0.85 + 0.3 * any());

              return s.at(
                [p[0] + Math.cos(a) * r * 0.85, p[1] + Math.sin(a) * r * 1.2],
                ground(p),
                up
              );
            });

          b.loft([at(1.05, -0.2), at(0.9, 0.35), at(0.5, 0.55 + 0.15 * any())]);
        }

        for (const [[e, n], turn] of BENCHES) {
          const a = (turn * Math.PI) / 180;
          const [x, y] = [0.9 * Math.cos(a), -0.9 * Math.sin(a)];
          bench(s, [e - x, n - y], [e + x, n + y], ground([e, n]) + 0.05, {
            back: true,
            tone: 0x6a6a6a,
          });
        }

        for (const [i, ring] of BEDS.entries())
          planting(s, ring, ground, {
            gap: 1.25,
            size: 1.05,
            seed: 52 + i,
            clear: (p) =>
              within(
                [
                  [-107.9, -305.4],
                  [-101, -312.5],
                  [-102.6, -315],
                  [-110, -314],
                ],
                p
              ),
          });

        return s.build();
      },
    };
  })(),
];

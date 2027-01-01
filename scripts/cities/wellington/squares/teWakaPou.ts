import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { groundOf, oval, tussocks } from "./courtenayParts";

// Te Waka Pou, by Ra Vincent, 2007: two tōtara beams shaped like the prows of
// waka, bronze koru between them, on a boulder of andesite where waka landed
// at the city end of Oriental Bay. Seven metres tall with its rock.
//
// Where the rock and the grasses round it are is off the council's aerial
// photo of 2025. The beams' shapes are off a photo on Oriental Bay's own
// history pages, and which way they stand is worked out from what's behind
// them in it. The koru are fewer and plainer than the real ones, and the
// carving on the beams is left off.

const ground = groundOf("pou");
const MIDDLE: Plan = [592.9, -674.3];

/** How high the rock stands where the beams go in, m. */
const ROCK = 1.35;

/** A beam's two edges, m south of the middle, at each height over the rock. */
const BEAMS: [height: number, near: number, far: number][][] = [
  [
    [-0.4, -0.52, -0.27],
    [0, -0.52, -0.25],
    [1.8, -0.48, -0.19],
    [3.2, -0.41, -0.12],
    [4.4, -0.29, -0.08],
    [5, -0.17, -0.06],
    [5.3, -0.07, -0.05],
  ],
  [
    [-0.4, 0.17, 0.41],
    [0, 0.18, 0.42],
    [1.8, 0.23, 0.51],
    [3.2, 0.28, 0.57],
    [4.4, 0.36, 0.56],
    [5.1, 0.39, 0.49],
    [5.6, 0.41, 0.42],
  ],
];

/** Each koru: its middle, how wide it starts, and where it goes round from. */
const KORU: [
  south: number,
  up: number,
  radius: number,
  from: number,
  turns: number,
][] = [
  [0.08, 4.05, 0.3, 2.6, -1.2],
  [0.02, 3.35, 0.32, 0.4, 1.1],
  [0.05, 2.7, 0.3, 2.9, -1.2],
  [0, 2.05, 0.34, 0.2, 1.15],
  [0.02, 1.35, 0.33, 3, -0.6],
  [0.06, 0.8, 0.28, 0.6, 1.1],
];

const pou: Monument = {
  id: "teWakaPou",
  name: "Te Waka Pou",
  site: Shore.site(MIDDLE),
  clear: 4,
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(592);
    const level = ground(MIDDLE);

    // The boulder: steep to the north, and running down to the south.
    const rock = (up: number, size: number, shift: number) =>
      Array.from({ length: 11 }, (_, i): Vec => {
        const angle = (i / 11) * Math.PI * 2;
        const r = size * (0.88 + 0.24 * any());

        return s.at(
          [
            MIDDLE[0] + Math.cos(angle) * r * 0.62,
            MIDDLE[1] + shift + Math.sin(angle) * r,
          ],
          level,
          up * (0.94 + 0.12 * any())
        );
      });

    s.use(0x5a5a5a).b.loft([
      rock(-0.2, 1.75, 0),
      rock(0.45, 1.65, 0),
      rock(0.95, 1.35, 0.05),
      rock(1.3, 1, 0.1),
      rock(1.45, 0.6, 0.1),
    ]);

    const at = (south: number, up: number, out = 0) =>
      s.at([MIDDLE[0] + out, MIDDLE[1] - south], level, ROCK + up);

    for (const beam of BEAMS)
      s.use(0x6a6a6a).b.loft(
        beam.map(([up, near, far]) => {
          const thick = Math.min(0.15, (far - near) * 0.6);

          return [
            at(near, up, 0),
            at(near + (far - near) * 0.3, up, thick),
            at(near + (far - near) * 0.8, up, thick),
            at(far, up, 0),
            at(near + (far - near) * 0.8, up, -thick),
            at(near + (far - near) * 0.3, up, -thick),
          ];
        })
      );

    s.use(0x363636);

    for (const [south, up, radius, from, turns] of KORU) {
      const points = Array.from({ length: 11 }, (_, i) => {
        const angle = from + (i / 10) * turns * Math.PI * 2;
        const r = radius * (1 - 0.72 * (i / 10));

        return at(south + Math.cos(angle) * r, up + Math.sin(angle) * r);
      });

      points
        .slice(1)
        .forEach((p, i) => s.beam(points[i], p, 0.05, 0.09 - i * 0.005));
    }

    tussocks(s, oval([592.8, -674.5], [3, 2.5], 0), ground, {
      gap: 0.62,
      tall: 0.75,
      leaves: 9,
      tones: [0x6a6a6a, 0x787878, 0x868686],
      seed: 593,
    });

    return s.build();
  },
};

export const teWakaPou: Monument[] = [pou];

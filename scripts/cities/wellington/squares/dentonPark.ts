import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { groundOf, places, planting } from "./civicParts";

// Denton Park, the small lawn where Lombard Street meets Bond Street, named on
// OpenStreetMap. It's off the council's aerial photo of 2025 alone, as no
// photo from the ground was to be found: the lawn inside a pale kerb, two kinds
// of paver that scatter into one another (in plans/), a bed at the corner with
// a shrub in it and a seat along its end, a painted fence behind, and tables
// by the building to the south.
//
// Guessed: how high the kerb, fence and seat are, and that the tables are the
// picnic kind. What's painted on the fence is left out.

const ground = groundOf("dentonPark");

const WAY: Plan = [0.914, -0.406];
const ACROSS: Plan = [0.406, 0.914];

export const dentonPark: Monument[] = [
  (() => {
    const MIDDLE: Plan = [-275, -445];

    return {
      id: "dentonPark",
      name: "Denton Park",
      site: Shore.site(MIDDLE),
      create() {
        const s = new Shore(MIDDLE);

        const bar = (path: Plan[], half: number, up: number, tone: number) =>
          s
            .use(tone)
            .bar(
              path,
              [-half, half],
              [(i) => ground(path[i]) - 0.25, (i) => ground(path[i])],
              [0, up]
            );

        bar(
          [
            [-282.4, -447.5],
            [-276, -450.4],
            [-270.9, -452.6],
          ],
          0.09,
          0.12,
          0x8a8a8a
        );
        bar(
          [
            [-280.3, -443.9],
            [-278.6, -438],
            [-274.9, -438.7],
            [-270.4, -444.1],
          ],
          0.09,
          0.1,
          0x8a8a8a
        );

        // The bed at the corner.
        const BED: Plan[] = [
          [-271.3, -446],
          [-270, -444.7],
          [-267.4, -447],
          [-270.4, -452.7],
          [-271.9, -452.4],
        ];

        bar([...BED, BED[0]], 0.1, 0.3, 0x7c7c7c);
        s.deck(BED, ground, { up: 0.22 }, 0x454545);
        planting(s, BED, ground, { gap: 0.75, size: 0.9, seed: 8 });

        // A seat on the bed's street end.
        const seat: Plan[] = [
          [-267.2, -447.5],
          [-269.5, -451.9],
        ];

        s.use(0x666666).bar(
          seat,
          [-0.28, 0.22],
          [(i) => ground(seat[i]), (i) => ground(seat[i])],
          [0.34, 0.44]
        );
        s.use(0x4c4c4c);

        for (const t of [0.08, 0.5, 0.92]) {
          const p = between(seat[0], seat[1], t);
          s.post(p, ground(p) - 0.1, 0.46, 0.3, [0.46, 0.89]);
        }

        // The fence, in sheets.
        const fence: Plan[] = [
          [-280.3, -437.2],
          [-284.5, -448.6],
        ];

        for (let i = 0; i < 6; i++) {
          const [p, q] = [
            between(fence[0], fence[1], i / 6),
            between(fence[0], fence[1], (i + 0.985) / 6),
          ];

          s.use(i % 2 ? 0x828282 : 0x7c7c7c).bar(
            [p, q],
            [-0.04, 0.04],
            [ground(p) - 0.2, ground(p)],
            [0, 1.9]
          );
          s.use(0x5a5a5a).post(p, ground(p) - 0.2, 2.15, 0.1, WAY);
        }

        for (const p of places(
          [-281.9, -450.4],
          [-280.1, -450.9],
          [-276.3, -452],
          [-273.6, -452.9]
        )) {
          const h = ground(p) + 0.05;

          const at = (along: number, across: number): Plan => [
            p[0] + WAY[0] * across + ACROSS[0] * along,
            p[1] + WAY[1] * across + ACROSS[1] * along,
          ];

          s.use(0x7a7a7a);
          s.beam(
            s.at(at(-0.6, 0), h, 0.74),
            s.at(at(0.6, 0), h, 0.74),
            0.7,
            0.05
          );

          for (const side of [-0.62, 0.62])
            s.beam(
              s.at(at(-0.6, side), h, 0.44),
              s.at(at(0.6, side), h, 0.44),
              0.24,
              0.05
            );

          s.use(0x5c5c5c);

          for (const end of [-0.42, 0.42]) {
            s.beam(
              s.at(at(end, -0.7), h, 0.38),
              s.at(at(end, 0.7), h, 0.38),
              0.07
            );

            for (const side of [-1, 1])
              s.beam(
                s.at(at(end, side * 0.6), h, -0.05),
                s.at(at(end, side * 0.2), h, 0.72),
                0.07
              );
          }
        }

        return s.build();
      },
    };
  })(),
];

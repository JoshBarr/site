import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, level, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { bench, groundOf, handrail } from "./civicParts";

// Terrace Gardens, in the gully between The Terrace and Boulcott Street, and
// the flagstaff on the hill above it.
//
// Off the photos in Wellington Steps' walk of them (December 2018), with what
// the council's aerial photo of 2025 shows between the trees: a round of grey
// slabs with an asphalt path along it, a bench, a long wall against the slope
// with ivy hanging over it, and concrete steps through the wall at its south
// end. On the hill, a white pole in a disc of stones, the plaque of 1973 on a
// slab below a rock, and a low dark fence along the top of the bank.
//
// Guessed: the wall's line under the trees, how the steps climb to the flight
// that OpenStreetMap has above them (which is drawn with the city's stairs), and
// how high the pole is. The mural on the wall is left out.

const garden = groundOf("terraceGardens");

const WALL: Plan[] = [
  [-533.9, -366.3],
  [-533.3, -362.5],
  [-532.2, -358.8],
  [-530.6, -357.1],
  [-527.8, -356.7],
];

export const terraceGarden: Monument = (() => {
  const MIDDLE: Plan = [-531, -363];

  return {
    id: "terraceGarden",
    name: "Terrace Gardens",
    site: Shore.site(MIDDLE),
    clear: 5,
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(19);
      const low = 22.75;
      s.use(0x707070).bar(WALL, [-0.14, 0.14], [low - 1, low], [0, 1.45]);
      // Filled in behind, to meet the slope.
      const bank: Plan[] = WALL.map(([e, n]) => [e - 1.5, n + 0.5]);

      for (let i = 1; i < WALL.length; i++)
        s.deck(
          [WALL[i - 1], WALL[i], bank[i], bank[i - 1]],
          (p) =>
            WALL.includes(p)
              ? low + 1.2
              : Math.max(garden(p) - 0.05, low + 1.2),
          {},
          0x484848
        );

      // Ivy over the top of it.
      for (let i = 1; i < WALL.length; i++) {
        const long = Math.hypot(
          WALL[i][0] - WALL[i - 1][0],
          WALL[i][1] - WALL[i - 1][1]
        );

        for (let d = 0.2; d < long; d += 0.42) {
          const p = between(WALL[i - 1], WALL[i], d / long);
          const r = 0.24 + 0.2 * any();
          const drop = 0.15 + 0.75 * any() * any();
          s.use((0x38 + Math.floor(any() * 0x16)) * 0x10101);
          b.sides = 5;
          b.cylinder(
            s.at([p[0] + 0.05, p[1]], low, 1.55 - drop),
            s.at([p[0] - 0.15, p[1]], low, 1.7 + 0.2 * any()),
            r * 0.8
          );
        }
      }

      b.sides = 8;

      bench(s, [-531.2, -359.4], [-529.9, -357.9], garden([-531.2, -359.4]), {
        back: true,
        tone: 0x4c4c4c,
      });

      return s.build();
    },
  };
})();

export const terraceSteps: Monument = (() => {
  const MIDDLE: Plan = [-538, -367.8];

  return {
    id: "terraceSteps",
    name: "Terrace Gardens' steps",
    site: Shore.site(MIDDLE),
    clear: 5,
    create() {
      const s = new Shore(MIDDLE);

      // Through the wall, between walls with the boards' marks in them.
      const at = (d: number): [Plan, Plan] => [
        [-533.3 - d, -368.2 - d * 0.06],
        [-533.3 - d, -366.8 - d * 0.06],
      ];

      const flights: [
        from: number,
        to: number,
        [number, number],
        count: number,
      ][] = [
        [0, 2.6, [22.95, 24.38], 9],
        [3.4, 6.2, [24.38, 26.15], 11],
        [6.9, 8.9, [26.15, 27.16], 6],
      ];

      for (const [from, to, levels, count] of flights)
        s.steps(
          at(from),
          at(to),
          levels,
          count,
          { foot: 22, nose: 0x8e8e8e },
          0x6c6c6c
        );

      for (const [from, to, h] of [
        [2.6, 3.4, 24.38],
        [6.2, 6.9, 26.15],
      ])
        s.deck([...at(from), at(to)[1], at(to)[0]], h, { foot: 22 }, 0x707070);

      const cheek = (d: number) =>
        level(
          [
            [0, 23.9],
            [1.2, 24.25],
            [8.9, 27.6],
          ],
          d
        );

      for (const side of [0, 1] as const) {
        const line = [0, 1.2, 8.9].map((d): Plan => {
          const p = at(d)[side];

          return [p[0], p[1] + (side ? 0.15 : -0.15)];
        });

        s.use(0x666666).bar(
          line,
          [-0.12, 0.12],
          [22, (i) => cheek([0, 1.2, 8.9][i])]
        );
      }

      // White rails on posts, as all the steps round here have.
      handrail(
        s,
        flights.flatMap(([from, to, [foot, head]]): [Plan, number][] => [
          [at(from)[0], foot],
          [at(to)[0], head],
        ]),
        { tone: 0xb8b8b8, thick: 0.08 }
      );

      return s.build();
    },
  };
})();

export const flagstaff: Monument = (() => {
  const MIDDLE: Plan = [-517, -411];

  return {
    id: "flagstaff",
    name: "The flagstaff on Flagstaff Hill",
    site: Shore.site(MIDDLE),
    clear: 3.5,
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(29);

      // The disc, a little proud of the grass.
      const disc = Array.from({ length: 16 }, (_, i): Plan => {
        const a = (i / 16) * 2 * Math.PI;

        return [-517.15 + 1.85 * Math.cos(a), -412.95 + 1.85 * Math.sin(a)];
      });

      const middle: Plan = [-517.15, -412.95];
      const h = garden(middle);
      const lie = (p: Plan) => garden(p) + 0.02;

      for (const [i, p] of disc.entries())
        s.deck(
          [middle, p, disc[(i + 1) % 16]],
          lie,
          { foot: h - 0.5, up: 0.1, side: 0x7c7c7c },
          (0x78 + Math.floor(any() * 0x10)) * 0x10101
        );

      const pole: Plan = [-517.6, -413.2];
      s.use(0xc8c8c8);
      b.cylinder(s.at(pole, h), s.at(pole, h, 9.4), 0.055);
      b.cylinder(s.at(pole, h, 9.4), s.at(pole, h, 9.55), 0.07);
      s.use(0x8a8a8a);
      b.cylinder(s.at(pole, h, 0.05), s.at(pole, h, 0.55), 0.11);
      s.beam(
        s.at([-517.53, -413.2], h, 1.2),
        s.at([-517.53, -413.2], h, 1.45),
        0.05
      );

      // The plaque's slab, and the rock above it.
      s.use(0x8c8c8c).post(
        [-515.9, -414.7],
        garden([-515.9, -414.7]) - 0.1,
        0.17,
        0.62,
        [0.9, -0.4]
      );
      s.use(0x5a5a5a).post(
        [-515.9, -414.7],
        garden([-515.9, -414.7]),
        0.09,
        0.48,
        [0.9, -0.4]
      );
      s.use(0x7a7a7a).boulder(
        [-515.65, -414.1],
        garden([-515.6, -414.1]),
        0.8,
        any
      );

      // The fence along the bank.
      const fence: Plan[] = [
        [-518.2, -404],
        [-513, -406.3],
        [-508.4, -409],
      ];

      for (let i = 1; i < fence.length; i++) {
        const [p, q] = [fence[i - 1], fence[i]];
        const boards = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.2);

        for (let k = 0; k < boards; k++) {
          const [u, v] = [
            between(p, q, k / boards),
            between(p, q, (k + 1) / boards),
          ];

          s.use((0x38 + Math.floor(any() * 8)) * 0x10101).bar(
            [u, v],
            [-0.03, 0.03],
            [Math.min(garden(u), garden(v)) - 0.3, garden(u)],
            [0, 1]
          );
          s.use(0x343434).post(u, garden(u) - 0.3, 1.4, 0.1, [0.92, -0.4]);
        }
      }

      return s.build();
    },
  };
})();

export const terraceGardens: Monument[] = [
  terraceGarden,
  terraceSteps,
  flagstaff,
];

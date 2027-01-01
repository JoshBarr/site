import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Panes } from "../civic/quayParts";
import { Shore, spaced } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bin,
  bollard,
  clumps,
  groundOf,
  hoops,
  KERB,
  laid,
  over,
  rod,
  round,
  SOIL,
  square,
  wall,
  list,
} from "./lambtonParts";

// Post Office Square, the brick island between Customhouse Quay and Jervois
// Quay: the lawn by the newsagent's, its beds, the red telephone box and the
// eight-sided glass one that came from Paris, a poster column, the food kiosk,
// seats and bollards. The newsagent's (../civic/clarrieGibbons.ts) and the
// poles of SkyBlues (../monuments/skyBlues.ts) are models of their own.
//
// Where they are is off the council's aerial photo of 2025 and OpenStreetMap,
// and what they look like off photos of SkyBlues and of the glass box on
// Wikimedia Commons. Guessed: the kiosk's sides away from those, the poster
// column, and how many hoops there are for bicycles. The red stall in the
// aerial photo isn't in any other, so it's taken for a van and left out.

const ground = groundOf("postOfficeSquare");
const MIDDLE: Plan = [-163, 106];

const LAWN: Plan[] = [
  [-158.8, 105.9],
  [-158.5, 100.3],
  [-150.3, 101.1],
  [-148.7, 102.3],
  [-148.1, 104],
  [-148.8, 111.6],
  [-153.2, 111.2],
  [-154.2, 109],
  [-155.9, 107.1],
];

const TIP: Plan[] = [
  [-154.1, 120.2],
  [-150.1, 120.5],
  [-149.5, 121.7],
  [-150.6, 130.4],
  [-151.2, 132.4],
  [-152.8, 133.2],
  [-154.9, 132.6],
  [-157.3, 127.3],
  [-155.1, 128.3],
  [-152.9, 127.3],
  [-151.9, 125],
];

const ROOTS: Plan[] = [
  [-153.1, 112.7],
  [-149.3, 112.5],
  [-148.9, 113.1],
  [-149.5, 119.4],
  [-150.3, 119.9],
  [-153.1, 119.7],
  [-150.5, 118.5],
  [-150.2, 116.8],
  [-151.4, 114.3],
];

const KIOSK: Plan = [-158.9, 90.1];

const islandGardens: Monument = {
  id: "postOfficeSquare",
  name: "Post Office Square",
  site: Shore.site(MIDDLE),
  gone: [
    {
      // The council's plain box for the kiosk.
      outline: list<Plan>(
        [-162.5, 93.2],
        [-154.5, 93.2],
        [-154.5, 86.8],
        [-162.5, 86.8]
      ).map(([e, n]): [number, number] => [e - MIDDLE[0], MIDDLE[1] - n]),
      high: 7,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);
    const panes = new Panes();

    for (const ring of [LAWN, TIP, ROOTS]) {
      s.use(KERB);
      const line = [...ring, ring[0]];
      wall(s, line, ground, [-0.1, 0.1], (i) => ground(line[i]), 0.16);
    }

    for (const [ring, seed] of [
      [TIP, 41],
      [ROOTS, 42],
    ] as const) {
      laid(s, ring, over(ground, 0.04, 0.5), SOIL);
      clumps(s, ring, ground, { gap: 0.95, tall: 0.45, seed });
    }

    for (const [from, to] of list<[Plan, Plan]>(
      [
        [-154.4, 109.6],
        [-155.5, 107.9],
      ],
      [
        [-156.5, 107.2],
        [-158.1, 106.5],
      ],
      [
        [-159.3, 105.6],
        [-159.2, 103.8],
      ],
      [
        [-159.2, 102.5],
        [-159.1, 100.7],
      ],
      [
        [-166.3, 104.9],
        [-166.9, 106.5],
      ],
      [
        [-165.5, 85.8],
        [-167.3, 85.6],
      ]
    ))
      bench(s, [from, to], ground(from) + 0.05, { tone: 0x525252 });

    bin(s, [-158.8, 107.4], ground([-158.8, 107.4]), [0.9, 0.4], 0x4a4a4a);
    bin(s, [-148.3, 102.2], ground([-148.3, 102.2]), [0, 1], 0x4a4a4a);
    bin(s, [-178.1, 96.8], ground([-178.1, 96.8]), [0.4, 0.9], 0x4a4a4a);

    // The red telephone box: a K2, glazed on three sides under a shallow dome.
    {
      const p: Plan = [-163.9, 110.9];
      const h = ground(p) + 0.04;
      const way: Plan = [0.41, 0.91];
      s.use(0x525252);

      const box = (low: number, high: number, wide: number) =>
        s.b.loft([low, high].map((up) => square(s, p, h, up, wide, way)));

      box(-0.1, 0.28, 1.04);
      box(2.12, 2.42, 1.04);
      box(2.42, 2.5, 1.1);
      s.b.loft(
        [
          [2.5, 0.98],
          [2.66, 0.8],
          [2.74, 0.36],
        ].map(([up, wide]) => square(s, p, h, up, wide, way))
      );
      const corners = square(s, p, h, 0, 0.94, way);

      for (const [x, y, z] of corners)
        s.beam([x, y + 0.2, z], [x, y + 2.2, z], 0.11);

      corners.forEach((a, i) => {
        const b = corners[(i + 1) % 4];

        const at = (t: number, up: number): Vec => [
          a[0] + (b[0] - a[0]) * t,
          a[1] + up,
          a[2] + (b[2] - a[2]) * t,
        ];

        for (let k = 1; k < 6; k++)
          s.beam(at(0, 0.28 + k * 0.31), at(1, 0.28 + k * 0.31), 0.03);

        for (const t of [0.32, 0.68]) s.beam(at(t, 0.28), at(t, 2.12), 0.03);
        const mid = square(s, p, h, 0, 0.94, way);

        const [cx, cz] = [
          (mid[0][0] + mid[2][0]) / 2,
          (mid[0][2] + mid[2][2]) / 2,
        ];

        const m = at(0.5, 0);
        panes.sheet(
          [at(0, 0.28), at(1, 0.28), at(1, 2.12), at(0, 2.12)],
          [m[0] - cx, 0, m[2] - cz],
          3,
          6,
          { tone: 0.2, day: 0.4, night: 0.35, mesh: 0 }
        );
      });
    }

    // The glass one, with eight sides and a flat hood.
    {
      const p: Plan = [-168.1, 101.2];
      const h = ground(p) + 0.05;
      s.use(0x9a9a9a);
      s.b.loft([-0.1, 0.06].map((up) => round(s, p, h, up, 0.85)));
      s.use(0xa4a4a4);
      s.b.loft([
        round(s, p, h, 2.15, 0.86),
        round(s, p, h, 2.36, 0.9),
        round(s, p, h, 2.42, 0.78),
      ]);
      const foot = round(s, p, h, 0.06, 0.78);
      const head = round(s, p, h, 2.15, 0.78);
      foot.forEach((a, i) => {
        s.use(0x8a8a8a).beam(a, head[i], 0.05);

        // It's open on one side.
        if (i === 3) return;
        const j = (i + 1) % 8;
        const mid = s.at(p, h);
        panes.sheet(
          [a, foot[j], head[j], head[i]],
          [
            (a[0] + foot[j][0]) / 2 - mid[0],
            0,
            (a[2] + foot[j][2]) / 2 - mid[2],
          ],
          1,
          1,
          { tone: 0.35, day: 0.3, night: 0.3, mesh: 0 }
        );
      });
      s.use(0x4a4a4a);
      s.b.loft(
        [0.5, 1.7].map((up) =>
          square(s, [p[0] + 0.3, p[1]], h, up, 0.2, [1, 0], 0.5)
        )
      );
    }

    // The poster column, its posters left off.
    {
      const p: Plan = [-163.7, 104];
      const h = ground(p);
      s.use(0x5c5c5c);
      s.b.loft([
        round(s, p, h, -0.1, 0.62, 12),
        round(s, p, h, 0.35, 0.62, 12),
      ]);
      s.use(0x8c8c8c);
      s.b.loft([round(s, p, h, 0.35, 0.55, 12), round(s, p, h, 2.9, 0.55, 12)]);
      s.use(0x505050);
      s.b.loft([
        round(s, p, h, 2.9, 0.68, 12),
        round(s, p, h, 3.1, 0.68, 12),
        round(s, p, h, 3.4, 0.4, 12),
        round(s, p, h, 3.55, 0.08, 12),
      ]);
    }

    // The kiosk: pale shutters over a dark base of old pallets.
    {
      const h = ground(KIOSK);
      const way: Plan = [1, -0.03];

      const slab = (tone: number, low: number, high: number, grow: number) => {
        s.use(tone);
        s.b.loft(
          [low, high].map((up) =>
            square(s, KIOSK, h, up, 3.5 + grow, way, 2.95 + grow)
          )
        );
      };

      slab(0x4c4c4c, -0.2, 1.02, 0);
      slab(0x727272, 1.02, 1.12, 0.16);
      slab(0x868686, 1.12, 2.5, -0.1);
      slab(0xa0a0a0, 2.5, 2.68, 0.3);

      for (const side of [-1, 1])
        for (let k = 0; k < 4; k++) {
          const up = 0.12 + k * 0.25;

          const at = (e: number) =>
            s.at([KIOSK[0] + e, KIOSK[1] + side * 1.5], h, up);

          s.use(0x686868).beam(at(-1.7), at(1.7), 0.03, 0.1);
        }

      for (const e of [-1.72, -0.58, 0.58, 1.72])
        for (const side of [-1, 1])
          s.use(0x6a6a6a).beam(
            s.at([KIOSK[0] + e, KIOSK[1] + side * 1.44], h, 1.1),
            s.at([KIOSK[0] + e, KIOSK[1] + side * 1.44], h, 2.5),
            0.06
          );
    }

    for (const p of list<Plan>(
      [-182.6, 94],
      [-181.9, 91.9],
      [-181.2, 89.8],
      [-180.3, 87.8],
      [-178.4, 86.6],
      [-155.6, 135.2],
      [-156.8, 132.7],
      [-158, 130.3]
    ))
      bollard(s, p, ground(p));

    hoops(
      s,
      spaced(
        [
          [-156.4, 99.5],
          [-149.6, 100.2],
        ],
        0.85
      ),
      ground,
      [0.1, 1]
    );
    hoops(
      s,
      spaced(
        [
          [-152.6, 91.3],
          [-149.8, 91.6],
        ],
        0.95
      ),
      ground,
      [0.1, 1]
    );

    // Old lamp posts: a fluted foot, a thin stem and two bells.
    for (const [p, way] of list<[Plan, Plan]>(
      [
        [-167.5, 87],
        [1, 0.1],
      ],
      [
        [-153.9, 87.6],
        [1, 0.1],
      ],
      [
        [-165.6, 108.3],
        [0.41, 0.91],
      ]
    )) {
      const h = ground(p);
      s.use(0x484848);
      rod(
        s,
        [
          s.at(p, h, -0.2),
          s.at(p, h, 0.1),
          s.at(p, h, 1),
          s.at(p, h, 1.1),
          s.at(p, h, 2),
        ],
        (i) => [0.2, 0.18, 0.09, 0.12, 0.06][i],
        8
      );
      s.twinLamp(p, h, way, 5.6);
    }

    return { ...s.build(), glass: panes.build() };
  },
};

export const postOfficeSquare: Monument[] = [islandGardens];

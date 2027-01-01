import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// What's in Karori's parks that's only there. Where it all is, and how big
// across, is off the council's aerial photo of 2025, and heights are judged
// from the shadows in it beside the lamps'. Nothing here was seen from the
// ground, so how it's put together is a guess.

const STEEL = 0x4a4a4a;
const DARK = 0x2e2e2e;
const PALE = 0xb4b4b4;

/** Places round another, m. */
const round = ([e, n]: Plan, radius: number, count: number, from = 0): Plan[] =>
  Array.from({ length: count }, (_, i) => {
    const turn = from + (i * 2 * Math.PI) / count;

    return [e + Math.cos(turn) * radius, n + Math.sin(turn) * radius];
  });

const bars = (s: Shore, path: Vec[], radius: number, sides = 5) => {
  s.b.sides = sides;
  path.slice(1).forEach((to, i) => s.b.cylinder(path[i], to, radius));
};

const TOWER: Plan = [-4516.3, -10.2];
const SWING: Plan = [-4512.7, -19.9];

/** How high the playground is, m. */
const LEVEL = 143.55;

// The playground's tall tower: six posts and a roof of slats, a tube to slide
// down, and a net to climb up.
const tower: Monument = {
  id: "karoriParkTower",
  name: "the tower in Karori Park's playground",
  site: Shore.site(TOWER),
  create() {
    const s = new Shore(TOWER);
    const at = (p: Plan, up: number) => s.at(p, LEVEL, up);
    const posts = round(TOWER, 1.12, 6, 0.3);
    s.use(STEEL);

    for (const p of posts) bars(s, [at(p, -0.2), at(p, 3.5)], 0.06, 6);

    // Two decks, rails round them and the slats over.
    for (const [up, tone] of [
      [1.15, 0x6a6a6a],
      [2.35, 0x6a6a6a],
    ]) {
      s.use(tone).b.loft([
        round(TOWER, 1.05, 6, 0.3).map((p) => at(p, up - 0.08)),
        round(TOWER, 1.05, 6, 0.3).map((p) => at(p, up)),
      ]);
      s.use(DARK);

      for (const high of [0.45, 0.9])
        bars(
          s,
          [...posts, posts[0]]
            .slice(up > 2 ? 1 : 0)
            .map((p) => at(p, up + high)),
          0.02,
          4
        );
    }

    s.use(PALE);

    for (let i = -4; i <= 4; i++) {
      const x = TOWER[0] + i * 0.28;
      const half = Math.min(1.25, 2.1 - Math.abs(i) * 0.28);
      s.beam(
        at([x, TOWER[1] - half], 3.55 + (4 - Math.abs(i)) * 0.1),
        at([x, TOWER[1] + half], 3.55 + (4 - Math.abs(i)) * 0.1),
        0.15,
        0.04
      );
    }

    const eaves = round(TOWER, 1.2, 6, 0.3);
    s.use(STEEL);
    bars(
      s,
      [...eaves, eaves[0]].map((p) => at(p, 3.52)),
      0.05
    );

    // The tube comes out of the top deck to the north east.
    const [x, y] = [Math.cos(0.437), Math.sin(0.437)];

    const bed = [
      [0.95, 2.85],
      [1.7, 2.75],
      [5.2, 0.85],
      [6, 0.6],
      [6.9, 0.55],
    ];

    s.use(PALE).b.loft(
      bed.map(([out, up]) =>
        Array.from({ length: 8 }, (_, i): Vec => {
          const turn = (i * Math.PI) / 4;
          const across = Math.cos(turn) * 0.42;

          return at(
            [TOWER[0] + x * out - y * across, TOWER[1] + y * out + x * across],
            up + Math.sin(turn) * 0.42
          );
        })
      )
    );
    s.use(STEEL);

    for (const [out, up] of [
      [2.9, 1.8],
      [5.2, 0.5],
    ]) {
      const p: Plan = [TOWER[0] + x * out, TOWER[1] + y * out];
      bars(s, [at(p, -0.2), at(p, up)], 0.05);
    }

    // A net up to the lower deck from the south east, and a ladder's rungs.
    const [low, high]: Plan[][] = [
      [
        [-4515.6, -13.6],
        [-4513.9, -12.3],
      ],
      [
        [-4516.3, -11.4],
        [-4515.3, -10.9],
      ],
    ];

    s.use(DARK);

    for (let i = 0; i <= 4; i++) {
      const t = i / 4;

      const along = ([a, b]: Plan[]): Plan => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
      ];

      bars(s, [at(along(low), 0), at(along(high), 2.3)], 0.022, 4);
    }

    for (let i = 1; i < 9; i++) {
      const t = i / 9;

      const side = (k: 0 | 1): Vec =>
        at(
          [
            low[k][0] + (high[k][0] - low[k][0]) * t,
            low[k][1] + (high[k][1] - low[k][1]) * t,
          ],
          2.3 * t
        );

      bars(s, [side(0), side(1)], 0.022, 4);
    }

    return s.build();
  },
};

// And a basket to swing in, hung from where two arches cross.
const arches: Monument = {
  id: "karoriParkArches",
  name: "the basket swing in Karori Park's playground",
  site: Shore.site(SWING),
  create() {
    const s = new Shore(SWING);
    const at = (p: Plan, up: number) => s.at(p, LEVEL, up);
    s.use(PALE);

    const feet: [Plan, Plan][] = [
      [
        [-4516.1, -18.9],
        [-4509.2, -21],
      ],
      [
        [-4511.6, -16.4],
        [-4513.8, -23.4],
      ],
    ];

    for (const [a, b] of feet)
      bars(
        s,
        Array.from({ length: 11 }, (_, i) => {
          const t = i / 10;

          return at(
            [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
            3.7 * (1 - (2 * t - 1) ** 2) ** 0.7 - (i % 10 ? 0 : 0.2)
          );
        }),
        0.07,
        6
      );

    const ring = round(SWING, 0.62, 10);
    s.use(DARK);
    bars(
      s,
      [...ring, ring[0]].map((p) => at(p, 0.55)),
      0.06
    );

    for (const i of [0, 3, 5, 8])
      bars(s, [at(ring[i], 0.55), at(SWING, 3.65)], 0.015, 3);
    s.use(0x5e5e5e).b.polygon(
      at(SWING, -1),
      ring.map((p) => at(p, 0.5))
    );

    return s.build();
  },
};

const WALLS: Plan[][] = [
  [
    [-3366.1, -160.7],
    [-3363.2, -160.6],
    [-3362.0, -161.1],
    [-3360.9, -161.5],
    [-3360.4, -161.7],
    [-3361.3, -163.0],
  ],
  [
    [-3367.1, -161.2],
    [-3370.3, -163.6],
    [-3369.0, -164.1],
    [-3369.7, -165.1],
  ],
  [
    [-3369.7, -165.5],
    [-3370.2, -166.3],
    [-3369.0, -166.5],
  ],
  [
    [-3368.8, -163.9],
    [-3366.2, -162.2],
    [-3364.3, -161.6],
    [-3362.9, -161.7],
    [-3362.3, -162.0],
    [-3362.7, -163.0],
  ],
  [
    [-3367.7, -164.8],
    [-3366.3, -163.6],
    [-3365.7, -163.0],
    [-3363.9, -163.0],
    [-3362.0, -163.7],
    [-3361.5, -163.0],
    [-3360.3, -164.3],
    [-3359.7, -166.7],
  ],
  [
    [-3365.7, -163.0],
    [-3365.3, -164.0],
  ],
  [
    [-3363.9, -163.0],
    [-3363.6, -164.1],
  ],
  [
    [-3364.9, -163.8],
    [-3364.5, -165.0],
  ],
  [
    [-3366.2, -166.6],
    [-3365.7, -165.9],
    [-3364.5, -165.0],
    [-3363.0, -164.9],
    [-3361.9, -166.4],
    [-3361.7, -169.1],
  ],
  [
    [-3361.4, -165.0],
    [-3360.6, -167.7],
    [-3358.9, -167.9],
  ],
  [
    [-3360.6, -167.8],
    [-3361.0, -169.3],
  ],
  [
    [-3359.4, -162.8],
    [-3358.6, -166.3],
    [-3358.3, -169.7],
    [-3360.5, -172.7],
    [-3364.1, -174.0],
    [-3367.3, -173.3],
    [-3368.8, -172.3],
  ],
  [
    [-3367.2, -165.7],
    [-3367.3, -167.6],
  ],
  [
    [-3366.0, -164.5],
    [-3367.0, -165.7],
  ],
  [
    [-3368.3, -165.3],
    [-3368.8, -166.3],
  ],
  [
    [-3368.3, -168.1],
    [-3367.3, -167.7],
    [-3367.5, -168.5],
    [-3368.6, -169.1],
  ],
  [
    [-3367.1, -168.9],
    [-3368.3, -170.5],
  ],
  [
    [-3368.7, -170.4],
    [-3367.0, -172.3],
    [-3367.3, -173.2],
  ],
  [
    [-3364.5, -166.3],
    [-3363.7, -167.0],
    [-3363.0, -166.7],
    [-3363.0, -167.5],
    [-3363.2, -168.7],
    [-3362.7, -169.6],
    [-3363.1, -170.4],
  ],
  [
    [-3366.2, -167.7],
    [-3365.4, -167.2],
    [-3364.2, -167.7],
    [-3364.4, -170.2],
    [-3365.6, -170.9],
    [-3365.5, -169.1],
  ],
  [
    [-3366.3, -167.9],
    [-3366.1, -169.5],
    [-3366.9, -170.3],
  ],
  [
    [-3367.1, -170.3],
    [-3365.7, -171.2],
    [-3365.8, -172.3],
  ],
  [
    [-3366.1, -172.6],
    [-3363.7, -172.6],
  ],
  [
    [-3364.5, -171.9],
    [-3363.2, -171.0],
    [-3362.0, -173.0],
  ],
  [
    [-3362.0, -168.9],
    [-3361.6, -169.5],
    [-3362.0, -170.9],
  ],
  [
    [-3361.6, -169.7],
    [-3360.3, -170.0],
    [-3359.4, -169.1],
  ],
  [
    [-3362.0, -171.4],
    [-3361.3, -171.7],
    [-3360.7, -171.2],
  ],
];

const MAZE: Plan = [-3364.3, -167.6];

// The children's maze in Ben Burn Park, of panels about a metre high.
const maze: Monument = {
  id: "karoriBenBurnMaze",
  name: "the maze in Ben Burn Park",
  site: Shore.site(MAZE),
  create() {
    const s = new Shore(MAZE);
    const level = 173.2;

    WALLS.forEach((wall, i) => {
      s.use(0x4c4c4c);

      for (const p of wall) s.post(p, level - 0.3, 1.5, 0.11);

      wall.slice(1).forEach((to, k) => {
        s.use([0x686868, 0x7e7e7e, 0x686868, 0x8e8e8e, 0x727272][(i + k) % 5]);
        s.bar([wall[k], to], [-0.035, 0.035], [level, level], [0.06, 1.15]);
      });
    });

    return s.build();
  },
};

const GUN: Plan = [-3344.1, -1071];

// Wrights Hill's first gun pit, the one by the lookout. The ground dips where
// it is, and this is the concrete round the top of that and the wall down.
const gunPit: Monument = {
  id: "karoriWrightsHillGunPit",
  name: "the gun pit at Wrights Hill",
  site: Shore.site(GUN),
  create() {
    const s = new Shore(GUN);
    const rim = 355.92;
    const edge = round(GUN, 6.3, 40);
    const all = [...edge, edge[0]];

    s.use(0x727272).sweep(
      all,
      [
        [0, rim],
        [2.6, rim - 0.04],
        [2.75, rim - 1.3],
      ],
      { open: true }
    );
    s.use(0x5c5c5c).sweep(
      all,
      [
        [0, rim - 3.8],
        [0, rim],
      ],
      { open: true }
    );

    // The floor in the middle of it, and the ring the gun turned on.
    s.deck(round(GUN, 4.7, 32), rim - 2.45, { foot: rim - 4 }, 0x666666);

    const ring = round(GUN, 3.1, 32);

    s.use(0x3c3c3c).sweep(
      [...ring, ring[0]],
      [
        [-0.14, rim - 2.5],
        [-0.14, rim - 2.3],
        [0.14, rim - 2.3],
        [0.14, rim - 2.5],
      ],
      { open: true }
    );

    return s.build();
  },
};

export const karoriModels: Monument[] = [tower, arches, maze, gunPit];

import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Panes } from "../civic/quayParts";
import { beside, between, level, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bed,
  bin,
  clumps,
  flight,
  groundOf,
  handrail,
  laid,
  over,
  palings,
  rod,
  round,
  shrubs,
  square,
  wall,
  list,
} from "./lambtonParts";

// Plimmer Steps, from Lambton Quay up to Boulcott Street: a brick lane, two
// flights with planting beside them, a second stair under glazed vaults, a
// brick slope past Plimmer House, what's left of the oak John Plimmer planted,
// and the sunken court with its tree below Boulcott Street.
//
// Where it all goes is off the council's aerial photo of 2025, its survey of
// the vaults and OpenStreetMap, the levels are the lidar's, and the look is off
// photos on wellingtonsteps.com. The drawn ground is higher than the landing
// between the flights, so that's 0.4 m up and the open flight a metre north.
// Guessed: how the stair under the vaults is split into flights, what holds
// the bridge up, the vaults' posts, and the court's walls to half a metre. The
// statue at the foot is left out, and so are the artworks.

const ground = groundOf("plimmerSteps");
const high = over(ground, 0.06, 0.7);

const FLANK = 0x4e4e4e;
const TILED = 0x9c9c9c;
const WHITE = 0xa8a8a8;
const LANDING = 7.3;

/** Up the vaults' middle from their foot, and to the left of it, m. */
const UP: Plan = [-0.943, -0.334];

const on = (u: number, v: number): Plan => [
  -324.85 + UP[0] * u - UP[1] * v,
  -13.5 + UP[1] * u + UP[0] * v,
];

const FOOT: [Plan, Plan] = [
  [-313.6, -10.8],
  [-314.2, -8.5],
];

const LIP: [Plan, Plan] = [
  [-318.9, -13.5],
  [-320.1, -11],
];

const STEPS: Plan = [-323, -14];

const lowerSteps: Monument = {
  id: "plimmerSteps",
  name: "Plimmer Steps",
  site: Shore.site(STEPS),
  create() {
    const s = new Shore(STEPS);

    flight(s, FOOT, LIP, [3.35, LANDING], 21);
    handrail(s, between(...FOOT, 0.5), between(...LIP, 0.5), [3.35, LANDING]);

    s.use(FLANK);

    for (const [k, side] of list<[0 | 1, [number, number]]>(
      [0, [0, 0.3]],
      [1, [-0.3, 0]]
    )) {
      // Left of the way up, then right of it.
      const path = [FOOT[k], LIP[k]];
      s.bar(
        path,
        [-side[1], -side[0]],
        [(i) => ground(path[i]) - 0.4, (i) => [3.35, LANDING][i]],
        [0, 0.75]
      );
    }

    // The landing, and the bridge off it to the tower's door.
    laid(
      s,
      [LIP[0], on(-4, 2.3), on(0, 2.1), on(0, -2.5), [-321.8, -9.4], LIP[1]],
      () => LANDING,
      0x5e5e5e,
      3
    );

    const bridge: Plan[] = [
      [-322.3, -8.6],
      [-331.7, -3.8],
      [-334.5, -4.9],
      [-333.3, -7.9],
      [-325.3, -11.9],
      [-323.6, -12.4],
    ];

    s.deck(bridge, LANDING, {}, 0x6c6c6c);
    s.soffit(bridge, LANDING, 0.4);
    s.use(0x5a5a5a);

    for (const line of [bridge.slice(0, 2), bridge.slice(3, 5)]) {
      s.bar(line, [-0.1, 0.1], [LANDING, LANDING], [-0.45, 0.12]);

      for (const t of [0.15, 0.5, 0.85]) {
        const p = between(line[0], line[1], t);
        s.post(p, ground(p) - 0.3, (LANDING - ground(p) + 0.3) * 1.15, 0.35);
      }
    }

    for (const line of [bridge.slice(0, 2), bridge.slice(3, 5)])
      palings(s, line, () => LANDING, { tall: 1.05, kerb: 0.1, gap: 0.3 });

    wall(
      s,
      [LIP[1], [-321.8, -9.4], bridge[0]],
      ground,
      [-0.1, 0.2],
      LANDING,
      0.9
    );

    // The open flight, between the bed on the left and the planter.
    const low: [Plan, Plan] = [on(0, 2.1), on(0, 0.1)];
    const top: [Plan, Plan] = [on(10, 3.4), on(10, 1)];
    flight(s, low, top, [LANDING, 12.5], 30);
    handrail(s, on(0.1, 0.25), on(9.9, 1.15), [LANDING, 12.5]);

    const rise = (u: number) =>
      level(
        [
          [0, LANDING],
          [10, 12.5],
        ],
        Math.min(Math.max(u, 0), 10)
      );

    // Their walls go up with them, in a few long steps.
    const flank = (v: (u: number) => number, from: number, wide: number) => {
      s.use(FLANK);

      for (const [a, b] of [
        [from, 0],
        [0, 3.6],
        [3.6, 7],
        [7, 10.4],
      ].filter(([a, b]) => b > a))
        s.bar(
          [on(a, v(a)), on(b, v(b))],
          [-wide, 0],
          [
            (i) => Math.min(ground(on([a, b][i], v(a))), rise(a)) - 0.5,
            (i) => rise([a, b][i]),
          ],
          [0, 0.62]
        );
    };

    flank((u) => 2.1 + Math.max(u, 0) * 0.13, -5.2, 0.25);
    flank((u) => 0.1 + Math.max(u, 0) * 0.09 - 0.25, 0, 0.25);

    // Strap-leaved plants up to a wall of white tiles.
    const lilies: Plan[] = [
      on(-5.2, 2.4),
      on(0, 2.4),
      on(9.6, 3.7),
      on(9.2, 4.9),
      on(5.2, 4.9),
      on(5.2, 3.95),
      on(-5.2, 3.95),
    ];

    s.use(0x3e3e3e);
    laid(s, lilies, high, 0x3e3e3e, 1.6);
    clumps(s, lilies, high, { seed: 21, gap: 0.72, tall: 0.62 });

    const tiles = [on(-5.4, 4), on(5.2, 4), on(5.2, 6.4)];
    s.use(TILED);
    wall(s, tiles, ground, [-0.25, 0], 10.8);
    s.use(0x484848);

    for (const h of [10.1, 10.45])
      s.bar(tiles.slice(0, 2), [-0.01, 0.03], [h, h], [0, 0.16]);

    palings(s, tiles, () => 10.8, { tall: 1.1, kerb: 0.06, gap: 0.3 });

    return s.build();
  },
};

/** The vaults: [low end, high end] of their middles, and eaves, real m. */
interface Vault {
  ends: [Plan, Plan];
  half: number;
  eaves: [number, number];
  /** From the eaves to the crown, as it's drawn. */
  rise: number;
  ribs: number;
  posts: number;
  floor: (p: Plan) => number;
  /** Which sides have posts: 1 is the left, going up. */
  sides?: number[];
}

function vault(
  s: Shore,
  panes: Panes,
  {
    ends: [from, to],
    half,
    eaves,
    rise,
    ribs,
    posts,
    floor,
    sides = [-1, 1],
  }: Vault
) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [x, y] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
  const turns = 8;

  const at = (t: number, across: number, up: number) => {
    const [e, n] = between(from, to, t);

    return s.at(
      [e - y * across, n + x * across],
      eaves[0] + (eaves[1] - eaves[0]) * t,
      up
    );
  };

  /** A flat arc from one eave to the other. */
  const arc = (t: number, k: number, out = 0) => {
    const angle = ((k / turns - 0.5) * Math.PI) / 1.25;
    const edge = Math.sin(Math.PI / 2.5);
    const drop = Math.cos(Math.PI / 2.5);

    return at(
      t,
      (Math.sin(angle) / edge) * half,
      ((Math.cos(angle) - drop) / (1 - drop)) * rise + out
    );
  };

  for (let k = 0; k < turns; k++) {
    const tip = ((k + 0.5) / turns - 0.5) * 2;
    panes.sheet(
      [arc(0, k), arc(1, k), arc(1, k + 1), arc(0, k + 1)],
      [-y * tip, 1.2, -x * tip],
      ribs,
      1,
      { tone: 0.34, day: 0.3, night: 0.14, mesh: 0 }
    );
  }

  s.use(WHITE);

  for (let i = 0; i <= ribs; i++) {
    const main = i % 4 === 0 || i === ribs;
    rod(
      s,
      Array.from({ length: turns + 1 }, (_, k) =>
        arc(i / ribs, k, main ? -0.06 : 0.02)
      ),
      main ? 0.075 : 0.028
    );
  }

  for (const k of [0, 2, 4, 6, 8])
    rod(s, [arc(0, k), arc(1, k)], k % 8 ? 0.035 : 0.09);

  for (const side of sides)
    for (let i = 0; i < posts; i++) {
      const t = (i + 0.06) / (posts - 0.88);
      const [e, n] = between(from, to, t);
      const p: Plan = [e - y * side * half * 0.97, n + x * side * half * 0.97];
      const foot = floor(p) - 0.3;
      const eave = eaves[0] + (eaves[1] - eaves[0]) * t;
      s.use(WHITE).post(p, foot, (eave - foot) * 1.15, 0.18, UP);
    }

  // A tie across at every second rib that carries.
  s.use(WHITE);

  for (let i = 0; i <= ribs; i += 8)
    s.cable(at(i / ribs, -half, 0), at(i / ribs, half, 0), 0.025);
}

/** What the council's survey has of a vault, a solid box: [e, n] corners. */
const lump = (ring: Plan[], site: Plan, high: number) => {
  const [e, n] = [0, 1].map(
    (k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length
  );

  return {
    outline: ring.map((p): [number, number] => {
      const far = Math.hypot(p[0] - e, p[1] - n);
      const k = 1 + 0.2 / far;

      return [e + (p[0] - e) * k - site[0], site[1] - (n + (p[1] - n) * k)];
    }),
    high,
    dark: true,
  };
};

const LOWER: Plan = [-328, -11];

const lowerVaults: Monument = {
  id: "plimmerLowerVaults",
  name: "Plimmer Steps' lower vaults",
  site: Shore.site(LOWER),
  gone: [
    lump(
      [
        [-333.5, -13.8],
        [-331.7, -18.6],
        [-324, -15.9],
        [-325.7, -11.1],
      ],
      LOWER,
      18.4
    ),
    lump(
      [
        [-334.9, -4.5],
        [-331.6, -3.3],
        [-321.8, -8.3],
        [-324.1, -12.9],
        [-333.6, -8.2],
      ],
      LOWER,
      15.6
    ),
  ],
  create() {
    const s = new Shore(LOWER);
    const panes = new Panes();

    vault(s, panes, {
      ends: [
        [-324.85, -13.5],
        [-332.6, -16.2],
      ],
      half: 2.55,
      eaves: [14.8, 14.8],
      rise: 1.05,
      ribs: 12,
      posts: 3,
      floor: (p) => Math.max(ground(p), LANDING),
    });
    vault(s, panes, {
      ends: [
        [-322.95, -10.6],
        [-332.9, -5.8],
      ],
      half: 2.55,
      eaves: [12.25, 12.25],
      rise: 1.15,
      ribs: 16,
      posts: 3,
      floor: () => LANDING,
    });

    return { ...s.build(), glass: panes.build() };
  },
};

const LONG: Plan = [-347, -21];

const longVault: Monument = {
  id: "plimmerLongVault",
  name: "Plimmer Steps' long vault",
  site: Shore.site(LONG),
  gone: [
    lump(
      [
        [-362.4, -23.6],
        [-360.4, -28.9],
        [-331.7, -18.6],
        [-333.7, -13.4],
      ],
      LONG,
      27.5
    ),
  ],
  create() {
    const s = new Shore(LONG);
    const panes = new Panes();

    vault(s, panes, {
      ends: [
        [-332.7, -16],
        [-361.4, -26.2],
      ],
      half: 2.75,
      eaves: [18.55, 22.1],
      rise: 1.9,
      ribs: 44,
      posts: 8,
      floor: ground,
    });

    // The second stair, all the way up under it.
    const flights: [u: number, v: number, h: number, count: number][] = [
      [0, -0.5, LANDING, 0],
      [8.2, 0.3, 10.6, 19],
      [9.7, 0.3, 10.6, 0],
      [14.6, 0.4, 12.7, 12],
      [17, 0.4, 12.7, 0],
      [21, 0.4, 14.4, 10],
      [22.8, 0.4, 14.4, 0],
      [26.8, 0.4, 15.95, 9],
      [32, 0.4, 16.2, 0],
    ];

    for (let i = 1; i < flights.length; i++) {
      const [[u, v, h], [to, w, top, count]] = [flights[i - 1], flights[i]];
      const low: [Plan, Plan] = [on(u, v), on(u, -2.35)];
      const end: [Plan, Plan] = [on(to, w), on(to, -2.35)];

      if (count) {
        flight(s, low, end, [h, top], count);
        handrail(s, on(u, v - 0.12), on(to, w - 0.12), [h, top]);
      } else
        s.deck(
          [...low, end[1], end[0]],
          (p) => (p === low[0] || p === low[1] ? h : top),
          { foot: h - 1 },
          0x5e5e5e
        );

      // What holds it in, on the building's side and the slope's.
      const path = (v0: number, v1: number) => [on(u, v0), on(to, v1)];

      for (const [line, sides] of [
        [path(-2.35, -2.35), [0, 0.25]],
        [path(v, w), [-0.25, 0]],
      ] as const)
        s.use(FLANK).bar(
          line,
          sides,
          [(k) => Math.min(ground(line[k]), h) - 0.4, (k) => [h, top][k]],
          [0, count ? 0.6 : 0.3]
        );
    }

    return { ...s.build(), glass: panes.build() };
  },
};

const SLOPE: Plan = [-345, -24];

/** Boxes of concrete with shrubs in them, down the slope's north side. */
const plimmerSlope: Monument = {
  id: "plimmerSlope",
  name: "Plimmer Steps' brick slope",
  site: Shore.site(SLOPE),
  create() {
    const s = new Shore(SLOPE);

    for (let i = 0; i < 6; i++) {
      const u = 11.4 + i * 3.3;

      const ring: Plan[] = [
        on(u, 2.1),
        on(u + 2.9, 2.1),
        on(u + 2.9, 3),
        on(u, 3),
      ];

      const h = Math.max(...ring.map(ground));
      bed(s, ring, ground, { top: h, up: 0.62, thick: 0.14, tone: 0x565656 });
      shrubs(s, [on(u + 0.5, 2.55), on(u + 2.4, 2.55)], () => h, {
        gap: 0.62,
        wide: 0.95,
        tall: 0.75,
        seed: 31 + i,
        up: 0.5,
      });
    }

    // Old iron lamp posts.
    for (const p of [on(12.6, 3.7), on(29.4, 3.7)]) {
      const h = ground(p);
      s.use(0x3a3a3a);
      rod(
        s,
        [-0.2, 0.25, 0.3, 1, 1.05, 1.15, 1.2, 3.3].map((up) => s.at(p, h, up)),
        (i) => [0.17, 0.17, 0.11, 0.1, 0.14, 0.14, 0.07, 0.05][i],
        8
      );
      s.b.loft([round(s, p, h, 3.3, 0.08, 6), round(s, p, h, 3.42, 0.17, 6)]);
      s.use(0x808080, 0xffffff);
      s.b.loft([round(s, p, h, 3.42, 0.13, 6), round(s, p, h, 3.84, 0.19, 6)]);
      s.use(0x3a3a3a);
      s.b.loft([
        round(s, p, h, 3.84, 0.24, 6),
        round(s, p, h, 4.05, 0.08, 6),
        round(s, p, h, 4.2, 0.02, 6),
      ]);
    }

    // A picnic table.
    const table: Plan = [-334.6, -21.6];
    const h = ground(table);
    s.use(0x707070);
    s.b.loft([0.7, 0.76].map((up) => square(s, table, h, up, 1.8, UP, 0.75)));

    for (const side of [-0.68, 0.68]) {
      const p: Plan = [table[0] - UP[1] * side, table[1] + UP[0] * side];
      s.b.loft([0.42, 0.47].map((up) => square(s, p, h, up, 1.8, UP, 0.28)));
    }

    s.use(0x484848);

    for (const end of [-0.6, 0.6]) {
      const p: Plan = [table[0] + UP[0] * end, table[1] + UP[1] * end];

      const q = (side: number): Plan => [
        p[0] - UP[1] * side,
        p[1] + UP[0] * side,
      ];

      s.beam(s.at(q(-0.8), h, 0.4), s.at(q(0.8), h, 0.4), 0.05, 0.08);
      s.beam(s.at(q(-0.62), h, -0.05), s.at(q(-0.25), h, 0.7), 0.06);
      s.beam(s.at(q(0.62), h, -0.05), s.at(q(0.25), h, 0.7), 0.06);
    }

    bin(s, [-337.9, -23.4], ground([-337.9, -23.4]), UP, 0x5c5c5c);

    return s.build();
  },
};

const OAK: Plan = [-356.3, -33.2];
const PATH: Plan = [-366, -40];

/** The path's edges up from the vault, each from the foot. */
const RIGHT: Plan[] = [
  [-363.4, -30.4],
  [-363.9, -32.2],
  [-366, -35],
  [-368.7, -38.9],
  [-371.8, -42.3],
  [-374.1, -46],
  [-376, -49.8],
];

const LEFT: Plan[] = [
  [-353.4, -30.4],
  [-356.2, -31.3],
  [-359.6, -32.4],
  [-362.2, -34.9],
  [-364.7, -37.7],
  [-366.2, -40.2],
  [-368.4, -43.7],
];

const plimmerOak: Monument = {
  id: "plimmerOak",
  name: "Plimmer's Oak and the path up to Boulcott Street",
  site: Shore.site(PATH),
  create() {
    const s = new Shore(PATH);

    // Brick walls, capped, with the bush behind the one on the left.
    for (const [path, [near, far]] of list<[Plan[], [number, number]]>(
      [LEFT, [-0.25, 0]],
      [RIGHT, [0, 0.25]]
    )) {
      s.use(0x585858).bar(
        path,
        [near, far],
        [(i) => ground(path[i]) - 0.4, (i) => high(path[i])],
        [0, 0.5]
      );
      s.use(0x6a6a6a).bar(
        path,
        [near - 0.04, far + 0.04],
        [(i) => high(path[i]), (i) => high(path[i])],
        [0.5, 0.57]
      );
    }

    shrubs(s, beside(LEFT, -0.95), high, {
      gap: 1.05,
      wide: 1.3,
      tall: 1,
      seed: 41,
      up: 0.1,
    });
    shrubs(s, beside(RIGHT, 0.85), high, {
      gap: 0.95,
      wide: 1.1,
      tall: 1,
      seed: 42,
    });
    clumps(
      s,
      [
        [-355, -31.6],
        [-359.2, -33],
        [-360.5, -35],
        [-355, -34.4],
      ],
      high,
      { seed: 43, gap: 0.95, tall: 0.6 }
    );

    // The oak: a hollow stump of a trunk, and a few limbs without a leaf.
    const h = ground(OAK);

    const limb = (
      path: readonly (readonly [e: number, n: number, up: number])[],
      thick: readonly number[],
      sides = 6
    ) =>
      rod(
        s,
        path.map(([e, n, up]): Vec => s.at([OAK[0] + e, OAK[1] + n], h, up)),
        (i) => thick[i],
        sides
      );

    s.use(0x545454);
    limb(
      [
        [0, 0, -0.4],
        [0, 0, 0.3],
        [0.05, -0.05, 1.2],
        [0.15, 0.05, 2.4],
        [0.3, 0.1, 3.5],
        [0.25, 0.2, 4.4],
      ],
      [0.85, 0.66, 0.5, 0.46, 0.4, 0.28],
      9
    );
    s.use(0x2e2e2e);
    limb(
      [
        [-0.3, 0.28, 0.5],
        [-0.26, 0.26, 1.1],
        [-0.14, 0.3, 1.9],
      ],
      [0.12, 0.24, 0.08]
    );
    s.use(0x6a6a6a);

    for (const [path, thick] of list<[[number, number, number][], number[]]>(
      [
        [
          [0.3, 0.1, 3.4],
          [1, 0.5, 4.4],
          [2, 0.3, 4.9],
          [2.6, 1, 5.7],
          [3.4, 0.8, 6],
        ],
        [0.28, 0.2, 0.15, 0.1, 0.05],
      ],
      [
        [
          [0.25, 0.2, 4.2],
          [0, 0.9, 5.3],
          [0.5, 1.4, 6.2],
          [0.2, 2.1, 7.1],
        ],
        [0.27, 0.18, 0.12, 0.05],
      ],
      [
        [
          [0.3, 0, 4],
          [0.9, -0.9, 5],
          [1.9, -1.4, 5.3],
          [2.3, -2.3, 6.2],
        ],
        [0.24, 0.17, 0.12, 0.05],
      ],
      [
        [
          [2, 0.3, 4.9],
          [2.4, -0.5, 5.6],
          [3.1, -0.6, 6.4],
        ],
        [0.13, 0.09, 0.04],
      ],
      [
        [
          [0, 0.9, 5.3],
          [-0.8, 1, 5.9],
          [-1.2, 1.6, 6.7],
        ],
        [0.13, 0.09, 0.04],
      ]
    ))
      limb(path, thick, 5);

    return s.build();
  },
};

const COURT: Plan = [-381.5, -57.5];

/** The court's walls: down the steps' right side and on round. */
const ROUND: Plan[] = [
  [-387.5, -55.4],
  [-384.1, -57.6],
  [-384.5, -59.3],
  [-383.9, -61.1],
  [-382.4, -62.8],
  [-380.7, -63.7],
  [-378.4, -62.9],
  [-377.1, -61.2],
  [-376.9, -57.6],
];

const PAVEMENT = 25.95;

const plimmerCourt: Monument = {
  id: "plimmerCourt",
  name: "The court below Boulcott Street",
  site: Shore.site(COURT),
  create() {
    const s = new Shore(COURT);

    const floor = (p: Plan) =>
      Math.max(high(p), 23.5 - Math.max(0, p[1] + 56.8) * 0.37);

    laid(
      s,
      [
        [-382.6, -54.9],
        [-383.9, -57.3],
        ...ROUND.slice(1),
        [-374.7, -52.6],
        [-376.2, -50.2],
        [-380.7, -55.8],
      ],
      floor,
      0x5c5c5c,
      1.5
    );

    // Wide brick steps down from the street, along the building.
    const top: [Plan, Plan] = [
      [-387.4, -55.1],
      [-386.1, -52.8],
    ];

    for (let i = 0; i < 16; i++) {
      const [t, u] = [i / 16, (i + 1) / 16];
      const h = 23.5 + (PAVEMENT - 23.5) * u;

      const [l, r]: [Plan, Plan] = [
        [-383.9, -57.3],
        [-382.6, -54.9],
      ];

      s.deck(
        [
          between(l, top[0], t),
          between(r, top[1], t),
          between(r, top[1], u),
          between(l, top[0], u),
        ],
        h,
        { foot: 22.6, side: 0x5a5a5a },
        0x666666
      );
    }

    laid(
      s,
      [top[1], top[0], [-388.7, -54.6], [-387.4, -52.1]],
      (p) => Math.max(high(p), PAVEMENT),
      0x585858
    );
    handrail(s, [-382.9, -54.95], [-386.1, -53.1], [23.5, PAVEMENT]);

    s.use(0x828282);
    wall(s, ROUND, ground, [-0.2, 0.05], PAVEMENT, 0.05);
    s.use(0x6c6c6c).bar(
      ROUND,
      [-0.24, 0.09],
      [PAVEMENT, PAVEMENT],
      [0.05, 0.15]
    );
    palings(s, beside(ROUND, -0.08), () => PAVEMENT, {
      tall: 1.1,
      kerb: 0.14,
      gap: 0.16,
    });

    // A round bed of brick, with a curved seat along the front.
    const tub: Plan = [-382.1, -60.5];

    const loop = (r: number) =>
      Array.from({ length: 16 }, (_, i): Plan => {
        const angle = (i / 16) * Math.PI * 2;

        return [tub[0] + Math.cos(angle) * r, tub[1] + Math.sin(angle) * r];
      });

    bed(s, loop(1.45), ground, {
      top: 24.25,
      up: 0.35,
      thick: 0.2,
      tone: 0x666666,
      seed: 51,
      gap: 0.7,
      tall: 0.5,
    });

    const arc = Array.from({ length: 11 }, (_, i): Plan => {
      const angle = -0.9 + (i / 10) * 2.9;

      return [tub[0] + Math.cos(angle) * 1.75, tub[1] + Math.sin(angle) * 1.75];
    });

    s.use(0x4a4a4a).bar(arc, [-0.08, 0.12], [23, 23.95], [0, -0.06]);

    for (const k of [0.24, 0.12, 0, -0.12, -0.24])
      s.use(0x707070).bar(
        arc,
        [k - 0.045, k + 0.045],
        [23.95, 23.95],
        [-0.06, 0]
      );

    return s.build();
  },
};

export const plimmerSteps: Monument[] = [
  lowerSteps,
  lowerVaults,
  longVault,
  plimmerSlope,
  plimmerOak,
  plimmerCourt,
];

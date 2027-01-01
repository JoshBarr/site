import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { Panes } from "../civic/quayParts";
import {
  bed,
  bench,
  bin,
  bollard,
  clumps,
  flight,
  groundOf,
  laid,
  lamp,
  over,
  palings,
  rod,
  shrubs,
  square,
  wall,
  list,
} from "./lambtonParts";

// Woodward Street, which is only for walking: the steps up to The
// Terrace round a small garden, the mouth of the subway under it, the steel
// "Spinning Top" in its ring of brick (Robert Jahnke, 2002) with the planter
// next to it, the walk along the arcade above, the paved forecourt north of
// that, and the bed of the big pōhutukawa over the road. Lower down there's the
// row of dark shopfronts with a car park on top, which the council has no
// building for.
//
// Where it all goes is off the council's aerial photo of 2025, OpenStreetMap
// and the lidar, and the look is off photos on wellingtonsteps.com and
// Wikimedia Commons. Guessed: what holds the arcade's walk up, the planting in
// the well beside it, the wall round the forecourt's trees, and its seats,
// which are only pale blocks from above. The subway goes in no further than
// its mouth. The shops' front is a metre nearer the street than it should be,
// or the slope the ground's drawn with there would cover it, and how it's split
// into bays and where the lamps and bollards are is off one photo from down the
// street, so they're right to a metre or two.

const ground = groundOf("woodwardStreet");
const high = over(ground, 0.06, 0.7);

const PEACH = 0x8c8c8c;
const BRICK = 0x606060;
const WHITE = 0xb4b4b4;

const TOP = 12.12;
const LANDING = 10.1;

const STEPS: Plan = [-347, 420];

/** The wall that the street's end is cut into: south, mouth, mouth, corner. */
const FACE: [Plan, Plan, Plan, Plan] = [
  [-347.7, 416.1],
  [-347.4, 418.3],
  [-347, 420.8],
  [-344.5, 422.5],
];

const terraceSteps: Monument = {
  id: "woodwardStreet",
  name: "Woodward Street's steps and subway",
  site: Shore.site(STEPS),
  create() {
    const s = new Shore(STEPS);

    // Up along the house, round a landing, and on up to the street.
    flight(
      s,
      [
        [-344.2, 414.1],
        [-344.2, 415.55],
      ],
      [
        [-347.9, 414.85],
        [-347.9, 416.05],
      ],
      [7.65, LANDING],
      14,
      [0x6c6c6c, 0x707070]
    );
    s.deck(
      [
        [-347.9, 414.85],
        [-347.9, 416.05],
        [-349.75, 416.1],
        [-349.75, 414.35],
        [-349, 414.95],
      ],
      LANDING,
      { foot: 9 },
      0x6c6c6c
    );
    flight(
      s,
      [
        [-349.75, 416.05],
        [-347.8, 416.05],
      ],
      [
        [-349.75, 419.7],
        [-347.5, 419.7],
      ],
      [LANDING, TOP],
      11,
      [BRICK, 0x666666]
    );

    // The footpath, out to the edge of all that, and the walk by the arcade.
    s.deck(
      [
        [-352.3, 413.6],
        [-350.5, 413.8],
        [-349.75, 414.35],
        [-349.75, 419.7],
        [-347.35, 419.7],
        [-347.1, 420.8],
        [-344.5, 422.5],
        [-346.6, 424.3],
        [-348.2, 422.9],
        [-351.2, 423.2],
        [-352.2, 423.2],
      ],
      TOP,
      { foot: 9.4, side: PEACH },
      0x5c5c5c
    );

    const walk: Plan[] = [
      [-344.5, 422.5],
      [-341.2, 440.5],
      [-340.6, 446.6],
      [-345, 446.6],
      [-343.9, 441.2],
      [-344.9, 435.2],
      [-346.9, 435.5],
      [-347.9, 428.8],
      [-345.9, 428.4],
      [-346.6, 424.3],
    ];

    const rising = ([, n]: Plan) =>
      TOP + (Math.min(Math.max(n - 424, 0), 18) / 18) * 0.54;

    s.deck(walk, rising, {}, BRICK);
    s.soffit(walk, rising, 0.35);

    for (const line of [walk.slice(3, 9), walk.slice(8, 10)])
      s.use(0x707070).bar(
        line,
        [-0.05, 0.12],
        [(i) => rising(line[i]), (i) => rising(line[i])],
        [-0.45, 0.1]
      );

    // The peach wall, with the subway's mouth in it.
    s.use(PEACH);
    wall(s, FACE.slice(0, 2), ground, [-0.2, 0.15], TOP, 0.1);
    wall(s, FACE.slice(2), ground, [-0.2, 0.15], TOP, 0.1);

    const sill = 8.35;
    const tall = 2.4;
    const full = (TOP - sill) * 1.15 + 0.1;

    /** In the mouth: how far across, how far out of the wall, and up. */
    const mouth = (t: number, out: number, up: number) => {
      const [e, n] = between(FACE[1], FACE[2], t);

      return s.at([e + 0.987 * out, n - 0.158 * out], sill, up);
    };

    const box = (
      [from, to]: [number, number],
      [back, front]: [number, number],
      [low, top]: [number, number]
    ) =>
      s.b.loft(
        [low, top].map((up) => [
          mouth(from, back, up),
          mouth(to, back, up),
          mouth(to, front, up),
          mouth(from, front, up),
        ])
      );

    box([0, 1], [-0.2, 0.15], [tall, full]);

    // Its top corners are cut off.
    for (const [side, next] of [
      [0, 0.18],
      [1, 0.82],
    ])
      s.b.loft(
        [-0.2, 0.15].map((out) => [
          mouth(side, out, tall - 0.5),
          mouth(side, out, tall),
          mouth(next, out, tall),
        ])
      );

    s.use(0x404040, 0x4a4a4a);
    box([0, 1], [-0.42, -0.34], [-0.2, tall]);
    s.use(0x808080, 0xffffff);
    box([0.3, 0.7], [-0.34, -0.28], [tall - 0.16, tall - 0.08]);

    // White rails: up the steps, round the top, and along the walk.
    const white = { tall: 1.05, kerb: 0.06, gap: 0.16, tone: WHITE };
    palings(
      s,
      [
        [-344.3, 415.68],
        [-347.75, 416.15],
      ],
      ([e]) => 7.65 + ((LANDING - 7.65) * (-344.2 - e)) / 3.7,
      white
    );

    const rails: Plan[][] = [
      FACE,
      [
        [-349.85, 414.4],
        [-349.85, 419.6],
      ],
      [
        [-351.2, 423.1],
        [-348.2, 422.8],
        [-346.7, 424.3],
        [-346, 428.3],
      ],
    ];

    for (const line of rails) palings(s, line, () => TOP + 0.05, white);

    palings(
      s,
      [
        [-344.9, 435.4],
        [-343.95, 441.2],
        [-344.9, 446.4],
      ],
      rising,
      white
    );

    // And a wall along the footpath, with the well it keeps people out of.
    const back: Plan[] = [
      [-351.2, 423.1],
      [-349.4, 432.3],
      [-347.6, 441],
      [-346.9, 447],
    ];

    const edge = ([, n]: Plan) => 12.1 + Math.max(0, n - 432) * 0.014;
    s.use(0x7e7e7e);
    wall(s, back, ground, [-0.12, 0.12], (i) => edge(back[i]), 0.3);
    palings(s, back, (p) => edge(p) + 0.26, { ...white, tall: 0.8, gap: 0.5 });
    shrubs(
      s,
      [
        [-349.6, 424.6],
        [-348.8, 428],
      ],
      high,
      { seed: 61, gap: 1, wide: 1.5, tall: 1.5 }
    );
    shrubs(
      s,
      [
        [-348.5, 430],
        [-346.1, 441.5],
        [-346, 445],
      ],
      high,
      { seed: 62, gap: 1.05, wide: 1.4, tall: 1.2 }
    );

    // The garden in the corner of the steps.
    bed(
      s,
      [
        [-344.15, 415.95],
        [-343.3, 417.6],
        [-343.7, 418.2],
        [-347.2, 418.15],
        [-347.5, 416.45],
      ],
      ground,
      {
        top: 7.75,
        up: 0.62,
        thick: 0.22,
        tone: BRICK,
        seed: 63,
        gap: 0.6,
        tall: 0.35,
      }
    );
    shrubs(
      s,
      [
        [-344.6, 416.6],
        [-346.9, 417.1],
      ],
      () => 8.25,
      { seed: 64, gap: 0.8, wide: 1.5, tall: 1.9 }
    );
    s.use(0x4c4c4c);
    rod(
      s,
      [-0.3, 3, 7.4].map((up) => s.at([-343.75, 417.75], 7.75, up)),
      0.05,
      6
    );

    return s.build();
  },
};

const TOY: Plan = [-340.3, 417.7];

const spinningTop: Monument = {
  id: "spinningTop",
  name: "Spinning Top",
  site: Shore.site(TOY),
  create() {
    const s = new Shore(TOY);
    const radius = 1.35;
    const half = 1.75;
    // It lies on its rim and the end of its spindle.
    const lean = Math.atan2(radius, half);
    const h = ground(TOY) + 0.06;
    const [x, y] = [-0.68, 0.73];

    const along = [
      x * Math.cos(lean),
      y * Math.cos(lean),
      Math.sin(lean),
    ] as const;

    const ring = (at: number, r: number, sides: number) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = (i / sides) * Math.PI * 2;
        // Across it, level, and then square to both.
        const [c, d] = [Math.cos(angle) * r, Math.sin(angle) * r];

        return s.at(
          [
            TOY[0] + along[0] * at - y * c - x * Math.sin(lean) * d,
            TOY[1] + along[1] * at + x * c - y * Math.sin(lean) * d,
          ],
          h,
          half * Math.sin(lean) + along[2] * at + Math.cos(lean) * d
        );
      });

    const lens: [at: number, r: number][] = [
      [-0.28, 0.16],
      [-0.24, 0.42],
      [-0.17, 0.8],
      [-0.08, 1.14],
      [-0.015, radius],
    ];

    s.use(0xa8a8a8);
    s.b.loft(
      [...lens, ...lens.toReversed().map(([at, r]) => [-at, r] as const)].map(
        ([at, r]) => ring(at, r, 36)
      )
    );
    s.use(0x9a9a9a);

    for (const way of [-1, 1])
      s.b.loft(
        (
          [
            [0.2, 0.15],
            [0.42, 0.14],
            [0.44, 0.12],
            [1.1, 0.1],
            [1.62, 0.055],
            [half, 0.015],
          ] as const
        ).map(([at, r]) => ring(at * way, r, 12))
      );

    // Three boxes of weathered steel, planted, on a plinth of brick.
    const plinth: [Plan, Plan, Plan, Plan] = [
      [-337.5, 418.9],
      [-334.1, 418.5],
      [-334.7, 414.7],
      [-337.7, 415.2],
    ];

    s.deck(plinth, 6.95, { up: 0.1, foot: 6.1, side: BRICK }, BRICK);

    const at = (u: number, v: number) =>
      between(
        between(plinth[0], plinth[1], u),
        between(plinth[3], plinth[2], u),
        v
      );

    for (const k of [0, 1, 2]) {
      const [u, v] = [0.06 + k * 0.31, 0.27 + k * 0.31];
      bed(s, [at(u, 0.05), at(v, 0.05), at(v, 0.95), at(u, 0.95)], ground, {
        top: 6.95,
        up: 0.75,
        thick: 0.05,
        tone: 0x525252,
        seed: 71 + k,
        gap: 0.5,
        tall: 0.45,
      });
    }

    return s.build();
  },
};

const FORE: Plan = [-336, 450];

const terraceForecourt: Monument = {
  id: "terraceForecourt",
  name: "The forecourt of 89 The Terrace",
  site: Shore.site(FORE),
  create() {
    const s = new Shore(FORE);

    // The drawn ground falls away to the next building, and the paving doesn't.
    laid(
      s,
      [
        [-341.1, 440.6],
        [-327.8, 438.4],
        [-326.9, 443.6],
        [-328, 447],
        [-340.6, 447.2],
      ],
      (p) => Math.max(high(p), 12.66),
      0x565656,
      3
    );

    s.use(0x8c8c8c);

    for (const p of list<Plan>([-342.7, 447.6], [-343, 444]))
      s.b.loft(
        [-0.2, 0.48].map((up) => square(s, p, 12.64, up, 1.1, [0.98, -0.17]))
      );

    // A low wall round the trees in the corner.
    const trees: Plan[] = [
      [-340.3, 445.6],
      [-340.9, 441.4],
      [-328.8, 439.4],
      [-328.1, 443.6],
    ];

    bed(s, trees, ground, {
      top: 12.66,
      up: 0.42,
      thick: 0.25,
      tone: 0x7c7c7c,
      seed: 81,
      gap: 1.05,
      tall: 0.5,
    });

    return s.build();
  },
};

const ISLE: Plan = [-361.3, 431];

/** Where the big pōhutukawa stands, by the kerb. */
const ISLAND: Plan[] = [
  [-360.5, 424.8],
  [-360, 431],
  [-359.9, 437],
  [-361.2, 437.6],
  [-362.5, 433.5],
  [-362.7, 429],
  [-361.9, 425],
];

const terraceTree: Monument = {
  id: "terraceTree",
  name: "The pōhutukawa's bed on The Terrace",
  site: Shore.site(ISLE),
  create() {
    const s = new Shore(ISLE);

    // A mound, edged with stone, up to the trunk.
    const mound = (rows: [inward: number, up: number][]) =>
      s.b.loft(
        rows.map(([t, up]) =>
          ISLAND.map((p) => s.at(between(p, ISLE, t), ground(p), up))
        ),
        { caps: rows.length < 3 }
      );

    s.use(0x6c6c6c);
    mound([
      [0, -0.15],
      [0, 0.22],
      [0.1, 0.24],
    ]);
    s.use(0x444444);
    mound([
      [0.08, 0.2],
      [0.5, 0.48],
    ]);
    clumps(
      s,
      ISLAND.map((p) => between(p, ISLE, 0.15)),
      ground,
      { seed: 91, gap: 0.8, tall: 0.3, up: 0.3 }
    );

    return s.build();
  },
};

/** Along the shops' front, up the street to down. */
const FRONT: [Plan, Plan] = [
  [-325, 417.5],
  [-312.3, 414.8],
];

const shops: Monument = {
  id: "woodwardShops",
  name: "The shops under Woodward Street's car park",
  site: Shore.site(FRONT[0]),
  create() {
    const s = new Shore(FRONT[0]);
    const panes = new Panes();
    const [a, b] = FRONT;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const along: Plan = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];

    /** `far` m down the street, and `out` from the wall. */
    const on = (far: number, out = 0): Plan => [
      a[0] + along[0] * far + along[1] * out,
      a[1] + along[1] * far - along[0] * out,
    ];

    const [cars, head, top] = [9.8, 8.1, 11.3];

    s.deck(
      [
        ...FRONT,
        [-311.2, 428.5],
        [-311.2, 435],
        [-321.5, 436.5],
        [-322.2, 433.6],
      ],
      cars,
      { foot: 3, side: 0x6c6c6c },
      0x4e4e4e
    );

    // Blockwork, in courses, up past the cars.
    s.use(0x747474);
    s.bar(FRONT, [-0.25, 0], [3, top]);
    s.use(0x5e5e5e);

    for (let h = head + 0.45; h < top - 0.1; h += 0.45)
      s.bar([on(0), on(long)], [-0.01, 0.02], [h, h], [0, 0.035]);

    // Dark joinery: a cornice, posts, and glass over a panelled foot.
    const dark = 0x3c3c3c;
    s.use(dark);
    s.bar(FRONT, [-0.05, 0.38], [head, head], [-0.12, 0.1]);
    s.bar(FRONT, [-0.05, 0.16], [head, head], [-0.55, -0.12]);
    const bays = 5;
    const out: Vec = [along[1], 0, along[0]];

    for (let i = 0; i <= bays; i++) {
      const far = 0.2 + ((long - 0.4) * i) / bays;
      s.use(dark).bar([on(far - 0.16), on(far + 0.16)], [0, 0.24], [3, head]);

      if (i === bays) break;
      const ends = [far + 0.16, far + (long - 0.4) / bays - 0.16];
      const [p, q] = ends.map((k) => on(k, 0.06));
      const [upper, lower] = ends.map((k) => ground(on(k, 1)) + 0.25);

      s.use(0x484848);
      s.bar(
        [on(ends[0]), on(ends[1])],
        [0, 0.14],
        [3, (k) => [upper, lower][k]]
      );
      panes.sheet(
        [
          s.at(p, upper),
          s.at(q, lower),
          s.at(q, head, -0.5),
          s.at(p, head, -0.5),
        ],
        out,
        2,
        1
      );
    }

    // The blank board over the street, and arms with a lamp on the end of each.
    s.use(0x444444);
    s.bar([on(8.6, 0.1), on(8.6, 1.9)], [-0.06, 0.06], [8.25, 8.25], [0, 1.8]);

    for (const [far, up] of [
      [3, 2.2],
      [6.2, 2.9],
      [10.6, 2.5],
    ]) {
      const arm = (reach: number, over: number) =>
        s.at(on(far, reach), head + 0.3, over);

      s.use(0x4a4a4a);
      s.beam(arm(0.1, 0), arm(0.1, up), 0.09);
      s.beam(arm(0.1, up), arm(1.5, up), 0.08);
      s.beam(arm(0.8, up - 0.08), arm(1.55, up - 0.08), 0.18, 0.1);
    }

    return { ...s.build(), glass: panes.build() };
  },
};

const LANE: Plan = [-304, 410];

const lane: Monument = {
  id: "woodwardLane",
  name: "Woodward Street's bollards, lamps, bins and bench",
  site: Shore.site(LANE),
  create() {
    const s = new Shore(LANE);

    for (const p of list<Plan>(
      [-303.2, 407.5],
      [-302.3, 412.2],
      [-305.2, 412.7],
      [-308.2, 413.2],
      [-311.3, 413.7],
      [-314.5, 414.2]
    ))
      bollard(s, p, ground(p), { tone: 0x3a3a3a, tall: 0.88 });

    for (const [p, way] of list<[Plan, Plan]>(
      [
        [-303.9, 407.2],
        [0.17, 1],
      ],
      [
        [-310.9, 414.4],
        [-0.17, -1],
      ]
    )) {
      const h = ground(p);
      s.use(BRICK);
      s.b.loft([-0.3, 0.36].map((up) => square(s, p, h, up, 0.6, way)));
      lamp(s, p, h, way, 3.9);
    }

    for (const p of list<Plan>([-292.8, 406.5], [-293.7, 406.65]))
      bin(s, p, ground(p), [0.17, 1], 0x4a4a4a);

    // Its back is to the building.
    bench(
      s,
      [
        [-295.5, 405.85],
        [-297.1, 406.13],
      ],
      ground([-296.3, 406])
    );

    return s.build();
  },
};

export const woodwardStreet: Monument[] = [
  lane,
  shops,
  terraceSteps,
  spinningTop,
  terraceForecourt,
  terraceTree,
];

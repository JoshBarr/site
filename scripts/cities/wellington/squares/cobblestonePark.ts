import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bikeStands,
  bush,
  drawn,
  inset,
  kerb,
  type Ground,
  laid,
  planting,
  tuft,
} from "./cubaParts";
import GROUND from "./cubaGround.json";

// Cobblestone Park, on Vivian Street in front of the university's architecture
// school, as Wraight + Associates laid it out in 2012: a lawn held up at its
// east end by walls that lean back, with lights let into them; a path across the
// block; gardens that take the rain; a small playground; and half a basketball
// court, with two long steps to sit on.
//
// The plan is the architects' own, in Architecture Now, set over the council's
// aerial photo of 2025, which has the walls, paths, lamps and slide where it
// does. Levels are the council's lidar. Walls, benches, blocks, the fence and
// the play tower are from Jeff Brass's photos with that article. Guessed: where
// each light is in the walls, the tower's back, what's planted, and that the
// stepping posts under the trees are still there. The fence is 4 m by its
// shadow in 2025.

const ground = drawn(GROUND.cobblestonePark);

const CONCRETE = 0x8c8c8c;
const TIMBER = 0x6a6a6a;
const DARK = 0x383838;

/** The lawn's corners: north-west, north-east, south-east, south-west. */
const LAWN: Plan[] = [
  [-345.1, -1036.1],
  [-321.3, -1040.9],
  [-327, -1049.9],
  [-346.1, -1046.1],
];

/** The lawn's level, up from the sea. */
const LEVEL = [12.94, 12.84, 13.02, 13.24];

/** Nearly flat, and nowhere under the drawn ground. */
const lawnLevel: Ground = (p) => {
  const t = Math.min(Math.max((p[0] + 345.6) / 21.5, 0), 1);
  const u = Math.min(Math.max((-1036.2 - 4.6 * t - p[1]) / 9.4, 0), 1);
  const north = LEVEL[0] + (LEVEL[1] - LEVEL[0]) * t;
  const south = LEVEL[3] + (LEVEL[2] - LEVEL[3]) * t;

  return Math.max(north + (south - north) * u, ground(p));
};

/** A bench of slats that turn down at its ends, as all the park's are. */
function slatBench(s: Shore, from: Plan, to: Plan, back = false) {
  const h = Math.max(ground(from), ground(to));
  const low = Math.min(ground(from), ground(to)) - 0.05;
  s.use(TIMBER);

  for (let i = 0; i < 6; i++) {
    const [a, b] = beside([from, to], (i - 2.5) * 0.115);
    s.beam(s.at(a, h, 0.42), s.at(b, h, 0.42), 0.095, 0.07);

    for (const p of [between(a, b, 0.02), between(a, b, 0.98)])
      s.beam(s.at(p, low), s.at(p, h, 0.39), 0.075, 0.095);
  }

  if (!back) return;

  // The back is only along half of it.
  const [a, b] = beside([from, to], 0.32);

  for (const up of [0.56, 0.68, 0.8])
    s.beam(s.at(a, h, up), s.at(between(a, b, 0.55), h, up), 0.05, 0.095);
}

/** A concrete edge round a bed, open or closed. */
const edge = (s: Shore, path: Plan[], tall: number, wide = 0.24) =>
  kerb(s, path, ground, {
    tall,
    wide: [-wide / 2, wide / 2],
    sunk: 0.35,
  });

const MIDDLE: Plan = [-329, -1048];

const west: Monument = {
  id: "cobblestonePark",
  name: "Cobblestone Park",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(19);

    s.use(0x565656);
    laid(s, inset(LAWN, 0.25), lawnLevel, { up: 0.085 });

    // Its walls lean back, more the higher they are. Each side is cut up as the
    // ground is.
    for (const [i, a] of LAWN.entries()) {
      const c = LAWN[(i + 1) % 4];
      const count = i % 2 ? 4 : 8;

      const line = Array.from({ length: count + 1 }, (_, k) =>
        between(a, c, k / count)
      );

      const top = (k: number) => lawnLevel(line[k]);
      const foot = (k: number) => Math.min(ground(line[k]), top(k));
      s.use(CONCRETE).sweep(line, [
        [-0.32, (k) => foot(k) - 0.15],
        [0, top, 0.1],
        [0.3, top, 0.1],
        [0.3, (k) => top(k) - 0.3],
      ]);
    }

    // Lights let into the two tall walls, anywhere.
    for (const [a, c, count] of [
      [LAWN[0], LAWN[1], 13],
      [LAWN[1], LAWN[2], 9],
    ] satisfies [Plan, Plan, number][])
      for (let i = 0; i < count; i++) {
        const t =
          count === 13 ? 0.42 + (0.56 * (i + any())) / count : (i + any()) / 9;

        const p = between(a, c, Math.min(Math.max(t, 0.03), 0.97));
        const deep = lawnLevel(p) - ground(p);

        if (deep < 0.35) continue;

        const u = 0.3 + 0.35 * any();
        const long = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const out: Plan = [-(c[1] - a[1]) / long, (c[0] - a[0]) / long];

        const spot = (v: number): Plan => [
          p[0] + out[0] * (0.32 * (1 - v) + 0.012),
          p[1] + out[1] * (0.32 * (1 - v) + 0.012),
        ];

        const h = (v: number) => ground(p) + deep * v;
        s.use(0x5e5e5e, i % 3 ? 0 : 0xb0b0b0).beam(
          s.at(spot(u - 0.16), h(u - 0.16)),
          s.at(spot(u + 0.16), h(u + 0.16)),
          0.11,
          0.03
        );
      }

    // Two young trees' beds, in the lawn's edge by the path.
    for (const p of [
      [-339.2, -1046.7],
      [-331.2, -1048],
    ] satisfies Plan[])
      for (let i = 0; i < 9; i++)
        tuft(
          s,
          [p[0] + (any() - 0.5) * 1.5, p[1] + (any() - 0.5) * 1],
          lawnLevel(p),
          { tall: 0.45 + any() * 0.25, up: 0.08 },
          any
        );

    s.use(CONCRETE);
    // South of the path, the second lawn and the bed beside it.
    edge(
      s,
      [
        [-349.5, -1055],
        [-345.9, -1050.9],
        [-343, -1050.9],
        [-331.3, -1052.4],
        [-335.2, -1062.2],
      ],
      0.16
    );
    edge(
      s,
      [
        [-331.1, -1052.5],
        [-327.8, -1053.1],
        [-333.3, -1061.5],
      ],
      0.3
    );

    // North of it, the long bed, with a deeper box of rushes at its corner.
    edge(
      s,
      [
        [-324.2, -1050.3],
        [-322.6, -1043.5],
        [-306.5, -1048.6],
      ],
      0.1,
      0.16
    );
    edge(
      s,
      [
        [-323.5, -1047],
        [-324.3, -1050.3],
        [-320.5, -1050.8],
        [-319.8, -1047.6],
        [-323.5, -1047],
      ],
      0.42
    );

    planting(
      s,
      [
        [-323.3, -1047.3],
        [-324, -1050],
        [-320.7, -1050.5],
        [-320, -1047.8],
      ],
      ground,
      { gap: 0.6, tall: 0.95, up: 0.2, seed: 3, bushes: 0 }
    );
    planting(
      s,
      [
        [-322, -1044.3],
        [-307, -1049],
        [-308.5, -1052],
        [-319.4, -1050.5],
        [-319.2, -1047],
        [-322.4, -1046.6],
      ],
      ground,
      { gap: 1.05, tall: 0.75, seed: 8, bushes: 0.6 }
    );
    planting(
      s,
      [
        [-331, -1053],
        [-328.3, -1053.5],
        [-333, -1060.8],
        [-334.6, -1061.5],
      ],
      ground,
      { gap: 0.9, tall: 0.85, seed: 12, bushes: 0.4 }
    );

    for (const [from, to, back] of [
      [[-346.2, -1036.6], [-345.9, -1034.3], false],
      [[-347.5, -1038.2], [-345.8, -1040], false],
      [[-347.9, -1041.4], [-345.9, -1042.6], false],
      [[-348.7, -1043.3], [-346.5, -1043.9], false],
      [[-349.2, -1045.8], [-346.7, -1045.3], true],
      [[-349.3, -1050.2], [-350.3, -1052.3], false],
    ] satisfies [Plan, Plan, boolean][])
      slatBench(s, from, to, back);

    // Three boards for posters stand on edge to Vivian Street, blank here.
    for (const p of [
      [-329.7, -1037.8],
      [-336.5, -1035.3],
      [-343.3, -1032.9],
    ] satisfies Plan[]) {
      const h = ground(p);

      const [a, c]: Plan[] = [
        [p[0] - 0.55, p[1] - 0.45],
        [p[0] + 0.55, p[1] + 0.45],
      ];

      s.use(DARK).bar([a, c], [-0.16, 0.16], [h, h], [-0.2, 2.95]);
      s.use(0x6c6c6c).bar(
        [between(a, c, 0.1), between(a, c, 0.9)],
        [-0.175, 0.175],
        [h, h],
        [0.7, 2.7]
      );
    }

    for (const p of [
      [-325.5, -1052.5],
      [-336.4, -1051.1],
      [-346.6, -1050.4],
    ] satisfies Plan[])
      s.twinLamp(p, ground(p), [1, -0.25], 5);

    return s.build();
  },
};

const PLAY: Plan = [-309, -1060];

/** The fence's posts round the court, and how high the top is at each, m. */
const FENCE: [at: Plan, tall: number][] = [
  [[-303.6, -1056.75], 3.6],
  [[-301, -1057.05], 3.8],
  [[-298.3, -1057.4], 4],
  [[-295.6, -1057.75], 4.2],
  [[-293.05, -1058.1], 4.3],
  [[-293.5, -1060.8], 4.3],
  [[-294, -1063.5], 4.3],
  [[-294.5, -1066.2], 4.2],
  [[-295, -1068.9], 4.1],
];

const COURT = 11.14;

const play: Monument = {
  id: "cobblestonePlay",
  name: "Cobblestone Park's playground and court",
  site: Shore.site(PLAY),
  create() {
    const s = new Shore(PLAY);
    const { b } = s;
    const any = chance(5);

    s.use(CONCRETE);
    // The rain garden, and the play garden beyond it.
    edge(
      s,
      [
        [-326, -1052.9],
        [-322.3, -1053.6],
        [-326, -1062],
        [-331, -1060],
        [-326, -1052.9],
      ],
      0.34
    );
    edge(
      s,
      [
        [-322.3, -1053.6],
        [-313.9, -1055],
        [-318.7, -1065.3],
        [-326, -1062],
      ],
      0.34
    );
    edge(
      s,
      [
        [-313.2, -1057.2],
        [-312.5, -1055],
        [-306.2, -1056.2],
      ],
      0.3
    );

    planting(
      s,
      [
        [-325.9, -1053.3],
        [-322.7, -1053.9],
        [-326.2, -1061.6],
        [-330.5, -1059.8],
      ],
      ground,
      { gap: 0.68, tall: 0.95, seed: 31, bushes: 0 }
    );
    planting(
      s,
      [
        [-322, -1054],
        [-314.4, -1055.4],
        [-315.2, -1057.2],
        [-322.6, -1055.6],
      ],
      ground,
      { gap: 0.85, tall: 0.65, seed: 33, bushes: 0.4 }
    );
    planting(
      s,
      [
        [-312.3, -1055.5],
        [-306.9, -1056.6],
        [-307.1, -1060],
        [-308, -1059.4],
        [-309.2, -1056.7],
        [-312.6, -1056.6],
      ],
      ground,
      { gap: 0.8, tall: 0.5, seed: 35, bushes: 0.3 }
    );

    // Blocks to step along, each with a stripe.
    for (const [from, to, count] of [
      [[-321.6, -1056.6], [-318.9, -1057.8], 3],
      [[-322.9, -1058.3], [-323.6, -1061.1], 4],
      [[-315.6, -1068.3], [-313.8, -1069], 2],
      [[-311.2, -1069.1], [-308.7, -1070], 3],
    ] satisfies [Plan, Plan, number][])
      for (let i = 0; i < count; i++) {
        const p = between(from, to, i / (count - 1));
        const way: Plan = [to[0] - from[0], to[1] - from[1]];
        s.use(0x8a8a8a).post(p, ground(p), 0.52, 0.56, way);
        const long = Math.hypot(...way);

        const across = [-0.285, 0.285].map((d): Plan => [
          p[0] - (way[1] / long) * d,
          p[1] + (way[0] / long) * d,
        ]);

        s.use(0x5a5a5a).bar(
          across,
          [-0.09, 0.09],
          [ground(p), ground(p)],
          [-0.2, 0.527]
        );
      }

    // Posts of different heights under the trees, with beams between them.
    const posts: Plan[] = [
      [-319.2, -1060.8],
      [-320.6, -1060.6],
      [-321, -1061.9],
      [-322.3, -1062.3],
    ];

    s.use(TIMBER);

    for (const [i, p] of posts.entries()) {
      for (const d of [-0.17, 0.17]) {
        const q: Plan = [p[0] + d, p[1] + d * (i % 2 ? 1 : -1)];
        s.post(q, ground(q) - 0.2, 0.9 + any() * 0.75, 0.15, [1, i % 2]);
      }

      if (i)
        s.beam(
          s.at(posts[i - 1], ground(p), 0.62),
          s.at(p, ground(p), 0.62),
          0.14
        );
    }

    bench(
      s,
      [
        [-308, -1059.6],
        [-308.8, -1057.6],
      ],
      ground,
      {
        back: true,
        tone: TIMBER,
      }
    );

    // The play tower: two decks with a net between them, and a slide.
    const top = ground([-310, -1062.3]);
    const way: Plan = [0.33, -0.94];

    const own = (c: Plan, x: number, y: number): Plan => [
      c[0] + way[0] * y - way[1] * x,
      c[1] + way[1] * y + way[0] * x,
    ];

    const decks: [Plan, half: number, up: number, tall: number][] = [
      [[-310, -1062.3], 0.62, 1.25, 2.75],
      [[-309, -1065.1], 0.5, 0.95, 2.35],
    ];

    for (const [c, half, up, tall] of decks) {
      const ring = [
        [-half, -half],
        [half, -half],
        [half, half],
        [-half, half],
      ].map(([x, y]) => own(c, x, y));

      b.sides = 6;

      for (const [i, p] of ring.entries()) {
        s.use(i % 2 ? 0x8e8e8e : 0x565656);
        b.cylinder(s.at(p, top, -0.2), s.at(p, top, tall), 0.06);
      }

      s.use(0x4c4c4c);
      b.loft([
        ring.map((p) => s.at(p, top, up - 0.08)),
        ring.map((p) => s.at(p, top, up)),
      ]);

      // A panel to each side, over the deck.
      s.use(0x606060);

      for (const [i, j] of [
        [0, 3],
        [1, 2],
      ])
        s.beam(
          s.at(ring[i], top, up + 0.5),
          s.at(ring[j], top, up + 0.5),
          0.04,
          0.62
        );
    }

    b.sides = 5;
    s.use(0x8a8a8a);

    for (const x of [-0.45, -0.15, 0.15, 0.45])
      s.cable(
        s.at(own(decks[0][0], x, 0.62), top, 1.2),
        s.at(own(decks[1][0], x, -0.5), top, 0.92),
        0.018
      );

    const net = (x: number, t: number) =>
      s.at(
        between(own(decks[0][0], x, 0.62), own(decks[1][0], x, -0.5), t),
        top,
        1.2 - 0.28 * t
      );

    for (const t of [0.15, 0.32, 0.5, 0.68, 0.85])
      s.cable(net(-0.45, t), net(0.45, t), 0.018);

    const slide = [
      [0.62, 1.25],
      [1.15, 1.12],
      [2.6, 0.42],
      [3.1, 0.28],
      [3.7, 0.26],
    ].map(([y, up]) => ({ c: own(decks[0][0], 0, -y), up }));

    for (let i = 1; i < slide.length; i++) {
      const [p, q] = [slide[i - 1], slide[i]];
      s.use(0xa0a0a0).beam(
        s.at(p.c, top, p.up),
        s.at(q.c, top, q.up),
        0.5,
        0.04
      );
      s.use(0x7a7a7a);

      for (const off of [-0.27, 0.27]) {
        const [u, v] = beside([p.c, q.c], off);
        s.beam(
          s.at(u, top, p.up + 0.08),
          s.at(v, top, q.up + 0.08),
          0.05,
          0.18
        );
      }
    }

    b.sides = 8;

    // Two long steps down to the court.
    s.steps(
      [
        [-305.55, -1056.4],
        [-305.5, -1070.8],
      ],
      [
        [-306.9, -1056.4],
        [-306.9, -1070.6],
      ],
      [COURT + 0.04, COURT + 0.46],
      2,
      { foot: COURT - 0.3 },
      0x949494
    );

    // The wall under the fence, and the fence: four rows of fine mesh.
    const line = FENCE.map(([p]) => p);
    s.use(CONCRETE);
    edge(s, [[-305.6, -1056.45], ...line.slice(0, 5), [-290.2, -1058.3]], 0.3);
    edge(s, line.slice(4), 0.18);
    edge(
      s,
      [
        [-290.3, -1058.4],
        [-291.2, -1062.5],
        [-293.5, -1068.6],
      ],
      0.12,
      0.14
    );
    edge(
      s,
      [
        [-295, -1068.9],
        [-305.4, -1071.3],
      ],
      0.45
    );

    for (const [i, [p, tall]] of FENCE.entries()) {
      const h = ground(p);
      s.use(0x4a4a4a).post(p, h, tall + 0.05, 0.11);

      if (i === FENCE.length - 1) break;

      const [q, next] = FENCE[i + 1];
      const k = ground(q);

      for (let row = 0; row <= 4; row++)
        s.beam(
          s.at(p, h, 0.35 + ((tall - 0.35) * row) / 4),
          s.at(q, k, 0.35 + ((next - 0.35) * row) / 4),
          0.05
        );

      // The mesh, coarser than it is.
      s.use(0x8c8c8c);

      for (let t = 1; t < 9; t++)
        s.cable(
          s.at(between(p, q, t / 9), h + ((k - h) * t) / 9, 0.35),
          s.at(
            between(p, q, t / 9),
            h + ((k - h) * t) / 9,
            tall + ((next - tall) * t) / 9
          ),
          0.011
        );

      for (let row = 0; row < 12; row++) {
        if (row % 3 === 0) continue;

        s.cable(
          s.at(p, h, 0.35 + ((tall - 0.35) * row) / 12),
          s.at(q, k, 0.35 + ((next - 0.35) * row) / 12),
          0.011
        );
      }
    }

    // The hoop.
    const hoop: Plan = [-294.9, -1063.1];
    const into: Plan = [-0.98, 0.2];

    const off = (d: number, side = 0): Plan => [
      hoop[0] + into[0] * d - into[1] * side,
      hoop[1] + into[1] * d + into[0] * side,
    ];

    const floor = ground(hoop);
    b.sides = 6;
    s.use(0x7c7c7c);
    b.cylinder(s.at(hoop, floor, -0.2), s.at(hoop, floor, 3.3), 0.07);
    s.beam(s.at(hoop, floor, 3.25), s.at(off(0.75), floor, 3.35), 0.08);
    s.use(0x3c3c3c).beam(
      s.at(off(0.78, -0.9), floor, 3.45),
      s.at(off(0.78, 0.9), floor, 3.45),
      0.05,
      1.05
    );
    s.use(0x8a8a8a);

    const rim = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;

      return s.at(
        off(1.06 + Math.cos(a) * 0.23, Math.sin(a) * 0.23),
        floor,
        3.05
      );
    });

    for (let i = 1; i < rim.length; i++) s.cable(rim[i - 1], rim[i], 0.014);

    b.sides = 8;

    for (const p of [
      [-316.1, -1053.9],
      [-305.9, -1055.7],
      [-295.9, -1056.9],
      [-307.6, -1066.4],
    ] satisfies Plan[])
      s.twinLamp(p, ground(p), [1, -0.25], 5);

    // The beds along the streets.
    planting(
      s,
      [
        [-303, -1052],
        [-290.5, -1054.9],
        [-290.5, -1055.3],
        [-302.9, -1053.4],
      ],
      ground,
      { gap: 0.95, tall: 1.05, seed: 41, bushes: 0.85 }
    );
    planting(
      s,
      [
        [-292.6, -1058.7],
        [-290.8, -1058.8],
        [-291.5, -1062.5],
        [-293.5, -1068],
        [-294.4, -1068],
      ],
      ground,
      { gap: 0.95, tall: 1.05, seed: 43, bushes: 0.8 }
    );

    bush(
      s,
      [-297.5, -1071.2],
      ground([-297.5, -1071.2]),
      { wide: 1.4, tall: 1.1 },
      any
    );

    bikeStands(
      s,
      [
        [-289.1, -1060.2],
        [-289.7, -1062.6],
      ],
      ground,
      2
    );

    return s.build();
  },
};

export const cobblestonePark: Monument[] = [west, play];

import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  close,
  ground,
  hedge,
  inside,
  IRON,
  palings,
  plans,
  shrub,
} from "./parliamentParts";

// The lower end of Bolton Street Cemetery, over Bowen Street: the knoll of old
// graves where the footbridge comes down, the wall round its west side, the
// paths through the grass to the road, and the wall that holds the grass up over
// Bowen Street.
//
// Each stone is where there's one on the council's aerial photo of 2025, as
// far as the trees let it be seen, and looks the way its shadow says. The walls
// are as high as the lidar's. What the stones look like (round and pointed
// tops, obelisks, crosses on steps, plots with kerbs and railings) is from
// photos on Wikimedia Commons ("Ramp in the Bolton Street Memorial Park",
// "Thorndon Cemetery 1", "Bolton Street cross simple 01").
//
// Guessed: which of those each stone is, its height, and the stones under the
// trees, which are left out. There are statues on some graves, which are left
// out too, and the footbridge is ../monuments/denisMcGrathBridge.ts's.

const SITE: Plan = [-438, 804];

/** Standing stones, from the west. */
const STONES = plans(
  [-447.6, 817.3],
  [-448.8, 816.1],
  [-446.6, 816.4],
  [-449.5, 814.5],
  [-448.5, 813.6],
  [-450.2, 812.7],
  [-449.1, 811.2],
  [-450.7, 811.1],
  [-450, 810.1],
  [-450.5, 807.3],
  [-451.1, 803.2],
  [-451, 802],
  [-440.9, 810.7],
  [-439.4, 811.3],
  [-437.6, 810.4],
  [-440.3, 809.4],
  [-438.8, 809],
  [-440.2, 807.9],
  [-441.9, 807.2],
  [-440.7, 806.9],
  [-438.9, 807],
  [-441.6, 805.7],
  [-439.8, 805.6],
  [-441.1, 804.5],
  [-439.1, 803.6],
  [-441.4, 802.6],
  [-440.1, 802.8],
  [-438.9, 800.7],
  [-437.1, 800.4],
  [-433, 809.8],
  [-431.6, 809.4],
  [-429.4, 809.1],
  [-430.7, 807.3],
  [-448.4, 788.5],
  [-447.2, 786.5],
  [-450.3, 796.3],
  [-445.2, 795.5],
  [-447.4, 794.6],
  [-444, 788.5],
  [-446.2, 783.9]
);

/** Plots with a kerb: the middle, then half as far as they go each way. */
const PLOTS: [at: Plan, east: number, north: number, railed: boolean][] = [
  [[-435.3, 808.4], 1.25, 0.5, false],
  [[-433.1, 803], 1.25, 0.95, false],
  [[-421, 799.5], 0.95, 0.5, false],
  [[-422.1, 796.3], 1.3, 1.1, false],
  [[-419, 795.5], 1, 1.1, false],
  [[-432.8, 790.3], 1.3, 1.2, true],
  [[-435.2, 786.7], 1.2, 0.95, false],
  [[-426.6, 787.3], 1.2, 1.2, true],
  [[-421.3, 786.4], 1.1, 1.2, false],
  [[-421.3, 789.6], 1.1, 1.1, true],
];

/** A stone that looks east, on a plinth, `lean` a little out of true. */
function stone(s: Shore, p: Plan, any: () => number) {
  const h = ground(p);
  const wide = 0.27 + any() * 0.12;
  const tall = 0.85 + any() * 0.75;
  const deep = 0.06;
  const turn = (any() - 0.5) * 0.24;
  const lean = (any() - 0.5) * 0.12;
  const tone = 0x80 + Math.floor(any() * 0x30);

  const at = (out: number, along: number, up: number) =>
    s.at(
      [
        p[0] + out * Math.cos(turn) - along * Math.sin(turn) + lean * up,
        p[1] + out * Math.sin(turn) + along * Math.cos(turn),
      ],
      h,
      up
    );

  s.use((tone - 0x1a) * 0x10101);
  s.b.loft(
    [-0.25, 0.16].map((up) => [
      at(-0.15, -wide - 0.08, up),
      at(0.15, -wide - 0.08, up),
      at(0.15, wide + 0.08, up),
      at(-0.15, wide + 0.08, up),
    ])
  );
  s.use(tone * 0x10101);

  // Round on top, or pointed.
  const top: [along: number, up: number][] =
    any() < 0.62
      ? [
          [wide, tall - wide],
          [wide * 0.87, tall - wide * 0.5],
          [wide * 0.5, tall - wide * 0.13],
          [0, tall],
          [-wide * 0.5, tall - wide * 0.13],
          [-wide * 0.87, tall - wide * 0.5],
          [-wide, tall - wide],
        ]
      : [
          [wide, tall - wide * 1.2],
          [wide * 0.62, tall - wide * 0.5],
          [0, tall],
          [-wide * 0.62, tall - wide * 0.5],
          [-wide, tall - wide * 1.2],
        ];

  const face: [number, number][] = [[-wide, 0.16], [wide, 0.16], ...top];
  const middle = at(0, 0, tall * 0.5);

  for (const out of [-deep, deep])
    s.b.polygon(
      middle,
      face.map(([along, up]) => at(out, along, up))
    );

  for (const [i, [along, up]] of face.entries()) {
    const [next, rise] = face[(i + 1) % face.length];
    s.b.quad(
      middle,
      at(-deep, along, up),
      at(-deep, next, rise),
      at(deep, next, rise),
      at(deep, along, up)
    );
  }
}

/** A tall one on steps: an obelisk, or a cross. */
function tall(s: Shore, p: Plan, cross: boolean, tone: number) {
  const h = ground(p);
  s.use(tone - 0x101010).post(p, h - 0.25, 0.5, 0.95);
  s.use(tone - 0x080808).post(p, h, 0.5, 0.66);

  const square = (half: number, up: number): Vec[] =>
    [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ].map(([x, y]) => s.at([p[0] + x, p[1] + y], h, up));

  s.use(tone);

  if (!cross) {
    s.b.loft([square(0.22, 0.5), square(0.15, 1.95), square(0.01, 2.2)]);

    return;
  }

  s.b.loft([square(0.28, 0.5), square(0.14, 0.72)]);
  s.beam(s.at(p, h, 0.7), s.at(p, h, 1.85), 0.16);
  s.beam(
    s.at([p[0], p[1] - 0.36], h, 1.45),
    s.at([p[0], p[1] + 0.36], h, 1.45),
    0.15
  );
}

const graves: Monument = {
  id: "boltonGraves",
  name: "The graves at the lower end of Bolton Street Cemetery",
  site: Shore.site(SITE),
  create() {
    const s = new Shore(SITE);
    const any = chance(1840);

    for (const p of STONES) stone(s, p, any);

    for (const [i, p] of plans(
      [-443.6, 806.2],
      [-439, 811.9],
      [-436.9, 804.1],
      [-430.6, 793.4],
      [-425, 791]
    ).entries())
      tall(s, p, i % 2 === 1, [0x8a8a8a, 0x9c9c9c, 0x7c7c7c][i % 3]);

    for (const [[e, n], east, north, railed] of PLOTS) {
      const ring = plans(
        [e - east, n - north],
        [e + east, n - north],
        [e + east, n + north],
        [e - east, n + north],
        [e - east, n - north]
      );

      const h = ground([e, n]);
      const around = ring.map(ground);
      const level = Math.max(h, ...around) + 0.16;

      s.use(0x707070 + (Math.round(east * 10) % 4) * 0x060606);
      s.bar(ring, [-0.1, 0.1], [(i) => around[i], level], [-0.3, 0]);
      s.deck(ring.slice(0, 4), level, { up: -0.05 }, 0x5a5a5a);

      if (railed)
        palings(s, ring, { tall: 0.85, gap: 0.22, bay: 1.4, h: () => level });
      const head: Plan = [e - east + 0.35, n];
      s.use(0x929292).post(head, level, 0.28, 0.6).post(head, level, 1.25, 0.3);
    }

    // A flat stone, and what's left of a broken one.
    s.use(0x8c8c8c).post([-443.6, 806.3], ground([-443.6, 806.3]), 0.3, 0.9);

    for (let i = 0; i < 9; i++) {
      const p: Plan = [-437 + (any() - 0.5) * 1.5, 804.1 + (any() - 0.5) * 1.3];
      s.use(0x808080 + Math.floor(any() * 24) * 0x10101);
      s.boulder(p, ground(p) - 0.04, 0.28 + any() * 0.24, any);
    }

    return s.build();
  },
};

/** The wall's foot, from the slope on the north round to the south. */
const WALL = plans(
  [-447.4, 821.3],
  [-450.3, 819],
  [-452.2, 815.2],
  [-453, 810],
  [-453.3, 804],
  [-453.1, 795],
  [-452.9, 783]
);

const edges: Monument = {
  id: "boltonGravesEdges",
  name: "The wall and railings of Bolton Street Cemetery by Bowen Street",
  site: Shore.site([-443, 805]),
  create() {
    const s = new Shore([-443, 805]);
    const any = chance(1968);
    const line = close(WALL, 2);

    // Level with the knoll behind, which slopes away under it at its ends.
    const top = (i: number) => {
      const t = Math.min(1, (821.3 - line[i][1]) / 5);

      return 24.9 + 2 * Math.max(0, t);
    };

    s.use(0x6a6a6a).bar(line, [-0.14, 0.14], [22.9, top], [0, 0.1]);
    s.use(0x767676).bar(line, [-0.2, 0.2], [top, top], [0.1, 0.2]);

    // What the wall holds up, over ground that's drawn sloping down to it.
    const inner = line.map(([e, n]): Plan => [
      e + 3.1,
      n - (n > 815 ? 1.6 : 0),
    ]);

    s.use(0x4c4c4c);

    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const [c, d] = [inner[i], inner[i - 1]];

      const corners = [
        s.at(a, top(i - 1)),
        s.at(b, top(i)),
        s.at(c, Math.min(top(i), ground(c) + 0.05)),
        s.at(d, Math.min(top(i - 1), ground(d) + 0.05)),
      ];

      const under: Vec = [corners[0][0], corners[0][1] - 9, corners[0][2]];
      s.b.triangle(under, corners[0], corners[1], corners[2]);
      s.b.triangle(under, corners[0], corners[2], corners[3]);
    }

    // Ivy along it, grown over the edge.
    for (const [i, [e, n]] of line.entries()) {
      if (i % 2) continue;
      const size = 1.7 + any() * 0.8;
      shrub(s, [e + 0.3, n], size, any, 0x404040, top(i) - 0.25);
    }

    // The railing on the outside of the path round the graves.
    const rail = close(
      plans(
        [-445.6, 814.4],
        [-441, 815.3],
        [-437, 815.4],
        [-432.6, 814.7],
        [-428.8, 812.9],
        [-425.1, 809.9],
        [-421.8, 806.5]
      ),
      2.2
    );

    s.use(0x4c4c4c).railing(rail, (i) => ground(rail[i]), {
      gap: 2.2,
      tall: 1,
      rails: [0.5, 0.95],
      thick: 0.1,
    });

    // A board to read where the paths meet.
    const board: Plan = [-416.3, 818.9];
    const h = ground(board);
    s.use(IRON).post(board, h - 0.2, 0.85, 0.3, [1, 0.5]);
    s.beam(
      s.at([board[0] - 0.5, board[1] - 0.25], h, 0.95),
      s.at([board[0] + 0.5, board[1] + 0.25], h, 0.95),
      0.7,
      0.06
    );

    // Shrubs along the outside of the knoll.
    const bank = plans(
      [-444, 818],
      [-430, 818.2],
      [-423.5, 812],
      [-431, 815.8]
    );

    for (const p of plans(
      [-440.9, 816.6],
      [-437.4, 817],
      [-434.2, 816.6],
      [-430.1, 815.6],
      [-426.3, 812.9],
      [-423.6, 810.3]
    ))
      if (!inside(bank, p) || any() > 0.3)
        shrub(s, p, 1 + any() * 0.5, any, 0x464646);
    hedge(s, plans([-441.6, 812.2], [-438.9, 812.9]), 0.8, 0.6, 9, 0x424242);

    return s.build();
  },
};

/**
 * The wall over Bowen Street, from its west end: how high its top is, and how
 * far the grass behind is filled, which is as far as the path by its east end.
 */
const BANK: [at: Plan, top: number, filled: number][] = [
  [[-437, 841.6], 20.4, 0],
  [[-434.3, 843.3], 20.4, 5],
  [[-428, 837.5], 20.2, 5],
  [[-420, 829.6], 20.1, 5],
  [[-411, 820.8], 19.8, 3.6],
  [[-405, 815], 19, 1.7],
  [[-401.2, 811.3], 17.6, 0.9],
];

const street: Monument = {
  id: "boltonStreetWall",
  name: "The wall under Bolton Street Cemetery on Bowen Street",
  site: Shore.site([-418, 827]),
  create() {
    const s = new Shore([-418, 827]);
    const line = BANK.map(([at]) => at);
    const top = (i: number) => BANK[i][1];
    s.use(0x707070).bar(line, [-0.16, 0.16], [14.6, top], [0, 0]);
    s.use(0x9a9a9a).bar(line, [-0.22, 0.22], [top, top], [-0.02, 0.14]);

    // The grass behind, over ground that's drawn sloping down to the kerb. It
    // has corners every metre or so both ways, to lie close on that ground. It
    // starts at the corner: the wall's west end runs back into the slope.
    const edge = BANK.slice(2).flatMap(([q, high, deep], i) => {
      const [p, low, shallow] = BANK[i + 1];
      const steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));

      return Array.from({ length: steps + 1 }, (_, k) => k / steps)
        .slice(i ? 1 : 0)
        .map((t) => ({
          e: p[0] + (q[0] - p[0]) * t,
          n: p[1] + (q[1] - p[1]) * t,
          top: low + (high - low) * t,
          filled: shallow + (deep - shallow) * t,
        }));
    });

    const rows = [0, 0.2, 0.4, 0.6, 0.8, 1].map((part) =>
      edge.map(({ e, n, top: high, filled }) => {
        const p: Plan = [e - part * filled * 0.7, n - part * filled * 0.72];

        // Level behind the wall, until the ground comes up to meet it.
        const lawn = part ? Math.max(high - 0.1, ground(p) + 0.12) : high;

        return s.at(p, part === 1 ? ground(p) - 0.15 : lawn);
      })
    );

    s.use(0x565656);

    for (const [r, row] of rows.slice(1).entries())
      for (let i = 1; i < row.length; i++) {
        const [a, b] = [rows[r][i - 1], rows[r][i]];
        const under: Vec = [a[0], a[1] - 9, a[2]];
        s.b.triangle(under, a, b, row[i]);
        s.b.triangle(under, a, row[i], row[i - 1]);
      }

    const rail = close(line, 2.4);

    const along = rail.map(([e]) => {
      const i = Math.max(
        1,
        line.findIndex(([east], k) => k > 0 && east >= e)
      );

      const t = (e - line[i - 1][0]) / (line[i][0] - line[i - 1][0]);

      return top(i - 1) + t * (top(i) - top(i - 1));
    });

    s.use(0x5a5a5a).railing(rail, (i) => along[i] + 0.1, {
      gap: 2.4,
      tall: 0.95,
      rails: [0.5, 0.92],
      thick: 0.07,
    });

    return s.build();
  },
};

export const boltonGraves: Monument[] = [graves, edges, street];

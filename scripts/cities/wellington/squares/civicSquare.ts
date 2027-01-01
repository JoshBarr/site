import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, level, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  balustrade,
  BRICK,
  CAP,
  capped,
  CONCRETE,
  globeColumn,
  groundOf,
  handrail,
  laid,
  METAL,
  nikau,
  places,
  planting,
  platform,
  round,
  scaled,
  SOIL,
  STONE,
} from "./civicParts";

// Te Ngākau Civic Square as it reopened in March 2026 (Warren and Mahoney with
// Tīhei): flat grey setts from the library to the old steps, two lawns before
// the City Gallery, a long timber back to sit against, platforms, five shallow
// basins with a steel lip, and a field of carved mooring posts, tumu, with nets
// slung between them. East of that is Ian Athfield's square of 1992, which
// stayed: three flights of brick steps up to the terrace, the split pyramid,
// the nīkau, the walk from Harris Street, and the ponds.
//
// The basins, the lawns' kerbs and all of the terrace are off the council's
// aerial photo of 2025, taken while the square was being built, and the levels
// are the lidar's of that year. What's been finished since was measured off
// three photos on Wikimedia Commons (14 and 15 March and July 2026), whose
// cameras were worked out from the gallery's windows; that's good to half a
// metre or so. Stephen Olsen's in Landscape Architecture Aotearoa show what
// it's made of.
//
// Guessed: how far down the basins go, what's painted on the platforms (they're
// plain), each post's carving, the walls of the low block by the walk's west
// steps (also plain), the steps and the sunk strip at the library's
// door, the ramp to Victoria Street, and that the ponds are empty. The jets
// aren't drawn: they'd hang there. The Town Hall's hoardings are left out, and
// so is the yard behind them, which is to have a building on it.

const ground = groundOf("civicSquare");

/** The way the square's set out: along the gallery's front, and away from it. */
const EAST: Plan = [0.913, -0.408];
const SOUTH: Plan = [-0.408, -0.913];

const DARK_BRICK = 0x666666;

const shade =
  (any: () => number, low: number, range: number, odd = 0, share = 0) =>
  () =>
    low + Math.floor(any() * range) - (any() < share ? odd : 0);

// The square by the library, where the ground drops to its old court.

const FLOOR = 2.95;
const COURT = 2.3;

/** The drain across it, where the painted setts take over. */
const DRAIN: Plan[] = [
  [-206, -315.4],
  [-215.1, -337],
];

/** Level, but for the south corner, where the ground comes up through it. */
const floor = (p: Plan) => Math.max(FLOOR, ground(p) + 0.08);

const LIBRARY_FLOOR: Plan[][] = [
  [
    [-217.3, -312.3],
    [-216.5, -309.5],
    [-212.9, -310.4],
    [-212.7, -311.9],
    [-211.5, -313.9],
  ],
  [
    [-217.3, -312.3],
    [-208.3, -314.8],
    DRAIN[0],
    [-208.2, -320.6],
    [-221, -320.6],
    [-218.7, -315.3],
  ],
  [
    [-221, -320.6],
    [-208.2, -320.6],
    [-211, -327.3],
    [-224.2, -327],
    [-222.8, -326.4],
    [-220.9, -322],
  ],
  [[-224.2, -327], [-211, -327.3], DRAIN[1], [-226.8, -331.8]],
];

/** Under the library's rust-coloured box to Victoria Street. */
const RAMP: Plan[] = [
  [-224.2, -326.8],
  [-226.8, -331.8],
  [-247, -325.2],
  [-246, -319.4],
  [-232, -322.6],
];

const ramp = ([e]: Plan) =>
  level(
    [
      [-247, 1.95],
      [-244, 2],
      [-226, FLOOR],
      [-224, FLOOR],
    ],
    e
  );

/** The timber back: along the bed, then round the lawn's corner. */
const BACK: [foot: Plan, top: Plan, tall: number][] = [
  [[-208.3, -314.8], [-207.9, -313.9], 0.75],
  [[-204.4, -316.2], [-204, -315.3], 1.15],
  [[-200.2, -317.7], [-200.1, -316.6], 1.3],
  [[-197.6, -315.9], [-198.1, -315.1], 1.15],
  [[-194.3, -313.5], [-194.8, -312.8], 0.6],
];

const BED: Plan[] = [
  ...BACK.map(([, top]) => top),
  [-195.3, -309.6],
  [-207, -304.5],
  [-202.9, -293.6],
  [-205, -292.8],
  [-207.3, -298.1],
  [-209, -304.4],
  [-212.9, -310.4],
  [-212.7, -311.9],
];

const bed = ([e, n]: Plan) => {
  // Up against the timber, and down to the gallery's wall.
  const d = (e + 207) * -SOUTH[0] + (n + 304.5) * -SOUTH[1];

  const h = level(
    [
      [-12, 3.95],
      [-9, 3.75],
      [0, 3.2],
      [6, 2.9],
    ],
    d
  );

  // And it runs out level with the setts by the library's door.
  return h + (Math.min(h, 3.1) - h) * Math.min(Math.max((-208 - e) / 4, 0), 1);
};

const PLATFORMS: [ring: Plan[], side: number][] = [
  // By the two lawns.
  [
    [
      [-192, -324.4],
      [-190.2, -325.3],
      [-192.2, -326.9],
      [-194.2, -326.8],
      [-195.4, -325.6],
      [-193.4, -324.6],
    ],
    0x767676,
  ],
  [
    [
      [-192.9, -323.5],
      [-191.6, -322.9],
      [-191, -323.8],
      [-192.2, -324.1],
    ],
    0x4a4a4a,
  ],
  [
    [
      [-182.2, -325.2],
      [-180.6, -325.9],
      [-180.3, -327.4],
      [-181.8, -328.7],
      [-183.3, -327.6],
    ],
    0x8a8a8a,
  ],
  [
    [
      [-173.4, -337.5],
      [-171.9, -336.8],
      [-169, -338.2],
      [-168.7, -338.9],
      [-169.6, -339.6],
      [-172.2, -338.7],
    ],
    0x828282,
  ],
  // By the basins.
  [
    [
      [-213.2, -334.7],
      [-212, -336.1],
      [-212.6, -337.1],
      [-214.8, -336.2],
      [-216, -334.4],
      [-215, -333.8],
    ],
    0x4a4a4a,
  ],
  [
    [
      [-189, -350.2],
      [-187.7, -350.8],
      [-188.2, -352.2],
      [-189.6, -351.6],
    ],
    0x4a4a4a,
  ],
];

/** Plants in the gaps between setts: where each patch starts, and its rows. */
const TUFTS: [at: Plan, rows: number, long: number][] = [
  [[-206.6, -314.9], 8, 2],
  [[-195.7, -323.4], 6, 2],
  [[-179, -322.6], 6, 4],
  [[-172.5, -340.6], 7, 4.4],
];

export const civicPlaza: Monument = (() => {
  const MIDDLE: Plan = [-205, -323];

  return {
    id: "civicPlaza",
    name: "Te Ngākau Civic Square, by the library",
    site: Shore.site(MIDDLE),
    clear: 30,
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(41);

      // Setts: pale by the door, with old bricks in them, darker to the south.
      for (const ring of LIBRARY_FLOOR)
        laid(s, ring, floor, {
          way: EAST,
          long: 0.8,
          wide: 0.4,
          tone: ([e, n]) => {
            const south = (e + 220) * SOUTH[0] + (n + 315) * SOUTH[1];
            const pale = 0x7c - Math.min(Math.max(south, 0), 16) * 1.6;
            const odd = any();

            return Math.round(
              pale + any() * 6 - (odd < 0.12 ? 0x20 : odd < 0.2 ? 0x12 : 0)
            );
          },
        });

      laid(s, [RAMP[0], RAMP[1], RAMP[2], RAMP[3], RAMP[4]], ramp, {
        way: EAST,
        long: 1.6,
        wide: 0.8,
        tone: shade(any, 0x6c, 10, 0x14, 0.15),
      });

      // Its edges, where the ground's below it.
      const edge: Plan[] = [DRAIN[1], RAMP[1], RAMP[2]];
      s.use(CONCRETE).bar(
        edge,
        [-0.15, 0.15],
        [1.2, (i) => [FLOOR, FLOOR, 1.95][i]],
        [0, 0.12]
      );
      s.use(0x3e3e3e).bar(
        DRAIN,
        [-0.17, 0.17],
        [FLOOR - 0.3, FLOOR],
        [0, 0.03]
      );

      // Down to the library's door: two flights with a block between.
      const top: [Plan, Plan] = [
        [-218.7, -315.3],
        [-221, -320.6],
      ];

      const foot: [Plan, Plan] = [
        [-220.05, -314.7],
        [-222.35, -320],
      ];

      s.steps(
        foot,
        top,
        [COURT, FLOOR],
        4,
        { foot: 1.5, nose: 0xb0b0b0 },
        0x848484
      );
      s.deck(
        [
          foot[0],
          foot[1],
          [-222.4, -321.6],
          [-229.5, -317.8],
          [-226.2, -308.5],
          [-218.6, -312],
        ],
        COURT,
        { foot: 1.2 },
        0x8c8c8c
      );

      const between4 = (t: number, far: number): Plan => {
        const p = between(top[0], top[1], t);

        return [p[0] - 1.35 * far, p[1] + 0.6 * far];
      };

      s.deck(
        [
          between4(0.3, 0),
          between4(0.46, 0),
          between4(0.46, 1),
          between4(0.3, 1),
        ],
        FLOOR,
        { foot: 1.5, up: 0.02 },
        0x7e7e7e
      );

      for (const t of [0.02, 0.3, 0.46, 0.98])
        handrail(s, [
          [between4(t, -0.25), FLOOR],
          [between4(t, 0.05), FLOOR],
          [between4(t, 1), COURT],
          [between4(t, 1.2), COURT],
        ]);

      // The planter with a wide concrete rim to sit on.
      const rim: Plan[] = [
        [-220.8, -321.5],
        [-222.3, -325.4],
        [-223.2, -326.2],
        [-224.4, -326],
        [-227.6, -324.7],
      ];

      s.use(0x7c7c7c).bar(rim, [-0.38, 0.38], [1.6, FLOOR], [0, 0.45]);

      const soil: Plan[] = [...rim, [-226.4, -319.9], [-222.6, -320.9]];
      s.deck(soil, FLOOR, { foot: 1.6, up: 0.3 }, SOIL);
      planting(s, soil, FLOOR + 0.26, { gap: 0.75, size: 0.7, seed: 12 });
      s.use(0x8a8a8a);

      for (const [e, n, tall] of [
        [-222.2, -321.8, 0.9],
        [-222.9, -322.4, 0.75],
        [-223.9, -322.5, 0.8],
      ])
        b.cylinder(s.at([e, n], FLOOR, 0.2), s.at([e, n], FLOOR, tall), 0.22);

      // The bed behind the timber, and what's planted in it.
      s.use(SOIL);
      s.sloped(BED, bed, ([, n]) => -n, [303, 306, 309, 311, 313, 315]);
      planting(s, BED, bed, { gap: 1, size: 0.6, seed: 7 });
      s.use(0x3a3a3a).bar(
        [BED[11], BED[12], BED[0]],
        [-0.03, 0.03],
        [FLOOR - 0.2, (i) => bed([BED[11], BED[12], BED[0]][i])],
        [0, 0.08]
      );

      // The timber back in boards, leaning, and the seat round its corner.
      for (let i = 1; i < BACK.length; i++) {
        const [[p, q, low], [r, t, high]] = [BACK[i - 1], BACK[i]];
        const boards = Math.round(Math.hypot(r[0] - p[0], r[1] - p[1]) / 0.28);

        for (let k = 0; k < boards; k++) {
          const [u, v] = [k / boards, (k + 1) / boards];
          const up = (x: number) => low + (high - low) * x;
          const h = FLOOR - 0.05;
          const behind = s.at(between(q, t, 0.5), h, -3);
          s.use((0x58 + Math.floor(any() * 0x12)) * 0x10101);
          b.quad(
            behind,
            s.at(between(p, r, u), h),
            s.at(between(p, r, v), h),
            s.at(between(q, t, v), h, up(v)),
            s.at(between(q, t, u), h, up(u))
          );
          // Its edge along the top.
          b.quad(
            behind,
            s.at(between(q, t, u), h, up(u)),
            s.at(between(q, t, v), h, up(v)),
            s.at(between(q, t, v), h, up(v) - 0.3),
            s.at(between(q, t, u), h, up(u) - 0.3)
          );
        }
      }

      const seat: Plan[][] = [
        [
          [-205, -316.1],
          [-200.4, -317.8],
          [-200.9, -319],
          [-203.2, -318.6],
          [-205.3, -317.3],
        ],
        [
          [-200.4, -317.8],
          [-196.4, -315.2],
          [-196, -315.9],
          [-199.4, -318.3],
          [-200.9, -319],
        ],
      ];

      for (const ring of seat)
        platform(s, ring, FLOOR, EAST, 9, { side: 0x525252 });
      s.use(0xa8a8a8);

      // Two small arms on it.
      for (const p of places([-198.8, -317.3], [-198, -316.8]))
        s.beam(
          s.at(p, FLOOR, 0.75),
          s.at([p[0] + 0.3, p[1] - 0.5], FLOOR, 0.75),
          0.06
        );

      for (const [i, [ring, side]] of PLATFORMS.entries()) {
        const h = Math.min(...ring.map(ground)) + 0.05;
        platform(s, ring, Math.max(h, 2.8), i % 2 ? SOUTH : EAST, 20 + i, {
          side,
        });
      }

      for (const [[e, n], rows, long] of TUFTS)
        for (let i = 0; i < rows; i++)
          for (const start of [0, long * 0.55]) {
            const off = start + any() * 0.3;
            const size = long * (0.32 + 0.1 * any());

            const at = (d: number): Plan => [
              e + EAST[0] * d + SOUTH[0] * i * 0.42,
              n + EAST[1] * d + SOUTH[1] * i * 0.42,
            ];

            const [p, q] = [at(-off), at(-off - size)];
            const h = Math.max(ground(p), e < -206 ? FLOOR : 0) + 0.05;
            s.use((0x44 + Math.floor(any() * 0x14)) * 0x10101);
            s.beam(s.at(p, h, 0.03), s.at(q, h, 0.03), 0.16, 0.1);
          }

      globeColumn(s, [-188.5, -315.2], ground([-188.5, -315.2]) + 0.05);
      globeColumn(s, [-177, -320.6], ground([-177, -320.6]) + 0.05);

      return s.build();
    },
  };
})();

// The basins, and the kerbs round the lawns.

const LAWNS: Plan[][] = [
  [
    [-194.2, -313.5],
    [-189.6, -315.5],
    [-191.9, -321.3],
    [-197, -322.7],
    [-200.5, -320.1],
    [-199.2, -317.2],
  ],
  [
    [-177.4, -320.9],
    [-181.1, -327.8],
    [-176.1, -334.3],
    [-169.7, -335.8],
    [-166, -325.9],
  ],
];

const BASINS: Plan[][] = [
  [
    [-213.2, -331.9],
    [-212, -330.5],
    [-208.1, -331.6],
    [-208, -334.5],
    [-209.8, -335.2],
  ],
  [
    [-207.7, -333.4],
    [-206.4, -333.3],
    [-203, -334.4],
    [-202.5, -339],
    [-204.4, -339.9],
    [-207.8, -335.9],
  ],
  [
    [-187.7, -344],
    [-185.2, -342.4],
    [-181.9, -344],
    [-181.8, -347.1],
    [-184.6, -347],
    [-187.5, -345.8],
  ],
  [
    [-186.2, -348.8],
    [-184.6, -347.9],
    [-181.4, -348.1],
    [-180.7, -349.4],
    [-181.5, -351.7],
    [-184, -351.2],
  ],
  [
    [-177.8, -350.8],
    [-176.4, -349.6],
    [-172.8, -350.1],
    [-172, -351.3],
    [-173, -353.3],
    [-176.8, -353.5],
    [-177.8, -352.4],
  ],
];

/** Where the tumu stand, and how high, m. */
const TUMU: [at: Plan, tall: number][] = [
  [[-165.6, -326.5], 3.8],
  [[-164.4, -327.2], 4.7],
  [[-162.9, -328.2], 2.9],
  [[-166.4, -328.6], 3.3],
  [[-163.7, -329.3], 4.1],
  [[-166.6, -330.3], 2.8],
  [[-164.9, -330.7], 4],
  [[-163.4, -331.7], 3],
  [[-166.9, -332], 3.4],
  [[-164.3, -332.9], 3.8],
  [[-165.8, -334], 3.1],
];

/** Which of them nets hang between. */
const NETS = [
  [0, 3],
  [3, 6],
  [5, 8],
  [6, 9],
  [4, 7],
];

/** The bed in rusted steel, round the posts' east side. */
const WEDGE: Plan[] = [
  [-163.3, -336.8],
  [-160.6, -338],
  [-157.3, -336.7],
  [-155.3, -331.4],
  [-154.9, -327.4],
  [-158.4, -326],
  [-165.3, -322.9],
  [-166.2, -324.8],
  [-162.5, -326.4],
  [-161.5, -329.5],
  [-162.1, -333],
];

const PLAY: Plan[] = [
  [-166, -325.1],
  [-169.6, -335.6],
  [-166, -336.5],
  [-163.4, -336.5],
  [-162.2, -333],
  [-161.6, -329.5],
  [-162.6, -326.5],
];

export const civicTumu: Monument = (() => {
  const MIDDLE: Plan = [-180, -334];

  return {
    id: "civicTumu",
    name: "Te Ngākau Civic Square's tumu and lawns",
    site: Shore.site(MIDDLE),
    clear: 26,
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(17);

      for (const ring of LAWNS) {
        const path = round(ring);
        s.use(CAP).bar(
          path,
          [-0.05, 0.22],
          [(i) => ground(path[i]) - 0.15, (i) => ground(path[i])],
          [0, 0.1]
        );
      }

      for (const [i, ring] of BASINS.entries()) {
        const near = [...ring, ...scaled(ring, 0.5)].map(ground);
        const h = Math.max(...near, i ? 0 : FLOOR - 0.06) + 0.1;
        const path = round(ring);
        s.use(0x8e8e8e).bar(path, [-0.16, 0.16], [h - 0.35, h], [0, 0.05]);
        s.deck(scaled(ring, 0.97), h - 0.02, { up: 0.03 }, 0x3c3c3c);
        // The slot the jets come from, down two sides of it.
        const start = i === 1 ? 4 : i === 0 ? 4 : 0;
        const inner = scaled(ring, 0.88);

        const slot = [0, 1, 2].map((k) => inner[(start + k) % inner.length]);

        s.use(0xa6a6a6).bar(slot, [-0.12, 0.12], [h, h], [0.02, 0.05]);
      }

      // A concrete kerb along the gallery's bed, and the plants behind it.
      const kerb: Plan[] = [
        [-176.8, -319.6],
        [-166.3, -324.6],
      ];

      const strip: Plan[] = [...kerb, [-165.2, -322.9], [-176.1, -318]];
      const h = 3.35;
      s.use(CONCRETE).bar(kerb, [-0.2, 0.2], [2.9, h], [0, 0.42]);
      s.deck(strip, h, { up: 0.34 }, SOIL);
      planting(s, strip, h + 0.28, { gap: 0.7, size: 0.5, seed: 3 });

      const west: Plan[] = [
        [-189.5, -314],
        [-194.3, -311.9],
      ];

      const narrow: Plan[] = [...west, [-194, -310.2], [-189, -312.4]];
      s.use(CONCRETE).bar(west, [-0.2, 0.2], [2.9, h], [0, 0.4]);
      s.deck(narrow, h, { up: 0.34 }, SOIL);
      planting(s, narrow, h + 0.28, { gap: 0.7, size: 0.5, seed: 4 });

      // The soft floor under the posts.
      s.deck(PLAY, 3.36, { foot: 2.8, side: CAP }, 0x6e6e6e);

      // The mound beside them, held in by steel at the square's corner.
      const high = ([e, n]: Plan) =>
        level(
          [
            [323, 3.5],
            [327, 3.6],
            [333, 3.85],
            [338, 3.95],
          ],
          -n
        ) -
        Math.max(e + 159, 0) * 0.02;

      s.use(SOIL).sloped(WEDGE, high, ([, n]) => -n, [326, 330, 334]);
      planting(s, WEDGE, high, { gap: 0.85, size: 0.55, seed: 5 });
      const wedge = round(WEDGE);
      s.use(0x585858).bar(
        wedge.slice(0, 6),
        [-0.04, 0.04],
        [2.7, (i) => high(wedge[i])],
        [0, 0.06]
      );
      // Its joints.
      s.use(0x4a4a4a);

      for (const t of [0.5, 1, 1.5, 2, 2.5]) {
        const i = Math.floor(t);
        const p = between(wedge[i], wedge[i + 1], t - i);
        s.beam(s.at(p, 2.85), s.at(p, high(p)), 0.1);
      }

      // A steel cabinet on its corner.
      s.use(0x5a5a5a).post([-164.6, -335.9], 3.3, 1.15, 0.9, EAST);

      // Each post's an old one: a shaft cut in rings, a neck, and a head.
      for (const [p, tall] of TUMU) {
        const turn = any() * 6;
        const thick = 0.155 + 0.03 * any();
        const head = any();
        const neck = tall - 0.35 - 0.35 * any();
        const tone = 0x60 + Math.floor(any() * 0x12);

        const ring = (up: number, r: number, off = 0): Vec[] =>
          Array.from({ length: 8 }, (_, i) => {
            const a = turn + (i / 8) * 2 * Math.PI;

            return s.at(
              [
                p[0] + Math.cos(a) * r + Math.cos(turn) * off,
                p[1] + Math.sin(a) * r + Math.sin(turn) * off,
              ],
              3.36,
              up
            );
          });

        s.use(0x3e3e3e);
        b.loft([ring(0, thick * 1.02), ring(0.42, thick * 1.02)], {
          caps: false,
        });
        s.use(tone * 0x10101);
        const cuts = 3 + Math.floor(any() * 4);
        const shaft = [ring(0.42, thick)];

        for (let i = 1; i <= cuts; i++) {
          const up = 0.42 + ((neck - 0.42) * i) / (cuts + 0.6);
          const waist = thick * (1.02 - 0.05 * i * any());
          shaft.push(
            ring(up - 0.05, waist),
            ring(up, waist * 0.84),
            ring(up + 0.06, waist * 0.97)
          );
        }

        shaft.push(ring(neck, thick * 0.55));
        b.loft(shaft, { caps: false });
        s.use((tone + 0x0c) * 0x10101);

        // A dome, a flat disc, or a tapered block.
        b.loft(
          head < 0.45
            ? [
                ring(neck, 0.25),
                ring(neck + 0.16, 0.27),
                ring(tall - 0.1, 0.2),
                ring(tall, 0.08),
              ]
            : head < 0.7
              ? [
                  ring(neck, 0.16),
                  ring(neck + 0.04, 0.27),
                  ring(tall - 0.06, 0.28),
                  ring(tall, 0.25),
                ]
              : [
                  ring(neck, 0.13),
                  ring(neck + 0.1, 0.19),
                  ring(tall, 0.15, 0.05),
                ]
        );
      }

      // Nets slung low from one to another.
      for (const [i, j] of NETS) {
        const [[p], [q]] = [TUMU[i], TUMU[j]];
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const across: Plan = [(q[1] - p[1]) / long, (p[0] - q[0]) / long];

        const at = (t: number, side: number) => {
          const w = side * 0.55 * Math.sin(Math.PI * t) ** 0.7;
          const c = between(p, q, 0.06 + 0.88 * t);

          return s.at(
            [c[0] + across[0] * w, c[1] + across[1] * w],
            3.36,
            1.05 - 0.62 * Math.sin(Math.PI * t) + 0.12 * Math.abs(side)
          );
        };

        const N = 6;

        for (const side of [-1, -0.33, 0.33, 1]) {
          s.use(Math.abs(side) === 1 ? 0x2e2e2e : 0x4c4c4c);

          for (let k = 0; k < N; k++)
            s.cable(at(k / N, side), at((k + 1) / N, side), 0.02);
        }

        for (let k = 1; k < N; k++) s.cable(at(k / N, -1), at(k / N, 1), 0.02);
      }

      return s.build();
    },
  };
})();

// The steps and the terrace.

const TERRACE = 6.62;
const BRIDGE = 7.9;

const FLIGHTS: [
  low: [Plan, Plan],
  high: [Plan, Plan],
  [number, number],
  count: number,
][] = [
  [
    [
      [-157.2, -340.3],
      [-161.5, -348.4],
    ],
    [
      [-154.3, -341],
      [-158, -350.1],
    ],
    [2.95, 4.1],
    7,
  ],
  [
    [
      [-152.3, -341],
      [-155.9, -351],
    ],
    [
      [-149, -340.9],
      [-153.1, -352.3],
    ],
    [4.1, 5.4],
    8,
  ],
  [
    [
      [-146.8, -340.6],
      [-151.9, -352.9],
    ],
    [
      [-143.2, -340.3],
      [-149, -354.2],
    ],
    [5.4, TERRACE],
    8,
  ],
];

const DECK: Plan[] = [
  FLIGHTS[2][1][0],
  [-137.5, -339.5],
  [-131, -338.4],
  [-104.2, -336.2],
  [-101.9, -339.6],
  [-101, -341.3],
  [-92.9, -335.8],
  [-92.1, -340.4],
  [-96.6, -343.4],
  [-96, -347.9],
  [-101, -348.9],
  [-112, -350.7],
  [-115.9, -352],
  [-115.8, -354.2],
  [-115, -360.5],
  [-122.8, -366.3],
  [-131, -363],
  [-137, -360.4],
  FLIGHTS[2][1][1],
];

/** From the terrace to the bridge, for wheels. */
const SLOPE: Plan[] = [
  [-112, -350.6],
  [-101, -348.9],
  [-96, -347.9],
  [-92.1, -347.9],
  [-91.2, -352.1],
  [-102, -353.6],
  [-110.1, -353.9],
  [-113.4, -352.4],
];

const slope = ([e]: Plan) =>
  level(
    [
      [-113, 6.72],
      [-110, 7.05],
      [-104, 7.3],
      [-96, 7.6],
      [-91.5, BRIDGE],
    ],
    e
  );

export const civicTerrace: Monument = (() => {
  const MIDDLE: Plan = [-125, -348];

  const SURVEY: Plan[] = [
    [-163.5, -349.5],
    [-157.5, -337.5],
    [-154.8, -327],
    [-137, -331.5],
    [-130.3, -337.6],
    [-103.8, -334.8],
    [-94.5, -333.5],
    [-91.8, -335],
    [-90, -339],
    [-90.2, -352],
    [-88.6, -351],
    [-84.4, -384.2],
    [-101.5, -377],
    [-117, -369.6],
    [-121.9, -380.6],
    [-132, -380],
    [-136.4, -377.9],
    [-137, -361.5],
  ];

  return {
    id: "civicTerrace",
    name: "Te Ngākau Civic Square's steps and terrace",
    site: Shore.site(MIDDLE),
    clear: 12,
    gone: [
      {
        outline: SURVEY.map(([e, n]) => [e - MIDDLE[0], MIDDLE[1] - n]),
        high: 20,
        dark: true,
      },
    ],
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(23);

      // Three flights of brick, and the landings between.
      for (const [low, high, levels, count] of FLIGHTS)
        s.steps(
          low,
          high,
          levels,
          count,
          { foot: 2.4, nose: 0x9a9a9a },
          DARK_BRICK
        );

      for (const i of [0, 1]) {
        const [, high, [, h]] = FLIGHTS[i];
        const [low] = FLIGHTS[i + 1];
        s.deck([high[0], low[0], low[1], high[1]], h, { foot: 2.4 }, 0x707070);
      }

      // The terrace, its bricks laid in bands that the herringbone makes.
      const pale = ([e, n]: Plan) => e > -116 + (n + 344) * 0.9 && n > -350;
      const band = (p: Plan) => Math.floor((p[0] * 0.5 + p[1] * 0.87) / 1.05);

      // In convex parts, since that's all it can be cut in.
      const PARTS: Plan[][] = [
        [DECK[0], DECK[1], DECK[17], DECK[18]],
        [DECK[1], DECK[2], DECK[16], DECK[17]],
        [DECK[2], [-120, -337.5], [-122.8, -366.3], DECK[16]],
        [
          [-120, -337.5],
          [-115.9, -337.15],
          DECK[12],
          DECK[13],
          DECK[14],
          DECK[15],
        ],
        [
          [-115.9, -337.15],
          DECK[3],
          DECK[4],
          DECK[5],
          DECK[10],
          DECK[11],
          DECK[12],
        ],
        [DECK[5], DECK[8], DECK[9], DECK[10]],
        [DECK[5], DECK[6], DECK[7], DECK[8]],
      ];

      for (const ring of PARTS)
        laid(s, ring, TERRACE, {
          way: [0.87, -0.5],
          long: 6,
          wide: 1.05,
          tone: (p) =>
            (pale(p) ? 0x80 : 0x72) -
            (band(p) % 2 ? 0 : 7) +
            Math.floor(any() * 4),
        });

      s.use(0x747474).sloped(SLOPE, slope, ([e]) => e, [-110, -104, -96]);
      s.use(0x7c7c7c);

      for (let e = -110; e < -92; e += 1.1)
        s.beam(
          s.at([e, -353.3], slope([e, 0]), 0.002),
          s.at([e + 2.6, -349], slope([e + 2.6, 0]), 0.002),
          0.13,
          0.012
        );

      const verge: Plan[] = [SLOPE[0], SLOPE[1], SLOPE[2], SLOPE[3]];
      s.use(BRICK).bar(
        verge,
        [-0.12, 0.12],
        [TERRACE - 0.1, (i) => slope(verge[i])],
        [0, 0.04]
      );

      // Up to the bridge.
      s.steps(
        [
          [-96.6, -343.3],
          [-96, -347.8],
        ],
        [
          [-92.6, -341],
          [-92.1, -347.8],
        ],
        [TERRACE, BRIDGE],
        8,
        { foot: 6.3, nose: 0x9a9a9a },
        0x7a7a7a
      );
      s.deck(
        [
          [-92.6, -341],
          [-91.1, -339.9],
          [-90.9, -352],
          [-92.1, -347.8],
        ],
        BRIDGE,
        { foot: 6 },
        0x8a8a8a
      );

      // White walls either side of the steps, with a rough stone at each foot.
      const south: Plan[] = [
        [-159.8, -349.9],
        [-157.5, -350.9],
        [-151.5, -353.6],
        [-149, -354.8],
        [-136.9, -360.3],
      ];

      capped(s, south, 0.5, 2.4, (i) => [5.1, 5.6, 7.1, 7.8, 7.8][i], {
        tone: 0xbebebe,
        cap: 0xd2d2d2,
      });

      const north: Plan[] = [
        [-155.9, -339.7],
        [-152.5, -340.6],
        [-148, -340.3],
        [-143.5, -339.9],
        [-137.5, -339.2],
      ];

      capped(s, north, 0.5, 2.6, (i) => [4.9, 5.5, 6.9, 7.8, 7.8][i], {
        tone: 0xbebebe,
        cap: 0xd2d2d2,
      });

      const feet: [at: Plan, tall: number][] = [
        [[-161.2, -349.4], 1.75],
        [[-157.2, -338.9], 1.95],
      ];

      for (const [p, tall] of feet) {
        s.use(0xaeaeae).post(p, 2.6, tall + 0.45, 2, EAST);

        // What's carved on top is rough: a few blocks, each less than the last.
        let up = tall + 0.45;
        let wide = 1.5;

        for (const rise of p[1] < -345 ? [0.5, 0.55, 0.8] : [0.9, 1, 0.5]) {
          const ring = (h: number, k: number) =>
            Array.from({ length: 6 }, (_, i) => {
              const a = (i / 6) * 2 * Math.PI + 0.4;
              const r = (wide / 2) * k * (0.85 + 0.3 * any());

              return s.at(
                [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r],
                2.6,
                h
              );
            });

          s.use((0xa4 + Math.floor(any() * 0x10)) * 0x10101);
          b.loft([
            ring(up - 0.05, 1),
            ring(up + rise, p[1] < -345 ? 0.62 : 0.9),
          ]);
          up += rise;
          wide *= p[1] < -345 ? 0.62 : 0.88;
        }
      }

      // Under the north wall: the rooms that open on the lower square.
      const front = ([e]: Plan, out: number): Plan => [
        e,
        -339.2 - (e + 137.5) * -0.16 + out,
      ];

      for (let e = -150; e < -139; e += 1.9) {
        const [p, q] = [front([e, 0], 0.72), front([e + 1.7, 0], 0.72)];
        s.use(0x303030, 0x4a4a4a);
        b.quad(
          s.at([e, -345], 3.4, 1),
          s.at(p, 3.3, 0.1),
          s.at(q, 3.3, 0.1),
          s.at(q, 3.3, 2.5),
          s.at(p, 3.3, 2.5)
        );
      }

      // The long side over Ilott Green, and the walls of the stair down to it.
      const garden: Plan[] = [
        [-130.6, -338.2],
        [-104.2, -336],
        [-101.9, -339.5],
      ];

      s.use(STONE).bar(garden, [-0.16, 0.16], [1, TERRACE], [0, 1.02]);
      s.use(CAP).bar(garden, [-0.2, 0.2], [TERRACE, TERRACE], [1, 1.1]);

      const stair: [Plan, number][] = [
        [[-101.9, -339.5], TERRACE],
        [[-96.1, -335.4], 2.95],
        [[-95.3, -334.7], 2.95],
        [[-95.3, -330.6], 1.6],
      ];

      s.use(STONE).bar(
        stair.map(([p]) => p),
        [-0.14, 0.14],
        [1, (i) => stair[i][1]],
        [0, 1.02]
      );
      capped(
        s,
        [
          [-101.5, -341.4],
          [-92.7, -335.5],
        ],
        0.28,
        1.2,
        7.55,
        { tone: 0xc6c6c6, cap: 0xd6d6d6 }
      );
      capped(
        s,
        [
          [-92.6, -335.6],
          [-91.9, -340.2],
        ],
        0.16,
        1.2,
        7.6
      );
      capped(
        s,
        [
          [-97.1, -343.6],
          [-91.9, -340.2],
        ],
        0.28,
        6.2,
        7.95
      );
      capped(
        s,
        [
          [-92.8, -335.6],
          [-93.5, -330.3],
        ],
        0.16,
        1,
        (i) => [4, 2.6][i]
      );

      s.steps(
        [
          [-96.1, -335.5],
          [-95, -337],
        ],
        [
          [-101.8, -339.7],
          [-100.9, -341.1],
        ],
        [2.95, TERRACE],
        22,
        { foot: 1.2 },
        0x868686
      );
      s.deck(
        [
          [-96.1, -335.5],
          [-95, -337],
          [-92.9, -335.6],
          [-93.2, -334],
          [-95.2, -334],
        ],
        2.95,
        { foot: 1.2 },
        0x868686
      );
      s.steps(
        [
          [-93.6, -330.5],
          [-95.2, -330.5],
        ],
        [
          [-93.2, -334],
          [-95.2, -334],
        ],
        [1.62, 2.95],
        9,
        { foot: 1 },
        0x868686
      );

      capped(
        s,
        [
          [-102, -353.3],
          [-90.9, -351.6],
        ],
        0.26,
        6.8,
        8.85,
        { tone: 0xc6c6c6, cap: 0xd6d6d6 }
      );

      // The pyramid, in two: a blade, and the rest of it.
      const stones = (a: Vec, c: Vec, top: Vec, inside: Vec, tone: number) => {
        // In courses, so it reads as stone.
        const N = 12;

        const mix = (p: Vec, q: Vec, t: number): Vec => [
          p[0] + (q[0] - p[0]) * t,
          p[1] + (q[1] - p[1]) * t,
          p[2] + (q[2] - p[2]) * t,
        ];

        for (let i = 0; i < N; i++) {
          s.use((tone + (i % 2 ? 4 : 0) + Math.floor(any() * 5)) * 0x10101);
          const [t, u] = [i / N, (i + 1) / N];
          b.quad(
            inside,
            mix(a, top, t),
            mix(c, top, t),
            mix(c, top, u),
            mix(a, top, u)
          );
        }
      };

      const pyramid = (
        base: Plan[],
        apex: Plan,
        h: number,
        tones: number[]
      ) => {
        const top = s.at(apex, h);
        const inside = s.at(between(base[0], apex, 0.9), TERRACE, 0.5);
        base.forEach((p, i) =>
          stones(
            s.at(p, TERRACE - 0.1),
            s.at(base[(i + 1) % base.length], TERRACE - 0.1),
            top,
            inside,
            tones[i]
          )
        );
      };

      pyramid(
        [
          [-116.9, -344.1],
          [-111.8, -351.3],
          [-115.9, -351.9],
        ],
        [-114.1, -351.5],
        12.2,
        [0xc0, 0x9c, 0xa0]
      );
      pyramid(
        [
          [-113.7, -352.5],
          [-108.1, -356.6],
          [-114.9, -360.9],
          [-115.8, -354.2],
        ],
        [-112.6, -356],
        14.3,
        [0xc4, 0xa8, 0x98, 0xa0]
      );

      // The south edge, over the ponds: the nīkau's plinths and glass.
      balustrade(
        s,
        [
          [-131.8, -362.9],
          [-122.8, -366.3],
          [-115.2, -360.6],
        ],
        TERRACE
      );

      for (const p of places([-131.5, -339.3], [-131.1, -362.4])) {
        s.use(0xbcbcbc).post(p, TERRACE - 0.1, 1.3, 1.35, EAST);
        s.use(0x6e6e6e).post(p, TERRACE, 1.52, 1.6, EAST);
        nikau(s, p, TERRACE, { foot: 1.5, neck: 6.9, turn: p[1] });
      }

      // Drain covers, and the bins by the pyramid.
      s.use(0x5a5a5a);

      for (const p of places(
        [-125.4, -342.5],
        [-128, -348.5],
        [-119, -350.5],
        [-141.2, -347.9],
        [-143.8, -353.4]
      ))
        s.post(p, TERRACE, 0.012, 0.35, EAST);

      return s.build();
    },
  };
})();

// The walk up from Harris Street.

const WEST_SIDE: Plan[] = [
  [-162.4, -275.6],
  [-157, -281.5],
  [-149.5, -294.6],
  [-148.5, -297.9],
  [-147.4, -301.4],
  [-144.5, -304.2],
  [-142.4, -310],
  [-140, -316.6],
  [-142, -317.2],
  [-140.2, -324.7],
  [-137.9, -324.1],
  [-136.8, -330.2],
  [-137.6, -339],
];

/** The same without the three steps down that are cut into it. */
const WEST_FLOOR: Plan[] = [
  ...WEST_SIDE.slice(0, 4),
  [-147.35, -298.74],
  [-146.43, -301.24],
  ...WEST_SIDE.slice(4),
];

const EAST_SIDE: Plan[] = [
  [-156.7, -272.2],
  [-153.6, -278.6],
  [-148, -286.2],
  [-142.8, -296.8],
  [-141, -301.5],
  [-136.9, -310],
  [-135.4, -317],
  [-133.4, -324],
  [-131.9, -330.6],
  [-131, -338.2],
];

const walk = ([, n]: Plan) =>
  level(
    [
      [272, 4.3],
      [281, 4.61],
      [287, 4.7],
      [295, 5.1],
      [303, 5.39],
      [314.5, 5.8],
      [324, 5.95],
      [330, 6.27],
      [338, 6.6],
    ],
    -n
  );

export const civicWalk: Monument = (() => {
  const MIDDLE: Plan = [-146, -304];

  const SURVEY: Plan[] = [
    [-163.3, -275.5],
    [-157.2, -271.2],
    [-153, -278.5],
    [-147.3, -286],
    [-142, -296.6],
    [-136, -310],
    [-134.5, -314],
    [-132.5, -322],
    [-130.7, -331],
    [-130.3, -339],
    [-138.5, -340],
    [-138, -330.5],
    [-140.6, -326],
    [-143, -317],
    [-140.6, -316],
    [-145.2, -304.4],
    [-157.8, -282],
  ];

  return {
    id: "civicWalk",
    name: "The walk from Harris Street to Te Ngākau Civic Square",
    site: Shore.site(MIDDLE),
    gone: [
      {
        outline: SURVEY.map(([e, n]) => [e - MIDDLE[0], MIDDLE[1] - n]),
        high: 16,
        dark: true,
      },
      // The block by its west steps, which was drawn as a weatherboard house.
      {
        outline: [
          [-9.3, 2.2],
          [-3.9, -6.3],
          [1, 7],
        ],
        high: 10,
        dark: true,
      },
    ],
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(31);
      const ring = [...EAST_SIDE, ...WEST_FLOOR.toReversed()];

      const cuts = [
        276, 280, 284, 288, 292, 296, 300, 304, 308, 312, 316, 320, 324, 328,
        332, 336,
      ];

      s.use(0x767676).sloped(ring, walk, ([, n]) => -n, cuts);
      s.use(0x7a7a7a).soffit(
        ring.filter(([, n]) => n < -312),
        walk,
        0.9
      );

      // Soldier courses across it, every few metres.
      for (let n = -284; n > -337; n -= 4.2) {
        const at = (side: Plan[]) => {
          const i = side.findIndex((p) => p[1] <= n);
          const [p, q] = [side[i - 1], side[i]];

          return between(p, q, (n - p[1]) / (q[1] - p[1]));
        };

        const [p, q] = [at(WEST_FLOOR), at(EAST_SIDE)];
        s.use(0x606060).beam(
          s.at(p, walk(p), 0.004),
          s.at(q, walk(q), 0.004),
          0.3,
          0.012
        );
      }

      // Plastered walls with a stone cap. Solid to the ground as far as the
      // lower square, and then a beam with the way to the green under it.
      const sides: [Plan[], low: (p: Plan) => number][] = [
        [WEST_SIDE.slice(0, 4), () => 1.2],
        [WEST_SIDE.slice(4, 8), () => 2.6],
        [WEST_SIDE.slice(7), (p) => walk(p) - 0.95],
        [EAST_SIDE.slice(0, 7), () => 0],
        [EAST_SIDE.slice(6), (p) => walk(p) - 0.95],
      ];

      for (const [path, low] of sides) {
        const side =
          path === sides[3][0] || path === sides[4][0] ? -0.22 : 0.22;

        const line = path.map(([e, n]): Plan => [
          e - side * 0.9,
          n - side * 0.3,
        ]);

        s.use(0xaeaeae).bar(
          line,
          [-0.22, 0.22],
          [(i) => low(path[i]), (i) => walk(path[i])],
          [0, 1]
        );
        s.use(0xbebebe).bar(
          line,
          [-0.28, 0.28],
          [(i) => walk(path[i]), (i) => walk(path[i])],
          [0.98, 1.14]
        );
      }

      // Brick-capped piers down the east side, and what holds up the span.
      for (const p of places(
        [-135.4, -315.8],
        [-133.5, -323],
        [-131.7, -330.8]
      )) {
        s.use(0xbcbcbc).post(p, 1.5, (walk(p) - 1.5) * 1.15 + 1.45, 0.95, EAST);
        s.use(0x6e6e6e).post(p, walk(p), 1.66, 1.2, EAST);
      }

      s.use(0x9a9a9a);

      for (const p of places(
        [-140.6, -323.6],
        [-137.4, -329.8],
        [-137.9, -337.6]
      ))
        b.cylinder(s.at(p, 3), s.at(p, walk(p), -0.9), 0.24);

      for (const p of places([-142.9, -298.2], [-138.3, -309.1])) {
        s.use(0xbcbcbc).post(p, walk(p) - 0.1, 1.4, 1.25, [0.45, 0.89]);
        s.use(0x6e6e6e).post(p, walk(p), 1.6, 1.5, [0.45, 0.89]);
        nikau(s, p, walk(p), { foot: 1.58, neck: 7, turn: p[1] });
      }

      // Three steps off it to the west, and two flights from the landing there:
      // one to the gallery's yard, and one along the wall to the square.
      const LANDING = 4.88;
      const nose = { foot: 1.5, nose: 0x9a9a9a };
      s.steps(
        [
          [-148.07, -298.96],
          [-146.98, -301.57],
        ],
        [
          [-147.35, -298.74],
          [-146.43, -301.24],
        ],
        [LANDING, 5.28],
        3,
        nose,
        0x6a6a6a
      );
      s.deck(
        [
          [-149.35, -299.2],
          [-148.45, -298.8],
          [-148.07, -298.96],
          [-146.98, -301.57],
          [-147.45, -303.3],
        ],
        LANDING,
        { foot: 1.5 },
        0x6e6e6e
      );
      s.deck(
        [
          [-146.98, -301.57],
          [-145.5, -302.1],
          [-145.35, -302.45],
          [-147.45, -303.3],
        ],
        LANDING,
        { foot: 1.5 },
        0x6e6e6e
      );
      s.steps(
        [
          [-150.35, -297],
          [-149.45, -296.6],
        ],
        [
          [-149.35, -299.2],
          [-148.45, -298.8],
        ],
        [3.9, LANDING],
        6,
        nose,
        0x6a6a6a
      );

      const DOWN: [west: Plan, east: Plan, h: number][] = [
        [[-147.45, -303.3], [-145.35, -302.45], LANDING],
        [[-146.85, -304.75], [-144.75, -303.9], 4.13],
        [[-145.95, -306.95], [-143.7, -306.1], 4.13],
        [[-145.45, -308.2], [-143.2, -307.35], 3.52],
      ];

      for (const i of [0, 2]) {
        const [[w, e, h], [lw, le, l]] = [DOWN[i], DOWN[i + 1]];
        s.steps([le, lw], [e, w], [l, h], i ? 4 : 5, nose, 0x6a6a6a);
      }

      s.deck(
        [DOWN[1][0], DOWN[1][1], DOWN[2][1], DOWN[2][0]],
        4.13,
        { foot: 1.5 },
        0x6e6e6e
      );
      // The square's floor at its foot, where the ground falls away.
      s.deck(
        [
          DOWN[3][0],
          DOWN[3][1],
          [-140.7, -313.6],
          [-142.5, -313.5],
          [-144.9, -310],
        ],
        ([, n]) =>
          level(
            [
              [308, 3.52],
              [313.5, 3.43],
            ],
            -n
          ),
        { foot: 1.5 },
        0x4c4c4c
      );
      s.use(0x4c4c4c);
      handrail(
        s,
        DOWN.map(([w, , h]): [Plan, number] => [[w[0] + 0.1, w[1]], h])
      );
      handrail(s, [
        [[-149.4, -299.1], LANDING],
        [[-150.3, -296.95], 3.9],
      ]);

      // The wall's cap is broad where it starts again.
      s.deck(
        [
          [-147.1, -301.9],
          [-145.7, -301.1],
          [-144.1, -304.7],
          [-144.7, -305],
        ],
        walk,
        { foot: 3, up: 1.1, side: 0xaeaeae },
        0xbebebe
      );

      // The low concrete block between them and the gallery's yard.
      s.deck(
        [
          [-150.1, -297.5],
          [-147.55, -303.75],
          [-148.9, -306.8],
          [-154.9, -305.3],
        ],
        7.27,
        { foot: 2, side: 0x969696 },
        0x8a8a8a
      );
      s.deck(
        [
          [-147.55, -303.75],
          [-145.6, -308.3],
          [-145.3, -310.3],
          [-148.9, -306.8],
        ],
        6.68,
        { foot: 2, side: 0x969696 },
        0x8a8a8a
      );

      // Flower boxes on the cap by the stair.
      for (const t of [0.2, 0.5]) {
        const p = between(WEST_SIDE[5], WEST_SIDE[6], t);
        s.use((0x6a + Math.floor(any() * 8)) * 0x10101).post(
          p,
          walk(p),
          1.3,
          0.4,
          [0.35, -0.94]
        );
      }

      return s.build();
    },
  };
})();

// The ponds under the terrace's south side.

export const civicPonds: Monument = (() => {
  const MIDDLE: Plan = [-130, -370];

  return {
    id: "civicPonds",
    name: "Te Ngākau Civic Square's ponds",
    site: Shore.site(MIDDLE),
    clear: 9,
    create() {
      const s = new Shore(MIDDLE);

      // Water stood in the top one in 2025, and the others were dry.
      const TOP: Plan[] = [
        [-131.4, -362.9],
        [-122.8, -366.3],
        [-117.6, -368.7],
        [-121, -370.2],
        [-127, -371.3],
        [-131.4, -371],
      ];

      s.deck(TOP, 5.5, {}, 0x484848);
      const weir: Plan[] = [TOP[2], TOP[3], TOP[4], TOP[5]];
      s.use(0x8c8c8c).bar(weir, [-0.15, 0.15], [3.6, 5.5], [0, 0.35]);

      const LOW: Plan[] = [
        [-131.7, -371.2],
        [-127, -371.5],
        [-119.4, -370],
        [-121, -374.5],
        [-123.4, -379],
        [-126.6, -378.2],
        [-131.9, -379.1],
      ];

      s.deck(LOW, 3.75, {}, 0x929292);
      const rim: Plan[] = [LOW[2], LOW[3], LOW[4], LOW[5], LOW[6]];
      s.use(0xa2a2a2).bar(rim, [-0.14, 0.14], [-1.2, 3.9], [0, 0.12]);
      // Where its paint's gone.
      s.deck(
        [
          [-124.8, -372.6],
          [-123.9, -374],
          [-124.2, -378.4],
          [-125.2, -377.9],
        ],
        3.75,
        { up: 0.01 },
        0x6c6c6c
      );

      // The small one that's level with the terrace.
      const CORNER: Plan[] = [
        [-122.8, -366.4],
        [-115.3, -360.8],
        [-117.6, -368.6],
      ];

      s.deck(CORNER, 6.35, { foot: 5 }, 0x989898);
      capped(s, [CORNER[0], CORNER[2]], 0.2, 5, 6.9, { tone: 0xb6b6b6 });
      // The terrace's wall behind them, down to the water.
      s.use(0x8e8e8e).bar(
        [
          [-137, -360.6],
          [-131.4, -363],
          [-122.8, -366.4],
        ],
        [-0.12, 0.12],
        [2.7, TERRACE]
      );

      // The stair down past them, in three flights.
      const edge = (n: number): [Plan, Plan] => [
        [-131.9 - (-362 - n) * 0.03, n],
        [-134.9 - (-362 - n) * 0.06, n],
      ];

      for (const [n, m, high, low, count] of [
        [-362.4, -366.6, TERRACE, 5.4, 8],
        [-368.2, -372, 5.4, 4.15, 8],
        [-373.8, -377.6, 4.15, 2.95, 8],
      ])
        s.steps(
          edge(m),
          edge(n),
          [low, high],
          count,
          { foot: 1.5, nose: 0x9a9a9a },
          0x767676
        );

      for (const [n, m, h] of [
        [-366.6, -368.2, 5.4],
        [-372, -373.8, 4.15],
      ])
        s.deck(
          [...edge(n), ...edge(m).toReversed()],
          h,
          { foot: 1.5 },
          0x8a8a8a
        );

      const down = (i: number) => [TERRACE + 0.2, 6.2, 5.7, 4.9, 4.05][i];
      const stops = [-363, -367.5, -370.5, -374.5, -378];
      capped(
        s,
        stops.map((n): Plan => [edge(n)[1][0] - 0.2, n]),
        0.2,
        2,
        down
      );
      capped(
        s,
        stops.map((n): Plan => [edge(n)[0][0] + 0.2, n]),
        0.2,
        2,
        down
      );

      for (const [e, n, h] of [
        [-131.6, -370.7, 7],
        [-133.1, -378.6, 5],
      ]) {
        s.use(0xbababa).post([e, n], 2, (h - 2) * 1.15 - 0.2, 1, [0.1, 1]);
        s.use(0x6e6e6e).post([e, n], h, 0, 1.3, [0.1, 1]);
        s.use(0x6e6e6e).post([e, n], h - 0.2, 0.25, 1.3, [0.1, 1]);
      }

      // The lift from the lower square: glass in a steel frame, and its landing.
      const SHAFT: Plan[] = [
        [-137.3, -364.9],
        [-134.9, -364.7],
        [-135, -367.6],
        [-137.5, -367.8],
      ];

      s.deck(
        scaled(SHAFT, 0.94),
        10.5,
        { foot: 2.7, side: 0x6c6c6c },
        0x7e7e7e
      );
      s.use(0x3c3c3c);

      for (const [i, p] of SHAFT.entries()) {
        const q = SHAFT[(i + 1) % 4];
        s.beam(s.at(p, 2.7), s.at(p, 10.7), 0.16);

        for (const h of [2.9, 5.2, 6.5, 8.6, 10.7])
          s.beam(s.at(p, h), s.at(q, h), 0.13);
        const [from, to] = [s.at(p, 6.5), s.at(q, 8.6)];
        s.beam(from, to, 0.06);
      }

      s.deck(
        [
          [-137, -360.7],
          [-135.2, -361.5],
          [-135, -364.8],
          [-137.2, -364.9],
        ],
        TERRACE,
        { foot: 6.2 },
        0x6e6e6e
      );
      balustrade(
        s,
        [
          [-137, -360.8],
          [-137.2, -364.8],
        ],
        TERRACE
      );

      // And the pool at the bottom.
      const POOL: Plan[] = [
        [-141, -363.5],
        [-137.7, -362.4],
        [-137.9, -367],
        [-136.6, -369.6],
        [-138.2, -371.4],
        [-140.6, -368],
      ];

      s.deck(POOL, 2.95, { up: 0.1 }, 0x8a8a8a);
      s.use(0x9a9a9a).bar(round(POOL), [-0.18, 0.18], [2.5, 2.95], [0, 0.4]);
      s.use(METAL);

      return s.build();
    },
  };
})();

export const civicSquare: Monument[] = [
  civicPlaza,
  civicTumu,
  civicTerrace,
  civicWalk,
  civicPonds,
];

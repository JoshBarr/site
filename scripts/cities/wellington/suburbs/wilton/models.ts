import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, beside, level, Shore, spaced } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The canopy walkway at Ōtari-Wilton's Bush: a boardwalk through the treetops
// from the visitor centre's deck, over the gully, to the gardens by Cockayne
// Lawn.
//
// Both ends of it and the deck are traced off the council's aerial photo of
// 2025, and how high they are is the lidar surface. The middle is under the
// trees in both, so it's taken to run straight on between the ends. What holds
// it up isn't in either: the poles and the beams are guesses.

const BOARDS = 0x747474;
const BEAMS = 0x4e4e4e;
const RAILS = 0x6a6a6a;
const WIRES = 0x5a5a5a;

const MIDDLE: Plan = [-1803, 2023];

/** From the gardens to the visitor centre, and how high it is, m. */
const WALK: [e: number, n: number, h: number][] = [
  [-1839.2, 2036.3, 104.1],
  [-1834, 2035.6, 103.9],
  [-1828, 2034.5, 103.7],
  [-1823.6, 2034, 103.5],
  [-1820.6, 2032.9, 103.4],
  [-1818.4, 2030.8, 103.3],
  [-1811, 2024, 102.8],
  [-1804.6, 2017.4, 102.5],
  [-1802.4, 2016.7, 102.4],
  [-1796, 2017.4, 102.2],
  [-1789, 2018.2, 101.9],
  [-1782.2, 2018.9, 101.6],
];

/** Where it's held up, and the ground there. */
const BENTS: [e: number, n: number, ground: number][] = [
  [-1831, 2035.1, 99.5],
  [-1821.4, 2033.3, 95.8],
  [-1813.2, 2026, 95.5],
  [-1806.2, 2019.1, 93.1],
  [-1790, 2018.1, 91.9],
];

const DECK = 101.6;

const DECK_RING: Plan[] = [
  [-1783.5, 2027.9],
  [-1766, 2029.8],
  [-1764.9, 2028.4],
  [-1779.4, 2017.4],
  [-1782.2, 2017.5],
  [-1782.4, 2019.9],
];

const DECK_LEGS: [e: number, n: number, ground: number][] = [
  [-1783.2, 2027.7, 93],
  [-1777.5, 2028.3, 95.2],
  [-1771.5, 2029, 96.6],
  [-1766.3, 2029.5, 97.6],
  [-1782.3, 2022.8, 95.2],
  [-1782, 2017.9, 95.4],
];

/** Posts, a rail along their tops and wires between, `h` up from the sea. */
function fence(s: Shore, path: Plan[], h: (p: Plan) => number) {
  const along = (i: number) => h(path[i]);

  s.use(RAILS);

  for (const p of spaced(path, 2)) s.post(p, h(p), 1.1, 0.09);
  s.bar(path, [-0.06, 0.06], [along, along], [1.1, 1.16]);
  s.use(WIRES);

  for (const up of [0.15, 0.45, 0.78])
    s.bar(path, [-0.015, 0.015], [along, along], [up, up + 0.03]);
}

const walkway: Monument = {
  id: "wiltonCanopyWalkway",
  name: "Ōtari-Wilton's Bush canopy walkway",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const path = WALK.map(([e, n]): Plan => [e, n]);
    const high = (i: number) => WALK[i][2];

    const far = WALK.map(([e, , h]): [number, number] => [e, h]);
    const byEast = ([e]: Plan) => level(far, e);

    s.use(BOARDS);
    s.bar(path, [-0.72, 0.72], [high, high], [-0.08, 0]);
    s.use(BEAMS);

    for (const across of [-0.6, 0.5])
      s.bar(path, [across, across + 0.1], [high, high], [-0.5, -0.08]);

    for (const side of [-0.68, 0.68]) fence(s, beside(path, side), byEast);

    for (const [e, n, ground] of BENTS) {
      const i = WALK.findIndex(([own]) => own > e);
      const [a, b] = [path[i - 1], path[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const right: Plan = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
      const top = byEast([e, n]);

      const [left, over] = [-1, 1].map((side): Plan => [
        e + right[0] * side * 0.75,
        n + right[1] * side * 0.75,
      ]);

      s.use(BEAMS);

      for (const p of [left, over])
        s.b.cylinder(s.at(p, ground, -1), s.at(p, top, -0.1), 0.13);

      s.beam(s.at(left, top, -0.6), s.at(over, top, -0.6), 0.12, 0.2);
      const half = (top + ground) / 2;
      s.beam(s.at(left, half), s.at(over, top, -0.9), 0.08);
      s.beam(s.at(over, half), s.at(left, top, -0.9), 0.08);
    }

    s.deck(DECK_RING, DECK, { foot: DECK - 0.3, side: BEAMS }, BOARDS);
    s.use(BEAMS).soffit(DECK_RING, DECK, 0.3);

    for (const [e, n, ground] of DECK_LEGS)
      s.b.cylinder(s.at([e, n], ground, -1), s.at([e, n], DECK, -0.2), 0.14);

    const [corner, north, , , , gate] = DECK_RING;
    const inside = between(gate, corner, 0.04);
    fence(s, [inside, corner, north], () => DECK);

    return s.build();
  },
};

// The two half pipes at Ian Galloway Park, side by side. They're boarded, open
// underneath and held up on frames, which the council's own shape for them has
// as one block. Their heights are the lidar surface's.

const PLY = 0x707070;
const FRAME = 0x565656;
const PIPES: Plan = [-2118.5, 727];
const YARD = 114.2;

interface Pipe {
  /** Its two ends, and where its decks and its flat start and stop. */
  ends: [south: number, north: number];
  west: [back: number, lip: number, foot: number];
  east: [foot: number, lip: number, back: number];
  high: number;
}

const BIG: Pipe = {
  ends: [728.5, 735.7],
  west: [-2126.1, -2123.6, -2119.9],
  east: [-2116.3, -2112.6, -2110.9],
  high: 3.7,
};

const SMALL: Pipe = {
  ends: [716.9, 726.4],
  west: [-2125.6, -2124.5, -2122.2],
  east: [-2117.7, -2115.3, -2113.5],
  high: 1.6,
};

/** From one deck down across the flat and up to the other. */
function curve({ west, east, high }: Pipe): [along: number, up: number][] {
  const steps = 7;

  const side = (foot: number, lip: number) =>
    Array.from({ length: steps + 1 }, (_, i): [number, number] => {
      const t = i / steps;

      return [
        foot + (lip - foot) * t,
        high * (1 - Math.sqrt(1 - t * t * 0.97)),
      ];
    });

  return [
    [west[0], high],
    [west[1], high],
    ...side(west[2], west[1]).reverse(),
    ...side(east[0], east[1]),
    [east[1], high],
    [east[2], high],
  ];
}

const pipes: Monument = {
  id: "wiltonHalfPipes",
  name: "Ian Galloway Park's half pipes",
  site: Shore.site(PIPES),
  gone: [
    {
      outline: [
        [-10.5, -11.5],
        [9, -11.5],
        [9, 12],
        [-10.5, 12],
      ],
      high: 12,
    },
  ],
  create() {
    const s = new Shore(PIPES);

    for (const pipe of [BIG, SMALL]) {
      const [south, north] = pipe.ends;
      const line = curve(pipe);

      for (let i = 1; i < line.length; i++) {
        const [[a, low], [b, next]] = [line[i - 1], line[i]];

        if (a === b) continue;

        const face = (n: number, e: number, up: number) =>
          s.at([e, n], YARD, up + 0.06);

        s.use(PLY);

        s.b.quad(
          [s.at([a, south], YARD)[0], -9, s.at([a, south], YARD)[2]],
          face(south, a, low),
          face(south, b, next),
          face(north, b, next),
          face(north, a, low)
        );

        // Boarded in down its two sides.
        s.use(FRAME);

        for (const [n, in_] of [
          [south, 1],
          [north, -1],
        ])
          s.b.quad(
            s.at([(a + b) / 2, n + in_], YARD, low / 2),
            face(n, a, low),
            face(n, b, next),
            s.at([b, n], YARD, -0.3),
            s.at([a, n], YARD, -0.3)
          );
      }

      for (const [back, way] of [
        [pipe.west[0], 1],
        [pipe.east[2], -1],
      ]) {
        s.use(FRAME);

        s.b.quad(
          s.at([back + way, (south + north) / 2], YARD, 1),
          s.at([back, south], YARD, -0.3),
          s.at([back, north], YARD, -0.3),
          s.at([back, north], YARD, pipe.high + 0.06),
          s.at([back, south], YARD, pipe.high + 0.06)
        );

        if (pipe.high < 2) continue;
        const e = back + way * 0.08;

        const rail: Plan[] = [
          [e + way * 1.4, north - 0.08],
          [e, north - 0.08],
          [e, south + 0.08],
          [e + way * 1.4, south + 0.08],
        ];

        s.use(RAILS);

        for (const p of spaced(rail, 1.8))
          s.post(p, YARD, pipe.high + 1.2, 0.07);

        for (const up of [0.6, 1.15])
          s.bar(
            rail,
            [-0.03, 0.03],
            [YARD, YARD],
            [pipe.high + up, pipe.high + up + 0.06]
          );
      }
    }

    // The box on the small one's east deck, and the big one's stairs.
    s.deck(
      [
        [-2115, 722.5],
        [-2113.2, 722.5],
        [-2113.2, 725.6],
        [-2115, 725.6],
      ],
      YARD,
      { foot: YARD, up: 2 },
      PLY
    );

    for (let i = 0; i < 12; i++)
      s.deck(
        [
          [-2110.9, 728.6 + i * 0.3],
          [-2109.9, 728.6 + i * 0.3],
          [-2109.9, 728.95 + i * 0.3],
          [-2110.9, 728.95 + i * 0.3],
        ],
        YARD,
        { foot: YARD, up: 0.3 * (i + 1) },
        FRAME
      );

    return s.build();
  },
};

// The low buildings there that the council's survey hasn't got: the toilets by
// the path, and the BMX club's hut at the finish and its two containers. Where
// the toilets' doors are is a guess.

const hut = (
  s: Shore,
  ring: Plan[],
  ground: number,
  high: number,
  [wall, roof]: readonly [number, number]
) => {
  s.deck(ring, ground, { foot: ground - 0.4, up: high, side: wall }, roof);
};

const TOILETS: Plan = [-2067.5, 741.3];

const toilets: Monument = {
  id: "wiltonGallowayToilets",
  name: "Ian Galloway Park's toilets",
  site: Shore.site(TOILETS),
  create() {
    const s = new Shore(TOILETS);

    const [north, south]: Plan[] = [
      [-2068.3, 745.1],
      [-2070.6, 738.8],
    ];

    const ground = 115.2;

    hut(
      s,
      [north, [-2064.2, 744.2], [-2066.6, 737.8], south],
      ground,
      2.7,
      [0x8a8a8a, 0x484848]
    );

    // Its roof lights, and its doors, which are on the paved side.
    for (const [e, n] of [
      [-2065.8, 743.4],
      [-2066.7, 740.8],
    ])
      hut(
        s,
        [
          [e - 0.5, n + 0.15],
          [e + 0.3, n + 0.4],
          [e + 0.5, n - 0.15],
          [e - 0.3, n - 0.4],
        ],
        ground,
        2.85,
        [0xa8a8a8, 0xb0b0b0]
      );

    s.use(0x4a4a4a);

    for (const along of [0.28, 0.6])
      s.bar(
        [between(north, south, along), between(north, south, along + 0.14)],
        [-0.05, 0.05],
        [ground, ground],
        [0, 2.1]
      );

    return s.build();
  },
};

const SHEDS: Plan = [-2036, 853];

const sheds: Monument = {
  id: "wiltonBmxSheds",
  name: "the BMX club's hut and containers",
  site: Shore.site(SHEDS),
  create() {
    const s = new Shore(SHEDS);

    hut(
      s,
      [
        [-2041.8, 856.5],
        [-2035.6, 854.8],
        [-2036.5, 852],
        [-2042.4, 853.8],
      ],
      117,
      2.4,
      [0x6a6a6a, 0xb0b0b0]
    );

    hut(
      s,
      [
        [-2036.1, 864.3],
        [-2030.7, 862.2],
        [-2031.6, 859.7],
        [-2037.1, 861.9],
      ],
      117,
      2.45,
      [0x8c8c8c, 0xb0b0b0]
    );

    hut(
      s,
      [
        [-2030, 847.2],
        [-2027, 846.4],
        [-2029, 840.5],
        [-2031.4, 841.3],
      ],
      116.5,
      2.6,
      [0x8c8c8c, 0xb0b0b0]
    );

    return s.build();
  },
};

export const wiltonModels: Monument[] = [walkway, pipes, toilets, sheds];

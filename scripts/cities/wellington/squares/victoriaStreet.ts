import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, level, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  CAP,
  capped,
  CONCRETE,
  handrail,
  laid,
  places,
  planting,
  rings,
  round,
  SOIL,
  STONE,
  WOOD,
} from "./civicParts";

// Round the library and up Victoria Street.
//
// The terrace at the library's Harris Street corner, its four beds, the steps
// at the door, its hoops for bicycles, and the way down beside the gallery to Te Ngākau Civic Square
// are as OpenStreetMap has them, surveyed again at the end of December 2026;
// levels are the lidar's of 2025, and the wall along the nīkau is off the
// council's aerial photo of the same year. Guessed: the beds' kerbs and what's
// in them, the handrails, and how the steps up from Harris Street lie under
// the trees.
//
// The plaza on Victoria and Hunter Streets is off the same photo and lidar:
// raised above the street on black walls, with long beds and pairs of globes.
// How tall the globes stand is a guess. Its glass canopies are the council's.
// Chews Lane needs no model: its bricks are in plans/, off Willis Bond's photo
// of it, and it falls gently from Willis Street without steps.

const TERRACE = 4.18;
const PASSAGE = 3.5;

/** The way its slabs are laid. */
const ALONG: Plan = [0.72, -0.69];

/** Where the library's strip of garden ends and the way past it starts. */
const LIBRARY_SIDE: Plan[] = [
  [-191.1, -271.6],
  [-196.3, -276.6],
  [-200.3, -279.5],
  [-203.7, -284.9],
  [-207.6, -289.4],
  [-210, -294.3],
  [-211, -297.8],
  [-213.7, -305.1],
  [-216.5, -309.5],
];

const LIBRARY_WALL: Plan[] = [
  [-192.3, -270.9],
  [-199, -276.8],
  [-203.3, -280.2],
  [-206.9, -284.7],
  [-209.6, -289.4],
  [-212.2, -294.5],
  [-214.4, -297.4],
  [-218.6, -302.2],
  [-221.4, -305.6],
];

/** And the gallery's side of it. */
const GALLERY_SIDE: Plan[] = [
  [-189, -275.9],
  [-192.7, -277.2],
  [-197.7, -280.3],
  [-199.8, -284],
  [-202.4, -292.4],
  [-205.1, -292.8],
  [-207.3, -298.1],
  [-209, -304.4],
  [-212.9, -310.6],
];

const way = ([, n]: Plan) =>
  level(
    [
      [273, PASSAGE],
      [285, 3.33],
      [300, 3.05],
      [310, 2.97],
    ],
    -n
  );

export const civicCorner: Monument = (() => {
  const MIDDLE: Plan = [-184, -276];

  return {
    id: "civicCorner",
    name: "Te Matapihi's terrace on Harris Street",
    site: Shore.site(MIDDLE),
    clear: 18,
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(61);

      const floor = () =>
        0x78 + Math.floor(any() * 10) - (any() < 0.12 ? 8 : 0);

      const slab = {
        way: ALONG,
        long: 0.9,
        wide: 0.6,
        tone: floor,
      };

      laid(
        s,
        [
          [-184.5, -258.2],
          [-179.5, -254.9],
          [-172, -261.8],
          [-175, -271.8],
          [-176.7, -273.9],
          [-186.3, -269],
          [-187.4, -264.5],
        ],
        TERRACE,
        slab
      );
      laid(
        s,
        [
          [-172, -261.8],
          [-163.6, -269.4],
          [-165.5, -272.6],
          [-166.9, -275.7],
          [-175, -271.8],
        ],
        TERRACE,
        slab
      );
      // What holds it up on the low side.
      s.use(0x8a8a8a).bar(
        [
          [-187.4, -264.5],
          [-186.4, -269],
          [-176.7, -273.9],
          [-175, -271.8],
        ],
        [-0.15, 0.05],
        [2, TERRACE],
        [0, 0.03]
      );

      // The wall the nīkau stand along.
      capped(
        s,
        [
          [-180.2, -254.4],
          [-177.9, -253.6],
          [-171.5, -260],
          [-164.9, -266.3],
          [-162, -268.4],
        ],
        0.2,
        1,
        TERRACE + 0.95,
        { tone: 0xa8a8a8 }
      );

      // From the library's door to the terrace.
      const DOOR = TERRACE + 0.62;
      s.deck(
        [
          [-187.4, -262.4],
          [-185.6, -263],
          [-186.6, -265.9],
          [-189.3, -266],
        ],
        DOOR,
        { foot: 2.6 },
        0x868686
      );
      s.steps(
        [
          [-184.4, -263.4],
          [-185.4, -266.3],
        ],
        [
          [-185.6, -263],
          [-186.6, -265.9],
        ],
        [TERRACE, DOOR],
        4,
        { foot: 3.5, nose: 0xb0b0b0 },
        0x7c7c7c
      );

      for (const p of places([-185.5, -262.9], [-186.6, -266]))
        handrail(s, [
          [[p[0] - 0.5, p[1] + 0.15], DOOR],
          [p, DOOR],
          [[p[0] + 1.3, p[1] - 0.4], TERRACE],
        ]);

      // The terrace's beds, in concrete kerbs to sit on.
      for (const [i, ring] of rings(
        [
          [-180.6, -262.9],
          [-183.5, -260.8],
          [-184.9, -262.9],
          [-182.7, -265.3],
        ],
        [
          [-178, -259.3],
          [-181.3, -258.3],
          [-182.2, -259.2],
          [-179.3, -261.3],
        ],
        [
          [-173.4, -263.7],
          [-174.1, -264.6],
          [-168.7, -270],
          [-167.7, -269.3],
        ]
      ).entries()) {
        s.deck(ring, TERRACE, { up: 0.34 }, SOIL);
        s.use(0x9e9e9e).bar(
          round(ring),
          [-0.16, 0.16],
          [TERRACE, TERRACE],
          [0, 0.44]
        );
        planting(s, ring, TERRACE + 0.3, { gap: 0.8, size: 0.7, seed: 30 + i });
      }

      // Hoops for bicycles behind the long one.
      s.use(0x9a9a9a);
      b.sides = 5;

      for (const t of [0, 1, 2, 3]) {
        const p: Plan = [-174.35 + t * 0.64, -265.85 - t * 0.64];

        const bend = [
          [-0.38, 0],
          [-0.38, 0.66],
          [-0.24, 0.8],
          [0.24, 0.8],
          [0.38, 0.66],
          [0.38, 0],
        ].map(([off, up]) =>
          s.at([p[0] + off * 0.71, p[1] + off * 0.71], TERRACE, up)
        );

        for (let i = 1; i < bend.length; i++)
          b.cylinder(bend[i - 1], bend[i], 0.027);
      }

      b.sides = 8;

      // And the one in front, sloping down to the footpath.
      const OUTER: Plan[] = [
        [-177.3, -253.9],
        [-175.4, -251.4],
        [-171.7, -253.1],
        [-169.3, -255.2],
        [-170.7, -259.4],
      ];

      const fall = ([e, n]: Plan) =>
        level(
          [
            [0, 3.3],
            [5.2, 1.85],
          ],
          (e + 177.5) * 0.69 + (n + 253.7) * 0.72 + 0.4
        );

      s.use(SOIL).sloped(
        OUTER,
        fall,
        ([e, n]) => (e + 177.5) * 0.69 + (n + 253.7) * 0.72,
        [1, 2, 3, 4]
      );
      s.use(CONCRETE).bar(
        round(OUTER),
        [-0.1, 0.1],
        [1.2, (i) => fall(round(OUTER)[i])],
        [0, 0.12]
      );
      planting(s, OUTER, fall, { gap: 0.9, size: 0.7, seed: 37 });

      // Down to the way past the gallery.
      const top: [Plan, Plan] = [
        [-166.9, -275.6],
        [-174.9, -271.8],
      ];

      const foot: [Plan, Plan] = [
        [-167.6, -277.2],
        [-175.6, -273.4],
      ];

      s.steps(
        foot,
        top,
        [PASSAGE, TERRACE],
        5,
        { foot: 2.6, nose: 0xb0b0b0 },
        0x7c7c7c
      );

      for (const t of [0.05, 0.5, 0.95])
        handrail(s, [
          [between(top[0], top[1], t), TERRACE],
          [between(foot[0], foot[1], t), PASSAGE],
        ]);

      // That way, in front of the gallery's north end and round its corner.
      laid(
        s,
        [
          [-167.6, -277.1],
          [-189.6, -268.3],
          [-191.1, -271.6],
          [-189, -275.9],
          [-169.4, -280],
        ],
        PASSAGE,
        slab
      );

      for (let i = 1; i < LIBRARY_SIDE.length; i++)
        laid(
          s,
          [
            LIBRARY_SIDE[i - 1],
            GALLERY_SIDE[i - 1],
            GALLERY_SIDE[i],
            LIBRARY_SIDE[i],
          ],
          way,
          slab
        );

      // Beds on both sides of it, and a kerb along each.
      const strip: Plan[] = [...LIBRARY_SIDE, ...LIBRARY_WALL.toReversed()];

      for (let i = 1; i < LIBRARY_SIDE.length; i++)
        s.deck(
          [
            LIBRARY_WALL[i - 1],
            LIBRARY_SIDE[i - 1],
            LIBRARY_SIDE[i],
            LIBRARY_WALL[i],
          ],
          way,
          { up: 0.06, foot: 1.2, side: CONCRETE },
          SOIL
        );

      planting(s, strip, (p) => way(p) + 0.03, {
        gap: 0.9,
        size: 0.8,
        seed: 41,
      });

      for (const side of [LIBRARY_SIDE, GALLERY_SIDE])
        s.use(CONCRETE).bar(
          side,
          [-0.1, 0.1],
          [(i) => way(side[i]) - 1.2, (i) => way(side[i])],
          [0, 0.14]
        );

      const GALLERY_BED: Plan[] = [
        [-189, -275.9],
        [-192.7, -277.2],
        [-197.7, -280.3],
        [-199.8, -284],
        [-198.4, -285.4],
        [-194.2, -287.3],
      ];

      s.deck(GALLERY_BED, way, { up: 0.06, foot: 1.2, side: CONCRETE }, SOIL);
      planting(s, GALLERY_BED, (p) => way(p) + 0.03, {
        gap: 0.9,
        size: 0.8,
        seed: 43,
      });

      // Up from Harris Street beside the trees, to the head of the walk.
      const WALK: [Plan, Plan] = [
        [-161.9, -268.2],
        [-158.4, -266.9],
      ];

      const landing: [Plan, Plan] = [
        [-161, -264.6],
        [-157.5, -263.5],
      ];

      const rest: [Plan, Plan] = [
        [-160.7, -263.2],
        [-157.2, -262.1],
      ];

      const street: [Plan, Plan] = [
        [-160, -260.4],
        [-156.5, -259.3],
      ];

      s.steps(
        street,
        rest,
        [1.65, 2.85],
        7,
        { foot: 1, nose: 0x9a9a9a },
        0x6a6a6a
      );
      s.deck([...rest, landing[1], landing[0]], 2.85, { foot: 1 }, 0x747474);
      s.steps(
        landing,
        WALK,
        [2.85, 4.2],
        7,
        { foot: 1, nose: 0x9a9a9a },
        0x6a6a6a
      );
      s.deck(
        [
          WALK[0],
          WALK[1],
          [-156.3, -271.9],
          [-162.4, -275.7],
          [-163.6, -269.4],
        ],
        ([, n]) =>
          level(
            [
              [268, 4.2],
              [276, 4.32],
            ],
            -n
          ),
        { foot: 1.2 },
        0x767676
      );

      for (const side of [0, 1] as const) {
        const line = [street[side], rest[side], landing[side], WALK[side]];
        const h = [1.65, 2.85, 2.85, 4.2];
        s.use(STONE).bar(line, [-0.14, 0.14], [0.9, (i) => h[i]], [0, 0.45]);
        handrail(
          s,
          line.map((p, i): [Plan, number] => [p, h[i] + 0.35])
        );
      }

      s.use(STONE).bar(
        [WALK[1], [-156.3, -271.9]],
        [-0.14, 0.14],
        [1, 4.25],
        [0, 1]
      );
      s.use(CAP).bar(
        [WALK[1], [-156.3, -271.9]],
        [-0.2, 0.2],
        [4.25, 4.25],
        [0.98, 1.1]
      );

      return s.build();
    },
  };
})();

// The plaza on Victoria and Hunter Streets.

const DECK = 2.66;

const BEDS: Plan[][] = [
  // By the building.
  [
    [-219, -129.9],
    [-215.5, -131.5],
    [-221.4, -145.1],
    [-224.9, -143.4],
  ],
  [
    [-228, -149.8],
    [-224.5, -151.4],
    [-227.5, -159.3],
    [-235.1, -156.1],
    [-233.7, -152.8],
    [-229.8, -154.3],
  ],
  [
    [-221.9, -116],
    [-220.6, -113.5],
    [-209.7, -118.3],
    [-213.9, -127.6],
    [-216.7, -126.4],
    [-213.9, -119.8],
  ],
  // Along the street.
  [
    [-212, -133],
    [-209.6, -134],
    [-215.5, -147.6],
    [-218, -146.6],
  ],
];

/** The black walls round it, and how far up each goes. */
const WALLS: [path: Plan[], top: number, half: number][] = [
  [
    [
      [-217.2, -106.4],
      [-212.5, -108.5],
      [-205.9, -111.2],
    ],
    3,
    0.25,
  ],
  [
    [
      [-205.2, -113.6],
      [-210, -124.6],
    ],
    4.1,
    0.75,
  ],
  [
    [
      [-223.9, -155.4],
      [-227.9, -164.7],
    ],
    4.1,
    0.75,
  ],
];

const GLOBES: Plan[] = [
  [-217.1, -115.3],
  [-210.4, -118.3],
  [-213.4, -125.2],
  [-210, -126.9],
  [-216.4, -131.7],
  [-213.1, -133.2],
  [-219.4, -138.3],
  [-216, -139.8],
  [-222.4, -145],
  [-219.1, -146.9],
  [-225.4, -151.7],
  [-222.1, -153.3],
  [-228.5, -158.5],
];

export const hunterPlaza: Monument = (() => {
  const MIDDLE: Plan = [-216, -134];

  return {
    id: "hunterPlaza",
    name: "The plaza on Victoria and Hunter Streets",
    site: Shore.site(MIDDLE),
    clear: 9,
    create() {
      const s = new Shore(MIDDLE);
      const { b } = s;
      const any = chance(71);

      // Brick pavers, and the edge they stop at.
      for (const ring of rings(
        [
          [-222.5, -113.5],
          [-221, -108.3],
          [-217.2, -106.6],
          [-206, -111.2],
          [-205.2, -113.6],
          [-210, -124.6],
          [-214, -127.6],
        ],
        [
          [-222.5, -113.5],
          [-214, -127.6],
          [-218.5, -129.5],
        ],
        [
          [-214, -127.6],
          [-210, -124.6],
          [-211.4, -132.8],
          [-218, -147.9],
          [-227.3, -147.6],
          [-218.5, -129.5],
        ],
        [
          [-227.3, -147.6],
          [-218, -147.9],
          [-219.6, -152.6],
          [-223.5, -154.6],
          [-228, -164.8],
          [-235.8, -161.4],
          [-237.2, -157],
          [-233, -151],
        ]
      ))
        laid(s, ring, DECK, {
          way: [0.408, 0.913],
          long: 1.8,
          wide: 0.9,
          tone: () => 0x5e + Math.floor(any() * 8) - (any() < 0.1 ? 8 : 0),
        });

      s.use(0x3a3a3a).bar(
        [
          [-210, -124.6],
          [-211.4, -132.8],
          [-218, -147.9],
          [-219.6, -152.6],
        ],
        [-0.1, 0.12],
        [0.9, DECK],
        [0, 0.03]
      );
      s.use(0x3a3a3a).bar(
        [
          [-228, -164.8],
          [-235.8, -161.4],
        ],
        [-0.1, 0.1],
        [0.9, DECK],
        [0, 1]
      );

      for (const [path, top, half] of WALLS) {
        s.use(0x343434).bar(path, [-half, half], [0.9, top]);
        s.use(0x4a4a4a).bar(path, [-half, half], [top, top], [0, 0.06]);
      }

      for (const [i, ring] of BEDS.entries()) {
        const street = i === BEDS.length - 1;
        s.use(0x3c3c3c).bar(
          round(ring),
          [-0.12, 0.12],
          [street ? 0.9 : DECK - 0.1, 3.45],
          [0, 0.06]
        );
        s.deck(ring, 3.38, {}, SOIL);
        planting(s, ring, 3.34, { gap: 0.85, size: 0.85, seed: 80 + i });
      }

      // Steps from both streets.
      s.steps(
        [
          [-205.9, -126.3],
          [-208.1, -131.4],
        ],
        [
          [-209.3, -124.9],
          [-211.4, -130],
        ],
        [1.42, DECK],
        8,
        { foot: 0.9, nose: 0x8a8a8a },
        0x666666
      );
      s.steps(
        [
          [-221.3, -157.6],
          [-218.6, -156.4],
        ],
        [
          [-223.4, -154.5],
          [-219.6, -152.5],
        ],
        [1.35, DECK],
        8,
        { foot: 0.9, nose: 0x8a8a8a },
        0x666666
      );

      for (const line of rings(
        [
          [-211.4, -130],
          [-208.1, -131.4],
        ],
        [
          [-219.6, -152.5],
          [-218.6, -156.4],
        ]
      ))
        handrail(s, [
          [line[0], DECK],
          [line[1], 1.35],
        ]);

      for (const p of GLOBES) {
        const h = BEDS.some((ring) => near(ring, p)) ? 3.35 : DECK;
        s.use(0x3a3a3a);
        b.sides = 6;
        b.cylinder(s.at(p, h, -0.1), s.at(p, h, 3.1), 0.05);
        s.globe(s.at(p, h, 3.3), 0.24);
        b.sides = 8;
      }

      bench(s, [-215.3, -149.6], [-217.6, -148.6], DECK, { tone: WOOD });

      return s.build();
    },
  };
})();

/** Whether it's within a bed, or up against one. */
function near(ring: Plan[], [e, n]: Plan) {
  const sides = ring.map(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length];

    return Math.sign((c - a) * (n - b) - (d - b) * (e - a));
  });

  return Math.abs(sides.reduce((sum, side) => sum + side, 0)) === ring.length;
}

export const victoriaStreet: Monument[] = [civicCorner, hunterPlaza];

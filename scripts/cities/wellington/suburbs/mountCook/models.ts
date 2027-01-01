import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The other countries' memorials at Pukeahu National War Memorial Park, across
// from the Australian one (../../monuments/australianMemorial.ts), and the
// Wakefield Memorial on the bank at the Basin Reserve.
//
// Where they are and how far across is off the council's aerial photo of 2025.
// Their shapes and heights are off photos on Wikimedia Commons, by what's
// behind them and how far off it is, so the heights are good to half a metre
// or so. There was no open photo of the Belgian wreath from the ground: how
// high that stands is a guess. None of them has its writing.

const BRONZE = 0x565656;
const DARK_BRONZE = 0x464646;
const STEEL = 0x343434;
const MARBLE = 0xc2c2c2;
const GRANITE = 0xaeaeae;
const LIMESTONE = 0xc0c0c0;
const OLD_STONE = 0x828282;

/** Somewhere `along` a bearing from a place and `across` it, to its right. */
const from =
  ([e, n]: Plan, bearing: number) =>
  (along: number, across: number): Plan => {
    const turn = (bearing * Math.PI) / 180;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];

    return [e + along * s + across * c, n + along * c - across * s];
  };

const mix = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Something turned on a lathe: how wide it is at each height, going up. */
function round(
  s: Shore,
  at: Plan,
  ground: number,
  rings: readonly (readonly [radius: number, up: number])[],
  sides = 16
) {
  s.b.loft(
    rings.map(([radius, up]) =>
      Array.from({ length: sides }, (_, i) => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;

        return s.at(
          [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius],
          ground,
          up
        );
      })
    )
  );
}

/** A limb through some places, as thick as it is at each. */
function limb(s: Shore, joints: readonly (readonly [Vec, number])[]) {
  const sides = 6;

  s.b.loft(
    joints.map(([[x, y, z], radius], i) => {
      const [a] = joints[Math.max(i - 1, 0)];
      const [b] = joints[Math.min(i + 1, joints.length - 1)];
      const way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const flat = Math.hypot(way[0], way[2]) || 1;
      const long = Math.hypot(...way);
      // One way across it is level, and the other's square to that.
      const [p, q] = [-way[2] / flat, way[0] / flat];

      const over = [
        (-way[1] * q) / long,
        (way[0] * q - way[2] * p) / long,
        (way[1] * p) / long,
      ];

      return Array.from({ length: sides }, (_, k): Vec => {
        const angle = (k / sides) * Math.PI * 2;
        const [c, d] = [Math.cos(angle) * radius, Math.sin(angle) * radius];

        return [
          x + p * c + over[0] * d,
          y + over[1] * d,
          z + q * c + over[2] * d,
        ];
      });
    })
  );
}

const WAKEFIELD: Plan = [130.5, -1661.4];
const WAKEFIELD_GROUND = 9.25;

const wakefield: Monument = {
  id: "mountCookWakefieldMemorial",
  name: "the William Wakefield Memorial",
  site: Shore.site(WAKEFIELD),
  // The council's own block of it.
  gone: [
    {
      outline: [
        [-2.9, -2.9],
        [2.9, -2.9],
        [2.9, 2.9],
        [-2.9, 2.9],
      ],
      high: 17.5,
    },
  ],
  create() {
    const s = new Shore(WAKEFIELD);

    const turned = (
      tone: number,
      rings: readonly (readonly [number, number])[],
      sides?: number,
      at = WAKEFIELD
    ) => {
      s.use(tone);
      round(s, at, WAKEFIELD_GROUND, rings, sides);
    };

    for (const [radius, low, high] of [
      [3.05, -0.5, 0.26],
      [2.55, 0.26, 0.52],
    ])
      turned(OLD_STONE, [
        [radius, low],
        [radius, high],
      ]);

    for (let i = 0; i < 8; i++) {
      const way = from(WAKEFIELD, i * 45 + 22.5);
      const at = way(1.92, 0);

      for (const [half, low, high] of [
        [0.36, 0.52, 0.62],
        [0.34, 4.5, 4.62],
      ]) {
        const ring = [
          way(1.92 - half, -half),
          way(1.92 + half, -half),
          way(1.92 + half, half),
          way(1.92 - half, half),
        ];

        s.use(MARBLE);
        s.b.loft(
          [low, high].map((up) =>
            ring.map((p) => s.at(p, WAKEFIELD_GROUND, up))
          )
        );
      }

      turned(
        MARBLE,
        [
          [0.34, 0.62],
          [0.34, 0.72],
          [0.265, 0.82],
          [0.215, 4.28],
          [0.25, 4.34],
          [0.32, 4.5],
        ],
        10,
        at
      );
    }

    // What the columns carry: a plain band, one with a dark slotted block over
    // each column and between them, and the eaves.
    turned(
      MARBLE,
      [
        [2.16, 4.62],
        [2.16, 4.86],
        [2.1, 4.86],
        [2.1, 5.3],
      ],
      24
    );

    for (let i = 0; i < 16; i++) {
      const way = from(WAKEFIELD, i * 22.5);

      const ring = [
        way(2.02, -0.13),
        way(2.17, -0.13),
        way(2.17, 0.13),
        way(2.02, 0.13),
      ];

      s.use(0x6a6a6a);
      s.b.loft(
        [4.84, 5.3].map((up) => ring.map((p) => s.at(p, WAKEFIELD_GROUND, up)))
      );
    }

    turned(
      0x747474,
      [
        [2.12, 5.3],
        [2.48, 5.42],
        [2.58, 5.6],
        [1.72, 5.72],
      ],
      24
    );

    turned(
      MARBLE,
      [0, 18, 36, 54, 72, 86].map((angle) => [
        1.68 * Math.cos((angle * Math.PI) / 180),
        5.66 + 1.3 * Math.sin((angle * Math.PI) / 180),
      ]),
      20
    );

    // The urn in the middle.
    turned(MARBLE, [
      [0.3, 0.52],
      [0.27, 1.05],
      [0.13, 1.1],
      [0.11, 1.3],
      [0.32, 1.42],
      [0.5, 1.62],
      [0.52, 1.72],
    ]);

    return s.build();
  },
};

const BRITISH: Plan = [-221.2, -1366.9];
const BRITISH_GROUND = 19.46;

const british: Monument = {
  id: "mountCookBritishMemorial",
  name: "Whakaruruhau, the United Kingdom's memorial",
  site: Shore.site(BRITISH),
  create() {
    const s = new Shore(BRITISH);
    const spot = from(BRITISH, 22);

    const at = (along: number, up: number, across: number) =>
      s.at(spot(along, across), BRITISH_GROUND, up);

    // Two trunks lean in, wind round each other and go on up as branches.
    for (const side of [-1, 1]) {
      s.use(STEEL);
      limb(s, [
        [at(1.5 * side, -0.1, 0.1 * side), 0.44],
        [at(1.34 * side, 0.55, 0.06 * side), 0.33],
        [at(1.08 * side, 1.3, -0.16 * side), 0.27],
        [at(0.62 * side, 2, -0.24 * side), 0.25],
        [at(0.12 * side, 2.6, -0.1 * side), 0.27],
        [at(-0.34 * side, 3, 0.14 * side), 0.2],
      ]);

      // Each stands on three roots, drawn out to points.
      for (const [along, across] of [
        [2.5, 0.35],
        [1.05, 1.35],
        [1.15, -1.2],
      ])
        limb(s, [
          [at(1.16 * side, 1.15, -0.08 * side), 0.16],
          [
            at((1.3 + (along - 1.3) * 0.42) * side, 0.42, across * 0.42 * side),
            0.2,
          ],
          [at(along * side, -0.03, across * side), 0.03],
        ]);

      for (const [along, across, up] of [
        [0.55, 1.15, 4.1],
        [1.15, -0.95, 4.05],
        [1.9, 0.3, 3.85],
        [0.25, -0.25, 4.75],
      ])
        limb(s, [
          [at(0.3 * side, 2.85, 0.1 * across * side), 0.17],
          [at(along * 0.72 * side, 3.35, across * 0.5 * side), 0.11],
          [at(along * side, up, across * side), 0.05],
        ]);
    }

    // The leaves are tiles, some of them missing.
    const any = chance(41);
    const sides = 22;

    const leaf = (ring: number, turn: number) => {
      const k = Math.min(ring, 5) / 5;
      const angle = (turn / sides) * Math.PI * 2;

      return at(
        Math.cos(angle) * k * 2.75,
        3.72 + 1.38 * Math.sqrt(1 - k * k * 0.86) - 0.42 * k ** 4,
        Math.sin(angle) * k * 2.15
      );
    };

    for (let ring = 0; ring < 5; ring++)
      for (let turn = 0; turn < sides; turn++) {
        if (any() < (ring === 4 ? 0.3 : 0.16)) continue;
        const skew = ring / 2;
        const over = 0.14;

        const corners = [
          leaf(ring, turn + skew + 0.5),
          leaf(ring + 0.5, turn + skew + 1),
          leaf(ring + 1 + over, turn + skew + 0.75),
          leaf(ring + 1 + over, turn + skew + 0.25),
          leaf(ring + 0.5, turn + skew),
        ];

        const [x, y, z] = corners[0];
        s.use([0x4a4a4a, 0x5a5a5a, 0x6c6c6c][Math.floor(any() * 3)]);

        for (const inside of [-5, 5]) s.b.polygon([x, y + inside, z], corners);
      }

    return s.build();
  },
};

/** The corners of the American slab, from the north round to the west. */
const AMERICAN: readonly [Plan, Plan, Plan, Plan] = [
  [-90.2, -1418.7],
  [-87.3, -1420.2],
  [-91, -1426],
  [-93.9, -1424.4],
];

const AMERICAN_GROUND = 17.9;

const american: Monument = {
  id: "mountCookAmericanMemorial",
  name: "the United States' memorial",
  site: Shore.site([-90.6, -1422.3]),
  create() {
    const s = new Shore([-90.6, -1422.3]);

    // It's laid at a slope, a little over the plants round it.
    const top = ([e, n]: Plan) =>
      AMERICAN_GROUND + 0.16 + ((-1422.3 - n) * 0.12 - (e + 90.6) * 0.04) * 0.5;

    s.deck([...AMERICAN], top, { foot: 17.3, side: 0x8a8a8a }, GRANITE);

    const [north, east, south, west] = AMERICAN;
    const any = chance(7);

    // The stone is cut in rows of low hexagons, some of them polished.
    for (let row = 0; row < 26; row++)
      for (let i = 0; i < 6; i++) {
        if (any() < 0.3) continue;
        const u = (i + (row % 2 ? 0.75 : 0.25)) / 6.2;
        const v = (row + 0.7) / 26.4;

        const ring = [
          [-0.075, 0],
          [-0.045, 0.013],
          [0.045, 0.013],
          [0.075, 0],
          [0.045, -0.013],
          [-0.045, -0.013],
        ].map(([x, y]) =>
          between(
            between(north, east, u + x),
            between(west, south, u + x),
            v + y
          )
        );

        s.deck(ring, top, { up: 0.012 }, any() < 0.3 ? 0x6e6e6e : 0x989898);
      }

    return s.build();
  },
};

const FRENCH: Plan = [-236.5, -1359.1];
const FRENCH_GROUND = 18.88;

const french: Monument = {
  id: "mountCookFrenchMemorial",
  name: "Le Calligramme, France's memorial",
  site: Shore.site(FRENCH),
  create() {
    const s = new Shore(FRENCH);

    /** Stone that's narrower at its foot. */
    const block = (
      at: Plan,
      ground: number,
      [wide, deep]: readonly [number, number],
      [low, high]: readonly [number, number],
      lean: number
    ) => {
      const ring = (k: number): Plan[] => [
        [at[0] - wide / 2 + k, at[1] - deep / 2 + k],
        [at[0] + wide / 2 - k, at[1] - deep / 2 + k],
        [at[0] + wide / 2 - k, at[1] + deep / 2 - k],
        [at[0] - wide / 2 + k, at[1] + deep / 2 - k],
      ];

      s.use(LIMESTONE);
      s.b.loft([
        ring(lean).map((p) => s.at(p, ground, low)),
        ring(0).map((p) => s.at(p, ground, high)),
      ]);
    };

    block(FRENCH, FRENCH_GROUND, [5.8, 5.6], [-0.2, 0.42], 0.4);

    // Five stones set one past another, each out of line with the last.
    [-0.3, 0.28, -0.12, 0.34, -0.2].forEach((aside, i) =>
      block(
        [FRENCH[0] + aside, FRENCH[1] + 1.36 - i * 0.68],
        FRENCH_GROUND,
        [3.5 - i * 0.22, 0.66],
        [0.42, 0.98 - (i % 2) * 0.07],
        0.05
      )
    );

    // And its two smaller ones, on their own by the path up the hill.
    for (const e of [-238.15, -236.5])
      block([e, -1341.6], 18.5, [1.5, 1.45], [-0.1, 0.5], 0.2);

    return s.build();
  },
};

const PACIFIC: Plan = [-31.8, -1451];
const PACIFIC_GROUND = 15;

const pacific: Monument = {
  id: "mountCookPacificMemorial",
  name: "Te Reo Hotunui o te Moana-nui-a-Kiwa, the Pacific Islands' memorial",
  site: Shore.site(PACIFIC),
  create() {
    const s = new Shore(PACIFIC);
    // Its mouth is to the west, and its point leans back over the east.
    const spot = from(PACIFIC, 98);

    const at = (along: number, up: number, across: number) =>
      s.at(spot(along, across), PACIFIC_GROUND, up);

    const [lean, rise] = [0.5, 0.866];

    /** In the shell: `up` its axis, `out` over its back and `across` it. */
    const shell = (up: number, out: number, across: number) =>
      at(-0.95 + up * lean + out * rise, 0.1 + up * rise - out * lean, across);

    const sides = 14;

    const whorls: [up: number, radius: number][] = [
      [0, 0.3],
      [0.3, 0.7],
      [0.75, 0.96],
      [1.2, 0.94],
      [1.52, 0.78],
      [1.58, 0.72],
      [1.95, 0.58],
      [2, 0.52],
      [2.32, 0.4],
      [2.37, 0.34],
      [2.68, 0.2],
      [2.73, 0.16],
      [3.05, 0.03],
    ];

    s.use(BRONZE);
    s.b.loft(
      whorls.map(([up, radius]) =>
        Array.from({ length: sides }, (_, i) => {
          const angle = (i / sides) * Math.PI * 2;

          return shell(up, Math.cos(angle) * radius, Math.sin(angle) * radius);
        })
      )
    );

    // The mouth, out from the shell's front.
    const steps = 20;

    const mouth = (i: number, k: number, out: number) => {
      const angle = (i / steps) * Math.PI * 2;

      return shell(
        0.78 + Math.sin(angle) * 0.72 * k,
        out,
        0.16 + Math.cos(angle) * 0.44 * k
      );
    };

    const turns = Array.from({ length: steps }, (_, i) => i);
    s.use(DARK_BRONZE);
    s.b.loft([
      turns.map((i) => mouth(i, 1.22, -0.72)),
      turns.map((i) => mouth(i, 1.05, -1.06)),
    ]);
    s.use(0x141414);
    s.b.polygon(
      shell(0.78, 0, 0.16),
      turns.map((i) => mouth(i, 0.92, -1.075))
    );

    // Its lip flares out to the right and under, in ribs.
    for (let i = -7; i < 4; i++) {
      const [a, b] = [mouth(i, 1, -1.07), mouth(i + 1, 1, -1.07)];

      const far = (j: number) =>
        mouth(j, 1.72 - 0.05 * Math.max(0, j), -1.2 + 0.02 * Math.abs(j));

      const tip = mix(far(i), far(i + 1), 0.5);
      const ridge = mix(a, b, 0.5);
      const out = shell(0.78, -9, 0.16);
      const back = shell(0.78, 9, 0.16);

      for (const [one, other, tone] of [
        [a, far(i), 0x4c4c4c],
        [b, far(i + 1), 0x646464],
      ] as const) {
        s.use(tone);

        for (const inside of [out, back])
          s.b.quad(inside, one, ridge, tip, other);
      }
    }

    return s.build();
  },
};

const BELGIAN: Plan = [-79.6, -1431.4];
const BELGIAN_GROUND = 17.05;

const belgian: Monument = {
  id: "mountCookBelgianMemorial",
  name: "Belgium's memorial wreath",
  site: Shore.site(BELGIAN),
  create() {
    const s = new Shore(BELGIAN);
    const steps = 30;

    // It's open at the north, where it's narrowest and lowest.
    const section = (i: number) => {
      const angle = (100 + (340 * i) / steps) * (Math.PI / 180);
      const [c, sine] = [Math.cos(angle), Math.sin(angle)];

      const [inner, outer]: Plan[] = [
        [BELGIAN[0] + 0.1 + c * 1.75, BELGIAN[1] + 1.25 + sine * 2.2],
        [BELGIAN[0] + c * 4, BELGIAN[1] + sine * 4],
      ];

      const wide = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]);

      return [0, 0.16, 0.5, 0.84, 1].map((t, k) =>
        s.at(
          between(inner, outer, t),
          BELGIAN_GROUND,
          [-0.1, 0.2, 0.3, 0.2, -0.1][k] * Math.min(wide, 3)
        )
      );
    };

    const any = chance(12);

    for (let i = 0; i < steps; i++) {
      const [a, b] = [section(i), section(i + 1)];
      const low = mix(a[0], b[4], 0.5);
      const inside: Vec = [low[0], low[1] - 0.3, low[2]];

      for (let k = 0; k < 4; k++) {
        s.use([0x4c4c4c, 0x585858, 0x646464][Math.floor(any() * 3)]);
        s.b.quad(inside, a[k], a[k + 1], b[k + 1], b[k]);
      }
    }

    s.use(DARK_BRONZE);

    for (const [end, next] of [
      [0, 1],
      [steps, steps - 1],
    ])
      s.b.polygon(mix(section(next)[0], section(next)[4], 0.5), section(end));

    return s.build();
  },
};

export const mountCookModels: Monument[] = [
  wakefield,
  british,
  american,
  french,
  pacific,
  belgian,
];

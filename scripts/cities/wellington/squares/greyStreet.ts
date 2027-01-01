import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bin,
  bollard,
  cafe,
  groundOf,
  lamp,
  plinth,
  round,
  square,
  list,
} from "./lambtonParts";

// The square at the end of Grey Street, off Lambton Quay: the Estuary pool of
// 1990s rockwork, its seats of timber on concrete, the ginkgos, a café's
// umbrellas, and Invisible City, Anton Parsons's pair of steel slabs in
// Braille, 2003. The council did the square over in 2019.
//
// Where things are is off the council's aerial photo of 2025, lidar and
// OpenStreetMap, and what they look like off the photos of the designers, the
// maker of the seats and Wikimedia Commons. Guessed: which seats have a back,
// where the lamps stand to a metre or so, and how deep the pools are. The dots
// on the slabs are cells of Braille with nothing written in them.

const ground = groundOf("greyStreet");
const MIDDLE: Plan = [-304, 140];

/** Down the street, from Lambton Quay. */
const DOWN: Plan = [0.896, -0.444];

interface Pool {
  at: Plan;
  inner: number;
  outer: number;
}

const UPPER: Pool = { at: [-305, 140.9], inner: 0.95, outer: 1.62 };
const LOWER: Pool = { at: [-298.1, 137.5], inner: 0.95, outer: 1.55 };
const COPING = 2.82;
const WATER = 0x343434;

/** Round one pool from one side of the channel to the other. */
function bend(
  pool: Pool,
  way: Plan,
  half: readonly [outer: number, inner: number]
) {
  const turn = Math.atan2(way[1], way[0]);

  const [a, b] = [
    Math.asin(half[0] / pool.outer),
    Math.asin(half[1] / pool.inner),
  ];

  return Array.from({ length: 15 }, (_, i): [outer: Plan, inner: Plan] => {
    const at = (from: number, radius: number): Plan => {
      const angle = turn + from + (i / 14) * (Math.PI * 2 - 2 * from);

      return [
        pool.at[0] + Math.cos(angle) * radius,
        pool.at[1] + Math.sin(angle) * radius,
      ];
    };

    return [at(a, pool.outer), at(b, pool.inner)];
  });
}

/** Rockwork set back under the coping: three courses of stones, no two alike. */
function rocks(s: Shore, rim: [outer: Plan, inner: Plan][]) {
  const any = chance(19);

  // Places about 0.3 m apart right round, and how far in each is.
  const feet = rim.flatMap(([outer, inner], i) => {
    const [next, within] = rim[(i + 1) % rim.length];
    const long = Math.hypot(next[0] - outer[0], next[1] - outer[1]);
    const parts = Math.max(1, Math.round(long / 0.3));

    return Array.from({ length: parts }, (_, k) => {
      const t = k / parts;

      return [between(outer, next, t), between(inner, within, t)] as const;
    });
  });

  const stones = feet.map(([outer, inner]) =>
    [0, 1, 2, 3].map((course): Vec => {
      const foot = ground(outer) - 0.15;
      const high = (course + (course % 3 ? (any() - 0.5) * 0.5 : 0)) / 3;

      return s.at(
        between(outer, inner, 0.06 + any() * 0.13),
        foot + (COPING - 0.09 - foot) * high
      );
    })
  );

  feet.forEach(([, inner], i) => {
    const next = (i + 1) % feet.length;

    for (let course = 0; course < 3; course++) {
      s.use((0x4c + Math.floor(any() * 0x26)) * 0x10101);
      s.b.quad(
        s.at(inner, COPING - 0.3),
        stones[i][course],
        stones[next][course],
        stones[next][course + 1],
        stones[i][course + 1]
      );
    }
  });
}

const estuary: Monument = {
  id: "greyStreet",
  name: "Grey Street's pool and seats",
  site: Shore.site(MIDDLE),
  gone: [
    {
      // Trees at the road's end, which the council's survey has as a building.
      outline: list<Plan>(
        [-300.6, 147.3],
        [-289, 142.2],
        [-289, 135.9],
        [-300.6, 135.9]
      ).map(([e, n]): [number, number] => [e - MIDDLE[0], MIDDLE[1] - n]),
      high: 11.2,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);

    const rim = [
      ...bend(UPPER, DOWN, [0.98, 0.4]),
      ...bend(LOWER, [-DOWN[0], -DOWN[1]], [0.98, 0.4]),
    ];

    rocks(s, rim);

    rim.forEach(([outer, inner], i) => {
      const [nextOuter, nextInner] = rim[(i + 1) % rim.length];
      const mid = s.at(between(inner, nextInner, 0.5), COPING - 1);
      s.use(0x6c6c6c);
      s.b.quad(
        mid,
        s.at(outer, COPING, -0.1),
        s.at(nextOuter, COPING, -0.1),
        s.at(nextOuter, COPING),
        s.at(outer, COPING)
      );
      s.b.quad(
        s.at(outer, COPING - 2),
        s.at(outer, COPING),
        s.at(nextOuter, COPING),
        s.at(nextInner, COPING),
        s.at(inner, COPING)
      );

      // The neon under the coping, and dark tiles down to the water.
      const out = s.at(between(outer, nextOuter, 0.5), COPING);

      for (const [low, high, tone, glow] of [
        [-0.09, -0.02, 0x8a8a8a, 0xffffff],
        [-0.7, -0.09, 0x3c3c3c, 0],
        [-0.02, 0, 0x6c6c6c, 0],
      ]) {
        s.use(tone, glow);
        s.b.quad(
          out,
          s.at(inner, COPING, low),
          s.at(nextInner, COPING, low),
          s.at(nextInner, COPING, high),
          s.at(inner, COPING, high)
        );
      }
    });

    for (const [pool, up] of [
      [UPPER, -0.13],
      [LOWER, -0.46],
    ] as const)
      s.use(WATER).b.polygon(
        s.at(pool.at, COPING - 2),
        round(s, pool.at, COPING, up, pool.inner + 0.02, 16)
      );

    // The water runs down the channel over low weirs, and falls in the end.
    const across = (p: Plan, k: number): Plan => [
      p[0] + DOWN[1] * k,
      p[1] - DOWN[0] * k,
    ];

    const along = (t: number): Plan => [
      UPPER.at[0] + DOWN[0] * t,
      UPPER.at[1] + DOWN[1] * t,
    ];

    const long = Math.hypot(
      LOWER.at[0] - UPPER.at[0],
      LOWER.at[1] - UPPER.at[1]
    );

    const falls = [0.75, 2.1, 3.4, 4.7, long - 0.72];
    falls.forEach((t, i) => {
      if (!i) return;
      const [a, b] = [along(falls[i - 1]), along(t)];
      const up = -0.14 - (i - 1) * 0.045;
      const end = i === falls.length - 1 ? -0.5 : up - 0.045;
      s.use(WATER);
      s.b.quad(
        s.at(a, COPING - 2),
        s.at(across(a, 0.4), COPING, up),
        s.at(across(a, -0.4), COPING, up),
        s.at(across(b, -0.4), COPING, up - 0.01),
        s.at(across(b, 0.4), COPING, up - 0.01)
      );
      s.use(0x7c7c7c);
      s.b.quad(
        s.at(a, COPING),
        s.at(across(b, 0.4), COPING, up - 0.01),
        s.at(across(b, -0.4), COPING, up - 0.01),
        s.at(across(b, -0.4), COPING, end),
        s.at(across(b, 0.4), COPING, end)
      );
    });

    for (const [p, back] of list<[Plan, number]>(
      [[-314, 140.4], 0],
      [[-312.3, 139.5], 1],
      [[-310.2, 138.5], -1],
      [[-310.4, 147.9], 1],
      [[-308.3, 146.9], 0],
      [[-305.4, 145.6], 1],
      [[-308.2, 136.3], -1],
      [[-305.8, 135.1], 0],
      [[-301.6, 133.3], -1],
      [[-297.9, 132.9], 0],
      [[-295.9, 131.9], 1]
    ))
      plinth(s, p, ground(p) + 0.05, DOWN, { back });

    bin(s, [-315.6, 138.5], ground([-315.6, 138.5]), DOWN, 0x565656);

    for (const p of list<Plan>(
      [-296.9, 142],
      [-296, 140.6],
      [-295.4, 139.2],
      [-295, 137.7],
      [-294.8, 136.2],
      [-294.3, 134.8],
      [-293.4, 133.5],
      [-292.8, 132]
    ))
      bollard(s, p, ground(p), { tall: 1.05, radius: 0.09, tone: 0x505050 });

    for (const p of list<Plan>(
      [-302.3, 143.3],
      [-299, 143],
      [-299.4, 140.3],
      [-296.9, 143.6]
    ))
      cafe(s, p, ground(p) + 0.04, 1.35);

    lamp(s, [-311.3, 141], ground([-311.3, 141]), DOWN, 6.5);
    lamp(s, [-300.5, 135.3], ground([-300.5, 135.3]), DOWN, 6.5);
    s.use(0x4a4a4a);
    s.twinLamp([-312.3, 147.6], ground([-312.3, 147.6]), DOWN, 5.2);

    return s.build();
  },
};

const SLABS: { at: Plan; way: Plan }[] = [
  { at: [-314, 147], way: [0.47, -0.88] },
  { at: [-314.6, 145], way: [0.4, 0.92] },
];

const invisibleCity: Monument = {
  id: "invisibleCity",
  name: "Invisible City",
  site: Shore.site([-314.3, 146]),
  create() {
    const s = new Shore([-314.3, 146]);
    const any = chance(2003);

    for (const { at: p, way } of SLABS) {
      const h = ground(p);
      const [x, y] = way;
      const [wide, deep, tall] = [1.35, 0.32, 2.6];
      s.use(0x3a3a3a);
      s.b.loft(
        [-0.1, 0.1].map((up) =>
          square(s, p, h, up, wide - 0.06, way, deep - 0.06)
        )
      );
      s.use(0x8e8e8e);
      s.b.loft([0.1, tall].map((up) => square(s, p, h, up, wide, way, deep)));
      s.use(0xa6a6a6);

      // Cells of two dots by three, on both faces and both ends.
      for (const [side, cells, span] of [
        [0, 6, wide],
        [2, 6, wide],
        [1, 1, deep],
        [3, 1, deep],
      ]) {
        const turn = side * (Math.PI / 2) - Math.PI / 2;
        const [c, d] = [Math.cos(turn), Math.sin(turn)];
        // Out of this face, and along it.
        const out: Plan = [x * c - y * d, y * c + x * d];
        const run: Plan = [-out[1], out[0]];
        const off = side % 2 ? wide / 2 : deep / 2;

        const dot = (u: number, up: number) => {
          const on = (r: number, angle: number, rise: number): Vec =>
            s.at(
              [
                p[0] +
                  out[0] * (off + rise) +
                  run[0] * (u + Math.cos(angle) * r),
                p[1] +
                  out[1] * (off + rise) +
                  run[1] * (u + Math.cos(angle) * r),
              ],
              h,
              up + Math.sin(angle) * r
            );

          const tip = on(0, 0, 0.032);
          const inside = on(0, 0, -0.1);

          for (let k = 0; k < 5; k++)
            s.b.triangle(
              inside,
              on(0.036, (k / 5) * Math.PI * 2, -0.002),
              on(0.036, ((k + 1) / 5) * Math.PI * 2, -0.002),
              tip
            );
        };

        for (let row = 0; row < 8; row++)
          for (let cell = 0; cell < cells; cell++) {
            const u = ((cell + 0.5) / cells - 0.5) * span;

            if (any() < 0.14) continue;

            for (const du of [-0.045, 0.045])
              for (const dv of [0, 1, 2])
                if (any() < 0.45) dot(u + du, 0.38 + row * 0.27 + dv * 0.085);
          }
      }
    }

    return s.build();
  },
};

export const greyStreet: Monument[] = [estuary, invisibleCity];

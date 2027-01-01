import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  box,
  groundOf,
  type Level,
  mark,
  rectangle,
  spots,
  table,
  tuft,
} from "./courtenayParts";

// Allen and Blair Streets: the bays painted down both sides, the planters and
// the picnic tables the residents' association looks after on each, and the
// fenced-in seats in two of Allen Street's bays.
//
// The bays and where everything stands are off the council's aerial photo of
// 2025. The planters are six-sided and of rusted steel in two heights, as in
// Inner-City Wellington's photos of the day they were filled, which counts 21
// of them between the two streets. Guessed: which are tall, what's growing,
// and the height of the fence round the seats. The brick footpaths are drawn
// with the streets; the brick in the gaps between the bays isn't, since the
// seal there is the street's own.

const WHITE = 0xa8a8a8;
const YELLOW = 0x909090;

/** How far over the seal the paint is, m. */
const PAINT = 0.045;

interface Row {
  /** Along the ends of the bays by the traffic, north to south. */
  from: Plan;
  to: Plan;
  /** From there to the other end of a bay. */
  deep: Plan;
  /** How far south each is of the last, m. */
  pitch: number;
  /** Where there are none, between two northings. */
  gaps: [north: number, south: number][];
  /** A line along the traffic's side, and one by the kerb. */
  edged?: boolean;
}

/** The lines between bays that stand across the street. */
function square(s: Shore, ground: Level, row: Row) {
  const { from, to, deep, pitch, gaps, edged } = row;
  const count = Math.round((from[1] - to[1]) / pitch);

  for (let i = 0; i <= count; i++) {
    const p = between(from, to, i / count);

    if (gaps.some(([a, b]) => p[1] < a && p[1] > b)) continue;
    const q: Plan = [p[0] + deep[0], p[1] + deep[1]];
    mark(s, [p, q], ground, PAINT, 0.1, WHITE);
  }

  if (!edged) return;
  mark(s, [from, to], ground, PAINT - 0.005, 0.14, 0x868686);

  mark(
    s,
    [from, to].map(([e, n]): Plan => [e + deep[0], n + deep[1]]),
    ground,
    PAINT - 0.005,
    0.14,
    0x868686
  );
}

/** Bays along the kerb: a line down their inside and a T between each. */
function parallel(s: Shore, ground: Level, kerb: [Plan, Plan], ends: Plan[]) {
  mark(s, kerb, ground, PAINT, 0.1, WHITE);
  const [[a, b], [c, d]] = kerb;

  for (const p of ends) {
    const k =
      ((p[0] - a) * (c - a) + (p[1] - b) * (d - b)) /
      ((c - a) ** 2 + (d - b) ** 2);

    mark(s, [p, between(kerb[0], kerb[1], k)], ground, PAINT, 0.1, WHITE);

    const along = (out: number) =>
      between(p, [p[0] + c - a, p[1] + d - b], out / Math.hypot(c - a, d - b));

    mark(s, [along(-0.5), along(0.5)], ground, PAINT, 0.1, WHITE);
  }
}

/** A yellow box nobody may park on, its corners in order, barred or crossed. */
function barred(s: Shore, ground: Level, corners: Plan[], crossed = false) {
  const [a, b, c, d] = corners;

  const at = (u: number, v: number) =>
    between(between(a, b, u), between(d, c, u), v);

  const tall = Math.hypot(d[0] - a[0], d[1] - a[1]);
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const slope = wide / tall;
  mark(s, [a, b, c, d, a], ground, PAINT, 0.1, YELLOW);

  const step = (crossed ? 1.25 : 0.95) / tall;

  for (let k = step / 2; k < 1 + slope; k += step)
    for (const flip of crossed ? [false, true] : [false]) {
      // From a place down one side, up across the box until it meets the far
      // side or the top.
      const [u0, u1] = [Math.max(0, (k - 1) / slope), Math.min(1, k / slope)];

      if (u1 - u0 < 0.05) continue;
      const side = (u: number) => (flip ? 1 - u : u);

      mark(
        s,
        [at(side(u0), k - u0 * slope), at(side(u1), k - u1 * slope)],
        ground,
        PAINT,
        0.1,
        YELLOW
      );
    }
}

/** The residents' planters round a picnic table. */
function planters(
  s: Shore,
  ground: Level,
  places: Plan[],
  [middle, way]: [Plan, Plan],
  seed: number
) {
  const any = chance(seed);

  for (const [i, p] of places.entries()) {
    const h = ground(p);
    const tall = i % 3 === 1 ? 0.85 : 0.5;
    const turn = any() * Math.PI;

    const ring = (r: number, up: number) =>
      Array.from({ length: 6 }, (_, k) => {
        const angle = turn + (k / 6) * Math.PI * 2;

        return s.at(
          [p[0] + Math.cos(angle) * r, p[1] + Math.sin(angle) * r],
          h,
          up
        );
      });

    s.use(0x525252).b.loft([ring(0.36, -0.1), ring(0.36, tall)]);
    s.use(0x3c3c3c).b.loft([ring(0.32, tall), ring(0.3, tall + 0.02)]);
    s.use([0x565656, 0x626262, 0x6e6e6e][Math.floor(any() * 3)]);
    tuft(s, s.at(p, h, tall), [0.55 + any() * 0.3, 0.35], 14, any);
  }

  table(s, middle, way, ground, { size: [1.9, 0.75], benches: true });
}

const allen = groundOf("allen");

/** South along Allen Street, and from its traffic in to either kerb. */
const DOWN: Plan = [-0.42, -0.907];
const WEST: Plan = [-3.8, 1.76];
const EAST: Plan = [3.45, -1.6];

const ALLEN_SITES: [Plan, Plan] = [
  [254, -794],
  [230, -844],
];

const allenNorth: Monument = {
  id: "allenStreetNorth",
  name: "Allen Street's bays and planters, north half",
  site: Shore.site(ALLEN_SITES[0]),
  create() {
    const s = new Shore(ALLEN_SITES[0]);

    square(s, allen, {
      from: [261.2, -769.6],
      to: [240.1, -814.65],
      deep: WEST,
      pitch: 2.65,
      gaps: [
        [-778, -780],
        [-798, -804.5],
      ],
      edged: true,
    });
    square(s, allen, {
      from: [266.1, -771.3],
      to: [246.2, -815.4],
      deep: EAST,
      pitch: 2.45,
      gaps: [[-801.8, -805]],
      edged: true,
    });
    barred(s, allen, [
      [254, -776.4],
      [257.4, -778],
      [256.2, -780.8],
      [252.7, -779.2],
    ]);
    barred(s, allen, [
      [242.7, -801.1],
      [246, -801.9],
      [244.6, -805],
      [241.2, -803.8],
    ]);

    planters(
      s,
      allen,
      spots(
        [244.5, -796.8],
        [245.2, -797.1],
        [245.9, -797.4],
        [246.6, -797.7],
        [247, -798.5],
        [246.6, -799.3],
        [246.2, -800.1],
        [245.6, -800.8],
        [244.7, -800.7],
        [243.9, -800.4],
        [243, -800.2]
      ),
      [[244.8, -798.8], DOWN],
      411
    );

    return s.build();
  },
};

/** The fence round the seats: in from the kerb, along, and back to it. */
const FENCE: Plan[] = [
  [219.6, -846.6],
  [223.6, -848.5],
  [221.9, -852.8],
  [217.6, -851],
];

const STOOLS: Plan[] = [
  [219.4, -848.4],
  [220.5, -848.8],
  [221.8, -849.2],
  [222, -850],
  [218.9, -849.7],
  [219.8, -850.2],
  [221.4, -850.9],
  [220.6, -851.1],
];

const allenSouth: Monument = {
  id: "allenStreetSouth",
  name: "Allen Street's bays and its fenced seats, south half",
  site: Shore.site(ALLEN_SITES[1]),
  create() {
    const s = new Shore(ALLEN_SITES[1]);

    square(s, allen, {
      from: [238.8, -817.3],
      to: [217.5, -863.6],
      deep: WEST,
      pitch: 2.65,
      gaps: [
        [-827, -830.5],
        [-839.5, -853],
      ],
      edged: true,
    });
    square(s, allen, {
      from: [245.1, -817.85],
      to: [223.3, -863.75],
      deep: EAST,
      pitch: 2.45,
      gaps: [[-842.5, -846]],
      edged: true,
    });

    for (const box_ of [
      [
        [231.2, -825],
        [234.8, -826.5],
        [232.4, -831],
        [229.2, -829.3],
      ],
      [
        [223.5, -842],
        [226.6, -843.5],
        [224.7, -847.8],
        [221.2, -846.2],
      ],
    ] satisfies Plan[][])
      barred(s, allen, box_);

    // A planted shelf runs along the inside of the fence.
    const level = Math.max(...FENCE.map(allen));
    const flat = () => level;

    FENCE.slice(1).forEach((q, i) => {
      const p = FENCE[i];
      const inward = between(p, q, 0.5);
      const centre: Plan = [220.7, -849.7];
      const k = 0.24 / Math.hypot(centre[0] - inward[0], centre[1] - inward[1]);

      const nearer = (r: Plan): Plan => [
        r[0] + (centre[0] - inward[0]) * k,
        r[1] + (centre[1] - inward[1]) * k,
      ];

      bench(s, nearer(nearer(p)), nearer(nearer(q)), flat, {
        back: false,
        tone: 0x6c6c6c,
      });
      s.use(0x3e3e3e).bar([p, q], [-0.04, 0.04], [flat, flat], [-0.2, 1.05]);
      s.use(0x5a5a5a).bar([p, q], [-0.1, 0.1], [flat, flat], [1.05, 1.1]);
    });

    for (const p of STOOLS) {
      s.b.sides = 8;
      s.use(0x8a8a8a).b.cylinder(
        s.at(p, level, 0.38),
        s.at(p, level, 0.46),
        0.2
      );
      s.use(0x444444).b.cylinder(s.at(p, level, 0), s.at(p, level, 0.38), 0.05);
    }

    for (const p of spots([220.2, -849.4], [221.3, -850.1])) {
      box(s, rectangle(p, DOWN, [0.6, 0.6]), flat, [0.68, 0.72], 0x7a7a7a);
      s.use(0x444444);
      s.b.cylinder(s.at(p, level, -0.1), s.at(p, level, 0.68), 0.05);
    }

    return s.build();
  },
};

const blair = groundOf("blair");

const BLAIR_SITES: [Plan, Plan] = [
  [317, -820],
  [295, -868],
];

const blairNorth: Monument = {
  id: "blairStreetNorth",
  name: "Blair Street's bays, north half",
  site: Shore.site(BLAIR_SITES[0]),
  create() {
    const s = new Shore(BLAIR_SITES[0]);

    square(s, blair, {
      from: [324.3, -800.5],
      to: [310.4, -831.9],
      deep: [-3.9, 1.72],
      pitch: 2.42,
      gaps: [],
    });
    square(s, blair, {
      from: [330.3, -803.1],
      to: [314, -839.4],
      deep: [3.7, -1.65],
      pitch: 2.42,
      gaps: [[-809, -812]],
    });
    barred(
      s,
      blair,
      [
        [306.4, -831.2],
        [310.2, -832.3],
        [308.2, -836.7],
        [304.5, -835],
      ],
      true
    );
    barred(
      s,
      blair,
      [
        [303.5, -838],
        [306.8, -839.5],
        [305.8, -841.7],
        [302.5, -840.2],
      ],
      true
    );
    barred(
      s,
      blair,
      [
        [327.9, -808.6],
        [332, -810.3],
        [330.5, -813.1],
        [326.6, -811.4],
      ],
      true
    );

    return s.build();
  },
};

const blairSouth: Monument = {
  id: "blairStreetSouth",
  name: "Blair Street's bays and planters, south half",
  site: Shore.site(BLAIR_SITES[1]),
  create() {
    const s = new Shore(BLAIR_SITES[1]);

    parallel(
      s,
      blair,
      [
        [303.7, -840.6],
        [294.1, -862.2],
      ],
      spots(
        [306, -841.7],
        [303.5, -847.2],
        [301.2, -852.7],
        [298.7, -858.1],
        [296.4, -863.3]
      )
    );
    parallel(
      s,
      blair,
      [
        [291.5, -867.6],
        [282.3, -888.6],
      ],
      spots(
        [293.8, -868.7],
        [291.4, -874.2],
        [289.1, -879.7],
        [286.6, -885.2],
        [284.6, -889.7]
      )
    );
    parallel(
      s,
      blair,
      [
        [311.4, -848.8],
        [304.6, -866.9],
      ],
      spots([309.2, -850.2], [306.8, -855.4], [304.5, -860.4], [302.2, -865.8])
    );
    parallel(
      s,
      blair,
      [
        [302.2, -872.2],
        [292.9, -893.2],
      ],
      spots(
        [299.6, -871.3],
        [297.2, -876.9],
        [294.7, -882.5],
        [292.3, -887.9],
        [290.3, -892.2]
      )
    );

    planters(
      s,
      blair,
      spots(
        [303.6, -867.2],
        [302.9, -866.9],
        [302.2, -866.9],
        [301.6, -867.6],
        [301.3, -868.4],
        [301, -869.1],
        [300.8, -869.9],
        [301, -870.7],
        [303.4, -871],
        [304, -870.9]
      ),
      [[302.8, -869.1], DOWN],
      412
    );

    return s.build();
  },
};

export const allenBlair: Monument[] = [
  allenNorth,
  allenSouth,
  blairNorth,
  blairSouth,
];

import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { tussocks } from "../squares/courtenayParts";
import { TERRACES } from "../waterfront/kumutoto";
import { Spot } from "./forms";
import { between, chance, PALE, Shore, TIMBER, UNDER } from "./shore";
import type { Monument } from "./types";

// Where Kumutoto Stream comes out, at North Kumutoto: timber terraces down to
// the water, the platforms to sit on round them, and the kina in front of the
// deck's wall, big green shells with knobs all over.
//
// Plans off the council's aerial photo of 2025 and heights off its lidar. The
// rest is from Isthmus's photos. The kina stand on the bed, so how far down
// they go is a guess, and so are their knobs, which are fewer than in life.

const MIDDLE: Plan = [-16, 322];

/** The paving at the top, and the walk by the water. */
const TOP = 2.05;
const WALK = 1.54;

/** The terraces' own heights, west to east. */
const TREADS = [2.03, 1.88, 1.73, 1.6];

const SHADE = 0x404040;
const CONCRETE = 0x9a9a9a;
const SHELL = 0x6e6e6e;

/** Boards of a few greys along a terrace, which steps down at its east end. */
function terraces(s: Shore) {
  const any = chance(7);

  TREADS.forEach((h, i) => {
    const [[a, d], [c, f]] = [TERRACES[i], TERRACES[i + 1]];
    s.deck([a, c, f, d], h - 0.02, { foot: 1, side: SHADE }, SHADE);
    const count = 13;

    for (let k = 0; k < count; k++) {
      const [t, u] = [k / count, (k + 0.93) / count];
      s.deck(
        [
          between(a, c, t),
          between(a, c, u),
          between(d, f, u),
          between(d, f, t),
        ],
        h,
        {},
        (0x7c + Math.floor(any() * 4) * 4) * 0x10101
      );
    }

    // The pale edge that it steps down from.
    s.use(0xa8a8a8).bar([c, f], [-0.06, 0.04], [1.2, h], [0, 0.015]);
  });
}

/** Concrete round them: a long wall to the north, and seats to the south. */
function walls(s: Shore) {
  s.use(CONCRETE);
  s.bar(
    [
      [-28.5, 323.85],
      [-21, 324.35],
      [-12.9, 325.1],
    ],
    [-0.5, 0.35],
    [1.2, 2.13]
  );
  s.use(PALE).bar(
    [
      [-30.1, 319.5],
      [-25.7, 317.5],
    ],
    [-0.05, 0.5],
    [1.4, 2.08]
  );
  s.use(0x8e8e8e).bar(
    [
      [-23.3, 318.2],
      [-18, 315.9],
    ],
    [-0.1, 0.72],
    [1.2, 2.1]
  );

  // The slatted bench behind that.
  const [from, to]: [Plan, Plan] = [
    [-25.9, 316.9],
    [-20.4, 314.5],
  ];

  const slats = 34;
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(x, y);
  s.use(SHADE).bar([from, to], [-0.38, 0.38], [TOP, TOP], [-0.2, 0.3]);

  for (let i = 0; i < slats; i++) {
    const p = between(from, to, (i + 0.5) / slats);

    const [q, r] = [-0.52, 0.52].map((k): Plan => [
      p[0] - (y / long) * k,
      p[1] + (x / long) * k,
    ]);

    s.use(i % 3 ? TIMBER : 0x868686);
    s.beam(s.at(q, TOP, 0.37), s.at(r, TOP, 0.37), 0.145, 0.15);
  }

  // The walk, and the wall it drops to the water from.
  s.deck(
    [
      [-14.7, 323.2],
      [-14.3, 324.6],
      [-12.9, 325.1],
      [-10.4, 325.1],
      [-14.2, 315.7],
      [-17.9, 315.9],
    ],
    WALK,
    { foot: UNDER, side: 0x6c6c6c },
    0x808080
  );
  s.use(0x6a6a6a);

  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    const [p, q] = [
      between([-14.6, 323.3], [-17.7, 316], t),
      between([-10.5, 325], [-14.3, 315.8], t),
    ];

    s.beam(s.at(p, WALK, 0.002), s.at(q, WALK, 0.002), 0.03, 0.01);
  }

  s.steps(
    [
      [-18.2, 314.8],
      [-15.5, 313.6],
    ],
    [
      [-18.65, 313.75],
      [-15.95, 312.55],
    ],
    [WALK, TOP],
    3,
    { foot: 0.8, nose: 0xc4c4c4 },
    0x8a8a8a
  );
}

/** A platform of thick boards, with a block of concrete on part of it. */
function platform(s: Shore, ring: Plan[], on: readonly [number, number]) {
  const [a, b, c, d] = ring;
  s.deck(ring, TOP, { foot: TOP - 0.2, up: 0.34, side: 0x5c5c5c }, SHADE);
  const count = 15;

  for (let i = 0; i < count; i++) {
    const [t, u] = [i / count, (i + 0.94) / count];
    s.deck(
      [between(a, d, t), between(b, c, t), between(b, c, u), between(a, d, u)],
      TOP,
      { up: 0.36 },
      i % 3 ? TIMBER : 0x868686
    );
  }

  const [t, u] = on;

  const inside = (k: number, by: number) =>
    between(between(a, d, k), between(b, c, k), by);

  s.deck(
    [inside(t, 0.08), inside(t, 0.8), inside(u, 0.8), inside(u, 0.08)],
    TOP,
    { foot: TOP, up: 0.68, side: 0x868686 },
    0x929292
  );
}

/**
 * One kina, `long` m across and `tall` high: a bun that's stood on its edge, with
 * a hole in the middle of its side.
 */
function kina(
  s: Shore,
  p: Plan,
  top: number,
  [long, tall, thick]: readonly [number, number, number],
  turn: number,
  seed: number
) {
  const any = chance(seed);
  const shape = new Spot(s.b, { at: s.at(p, top, -tall / 2), facing: turn });
  const around = 14;

  // From the middle of its front round its rim to the middle of its back.
  const rings = [
    [0.1, 0.5],
    [0.4, 0.475],
    [0.68, 0.4],
    [0.89, 0.25],
    [1, 0],
    [0.89, -0.25],
    [0.68, -0.4],
    [0.4, -0.475],
  ];

  const point = (r: number, z: number, angle: number): Vec => [
    (Math.cos(angle) * r * long) / 2,
    (Math.sin(angle) * r * tall) / 2 - 0.12 * z,
    z * thick,
  ];

  const ringAt = ([r, z]: number[]) =>
    Array.from({ length: around }, (_, i) =>
      point(r, z, ((i + 0.5) / around) * Math.PI * 2)
    );

  shape.use(SHELL).loft(rings.map(ringAt));
  shape.use(0x3c3c3c).loft([ringAt([0.1, 0.49]), ringAt([0.085, 0.51])]);

  for (const [k, [r, z]] of rings.slice(1, -1).entries()) {
    const count = Math.round(r * 22);

    for (let i = 0; i < count; i++) {
      const angle = ((i + (k % 2) / 2 + 0.3 * any()) / count) * Math.PI * 2;

      // Under water, or as good as.
      if (Math.sin(angle) < -0.55) continue;
      const [next, before] = [rings[k + 2], rings[k]];
      const t = (any() - 0.5) * 0.6;
      const to = t > 0 ? next : before;

      const [a, b] = [
        r + (to[0] - r) * Math.abs(t),
        z + (to[1] - z) * Math.abs(t),
      ];

      // Out from the shell there, near enough.
      const foot = point(a * 0.985, b * 0.985, angle);

      const tip = point(
        a + 0.04,
        b + 0.07 * Math.sign(b || 1) * (1 - a),
        angle
      );

      const wide = 0.06;
      const side: Vec = [-Math.sin(angle) * wide, Math.cos(angle) * wide, 0];

      const across: Vec = [
        Math.cos(angle) * wide * (1 - a),
        Math.sin(angle) * wide * (1 - a),
        wide * a,
      ];

      const corners = [0, 1, 2].map((j): Vec => {
        const [c, d] = [
          Math.cos((j * Math.PI * 2) / 3),
          Math.sin((j * Math.PI * 2) / 3),
        ];

        return shape.at([
          foot[0] + side[0] * c + across[0] * d,
          foot[1] + side[1] * c + across[1] * d,
          foot[2] + side[2] * c + across[2] * d,
        ]);
      });

      s.use(0x868686);

      for (let j = 0; j < 3; j++)
        s.b.triangle(
          shape.at(foot),
          corners[j],
          corners[(j + 1) % 3],
          shape.at(tip)
        );
    }
  }
}

const stream: Monument = {
  id: "kumutotoStream",
  name: "Kumutoto Stream's terraces",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    terraces(s);
    walls(s);

    platform(
      s,
      [
        [-26.2, 329.1],
        [-24, 328.1],
        [-21.9, 332.7],
        [-24.1, 333.7],
      ],
      [0.42, 0.9]
    );
    platform(
      s,
      [
        [-35.3, 309.2],
        [-33.1, 308.2],
        [-31, 312.7],
        [-33.2, 313.7],
      ],
      [0.42, 0.9]
    );
    platform(
      s,
      [
        [-26.4, 307.9],
        [-24.3, 307],
        [-22.3, 311.4],
        [-24.4, 312.3],
      ],
      [0.1, 0.55]
    );

    // The paving by the steps, which the survey has a dip in, and the plane
    // tree's bed in it.
    const paving: Plan[] = [
      [-20.4, 324.8],
      [-14.4, 325.4],
      [-14.2, 332.9],
      [-20.4, 334.2],
    ];

    s.deck(paving, 2.06, { foot: 1.4 }, 0x7c7c7c);

    const bed: Plan[] = [
      [-19.3, 327.3],
      [-15, 325.9],
      [-14.7, 329.6],
      [-16.4, 331.3],
      [-19.2, 330.4],
    ];

    s.deck(bed, 2.06, { up: 0.03 }, 0x464646);
    tussocks(s, bed, () => 2.06, { gap: 0.72, tall: 0.95, seed: 11 });

    // Two blocks of concrete by the walk.
    const places: Plan[] = [
      [-15.3, 325],
      [-13.3, 325.6],
    ];

    for (const p of places) s.use(0xa6a6a6).post(p, 2, 0.55, 0.8, [1, 0.2]);

    return s.build();
  },
};

const shells: Monument = {
  id: "kumutotoKina",
  name: "the kina at Kumutoto",
  site: Shore.site([-4, 324.5]),
  create() {
    const s = new Shore([-4, 324.5]);

    for (const [i, [e, n, top, long, tall, turn]] of [
      [-8.7, 324.35, 2.25, 2.5, 2.8, 186],
      [-5.9, 324.55, 2.72, 2.8, 3.2, 172],
      [-2.9, 324.85, 2.32, 2.8, 3, 182],
      [-0.1, 325, 2.15, 2.5, 2.8, 190],
      [2.5, 325.5, 1.9, 2.3, 2.6, 176],
      [-7.5, 323.3, 1.35, 1.7, 2.1, 178],
      [-5.45, 323.3, 1.55, 1.85, 2.3, 196],
      [-3.6, 323.6, 1.3, 1.7, 2.1, 170],
      [-1, 323.85, 1.3, 1.6, 2.1, 186],
    ].entries())
      kina(s, [e, n], top, [long, tall, i < 5 ? 1.15 : 0.95], turn, 30 + i);

    return s.build();
  },
};

export const kumutotoStream: readonly Monument[] = [stream, shells];

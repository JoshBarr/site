import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// What there's one of in the Botanic Garden. Where each is and how big across
// is off the council's aerial photo of 2025.
//
// The climbing tower in the play area has three tube slides: one straight round
// to the ground on its west, one that goes right round on its north and another
// on its east. The council says it's 6 m high. How high each slide starts, and
// the laths round the tower, are off its own drawing of the design, and so are
// guesses at what was built.
//
// The gates on Glenmore Street and the Duck Pond's pavilion are off photos on
// Wikimedia Commons, scaled by their widths in the aerial one. No near photo of
// the fountain in the flower garden turned up: its middle's a plain bowl.

const POLE = 0x8e8e8e;
const LATH = 0xa0a0a0;
const ROOF = 0x6e6e6e;
const INSIDE = 0x2a2a2a;

type Spot = [east: number, north: number, up: number];

const TOWER: Plan = [-1171.2, 268.05];
const GROUND = 84.72;

/** How far the tower's turned from east, anticlockwise. */
const TURN = (-13 * Math.PI) / 180;
const [HALF, HIGH, DECK] = [1.25, 5.6, 3.7];

const corner = (x: number, y: number): Plan => [
  TOWER[0] + x * Math.cos(TURN) - y * Math.sin(TURN),
  TOWER[1] + x * Math.sin(TURN) + y * Math.cos(TURN),
];

const square = (half: number): Plan[] => [
  corner(-half, -half),
  corner(half, -half),
  corner(half, half),
  corner(-half, half),
];

/** Each down the middle of its tube, `up` from the ground under the tower. */
const SLIDES: [tone: number, path: Spot[]][] = [
  [
    0x6a6a6a,
    [
      [-1172.2, 268.3, 2.5],
      [-1173.4, 268.5, 2.3],
      [-1174.5, 268.6, 1.95],
      [-1175.15, 269.3, 1.5],
      [-1175.25, 270.2, 1],
      [-1175, 271, 0.65],
      [-1174.95, 271.5, 0.55],
    ],
  ],
  [
    0xb0b0b0,
    [
      [-1171.1, 268.9, 4.25],
      [-1170.8, 270, 4.05],
      [-1170.55, 271.2, 3.7],
      [-1171.1, 272.1, 3.35],
      [-1172, 272.2, 3],
      [-1172.6, 271.6, 2.65],
      [-1172.45, 270.7, 2.3],
      [-1171.6, 270.2, 1.95],
      [-1170.6, 270.2, 1.5],
      [-1169.5, 270.7, 0.95],
      [-1168.4, 271.2, 0.35],
      [-1167.4, 271.3, 0.1],
    ],
  ],
  [
    0x868686,
    [
      [-1170.3, 267.2, 4.25],
      [-1169.2, 266.95, 4.05],
      [-1168, 266.85, 3.75],
      [-1167, 267.3, 3.4],
      [-1166.8, 268.2, 3.05],
      [-1167.5, 268.8, 2.7],
      [-1168.5, 268.7, 2.35],
      [-1169, 267.9, 2],
      [-1168.6, 267, 1.6],
      [-1167.5, 266.45, 1.15],
      [-1166.2, 266.4, 0.65],
      [-1165.2, 267, 0.3],
      [-1164.9, 268, 0.15],
    ],
  ],
];

const RADIUS = 0.4;
const SIDES = 10;

/** Rings round a line, each square to the way it goes there and level. */
function rings(path: Vec[], radius: number): Vec[][] {
  return path.map(([x, y, z], i) => {
    const a = path[Math.max(i - 1, 0)];
    const b = path[Math.min(i + 1, path.length - 1)];
    const way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(way[0], way[2]);
    const long = Math.hypot(flat, way[1]);
    const side = [-way[2] / flat, 0, way[0] / flat];

    const up = [
      (-way[1] * way[0]) / flat / long,
      flat / long,
      (-way[1] * way[2]) / flat / long,
    ];

    return Array.from({ length: SIDES }, (_, k): Vec => {
      const turn = (k * 2 * Math.PI) / SIDES;
      const [c, s] = [Math.cos(turn) * radius, Math.sin(turn) * radius];

      return [
        x + side[0] * c + up[0] * s,
        y + side[1] * c + up[1] * s,
        z + side[2] * c + up[2] * s,
      ];
    });
  });
}

const tower: Monument = {
  id: "kelburnPlayTower",
  name: "the slides' tower in the Botanic Garden's play area",
  site: Shore.site(TOWER),
  create() {
    const s = new Shore(TOWER);
    const at = (p: Plan, up: number) => s.at(p, GROUND, up);

    s.use(POLE);

    for (const p of square(HALF)) s.beam(at(p, -0.3), at(p, HIGH), 0.16);

    const walls = square(HALF);

    walls.forEach((a, i) => {
      const b = walls[(i + 1) % 4];

      const along = (t: number): Plan => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
      ];

      // Close laths, and it's open at the bottom.
      s.use(LATH);

      for (let k = 1; k < 9; k++)
        s.beam(
          at(along(k / 9), 0.9),
          at(along(k / 9), HIGH - 0.35),
          0.13,
          0.05
        );
      s.use(POLE);

      for (const up of [0.9, 2.1, DECK, HIGH - 0.35])
        s.beam(at(a, up), at(b, up), 0.07, 0.12);
    });

    // What's behind the laths is dark.
    s.use(INSIDE);
    s.b.loft([0.95, HIGH - 0.3].map((up) => square(1.1).map((p) => at(p, up))));

    s.use(ROOF);
    s.b.loft(
      [0, 0.09].map((thick) =>
        square(1.5).map((p, i) => at(p, HIGH + (i < 2 ? 0 : 0.4) + thick))
      )
    );

    for (const [tone, path] of SLIDES) {
      const line = path.map(([e, n, up]) => at([e, n], up));
      s.use(tone);
      s.b.loft(rings(line, RADIUS), { caps: false });
      const [last, end] = line.slice(-2);
      const back = [0, 1, 2].map((k) => end[k] + (last[k] - end[k]) * 0.06);
      s.use(INSIDE);
      s.b.polygon(last, rings([last, [back[0], back[1], back[2]]], RADIUS)[1]);

      // Posts under it where it's high.
      s.use(POLE);

      for (const [e, n, up] of path.slice(2, -2).filter((_, i) => i % 3 === 0))
        s.beam(at([e, n], -0.6), at([e, n], up - RADIUS), 0.1);
    }

    return s.build();
  },
};

const BRICK = 0x6a6a6a;
const STONE = 0xbababa;
const IRON = 0x262626;

/** The two big piers of the gates, and the small one past each. */
const GATES: [big: Plan, small: Plan, ground: number][] = [
  [[-1038.75, 558.35], [-1041.05, 559.75], 53.72],
  [[-1033.75, 555.45], [-1031.45, 554.05], 54.05],
];

const GATEWAY: Plan = [-1036.25, 556.9];

/** From the gateway to the middle of the forecourt, on the garden's side. */
const INTO: Plan = [-3.45, -5.6];

const gates: Monument = {
  id: "kelburnGardenGates",
  name: "the Botanic Garden's gates on Glenmore Street",
  site: Shore.site(GATEWAY),
  create() {
    const s = new Shore(GATEWAY);

    for (const [big, small, ground] of GATES) {
      const along: Plan = [small[0] - big[0], small[1] - big[1]];
      const long = Math.hypot(...along);

      const spot = (t: number): Plan => [
        big[0] + (along[0] * t) / long,
        big[1] + (along[1] * t) / long,
      ];

      const pier = (at: Plan, wide: number, high: number) => {
        s.use(STONE).post(at, ground - 0.3, 0.62, wide + 0.14, along);
        s.use(BRICK).post(at, ground, high, wide, along);

        for (const [up, deep, out] of [
          [high, 0.1, 0.2],
          [high + 0.1, 0.22, 0.08],
        ]) {
          const half = (wide + out) / 2;
          const way = [along[0] / long, along[1] / long];

          const ring = [
            [-half, -half],
            [half, -half],
            [half, half],
            [-half, half],
          ].map(([a, b]): Plan => [
            at[0] + way[0] * a - way[1] * b,
            at[1] + way[1] * a + way[0] * b,
          ]);

          s.use(STONE).b.loft(
            [up, up + deep].map((y) => ring.map((p) => s.at(p, ground, y)))
          );
        }
      };

      pier(big, 0.86, 3.35);
      pier(small, 0.66, 2.95);

      // The way through for people on foot has a round arch over it.
      const [from, to] = [0.43, long - 0.33];
      const middle = (from + to) / 2;
      const half = (to - from) / 2;
      const springs = 1.75;
      s.use(BRICK);

      const arch = Array.from({ length: 9 }, (_, i) => {
        const turn = (i * Math.PI) / 8;

        return [
          middle - Math.cos(turn) * half,
          springs + Math.sin(turn) * half,
        ] as const;
      });

      arch.slice(1).forEach(([t, up], i) => {
        const [last, low] = arch[i];

        const side = (across: number): Vec[] =>
          [
            [last, low],
            [t, up],
            [t, 2.85],
            [last, 2.85],
          ].map(([a, y]) => {
            const [e, n] = spot(a);
            const [x, z] = [-along[1] / long, along[0] / long];

            return s.at([e + x * across, n + z * across], ground, y);
          });

        s.b.loft([side(-0.2), side(0.2)]);
      });
      s.use(STONE).beam(
        s.at(spot(from), ground, 2.92),
        s.at(spot(to), ground, 2.92),
        0.52,
        0.14
      );

      // A lantern on the big one.
      s.use(IRON).post(big, ground, 3.95, 0.16, along);
      s.b.loft(
        [
          [3.9, 0.13],
          [4.35, 0.2],
          [4.42, 0.24],
          [4.62, 0.03],
        ].map(([up, r]) =>
          Array.from({ length: 6 }, (_, i): Vec => {
            const turn = (i * Math.PI) / 3;

            return s.at(
              [big[0] + Math.cos(turn) * r, big[1] + Math.sin(turn) * r],
              ground,
              up
            );
          })
        )
      );

      // Its half of the iron gates stands open, back into the garden.
      const back: Plan = [along[1] / long, -along[0] / long];
      const [e, n] = spot(-0.5);
      const sign = back[0] * INTO[0] + back[1] * INTO[1] > 0 ? 1 : -1;

      const leaf = (out: number): Plan => [
        e + back[0] * sign * out,
        n + back[1] * sign * out,
      ];

      for (const up of [0.15, 1, 1.75])
        s.beam(s.at(leaf(0), ground, up), s.at(leaf(2.3), ground, up), 0.04);

      for (let out = 0; out < 2.35; out += 0.155)
        s.beam(
          s.at(leaf(out), ground, 0.1),
          s.at(leaf(out), ground, 1.9 + Math.sin((out / 2.3) * Math.PI) * 0.25),
          0.025
        );
    }

    return s.build();
  },
};

const PAVILION: Plan = [-1169.5, 411.75];
const PAVILION_GROUND = 57;

const pavilion: Monument = {
  id: "kelburnDuckPondPavilion",
  name: "the pavilion by the Duck Pond",
  site: Shore.site(PAVILION),
  create() {
    const s = new Shore(PAVILION);

    const ring = (radius: number, up: number): Vec[] =>
      Array.from({ length: 8 }, (_, i) => {
        const turn = ((i + 0.5) * Math.PI) / 4;

        return s.at(
          [
            PAVILION[0] + Math.cos(turn) * radius,
            PAVILION[1] + Math.sin(turn) * radius,
          ],
          PAVILION_GROUND,
          up
        );
      });

    s.use(0x8a8a8a).b.loft([ring(1.75, -0.9), ring(1.75, 0.1)]);

    const [feet, heads] = [ring(1.55, 0.1), ring(1.55, 2.6)];
    s.use(0xd0d0d0);
    feet.forEach((p, i) => {
      const j = (i + 1) % 8;
      s.beam(p, heads[i], 0.12);
      s.beam(heads[i], heads[j], 0.06, 0.24);
    });
    s.use(0x4a4a4a);

    for (const up of [0.25, 1.05]) {
      const rail = ring(1.55, up);
      // It's open towards the terrace.
      rail.forEach((p, i) => i !== 3 && s.beam(p, rail[(i + 1) % 8], 0.04));
    }

    const [low, high] = [ring(1.52, 0.25), ring(1.52, 1.05)];
    low.forEach((p, i) => {
      if (i === 3) return;
      const j = (i + 1) % 8;

      for (let k = 1; k < 8; k++) {
        const part = (a: Vec, b: Vec): Vec => [
          a[0] + ((b[0] - a[0]) * k) / 8,
          a[1],
          a[2] + ((b[2] - a[2]) * k) / 8,
        ];

        s.beam(part(p, low[j]), part(high[i], high[j]), 0.025);
      }
    });

    // A steep roof with flared eaves, and a spike on it.
    s.use(0x565656).b.loft([
      ring(2.05, 2.5),
      ring(2.05, 2.62),
      ring(1.5, 3.15),
      ring(0.85, 4.7),
      ring(0.09, 6.6),
    ]);
    s.use(0x9a9a9a).b.loft([ring(0.06, 6.5), ring(0.02, 7.5)]);

    return s.build();
  },
};

const FOUNTAIN: Plan = [-1114.3, 502.9];
const FOUNTAIN_GROUND = 56.58;

const fountain: Monument = {
  id: "kelburnFlowerGardenFountain",
  name: "the fountain in the Botanic Garden's flower garden",
  site: Shore.site(FOUNTAIN),
  create() {
    const s = new Shore(FOUNTAIN);

    const ring = (radius: number, up: number, sides = 24): Vec[] =>
      Array.from({ length: sides }, (_, i) => {
        const turn = (i * 2 * Math.PI) / sides;

        return s.at(
          [
            FOUNTAIN[0] + Math.cos(turn) * radius,
            FOUNTAIN[1] + Math.sin(turn) * radius,
          ],
          FOUNTAIN_GROUND,
          up
        );
      });

    s.use(0xb2b2b2);
    s.b.loft(
      [ring(2.12, -0.3), ring(2.12, 0.42), ring(1.76, 0.42), ring(1.76, 0.05)],
      { caps: false }
    );
    s.use(0x3a3a3a).b.loft([ring(1.78, 0), ring(1.78, 0.27)]);
    s.use(0xc0c0c0).b.loft([
      ring(0.34, 0.2, 12),
      ring(0.2, 0.45, 12),
      ring(0.14, 0.95, 12),
      ring(0.42, 1.2, 12),
      ring(0.46, 1.28, 12),
      ring(0.2, 1.3, 12),
      ring(0.1, 1.55, 12),
    ]);

    return s.build();
  },
};

export const kelburnModels: Monument[] = [tower, gates, pavilion, fountain];

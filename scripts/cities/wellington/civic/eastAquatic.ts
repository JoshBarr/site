import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import {
  CONCRETE,
  CREAM,
  DARK,
  front,
  lamp,
  lightsAt,
  railing,
  roof,
  WHITE,
} from "./eastParts";
import type { Span } from "./elevation";
import { sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Aqua Dome at Wellington East Girls' College: the school's pool of 1959,
// since roofed with a white skin stretched over steel arches, and the low
// changing rooms along its west side.
//
// The skin's curve, the arches it hangs between and the changing rooms' roofs
// are from the council's lidar and the 2025 aerial photo; its small windows
// are from the council's oblique photos of 2022, and the arches' feet from the
// trust's photos of the inside.
//
// Guessed: the changing rooms' windows and doors.

const { at, side, block, deck, outline } = axes(337.3);

const FOOT = -1;

/** The skin's middle, how far it reaches to each side, and its top. */
const MIDDLE = 0.4;
const REACH = 9.45;
const TOP = 7.14;
/** How square its shoulders are: 1 would be half an ellipse. */

const SHOULDER = 0.72;
const STEPS = 20;

/** Round the skin from west to east, as [out along the pool's width, up]. */
const CURVE = Array.from({ length: STEPS + 1 }, (_, i): Span => {
  const angle = (Math.PI * (i + 0.6)) / (STEPS + 1.2);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];

  return [
    MIDDLE - Math.sign(cos) * Math.abs(cos) ** SHOULDER * REACH,
    sin ** SHOULDER * TOP,
  ];
});

/** Its sides come straight down to the low wall all round. */
const ARCH: readonly Span[] = [
  [MIDDLE - REACH, 0.6],
  ...CURVE,
  [MIDDLE + REACH, 0.6],
];

/** Where the arches are, north to south, and how far the skin sags between. */
const ARCHES = [14.9, 8.6, 2.6, -3.4, -9.4, -15.3, -20.9];
const SAG = 0.24;

const SKIN = 0xc8c8c8;
const RIB = 0xb8b8b8;

/** The arch at `u`, drawn in by `sag` m towards the middle of the pool. */
const ring = (u: number, sag: number) =>
  ARCH.map(([v, y]): Vec => {
    const [dv, dy] = [v - MIDDLE, y - 1.5];
    const k = 1 - sag / Math.hypot(dv, dy);

    return at(u, MIDDLE + dv * k, 1.5 + dy * k);
  });

function dome(b: ModelBuilder) {
  const [north, south] = [ARCHES[0], ARCHES[ARCHES.length - 1]];

  b.use(SKIN);

  for (let i = 1; i < ARCHES.length; i++) {
    const [p, q] = [ARCHES[i - 1], ARCHES[i]];

    b.loft(
      [0, 0.18, 0.5, 0.82, 1].map((t) =>
        ring(p + (q - p) * t, SAG * 4 * t * (1 - t))
      ),
      { caps: false, ring: false }
    );
  }

  // The arches show through the skin as paler lines, just proud of it.
  b.use(RIB);

  for (const u of ARCHES)
    b.loft([ring(u - 0.07, -0.02), ring(u + 0.07, -0.02)], {
      caps: false,
      ring: false,
    });

  // Its ends are the same skin, in sheets, with a window or two let in.
  const [west, east] = [MIDDLE - REACH, MIDDLE + REACH];

  for (const [u, from, to] of [
    [north, east, west],
    [south, west, east],
  ]) {
    const end = side(b, [u, from], [u, to]);
    const flip = from > to;
    b.use(SKIN);
    sheet(
      end,
      ARCH.map(([v, y]): Span => [flip ? east - v : v - west, y]),
      0
    );
    b.use(RIB);

    for (const [v, high] of [
      [-6, 6],
      [-2, 6.9],
      [2, 7],
      [6, 6.2],
    ]) {
      const m = flip ? east - v : v - west;
      end.block([m - 0.05, m + 0.05], [0.6, high], 0.03, 0, "upright");
    }

    b.use(0x505050);

    for (const v of flip ? [3.4] : [-1.3, 4.4]) {
      const m = flip ? east - v : v - west;
      end.block([m - 0.5, m + 0.5], [3.7, 4.65], 0.05);
    }

    if (flip) continue;

    b.use(0x6a6a6a);
    end.block([6.8, 8.6], [FOOT, 2.2], 0.06);
    lamp(end, [7.7, 2.45], 0.1);
  }

  // The low wall it's fixed to all round.
  b.use(CONCRETE);

  for (const [u, v] of [
    [
      [south - 0.15, north + 0.15],
      [-9.2, -8.9],
    ],
    [
      [south - 0.15, north + 0.15],
      [9.65, 9.95],
    ],
    [
      [south - 0.15, south + 0.1],
      [-9.2, 9.95],
    ],
    [
      [north - 0.1, north + 0.15],
      [-9.2, 9.95],
    ],
  ] satisfies [Span, Span][])
    block(b, u, v, [FOOT, 0.68]);

  // Where the bank's cut back there's a wall, a rail and a long bench.
  b.use(0x7a7a7a);
  block(b, [-20.5, 14.2], [11.7, 11.95], [-0.6, 2.15]);
  b.use(0x9a9a9a);
  block(b, [-7.5, 2.8], [11.1, 11.6], [0.9, 1.35]);
  railing(b, [at(-20.5, 11.85, 2.1), at(14.2, 11.85, 2.1)], { every: 3 });
}

const ROOFS = { paint: 0x707070, seam: 0x787878, edge: 0x9a9a9a, every: 1.6 };

/** Changing rooms, whose roofs have a ridge each way. */
function rooms(b: ModelBuilder, glass: PaneBuilder) {
  const eave = 3.05;

  const wall = (
    from: Span,
    to: Span,
    windows: readonly number[] = [],
    doors: readonly number[] = []
  ) => {
    const face = side(b, from, to);

    front(face, glass, [0, face.length], [FOOT, eave], CREAM, [
      ...lightsAt(windows, 1.5, [1.7, 2.45], { across: 3, up: 1 }),
      ...lightsAt(doors, 1, [FOOT, 2.1], { across: 1, up: 1, tone: 0x5a5a5a }),
    ]);

    for (const u of doors) lamp(face, [u + 0.5, 2.4]);
  };

  // Round it from the pool's corner: out, along the drive, and back.
  wall([20.1, -12.8], [20.1, -17.7], [1.6]);
  wall([20.1, -17.7], [14.7, -17.7], [], [3.4]);
  wall([14.7, -17.7], [14.7, -20]);
  wall([14.7, -20], [2.1, -20], [1.4, 4.2, 9.4], [7.2]);
  wall([2.1, -20], [2.1, -22.4]);
  wall([2.1, -22.4], [-12.3, -22.4], [1.4, 4.2, 10, 12.2], [7.4]);
  wall([-12.3, -22.4], [-12.3, -14.3], [1.2, 4.8]);
  wall([-12.3, -14.3], [-5, -14.3], [1], [4.6]);
  wall([-5, -14.3], [-5, -9.2], [], [1.8]);

  const pitch = (...corners: (readonly [number, number, number])[]) =>
    roof(
      b,
      corners.map(([u, v, y]) => at(u, v, y)),
      ROOFS
    );

  const [ridge, cross] = [-13.3, -1.6];
  const [top, over] = [4.12, 3.95];

  // Along the pool.
  pitch(
    [-5.2, -9.1, 3.35],
    [20.3, -9.1, 3.35],
    [20.3, ridge, top],
    [cross, ridge, top]
  );
  pitch(
    [-5.2, -20.3, eave],
    [-5.2, -9.1, 3.3],
    [cross, ridge, top],
    [cross, -20.3, over]
  );
  pitch(
    [15, -20.3, 2.95],
    [2, -20.3, 2.95],
    [cross, ridge, top],
    [15, ridge, top]
  );
  pitch([2.1, -20.2, 2.95], [cross, ridge, top], [cross, -20.3, over]);
  pitch(
    [20.3, -18, eave],
    [15, -18, eave],
    [15, ridge, top],
    [20.3, ridge, top]
  );

  // The wing to the drive, and the lower one off that.
  pitch(
    [-5.2, -22.7, eave],
    [-5.2, -20.3, eave],
    [cross, -20.3, over],
    [cross, -22.7, over]
  );
  pitch(
    [2.4, -20.3, eave],
    [2.4, -22.7, eave],
    [cross, -22.7, over],
    [cross, -20.3, over]
  );
  pitch(
    [-5.2, -22.7, 2.95],
    [-12.6, -22.7, 2.95],
    [-12.6, -18.4, 3.55],
    [-5.2, -18.4, 3.55]
  );
  pitch(
    [-12.6, -14.1, 2.95],
    [-5.2, -14.1, 2.95],
    [-5.2, -18.4, 3.55],
    [-12.6, -18.4, 3.55]
  );

  // What the ends of those roofs leave open.
  const ends = [
    [[2.1, -22.4], [-5, -22.4], cross, over],
    [[-12.3, -22.4], [-12.3, -14.3], -18.4, 3.5],
    [[20.1, -9.2], [20.1, -17.7], ridge, top - 0.05],
  ] as const;

  for (const [from, to, peak, high] of ends) {
    const end = side(b, from, to);
    const along = from[0] === to[0] ? 1 : 0;
    b.use(CREAM);
    sheet(
      end,
      [
        [0, eave - 0.05],
        [end.length, eave - 0.05],
        [Math.abs(peak - from[along]), high - 0.08],
      ],
      0
    );
  }

  // Roof lights over the low wing, and a hatch where the ridges meet.
  b.use(0xb0b0b0);

  for (const u of [-10, -8.3, -6.6])
    for (const [near, far] of [
      [-18.7, -20.2],
      [-18.1, -16.7],
    ]) {
      const y = (v: number) => 3.6 - Math.abs(v + 18.4) * 0.14;
      b.polygon(at(u, near, -20), [
        at(u - 0.35, near, y(near)),
        at(u + 0.35, near, y(near)),
        at(u + 0.35, far, y(far)),
        at(u - 0.35, far, y(far)),
      ]);
    }

  b.use(WHITE);
  block(b, [-2.8, -1.7], [-13.9, -13.3], [3.9, 4.3]);

  // The white store beside them, and the slats across to the pool.
  block(b, [-17.6, -8.6], [-14, -11.8], [FOOT, 2.5]);
  b.use(0xb4b4b4);
  block(b, [-17.75, -8.45], [-14.15, -11.65], [2.5, 2.64]);
  b.use(DARK);
  block(b, [-14.4, -12.9], [-11.8, -11.72], [FOOT, 1.95]);
  b.use(0x7e7e7e);
  deck(b, [-17.6, -9.7], [-11.6, -9.4], 0.1);
}

export const eastAquatic: Civic = {
  id: "east-aquatic",
  name: "Wellington East pool",
  osm: 221809403,
  site: [1749459.8, 5425995.1, 51.5],
  instead: "building",
  gone: [
    {
      outline: outline([
        [-13.2, -23.6],
        [2.9, -23.6],
        [2.9, -21.4],
        [15.6, -21.4],
        [15.6, -19],
        [21.4, -19],
        [21.4, -8.6],
        [-5.8, -8.6],
        [-5.8, -13.5],
        [-13.2, -13.5],
      ]),
      high: 8,
      dark: true,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    dome(b);
    rooms(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

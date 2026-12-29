import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The National War Memorial Carillon of 1932, all of it, and the forecourt it
// stands over: a shaft of pale stone with dark marble between its corners, a
// lattice for the bells to sound through, and an eight-sided copper cap.
//
// Its plan, heights and the walls in front are the council's model's, and what
// is on its faces is from the council's photos of 2025. The rest is from photos
// on Wikimedia Commons: Heidi Meudt's and Pakoire's of the front (2026, 2024)
// and one from the street in 2010, DB Thats-Me's from below (2004), Stuartyeates'
// from the west for the cap (2011), Wiremu Stadtwald Demchick's of the tomb
// (2015) and William Hall Raine's of the dedication (1932); and from Alixun's of
// the forecourt wall on Panoramax (2025).
//
// The scaffolding round it in 2025 is left off. How far in the lattice is, the
// steps' depth, which follows the scene's smoother ground, and the flagpoles'
// places are guesses. So's the back, which nobody seems to have a photo of
// below the balcony: it's drawn like the sides.
//
// It's on axes turned to face Buckle Street: u runs along the front from the
// north-west, and v away from the street.

const TURN = (23.7 * Math.PI) / 180;

/** How far behind the site's middle the shaft's is, and half its width. */
const BEHIND = 1.55;
const HALF = 4.3;

// Heights, m.
const PODIUM = 6.24;
const BASE = 9.3;
const DECK = 18.24;
const SHOULDER = 35.24;
const LATTICE = 39.75;
const CORNICE = 41.95;

/** The bay between the corners, and the eight-sided top it goes up into. */
const BAY = 2.3;
const FLAT = 3.8;
const CORNER = 2;

/** From the corners' faces: the dark behind the lattice, the lattice, and the top. */
const DARK = -1;
const SCREEN = -0.68;
const TOP = FLAT - HALF;

// Greys.
const STONE = 0xbababa;
const PALE = 0xc6c6c6;
const MARBLE = 0x7c7c7c;
const VEIN = 0x868686;
const PLINTH = 0xa8a8a8;
const JOINT = 0x8e8e8e;
const BRONZE = 0x969696;
const HOLE = 0x3a3a3a;
const IRON = 0x484848;
const COPPER = 0x8c8c8c;
const SEAM = 0x747474;
const FORECOURT = 0x7c7c7c;
const COPING = 0x6c6c6c;
const PAVING = 0x949494;
const STEP = 0xa6a6a6;
const GRANITE = 0x3e3e3e;

/** Floodlit from its foot and its balconies, less and less as it goes up. */
const flood = (y: number) =>
  Math.round(0x30 - 0x1c * Math.min(Math.max((y - 6) / 34, 0), 1)) * 0x010101;

const LOW = 0x1c1c1c;
const COURT = 0x101010;

const at = (u: number, y: number, v: number): Vec => [
  u * Math.cos(TURN) - v * Math.sin(TURN),
  y,
  u * Math.sin(TURN) + v * Math.cos(TURN),
];

/** One of the four sides, the front first, `far` from the shaft's middle: along from its own. */
function side(b: ModelBuilder, turn: number, far: number, behind = BEHIND) {
  const angle = TURN + (turn * Math.PI) / 2;
  const [x, , z] = at(0, 0, behind);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const start: Place = [x + sin * far, z - cos * far];

  return new Elevation(b, start, [start[0] - cos, start[1] - sin]);
}

/** A block on the plan, u, y and v, with no underside. */
function block(b: ModelBuilder, u: Span, [low, high]: Span, v: Span) {
  const loop = (y: number): Vec[] => [
    at(u[0], y, v[0]),
    at(u[1], y, v[0]),
    at(u[1], y, v[1]),
    at(u[0], y, v[1]),
  ];

  const [foot, top] = [loop(low), loop(high)];
  b.loft([foot, top], { caps: false });
  b.quad(at((u[0] + u[1]) / 2, low, (v[0] + v[1]) / 2), ...corners(top));
}

const corners = ([p, q, r, s]: Vec[]): [Vec, Vec, Vec, Vec] => [p, q, r, s];

/** The top's eight sides, `out` m bigger all round. */
function octagon(y: number, out: number, size = 1): Vec[] {
  const flat = (FLAT + out) * size;
  const corner = (CORNER + out * Math.tan(Math.PI / 8)) * size;

  return [
    [corner, flat],
    [flat, corner],
    [flat, -corner],
    [corner, -flat],
    [-corner, -flat],
    [-flat, -corner],
    [-flat, corner],
    [-corner, flat],
  ].map(([u, v]) => at(u, y, v + BEHIND));
}

/** A round outline, on the plan. */
const ring = (u: number, v: number, y: number, radius: number, sides = 12) =>
  Array.from({ length: sides }, (_, i) => {
    const angle = ((i + 0.5) / sides) * Math.PI * 2;

    return at(
      u + Math.cos(angle) * radius,
      y,
      v + BEHIND + Math.sin(angle) * radius
    );
  });

/** Thin lines across a wall where its courses meet. */
function joints(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  every: number,
  v: number
) {
  for (let y = low + every; y < high; y += every)
    e.face(
      [
        [l, y, v],
        [r, y, v],
        [r, y + 0.03, v],
        [l, y + 0.03, v],
      ],
      [0, 0, 1]
    );
}

/** The four corners of the shaft, and their sloped shoulders. */
function piers(b: ModelBuilder) {
  const courses = 24;

  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      const square = (y: number, inset: number) =>
        [
          [BAY, BAY],
          [HALF - inset, BAY],
          [HALF - inset, HALF - inset],
          [BAY, HALF - inset],
        ].map(([p, q]) => at(u * p, y, v * q + BEHIND));

      const high = SHOULDER - 0.95;

      for (let i = 0; i < courses; i++) {
        const [low, top] = [i, i + 1].map(
          (k) => BASE + ((high - BASE) * k) / courses
        );

        b.use(STONE, flood((low + top) / 2));
        b.loft([square(low, 0), square(top, 0)], { caps: false });
      }

      b.use(PALE, flood(high));
      b.loft([square(high, 0), square(SHOULDER - 0.2, 0.3)], { caps: false });
      b.loft([square(SHOULDER - 0.2, 0.3), square(SHOULDER, 0.45)]);
    }

  b.use(0xa6a6a6, 0x1c1c1c);

  for (let k = 0; k < 4; k++)
    for (const s of [-1, 1])
      joints(
        side(b, k, HALF),
        s < 0 ? [-HALF, -BAY] : [BAY, HALF],
        [BASE, SHOULDER - 1],
        0.72,
        0.02
      );
}

/** Bars that cross like a trellis's, with the bells' dark behind them. */
function lattice(e: Elevation, [l, r]: Span, [low, high]: Span) {
  const [every, thick] = [0.49, 0.115];
  const climb = every * 2;
  const wide = r - l;

  for (let foot = low - climb; foot < high; foot += every) {
    // Where it comes in over the foot, and goes out at the head.
    const from = Math.max((low + thick - foot) / climb, 0);
    const to = Math.min((high - thick - foot) / climb, 1);

    if (to - from < 0.05) continue;

    for (const back of [false, true]) {
      const [p, q] = [from, to].map((t): Span => [
        back ? r - wide * t : l + wide * t,
        foot + climb * t,
      ]);

      e.face(
        [
          [p[0], p[1] - thick, SCREEN],
          [q[0], q[1] - thick, SCREEN],
          [q[0], q[1] + thick, SCREEN],
          [p[0], p[1] + thick, SCREEN],
        ],
        [0, 0, 1]
      );
      // Its underside, as it's mostly looked up at.
      e.face(
        [
          [p[0], p[1] - thick, SCREEN],
          [q[0], q[1] - thick, SCREEN],
          [q[0], q[1] - thick, SCREEN - 0.2],
          [p[0], p[1] - thick, SCREEN - 0.2],
        ],
        [0, -1, 0]
      );
    }
  }
}

/** A hole like a four-leaved flower, where the lattice opens up. */
function flower(e: Elevation, u: number, y: number) {
  for (const [wide, tall] of [
    [0.27, 0.13],
    [0.13, 0.27],
  ])
    e.face(
      [
        [u - wide, y, SCREEN + 0.02],
        [u, y - tall, SCREEN + 0.02],
        [u + wide, y, SCREEN + 0.02],
        [u, y + tall, SCREEN + 0.02],
      ],
      [0, 0, 1]
    );
}

/** The three tall strips the bells sound through, and all that's between them. */
function belfry(b: ModelBuilder, e: Elevation, front: boolean) {
  b.use(HOLE);
  e.face(
    [
      [-1.75, DECK, DARK],
      [1.75, DECK, DARK],
      [1.75, LATTICE, DARK],
      [-1.75, LATTICE, DARK],
    ],
    [0, 0, 1]
  );

  const stages = 6;

  for (let i = 0; i < stages; i++) {
    const [low, high] = [i, i + 1].map(
      (k) => DECK + ((LATTICE - DECK) * k) / stages
    );

    b.use(PALE, flood(low));

    for (const s of [-1, 1]) {
      const across = (p: number, q: number): Span =>
        s < 0 ? [-q, -p] : [p, q];
      // Its frame, in two steps, and a slim mullion with its edges taken off.

      e.block(across(1.72, CORNER), [low, high], TOP, DARK, "upright");

      if (low < SHOULDER)
        e.block(
          across(CORNER, BAY),
          [low, Math.min(high, SHOULDER - 0.2)],
          -0.26,
          DARK,
          "upright"
        );

      for (const [p, q, v, w] of [
        [0.45, 0.45, DARK, -0.5],
        [0.45, 0.57, -0.5, -0.34],
        [0.57, 0.78, -0.34, -0.34],
        [0.78, 0.9, -0.34, -0.5],
        [0.9, 0.9, -0.5, DARK],
      ])
        e.face(
          [
            [s * p, low, v],
            [s * q, low, w],
            [s * q, high, w],
            [s * p, high, v],
          ],
          p === q && w !== v
            ? [s * (p < 0.6 ? -1 : 1), 0, 0]
            : [s * (q - 0.675 + p - 0.675), 0, 1]
        );
    }
  }

  for (const s of [-1, 1]) {
    // Each ends in a small round cap, over the head of the strips.
    b.use(PALE, flood(LATTICE));
    e.shape(
      [
        [s * 0.675 - 0.2, LATTICE - 0.1],
        [s * 0.675 + 0.2, LATTICE - 0.1],
        [s * 0.675 + 0.2, LATTICE + 0.35],
        [s * 0.675, LATTICE + 0.5],
        [s * 0.675 - 0.2, LATTICE + 0.35],
      ],
      TOP + 0.24,
      TOP
    );
  }

  e.face(
    [
      [-CORNER, LATTICE, TOP],
      [CORNER, LATTICE, TOP],
      [CORNER, LATTICE, DARK],
      [-CORNER, LATTICE, DARK],
    ],
    [0, -1, 0]
  );

  const bronze = () => b.use(BRONZE, 0x141414);

  for (const s of [-1, 1]) {
    const strip: Span = s < 0 ? [-1.72, -0.9] : [0.9, 1.72];

    bronze();

    if (front) {
      lattice(e, strip, [DECK, 29.2]);
      lattice(e, strip, [30.25, LATTICE]);
      e.block(strip, [29.1, 29.3], SCREEN + 0.05, DARK);
      e.block(strip, [30.15, 30.35], SCREEN + 0.05, DARK);
    } else lattice(e, strip, [DECK, LATTICE]);

    b.use(HOLE);

    for (const y of [23.24, 24.22, 25.2, 26.18, 27.16, 31.08, 32.06])
      flower(e, s * 1.31, y);
  }

  // The middle one: a door on to the balcony, a tall slot, then lattice.
  bronze();
  lattice(e, [-0.45, 0.45], [20.7, 23.3]);
  lattice(e, [-0.45, 0.45], [front ? 29.9 : 26.6, LATTICE]);
  b.use(PALE, flood(DECK));
  e.block([-0.45, 0.45], [20.1, 20.7], -0.5, DARK);
  b.use(IRON);
  e.block([-0.45, 0.45], [DECK, 20.1], -0.85, DARK, "upright");

  for (const u of [-0.42, 0.34])
    e.block([u, u + 0.08], [23.3, front ? 26.4 : 26.6], SCREEN, DARK);
  e.block([-0.45, 0.45], [23.3, 24.1], -0.85, DARK);

  if (front) balconet(b, e);
}

/** Half way up the front, a pulpit of a balcony before a door. */
function balconet(b: ModelBuilder, e: Elevation) {
  const half = (y: number, radius: number, out: number): Vec[] =>
    Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 8) * Math.PI;

      return e.at([
        -Math.cos(angle) * radius,
        y,
        Math.sin(angle) * out + SCREEN + 0.1,
      ]);
    });

  b.use(STONE, 0x202020);
  b.loft([
    half(26.75, 0.3, 0.2),
    half(26.95, 0.48, 0.5),
    half(27.2, 0.6, 0.72),
    half(27.5, 0.66, 0.84),
    half(27.7, 0.66, 0.84),
  ]);
  e.block([-0.45, 0.45], [26.4, 26.8], -0.45, DARK);
  e.block([-0.45, 0.45], [29.4, 29.9], -0.45, DARK);
  b.use(IRON);
  e.block([-0.45, 0.45], [27.7, 29.4], -0.85, DARK, "upright");

  const rail = half(28.55, 0.64, 0.8);
  const foot = half(27.7, 0.64, 0.8);
  b.sides = 4;

  for (let i = 0; i < rail.length; i++) {
    b.cylinder(foot[i], rail[i], 0.025);

    if (i) b.cylinder(rail[i - 1], rail[i], 0.035);
  }
}

/** The balcony on each side, on two fanned brackets, and what's under it. */
function balcony(b: ModelBuilder, glass: PaneBuilder, e: Elevation) {
  const glow = 0x303030;
  b.use(PALE, glow);
  e.block([-1.85, 1.85], [17.78, DECK], 0.88, DARK);
  e.block([-1.7, 1.7], [17.5, 17.78], 0.74, -0.3, "hung");
  e.block([-BAY, BAY], [17.3, 17.78], -0.08, -0.3);

  for (const s of [-1, 1]) {
    const loop = (p: number, q: number, out: number, y: number) =>
      [
        e.at([s * p, y, -0.1]),
        e.at([s * q, y, -0.1]),
        e.at([s * q, y, out]),
        e.at([s * p, y, out]),
      ] satisfies Vec[];

    b.loft([
      loop(0.64, 0.92, 0.1, 16.3),
      loop(0.6, 0.98, 0.18, 16.5),
      loop(0.5, 1.12, 0.32, 16.95),
      loop(0.28, 1.36, 0.52, 17.25),
      loop(0, 1.66, 0.72, 17.5),
    ]);
  }

  // Its railing, with a panel of scrolls in the middle.
  b.use(IRON);
  const [low, high] = [DECK, DECK + 1.05];

  for (const y of [low + 0.1, high])
    e.block([-1.8, 1.8], [y - 0.035, y + 0.035], 0.83, 0.77);
  e.row([-1.8, 1.8], [low, high], 0.8, 0.2, 0.035);
  e.row([-0.45, 0.45], [low + 0.3, low + 0.8], 0.82, 0.18, 0.09);

  for (const s of [-1, 1]) {
    const u: Span = s < 0 ? [-1.83, -1.77] : [1.77, 1.83];
    e.block(u, [high - 0.035, high + 0.035], 0.8, -0.3);

    for (const v of [0.05, 0.3, 0.55, 0.8])
      e.block(u, [low, high], v, v - 0.04, "upright");
  }

  // The lamps that light the lattice, one at each end.
  b.use(0x808080, 0xffffff);

  for (const u of [-1.5, 1.5])
    e.block([u - 0.1, u + 0.1], [DECK + 0.05, DECK + 0.25], 0.45, 0.3);

  // Marble, and a round-headed window with crosses in its leads.
  const window = { u: [-0.43, 0.43], y: [13.85, 16.75], rise: 0.3 } as const;
  b.use(MARBLE, 0x0c0c0c);
  e.skin([-BAY, BAY], [BASE, 17.4], -0.14, [
    { u: [-0.95, 0.95], y: [13.2, 17.4] },
  ]);
  b.use(0x6e6e6e, 0x0c0c0c);
  joints(e, [-BAY, -0.97], [BASE, 17.3], 0.6, -0.12);
  joints(e, [0.97, BAY], [BASE, 17.3], 0.6, -0.12);
  joints(e, [-0.97, 0.97], [BASE, 13.1], 0.6, -0.12);
  b.use(VEIN, 0x101010);
  e.skin([-0.95, 0.95], [13.2, 17.4], -0.2, [window], -0.5);
  b.use(PALE, 0x202020);
  e.surround(window, 0.13, -0.1, -0.3);
  e.block([-0.6, 0.6], [13.6, 13.85], -0.02, -0.3);
  e.glaze(glass, window, { v: -0.42, across: 1, lit: 1, glow: 0x50 });
  b.use(IRON);
  e.row([-0.43, 0.43], [13.85, 16.6], -0.36, 0.28, 0.03);

  for (let i = 0; i < 3; i++) {
    const y = 14.05 + i * 0.85;

    for (const [p, q] of [
      [y, y + 0.7],
      [y + 0.7, y],
    ])
      e.face(
        [
          [-0.4, p, -0.35],
          [0.4, q, -0.35],
          [0.4, q + 0.05, -0.35],
          [-0.4, p + 0.05, -0.35],
        ],
        [0, 0, 1]
      );
  }
}

/** Dark marble round the shaft's foot, in two courses, with a slit in it. */
function base(b: ModelBuilder) {
  for (const [low, high, out] of [
    [PODIUM, 8.5, 0.2],
    [8.5, 8.62, 0.08],
    [8.62, BASE, 0.12],
  ]) {
    b.use(out < 0.1 ? 0x4a4a4a : MARBLE, 0x141414);
    const half = HALF + out;
    block(b, [-half, half], [low, high], [BEHIND - half, BEHIND + half]);
  }

  for (let k = 0; k < 4; k++) {
    const e = side(b, k, HALF);
    b.use(VEIN, 0x141414);
    e.block([-BAY, BAY], [PODIUM, 8.5], 0.3, 0.1);
    e.block([-BAY, BAY], [8.62, BASE], 0.2, 0.1);
    b.use(HOLE);
    e.block([-0.2, 0.2], [6.85, 7.9], 0.32, 0.2);
    b.use(VEIN, 0x141414);
    e.block([-0.27, 0.27], [7.9, 8.95], 0.38, 0.2);
  }
}

/** The eight-sided top, the drums of louvres at its corners, and its cap. */
function cap(b: ModelBuilder) {
  b.use(PALE, flood(40));
  b.loft([octagon(LATTICE, 0), octagon(CORNICE, 0)], { caps: false });

  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      b.use(PALE, flood(37));
      b.quad(
        at(0, 37, BEHIND),
        at(u * CORNER, SHOULDER - 0.2, v * FLAT + BEHIND),
        at(u * FLAT, SHOULDER - 0.2, v * CORNER + BEHIND),
        at(u * FLAT, LATTICE, v * CORNER + BEHIND),
        at(u * CORNER, LATTICE, v * FLAT + BEHIND)
      );

      const drum = (y: number, radius: number) =>
        ring(u * 2.92, v * 2.92, y, radius, 16);

      b.use(HOLE);
      b.loft([drum(SHOULDER - 0.2, 0.98), drum(39.5, 0.98)], { caps: false });
      b.use(0x545454);
      b.loft([drum(39.5, 1.12), drum(39.64, 1.12), drum(39.8, 0.8)]);

      for (let i = 0; i < 5; i++) {
        const y = SHOULDER + 0.1 + i * 0.84;
        b.use(0x505050).loft([drum(y, 1.14), drum(y + 0.15, 1.14)]);
      }
    }

  // Teeth under the cornice, on the flats and between them.
  const teeth = octagon(0, 0);
  b.use(COPPER, 0x101010);

  teeth.forEach((p, i) => {
    const q = teeth[(i + 1) % 8];
    const e = new Elevation(b, [q[0], q[2]], [p[0], p[2]]);
    e.row(
      [0, e.length],
      [CORNICE - 0.05, CORNICE + 0.2],
      0.2,
      0.34,
      0.17,
      -0.1
    );
  });

  b.loft([
    octagon(CORNICE + 0.05, 0.05),
    octagon(CORNICE + 0.2, 0.05),
    octagon(CORNICE + 0.22, 0.3),
    octagon(CORNICE + 0.5, 0.42),
    octagon(CORNICE + 0.56, 0.36),
  ]);

  // The copper, which steepens to its finial, and the seams down it.
  const slope = [
    [CORNICE + 0.56, 1.08],
    [43.4, 0.62],
    [44.05, 0.33],
    [44.6, 0.18],
    [45.05, 0.12],
  ] as const;

  b.use(0x969696);
  b.loft(slope.map(([y, size]) => octagon(y, 0, size)));
  b.use(SEAM);
  b.sides = 4;

  for (let i = 0; i < 8; i++)
    for (let k = 0; k < 4; k++) {
      const part = k / 4;

      const line = slope.map(([y, size]) => {
        const round = octagon(y + 0.02, 0, size);
        const [p, q] = [round[i], round[(i + 1) % 8]];

        return p.map((n, axis) => n + (q[axis] - n) * part);
      });

      // Those between the hips stop where the slope starts to steepen.
      for (let j = 1; j < (k ? 3 : line.length); j++) {
        const [[ax, ay, az], [bx, by, bz]] = [line[j - 1], line[j]];

        b.cylinder([ax, ay, az], [bx, by, bz], k ? 0.03 : 0.06);
      }
    }

  b.use(COPPER);
  b.sides = 8;
  b.cylinder(at(0, 45, BEHIND), at(0, 45.25, BEHIND), 0.52);
  b.cylinder(at(0, 45.25, BEHIND), at(0, 45.75, BEHIND), 0.24);
  b.sides = 4;

  // A ring stands on it.
  const hoop = Array.from({ length: 8 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2;

    return at(Math.cos(angle) * 0.3, 46.05 + Math.sin(angle) * 0.34, BEHIND);
  });

  hoop.forEach((p, i) => b.cylinder(p, hoop[(i + 1) % 8], 0.08));
  b.sides = 8;
}

/** A slit with a bronze grille over it, in the podium. */
function slit(b: ModelBuilder, glass: PaneBuilder, e: Elevation, u: number) {
  const hole = { u: [u - 0.31, u + 0.31], y: [1, 3.3] } as const;
  b.use(PLINTH, LOW);
  e.surround(hole, 0.1, 0.08);
  e.block([u - 0.45, u + 0.45], [0.86, 1], 0.14);
  e.glaze(glass, hole, { v: 0.05, across: 1, lit: 1, glow: 0x30 });
  b.use(0x6c6c6c);
  e.row(hole.u, hole.y, 0.09, 0.15, 0.035);

  for (const y of [1.02, 1.55, 2.1, 2.65, 3.2])
    e.block(hole.u, [y, y + 0.07], 0.11, 0.08);
}

/** A wall of the podium: courses at its foot, a string and a dentilled head. */
function face(b: ModelBuilder, e: Elevation, [l, r]: Span) {
  b.use(PLINTH, LOW);
  e.block([l - 0.06, r + 0.06], [0.15, 0.62], 0.12);
  e.block([l - 0.05, r + 0.05], [5.35, 5.6], 0.1);
  e.row([l, r], [5.18, 5.35], 0.06, 0.2, 0.1, 0);
  e.block([l - 0.02, r + 0.02], [5.95, PODIUM + 0.02], 0.05, -0.4);

  for (let i = 0; i < 5; i++) {
    const y = -0.45 - i * 0.62;
    e.block([l - 0.03, r + 0.03], [y - 0.56, y], 0.06);
  }

  b.use(JOINT, LOW);
  joints(e, [l, r], [0.62, 5.1], 0.62, 0.02);
}

function podium(b: ModelBuilder, glass: PaneBuilder) {
  b.use(PLINTH, LOW);
  block(b, [-6.8, 6.8], [-6.6, PODIUM], [-2.2, 5.05]);
  block(b, [-4.8, 4.8], [-6.6, PODIUM], [-3.4, -2.1]);
  block(b, [-3.5, 3.6], [-6.6, PODIUM], [-4.6, -3.3]);
  block(b, [-2.9, 2.9], [PODIUM, PODIUM + 0.4], [-4.45, -2.8]);

  face(b, side(b, 0, 3.75), [-6.8, -4.8]);
  face(b, side(b, 0, 3.75), [4.8, 6.8]);
  face(b, side(b, 0, 4.95), [-4.8, -3.6]);
  face(b, side(b, 0, 4.95), [3.5, 4.8]);

  const front = side(b, 0, 6.15);
  face(b, front, [-3.6, -1.6]);
  face(b, front, [1.6, 3.5]);
  b.use(PLINTH, LOW);
  front.block([-1.6, 1.6], [0.15, 0.62], 0.12);
  front.block([-1.6, 1.6], [5.6, 5.75], 0.1);

  for (const turn of [1, 3]) {
    const e = side(b, turn, 6.8, 1.42);
    face(b, e, [-3.6, 3.6]);

    for (const u of [-1.25, 0, 1.25]) slit(b, glass, e, u);
    b.use(0x5a5a5a, 0x0c0c0c);
    e.disc(0, 4.75, 0.32, 0.12, { back: 0 });
  }

  for (const u of [-1.25, 0, 1.25]) slit(b, glass, front, u);

  // A wreath between the dates, and a torch at each end of them.
  b.use(0x9c9c9c, LOW);
  front.block([-1.6, 1.6], [4.6, 5.55], 0.06);
  b.use(0x565656, 0x0c0c0c);
  front.disc(0, 5.08, 0.42, 0.16, { sides: 14, back: 0.06 });
  b.use(0x8c8c8c, LOW);
  front.disc(0, 5.08, 0.22, 0.17, { sides: 10 });
  b.use(0x565656, 0x0c0c0c);

  for (const u of [-1.45, 1.45])
    front.block([u - 0.07, u + 0.07], [4.7, 5.45], 0.13, 0.06);

  entrance(b, front);
}

/** Bronze doors in a plain stone frame, up a few steps from the forecourt. */
function entrance(b: ModelBuilder, e: Elevation) {
  const door = { u: [-1, 1], y: [-2.6, -0.3] } as const;
  b.use(0xb4b4b4, 0x242424);
  e.surround(door, 0.5, 0.2);
  e.block([-1.7, 1.7], [0.2, 0.4], 0.34);

  // Dark glass over them, lit from inside, then the leaves.
  b.use(HOLE);
  e.block(door.u, door.y, 0.03, 0);
  b.use(0x6a6a6a, 0x404040);
  e.block([-0.95, 0.95], [-0.72, -0.35], 0.05, 0.03);

  for (const s of [-1, 1]) {
    const leaf: Span = s < 0 ? [-0.95, -0.03] : [0.03, 0.95];
    b.use(0x585858, 0x101010);
    e.block(leaf, [-2.58, -0.8], 0.07, 0.03);
    b.use(0x707070, 0x141414);

    for (const u of [leaf[0] + 0.1, leaf[0] + 0.5])
      for (const [low, high] of [
        [-2.45, -2.05],
        [-1.95, -1.45],
        [-1.35, -0.92],
      ])
        e.block([u, u + 0.32], [low, high], 0.1, 0.07);
  }

  // Bronze grilles in the plinth, either side.
  b.use(0x5a5a5a);

  for (const u of [-2.65, 2.65])
    e.block([u - 0.55, u + 0.55], [-3.3, -2.75], 0.1);

  b.use(STEP, 0x181818);

  for (let i = 0; i < 8; i++)
    e.block([-1.75, 1.75], [-5, -2.6 - i * 0.18], 0.45 + i * 0.32);
}

/** The Tomb of the Unknown Warrior: black granite, with crosses for the fallen. */
function tomb(b: ModelBuilder) {
  const [u, v]: Span[] = [
    [-1.2, 1.2],
    [-14.2, -10.85],
  ];

  b.use(GRANITE);
  block(b, u, [-7, -3.72], v);
  b.use(0x464646);
  block(
    b,
    [u[0] - 0.05, u[1] + 0.05],
    [-3.7, -3.52],
    [v[0] - 0.05, v[1] + 0.05]
  );
  // Its bronze cloak.
  b.use(0x5c5c5c);
  b.loft([
    [
      at(-0.85, -3.52, -13.9),
      at(0.85, -3.52, -13.9),
      at(0.85, -3.52, -11.2),
      at(-0.85, -3.52, -11.2),
    ],
    [
      at(-0.6, -3.38, -13.6),
      at(0.6, -3.38, -13.6),
      at(0.6, -3.38, -11.5),
      at(-0.6, -3.38, -11.5),
    ],
  ]);
  b.use(0xb0b0b0, 0x202020);

  const cross = (e: Elevation, along: number, y: number) => {
    for (const s of [-1, 1])
      e.face(
        [
          [along - 0.07, y - s * 0.055 - 0.012, 0.02],
          [along + 0.07, y + s * 0.055 - 0.012, 0.02],
          [along + 0.07, y + s * 0.055 + 0.012, 0.02],
          [along - 0.07, y - s * 0.055 + 0.012, 0.02],
        ],
        [0, 0, 1]
      );
  };

  const middle = (v[0] + v[1]) / 2;

  for (const [turn, far, wide] of [
    [0, (v[1] - v[0]) / 2, 2.4],
    [1, 1.2, 3.35],
    [2, (v[1] - v[0]) / 2, 2.4],
    [3, 1.2, 3.35],
  ]) {
    const e = side(b, turn, far, middle);
    const n = Math.round(wide / 0.36);

    for (let row = 0; row < 5; row++)
      for (let i = 0; i < n; i++)
        cross(
          e,
          (i - (n - 1) / 2) * 0.36 + (row % 2 ? 0.09 : -0.09),
          -3.95 - row * 0.4
        );
  }
}

/** Steps down toward the street. */
function flight(
  b: ModelBuilder,
  u: Span,
  [from, to]: Span,
  [high, low]: Span,
  n: number
) {
  for (let i = 0; i < n; i++) {
    const y = high + ((low - high) * i) / n;
    const [nose, back] = [i + 1, i].map((k) => from + ((to - from) * k) / n);

    block(b, u, [y - 1.2, y], [nose, back]);
  }
}

/** The terraces in front, the walls that hold them up, and the fountain. */
function forecourt(b: ModelBuilder) {
  b.use(PAVING, COURT);
  block(b, [-11.6, 11.3], [-5, -3.98], [-12.9, -4.4]);
  block(b, [-9.3, 9.3], [-8, -6.15], [-23.9, -18.6]);
  flight(b, [-6.5, 6.2], [-12.8, -18.8], [-3.98, -6.15], 13);

  // Where the ground comes up past the steps, a slope of stone holds it.
  b.use(FORECOURT, COURT);

  for (const [p, q] of [
    [-6.55, -5.7],
    [4.9, 6.25],
  ])
    b.loft(
      [
        [-12.85, -3.94],
        [-15, -4.18],
        [-16, -4.45],
        [-17, -4.85],
        [-18, -5.35],
        [-18.95, -5.98],
      ].map(([v, y]) => [
        at(p, y, v),
        at(q, y, v),
        at(q, y - 2, v),
        at(p, y - 2, v),
      ])
    );

  // The upper walls, which turn back beside the steps.
  for (const [out, wall] of [
    [-12.65, -6.51],
    [11.3, 6.2],
  ]) {
    const s = Math.sign(out);
    const across: Span = s < 0 ? [out, wall] : [wall, out];
    const returned: Span = s < 0 ? [wall - 0.3, wall] : [wall, wall + 0.3];
    b.use(FORECOURT, COURT);
    block(b, across, [-9, -3.24], [-19, -18.7]);
    block(b, returned, [-9, -3.24], [-19, -12.9]);
    b.use(COPING, COURT);
    block(
      b,
      [across[0] - 0.08, across[1] + 0.08],
      [-3.24, -3.05],
      [-19.1, -18.6]
    );
    block(
      b,
      [returned[0] - 0.08, returned[1] + 0.08],
      [-3.24, -3.05],
      [-18.65, -12.82]
    );

    // Slots through it, the middle one with balusters.
    const e = side(b, 0, 19, 0);
    const middle = -(out + wall) / 2;
    b.use(HOLE);
    e.block([middle - 0.95, middle + 0.95], [-4.15, -3.5], 0.02, 0);

    for (const u of [-1.7, 1.7])
      e.block([middle + u - 0.15, middle + u + 0.15], [-4.15, -3.5], 0.02, 0);
    b.use(FORECOURT, COURT);
    e.row([middle - 0.8, middle + 0.8], [-4.15, -3.5], 0.04, 0.34, 0.16, 0);
  }

  retaining(b);

  b.use(STEP, COURT);
  block(b, [-8.1, 8.4], [-11, -9.25], [-27.8, -24]);
  flight(b, [-8.1, 8.4], [-27.8, -34.6], [-9.25, -11.35], 11);

  // The low walls at the foot of the side stairs.
  for (const [p, q] of [
    [-12.4, -7.4],
    [7.4, 12.45],
  ]) {
    const inner = p < 0 ? q : p;
    b.use(FORECOURT, COURT);
    block(b, [p, q], [-13, -8.7], [-31.5, -31.2]);
    block(b, [inner - 0.25, inner + 0.25], [-13, -8.7], [-31.2, -25.9]);
    b.use(COPING, COURT);
    block(b, [p - 0.08, q + 0.08], [-8.7, -8.54], [-31.6, -31.1]);
    block(b, [inner - 0.33, inner + 0.33], [-8.7, -8.54], [-31.15, -25.9]);
  }

  b.use(0xd0d0d0);

  for (const u of [-8.6, 8.4])
    b.cylinder(at(u, -5, -16.6), at(u, 4.6, -16.6), 0.06);
}

/** The wall with the memorial's name on it, over the fountain. */
function retaining(b: ModelBuilder) {
  const axis = 0.35;
  const e = side(b, 0, 24.1, 0);
  // Lamps at its foot light the lower part, as they do each Anzac Day.
  b.use(FORECOURT, 0x181818);
  block(b, [-7.2, 7.9], [-12, -5.72], [-24.1, -23.6]);
  b.use(COPING, COURT);
  e.block([-7.95, 7.25], [-5.42, -5.26], 0.14, -0.6);
  e.block([-7.9, 7.2], [-5.72, -5.42], 0.04, -0.5);
  e.row([-7.85, 7.15], [-5.7, -5.42], 0.12, 0.42, 0.24, 0.04);

  // Piers at each end, forward of it, and one for the fountain.
  for (const u of [-8.7, 9.2]) {
    b.use(FORECOURT, 0x181818);
    block(b, [u - 0.6, u + 0.6], [-12, -5.75], [-26, -23.2]);
    b.use(COPING, COURT);
    block(b, [u - 0.68, u + 0.68], [-5.75, -5.58], [-26.08, -23.1]);
  }

  b.use(FORECOURT, 0x1c1c1c);
  e.block([-axis - 0.85, -axis + 0.85], [-11, -5.72], 0.22, 0);
  b.use(COPING, COURT);
  e.block([-axis - 0.92, -axis + 0.92], [-5.72, -5.26], 0.3, 0);

  // Shields in the coping, a lion's head, and the basin it runs into.
  for (const u of [-axis - 2.3, -axis + 2.3])
    e.shape(
      [
        [u, -6.02],
        [u + 0.32, -5.8],
        [u + 0.32, -5.24],
        [u - 0.32, -5.24],
        [u - 0.32, -5.8],
      ],
      0.24,
      0
    );
  b.use(0x5a5a5a, COURT);
  e.disc(-axis, -7.35, 0.33, 0.36, { sides: 10, back: 0.2 });
  e.disc(-axis, -7.4, 0.17, 0.5, { sides: 8, back: 0.3 });
  b.use(0x949494, 0x202020);
  const basin: Span = [-axis - 4.7, -axis + 4.7];
  e.block(basin, [-9.4, -8.62], 1.7, 1.45);
  e.block(basin, [-8.62, -8.5], 1.78, 1.4);

  for (const u of basin) e.block([u - 0.14, u + 0.14], [-9.4, -8.5], 1.7, 0);
  b.use(0x505050, 0x0c0c0c);
  e.face(
    [
      [basin[0], -8.72, 0],
      [basin[1], -8.72, 0],
      [basin[1], -8.72, 1.5],
      [basin[0], -8.72, 1.5],
    ],
    [0, 1, 0]
  );

  b.use(0x3c3c3c);
  e.letters("NATIONAL WAR MEMORIAL", [-axis - 2.65, -6.45, 0], 0.19, {
    weight: 0.15,
    depth: 0.03,
    flat: true,
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  podium(b, glass);
  base(b);
  piers(b);

  for (let k = 0; k < 4; k++) {
    const e = side(b, k, HALF);
    belfry(b, e, k === 0);
    balcony(b, glass, e);
  }

  cap(b);
  tomb(b);
  forecourt(b);

  return { solid: b.build(), glass: glass.build() };
}

/** The council's plain blocks for the walls and the tomb, which are ours now. */
const walls: [u: Span, v: Span][] = [
  [
    [-12.7, 11.4],
    [-19.05, -12.9],
  ],
  [
    [-6.6, 9.7],
    [-26, -22.8],
  ],
  [
    [7.2, 12.6],
    [-31.6, -31.1],
  ],
  [
    [-1.3, 1.3],
    [-14.3, -10.8],
  ],
];

export const carillon: Civic = {
  id: "carillon",
  name: "National War Memorial Carillon",
  osm: 1164435129,
  site: [1748787.4, 5426529.5, 30.4],
  instead: "building",
  gone: walls.map(([[p, q], [v, w]]) => ({
    outline: [
      [p, v],
      [q, v],
      [q, w],
      [p, w],
    ].map(([u, along]): Place => {
      const [x, , z] = at(u, 0, along);

      return [x, z];
    }),
    high: -2.9,
  })),
  create,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { widthOf, sign } from "../civic/letters";
import { finished, FlatLetters, Spot } from "./forms";
import type { Monument } from "./types";

// The Massey Memorial at Point Halswell, of 1930: half a ring of pale marble
// round a low dome, over the tomb, with a walled walk up to it from the south.
//
// The plan is from the council's aerial photo of 2025, and how high the walls
// and the piers stand from its lidar. What's on them, the six openings and
// their sills, the inscription and the steps are from photos on Wikimedia
// Commons: Ballofstring's three (2016), Adrian Wallace's of the front (2008)
// and Manymanydogs' of the medallion (2025).
//
// The floor is a little higher than in life, to clear the scene's smoother
// ground, and the walk falls with that ground. How the steps at the bottom
// curl, and the beds beside the walk, are simpler than they are.
//
// z runs down the walk from the ring's middle, and x is to the right as you
// come up it.

/** The ring's middle, from the model's: along the walk. */
const RING = -12;

const OUTER = 6.2;
const INNER = 5.45;

// Heights, m: the floor, the ring's top, and its openings.
const FLOOR = 0.92;
const TOP = FLOOR + 4.95;
const SILL = FLOOR + 0.8;
const HEAD = FLOOR + 3.6;

/** The walk's paving, at the top of the hill. */
const WALK = 0.12;

/** Degrees round from the back to each opening's middle, and half its width. */
const OPENINGS = [21.5, 40.6, 58.5];
const HALF = 3.75;

const MARBLE = 0xc2c2c2;
const PALE = 0xcccccc;
const JOINT = 0xa2a2a2;
const PAVING = 0xb8b8b8;
const GRANITE = 0x6e6e6e;
const PATH = 0x5a5a5a;
const BRONZE = 0x3e3e3e;
const CUT = 0x6a6a6a;
const EARTH = 0x4c4c4c;

const round = (degrees: number, radius: number, y: number): Vec => {
  const angle = (degrees * Math.PI) / 180;

  return [Math.sin(angle) * radius, y, RING - Math.cos(angle) * radius];
};

/** A length of the ring's wall, from one angle round it to another. */
function arc(
  s: Spot,
  [from, to]: readonly [number, number],
  [low, high]: readonly [number, number],
  [inner, outer] = [INNER, OUTER]
) {
  const steps = Math.max(1, Math.ceil((to - from) / 7.5));

  s.loft(
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = from + ((to - from) * i) / steps;

      return [
        round(angle, inner, low),
        round(angle, outer, low),
        round(angle, outer, high),
        round(angle, inner, high),
      ];
    })
  );
}

function ring(s: Spot) {
  s.use(GRANITE);
  arc(s, [-90, 90], [-1.2, FLOOR - 0.35], [INNER - 0.1, OUTER + 0.12]);

  s.use(MARBLE);
  arc(s, [-90, 90], [FLOOR - 0.35, SILL]);
  arc(s, [-90, 90], [HEAD, TOP - 0.18]);
  s.use(PALE);
  arc(s, [-90, 90], [TOP - 0.18, TOP], [INNER - 0.03, OUTER + 0.03]);

  s.use(MARBLE);

  const edges = [
    -90,
    ...OPENINGS.toReversed().flatMap((at) => [-at - HALF, -at + HALF]),
    ...OPENINGS.flatMap((at) => [at - HALF, at + HALF]),
    90,
  ];

  for (let i = 0; i < edges.length; i += 2)
    arc(s, [edges[i], edges[i + 1]], [SILL, HEAD]);

  // Its courses, thin lines round the inside where light catches them.
  s.use(JOINT);

  for (let y = SILL + 0.46; y < TOP - 0.3; y += 0.46)
    for (let i = 0; i < edges.length; i += 2) {
      const whole = y > HEAD;

      if (whole && i) continue;
      const [from, to] = whole ? [-90, 90] : [edges[i], edges[i + 1]];
      const steps = Math.ceil((to - from) / 7.5);

      for (let k = 0; k < steps; k++) {
        const [a, b] = [k, k + 1].map((n) => from + ((to - from) * n) / steps);

        s.b.quad(
          s.at(round((a + b) / 2, OUTER, y)),
          s.at(round(a, INNER - 0.006, y)),
          s.at(round(b, INNER - 0.006, y)),
          s.at(round(b, INNER - 0.006, y + 0.025)),
          s.at(round(a, INNER - 0.006, y + 0.025))
        );
      }
    }

  // The piers at the ring's ends.
  s.use(MARBLE);

  for (const side of [-1, 1]) {
    s.stack([
      [-1.2, 0.78, 0.74, side * 5.92, RING + 0.1],
      [TOP + 0.02, 0.76, 0.72, side * 5.92, RING + 0.1],
    ]);
  }
}

/** "A memorial of…", cut round the inside of the ring. */
function inscription(s: Spot) {
  const text = "A MEMORIAL OF LOYAL AND FAITHFUL SERVICE TO KING AND COUNTRY";
  const size = 0.3;
  const radius = INNER - 0.012;
  const letters = new FlatLetters(s.b);
  s.use(CUT);

  const spread = 1.12;
  const whole = widthOf(text) * size * spread;
  let along = -whole / 2;

  for (const c of text) {
    if (c === " ") {
      along += 0.42 * size * spread;
      continue;
    }

    const width = widthOf(c) * size;
    const middle = (along + width / 2) / radius;
    const [x, , z] = round((middle * 180) / Math.PI, radius, 0);
    const [cos, sin] = [Math.cos(middle), Math.sin(middle)];

    const start = s.at([
      x - (cos * width) / 2,
      HEAD + 0.36,
      z - (sin * width) / 2,
    ]);

    const end = s.at([
      x + (cos * width) / 2,
      HEAD + 0.36,
      z + (sin * width) / 2,
    ]);

    sign(
      letters,
      c,
      start,
      [(end[0] - start[0]) / width, (end[2] - start[2]) / width],
      { size, weight: 0.13, depth: 0.004 }
    );
    along += width + 0.06 * size * spread;
  }
}

function dome(s: Spot) {
  s.use(PALE);
  s.turned(
    [
      [FLOOR - 0.05, 2.35, 2.35, 0, RING],
      [FLOOR + 0.17, 2.35, 2.35, 0, RING],
    ],
    28
  );
  s.use(MARBLE);
  s.turned(
    [
      [FLOOR + 0.17, 2.06, 2.06, 0, RING],
      [FLOOR + 0.33, 2.02, 2.02, 0, RING],
      [FLOOR + 0.47, 1.88, 1.88, 0, RING],
      [FLOOR + 0.5, 1.78, 1.78, 0, RING],
      [FLOOR + 0.62, 1.66, 1.66, 0, RING],
      [FLOOR + 0.76, 1.24, 1.24, 0, RING],
      [FLOOR + 0.87, 0.72, 0.72, 0, RING],
      [FLOOR + 0.9, 0.46, 0.46, 0, RING],
      [FLOOR + 0.96, 0.4, 0.4, 0, RING],
    ],
    28
  );
}

/** A wall with a paler coping. */
function wall(
  s: Spot,
  [x0, x1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  [low, high]: readonly [number, number]
) {
  s.use(MARBLE).block([x0, low, z0], [x1, high - 0.1, z1]);
  s.use(PALE).block(
    [x0 - 0.025, high - 0.1, z0 - 0.025],
    [x1 + 0.025, high, z1 + 0.025]
  );
}

/** The floor before the ring, and the walls and piers either side of it. */
function court(s: Spot) {
  const front = RING + 10.95;
  s.use(PAVING).block([-5.9, -1.2, RING - 0.6], [5.9, FLOOR, front - 0.02]);
  // Under the ring itself, out to its wall.
  s.loft([
    Array.from({ length: 13 }, (_, i) => round(-90 + i * 15, 5.6, -1.2)),
    Array.from({ length: 13 }, (_, i) =>
      round(-90 + i * 15, 5.6, FLOOR - 0.004)
    ),
  ]);

  for (const side of [-1, 1]) {
    const span = (a: number, b: number): [number, number] =>
      side < 0 ? [-b, -a] : [a, b];

    const high = FLOOR + 0.92;

    // Low walls that step out from the floor's sides, with seats along them.
    wall(s, span(5.6, 6.15), [RING + 0.8, RING + 2.1], [-1.2, high]);
    wall(s, span(6.15, 6.7), [RING + 1.7, RING + 6.9], [-1.2, high]);
    wall(s, span(5.6, 6.15), [RING + 6.5, RING + 9.3], [-1.2, high]);
    s.use(PALE).block(
      side < 0 ? [-6.15, FLOOR, RING + 2.1] : [5.75, FLOOR, RING + 2.1],
      side < 0
        ? [-5.75, FLOOR + 0.42, RING + 6.5]
        : [6.15, FLOOR + 0.42, RING + 6.5]
    );

    // The piers at the front, with a flat pilaster on each inner side.
    s.use(MARBLE).stack([
      [-1.2, 0.8, 0.98, side * 5.95, RING + 10.05],
      [FLOOR + 3.38, 0.78, 0.96, side * 5.95, RING + 10.05],
    ]);
    s.use(PALE).stack([
      [FLOOR + 3.38, 0.72, 0.9, side * 5.95, RING + 10.05],
      [FLOOR + 3.5, 0.72, 0.9, side * 5.95, RING + 10.05],
    ]);

    // Between them and the steps, two lengths of wall, one lower.
    wall(s, span(3.75, 5.2), [front - 0.62, front], [-1.2, FLOOR + 0.62]);
    wall(s, span(2.1, 3.75), [front - 0.62, front], [-1.2, FLOOR + 0.12]);
  }

  s.use(PALE);

  const rise = (FLOOR - WALK) / 4;

  for (let i = 0; i < 4; i++)
    s.block(
      [-2.1, -0.6, front + i * 0.34 - 0.04],
      [2.1, FLOOR - rise * i - 0.01 * i, front + i * 0.34 + 0.3]
    );
}

/** The walk up, its walls, and the double steps at the bottom. */
function approach(s: Spot) {
  const [top, bottom] = [RING + 12.9, RING + 34.6];

  // Paving that clears the ground all the way down.
  s.use(PATH).block([-3.3, -1.4, 0.2], [3.3, WALK, bottom]);

  for (const side of [-1, 1]) {
    const span = (a: number, b: number): [number, number] =>
      side < 0 ? [-b, -a] : [a, b];

    const high = WALK + 0.62;
    wall(s, span(3.28, 3.68), [top, RING + 26], [-1.6, high]);
    wall(s, span(3.42, 3.82), [RING + 26, bottom], [-2, high - 0.08]);

    // The walls that turn out across the slope, and back.
    wall(s, span(3.68, 6.4), [top, top + 0.42], [-1.4, high]);
    wall(s, span(6.4, 8.95), [top + 0.42, top + 0.84], [-1.8, high - 0.22]);
    wall(s, span(8.53, 8.95), [top - 1.7, top + 0.42], [-1.8, high - 0.36]);

    // Beds beside the path, in two lengths.
    for (const [z0, z1] of [
      [top + 0.3, RING + 22.6],
      [RING + 25.4, RING + 34],
    ]) {
      const [x0, x1] = span(2.2, 3.28);
      s.use(PALE).block([x0, WALK - 0.1, z0], [x1, WALK + 0.16, z1]);
      s.use(EARTH).block(
        [x0 + 0.14, WALK + 0.1, z0 + 0.14],
        [x1 - 0.14, WALK + 0.24, z1 - 0.14]
      );
    }
  }

  // Two flights, either side of a big pier that hides the way down to the tomb.
  const drop = 2.05;
  const steps = 12;
  const run = 0.42;
  s.use(PALE);

  for (let i = 0; i < steps; i++) {
    const y = WALK - (drop * (i + 1)) / steps;
    const z = bottom + i * run;

    for (const side of [-1, 1])
      s.block(
        [side < 0 ? -3.42 : 1.1, -3.2, z - 0.02],
        [side < 0 ? -1.1 : 3.42, y, z + run]
      );
  }

  s.use(MARBLE).block(
    [-1.05, -3.2, bottom + 0.3],
    [1.05, WALK + 0.95, bottom + 1.9]
  );
  s.use(PALE).block(
    [-1.1, WALK + 0.95, bottom + 0.25],
    [1.1, WALK + 1.06, bottom + 1.95]
  );
  s.use(0x3a3a3a).block([-0.5, -3, bottom + 1.88], [0.5, -0.4, bottom + 1.93]);

  // The steps' walls come down in curls.
  for (const x of [-3.62, -1.2, 1.2, 3.62])
    for (let i = 0; i < 4; i++) {
      const z = bottom + (Math.abs(x) > 2 ? 0 : 1.8) + i * 1.18;
      const y = WALK + 0.5 - i * 0.56 - (Math.abs(x) > 2 ? 0 : 0.55);
      const length = Math.min(1.24, RING + 40 - z + 1.2);

      if (length < 0.3) continue;
      s.use(MARBLE).block([x - 0.2, -3.2, z], [x + 0.2, y - 0.09, z + length]);
      s.use(PALE).limb(
        [
          [x, y - 0.12, z, 0.23, 0.12],
          [x, y - 0.12, z + length * 0.72, 0.23, 0.12],
          [x, y - 0.2, z + length + 0.02, 0.23, 0.13],
        ],
        { sides: 8, side: [1, 0, 0] }
      );
    }
}

function medallion(s: Spot) {
  const z = RING - INNER;
  const y = FLOOR + 2.02;
  s.use(BRONZE);

  const disc = (radius: number, at: number) =>
    Array.from({ length: 20 }, (_, i): Vec => {
      const angle = (i / 20) * Math.PI * 2;

      return [Math.sin(angle) * radius, y + Math.cos(angle) * radius, at];
    });

  s.loft([disc(0.44, z - 0.05), disc(0.44, z + 0.06), disc(0.38, z + 0.07)]);
  s.block([-0.36, y - 0.52, z - 0.05], [0.36, y - 0.33, z + 0.06]);
  // Massey in profile, looking left.
  s.use(0x484848);
  s.ball([0.02, y + 0.06, z + 0.08], [0.17, 0.2, 0.06]);
  s.ball([0.05, y - 0.22, z + 0.07], [0.3, 0.14, 0.05]);
}

export const masseyMemorial: Monument = {
  id: "masseyMemorial",
  name: "Massey Memorial",
  site: [1752909.64, 5427983.08, 38.05],
  // The council's own lump of it.
  gone: [
    {
      outline: [
        [4.2, -4.7],
        [6.4, -4.7],
        [6.4, -1.5],
        [4.2, -1.5],
      ],
      high: 5.0,
    },
    {
      outline: [
        [-7.3, -2.3],
        [-5.1, -2.3],
        [-5.1, 0.9],
        [-7.3, 0.9],
      ],
      high: 5.1,
    },
    {
      outline: [
        [-9.3, -17.8],
        [4.1, -17.8],
        [4.1, -9.5],
        [-9.3, -9.5],
      ],
      high: 6.7,
    },
  ],
  clear: 13,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b, { facing: 168 });
    ring(s);
    inscription(s);
    dome(s);
    medallion(s);
    court(s);
    approach(s);

    return finished(b, undefined, 32);
  },
};

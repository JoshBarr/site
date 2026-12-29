import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { curve, finished, Spot } from "./forms";
import type { Monument } from "./types";

// Tripod, Weta Workshop's tribute to film-makers on Courtenay Place, of 2005:
// an old film camera striding along on three jointed legs, all of it cast from
// scrap machinery.
//
// Where its feet stand is from the council's aerial photo of 2025. The legs,
// the camera and the cables are from the Sculpture Trust's photo, one by
// Caswell Images and one of it going up (2005). It's 6 m and a bit high, as
// was reported when it was unveiled.
//
// Each bit of machinery here stands for several, and the light on it at night
// is as bright as it looks in the one photo at dusk.
//
// x is east and z is south.

const LEG = 0x6a6a6a;
const PLATE = 0x767676;
const DARK = 0x4e4e4e;
const METAL = 0x888888;

/** It's lit from the ground. */
const GLOW = 0x2c2c2c;

/** The middle of it, under the camera, and where each foot stands. */
const HUB: Vec = [-0.26, 4.35, 0.55];

const FEET: readonly Vec[] = [
  [0.55, -0.4, -2.15],
  [-4.1, -0.3, 2],
  [1.75, -0.5, 3.3],
];

/** The way the lens points, in degrees from north. */
const LENS = 25;

const between = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function leg(s: Spot, foot: Vec, seed: number) {
  const [dx, dz] = [foot[0] - HUB[0], foot[2] - HUB[2]];
  const reach = Math.hypot(dx, dz);
  const [ux, uz] = [dx / reach, dz / reach];
  const side: Vec = [-uz, 0, ux];

  /** Along the leg as seen from its side: out from the hub, and up. */
  const at = (out: number, y: number, off = 0): Vec => [
    HUB[0] + ux * out + side[0] * off,
    y,
    HUB[2] + uz * out + side[2] * off,
  ];

  const root = at(0.28, 4.3);
  const knee = at(1.05, 5.45);
  const elbow = at(reach * 0.42 + 0.55, 4.75);
  const end: Vec = [...foot];

  const beam = (
    p: Vec,
    q: Vec,
    [w0, d0]: readonly [number, number],
    [w1, d1]: readonly [number, number]
  ) =>
    s.limb(
      [
        [...p, w0, d0],
        [...q, w1, d1],
      ],
      { sides: 4, side: [side[0] + 0, 1e-3, side[2]], round: false }
    );

  s.use(PLATE, GLOW);
  beam(root, knee, [0.24, 0.3], [0.24, 0.32]);
  s.use(LEG, GLOW);
  beam(knee, elbow, [0.27, 0.36], [0.27, 0.33]);
  beam(elbow, end, [0.25, 0.32], [0.17, 0.22]);

  // Its joints, with a boss on each side.
  for (const [p, r] of [
    [root, 0.27],
    [knee, 0.3],
    [elbow, 0.34],
    [between(elbow, end, 0.45), 0.22],
  ] as const) {
    s.use(METAL, GLOW);
    s.bar(
      [p[0] - side[0] * 0.26, p[1], p[2] - side[2] * 0.26],
      [p[0] + side[0] * 0.26, p[1], p[2] + side[2] * 0.26],
      r,
      10
    );
    s.use(DARK, GLOW);
    s.bar(
      [p[0] - side[0] * 0.29, p[1], p[2] - side[2] * 0.29],
      [p[0] + side[0] * 0.29, p[1], p[2] + side[2] * 0.29],
      r * 0.45,
      8
    );
  }

  // Boxes and plates bolted along the long part.
  for (let i = 0; i < 5; i++) {
    const t = 0.12 + i * 0.17;
    const long = 0.05 + ((i * 3 + seed) % 4) * 0.02;
    s.use(i % 2 ? METAL : DARK, GLOW);
    beam(
      between(elbow, end, t),
      between(elbow, end, t + long),
      [0.3 - i * 0.02, 0.37 - i * 0.025],
      [0.29 - i * 0.02, 0.36 - i * 0.025]
    );
  }

  // The piston over the knee, and cables looping down the leg.
  s.use(METAL, GLOW);
  s.bar(at(0.55, 5.7), at(reach * 0.42 + 0.2, 5.35), 0.07, 6);
  s.use(DARK, GLOW);
  s.bar(at(0.6, 5.2), at(0.55, 5.72), 0.06, 5);

  for (const off of [-0.32, 0.32]) {
    const loops: Vec[] = [];

    for (let i = 0; i <= 8; i++) {
      const p = between(elbow, end, i * 0.085);
      loops.push([
        p[0] + side[0] * off - ux * (i % 2) * 0.24,
        p[1] - (i % 2) * 0.1,
        p[2] + side[2] * off - uz * (i % 2) * 0.24,
      ]);
    }

    s.wire(
      curve([at(1.1, 5.3, off * 0.8), at(1.4, 4.95, off), ...loops], 26),
      0.026,
      3
    );
  }

  s.use(METAL, GLOW).block(
    [foot[0] - 0.26, foot[1], foot[2] - 0.26],
    [foot[0] + 0.26, foot[1] + 0.62, foot[2] + 0.26]
  );
}

function camera(b: ModelBuilder) {
  // Here z is out of the lens and x is to the right from in front of it.
  const s = new Spot(b, { at: HUB, facing: LENS });
  s.use(PLATE, GLOW).turned(
    [
      [-0.42, 0.16],
      [-0.3, 0.34],
      [-0.05, 0.44],
      [0.12, 0.42],
      [0.2, 0.26],
    ],
    10
  );
  s.use(METAL, GLOW).turned(
    [
      [0.18, 0.15],
      [0.42, 0.15],
      [0.44, 0.24],
      [0.52, 0.24],
    ],
    10
  );
  s.use(DARK, GLOW).block([-0.27, 0.5, -0.55], [0.27, 1.45, 0.4]);
  s.use(LEG, GLOW).block([-0.31, 0.62, -0.42], [0.31, 1.3, 0.16]);

  // Wheels and dials down both sides.
  for (const [x, y, z, r] of [
    [0, 0.82, -0.2, 0.2],
    [0, 1.16, 0.0, 0.13],
    [0, 0.72, 0.18, 0.14],
    [0, 1.2, -0.36, 0.1],
  ])
    s.use(METAL, GLOW).bar([x - 0.38, y, z], [x + 0.38, y, z], r, 9);

  // The lens, its hood on a ring, and the two reels on top.
  s.use(METAL, GLOW).limb(
    [
      [0, 1.02, 0.36, 0.25],
      [0, 1.02, 0.6, 0.25],
      [0, 1.02, 0.62, 0.19],
      [0, 1.02, 0.98, 0.21],
    ],
    { sides: 12, side: [1, 0, 0], round: false }
  );

  const ring = Array.from({ length: 13 }, (_, i): Vec => {
    const angle = (i / 12) * Math.PI * 2;

    return [Math.cos(angle) * 0.31, 1.02 + Math.sin(angle) * 0.31, 1.2];
  });

  s.use(DARK, GLOW).wire(ring, 0.024);

  for (let i = 0; i < 12; i += 3)
    s.wire(
      [ring[i], [ring[i][0] * 0.66, 1.02 + (ring[i][1] - 1.02) * 0.66, 0.9]],
      0.018,
      3
    );

  for (const [z, y, r] of [
    [-0.42, 1.72, 0.34],
    [0.1, 1.82, 0.3],
  ]) {
    s.use(METAL, GLOW).bar([-0.13, y, z], [0.13, y, z], r, 14);
    s.use(DARK, GLOW).bar([-0.16, y, z], [0.16, y, z], r * 0.62, 10);
    s.use(METAL, GLOW).bar([-0.18, y, z], [0.18, y, z], r * 0.25, 8);
  }

  s.use(DARK, GLOW).wire(
    curve(
      [
        [0.3, 0.9, 0.3],
        [0.5, 0.6, 0.45],
        [0.42, 0.2, 0.4],
        [0.2, 0.05, 0.3],
      ],
      8
    ),
    0.03,
    4
  );
}

export const tripod: Monument = {
  id: "tripod",
  name: "Tripod",
  site: [1749326, 5427056, 4.28],
  clear: 3,
  create() {
    const b = new ModelBuilder();
    const s = new Spot(b);
    FEET.forEach((foot, i) => leg(s, foot, i));
    camera(b);

    return finished(b, undefined, 40);
  },
};

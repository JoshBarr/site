import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { horse, lion, person, type Pose } from "./figures";
import { finished, type Joint, type Level, Spot } from "./forms";
import type { Monument } from "./types";

// The Wellington Cenotaph of 1932: a stepped shaft of marble on a small
// chapel with walls out to its sides, Richard Gross's rider on a horse on top,
// and the two bronze lions of 1952 at the end of its forecourt.
//
// The plan is from the council's aerial photo of 2025 and the height from its
// lidar, which agrees with the 67 feet above the road and the 14 foot bronze
// that the papers gave when it was built. What's on it is from photos on
// Wikimedia Commons: Pseudopanax's of the front and a lion at night (2024),
// Jakob's from its foot (2026), Michal Klajban's of the bronze (2015), Helen
// Robinson's of the south side (2008), and Daderot's of a lion, a badge and a
// relief (2024).
//
// The west end toward the road, which nobody seems to have a good photo of, is
// drawn plain. How far the shaft steps in each time is a guess, the reliefs
// are only figures standing in a row, and the forecourt's steps and planting
// are left out.
//
// It faces the forecourt: x is to the right of whoever's there and z toward
// them, from the shaft's middle.

const MARBLE = 0xb8b8b8;
const PALE = 0xc2c2c2;
const STAIN = 0xa4a4a4;
const JOINT = 0x969696;
const GRANITE = 0x8a8a8a;
const VERDIGRIS = 0x767676;
const BRONZE = 0x3e3e3e;
const DARK = 0x4a4a4a;

/** Floodlit from the forecourt, less as it goes up. */
const flood = (y: number) =>
  Math.round(0x36 - 0x0c * Math.min(Math.max((y - 4) / 14, 0), 1)) * 0x010101;

// Heights over the brick path in front of the door, m.
const FOOT = -2.4;
const WALL = 3.75;
const PIER = 4.1;
const ROOF = 4.9;
const STONE = 15.55;

type Span = readonly [number, number];

/** A length of wall with a coping. */
function wall(s: Spot, x: Span, y: Span, z: Span, hex = MARBLE) {
  s.use(hex, flood(y[1]));
  s.block([x[0], y[0], z[0]], [x[1], y[1], z[1]]);
}

/** Thin lines where its courses meet, on a face looking along +z or ±x. */
function courses(
  s: Spot,
  [from, to]: Span,
  every: number,
  line: (y: number) => readonly [Vec, Vec, Vec]
) {
  s.use(JOINT, 0x101010);

  for (let y = from; y < to; y += every) {
    const [inside, a, b] = line(y);
    s.b.quad(
      s.at(inside),
      s.at(a),
      s.at(b),
      s.at([b[0], b[1] + 0.03, b[2]]),
      s.at([a[0], a[1] + 0.03, a[2]])
    );
  }
}

/** The chapel, pointed toward the road behind, and its walls out to the sides. */
function chapel(s: Spot) {
  const plan = (y: number, inset: number): Vec[] =>
    [
      [3.3 - inset, 2.6],
      [3.3 - inset, -4.25 + inset * 0.4],
      [0.95, -6.25 + inset],
      [-0.95, -6.25 + inset],
      [-3.3 + inset, -4.25 + inset * 0.4],
      [-3.3 + inset, 2.6],
    ].map(([x, z]) => [x, y, z]);

  s.use(GRANITE, 0x101010).loft([plan(FOOT, -0.12), plan(-0.7, -0.12)]);
  s.use(MARBLE, flood(3)).loft([plan(-0.7, 0), plan(4.4, 0)]);
  s.use(PALE, flood(4)).loft([plan(4.4, 0.35), plan(ROOF, 0.35)]);
  // Lower ledges along both sides.
  wall(s, [-3.95, 3.95], [FOOT, 2.35], [-3.5, 1.5]);

  // The front, with the door set back between two piers.
  for (const side of [-1, 1]) {
    const x: Span = side < 0 ? [-3.95, -1.35] : [1.35, 3.95];
    wall(s, x, [-1.2, PIER], [0.9, 3.42]);
    courses(s, [0.55, PIER - 0.2], 0.56, (y) => [
      [0, y, 0],
      [x[0], y, 3.43],
      [x[1], y, 3.43],
    ]);

    const wing: Span = side < 0 ? [-8.1, -3.95] : [3.95, 8.1];
    wall(s, wing, [-1.9, WALL], [1, 2.62]);
    s.use(PALE, flood(4)).block(
      [wing[0] - 0.03, WALL, 0.97],
      [wing[1] + 0.03, WALL + 0.09, 2.65]
    );
    relief(s, side);
    badge(s, [side * 2.62, 2.95, 3.42]);
    badge(new Spot(s.b, turned(side)), [0, 0, 0], false);
  }

  wall(s, [-1.35, 1.35], [-0.6, PIER], [0.9, 3.14]);
  s.use(PALE, flood(4)).block([-2.9, PIER, 1], [2.9, ROOF - 0.12, 2.98]);

  // The door's frames, each inside the last.
  for (const [half, high, out] of [
    [1.12, 3, 3.2],
    [0.88, 2.76, 3.27],
  ]) {
    s.use(PALE, flood(2));
    s.block([-half, 0.4, 3], [-half + 0.2, high, out]);
    s.block([half - 0.2, 0.4, 3], [half, high, out]);
    s.block([-half, high - 0.3, 3], [half, high, out]);
  }

  s.use(DARK).block([-0.66, 0.4, 3.1], [0.66, 2.46, 3.16]);
  s.use(BRONZE, 0x0c0c0c).block([-0.46, 0.42, 3.12], [0.46, 2.3, 3.2]);
  s.use(0x5a5a5a, 0x101010);

  for (const x of [-0.24, 0.24])
    s.block([x - 0.15, 0.7, 3.18], [x + 0.15, 2.1, 3.215]);

  s.use(GRANITE, 0x181818);

  for (let i = 0; i < 3; i++)
    s.block(
      [-1.7 - i * 0.05, -0.7, 3.1],
      [1.7 + i * 0.05, 0.42 - i * 0.16, 3.72 + i * 0.36]
    );
}

const FACING = 83;

/** Where the badge on a side wall's end is, facing along it. */
const turned = (side: number) => {
  const model = new Spot(new ModelBuilder(), { facing: FACING });

  return {
    at: model.at([side * 8.1, 2.8, 1.8]),
    facing: FACING - side * 90,
  };
};

/** Bronze: a bar with the years, over a shield of arms and its stem. */
function badge(s: Spot, [x, y, z]: Vec, arms = true) {
  s.use(BRONZE, 0x080808);
  s.block([x - 0.6, y + 0.28, z - 0.02], [x + 0.6, y + 0.5, z + 0.07]);
  s.block([x - 0.2, y + 0.22, z - 0.02], [x + 0.2, y + 0.58, z + 0.1]);

  const eight = (radius: number, out: number) =>
    Array.from({ length: 8 }, (_, i): Vec => {
      const angle = ((i + 0.5) / 8) * Math.PI * 2;

      return [
        x + Math.sin(angle) * radius,
        y - 0.1 + Math.cos(angle) * radius,
        z + out,
      ];
    });

  s.loft([eight(0.4, -0.02), eight(0.4, 0.05), eight(0.32, 0.07)]);
  s.block([x - 0.08, y - 0.82, z - 0.02], [x + 0.08, y - 0.44, z + 0.05]);

  if (!arms) return;
  s.use(0x565656, 0x0c0c0c);
  s.ball([x - 0.1, y - 0.04, z + 0.07], [0.12, 0.1, 0.07], 6, 3);
  s.bar([x - 0.2, y + 0.16, z + 0.1], [x + 0.18, y - 0.36, z + 0.1], 0.03, 4);
  s.bar(
    [x + 0.16, y + 0.16, z + 0.09],
    [x - 0.12, y - 0.36, z + 0.09],
    0.022,
    4
  );
}

/** A row of figures in a sunk panel: going to the war, and coming home. */
function relief(s: Spot, side: number) {
  const [l, r] = side < 0 ? [-7.4, -4.6] : [4.6, 7.4];
  const z = 2.62;
  s.use(STAIN, 0x1c1c1c).block([l, 1.55, z - 0.1], [r, 3.1, z + 0.006]);
  s.use(PALE, flood(3));

  for (const [a, b] of [
    [
      [l - 0.06, 1.49],
      [r + 0.06, 1.55],
    ],
    [
      [l - 0.06, 3.1],
      [r + 0.06, 3.16],
    ],
    [
      [l - 0.06, 1.49],
      [l, 3.16],
    ],
    [
      [r, 1.49],
      [r + 0.06, 3.16],
    ],
  ])
    s.block([a[0], a[1], z - 0.05], [b[0], b[1], z + 0.03]);

  for (let i = 0; i < 7; i++) {
    const x = l + 0.24 + i * 0.39;
    const lean = [0.05, -0.04, 0.07, 0, -0.06, 0.04, -0.03][i] * side;
    const tall = [1.3, 1.24, 1.36, 1.2, 1.32, 1.05, 1.28][i];
    s.limb(
      [
        [x - lean, 1.6, z, 0.07, 0.02],
        [x, 1.6 + tall * 0.55, z, 0.1, 0.03],
        [x + lean, 1.6 + tall * 0.8, z, 0.12, 0.04],
      ],
      { sides: 5, side: [1, 0, 0], round: false }
    );
    s.ball([x + lean, 1.6 + tall * 0.92, z], [0.065, 0.085, 0.035], 5, 3);
  }
}

/** The shaft, long from front to back, stepping in as it goes up. */
function shaft(s: Spot) {
  const stage = (levels: readonly Level[], hex = MARBLE) => {
    // Split up so that the light on it fades.
    for (let i = 1; i < levels.length; i++) {
      s.use(hex, flood(levels[i][0]));
      s.stack([levels[i - 1], levels[i]]);
    }
  };

  stage([
    [ROOF, 2.3, 3, 0, 0],
    [ROOF + 0.16, 2.3, 3, 0, 0],
    [ROOF + 0.5, 1.96, 2.66, 0, 0],
  ]);
  stage([
    [ROOF + 0.5, 1.9, 2.58],
    [6.05, 1.85, 2.52],
    [6.15, 1.75, 2.42],
  ]);
  s.use(STAIN, 0x202020);

  // The band of little panels round its foot.
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const z = -2.05 + i * 0.82;
      s.block(
        side < 0 ? [-1.92, 5.52, z - 0.32] : [1.85, 5.52, z - 0.32],
        side < 0 ? [-1.85, 5.98, z + 0.32] : [1.92, 5.98, z + 0.32]
      );
    }

  stage([
    [6.15, 1.62, 2.3],
    [8, 1.55, 2.24],
    [9.9, 1.48, 2.18],
  ]);
  stage([
    [9.9, 1.36, 2.04],
    [12, 1.28, 1.98],
    [13.75, 1.21, 1.92],
  ]);
  stage([
    [13.75, 1.1, 1.8],
    [14.8, 1.06, 1.75],
  ]);
  stage([
    [14.8, 0.98, 1.64],
    [STONE, 0.94, 1.6],
  ]);

  // A pilaster up the front and the back, clear of the corners.
  for (const side of [-1, 1])
    stage([
      [6.05, 0.98, 0.2, 0, side * 2.42],
      [9.9, 0.92, 0.2, 0, side * 2.28],
      [13.75, 0.84, 0.2, 0, side * 2.02],
      [15.2, 0.78, 0.2, 0, side * 1.78],
    ]);

  // Its courses, on the broad sides.
  const half = (y: number, table: readonly (readonly [number, number])[]) => {
    const next = table.findIndex(([at]) => at > y);
    const [[y0, w0], [y1, w1]] = [table[next - 1], table[next]];

    return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
  };

  for (const side of [-1, 1])
    for (const [span, wide, deep] of [
      [
        [6.7, 9.8],
        [1.62, 1.48],
        [2.3, 2.18],
      ],
      [
        [10.3, 13.7],
        [1.36, 1.21],
        [2.04, 1.92],
      ],
      [
        [14.2, 14.7],
        [1.1, 1.06],
        [1.8, 1.75],
      ],
    ] as const) {
      const foot = span[0] < 7 ? 6.15 : span[0] < 11 ? 9.9 : 13.75;
      const top = span[0] < 7 ? 9.9 : span[0] < 11 ? 13.75 : 14.8;

      courses(s, span, 0.58, (y) => {
        const x = half(y, [
          [foot, wide[0]],
          [top, wide[1]],
        ]);

        const z = half(y, [
          [foot, deep[0]],
          [top, deep[1]],
        ]);

        return [
          [0, y, 0],
          [side * (x + 0.012), y, -z],
          [side * (x + 0.012), y, z],
        ];
      });
    }

  // The raised panel near its top, on both sides.
  s.use(PALE, flood(13));

  for (const side of [-1, 1])
    s.stack([
      [11.7, 0.07, 0.95, side * 1.3, 0.25],
      [13.6, 0.07, 0.95, side * 1.22, 0.25],
    ]);

  // Three standards with wreaths, held out from the front.
  s.use(BRONZE, 0x0a0a0a);

  for (const x of [-0.62, 0, 0.62]) {
    s.bar([x, 5.15, 2.86], [x, 8.75, 2.72], 0.035, 6);
    s.ball([x, 5.15, 2.86], [0.07, 0.1, 0.07], 6, 4);
    s.limb(
      [
        [x, 8.75, 2.72, 0.06],
        [x, 8.98, 2.71, 0.012],
      ],
      { sides: 6, round: false }
    );
    ringAt(s, [x, 8.45, 2.75], 0.13);
    s.block([x - 0.05, 6.5, 2.4], [x + 0.05, 6.6, 2.8]);
  }
}

/** A wreath, facing the front. */
function ringAt(s: Spot, [x, y, z]: Vec, radius: number) {
  const joints = Array.from({ length: 8 }, (_, i): Joint => {
    const angle = (i / 7) * Math.PI * 2;

    return [
      x + Math.sin(angle) * radius,
      y + Math.cos(angle) * radius,
      z,
      0.03,
    ];
  });

  for (let i = 0; i < 7; i++)
    s.limb([joints[i], joints[i + 1]], {
      sides: 3,
      side: [0, 0, 1],
      round: false,
    });
}

const RIDER: Pose = {
  head: [0.02, 1.52, -0.12],
  look: [0.3, 0.1, 0.9],
  neck: [0.02, 1.34, -0.13],
  chest: [0, 1.16, -0.1],
  waist: [0, 0.95, -0.05],
  hips: [0, 0.8, 0],
  shoulders: [
    [-0.19, 1.27, -0.18],
    [0.19, 1.36, -0.1],
  ],
  elbows: [
    [-0.27, 1.02, -0.02],
    [0.24, 1.62, -0.2],
  ],
  wrists: [
    [-0.2, 0.86, 0.2],
    [0.27, 1.9, -0.22],
  ],
  thighs: [
    [-0.12, 0.8, 0.03],
    [0.12, 0.8, 0.03],
  ],
  knees: [
    [-0.36, 0.66, 0.36],
    [0.36, 0.66, 0.36],
  ],
  ankles: [
    [-0.38, 0.28, 0.14],
    [0.38, 0.28, 0.14],
  ],
  toes: [
    [-0.4, 0.18, 0.3],
    [0.4, 0.18, 0.3],
  ],
};

/** "The Will to Peace": a youth on a winged horse, over the spoils of war. */
function rider(s: Spot, at: Vec) {
  s.use(VERDIGRIS, 0x303030);
  const [x, y, z] = at;
  const base = new Spot(s.b, { at: s.at(at), facing: FACING });
  base.limb(
    [
      [0, 0.04, -1.5, 0.74, 0.2],
      [0, 0.14, -0.7, 0.84, 0.34],
      [0, 0.24, 0.3, 0.82, 0.44],
      [0, 0.4, 1.1, 0.76, 0.5],
      [0, 0.5, 1.6, 0.6, 0.42],
    ],
    { sides: 8, side: [1, 0, 0] }
  );

  // Its wings are small ones, at its heels, and a garland hangs off the rock.
  horse(base, {
    legs: [
      [
        [-0.2, 2.14, 1.0],
        [-0.22, 1.62, 1.1],
        [-0.22, 1.26, 1.26],
        [-0.22, 1.06, 1.36],
      ],
      [
        [0.2, 2.2, 1.0],
        [0.22, 2.06, 1.62],
        [0.22, 1.66, 1.78],
        [0.22, 1.5, 1.58],
      ],
      [
        [-0.22, 1.74, -0.82],
        [-0.24, 1.42, -0.72],
        [-0.24, 1, -1.12],
        [-0.24, 0.62, -0.86],
      ],
      [
        [0.22, 1.7, -0.86],
        [0.24, 1.24, -0.98],
        [0.24, 0.86, -1.36],
        [0.24, 0.5, -1.42],
      ],
    ],
  });

  for (const side of [-1, 1])
    base.limb(
      [
        [side * 0.98, 0.42, 1.3, 0.09],
        [side * 1.06, 0.1, 0.7, 0.13],
        [side * 1.06, -0.12, 0, 0.14],
        [side * 1, 0.05, -0.8, 0.13],
        [side * 0.86, 0.34, -1.4, 0.08],
      ],
      { sides: 7, side: [1, 0, 0] }
    );

  const man = new Spot(s.b, {
    at: s.at([x, y + 1.52, z - 0.18]),
    facing: FACING,
    size: 1.24,
  });

  person(man, RIDER);
  // The wreath he holds against its neck.
  ringAt(
    new Spot(s.b, { at: man.at([-0.18, 0.86, 0.34]), facing: FACING - 60 }),
    [0, 0, 0],
    0.17
  );
}

/** The low granite walls round the beds, and the lions at their ends. */
function forecourt(s: Spot, bronze: ModelBuilder) {
  const rail = (x: Span, z: Span, high: number) => {
    s.use(GRANITE, 0x101010).block([x[0], -1.7, z[0]], [x[1], high, z[1]]);
    s.use(0x949494, 0x141414).block(
      [x[0] - 0.03, high, z[0] - 0.03],
      [x[1] + 0.03, high + 0.12, z[1] + 0.03]
    );
  };

  rail([3.6, 8.1], [6.15, 6.6], 0.86);
  rail([-9.1, -3.1], [6.15, 6.6], 0.86);
  rail([3.55, 4], [6.6, 14.6], 0.62);
  rail([-4, -3.55], [6.6, 14.8], 0.62);

  for (const [x, z, facing] of [
    [4.05, 15.8, 9],
    [-3.85, 15.9, 156],
  ]) {
    const plinth = new Spot(s.b, { at: s.at([x, 0, z]), facing });
    plinth.use(GRANITE, 0x181818).stack([
      [-2, 0.66, 1.3, 0, 0.1],
      [-0.12, 0.66, 1.3, 0, 0.1],
    ]);
    plinth.use(0x969696, 0x1c1c1c).stack([
      [-0.12, 0.58, 1.22, 0, 0.1],
      [0.16, 0.58, 1.22, 0, 0.1],
    ]);

    const beast = new Spot(bronze, {
      at: plinth.at([0, 0.16, -0.78]),
      facing,
    });

    beast.use(0x5e5e5e, 0x141414);
    lion(beast);
  }
}

export const cenotaph: Monument = {
  id: "cenotaph",
  name: "Wellington Cenotaph",
  site: [1748830.9, 5428730.05, 3.65],
  // The council's own lump of it.
  gone: [
    {
      outline: [
        [-6.2, -8.6],
        [4.4, -8.6],
        [4.4, 8.0],
        [-6.2, 8.0],
      ],
      high: 22.9,
    },
  ],
  create() {
    const b = new ModelBuilder();
    const bronze = new ModelBuilder();
    const s = new Spot(b, { facing: FACING });
    chapel(s);
    shaft(s);
    rider(new Spot(bronze, { facing: FACING }), [0, STONE, 0]);
    forecourt(s, bronze);

    return finished(b, bronze);
  },
};

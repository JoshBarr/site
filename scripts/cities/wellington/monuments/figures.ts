import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Joint, Spot } from "./forms";

// Statues, as an armature with the body put on it: each says where its joints
// are, in metres for somebody 1.8 m tall, facing whoever stands in front (+z).
// They read as a figure in the right pose from ten metres off. They aren't
// likenesses.

/** The one on the viewer's left, which is their own right, and the other. */
type Pair = readonly [Vec, Vec];

export interface Pose {
  /** The skull's middle, and the way they look. */
  head: Vec;
  look?: Vec;
  neck: Vec;
  chest: Vec;
  waist: Vec;
  hips: Vec;
  shoulders: Pair;
  elbows: Pair;
  wrists: Pair;
  thighs: Pair;
  knees: Pair;
  ankles: Pair;
  toes: Pair;
}

/** Standing square, arms at their sides. */
export const STANDING: Pose = {
  head: [0, 1.66, 0.02],
  neck: [0, 1.48, -0.02],
  chest: [0, 1.3, 0],
  waist: [0, 1.08, 0],
  hips: [0, 0.94, 0],
  shoulders: [
    [-0.19, 1.43, -0.02],
    [0.19, 1.43, -0.02],
  ],
  elbows: [
    [-0.25, 1.13, -0.03],
    [0.25, 1.13, -0.03],
  ],
  wrists: [
    [-0.26, 0.87, 0.05],
    [0.26, 0.87, 0.05],
  ],
  thighs: [
    [-0.09, 0.9, 0],
    [0.09, 0.9, 0],
  ],
  knees: [
    [-0.1, 0.5, 0.02],
    [0.1, 0.5, 0.02],
  ],
  ankles: [
    [-0.1, 0.09, -0.02],
    [0.1, 0.09, -0.02],
  ],
  toes: [
    [-0.12, 0.03, 0.17],
    [0.12, 0.03, 0.17],
  ],
};

const between = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const joint = ([x, y, z]: Vec, wide: number, deep = wide): Joint => [
  x,
  y,
  z,
  wide,
  deep,
];

/** Which parts to leave out, under a robe or behind something. */
type Part = "legs" | "arms" | "torso" | "head";

export function person(
  s: Spot,
  pose: Pose,
  { without = [], heavy = 1 }: { without?: Part[]; heavy?: number } = {}
) {
  const skip = new Set(without);
  const [l, r] = pose.shoulders;
  const across: Vec = [r[0] - l[0], r[1] - l[1], r[2] - l[2]];
  const k = heavy;

  if (!skip.has("torso"))
    s.limb(
      [
        joint(between(pose.hips, pose.waist, -0.35), 0.135 * k, 0.1 * k),
        joint(pose.hips, 0.17 * k, 0.115 * k),
        joint(pose.waist, 0.14 * k, 0.1 * k),
        joint(pose.chest, 0.185 * k, 0.125 * k),
        joint(between(pose.chest, pose.neck, 0.72), 0.16 * k, 0.095 * k),
        joint(pose.neck, 0.07 * k, 0.065 * k),
      ],
      { sides: 10, side: across }
    );

  if (!skip.has("head")) head(s, pose);

  for (const i of [0, 1] as const) {
    if (!skip.has("arms")) {
      const [a, b, c] = [pose.shoulders[i], pose.elbows[i], pose.wrists[i]];
      s.limb(
        [
          joint(a, 0.07 * k),
          joint(between(a, b, 0.45), 0.058 * k),
          joint(b, 0.042 * k),
          joint(between(b, c, 0.3), 0.046 * k),
          joint(c, 0.028 * k),
        ],
        { sides: 8 }
      );
      // The hand goes on the way the forearm does.
      s.limb(
        [
          joint(between(b, c, 1.02), 0.028, 0.026),
          joint(between(b, c, 1.3), 0.042, 0.028),
          joint(between(b, c, 1.55), 0.022, 0.016),
        ],
        { sides: 5 }
      );
    }

    if (!skip.has("legs")) {
      const [a, b, c] = [pose.thighs[i], pose.knees[i], pose.ankles[i]];
      s.limb(
        [
          joint(a, 0.1 * k),
          joint(between(a, b, 0.4), 0.088 * k),
          joint(b, 0.056 * k),
          joint(between(b, c, 0.32), 0.06 * k),
          joint(c, 0.036 * k),
        ],
        { sides: 8 }
      );
      s.limb(
        [
          joint(between(c, pose.toes[i], -0.25), 0.036, 0.04),
          joint(between(c, pose.toes[i], 0.35), 0.042, 0.046),
          joint(pose.toes[i], 0.044, 0.024),
        ],
        { sides: 5, side: [1, 0, 0] }
      );
    }
  }
}

function head(s: Spot, { head: at, neck, look = [0, 0, 1] }: Pose) {
  s.limb([joint(neck, 0.07, 0.066), joint(between(neck, at, 0.75), 0.056)], {
    sides: 10,
    round: false,
  });
  s.ball(at, [0.082, 0.112, 0.1], 10, 6);

  const forward = (out: number, up: number): Vec => [
    at[0] + look[0] * out,
    at[1] + up + look[1] * out,
    at[2] + look[2] * out,
  ];

  // Jaw, nose and ears are what make it a head and not an egg.
  s.ball(forward(0.02, -0.062), [0.058, 0.064, 0.064], 10, 6);
  s.limb(
    [joint(forward(0.084, 0.026), 0.01), joint(forward(0.098, -0.016), 0.017)],
    { sides: 4 }
  );
}

/** Bones of a horse, forward along z, in metres from the ground under it. */
export interface Gait {
  /** Each leg from its shoulder or stifle to its hoof. */
  legs: Vec[][];
}

/** A stallion's body, neck, head and tail, without its legs' pose. */
export function horse(s: Spot, { legs }: Gait) {
  s.limb(
    [
      joint([0, 1.7, -1.02], 0.3, 0.26),
      joint([0, 1.86, -0.78], 0.41, 0.42),
      joint([0, 2.02, -0.3], 0.38, 0.38),
      joint([0, 2.14, 0.15], 0.4, 0.4),
      joint([0, 2.36, 0.66], 0.38, 0.44),
      joint([0, 2.52, 0.96], 0.27, 0.32),
    ],
    { sides: 12, side: [1, 0, 0] }
  );

  // The neck, arched and deep, with a hogged mane along its crest.
  const crest: Vec[] = [
    [0, 2.42, 0.6],
    [0, 2.86, 0.8],
    [0, 3.2, 1.0],
    [0, 3.38, 1.2],
  ];

  s.limb(
    crest.map((p, i) =>
      joint(p, [0.3, 0.21, 0.15, 0.12][i], [0.5, 0.4, 0.3, 0.19][i])
    ),
    { sides: 10, side: [1, 0, 0] }
  );
  s.limb(
    [
      joint([0, 2.84, 0.4], 0.04, 0.1),
      joint([0, 3.24, 0.62], 0.05, 0.13),
      joint([0, 3.52, 0.9], 0.05, 0.13),
      joint([0, 3.62, 1.2], 0.035, 0.07),
    ],
    { sides: 6, side: [1, 0, 0] }
  );

  // The head, nose drawn in.
  s.limb(
    [
      joint([0, 3.42, 1.18], 0.13, 0.14),
      joint([0, 3.22, 1.32], 0.15, 0.2),
      joint([0, 2.98, 1.42], 0.1, 0.14),
      joint([0, 2.76, 1.42], 0.095, 0.11),
    ],
    { sides: 8, side: [1, 0, 0] }
  );

  for (const x of [-0.08, 0.08])
    s.limb(
      [joint([x, 3.5, 1.16], 0.045, 0.03), joint([x * 1.2, 3.72, 1.24], 0.014)],
      {
        sides: 6,
        round: false,
      }
    );

  for (const leg of legs) {
    const last = leg.length - 1;
    s.limb(
      leg.map((p, i) =>
        joint(
          p,
          [0.2, 0.115, 0.075, 0.065, 0.07][i],
          [0.25, 0.14, 0.08, 0.065, 0.075][i]
        )
      ),
      { sides: 8, side: [1, 0, 0] }
    );
    const [x, y, z] = leg[last];
    s.limb(
      [
        joint([x, y, z], 0.07, 0.075),
        joint([x, y - 0.16, z + 0.05], 0.1, 0.12),
      ],
      { sides: 7, side: [1, 0, 0], round: false }
    );
  }

  s.limb(
    [
      joint([0, 2.02, -1.12], 0.07),
      joint([0, 2.12, -1.36], 0.11),
      joint([0, 1.98, -1.62], 0.14),
      joint([0, 1.62, -1.72], 0.13),
      joint([0, 1.36, -1.66], 0.04),
    ],
    { sides: 8, side: [1, 0, 0] }
  );
}

/** A lion lying with its head up, forward along z from its rump, on a rock. */
export function lion(s: Spot) {
  const x: Vec = [1, 0, 0];
  s.limb(
    [
      joint([0, 0.3, 0.02], 0.17, 0.2),
      joint([0, 0.36, 0.28], 0.25, 0.28),
      joint([0, 0.4, 0.6], 0.22, 0.21),
      joint([0, 0.48, 0.9], 0.25, 0.27),
      joint([0, 0.66, 1.16], 0.25, 0.32),
      joint([0, 0.9, 1.2], 0.2, 0.26),
    ],
    { sides: 10, side: x }
  );

  // The mane, in locks that hang off its crown and down its chest and back.
  s.limb(
    [
      joint([0, 0.72, 1.06], 0.27, 0.27),
      joint([0, 0.95, 1.02], 0.29, 0.27),
      joint([0, 1.18, 1.02], 0.24, 0.21),
      joint([0, 1.31, 1.08], 0.13, 0.13),
    ],
    { sides: 10, side: x }
  );

  for (const [angle, low, long] of [
    [0, 0.6, 0.5],
    [48, 0.66, 0.46],
    [-48, 0.66, 0.46],
    [96, 0.7, 0.44],
    [-96, 0.7, 0.44],
    [142, 0.62, 0.52],
    [-142, 0.62, 0.52],
    [180, 0.56, 0.6],
  ]) {
    const a = (angle * Math.PI) / 180;

    const place = (out: number, y: number): Vec => [
      Math.sin(a) * out,
      y,
      1.04 + Math.cos(a) * out,
    ];

    s.limb(
      [
        joint(place(0.17, low + long), 0.06, 0.05),
        joint(place(0.27, low + long * 0.5), 0.12, 0.08),
        joint(place(0.29, low), 0.04, 0.03),
      ],
      { sides: 5, side: [Math.cos(a), 0, -Math.sin(a)] }
    );
  }

  // Its face, held up, with a heavy muzzle and brow.
  s.ball([0, 1.16, 1.2], [0.155, 0.17, 0.16], 10, 6);
  s.limb(
    [joint([0, 1.13, 1.28], 0.105, 0.1), joint([0, 1.11, 1.42], 0.085, 0.075)],
    { sides: 8, side: x }
  );
  s.ball([0, 0.99, 1.33], [0.07, 0.045, 0.09], 8, 4);

  for (const side of [-1, 1]) {
    s.ball([side * 0.155, 1.31, 1.12], [0.05, 0.06, 0.035], 6, 4);

    s.limb(
      [
        joint([side * 0.18, 0.7, 1.2], 0.13, 0.17),
        joint([side * 0.21, 0.55, 1.44], 0.1, 0.12),
        joint([side * 0.19, 0.42, 1.66], 0.075, 0.08),
        joint([side * 0.18, 0.32, 1.82], 0.08, 0.07),
        joint([side * 0.18, 0.3, 1.94], 0.09, 0.055),
      ],
      { sides: 6, side: x }
    );

    // Haunches, and the hind feet beside them.
    s.ball([side * 0.2, 0.3, 0.3], [0.13, 0.26, 0.28], 8, 4);
    s.limb(
      [
        joint([side * 0.27, 0.09, 0.24], 0.07, 0.06),
        joint([side * 0.27, 0.1, 0.6], 0.075, 0.06),
      ],
      { sides: 6, side: x }
    );
  }

  s.limb(
    [
      joint([0, 0.22, 0], 0.055),
      joint([0.02, 0.1, -0.3], 0.05),
      joint([0.08, 0.04, -0.52], 0.045),
      joint([0.24, 0.04, -0.52], 0.04),
      joint([0.32, 0.05, -0.28], 0.04),
      joint([0.3, 0.14, -0.06], 0.075),
    ],
    { sides: 6, side: [0, 1, 0] }
  );

  // The rock, rising to its paws.
  s.limb(
    [
      joint([0, 0, 0.05], 0.34, 0.08),
      joint([0, 0.03, 0.8], 0.42, 0.13),
      joint([0, 0.08, 1.5], 0.42, 0.2),
      joint([0, 0.1, 1.98], 0.36, 0.18),
    ],
    { sides: 8, side: x }
  );
}

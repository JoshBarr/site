import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";

// What stands in parks and playgrounds, plain as the street's furniture is
// (./furniture.ts). Each is at the origin on the ground, facing north (-z), in
// metres. Play equipment's the usual sorts at the usual sizes, and not measured
// off any here: what the aerial photos show is which sort, where and which way.

const STEEL = 0x3c3c3c;
const DARK = 0x2e2e2e;
const TIMBER = 0x767676;
const PALE = 0xa8a8a8;
const BRIGHT = 0xc2c2c2;
const PANEL = 0x5e5e5e;
const CONCRETE = 0x929292;

/** How high the ground is round something, from where it's been stood, m: level,
 * if nobody says. Only what's long enough to be off it asks. */
export type Under = (x: number, z: number) => number;

const LEVEL: Under = () => 0;

const box = (b: ModelBuilder, [x, y, z]: Vec, [w, h, d]: Vec) =>
  b.box([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2]);

const bar = (
  b: ModelBuilder,
  from: Vec,
  to: Vec,
  radius: number,
  sides = 6
) => {
  b.sides = sides;
  b.cylinder(from, to, radius);
};

/** A line of bars through each of `path`. */
const bent = (b: ModelBuilder, path: Vec[], radius: number, sides = 5) =>
  path.slice(1).forEach((to, i) => bar(b, path[i], to, radius, sides));

const around = (count: number, radius: number, y: number, from = 0): Vec[] =>
  Array.from({ length: count }, (_, i) => {
    const turn = from + (i * 2 * Math.PI) / count;

    return [Math.cos(turn) * radius, y, Math.sin(turn) * radius];
  });

/** A frame `high` and as long as `seats` need, and its legs. */
function swingFrame(b: ModelBuilder, long: number, high: number) {
  b.use(STEEL);
  bar(b, [-long / 2, high, 0], [long / 2, high, 0], 0.05);

  for (const x of [-long / 2, long / 2])
    for (const z of [-1.1, 1.1]) bar(b, [x, high, 0], [x, 0, z], 0.045);
}

function swings(b: ModelBuilder, size: number) {
  const seats = Math.max(1, Math.round(size < 1.5 ? 2 : size));
  const long = seats * 1.35 + 0.5;
  swingFrame(b, long, 2.4);

  for (let i = 0; i < seats; i++) {
    const x = (i - (seats - 1) / 2) * 1.35;
    b.use(DARK);

    for (const s of [-0.22, 0.22])
      bar(b, [x + s, 2.4, 0], [x + s, 0.5, 0], 0.012, 3);
    box(b, [x, 0.46, 0], [0.48, 0.04, 0.18]);
  }
}

/** A basket for several, on one frame. */
function nest(b: ModelBuilder) {
  swingFrame(b, 3, 2.5);
  b.use(DARK);
  const ring = around(10, 0.6, 0.55);
  bent(b, [...ring, ring[0]], 0.045, 4);

  for (const i of [1, 4, 6, 9])
    bar(b, ring[i], [Math.sign(ring[i][0]) * 0.5, 2.5, 0], 0.014, 3);
  b.use(PANEL);
  b.polygon(
    [0, -1, 0],
    ring.map(([x, , z]): Vec => [x, 0.5, z])
  );
}

/** A chute from `high` up, going away to the north, to the ground there. */
function chute(b: ModelBuilder, at: Vec, high: number, under = LEVEL) {
  const wide = 0.5;
  const long = high * 1.55;
  const over = (z: number) => under(at[0], at[2] + z) - at[1];
  // It goes down, whatever the ground does.
  const foot = Math.min(over(-long), high - 0.9);

  const bed = [
    [0, high],
    [-0.35, high - 0.03],
    [-long * 0.82, foot + 0.36],
    [-long, foot + 0.3],
  ];

  b.use(BRIGHT);

  for (let i = 1; i < bed.length; i++) {
    const [[z0, y0], [z1, y1]] = [bed[i - 1], bed[i]];

    const across = (x: number, up = 0): [Vec, Vec] => [
      [at[0] + x, at[1] + y0 + up, at[2] + z0],
      [at[0] + x, at[1] + y1 + up, at[2] + z1],
    ];

    const [[a, d], [p, q]] = [across(-wide / 2), across(wide / 2)];
    b.quad([at[0], at[1] + y1 - 5, at[2] + z1], a, p, q, d);
    b.quad([at[0], at[1] + y0 + 5, at[2] + z0], a, p, q, d);

    for (const side of [-wide / 2, wide / 2]) {
      const [[e, f], [g, h]] = [across(side), across(side, 0.16)];
      b.quad([at[0], e[1], e[2]], e, f, h, g);
      b.quad([at[0] + side * 9, e[1], e[2]], e, f, h, g);
    }
  }
}

/** One on its own, with a ladder. */
function slide(b: ModelBuilder, size: number, under = LEVEL) {
  const high = size > 1 ? size : 1.5;
  chute(b, [0, 0, 0], high, under);
  b.use(STEEL);

  for (const x of [-0.27, 0.27]) {
    bar(
      b,
      [x, Math.min(under(x, 0.75), high - 0.4), 0.75],
      [x, high, 0.05],
      0.03,
      4
    );
    bar(b, [x, high, 0.05], [x, high + 0.7, 0], 0.022, 4);
    bar(b, [x, high + 0.7, 0], [x, high, -0.5], 0.022, 4);
  }

  const rungs = Math.floor(high / 0.28);

  for (let i = 1; i <= rungs; i++) {
    const t = i / (rungs + 0.4);
    box(b, [0, high * t, 0.75 - 0.7 * t], [0.54, 0.03, 0.1]);
  }

  // Halfway down the chute, to the middle of it.
  const post = -high * 0.9;
  const foot = Math.min(under(0, -high * 1.55), high - 0.9);
  b.use(STEEL);
  bar(
    b,
    [0, under(0, post), post],
    [0, high * 0.42 + foot * 0.55, post],
    0.03,
    4
  );
}

/**
 * Decks on posts with a slide, a net and a ladder off them: `size` is how many
 * decks, in a row to the east.
 */
function tower(b: ModelBuilder, size: number, under = LEVEL) {
  const count = Math.max(1, Math.min(4, Math.round(size)));
  const [wide, apart] = [1.3, 2.9];
  const middle = ((count - 1) * apart) / 2;
  const sides = [-wide / 2, wide / 2];

  // Its decks are as high as they should be over the highest ground that's under
  // one, and their posts go down to what there is.
  const up = Math.max(
    0,
    ...Array.from({ length: count }, (_, i) => i * apart - middle).flatMap(
      (x) => sides.flatMap((dx) => sides.map((dz) => under(x + dx, dz)))
    )
  );

  for (let i = 0; i < count; i++) {
    const x = i * apart - middle;
    const deck = up + (i % 2 ? 1.05 : 1.5);
    const roof = i % 2 === 0;
    b.use(TIMBER);

    for (const dx of sides)
      for (const dz of sides) {
        const foot = Math.min(under(x + dx, dz), up);
        const head = roof ? up + 3.05 : deck + 0.95;
        box(b, [x + dx, foot, dz], [0.1, head - foot, 0.1]);
      }

    b.use(PANEL);
    box(b, [x, deck - 0.06, 0], [wide, 0.08, wide]);

    // Panels on the two sides nothing's joined to.
    b.use(PALE);

    for (const dz of i ? [wide / 2, -wide / 2] : [wide / 2])
      box(b, [x, deck + 0.1, dz], [wide - 0.16, 0.66, 0.05]);

    if (roof) {
      const top: Vec = [x, up + 3.75, 0];
      const r = wide / 2 + 0.18;

      const eaves: Vec[] = [
        [x - r, up + 3, -r],
        [x + r, up + 3, -r],
        [x + r, up + 3, r],
        [x - r, up + 3, r],
      ];

      b.use(0x4e4e4e);
      eaves.forEach((own, k) => {
        const next = eaves[(k + 1) % 4];
        b.triangle([x, up, 0], own, next, top);
        b.triangle([x, up + 9, 0], own, next, top);
      });
    }

    if (i < count - 1) {
      // A bridge across to the next one.
      const next = up + ((i + 1) % 2 ? 1.05 : 1.5);
      const [from, to] = [x + wide / 2, x + apart - wide / 2];
      b.use(TIMBER);
      b.loft(
        [
          [from, deck],
          [(from + to) / 2, (deck + next) / 2 - 0.12],
          [to, next],
        ].map(([at, y]): Vec[] => [
          [at, y - 0.05, -0.42],
          [at, y, -0.42],
          [at, y, 0.42],
          [at, y - 0.05, 0.42],
        ])
      );
      b.use(DARK);

      for (const dz of [-0.45, 0.45])
        for (const up of [0.45, 0.85])
          bar(b, [from, deck + up, dz], [to, next + up, dz], 0.018, 3);
    }
  }

  chute(b, [-middle, 0, -wide / 2], up + 1.5, under);

  // A net up to the far end.
  const [x, high] = [middle + wide / 2, up + (count % 2 ? 1.5 : 1.05)];
  const low = (z: number) => Math.min(under(x + 1.15, z), high - 0.5);
  b.use(DARK);

  for (let k = 0; k <= 4; k++) {
    const z = (k / 4 - 0.5) * 1.1;
    bar(b, [x, high, z], [x + 1.15, low(z), z], 0.015, 3);
    const t = k / 4.5;

    const rung = (side: number): Vec => [
      x + 1.15 * t,
      high + (low(side) - high) * t,
      side,
    ];

    bar(b, rung(-0.55), rung(0.55), 0.015, 3);
  }
}

/** Ropes from a mast to a ring round it. */
function climber(b: ModelBuilder, size: number) {
  const high = size > 1.5 ? size : 3.6;
  const reach = high * 0.72;
  b.use(STEEL);
  bar(b, [0, 0, 0], [0, high + 0.12, 0], 0.07);
  b.use(DARK);
  const sides = 6;
  const levels = [0.06, 0.25, 0.46, 0.68, 0.88];

  const rings = levels.map((t) =>
    around(sides, reach * (1 - t), high * t, Math.PI / 6)
  );

  for (const ring of rings) bent(b, [...ring, ring[0]], 0.018, 3);

  for (let i = 0; i < sides; i++)
    bent(b, [...rings.map((ring) => ring[i]), [0, high, 0]], 0.02, 3);
}

/** Half a ball of bars. */
function dome(b: ModelBuilder, size: number) {
  const r = size > 1 ? size : 1.9;
  b.use(STEEL);

  const rings = [0, 0.38, 0.75].map((t, i) =>
    around(8, r * Math.cos(t * 1.35), r * Math.sin(t * 1.35) * 0.95, i * 0.39)
  );

  rings.forEach((ring, k) => {
    if (k) bent(b, [...ring, ring[0]], 0.024, 4);

    ring.forEach((p, i) => {
      const next = rings[k + 1];

      if (!next) return bar(b, p, [0, r * 0.98, 0], 0.024, 4);
      bar(b, p, next[i], 0.024, 4);
      bar(b, p, next[(i + 7) % 8], 0.024, 4);
    });
  });
}

function rocker(b: ModelBuilder) {
  b.use(DARK);
  b.sides = 6;
  b.cylinder([0, 0, 0], [0, 0.4, 0], 0.09);
  b.use(PALE);
  box(b, [0, 0.4, 0], [0.24, 0.34, 0.85]);
  box(b, [0, 0.74, -0.3], [0.22, 0.22, 0.2]);
  b.use(STEEL);
  bar(b, [-0.26, 0.86, -0.2], [0.26, 0.86, -0.2], 0.018, 4);
}

function seesaw(b: ModelBuilder) {
  b.use(STEEL);
  box(b, [0, 0, 0], [0.16, 0.55, 0.16]);
  b.use(PALE);
  b.loft(
    [
      [-1.7, 0.82],
      [1.7, 0.38],
    ].map(([z, y]): Vec[] => [
      [-0.11, y, z],
      [0.11, y, z],
      [0.11, y + 0.07, z],
      [-0.11, y + 0.07, z],
    ])
  );
  b.use(STEEL);

  for (const [z, y] of [
    [-1.3, 0.84],
    [1.3, 0.5],
  ]) {
    bar(b, [0, y, z], [0, y + 0.3, z], 0.02, 4);
    bar(b, [-0.22, y + 0.3, z], [0.22, y + 0.3, z], 0.02, 4);
  }
}

/** A roundabout. */
function spinner(b: ModelBuilder, size: number) {
  const r = size > 1 ? size / 2 : 0.95;
  b.use(PANEL);
  b.loft([around(12, r, 0.1), around(12, r, 0.18)]);
  b.use(STEEL);
  bar(b, [0, 0, 0], [0, 0.95, 0], 0.05);

  for (const [x, , z] of around(4, r * 0.85, 0))
    bent(
      b,
      [
        [x, 0.18, z],
        [x, 0.85, z],
        [0, 0.92, 0],
      ],
      0.022,
      4
    );
}

function monkeyBars(b: ModelBuilder, size: number) {
  const long = size > 1.5 ? size : 3.2;
  b.use(STEEL);

  for (const x of [-0.42, 0.42]) {
    bar(b, [x, 2.1, -long / 2], [x, 2.1, long / 2], 0.03, 4);

    for (const z of [-long / 2, long / 2])
      bar(b, [x, 0, z], [x, 2.1, z], 0.04, 5);
  }

  const rungs = Math.round(long / 0.35);

  for (let i = 1; i < rungs; i++) {
    const z = (i / rungs - 0.5) * long;
    bar(b, [-0.42, 2.1, z], [0.42, 2.1, z], 0.018, 4);
  }
}

/** A flying fox going north from the origin, `size` m long. */
function zipline(b: ModelBuilder, size: number) {
  const long = size > 5 ? size : 25;
  b.use(TIMBER);

  for (const [z, high] of [
    [0, 3.5],
    [-long, 3.1],
  ])
    for (const x of [-1.1, 1.1]) bar(b, [x, 0, z], [x * 0.1, high, z], 0.08);
  b.use(DARK);
  bent(
    b,
    [
      [0, 3.4, 0],
      [0, 2.75, -long * 0.55],
      [0, 3, -long],
    ],
    0.014,
    3
  );
  bar(b, [0, 3.05, -long * 0.3], [0, 0.75, -long * 0.3], 0.014, 3);
  box(b, [0, 0.7, -long * 0.3], [0.32, 0.06, 0.32]);
  b.use(TIMBER);
  box(b, [0, 0, 1.3], [1.6, 0.8, 1.6]);
}

/** Pull up bars, for exercise. */
function bars(b: ModelBuilder) {
  b.use(STEEL);

  for (const [x, high] of [
    [-1.3, 2.4],
    [0, 2.4],
    [1.3, 1.9],
  ])
    bar(b, [x, 0, 0], [x, high, 0], 0.045, 5);
  bar(b, [-1.3, 2.35, 0], [0, 2.35, 0], 0.022, 4);
  bar(b, [0, 1.85, 0], [1.3, 1.85, 0], 0.022, 4);
  b.use(TIMBER);
  box(b, [0.4, 0.4, 1.2], [1.6, 0.06, 0.34]);
  box(b, [0.4, 0, 1.2], [0.1, 0.4, 0.3]);
}

/** A backboard and hoop, its face over the court to the north. */
function hoop(b: ModelBuilder) {
  b.use(STEEL);
  bent(
    b,
    [
      [0, 0, 0.9],
      [0, 2.7, 0.9],
      [0, 3.1, 0.1],
    ],
    0.06
  );
  b.use(BRIGHT);
  box(b, [0, 2.9, 0.03], [1.8, 1.05, 0.05]);
  b.use(DARK);
  const ring = around(8, 0.23, 3.05).map(([x, y, z]): Vec => [x, y, z - 0.26]);
  bent(b, [...ring, ring[0]], 0.014, 3);
}

/** A netball post. */
function ringPost(b: ModelBuilder) {
  b.use(BRIGHT);
  bar(b, [0, 0, 0], [0, 3.05, 0], 0.045);
  b.use(DARK);
  const ring = around(8, 0.19, 3.05).map(([x, y, z]): Vec => [x, y, z - 0.34]);
  bent(b, [...ring, ring[0]], 0.014, 3);
  bar(b, [0, 3.05, 0], [0, 3.05, -0.15], 0.014, 3);
}

/** Football's goal, its mouth to the north and its net behind. `size` is its
 * width. */
function goal(b: ModelBuilder, size: number) {
  const wide = size > 1 ? size : 7.32;
  const high = wide / 3;
  const [deep, x] = [high * 0.75, wide / 2];
  b.use(0xd8d8d8);
  bent(
    b,
    [
      [-x, 0, 0],
      [-x, high, 0],
      [x, high, 0],
      [x, 0, 0],
    ],
    0.06,
    6
  );
  b.use(PALE);

  for (const s of [-x, x]) {
    bent(
      b,
      [
        [s, high, 0],
        [s, high * 0.92, deep * 0.4],
        [s, 0, deep],
        [s, 0, 0],
      ],
      0.025,
      4
    );
  }

  bar(b, [-x, 0, deep], [x, 0, deep], 0.025, 4);

  // The net's only a few of its cords.
  b.use(0x8c8c8c);
  const cords = Math.round(wide / 0.9);

  for (let i = 1; i < cords; i++) {
    const at = (i / cords - 0.5) * wide;
    bent(
      b,
      [
        [at, high, 0],
        [at, high * 0.92, deep * 0.4],
        [at, 0, deep],
      ],
      0.01,
      3
    );
  }

  for (const t of [0.25, 0.5, 0.75])
    bar(
      b,
      [-x, high * 0.92 * t, deep - deep * 0.6 * t],
      [x, high * 0.92 * t, deep - deep * 0.6 * t],
      0.01,
      3
    );
}

/**
 * A net across from one post to another, `size` m long and `high`, seen from
 * the north. Only some of its cords are there, and the tape along the top.
 */
function netting(b: ModelBuilder, long: number, low: number, high: number) {
  b.use(STEEL);

  for (const x of [-long / 2, long / 2])
    bar(b, [x, 0, 0], [x, high + 0.04, 0], 0.045);
  b.use(BRIGHT);
  box(b, [0, high - 0.06, 0], [long, 0.06, 0.02]);
  b.use(DARK);
  const cords = Math.round(long / 0.45);

  for (let i = 1; i < cords; i++) {
    const x = (i / cords - 0.5) * long;
    bar(b, [x, low, 0], [x, high, 0], 0.008, 3);
  }

  for (let y = low; y < high - 0.1; y += 0.22)
    bar(b, [-long / 2, y, 0], [long / 2, y, 0], 0.008, 3);
}

const net = (b: ModelBuilder, size: number) =>
  netting(b, size > 2 ? size : 12.8, 0.04, 0.95);

const highNet = (b: ModelBuilder, size: number) =>
  netting(b, size > 2 ? size : 10, 1.45, 2.4);

/** Cricket nets: a lane `size` m long to the north and south, netted over. */
function cage(b: ModelBuilder, size: number) {
  const long = size > 5 ? size : 20;
  const [x, high] = [1.83, 3];
  const bays = Math.max(2, Math.round(long / 3.5));
  b.use(STEEL);

  for (let i = 0; i <= bays; i++) {
    const z = (i / bays - 0.5) * long;
    bent(
      b,
      [
        [-x, 0, z],
        [-x, high, z],
        [x, high, z],
        [x, 0, z],
      ],
      0.035,
      5
    );
  }

  b.use(0x5a5a5a);

  // A few cords of each side and the top.
  for (const t of [0.15, 1, 2, 3])
    for (const s of [-x, x])
      bar(b, [s, t, -long / 2], [s, t, long / 2], 0.012, 3);

  for (const s of [-x / 2, 0, x / 2])
    bar(b, [s, high, -long / 2], [s, high, long / 2], 0.012, 3);
}

/** Rugby's posts, `size` high. */
function posts(b: ModelBuilder, size: number) {
  const high = size > 3 ? size : 9;
  b.use(0xd8d8d8);

  for (const x of [-2.8, 2.8]) {
    bar(b, [x, 0, 0], [x, high, 0], 0.055);
    b.use(PANEL);
    box(b, [x, 0, 0], [0.34, 1.8, 0.34]);
    b.use(0xd8d8d8);
  }

  bar(b, [-2.8, 3, 0], [2.8, 3, 0], 0.05);
}

/** A mast of lamps over a field, `size` high, that isn't lit. */
function floodlight(b: ModelBuilder, size: number) {
  const high = size > 4 ? size : 16;
  b.use(0x8a8a8a);
  b.sides = 8;
  b.loft(
    [
      [0, 0.17],
      [high, 0.08],
    ].map(([y, r]) => around(8, r, y))
  );
  box(b, [0, high - 0.5, 0], [2.4, 0.1, 0.1]);
  b.use(DARK);

  for (const x of [-0.9, -0.3, 0.3, 0.9]) {
    b.box([x - 0.24, high - 0.42, -0.3], [x + 0.24, high + 0.06, 0]);
    b.use(BRIGHT);
    b.quad(
      [x, high - 0.2, 0],
      [x - 0.2, high - 0.38, -0.31],
      [x + 0.2, high - 0.38, -0.31],
      [x + 0.2, high + 0.02, -0.31],
      [x - 0.2, high + 0.02, -0.31]
    );
    b.use(DARK);
  }
}

/** A path's lamp. */
function lamp(b: ModelBuilder, size: number) {
  const high = size > 2 ? size : 4.2;
  b.use(STEEL);
  bar(b, [0, 0, 0], [0, high, 0], 0.05);
  b.use(DARK);
  b.loft([around(8, 0.1, high), around(8, 0.27, high + 0.16)]);
  b.use(0x9a9a9a, 0xffffff);
  b.loft([around(8, 0.16, high - 0.1), around(8, 0.16, high)]);
}

/** Somewhere to sit out of the rain, `size` m wide, open to the north. */
function shelter(b: ModelBuilder, size: number) {
  const wide = size > 1.5 ? size : 4;
  const deep = Math.min(wide * 0.8, 3.6);
  b.use(TIMBER);

  for (const x of [-wide / 2 + 0.2, wide / 2 - 0.2])
    for (const z of [-deep / 2 + 0.2, deep / 2 - 0.2])
      box(b, [x, 0, z], [0.14, 2.3, 0.14]);
  b.use(0x585858);
  const [x, z] = [wide / 2 + 0.25, deep / 2 + 0.25];
  b.prism(
    [
      [-x, 2.3],
      [0, 3],
      [x, 2.3],
      [x, 2.38],
      [0, 3.09],
      [-x, 2.38],
    ].map(([a, y]): [number, number] => [a, y]),
    -z,
    z
  );
  b.use(CONCRETE);
  box(b, [0, -0.1, 0], [wide + 0.2, 0.16, deep + 0.2]);
}

/** A shade sail on four posts, `size` m between them: two corners high and two
 * low, and its edges drawn in. */
function sail(b: ModelBuilder, size: number) {
  const half = (size > 2 ? size : 6) / 2;
  const [high, low, cells] = [3.9, 2.8, 4];
  b.use(STEEL);

  for (const [x, z] of [
    [-1, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
  ]) {
    const top = x * z > 0 ? high : low;
    bar(
      b,
      [x * (half + 0.35), 0, z * (half + 0.35)],
      [x * (half + 0.35), top + 0.15, z * (half + 0.35)],
      0.06
    );
  }

  const at = (i: number, j: number): Vec => {
    const [u, v] = [(i / cells) * 2 - 1, (j / cells) * 2 - 1];
    const pulled = 0.12 * half;

    return [
      u * (half - pulled * (1 - v * v)),
      (high + low) / 2 + ((high - low) / 2) * u * v,
      v * (half - pulled * (1 - u * u)),
    ];
  };

  b.use(0x8c8c8c);

  for (let i = 0; i < cells; i++)
    for (let j = 0; j < cells; j++) {
      const corners = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      b.polygon([0, 0, 0], corners);
      b.polygon([0, 9, 0], corners);
    }
}

/** Posts and beams with laths across them, `size` m square, and no roof. */
function pergola(b: ModelBuilder, size: number) {
  const half = (size > 2 ? size : 4) / 2;
  const laths = Math.max(3, Math.round((half * 2) / 0.7));
  b.use(TIMBER);

  for (const x of [-half, half]) {
    for (const z of [-half, half]) box(b, [x, 0, z], [0.14, 2.3, 0.14]);
    box(b, [x, 2.3, 0], [0.09, 0.19, half * 2 + 0.8]);
  }

  for (let i = 0; i <= laths; i++)
    box(
      b,
      [0, 2.49, ((i / laths) * 2 - 1) * half],
      [half * 2 + 0.8, 0.12, 0.06]
    );
}

function bbq(b: ModelBuilder) {
  b.use(CONCRETE);
  box(b, [0, 0, 0], [1.5, 0.84, 0.8]);
  b.use(BRIGHT);
  box(b, [0, 0.84, 0], [1.6, 0.05, 0.9]);
  b.use(DARK);
  box(b, [0, 0.89, 0], [0.9, 0.02, 0.5]);
}

/** A board on two posts, with nothing on it. */
function board(b: ModelBuilder) {
  b.use(TIMBER);

  for (const x of [-0.6, 0.6]) box(b, [x, 0, 0], [0.09, 1.7, 0.09]);
  b.use(0x6c6c6c);
  box(b, [0, 0.75, -0.06], [1.25, 0.9, 0.04]);
}

/** A farm gate, `size` m wide, shut. */
function gate(b: ModelBuilder, size: number) {
  const wide = size > 1.1 ? size : 3.6;
  const x = wide / 2;
  b.use(TIMBER);

  for (const s of [-x - 0.1, x + 0.1]) box(b, [s, 0, 0], [0.16, 1.35, 0.16]);
  b.use(PALE);

  for (const y of [0.2, 0.42, 0.66, 0.9, 1.12])
    bar(b, [-x, y, 0], [x, y, 0], 0.022, 4);

  for (const s of [-x, 0, x]) bar(b, [s, 0.2, 0], [s, 1.12, 0], 0.025, 4);
  bar(b, [-x, 0.2, 0], [x, 1.12, 0], 0.02, 4);
}

/** Rows of benches going up to the south, `size` m long. */
function bleachers(b: ModelBuilder, size: number) {
  const long = size > 2 ? size : 8;

  for (let row = 0; row < 4; row++) {
    b.use(PALE);
    box(b, [0, 0.42 + row * 0.4, row * 0.75], [long, 0.05, 0.3]);
    b.use(STEEL);

    for (let k = 0; k <= Math.round(long / 2.5); k++) {
      const x = (k / Math.round(long / 2.5) - 0.5) * (long - 0.3);
      box(b, [x, 0, row * 0.75], [0.07, 0.42 + row * 0.4, 0.07]);
    }
  }
}

/** A cricket field's white screen, `size` m wide. */
function screen(b: ModelBuilder, size: number) {
  const wide = size > 2 ? size : 7;
  b.use(0xd4d4d4);
  box(b, [0, 0.4, 0], [wide, 3.6, 0.06]);
  b.use(STEEL);

  for (const x of [-wide / 2 + 0.5, wide / 2 - 0.5]) {
    bar(b, [x, 0, 0.9], [x, 3.4, 0.05], 0.04, 4);
    box(b, [x, 0, 0], [0.12, 0.4, 2]);
  }
}

/** A rock, `size` m across. No two sizes are the same shape. */
function boulder(b: ModelBuilder, size: number) {
  const r = (size > 0.3 ? size : 1.2) / 2;
  b.use(0x868686);

  const ring = (y: number, k: number, seed: number) =>
    Array.from({ length: 7 }, (_, i): Vec => {
      const turn = (i * 2 * Math.PI) / 7;
      const own = r * k * (0.85 + 0.15 * Math.sin(i * 2.7 + seed + size * 9));

      return [Math.cos(turn) * own, y * r, Math.sin(turn) * own];
    });

  b.loft([ring(-0.4, 0.95, 1), ring(0.35, 1, 2), ring(0.85, 0.55, 4)]);
}

/** A fallen trunk to climb along, `size` m long. */
function log(b: ModelBuilder, size: number) {
  const long = size > 1 ? size : 3.5;
  b.use(TIMBER);
  bar(b, [-long / 2, 0.24, 0], [long / 2, 0.22, 0], 0.24, 8);
}

/** A planter box, `size` m a side, without what's in it. */
function planter(b: ModelBuilder, size: number) {
  const r = (size > 0.4 ? size : 1.4) / 2;
  b.use(TIMBER);
  box(b, [0, 0, 0], [r * 2, 0.45, r * 2]);
  b.use(0x3e3e3e);
  box(b, [0, 0.45, 0], [r * 2 - 0.16, 0.02, r * 2 - 0.16]);
}

/** A plain stone with a plaque, `size` m high: a memorial that's only that. */
function stone(b: ModelBuilder, size: number) {
  const high = size > 0.4 ? size : 1.1;
  b.use(CONCRETE);
  box(b, [0, 0, 0], [high * 0.95, 0.14, high * 0.75]);
  b.use(0x7e7e7e);
  b.loft(
    [
      [0.14, 0.34],
      [high, 0.26],
    ].map(([y, k]): Vec[] => [
      [-high * k, y, -high * k * 0.7],
      [high * k, y, -high * k * 0.7],
      [high * k, y, high * k * 0.7],
      [-high * k, y, high * k * 0.7],
    ])
  );
}

/** A quarter pipe going up to the south, `size` high. */
function ramp(b: ModelBuilder, size: number) {
  const high = size > 0.3 ? size : 1.2;
  const wide = 3.6;
  const r = high * 1.5;
  const end = Math.acos(1 - high / r);

  const curve = Array.from({ length: 7 }, (_, i) => {
    const turn = (end * i) / 6;

    return [Math.sin(turn) * r, r - Math.cos(turn) * r] as const;
  });

  const back = curve.at(-1)![0] + 1;
  b.use(CONCRETE);

  for (let i = 1; i < curve.length; i++) {
    const [[z0, y0], [z1, y1]] = [curve[i - 1], curve[i]];
    b.quad(
      [0, -9, z0 + 4],
      [-wide / 2, y0, z0],
      [wide / 2, y0, z0],
      [wide / 2, y1, z1],
      [-wide / 2, y1, z1]
    );

    for (const x of [-wide / 2, wide / 2])
      b.quad([0, y0, z0], [x, 0, z0], [x, 0, z1], [x, y1, z1], [x, y0, z0]);
  }

  b.box([-wide / 2, 0, curve.at(-1)![0]], [wide / 2, high, back]);
  b.use(STEEL);
  bar(
    b,
    [-wide / 2, high, curve.at(-1)![0]],
    [wide / 2, high, curve.at(-1)![0]],
    0.035,
    5
  );
}

/** A low block to skate along, `size` m long. */
function ledge(b: ModelBuilder, size: number) {
  const long = size > 1 ? size : 3;
  b.use(CONCRETE);
  box(b, [0, 0, 0], [long, 0.42, 0.7]);
  b.use(STEEL);
  box(b, [0, 0.4, -0.33], [long, 0.04, 0.05]);
}

/** And a bar to. */
function rail(b: ModelBuilder, size: number) {
  const long = size > 1 ? size : 4;
  b.use(STEEL);
  bar(b, [-long / 2, 0.42, 0], [long / 2, 0.42, 0], 0.03, 5);

  for (const x of [-long / 2 + 0.3, 0, long / 2 - 0.3])
    bar(b, [x, 0, 0], [x, 0.42, 0], 0.028, 4);
}

export const PARK = {
  swings,
  nest,
  slide,
  tower,
  climber,
  dome,
  rocker,
  seesaw,
  spinner,
  monkeyBars,
  zipline,
  bars,
  hoop,
  ringPost,
  net,
  highNet,
  cage,
  goal,
  posts,
  floodlight,
  lamp,
  shelter,
  sail,
  pergola,
  bbq,
  board,
  gate,
  bleachers,
  screen,
  boulder,
  log,
  planter,
  stone,
  ramp,
  ledge,
  rail,
} satisfies Record<
  string,
  (b: ModelBuilder, size: number, under?: Under) => void
>;

/** What's big enough to be seen across a field, and not only across the road. */
export const LARGE: readonly string[] = [
  "swings",
  "nest",
  "slide",
  "tower",
  "climber",
  "dome",
  "monkeyBars",
  "zipline",
  "hoop",
  "ringPost",
  "cage",
  "goal",
  "posts",
  "floodlight",
  "shelter",
  "sail",
  "pergola",
  "bleachers",
  "screen",
  "ramp",
  "boulder",
];

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { beam } from "./faces";
import { type Place, sub, unit } from "./plan";
import { type Look, PaneBuilder, type Station } from "./shapes";
import { sign, widthOf } from "./letters";
import type { Civic } from "./types";

// The R. A. Vance Stand at the Basin Reserve (1980): two tiers of seats on a
// curve under seven steep gables, with a gallery hung from the roof.
//
// The council's 2022 model has its shape: the roofs, both slopes the seats
// are on and the wall between them. The rest is off one of Naylor Love's
// photos, taken along it from the south-west at dusk once they'd repainted it
// (2017), and others from the air over its back with it under scaffolding,
// which have the gables there. The back's walls and both ends are off the
// council's own photos of them (2022): trees hide the foot of the back in the
// middle, so it's plain there. How the greys of the seats are scattered is made
// up, as are what's behind the windows and how far the struts at the back come
// out.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

const STAND = [1749014.4, 5426450.4, 9.5] as const;

/** The middle of the curve it stands on, out on the ground. */
const MIDDLE: Place = [40.37, 88.91];

/** Its ends, in degrees about there, left to right from the ground. */
const LEFT = -131;
const RIGHT = -97.6;

const WHITE = 0xe4e4e4;
const SOFFIT = 0xdadada;
const STEEL = 0x8c8c8c;
const TREAD = 0x707070;
const DARK = 0x3a3a3a;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const TINTED: Look = { tone: 0.05, day: 0.45, night: 0.12, mesh: 0 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The same each time, and different for each: 0 to 1. */
const roll = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

/** A place on the curve: which way, how far from its middle, and how high. */
function at(angle: number, radius: number, y: number): Vec {
  const a = (angle * Math.PI) / 180;

  return [
    MIDDLE[0] + radius * Math.cos(a),
    y,
    MIDDLE[1] + radius * Math.sin(a),
  ];
}

function station(angle: number, radius: number): Station {
  const [x, , z] = at(angle, radius, 0);

  return { at: [x, z], out: unit(sub(MIDDLE, [x, z])) };
}

/** Behind and above everything, for faces to look away from. */
const BEHIND = at(-114, 130, 8);
const ABOVE = at(-114, 98, 60);
const UNDER = at(-114, 98, -60);

type Pair = readonly [number, number];

/** A band round the curve, from one radius and height to another. */
function band(
  b: ModelBuilder,
  [from, to]: Pair,
  [r0, y0]: Pair,
  [r1, y1]: Pair,
  inside: Vec,
  steps = Math.max(1, Math.round((to - from) / 1.7))
) {
  for (let i = 0; i < steps; i++) {
    const [p, q] = [i, i + 1].map((k) => mix(from, to, k / steps));
    b.quad(inside, at(p, r0, y0), at(q, r0, y0), at(q, r1, y1), at(p, r1, y1));
  }
}

/** Rows of seats, each in short runs of one grey. */
function rows(
  b: ModelBuilder,
  [from, to]: Pair,
  count: number,
  row: (i: number) => Pair,
  seed: number
) {
  for (let i = 0; i < count; i++) {
    const [r, y] = row(i);
    b.use(TREAD);
    band(b, [from, to], [r + 0.1, y - 0.42], [r + 0.1, y + 0.12], BEHIND, 11);
    band(b, [from, to], [r + 0.1, y + 0.02], [r + 0.9, y + 0.02], UNDER, 11);
    const whole = Math.round((((to - from) * Math.PI) / 180) * (r / 1.25));

    for (let k = 0; k < whole; k++) {
      // An aisle, now and then.
      if (k % 11 === 10) continue;
      const chance = roll(seed + i * 71 + k * 13);
      b.use(chance < 0.6 ? 0xe2e2e2 : chance < 0.9 ? 0xb0b0b0 : 0x5e5e5e);
      const [p, q] = [k + 0.02, k + 0.98].map((n) => mix(from, to, n / whole));
      b.quad(
        BEHIND,
        at(p, r, y + 0.08),
        at(q, r, y + 0.08),
        at(q, r + 0.1, y + 0.42),
        at(p, r + 0.1, y + 0.42)
      );
    }
  }
}

/** Where the wall between the tiers stands, and the upper tier's floor. */
const WALL = 95.2;
const FLOOR = 7.12;

function tiers(b: ModelBuilder, glass: PaneBuilder) {
  rows(
    b,
    [LEFT + 0.7, RIGHT - 0.6],
    7,
    (i) => {
      const r = 89.1 + i * 0.75;

      return [r, 1.1 - (94.2 - r) * 0.4];
    },
    0
  );
  rows(
    b,
    [LEFT + 0.6, RIGHT - 0.5],
    8,
    (i) => {
      const r = 96.75 + i * 0.78;

      return [r, FLOOR + 0.25 + (r - 96) * 0.475];
    },
    900
  );

  // The wall between: white, with a band of windows in five of its bays and
  // boards in the rest.
  b.use(TREAD);
  band(b, [LEFT, RIGHT], [93.9, 1.04], [WALL + 0.1, 1.04], UNDER);
  band(b, [LEFT, RIGHT], [WALL, FLOOR], [96.9, FLOOR], UNDER);
  b.use(WHITE);
  band(b, [LEFT, RIGHT], [WALL, 1], [WALL, 2.3], BEHIND, 24);
  band(b, [LEFT, RIGHT], [WALL, 4.9], [WALL, 5.6], BEHIND, 24);
  band(b, [LEFT, RIGHT], [WALL, 5.6], [WALL - 0.35, 5.75], ABOVE, 24);
  band(b, [LEFT, RIGHT], [WALL - 0.35, 5.75], [WALL - 0.35, FLOOR], BEHIND, 24);
  band(b, [LEFT, RIGHT], [WALL - 0.35, FLOOR], [WALL, FLOOR], UNDER, 24);
  const BAYS = 8;

  for (let i = 0; i < BAYS; i++) {
    const [p, q] = [i, i + 1].map((k) => mix(LEFT, RIGHT, k / BAYS));

    if (i < 5) {
      const panes = 4;

      for (let k = 0; k < panes; k++) {
        const [l, r] = [k, k + 1].map((n) => mix(p, q, n / panes));
        b.use(DARK, roll(i * 7 + k) > 0.7 ? 0xa8a8a8 : 0x2c2c2c);
        band(b, [l, r], [WALL + 0.12, 2.3], [WALL + 0.12, 4.9], BEHIND, 1);
        glass.bay(station(l, WALL), station(r, WALL), {
          bay: i * 10 + k,
          off: 0,
          foot: [2.3, 2.3],
          head: [4.9, 4.9],
          lookAt: TINTED,
        });
      }
    } else {
      b.use(0xc6c6c6);
      band(b, [p, q], [WALL + 0.04, 2.3], [WALL + 0.04, 4.9], BEHIND, 4);
      b.use(STEEL);

      for (const k of [0.25, 0.5, 0.75]) {
        const u = mix(p, q, k);
        band(b, [u - 0.02, u + 0.02], [WALL, 2.3], [WALL, 4.9], BEHIND, 1);
      }
    }

    // A post at each bay, and the end of a beam over it.
    b.use(WHITE);

    for (const u of i ? [p] : [p + 0.1, RIGHT - 0.1]) {
      const post = (r: number, wide: number, y: number) =>
        [
          [u - wide, WALL + 0.1],
          [u + wide, WALL + 0.1],
          [u + wide, r],
          [u - wide, r],
        ].map(([a, radius]) => at(a, radius, y));

      b.loft([post(WALL - 0.12, 0.08, 1), post(WALL - 0.12, 0.08, 5.1)]);
      b.loft([post(WALL - 0.75, 0.11, 5.1), post(WALL - 0.75, 0.11, 5.72)]);
    }
  }

  // Rails along both tiers' fronts.
  b.use(0xc4c4c4);

  for (const [r, floor, bars] of [
    [WALL - 0.3, FLOOR, [0.35, 0.68, 1.02]],
    [88.75, -1.15, [0.45, 0.9]],
  ] as const) {
    for (const y of bars)
      band(b, [LEFT, RIGHT], [r, floor + y], [r, floor + y + 0.05], BEHIND, 24);

    for (let i = 0; i <= 32; i++) {
      const u = mix(LEFT, RIGHT, i / 32);
      band(b, [u - 0.018, u + 0.018], [r, floor], [r, floor + 1.05], BEHIND, 1);
    }
  }

  // The dark wall down the lower seats' near end.
  b.use(0x5c5c5c);

  const edge = (r: number, y: number) => [
    at(LEFT + 0.2, r, y),
    at(LEFT + 0.45, r, y),
  ];

  const [[a0, a1], [b0, b1], [c0, c1], [d0, d1]] = [
    edge(95.1, -4),
    edge(88, -4),
    edge(88, -0.9),
    edge(95.1, 1.9),
  ];

  b.loft([
    [a0, b0, c0, d0],
    [a1, b1, c1, d1],
  ]);
}

/** What's at the back of the upper seats, and hung from the roof over them. */
function gallery(b: ModelBuilder, glass: PaneBuilder) {
  const BACK = 103.1;
  b.use(SOFFIT, 0x343434);
  band(b, [LEFT + 0.6, RIGHT - 0.5], [BACK, 9.4], [BACK, 11.1], BEHIND);
  band(b, [LEFT + 0.6, RIGHT - 0.5], [BACK, 12.1], [BACK, 13.3], BEHIND);
  const BOXES = 11;

  for (let i = 0; i < BOXES; i++) {
    const [p, q] = [i, i + 1].map((k) =>
      mix(LEFT + 0.6, RIGHT - 0.5, k / BOXES)
    );

    b.use(DARK, roll(i + 40) > 0.5 ? 0x989898 : 0x242424);
    band(b, [p, q], [BACK + 0.1, 11.1], [BACK + 0.1, 12.1], BEHIND, 2);
    b.use(SOFFIT, 0x343434);
    band(b, [p, p + 0.35], [BACK, 11.1], [BACK, 12.1], BEHIND, 1);

    for (let k = 0; k < 3; k++) {
      const [l, r] = [k, k + 1].map((n) => mix(p + 0.35, q, n / 3));
      glass.bay(station(l, BACK), station(r, BACK), {
        bay: 100 + i * 5 + k,
        off: 0,
        foot: [11.1, 11.1],
        head: [12.1, 12.1],
        lookAt: TINTED,
      });
    }
  }

  // The gallery: its white front, further out in the middle, and its floor.
  const [LOW, TOP] = [11.75, 12.75];
  const [near, far] = [-117.3, -109.4];

  const parts: [Pair, number][] = [
    [[LEFT, near], 91.8],
    [[near, far], 90.7],
    [[far, RIGHT], 91.8],
  ];

  for (const [span, r] of parts) {
    b.use(WHITE, 0x1c1c1c);
    band(b, span, [r, LOW], [r, TOP], BEHIND, 12);
    band(b, span, [r, TOP], [r + 1.6, TOP], UNDER);
    b.use(SOFFIT, 0x3a3a3a);
    band(b, span, [r, LOW], [97.2, LOW + 0.1], ABOVE);
    band(b, span, [97.2, LOW + 0.1], [97.2, 13.4], BEHIND);
    // Dark windows over it, under the gables.
    b.use(DARK, 0x424242);
    band(b, span, [r + 1.6, TOP], [r + 1.6, 14], BEHIND);
    const count = Math.round((span[1] - span[0]) / 0.9);

    for (let i = 0; i < count; i++)
      glass.bay(
        station(mix(span[0], span[1], i / count), r + 1.5),
        station(mix(span[0], span[1], (i + 1) / count), r + 1.5),
        {
          bay: 200 + Math.round(span[0]) * 40 + i,
          off: 0,
          foot: [TOP, TOP],
          head: [14, 14],
          lookAt: TINTED,
        }
      );
  }

  b.use(WHITE);

  for (const u of [near, far])
    b.quad(
      at(u === near ? u + 5 : u - 5, 91, 12),
      at(u, 90.7, LOW),
      at(u, 91.8, LOW),
      at(u, 91.8, TOP),
      at(u, 90.7, TOP)
    );

  const words = "R A VANCE STAND";
  const size = 0.56;
  const half = (widthOf(words) * size) / 2;
  const middle = station(-113, 90.55);
  // Left to right as it's read from the ground.
  const right: Place = [middle.out[1], -middle.out[0]];
  b.use(0x505050);
  sign(
    b,
    words,
    [middle.at[0] - right[0] * half, 11.97, middle.at[1] - right[1] * half],
    right,
    { size, weight: 0.17, depth: 0.05 }
  );

  // The two posts that hold it up.
  b.use(WHITE);

  for (const u of [-120.6, -113]) {
    const [x, , z] = at(u, 95.9, 0);
    b.box([x - 0.16, FLOOR, z - 0.16], [x + 0.16, LOW + 0.05, z + 0.16]);
  }

  // Floodlights on it, and lamps in its floor.
  b.use(LAMP_OFF, LAMP);

  for (const u of [-122.5, -118.6, -108, -102.5]) {
    const [x, , z] = at(u, 91.5, 0);
    b.box([x - 0.25, TOP + 0.02, z - 0.12], [x + 0.25, TOP + 0.27, z + 0.12]);
  }

  for (let u = LEFT + 2; u < RIGHT; u += 3.1)
    band(b, [u, u + 0.35], [94.2, LOW + 0.02], [94.4, LOW + 0.02], ABOVE, 1);
}

/** The gables' fronts, left to right: a valley, the ridge, the next valley. */
const GABLES: [Vec, Vec, Vec][] = [
  [
    [-17.4, 12.7, 22.5],
    [-14.2, 17.95, 19.95],
    [-11.4, 14, 17.5],
  ],
  [
    [-11.4, 14, 17.5],
    [-9.28, 18.1, 15.69],
    [-6.2, 14.1, 13.42],
  ],
  [
    [-6.2, 14.1, 13.42],
    [-3.03, 18.08, 11.8],
    [-0.45, 14.2, 10.6],
  ],
  [
    [-0.55, 14.3, 10.4],
    [3.42, 20.36, 8.29],
    [8.81, 14.35, 6.04],
  ],
  [
    [8.81, 14.35, 6.04],
    [12.2, 17.99, 4.82],
    [15.07, 14.5, 4.3],
  ],
  [
    [15.07, 14.5, 4.3],
    [17.64, 17.97, 3.59],
    [21.4, 14.5, 2.55],
  ],
  // The last one comes down in front of its neighbour.
  [
    [20.66, 12.7, 3.32],
    [24.2, 18.14, 2.55],
    [29, 12.7, 1.48],
  ],
];

/** The same at the back, left to right as they're seen from the road. */
const BACK_GABLES: [Vec, Vec, Vec][] = [
  [
    [26.5, 12.7, -20.7],
    [21.6, 18, -20.1],
    [17.2, 13.5, -19.1],
  ],
  [
    [17.2, 13.5, -19.1],
    [13.45, 18, -17.9],
    [9.3, 13.6, -16.7],
  ],
  [
    [9.3, 13.6, -16.7],
    [4.65, 18, -15.1],
    [1.2, 13.5, -14.1],
  ],
  [
    [1.2, 13.5, -14.1],
    [-4.25, 20.3, -11.7],
    [-10.4, 13.5, -8.9],
  ],
  [
    [-10.4, 13.5, -8.9],
    [-14.5, 18.1, -6.5],
    [-17.9, 13.4, -5.1],
  ],
  [
    [-17.9, 13.4, -5.1],
    [-20.95, 18.05, -2.9],
    [-25.1, 13.4, -0.5],
  ],
  [
    [-25.1, 13.4, -0.5],
    [-27.8, 18, 2],
    [-31.9, 11.9, 6.3],
  ],
];

/** One gable's face: pale at its foot, and slats over the dark above that. */
function gable(b: ModelBuilder, [p, peak, q]: [Vec, Vec, Vec]) {
  const ridge = peak[1];
  const way = unit([q[0] - p[0], q[2] - p[2]]);
  const out: Place = [-way[1], way[0]];
  const length = Math.hypot(q[0] - p[0], q[2] - p[2]);

  // How far along the ridge is, and how far it leans out over the valleys.
  const [along, lean] = [way, out].map(
    ([x, z]) => (peak[0] - p[0]) * x + (peak[2] - p[2]) * z
  );

  const top = along / length;
  const rise = ridge - mix(p[1], q[1], top);

  const spot = (t: number, y: number, off = 0.12): Vec => {
    const far = off + (lean * (y - mix(p[1], q[1], t))) / rise;

    return [
      p[0] + way[0] * length * t + out[0] * far,
      y,
      p[2] + way[1] * length * t + out[1] * far,
    ];
  };

  const slope = (t: number) =>
    t < top
      ? mix(p[1], ridge, t / top)
      : mix(ridge, q[1], (t - top) / (1 - top));

  const inside = spot(0.5, 15, -6);
  const base = Math.max(p[1], q[1]) + (ridge - Math.max(p[1], q[1])) * 0.36;

  // Where the slats' foot meets each slope.
  const [l, r] = [
    (top * (base - p[1])) / (ridge - p[1]),
    1 - ((1 - top) * (base - q[1])) / (ridge - q[1]),
  ];

  b.use(SOFFIT, 0x2c2c2c);
  const foot = (t: number) => mix(p[1], q[1], t) - 0.42;
  b.quad(
    inside,
    spot(0, foot(0)),
    spot(1, foot(1)),
    spot(r, base),
    spot(l, base)
  );
  b.triangle(inside, spot(0, foot(0)), spot(l, base), spot(0, p[1]));
  b.triangle(inside, spot(1, foot(1)), spot(1, q[1]), spot(r, base));
  b.use(DARK);
  b.triangle(inside, spot(l, base), spot(r, base), spot(top, ridge));

  // Pale slats over the dark.
  b.use(0xb4b4b4);
  const slats = Math.round((r - l) * length * 1.9);

  for (let k = 1; k < slats; k++) {
    const t = mix(l, r, k / slats);
    const w = 0.085 / length;
    b.quad(
      inside,
      spot(t - w, base, 0.15),
      spot(t + w, base, 0.15),
      spot(t + w, slope(t + w), 0.15),
      spot(t - w, slope(t - w), 0.15)
    );
  }

  // The roof's edge down both slopes.
  b.use(STEEL);

  for (const [from, to] of [
    [0, top],
    [top, 1],
  ])
    b.loft(
      [-0.25, 0.27].map((off) => [
        spot(from, slope(from) - 0.2, off),
        spot(to, slope(to) - 0.2, off),
        spot(to, slope(to) + 0.12, off),
        spot(from, slope(from) + 0.12, off),
      ])
    );

  return { spot, foot, top };
}

function gables(b: ModelBuilder) {
  for (const corners of BACK_GABLES) gable(b, corners);

  GABLES.forEach((corners, i) => {
    const { spot, foot, top } = gable(b, corners);
    const ridge = corners[1][1];

    // Under it, a hull sloping down and back to the gallery.
    const back = (t: number, y: number): Vec => {
      const [x, , z] = spot(t, y);
      const angle = Math.atan2(z - MIDDLE[1], x - MIDDLE[0]) * (180 / Math.PI);

      return at(angle, 92.6, y);
    };

    b.use(SOFFIT, 0x4a4a4a);
    const low = 12.95;
    const [a, c] = [spot(0, foot(0)), spot(1, foot(1))];
    const [d, e] = [back(0.2, low - 0.35), back(0.8, low - 0.35)];
    b.quad(ABOVE, a, c, e, d);
    b.triangle(ABOVE, a, d, back(0, low + 0.5));
    b.triangle(ABOVE, c, back(1, low + 0.5), e);

    if (i === 6) return;
    b.use(WHITE);
    const [x, , z] = spot(top, 0, -0.5);
    b.cylinder([x, ridge - 0.2, z], [x, ridge + 4.6, z], 0.045);
  });
}

/** A straight wall, set out by metres along it, up, and out from it. */
function wallOf(b: ModelBuilder, p: Place, q: Place) {
  const way = unit(sub(q, p));
  const out: Place = [-way[1], way[0]];

  const spot = (u: number, y: number, off = 0.05): Vec => [
    p[0] + way[0] * u + out[0] * off,
    y,
    p[1] + way[1] * u + out[1] * off,
  ];

  return {
    length: Math.hypot(...sub(q, p)),
    spot,
    /** A flat shape on it, by its corners' places along and up. */
    shape(tone: number, corners: Pair[], off = 0.05, glow = 0) {
      const [u, y] = [0, 1].map(
        (k) => corners.reduce((sum, c) => sum + c[k], 0) / corners.length
      );

      b.use(tone, glow);
      b.polygon(
        spot(u, y, off - 5),
        corners.map(([m, n]) => spot(m, n, off))
      );
    },
    /** A rail or a ledge along it that may slope, `deep` m out. */
    ledge(
      tone: number,
      [u, y]: Pair,
      [v, z]: Pair,
      high: number,
      deep: number
    ) {
      b.use(tone);
      b.loft(
        [
          [u, y],
          [v, z],
        ].map(([m, n]) => [
          spot(m, n - high / 2, 0.04),
          spot(m, n - high / 2, deep),
          spot(m, n + high / 2, deep),
          spot(m, n + high / 2, 0.04),
        ])
      );
    },
  };
}

const PLASTER = 0xd6d6d6;

/**
 * The end walls: louvres in a long triangle behind the upper seats, white below
 * them, and the stairs down the outside.
 */
function ends(b: ModelBuilder) {
  const sides: [Place, Place, (u: number) => number][] = [
    [[-30.33, 7.62], [-22.15, 16.6], (u) => u],
    [[28.42, -3.35], [26.62, -20.65], (u) => 15 - u],
  ];

  // Both are set out from their back corner, so one's the other's reflection.
  for (const [p, q, from] of sides) {
    const wall = wallOf(b, p, q);
    const [first, last] = [1.8, 12.05];
    const edge = (u: number) => mix(11.6, 6.3, (u - first) / (last - first));
    const [head, back] = [12, from === sides[0][2] ? 0 : -2.3];
    const across = (u: number, y: number): Pair => [from(u), y];
    const foot = -4;

    wall.shape(PLASTER, [
      across(back, foot),
      across(last, foot),
      across(last, edge(last)),
      across(first, edge(first)),
      across(back, edge(first)),
    ]);
    wall.shape(PLASTER, [
      across(back, edge(first)),
      across(first, edge(first)),
      across(first + 0.3, head + 0.3),
      across(back, head + 0.3),
    ]);
    wall.shape(DARK, [
      across(first, edge(first)),
      across(last, edge(last)),
      across(last, head + 0.3),
      across(first, head + 0.3),
    ]);

    for (let u = first + 0.7; u < last + 0.05; u += 0.56)
      wall.shape(
        PLASTER,
        [
          across(u - 0.1, edge(u)),
          across(u + 0.1, edge(u)),
          across(u + 0.1, head + 0.2),
          across(u - 0.1, head + 0.2),
        ],
        0.12
      );

    // The rail across them, and their edges.
    const low: Pair = [6.6, 9.1];
    wall.ledge(PLASTER, across(...low), across(last, low[1]), 0.16, 0.16);
    wall.ledge(
      WHITE,
      across(first, edge(first)),
      across(last, edge(last)),
      0.3,
      0.2
    );
  }

  // The stairs. Down the south-west end there are two flights with a landing.
  const west = wallOf(b, sides[0][0], sides[0][1]);
  west.shape(
    0x747474,
    [
      [1.7, -4],
      [4.6, -4],
      [4.6, 4.3],
      [1.7, 4.3],
    ],
    0.06
  );
  west.shape(
    DARK,
    [
      [9.5, 3.7],
      [12, 3.7],
      [12, 5.8],
      [9.5, 5.8],
    ],
    0.06
  );
  west.shape(
    DARK,
    [
      [8, -4],
      [10.6, -4],
      [10.6, 2.6],
      [8, 2.6],
    ],
    0.06
  );

  for (const [p, q, high] of [
    [[4.6, 3.9], [9, 6.9], 0.9],
    [[4.4, 1.6], [7.6, 3.6], 0.12],
    [[4.4, 1.05], [7.6, 3.05], 0.3],
    [[7.5, 3.65], [11.9, 3.65], 0.12],
    [[7.5, 2.9], [11.9, 2.9], 0.4],
  ] satisfies [Pair, Pair, number][])
    west.ledge(PLASTER, p, q, high, 0.9);

  // The strut that holds the landing up leans.
  b.use(PLASTER);
  b.loft(
    [
      [9.1, 6.9],
      [8.1, -1],
    ].map(([u, y]) => [
      west.spot(u - 0.26, y, 0.72),
      west.spot(u - 0.26, y, 1),
      west.spot(u + 0.26, y, 1),
      west.spot(u + 0.26, y, 0.72),
    ])
  );

  // At the north-east one there's one flight down from the middle.
  const east = wallOf(b, sides[1][0], sides[1][1]);
  east.shape(
    0x6a6a6a,
    [
      [6, 2.9],
      [9.3, 0.9],
      [6, 0.9],
    ],
    0.06
  );

  for (const [p, q, high] of [
    [[0.4, 4.4], [4, 4.4], 0.5],
    [[4.4, 5.1], [9.6, 1.2], 0.95],
  ] satisfies [Pair, Pair, number][])
    east.ledge(0xcccccc, p, q, high, 0.8);

  for (const [y0, y1] of [
    [8.5, 10.1],
    [4.3, 6.1],
  ])
    east.shape(
      DARK,
      [
        [13.6, y0],
        [14.9, y0],
        [14.9, y1],
        [13.6, y1],
      ],
      0.06
    );
}

/** The back's walls, from the end by the road round to the other. */
const REAR: Place[] = [
  [26.6, -18.4],
  [17.3, -17],
  [1.8, -11.8],
  [-16.2, -2.9],
  [-23.2, 1.5],
  [-30.3, 7.7],
];

/**
 * The back, over the road: white below and under the eaves with a dark gallery
 * between, and struts out to the valleys of the roof.
 */
function rear(b: ModelBuilder) {
  const line = unit(sub(REAR[5], REAR[0]));

  // Set out as the council's photo has it: along a straight line past it all.
  const along = REAR.map((p) => {
    const [x, z] = sub(p, REAR[0]);

    return x * line[0] + z * line[1];
  });

  const walls = REAR.slice(1).map((q, i) => ({
    wall: wallOf(b, REAR[i], q),
    from: along[i],
    to: along[i + 1],
  }));

  const strip = (
    tone: number,
    [l, r]: Pair,
    [low, high]: Pair,
    off = 0.05,
    glow = 0
  ) => {
    for (const { wall, from, to } of walls) {
      const [p, q] = [Math.max(l, from), Math.min(r, to)].map(
        (s) => ((s - from) / (to - from)) * wall.length
      );

      if (q - p > 0.02)
        wall.shape(
          tone,
          [
            [p, low],
            [q, low],
            [q, high],
            [p, high],
          ],
          off,
          glow
        );
    }
  };

  const end = along[5];
  const [floor, sill] = [6.4, 9.65];

  // The city's own glass is in two parts of it, which are left clear.
  const [upper, tall]: Pair[] = [
    [9.55, 16.75],
    [25.65, 31.1],
  ];

  strip(PLASTER, [0, end], [sill, 12.2]);
  strip(DARK, [0, upper[0]], [floor, sill]);
  strip(DARK, upper, [floor, 7.95]);
  strip(DARK, [upper[1], tall[0]], [floor, sill]);
  strip(DARK, tall, [9.05, sill]);
  strip(DARK, [tall[1], end], [floor, sill]);
  strip(PLASTER, [0, tall[0]], [-5, floor]);
  strip(PLASTER, tall, [-5, 1.65]);
  strip(PLASTER, [tall[1], end], [-5, floor]);

  // A ledge along the gallery, and the line of the floor under it.
  strip(WHITE, [4.8, tall[0]], [floor - 0.12, floor + 0.5], 0.12);
  strip(WHITE, [tall[1], end], [floor - 0.12, floor + 0.5], 0.12);

  for (const [l, r] of [
    [4.8, tall[0]],
    [tall[1], end],
  ])
    strip(0xa8a8a8, [l, r], [2.85, 3], 0.07);

  // The stair by the road, in a tower of its own.
  strip(0xb8b8b8, [0.9, 4.75], [-5, 9.9], 0.1);
  strip(DARK, [1.3, 4.4], [5.7, 8.9], 0.12);
  strip(0x8a8a8a, [2.3, 3.3], [0.7, 2.7], 0.12);

  // White fins down the tall glass.
  for (let s = tall[0] + 0.1; s < tall[1]; s += 0.53)
    strip(WHITE, [s, s + 0.14], [1.65, 9.05], 0.3);

  // The struts, two to each valley.
  for (const s of [9.1, 17.3, 25.3, 38.9, 46.2, 53.8]) {
    const at = walls.find(({ to }) => s < to) ?? walls[0];
    const u = ((s - at.from) / (at.to - at.from)) * at.wall.length;
    const { spot } = at.wall;
    b.use(WHITE);
    b.loft(
      [8.3, 11.4].map((y): Vec[] => [
        spot(u - 0.25, y, 0.05),
        spot(u - 0.25, y, 0.4),
        spot(u + 0.25, y, 0.4),
        spot(u + 0.25, y, 0.05),
      ])
    );
    b.use(STEEL);

    for (const side of [-1, 1])
      beam(
        b,
        spot(u + side * 0.1, 10.3, 0.4),
        spot(u + side * 1.3, 12.9, 1.8),
        0.2,
        0.24
      );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  tiers(b, glass);
  gallery(b, glass);
  gables(b);
  ends(b);
  rear(b);

  return { solid: b.build(), glass: glass.build() };
}

export const basinVanceStand: Civic = {
  id: "basin-vance-stand",
  name: "Basin Reserve R. A. Vance Stand",
  osm: 27187639,
  site: STAND,
  create,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { along, type Place, sub, unit } from "./plan";
import { type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// The Museum Stand at the Basin Reserve (J. M. Dawson, 1924): a grandstand over
// the New Zealand Cricket Museum, with a hipped roof on four posts and arched
// windows on to both the ground and Sussex Street.
//
// The outline and the roof are the council's 2022 model's. The front is off
// Heritage New Zealand's photo square on to it since its strengthening (list
// no. 1339, 2020), and the street's side and the end off one on Wikimedia
// Commons (2011), whose details are taken to be there still. What it can't see
// of that side, past the way in, is the near half's turned about.
//
// In life the seats go back fourteen metres under the roof. The block's solid
// there, so they're on the front of it, as steep as a ladder: from the ground
// they look right, and it's only from right beside them that they don't. The
// greys of the seats are scattered as theirs are, but not the same ones.
//
// Metres from the site's middle and the council's ground there: x is east and
// z south.

const STAND = [1748957.7, 5426413, 11.4] as const;

/** Below the ground anywhere round it. */
const DOWN = -3;

const WHITE = 0xe4e4e4;
const CREAM = 0xcecece;
const TRIM = 0xa8a8a8;
const STEEL = 0x5c5c5c;
const RAIL = 0x8c8c8c;
const TREAD = 0x6e6e6e;
const DARK = 0x3a3a3a;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const TINTED: Look = { tone: 0.05, day: 0.45, night: 0.12, mesh: 0 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The same each time, and different for each: 0 to 1. */
const roll = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

/** A straight wall, left to right as it's seen from outside. */
function face(a: Place, b: Place) {
  const way = unit(sub(b, a));
  const out: Place = [-way[1], way[0]];
  const length = Math.hypot(...sub(b, a));

  return {
    length,
    /** A place on it: along, up and out. */
    at(u: number, y: number, off = 0.03): Vec {
      const [x, z] = along(along(a, way, u), out, off);

      return [x, y, z];
    },
    station: (u: number): Station => ({ at: along(a, way, u), out }),
  };
}

type Face = ReturnType<typeof face>;

type Point = readonly [along: number, up: number];

const FIELD = face([1.4, 21.65], [17.42, -13.1]);
const ARCADE = face([9.4, 13.2], [16.32, -2.2]);
const STREET = face([2.7, -20.02], [-13.12, 15.3]);
const NORTH = face([17.48, -13.23], [2.7, -20.02]);
const SOUTH = face([-13.12, 15.3], [1.4, 21.65]);

/** A flat convex shape on a wall. */
function shape(
  b: ModelBuilder,
  f: Face,
  outline: readonly Point[],
  off = 0.03
) {
  const [u, y] = outline[0];
  b.polygon(
    f.at(u, y, off - 5),
    outline.map(([k, up]) => f.at(k, up, off))
  );
}

const box = (
  [l, r]: readonly [number, number],
  [low, high]: readonly [number, number]
): Point[] => [
  [l, low],
  [r, low],
  [r, high],
  [l, high],
];

/** A shape on a wall, `thick` out from it. */
function solid(
  b: ModelBuilder,
  f: Face,
  outline: readonly Point[],
  [near, far]: readonly [number, number]
) {
  b.loft([near, far].map((off) => outline.map(([u, y]) => f.at(u, y, off))));
}

/** The top of an arch, left to right, about its middle. */
const arc = (middle: number, spring: number, radius: number, sides = 8) =>
  Array.from({ length: sides + 1 }, (_, i): Point => {
    const angle = Math.PI * (1 - i / sides);

    return [
      middle + radius * Math.cos(angle),
      spring + radius * Math.sin(angle),
    ];
  });

/** A window with a round head, and its bars. */
function arched(
  b: ModelBuilder,
  f: Face,
  middle: number,
  [sill, spring]: readonly [number, number],
  radius: number,
  glow: number
) {
  const head = arc(middle, spring, radius);
  b.use(TRIM);

  // Its surround, just proud.
  const rim = arc(middle, spring, radius + 0.16);
  head.slice(1).forEach((p, i) => {
    shape(b, f, [head[i], p, rim[i + 1], rim[i]], 0.07);
  });
  b.use(DARK, glow);
  shape(
    b,
    f,
    [[middle - radius, sill], [middle + radius, sill], ...head.toReversed()],
    0.04
  );
  b.use(WHITE);

  const bar = (p: Point, q: Point) => {
    const [dx, dy] = unit([q[0] - p[0], q[1] - p[1]]);
    const [wx, wy] = [-dy * 0.03, dx * 0.03];
    shape(
      b,
      f,
      [
        [p[0] - wx, p[1] - wy],
        [q[0] - wx, q[1] - wy],
        [q[0] + wx, q[1] + wy],
        [p[0] + wx, p[1] + wy],
      ],
      0.06
    );
  };

  for (const i of [2, 4, 6]) {
    const [u, y] = head[i];
    bar(
      [mix(middle, u, 0.45), mix(spring, y, 0.45)],
      [mix(middle, u, 1), mix(spring, y, 1)]
    );
  }

  const inner = arc(middle, spring, radius * 0.45, 4);
  inner.slice(1).forEach((p, i) => bar(inner[i], p));
  bar([middle - radius, spring], [middle + radius, spring]);

  if (spring - sill < 0.3) return;

  for (const k of [-0.33, 0.33])
    bar([middle + k * radius, sill], [middle + k * radius, spring]);
  bar(
    [middle - radius, mix(sill, spring, 0.5)],
    [middle + radius, mix(sill, spring, 0.5)]
  );
}

/** A window of small panes. */
function window(
  b: ModelBuilder,
  glass: PaneBuilder,
  f: Face,
  [l, r]: readonly [number, number],
  [low, high]: readonly [number, number],
  {
    panes,
    bay,
    glow,
    off = 0.03,
  }: { panes: number; bay: number; glow: number; off?: number }
) {
  b.use(DARK, glow);
  shape(b, f, box([l, r], [low, high]), off);

  for (let i = 0; i < panes; i++)
    glass.bay(
      f.station(mix(l, r, i / panes)),
      f.station(mix(l, r, (i + 1) / panes)),
      {
        bay: bay + i,
        off: off + 0.04,
        foot: [low, low],
        head: [high, high],
        sill: low,
        rise: (high - low) / 2,
        lookAt: TINTED,
      }
    );
}

/** The four posts along the front. */
const POSTS = [0.75, 11.9, 26.3, 37.45];

/** Each gap in the seats: a way through with steps up either side of it. */
const GAPS = [
  [12.3, 13.7],
  [24.5, 25.9],
] as const;

const FLOOR = 3.62;
const ROWS = 12;

/** The seats, from the rail to the back wall, and what holds them up. */
function seats(b: ModelBuilder) {
  const { length } = FIELD;
  const at = (row: number) => FLOOR + 0.25 + row * 0.43;
  const off = (row: number) => 1.42 - row * 0.112;

  // The platform, on corbels.
  b.use(WHITE);
  solid(b, FIELD, box([-0.1, length + 0.1], [3.3, FLOOR]), [0, 1.62]);

  for (let u = 0.5; u < length; u += 2.33) {
    // The arcade's in front of the middle ones.
    if (u > 10.5 && u < 28) continue;
    const foot = ([k, y]: Point) => FIELD.at(u + k, y, 0.02);
    const front = ([k, y]: Point) => FIELD.at(u + k, y, 1.2);
    b.loft([
      [
        foot([-0.16, 2.55]),
        foot([0.16, 2.55]),
        front([0.16, 3.05]),
        front([-0.16, 3.05]),
      ],
      [
        foot([-0.16, 3.32]),
        foot([0.16, 3.32]),
        front([0.16, 3.32]),
        front([-0.16, 3.32]),
      ],
    ]);
  }

  const spans: [number, number][] = [
    [0.35, 11.2],
    [14.8, 23.4],
    [27, length - 0.35],
  ];

  for (let row = 0; row < ROWS; row++) {
    const y = at(row);
    const out = off(row);
    // The step each row stands on.
    b.use(TREAD);
    shape(b, FIELD, box([0.1, length - 0.1], [y - 0.26, y + 0.18]), out - 0.09);

    // Whiter at the front and darker at the back, and no pattern to it.
    spans.forEach(([l, r], k) => {
      const count = Math.round((r - l) / 1.05);

      for (let i = 0; i < count; i++) {
        const chance = roll(row * 71 + i * 13 + k * 211);
        const dark = row / ROWS;

        const tone =
          chance < 0.62 - dark * 0.6
            ? 0xe0e0e0
            : chance < 1.05 - dark * 0.55
              ? 0xb4b4b4
              : 0x868686;

        const [p, q] = [i, i + 1].map((n) => mix(l, r, n / count));
        b.use(tone);
        const [c, d] = [p + 0.02, q - 0.02];
        b.quad(
          FIELD.at(p, y, -5),
          FIELD.at(c, y, out + 0.02),
          FIELD.at(d, y, out + 0.02),
          FIELD.at(d, y + 0.31, out - 0.05),
          FIELD.at(c, y + 0.31, out - 0.05)
        );
      }
    });
  }

  // Steps either side of each way through, and the dark of it.
  for (const [l, r] of GAPS) {
    b.use(DARK, 0x2a2a2a);
    shape(b, FIELD, box([l, r], [FLOOR + 0.3, 8.6]), 1.5);
    b.use(LAMP_OFF, LAMP);
    shape(b, FIELD, box([mix(l, r, 0.4), mix(l, r, 0.6)], [7.55, 7.7]), 1.53);
    b.use(RAIL);

    for (const u of [l, r]) {
      const side = u === l ? -1 : 1;
      b.quad(
        FIELD.at(u - side * 5, 6, 0),
        FIELD.at(u, FLOOR + 0.4, 1.56),
        FIELD.at(u, FLOOR + 1.3, 1.56),
        FIELD.at(u, 9.6, 0.3),
        FIELD.at(u, 8.7, 0.3)
      );
    }
  }

  // Its front rail: bars, close together, and what they're fixed to.
  b.use(RAIL);
  shape(b, FIELD, box([0, length], [FLOOR + 1, FLOOR + 1.06]), 1.6);
  shape(b, FIELD, box([0, length], [FLOOR + 0.12, FLOOR + 0.17]), 1.6);

  for (let u = 0.2; u < length; u += 0.42)
    shape(b, FIELD, box([u, u + 0.03], [FLOOR, FLOOR + 1]), 1.6);

  // The wall at the back, with its windows on to the street.
  b.use(CREAM, 0x3c3c3c);
  shape(b, FIELD, box([0, length], [8.9, 11]), 0.05);
  b.use(LAMP_OFF, LAMP);

  for (let u = 3; u < length; u += 5.4)
    solid(b, FIELD, box([u, u + 1.2], [10.86, 10.92]), [0.9, 1]);
}

/** The museum's front between the two flights of stairs. */
function arcade(b: ModelBuilder) {
  const { length } = ARCADE;
  b.use(WHITE);
  shape(b, ARCADE, box([0, length], [DOWN, 3.36]), 0.03);
  solid(b, ARCADE, box([-0.1, length + 0.1], [2.95, 3.12]), [0.02, 0.2]);
  solid(b, ARCADE, box([-0.1, length + 0.1], [3.36, 3.46]), [-0.3, 0.12]);

  const windows = [1.25, 3.4, 5.6, 11.3, 13.5, 15.65];

  for (const u of windows) arched(b, ARCADE, u, [-0.55, 1.1], 0.75, 0x161616);
  b.use(WHITE);

  for (const u of [0.15, 2.32, 4.5, 6.7, 10.2, 12.4, 14.58, 16.72]) {
    solid(b, ARCADE, box([u - 0.2, u + 0.2], [DOWN, 2]), [0.02, 0.12]);
    solid(b, ARCADE, box([u - 0.27, u + 0.27], [2, 2.2]), [0.02, 0.18]);
  }

  // The way in, a little forward, under a small dark canopy.
  const door = 8.45;
  b.use(WHITE);
  solid(b, ARCADE, box([door - 1.55, door + 1.55], [DOWN, 3.5]), [0.02, 0.35]);
  solid(b, ARCADE, box([door - 0.9, door + 0.9], [3.5, 3.75]), [0, 0.35]);
  const front = face([0, 0], [1, 0]);

  // The same wall, brought forward.
  const near: Face = {
    ...front,
    length,
    at: (u, y, off = 0.03) => ARCADE.at(u, y, off + 0.35),
    station: ARCADE.station,
  };

  arched(b, near, door, [DOWN, 1.35], 0.72, 0x686868);
  b.use(0x2e2e2e);
  shape(b, near, box([door - 0.5, door + 0.5], [DOWN, 1]), 0.05);
  b.use(DARK, 0xb0b0b0);

  for (const k of [-0.46, 0.04])
    shape(b, near, box([door + k, door + k + 0.42], [-0.9, 0.9]), 0.07);
  b.use(STEEL);
  solid(b, near, box([door - 1.35, door + 1.35], [1.25, 1.35]), [0, 0.9]);

  // The stairs' sides, down away from it both ways.
  for (const side of [-1, 1]) {
    const u = (k: number) => (side < 0 ? -k : length + k);

    const slope: Point[] = [
      [u(0.02), DOWN],
      [u(0.02), 3.3],
      [u(1.2), 3.2],
      [u(5), 1.25],
      [u(5), DOWN],
    ];

    b.use(WHITE);
    shape(b, ARCADE, side < 0 ? slope.toReversed() : slope, 1.5);
    b.quad(
      ARCADE.at(length / 2, 0, 0),
      ARCADE.at(u(0.02), DOWN, 1.5),
      ARCADE.at(u(0.02), 3.3, 1.5),
      ARCADE.at(u(0.02), 3.3, 0),
      ARCADE.at(u(0.02), DOWN, 0)
    );
    b.use(TRIM);

    for (const k of [0.5, 2, 3.5])
      shape(
        b,
        ARCADE,
        box(
          [Math.min(u(k), u(k + 1.2)), Math.max(u(k), u(k + 1.2))],
          [-0.9, 0.5]
        ),
        1.53
      );
    // The rail over them.
    b.use(RAIL);

    for (const [y, thick] of [
      [1, 0.05],
      [0.1, 0.04],
    ])
      for (const [p, q] of [
        [
          [0.02, 3.3],
          [1.2, 3.2],
        ],
        [
          [1.2, 3.2],
          [5, 1.25],
        ],
      ])
        b.quad(
          ARCADE.at(u(p[0]), p[1], -5),
          ARCADE.at(u(p[0]), p[1] + y, 1.48),
          ARCADE.at(u(q[0]), q[1] + y, 1.48),
          ARCADE.at(u(q[0]), q[1] + y + thick, 1.48),
          ARCADE.at(u(p[0]), p[1] + y + thick, 1.48)
        );

    for (let k = 0.1; k < 5; k += 0.3) {
      const y =
        k < 1.2 ? mix(3.3, 3.2, k / 1.2) : mix(3.2, 1.25, (k - 1.2) / 3.8);

      shape(b, ARCADE, box([u(k) - 0.015, u(k) + 0.015], [y, y + 1]), 1.48);
    }
  }
}

/** The rest of the front: the lower wall's ends, posts, gables and gutter. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const { length } = FIELD;
  b.use(WHITE);
  shape(b, FIELD, box([0, 11], [DOWN, 3.32]));
  shape(b, FIELD, box([27.9, length], [DOWN, 3.32]));
  b.use(0x6a6a6a, 0x303030);
  shape(b, FIELD, box([2.6, 4.2], [-0.9, 2.2]), 0.06);
  window(b, glass, FIELD, [7, 8.7], [1.2, 2.2], {
    panes: 3,
    bay: 0,
    glow: 0x5a5a5a,
    off: 0.05,
  });
  window(b, glass, FIELD, [34.2, 35.7], [0.3, 2.3], {
    panes: 3,
    bay: 10,
    glow: 0x747474,
    off: 0.05,
  });

  // The windows at the back of the seats.
  [6.2, 9.35, 12.7, 16.1, 19.55, 22.9, 26.4, 29.6].forEach((u, i) =>
    window(b, glass, FIELD, [u, u + 2.4], [9.7, 10.5], {
      panes: 5,
      bay: 20 + i * 10,
      glow: 0x6a6a6a,
      off: 0.07,
    })
  );
  b.use(STEEL);

  for (const u of POSTS) {
    solid(b, FIELD, box([u - 0.15, u + 0.15], [FLOOR, 11.02]), [1.5, 1.8]);
    solid(
      b,
      FIELD,
      box([u - 0.25, u + 0.25], [FLOOR, FLOOR + 1.2]),
      [1.42, 1.86]
    );

    // Struts out to the eave.
    for (const side of [-1, 1])
      b.quad(
        FIELD.at(u, 5, 1.6),
        FIELD.at(u, 9.6, 1.65),
        FIELD.at(u, 9.85, 1.65),
        FIELD.at(u + side * 1.3, 11, 1.65),
        FIELD.at(u + side * 1.1, 11, 1.65)
      );
  }

  // The gutter round the lower eave.
  const eave: Vec[] = [
    [-13.15, 11.5, 18.15],
    [2.72, 11.5, 25.4],
    [21.08, 11.5, -14.75],
    [5.2, 11.5, -21.98],
  ];

  b.use(RAIL);
  eave.slice(1).forEach(([x, y, z], i) => {
    const [px, , pz] = eave[i];
    b.quad(
      [4, y, 2],
      [px, y - 0.52, pz],
      [x, y - 0.52, z],
      [x, y + 0.06, z],
      [px, y + 0.06, pz]
    );
  });

  // Two gables, with pale boards between dark strips.
  const gable = face([5.85, 10.55], [12.05, -2.95]);

  const ridge = (u: number) => {
    const k = Math.abs((u / gable.length) * 4 - 2);
    const dip = 13.55;

    return k < 1 ? mix(dip, 14.6, k) : mix(14.6, 12.6, k - 1);
  };

  const steps = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
  b.use(WHITE);
  steps.slice(1).forEach((k, i) => {
    const [p, q] = [steps[i], k].map((t) => t * gable.length);
    shape(
      b,
      gable,
      [
        [p, 12.45],
        [q, 12.45],
        [q, ridge(q)],
        [p, ridge(p)],
      ],
      0.16
    );
  });
  b.use(STEEL);

  for (let i = 1; i < 22; i++) {
    const u = (i / 22) * gable.length;

    if (ridge(u) > 12.9)
      shape(b, gable, box([u - 0.05, u + 0.05], [12.5, ridge(u) - 0.05]), 0.18);
  }

  solid(b, gable, box([0, gable.length], [12.42, 12.56]), [0.1, 0.25]);

  for (const [i, k] of [0.25, 0.5, 0.75, 1].entries()) {
    const [p, q] = [i / 4, k].map((t) => t * gable.length);
    solid(
      b,
      gable,
      [
        [p, ridge(p) - 0.14],
        [q, ridge(q) - 0.14],
        [q, ridge(q) + 0.08],
        [p, ridge(p) + 0.08],
      ],
      [-0.1, 0.27]
    );
  }

  b.use(WHITE);

  for (const u of [POSTS[1] - 0.3, POSTS[2] + 0.3]) {
    const [x, , z] = FIELD.at(u, 0, -2.6);
    b.cylinder([x, 12.8, z], [x, 17.8, z], 0.05);
  }
}

/** An end: white under the seats' slope, and glazed over it. */
function end(b: ModelBuilder, glass: PaneBuilder, f: Face, north: boolean) {
  const { length } = f;
  // From the street's side towards the field's.
  const u = (k: number) => (north ? length - k : k);
  const turn = (outline: Point[]) => (north ? outline.toReversed() : outline);
  const [high, low, first, last] = [9.15, 3.4, 2.1, length - 0.1];

  b.use(WHITE);
  shape(
    b,
    f,
    turn([
      [u(0), DOWN],
      [u(length), DOWN],
      [u(length), low],
      [u(first), high],
      [u(0), high],
    ])
  );
  shape(
    b,
    f,
    turn([
      [u(0), high],
      [u(first), high],
      [u(first), 11],
      [u(0), 11],
    ])
  );
  b.use(DARK, 0x3a3a3a);
  shape(
    b,
    f,
    turn([
      [u(first), high],
      [u(last), low],
      [u(last), 11],
      [u(first), 11],
    ])
  );
  const panes = 15;

  for (let i = 0; i < panes; i++) {
    const [p, q] = [i, i + 1].map((k) => mix(first, last, k / panes));
    const foot = (k: number) => mix(high, low, (k - first) / (last - first));
    const [l, r] = north ? [q, p] : [p, q];
    glass.bay(f.station(u(l)), f.station(u(r)), {
      bay: (north ? 200 : 230) + i,
      off: 0.08,
      foot: [foot(l), foot(r)],
      head: [11, 11],
      sill: 7.2,
      rise: 9,
      lookAt: TINTED,
    });
  }

  // The coping down the slope, and the last of the street side's band.
  b.use(TRIM);
  solid(
    b,
    f,
    turn([
      [u(first), high - 0.1],
      [u(length), low - 0.1],
      [u(length), low + 0.22],
      [u(first), high + 0.22],
    ]),
    [0.02, 0.2]
  );
  solid(
    b,
    f,
    turn(
      box([0, 1], [high - 0.12, high + 0.35]).map(([k, y]) => [u(k * first), y])
    ),
    [0.02, 0.25]
  );
  window(
    b,
    glass,
    f,
    north ? [length - 1.7, length - 1.1] : [1.1, 1.7],
    [6, 7],
    {
      panes: 2,
      bay: north ? 250 : 260,
      glow: 0x585858,
      off: 0.05,
    }
  );

  // The upper roof's gable: boards, a louvre and its white edges.
  const [p, q, top] = north
    ? ([
        [16.15, -13.32],
        [3.5, -19.12],
        [10.02, -16.14],
      ] as const)
    : ([
        [-12.28, 14.95],
        [0.45, 20.72],
        [-5.82, 17.93],
      ] as const);

  const gable = face(p, q);
  const middle = Math.hypot(...sub(top, p));
  b.use(CREAM);
  shape(
    b,
    gable,
    [
      [0, 12.5],
      [gable.length, 12.5],
      [middle, 15.45],
    ],
    0.05
  );
  b.use(STEEL);
  shape(b, gable, box([middle - 0.55, middle + 0.55], [12.8, 13.9]), 0.08);
  b.use(TRIM);

  for (let y = 12.9; y < 13.9; y += 0.2)
    shape(b, gable, box([middle - 0.5, middle + 0.5], [y, y + 0.08]), 0.1);
  b.use(WHITE);

  for (const edge of [0, gable.length])
    solid(
      b,
      gable,
      [
        [edge, 12.42],
        [middle, 15.42],
        [middle, 15.68],
        [edge, 12.68],
      ],
      [0, 0.3]
    );
}

/** The side on Sussex Street: nine bays, the middle one the way in. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const { length } = STREET;
  const middle = length / 2;
  b.use(WHITE);
  shape(b, STREET, box([0, middle - 2.6], [DOWN, 12.2]));
  shape(b, STREET, box([middle + 2.6, length], [DOWN, 12.2]));
  // The plinth, and the band under the eave's brackets.
  b.use(TRIM);
  shape(b, STREET, box([0, middle - 2.6], [DOWN, 3.35]), 0.05);
  shape(b, STREET, box([middle + 2.6, length], [DOWN, 3.35]), 0.05);
  solid(b, STREET, box([-0.2, length + 0.2], [9.05, 9.5]), [0.02, 0.24]);

  for (const side of [-1, 1]) {
    const u = (k: number) => middle + side * k;

    // Three wide bays between pilasters, and a narrow one at the end.
    [4.7, 8.75, 12.8].forEach((k, i) => {
      arched(b, STREET, u(k), [6.55, 6.6], 1.3, i === 1 ? 0xa0a0a0 : 0x181818);
      window(b, glass, STREET, [u(k) - 1.3, u(k) + 1.3], [4.15, 5.65], {
        panes: 5,
        bay: 300 + i * 10 + side * 100,
        glow: i === 1 ? 0xa0a0a0 : 0x181818,
        off: 0.05,
      });
    });
    arched(b, STREET, u(16.9), [6.75, 6.8], 0.95, 0x181818);
    window(b, glass, STREET, [u(16.9) - 0.95, u(16.9) + 0.95], [4.15, 5.65], {
      panes: 5,
      bay: 340 + side * 100,
      glow: 0x181818,
      off: 0.05,
    });
    b.use(TRIM);

    for (const k of [2.95, 6.72, 10.78, 14.9]) {
      const half = k === 2.95 || k === 14.9 ? 0.2 : 0.4;
      solid(
        b,
        STREET,
        box([u(k) - half, u(k) + half], [3.35, 6.45]),
        [0.02, 0.14]
      );
      solid(
        b,
        STREET,
        box([u(k) - half - 0.08, u(k) + half + 0.08], [6.45, 6.7]),
        [0.02, 0.2]
      );
    }

    shape(b, STREET, box([u(16.9) - 1.15, u(16.9) + 1.15], [3.35, 3.5]), 0.08);

    // Brackets under the eave, in twos.
    b.use(CREAM);

    for (const k of [2.95, 6.72, 10.78, 14.9, 18.6])
      for (const pair of [-0.28, 0.28]) {
        const at = u(k) + pair;

        const strut = (off: number, y: number) =>
          [-0.1, 0.1].map((w) => STREET.at(at + w, y, off));

        const [p, q] = strut(0.04, 10.7);
        const [p1, q1] = strut(0.04, 11.15);
        const [r, s] = strut(0.62, 12.2);
        const [r1, s1] = strut(0.3, 12.2);
        b.loft([
          [p, p1, r1, r],
          [q, q1, s1, s],
        ]);
      }
  }

  // The way in: a pavilion proud of the wall, with a canopy on the block's.
  b.use(WHITE);
  solid(b, STREET, box([middle - 2.6, middle + 2.6], [DOWN, 9.5]), [0, 0.32]);
  solid(b, STREET, box([middle - 1.5, middle + 1.5], [9.5, 10.3]), [0, 0.5]);
  solid(b, STREET, box([middle - 1.8, middle + 1.8], [DOWN, 9.6]), [0.3, 0.46]);
  b.use(TRIM);
  solid(
    b,
    STREET,
    box([middle - 1.3, middle + 1.3], [9.1, 9.35]),
    [0.46, 0.66]
  );

  const near: Face = {
    ...STREET,
    at: (u, y, off = 0.03) => STREET.at(u, y, off + 0.46),
  };

  b.use(TRIM);
  shape(b, near, box([middle - 1.15, middle + 1.15], [4.95, 6.7]), 0.02);
  b.use(WHITE);
  shape(b, near, box([middle - 0.9, middle + 0.9], [4.95, 6.7]), 0.03);
  arched(b, near, middle, [6.7, 6.75], 0.95, 0x646464);
  b.use(DARK, 0x383838);
  shape(b, near, box([middle - 1.2, middle + 1.2], [DOWN, 3.7]), 0.03);
  b.use(DARK, 0x808080);
  shape(b, near, box([middle - 1.1, middle + 1.1], [3.75, 4.3]), 0.03);
  b.use(WHITE);
  solid(
    b,
    STREET,
    box([middle - 2.95, middle + 2.95], [4.48, 4.98]),
    [2.45, 2.62]
  );

  for (const u of [-2.95, 2.95])
    solid(
      b,
      STREET,
      box([middle + u - 0.06, middle + u + 0.06], [4.48, 4.98]),
      [0.05, 2.6]
    );
  b.use(LAMP_OFF, LAMP);
  solid(b, STREET, box([middle - 0.4, middle + 0.4], [4.4, 4.46]), [1.3, 1.6]);

  // The gutter over it all.
  b.use(RAIL);
  solid(b, STREET, box([-0.6, length + 0.6], [12.2, 12.46]), [0.62, 0.74]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  seats(b);
  arcade(b);
  front(b, glass);
  end(b, glass, NORTH, true);
  end(b, glass, SOUTH, false);
  street(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const basinMuseumStand: Civic = {
  id: "basin-museum-stand",
  name: "Basin Reserve Museum Stand",
  osm: 27187638,
  site: STAND,
  create,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { surveyed, terrace } from "./begoniaTerrace";
import { type Place, wall } from "./plan";
import { board, type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Begonia House, the glasshouse beside the Lady Norwood Rose Garden: a long
// range with a lantern down its ridge, a round-ended bay in the middle of its
// front and another at each end, all glass on a low brick wall.
//
// The council's 2022 block has its outline and its roofs as solid sheet, so
// the glass and its bars are laid over that. Where the bars, the lantern, the
// brick, the doors and the little opening lights are is off DB Thats-Me's
// photo of the whole front (2007), the council's own of the middle bay
// (February 2025) and of the front from the air, and its 2025 aerial photo,
// which also shows which glass is whitewashed and which is clear.
//
// What's seen inside is a guess: a lit room, with plants against the glass.
// The bars are thicker than in life, or they'd be lost.
//
// Built along the range: `t` runs south-east down it and `s` north-east from
// it, to the roses.

/** Along the range, and out from it, on plan. */
const ALONG: Place = [0.7982, 0.6024];
const OUT: Place = [0.6024, -0.7982];

/** A place on the building: along it, out from it, and up. */
type Spot = readonly [t: number, s: number, y: number];

const on = (t: number, s: number): Place => [
  ALONG[0] * t + OUT[0] * s,
  ALONG[1] * t + OUT[1] * s,
];

const put = ([t, s, y]: Spot, up = 0): Vec => {
  const [x, z] = on(t, s);

  return [x, y + up, z];
};

const between = (p: Spot, q: Spot, k: number): Spot => [
  p[0] + (q[0] - p[0]) * k,
  p[1] + (q[1] - p[1]) * k,
  p[2] + (q[2] - p[2]) * k,
];

const long = (p: Spot, q: Spot) =>
  Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);

/** A pane's width, and how many go between the frames that hold it all up. */
const PANE = 0.647;
const FRAMED = 7;

/** Glass over the block's roofs, and the bars over that, m. */
const LIFT = 0.07;
const BAR = { half: 0.042, high: 0.07 } as const;

/** The two long slopes, as the block has them. */
const frontSlope = (s: number) => 7.47 - 0.828 * s;
const backSlope = (s: number) => 6.9 + 0.804 * s;

/** The ridge, and the lantern along it. */
const RIDGE = 0.43;

const LANTERN = {
  from: -25.7,
  to: 29.1,
  half: 1.6,
  eaves: 6.42,
  top: 7.25,
} as const;

/** North-west of here its glass is clear, and south-east it's whitewashed. */
const CLEARED = -3.3;

/** Top of the brick, and of the glass. */
const SILL = 1.1;
const HEAD = 2.94;

// Greys.
const WHITEWASH = 0xc6c6c6;
const CLEAR_ROOF = 0x727272;
const FROSTED = 0xb2b2b2;
const FROSTED_DARK = 0x747474;
const WHITE = 0xdcdcdc;
const SHADOWED = 0x8e8e8e;
const BRICK = 0x646464;
const ALUMINIUM = 0xbcbcbc;

const GLASS: Look = { tone: 0.05, day: 0.5, night: 0.12, mesh: 0 };

/** The same each time, 0 to 1. */
const roll = (n: number) => {
  let k = Math.imul(Math.round(n) ^ 0x5bd1, 0x2c1b3c6d) >>> 0;
  k = Math.imul(k ^ (k >>> 12), 0x297a2d39) >>> 0;

  return ((k ^ (k >>> 15)) >>> 0) / 4294967296;
};

/** A bar's two faces, standing off the glass from `p` to `q`. */
function bar(b: ModelBuilder, p: Vec, q: Vec, off: Vec) {
  const run = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];

  const across: Vec = [
    run[1] * off[2] - run[2] * off[1],
    run[2] * off[0] - run[0] * off[2],
    run[0] * off[1] - run[1] * off[0],
  ];

  const k = BAR.half / Math.hypot(...across);

  const move = (v: Vec, by: Vec, m: number): Vec => [
    v[0] + by[0] * m,
    v[1] + by[1] * m,
    v[2] + by[2] * m,
  ];

  const [top, end] = [move(p, off, BAR.high), move(q, off, BAR.high)];
  const inside = move(p, off, -1);

  for (const side of [k, -k])
    b.quad(inside, move(p, across, side), move(q, across, side), end, top);
}

/**
 * A slope of glass from its foot to its head, `a` and `b` each one's ends,
 * with bars up it a pane apart along its foot.
 */
function slope(
  b: ModelBuilder,
  [low, lowEnd]: [Spot, Spot],
  [high, highEnd]: [Spot, Spot],
  { clear = false, paired = false, panes = 0 } = {}
) {
  const count = panes || Math.max(1, Math.round(long(low, lowEnd) / PANE));
  const middle = put(between(low, highEnd, 0.5), -20);

  b.use(clear ? CLEAR_ROOF : WHITEWASH, clear ? 0x262626 : 0x3c3c3c);
  b.quad(
    middle,
    put(low, LIFT),
    put(lowEnd, LIFT),
    put(highEnd, LIFT),
    put(high, LIFT)
  );
  b.use(clear ? WHITE : SHADOWED);

  for (let i = 0; i <= count; i++)
    // Frames show as two bars close together.
    for (const more of paired && i % FRAMED === 0 && i < count
      ? [0, 0.3]
      : [0]) {
      const k = (i + more) / count;
      const [p, q] = [between(low, lowEnd, k), between(high, highEnd, k)];

      if (long(p, q) > 0.3) bar(b, put(p, LIFT), put(q, LIFT), [0, 1, 0]);
    }
}

/** A rounded end's roof: slopes that all come up to one point. */
function cone(b: ModelBuilder, eaves: Spot[], tops: Spot[], clear: boolean) {
  for (let i = 1; i < eaves.length; i++)
    slope(
      b,
      [eaves[i - 1], eaves[i]],
      [
        tops[Math.min(i - 1, tops.length - 1)],
        tops[Math.min(i, tops.length - 1)],
      ],
      { clear }
    );
}

/** The gutter round a roof's edge: its two sides and its top. */
function gutter(b: ModelBuilder, line: Place[], [low, high]: [number, number]) {
  b.use(ALUMINIUM);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [on(...line[i - 1]), on(...line[i])];
    const k = 0.05 / Math.hypot(q[0] - p[0], q[1] - p[1]);
    const side = [(q[1] - p[1]) * -k, (q[0] - p[0]) * k] as const;

    const corner = ([x, z]: Place, way: number, y: number): Vec => [
      x + side[0] * way,
      y,
      z + side[1] * way,
    ];

    for (const way of [1, -1])
      b.quad(
        corner(p, -way, low),
        corner(p, way, low),
        corner(q, way, low),
        corner(q, way, high),
        corner(p, way, high)
      );

    b.quad(
      corner(p, 0, low),
      corner(p, 1, high),
      corner(q, 1, high),
      corner(q, -1, high),
      corner(p, -1, high)
    );
  }
}

function lantern(b: ModelBuilder) {
  const { from, to, half, eaves, top } = LANTERN;
  const panes = Math.round((to - from) / PANE);
  const at = (i: number) => from + ((to - from) * i) / panes;
  const cleared = Math.round((CLEARED - from) / PANE);

  for (const side of [1, -1]) {
    const s = RIDGE + side * half;
    const foot = (side > 0 ? frontSlope(s) : backSlope(s)) + LIFT - 0.05;
    const edge = RIDGE + side * (half + 0.12);

    const inside = on(1.5, RIDGE);
    // The back's all clear glass.
    const split = side > 0 ? cleared : panes;

    for (const [i, j, clear] of [
      [0, split, true],
      [split, panes, false],
    ] as const) {
      if (i === j) continue;
      b.use(clear ? 0x848484 : FROSTED, 0x404040);
      wall(b, on(at(i), s), on(at(j), s), foot, eaves, inside);
      slope(
        b,
        [
          [at(i), edge, eaves - LIFT],
          [at(j), edge, eaves - LIFT],
        ],
        [
          [at(i), RIDGE, top - LIFT],
          [at(j), RIDGE, top - LIFT],
        ],
        { clear, panes: j - i }
      );
    }

    // Lights that open, propped a little dark, one frame's width in two.
    b.use(0x929292, 0x303030);

    for (let i = 3; i < panes - 3; i += 2 * FRAMED)
      wall(
        b,
        on(at(i), s + side * 0.02),
        on(at(i + 3), s + side * 0.02),
        foot + 0.14,
        eaves - 0.1,
        inside
      );

    b.use(WHITE);

    for (let i = 0; i <= panes; i++) {
      const [x, z] = on(at(i), s);
      bar(b, [x, foot, z], [x, eaves, z], [OUT[0] * side, 0, OUT[1] * side]);
    }

    gutter(
      b,
      [
        [from, s + side * 0.03],
        [to, s + side * 0.03],
      ],
      [foot - 0.04, foot + 0.1]
    );
    gutter(
      b,
      [
        [from - 0.1, edge],
        [to + 0.1, edge],
      ],
      [eaves - 0.09, eaves + 0.03]
    );
  }

  b.use(ALUMINIUM);
  board(b, on(from - 0.1, RIDGE), on(to + 0.1, RIDGE), [top, top + 0.1], 0.16);

  // Its ends.
  for (const [t, inward] of [
    [from, 5],
    [to, -5],
  ]) {
    const foot = 5.6;
    b.use(FROSTED, 0x404040);
    b.polygon(put([t + inward, RIDGE, 6.4]), [
      put([t, RIDGE - half, foot]),
      put([t, RIDGE + half, foot]),
      put([t, RIDGE + half, eaves]),
      put([t, RIDGE, top]),
      put([t, RIDGE - half, eaves]),
    ]);
    b.use(WHITE);

    const out: Vec = [
      -Math.sign(inward) * ALONG[0],
      0,
      -Math.sign(inward) * ALONG[1],
    ];

    for (const k of [-1, -0.5, 0, 0.5, 1])
      bar(
        b,
        put([t, RIDGE + k * half, foot]),
        put([t, RIDGE + k * half, top - (top - eaves) * Math.abs(k)]),
        out
      );
  }
}

/** A white frame `wide` across, dark inside: a light that opens. */
function openingLight(
  b: ModelBuilder,
  centre: Place,
  right: Place,
  out: Place,
  [wide, low, high]: [number, number, number]
) {
  const inside: Place = [centre[0] - out[0] * 5, centre[1] - out[1] * 5];

  const face = (half: number, y: number, top: number, off: number) => {
    const [p, q] = [-half, half].map((u): Place => [
      centre[0] + right[0] * u + out[0] * off,
      centre[1] + right[1] * u + out[1] * off,
    ]);

    wall(b, p, q, y, top, inside);
  };

  b.use(WHITE);
  face(wide / 2, low, high, 0);
  b.use(0x5c5c5c, 0x303030);
  face(wide / 2 - 0.07, low + 0.07, high - 0.07, 0.02);
}

/** The long front wall either side of the middle bay, all frosted glass. */
function longWall(b: ModelBuilder, from: number, to: number) {
  const s = 5.47;
  const panes = Math.round((to - from) / PANE);
  const at = (i: number) => from + ((to - from) * i) / panes;
  const inside = on((from + to) / 2, 0);

  b.use(FROSTED, 0x5a5a5a);
  wall(b, on(from, s), on(to, s), SILL, HEAD, inside);
  b.use(FROSTED_DARK, 0x3a3a3a);

  // Panes that have been changed for plain ones, here and there.
  for (let i = 0; i < panes; i++)
    if (roll(i + Math.round(from) * 71) < 0.13)
      wall(b, on(at(i), s + 0.01), on(at(i + 1), s + 0.01), SILL, HEAD, inside);

  b.use(WHITE);

  for (let i = 0; i <= panes; i++) {
    const [x, z] = on(at(i), s);
    bar(b, [x, SILL, z], [x, HEAD, z], [OUT[0], 0, OUT[1]]);
  }

  for (let i = 2; i < panes - 1; i += 4)
    openingLight(b, on(at(i + 0.5), s + 0.05), [-ALONG[0], -ALONG[1]], OUT, [
      0.52,
      SILL + 0.03,
      SILL + 0.66,
    ]);

  b.use(BRICK);
  wall(b, on(from, s + 0.08), on(to, s + 0.08), -0.8, SILL, inside);
  gutter(
    b,
    [
      [from, s + 0.03],
      [to, s + 0.03],
    ],
    [SILL - 0.05, SILL + 0.03]
  );
}

/** Clear glass round a bay, its walls' corners left to right from outside. */
function bay(
  b: ModelBuilder,
  glass: PaneBuilder,
  corners: Place[],
  start: number
) {
  const middle: Place = [
    corners.reduce((sum, p) => sum + p[0] / corners.length, 0),
    corners.reduce((sum, p) => sum + p[1] / corners.length, 0),
  ];

  const centre = on(...middle);

  /** The wall's line, `off` further out, with its corners still meeting. */
  const line = (off: number) =>
    corners.map((p, i): Place => {
      const before = corners[Math.max(i - 1, 0)];
      const after = corners[Math.min(i + 1, corners.length - 1)];
      const [dt, ds] = [after[0] - before[0], after[1] - before[1]];
      const k = off / Math.hypot(dt, ds);

      // Either way round, out is away from the middle.
      const side =
        Math.sign(ds * (p[0] - middle[0]) - dt * (p[1] - middle[1])) || 1;

      return on(p[0] + ds * k * side, p[1] - dt * k * side);
    });

  const [back, plants, front, foot] = [0.04, 0.12, 0.24, 0.3].map(line);
  let count = 0;

  for (let i = 1; i < corners.length; i++) {
    const [p, q] = [front[i - 1], front[i]];
    const width = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const panes = Math.max(1, Math.round(width / PANE));
    const stations = straight(p, q, panes);

    b.use(0x5c5c5c, 0x9c9c9c);
    wall(b, back[i - 1], back[i], SILL, 3.05, centre);
    b.use(BRICK);
    wall(b, foot[i - 1], foot[i], -0.8, SILL, centre);

    // Leaves against the glass, low down, and baskets of them hung up.
    for (let k = 0; k < width / 0.8; k++) {
      const chance = (n: number) => roll(start * 991 + (count + k) * 17 + n);
      const u = (k + 0.2 + 0.6 * chance(1)) / (width / 0.8);
      const hung = chance(2) > 0.62;
      const y = hung ? 2.42 + 0.3 * chance(3) : SILL + 0.05;
      const half = 0.16 + 0.22 * chance(4);
      const tall = hung ? 0.4 : 0.35 + 0.75 * chance(5);

      const leaf = (along: number, up: number): Vec => {
        const [m, n] = [plants[i - 1], plants[i]];
        const v = Math.min(Math.max(u + (along * half) / width, 0), 1);

        return [
          m[0] + (n[0] - m[0]) * v,
          y + up * tall,
          m[1] + (n[1] - m[1]) * v,
        ];
      };

      const tone = Math.round(0x2c + 0x34 * chance(6)) * 0x010101;
      b.use(tone, 0x1a1a1a);
      b.polygon(
        [centre[0], y, centre[1]],
        [
          leaf(-0.7, 0),
          leaf(0.6, 0),
          leaf(1, 0.55),
          leaf(0.2, 1),
          leaf(-1, 0.7),
        ]
      );
    }

    count += panes;

    for (let k = 0; k < panes; k++)
      glass.bay(stations[k], stations[k + 1], {
        bay: start + count + k,
        off: 0,
        foot: [SILL, SILL],
        head: [3.02, 3.02],
        lookAt: GLASS,
      });

    b.use(WHITE);

    for (const { at: place, out } of stations)
      bar(
        b,
        [place[0], SILL, place[1]],
        [place[0], 3.02, place[1]],
        [out[0], 0, out[1]]
      );

    b.use(ALUMINIUM);
    board(b, p, q, [SILL - 0.05, SILL + 0.04], 0.12);

    if (panes > 2) {
      const { at: place, out } = stations[1];
      const right: Place = [-out[1], out[0]];
      openingLight(
        b,
        [
          place[0] + right[0] * PANE * 0.5 + out[0] * 0.06,
          place[1] + right[1] * PANE * 0.5 + out[1] * 0.06,
        ],
        right,
        out,
        [0.56, SILL + 0.05, SILL + 0.72]
      );
    }
  }
}

/** A white door with glass over a panel, `t` or `s` running to its right. */
function door(b: ModelBuilder, centre: Place, out: Place, wide: number) {
  const right: Place = [-out[1], out[0]];
  const inside: Place = [centre[0] - out[0] * 5, centre[1] - out[1] * 5];

  const face = (
    l: number,
    r: number,
    low: number,
    high: number,
    off: number
  ) => {
    const [p, q] = [l, r].map((u): Place => [
      centre[0] + right[0] * u + out[0] * off,
      centre[1] + right[1] * u + out[1] * off,
    ]);

    wall(b, p, q, low, high, inside);
  };

  const half = wide / 2;
  b.use(WHITE, 0x101010);
  face(-half, half, -0.2, 2.5, 0);
  b.use(0x4a4a4a, 0x5a5a5a);

  const leaves = wide > 1.3 ? 2 : 1;

  for (let i = 0; i < leaves; i++) {
    const l = -half + (wide * i) / leaves + 0.08;
    face(l, l + wide / leaves - 0.16, 1.05, 2.4, 0.02);
  }
}

function middleBay(b: ModelBuilder, glass: PaneBuilder) {
  const eaves: Spot[] = [
    [6.4, 9.5, 3.02],
    [5.9, 10.8, 3.02],
    [4.4, 12.3, 3.02],
    [2.1, 13.4, 3.02],
    [-0.7, 12.8, 3.02],
    [-2.4, 11.1, 3.02],
    [-3.1, 8.3, 3.02],
  ];

  const ring: Spot[] = [
    [2.95, 8.3, 5.22],
    [2.9, 8.75, 5.22],
    [2.5, 9.25, 5.22],
    [1.8, 9.45, 5.24],
    [1.1, 9.35, 5.24],
    [0.45, 8.75, 5.24],
    [0.2, 7.6, 5.24],
  ];

  cone(b, eaves, ring, false);

  // Its straight sides, back to where they meet the long roof.
  slope(
    b,
    [
      [6.2, 5.4, 3.02],
      [6.4, 9.5, 3.02],
    ],
    [
      [2.4, 5.5, 5.52],
      [2.95, 8.3, 5.22],
    ]
  );
  slope(
    b,
    [
      [2.5, 2.9, 5.1],
      [6.2, 5.4, 3.02],
    ],
    [
      [2.5, 2.9, 5.1],
      [2.4, 5.5, 5.52],
    ],
    { panes: 5 }
  );
  slope(
    b,
    [
      [-3.1, 8.3, 3.05],
      [-3.2, 5.4, 3.05],
    ],
    [
      [0.2, 7.6, 5.24],
      [0.2, 5.4, 5.24],
    ]
  );
  slope(
    b,
    [
      [-3.2, 5.4, 3.05],
      [0.2, 2.85, 5.22],
    ],
    [
      [0.2, 5.4, 5.24],
      [0.2, 2.85, 5.24],
    ],
    { panes: 5 }
  );
  gutter(
    b,
    [[6.2, 5.8], ...eaves.map(([t, s]): Place => [t, s]), [-3.2, 5.8]],
    [2.94, 3.12]
  );

  // The lantern over it, its gable to the roses.
  const [l, r, front] = [0.08, 2.62, 7.78];
  const inside = on(1.35, 4);

  for (const [t, out] of [
    [l, -1],
    [r, 1],
  ]) {
    const way: Vec = [ALONG[0] * out, 0, ALONG[1] * out];
    b.use(FROSTED, 0x505050);
    wall(b, on(t, 2.1), on(t, front), 5.15, 6.06, inside);
    b.use(WHITE);

    for (let s = 2.6; s < front; s += PANE)
      bar(b, put([t, s, 5.2]), put([t, s, 6.06]), way);
    gutter(
      b,
      [
        [t + out * 0.03, 2.1],
        [t + out * 0.03, front],
      ],
      [5.2, 5.36]
    );
  }

  b.use(FROSTED, 0x505050);
  b.polygon(
    put([1.35, 3, 6]),
    [
      [r, front, 5.2],
      [l, front, 5.2],
      [l, front, 6.06],
      [1.55, front, 6.76],
      [r, front, 6.06],
    ].map(([t, s, y]) => put([t, s, y]))
  );
  b.use(WHITE);

  for (const k of [l, 0.8, 1.55, 2.1, r])
    bar(
      b,
      put([k, front, 5.2]),
      put([k, front, 6.76 - Math.abs(k - 1.55) * 0.5]),
      [OUT[0], 0, OUT[1]]
    );

  for (const [t, y] of [
    [-0.4, 5.92],
    [3, 6.12],
  ])
    slope(
      b,
      [
        [t, 1.95, y],
        [t, 8.12, y],
      ],
      [
        [1.65, 1.95, 6.84],
        [1.65, 8.12, 6.84],
      ]
    );

  b.use(ALUMINIUM);
  board(b, on(1.65, 1.95), on(1.65, 8.14), [6.88, 7], 0.14);

  // Round the foot of it, where the curved roof starts.
  b.use(ALUMINIUM);
  b.polygon(
    put([1.35, 8, 0]),
    ring.map(([t, s]) => put([t, s, 5.38]))
  );
  gutter(
    b,
    ring.map(([t, s]): Place => [t, s]),
    [5.2, 5.42]
  );

  bay(
    b,
    glass,
    [
      [5.72, 5.45],
      [5.9, 9.4],
      [5.5, 10.5],
      [4.1, 12],
      [2.1, 13],
      [-0.5, 12.4],
      [-2, 10.8],
      [-2.7, 8.3],
      [-2.7, 5.45],
    ],
    100
  );
  door(b, on(6.12, 7.3), ALONG, 1.05);
}

/** The end by the café, its roof clear glass. */
function southEastEnd(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far]: Spot[] = [
    [34.4, 5.7, 6.15],
    [34.4, 0.15, 6.2],
  ];

  const eaves: Spot[] = [
    [39.4, 6.4, 3.05],
    [38.9, 7.6, 3.02],
    [37.6, 9.2, 3.02],
    [35.3, 10.4, 3.02],
    [32.4, 10.2, 3.02],
    [30.3, 8.5, 3.02],
    [28.9, 5.6, 3.02],
  ];

  const back: Spot[] = [
    [34.6, -4.8, 3.05],
    [36.5, -4.4, 3.02],
    [38.1, -3.2, 3.02],
    [38.8, -2, 3.02],
    [39.5, -0.4, 3.05],
  ];

  cone(b, eaves, [near], true);
  cone(b, back, [far], true);
  slope(b, [back[4], eaves[0]], [far, near], { clear: true });
  slope(
    b,
    [
      [28.95, 5.5, 3.05],
      [34.3, 0.2, 6.18],
    ],
    [
      [34.4, 5.7, 6.15],
      [34.4, 0.2, 6.2],
    ],
    { clear: true, panes: 8 }
  );
  slope(
    b,
    [
      [29.15, 4.85, 3.35],
      [34.3, 0.25, 6.18],
    ],
    [
      [29.15, 0.4, 6.18],
      [34.3, 0.2, 6.2],
    ],
    { clear: true, panes: 8 }
  );
  slope(
    b,
    [
      [29.25, -4.4, 3.32],
      [34.6, -4.8, 3.07],
    ],
    [
      [29.2, -0.6, 5.55],
      [34.3, 0.1, 6.18],
    ],
    { clear: true }
  );

  // The wide white cappings on its ridge.
  b.use(WHITE);
  board(b, on(34.4, 5.8), on(34.4, 0), [6.22, 6.34], 0.4);
  board(b, on(29.1, 0.3), on(34.4, 0.1), [6.22, 6.34], 0.4);
  gutter(
    b,
    [...back, ...eaves].map(([t, s]): Place => [t, s]),
    [2.94, 3.12]
  );
  bay(
    b,
    glass,
    [
      [39, 2.4],
      [39, 6.3],
      [38.5, 7.4],
      [37.3, 8.9],
      [35.2, 9.9],
      [32.6, 9.8],
      [30.6, 8.2],
      [29.4, 5.6],
    ],
    200
  );
}

function northWestEnd(b: ModelBuilder, glass: PaneBuilder) {
  const top: Spot = [-31.6, 5.1, 6.52];
  const back: Spot = [-31.7, -0.6, 6.25];

  const eaves: Spot[] = [
    [-25.9, 5.5, 3.02],
    [-26.4, 7.6, 3.02],
    [-27.7, 9.1, 3.02],
    [-30, 10.2, 3.02],
    [-32.4, 9.9, 3.02],
    [-34.1, 9.2, 3.02],
    [-35.9, 7.4, 3.02],
    [-36.3, 5.1, 3.05],
  ];

  const behind: Spot[] = [
    [-35.9, -1.5, 3.05],
    [-34.8, -3.5, 3.02],
    [-33.4, -4.6, 3.02],
    [-32.7, -4.8, 3.05],
  ];

  cone(b, eaves, [top], false);
  slope(b, [eaves[7], behind[0]], [top, back], {});
  cone(b, behind, [back], true);
  slope(
    b,
    [
      [-30.8, 1.6, 6.22],
      [-25.9, 5.4, 3.05],
    ],
    [
      [-31.6, 1.6, 6.4],
      [-31.6, 5.1, 6.52],
    ],
    { panes: 6 }
  );
  gutter(
    b,
    [...eaves, ...behind].map(([t, s]): Place => [t, s]),
    [2.94, 3.12]
  );
  bay(
    b,
    glass,
    [
      [-26, 5.6],
      [-26.2, 6.9],
      [-28, 8.7],
      [-30.1, 9.8],
      [-32.3, 9.5],
      [-33.9, 8.8],
      [-35.4, 7.1],
      [-35.9, 5],
      [-35.5, -1.4],
    ],
    300
  );
}

function longRoofs(b: ModelBuilder) {
  const { from, to, half } = LANTERN;
  const eaves = 5.8;
  const top = RIDGE + half;
  const spot = (t: number, s: number): Spot => [t, s, frontSlope(s)];

  // The front, but for where the middle bay's roof runs back into it.
  for (const [l, r] of [
    [-25.5, -3.15],
    [6.25, 28.9],
  ])
    slope(b, [spot(l, eaves), spot(r, eaves)], [spot(l, top), spot(r, top)], {
      paired: true,
    });

  slope(
    b,
    [spot(-3.15, 5.5), spot(0.1, 2.9)],
    [spot(-3.15, top), spot(0.1, top)],
    { panes: 5 }
  );
  slope(
    b,
    [spot(2.6, 2.95), spot(6.25, 5.5)],
    [spot(2.6, top), spot(6.25, top)],
    { panes: 6 }
  );
  slope(
    b,
    [spot(-30.7, 1.65), spot(-25.7, 5.4)],
    [spot(-30.7, 1.55), spot(-25.7, 1.55)],
    { panes: 8 }
  );
  gutter(
    b,
    [
      [-25.5, eaves],
      [-3.1, eaves],
    ],
    [2.58, 2.76]
  );
  gutter(
    b,
    [
      [6.2, eaves],
      [28.9, eaves],
    ],
    [2.58, 2.76]
  );

  // The back, clear glass from end to end.
  const low = RIDGE - half;
  slope(
    b,
    [
      [-32.6, -5.2, backSlope(-5.2)],
      [to, -5.2, backSlope(-5.2)],
    ],
    [
      [-32.6, low, backSlope(low)],
      [to, low, backSlope(low)],
    ],
    { clear: true, paired: true }
  );

  // The ridge north-west of the lantern.
  const [l, r] = [-31.6, from];
  slope(
    b,
    [
      [l, 1.53, 6.21],
      [r, 1.53, 6.21],
    ],
    [
      [l, RIDGE, 6.88],
      [r, RIDGE, 6.88],
    ]
  );
  slope(
    b,
    [
      [l, -0.9, 6.2],
      [r, -0.9, 6.2],
    ],
    [
      [l, RIDGE, 6.9],
      [r, RIDGE, 6.9],
    ],
    { clear: true }
  );
  slope(
    b,
    [
      [l, low, backSlope(low)],
      [r, low, backSlope(low)],
    ],
    [
      [l, -0.9, 6.18],
      [r, -0.9, 6.18],
    ],
    { clear: true }
  );
}

/** The hipped glass roof behind, over the lily pond. */
function lilyHouse(b: ModelBuilder) {
  const [far, near]: Spot[] = [
    [1.7, -4.85, 4.6],
    [1.7, -2.9, 4.62],
  ];

  const corners: Spot[] = [
    [-3.2, -4.8, 3.12],
    [-3.2, -9.5, 3.14],
    [5.5, -8.7, 3.36],
    [6.2, -4.8, 3.12],
  ];

  slope(b, [corners[0], corners[1]], [near, far], { clear: true });
  slope(b, [corners[1], corners[2]], [far, far], { clear: true });
  slope(b, [corners[2], corners[3]], [far, near], { clear: true });
}

export const begoniaHouse: Civic = {
  id: "begonia-house",
  name: "Begonia House",
  osm: 27165812,
  site: [1748153.5, 5428553.2, 52.6],
  // Its few holes in the block are behind the new glass.
  instead: "glass",
  gone: surveyed,
  create: () => {
    const solid = new ModelBuilder();
    const glass = new PaneBuilder();

    longRoofs(solid);
    lantern(solid);
    longWall(solid, -25.6, -3);
    longWall(solid, 6.1, 29.1);
    door(solid, on(27.2, 5.53), OUT, 1.7);
    middleBay(solid, glass);
    southEastEnd(solid, glass);
    northWestEnd(solid, glass);
    lilyHouse(solid);
    terrace(solid);

    return { solid: solid.build(), glass: glass.build() };
  },
};

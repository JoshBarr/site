import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Place } from "./plan";
import {
  between,
  from,
  type Look,
  PaneBuilder,
  type Station,
  straight,
} from "./shapes";
import type { Civic } from "./types";

// The Michael Fowler Centre, Warren and Mahoney's concert hall of 1983: a
// concrete drum over a ring of glass foyers. The council's block has the
// drum, its pairs of piers and the foyers' outline, so what's here is what
// goes on those: the foyers' steel fins, the curved steel over and under
// them, the glass that was missed, the joints in the drum's concrete and the
// pale strips between its piers, and the stairs that hang outside.
//
// From photos: the east side is from Warren and Mahoney's of April 2024 and
// a night one on nzvenues.co.nz, the north from one of 2021 on Wikimedia
// Commons, the north-west from another night one on nzvenues.co.nz, and the
// stair over Jervois Quay from the first set and a driver's view on Commons.
// Heights are off those against the council's block.
//
// The block fills in under and around both stairs, so here each is a band
// across the face of its box. Guessed: the foyers' west side, down the lane
// beside the Town Hall, which is taken to go on the same; the arches under
// the west end of the south foyer, taken to match the east end's; and how
// bright the drum is lit at night.

const STEEL = 0xb2b2b2;
const BELLY = 0x8c8c8c;
const SEAM = 0x606060;
const FIN = 0xa4a4a4;
const RAIL = 0x3a3a3a;
const CONCRETE = 0x8e8e8e;
const DRUM = 0x7c7c7c;
const JOINT = 0x484848;
const TILE = 0xb4b4b4;
const SHADE = 0x3a3a3a;

const GLASS: Look = { tone: 0.04, day: 0.5, night: 0.1, mesh: 0 };

/** The foyers' glass, and the three rows it's in. */
const SILL = 5.62;
const HEAD = 12.27;
const ROW = (HEAD - SILL) / 3;

/** Out from the wall and up, round the steel over the glass. */
const EAVE: Place[] = [
  [0.08, 12.25],
  [0.95, 12.28],
  [1.02, 12.6],
  [0.92, 13.15],
  [0.55, 13.7],
  [0, 14.14],
  [-0.9, 14.52],
  [-1.6, 14.64],
];

/** The same, over the stairs' boxes, which the block takes up to the top. */
const BOX_EAVE: Place[] = [
  [0.08, 12.25],
  [0.95, 12.28],
  [1.02, 12.7],
  [0.92, 13.5],
  [0.55, 14.2],
  [0.05, 14.7],
  [-0.9, 14.84],
];

/** And the steel under it. */
const UNDER: Place[] = [
  [0.03, SILL],
  [0.5, SILL],
  [0.64, 5.4],
  [0.72, 4.95],
  [0.6, 4.45],
  [0.3, 4.1],
  [0.02, 3.95],
];

/** The corners of a wall's line, each facing halfway between its two sides. */
function corners(line: Place[], off = 0): Station[] {
  const outs = line.slice(1).map((q, i): Place => {
    const p = line[i];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

    return [(p[1] - q[1]) / length, (q[0] - p[0]) / length];
  });

  return line.map((at, i): Station => {
    const p = outs[Math.max(i - 1, 0)];
    const q = outs[Math.min(i, outs.length - 1)];
    const share = 1 + p[0] * q[0] + p[1] * q[1];
    const out: Place = [(p[0] + q[0]) / share, (p[1] + q[1]) / share];

    return { at: [at[0] + out[0] * off, at[1] + out[1] * off], out };
  });
}

/** Stations along each side of a line, about `each` m apart. */
const bays = (line: Station[], each: number) =>
  line.slice(1).map((q, i) => {
    const p = line[i];

    const count = Math.max(
      1,
      Math.round(Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]) / each)
    );

    return Array.from({ length: count + 1 }, (_, k) =>
      between(p, q, k / count)
    );
  });

/** A face that looks out from the wall, or the way `out` and `up` say. */
function facing(
  b: ModelBuilder,
  corner: [Vec, Vec, Vec, Vec],
  { out }: Station,
  up = 0,
  way = 1
) {
  const [p] = corner;

  b.quad(
    [p[0] - out[0] * way * 9, p[1] - up * 9, p[2] - out[1] * way * 9],
    ...corner
  );
}

/** Steel bent to a profile along a line, with a seam at each bay. */
function bent(
  b: ModelBuilder,
  line: Station[],
  profile: Place[],
  tone: number,
  every: number,
  /** Which of the profile's faces show their seams. */
  [first, last]: [number, number]
) {
  // The way each face looks: out and up.
  const looks = profile.slice(1).map(([off, y], i): Place => {
    const [before, low] = profile[i];

    return [y - low, before - off];
  });

  const down = profile[profile.length - 1][1] < profile[0][1] ? -1 : 1;
  b.use(tone);

  for (let i = 1; i < line.length; i++)
    looks.forEach(([out, up], k) => {
      const [p, q] = [profile[k], profile[k + 1]];

      facing(
        b,
        [
          from(line[i - 1], ...p),
          from(line[i], ...p),
          from(line[i], ...q),
          from(line[i - 1], ...q),
        ],
        line[i],
        up * down,
        out * down
      );
    });

  b.use(SEAM);

  for (const side of bays(line, every))
    for (const [i, s] of side.entries()) {
      if (i === 0) continue;
      const near = between(side[i - 1], s, 0.96);

      for (let k = first; k < last; k++) {
        const [out, up] = looks[k];
        const size = Math.hypot(out, up) / 0.02;
        // Just proud of the steel.

        const lift = ([off, y]: Place): Place => [
          off + (out * down) / size,
          y + (up * down) / size,
        ];

        const [p, q] = [lift(profile[k]), lift(profile[k + 1])];

        facing(
          b,
          [from(near, ...p), from(s, ...p), from(s, ...q), from(near, ...q)],
          s,
          up * down,
          out * down
        );
      }
    }
}

/** A steel fin standing out from the glass. */
function fin(b: ModelBuilder, s: Station, foot: number, deep = 0.5) {
  const [x, z] = s.out;
  const size = Math.hypot(x, z);
  const [ax, az] = [(-z / size) * 0.05, (x / size) * 0.05];

  const at = (off: number, side: number, y: number): Vec => [
    s.at[0] + x * off + ax * side,
    y,
    s.at[1] + z * off + az * side,
  ];

  const middle = at(deep / 2, 0, HEAD - 1);

  for (const [p, q, r, t] of [
    [0.06, deep, 1, 1],
    [0.06, deep, -1, -1],
    [deep, deep, -1, 1],
  ])
    b.quad(
      middle,
      at(p, r, foot),
      at(q, t, foot),
      at(q, t, HEAD),
      at(p, r, HEAD)
    );
}

/** Glass in front of a lit wall: for where the block has no hole. */
function lit(
  b: ModelBuilder,
  glass: PaneBuilder,
  side: Station[],
  foot: number
) {
  for (let i = 1; i < side.length; i++) {
    const [p, q] = [side[i - 1], side[i]];

    glass.bay(p, q, {
      bay: i,
      off: 0.14,
      foot: [foot, foot],
      head: [HEAD, HEAD],
      sill: SILL,
      rise: ROW,
      lookAt: GLASS,
    });

    for (let row = 0; row < 3; row++) {
      const low = Math.max(SILL + ROW * row, foot);
      const high = SILL + ROW * (row + 1);

      if (high <= low) continue;
      // Floors and stairs inside: no two bays quite the same.
      const tone = (i * 5 + row * 3) % 7;
      b.use(
        0x363636 + tone * 0x020202,
        [0x686868, 0x565656, 0x7c7c7c][row] + tone * 0x030303
      );
      facing(
        b,
        [
          from(p, 0.05, low),
          from(q, 0.05, low),
          from(q, 0.05, high),
          from(p, 0.05, high),
        ],
        p
      );
    }
  }
}

/** The fins along one side, and the walkways across them. */
function finned(
  b: ModelBuilder,
  side: Station[],
  { foot = SILL, deep = 0.5, last = false } = {}
) {
  b.use(FIN, 0x0c0c0c);
  side.slice(0, last ? undefined : -1).forEach((s) => fin(b, s, foot, deep));
  b.use(RAIL);
  const [p, q] = [side[0], side[side.length - 1]];

  for (const row of [1, 2]) {
    const y = SILL + ROW * row;

    if (y < foot + 0.3) continue;

    for (const [near, far, low, high, up] of [
      [deep - 0.12, deep - 0.12, y - 0.07, y + 0.07, 0],
      [0.15, deep - 0.12, y + 0.07, y + 0.07, 1],
      [0.15, deep - 0.12, y - 0.07, y - 0.07, -1],
    ])
      facing(
        b,
        [
          from(p, near, low),
          from(q, near, low),
          from(q, far, high),
          from(p, far, high),
        ],
        p,
        up,
        up ? 0 : 1
      );
  }
}

/** A length of the foyers: glass where there's none, fins, and the steel. */
function foyer(
  b: ModelBuilder,
  glass: PaneBuilder,
  line: Station[],
  profile = EAVE,
  deep = 0.5
) {
  bent(b, line, profile, STEEL, 1.5, [2, 5]);
  bent(b, line, UNDER, BELLY, 3, [1, 5]);

  bays(line, 1.5).forEach((side, i, all) => {
    lit(b, glass, side, SILL);
    finned(b, side, { deep, last: i === all.length - 1 });
  });
}

/** A concrete wall on two legs with a round arch between them. */
function arched(
  b: ModelBuilder,
  p: Station,
  q: Station,
  { foot, top, deep }: { foot: number; top: number; deep: number }
) {
  const width = Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]);
  const leg = 0.95 / width;
  const radius = (width - 1.9) / 2;
  const spring = top - 0.45 - radius;
  const STEPS = 6;

  // Round the arch from its left foot to its right.
  const round: [number, number][] = [[leg, foot]];

  for (let i = 0; i <= STEPS; i++) {
    const turn = Math.PI * (1 - i / STEPS);

    round.push([
      0.5 + (radius * Math.cos(turn)) / width,
      spring + radius * Math.sin(turn),
    ]);
  }

  round.push([1 - leg, foot]);

  const at = (t: number, off: number, y: number) =>
    from(between(p, q, t), off, y);

  const middle = at(0.5, deep / 2, spring - 0.3);
  b.use(CONCRETE);

  for (const [l, r] of [
    [0, leg],
    [1 - leg, 1],
  ])
    facing(
      b,
      [
        at(l, deep, foot),
        at(r, deep, foot),
        at(r, deep, top),
        at(l, deep, top),
      ],
      p
    );

  for (let i = 1; i < round.length; i++) {
    const [[t, y], [u, v]] = [round[i - 1], round[i]];

    // Over the arch, and then its underside.
    if (u > t)
      facing(
        b,
        [at(t, deep, y), at(u, deep, v), at(u, deep, top), at(t, deep, top)],
        p
      );
    const [near, far] = [at(t, 0.03, y), at(u, 0.03, v)];
    b.quad(
      [2 * near[0] - middle[0], 2 * y - middle[1], 2 * near[2] - middle[2]],
      near,
      far,
      at(u, deep, v),
      at(t, deep, y)
    );
  }

  for (const t of [0, 1])
    b.quad(
      middle,
      at(t, 0.03, foot),
      at(t, deep, foot),
      at(t, deep, top),
      at(t, 0.03, top)
    );

  // What's behind it is always in the shade.
  b.use(SHADE);
  facing(
    b,
    [
      at(leg, 0.03, foot),
      at(1 - leg, 0.03, foot),
      at(1 - leg, 0.03, top),
      at(leg, 0.03, top),
    ],
    p
  );
}

/** A tall slot with round ends, in concrete. */
function slot(
  b: ModelBuilder,
  p: Station,
  q: Station,
  t: number,
  [low, high]: [number, number]
) {
  const width = Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]);
  const HALF = 0.34;

  const outline = [high - HALF, low + HALF].flatMap((middle, end) =>
    Array.from({ length: 6 }, (_, i) => {
      const turn = Math.PI * (end + i / 5);

      return from(
        between(p, q, t + (Math.cos(turn) * HALF) / width),
        0.1,
        middle + Math.sin(turn) * HALF
      );
    })
  );

  b.use(SHADE, 0x6a6a6a);
  const [x, y, z] = outline[0];
  b.polygon([x - p.out[0] * 9, y, z - p.out[1] * 9], outline);
}

/** The south foyer, over the way in from Wakefield Street. */
function southFoyer(b: ModelBuilder, glass: PaneBuilder) {
  const line = corners([
    [-24.9, 27.9],
    [-31.1, 25.1],
    [-38.75, 42.25],
    [3.7, 61.15],
    [11.32, 44.12],
    [5.35, 41.4],
  ]);

  const [, north, west, south, east, link] = line;
  bent(b, line, EAVE, STEEL, 1.45, [2, 5]);

  // The front door's porch comes up in front of the middle of it.
  const porch = straight([-27.15, 47.42], [-8.2, 55.86], 14);
  const [left, right] = [porch[0], porch[14]];
  bent(b, [line[0], north, west, left], UNDER, BELLY, 2.9, [1, 5]);
  bent(b, [right, south, east, link], UNDER, BELLY, 2.9, [1, 5]);

  // The panes the photos gave are left as they are, with fins to match.
  finned(b, bays([north, west], 1.42)[0]);
  finned(b, bays([west, left], 1.42)[0]);
  finned(b, porch, { foot: 7.86 });
  finned(b, bays([right, south], 1.45)[0]);
  finned(b, bays([south, east], 1.43)[0], { last: true });

  lit(b, glass, bays([north, between(north, west, 0.44)], 1.4)[0], SILL);
  lit(b, glass, bays([between(right, south, 0.85), south], 1)[0], SILL);

  // Two arched walls hold up each end.
  for (const [p, q] of [
    [south, east],
    [north, west],
  ])
    for (const [l, r] of [
      [0.14, 0.33],
      [0.68, 0.87],
    ])
      arched(b, straightOut(p, q, l), straightOut(p, q, r), {
        foot: -0.6,
        top: 4.2,
        deep: 0.5,
      });

  // The corner by the stairs is concrete, with slots.
  const inner = straight([11.25, 44.09], [5.35, 41.4], 20);
  b.use(CONCRETE);
  facing(
    b,
    [
      from(inner[1], 0.07, SILL),
      from(inner[9], 0.07, SILL),
      from(inner[9], 0.07, HEAD),
      from(inner[1], 0.07, HEAD),
    ],
    inner[0]
  );

  for (const low of [6.3, 9.7])
    slot(b, inner[0], inner[20], 0.25, [low, low + 2.1]);
}

/** A place on a wall, facing straight out from it. */
function straightOut(p: Station, q: Station, t: number): Station {
  const [a, c] = straight([...p.at], [...q.at], 1);

  return between(a, c, t);
}

/** The stairs up to the foyers between the two parts, behind their glass. */
function link(b: ModelBuilder) {
  const [p, q] = straight([5.37, 41.2], [5.72, 33.9], 1);

  const at = (t: number, off: number, y: number) =>
    from(between(p, q, t), off, y);

  const slope: [number, number][] = [
    [0, 6.1],
    [0.3, 6.3],
    [0.85, 8.6],
    [1, 8.7],
  ];

  slope.slice(1).forEach(([t, y], i) => {
    const [s, x] = slope[i];
    b.use(CONCRETE, 0x3a3a3a);
    facing(
      b,
      [at(s, 0.05, 4), at(t, 0.05, 4), at(t, 0.05, y), at(s, 0.05, x)],
      p
    );
    b.use(RAIL);
    b.slab(
      [
        at(s, 0.06, x),
        at(t, 0.06, y),
        at(t, 0.06, y + 0.45),
        at(s, 0.06, x + 0.45),
      ],
      [p.out[0] * 0.25, 0, p.out[1] * 0.25]
    );
  });
}

/**
 * A stair hung outside the foyers, down its box's face: metres along from
 * its top landing, and the height of its underside.
 */
function stair(b: ModelBuilder, top: Station, foot: Station) {
  const length = Math.hypot(foot.at[0] - top.at[0], foot.at[1] - top.at[1]);

  const steps: [number, number][] = [
    [0.05, 9.2],
    [2.7, 9.2],
    [7, 7.1],
    [10.2, 7.1],
    [15.4, 5],
    [length - 0.05, 5],
  ];

  const at = (u: number, off: number, y: number) =>
    from(between(top, foot, u / length), off, y);

  const [NEAR, FAR] = [0.42, 0.95];

  steps.slice(1).forEach(([v, h], i) => {
    const [u, y] = steps[i];
    const middle = at((u + v) / 2, 0.6, (y + h) / 2 + 1);

    for (const [low, high, tone, glow] of [
      [0, 0.5, BELLY, 0],
      [0.5, 2.55, 0x747474, 0x8a8a8a],
      [2.55, 2.75, STEEL, 0x202020],
    ]) {
      b.use(tone, glow);
      b.quad(
        middle,
        at(u, FAR, y + low),
        at(v, FAR, h + low),
        at(v, FAR, h + high),
        at(u, FAR, y + high)
      );
    }

    b.use(BELLY);
    b.quad(
      middle,
      at(u, NEAR, y),
      at(v, NEAR, h),
      at(v, FAR, h),
      at(u, FAR, y)
    );
    b.use(STEEL);
    b.quad(
      middle,
      at(u, NEAR, y + 2.75),
      at(v, NEAR, h + 2.75),
      at(v, FAR, h + 2.75),
      at(u, FAR, y + 2.75)
    );

    // The posts between its panes.
    b.use(SEAM);
    const posts = Math.max(1, Math.round((v - u) / 1.45));

    for (let k = 1; k <= posts; k++) {
      const x = u + ((v - u) * k) / posts;
      const level = y + ((h - y) * k) / posts;
      b.quad(
        middle,
        at(x - 0.07, FAR + 0.02, level + 0.5),
        at(x, FAR + 0.02, level + 0.5),
        at(x, FAR + 0.02, level + 2.55),
        at(x - 0.07, FAR + 0.02, level + 2.55)
      );
    }
  });

  b.use(BELLY);

  for (const [u, y] of [steps[0], steps[steps.length - 1]])
    b.quad(
      at(length / 2, 0.6, 7),
      at(u, NEAR, y),
      at(u, FAR, y),
      at(u, FAR, y + 2.75),
      at(u, NEAR, y + 2.75)
    );
}

/**
 * The drum's pairs of piers, left to right round it as they're seen from
 * outside: where each pair meets the wall at the foyers' roof, and how far
 * the concrete after it leans in for each metre up, at its left and right.
 */
const PIERS: [Place, Place, [number, number]][] = [
  [
    [4.4, 23.4],
    [6.7, 23.4],
    [0.092, 0.122],
  ],
  [
    [13.3, 20.7],
    [15.3, 19.3],
    [0.117, 0.133],
  ],
  [
    [19.5, 13.8],
    [21, 11],
    [0.133, 0.147],
  ],
  [
    [23.7, 4.4],
    [24.3, 1.7],
    [0.14, 0.12],
  ],
  [
    [25, -5.2],
    [24.8, -8],
    [0.113, 0.103],
  ],
  [
    [23, -14.8],
    [21.5, -17.2],
    [0.13, 0.135],
  ],
  [
    [16.3, -22],
    [14, -23],
    [0.172, 0.176],
  ],
  [
    [7.2, -23.7],
    [4.6, -23.1],
    [0.142, 0.088],
  ],
  [
    [-1, -19.5],
    [-3, -17.9],
    [0.053, 0.008],
  ],
  [
    [-7, -12.2],
    [-8.4, -9.8],
    [0.007, 0.024],
  ],
  [
    [-11.5, -3.8],
    [-12.9, -1.2],
    [0.043, 0.07],
  ],
  [
    [-15.2, 5.8],
    [-15.2, 8.3],
    [0.13, 0.19],
  ],
  [
    [-13.2, 15],
    [-11.8, 16.8],
    [0.16, 0.145],
  ],
  [
    [-5, 21.3],
    [-2.8, 22.2],
    [0.11, 0.097],
  ],
];

/** The roof over each pair, and the way between that the strip leans. */
const TOPS: [number, number][] = [
  [24, 0.1],
  [26.6, 0.117],
  [28.1, 0.133],
  [29.4, 0.143],
  [27.3, 0.115],
  [25.6, 0.12],
  [24.8, 0.16],
  [24.8, 0.165],
  [27.1, 0.08],
  [29.4, 0.006],
  [28, 0.03],
  [25.7, 0.1],
  [23.4, 0.185],
  [23.2, 0.145],
];

/** The hall itself, over the foyers' roof. */
function drum(b: ModelBuilder) {
  const FOOT = 15;
  const COURSE = 1.9;

  PIERS.forEach(([left, right, lean], i) => {
    const next = (i + 1) % PIERS.length;
    const [p, q] = straight([...right], [...PIERS[next][0]], 1);
    const top = Math.min(TOPS[i][0], TOPS[next][0]) - 0.35;

    const at = (t: number, y: number, off: number) => {
      const k = lean[0] + (lean[1] - lean[0]) * t;

      return from(between(p, q, t), off - k * (y - FOOT), y);
    };

    // The concrete, in courses, lit from the foyers' roof at night.
    for (let y = FOOT; y < top - 0.4; y += COURSE) {
      const high = Math.min(y + COURSE, top);
      const share = (y - FOOT) / 12;
      b.use(DRUM, Math.round(0x70 - 0x40 * share) * 0x010101);
      facing(
        b,
        [
          at(0.05, y, 0.16),
          at(0.95, y, 0.16),
          at(0.95, high, 0.16),
          at(0.05, high, 0.16),
        ],
        p
      );

      if (y === FOOT) continue;
      b.use(JOINT);
      facing(
        b,
        [
          at(0.05, y - 0.06, 0.19),
          at(0.95, y - 0.06, 0.19),
          at(0.95, y + 0.06, 0.19),
          at(0.05, y + 0.06, 0.19),
        ],
        p
      );
    }

    // The pale strip between two piers, and what ties them together.
    const [s, e] = straight([...left], [...right], 1);
    const [roof, k] = TOPS[i];

    const strip = (t: number, y: number, off: number) =>
      from(between(s, e, t), off - k * (y - FOOT), y);

    b.use(TILE, 0x4a4a4a);
    facing(
      b,
      [
        strip(0.1, FOOT, 0.27),
        strip(0.9, FOOT, 0.27),
        strip(0.9, roof - 0.3, 0.27),
        strip(0.1, roof - 0.3, 0.27),
      ],
      s
    );
    b.use(DRUM, 0x202020);

    for (const y of [roof - 1.3, roof - 4.2]) {
      const [p0, p1] = [between(s, e, 0.1), between(s, e, 0.9)];

      for (const [near, far, low, high, up] of [
        [0.42, 0.42, y, y + 0.5, 0],
        [-1, 0.42, y + 0.5, y + 0.5, 1],
        [-1, 0.42, y, y, -1],
      ])
        facing(
          b,
          [
            from(p0, near, low),
            from(p1, near, low),
            from(p1, far, high),
            from(p0, far, high),
          ],
          s,
          up,
          up ? 0 : 1
        );
    }
  });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  southFoyer(b, glass);
  link(b);

  // East, round to Jervois Quay: the photos gave some of its panes.
  const east = corners([
    [5.75, 33.86],
    [16.65, 29.03],
    [23.97, 17.83],
    [28.87, 5.22],
    [30.47, -5.1],
  ]);

  bent(b, east, EAVE, STEEL, 1.5, [2, 5]);
  bent(b, east, UNDER, BELLY, 3, [1, 5]);
  bays(east, 1.47).forEach((side, i) => {
    finned(b, side);

    if (i === 1 || i === 2) lit(b, glass, side, SILL);
  });

  // Its south end is a concrete pier with a slot, against the stairs.
  const [pier, beyond] = straight([5.78, 33.85], [16.65, 29.03], 1);
  b.use(CONCRETE);
  facing(
    b,
    [
      from(pier, 0.07, 3.9),
      from(between(pier, beyond, 0.13), 0.07, 3.9),
      from(between(pier, beyond, 0.13), 0.07, HEAD),
      from(pier, 0.07, HEAD),
    ],
    pier
  );
  slot(b, pier, beyond, 0.065, [6.4, 8.6]);

  // Over Jervois Quay: a stair from the south end down to the north.
  const quay = corners([
    [30.95, -5.12],
    [36.72, -6.42],
    [32.35, -24.85],
    [27.85, -23.8],
  ]);

  foyer(b, glass, quay, BOX_EAVE, 0.36);
  const [quayTop, quayFoot] = straight([36.72, -6.42], [32.35, -24.85], 1);
  stair(b, quayTop, quayFoot);

  foyer(
    b,
    glass,
    corners([
      [27.85, -23.12],
      [19.42, -30.67],
      [7.1, -31.96],
    ])
  );

  // Toward the square: the other stair, down to the north too.
  const square = corners([
    [7.5, -33.95],
    [5.72, -36.86],
    [-10.78, -27.32],
    [-7.92, -22.32],
  ]);

  foyer(b, glass, square, BOX_EAVE, 0.36);
  const [squareFoot, squareTop] = straight([5.72, -36.86], [-10.78, -27.32], 1);
  stair(b, squareTop, squareFoot);

  // The lane by the Town Hall, where the block's eaves are well out.
  const lane = corners([
    [-5.62, -21.62],
    [-12.72, -12.82],
    [-18.62, -1.25],
    [-21.92, 11.3],
    [-18.52, 21.3],
  ]);

  const shifted = EAVE.map(([off, y]): Place => [off + 1.35, y]);
  bent(b, lane, [[0.08, 12.25], ...shifted.slice(1)], STEEL, 1.5, [2, 5]);
  bent(b, lane, UNDER, BELLY, 3, [1, 5]);
  bays(lane, 1.5).forEach((side) => {
    lit(b, glass, side, SILL);
    finned(b, side);
  });

  drum(b);

  return { solid: b.build(), glass: glass.build() };
}

export const michaelFowler: Civic = {
  id: "michael-fowler",
  name: "Michael Fowler Centre",
  osm: 190555300,
  site: [1748879.8, 5427590.9, 2.1],
  create,
};

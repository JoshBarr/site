import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Wellington Airport's international pier, and The Rock at its elbow (Studio
// Pacific Architecture with Warren and Mahoney, 2010): two boulders in strips of
// dark copper with standing seams, that step in and out past one another and
// leave black cracks between them.
//
// The boulders' size and shape are the council's 2022 model, whose own skin is
// smooth. The strips and the cracks go the way they do on the architects' roof
// plan; the prow's window, the bay under it and the skirt round the other's
// foot are off ArchDaily's and Studio Pacific's photos of 2010 and one on
// Commons taken from the apron. The prow's walls are taken out of the council's
// block, so that its window and bay are real ones. The hotel's struts and signs
// are off Commons' photos of it, and the gates' numbers off the council's own.
//
// Guessed: how far each strip stands out, where the prow's window stops beside
// the pier, and the rooms behind the glass.

interface Boulder {
  middle: Place;
  /** How far out its walls are, every 15 degrees round from north by east. */
  ring: number[];
  /** Where its walls turn in to its top, and how much higher that goes. */
  eave: number;
  rise: number;
  /** The way across its strips, on plan. */
  across: Place;
  /** How far along the strips its two far ends lie, for each 10 m across. */
  lean: Span;
}

const PROW: Boulder = {
  middle: [-19.5, -15],
  ring: [
    8.2, 8.4, 9.1, 10, 11.6, 11.7, 9.8, 8.4, 8.3, 8.5, 9.2, 9.8, 10.2, 9.9, 9.8,
    9.5, 9.3, 9.4, 9.6, 10.4, 11, 11.1, 9.8, 8.7,
  ],
  eave: 8.45,
  rise: 3.55,
  across: [0.94, 0.34],
  lean: [0.5, 5],
};

const GREAT: Boulder = {
  middle: [-1, -8],
  ring: [
    9.6, 10, 11.1, 13, 13.6, 12.7, 12.8, 13.3, 13.8, 14.2, 13.8, 13.8, 12.8, 11,
    10.6, 11.2, 13, 14.5, 13.8, 12.4, 10.9, 10, 9.7, 9.8,
  ],
  eave: 10.15,
  rise: 3.35,
  across: [0.96, -0.28],
  lean: [1.6, 2.1],
};

interface Strip {
  /** From where to where across the boulder, and how far out it stands. */
  s: Span;
  out: number;
  tone: number;
  /** How low its two ends come: the one over the apron, and the one behind. */
  foot: Span;
}

const GROUND = -0.7;

const COPPER = 0x626262;
const BRIGHT = 0x6e6e6e;
const DULL = 0x565656;
const SEAM = 0x7e7e7e;
const CRACK = 0x3a3a3a;
const SKIRT = 0x545454;
const SILL = 0xd0d0d0;
const LINING = 0x9a9a9a;
const CONCRETE = 0x8e8e8e;

const CLEAR: Look = { tone: 0.05, day: 0.6, night: 0.14, mesh: 0 };

const roll = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;

  return x - Math.floor(x);
};

/** How far out its walls are, a bearing from its middle. */
function reach({ ring }: Boulder, bearing: number) {
  const at = (((bearing % 360) + 360) % 360) / 15;
  const i = Math.floor(at);
  const [p, q] = [ring[i % 24], ring[(i + 1) % 24]];

  return p + (q - p) * (at - i);
}

const bearingOf = (x: number, z: number) => (Math.atan2(x, -z) * 180) / Math.PI;

/** How high its skin is over a point, `x` and `z` from its middle. */
function height(rock: Boulder, x: number, z: number) {
  const share = Math.min(1, Math.hypot(x, z) / reach(rock, bearingOf(x, z)));

  return rock.eave + rock.rise * (1 - share * share) ** 0.6;
}

/** Where a line across its strips meets its walls: over the apron, and behind. */
function chord(rock: Boulder, s: number): Span {
  const [ax, az] = rock.across;
  const [bx, bz] = [az, -ax];

  const start = (Math.abs(s) / 10) * rock.lean[s < 0 ? 0 : 1];

  const ends = [1, -1].map((way) => {
    let t = 0;

    for (let step = 0; step < 400; step++) {
      const [x, z] = [
        ax * s + bx * (start + (t + 0.05) * way),
        az * s + bz * (start + (t + 0.05) * way),
      ];

      if (Math.hypot(x, z) > reach(rock, bearingOf(x, z))) break;
      t += 0.05;
    }

    return start + t * way;
  });

  return [ends[0], ends[1]];
}

/** Where a strip's skin bends on its way over, from one wall to the other. */
const BENDS = [1, 0.9, 0.68, 0.38, 0, -0.38, -0.68, -0.9, -1];

/** The line of a strip's edge, from its foot over the top and down again. */
function line(
  rock: Boulder,
  s: number,
  out: number,
  [front, back]: Span,
  seed: number
): Vec[] {
  const [ax, az] = rock.across;
  const [bx, bz] = [az, -ax];
  const [near, far] = chord(rock, s);
  const [middle, half] = [(near + far) / 2, (near - far) / 2];

  const at = (t: number, y: number): Vec => [
    rock.middle[0] + ax * s + bx * t,
    y,
    rock.middle[1] + az * s + bz * t,
  ];

  const over = BENDS.map((bend, k): Vec => {
    // The bends wander from strip to strip, which is what makes its facets.
    const inner = Math.abs(bend) < 0.95 && bend !== 0;
    const f = bend + (inner ? (roll(seed * 9 + k) - 0.5) * 0.12 : 0);
    const t = middle + half * f;

    const y = height(rock, ax * s + bx * t, az * s + bz * t);

    return at(t + out * f, y + out * (1 - f ** 4));
  });

  const wall = (t: number, way: number, foot: number): Vec[] => {
    const belly =
      foot + (rock.eave - foot) * (0.42 + roll(seed * 5 + way) * 0.2);

    return [
      at(t + way * out * 0.85, foot),
      at(t + way * (out + 0.16 + roll(seed * 3 + way) * 0.14), belly),
    ];
  };

  return [
    ...wall(near, 1, front),
    ...over,
    ...wall(far, -1, back).toReversed(),
  ];
}

const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/** A strip of copper over a boulder, with its edges and its seams. */
function strip(b: ModelBuilder, rock: Boulder, strips: Strip[], place: number) {
  const one = strips[place];
  const seed = place * 7 + 3;
  const inside: Vec = [rock.middle[0], 3, rock.middle[1]];
  const edges = one.s.map((s, i) => line(rock, s, one.out, one.foot, seed + i));
  const under = one.s.map((s, i) => line(rock, s, 0, one.foot, seed + i));
  const [p, q] = edges;

  b.use(one.tone);

  for (let i = 1; i < p.length; i++)
    b.quad(inside, p[i - 1], q[i - 1], q[i], p[i]);

  // What shows of its thickness, down in the cracks and at its feet.
  b.use(DULL);

  // One that stands further out hides the edge of the next one along.
  const beside = [strips[place - 1], strips[place + 1]].map((next, i) =>
    next && Math.abs(next.s[1 - i] - one.s[i]) < 0.1 ? next.out : 0
  );

  edges.forEach((edge, i) => {
    if (beside[i] > one.out) return;

    const from = mix(edge[6], edges[1 - i][6], 0.5);

    for (let k = 1; k < edge.length; k++)
      b.quad(from, edge[k - 1], edge[k], under[i][k], under[i][k - 1]);
  });

  for (const k of [0, p.length - 1])
    b.quad([p[k][0], 40, p[k][2]], p[k], q[k], under[1][k], under[0][k]);

  const n = Math.max(1, Math.round((one.s[1] - one.s[0]) / 0.88));
  const [ax, az] = rock.across;

  b.use(SEAM);

  for (let k = 0; k <= n; k++) {
    if (beside[k === 0 ? 0 : 1] > one.out && (k === 0 || k === n)) continue;

    const t = Math.min(0.985, Math.max(0.015, k / n));

    const base = p.map((point, i) => mix(point, q[i], t));

    // Each seam lies just clear of the sheets it joins.
    const over = base.map((point): Vec => {
      const d = [
        point[0] - inside[0],
        point[1] - inside[1],
        point[2] - inside[2],
      ];

      const far = Math.hypot(d[0], d[1], d[2]) / 0.05;

      return [
        point[0] + d[0] / far,
        point[1] + d[1] / far,
        point[2] + d[2] / far,
      ];
    });

    const [l, r] = [-0.035, 0.035].map((d) =>
      over.map(([x, y, z]): Vec => [x + ax * d, y, z + az * d])
    );

    for (let i = 1; i < base.length; i++)
      b.quad(inside, l[i - 1], r[i - 1], r[i], l[i]);
  }
}

/** The black of the cracks, close over the council's own skin. */
function cracks(b: ModelBuilder, rock: Boulder, strips: Strip[]) {
  const inside: Vec = [rock.middle[0], 3, rock.middle[1]];

  b.use(CRACK);

  for (let i = 1; i < strips.length; i++) {
    const [last, next] = [strips[i - 1], strips[i]];

    if (next.s[0] - last.s[1] < 0.1) continue;

    const foot: Span = [
      Math.min(last.foot[0], next.foot[0]),
      Math.min(last.foot[1], next.foot[1]),
    ];

    const [p, q] = [last.s[1] - 0.05, next.s[0] + 0.05].map((s) =>
      line(rock, s, 0.1, foot, 1)
    );

    for (let k = 1; k < p.length; k++)
      b.quad(inside, p[k - 1], q[k - 1], q[k], p[k]);
  }
}

/** Heights and distances out from its walls, round from one bearing to another. */
function round(
  b: ModelBuilder,
  rock: Boulder,
  bearings: number[],
  outline: Span[],
  facing: 1 | -1 = 1
) {
  const at = (bearing: number, [out, y]: Span): Vec => {
    const far = reach(rock, bearing) + out;
    const angle = (bearing * Math.PI) / 180;

    return [
      rock.middle[0] + Math.sin(angle) * far,
      y,
      rock.middle[1] - Math.cos(angle) * far,
    ];
  };

  for (let i = 1; i < bearings.length; i++) {
    const [from, to] = [bearings[i - 1], bearings[i]];
    const half = (from + to) / 2;

    for (let k = 1; k < outline.length; k++) {
      const [p, q] = [outline[k - 1], outline[k]];
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const long = Math.hypot(dx, dy);

      // It faces out of the outline, to the right going up it.
      const inside = at(half, [
        (p[0] + q[0]) / 2 - (dy / long) * facing,
        (p[1] + q[1]) / 2 + (dx / long) * facing,
      ]);

      b.quad(inside, at(from, p), at(to, p), at(to, q), at(from, q));
    }
  }
}

const every = (from: number, to: number, step: number) => {
  const n = Math.max(1, Math.round(Math.abs(to - from) / step));

  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

/** Where a bearing's line comes out of its walls, and `out` m past that. */
function spot(rock: Boulder, bearing: number, out: number, y: number): Vec {
  const angle = (bearing * Math.PI) / 180;
  const far = reach(rock, bearing) + out;

  return [
    rock.middle[0] + Math.sin(angle) * far,
    y,
    rock.middle[1] - Math.cos(angle) * far,
  ];
}

/** A sheet of strips along its walls, with its ends and its seams. */
function sheet(
  b: ModelBuilder,
  rock: Boulder,
  [from, to]: Span,
  outline: Span[],
  tone: number
) {
  b.use(tone);
  round(b, rock, every(from, to, 8), outline);
  b.use(DULL);

  const middle = (from + to) / 2;

  for (const bearing of [from, to])
    b.polygon(
      spot(rock, middle, outline[0][0], outline[0][1]),
      outline.map(([out, y]) => spot(rock, bearing, out, y))
    );

  b.use(SEAM);

  for (const bearing of every(from - 0.2, to + 0.2, 3.8))
    round(
      b,
      rock,
      [bearing + 0.16, bearing - 0.16],
      outline.slice(1, -1).map(([out, y]): Span => [out + 0.05, y])
    );
}

/** The prow's window goes from behind its nose round to the pier. */
const WINDOW: Span = [250, 372];
const GLASS: Span = [4.95, 7.35];
const CHIN: Span = [2.5, 4.75];

/** The bay for the carts under it, and the leg that comes down beside that. */
const BAY: Span = [303, 368];

function prow(b: ModelBuilder, glass: PaneBuilder) {
  const rock = PROW;
  const all = every(WINDOW[1], WINDOW[0], 10);
  const deep = -4.6;

  // The room: a floor, a timber ceiling and a wall at its back, all lit.
  b.use(0x6a6a6a, 0x242424);
  round(
    b,
    rock,
    all,
    [
      [deep, 4.8],
      [0, 4.8],
    ],
    -1
  );
  b.use(LINING, 0x606060);
  round(b, rock, all, [
    [0, 7.6],
    [deep, 7.9],
  ]);
  b.use(LINING, 0x484848);
  round(b, rock, all, [
    [deep, 4.8],
    [deep, 7.9],
  ]);

  // Lamps in its ceiling, and black ribs between its sheets of ply.
  all.slice(1, -1).forEach((bearing, i) => {
    b.use(CRACK);
    b.cylinder(
      spot(rock, bearing, deep + 0.05, 4.8),
      spot(rock, bearing + (i % 2 ? 7 : -7), deep + 0.05, 7.85),
      0.06
    );
    b.use(0x808080, 0xffffff);
    round(
      b,
      rock,
      [bearing + 1.4, bearing - 1.4],
      [
        [-2, 7.68],
        [-2.4, 7.71],
      ]
    );
  });

  // What closes the room and the bay off from the rest, at both ends.
  for (const bearing of WINDOW)
    for (const [low, high, back, front] of [
      [GROUND, 4.8, deep - 2, 0.75],
      [4.8, 8.4, 0, 0.75],
      [4.8, 7.9, deep, 0],
    ]) {
      if (front > 0) b.use(DULL);
      else b.use(LINING, 0x484848);

      b.quad(
        spot(rock, bearing + 30, 0, 4),
        spot(rock, bearing, back, low),
        spot(rock, bearing, front, low),
        spot(rock, bearing, front, high),
        spot(rock, bearing, back, high)
      );
    }

  // And the cracks past them, down to the ground.
  b.use(CRACK);

  for (const [from, to] of [
    [WINDOW[0], WINDOW[0] - 12],
    [WINDOW[1] + 12, WINDOW[1]],
  ])
    round(
      b,
      rock,
      [from, to],
      [
        [0.12, GROUND],
        [0.12, 8.4],
      ]
    );

  const place = (bearing: number): Place => {
    const [x, , z] = spot(rock, bearing, -0.05, 0);

    return [x, z];
  };

  for (let i = 1; i < all.length; i++) {
    const [p, q] = straight(place(all[i - 1]), place(all[i]), 1);

    glass.bay(p, q, {
      bay: i - 1,
      off: 0,
      foot: [GLASS[0], GLASS[0]],
      head: [GLASS[1], GLASS[1]],
      lookAt: CLEAR,
    });
  }

  b.use(SILL);
  round(b, rock, all, [
    [0, CHIN[1] - 0.02],
    [0.34, CHIN[1]],
    [0.34, GLASS[0]],
    [-0.1, GLASS[0] + 0.02],
  ]);

  // Over it a brow, and under it a chin, in sheets that step like the rest.
  const sheets: [Span, out: number][] = [
    [[372, 353], 0.75],
    [[353, 337], 1.05],
    [[336, 321], 0.8],
    [[321, 304], 1.35],
    [[303, 284], 0.95],
    [[284, 268], 1.2],
    [[267, 250], 0.7],
  ];

  b.use(CRACK);
  round(b, rock, all, [
    [-0.1, CHIN[0] - 0.1],
    [-0.1, CHIN[1]],
  ]);

  sheets.forEach(([span, out], i) => {
    const tone = [COPPER, BRIGHT, DULL][i % 3];
    const peak = 9.3 + roll(i + 60) * 0.7 + (i === 3 ? 0.5 : 0);
    const foot = CHIN[0] + (roll(i + 40) - 0.5) * 0.5;
    const belly = 3.4 + roll(i + 50) * 0.5;

    sheet(
      b,
      rock,
      span,
      [
        [-0.4, GLASS[1]],
        [out - 0.3, GLASS[1]],
        [out, 8.1],
        [out - 0.25, peak],
        [out - 1.6, peak + 1.15],
        [out - 2.7, peak + 1.1],
      ],
      tone
    );
    sheet(
      b,
      rock,
      span,
      [
        [-0.9, foot],
        [out - 0.6, foot],
        [out - 0.3, belly],
        [out - 0.45, CHIN[1] - 0.05],
        [-0.1, CHIN[1]],
      ],
      tone === BRIGHT ? COPPER : BRIGHT
    );
  });

  // The leg, which spreads as it comes down, and stands on the ground.
  sheet(
    b,
    rock,
    [BAY[0], WINDOW[0]],
    [
      [-0.6, GROUND],
      [-0.35, GROUND],
      [0.1, 1.2],
      [0.18, CHIN[0] + 0.3],
      [-0.1, CHIN[0] + 0.3],
    ],
    COPPER
  );

  // The bay itself: dark, with posts and a wall far back.
  b.use(0x4a4a4a, 0x141414);
  round(b, rock, every(WINDOW[1], WINDOW[0], 14), [
    [-6.4, GROUND],
    [-6.4, 2.9],
  ]);
  b.use(0x5a5a5a, 0x1c1c1c);
  round(b, rock, every(WINDOW[1], WINDOW[0], 14), [
    [0, CHIN[0] + 0.2],
    [-6.4, 2.9],
  ]);
  b.use(CONCRETE);

  for (const bearing of [357, 334, 313]) {
    const [x, , z] = spot(rock, bearing, -2.4, 0);

    b.box([x - 0.25, GROUND, z - 0.25], [x + 0.25, 2.9, z + 0.25]);
  }
}

/** The wide foot of the great boulder: its line on the apron, going west. */
const FOOT: Place[] = [
  [11.6, -14.2],
  [11.1, -16.9],
  [10.9, -18.8],
  [10.1, -20],
  [9.3, -20.75],
  [7.1, -20.85],
];

const BESIDE: Place[] = [
  [1, -21.3],
  [-0.1, -21.65],
  [-2.3, -21.45],
  [-4.2, -20.1],
  [-6.2, -18.75],
];

function skirt(b: ModelBuilder, glass: PaneBuilder) {
  const { middle } = GREAT;
  const inside: Vec = [middle[0], 0, middle[1]];

  for (const outline of [FOOT, BESIDE]) {
    // It leans in from shoulder height to meet the strips over it.
    const rows = [
      [GROUND, 0.12],
      [2.6, 0.3],
      [5, 0.12],
      [6.2, -0.7],
      [7.25, -2.1],
    ].map(([y, out]) =>
      outline.map(([x, z]): Vec => {
        const [dx, dz] = [x - middle[0], z - middle[1]];
        const far = Math.hypot(dx, dz);

        return [x + (dx / far) * out, y, z + (dz / far) * out];
      })
    );

    rows.slice(1).forEach((row, r) => {
      const last = rows[r];

      for (let i = 1; i < row.length; i++) {
        b.use((r + i) % 2 ? SKIRT : 0x5e5e5e);

        // Split one way and then the other, for its facets.
        if ((r + i) % 2) {
          b.triangle(inside, last[i - 1], last[i], row[i]);
          b.triangle(inside, last[i - 1], row[i], row[i - 1]);
        } else {
          b.triangle(inside, last[i - 1], last[i], row[i - 1]);
          b.triangle(inside, last[i], row[i], row[i - 1]);
        }
      }
    });
  }

  // The pale kerb that it stands on.
  b.use(SILL);

  for (const outline of [FOOT, BESIDE])
    outline.slice(1).forEach((p, i) => {
      const e = new Elevation(b, outline[i], p);
      e.moulding(
        [0, e.length],
        [
          [0.2, GROUND],
          [0.2, GROUND + 0.24],
          [0.05, GROUND + 0.24],
        ],
        false
      );
    });

  // Between them a brow, a wide low window, and a dark store under that.
  const e = new Elevation(b, [7.1, -20.85], [1, -21.3]);
  const all: Span = [0, e.length];

  b.use(0x4e4e4e);
  e.face(
    [
      [all[0], 5, 0.12],
      [all[1], 5, 0.12],
      [all[1] + 0.2, 7.25, -2.1],
      [all[0] - 0.2, 7.25, -2.1],
    ],
    [0, 0.7, 1]
  );
  b.use(0x464646);
  e.skin(all, [GROUND, 5], 0.06, []);
  b.use(SILL);
  e.block([0.25, e.length - 0.3], [4.82, 4.92], 0.2, 0.06);
  e.block([0.25, e.length - 0.3], [2.62, 2.74], 0.24, 0.06);

  for (const u of [0.3, e.length - 0.35])
    e.block([u - 0.05, u + 0.05], [2.7, 4.86], 0.2, 0.06, "upright");
  e.glaze(
    glass,
    { u: [0.35, e.length - 0.4], y: [2.74, 4.82] },
    { v: 0.17, across: 4, lit: 1, glow: 0x70, behind: 0x40, look: CLEAR }
  );
  b.use(CRACK);
  e.face(
    [
      [0.5, GROUND, 0.08],
      [e.length - 0.5, GROUND, 0.08],
      [e.length - 0.5, 2.1, 0.08],
      [0.5, 2.1, 0.08],
    ],
    [0, 0, 1]
  );
}

/** The long window high on the great boulder, over its skirt. */
function lookout(b: ModelBuilder, glass: PaneBuilder) {
  const bearings = every(50, 8, 7);

  const place = (bearing: number): Place => {
    const angle = (bearing * Math.PI) / 180;
    const far = reach(GREAT, bearing) + 0.2;

    return [
      GREAT.middle[0] + Math.sin(angle) * far,
      GREAT.middle[1] - Math.cos(angle) * far,
    ];
  };

  for (let i = 1; i < bearings.length; i++) {
    const e = new Elevation(b, place(bearings[i - 1]), place(bearings[i]));

    e.glaze(
      glass,
      { u: [0, e.length], y: [7.45, 9.3] },
      { v: 0, across: 1, lit: 1, glow: 0x90, behind: 0x4c, look: CLEAR }
    );
    b.use(SILL);
    e.block([0, e.length], [7.2, 7.45], 0.16, -0.3);
  }

  // The council's skin shows pale between the strips over it, and beside it.
  b.use(CRACK);
  round(b, GREAT, every(100, -6, 8), [
    [0.1, 9.1],
    [0.24, 10],
    [0.2, 10.4],
    [-0.9, 11.1],
  ]);
  round(b, GREAT, every(9, -6, 8), [
    [0.14, 7],
    [0.12, 9.2],
  ]);
  b.use(SKIRT);
  round(b, GREAT, every(62, -18, 8), [
    [0.12, 6.7],
    [0.14, 7.25],
    [-0.5, 7.7],
  ]);
}

/** The blue glass roof in the dip between the two, over the way through. */
function between(b: ModelBuilder) {
  const e = new Elevation(b, [-6.6, -17.2], [-8.3, -19.2]);

  b.use(0x5a5a5a, 0x383838);
  e.block([-0.6, e.length + 0.6], [5.9, 8], 0.5, -0.6);
  b.use(SILL);

  for (const y of [5.85, 6.9, 7.95])
    e.block([-0.6, e.length + 0.6], [y, y + 0.1], 0.6, 0.4);
}

const PROW_STRIPS: Strip[] = [
  { s: [-10.9, -9.9], out: 0.7, tone: DULL, foot: [7.4, 7.4] },
  { s: [-9.9, -8.6], out: 0.85, tone: BRIGHT, foot: [7.4, 7.4] },
  { s: [-8.6, -6.7], out: 1, tone: COPPER, foot: [7.4, 7.4] },
  { s: [-6.1, -4.3], out: 0.8, tone: BRIGHT, foot: [7.4, GROUND] },
  { s: [-4.3, -2.5], out: 0.55, tone: COPPER, foot: [7.4, GROUND] },
  { s: [-1.7, 0], out: 0.8, tone: COPPER, foot: [GROUND, 7] },
  { s: [0, 1.7], out: 0.5, tone: DULL, foot: [GROUND, 7] },
  { s: [2.4, 4], out: 0.85, tone: BRIGHT, foot: [GROUND, 7] },
  { s: [4, 5.6], out: 0.55, tone: COPPER, foot: [GROUND, 7] },
  { s: [6.2, 8], out: 0.7, tone: COPPER, foot: [GROUND, 7] },
  { s: [8, 9.7], out: 0.4, tone: DULL, foot: [GROUND, 7] },
];

const GREAT_STRIPS: Strip[] = [
  { s: [-14.4, -13.1], out: 0.6, tone: DULL, foot: [7.2, 7.2] },
  { s: [-13.1, -11.4], out: 0.4, tone: COPPER, foot: [7.2, 7.2] },
  { s: [-10.8, -8.8], out: 0.65, tone: COPPER, foot: [7.2, 7.2] },
  { s: [-8.8, -6.9], out: 0.9, tone: BRIGHT, foot: [7.2, 7.2] },
  { s: [-6.2, -4.3], out: 0.7, tone: COPPER, foot: [7.2, 7.2] },
  { s: [-4.3, -2.3], out: 1, tone: COPPER, foot: [7.2, 7.2] },
  { s: [-1.7, 0.4], out: 0.75, tone: BRIGHT, foot: [7.2, 7.2] },
  { s: [0.4, 2.3], out: 1.05, tone: COPPER, foot: [7.2, 7.2] },
  { s: [3, 5], out: 0.85, tone: DULL, foot: [9.3, 7.2] },
  { s: [5, 7], out: 1.1, tone: COPPER, foot: [9.3, 7.2] },
  { s: [7.7, 9.6], out: 0.8, tone: BRIGHT, foot: [9.3, 7.2] },
  { s: [9.6, 11.3], out: 0.55, tone: COPPER, foot: [9.3, 7.2] },
  { s: [11.9, 13.4], out: 0.4, tone: DULL, foot: [7.2, 7.2] },
];

/** White figures' boards along the pier, for the pilots. */
function gates(b: ModelBuilder) {
  const south = new Elevation(b, [-39.5, 31.8], [16, 60]);

  for (const [text, u] of [
    ["22", 18.4],
    ["21", 38.4],
  ] as const) {
    b.use(0xd8d8d8, 0x707070);
    south.block([u - 0.95, u + 0.95], [6.2, 7.5], 0.24, 0);
    b.use(0x3a3a3a);
    south.letters(text, [u, 6.5, 0.25], 0.8, { depth: 0.01, flat: true });
  }
}

/** The hotel over the pier's end: its signs, and the struts over its door. */
function hotel(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, [43.5, 33.3], [118.3, 38.6]);
  const east = new Elevation(b, [118.3, 38.6], [119.72, 19.4]);

  b.use(0x5a5a5a, 0xa0a0a0);
  south.letters("RYDGES", [3.3, 23.3, 0.16], 1, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });
  east.letters("RYDGES", [9.6, 10.75, 0.75], 0.85, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });
  b.use(0xb0b0b0);

  for (const [left, foot, right] of [
    [3.4, 6, 8.2],
    [11, 13.4, 15.8],
  ]) {
    const [low, high] = [5.1, 11.8];

    for (const head of [left, right])
      east.shape(
        [
          [foot - 0.28, low],
          [foot + 0.28, low],
          [head + 0.32, high],
          [head - 0.32, high],
        ],
        0.62,
        0.12
      );
  }

  // Its end's windows are in the same three bands as its long sides, but in
  // narrow lights between panels.
  for (const [low, high] of [
    [21.44, 23.04],
    [17.94, 19.64],
    [14.64, 16.24],
  ]) {
    b.use(0x4a4a4a);
    east.block([0.1, east.length - 0.1], [low - 0.08, high + 0.08], 0.08, 0);

    for (let k = 0; k < 10; k++) {
      const u = 0.35 + k * 1.86;
      const y: Span = [low, high];

      east.glaze(
        glass,
        { u: [u, u + 0.85], y },
        { v: 0.14, across: 1, seed: k * 3 + low, lit: 0.45, glow: 0x80 }
      );
      b.use(k % 3 ? 0x8a8a8a : 0x767676);
      east.face(
        [
          [u + 0.93, low, 0.12],
          [u + 1.78, low, 0.12],
          [u + 1.78, high, 0.12],
          [u + 0.93, high, 0.12],
        ],
        [0, 0, 1]
      );
    }
  }

  // Down beside the door it's a patchwork of glass and panels.
  for (const [e, from, cols] of [
    [east, 0.1, 14],
    [south, south.length - 6.6, 5],
  ] as const) {
    const pane = 1.33;
    const rows = [5.1, 6.6, 7.9, 9.2, 11.7];

    b.use(0x424242);
    e.face(
      [
        [from, rows[0], 0.08],
        [from + pane * cols, rows[0], 0.08],
        [from + pane * cols, rows[4], 0.08],
        [from, rows[4], 0.08],
      ],
      [0, 0, 1]
    );

    for (let i = 0; i < cols * 4; i++) {
      const u = from + (i % cols) * pane;
      const row = Math.floor(i / cols);
      const kind = roll(i * 3 + cols);

      if (kind < 0.45) b.use(0x505050, 0x484848);
      else b.use(kind < 0.65 ? 0x6e6e6e : kind < 0.85 ? 0x868686 : 0xa8a8a8);

      e.face(
        [
          [u + 0.05, rows[row] + 0.05, 0.1],
          [u + pane - 0.05, rows[row] + 0.05, 0.1],
          [u + pane - 0.05, rows[row + 1] - 0.05, 0.1],
          [u + 0.05, rows[row + 1] - 0.05, 0.1],
        ],
        [0, 0, 1]
      );
    }
  }

  // The underside of the rooms over it, which hang out past the door.
  b.use(0xa0a0a0);
  east.block([0, east.length], [11.7, 12.3], 0.66, 0.02);
}

export const airportInternational: Civic = {
  id: "airportInternational",
  name: "The Rock, Wellington Airport International Terminal",
  osm: 641354985,
  site: [1751524.5, 5423251, 4.5],
  gone: [
    // The prow's walls, under its eaves.
    {
      outline: [
        [-31, -25],
        [-17.9, -25],
        [-17.9, -21.5],
        [-26.5, -21],
        [-27.2, -11.5],
        [-31, -11.5],
      ],
      high: 8.95,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const [rock, strips] of [
      [PROW, PROW_STRIPS],
      [GREAT, GREAT_STRIPS],
    ] as const) {
      strips.forEach((_, i) => strip(b, rock, strips, i));
      cracks(b, rock, strips);
    }

    prow(b, glass);
    skirt(b, glass);
    lookout(b, glass);
    between(b);
    gates(b);
    hotel(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

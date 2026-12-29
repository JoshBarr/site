import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// St Barnabas's Anglican Church on Grafton Road, Roseneath: a small white
// timber church of 1899 by Joshua Charlesworth, whose open belfry, with its
// crossed timbers and shingled spire, Frederick de Jersey Clere added in 1907.
//
// The street front, the belfry and the porch are off Vivienne Morrell's photos
// for Heritage New Zealand of 2011 and one square on from Oriental Bay's
// history site; the windows and buttresses down the sides off the council's
// aerial photos of 2022 and 2025.
//
// The block has the belfry as a solid box and the porch with a low flat roof:
// `gone` leaves out the first, and the porch's gable here covers the second.
//
// Guessed: the far side of the belfry, and the glass in the east window, which
// only the aerial photos show.

const WHITE = 0xc4c4c4;
const TRIM = 0xd0d0d0;
const BOARDS = 0xb8b8b8;
const JOINT = 0x969696;
const ROOF = 0x5a5a5a;
const EDGE = 0x484848;
const SHINGLES = 0x7a7a7a;
const COURSE = 0x646464;
const DOOR = 0x505050;
const IRON = 0x3a3a3a;
const LEAD = 0x8a8a8a;
const INK = 0x4a4a4a;
const GLOW = 0x90;

/** Dark glass with a sheen by day. */
const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

const lancet = (u: number, wide: number, y: Span, rise: number): Opening => ({
  u: [u - wide / 2, u + wide / 2],
  y,
  rise,
  pointed: true,
});

/** Glass in a pointed window, over a dark wall that's lit at night. */
function arched(e: Elevation, glass: PaneBuilder, hole: Opening, seed: number) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const spring = top - (hole.rise ?? 0);
  const line = head(hole);

  e.b.use(0x343434, (GLOW - (Math.round(seed) % 4) * 12) * 0x010101);
  e.face(
    [[l, sill], [r, sill], ...line.toReversed()].map(([u, y]): Vec => [
      u,
      y,
      0.04,
    ]),
    [0, 0, 1]
  );

  const stations = straight(e.place(l, 0.08), e.place(r, 0.08), 2);

  for (const [i, heads] of [
    [0, [spring, top]],
    [1, [top, spring]],
  ] satisfies [number, Span][])
    glass.bay(stations[i], stations[i + 1], {
      bay: i,
      off: 0,
      foot: [sill, sill],
      head: heads,
      lookAt: DIM,
    });
}

/** A pointed window in a white frame, under a moulding with turned-up ends. */
function pointed(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { hood = true, seed = 1 } = {}
) {
  const { b } = e;
  const [l, r] = hole.u;
  const u = (l + r) / 2;
  const half = (r - l) / 2;

  arched(e, glass, hole, seed);

  // Diamonds of lead, and the bar across where the head begins.
  const spring = hole.y[1] - (hole.rise ?? 0);
  b.use(LEAD, 0x181818);
  e.block(hole.u, [spring - 0.02, spring + 0.02], 0.12, 0.09, "hung");

  b.use(TRIM);
  e.surround(hole, 0.07, 0.15);
  e.block([l - 0.12, r + 0.12], [hole.y[0] - 0.1, hole.y[0]], 0.2);

  if (!hood) return;

  const over = lancet(
    u,
    half * 2 + 0.24,
    [hole.y[0], hole.y[1] + 0.13],
    (hole.rise ?? 0) + 0.11
  );

  e.band(head(over), 0.06, 0.2);

  for (const side of [-1, 1]) {
    const at = u + side * (half + 0.18);

    e.block([at - 0.07, at + 0.07], [spring - 0.08, spring], 0.2, 0, "hung");
  }
}

/** A buttress of boards that steps back twice, its slopes capped. */
function buttress(e: Elevation, u: number, foot: number, [low, high]: Span) {
  const wide = 0.17;

  e.b.use(WHITE);
  e.moulding(
    [u - wide, u + wide],
    [
      [0, foot],
      [0.78, foot],
      [0.78, low],
      [0.42, low + 0.45],
      [0.42, high],
      [0, high + 0.45],
    ]
  );
  e.b.use(TRIM);
  e.moulding(
    [u - wide - 0.03, u + wide + 0.03],
    [
      [0.8, low - 0.06],
      [0.83, low],
      [0.42, low + 0.5],
    ],
    false
  );
}

/** A gable's slopes, where its middle and its top are. */
interface Gable {
  middle: number;
  top: number;
  pitch: number;
  /** How far out each side its eaves are from its middle, and how far forward. */
  reach: number;
  out: number;
}

const slopeAt = ({ middle, top, pitch }: Gable, u: number) =>
  top - Math.abs(u - middle) * pitch;

/** The white boards along a gable's edges, under the roof's dark one. */
function barges(e: Elevation, gable: Gable, wide: number) {
  const { b } = e;
  const { middle, reach, out } = gable;

  const line = (down: number) =>
    [middle - reach, middle, middle + reach].map((u): Span => [
      u,
      slopeAt(gable, u) - down,
    ]);

  b.use(TRIM);
  e.band(line(wide * 1.25), wide, out + 0.03, out - 0.05);
  b.use(EDGE);
  e.band(line(0.02), 0.05, out + 0.06, out - 0.1);
}

/** A gable's open timbers: a collar, a post and what else there is. */
function truss(e: Elevation, gable: Gable, collars: number[], foot: number) {
  const { b } = e;
  const { middle, out } = gable;
  const v: [number, number] = [out - 0.02, out - 0.12];

  b.use(TRIM);

  for (const y of collars) {
    const half = (gable.top - 0.2 - y) / gable.pitch;

    e.block([middle - half, middle + half], [y - 0.06, y + 0.06], ...v);
  }

  e.block([middle - 0.06, middle + 0.06], [foot, gable.top - 0.1], ...v);
}

const NAVE: [Place, Place] = [
  [-4.06, -2.71],
  [1.08, 3.67],
];

const MAIN: Gable = {
  middle: 4.1,
  top: 7.14,
  pitch: 0.8,
  reach: 4.6,
  out: 0.46,
};

const FONT: Gable = {
  middle: 1.8,
  top: 5.27,
  pitch: 0.84,
  reach: 2.3,
  out: 0.47,
};

const PORCH: Gable = {
  middle: 2.05,
  top: 5.2,
  pitch: 0.87,
  reach: 2.3,
  out: 0.42,
};

/** The gable by the road that the font's behind, and the big one over it. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const main = new Elevation(b, ...NAVE);
  barges(main, MAIN, 0.26);
  b.use(TRIM);
  main.block([0, 0.75], [1.8, 1.9], 0.07);
  buttress(main, 0.2, -1, [1.1, 2.6]);

  const e = new Elevation(b, [-4.77, 0.87], [-2.55, 3.79]);
  barges(e, FONT, 0.2);
  truss(e, FONT, [4.52, 4.1], 3.92);
  const { middle, out } = FONT;

  const circle = Array.from({ length: 11 }, (_, i): Span => {
    const angle = (i / 10) * Math.PI * 2;

    return [middle + Math.cos(angle) * 0.2, 4.52 + Math.sin(angle) * 0.2];
  });

  e.band(circle, -0.06, out - 0.01, out - 0.09);

  for (const u of [0.7, 2.9])
    pointed(e, glass, lancet(u, 0.44, [2.14, 3.3], 0.42), { seed: 3 });

  // The moulding under the windows, which goes round its sides too.
  b.use(TRIM);

  for (const [wall, r] of [
    [e, e.length],
    [new Elevation(b, [-2.55, -0.83], [-4.77, 0.87]), 2.8],
    [new Elevation(b, [-2.55, 3.79], [-0.25, 2.03]), 2.89],
  ] as const)
    wall.moulding(
      [-0.07, r + 0.07],
      [
        [0, 1.78],
        [0.1, 1.8],
        [0.1, 1.86],
        [0, 1.95],
      ],
      false
    );

  // Its notice, under a small peak.
  b.use(TRIM);
  e.shape(
    [
      [1.42, 2.24],
      [2.18, 2.24],
      [2.18, 2.94],
      [1.8, 3.1],
      [1.42, 2.94],
    ],
    0.08
  );
  b.use(INK);
  e.letters("Saint Barnabas", [1.8, 2.8, 0.085], 0.085, {
    flat: true,
    depth: 0.005,
  });

  for (const y of [2.68, 2.58, 2.48, 2.38])
    e.row([1.52, 2.08], [y, y + 0.03], 0.085, 0.6, 0.56);

  // Buttresses set across its corners.
  for (const [u, side] of [
    [0, -1],
    [e.length, 1],
  ]) {
    const [p, q] = [e.place(u, 0), e.place(u + side, 1)];
    const [x, z] = [(q[0] - p[0]) / Math.SQRT2, (q[1] - p[1]) / Math.SQRT2];

    const across = new Elevation(b, [p[0] - z, p[1] + x], [p[0] + z, p[1] - x]);

    buttress(across, 1, -0.6, [1.9, 2.75]);
  }
}

/** The porch: a gable with the wide round-headed doorway in it. */
function porch(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-3.93, 5.8], [-1.35, 8.97]);
  const { middle, reach, out } = PORCH;
  const foot = -0.6;
  const floor = 0.55;
  const spring = 2.62;

  const door: Opening = {
    u: [middle - 0.76, middle + 0.76],
    y: [floor, 3.62],
    rise: 1,
    pointed: true,
  };

  const arch = head(door);
  const wall = 0.13;

  // Its front wall: up to the arch, then over it to the roof.
  b.use(BOARDS);
  e.skin(
    [-0.03, 4.12],
    [foot, spring],
    wall,
    [{ u: door.u, y: [floor, spring] }],
    -0.1
  );

  const upper: Span[] = [
    [-0.03, spring],
    [door.u[0], spring],
    ...arch,
    [door.u[1], spring],
    [4.12, spring],
  ];

  for (let i = 1; i < upper.length; i++) {
    const [p, q] = [upper[i - 1], upper[i]];

    if (q[0] - p[0] < 1e-6) continue;
    e.face(
      [
        [p[0], p[1], wall],
        [q[0], q[1], wall],
        [q[0], slopeAt(PORCH, q[0]) - 0.06, wall],
        [p[0], slopeAt(PORCH, p[0]) - 0.06, wall],
      ],
      [0, 0, 1]
    );
  }

  // The joints of its boards.
  b.use(JOINT);

  for (let y = foot + 0.24; y < 4.8; y += 0.2) {
    const half = Math.min((5.1 - y) / PORCH.pitch, 2.05);

    const gap = y < floor ? 0 : y < 3.75 ? 0.86 : 0;

    for (const [from, to] of gap
      ? [
          [middle - half, middle - gap],
          [middle + gap, middle + half],
        ]
      : [[middle - half, middle + half]])
      e.face(
        [
          [from, y, wall + 0.008],
          [to, y, wall + 0.008],
          [to, y + 0.025, wall + 0.008],
          [from, y + 0.025, wall + 0.008],
        ],
        [0, 0, 1]
      );
  }

  // Its sides where they come up past the block, and the corner boards.
  b.use(TRIM);

  for (const u of [0.02, 3.95])
    e.block([u - 0.03, u + 0.12], [foot, 3.3], 0.17);

  // The doors, with long hinges that curl back, and the light over them.
  b.use(DOOR);
  e.face(
    [
      [door.u[0], floor, 0.02],
      [door.u[1], floor, 0.02],
      [door.u[1], spring, 0.02],
      [door.u[0], spring, 0.02],
    ],
    [0, 0, 1]
  );
  e.glaze(
    glass,
    { u: door.u, y: [spring, 3.62] },
    { v: 0.08, across: 4, lit: 1, glow: 0x80 }
  );
  b.use(BOARDS);
  e.skin(
    door.u,
    [spring, 3.62],
    wall - 0.005,
    [{ ...door, y: [spring, 3.62] }],
    0
  );
  b.use(TRIM);
  e.block(door.u, [spring - 0.06, spring + 0.04], 0.07, -0.04);
  e.band(arch, 0.12, 0.19);

  for (const side of [-1, 1])
    e.block(
      [middle + side * 0.76 - 0.06, middle + side * 0.76 + 0.06],
      [floor, spring],
      0.19,
      0,
      "upright"
    );

  b.use(IRON);
  e.block(
    [middle - 0.015, middle + 0.015],
    [floor, spring - 0.06],
    0.035,
    0.02,
    "upright"
  );

  for (const side of [-1, 1])
    for (const y of [1.15, 2.1]) {
      const [from, to] = [middle + side * 0.66, middle + side * 0.1];

      e.block(
        [Math.min(from, to), Math.max(from, to)],
        [y - 0.025, y + 0.025],
        0.035,
        0.02,
        "hung"
      );

      const curl = Array.from({ length: 7 }, (_, i): Span => {
        const angle = Math.PI * (0.62 - (i / 6) * 1.24);

        return [
          middle + side * (0.62 - Math.cos(angle) * 0.24),
          y + Math.sin(angle) * 0.24,
        ];
      });

      for (let i = 1; i < curl.length; i++) {
        const [p, q] = [curl[i - 1], curl[i]];

        e.face(
          [
            [p[0], p[1], 0.035],
            [q[0], q[1], 0.035],
            [q[0] + side * 0.04, q[1], 0.035],
            [p[0] + side * 0.04, p[1], 0.035],
          ],
          [0, 0, 1]
        );
      }
    }

  // The roof back to the church's.
  for (const side of [-1, 1]) {
    const u = middle + side * reach;
    const [top, low] = [PORCH.top, slopeAt(PORCH, u)];

    b.use(ROOF);
    e.face(
      [
        [middle, top, out],
        [u, low, out],
        [u, low, -5.4],
        [middle, top, -5.4],
      ],
      [side, 1, 0]
    );
    b.use(BOARDS);
    e.face(
      [
        [middle, top - 0.06, out],
        [u, low - 0.06, out],
        [u, low - 0.06, -5.4],
        [middle, top - 0.06, -5.4],
      ],
      [-side, -1, 0]
    );
    b.use(TRIM);
    e.face(
      [
        [u, low, out],
        [u, low - 0.14, out],
        [u, low - 0.14, -5.4],
        [u, low, -5.4],
      ],
      [side, 0, 0]
    );
  }

  barges(e, PORCH, 0.2);
  truss(e, PORCH, [4], 3.82);
}

/** The long side over the harbour. */
function north(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [7.53, -12.02], [-4.06, -2.71]);

  for (const u of [4.6, 7.4, 10.15, 12.9])
    pointed(e, glass, lancet(u, 0.42, [1.5, 3.05], 0.4), {
      seed: u * 11,
      hood: false,
    });

  for (const u of [0.35, 3.2, 6, 8.75, 11.5, 14.45])
    buttress(e, u, -3.4, [1.1, 2.3]);

  // The gutter.
  b.use(TRIM);
  e.block([-0.4, e.length + 0.4], [3.26, 3.4], 0.5, 0.4);
}

/** The gable over the altar, with its three windows. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [12.67, -5.63], [7.53, -12.02]);
  barges(e, MAIN, 0.26);

  for (const [u, sill, top] of [
    [3.55, 3.3, 5],
    [4.1, 3.3, 5.5],
    [4.65, 3.3, 5],
  ])
    pointed(e, glass, lancet(u, 0.38, [sill, top], 0.36), {
      hood: false,
      seed: 5,
    });

  for (const u of [0.2, 3, 5.2, 8]) buttress(e, u, -3.4, [1.1, 2.4]);
}

/** A square timber from place to place. */
function timber(b: ModelBuilder, p: Vec, q: Vec, half: number) {
  const d = [0, 1, 2].map((k) => q[k] - p[k]);
  const length = Math.hypot(...d);
  const flat = Math.hypot(d[0], d[2]);

  // Square to it: level along the tower's sides, and square to that.
  const side =
    flat < length * 0.2 ? [0.602, 0, 0.799] : [-d[2] / flat, 0, d[0] / flat];

  const over = [
    (d[1] * side[2] - d[2] * side[1]) / length,
    (d[2] * side[0] - d[0] * side[2]) / length,
    (d[0] * side[1] - d[1] * side[0]) / length,
  ];

  b.loft(
    [p, q].map((end) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([m, n]): Vec => [
        end[0] + (side[0] * m + over[0] * n) * half,
        end[1] + (side[1] * m + over[1] * n) * half,
        end[2] + (side[2] * m + over[2] * n) * half,
      ])
    ),
    { caps: false }
  );
}

/** The open belfry astride the front gable, and its spire. */
function belfry(b: ModelBuilder) {
  const e = new Elevation(b, [-2.232, -0.099], [-1.028, 1.499]);

  /** How far its posts are from its middle: they lean in as they go up. */
  const spread = (y: number) => 0.67 - (y - 5.4) * 0.012;

  const corner = (i: number, y: number, more = 0): Vec => {
    const half = spread(y);

    const [m, n] = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ][i % 4];

    return e.at([1 + m * (half + more), y, n * half * 0.93]);
  };

  b.use(TRIM);

  for (let i = 0; i < 4; i++) {
    timber(b, corner(i, 4.5), corner(i, 9.75), 0.075);

    for (const y of [9.62, 8.5, 8.27, 6.62, 5.58])
      timber(b, corner(i, y), corner(i + 1, y), 0.05);

    for (const [low, high] of [
      [6.68, 8.22],
      [5.62, 6.56],
    ]) {
      timber(b, corner(i, low), corner(i + 1, high), 0.045);
      timber(b, corner(i + 1, low), corner(i, high), 0.045);
    }

    // The short braces in the corners of the bell's stage.
    const mix = (p: Vec, q: Vec, t: number): Vec => [
      p[0] + (q[0] - p[0]) * t,
      p[1] + (q[1] - p[1]) * t,
      p[2] + (q[2] - p[2]) * t,
    ];

    for (const [post, along] of [
      [i, 0.2],
      [i + 1, 0.8],
    ])
      timber(
        b,
        corner(post, 9.36),
        mix(corner(i, 9.58), corner(i + 1, 9.58), along),
        0.035
      );

    // The curved brackets that spread its feet onto the roof.
    const [m, n] = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ][i];

    const curve = [
      [6.2, 0],
      [5.5, 0.05],
      [4.95, 0.2],
      [4.5, 0.46],
      [4.15, 0.72],
    ];

    b.loft(
      curve.map(([y, out], k): Vec[] => {
        const half = spread(y);
        const wide = 0.09 + k * 0.012;

        return [
          [out, 0.05],
          [out + wide * 2, 0.05],
          [out + wide * 2, -0.05],
          [out, -0.05],
        ].map(([more, side]) =>
          e.at([
            1 + m * (half + more),
            y + (n < 0 ? 1.4 : 0) * (k / 4),
            n * half * 0.93 + side,
          ])
        );
      }),
      { caps: false }
    );
  }

  // The bell, under the beam it swings from.
  b.use(IRON);
  b.loft(
    [
      [9.02, 0.24],
      [9.1, 0.19],
      [9.3, 0.13],
      [9.44, 0.1],
      [9.5, 0.04],
    ].map(([y, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return e.at([
          1 + Math.cos(angle) * radius,
          y,
          Math.sin(angle) * radius,
        ]);
      })
    )
  );
  b.use(TRIM);
  timber(b, e.at([0.35, 9.55, 0]), e.at([1.65, 9.55, 0]), 0.06);

  // The spire, kicked out at its foot, its shingles in courses.
  const spire = (y: number) =>
    y < 9.95 ? 0.84 - (y - 9.7) * 0.6 : 0.69 - ((y - 9.95) / 2.95) * 0.64;

  const square = (y: number, more = 0): Vec[] =>
    [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([m, n]) =>
      e.at([1 + m * (spire(y) + more), y, n * (spire(y) + more)])
    );

  b.use(TRIM);
  b.loft([
    square(9.62, -0.03).map(([x, , z]): Vec => [x, 9.62, z]),
    square(9.7, -0.02),
  ]);
  b.use(SHINGLES);
  b.loft([square(9.7), square(9.95), square(12.9)]);
  b.use(COURSE);

  for (let i = 0; i < 9; i++) {
    const y = 10.1 + i * 0.3;

    b.loft([square(y, 0.012), square(y + 0.04, 0.012)], { caps: false });
  }

  // The thin cross on it.
  b.use(IRON);
  timber(b, e.at([1, 12.85, 0]), e.at([1, 13.85, 0]), 0.025);
  timber(b, e.at([0.74, 13.42, 0]), e.at([1.26, 13.42, 0]), 0.025);
}

/** The roofs and the wall that the block's solid belfry went down through. */
function patch(b: ModelBuilder) {
  const e = new Elevation(b, ...NAVE);

  for (const side of [-1, 1])
    for (const [middle, top, pitch, from, to] of [
      [MAIN.middle, MAIN.top, MAIN.pitch, -0.55, MAIN.out],
      [MAIN.middle, FONT.top, FONT.pitch, -0.1, 1.15],
    ]) {
      const u = middle + side * 0.95;

      b.use(ROOF);
      e.face(
        [
          [middle, top + 0.02, from],
          [u, top + 0.02 - 0.95 * pitch, from],
          [u, top + 0.02 - 0.95 * pitch, to],
          [middle, top + 0.02, to],
        ],
        [side, 1, 0]
      );
    }

  b.use(BOARDS);
  e.face(
    [
      [3.15, 4.4, 0.01],
      [5.05, 4.4, 0.01],
      [5.05, 6.2, 0.01],
      [4.1, 6.98, 0.01],
      [3.15, 6.2, 0.01],
    ],
    [0, 0, 1]
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  front(b, glass);
  porch(b, glass);
  north(b, glass);
  east(b, glass);
  belfry(b);
  patch(b);

  return { solid: b.build(), glass: glass.build() };
}

export const stBarnabas: Civic = {
  id: "stBarnabas",
  name: "St Barnabas Anglican Church, Roseneath",
  osm: 331715614,
  site: [1750934.8, 5427748.5, 43.6],
  gone: [
    {
      outline: [
        [-2.72, 0.48],
        [-1.73, 1.8],
        [-0.52, 0.91],
        [-1.51, -0.41],
      ],
      high: 14,
    },
  ],
  create,
};

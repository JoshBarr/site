import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  type Gable,
  gableWall,
  pitched,
  slopeAt,
  strip,
  verge,
} from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { terrace, deck } from "./havanaBarFront";
import { havanaSign } from "./havanaSign";
import type { Place } from "./plan";
import { panelled } from "./sextonsCottage";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";
import { type Weathered, weathered } from "./weathered";

// Havana Bar at 32 to 34 Wigan Street: two workers' cottages of the 1900s,
// their old paint left to peel, with an alley between them that's roofed in
// clear plastic and lined with offcuts of old boards.
//
// The front, the alley, the terrace and the deck are off three photos the
// site's owner gave (2026), with the cameras worked out from them so that they
// could be measured. The roofs are off the council's aerial of 2025 and its
// lidar.
//
// Guessed: how far back the alley's roof goes, the rooms behind the windows,
// and all of the back and the far sides, which no photo shows.

/** `u` to the right along the front, and `v` out towards the street. */
const on = (u: number, v: number): Place => [
  u * 0.9135 - v * 0.4067,
  u * 0.4067 + v * 0.9135,
];

const FOOT = -1.5;

/** The front walls of both, and how far back the main roofs go. */
const FRONT = 5.76;
const REAR = -5.6;

const IRON = 0x8c8c8c;
const RIB = 0x7a7a7a;
const FLASHING = 0xa8a8a8;
const SKYLIGHT = 0x3e3e3e;
const PIPE = 0x8a8a8a;
const LIGHT = 0xffffff;

/** The west one's: blue trim on red boards. */
const BLUE = 0xa0a0a0;
const TIMBER = 0x404040;

/** The east one's: dark red trim on green. */
const RED = 0x585858;
const GREEN = 0x868686;

const grey = (k: number) => Math.round(k) * 0x010101;
const greys = (...tones: number[]) => tones.map(grey);

const WEST: Gable = {
  middle: -3.45,
  top: 6.5,
  pitch: 0.707,
  reach: 2.6,
  out: 5.92,
};

const EAST: Gable = {
  middle: 2.55,
  top: 6.1,
  pitch: 0.67,
  reach: 2.66,
  out: 5.95,
};

/** The one across the back of the west cottage. */
const CROSS: Gable = {
  middle: 7.05,
  top: 6.1,
  pitch: 0.7,
  reach: 1.6,
  out: 0,
};

const REDS: Omit<Weathered, "seed"> = {
  tones: () => greys(0x5e, 0x66, 0x6c, 0x70, 0x76, 0x7e),
  joint: 0x424242,
  every: 0.165,
  longest: 3.6,
  v: FRONT,
  bare: greys(0x54, 0x5a, 0x86, 0x90),
  worn: 0.6,
};

const GREENS: Omit<Weathered, "seed"> = {
  tones: () => greys(0x7c, 0x84, 0x88, 0x8e),
  joint: 0x4c4c4c,
  every: 0.165,
  longest: 3,
  v: FRONT,
  bare: greys(0xa4, 0xb0, 0xb8, 0x64),
  worn: 0.62,
};

/** Offcuts of old boards, from white to nearly black. */
const OFFCUTS: Omit<Weathered, "seed"> = {
  tones: () => greys(0x44, 0x50, 0x5a, 0x66, 0x74, 0x84, 0x9a),
  joint: 0x3a3a3a,
  every: 0.15,
  longest: 1.15,
  v: 0,
  lap: 0.024,
  bare: greys(0xa8, 0x94, 0x50),
  worn: 0.3,
};

/** Plain boards, for the sides and the back. */
const SIDES: Omit<Weathered, "seed"> = {
  tones: () => greys(0x72, 0x78, 0x7e),
  joint: 0x505050,
  every: 0.2,
  longest: 5,
  v: 0,
};

export const CLEAR: Look = { tone: 0.04, day: 0.42, night: 0.1, mesh: 0 };
const FROSTED: Look = { tone: 0.32, day: 0.85, night: 0.45, mesh: 0 };

/** A pane, from its sill to its head. */
export const pane = (
  e: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [sill, top] }: Opening,
  v: number,
  look: Look
) => {
  const [from, to] = straight(e.place(l, v), e.place(r, v), 1);

  glass.bay(from, to, {
    bay: 0,
    off: 0,
    foot: [sill, sill],
    head: [top, top],
    lookAt: look,
  });
};

/** A thin line painted on the glass, just inside its edge. */
function lined(
  e: Elevation,
  { u: [l, r], y: [low, high] }: Opening,
  v: number
) {
  const [a, c, s, t] = [l + 0.035, r - 0.035, low + 0.035, high - 0.035];

  for (const [u, y] of [
    [
      [a, a + 0.008],
      [s, t],
    ],
    [
      [c - 0.008, c],
      [s, t],
    ],
    [
      [a, c],
      [s, s + 0.008],
    ],
    [
      [a, c],
      [t - 0.008, t],
    ],
  ] as const)
    strip(e, u, y, v);
}

/** Half of the bar's scrollwork, from its top to its foot, in a box 2 high. */
const SCROLLS: readonly (readonly Span[])[] = [
  [
    [0, 0.98],
    [0.07, 0.8],
    [0.02, 0.66],
  ],
  [
    [0.05, 0.62],
    [0.2, 0.68],
    [0.36, 0.56],
    [0.34, 0.4],
    [0.22, 0.38],
    [0.2, 0.48],
  ],
  [
    [0.42, 0.3],
    [0.48, 0.08],
    [0.42, -0.14],
    [0.3, -0.1],
    [0.32, 0.02],
  ],
  [
    [0.42, -0.2],
    [0.32, -0.46],
    [0.14, -0.68],
    [0, -0.95],
  ],
  [
    [0.05, -0.16],
    [0.2, -0.24],
    [0.18, -0.4],
    [0.06, -0.36],
  ],
];

/** The bar's scrollwork, on glass or a sign, about its middle. */
function scrolls(
  e: Elevation,
  [u, y]: Span,
  size: number,
  v: number,
  wide = 0.045
) {
  for (const side of [-1, 1])
    for (const curl of SCROLLS) {
      const line = curl.map(([a, c]): Vec => [
        u + side * a * size,
        y + c * size,
        v,
      ]);

      line.slice(1).forEach((q, i) => {
        const p = line[i];
        const [du, dy] = [q[0] - p[0], q[1] - p[1]];
        const k = (wide * size) / Math.hypot(du, dy);

        // Each a little long, so that there's no gap at the bends.
        const at = (from: Vec, on: number, side: number): Vec => [
          from[0] + (du * on - dy * side) * k,
          from[1] + (dy * on + du * side) * k,
          v,
        ];

        e.face(
          [at(p, -0.5, 1), at(p, -0.5, -1), at(q, 0.5, -1), at(q, 0.5, 1)],
          [0, 0, 1]
        );
      });
    }
}

/** The inside of a room: its floor, its ceiling and three walls. */
export function room(
  e: Elevation,
  [l, r]: Span,
  [floor, ceiling]: Span,
  [back, front]: Span,
  { wall, glow }: { wall: number; glow: number }
) {
  const { b } = e;

  const box = (u: number, y: number, v: number): Vec => [
    u ? r : l,
    y ? ceiling : floor,
    v ? front : back,
  ];

  b.use(0x4a4a4a, grey(glow * 0.35));
  e.face([box(0, 0, 0), box(1, 0, 0), box(1, 0, 1), box(0, 0, 1)], [0, 1, 0]);
  b.use(0x9a9a9a, grey(glow * 0.7));
  e.face([box(0, 1, 0), box(1, 1, 0), box(1, 1, 1), box(0, 1, 1)], [0, -1, 0]);
  b.use(wall, grey(glow));
  e.face([box(0, 0, 0), box(1, 0, 0), box(1, 1, 0), box(0, 1, 0)], [0, 0, 1]);
  b.use(wall, grey(glow * 0.8));
  e.face([box(0, 0, 0), box(0, 0, 1), box(0, 1, 1), box(0, 1, 0)], [1, 0, 0]);
  e.face([box(1, 0, 0), box(1, 0, 1), box(1, 1, 1), box(1, 1, 0)], [-1, 0, 0]);
}

/** A curtain tied back to one side of a window, in folds. */
function curtain(
  e: Elevation,
  [tied, loose]: Span,
  [low, high]: Span,
  v: number
) {
  const folds = 8;
  const width = loose - tied;
  const waist = low + (high - low) * 0.32;

  const at = (i: number, y: number): Vec => {
    const drawn = y >= high ? 1 : y > low + 0.02 ? 0.34 : 0.5;

    return [tied + ((width * i) / folds) * drawn, y, v + (i % 2) * 0.05];
  };

  for (let i = 0; i < folds; i++) {
    e.b.use(i % 2 ? 0xb4b4b4 : 0x9c9c9c, i % 2 ? 0x8a8a8a : 0x747474);

    for (const [y, z] of [
      [waist, high],
      [low, waist],
    ])
      e.face([at(i, y), at(i + 1, y), at(i + 1, z), at(i, z)], [0, 0, 1]);
  }
}

/** A lamp hung in a room, lit. */
export function pendant(e: Elevation, [u, y, v]: Vec, ceiling: number) {
  const { b } = e;
  b.use(0x3c3c3c);
  e.block([u - 0.008, u + 0.008], [y, ceiling], v + 0.008, v - 0.008);
  b.use(0x808080, LIGHT);
  b.sides = 6;
  b.cylinder(e.at([u, y - 0.12, v]), e.at([u, y + 0.1, v]), 0.09);
  b.sides = 8;
}

/** The turned spike on the point of a gable. */
export function finial(
  e: Elevation,
  u: number,
  v: number,
  [foot, neck, tip]: readonly [number, number, number],
  half: number
) {
  const ring = (k: number, y: number) =>
    [
      [-k, -k],
      [k, -k],
      [k, k],
      [-k, k],
    ].map(([a, c]) => e.at([u + a, y, v + c]));

  e.b.use(0xacacac);
  e.b.loft([ring(half, foot), ring(half, neck - 0.05)]);
  e.b.loft([ring(half * 1.25, neck - 0.05), ring(half * 1.25, neck)]);
  e.b.loft(
    [
      ring(half * 0.62, neck),
      ring(half * 0.8, neck + 0.07),
      ring(half * 0.5, neck + 0.16),
      ring(0.006, tip),
    ],
    { caps: false }
  );
}

/** Where the paint's come off a sloping board: slivers of what's under it. */
function peeled(
  e: Elevation,
  gable: Gable,
  spots: readonly (readonly [u: number, long: number, down: number])[],
  v: number
) {
  for (const [u, long, down] of spots) {
    const at = (d: number, k: number): Vec => [
      u + d,
      slopeAt(gable, u + d) - down - k,
      v,
    ];

    e.face(
      [
        at(0, 0.03),
        at(long * 0.2, 0.075),
        at(long * 0.8, 0.06),
        at(long, 0.02),
        at(long * 0.5, 0),
      ],
      [0, 0, 1]
    );
  }
}

/** A pair of roof lights, one on each slope. */
function skylights(
  e: Elevation,
  { middle, top, pitch }: Gable,
  [from, to]: Span
) {
  for (const side of [-1, 1]) {
    const at = (t: number, v: number): Vec => [
      middle + side * t,
      top - t * pitch + 0.03,
      v,
    ];

    e.b.use(SKYLIGHT);
    e.face(
      [at(0.5, from), at(1.2, from), at(1.2, to), at(0.5, to)],
      [side, 2, 0]
    );
    e.b.use(0x5c5c5c);

    for (const v of [from + (to - from) / 3, from + ((to - from) * 2) / 3]) {
      const over = (t: number, w: number): Vec => {
        const [u, y] = at(t, w);

        return [u, y + 0.008, w];
      };

      e.face(
        [
          over(0.5, v - 0.02),
          over(1.2, v - 0.02),
          over(1.2, v + 0.02),
          over(0.5, v + 0.02),
        ],
        [side, 2, 0]
      );
    }
  }
}

const SHEETS = { paint: IRON, line: RIB, under: 0x707070, ribs: 0.3 };

/** A wall up to the eaves, or as far as its gable. */
const under =
  (gable: Gable, [l, r]: Span) =>
  (y: number): Span => {
    const half = Math.max((gable.top - 0.04 - y) / gable.pitch, 0.01);

    return [Math.max(gable.middle - half, l), Math.min(gable.middle + half, r)];
  };

/** The bifold window: four leaves, each a tall pane over a short one. */
function folding(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const v = FRONT;
  const ends = [-4.02, -3.4, -2.8, -2.22, -1.64];

  const uppers = [
    [-3.92, -3.48],
    [-3.32, -2.89],
    [-2.72, -2.31],
    [-2.12, -1.73],
  ] as const;

  room(e, [-5.9, -0.98], [1.4, 4.3], [2.4, v - 0.06], {
    wall: 0x5c5c5c,
    glow: 0x6c,
  });

  const holes = uppers.flatMap((u): Opening[] => [
    { u, y: [2.7, 3.79] },
    { u, y: [1.98, 2.45] },
  ]);

  b.use(BLUE);
  e.skin([-4.05, -1.6], [1.86, 3.95], v, holes, v - 0.05);

  for (const hole of holes) {
    const low = hole.y[0] < 2.2;
    pane(e, glass, hole, v - 0.03, low ? FROSTED : CLEAR);
    b.use(0xb4b4b4);
    lined(e, hole, v - 0.026);
  }

  b.use(0x5a5a5a);
  scrolls(e, [-3.1, 2.21], 0.2, v - 0.025);

  // Where the leaves meet, and the rail between the two rows.
  b.use(0x7c7c7c);

  for (const u of ends.slice(1, -1))
    strip(e, [u - 0.008, u + 0.008], [1.9, 3.92], v + 0.003);

  strip(e, [-4.02, -1.64], [2.59, 2.602], v + 0.003);
  b.use(BLUE);
  e.block([-4.0, -1.66], [2.49, 2.58], v + 0.025, v);

  // Its frame.
  e.block([-4.2, -4.04], [1.72, 3.95], v + 0.07, v, "upright");
  e.block([-1.62, -1.46], [1.72, 3.95], v + 0.07, v, "upright");
  e.block([-4.24, -1.42], [3.93, 4.09], v + 0.09, v);
  e.block([-4.04, -1.62], [1.74, 1.86], v + 0.1, v);

  curtain(e, [-3.98, -3.44], [2.66, 3.84], v - 0.22);
  curtain(e, [-1.68, -2.16], [2.66, 3.84], v - 0.22);
  pendant(e, [-3.05, 3.42, 4.6], 4.3);
  pendant(e, [-2.35, 3.3, 3.9], 4.3);
  pendant(e, [-1.9, 3.36, 4.9], 4.3);

  // Pictures on the back wall, and heads of chairs in front of it.
  for (const [u, y, tone] of [
    [-4.6, 3.1, 0x88],
    [-3.5, 3.3, 0x44],
    [-2.7, 3.1, 0x94],
    [-1.8, 3.3, 0x50],
  ]) {
    b.use(grey(tone), grey(tone * 0.5));
    e.block([u - 0.24, u + 0.24], [y - 0.3, y + 0.3], 2.44, 2.4);
  }

  b.use(0x3c3c3c, 0x141414);

  for (const u of [-3.8, -3.1, -2.4])
    e.block([u - 0.2, u + 0.2], [1.4, 2.5], 4.3, 4.25);
}

function west(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const v = FRONT;
  const [l, r] = [-6, -0.9];

  const door: Opening = { u: [-5.74, -4.84], y: [1.72, 4.36] };
  const window: Opening = { u: [-4.05, -1.6], y: [1.86, 3.95] };

  weathered(e, [FOOT + 1, WEST.top - 0.05], under(WEST, [l, r]), {
    ...REDS,
    every: 0.175,
    holes: [door, window],
    seed: 11,
  });

  folding(e, glass);

  // The board where another sign used to be.
  b.use(0x808080);
  e.block([-4.22, -1.45], [4.11, 4.62], v + 0.035, v);
  b.use(0x747474);
  strip(e, [-1.97, -1.955], [4.12, 4.61], v + 0.038);

  // Its own door, which is shut for good.
  b.use(TIMBER);
  strip(e, [-5.74, -4.84], [1.72, 4.36], v - 0.05);
  b.use(0x545454);

  for (const [low, high] of [
    [1.86, 2.42],
    [2.5, 2.66],
    [2.74, 2.96],
  ])
    e.block([-5.5, -5.02], [low, high], v - 0.03, v - 0.05);

  const light: Opening = { u: [-5.44, -5.08], y: [3.08, 4.12] };
  b.use(0x3a3a3a, 0x505050);
  strip(e, light.u, light.y, v - 0.045);
  pane(e, glass, light, v - 0.03, CLEAR);
  b.use(0x949494);
  scrolls(e, [-5.26, 3.5], 0.32, v - 0.026);
  b.use(0x9a9a9a);
  e.disc(-4.96, 2.98, 0.03, v, { sides: 6, back: v - 0.05 });
  b.use(BLUE);
  e.block([-5.86, -5.68], [1.72, 4.32], v + 0.06, v - 0.05, "upright");
  e.block([-4.9, -4.72], [1.72, 4.32], v + 0.06, v - 0.05, "upright");
  e.block([-5.9, -4.68], [4.32, 4.5], v + 0.08, v - 0.05);

  // The corners.
  for (const [from, to] of [
    [-6.05, -5.87],
    [-1.09, -0.84],
  ]) {
    b.use(BLUE);
    e.block([from, to], [FOOT + 1, slopeAt(WEST, from) - 0.1], v + 0.04, v);
    b.use(0x707070);
    e.shape(
      [
        [from + 0.03, 2.0],
        [from + 0.07, 1.92],
        [from + 0.08, 2.3],
        [from + 0.04, 2.36],
      ],
      v + 0.043,
      v + 0.04
    );
  }

  b.use(0x484848);
  e.letters("32", [-0.98, 3.05, v + 0.04], 0.15, { depth: 0.01, flat: true });

  // What's fixed to the wall: the menu, the meters, a badge and a notice.
  b.use(BLUE);
  e.block([-1.49, -1.15], [2.2, 3.24], v + 0.09, v);
  b.use(0x4c4c4c);
  strip(e, [-1.43, -1.21], [2.26, 3.18], v + 0.093);
  b.use(0xc0c0c0);
  strip(e, [-1.41, -1.23], [2.62, 2.94], v + 0.096);
  strip(e, [-1.41, -1.23], [2.3, 2.58], v + 0.096);
  b.use(0x606060);
  e.block([-1.44, -0.98], [1.61, 2.12], v + 0.25, v);
  b.use(0x484848);
  strip(e, [-1.28, -1.16], [1.84, 1.94], v + 0.253);
  b.use(0xa8a8a8);
  e.disc(-1.32, 3.47, 0.1, v + 0.03, { sides: 14, back: v });
  b.use(0x6c6c6c);
  e.disc(-1.32, 3.47, 0.075, v + 0.034);
  b.use(0xb8b8b8);
  e.block([-4.68, -4.24], [2.95, 3.15], v + 0.03, v);
  b.use(0x484848);
  e.letters("ENTRY DOWN", [-4.47, 3.07, v + 0.032], 0.04, {
    depth: 0,
    flat: true,
  });
  e.letters("ALLEYWAY", [-4.5, 2.99, v + 0.032], 0.04, {
    depth: 0,
    flat: true,
  });
  b.use(0xb8b8b8);
  e.block([-5.33, -5.15], [4.76, 5.02], v + 0.1, v);
  b.use(0x606060);
  strip(e, [-5.28, -5.2], [4.8, 4.88], v + 0.103);
  b.use(0x808080);
  e.disc(-5.02, 4.93, 0.06, v + 0.1, { sides: 8, back: v });
  e.disc(-1.39, 4.66, 0.06, v + 0.12, { sides: 8, back: v });

  b.use(0x3a3a3a);
  havanaSign(e, v + 0.07, v + 0.03);

  // The roof, and its boards.
  pitched(e, WEST, REAR, SHEETS);
  barges(e, WEST, { wide: 0.17, paint: BLUE, edge: 0xb0b0b0, back: v });
  b.use(0x787878);
  peeled(
    e,
    WEST,
    [
      [-5.6, 0.5, 0.06],
      [-4.7, 0.35, 0.1],
      [-2.9, 0.4, 0.08],
      [-2.1, 0.5, 0.05],
      [-1.4, 0.3, 0.09],
    ],
    WEST.out + 0.033
  );
  skylights(e, WEST, [-0.3, 2.7]);
  finial(e, WEST.middle, WEST.out + 0.06, [6.12, 6.64, 7.55], 0.065);

  // The kitchen's flue, with a square hood on top.
  const [u, w] = [-2.88, -4.3];
  b.use(0x8e8e8e);
  b.cylinder(e.at([u, 5.9, w]), e.at([u, 7.5, w]), 0.24);

  const ring = (k: number, y: number) =>
    [
      [-k, -k],
      [k, -k],
      [k, k],
      [-k, k],
    ].map(([a, c]) => e.at([u + a, y, w + c]));

  b.use(0x9a9a9a);
  b.loft([ring(0.42, 7.45), ring(0.62, 7.85), ring(0.62, 8.0)]);
}

/** A little roof of shingles over a door or a window, on brackets. */
function hood(
  e: Elevation,
  [l, r]: Span,
  [top, low]: Span,
  brackets: readonly number[],
  seed: number
) {
  const { b } = e;
  const [back, out] = [FRONT, FRONT + 0.46];
  const rows = 4;
  const at = (t: number): Span => [top + (low - top) * t, back + 0.46 * t];

  for (let i = 0; i < rows; i++) {
    const [[y, v], [z, w]] = [at(i / rows), at((i + 1) / rows)];
    const n = Math.round((r - l) / 0.24);

    for (let k = 0; k < n; k++) {
      const [p, q] = [k, k + 1].map((j) => l + ((r - l) * j) / n);
      b.use(grey([0x5c, 0x62, 0x65, 0x6a][(k * 7 + i * 5 + seed) % 4]));
      e.face(
        [
          [p, y + 0.012, v],
          [q, y + 0.012, v],
          [q, z + 0.03, w],
          [p, z + 0.03, w],
        ],
        [0, 1, 1]
      );
    }

    b.use(0x444444);
    e.face(
      [
        [l, z + 0.03, w],
        [r, z + 0.03, w],
        [r, z - 0.004, w],
        [l, z - 0.004, w],
      ],
      [0, 0, 1]
    );
  }

  b.use(0x484848);
  e.face(
    [
      [l, low - 0.03, out],
      [r, low - 0.03, out],
      [r, low - 0.03, back],
      [l, low - 0.03, back],
    ],
    [0, -1, 0]
  );
  b.use(RED);

  for (const [u, side] of [
    [l + 0.01, -1],
    [r - 0.01, 1],
  ])
    e.face(
      [
        [u, top, back],
        [u, low - 0.03, out - 0.01],
        [u, low - 0.03, back],
      ],
      [side, 0, 0]
    );

  e.block([l, r], [low - 0.05, low - 0.01], out - 0.03, out - 0.1);

  for (const u of brackets)
    e.block([u - 0.035, u + 0.035], [low - 0.16, low - 0.02], out - 0.01, back);
}

function east(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const v = FRONT;
  const [l, r] = [0.06, 5.04];

  const door: Opening = { u: [0.3, 1.14], y: [1.58, 3.95] };
  const doors: Opening = { u: [2.12, 4.05], y: [1.58, 3.8] };

  weathered(e, [0.4, 4.4], () => [l, r], {
    ...GREENS,
    holes: [door, doors],
    seed: 41,
  });

  // The gable's shingled, its dark red worn through to green lower down.
  weathered(e, [4.33, EAST.top - 0.05], under(EAST, [l, r]), {
    tones: (y) =>
      y > 5.35
        ? greys(0x48, 0x4a, 0x4e)
        : y > 4.95
          ? greys(0x50, 0x56, 0x5c, 0x62)
          : greys(0x68, 0x6c, 0x70, 0x73),
    joint: 0x3e3e3e,
    every: 0.145,
    longest: 0.42,
    v: v + 0.05,
    bare: greys(0x80, 0x58),
    worn: 0.1,
    seed: 57,
  });
  b.use(0x484848);
  e.face(
    [
      [l, 4.33, v],
      [r, 4.33, v],
      [r, 4.33, v + 0.07],
      [l, 4.33, v + 0.07],
    ],
    [0, -1, 0]
  );

  hood(e, [0.16, 1.34], [4.38, 3.88], [0.24, 0.72, 1.24], 1);
  hood(e, [2.08, 4.04], [4.34, 3.82], [2.14, 2.59, 3.05, 3.51, 3.98], 2);

  // The door, of dark timber with etched glass.
  panelled(e, [0.38, 1.04], [1.58, 2.64], {
    door: TIMBER,
    panel: 0x545454,
    trim: TIMBER,
    wide: 0,
    v: v - 0.12,
  });
  b.use(TIMBER);
  strip(e, [0.3, 1.14], [2.64, 3.95], v - 0.09);

  const light: Opening = { u: [0.58, 0.88], y: [2.76, 3.56] };
  b.use(0x3a3a3a, 0x484848);
  strip(e, light.u, light.y, v - 0.085);
  pane(e, glass, light, v - 0.07, CLEAR);
  b.use(0xa0a0a0);
  scrolls(e, [0.73, 3.14], 0.3, v - 0.066);

  for (const [from, to] of [
    [0.22, 0.37],
    [1.05, 1.2],
  ]) {
    b.use(RED);
    e.block([from, to], [1.58, 3.9], v + 0.05, v - 0.12, "upright");
  }

  // The French doors, and the bar behind them.
  room(e, [0.2, 4.9], [1.56, 3.95], [2.6, v - 0.14], {
    wall: 0x4e4e4e,
    glow: 0x58,
  });

  for (const [i, y] of [2.5, 2.95, 3.4].entries()) {
    b.use(0x585858, 0x606060);
    e.block([1.6, 4.6], [y - 0.04, y], 2.9, 2.6);

    for (let k = 0; k < 20; k++) {
      const u = 1.72 + k * 0.145;
      const tone = 0x50 + ((k * 13 + i * 29) % 7) * 0x12;
      b.use(grey(tone), grey(tone * 0.8));
      e.block([u, u + 0.07], [y, y + 0.2 + ((k * 5 + i) % 3) * 0.04], 2.8, 2.7);
    }
  }

  b.use(0x5c5c5c, 0x303030);
  e.block([1.4, 4.7], [1.56, 2.6], 3.7, 3.4);
  pendant(e, [2.6, 3.3, 4.2], 3.95);
  pendant(e, [3.7, 3.3, 4.2], 3.95);

  for (const [from, to] of [
    [2.22, 2.82],
    [2.83, 3.4],
    [3.41, 4.0],
  ]) {
    const middle = (from + to) / 2;

    const holes = [
      [3.43, 3.73],
      [2.79, 3.41],
      [2.49, 2.77],
    ].flatMap(([low, high], row): (Opening & { row: number })[] => [
      { u: [from + 0.07, middle - 0.01], y: [low, high], row },
      { u: [middle + 0.01, to - 0.07], y: [low, high], row },
    ]);

    b.use(0x7c7c7c);
    e.skin([from, to], [1.6, 3.8], v - 0.07, holes, v - 0.11);

    for (const hole of holes)
      pane(e, glass, hole, v - 0.09, hole.row === 1 ? CLEAR : FROSTED);

    // The panel under the glass, and paint gone from it.
    b.use(0x6c6c6c);

    for (const [u, y] of [
      [
        [from + 0.09, to - 0.09],
        [2.36, 2.375],
      ],
      [
        [from + 0.09, to - 0.09],
        [1.72, 1.735],
      ],
      [
        [from + 0.09, from + 0.105],
        [1.72, 2.375],
      ],
      [
        [to - 0.105, to - 0.09],
        [1.72, 2.375],
      ],
    ] as const)
      strip(e, u, y, v - 0.067);

    b.use(0xa0a0a0);

    for (const [du, y, size] of [
      [-0.12, 1.78, 0.05],
      [0.09, 2.1, 0.035],
      [0.02, 1.66, 0.04],
      [-0.2, 2.42, 0.03],
    ])
      e.face(
        [
          [middle + du - size, y - size * 0.4, v - 0.066],
          [middle + du + size * 0.3, y - size, v - 0.066],
          [middle + du + size, y + size * 0.5, v - 0.066],
          [middle + du - size * 0.4, y + size * 1.6, v - 0.066],
        ],
        [0, 0, 1]
      );
  }

  b.use(RED);
  e.block([2.06, 2.22], [1.58, 3.84], v + 0.05, v - 0.12, "upright");
  e.block([4.0, 4.1], [1.58, 3.84], v + 0.05, v - 0.12, "upright");

  // Pilasters under the rail, the corners, and what's on the wall.
  for (const [from, to] of [
    [1.2, 1.52],
    [4.5, 4.82],
  ]) {
    b.use(GREEN);
    e.block([from, to], [1.58, 2.52], v + 0.09, v);
    b.use(0x6e6e6e);
    strip(e, [from + 0.06, to - 0.06], [1.72, 2.4], v + 0.093);
    b.use(GREEN);
    strip(e, [from + 0.09, to - 0.09], [1.76, 2.36], v + 0.096);
    e.block([from - 0.03, to + 0.03], [2.52, 2.57], v + 0.12, v);
  }

  b.use(0x929292);
  e.block([l - 0.02, l + 0.12], [0.6, 4.3], v + 0.035, v, "upright");
  e.block([r - 0.12, r + 0.02], [0.6, 4.3], v + 0.035, v, "upright");
  b.use(0x8c8c8c);
  e.block([1.3, 1.94], [2.86, 3.03], v + 0.03, v);
  b.use(0xb8b8b8);
  e.block([1.33, 1.91], [2.88, 3.01], v + 0.034, v + 0.03);
  b.use(0x606060);

  // Its writing's too worn to read, so it's only a line of strokes.
  for (let k = 0; k < 9; k++) {
    const u = 1.4 + k * 0.05;
    e.face(
      [
        [u, 2.915, v + 0.037],
        [u + 0.012, 2.915, v + 0.037],
        [u + 0.03, 2.96 + (k % 4 ? 0 : 0.025), v + 0.037],
        [u + 0.018, 2.96 + (k % 4 ? 0 : 0.025), v + 0.037],
      ],
      [0, 0, 1]
    );
  }

  b.use(0x949494);
  e.disc(1.62, 3.76, 0.16, v + 0.05, { sides: 14, back: v });
  b.use(0x808080, 0xb0b0b0);
  e.disc(1.62, 3.76, 0.1, v + 0.12, { sides: 12, back: v + 0.05 });

  for (const u of [1.8, 4.78]) {
    b.use(0xb0b0b0);
    e.block([u - 0.1, u + 0.1], [3.86, 4.18], v + 0.24, v + 0.04);
    b.use(0x4c4c4c);
    e.disc(u, 3.97, 0.07, v + 0.243, { sides: 10 });
    e.disc(u, 4.1, 0.035, v + 0.243, { sides: 8 });
  }

  b.use(0xb0b0b0);
  e.block([2.2, 2.4], [5.36, 5.47], v + 0.2, v + 0.05);
  e.disc(1.36, 4.98, 0.05, v + 0.15, { sides: 8, back: v + 0.05 });

  // The roof, and its boards.
  pitched(e, EAST, REAR - 0.6, SHEETS);
  barges(e, EAST, { wide: 0.2, paint: RED, edge: FLASHING, back: v + 0.05 });
  b.use(0xb4b4b4);
  peeled(
    e,
    EAST,
    [
      [3.32, 0.4, 0.09],
      [3.85, 0.45, 0.07],
      [4.2, 0.4, 0.13],
      [4.5, 0.6, 0.06],
      [4.75, 0.4, 0.15],
      [0.35, 0.3, 0.12],
    ],
    EAST.out + 0.033
  );
  skylights(e, EAST, [-0.6, 2.6]);
  finial(e, EAST.middle, EAST.out + 0.06, [5.74, 6.16, 6.85], 0.065);
}

/** An old carriage lamp on a wall, lit. */
function carriageLamp(e: Elevation, [u, y]: Span) {
  const { b } = e;

  const ring = (radius: number, up: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = ((i + 0.5) / 6) * Math.PI * 2;

      return e.at([
        u + Math.cos(angle) * radius,
        y + up,
        0.19 + Math.sin(angle) * radius,
      ]);
    });

  b.use(0x3c3c3c);
  e.block([u - 0.05, u + 0.05], [y - 0.3, y - 0.1], 0.03);
  e.block([u - 0.012, u + 0.012], [y - 0.22, y - 0.19], 0.2);
  b.loft([ring(0.05, -0.21), ring(0.075, -0.16), ring(0.075, -0.14)]);
  b.loft([ring(0.14, 0.11), ring(0.05, 0.2), ring(0.02, 0.27)]);
  b.use(0x808080, LIGHT);
  b.loft([ring(0.066, -0.14), ring(0.11, 0.11)]);
}

/** The way through to the yard, between the two. */
function alley(b: ModelBuilder, e: Elevation) {
  // Each as it's seen from the alley, counted from its left end there.
  const left = new Elevation(b, on(-0.88, FRONT), on(-0.88, REAR));
  const right = new Elevation(b, on(0.06, REAR), on(0.06, FRONT));
  const long = FRONT - REAR;

  weathered(left, [0.7, 4.62], () => [0, long], { ...OFFCUTS, seed: 71 });
  weathered(right, [0.7, 4.36], () => [0, long], { ...OFFCUTS, seed: 83 });

  // The gutter down each side, and its pipe.
  for (const [w, y, pipe, foot] of [
    [left, 4.6, 0.31, 1.1],
    [right, 4.26, long - 0.93, 1.1],
  ] as const) {
    b.use(0xa8a8a8);
    w.block([0, long], [y - 0.08, y + 0.03], 0.13, 0.02);
    b.use(PIPE);
    b.sides = 7;
    b.cylinder(w.at([pipe, foot, 0.08]), w.at([pipe, y - 0.04, 0.08]), 0.042);
    b.sides = 8;

    for (const at of [foot + 0.9, foot + 2.2])
      w.block([pipe - 0.06, pipe + 0.06], [at, at + 0.03], 0.13);
  }

  b.use(0xa0a0a0);
  left.block([0.42, 0.62], [4.1, 4.42], 0.16);
  carriageLamp(left, [0.88, 4.05]);
  carriageLamp(right, [long - 1.64, 4.12]);

  // The bar's crest, on a round board that stands off the wall.
  const [u, y] = [1.56, 3.85];
  b.use(0x3c3c3c);
  left.disc(u, y, 0.57, 0.17, { sides: 24, back: 0.02 });
  b.use(0x8a8a8a);
  left.disc(u, y, 0.51, 0.174, { sides: 24 });
  b.use(0x404040);
  left.letters("HAVANA", [u, y - 0.05, 0.178], 0.12, {
    weight: 0.22,
    depth: 0,
    flat: true,
  });

  scrolls(left, [u, y], 0.42, 0.178, 0.035);

  // The clear roof over the way in, and its rafters.
  const gable: Gable = {
    middle: -0.41,
    top: 5.3,
    pitch: 0.72,
    reach: 0.75,
    out: FRONT + 0.02,
  };

  const back = 1.2;
  pitched(e, gable, back, {
    paint: 0xa4a4a4,
    line: 0xbcbcbc,
    under: 0xc4c4c4,
    ribs: 0.24,
    thick: 0.03,
  });
  b.use(0x767676);

  const line = [-1, 0, 1].map((side): Span => {
    const at = gable.middle + side * gable.reach;

    return [at, slopeAt(gable, at)];
  });

  for (let v = back + 0.5; v < gable.out - 0.3; v += 0.62)
    verge(
      e,
      line.map(([at, up]): Span => [at, up - 0.04]),
      0.08,
      v + 0.04,
      v
    );

  b.use(0x4c4c4c);
  verge(
    e,
    line.map(([at, up]): Span => [at, up + 0.02]),
    0.17,
    gable.out + 0.05,
    gable.out
  );
  b.use(0x949494);
  peeled(
    e,
    gable,
    [
      [-0.2, 0.3, 0.02],
      [-0.85, 0.25, 0.05],
    ],
    gable.out + 0.053
  );
  finial(e, gable.middle, gable.out + 0.09, [5, 5.38, 5.82], 0.05);

  // A gate across the far end, with a light over it.
  b.use(0x4a4a4a);
  e.block([-0.88, 0.06], [0.8, 3.6], REAR + 0.1, REAR);
}

/** What's behind the cottages, off the aerial. */
function backs(b: ModelBuilder) {
  const west = new Elevation(b, on(-6, REAR - 3.1), on(-6, FRONT));
  weathered(west, [0.4, 4.66], () => [0, FRONT - REAR + 3.1], {
    ...SIDES,
    seed: 101,
  });

  const far = new Elevation(b, on(5.04, FRONT), on(5.04, REAR - 0.6));
  weathered(far, [0.4, 4.42], () => [0, FRONT - REAR + 0.6], {
    ...SIDES,
    seed: 107,
  });

  // The west one's back room has its roof across.
  const cross = new Elevation(b, on(0, 0), on(0, -1));

  for (const [end, way] of [
    [0, 1],
    [-6.1, -1],
  ])
    cross.face(
      [
        [CROSS.middle - 1.5, 0.4, end],
        [CROSS.middle + 1.5, 0.4, end],
        [CROSS.middle + 1.5, slopeAt(CROSS, CROSS.middle + 1.5) - 0.03, end],
        [CROSS.middle, CROSS.top - 0.03, end],
        [CROSS.middle - 1.5, slopeAt(CROSS, CROSS.middle - 1.5) - 0.03, end],
      ],
      [0, 0, way]
    );

  b.use(0x7c7c7c);
  pitched(cross, { ...CROSS, out: 0.12 }, -6.2, SHEETS);

  // Both back walls, which are seen from the towers behind.
  const behind = new Elevation(b, on(0, 0), on(-1, 0));
  const turned = (gable: Gable): Gable => ({ ...gable, middle: -gable.middle });

  weathered(
    behind,
    [0.4, EAST.top - 0.05],
    under(turned(EAST), [-5.04, -0.06]),
    { ...SIDES, v: 0.6 - REAR - 0.02, seed: 113 }
  );
  b.use(0x7a7a7a);
  strip(behind, [0, 6.1], [0.4, 5], 8.55);
  strip(behind, [0.86, 6.02], [0.4, 4.7], 0.02 - REAR);
  gableWall(behind, turned(WEST), [0.9, 6], 4.6, 0.02 - REAR);
}

export const havanaBar: Civic = {
  id: "havana-bar",
  name: "Havana Bar",
  osm: 251574164,
  site: [1748624, 5426880.4, 12.6],
  instead: "building",
  // The council has each cottage as part of a tower next door.
  joined: true,
  gone: [
    {
      outline: [on(-6.8, -6.3), on(5.5, -6.3), on(5.5, 6.5), on(-6.8, 6.5)],
      high: 6.8,
      dark: true,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const e = new Elevation(b, on(0, 0), on(1, 0));

    west(e, glass);
    east(e, glass);
    alley(b, e);
    backs(b);
    terrace(e);
    deck(e);

    return { solid: b.build(), glass: glass.build() };
  },
};

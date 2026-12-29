import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Wellington Airport's domestic pier, and the glass bridge that joins it to the
// main terminal: Warren and Mahoney's extension of 2016. The pier's windows
// and all the glass are the ones read off the council's photos of 2022; this
// has the lattice over the bridge's glass, the timber columns behind it, what's
// under it, and the dark tower where it meets the terminal.
//
// All of that is off Architecture Now's photos of the bridge: one from the
// apron, two from under its corner, one from inside, and one at dusk from the
// car park. The gate's number is off the council's.
//
// Guessed: how far under the bridge its back wall is and where it starts and
// stops, and how the columns go on past the end of the photo from inside.

/** The bridge's corners: its apron side, its road side, and the end by the terminal. */
const APRON: [Place, Place] = [
  [61.1, -38.3],
  [25.2, -20.9],
];

const ROAD: [Place, Place] = [
  [33.05, -1.3],
  [92.85, -31.02],
];

const CORNER: [Place, Place] = [
  [92.85, -31.02],
  [105.75, -30.22],
];

/** Where the regional gates' ramp comes in, along the road side. */
const RAMP: Span = [34.6, 41.2];

// Heights: the ground, the bridge's underside, its glass and its top.
const GROUND = -0.6;
const UNDER = 3.42;
const GLASS: Span = [3.72, 10.02];
const TOP = 10.5;

/** How far along the lattice's bars meet, at the top and at the bottom. */
const PITCH = 1.72;

const WHITE = 0xe0e0e0;
const BAR = 0x4a4a4a;
const TIMBER = 0xa8a8a8;
const CONCRETE = 0x8c8c8c;
const PANEL = 0xb4b4b4;
const JOINT = 0x7c7c7c;
const LOUVRE = 0x727272;
const TOWER = 0x4e4e4e;
const LAMP = 0x808080;

/** A slanting bar's line, cut off at the wall's ends. */
function slant(from: Span, to: Span, [l, r]: Span): [Span, Span] | undefined {
  const at = (u: number) => (u - from[0]) / (to[0] - from[0]);
  const [first, last] = [at(l), at(r)].toSorted((p, q) => p - q);
  const [start, end] = [Math.max(0, first), Math.min(1, last)];

  if (end - start < 0.02) return undefined;

  const place = (t: number): Span => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
  ];

  return [place(start), place(end)];
}

/**
 * Bars that cross: each goes one and a half diamonds along on its way down.
 * With `pairs`, only every other one, so that two meet at the bottom.
 */
function lattice(
  e: Elevation,
  all: Span,
  pairs: boolean,
  each: (line: [Span, Span]) => void
) {
  const n = Math.round((all[1] - all[0]) / PITCH);
  const step = (all[1] - all[0]) / n;
  const [low, high] = GLASS;

  for (let k = -1; k <= n + 1; k++)
    for (const way of [-1, 1]) {
      if (pairs && (k + 2) % 2 === (way > 0 ? 1 : 0)) continue;

      const u = all[0] + k * step;
      const line = slant([u, high], [u + way * step * 1.5, low], all);

      if (line) each(line);
    }
}

/** A bar's face and its two long sides. */
function bar(e: Elevation, [p, q]: [Span, Span], wide: number, v: Span) {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  // Cut level at its ends, so that they meet the frame.
  const half = (wide / 2) * (length / Math.abs(q[1] - p[1]));

  const side = (d: number, out: number) =>
    [
      [p[0] + d, p[1], out],
      [q[0] + d, q[1], out],
    ] as const;

  const [back, front] = v;
  const [[a, c], [d, f]] = [side(-half, front), side(half, front)];

  e.face([a, d, f, c], [0, 0, 1]);

  for (const way of [-1, 1]) {
    const [near, far] = [side(way * half, front), side(way * half, back)];
    e.face([near[0], near[1], far[1], far[0]], [way, 0, 0]);
  }
}

/** One side of the bridge's glass. */
function glazing(b: ModelBuilder, e: Elevation, ends: [boolean, boolean]) {
  const all: Span = [0, e.length];

  b.use(BAR);
  lattice(e, all, false, (line) => bar(e, line, 0.07, [0.02, 0.12]));
  e.block(all, [4.32, 4.4], 0.11, 0.02);

  // Its frame, all white, and thin.
  b.use(WHITE);
  e.block([-0.05, e.length + 0.05], [GLASS[1], TOP], 0.16, -0.5);
  e.block([-0.05, e.length + 0.05], [UNDER - 0.04, GLASS[0]], 0.14, 0);
  ends.forEach((has, i) => {
    const u = i ? e.length : 0;

    if (has) e.block([u - 0.14, u + 0.14], [UNDER, TOP], 0.15, 0, "upright");
  });

  // The timber columns behind it cross once, in time with its bars, and carry
  // a deep beam.
  b.use(TIMBER);
  lattice(e, all, true, (line) => bar(e, line, 0.36, [-1.25, -0.95]));
  e.block([0.4, e.length - 0.4], [7.5, 8.5], -1.35, -1.7);
}

/** The glass goes on over the ramp, where the council's block has a wall. */
function overRamp(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  e.glaze(
    glass,
    { u: RAMP, y: [7.2, GLASS[1]] },
    { v: 0.015, across: 2, lit: 1, glow: 0x5c, behind: 0x5a }
  );
  // Those columns would be shut in behind it, so it has its own.
  b.use(TIMBER);
  lattice(e, RAMP, true, ([p, q]) => {
    const line = slant(q, p, RAMP);

    if (line) bar(e, line, 0.34, [-0.03, -0.01]);
  });
}

/** Square concrete posts under its edge, and a line of lamps. */
function posts(b: ModelBuilder, e: Elevation, spots: number[]) {
  b.use(CONCRETE);

  for (const u of spots)
    e.block([u - 0.35, u + 0.35], [GROUND, UNDER], -0.5, -1.2, "upright");

  b.use(LAMP, 0xe0e0e0);

  for (const u of spots)
    e.block([u + 1.5, u + 2.7], [UNDER - 0.06, UNDER + 0.01], -2.2, -2.4);
}

const every = (from: number, to: number, step: number) =>
  Array.from(
    { length: Math.floor((to - from) / step) + 1 },
    (_, i) => from + i * step
  );

/** What stands back under the bridge on the apron side, one bay after another. */
function stores(b: ModelBuilder, e: Elevation) {
  const [l, r] = [12, 37];
  const back = -3;
  const top = 2.55;

  b.use(PANEL);
  e.block([l, r], [GROUND, UNDER], back, back - 0.3, "upright");
  b.use(JOINT);
  e.row([l, r], [GROUND, UNDER], back + 0.012, 2.27, 0.03);
  e.face(
    [
      [l, top - 0.02, back + 0.012],
      [r, top - 0.02, back + 0.012],
      [r, top + 0.02, back + 0.012],
      [l, top + 0.02, back + 0.012],
    ],
    [0, 0, 1]
  );

  // A roller door, a door, and louvred ones, twice over.
  const openings: [Span, high: number, slats: boolean][] = [
    [[13.2, 14.9], 2, true],
    [[15, 15.7], 2, false],
    [[16.45, 17.1], 2, true],
    [[18.1, 19.5], top, true],
    [[19.9, 21.3], top, true],
    [[22.95, 23.6], 2.1, true],
    [[25.4, 28.4], 2.4, true],
    [[29.4, 30.3], 2.1, false],
    [[31.6, 34.6], 2.4, true],
  ];

  for (const [[p, q], high, slats] of openings) {
    b.use(0x8e8e8e);
    e.block([p - 0.08, q + 0.08], [GROUND, high + 0.08], back + 0.05, back);
    b.use(slats ? LOUVRE : 0x626262);
    e.face(
      [
        [p, GROUND, back + 0.06],
        [q, GROUND, back + 0.06],
        [q, high, back + 0.06],
        [p, high, back + 0.06],
      ],
      [0, 0, 1]
    );

    if (!slats) continue;
    b.use(0x565656);

    for (const y of every(GROUND + 0.3, high - 0.1, 0.24))
      e.face(
        [
          [p, y, back + 0.07],
          [q, y, back + 0.07],
          [q, y + 0.05, back + 0.07],
          [p, y + 0.05, back + 0.07],
        ],
        [0, 0, 1]
      );
  }
}

/** The dark ribbed tower that stands where the bridge meets the terminal. */
function tower(b: ModelBuilder) {
  const front = new Elevation(b, [105.95, -30.42], [123.12, -28.98]);
  const end = new Elevation(b, [123.12, -28.98], [123.22, -31.6]);
  const high = 12.62;

  for (const e of [front, end]) {
    const all: Span = [0, e.length];

    b.use(TOWER);
    e.skin(all, [GROUND, high], 0.04, []);
    b.use(0x606060);

    for (const y of every(GROUND + 0.3, high - 0.3, 0.42))
      e.moulding(
        all,
        [
          [0.04, y],
          [0.09, y + 0.02],
          [0.09, y + 0.1],
          [0.04, y + 0.12],
        ],
        false
      );

    b.use(0x767676);
    e.block([-0.05, e.length + 0.05], [high, high + 0.12], 0.1, -0.3);
  }

  // The door at its foot has a light over it.
  b.use(0x5a5a5a);
  front.block([4.1, 6], [GROUND, 2.1], 0.1, 0.04);
  b.use(LAMP, 0xffffff);
  front.block([4.8, 5.3], [2.5, 2.62], 0.3, 0.09);
}

/** The gate's number, on a white board that's lit. */
function gate(b: ModelBuilder) {
  const e = new Elevation(b, [5.4, -23.3], [-27.9, -7.3]);

  b.use(0xd8d8d8, 0x707070);
  e.block([1.4, 2.6], [5.7, 6.8], 0.24, 0.05);
  b.use(0x3a3a3a);
  e.letters("17", [2, 5.94, 0.25], 0.66, { depth: 0.01, flat: true });
}

export const airportDomestic: Civic = {
  id: "airportDomestic",
  name: "Wellington Airport Domestic Terminal",
  osm: 1160300184,
  site: [1751496.4, 5423022.2, 4.3],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const apron = new Elevation(b, ...APRON);
    const road = new Elevation(b, ...ROAD);
    const corner = new Elevation(b, ...CORNER);

    glazing(b, apron, [true, true]);
    glazing(b, road, [true, true]);
    glazing(b, corner, [false, true]);
    overRamp(b, road, glass);

    posts(b, apron, every(2.4, 37, 4.2));
    posts(
      b,
      road,
      every(1.6, 64, 4.2).filter((u) => u < RAMP[0] - 1 || u > RAMP[1] + 1)
    );
    posts(b, corner, [6, 10.2]);
    stores(b, apron);
    tower(b);
    gate(b);

    return { solid: b.build(), glass: glass.build() };
  },
};

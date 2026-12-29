import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { boards, framed, strip } from "./chapelParts";
import { balustrade, course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around } from "./officeFronts";
import type { Place } from "./plan";
import { panelled, roof } from "./sextonsCottage";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Dr Henry Pollen's house and surgery of 1902, moved down the hill to the
// corner of Willis and Boulcott Streets in 1988 and a bar now: cream boards
// like stone, two storeys of arched windows with dark frames, a bell-shaped
// roof of black iron, and a turret with a pole over the corner.
//
// The plan of the eaves and the roof's shape are off the council's block, and
// the rest off photos: Heritage New Zealand's list (2014 and later), Paora's of
// December 2025, one of a bus by elysia (2023), and Alixun's from up Boulcott
// Street (2025). It stands 1.4 m lower than the block, as in the photos it's
// only that much taller than the footpath.
//
// Guessed: the side to the Majestic Centre, which nobody photographs, and the
// back of the room on Willis Street.

const WALL = 0xaaaaaa;
const JOINT = 0x868686;
const TRIM = 0xbcbcbc;
const DARK = 0x4c4c4c;
const IRON = 0x3a3a3a;
const RIB = 0x444444;
const EDGE = 0x3a3a3a;
const DORMER = 0x626262;
const CHIMNEY = 0x464646;

/** `p` runs down Boulcott Street to Willis Street, and `q` out to Boulcott. */
const at = ([p, q]: Span): Place => [
  p * 0.4985 - q * 0.8669,
  p * 0.8669 + q * 0.4985,
];

const up = (place: Span, y: number): Vec => {
  const [x, z] = at(place);

  return [x, y, z];
};

const GROUND = -6.4;
const EAVES = 4.4;
const RIM = 6.9;

/** Round the walls from the corner up Boulcott Street, as they're seen. */
const WALLS: Span[] = [
  [-4.45, 5.6],
  [-4, 5.6],
  [-4, 6.98],
  [0.36, 6.98],
  [0.36, 5.6],
  [5.4, 5.6],
  [5.4, 4.15],
  [6.35, 3.2],
  [6.35, 2.05],
  [7.7, 2.05],
  [7.7, 1.58],
  [8.9, 0.38],
  [8.9, -1.27],
  [7.7, -2.47],
  [7.7, -3.2],
  [-4.5, -3.2],
  [-4.5, -0.85],
  [-5.3, -0.85],
  [-5.3, 3.25],
  [-4.45, 3.25],
];

/** The roof's edge over each of those, and its rim, where it's nearly flat. */
const SKIRT: Span[] = [
  [-4.93, 6.12],
  [-4.46, 6.12],
  [-4.46, 7.45],
  [0.84, 7.45],
  [0.84, 6.06],
  [5.88, 6.06],
  [5.88, 4.35],
  [6.88, 3.35],
  [6.88, 2.55],
  [8.17, 2.55],
  [8.17, 1.75],
  [9.42, 0.55],
  [9.42, -1.44],
  [8.17, -2.64],
  [8.17, -3.68],
  [-4.98, -3.68],
  [-4.98, -1.35],
  [-5.8, -1.35],
  [-5.8, 3.75],
  [-4.93, 3.75],
];

const CROWN: Span[] = [
  [-4, 5.18],
  [-3.33, 5.18],
  [-3.33, 6.55],
  [-0.23, 6.55],
  [-0.23, 5.12],
  [5.03, 5.12],
  [5.03, 3.9],
  [5.7, 3.1],
  [5.9, 1.95],
  [7.2, 1.95],
  [7.2, 1.04],
  [8.5, 0.13],
  [8.5, -1.05],
  [7.35, -1.95],
  [7.2, -2.72],
  [-4.05, -2.72],
  [-4.05, -0.6],
  [-4.55, -0.6],
  [-4.55, 3.02],
  [-4, 3.02],
];

/** The roof's bell, from its edge to its rim: how far in, and how far up. */
const BELL: Span[] = [
  [0, 0.06],
  [0.26, 0.1],
  [0.5, 0.23],
  [0.7, 0.45],
  [0.87, 0.75],
  [1, 1],
];

const next = (i: number, of: readonly Span[]) => of[(i + 1) % of.length];

const mix = ([a, c]: Span, [d, e]: Span, t: number): Span => [
  a + (d - a) * t,
  c + (e - c) * t,
];

/** The wall from corner `i` to the next. */
const side = (b: ModelBuilder, i: number) =>
  new Elevation(b, at(WALLS[i]), at(next(i, WALLS)));

const FIRST: Span = [0.52, 2.55];
const LOW: Span = [-3.36, -1.27];

/** An arched sash window in its dark frame, with a pale key at its top. */
function arched(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  y: Span,
  { half = 0.36, wide = 0.17, paint = DARK } = {}
) {
  const { b } = e;
  const hole: Opening = { u: around(u, half), y, rise: half * 0.5 };

  framed(e, glass, hole, {
    paint,
    wide,
    out: 0.1,
    sill: 0.09,
    across: 1,
    glow: 0x78,
  });
  b.use(0x3a3a3a);
  const meet = y[0] + (y[1] - y[0]) * 0.52;
  strip(e, hole.u, [meet - 0.03, meet + 0.03], 0.08);
  b.use(TRIM);
  e.shape(
    [
      [u - 0.05, y[1] - 0.02],
      [u + 0.05, y[1] - 0.02],
      [u + 0.08, y[1] + 0.26],
      [u - 0.08, y[1] + 0.26],
    ],
    0.17,
    0.05
  );
}

/** A pale panel with a dark line round it. */
function panel(e: Elevation, [l, r]: Span, [low, high]: Span) {
  if (r - l < 0.25) return;

  e.b.use(DARK);
  strip(e, [l, r], [low, high], 0.045);
  e.b.use(TRIM);
  strip(e, [l + 0.06, r - 0.06], [low + 0.06, high - 0.06], 0.05);
}

/** Little brackets under a ledge. */
function brackets(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  out: number,
  every: number,
  half = 0.055
) {
  const n = Math.max(1, Math.round((r - l) / every));
  e.b.use(TRIM);

  for (let i = 0; i < n; i++)
    e.moulding(around(l + ((r - l) * (i + 0.5)) / n, half), [
      [0.02, low],
      [out, high - (high - low) * 0.35],
      [out, high],
    ]);
}

const CORNICE: Span[] = [
  [0.02, 2.82],
  [0.1, 2.84],
  [0.14, 3],
  [0.34, 3.02],
  [0.38, 3.14],
  [0, 3.2],
];

const MIDDLE: Span[] = [
  [0.02, -0.82],
  [0.1, -0.8],
  [0.14, -0.66],
  [0.32, -0.64],
  [0.36, -0.53],
  [0, -0.46],
];

const run = (from: number, to: number) => WALLS.slice(from, to + 1).map(at);

/** A bay's two storeys: a window in each face, panels, and its ledges. */
function bay(
  b: ModelBuilder,
  glass: PaneBuilder,
  [from, to]: Span,
  windows: readonly (readonly [
    wall: number,
    list: readonly Span[],
    panels?: readonly Span[],
  ])[]
) {
  for (const [i, list, panels] of windows) {
    const e = side(b, i);
    const { length } = e;

    for (const [u, half] of list)
      for (const y of [FIRST, LOW]) arched(e, glass, u, y, { half });

    for (const span of panels ?? [[0.16, length - 0.16] satisfies Span])
      panel(e, span, [-0.32, 0.24]);

    // Pale posts up its corners.
    b.use(TRIM);

    for (const [low, high] of [
      [-3.4, -0.8],
      [0.42, 2.9],
    ]) {
      e.block([0, 0.1], [low, high], 0.07, 0, "upright");
      e.block([length - 0.1, length], [low, high], 0.07, 0, "upright");
    }

    brackets(e, [0, length], [2.72, 3.02], 0.24, 0.62, 0.045);
    brackets(e, [0, length], [-0.94, -0.64], 0.22, 0.62, 0.045);
  }

  b.use(TRIM);
  course(b, run(from, to), CORNICE);
  course(b, run(from, to), MIDDLE);
  course(b, run(from, to), [
    [0, 0.32],
    [0.13, 0.34],
    [0.13, 0.44],
    [0, 0.46],
  ]);
  b.use(DARK);
  course(b, run(from, to), [
    [0, -0.45],
    [0.38, -0.52],
    [0.38, -0.49],
    [0, -0.42],
  ]);
}

/** A low arch of a gable, standing on the upper ledge. */
function hood(e: Elevation, u: number, half: number) {
  const { b } = e;

  const line = Array.from({ length: 9 }, (_, i): Span => {
    const t = (i / 8) * 2 - 1;

    return [u + t * half, 3.18 + 0.5 * (1 - t * t)];
  });

  b.use(WALL);
  e.shape(line, 0.16, 0);
  b.use(TRIM);
  e.band(line, 0.13, 0.34, 0);
  b.use(DARK);
  e.band(
    line.map(([x, y]) => [x, y + 0.13]),
    0.035,
    0.37,
    0
  );
}

/** Blocks up a corner, long and short in turn, on both of its walls. */
function quoins(e: Elevation, end: "left" | "right", low: number) {
  const { b, length } = e;
  b.use(TRIM);

  for (let y = low, i = 0; y < 3.9; y += 0.42, i++) {
    const wide = Math.min(i % 2 ? 0.36 : 0.56, length);

    e.block(
      end === "left" ? [0, wide] : [length - wide, length],
      [y, y + 0.36],
      0.045,
      0,
      "upright"
    );
  }
}

function walls(b: ModelBuilder) {
  WALLS.forEach((_, i) => {
    const e = side(b, i);
    const { length } = e;
    b.use(WALL);
    strip(e, [0, length], [GROUND, EAVES], 0);

    // Nobody sees the lower ones next door.
    boards(e, [i > 14 ? 3.4 : -5.8, 3.7], () => [0, length], {
      paint: JOINT,
      every: 0.26,
    });

    // A plain frieze, with a line under it and brackets to the eaves.
    b.use(TRIM);
    strip(e, [0, length], [4.05, EAVES], 0.012);

    if (length > 0.6) brackets(e, [0, length], [3.95, 4.38], 0.36, 0.55);

    b.use(TRIM);
    e.block([0, length], [-3.6, -3.45], 0.07, 0, "all");
  });
}

/** Between the roof's edge and its rim, at a corner. */
const bell = (i: number, k: number): readonly [Span, number] => {
  const [over, rise] = BELL[k];
  const j = i % SKIRT.length;

  return [mix(SKIRT[j], CROWN[j], over), EAVES + (RIM - EAVES) * rise];
};

function mansard(b: ModelBuilder) {
  SKIRT.forEach((p, i) => {
    const q = next(i, SKIRT);
    const [s, t] = [CROWN[i], next(i, CROWN)];
    const [w, z] = [WALLS[i], next(i, WALLS)];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const short = Math.hypot(t[0] - s[0], t[1] - s[1]);
    const n = Math.max(2, Math.round((long + short) / 1.16) * 2);

    const way: Span = [
      -(at(q)[1] - at(p)[1]) / long,
      (at(q)[0] - at(p)[0]) / long,
    ];

    for (let k = 1; k < BELL.length; k++) {
      const [[a, low], [c, high]] = [bell(i, k - 1), bell(i, k)];
      const [[d], [e]] = [bell(i + 1, k - 1), bell(i + 1, k)];
      const middle = up(mix(mix(a, d, 0.5), mix(c, e, 0.5), 0.5), low);

      const inside: Vec = [
        middle[0] - way[0],
        middle[1] - 0.6,
        middle[2] - way[1],
      ];

      for (let j = 0; j < n; j++) {
        const [from, to] = [j / n, (j + 1) / n];
        b.use(j % 2 ? RIB : IRON);
        b.quad(
          inside,
          up(mix(a, d, from), low),
          up(mix(a, d, to), low),
          up(mix(c, e, to), high),
          up(mix(c, e, from), high)
        );
      }
    }

    // The gutter, and the boards under the eaves.
    const under = up(mix(w, z, 0.5), 9);
    b.use(EDGE);
    b.quad(
      up(mix(w, z, 0.5), EAVES),
      up(p, EAVES - 0.02),
      up(q, EAVES - 0.02),
      up(q, EAVES + 0.17),
      up(p, EAVES + 0.17)
    );
    b.use(TRIM);
    b.quad(under, up(p, EAVES), up(q, EAVES), up(z, EAVES), up(w, EAVES));

    // What the building next door's roof comes up to.
    if (i > 14) {
      b.use(0x6a6a6a);
      b.quad(up(p, 0), up(p, 3.38), up(q, 3.38), up(z, 3.38), up(w, 3.38));
    }

    // The rim's ledge.
    const grow = (c: Span): Span => mix(c, i < 0 ? c : SKIRT[i], 0.16);
    const [g, h] = [grow(s), mix(t, q, 0.16)];
    b.use(EDGE);
    b.quad(
      up(mix(s, t, 0.5), 0),
      up(s, RIM),
      up(t, RIM),
      up(h, RIM),
      up(g, RIM)
    );
    b.quad(
      [middleOf(s, t)[0] - way[0], RIM, middleOf(s, t)[1] - way[1]],
      up(g, RIM),
      up(h, RIM),
      up(h, RIM + 0.14),
      up(g, RIM + 0.14)
    );

    // And the low roof inside it, up to one place.
    b.use(IRON);
    b.triangle(
      up([1, 1.2], -9),
      up(g, RIM + 0.14),
      up(h, RIM + 0.14),
      up([1, 1.2], RIM + 0.62)
    );
  });
}

const middleOf = (p: Span, q: Span) => at(mix(p, q, 0.5));

/** A small window in the bell of the roof, with scrolls at its foot. */
function dormer(e: Elevation, glass: PaneBuilder, u: number, v: number) {
  const { b } = e;
  const [foot, spring] = [4.95, 6.12];
  const half = 0.42;

  const arch = Array.from({ length: 7 }, (_, i): Span => {
    const angle = Math.PI * (1 - i / 6);

    return [u + Math.cos(angle) * half, spring + Math.sin(angle) * half];
  });

  b.use(DORMER);
  e.shape([[u - half, foot], [u + half, foot], ...arch.toReversed()], v, v - 1);
  e.band(arch, 0.12, v + 0.1, v - 0.7);

  for (const way of [-1, 1]) {
    e.block(
      [
        Math.min(u + way * half, u + way * (half + 0.16)),
        Math.max(u + way * half, u + way * (half + 0.16)),
      ],
      [spring - 0.22, spring + 0.02],
      v + 0.1,
      v - 0.5
    );
    e.shape(
      [
        [u + way * half, foot - 0.1],
        [u + way * (half + 0.3), foot - 0.1],
        [u + way * (half + 0.24), foot + 0.26],
        [u + way * half, foot + 0.62],
      ],
      v + 0.04,
      v - 0.5
    );
  }

  e.block([u - 0.52, u + 0.52], [foot - 0.12, foot], v + 0.1, v - 0.2);

  const hole: Opening = {
    u: around(u, 0.25),
    y: [foot + 0.16, spring + 0.22],
    rise: 0.25,
  };

  framed(e, glass, hole, {
    paint: 0x747474,
    wide: 0.07,
    back: v,
    out: v + 0.07,
    v: v + 0.05,
    across: 1,
    glow: 0x50,
  });

  // The key at its top, and a finial.
  b.use(0x747474);
  e.block([u - 0.07, u + 0.07], [6.48, 6.78], v + 0.16, v - 0.12);
  finial(b, e.at([u, 6.78, v]), 0.42, DORMER);
}

/** An urn with a point. */
function finial(b: ModelBuilder, [x, y, z]: Vec, high: number, paint: number) {
  b.use(paint);

  const rings = (
    [
      [0.08, 0],
      [0.12, 0.4],
      [0.1, 0.6],
      [0.01, 1],
    ] satisfies Span[]
  ).map(([radius, t]) =>
    Array.from({ length: 5 }, (_, i): Vec => {
      const angle = (i / 5) * Math.PI * 2;
      const wide = (radius * high) / 0.42;

      return [
        x + Math.cos(angle) * wide,
        y + t * high,
        z + Math.sin(angle) * wide,
      ];
    })
  );

  b.loft(rings);
}

/** The turret's eight sides about its middle, from the one to Boulcott Street. */
const TURRET: Span = [5.15, 2.7];

const octagon = (reach: number): Span[] =>
  Array.from({ length: 8 }, (_, i) => {
    const angle = Math.PI * (0.625 - i / 4);
    const far = reach / Math.cos(Math.PI / 8);

    return [
      TURRET[0] + Math.cos(angle) * far,
      TURRET[1] + Math.sin(angle) * far,
    ];
  });

function turret(b: ModelBuilder, glass: PaneBuilder) {
  const ring = octagon(1.3);
  const [low, high] = [4.4, 6.95];

  ring.forEach((p, i) => {
    const e = new Elevation(b, at(p), at(next(i, ring)));
    const { length } = e;
    b.use(WALL);
    strip(e, [0, length], [low, high], 0);

    if (i < 4)
      boards(e, [low, high], () => [0, length], { paint: JOINT, every: 0.26 });

    // Windows on the two sides over the bay under it.
    if (i === 1 || i === 2)
      arched(e, glass, length / 2, [5.02, 6.3], {
        half: 0.25,
        wide: 0.15,
        paint: DORMER,
      });
  });

  const eaves = octagon(1.62);
  const apex = up(TURRET, 9.75);

  eaves.forEach((p, i) => {
    const q = next(i, eaves);
    b.use(EDGE);
    b.quad(up(TURRET, 7), up(p, 6.88), up(q, 6.88), up(q, 7.03), up(p, 7.03));
    b.quad(
      up(TURRET, 9),
      up(p, 6.88),
      up(q, 6.88),
      up(TURRET, 6.88),
      up(TURRET, 6.88)
    );
    roof(b, [up(p, 7.03), up(q, 7.03), apex], {
      paint: 0x505050,
      line: 0x5e5e5e,
      ribs: 0.24,
      under: EDGE,
      thick: 0.02,
    });
  });

  // The pole over it.
  b.use(EDGE);
  b.sides = 6;
  b.cylinder(up(TURRET, 9.45), up(TURRET, 10.1), 0.12);
  b.cylinder(up(TURRET, 10), up(TURRET, 14.1), 0.055);
  b.cylinder(up(TURRET, 14.1), up(TURRET, 14.2), 0.1);
  b.sides = 8;
}

function chimney(
  b: ModelBuilder,
  [p, q]: Span,
  [wide, deep]: Span,
  top: number
) {
  const ring = (more: number, y: number) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([m, n]) => up([p + m * (wide + more), q + n * (deep + more)], y));

  b.use(CHIMNEY);
  b.loft([ring(0, 6.6), ring(0, top - 0.5)], { caps: false });

  for (const [more, low, high] of [
    [0.07, top - 1.05, top - 0.93],
    [0.08, top - 0.5, top - 0.32],
    [0.17, top - 0.32, top - 0.14],
    [0.06, top - 0.14, top],
  ])
    b.loft([ring(more, low), ring(more, high)]);

  b.use(0x686868);
  b.sides = 6;

  for (const t of [-0.66, 0, 0.66])
    b.cylinder(
      up([p + wide * t, q], top - 0.02),
      up([p + wide * t, q], top + 0.32),
      0.12
    );

  b.sides = 8;
}

/** The balcony over the porch, round from the bay to the wall. */
const BALCONY: Span[] = [
  [0.36, 6.98],
  [0.62, 7.75],
  [2.6, 7.75],
  [3.2, 7.35],
  [4.3, 5.6],
];

function porch(b: ModelBuilder) {
  const [top, under] = [-0.28, -0.62];
  const floor = [...BALCONY, [0.36, 5.6] satisfies Span];

  for (let i = 1; i < BALCONY.length; i++) {
    const e = new Elevation(b, at(BALCONY[i - 1]), at(BALCONY[i]));
    const { length } = e;
    b.use(EDGE);
    e.block([-0.05, length + 0.05], [under + 0.12, top], 0.14, 0);
    b.use(TRIM);
    e.block([0, length], [under - 0.18, under + 0.12], 0.02, -0.2);
    balustrade(e, [0.06, length - 0.06], [top, 0.52], 0, {
      tone: 0xc4c4c4,
      back: -0.12,
      every: 0.2,
      behind: 0x767676,
    });
  }

  for (const place of BALCONY) {
    const e = new Elevation(b, at(place), at([place[0] + 1, place[1]]));
    b.use(0xc4c4c4);
    e.block([-0.09, 0.09], [top, 0.6], 0.09, -0.09);
    finial(b, e.at([0, 0.6, 0]), 0.36, 0xc4c4c4);
  }

  b.use(0x6a6a6a);
  b.polygon(
    up([2, 6.6], -3),
    floor.map((p) => up(p, top))
  );
  b.use(0x9a9a9a);
  b.polygon(
    up([2, 6.6], 3),
    floor.map((p) => up(p, under))
  );

  // Pairs of columns.
  for (const place of [
    [0.75, 7.5],
    [1.12, 7.5],
    [2.45, 7.5],
    [2.85, 7.35],
  ] satisfies Span[]) {
    b.use(TRIM);
    b.sides = 7;
    b.cylinder(up(place, -4.6), up(place, under - 0.2), 0.105);

    for (const [low, high, wide] of [
      [-4.6, -3.95, 0.17],
      [-1.32, -1.24, 0.13],
      [under - 0.32, under - 0.16, 0.16],
    ])
      b.cylinder(up(place, low), up(place, high), wide);

    b.sides = 8;
  }

  // The floor and a step up to it.
  b.use(0x7a7a7a);
  const e = side(b, 4);
  e.block([0, 4.6], [-5, -4.12], 2.2, 0);
  e.block([0.4, 4.4], [-5, -4.3], 2.6, 0);
}

function boulcott(b: ModelBuilder, glass: PaneBuilder) {
  const e = side(b, 4);

  for (const u of [1.12, 3.35]) {
    arched(e, glass, u, FIRST, { half: 0.38 });
    b.use(TRIM);
    e.moulding(around(u, 0.72), CORNICE);
    brackets(e, around(u, 0.62), [2.66, 3.02], 0.24, 0.42, 0.045);
    b.use(DARK);
    e.block(around(u, 0.76), [3.15, 3.19], 0.4, 0);
    panel(e, around(u, 0.52), [3.36, 3.68]);
  }

  arched(e, glass, 1.2, LOW, { half: 0.34 });

  // The door, under an arched light.
  arched(e, glass, 3.45, [-1.95, -1.1], { half: 0.5, wide: 0.16 });
  b.use(DARK);
  e.block([2.79, 2.95], [-4.1, -1.9], 0.1, 0, "upright");
  e.block([3.95, 4.11], [-4.1, -1.9], 0.1, 0, "upright");
  panelled(e, [2.97, 3.93], [-4.1, -2.06], {
    door: 0xb0b0b0,
    panel: 0x9a9a9a,
    trim: DARK,
    wide: 0.03,
  });

  // The bar's round sign on its bracket, and its name over the way in.
  const p = 5.05 - WALLS[4][0];
  b.use(EDGE);
  e.block([p - 0.04, p + 0.04], [1.62, 1.78], 0.2, 0);
  b.use(0x4c4c4c);

  const disc = (from: Place, to: Place) => {
    const face = new Elevation(b, from, to);
    const middle = face.length / 2;
    b.use(0x5a5a5a, 0x181818);
    face.disc(middle, 1.7, 0.47, 0.05, { sides: 20 });
    b.use(0xc8c8c8, 0x4c4c4c);
    face.disc(middle, 1.7, 0.43, 0.056, { sides: 20 });
    b.use(0x5c5c5c, 0x1c1c1c);
    face.letters("POP", [middle, 1.55, 0.062], 0.3, {
      depth: 0,
      flat: true,
      weight: 0.24,
    });
  };

  disc(at([5.4 - 0.35, 6.68]), at([5.4 - 0.35, 5.7]));
  disc(at([5.4 - 0.35, 5.7]), at([5.4 - 0.35, 6.68]));

  const front = new Elevation(b, at(BALCONY[1]), at(BALCONY[2]));
  b.use(0xc4c4c4, 0x3c3c3c);
  front.block([0.55, 1.75], [-1.2, -0.86], 0.02, -0.02);
  b.use(0x5c5c5c);
  front.letters("POP", [0.9, -1.13, 0.026], 0.2, {
    depth: 0,
    flat: true,
    weight: 0.24,
  });
}

const CLEAR: Look = { tone: 0.12, day: 0.34, night: 0.12, mesh: 0 };

/** The low room on Willis Street, under a flat roof. */
function annex(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far, out] = [7.35, 0.5, -7.1];
  const top = -1;

  const corners: Span[] = [
    [near, -3.2],
    [near, out],
    [far, out],
    [far, -3.2],
  ];

  for (let i = 1; i < corners.length; i++) {
    const e = new Elevation(b, at(corners[i - 1]), at(corners[i]));
    const { length } = e;
    b.use(WALL);
    strip(e, [0, length], [GROUND, top], 0);
    boards(e, [-5.8, -3.5], () => [0, length], { paint: JOINT, every: 0.24 });
    b.use(TRIM);
    e.moulding(
      [-0.1, length + 0.1],
      [
        [0, -1.3],
        [0.1, -1.28],
        [0.12, -1.06],
        [0.2, -1.04],
        [0.2, -0.94],
        [0, -0.94],
      ]
    );
    brackets(e, [0, length], [-1.28, -1.05], 0.16, 0.5, 0.04);

    if (i === 3) continue;

    const n = Math.round(length / 2);

    for (let k = 0; k < n; k++) {
      const u: Span = [
        0.18 + ((length - 0.2) * k) / n,
        ((length - 0.2) * (k + 1)) / n,
      ];

      e.glaze(glass, { u, y: [-3.35, -1.42] }, { v: 0.05, across: 1, lit: 1 });
      b.use(TRIM);
      e.surround({ u, y: [-3.35, -1.42] }, 0.08, 0.1);
    }
  }

  b.use(0x6a6a6a);
  b.polygon(
    up([4, -5], -9),
    corners.map((p) => up(p, top))
  );
}

/** The terrace: a wall up Boulcott Street, and glass to the corner. */
function terrace(b: ModelBuilder, glass: PaneBuilder) {
  const street: Span[] = [
    [-3.2, 8.2],
    [2.6, 8.8],
    [7.8, 9.05],
  ];

  for (let i = 1; i < street.length; i++) {
    const e = new Elevation(b, at(street[i - 1]), at(street[i]));
    const { length } = e;
    const n = Math.round(length / 1.45);
    b.use(0xa6a6a6);
    e.block([0, length], [-6, -3.95], 0.1, -0.1);
    b.use(0x5c5c5c);

    for (let k = 0; k <= n; k++) {
      const u = (length * k) / n;
      e.block(around(u, 0.035), [-4.3, -3.42], 0.14, 0.1);
    }

    b.use(0xaaaaaa);

    for (let k = 0; k < n; k++)
      e.block(
        [(length * k) / n + 0.08, (length * (k + 1)) / n - 0.08],
        [-3.86, -3.56],
        0.08,
        0.02
      );

    b.use(0xb8b8b8);
    b.sides = 6;
    b.cylinder(e.at([0, -3.4, 0.1]), e.at([length, -3.4, 0.1]), 0.05);
    b.sides = 8;
  }

  // Round to Willis Street, sloping down to it.
  const plaza: readonly (readonly [Span, number])[] = [
    [[7.8, 9.05], -4.12],
    [[9.8, 7.4], -4.15],
    [[10.3, 6], -4.2],
    [[10.9, 4.4], -4.3],
    [[10.1, -0.6], -4.85],
    [[9.1, -2.9], -5.05],
    [[7.75, -3.05], -5.1],
  ];

  b.use(0x7c7c7c);
  const middle = up([4, 4], -19);

  const deck = (points: readonly (readonly [Span, number])[]) =>
    b.polygon(
      middle,
      points.map(([p, y]) => up(p, y))
    );

  const inner: readonly [Span, number] = [[6, 3.4], -4.2];
  const near: readonly [Span, number] = [[7.6, 1], -4.7];
  deck([[[0, 4], -4.12], ...street.map((p): [Span, number] => [p, -4.12])]);
  deck([[[0, 4], -4.12], plaza[0], plaza[1], plaza[2], inner]);
  deck([inner, plaza[2], plaza[3], plaza[4], near]);
  deck([near, plaza[4], plaza[5], plaza[6]]);

  for (let i = 1; i < plaza.length; i++) {
    const [[from, low], [to, high]] = [plaza[i - 1], plaza[i]];
    const e = new Elevation(b, at(from), at(to));
    const { length } = e;
    const [l, r] = [low + 0.16, high + 0.16];
    b.use(0xb0b0b0);

    for (const [v, way] of [
      [0.06, 1],
      [-0.08, -1],
    ])
      e.face(
        [
          [0, -6.6, v],
          [length, -6.6, v],
          [length, r, v],
          [0, l, v],
        ],
        [0, 0, way]
      );

    e.face(
      [
        [0, l, -0.08],
        [length, r, -0.08],
        [length, r, 0.06],
        [0, l, 0.06],
      ],
      [0, 1, 0]
    );

    // A white gate where people come in.
    if (i === 2) {
      b.use(0xc4c4c4);

      for (let u = 0.08; u < length - 0.08; u += 0.17)
        e.shape(
          [
            [u, -3.95],
            [u + 0.1, -3.95],
            [u + 0.1, -2.95],
            [u + 0.05, -2.85],
            [u, -2.95],
          ],
          0.02,
          -0.01
        );

      for (const y of [-3.75, -3.2])
        e.block([0, length], [y, y + 0.08], 0, -0.04);

      continue;
    }

    const n = Math.max(1, Math.round(length / 1.5));
    const stations = straight(e.place(0, 0), e.place(length, 0), n);
    const height = (k: number) => l + ((r - l) * k) / n;

    for (let k = 1; k <= n; k++)
      glass.bay(stations[k - 1], stations[k], {
        bay: k,
        off: 0,
        foot: [height(k - 1), height(k)],
        head: [height(k - 1) + 1.05, height(k) + 1.05],
        lookAt: CLEAR,
      });

    b.use(0x8c8c8c);

    for (let k = 0; k <= n; k++)
      e.block(
        around((length * k) / n, 0.025),
        [height(k), height(k) + 1.07],
        0.03,
        -0.03
      );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  walls(b);
  mansard(b);
  turret(b, glass);

  // The bay up Boulcott Street, which is square, with three windows abreast.
  const front = side(b, 2);
  const middle = front.length / 2;

  bay(
    b,
    glass,
    [1, 4],
    [
      [1, [[0.69, 0.3]]],
      [
        2,
        [
          [middle - 1.32, 0.34],
          [middle, 0.55],
          [middle + 1.32, 0.34],
        ],
        [
          [0.2, 1.3],
          [1.45, front.length - 1.45],
          [front.length - 1.3, front.length - 0.2],
        ],
      ],
      [3, [[0.69, 0.36]]],
    ]
  );
  hood(front, middle, 0.95);

  for (const u of [0.62, front.length - 0.62])
    panel(front, around(u, 0.42), [3.36, 3.68]);

  // The turret's, and the one by Willis Street with a canted front.
  bay(
    b,
    glass,
    [6, 8],
    [
      [6, [[0.72, 0.3]]],
      [7, [[0.58, 0.3]]],
    ]
  );
  bay(
    b,
    glass,
    [10, 13],
    [
      [10, [[0.86, 0.42]]],
      [11, [[0.825, 0.48]]],
      [12, [[0.84, 0.42]]],
    ]
  );
  hood(side(b, 11), 0.825, 0.82);

  for (const i of [3, 6, 7, 10, 12]) {
    const e = side(b, i);
    panel(e, [0.2, e.length - 0.2], [3.36, 3.68]);
  }

  boulcott(b, glass);

  quoins(side(b, 19), "right", -5.4);
  quoins(side(b, 0), "left", -5.4);
  quoins(side(b, 13), "right", -5.4);
  quoins(side(b, 14), "left", -5.4);

  dormer(front, glass, middle, 0.1);
  dormer(side(b, 4), glass, 1.25, 0.08);
  dormer(side(b, 11), glass, 0.825, 0.12);
  dormer(side(b, 17), glass, 2.05, 0);

  chimney(b, [1.2, 2.5], [0.62, 0.42], 9.1);
  chimney(b, [4.08, -2.05], [0.62, 0.4], 9.05);

  porch(b);
  annex(b, glass);
  terrace(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const pollenHouse: Civic = {
  id: "pollen-house",
  name: "Dr Henry Pollen’s House",
  osm: 261297037,
  site: [1748602.7, 5427659.9, 9.6],
  instead: "building",
  joined: true,
  gone: [
    {
      outline: [
        [-8.95, -0.2],
        [-6.9, 4],
        [-5.4, 6.7],
        [-3.3, 7.1],
        [-2.4, 8.4],
        [0.5, 7.9],
        [1.7, 8.7],
        [4.4, 8.8],
        [6.2, 7.8],
        [7.5, 5.2],
        [0.65, -6.4],
        [-1.75, -5.9],
        [-6.2, -3.3],
        [-7.9, -1.3],
      ],
      high: 11.6,
    },
  ],
  create,
};

import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { light, strip } from "./chapelParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { round } from "./stMarysKarori";
import type { Civic } from "./types";

// Athfield House, the house and office that the architect Ian Athfield began
// in 1966 and never stopped adding to: a white plastered village down a
// hillside, with a round lookout that has two bubbles for eyes and a tube for
// a snout, tubes for rooflights, cabins under steep gables, a long pool, and a
// tower and a curved range on stilts at the bottom.
//
// The council has it in one block with the houses round it, which stay: the
// red one by the gate, the grey ones to the north and north-east, and the
// building of bare blockwork below the drive. The rest is modelled, by its own
// walls and roofs in the council's survey of 2022. The lookout is off photos
// in Heritage New Zealand's list (2015) and the University of Oregon's page
// on the house, and the gable with two tubes and its curled ends off one on
// the Institute of Architects' (1970s), checked on the aerial photo of 2025.
//
// Guessed: most of the windows that trees or other walls hide, how high the
// gable with the tubes is, and what's under the terraces.

const WHITE = 0xc8c8c8;
const TOP = 0xbcbcbc;
const LIP = 0xd0d0d0;
const FRAME = 0x505050;
const GREY = 0x646464;
const RIB = 0x565656;
const CONCRETE = 0x8c8c8c;
const CURL = 0x5c5c5c;
const WATER = 0x868686;
const PAVING = 0x949494;

const LOW = -10;

/** A window in a wall: from and to along it, its foot and top, its lights. */
type Hole = readonly [
  from: number,
  to: number,
  foot: number,
  top: number,
  lights?: number,
  rise?: number,
];

/** Which walls of an outline have which windows, by the corner they start at. */
type Holes = Record<number, readonly Hole[]>;

const lerp = (p: Place, q: Place, t: number): Place => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
];

const up = ([x, z]: Place, y: number): Vec => [x, y, z];

const middleOf = (ring: readonly Place[]): Place => [
  ring.reduce((sum, p) => sum + p[0], 0) / ring.length,
  ring.reduce((sum, p) => sum + p[1], 0) / ring.length,
];

/** A flat piece at one height, seen from above. */
function flat(b: ModelBuilder, ring: readonly Place[], y: number) {
  b.polygon(
    up(middleOf(ring), y - 1),
    ring.map((p) => up(p, y))
  );
}

/** A plastered wall, left to right from outside, its windows set into it. */
function wall(
  b: ModelBuilder,
  glass: PaneBuilder,
  p: Place,
  q: Place,
  [foot, top]: Span,
  holes: readonly Hole[] = [],
  paint = WHITE
) {
  const e = new Elevation(b, p, q);

  const openings = holes.map(([l, r, low, high, , rise]): Opening => ({
    u: [l, r],
    y: [low, high],
    rise,
  }));

  b.use(paint);
  e.skin([0, e.length], [foot, top], 0, openings, -0.16);

  holes.forEach(([l, r, low, high, lights = 1], i) => {
    const v = -0.12;
    light(e, glass, openings[i], { v, glow: 0x78, across: lights });
    b.use(FRAME);

    for (let k = 0; k <= lights; k++) {
      const u = l + ((r - l) * k) / lights;
      const half = k % lights ? 0.025 : 0.05;
      strip(e, [u - half, u + half], [low, high], v + 0.012);
    }

    for (const y of [low, high])
      strip(e, [l, r], [y - 0.045, y + 0.045], v + 0.013);
  });

  return e;
}

/** An outline drawn in by the same step on every side. */
function drawnIn(ring: readonly Place[], by: number): Place[] {
  const sides = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [dx, dz] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];

    return { dx, dz, x: p[0] + dz * by, z: p[1] - dx * by };
  });

  return sides.map((side, i): Place => {
    const last = sides[(i + sides.length - 1) % sides.length];
    const turn = last.dx * side.dz - last.dz * side.dx;

    const far =
      ((side.x - last.x) * side.dz - (side.z - last.z) * side.dx) / turn;

    return [last.x + last.dx * far, last.z + last.dz * far];
  });
}

/** A bar along a wall that's seen from all round, as a rail or a beam is. */
function bar(e: Elevation, [l, r]: Span, [low, high]: Span, [v, back]: Span) {
  e.b.loft(
    [l, r].map((u) =>
      (
        [
          [back, low],
          [v, low],
          [v, high],
          [back, high],
        ] as const
      ).map(([out, y]): Vec => {
        const [x, z] = e.place(u, out);

        return [x, y, z];
      })
    )
  );
}

/** The back of a parapet: one flat face. */
function inside(e: Elevation, [low, high]: Span) {
  strip(e, [0, e.length], [low, high], 0);
}

/** The level top of the walls round an outline, and their backs down to it. */
function parapet(
  b: ModelBuilder,
  ring: readonly Place[],
  [floor, top]: Span,
  wide: number,
  { paint = WHITE, sides = ring.length } = {}
) {
  const inner = drawnIn(ring, wide);

  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % ring.length;
    b.use(LIP);
    b.polygon(
      [(ring[i][0] + inner[j][0]) / 2, top - 1, (ring[i][1] + inner[j][1]) / 2],
      [up(ring[i], top), up(ring[j], top), up(inner[j], top), up(inner[i], top)]
    );
    b.use(paint);
    inside(new Elevation(b, inner[j], inner[i]), [floor, top]);
  }
}

interface Mass {
  foot?: number;
  top: number;
  /** How far down its roof is behind the walls' tops: none if it's level. */
  lip?: number;
  holes?: Holes;
  paint?: number;
  roof?: number;
}

/**
 * A plastered box on any convex outline, its corners from the west round by
 * the south, with a flat roof behind a low lip.
 */
function mass(
  b: ModelBuilder,
  glass: PaneBuilder,
  ring: readonly Place[],
  { foot = LOW, top, lip = 0.14, holes = {}, paint = WHITE, roof = TOP }: Mass
) {
  ring.forEach((p, i) => {
    wall(
      b,
      glass,
      p,
      ring[(i + 1) % ring.length],
      [foot, top],
      holes[i],
      paint
    );
  });

  if (lip) parapet(b, ring, [top - lip, top], 0.18, { paint });
  b.use(roof);
  flat(b, ring, top - lip);
}

interface Gabled {
  foot?: number;
  /** The eaves over its first long side, and over the other. */
  eaves: Span;
  top: number;
  /** Where the ridge is from the first long side to the other. */
  at?: number;
  holes?: Holes;
  paint?: number;
  /** Its ends' grey inside their white edges, if they aren't plaster. */
  ends?: number;
}

/**
 * A cabin under one gable, all of it plaster. Its corners go round as a box's
 * do, and its ends are the walls from the first corner and the third.
 */
function gabled(
  b: ModelBuilder,
  glass: PaneBuilder,
  ring: readonly [Place, Place, Place, Place],
  { foot = LOW, eaves, top, at = 0.5, holes = {}, paint = TOP, ends }: Gabled
) {
  const [p, q, r, s] = ring;
  const [first, second] = eaves;
  const [near, far] = [lerp(p, q, at), lerp(s, r, at)];

  // The first long side is from the fourth corner back to the first.
  wall(b, glass, q, r, [foot, second], holes[1]);
  wall(b, glass, s, p, [foot, first], holes[3]);

  for (const [i, l, m, low, high, apex] of [
    [0, p, q, first, second, near],
    [2, r, s, second, first, far],
  ] as const) {
    const level = Math.min(low, high);
    wall(b, glass, l, m, [foot, level], holes[i]);
    b.use(WHITE);
    b.polygon(up(middleOf(ring), level - 1), [
      up(l, level),
      up(m, level),
      up(m, high),
      up(apex, top),
      up(l, low),
    ]);

    if (!ends) continue;
    b.use(ends);
    const e = new Elevation(b, l, m);
    e.face(
      [
        [0.3, level, 0.015],
        [e.length - 0.3, level, 0.015],
        [e.length / 2, top - 0.24, 0.015],
      ],
      [0, 0, 1]
    );
  }

  b.use(paint);

  for (const [l, m, y] of [
    [p, s, first],
    [q, r, second],
  ] as const)
    b.polygon(up(middleOf(ring), y - 2), [
      up(l, y),
      up(m, y),
      up(far, top),
      up(near, top),
    ]);

  // The plaster's a little proud along the ridge and the ends.
  b.use(LIP);
  b.sides = 4;
  b.cylinder(up(near, top - 0.03), up(far, top - 0.03), 0.09);
  b.sides = 8;
}

/** A round tube with dark glass just inside its mouth. */
function tube(b: ModelBuilder, from: Vec, to: Vec, radius: number, sides = 14) {
  b.use(WHITE);
  b.sides = sides;
  b.cylinder(from, to, radius);

  const axis = [0, 1, 2].map((k) => to[k] - from[k]);
  const length = Math.hypot(...axis);
  const ahead = (k: number, far: number) => to[k] + (axis[k] / length) * far;

  const end = (far: number): Vec => [
    ahead(0, far),
    ahead(1, far),
    ahead(2, far),
  ];

  b.use(0x3c3c3c, 0x5c5c5c);
  b.cylinder(end(-0.05), end(0.012), radius * 0.84);
  b.sides = 8;
}

/** A round window with a ring round it. */
function porthole(e: Elevation, u: number, y: number, radius: number) {
  e.b.use(FRAME);
  e.disc(u, y, radius + 0.07, 0.05, { back: 0 });
  e.b.use(0x3a3a3a, 0x6c6c6c);
  e.disc(u, y, radius, 0.055);
}

// The main house is square to these: along it to the south-east, and to the
// north-east.
const [EAST, NORTH]: [Place, Place] = [
  [0.786, 0.618],
  [0.618, -0.786],
];

const off = ([x, z]: Place, east: number, north: number): Place => [
  x + EAST[0] * east + NORTH[0] * north,
  z + EAST[1] * east + NORTH[1] * north,
];

/** The lookout: a drum on a stalk, a neck, two eyes, a snout and a stair. */
function lookout(b: ModelBuilder) {
  const [x, z] = [24, 0.85];
  const sides = 28;

  const ring = (radius: number, y: number) =>
    Array.from({ length: sides }, (_, i): Vec => {
      const angle = ((i + 0.5) / sides) * Math.PI * 2;

      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    });

  b.use(WHITE);
  b.loft(
    [
      [1, -4],
      [1, 0.6],
      [1.36, 1.14],
      [1.55, 1.62],
      [1.56, 3.36],
      [1.46, 3.58],
      [0.98, 4.28],
      [0.86, 4.52],
      [0.85, 5.86],
    ].map(([radius, y]) => ring(radius, y))
  );
  b.use(LIP);
  b.loft([ring(0.88, 5.82), ring(0.88, 5.9)]);
  b.use(0x4c4c4c);
  b.loft([ring(0.7, 5.85), ring(0.7, 5.91)]);

  const out = ([dx, dz]: Place, far: number, y: number): Vec => [
    x + dx * far,
    y,
    z + dz * far,
  ];

  tube(
    b,
    out([-0.5, 0.866], 0.9, 2.5),
    out([-0.5, 0.866], 2.56, 2.56),
    0.8,
    18
  );

  // The eyes look out over the roofs to the west.
  for (const side of [-1, 1]) {
    const angle = Math.atan2(-0.606, -0.795) + side * 0.36;
    const way: Place = [Math.cos(angle), Math.sin(angle)];
    const [e, y, f] = out(way, 1.13, 3.96);
    b.use(0xa4a4a4, 0x585858);

    const dome = [
      [0.34, -0.1],
      [0.33, 0.06],
      [0.24, 0.2],
      [0.09, 0.27],
    ].map(([radius, far]) =>
      Array.from({ length: 10 }, (_, i): Vec => {
        const turn = (i / 10) * Math.PI * 2;
        const [c, s] = [Math.cos(turn) * radius, Math.sin(turn) * radius];

        // Out from the shoulder's slope, which leans back as it goes up.
        return [
          e + way[0] * (far * 0.8 - s * 0.56) - way[1] * c,
          y + far * 0.6 + s * 0.83,
          f + way[1] * (far * 0.8 - s * 0.56) + way[0] * c,
        ];
      })
    );

    b.loft(dome);
  }

  // Its door is up a steep stair between two plastered sides.
  const way: Place = [-0.608, -0.794];
  const across: Place = [way[1], -way[0]];

  const spot = (far: number, side: number, y: number): Vec => [
    x + way[0] * far + across[0] * side,
    y,
    z + way[1] * far + across[1] * side,
  ];

  const door = new Elevation(
    b,
    [spot(1.55, -0.5, 0)[0], spot(1.55, -0.5, 0)[2]],
    [spot(1.55, 0.5, 0)[0], spot(1.55, 0.5, 0)[2]]
  );

  const hole = round(0.5, 0.74, [1.84, 3.42]);
  b.use(0x3c3c3c);
  door.shape(
    [
      [hole.u[0], hole.y[0]],
      [hole.u[1], hole.y[0]],
      ...head(hole).toReversed(),
    ],
    0.05,
    -0.4
  );

  const steps = 9;
  b.use(LIP);

  for (let i = 0; i < steps; i++) {
    const [near, far] = [1.5 + i * 0.27, 1.5 + (i + 1) * 0.27];
    const y = 1.8 - i * 0.26;
    b.loft([
      [
        spot(near, -0.42, -0.5),
        spot(near, 0.42, -0.5),
        spot(near, 0.42, y),
        spot(near, -0.42, y),
      ],
      [
        spot(far, -0.42, -0.5),
        spot(far, 0.42, -0.5),
        spot(far, 0.42, y),
        spot(far, -0.42, y),
      ],
    ]);
  }

  b.use(WHITE);

  for (const [l, r] of [
    [-0.56, -0.42],
    [0.42, 0.56],
  ]) {
    const side = (at: number): Vec[] => [
      spot(1.4, at, -0.5),
      spot(4.05, at, -0.5),
      spot(4.05, at, 0.24),
      spot(3.75, at, 0.32),
      spot(1.8, at, 2.36),
      spot(1.4, at, 2.42),
    ];

    b.loft([side(l), side(r)]);
  }
}

/** The house at the top: its roofs, terraces and tubes round the lookout. */
function house(b: ModelBuilder, glass: PaneBuilder) {
  // The range by the forecourt, open along its foot behind two posts.
  const range: Place[] = [
    [8.6, -5.8],
    [10.9, -4],
    [16, -10.4],
    [13.6, -12.2],
  ];

  mass(b, glass, range, {
    top: 0.8,
    holes: {
      3: [
        [0.5, 3.75, -3.35, 0.3, 4],
        [4.15, 4.85, -3.35, 0.3],
        [6.2, 7, -2.2, -0.6, 2],
      ],
    },
  });
  tubes(b, glass);

  // The low roof behind it, and its glass to the north-east.
  mass(
    b,
    glass,
    [
      [12.3, -6.2],
      [15.3, -3.9],
      [18.45, -7.85],
      [15.5, -10.1],
    ],
    {
      top: -0.35,
      holes: {
        0: [[0.5, 3.1, -3.1, -0.8, 3]],
        2: [[0.4, 3.3, -3.1, -0.75, 3]],
      },
    }
  );

  // The big terrace that all the rest stand round.
  mass(
    b,
    glass,
    [
      [13.8, -1.9],
      [19, 2.3],
      [23.7, -3.6],
      [18.5, -7.75],
    ],
    { top: -0.35 }
  );

  // A bay with a small gable on it, that has two tubes on its far slope.
  mass(
    b,
    glass,
    [
      [18.3, -7.85],
      [21.3, -5.45],
      [22.1, -6.5],
      [19, -8.85],
    ],
    {
      top: -0.35,
      holes: {
        1: [[0.2, 1.1, -3.1, -0.7]],
        2: [[0.25, 3.65, -3.1, -0.65, 4]],
        3: [[0.2, 1, -3.1, -0.7]],
      },
    }
  );
  gabled(
    b,
    glass,
    [
      [18.2, -7.7],
      [16.6, -5.5],
      [19.6, -3.2],
      [21.2, -5.45],
    ],
    { foot: -0.5, eaves: [0.7, 0.7], top: 1.72, ends: 0x949494 }
  );

  for (const at of [-0.72, 0.72]) {
    const [x, z] = off([18.1, -4.55], at, 0.35);
    tube(b, [x, 0.75, z], [x - 0.42, 1.75, z + 0.52], 0.42);
  }

  // A room with a sheet roof on walls of pebble dash.
  mass(
    b,
    glass,
    [
      [13.6, -1.6],
      [16.2, 0.6],
      [18.3, -1.9],
      [15.6, -4],
    ],
    {
      foot: -5,
      top: 1.06,
      lip: 0,
      paint: 0x9a9a9a,
      holes: {
        2: [[0.5, 3, 0.1, 0.8, 3]],
        3: [
          [0.3, 1.2, -0.1, 0.85],
          [1.6, 2.9, -0.1, 0.85, 2],
        ],
      },
    }
  );
  b.use(0xa2a2a2);
  b.slab(
    [
      [13.4, 1.06, -1.6],
      [16.2, 1.06, 0.8],
      [18.5, 1.06, -1.9],
      [15.6, 1.06, -4.2],
    ],
    [0, 0.13, 0]
  );

  living(b, glass);

  // The room under the lookout, all glass to the north-east and the harbour.
  const room: Place[] = [
    [18.9, 2.1],
    [20.9, 3.9],
    [22.7, 3.4],
    [27.9, -2.9],
    [24.7, -5.1],
  ];

  mass(b, glass, room, {
    top: 0.7,
    holes: {
      1: [[0.25, 1.6, -3.4, 0.25, 2]],
      2: [
        [0.3, 1.3, -3.6, 0.2],
        [3.3, 7.9, -1.75, 0.45, 5],
      ],
      3: [
        [0.25, 3.65, -2.55, 0.45, 3],
        [0.25, 3.65, -5.2, -2.85, 3],
      ],
      4: [[2, 3.4, -0.25, 0.4, 2]],
    },
  });

  b.use(0x484848);
  b.sides = 4;
  b.cylinder([22.9, 0.74, 3.2], [27.95, 0.74, -2.95], 0.06);
  b.cylinder([27.95, 0.74, -2.95], [24.7, 0.74, -5.16], 0.06);
  b.sides = 8;
}

/** The gable over the forecourt: a stair between two tubes, and curled ends. */
function tubes(b: ModelBuilder, glass: PaneBuilder) {
  const middle: Place = [13.35, -7.9];
  const [eave, top, half] = [0.72, 2.2, 2.15];

  gabled(
    b,
    glass,
    [
      off(middle, -1.5, -half),
      off(middle, 1.5, -half),
      off(middle, 1.5, half),
      off(middle, -1.5, half),
    ],
    { foot: -0.5, eaves: [eave, eave], top, ends: 0x949494 }
  );

  for (const [way, at] of [
    [-1, -1.55],
    [1, 1.08],
  ]) {
    const [x, z] = off(middle, -0.55, at);
    const [e, f] = off([x, z], -0.95, 0);
    tube(b, [x, 0.9, z], [e, 2.05, f], 0.5, 16);

    // The end tiles curl up like a wave.
    const [m, n] = off(middle, 0, way * (half - 0.12));
    b.use(CURL);

    const curl = [
      [-0.2, 0],
      [0.18, 0],
      [0.16, 0.2],
      [0.3, 0.36],
      [0.2, 0.52],
      [0.02, 0.46],
      [-0.04, 0.22],
    ];

    b.loft(
      [-0.07, 0.07].map((side) =>
        curl.map(([u, y]): Vec => {
          const [p, q] = off([m, n], side, way * u);

          return [p, top + y, q];
        })
      )
    );
  }

  b.use(LIP);

  for (let i = 0; i < 7; i++) {
    const [from, to] = [-1.52 + i * 0.2, -1.32 + i * 0.2];
    const y = eave + ((i + 1) / 7) * (top - eave);

    const ring = (east: number) =>
      [
        [-0.24, y - 0.5],
        [0.38, y - 0.5],
        [0.38, y],
        [-0.24, y],
      ].map(([north, high]): Vec => up(off(middle, east, north), high));

    b.loft([ring(from), ring(to)]);
  }
}

/** The living rooms: the biggest roof, hipped to a flat top. */
function living(b: ModelBuilder, glass: PaneBuilder) {
  const ring: Place[] = [
    [9.5, 1.2],
    [17.1, 7.3],
    [20.4, 3.3],
    [13, -2.9],
  ];

  const crown: Place[] = [
    [11.5, 1.1],
    [17, 5.6],
    [18.6, 3.5],
    [13.1, -1],
  ];

  const holes: Hole[][] = [
    [
      [5.7, 8.3, -0.32, 0.44, 3],
      [7.6, 8.4, -3.2, -0.9],
      [2, 4.6, -2.6, -0.6, 3],
    ],
    [
      [2.3, 4.95, -0.7, 0.36, 2],
      [3.7, 4.95, -3.1, -1.05, 2],
    ],
    [],
    [
      [0.35, 5, -1.4, 0.05, 5],
      [3.6, 4.4, -3.35, -1.65],
    ],
  ];

  ring.forEach((p, i) => {
    const j = (i + 1) % 4;
    wall(b, glass, p, ring[j], [LOW, 0.7], holes[i]);
    b.use(LIP);
    b.polygon(
      [15, -1, 2],
      [up(p, 0.7), up(ring[j], 0.7), up(ring[j], 0.8), up(p, 0.8)]
    );
    b.use(TOP);
    b.polygon(
      [15, -2, 2],
      [up(p, 0.8), up(ring[j], 0.8), up(crown[j], 1.9), up(crown[i], 1.9)]
    );
  });
  flat(b, crown, 1.9);

  // Two bent flues.
  b.use(FRAME);

  for (const [x, z] of [
    [12.9, 0.6],
    [13.9, 0.5],
  ]) {
    b.cylinder([x, 1.8, z], [x, 2.75, z], 0.09);
    b.cylinder([x, 2.7, z], [x + 0.35, 2.85, z + 0.3], 0.09);
  }
}

/** What steps down from the lookout to the pool. */
function lower(b: ModelBuilder, glass: PaneBuilder) {
  mass(
    b,
    glass,
    [
      [26.9, 2.45],
      [28.9, 2.8],
      [29.75, -1.7],
      [27, -2],
    ],
    {
      top: -1.95,
      holes: {
        1: [
          [1.75, 4.15, -4.95, -3.55, 2],
          [1.9, 4, -7.1, -5.5, 3],
        ],
      },
    }
  );
  mass(
    b,
    glass,
    [
      [22.9, 3.1],
      [24.9, 4.8],
      [26.9, 2.45],
      [27, -2],
      [25.1, 0.2],
    ],
    { top: -1.95, holes: { 0: [[0.4, 2.1, -4.6, -2.7, 2]] } }
  );

  // A small sunk yard, and the ledge to the north.
  mass(
    b,
    glass,
    [
      [24.9, 4.6],
      [28.35, 4.95],
      [28.75, 2.7],
      [26.8, 2.4],
    ],
    { top: -2.8, lip: 0.35 }
  );
  mass(
    b,
    glass,
    [
      [27, -1.9],
      [29.45, -1.6],
      [29.75, -3.5],
      [26, -4.05],
    ],
    { top: -3.3, holes: { 1: [[0.4, 1.1, -4.7, -3.8]] } }
  );

  // Two cabins at right angles, with the pool at their feet.
  gabled(
    b,
    glass,
    [
      [24.1, 3.9],
      [23.6, 7.55],
      [29.45, 8.2],
      [30, 4.4],
    ],
    {
      eaves: [-4.25, -4.3],
      top: -2.62,
      at: 0.43,
      holes: {
        1: [
          [0.45, 3.1, -6.3, -4.6, 3],
          [3.4, 4.4, -6.6, -4.9],
        ],
        2: [
          [0.9, 1.5, -5.2, -4.35],
          [2.3, 3.1, -6.7, -4.4],
        ],
      },
    }
  );
  b.use(WHITE);
  b.box([28.35, LOW, 7.95], [29.2, -3.8, 8.95]);
  b.use(FRAME);
  b.cylinder([28.78, -3.85, 8.45], [28.78, -3.6, 8.45], 0.14);
  gabled(
    b,
    glass,
    [
      [33.6, 0],
      [30.3, -0.68],
      [29.75, 4.9],
      [32.9, 5.6],
    ],
    {
      eaves: [-5.25, -4.55],
      top: -3.52,
      at: 0.62,
      holes: {
        0: [[1.1, 2.4, -6.9, -5.3, 2]],
        2: [[0.75, 1.25, -5.95, -5]],
        3: [
          [1.35, 1.8, -6.5, -5.8],
          [3.5, 5.5, -6.5, -5.95, 3],
        ],
      },
    }
  );

  // A lean-to down to the north, and the flat top of a store.
  leanTo(b, glass);
  mass(
    b,
    glass,
    [
      [29.5, -8.1],
      [29.3, -5.9],
      [31.4, -5.5],
      [31.7, -7.7],
    ],
    { top: -5.9, paint: 0xa8a8a8 }
  );
}

function leanTo(b: ModelBuilder, glass: PaneBuilder) {
  const [nw, sw, se, ne]: Place[] = [
    [25.6, -7],
    [25.3, -4.25],
    [29.9, -3.6],
    [30.35, -6.2],
  ];

  wall(b, glass, ne, nw, [LOW, -5.6], [[1.2, 3.6, -7, -5.85, 3]]);
  wall(b, glass, se, ne, [LOW, -5.6]);
  wall(b, glass, nw, sw, [LOW, -5.6]);
  wall(b, glass, sw, se, [LOW, -3.6]);
  b.use(WHITE);

  for (const [low, high] of [
    [ne, se],
    [nw, sw],
  ])
    b.polygon([28, -6, -5], [up(low, -5.6), up(high, -5.6), up(high, -3.6)]);
  b.use(TOP);
  b.polygon(
    [28, -8, -5],
    [up(nw, -5.6), up(ne, -5.6), up(se, -3.6), up(sw, -3.6)]
  );

  // A strip of glass low on its roof.
  pane(b, [
    [27.7, -5.36, -6.45],
    [29.7, -5.36, -6.1],
    [29.6, -4.98, -5.6],
    [27.6, -4.98, -5.9],
  ]);
}

/** Glass laid in a roof. */
function pane(b: ModelBuilder, corners: readonly Vec[]) {
  const lifted = corners.map(([x, y, z]): Vec => [x, y + 0.05, z]);
  const [p, , r] = lifted;

  const under: Vec = [
    (p[0] + r[0]) / 2,
    Math.min(p[1], r[1]) - 6,
    (p[2] + r[2]) / 2,
  ];

  b.use(0x484848, 0x4c4c4c);
  b.polygon(under, lifted);
  b.use(LIP);
  b.sides = 4;
  lifted.forEach((q, i) => {
    b.cylinder(q, lifted[(i + 1) % lifted.length], 0.05);
  });
  b.sides = 8;
}

/** The three cabins to the north, with a stack between two of them. */
function cabins(b: ModelBuilder, glass: PaneBuilder) {
  gabled(
    b,
    glass,
    [
      [19.5, -15.2],
      [13.95, -15.62],
      [13.55, -11.95],
      [19.2, -10.8],
    ],
    {
      eaves: [0.5, 0.42],
      top: 3,
      at: 0.6,
      holes: {
        0: [
          [3.1, 3.95, -2.3, -1.1, 2],
          [4.45, 5.2, -3.4, -1.3],
        ],
        2: [[2.4, 4.4, -2.6, -0.4, 3]],
        3: [[1.4, 2.6, -1.6, -0.5, 2]],
      },
    }
  );
  gabled(
    b,
    glass,
    [
      [26, -16.1],
      [22.4, -16.7],
      [21.5, -9.1],
      [25.1, -8.5],
    ],
    {
      eaves: [-2.4, -2.4],
      top: -0.68,
      holes: {
        0: [[1, 2, -4.4, -3.1]],
        2: [[0.3, 3.35, -4.9, -2.55, 4]],
        3: [[1.4, 3, -4.3, -3.2, 2]],
      },
    }
  );

  // Its south end is glass under the gable too, and more is let into its roof.
  pane(b, [
    [24.05, -1.08, -12.5],
    [25.35, -2.2, -12.3],
    [25.0, -2.2, -9.2],
    [23.65, -1.08, -9.4],
  ]);
  pane(b, [
    [22, -2.3, -12.9],
    [23, -1.35, -12.8],
    [22.9, -1.35, -11.95],
    [21.9, -2.3, -12.05],
  ]);
  pane(b, [
    [21.8, -2.3, -11.2],
    [22.8, -1.35, -11.1],
    [22.55, -1.35, -9.3],
    [21.6, -2.3, -9.4],
  ]);

  // The last has a hip at its far end.
  const [nw, sw, se, ne]: Place[] = [
    [25.5, -13.4],
    [25.1, -9.7],
    [30.6, -8.9],
    [31, -12.6],
  ];

  const [near, far]: Place[] = [
    [25.3, -11.2],
    [29.2, -10.65],
  ];

  for (const [p, q, holes] of [
    [nw, sw, []],
    [sw, se, [[1, 3.4, -6.7, -5.5, 3]]],
    [se, ne, [[0.6, 3, -6.05, -5.2, 4]]],
    [
      ne,
      nw,
      [
        [3.3, 5.3, -6.3, -5.35, 2],
        [3.3, 4.3, -7.6, -6.7],
      ],
    ],
  ] satisfies [Place, Place, Hole[]][])
    wall(b, glass, p, q, [LOW, -5], holes);
  b.use(WHITE);
  b.polygon([28, -5, -11], [up(nw, -5), up(sw, -5), up(near, -3.05)]);
  b.use(TOP);

  for (const piece of [
    [nw, ne, far, near],
    [sw, se, far, near],
    [se, ne, far],
  ])
    b.polygon(
      [28, -7, -11],
      piece.map((p) => up(p, p === near || p === far ? -3.05 : -5))
    );
  pane(b, [
    [27.1, -4.62, -12.75],
    [29.2, -4.62, -12.45],
    [29.1, -4.0, -11.75],
    [27, -4.0, -12.05],
  ]);

  // Round stacks, open at the top.
  for (const [x, z, foot, top, radius] of [
    [21.35, -13.45, -6, -0.1, 0.42],
    [18.7, -8.95, -6, -0.05, 0.6],
  ]) {
    b.use(WHITE);
    b.sides = 14;
    b.cylinder([x, foot, z], [x, top, z], radius);
    b.use(0x444444);
    b.cylinder([x, top - 0.05, z], [x, top + 0.01, z], radius * 0.74);
    b.sides = 8;
  }
}

/** The terrace and the long pool, whose far edge is a wall down the hill. */
function pool(b: ModelBuilder, glass: PaneBuilder) {
  for (const ring of [
    [
      [29.3, -1.6],
      [28.6, 11.2],
      [32.05, 11.6],
      [33.9, -0.5],
    ],
    [
      [30, -5.7],
      [29.3, -1.6],
      [33.9, -0.5],
      [35.05, -1.9],
      [36.2, -10],
      [32.9, -10.6],
    ],
  ] satisfies Place[][])
    mass(b, glass, ring, {
      foot: -14,
      top: -7.2,
      lip: 0,
      roof: 0xb4b4b4,
    });

  // Water, in two reaches that meet at a bend.
  b.use(WATER, 0x101010);
  flat(
    b,
    [
      [36.2, -10],
      [35.05, -1.9],
      [35.5, 0.1],
      [38.1, 1],
      [39.6, -9.6],
    ],
    -8.1
  );
  flat(
    b,
    [
      [35.05, -1.9],
      [33.9, -0.5],
      [31.7, 13.7],
      [34.3, 14.1],
      [35.5, 0.1],
    ],
    -8.1
  );

  // Its walls, from the far corner round to the tower.
  const edge: Place[] = [
    [31.65, 13.85],
    [34.4, 14.3],
    [34.45, 9.9],
    [35.7, 0.2],
    [38.3, 1.35],
    [39.9, -9.8],
    [36.2, -10.25],
    [36.1, -9.7],
  ];

  for (let i = 1; i < edge.length; i++)
    wall(
      b,
      glass,
      edge[i - 1],
      edge[i],
      [-15, -7.6],
      i === 1 ? [[0.6, 1.4, -10.5, -9.4]] : []
    );
  parapet(b, edge, [-8.15, -7.6], 0.32, { sides: edge.length - 1 });

  // Past the end of the terrace it has a wall on the near side too.
  const end = wall(b, glass, [32.1, 11.3], edge[0], [-15, -8.2]);
  bar(end, [0, end.length], [-8.2, -7.6], [0, -0.3]);

  // The low lip along the terrace's side of it.
  b.use(LIP);

  for (const [p, q] of [
    [
      [32, 11.6],
      [33.95, -0.55],
    ],
    [
      [35.05, -1.95],
      [36.25, -10.1],
    ],
  ] satisfies [Place, Place][])
    bar(
      new Elevation(b, p, q),
      [0, Math.hypot(q[0] - p[0], q[1] - p[1])],
      [-7.3, -6.95],
      [0.02, -0.25]
    );

  // A tall bent wall of bare concrete that shelters the bend.
  b.use(CONCRETE);
  b.loft(
    [
      [38.45, -1.6],
      [38.2, 0.4],
      [37.6, 1.1],
      [36.5, 1.05],
    ].map(([x, z], i): Vec[] => {
      const [dx, dz] = [
        [-0.25, -0.03],
        [-0.24, -0.1],
        [-0.1, -0.24],
        [0.02, -0.25],
      ][i];

      return [
        [x, -9, z],
        [x + dx, -9, z + dz],
        [x + dx, -4.05, z + dz],
        [x, -4.05, z],
      ];
    })
  );

  // The paved court below it.
  mass(
    b,
    glass,
    [
      [35.6, 0.6],
      [34.4, 7.05],
      [37.55, 7.45],
      [38.2, 1.3],
    ],
    { foot: -18, top: -11, lip: 0.5, paint: 0xb4b4b4, roof: PAVING }
  );
}

/** The white tower at the bottom corner, on piers, with a chimney up it. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [a, c, d, e, f, g]: Place[] = [
    [34.45, 9.75],
    [34.65, 14.6],
    [39, 13.6],
    [42.75, 12.7],
    [42.2, 8.55],
    [38.15, 9.6],
  ];

  const foot = -12.9;
  wall(b, glass, a, c, [-16, -6.4]);
  wall(
    b,
    glass,
    c,
    d,
    [foot, -6.4],
    [
      [0.65, 1.35, -9.45, -8.2],
      [2.85, 3.5, -11.65, -10.4],
    ]
  );
  wall(
    b,
    glass,
    d,
    e,
    [foot, -3.6],
    [
      [1.5, 2.25, -6.65, -5.5],
      [1.5, 2.25, -9.1, -7.9],
      [1.5, 2.25, -11.6, -10.35],
    ]
  );
  wall(b, glass, e, f, [foot, -3.6], [[2.6, 3.4, -6.4, -5.2]]);
  wall(
    b,
    glass,
    f,
    g,
    [-16, -3.6],
    [
      [1.45, 2.4, -6.75, -5.6, 2],
      [1.45, 2.4, -9.2, -8.05, 2],
      [1.45, 2.4, -11.6, -10.45, 2],
      [3.2, 3.9, -12.8, -11.1],
    ]
  );

  // Pale shutters on the side that looks at the pool.
  const north = new Elevation(b, f, g);
  b.use(0x9c9c9c);

  for (const y of [-6.8, -9.25, -11.65])
    for (const u of [0.92, 2.45])
      north.block([u, u + 0.48], [y, y + 1.25], 0.05, 0, "upright");

  wall(b, glass, g, a, [-16, -6.4], [[1, 1.8, -9.2, -8]]);
  wall(b, glass, g, d, [-7, -3.6]);

  // The parapet climbs from the low roof to the high one.
  const climb = new Elevation(b, c, d);
  const n = climb.length;

  for (const [v, way] of [
    [0, 1],
    [-0.2, -1],
  ]) {
    b.use(WHITE);
    climb.face(
      [
        [0.9, -6.4, v],
        [n, -6.4, v],
        [n, -3.6, v],
      ],
      [0, 0, way]
    );
  }

  b.use(LIP);
  climb.face(
    [
      [0.9, -6.4, 0],
      [n, -3.6, 0],
      [n, -3.6, -0.2],
      [0.9, -6.4, -0.2],
    ],
    [0, 1, 0]
  );

  for (const [ring, floor, top] of [
    [[a, c, d, g], -7, -6.4],
    [[g, d, e, f], -4.6, -3.6],
  ] satisfies [Place[], number, number][]) {
    b.use(TOP);
    flat(b, ring, floor);
    parapet(b, ring, [floor, top], 0.22);
  }

  // Shade under it, between the piers.
  b.use(0x5c5c5c);

  for (const ring of [
    [a, c, d, g],
    [g, d, e, f],
  ])
    b.polygon(
      up(middleOf(ring), 0),
      ring.map((p) => up(p, foot))
    );
  mass(
    b,
    glass,
    [
      [34.9, 10.4],
      [35.1, 13.2],
      [42, 11.7],
      [41.6, 9.2],
    ],
    { foot: -19, top: foot, lip: 0, paint: 0x808080 }
  );
  b.use(WHITE);

  for (const [p, q] of [
    [c, d],
    [d, e],
  ])
    for (const t of [0.03, 0.5, 0.97]) {
      const [x, z] = lerp(p, q, t);
      b.box([x - 0.17, -19, z - 0.4], [x + 0.17, foot, z - 0.06]);
    }

  b.box([41.4, foot, 12.2], [42.5, -1.95, 12.85]);
  b.use(0x484848);
  b.box([41.55, -1.96, 12.35], [42.35, -1.93, 12.7]);
}

/** The roof of the curved range is one plane that falls to the east. */
const fall = ([x, z]: Place) =>
  -6.6 - 0.268 * ((x - 40.2) * 0.97 + (z + 9.6) * 0.242);

/** The curved range on stilts, with a long balcony over the bush. */
function range(b: ModelBuilder, glass: PaneBuilder) {
  const inner: Place[] = [
    [40, -9.75],
    [39.5, -6.9],
    [40.4, -6.75],
    [43.7, -2.5],
    [44.8, 0.6],
    [43.2, 10.5],
  ];

  const outer: Place[] = [
    [48.35, 11.15],
    [50.15, 1.1],
    [49.95, -1.9],
    [49.3, -5],
    [46.2, -9.15],
  ];

  const [a, c, d, e, f, g] = inner;
  const [h, i, j, k, l] = outer;
  const plan = [...inner, ...outer];

  for (const [piece, paint, line] of [
    [[a, c, d, l], 0x626262, 0x565656],
    [[d, e, k, l], 0x626262, 0x565656],
    [[e, f, i, j, k], 0xb4b4b4, 0xa4a4a4],
    [[f, g, h, i], 0x949494, 0x828282],
  ] satisfies [Place[], number, number][])
    roof(
      b,
      piece.map((p) => up(p, fall(p) + 0.1)),
      { paint, line, ribs: 0.9, thick: 0.18, under: 0xa0a0a0 }
    );

  // Each wall's top follows the roof, and its foot is where the floor is.
  const holes: Hole[][] = [
    [],
    [],
    [[1.2, 4, -10.3, -8.8, 4]],
    [],
    [
      [4.2, 5.1, -10.6, -9.4, 2],
      [6.9, 7.9, -10.3, -8.7, 2],
    ],
    [[1.4, 2.1, -11.5, -10.6]],
    [
      [0.95, 2.95, -11.05, -10.5, 3],
      [3.2, 4.4, -11.6, -10.35, 3],
      [5.7, 6.9, -11.6, -10.35, 3],
    ],
    [],
    [[0.4, 2.6, -11.9, -10.2, 3]],
    [
      [2.1, 2.8, -9.35, -8.8],
      [2.1, 2.8, -11.5, -10.6],
    ],
    [[2.6, 3.4, -10.4, -9.3]],
  ];

  plan.forEach((p, at) => {
    const q = plan[(at + 1) % plan.length];
    const top = Math.min(fall(p), fall(q));
    const e = wall(b, glass, p, q, [-12.9, top], holes[at]);
    b.use(WHITE);
    e.face(
      [
        [0, top, 0],
        [e.length, top, 0],
        [e.length, fall(q) + 0.05, 0],
        [0, fall(p) + 0.05, 0],
      ],
      [0, 0, 1]
    );
  });

  // The ground floor's back from the edge, in shade.
  mass(
    b,
    glass,
    [
      [44, 0.8],
      [42.9, 10],
      [47.2, 10.6],
      [48.6, 1.2],
    ],
    {
      foot: -20,
      top: -12.9,
      lip: 0,
      paint: 0xb0b0b0,
      holes: {
        2: [
          [1, 2.6, -15.2, -13.6, 2],
          [3.6, 5.2, -15.2, -13.6, 2],
          [6.4, 8, -15.2, -13.6, 2],
        ],
      },
    }
  );
  mass(
    b,
    glass,
    [
      [40, -9.7],
      [43.8, -2.5],
      [49, -5.05],
      [46.2, -9.1],
    ],
    { foot: -20, top: -12.9, lip: 0 }
  );

  // The balcony's solid pale front, and the square one at the bend.
  const front: Place[] = [
    [49.4, 11.6],
    [50.95, 2.45],
    [50.7, -0.2],
  ];

  for (const [p, q] of [
    [front[0], front[1]],
    [front[1], front[2]],
    [
      [48.3, 11.45],
      [49.4, 11.6],
    ],
  ] satisfies [Place, Place][]) {
    const side = new Elevation(b, p, q);
    b.use(WHITE);
    bar(side, [0, side.length], [-12.95, -11.9], [0, -0.16]);
  }

  b.use(0x8c8c8c);
  b.slab(
    [
      [48.3, -12.95, 11.4],
      [49.35, -12.95, 11.55],
      [50.9, -12.95, 2.45],
      [50.1, -12.95, 1.1],
    ],
    [0, 0.12, 0]
  );
  b.slab(
    [
      [50.1, -12.95, 1.1],
      [50.9, -12.95, 2.45],
      [50.65, -12.95, -0.9],
      [49.95, -12.95, -1.9],
    ],
    [0, 0.12, 0]
  );
  mass(
    b,
    glass,
    [
      [48.85, -5.6],
      [50.2, 0.1],
      [52.7, -0.65],
      [50.85, -6.3],
    ],
    { foot: -12.6, top: -10.5, lip: 1.9, roof: PAVING }
  );
  b.use(WHITE);
  b.sides = 6;

  for (const [x, z, top] of [
    [49.2, 11.2, -12.9],
    [49.6, 8.95, -12.9],
    [50, 6.6, -12.9],
    [50.4, 4.25, -12.9],
    [50.75, 2, -12.9],
    [52.5, -0.75, -12.6],
    [51.7, -3.4, -12.6],
    [50.8, -6, -12.6],
    [49.2, -5.4, -12.6],
  ])
    b.cylinder([x, -21, z], [x, top, z], 0.17);
  b.sides = 8;
}

/** A barrel over a rectangle: its first and third sides are its ends. */
function barrel(
  b: ModelBuilder,
  ring: readonly [Place, Place, Place, Place],
  profile: readonly Span[],
  look: { paint: number; line: number; ends?: number }
) {
  const [p, q, r, s] = ring;

  const end = (l: Place, m: Place) =>
    profile.map(([t, y]) => up(lerp(l, m, t), y));

  const [near, far] = [end(p, q), end(s, r)];
  const inside = up(middleOf(ring), profile[0][1] - 3);
  b.use(look.paint);

  for (let i = 1; i < profile.length; i++)
    b.polygon(inside, [near[i - 1], near[i], far[i], far[i - 1]]);
  b.use(look.line);
  b.sides = 4;

  // Seams over it, and an edge at each end.
  for (const t of [0, 0.25, 0.5, 0.75, 1])
    for (let i = 1; i < profile.length; i++) {
      const [m, n] = [i - 1, i].map((k): Vec => {
        const [x, z] = lerp(
          [near[k][0], near[k][2]],
          [far[k][0], far[k][2]],
          t
        );

        return [x, near[k][1], z];
      });

      b.cylinder(m, n, t % 1 ? 0.025 : 0.06);
    }

  b.sides = 8;
  b.use(look.ends ?? WHITE);

  for (const points of [near, far]) b.polygon(inside, points);
}

/** The flat of 1986 by the gate: grey roofs, two barrels and an arcade. */
function flatOfEightySix(b: ModelBuilder, glass: PaneBuilder) {
  // Its main floor, the wing to the south-west, and the one under a barrel.
  mass(
    b,
    glass,
    [
      [-14.4, -5.3],
      [-5, 0.6],
      [1, -9],
      [-8.4, -14.9],
    ],
    {
      foot: -8,
      top: 6.9,
      lip: 0,
      holes: {
        1: [[5.6, 8.6, 4.45, 6.6, 4]],
        2: [
          [0.8, 3, 4.45, 6.6, 3],
          [3.8, 6, 4.45, 6.6, 3],
          [6.8, 9, 4.45, 6.6, 3],
          [1.2, 3.6, -3, -0.4, 3],
          [4.6, 7, -3, -0.4, 3],
        ],
        3: [
          [1.2, 2.6, 4.6, 6.1, 2],
          [4, 5.4, 4.6, 6.1, 2],
        ],
      },
    }
  );
  mass(
    b,
    glass,
    [
      [-12.2, -0.2],
      [-7.1, 2.9],
      [-4.2, -1.8],
      [-9.4, -4.9],
    ],
    {
      foot: -8,
      top: 6.9,
      lip: 0,
      holes: {
        0: [
          [0.8, 2.6, 4.6, 6.3, 3],
          [3.4, 5.2, 4.6, 6.3, 3],
          [1, 2.4, 1.6, 3, 2],
          [3.6, 5, 1.6, 3, 2],
        ],
        1: [[0.8, 2.6, 4.6, 6.3, 3]],
      },
    }
  );
  mass(
    b,
    glass,
    [
      [-5.9, -1.9],
      [-1.5, 0.95],
      [0.45, -2.05],
      [-4.1, -4.75],
    ],
    {
      foot: -8,
      top: 7,
      lip: 0,
      holes: { 1: [[0.5, 3.1, 5, 6.2, 4]], 0: [[2.4, 4, 4.7, 6.2, 2]] },
    }
  );
  barrel(
    b,
    [
      [-1.45, 1],
      [0.5, -2.1],
      [-4.1, -4.9],
      [-6.1, -1.7],
    ],
    [
      [0, 6.95],
      [0.12, 7.25],
      [0.32, 7.53],
      [0.5, 7.62],
      [0.68, 7.53],
      [0.88, 7.25],
      [1, 6.95],
    ],
    { paint: GREY, line: RIB }
  );
  const lunette = new Elevation(b, [-1.45, 1], [0.5, -2.1]);
  porthole(lunette, 1.83, 6.82, 0.24);

  hips(b);

  // The upper room, under the higher barrel.
  const loft: [Place, Place, Place, Place] = [
    [-7.4, -4.1],
    [-5, -7.9],
    [-11.9, -12.1],
    [-14.3, -8.4],
  ];

  mass(b, glass, [loft[3], loft[0], loft[1], loft[2]], {
    foot: 6.5,
    top: 9.7,
    lip: 0,
    holes: {
      0: [[0.25, 2.3, 7.6, 9.5, 2]],
      2: [[2, 6, 8.5, 9.2, 5]],
      3: [
        [1.3, 4.15, 8.45, 9.6, 3],
        [2.6, 4.1, 6.6, 7.75, 2],
      ],
    },
  });
  barrel(
    b,
    loft,
    [
      [0, 9.7],
      [0.12, 10.3],
      [0.28, 10.78],
      [0.42, 11.05],
      [0.58, 11.05],
      [0.72, 10.78],
      [0.88, 10.3],
      [1, 9.7],
    ],
    { paint: GREY, line: RIB }
  );
  porthole(new Elevation(b, loft[0], loft[1]), 2.25, 8.8, 0.42);
  porthole(new Elevation(b, loft[3], loft[0]), 7.25, 8.76, 0.45);

  arcade(b);
  trellis(b);
}

/** Its hipped roofs of grey sheet, a plane at a time. */
function hips(b: ModelBuilder) {
  for (const plane of [
    [
      [-5.6, 6.9, -14.7],
      [2.3, 6.9, -9.9],
      [-0.9, 7.6, -9.2],
      [-2, 7.6, -9.9],
      [-4.35, 8.1, -9.45],
    ],
    [
      [-5.6, 6.9, -14.7],
      [-4.35, 8.1, -9.45],
      [-5.2, 8.1, -7.9],
      [-6.45, 7.6, -8.8],
      [-6.3, 6.9, -13.7],
    ],
    [
      [-8.2, 7.8, -1.15],
      [-7.1, 6.9, 3],
      [-4.9, 6.9, -0.6],
      [-5.9, 7.5, -2.9],
      [-6.6, 7.8, -3.7],
    ],
    [
      [-4.35, 8.1, -9.45],
      [-5.2, 8.1, -7.9],
      [-7.5, 8.1, -4.2],
      [-4.9, 7.5, -4.5],
      [-2.7, 6.9, -4.3],
      [-1.1, 6.9, -6.9],
      [-1.9, 7.6, -9.95],
    ],
    [
      [-6.6, 7.8, -3.7],
      [-7.6, 7.4, -4.35],
      [-10.6, 6.9, -2.9],
      [-12.3, 6.9, -0.25],
      [-8.2, 7.8, -1.15],
    ],
    [
      [-7.1, 6.9, 3],
      [-8.2, 7.8, -1.15],
      [-12.3, 6.9, -0.25],
    ],
    [
      [-7.5, 7.6, -9.35],
      [-8.4, 6.9, -15],
      [-10.6, 6.9, -11.3],
    ],
    [
      [-7.5, 7.6, -9.35],
      [-6.45, 7.6, -8.75],
      [-6.3, 6.9, -13.7],
      [-8.4, 6.9, -15],
    ],
    [
      [-1.9, 7.6, -9.95],
      [-1.1, 6.9, -6.9],
      [-0.1, 6.9, -6],
      [-0.85, 7.6, -9.2],
    ],
    [
      [2.3, 6.9, -9.9],
      [-0.85, 7.6, -9.2],
      [-0.1, 6.9, -6],
    ],
    [
      [-10.7, 7.4, -6.25],
      [-12.9, 6.9, -7.6],
      [-14.5, 6.9, -5.2],
    ],
    [
      [-7.5, 7.4, -4.35],
      [-10.7, 7.4, -6.25],
      [-14.5, 6.9, -5.2],
      [-10.6, 6.9, -2.8],
    ],
  ] satisfies Vec[][])
    roof(b, plane, { paint: GREY, line: RIB, ribs: 0.9, thick: 0.1 });
}

/** White arches round two sides, a balcony over them and beams over that. */
function arcade(b: ModelBuilder) {
  const [n, c, s]: Place[] = [
    [-3.6, -14.35],
    [3.5, -10.2],
    [-0.65, -3.15],
  ];

  for (const [p, q, count] of [
    [c, n, 4],
    [s, c, 4],
  ] satisfies [Place, Place, number][]) {
    const e = new Elevation(b, p, q);
    const every = (e.length - 0.3) / count;

    const holes = Array.from({ length: count }, (_, i) =>
      round(0.15 + every * (i + 0.5), every - 0.36, [-7, 3.35])
    );

    b.use(WHITE);
    e.skin([0, e.length], [-7, 4.05], 0, holes, -0.34);

    // The same again from behind.
    new Elevation(b, e.place(e.length, -0.34), e.place(0, -0.34)).skin(
      [0, e.length],
      [-7, 4.05],
      0,
      holes
        .map((hole) =>
          round(
            e.length - (hole.u[0] + hole.u[1]) / 2,
            every - 0.36,
            [-7, 3.35]
          )
        )
        .toReversed(),
      0
    );

    // A solid front to the balcony, with a hollow over each arch.
    bar(e, [-0.12, e.length + 0.12], [4.05, 4.3], [0.12, -0.45]);
    bar(e, [0, e.length], [4.3, 5.12], [0, -0.2]);
    bar(e, [-0.08, e.length + 0.08], [5.12, 5.24], [0.07, -0.27]);
    b.use(0xb0b0b0);

    for (let i = 0; i < count; i++)
      e.disc(0.15 + every * (i + 0.5), 4.7, 0.24, 0.02, { sides: 10 });

    // Posts up to two beams, with rafters across to the wall.
    b.use(WHITE);

    for (let i = 0; i <= count; i++) {
      const u = 0.15 + every * i;
      bar(e, [u - 0.1, u + 0.1], [5.24, 6.15], [0, -0.2]);
    }

    bar(e, [-0.2, e.length + 0.2], [6.15, 6.38], [0.06, -0.24]);

    for (let i = 0; i <= count * 2; i++) {
      const u = 0.1 + ((e.length - 0.3) * i) / (count * 2);
      bar(e, [u, u + 0.09], [6.38, 6.56], [0.3, -1.4]);
    }

    // The balcony's floor.
    b.use(PAVING);
    e.face(
      [
        [0, 4.34, -0.2],
        [e.length, 4.34, -0.2],
        [e.length, 4.34, -2.1],
        [0, 4.34, -2.1],
      ],
      [0, 1, 0]
    );
    b.use(0xa0a0a0);
    e.face(
      [
        [0, 4, -0.2],
        [e.length, 4, -0.2],
        [e.length, 4, -2.1],
        [0, 4, -2.1],
      ],
      [0, -1, 0]
    );
  }
}

/** White lattices for vines: a barrel to the west and a flat one by the gate. */
function trellis(b: ModelBuilder) {
  const [w, s, e, n]: Place[] = [
    [-17.1, -3.6],
    [-12.8, -0.9],
    [-11.6, -2.9],
    [-15.9, -5.6],
  ];

  b.use(WHITE);
  b.sides = 4;

  const over = (t: number, k: number): Vec => {
    const [x, z] = lerp(lerp(w, s, t), lerp(n, e, t), k);

    return [x, 7.75 + 0.42 * (1 - (2 * k - 1) ** 2), z];
  };

  const [along, across] = [5, 4];

  for (let i = 0; i <= along; i++)
    for (let k = 0; k < across; k++)
      b.cylinder(
        over(i / along, k / across),
        over(i / along, (k + 1) / across),
        0.05
      );

  for (let k = 0; k <= across; k++)
    b.cylinder(over(0, k / across), over(1, k / across), 0.05);

  for (const [t, k] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0.5, 0],
    [0.5, 1],
  ]) {
    const [x, y, z] = over(t, k);
    b.box([x - 0.13, -5, z - 0.13], [x + 0.13, y, z + 0.13]);
  }

  // Its west end is a solid white wall.
  const [east, west] = [0.02, 0].map((t) =>
    [0, 0.25, 0.5, 0.75, 1].map((k) => over(t, k))
  );

  b.loft(
    [west, east].map((arch): Vec[] => [
      [arch[0][0], -5, arch[0][2]],
      ...arch,
      [arch[4][0], -5, arch[4][2]],
    ])
  );

  // The flat one is over the path along the wall.
  const [p, q, r, t]: Place[] = [
    [-9.8, -15.35],
    [-8.6, -14.6],
    [-10.6, -11.35],
    [-11.8, -12.1],
  ];

  for (let i = 0; i <= 6; i++)
    b.cylinder(up(lerp(p, t, i / 6), 6.5), up(lerp(q, r, i / 6), 6.5), 0.06);
  b.cylinder(up(p, 6.42), up(t, 6.42), 0.09);
  b.sides = 8;

  for (const [x, z] of [p, lerp(p, t, 0.5), t])
    b.box([x - 0.13, -5, z - 0.13], [x + 0.13, 6.45, z + 0.13]);
}

/** The round terrace, the cabin beside it, and the curved wall to the house. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const window: readonly Hole[] = [[0.1, 1.06, 2.2, 4.1]];
  mass(
    b,
    glass,
    [
      [-2, 1.2],
      [-2.7, 2.2],
      [-2.8, 3.6],
      [-2.45, 4.6],
      [-1.7, 5.4],
      [-0.4, 5.8],
      [0.75, 5.5],
      [1.65, 4.9],
      [3.95, 4],
      [3.85, 0.05],
      [0.4, -2.4],
    ],
    {
      foot: -8,
      top: 5.1,
      lip: 0.4,
      holes: {
        1: window,
        2: window,
        3: window,
        4: [[0.1, 1.25, 2.2, 4.1, 2]],
        5: [[0.1, 1.08, 2.2, 4.1]],
        7: [[0.8, 1.6, 1.9, 4.1]],
        9: [
          [0.5, 2.9, 2.75, 3.93, 1, 1.18],
          [0.25, 3.2, -0.6, 2.27, 4],
        ],
      },
    }
  );

  for (const [x, z] of [
    [1.75, 2.6],
    [0.95, 3.75],
  ]) {
    b.use(LIP);
    b.sides = 14;
    b.cylinder([x, 4.6, z], [x, 4.95, z], 0.5);
    b.use(0x505050, 0x505050);
    b.cylinder([x, 4.9, z], [x, 4.97, z], 0.4);
    b.sides = 8;
  }

  // A round-topped cabin.
  const cabin: [Place, Place, Place, Place] = [
    [7.8, 3.25],
    [7.6, 0.25],
    [3.75, 0.55],
    [3.95, 3.6],
  ];

  mass(b, glass, [cabin[3], cabin[0], cabin[1], cabin[2]], {
    foot: -8,
    top: 3.65,
    lip: 0,
    holes: {
      0: [[0.35, 0.95, 1.7, 2.45]],
      1: [[1.1, 1.65, 1.7, 3.2]],
    },
  });
  barrel(
    b,
    cabin,
    [
      [0, 3.65],
      [0.15, 3.95],
      [0.35, 4.22],
      [0.65, 4.22],
      [0.85, 3.95],
      [1, 3.65],
    ],
    { paint: TOP, line: LIP }
  );
  pane(b, [
    [4.3, 3.82, 3.2],
    [6.4, 3.82, 3.05],
    [6.35, 4.02, 2.72],
    [4.25, 4.02, 2.85],
  ]);

  // The way through is on top of a wall that bends round the garden.
  const [inner, outer]: Place[][] = [
    [
      [1.9, 4.2],
      [3.9, 3.7],
      [7.7, 3.4],
      [9.7, 3],
      [10.5, 2.35],
      [11.1, 1.4],
    ],
    [
      [0.6, 5.25],
      [5.8, 5.1],
      [8.4, 4.95],
      [10.2, 4.7],
      [11.7, 3.85],
      [12.5, 2.6],
    ],
  ];

  for (let i = 1; i < inner.length; i++) {
    const [p, q, r, s] = [inner[i - 1], outer[i - 1], outer[i], inner[i]];
    wall(
      b,
      glass,
      q,
      r,
      [-8, 1.4],
      i === 1
        ? [
            [1.2, 2.2, -1.5, 0.7, 2],
            [2.8, 3.8, -1.5, 0.7, 2],
          ]
        : i === 2
          ? [[0.6, 1.9, -1.5, 0.7, 2]]
          : []
    );
    wall(b, glass, s, p, [-8, 1.4]);
    b.use(LIP);
    flat(b, [p, q, r, s], 1.4);
  }

  // A curved garden wall in the forecourt.
  b.use(WHITE);

  const line: Place[] = [
    [7.4, -6],
    [6.2, -5.2],
    [5.75, -4.4],
    [5.85, -2],
    [6.05, -0.2],
  ];

  b.loft(
    line.map(([x, z], i): Vec[] => {
      const wide = i < 2 ? 0.16 : 0.22;

      return [
        [x, -5, z],
        [x + wide, -5, z + (i < 2 ? 0.16 : 0)],
        [x + wide, -2.3, z + (i < 2 ? 0.16 : 0)],
        [x, -2.3, z],
      ];
    })
  );
}

export const athfieldHouse: Civic = {
  id: "athfield-house",
  name: "Athfield House",
  osm: 1153613489,
  site: [1750793, 5431554.8, 91.6],
  joined: true,
  gone: [
    {
      outline: [
        [-18.3, -2.8],
        [-9.8, -16],
        [-3.4, -15.2],
        [4.2, -11],
        [13.3, -16.1],
        [19.9, -16],
        [22, -17.4],
        [26.4, -16.6],
        [25.9, -14.3],
        [31.6, -13.3],
        [32.4, -11],
        [36.6, -10.8],
        [40.1, -10.5],
        [46.8, -9.6],
        [49.7, -6.4],
        [51.2, -6.7],
        [53.2, -0.3],
        [51.4, 2.8],
        [49.9, 12.2],
        [43.3, 11.6],
        [43.3, 13.4],
        [34.4, 15.2],
        [23, 14.4],
        [5, 16],
        [-4, 10],
        [-9.4, 3.4],
        [-13.4, 0.6],
      ],
      high: 14,
    },
    {
      // The flat ground the survey put under it all, far out over the slope.
      outline: [
        [-31, -20],
        [24, -20],
        [24, 40],
        [-31, 40],
      ],
      high: -3,
    },
    {
      // And its edge, a sheer wall along the slope that isn't there.
      outline: [
        [-32, 14],
        [-28.4, 14],
        [-28.4, 16.3],
        [25, 10.2],
        [25, 14.2],
        [-31, 20],
      ],
      high: -1.5,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    house(b, glass);
    lookout(b);
    lower(b, glass);
    cabins(b, glass);
    pool(b, glass);
    tower(b, glass);
    range(b, glass);
    flatOfEightySix(b, glass);
    link(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

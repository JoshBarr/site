import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { WATERFRONT_ORIGIN } from "../../../../src/components/scene/port/wharfPlan";
import { byFoxglove } from "../waterfront/foxglove";
import { Elevation, type Opening, type Span } from "./elevation";
import { fill } from "./glass";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import { steelFunnel } from "./steelFunnel";
import type { Civic } from "./types";

// Foxglove, at 33 Queens Wharf: a marine warehouse of the late 1800s from
// Greta Point, later the tavern there, which came round the harbour by barge
// in pieces. Four gabled sheds side by side in painted weatherboard, upstairs
// over open undercrofts, with decks on three sides and a deep verandah along
// the harbour.
//
// This is all of it, in place of the council's block, which was solid to the
// ground and had no decks. The walls, the roofs, the decks' heights and nearly
// every window are measured off the council's textured model (WCC and AAM,
// 2022). The cupolas, what's on the roofs, the lamps on poles and the planks
// are off the aerial photo of 2025. The harbour side, its screens, the corner
// with the steel funnel and the cupolas' domes are from the venue's own photo,
// and the back from a photo on Wikimedia Commons (Lobster loos, 2015).
//
// The rooms are made up. So are what's in the walls at the back of the
// undercrofts, the doors under the lean-to by the car park, the low roof on
// the terrace and the furniture. No tenant's sign is drawn.

const BOARDS = 0x9a9a9a;
const LAP = 0x7a7a7a;
const TRIM = 0xa2a2a2;
const WHITE = 0xd2d2d2;
const ROOF = 0x6a6a6a;
const RIB = 0x767676;
const IRON = 0x444444;
const TIMBER = 0x7c7c7c;
const PLANK = 0x868686;
const SEAM = 0x5e5e5e;
const STAINED = 0x646464;
const STEEL = 0x484848;
const CONCRETE = 0x8c8c8c;
const SOFFIT = 0xa4a4a4;

const SITE = [1748957.2, 5428227.3, 2.2] as const;

/** The upper floor and its decks, and the underside of what's over the ground. */
const DECK = 4;
const UNDER = 3.25;
const LOW = -0.4;

/** The heads of the windows upstairs, and the sills of most. */
const HEAD = 6.25;
const SILL = 4.6;

const PANE: Look = { tone: 0.04, day: 0.5, night: 0.12, mesh: 0 };
const SCREEN: Look = { tone: 0.1, day: 0.2, night: 0.08, mesh: 0 };

/** On its own axes: see ../waterfront/foxglove.ts. */
const at = (u: number, v: number): Place => {
  const [e, n] = byFoxglove(u, v);

  return [
    e + WATERFRONT_ORIGIN[0] - SITE[0],
    SITE[1] - WATERFRONT_ORIGIN[1] - n,
  ];
};

const spot = (u: number, v: number, y: number): Vec => {
  const [x, z] = at(u, v);

  return [x, y, z];
};

/** A wall from its left end to its right, as it's seen from outside. */
const side = (b: ModelBuilder, from: Place, to: Place) =>
  new Elevation(b, at(...from), at(...to));

/** A square-cornered block on the building's own axes. */
function block(
  b: ModelBuilder,
  [l, r]: Span,
  [s, n]: Span,
  [low, high]: Span,
  caps = true
) {
  const ring = (y: number) => [
    spot(l, s, y),
    spot(r, s, y),
    spot(r, n, y),
    spot(l, n, y),
  ];

  b.loft([ring(low), ring(high)], { caps });
}

/** A level sheet, seen from above or from below. */
function sheet(
  b: ModelBuilder,
  [l, r]: Span,
  [s, n]: Span,
  y: number,
  up = true
) {
  b.quad(
    spot((l + r) / 2, (s + n) / 2, y + (up ? -9 : 9)),
    spot(l, s, y),
    spot(r, s, y),
    spot(r, n, y),
    spot(l, n, y)
  );
}

/** A block in the open, which has a face behind too. */
function free(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  out: number,
  back: number
) {
  wall.block([l, r], [low, high], out, back);
  wall.face(
    [
      [l, low, back],
      [r, low, back],
      [r, high, back],
      [l, high, back],
    ],
    [0, 0, -1]
  );
}

/** The shadows under the laps of a wall's boards, but for its openings. */
function laps(
  wall: Elevation,
  ends: (y: number) => Span,
  [low, high]: Span,
  holes: readonly Opening[] = []
) {
  wall.b.use(LAP);

  for (
    let y = Math.ceil(low / 0.24) * 0.24 + 0.02;
    y < high - 0.05;
    y += 0.24
  ) {
    const [l, r] = ends(y);

    const cuts = holes
      .flatMap((hole): Span[] =>
        hole.y[0] - 0.12 < y && hole.y[1] + 0.12 > y
          ? [[hole.u[0] - 0.1, hole.u[1] + 0.1]]
          : []
      )
      .toSorted((p, q) => p[0] - q[0]);

    let from = l;

    for (const [start, end] of [...cuts, [r, r] satisfies Span]) {
      if (start > from + 0.02)
        wall.face(
          [
            [from, y, 0.005],
            [start, y, 0.005],
            [start, y + 0.028, 0.005],
            [from, y + 0.028, 0.005],
          ],
          [0, 0, 1]
        );

      from = Math.max(from, end);
    }
  }
}

/** A weatherboarded wall, with its openings cut in it. */
function boarded(
  wall: Elevation,
  heights: Span,
  holes: Opening[] = [],
  [l, r]: Span = [0, wall.length]
) {
  wall.b.use(BOARDS);
  wall.skin([l, r], heights, 0, holes, -0.14);
  laps(wall, () => [l, r], heights, holes);
}

/** White bars that split a window into `across` by `up`. */
function bars(
  wall: Elevation,
  { u: [l, r], y: [low, high] }: Opening,
  across: number,
  up: number,
  wide = 0.035
) {
  const line = ([a, c]: Span, [s, t]: Span) =>
    wall.face(
      [
        [a, s, -0.045],
        [c, s, -0.045],
        [c, t, -0.045],
        [a, t, -0.045],
      ],
      [0, 0, 1]
    );

  wall.b.use(WHITE);

  for (let i = 0; i <= across; i++) {
    const half = i % across ? wide / 2 : wide;

    const u = Math.min(
      Math.max(l + ((r - l) * i) / across, l + half),
      r - half
    );

    line([u - half, u + half], [low, high]);
  }

  for (let i = 0; i <= up; i++) {
    const half = i % up ? wide / 2 : wide;

    const y = Math.min(
      Math.max(low + ((high - low) * i) / up, low + half),
      high - half
    );

    line([l, r], [y - half, y + half]);
  }
}

type Kind = "sash" | "casements" | "doors";

/** Each kind's panes, across and up. */
const LIGHTS: Record<Kind, (wide: number) => Span> = {
  sash: () => [3, 4],
  casements: (wide) => [Math.max(2, Math.round(wide / 0.75)), 1],
  doors: (wide) => [Math.max(2, Math.round(wide / 0.85)), 1],
};

/** A window's glass, its bars, and the white boards round it. */
function window(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  kind: Kind,
  seed: number
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;

  wall.glaze(glass, hole, {
    v: -0.06,
    across: 1,
    lit: 0.75,
    glow: 0xa0,
    seed,
  });
  bars(wall, hole, ...LIGHTS[kind](r - l), kind === "sash" ? 0.035 : 0.07);
  b.use(WHITE);
  wall.surround(hole, 0.1, 0.045);
  wall.block([l - 0.14, r + 0.14], [high + 0.1, high + 0.15], 0.08);

  if (kind !== "doors")
    wall.block([l - 0.14, r + 0.14], [low - 0.14, low], 0.09);
}

/** A wall upstairs, with the windows that are in it. */
function upstairs(
  wall: Elevation,
  glass: PaneBuilder,
  foot: number,
  top: number,
  list: readonly (readonly [Span, Kind])[],
  seed: number
) {
  const holes = list.map(([u, kind]): Opening => ({
    u,
    y: [kind === "doors" ? DECK + 0.06 : SILL, HEAD],
  }));

  boarded(wall, [foot, top], holes);
  holes.forEach((hole, i) =>
    window(wall, glass, hole, list[i][1], seed * 17 + i * 5)
  );
}

interface Shed {
  /** Its walls' two sides, and its two ends. */
  u: Span;
  v: Span;
  ridge: number;
  top: number;
  eaves: number;
  /** How far its roof goes over each side: none where it meets the next. */
  over: Span;
}

/** From the harbour's side to the back. */
const SHEDS: readonly Shed[] = [
  {
    u: [5.95, 14.3],
    v: [-13.7, 16.6],
    ridge: 10.12,
    top: 8.24,
    eaves: 6.95,
    over: [0, 0.5],
  },
  {
    u: [-2.1, 5.95],
    v: [-10, 16.6],
    ridge: 2.02,
    top: 8.54,
    eaves: 6.95,
    over: [0, 0],
  },
  {
    u: [-9.7, -2.1],
    v: [-10, 16.6],
    ridge: -5.95,
    top: 8.26,
    eaves: 6.8,
    over: [0, 0],
  },
  {
    u: [-18.2, -9.7],
    v: [-14.05, 16.6],
    ridge: -14.05,
    top: 8.45,
    eaves: 6.98,
    over: [0.45, 0],
  },
];

/** The roof's height over a place, on top of its iron. */
function roofOver(u: number) {
  const {
    ridge,
    top,
    eaves,
    u: ends,
  } = SHEDS.find((shed) => u >= shed.u[0] && u <= shed.u[1]) ?? SHEDS[0];

  const edge = u < ridge ? ends[0] : ends[1];

  return top - ((top - eaves) * (u - ridge)) / (edge - ridge) + 0.1;
}

/** Two slopes of dark iron with their ridge, and a board along each end. */
function roof(b: ModelBuilder, { u, v, ridge, top, eaves, over }: Shed) {
  const [s, n] = [v[0] - 0.42, v[1] + 0.42];
  const inside = spot(ridge, (s + n) / 2, eaves - 4);

  for (const [edge, out] of [
    [u[0], -over[0]],
    [u[1], over[1]],
  ]) {
    const pitch = (top - eaves) / (ridge - edge);
    const low = eaves + pitch * out;
    const foot = edge + out;

    b.use(ROOF);
    b.slab(
      [
        spot(foot, s, low),
        spot(foot, n, low),
        spot(ridge, n, top),
        spot(ridge, s, top),
      ],
      [0, 0.1, 0]
    );
    b.use(RIB);

    const steps = Math.round((n - s) / 0.7);

    for (let i = 1; i < steps; i++) {
      const at = s + ((n - s) * i) / steps;

      b.quad(
        inside,
        spot(foot, at - 0.025, low + 0.115),
        spot(foot, at + 0.025, low + 0.115),
        spot(ridge, at + 0.025, top + 0.115),
        spot(ridge, at - 0.025, top + 0.115)
      );
    }

    // The bargeboards, and a gutter where the roof has an edge of its own.
    for (const [end, way] of [
      [s, -1],
      [n, 1],
    ]) {
      b.use(TRIM);

      const [x, , z] = spot(0, way * 0.05, 0);
      const [x0, , z0] = spot(0, 0, 0);

      b.slab(
        [
          spot(foot, end, low - 0.16),
          spot(ridge, end, top - 0.16),
          spot(ridge, end, top + 0.1),
          spot(foot, end, low + 0.1),
        ],
        [x - x0, 0, z - z0]
      );
    }

    if (out) {
      const beyond = foot + Math.sign(out) * 0.12;
      b.use(IRON);
      block(
        b,
        [Math.min(foot, beyond), Math.max(foot, beyond)],
        [s, n],
        [low - 0.08, low + 0.07]
      );
    }
  }

  b.use(RIB);
  b.cylinder(spot(ridge, s, top + 0.1), spot(ridge, n, top + 0.1), 0.09);
}

/** The end of a shed over its walls' tops: boards up to the ridge, and a vent. */
function gable(
  wall: Elevation,
  { top, eaves }: Shed,
  ridge: number,
  vent: boolean
) {
  const { b, length } = wall;

  b.use(BOARDS);
  wall.face(
    [
      [0, eaves, 0],
      [length, eaves, 0],
      [ridge, top, 0],
    ],
    [0, 0, 1]
  );

  const hole: Opening = {
    u: [ridge - 0.25, ridge + 0.25],
    y: [6.85, 7.5],
  };

  laps(
    wall,
    (y) => {
      const t = Math.max(y - eaves, 0) / (top - eaves);

      return [ridge * t, length + (ridge - length) * t];
    },
    [eaves, top - 0.15],
    vent ? [hole] : []
  );

  if (vent) {
    b.use(WHITE);
    wall.block([hole.u[0] - 0.07, hole.u[1] + 0.07], [6.78, 7.57], 0.05);
    b.use(SEAM);

    for (let y = 6.9; y < 7.45; y += 0.14)
      wall.face(
        [
          [hole.u[0], y, 0.055],
          [hole.u[1], y, 0.055],
          [hole.u[1], y + 0.05, 0.055],
          [hole.u[0], y + 0.05, 0.055],
        ],
        [0, 0, 1]
      );
  }

  // A spotlight on a short arm.
  b.use(IRON);
  wall.block([ridge - 0.12, ridge + 0.12], [top - 0.62, top - 0.44], 0.55, 0.2);
}

function sheds(b: ModelBuilder, glass: PaneBuilder) {
  for (const shed of SHEDS) roof(b, shed);

  const [harbour, second, third, back] = SHEDS;

  // The south ends, and the two sides that the terrace is between.
  const south = (shed: Shed) =>
    side(b, [shed.u[0], shed.v[0]], [shed.u[1], shed.v[0]]);

  const north = (shed: Shed) =>
    side(b, [shed.u[1], shed.v[1]], [shed.u[0], shed.v[1]]);

  const ends = [
    [
      south(harbour),
      harbour,
      DECK,
      [
        [[1.45, 3.95], "doors"],
        [[4.7, 5.85], "sash"],
        [[6.65, 7.8], "sash"],
      ],
      true,
    ],
    [
      south(second),
      second,
      DECK,
      [
        [[1.6, 2.75], "sash"],
        [[5.1, 7.1], "doors"],
      ],
      false,
    ],
    [south(third), third, DECK, [[[0.5, 1.65], "sash"]], false],
    [
      south(back),
      back,
      UNDER,
      [
        [[0.75, 1.9], "sash"],
        [[2.65, 3.8], "sash"],
        [[5.65, 6.8], "sash"],
      ],
      true,
    ],
    [
      north(harbour),
      harbour,
      UNDER - 0.15,
      [
        [[0.75, 1.9], "sash"],
        [[2.65, 3.8], "sash"],
        [[4.9, 6.05], "sash"],
      ],
      true,
    ],
    [
      north(second),
      second,
      DECK,
      [
        [[1.4, 2.55], "sash"],
        [[4.7, 7.3], "doors"],
      ],
      false,
    ],
    [
      north(third),
      third,
      DECK,
      [
        [[1.5, 2.65], "sash"],
        [[4.7, 7.2], "doors"],
      ],
      false,
    ],
    [
      north(back),
      back,
      LOW,
      [
        [[1, 2.15], "sash"],
        [[2.9, 4.05], "sash"],
        [[4.95, 6.1], "sash"],
        [[6.85, 8], "sash"],
      ],
      true,
    ],
  ] satisfies [Elevation, Shed, number, (readonly [Span, Kind])[], boolean][];

  ends.forEach(([wall, shed, foot, list, vent], i) => {
    const facing = i < 4;

    // The back shed's passage comes out at its north end.
    if (i === 7) {
      upstairs(wall, glass, UNDER, shed.eaves, list, i + 1);
      const slot: Opening = { u: [5.4, 5.85], y: [1, 2.95] };
      boarded(wall, [LOW, UNDER], [slot], [0, wall.length - 1.85]);
      wall.glaze(glass, slot, { v: -0.06, across: 1, lit: 1 });
      b.use(BOARDS);
      wall.block(
        [wall.length - 0.16, wall.length],
        [LOW, UNDER],
        0,
        -0.16,
        "upright"
      );
    } else upstairs(wall, glass, foot, shed.eaves, list, i + 1);

    gable(
      wall,
      shed,
      facing ? shed.ridge - shed.u[0] : shed.u[1] - shed.ridge,
      vent
    );

    // Slatted hoods over the doors onto the north deck.
    if (i === 5 || i === 6) {
      b.use(WHITE);

      for (let k = 0; k < 4; k++)
        wall.block(
          [list[1][0][0] - 0.1, list[1][0][1] + 0.1],
          [HEAD + 0.24 + k * 0.1, HEAD + 0.3 + k * 0.1],
          0.62 - k * 0.12,
          0.5 - k * 0.12
        );
    }
  });

  upstairs(
    side(b, [14.3, -13.7], [14.3, 16.6]),
    glass,
    DECK,
    harbour.eaves,
    [
      [[0.6, 1.75], "sash"],
      [[2.45, 3.6], "sash"],
      [[4.4, 5.55], "sash"],
      [[6.3, 7.45], "sash"],
      [[8.1, 12], "doors"],
      [[12.9, 14.4], "doors"],
      [[15.1, 19], "doors"],
      [[19.5, 21], "casements"],
      [[21.5, 22.9], "casements"],
      [[23.5, 26.5], "casements"],
      [[27.2, 28.35], "sash"],
      [[29, 30.1], "sash"],
    ],
    11
  );
  upstairs(
    side(b, [5.95, -10], [5.95, -13.7]),
    glass,
    DECK,
    harbour.eaves,
    [[[1, 2.9], "casements"]],
    12
  );
  boarded(side(b, [-9.7, -14.05], [-9.7, -10]), [DECK, back.eaves]);

  // The back wall, which comes down to the ground in the middle.
  const west = side(b, [-18.2, 16.6], [-18.2, -14.05]);

  upstairs(
    west,
    glass,
    UNDER,
    back.eaves,
    [
      [[0.45, 3.2], "casements"],
      [[4.2, 6.95], "casements"],
      [[7.9, 9.05], "sash"],
      [[9.7, 10.85], "sash"],
      [[11.75, 12.9], "sash"],
      [[13.5, 14.65], "sash"],
      [[19.35, 20.5], "sash"],
      [[21.15, 22.3], "sash"],
      [[23, 25.9], "casements"],
      [[26.85, 29.75], "casements"],
    ],
    13
  );

  const low = [
    { u: [19.35, 20.5], y: [0.95, 2.6] },
    { u: [21.15, 22.3], y: [0.95, 2.6] },
  ] satisfies Opening[];

  boarded(west, [LOW, UNDER], low, [15.3, 22.95]);
  low.forEach((hole, i) => window(west, glass, hole, "sash", 300 + i));

  // Corner boards, and the pipes off the gutters.
  b.use(TRIM);

  for (const [wall, u, foot] of [
    [west, 0, UNDER],
    [west, west.length - 0.14, UNDER],
    [ends[3][0], 0, UNDER],
    [ends[3][0], 8.36, UNDER],
    [ends[0][0], 8.21, DECK],
    [ends[7][0], 8.36, UNDER],
    [ends[4][0], 0, UNDER],
  ] as const)
    wall.block([u, u + 0.14], [foot, 6.95], 0.03, 0, "upright");

  b.use(STEEL);
  b.sides = 6;

  for (const u of [15.1, 23.15])
    b.cylinder(west.at([u, LOW, 0.1]), west.at([u, 6.9, 0.1]), 0.055);

  // The valleys, with a hopper at each end for the rain.
  for (const [u, s] of [
    [5.95, -10],
    [-2.1, -10],
    [-9.7, -10],
  ]) {
    b.use(IRON);
    block(b, [u - 0.16, u + 0.16], [s - 0.4, 17], [6.62, 7.02]);

    for (const [v, way] of [
      [s, -1],
      [16.6, 1],
    ]) {
      const [near, far] = [v + way * 0.02, v + way * 0.42];

      b.loft([
        [
          spot(u - 0.12, near, 6.2),
          spot(u + 0.12, near, 6.2),
          spot(u + 0.12, v + way * 0.2, 6.2),
          spot(u - 0.12, v + way * 0.2, 6.2),
        ],
        [
          spot(u - 0.34, near, 6.55),
          spot(u + 0.34, near, 6.55),
          spot(u + 0.34, far, 6.55),
          spot(u - 0.34, far, 6.55),
        ],
        [
          spot(u - 0.34, near, 6.8),
          spot(u + 0.34, near, 6.8),
          spot(u + 0.34, far, 6.8),
          spot(u - 0.34, far, 6.8),
        ],
      ]);
      b.cylinder(
        spot(u, v + way * 0.12, DECK),
        spot(u, v + way * 0.12, 6.25),
        0.055
      );
    }
  }

  b.sides = 8;
}

/** A louvred box astride a ridge, with a dark dome and a weathered cross on it. */
function cupola(b: ModelBuilder, u: number, v: number) {
  const top = roofOver(u);
  const [foot, head] = [top - 0.45, top + 0.95];

  b.use(WHITE);
  block(b, [u - 0.62, u + 0.62], [v - 0.62, v + 0.62], [foot, head]);
  b.use(LAP);

  for (const [from, to] of [
    [
      [-1, -1],
      [1, -1],
    ],
    [
      [1, -1],
      [1, 1],
    ],
    [
      [1, 1],
      [-1, 1],
    ],
    [
      [-1, 1],
      [-1, -1],
    ],
  ]) {
    const wall = side(
      b,
      [u + from[0] * 0.62, v + from[1] * 0.62],
      [u + to[0] * 0.62, v + to[1] * 0.62]
    );

    for (let y = foot + 0.1; y < head - 0.08; y += 0.12)
      wall.face(
        [
          [0.1, y, 0.01],
          [1.14, y, 0.01],
          [1.14, y + 0.055, 0.01],
          [0.1, y + 0.055, 0.01],
        ],
        [0, 0, 1]
      );
  }

  // Square below, drawn in to a point in a curve.
  b.use(0x404040);
  b.loft(
    [
      [0.72, 0],
      [0.69, 0.28],
      [0.58, 0.58],
      [0.38, 0.84],
      [0.12, 1],
    ].map(([half, up]) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, c]) => spot(u + a * half, v + c * half, head + up))
    )
  );

  b.sides = 4;
  b.cylinder(spot(u, v, head + 0.98), spot(u, v, head + 1.65), 0.022);
  b.cylinder(
    spot(u - 0.2, v, head + 1.42),
    spot(u + 0.2, v, head + 1.42),
    0.022
  );
  b.cylinder(
    spot(u, v - 0.2, head + 1.42),
    spot(u, v + 0.2, head + 1.42),
    0.022
  );
  b.sides = 8;
}

/** What's on the roofs: [u, v, its size, how high it stands]. */
const VENTS = [
  [-12.6, 9.9, 0.8, 0.5],
  [-12.6, 8.4, 0.8, 0.5],
  [-7.5, 9.9, 0.7, 0.5],
  [-7.5, 8.4, 0.7, 0.5],
  [-7.6, -1.7, 0.7, 0.45],
  [-2.65, 1, 0.9, 0.7],
  [-2.65, -0.4, 1.1, 0.8],
  [-2.65, -1.7, 1.1, 0.8],
  [-0.45, 8.3, 0.8, 0.5],
  [-0.3, 2.4, 0.6, 0.4],
  [3.8, 2.4, 0.6, 0.4],
  [-0.35, -3.2, 1.15, 0.6],
  [1.5, -3.7, 0.9, 0.45],
  [-0.35, -4.7, 0.8, 0.5],
  [-0.3, -7.8, 0.65, 0.4],
  [-0.3, -8.8, 0.65, 0.4],
  [7.8, -4.4, 1.15, 0.6],
] as const;

function plant(b: ModelBuilder) {
  for (const [u, v] of [
    [-5.95, 10.7],
    [-5.95, -0.65],
    [10.12, 7.45],
    [10.12, -8.65],
  ])
    cupola(b, u, v);

  for (const [u, v, wide, tall] of VENTS) {
    const y = roofOver(u);
    const half = wide / 2;
    b.use(0x9a9a9a);
    block(
      b,
      [u - half * 0.7, u + half * 0.7],
      [v - half * 0.7, v + half * 0.7],
      [y - 0.3, y + tall * 0.6]
    );
    b.use(WHITE);
    block(
      b,
      [u - half, u + half],
      [v - half, v + half],
      [y + tall * 0.6, y + tall]
    );
  }
}

/** A rail of upright bars round the edge of a deck. */
function railing(b: ModelBuilder, line: readonly Place[], foot = DECK) {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const near = side(b, p, q);
    const { length } = near;

    b.use(STEEL);

    for (const wall of [near, side(b, q, p)])
      wall.row([0.05, length - 0.05], [foot - 0.05, foot + 1], 0, 0.15, 0.024);

    free(near, [0, length], [foot + 1, foot + 1.055], 0.03, -0.03);
    free(near, [0, length], [foot + 0.06, foot + 0.09], 0.02, -0.02);

    const posts = Math.max(1, Math.round(length / 1.88));

    for (let k = 0; k <= posts; k++) {
      const u = ((length - 0.06) * k) / posts;
      free(near, [u, u + 0.06], [foot - 0.4, foot + 1.02], 0.045, -0.02);
    }
  }
}

/** Boards to walk on, with the gaps that show, and their edge. */
function decking(
  b: ModelBuilder,
  u: Span,
  v: Span,
  top: number,
  thick: number
) {
  b.use(TIMBER);
  block(b, u, v, [top - thick, top]);
  b.use(SEAM);

  for (let at = u[0] + 0.45; at < u[1] - 0.1; at += 0.45)
    b.quad(
      spot(at, (v[0] + v[1]) / 2, top - 5),
      spot(at - 0.014, v[0], top + 0.006),
      spot(at + 0.014, v[0], top + 0.006),
      spot(at + 0.014, v[1], top + 0.006),
      spot(at - 0.014, v[1], top + 0.006)
    );
}

/** Under a deck's edge: two planks, a gutter, and a painted beam. */
function edge(b: ModelBuilder, from: Place, to: Place) {
  const wall = side(b, from, to);

  for (const [[low, high], out, paint] of [
    [[3.84, 4], 0.05, PLANK],
    [[3.63, 3.81], 0.04, PLANK],
    [[3.52, 3.62], 0.14, IRON],
    [[UNDER - 0.05, 3.52], 0.02, TRIM],
  ] satisfies [Span, number, number][]) {
    b.use(paint);
    free(wall, [0, wall.length], [low, high], out, -0.15);
  }
}

/** A round lamp on a pole at the rail. */
function lamp(b: ModelBuilder, u: number, v: number) {
  b.use(STEEL);
  b.sides = 6;
  b.cylinder(spot(u, v, DECK), spot(u, v, DECK + 2.5), 0.035);
  b.use(0xb4b4b4, 0xffffff);
  b.loft(
    [
      [0.08, 0],
      [0.19, 0.12],
      [0.19, 0.26],
      [0.08, 0.38],
    ].map(([radius, up]) =>
      Array.from({ length: 6 }, (_, i) => {
        const turn = (i / 6) * Math.PI * 2;

        return spot(
          u + Math.cos(turn) * radius,
          v + Math.sin(turn) * radius,
          DECK + 2.48 + up
        );
      })
    )
  );
  b.sides = 8;
}

/** A table with a bench each side of it, which run along the sheds. */
function table(b: ModelBuilder, u: number, v: number, foot: number) {
  b.use(STAINED);
  block(b, [u - 0.36, u + 0.36], [v - 0.8, v + 0.8], [foot + 0.7, foot + 0.76]);

  for (const off of [-0.68, 0.68])
    block(
      b,
      [u + off - 0.14, u + off + 0.14],
      [v - 0.8, v + 0.8],
      [foot + 0.4, foot + 0.45]
    );

  b.use(STEEL);

  for (const end of [-0.6, 0.55])
    block(
      b,
      [u - 0.7, u + 0.7],
      [v + end, v + end + 0.05],
      [foot, foot + 0.06]
    );

  block(b, [u - 0.05, u + 0.05], [v - 0.6, v + 0.6], [foot, foot + 0.7]);
}

function decks(b: ModelBuilder) {
  decking(b, [14.3, 18.2], [-17.1, 16.6], DECK, 0.2);
  decking(b, [5.95, 14.3], [-17.1, -13.7], DECK, 0.2);
  decking(b, [-14.4, 6.48], [16.6, 19.8], DECK, 0.2);
  decking(b, [-9.7, 5.95], [-13.75, -10], DECK, 0.3);

  edge(b, [18.2, -17.1], [18.2, 16.6]);
  edge(b, [5.95, -17.1], [18.2, -17.1]);
  edge(b, [18.2, 16.6], [14.3, 16.6]);
  edge(b, [6.48, 19.8], [-14.4, 19.8]);
  edge(b, [-14.4, 19.8], [-14.4, 16.6]);
  edge(b, [5.95, -13.7], [5.95, -17.1]);
  edge(b, [6.48, 16.6], [6.48, 19.8]);

  railing(b, [
    [5.98, -13.7],
    [5.98, -17.05],
    [18.15, -17.05],
    [18.15, 16.55],
    [14.35, 16.55],
  ]);
  railing(b, [
    [6.43, 16.65],
    [6.43, 19.75],
    [-14.35, 19.75],
    [-14.35, 16.65],
  ]);

  // The terrace has boxes of timber along its edge, with a rail on them.
  railing(b, [
    [-9.6, -13.7],
    [5.9, -13.7],
  ]);

  for (const u of [-8.6, -1.2, 1.2, 3.6]) {
    b.use(STAINED);
    block(b, [u, u + 2.1], [-13.6, -13], [DECK, DECK + 0.62]);
    b.use(SEAM);
    sheet(b, [u + 0.06, u + 2.04], [-13.54, -13.06], DECK + 0.625);
  }

  // The low roof over the head of the stairs, and a flue with its hood.
  b.use(BOARDS);
  block(b, [-5.5, -2.4], [-13.2, -10], [DECK, DECK + 0.85]);
  b.use(ROOF);
  b.slab(
    [
      spot(-5.65, -13.35, DECK + 0.85),
      spot(-2.25, -13.35, DECK + 0.85),
      spot(-2.25, -10, DECK + 1.25),
      spot(-5.65, -10, DECK + 1.25),
    ],
    [0, 0.07, 0]
  );
  b.use(IRON);
  b.loft([
    [
      spot(-7.9, -12.7, DECK + 0.75),
      spot(-6.7, -12.7, DECK + 0.75),
      spot(-6.7, -11.5, DECK + 0.75),
      spot(-7.9, -11.5, DECK + 0.75),
    ],
    [
      spot(-7.45, -12.25, DECK + 1.05),
      spot(-7.15, -12.25, DECK + 1.05),
      spot(-7.15, -11.95, DECK + 1.05),
      spot(-7.45, -11.95, DECK + 1.05),
    ],
  ]);
  b.cylinder(spot(-7.3, -12.1, DECK + 1), spot(-7.3, -12.1, DECK + 2.7), 0.13);

  for (const [u, v] of [
    [18.15, 12.4],
    [18.15, 4.7],
    [18.15, -0.5],
    [18.15, -5.4],
    [18.15, -12.7],
    [16.8, 16.55],
    [9, -17.05],
    [12.9, -17.05],
    [17.2, -17.05],
    [0.4, -13.7],
    [4, -13.7],
    [-13, 19.75],
    [-5.8, 19.75],
    [-2.3, 19.75],
    [5, 19.75],
  ])
    lamp(b, u, v);

  for (const u of [-12.5, -9, -5.4, -1.5, 2.1, 5.2]) table(b, u, 18.6, DECK);

  for (const v of [14.2, 8.7, 4.4, -2.6, -7.8, -11.9]) table(b, 16.7, v, DECK);

  table(b, 9.2, -15.6, DECK);
  table(b, 12.4, -15.6, DECK);
}

/** Glass from floor to head in dark frames, with a made-up room behind. */
function glassFront(
  b: ModelBuilder,
  glass: PaneBuilder,
  from: Place,
  to: Place,
  [low, high]: Span,
  deep: number,
  seed: number
) {
  const [p, q] = [at(...from), at(...to)];
  const width = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const panes = Math.max(2, Math.round(width / 0.95));
  const wide = (width - 0.1) / panes;

  const list = Array.from(
    { length: panes },
    (_, i): [number, number, number, number] => [
      0.05 + i * wide,
      0.05 + (i + 1) * wide,
      low,
      high,
    ]
  );

  fill(
    b,
    glass,
    {
      at: [...p],
      right: [(q[0] - p[0]) / width, (q[1] - p[1]) / width],
      width,
      foot: low,
      roof: [UNDER + 0.05, UNDER + 0.05],
      deep,
      panes: list,
      doors: list,
    },
    { lit: 0.9, seed, look: PANE }
  );
}

/** The ground floor by the harbour, well back under the floor above. */
function verandah(b: ModelBuilder, glass: PaneBuilder) {
  // The painted boards by the funnel, with one wide window in them.
  const south = side(b, [5.95, -17.1], [11.8, -17.1]);
  const wide: Opening = { u: [0.95, 4.5], y: [0.95, 2.85] };

  boarded(south, [LOW, UNDER], [wide]);
  window(south, glass, wide, "casements", 401);
  boarded(side(b, [5.95, -13.6], [5.95, -17.1]), [LOW, UNDER]);

  const front = side(b, [11.8, -17.1], [11.8, 13.6]);
  let from = -17.1;

  for (const [s, n] of [
    [-12.6, -7.9],
    [-6.4, -1.7],
    [-0.2, 4.5],
    [6, 10.7],
    [13.6, 13.6],
  ]) {
    boarded(front, [LOW, UNDER], [], [from + 17.1, s + 17.1]);

    if (n === s) break;
    glassFront(
      b,
      glass,
      [11.8, s],
      [11.8, n],
      [0.07, 2.95],
      5.2,
      Math.round(s * 10) + 500
    );
    b.use(WHITE);
    front.block([s + 17, s + 17.1], [0, 3.05], 0.05, -0.1);
    front.block([n + 17.1, n + 17.2], [0, 3.05], 0.05, -0.1);
    front.block([s + 17, n + 17.2], [2.95, 3.05], 0.05, -0.1);
    b.use(BOARDS);
    front.block([s + 17.1, n + 17.1], [3.05, UNDER], 0, -0.1);
    from = n;
  }

  // Its north end is open too, and has glass at the back.
  const north = side(b, [11.8, 13.6], [6.48, 13.6]);
  boarded(north, [LOW, UNDER], [], [0, 0.7]);
  boarded(north, [LOW, UNDER], [], [4.4, north.length]);
  b.use(BOARDS);
  north.block([0.7, 4.4], [2.95, UNDER], 0, -0.1);
  glassFront(b, glass, [11.1, 13.6], [7.4, 13.6], [0.07, 2.95], 3, 571);

  // The floor, and the wall below it where the walk goes down to the north.
  decking(b, [11.8, 18.2], [-17.1, 16.6], 0.06, 0.2);
  decking(b, [6.48, 11.8], [13.6, 16.6], 0.06, 0.2);
  b.use(CONCRETE);
  block(b, [11.9, 18.05], [-16.9, 16.45], [-2.8, -0.12], false);

  b.use(SOFFIT);
  sheet(b, [11.8, 18.1], [-17, 16.5], UNDER, false);
  sheet(b, [6.48, 11.8], [13.6, 16.5], UNDER, false);

  // Posts along the front, and a second row that carries the wall upstairs.
  for (let i = 0; i < 10; i++) {
    const v = -17 + i * 3.72;
    b.use(STEEL);
    block(b, [17.95, 18.15], [v, v + 0.2], [-0.3, UNDER], false);
    block(b, [14.2, 14.4], [v, v + 0.2], [0, UNDER], false);

    if (i < 9) {
      b.use(0xa0a0a0, 0xffffff);
      b.sides = 6;
      b.cylinder(spot(16.4, v + 1.9, 2.15), spot(16.4, v + 1.9, 2.45), 0.14);
      b.use(STEEL);
      b.cylinder(spot(16.4, v + 1.9, 2.45), spot(16.4, v + 1.9, UNDER), 0.015);
      b.sides = 8;
    }
  }

  b.use(STEEL);

  for (const [u, v] of [
    [13.5, -17],
    [6.6, 16.3],
    [10.3, 16.3],
  ])
    block(b, [u, u + 0.2], [v, v + 0.2], [-0.2, UNDER], false);

  // Stained boards to lean on, and clear glass over them against the wind.
  for (const [p, q] of [
    [
      [15.3, -17],
      [18.05, -17],
    ],
    [
      [18.05, -17],
      [18.05, 16.5],
    ],
    [
      [18.05, 16.5],
      [14.4, 16.5],
    ],
  ] satisfies [Place, Place][]) {
    const wall = side(b, p, q);
    const { length } = wall;
    b.use(STAINED);
    free(wall, [0, length], [-0.16, 1], 0.03, -0.05);
    b.use(SEAM);

    for (const face of [wall, side(b, q, p)])
      for (let y = 0.14; y < 1; y += 0.15)
        face.face(
          [
            [0, y, 0.056],
            [length, y, 0.056],
            [length, y + 0.02, 0.056],
            [0, y + 0.02, 0.056],
          ],
          [0, 0, 1]
        );

    const bays = Math.max(1, Math.round(length / 1.86));
    const stations = straight(wall.place(0, 0), wall.place(length, 0), bays);

    for (let i = 0; i < bays; i++)
      glass.bay(stations[i], stations[i + 1], {
        bay: i,
        off: 0,
        foot: [1, 1],
        head: [2.1, 2.1],
        lookAt: SCREEN,
      });

    b.use(IRON);

    for (let i = 1; i < bays; i++) {
      const u = (length * i) / bays;
      free(wall, [u - 0.03, u + 0.03], [0.9, 2.45], 0.05, -0.05);
    }
  }

  for (const v of [-10.5, -6.8, -3, 0.7, 4.4, 8.1, 11.9])
    table(b, 16.5, v, 0.06);
}

/** The two open bays under the back shed, and the lean-to by the car park. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  for (const [n, s, posts] of [
    [16.45, 1.3, [12.7, 8.95, 5.2]],
    [-6.35, -13.9, [-10]],
  ] satisfies [number, number, number[]][]) {
    const inner = side(b, [-16.35, n], [-16.35, s]);
    const { length } = inner;
    const bays = posts.length + 1;

    for (let i = 0; i < bays; i++) {
      const [l, r] = [(length * i) / bays, (length * (i + 1)) / bays];
      const [from, to] = [l + 0.7, r - 0.7];

      boarded(inner, [LOW, UNDER], [], [l, from]);
      boarded(inner, [LOW, UNDER], [], [to, r]);
      b.use(BOARDS);
      inner.block([from, to], [2.6, UNDER], 0, -0.1);
      glassFront(
        b,
        glass,
        [-16.35, n - from],
        [-16.35, n - to],
        [0.18, 2.6],
        4.5,
        600 + i * 7 + Math.round(n)
      );
    }

    b.use(SOFFIT);
    sheet(b, [-18.15, -16.35], [s, n], UNDER, false);
    b.use(WHITE);

    for (const v of posts)
      block(b, [-18.17, -18.02], [v - 0.08, v + 0.08], [LOW, UNDER], false);

    // A lamp in each bay.
    for (let i = 0; i < bays; i++) {
      const v = n - (length * (i + 0.5)) / bays;
      b.use(0xa0a0a0, 0xffffff);
      block(
        b,
        [-17.4, -17.2],
        [v - 0.3, v + 0.3],
        [UNDER - 0.06, UNDER - 0.01]
      );
    }
  }

  // The sides of the part between them, and the corners at either end.
  boarded(side(b, [-16.35, 1.3], [-18.2, 1.3]), [LOW, UNDER]);
  boarded(side(b, [-18.2, -6.35], [-16.35, -6.35]), [LOW, UNDER]);
  b.use(BOARDS);
  block(b, [-18.18, -18], [16.38, 16.56], [LOW, UNDER], false);
  block(b, [-18.18, -18], [-14.02, -13.84], [LOW, UNDER], false);

  // South, towards the lobsters.
  boarded(side(b, [-16.35, -14.05], [-9.7, -14.05]), [LOW, UNDER]);

  const shop = side(b, [-9.7, -13.7], [5.95, -13.7]);

  const holes = [
    { u: [1.4, 2.75], y: [0.75, 2.45] },
    { u: [4.9, 6.2], y: [0.05, 2.35] },
    { u: [8.6, 10.6], y: [0.05, 2.35] },
    { u: [12.3, 13.65], y: [0.75, 2.45] },
  ] satisfies Opening[];

  boarded(shop, [LOW, DECK - 0.3], holes);
  holes.forEach((hole, i) =>
    window(shop, glass, hole, i % 3 ? "doors" : "sash", 700 + i)
  );

  b.use(ROOF);
  b.slab(
    [
      spot(-15.7, -16.85, 2.62),
      spot(5.9, -16.85, 2.62),
      spot(5.9, -13.75, 2.95),
      spot(-15.7, -13.75, 2.95),
    ],
    [0, 0.06, 0]
  );
  b.use(RIB);

  for (let u = -15; u < 5.8; u += 0.7)
    b.quad(
      spot(u, -15.3, 0),
      spot(u - 0.025, -16.85, 2.695),
      spot(u + 0.025, -16.85, 2.695),
      spot(u + 0.025, -13.75, 3.025),
      spot(u - 0.025, -13.75, 3.025)
    );

  b.use(WHITE);
  block(b, [-15.65, 5.85], [-16.8, -16.65], [2.3, 2.62]);

  for (const u of [-15.6, -11.35, -7.1, -2.85, 1.4, 5.6])
    block(b, [u, u + 0.13], [-16.79, -16.66], [LOW, 2.3], false);

  b.use(SOFFIT);
  sheet(b, [-15.6, 5.85], [-16.65, -13.75], 2.6, false);

  // Timber boxes of plants between the posts, with trellis over them.
  for (const u of [-11, -6.7, -2.4]) {
    b.use(STAINED);
    block(b, [u, u + 2.6], [-16.7, -16.15], [-0.2, 0.62]);
    block(b, [u, u + 2.6], [-16.15, -16.1], [0.62, 1.3]);
    b.use(SEAM);
    sheet(b, [u + 0.06, u + 2.54], [-16.64, -16.2], 0.625);
  }

  for (const u of [-9.6, -0.6, 3.4]) {
    b.use(0xa0a0a0, 0xffffff);
    block(b, [u - 0.3, u + 0.3], [-15.4, -15.2], [2.53, 2.59]);
  }
}

/** The ground floor to the north, which comes out to the deck's edge over it. */
function garden(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [6.48, 19.66], [-7.07, 19.66]);

  let from = 0;

  for (const [l, r] of [
    [0.75, 4.2],
    [4.75, 8.35],
    [wall.length, wall.length],
  ]) {
    boarded(wall, [LOW, UNDER + 0.1], [], [from, l]);

    if (l === r) break;
    glassFront(
      b,
      glass,
      [6.48 - l, 19.66],
      [6.48 - r, 19.66],
      [0.22, 2.62],
      5,
      Math.round(l * 10) + 800
    );
    b.use(WHITE);
    wall.block([l - 0.1, l], [0.15, 2.72], 0.05, -0.1);
    wall.block([r, r + 0.1], [0.15, 2.72], 0.05, -0.1);
    wall.block([l - 0.1, r + 0.1], [2.62, 2.72], 0.05, -0.1);
    b.use(BOARDS);
    wall.block([l, r], [LOW, 0.22], 0, -0.1);
    wall.block([l, r], [2.72, UNDER + 0.1], 0, -0.1);
    from = r;
  }

  boarded(side(b, [6.48, 13.6], [6.48, 19.66]), [LOW, UNDER + 0.1]);
  boarded(side(b, [-7.07, 19.66], [-7.07, 16.6]), [LOW, UNDER + 0.1]);

  // Under the rest of the deck: a door at the back, and its posts.
  const under = side(b, [-7.07, 16.58], [-9.7, 16.58]);
  const door: Opening = { u: [0.7, 1.9], y: [0.1, 2.4] };
  boarded(under, [LOW, DECK], [door]);
  window(under, glass, door, "doors", 861);
  b.use(SOFFIT);
  sheet(b, [-14.35, 6.4], [16.6, 19.7], UNDER + 0.1, false);
  b.use(STEEL);

  for (const u of [-14.3, -10.7])
    block(b, [u, u + 0.14], [19.5, 19.64], [-0.2, UNDER], false);

  b.use(0xa0a0a0, 0xffffff);
  block(b, [-8.7, -8.1], [18, 18.2], [UNDER, UNDER + 0.06]);

  // A glass roof on thin posts over the way in by the harbour.
  b.use(0xa8a8a8);
  b.slab(
    [
      spot(9.6, 16.7, 3.02),
      spot(14.2, 16.7, 3.02),
      spot(14.2, 19.2, 2.8),
      spot(9.6, 19.2, 2.8),
    ],
    [0, 0.05, 0]
  );
  b.use(IRON);

  for (const u of [9.6, 11.1, 12.6, 14.1])
    b.slab(
      [
        spot(u, 16.7, 2.96),
        spot(u + 0.07, 16.7, 2.96),
        spot(u + 0.07, 19.2, 2.74),
        spot(u, 19.2, 2.74),
      ],
      [0, 0.13, 0]
    );

  for (const u of [9.6, 14.1])
    block(b, [u, u + 0.08], [19.1, 19.18], [-0.6, 2.8], false);

  b.use(WHITE);
  b.sides = 6;

  for (const [from, to] of [
    [10.6, 11.1],
    [13.3, 12.8],
  ])
    b.cylinder(spot(from, 16.65, 3.75), spot(to, 18.3, 2.95), 0.04);

  b.sides = 8;
}

export const foxglove: Civic = {
  id: "foxglove",
  name: "33 Queens Wharf",
  osm: 153924609,
  site: SITE,
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    sheds(b, glass);
    plant(b);
    decks(b);
    verandah(b, glass);
    const [x, z] = at(13.8, -19.2);
    steelFunnel(b, (dx, dz, y) => [x + dx, y, z + dz]);
    back(b, glass);
    garden(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};

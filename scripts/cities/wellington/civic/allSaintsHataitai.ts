import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { flat, type Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// All Saints' Anglican Church on Hamilton Road, Hataitai: a brick church of
// 1932 by Frederick de Jersey Clere, with a tower beside its west front. It's
// been shut since 2018 for the danger from earthquakes, so nothing's lit.
//
// The west front and the tower are off Pipjohn's photo of 2017 on Wikimedia
// Commons and Heritage New Zealand's; the north side, the transept and the
// east end off the council's aerial photos of 2022 and 2025.
//
// Guessed: the south aisle, which trees hide, as the north one; and that the tower still has its pinnacles, last seen in
// a photo of 2022.
//
// The first part of this file is what small churches have in common: pointed
// windows, buttresses, gables and crosses. The other churches of Hataitai,
// Kilbirnie, Miramar, Seatoun and Newtown use it too.

/** Dark glass with a sheen by day. */
const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

/** A pointed opening, `wide` m across with its middle at `u`. */
export const lancet = (
  u: number,
  wide: number,
  y: Span,
  rise = wide * 0.95
): Opening => ({ u: [u - wide / 2, u + wide / 2], y, rise, pointed: true });

/** A side of a building: where it's measured from, and the way to the right. */
export interface Aspect {
  from: Place;
  right: Place;
}

/** One of a side's walls, `out` m in front of where it's measured from. */
export function facing(
  b: ModelBuilder,
  { from: [x, z], right: [dx, dz] }: Aspect,
  out: number,
  [l, r]: Span = [0, 1]
) {
  const at = (u: number): Place => [
    x + dx * u - dz * out,
    z + dz * u + dx * out,
  ];

  return new Elevation(b, at(l), at(r));
}

/** How far each side of its middle a pointed opening goes at a height. */
function halfAt(hole: Opening, y: number) {
  const half = (hole.u[1] - hole.u[0]) / 2;
  const rise = hole.rise ?? 0;
  const over = y - hole.y[1] + rise;

  if (over <= 0 || rise <= 0) return half;

  const radius = (half ** 2 + rise ** 2) / (2 * half);

  return Math.max(
    half - radius + Math.sqrt(Math.max(radius ** 2 - over ** 2, 0)),
    0
  );
}

/** An opening's own shape, flat, `v` m out. */
function filled(e: Elevation, hole: Opening, v: number) {
  const [l, r] = hole.u;
  const sill = hole.y[0];

  e.face(
    [[l, sill], [r, sill], ...head(hole).toReversed()].map(([u, y]): Vec => [
      u,
      y,
      v,
    ]),
    [0, 0, 1]
  );
}

/**
 * A pointed window: leaded glass over a dark wall, lit at night by `glow`,
 * in a frame of stone or timber.
 */
export function pointed(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    frame = 0x9a9a9a,
    wide = 0.06,
    v = 0.1,
    sill = 0.1,
    glow = 0,
    rise = 0,
    small = false,
  } = {}
) {
  const [l, r] = hole.u;
  const [foot, top] = hole.y;
  const spring = top - (hole.rise ?? 0);

  // A small one's frame is only painted round it.
  if (small) {
    e.b.use(frame);
    filled(
      e,
      { ...hole, u: [l - wide, r + wide], y: [foot - wide, top + wide] },
      v - 0.08
    );
  }

  e.b.use(0x3a3a3a, glow * 0x010101);
  filled(e, hole, v - 0.06);

  const stations = straight(e.place(l, v - 0.03), e.place(r, v - 0.03), 2);

  for (const [i, heads] of [
    [0, [spring, top]],
    [1, [top, spring]],
  ] satisfies [number, Span][])
    glass.bay(stations[i], stations[i + 1], {
      bay: i,
      off: 0,
      foot: [foot, foot],
      head: heads,
      sill: foot,
      rise,
      lookAt: DIM,
    });

  e.b.use(frame);

  if (!small) e.surround(hole, wide, v);

  if (sill > 0)
    e.moulding(
      [l - wide, r + wide],
      [
        [0, foot - sill],
        [v + 0.05, foot - sill],
        [v + 0.05, foot - 0.02],
        [0, foot],
      ]
    );
}

/** A pointed opening with slats across it, as a belfry has. */
export function louvred(
  e: Elevation,
  hole: Opening,
  { slats = 0x8a8a8a, every = 0.3, v = 0.1 } = {}
) {
  e.b.use(0x3a3a3a);
  filled(e, hole, v - 0.07);
  e.b.use(slats);

  const [low, high] = hole.y;
  const u = (hole.u[0] + hole.u[1]) / 2;

  for (let y = low + 0.05; y < high - 0.12; y += every) {
    const half = halfAt(hole, y + every * 0.5);

    e.face(
      [
        [u - half, y, v],
        [u + half, y, v],
        [u + half, y + every * 0.55, v - 0.06],
        [u - half, y + every * 0.55, v - 0.06],
      ],
      [0, 0.4, 1]
    );
  }
}

/**
 * A buttress that steps back as it goes up: how far out it is, and up to
 * where, from the lowest. Its slopes are capped in `cap`.
 */
export function buttress(
  e: Elevation,
  u: number,
  foot: number,
  steps: Span[],
  { half = 0.2, fall = 0.35, paint = 0x646464, cap = 0x8c8c8c } = {}
) {
  const outline: Span[] = [[0, foot]];

  steps.forEach(([out, high], i) => {
    outline.push(
      [out, i ? steps[i - 1][1] + fall : foot],
      [out, high],
      ...(i === steps.length - 1 ? [[0, high + fall] as const] : [])
    );
  });

  e.b.use(paint);
  e.moulding([u - half, u + half], outline);
  e.b.use(cap);

  steps.forEach(([out, high], i) => {
    const next = i === steps.length - 1 ? 0 : steps[i + 1][0];

    e.moulding(
      [u - half - 0.03, u + half + 0.03],
      [
        [out, high - 0.06],
        [out + 0.04, high - 0.05],
        [out + 0.04, high + 0.02],
        [next, high + fall + 0.05],
      ],
      false
    );
  });
}

/** A gable's slopes: where its middle and its top are, and how steep it is. */
export interface Gable {
  middle: number;
  top: number;
  pitch: number;
  /** How far each side of its middle its edges go. */
  reach: number;
}

export const slopeAt = ({ middle, top, pitch }: Gable, u: number) =>
  top - Math.abs(u - middle) * pitch;

/** What follows a gable's edges: a coping, or a board `down` m under them. */
export function verge(
  e: Elevation,
  gable: Gable,
  { down = 0, wide = 0.2, v = 0.1, back = 0 } = {}
) {
  const { middle, reach } = gable;

  e.band(
    [middle - reach, middle, middle + reach].map((u): Span => [
      u,
      slopeAt(gable, u) - down,
    ]),
    wide,
    v,
    back
  );
}

/** A cross that stands on [along, up], between `back` and `v` m out. */
export function cross(
  e: Elevation,
  [u, y]: Span,
  height: number,
  {
    v = 0.12,
    back = 0.04,
    half = height * 0.05,
    arm = height * 0.3,
    up = 0.66,
    ends = 0,
  } = {}
) {
  const at = y + height * up;

  e.block([u - half, u + half], [y, y + height], v, back);
  e.block([u - arm, u + arm], [at - half, at + half], v, back);

  if (ends <= 0) return;

  // The buds on its ends.
  for (const [p, q] of [
    [u - arm, at],
    [u + arm, at],
    [u, y + height],
  ])
    e.disc(p, q, ends, v + 0.01, { sides: 6, back: back - 0.01 });
}

/** A square timber or iron from place to place, one side of it facing `side`. */
export function timber(b: ModelBuilder, p: Vec, q: Vec, half: number) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const length = Math.hypot(...d);
  const level = Math.hypot(d[0], d[2]);

  const side =
    level < length * 0.02 ? [1, 0, 0] : [-d[2] / level, 0, d[0] / level];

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
    )
  );
}

const BRICK = 0x646464;
const SHADE = 0x545454;
const STONE = 0x868686;
const COPING = 0x727272;
const PALE = 0xa0a0a0;
const DOOR = 0x484848;
const SPIKE = 0x828282;

const WEST: Aspect = { from: [3.01, -10.54], right: [-0.2743, 0.9617] };

/** The tower's corners, round from its north-west. */
const TOWER: Place[] = [
  [-17.47, -1.09],
  [-18.35, 2.01],
  [-15.51, 2.82],
  [-14.63, -0.28],
];

const NAVE: Gable = { middle: 10.9, top: 11.98, pitch: 1.2, reach: 4.2 };

/** The west gable: three tall windows over three small, and two buttresses. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, WEST, 17.41);

  for (const [u, sill, top, wide] of [
    [9.88, 4.3, 8.35, 0.56],
    [10.95, 4.3, 9.2, 0.6],
    [12.02, 4.3, 8.35, 0.56],
    [9.82, 1.7, 2.95, 0.36],
    [10.95, 1.7, 2.95, 0.36],
    [12.08, 1.7, 2.95, 0.36],
  ]) {
    pointed(e, glass, lancet(u, wide, [sill, top]), {
      frame: STONE,
      wide: 0.05,
      rise: wide > 0.5 ? 0.6 : 0,
    });

    // The ring of brick on edge over it.
    b.use(SHADE);
    e.band(head(lancet(u, wide + 0.12, [sill, top + 0.06])), 0.2, 0.05, 0.02);
  }

  // Brick over a window that the block has between them, and there isn't one.
  b.use(BRICK);
  e.block([10.1, 11.8], [6.7, 8.35], 0.03, 0, "upright");

  for (const u of [8.85, 13.05])
    buttress(
      e,
      u,
      -0.9,
      [
        [0.46, 3.65],
        [0.3, 6.6],
      ],
      { paint: BRICK, cap: SHADE, half: 0.22, fall: 0.25 }
    );

  b.use(COPING);
  verge(e, NAVE, { down: 0.14, wide: 0.22, v: 0.1, back: -0.4 });

  // The corbels its coping stands on.
  for (const u of [6.78, 15.02])
    e.block([u - 0.14, u + 0.14], [6.62, 6.86], 0.12, -0.3);

  b.use(SHADE);
  e.block([6.76, 15.19], [-0.9, 0.1], 0.06, 0);
  b.use(STONE);
  e.block([10.72, 11.08], [11.95, 12.3], 0.06, -0.3);
  cross(e, [10.9, 12.25], 1.05, {
    v: -0.06,
    back: -0.18,
    half: 0.055,
    arm: 0.32,
    ends: 0.1,
  });

  // The vestry beside it.
  const vestry = facing(b, WEST, 17.14, [3.52, 6.75]);

  pointed(vestry, glass, lancet(1.45, 0.5, [1.25, 3.15]), {
    frame: STONE,
    wide: 0.05,
  });
  b.use(SHADE);
  vestry.band(head(lancet(1.45, 0.62, [1.25, 3.2])), 0.2, 0.05, 0.02);
  vestry.row([0.1, 3.2], [3.95, 4.1], 0.1, 0.28, 0.12, 0.02);
  b.use(STONE);
  vestry.block([-0.2, 3.2], [4.1, 4.28], 0.24, 0);
}

/** The tower's four sides, and the pinnacles they come up to. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  TOWER.forEach((from, i) => {
    const e = new Elevation(b, from, TOWER[(i + 1) % 4]);
    const middle = e.length / 2;

    // Three strips that go up past the parapet, with a tall slatted opening
    // between each two.
    b.use(BRICK);

    for (const [u, half] of [
      [0.2, 0.32],
      [middle, 0.17],
      [e.length - 0.2, 0.32],
    ])
      e.block([u - half, u + half], [9.32, 14.3], 0.12, 0, "all");

    for (const u of [middle * 0.55, e.length - middle * 0.55]) {
      const hole = lancet(u, 0.46, [9.8, 12.7]);

      b.use(SHADE);
      e.band(head(lancet(u, 0.5, [9.8, 12.72])), 0.1, 0.05, 0.02);
      louvred(e, hole, { slats: SHADE, every: 0.27, v: 0.07 });
    }

    b.use(COPING);
    e.block([0.5, e.length - 0.5], [13.98, 14.12], 0.09, -0.1);
    e.block([0.5, e.length - 0.5], [13.36, 13.43], 0.08);
    b.use(SHADE);
    e.row([0.55, e.length - 0.55], [13.5, 13.86], 0.05, 0.24, 0.1, 0.01);

    // The string courses round it.
    b.use(SHADE);
    e.block([-0.16, e.length + 0.16], [9.18, 9.34], 0.16);

    if (i !== 3)
      e.block([-0.1, e.length + 0.1], [5.58, 5.7], i === 2 ? 0.05 : 0.1);

    // Two small windows in its middle stage; the nave's roof hides the north's.
    if (i !== 3)
      for (const side of [-0.36, 0.36])
        pointed(e, glass, lancet(middle + side, 0.34, [6.8, 8.35]), {
          frame: SHADE,
          wide: 0.05,
          small: true,
        });
  });

  // Pinnacles on its corners and in the middle of each side.
  const spots = TOWER.flatMap((p, i): [Place, number][] => {
    const q = TOWER[(i + 1) % 4];
    const e = new Elevation(b, p, q);

    return [
      [e.place(0.12, -0.12), 0.3],
      [e.place(e.length / 2, -0.04), 0.19],
    ];
  });

  const e = new Elevation(b, TOWER[0], TOWER[1]);

  for (const [[x, z], half] of spots) {
    const ring = (y: number, reach: number): Vec[] =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([m, n]): Vec => {
        const [dx, , dz] = e.at([m * reach, 0, n * reach]);
        const [ox, , oz] = e.at([0, 0, 0]);

        return [x + dx - ox, y, z + dz - oz];
      });

    b.use(BRICK);
    b.loft([ring(14, half), ring(14.42, half)], { caps: false });
    b.use(SPIKE);
    b.loft([
      ring(14.42, half + 0.05),
      ring(14.5, half + 0.05),
      ring(14.68, half * 0.72),
      ring(15.1, half * 0.4),
      ring(15.75, 0.02),
    ]);
  }
}

/** The tower's pointed doors, its letters and the wall before its steps. */
function entrance(b: ModelBuilder) {
  const e = new Elevation(b, TOWER[0], TOWER[1]);
  const door = lancet(1.72, 1.3, [0.9, 3.95], 1.05);

  b.use(DOOR);
  filled(e, door, 0.03);
  b.use(0x3a3a3a);
  e.block([1.705, 1.735], [0.9, 3.85], 0.045, 0.02, "upright");

  for (const y of [1.5, 2.7])
    e.block([1.12, 2.32], [y, y + 0.05], 0.045, 0.02, "hung");

  b.use(BRICK);
  e.surround(door, 0.14, 0.09);
  b.use(SHADE);
  e.surround(lancet(1.72, 1.58, [0.9, 4.09], 1.17), 0.13, 0.13);

  b.use(PALE);
  e.letters("ALL SAINTS", [1.68, 4.95, 0.03], 0.19, { depth: 0.05 });
  e.letters("ANGLICAN", [1.68, 4.68, 0.03], 0.15, { depth: 0.05 });

  // Steps climb to the doors from the north behind a brick wall, whose top
  // goes up with them.
  b.use(BRICK);

  for (const [l, r, top] of [
    [0.05, 0.62, 0.02],
    [0.62, 1.2, 0.5],
    [1.2, 1.85, 1.05],
    [1.85, 4.15, 1.55],
  ]) {
    b.use(BRICK);
    e.block([l, r], [-1.3, top], 2.25, 2);
    b.use(PALE);
    e.block([l - 0.06, r + 0.03], [top, top + 0.09], 2.3, 1.95);
  }

  b.use(BRICK);
  e.block([3.95, 4.15], [-1.3, 1.55], 2.05, 0);
  b.use(0x787878);
  e.block([1, 3.95], [-1.3, 0.88], 2, 0);

  for (let i = 0; i < 5; i++)
    e.block([-0.5 + i * 0.3, 1], [-1.3, -0.55 + i * 0.29], 2, 0.35);
}

/** A side of the church with an aisle along it: the same for both. */
interface Side {
  aisle: [Place, Place];
  /** Its pairs of windows and its buttresses along the aisle. */
  pairs: number[];
  props: number[];
  upper: [Place, Place];
  threes: number[];
  transept: [Place, Place];
  gable: Gable;
  /** The transept's three windows: where their middle is, how far apart they
   * are, and how much higher than the north's. */
  lights: { middle: number; apart: number; lift: number };
}

const NORTH: Side = {
  aisle: [
    [1.42, -7.92],
    [-12.75, -11.95],
  ],
  pairs: [5.42, 8.64, 11.95],
  props: [3.85, 7, 10.35, 13.6],
  upper: [
    [0.7, -4.45],
    [-16, -8.95],
  ],
  threes: [2.52, 5.72, 8.98, 12.24],
  transept: [
    [7.3, -5.83],
    [1.24, -7.7],
  ],
  gable: { middle: 3.62, top: 9.5, pitch: 1.16, reach: 3.95 },
  lights: { middle: 3.95, apart: 0.9, lift: 0 },
};

const SOUTH: Side = {
  aisle: [
    [-16.2, 3.3],
    [-6.7, 5.9],
  ],
  pairs: [2.7, 5.9, 8.9],
  props: [1.2, 4.3, 7.4],
  upper: [
    [-14.6, 0.2],
    [-1.7, 3.7],
  ],
  threes: [2, 5.2, 8.4, 11.6],
  transept: [
    [-1.67, 7.38],
    [3.6, 8.8],
  ],
  gable: { middle: 1.42, top: 9.5, pitch: 1.13, reach: 4 },
  lights: { middle: 1.3, apart: 0.72, lift: 0.85 },
};

function side(b: ModelBuilder, glass: PaneBuilder, it: Side) {
  const aisle = new Elevation(b, ...it.aisle);

  for (const middle of it.pairs)
    for (const u of [middle - 0.39, middle + 0.39])
      pointed(aisle, glass, lancet(u, 0.34, [1.55, 2.85]), {
        frame: SHADE,
        wide: 0.06,
        sill: 0.12,
        small: true,
      });

  for (const u of it.props)
    buttress(aisle, u, -0.7, [[0.36, 2]], {
      paint: BRICK,
      cap: SHADE,
      half: 0.2,
      fall: 0.5,
    });

  b.use(STONE);
  aisle.block([-0.1, aisle.length + 0.1], [3.02, 3.16], 0.26, 0.05);

  // The small windows over the aisle's roof.
  const upper = new Elevation(b, ...it.upper);

  for (const middle of it.threes)
    for (const u of [middle - 0.42, middle, middle + 0.42])
      pointed(upper, glass, lancet(u, 0.22, [5.75, 6.5]), {
        frame: SHADE,
        wide: 0.04,
        sill: 0,
        small: true,
      });

  b.use(STONE);
  upper.block([0, upper.length], [6.66, 6.8], 0.26, 0.05);

  const e = new Elevation(b, ...it.transept);
  const { middle, apart, lift } = it.lights;

  for (const [u, top] of [
    [-1, 5.7],
    [0, 6.55],
    [1, 5.7],
  ])
    pointed(
      e,
      glass,
      lancet(middle + u * apart, 0.44, [3.15 + lift, top + lift]),
      {
        frame: STONE,
        wide: 0.05,
        rise: 0.6,
      }
    );

  b.use(COPING);
  verge(e, it.gable, { down: 0.16, wide: 0.2, v: 0.12, back: -0.2 });
}

/** The five sides of the east end, and the transepts' east walls. */
function east(b: ModelBuilder, glass: PaneBuilder) {
  const sides: [Place, Place][] = [
    [
      [4.6, 5.72],
      [6.75, 5.72],
    ],
    [
      [6.67, 5.6],
      [8.63, 3.79],
    ],
    [
      [8.68, 3.85],
      [9.42, 1.12],
    ],
    [
      [9.44, 1.14],
      [8.39, -1.6],
    ],
    [
      [9.0, -1.2],
      [7.1, -2.42],
    ],
  ];

  sides.forEach((ends, i) => {
    const e = new Elevation(b, ...ends);
    const middle = e.length / 2;

    // Three windows together over the altar, one in each side by it.
    for (const u of i === 2
      ? [middle - 0.55, middle, middle + 0.55]
      : i === 0 || i === 4
        ? []
        : [middle])
      pointed(
        e,
        glass,
        lancet(u, 0.3, [4.1, i === 2 && u === middle ? 6 : 5.75]),
        {
          frame: SHADE,
          wide: 0.05,
          rise: 0.6,
          small: true,
        }
      );

    b.use(SHADE);
    e.row([0.05, e.length - 0.05], [6.36, 6.54], 0.1, 0.27, 0.12, 0.02);
    b.use(STONE);
    e.block([i ? -0.11 : 0, e.length + (i < 4 ? 0.11 : 0)], [6.56, 6.72], 0.26);
  });

  for (const [from, to] of [
    [
      [3.62, 8.78],
      [4.5, 5.6],
    ],
    [
      [6.42, -2.6],
      [7.29, -5.79],
    ],
  ] satisfies [Place, Place][]) {
    const e = new Elevation(b, from, to);

    pointed(e, glass, lancet(1.4, 0.32, [2.5, 3.9]), {
      frame: SHADE,
      wide: 0.05,
      small: true,
    });
    b.use(STONE);
    e.block([-0.1, e.length], [4.72, 4.86], 0.26);
  }
}

/** The flat canopy on posts over the way in from the hall. */
function canopy(b: ModelBuilder) {
  const e = new Elevation(b, [-0.05, -8.33], [-2.35, -8.98]);

  b.use(0xb0b0b0);
  e.block([0, e.length], [2.1, 2.28], 2.2, 0.03);
  flat(
    b,
    [
      e.place(0, 0),
      e.place(e.length, 0),
      e.place(e.length, 2.2),
      e.place(0, 2.2),
    ],
    2.28
  );

  for (const u of [0.06, e.length - 0.06])
    e.block([u - 0.05, u + 0.05], [0, 2.1], 2.15, 2.05, "upright");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  west(b, glass);
  tower(b, glass);
  entrance(b);
  side(b, glass, NORTH);
  side(b, glass, SOUTH);
  east(b, glass);
  canopy(b);

  return { solid: b.build(), glass: glass.build() };
}

export const allSaintsHataitai: Civic = {
  id: "allSaintsHataitai",
  name: "All Saints Anglican Church, Hataitai",
  osm: 561935958,
  site: [1750064.6, 5425306.5, 18.6],
  create,
};

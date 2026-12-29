import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  buttress,
  cross,
  type Gable,
  lancet,
  pointed,
  slopeAt,
  verge,
} from "./allSaintsHataitai";
import { Elevation, head, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Our Lady Star of the Sea, the old convent's chapel on the hill over Seatoun:
// red brick under slate, of the 1920s and by Frederick de Jersey Clere, with a
// covered timber stairway that comes up the bank to it through square towers.
//
// The north side, the round east end, the wing on the south, the walk along
// the wall and the stairway are off B Wagstaff's photos of 2011 for Heritage
// New Zealand; what's where, off the council's aerial photos of 2022 and 2025.
// It's empty, so nothing's lit.
//
// The block has the bell's gable as a solid box, and the stairway next door has
// level roofs where the flights slope: `gone` leaves them out. The stairway's
// drawn here where the council has it, down to the foot of its third flight.
// From there its last towers are the council's.
//
// Guessed: the foot of the west windows, which a tree hides, how the bell
// hangs, and the stairway's far side.

const BRICK = 0x646464;
const BAND = 0x767676;
const DEEP = 0x525252;
const STONE = 0x868686;
const WHITE = 0xc0c0c0;
const BARGE = 0x4a4a4a;
const SLATE = 0x585858;
const BOARDS = 0x424242;
const DARK = 0x3a3a3a;
const PALE = 0xa2a2a2;
const IRON = 0x464646;

/** How far apart the buttresses are along both sides, and where they are. */
const PROPS = [-14.25, -10.65, -7.2, -3.75, -0.3, 3.05];

const WINDOWS = { frame: WHITE, wide: 0.09, v: 0.09, sill: 0.12, rise: 0.8 };

/** The long north side, over the lawn. */
function north(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [3.7, -6.8], [-15.6, -6.8]);

  for (const x of [1.4, -2, -5.5, -8.95, -12.45])
    pointed(e, glass, lancet(3.7 - x, 0.52, [11.9, 14.65]), WINDOWS);

  for (const x of PROPS)
    buttress(
      e,
      3.7 - x,
      8,
      [
        [0.72, 10.5],
        [0.36, 13.3],
      ],
      { half: 0.27, fall: 0.85, paint: BRICK, cap: STONE }
    );

  b.use(BARGE);
  e.block([-0.2, e.length + 0.1], [15.36, 15.6], 0.42, 0.2);
}

/** The south side, with the walk along it over pointed arches. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-15.67, 1.78], [3.75, 1.9]);
  const at = (x: number) => x + 15.67;

  for (const x of [-1.98, -5.4, -8.95])
    pointed(e, glass, lancet(at(x), 0.52, [11.9, 14.65]), WINDOWS);

  for (const x of [-14.25, -10.05, -7.2, -3.75, -0.62])
    buttress(
      e,
      at(x),
      x < -14 ? 8 : 9,
      [
        [0.72, 10.5],
        [0.36, 13.3],
      ],
      { half: 0.27, fall: 0.85, paint: BRICK, cap: STONE }
    );

  b.use(BARGE);
  e.block([0, 15.2], [15.36, 15.6], 0.42, 0.2);

  // The walk: a wall that's pierced along its top, over three arches.
  const [l, r] = [at(-10.35), at(-0.4)];

  b.use(BRICK);
  e.block([l, r], [4.4, 9.62], 0.78);
  b.use(DEEP);
  e.block([l, r], [9.62, 9.74], 0.84);
  b.use(BAND);
  e.block([l, r], [8.02, 8.1], 0.8, 0.7, "hung");
  b.use(DARK);

  for (let u = l + 0.35; u < r - 0.3; u += 0.52) {
    if (PROPS.some((x) => Math.abs(at(x) - u) < 0.36)) continue;
    e.face(
      [
        [u - 0.07, 8.45, 0.785],
        [u, 8.35, 0.785],
        [u + 0.07, 8.45, 0.785],
        [u + 0.07, 9.12, 0.785],
        [u, 9.3, 0.785],
        [u - 0.07, 9.12, 0.785],
      ],
      [0, 0, 1]
    );
  }

  for (const x of [-8.6, -5.5, -2.15]) {
    const arch = lancet(at(x), 1.7, [4.6, 7.55], 1.1);

    b.use(DARK);
    e.face(
      [[arch.u[0], 4.6], [arch.u[1], 4.6], ...head(arch).toReversed()].map(
        ([u, y]): Vec => [u, y, 0.785]
      ),
      [0, 0, 1]
    );
    b.use(DEEP);
    e.band(head(arch), 0.24, 0.82, 0.76);
  }
}

const NAVE: Gable = { middle: 4.42, top: 20.42, pitch: 1.07, reach: 4.75 };
const BELL = { x: -15.12, z: -2.36 };

/** The west gable's three windows, and the bell in its own gable on top. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-15.62, -6.8], [-15.62, 1.8]);

  for (const [u, top] of [
    [-0.97, 17],
    [0, 18.25],
    [0.97, 17],
  ])
    pointed(e, glass, lancet(NAVE.middle + u, 0.5, [13.4, top]), WINDOWS);

  // The piece of wall under the bell that goes with the block's box.
  b.use(BRICK);
  e.face(
    [
      [3.6, 15.8, 0.01],
      [4.86, 15.8, 0.01],
      [4.86, 17, 0.01],
      [4.23, 20.38, 0.01],
      [3.6, 17, 0.01],
    ],
    [0, 0, 1]
  );

  b.use(BARGE);
  verge(e, NAVE, { down: 0.3, wide: 0.26, v: 0.34, back: 0.24 });
  b.use(STONE);

  // It's as thick as it's drawn here from the front to the back.
  const front = new Elevation(
    b,
    [BELL.x - 0.38, BELL.z - 1],
    [BELL.x - 0.38, BELL.z + 1]
  );

  const thick = -0.76;

  // Its foot spreads out onto the roof's ridge.
  for (const side of [-1, 1]) {
    const at = (k: number, y: number): Span => [1 + side * k, y];

    front.shape(
      [at(0, 19.6), at(1.05, 19.1), at(0.74, 20.95), at(0, 20.95)],
      0,
      thick
    );
    front.shape(
      [at(0.4, 20.95), at(0.72, 20.95), at(0.68, 22.3), at(0.4, 22.3)],
      0,
      thick
    );

    // What's over its arch, up to the point.
    front.shape(
      [at(0.4, 21.75), at(0.4, 22.3), at(0.2, 22.3), at(0.24, 22.08)],
      0,
      thick
    );
    front.shape(
      [at(0.24, 22.08), at(0.2, 22.3), at(0, 22.3), at(0, 22.2)],
      0,
      thick
    );
    front.shape([at(0, 22.3), at(0.86, 22.3), at(0, 23.7)], 0.05, thick - 0.05);
  }

  b.use(SLATE);
  front.band(
    [
      [0.02, 22.22],
      [1, 23.76],
      [1.98, 22.22],
    ],
    0.09,
    0.12,
    thick - 0.12
  );

  // The bell in it.
  b.use(IRON);
  b.loft(
    [
      [21.25, 0.27],
      [21.36, 0.2],
      [21.65, 0.15],
      [21.8, 0.05],
    ].map(([y, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = (i / 8) * Math.PI * 2;

        return [
          BELL.x + Math.cos(angle) * radius,
          y,
          BELL.z + Math.sin(angle) * radius,
        ];
      })
    )
  );

  // The roof under it, where the block's box went through.
  b.use(SLATE);

  for (const side of [-1, 1])
    front.face(
      [
        [1, 20.42, 0.4],
        [1 + side * 1.5, 20.42 - 1.5 * 1.07, 0.4],
        [1 + side * 1.5, 20.42 - 1.5 * 1.07, -1.2],
        [1, 20.42, -1.2],
      ],
      [side, 1, 0]
    );
}

/** The round east end's walls, from the south round to the north. */
const APSE: Place[] = [
  [3.7, 0.7],
  [4.9, 0.7],
  [6.2, 0.3],
  [7, -0.4],
  [7.5, -1.4],
];

const APSE_NORTH: Place[] = [
  [7.7, -3.82],
  [7.3, -4.7],
  [6.2, -5.6],
  [5.2, -5.98],
  [3.75, -6.08],
];

function east(b: ModelBuilder, glass: PaneBuilder) {
  for (const line of [APSE, APSE_NORTH])
    for (let i = 1; i < line.length; i++) {
      const e = new Elevation(b, line[i - 1], line[i]);
      const middle = e.length / 2;
      const inner = line === APSE ? i === 1 : i === line.length - 1;

      if (inner) {
        // A statue's niche beside the church's own wall.
        b.use(DEEP);
        e.surround(lancet(middle, 0.4, [12.6, 14.1]), 0.12, 0.14);
        b.use(DARK);
        e.block([middle - 0.2, middle + 0.2], [12.6, 13.75], 0.02);
        b.use(BAND);
        e.block([middle - 0.3, middle + 0.3], [12.4, 12.6], 0.24);
      } else
        pointed(e, glass, lancet(middle, 0.38, [13.05, 14.4]), {
          ...WINDOWS,
          wide: 0.08,
        });

      b.use(BAND);

      for (const y of [11.7, 9.32, 8.72])
        e.block([-0.02, e.length + 0.02], [y, y + 0.14], 0.04, 0, "hung");

      b.use(BARGE);
      e.block([-0.12, e.length + 0.12], [14.62, 14.8], 0.3);

      // The sashes of the rooms underneath, on the side that's down the bank.
      if (line === APSE && i > 1) {
        const half = Math.min(0.36, middle - 0.1);

        b.use(DARK);
        e.block([middle - half, middle + half], [6.5, 8.3], 0.02, 0);
        b.use(WHITE);
        e.surround(
          { u: [middle - half, middle + half], y: [6.5, 8.3] },
          0.07,
          0.07
        );
        e.block([middle - half, middle + half], [7.38, 7.44], 0.06, 0, "hung");
        e.block([middle - half - 0.1, middle + half + 0.1], [6.4, 6.5], 0.12);
      }
    }

  // The gable that stands out over the altar: three lights in a white panel.
  const e = new Elevation(b, [8.2, -1.02], [8.4, -3.68]);
  const middle = 1.32;

  b.use(WHITE);
  e.block([middle - 0.84, middle + 0.84], [13.1, 15.02], 0.05);
  e.shape(
    [
      [middle - 0.36, 15.02],
      [middle + 0.36, 15.02],
      [middle + 0.2, 15.6],
      [middle, 15.78],
      [middle - 0.2, 15.6],
    ],
    0.05
  );

  for (const [u, top] of [
    [-0.52, 14.85],
    [0, 15.55],
    [0.52, 14.85],
  ])
    pointed(e, glass, lancet(middle + u, 0.32, [13.55, top]), {
      ...WINDOWS,
      small: true,
      sill: 0,
      wide: 0.02,
      v: 0.14,
    });

  b.use(WHITE);
  verge(
    e,
    { middle, top: 16.18, pitch: 0.95, reach: 1.5 },
    { down: 0.2, wide: 0.17, v: 0.22, back: 0.05 }
  );
  b.use(BAND);

  for (const y of [9.32, 8.72])
    e.block([0, e.length], [y, y + 0.14], 0.04, 0, "hung");

  // The nave's own gable, over the round roof.
  const nave = new Elevation(b, [3.72, 1.9], [3.72, -6.75]);

  b.use(BARGE);
  verge(
    nave,
    { middle: 4.28, top: 20.42, pitch: 1.07, reach: 4.7 },
    { down: 0.3, wide: 0.26, v: 0.5, back: 0.4 }
  );
  b.use(STONE);
  verge(
    nave,
    { middle: 4.28, top: 20.42, pitch: 1.07, reach: 4.4 },
    { down: 0.95, wide: 0.5, v: 0.06, back: 0 }
  );
}

/** The wing on the south, with its own gable and cross. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-0.32, 5.02], [3.3, 5.2]);
  const gable: Gable = { middle: 1.81, top: 14, pitch: 0.9, reach: 2.25 };

  pointed(e, glass, lancet(gable.middle, 0.52, [10.6, 12.75]), WINDOWS);
  b.use(BARGE);
  verge(e, gable, { down: 0.28, wide: 0.24, v: 0.36, back: 0.26 });
  b.use(IRON);
  cross(e, [gable.middle, 13.95], 0.75, { v: 0.33, back: 0.28, half: 0.03 });

  // Brick on edge over the three sashes, whose glass the block has.
  b.use(DEEP);

  for (const u of [0.78, 1.77, 2.75])
    e.block([u - 0.42, u + 0.42], [8.42, 8.7], 0.03);

  b.use(BAND);
  e.block([0, e.length], [9.32, 9.44], 0.03, 0, "hung");

  const side = new Elevation(b, [3.3, 5.1], [3.4, 1.9]);

  pointed(side, glass, lancet(1.6, 0.34, [10.5, 11.4]), {
    ...WINDOWS,
    rise: 0,
  });
}

/** A stretch of the stairway, from its top end to its foot. */
interface Flight {
  z: Span;
  floor: Span;
  /** How many windows along each side, and whether they're blank and white. */
  bays: number;
  white: boolean;
}

const STAIR = { x: -11.9, half: 0.78 };

const FLIGHTS: Flight[] = [
  { z: [3.5, 8], floor: [8.95, 8.2], bays: 3, white: false },
  { z: [9.9, 13.8], floor: [7.9, 6], bays: 3, white: true },
  { z: [16, 20.7], floor: [4.7, 1.9], bays: 4, white: true },
];

function flight(b: ModelBuilder, { z, floor, bays, white }: Flight) {
  const long = z[1] - z[0];

  for (const side of [-1, 1]) {
    const x = STAIR.x + side * STAIR.half;

    const e =
      side > 0
        ? new Elevation(b, [x, z[1]], [x, z[0]])
        : new Elevation(b, [x, z[0]], [x, z[1]]);

    // Everything on it slopes with its floor.
    const lift = (u: number) => {
      const t = side > 0 ? 1 - u / long : u / long;

      return floor[0] + (floor[1] - floor[0]) * t;
    };

    const sheet = (points: Span[], v: number) =>
      e.face(
        points.map(([u, y]): Vec => [u, y + lift(u), v]),
        [0, 0, 1]
      );

    b.use(BOARDS);
    sheet(
      [
        [0, -1.5],
        [long, -1.5],
        [long, 2.15],
        [0, 2.15],
      ],
      0
    );

    const wide = long / bays;

    for (let i = 0; i < bays; i++) {
      const [l, r] = [i * wide + 0.14, (i + 1) * wide - 0.14];

      const arch = head({ u: [l, r], y: [0.95, 2.05], rise: 0.42 });

      b.use(white ? PALE : DARK);
      sheet([[l, 0.95], [r, 0.95], ...arch.toReversed()], 0.02);

      if (white) continue;
      b.use(WHITE);

      for (const k of [0, 1 / 3, 2 / 3, 1]) {
        const u = l + (r - l) * k;
        const top = k % 1 ? 1.95 : 1.64;

        sheet(
          [
            [u - 0.035, 0.95],
            [u + 0.035, 0.95],
            [u + 0.035, top],
            [u - 0.035, top],
          ],
          0.04
        );
      }
    }

    // The roof on this side, and the board along its edge.
    const slope = (v: number, y: number): Vec[] => [
      [0, y + lift(0), v],
      [long, y + lift(long), v],
    ];

    b.use(SLATE);
    e.face(
      [...slope(0.32, 2.08), ...slope(-STAIR.half, 3.1).toReversed()],
      [0, 1, 0.9]
    );
    b.use(BARGE);
    e.face(
      [...slope(0.32, 1.94), ...slope(0.32, 2.08).toReversed()],
      [0, 0, 1]
    );
    e.face([...slope(0.32, 1.94), ...slope(0, 2.05).toReversed()], [0, -1, 0]);
  }
}

/** A boarded tower where the stairway turns down again. */
interface Landing {
  z: Span;
  ground: number;
  floor: number;
  eaves: number;
}

const LANDINGS: Landing[] = [
  { z: [8, 9.9], ground: 5.5, floor: 8.15, eaves: 12.2 },
  { z: [13.8, 16], ground: 2.8, floor: 5.6, eaves: 9.65 },
];

function landing(b: ModelBuilder, { z, ground, floor, eaves }: Landing) {
  const half = 1.25;
  const middle = (z[0] + z[1]) / 2;
  const deep = (z[1] - z[0]) / 2;

  const ring = (out: number, y: number): Vec[] =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([m, n]): Vec => [
      STAIR.x + m * (half + out),
      y,
      middle + n * (deep + out),
    ]);

  b.use(BRICK);
  b.loft([ring(-0.03, ground), ring(-0.03, floor)], { caps: false });
  b.use(BOARDS);
  b.loft([ring(0, floor - 0.02), ring(0, eaves)], { caps: false });
  b.use(SLATE);
  b.loft([
    ring(0.42, eaves - 0.08),
    ring(0.42, eaves),
    ring(-0.1, eaves + 0.42),
    ring(0.04 - deep, eaves + 1.8),
  ]);

  // A tall white window on each side that isn't the stairway's.
  for (const side of [-1, 1]) {
    const x = STAIR.x + side * half;

    const e = new Elevation(
      b,
      [x, middle + side * 0.8],
      [x, middle - side * 0.8]
    );

    const hole = lancet(0.8, 0.62, [floor + 1.45, floor + 3.6], 0.45);

    b.use(PALE);
    e.face(
      [
        [hole.u[0], hole.y[0]],
        [hole.u[1], hole.y[0]],
        ...head(hole).toReversed(),
      ].map(([u, y]): Vec => [u, y, 0.03]),
      [0, 0, 1]
    );
  }
}

/** The covered stairway, and the brick gable where it meets the chapel. */
function stairway(b: ModelBuilder) {
  for (const it of FLIGHTS) flight(b, it);

  for (const it of LANDINGS) landing(b, it);

  const e = new Elevation(b, [-13.15, 3.54], [-10.65, 3.54]);
  const gable: Gable = { middle: 1.25, top: 13.12, pitch: 1.04, reach: 1.64 };

  b.use(BRICK);
  e.face(
    [
      [0, 7, 0],
      [2.5, 7, 0],
      [2.5, slopeAt(gable, 2.5) - 0.05, 0],
      [1.25, 13.07, 0],
      [0, slopeAt(gable, 0) - 0.05, 0],
    ],
    [0, 0, 1]
  );
  b.use(BARGE);
  verge(e, gable, { down: 0.24, wide: 0.2, v: 0.52, back: 0.4 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  north(b, glass);
  south(b, glass);
  west(b, glass);
  east(b, glass);
  wing(b, glass);
  stairway(b);

  return { solid: b.build(), glass: glass.build() };
}

export const starOfTheSeaChapel: Civic = {
  id: "starOfTheSeaChapel",
  name: "Our Lady Star of the Sea Convent Chapel, Seatoun",
  osm: 1161060689,
  site: [1752933.3, 5423964.7, 50.8],
  gone: [
    {
      outline: [
        [-13.95, 3.46],
        [-9.95, 3.46],
        [-9.95, 20.72],
        [-13.95, 20.72],
      ],
      high: 14.5,
    },
    {
      outline: [
        [-15.9, -3.95],
        [-14.6, -3.95],
        [-14.6, -1.15],
        [-15.9, -1.15],
      ],
      high: 24,
    },
  ],
  create,
};

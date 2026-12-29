import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import {
  BRONZE,
  curtain,
  DARK_BRONZE,
  downlights,
  ground,
  laid,
  PALE,
  ROOF,
  SHADE,
  sheet,
  sides,
  SOFFIT,
  SPANDREL,
  STONE,
  up,
} from "./bowenParts";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { board, type Look, type PaneBuilder, straight } from "./shapes";

// The way in to 40 and 44 Bowen Street, between the two: a tall hall lined
// with timber, with rings of plants and lamps hung in it, a revolving door at
// each end and a canopy over the street's.
//
// Off the same photos as the buildings (bowen44.ts), and the roof's height off
// the lidar. The number of rings is right and their places aren't measured.

const WEST = [-6.75, 4.4] as const;
const EAST = [0.65, 4.4] as const;
const NORTH_EAST = [1.75, -13.6] as const;
const NORTH_WEST = [-6, -13.9] as const;

const OUTLINE: readonly Place[] = [WEST, EAST, NORTH_EAST, NORTH_WEST];

/** A quarter of a metre up from where it is, to clear the scene's ground. */
const FLOOR = 18.3;
const ROOF_AT = 29.6;
const HEAD = 30.3;

const TIMBER = 0x8e8e8e;
const PAVED = 0x7c7c7c;

const CLEAR: Look = { tone: 0.04, day: 0.4, night: 0.08, mesh: 0 };

function glazed(b: ModelBuilder, glass: PaneBuilder, from: Place, to: Place) {
  const wall = new Elevation(b, from, to);

  const stations = straight(
    wall.place(0.6, 0),
    wall.place(wall.length - 0.4, 0),
    5
  );

  for (let i = 1; i < stations.length; i++)
    for (const [low, high, look] of [
      [20.8, 23.2, CLEAR],
      [23.2, 26.6, CLEAR],
      [26.6, 29.2, CLEAR],
      [29.2, 30.1, SPANDREL],
    ] as const)
      glass.bay(stations[i - 1], stations[i], {
        bay: i,
        off: 0,
        foot: [up(low), up(low)],
        head: [up(high), up(high)],
        sill: up(low),
        rise: high - low,
        lookAt: look,
      });

  // Posts at its ends and beams across it.
  b.use(DARK_BRONZE);

  for (const [l, r] of [
    [0, 0.6],
    [wall.length - 0.4, wall.length],
  ] satisfies Span[])
    wall.block([l, r], [up(FLOOR) - 0.4, up(HEAD)], 0.15, -0.3);

  for (const [low, high] of [
    [20.7, 21.1],
    [26.54, 26.66],
    [29.14, 29.26],
    [30.1, HEAD],
  ])
    wall.block([0, wall.length], [up(low), up(high)], 0.08, -0.15);

  // A drum with the revolving door in it, and a door on each side.
  const middle = wall.length / 2;

  const round = Array.from({ length: 13 }, (_, i): Place => {
    const angle = (i / 12) * Math.PI * 2;

    return wall.place(middle + Math.cos(angle) * 1.6, Math.sin(angle) * 1.6);
  });

  b.use(DARK_BRONZE);

  for (let i = 1; i < round.length; i++)
    board(b, round[i - 1], round[i], [up(20.25), up(20.75)], 0.1);
  sheet(b, round.slice(1), up(20.75), "up");
  sheet(b, round.slice(1), up(20.25), "down");

  for (const [k, angle] of [0, 1, 2, 3].entries()) {
    const turn = (angle * Math.PI) / 2 + 0.4 + k * 0.001;

    board(
      b,
      wall.place(middle, 0),
      wall.place(middle + Math.cos(turn) * 1.5, Math.sin(turn) * 1.5),
      [up(FLOOR), up(FLOOR) + 0.12],
      0.05
    );
    board(
      b,
      wall.place(middle + Math.cos(turn) * 1.44, Math.sin(turn) * 1.44),
      wall.place(middle + Math.cos(turn) * 1.5, Math.sin(turn) * 1.5),
      [up(FLOOR), up(20.25)],
      0.05
    );
  }

  for (const side of [
    [0.75, middle - 1.65],
    [middle + 1.65, wall.length - 0.75],
  ]) {
    const [p, q] = straight(wall.place(side[0], 0), wall.place(side[1], 0), 1);

    glass.bay(p, q, {
      bay: 0,
      off: 0,
      foot: [up(FLOOR), up(FLOOR)],
      head: [up(20.7), up(20.7)],
      sill: up(FLOOR),
      rise: 20.7 - FLOOR,
      lookAt: CLEAR,
    });
  }
}

/** Timber over each side of the hall, in boards that lean out at their foot. */
function balconies(b: ModelBuilder) {
  for (const [p, q, side] of [
    [WEST, NORTH_WEST, 1],
    [EAST, NORTH_EAST, -1],
  ] as const) {
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const long = Math.hypot(dx, dz);
    const out: Place = [(-dz / long) * side, (dx / long) * side];

    const section = (t: number, low: number): Vec[] =>
      [
        [0.02, low + 1.5],
        [0.3, low + 1.5],
        [0.62, low + 0.55],
        [0.42, low],
        [0.02, low],
      ].map(([v, y]) => [
        p[0] + dx * t + out[0] * v,
        up(y),
        p[1] + dz * t + out[1] * v,
      ]);

    b.use(TIMBER, 0x565656);

    for (const low of [21.8, 25.8])
      b.loft([section(0.03, low), section(0.97, low)]);
  }
}

/** A hoop on wires: of lamps, or thick with plants. */
function hoop(
  b: ModelBuilder,
  [x, z]: Place,
  height: number,
  radius: number,
  planted: boolean
) {
  const parts = 14;

  const ring = (i: number): Vec[] => {
    const angle = (i / parts) * Math.PI * 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const lump = planted ? 0.3 + 0.16 * Math.sin(i * 5.3) : 0.035;
    const drop = planted ? 0.75 + 0.45 * Math.sin(i * 3.1 + x) : 0.07;

    return [
      [radius - lump, 0],
      [radius + lump, 0],
      [radius + lump * 0.7, -drop],
      [radius - lump * 0.7, -drop],
    ].map(([r, y]) => [x + cos * r, up(height) + y, z + sin * r]);
  };

  b.use(planted ? 0x4a4a4a : PALE, planted ? 0x161616 : 0xffffff);
  b.loft(
    Array.from({ length: parts + 1 }, (_, i) => ring(i % parts)),
    { caps: false }
  );
}

/** Where the canopy goes, out from the hall to a front along the street. */
const CANOPY: readonly Place[] = [
  WEST,
  [-7.6, 7.2],
  [-8.5, 8.7],
  [-8.35, 9.7],
  [-1.7, 17.4],
  [-0.9, 17.75],
  [-0.25, 17.2],
  [0.2, 12.5],
  EAST,
];

const FASCIA = [21.25, 22.3] as const;

function canopy(b: ModelBuilder, glass: PaneBuilder) {
  const [low, high] = [up(FASCIA[0]), up(FASCIA[1])];
  b.use(BRONZE);

  for (let i = 1; i < CANOPY.length; i++)
    board(b, CANOPY[i - 1], CANOPY[i], [low, high], 0.16);

  // Beams across, and glass over them with a woven pattern in it.
  const front = new Elevation(b, CANOPY[3], CANOPY[4]);

  /** Where a line back from the street's edge meets the hall. */
  const back = (u: number): Place => {
    const [x] = front.place(u, 0);

    return [Math.min(Math.max(x + 1.6, WEST[0] + 0.3), EAST[0] - 0.3), 4.4];
  };

  b.use(DARK_BRONZE);

  for (let u = 0.8; u < front.length; u += 1.9)
    board(b, front.place(u, 0), back(u), [low + 0.35, high - 0.25], 0.12);

  const top = high - 0.2;
  b.use(0x7c7c7c);
  sheet(b, CANOPY, top, "up");
  b.use(0x606060, 0x303030);
  sheet(b, CANOPY, top - 0.03, "down");

  // Its strands, both ways, as far as the canopy's edges.
  b.use(0xb8b8b8);

  for (let i = 0; i < 9; i++)
    for (const lean of [-1, 1]) {
      const z = 4.9 + i * 1.25;

      const [l, r]: [number, number] = [
        Math.max(-6.9, -6.9 + (z - 8.6) * 0.86),
        0.1 - Math.max(z - 12, 0) * 0.04,
      ];

      if (r - l < 1.6) continue;
      const [p, q] = lean > 0 ? [l, r] : [r, l];
      const reach = Math.min(1.25 * 1.6, 17 - z);

      b.quad(
        [(l + r) / 2, top - 1, z],
        [p, top + 0.02, z],
        [q, top + 0.02, z + reach],
        [q, top + 0.02, z + reach + 0.12],
        [p, top + 0.02, z + 0.12]
      );
    }

  b.use(PALE, 0xffffff);
  front.letters("40 & 44 BOWEN", [5, up(21.55), 0.1], 0.44, {
    weight: 0.2,
    depth: 0.06,
    flat: true,
  });

  // The post that holds its west end.
  b.use(DARK_BRONZE);
  const [x, z] = [-7.5, 7.4];
  b.cylinder([x, ground(17.2), z], [x, low, z], 0.14);

  // The café's glass, down the side of number 40 from the street.
  const side = new Elevation(b, EAST, [1, 12.4]);
  curtain(side, glass, [0, side.length], [18.05, 21.5], { pane: 1.6 });
}

/** Paving from the doors to the street, on the ground as the scene has it. */
const PAVING = (
  [
    [4.4, -6.75, 0.5, 0.65, 0.5],
    [7.4, -8.6, 0.42, 0.75, 0.48],
    [11, -9.3, 0.32, 0.85, 0.4],
    [15, -5.2, 0.16, 0.8, 0.17],
    [17.3, -2.9, -0.15, 0.75, -0.2],
    [19.3, -0.9, -0.62, 0.6, -0.64],
  ] as const
).map(([z, l, left, r, right]): [Vec, Vec] => [
  [l, left, z],
  [r, right, z],
]);

export function atrium(b: ModelBuilder, glass: PaneBuilder) {
  glazed(b, glass, WEST, EAST);
  glazed(b, glass, NORTH_EAST, NORTH_WEST);

  b.use(STONE, 0x303030);
  sheet(b, OUTLINE, up(FLOOR), "up");
  b.use(SHADE);
  sides(b, OUTLINE, [ground(15.6), up(FLOOR)]);
  b.use(ROOF);
  sheet(b, OUTLINE, up(ROOF_AT), "up");
  b.use(TIMBER, 0x4c4c4c);
  sheet(b, OUTLINE, up(29.2), "down");
  b.use(SOFFIT);
  downlights(b, [-3, 3], [-2, -12.6], up(29.2), 2.6);
  balconies(b);

  for (const [place, height, planted] of [
    [[-4.9, 1.6], 26.2, false],
    [[-1.4, 0.4], 25.4, true],
    [[-4.4, -2.6], 25.8, true],
    [[-0.9, -4.2], 26.6, false],
    [[-3.9, -7], 26.3, false],
    [[-0.6, -8.8], 25.5, true],
  ] satisfies [Place, number, boolean][])
    hoop(b, place, height, 1.15, planted);

  // Where people wait for the lifts.
  b.use(TIMBER, 0x505050);
  b.box([-1.6, up(FLOOR), -3.4], [-0.6, up(FLOOR) + 1.1, -0.2]);

  canopy(b, glass);
  b.use(PAVED);
  laid(b, PAVING, 0.7);
}

import type { Plan } from "../../../../src/components/scene/port/wharfPlan";

// Freyberg Beach's plan, for everything that's drawn off it: the models
// (../monuments/freyberg*.ts), the paving (./paving.ts), the ground cut away
// under them (../terrain.ts) and the parked cars. Isthmus laid out the headland,
// the walkway and the beach. In metres east and north of the waterfront's
// origin, traced off LINZ's aerial photo of 2025, and heights off its lidar.

/** Something set out on its own bearing: `u` along it, `v` to its left. */
export type Turned = (u: number, v: number) => Plan;

/** One that starts `at` a place and runs `degrees` anticlockwise from east. */
export function turned([e, n]: Plan, degrees: number): Turned {
  const angle = (degrees * Math.PI) / 180;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];

  return (u, v) => [e + u * c - v * s, n + u * s + v * c];
}

const box = (
  at: Turned,
  [u0, u1]: readonly [number, number],
  [v0, v1]: readonly [number, number]
): Plan[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];

/** The wharf and the walkway, from its far end in to Oriental Parade. */
export const WALK = turned([842.3, -467], -62.4);

/** Where the piles stop, the boards do, and the ramp's at the street. */
export const WALK_ENDS = { shore: 56, boards: 111.2, street: 135.8 };

/** Its deck, and the footpath at the top of the ramp. */
export const DECK = 1.65;
export const STREET = 3.26;

/** How high it is along there. */
export function walkLevel(u: number) {
  const { boards, street } = WALK_ENDS;
  const t = Math.min(Math.max((u - boards) / (street - boards), 0), 1);

  return DECK + (STREET - DECK) * t;
}

/** Its edges, `v` at each `u`: the harbour's side, then the beach's. */
const WEST: [u: number, v: number][] = [
  [0, 0.35],
  [28, 0.55],
  [50, 0.8],
  [56, 0.9],
  [136, 0.95],
];

const EAST: [u: number, v: number][] = [
  [0, 6.25],
  [20, 6.4],
  [30, 6.75],
  [45, 7],
  [112, 7.2],
  [136, 7.3],
];

const across = (table: [number, number][], u: number) => {
  const i = Math.max(
    1,
    table.findIndex(([own]) => own >= u)
  );

  const [[a, low], [b, high]] = [table[i - 1], table[i]];

  return low + ((high - low) * (u - a)) / (b - a);
};

/** Each side of it at `u`, that far in from its edges. */
export const walkSides = (u: number, inset = 0) =>
  [across(WEST, u) + inset, across(EAST, u) - inset] as const;

/** The walkway's outline from one place along it to another. */
export function walkRing(from: number, to: number, inset = 0): Plan[] {
  const stops = [
    from,
    ...[...WEST, ...EAST]
      .flatMap(([u]) => (u > from + 0.1 && u < to - 0.1 ? [u] : []))
      .toSorted((a, b) => a - b),
    to,
  ];

  return [
    ...stops.map((u) => WALK(u, walkSides(u, inset)[0])),
    ...stops.toReversed().map((u) => WALK(u, walkSides(u, inset)[1])),
  ];
}

/** The headland, whose slabs are all square to each other. */
export const HEADLAND = turned([870, -482], -6.3);

type Slab = [
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  height: number,
  foot?: number,
];

/** The headland's slabs. The lowest are under water but at low tide. */
// prettier-ignore
export const SLABS: Slab[] = [
  // The top of the steps, and down from there to the north and the west.
  [8.8, 13.7, 4.2, 5.9, 2.28], [13.7, 16.8, 4.2, 5.9, 1.8],
  [5.7, 8.8, 4.2, 5.9, 2.06],
  [5.7, 12.1, 5.9, 7.4, 1.56], [12.1, 13.7, 5.9, 7.4, 1.77], [13.7, 15.3, 5.9, 7.4, 1.3],
  [7.2, 8.8, 2.6, 4.2, 2.05], [8.8, 11.9, 2.6, 4.2, 1.78],
  [11.9, 13.6, 2.6, 4.2, 2.03], [13.6, 15.2, 2.6, 4.2, 1.55],
  [2.5, 5.6, 2.6, 4.2, 1.8], [5.6, 7.2, 2.6, 4.2, 1.55],
  [0.9, 2.5, 2.6, 4.2, 1.3], [-0.7, 0.9, 2.6, 4.2, 0.95],
  [4.1, 5.7, 4.2, 5.8, 1.33], [2.6, 4.1, 4.2, 5.8, 1.1],
  [0.8, 2.6, 4.2, 5.8, 0.9], [-0.7, 0.8, 4.2, 5.8, 0.63],
  [4.1, 5.7, 5.8, 7.4, 1.1], [0.8, 4.1, 5.8, 7.4, 0.6], [-2.3, 0.8, 4.2, 7.6, 0.35],
  [8.8, 10.4, 7.4, 9, 0.98], [10.4, 16.9, 7.4, 9, 1.04], [4.1, 8.8, 7.4, 9, 0.55],
  [10, 17, 9, 10.6, 0.55], [4.6, 10, 9, 10.6, 0.3], [0.9, 4.1, 7.4, 9.2, 0.25],
  [15.3, 16.9, 5.9, 7.4, 1.03], [16.9, 18.4, 2.7, 7.4, 1.07],
  [16.9, 18.4, 7.4, 9, 0.42], [16.9, 18.4, 9, 10.6, 0.58], [18.4, 19.9, 3.4, 9.6, 0.32],
  // The walk behind them, and the long seats round the sand.
  [-0.7, 15.2, 1, 2.6, 1.06], [15.2, 16.8, 1, 4.2, 1.05],
  [-1, 7.4, -0.65, 1, 1.56], [7.4, 12.1, -0.65, 1, 1.27],
  [-1, 0.85, -5.5, -0.65, 1.56], [-1, 0.6, -8.6, -5.5, 1.3],
  [-2.45, -1, -13, 2.7, 1.07], [-1, -0.7, 1, 2.7, 1.07],
  // Down the side that faces Oriental Bay.
  [12.1, 13.6, -13.4, 1, 1.08], [13.6, 15.2, -8, 1, 0.8],
  [13.6, 15.2, -14.8, -8, 0.6], [11.9, 13.5, -16.7, -13.45, 1.1],
  [13.5, 15.1, -16.7, -14.8, 1.09], [15.1, 16.6, -14.8, -8.6, 0.52],
  [15.1, 16.5, -19.8, -14.8, 1.09], [15.1, 19.7, -21.4, -19.8, 1.09],
  [15, 16.5, -34.4, -21.4, 1.16], [16.5, 18.1, -29.4, -25, 1.12],
  [16.5, 18.1, -25, -21.4, 0.87], [16.5, 19.6, -32.7, -29.4, 1.16],
  [16.5, 18.1, -34.4, -32.7, 1.16],
  // Awash.
  [15.2, 19.9, -8.6, -7, 0.4], [16.6, 18.2, -12.8, -8.6, 0.36],
  [15.2, 17, -0.6, 1, 0.3], [18.1, 19.6, -27.9, -21.4, 0.34],
  [18.2, 19.9, -18.3, -16.6, 0.34], [19.8, 21.4, -12, -9.8, 0.28],
  [16.5, 18.2, -19.8, -12.8, 0.05], [15.2, 16.6, -7, -0.6, 0.05],
];

/** The sand the headland holds, which runs down to the beach. */
export const SAND: Plan[] = [
  HEADLAND(0.6, -0.6),
  HEADLAND(12.4, -0.6),
  HEADLAND(12.4, -16.6),
  HEADLAND(15.3, -16.6),
  HEADLAND(15.3, -38.6),
  WALK(62, 7.05),
  WALK(50, 7),
  WALK(49.6, 8.9),
  WALK(35, 9),
  // Up against the slabs there.
  HEADLAND(-2.45, -12.9),
  HEADLAND(-0.98, -12.9),
  HEADLAND(-0.98, -8.55),
  HEADLAND(0.62, -8.55),
];

/** Higher as it nears the beach, by how far down the headland. */
export const sandLevel = ([e, n]: Plan) => {
  const [a, b] = HEADLAND(0, 0);
  const [c, d] = HEADLAND(0, -1);
  const down = (e - a) * (c - a) + (n - b) * (d - b);

  return 1.07 + 0.09 * Math.min(Math.max((down - 18) / 14, 0), 1);
};

/** The path between the car park and the rocks, west to east: its middle. */
export const SHORE_PATH: Plan[] = [
  [808.7, -548.7],
  [822, -541.7],
  [840, -531.3],
  [854, -523.6],
  [869.4, -515.9],
];

/** The kiosk and its toilets, under one roof beside the walkway. */
export const KIOSK = turned([887.5, -551.2], -62.4);

/** What they and the yard in front of them stand on. */
export const YARD = 1.1;

/** The pool's hall, along its north end. */
export const POOL = turned([838, -553], 28.6);

/** Where a car's parked: the middle of the bay, and the way it points. */
interface Bay {
  at: Plan;
  /** Degrees anticlockwise from east. */
  turn: number;
  /** Whether the photo has a car there. */
  taken: boolean;
}

interface Row {
  /** The first one's middle, by the pool's end. */
  from: [u: number, v: number];
  /** From there to the next. */
  step: [u: number, v: number];
  /** From the pool's end. */
  turn: number;
  /** Who's in, in order. */
  cars: string;
}

// prettier-ignore
const ROWS: Row[] = [
  // Along the shore, and across the way from it by the lawn.
  { from: [-20.6, 14.3], step: [2.47, 0], turn: 90, cars: "xxxxxxxxxxx" },
  { from: [-20.6, 1.1], step: [2.5, 0], turn: 90, cars: "xxxxxxxxxxx" },
  { from: [19.1, 13.8], step: [2.75, 0], turn: 90, cars: "xx" },
  // By the glass.
  { from: [8.6, -3.4], step: [0, -2.62], turn: -28, cars: "xxxxxxxx.xxxxxxxxx" },
  // Nose to nose down the middle.
  { from: [19.4, -14.6], step: [0.06, -2.76], turn: 27, cars: "xxxxx.xxxx" },
  { from: [23.7, -12], step: [0.06, -2.76], turn: 27, cars: "xxxxxx..xxx" },
  // By the kiosk.
  { from: [34.4, 12.2], step: [0, -2.55], turn: 0, cars: "xxxx" },
  { from: [34.2, -8.7], step: [0.13, -2.78], turn: -28, cars: "xxxxxxxx.xxxx" },
];

const bay = ({ from, step }: Row, i: number) =>
  POOL(from[0] + step[0] * i, from[1] + step[1] * i);

export const BAYS: Bay[] = ROWS.flatMap((row) =>
  Array.from(row.cars, (own, i) => ({
    at: bay(row, i),
    turn: row.turn + 28.6,
    taken: own === "x",
  }))
);

/** What's painted between them, and past the first and the last. */
export const BAY_LINES: [Plan, Plan][] = ROWS.flatMap((row) => {
  const angle = ((row.turn + 28.6) * Math.PI) / 180;
  const [x, y] = [Math.cos(angle) * 2.45, Math.sin(angle) * 2.45];

  return Array.from({ length: row.cars.length + 1 }, (_, i): [Plan, Plan] => {
    const [e, n] = bay(row, i - 0.5);

    return [
      [e - x, n - y],
      [e + x, n + y],
    ];
  });
});

/** All of the ground here that's laid out afresh, and nobody else's. */
export const GROUNDS: Plan[] = [
  [804, -551],
  [840, -460],
  [896, -460],
  [896, -522],
  [946, -556],
  [912, -581],
  [905.5, -587.4],
  [874, -603],
  [846, -556],
  [821, -571],
];

/** What the models stand on instead of the ground: convex, and how deep. */
export const CUT: { ring: Plan[]; floor: number }[] = [
  // The slabs go down into the sea, with nothing behind them.
  { ring: box(HEADLAND, [-3.6, 22], [-33, 12]), floor: -2.6 },
  // Under the boards and the ramp, in from their edges.
  ...[
    [54, 84],
    [84, 111],
    [111, 122],
    [122, 131],
  ].map(([from, to]) => ({
    ring: [from, to].flatMap((u, i) => {
      const [west, east] = walkSides(u, 1);
      const ends = [WALK(u, west), WALK(u, east)];

      return i ? ends.toReversed() : ends;
    }),
    floor: walkLevel(from) - 0.5,
  })),
];

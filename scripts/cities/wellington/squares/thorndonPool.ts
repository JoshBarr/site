import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { EDGE, edging, ground, IRON, laid, rod, round } from "./stationParts";

// Thorndon's summer pool, sunk between its banks behind Murphy Street, and the
// netball posts on the school's court over the lane from it.
//
// The pool's outline is OpenStreetMap's. Its lanes, the terraces down to it,
// the tables and the court are off the council's aerial photo of 2025, which is
// all there is to go on. The terrain's smoothed across the pool, so the water's
// a little higher than it is, to lie clear of the ground at its edges.
//
// Guessed: how high each terrace is, which is the climb from the water to the
// ground behind shared between the four of them, and the shape of the tables.

/** The pool's corners: north-west, north-east, south-east, south-west. */
const POOL: [Plan, Plan, Plan, Plan] = [
  [51.8, 1251.5],
  [63.2, 1256.1],
  [74.8, 1227.7],
  [63.4, 1223.1],
];

const MIDDLE: Plan = [64, 1241];

/** Metres over the sea: the water, and the concrete round it. */
const WATER = 12.42;
const SIDE = 12.48;

const LENGTH = 30.7;
const WIDTH = 12.3;

/** From the north-west corner: how far down it, and how far across, m. */
const at = (down: number, across: number): Plan => [
  POOL[0][0] + 0.378 * down + 0.928 * across,
  POOL[0][1] - 0.926 * down + 0.374 * across,
];

const box = (down: [number, number], across: [number, number]): Plan[] => [
  at(down[0], across[0]),
  at(down[0], across[1]),
  at(down[1], across[1]),
  at(down[1], across[0]),
];

/** How many steps there are to sit on, and how deep each is, m. */
const TERRACES = 4;
const DEEP = 0.75;

/** An eight-sided table with its bench all the way round. */
function table(s: Shore, p: Plan) {
  const h = ground(p);

  const ring = (r: number, up: number) =>
    round(p, r, 8).map((q) => s.at(q, h, up));

  s.use(0x8c8c8c);
  s.b.loft([ring(0.14, 0), ring(0.14, 0.72)]);
  s.b.loft([ring(0.62, 0.7), ring(0.62, 0.77)]);
  const seat = round(p, 1.05, 8);
  edging(s, [...seat, seat[0]], { wide: [-0.17, 0.17], tall: 0.45, sunk: 0.1 });
}

export const thorndonSummerPool: Monument = {
  id: "thorndonPool",
  name: "Thorndon's summer pool",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const [north, south] = [-0.9, LENGTH + 4];
    const [west, east] = [-1.9, WIDTH + 1.7];

    // Concrete round all four sides, and the lip of the pool.
    for (const ring of [
      box([north, 0], [west, east]),
      box([LENGTH, south], [west, east]),
      box([0, LENGTH], [west, 0]),
      box([0, LENGTH], [WIDTH, east]),
    ])
      s.deck(ring, SIDE, { foot: 11.2, side: 0x5a5a5a }, 0x5e5e5e);

    for (const [from, to] of [
      [at(0, 0), at(0, WIDTH)],
      [at(0, WIDTH), at(LENGTH, WIDTH)],
      [at(LENGTH, WIDTH), at(LENGTH, 0)],
      [at(LENGTH, 0), at(0, 0)],
    ])
      s.use(0x868686).bar(
        [from, to],
        [0, 0.3],
        [() => 12.2, () => SIDE],
        [0, 0.05]
      );

    s.deck(box([0, LENGTH], [0, WIDTH]), WATER, {}, 0x747474);
    s.use(0x464646);

    // A dark line down the middle of each lane, and across short of the ends.
    for (let lane = 0; lane < 5; lane++) {
      const across = 1.9 + lane * 2.1;
      s.deck(box([2.4, LENGTH - 2.4], [across - 0.1, across + 0.1]), WATER, {
        up: 0.02,
      });
    }

    for (const down of [2.3, LENGTH - 2.5])
      s.deck(box([down, down + 0.2], [0.3, WIDTH - 0.3]), WATER, { up: 0.025 });

    // The terraces to sit on, slats on concrete, up to the ground behind.
    const foot = [at(-0.5, WIDTH + 0.9), at(LENGTH - 1.5, WIDTH + 0.9)];

    for (let i = 0; i < TERRACES; i++) {
      const line = beside(foot, -DEEP * i);
      const top = () => SIDE + 0.52 + i * 0.34;
      s.use(0x707070).bar(line, [-DEEP, 0], [() => 11.4, top]);

      for (const k of [0.1, 0.38])
        s.use(0x565656).bar(line, [-k - 0.24, -k], [top, top], [0, 0.05]);
    }

    for (const p of [
      [75.6, 1257.8],
      [73.3, 1255.3],
      [78.4, 1255.7],
    ] as const)
      table(s, [...p]);

    // A spa pool, up on the flat.
    const tub: Plan = [81.6, 1246.5];
    s.use(0x9c9c9c).post(tub, ground(tub) - 0.2, 1, 2.3, [0.38, -0.92]);
    s.use(0x7a7a7a).post(tub, ground(tub) - 0.2, 1.02, 1.7, [0.38, -0.92]);

    return s.build();
  },
};

/** The court's ends, where its posts are. */
const ENDS: [Plan, Plan] = [
  [68.1, 1192.5],
  [95.6, 1204.9],
];

const COURT = between(...ENDS, 0.5);

export const schoolCourt: Monument = {
  id: "thorndonSchoolCourt",
  name: "Thorndon School's netball posts",
  site: Shore.site(COURT),
  create() {
    const s = new Shore(COURT);

    for (const [i, p] of ENDS.entries()) {
      const h = ground(p);
      const way = i ? -1 : 1;
      const out: Plan = [p[0] + way * 0.35, p[1] + way * 0.16];

      rod(s.use(IRON), [s.at(p, h, -0.1), s.at(p, h, 3.05)], 0.045, 6);
      const hoop = round(out, 0.19, 8).map((q) => s.at(q, h, 3.05));
      hoop.forEach((q, k) => s.beam(q, hoop[(k + 1) % 8], 0.02));
      s.beam(s.at(p, h, 3.05), hoop[i ? 0 : 4], 0.03);
      laid(s.use(EDGE), round(p, 0.3, 8), 0.1);
    }

    return s.build();
  },
};

export const thorndonPool: Monument[] = [thorndonSummerPool, schoolCourt];

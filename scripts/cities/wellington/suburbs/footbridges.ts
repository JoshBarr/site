import { readFileSync } from "node:fs";
import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, spaced } from "../monuments/shore";
import { HERE } from "./plans";
import type { Suburb } from "./where";

// The footbridges on the suburbs' tracks, one sort for all of them: planks on
// two beams from bank to bank, and a rail each side of one that's long or high.
// Where they are is OpenStreetMap's (footbridges.py). The ones that show in the
// council's aerial photo are traced, in the suburbs' own models.ts.

const PLANKS = 0x707070;
const BEAM = 0x4c4c4c;
const RAIL = 0x646464;

/** What's the same for all of them, m. */
const THICK = 0.08;
const DEEP = 0.3;
const POST = 0.07;
const TALL = 1.05;

/** Its deck's this far over the banks, and a boardwalk over the ground, m. */
const OVER = 0.06;
const BOARDS = 0.3;

/** The top of a bank's within this much of a bridge's end, m. */
const BANK = [0, 0.7, 1.4];

/** Between places along one that its height is found at, and its posts, m. */
const STEP = 2.5;
const POSTS = 1.8;

/** One that's longer than this, or this far over the ground, has rails, m. */
const LONG = 5;
const HIGH = 1;

type Height = (place: Plan) => Promise<number>;

type Row = [wide: number, boardwalk: boolean, path: Plan[]];

const BRIDGES: Partial<Record<Suburb, Row[]>> = JSON.parse(
  readFileSync(HERE + "footbridges.json", "utf8")
);

export const footbridgesIn = (suburb: Suburb) => BRIDGES[suburb] ?? [];

const far = ([a, b]: Plan, [c, d]: Plan) => Math.hypot(c - a, d - b);

/**
 * How high a deck is at each place along it: straight from bank to bank, or from
 * one rise in the ground to the next if they'd come through it.
 */
export function decked(along: number[], ground: number[]): number[] {
  const last = along.length - 1;
  const held = [0];

  while (held.at(-1)! < last) {
    const i = held.at(-1)!;
    let next = last;
    let steepest = -Infinity;

    for (let j = i + 1; j <= last; j++) {
      const slope = (ground[j] - ground[i]) / (along[j] - along[i]);

      if (slope >= steepest) [next, steepest] = [j, slope];
    }

    held.push(next);
  }

  return along.map((at, i) => {
    const k = Math.max(
      held.findIndex((own) => own >= i),
      1
    );

    const [a, b] = [held[k - 1], held[k]];
    const t = (at - along[a]) / (along[b] - along[a]);

    return ground[a] + (ground[b] - ground[a]) * t;
  });
}

/** `height` is the ground's, as it's drawn. */
export async function footbridge(
  b: ModelBuilder,
  [wide, boardwalk, line]: Row,
  height: Height
) {
  const path = line.flatMap((p, i) =>
    i ? spaced([line[i - 1], p], STEP).slice(1) : [p]
  );

  const along = path.map((_, i) =>
    path.slice(1, i + 1).reduce((sum, p, k) => sum + far(path[k], p), 0)
  );

  const last = path.length - 1;
  const ground = await Promise.all(path.map(height));

  /** The top of the bank at one end, going away from the place next to it. */
  const bank = async (end: number, next: number) => {
    const long = far(path[end], path[next]);

    const heights = BANK.map((out) =>
      height(between(path[next], path[end], 1 + out / long))
    );

    return Math.max(...(await Promise.all(heights)));
  };

  const banks = [
    await bank(0, 1),
    ...ground.slice(1, -1),
    await bank(last, last - 1),
  ];

  const top = boardwalk
    ? ground.map((h) => h + BOARDS)
    : decked(along, banks).map((h) => h + OVER);

  /** Something square in section along it: how far to its right, and how far
   * down from the deck. */
  const bar = (left: number, right: number, under: number, over: number) => {
    const [a, c] = [beside(path, left), beside(path, right)];

    b.loft(
      path.map((_, i): Vec[] => [
        [a[i][0], top[i] + under, -a[i][1]],
        [a[i][0], top[i] + over, -a[i][1]],
        [c[i][0], top[i] + over, -c[i][1]],
        [c[i][0], top[i] + under, -c[i][1]],
      ])
    );
  };

  const half = wide / 2;
  b.use(PLANKS);
  bar(-half, half, -THICK, 0);
  b.use(BEAM);

  for (const across of [-half + 0.2, half - 0.2])
    bar(across - 0.07, across + 0.07, -DEEP, -THICK);

  const drop = Math.max(...top.map((h, i) => h - ground[i]));

  if (drop < HIGH && (along[last] < LONG || boardwalk)) return;
  b.use(RAIL);

  for (const side of [-1, 1]) {
    const across = side * (half - POST / 2);

    for (const up of [0.5, TALL])
      bar(across - POST / 2, across + POST / 2, up - POST, up);

    const posts = beside(path, across);

    for (let i = 0; i < last; i++) {
      const count = Math.max(1, Math.round((along[i + 1] - along[i]) / POSTS));

      for (let k = i ? 1 : 0; k <= count; k++) {
        const t = k / count;
        const [e, n] = between(posts[i], posts[i + 1], t);
        const y = top[i] + (top[i + 1] - top[i]) * t;
        const r = POST / 2;
        b.box([e - r, y - DEEP, -n - r], [e + r, y + TALL, -n + r]);
      }
    }
  }
}

// Finds the council's models of roads and railways. Its 3D city has bridges,
// ramps and the embankments up to them as buildings: slabs with a roof at the
// road's level, or the rails'. The scene lays its own roads, tracks and decks
// there, so the two fight over which is in front, or the slab hides the road.
// The building bake leaves out what this lists
// (../buildings/road_structures.mjs).
//
//   npx jiti scripts/placement/structures.ts [--check]
//
// Run it after the buildings or streets steps. Writes road_structures.json
// beside the building scripts: each model's box, x and z in the scene's metres.
import { readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { createGroundSampler } from "../lib/geo.mjs";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { EXTRA_SIZE } from "../../src/components/scene/buildings/decode";
import {
  CELL,
  FULL_SURVEY,
  NONE,
  Plan,
  nearest,
  railway,
  roads,
  squares,
  tilesOver,
  type Tile,
} from "./drawn";
import { inParts } from "./parts";

const OUT = "scripts/buildings/road_structures.json";

/** A roof from this far under a road or the rails to this far over's theirs, m. */
const UNDER = 2.5;
const OVER = 1.5;

/** Roof no further than this above the ground is an embankment's, m. */
const LOW = 4;

/** Less of a road's than this is a house with a kerb through its corner, m2. */
const LEAST = 20;

/** This much of a model is at a road's level or on the ground, if it's one. */
const SHARE = 0.6;

/** And where a road crosses it, it's at the road's level this often. */
const LEVEL = 0.5;

/** Or it's nowhere taller than LOW, but for this much, and hides this much road, m2. */
const TALL = 0.1;
const HIDDEN = 100;

/**
 * The squares the council's survey is in: west, north, east and south, past
 * which buildings are mapped footprints and none are roads.
 */
const COUNCIL = [-8, -16, 7, 6];

/** The ground is looked up on every so many cells each way. */
const STRIDE = 6;

interface Tally {
  area: number;
  on: number;
  above: number;
  below: number;
  flat: number;
  tall: number;
}

/** A model's name and box, and what's under and over it. */
type Found = [string, Tally];

const none = (): Tally => ({
  area: 0,
  on: 0,
  above: 0,
  below: 0,
  flat: 0,
  tall: 0,
});

type Data = Tile["data"];

/** The seeds of what has any roof over a road. */
function crossed(
  plan: Plan,
  { index, position, extra, near }: Data,
  high: Float32Array
) {
  const seeds = new Set<number>();
  const end = near ?? index.length;

  for (let i = 0; i < end; i += 3) {
    const seed = extra[index[i] * EXTRA_SIZE + 1];

    if (seeds.has(seed)) continue;
    plan.triangle(position, index[i], index[i + 1], index[i + 2], (cell) => {
      if (high[cell] !== NONE) seeds.add(seed);
    });
  }

  return seeds;
}

/** Triangles with one of `seeds` that share a corner, seen from above. */
function pieces({ index, position, extra, near }: Data, seeds: Set<number>) {
  const ids = new Map<string, number>();
  const parent: number[] = [];

  const find = (a: number) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];

    return a;
  };

  const corner = (v: number) => {
    const key = [
      extra[v * EXTRA_SIZE + 1],
      Math.round(position[v * 3] * 4),
      Math.round(position[v * 3 + 2] * 4),
    ].join();

    let id = ids.get(key);

    if (id === undefined) {
      id = parent.length;
      ids.set(key, id);
      parent.push(id);
    }

    return id;
  };

  const end = near ?? index.length;
  const first: [number, number][] = [];

  for (let i = 0; i < end; i += 3) {
    if (!seeds.has(extra[index[i] * EXTRA_SIZE + 1])) continue;
    const [a, b, c] = [0, 1, 2].map((k) => corner(index[i + k]));
    parent[find(a)] = find(b);
    parent[find(b)] = find(c);
    first.push([a, i]);
  }

  const found = new Map<number, number[]>();

  for (const [a, i] of first) {
    const id = find(a);
    const own = found.get(id);

    if (own) own.push(i);
    else found.set(id, [i]);
  }

  return [...found.values()];
}

async function look(mine: [number, number][]): Promise<Found[]> {
  const { groundHeight, manifest } =
    await createGroundSampler("public/terrain");

  const [east, north] = manifest.origin;
  const tallies = new Map<string, Tally>();

  for (const [x, z] of mine) {
    const plan = new Plan(x, z);
    const { high, low } = await roads(plan);
    railway(plan, { high, low });

    if (!high.some((y) => y !== NONE)) continue;

    for (const { key, data } of await tilesOver(plan, FULL_SURVEY)) {
      const { index, position } = data;

      for (const triangles of pieces(data, crossed(plan, data, high))) {
        const box = [Infinity, Infinity, -Infinity, -Infinity];
        const top = new Map<number, number>();
        let over = false;

        for (const i of triangles) {
          for (const v of [index[i], index[i + 1], index[i + 2]]) {
            const [px, pz] = [position[v * 3], position[v * 3 + 2]];
            box[0] = Math.min(box[0], px);
            box[1] = Math.min(box[1], pz);
            box[2] = Math.max(box[2], px);
            box[3] = Math.max(box[3], pz);
          }

          plan.triangle(
            position,
            index[i],
            index[i + 1],
            index[i + 2],
            (cell, y) => {
              if (y > (top.get(cell) ?? NONE)) top.set(cell, y);
              over ||= high[cell] !== NONE;
            }
          );
        }

        if (!over) continue;
        const name = [key, ...box.map((v) => v.toFixed(1))].join();
        const tally = tallies.get(name) ?? none();
        tallies.set(name, tally);

        for (const [cell, y] of top) {
          tally.area++;
          const road = nearest({ high, low }, cell, y);

          if (road !== NONE) {
            const up = y - road;

            if (up <= OVER && up >= -UNDER) {
              tally.on++;
              continue;
            }

            if (up > OVER) tally.above++;
            else tally.below++;
          }

          const [i, j] = [cell % plan.cells, Math.floor(cell / plan.cells)];

          if (i % STRIDE || j % STRIDE) continue;

          const ground = await groundHeight(
            east + plan.minX + (i + 0.5) * CELL,
            north - plan.minZ - (j + 0.5) * CELL
          );

          const tall = y - (ground ?? 0) * VERTICAL_SCALE > LOW;
          tally[tall ? "tall" : "flat"] += STRIDE * STRIDE;
        }
      }
    }
  }

  return [...tallies];
}

/** Whether a model's a road's, by what's under and over it, in cells. */
function isRoad({ area, on, above, below, flat, tall }: Tally) {
  const m2 = CELL * CELL;

  return (
    (on * m2 >= LEAST &&
      on + flat >= SHARE * area &&
      on >= LEVEL * (on + above + below)) ||
    (above * m2 >= HIDDEN && tall <= TALL * area)
  );
}

function gather(parts: Found[][]) {
  const all = new Map<string, Tally>();

  for (const [name, tally] of parts.flat()) {
    const own = all.get(name) ?? none();
    own.area += tally.area;
    own.on += tally.on;
    own.above += tally.above;
    own.below += tally.below;
    own.flat += tally.flat;
    own.tall += tally.tall;
    all.set(name, own);
  }

  const boxes = [...all]
    .flatMap(([name, tally]) =>
      isRoad(tally) ? [name.split(",").slice(1).map(Number)] : []
    )
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const text =
    "[\n" +
    boxes.map((box) => "  [" + box.join(", ") + "]").join(",\n") +
    "\n]\n";

  if (!process.argv.includes("--check")) writeFileSync(OUT, text);
  else if (!isDeepStrictEqual(JSON.parse(readFileSync(OUT, "utf8")), boxes))
    throw Error(
      "The models of roads have changed. Run npx jiti scripts/placement/structures.ts"
    );

  console.log(boxes.length, "models of roads");
}

const surveyed = () =>
  squares().filter(
    ([x, z]) =>
      x >= COUNCIL[0] && z >= COUNCIL[1] && x <= COUNCIL[2] && z <= COUNCIL[3]
  );

void inParts(import.meta.filename, surveyed, look, gather);

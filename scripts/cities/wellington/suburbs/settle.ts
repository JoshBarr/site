// Stands the suburbs' stairs and street furniture (collect.py), and the steps
// in their parks' plans, on what the scene draws, as ../street/settle.ts does
// the centre's.
//
//   npx jiti scripts/cities/wellington/suburbs/settle.ts [suburb…]
//
// Run after anything that changes the streets or the buildings, or a plan's
// outline, steps or trees. Writes <suburb>/settled.json for the models step
// (./index.ts), and planted.json, the plans' trees, for ../../../trees/traced.ts.

import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WATERFRONT_ORIGIN } from "../../../../src/components/scene/port/wharfPlan";
import { type Mapped, settle } from "../street/settler";
import { within } from "../street/within";
import { createGroundSampler } from "../../../lib/geo.mjs";
import type { Gone, Row } from "../../../trees/traced";
import type { Spot } from "../street/types";
import { MODELLED } from "../waterfront/modelled";
import { HERE, kept, plansIn, replaces, SUBURBS } from "./plans";
import type { Suburb } from "./where";

const asked = process.argv.slice(2);

for (const id of asked)
  if (!SUBURBS.some((own) => own === id)) throw Error("no suburb called " + id);

const rings = MODELLED.map((ring) =>
  ring.map(([e, n]): Spot => [
    e - WATERFRONT_ORIGIN[0],
    n - WATERFRONT_ORIGIN[1],
  ])
);

/** How far round a suburb the ground's wanted, m. */
const ROUND = 40;

const tenth = (v: number) => Math.round(v * 10) / 10;

async function stand(suburb: Suburb) {
  const { things, flights } = kept<Omit<Mapped, "bays">>(
    suburb,
    "mapped.json"
  ) ?? { things: [], flights: [] };

  const plans = plansIn(suburb).map(([, plan]) => plan);

  const replaced = replaces(plans);

  const planned = (spot: Spot) =>
    replaced(spot) || rings.some((ring) => within(spot, ring));

  const mapped: Mapped = {
    things: things.filter(({ at }) => !planned(at)),
    flights: [
      ...flights.filter(
        ({ path }) =>
          !planned(path[0]) && !planned(path[Math.floor(path.length / 2)])
      ),
      ...plans.flatMap(({ steps = [] }) =>
        steps.map(({ path, wide = 0, count = 0, rails = null }) => ({
          id: 0,
          path,
          wide,
          steps: count,
          rails,
        }))
      ),
    ],
    bays: [],
  };

  const places = [
    ...mapped.things.map(({ at }) => at),
    ...mapped.flights.flatMap(({ path }) => path),
  ];

  if (!places.length) return null;
  const [e, n] = [0, 1].map((axis) => places.map((spot) => spot[axis]));

  const box = {
    west: Math.min(...e) - ROUND,
    east: Math.max(...e) + ROUND,
    north: -Math.max(...n) - ROUND,
    south: -Math.min(...n) + ROUND,
  };

  const { settled, lost, refused } = await settle(mapped, box, () => false);
  const path = join(HERE, suburb, "settled.json");

  writeFileSync(
    path,
    JSON.stringify({ things: settled.things, flights: settled.flights })
  );
  console.log(
    suburb + ":",
    settled.things.length,
    "things,",
    settled.flights.length,
    "flights of stairs; no room for",
    lost,
    "stairs left out:",
    refused
  );

  return path;
}

const sampler = await createGroundSampler(
  ".cache/terrain/surface/terrain-baked"
);

/** The trees in a suburb's plans, each on its ground, and where they have none. */
async function plant(suburb: Suburb) {
  const [e0, n0] = WATERFRONT_ORIGIN;
  const plans = plansIn(suburb).map(([, plan]) => plan);
  const path = join(HERE, suburb, "planted.json");
  const trees: Row[] = [];

  for (const [e, n, height, radius, kind] of plans.flatMap(
    ({ trees = [] }) => trees
  )) {
    const [east, north] = [tenth(e0 + e), tenth(n0 + n)];
    const ground = await sampler.groundHeight(east, north);

    if (ground === null || ground === undefined)
      throw Error(`${suburb} has a tree off the land at ${e}, ${n}`);

    trees.push([
      east,
      north,
      Math.round(ground * 100) / 100,
      height,
      radius,
      kind,
    ]);
  }

  const gone = plans.flatMap(({ gone = [] }) =>
    gone.map(([e, n, r]): Gone => [tenth(e0 + e), tenth(n0 + n), r])
  );

  if (!trees.length && !gone.length) {
    rmSync(path, { force: true });

    return null;
  }

  writeFileSync(path, JSON.stringify({ trees, gone }));

  return path;
}

const files: string[] = [];

for (const suburb of SUBURBS) {
  if (asked.length && !asked.includes(suburb)) continue;

  for (const path of [await stand(suburb), await plant(suburb)])
    if (path) files.push(path);
}

if (files.length) execFileSync(join("node_modules", ".bin", "oxfmt"), files);

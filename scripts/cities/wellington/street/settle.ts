// Stands the central city's stairs, street furniture and car park bays
// (collect.py) on what the scene draws: the footpaths, the ground, and clear of
// the buildings and roads, which aren't quite where OpenStreetMap has them.
//
//   npx jiti scripts/cities/wellington/street/settle.ts
//
// Run after anything that changes the streets, the buildings or the squares'
// outlines. Writes settled.json for the models step (./index.ts), and the
// street trees the survey hasn't got to scripts/trees/street.json: pack.ts
// after it puts them in.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WATERFRONT_ORIGIN } from "../../../../src/components/scene/port/wharfPlan";
import { MODELLED } from "../waterfront/modelled";
import { type Mapped, settle } from "./settler";
import { within } from "./within";
import { missingTrees } from "./trees";
import type { Spot } from "./types";

const HERE = join("scripts", "cities", "wellington", "street");

const {
  trees: planted,
  ...mapped
}: Mapped & {
  trees: Parameters<typeof missingTrees>[0];
} = JSON.parse(readFileSync(join(HERE, "mapped.json"), "utf8"));

const rings = MODELLED.map((ring) =>
  ring.map(([e, n]): Spot => [
    e - WATERFRONT_ORIGIN[0],
    n - WATERFRONT_ORIGIN[1],
  ])
);

/** Somewhere modelled whole, with its own steps and seats. */
const modelled = (spot: Spot) => rings.some((ring) => within(spot, ring));

// Everything's in the squares round the harbour's corner.
const box = { west: -960, east: 872, north: -1220, south: 1156 };

const {
  settled,
  lost,
  refused,
  answer: trees = [],
} = await settle(mapped, box, modelled, (look) =>
  missingTrees(planted, WATERFRONT_ORIGIN, look, modelled)
);

const SETTLED = join(HERE, "settled.json");

const TREES = join("scripts", "trees", "street.json");

writeFileSync(SETTLED, JSON.stringify(settled));

writeFileSync(TREES, JSON.stringify(trees));

execFileSync(join("node_modules", ".bin", "oxfmt"), [SETTLED, TREES]);

console.log(
  trees.length,
  "street trees,",
  settled.things.length,
  "things,",
  settled.flights.length,
  "flights of stairs,",
  settled.bays.length,
  "bay lines; no room for",
  lost,
  "stairs left out:",
  refused
);

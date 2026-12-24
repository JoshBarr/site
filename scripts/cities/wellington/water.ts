import { readFile } from "node:fs/promises";
import {
  createLakesGeometry,
  type LakesFile,
} from "../../../src/components/scene/lakes/geometry";
import {
  createRiversGeometry,
  type RiversFile,
} from "../../../src/components/scene/rivers/geometry";
import { encodePack } from "../../models/pack";

/**
 * Each river's flow, m³/s: the Hutt's mean at Taita Gorge. The other two's
 * are guesses, from the size of their catchments beside the Hutt's.
 */
const DISCHARGE = new Map([
  ["Te Awa Kairangi / Hutt River", 25],
  ["Wainuiomata River", 2.5],
  ["Ōrongorongo River", 3],
]);

/** And any other's. */
const SMALL = 2;

export async function prepareWater(origin: [number, number]) {
  const lakes: LakesFile = JSON.parse(
    await readFile("public/lakes/lakes.json", "utf8")
  );

  const rivers: RiversFile = JSON.parse(
    await readFile("public/rivers/rivers.json", "utf8")
  );

  for (const river of rivers.rivers)
    river.discharge = DISCHARGE.get(river.name) ?? SMALL;
  const groups = new Map<string, LakesFile["lakes"]>();

  for (const lake of lakes.lakes) {
    const kind = lake.name === "Te Papa Lagoon" ? "pond" : "lakes";

    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind)!.push(lake);
  }

  const still = Object.fromEntries(
    Array.from(groups, ([kind, group]) => [
      kind,
      createLakesGeometry({ ...lakes, lakes: group }, origin),
    ])
  );

  return {
    lakes: encodePack(still, Object.keys(still)),
    rivers: encodePack({ rivers: createRiversGeometry(rivers, origin) }, null),
  };
}

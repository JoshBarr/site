// Find the ramps' tapers again after the highways' own layout has changed
// (roads.json, or traffic/alignment.ts), without rebuilding any street:
//   node scripts/traffic/build_merges.mjs
// Then bake the terrain and the roads, as after any change to the streets.
import { readFile, writeFile } from "node:fs/promises";
import { createJiti } from "jiti";
import { rampMerges } from "./merges.mjs";

const load = createJiti(import.meta.url);
const { TileIndex } = load("../../src/components/scene/terrain/manifest.ts");
const { Roads } = load("../../src/components/scene/traffic/roads.ts");
const read = async (path) => JSON.parse(await readFile(path, "utf8"));

const streets = "public/roads/streets/";

const highways = new Roads(
  await read("public/roads/roads.json"),
  new TileIndex(await read("public/terrain/manifest.json"))
);

const { tiles } = await read(streets + "manifest.json");

const merges = rampMerges(
  highways,
  await Promise.all(tiles.map(([x, z]) => read(`${streets}${x}_${z}.json`)))
);

for (const path of [
  streets + "manifest.json",
  "public/roads/wellington/manifest.json",
]) {
  const manifest = await read(path);
  const before = new Set(manifest.merges.map((m) => JSON.stringify(m)));

  console.log(
    path,
    manifest.merges.length,
    "tapers before,",
    merges.length,
    "now,",
    merges.filter((m) => !before.has(JSON.stringify(m))).length,
    "changed or new"
  );
  manifest.merges = merges;
  await writeFile(path, JSON.stringify(manifest));
}

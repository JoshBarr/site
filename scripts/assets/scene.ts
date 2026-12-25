// Measure or stage only the browser inputs. Survey files and compiler
// caches can share the public tree with generated files during development.
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { designs } from "../../src/components/scene/vessels/shipDesigns";
import { shipAtlas } from "../../src/components/scene/assets/atlas";
import { TreeIndex } from "../../src/components/scene/trees/manifest";
import { treePages } from "../../src/components/scene/trees/pages";
import type { TerrainManifest } from "../../src/components/scene/terrain/manifest";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";

const {
  values: { out, "max-mb": budget },
} = parseArgs({
  options: { out: { type: "string" }, "max-mb": { type: "string" } },
});

const files = new Map<string, string>();

function add(group: string, ...paths: string[]) {
  for (const path of paths) {
    if (files.has(path)) throw Error("Duplicate asset " + path);
    files.set(path, group);
  }
}

function directory(group: string, path: string) {
  for (const entry of readdirSync(join("public", path), {
    withFileTypes: true,
  })) {
    if (
      entry.name.startsWith(".") ||
      entry.name === "version" ||
      entry.name === "versions.json"
    )
      continue;
    const file = join(path, entry.name);

    if (
      file === "scenery/details/survey" ||
      file === "scenery/details/survey.json"
    )
      continue;

    if (entry.isDirectory()) directory(group, file);
    else if (entry.isFile()) add(group, file);
  }
}

function manifest(group: string, dir: string) {
  const path = dir + "/manifest.json";
  add(group, path);

  return JSON.parse(readFileSync(join("public", path), "utf8"));
}

const terrain: TerrainManifest = manifest("Terrain", "terrain-baked");

if (!terrain.versions) throw Error("Run npm run bake:terrain");

const packedTerrain = new Set<string>();

terrain.casterPages?.forEach(({ ranges }, page) => {
  add("Terrain", "terrain-baked/caster-" + page + ".bin");

  for (const key of Object.keys(ranges)) packedTerrain.add(key);
});

for (const { level, tiles } of terrain.levels)
  for (const [x, y] of tiles)
    if (!packedTerrain.has([level, x, y].join("/")))
      add("Terrain", `terrain-baked/${level}/${x}/${y}.webp`);

for (const name of ["water", "shore", "landcover"])
  add("Terrain", "terrain-baked/" + name + ".png");

directory("Terrain", "farland");

const buildings: BuildingsManifest = manifest("Buildings", "buildings-baked");

const skyline = new Set<string>();

for (const page of buildings.pages ?? []) {
  add("Buildings", "buildings-baked/" + page.file);

  for (const [key] of page.ranges) skyline.add(key);
}

for (const { level, tiles } of buildings.levels) {
  for (const row of tiles) {
    const [x, y] = row;
    const key = [level, x, y].join("/");

    if (skyline.has(key)) continue;
    const file = `buildings-baked/${key}`;
    add("Buildings", file + ".bin");

    if (row[14]) add("Buildings", file + ".win");
  }
}

const trees = new TreeIndex(manifest("Vegetation", "trees/pages"));
const { pages, loose } = treePages(trees);

for (const page of pages.values()) add("Vegetation", "trees/" + page.path);

for (const tile of trees.tiles)
  for (let band = loose; band < trees.manifest.bands.length; band++)
    if (trees.end(tile, band) > trees.end(tile, band - 1))
      add(
        "Vegetation",
        `trees/pages/${trees.manifest.version}/${band}/${tile.key}.bin`
      );

add(
  "Vegetation",
  "trees/impostors.ktx2",
  "trees/impostors-small.ktx2",
  "trees/understorey/atlas.ktx2",
  "trees/shrubs/atlas.ktx2",
  "trees/shrubs/wetland.ktx2"
);

const placed = "trees/understorey/placed/";

const plants: { tiles: string[] } = JSON.parse(
  readFileSync(join("public", placed, "index.json"), "utf8")
);

add("Vegetation", placed + "index.json");

for (const key of plants.tiles) add("Vegetation", placed + key + ".bin");

const beds = "trees/gardens/";

const { tiles: planted }: { tiles: string[] } = JSON.parse(
  readFileSync(join("public", beds, "index.json"), "utf8")
);

add("Vegetation", beds + "atlas.ktx2", beds + "index.json");

for (const key of planted) add("Vegetation", beds + key + ".bin");

add("Ships", "ships/ferries.png");

for (const { id, frames } of designs)
  for (const size of frames) add("Ships", shipAtlas(id, size).slice(1));

add(
  "Roads",
  "roads/roads.json",
  "roads/signs.json",
  "roads/streets/highways.bin",
  "roads/wellington/manifest.json",
  "roads/wellington/lamps.bin",
  "roads/wellington/parking.bin"
);

for (const path of [
  "streets/highways",
  "streets/prepared",
  "wellington/prepared/edges",
  "wellington/prepared/shelters",
])
  directory("Roads", "roads/" + path);

add(
  "Other",
  "tunnels/road.bin",
  "lakes/surfaces.bin",
  "rivers/surfaces.bin",
  "rail/railway.bin",
  "rail/overhead.bin"
);

for (const path of [
  "aircraft",
  "airport",
  "basis",
  "buses",
  "clouds",
  "details",
  "rail/track",
  "scenery",
  "wind",
])
  directory("Other", path);

const totals = new Map<string, number>();
let total = 0;

for (const [file, group] of files) {
  const { size } = statSync(join("public", file));

  if (!size) throw Error("Empty asset " + file);
  total += size;
  totals.set(group, (totals.get(group) ?? 0) + size);
}

for (const [group, size] of totals)
  console.log(group, (size / 1e6).toFixed(2), "MB");

console.log(
  files.size,
  "files,",
  total,
  "bytes,",
  (total / 1e6).toFixed(2),
  "MB"
);

if (budget !== undefined) {
  const limit = Number(budget) * 1e6;

  if (!Number.isFinite(limit) || limit <= 0)
    throw Error("Expected a positive --max-mb value");

  if (total > limit)
    throw Error(
      "Scene exceeds " + budget + " MB by " + (total - limit) + " bytes"
    );
}

if (out) {
  // A new directory avoids accidentally shipping stale tiles from older bakes.
  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(out);

  for (const file of files.keys()) {
    const target = join(out, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join("public", file), target);
  }
}

import { runwayNumbers } from "./designators";
import { city } from "../../src/city";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { prepareBuildings } from "../cities/wellington/buildings";
import { prepareDetails } from "../cities/wellington/details";
import { prepareWater } from "../cities/wellington/water";
import { prepareHighways } from "../traffic/highways";
import { prepareRail } from "../cities/wellington/rail";
import { railPiers } from "../trains/piers.mjs";
import { preparePower } from "../cities/wellington/power";
import { prepareModels } from "../cities/wellington/models";

async function publish(path: string, bytes: Buffer) {
  const file = "public/" + path;
  const previous = await readFile(file).catch(() => null);

  if (previous?.equals(bytes)) return;

  if (process.argv.includes("--check"))
    throw Error("Rebuild " + file + " with npm run bake:models");
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, bytes);
}

/** The buildings modelled by hand, in the city's tiles. */
const BUILDINGS = "scenery/buildings/";

async function publishBuildings(index: TileIndex) {
  const root = "public/" + BUILDINGS;
  const { files, all } = await prepareBuildings(index, root);
  const now = new Set(all);

  const old = await readdir(root, { recursive: true }).catch(() => []);

  for (const file of old) {
    if (!file.endsWith(".bin") || now.has(file)) continue;

    if (process.argv.includes("--check"))
      throw Error("Nothing's in " + file + " now: npm run bake:models");
    await rm(root + file);
  }

  for (const [path, bytes] of files) await publish(BUILDINGS + path, bytes);

  return all.length;
}

async function bake() {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);

  const index = new TileIndex(
    JSON.parse(await readFile("public/terrain/manifest.json", "utf8"))
  );

  for (const [path, bytes] of prepareHighways(index))
    await publish(path, bytes);
  const water = await prepareWater(index.manifest.origin);
  await publish("lakes/surfaces.bin", water.lakes);
  await publish("rivers/surfaces.bin", water.rivers);
  const power = preparePower(index);

  for (const [path, bytes] of power)
    await publish("scenery/power/" + path, bytes);

  for (const [path, bytes] of prepareRail(index, await railPiers()))
    await publish(path, bytes);

  const models = await prepareModels(index);
  const details = await prepareDetails(index);
  const buildings = await publishBuildings(index);

  if (city.airfield)
    await publish(
      "airport/designators.png",
      await runwayNumbers(city.airfield.designators)
    );

  for (const [id, bytes] of Object.entries(models))
    await publish("scenery/" + id + ".bin", bytes);

  for (const [path, bytes] of details)
    if (path !== "manifest.json")
      await publish("scenery/details/" + path, bytes);
  await publish("scenery/details/manifest.json", details.get("manifest.json")!);
  console.log(
    Object.keys(models).length,
    "animated model packs,",
    [...details.keys()].filter((p) => /^\d+\/\d+\/\d+\.bin$/.test(p)).length,
    "detail tiles,",
    buildings,
    "files of buildings,",
    power.size - 1,
    "power tiles"
  );
}

void bake();

// Bakes the trees' impostor atlas ahead, compressed: the scene loads it
// instead of drawing it in a worker (src/components/scene/trees/impostor.ts).
//
//   npx jiti scripts/trees/bake_atlas.ts
//
// Needs basisu (brew install basis_universal). Writes
// public/trees/impostors.ktx2, the same without its finest level for phones
// (impostors-small.ktx2) and src/components/scene/trees/impostorBake.json
// (the hash of what was baked, which test/scene/impostorBake.test.ts holds the
// models to: change a tree and this has to be run again).

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  ATLAS_HEIGHT,
  ATLAS_WIDTH,
  bakeAtlas,
  LEVELS,
} from "../../src/components/scene/trees/impostor";
import { encodeKtx2, sha256 } from "../assets/ktx2";

const STAMP = join("src", "components", "scene", "trees", "impostorBake.json");

console.log("drawing the atlas");

const drawn = bakeAtlas();

if (drawn.length !== LEVELS) throw new Error("unexpected level count");

const hash = createHash("sha256");

for (const level of drawn) hash.update(level);

const source = hash.digest("hex");

/** Every level from `first` on, as a file of its own. */
async function publish(name: string, first: number) {
  console.log(`encoding ${name}`);

  const levels = drawn.slice(first);
  const [width, height] = [ATLAS_WIDTH >> first, ATLAS_HEIGHT >> first];

  const file = await encodeKtx2(
    levels,
    width,
    height,
    join(".cache", "trees", name)
  );

  writeFileSync(join("public", "trees", name), file);
  console.log(`${name}: ${(file.length / 1e6).toFixed(2)} MB`);

  return {
    name,
    file: sha256(file),
    width,
    height,
    levels: levels.length,
    bytes: file.length,
  };
}

const [large, small] = await Promise.all([
  publish("impostors.ktx2", 0),
  publish("impostors-small.ktx2", 1),
]);

writeFileSync(STAMP, `${JSON.stringify({ source, large, small }, null, 2)}\n`);

console.log(`${STAMP}: ${source}`);

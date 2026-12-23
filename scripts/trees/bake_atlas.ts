// Bakes the trees' impostor atlas ahead, compressed: the scene loads it
// instead of drawing it in a worker (src/components/scene/trees/impostor.ts).
//
//   npx jiti scripts/trees/bake_atlas.ts
//
// Needs basisu (brew install basis_universal). Writes
// public/trees/impostors.ktx2 and src/components/scene/trees/impostorBake.json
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

const OUT = join("public", "trees", "impostors.ktx2");
const STAMP = join("src", "components", "scene", "trees", "impostorBake.json");

console.log("drawing the atlas");

const levels = bakeAtlas();

if (levels.length !== LEVELS) throw new Error("unexpected level count");

const hash = createHash("sha256");

for (const level of levels) hash.update(level);

const source = hash.digest("hex");

console.log("encoding (UASTC 4x4, about 15 s)");

const file = await encodeKtx2(
  levels,
  ATLAS_WIDTH,
  ATLAS_HEIGHT,
  join(".cache", "trees", "atlas")
);

const bytes = file.length;

writeFileSync(OUT, file);

writeFileSync(
  STAMP,
  `${JSON.stringify(
    {
      source,
      file: sha256(file),
      width: ATLAS_WIDTH,
      height: ATLAS_HEIGHT,
      levels: LEVELS,
      bytes,
    },
    null,
    2
  )}\n`
);

console.log(`${OUT}: ${(bytes / 1e6).toFixed(2)} MB; ${STAMP}: ${source}`);

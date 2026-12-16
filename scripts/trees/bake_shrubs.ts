// Bake the woody sprays and blades offline to keep rasterisation off the
// main thread. The reader slices the frames in the same order as shrubs.
import { mkdirSync, writeFileSync } from "node:fs";
import { bakePlant } from "../../src/components/scene/vegetation/cards";
import { shrubs } from "../../src/components/scene/vegetation/shrubs";
import { wetlandGrass } from "../../src/components/scene/vegetation/wetlandGrass";

const atlas = shrubs.map((species) => bakePlant(species.geometry(), species));

mkdirSync("public/trees/shrubs", { recursive: true });

writeFileSync("public/trees/shrubs/atlas.bin", Buffer.concat(atlas));

// Loaded separately, only on approach to Waitangi Park.
writeFileSync(
  "public/trees/shrubs/wetland.bin",
  bakePlant(wetlandGrass.geometry(), wetlandGrass)
);

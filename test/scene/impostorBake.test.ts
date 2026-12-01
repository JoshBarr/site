import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bakeAtlas } from "../../src/components/scene/trees/impostor";
import bake from "../../src/components/scene/trees/impostorBake.json";

// The impostors' atlas is baked ahead (scripts/trees/bake_atlas.ts) and
// loaded compressed, so the trees' models and the bake mustn't drift apart,
// nor the Basis transcoder served from public/basis from the three that
// loads with it.

describe("the baked impostor atlas", () => {
  it("is of the trees as they're modelled now", () => {
    const hash = createHash("sha256");

    for (const level of bakeAtlas()) hash.update(level);

    expect(
      hash.digest("hex"),
      "the trees changed: run npx jiti scripts/trees/bake_atlas.ts"
    ).toBe(bake.source);
  }, 30_000);

  it("is the file the bake wrote", () => {
    const file = readFileSync("public/trees/impostors.ktx2");

    expect(createHash("sha256").update(file).digest("hex")).toBe(bake.file);
  });

  it("is transcoded by three's own transcoder", () => {
    for (const file of ["basis_transcoder.js", "basis_transcoder.wasm"]) {
      expect(
        readFileSync(`public/basis/${file}`).equals(
          readFileSync(`node_modules/three/examples/jsm/libs/basis/${file}`)
        ),
        `copy ${file} from three/examples/jsm/libs/basis into public/basis`
      ).toBe(true);
    }
  });
});

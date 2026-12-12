import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bakeAtlas,
  FRAME,
  frameHulls,
  FRAMES,
  HULL_BYTES,
  TREE_LAYERS,
} from "../../src/components/scene/trees/impostor";
import { LEAFY } from "../../src/components/scene/trees/models";
import bake from "../../src/components/scene/trees/impostorBake.json";

// The impostors' atlas is baked ahead (scripts/trees/bake_atlas.ts) and
// loaded compressed, so the trees' models and the bake mustn't drift apart,
// nor the Basis transcoder served from public/basis from the three that
// loads with it.

describe("the baked impostor atlas", () => {
  it("is of the trees as they're modelled now", () => {
    const hash = createHash("sha256");
    const levels = bakeAtlas(LEAFY);

    for (const level of levels) hash.update(level);

    expect(
      hash.digest("hex"),
      "the trees changed: run npx jiti scripts/trees/bake_atlas.ts"
    ).toBe(bake.source);

    // And the quads round what's drawn in each frame (?hulls) are of it.
    const hulls = frameHulls(levels[0]);

    expect(Buffer.from(hulls).toString("base64")).toBe(bake.hulls);
    expect(hulls).toHaveLength(TREE_LAYERS * FRAMES * FRAMES * HULL_BYTES);

    // Each is inside its frame, the right way round, and none is empty: a
    // frame with nothing in it would be a tree with no picture.
    for (let at = 0; at < hulls.length; at += HULL_BYTES) {
      const [lx, ly, rx, ry, tx, ty, ux, uy] = hulls.subarray(
        at,
        at + HULL_BYTES
      );

      expect(Math.max(lx, rx, tx, ux, ty, uy)).toBeLessThanOrEqual(FRAME);
      expect([ry, uy]).toEqual([ly, ty]);
      expect(ty).toBeGreaterThan(ly);
      expect(rx).toBeGreaterThanOrEqual(lx);
      expect(tx).toBeGreaterThanOrEqual(ux);
      expect(rx - lx + (tx - ux)).toBeGreaterThan(0);
    }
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

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bakeAtlas,
  FRAME,
  ATLAS_HEIGHT,
  ATLAS_WIDTH,
  atlasCorner,
  FRAMES,
  LEVELS,
  TREE_LAYERS,
} from "../../src/components/scene/trees/impostor";
import { LEAFY } from "../../src/components/scene/trees/models";
import bake from "../../src/components/scene/trees/impostorBake.json";

// The impostors' atlas is baked ahead (scripts/trees/bake_atlas.ts) and
// loaded compressed, so the trees' models and the bake mustn't drift apart,
// nor the Basis transcoder served from public/basis from the three that
// loads with it.

describe("the baked impostor atlas", () => {
  it.each([
    ["lumpy", false],
    ["leafy", true],
  ])(
    "holds a tree in every frame, clear of the frame's edges side on, %s",
    (_, leafy) => {
      const levels = bakeAtlas(leafy);

      // The shipped texture must match the default models.
      if (leafy === LEAFY) {
        const hash = createHash("sha256");

        for (const level of levels) hash.update(level);

        expect(
          hash.digest("hex"),
          "the trees changed: run npx jiti scripts/trees/bake_atlas.ts"
        ).toBe(bake.source);
      }

      expect(levels).toHaveLength(LEVELS);
      expect(levels[0]).toHaveLength(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
      expect(levels[LEVELS - 1]).toHaveLength(
        (ATLAS_WIDTH >> (LEVELS - 1)) * (ATLAS_HEIGHT >> (LEVELS - 1)) * 4
      );

      const cover = (x: number, y: number) =>
        levels[0][(y * ATLAS_WIDTH + x) * 4 + 3];

      for (let layer = 0; layer < TREE_LAYERS; layer++) {
        const [left, top] = atlasCorner(layer);

        for (let j = 0; j < FRAMES; j++) {
          for (let i = 0; i < FRAMES; i++) {
            let covered = 0;
            let onSides = 0;

            for (let y = 0; y < FRAME; y++) {
              for (let x = 0; x < FRAME; x++) {
                const solid = cover(
                  (left + i) * FRAME + x,
                  (top + j) * FRAME + y
                );

                if (solid > 127) covered++;

                if (solid > 0 && (x === 0 || x === FRAME - 1)) onSides++;
              }
            }

            expect(covered / (FRAME * FRAME)).toBeGreaterThan(
              leafy ? 0.05 : 0.08
            );
            expect(onSides).toBe(0);
          }
        }
      }
    },
    30_000
  );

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

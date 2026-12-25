// @vitest-environment happy-dom
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CompressedTexture, WebGPURenderer } from "three/webgpu";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { loadBakedAtlas } from "../../src/components/scene/trees/bakedAtlas";
import {
  bakeAtlas,
  FRAME,
  ATLAS_HEIGHT,
  ATLAS_WIDTH,
  atlasCorner,
  FRAMES,
  LEVELS,
  SMALL_FRAME,
  treeAtlas,
  TREE_LAYERS,
} from "../../src/components/scene/trees/impostor";
import bake from "../../src/components/scene/trees/impostorBake.json";

// The impostors' atlas is baked ahead (scripts/trees/bake_atlas.ts) and
// loaded compressed, so the trees' models and the bake mustn't drift apart,
// nor the Basis transcoder served from public/basis from the three that
// loads with it.

describe("the baked impostor atlas", () => {
  // The full CPU bake and frame checks took 36.5 s on Vercel's two-core builder.
  it("matches the shipped atlas and keeps each tree inside its frame", () => {
    const levels = bakeAtlas();
    const hash = createHash("sha256");

    for (const level of levels) hash.update(level);

    expect(
      hash.digest("hex"),
      "the trees changed: run npx jiti scripts/trees/bake_atlas.ts"
    ).toBe(bake.source);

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

          expect(covered / (FRAME * FRAME)).toBeGreaterThan(0.05);
          expect(onSides).toBe(0);
        }
      }
    }
  }, 60_000);

  it("is the file the bake wrote", () => {
    for (const [sheet, frame] of [
      [bake.large, FRAME],
      [bake.small, SMALL_FRAME],
    ] as const) {
      const file = readFileSync(`public/trees/${sheet.name}`);

      expect(createHash("sha256").update(file).digest("hex")).toBe(sheet.file);

      // KTX2 header dimensions and mip count must match the shader layout
      // and the loader's version stamp after a frame size change.
      const { columns, rows, levels } = treeAtlas(frame);

      const size = {
        width: columns * FRAMES * frame,
        height: rows * FRAMES * frame,
        levels,
      };

      expect([
        file.readUInt32LE(20),
        file.readUInt32LE(24),
        file.readUInt32LE(40),
      ]).toEqual(Object.values(size));
      expect(sheet).toMatchObject({ ...size, bytes: file.length });
      expect(frame >> (levels - 1)).toBe(4);
    }
  });

  it("shares a transcoder until both sheets settle, even when one fails", async () => {
    const renderer = new WebGPURenderer();

    const support = vi
      .spyOn(KTX2Loader.prototype, "detectSupport")
      .mockReturnThis();

    const sheet = { url: "tree", width: 4, height: 4, levels: 1 };
    const pending = Promise.withResolvers<CompressedTexture>();

    const map = new CompressedTexture(
      [{ width: 4, height: 4, data: new Uint8Array(16) }],
      4,
      4
    );

    const load = vi
      .spyOn(KTX2Loader.prototype, "loadAsync")
      .mockReturnValueOnce(pending.promise)
      .mockRejectedValueOnce(Error("missing"))
      .mockResolvedValueOnce(map);

    const dispose = vi.spyOn(KTX2Loader.prototype, "dispose").mockReturnThis();

    try {
      const trees = loadBakedAtlas(renderer, sheet);
      await expect(
        loadBakedAtlas(renderer, { ...sheet, url: "bush" })
      ).rejects.toThrow("missing");
      expect(load.mock.contexts[0]).toBe(load.mock.contexts[1]);
      expect(dispose).not.toHaveBeenCalled();
      pending.resolve(map);
      expect(await trees).toBe(map);
      expect(dispose).toHaveBeenCalledTimes(1);
      await loadBakedAtlas(renderer, sheet);
      expect(load.mock.contexts[2]).not.toBe(load.mock.contexts[0]);
      expect(dispose).toHaveBeenCalledTimes(2);
    } finally {
      support.mockRestore();
      load.mockRestore();
      dispose.mockRestore();
      map.dispose();
    }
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

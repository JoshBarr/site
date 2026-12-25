import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  CHUNK_CELLS,
  gardenChunk,
  gardenPlant,
  TILE_CELLS,
} from "../../src/components/scene/gardens/gardenTile";
import { gardenPlants } from "../../src/components/scene/vegetation/gardenPlants";

const root = "public/trees/gardens/";

const { tiles }: { tiles: string[] } = JSON.parse(
  readFileSync(root + "index.json", "utf8")
);

const read = (key: string) => {
  const raw = gunzipSync(readFileSync(root + key + ".bin"));

  return new Uint16Array(raw.buffer, raw.byteOffset, raw.length / 2);
};

const code = (kind: number, height: number, east = 0, south = 0) =>
  kind | (height << 3) | (east << 8) | (south << 10);

const flat = { heightAt: () => 10 };

describe("the garden beds", () => {
  it("keeps a plant in its cell, whichever chunk asks", () => {
    for (let i = 0; i < 400; i++) {
      const cell = code(1 + (i % 6), i % 8, i % 3, 2);
      const plant = gardenPlant(cell, i, 7 * i)!;
      expect(plant).toEqual(gardenPlant(cell, i, 7 * i));
      expect(plant.x).toBeGreaterThan([0, 0.1, 0.65][i % 3]);
      expect(plant.x).toBeLessThan([0.35, 0.9, 1][i % 3]);
      expect(plant.z).toBeGreaterThan(0.65);
      expect(plant.z).toBeLessThan(1);
      expect(plant.radius).toBeLessThan(1.3);
      expect(plant.height).toBeLessThan(3);
    }

    expect(gardenPlant(0, 1, 1)).toBeNull();
    expect(gardenPlant(7, 1, 1)).toBeNull();
  });

  it("plants a chunk on the ground, tallest seen from furthest", () => {
    const tile = new Uint16Array(TILE_CELLS ** 2);
    // The last cell of the chunk at -1, -1, which is the tile's last too.
    tile[TILE_CELLS ** 2 - 1] = code(2, 7);
    tile[(TILE_CELLS - 2) * TILE_CELLS + TILE_CELLS - 1] = code(1, 0);
    // In the next chunk over.
    tile[0] = code(3, 1);

    const { patches, minY, maxY } = gardenChunk(tile.buffer, -1, -1, 95, flat);
    expect(patches.map((p) => p.kind).sort()).toEqual([0, 1]);
    const [x, y, z] = patches.find((p) => p.kind === 1)!.sites;
    expect(x).toBeGreaterThan(-1);
    expect(x).toBeLessThan(0);
    expect(z).toBeGreaterThan(-1);
    expect(z).toBeLessThan(0);
    expect(y).toBeCloseTo(minY);
    expect(maxY).toBeGreaterThan(minY + 2);

    for (const { reach } of patches) expect(reach[0]).toBeGreaterThan(75);
  });

  it("leaves out plants the terrain hasn't loaded under", () => {
    const tile = new Uint16Array(TILE_CELLS ** 2).fill(code(1, 2));
    const bare = { heightAt: () => undefined };
    expect(gardenChunk(tile.buffer, 0, 0, 95, bare).patches).toEqual([]);

    const { patches } = gardenChunk(tile.buffer, 0, 0, 95, flat);
    expect(patches[0].reach).toHaveLength(CHUNK_CELLS ** 2);
    expect(() => gardenChunk(new ArrayBuffer(8), 0, 0, 95, flat)).toThrow(
      "Invalid garden tile size"
    );
  });

  it("publishes tiles of plants the scene has models for", () => {
    expect(tiles.length).toBeGreaterThan(300);
    const seen = new Set<number>();

    for (const key of tiles.filter((_, i) => i % 12 === 0)) {
      const cells = read(key);
      expect(cells).toHaveLength(TILE_CELLS ** 2);

      for (const cell of cells) if (cell) seen.add((cell & 7) - 1);
    }

    expect([...seen].sort()).toEqual([...gardenPlants.keys()]);
  });
});

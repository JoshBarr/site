import { describe, expect, it } from "vitest";
import {
  BuildingIndex,
  type BuildingsManifest,
} from "../../src/components/scene/buildings/manifest";
import type { ModelsManifest } from "../../src/components/scene/buildings/models";

// A rebuilt tile must get a new URL, or it's served stale from caches for
// up to a day: a change of seed bits (the roofs' photo tones) can leave a
// tile's size the same, so its URL carries the file's hash too.

const manifest = (hash?: number): BuildingsManifest => ({
  attribution: "",
  origin: [0, 0],
  encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
  rootSize: 2048,
  levels: [
    {
      level: 2,
      error: 0,
      tiles: [
        [1, 1, 0, 0, 0, 0, 0, 0, 9, 120, 4000, 3, 50, ...(hash ? [hash] : [])],
      ],
    },
  ],
});

const urlOf = (index: BuildingIndex) => index.url(index.roots[0]);

describe("a building tile's URL", () => {
  it("changes with the file's hash when its size doesn't", () => {
    const a = urlOf(new BuildingIndex(manifest(0x1234abcd)));
    const b = urlOf(new BuildingIndex(manifest(0x1234abce)));

    expect(a).not.toBe(b);
    expect(a).toMatch(/^\/buildings-baked\/2\/1\/1\.bin\?v=120\.4000\.3\./);
  });

  it("still reads a manifest from before the hash", () => {
    expect(urlOf(new BuildingIndex(manifest()))).toBe(
      "/buildings-baked/2/1/1.bin?v=120.4000.3.0"
    );
  });
});

describe("buildings modelled by hand", () => {
  const city: BuildingsManifest = {
    ...manifest(),
    levels: [
      {
        level: 2,
        error: 0,
        tiles: [[1, 1, 0, 0, 90, 90, 2, 4, 9, 120, 4000]],
      },
      { level: 3, error: 0, tiles: [] },
    ],
  };

  const models = (keys: string[]): ModelsManifest => ({
    origin: [0, 0],
    rootSize: 2048,
    tiles: Object.fromEntries(
      keys.map((key) => [
        key,
        {
          source: "",
          hash: "abc",
          closeUp: "def",
          bounds: [
            [-10, 0, 20],
            [50, 60, 80],
          ],
          triangles: 1000,
        },
      ])
    ),
  });

  it("are in the city's tile, and its own file keeps its address", () => {
    const [alone] = new BuildingIndex(city).roots;
    const index = new BuildingIndex(city, models(["2/1/1"]));
    const [tile] = index.roots;
    expect(tile.triangles).toBe(1120);
    expect(index.url(tile)).toBe(new BuildingIndex(city).url(alone));
    expect(index.modelsUrl(tile)).toBe("/scenery/buildings/2/1/1.bin?v=abc");
    expect(index.modelsUrl(tile, true)).toBe(
      "/scenery/buildings/2/1/1.close.bin?v=def"
    );
    // It's culled by all that's in it, and its corners are still its own.
    expect(tile.bounds).toMatchObject({ minX: -10, maxX: 90, minGround: 0 });
    expect(tile.minX).toBe(0);
    expect(tile.bounds.maxRel).toBeGreaterThan(9);
  });

  it("have a tile of their own where the city has none, under its parent", () => {
    const index = new BuildingIndex(city, models(["3/2/2"]));
    const [tile] = index.roots[0].children;
    expect(tile).toMatchObject({ key: "3/2/2", triangles: 1000 });
    expect(index.hasOwn(tile)).toBe(false);
    expect(index.hasOwn(index.roots[0])).toBe(true);
    expect(index.roots[0].bounds.minX).toBe(-10);
  });

  it("have to be at a level the city has", () => {
    expect(() => new BuildingIndex(city, models(["9/2/2"]))).toThrow("9/2/2");
  });
});

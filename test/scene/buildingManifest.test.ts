import { describe, expect, it } from "vitest";
import {
  BuildingIndex,
  type BuildingsManifest,
} from "../../src/components/scene/buildings/manifest";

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

import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { expect, it } from "vitest";
import { readPack } from "../../src/components/scene/assets/modelPack";
import type {
  TowerData,
  BucketData,
  FountainData,
} from "../../src/components/scene/landmarks/prepared";
import { landmarkData } from "../../scripts/cities/wellington/landmarkData";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { plantChunk } from "../../src/components/scene/trees/plantTile";
import {
  SHRUBS_DESKTOP,
  SHRUBS_MOBILE,
} from "../../src/components/scene/trees/Shrubs";
import { shrubs } from "../../src/components/scene/vegetation/shrubs";

import type { RailData } from "../../src/components/scene/trains/prepared";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import { BufferGeometry, Float32BufferAttribute } from "three/webgpu";

function asset<T>(path: string) {
  const bytes = brotliDecompressSync(readFileSync("public/" + path + ".bin"));

  return readPack<T>(new Uint8Array(bytes).buffer);
}

it("keeps landmark placements, animation inputs and focus geometry with their assets", () => {
  const index = new TileIndex(
    JSON.parse(readFileSync("public/terrain/manifest.json", "utf8"))
  );

  const expected = landmarkData(index);
  const towers = asset<TowerData>("scenery/towers");
  expect(towers.metadata).toEqual(expected.regional);

  for (const { id } of towers.metadata.towers)
    expect(towers.geometry(id).attributes.position.count).toBeGreaterThan(0);

  for (const farm of towers.metadata.farms) {
    expect(farm.feeds.length).toBe(farm.positions.length);
    expect(farm.sites?.length).toBe(farm.positions.length);
  }

  expect(asset<BucketData>("scenery/bucket").metadata).toEqual(expected.bucket);
  expect(asset<FountainData>("scenery/fountain").metadata).toEqual(
    expected.fountain
  );
});

it("bounds every prepared rail chunk and keeps the rails and normals aligned", () => {
  const { pages } = asset<RailData>("rail/railway").metadata;
  expect(pages.length).toBeGreaterThan(1);

  for (const page of pages) {
    const pack = asset("rail/track/" + page.key);

    for (let i = 0; i < page.chunks; i++) {
      const shape = pack.geometry("track" + i);
      expect(shape.attributes.normal.count).toBe(
        shape.attributes.position.count
      );
      expect(shape.attributes.track.count).toBe(
        shape.attributes.position.count
      );
      const box = shape.boundingBox!;

      for (let axis = 0; axis < 3; axis++) {
        expect(box.min.getComponent(axis)).toBeGreaterThanOrEqual(
          page.bounds[0][axis]
        );
        expect(box.max.getComponent(axis)).toBeLessThanOrEqual(
          page.bounds[1][axis]
        );
      }
    }
  }
});

it("decodes cleared clumps and surveyed shrubs on negative tiles", () => {
  const data = new Uint8Array(2 * 256 * 256);
  const cell = 241 * 256 + 241;

  data[cell + 65536] = 2;
  const cache = { heightAt: () => 2 };

  const { patches } = plantChunk(data.buffer, -1, -1, SHRUBS_DESKTOP, cache);

  expect(patches.map((p) => p.kind)).toEqual([shrubs.length]);
  expect(patches[0].sites[1]).toBeCloseTo(2.3);
  expect(patches[0].sites[0]).toBeGreaterThan(-60);
  expect(patches[0].sites[0]).toBeLessThan(-56);
  data[cell + 65536] = 0;
  expect(
    plantChunk(data.buffer, -1, -1, SHRUBS_DESKTOP, cache).patches
  ).toHaveLength(0);
  data[cell] = 1;
  const alt = plantChunk(data.buffer, -1, -1, SHRUBS_MOBILE, cache);
  expect(alt.patches.map((p) => p.kind)).toEqual([0]);
  expect(alt.patches[0].sites[0]).toBe(-60);
  expect(() =>
    plantChunk(data.buffer.slice(0, -1), -1, -1, SHRUBS_DESKTOP, cache)
  ).toThrow();
});

it("uses only the road's near triangles for wheel contact and releases them on eviction", () => {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      [0, 2, 0, 0, 2, 10, 10, 2, 0, 0, 5, 0, 0, 5, 10, 10, 5, 0],
      3
    )
  );
  geometry.setIndex([0, 1, 2, 3, 4, 5]);
  geometry.setDrawRange(0, 3);
  const index = Asphalt.index(geometry);
  const surface = new Asphalt();
  geometry.setDrawRange(3, 3);
  surface.add(geometry, JSON.parse(JSON.stringify(index)));
  expect(surface.height(1, 1, 5)).toBe(2);
  geometry.dispose();
  expect(surface.height(1, 1, 5)).toBe(5);
});

import { MeshBasicNodeMaterial, SpriteNodeMaterial } from "three/webgpu";
import { expect, it, vi } from "vitest";
import * as decode from "../../src/components/scene/buildings/decode";
import { BuildingIndex } from "../../src/components/scene/buildings/manifest";
import { BuildingCache } from "../../src/components/scene/buildings/tiles";

it("loads the distant city once, behind visible tiles, and promotes a pending load", async () => {
  const index = new BuildingIndex({
    origin: [0, 0],
    rootSize: 2048,
    attribution: "",
    encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
    levels: [5, 6, 7].map((level) => ({
      level,
      error: 0,
      tiles: [[0, 0, 0, 0, 1, 1, 0, 0, 1, 1]],
    })),
  });

  const [coarse] = index.roots;
  const [mid] = coarse.children;
  const [fine] = mid.children;

  const fetch = vi.spyOn(decode, "fetchTile").mockResolvedValue({
    data: null,
    lights: null,
  });

  const cache = new BuildingCache(
    index,
    new MeshBasicNodeMaterial(),
    new SpriteNodeMaterial(),
    { maxTriangles: 100, maxInFlight: 1, preloadLevel: 6 }
  );

  cache.update(false);
  expect(fetch).not.toHaveBeenCalled();

  cache.request(fine, 10);
  cache.update(true);
  expect(cache.loading).toBe(1);
  expect(cache.queued).toBe(0);
  await vi.waitFor(() => expect(cache.ready(fine)).toBe(true));

  cache.update(true);
  expect(cache.loading).toBe(0);
  cache.request(coarse, 1);
  expect(cache.loading).toBe(1);
  await vi.waitFor(() => expect(cache.ready(coarse)).toBe(true));

  cache.update(true);
  await vi.waitFor(() => expect(cache.ready(mid)).toBe(true));
  const ready = vi.spyOn(cache, "ready");
  cache.update(true);
  expect(ready).not.toHaveBeenCalled();
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(
    [fine, coarse, mid].map((tile) => index.url(tile))
  );

  cache.dispose();
});

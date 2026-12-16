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
    buildingCount: 0,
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

it("keeps daytime detail through dusk and backfills the skipped light tiles once", async () => {
  const index = new BuildingIndex({
    origin: [0, 0],
    rootSize: 2048,
    attribution: "",
    encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
    levels: [
      {
        level: 5,
        error: 0,
        tiles: [
          [0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 32, 1],
          [1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 32, 1],
        ],
      },
      { level: 6, error: 0, tiles: [[0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 32, 1]] },
    ],
  });

  const [parent, other] = index.roots;
  const [child] = parent.children;

  const fetch = vi.spyOn(decode, "fetchTile").mockResolvedValue({
    buildingCount: 0,
    data: null,
    lights: null,
  });

  const cache = new BuildingCache(
    index,
    new MeshBasicNodeMaterial(),
    new SpriteNodeMaterial(),
    {
      maxTriangles: 100,
      maxInFlight: 1,
      preloadLevel: 6,
    }
  );

  cache.loadLights = false;
  cache.request(parent, 1);
  cache.update(true);
  await vi.waitFor(() => expect(cache.ready(child)).toBe(true));
  cache.update(true);
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([index.url(child)]);
  cache.loadLights = true;
  expect(cache.ready(parent)).toBe(true);
  expect(cache.ready(other)).toBe(false);
  cache.request(parent, 1);
  cache.update(true);
  expect(cache.loading).toBe(1);
  await vi.waitFor(() => expect(cache.use(parent)).toBeDefined());
  cache.update(true);
  expect(cache.loading).toBe(0);
  await vi.waitFor(() => expect(cache.ready(other)).toBe(true));
  cache.loadLights = false;
  cache.update(true);
  cache.loadLights = true;
  cache.update(true);
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(
    [child, parent, other].map((t) => index.url(t))
  );
  cache.dispose();
});

it("evicts idle intermediate houses before preloaded city tiles or visible detail", async () => {
  const index = new BuildingIndex({
    origin: [0, 0],
    rootSize: 2048,
    attribution: "",
    encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
    levels: [5, 6, 7].map((level) => ({
      level,
      error: 0,
      tiles: [[0, 0, 0, 0, 1, 1, 0, 0, 1, 10]],
    })),
  });

  const [city] = index.roots;
  const [houses] = city.children;
  const [detail] = houses.children;

  vi.spyOn(decode, "fetchTile").mockResolvedValue({
    buildingCount: 0,
    data: null,
    lights: null,
  });

  const cache = new BuildingCache(
    index,
    new MeshBasicNodeMaterial(),
    new SpriteNodeMaterial(),
    { maxTriangles: 20, maxInFlight: 3, preloadLevel: 5 }
  );

  cache.request(houses, 1);
  cache.request(detail, 2);
  cache.update(true);

  await vi.waitFor(() => {
    for (const tile of [city, houses, detail])
      expect(cache.ready(tile)).toBe(true);
  });

  cache.use(houses);
  cache.use(detail);
  cache.update(true);
  expect(cache.ready(houses)).toBe(true);
  cache.use(detail);
  cache.update(true);
  expect(cache.ready(city)).toBe(true);
  expect(cache.ready(houses)).toBe(false);
  expect(cache.ready(detail)).toBe(true);
  cache.dispose();
});

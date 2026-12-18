import { MeshBasicNodeMaterial, SpriteNodeMaterial } from "three/webgpu";
import { expect, it, vi } from "vitest";
import { arrivals } from "../../src/components/scene/arrivals";
import * as decode from "../../src/components/scene/buildings/decode";
import { BuildingIndex } from "../../src/components/scene/buildings/manifest";
import { BuildingCache } from "../../src/components/scene/buildings/tiles";
import { Demand, Layer } from "../../src/components/scene/world/residency";
import { ReadAdmission } from "../../src/components/scene/world/admission";
import { WorldMemory } from "../../src/components/scene/world/memory";
import { ResidencyBudget } from "../../src/components/scene/world/budget";

it("pauses preloads, protects requested siblings and frees only idle standalone data", async () => {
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

  const [city] = index.roots;
  const [houses] = city.children;
  const [detail] = houses.children;

  const fetch = vi.spyOn(decode, "fetchTile").mockImplementation(async () => ({
    buildingCount: 1,
    data: {
      position: new Float32Array(9),
      extra: new Uint16Array(12),
      index: new Uint16Array(3),
    },
    lights: { position: new Float32Array(3), info: new Uint16Array(4) },
  }));

  const cache = new BuildingCache(
    index,
    new MeshBasicNodeMaterial(),
    new SpriteNodeMaterial(),
    { maxTriangles: 100, preloadLevel: 5 }
  );

  const budget = new ResidencyBudget(1);
  const memory = new WorldMemory(budget);
  const reads = new ReadAdmission(true, undefined, memory);
  memory.watch(Layer.Buildings, (s) => cache.measureStorage(s), cache);
  budget.begin(true, false, 1024 * 1024);
  cache.request(houses, 1);
  cache.request(detail, 2);
  cache.update(true, false, reads);
  await vi.waitFor(() => expect(cache.ready(detail)).toBe(true));
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.ready(city)).toBe(false);
  memory.begin(true, false);
  cache.request(houses, 1);
  cache.use(detail);
  cache.update(true, false, reads);
  await vi.waitFor(() => expect(cache.ready(city)).toBe(true));
  expect(cache.retainedBytes).toBe(3 * 86);
  expect(cache.trim(500, 4)).toBe(0);
  cache.request(houses, 1, Demand.Secondary);
  cache.update(true, false, reads);
  expect(cache.trim(500, 4)).toBe(1);
  expect(cache.ready(city)).toBe(true);
  expect(cache.ready(houses)).toBe(true);
  expect(cache.ready(detail)).toBe(false);
  expect(memory.snapshot().budget?.retained).toBe(2 * 86);
  expect(memory.snapshot().buildings.retained).toBe(2 * 86);
  cache.dispose();
});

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
  expect(cache.inspect(fine).pending).toBe(true);
  expect(cache.loading).toBe(1);
  expect(cache.queued).toBe(0);
  await vi.waitFor(() => expect(cache.ready(fine)).toBe(true));

  const stop = arrivals.drain();
  const forest = vi.fn();

  try {
    arrivals.arrived({
      rank: Layer.Trees,
      claim: { demand: Demand.Detail, priority: 0 },
      bytes: 100,
      apply: forest,
    });
    cache.update(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    arrivals.settle(null);
    expect(forest).toHaveBeenCalledOnce();

    cache.update(true);
    expect(cache.loading).toBe(0);
    await vi.waitFor(() => expect(arrivals.waiting).toBe(1));
    // Promote the decoded preload before the next upload. Only one
    // installation fits, and the terrain already has a fallback.
    arrivals.arrived({
      rank: Layer.Terrain,
      claim: { demand: Demand.Detail, priority: 0 },
      bytes: 100,
      apply: vi.fn(),
    });
    cache.beginViews();
    cache.request(coarse, 1);
    expect(cache.loading).toBe(1);
    expect(arrivals.settle({ ms: 1, bytes: 50 }, () => 0)).toBe(1);
    expect(cache.ready(coarse)).toBe(true);
  } finally {
    stop();
  }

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
  // Sampling the waterfront must leave this idle tile eligible for eviction.
  expect(cache.inspect(houses).objects).toBeDefined();
  const loadedVersion = cache.version;
  cache.use(detail);
  cache.update(true);
  expect(cache.ready(city)).toBe(true);
  expect(cache.ready(houses)).toBe(false);
  expect(cache.version).toBeGreaterThan(loadedVersion);
  expect(cache.ready(detail)).toBe(true);
  cache.dispose();
});

it("reserves a camera slot, promotes a stalled page and keeps a failed page from replacing its parent", async () => {
  const index = new BuildingIndex({
    origin: [0, 0],
    rootSize: 2048,
    attribution: "",
    encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
    levels: [
      {
        level: 6,
        error: 0,
        tiles: [0, 1, 2].map((x) => [x, 0, 0, 0, 1, 1, 0, 0, 1, 10]),
      },
    ],
  });

  const [side, deferred, main] = index.roots;
  const held = Promise.withResolvers<decode.Decoded>();

  const fetch = vi
    .spyOn(decode, "fetchTile")
    .mockReturnValueOnce(held.promise)
    .mockRejectedValueOnce(new Error("failed tile"));

  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

  const cache = new BuildingCache(
    index,
    new MeshBasicNodeMaterial(),
    new SpriteNodeMaterial(),
    { maxTriangles: 100, maxInFlight: 2 }
  );

  try {
    cache.beginViews();
    cache.request(side, 1, Demand.Secondary);
    cache.request(deferred, 2, Demand.Secondary);
    cache.update(false, true);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(cache.inspect(side).pending).toBe(true);
    expect(cache.loading).toBe(0);
    expect(cache.queued).toBe(0);

    // A cut has a spare request even though the side view hasn't finished.
    cache.beginViews();
    cache.request(main, 10);
    cache.request(side, 20);
    cache.update(false, true);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      index.url(side),
      index.url(main),
    ]);
    expect(cache.loading).toBe(2);
    await vi.waitFor(() => expect(cache.inspect(main).failed).toBe(true));
    expect(cache.ready(main)).toBe(true);
    expect(cache.ready(main, false)).toBe(false);
    expect(warning).toHaveBeenCalledOnce();

    cache.beginViews();
    cache.update(false, true);
    expect(cache.loading).toBe(0);
    held.resolve({ buildingCount: 0, data: null, lights: null });
    await vi.waitFor(() => expect(cache.ready(side, false)).toBe(true));
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    warning.mockRestore();
    cache.dispose();
  }
});

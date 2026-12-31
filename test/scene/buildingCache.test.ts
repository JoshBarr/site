import { readFile } from "node:fs/promises";
import {
  compactShell,
  prepareBuildingTile,
  splitSkyline,
} from "../../scripts/buildings/prepare";
import { MeshBasicNodeMaterial, SpriteNodeMaterial } from "three/webgpu";
import { expect, it, vi } from "vitest";
import { arrivals } from "../../src/components/scene/arrivals";
import * as decode from "../../src/components/scene/buildings/decode";
import {
  BuildingIndex,
  type BuildingsManifest,
} from "../../src/components/scene/buildings/manifest";
import { ModelTiles } from "../../src/components/scene/buildings/modelTiles";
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

it("shares skyline downloads and attaches night lights without replacing daytime meshes", async () => {
  const survey: BuildingsManifest = JSON.parse(
    await readFile("public/buildings/manifest.json", "utf8")
  );

  const { level, tiles } = survey.levels.reduce((a, b) =>
    a.level < b.level ? a : b
  );

  const rows = tiles.filter((r) => r[9] && r[11] && !r[14]).slice(0, 2);

  const parts = await Promise.all(
    rows.map(async (row) => {
      const [x, y, minX, minZ, maxX, maxZ] = row;
      const key = [level, x, y].join("/");

      const source = new Uint8Array(
        await readFile("public/buildings/" + key + ".bin")
      ).buffer;

      const whole = await compactShell(
        await prepareBuildingTile(source, survey.encoding)
      );

      const reference = await decode.decodeTile(whole, {
        minX,
        minZ,
        maxX,
        maxZ,
        encoding: survey.encoding,
      });

      return { key, reference, ...splitSkyline(whole) };
    })
  );

  const files = new Map<string, Buffer>();

  const pages = (["shell", "lights"] as const).map((kind) => {
    const file = "skyline/" + kind + ".bin";
    let bytes = 0;

    const ranges = parts.map((part) => {
      const data = part[kind]!;
      const start = bytes;
      bytes += data.byteLength;

      return [part.key, start, data.byteLength] satisfies [
        string,
        number,
        number,
      ];
    });

    files.set(
      "/buildings-baked/" + file + "?v=1",
      Buffer.concat(parts.map((p) => Buffer.from(p[kind]!)))
    );

    return { file, kind, hash: 1, bytes, ranges };
  });

  const index = new BuildingIndex({
    ...survey,
    pages,
    levels: [{ level, error: 0, tiles: rows }],
  });

  const get = vi.fn(async (url: string) => {
    const file = files.get(url);

    if (!file) throw Error(url);

    return new Response(new Uint8Array(file));
  });

  vi.stubGlobal("fetch", get);

  const cache = new BuildingCache(
    index,
    new MeshBasicNodeMaterial(),
    new SpriteNodeMaterial(),
    { maxTriangles: 1e6 }
  );

  const request = () => {
    for (const tile of index.roots) cache.request(tile, 1);
    cache.update(false);
  };

  try {
    cache.loadLights = false;
    request();
    await vi.waitFor(() =>
      expect(index.roots.every((t) => cache.ready(t, false))).toBe(true)
    );
    const meshes = index.roots.map((t) => cache.use(t)!.mesh!);
    expect(get.mock.calls.map(([url]) => url)).toEqual([
      "/buildings-baked/skyline/shell.bin?v=1",
    ]);

    for (const [i, t] of index.roots.entries()) {
      expect(cache.use(t)?.lights).toBeUndefined();
      expect(meshes[i].geometry.attributes.position.array).toEqual(
        parts[i].reference.data!.position
      );
    }

    cache.loadLights = true;
    request();
    expect(index.roots.every((t) => cache.ready(t, false))).toBe(true);
    await vi.waitFor(() =>
      expect(index.roots.every((t) => !!cache.use(t)?.lights)).toBe(true)
    );

    for (const [i, tile] of index.roots.entries()) {
      const entry = cache.use(tile)!;
      expect(entry.mesh).toBe(meshes[i]);
      const attrs = entry.lights!.geometry.attributes;
      expect(attrs.light.array).toEqual(parts[i].reference.lights!.position);
      expect(attrs.lightInfo.array).toEqual(parts[i].reference.lights!.info);
    }

    request();
    expect(get).toHaveBeenCalledTimes(2);
  } finally {
    cache.dispose();
    vi.unstubAllGlobals();
  }
});

it("brings a tile's hand-made buildings in with it, and lets go of them together", async () => {
  const index = new BuildingIndex(
    {
      origin: [0, 0],
      rootSize: 2048,
      attribution: "",
      encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
      levels: [{ level: 7, error: 0, tiles: [] }],
    },
    {
      origin: [0, 0],
      rootSize: 2048,
      tiles: {
        "7/65/64": {
          source: "",
          hash: "abc",
          bounds: [
            [16, 0, 0],
            [17, 1, 1],
          ],
          triangles: 1,
        },
      },
    }
  );

  const mesh = (attributes: Record<string, number>, corners = 3) => ({
    index: Uint32Array.from([0, 1, 2]),
    corners,
    attributes: {
      position: new Float32Array(9),
      normal: new Int8Array(12),
      ...Object.fromEntries(
        Object.entries(attributes).map(([name, size]) => [
          name,
          name === "tone"
            ? new Uint16Array(3 * size)
            : name === "pane"
              ? new Float32Array(3 * size)
              : new Uint8Array(3 * size),
        ])
      ),
    },
  });

  const fetch = vi.spyOn(decode, "fetchTile").mockResolvedValue({
    buildingCount: 0,
    data: null,
    lights: null,
    models: {
      parts: [
        {
          bounds: [
            [0, 0, 0],
            [1, 1, 1],
          ],
          limit: 40,
          shell: [3, 3],
          panes: [3, 3],
        },
      ],
      meshes: {
        shell: mesh({ tone: 2 }),
        panes: mesh({ pane: 4, look: 4, behind: 4 }),
      },
    },
  });

  vi.stubGlobal("location", { href: "https://scene.test/", search: "" });

  const models = new ModelTiles({
    multiDraw: true,
    mirrored: false,
    changed: () => {},
  });

  const add = vi.spyOn(models, "add");
  const remove = vi.spyOn(models, "remove");

  const cache = new BuildingCache(
    index,
    new MeshBasicNodeMaterial(),
    new SpriteNodeMaterial(),
    { maxTriangles: 0, models }
  );

  const [tile] = index.roots;
  expect(cache.ready(tile)).toBe(false);
  cache.request(tile, 1);
  cache.update(false);
  await vi.waitFor(() => expect(cache.ready(tile)).toBe(true));

  // There's no file of the city's to ask for.
  expect(fetch).toHaveBeenCalledWith(
    undefined,
    expect.objectContaining({
      models: expect.stringMatching(/\/scenery\/buildings\/7\/65\/64\.bin/),
    }),
    false,
    expect.any(Map)
  );
  // By the tile's own corner, not its buildings'.
  expect(add).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ level: 7, x: 16, z: 0, fetch: undefined })
  );
  const placed = cache.use(tile)!.models!;
  expect(placed.ready).toBe(true);
  expect(placed.box.min.x).toBe(16);

  // Over its budget, and nobody's asked for it since.
  cache.update(false);
  cache.update(false);
  expect(remove).toHaveBeenCalledWith(placed);
  expect(cache.ready(tile)).toBe(false);
  cache.dispose();
  vi.unstubAllGlobals();
});
